/**
 * Mounted coverage for the Nutrition tab's layout rework (D231, app layout
 * rework, batch 3: "the diary comes first"; docs/app-rework-2026-10/SPEC.md).
 *
 * RE-PINNED for LOC-852 (the redesign ships ON in 4.0.0): the calorie card is
 * the redesigned NutritionSummary, not MacroRings. Once anything is logged it is
 * the compact day panel (calories left, and the protein, carbs and fat left);
 * one tap on it opens the full panel, which carries "of N kcal", a By meal
 * button (the by-meal breakdown) and a "Nutrition targets" button (the target
 * door), with the "Targets updated. See why" chip as the panel's footer. Every
 * behaviour below is the same (the destinations, the conditions, the 48 dp
 * targets, the labels); only the look it is reached through changed. The text
 * helpers read the shared Text's no-break space between a figure and its unit
 * ("600\u00a0kcal") as a plain space.
 *
 * What this suite pins, and why each pin is written to fail:
 *
 *  1. THE TARGET IS A BUTTON. Tapping "of N kcal" on the calorie card opens
 *     Nutrition targets (the same ProfileTab > NutritionTargets door Day tools
 *     used). It is its own pressable with a role and a spoken label, separate
 *     from the card's own tap (the by-meal breakdown), and it is not there in
 *     totals-only mode or with no targets. Against the old screen "of N kcal"
 *     was plain text, so there is no such button.
 *  2. THE CHIP IS INSIDE THE CARD. "Targets updated. See why" is a descendant
 *     of the calorie card (MacroRings), with the same condition (a coach-
 *     applied change inside seven days, coaching set up), the same destination
 *     (CoachOutput for that week) and a 48 dp height. Against the old screen
 *     it was a sibling ABOVE the card.
 *  3. ONE PLANNED-MEALS LINE. "3 planned meals · Mark all eaten · Clear",
 *     "1 planned meal" for one, at the top of the meals; no "Mark all eaten"
 *     on a future day; it replaces the bottom banner and both hint captions.
 *     Against the old screen the banner read "N planned meals for this day."
 *     at the foot and a hint caption stood above the meals.
 *  4. THE ORDER. Day picker, calorie card, planned line, meals, Add another
 *     meal, Water, tools, offer.
 *  5. TOOLS. Meal builder and Higher-calorie day (the ED/floor gate is
 *     unchanged); no "Copy yesterday" row; Day tools holds only Copy from
 *     another day and Meals.
 *  6. ONE OFFER, BELOW THE TOOLS. The meal-reminder offer, else the barcode-
 *     fixes offer, never both; the reminder offer still hides under calm mode
 *     and under an open ED flag (its gate is the lib's, untouched).
 *
 * Harness conventions are those of DiaryScreen.foodLevelUp.test.js.
 */
// These suites are about the diary grouped by meal, so they run with its switch on (founder ruling 26 Dec 2026: flat diary by default, grouping optional).
jest.mock('../../lib/food/diaryGrouping', () => ({ ...jest.requireActual('../../lib/food/diaryGrouping'), isDiaryGrouped: () => true }));
import fs from 'fs';
import path from 'path';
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

jest.mock('../../components/AppAlert', () => ({
  appAlert: jest.fn(),
  AppAlertHost: () => null,
}));

const mockGetFoodEntriesForDay = jest.fn(() => Promise.resolve([]));
const mockConfirmPlannedDay = jest.fn(() => Promise.resolve(0));
const mockClearPlannedDay = jest.fn(() => Promise.resolve());
const mockGetRecentIntakeSummary = jest.fn(() => Promise.resolve({ daysLogged: 3 }));
const mockGetRecentLoggedDays = jest.fn(() => Promise.resolve([]));
// The day's rollup is the plain sum of its eaten (not planned) entries, as the
// database stores it, so a day with food logged reads as "logged" on the card
// (flag on, the day panel is the compact form once anything is logged).
const mockGetRollupForDay = jest.fn(async (userId, date) => {
  const eaten = (await mockGetFoodEntriesForDay(userId, date)).filter((e) => !e.is_planned);
  if (!eaten.length) return null;
  const sum = (k) => eaten.reduce((a, e) => a + (e[k] || 0), 0);
  return {
    user_id: userId, entry_date: date, kcal_total: sum('kcal'), protein_g: sum('protein_g'),
    carbs_g: sum('carbs_g'), fat_g: sum('fat_g'), fibre_g: sum('fibre_g'),
  };
});

jest.mock('../../lib/food/db', () => ({
  getFoodEntriesForDay: (...a) => mockGetFoodEntriesForDay(...a),
  getRecentLoggedDays: (...a) => mockGetRecentLoggedDays(...a),
  getRecentIntakeSummary: (...a) => mockGetRecentIntakeSummary(...a),
  deleteFoodEntry: jest.fn(() => Promise.resolve(true)),
  restoreFoodEntry: jest.fn(() => Promise.resolve()),
  updateFoodEntry: jest.fn(() => Promise.resolve()),
  getRollupForDay: (...a) => mockGetRollupForDay(...a),
  applyCuratedMealToDiary: jest.fn(() => Promise.resolve()),
  adjustWaterMl: jest.fn(() => Promise.resolve(0)),
  getWater: jest.fn(() => Promise.resolve(0)),
  createSavedMeal: jest.fn(() => Promise.resolve()),
  confirmPlannedDay: (...a) => mockConfirmPlannedDay(...a),
  clearPlannedDay: (...a) => mockClearPlannedDay(...a),
  getSlotRecents: jest.fn(() => Promise.resolve([])),
  logFoodEntry: jest.fn(() => Promise.resolve('entry-new')),
  logFoodEntries: jest.fn(async (userId, entries) => entries.map((_, i) => `copied-${i + 1}`)),
  deleteFoodEntries: jest.fn(() => Promise.resolve(2)),
  isLoggableFoodEntry: jest.fn(() => true),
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

const mockSaveNutritionTargets = jest.fn(() => Promise.resolve('nt-own'));
const mockGetNutritionTargets = jest.fn(() => Promise.resolve(null));
const mockGetOpenEdPatternFlag = jest.fn(() => Promise.resolve(false));
const mockGetLatestCoachOutput = jest.fn(() => Promise.resolve(null));
jest.mock('../../lib/database', () => ({
  getNutritionTargets: (...a) => mockGetNutritionTargets(...a),
  getOpenEdPatternFlag: (...a) => mockGetOpenEdPatternFlag(...a),
  getLatestBodyWeight: jest.fn(() => Promise.resolve(null)),
  getLatestBodyComposition: jest.fn(() => Promise.resolve(null)),
  getLatestCoachOutput: (...a) => mockGetLatestCoachOutput(...a),
  saveNutritionTargets: (...a) => mockSaveNutritionTargets(...a),
}));

import DiaryScreen from '../DiaryScreen';
import OwnTargetsSheet from '../../components/food/OwnTargetsSheet';
import NutritionSummary from '../../components/food/NutritionSummary';
import useAppStore from '../../store/useAppStore';
import { isoDate, shiftDate } from '../../lib/food/diaryDates';
import { touchTarget } from '../../styles/layout';
import { WELLBEING_KEY } from '../../lib/wellbeing';
import { MEAL_REMINDER_OFFER_DISMISSED_KEY_FOR } from '../../lib/food/mealReminderOffer';

const TODAY = isoDate(new Date());
const TOMORROW = shiftDate(TODAY, 1);
const BARCODE_OFFER_PENDING_KEY = '@volyume_scan_chain_completed_v1'; // writeback.js CHAIN_DONE_KEY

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
const planned = (id, slot, date = TODAY) => entry({ id, meal_slot: slot, entry_date: date, is_planned: 1 });

function dayWith(byDate) {
  mockGetFoodEntriesForDay.mockImplementation((userId, date) => Promise.resolve(byDate[date] ?? []));
}

const mockParentNavigate = jest.fn();
const mockNavigate = jest.fn();
function makeNav() {
  return {
    navigate: mockNavigate,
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

// LOC-945: every Diary a test mounts is unmounted when that test ends. They were left mounted, and a mounted Diary
// stays subscribed to the store, so each `beforeEach` store write re-rendered every Diary the earlier tests had left
// and re-ran its day load: the cost of a test grew with its position in the file. On a slow host a test then ran past
// Jest's 5000 ms and the next ones failed on the screen the timed-out test was still driving.
const mountedDiaries = new Set();

async function mountDiary(params = {}) {
  let tree;
  await act(async () => {
    tree = create(<DiaryScreen navigation={makeNav()} route={{ params }} />);
  });
  mountedDiaries.add(tree);
  await flush();
  return tree;
}

afterEach(async () => {
  const trees = [...mountedDiaries];
  mountedDiaries.clear();
  await act(async () => { trees.forEach((t) => t.unmount()); });
});

const byLabel = (tree, label) => tree.root.findAll(
  (n) => n.props?.accessibilityLabel === label && typeof n.props?.onPress === 'function',
  { deep: false },
);
// The date: a hold on it opens Copy from another day.
const dateHold = (tree) => tree.root.findAll(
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
const textOf = (tree) => collectText(tree.toJSON()).join('\n').replace(/\u00a0/g, ' ');

function flattenStyle(style) {
  if (!style) return {};
  if (Array.isArray(style)) return Object.assign({}, ...style.map(flattenStyle));
  return typeof style === 'object' ? style : {};
}


beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
  // Usability round one (F2-8): the one-time dietary question sits at the top of the tab until answered; every suite
  // below tests the page without it, and its own describe clears this marker.
  await AsyncStorage.setItem('@volyume_dietary_asked_u1', 'later');
  mockGetFoodEntriesForDay.mockImplementation(() => Promise.resolve([]));
  mockGetNutritionTargets.mockResolvedValue(targets);
  mockGetOpenEdPatternFlag.mockResolvedValue(false);
  mockGetLatestCoachOutput.mockResolvedValue(null);
  mockGetRecentIntakeSummary.mockResolvedValue({ daysLogged: 3 });
  mockGetRecentLoggedDays.mockResolvedValue([]);
  mockConfirmPlannedDay.mockResolvedValue(0);
  useAppStore.setState({
    user: { id: 'u1', email: 't@e.com', isLocal: false },
    session: { user: { id: 'u1' } },
    tier: 'pro',
    firstRunComplete: true,
    userProfile: { firstName: 'Test', goal: 'lean_gain', trainingFocus: 'hypertrophy', units: 'metric', sex: 'female' },
  });
});

// LOC-1002: load DiaryScreen and the modules it requires lazily here, while Jest
// collects the file, not inside the first test's budget. The first mount took 2.5 s cold against the 5 s default.
// After every mock and fixture above, so the screen sees the same modules a
// test would (src/__tests__/mountGuards.js).
const { preloadModuleGraph } = require('../../__tests__/mountGuards');
preloadModuleGraph(require.resolve('../DiaryScreen'));

describe('the calorie card: its target is a button of its own', () => {
  // Flag on: with food logged the card is the compact day panel; this opens it
  // to the full panel (the one tap on the panel), which is where the target
  // line and the target button live.
  const openFullPanel = async (tree) => {
    expect(tree.root.findAllByProps({ testID: 'nutrition-summary-compact' }).length).toBeGreaterThan(0);
    const open = tree.root.findAll(
      (n) => n.props?.accessibilityHint === 'Opens the full summary' && typeof n.props?.onPress === 'function',
    )[0];
    await act(async () => { open.props.onPress(); });
    expect(tree.root.findAllByProps({ testID: 'nutrition-summary-full' }).length).toBeGreaterThan(0);
  };

  // RE-WRITTEN (LOC-865 piece 8, the approved Diary frame and the owner's brief: the empty summary carries no extra
  // "Nutrition targets" action): the summary panel is only the ring, the figure and the bars, and "Nutrition
  // targets" is a hairline row after the tools. What the old test protected still holds: it opens Nutrition targets
  // in this tab, with coaching set up, and it is a control of its own, separate from the by-meal button.
  test('the summary carries no target action; "Nutrition targets" is a row after the tools, separate from the card\'s By meal breakdown', async () => {
    dayWith({ [TODAY]: [entry()] });
    const tree = await mountDiary();
    // The compact panel does not say the target; the full one does, and neither holds a target button.
    expect(textOf(tree)).not.toContain('of 2,600 kcal');
    await openFullPanel(tree);
    expect(byLabel(tree, 'Target 2,600 calories. Open nutrition targets.')).toHaveLength(0);
    expect(textOf(tree)).toContain('of 2,600 kcal');
    const matches = byLabel(tree, 'Nutrition targets');
    expect(matches).toHaveLength(1);
    const target = matches[0];
    await act(async () => { target.props.onPress(); });
    // RE-ANCHORED (route; founder review 26 Dec 2026): opened in the Nutrition tab's own stack, so that tab stays lit.
    expect(mockNavigate).toHaveBeenCalledWith('NutritionTargets');
    expect(mockParentNavigate).not.toHaveBeenCalled();
    // It did not open the by-meal sheet: its header is not on screen (the "By meal"
    // button of the full panel is the only "By meal" there is).
    expect(textOf(tree).split('By meal')).toHaveLength(2);

    // The card's own by-meal button is a different element and still opens the breakdown.
    const byMeal = byLabel(tree, "Show the day's breakdown by meal");
    expect(byMeal).toHaveLength(1);
    expect(byMeal[0]).not.toBe(target);
    await act(async () => { byMeal[0].props.onPress(); });
    expect(textOf(tree).split('By meal')).toHaveLength(3);
    expect(mockNavigate).toHaveBeenCalledTimes(1);
  });

  // LOC-865 piece 8, acceptance: "remaining kcal, protein, carbs and fat shown as numbers on a realistically
  // populated day, pinned by test", with the meals as compact rows (F-265). Nine foods in three meals; the figures
  // are the target less what was eaten, each with its label, and not unlabelled bars.
  test('a populated day (three meals, nine foods): the summary states kcal, protein, carbs and fat remaining as numbers, and the meals are compact rows', async () => {
    const f = (id, slot, over) => entry({ id, meal_slot: slot, ...over });
    dayWith({ [TODAY]: [
      f('a1', 'meal_1', { food_ref: 'global:oats', quantity_g: 70, kcal: 265, protein_g: 9, carbs_g: 47, fat_g: 5 }),
      f('a2', 'meal_1', { food_ref: 'global:eggs', quantity_g: 120, kcal: 157, protein_g: 15, carbs_g: 1, fat_g: 11 }),
      f('a3', 'meal_1', { food_ref: 'global:banana', quantity_g: 100, kcal: 89, protein_g: 1, carbs_g: 23, fat_g: 0 }),
      f('b1', 'meal_2', { food_ref: 'global:chicken', quantity_g: 160, kcal: 264, protein_g: 50, carbs_g: 0, fat_g: 6 }),
      f('b2', 'meal_2', { food_ref: 'global:rice', quantity_g: 180, kcal: 234, protein_g: 5, carbs_g: 50, fat_g: 1 }),
      f('b3', 'meal_2', { food_ref: 'global:veg', quantity_g: 150, kcal: 53, protein_g: 4, carbs_g: 9, fat_g: 1 }),
      f('c1', 'meal_3', { food_ref: 'global:salmon', quantity_g: 150, kcal: 312, protein_g: 36, carbs_g: 0, fat_g: 20 }),
      f('c2', 'meal_3', { food_ref: 'global:potato', quantity_g: 180, kcal: 207, protein_g: 4, carbs_g: 47, fat_g: 1 }),
      f('c3', 'meal_3', { food_ref: 'global:broccoli', quantity_g: 130, kcal: 44, protein_g: 4, carbs_g: 9, fat_g: 1 }),
    ] });
    const tree = await mountDiary();
    expect(tree.root.findAllByProps({ testID: 'nutrition-summary-compact' }).length).toBeGreaterThan(0);
    const text = textOf(tree);
    // Eaten: 1,625 kcal, 128 g protein, 186 g carbs, 46 g fat. Remaining = target less eaten, with its label.
    const T = targets;
    // LOC-1018 (N6): the number alone, then the unit with its word as one regular label.
    expect(text.split('\n')).toEqual(expect.arrayContaining([String(T.targetKcal - 1625), 'kcal remaining']));
    expect(text).toContain(`Protein`);
    expect(text).toContain(`${Math.round(T.proteinG - 128)} g to go`);
    expect(text).toContain(`${Math.round(T.carbsG - 186)} g to go`);
    expect(text).toContain(`${Math.round(T.fatG - 46)} g to go`);
    // RE-ANCHORED (founder ruling, 26 Dec 2026): each meal is a card, "Add food" once in it; a food is two lines, its energy alone
    // on the right; the meal's energy is alone too, with one line of macros under its name.
    // RE-ANCHORED (founder ruling 26 Dec 2026, diary rebuild): a food's figure is the number alone.
    expect(byLabel(tree, 'Add food to Meal 1')).toHaveLength(1);
    expect(byLabel(tree, 'Add food to Meal 3')).toHaveLength(1);
    expect(text.split('\n')).toEqual(expect.arrayContaining(['265', '70 g', '511 kcal', 'P 25 g · C 71 g · F 16 g']));
  });

  test('the empty day shows no target action in the summary either (the owner\'s build 11 screenshot)', async () => {
    dayWith({});
    const tree = await mountDiary();
    expect(tree.root.findAllByProps({ testID: 'nutrition-summary-full' }).length).toBeGreaterThan(0);
    expect(byLabel(tree, 'Target 2,600 calories. Open nutrition targets.')).toHaveLength(0);
    expect(byLabel(tree, 'Nutrition targets')).toHaveLength(1);
  });

  test('the target is not a button in totals-only mode (coaching not set up)', async () => {
    useAppStore.setState({ userProfile: { firstName: 'Test', coachingDeferred: true, units: 'metric' } });
    dayWith({ [TODAY]: [entry()] });
    const tree = await mountDiary();
    expect(tree.root.findAllByProps({ testID: 'macro-target' })).toHaveLength(0);
    expect(byLabel(tree, 'Target 2,600 calories. Open nutrition targets.')).toHaveLength(0);
    // LOC-1119 (D2): the totals form of the one approved panel; it has no target to press or to name.
    expect(tree.root.findAllByProps({ testID: 'nutrition-summary-totals' }).length).toBeGreaterThan(0);
    expect(textOf(tree)).not.toContain('of 2,600 kcal');
  });

  test('the target is not a button when there are no targets yet (the empty state has its own button)', async () => {
    mockGetNutritionTargets.mockResolvedValue(null);
    dayWith({ [TODAY]: [entry()] });
    const tree = await mountDiary();
    expect(tree.root.findAllByProps({ testID: 'macro-target' })).toHaveLength(0);
    expect(byLabel(tree, 'Target 2,600 calories. Open nutrition targets.')).toHaveLength(0);
    expect(byLabel(tree, 'Set nutrition targets')).toHaveLength(1);
  });
});

describe('the "Targets updated. See why" chip sits inside the card', () => {
  const recent = { weekStart: '2026-10-12', appliedAdjustments: { calories: { appliedAt: Date.now() - 60 * 1000 } } };
  const chipLabel = 'Targets updated. See why.';

  test('inside the day panel (NutritionSummary\'s footer), to that week\'s decision, 48 dp tall', async () => {
    mockGetLatestCoachOutput.mockResolvedValue(recent);
    dayWith({ [TODAY]: [entry()] });
    const tree = await mountDiary();
    const card = tree.root.findByType(NutritionSummary);
    const inside = card.findAll((n) => n.props?.accessibilityLabel === chipLabel && typeof n.props?.onPress === 'function', { deep: false });
    expect(inside).toHaveLength(1);
    // And it is the ONLY one: nothing stands outside the card any more.
    expect(byLabel(tree, chipLabel)).toHaveLength(1);
    expect(inside[0].props.accessibilityRole).toBe('button');
    expect(flattenStyle(inside[0].props.style).minHeight).toBeGreaterThanOrEqual(touchTarget.minimum);
    await act(async () => { inside[0].props.onPress(); });
    expect(mockParentNavigate).toHaveBeenCalledWith('ProfileTab', {
      screen: 'CoachOutput', params: { weekStart: '2026-10-12', returnToTab: 'DiaryTab' }, initial: false,
    });
  });

  test('same condition as before: not after seven days, not on a self-made change, not in totals-only mode', async () => {
    dayWith({ [TODAY]: [entry()] });
    mockGetLatestCoachOutput.mockResolvedValue({ weekStart: '2026-10-12', appliedAdjustments: { calories: { appliedAt: Date.now() - 8 * 86400000 } } });
    expect(byLabel(await mountDiary(), chipLabel)).toHaveLength(0);

    mockGetLatestCoachOutput.mockResolvedValue({ weekStart: '2026-10-12', appliedAdjustments: {} });
    expect(byLabel(await mountDiary(), chipLabel)).toHaveLength(0);

    mockGetLatestCoachOutput.mockResolvedValue(recent);
    useAppStore.setState({ userProfile: { firstName: 'Test', coachingDeferred: true, units: 'metric' } });
    expect(byLabel(await mountDiary(), chipLabel)).toHaveLength(0);
  });
});

describe('ONE planned-meals line', () => {
  test('"3 planned meals · Mark all eaten · Clear" at the top of the meals, and nothing else says it', async () => {
    dayWith({ [TODAY]: [planned('p1', 'meal_1'), planned('p2', 'meal_1'), planned('p3', 'meal_2'), planned('p4', 'meal_3')] });
    const tree = await mountDiary();
    const text = textOf(tree);
    // The count is of MEALS (three), not of the four foods.
    expect(text).toContain('3 planned meals');
    expect(text).toContain('Mark all eaten');
    expect(byLabel(tree, 'Mark all eaten')).toHaveLength(1);
    expect(byLabel(tree, 'Clear the planned meals')).toHaveLength(1);
    // It replaced the banner and both hint captions.
    expect(text).not.toContain('planned meals for this day');
    expect(text).not.toContain('Mark them as eaten when you have them');
    expect(text).not.toContain('Tick meals off');
    expect(text).not.toContain('Your meals are in the diary');
    // One line: the count is said once, above the first meal.
    expect(text.split('3 planned meals')).toHaveLength(2);
    expect(text.indexOf('3 planned meals')).toBeLessThan(text.indexOf('Meal 1'));
  });

  test('"1 planned meal" for one meal, however many foods it holds', async () => {
    dayWith({ [TODAY]: [planned('p1', 'meal_1'), planned('p2', 'meal_1')] });
    const text = textOf(await mountDiary());
    expect(text).toContain('1 planned meal');
    expect(text).not.toContain('1 planned meals');
  });

  test('a future day has the count and Clear, and no "Mark all eaten"', async () => {
    dayWith({ [TOMORROW]: [planned('p1', 'meal_1', TOMORROW), planned('p2', 'meal_2', TOMORROW)] });
    const tree = await mountDiary({ date: TOMORROW });
    const text = textOf(tree);
    expect(text).toContain('2 planned meals');
    expect(text).not.toContain('Mark all eaten');
    expect(byLabel(tree, 'Mark all eaten')).toHaveLength(0);
    expect(byLabel(tree, 'Clear the planned meals')).toHaveLength(1);
  });

  test('no planned meals, no line', async () => {
    dayWith({ [TODAY]: [entry()] });
    const text = textOf(await mountDiary());
    expect(text).not.toMatch(/planned meals?\b/);
    expect(text).not.toContain('Mark all eaten');
  });

  test('"Mark all eaten" does what the banner\'s "Mark as eaten" did: confirms the day and says how many meals', async () => {
    dayWith({ [TODAY]: [planned('p1', 'meal_1'), planned('p2', 'meal_2')] });
    mockConfirmPlannedDay.mockResolvedValueOnce(2);
    const tree = await mountDiary();
    await act(async () => { await byLabel(tree, 'Mark all eaten')[0].props.onPress(); });
    expect(mockConfirmPlannedDay).toHaveBeenCalledWith('u1', TODAY);
    expect(mockToastShow.mock.calls.at(-1)[0]).toBe('2 planned meals marked as eaten.');
  });

  test('"Clear" does what it did: clears the day\'s planned meals', async () => {
    dayWith({ [TODAY]: [planned('p1', 'meal_1')] });
    const tree = await mountDiary();
    await act(async () => { await byLabel(tree, 'Clear the planned meals')[0].props.onPress(); });
    expect(mockClearPlannedDay).toHaveBeenCalledWith('u1', TODAY);
    expect(mockToastShow.mock.calls.at(-1)[0]).toBe('Planned meals cleared.');
  });

  test('the actions are 48 dp targets', async () => {
    dayWith({ [TODAY]: [planned('p1', 'meal_1')] });
    const tree = await mountDiary();
    // RE-POINTED (kit pass on the tab roots): the two actions are compact outlined buttons that draw shorter than 48 dp and
    // make up the difference in their touch area (the kit Button's shortfall rule).
    ['Mark all eaten', 'Clear the planned meals'].forEach((label) => {
      const host = tree.root.findAll((n) => typeof n.type === 'string' && n.props.accessibilityLabel === label && typeof n.props.onPress === 'function')[0];
      const slop = host.props.hitSlop ?? { top: 0, bottom: 0 };
      const { fontSize: fs } = require('../../styles/theme');
      const { buttonDrawnHeight } = require('../../components/Button');
      expect(buttonDrawnHeight('sm', fs) + slop.top + slop.bottom).toBeGreaterThanOrEqual(touchTarget.minimum);
    });
  });
});

describe('the order, top to bottom', () => {
  test('day picker, calorie card, planned line, meals, Add another meal, Water, tools, offer', async () => {
    dayWith({ [TODAY]: [planned('p1', 'meal_1'), entry({ id: 't1', meal_slot: 'meal_2' })] });
    const tree = await mountDiary();
    expect(tree.root.findAllByProps({ testID: 'nutrition-summary-compact' }).length).toBeGreaterThan(0);
    const text = textOf(tree);
    const at = (needle) => {
      const i = text.indexOf(needle);
      expect(i).toBeGreaterThan(-1);
      return i;
    };
    const markers = [
      ['day picker', at('Today')],
      // Flag on: the compact day panel (calories left, then protein, carbs and fat left).
      ['calorie card', at('Protein')],
      ['planned line', at('1 planned meal')],
      ['meals', at('Meal 1')],
      ['Add another meal', at('Add another meal')],
      ['Water', at('Water')],
      ['tools', at('Meal builder')],
      ['offer', at('Want a nudge to log?')],
    ];
    const positions = markers.map((m) => m[1]);
    expect([...positions].sort((a, b) => a - b)).toEqual(positions);
  });

  // RE-POINTED (LOC-1024, F-279; owner answer p10 "copy a day", 11 Dec 2026): the tools list still has no
  // Copy yesterday ROW (D231), but an empty day whose yesterday has food now offers one named, one-tap text
  // action above the meals (it was three taps behind an unlabelled icon). The old assertion that the words
  // appear nowhere on that day is what the owner has overruled.
  test('the tools are Meal builder and Higher-calorie day; Copy yesterday is not a tools row, it is the one text action above the meals', async () => {
    dayWith({ [TODAY]: [], [shiftDate(TODAY, -1)]: [entry({ id: 'y1', entry_date: shiftDate(TODAY, -1) })] });
    const tree = await mountDiary();
    expect(byLabel(tree, 'Open meal builder for this day or week')).toHaveLength(1);
    expect(byLabel(tree, 'Plan training days or a higher-calorie day')).toHaveLength(1);
    expect(byLabel(tree, "Copy yesterday's entries")).toHaveLength(0);
    expect(byLabel(tree, 'Copy everything you ate yesterday into this day')).toHaveLength(1);
  });

  test('an open ED flag removes the Higher-calorie day tool and leaves Meal builder (the gate is unchanged)', async () => {
    mockGetOpenEdPatternFlag.mockResolvedValue(true);
    dayWith({ [TODAY]: [entry()] });
    const tree = await mountDiary();
    expect(byLabel(tree, 'Plan training days or a higher-calorie day')).toHaveLength(0);
    expect(byLabel(tree, 'Open meal builder for this day or week')).toHaveLength(1);
  });
});

// LOC-1024 (LOC-855 piece 20b, p10; register F-279): copying yesterday. Each fails on the screen before this
// change, where the per-meal chip vanished at the first entry and copying a day was three taps behind an icon.
describe('Copy yesterday (F-279)', () => {
  const YDAY = shiftDate(TODAY, -1);
  const yEntry = (id, slot, ref) => entry({ id, entry_date: YDAY, meal_slot: slot, food_ref: ref });
  const { logFoodEntries } = require('../../lib/food/db');

  test('an empty day whose yesterday has food shows one named "Copy yesterday" and one tap copies the whole day', async () => {
    dayWith({ [TODAY]: [], [YDAY]: [yEntry('y1', 'meal_1', 'global:oats'), yEntry('y2', 'meal_2', 'global:rice')] });
    const tree = await mountDiary();
    const door = byLabel(tree, 'Copy everything you ate yesterday into this day');
    expect(door).toHaveLength(1);
    expect(textOf(tree)).toContain('Copy yesterday');
    await act(async () => { door[0].props.onPress(); });
    await flush();
    expect(logFoodEntries).toHaveBeenCalledTimes(1);
    const written = logFoodEntries.mock.calls[0][1];
    expect(written).toHaveLength(2);
    expect(written.every((e) => e.entryDate === TODAY || e.entry_date === TODAY)).toBe(true);
  });

  test('it is offered on today even once today has entries, but not on another day that has entries, nor when yesterday has none', async () => {
    // Re-pinned 2026-12-20: usability round one (F2-1): on a started day the door is "Add the rest of yesterday" and
    // stays only while yesterday holds a food (by meal) that today lacks.
    dayWith({ [TODAY]: [entry({ id: 't1' })], [YDAY]: [yEntry('y1', 'meal_1', 'global:rice')] });
    const started = await mountDiary();
    expect(byLabel(started, 'Add the foods you ate yesterday that are not in this day yet')).toHaveLength(1);
    expect(textOf(started)).toContain('Add the rest of yesterday');
    dayWith({ [TODAY]: [], [YDAY]: [] });
    expect(byLabel(await mountDiary(), 'Copy everything you ate yesterday into this day')).toHaveLength(0);
  });

  test('"Copy yesterday" and "Saved meals" sit straight under Log food; Saved meals is a control that opens the saved meals list', async () => {
    dayWith({ [TODAY]: [], [YDAY]: [yEntry('y1', 'meal_1', 'global:oats')] });
    const tree = await mountDiary();
    const saved = tree.root.findAll((n) => n.props?.testID === 'diary-saved-meals' && typeof n.props.onPress === 'function');
    expect(saved.length).toBeGreaterThan(0);
    expect(tree.root.findAll((n) => n.props?.testID === 'diary-copy-yesterday').length).toBeGreaterThan(0);
    const texts = textOf(tree);
    // One row of equal secondary doors under the one primary: Scan, Saved meals, then Copy yesterday.
    expect(texts.indexOf('Log food')).toBeLessThan(texts.indexOf('Scan'));
    expect(texts.indexOf('Scan')).toBeLessThan(texts.indexOf('Saved meals'));
    expect(texts.indexOf('Saved meals')).toBeLessThan(texts.indexOf('Copy yesterday'));
    expect(texts.indexOf('Copy yesterday')).toBeLessThan(texts.indexOf('Meals'));
    // Source pin: it goes to the saved meals list for the viewed day and the likely meal.
    const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'DiaryScreen.js'), 'utf8');
    expect(src).toMatch(/navigate\('MyMeals', \{ mealSlot: doorSlot\(likelyMealSlot\), entryDate: selectedDate \}\)/);
  });

  test('FAULT FIXED: two quick taps on Copy yesterday write the day once, and a later tap works again', async () => {
    dayWith({ [TODAY]: [], [YDAY]: [yEntry('y1', 'meal_1', 'global:oats'), yEntry('y2', 'meal_2', 'global:rice')] });
    const tree = await mountDiary();
    const door = byLabel(tree, 'Copy everything you ate yesterday into this day')[0];
    await act(async () => { door.props.onPress(); door.props.onPress(); });
    await flush();
    expect(logFoodEntries).toHaveBeenCalledTimes(1);
    // The guard is released once the reload has finished, so a deliberate second copy later is not blocked.
    const again = byLabel(tree, 'Copy everything you ate yesterday into this day')[0];
    await act(async () => { again.props.onPress(); });
    await flush();
    expect(logFoodEntries).toHaveBeenCalledTimes(2);
  });

  const follow = (tracker) => AsyncStorage.setItem(
    '@volyume_tracker_sync_owner_u1', JSON.stringify({ device: 'phone-1', tracker }),
  );

  test('a followed tracker\'s food is left out of the copy, which takes the rest', async () => {
    await follow('cronometer');
    dayWith({ [TODAY]: [], [YDAY]: [yEntry('y1', 'meal_1', 'quick:sync:cronometer'), yEntry('y2', 'meal_2', 'global:rice')] });
    const tree = await mountDiary();
    await act(async () => { byLabel(tree, 'Copy everything you ate yesterday into this day')[0].props.onPress(); });
    await flush();
    expect(logFoodEntries.mock.calls[0][1].map((w) => w.foodRef)).toEqual(['global:rice']);
    expect(mockToastShow.mock.calls.at(-1)[0]).toBe('Copied 1 food.');
  });

  test('when only the followed tracker\'s food was there, no copy is offered', async () => {
    await follow('cronometer');
    dayWith({ [TODAY]: [], [YDAY]: [yEntry('y1', 'meal_1', 'quick:sync:cronometer')] });
    const tree = await mountDiary();
    expect(byLabel(tree, 'Copy everything you ate yesterday into this day')).toHaveLength(0);
    expect(logFoodEntries).not.toHaveBeenCalled();
  });

  test('with no tracker followed, synced food copies as the person\'s own quick add', async () => {
    dayWith({ [TODAY]: [], [YDAY]: [yEntry('y1', 'meal_1', 'quick:sync:cronometer')] });
    const tree = await mountDiary();
    await act(async () => { byLabel(tree, 'Copy everything you ate yesterday into this day')[0].props.onPress(); });
    await flush();
    expect(logFoodEntries.mock.calls[0][1].map((w) => w.foodRef)).toEqual(['quick:adhoc']);
  });

  test('"To today" is not offered on a day holding only the followed tracker\'s food', async () => {
    await follow('cronometer');
    // RE-ANCHORED (founder ruling 26 Dec 2026, diary rebuild): "To today" is offered only away from today, so this is read on yesterday.
    dayWith({ [YDAY]: [yEntry('t2', 'meal_1', 'quick:sync:cronometer')] });
    const tree = await mountDiary({ date: YDAY });
    const rows = tree.root.findAll((n) => typeof n.props?.onLongPress === 'function');
    for (const n of rows) {
      if (byLabel(tree, 'Cancel selection').length) break;
      // eslint-disable-next-line no-await-in-loop
      await act(async () => { n.props.onLongPress(); });
    }
    expect(byLabel(tree, 'Cancel selection').length).toBeGreaterThan(0);
    expect(byLabel(tree, 'Copy to today')).toHaveLength(0);
  });

  test('"Copy to today" leaves a followed tracker\'s rows out too', async () => {
    await follow('cronometer');
    // RE-ANCHORED (founder ruling 26 Dec 2026, diary rebuild): "To today" is offered only away from today.
    dayWith({ [YDAY]: [yEntry('t1', 'meal_1', 'global:rice'), yEntry('t2', 'meal_1', 'quick:sync:cronometer')] });
    const tree = await mountDiary({ date: YDAY });
    const rows = tree.root.findAll((n) => typeof n.props?.onLongPress === 'function' && n.props?.accessibilityRole === 'button'
      && !String(n.props?.accessibilityLabel).endsWith('Jump to a date'));
    await act(async () => { rows[0].props.onLongPress(); });
    const other = tree.root.findAll((n) => typeof n.props?.onPress === 'function'
      && String(n.props?.accessibilityLabel).includes('Not selected'))[0];
    await act(async () => { other.props.onPress(); });
    await act(async () => { await byLabel(tree, 'Copy to today')[0].props.onPress(); });
    await flush();
    const written = logFoodEntries.mock.calls.flatMap((c) => c[1].map((w) => w.foodRef));
    expect(written).toEqual(['global:rice']);
  });

  test('a meal\'s own "Yesterday\'s" chip never offers synced food', async () => {
    await follow('cronometer');
    dayWith({ [TODAY]: [], [YDAY]: [yEntry('y1', 'meal_1', 'quick:sync:cronometer'), yEntry('y2', 'meal_1', 'global:rice')] });
    const chip = byLabelStart(await mountDiary(), "Yesterday's");
    expect(chip).toHaveLength(1);
    expect(chip[0].props.accessibilityLabel).toContain('copy 1 food');
  });

  test('F2-1: on a started day, "Add the rest of yesterday" writes only the foods not already in the same meal and says what it skipped', async () => {
    dayWith({
      [TODAY]: [entry({ id: 't1', meal_slot: 'meal_1', food_ref: 'global:oats' })],
      [YDAY]: [
        yEntry('y1', 'meal_1', 'global:oats'), yEntry('y2', 'meal_1', 'global:rice'),
        yEntry('y3', 'meal_2', 'global:oats'),
      ],
    });
    const tree = await mountDiary();
    const door = byLabel(tree, 'Add the foods you ate yesterday that are not in this day yet');
    expect(door).toHaveLength(1);
    await act(async () => { door[0].props.onPress(); });
    await flush();
    expect(logFoodEntries).toHaveBeenCalledTimes(1);
    const written = logFoodEntries.mock.calls[0][1];
    // oats in Meal 1 is skipped; rice in Meal 1 and oats in Meal 2 (a different meal) are written.
    expect(written.map((w) => `${w.mealSlot}|${w.foodRef}`).sort()).toEqual(['meal_1|global:rice', 'meal_2|global:oats']);
    const [message, options] = mockToastShow.mock.calls.at(-1);
    expect(message).toBe('Copied 2 foods. 1 was already logged.');
    expect(options.variant).toBe('undo');
  });

  test('F2-1: when every food of yesterday is already there, the door is gone, and the toast of a direct copy writes nothing', async () => {
    dayWith({
      [TODAY]: [entry({ id: 't1', meal_slot: 'meal_1', food_ref: 'global:oats' })],
      [YDAY]: [yEntry('y1', 'meal_1', 'global:oats')],
    });
    const tree = await mountDiary();
    expect(byLabel(tree, 'Add the foods you ate yesterday that are not in this day yet')).toHaveLength(0);
    expect(logFoodEntries).not.toHaveBeenCalled();
  });

  // CHANGED BEHAVIOUR (founder ruling 26 Dec 2026, diary rebuild): a meal with food carries no suggestion line (replaces LOC-1024, F-279);
  // the day's own door still copies what is missing (F2-1 above).
  test('a meal with food offers no per-meal "Yesterday\'s" line', async () => {
    dayWith({
      [TODAY]: [entry({ id: 't1', meal_slot: 'meal_1', food_ref: 'global:oats' })],
      [YDAY]: [yEntry('y1', 'meal_1', 'global:oats'), yEntry('y2', 'meal_1', 'global:rice')],
    });
    const tree = await mountDiary();
    expect(byLabelStart(tree, "Yesterday's")).toHaveLength(0);
    expect(byLabel(tree, 'Add the foods you ate yesterday that are not in this day yet')).toHaveLength(1);
  });

  // Review of 26 Dec 2026: every quick add has the one ref `quick:adhoc`, so one already in the meal hid all the others.
  describe('quick adds are told apart by what they are', () => {
    const quick = (id, note, kcal, over = {}) => entry({ id, food_ref: 'quick:adhoc', quantity_g: 0, note, kcal, ...over });
    const written = () => logFoodEntries.mock.calls.flatMap((c) => c[1].map((w) => [w.mealSlot, w.foodRef, w.note ?? null, w.kcal]));
    const REST = 'Add the foods you ate yesterday that are not in this day yet';
    const days = () => ({
      [TODAY]: [quick('t1', 'Coffee', 40)],
      [YDAY]: [
        quick('y1', 'Coffee', 40, { entry_date: YDAY }), // the same one: not twice
        quick('y2', 'Coffee', 90, { entry_date: YDAY }), // another energy
        quick('y3', 'Flapjack', 40, { entry_date: YDAY }), // another name
        quick('y4', null, 40, { entry_date: YDAY }), // no name
      ],
    });
    const MISSING = [['meal_1', 'quick:adhoc', 'Coffee', 90], ['meal_1', 'quick:adhoc', 'Flapjack', 40], ['meal_1', 'quick:adhoc', null, 40]];

    test('"Add the rest of yesterday" copies the different ones and leaves the identical one out', async () => {
      dayWith(days());
      const tree = await mountDiary();
      await act(async () => { byLabel(tree, REST)[0].props.onPress(); });
      await flush();
      expect(written()).toEqual(MISSING);
      expect(mockToastShow.mock.calls.at(-1)[0]).toBe('Copied 3 foods. 1 was already logged.');
    });

    // CHANGED BEHAVIOUR (founder ruling 26 Dec 2026, diary rebuild): the meal has food today, so it has no line of its own.
    test('a meal with food has no "yesterday\'s" line', async () => {
      dayWith(days());
      const tree = await mountDiary();
      expect(byLabelStart(tree, "Yesterday's")).toHaveLength(0);
    });

    test('"Copy to today" on a past day does the same', async () => {
      dayWith(days());
      const tree = await mountDiary({ date: YDAY });
      await act(async () => { byLabel(tree, 'Copy everything you ate on this day into today')[0].props.onPress(); });
      await flush();
      expect(written()).toEqual(MISSING);
    });

    test('with only identical quick adds there is no door and no line', async () => {
      dayWith({ [TODAY]: [quick('t1', 'Coffee', 40)], [YDAY]: [quick('y1', 'Coffee', 40, { entry_date: YDAY })] });
      const tree = await mountDiary();
      expect(byLabel(tree, REST)).toHaveLength(0);
      expect(byLabelStart(tree, "Yesterday's")).toHaveLength(0);
    });

    test('a followed tracker\'s row today never stands in for a quick add of the person\'s own', async () => {
      await follow('cronometer');
      dayWith({
        [TODAY]: [quick('t1', 'Coffee', 40, { food_ref: 'quick:sync:cronometer' })],
        [YDAY]: [quick('y1', 'Coffee', 40, { entry_date: YDAY }), quick('y2', 'Soup', 200, { entry_date: YDAY, food_ref: 'quick:sync:cronometer' })],
      });
      const tree = await mountDiary();
      await act(async () => { byLabel(tree, REST)[0].props.onPress(); });
      await flush();
      expect(written()).toEqual([['meal_1', 'quick:adhoc', 'Coffee', 40]]);
    });

    test('food of a tracker no longer followed is copied once: a second press doubles nothing', async () => {
      // What the first press wrote is what the day holds at the second.
      const y = [quick('y1', 'Meal', 500, { entry_date: YDAY, food_ref: 'quick:sync:mfp' }), quick('y2', 'Lasagne', 620, { entry_date: YDAY, food_ref: 'quick:sync:mfp' }), quick('y3', 'Coffee', 40, { entry_date: YDAY })];
      dayWith({ [TODAY]: [], [YDAY]: y });
      const tree = await mountDiary({ date: YDAY });
      const press = async () => {
        await act(async () => { byLabel(tree, 'Copy everything you ate on this day into today')[0].props.onPress(); });
        await flush();
      };
      await press();
      expect(written()).toEqual([['meal_1', 'quick:adhoc', 'MyFitnessPal', 500], ['meal_1', 'quick:adhoc', 'Lasagne', 620], ['meal_1', 'quick:adhoc', 'Coffee', 40]]);
      dayWith({ [YDAY]: y, [TODAY]: written().map(([slot, ref, note, kcal], i) => quick(`c${i}`, note, kcal, { meal_slot: slot, food_ref: ref })) });
      await press();
      expect(logFoodEntries).toHaveBeenCalledTimes(1);
      expect(mockToastShow.mock.calls.at(-1)[0]).toBe('Everything from this day is already in today.');
    });
  });

  test('the chip is gone once today\'s meal already holds every food of yesterday\'s', async () => {
    dayWith({
      [TODAY]: [entry({ id: 't1', meal_slot: 'meal_1', food_ref: 'global:oats' })],
      [YDAY]: [yEntry('y1', 'meal_1', 'global:oats')],
    });
    expect(byLabelStart(await mountDiary(), "Yesterday's")).toHaveLength(0);
  });
});

// RE-ANCHORED (founder ruling, 26 Dec 2026: "Day tools looks pointless"): the tools sheet is gone; the hold on the date opens the list itself.
describe('Copy from another day opens from a hold on the date', () => {
  test('no Day tools anywhere; Trends keeps its one door', async () => {
    const tree = await mountDiary();
    expect(textOf(tree)).not.toContain('Day tools');
    expect(byLabelStart(tree, 'Meals. ')).toHaveLength(0);
    expect(byLabel(tree, 'Open nutrition trends and export')).toHaveLength(1);
  });

  test('it lists yesterday first', async () => {
    mockGetRecentLoggedDays.mockResolvedValue([
      { entry_date: shiftDate(TODAY, -1), count: 2, kcal: 600 },
      { entry_date: shiftDate(TODAY, -4), count: 5, kcal: 1500 },
    ]);
    const tree = await mountDiary();
    await act(async () => { await dateHold(tree)[0].props.onLongPress(); });
    await flush();
    const text = textOf(tree);
    expect(text.indexOf('Yesterday')).toBeGreaterThan(-1);
    expect(text.indexOf('2 foods · 600 kcal')).toBeLessThan(text.indexOf('5 foods · 1,500 kcal'));
    expect(byLabelStart(tree, 'Yesterday. ')).toHaveLength(1);
  });
});

describe('ONE offer at a time, below the tools', () => {
  const REMINDER = 'Want a nudge to log?';
  const BARCODE = 'Share barcode fixes?';

  test('the meal-reminder offer shows below the tools, and the barcode offer waits', async () => {
    await AsyncStorage.setItem(BARCODE_OFFER_PENDING_KEY, '1');
    dayWith({ [TODAY]: [entry()] });
    const text = textOf(await mountDiary());
    expect(text).toContain(REMINDER);
    expect(text).not.toContain(BARCODE);
    expect(text.indexOf('Meal builder')).toBeLessThan(text.indexOf(REMINDER));
    expect(text.indexOf('Water')).toBeLessThan(text.indexOf(REMINDER));
  });

  test('with no reminder offer due, the barcode-fixes offer shows, also below the tools', async () => {
    mockGetRecentIntakeSummary.mockResolvedValue({ daysLogged: 7 }); // logging every day: no nudge
    await AsyncStorage.setItem(BARCODE_OFFER_PENDING_KEY, '1');
    dayWith({ [TODAY]: [entry()] });
    const text = textOf(await mountDiary());
    expect(text).toContain(BARCODE);
    expect(text).not.toContain(REMINDER);
    expect(text.indexOf('Meal builder')).toBeLessThan(text.indexOf(BARCODE));
  });

  test('a dismissed reminder offer lets the barcode offer through', async () => {
    await AsyncStorage.setItem(BARCODE_OFFER_PENDING_KEY, '1');
    await AsyncStorage.setItem(MEAL_REMINDER_OFFER_DISMISSED_KEY_FOR('u1'), 'true');
    dayWith({ [TODAY]: [entry()] });
    const text = textOf(await mountDiary());
    expect(text).not.toContain(REMINDER);
    expect(text).toContain(BARCODE);
  });

  test('calm mode hides the reminder offer, exactly as before', async () => {
    await AsyncStorage.setItem(WELLBEING_KEY, 'calm');
    dayWith({ [TODAY]: [entry()] });
    expect(textOf(await mountDiary())).not.toContain(REMINDER);
  });

  test('an open ED flag hides the reminder offer, exactly as before', async () => {
    mockGetOpenEdPatternFlag.mockResolvedValue(true);
    dayWith({ [TODAY]: [entry()] });
    expect(textOf(await mountDiary())).not.toContain(REMINDER);
  });

  // LOC-977 (N5, render pass 2). The approved empty-day frame draws "Want a nudge to log?" under the tools. The
  // Diary already draws it on an empty today whenever the offer's own rule holds (D141: food on at least one of
  // the last seven days, at least two without), so the empty persona the render check used (a day-zero account
  // with no food on any day) correctly drew none. These two tests pin both halves on the real screen.
  test('N5: an empty today after logged days shows the nudge, last, under the tools', async () => {
    dayWith({ [TODAY]: [], [shiftDate(TODAY, -1)]: [entry({ id: 'y1', entry_date: shiftDate(TODAY, -1) })] });
    const text = textOf(await mountDiary());
    expect(text).toContain(REMINDER);
    expect(text).toContain('Meals');
    expect(text).toContain('Add another meal');
    expect(text.indexOf('Meal builder')).toBeLessThan(text.indexOf(REMINDER));
    expect(text.indexOf('Nutrition targets')).toBeLessThan(text.indexOf(REMINDER));
  });

  test('N5: a day-zero account (no food logged on any of the seven days) is not nudged', async () => {
    mockGetRecentIntakeSummary.mockResolvedValue({ daysLogged: 0 });
    dayWith({ [TODAY]: [] });
    expect(textOf(await mountDiary())).not.toContain(REMINDER);
  });

  test('neither offer shows on a day that is not today', async () => {
    await AsyncStorage.setItem(BARCODE_OFFER_PENDING_KEY, '1');
    dayWith({ [shiftDate(TODAY, -2)]: [entry({ entry_date: shiftDate(TODAY, -2) })] });
    const text = textOf(await mountDiary({ date: shiftDate(TODAY, -2) }));
    expect(text).not.toContain(REMINDER);
    expect(text).not.toContain(BARCODE);
  });
});

describe('source wiring (what the mounted tests above cannot see)', () => {
  const SRC = fs.readFileSync(path.join(__dirname, '..', 'DiaryScreen.js'), 'utf8');
  const PLAN_SRC = fs.readFileSync(path.join(__dirname, '..', 'MealPlanScreen.js'), 'utf8');

  test('the target is wired only with coaching set up and targets present, and opens in this tab', () => {
    // RE-POINTED (LOC-1119): the summary carries no target link; the Nutrition targets row is shown only with coaching set up.
    expect(SRC).not.toMatch(/onTargetPress=/);
    // RE-POINTED (design audit 2026-12-19, #16): the row sits in the Plan panel, which is drawn only once the day has loaded.
    expect(SRC).toMatch(/\{coachingSetUp \? <FeatureRow icon="list" title="Nutrition targets" onPress=\{openNutritionTargets\} \/> : null\}/);
    expect(SRC).toMatch(/\{loaded && !selectionMode \? \(\s*<View style=\{styles\.section\}>\s*<SectionHeader title="Plan" \/>/);
    // RE-ANCHORED (route; founder review 26 Dec 2026: Nutrition targets is in the Diary stack too, so the Nutrition tab stays lit).
    expect(SRC).toMatch(/const openNutritionTargets = useCallback\(\(\) => \{\s*haptics\.selection\(\);\s*navigation\.navigate\('NutritionTargets'\);\s*\}, \[navigation\]\);/);
  });

  test('the chip is MacroRings\' footer, with its own condition and destination', () => {
    // RE-POINTED (LOC-865 piece 8): one chip element (`summaryFooter`, a `Press`) serves both footers.
    expect(SRC).toMatch(/const summaryFooter = coachingSetUp && targetsChangedRecently \? \(\s*<Press\s+style=\{styles\.targetsChangedRow\}/);
    expect(SRC).toMatch(/footer=\{summaryFooter\}/);
    expect(SRC).toMatch(/navigateCrossTab\(navigation, 'ProfileTab', 'CoachOutput', \{ weekStart: latestCoachOutput\.weekStart, returnToTab: 'DiaryTab' \}\)/);
  });

  test('one offer: the reminder offer first, else the barcode offer, in one conditional after the tools (Re-pinned 2026-12-20: usability round one, the dietary question takes the slot first)', () => {
    expect(SRC).toMatch(
      // RE-POINTED (design audit 2026-12-19, #15): each offer is the one prompt card.
      /\{dietaryPromptVisible \? null : mealReminderOfferVisible \? \(\s*<PromptCard\s+style=\{styles\.offCard\}[\s\S]*?\) : showOffCard && selectedDate === isoDate\(new Date\(\)\) \? \(\s*<PromptCard\s+style=\{styles\.offCard\}[\s\S]*?\) : null\}/,
    );
    expect(SRC.indexOf('title="Training days"')).toBeLessThan(SRC.indexOf('mealReminderOfferVisible ? (\n          <PromptCard'));
    // The reminder offer's gate is the lib's, with both safety reads failing closed (untouched).
    expect(SRC).toMatch(/calmMode: wellbeingRaw === 'read_failed' \|\| isCalm\(wellbeing\)/);
    expect(SRC).toMatch(/edFlagOpen: !!edFlagOpen/);
  });

  test('the retired "plan added" signal has no sender and no reader', () => {
    expect(SRC).not.toMatch(/justAddedPlan/);
    expect(PLAN_SRC).not.toMatch(/justAddedPlan/);
    expect(PLAN_SRC).toMatch(/navigation\.navigate\('Diary'\);/);
  });

  test('"Copy yesterday" is gone as code: no row, no confirm, no door state', () => {
    expect(SRC).not.toMatch(/showCopyYesterdayDoor|yesterdayHasFood|const copyYesterday\b|Copy yesterday's entries/);
  });
});

// LOC-945: written to fail on the suite as it was, where nothing was unmounted. By the time this test runs, the
// ones above have each mounted at least one Diary; none of them may still be mounted.
// Usability round one (F2-8, N-031, 2026-12-20): the dietary question, once, at the top of the Nutrition tab.
describe('the dietary question at the top of the Nutrition tab (F2-8)', () => {
  const find = (tree, id) => tree.root.findAll((n) => n.props?.testID === id && typeof n.props?.onPress === 'function');

  beforeEach(async () => { await AsyncStorage.removeItem('@volyume_dietary_asked_u1'); });

  test('shows first, with the ruled words, when nothing is set; "Set dietary needs" opens Dietary needs', async () => {
    const tree = await mountDiary();
    const text = textOf(tree);
    expect(text).toContain('Any allergies or foods you avoid?');
    expect(text).toContain('Set them once and Volyume flags matching foods in search, scans and meal plans.');
    // It sits above the day pager (the first thing on the tab after the title).
    expect(text.indexOf('Any allergies or foods you avoid?')).toBeLessThan(text.indexOf('Today'));
    const set = find(tree, 'diary-dietary-set');
    expect(set.length).toBeGreaterThan(0);
    await act(async () => { set[0].props.onPress(); });
    expect(mockParentNavigate).toHaveBeenCalledWith('ProfileTab', expect.objectContaining({ screen: 'SettingsDietary' }));
    // Leaving for the screen does not count as an answer: nothing was saved, so it is still asked.
    expect(await AsyncStorage.getItem('@volyume_dietary_asked_u1')).toBeNull();
  });

  test('"None" records the answer and the card never shows again, on a fresh mount too', async () => {
    const tree = await mountDiary();
    await act(async () => { find(tree, 'diary-dietary-none')[0].props.onPress(); });
    expect(textOf(tree)).not.toContain('Any allergies or foods you avoid?');
    expect(await AsyncStorage.getItem('@volyume_dietary_asked_u1')).toBe('none');
    const again = await mountDiary();
    expect(textOf(again)).not.toContain('Any allergies or foods you avoid?');
  });

  test('the second answer reads "No, none" with a spoken label that says what is none (R1-4), not a bare "None"', async () => {
    const tree = await mountDiary();
    const none = find(tree, 'diary-dietary-none')[0];
    expect(none.props.title).toBe('No, none');
    expect(none.props.accessibilityLabel).toBe('No allergies or foods to avoid');
  });

  test('the cross puts it away for good', async () => {
    const tree = await mountDiary();
    await act(async () => { find(tree, 'diary-dietary-dismiss')[0].props.onPress(); });
    expect(textOf(tree)).not.toContain('Any allergies or foods you avoid?');
    expect(await AsyncStorage.getItem('@volyume_dietary_asked_u1')).toBe('later');
  });

  test.each([
    ['a diet', { dietPreference: 'vegan' }],
    ['an allergen', { mealPlanExcludeTags: ['milk'] }],
    ['a food to leave out', { mealPlanExcludeFoods: ['curated:tofu'] }],
  ])('it never shows when dietary needs are already set (%s)', async (_n, patch) => {
    useAppStore.setState({ userProfile: { ...useAppStore.getState().userProfile, ...patch } });
    const tree = await mountDiary();
    expect(textOf(tree)).not.toContain('Any allergies or foods you avoid?');
  });

  test('only one prompt shows: with the reminder offer due, the dietary card takes the top and the offer waits until it is answered', async () => {
    await AsyncStorage.removeItem(MEAL_REMINDER_OFFER_DISMISSED_KEY_FOR('u1'));
    const tree = await mountDiary();
    const text = textOf(tree);
    expect(text).toContain('Any allergies or foods you avoid?');
    expect(text).not.toContain('Want a nudge to log?');
  });

  test('it states no calorie or macro figure, so a withheld-figures day shows it unchanged (ED flag open)', async () => {
    mockGetOpenEdPatternFlag.mockResolvedValue(true);
    const tree = await mountDiary();
    const text = textOf(tree);
    expect(text).toContain('Any allergies or foods you avoid?');
    expect(text).not.toMatch(/kcal/);
  });
});

// Usability round one (F2-5, N-011, 2026-12-20): the one door from "what is left" to "what to eat".
describe('the summary card\'s last row: Find foods that fit what is left (F2-5)', () => {
  const ROW = 'Find foods that fit what is left of today';

  test('with targets set it is one row, and it opens food search on the Fits today tab for the next meal with nothing eaten', async () => {
    dayWith({ [TODAY]: [
      entry({ id: 'a', meal_slot: 'meal_1' }), entry({ id: 'b', meal_slot: 'meal_2' }), entry({ id: 'd', meal_slot: 'meal_4' }),
      planned('p3', 'meal_3'), // planned is not eaten: meal 3 still counts as the next
    ] });
    const tree = await mountDiary();
    const row = byLabel(tree, ROW);
    expect(row).toHaveLength(1);
    expect(textOf(tree)).toContain('Find foods that fit what is left');
    await act(async () => { row[0].props.onPress(); });
    expect(mockNavigate).toHaveBeenCalledWith('FoodSearch', { mealSlot: 'meal_3', entryDate: TODAY, initialTab: 'suggested' });
  });

  test('it is hidden when coaching targets are not set', async () => {
    mockGetNutritionTargets.mockResolvedValue(null);
    expect(byLabel(await mountDiary(), ROW)).toHaveLength(0);
  });

  test('it is hidden whenever the figures are withheld (an open ED flag)', async () => {
    mockGetOpenEdPatternFlag.mockResolvedValue(true);
    const tree = await mountDiary();
    expect(textOf(tree)).not.toContain('Find foods that fit what is left');
    expect(byLabel(tree, ROW)).toHaveLength(0);
  });
});

// RE-ANCHORED (founder ruling, 26 Dec 2026): the meal's "..." menu is gone. "Save as meal" is on the meal's last line, and selecting
// several foods is the hold on a row it always was.
describe('Save as meal is on the meal itself', () => {
  const two = [entry({ id: 'a', meal_slot: 'meal_1' }), entry({ id: 'b', meal_slot: 'meal_1', food_ref: 'global:rice' })];

  test('only a meal of 2 or more foods offers it, and no meal has a "..." menu', async () => {
    dayWith({ [TODAY]: [...two, entry({ id: 'c', meal_slot: 'meal_2', food_ref: 'global:eggs' })] });
    const tree = await mountDiary();
    expect(byLabel(tree, 'Save Meal 1 as a meal')).toHaveLength(1);
    expect(byLabel(tree, 'Save Meal 2 as a meal')).toHaveLength(0);
    expect(byLabelStart(tree, 'More actions for')).toHaveLength(0);
  });

  test("it opens the save sheet for that meal's foods", async () => {
    dayWith({ [TODAY]: two });
    const tree = await mountDiary();
    await act(async () => { byLabel(tree, 'Save Meal 1 as a meal')[0].props.onPress(); });
    await flush();
    const sheet = tree.root.findAll((n) => n.props?.count === 2 && n.props?.visible === true && typeof n.props?.onSave === 'function');
    expect(sheet.length).toBeGreaterThan(0);
  });
});

describe('the mounted Diaries are not carried from test to test', () => {
  test('no Diary from an earlier test is still mounted', () => {
    expect(mountedDiaries.size).toBe(0);
  });
});

/**
 * Lane F4 (usability round one, 2026-12-20): the Nutrition tab for a person who has not set coaching up.
 *
 * Pins, each written to fail against the old screen:
 *  - F4-1e: with no coaching, no own row, the figures not withheld and the Article 9 consent given, the kit prompt
 *    "Set my own targets" is drawn. The Plan list row "Nutrition targets: Your own numbers" appears only once
 *    numbers exist, so the screen never shows two doors to the same sheet (owner rule: no duplicated doors).
 *  - SAFETY: no consent, or a withhold (calm mode), draws no door and no sheet; a save with consent missing writes nothing.
 *  - F4-1c: an own row lights the summary's "remaining" and keeps every engine-driven thing closed (the
 *    higher-calorie day door, the day-type chip, the "Targets updated" footer).
 *  - F4-2: the "Meal builder" and "Higher-calorie day" doors are not drawn without coaching; a coached person keeps both.
 *  - A coached person keeps the existing "Nutrition targets" row (no "Your own numbers", no prompt).
 * Harness: DiaryScreen.batch3Nutrition.test.js.
 */

const OWN = {
  id: 'own1', userId: 'u1', bmr: null, tdee: null, targetKcal: 2200, proteinG: 150, carbsG: null, fatG: null,
  phase: null, bmrMethod: 'own', goal: null, floorApplied: false, warnings: null, gdprConsented: 1,
};
const NOT_SET_UP = { firstName: 'Test', coachingDeferred: true, units: 'metric', sex: 'female' };
const setUpStore = (over = {}) => useAppStore.setState({ userProfile: NOT_SET_UP, healthConsent: true, ...over });

describe('F4-1e the own-targets door', () => {
  test('not set up, no row, consent given: the prompt is the one door (no "Your own numbers" row yet), the closed doors are not drawn', async () => {
    setUpStore();
    mockGetNutritionTargets.mockResolvedValue(null);
    dayWith({ [TODAY]: [entry()] });
    const tree = await mountDiary();
    const text = textOf(tree);
    expect(text).toContain('Set a calorie and protein target to log against.');
    expect(byLabel(tree, 'Set my own targets').length).toBeGreaterThan(0);
    expect(text).not.toContain('Your own numbers');
    expect(text).not.toContain('Meal builder');
    expect(text).not.toContain('Higher-calorie day');
    expect(text).not.toContain('Training day');
  });

  test('no Article 9 consent: no door, no row, nothing to save against', async () => {
    setUpStore({ healthConsent: null });
    mockGetNutritionTargets.mockResolvedValue(null);
    dayWith({ [TODAY]: [entry()] });
    const text = textOf(await mountDiary());
    expect(text).not.toContain('Set a calorie and protein target to log against.');
    expect(text).not.toContain('Your own numbers');
  });

  test('under a withhold (calm mode) no door is drawn and an existing own row shows no figure', async () => {
    await AsyncStorage.setItem(WELLBEING_KEY, 'calm');
    setUpStore();
    mockGetNutritionTargets.mockResolvedValue(OWN);
    dayWith({ [TODAY]: [entry()] });
    const tree = await mountDiary();
    const text = textOf(tree);
    expect(text).not.toContain('Set a calorie and protein target to log against.');
    expect(text).not.toContain('Your own numbers');
    expect(text).not.toContain('2,200');
    expect(text).not.toMatch(/\bkcal remaining\b/);
  });

  test('a coached person keeps the coached rows and sees no own-targets door', async () => {
    useAppStore.setState({ healthConsent: true });
    mockGetNutritionTargets.mockResolvedValue(targets);
    dayWith({ [TODAY]: [entry()] });
    const tree = await mountDiary();
    const text = textOf(tree);
    expect(text).toContain('Meal builder');
    expect(text).toContain('Nutrition targets');
    expect(text).not.toContain('Your own numbers');
    expect(text).not.toContain('Set a calorie and protein target to log against.');
  });
});

describe('F4-1c an own row is read, and nothing the engine drives opens', () => {
  test('the summary shows what is left from the own row, with no prompt and no higher-calorie day', async () => {
    setUpStore({ userProfile: { ...NOT_SET_UP, calorieBank: { bigDayKey: TODAY, bankedKcal: 300 } } });
    mockGetNutritionTargets.mockResolvedValue(OWN);
    dayWith({ [TODAY]: [entry()] });
    const tree = await mountDiary();
    const text = textOf(tree);
    // 2,200 less the 227 eaten: the same arithmetic the coached summary does, and the bank did not move it.
    expect(text.split('\n')).toEqual(expect.arrayContaining(['1,973', 'kcal remaining']));
    expect(text).not.toContain('Set a calorie and protein target to log against.');
    expect(text).toContain('Your own numbers');
    expect(text).not.toContain('Higher-calorie day');
    expect(text).not.toContain('Training day');
    expect(text).not.toContain('Lower-calorie day');
    expect(text).not.toContain('Targets updated');
    expect(text).not.toContain('Meal builder');
  });

  test('an ordinary (non-own) stored row without coaching is still no targets', async () => {
    setUpStore();
    mockGetNutritionTargets.mockResolvedValue({ ...targets, bmrMethod: 'mifflin' });
    dayWith({ [TODAY]: [entry()] });
    const text = textOf(await mountDiary());
    expect(text).not.toContain('kcal remaining');
  });
});

describe('F4-1e the sheet saves only what the floor and the consent allow', () => {
  const sheetOf = (tree) => tree.root.findAll((n) => n.props?.title === 'Save targets' && typeof n.props?.onPress === 'function')[0];
  const fieldOf = (tree, id) => tree.root.findAll((n) => n.props?.testID === id && typeof n.props?.onChangeText === 'function')[0];
  async function openSheet(tree) {
    const open = byLabel(tree, 'Set my own targets')[0];
    await act(async () => { open.props.onAction ? open.props.onAction() : open.props.onPress(); });
    await flush();
  }

  test('a target below the sex floor leaves Save off with the reason; a valid one saves the own row', async () => {
    setUpStore();
    mockGetNutritionTargets.mockResolvedValue(null);
    dayWith({ [TODAY]: [entry()] });
    const tree = await mountDiary();
    await openSheet(tree);
    await act(async () => { fieldOf(tree, 'own-targets-kcal').props.onChangeText('1100'); });
    expect(sheetOf(tree).props.disabled).toBe(true);
    expect(sheetOf(tree).props.disabledReason).toBe('The lowest target Volyume will set for you is 1,200 kcal.');
    expect(mockSaveNutritionTargets).not.toHaveBeenCalled();
    await act(async () => { fieldOf(tree, 'own-targets-kcal').props.onChangeText('2100'); });
    await act(async () => { fieldOf(tree, 'own-targets-protein').props.onChangeText('140'); });
    expect(sheetOf(tree).props.disabled).toBe(false);
    await act(async () => { await sheetOf(tree).props.onPress(); });
    expect(mockSaveNutritionTargets).toHaveBeenCalledTimes(1);
    expect(mockSaveNutritionTargets).toHaveBeenCalledWith('u1', expect.objectContaining({
      targetKcal: 2100, proteinG: 140, carbsG: null, fatG: null, bmr: null, tdee: null, phase: null,
      bmrMethod: 'own', gdprConsented: true,
    }));
  });

  test('the fields start empty: no suggested figure, no pre-filled calories', async () => {
    setUpStore();
    mockGetNutritionTargets.mockResolvedValue(null);
    dayWith({ [TODAY]: [entry()] });
    const tree = await mountDiary();
    await openSheet(tree);
    expect(fieldOf(tree, 'own-targets-kcal').props.value).toBe('');
    expect(fieldOf(tree, 'own-targets-protein').props.value).toBe('');
  });

  test('consent withdrawn between opening the sheet and saving: nothing is written', async () => {
    setUpStore();
    mockGetNutritionTargets.mockResolvedValue(null);
    dayWith({ [TODAY]: [entry()] });
    const tree = await mountDiary();
    await openSheet(tree);
    await act(async () => { fieldOf(tree, 'own-targets-kcal').props.onChangeText('2100'); });
    // The sheet's own save handler, held from before the consent changed: even a stale call must write nothing.
    const onSave = tree.root.findByType(OwnTargetsSheet).props.onSave;
    await act(async () => { useAppStore.setState({ healthConsent: null }); });
    await act(async () => { await onSave({ kcal: 2100, proteinG: null }); });
    expect(mockSaveNutritionTargets).not.toHaveBeenCalled();
  });

  test('Remove targets clears the figures and the marker, and the undo toast restores them', async () => {
    setUpStore();
    mockGetNutritionTargets.mockResolvedValue(OWN);
    dayWith({ [TODAY]: [entry()] });
    const tree = await mountDiary();
    const row = tree.root.findAll((n) => n.props?.accessibilityLabel === 'Nutrition targets, your own numbers' && typeof n.props?.onPress === 'function')[0];
    await act(async () => { row.props.onPress(); });
    await flush();
    const remove = tree.root.findAll((n) => n.props?.title === 'Remove targets' && typeof n.props?.onPress === 'function')[0];
    await act(async () => { await remove.props.onPress(); });
    expect(mockSaveNutritionTargets).toHaveBeenCalledWith('u1', expect.objectContaining({ targetKcal: null, proteinG: null, bmrMethod: null }));
    const toast = mockToastShow.mock.calls.find((c) => c[0] === 'Targets removed.');
    expect(toast[1].action.label).toBe('Undo');
    await act(async () => { await toast[1].action.onPress(); });
    expect(mockSaveNutritionTargets).toHaveBeenLastCalledWith('u1', expect.objectContaining({ targetKcal: 2200, proteinG: 150, bmrMethod: 'own' }));
  });
});
