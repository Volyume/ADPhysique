/**
 * Mounted coverage for the food level-up's Diary spine (register D230, wave
 * 1 lane 1A; docs/audit/food-levelup-2026-10-16/03-ASSESSMENT-AND-PLAN.md
 * rulings R1, R2, R4, R11, R14, R16 and R19, specification 4.1 and 4.2).
 *
 * What this suite pins, and why each pin is written to fail:
 *
 *  1. R1, THE SAME WORKSPACE ON EVERY DAY. An empty day renders the meal
 *     cards with their one-tap usual chips, and no EmptyDiary card ("Nothing
 *     logged for this day yet."). Against the pre-D230 screen an empty day
 *     showed EmptyDiary INSTEAD of the cards, so the chip assertions fail
 *     there: the first food of a day could never be one tap.
 *     RE-POINTED (D231, app layout rework batch 3): "Copy yesterday" is no
 *     longer a row on the screen; copying yesterday is the first row of Day
 *     tools -> Copy from another day (the copy tests below go through it).
 *  2. R16, HEADINGS. Every meal name is a header, and the Day tools, Meals
 *     and Copy from another day sheet titles are headers, reached the way a
 *     person reaches them (the day pager's tools button, then a row). Against
 *     the old screen no meal name and no sheet title carried the role.
 *  3. R2, ONE AMBER. On a populated Diary, the count of elements drawn in
 *     `primary` that are not a chart equals ONE: the scan button's glyph.
 *     The charts are excluded by what they are, not by colour: MacroRings
 *     (the calorie ring and the macro bars) and the water fill. Against the
 *     old screen the count was higher (the Trends glyph, the water glyph,
 *     the refresh spinner's tint), so the equality fails there. The one-time
 *     water hint caption is marked seen first: its shared "Got it" is outside
 *     this lane and is reported, not counted.
 *  4. R4/R16, 48 dp CHIPS. Every usual, "Yesterday's <meal>" and suggestion
 *     chip is the house Chip at a minimum height of 48 dp (touchTarget). The
 *     hand-rolled chips were about 26 dp.
 *  5. R14 at the screen: a water tap hands the database the DELTA (never a
 *     total computed from the render's `waterMl`), and the screen shows the
 *     value the database returns. Two taps inside one await window are two
 *     +250 deltas, so neither can be lost.
 *  6. R11/R19: Day tools carries "Meals". RE-POINTED (D231): "Nutrition
 *     targets" left Day tools; it is the calorie card's target, the same
 *     cross-tab door the no-targets state uses (batch 3 tests, in
 *     DiaryScreen.batch3Nutrition.test.js).
 *
 * Harness conventions (native mocks, whole-module DB mocks, focus-effect
 * shim) are taken from DiaryScreen.bankingAvailable.test.js and
 * DiaryScreen.dailyWorkspace.test.js in this directory.
 */
import '../../__tests__/helpers/lightAppearance';
import { create, act } from 'react-test-renderer';
import AsyncStorage from '@react-native-async-storage/async-storage';

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
  selectionAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
}));

jest.mock('@react-navigation/native', () => {
  const React = require('react');
  return {
    useNavigation: () => ({ navigate: jest.fn(), getParent: () => ({ addListener: () => () => {} }) }),
    useFocusEffect: (cb) => React.useEffect(cb, [cb]),
    useScrollToTop: () => {},
  };
});

jest.mock('react-native-gesture-handler/Swipeable', () => {
  const React = require('react');
  return { __esModule: true, default: props => React.createElement('Swipeable', props, props.children) };
});

jest.mock('@shopify/react-native-skia', () => ({
  Canvas: 'Canvas', Path: 'Path', Skia: { Path: { Make: () => ({ moveTo: () => {}, lineTo: () => {}, close: () => {} }) } },
  useFont: () => null, useImage: () => null,
}));

const mockToastShow = jest.fn();
jest.mock('../../components/Toast', () => ({
  useToast: () => ({ show: mockToastShow }),
  ToastProvider: ({ children }) => children,
}));

const mockAppAlert = jest.fn();
jest.mock('../../components/AppAlert', () => ({
  appAlert: (...a) => mockAppAlert(...a),
  AppAlertHost: () => null,
}));

const mockGetFoodEntriesForDay = jest.fn(() => Promise.resolve([]));
const mockGetSlotRecents = jest.fn(() => Promise.resolve([]));
const mockLogFoodEntry = jest.fn(() => Promise.resolve('entry-new'));
// D230 R10: the copy paths write through the ONE batched call; it returns the new ids in order.
const mockLogFoodEntries = jest.fn(async (userId, entries) => entries.map((_, i) => `copied-${i + 1}`));
const mockDeleteFoodEntries = jest.fn(() => Promise.resolve(2));
// The copy pre-screens its source rows with the write's own validator; a row of 6000 g stands in for a legacy row that can never be logged.
const mockIsLoggableFoodEntry = jest.fn((payload) => payload.quantityG <= 5000);
const mockAdjustWaterMl = jest.fn(() => Promise.resolve(0));
const mockGetWater = jest.fn(() => Promise.resolve(0));
const mockGetRecentLoggedDays = jest.fn(() => Promise.resolve([]));

jest.mock('../../lib/food/db', () => ({
  getFoodEntriesForDay: (...a) => mockGetFoodEntriesForDay(...a),
  getRecentLoggedDays: (...a) => mockGetRecentLoggedDays(...a),
  deleteFoodEntry: jest.fn(() => Promise.resolve(true)),
  restoreFoodEntry: jest.fn(() => Promise.resolve()),
  updateFoodEntry: jest.fn(() => Promise.resolve()),
  getRollupForDay: jest.fn(() => Promise.resolve(null)),
  applyCuratedMealToDiary: jest.fn(() => Promise.resolve()),
  setWater: jest.fn(() => Promise.resolve()),
  adjustWaterMl: (...a) => mockAdjustWaterMl(...a),
  getWater: (...a) => mockGetWater(...a),
  createSavedMeal: jest.fn(() => Promise.resolve()),
  confirmPlannedDay: jest.fn(() => Promise.resolve(0)),
  clearPlannedDay: jest.fn(() => Promise.resolve()),
  getSlotRecents: (...a) => mockGetSlotRecents(...a),
  logFoodEntry: (...a) => mockLogFoodEntry(...a),
  logFoodEntries: (...a) => mockLogFoodEntries(...a),
  deleteFoodEntries: (...a) => mockDeleteFoodEntries(...a),
  isLoggableFoodEntry: (...a) => mockIsLoggableFoodEntry(...a),
  upsertSlotRecent: jest.fn(() => Promise.resolve()),
}));

const OATS = {
  food_ref: 'global:oats', source: 'off', name: 'Porridge oats', brand: null,
  serving_g: null, serving_label: null,
  kcal_100g: 379, protein_100g: 13, carbs_100g: 60, fat_100g: 8, fibre_100g: 10,
};

jest.mock('../../lib/food/sources/localCache', () => ({
  resolveFoodRef: jest.fn(() => Promise.resolve(null)),
  resolveFoodRefs: jest.fn(async (userId, refs) => {
    const map = new Map();
    (refs ?? []).forEach((ref) => { if (ref === 'global:oats') map.set(ref, OATS); });
    return map;
  }),
}));

const mockGetNutritionTargets = jest.fn(() => Promise.resolve(null));
const mockGetOpenEdPatternFlag = jest.fn(() => Promise.resolve(false));
jest.mock('../../lib/database', () => ({
  getNutritionTargets: (...a) => mockGetNutritionTargets(...a),
  getOpenEdPatternFlag: (...a) => mockGetOpenEdPatternFlag(...a),
  getLatestBodyWeight: jest.fn(() => Promise.resolve(null)),
  getLatestBodyComposition: jest.fn(() => Promise.resolve(null)),
  getLatestCoachOutput: jest.fn(() => Promise.resolve(null)),
}));

import DiaryScreen from '../DiaryScreen';
import MacroRings from '../../components/food/MacroRings';
import Chip from '../../components/Chip';
import PressableCard from '../../components/PressableCard';
import useAppStore from '../../store/useAppStore';
import { isoDate, shiftDate } from '../../lib/food/diaryDates';
import { resolveTheme } from '../../styles/theme';

// Flag on (LOC-852): the redesign's one amber is the `marker` token; `primary` is the ink.
const colors = resolveTheme({ appearance: 'light' }).colors;
import { touchTarget } from '../../styles/layout';
import { setMealLabelOverrides } from '../../lib/food/mealSlots';

const TODAY = isoDate(new Date());
const YESTERDAY = shiftDate(TODAY, -1);

const targets = {
  id: 'nt1', userId: 'u1', bmr: 1700, tdee: 2600, targetKcal: 2600,
  proteinG: 180, carbsG: 300, fatG: 80, phase: 'maintain',
  floorApplied: false, warnings: [],
};

const entry = (over = {}) => ({
  id: 'e1', user_id: 'u1', entry_date: TODAY, meal_slot: 'meal_1',
  food_ref: 'global:oats', quantity_g: 60, kcal: 227, protein_g: 8,
  carbs_g: 36, fat_g: 5, fibre_g: 6, is_planned: 0, weight_state: 'as_weighed',
  ...over,
});

function dayWith({ today = [], yesterday = [] } = {}) {
  mockGetFoodEntriesForDay.mockImplementation((userId, date) => Promise.resolve(
    date === TODAY ? today : (date === YESTERDAY ? yesterday : []),
  ));
}

const mockParentNavigate = jest.fn();
function makeNav() {
  return {
    navigate: jest.fn(),
    setParams: jest.fn(),
    getParent: () => ({ navigate: mockParentNavigate, addListener: () => () => {} }),
  };
}

async function flush() {
  await act(async () => {
    for (let i = 0; i < 15; i++) await Promise.resolve();
    await new Promise(r => setImmediate(r));
    for (let i = 0; i < 15; i++) await Promise.resolve();
  });
}

async function mountDiary(nav = makeNav()) {
  let tree;
  await act(async () => {
    tree = create(<DiaryScreen navigation={nav} route={{ params: {} }} />);
  });
  await flush();
  return tree;
}

// D231: "Copy yesterday" is the first row of Day tools -> Copy from another
// day. Opens the tools, opens the picker (which lists `days`, newest first)
// and taps "Yesterday"; no confirm sits between the tap and the copy.
async function copyYesterdayViaPicker(tree, days) {
  mockGetRecentLoggedDays.mockResolvedValue(days);
  await act(async () => { dayToolsPress(tree)[0].props.onLongPress(); });
  await act(async () => { await byLabelStart(tree, 'Copy from another day. ')[0].props.onPress(); });
  await flush();
  await act(async () => { await byLabelStart(tree, 'Yesterday. ')[0].props.onPress(); });
  await flush();
}

// The shallowest node with this label that is pressable.
const byLabel = (tree, label) => tree.root.findAll(
  (n) => n.props?.accessibilityLabel === label && typeof n.props?.onPress === 'function',
  { deep: false },
);
// LOC-1198 (R138): the Day tools row is gone from the Diary; the same sheet opens from a hold on the date.
const dayToolsPress = (tree) => tree.root.findAll(
  (n) => typeof n.props?.accessibilityLabel === 'string' && n.props.accessibilityLabel.endsWith('Jump to a date')
    && typeof n.props?.onLongPress === 'function',
  { deep: false },
);
const byLabelStart = (tree, start) => tree.root.findAll(
  (n) => typeof n.props?.accessibilityLabel === 'string'
    && n.props.accessibilityLabel.startsWith(start)
    && typeof n.props?.onPress === 'function',
  { deep: false },
);

function collectText(node, out = []) {
  if (node == null) return out;
  if (typeof node === 'string') { out.push(node); return out; }
  if (Array.isArray(node)) { node.forEach((n) => collectText(n, out)); return out; }
  (node.children ?? []).forEach((c) => collectText(c, out));
  return out;
}
const textOf = (tree) => collectText(tree.toJSON()).join('\n');

// The visible text of every HOST node carrying accessibilityRole="header".
function instanceText(inst) {
  if (typeof inst === 'string') return inst;
  return (inst.children ?? []).map(instanceText).join('');
}
const headers = (tree) => tree.root.findAll(
  (n) => typeof n.type === 'string' && n.props?.accessibilityRole === 'header',
).map(instanceText);

// Deep style flatten (the RN test mock's own flatten is one level only).
function flattenStyle(style) {
  if (!style) return {};
  if (Array.isArray(style)) return Object.assign({}, ...style.map(flattenStyle));
  return typeof style === 'object' ? style : {};
}

const COLOUR_KEYS = [
  'color', 'backgroundColor', 'borderColor', 'borderTopColor', 'borderBottomColor',
  'borderLeftColor', 'borderRightColor', 'tintColor', 'shadowColor',
];

// Every HOST element drawn in `primary` (flag on: the amber marker), skipping the charts:
// the calorie ring and macro bars (MacroRings), the water fill, and the redesigned
// NutritionSummary's progress fills (a bar fill: height 100% inside its track, width a %).
const isBarFill = (style) => style.height === '100%' && typeof style.width === 'string' && style.width.endsWith('%');
function primaryMarks(root, primary) {
  const hits = [];
  const walk = (node) => {
    if (!node || typeof node === 'string') return;
    if (node.type === MacroRings) return; // chart: the calorie ring and the macro bars
    if (node.props?.testID === 'water-fill') return; // chart: the water fill
    if (typeof node.type === 'string') {
      const style = flattenStyle(node.props.style);
      if (isBarFill(style)) return; // chart: a progress fill
      COLOUR_KEYS.forEach((k) => {
        if (style[k] === primary) hits.push(`${node.type}.style.${k}${node.props.name ? ` (${node.props.name})` : ''}`);
      });
      ['color', 'tintColor'].forEach((k) => {
        if (node.props[k] === primary) hits.push(`${node.type}.${k}${node.props.name ? ` (${node.props.name})` : ''}`);
      });
      if (Array.isArray(node.props.colors) && node.props.colors.includes(primary)) hits.push(`${node.type}.colors`);
    }
    (node.children ?? []).forEach(walk);
  };
  walk(root);
  return hits;
}

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
  setMealLabelOverrides({});
  mockGetFoodEntriesForDay.mockImplementation(() => Promise.resolve([]));
  mockGetSlotRecents.mockImplementation(() => Promise.resolve([]));
  mockGetNutritionTargets.mockResolvedValue(targets);
  mockGetOpenEdPatternFlag.mockResolvedValue(false);
  mockAdjustWaterMl.mockImplementation(() => Promise.resolve(0));
  mockGetWater.mockImplementation(() => Promise.resolve(0));
  mockGetRecentLoggedDays.mockImplementation(() => Promise.resolve([]));
  useAppStore.setState({
    user: { id: 'u1', email: 't@e.com', isLocal: false },
    session: { user: { id: 'u1' } },
    tier: 'pro',
    firstRunComplete: true,
    userProfile: { firstName: 'Test', goal: 'lean_gain', trainingFocus: 'hypertrophy', units: 'metric', sex: 'female' },
  });
});

// LOC-1002: load DiaryScreen and the modules it requires lazily here, while Jest
// collects the file, not inside the first test's budget. The first mount took 4.1 s cold against the 5 s default.
// After every mock and fixture above, so the screen sees the same modules a
// test would (src/__tests__/mountGuards.js).
const { preloadModuleGraph } = require('../../__tests__/mountGuards');
preloadModuleGraph(require.resolve('../DiaryScreen'));

describe('D230 R1: the workspace is the same on every day', () => {
  const withOatsUsual = () => mockGetSlotRecents.mockImplementation((userId, slotKey) => Promise.resolve(
    slotKey === 'meal_1' ? [{ food_ref: 'global:oats', last_quantity_g: 60, log_count: 9 }] : [],
  ));

  test('an empty day renders the meal cards with their usual chips, and no EmptyDiary card', async () => {
    dayWith({ today: [] });
    withOatsUsual();
    const tree = await mountDiary();
    const text = textOf(tree);
    // The retired card's line and its replacement-of-the-cards are gone.
    expect(text).not.toContain('Nothing logged for this day yet.');
    // The cards are there, each with its own Add food.
    ['Meal 1', 'Meal 2', 'Meal 3', 'Meal 4'].forEach((meal) => {
      expect(byLabel(tree, `Add food to ${meal}`)).toHaveLength(1);
    });
    // The first food of the day is one tap: the usual chip, portion stated.
    // Flag on: the drawn figure and its unit are joined by a no-break space (U+00A0); the
    // spoken label just below keeps the words.
    expect(text).toContain('Porridge oats · 60\u00a0g');
    const chip = byLabel(tree, 'Log Porridge oats, 60 grams');
    expect(chip).toHaveLength(1);
    await act(async () => { await chip[0].props.onPress(); });
    expect(mockLogFoodEntry).toHaveBeenCalledTimes(1);
    expect(mockLogFoodEntry.mock.calls[0][1]).toEqual(expect.objectContaining({
      entryDate: TODAY, mealSlot: 'meal_1', quantityG: 60,
    }));
  });

  // RE-POINTED (D231, batch 3): the "Copy yesterday" row left the screen.
  // Nothing on any day offers it; the Meal builder door stays; copying
  // yesterday is Day tools -> Copy from another day, yesterday first.
  test('no "Copy yesterday" tools row on any day; the picker still lists yesterday first', async () => {
    // Empty day, yesterday has food: no row, the meal builder is still a door.
    const yEntries = [entry({ id: 'y1', entry_date: YESTERDAY }), entry({ id: 'y2', entry_date: YESTERDAY, meal_slot: 'meal_2' })];
    dayWith({ today: [], yesterday: yEntries });
    const withYesterday = await mountDiary();
    expect(byLabel(withYesterday, "Copy yesterday's entries")).toHaveLength(0);
    // RE-POINTED (LOC-1024, F-279; owner answer p10, 11 Dec 2026): still no ROW in the tools list, but the empty
    // day now carries the one named text action above the meals (pinned in DiaryScreen.batch3Nutrition.test.js).
    expect(byLabel(withYesterday, 'Copy everything you ate yesterday into this day')).toHaveLength(1);
    expect(byLabel(withYesterday, 'Open meal builder for this day or week')).toHaveLength(1);

    // Copy from another day lists yesterday FIRST, and a tap copies it with
    // no confirm in between (the toast's Undo is the way back).
    await copyYesterdayViaPicker(withYesterday, [
      { entry_date: YESTERDAY, count: 2, kcal: 454 },
      { entry_date: shiftDate(TODAY, -3), count: 4, kcal: 1900 },
    ]);
    expect(mockAppAlert).not.toHaveBeenCalled();
    // The whole day is ONE batched write of both rows, each dated to the day
    // in view; the toast that follows carries an Undo removing both new rows.
    expect(mockLogFoodEntry).not.toHaveBeenCalled();
    expect(mockLogFoodEntries).toHaveBeenCalledTimes(1);
    const [, copied] = mockLogFoodEntries.mock.calls[0];
    expect(copied).toHaveLength(2);
    copied.forEach((payload) => expect(payload.entryDate).toBe(TODAY));
    // Re-pinned 2026-12-20: usability round one (F2-1): the toast counts foods.
    const [message, options] = mockToastShow.mock.calls.at(-1);
    expect(message).toBe('Copied 2 foods.');
    expect(options.variant).toBe('undo');
    await act(async () => { await options.action.onPress(); });
    expect(mockDeleteFoodEntries).toHaveBeenCalledWith('u1', ['copied-1', 'copied-2']);

    // A started day never offered the whole-day row either; the meal builder stays.
    dayWith({ today: [entry({ id: 't1', meal_slot: 'meal_3' })], yesterday: [entry({ id: 'y1', entry_date: YESTERDAY })] });
    const started = await mountDiary();
    expect(byLabel(started, "Copy yesterday's entries")).toHaveLength(0);
    expect(byLabel(started, 'Open meal builder for this day or week')).toHaveLength(1);
  });

  // Lead ruling (D33): the whole-day copy leaves out a source row that can
  // never be logged and says so; it never blocks the day on one rogue row.
  test('copying yesterday with one unloggable row: "Copied 1 food. 1 could not be copied." and Undo removes only the written row', async () => {
    dayWith({ today: [], yesterday: [
      entry({ id: 'y1', entry_date: YESTERDAY }),
      entry({ id: 'y2', entry_date: YESTERDAY, meal_slot: 'meal_2', food_ref: 'global:legacy', quantity_g: 6000 }),
    ] });
    mockLogFoodEntries.mockResolvedValueOnce(['copied-1']);
    const tree = await mountDiary();
    await copyYesterdayViaPicker(tree, [{ entry_date: YESTERDAY, count: 2, kcal: 454 }]);
    const [, written] = mockLogFoodEntries.mock.calls.at(-1);
    expect(written).toHaveLength(1);
    expect(written[0].foodRef).toBe('global:oats');
    const [message, options] = mockToastShow.mock.calls.at(-1);
    expect(message).toBe('Copied 1 food. 1 could not be copied.');
    expect(options.variant).toBe('undo');
    await act(async () => { await options.action.onPress(); });
    expect(mockDeleteFoodEntries).toHaveBeenLastCalledWith('u1', ['copied-1']);
  });

  test('copying yesterday with several copied and two unloggable: "Copied 3 foods. 2 could not be copied."', async () => {
    dayWith({ today: [], yesterday: [
      entry({ id: 'y1', entry_date: YESTERDAY }),
      entry({ id: 'y2', entry_date: YESTERDAY, quantity_g: 6000 }),
      entry({ id: 'y3', entry_date: YESTERDAY, meal_slot: 'meal_2' }),
      entry({ id: 'y4', entry_date: YESTERDAY, meal_slot: 'meal_3', quantity_g: 6000 }),
      entry({ id: 'y5', entry_date: YESTERDAY, meal_slot: 'meal_4' }),
    ] });
    mockLogFoodEntries.mockResolvedValueOnce(['c1', 'c2', 'c3']);
    const tree = await mountDiary();
    await copyYesterdayViaPicker(tree, [{ entry_date: YESTERDAY, count: 5, kcal: 1100 }]);
    expect(mockToastShow.mock.calls.at(-1)[0]).toBe('Copied 3 foods. 2 could not be copied.');
  });

  test('copying yesterday when every row is unloggable: "That day could not be copied." as an error, no Undo, no "try again", nothing written', async () => {
    dayWith({ today: [], yesterday: [
      entry({ id: 'y1', entry_date: YESTERDAY, quantity_g: 6000 }),
      entry({ id: 'y2', entry_date: YESTERDAY, meal_slot: 'meal_2', quantity_g: 6000 }),
    ] });
    const tree = await mountDiary();
    await copyYesterdayViaPicker(tree, [{ entry_date: YESTERDAY, count: 2, kcal: 454 }]);
    expect(mockLogFoodEntries).not.toHaveBeenCalled();
    const [message, options] = mockToastShow.mock.calls.at(-1);
    expect(message).toBe('That day could not be copied.');
    expect(message).not.toMatch(/try again/i);
    expect(options).toEqual({ variant: 'error' });
  });

  test('an open ED flag removes the higher-calorie door and nothing else (the gate is unchanged)', async () => {
    dayWith({ today: [], yesterday: [entry({ id: 'y1', entry_date: YESTERDAY })] });
    mockGetOpenEdPatternFlag.mockResolvedValue(true);
    const tree = await mountDiary();
    expect(byLabel(tree, 'Plan training days or a higher-calorie day')).toHaveLength(0);
    expect(byLabel(tree, 'Open meal builder for this day or week')).toHaveLength(1);
    expect(byLabel(tree, 'Add food to Meal 1')).toHaveLength(1);
    expect(byLabel(tree, 'Scan barcode')).toHaveLength(1);
  });
});

describe('D230 R16: headings', () => {
  test('every meal name is a header', async () => {
    dayWith({ today: [entry({ id: 't1', meal_slot: 'meal_2' })] });
    const tree = await mountDiary();
    const h = headers(tree);
    ['Meal 1', 'Meal 2', 'Meal 3', 'Meal 4'].forEach((meal) => expect(h).toContain(meal));
  });

  test('the Day tools, Meals and Copy from another day sheet titles are headers', async () => {
    const nav = makeNav();
    const tree = await mountDiary(nav);
    expect(headers(tree)).not.toContain('Day tools');

    await act(async () => { dayToolsPress(tree)[0].props.onLongPress(); });
    expect(headers(tree)).toContain('Day tools');

    // Meals (R11) opens its own sheet, titled as a header.
    await act(async () => { byLabelStart(tree, 'Meals. ')[0].props.onPress(); });
    await flush();
    expect(headers(tree)).toContain('Meals');
    expect(headers(tree)).toContain('Meal names');

    // Copy from another day, via Day tools again.
    await act(async () => { dayToolsPress(tree)[0].props.onLongPress(); });
    await act(async () => { await byLabelStart(tree, 'Copy from another day. ')[0].props.onPress(); });
    await flush();
    expect(headers(tree)).toContain('Copy from another day');
  });
});

describe('D230 R11 and R19: Day tools rows', () => {
  // RE-POINTED (D231, batch 3): "Nutrition targets" left Day tools. The same
  // cross-tab door is the calorie card's target (DiaryScreen.batch3Nutrition
  // .test.js), so the sheet no longer offers it.
  test('"Nutrition targets" is no longer a Day tools row', async () => {
    const nav = makeNav();
    const tree = await mountDiary(nav);
    await act(async () => { dayToolsPress(tree)[0].props.onLongPress(); });
    expect(byLabelStart(tree, 'Nutrition targets. ')).toHaveLength(0);
    expect(byLabelStart(tree, 'Trends. ')).toHaveLength(0);
    expect(byLabelStart(tree, 'Meals. ')).toHaveLength(1);
    expect(byLabelStart(tree, 'Copy from another day. ')).toHaveLength(1);
  });

  test('"Add meal" reads "Add another meal"', async () => {
    const tree = await mountDiary();
    expect(textOf(tree)).toContain('Add another meal');
    expect(textOf(tree)).not.toMatch(/^Add meal$/m);
  });
});

describe('D230 R2: one amber on a populated Diary, the scan button', () => {
  test('the count of non-chart elements drawn in primary is one, the scan glyph', async () => {
    // The water hint caption is marked seen: its shared "Got it"
    // (HintCaption.js) is outside this lane.
    await AsyncStorage.setItem('@volyume_seen_diary_water_hint', 'true');
    dayWith({ today: [entry({ id: 't1', meal_slot: 'meal_1' }), entry({ id: 't2', meal_slot: 'meal_2' })] });
    mockGetWater.mockResolvedValue(1500);
    mockGetSlotRecents.mockImplementation(() => Promise.resolve([
      { food_ref: 'global:oats', last_quantity_g: 60, log_count: 3 },
    ]));
    const tree = await mountDiary();
    // Populated: entries, the doors (banking available), water, and the
    // usual chips on the meals still empty.
    expect(byLabel(tree, 'Plan training days or a higher-calorie day')).toHaveLength(1);
    expect(byLabel(tree, 'Log Porridge oats, 60 grams').length).toBeGreaterThan(0);
    expect(textOf(tree)).toContain('1.5 of 3.0 litres');

    // Flag on the amber is the `marker` token and `primary` is the ink, so "one amber" is
    // counted in the marker. Charts (rings, macro and water fills) are skipped as before.
    // The Scan door is now the outlined button (ink glyph); the one amber glyph is the
    // charcoal Log food button's add mark, drawn with words beside it.
    expect(colors.marker).toBe('#F5A623');
    const marks = primaryMarks(tree.root, colors.marker);
    expect(marks).toEqual(['Ionicons.color (add)']);
    // The scan glyph is not amber (it is drawn in the ink).
    expect(primaryMarks(tree.root, colors.primary)).toContain('Ionicons.color (barcode-outline)');
  });
});

describe('D230 R4 and R16: the chips are the house Chip at 48 dp', () => {
  // The suggestion chip (peri-workout slots only) is pinned at the
  // component in MealSection.houseParts.test.js.
  test('the usual and "Yesterday\'s <meal>" chips reach a 48 dp minimum height', async () => {
    dayWith({ today: [], yesterday: [entry({ id: 'y1', entry_date: YESTERDAY, meal_slot: 'meal_2' })] });
    mockGetSlotRecents.mockImplementation((userId, slotKey) => Promise.resolve(
      slotKey === 'meal_1' ? [{ food_ref: 'global:oats', last_quantity_g: 60, log_count: 9 }] : [],
    ));
    const tree = await mountDiary();
    const chips = tree.root.findAllByType(Chip);
    // Oats on Meal 1, "Yesterday's Meal 2" on Meal 2.
    expect(chips.length).toBeGreaterThanOrEqual(2);
    expect(chips.map((c) => c.props.label)).toEqual(expect.arrayContaining(['Porridge oats · 60 g', "Yesterday's Meal 2"]));
    chips.forEach((c) => {
      const pressable = c.findByType(PressableCard);
      expect(flattenStyle(pressable.props.style).minHeight).toBeGreaterThanOrEqual(touchTarget.minimum);
      expect(c.props.accessibilityRole).toBe('button');
    });
    expect(touchTarget.minimum).toBe(48);
  });
});

describe('D230 R14 at the screen: water moves by a delta and shows what the database returns', () => {
  const ADD = 'Add 250 millilitres of water. Hold to add 500.';
  const REMOVE = 'Remove 250 millilitres of water. Hold to remove 500.';

  test('a tap hands adjustWaterMl +250 and the row shows the returned total', async () => {
    mockGetWater.mockResolvedValue(1250);
    mockAdjustWaterMl.mockResolvedValueOnce(1500);
    const tree = await mountDiary();
    expect(textOf(tree)).toContain('1.3 of 3.0 litres');
    await act(async () => { await byLabel(tree, ADD)[0].props.onPress(); });
    await flush();
    expect(mockAdjustWaterMl).toHaveBeenCalledWith('u1', TODAY, 250);
    expect(textOf(tree)).toContain('1.5 of 3.0 litres');
  });

  test('two taps inside one await window are two +250 deltas, never one base written twice', async () => {
    mockGetWater.mockResolvedValue(1000);
    let resolveFirst;
    mockAdjustWaterMl
      .mockImplementationOnce(() => new Promise((r) => { resolveFirst = r; }))
      .mockImplementationOnce(() => Promise.resolve(1500));
    const tree = await mountDiary();
    const add = byLabel(tree, ADD)[0];
    // Both taps land while the first write is still in flight, so both read
    // the same render's 1000 ml: the deltas are what reach the database.
    await act(async () => { add.props.onPress(); add.props.onPress(); });
    expect(mockAdjustWaterMl.mock.calls.map((c) => c[2])).toEqual([250, 250]);
    expect(textOf(tree)).toContain('1.5 of 3.0 litres');
    // The older write settling last never paints its older total over it.
    await act(async () => { resolveFirst(1250); });
    await flush();
    expect(textOf(tree)).toContain('1.5 of 3.0 litres');
  });

  test('a hold moves 500 each way, and the value opens the target picker', async () => {
    mockGetWater.mockResolvedValue(1000);
    mockAdjustWaterMl.mockResolvedValueOnce(1500).mockResolvedValueOnce(1000);
    const tree = await mountDiary();
    await act(async () => { await byLabel(tree, ADD)[0].props.onLongPress(); });
    await act(async () => { await byLabel(tree, REMOVE)[0].props.onLongPress(); });
    expect(mockAdjustWaterMl.mock.calls.map((c) => c[2])).toEqual([500, -500]);
    await act(async () => { byLabelStart(tree, 'Water 1.0 of 3.0 litres. Change your daily target.')[0].props.onPress(); });
    const sheet = tree.root.findAll((n) => n.props.title === 'Daily water target' && typeof n.props.onSelect === 'function')[0];
    expect(sheet.props.visible).toBe(true);
    expect(sheet.props.selectedKey).toBe('3000');
  });

  test('a failed write says so in a full sentence and keeps the day as it was', async () => {
    mockGetWater.mockResolvedValue(1000);
    mockAdjustWaterMl.mockRejectedValueOnce(new Error('disk full'));
    const tree = await mountDiary();
    await act(async () => { await byLabel(tree, ADD)[0].props.onPress(); });
    await flush();
    expect(mockToastShow).toHaveBeenCalledWith('That water was not saved. Try again in a moment.', { variant: 'error' });
    expect(textOf(tree)).toContain('1.0 of 3.0 litres');
  });
});
