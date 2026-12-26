/**
 * DiaryScreen.audit20261016.test.js
 *
 * The food Diary audit of 2026-10-16 (lead's brief), at the mounted screen.
 * Each test was written to fail on the code before its fix:
 *   1   DATA: editing an old entry re-priced it at the food's CURRENT
 *       figures. A custom food's energy is edited, then only an old entry's
 *       meal or note is changed: its energy is unchanged. A changed amount
 *       scales from the ENTRY's own per-100 g figures, not the food's.
 *   4   An Undo pressed elsewhere (after the add screen closed) left deleted
 *       rows on the Diary: a change-feed event for the day in view reloads
 *       it (debounced; another day's event does not; unsubscribed on
 *       unmount).
 *   6   Bulk delete, its Undo, and bulk move fail with a logged cause and a
 *       calm sentence; a move shows "Moved 2 foods to Lunch." with an Undo
 *       that puts each row back in its own meal.
 *   7   The edit sheet's meal chips are the Diary's own meals.
 *   10  An empty day shows the one-tap chips for a person whose history is
 *       in the old meal names (Breakfast to Meal 1, and so on).
 *   11  A future day does not show "Tick meals off..." (nothing can be
 *       ticked yet).
 *   12  A day named by its date shows the date once.
 *   14  The unreachable quick-add sheet and saved-meals chooser are gone.
 * Harness copied from DiaryScreen.quickEdit.test.js in this directory.
 */
// These suites are about the diary grouped by meal, so they run with its switch on (founder ruling 26 Dec 2026: flat diary by default, grouping optional).
let mockGrouped = true; // null: the real stored choice
jest.mock('../../lib/food/diaryGrouping', () => {
  const actual = jest.requireActual('../../lib/food/diaryGrouping');
  return { ...actual, isDiaryGrouped: () => mockGrouped ?? actual.isDiaryGrouped() };
});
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
const mockToastHide = jest.fn();
jest.mock('../../components/Toast', () => ({
  useToast: () => ({ show: mockToastShow, hide: mockToastHide }),
  ToastProvider: ({ children }) => children,
}));

const mockAppAlert = jest.fn();
jest.mock('../../components/AppAlert', () => ({
  appAlert: (...a) => mockAppAlert(...a),
  AppAlertHost: () => null,
}));

const mockLogError = jest.fn();
jest.mock('../../lib/errorLog', () => ({
  logError: (...a) => mockLogError(...a),
  logWarn: jest.fn(),
  logInfo: jest.fn(),
}));

const mockUpdateFoodEntry = jest.fn(() => Promise.resolve('2026-10-16'));
const mockConfirmPlannedEntry = jest.fn(() => Promise.resolve(1));
const mockUnconfirmPlannedEntry = jest.fn(() => Promise.resolve('p-again'));
const mockDeleteSavedMeal = jest.fn(() => Promise.resolve());
// Stores the places, as the database does, so the read that follows a reorder finds them.
const mockSetFoodEntryOrder = jest.fn(async (userId, changes) => {
  const to = new Map(changes.map((c) => [c.id, c.sortIndex]));
  for (const day of Object.keys(mockRows)) mockRows[day] = mockRows[day].map((r) => (to.has(r.id) ? { ...r, sort_index: to.get(r.id) } : r));
});
// Stores the meal, so a move's Undo reads back where each food now is.
const mockStoreMeals = async (userId, updates) => {
  const to = new Map(updates.map((x) => [x.id, x.patch.mealSlot]));
  for (const day of Object.keys(mockRows)) mockRows[day] = mockRows[day].map((r) => (to.has(r.id) ? { ...r, meal_slot: to.get(r.id) } : r));
};
const mockUpdateFoodEntries = jest.fn(mockStoreMeals);
const mockGetRollupForDay = jest.fn(() => Promise.resolve(null));
const mockGetFoodEntriesForDay = jest.fn(() => Promise.resolve([]));
const mockGetSlotRecents = jest.fn(() => Promise.resolve([]));
const mockDeleteFoodEntries = jest.fn(() => Promise.resolve(2));
const mockRestoreFoodEntries = jest.fn(() => Promise.resolve());
const mockLogFoodEntries = jest.fn(async (userId, entries) => entries.map((_, i) => `copied-${i + 1}`));
// What an Undo reads back: the rows as the last write left them, unless a test says they changed since.
const mockChangedSince = new Map();
const mockGetFoodEntriesByIds = jest.fn(async (userId, ids) => ids.map((id, i) => {
  if (mockChangedSince.has(id)) return mockChangedSince.get(id);
  const p = mockUpdateFoodEntry.mock.calls.filter((c) => c[0] === id).at(-1)?.[2] ?? mockLogFoodEntries.mock.calls.at(-1)?.[1][i];
  return p && {
    id, deleted_at: null, entry_date: p.entryDate, meal_slot: p.mealSlot, food_ref: p.foodRef, quantity_g: p.quantityG, kcal: p.kcal,
    protein_g: p.proteinG, carbs_g: p.carbsG, fat_g: p.fatG, fibre_g: p.fibreG, weight_state: p.weightState, eaten_at: p.eatenAt, note: p.note || null,
  };
}).filter(Boolean));
// The food lane's change feed: subscribeDiaryChanges(fn) -> unsubscribe.
const mockFeed = { listeners: new Set() };
const mockUnsubscribe = jest.fn();
const mockSubscribeDiaryChanges = jest.fn((fn) => {
  mockFeed.listeners.add(fn);
  return () => { mockUnsubscribe(); mockFeed.listeners.delete(fn); };
});

jest.mock('../../lib/food/db', () => ({
  getFoodEntriesForDay: (...a) => mockGetFoodEntriesForDay(...a),
  getFoodEntriesByIds: (...a) => mockGetFoodEntriesByIds(...a),
  getRecentLoggedDays: jest.fn(() => Promise.resolve([])),
  deleteFoodEntry: jest.fn(() => Promise.resolve(true)),
  restoreFoodEntry: jest.fn(() => Promise.resolve()),
  updateFoodEntry: (...a) => mockUpdateFoodEntry(...a),
  updateFoodEntries: (...a) => mockUpdateFoodEntries(...a),
  setFoodEntryOrder: (...a) => mockSetFoodEntryOrder(...a),
  getRollupForDay: (...a) => mockGetRollupForDay(...a),
  applyCuratedMealToDiary: jest.fn(() => Promise.resolve()),
  adjustWaterMl: jest.fn(() => Promise.resolve(0)),
  getWater: jest.fn(() => Promise.resolve(0)),
  createSavedMeal: jest.fn(() => Promise.resolve('meal-9')),
  confirmPlannedDay: jest.fn(() => Promise.resolve(0)),
  confirmPlannedEntry: (...a) => mockConfirmPlannedEntry(...a),
  unconfirmPlannedEntry: (...a) => mockUnconfirmPlannedEntry(...a),
  deleteSavedMeal: (...a) => mockDeleteSavedMeal(...a),
  clearPlannedDay: jest.fn(() => Promise.resolve()),
  getSlotRecents: (...a) => mockGetSlotRecents(...a),
  logFoodEntry: jest.fn(() => Promise.resolve('entry-new')),
  logFoodEntries: (...a) => mockLogFoodEntries(...a),
  deleteFoodEntries: (...a) => mockDeleteFoodEntries(...a),
  restoreFoodEntries: (...a) => mockRestoreFoodEntries(...a),
  isLoggableFoodEntry: jest.fn(() => true),
  upsertSlotRecent: jest.fn(() => Promise.resolve()),
  subscribeDiaryChanges: (...a) => mockSubscribeDiaryChanges(...a),
}));

// The custom loaf as it is NOW: its energy was edited from 255 to 400 per
// 100 g after the old entry below was logged.
const LOAF_NOW = {
  food_ref: 'custom:loaf', source: 'custom', name: 'Seeded loaf', brand: 'Home baked',
  serving_g: 40, serving_label: '1 slice', portions_json: null,
  kcal_100g: 400, protein_100g: 20, carbs_100g: 50, fat_100g: 10, fibre_100g: 8,
};
const OATS = {
  food_ref: 'global:oats', source: 'off', name: 'Porridge oats', brand: null,
  serving_g: null, serving_label: null,
  kcal_100g: 379, protein_100g: 13, carbs_100g: 60, fat_100g: 8, fibre_100g: 10,
};
const mockFoods = { 'custom:loaf': LOAF_NOW, 'global:oats': OATS };
jest.mock('../../lib/food/sources/localCache', () => ({
  resolveFoodRef: jest.fn((userId, ref) => Promise.resolve(mockFoods[ref] ?? null)),
  resolveFoodRefs: jest.fn(async (userId, refs) => {
    const map = new Map();
    (refs ?? []).forEach((ref) => { if (mockFoods[ref]) map.set(ref, mockFoods[ref]); });
    return map;
  }),
}));

const mockGetNutritionTargets = jest.fn(() => Promise.resolve(null));
jest.mock('../../lib/database', () => ({
  getNutritionTargets: (...a) => mockGetNutritionTargets(...a),
  getOpenEdPatternFlag: jest.fn(() => Promise.resolve(false)),
  getLatestBodyWeight: jest.fn(() => Promise.resolve(null)),
  getLatestBodyComposition: jest.fn(() => Promise.resolve(null)),
  getLatestCoachOutput: jest.fn(() => Promise.resolve(null)),
}));

import DiaryScreen, { currentSlotForLegacy, editFoodFromEntry, DIARY_CHANGE_DEBOUNCE_MS } from '../DiaryScreen';
import useAppStore from '../../store/useAppStore';
import { isoDate, shiftDate } from '../../lib/food/diaryDates';

const TODAY = isoDate(new Date());
const YESTERDAY = shiftDate(TODAY, -1);

const targets = {
  id: 'nt1', userId: 'u1', bmr: 1700, tdee: 2600, targetKcal: 2600,
  proteinG: 180, carbsG: 300, fatG: 80, phase: 'maintain', floorApplied: false, warnings: [],
};

// Logged weeks ago at the loaf's old figures: 65 g at 255 kcal per 100 g.
const oldLoaf = {
  id: 'l1', user_id: 'u1', entry_date: TODAY, meal_slot: 'meal_1',
  food_ref: 'custom:loaf', quantity_g: 65, kcal: 166, protein_g: 6.2,
  carbs_g: 27.3, fat_g: 3.4, fibre_g: 4, is_planned: 0, weight_state: 'as_weighed',
};
const oats = (over = {}) => ({
  id: 'o1', user_id: 'u1', entry_date: TODAY, meal_slot: 'meal_1',
  food_ref: 'global:oats', quantity_g: 60, kcal: 227, protein_g: 8,
  carbs_g: 36, fat_g: 5, fibre_g: 6, is_planned: 0, weight_state: 'as_weighed', ...over,
});

function makeNav() {
  return { navigate: jest.fn(), setParams: jest.fn(), getParent: () => ({ navigate: jest.fn(), addListener: () => () => {} }) };
}

async function flush() {
  await act(async () => {
    for (let i = 0; i < 15; i++) await Promise.resolve();
    await new Promise(r => setImmediate(r));
    for (let i = 0; i < 15; i++) await Promise.resolve();
  });
}

const mounted = [];
// Left mounted, every later write would redraw every earlier diary too.
afterEach(() => { act(() => { mounted.splice(0).forEach((tree) => tree.unmount()); }); });
let mockRows = {};
async function mountDiary(rows, { date = TODAY } = {}) {
  mockRows = rows;
  mockGetFoodEntriesForDay.mockImplementation((userId, d) => Promise.resolve(mockRows[d] ?? []));
  let tree;
  await act(async () => {
    tree = create(<DiaryScreen navigation={makeNav()} route={{ params: { date } }} />);
  });
  mounted.push(tree);
  await flush();
  return tree;
}

const pressable = (tree, pred) => tree.root.findAll(
  (n) => typeof n.props?.accessibilityLabel === 'string' && pred(n.props.accessibilityLabel)
    && typeof n.props?.onPress === 'function',
  { deep: false },
);
function collectText(node, out = []) {
  if (node == null) return out;
  if (typeof node === 'string') { out.push(node); return out; }
  if (Array.isArray(node)) { node.forEach((c) => collectText(c, out)); return out; }
  (node.children || []).forEach((c) => collectText(c, out));
  return out;
}
const textOf = (tree) => collectText(tree.toJSON()).join('\n');

async function openRow(tree, name) {
  const row = pressable(tree, (l) => l.startsWith(`${name}, `) && l.endsWith('Tap to edit.'))[0];
  expect(row).toBeTruthy();
  await act(async () => { row.props.onPress(); });
  await flush();
}
async function press(tree, label) {
  const btn = pressable(tree, (l) => l === label)[0];
  expect(btn).toBeTruthy();
  await act(async () => { await btn.props.onPress(); });
  await flush();
}
async function typeNote(tree, text) {
  const field = tree.root.findAll((n) => n.props?.accessibilityLabel === 'Note, optional' && typeof n.props?.onChangeText === 'function')[0];
  await act(async () => { field.props.onChangeText(text); });
}
async function typeAmount(tree, text) {
  const field = tree.root.findAll((n) => typeof n.props?.accessibilityLabel === 'string'
    && n.props.accessibilityLabel.startsWith('Amount in') && typeof n.props?.onChangeText === 'function')[0];
  expect(field).toBeTruthy();
  await act(async () => { field.props.onChangeText(text); });
}
async function longPressRow(tree, name) {
  const row = tree.root.findAll((n) => typeof n.props?.accessibilityLabel === 'string'
    && n.props.accessibilityLabel.startsWith(`${name}, `) && typeof n.props?.onAccessibilityAction === 'function', { deep: false })[0];
  // The hold is a gesture on the whole row; a screen reader has the same action.
  await act(async () => { row.props.onAccessibilityAction({ nativeEvent: { actionName: 'select' } }); });
  await flush();
}
const lastToast = () => mockToastShow.mock.calls[mockToastShow.mock.calls.length - 1];

beforeEach(async () => {
  jest.clearAllMocks();
  mockFeed.listeners.clear();
  await AsyncStorage.clear();
  mockGetSlotRecents.mockImplementation(() => Promise.resolve([]));
  mockGetNutritionTargets.mockResolvedValue(targets);
  mockGetRollupForDay.mockResolvedValue(null);
  mockDeleteFoodEntries.mockImplementation(() => Promise.resolve(2));
  mockRestoreFoodEntries.mockImplementation(() => Promise.resolve());
  mockUpdateFoodEntries.mockImplementation(mockStoreMeals);
  useAppStore.setState({
    user: { id: 'u1', email: 't@e.com', isLocal: false },
    session: { user: { id: 'u1' } },
    tier: 'pro',
    firstRunComplete: true,
    userProfile: { firstName: 'Test', goal: 'lean_gain', trainingFocus: 'hypertrophy', units: 'metric', sex: 'female' },
  });
});

// LOC-1002: load DiaryScreen and the modules it requires lazily here, while Jest
// collects the file, not inside the first test's budget. The first mount took 3.1 s cold against the 5 s default.
// After every mock and fixture above, so the screen sees the same modules a
// test would (src/__tests__/mountGuards.js).
const { preloadModuleGraph } = require('../../__tests__/mountGuards');
preloadModuleGraph(require.resolve('../DiaryScreen'));

describe('item 1: an edit works from the entry\'s own figures', () => {
  test('the food\'s energy was edited; a note-only edit writes the entry\'s 166 kcal back', async () => {
    const tree = await mountDiary({ [TODAY]: [oldLoaf] });
    await openRow(tree, 'Seeded loaf');
    await typeNote(tree, 'Toasted');
    await press(tree, 'Save changes');
    const patch = mockUpdateFoodEntry.mock.calls[0][2];
    expect(patch).toEqual(expect.objectContaining({
      quantityG: 65, kcal: 166, proteinG: 6.2, carbsG: 27.3, fatG: 3.4, fibreG: 4, note: 'Toasted',
    }));
  });

  test('a meal-only edit keeps the figures too', async () => {
    const tree = await mountDiary({ [TODAY]: [oldLoaf] });
    await openRow(tree, 'Seeded loaf');
    const chip = pressable(tree, (l) => l === 'Meal: Meal 2')[0];
    await act(async () => { chip.props.onPress(); });
    await press(tree, 'Save changes');
    const patch = mockUpdateFoodEntry.mock.calls[0][2];
    expect(patch).toEqual(expect.objectContaining({ mealSlot: 'meal_2', quantityG: 65, kcal: 166 }));
  });

  test('the sheet shows the entry\'s figures, and a new amount scales from them', async () => {
    const tree = await mountDiary({ [TODAY]: [oldLoaf] });
    await openRow(tree, 'Seeded loaf');
    const summary = tree.root.findAll((n) => n.props?.testID === 'food-sheet-summary' && typeof n.props?.accessibilityLabel === 'string')[0];
    expect(summary.props.accessibilityLabel).toMatch(/^166 calories/);
    // The sheet opens in grams (65 g is not a whole slice of 40 g).
    await typeAmount(tree, '130');
    await press(tree, 'Save changes');
    const patch = mockUpdateFoodEntry.mock.calls[0][2];
    // Twice the entry: 332 kcal, never 130 g at today's 400 per 100 g (520).
    expect(patch).toEqual(expect.objectContaining({ quantityG: 130, kcal: 332, proteinG: 12.4 }));
  });

  test('editFoodFromEntry takes the name and units from the food and the figures from the entry', () => {
    const f = editFoodFromEntry(oldLoaf, LOAF_NOW);
    expect(f.name).toBe('Seeded loaf');
    expect(f.serving_g).toBe(40);
    expect(f.kcal_100g).toBeCloseTo(255.38, 1);
    expect(f.fibre_100g).toBeCloseTo(6.15, 1);
    const noFood = editFoodFromEntry({ ...oldLoaf, fibre_g: null, _name: 'Old loaf' }, null);
    expect(noFood.name).toBe('Old loaf');
    expect(noFood.fibre_100g).toBeNull();
  });
});

describe('item 4: a change made elsewhere reaches the Diary', () => {
  const emit = (event) => act(async () => { mockFeed.listeners.forEach((fn) => fn(event)); });
  const todayReads = () => mockGetFoodEntriesForDay.mock.calls.filter(([, d]) => d === TODAY).length;

  test('an event for the day in view reloads it once (debounced) and the deleted row goes', async () => {
    const tree = await mountDiary({ [TODAY]: [oats()] });
    expect(mockSubscribeDiaryChanges).toHaveBeenCalledTimes(1);
    expect(textOf(tree)).toContain('Porridge oats');
    const before = todayReads();
    mockRows = { [TODAY]: [] }; // the add screen's Undo removed it
    await emit({ userId: 'u1', dates: [TODAY] });
    await emit({ userId: 'u1', dates: [TODAY] });
    await act(async () => { await new Promise((r) => setTimeout(r, DIARY_CHANGE_DEBOUNCE_MS + 30)); });
    await flush();
    expect(todayReads() - before).toBe(1);
    expect(textOf(tree)).not.toContain('Porridge oats');
  });

  test('another day\'s event, or another person\'s, does not reload', async () => {
    await mountDiary({ [TODAY]: [oats()] });
    const before = todayReads();
    await emit({ userId: 'u1', dates: [shiftDate(TODAY, -5)] });
    await emit({ userId: 'someone-else', dates: [TODAY] });
    await act(async () => { await new Promise((r) => setTimeout(r, DIARY_CHANGE_DEBOUNCE_MS + 30)); });
    expect(todayReads() - before).toBe(0);
  });

  test('unsubscribed on unmount', async () => {
    const tree = await mountDiary({ [TODAY]: [] });
    await act(async () => { tree.unmount(); });
    expect(mockUnsubscribe).toHaveBeenCalledTimes(1);
  });
});

describe('item 6: bulk delete and move say what happened', () => {
  const two = { [TODAY]: [oats({ id: 'a' }), oats({ id: 'b', food_ref: 'custom:loaf', quantity_g: 65, kcal: 166 })] };
  async function selectBoth(tree) {
    await longPressRow(tree, 'Porridge oats');
    const loaf = pressable(tree, (l) => l.startsWith('Seeded loaf, ') && l.endsWith('Tap to toggle.'))[0];
    await act(async () => { loaf.props.onPress(); });
    await flush();
  }

  test('a failed bulk delete is logged (no food, no amount) and said; the selection stays', async () => {
    mockDeleteFoodEntries.mockImplementation(() => Promise.reject(new Error('disk')));
    const tree = await mountDiary(two);
    await selectBoth(tree);
    await press(tree, 'Delete selected');
    expect(mockLogError).toHaveBeenCalledWith('DiaryScreen.deleteSelected', expect.any(Error), { count: 2 });
    expect(lastToast()).toEqual(['Those foods were not deleted. Try again in a moment.', { variant: 'error' }]);
    expect(collectText(tree.toJSON()).join('')).toContain('2 selected');
  });

  test('a failed Undo of a bulk delete is said', async () => {
    mockRestoreFoodEntries.mockImplementation(() => Promise.reject(new Error('disk')));
    const tree = await mountDiary(two);
    await selectBoth(tree);
    await press(tree, 'Delete selected');
    const undo = mockToastShow.mock.calls.find(([m]) => m === '2 foods deleted.')[1].action.onPress;
    await act(async () => { await undo(); });
    expect(mockLogError).toHaveBeenCalledWith('DiaryScreen.undoDeleteSelected', expect.any(Error), { count: 2 });
    expect(lastToast()).toEqual(['Those foods were not brought back. Try again in a moment.', { variant: 'error' }]);
  });

  test('a move says "Moved 2 foods to Meal 2." and its Undo puts each row back', async () => {
    const tree = await mountDiary(two);
    await selectBoth(tree);
    await press(tree, 'Move to another meal');
    await press(tree, 'Move to Meal 2');
    expect(mockUpdateFoodEntries).toHaveBeenCalledTimes(1);
    const [msg, opts] = lastToast();
    expect(msg).toBe('Moved 2 foods to Meal 2.');
    expect(opts).toEqual(expect.objectContaining({ variant: 'undo', action: expect.objectContaining({ label: 'Undo' }) }));
    await act(async () => { await opts.action.onPress(); });
    const back = mockUpdateFoodEntries.mock.calls[1][1];
    expect(back.map((u) => [u.id, u.patch.mealSlot])).toEqual([['a', 'meal_1'], ['b', 'meal_1']]);
  });

  test('a failed move is logged and said', async () => {
    mockUpdateFoodEntries.mockImplementation(() => Promise.reject(new Error('disk')));
    const tree = await mountDiary(two);
    await selectBoth(tree);
    await press(tree, 'Move to another meal');
    await press(tree, 'Move to Meal 2');
    expect(mockLogError).toHaveBeenCalledWith('DiaryScreen.moveSelected', expect.any(Error), { count: 2, mealSlot: 'meal_2' });
    expect(lastToast()).toEqual(['Those foods were not moved. Try again in a moment.', { variant: 'error' }]);
  });
});

describe('item 7: the edit sheet\'s meal chips are the Diary\'s meals', () => {
  test('five meals per day: five chips, and the entry\'s old meal name kept', async () => {
    await AsyncStorage.setItem('@volyume_meals_per_day', '5');
    const tree = await mountDiary({ [TODAY]: [oats({ meal_slot: 'breakfast' })] });
    await openRow(tree, 'Porridge oats');
    const chips = [...new Set(pressable(tree, (l) => l.startsWith('Meal: ')).map((n) => n.props.accessibilityLabel))];
    expect(chips).toEqual(['Meal: Breakfast', 'Meal: Meal 1', 'Meal: Meal 2', 'Meal: Meal 3', 'Meal: Meal 4', 'Meal: Meal 5']);
  });
});

describe('item 10: an empty day keeps its one-tap chips for history in the old meal names', () => {
  test('Breakfast recents and yesterday\'s Breakfast are offered on Meal 1', async () => {
    mockGetSlotRecents.mockImplementation((userId, slot) => Promise.resolve(
      slot === 'breakfast' ? [{ food_ref: 'global:oats', last_quantity_g: 60, log_count: 9 }] : [],
    ));
    const tree = await mountDiary({ [TODAY]: [], [YESTERDAY]: [oats({ id: 'y1', entry_date: YESTERDAY, meal_slot: 'breakfast' })] });
    expect(textOf(tree)).toContain('Porridge oats · 60\u00a0g'); // the shipped look joins figure and unit with U+00A0
    expect(pressable(tree, (l) => l === 'Log Porridge oats, 60 grams').length).toBeGreaterThan(0);
    const copy = pressable(tree, (l) => l.startsWith("Yesterday's Meal 1, copy 1 food into Meal 1"))[0];
    expect(copy).toBeTruthy();
    await act(async () => { await copy.props.onPress(); });
    await flush();
    const written = mockLogFoodEntries.mock.calls[0][1];
    expect(written).toHaveLength(1);
    expect(written[0]).toEqual(expect.objectContaining({ mealSlot: 'meal_1', entryDate: TODAY, foodRef: 'global:oats' }));
  });

  test('an old meal with its own card today keeps its recents to itself', async () => {
    mockGetSlotRecents.mockImplementation((userId, slot) => Promise.resolve(
      slot === 'breakfast' ? [{ food_ref: 'global:oats', last_quantity_g: 60, log_count: 9 }] : [],
    ));
    const tree = await mountDiary({ [TODAY]: [oats({ id: 'b1', meal_slot: 'breakfast', food_ref: 'custom:loaf', quantity_g: 65, kcal: 166 })] });
    expect(textOf(tree)).toContain('Breakfast');
    expect(textOf(tree)).not.toContain('Porridge oats · 60 g');
  });

  test('the mapping follows the person\'s meals: Snacks is the fourth meal, never past the last', () => {
    expect(currentSlotForLegacy('breakfast', 4)).toBe('meal_1');
    expect(currentSlotForLegacy('lunch', 4)).toBe('meal_2');
    expect(currentSlotForLegacy('dinner', 4)).toBe('meal_3');
    expect(currentSlotForLegacy('snack', 4)).toBe('meal_4');
    expect(currentSlotForLegacy('snack', 3)).toBe('meal_3');
    expect(currentSlotForLegacy('preworkout', 4)).toBe('preworkout');
    expect(currentSlotForLegacy('meal_2', 4)).toBe('meal_2');
  });
});

// RE-POINTED (D231, app layout rework batch 3): the "Tick meals off..." hint
// caption is retired; what item 11 protects (nothing on a future day can be
// ticked off yet, so "mark eaten" is not offered there) now lives on the one
// planned-meals line: "Mark all eaten" is absent on a future day and present
// on today. The line's wording and the single-meal case are pinned in
// DiaryScreen.batch3Nutrition.test.js.
describe('item 11: a future day', () => {
  test('does not offer "Mark all eaten" and its planned rows read as planned', async () => {
    const tomorrow = shiftDate(TODAY, 1);
    const tree = await mountDiary({ [tomorrow]: [oats({ entry_date: tomorrow, is_planned: 1 })] }, { date: tomorrow });
    const text = textOf(tree);
    expect(text).not.toContain('Tick meals off');
    expect(text).not.toContain('Mark all eaten');
    expect(text).toContain('Planned');
  });

  test('today offers "Mark all eaten" with planned food', async () => {
    const tree = await mountDiary({ [TODAY]: [oats({ is_planned: 1 })] });
    expect(textOf(tree)).toContain('Mark all eaten');
  });
});

describe('item 12: a day named by its date shows it once', () => {
  test('four days ago: the date once; yesterday: "Yesterday" over its date', async () => {
    const past = shiftDate(TODAY, -4);
    const tree = await mountDiary({}, { date: past });
    const btn = pressable(tree, (l) => l.endsWith('Jump to a date'))[0];
    const shown = collectText(tree.toJSON()).filter((t) => /^(Mon|Tue|Wed|Thu|Fri|Sat|Sun) \d/.test(t));
    expect(shown).toHaveLength(1);
    expect(btn.props.accessibilityLabel).toBe(`${shown[0]}. Jump to a date`);
    const y = await mountDiary({}, { date: YESTERDAY });
    // RE-POINTED (founder ruling, 26 Dec 2026): any day but today draws its date alone; "Yesterday" is still spoken.
    const dated = collectText(y.toJSON()).filter((t) => /(Mon|Tue|Wed|Thu|Fri|Sat|Sun) \d/.test(t));
    expect(dated).toHaveLength(1);
    expect(dated[0]).toMatch(/^(Mon|Tue|Wed|Thu|Fri|Sat|Sun) \d/);
    expect(textOf(y)).not.toContain('Yesterday');
    expect(pressable(y, (l) => l.endsWith('Jump to a date'))[0].props.accessibilityLabel).toBe(`Yesterday, ${dated[0]}. Jump to a date`);
  });
});

// Founder ruling 26 Dec 2026: flat diary by default, grouping optional.
describe('the flat diary, the default', () => {
  const grouping = jest.requireActual('../../lib/food/diaryGrouping');
  const at = (h) => { const d = new Date(); d.setHours(h, 0, 0, 0); return d.getTime(); };
  // Out of order on purpose, across meals; the loaf was eaten first but added last, so it is last.
  const day = () => [
    oats({ id: 'late', meal_slot: 'meal_1', logged_at: at(12), quantity_g: 60 }),
    { ...oldLoaf, id: 'early', meal_slot: 'meal_3', eaten_at: at(7), logged_at: at(20), note: 'Toasted', weight_state: 'cooked' },
    oats({ id: 'plan', meal_slot: 'meal_2', logged_at: at(18), quantity_g: 150, is_planned: 1, kcal: 568 }),
  ];
  const rowLabels = (tree) => tree.root.findAll((n) => typeof n.type === 'string' && /Tap to edit\.$/.test(String(n.props?.accessibilityLabel ?? '')))
    .map((n) => n.props.accessibilityLabel);
  const drawn = (tree) => textOf(tree).replace(/\u00a0/g, ' ').split('\n');
  // RE-POINTED (founder ruling, 26 Dec 2026): the day card now draws its figures on an empty day too, so what is said
  // about the food list is read from its own stretch of the page, between its "Food" heading and "Water".
  const foodList = (words) => words.slice(words.indexOf('Food'), words.indexOf('Water'));

  beforeEach(async () => { mockGrouped = null; await grouping.refreshDiaryGrouping(); });
  afterEach(() => { mockGrouped = true; });

  test.each([['no preference', null], ['a stored meal count', '6']])('a person with %s gets one list, in the order added, with no meal in it', async (_, count) => {
    if (count) await AsyncStorage.setItem('@volyume_meals_per_day', count);
    const tree = await mountDiary({ [TODAY]: day() });
    const words = drawn(tree);
    expect(words).toContain('Food');
    expect(words.join('\n')).not.toMatch(/Meal \d|Meals$|Add another meal/m);
    expect(rowLabels(tree).map((l) => l.split(',')[0])).toEqual(['Porridge oats', 'Porridge oats', 'Seeded loaf']);
  });

  test('switched on, the same entries are in meal cards; off again, one list', async () => {
    await AsyncStorage.setItem(grouping.DIARY_GROUP_KEY, '1');
    const tree = await mountDiary({ [TODAY]: day() });
    expect(drawn(tree)).toEqual(expect.arrayContaining(['Meals', 'Meal 1', 'Meal 2', 'Meal 3']));
    const inMeals = rowLabels(tree).sort();
    expect(inMeals).toHaveLength(3);
    await act(async () => { await grouping.setDiaryGrouped(false); });
    expect(drawn(tree)).not.toContain('Meal 1');
    expect(rowLabels(tree).sort()).toEqual(inMeals);
  });

  test('a row draws the name, the amount and the number, and "Planned" for a planned food; the rest is spoken', async () => {
    const tree = await mountDiary({ [TODAY]: day() });
    const words = drawn(tree);
    expect(words).toEqual(expect.arrayContaining(['Seeded loaf', '65 g', '166', '60 g', '227', 'Planned · 150 g', '568', 'kcal']));
    expect(words.join('\n')).not.toMatch(/Home baked|Toasted|Cooked|166 kcal/);
    expect(rowLabels(tree)[2]).toMatch(/^Seeded loaf, 166 calories.*Home baked\. Weighed cooked\..*Toasted/);
  });

  test('withheld figures: no row figure, no unit, and none in a spoken label', async () => {
    const { getOpenEdPatternFlag } = require('../../lib/database');
    getOpenEdPatternFlag.mockResolvedValue({ id: 'flag' });
    const tree = await mountDiary({ [TODAY]: day() });
    getOpenEdPatternFlag.mockResolvedValue(false);
    const words = drawn(tree);
    expect(words).toEqual(expect.arrayContaining(['Seeded loaf', '65 g', 'Food']));
    for (const gone of ['166', '227', '568', 'kcal']) expect(words).not.toContain(gone);
    expect(tree.root.findAll((n) => n.props?.testID === 'flat-food-unit' && typeof n.type === 'string')).toHaveLength(0);
    expect(rowLabels(tree)).toHaveLength(3);
    rowLabels(tree).forEach((l) => expect(l).not.toMatch(/calories|protein|carbs|\bfat\b/));
  });

  test('an empty day says one quiet line and nothing about meals', async () => {
    const words = drawn(await mountDiary({ [TODAY]: [] }));
    expect(foodList(words)).toContain('Nothing logged yet.');
    expect(foodList(words)).not.toContain('kcal');
    expect(words.join('\n')).not.toMatch(/Meal \d|Add another meal/);
  });

  test('selecting offers no "Move"; grouped, it does', async () => {
    const moves = (tree) => pressable(tree, (l) => /^Move\b/.test(l));
    const flat = await mountDiary({ [TODAY]: day() });
    await longPressRow(flat, 'Seeded loaf');
    expect(textOf(flat)).toMatch(/1 selected/);
    expect(moves(flat)).toHaveLength(0);
    mockGrouped = true;
    const inMeals = await mountDiary({ [TODAY]: day() });
    await longPressRow(inMeals, 'Seeded loaf');
    expect(moves(inMeals).length).toBeGreaterThan(0);
  });

  test('"Log food" carries the meal the time of day gives, over the person\'s own count; a past day, the first', async () => {
    await AsyncStorage.setItem('@volyume_meals_per_day', '6');
    const { inferMealSlotForHour } = require('../../lib/food/mealSlots');
    const keys = ['meal_1', 'meal_2', 'meal_3', 'meal_4', 'meal_5', 'meal_6'];
    const open = async (date) => {
      const nav = makeNav();
      let tree;
      mockGetFoodEntriesForDay.mockImplementation(() => Promise.resolve([]));
      await act(async () => { tree = create(<DiaryScreen navigation={nav} route={{ params: { date } }} />); });
      await flush();
      const btn = pressable(tree, (l) => l === 'Log food')[0];
      expect(btn).toBeTruthy();
      await act(async () => { btn.props.onPress(); });
      return nav.navigate.mock.calls.find(([s]) => s === 'FoodSearch')[1].mealSlot;
    };
    expect(await open(TODAY)).toBe(inferMealSlotForHour(new Date().getHours(), keys));
    expect(await open(YESTERDAY)).toBe('meal_1');
  });

  test('a quick add with no amount has no second line', async () => {
    const quick = oats({ id: 'q', food_ref: 'quick:1', note: 'Work lunch', quantity_g: 0, kcal: 640, logged_at: 1 });
    const words = drawn(await mountDiary({ [TODAY]: [quick] }));
    expect(words).toEqual(expect.arrayContaining(['Work lunch', '640']));
    expect(foodList(words)).toContain('Work lunch');
    expect(foodList(words).join('\n')).not.toMatch(/^\d+ g$/m);
  });

  // Founder ruling 26 Dec 2026: "You should be able to reorder!!"
  const rowOf = (tree, name) => tree.root.findAll((n) => typeof n.type === 'string' && String(n.props?.accessibilityLabel ?? '').startsWith(`${name}, `))[0];
  const three = () => [
    oats({ id: 'a', logged_at: 10 }), { ...oldLoaf, id: 'b', meal_slot: 'meal_3', logged_at: 20 }, oats({ id: 'c', food_ref: 'quick:1', note: 'Shake', logged_at: 30 }),
  ];
  const order = (tree) => tree.root.findAll((n) => typeof n.type === 'string' && /Tap to (edit|toggle)\.$/.test(String(n.props?.accessibilityLabel ?? '')))
    .map((n) => n.props.accessibilityLabel.split(',')[0]).filter((l) => !l.startsWith('All of'));

  test('"Move up" moves a food one place at once, and stores only the places', async () => {
    const tree = await mountDiary({ [TODAY]: three() });
    expect(rowOf(tree, 'Porridge oats').props.accessibilityActions.map((a) => a.name)).toEqual(['delete', 'select', 'moveDown']);
    expect(rowOf(tree, 'Shake').props.accessibilityActions.map((a) => a.name)).toEqual(['delete', 'select', 'moveUp']);
    await act(async () => { rowOf(tree, 'Shake').props.onAccessibilityAction({ nativeEvent: { actionName: 'moveUp' } }); });
    expect(order(tree)).toEqual(['Porridge oats', 'Shake', 'Seeded loaf']);
    expect(mockSetFoodEntryOrder).toHaveBeenCalledWith('u1', [{ id: 'c', sortIndex: 20 }, { id: 'b', sortIndex: 30 }]);
    expect(mockUpdateFoodEntry).not.toHaveBeenCalled();
    expect(mockToastShow).not.toHaveBeenCalled();
  });

  test('a hold on any row picks it up, handles show only while selecting, and a drag is stored; in a meal it stays in the meal', async () => {
    const DragReorderList = require('../../components/DragReorderList').default;
    const tree = await mountDiary({ [TODAY]: three() });
    // CHANGED BEHAVIOUR (founder ruling 26 Dec 2026: reordering is one gesture): the list can be dragged at once, by its rows.
    expect(tree.root.findByType(DragReorderList).props).toEqual(expect.objectContaining({ wholeRow: true, showHandles: false }));
    await act(async () => { const l = tree.root.findByType(DragReorderList); l.props.onHold(l.props.items[1]); });
    expect(textOf(tree)).toContain('1 selected');
    const list = tree.root.findByType(DragReorderList);
    expect(list.props.showHandles).toBe(true);
    await act(async () => { list.props.onReorder([...list.props.items].reverse()); });
    expect(order(tree)).toEqual(['Shake', 'Seeded loaf', 'Porridge oats']);
    mockGrouped = true;
    const inMeals = await mountDiary({ [TODAY]: three() });
    await longPressRow(inMeals, 'Porridge oats');
    expect(inMeals.root.findAllByType(DragReorderList).map((l) => l.props.items.map((e) => e.id)).filter((ids) => ids.length)).toEqual([['a', 'c'], ['b']]);
  });

  test('an order that cannot be stored says so and goes back', async () => {
    const tree = await mountDiary({ [TODAY]: three() });
    mockSetFoodEntryOrder.mockRejectedValueOnce(new Error('disk'));
    await act(async () => { rowOf(tree, 'Shake').props.onAccessibilityAction({ nativeEvent: { actionName: 'moveUp' } }); });
    await flush();
    expect(lastToast()[0]).toBe('The new order was not saved. Try again in a moment.');
    expect(order(tree)).toEqual(['Porridge oats', 'Seeded loaf', 'Shake']);
  });

  test('"Select all" takes every food of the person\'s own, not a followed tracker\'s; "Select none" keeps selecting', async () => {
    const synced = oats({ id: 's', food_ref: 'quick:sync:cronometer', note: 'Cronometer', logged_at: 5 });
    const tree = await mountDiary({ [TODAY]: [synced, ...three()] });
    await longPressRow(tree, 'Seeded loaf');
    await press(tree, 'Select all');
    expect(textOf(tree)).toContain('3 selected');
    await press(tree, 'Select none');
    expect(textOf(tree)).toContain('Tap foods to select them');
    await press(tree, 'Select all');
    await press(tree, 'Delete selected');
    expect(mockDeleteFoodEntries.mock.calls[0][1].slice().sort()).toEqual(['a', 'b', 'c']);
  });

  test('grouped, a meal\'s name takes the whole meal in and out while selecting', async () => {
    mockGrouped = true;
    const tree = await mountDiary({ [TODAY]: three() });
    expect(pressable(tree, (l) => l.startsWith('All of Meal 1'))).toHaveLength(0);
    await longPressRow(tree, 'Seeded loaf');
    const meal = () => pressable(tree, (l) => l.startsWith('All of Meal 1, 2 foods.'))[0];
    await act(async () => { meal().props.onPress(); });
    expect(textOf(tree)).toContain('3 selected');
    await act(async () => { meal().props.onPress(); });
    expect(textOf(tree)).toContain('1 selected');
  });

  test('an edit says what it changed, and its Undo writes the entry back', async () => {
    const tree = await mountDiary({ [TODAY]: [oldLoaf] });
    await openRow(tree, 'Seeded loaf');
    await typeAmount(tree, '130');
    await press(tree, 'Save changes');
    const [words, opts] = lastToast();
    expect(words).toBe('Seeded loaf changed to 130 g.');
    await act(async () => { await opts.action.onPress(); });
    expect(mockUpdateFoodEntry.mock.calls[1][2]).toEqual(expect.objectContaining({ quantityG: 65, kcal: 166 }));
  });

  test('a newer edit takes the older toast away, and an old Undo never overwrites it', async () => {
    const tree = await mountDiary({ [TODAY]: [oldLoaf] });
    await openRow(tree, 'Seeded loaf');
    await typeAmount(tree, '130');
    await press(tree, 'Save changes');
    const [, first] = lastToast();
    mockToastHide.mockClear();
    await openRow(tree, 'Seeded loaf');
    await typeAmount(tree, '200');
    await press(tree, 'Save changes');
    expect(mockToastHide).toHaveBeenCalledWith(first.key);
    expect(lastToast()[1].key).toBe(first.key);
    const written = mockUpdateFoodEntry.mock.calls.length;
    await act(async () => { await first.action.onPress(); });
    expect(mockUpdateFoodEntry).toHaveBeenCalledTimes(written);
    expect(lastToast()[0]).toBe('Seeded loaf has changed since, so it was left as it is.');
  });

  test('a reorder drops a load already reading the old order, and reads the day again once it is stored', async () => {
    const tree = await mountDiary({ [TODAY]: three() });
    let answer;
    mockGetFoodEntriesForDay.mockImplementation((u, d) => (d === TODAY ? new Promise((r) => { answer = () => r(three()); }) : Promise.resolve([])));
    await act(async () => { mockFeed.listeners.forEach((fn) => fn({ entryDate: TODAY })); await new Promise((r) => setTimeout(r, DIARY_CHANGE_DEBOUNCE_MS + 30)); });
    expect(answer).toBeTruthy();
    const old = answer;
    await act(async () => { rowOf(tree, 'Shake').props.onAccessibilityAction({ nativeEvent: { actionName: 'moveUp' } }); });
    const readsBefore = mockGetFoodEntriesForDay.mock.calls.length;
    await act(async () => { old(); });
    await flush();
    expect(order(tree)).toEqual(['Porridge oats', 'Shake', 'Seeded loaf']);
    expect(mockGetFoodEntriesForDay.mock.calls.length).toBeGreaterThanOrEqual(readsBefore);
    expect(answer).not.toBe(old); // asked again after the write
  });

  describe('a planned food on its own', () => {
    const plan = () => oats({ id: 'p1', is_planned: 1, logged_at: 1 });
    test('one tap marks it eaten, and Undo plans it again', async () => {
      const tree = await mountDiary({ [TODAY]: [plan(), oldLoaf] });
      expect(tree.root.findAll((n) => n.props?.testID === 'entry-mark-eaten-l1')).toHaveLength(0);
      const btn = tree.root.findAll((n) => n.props?.testID === 'entry-mark-eaten-p1' && typeof n.props.onPress === 'function')[0];
      await act(async () => { await btn.props.onPress(); });
      expect(mockConfirmPlannedEntry).toHaveBeenCalledWith('u1', 'p1');
      const [words, opts] = lastToast();
      expect(words).toBe('Porridge oats marked as eaten.');
      await act(async () => { await opts.action.onPress(); });
      expect(mockUnconfirmPlannedEntry).toHaveBeenCalledWith('u1', 'p1');
    });
    test('a day to come offers no such button', async () => {
      const tomorrow = shiftDate(TODAY, 1);
      const tree = await mountDiary({ [tomorrow]: [{ ...plan(), entry_date: tomorrow }] }, { date: tomorrow });
      expect(textOf(tree)).toContain('Porridge oats');
      expect(tree.root.findAll((n) => n.props?.testID === 'entry-mark-eaten-p1')).toHaveLength(0);
    });
  });

  describe('"Copy yesterday" on an empty day', () => {
    const button = (tree) => tree.root.findAll((n) => n.props?.testID === 'diary-copy-yesterday' && typeof n.props.onPress === 'function' && n.props.accessibilityLabel);
    test.each([['today', 0], ['a past day', -3], ['a day to come', 2]])('%s: one tap copies the day before', async (_, offset) => {
      const date = shiftDate(TODAY, offset);
      const before = shiftDate(date, -1);
      const tree = await mountDiary({ [before]: [oats({ entry_date: before })] }, { date });
      expect(textOf(tree)).toMatch(/Nothing logged yet\.[\s\S]*Copy yesterday/);
      expect(textOf(tree).split('Copy yesterday')).toHaveLength(2); // said once
      await act(async () => { await button(tree)[0].props.onPress(); });
      expect(mockLogFoodEntries.mock.calls.at(-1)[1].map((e) => [e.foodRef, e.entryDate])).toEqual([['global:oats', date]]);
    });
    test('nothing to copy, or a day already started: no button', async () => {
      expect(button(await mountDiary({ [TODAY]: [] }))).toHaveLength(0);
      expect(textOf(await mountDiary({ [YESTERDAY]: [oats({ entry_date: YESTERDAY })], [TODAY]: [oldLoaf] }))).not.toContain('Copy yesterday');
    });
  });

  test('the same food and amount in another hidden meal is not copied again; another amount is', async () => {
    const y = (over) => oats({ entry_date: YESTERDAY, meal_slot: 'meal_1', ...over });
    const same = await mountDiary({ [YESTERDAY]: [y({ id: 'y1' })], [TODAY]: [oats({ meal_slot: 'meal_4' })] });
    expect(textOf(same)).not.toContain('Add the rest of yesterday');
    const more = await mountDiary({ [YESTERDAY]: [y({ id: 'y1' }), y({ id: 'y2', quantity_g: 90 })], [TODAY]: [oats({ meal_slot: 'meal_4' })] });
    const door = pressable(more, (l) => l.startsWith('Add the foods you ate yesterday'))[0];
    await act(async () => { await door.props.onPress(); });
    expect(mockLogFoodEntries.mock.calls.at(-1)[1].map((e) => e.quantityG)).toEqual([90]);
  });

  test('a copy\'s Undo leaves a copied food the person has changed since, and says so', async () => {
    const tree = await mountDiary({ [YESTERDAY]: [oats({ entry_date: YESTERDAY }), { ...oldLoaf, entry_date: YESTERDAY }] });
    await act(async () => { await pressable(tree, (l) => l === 'Copy everything you ate yesterday into this day')[0].props.onPress(); });
    const [, opts] = lastToast();
    mockChangedSince.set('copied-1', { id: 'copied-1', deleted_at: null, quantity_g: 999 });
    await act(async () => { await opts.action.onPress(); });
    mockChangedSince.clear();
    expect(mockDeleteFoodEntries.mock.calls.at(-1)[1]).toEqual(['copied-2']);
    expect(lastToast()[0]).toBe('1 food you changed was kept.');
  });

  test('with nothing selected every action is off; saving a meal can be undone', async () => {
    const tree = await mountDiary({ [TODAY]: three() });
    await longPressRow(tree, 'Seeded loaf');
    const save = () => pressable(tree, (l) => /save.*meal/i.test(l))[0];
    expect(save().props.disabled).toBeFalsy();
    await press(tree, 'Select all');
    await press(tree, 'Select none');
    expect(save().props.disabled).toBe(true);
    expect(save().props.accessibilityState).toEqual({ disabled: true });
    await press(tree, 'Select all');
    await act(async () => { save().props.onPress(); });
    const field = tree.root.findAll((n) => typeof n.props?.onChangeText === 'function')[0];
    await act(async () => { field.props.onChangeText('Usual'); });
    await act(async () => { await pressable(tree, (l) => /^Save/.test(l)).at(-1).props.onPress(); });
    await flush();
    const [words, opts] = lastToast();
    expect(words).toBe('"Usual" is in Saved meals.');
    await act(async () => { await opts.action.onPress(); });
    expect(mockDeleteSavedMeal).toHaveBeenCalledWith('u1', 'meal-9');
  });

  describe('the pinned line', () => {
    const bar = (tree) => tree.root.findAll((n) => n.props?.testID === 'pinned-day-summary' && typeof n.type === 'string')[0] ?? null;
    const scroll = async (tree, y) => {
      const list = tree.root.findAll((n) => typeof n.props?.onContentSizeChange === 'function' && typeof n.props?.onScroll === 'function')[0];
      await act(async () => { list.props.onScroll({ nativeEvent: { contentOffset: { y } } }); });
    };
    const layOut = async (tree) => {
      const summary = tree.root.findByType(require('../../components/food/NutritionSummary').default);
      const layouts = [];
      for (let n = summary.parent; n; n = n.parent) if (typeof n.type === 'string' && n.props?.onLayout) layouts.push(n);
      await act(async () => { layouts.reverse().forEach((n) => n.props.onLayout({ nativeEvent: { layout: { x: 0, y: 40, width: 300, height: 200 } } })); });
    };
    const rollup = { user_id: 'u1', entry_date: TODAY, kcal_total: 600, protein_g: 40, carbs_g: 10, fat_g: 10, entries_count: 1 };

    test('shows once the summary has gone: what is left of the energy and the protein', async () => {
      mockGetRollupForDay.mockResolvedValue(rollup);
      const tree = await mountDiary({ [TODAY]: three() });
      await layOut(tree);
      expect(bar(tree)).toBeNull();
      await scroll(tree, 900);
      expect(collectText(bar(tree)).join(' ').replace(/\u00a0/g, ' ')).toMatch(/2,000 kcal (left|remaining).*Protein 140 g to go/);
      await scroll(tree, 0);
      expect(bar(tree)).toBeNull();
    });

    test('is not there while the figures are withheld', async () => {
      const { getOpenEdPatternFlag } = require('../../lib/database');
      getOpenEdPatternFlag.mockResolvedValue({ id: 'flag' });
      mockGetRollupForDay.mockResolvedValue(rollup);
      const tree = await mountDiary({ [TODAY]: three() });
      getOpenEdPatternFlag.mockResolvedValue(false);
      await layOut(tree);
      await scroll(tree, 900);
      expect(bar(tree)).toBeNull();
    });
  });
});
