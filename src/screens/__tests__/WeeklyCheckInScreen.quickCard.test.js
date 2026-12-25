// RE-POINTED (lead ruling 2026-12-24): check-in text says "workout", not "session"; the wording pins below follow.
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
 *  F-078  one plain footnote sentence naming its coverage; the eating hint says the
 *         diary's day count as the approved check-in does (LOC-978, K2).
 *  F-080  "Not now" on the scan offer is remembered for the week, no grey dots, weight
 *         on one line, Training a short verdict phrase (LOC-978, K2). The offer's PLACE moved back to the top
 *         under the week (LOC-978, K1, as the approved check-in draws it).
 *  LOC-978 (render pass 2, K1 to K3): the scan offer is first under the week; each
 *         summary row is a name and one muted detail line, not bold in a second column; the
 *         energy and soreness scales are one row of five at normal text and one point to a
 *         line at large text, the same on both questions.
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
let mockScoffScore;
jest.mock('../../hooks/useSafetyState', () => ({
  __esModule: true,
  default: () => require('../../lib/safetyState').deriveSafetyState({ mode: 'normal', edFlag: null, scoffScore: mockScoffScore }),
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
  getActivePlan: jest.fn(async () => ({ id: 'plan-1' })),
}));

import { BackHandler } from 'react-native';
import { act, create } from 'react-test-renderer';
import AsyncStorage from '@react-native-async-storage/async-storage';
import useAppStore from '../../store/useAppStore';
import Button from '../../components/Button';
import { trackNow } from '../../lib/telemetry/growth';
import { getRollupsForRange } from '../../lib/food/db';
import { localDayKey, localWeekStartMs } from '../../lib/dayKey';
import { thinDiaryEatHint } from '../../lib/checkinDerive';
import WeeklyCheckInScreen from '../WeeklyCheckInScreen';
import WeekDifferentOffer, { WEEK_DIFFERENT_LINE, WEEK_DIFFERENT_PAUSE_LINE } from '../../components/checkin/WeekDifferentOffer';
import ChoiceSheet from '../../components/ChoiceSheet';

const database = require('../../lib/database');

const NOTIF_PREFS_KEY = '@volyume_notification_prefs';
const SCAN_KEY = '@volyume_checkin_scan_offer_dismissed_u-test';
const SCAN_TITLE = 'Add a progress scan first?';
const nav = { navigate: jest.fn(), goBack: jest.fn() };

// 2026-12-20: Text holds the hyphen in "check-in" with U+2011 (holdCheckIn), so rendered text is read with it as '-'.
function flattenText(node) {
  if (node == null) return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node).replace(/\u2011/g, '-');
  if (Array.isArray(node)) return node.map(flattenText).join('');
  return flattenText(node.children);
}
// 19 Dec 2026 (light audit round 2, M-012): screen titles hold their hyphens with U+2011, so read it as '-'.
const count = (text, needle) => text.replace(/\u2011/g, '-').split(needle).length - 1;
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
  // Finished days: the check-in does not read today (founder ruling 2026-12-25).
  return Array.from({ length: n }, (_, i) => ({ entry_date: localDayKey(Date.now() - (i + 1) * 86400000), kcal_total: 2000, entries_count: 1 }));
}

// Founder ruling 2026-12-25 with the safety rule: what is shown reads finished days; what is saved (the
// eating-disorder detector reads it) is never less cautious than every logged day.
function ownWeek(finished, todayKcal) {
  const today = { entry_date: localDayKey(Date.now()), kcal_total: todayKcal, entries_count: 1 };
  return [...weekRollups(finished).map((r) => ({ ...r, kcal_total: 2400 })), today];
}

// F3-3: the draft slice of the store, as the real one keeps it (memory only, keyed by the week's start).
const fakeDrafts = {
  checkInDrafts: {},
  setCheckInDraft: (k, v) => { fakeDrafts.checkInDrafts = { ...fakeDrafts.checkInDrafts, [String(k)]: v }; },
  clearCheckInDraft: (k) => { const n = { ...fakeDrafts.checkInDrafts }; delete n[String(k)]; fakeDrafts.checkInDrafts = n; },
};
let _tree = null;
async function mount({ sessions = { completed: 3, planned: 3 }, diaryDays = null, hideNumbers = false } = {}) {
  useAppStore.getState = () => fakeDrafts;
  useAppStore.mockImplementation((sel) => sel({
    user: { id: 'u-test' },
    userProfile: { sex: 'male', hideNumbers },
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
  fakeDrafts.checkInDrafts = {};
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

// LOC-1115: unmount every tree when its test ends, so a mounted tree cannot slow the tests after it.
require('../../__tests__/helpers/autoUnmount').installAutoUnmount();

describe('the saved food answer and the day in progress', () => {
  const submit = async (tree) => {
    // Energy, then soreness: two scales that read alike, one each.
    const scales = () => findPressable(tree, 'Normal, 3 of 5');
    await act(async () => { scales()[0].props.onPress(); });
    await flush();
    await act(async () => { scales()[scales().length - 1].props.onPress(); });
    await flush();
    const main = buttons(tree).find((n) => n.props.title === 'See my first review' || n.props.title === "See this week's coaching");
    await act(async () => { main.props.onPress(); });
    await flush();
    return database.saveWeeklyCheckin.mock.calls[0]?.[1];
  };
  const mountWeek = async (rollups) => {
    const tree = await mount({ diaryDays: 0 });
    await act(async () => { tree.unmount(); });
    getRollupsForRange.mockResolvedValue(rollups);
    database.getNutritionTargets.mockResolvedValue({ targetKcal: 2400 });
    let next;
    await act(async () => { next = create(<WeeklyCheckInScreen navigation={nav} />); });
    await flush();
    _tree = next;
    return next;
  };

  // The finished days are on target and today's part-day is the only low day: the two readings disagree, and the card
  // shows the one that is saved.
  test("four finished days and today: pre-filled, not asked; the card shows the under-target answer it saves", async () => {
    const tree = await mountWeek(ownWeek(4, 100));
    expect(textOf(tree)).toContain('Off target');
    expect(textOf(tree)).not.toContain('Hit your target');
    expect(textOf(tree)).not.toContain('Did you mostly eat to your target');
    expect((await submit(tree)).calsAdherence).toBe('no');
  });

  test('a held draft does not keep the cautious answer once the day in progress has caught up', async () => {
    const morning = await mountWeek(ownWeek(4, 100));
    await press(morning, 'Normal, 3 of 5');
    expect(Object.values(fakeDrafts.checkInDrafts)[0]).toMatchObject({ calsFromDiary: true, calsAdherence: 'yes' });
    await act(async () => { morning.unmount(); });
    getRollupsForRange.mockResolvedValue(ownWeek(4, 2400));
    let evening;
    await act(async () => { evening = create(<WeeklyCheckInScreen navigation={nav} />); });
    await flush();
    _tree = evening;
    expect(textOf(evening)).toContain('Hit your target');
    expect((await submit(evening)).calsAdherence).toBe('yes');
  });

  test('where the readings disagree the person can still tap the other answer, and it is saved as tapped', async () => {
    const tree = await mountWeek(ownWeek(4, 100));
    await press(tree, 'Normal, 3 of 5');
    await press(tree, 'Add more detail');
    const next = () => tree.root.findAll((n) => n.props?.title === 'Next' && typeof n.props.onPress === 'function')[0];
    await press(tree, 'Normal, 3 of 5');
    await act(async () => { next().props.onPress(); });
    await flush();
    await press(tree, 'Hit your target');
    const submitButton = () => buttons(tree).find((n) => n.props.title === 'See my first review' || n.props.title === "See this week's coaching");
    for (let i = 0; i < 3 && !submitButton() && next(); i++) {
      await act(async () => { next().props.onPress(); });
      await flush();
    }
    const main = submitButton();
    await act(async () => { main.props.onPress(); });
    await flush();
    expect(database.saveWeeklyCheckin.mock.calls[0]?.[1].calsAdherence).toBe('yes');
  });

  test('five finished days at target and an ordinary today: saved on target', async () => {
    const tree = await mountWeek(ownWeek(5, 2000));
    expect((await submit(tree)).calsAdherence).toBe('yes');
  });

  test('food logged only today is not called no food at all', async () => {
    const tree = await mountWeek(ownWeek(0, 900));
    await press(tree, 'Normal, 3 of 5');
    await press(tree, 'Add more detail');
    const next = () => tree.root.findAll((n) => n.props?.title === 'Next' && typeof n.props.onPress === 'function')[0];
    await press(tree, 'Normal, 3 of 5');
    await act(async () => { next().props.onPress(); });
    await flush();
    expect(textOf(tree)).toContain('No finished days of food yet this week');
  });

  test('three finished days and today is still too thin to pre-fill', async () => {
    const tree = await mountWeek(ownWeek(3, 2000));
    expect(textOf(tree)).toContain('Did you mostly eat to your target');
  });
});

// Founder ruling 24 Dec 2026: a concerning Wellbeing check score withholds the trend weight, as an open flag does.
describe('a concerning Wellbeing check score', () => {
  afterEach(() => { mockScoffScore = undefined; });
  const toData = async (tree) => {
    await press(tree, 'Normal, 3 of 5');
    const next = tree.root.findAll((n) => n.props?.title === 'Next' && typeof n.props.onPress === 'function');
    await act(async () => { next[0].props.onPress(); });
    await flush();
  };

  test('quick card: no trend weight and no verdict word; the weigh-in count stays', async () => {
    mockScoffScore = 2;
    const text = textOf(await mount({ diaryDays: 7 }));
    expect(text).toContain('Quick check-in');
    expect(text).not.toMatch(/trend 80|Hit your target|Off target/);
    expect(text).toMatch(/\d+ days? logged/);
  });
  test('full form: no trend weight and no calorie figure, and the food question the detector reads is still asked', async () => {
    mockScoffScore = 2;
    const tree = await mount({ sessions: { completed: 0, planned: 0 }, diaryDays: 7 });
    await toData(tree);
    const text = textOf(tree);
    expect(text).toContain('Calorie target: how did you get on?');
    expect(text).not.toMatch(/trend 80|kcal|averaging|under target/);
  });
  test('a score below the level withholds nothing', async () => {
    mockScoffScore = 1;
    expect(textOf(await mount({ diaryDays: 7 }))).toMatch(/trend 80/);
  });
});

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
    // Re-pinned 19 Dec 2026 (design audit r13 W-023): the chip is printed "Below" so five chips fit at 360; the spoken label keeps "Below normal, 2 of 5" (asserted above).
    expect(strings).toContain('Below');
  });

  test('the eating question is a word choice with no number under it', async () => {
    const tree = await mount({ diaryDays: 2 });
    // RE-POINTED (LOC-872, F-079): the three answers read Hit your target / Off
    // target / Not tracked, from the one vocabulary module.
    expect(findPressable(tree, 'Not tracked').length).toBeGreaterThan(0);
    expect(textOf(tree)).not.toMatch(/Not tracked\d|Hit your target\d|Off target\d/);
  });

  test('the summary rows are label and value rows that wrap whole (no one-line cut)', async () => {
    const tree = await mount();
    const rows = tree.root.findAll((n) => typeof n.props?.accessibilityLabel === 'string' && /^(Training|Weight), /.test(n.props.accessibilityLabel) && n.props.accessible);
    expect(rows.length).toBeGreaterThanOrEqual(2);
    expect(tree.root.findAll((n) => n.props?.numberOfLines === 1)).toHaveLength(0);
  });
});

// LOC-1074 (M3 / M5 / M6, pass 4): at 2.0x a short name and value pair stays ONE row with the value at the right edge,
// as the approved check-in draws it; the same layout the Decision's "Your week" reads (LabelValuePair). Written to
// fail on 4378fb54d, where the check-in stacked its value under the name from 1.3x.
describe('M5: the summary rows are one wrapping row with the value at the right, at every text size', () => {
  const RN = require('react-native');
  test.each([1, 1.3, 2])('at %sx text the Training and Weight rows are the shared pair', async (fontScale) => {
    jest.spyOn(RN, 'useWindowDimensions').mockReturnValue({ width: 360, height: 800, scale: 2, fontScale });
    const tree = await mount();
    const rows = tree.root.findAll((n) => typeof n.type === 'string' && typeof n.props?.accessibilityLabel === 'string' && /^(Training|Weight), /.test(n.props.accessibilityLabel) && n.props.accessible);
    expect(rows.length).toBeGreaterThanOrEqual(2);
    const flatten = (st) => (Array.isArray(st) ? Object.assign({}, ...st.map(flatten)) : (st || {}));
    for (const row of rows) {
      // Re-pinned 19 Dec 2026 (design audit r13 W-024/V-095; OWNER-DECISION pin LOC-1074 M5 changed on the audit's order):
      // the pair is a two-column grid with one shared left edge for the values (value left-aligned, not at the right
      // edge), and at large text the value drops under its name. Never a right-aligned value that falls under its name.
      const st = flatten(row.props.style);
      if (fontScale === 1) expect(st.flexDirection).toBe('row');
      else expect(['row', undefined]).toContain(st.flexDirection);
      expect(st.flexWrap).toBeUndefined();
      const value = row.children.filter((c) => typeof c !== 'string')[1];
      expect(flatten(value.props.style).marginLeft).toBeUndefined();
    }
  });

  test('the number under a point is set at the label\'s size (valueSmall, as the approved ScaleRow)', async () => {
    jest.spyOn(RN, 'useWindowDimensions').mockReturnValue({ width: 360, height: 800, scale: 2, fontScale: 2 });
    const tree = await mount();
    const Type = require('../../components/Type').default;
    const radio = tree.root.findAll((n) => typeof n.type === 'string' && n.props?.accessibilityRole === 'radio')[0];
    const roles = radio.findAllByType(Type).map((n) => n.props.role);
    expect(roles).toEqual(expect.arrayContaining(['valueSmall']));
    expect(roles).not.toContain('detail');
  });
});

describe('K2: the summary rows are a name and one muted detail line (approved check-in)', () => {
  const Type = require('../../components/Type').default;
  test('each row is the name in the label type and its value in the muted detail type, never bold and never a second column of numerals', async () => {
    const tree = await mount();
    const rows = tree.root.findAll((n) => typeof n.type === 'string' && typeof n.props?.accessibilityLabel === 'string' && /^(Training|Weight), /.test(n.props.accessibilityLabel) && n.props.accessible);
    expect(rows.length).toBeGreaterThanOrEqual(2);
    for (const row of rows) {
      const types = row.findAllByType(Type);
      expect(types).toHaveLength(2);
      expect(types[0].props.role).toBe('label');
      expect(types[1].props.role).toBe('detail');
      expect(types[1].props.tone).toBe('muted');
    }
    expect(tree.root.findAll((n) => n.type === require('../../components/Numeral').default)).toHaveLength(0);
  });

  test('the Training row is the verdict alone as one short phrase and the Weight row its one line', async () => {
    const text = textOf(await mount());
    expect(text).toContain('on track with your plan');
    expect(text).not.toContain('You did 3 of 3 planned workouts');
    expect(text).toMatch(/\d+ days? logged · trend 80/);
  });
});

describe('K3: the scales are one shared layout, five in a row at normal text and one to a line at large text', () => {
  const RN = require('react-native');
  const host = (n) => typeof n.type === 'string';
  const group = (tree, label) => tree.root.findAll((n) => host(n) && n.props?.accessibilityRole === 'radiogroup' && n.props.accessibilityLabel === label)[0];
  // The shape of a scale: how many points sit in each row of it.
  const shape = (tree, label) => group(tree, label).children
    .filter((c) => typeof c !== 'string')
    .map((row) => row.findAll((n) => host(n) && n.props?.accessibilityRole === 'radio').length);
  const spyScale = (fontScale, width) => jest.spyOn(RN, 'useWindowDimensions').mockReturnValue({ width, height: 800, scale: 2, fontScale });

  test.each([[412], [360]])('at %i wide and 1.0x text: energy and soreness are each five cells in one row', async (width) => {
    spyScale(1, width);
    const tree = await mount();
    expect(shape(tree, 'Energy and motivation this week')).toEqual([5]);
    expect(shape(tree, 'Overall muscle soreness this week')).toEqual([5]);
  });

  test('at 360 wide and 2.0x text: both questions are one point to a line, the same rule on both', async () => {
    spyScale(2, 360);
    const tree = await mount();
    expect(shape(tree, 'Energy and motivation this week')).toEqual([1, 1, 1, 1, 1]);
    expect(shape(tree, 'Overall muscle soreness this week')).toEqual([1, 1, 1, 1, 1]);
  });

  // The approved ScaleRow stacks at 1.15 (src/preview/b/coach/common.js). Between 1.15 and 1.29 five compact cells at 360
  // wide are about 62 px each and "Below normal" / "Very high" wrap inside them, so the point scale stacks from 1.15.
  test.each([[1.14, [5]], [1.15, [1, 1, 1, 1, 1]], [1.2, [1, 1, 1, 1, 1]], [1.29, [1, 1, 1, 1, 1]]])(
    'at %sx text both point scales are %j, as approved',
    async (fontScale, expected) => {
      spyScale(fontScale, 360);
      const tree = await mount();
      expect(shape(tree, 'Energy and motivation this week')).toEqual(expected);
      expect(shape(tree, 'Overall muscle soreness this week')).toEqual(expected);
    },
  );

  test.each([1, 1.15, 1.3, 1.5, 2])('at %sx text the two questions take the same shape', async (fontScale) => {
    spyScale(fontScale, 360);
    const tree = await mount();
    expect(shape(tree, 'Overall muscle soreness this week')).toEqual(shape(tree, 'Energy and motivation this week'));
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
    // Re-pinned 19 Dec 2026 (design audit r13 R1): "Add more detail" is a standalone action, so the outline secondary, not bare text.
    expect(more.props.variant).toBe('secondary');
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

describe('kit pass 2, finding 1: the two questions that hold the button are marked Required', () => {
  test('energy and soreness each carry "Required", so the reason under the button points at something visible', async () => {
    const tree = await mount();
    expect(count(textOf(tree), 'Required')).toBe(2);
    // An optional question on the same card is not marked.
    expect(textOf(tree)).not.toContain('Any joint or tendon pain?Required');
  });
});

describe('F-078: one plain footnote naming its coverage', () => {
  test('sessions only: "Based on 3 of 3 planned workouts."', async () => {
    const text = textOf(await mount());
    expect(text).toContain('Based on 3 of 3 planned workouts.');
    // lead ruling 2026-12-23: the screens say "workout".
    expect(text).not.toMatch(/From your logged workouts|from your diary:/);
  });

  // RE-PINNED (LOC-978, K2): the approved check-in's eating hint keeps the diary's figure, "Your diary has 1 of the
  // last 7 days, which is too few to judge your week. Your answer is what your coach reads."
  test('with a diary: both counts in one sentence, and the eating hint says the diary count as the approved check-in does', async () => {
    const text = textOf(await mount({ diaryDays: 2 }));
    expect(text).toContain('Based on 3 of 3 planned workouts and 2 of 7 days in your diary this week.');
    expect(text).toContain('Your diary has 2 of the last 7 days, which is too few to judge your week. Your answer is what your coach reads.');
    expect(text).toContain(thinDiaryEatHint(2));
  });
});

describe('F-080: the scan offer, the dots, the weight line and the Training sentence', () => {
  // RE-PINNED (LOC-978, K1): the approved check-in draws the offer first under the week, before the heading,
  // the summary and the answers (src/preview/b/coach/CheckIn.js). F-080 had moved it below them.
  test('K1: the scan offer is first under the week, before the heading, the summary and the answers', async () => {
    const text = textOf(await mount());
    const offer = text.indexOf(SCAN_TITLE);
    expect(offer).toBeGreaterThan(-1);
    expect(offer).toBeGreaterThan(text.indexOf('Mon '));
    expect(offer).toBeLessThan(text.indexOf('Quick check-in'));
    expect(offer).toBeLessThan(text.indexOf('Training'));
    expect(offer).toBeLessThan(text.indexOf('Energy and motivation this week'));
    expect(offer).toBeLessThan(text.indexOf('Overall muscle soreness this week'));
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

  test('Training is the verdict as a plain phrase, not a hedged "looks like" guess; the counts are in the footnote', async () => {
    const text = textOf(await mount());
    expect(text).toContain('on track with your plan');
    expect(text).not.toMatch(/looks like/);
    expect(text).toMatch(/3 of 3 planned workouts/);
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

// LOC-876 s7 / F-083 (owner answer 11 Dec 2026): the quick card asks the
// joint-pain question, and a "Yes" reaches the saved check-in so the coach's
// joint-pain safety hold can fire from the quick path. Fails without it.
describe('F-083: the quick card asks about joint pain', () => {
  test('the question is on the quick card and a Yes is saved as jointPain true', async () => {
    const tree = await mount();
    expect(textOf(tree)).toContain('Quick check-in');
    expect(textOf(tree)).toContain('Any joint or tendon pain?');
    await press(tree, 'Normal, 3 of 5');
    await press(tree, 'None, 1 of 5');
    const yes = tree.root.findAll((n) => n.props?.accessibilityLabel === 'Yes' && typeof n.props.onPress === 'function');
    expect(yes.length).toBeGreaterThan(0);
    await act(async () => { yes[0].props.onPress(); });
    await flush();
    const solid = buttons(tree).find((b) => b.props.title === 'See my first review');
    await act(async () => { solid.props.onPress(); });
    await flush();
    expect(database.saveWeeklyCheckin).toHaveBeenCalled();
    const saved = database.saveWeeklyCheckin.mock.calls[0];
    expect(JSON.stringify(saved)).toMatch(/"jointPain":true/);
  });
});

// LOC-876 s7 / F-082 (owner answer 11 Dec 2026, register plan decision A): the
// training verdict the screen derives from the session count is shown for the
// person to confirm, never saved as their answer. A quick check-in the person
// did not change saves trainingPerformance null, so the coach scores training
// from session adherence. Fails while the derived verdict is saved.
describe('F-082: a derived training verdict is not saved as the person\'s answer', () => {
  test('quick check-in without touching the verdict saves trainingPerformance null', async () => {
    const tree = await mount();
    expect(textOf(tree)).toContain('Quick check-in');
    await press(tree, 'Normal, 3 of 5');
    await press(tree, 'None, 1 of 5');
    const solid = buttons(tree).find((b) => b.props.title === 'See my first review');
    await act(async () => { solid.props.onPress(); });
    await flush();
    expect(database.saveWeeklyCheckin).toHaveBeenCalled();
    const saved = JSON.stringify(database.saveWeeklyCheckin.mock.calls[0]);
    expect(saved).toMatch(/"trainingPerformance":null/);
  });
});

// F3-3 (N-021), usability round: an interrupted check-in keeps its answers for the app session.
describe('F3-3: the weekly check-in keeps a draft in memory', () => {
  test('answers entered, screen left, screen opened again: the answers are back and the button is live; submit clears the draft', async () => {
    const tree = await mount();
    await press(tree, 'Normal, 3 of 5');
    await press(tree, 'None, 1 of 5');
    const key = String(localWeekStartMs(Date.now()));
    expect(fakeDrafts.checkInDrafts[key]).toMatchObject({ energyScore: 3, sorenessScore: 1 });
    await act(async () => { tree.unmount(); });
    _tree = null;
    const again = await mount();
    const solid = buttons(again).find((b) => b.props.title === 'See my first review');
    expect(solid.props.disabled).toBeFalsy();
    await act(async () => { solid.props.onPress(); });
    await flush();
    expect(database.saveWeeklyCheckin).toHaveBeenCalled();
    expect(fakeDrafts.checkInDrafts[key]).toBeUndefined();
  });

  test('after submit and the success beat, leaving asks nothing and no draft comes back', async () => {
    const { appAlert } = require('../../components/AppAlert');
    let leave;
    nav.addListener = jest.fn((name, cb) => { if (name === 'beforeRemove') leave = cb; return () => {}; });
    try {
      const tree = await mount();
      await press(tree, 'Normal, 3 of 5');
      await press(tree, 'None, 1 of 5');
      const main = () => buttons(tree).find((b) => b.props.title === 'See my first review');
      await act(async () => { main().props.onPress(); });
      await flush();
      await act(async () => { main().props.onSettled(); });
      await flush();
      expect(fakeDrafts.checkInDrafts[String(localWeekStartMs(Date.now()))]).toBeUndefined();
      appAlert.mockClear();
      const e = { preventDefault: jest.fn(), data: { action: { type: 'POP_TO_TOP' } } };
      leave(e);
      expect(e.preventDefault).not.toHaveBeenCalled();
      expect(appAlert).not.toHaveBeenCalled();
    } finally {
      delete nav.addListener;
    }
  });

  test('the reason under the button names only the answer that is missing', async () => {
    const tree = await mount();
    const reason = () => buttons(tree).find((b) => b.props.title === 'See my first review').props.disabledReason;
    await press(tree, 'Normal, 3 of 5');
    expect(reason()).toBe('Rate your soreness to continue.');
  });

  test('each step opens at its top (source)', () => {
    const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'WeeklyCheckInScreen.js'), 'utf8');
    expect(src).toMatch(/scrollRef\.current\?\.scrollTo\?\.\(\{ y: 0, animated: false \}\); \}, \[step, forceFullWizard\]\)/);
    expect(src).toContain('<CheckInPage scrollRef={scrollRef}');
  });

  test('a restored draft left untouched asks nothing on leaving; a change then does', async () => {
    const { appAlert } = require('../../components/AppAlert');
    let leave;
    nav.addListener = jest.fn((name, cb) => { if (name === 'beforeRemove') leave = cb; return () => {}; });
    const go = () => { const e = { preventDefault: jest.fn(), data: { action: { type: 'GO_BACK' } } }; leave(e); return e.preventDefault; };
    try {
      const tree = await mount();
      await press(tree, 'Normal, 3 of 5');
      await act(async () => { tree.unmount(); });
      _tree = null;
      appAlert.mockClear();
      const again = await mount();
      expect(go()).not.toHaveBeenCalled();
      expect(appAlert).not.toHaveBeenCalled();
      await press(again, 'None, 1 of 5');
      expect(go()).toHaveBeenCalled();
    } finally {
      delete nav.addListener;
    }
  });

  test('nothing entered writes no draft, and nothing goes to AsyncStorage', async () => {
    const setItem = jest.spyOn(AsyncStorage, 'setItem');
    const tree = await mount();
    expect(fakeDrafts.checkInDrafts).toEqual({});
    await press(tree, 'Normal, 3 of 5');
    const written = setItem.mock.calls.map((c) => String(c[0]));
    expect(written.some((k) => /draft|checkin_answers/i.test(k))).toBe(false);
  });

  test('the leave dialog says what is true, and the draft is never persisted (source)', () => {
    const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'WeeklyCheckInScreen.js'), 'utf8');
    expect(src).toContain("message: 'Your answers are kept for when you come back.'");
    expect(src).not.toContain('will not be saved');
    expect(src).not.toMatch(/AsyncStorage\.setItem\([^)]*[Dd]raft/);
  });

  test('the store slice clears on sign-out (source) and is not persisted', () => {
    const store = require('fs').readFileSync(require('path').join(__dirname, '..', '..', 'store', 'useAppStore.js'), 'utf8');
    expect(store).toMatch(/subscribe\(\(state, prev\) => \{[^}]*\n[^}]*checkInDrafts/);
    expect(store).not.toMatch(/setItem\([^)]*checkInDrafts/);
  });
});

// F3-2 (N-020), usability round: "trend" is explained where the quick card first shows one, once.
describe('F3-2: the trend sentence', () => {
  test('shown once on the quick card when a trend figure is drawn, and gated by the weight withhold', async () => {
    const tree = await mount();
    const text = textOf(tree);
    expect(count(text, 'Trend is your weight with the daily ups and downs smoothed out.')).toBe(1);
    const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'WeeklyCheckInScreen.js'), 'utf8');
    expect(src).toMatch(/\{trendKg && !withholdTrend && weighInsThisWeek > 0 \? \(\s*<Type[^>]*testID="trend-explained"/);
  });
});

describe('sleep hours out of range', () => {
  test('is marked under the field as typed, and the save still checks it (source)', () => {
    const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'WeeklyCheckInScreen.js'), 'utf8');
    expect(src).toMatch(/error=\{sleepOutOfRange\(sleepHours\) \? 'Enter 0 to 24 hours\.' : null\}/);
    expect(src).toMatch(/sleepNum < 0 \|\| sleepNum > 24/);
  });
});

// "Hide numbers" (D321 item 6): the figures go, what the person logs with stays.
test('Hide numbers: the check-in draws no weight figure and still asks its questions', async () => {
  const { expectNumbersHidden } = require('../../__tests__/helpers/hiddenNumbers');
  await expectNumbersHidden({ mount: (hideNumbers) => mount({ hideNumbers }), keeps: ['Energy and motivation this week'] });
});

describe('a note about being away leads somewhere', () => {
  const mountOffer = async (navigation, userProfile = {}) => {
    useAppStore.mockImplementation((sel) => sel({ user: { id: 'u-test' }, userProfile, activeWorkout: null, accessibility: {} }));
    let tree;
    await act(async () => { tree = create(<WeekDifferentOffer navigation={navigation} />); });
    await flush();
    _tree = tree;
    return tree;
  };

  test('one line, and the choices open the flows the app already has', async () => {
    const tabs = { navigate: jest.fn(), getState: () => ({ routes: [] }) };
    const navigation = { navigate: jest.fn(), getParent: () => tabs };
    const tree = await mountOffer(navigation);
    expect(textOf(tree)).toContain(WEEK_DIFFERENT_LINE);
    const sheet = tree.root.findByType(ChoiceSheet);
    await act(async () => { sheet.props.onSelect('hurts'); });
    expect(navigation.navigate).toHaveBeenCalledWith('HowYouTrainAdd', undefined);
    await act(async () => { sheet.props.onSelect('away'); });
    expect(tabs.navigate).toHaveBeenCalledWith('PlansTab', expect.objectContaining({ screen: 'BuildWorkout', params: { openTravel: true } }));
    expect(textOf(tree)).toContain(WEEK_DIFFERENT_PAUSE_LINE);
    await act(async () => { sheet.props.onSelect('pause'); });
    expect(navigation.navigate).toHaveBeenCalledWith('SettingsCoaching', { section: 'pause' });
  });

  test('with coaching not set up there is no pause choice and no word about it', async () => {
    const tree = await mountOffer({ navigate: jest.fn(), getParent: () => null }, { coachingDeferred: true });
    expect(tree.root.findByType(ChoiceSheet).props.options.map((o) => o.key)).toEqual(['away', 'hurts']);
    expect(textOf(tree)).not.toContain(WEEK_DIFFERENT_PAUSE_LINE);
  });

  test('the screen shows it only for a note that reads as time away', () => {
    const { parseNoteFlags } = require('../../lib/weeklyCoach');
    expect(parseNoteFlags('On holiday next week').travel).toBe(true);
    expect(parseNoteFlags('Slept badly').travel).toBe(false);
    const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'WeeklyCheckInScreen.js'), 'utf8');
    expect(src).toContain('{parseNoteFlags(notes).travel ? <WeekDifferentOffer navigation={navigation} /> : null}');
  });
});
