/**
 * WeeklyCheckInScreen optional progress-scan evidence
 * (`.volyume-audit/progress-scan-coach-worldclass/integration-plan.md` §5).
 *
 * Renders the real screen (react-test-renderer) against a minimal mock of
 * its DB/notification/food dependencies, driven onto the Fast Check-In path
 * (COMP-008: qualifying auto-derived session data collapses the wizard into
 * the condensed card), so the prompt card and the Fast Check-In summary row
 * are exercised against the REAL classifier (composeScanEvidencePacket,
 * progressScanCheckInEvidence.js, not mocked) fed by a controllable scan
 * summary + note (progressScanStore / progressScanCoachResolver mocked at
 * that producer boundary only).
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

const database = require('../../lib/database');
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
  // Activation-funnel telemetry (first_checkin_completed/checkin_started)
  // routes through the real telemetry/firsts -> engineTelemetry -> transport
  // chain, which persists locally via this same module's recordEngineTelemetry.
  // Mocked so the real submit path this suite drives doesn't throw.
  recordEngineTelemetry: jest.fn(async () => 'telemetry-1'),
}));

import { act, create } from 'react-test-renderer';
import AsyncStorage from '@react-native-async-storage/async-storage';
import useAppStore from '../../store/useAppStore';
import usePhotoSuppression from '../../hooks/usePhotoSuppression';
import { getProgressScanCoachSummary } from '../../lib/progressScanStore';
import { resolveProgressScanCoachNote } from '../../lib/progressScanCoachResolver';
import WeeklyCheckInScreen from '../WeeklyCheckInScreen';

const NOTIF_PREFS_KEY = '@volyume_notification_prefs';
const VALUE_LINE_PROMPT_TITLE = 'Add a progress scan first?';
const NO_SCAN_LINE = 'No photo set this period.';

const nav = { navigate: jest.fn(), goBack: jest.fn() };

// Fourteen flat daily readings: enough history for the engine's own
// week-over-week formula (getEwmaSevenDaysAgo needs a reading at least
// ~7 days back), and a genuinely flat trend (delta 0 -> 'flat'), so a
// leaner scan under the default 'maint' goal classifies as 'supports'.
function weightRows(days = 14) {
  const rows = [];
  for (let i = 0; i < days; i++) {
    rows.push({ weightKg: 80, loggedAt: Date.now() - i * 86400000 });
  }
  return rows;
}

// D18: a clearly losing 14-day series (recent week noticeably lighter than
// the week before) -- weightDir 'losing' against the default 'maint' goal
// (expectation 'flat'), well past classifyWeightDirection's 0.25kg flat
// band, so a scan direction that reads 'fuller' ('up') produces a direct
// sign contradiction -> 'conflicts', the classification the D18 lead-ruled
// routine sentence attaches to.
function decliningWeightRows(days = 14) {
  const rows = [];
  for (let i = 0; i < days; i++) {
    rows.push({ weightKg: i < 7 ? 78 : 84, loggedAt: Date.now() - i * 86400000 });
  }
  return rows;
}

function scoredScan(overrides = {}) {
  return {
    source: 'photo_scan',
    capturedAt: Date.now() - 2 * 86400000,
    confidence: 'moderate',
    visualLeannessScore: 66,
    leannessBandLabel: 'Lean',
    leannessBand: 'lean',
    comparisonStatus: 'comparable',
    comparableCount: 4,
    trendMagnitudePctPoints: 3.2,
    limitations: [],
    ...overrides,
  };
}

function noteFor(scan, overrides = {}) {
  if (!scan) return null;
  return {
    leannessBand: scan.leannessBand,
    leannessBandLabel: scan.leannessBandLabel,
    confidence: scan.confidence,
    trendDirection: 'down',
    usedFor: 'visual_trend_context_only',
    ...overrides,
  };
}

// 2026-12-20: Text holds the hyphen in "check-in" with U+2011 (holdCheckIn), so rendered text is read with it as '-'.
function flattenText(node) {
  if (node == null) return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node).replace(/\u2011/g, '-');
  if (Array.isArray(node)) return node.map(flattenText).join(' ');
  return flattenText(node.children);
}

async function flush() {
  await act(async () => { for (let i = 0; i < 8; i++) await Promise.resolve(); });
}

async function render({ suppressed = false, scan = null, note = undefined, sessions = { completed: 3, planned: 3 }, weights = undefined } = {}) {
  useAppStore.mockImplementation((sel) => sel({
    user: { id: 'u-test' },
    userProfile: { sex: 'male' },
    bodyWeightUnits: 'kg',
    accessibility: {},
  }));
  usePhotoSuppression.mockReturnValue(suppressed);
  getProgressScanCoachSummary.mockImplementation(async () => (suppressed ? null : scan));
  resolveProgressScanCoachNote.mockImplementation(() => (note === undefined ? noteFor(scan) : note));
  database.getMorningWeightsLast14Days.mockResolvedValue(weights ?? weightRows(14));
  database.getWeeklySessionStats.mockResolvedValue(sessions);
  const todayDay = new Date().getDay();
  await AsyncStorage.setItem(NOTIF_PREFS_KEY, JSON.stringify({ checkinDay: todayDay }));
  let tree;
  await act(async () => { tree = create(<WeeklyCheckInScreen navigation={nav} />); });
  await flush();
  _mountedTree = tree;
  return tree;
}

// The submit Button holds a success state for SUCCESS_HOLD_MS (900ms real
// time) then setStates this screen; floating post-save best-effort writes
// (scan classification, reminder reschedule) also resolve after the assert.
// Draining inside act and unmounting in afterEach stops any update landing
// after the test completes ("Cannot log after tests are done" -> jest --ci
// exit 1, the main-CI red). Tolerant of a test that already unmounted.
let _mountedTree = null;

// C5-P20-02 (D96) re-anchor, same meaning: on a FIRST check-in (no saved
// coach output, which is what getLatestCoachOutput returns in this fixture)
// the submit CTA names the baseline outcome instead of promising "this
// week's coaching", because the first review can be a baseline hold. The
// submit path itself is unchanged.
const SUBMIT_TITLE = 'See my first review';


// Forces the full wizard (no auto-derived training performance, so
// fastEligible is false) and steps from step 0 to step 1 ("This week's
// data"), where the full evidence block (headline/detail/confidence chip)
// renders -- distinct from the Fast Check-In's one compact summary row.
async function renderWizardStep1(opts = {}) {
  const tree = await render({ ...opts, sessions: { completed: 0, planned: 0 } });
  // C5-P20-04 (D96) re-anchor, same meaning: the rating chip's accessibility
  // label now leads with the word and follows with the number ("Normal, 3 of
  // 5"), because the digit-first form read as a clinical intake scale. The
  // chip, its value and this drive are otherwise unchanged.
  const energy = findPressable(tree, 'Normal, 3 of 5')[0];
  expect(energy).toBeTruthy();
  await act(async () => { energy.props.onPress(); });
  const next = tree.root.findAll((n) => n.props?.title === 'Next' && typeof n.props.onPress === 'function');
  expect(next.length).toBeGreaterThan(0);
  await act(async () => { next[0].props.onPress(); });
  await flush();
  return tree;
}

function findPressable(tree, label) {
  return tree.root.findAll((n) => typeof n.props?.accessibilityLabel === 'string'
    && n.props.accessibilityLabel === label && typeof n.props.onPress === 'function');
}

// Fake timers so the submit Button's 900ms success-hold timer (and any
// debounce) can never outlive a test as a real timer. flush()'s
// Promise.resolve() microtasks are unaffected (only timers are faked).
// RE-POINTED (LOC-866, F-080): "Not now" on the scan offer is remembered for the
// check-in week in AsyncStorage, so each test starts from an empty store (the
// previous test's "Not now" would otherwise hide the offer in the next one).
beforeEach(async () => {
  jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate'] });
  await AsyncStorage.clear();
});

afterEach(async () => {
  if (_mountedTree) {
    try { await act(async () => { jest.runOnlyPendingTimers(); }); } catch (_) { /* tolerate */ }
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
// 3.2 s in its last test, against the 5 s default. After every mock and fixture above, so
// the screen sees the same modules a test would (src/__tests__/mountGuards.js).
const { preloadModuleGraph } = require('../../__tests__/mountGuards');
preloadModuleGraph(require.resolve('../WeeklyCheckInScreen'));

describe('WeeklyCheckInScreen optional scan prompt', () => {
  test('renders when no scan exists yet, and "Not now" dismisses it (remembered for the week, nothing saved to the check-in)', async () => {
    const tree = await render({ scan: null });
    const text = flattenText(tree.toJSON());
    expect(text).toContain(VALUE_LINE_PROMPT_TITLE);
    // RE-ANCHORED 2026-09-26 (founder order: plain English, docs/rules/plain-english.md)
    expect(text).toContain('A recent scan gives this check-in extra information from your photos. It is optional and skipping it changes nothing.');
    const dismiss = findPressable(tree, 'Not now')[0];
    expect(dismiss).toBeTruthy();
    await act(async () => { dismiss.props.onPress(); });
    expect(flattenText(tree.toJSON())).not.toContain(VALUE_LINE_PROMPT_TITLE);
    // RE-POINTED (LOC-866, F-080): the choice is remembered for this week (a device-local
    // key, not the check-in), and nothing is saved to the check-in itself.
    expect(database.saveWeeklyCheckin).not.toHaveBeenCalled();
  });

  test('"Do a scan" navigates to ProgressPhotos', async () => {
    const tree = await render({ scan: null });
    const doScan = findPressable(tree, 'Do a scan')[0];
    await act(async () => { doScan.props.onPress(); });
    expect(nav.navigate).toHaveBeenCalledWith('ProgressPhotos');
  });

  test('absent when a valid packet already exists for this window (no nagging)', async () => {
    const scan = scoredScan();
    const tree = await render({ scan, note: noteFor(scan) });
    expect(flattenText(tree.toJSON())).not.toContain(VALUE_LINE_PROMPT_TITLE);
  });

  test('absent under photo suppression, fail-closed', async () => {
    const scan = scoredScan();
    const tree = await render({ suppressed: true, scan, note: noteFor(scan) });
    expect(flattenText(tree.toJSON())).not.toContain(VALUE_LINE_PROMPT_TITLE);
  });
});

describe('WeeklyCheckInScreen Fast Check-In: scan context row', () => {
  test('a valid packet adds a read-only Progress scan row to the summary', async () => {
    const scan = scoredScan();
    const tree = await render({ scan, note: noteFor(scan) });
    const text = flattenText(tree.toJSON());
    expect(text).toContain('Progress scan');
    expect(text).toContain('Moderate confidence');
  });

  test('no scan-related copy appears when there is no scan for this window', async () => {
    const tree = await render({ scan: null });
    const text = flattenText(tree.toJSON());
    expect(text).not.toContain('Moderate confidence');
    expect(text).not.toContain('High confidence');
  });
});

describe('WeeklyCheckInScreen step 1 ("This week\'s data"): evidence block per packet status', () => {
  test('valid: renders the receipt headline/detail and the confidence chip', async () => {
    const scan = scoredScan();
    const tree = await renderWizardStep1({ scan, note: noteFor(scan) });
    const text = flattenText(tree.toJSON());
    expect(text).toContain('Your photo trend points the same way as your weight trend.');
    expect(text).toContain('Moderate confidence');
  });

  test('low confidence: renders its receipt, no confidence chip, no progress-direction language', async () => {
    const scan = scoredScan({ confidence: 'low' });
    const tree = await renderWizardStep1({ scan, note: noteFor(scan, { confidence: 'low' }) });
    const text = flattenText(tree.toJSON());
    expect(text).toContain('Your recent photo set could not be read with confidence, so it was not used.');
    expect(text).toContain('Your plan comes from your logs as usual.');
    expect(text).not.toContain('Moderate confidence');
    expect(text).not.toContain('High confidence');
    expect(text).not.toContain('points the same way');
    expect(text).not.toContain('disagree this week');
  });

  // 'withheld' is NOT exercised here: composeScanEvidencePacket's v1 step
  // (buildProgressScanCoachEvidence) derives validityStatus from
  // scan.comparisonStatus, whose validityStatusFor() only ever resolves to
  // 'not_comparable' | 'baseline' | 'scored' -- 'withheld' is unreachable
  // through this screen's real wiring, exactly as it is unreachable through
  // the v1 producer chain generally (progressScanCheckInEvidence.js module
  // header, "Known gaps": a withheld/low-confidence scan already resolves to
  // a null note upstream). Its receipt copy and 'not_used'/not-eligible
  // classification are pinned directly against the pure builder in
  // progressScanCheckInEvidence.test.js ("status path b: withheld"), which
  // constructs the fixture the real chain cannot produce, exactly per that
  // module's own documented convention for defensive/unreached states.

  test('non-comparable: renders its receipt', async () => {
    const scan = scoredScan({ comparisonStatus: 'not_comparable' });
    const tree = await renderWizardStep1({ scan, note: noteFor(scan) });
    const text = flattenText(tree.toJSON());
    expect(text).toContain('This photo set was not comparable with your earlier sets, so it was kept as a record rather than evidence.');
  });

  // D18 (lead ruling, 2026-07-09): the conflicts classification's receipt
  // carries the lead-ruled routine sentence, verbatim, appended after the
  // existing hierarchy sentence.
  test('conflicts: renders the hierarchy sentence AND the lead-ruled routine sentence, verbatim', async () => {
    const scan = scoredScan();
    const tree = await renderWizardStep1({ scan, note: noteFor(scan, { trendDirection: 'up' }), weights: decliningWeightRows(14) });
    const text = flattenText(tree.toJSON());
    expect(text).toContain('Your photo trend and scale trend disagree this week.');
    expect(text).toContain('The coach used weight and intake for the decision and kept the scan as context.');
    expect(text).toContain(
      'Your logs and photos point in slightly different directions this week. '
      + 'A steady weigh-in routine, same time, same conditions, usually brings them back into line.',
    );
  });

  test('conflicts under photo suppression: the packet is null, so the routine sentence is entirely absent', async () => {
    const scan = scoredScan();
    const tree = await renderWizardStep1({
      suppressed: true, scan, note: noteFor(scan, { trendDirection: 'up' }), weights: decliningWeightRows(14),
    });
    const text = flattenText(tree.toJSON());
    expect(text).not.toContain('disagree this week');
    expect(text).not.toContain('A steady weigh-in routine');
  });

  test('the routine sentence never appears on a non-conflicts classification (supports)', async () => {
    const scan = scoredScan();
    const tree = await renderWizardStep1({ scan, note: noteFor(scan) });
    const text = flattenText(tree.toJSON());
    expect(text).toContain('Your photo trend points the same way as your weight trend.');
    expect(text).not.toContain('A steady weigh-in routine');
  });

  test('no scan: renders only the single quiet line, nothing else', async () => {
    const tree = await renderWizardStep1({ scan: null });
    const text = flattenText(tree.toJSON());
    expect(text).toContain(NO_SCAN_LINE);
    expect(text).not.toContain('Targets are set from your logged data.');
    expect(text).not.toContain('confidence.');
  });
});

describe('WeeklyCheckInScreen submit is unaffected by scan state', () => {
  test('submitting with no scan succeeds and writes no scan-related field', async () => {
    const tree = await render({ scan: null });
    // Fast Check-In requires energy + soreness; select both via the ChipRow.
    // C5-P20-04 (D96) re-anchor, same meaning: the rating chip's
    // accessibility label now leads with the word and follows with the
    // number ("Normal, 3 of 5"), because the digit-first form read as a
    // clinical intake scale. The chip and its stored value are unchanged.
    const energy = findPressable(tree, 'Normal, 3 of 5')[0];
    const soreness = findPressable(tree, 'None, 1 of 5')[0];
    expect(energy).toBeTruthy();
    expect(soreness).toBeTruthy();
    await act(async () => { energy.props.onPress(); });
    await act(async () => { soreness.props.onPress(); });
    const submitBtn = tree.root.findAll((n) => n.props?.title === SUBMIT_TITLE && typeof n.props.onPress === 'function');
    expect(submitBtn.length).toBeGreaterThan(0);
    await act(async () => { submitBtn[0].props.onPress(); });
    await flush();
    expect(database.saveWeeklyCheckin).toHaveBeenCalledTimes(1);
    const savedArgs = database.saveWeeklyCheckin.mock.calls[0][1];
    expect(Object.keys(savedArgs).join(' ')).not.toMatch(/scan|photo|progressScan/i);
    // Submitting flips the primary Button into its success phase, which
    // holds for SUCCESS_HOLD_MS (900ms, a real timer) before firing
    // handleSubmitSettled. The test never lives that long, so without an
    // explicit unmount here that timer outlives the test file: it later
    // fires for real mid-suite (jest keeps one process for --runInBand),
    // driving a setState on this already-torn-down tree outside any act(),
    // which jest's frozen per-file console reports as "Cannot log after
    // tests are done" and turns into a non-zero exit despite every suite
    // passing. Unmounting here runs the Button's own cleanup effect
    // (`return () => clearTimeout(timer)`), the same contract the source
    // comment above `submitContinuationRef` documents for a mid-beat
    // navigation-away, so the pending beat never fires.
    await act(async () => { tree.unmount(); });
  });
});
