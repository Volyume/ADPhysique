/**
 * Mounted coverage for D138 (the diary as a daily workspace), items 1-6.
 *
 * What this suite pins, and why each pin is written to fail:
 *
 *  1. ONE-TAP USUAL. The chip states the portion it will write, and tapping
 *     it runs the diary's real log path (logFoodEntry with the remembered
 *     grams and macros scaled for them, then upsertSlotRecent) and offers an
 *     Undo that deletes exactly that entry. A one-tap write that logged a
 *     different amount from the one on its own label, or that could not be
 *     reversed, would be the diary silently editing a user's intake.
 *  2. PER-MEAL COPY. An empty meal whose slot had food yesterday copies ONLY
 *     that slot's rows, and only real intake (a planned, unconfirmed row was
 *     never eaten and must not become today's actual). Undo removes every
 *     copied row, not just the first.
 *  3. DAY TOOLS. Meal builder / Higher-calorie day / Trends. RE-ANCHORED
 *     2026-09-22/23 (founder order): no longer a chip row -- Meal builder
 *     and Higher-calorie day are FeatureRow doors under the log, Trends is
 *     a header action -- with the banking row still behind the untouched
 *     bankingAvailable ED gate (DiaryScreen.bankingAvailable.test.js owns
 *     that gate's exhaustive on/off cases; this file adds one toggle case
 *     of its own alongside the mounted "present" coverage below).
 *  4. NO TARGETS. A user with no nutrition targets is given the way out.
 *  5. LOAD COST. Yesterday is read only when this day can actually use it.
 *  6. BATCHED RESOLUTION. The day's entries and the usual chips each resolve
 *     their food refs in ONE call, not one call per row.
 *
 * Harness conventions (native mocks, whole-module DB mocks, focus-effect
 * shim) are taken from DiaryScreen.bankingAvailable.test.js in this
 * directory; see its header for why a mount test needs them.
 *
 * RE-POINTED (D230 R1, food level-up 2026-10-16): the workspace is the same
 * on every day. EmptyDiary is retired, so the usual chips and the
 * "Yesterday's <meal>" chip render on an EMPTY day too: the chip cases below
 * now seed an empty day (they used to seed one entry in another meal only
 * because an empty day hid the cards). Every expectation is unchanged.
 *
 * RE-POINTED (D230 R9/R10, food level-up lane 3A): the per-meal copy now
 * writes through ONE batched logFoodEntries call (it was one logFoodEntry
 * per row), and its Undo removes every copied row through ONE batched
 * deleteFoodEntries call. The truths are unchanged: only that meal, only
 * real intake, every copied row removed by Undo. The "To today" cases at the
 * end of the per-meal block are new: the action is no longer silent.
 *
 * NOTE: `resolveFoodRefs` is landing in src/lib/food/sources/localCache.js on
 * a concurrent lane. It is mocked here with the single-ref semantics
 * (ref -> food row, missing refs absent from the Map), which is the contract
 * DiaryScreen consumes.
 */
// These suites are about the diary grouped by meal, so they run with its switch on (founder ruling 26 Dec 2026: flat diary by default, grouping optional).
let mockGrouped = true; // null: the real stored choice
jest.mock('../../lib/food/diaryGrouping', () => {
  const actual = jest.requireActual('../../lib/food/diaryGrouping');
  return { ...actual, isDiaryGrouped: () => mockGrouped ?? actual.isDiaryGrouped() };
});
import { create, act } from 'react-test-renderer';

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

const mockGetFoodEntriesForDay = jest.fn(() => Promise.resolve([]));
const mockGetSlotRecents = jest.fn(() => Promise.resolve([]));
const mockLogFoodEntry = jest.fn(() => Promise.resolve('entry-new'));
const mockUpsertSlotRecent = jest.fn(() => Promise.resolve());
const mockDeleteFoodEntry = jest.fn(() => Promise.resolve(true));
// D230 R10: every copy path writes through the ONE batched call and its Undo
// removes the new rows through the ONE batched delete.
const mockLogFoodEntries = jest.fn(async (userId, entries) => entries.map((_, i) => `copy-${i + 1}`));
// What an Undo reads back: the rows as the last write left them, unless a test says they changed since.
const mockChangedSince = new Map();
const mockGetFoodEntriesByIds = jest.fn(async (userId, ids) => ids.map((id, i) => {
  if (mockChangedSince.has(id)) return mockChangedSince.get(id);
  const p = mockLogFoodEntries.mock.calls.at(-1)?.[1][i];
  return p && {
    id, deleted_at: null, entry_date: p.entryDate, meal_slot: p.mealSlot, food_ref: p.foodRef, quantity_g: p.quantityG, kcal: p.kcal,
    protein_g: p.proteinG, carbs_g: p.carbsG, fat_g: p.fatG, fibre_g: p.fibreG, weight_state: p.weightState, eaten_at: p.eatenAt, note: p.note || null,
  };
}).filter(Boolean));
const mockDeleteFoodEntries = jest.fn(() => Promise.resolve(1));
const mockRestoreFoodEntries = jest.fn(() => Promise.resolve(1));
// The copy pre-screens its source rows with the write's own validator; a row of 6000 g stands in for a legacy row that can never be logged.
const mockIsLoggableFoodEntry = jest.fn((payload) => payload.quantityG <= 5000);

jest.mock('../../lib/food/db', () => ({
  getFoodEntriesForDay: (...a) => mockGetFoodEntriesForDay(...a),
  getFoodEntriesByIds: (...a) => mockGetFoodEntriesByIds(...a),
  getRecentLoggedDays: jest.fn(() => Promise.resolve([])),
  deleteFoodEntry: (...a) => mockDeleteFoodEntry(...a),
  restoreFoodEntry: jest.fn(() => Promise.resolve()),
  restoreFoodEntries: (...a) => mockRestoreFoodEntries(...a),
  updateFoodEntry: jest.fn(() => Promise.resolve()),
  getRollupForDay: jest.fn(() => Promise.resolve(null)),
  applyCuratedMealToDiary: jest.fn(() => Promise.resolve()),
  setWater: jest.fn(() => Promise.resolve()),
  adjustWaterMl: jest.fn(() => Promise.resolve(0)),
  getWater: jest.fn(() => Promise.resolve(0)),
  createSavedMeal: jest.fn(() => Promise.resolve()),
  confirmPlannedDay: jest.fn(() => Promise.resolve(0)),
  clearPlannedDay: jest.fn(() => Promise.resolve()),
  getSlotRecents: (...a) => mockGetSlotRecents(...a),
  logFoodEntry: (...a) => mockLogFoodEntry(...a),
  logFoodEntries: (...a) => mockLogFoodEntries(...a),
  deleteFoodEntries: (...a) => mockDeleteFoodEntries(...a),
  isLoggableFoodEntry: (...a) => mockIsLoggableFoodEntry(...a),
  upsertSlotRecent: (...a) => mockUpsertSlotRecent(...a),
}));

const OATS = {
  food_ref: 'global:oats', source: 'off', name: 'Porridge oats', brand: null,
  serving_g: null, serving_label: null,
  kcal_100g: 379, protein_100g: 13, carbs_100g: 60, fat_100g: 8, fibre_100g: 10,
};

const mockResolveFoodRefs = jest.fn(async (userId, refs) => {
  const map = new Map();
  (refs ?? []).forEach((ref) => { if (ref === OATS.food_ref) map.set(ref, OATS); });
  return map;
});
jest.mock('../../lib/food/sources/localCache', () => ({
  resolveFoodRef: jest.fn(() => Promise.resolve(null)),
  resolveFoodRefs: (...a) => mockResolveFoodRefs(...a),
}));

const mockGetNutritionTargets = jest.fn(() => Promise.resolve(null));
jest.mock('../../lib/database', () => ({
  getNutritionTargets: (...a) => mockGetNutritionTargets(...a),
  getOpenEdPatternFlag: jest.fn(() => Promise.resolve(false)),
  getLatestBodyWeight: jest.fn(() => Promise.resolve(null)),
  getLatestBodyComposition: jest.fn(() => Promise.resolve(null)),
  getLatestCoachOutput: jest.fn(() => Promise.resolve(null)),
}));

import DiaryScreen from '../DiaryScreen';
import useAppStore from '../../store/useAppStore';
import { isoDate, shiftDate } from '../../lib/food/diaryDates';

const TODAY = isoDate(new Date());
const YESTERDAY = shiftDate(TODAY, -1);

const targets = {
  id: 'nt1', userId: 'u1', bmr: 1700, tdee: 2600, targetKcal: 2600,
  proteinG: 180, carbsG: 300, fatG: 80, phase: 'maintain',
  floorApplied: false, warnings: [],
};

const entry = (over = {}) => ({
  id: 'y1', user_id: 'u1', entry_date: YESTERDAY, meal_slot: 'meal_1',
  food_ref: 'global:oats', quantity_g: 60, kcal: 227, protein_g: 8,
  carbs_g: 36, fat_g: 5, fibre_g: 6, is_planned: 0, weight_state: 'as_weighed',
  ...over,
});

// D230 R1 (RE-POINTED): the meal cards, and so the usual / copy chips,
// render on every day, an entirely empty one included; EmptyDiary no longer
// replaces them. So the chip cases seed an EMPTY day (meal_1 is empty either
// way). `startedDay` stays for the cases that need a day with an entry (one
// in meal_3), such as the door list on a started day.
function dayWith({ today = [], yesterday = [] } = {}) {
  mockGetFoodEntriesForDay.mockImplementation((userId, date) => Promise.resolve(
    date === TODAY ? today : (date === YESTERDAY ? yesterday : []),
  ));
}
const startedDay = [
  { id: 't1', user_id: 'u1', entry_date: TODAY, meal_slot: 'meal_3', food_ref: 'global:oats',
    quantity_g: 60, kcal: 227, protein_g: 8, carbs_g: 36, fat_g: 5, fibre_g: 6, is_planned: 0 },
];

// A cross-tab jump (navigateCrossTab) goes through the TAB navigator, not
// this stack's navigate, so the parent is a real spy too.
const mockParentNavigate = jest.fn();
function makeNav() {
  return {
    navigate: jest.fn(),
    setParams: jest.fn(),
    getParent: () => ({ navigate: mockParentNavigate, addListener: () => () => {} }),
  };
}

// Every mounted diary is taken down after its test: one left up re-renders on each later store change, and the file slows past the budget.
const mockMounted = [];
afterEach(async () => { const trees = mockMounted.splice(0); await act(async () => { trees.forEach((t) => t.unmount()); }); });

async function mountDiary(nav = makeNav()) {
  let tree;
  await act(async () => {
    tree = create(<DiaryScreen navigation={nav} route={{ params: {} }} />);
  });
  mockMounted.push(tree);
  await act(async () => {
    for (let i = 0; i < 15; i++) await Promise.resolve();
    await new Promise(r => setImmediate(r));
    for (let i = 0; i < 15; i++) await Promise.resolve();
  });
  return tree;
}

const byLabel = (tree, label) => tree.root.findAll(
  (n) => n.props?.accessibilityLabel === label && typeof n.props?.onPress === 'function',
  { deep: false },
);

// The rendered tree carries circular props (RefreshControl), so read the
// visible strings out of the JSON tree rather than stringifying it.
function collectText(node, out = []) {
  if (node == null) return out;
  if (typeof node === 'string') { out.push(node); return out; }
  if (Array.isArray(node)) { node.forEach((n) => collectText(n, out)); return out; }
  (node.children ?? []).forEach((c) => collectText(c, out));
  return out;
}
const textOf = (tree) => collectText(tree.toJSON()).join('\n');

beforeEach(() => {
  jest.clearAllMocks();
  mockChangedSince.clear();
  mockGetFoodEntriesForDay.mockImplementation(() => Promise.resolve([]));
  mockGetSlotRecents.mockImplementation(() => Promise.resolve([]));
  mockGetNutritionTargets.mockResolvedValue(targets);
  useAppStore.setState({
    user: { id: 'u1', email: 't@e.com', isLocal: false },
    session: { user: { id: 'u1' } },
    tier: 'pro',
    firstRunComplete: true,
    userProfile: { firstName: 'Test', goal: 'lean_gain', trainingFocus: 'hypertrophy', units: 'metric', sex: 'female' },
  });
});

// LOC-1002: load DiaryScreen and the modules it requires lazily here, while Jest
// collects the file, not inside the first test's budget. The first mount took 3.5 s cold against the 5 s default.
// After every mock and fixture above, so the screen sees the same modules a
// test would (src/__tests__/mountGuards.js).
const { preloadModuleGraph } = require('../../__tests__/mountGuards');
preloadModuleGraph(require.resolve('../DiaryScreen'));

describe('D138 item 1: one-tap usual', () => {
  const withRecents = (grams = 60) => {
    dayWith({ today: [] });
    mockGetSlotRecents.mockImplementation((userId, slotKey) => Promise.resolve(
      slotKey === 'meal_1' ? [{ food_ref: 'global:oats', last_quantity_g: grams, log_count: 9 }] : [],
    ));
  };

  test('the chip states the remembered portion before it is tapped', async () => {
    withRecents();
    const tree = await mountDiary();
    expect(textOf(tree)).toContain('Porridge oats · 60\u00a0g');
    expect(byLabel(tree, 'Log Porridge oats, 60 grams')).toHaveLength(1);
  });

  test('tapping it logs exactly that portion through the diary write path', async () => {
    withRecents();
    const tree = await mountDiary();
    await act(async () => { await byLabel(tree, 'Log Porridge oats, 60 grams')[0].props.onPress(); });

    expect(mockLogFoodEntry).toHaveBeenCalledTimes(1);
    const [userId, payload] = mockLogFoodEntry.mock.calls[0];
    expect(userId).toBe('u1');
    expect(payload.entryDate).toBe(TODAY);
    expect(payload.mealSlot).toBe('meal_1');
    expect(payload.foodRef).toBe('global:oats');
    expect(payload.quantityG).toBe(60);
    // Macros are scaled for the SAME grams the chip promised.
    expect(payload.kcal).toBe(227);
    expect(payload.proteinG).toBe(7.8);
    // The slot memory is updated so the chip keeps reflecting real habit.
    expect(mockUpsertSlotRecent).toHaveBeenCalledWith('u1', {
      mealSlot: 'meal_1', foodRef: 'global:oats', quantityG: 60,
    });
  });

  test('the log is announced with its portion and can be undone', async () => {
    withRecents();
    mockChangedSince.set('entry-new', { id: 'entry-new', deleted_at: null }); // the added row, read back as written
    const tree = await mountDiary();
    await act(async () => { await byLabel(tree, 'Log Porridge oats, 60 grams')[0].props.onPress(); });

    const [message, options] = mockToastShow.mock.calls.at(-1);
    expect(message).toBe('Porridge oats logged, 60 g.');
    expect(options.variant).toBe('undo');
    await act(async () => { await options.action.onPress(); });
    expect(mockDeleteFoodEntries).toHaveBeenCalledWith('u1', ['entry-new']);
  });

  test('the usual changed since it was logged is kept by its old Undo', async () => {
    withRecents();
    mockChangedSince.set('entry-new', { id: 'entry-new', deleted_at: null, quantity_g: 60 }); // as written
    const tree = await mountDiary();
    await act(async () => { await byLabel(tree, 'Log Porridge oats, 60 grams')[0].props.onPress(); });
    const [, options] = mockToastShow.mock.calls.at(-1);
    expect(options.key).toBe('diary-food:entry-new'); // so an edit in the Diary withdraws it
    mockChangedSince.set('entry-new', { id: 'entry-new', deleted_at: null, quantity_g: 225 });
    await act(async () => { await options.action.onPress(); });
    expect(mockDeleteFoodEntries).not.toHaveBeenCalled();
    expect(mockDeleteFoodEntry).not.toHaveBeenCalled();
    expect(mockToastShow).toHaveBeenLastCalledWith('1 food you changed was kept.', { variant: 'info' });
  });

  test('a usual with no remembered portion opens the sheet instead of guessing one', async () => {
    dayWith({ today: [] });
    mockGetSlotRecents.mockImplementation((userId, slotKey) => Promise.resolve(
      slotKey === 'meal_1' ? [{ food_ref: 'global:oats', last_quantity_g: 0, log_count: 2 }] : [],
    ));
    const nav = makeNav();
    const tree = await mountDiary(nav);
    await act(async () => { await byLabel(tree, 'Log Porridge oats to Meal 1')[0].props.onPress(); });
    expect(mockLogFoodEntry).not.toHaveBeenCalled();
    expect(nav.navigate).toHaveBeenCalledWith('FoodSearch', expect.objectContaining({
      entryDate: TODAY, mealSlot: 'meal_1', preselectedFood: expect.objectContaining({ food_ref: 'global:oats' }),
    }));
  });
});

describe('D138 item 2: per-meal copy from yesterday', () => {
  const withYesterday = (rows) => dayWith({ today: [], yesterday: rows });

  test('an empty meal offers yesterday, and copies only that meal', async () => {
    withYesterday([
      entry({ id: 'y1', meal_slot: 'meal_1' }),
      entry({ id: 'y2', meal_slot: 'meal_1' }),
      entry({ id: 'y3', meal_slot: 'meal_2' }),
    ]);
    const tree = await mountDiary();
    const chip = byLabel(tree, "Yesterday's Meal 1, copy 2 foods into Meal 1");
    expect(chip).toHaveLength(1);
    // RE-ANCHORED (founder ruling, 26 Dec 2026): the line reads as the action it is; its spoken label is unchanged.
    expect(textOf(tree)).toContain("Copy yesterday's Meal 1");

    await act(async () => { await chip[0].props.onPress(); });
    // One batched write of the two meal_1 rows; meal_2's row is left alone.
    expect(mockLogFoodEntry).not.toHaveBeenCalled();
    expect(mockLogFoodEntries).toHaveBeenCalledTimes(1);
    const [userId, payloads] = mockLogFoodEntries.mock.calls[0];
    expect(userId).toBe('u1');
    expect(payloads).toHaveLength(2);
    payloads.forEach((payload) => {
      expect(payload.mealSlot).toBe('meal_1');
      expect(payload.entryDate).toBe(TODAY);
    });
  });

  test('a planned, unconfirmed row from yesterday is never copied as eaten', async () => {
    withYesterday([
      entry({ id: 'y1', meal_slot: 'meal_1', is_planned: 1 }),
      entry({ id: 'y2', meal_slot: 'meal_1', is_planned: 0 }),
    ]);
    const tree = await mountDiary();
    const chip = byLabel(tree, "Yesterday's Meal 1, copy 1 food into Meal 1");
    expect(chip).toHaveLength(1);
    await act(async () => { await chip[0].props.onPress(); });
    // Only the eaten row is written; the planned row never reaches the write.
    expect(mockLogFoodEntries).toHaveBeenCalledTimes(1);
    const [, payloads] = mockLogFoodEntries.mock.calls[0];
    expect(payloads).toHaveLength(1);
  });

  test('undo removes every copied row, not just the first', async () => {
    withYesterday([entry({ id: 'y1' }), entry({ id: 'y2' })]);
    mockLogFoodEntries.mockResolvedValueOnce(['copy-1', 'copy-2']);
    const tree = await mountDiary();
    await act(async () => {
      await byLabel(tree, "Yesterday's Meal 1, copy 2 foods into Meal 1")[0].props.onPress();
    });
    const [message, options] = mockToastShow.mock.calls.at(-1);
    expect(message).toBe('Meal 1 copied from yesterday, 2 foods.');
    expect(options.variant).toBe('undo');
    await act(async () => { await options.action.onPress(); });
    // Every copied row, in one call (not one delete per row).
    expect(mockDeleteFoodEntries).toHaveBeenCalledTimes(1);
    expect(mockDeleteFoodEntries).toHaveBeenCalledWith('u1', ['copy-1', 'copy-2']);
    expect(mockDeleteFoodEntry).not.toHaveBeenCalled();
  });

  // Lead ruling (D33): a source row that can never be logged is left out, the
  // rest land together, and the toast says how many could not be copied. When
  // every row is unloggable, "try again" would be a dead end, so it is not said.
  test('one unloggable row: the others are copied, the toast adds "1 could not be copied.", Undo removes only the written ids', async () => {
    withYesterday([
      entry({ id: 'y1' }),
      entry({ id: 'y2', food_ref: 'global:legacy', quantity_g: 6000 }),
      entry({ id: 'y3' }),
    ]);
    mockLogFoodEntries.mockResolvedValueOnce(['copy-1', 'copy-2']);
    const tree = await mountDiary();
    await act(async () => {
      await byLabel(tree, "Yesterday's Meal 1, copy 3 foods into Meal 1")[0].props.onPress();
    });
    const [, payloads] = mockLogFoodEntries.mock.calls[0];
    expect(payloads).toHaveLength(2);
    expect(payloads.some((p) => p.foodRef === 'global:legacy')).toBe(false);
    const [message, options] = mockToastShow.mock.calls.at(-1);
    expect(message).toBe('Meal 1 copied from yesterday, 2 foods. 1 could not be copied.');
    expect(options.variant).toBe('undo');
    await act(async () => { await options.action.onPress(); });
    expect(mockDeleteFoodEntries).toHaveBeenCalledTimes(1);
    expect(mockDeleteFoodEntries).toHaveBeenCalledWith('u1', ['copy-1', 'copy-2']);
  });

  test('two unloggable rows read "2 could not be copied." (never "entry" for the count)', async () => {
    withYesterday([
      entry({ id: 'y1' }),
      entry({ id: 'y2', quantity_g: 6000 }),
      entry({ id: 'y3', quantity_g: 6000 }),
    ]);
    mockLogFoodEntries.mockResolvedValueOnce(['copy-1']);
    const tree = await mountDiary();
    await act(async () => {
      await byLabel(tree, "Yesterday's Meal 1, copy 3 foods into Meal 1")[0].props.onPress();
    });
    expect(mockToastShow.mock.calls.at(-1)[0]).toBe('Meal 1 copied from yesterday, 1 food. 2 could not be copied.');
  });

  test('every row unloggable: "Those foods could not be copied." as an error, no Undo, no "try again", nothing written', async () => {
    withYesterday([entry({ id: 'y1', quantity_g: 6000 }), entry({ id: 'y2', quantity_g: 6000 })]);
    const tree = await mountDiary();
    await act(async () => {
      await byLabel(tree, "Yesterday's Meal 1, copy 2 foods into Meal 1")[0].props.onPress();
    });
    expect(mockLogFoodEntries).not.toHaveBeenCalled();
    const [message, options] = mockToastShow.mock.calls.at(-1);
    expect(message).toBe('Those foods could not be copied.');
    expect(message).not.toMatch(/try again/i);
    expect(options).toEqual({ variant: 'error' });
  });

  test('a meal yesterday left empty offers nothing for that meal', async () => {
    withYesterday([entry({ meal_slot: 'meal_2' })]);
    const tree = await mountDiary();
    expect(byLabel(tree, "Yesterday's Meal 1, copy 1 food into Meal 1")).toHaveLength(0);
    expect(byLabel(tree, "Yesterday's Meal 2, copy 1 food into Meal 2")).toHaveLength(1);
  });
});

// D230 R9/R10: "To today" goes through the batched copy and ends in the toast
// with an Undo that removes every row it wrote; a planned row is never copied.
// CHANGED BEHAVIOUR (founder ruling 26 Dec 2026, diary rebuild): the action is not offered while today is in view,
// so these cases select on yesterday.
describe('D230 R9/R10: "To today" is a batched copy with a toast and an Undo', () => {
  const pastRow = (over = {}) => entry({ id: 't1', ...over });
  const openPastDay = async (rows) => {
    dayWith({ yesterday: rows });
    const tree = await mountDiary();
    await act(async () => { byLabel(tree, 'Previous day')[0].props.onPress(); });
    await act(async () => { for (let i = 0; i < 3; i++) await new Promise((r) => setImmediate(r)); });
    return tree;
  };

  // A long press on a row enters selection with that row selected (the same
  // mechanism the real gesture drives).
  async function selectRow(tree, id) {
    // The hold is a gesture on the whole row (it also picks the row up to move it); a screen reader has the same action.
    const rows = tree.root.findAll((n) => n.props?.accessibilityActions?.some((a) => a.name === 'select') && typeof n.props.onAccessibilityAction === 'function');
    expect(rows.length).toBeGreaterThan(0);
    await act(async () => { rows[0].props.onAccessibilityAction({ nativeEvent: { actionName: 'select' } }); });
    return id;
  }

  test('from a past day: one batched write, then the toast with an Undo removing the new row', async () => {
    mockLogFoodEntries.mockResolvedValueOnce(['copy-9']);
    const tree = await openPastDay([pastRow()]);
    await selectRow(tree, 't1');
    await act(async () => { await byLabel(tree, 'Copy to today')[0].props.onPress(); });

    expect(mockLogFoodEntry).not.toHaveBeenCalled();
    expect(mockLogFoodEntries).toHaveBeenCalledTimes(1);
    const [userId, payloads] = mockLogFoodEntries.mock.calls[0];
    expect(userId).toBe('u1');
    expect(payloads).toHaveLength(1);
    expect(payloads[0]).toEqual(expect.objectContaining({ entryDate: TODAY, mealSlot: 'meal_1', foodRef: 'global:oats', quantityG: 60 }));

    // A toast, with an Undo.
    const [message, options] = mockToastShow.mock.calls.at(-1);
    expect(message).toBe('1 food copied to today.');
    expect(options.variant).toBe('undo');
    await act(async () => { await options.action.onPress(); });
    expect(mockDeleteFoodEntries).toHaveBeenCalledWith('u1', ['copy-9']);
  });

  test('a planned row in the selection is never copied: nothing is written, and the toast says so', async () => {
    const tree = await openPastDay([pastRow({ is_planned: 1 })]);
    await selectRow(tree, 't1');
    await act(async () => { await byLabel(tree, 'Copy to today')[0].props.onPress(); });

    expect(mockLogFoodEntries).not.toHaveBeenCalled();
    expect(mockLogFoodEntry).not.toHaveBeenCalled();
    const [message, options] = mockToastShow.mock.calls.at(-1);
    expect(message).toBe('Nothing was added. Planned meals are not copied.');
    expect(options.variant).toBe('info');
  });

  test('one unloggable row in the selection: "N foods copied to today. 1 could not be copied." with Undo over the written ids only', async () => {
    mockLogFoodEntries.mockResolvedValueOnce(['copy-5']);
    const tree = await openPastDay([pastRow(), pastRow({ id: 't2', food_ref: 'global:legacy', quantity_g: 6000 })]);
    await selectRow(tree, 't1');
    // Select the other row too: in selection mode a tap toggles a row. It is
    // found fresh (the tree re-rendered when selection began).
    const unselected = tree.root.findAll((n) => typeof n.props?.onPress === 'function'
      && /^(?!All of ).*Not selected\. Tap to toggle\./.test(String(n.props?.accessibilityLabel ?? '')), { deep: false });
    expect(unselected).toHaveLength(1);
    await act(async () => { unselected[0].props.onPress(); });
    await act(async () => { await byLabel(tree, 'Copy to today')[0].props.onPress(); });
    const [, payloads] = mockLogFoodEntries.mock.calls[0];
    expect(payloads).toHaveLength(1);
    expect(payloads[0].quantityG).toBe(60);
    const [message, options] = mockToastShow.mock.calls.at(-1);
    expect(message).toBe('1 food copied to today. 1 could not be copied.');
    expect(options.variant).toBe('undo');
    await act(async () => { await options.action.onPress(); });
    expect(mockDeleteFoodEntries).toHaveBeenCalledWith('u1', ['copy-5']);
  });

  test('every selected row unloggable: "Those foods could not be copied." as an error, no Undo, nothing written', async () => {
    const tree = await openPastDay([pastRow({ quantity_g: 6000 })]);
    await selectRow(tree, 't1');
    await act(async () => { await byLabel(tree, 'Copy to today')[0].props.onPress(); });
    expect(mockLogFoodEntries).not.toHaveBeenCalled();
    const [message, options] = mockToastShow.mock.calls.at(-1);
    expect(message).toBe('Those foods could not be copied.');
    expect(options).toEqual({ variant: 'error' });
  });

  test('a failed copy is reported in a full sentence and writes nothing else', async () => {
    mockLogFoodEntries.mockRejectedValueOnce(new Error('disk'));
    const tree = await openPastDay([pastRow()]);
    await selectRow(tree, 't1');
    await act(async () => { await byLabel(tree, 'Copy to today')[0].props.onPress(); });
    expect(mockToastShow).toHaveBeenLastCalledWith(
      'Those foods were not copied. Try again in a moment.',
      { variant: 'error' },
    );
  });

  test('not offered while today is in view', async () => {
    dayWith({ today: [pastRow({ entry_date: TODAY })] });
    const tree = await mountDiary();
    await selectRow(tree, 't1');
    expect(byLabel(tree, 'Cancel selection').length).toBeGreaterThan(0);
    expect(byLabel(tree, 'Copy to today')).toHaveLength(0);
  });
});

// Founder, 26 Dec 2026: "There is also no way to delete a meal. I want the same swipe functions we have for deleting sets".
describe('deleting a whole meal', () => {
  const day = [
    entry({ id: 't1', entry_date: TODAY }), entry({ id: 't2', entry_date: TODAY, food_ref: 'global:rice' }),
    entry({ id: 't3', entry_date: TODAY, meal_slot: 'meal_2' }),
    entry({ id: 's1', entry_date: TODAY, food_ref: 'quick:sync:cronometer', quantity_g: 0, note: 'Meal' }),
  ];
  const mealName = (tree, name) => tree.root.findAll((n) => typeof n.type === 'string' && n.props?.accessibilityRole === 'header'
    && collectText({ children: n.children.filter((c) => typeof c === 'string') }).join('') === name)[0];
  const deleteMeal1 = async (tree) => {
    const action = mealName(tree, 'Meal 1').props;
    expect(action.accessibilityActions).toEqual([{ name: 'deleteMeal', label: 'Delete all foods in Meal 1' }]);
    await act(async () => { await action.onAccessibilityAction({ nativeEvent: { actionName: 'deleteMeal' } }); });
    await act(async () => { await new Promise((r) => setImmediate(r)); });
  };

  test('every food of that meal goes in one write, no other meal and no tracker food; one Undo restores them all', async () => {
    dayWith({ today: day });
    const tree = await mountDiary();
    await deleteMeal1(tree);
    expect(mockDeleteFoodEntries).toHaveBeenCalledTimes(1);
    expect(mockDeleteFoodEntries).toHaveBeenCalledWith('u1', ['t1', 't2']);
    expect(mockDeleteFoodEntry).not.toHaveBeenCalled();
    const [message, options] = mockToastShow.mock.calls.at(-1);
    expect(message).toBe('2 foods deleted from Meal 1.');
    expect(options.variant).toBe('undo');
    await act(async () => { await options.action.onPress(); });
    expect(mockRestoreFoodEntries).toHaveBeenCalledTimes(1);
    expect(mockRestoreFoodEntries).toHaveBeenCalledWith('u1', ['t1', 't2']);
  });

  test('a failed delete says so and offers no Undo', async () => {
    dayWith({ today: day });
    mockDeleteFoodEntries.mockRejectedValueOnce(new Error('disk'));
    const tree = await mountDiary();
    await deleteMeal1(tree);
    expect(mockToastShow).toHaveBeenLastCalledWith('That meal was not deleted. Try again in a moment.', { variant: 'error' });
  });

  test('an empty meal the person added can be taken away again, the last one only; a standing meal cannot', async () => {
    const tree = await mountDiary();
    expect(mealName(tree, 'Meal 4').props.accessibilityActions).toBeUndefined();
    await act(async () => { byLabel(tree, 'Add another meal')[0].props.onPress(); });
    await act(async () => { byLabel(tree, 'Add another meal')[0].props.onPress(); });
    expect(mealName(tree, 'Meal 5').props.accessibilityActions).toBeUndefined();
    const last = mealName(tree, 'Meal 6').props;
    expect(last.accessibilityActions).toEqual([{ name: 'removeMeal', label: 'Remove Meal 6' }]);
    await act(async () => { last.onAccessibilityAction({ nativeEvent: { actionName: 'removeMeal' } }); });
    expect(mealName(tree, 'Meal 6')).toBeUndefined();
    expect(mealName(tree, 'Meal 5')).toBeDefined();
    expect(mockDeleteFoodEntries).not.toHaveBeenCalled();
  });

  test('"Add another meal" always shows one more, even when food is logged past the standing number', async () => {
    dayWith({ today: [entry({ id: 't6', entry_date: TODAY, meal_slot: 'meal_6' })] });
    const tree = await mountDiary();
    expect(mealName(tree, 'Meal 7')).toBeUndefined();
    await act(async () => { byLabel(tree, 'Add another meal')[0].props.onPress(); });
    expect(mealName(tree, 'Meal 7')).toBeDefined();
  });
});

// Review of 26 Dec 2026: the toast outlives the day it was shown on. Its Undo used to reload the day the deed was done
// on, so the page showed that day's foods under another day's date.
describe('Undo after a change of day refreshes the day in view, never the day the deed was done on', () => {
  const quick = (id, note, over = {}) => entry({ id, food_ref: 'quick:adhoc', quantity_g: 0, note, ...over });
  const settle = () => act(async () => { for (let i = 0; i < 3; i++) await new Promise((r) => setImmediate(r)); });
  const previousDay = async (tree) => {
    await act(async () => { byLabel(tree, 'Previous day')[0].props.onPress(); });
    await settle();
  };
  const nextDay = async (tree) => {
    await act(async () => { byLabel(tree, 'Next day')[0].props.onPress(); });
    await settle();
  };
  // A small diary that really loses and regains its rows, so what the page shows after Undo is what a reload read.
  const liveDays = () => {
    const rows = [quick('t1', 'Todays toast', { entry_date: TODAY }), quick('t2', 'Todays soup', { entry_date: TODAY }), quick('y1', 'Yesterdays curry')];
    const gone = new Set();
    mockGetFoodEntriesForDay.mockImplementation((_u, date) => Promise.resolve(rows.filter((r) => r.entry_date === date && !gone.has(r.id))));
    const { restoreFoodEntry } = require('../../lib/food/db');
    mockDeleteFoodEntry.mockImplementationOnce(async (id) => { gone.add(id); return true; });
    mockDeleteFoodEntries.mockImplementationOnce(async (_u, ids) => { ids.forEach((id) => gone.add(id)); });
    restoreFoodEntry.mockImplementationOnce(async (id) => { gone.delete(id); });
    mockRestoreFoodEntries.mockImplementationOnce(async (_u, ids) => { ids.forEach((id) => gone.delete(id)); });
    return gone;
  };
  // The one-off database stand-ins above never outlive their test.
  afterEach(() => {
    const { restoreFoodEntry } = require('../../lib/food/db');
    mockDeleteFoodEntry.mockReset().mockResolvedValue(true);
    mockDeleteFoodEntries.mockReset().mockResolvedValue(undefined);
    restoreFoodEntry.mockReset().mockResolvedValue(undefined);
    mockRestoreFoodEntries.mockReset().mockResolvedValue(undefined);
  });
  const undoOnPreviousDay = async (tree) => {
    const undo = mockToastShow.mock.calls.at(-1)[1].action;
    expect(undo.label).toBe('Undo');
    await previousDay(tree);
    expect(textOf(tree)).toContain('Yesterdays curry');
    await act(async () => { await undo.onPress(); });
    await settle();
    expect(textOf(tree)).toContain('Yesterdays curry');
    expect(textOf(tree)).not.toContain('Todays toast');
  };

  test('delete meal, previous day, Undo: yesterday stays on the page, and today has its foods back', async () => {
    const gone = liveDays();
    const tree = await mountDiary();
    const name = tree.root.findAll((n) => typeof n.type === 'string' && n.props?.accessibilityActions?.[0]?.name === 'deleteMeal')[0];
    await act(async () => { await name.props.onAccessibilityAction({ nativeEvent: { actionName: 'deleteMeal' } }); });
    await settle();
    expect([...gone].sort()).toEqual(['t1', 't2']);
    await undoOnPreviousDay(tree);
    expect(gone.size).toBe(0);
    await nextDay(tree);
    expect(textOf(tree)).toContain('Todays toast');
    expect(textOf(tree)).toContain('Todays soup');
  });

  test('delete one food, previous day, Undo: yesterday stays on the page, and today has the food back', async () => {
    const gone = liveDays();
    const tree = await mountDiary();
    const row = tree.root.findAll((n) => typeof n.type === 'string' && n.props?.accessibilityActions?.[0]?.name === 'delete'
      && String(n.props.accessibilityLabel).includes('Todays toast'))[0];
    await act(async () => { await row.props.onAccessibilityAction({ nativeEvent: { actionName: 'delete' } }); });
    await settle();
    expect([...gone]).toEqual(['t1']);
    expect(textOf(tree)).not.toContain('Todays toast');
    await undoOnPreviousDay(tree);
    expect(gone.size).toBe(0);
    await nextDay(tree);
    expect(textOf(tree)).toContain('Todays toast');
  });
});

describe('"Copy to today" on a past day', () => {
  const LABEL = 'Copy everything you ate on this day into today';
  const openYesterday = async () => {
    const tree = await mountDiary();
    expect(byLabel(tree, LABEL)).toHaveLength(0); // never on today
    await act(async () => { byLabel(tree, 'Previous day')[0].props.onPress(); });
    await act(async () => { for (let i = 0; i < 3; i++) await new Promise((r) => setImmediate(r)); });
    return tree;
  };

  test("that day's own foods land in today's same meals, a food already there is left out, and Undo removes them", async () => {
    dayWith({
      // The same food in the same amount; with the day as one list the hidden meal does not come into it.
      today: [entry({ id: 't1', entry_date: TODAY, quantity_g: 80 })],
      yesterday: [entry({ id: 'y1', quantity_g: 80 }), entry({ id: 'y2', food_ref: 'global:rice', meal_slot: 'meal_2' })],
    });
    const tree = await openYesterday();
    await act(async () => { await byLabel(tree, LABEL)[0].props.onPress(); });
    expect(mockLogFoodEntries).toHaveBeenCalledTimes(1);
    const [, payloads] = mockLogFoodEntries.mock.calls[0];
    expect(payloads.map((p) => [p.foodRef, p.mealSlot, p.entryDate])).toEqual([['global:rice', 'meal_2', TODAY]]);
    const [message, options] = mockToastShow.mock.calls.at(-1);
    expect(message).toBe('Copied 1 food to today. 1 was already logged.');
    await act(async () => { await options.action.onPress(); });
    expect(mockDeleteFoodEntries).toHaveBeenCalledWith('u1', ['copy-1']);
  });

  test('a second copy adds nothing', async () => {
    dayWith({ today: [entry({ id: 't1', entry_date: TODAY })], yesterday: [entry({ id: 'y1' })] });
    const tree = await openYesterday();
    await act(async () => { await byLabel(tree, LABEL)[0].props.onPress(); });
    expect(mockLogFoodEntries).not.toHaveBeenCalled();
    expect(mockToastShow.mock.calls.at(-1)[0]).toBe('Everything from this day is already in today.');
  });

  test("a followed tracker's food is never copied: it syncs on its own", async () => {
    const AsyncStorage = require('@react-native-async-storage/async-storage').default;
    const { ownerKey } = require('../../lib/sync/trackerPrefs');
    await AsyncStorage.setItem(ownerKey('u1'), JSON.stringify({ device: 'phone', tracker: 'cronometer' }));
    dayWith({ yesterday: [entry({ id: 'y1' }), entry({ id: 's1', food_ref: 'quick:sync:cronometer', quantity_g: 0, note: 'Meal' })] });
    const tree = await openYesterday();
    await act(async () => { await byLabel(tree, LABEL)[0].props.onPress(); });
    expect(mockLogFoodEntries).toHaveBeenCalledTimes(1);
    expect(mockLogFoodEntries.mock.calls[0][1].map((p) => p.foodRef)).toEqual(['global:oats']);
    await AsyncStorage.removeItem(ownerKey('u1'));
  });

  test('when today cannot be read nothing is copied, so nothing can be doubled', async () => {
    dayWith({ today: [entry({ id: 't1', entry_date: TODAY })], yesterday: [entry({ id: 'y1' })] });
    const tree = await openYesterday();
    mockGetFoodEntriesForDay.mockImplementation((_u, date) => (date === TODAY ? Promise.reject(new Error('disk')) : Promise.resolve([entry({ id: 'y1' })])));
    await act(async () => { await byLabel(tree, LABEL)[0].props.onPress(); });
    expect(mockLogFoodEntries).not.toHaveBeenCalled();
    expect(mockToastShow).toHaveBeenLastCalledWith('That day was not copied. Try again in a moment.', { variant: 'error' });
  });

  test('a past day with no eaten food does not offer it', async () => {
    dayWith({ yesterday: [entry({ id: 'y1', is_planned: 1 })] });
    expect(byLabel(await openYesterday(), LABEL)).toHaveLength(0);
  });
});

describe('D138 item 3, RE-ANCHORED 2026-09-22/23: meal builder, higher-calorie day and trends', () => {
  test('meal builder and higher-calorie day are FeatureRows; trends is a header action', async () => {
    dayWith({ today: startedDay });
    const nav = makeNav();
    const tree = await mountDiary(nav);

    expect(byLabel(tree, 'Open meal builder for this day or week')).toHaveLength(1);
    // byLabel already requires an onPress, which the CalorieBankSheet's own
    // identically-labelled wrapper does not carry: this is the entry point.
    expect(byLabel(tree, 'Plan the days you train or a higher-calorie day')).toHaveLength(1);

    // "Trends" moved into the ScreenHeader's right slot as a HeaderAction
    // (founder order 2026-09-22/23): its visible label, accessibility
    // label and destination are unchanged from the old Chip.
    expect(textOf(tree)).toContain('Trends');
    const trends = byLabel(tree, 'Open nutrition trends and export');
    expect(trends).toHaveLength(1);
    act(() => { trends[0].props.onPress(); });
    expect(nav.navigate).toHaveBeenCalledWith('FoodInsights');
  });

  test('the meal-builder door appears exactly once on an empty day too', async () => {
    const tree = await mountDiary();
    // RE-POINTED (D230 R1): EmptyDiary and its own promo are retired; the
    // feature list's Meal builder door renders on every day, once.
    expect(textOf(tree)).toContain('Meal builder');
    expect(byLabel(tree, 'Open nutrition trends and export')).toHaveLength(1);
    // RE-ANCHORED 2026-09-22/23: the row is now FeatureRow, a wrapper
    // component that itself carries accessibilityLabel/onPress (the same
    // props its inner TouchableOpacity carries). byLabel's `deep: false`
    // stops at that shallowest match, so accessibilityRole -- set on the
    // inner TouchableOpacity, not forwarded onto FeatureRow's own props --
    // is no longer visible on the node byLabel returns; the exact-once
    // rule this test pins is still fully proven by byLabel alone.
    expect(byLabel(tree, 'Open meal builder for this day or week')).toHaveLength(1);
  });

  test('the higher-calorie day row respects the banking gate: absent when unavailable, present when available', async () => {
    // ED-safety carve-out (unchanged): floored targets close banking.
    // DiaryScreen.bankingAvailable.test.js owns the exhaustive on/off
    // cases (ED flag, floor, read-failure-fails-closed, no targets); this
    // is the one toggle this mounted suite pins for itself.
    dayWith({ today: startedDay });
    mockGetNutritionTargets.mockResolvedValue({ ...targets, floorApplied: true });
    const floored = await mountDiary();
    expect(byLabel(floored, 'Plan the days you train or a higher-calorie day')).toHaveLength(0);
    // The meal-builder row is unaffected by the banking gate.
    expect(byLabel(floored, 'Open meal builder for this day or week')).toHaveLength(1);

    mockGetNutritionTargets.mockResolvedValue(targets);
    const available = await mountDiary();
    expect(byLabel(available, 'Plan the days you train or a higher-calorie day')).toHaveLength(1);
  });
});

describe('D138 item 4: no targets', () => {
  test('a user with no targets is given the way out, under the rings', async () => {
    mockGetNutritionTargets.mockResolvedValue(null);
    const nav = makeNav();
    const tree = await mountDiary(nav);
    expect(textOf(tree)).toContain('Set your targets first and Volyume can suggest meals that fit them.');
    const cta = byLabel(tree, 'Set nutrition targets');
    expect(cta.length).toBeGreaterThan(0);
    act(() => { cta[0].props.onPress(); });
    // RE-ANCHORED (route; founder review 26 Dec 2026: Nutrition targets is in the Diary stack too, so the Nutrition tab stays lit).
    expect(nav.navigate).toHaveBeenCalledWith('NutritionTargets');
    expect(mockParentNavigate).not.toHaveBeenCalled();
  });

  test('with targets present the prompt is absent', async () => {
    const tree = await mountDiary();
    expect(textOf(tree)).not.toContain('Set your targets first');
  });
});

describe('D138 items 5 and 6: load cost', () => {
  test('yesterday is read when a meal on this day is still empty', async () => {
    await mountDiary();
    expect(mockGetFoodEntriesForDay.mock.calls.some(([, d]) => d === YESTERDAY)).toBe(true);
  });

  test('yesterday is not read when every visible meal already has food', async () => {
    dayWith({
      today: ['meal_1', 'meal_2', 'meal_3', 'meal_4'].map(
        (slot, i) => entry({ id: `t${i}`, entry_date: TODAY, meal_slot: slot }),
      ),
    });
    await mountDiary();
    expect(mockGetFoodEntriesForDay.mock.calls.some(([, d]) => d === YESTERDAY)).toBe(false);
  });

  test('food refs resolve in batches, not one call per row', async () => {
    dayWith({
      today: [entry({ id: 'a', entry_date: TODAY }), entry({ id: 'b', entry_date: TODAY }), entry({ id: 'c', entry_date: TODAY })],
    });
    mockGetSlotRecents.mockImplementation(() => Promise.resolve([
      { food_ref: 'global:oats', last_quantity_g: 60, log_count: 3 },
    ]));
    await mountDiary();
    // One call for the day's entries per load, one for all slots' recents
    // together: never a call per entry or per recent row.
    expect(mockResolveFoodRefs.mock.calls.length).toBeLessThanOrEqual(4);
    mockResolveFoodRefs.mock.calls.forEach(([, refs]) => expect(Array.isArray(refs)).toBe(true));
    const enriched = mockResolveFoodRefs.mock.calls.find(([, refs]) => refs.length > 0);
    expect(enriched).toBeTruthy();
  });
});

describe('D230 R17: a single write updates in place and reconciles once in the background', () => {
  const todayCalls = () => mockGetFoodEntriesForDay.mock.calls.filter(([, d]) => d === TODAY).length;

  test('after a usual-chip log, load runs once and is not awaited; the row and the ring show the entry before it resolves', async () => {
    dayWith({ today: [] });
    mockGetSlotRecents.mockImplementation((userId, slotKey) => Promise.resolve(
      slotKey === 'meal_1' ? [{ food_ref: 'global:oats', last_quantity_g: 60, log_count: 9 }] : [],
    ));
    const tree = await mountDiary();
    expect(textOf(tree)).toContain('Porridge oats · 60\u00a0g');
    const before = todayCalls();
    const slotReadsBefore = mockGetSlotRecents.mock.calls.length;

    // The reconcile load never resolves: if the write awaited it, the toast
    // below would never fire and the rows could not have changed.
    let releaseLoad;
    mockGetFoodEntriesForDay.mockImplementation((userId, date) => (
      date === TODAY ? new Promise((resolve) => { releaseLoad = resolve; }) : Promise.resolve([])
    ));
    await act(async () => { await byLabel(tree, 'Log Porridge oats, 60 grams')[0].props.onPress(); });

    expect(todayCalls() - before).toBe(1); // exactly one background load
    expect(mockToastShow).toHaveBeenCalledWith('Porridge oats logged, 60 g.', expect.objectContaining({ variant: 'undo' }));
    const text = textOf(tree);
    expect(text).not.toContain('Porridge oats · 60\u00a0g'); // the meal is no longer empty
    expect(text).toContain('Porridge oats'); // the new row
    expect(text).toContain('227'); // the row's kcal, and the ring's eaten total
    // The write filled meal_1, so the per-meal usuals ran once for the new
    // empty set: one read per empty meal (Meal 2 to 4), plus, since the food
    // Diary audit 2026-10-16 (item 10), the old meal name each one maps to
    // (Lunch, Dinner, Snacks), never a second pass.
    const newReads = mockGetSlotRecents.mock.calls.slice(slotReadsBefore).map(([, slot]) => slot);
    // Re-pinned 2026-12-20: usability round one (F2-2): a started meal reads its usual chips too (Meal 1 now holds the logged food).
    expect(newReads.filter((k) => /^meal_\d+$/.test(k)).sort()).toEqual(['meal_1', 'meal_2', 'meal_3', 'meal_4']);
    expect(newReads.length).toBeLessThanOrEqual(8); // Re-pinned 2026-12-20 (F2-2): four meals plus the four old names they map to, one pass

    // The reconcile lands later and replaces the in-place rows with the stored ones.
    await act(async () => { releaseLoad([entry({ id: 'entry-new', entry_date: TODAY, meal_slot: 'meal_1' })]); });
    await act(async () => { for (let i = 0; i < 15; i++) await Promise.resolve(); });
    expect(textOf(tree)).toContain('Porridge oats');
  });
});

// RE-POINTED (D231, app layout rework batch 3): the banner's "Mark as eaten"
// is the planned-meals line's "Mark all eaten" (same handler, same toast);
// only the control's name changed.
describe('D228 item 9: the mark-all toast counts meals, as the planned-meals line does', () => {
  const planned = (id, slot) => entry({ id, entry_date: TODAY, meal_slot: slot, is_planned: 1 });

  test('one meal of three foods toasts "1 planned meal marked as eaten."', async () => {
    dayWith({ today: [planned('p1', 'meal_1'), planned('p2', 'meal_1'), planned('p3', 'meal_1')] });
    // The write changes three ROWS; the toast must still say one meal.
    require('../../lib/food/db').confirmPlannedDay.mockResolvedValueOnce(3);
    const tree = await mountDiary();
    await act(async () => { await byLabel(tree, 'Mark all eaten')[0].props.onPress(); });
    expect(mockToastShow.mock.calls.at(-1)[0]).toBe('1 planned meal marked as eaten.');
  });

  test('two meals toast "2 planned meals marked as eaten."', async () => {
    dayWith({ today: [planned('p1', 'meal_1'), planned('p2', 'meal_1'), planned('p3', 'meal_2')] });
    require('../../lib/food/db').confirmPlannedDay.mockResolvedValueOnce(3);
    const tree = await mountDiary();
    await act(async () => { await byLabel(tree, 'Mark all eaten')[0].props.onPress(); });
    expect(mockToastShow.mock.calls.at(-1)[0]).toBe('2 planned meals marked as eaten.');
  });
});

// "Hide numbers" (D321 item 6): the figures go, what the person logs with stays.
test('Hide numbers: the diary draws no calories, macros or remaining figures; the food and its grams stay', async () => {
  const { expectNumbersHidden } = require('../../__tests__/helpers/hiddenNumbers');
  dayWith({ today: startedDay });
  await expectNumbersHidden({
    mount: async (hideNumbers) => {
      useAppStore.setState({ userProfile: { ...useAppStore.getState().userProfile, hideNumbers } });
      return mountDiary();
    },
    keeps: ['Your numbers are hidden.', 'Porridge oats, 60 g. Tap to edit.'],
  });
});

// Founder ruling 26 Dec 2026: flat diary by default, grouping optional.
test('Hide numbers: the flat list draws none either; the food and its grams stay', async () => {
  const { expectNumbersHidden } = require('../../__tests__/helpers/hiddenNumbers');
  mockGrouped = false;
  try {
    dayWith({ today: startedDay });
    await expectNumbersHidden({
      mount: async (hideNumbers) => {
        useAppStore.setState({ userProfile: { ...useAppStore.getState().userProfile, hideNumbers } });
        return mountDiary();
      },
      keeps: ['Your numbers are hidden.', 'Porridge oats, 60 g. Tap to edit.'],
    });
  } finally { mockGrouped = true; }
});
