/**
 * LOC-787 (founder decision 2026-11-29, LOC-784 question be108931) and LOC-866
 * (F-068): the weekly check-in's "Daily weight reminders" ask is hidden in calm
 * mode, under an open eating-concern flag and on a positive screening (SCOFF)
 * score, and fails closed when a read fails.
 *
 * RE-POINTED (LOC-866, F-068): the ask used to be an alert raised AFTER the save,
 * between the submit and the coaching decision. It is now a panel on the check-in
 * form, asked once, in context, and the submit goes straight to the coaching
 * decision. The gate (permission undetermined AND mayPromptWeightReminders) is the
 * same; what is pinned here is where it is asked. Written to FAIL if:
 *  - calm mode, an open flag, SCOFF >= 2 or a failed wellbeing/flag read
 *    still shows the ask on the form with undetermined permission;
 *  - a clear state with undetermined permission stops showing it;
 *  - granted or denied permission ever shows it;
 *  - the submit raises an alert about reminders, or does not go straight to Coach;
 *  - an answer ("Turn on reminders" or "Not now") does not end the ask for good,
 *    or "Turn on reminders" does not ask the phone for permission.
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
import { getNotificationPermissionStatus, requestNotificationPermissions } from '../../lib/notifications';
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
  await act(async () => { for (let i = 0; i < 40; i++) await Promise.resolve(); });
}
function findPressable(tree, label) {
  return tree.root.findAll((n) => typeof n.props?.accessibilityLabel === 'string'
    && n.props.accessibilityLabel === label && typeof n.props.onPress === 'function');
}

let _mountedTree = null;
const ASK_ID = 'weight-reminder-ask';
const askShown = (tree) => tree.root.findAll((n) => n.props?.testID === ASK_ID).length > 0;

async function mount({ scoffScore } = {}) {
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
  return tree;
}

// Answer both questions, submit, and let the Button's success beat settle (the
// screen runs its stashed continuation from onSettled).
async function submit(tree) {
  await act(async () => { findPressable(tree, 'Normal, 3 of 5')[0].props.onPress(); });
  await act(async () => { findPressable(tree, 'None, 1 of 5')[0].props.onPress(); });
  const main = tree.root.findAll((n) => n.props?.title === 'See my first review' && typeof n.props.onPress === 'function');
  expect(main.length).toBeGreaterThan(0);
  await act(async () => { main[0].props.onPress(); });
  await flush();
  expect(database.saveWeeklyCheckin).toHaveBeenCalledTimes(1);
  const settle = tree.root.findAll((n) => typeof n.props?.onSettled === 'function');
  await act(async () => { settle[0].props.onSettled(); });
  await flush();
}

const alertShown = () => appAlert.mock.calls.some((c) => c[0] === PROMPT_TITLE);
const wentToCoach = () => nav.navigate.mock.calls.some((c) => c[0] === 'CoachOutput');
const askedKey = 'u-test';

beforeEach(async () => {
  jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate'] });
  await AsyncStorage.clear();
  getNotificationPermissionStatus.mockResolvedValue('undetermined');
  database.getOpenEdPatternFlag.mockResolvedValue(null);
  // Fourteen flat daily readings: enough history for the Fast Check-In to be offered.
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

// LOC-1002: load WeeklyCheckInScreen and the modules it requires lazily here, while Jest
// collects the file, not inside a test's budget. Measured cold in its own process:
// 2.8 s in its first test, against the 5 s default. After every mock and fixture above, so
// the screen sees the same modules a test would (src/__tests__/mountGuards.js).
const { preloadModuleGraph } = require('../../__tests__/mountGuards');
preloadModuleGraph(require.resolve('../WeeklyCheckInScreen'));

describe('WeeklyCheckInScreen daily weight reminder ask (LOC-787, F-068)', () => {
  test('clear state, permission undetermined: the ask is on the form before the submit, and the submit goes straight to Coach with no alert', async () => {
    await AsyncStorage.setItem(WELLBEING_KEY, 'normal');
    const tree = await mount({ scoffScore: 1 });
    expect(askShown(tree)).toBe(true);
    await submit(tree);
    expect(alertShown()).toBe(false);
    expect(appAlert).not.toHaveBeenCalled();
    expect(wentToCoach()).toBe(true);
  });

  test('no wellbeing choice yet (unspecified) and no score: the ask shows', async () => {
    const tree = await mount();
    expect(askShown(tree)).toBe(true);
  });

  test('calm mode: no ask, and the submit goes straight to the Coach output', async () => {
    await AsyncStorage.setItem(WELLBEING_KEY, 'calm');
    const tree = await mount();
    expect(askShown(tree)).toBe(false);
    await submit(tree);
    expect(alertShown()).toBe(false);
    expect(wentToCoach()).toBe(true);
  });

  test('an open eating-concern flag: no ask', async () => {
    await AsyncStorage.setItem(WELLBEING_KEY, 'normal');
    database.getOpenEdPatternFlag.mockResolvedValue({ id: 'flag-1' });
    const tree = await mount();
    expect(askShown(tree)).toBe(false);
    await submit(tree);
    expect(wentToCoach()).toBe(true);
  });

  test.each([[2], [3], [5]])('a positive screening score (SCOFF %i): no ask', async (score) => {
    await AsyncStorage.setItem(WELLBEING_KEY, 'normal');
    const tree = await mount({ scoffScore: score });
    expect(askShown(tree)).toBe(false);
    await submit(tree);
    expect(wentToCoach()).toBe(true);
  });

  test('a failed wellbeing read fails closed: no ask', async () => {
    jest.spyOn(AsyncStorage, 'getItem').mockImplementation(async (key) => {
      if (key === WELLBEING_KEY) throw new Error('storage unavailable');
      return REAL_GET_ITEM(key);
    });
    const tree = await mount();
    // The check-in really rendered (the stub does not hide the check-in day), so the
    // ask is withheld BECAUSE the wellbeing read failed, not because nothing ran.
    expect(AsyncStorage.getItem.mock.calls.some((c) => c[0] === WELLBEING_KEY)).toBe(true);
    expect(tree.root.findAll((n) => n.props?.title === 'See my first review').length).toBeGreaterThan(0);
    expect(askShown(tree)).toBe(false);
  });

  test('a failed flag read fails closed: no ask', async () => {
    await AsyncStorage.setItem(WELLBEING_KEY, 'normal');
    database.getOpenEdPatternFlag.mockRejectedValue(new Error('db unavailable'));
    const tree = await mount();
    expect(tree.root.findAll((n) => n.props?.title === 'See my first review').length).toBeGreaterThan(0);
    expect(askShown(tree)).toBe(false);
  });

  test.each([['granted'], ['denied']])('permission %s: the ask never shows, in a clear state', async (status) => {
    getNotificationPermissionStatus.mockResolvedValue(status);
    await AsyncStorage.setItem(WELLBEING_KEY, 'normal');
    const tree = await mount();
    expect(askShown(tree)).toBe(false);
  });

  test('"Turn on reminders" asks the phone for permission, ends the ask, and it is not asked again', async () => {
    await AsyncStorage.setItem(WELLBEING_KEY, 'normal');
    const tree = await mount();
    expect(askShown(tree)).toBe(true);
    await act(async () => { findPressable(tree, 'Turn on daily weight reminders')[0].props.onPress(); });
    await flush();
    expect(requestNotificationPermissions).toHaveBeenCalledTimes(1);
    expect(askShown(tree)).toBe(false);
    expect(await AsyncStorage.getItem(`@volyume_checkin_weight_reminder_asked_${askedKey}`)).toBe('1');
    // A later visit (still undetermined, e.g. the phone dialogue was dismissed) does not ask again.
    await act(async () => { tree.unmount(); });
    const again = await mount();
    expect(askShown(again)).toBe(false);
  });

  test('"Not now" does not ask the phone, ends the ask, and it is not asked again', async () => {
    await AsyncStorage.setItem(WELLBEING_KEY, 'normal');
    const tree = await mount();
    await act(async () => { findPressable(tree, 'Not now, no weight reminders')[0].props.onPress(); });
    await flush();
    expect(requestNotificationPermissions).not.toHaveBeenCalled();
    expect(askShown(tree)).toBe(false);
    expect(await AsyncStorage.getItem(`@volyume_checkin_weight_reminder_asked_${askedKey}`)).toBe('1');
    await act(async () => { tree.unmount(); });
    const again = await mount();
    expect(askShown(again)).toBe(false);
  });
});
