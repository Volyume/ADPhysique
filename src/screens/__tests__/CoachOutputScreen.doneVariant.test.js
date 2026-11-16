/**
 * P1-03 (LOC-398, review round 1): the coach output screen's "Done" is the
 * screen's one solid action unless the hero decision is drawing its own solid
 * Apply. The hero card reports whether its Apply is on screen (HeroApplyContext),
 * so Done follows what is actually drawn: pending, applied and manual-autonomy
 * (Apply switched off) states are mounted through the real screen with the
 * real engine's output, and in every one there is exactly one solid control
 * among Done and the Apply buttons. Mount pattern: coachValidation/persistence.test.js.
 */

async function mountScreen({ profile = {}, pressApply = false, pressDecline = false, heroCalories = false, engineExtra = {}, wellbeing = null } = {}) {
    jest.resetModules();
    jest.doMock('expo-haptics', () => ({
      impactAsync: jest.fn(() => Promise.resolve()),
      notificationAsync: jest.fn(() => Promise.resolve()),
      selectionAsync: jest.fn(() => Promise.resolve()),
      ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
      NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
    }));
    jest.doMock('@react-navigation/native', () => ({
      useNavigation: () => ({ navigate: jest.fn(), getParent: () => ({ addListener: () => () => {} }) }),
      useFocusEffect: jest.fn(),
    }));
    jest.doMock('expo-notifications', () => ({
      setNotificationHandler: jest.fn(),
      scheduleNotificationAsync: jest.fn(() => Promise.resolve('id')),
      cancelScheduledNotificationAsync: jest.fn(() => Promise.resolve()),
      cancelAllScheduledNotificationsAsync: jest.fn(() => Promise.resolve()),
      getAllScheduledNotificationsAsync: jest.fn(() => Promise.resolve([])),
      getPermissionsAsync: jest.fn(() => Promise.resolve({ status: 'granted' })),
      requestPermissionsAsync: jest.fn(() => Promise.resolve({ status: 'granted' })),
      setNotificationChannelAsync: jest.fn(() => Promise.resolve()),
      addNotificationResponseReceivedListener: jest.fn(() => ({ remove: () => {} })),
      addNotificationReceivedListener: jest.fn(() => ({ remove: () => {} })),
      SchedulableTriggerInputTypes: { DAILY: 'daily', WEEKLY: 'weekly', YEARLY: 'yearly', DATE: 'date', TIME_INTERVAL: 'timeInterval', CALENDAR: 'calendar' },
      AndroidImportance: { MAX: 5, HIGH: 4, DEFAULT: 3, LOW: 2, MIN: 1, NONE: 0 },
      AndroidNotificationPriority: { MAX: 'max', HIGH: 'high', DEFAULT: 'default' },
    }));
    jest.doMock('@shopify/react-native-skia', () => ({
      Canvas: 'Canvas', Path: 'Path', Skia: { Path: { Make: () => ({ moveTo: () => {}, lineTo: () => {}, close: () => {} }) } },
      useFont: () => null, useImage: () => null,
    }));

    // Mock ONLY runWeeklyCoach on the weeklyCoach module; every other export
    // (mapCalsAdherence, corroborateConfidenceLevel) stays real, since the
    // load effect calls those directly too.
    const mockRunWeeklyCoach = jest.fn();
    jest.doMock('../../lib/weeklyCoach', () => {
      const actual = jest.requireActual('../../lib/weeklyCoach');
      return { ...actual, runWeeklyCoach: (...a) => mockRunWeeklyCoach(...a) };
    });

    const mockGetLatestCheckin = jest.fn(() => Promise.resolve({
      weekStart: 0, energyScore: 3, sorenessScore: 2, stressScore: 3,
      calsAdherence: 'hit', trainingPerformance: 'hit', jointPain: false, notes: null,
    }));
    const mockGetCurrentMesocycleWeek = jest.fn(() => Promise.resolve({
      id: 'mw-cur', isDeload: false, awaitingDecision: false, weekIndex: 2, plannedWeeks: 6,
    }));
    const mockGetNextMesocycleWeek = jest.fn(() => Promise.resolve({ id: 'mw-next', is_deload: 0 }));
    // Two rows designed so the clamp's effect is unambiguous:
    //  - chest has 1 set of headroom against a +2 proposal: the NAIVE raw
    //    write would be 21+2=23, which exceeds mrv=22. The clamped write
    //    must be 22, not 23.
    //  - shoulders is already AT its ceiling (22 of 22): the naive raw
    //    write would be 22+2=24, but because next(22) === current(22),
    //    computeVolumeApply emits NO change for it at all -- the raw
    //    proposal must never reach upsertPlannedMuscleVolume as a write.
    const mockGetPlannedMuscleVolume = jest.fn(() => Promise.resolve([
      { muscle: 'chest', planned_sets: 21, mev: 6, mav: 14, mrv: 22 },
      { muscle: 'shoulders', planned_sets: 22, mev: 6, mav: 14, mrv: 22 },
    ]));
    const mockApplyCoachTrainingAdjustmentAtomically = jest.fn(() => Promise.resolve('receipt-id'));

    jest.doMock('../../lib/database', () => {
      const actual = jest.requireActual('../../lib/database');
      return {
        ...actual,
        getLatestCheckin: (...a) => mockGetLatestCheckin(...a),
        getCurrentMesocycleWeek: (...a) => mockGetCurrentMesocycleWeek(...a),
        getNextMesocycleWeek: (...a) => mockGetNextMesocycleWeek(...a),
        getPlannedMuscleVolume: (...a) => mockGetPlannedMuscleVolume(...a),
        applyCoachTrainingAdjustmentAtomically: (...a) => mockApplyCoachTrainingAdjustmentAtomically(...a),
      };
    });
    // This test owns the clamp/persistence seam. Capability/check-in failure
    // posture is driven independently in coachApplySafety.test.js.
    jest.doMock('../../lib/coachApplySafety', () => ({
      loadVolumeIncreaseHolds: jest.fn(async () => new Set()),
    }));

    global.__DEV__ = false;
    if (typeof global.requestAnimationFrame === 'undefined') {
      global.requestAnimationFrame = (cb) => setTimeout(() => cb(Date.now()), 0);
      global.cancelAnimationFrame = (id) => clearTimeout(id);
    }

    const React = require('react');
    const TestRenderer = require('react-test-renderer');
    const useAppStore = require('../../store/useAppStore').default;

    useAppStore.setState({
      user: { id: 'u1', email: 't@e.com', isLocal: false },
      session: { user: { id: 'u1' } },
      tier: 'pro',
      firstRunComplete: true,
      userProfile: { firstName: 'Test', goal: 'lean_gain', units: 'metric', sex: 'male' },
    });

    // The REAL engine, run once with NUT-63's own fixture recipe (the fixed
    // +150 kcal bulk step is irrelevant here, only volumeSignal matters) plus
    // consecutiveExceededWeeks:3 to push volumeSignal to 2 (matches the
    // exceeded-escalation scenario shape already proven under N-COACH-EXCEEDED
    // in scenarios.nutrition.data.js). Computed via requireActual so the
    // canned result handed to the mocked screen import is BYTE-IDENTICAL to
    // what the real engine produces for these inputs, not a hand guess.
    const actualWeeklyCoach = jest.requireActual('../../lib/weeklyCoach');
    const NOW = Date.now();
    const DAY = 86400000;
    const flat = (n = 14, startKg = 85) => {
      const out = [];
      for (let i = 0; i < n; i++) out.push({ loggedAt: NOW - (n - 1 - i) * DAY, weightKg: startKg });
      return out;
    };
    const realResult = actualWeeklyCoach.runWeeklyCoach({
      checkin: {
        weekStart: NOW - 7 * DAY, energyScore: 3, sorenessScore: 2, stressScore: 3,
        calsAdherence: 'hit', trainingPerformance: 'hit', jointPain: false, notes: null,
      },
      morningWeights: flat(),
      sessionsCompleted: 4, sessionsPlanned: 4, prsThisWeek: 0,
      goalPhase: 'maint', weeksInPhase: 4,
      currentCalTarget: 2400, currentStepsTarget: 8000,
      bodyweightKg: 85, units: 'kg', nowMs: NOW,
      consecutiveExceededWeeks: 3,
      ...engineExtra,
    });
    if (!engineExtra.edPatternOpen) expect(realResult.volumeSignal).toBe(2); // sanity: the fixture still produces the delta this test's rows are designed around
    // heroCalories: the same real output with a calorie change made the engine's
    // top decision, so the nutrition card is the hero and carries "Keep as is".
    mockRunWeeklyCoach.mockReturnValue(heroCalories ? {
      ...realResult,
      primary: { domain: 'calories', reasonKey: 'test_hero_calories' },
      adjustments: { ...realResult.adjustments, calories: { change: -150, note: 'Test fixture: a small step down.', applied: false } },
    } : realResult);


    if (wellbeing) {
      const AsyncStorageMod = require('@react-native-async-storage/async-storage');
      await (AsyncStorageMod.default || AsyncStorageMod).setItem('@volyume_wellbeing_mode', wellbeing);
    }
    const Screen = require('../CoachOutputScreen').default;
    const Button = require('../../components/Button').default;
    const useAppStoreLive = require('../../store/useAppStore').default;
    useAppStoreLive.setState({ userProfile: { firstName: 'Test', goal: 'lean_gain', units: 'metric', sex: 'male', ...profile } });
    let tree;
    await TestRenderer.act(async () => {
      tree = TestRenderer.create(
        React.createElement(Screen, {
          navigation: { navigate: jest.fn(), getParent: () => ({ addListener: () => () => {} }) },
          route: { params: { weekStart: 0 } },
        }),
      );
    });
    const settle = async () => TestRenderer.act(async () => {
      for (let i = 0; i < 25; i++) await Promise.resolve();
      await new Promise((r) => setImmediate(r));
      for (let i = 0; i < 15; i++) await Promise.resolve();
    });
    await settle();
    const more = tree.root.findAll((n) => typeof n.props?.accessibilityLabel === 'string' && n.props.accessibilityLabel.startsWith('More adjustments'));
    if (more.length) { await TestRenderer.act(async () => { more[0].props.onPress?.(); await Promise.resolve(); }); }
    // Plain data, read while mounted (a test instance is dead after unmount).
    const read = () => {
      const buttons = tree.root.findAllByType(Button);
      const done = buttons.find((b) => b.props.title === 'Done');
      const applies = buttons.filter((b) => typeof b.props.accessibilityLabel === 'string' && /^Apply\b/.test(b.props.accessibilityLabel));
      return {
        doneVariant: done ? done.props.variant : null,
        applies: applies.map((b) => ({ label: b.props.accessibilityLabel, variant: b.props.variant, pressable: typeof b.props.onPress === 'function' })),
        solidApplies: applies.filter((b) => b.props.variant === 'primary').length,
        applyBtns: applies,
      };
    };
    if (pressApply) {
      const applyBtn = read().applyBtns.find((b) => typeof b.props.onPress === 'function');
      if (applyBtn) {
        await TestRenderer.act(async () => { applyBtn.props.onPress(); for (let i = 0; i < 10; i++) await Promise.resolve(); });
        await TestRenderer.act(async () => { await new Promise((r) => setTimeout(r, 1200)); });
        await settle();
      }
    }
    if (pressDecline) {
      const declineBtn = tree.root.findAllByType(Button).find((b) => typeof b.props.accessibilityLabel === 'string' && /^Keep as is, do not apply/.test(b.props.accessibilityLabel));
      if (declineBtn) {
        await TestRenderer.act(async () => { declineBtn.props.onPress(); for (let i = 0; i < 10; i++) await Promise.resolve(); });
        await settle();
      }
    }
    const { applyBtns, ...out } = read();
    TestRenderer.act(() => { tree.unmount(); });
    return out;
}

// The solid controls the screen draws, by name, so a failure says which.
const solidNames = (r) => [
  ...(r.doneVariant === 'primary' ? ['Done'] : []),
  ...r.applies.filter((a) => a.variant === 'primary').map((a) => a.label),
];

describe('Done is the one solid action unless the hero Apply is drawn', () => {
  jest.setTimeout(30000);

  // The first mount of this screen compiles roughly 300 modules (about 25 MB
  // of Babel output: database, useAppStore, the engines, the screen itself).
  // From a cold Jest cache that is 30 to 50 s, which belongs to no single test:
  // the existing coachValidation/persistence.test.js, same mount pattern, takes
  // 31 s on its first test cold against its 15 s limit. The compile is paid once
  // here, with a budget sized to it, so every test below keeps a 30 s limit
  // for its own work (warm, a mount is under 2 s).
  beforeAll(async () => { await mountScreen(); }, 240000);

  test('hero Apply on screen (pending): Done is secondary; exactly one solid control among Done and Apply', async () => {
    const r = await mountScreen();
    expect(r.doneVariant).toBeTruthy();
    // The fixture's hero decision offers an Apply, so the pending state is real.
    expect(r.applies.filter((a) => a.pressable).length).toBeGreaterThan(0);
    expect(r.solidApplies).toBe(1);
    expect(r.doneVariant).toBe('secondary');
    expect(solidNames(r)).toHaveLength(1);
  });

  test('manual autonomy (Apply switched off): no Apply is drawn and Done is the solid primary', async () => {
    const r = await mountScreen({ profile: { coachAutonomy: 'manual' } });
    expect(r.applies.filter((a) => a.pressable)).toHaveLength(0);
    expect(r.doneVariant).toBe('primary');
  });

  test('after the hero decision is applied its Apply is gone and Done is the solid primary', async () => {
    const r = await mountScreen({ pressApply: true });
    expect(r.solidApplies).toBe(0);
    expect(r.doneVariant).toBe('primary');
  });

  test('a calorie hero pending: its Apply is the one solid control and Done is secondary', async () => {
    const r = await mountScreen({ heroCalories: true });
    expect(r.applies.some((a) => a.pressable)).toBe(true);
    expect(solidNames(r)).toHaveLength(1);
    expect(r.doneVariant).toBe('secondary');
  });

  test('declined ("Keep as is"): the Apply is gone and Done is the solid primary', async () => {
    const r = await mountScreen({ heroCalories: true, pressDecline: true });
    expect(r.solidApplies).toBe(0);
    expect(r.doneVariant).toBe('primary');
    expect(solidNames(r)).toEqual(['Done']);
  });

  // AC-0.5: the screen is never left with no way out that reads as the main
  // action. Under an open ED flag the engine holds the cut (no solid Apply is
  // drawn), and under calm mode the same read applies; Done is then the one
  // solid control. Neither gate is touched: only which button wears the amber.
  test('an open ED flag (engine holds the cut): Done is the one solid control', async () => {
    const r = await mountScreen({ engineExtra: { edPatternOpen: true } });
    expect(r.doneVariant).toBe('primary');
    expect(solidNames(r)).toEqual(['Done']);
  });

  test('calm mode on: Done is the one solid control', async () => {
    const r = await mountScreen({ wellbeing: 'calm' });
    expect(solidNames(r)).toHaveLength(1);
  });
});
