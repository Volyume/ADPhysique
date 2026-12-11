/**
 * LOC-866 (LOC-855 piece 9), the weekly check-in's quick card and its back path.
 * One real mount of the screen per case (database, notifications and storage at
 * their boundaries, the shared kit real), pinning what the register found:
 *
 *  F-076  the header says "Weekly check-in" once and the heading says "Quick
 *         check-in" once (it was printed twice: a header sub-tag and the heading).
 *  F-074  the 1 to 5 scales are the shared ScalePicker: the word with the number
 *         kept apart ("Below normal", then 2), never "Below normal\n2" pasted into
 *         one chip label, spoken "Below normal, 2 of 5".
 *  F-075  the summary rows are LabelValueRow (no one-line cut: "Trainir", "Weigh").
 *  F-077  one solid main button; its reason sits under it (disabledReason); "Add
 *         more detail" is a quiet text action, not a second button.
 *  F-078  one plain footnote sentence naming its coverage; the eating hint does not
 *         repeat the diary count.
 *  F-080  the scan offer is below the summary and answers, "Not now" is remembered
 *         for the week, no grey dots, weight on one line, Training a plain sentence.
 *  F-084  Back from the full form returns to the quick card, then out; hardware Back
 *         is the same; leaving unsubmitted still sends the abandonment event.
 * F-068 (the weight reminder ask) is pinned in WeeklyCheckInScreen.weightReminderPrompt.test.js.
 * Written to FAIL on the screen as it was before this piece.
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
jest.mock('../../hooks/useSafetyState', () => ({
  __esModule: true,
  default: () => require('../../lib/safetyState').deriveSafetyState({ mode: 'normal', edFlag: null }),
}));
jest.mock('../../lib/progressScanStore', () => ({ getProgressScanCoachSummary: jest.fn(async () => null) }));
jest.mock('../../lib/progressScanCoachResolver', () => ({ resolveProgressScanCoachNote: jest.fn(() => null) }));
jest.mock('../../lib/sync', () => ({ notePrefWrite: jest.fn() }));
jest.mock('../../lib/telemetry/firsts', () => ({ trackFirst: jest.fn() }));
jest.mock('../../lib/telemetry/growth', () => ({ ...jest.requireActual('../../lib/telemetry/growth'), trackNow: jest.fn() }));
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

import { BackHandler } from 'react-native';
import { act, create } from 'react-test-renderer';
import AsyncStorage from '@react-native-async-storage/async-storage';
import useAppStore from '../../store/useAppStore';
import Button from '../../components/Button';
import { trackNow } from '../../lib/telemetry/growth';
import { getRollupsForRange } from '../../lib/food/db';
import { localDayKey, localWeekStartMs } from '../../lib/dayKey';
import { THIN_DIARY_EAT_HINT } from '../../lib/checkinDerive';
import WeeklyCheckInScreen from '../WeeklyCheckInScreen';

const database = require('../../lib/database');

const NOTIF_PREFS_KEY = '@volyume_notification_prefs';
const SCAN_KEY = '@volyume_checkin_scan_offer_dismissed_u-test';
const SCAN_TITLE = 'Add a progress scan first?';
const nav = { navigate: jest.fn(), goBack: jest.fn() };

function flattenText(node) {
  if (node == null) return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(flattenText).join('');
  return flattenText(node.children);
}
const count = (text, needle) => text.split(needle).length - 1;
async function flush() {
  await act(async () => { for (let i = 0; i < 40; i++) await Promise.resolve(); });
}
function findPressable(tree, label) {
  return tree.root.findAll((n) => typeof n.props?.accessibilityLabel === 'string'
    && n.props.accessibilityLabel === label && typeof n.props.onPress === 'function');
}
const press = async (tree, label) => {
  const hit = findPressable(tree, label)[0];
  expect(hit).toBeTruthy();
  await act(async () => { hit.props.onPress(); });
  await flush();
};
const textOf = (tree) => flattenText(tree.toJSON());
const buttons = (tree) => tree.root.findAll((n) => n.type === Button);

function weightRows(days = 14) {
  return Array.from({ length: days }, (_, i) => ({ weightKg: 80, loggedAt: Date.now() - i * 86400000 }));
}
function weekRollups(n) {
  const start = localWeekStartMs(Date.now());
  return Array.from({ length: n }, (_, i) => ({ entry_date: localDayKey(start + i * 86400000), kcal_total: 2000, entries_count: 1 }));
}

let _tree = null;
async function mount({ sessions = { completed: 3, planned: 3 }, diaryDays = null } = {}) {
  useAppStore.mockImplementation((sel) => sel({
    user: { id: 'u-test' },
    userProfile: { sex: 'male' },
    bodyWeightUnits: 'kg',
    accessibility: {},
  }));
  database.getMorningWeightsLast14Days.mockResolvedValue(weightRows(14));
  database.getWeeklySessionStats.mockResolvedValue(sessions);
  database.getNutritionTargets.mockResolvedValue(diaryDays == null ? null : { targetKcal: 2400 });
  getRollupsForRange.mockResolvedValue(diaryDays == null ? [] : weekRollups(diaryDays));
  await AsyncStorage.setItem(NOTIF_PREFS_KEY, JSON.stringify({ checkinDay: new Date().getDay() }));
  let tree;
  await act(async () => { tree = create(<WeeklyCheckInScreen navigation={nav} />); });
  await flush();
  _tree = tree;
  return tree;
}

let hardwareBack = [];
beforeEach(async () => {
  jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate'] });
  await AsyncStorage.clear();
  hardwareBack = [];
  jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_event, fn) => {
    hardwareBack.push(fn);
    return { remove: () => { hardwareBack = hardwareBack.filter((f) => f !== fn); } };
  });
});
afterEach(async () => {
  if (_tree) {
    try { await act(async () => { jest.runOnlyPendingTimers(); }); } catch (_) { /* tolerate */ }
    try { await act(async () => { _tree.unmount(); }); } catch (_) { /* already unmounted */ }
    await act(async () => { for (let i = 0; i < 20; i++) await Promise.resolve(); });
    _tree = null;
  }
  jest.restoreAllMocks();
  jest.clearAllMocks();
  jest.useRealTimers();
});

// LOC-1002: load WeeklyCheckInScreen and the modules it requires lazily here, while
// Jest collects the file, not inside a test's budget. Measured cold in its own
// process, three times: 1.9 to 3.1 s in its first test, against the 5 s default. After every mock
// and fixture above, so the screen sees the same modules a test would
// (src/__tests__/mountGuards.js).
const { preloadModuleGraph } = require('../../__tests__/mountGuards');
preloadModuleGraph(require.resolve('../WeeklyCheckInScreen'));

describe('F-076: the header and the heading say it once', () => {
  test('"Weekly check-in" once, "Quick check-in" once', async () => {
    const text = textOf(await mount());
    expect(count(text, 'Weekly check-in')).toBe(1);
    expect(count(text, 'Quick check-in')).toBe(1);
  });
});

describe('F-074 and F-075: scales and summary rows', () => {
  test('the 1 to 5 rows are ScalePicker radio groups with the word apart from the number, spoken "Below normal, 2 of 5"', async () => {
    const tree = await mount();
    const groups = new Set(tree.root.findAll((n) => n.props?.accessibilityRole === 'radiogroup').map((n) => n.props.accessibilityLabel));
    expect(groups.has('Energy and motivation this week')).toBe(true);
    expect(groups.has('Overall muscle soreness this week')).toBe(true);
    expect(findPressable(tree, 'Below normal, 2 of 5').length).toBeGreaterThan(0);
    // No chip label is the word and its number pasted into one string.
    const strings = tree.root.findAll((n) => typeof n.props?.children === 'string').map((n) => n.props.children);
    expect(strings.some((s) => /\n/.test(s))).toBe(false);
    expect(strings).toContain('Below normal');
  });

  test('the eating question is a word choice with no number under it', async () => {
    const tree = await mount({ diaryDays: 2 });
    expect(findPressable(tree, "Didn't track").length).toBeGreaterThan(0);
    expect(textOf(tree)).not.toMatch(/Didn't track\d|Yes\d|No\d/);
  });

  test('the summary rows are label and value rows that wrap whole (no one-line cut)', async () => {
    const tree = await mount();
    const rows = tree.root.findAll((n) => typeof n.props?.accessibilityLabel === 'string' && /^(Training|Weight), /.test(n.props.accessibilityLabel) && n.props.accessible);
    expect(rows.length).toBeGreaterThanOrEqual(2);
    expect(tree.root.findAll((n) => n.props?.numberOfLines === 1)).toHaveLength(0);
  });
});

describe('F-077: one main action, its reason under it, a quiet text action beside the detail', () => {
  test('exactly one solid Button; it waits with its reason; "Add more detail" is a tertiary text action', async () => {
    const tree = await mount();
    const all = buttons(tree);
    const solid = all.filter((b) => (b.props.variant ?? 'primary') === 'primary');
    expect(solid).toHaveLength(1);
    expect(solid[0].props.title).toBe('See my first review');
    expect(solid[0].props.disabled).toBe(true);
    expect(solid[0].props.disabledReason).toBe('Rate your energy and soreness to continue.');
    const more = all.find((b) => b.props.title === 'Add more detail');
    expect(more.props.variant).toBe('tertiary');
    // The reason is printed once, by the button, and not as a hint under the second button.
    expect(count(textOf(tree), 'Rate your energy and soreness to continue.')).toBe(1);
  });

  test('once both answers are given the button is live and the reason is gone', async () => {
    const tree = await mount();
    await press(tree, 'Normal, 3 of 5');
    await press(tree, 'None, 1 of 5');
    const solid = buttons(tree).find((b) => b.props.title === 'See my first review');
    expect(solid.props.disabled).toBe(false);
    expect(textOf(tree)).not.toContain('Rate your energy and soreness to continue.');
  });
});

describe('F-078: one plain footnote naming its coverage', () => {
  test('sessions only: "Based on 3 of 3 planned sessions."', async () => {
    const text = textOf(await mount());
    expect(text).toContain('Based on 3 of 3 planned sessions.');
    expect(text).not.toMatch(/From your logged sessions|from your diary:/);
  });

  test('with a diary: both counts in one sentence, and the eating hint does not repeat the diary count', async () => {
    const text = textOf(await mount({ diaryDays: 2 }));
    expect(text).toContain('Based on 3 of 3 planned sessions and 2 of 7 days in your diary this week.');
    expect(text).toContain(THIN_DIARY_EAT_HINT);
    expect(text).not.toMatch(/of the last 7 days/);
  });
});

describe('F-080: the scan offer, the dots, the weight line and the Training sentence', () => {
  test('the scan offer is below the summary and the answers, not first on the page', async () => {
    const text = textOf(await mount());
    const offer = text.indexOf(SCAN_TITLE);
    expect(offer).toBeGreaterThan(-1);
    expect(offer).toBeGreaterThan(text.indexOf('Overall muscle soreness this week'));
    expect(offer).toBeGreaterThan(text.indexOf('Training'));
  });

  test('"Not now" is remembered for this check-in week and the offer is not shown again that week', async () => {
    const tree = await mount();
    await press(tree, 'Not now');
    expect(textOf(tree)).not.toContain(SCAN_TITLE);
    expect(await AsyncStorage.getItem(SCAN_KEY)).toBe(String(localWeekStartMs(Date.now())));
    await act(async () => { tree.unmount(); });
    expect(textOf(await mount())).not.toContain(SCAN_TITLE);
  });

  test('a "Not now" from an earlier week does not hide this week\'s offer', async () => {
    await AsyncStorage.setItem(SCAN_KEY, String(localWeekStartMs(Date.now()) - 7 * 86400000));
    expect(textOf(await mount())).toContain(SCAN_TITLE);
  });

  test('no unexplained grey dot on any summary row', async () => {
    const tree = await mount();
    expect(tree.root.findAll((n) => n.props?.name === 'ellipse' || n.props?.name === 'ellipse-outline')).toHaveLength(0);
  });

  test('Weight is one line with the trend once', async () => {
    const text = textOf(await mount());
    expect(count(text, 'trend')).toBe(1);
    expect(text).toMatch(/\d+ days? logged · trend 80/);
  });

  test('Training is a plain sentence from the same counts, not a guess phrase', async () => {
    const text = textOf(await mount());
    expect(text).toContain('You trained 3 of 3 planned sessions, on track with your plan.');
    expect(text).not.toMatch(/looks like|or last week/);
  });
});

describe('F-084: Back from the full form returns to the quick card', () => {
  const header = (tree) => findPressable(tree, 'Go back')[0];

  test('Add more detail, then Back: the quick card again, nothing left; Back again leaves', async () => {
    const tree = await mount();
    await press(tree, 'Add more detail');
    expect(textOf(tree)).toContain('How are you feeling?');
    await act(async () => { header(tree).props.onPress(); });
    expect(textOf(tree)).toContain('Quick check-in');
    expect(textOf(tree)).not.toContain('How are you feeling?');
    expect(nav.goBack).not.toHaveBeenCalled();
    await act(async () => { header(tree).props.onPress(); });
    expect(nav.goBack).toHaveBeenCalledTimes(1);
  });

  test('inside the full form Back goes to the step before, then to the quick card', async () => {
    const tree = await mount();
    await press(tree, 'Add more detail');
    await press(tree, 'Normal, 3 of 5');
    const next = () => buttons(tree).find((b) => b.props.title === 'Next');
    await act(async () => { next().props.onPress(); });
    expect(textOf(tree)).toContain("This week's data");
    await act(async () => { header(tree).props.onPress(); });
    expect(textOf(tree)).toContain('How are you feeling?');
    await act(async () => { header(tree).props.onPress(); });
    expect(textOf(tree)).toContain('Quick check-in');
    expect(nav.goBack).not.toHaveBeenCalled();
  });

  test('a full form that never had the quick card goes back out from its first step', async () => {
    const tree = await mount({ sessions: { completed: 0, planned: 0 } });
    expect(textOf(tree)).toContain('How are you feeling?');
    await act(async () => { header(tree).props.onPress(); });
    expect(nav.goBack).toHaveBeenCalledTimes(1);
  });

  test('the Android hardware Back does the same: handled inside the full form, not handled on the quick card', async () => {
    const tree = await mount();
    expect(hardwareBack).toHaveLength(1);
    await press(tree, 'Add more detail');
    let handled;
    await act(async () => { handled = hardwareBack[0](); });
    expect(handled).toBe(true);
    expect(textOf(tree)).toContain('Quick check-in');
    await act(async () => { handled = hardwareBack[0](); });
    expect(handled).toBe(false);
  });

  test('stepping back inside the form is not an abandon; leaving it unsubmitted still is', async () => {
    const tree = await mount();
    await press(tree, 'Add more detail');
    await act(async () => { header(tree).props.onPress(); });
    expect(trackNow).not.toHaveBeenCalledWith('checkin_abandoned', expect.anything());
    await act(async () => { tree.unmount(); });
    expect(trackNow).toHaveBeenCalledWith('checkin_abandoned', expect.objectContaining({ step_reached: 0 }));
  });
});
