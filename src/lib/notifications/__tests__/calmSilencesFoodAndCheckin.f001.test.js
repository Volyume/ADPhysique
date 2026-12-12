/**
 * calmSilencesFoodAndCheckin.f001.test.js
 *
 * LOC-876, s1 / F-001 (owner answer 11 Dec 2026): calm mode holds back the
 * meal-log, planned-meal and weekly check-in reminders, as it already holds
 * back the weigh-in pair. Driven through the REAL schedulers and the REAL
 * wellbeing module (AsyncStorage is the in-memory mock). Pins:
 *   - calm on: none of the three is laid, and each is cancelled
 *   - an unreadable wellbeing mode fails CLOSED (treated as calm)
 *   - calm off: all three lay as before (the gate is calm-only)
 *   - relayCalmGatedReminders takes them down on calm and re-lays on clear,
 *     and the calm switch calls it
 *   - the open-flag gate on meal and planned-meal reminders is intact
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

const mockGetEd = jest.fn(() => Promise.resolve(null));
jest.mock('../../database', () => ({
  getOpenEdPatternFlag: (...a) => mockGetEd(...a),
  getRecentCompletedWorkouts: () => Promise.resolve([]),
  getMorningWeightToday: () => Promise.resolve(null),
  getLatestCheckin: () => Promise.resolve(null),
  getAllWorkouts: () => Promise.resolve([]),
}));
jest.mock('../../food/db', () => ({
  getFoodEntriesForDay: () => Promise.resolve([{ is_planned: 1 }]),
}));
jest.mock('../../engineTelemetry', () => ({ track: jest.fn(() => Promise.resolve()) }));
jest.mock('../../../store/useAppStore', () => ({
  __esModule: true,
  default: { getState: () => ({ user: { id: 'u1' }, userProfile: { coachingSetUp: true }, tier: 'pro' }) },
}));
jest.mock('../permissions', () => ({
  getNotificationPermissionStatus: () => Promise.resolve('granted'),
}));

const fs = require('fs');
const path = require('path');
const AsyncStorage = require('@react-native-async-storage/async-storage').default;
const scheduler = require('../scheduler');
const { WELLBEING_KEY } = require('../../wellbeing');

const MEALS = [{ id: 'm1', label: 'Lunch', hour: 23, minute: 59, enabled: true }];
const laid = () => mockScheduleAsync.mock.calls.map((c) => c[0]?.identifier || '');

async function layAll() {
  await scheduler.scheduleMealReminders(MEALS);
  await scheduler.scheduleCheckinReminder(3, 23, 59);
  await scheduler.schedulePlannedMealConfirm('u1');
}

beforeEach(async () => {
  await AsyncStorage.clear();
  mockScheduleAsync.mockClear();
  mockCancelAsync.mockClear();
  mockGetEd.mockImplementation(() => Promise.resolve(null));
  jest.useFakeTimers({ now: new Date(2026, 11, 14, 9, 0, 0), doNotFake: ['nextTick', 'setImmediate'] });
});
afterEach(() => jest.useRealTimers());

describe('F-001: calm holds back meal, planned-meal and check-in reminders', () => {
  test('calm off: all three lay', async () => {
    await AsyncStorage.setItem(WELLBEING_KEY, 'normal');
    await layAll();
    expect(laid().some((id) => /meal/i.test(id) && !/planned/i.test(id))).toBe(true);
    expect(laid().some((id) => /checkin/i.test(id))).toBe(true);
    expect(laid().some((id) => /planned/i.test(id))).toBe(true);
  });

  test('calm on: nothing is laid', async () => {
    await AsyncStorage.setItem(WELLBEING_KEY, 'calm');
    await layAll();
    expect(mockScheduleAsync).not.toHaveBeenCalled();
  });

  test('an unreadable mode fails closed', async () => {
    const original = AsyncStorage.getItem;
    AsyncStorage.getItem = (k) => (
      k === WELLBEING_KEY ? Promise.reject(new Error('io')) : original.call(AsyncStorage, k));
    try { await layAll(); } finally { AsyncStorage.getItem = original; }
    expect(mockScheduleAsync).not.toHaveBeenCalled();
  });

  test('the open-flag gate is intact with calm off', async () => {
    await AsyncStorage.setItem(WELLBEING_KEY, 'normal');
    mockGetEd.mockImplementation(() => Promise.resolve({ id: 'f' }));
    await scheduler.scheduleMealReminders(MEALS);
    await scheduler.schedulePlannedMealConfirm('u1');
    expect(mockScheduleAsync).not.toHaveBeenCalled();
  });

  test('relayCalmGatedReminders cancels under calm and re-lays when clear', async () => {
    await AsyncStorage.setItem('@volyume_notification_prefs', JSON.stringify({ checkinEnabled: true, checkinDay: 3, checkinHour: 23, checkinMinute: 59 }));
    const { MEAL_REMINDERS_KEY } = scheduler;
    if (MEAL_REMINDERS_KEY) await AsyncStorage.setItem(MEAL_REMINDERS_KEY, JSON.stringify(MEALS));
    await AsyncStorage.setItem(WELLBEING_KEY, 'calm');
    await scheduler.relayCalmGatedReminders();
    expect(mockScheduleAsync).not.toHaveBeenCalled();
    expect(mockCancelAsync).toHaveBeenCalled();
    await AsyncStorage.setItem(WELLBEING_KEY, 'normal');
    await scheduler.relayCalmGatedReminders();
    expect(laid().some((id) => /checkin/i.test(id))).toBe(true);
    expect(laid().some((id) => /planned/i.test(id))).toBe(true);
  });

  test('the calm switch calls the shared calm re-lay', () => {
    const src = fs.readFileSync(path.join(__dirname, '../../../screens/SettingsCoachingScreen.js'), 'utf8');
    expect(src).toMatch(/relayCalmGatedReminders\(\)/);
  });
});
