/**
 * exerciseDetailScreens.guard.test.js - LOC-970 (LOC-960 piece 2).
 *
 * Source-level guard for the full-screen exercise detail and the records
 * management view, so a later edit cannot loosen the rules the owner and the plan
 * set (LOC-960 plan revision 3, D1 to D13):
 *  - the detail and the management screens are registered where they are reached
 *    (the workout's stack and every stack that has Settings > Workout), each with a
 *    back label;
 *  - the old sheets are gone from the logger: no HistorySheet, no inline guide
 *    sheet, no `showExecution`; the card's Last value never calls the apply
 *    function (applying is the explicit control);
 *  - the detail screen is read-only toward the workout: it reaches the logger only
 *    through the bridge's applySet, never writes the store or the rest timer, and
 *    uses `goBack` (the workout stays mounted underneath);
 *  - one records system: the bodies read exerciseHistory, the Progress-tab screen
 *    reads it too, the reset only ever writes the markers (no workout_sets write);
 *  - light only (no dark mode), no new dependency, the cloud migration is written
 *    and NOT applied, British English, no em dash in what a person reads.
 */
const { expandSharedScreens } = require('../../navigation/expandSharedScreens');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..', '..', '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const strip = (src) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

describe('routes', () => {
  const nav = expandSharedScreens(read('src/navigation/RootNavigator.js'));

  test('the detail and the management screens are registered next to Settings > Workout and in the workout stack', () => {
    const settingsStacks = (nav.match(/name="SettingsWorkout"/g) || []).length;
    expect(settingsStacks).toBeGreaterThanOrEqual(5);
    expect((nav.match(/name="WorkoutExerciseDetail"/g) || []).length).toBe(settingsStacks);
    expect((nav.match(/name="ManageRecords"/g) || []).length).toBe(settingsStacks);
    // F-237: the all-time records list is registered in every stack that can open it.
    expect((nav.match(/name="AllRecords"/g) || []).length).toBe(settingsStacks);
    // The workout's own stack (the one that registers ActiveWorkout) has them.
    const home = nav.slice(nav.indexOf('function HomeStack'), nav.indexOf('function CommunityStack'));
    expect(home).toContain('name="ActiveWorkout"');
    expect(home).toContain('name="WorkoutExerciseDetail"');
    expect(home).toContain('name="ManageRecords"');
  });

  test('both have a back label, so the back control names where it leads', () => {
    const labels = read('src/navigation/backLabel.js');
    expect(labels).toMatch(/WorkoutExerciseDetail: 'Exercise'/);
    expect(labels).toMatch(/ManageRecords: 'Manage records'/);
    expect(labels).toMatch(/AllRecords: 'Personal records'/);
  });

  test('F-237: the all-time list is full screen over a workout, opens from the Personal best card (LOC-1109) and has no row on Settings or Progress', () => {
    expect(read('src/components/VolyumeTabBar.js')).toMatch(/nested === 'AllRecords'/);
    // The owner removed both undrawn entry rows; do not add another without a new ruling.
    expect(read('src/screens/SettingsWorkoutScreen.js')).not.toMatch(/AllRecords/);
    // LOC-1109: the whole Personal best card is the one entry (no row or button).
    expect(read('src/components/progress/ProgressHome.js').match(/AllRecords/g) || []).toHaveLength(1);
  });
});

describe('the logger', () => {
  const aw = read('src/screens/ActiveWorkoutScreen.js');
  const sheets = read('src/components/workout/session/SessionSheets.js');

  test('the history sheet and the inline guide sheet are retired', () => {
    expect(fs.existsSync(path.join(ROOT, 'src/components/workout/session/HistorySheet.js'))).toBe(false);
    expect(aw).not.toMatch(/HistorySheet|showExecution|setShowHistory|historySegment/);
    expect(sheets).not.toMatch(/showExecution|Info \/ Form Bottom Sheet|instructionsFor/);
  });

  // RE-PINNED (competitor list row 9, 24 Dec 2026): the one row being entered fills its own boxes; every other row
  // still opens the session and never applies.
  test('a Last value opens the session and never applies, except on the set being entered', () => {
    const all = aw.match(/onPressLast: [^\n]*/g) || [];
    expect(all.length).toBeGreaterThanOrEqual(3);
    const fills = all.filter((line) => /applyLastSet/.test(line));
    expect(fills).toEqual(['onPressLast: nextLast && !perSide ? applyLastSetForNext : undefined,']);
    const opens = all.filter((line) => !fills.includes(line));
    for (const line of opens) {
      expect(line).toContain('openLast(');
      expect(line).not.toMatch(/applyLastSet/);
    }
    const openLast = aw.slice(aw.indexOf('function openLast('), aw.indexOf('function openLast(') + 400);
    expect(openLast).not.toMatch(/setCurrentSet|applyLastSetToEntry/);
  });

  test('every entry point goes through openExerciseDetail with its own tab', () => {
    expect(aw).toContain("navigation.navigate('WorkoutExerciseDetail'");
    expect(aw).toContain("onGuide={() => openExerciseDetail('guide')}");
    expect(aw).toContain("onHistory={() => openExerciseDetail('history')}");
    expect(aw).toContain("onRecords={() => openExerciseDetail('records')}");
    // RE-PINNED (owner review on the phone, 19 Dec 2026: one door each): the "Last session" cell is a read-out
    // now, so it no longer opens that session; the toolbar's History cell is the door to History.
    expect(aw).not.toContain("openExerciseDetail('history', { session: 'latest', source: 'best' })");
  });

  test('the PR check reads the reset floor in every path that compares against history', () => {
    // 3 to 4 (24 Dec 2026): bringing back the earlier record after a delete or an edit judges against history too.
    expect((aw.match(/floorMs: recordsFloorRef\.current/g) || []).length).toBe(4);
    expect(aw).toContain('{ floorMs: recordsFloorMs }');
  });

  test('the header cites the plan for the two earlier rulings it reverses', () => {
    const header = read('src/components/workout/session/ExerciseHeader.js');
    expect(header).toMatch(/LOC-960/);
    expect(header).toMatch(/8 Oct 2026 toolbar ruling/);
    expect(header).toMatch(/plan D4, D5|\(D4, D5\)/);
  });
});

describe('the detail screen', () => {
  const screen = strip(read('src/screens/WorkoutExerciseDetailScreen.js'));

  test('returns by popping, never by pushing a second workout screen, and never touches the store or the rest timer', () => {
    expect(screen).toContain('navigation.goBack()');
    expect(screen).not.toMatch(/navigation\.(reset|replace|push)\(/);
    expect(screen).not.toMatch(/ActiveWorkoutScreen/);
    expect(screen).not.toMatch(/useAppStore\.(setState|getState)/);
    expect(screen).not.toMatch(/startRestTimer|stopRestTimer|restTimerEndsAt\s*=/);
  });

  test('its only write toward the workout is the bridge\'s applySet, behind the explicit Use control', () => {
    expect(screen.match(/ctx\??\.applySet/g).length).toBeGreaterThanOrEqual(1);
    const bodies = strip(read('src/components/workout/exerciseDetail/HistoryBody.js'));
    expect(bodies).toContain('onUseSet(');
    expect(bodies).toContain('volyume-history-use-set');
  });

  test('reads records from the one function', () => {
    expect(screen).toContain("from '../lib/exerciseHistory'");
    for (const body of ['HistoryBody', 'RecordsBody', 'GuideBody']) {
      const src = strip(read(`src/components/workout/exerciseDetail/${body}.js`));
      expect(src).not.toMatch(/calculate1RM|database|AsyncStorage|supabase/);
    }
  });
});

describe('records resets', () => {
  const manage = strip(read('src/screens/ManageRecordsScreen.js'));

  test('the management view can only write the two marker functions (no workout_sets write, no delete)', () => {
    expect(manage).toContain('saveRecordsResets');
    expect(manage).not.toMatch(/deleteWorkoutSet|workout_sets|DELETE FROM|runAsync|clearWorkoutHistory/);
  });

  test('the reset asks first, in words that say history is kept and the reset can be undone', () => {
    const raw = read('src/screens/ManageRecordsScreen.js');
    expect(raw).toMatch(/Your workout history, graphs and sets are kept, and you can undo this at any time/);
  });

  // RE-PINNED: migrate_205 was applied to production on 2026-12-19 05:03 UTC under the founder's "run against
  // production" naming 202 205 206 207, so its header now records that truth, and the push it unblocked is on.
  test('migrate_205 is written, additive, idempotent and its header records the production apply; nothing in the app runs it', () => {
    const sql = read('supabase/migrate_205_profile_records_resets.sql');
    expect(sql).toMatch(/ADD COLUMN IF NOT EXISTS records_resets/i);
    expect(sql).not.toMatch(/DROP TABLE|DELETE FROM|TRUNCATE/i);
    expect(sql).toMatch(/Applied remotely:\s+YES, 2026-12-19/);
    expect(sql).not.toMatch(/NOT applied|not applied/i);
    expect(sql).toMatch(/Safe to re-run:\s+YES/);
    expect(sql).toMatch(/Rollback:/);
    expect(read('src/lib/sync/featureFlags.js')).toMatch(/export const RECORDS_RESETS_PUSH = true;/);
    // The app never runs a migration.
    expect(read('src/lib/sync.js')).not.toMatch(/migrate_205_profile_records_resets\.sql|ADD COLUMN/i);
  });
});

describe('scope', () => {
  test('light only: nothing here reads a colour scheme or offers a dark mode', () => {
    for (const rel of ['src/screens/WorkoutExerciseDetailScreen.js', 'src/screens/ManageRecordsScreen.js']) {
      expect(read(rel)).not.toMatch(/useColorScheme|darkMode|isDark/);
    }
  });

  test('no new dependency: the package manifest still names only what it did', () => {
    const pkg = JSON.parse(read('package.json'));
    for (const name of ['react-native-svg', 'react-native-gesture-handler', 'zustand']) {
      expect(pkg.dependencies[name]).toBeTruthy();
    }
    // The new files import only React, React Native, React Navigation, zustand and the app's own files.
    const files = [
      'src/screens/WorkoutExerciseDetailScreen.js', 'src/screens/ManageRecordsScreen.js',
      'src/components/workout/exerciseDetail/parts.js', 'src/components/workout/exerciseDetail/GuideBody.js',
      'src/components/workout/exerciseDetail/HistoryBody.js', 'src/components/workout/exerciseDetail/RecordsBody.js',
      'src/lib/exerciseDetailModel.js', 'src/lib/workoutDetailBridge.js', 'src/lib/recordsResets.js',
    ];
    // The merged exercise detail also keeps the chart lens choice in AsyncStorage (an existing dependency, as the old
    // Exercise detail screen did), so nothing new is named in the manifest.
    const allowed = /^(react|react-native|react-native-safe-area-context|@react-navigation\/native|@react-native-async-storage\/async-storage|zustand\/react\/shallow|\.{1,2}\/)/;
    for (const rel of files) {
      for (const m of read(rel).matchAll(/from '([^']+)'/g)) expect(m[1]).toMatch(allowed);
    }
  });

  test('no em dash in anything a person reads on the new screens', () => {
    for (const rel of ['src/screens/WorkoutExerciseDetailScreen.js', 'src/screens/ManageRecordsScreen.js', 'src/components/workout/exerciseDetail/HistoryBody.js', 'src/components/workout/exerciseDetail/RecordsBody.js', 'src/components/workout/exerciseDetail/GuideBody.js']) {
      expect(strip(read(rel))).not.toContain('—');
    }
  });
});

// LOC-1092 review fix: the list and the Records tab read their sets through ONE loader, so they cannot drift.
describe('one records loader for the list and the Records tab', () => {
  test('both screens read through exerciseRecordSources and neither reads the sets directly', () => {
    for (const rel of ['src/screens/AllRecordsScreen.js', 'src/screens/WorkoutExerciseDetailScreen.js']) {
      const src = strip(read(rel));
      expect(src).toMatch(/loadExerciseRecordSources/);
      expect(src).not.toMatch(/getAllCompletedSetsForExercise|getWorkoutSetsForWorkout/);
    }
  });
});
