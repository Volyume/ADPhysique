/**
 * sync.legacyForwardCompat.guard.test.js — source guards for F5 Phase A's
 * two forward-compat changes in the legacy sync path (src/lib/sync.js).
 *
 * What this suite pins and why (Wave 4 review near-miss: both behaviours
 * shipped with no test locking them):
 *
 * 1. HONEST TIMESTAMPS IN THE BULK CYCLE (SD-3). bulkUploadLocalData
 *    re-uploads HISTORIC local rows; stamping them updated_at=now would
 *    make every bulk cycle look like a fresh edit of every row, which is
 *    exactly what Phase B's last-write-wins timestamp gating cannot
 *    survive (a stale device's bulk run would beat real edits). Every
 *    updated_at inside the bulk function must therefore derive from the
 *    row's own updatedAt/createdAt. The per-save push functions OUTSIDE
 *    the bulk cycle legitimately stamp now — the edit genuinely just
 *    happened — so the pin is scoped to the bulk function's body.
 *
 * 2. TOMBSTONE-AWARE PULLS (C1 mitigation). Phase B introduces soft
 *    deletes (deleted_at); a pull path without .is('deleted_at', null)
 *    would resurrect deleted rows onto this build. The filters are
 *    no-ops today (no tombstones exist) and would therefore never fail a
 *    behavioural test — which is precisely why their presence is pinned
 *    at source level, at scale and at the two structural chokepoints.
 */
import fs from 'fs';
import path from 'path';

const SYNC = fs.readFileSync(path.resolve(__dirname, '..', '..', 'sync.js'), 'utf8');

// Extract a function's body by brace matching from its declaration.
function fnBody(source, decl) {
  const start = source.indexOf(decl);
  if (start === -1) return null;
  const open = source.indexOf('{', start);
  let depth = 0;
  for (let i = open; i < source.length; i += 1) {
    if (source[i] === '{') depth += 1;
    else if (source[i] === '}') {
      depth -= 1;
      if (depth === 0) return source.slice(start, i + 1);
    }
  }
  return null;
}

// Per-save push functions where updated_at = "now" is HONEST: the edit
// genuinely just happened when these run. Everything else in sync.js maps
// stored rows (the bulk cycle and its shared helpers), where "now" is the
// SD-3 regression. Adding a name here is a deliberate reviewed act.
const NOW_IS_HONEST_FUNCTIONS = [
  // syncProfile / syncWeeklyCheckin were retired in E12 step 1 (the registry
  // handlers own users_profile and weekly_checkins_v2 now).
  'syncMorningWeight',
  // _pushUserBodyProfile REMOVED from the allowlist (Campaign 1 P0-8 D14):
  // it is not a per-save push, it runs in the bulk cycle over a stored row,
  // and stamping now() there let a stale device's sex/DOB/height/scoff_score
  // beat every LWW gate. It now ships p.updatedAt, and its place here is
  // gone so the fix cannot silently regress.
  'syncUserPref',
  // Tracker sync: written only at the moment which phone syncs changes
  // (claim / unclaim), never from the bulk cycle.
  'writeTrackerPref',
  // Recorded F5 Phase A exclusion, not an endorsement: local prefs carry no
  // updatedAt to derive from, and SD-8 (prefs out of the bulk cycle
  // entirely) is Phase B scope. Remove this entry when Phase B lands.
  '_pushAllUserPrefs',
];

// Name of the function enclosing a character offset (last declaration above).
function enclosingFunction(source, offset) {
  const before = source.slice(0, offset);
  const decls = [...before.matchAll(/(?:export )?(?:async )?function (\w+)/g)];
  return decls.length ? decls[decls.length - 1][1] : null;
}

describe('F5 Phase A: honest timestamps in the legacy push payloads', () => {
  test('updated_at: "now" appears only in the per-save allowlist', () => {
    const offences = [];
    const re = /updated_at:\s*new Date\(\)\.toISOString\(\)/g;
    let m;
    while ((m = re.exec(SYNC)) !== null) {
      const fn = enclosingFunction(SYNC, m.index);
      if (!NOW_IS_HONEST_FUNCTIONS.includes(fn)) {
        offences.push(`${fn}: updated_at stamped "now" outside the per-save allowlist`);
      }
    }
    expect(offences).toEqual([]);
  });

  test('the row-derived mappers exist at scale and read the row, not the clock', () => {
    // updated_at: new Date(<something>) with arguments must derive from the
    // row's own fields (updatedAt/createdAt/loggedAt fallbacks included).
    const lines = SYNC.split('\n').filter((l) => /updated_at:\s*new Date\([^)]+\)/.test(l));
    expect(lines.length).toBeGreaterThanOrEqual(12);
    for (const line of lines) {
      expect(line).toMatch(/\.(updatedAt|createdAt|loggedAt)\b/);
    }
  });
});

describe('F5 Phase A: tombstone-aware legacy pulls', () => {
  test('the deleted_at filter is present at scale', () => {
    const count = (SYNC.match(/\.is\('deleted_at', null\)/g) || []).length;
    // 11, not 14: the weigh-in, custom exercise and session resolution pulls now select tombstones on
    // purpose, because their appliers write them (pinned below, as the lift targets are).
    expect(count).toBeGreaterThanOrEqual(11);
  });

  test('the session resolutions pull SELECTS tombstones, and its applier writes them', () => {
    const DB = fs.readFileSync(path.join(__dirname, '../../database.js'), 'utf8');
    const pull = fnBody(SYNC, 'async function _pullSessionResolutions');
    expect(pull).toMatch(/from\('session_resolutions'\)/);
    expect(pull).not.toMatch(/\.is\('deleted_at', null\)/);
    expect(fnBody(DB, 'export async function insertOrUpdateSessionResolutionFromCloud')).toMatch(/deleted_at = excluded\.deleted_at/);
  });

  // The second deliberate inversion (Sentry VOLYUME-3R), for the same reason as the workouts pull: this build can
  // APPLY a lift target's tombstone (insertOrUpdateExerciseGoalFromCloud writes deleted_at, last write wins), so
  // filtering tombstones out would stop a delete reaching another phone or surviving a restore.
  test('the lift targets pull SELECTS tombstones, and its applier writes them', () => {
    const pull = fnBody(SYNC, 'async function _pullExerciseGoals');
    expect(pull).not.toBeNull();
    expect(pull).toMatch(/from\('exercise_goals'\)/);
    expect(pull).not.toMatch(/\.is\('deleted_at', null\)/);
    const DB = fs.readFileSync(path.join(__dirname, '../../database.js'), 'utf8');
    const applier = fnBody(DB, 'export async function insertOrUpdateExerciseGoalFromCloud');
    expect(applier).not.toBeNull();
    expect(applier).toMatch(/deleted_at/);
    expect(applier).toMatch(/updated_at \?\? -1\) >= incoming/);
  });

  // Filtering these two out was the defect: a weigh-in deleted on one phone stayed on the other.
  test('the weigh-in and custom exercise pulls SELECT tombstones, and their appliers write them', () => {
    const DB = fs.readFileSync(path.join(__dirname, '../../database.js'), 'utf8');
    for (const [pullName, applierName] of [
      ['_pullMorningWeights', 'insertMorningWeightFromCloud'],
      ['_pullCustomExercises', 'insertOrUpdateExerciseFromCloud'],
    ]) {
      expect(fnBody(SYNC, `async function ${pullName}`)).not.toMatch(/\.is\('deleted_at', null\)/);
      expect(fnBody(DB, `export async function ${applierName}`)).toMatch(/\.deleted_at/);
    }
  });

  test('the fetchByIdsChunked DEFAULT builder filters tombstones', () => {
    // The chunked fetcher is the chokepoint for child-row pulls (sets,
    // routine exercises); its default builder must carry the filter so
    // every caller that does not supply its own query inherits it.
    const chunked = fnBody(SYNC, 'export async function fetchByIdsChunked');
    expect(chunked).not.toBeNull();
    expect(chunked).toMatch(/\.in\(column, slice\)\.is\('deleted_at', null\)/);
  });

  // PHASE B (release-gate blocker fix): the workouts delta pull is the ONE
  // deliberate inversion of the rule above, and the reason is the rule's own
  // logic taken one step further. Filtering tombstones out protects a build
  // that cannot APPLY them. This build can: a pulled workout tombstone is
  // applied as a local hard delete. Filtering them here was therefore no
  // longer protective, it was the defect - device B never learned device A
  // had deleted a session, kept its stale live copy, and re-uploaded it on
  // the next bulk cycle, resurrecting a deleted workout.
  //
  // Every OTHER pull keeps the Phase A filter (pinned by the >=15 count and
  // the fetchByIdsChunked chokepoint tests above), because none of them has
  // an apply path for a tombstone yet.
  test('the workouts delta pull SELECTS tombstones so deletes can propagate', () => {
    const at = SYNC.indexOf("gte('updated_at', isoFromMs(wmWorkouts))");
    expect(at).toBeGreaterThan(-1);
    const windowBefore = SYNC.slice(Math.max(0, at - 1200), at);
    expect(windowBefore).toMatch(/from\('workouts'\)/);
    // deleted_at must be in the projection, and must NOT be filtered out.
    expect(windowBefore).toMatch(/updated_at, deleted_at'/);
    expect(windowBefore).not.toMatch(/\.is\('deleted_at', null\)/);
  });

  test('a pulled workout tombstone is APPLIED locally, never silently ignored', () => {
    // Selecting tombstones is only half the contract: without an apply step
    // the pull would just skip them and the stale local row would survive.
    const pull = fnBody(SYNC, 'export async function pullFromCloud');
    expect(pull).not.toBeNull();
    expect(pull).toMatch(/const tombstoned = cloudWorkouts\.filter\(w => w\?\.deleted_at\)/);
    expect(pull).toMatch(/deleteWorkoutAndSets\(supabaseUserId, w\.id\)/);
    // Live rows and tombstones must not be conflated: only live rows are
    // inserted, and only live rows have their sets fetched.
    expect(pull).toMatch(/const liveWorkouts = cloudWorkouts\.filter\(w => !w\?\.deleted_at\)/);
    expect(pull).toMatch(/const workoutIds = liveWorkouts\.map\(w => w\.id\)/);
  });
});
