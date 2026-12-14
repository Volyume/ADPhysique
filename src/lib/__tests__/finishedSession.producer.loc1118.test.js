/**
 * LOC-1118 (owner, 14 Dec 2026): "I edit the session at times, swap exercises or do extra sets, but that
 * shouldn't mean the session doesn't count." These tests pin the PRODUCER of `ended_early`: classifyFinish
 * (lib/workoutHelpers.js), which the Finish handler in ActiveWorkoutScreen calls, and then follow what it
 * records through the resolver to the lifter's count (`finished`). A swap or extra sets must never classify as
 * ended early; one planned exercise left untouched does, and it still counts as finished.
 */
import { classifyFinish, swapExerciseInSlot } from '../workoutHelpers';
import {
  resolveWeekSessions, executionSummary, SESSION_STATE,
} from '../blockProgression';

const WEEK = 'week_1';
const ROUTINES = [
  { id: 'r_a', name: 'A', orderIndex: 0 },
  { id: 'r_b', name: 'B', orderIndex: 1 },
];
const set = (n) => ({ id: `s${n}`, weight: 60, reps: 8, setType: 'straight' });
const slot = (id, sets = []) => ({ exercise: { id, name: id }, sets });

// What the Finish handler does with the classification, then what the week reads.
function finishAndCount(slots) {
  const { isEndedEarly } = classifyFinish(slots);
  const workouts = [
    { id: 'w_a', routineId: 'r_a', mesocycleWeekId: WEEK, isCompleted: 1 },
    { id: 'w_b', routineId: 'r_b', mesocycleWeekId: WEEK, isCompleted: 1 },
  ];
  const resolutions = isEndedEarly
    ? [{ mesocycleWeekId: WEEK, routineId: 'r_a', resolution: 'ended_early', resolvedAt: 1000, workoutId: 'w_a' }]
    : [];
  const sessions = resolveWeekSessions({ weekId: WEEK, routines: ROUTINES, workouts, resolutions });
  return { isEndedEarly, summary: executionSummary(sessions), sessions };
}

describe('classifyFinish: what the Finish handler records', () => {
  test('swap one exercise (after logging sets on it) then finish: not ended early, the session counts', () => {
    const swapped = swapExerciseInSlot(slot('squat', [set(1), set(2)]), { exercise: { id: 'legpress', name: 'legpress' } });
    // The new exercise has no sets of its own, the swapped-out one has two: the slot did work.
    const slots = [swapped, slot('rdl', [set(1)])];
    const r = finishAndCount(slots);
    expect(r.isEndedEarly).toBe(false);
    expect(r.summary.completed).toBe(2);
    expect(r.summary.finished).toBe(2);
  });

  test('extra sets on an exercise then finish: not ended early, the session counts', () => {
    const slots = [slot('squat', [set(1), set(2), set(3), set(4), set(5)]), slot('rdl', [set(1)])];
    const r = finishAndCount(slots);
    expect(r.isEndedEarly).toBe(false);
    expect(r.summary.finished).toBe(2);
  });

  test('one planned exercise left untouched then finish: ended early, and still counted as finished', () => {
    const slots = [slot('squat', [set(1), set(2)]), slot('rdl', [])];
    const r = finishAndCount(slots);
    expect(r.isEndedEarly).toBe(true);
    expect(r.sessions.find((s) => s.routineId === 'r_a').state).toBe(SESSION_STATE.ENDED_EARLY);
    // The coaching signal is kept (`completed` excludes it) but the lifter's count includes it.
    expect(r.summary.completed).toBe(1);
    expect(r.summary.endedEarly).toBe(1);
    expect(r.summary.finished).toBe(2);
  });

  test('a session with nothing logged is not an ended-early session', () => {
    expect(classifyFinish([slot('squat', []), slot('rdl', [])]).isEndedEarly).toBe(false);
  });
});

describe('the Finish handler uses the one classifier', () => {
  test('ActiveWorkoutScreen decides ended early through classifyFinish, not its own filter', () => {
    const src = require('fs').readFileSync(require('path').resolve(__dirname, '../../screens/ActiveWorkoutScreen.js'), 'utf8');
    expect(src).toMatch(/classifyFinish\(snapshotExercises\)/);
    expect(src).not.toMatch(/performed\.length > 0 && unperformed\.length > 0/);
  });
});
