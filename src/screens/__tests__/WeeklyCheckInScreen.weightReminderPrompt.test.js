/**
 * LOC-787 (founder decision 2026-11-29, LOC-784 question be108931): the weekly
 * check-in's "Daily weight reminders" ask is hidden in calm mode, under an
 * open eating-concern flag and on a positive screening (SCOFF) score, and
 * fails closed when a read fails. Written to FAIL if:
 *  - calm mode, an open flag, SCOFF >= 2 or a failed wellbeing/flag read
 *    still shows the ask after a submit with undetermined permission;
 *  - a clear state with undetermined permission stops showing it;
 *  - granted or denied permission ever shows it;
 *  - a withheld ask fails to go straight to the Coach output.
 * Real screen and the REAL safetyState composition; only the storage and
 * database boundaries are mocked (calm via the wellbeing key, the flag via
 * getOpenEdPatternFlag, SCOFF via the store profile).
 */
jest.mock('../../store/useAppStore', () => ({ __esModule: true, default: jest.fn() }));
jest.mock('../../lib/notifications', () => ({
  requestNotificationPermissions: jest.fn(async () => 'granted'),
  getNotificationPermissionStatus: jest.fn(async () => 'undetermined'),
  scheduleNextCheckinReminder: jest.fn(async () => {}),
  scheduleWeeklyCoachReady: jest.fn(async () => {}),
  scheduleMissedCheckinFollowups: jest.fn(async () => {}),
}));
jest.mock('../../lib/food/db', () => ({
  getRollupsForRange: jest.fn(async () => []),
  getPlannedDaysInRange: jest.fn(async () => []),
  confirmPlannedDay: jest.fn(async () => {}),
}));
jest.mock('../../lib/cyclePrefs', () => ({
  getCycleTracking: jest.fn(async () => false),
  shouldShowCycleQuestion: jest.fn(() => false),
}));
jest.mock('../../components/AppAlert', () => ({ appAlert: jest.fn() }));
jest.mock('../../lib/haptics', () => ({ selection: jest.fn(), commit: jest.fn(), press: jest.fn(), error: jest.fn() }));
jest.mock('../../lib/errorLog', () => ({ logError: jest.fn(), logWarn: jest.fn() }));
jest.mock('../../lib/observability', () => ({ audit: jest.fn() }));
jest.mock('../../hooks/usePhotoSuppression', () => ({ __esModule: true, default: jest.fn(() => false) }));
jest.mock('../../hooks/useSafetyState', () => ({
  __esModule: true,
  default: () => require('../../lib/safetyState').deriveSafetyState({ mode: 'normal', edFlag: null }),
}));
// The submit path requires these lazily, inside the first test. They are
// outside what this suite pins (the ask and the safety read) and transforming
// the real sync engine cold took most of the first test's 5 s window.
jest.mock('../../lib/sync', () => ({ notePrefWrite: jest.fn() }));
jest.mock('../../lib/telemetry/firsts', () => ({ trackFirst: jest.fn() }));
jest.mock('../../lib/progressScanStore', () => ({ getProgressScanCoachSummary: jest.fn(async () => null) }));
jest.mock('../../lib/progressScanCoachResolver', () => ({ resolveProgressScanCoachNote: jest.fn(() => null) }));
jest.mock('../../lib/database', () => ({
  saveWeeklyCheckin: jest.fn(async () => 'row-1'),
  getLatestCheckin: jest.fn(async () => null),
  getMorningWeightsLast14Days: jest.fn(async () => []),
  getWeeklySessionStats: jest.fn(async () => ({ completed: 3, planned: 3 })),
  getWeeklyPRCount: jest.fn(async () => 0),
  getWeeklyVolumeByMuscle: jest.fn(async () => []),
  getNutritionTargets: jest.fn(async () => null),
  getUserBodyProfile: jest.fn(async () => ({ sex: 'male' })),
  getLatestCoachOutput: jest.fn(async () => null),
  recordEngineTelemetry: jest.fn(async () => 'telemetry-1'),
  getOpenEdPatternFlag: jest.fn(async () => null),
}));

import { act, create } from 'react-test-renderer';
import AsyncStorage from '@react-native-async-storage/async-storage';
import useAppStore from '../../store/useAppStore';
import { appAlert } from '../../components/AppAlert';
import { getNotificationPermissionStatus } from '../../lib/notifications';
import { WELLBEING_KEY } from '../../lib/wellbeing';
import WeeklyCheckInScreen from '../WeeklyCheckInScreen';

const database = require('../../lib/database');

// The async-storage mock's own getItem implementation. `jest.spyOn` on that
// jest.fn replaces its implementation IN PLACE and `restoreAllMocks` does not
// put it back, so the failed-read case below passes every other key to this
// original and afterEach puts it back (LOC-813: before, the stub answered null
// for the check-in day too, the check-in never rendered, the fail-closed case
// asserted nothing, and the three tests after it read null for every key).
const REAL_GET_ITEM = AsyncStorage.getItem.getMockImplementation();

const NOTIF_PREFS_KEY = '@volyume_notification_prefs';
const PROMPT_TITLE = 'Daily weight reminders';
const nav = { navigate: jest.fn(), goBack: jest.fn() };

async function flush() {
  await act(async () => { for (let i = 0; i < 12; i++) await Promise.resolve(); });
}
function findPressable(tree, label) {
  return tree.root.findAll((n) => typeof n.props?.accessibilityLabel === 'string'
    && n.props.accessibilityLabel === label && typeof n.props.onPress === 'function');
}

let _mountedTree = null;

// Mount the Fast Check-In, submit it, and let the Button's success beat settle
// (the screen runs its stashed continuation from onSettled).
async function submitCheckIn({ scoffScore } = {}) {
  useAppStore.mockImplementation((sel) => sel({
    user: { id: 'u-test' },
    userProfile: { sex: 'male', scoffScore },
    bodyWeightUnits: 'kg',
    accessibility: {},
  }));
  await AsyncStorage.setItem(NOTIF_PREFS_KEY, JSON.stringify({ checkinDay: new Date().getDay() }));
  let tree;
  await act(async () => { tree = create(<WeeklyCheckInScreen navigation={nav} />); });
  await flush();
  _mountedTree = tree;
  await act(async () => { findPressable(tree, 'Normal, 3 of 5')[0].props.onPress(); });
  await act(async () => { findPressable(tree, 'None, 1 of 5')[0].props.onPress(); });
  const submit = tree.root.findAll((n) => n.props?.title === 'See my first review' && typeof n.props.onPress === 'function');
  expect(submit.length).toBeGreaterThan(0);
  await act(async () => { submit[0].props.onPress(); });
  await flush();
  expect(database.saveWeeklyCheckin).toHaveBeenCalledTimes(1);
  const settle = tree.root.findAll((n) => typeof n.props?.onSettled === 'function');
  expect(settle.length).toBeGreaterThan(0);
  await act(async () => { settle[0].props.onSettled(); });
  await flush();
}

const promptShown = () => appAlert.mock.calls.some((c) => c[0] === PROMPT_TITLE);
const wentToCoach = () => nav.navigate.mock.calls.some((c) => c[0] === 'CoachOutput');

beforeEach(async () => {
  jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate'] });
  await AsyncStorage.clear();
  getNotificationPermissionStatus.mockResolvedValue('undetermined');
  database.getOpenEdPatternFlag.mockResolvedValue(null);
  // Fourteen flat daily readings, as scanEvidence.test.js: enough history for
  // the Fast Check-In to be offered.
  database.getMorningWeightsLast14Days.mockResolvedValue(
    Array.from({ length: 14 }, (_, i) => ({ weightKg: 80, loggedAt: Date.now() - i * 86400000 })),
  );
});
afterEach(async () => {
  if (_mountedTree) {
    try { await act(async () => { jest.runOnlyPendingTimers(); }); } catch (_) { /* tolerate */ }
    try { await act(async () => { _mountedTree.unmount(); }); } catch (_) { /* already unmounted */ }
    await act(async () => { for (let i = 0; i < 20; i++) await Promise.resolve(); });
    _mountedTree = null;
  }
  jest.restoreAllMocks();
  AsyncStorage.getItem.mockImplementation(REAL_GET_ITEM);
  jest.clearAllMocks();
  jest.useRealTimers();
});

describe('WeeklyCheckInScreen daily weight reminder ask (LOC-787)', () => {
  test('clear state, permission undetermined: the ask still shows and Coach waits for the answer', async () => {
    await AsyncStorage.setItem(WELLBEING_KEY, 'normal');
    await submitCheckIn({ scoffScore: 1 });
    expect(promptShown()).toBe(true);
    expect(wentToCoach()).toBe(false);
  });

  test('no wellbeing choice yet (unspecified) and no score: the ask shows', async () => {
    await submitCheckIn();
    expect(promptShown()).toBe(true);
  });

  test('calm mode: the ask is hidden and the person goes straight to the Coach output', async () => {
    await AsyncStorage.setItem(WELLBEING_KEY, 'calm');
    await submitCheckIn();
    expect(promptShown()).toBe(false);
    expect(wentToCoach()).toBe(true);
  });

  test('an open eating-concern flag: the ask is hidden', async () => {
    await AsyncStorage.setItem(WELLBEING_KEY, 'normal');
    database.getOpenEdPatternFlag.mockResolvedValue({ id: 'flag-1' });
    await submitCheckIn();
    expect(promptShown()).toBe(false);
    expect(wentToCoach()).toBe(true);
  });

  test.each([[2], [3], [5]])('a positive screening score (SCOFF %i): the ask is hidden', async (score) => {
    await AsyncStorage.setItem(WELLBEING_KEY, 'normal');
    await submitCheckIn({ scoffScore: score });
    expect(promptShown()).toBe(false);
    expect(wentToCoach()).toBe(true);
  });

  test('a failed wellbeing read fails closed: the ask is hidden', async () => {
    jest.spyOn(AsyncStorage, 'getItem').mockImplementation(async (key) => {
      if (key === WELLBEING_KEY) throw new Error('storage unavailable');
      return REAL_GET_ITEM(key);
    });
    await submitCheckIn();
    // The check-in really rendered and was submitted (the stub no longer hides the check-in day),
    // so the ask is hidden BECAUSE the wellbeing read failed, not because nothing ran.
    expect(database.saveWeeklyCheckin).toHaveBeenCalledTimes(1);
    expect(AsyncStorage.getItem.mock.calls.some((c) => c[0] === WELLBEING_KEY)).toBe(true);
    expect(promptShown()).toBe(false);
    expect(wentToCoach()).toBe(true);
  });

  test('a failed flag read fails closed: the ask is hidden', async () => {
    await AsyncStorage.setItem(WELLBEING_KEY, 'normal');
    database.getOpenEdPatternFlag.mockRejectedValue(new Error('db unavailable'));
    await submitCheckIn();
    expect(promptShown()).toBe(false);
    expect(wentToCoach()).toBe(true);
  });

  test.each([['granted'], ['denied']])('permission %s: the ask never shows, in a clear state', async (status) => {
    getNotificationPermissionStatus.mockResolvedValue(status);
    await AsyncStorage.setItem(WELLBEING_KEY, 'normal');
    await submitCheckIn();
    expect(promptShown()).toBe(false);
    expect(wentToCoach()).toBe(true);
  });
});
