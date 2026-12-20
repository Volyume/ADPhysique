/**
 * B1 (usability round one, 2026-12-20): a workout left open is named and recoverable.
 *
 * Pins, as behaviour: the snapshot carries the real last activity and a restore gives it back (so the logger's
 * 4 hour "Resume workout?" check can fire after a kill), and the plain-words facts Today and the
 * "start another" refusal read (name, when it started, sets logged).
 */
const mockGetWorkoutById = jest.fn();
jest.mock('../database', () => ({
  ...jest.requireActual('../database'),
  getWorkoutById: (...a) => mockGetWorkoutById(...a),
}));

const AsyncStorage = require('@react-native-async-storage/async-storage');
const storage = AsyncStorage.default ?? AsyncStorage;
const useAppStore = require('../../store/useAppStore').default;
const {
  openWorkoutTitle, countLoggedSets, setsLoggedLine, startedLine, isStaleOpenWorkout,
  rememberOpenWorkoutName, rememberedOpenWorkoutName, STALE_OPEN_WORKOUT_MS,
} = require('../openWorkout');
const { refuseStartWhileLive } = require('../sessionStart');

const HOUR = 3600 * 1000;

async function snapshotOf() {
  const keys = await storage.getAllKeys();
  const key = keys.find((k) => /active_workout/i.test(k));
  return { key, snap: JSON.parse(await storage.getItem(key)) };
}

describe('the snapshot keeps the real last activity and a restore gives it back', () => {
  beforeEach(async () => {
    await storage.clear();
    mockGetWorkoutById.mockReset();
    useAppStore.setState({ user: { id: 'u1' }, activeWorkout: null, workoutExercises: [], lastActivityAt: null });
  });

  test('a restore after a kill returns the stored last activity, not "now"', async () => {
    const now = Date.now();
    useAppStore.getState().startWorkout({ id: 'w1', routineId: 'r1' }, [{ exercise: { id: 'e1', name: 'Squat' }, sets: [] }]);
    useAppStore.setState({ lastActivityAt: now - 6 * HOUR });
    useAppStore.getState().updateLastActivity(); // writes the snapshot too
    // Make the stored value six hours old, as it would be after a long gap.
    const { key, snap } = await snapshotOf();
    expect(Number.isFinite(snap.lastActivityAt)).toBe(true);
    await storage.setItem(key, JSON.stringify({ ...snap, lastActivityAt: now - 6 * HOUR }));
    // The process dies: memory is gone.
    useAppStore.setState({ activeWorkout: null, workoutExercises: [], lastActivityAt: null });
    mockGetWorkoutById.mockResolvedValue({ id: 'w1', isCompleted: 0 });
    expect(await useAppStore.getState().restoreActiveWorkout('u1')).toBe(true);
    const restored = useAppStore.getState().lastActivityAt;
    expect(restored).toBe(now - 6 * HOUR);
    expect(isStaleOpenWorkout(restored)).toBe(true);
  });

  test('an older snapshot with no lastActivityAt falls back to its save time', async () => {
    useAppStore.getState().startWorkout({ id: 'w1', routineId: null }, []);
    const { key, snap } = await snapshotOf();
    const { lastActivityAt, ...old } = snap;
    await storage.setItem(key, JSON.stringify({ ...old, savedAt: Date.now() - 5 * HOUR }));
    useAppStore.setState({ activeWorkout: null, workoutExercises: [], lastActivityAt: null });
    mockGetWorkoutById.mockResolvedValue({ id: 'w1', isCompleted: 0 });
    await useAppStore.getState().restoreActiveWorkout('u1');
    expect(isStaleOpenWorkout(useAppStore.getState().lastActivityAt)).toBe(true);
  });

  test('a fresh session is not stale', async () => {
    useAppStore.getState().startWorkout({ id: 'w1', routineId: null }, []);
    expect(isStaleOpenWorkout(useAppStore.getState().lastActivityAt)).toBe(false);
  });
});

describe('plain words for an open workout', () => {
  const at = (y, mo, d, h, mi) => new Date(y, mo, d, h, mi).getTime();

  test('started line: today, yesterday, older', () => {
    const now = at(2026, 11, 20, 20, 0);
    expect(startedLine(at(2026, 11, 20, 18, 40), now)).toBe('Started today at 18:40');
    expect(startedLine(at(2026, 11, 19, 7, 5), now)).toBe('Started yesterday at 07:05');
    expect(startedLine(at(2026, 11, 8, 18, 40), now)).toBe('Started on Tue 8 Dec');
    expect(startedLine(null, now)).toBeNull();
  });

  test('sets line and count', () => {
    const ex = [{ sets: [{}, {}] }, { sets: [{}], swappedOutSets: [{ sets: [{}] }] }];
    expect(countLoggedSets(ex)).toBe(4);
    expect(setsLoggedLine(12)).toBe('12 sets logged');
    expect(setsLoggedLine(1)).toBe('1 set logged');
    expect(setsLoggedLine(0)).toBe('No sets logged yet');
  });

  test('title: routine name, else the exercises, else Workout', () => {
    expect(openWorkoutTitle({ routineName: ' Upper A ' })).toBe('Upper A');
    expect(openWorkoutTitle({ exerciseNames: ['Squat', 'Bench'] })).toBe('Squat & Bench');
    expect(openWorkoutTitle({})).toBe('Workout');
  });

  test('stale means more than four hours', () => {
    const now = 10 * HOUR;
    expect(isStaleOpenWorkout(now - STALE_OPEN_WORKOUT_MS - 1, now)).toBe(true);
    expect(isStaleOpenWorkout(now - STALE_OPEN_WORKOUT_MS, now)).toBe(false);
  });
});

describe('starting another workout while one is open', () => {
  test('names the open workout and leads with Return to workout', () => {
    rememberOpenWorkoutName('r9', 'Upper A');
    expect(rememberedOpenWorkoutName('r9')).toBe('Upper A');
    const alert = jest.fn();
    const openLive = jest.fn();
    expect(refuseStartWhileLive({ activeWorkout: { id: 'w', routineId: 'r9' }, alert, openLive })).toBe(true);
    const [title, body, buttons] = alert.mock.calls[0];
    expect(title).toBe('Upper A is still open');
    expect(body).toMatch(/finish or discard/);
    expect(buttons[0]).toMatchObject({ text: 'Return to workout' });
    expect(buttons[0].style).toBeUndefined();
    expect(buttons[1]).toMatchObject({ text: 'Not now', style: 'cancel' });
    buttons[0].onPress();
    expect(openLive).toHaveBeenCalledTimes(1);
  });
});
