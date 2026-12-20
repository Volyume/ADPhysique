/**
 * Usability round one (2026-12-20), A3 (U-009), on the mounted logger: the OS notification prompt is never raised by
 * the app on its own. While a rest runs and the phone has not been asked, one quiet line under the rest strip offers
 * "Turn on alerts" (the only thing that raises the prompt) and "Not now" (remembered for 14 days).
 */
const mockStatus = jest.fn();
const mockRequest = jest.fn(async () => 'granted');
jest.mock('../lib/notifications/permissions', () => ({
  getNotificationPermissionStatus: (...a) => mockStatus(...a),
  requestNotificationPermissions: (...a) => mockRequest(...a),
}));

const {
  TestRenderer,
  useAppStore,
  mountScreen,
  unmountTree,
  preloadScreens,
} = require('./screenMountHarness');
const AsyncStorage = require('@react-native-async-storage/async-storage').default;

preloadScreens(['ActiveWorkoutScreen']);

const KEY = '@volyume_rest_alert_offer_dismissed_at';
const LINE = 'Get an alert when your rest ends, even with the phone locked.';

describe('logger: the rest alert is asked for in context', () => {
  async function actFlush(fn) {
    await TestRenderer.act(async () => {
      if (fn) await fn();
      for (let i = 0; i < 15; i++) await Promise.resolve();
      await new Promise((r) => setImmediate(r));
      for (let i = 0; i < 10; i++) await Promise.resolve();
    });
  }
  const byId = (tree, id) => tree.root.findAll((n) => n.props && n.props.testID === id && typeof n.props.onPress === 'function')[0];
  const offerShown = (tree) => tree.root.findAll((n) => n.props && n.props.testID === 'volyume-rest-alert-offer').length > 0;
  const textsOf = (tree) => tree.root.findAll((n) => n.type === 'Text').map((n) => [].concat(n.props.children).join(''));

  function baseState(over = {}) {
    return {
      user: { id: 'u-a3', isLocal: false },
      session: { user: { id: 'u-a3' } },
      tier: 'pro',
      firstRunComplete: true,
      userProfile: { firstName: 'A', goal: 'lean_gain', units: 'metric' },
      activeWorkout: { id: 'w-a3', userId: 'u-a3', routineId: 'r-a3', startedAt: Date.now(), isCompleted: false },
      workoutStartTime: Date.now(),
      workoutExercises: [{
        exercise: { id: 'exA3', name: 'Bench Press', equipment: 'Barbell', primaryMuscle: 'chest', exerciseType: 'weight_reps', exerciseCategory: 'compound' },
        routineExercise: { id: 're-exA3', recommendedSets: 3, recommendedRepsMin: 8, recommendedRepsMax: 12 },
        sets: [],
      }],
      currentExerciseIndex: 0,
      restTimerActive: true,
      restTimerDuration: 90,
      restTimerRemaining: 84,
      accessibility: { reduceMotion: false },
      ...over,
    };
  }

  async function withLogger(state, fn) {
    const database = require('../lib/database');
    const orig = { ...database };
    database.getLastNWorkoutSets = async () => [];
    database.getWorkoutById = async () => null;
    database.getAllCompletedSetsForExercise = async () => [];
    database.getCurrentMesocycleWeek = async () => null;
    let tree = null;
    try {
      useAppStore.setState(state);
      const Screen = require('../screens/ActiveWorkoutScreen').default;
      tree = (await mountScreen(Screen)).tree;
      await actFlush();
      await fn(tree);
    } finally {
      unmountTree(tree);
      Object.assign(database, orig);
    }
  }

  beforeEach(async () => {
    await AsyncStorage.clear();
    mockStatus.mockReset().mockResolvedValue('undetermined');
    mockRequest.mockClear();
  });

  test('a rest runs and the phone has not been asked: the line shows, and nothing has raised the OS prompt', async () => {
    await withLogger(baseState(), async (tree) => {
      expect(offerShown(tree)).toBe(true);
      expect(textsOf(tree)).toContain(LINE);
      expect(byId(tree, 'volyume-rest-alert-turn-on')).toBeTruthy();
      expect(byId(tree, 'volyume-rest-alert-not-now')).toBeTruthy();
      expect(mockRequest).not.toHaveBeenCalled();
    });
  });

  test('"Turn on alerts" raises the OS prompt once and the line goes', async () => {
    await withLogger(baseState(), async (tree) => {
      await actFlush(() => byId(tree, 'volyume-rest-alert-turn-on').props.onPress());
      expect(mockRequest).toHaveBeenCalledTimes(1);
      expect(offerShown(tree)).toBe(false);
    });
  });

  test('"Not now" hides it, never prompts, and is remembered with the time it was tapped', async () => {
    await withLogger(baseState(), async (tree) => {
      const before = Date.now();
      await actFlush(() => byId(tree, 'volyume-rest-alert-not-now').props.onPress());
      expect(offerShown(tree)).toBe(false);
      expect(mockRequest).not.toHaveBeenCalled();
      expect(Number(await AsyncStorage.getItem(KEY))).toBeGreaterThanOrEqual(before);
    });
  });

  test('dismissed 13 days ago: still quiet. Dismissed 15 days ago: it shows again', async () => {
    const DAY = 24 * 60 * 60 * 1000;
    await AsyncStorage.setItem(KEY, String(Date.now() - 13 * DAY));
    await withLogger(baseState(), async (tree) => { expect(offerShown(tree)).toBe(false); });
    await AsyncStorage.setItem(KEY, String(Date.now() - 15 * DAY));
    await withLogger(baseState(), async (tree) => { expect(offerShown(tree)).toBe(true); });
  });

  test('already granted or denied: no line, no prompt', async () => {
    for (const status of ['granted', 'denied']) {
      mockStatus.mockResolvedValue(status);
      await withLogger(baseState(), async (tree) => {
        expect(offerShown(tree)).toBe(false);
        expect(mockRequest).not.toHaveBeenCalled();
      });
    }
  });

  test('no rest running: no line', async () => {
    await withLogger(baseState({ restTimerActive: false, restTimerRemaining: 0 }), async (tree) => {
      expect(offerShown(tree)).toBe(false);
    });
  });
});
