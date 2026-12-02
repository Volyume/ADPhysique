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
 */
import { create, act } from 'react-test-renderer';
import { Text } from 'react-native';
import { startOfWeek } from 'date-fns/startOfWeek';
import { format } from 'date-fns/format';

const mockNavigation = { getParent: () => ({ addListener: () => () => {} }), navigate: jest.fn(), setOptions: jest.fn() };
const DAY = 24 * 60 * 60 * 1000;
const THIS_MONDAY = startOfWeek(new Date(), { weekStartsOn: 1 }).getTime();
const LAST_MONDAY = startOfWeek(new Date(THIS_MONDAY - 3 * DAY), { weekStartsOn: 1 }).getTime();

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
    getRecentCheckins: jest.fn(() => Promise.resolve([])),
    // only last week was checked in
    getLatestCheckin: jest.fn((_userId, weekStart) => Promise.resolve(
      weekStart === global.__lastMonday
        ? { weekStart, energyScore: 1, sorenessScore: 5, stressScore: 5, calsAdherence: 'missed', trainingPerformance: 'missed', jointPain: false, notes: null }
        : null,
    )),
    // 60 mornings of weights ending on last week's Sunday, so last week has a trend to read
    getMorningWeights: jest.fn(() => Promise.resolve(
      Array.from({ length: 60 }, (_, i) => ({ loggedAt: global.__lastMonday + 6 * DAY - i * DAY, weightKg: 85 + i * 0.01 })),
    )),
    getWeeklySessionStats: jest.fn((_userId, weekStart) => Promise.resolve(
      weekStart === global.__lastMonday ? { completed: 2, planned: 4 } : { completed: 0, planned: 4 },
    )),
    getCoachOutputWeekStartsSince: jest.fn(() => Promise.resolve([global.__lastMonday - 21 * DAY, global.__lastMonday - 14 * DAY, global.__lastMonday - 7 * DAY])),
    getWeeklyPRCount: jest.fn(() => Promise.resolve(0)),
    getCurrentMesocycleWeek: jest.fn(() => Promise.resolve(null)),
    getNextMesocycleWeek: jest.fn(() => Promise.resolve(null)),
    getPlannedMuscleVolume: jest.fn(() => Promise.resolve([])),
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

global.__lastMonday = LAST_MONDAY;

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
// CoachOutput prints its range as "23 Nov to 29 Nov 2026".
const decisionRangeFor = (mondayMs) => {
  const start = new Date(mondayMs);
  const end = new Date(mondayMs + 6 * DAY);
  return `${format(start, 'd MMM')} to ${format(end, 'd MMM')} ${format(end, 'yyyy')}`;
};
const reviewRangeFor = (mondayMs) => {
  const start = new Date(mondayMs);
  const end = new Date(mondayMs + 6 * DAY);
  return `${format(start, 'd MMM')} – ${format(end, 'd MMM')} ${format(end, 'yyyy')}`;
};
const joined = (tree) => texts(tree).join('\n').replace(/[\u00a0\u202f]/g, ' ');

describe('Coach review row -> coaching decision, for the week that was advertised', () => {
  jest.setTimeout(30000);

  beforeEach(() => {
    jest.clearAllMocks();
    useAppStore.setState({
      user: { id: 'u1', email: 't@e.com', isLocal: false },
      session: { user: { id: 'u1' } },
      tier: 'pro',
      firstRunComplete: true,
      userProfile: { firstName: 'Test', goal: 'lean_gain', units: 'metric', sex: 'male', phaseStartedAt: LAST_MONDAY - 28 * DAY },
    });
  });

  test('last week\'s review, its decision row, then last week\'s decision with its content', async () => {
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
    expect(text).toMatch(/Confidence: \w+\./);
    expect(text).toContain('2 of 4'); // last week's sessions
    expect(text).toContain('Very high'); // last week's soreness
    // next steps and the coaching history
    expect(text).toContain('Next');
    expect(text).toContain('Coaching history');
  });

  test('the current week, which has no check-in, is not where the advertised review leads', async () => {
    // What main 541118a9e effectively did: land on 30 Nov to 6 Dec. That week
    // has no decision, so none of last week's decision content may be there.
    const decision = await mount(<CoachOutputScreen navigation={mockNavigation} route={{ name: 'CoachOutput', params: { weekStart: THIS_MONDAY } }} />);
    const text = joined(decision);
    expect(text).not.toContain('Pull back 2 sets per muscle group');
    expect(text).not.toContain('Your recovery dipped this week');
    expect(text).not.toContain(decisionRangeFor(LAST_MONDAY));
  });
});
