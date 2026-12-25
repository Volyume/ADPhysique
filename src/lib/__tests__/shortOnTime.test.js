/**
 * "Short on time" (lib/shortOnTime.js): the trimming rule and the marks it leaves on a workout.
 *   - accessory lifts give way before main lifts, the later lift first, a focus muscle last;
 *   - a main lift never drops below one set, and the first lift is always a main lift;
 *   - a superset or circuit is trimmed as one;
 *   - the choice is a ceiling, is undone whole, and never offers a change to the saved workout;
 *   - what is recorded at the finish is what was left out in the end, and nothing the person did anyway.
 */
import {
  applyShortOption, followLoggedSets, isShortened, leftOutAtFinish, leftOutByWorkout, restoreFullWorkout, setsLeftOut, settleRestored, shortCap, shortEvent,
  shortfallByChoice, shortOptions, shortSummary, slotsOf, trimToMinutes,
} from '../shortOnTime';
import { compareWorkoutStructure, finishedStructure, routineBaseline, servedSetCounts } from '../workoutStructure';
import { classifyFinish, shouldConfirmBeforeFinish } from '../workoutHelpers';

const entry = (id, name, kind, sets, extra = {}) => ({
  exercise: { id, name, compoundIsolation: kind, primaryMuscle: 'chest' },
  routineExercise: { id: `r-${id}`, exerciseId: id, recommendedSets: sets, restSeconds: 120 },
  sets: [],
  ...extra,
});
const DAY_ONE = [
  entry('bench', 'Bench Press', 'compound', 4),
  entry('row', 'Barbell Row', 'compound', 4),
  entry('fly', 'Cable Fly', 'isolation', 3),
  entry('curl', 'Curl', 'isolation', 3),
  entry('raise', 'Lateral Raise', 'isolation', 3),
];
const slots = (entries = DAY_ONE, opts) => slotsOf(entries, opts);
const keepOf = (entries, target, opts) => trimToMinutes(slots(entries, opts), target);

describe('the rule', () => {
  test('a target the workout already meets changes nothing', () => {
    expect(keepOf(DAY_ONE, 1000)).toEqual([4, 4, 3, 3, 3]);
  });
  test('accessories lose sets, then go, last in the plan first, before a main lift loses one', () => {
    const steps = [];
    for (let t = 80; t > 0; t -= 1) {
      const k = keepOf(DAY_ONE, t);
      if (JSON.stringify(k) !== JSON.stringify(steps[steps.length - 1])) steps.push(k);
    }
    expect(steps.slice(0, 7)).toEqual([
      [4, 4, 3, 3, 3], [4, 4, 3, 3, 2], [4, 4, 3, 2, 2], [4, 4, 2, 2, 2], [4, 4, 2, 2, 0], [4, 4, 2, 0, 0], [4, 4, 0, 0, 0],
    ]);
    expect(steps[steps.length - 1]).toEqual([1, 1, 0, 0, 0]);
  });
  test('a main lift keeps one set however little time there is, and the first lift is always a main lift', () => {
    expect(keepOf(DAY_ONE, 0)).toEqual([1, 1, 0, 0, 0]);
    expect(keepOf([entry('curl', 'Curl', 'isolation', 3), entry('raise', 'Raise', 'isolation', 3)], 0)).toEqual([1, 0]);
  });
  test('a focus muscle gives way last', () => {
    const keep = keepOf(DAY_ONE, 0.1, { isFocus: (e) => e.exercise.id === 'raise' });
    expect(keep).toEqual([1, 1, 0, 0, 0]);
    const first = Array.from({ length: 80 }, (_, i) => keepOf(DAY_ONE, 80 - i, { isFocus: (e) => e.exercise.id === 'raise' })).find((k) => k.includes(0));
    expect(first[4]).toBeGreaterThan(0);
    expect(first[3]).toBe(0);
  });
  test('a superset is kept or left out together, and one with a compound lift is a main lift', () => {
    const pair = (a, b) => [DAY_ONE[0], { ...a, supersetGroupId: 'g' }, { ...b, supersetGroupId: 'g' }];
    expect(keepOf(pair(DAY_ONE[2], DAY_ONE[3]), 0)).toEqual([1, 0, 0]);
    expect(keepOf(pair(DAY_ONE[1], DAY_ONE[3]), 0)).toEqual([1, 1, 1]);
  });
  test('the sets the week serves are what is trimmed, not the stored count', () => {
    expect(slots(DAY_ONE, { served: (e) => (e.exercise.id === 'bench' ? 6 : undefined) }).map((s) => s.sets)).toEqual([6, 4, 3, 3, 3]);
  });
});

describe('the choices', () => {
  test('two, each shorter than the last, each naming what is kept and left out', () => {
    const { fullMinutes, options } = shortOptions(slots());
    expect(options).toHaveLength(2);
    expect(options[0].minutes).toBeLessThan(fullMinutes);
    expect(options[1].minutes).toBeLessThan(options[0].minutes);
    expect(options[1].detail).toMatch(/^Keeps Bench Press \d sets?/);
    expect(options[1].detail).toContain('Leaves out ');
  });
  test('the same workout always gives the same answer', () => {
    expect(shortOptions(slots())).toEqual(shortOptions(slots()));
  });
  test('nothing for one lift, none, or a workout that cannot get shorter', () => {
    expect(shortOptions(slots([DAY_ONE[0]])).options).toEqual([]);
    expect(shortOptions([]).options).toEqual([]);
    expect(shortOptions(slots([entry('a', 'A', 'compound', 1), entry('b', 'B', 'compound', 1)])).options).toEqual([]);
  });
});

describe('on the workout', () => {
  const half = shortOptions(slots()).options[1];
  const live = applyShortOption(DAY_ONE, half);

  test('the plan rows are not touched and the full workout comes back whole', () => {
    expect(live.map((e) => e.routineExercise)).toEqual(DAY_ONE.map((e) => e.routineExercise));
    expect(isShortened(live)).toBe(true);
    expect(isShortened(DAY_ONE)).toBe(false);
    expect(restoreFullWorkout(live)).toEqual(DAY_ONE);
    const logged = live.map((e, i) => (i === 0 ? { ...e, sets: [{ id: 's1' }] } : e));
    expect(restoreFullWorkout(logged)[0].sets).toEqual([{ id: 's1' }]);
  });
  test('a ceiling: an easier day\'s lower count wins, and a slot nobody shortened is untouched', () => {
    expect(shortCap(4, { _shortKeep: 2 })).toBe(2);
    expect(shortCap(1, { _shortKeep: 2 })).toBe(1);
    expect(shortCap(undefined, { _shortKeep: 2 })).toBe(2);
    expect(shortCap(4, {})).toBe(4);
    expect(shortCap(undefined, undefined)).toBeUndefined();
    expect(shortCap(3, { _shortKeep: 0, _timeCrunchSkipped: false })).toBe(3); // left out, then opened again
  });
  test('finishing it is not "ended early", asks nothing, and offers no change to the saved workout', () => {
    const done = live.map((e) => (e._timeCrunchSkipped ? e : { ...e, sets: Array.from({ length: e._shortKeep ?? e.routineExercise.recommendedSets }, (_, i) => ({ id: `${e.exercise.id}${i}` })) }))
      .map((e, i) => (i === 0 ? { ...e, _shortKeep: 2, _shortOf: 4, sets: [{ id: 'a' }, { id: 'b' }, { id: 'c' }] } : e)); // one set added back to the bench
    expect(classifyFinish(done).isEndedEarly).toBe(false);
    expect(shouldConfirmBeforeFinish(done)).toBe(false);
    const baseline = routineBaseline(DAY_ONE);
    const finished = finishedStructure({
      slots: done, baseline, servedSets: servedSetCounts({ slots: done }),
      workingLogged: Object.fromEntries(done.map((e) => [e.exercise.id, e.sets.length])), adjustments: { bench: 1 },
    });
    expect(compareWorkoutStructure(baseline, finished).changed).toBe(false);
  });
  test('Add set, Remove set and extra sets on a shortened lift are never a change to it, before or after Full workout', () => {
    const baseline = routineBaseline(DAY_ONE);
    const changed = (slotsNow, adjustments, logged) => compareWorkoutStructure(baseline, finishedStructure({
      slots: slotsNow, baseline, servedSets: servedSetCounts({ slots: slotsNow }), workingLogged: { bench: logged }, adjustments,
    })).changed;
    const trimmed = (n) => DAY_ONE.map((e, i) => (i === 0 ? { ...e, _shortKeep: 2, _shortOf: 4, sets: Array.from({ length: n }, (_, k) => ({ id: k })) } : e));
    for (const [by, logged] of [[1, 3], [-1, 1], [3, 5]]) {
      const adjustments = { bench: by, row: 0 };
      expect(changed(trimmed(logged), adjustments, logged)).toBe(false);
      const back = settleRestored(trimmed(logged), restoreFullWorkout(trimmed(logged)), adjustments);
      expect(back.adjustments).toEqual({ row: 0 });
      expect(changed(back.list, back.adjustments, logged)).toBe(false);
      expect(changed(back.list, { bench: 2 }, logged)).toBe(true); // added after Full workout: the person's own change
    }
    expect(changed(DAY_ONE, { bench: 1 }, 5)).toBe(true);
  });
  test('only the lifts given back are settled; the rest keep their added sets', () => {
    const out = settleRestored(live, restoreFullWorkout(live), { bench: 1, elsewhere: 2 });
    expect(out.adjustments).toEqual(live[0]._shortKeep === undefined ? { bench: 1, elsewhere: 2 } : { elsewhere: 2 });
    expect(out.list).toEqual(DAY_ONE);
  });
  test('a lift left out follows its logged sets, not whether it was opened', () => {
    const out = { ...DAY_ONE[2], _shortKeep: 0, _shortOf: 3, _timeCrunchSkipped: true };
    const list = [DAY_ONE[0], out];
    expect(followLoggedSets(list)).toBe(list);
    const logged = followLoggedSets([DAY_ONE[0], { ...out, sets: [{ id: 's' }] }]);
    expect(logged[1]._timeCrunchSkipped).toBe(false);
    expect(logged[0]).toBe(DAY_ONE[0]);
    expect(followLoggedSets([{ ...logged[1], sets: [] }])[0]._timeCrunchSkipped).toBe(true);
  });
  test('a planned lift nobody left out still makes a workout end early', () => {
    expect(classifyFinish([{ ...DAY_ONE[0], sets: [{ id: 's' }] }, DAY_ONE[1]]).isEndedEarly).toBe(true);
  });
});

test('a shortfall is by choice under 60% of the plan, when choosing explains it', () => {
  const by = (planned, done, leftOut) => shortfallByChoice({ planned, done, leftOut, floor: 0.6 });
  expect(by(50, 25, 25)).toBe(true);
  expect(by(50, 0, 50)).toBe(true);
  expect(by(50, 25, 10)).toBe(true); // 25 of the 40 asked for would otherwise have been judged
  expect(by(50, 10, 30)).toBe(true);
  expect(by(50, 30, 20)).toBe(false); // 60% done
  expect(by(50, 25, 0)).toBe(false);
  expect(by(50, 5, 5)).toBe(false); // mostly missed
  expect(by(0, 0, 5)).toBe(false);
});

describe('what the finish records', () => {
  const plannedFor = (e) => e.routineExercise.recommendedSets;
  const loggedFor = (e) => e.sets.length;
  const record = (list) => leftOutAtFinish(list, { plannedFor, loggedFor });

  test('nothing for an ordinary workout, or one put back to full', () => {
    expect(record(DAY_ONE)).toEqual([]);
    expect(record(restoreFullWorkout(applyShortOption(DAY_ONE, shortOptions(slots()).options[0])))).toEqual([]);
  });
  test('the sets left out, not the ones done anyway or a lift opened again', () => {
    const three = [{ id: 1 }, { id: 2 }, { id: 3 }, { id: 4 }];
    const lines = record([
      { ...DAY_ONE[0], _shortKeep: 2, _shortOf: 4 },
      { ...DAY_ONE[1], _shortKeep: 2, _shortOf: 4, sets: three },
      { ...DAY_ONE[2], _shortKeep: 0, _shortOf: 3, _timeCrunchSkipped: true },
      { ...DAY_ONE[3], _shortKeep: 0, _shortOf: 3, _timeCrunchSkipped: false },
      { ...DAY_ONE[4], _timeCrunchSkipped: true }, // left out from the More menu, part-way
    ]);
    expect(lines.map((l) => [l.exerciseId, l.planned, l.kept])).toEqual([['bench', 4, 2], ['fly', 3, 0], ['raise', 3, 0]]);
  });
  test('a lift swapped part-way still counts what was left out of it', () => {
    const closed = { ...DAY_ONE[0], _shortKeep: 2, _shortOf: 4, _ownSets: true, routineExercise: { id: 'r-bench', recommendedSets: 1 }, sets: [{ id: 1 }] };
    expect(record([closed])).toMatchObject([{ planned: 4, kept: 2 }]);
  });
  test('round trip through the stored event, a retried finish once, other events never', () => {
    const line = { exerciseId: 'fly', muscle: 'chest', rowId: 'r-fly', planned: 3, kept: 0 };
    const e = shortEvent(line, { workoutId: 'w1', mesocycleWeekId: 'wk1' });
    const stored = { exercise_id: e.exerciseId, muscle: e.muscle, reason_code: e.reasonCode, signals_json: JSON.stringify(e.signals) };
    const read = leftOutByWorkout([stored, stored, { reasonCode: 'session_add_set', signalsJson: '{}' }, { reason_code: e.reasonCode, signals_json: 'not json' }]);
    expect([...read.keys()]).toEqual(['w1']);
    expect(read.get('w1')).toEqual([{ exerciseId: 'fly', muscle: 'chest', planned: 3, kept: 0 }]);
    expect(setsLeftOut(read.get('w1')[0], 1)).toBe(2);
  });
  test('the summary line', () => {
    expect(shortSummary([{ planned: 3, kept: 0 }, { planned: 4, kept: 2 }])).toBe('You chose a shorter workout: 1 exercise left out and 2 sets fewer. Nothing here counts as missed.');
    expect(shortSummary([])).toBeNull();
  });
});

test('chosen part-way through, a set already logged is never taken away', () => {
  const { trimToMinutes } = require('../shortOnTime');
  const s = (sets, compound, done) => ({ sets, restSec: 120, compound, done });
  const keep = trimToMinutes([s(4, true, 2), s(4, true, 0), s(4, false, 3), s(3, false, 1), s(3, false, 0)], 1);
  expect(keep).toEqual([2, 1, 3, 2, 0]);
});
