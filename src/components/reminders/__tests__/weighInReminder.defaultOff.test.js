/**
 * weighInReminder.defaultOff.test.js
 *
 * F-144 (SAFETY s9, LOC-1215): an unset weigh-in or check-in reminder is OFF. The Reminders screen hook used to start
 * both switches on (useState(true)) and keep them on when the stored key was unset, so it drew "Morning weight
 * reminder" on and the first time or day edit saved `morningEnabled: true` and laid the weigh-in and its 19:30
 * backstop for a person who had never said yes (for example one whose onboarding withheld the weight offer).
 *
 * Driven through the REAL hook, the REAL applyCoachingReminders, the REAL scheduler and the REAL safetyState /
 * wellbeing / categoryPrefs modules (AsyncStorage is the in-memory mock); only the OS layer, DB, store, telemetry and
 * the permission wrapper are mocked. What it pins:
 *   - with no stored preference, and with a stored blob lacking the keys, both switches draw OFF
 *   - a check-in day edit on that screen saves morningEnabled/checkinEnabled false and lays no weigh-in
 *   - the hook's default is the one authority's (CATEGORY_PREFS.defaultEnabled), so the two cannot drift again
 *   - a stored `true` still draws on (a real yes is honoured)
 *   - a person who DID say yes but is flagged, SCOFF-held or in calm mode is laid no weigh-in through this path
 */
import { create, act } from 'react-test-renderer';

jest.mock('react-native', () => ({ Platform: { OS: 'android' } }));

const mockScheduleAsync = jest.fn(() => Promise.resolve('id'));
jest.mock('expo-notifications', () => ({
  scheduleNotificationAsync: (...a) => mockScheduleAsync(...a),
  cancelScheduledNotificationAsync: () => Promise.resolve(),
  getAllScheduledNotificationsAsync: () => Promise.resolve([]),
  cancelAllScheduledNotificationsAsync: () => Promise.resolve(),
  setNotificationHandler: () => {},
  SchedulableTriggerInputTypes: { DAILY: 'daily', DATE: 'date', WEEKLY: 'weekly' },
}));

const mockGetEd = jest.fn(() => Promise.resolve(null));
jest.mock('../../../lib/database', () => ({
  getOpenEdPatternFlag: (...a) => mockGetEd(...a),
  getRecentCompletedWorkouts: () => Promise.resolve([]),
  getMorningWeightToday: () => Promise.resolve(null),
  getLatestCheckin: () => Promise.resolve(null),
  getAllWorkouts: () => Promise.resolve([]),
}));
jest.mock('../../../lib/engineTelemetry', () => ({ track: jest.fn(() => Promise.resolve()) }));
jest.mock('../../../lib/notifications/preferences', () => ({ setPreference: jest.fn(() => Promise.resolve()) }));
jest.mock('../../../lib/sync', () => ({ notePrefWrite: () => {} }));

let mockProfile = null;
jest.mock('../../../store/useAppStore', () => ({
  __esModule: true,
  default: { getState: () => ({ user: { id: 'u1' }, userProfile: mockProfile, tier: 'pro' }) },
}));
jest.mock('../../../lib/notifications/permissions', () => ({
  getNotificationPermissionStatus: () => Promise.resolve('granted'),
}));

const AsyncStorage = require('@react-native-async-storage/async-storage').default;
const useCoachingReminders = require('../useCoachingReminders').default;
const { applyCoachingReminders } = require('../../../lib/notifications/coachingReminderSchedule');
const { CATEGORY_PREFS } = require('../../../lib/notifications/categoryPrefs');
const { CATEGORY } = require('../../../lib/notifications/categories');
const { WELLBEING_KEY } = require('../../../lib/wellbeing');

const NOTIF_PREFS_KEY = '@volyume_notification_prefs';
const laidWeighIns = () => mockScheduleAsync.mock.calls
  .map((c) => c[0]?.identifier || '')
  .filter((id) => /^volyume_(morning|evening)_weight_\d+$/.test(id));

const toast = { show: jest.fn() };
let hook = null;
function Probe() {
  hook = useCoachingReminders({ toast, permissionStatus: 'granted', quietHours: null });
  return null;
}
async function mount() {
  await act(async () => { create(<Probe />); });
  await act(async () => { await new Promise((r) => setImmediate(r)); });
}

beforeEach(async () => {
  jest.clearAllMocks();
  jest.useRealTimers();
  mockProfile = null;
  mockGetEd.mockImplementation(() => Promise.resolve(null));
  await AsyncStorage.clear();
});

describe('F-144: an unset coaching reminder is drawn and saved OFF', () => {
  test('the hook default is the one authority\'s, and that authority says off', () => {
    expect(CATEGORY_PREFS[CATEGORY.MORNING_WEIGHT].defaultEnabled).toBe(false);
    expect(CATEGORY_PREFS[CATEGORY.WEEKLY_CHECKIN_REMINDER].defaultEnabled).toBe(false);
  });

  test('no stored preference: both switches draw off', async () => {
    await mount();
    expect(hook.morningEnabled).toBe(false);
    expect(hook.checkinEnabled).toBe(false);
  });

  test('a stored blob without the keys (onboarding withheld the weight offer): both draw off', async () => {
    await AsyncStorage.setItem(NOTIF_PREFS_KEY, JSON.stringify({ checkinDay: 1, missedCheckinEnabled: true }));
    await mount();
    expect(hook.morningEnabled).toBe(false);
    expect(hook.checkinEnabled).toBe(false);
  });

  test('a check-in day edit on an unset screen saves both off and lays no weigh-in', async () => {
    jest.useFakeTimers({ doNotFake: ['setImmediate', 'nextTick'] });
    await mount();
    await act(async () => { hook.handleCheckinDay(3); });
    await act(async () => { jest.advanceTimersByTime(500); });
    jest.useRealTimers();
    await act(async () => { await new Promise((r) => setTimeout(r, 20)); });
    const saved = JSON.parse(await AsyncStorage.getItem(NOTIF_PREFS_KEY));
    expect(saved.checkinDay).toBe(3);
    expect(saved.morningEnabled).toBe(false);
    expect(saved.checkinEnabled).toBe(false);
    expect(laidWeighIns()).toEqual([]);
  });

  test('a stored yes still draws on', async () => {
    await AsyncStorage.setItem(NOTIF_PREFS_KEY, JSON.stringify({ morningEnabled: true, checkinEnabled: true }));
    await mount();
    expect(hook.morningEnabled).toBe(true);
    expect(hook.checkinEnabled).toBe(true);
  });
});

describe('F-144: a person who said yes but is held is laid no weigh-in through the Reminders path', () => {
  const YES = { morningEnabled: true, morningHour: 7, morningMinute: 0, checkinEnabled: false, checkinDay: 0,
    checkinHour: 18, checkinMinute: 0, lastCheckinMs: 0 };

  test('clear state: the switch lays the weigh-in (control)', async () => {
    await applyCoachingReminders(YES, 'granted', { userInitiated: true });
    expect(laidWeighIns().length).toBeGreaterThan(0);
  });

  test.each([
    ['an open eating-concern flag', async () => { mockGetEd.mockImplementation(() => Promise.resolve({ id: 'f', status: 'open' })); }],
    ['a screening (SCOFF) score of 2', async () => { mockProfile = { scoffScore: 2 }; }],
    ['calm mode', async () => { await AsyncStorage.setItem(WELLBEING_KEY, 'calm'); }],
  ])('%s: nothing is laid, even switched on by the person', async (_n, arrange) => {
    await arrange();
    await applyCoachingReminders(YES, 'granted', { userInitiated: true });
    expect(laidWeighIns()).toEqual([]);
  });
});
