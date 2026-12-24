/**
 * LOC-1206 (owner "Yes" ticks, 11 Dec 2026): F-059, F-061, F-141, F-151, pinned at the producers.
 *
 * What this suite pins and why. Source-level guards (the screens drive the store, the database and
 * the plan engine; the convention for locking an owner decision is a source guard, as in
 * PlanUpdateScreen.f430.test.js), plus the real shared modules where they are pure:
 *   F-059  no non-test source names the founder; the one legacy-name map is the rename migration's
 *          key and nothing else reads it; the protected-programme order (R67) is untouched.
 *   F-061  Adjust training plan and onboarding ask equipment through the shared checklist; the
 *          Equipment dropdown is gone from both; the ticks are stored with the profile.
 *   F-141  Adjust training plan has a Goal field that saves through the shared phase producer.
 *   F-151  the Recovery picker is gone from Adjust training plan, the Recovery screen owns it, and a
 *          rebuild leaves the stored value as it was.
 */
const fs = require('fs');
const path = require('path');
const { relPosix } = require('../../__tests__/helpers/posixPath');

const src = (...p) => fs.readFileSync(path.join(__dirname, '..', '..', ...p), 'utf8');
const walk = (dir, out = []) => {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) { if (e.name !== '__tests__' && e.name !== 'node_modules') walk(full, out); } else if (/\.js$/.test(e.name)) out.push(full);
  }
  return out;
};

describe('F-059: the founder is not in the product', () => {
  test('no non-test source carries the personal plan name, except the legacy-name key of the one rename', () => {
    const root = path.join(__dirname, '..', '..');
    const hits = walk(root).filter((f) => /Off Season - Allan/.test(fs.readFileSync(f, 'utf8')));
    expect(hits.map((f) => relPosix(root, f))).toEqual(['lib/library/offseasonPlan.js']);
    const plan = src('lib', 'library', 'offseasonPlan.js');
    expect(plan.match(/Off Season - Allan/g)).toHaveLength(1);
    expect(plan).toMatch(/LEGACY_AUTHORED_PLAN_NAMES = Object\.freeze\(\{\s*'Mens Physique Off Season - Allan': OFFSEASON_PLAN_NAME,/);
    expect(plan).toMatch(/export const OFFSEASON_PLAN_NAME = 'Mens Physique Off Season';/);
  });

  test('the legacy map is read only by the seed\'s one-off rename', () => {
    const readers = walk(path.join(__dirname, '..', '..')).filter((f) => /LEGACY_AUTHORED_PLAN_NAMES/.test(fs.readFileSync(f, 'utf8')))
      .map((f) => relPosix(path.join(__dirname, '..', '..'), f)).sort();
    expect(readers).toEqual(['lib/library/offseasonPlan.js', 'lib/seedRoutines.js']);
  });

  test('the library is reseeded once under the new key; the rename and the removal run before the names are read', () => {
    const seed = src('lib', 'seedRoutines.js');
    expect(seed).toMatch(/const SEED_KEY = '@volyume_routines_seeded_v20';/);
    for (const call of ['await renameLegacyAuthoredPlans(', 'await removeAuthoredLibraryPlans(']) {
      expect(seed.indexOf(call)).toBeGreaterThan(-1);
      expect(seed.indexOf(call)).toBeLessThan(seed.indexOf('const existingNames = new Set('));
    }
  });

  test('ruling 2: the authored plan is never pushed into the public library list, and the removal skips the protected set', () => {
    const seed = src('lib', 'seedRoutines.js');
    expect(seed).not.toMatch(/LIBRARY_PLANS\.push\(authoredLibraryEntry\(/);
    expect(seed).toMatch(/removeAuthoredLibraryPlans\(\[[^\]]*\], PROTECTED_PROGRAMME_IDS\)/);
    expect(src('lib', 'database.js')).toMatch(/AND is_library = 1 AND tags LIKE '%authored%'/);
  });

  test('R67 stands: the protected programme order is unchanged and still skips a rebuild', () => {
    expect(src('lib', 'structure', 'release.js')).toMatch(/'31a3b33c-5548-4c54-9b9a-dd3a927b2c49'/);
    expect(src('lib', 'planRebuild.js')).toMatch(/if \(isProtectedProgramme\(programme\.id\)\) return \{ status: 'skipped', reason: 'protected'/);
  });
});

describe('F-061: equipment is a checklist', () => {
  test.each([['PlanUpdateScreen.js'], ['ProOnboardingScreen.js']])('%s asks through the shared checklist, not a dropdown', (file) => {
    const s = src('screens', file);
    expect(s).toMatch(/<EquipmentChecklist\b/);
    expect(s).not.toMatch(/label="Equipment"\s+(hint="[^"]*"\s+)?value=\{equipment\}\s+options=/);
    expect(s).toMatch(/equipmentItems: normaliseItems\(equipmentItems\)/);
  });

  test('every item is a checkbox with its own accessible state', () => {
    const c = src('components', 'EquipmentChecklist.js');
    expect((c.match(/accessibilityRole="checkbox"/g) || []).length).toBe(3); // "Full gym", the items and "No equipment"
    expect(c).toMatch(/<FieldError message=\{error\} \/>/);
  });

  test('Adjust training plan will not review or install until something is answered', () => {
    expect(src('screens', 'PlanUpdateScreen.js')).toMatch(/disabled=\{previewing \|\| saving \|\| !equipment\}/);
  });
});

describe('F-141: days and phase in one flow', () => {
  const s = src('screens', 'PlanUpdateScreen.js');
  test('Goal is a field on Adjust training plan, not a pointer to the Coach tab', () => {
    expect(s).toMatch(/<ValueRow[\s\S]{0,80}label="Goal"/); // RE-PINNED 2026-12-20 (design round 5, V5-005): value row
    expect(s).not.toMatch(/Opens goal and phase on the Coach tab/);
  });
  test('a changed phase is saved by the shared producer on both ways of confirming', () => {
    expect((s.match(/await savePhaseIfChanged\(/g) || [])).toHaveLength(2);
    expect(s).toMatch(/import \{ saveGoalPhase, currentProteinApproach, goalChangeSummaryParams, previewGoalPhase \} from '\.\.\/lib\/goalPhaseSave'/);
  });
  test('the Coach form still says where the training setup lives, with the goal now on both', () => {
    expect(src('screens', 'ProGoalSetupScreen.js')).toContain('Your category, training style, experience, days and equipment are set on the Train tab, which also changes your goal.');
  });
});

describe('F-151: Recovery has one place, where its effect is shown', () => {
  test('Adjust training plan no longer draws or writes it, and the rebuild keeps the stored value', () => {
    const s = src('screens', 'PlanUpdateScreen.js');
    expect(s).not.toMatch(/label="Recovery"|RECOVERY_OPTIONS|setRecoveryRating/);
    const build = s.slice(s.indexOf('function buildUpdatedProfile()'), s.indexOf('async function savePhaseIfChanged'));
    expect(build).toMatch(/\.\.\.\(userProfile \|\| \{\}\)/);
    expect(build).not.toMatch(/recoveryRating\s*[:,]/);
  });
  test('the Recovery screen offers the three answers and saves the choice to the profile field the model reads', () => {
    const r = src('screens', 'RecoveryScreen.js');
    expect(r).toMatch(/options=\{RECOVERY_OPTIONS\}/);
    expect(r).toMatch(/recoveryRating: value/);
    const { RECOVERY_OPTIONS } = require('../../lib/recoveryOptions');
    expect(RECOVERY_OPTIONS.map((o) => o.value)).toEqual(['poor', 'average', 'good']);
  });
  test('neither setup form watches recovery for a reload', () => {
    const { TRAIN_FORM_FIELDS, COACH_FORM_FIELDS } = require('../../lib/setupFormSeed');
    expect([...TRAIN_FORM_FIELDS, ...COACH_FORM_FIELDS]).not.toContain('recoveryRating');
  });
});

describe('F-141 reviewer round: the goal reaches the one preview and a goal-only change never rebuilds', () => {
  test('the staged preview carries the goal change, and the goal-only path has its own handler', () => {
    const u = src('screens', 'PlanUpdateScreen.js');
    expect(u).toMatch(/goalChange: phaseChanged \? goalChangeLine\(\) : null/);
    expect(u).toMatch(/const goalOnly = phaseChanged && !planInputsChanged/);
    expect(u).toMatch(/async function handleGoalOnlySave/);
    expect(u).toMatch(/goalChangeSummaryParams\(/);
  });
  test('the phase save is gated at the producer and the Goal field is closed for a deferred person', () => {
    expect(src('lib', 'goalPhaseSave.js')).toMatch(/coaching_deferred/);
    const u = src('screens', 'PlanUpdateScreen.js');
    expect(u).toMatch(/useCoachingSetUp\(\)/);
    expect(u).toMatch(/COACHING_SETUP_COPY\.closedNote/);
  });
  test('one seed for the equipment answer and ticks, initial state and reload', () => {
    const u = src('screens', 'PlanUpdateScreen.js');
    expect((u.match(/seedEquipment\(/g) || []).length).toBeGreaterThanOrEqual(3);
    expect(u).not.toMatch(/setEquipment\(p\.equipment/);
  });
});
