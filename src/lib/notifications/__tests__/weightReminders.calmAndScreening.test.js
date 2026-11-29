/**
 * weightReminders.calmAndScreening.test.js
 *
 * LOC-794, founder decision 2026-11-29 (LOC-784 card 2b4c96cd): the scheduled
 * morning and evening weight reminders are HELD BACK in calm mode and on a
 * positive screening score (SCOFF 2 or more), as they already are under an
 * open eating-concern flag. The person's own reminder setting is KEPT; the
 * reminders only wait while the state lasts and come back when it ends.
 *
 * Driven through the REAL schedulers, the REAL delivery handler and the REAL
 * safetyState / wellbeing modules (AsyncStorage is the in-memory mock); only
 * the OS layer, the DB, the store, telemetry and the permission wrapper are
 * mocked. What it pins:
 *   - the lay: clear schedules as before; calm, SCOFF >= 2, an open flag, a
 *     failed flag read and a failed wellbeing read each lay nothing and take
 *     down anything laid; SCOFF 1 does not hold back
 *   - the delivery: the foreground handler swallows a morning or evening
 *     weigh-in prompt in the same states and shows it when clear
 *   - the setting is KEPT: the stored preference blob is byte-identical after
 *     a withheld lay, and the reminders resume from it when calm goes off or
 *     the score drops (relayWeighInFromPrefs, the path the calm switch and the
 *     wellbeing check call)
 *   - the open-flag suppression is intact, and userInitiated never bypasses it
 */

let mockPlatformOS = 'android';
jest.mock('react-native', () => ({ Platform: { get OS() { return mockPlatformOS; } } }));

const mockScheduleAsync = jest.fn(() => Promise.resolve('id'));
const mockCancelAsync = jest.fn(() => Promise.resolve());
const mockSetHandler = jest.fn();
jest.mock('expo-notifications', () => ({
  scheduleNotificationAsync: (...a) => mockScheduleAsync(...a),
  cancelScheduledNotificationAsync: (...a) => mockCancelAsync(...a),
  getAllScheduledNotificationsAsync: () => Promise.resolve([]),
  cancelAllScheduledNotificationsAsync: () => Promise.resolve(),
  setNotificationHandler: (...a) => mockSetHandler(...a),
  SchedulableTriggerInputTypes: { DAILY: 'daily', DATE: 'date', WEEKLY: 'weekly' },
}));

const mockGetEd = jest.fn(() => Promise.resolve(null));
jest.mock('../../database', () => ({
  getOpenEdPatternFlag: (...a) => mockGetEd(...a),
  getRecentCompletedWorkouts: () => Promise.resolve([]),
  getMorningWeightToday: () => Promise.resolve(null),
  getLatestCheckin: () => Promise.resolve(null),
  getAllWorkouts: () => Promise.resolve([]),
}));

jest.mock('../../engineTelemetry', () => ({ track: jest.fn(() => Promise.resolve()) }));

let mockUserId = 'u1';
let mockProfile = null;
jest.mock('../../../store/useAppStore', () => ({
  __esModule: true,
  default: {
    getState: () => ({
      user: mockUserId ? { id: mockUserId } : null,
      userProfile: mockProfile,
      tier: 'pro',
    }),
  },
}));

jest.mock('../permissions', () => ({
  getNotificationPermissionStatus: () => Promise.resolve('granted'),
}));

const AsyncStorage = require('@react-native-async-storage/async-storage').default;
const scheduler = require('../scheduler');
const { configureNotificationHandler } = require('../handler');
const { WELLBEING_KEY } = require('../../wellbeing');

const NOTIF_PREFS_KEY = '@volyume_notification_prefs';
const HORIZON = 14;
const ENABLED_PREFS = Object.freeze({
  morningEnabled: true, morningHour: 7, morningMinute: 0, eveningHour: 19, eveningMinute: 30, checkinEnabled: false,
});

const laidIds = () => mockScheduleAsync.mock.calls.map((c) => c[0]?.identifier);
const cancelledIds = () => mockCancelAsync.mock.calls.map((c) => c[0]);
const laidMorning = () => laidIds().filter((id) => /^volyume_morning_weight_\d+$/.test(id || ''));
const laidEvening = () => laidIds().filter((id) => /^volyume_evening_weight_\d+$/.test(id || ''));

const SILENT = {
  shouldShowAlert: false, shouldShowBanner: false, shouldShowList: false, shouldPlaySound: false, shouldSetBadge: false,
};

async function deliver(type) {
  mockSetHandler.mockClear();
  configureNotificationHandler();
  const handle = mockSetHandler.mock.calls[0][0].handleNotification;
  return handle({ request: { content: { data: { type } } } });
}

// The AsyncStorage mock's own getItem is a jest.fn, so a spy would reset its
// in-memory implementation on restore: swap the implementation and put it back.
let realGetItem = null;
afterEach(() => {
  if (realGetItem) AsyncStorage.getItem.mockImplementation(realGetItem);
  realGetItem = null;
});

beforeEach(async () => {
  jest.clearAllMocks();
  mockPlatformOS = 'android';
  mockUserId = 'u1';
  mockProfile = null;
  mockGetEd.mockImplementation(() => Promise.resolve(null));
  await AsyncStorage.clear();
});

const STATES = [
  ['calm mode', async () => { await AsyncStorage.setItem(WELLBEING_KEY, 'calm'); }],
  ['a screening score of 2', async () => { mockProfile = { scoffScore: 2 }; }],
  ['a screening score of 5', async () => { mockProfile = { scoffScore: 5 }; }],
  ['an open eating-concern flag', async () => { mockGetEd.mockImplementation(() => Promise.resolve({ id: 'f1', status: 'open' })); }],
  ['a flag read that throws', async () => { mockGetEd.mockImplementation(() => Promise.reject(new Error('db'))); }],
  ['a wellbeing read that throws', async () => {
    realGetItem = AsyncStorage.getItem.getMockImplementation();
    AsyncStorage.getItem.mockImplementation((k, ...rest) => (k === WELLBEING_KEY
      ? Promise.reject(new Error('storage')) : realGetItem(k, ...rest)));
  }],
];

describe('the lay: both weigh-in prompts', () => {
  test('clear state: the morning and evening runs are laid as before', async () => {
    await scheduler.scheduleMorningWeightNotification(7, 0);
    await scheduler.scheduleEveningWeightReminder(19, 30);
    expect(laidMorning()).toHaveLength(HORIZON);
    expect(laidEvening()).toHaveLength(HORIZON);
  });

  test('a score of 1 and calm explicitly off ("normal") do not hold back', async () => {
    mockProfile = { scoffScore: 1 };
    await AsyncStorage.setItem(WELLBEING_KEY, 'normal');
    await scheduler.scheduleMorningWeightNotification(7, 0);
    await scheduler.scheduleEveningWeightReminder(19, 30);
    expect(laidMorning()).toHaveLength(HORIZON);
    expect(laidEvening()).toHaveLength(HORIZON);
  });

  test.each(STATES)('%s: nothing is laid, and what was laid is taken down', async (_name, arrange) => {
    await arrange();
    await scheduler.scheduleMorningWeightNotification(7, 0);
    await scheduler.scheduleEveningWeightReminder(19, 30);
    expect(laidMorning()).toEqual([]);
    expect(laidEvening()).toEqual([]);
    expect(cancelledIds()).toEqual(expect.arrayContaining(['volyume_morning_weight_1', 'volyume_evening_weight_1']));
  });

  test.each(STATES)('%s: a userInitiated lay (the Settings switch) is still withheld', async (_name, arrange) => {
    await arrange();
    await scheduler.scheduleMorningWeightNotification(7, 0, { userInitiated: true });
    await scheduler.scheduleEveningWeightReminder(19, 30, { userInitiated: true });
    expect(laidIds()).toEqual([]);
  });
});

describe('the delivery: the foreground handler', () => {
  test.each(['morning_weight', 'evening_weight'])('%s: clear state shows', async (type) => {
    expect(await deliver(type)).not.toEqual(SILENT);
  });

  test.each(STATES)('morning and evening weigh-in prompts are swallowed under %s', async (_name, arrange) => {
    await arrange();
    expect(await deliver('morning_weight')).toEqual(SILENT);
    expect(await deliver('evening_weight')).toEqual(SILENT);
  });

  test('a score of 1 still shows', async () => {
    mockProfile = { scoffScore: 1 };
    expect(await deliver('morning_weight')).not.toEqual(SILENT);
  });

  test('only the weigh-in prompts are held: a training reminder is not touched by calm', async () => {
    await AsyncStorage.setItem(WELLBEING_KEY, 'calm');
    expect(await deliver('training_reminder')).not.toEqual(SILENT);
  });
});

describe('the setting is kept and the reminders resume', () => {
  test('a withheld lay leaves the stored preference byte-identical', async () => {
    await AsyncStorage.setItem(NOTIF_PREFS_KEY, JSON.stringify(ENABLED_PREFS));
    const before = await AsyncStorage.getItem(NOTIF_PREFS_KEY);
    await AsyncStorage.setItem(WELLBEING_KEY, 'calm');
    await scheduler.scheduleMorningWeightNotification(7, 0);
    await scheduler.scheduleEveningWeightReminder(19, 30);
    await scheduler.relayWeighInFromPrefs();
    expect(await AsyncStorage.getItem(NOTIF_PREFS_KEY)).toBe(before);
  });

  test('calm on takes the laid reminders down at once, calm off lays them again from the saved setting', async () => {
    await AsyncStorage.setItem(NOTIF_PREFS_KEY, JSON.stringify(ENABLED_PREFS));
    await scheduler.relayWeighInFromPrefs();
    expect(laidMorning()).toHaveLength(HORIZON);
    expect(laidEvening()).toHaveLength(HORIZON);

    // Settings, Coaching, calm switched on: SettingsCoachingScreen.toggleCalmMode.
    mockScheduleAsync.mockClear(); mockCancelAsync.mockClear();
    await AsyncStorage.setItem(WELLBEING_KEY, 'calm');
    await scheduler.relayWeighInFromPrefs();
    expect(laidIds()).toEqual([]);
    expect(cancelledIds()).toEqual(expect.arrayContaining(['volyume_morning_weight_1', 'volyume_evening_weight_14']));

    // Calm switched off: nothing re-asked, nothing re-saved.
    mockScheduleAsync.mockClear();
    await AsyncStorage.setItem(WELLBEING_KEY, 'normal');
    await scheduler.relayWeighInFromPrefs();
    expect(laidMorning()).toHaveLength(HORIZON);
    expect(laidEvening()).toHaveLength(HORIZON);
    expect(JSON.parse(await AsyncStorage.getItem(NOTIF_PREFS_KEY))).toEqual(ENABLED_PREFS);
  });

  test('a new score of 3 takes them down and a later score of 0 brings them back (the wellbeing check)', async () => {
    await AsyncStorage.setItem(NOTIF_PREFS_KEY, JSON.stringify(ENABLED_PREFS));
    mockProfile = { scoffScore: 3 };
    await scheduler.relayWeighInFromPrefs();
    expect(laidIds()).toEqual([]);
    mockProfile = { scoffScore: 0 };
    await scheduler.relayWeighInFromPrefs();
    expect(laidMorning()).toHaveLength(HORIZON);
  });

  test('a person who never switched the reminder on gets none when calm ends', async () => {
    await AsyncStorage.setItem(NOTIF_PREFS_KEY, JSON.stringify({ ...ENABLED_PREFS, morningEnabled: false }));
    await AsyncStorage.setItem(WELLBEING_KEY, 'calm');
    await scheduler.relayWeighInFromPrefs();
    await AsyncStorage.setItem(WELLBEING_KEY, 'normal');
    await scheduler.relayWeighInFromPrefs();
    expect(laidIds()).toEqual([]);
  });

  test('the open flag: still withheld by the relay, and it resumes only once the flag clears', async () => {
    await AsyncStorage.setItem(NOTIF_PREFS_KEY, JSON.stringify(ENABLED_PREFS));
    mockGetEd.mockImplementation(() => Promise.resolve({ id: 'f1', status: 'open' }));
    await scheduler.relayWeighInFromPrefs();
    expect(laidIds()).toEqual([]);
    mockGetEd.mockImplementation(() => Promise.resolve(null));
    await scheduler.relayWeighInFromPrefs();
    expect(laidMorning()).toHaveLength(HORIZON);
  });
});
