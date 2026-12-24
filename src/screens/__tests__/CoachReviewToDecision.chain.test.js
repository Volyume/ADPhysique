/**
 * The whole path the owner reported (LOC-858): the Coach home advertises last
 * week's review, the review opens for THAT week, its decision row opens the
 * coaching decision for THAT week, and the decision screen shows that week's
 * decision. CoachReviewScreen.week.test.js pins the review and the hand-off to
 * navigation; this suite follows the hand-off into the REAL CoachOutputScreen
 * (mounted the way coachValidation/persistence.test.js mounts it, with the real
 * engine) so the destination is checked too, not just the call.
 *
 * Two weeks are seeded. LAST week was checked in (a hard week: low energy,
 * high soreness and stress, calories missed), so the engine's real output for
 * it is a decision with training and nutrition content. The CURRENT week has
 * no check-in. The decision screen must show last week's range and decision
 * and none of the current week's range. A review that handed the screen no
 * week (the fault on main 541118a9e) lands on the current week, which fails
 * these assertions.
 *
 * LOC-866 (the clock): the whole path runs on EACH of the seven weekdays (the
 * clock is faked per case, and only Date: every timer and promise stays real).
 * It used to fail from Friday to Sunday: the decision screen re-ran the engine
 * on today's clock for a PAST week, last week's weigh-ins had left the 7-day
 * window, the screen drew "Not enough to go on yet" and then SAVED that hold
 * over the week's real decision. The same past week must read the same on every
 * day, and opening it must never rewrite what was stored for it.
 */
import { create, act } from 'react-test-renderer';
import { Text } from 'react-native';
import { startOfWeek } from 'date-fns/startOfWeek';

// Only Date is faked (jest.setSystemTime per case); every timer and promise stays real.
jest.useFakeTimers({
  doNotFake: ['hrtime', 'nextTick', 'performance', 'queueMicrotask', 'requestAnimationFrame', 'cancelAnimationFrame', 'requestIdleCallback', 'cancelIdleCallback', 'setImmediate', 'clearImmediate', 'setInterval', 'clearInterval', 'setTimeout', 'clearTimeout'],
});

const mockNavigation = { getParent: () => ({ addListener: () => () => {} }), navigate: jest.fn(), setOptions: jest.fn() };
const DAY = 24 * 60 * 60 * 1000;
// The seven days the whole path must read the same on: Monday 30 Nov to Sunday 6 Dec 2026.
const WEEKDAYS = [
  ['Monday', new Date(2026, 10, 30, 10, 0, 0)],
  ['Tuesday', new Date(2026, 11, 1, 10, 0, 0)],
  ['Wednesday', new Date(2026, 11, 2, 10, 0, 0)],
  ['Thursday', new Date(2026, 11, 3, 10, 0, 0)],
  ['Friday', new Date(2026, 11, 4, 10, 0, 0)],
  ['Saturday', new Date(2026, 11, 5, 10, 0, 0)],
  ['Sunday evening', new Date(2026, 11, 6, 23, 30, 0)],
];
let THIS_MONDAY;
let LAST_MONDAY;
function setClock(date) {
  jest.setSystemTime(date);
  THIS_MONDAY = startOfWeek(new Date(), { weekStartsOn: 1 }).getTime();
  LAST_MONDAY = startOfWeek(new Date(THIS_MONDAY - 3 * DAY), { weekStartsOn: 1 }).getTime();
  global.__lastMonday = LAST_MONDAY;
}

jest.mock('../../lib/database', () => {
  const actual = jest.requireActual('../../lib/database');
  const sets = (workoutId, at, n) => Array.from({ length: n }, (_, i) => ({
    id: `${workoutId}-s${i}`, workoutId, exerciseId: 'ex-bench', weight: 60, actualReps: 8, setType: 'straight', createdAt: at + i,
  }));
  return {
    ...actual,
    getAllWorkouts: jest.fn(() => Promise.resolve([
      { id: 'last-0', isCompleted: true, startedAt: global.__lastMonday + DAY, jointDiscomfort: 0 },
      { id: 'last-1', isCompleted: true, startedAt: global.__lastMonday + 2 * DAY, jointDiscomfort: 0 },
    ])),
    getCompletedWorkoutSets: jest.fn(() => Promise.resolve([
      ...sets('last-0', global.__lastMonday + DAY, 3), ...sets('last-1', global.__lastMonday + 2 * DAY, 3),
    ])),
    getAllExercises: jest.fn(() => Promise.resolve([{ id: 'ex-bench', name: 'Bench Press', primaryMuscle: 'chest', secondaryMuscles: [] }])),
    getExerciseLookup: jest.fn(async () => {
      const db = jest.requireMock('../../lib/database');
      const { buildExerciseLookup } = jest.requireActual('../../lib/exercise/lookup');
      return buildExerciseLookup(await db.getAllExercises());
    }),
    getRecentCheckins: jest.fn(() => Promise.resolve(global.__recentCheckins ?? [])),
    getNutritionTargets: jest.fn(() => Promise.resolve(global.__targets ?? null)),
    // the ED flag: open or not (LOC-866, the live safety state a past week must still show)
    getOpenEdPatternFlag: jest.fn(() => Promise.resolve(global.__openFlag ?? null)),
    raiseEdPatternFlag: jest.fn(() => Promise.resolve()),
    clearEdPatternFlag: jest.fn(() => Promise.resolve()),
    // only last week was checked in
    getLatestCheckin: jest.fn((_userId, weekStart) => Promise.resolve(
      weekStart === global.__lastMonday
        ? { weekStart, energyScore: 1, sorenessScore: 5, stressScore: 5, calsAdherence: 'missed', trainingPerformance: 'missed', jointPain: false, notes: null }
        : null,
    )),
    // 60 mornings of weights ending on last week's Sunday, so last week has a trend to read
    getMorningWeights: jest.fn(() => Promise.resolve(
      global.__weights ? global.__weights() : Array.from({ length: 60 }, (_, i) => ({ loggedAt: global.__lastMonday + 6 * DAY - i * DAY, weightKg: 85 + i * 0.01 })),
    )),
    getWeeklySessionStats: jest.fn((_userId, weekStart) => Promise.resolve(
      weekStart === global.__lastMonday ? { completed: 2, planned: 4 } : { completed: 0, planned: 4 },
    )),
    getCoachOutputWeekStartsSince: jest.fn(() => Promise.resolve([global.__lastMonday - 21 * DAY, global.__lastMonday - 14 * DAY, global.__lastMonday - 7 * DAY])),
    getWeeklyPRCount: jest.fn(() => Promise.resolve(0)),
    getCurrentMesocycleWeek: jest.fn(() => Promise.resolve(null)),
    getNextMesocycleWeek: jest.fn(() => Promise.resolve(null)),
    getPlannedMuscleVolume: jest.fn(() => Promise.resolve([])),
    // The stored decisions, in memory, with the real database's reads: newest week before `beforeWeekStart`.
    saveCoachOutput: jest.fn(async (_userId, data) => {
      global.__coachStore.set(Number(data.weekStart), JSON.parse(JSON.stringify(data)));
      return 'row';
    }),
    getLatestCoachOutput: jest.fn(async (_userId, { beforeWeekStart } = {}) => {
      const weeks = [...global.__coachStore.keys()]
        .filter((w) => !Number.isFinite(beforeWeekStart) || w < beforeWeekStart)
        .sort((x, y) => y - x);
      return weeks.length ? JSON.parse(JSON.stringify(global.__coachStore.get(weeks[0]))) : null;
    }),
  };
});
// The engine is the real one. The only wrapper: when a case asks for it, the call made on the LIVE clock (the safety
// pass on a past week) comes back carrying an FFM-floor or rapid-loss hold, as it would for a person whose inputs
// produce one, so the screen's wiring (not the engine's thresholds) is what is under test.
jest.mock('../../lib/weeklyCoach', () => {
  const actual = jest.requireActual('../../lib/weeklyCoach');
  return {
    ...actual,
    runWeeklyCoach: jest.fn((inputs) => {
      const real = actual.runWeeklyCoach(inputs);
      const live = Math.abs((inputs.nowMs ?? Date.now()) - Date.now()) < 60 * 1000;
      if (!live || !global.__liveHold) return real;
      const held = real.heldDecisions ?? [];
      return global.__liveHold === 'ffm_floor'
        ? { ...real, ffmFloorHeld: true, heldDecisions: [{ type: 'ffm_floor', reason: 'Calories held at your floor.' }, ...held], adjustments: { ...real.adjustments, calories: null } }
        : { ...real, rapidLossCorrectionApplied: true, heldDecisions: [{ type: 'rapid_loss_corrected', reason: 'Your weight is falling quickly.' }, ...held], adjustments: { ...real.adjustments, calories: null } };
    }),
  };
});
jest.mock('../../hooks/useTheme', () => ({
  __esModule: true,
  default: () => require('../../styles/theme').resolveTheme({ redesign: true, theme: 'dark' }),
}));
jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
  selectionAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
}));
jest.mock('@react-navigation/native', () => ({ useNavigation: () => mockNavigation, useFocusEffect: jest.fn() }));
jest.mock('../../navigation/navigateCrossTab', () => ({ navigateCrossTab: jest.fn(), navigateInStackOrCrossTab: jest.fn() }));
jest.mock('expo-notifications', () => ({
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
jest.mock('@shopify/react-native-skia', () => ({
  Canvas: 'Canvas', Path: 'Path', Skia: { Path: { Make: () => ({ moveTo: () => {}, lineTo: () => {}, close: () => {} }) } },
  useFont: () => null, useImage: () => null,
}));

global.__coachStore = new Map();
setClock(WEEKDAYS[1][1]);

import CoachReviewScreen from '../CoachReviewScreen';
import CoachOutputScreen from '../CoachOutputScreen';
import useAppStore from '../../store/useAppStore';
import { navigateInStackOrCrossTab } from '../../navigation/navigateCrossTab';
require('../../lib/exercise/lookup');
require('../../styles/theme');

const flush = () => act(async () => {
  for (let i = 0; i < 25; i++) await Promise.resolve();
  await new Promise((r) => setImmediate(r));
  for (let i = 0; i < 15; i++) await Promise.resolve();
});
const mounted = [];
async function mount(element) {
  let tree;
  await act(async () => { tree = create(element); });
  mounted.push(tree);
  await flush();
  return tree;
}
afterEach(async () => {
  while (mounted.length) {
    const tree = mounted.pop();
    try { await act(async () => { tree.unmount(); }); } catch (_) { /* already unmounted */ }
  }
});
const texts = (tree) => tree.root.findAllByType(Text).map((n) => {
  const c = n.props.children;
  return Array.isArray(c) ? c.join('') : String(c);
});
// RE-PINNED (LOC-866, F-135): the decision writes its week range as the weekly check-in does
// ("Mon 23 Nov – Sun 29 Nov", checkinDerive.formatWeekRange, no year), not "23 Nov to 29 Nov 2026".
const decisionRangeFor = (mondayMs) => require('../../lib/checkinDerive').formatWeekRange(new Date(mondayMs));
// RE-PINNED (LOC-866, F-136): the review writes its week as the weekly check-in does ("Mon 23 Nov – Sun 29 Nov").
const reviewRangeFor = (mondayMs) => require('../../lib/checkinDerive').formatWeekRange(new Date(mondayMs));
const joined = (tree) => texts(tree).join('\n').replace(/[\u00a0\u202f]/g, ' ');

describe('Coach review row -> coaching decision, for the week that was advertised', () => {
  jest.setTimeout(30000);

  beforeEach(() => {
    jest.clearAllMocks();
    global.__coachStore.clear();
    useAppStore.setState({
      user: { id: 'u1', email: 't@e.com', isLocal: false },
      session: { user: { id: 'u1' } },
      tier: 'pro',
      firstRunComplete: true,
    });
  });

  // The clock for one case, then the profile that depends on it.
  function startOn(date) {
    setClock(date);
    useAppStore.setState({
      userProfile: { firstName: 'Test', goal: 'lean_gain', units: 'metric', sex: 'male', phaseStartedAt: LAST_MONDAY - 28 * DAY },
    });
  }

  test.each(WEEKDAYS)('on %s: last week\'s review, its decision row, then last week\'s decision with its content', async (_day, date) => {
    startOn(date);
    // 1. the review opens for the advertised week, not the current one
    const review = await mount(<CoachReviewScreen route={{ params: { weekStart: LAST_MONDAY } }} />);
    expect(texts(review)).toContain(reviewRangeFor(LAST_MONDAY));
    expect(texts(review)).not.toContain(reviewRangeFor(THIS_MONDAY));

    // 2. it has a way on to the decision, and pressing it asks for CoachOutput of that week
    const row = review.root.findAll((n) => typeof n.props?.onPress === 'function'
      && /decision/i.test(String(n.props.accessibilityLabel || '')))[0];
    expect(row).toBeDefined();
    await act(async () => { row.props.onPress(); });
    expect(navigateInStackOrCrossTab).toHaveBeenCalledTimes(1);
    const [, , screenName, params] = navigateInStackOrCrossTab.mock.calls[0];
    expect(screenName).toBe('CoachOutput');
    expect(params).toEqual({ weekStart: LAST_MONDAY });

    // 3. the decision screen, opened with exactly those params, shows that week's decision
    const decision = await mount(<CoachOutputScreen navigation={mockNavigation} route={{ name: screenName, params }} />);
    const text = joined(decision);
    expect(text).toContain(decisionRangeFor(LAST_MONDAY));
    expect(text).not.toContain(decisionRangeFor(THIS_MONDAY));
    // what changes in training, with its reason
    expect(text).toContain('Training next week');
    expect(text).toContain('Pull back 2 sets per muscle group');
    expect(text).toContain('Your recovery dipped this week');
    // nutrition: unchanged targets, said plainly
    expect(text).toContain('Calorie target stays the same');
    // reasoning and evidence, confidence, how it was made, last week's own numbers
    expect(text).toContain('How this decision was made');
    expect(text).toMatch(/Based on (\d+|your) morning weigh-ins?/);
    expect(text).toContain('2 of 4'); // last week's sessions
    expect(text).toContain('Severe'); // last week's soreness (re-pinned 2026-12-20, design audit nine: the fifth point is one word)
    // next steps and the past decisions
    // RE-PINNED (LOC-978, render pass 2): the decision's history row is named "Coaching history", as the approved frame has it.
    expect(text).toContain('Next');
    expect(text).toContain('Coaching history');
    // and the decision that was saved for it is the real one, not a hold for want of weigh-ins
    const saved = require('../../lib/database').saveCoachOutput.mock.calls.filter(([, d]) => d.weekStart === LAST_MONDAY);
    expect(saved.length).toBeGreaterThan(0);
    for (const [, d] of saved) expect(d.hasEnoughData).toBe(true);
  });

  test.each(WEEKDAYS)('on %s: the current week, which has no check-in, is not where the advertised review leads', async (_day, date) => {
    startOn(date);
    // What main 541118a9e effectively did: land on 30 Nov to 6 Dec. That week
    // has no decision, so none of last week's decision content may be there.
    const decision = await mount(<CoachOutputScreen navigation={mockNavigation} route={{ name: 'CoachOutput', params: { weekStart: THIS_MONDAY } }} />);
    const text = joined(decision);
    expect(text).not.toContain('Pull back 2 sets per muscle group');
    expect(text).not.toContain('Your recovery dipped this week');
    expect(text).not.toContain(decisionRangeFor(LAST_MONDAY));
  });
  test('a past week\'s stored decision survives reopening it later in the week, byte for byte', async () => {
    // First opened early in the week: the decision is computed for last week and stored.
    startOn(WEEKDAYS[1][1]); // Tuesday
    const params = () => ({ weekStart: LAST_MONDAY });
    const first = await mount(<CoachOutputScreen navigation={mockNavigation} route={{ name: 'CoachOutput', params: params() }} />);
    expect(joined(first)).toContain('Pull back 2 sets per muscle group');
    const database = require('../../lib/database');
    // a mark only the stored record carries: a re-run and re-save would drop it
    global.__coachStore.get(LAST_MONDAY).testMark = 'stored on the Tuesday';
    const storedAtFirstOpen = JSON.parse(JSON.stringify(global.__coachStore.get(LAST_MONDAY)));
    expect(storedAtFirstOpen.hasEnoughData).toBe(true);
    database.saveCoachOutput.mockClear();

    // Reopened on each later day: nothing is written for that week, and what is stored is unchanged.
    for (const [, date] of WEEKDAYS.slice(2)) {
      setClock(date);
      const again = await mount(<CoachOutputScreen navigation={mockNavigation} route={{ name: 'CoachOutput', params: params() }} />);
      expect(joined(again)).toContain('Pull back 2 sets per muscle group');
      expect(joined(again)).not.toContain('Not enough to go on yet');
    }
    expect(database.saveCoachOutput.mock.calls.filter(([, d]) => d.weekStart === LAST_MONDAY)).toHaveLength(0);
    expect(global.__coachStore.get(LAST_MONDAY)).toEqual(storedAtFirstOpen);
  });

  test('a past week that was checked in but never opened is computed for THAT week, whatever the day it is first opened', async () => {
    // Nothing stored. First opened on Sunday evening: the decision is the one the week earned.
    startOn(WEEKDAYS[6][1]);
    const first = await mount(<CoachOutputScreen navigation={mockNavigation} route={{ name: 'CoachOutput', params: { weekStart: LAST_MONDAY } }} />);
    expect(joined(first)).toContain('Pull back 2 sets per muscle group');
    expect(global.__coachStore.get(LAST_MONDAY).hasEnoughData).toBe(true);
  });
});

// LOC-866, CEO ruling (option A): a past week is judged on its own clock AND the live safety state still shows.
describe('a past week keeps the live safety state on top of its own decision', () => {
  jest.setTimeout(60000);
  const { ED_PATTERN_LOCKOUT_COPY } = require('../../lib/whyThisTemplates');
  const calorieApplyRows = (tree) => tree.root.findAll((n) => typeof n.props?.onPress === 'function'
    && /^Apply: .*(calorie|kcal)/i.test(String(n.props.accessibilityLabel || '')));
  function startOn(date) {
    setClock(date);
    useAppStore.setState({
      userProfile: { firstName: 'Test', goal: 'lean_gain', units: 'metric', sex: 'male', phaseStartedAt: LAST_MONDAY - 28 * DAY },
    });
  }
  const GOAL_TARGETS = { targetKcal: 2400, proteinG: 150, carbsG: 250, fatG: 70, tdee: 2700, goal: 'lean_gain' };
  const open = (week) => mount(<CoachOutputScreen navigation={mockNavigation} route={{ name: 'CoachOutput', params: { weekStart: week } }} />);

  beforeEach(() => {
    jest.clearAllMocks();
    global.__coachStore.clear();
    global.__openFlag = null;
    global.__recentCheckins = null;
    global.__weights = null;
    global.__liveHold = null;
    global.__targets = GOAL_TARGETS;
    useAppStore.setState({
      user: { id: 'u1', email: 't@e.com', isLocal: false },
      session: { user: { id: 'u1' } },
      tier: 'pro',
      firstRunComplete: true,
    });
  });
  afterAll(() => { global.__openFlag = null; global.__recentCheckins = null; global.__weights = null; global.__liveHold = null; global.__targets = null; });

  // Tuesday: last week's decision is stored. The stored record carries a calorie cut that was never applied.
  async function storeWeekWithAnUnappliedCut() {
    startOn(WEEKDAYS[1][1]);
    const first = await open(LAST_MONDAY);
    expect(joined(first)).toContain('Pull back 2 sets per muscle group');
    const stored = global.__coachStore.get(LAST_MONDAY);
    stored.adjustments = { ...stored.adjustments, calories: { change: -150, note: 'A small cut.' } };
    stored.appliedAdjustments = undefined;
    global.__coachStore.set(LAST_MONDAY, stored);
    database().saveCoachOutput.mockClear();
  }
  const database = () => require('../../lib/database');

  test('control: with no live hold, a stored unapplied cut is shown as stored, and offers its Apply', async () => {
    await storeWeekWithAnUnappliedCut();
    setClock(WEEKDAYS[2][1]); // Wednesday
    const again = await open(LAST_MONDAY);
    expect(calorieApplyRows(again).length).toBeGreaterThan(0);
    expect(joined(again)).not.toContain(ED_PATTERN_LOCKOUT_COPY.title);
  });

  test('(a) reopened under an open ED flag it shows the lockout and offers no calorie-cut Apply', async () => {
    await storeWeekWithAnUnappliedCut();
    global.__openFlag = { id: 'flag-1' }; // the flag opened after the week was stored
    setClock(WEEKDAYS[2][1]);
    const again = await open(LAST_MONDAY);
    expect(joined(again)).toContain(ED_PATTERN_LOCKOUT_COPY.title);
    expect(calorieApplyRows(again)).toHaveLength(0);
    // and what is stored for that week is untouched
    expect(database().saveCoachOutput.mock.calls.filter(([, d]) => d.weekStart === LAST_MONDAY)).toHaveLength(0);
  });

  test('(a2) a failed flag read fails closed the same way', async () => {
    await storeWeekWithAnUnappliedCut();
    database().getOpenEdPatternFlag.mockImplementation(() => Promise.reject(new Error('read failed')));
    setClock(WEEKDAYS[2][1]);
    const again = await open(LAST_MONDAY);
    expect(joined(again)).toContain(ED_PATTERN_LOCKOUT_COPY.title);
    expect(calorieApplyRows(again)).toHaveLength(0);
    database().getOpenEdPatternFlag.mockImplementation(() => Promise.resolve(global.__openFlag ?? null));
  });

  test('(b) opening a past week while the CURRENT trend is rapid never clears the open flag', async () => {
    const { computeWeeklyTrendPct } = require('../../lib/weeklyCoach');
    startOn(WEEKDAYS[4][1]); // Friday: this week's weigh-ins are already falling
    // steady to last Sunday, then a fast fall this week
    global.__weights = () => [
      ...Array.from({ length: 56 }, (_, i) => ({ loggedAt: LAST_MONDAY + 6 * DAY - (55 - i) * DAY, weightKg: 85 })),
      ...[85, 83.5, 82, 80.5, 79].map((kg, i) => ({ loggedAt: THIS_MONDAY + i * DAY, weightKg: kg })),
    ];
    // the fixture is what it says: today's trend is rapid (past the detector's -1.5 %/week), last Sunday's was not
    expect(computeWeeklyTrendPct(global.__weights(), null, Date.now())).toBeLessThan(-1.5);
    expect(computeWeeklyTrendPct(global.__weights(), null, THIS_MONDAY - 1)).toBeGreaterThan(-1.5);
    // the flag is open; the last two weeks show energy up and calories hit, so the week's OWN trend would clear it
    global.__openFlag = { id: 'flag-1' };
    global.__recentCheckins = [
      { weekStart: LAST_MONDAY, energyScore: 4, calsAdherence: 'yes' },
      { weekStart: LAST_MONDAY - 7 * DAY, energyScore: 4, calsAdherence: 'yes' },
    ];
    global.__coachStore.set(LAST_MONDAY, { weekStart: LAST_MONDAY, hasEnoughData: true, heldDecisions: [], adjustments: { training: { signal: 'hold' }, calories: null } });
    const again = await open(LAST_MONDAY);
    expect(database().clearEdPatternFlag).not.toHaveBeenCalled();
    expect(joined(again)).toContain(ED_PATTERN_LOCKOUT_COPY.title);
  });

  test('(b2) control: with a steady CURRENT trend the same history does clear the flag, as before', async () => {
    startOn(WEEKDAYS[4][1]);
    // steady all the way through this week, so today's trend is a real, non-rapid reading
    global.__weights = () => [
      ...Array.from({ length: 56 }, (_, i) => ({ loggedAt: LAST_MONDAY + 6 * DAY - (55 - i) * DAY, weightKg: 85 })),
      ...[85, 85, 85, 85, 85].map((kg, i) => ({ loggedAt: THIS_MONDAY + i * DAY, weightKg: kg })),
    ];
    global.__openFlag = { id: 'flag-1' };
    global.__recentCheckins = [
      { weekStart: LAST_MONDAY, energyScore: 4, calsAdherence: 'yes' },
      { weekStart: LAST_MONDAY - 7 * DAY, energyScore: 4, calsAdherence: 'yes' },
    ];
    await open(LAST_MONDAY);
    expect(database().clearEdPatternFlag).toHaveBeenCalledTimes(1);
  });

  test.each([['ffm_floor', 'an FFM-floor hold'], ['rapid_loss', 'a rapid-loss gate']])(
    '(c) a past week whose live pass carries %s offers no downward Apply', async (hold) => {
      await storeWeekWithAnUnappliedCut();
      global.__liveHold = hold;
      setClock(WEEKDAYS[2][1]);
      const again = await open(LAST_MONDAY);
      expect(calorieApplyRows(again)).toHaveLength(0);
      expect(database().saveCoachOutput.mock.calls.filter(([, d]) => d.weekStart === LAST_MONDAY)).toHaveLength(0);
    });

  test('calmer coaching on a past week shows the live run, not the stored record', async () => {
    await storeWeekWithAnUnappliedCut();
    const AsyncStorageModule = require('@react-native-async-storage/async-storage');
    const AsyncStorage = AsyncStorageModule.default ?? AsyncStorageModule;
    const { WELLBEING_KEY } = require('../../lib/wellbeing');
    await AsyncStorage.setItem(WELLBEING_KEY, 'calm');
    setClock(WEEKDAYS[2][1]);
    const again = await open(LAST_MONDAY);
    expect(calorieApplyRows(again)).toHaveLength(0);
    await AsyncStorage.removeItem(WELLBEING_KEY);
  });
});

