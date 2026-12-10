/**
 * AC-15 (Codex adversarial audit, docs/audit/codex-adversarial-audit-triage-
 * 2026-07-12.md): WeeklyCheckInScreen's sleepHours field was parseFloat'd
 * and written unchanged into saveWeeklyCheckin, so a negative, impossible or
 * NaN entry (-1, 99, a stray letter) reached the coaching engine and could
 * render nonsense like "sleep averaged -1.0 hours". handleSubmit now
 * validates at this input boundary: a non-finite or outside-0-24h value is
 * rejected with a calm toast and NOTHING is saved, rather than being
 * coerced/clamped. A valid or blank value still saves exactly as before.
 *
 * Renders the real screen (react-test-renderer), mirroring the established
 * house convention for this heavy screen (see
 * WeeklyCheckInScreen.scanEvidence.test.js's header comment): its DB/
 * notification/food/scan dependencies are mocked at their existing
 * boundaries, everything else (including the new sleepHours validation
 * inside handleSubmit) is the real component. Drives the full four-step
 * wizard (forced via zero auto-derived sessions, matching that file's
 * renderWizardStep1 pattern) through to the final submit tap, so the
 * assertions land against the REAL save-gate, not a re-implementation of it.
 */
jest.mock('../../store/useAppStore', () => ({ __esModule: true, default: jest.fn() }));
jest.mock('../../lib/notifications', () => ({
  requestNotificationPermissions: jest.fn(async () => {}),
  getNotificationPermissionStatus: jest.fn(async () => 'granted'),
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
jest.mock('../../lib/progressScanStore', () => ({ getProgressScanCoachSummary: jest.fn(async () => null) }));
jest.mock('../../lib/progressScanCoachResolver', () => ({ resolveProgressScanCoachNote: jest.fn(() => null) }));

const mockToastShow = jest.fn();
jest.mock('../../components/Toast', () => ({ useToast: () => ({ show: mockToastShow }) }));

const database = require('../../lib/database');
jest.mock('../../lib/database', () => ({
  saveWeeklyCheckin: jest.fn(async () => 'row-1'),
  getLatestCheckin: jest.fn(async () => null),
  getMorningWeightsLast14Days: jest.fn(async () => []),
  getWeeklySessionStats: jest.fn(async () => ({ completed: 0, planned: 0 })),
  getWeeklyPRCount: jest.fn(async () => 0),
  getWeeklyVolumeByMuscle: jest.fn(async () => []),
  getNutritionTargets: jest.fn(async () => null),
  getUserBodyProfile: jest.fn(async () => ({ sex: 'male' })),
  getLatestCoachOutput: jest.fn(async () => null),
  // Activation-funnel telemetry (first_checkin_completed/checkin_started)
  // routes through the real telemetry/firsts -> engineTelemetry -> transport
  // chain, which persists locally via this same module's recordEngineTelemetry.
  // Mocked so the real submit path this suite drives doesn't throw.
  recordEngineTelemetry: jest.fn(async () => 'telemetry-1'),
}));

import { act, create } from 'react-test-renderer';
import AsyncStorage from '@react-native-async-storage/async-storage';
import useAppStore from '../../store/useAppStore';
import WeeklyCheckInScreen from '../WeeklyCheckInScreen';

const NOTIF_PREFS_KEY = '@volyume_notification_prefs';
const nav = { navigate: jest.fn(), goBack: jest.fn() };

function weightRows(days = 14) {
  const rows = [];
  for (let i = 0; i < days; i++) {
    rows.push({ weightKg: 80, loggedAt: Date.now() - i * 86400000 });
  }
  return rows;
}

async function flush() {
  await act(async () => { for (let i = 0; i < 8; i++) await Promise.resolve(); });
}

function findPressable(tree, label) {
  return tree.root.findAll((n) => typeof n.props?.accessibilityLabel === 'string'
    && n.props.accessibilityLabel === label && typeof n.props.onPress === 'function');
}

function findButtonByTitle(tree, title) {
  return tree.root.findAll((n) => n.props?.title === title && typeof n.props.onPress === 'function');
}

async function renderScreen() {
  useAppStore.mockImplementation((sel) => sel({
    user: { id: 'u-test' },
    userProfile: { sex: 'male' },
    bodyWeightUnits: 'kg',
    accessibility: {},
  }));
  database.getMorningWeightsLast14Days.mockResolvedValue(weightRows(14));
  const todayDay = new Date().getDay();
  await AsyncStorage.setItem(NOTIF_PREFS_KEY, JSON.stringify({ checkinDay: todayDay }));
  let tree;
  await act(async () => { tree = create(<WeeklyCheckInScreen navigation={nav} />); });
  await flush();
  _mountedTree = tree;
  return tree;
}

// The submit Button holds a success state for SUCCESS_HOLD_MS (900ms real
// time) then fires onSettled -> a setState on this screen. The tests assert
// well before that timer elapses, so without an unmount the timer fires
// after teardown ("Cannot log after tests are done" -> jest --ci exit 1,
// the main-CI red). Unmounting runs Button's useEffect cleanup, which
// clearTimeout()s the pending success timer.
let _mountedTree = null;

// C5-P20-02 (D96) re-anchor, same meaning: on a FIRST check-in (no saved
// coach output, which is what getLatestCoachOutput returns in this fixture)
// the submit CTA names the baseline outcome instead of promising "this
// week's coaching", because the first review can be a baseline hold. The
// submit path itself is unchanged.
const SUBMIT_TITLE = 'See my first review';


// Drives the forced four-step wizard (getWeeklySessionStats returns
// completed:0/planned:0 above, so fastEligible is false and trainingPerformance
// is never auto-derived) from step 0 through to a submit tap. `sleepText`,
// if given, is typed into "Average sleep hours" on step 0; omitted leaves it
// blank, matching the field's real "Optional" default.
async function driveToSubmit(tree, sleepText) {
  // C5-P20-04 (D96) re-anchor, same meaning: the rating chip's accessibility
  // label now leads with the word and follows with the number ("Normal, 3 of
  // 5"), because the digit-first form read as a clinical intake scale. The
  // chip, its value and this drive are otherwise unchanged.
  const energy = findPressable(tree, 'Normal, 3 of 5')[0];
  expect(energy).toBeTruthy();
  await act(async () => { energy.props.onPress(); });

  if (sleepText !== undefined) {
    const sleepField = tree.root.findByProps({ accessibilityLabel: 'Average sleep hours' });
    await act(async () => { sleepField.props.onChangeText(sleepText); });
  }

  let next = findButtonByTitle(tree, 'Next');
  await act(async () => { next[0].props.onPress(); });
  await flush();

  // Step 1 ("This week's data"): nothing required to advance.
  next = findButtonByTitle(tree, 'Next');
  await act(async () => { next[0].props.onPress(); });
  await flush();

  // Step 2 ("Recovery and issues"): soreness is required.
  const soreness = findPressable(tree, 'None, 1 of 5')[0];
  expect(soreness).toBeTruthy();
  await act(async () => { soreness.props.onPress(); });
  next = findButtonByTitle(tree, 'Next');
  await act(async () => { next[0].props.onPress(); });
  await flush();

  // Step 3 ("Training performance"): required, never auto-derived here.
  const hit = findPressable(tree, 'Hit targets as planned')[0];
  expect(hit).toBeTruthy();
  await act(async () => { hit.props.onPress(); });
  await flush();

  const submit = findButtonByTitle(tree, SUBMIT_TITLE);
  expect(submit.length).toBeGreaterThan(0);
  await act(async () => { submit[0].props.onPress(); });
  await flush();
}

// Fake timers so the submit Button's 900ms success-hold timer (and any
// debounce) can never outlive a test as a real timer. flush()'s
// Promise.resolve() microtasks are unaffected (only timers are faked).
beforeEach(() => { jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate'] }); });

afterEach(async () => {
  if (_mountedTree) {
    try { await act(async () => { jest.runOnlyPendingTimers(); }); } catch (_) { /* tolerate */ }
    // Drain any trailing best-effort async from handleSubmit (post-save scan
    // classification, reminder reschedule, navigation) INSIDE act so its
    // setState lands within an act pass, then unmount so Button's
    // success-timer cleanup runs. Both together stop any state update from
    // landing after the test completes ("Cannot log after tests are done"
    // -> jest --ci exit 1). Generous tick count: the post-save chain is
    // several awaits deep.
    // Unmount FIRST so React fibers are torn down (Button's success-timer
    // cleanup runs, and any later floating setState hits an unmounted tree
    // and no-ops), THEN drain remaining microtasks inside act so nothing
    // logs after teardown.
    try { await act(async () => { _mountedTree.unmount(); }); } catch (_) { /* already unmounted by the test */ }
    await act(async () => { for (let i = 0; i < 20; i++) await Promise.resolve(); });
    _mountedTree = null;
  }
  jest.clearAllMocks();
  jest.useRealTimers();
});

// LOC-1002: load WeeklyCheckInScreen and the modules it requires lazily here, while Jest
// collects the file, not inside a test's budget. Measured cold in its own process:
// 3.3 s in its fifth test, against the 5 s default. After every mock and fixture above, so
// the screen sees the same modules a test would (src/__tests__/mountGuards.js).
const { preloadModuleGraph } = require('../../__tests__/mountGuards');
preloadModuleGraph(require.resolve('../WeeklyCheckInScreen'));

describe('AC-15: sleepHours save-gate rejects impossible values', () => {
  test('negative sleep hours (-1) is rejected: nothing is saved, a calm toast fires', async () => {
    const tree = await renderScreen();
    await driveToSubmit(tree, '-1');
    expect(database.saveWeeklyCheckin).not.toHaveBeenCalled();
    expect(mockToastShow).toHaveBeenCalledWith(
      expect.stringMatching(/sleep/i),
      expect.objectContaining({ variant: 'error' }),
    );
  });

  test('impossible sleep hours (99) is rejected: nothing is saved', async () => {
    const tree = await renderScreen();
    await driveToSubmit(tree, '99');
    expect(database.saveWeeklyCheckin).not.toHaveBeenCalled();
    expect(mockToastShow).toHaveBeenCalledWith(
      expect.stringMatching(/sleep/i),
      expect.objectContaining({ variant: 'error' }),
    );
  });

  test('non-numeric entry (NaN after parseFloat) is rejected: nothing is saved', async () => {
    const tree = await renderScreen();
    await driveToSubmit(tree, 'abc');
    expect(database.saveWeeklyCheckin).not.toHaveBeenCalled();
    expect(mockToastShow).toHaveBeenCalled();
  });

  test('rejection copy carries no em dash and states the realistic range (calm-voice guard)', async () => {
    const tree = await renderScreen();
    await driveToSubmit(tree, '-1');
    const [message] = mockToastShow.mock.calls[0];
    expect(message).not.toMatch(/—/);
    expect(message).toMatch(/0 and 24/);
  });

  test('a valid sleep value (7.5) still saves, with the parsed number intact', async () => {
    const tree = await renderScreen();
    await driveToSubmit(tree, '7.5');
    expect(mockToastShow).not.toHaveBeenCalled();
    expect(database.saveWeeklyCheckin).toHaveBeenCalledWith(
      'u-test',
      expect.objectContaining({ sleepHours: 7.5 }),
    );
  });

  test('a blank sleep field still saves, as null (unchanged optional-field behaviour)', async () => {
    const tree = await renderScreen();
    await driveToSubmit(tree, undefined);
    expect(mockToastShow).not.toHaveBeenCalled();
    expect(database.saveWeeklyCheckin).toHaveBeenCalledWith(
      'u-test',
      expect.objectContaining({ sleepHours: null }),
    );
  });

  test('boundary values 0 and 24 are accepted (inclusive range, not clamped/coerced)', async () => {
    let tree = await renderScreen();
    await driveToSubmit(tree, '0');
    expect(database.saveWeeklyCheckin).toHaveBeenCalledWith('u-test', expect.objectContaining({ sleepHours: 0 }));

    jest.clearAllMocks();
    database.saveWeeklyCheckin.mockResolvedValue('row-1');
    database.getMorningWeightsLast14Days.mockResolvedValue(weightRows(14));
    database.getWeeklySessionStats.mockResolvedValue({ completed: 0, planned: 0 });
    tree = await renderScreen();
    await driveToSubmit(tree, '24');
    expect(database.saveWeeklyCheckin).toHaveBeenCalledWith('u-test', expect.objectContaining({ sleepHours: 24 }));
  });
});
