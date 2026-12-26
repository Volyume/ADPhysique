/**
 * An exercise the person adds to a workout (25 Dec 2026): it opens with last workout's own sets and its type's rest, and the
 * weight heading says what the figure counts. Before, it opened with three coach rows, a flat 90 seconds and no note.
 */
import { addedSetCount, lastSessionPlan } from '../addedLift';
import { getReadinessTweak } from '../sessionAdjustments';
import { loadNoteFor } from '../loadNote';
import { restForAdded } from '../exercise/swapCarry';

const entry = (over = {}) => ({ exercise: { id: 'a' }, routineExercise: null, _userAdded: true, ...over });
const sets = [{ weight: 80, reps: 10 }, { weight: 80, reps: 9 }];
const plan = (over = {}) => lastSessionPlan({ entry: entry(), lastSets: sets, position: 1, ...over });

describe('lastSessionPlan', () => {
  test('last workout\'s count and the set at this place', () => {
    expect(plan()).toEqual({ count: 2, follow: true, set: sets[0] });
    expect(plan({ position: 3 }).set).toBeNull();
  });
  test('never for a planned exercise, a first time or a cluster set', () => {
    expect(plan({ entry: entry({ _userAdded: false }) })).toBeNull();
    expect(plan({ entry: entry({ routineExercise: { recommendedSets: 3 } }) })).toBeNull();
    expect(plan({ lastSets: [] })).toBeNull();
    expect(plan({ lastSets: [{ weight: 80, reps: 30, setType: 'myo_reps' }] })).toBeNull();
  });
  test('the coach asking for less, or a long break, keeps the coach\'s numbers and only takes the count', () => {
    expect(plan({ coach: { weight: 70 } })).toMatchObject({ count: 2, follow: false });
    expect(plan({ coach: { weight: 82.5 } }).follow).toBe(true);
    expect(plan({ coach: { weight: 90 }, assisted: true }).follow).toBe(false);
    expect(plan({ layoffDays: 20 }).follow).toBe(false);
  });
  // An eased day used to answer null, which put the stock three rows back: heavier work, by sets, than last time.
  test('an eased day keeps last workout\'s count too, never more than the day allows, and never its weights', () => {
    expect(plan({ eased: true })).toMatchObject({ count: 2, follow: false });
    expect(plan({ eased: true, most: 1 })).toMatchObject({ count: 1, follow: false });
    expect(plan({ most: null }).count).toBe(2);
  });
  test('one heavy set last time opens as that one set: a lower weight for more reps is no easing', () => {
    const one = { lastSets: [{ weight: 110, reps: 3 }] };
    expect(plan({ ...one, coach: { weight: 95, repsTarget: 8, provenance: 'INSUFFICIENT_EVIDENCE' } })).toEqual({ count: 1, follow: true, set: one.lastSets[0] });
    expect(plan({ ...one, coach: { weight: 95, repsTarget: 3 } }).follow).toBe(false);
    for (const provenance of ['SENIOR_RECOVERY_HOLD', 'LOAD_DROP_CONSECUTIVE_MISS']) {
      expect(plan({ ...one, coach: { weight: 95, repsTarget: 8, provenance } }).follow).toBe(false);
    }
  });
  test('the logger counts a reduction as eased, not every answer to how the day feels', () => {
    const src = require('fs').readFileSync(require('path').join(__dirname, '../../screens/ActiveWorkoutScreen.js'), 'utf8');
    expect(src).toContain('eased: localIsDeloadWeek || !!localAuthored || localReadinessReduces,');
    expect(getReadinessTweak('average')).toMatchObject({ reduces: false });
    // A set past last workout's repeats the engine's weight, never an empty box.
    expect(src).toContain('weightWellText(pWeight)');
  });
});

test('addedSetCount belongs to the exercise it was read for', () => {
  expect(addedSetCount(entry({ _lastSets: { exerciseId: 'a', count: 4 } }))).toBe(4);
  expect(addedSetCount(entry({ _lastSets: { exerciseId: 'b', count: 4 } }))).toBeNull();
  expect(addedSetCount(entry())).toBeNull();
});

test('restForAdded: a compound rests longer than an isolation; nothing for a plan row or an unknown type', () => {
  const rest = (ex, over) => restForAdded(entry({ exercise: ex, ...over }));
  const compound = rest({ id: 'a', name: 'Bench Press', equipmentCategory: 'barbell', compoundIsolation: 'compound' });
  const isolation = rest({ id: 'b', name: 'Cable Curl', equipmentCategory: 'cable', compoundIsolation: 'isolation' });
  expect(compound).toBeGreaterThan(isolation);
  expect(rest({ id: 'a', compoundIsolation: 'compound' }, { routineExercise: { id: 'r', recommendedSets: 3 } })).toBeNull();
  expect(rest({ id: 'a', compoundIsolation: 'compound' }, { routineExercise: { id: 'r', restSeconds: 60 } })).toBeNull();
  expect(rest({ id: 'a', equipmentCategory: 'barbell', compoundIsolation: 'compound' }, { routineExercise: { id: 'r' } })).toBe(compound);
  expect(rest({ id: 'c' })).toBeNull();
});

test('loadNoteFor speaks only where the figure is in doubt', () => {
  expect(loadNoteFor({ equipment: 'Dumbbell', loadSemantics: 'per_hand' })).toBe('Weight of one dumbbell');
  expect(loadNoteFor({ equipment: 'Dumbbell' }, { oneSide: true })).toBe('Weight of one dumbbell');
  expect(loadNoteFor({ equipment: 'Kettlebell', loadSemantics: 'per_hand' })).toBe('Weight of one kettlebell');
  expect(loadNoteFor({ equipment: 'Barbell' })).toBe('Bar plus plates');
  expect(loadNoteFor({ equipment: 'Dumbbell' })).toBeNull();
  expect(loadNoteFor({ equipment: 'Cable' })).toBeNull();
  expect(loadNoteFor({ equipment: 'Machine', loadSemantics: 'assisted' })).toBeNull();
});
