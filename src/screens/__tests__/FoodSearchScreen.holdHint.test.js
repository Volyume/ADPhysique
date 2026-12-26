/**
 * Wave A C7 (2026-07-03): the "Add again" re-log rows (Recents / Favourites /
 * Frequents tabs, no active search) log on tap and open the portion editor on
 * long-press, but that was accessibilityHint-only — invisible to a sighted
 * user. This pins the one-time caption shown above a populated re-log list:
 * it renders while the '@volyume_seen_diary_food_hint' flag is unset, hides
 * once it's 'true', and is dismissed either by performing the long-press it
 * describes or by the caption's own "Got it" link — without changing what
 * the long-press itself does (still opens the picker).
 *
 * Same heavy-mock scaffold as FoodSearchScreen.test.js (confirmLog/
 * confirmQuickAdd) and MyMealsScreen.test.js: the DB layer, useAppStore,
 * navigation context, and FlashList are captured/mocked at the same
 * boundaries. FlashList is mocked outright (not rendered via the FlatList
 * shim) so the test can call renderItem({ item }) directly for the row
 * element and read ListHeaderComponent straight off the captured props,
 * exactly the pattern MyMealsScreen.test.js uses.
 */
// These suites are about the diary grouped by meal, so they run with its switch on (founder ruling 26 Dec 2026: flat diary by default, grouping optional).
jest.mock('../../lib/food/diaryGrouping', () => ({ ...jest.requireActual('../../lib/food/diaryGrouping'), isDiaryGrouped: () => true }));
import { create, act } from 'react-test-renderer';

// Telemetry is not under test here; its own storage use must not count as
// a hint being stored.
jest.mock('../../lib/telemetry/useScreenReady', () => ({ __esModule: true, default: () => {} }));
jest.mock('../../store/useAppStore', () => ({ __esModule: true, default: jest.fn() }));
jest.mock('zustand/react/shallow', () => ({ useShallow: (fn) => fn }));
// The screen's renderEmpty() now goes through the shared EmptyState -> Button
// primitive (Batch 2 EmptyState adoption), which pulls in expo-haptics
// transitively; expo-haptics throws under the Jest node environment when not
// mocked (see WeeklyCheckInScreen.scanEvidence.test.js for the same pattern).
jest.mock('../../lib/haptics', () => ({ selection: jest.fn(), commit: jest.fn(), press: jest.fn(), error: jest.fn() }));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: ({ children }) => children,
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@react-navigation/native', () => ({
  useFocusEffect: (cb) => { const React = require('react'); React.useEffect(() => cb(), [cb]); },
}));
jest.mock('../../components/Toast', () => ({ useToast: () => ({ show: jest.fn() }) }));
jest.mock('../../components/Skeleton', () => ({ SkeletonRow: () => null }));
jest.mock('../../components/food/CuratedMealSheet', () => () => null);
let capturedDetailProps = null;
jest.mock('../../components/food/FoodDetailSheet', () => (props) => {
  // Lane 3C (D230 R13): the screen mounts a second FoodDetailSheet for the
  // typed line's review, closed here (no food). This suite is about the
  // picker's sheet, so only an OPEN sheet is captured, as before.
  if (props.visible) capturedDetailProps = props;
  return null;
});
jest.mock('../../components/food/QuickAddSheet', () => () => null);
jest.mock('../../lib/observability', () => ({ audit: jest.fn() }));
jest.mock('../../components/food/FoodRow', () => () => null);

let capturedListProps = null;
jest.mock('@shopify/flash-list', () => ({
  // The row sits inside SwipeActionsRow (a swipe wrapper that adds no behaviour of its own): the tests read the row itself.
  FlashList: (props) => {
    capturedListProps = {
      ...props,
      renderItem: props.renderItem && ((info) => {
        const el = props.renderItem(info);
        return el && el.props && Array.isArray(el.props.actions) && el.props.children && !Array.isArray(el.props.children) ? el.props.children : el;
      }),
    };
    return null;
  },
}));

const mockGetItem = jest.fn(() => Promise.resolve(null));
const mockSetItem = jest.fn(() => Promise.resolve());
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: (...a) => mockGetItem(...a),
  setItem: (...a) => mockSetItem(...a),
}));

jest.mock('../../lib/food/db', () => ({
  logFoodEntry: jest.fn(),
  deleteFoodEntry: jest.fn(),
  getFavourites: jest.fn(() => Promise.resolve([])),
  getDislikes: jest.fn(() => Promise.resolve([])),
  cycleFoodPreference: jest.fn(),
  getAllCustomFoods: jest.fn(() => Promise.resolve([])),
  getFoodFrequents: jest.fn(() => Promise.resolve([])),
  // Re-pinned 2026-10-16: the Often tab now merges the device's own counts.
  getLocalFoodFrequents: jest.fn(() => Promise.resolve([])),
  getRollupForDay: jest.fn(() => Promise.resolve(null)),
  getLoggedMealSlotsForDay: jest.fn(() => Promise.resolve([])),
  applyCuratedMealToDiary: jest.fn(),
  applySavedMealToDiary: jest.fn(),
  upsertSlotRecent: jest.fn(() => Promise.resolve()),
  getSlotRecents: jest.fn(() => Promise.resolve([{ food_ref: 'off:chicken', last_quantity_g: 150 }])),
  // T1: recents now resolve through resolveSlotRecentRef (not resolveFoodRef
  // directly), so it can also resolve a saved meal's synthetic 'meal:<id>'
  // ref. Every ref in THIS file is a normal food ref, so it mirrors the
  // resolveFoodRef mock below exactly; the hold-hint behaviour under test is
  // unaffected by that indirection.
  resolveSlotRecentRef: jest.fn(() => Promise.resolve({
    food_ref: 'off:chicken', name: 'Chicken breast', kcal_100g: 165,
    protein_100g: 31, carbs_100g: 0, fat_100g: 3.6,
  })),
  // RE-POINTED (D230 R18, food level-up 2026-10-16): the screen has resolved
  // recents in ONE batched resolveSlotRecentRefs call and read the slot's
  // remembered portions since D138, and this mock never carried either, so
  // loadBrowse threw part-way and the old `catch (_) {}` hid it. That catch
  // now logs its cause (logError, which reads the error-log buffer from
  // AsyncStorage), so the harness carries the two calls the screen really
  // makes. The pins below are unchanged: no hint flag is read or written.
  resolveSlotRecentRefs: jest.fn((userId, refs) => Promise.resolve(new Map(refs.map((r) => [r, {
    food_ref: r, name: 'Chicken breast', kcal_100g: 165,
    protein_100g: 31, carbs_100g: 0, fat_100g: 3.6,
  }])))),
  getLastLoggedQuantities: jest.fn(async () => new Map()),
  getSlotRecentQuantities: jest.fn(() => Promise.resolve(new Map())),
}));
jest.mock('../../lib/database', () => ({ getNutritionTargets: jest.fn(() => Promise.resolve(null)) }));
jest.mock('../../lib/food/curatedMeals', () => ({ getCuratedCandidates: jest.fn(() => []) }));
jest.mock('../../lib/food/mealSuggest', () => ({
  rankSuggestions: jest.fn(() => ({ suggestions: [], remaining: null, perMeal: null })),
  mealsLeftToday: jest.fn(() => 1),
}));
// Re-pinned 2026-10-16: mergeFrequents is the real pure function (the Often tab merges local counts).
jest.mock('../../lib/food/frequents', () => ({
  refreshFrequentsIfStale: jest.fn(() => Promise.resolve()),
  mergeFrequents: (...a) => jest.requireActual('../../lib/food/frequents').mergeFrequents(...a),
}));
// The screen reads what is left today to name the Suggested tab; that read is not this suite's subject.
jest.mock('../../lib/food/remainingToday', () => ({
  ...jest.requireActual('../../lib/food/remainingToday'),
  readRemainingToday: jest.fn(() => Promise.resolve(null)),
}));
jest.mock('../../lib/food/waterfall', () => ({ searchFoods: jest.fn(() => Promise.resolve([])) }));
jest.mock('../../lib/food/sources/localCache', () => ({
  resolveFoodRef: jest.fn(() => Promise.resolve({
    food_ref: 'off:chicken', name: 'Chicken breast', kcal_100g: 165,
    protein_100g: 31, carbs_100g: 0, fat_100g: 3.6,
  })),
}));

import useAppStore from '../../store/useAppStore';
import FoodSearchScreen from '../FoodSearchScreen';

const store = { user: { id: 'u1' }, userProfile: {}, accessibility: { energyUnit: 'kcal' } };

function makeNav() {
  return { navigate: jest.fn(), goBack: jest.fn(), replace: jest.fn(), setParams: jest.fn() };
}

async function flush() {
  await act(async () => { await Promise.resolve(); await Promise.resolve(); await Promise.resolve(); });
}

function mountScreen(route) {
  const nav = makeNav();
  create(<FoodSearchScreen navigation={nav} route={route} />);
  return nav;
}

beforeEach(() => {
  jest.clearAllMocks();
  capturedListProps = null;
  capturedDetailProps = null;
  mockGetItem.mockResolvedValue(null);
  useAppStore.mockImplementation((selector) => selector(store));
});

describe('FoodSearchScreen repeat-row confirmation', () => {
  test('does not render a hidden-gesture hint now that tap opens confirmation', async () => {
    const route = { params: { mealSlot: 'snack', entryDate: '2026-07-03' } };
    mountScreen(route);
    await flush();

    // LOC-882 D4: the meals-per-day preference is read on every open (the meal name folds like the diary's); no hint key is.
    // RE-ANCHORED (founder ruling 26 Dec 2026: flat diary by default, grouping optional): the grouping choice is read too.
    expect(mockGetItem.mock.calls.map((c) => c[0])).toEqual(['@volyume_meals_per_day', '@volyume_diary_group_meals']);
    expect(capturedListProps).toBeTruthy();
    expect(capturedListProps.ListHeaderComponent).toBeUndefined();
  });

  test('tapping a recent food opens the detail sheet at its exact remembered portion', async () => {
    const route = { params: { mealSlot: 'snack', entryDate: '2026-07-03' } };
    mountScreen(route);
    await flush();

    const row = capturedListProps.renderItem({
      item: { type: 'row', key: 'recents-off:chicken', food: {
        food_ref: 'off:chicken', name: 'Chicken breast', kcal_100g: 165, last_quantity_g: 150,
      } },
    });
    await act(async () => { row.props.onPress(); });
    await flush();
    expect(capturedDetailProps.food.food_ref).toBe('off:chicken');
    expect(capturedDetailProps.initialQuantityG).toBe(150);
  });

  test('long-press remains a preference action and carries no portion hint', async () => {
    const route = { params: { mealSlot: 'snack', entryDate: '2026-07-03' } };
    mountScreen(route);
    await flush();

    expect(capturedListProps.ListHeaderComponent).toBeUndefined();
    const row = capturedListProps.renderItem({
      item: { type: 'row', key: 'recents-off:chicken', food: { food_ref: 'off:chicken', name: 'Chicken breast', kcal_100g: 165 } },
    });
    expect(row.props.longPressHint).toBeUndefined();
    // Tap still one-tap re-logs; long-press still opens the picker (unchanged
    // behaviour — the hint only adds a side-effect, not a new handler).
    expect(typeof row.props.onPress).toBe('function');
    expect(typeof row.props.onLongPress).toBe('function');

    await act(async () => { row.props.onLongPress(); });
    await flush();

    expect(mockSetItem).not.toHaveBeenCalled();
    expect(capturedListProps.ListHeaderComponent).toBeUndefined();
  });

  test('there is no hint dismissal state to persist', async () => {
    const route = { params: { mealSlot: 'snack', entryDate: '2026-07-03' } };
    mountScreen(route);
    await flush();

    expect(capturedListProps.ListHeaderComponent).toBeUndefined();
    expect(mockSetItem).not.toHaveBeenCalled();
  });
});
