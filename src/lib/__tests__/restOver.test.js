jest.mock('../../store/useAppStore', () => ({ __esModule: true, default: { subscribe: jest.fn() } }));
import { restOverChange } from '../restOver';

const T = 1_800_000_000_000;
const base = { activeWorkout: { id: 'w' }, workoutExercises: [{ sets: [1] }], restTimerActive: false, restTimerEndsAt: null };
const resting = { ...base, restTimerActive: true, restTimerEndsAt: T };

describe('restOverChange', () => {
  test('a rest that runs out starts the count at its own end time', () => {
    expect(restOverChange(base, resting, T)).toBe(T);
    expect(restOverChange(base, resting, T - 500)).toBe(T); // the tick rounds to the nearest second
    expect(restOverChange(base, resting, T + 45_000)).toBe(T); // the phone was locked
  });
  test('Skip is not over', () => {
    expect(restOverChange(base, resting, T - 20_000)).toBeNull();
  });
  test('a new rest, a logged set and the end of the workout clear it', () => {
    expect(restOverChange(resting, base, T)).toBeNull();
    expect(restOverChange({ ...base, workoutExercises: [{ sets: [1, 2] }] }, base, T)).toBeNull();
    expect(restOverChange({ ...base, activeWorkout: null }, base, T)).toBeNull();
  });
  test('anything else leaves it alone', () => {
    expect(restOverChange({ ...base, other: 1 }, base, T)).toBeUndefined();
    expect(restOverChange({ ...resting, restTimerRemaining: 5 }, resting, T)).toBeUndefined();
  });
});
