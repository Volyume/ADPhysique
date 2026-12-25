/**
 * MealPlanScreen review layout (LOC-865 piece 8, F-276 and F-286).
 *
 * Pins what the register found overloaded on the plan review, against the real screen:
 *  - the "not enough history" sentence is said ONCE for the day, never again under each
 *    meal, and a meal repeats only what is true of it alone (F-276, F-286);
 *  - the day-wide Raw/Cooked switch always shows a selected state, including a "Mixed"
 *    readout when the person has set foods both ways (F-276). BEFORE this change a mixed
 *    day showed neither option selected: the first test below would have found no
 *    selected chip;
 *  - every meal's macros are written in the one app-wide format "60 P · 90 C · 19 F"
 *    (the diary's), not "P 60 g · C 90 g · F 19 g";
 *  - the foot of the review holds ONE main action ("Add this day"), the rest quiet text
 *    actions, and every capability stays reachable (refresh, shopping list, create week,
 *    swap, keep, dietary needs, the preferences panel).
 * The engine is mocked at the service boundary, as MealPlanScreen.test.js does.
 */
import { create, act } from 'react-test-renderer';

jest.mock('../../store/useAppStore', () => ({ __esModule: true, default: jest.fn() }));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: ({ children }) => children,
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('../../components/BackHeader', () => () => null);
jest.mock('../../components/Toast', () => ({ useToast: () => ({ show: jest.fn() }) }));
jest.mock('../../lib/errorLog', () => ({ logError: jest.fn() }));
jest.mock('../../lib/food/mealPlanService', () => ({
  loadActiveMealPlan: jest.fn(),
  planConflictsWithExclusions: jest.fn(() => []),
  generateAndSaveDayPlan: jest.fn(),
  generateAndSaveMealPlan: jest.fn(),
  regenerateActiveMealPlan: jest.fn(),
  applyPlanDayToDiary: jest.fn(),
  applyPlanWeekToDiary: jest.fn(),
  repeatPlanDayOnActivePlan: jest.fn(),
  swapMealInPlan: jest.fn(),
  swapFoodInMeal: jest.fn(),
  findRoleAlternatives: jest.fn(() => []),
  setMealPinOnActivePlan: jest.fn(),
  excludedRoleAlternatives: jest.fn(() => []),
}));
jest.mock('../../lib/food/db', () => ({
  updateMealPlan: jest.fn(),
  getFoodEntriesForDay: jest.fn(async () => []),
  getFoodEntriesForRange: jest.fn(async () => []),
  getRollupsForRange: jest.fn(async () => []),
  clearPlannedDay: jest.fn(),
}));
// F2-7: the pinned footer names the day total only when the safety chain shows figures.
let mockSafety = { known: true, suppressed: false, scoffPositive: false };
jest.mock('../../hooks/useSafetyState', () => ({ __esModule: true, default: () => mockSafety }));
jest.mock('../../components/AppAlert', () => ({ appAlert: jest.fn() }));
jest.mock('../../lib/haptics', () => ({ selection: jest.fn() }));
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(() => Promise.resolve('true')),
  setItem: jest.fn(() => Promise.resolve()),
}));

import { loadActiveMealPlan } from '../../lib/food/mealPlanService';
import useAppStore from '../../store/useAppStore';
import MealPlanScreen from '../MealPlanScreen';

const nav = { goBack: jest.fn(), navigate: jest.fn(), getParent: jest.fn(() => ({ navigate: jest.fn() })) };
const store = {
  user: { id: 'u1' },
  userProfile: {},
  accessibility: { reduceMotion: true },
  addMealPlanExcludedFood: jest.fn(),
  setMealPlanPrefs: jest.fn(),
};

const slot = (n, reason, items = []) => ({
  slot: `meal_${n}`,
  mealId: `m${n}`,
  name: `Plate ${n}`,
  reason,
  totals: { kcal: 600, protein: 60.4, carbs: 90.2, fat: 19.4 },
  items,
  components: items.map(() => ({ food: 'x', g: 100 })),
});
const planOf = (slots) => ({
  prefs: {},
  schedule: ['rest'],
  targetSnapshot: { targetKcal: 2400 },
  days: [{ variant: 'rest', withinTolerance: true, totals: { kcal: 2400, protein: 240, carbs: 360, fat: 78 }, slots }],
});
const rice = (weightState) => ({ foodRef: 'curated:white_rice', name: 'White rice (cooked)', quantityG: 100, weightState });

async function mount(plan) {
  loadActiveMealPlan.mockResolvedValue({ id: 'rec1', plan });
  let tree;
  await act(async () => { tree = create(<MealPlanScreen navigation={nav} />); });
  return tree;
}
const text = (tree) => JSON.stringify(tree.toJSON());
const count = (hay, needle) => hay.split(needle).length - 1;
const byLabel = (tree, label) => tree.root.findAll((n) => n.props.accessibilityLabel === label && n.props.accessibilityRole === 'radio');
const checked = (tree, label) => byLabel(tree, label).some((n) => n.props.accessibilityState?.checked === true);

beforeEach(() => {
  jest.clearAllMocks();
  mockSafety = { known: true, suppressed: false, scoffPositive: false };
  useAppStore.mockImplementation((selector) => selector(store));
});

describe('F-276 and F-286: say it once', () => {
  test('four simple-start meals: "not enough history" appears once, not once per meal', async () => {
    const plan = planOf([1, 2, 3, 4].map((n) => slot(n, 'generic_start')));
    const t = text(await mount(plan));
    expect(count(t, 'not enough history')).toBe(1);
  });

  test('four ordinary macro-fit meals repeat no sentence under each plate', async () => {
    const plan = planOf([1, 2, 3, 4].map((n) => slot(n, 'macro_fit')));
    const t = text(await mount(plan));
    expect(count(t, 'This fits the calories and protein left for this meal.')).toBe(0);
    expect(count(t, 'Chosen to fit your calories and protein for the day')).toBe(1);
  });

  test('a meal still says what is true of it alone (kept, or one of your own)', async () => {
    const plan = planOf([slot(1, 'pinned'), slot(2, 'macro_fit'), slot(3, 'saved_meal')]);
    const t = text(await mount(plan));
    expect(count(t, 'You chose to keep this one.')).toBe(1);
    expect(count(t, 'This is one of your saved meals.')).toBe(1);
  });
});

describe('F-276: the Raw/Cooked switch always shows a selected state', () => {
  test('all foods raw selects "Raw or dry"', async () => {
    const tree = await mount(planOf([slot(1, 'macro_fit', [rice('raw')])]));
    expect(checked(tree, 'Show every weight raw or dry')).toBe(true);
    expect(checked(tree, 'Show every weight cooked')).toBe(false);
  });

  test('all foods cooked selects "Cooked"', async () => {
    const tree = await mount(planOf([slot(1, 'macro_fit', [rice('cooked')])]));
    expect(checked(tree, 'Show every weight cooked')).toBe(true);
  });

  test('foods set both ways select "Mixed" instead of showing neither option selected', async () => {
    const tree = await mount(planOf([slot(1, 'macro_fit', [rice('raw')]), slot(2, 'macro_fit', [rice('cooked')])]));
    expect(checked(tree, 'Show every weight raw or dry')).toBe(false);
    expect(checked(tree, 'Show every weight cooked')).toBe(false);
    const mixed = tree.root.findAll((n) => String(n.props.accessibilityLabel || '').startsWith('Weights are set a mix'));
    expect(mixed.some((n) => n.props.accessibilityState?.checked === true)).toBe(true);
  });

  test('each food shows Raw and Cooked with one of them selected, on chips of one width', async () => {
    const tree = await mount(planOf([slot(1, 'macro_fit', [rice('raw')])]));
    expect(checked(tree, 'Weigh White rice (cooked) raw')).toBe(true);
    expect(checked(tree, 'Weigh White rice (cooked) cooked')).toBe(false);
    const style = (label) => {
      const n = byLabel(tree, label)[0];
      return [].concat(n.props.style).flat(Infinity).filter(Boolean).reduce((a, s) => ({ ...a, ...s }), {});
    };
    expect(style('Weigh White rice (cooked) raw').minWidth).toBeGreaterThan(0);
    expect(style('Weigh White rice (cooked) raw').minWidth).toBe(style('Weigh White rice (cooked) cooked').minWidth);
  });
});

describe('F-276: one macro format and one main action', () => {
  test('macros read "60 P · 90 C · 19 F", the diary format', async () => {
    const t = text(await mount(planOf([slot(1, 'macro_fit')])));
    expect(t).toContain('60 P · 90 C · 19 F');
    expect(t).not.toMatch(/P 60 g/);
    expect(t).toContain('240 P · 360 C · 78 F');
  });

  // Re-pinned 2026-12-20: usability round one (F2-7): the one main button is the pinned footer (under the page), not a
  // button in the Ready-to-add panel; every other action stays a row of that panel.
  test('the one main button is pinned under the page and every other action stays reachable as a row', async () => {
    const tree = await mount(planOf([slot(1, 'macro_fit', [rice('raw')])]));
    const labels = tree.root.findAll((n) => n.props.accessibilityRole === 'button' && typeof n.props.onPress === 'function')
      .map((n) => n.props.accessibilityLabel);
    for (const want of ['Add this day, 2,400 kcal', 'Refresh meals', 'Shopping list', 'Create a week instead', 'Swap Plate 1 for something else', 'Keep Plate 1 in your plan']) {
      expect(labels).toContain(want);
    }
    const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'MealPlanScreen.js'), 'utf8');
    const foot = src.slice(src.indexOf('F-276: ONE main action'), src.indexOf('F2-7 (N-015, 2026-12-20): the one primary is pinned'));
    expect((foot.match(/<PrimaryButton\b/g) || []).length).toBe(0); // no copy left in the scroll
    expect(foot).not.toMatch(/<SecondaryButton\b/);
    expect((foot.match(/<TextAction\b/g) || []).length).toBe(0);
    expect((foot.match(/<NavRow\b/g) || []).length).toBe(4);
    // The pinned footer sits after the page, with the one primary Button.
    const pinned = src.slice(src.indexOf('F2-7 (N-015, 2026-12-20): the one primary is pinned'), src.indexOf('Meal-swap sheet'));
    expect((pinned.match(/<Button\b/g) || []).length).toBe(1);
    expect(pinned).toMatch(/variant="primary"/);
  });
});

// Usability round one (F2-7, N-015, 2026-12-20).
describe('F2-7: the pinned "Add this day" and the weights line', () => {
  const primary = (tree) => tree.root.findAll((n) => n.props.testID === 'meal-plan-add' && typeof n.props.onPress === 'function')[0];

  test('the footer reads "Add this day · 2,400 kcal" and nothing else in the page carries that label', async () => {
    const tree = await mount(planOf([slot(1, 'macro_fit', [rice('raw')])]));
    expect(primary(tree).props.title).toBe('Add this day \u00b7 2,400 kcal');
    // Exactly one control carries the label: the pinned one, no second copy in the scroll.
    expect(new Set(tree.root.findAll((n) => typeof n.props.title === 'string' && n.props.title.startsWith('Add this day')).map((n) => n.props.title)).size).toBe(1);
  });

  test.each([
    ['calm or an open flag (suppressed)', { known: true, suppressed: true, scoffPositive: false }],
    ['a positive screening score', { known: true, suppressed: false, scoffPositive: true }],
    ['a read that has not resolved', { known: false, suppressed: true, scoffPositive: false }],
  ])('figures withheld (%s): the footer says "Add this day" with no number', async (_n, safety) => {
    mockSafety = safety;
    const tree = await mount(planOf([slot(1, 'macro_fit', [rice('raw')])]));
    expect(primary(tree).props.title).toBe('Add this day');
    expect(primary(tree).props.accessibilityLabel).toBe('Add this day');
  });

  test('the Show weights switch carries one plain line saying what it changes', async () => {
    const t = text(await mount(planOf([slot(1, 'macro_fit', [rice('raw')])])));
    expect(t).toContain('Raw weighs food before cooking. Cooked weighs it on the plate.');
  });
});

// "Hide numbers" (D321 item 6): the figures go, what the person logs with stays.
test('Hide numbers: a planned day draws no calories or macros and can still be added', async () => {
  const { expectNumbersHidden } = require('../../__tests__/helpers/hiddenNumbers');
  const before = store.userProfile;
  try {
    await expectNumbersHidden({
      mount: async (hidden) => { store.userProfile = { ...before, hideNumbers: hidden }; return mount(planOf([slot(1, 'macro_fit', [rice('raw')])])); },
      keeps: ['Add this day', 'White rice (cooked)'],
    });
  } finally { store.userProfile = before; }
});
