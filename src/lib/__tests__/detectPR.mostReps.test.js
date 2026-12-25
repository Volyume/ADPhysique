/**
 * A most-reps record is never a hollow one (owner, 24 Dec 2026). Seen on the phone: 100 kg x 8 on file, then today
 * 95 kg x 6 and 95 kg x 7, and the second was marked "PB, was 6 reps". Pins: that many reps must never have been done at
 * that weight or any harder one (heavier, or less help on an assistance machine), and the weight must have been lifted
 * in an EARLIER workout. Every reader of detectPR (the logger, a past workout, the Records tab's mark) says the same.
 */
import { detectPR, detectSetRecords } from '../algorithms';
import { pastWorkoutPRs } from '../pastWorkoutPRs';
import { sessionRecordFocus } from '../exerciseRecordSources';
import { buildRecordLine } from '../workoutRecordLine';

jest.mock('../database', () => ({}));
jest.mock('../haptics', () => ({}));

const EX = { id: 'bench', loadSemantics: 'total' };
const ASSISTED = { id: 'dip', loadSemantics: 'assisted' };
const set = (workoutId, weight, actualReps, id = `${workoutId}-${weight}x${actualReps}`) => ({
  id, workoutId, exerciseId: 'bench', weight, actualReps, setType: 'straight',
});
const mostReps = (s, history, exercise = EX) => detectPR(s, history, exercise, 'kg').find((p) => p.type === 'most_reps_at_weight') ?? null;

describe('most reps at a weight', () => {
  test('fewer reps than a heavier set already has: no record, even with an earlier workout at that weight', () => {
    const history = [set('w1', 100, 8), set('w1', 95, 6)];
    expect(mostReps(set('w2', 95, 7), history)).toBeNull();
  });

  test('the same reps as a heavier set: no record', () => {
    expect(mostReps(set('w2', 95, 8), [set('w1', 100, 8), set('w1', 95, 6)])).toBeNull();
  });

  test('more reps than at that weight and every heavier one: a record, and "was" is the best at that weight', () => {
    expect(mostReps(set('w2', 95, 9), [set('w1', 100, 8), set('w1', 95, 6)])).toMatchObject({ value: 9, previousValue: 6 });
  });

  test('a lighter set with more reps does not stand in the way', () => {
    expect(mostReps(set('w2', 95, 9), [set('w1', 95, 6), set('w1', 60, 20)])).toMatchObject({ previousValue: 6 });
  });

  test('a weight first lifted today, then beaten today: no record', () => {
    expect(mostReps(set('w2', 95, 9), [set('w1', 100, 8), set('w2', 95, 6)])).toBeNull();
    expect(mostReps(set('w2', 95, 9), [set('w2', 95, 6)])).toBeNull();
  });

  test('beaten today with an earlier workout at that weight: a record, naming the true previous best', () => {
    const last = set('w1', 80, 10);
    expect(mostReps(set('w2', 80, 11), [last, set('w2', 80, 8)])).toMatchObject({ previousValue: 10 });
    // Today's own best moves the bar (founder ruling 2026-08-23).
    expect(mostReps(set('w2', 80, 12), [last, set('w2', 80, 11)])).toMatchObject({ previousValue: 11 });
  });

  test('rows straight from the database (snake case) are read the same', () => {
    const row = (workout_id, weight, actual_reps) => ({ workout_id, weight, actual_reps, set_type: 'straight' });
    expect(mostReps(row('w2', 95, 9), [row('w2', 95, 6)])).toBeNull();
    expect(mostReps(row('w2', 95, 9), [row('w1', 95, 6)])).toMatchObject({ previousValue: 6 });
  });

  test('assisted: less help is harder, so it is the lighter assistance that must be beaten', () => {
    const history = [set('w1', 30, 8), set('w1', 40, 6)];
    expect(mostReps(set('w2', 40, 7), history, ASSISTED)).toBeNull();
    expect(mostReps(set('w2', 40, 8), history, ASSISTED)).toBeNull();
    expect(mostReps(set('w2', 40, 9), history, ASSISTED)).toMatchObject({ previousValue: 6 });
    // More help with more reps does not stand in the way.
    expect(mostReps(set('w2', 30, 9), [set('w1', 30, 8), set('w1', 50, 15)], ASSISTED)).toMatchObject({ previousValue: 8 });
    // First time at this assistance today.
    expect(mostReps(set('w2', 40, 9), [set('w1', 30, 8), set('w2', 40, 6)], ASSISTED)).toBeNull();
  });

  test('the other records are untouched: a heavier weight and a better estimated max are still named', () => {
    const types = detectPR(set('w2', 105, 8), [set('w1', 100, 8)], EX, 'kg').map((p) => p.type);
    expect(types).toEqual(['1rm_estimate', 'heaviest_weight']);
  });
});

describe('every reader agrees', () => {
  const prior = [set('w1', 100, 8)];
  const today = [set('w2', 95, 6, 'a'), set('w2', 95, 7, 'b')];

  test('the seen workout holds no record in the logger, the pre-set line or the past-workout summary', () => {
    expect(detectSetRecords(today[1], [...prior, today[0]], EX, 'kg', { celebratedOnly: true })).toEqual([]);
    expect(buildRecordLine({ weight: 95, reps: 7, historySets: [...prior, today[0]], workoutId: 'w2' }).isRecord).toBe(false);
    expect(pastWorkoutPRs({ sets: today, priorSetsByExercise: { bench: prior }, exerciseById: { bench: EX } })).toEqual([]);
  });

  test('the Records tab does not mark the most-reps card for it, and does for a real one', () => {
    const types = (focus) => (focus?.records ?? (focus ? [focus] : [])).map((r) => r.type);
    expect(types(sessionRecordFocus({ todaySets: today, priorSets: prior }))).not.toContain('most_reps_at_weight');
    expect(types(sessionRecordFocus({ todaySets: [set('w2', 100, 9)], priorSets: prior }))).toContain('most_reps_at_weight');
  });
});
