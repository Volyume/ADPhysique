/**
 * Library plans meet the engine's own per-session cap (lane E4, register D237
 * item 25; owner delegation 2026-12-20).
 *
 * Every shipped LIBRARY_PLANS session must hold at most PER_SESSION
 * .focusDirectCap (plan/science.js) direct sets for any one muscle. The
 * library plans are hand-authored, most train a muscle once a week, and the
 * engine allows the focus cap exactly where "the rotation cannot give the
 * focus muscle another session"; the general cap (directCap, 8) is reported by
 * the measurement table, not enforced here. Nothing is restated: the cap, the
 * pattern's muscle and the app-muscle merge (lats + upper back = back, glute
 * max + med = glutes) are all imported from the engine.
 *
 * "Direct" = the muscle the rulebook pattern of the exercise names (the same
 * definition structure/measure.sessionLoad counts), else the corpus primary
 * muscle for the few exercises the rulebook has no pattern for.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({ getItem: jest.fn(), setItem: jest.fn() }));
jest.mock('../database', () => ({}));

const { LIBRARY_PLANS } = require('../seedRoutines');
const { CORPUS } = require('../exerciseCorpus');
const { structureExerciseFromRow } = require('../structure/patterns');
const { appMuscleOf } = require('../structure/adapt');
const { PER_SESSION } = require('../plan/science');
const { SESSION_LIMITS } = require('../structure/rulebook');

const byName = {};
CORPUS.forEach((e) => { byName[e.name] = e; });

function directMuscle(name) {
  const row = byName[name];
  if (!row) return null;
  const s = structureExerciseFromRow({ ...row, id: row.id ?? 'x' });
  const m = s ? s.muscle : row.primaryMuscle;
  return appMuscleOf(m) || m;
}

function sessionLoads(workout) {
  const sm = {};
  for (const x of workout.exercises) {
    const m = directMuscle(x.name);
    sm[m] = (sm[m] || 0) + x.sets;
  }
  return sm;
}

describe('library plans: per-session direct-set cap', () => {
  test('the cap is the engine constant', () => {
    expect(PER_SESSION.focusDirectCap).toBeGreaterThan(PER_SESSION.directCap);
  });

  test('every exercise of every plan resolves to a muscle', () => {
    const unresolved = [];
    for (const p of LIBRARY_PLANS) for (const w of p.workouts) for (const x of w.exercises) {
      if (!directMuscle(x.name)) unresolved.push(`${p.name} / ${w.name} / ${x.name}`);
    }
    expect(unresolved).toEqual([]);
  });

  test('no session carries more direct sets for one muscle than the cap', () => {
    const over = [];
    for (const p of LIBRARY_PLANS) for (const w of p.workouts) {
      for (const [m, v] of Object.entries(sessionLoads(w))) {
        if (v > PER_SESSION.focusDirectCap) over.push(`${p.name} / ${w.name}: ${m} ${v}`);
      }
    }
    expect(over).toEqual([]);
  });

  test('no session exceeds the engine exercise or working-set limits (the three plans that took moved exercises)', () => {
    // Not all plans pass: Women's Bodybuilding Day 4 and Men's Bodybuilding Days 3, 4 and 5 are
    // still over 24 working sets (reported to the lead, not changed in this lane).
    const over = [];
    const three = ['Chest & Shoulder Specialisation', 'Leg Development Priority', 'Arms & Upper Body Aesthetic'];
    for (const p of LIBRARY_PLANS.filter((q) => three.includes(q.name))) for (const w of p.workouts) {
      const sets = w.exercises.reduce((t, x) => t + x.sets, 0);
      if (w.exercises.length > SESSION_LIMITS.exercisesHard || sets > SESSION_LIMITS.workingSetsHard) over.push(`${p.name} / ${w.name}: ${w.exercises.length} ex, ${sets} sets`);
    }
    expect(over).toEqual([]);
  });

  // E4-7: the trim dropped exercises; they were moved back to a second session.
  test.each([
    ['Chest & Shoulder Specialisation', 'chest', 16],
    ['Leg Development Priority', 'quads', 13],
    ['Arms & Upper Body Aesthetic', 'biceps', 13],
  ])('%s trains %s in two sessions, %i sets a week', (planName, muscle, weekly) => {
    const plan = LIBRARY_PLANS.find((p) => p.name === planName);
    const per = plan.workouts.map((w) => sessionLoads(w)[muscle] || 0);
    expect(per.filter((v) => v >= 2).length).toBe(2);
    expect(per.reduce((a, b) => a + b, 0)).toBe(weekly);
  });

  test('an exercise keeps at least two sets where a session was trimmed', () => {
    const trimmed = [
      ['Back Width & Thickness', 'Width Day: Vertical Pull Focus'],
      ['Back Width & Thickness', 'Thickness Day: Horizontal Row Focus'],
      ["Men's Bodybuilding", 'Day 2: Back: Width & Thickness'],
      ["Men's Bodybuilding", 'Day 1: Chest & Triceps'],
      ['Chest & Shoulder Specialisation', 'Chest Day'],
      ['Leg Development Priority', 'Quad-Dominant Day'],
    ];
    for (const [pn, wn] of trimmed) {
      const w = LIBRARY_PLANS.find((p) => p.name === pn).workouts.find((x) => x.name === wn);
      for (const x of w.exercises) expect(x.sets).toBeGreaterThanOrEqual(2);
    }
  });

  // Invariant: a plan whose name promises a priority keeps it. The priority
  // muscle (or muscles) stay strictly the highest-volume of the week.
  const PRIORITY = [
    ['Chest & Shoulder Specialisation', ['chest']],
    ['Back Width & Thickness', ['back']],
    ['Leg Development Priority', ['quads', 'hamstrings']],
    ['Glute & Hamstring Focus', ['hamstrings', 'glutes']],
    ['V-Taper Aesthetic', ['back']],
    ['Arms & Upper Body Aesthetic', ['biceps']],
  ];
  test.each(PRIORITY)('%s keeps its priority muscle strictly on top of the week', (planName, priority) => {
    const plan = LIBRARY_PLANS.find((p) => p.name === planName);
    const wk = {};
    plan.workouts.forEach((w) => Object.entries(sessionLoads(w)).forEach(([m, v]) => { wk[m] = (wk[m] || 0) + v; }));
    const top = Math.max(...priority.map((m) => wk[m] || 0));
    const others = Math.max(0, ...Object.entries(wk).filter(([m]) => !priority.includes(m)).map(([, v]) => v));
    expect(top).toBeGreaterThan(others);
  });
});
