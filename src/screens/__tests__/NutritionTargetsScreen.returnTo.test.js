/**
 * NutritionTargetsScreen — the caller's return trip (A6, certification
 * 2026-09-05).
 *
 * What this pins: when a screen sends someone here with
 * `returnToTab`/`returnToScreen`, leaving this screen takes them BACK to that
 * screen, not to the destination tab's root. MealPlanScreen.js:430-434 has
 * always passed those params when a missing target blocked plan generation
 * ("Set your nutrition targets first, then your plan builds from them"), and
 * nothing read them, so Back landed on the Coach tab root and the meal plan
 * the person was building was gone.
 *
 * And the other half, which is what makes this safe: with no such params the
 * screen must not intercept anything, so the ordinary Settings → Nutrition
 * targets → back journey is untouched.
 *
 * Driven against the REAL screen with its data boundary mocked: the listener
 * React Navigation would fire is captured from the navigation stub and
 * invoked, so this exercises the actual handler rather than its shape.
 */
import { create, act } from 'react-test-renderer';
// The meals control shows only with the diary grouped by meal (founder ruling 26 Dec 2026: flat diary by default, grouping optional).
let mockGrouped = true;
jest.mock('../../lib/food/diaryGrouping', () => {
  const actual = jest.requireActual('../../lib/food/diaryGrouping');
  return { ...actual, isDiaryGrouped: () => mockGrouped ?? actual.isDiaryGrouped() };
});

jest.mock('../../store/useAppStore', () => ({ __esModule: true, default: jest.fn() }));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: ({ children }) => children,
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@expo/vector-icons/Ionicons', () => () => null);
jest.mock('../../components/BackHeader', () => () => null);
jest.mock('../../components/BottomSheet', () => {
  const { createContext } = require('react');
  return {
    __esModule: true,
    default: () => null,
    InsideBottomSheetContext: createContext(false),
  };
});
jest.mock('../../components/Toast', () => ({ useToast: () => ({ show: jest.fn() }) }));
jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
  selectionAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
}));
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(() => Promise.resolve(null)),
  setItem: jest.fn(() => Promise.resolve()),
  removeItem: jest.fn(() => Promise.resolve()),
}));
jest.mock('../../lib/database', () => ({
  saveNutritionTargets: jest.fn(async () => {}),
  getNutritionTargets: jest.fn(async () => null),
  logBodyMetric: jest.fn(async () => {}),
  getUserBodyProfile: jest.fn(async () => null),
  getLatestBodyWeight: jest.fn(async () => null),
  getLatestBodyComposition: jest.fn(async () => null),
}));
jest.mock('../../lib/food/mealPlanService', () => ({
  reviewTargetChangeAgainstActivePlan: jest.fn(async () => ({ action: 'KEEP' })),
  commitReconciledPlan: jest.fn(async () => ({})),
  regenerateActiveMealPlan: jest.fn(async () => ({})),
  CONTINUITY_ACTION: { KEEP: 'KEEP', ADJUST: 'ADJUST', REBUILD: 'REBUILD' },
  REBUILD_REASON: {},
}));
jest.mock('../../lib/effectiveMaintenanceService', () => ({
  resolveEffectiveMaintenanceForUser: jest.fn(async () => null),
}));

import useAppStore from '../../store/useAppStore';
import NutritionTargetsScreen from '../NutritionTargetsScreen';

const store = { user: { id: 'user-1' }, userProfile: {}, units: 'metric', accessibility: { reduceMotion: true } };

function makeNav() {
  const parent = { navigate: jest.fn(), getState: jest.fn(() => ({ routes: [] })), dispatch: jest.fn() };
  const listeners = {};
  const nav = {
    navigate: jest.fn(),
    goBack: jest.fn(),
    dispatch: jest.fn(),
    setOptions: jest.fn(),
    addListener: jest.fn((event, cb) => { listeners[event] = cb; return () => { delete listeners[event]; }; }),
    getParent: () => parent,
  };
  return { nav, parent, listeners };
}

async function mount(params) {
  const { nav, parent, listeners } = makeNav();
  let tree;
  await act(async () => {
    tree = create(<NutritionTargetsScreen navigation={nav} route={{ params }} />);
  });
  return { tree, nav, parent, listeners };
}

beforeEach(() => {
  jest.clearAllMocks();
  useAppStore.mockImplementation((sel) => (typeof sel === 'function' ? sel(store) : store));
});

describe("NutritionTargetsScreen honours a caller's return params", () => {
  test('leaving returns to the screen that sent the person here, cross-tab', async () => {
    // Exactly what MealPlanScreen.js:430-434 passes.
    const { nav, parent, listeners, tree } = await mount({
      source: 'meal_plan_no_target',
      returnToTab: 'DiaryTab',
      returnToScreen: 'MealPlan',
    });

    expect(typeof listeners.beforeRemove).toBe('function');
    const event = { preventDefault: jest.fn(), data: { action: { type: 'GO_BACK' } } };
    act(() => { listeners.beforeRemove(event); });

    expect(event.preventDefault).toHaveBeenCalled();
    // navigateCrossTab's contract: go through the tab navigator, and do not
    // let the destination open on its own initial route.
    expect(parent.navigate).toHaveBeenCalledWith('DiaryTab', { screen: 'MealPlan', initial: false });
    expect(nav.goBack).not.toHaveBeenCalled();

    await act(async () => { tree.unmount(); });
  });

  test('a second removal is not intercepted again', async () => {
    const { parent, listeners, tree } = await mount({
      returnToTab: 'DiaryTab', returnToScreen: 'MealPlan',
    });
    const first = { preventDefault: jest.fn(), data: { action: {} } };
    const second = { preventDefault: jest.fn(), data: { action: {} } };

    act(() => { listeners.beforeRemove(first); });
    act(() => { listeners.beforeRemove(second); });

    expect(second.preventDefault).not.toHaveBeenCalled();
    expect(parent.navigate).toHaveBeenCalledTimes(1);

    await act(async () => { tree.unmount(); });
  });

  test('with no return params nothing is intercepted: back behaves as before', async () => {
    const { nav, parent, listeners, tree } = await mount({});

    expect(listeners.beforeRemove).toBeUndefined();
    expect(nav.addListener).not.toHaveBeenCalledWith('beforeRemove', expect.any(Function));
    expect(parent.navigate).not.toHaveBeenCalled();

    await act(async () => { tree.unmount(); });
  });

  test('the screen tolerates being opened with no route params at all', async () => {
    const { listeners, tree } = await mount(undefined);

    expect(listeners.beforeRemove).toBeUndefined();

    await act(async () => { tree.unmount(); });
  });
});

describe('NutritionTargets on a failed read (D255 rule 5)', () => {
  test('draws the failure with Try again, never the first-time setup', async () => {
    const { getNutritionTargets } = require('../../lib/database');
    useAppStore.mockImplementation((selector) => selector(store));
    getNutritionTargets.mockRejectedValue(new Error('db'));
    let tree;
    await act(async () => { tree = create(<NutritionTargetsScreen navigation={makeNav().nav ?? makeNav()} route={{ params: {} }} />); });
    await act(async () => { await new Promise((r) => setImmediate(r)); });
    const text = JSON.stringify(tree.toJSON());
    expect(text).toContain('Could not load your nutrition targets');
    expect(text).not.toContain('Calculate your personalised');
    getNutritionTargets.mockResolvedValue(null);
  });
});

// Review of 26 Dec 2026: "Diary meals per day" has its one control here, so it is on this page for everyone. These are the
// behaviour tests the removed Meals sheet carried (its count half).
describe('"Diary meals per day" with no targets', () => {
  const AsyncStorage = require('@react-native-async-storage/async-storage');
  const KEY = '@volyume_meals_per_day';
  const chips = (tree) => tree.root.findAll((n) => /^\d+ meals per day/.test(String(n.props?.accessibilityLabel ?? ''))
    && typeof n.props?.onPress === 'function', { deep: false });
  const selected = (tree) => chips(tree).filter((n) => tree.root.findAll((h) => typeof h.type === 'string'
    && h.props?.accessibilityLabel === n.props.accessibilityLabel
    && (h.props.accessibilityState?.selected || h.props.accessibilityState?.checked)).length > 0).map((n) => n.props.accessibilityLabel);
  const open = async (userProfile, stored = null) => {
    useAppStore.mockImplementation((sel) => { const s = { ...store, userProfile }; return typeof sel === 'function' ? sel(s) : s; });
    AsyncStorage.getItem.mockImplementation(async (k) => (k === KEY ? stored : null));
    const mounted = await mount({});
    await act(async () => { await new Promise((r) => setImmediate(r)); });
    return mounted;
  };
  afterEach(() => { AsyncStorage.getItem.mockImplementation(() => Promise.resolve(null)); });
  const NOT_SET_UP = { coachingDeferred: true };

  test.each([['coaching not set up', NOT_SET_UP], ['set up, nothing calculated yet', {}]])('%s: the control and what it does', async (_n, profile) => {
    const { tree } = await open(profile);
    const text = JSON.stringify(tree.toJSON());
    expect(text).toContain('Sets how many meals your diary shows.');
    expect(text).not.toContain('protein target above');
    // The bounds: 3 to 8, and the diary's own default shown when nothing was chosen.
    expect(chips(tree).map((n) => n.props.accessibilityLabel)).toEqual([3, 4, 5, 6, 7, 8].map((n) => `${n} meals per day`));
    expect(selected(tree)).toEqual(['4 meals per day']);
    await act(async () => { tree.unmount(); });
  });

  test('a choice is saved under the key the diary reads, and shown', async () => {
    const { tree } = await open(NOT_SET_UP);
    act(() => { chips(tree)[5].props.onPress(); });
    expect(AsyncStorage.setItem).toHaveBeenCalledWith(KEY, '8');
    expect(selected(tree)).toEqual(['8 meals per day']);
    await act(async () => { tree.unmount(); });
  });

  test('a saved count is shown; one outside 3 to 8 is not taken', async () => {
    const saved = await open(NOT_SET_UP, '6');
    expect(selected(saved.tree)).toEqual(['6 meals per day']);
    for (const bad of ['2', '9', 'x']) {
      // eslint-disable-next-line no-await-in-loop
      const { tree } = await open(NOT_SET_UP, bad);
      expect(selected(tree)).toEqual(['4 meals per day']);
    }
    expect(AsyncStorage.setItem).not.toHaveBeenCalledWith(KEY, expect.anything());
  });

  test("set-up opens across tabs from Nutrition's copy of the page, and in place from Coach's", async () => {
    const { tree, nav, parent } = await open(NOT_SET_UP);
    const press = () => act(() => {
      tree.root.findAll((n) => n.props?.accessibilityLabel === 'Set up coaching' && typeof n.props?.onPress === 'function')[0].props.onPress();
    });
    nav.getState = () => ({ routeNames: ['Diary', 'NutritionTargets'] });
    press();
    expect(parent.navigate).toHaveBeenCalledWith('ProfileTab', { screen: 'CoachingSetup', initial: false });
    expect(nav.navigate).not.toHaveBeenCalled();
    nav.getState = () => ({ routeNames: ['You', 'NutritionTargets', 'CoachingSetup'] });
    press();
    expect(nav.navigate).toHaveBeenCalledWith('CoachingSetup');
    await act(async () => { tree.unmount(); });
  });
});

// Founder ruling 26 Dec 2026: flat diary by default, grouping optional.
describe('"Group diary by meal"', () => {
  const AsyncStorage = require('@react-native-async-storage/async-storage');
  afterEach(() => { mockGrouped = true; });
  const sw = (tree) => tree.root.findAll((n) => n.props?.accessibilityLabel === 'Group diary by meal' && typeof n.props?.onValueChange === 'function')[0];
  const chips = (tree) => tree.root.findAll((n) => typeof n.type === 'string' && /^\d+ meals per day/.test(String(n.props?.accessibilityLabel ?? '')));

  test('is off for a person who has set a meal count, hides that control, and turning it on stores the choice and shows it', async () => {
    mockGrouped = null; // the real stored choice
    AsyncStorage.getItem.mockImplementation((k) => Promise.resolve(k === '@volyume_meals_per_day' ? '6' : null));
    const { tree } = await mount({});
    expect(sw(tree).props.value).toBe(false);
    expect(JSON.stringify(tree.toJSON())).toContain('Off: one list for the day. On: the day is split into numbered meals.');
    expect(chips(tree)).toHaveLength(0);
    await act(async () => { sw(tree).props.onValueChange(true); });
    expect(AsyncStorage.setItem).toHaveBeenCalledWith('@volyume_diary_group_meals', '1');
    expect(sw(tree).props.value).toBe(true);
    expect(chips(tree).length).toBeGreaterThan(0);
    await act(async () => { sw(tree).props.onValueChange(false); });
    expect(AsyncStorage.setItem).toHaveBeenLastCalledWith('@volyume_diary_group_meals', '0');
    expect(chips(tree)).toHaveLength(0);
    AsyncStorage.getItem.mockImplementation(() => Promise.resolve(null));
    await act(async () => { tree.unmount(); });
  });
});
