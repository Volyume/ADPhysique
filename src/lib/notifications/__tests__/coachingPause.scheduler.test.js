/**
 * coachingPause.scheduler.test.js: lane F6 (N-027, 2026-12-20), "Pause coaching" and the reminder scheduler.
 *
 * Driven through the REAL scheduler, the REAL pause state and the REAL weekly-trend function. Pins:
 *   - paused (in effect): the weekly check-in reminder, the Monday "coaching ready" push, the block-ready push and
 *     the missed-check-in follow-ups are not laid, and what was laid is cancelled;
 *   - not paused, or the pause stands down (an open ED flag, a rapid-loss trend, an unreadable read): all four lay
 *     exactly as before, so no safety-adjacent nudge is ever muted by the pause;
 *   - resuming lays them again from the saved settings; and the delivery handler stays silent on the four types
 *     only while the pause is in effect.
 */
jest.mock('react-native', () => ({ Platform: { OS: 'android' } }));

const mockScheduleAsync = jest.fn(() => Promise.resolve('id'));
const mockCancelAsync = jest.fn(() => Promise.resolve());
jest.mock('expo-notifications', () => ({
  scheduleNotificationAsync: (...a) => mockScheduleAsync(...a),
  cancelScheduledNotificationAsync: (...a) => mockCancelAsync(...a),
  getAllScheduledNotificationsAsync: () => Promise.resolve([]),
  cancelAllScheduledNotificationsAsync: () => Promise.resolve(),
  setNotificationHandler: jest.fn(),
  SchedulableTriggerInputTypes: { DAILY: 'daily', DATE: 'date', WEEKLY: 'weekly' },
}));

const DAY = 86400000;
const mockGetEd = jest.fn(() => Promise.resolve(null));
const mockWeights = jest.fn(() => Promise.resolve([]));
jest.mock('../../database', () => ({
  getOpenEdPatternFlag: (...a) => mockGetEd(...a),
  getMorningWeights: (...a) => mockWeights(...a),
  getRecentCompletedWorkouts: () => Promise.resolve([]),
  getMorningWeightToday: () => Promise.resolve(null),
  getLatestCheckin: () => Promise.resolve(null),
  getAllWorkouts: () => Promise.resolve([]),
  getActiveBlock: () => Promise.resolve(null),
}));
jest.mock('../../food/db', () => ({ getFoodEntriesForDay: () => Promise.resolve([]) }));
jest.mock('../../engineTelemetry', () => ({ track: jest.fn(() => Promise.resolve()) }));

let mockState;
jest.mock('../../../store/useAppStore', () => ({
  __esModule: true,
  default: { getState: () => mockState },
}));
jest.mock('../permissions', () => ({ getNotificationPermissionStatus: () => Promise.resolve('granted') }));

const AsyncStorage = require('@react-native-async-storage/async-storage').default;
const scheduler = require('../scheduler');

const PAUSED_AT = '2026-12-01T10:00:00.000Z';
const setState = (over = {}) => {
  mockState = { user: { id: 'u1' }, tier: 'pro', userProfile: { sex: 'male', coachingPausedAt: PAUSED_AT }, ...over };
};
const laid = () => mockScheduleAsync.mock.calls.map((c) => c[0]?.identifier || '');
const flat = () => Array.from({ length: 14 }, (_, i) => ({ weightKg: 85, loggedAt: Date.now() - (13 - i) * DAY }));
const falling = () => Array.from({ length: 35 }, (_, i) => ({ weightKg: 85 - i * 0.23, loggedAt: Date.now() - (34 - i) * DAY }));

async function layFour() {
  await scheduler.scheduleCheckinReminder(3, 23, 59);
  await scheduler.scheduleWeeklyCoachReady(9, 0, { weekStart: Date.now() });
  await scheduler.scheduleBlockReadyToReview(null, new Date(Date.now() + 3 * DAY));
  await scheduler.scheduleMissedCheckinFollowups('u1');
}

beforeEach(async () => {
  await AsyncStorage.clear();
  mockScheduleAsync.mockClear();
  mockCancelAsync.mockClear();
  mockGetEd.mockImplementation(() => Promise.resolve(null));
  mockWeights.mockImplementation(() => Promise.resolve(flat()));
  setState();
  jest.useFakeTimers({ now: new Date(2026, 11, 14, 9, 0, 0), doNotFake: ['nextTick', 'setImmediate'] });
});
afterEach(() => jest.useRealTimers());

describe('F6-2: a paused coach lays no coaching push', () => {
  test('paused: none of the four is laid', async () => {
    await layFour();
    expect(mockScheduleAsync).not.toHaveBeenCalled();
  });

  test('not paused (no field): the same four lay as before (the test is not vacuous)', async () => {
    setState({ userProfile: { sex: 'male' } });
    await layFour();
    const ids = laid().join(' ');
    expect(ids).toMatch(/checkin/i);
    expect(ids).toMatch(/coach_ready|coach/i);
    expect(mockScheduleAsync.mock.calls.length).toBeGreaterThanOrEqual(3);
  });

  test('a not-set-up (deferred) profile with a stray field is not paused: nothing here changes for it', async () => {
    setState({ userProfile: { sex: 'male', coachingDeferred: true, coachingPausedAt: PAUSED_AT } });
    const { isCoachingPausedNow } = require('../../coachingPauseState');
    expect(await isCoachingPausedNow(mockState.userProfile, 'u1')).toBe(false);
  });

  test('pausing takes down what was laid, and resuming lays the check-in again from the saved settings', async () => {
    await AsyncStorage.setItem('@volyume_notification_prefs', JSON.stringify({ checkinEnabled: true, checkinDay: 3, checkinHour: 23, checkinMinute: 59 }));
    await scheduler.relayCoachingPauseReminders();
    expect(mockScheduleAsync).not.toHaveBeenCalled();
    const cancelled = mockCancelAsync.mock.calls.map((c) => c[0]).join(' ');
    expect(cancelled).toMatch(/weekly_checkin/);
    expect(cancelled).toMatch(/checkin_missed/);
    expect(cancelled).toMatch(/coach/);
    setState({ userProfile: { sex: 'male', coachingPausedAt: null } });
    await scheduler.relayCoachingPauseReminders();
    expect(laid().some((id) => /checkin/i.test(id))).toBe(true);
  });
});

describe('SAFETY: the pause stands down, so coaching reminders still lay for a flagged or fast-falling person', () => {
  test('an open ED flag: the reminders lay as if never paused', async () => {
    mockGetEd.mockImplementation(() => Promise.resolve({ id: 'flag' }));
    await scheduler.scheduleCheckinReminder(3, 23, 59);
    await scheduler.scheduleWeeklyCoachReady(9, 0, { weekStart: Date.now() });
    expect(laid().some((id) => /checkin/i.test(id))).toBe(true);
    expect(mockScheduleAsync.mock.calls.length).toBeGreaterThanOrEqual(2);
  });

  test('F6-5 LONG_CUT: a pause on a cut of 28 days or more lays the check-in reminder through the same stand-down path', async () => {
    setState({ userProfile: { sex: 'male', goalPhase: 'mild_cut', coachingPausedAt: new Date(Date.now() - 29 * DAY).toISOString() } });
    await scheduler.scheduleCheckinReminder(3, 23, 59);
    expect(laid().some((id) => /checkin/i.test(id))).toBe(true);
    mockScheduleAsync.mockClear();
    setState({ userProfile: { sex: 'male', goalPhase: 'mild_cut', coachingPausedAt: new Date(Date.now() - 27 * DAY).toISOString() } });
    await scheduler.scheduleCheckinReminder(3, 23, 59);
    expect(mockScheduleAsync).not.toHaveBeenCalled();
    setState({ userProfile: { sex: 'male', goalPhase: 'maint', coachingPausedAt: new Date(Date.now() - 200 * DAY).toISOString() } });
    await scheduler.scheduleCheckinReminder(3, 23, 59);
    expect(mockScheduleAsync).not.toHaveBeenCalled();
  });

  test('a rapid-loss weight trend: the check-in reminder lays', async () => {
    mockWeights.mockImplementation(() => Promise.resolve(falling()));
    await scheduler.scheduleCheckinReminder(3, 23, 59);
    expect(laid().some((id) => /checkin/i.test(id))).toBe(true);
  });

  test('an unreadable flag or weight read fails toward coaching', async () => {
    mockGetEd.mockImplementation(() => Promise.reject(new Error('io')));
    await scheduler.scheduleCheckinReminder(3, 23, 59);
    expect(laid().some((id) => /checkin/i.test(id))).toBe(true);
    mockScheduleAsync.mockClear();
    mockGetEd.mockImplementation(() => Promise.resolve(null));
    mockWeights.mockImplementation(() => Promise.reject(new Error('io')));
    await scheduler.scheduleCheckinReminder(3, 23, 59);
    expect(laid().some((id) => /checkin/i.test(id))).toBe(true);
  });
});

describe('the delivery handler', () => {
  let handle;
  beforeAll(() => {
    jest.isolateModules(() => {
      const N = require('expo-notifications');
      N.setNotificationHandler.mockImplementation((h) => { handle = h.handleNotification; });
      require('../handler').configureNotificationHandler();
    });
  });
  const silent = (r) => r.shouldShowAlert === false && r.shouldShowBanner === false && r.shouldPlaySound === false;
  const deliver = (type) => handle({ request: { content: { data: { type } } } });
  const COACHING = ['weekly_checkin', 'checkin_missed', 'weekly_coach_ready', 'block_ready_to_review'];

  test('while paused, the four coaching types are silent', async () => {
    expect(typeof handle).toBe('function');
    for (const type of COACHING) expect(silent(await deliver(type))).toBe(true);
  });

  test('the pause never silences anything else (a weigh-in or training reminder follows its own gates)', async () => {
    const r = await deliver('training_reminder');
    expect(r.shouldShowAlert).not.toBe(false);
  });

  test('not paused, a check-in push is shown (weekly_coach_ready and block_ready have no other gate)', async () => {
    setState({ userProfile: { sex: 'male' } });
    for (const type of ['weekly_coach_ready', 'block_ready_to_review']) expect(silent(await deliver(type))).toBe(false);
  });

  test('a stood-down pause (open flag) does not silence the coaching pushes', async () => {
    mockGetEd.mockImplementation(() => Promise.resolve({ id: 'flag' }));
    for (const type of ['weekly_coach_ready', 'block_ready_to_review']) expect(silent(await deliver(type))).toBe(false);
  });
});
