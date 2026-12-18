/**
 * Founder request 2026-10-17 (logger): the finish prompts, Remove set and the
 * renumber after a delete or a type change. Pins the pure rules the logger
 * reads, written to FAIL on the code before they existed (none of these
 * helpers were exported):
 *   - missedExercises: an exercise with NO logged set, not one Time Crunch
 *     dropped (_timeCrunchSkipped), in session order, with its index and name;
 *   - missedNamesPhrase: "A", "A and B", "A, B and N more";
 *   - everyExerciseHasWorkingSet: every kept exercise has a non-warm-up set (a
 *     warm-up alone is not "done"); a dropped slot is ignored; an empty list
 *     is never "everything";
 *   - canRemovePendingSet: with a working set logged, any unlogged row may go; with none, the last row stays
 *     working set above what is logged, so it never goes below logged + 1;
 *   - renumberSetsByKind: set numbers per kind in the order given (warm-ups
 *     on their own; every other type together), the SAME split as
 *     setNumberForKind, so the next set logged can never repeat a number.
 */
import {
  missedExercises,
  missedNamesPhrase,
  everyExerciseHasWorkingSet,
  canRemovePendingSet,
  renumberSetsByKind,
  setNumberForKind,
} from '../workoutHelpers';

const ex = (id, name, sets = [], extra = {}) => ({ exercise: { id, name }, sets, ...extra });
const work = (id) => ({ id, setType: 'straight' });
const warm = (id) => ({ id, setType: 'warmup' });

describe('missedExercises', () => {
  test('lists exercises with no logged set, in session order, with index and name', () => {
    const list = [ex('a', 'Bench Press', [work('s1')]), ex('b', 'Row'), ex('c', 'Curl'), ex('d', 'Squat', [warm('s2')])];
    expect(missedExercises(list)).toEqual([
      { index: 1, id: 'b', name: 'Row' },
      { index: 2, id: 'c', name: 'Curl' },
    ]);
  });

  test('an exercise Time Crunch dropped is never missed', () => {
    const list = [ex('a', 'Bench Press', [work('s1')]), ex('b', 'Row', [], { _timeCrunchSkipped: true })];
    expect(missedExercises(list)).toEqual([]);
  });

  test('an exercise with only a warm-up logged counts as touched (the ended-early rule)', () => {
    expect(missedExercises([ex('a', 'Bench Press', [warm('s1')])])).toEqual([]);
  });

  test('empty, null and entries without sets are safe', () => {
    expect(missedExercises([])).toEqual([]);
    expect(missedExercises(null)).toEqual([]);
    expect(missedExercises([{ exercise: { id: 'a', name: 'Row' } }])).toEqual([{ index: 0, id: 'a', name: 'Row' }]);
  });
});

describe('missedNamesPhrase', () => {
  const m = (...names) => names.map((name, i) => ({ index: i, id: String(i), name }));
  test('one, two, three and many names', () => {
    expect(missedNamesPhrase(m('Row'))).toBe('Row');
    expect(missedNamesPhrase(m('Row', 'Curl'))).toBe('Row and Curl');
    expect(missedNamesPhrase(m('Row', 'Curl', 'Squat'))).toBe('Row, Curl and 1 more');
    expect(missedNamesPhrase(m('Row', 'Curl', 'Squat', 'Lunge', 'Dip'))).toBe('Row, Curl and 3 more');
  });
  test('nothing missed is an empty phrase', () => {
    expect(missedNamesPhrase([])).toBe('');
    expect(missedNamesPhrase(undefined)).toBe('');
  });
});

describe('everyExerciseHasWorkingSet', () => {
  test('true when every kept exercise has a non-warm-up set', () => {
    expect(everyExerciseHasWorkingSet([ex('a', 'A', [work('1')]), ex('b', 'B', [warm('2'), work('3')])])).toBe(true);
  });
  test('a warm-up alone is not done', () => {
    expect(everyExerciseHasWorkingSet([ex('a', 'A', [work('1')]), ex('b', 'B', [warm('2')])])).toBe(false);
  });
  test('a dropped slot is ignored, an empty session is not everything', () => {
    expect(everyExerciseHasWorkingSet([ex('a', 'A', [work('1')]), ex('b', 'B', [], { _timeCrunchSkipped: true })])).toBe(true);
    expect(everyExerciseHasWorkingSet([])).toBe(false);
    expect(everyExerciseHasWorkingSet([ex('b', 'B', [], { _timeCrunchSkipped: true })])).toBe(false);
  });
});

describe('canRemovePendingSet', () => {
  // RE-PINNED (slice 2, 2026-12-18; was "only while more than one unlogged row remains", the floor logged + 1): once
  // a working set is logged the last pending row may go too, so the lifter can be done at two sets.
  test('with nothing logged, offered only while more than one row remains', () => {
    expect(canRemovePendingSet(4, 0)).toBe(true);
    expect(canRemovePendingSet(2, 0)).toBe(true);
    expect(canRemovePendingSet(1, 0)).toBe(false); // the only set: Remove exercise is the way out
  });
  test('with a working set logged, every unlogged row may go, the last one included', () => {
    expect(canRemovePendingSet(4, 2)).toBe(true);
    expect(canRemovePendingSet(4, 3)).toBe(true); // the last pending row
    expect(canRemovePendingSet(2, 1)).toBe(true);
    expect(canRemovePendingSet(4, 4)).toBe(false); // nothing pending: nothing to remove
  });
  test('removing down to the sets logged is the floor, and the exercise is then complete', () => {
    let target = 5;
    const logged = 2;
    while (canRemovePendingSet(target, logged)) target -= 1;
    expect(target).toBe(logged);
    expect(logged >= target).toBe(true);
  });
  test('with nothing logged the floor is one set', () => {
    let target = 5;
    while (canRemovePendingSet(target, 0)) target -= 1;
    expect(target).toBe(1);
  });
  test('a non-number target never offers it', () => {
    expect(canRemovePendingSet(undefined, 0)).toBe(false);
    expect(canRemovePendingSet(NaN, 0)).toBe(false);
  });
});

describe('renumberSetsByKind', () => {
  test('warm-ups and other sets are numbered separately, in the order given', () => {
    const sets = [work('a'), warm('b'), { id: 'c', setType: 'dropset' }, warm('d'), work('e')];
    expect(renumberSetsByKind(sets)).toEqual([
      { id: 'a', setNumber: 1 },
      { id: 'b', setNumber: 1 },
      { id: 'c', setNumber: 2 },
      { id: 'd', setNumber: 2 },
      { id: 'e', setNumber: 3 },
    ]);
  });
  test('closes the gap after a delete: 1, 2 not 2, 3', () => {
    expect(renumberSetsByKind([work('b'), work('c')]).map((n) => n.setNumber)).toEqual([1, 2]);
  });
  test('the next set logged follows the last renumbered one (no collision)', () => {
    const kept = [work('b'), work('c')];
    const last = Math.max(...renumberSetsByKind(kept).map((n) => n.setNumber));
    expect(setNumberForKind(kept, false)).toBe(last + 1);
  });
  test('reads set_type as well as setType, defaults to a working set, tolerates null', () => {
    expect(renumberSetsByKind([{ id: 'a', set_type: 'warmup' }, { id: 'b' }])).toEqual([
      { id: 'a', setNumber: 1 }, { id: 'b', setNumber: 1 },
    ]);
    expect(renumberSetsByKind(null)).toEqual([]);
  });
});

describe('lastWorkingSetAt (the Last cell shows only the set at its own position)', () => {
  const { lastWorkingSetAt } = require('../workoutHelpers');
  const prev = [{ id: 'a', weight: 60 }, { id: 'b', weight: 62.5 }, { id: 'c', weight: 65 }];
  test('returns the set at the same position', () => {
    expect(lastWorkingSetAt(prev, 1)).toBe(prev[1]);
  });
  test('returns null, never the last working set, when last time had no set there', () => {
    expect(lastWorkingSetAt(prev, 3)).toBeNull();
    expect(lastWorkingSetAt(prev, 7)).toBeNull();
  });
  test('returns null for no history or a bad index', () => {
    expect(lastWorkingSetAt([], 0)).toBeNull();
    expect(lastWorkingSetAt(undefined, 0)).toBeNull();
    expect(lastWorkingSetAt(prev, -1)).toBeNull();
    expect(lastWorkingSetAt(prev, 1.5)).toBeNull();
  });
});

describe('removeSetState (the Remove set row is always shown)', () => {
  const { removeSetState } = require('../workoutHelpers');
  test('enabled with no reason while a set can be removed', () => {
    expect(removeSetState(4, 0)).toEqual({ enabled: true, reason: null });
    expect(removeSetState(4, 3)).toEqual({ enabled: true, reason: null });
  });
  test('the refusals say why in plain words, and the only-set one points at More then Remove exercise', () => {
    expect(removeSetState(1, 0).reason).toBe('This is your only set. To drop the exercise, use More, then Remove exercise.');
    expect(removeSetState(4, 4).reason).toBe('Every set is logged, so there is no set left to remove.');
  });
  test('disabled with a plain reason when it cannot', () => {
    for (const [t, l] of [[4, 4], [1, 0]]) {
      const s = removeSetState(t, l);
      expect(s.enabled).toBe(false);
      expect(s.reason).toMatch(/^[A-Z][^—–]+\.$/);
    }
  });
});

describe('nextEntrySeed (a new set inherits the preceding working set)', () => {
  const { nextEntrySeed } = require('../workoutHelpers');
  const last = { weight: 80, actualReps: 9, rpe: 9, isPR: true };
  test('no engine numbers: weight and reps come from the preceding working set, not the rep minimum', () => {
    const s = nextEntrySeed({ live: { prefill: false, weight: null, repsTarget: 6 }, lastWorking: last, defaultReps: '' });
    expect(s).toEqual({ weight: 80, reps: 9, isGhost: false });
  });
  test('the engine prescription still wins where it has numbers', () => {
    const s = nextEntrySeed({ live: { prefill: true, weight: 82.5, repsTarget: 6 }, lastWorking: last, defaultReps: '' });
    expect(s).toEqual({ weight: 82.5, reps: 6, isGhost: true });
  });
  test('nothing else of the logged set travels', () => {
    const s = nextEntrySeed({ live: { prefill: false, repsTarget: 6 }, lastWorking: last, defaultReps: '' });
    expect(Object.keys(s).sort()).toEqual(['isGhost', 'reps', 'weight']);
  });
  test('with no preceding working set the placeholder rep target is used', () => {
    expect(nextEntrySeed({ live: { prefill: false, repsTarget: 6 }, lastWorking: null, defaultReps: '' }).reps).toBe(6);
  });
});
