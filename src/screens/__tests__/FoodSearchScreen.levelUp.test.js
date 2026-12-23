/**
 * FoodSearchScreen, the food level-up's add path (D230 Wave 2, lane 2A;
 * docs/audit/food-levelup-2026-10-16/03-ASSESSMENT-AND-PLAN.md 4.4).
 *
 * Mounted against the real screen, with the same boundaries the other
 * FoodSearchScreen suites mock (the DB layer, the store, navigation, the
 * sheets). FlashList renders its header, its rows and its empty state in
 * order, so the position of a block on screen is what the test reads. FoodRow
 * is reduced to its name so the order is legible, and its props are captured
 * so a test can press its "+" exactly as a finger would.
 *
 * What this suite pins, and why each pin is written to fail:
 *  - R7 "Around this time" renders on the Recent tab only when adding to
 *    TODAY, only when it has something to offer, ABOVE the slot recents, and
 *    never offers a food the slot recents already show. It reads the last 60
 *    days up to yesterday, and each row carries the portion last eaten. When
 *    it has rows, the search box does not grab the keyboard over them.
 *  - R5 the day line ("For Wednesday 14 October.") shows only when the add is
 *    not for today, in the add sheet's own words (diaryDates.entryDateLine).
 *  - R6 logging the plate shows ONE undo toast naming the meal ("2 foods added
 *    to Brekkie.", one food: "Oats added to Brekkie."), and its Undo deletes
 *    EVERY row the plate wrote, not just the first.
 *    RE-POINTED (D230 R10, lane 3A): the plate is ONE logFoodEntries call and
 *    its Undo is ONE deleteFoodEntries call (both were one call per food). A
 *    failed write is all-or-nothing, so the "1 of 2 foods were added"
 *    half-state is gone: the failure says nothing was added and the plate
 *    stays up.
 *  - R4/R16 every tab is a 48 dp target by its own height with no hit slop,
 *    and the selected tab is drawn in ink (textPrimary label and rule), never
 *    amber.
 */
import { create, act } from 'react-test-renderer';

const mockToastShow = jest.fn();
const mockRowProps = {};
const mockSheetProps = {};
const mockChooserProps = { current: null };
let mockListProps = null;

jest.mock('../../store/useAppStore', () => ({ __esModule: true, default: jest.fn() }));
jest.mock('zustand/react/shallow', () => ({ useShallow: (fn) => fn }));
jest.mock('../../lib/haptics', () => ({ selection: jest.fn(), commit: jest.fn(), press: jest.fn(), error: jest.fn() }));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: ({ children }) => children,
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@shopify/flash-list', () => ({
  FlashList: (props) => {
    mockListProps = props;
    const React = require('react');
    const { View } = require('react-native');
    const { data = [], renderItem, ListHeaderComponent, ListEmptyComponent } = props;
    return (
      <View>
        {ListHeaderComponent ?? null}
        {data.length
          ? data.map((item, index) => (
            <React.Fragment key={item.key ?? index}>{renderItem({ item, index })}</React.Fragment>
          ))
          : (ListEmptyComponent ?? null)}
      </View>
    );
  },
}));
jest.mock('@react-navigation/native', () => ({
  useFocusEffect: (cb) => { const React = require('react'); React.useEffect(() => cb(), [cb]); },
}));
jest.mock('../../components/Toast', () => ({ useToast: () => ({ show: mockToastShow }) }));
jest.mock('../../components/Skeleton', () => ({ SkeletonRow: () => null }));
jest.mock('../../components/food/CuratedMealSheet', () => () => null);
// Usability round one (F1-5): the add sheet's props are captured so a test can press its "Add" exactly as a finger would.
jest.mock('../../components/food/FoodDetailSheet', () => (props) => {
  if (props.mode === 'add' && props.saveTitle == null) Object.assign(mockSheetProps, props);
  return null;
});
// F1-2: the meal chooser is the kit's ChoiceSheet; its props are captured the same way.
jest.mock('../../components/ChoiceSheet', () => (props) => {
  mockChooserProps.current = props;
  return null;
});
jest.mock('../../components/food/QuickAddSheet', () => () => null);
jest.mock('../../components/food/FoodRow', () => (props) => {
  mockRowProps[props.food.name] = props;
  const { Text } = require('react-native');
  return <Text>{`row:${props.food.name}`}</Text>;
});
jest.mock('../../lib/observability', () => ({ audit: jest.fn() }));
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(() => Promise.resolve(null)),
  setItem: jest.fn(() => Promise.resolve()),
}));
jest.mock('@react-native-community/netinfo', () => ({
  __esModule: true,
  default: { fetch: jest.fn(() => Promise.resolve({ isConnected: true, isInternetReachable: true })) },
}));

const mockGetSlotRecents = jest.fn(() => Promise.resolve([]));
const mockGetEntriesForClockWindow = jest.fn(() => Promise.resolve([]));
const mockLogFoodEntry = jest.fn();
const mockLogFoodEntries = jest.fn();
const mockDeleteFoodEntry = jest.fn(() => Promise.resolve(true));
const mockDeleteFoodEntries = jest.fn(() => Promise.resolve(2));
jest.mock('../../lib/food/db', () => ({
  logFoodEntry: (...a) => mockLogFoodEntry(...a),
  logFoodEntries: (...a) => mockLogFoodEntries(...a),
  deleteFoodEntry: (...a) => mockDeleteFoodEntry(...a),
  deleteFoodEntries: (...a) => mockDeleteFoodEntries(...a),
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
  upsertSlotRecent: jest.fn(() => Promise.resolve()),
  getSlotRecents: (...a) => mockGetSlotRecents(...a),
  getSlotRecentQuantities: jest.fn(() => Promise.resolve(new Map())),
  resolveSlotRecentRefs: jest.fn((userId, refs) => Promise.resolve(new Map(refs.map((r) => [r, {
    food_ref: r, name: `Recent ${r}`, kcal_100g: 100, protein_100g: 10, carbs_100g: 10, fat_100g: 2,
  }])))),
  getEntriesForClockWindow: (...a) => mockGetEntriesForClockWindow(...a),
}));
const mockGetTargets = jest.fn(() => Promise.resolve(null));
jest.mock('../../lib/database', () => ({ getNutritionTargets: (...a) => mockGetTargets(...a) }));
jest.mock('../../lib/food/curatedMeals', () => ({ getCuratedCandidates: jest.fn(() => []) }));
const mockRank = jest.fn(() => ({ suggestions: [], remaining: null, perMeal: null }));
jest.mock('../../lib/food/mealSuggest', () => ({
  rankSuggestions: (...a) => mockRank(...a),
  mealsLeftToday: jest.fn(() => 1),
}));
// F1-4: what is left today, with the Diary's own withhold, is read through this one function.
const mockReadRemaining = jest.fn(() => Promise.resolve({ withheld: false, remainingKcal: 1025 }));
jest.mock('../../lib/food/remainingToday', () => ({ readRemainingToday: (...a) => mockReadRemaining(...a) }));
// Re-pinned 2026-10-16: mergeFrequents is the real pure function (the Often tab merges local counts).
jest.mock('../../lib/food/frequents', () => ({
  refreshFrequentsIfStale: jest.fn(() => Promise.resolve()),
  mergeFrequents: (...a) => jest.requireActual('../../lib/food/frequents').mergeFrequents(...a),
}));
const mockSearchFoods = jest.fn(() => Promise.resolve([]));
jest.mock('../../lib/food/waterfall', () => ({ searchFoods: (...a) => mockSearchFoods(...a) }));
// The shared allergen guard, so a test can say "this food asks first" (the real guard is
// pinned in allergenGuard's own suite; here only that the one-tap path calls it).
const mockConfirmFood = jest.fn(() => Promise.resolve(true));
jest.mock('../../lib/food/allergenGuard', () => ({
  confirmFoodBeforeLogging: (...a) => mockConfirmFood(...a),
  confirmItemsBeforeLogging: jest.fn(() => Promise.resolve(true)),
}));
const mockResolveFoodRefs = jest.fn((userId, refs) => Promise.resolve(new Map(refs.map((r) => [r, {
  food_ref: r, name: `Clock ${r}`, kcal_100g: 100, protein_100g: 10, carbs_100g: 10, fat_100g: 2,
}]))));
jest.mock('../../lib/food/sources/localCache', () => ({
  resolveFoodRefs: (...a) => mockResolveFoodRefs(...a),
}));

import useAppStore from '../../store/useAppStore';
import { todayLocalKey } from '../../lib/dayKey';
import { entryDateLine, shiftDate } from '../../lib/food/diaryDates';
import { setMealLabelOverrides } from '../../lib/food/mealSlots';
import { resolveTheme } from '../../styles/theme';

// Flag on (LOC-852): the screen reads the one live light palette (ink #191B1E), not the
// frozen dark-boot `colors` export (#FFFFFF), so the expected colours come from the resolver.
const colors = resolveTheme({}).colors;
import { touchTarget } from '../../styles/layout';
import FoodSearchScreen from '../FoodSearchScreen';

const store = { user: { id: 'u1' }, userProfile: {}, accessibility: { energyUnit: 'kcal' } };
const DAY_MS = 24 * 60 * 60 * 1000;

function makeNav() {
  return { navigate: jest.fn(), goBack: jest.fn(), replace: jest.fn(), setParams: jest.fn() };
}

async function flush() {
  await act(async () => {
    for (let i = 0; i < 8; i += 1) await Promise.resolve(); // eslint-disable-line no-await-in-loop
  });
}

async function mount(params) {
  let tree;
  const nav = makeNav();
  await act(async () => { tree = create(<FoodSearchScreen navigation={nav} route={{ params }} />); });
  mockMounted.push(tree);
  await flush();
  return { tree, nav };
}

// Every visible string, in the order it is drawn.
function textsInOrder(tree) {
  return tree.root.findAll((n) => n.type === 'Text' && Array.isArray(n.children)
    && n.children.every((c) => typeof c === 'string'))
    .map((n) => n.children.join(''));
}

// The pressable tabs themselves: the shared `Press` (it carries the spoken `label`; the layers it
// draws through repeat the same role and are not counted). RE-POINTED (LOC-865): tabs were a
// TouchableOpacity, now `Press`.
function findTabs(tree) {
  return tree.root.findAll((n) => typeof n.type !== 'string'
    && n.props?.accessibilityRole === 'tab' && typeof n.props.onPress === 'function'
    && typeof n.props.label === 'string');
}

function flatStyle(style) {
  return Object.assign({}, ...[].concat(style).flat(Infinity).filter(Boolean));
}

// Every mounted screen is unmounted after its test. A screen left mounted re-renders late (a timer, a read that
// resolves in the next test) and hands the shared sheet double its own stale props: the next test then saves through a
// sheet with no food and finds no toast. Seen as an intermittent failure of the "Scan next" test.
const mockMounted = [];
afterEach(async () => {
  const trees = mockMounted.splice(0);
  await act(async () => { trees.forEach((tree) => tree.unmount()); });
});

beforeEach(() => {
  jest.clearAllMocks();
  for (const k of Object.keys(mockRowProps)) delete mockRowProps[k];
  mockListProps = null;
  setMealLabelOverrides({});
  useAppStore.mockImplementation((selector) => selector(store));
  mockGetSlotRecents.mockResolvedValue([]);
  mockGetEntriesForClockWindow.mockResolvedValue([]);
  mockConfirmFood.mockResolvedValue(true);
  mockSearchFoods.mockResolvedValue([]);
  // Usability round one (lane F1) defaults.
  // The one-tap suite swaps the batched resolve for its own foods; every test starts from the generic stand-ins.
  require('../../lib/food/db').resolveSlotRecentRefs.mockImplementation((userId, refs) => Promise.resolve(new Map(refs.map((r) => [r, {
    food_ref: r, name: `Recent ${r}`, kcal_100g: 100, protein_100g: 10, carbs_100g: 10, fat_100g: 2,
  }]))));
  mockChooserProps.current = null;
  for (const k of Object.keys(mockSheetProps)) delete mockSheetProps[k];
  mockGetTargets.mockResolvedValue(null);
  mockReadRemaining.mockResolvedValue({ withheld: false, remainingKcal: 1025 });
  mockRank.mockReturnValue({ suggestions: [], remaining: null, perMeal: null });
});

describe('R7: "Around this time" on the Recent tab', () => {
  // Eaten at this very clock time on earlier days, so the rows sit inside the
  // 90-minute window whatever time the suite runs.
  const sameTime = (daysAgo) => Date.now() - daysAgo * DAY_MS;

  test('renders above the slot recents when adding to today, without repeating a recent food', async () => {
    mockGetSlotRecents.mockResolvedValue([{ food_ref: 'off:oats', last_quantity_g: 60 }]);
    mockGetEntriesForClockWindow.mockResolvedValue([
      { food_ref: 'off:oats', eaten_at: sameTime(1), quantity_g: 60, entry_date: shiftDate(todayLocalKey(), -1) },
      { food_ref: 'off:banana', eaten_at: sameTime(2), quantity_g: 118, entry_date: shiftDate(todayLocalKey(), -2) },
      { food_ref: 'off:banana', eaten_at: sameTime(3), quantity_g: 120, entry_date: shiftDate(todayLocalKey(), -3) },
      { food_ref: 'off:coffee', eaten_at: sameTime(4), quantity_g: 250, entry_date: shiftDate(todayLocalKey(), -4) },
    ]);
    const { tree } = await mount({ mealSlot: 'breakfast', entryDate: todayLocalKey() });

    const today = todayLocalKey();
    expect(mockGetEntriesForClockWindow).toHaveBeenCalledWith('u1', {
      fromDate: shiftDate(today, -60), toDate: shiftDate(today, -1),
    });
    // ONE batched resolve for the ranked refs, the slot recent left out.
    const clockCall = mockResolveFoodRefs.mock.calls.find(([, refs]) => refs.includes('off:banana'));
    expect(clockCall[1]).toEqual(['off:banana', 'off:coffee']);

    const lines = textsInOrder(tree);
    const label = lines.indexOf('Around this time');
    const banana = lines.indexOf('row:Clock off:banana');
    const coffee = lines.indexOf('row:Clock off:coffee');
    const recentsLabel = lines.indexOf('Recent at Meal 1');
    const recentOats = lines.indexOf('row:Recent off:oats');
    expect(label).toBeGreaterThan(-1);
    expect(label).toBeLessThan(banana);
    expect(banana).toBeLessThan(coffee);
    expect(coffee).toBeLessThan(recentsLabel);
    expect(recentsLabel).toBeLessThan(recentOats);
    expect(lines).not.toContain('row:Clock off:oats');

    // The row carries the portion last eaten, which its "+" and its sheet use.
    expect(mockRowProps['Clock off:banana'].food.last_quantity_g).toBe(118);
    expect(typeof mockRowProps['Clock off:banana'].onAdd).toBe('function');
    expect(typeof mockRowProps['Clock off:banana'].onPress).toBe('function');
  });

  test('is absent, and never read, when the add is not for today', async () => {
    mockGetEntriesForClockWindow.mockResolvedValue([
      { food_ref: 'off:banana', eaten_at: sameTime(2), quantity_g: 118, entry_date: '2026-07-01' },
    ]);
    const { tree } = await mount({ mealSlot: 'breakfast', entryDate: shiftDate(todayLocalKey(), -2) });
    expect(mockGetEntriesForClockWindow).not.toHaveBeenCalled();
    expect(textsInOrder(tree)).not.toContain('Around this time');
    expect(mockListProps.ListHeaderComponent).toBeUndefined();
  });

  test('is absent when nothing was eaten around this time', async () => {
    mockGetSlotRecents.mockResolvedValue([{ food_ref: 'off:oats', last_quantity_g: 60 }]);
    mockGetEntriesForClockWindow.mockResolvedValue([
      // Twelve hours away from now on the clock.
      { food_ref: 'off:late', eaten_at: Date.now() - 2 * DAY_MS + 12 * 60 * 60 * 1000, quantity_g: 100, entry_date: '2026-07-01' },
    ]);
    const { tree } = await mount({ mealSlot: 'breakfast', entryDate: todayLocalKey() });
    expect(mockGetEntriesForClockWindow).toHaveBeenCalled();
    const lines = textsInOrder(tree);
    expect(lines).not.toContain('Around this time');
    expect(lines).not.toContain('Recent at Meal 1');
    expect(lines).toContain('row:Recent off:oats');
    expect(mockListProps.ListHeaderComponent).toBeUndefined();
  });

  // RE-POINTED (LOC-865, F-269): the search box is focused on open whatever the lists hold
  // (a person who wants a recent food taps it; one who wants to type is already in the box). The
  // keyboard is put away when a food is chosen (FoodSearchScreen.openPicker).
  test('a meal with something to tap still opens with the search box focused (F-269)', async () => {
    mockGetSlotRecents.mockResolvedValue([]);
    mockGetEntriesForClockWindow.mockResolvedValue([
      { food_ref: 'off:banana', eaten_at: sameTime(2), quantity_g: 118, entry_date: '2026-07-01' },
    ]);
    const { tree } = await mount({ mealSlot: 'meal_5', entryDate: todayLocalKey() });
    expect(textsInOrder(tree)).toContain('row:Clock off:banana');
    const input = tree.root.findByProps({ accessibilityLabel: 'Search foods or brands' });
    expect(input.props.autoFocus).toBe(true);
  });

  test('belongs to the Recent tab only', async () => {
    mockGetEntriesForClockWindow.mockResolvedValue([
      { food_ref: 'off:banana', eaten_at: sameTime(2), quantity_g: 118, entry_date: '2026-07-01' },
    ]);
    const { tree } = await mount({ mealSlot: 'breakfast', entryDate: todayLocalKey(), initialTab: 'favourites' });
    expect(textsInOrder(tree)).not.toContain('Around this time');
  });
});

describe('R5: the header names the meal', () => {
  // Re-pinned 2026-12-20: usability round one (N-002): the title reads "Add food" and the meal is the header's own
  // tappable control, in the person's own name for it (the renamed name when the meal has one).
  test('the header control names the meal, the renamed name when the meal has one', async () => {
    const { tree } = await mount({ mealSlot: 'breakfast', entryDate: todayLocalKey() });
    expect(textsInOrder(tree)).toContain('Add food');
    expect(textsInOrder(tree)).toContain('Meal 1');
    setMealLabelOverrides({ meal_1: 'Brekkie' });
    const renamed = await mount({ mealSlot: 'meal_1', entryDate: todayLocalKey() });
    expect(textsInOrder(renamed.tree)).toContain('Brekkie');
    expect(textsInOrder(renamed.tree)).not.toContain('Add to Brekkie');
  });
});

describe('R5: the day line', () => {
  test('a back-dated add says the day under the tabs, in the add sheet\'s words', async () => {
    const twoDaysAgo = shiftDate(todayLocalKey(), -2);
    const { tree } = await mount({ mealSlot: 'breakfast', entryDate: twoDaysAgo });
    const line = entryDateLine(twoDaysAgo);
    expect(line).toMatch(/^For (Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday) \d{1,2} [A-Z][a-z]+( \d{4})?\.$/);
    const lines = textsInOrder(tree);
    expect(lines.filter((t) => t === line)).toHaveLength(1);
    // Under the tab strip: after the last tab label, before any list content.
    expect(lines.indexOf(line)).toBeGreaterThan(lines.indexOf('My foods'));
  });

  test('a fixed date reads in full', async () => {
    const { tree } = await mount({ mealSlot: 'breakfast', entryDate: '2026-10-14' });
    const expected = entryDateLine('2026-10-14');
    expect(expected).toMatch(/^For Wednesday 14 October( 2026)?\.$/);
    expect(textsInOrder(tree)).toContain(expected);
  });

  test('today carries no day line', async () => {
    const { tree } = await mount({ mealSlot: 'breakfast', entryDate: todayLocalKey() });
    expect(textsInOrder(tree).some((t) => /^For [A-Z][a-z]+day /.test(t))).toBe(false);
  });
});

describe('R6: the plate closes with one undo toast that removes every row it wrote', () => {
  const OATS = { food_ref: 'off:oats', name: 'Oats', serving_g: 40, kcal_100g: 375, protein_100g: 13, carbs_100g: 60, fat_100g: 7 };
  const MILK = { food_ref: 'off:milk', name: 'Milk', serving_g: 200, kcal_100g: 46, protein_100g: 3.5, carbs_100g: 4.8, fat_100g: 1.6 };

  async function plateOf(foods) {
    // A renamed meal: the toast names the person's own meal.
    setMealLabelOverrides({ meal_1: 'Brekkie' });
    // The deliberate multi-pick is a typed search: its "+" adds to the plate. (On the
    // Recent, Favourites and Often tabs "+" logs at once, pinned in the next describe.)
    mockSearchFoods.mockResolvedValue(foods);
    const mounted = await mount({ mealSlot: 'meal_1', entryDate: '2026-07-03' });
    const box = mounted.tree.root.findByProps({ accessibilityLabel: 'Search foods or brands' });
    await act(async () => { box.props.onChangeText('food'); });
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 400)); });
    await flush();
    for (const f of foods) {
      await act(async () => { mockRowProps[f.name].onAdd(); });
    }
    const n = foods.length;
    // lead ruling 2026-12-23: the plural is correct for one food.
    const logBtn = mounted.tree.root.findAll((node) => node.props?.accessibilityLabel === `Log ${n} ${n === 1 ? 'food' : 'foods'} to Brekkie`
      && typeof node.props.onPress === 'function')[0];
    await act(async () => { await logBtn.props.onPress(); });
    return mounted;
  }

  test('two foods: "2 foods added to Brekkie." and Undo deletes both rows', async () => {
    mockLogFoodEntries.mockResolvedValueOnce(['entry-a', 'entry-b']);
    const { nav } = await plateOf([OATS, MILK]);

    // D230 R10: the whole plate is ONE batched write, the foods in plate order.
    expect(mockLogFoodEntry).not.toHaveBeenCalled();
    expect(mockLogFoodEntries).toHaveBeenCalledTimes(1);
    const [userId, written] = mockLogFoodEntries.mock.calls[0];
    expect(userId).toBe('u1');
    expect(written.map((e) => e.foodRef)).toEqual(['off:oats', 'off:milk']);
    written.forEach((e) => expect(e).toEqual(expect.objectContaining({ entryDate: '2026-07-03', mealSlot: 'meal_1' })));
    expect(mockToastShow).toHaveBeenCalledTimes(1);
    const [message, opts] = mockToastShow.mock.calls[0];
    expect(message).toBe('2 foods added to Brekkie.');
    expect(opts).toEqual(expect.objectContaining({
      variant: 'undo',
      action: expect.objectContaining({ label: 'Undo', onPress: expect.any(Function) }),
    }));
    expect(nav.goBack).toHaveBeenCalledTimes(1);

    await act(async () => { await opts.action.onPress(); });
    // Every row the plate wrote, removed in one call.
    expect(mockDeleteFoodEntries).toHaveBeenCalledTimes(1);
    expect(mockDeleteFoodEntries).toHaveBeenCalledWith('u1', ['entry-a', 'entry-b']);
    expect(mockDeleteFoodEntry).not.toHaveBeenCalled();
    // One toast for the whole Undo, no toast per food.
    expect(mockToastShow).toHaveBeenCalledTimes(1);
  });

  test('one food names the food: "Oats added to Brekkie."', async () => {
    mockLogFoodEntries.mockResolvedValueOnce(['entry-only']);
    await plateOf([OATS]);
    const [message, opts] = mockToastShow.mock.calls[0];
    expect(message).toBe('Oats added to Brekkie.');
    await act(async () => { await opts.action.onPress(); });
    expect(mockDeleteFoodEntries).toHaveBeenCalledWith('u1', ['entry-only']);
  });

  test('a failed write says what happened and what to do, and offers no Undo', async () => {
    // The batch is one transaction: a failure writes nothing, so the person
    // is told nothing was added (never "1 of 2"), the screen stays up with the
    // plate intact for a retry, and no Undo is offered for rows that do not exist.
    mockLogFoodEntries.mockRejectedValueOnce(new Error('disk'));
    const { nav } = await plateOf([OATS, MILK]);
    expect(nav.goBack).not.toHaveBeenCalled();
    expect(mockToastShow).toHaveBeenCalledTimes(1);
    expect(mockToastShow).toHaveBeenCalledWith(
      'Those foods were not added. Try again in a moment.',
      expect.objectContaining({ variant: 'error' }),
    );
    expect(mockToastShow.mock.calls[0][1].action).toBeUndefined();
    expect(mockDeleteFoodEntries).not.toHaveBeenCalled();
  });
});

describe('R4/R16: the tab strip', () => {
  test('every tab is a 48 dp target by its own height, with no hit slop', async () => {
    const { tree } = await mount({ mealSlot: 'breakfast', entryDate: '2026-07-03' });
    const tabs = findTabs(tree);
    expect(tabs.map((tab) => tab.props.accessibilityState?.selected)).toEqual([true, false, false, false, false]);
    for (const tab of tabs) {
      expect(flatStyle(tab.props.style).minHeight).toBeGreaterThanOrEqual(touchTarget.minimum);
      expect(tab.props.hitSlop).toBeUndefined();
    }
  });

  test('the selected tab is ink, not amber; the others are muted', async () => {
    const { tree } = await mount({ mealSlot: 'breakfast', entryDate: '2026-07-03' });
    const tabs = findTabs(tree);
    const parts = (tab) => {
      const label = tab.findAll((n) => n.type === 'Text')[0];
      const rule = tab.findAll((n) => n.type === 'View').pop();
      return { label: flatStyle(label.props.style), rule: flatStyle(rule.props.style), text: label.children.join('') };
    };
    // Re-pinned 2026-12-20: usability round one (N-003): "Suggested" reads "Fits today", "Often" reads "Most eaten".
    expect(tabs.map((tab) => parts(tab).text)).toEqual(['Recent', 'Fits today', 'Favourites', 'Most eaten', 'My foods']);
    const selected = parts(tabs[0]);
    expect(selected.label.color).toBe(colors.textPrimary);
    expect(selected.rule.backgroundColor).toBe(colors.textPrimary);
    // Flag on, `primary` is the ink itself, so "not amber" is pinned against the amber marker.
    expect(selected.label.color).not.toBe(colors.marker);
    expect(selected.rule.backgroundColor).not.toBe(colors.marker);
    for (const tab of tabs.slice(1)) {
      const p = parts(tab);
      expect(p.label.color).toBe(colors.textMuted);
      expect(p.rule.backgroundColor).toBe('transparent');
    }
  });
});


describe('One-tap re-log: "+" on Recent, Favourites and Often logs at once', () => {
  const OATS = { food_ref: 'off:oats', name: 'Oats', serving_g: 40, kcal_100g: 375, protein_100g: 13, carbs_100g: 60, fat_100g: 7 };
  const MILK = { food_ref: 'off:milk', name: 'Milk', serving_g: 200, kcal_100g: 46, protein_100g: 3.5, carbs_100g: 4.8, fat_100g: 1.6 };

  async function mountRecents(extra = {}) {
    mockGetSlotRecents.mockResolvedValue([OATS, MILK].map((f) => ({ food_ref: f.food_ref, last_quantity_g: 55 })));
    const byRef = new Map([OATS, MILK].map((f) => [f.food_ref, f]));
    require('../../lib/food/db').resolveSlotRecentRefs.mockImplementation((userId, refs) => (
      Promise.resolve(new Map(refs.map((r) => [r, byRef.get(r)])))
    ));
    return mount({ mealSlot: 'meal_1', entryDate: '2026-07-03', ...extra });
  }

  test('one tap on "+" writes the last-used portion into the opened meal and day, with an Undo toast, and the screen stays open', async () => {
    mockLogFoodEntry.mockResolvedValueOnce('e1');
    const { tree, nav } = await mountRecents();
    expect(mockRowProps.Oats.addMode).toBe('log');
    await act(async () => { await mockRowProps.Oats.onAdd(); });
    expect(mockLogFoodEntry).toHaveBeenCalledTimes(1);
    expect(mockLogFoodEntries).not.toHaveBeenCalled();
    expect(mockLogFoodEntry.mock.calls[0][1]).toEqual(expect.objectContaining({
      entryDate: '2026-07-03', mealSlot: 'meal_1', foodRef: 'off:oats', quantityG: 55,
    }));
    const [message, opts] = mockToastShow.mock.calls[0];
    expect(message).toBe('Oats added to Meal 1.');
    expect(message).not.toMatch(/\d+\s*(kcal|kJ|g)\b/); // no figures in the toast: calm mode reads the same
    expect(opts).toEqual(expect.objectContaining({ variant: 'undo', action: expect.objectContaining({ label: 'Undo' }) }));
    expect(nav.goBack).not.toHaveBeenCalled();
    // No plate bar: nothing waits to be logged.
    expect(tree.root.findAll((n) => typeof n.props?.accessibilityLabel === 'string' && /^Log \d+ foods/.test(n.props.accessibilityLabel))).toHaveLength(0);
    await act(async () => { await opts.action.onPress(); });
    expect(mockDeleteFoodEntry).toHaveBeenCalledWith('e1', 'u1');
  });

  test('several can be added in a row, one entry and one toast each', async () => {
    mockLogFoodEntry.mockResolvedValueOnce('e1').mockResolvedValueOnce('e2');
    const { nav } = await mountRecents();
    await act(async () => { await mockRowProps.Oats.onAdd(); });
    await act(async () => { await mockRowProps.Milk.onAdd(); });
    expect(mockLogFoodEntry).toHaveBeenCalledTimes(2);
    expect(mockToastShow).toHaveBeenCalledTimes(2);
    expect(nav.goBack).not.toHaveBeenCalled();
  });

  test('a double tap on the same "+" writes once', async () => {
    let release;
    mockLogFoodEntry.mockImplementationOnce(() => new Promise((r) => { release = () => r('e1'); }));
    await mountRecents();
    await act(async () => { mockRowProps.Oats.onAdd(); mockRowProps.Oats.onAdd(); });
    await act(async () => { release(); });
    await flush();
    expect(mockLogFoodEntry).toHaveBeenCalledTimes(1);
  });

  test('a food that carries an allergen warning is confirmed first; declining writes nothing', async () => {
    mockConfirmFood.mockResolvedValueOnce(false);
    await mountRecents();
    await act(async () => { await mockRowProps.Oats.onAdd(); });
    expect(mockConfirmFood).toHaveBeenCalledWith('u1', expect.objectContaining({ food_ref: 'off:oats' }), expect.anything());
    expect(mockLogFoodEntry).not.toHaveBeenCalled();
    expect(mockToastShow).not.toHaveBeenCalled();
  });

  test('a failed write says so calmly and offers no Undo', async () => {
    mockLogFoodEntry.mockRejectedValueOnce(new Error('disk'));
    await mountRecents();
    await act(async () => { await mockRowProps.Oats.onAdd(); });
    expect(mockToastShow).toHaveBeenCalledWith('That food was not added. Try again in a moment.', expect.objectContaining({ variant: 'error' }));
  });

  test('the row body still opens the amount editor (onPress is unchanged)', async () => {
    await mountRecents();
    expect(typeof mockRowProps.Oats.onPress).toBe('function');
    expect(mockLogFoodEntry).not.toHaveBeenCalled();
  });

  test('the Favourites and Often tabs are one-tap too, and a typed search is not', async () => {
    mockGetSlotRecents.mockResolvedValue([]);
    mockSearchFoods.mockResolvedValue([OATS]);
    const { tree } = await mount({ mealSlot: 'meal_1', entryDate: '2026-07-03', initialTab: 'favourites' });
    const fav = mockListProps.renderItem({ item: { type: 'row', key: 'f', food: OATS } });
    expect(fav.props.children.props.addMode).toBe('log');
    const box = tree.root.findByProps({ accessibilityLabel: 'Search foods or brands' });
    await act(async () => { box.props.onChangeText('oats'); });
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 400)); });
    await flush();
    expect(mockRowProps.Oats.addMode).toBe('plate');
  });
});

// ===== Usability round one, lane F1 (2026-12-20, lead rulings under D33; N-001, N-002, N-003, N-006, N-011) =====
// F1-1 repeats first (RE-RULES LOC-865 "focused on open, always"), F1-2 the meal control and the other meals' recents,
// F1-3 plain tab names and three doors, F1-4 initialTab 'suggested' and its line of what is left (withheld means none),
// F1-5 "Scan next" on a scanned food's toast. Each test is written to fail against the old behaviour.
async function flush10() {
  await act(async () => {
    for (let i = 0; i < 10; i += 1) await Promise.resolve(); // eslint-disable-line no-await-in-loop
  });
}
async function mountF1(params) {
  let tree;
  const nav = makeNav();
  await act(async () => { tree = create(<FoodSearchScreen navigation={nav} route={{ params }} />); });
  mockMounted.push(tree);
  await flush10();
  return { tree, nav };
}
// The routed food opens the add sheet from an effect: flush until the sheet has been handed it (never a fixed count,
// so a busy machine cannot make the next line read a stale sheet).
async function untilSheetOpen() {
  for (let i = 0; i < 40 && !mockSheetProps.food; i += 1) await flush10(); // eslint-disable-line no-await-in-loop
}
// Type holds a number to its unit with a no-break space; the words are compared with plain spaces.
const plainTexts = (tree) => textsInOrder(tree).map((l) => l.replace(/\u00a0/g, ' '));
const searchBox = (tree) => tree.root.findByProps({ accessibilityLabel: 'Search foods or brands' });
const pressable = (tree, testID) => tree.root.findAll((n) => n.props?.testID === testID && typeof n.props.onPress === 'function')[0];

const rows = (n, prefix = 'r') => Array.from({ length: n }, (_, i) => ({ food_ref: `off:${prefix}${i}`, last_quantity_g: 50 + i, log_count: 10 - i }));


describe('F1-1 repeats first: the search box is focused only when there is little to tap', () => {
  test('3 recents at the opened meal: the list leads and the box is NOT focused', async () => {
    mockGetSlotRecents.mockResolvedValue(rows(3));
    const { tree } = await mountF1({ mealSlot: 'meal_2', entryDate: todayLocalKey() });
    expect(plainTexts(tree)).toContain('row:Recent off:r0');
    expect(searchBox(tree).props.autoFocus).toBe(false);
  });

  test('2 recents: opens focused, as before', async () => {
    mockGetSlotRecents.mockResolvedValue(rows(2));
    const { tree } = await mountF1({ mealSlot: 'meal_2', entryDate: todayLocalKey() });
    expect(searchBox(tree).props.autoFocus).toBe(true);
  });

  test('no recents: opens focused, as before', async () => {
    const { tree } = await mountF1({ mealSlot: 'meal_2', entryDate: todayLocalKey() });
    expect(searchBox(tree).props.autoFocus).toBe(true);
  });

  test('an explicit search intent stays focused whatever the lists hold (focusSearch, or a typed query)', async () => {
    mockGetSlotRecents.mockResolvedValue(rows(5));
    const a = await mountF1({ mealSlot: 'meal_2', entryDate: todayLocalKey(), focusSearch: true });
    expect(searchBox(a.tree).props.autoFocus).toBe(true);
    const b = await mountF1({ mealSlot: 'meal_2', entryDate: todayLocalKey(), initialQuery: 'oat' });
    expect(searchBox(b.tree).props.autoFocus).toBe(true);
    expect(searchBox(b.tree).props.value).toBe('oat');
  });

  test('the decision is made once: a later reload with 3 recents does not move the keyboard', async () => {
    mockGetSlotRecents.mockResolvedValue(rows(1));
    const { tree } = await mountF1({ mealSlot: 'meal_2', entryDate: todayLocalKey() });
    expect(searchBox(tree).props.autoFocus).toBe(true);
    mockGetSlotRecents.mockResolvedValue(rows(4));
    await act(async () => { pressable(tree, 'food-search-meal-control').props.onPress(); });
    await act(async () => { mockChooserProps.current.onSelect('meal_3'); });
    await flush10();
    expect(searchBox(tree).props.autoFocus).toBe(true);
  });
});

describe('F1-2 the meal is visible and one tap to change; recents show the other meals too', () => {
  test('the header control names the meal and opens the meal chooser over the person\'s own meals', async () => {
    setMealLabelOverrides({ meal_3: 'Dinner plate' });
    const { tree } = await mountF1({ mealSlot: 'meal_2', entryDate: todayLocalKey() });
    const control = pressable(tree, 'food-search-meal-control');
    expect(control.props.accessibilityRole).toBe('button');
    expect(control.props.label).toBe('Adding to Meal 2. Change meal');
    expect(plainTexts(tree)).toContain('Meal 2');
    await act(async () => { control.props.onPress(); });
    const chooser = mockChooserProps.current;
    expect(chooser.visible).toBe(true);
    expect(chooser.selectedKey).toBe('meal_2');
    expect(chooser.options.map((o) => o.label)).toEqual(['Meal 1', 'Meal 2', 'Dinner plate', 'Meal 4']);
  });

  test('choosing another meal reloads the lists for it and the control shows it', async () => {
    mockGetSlotRecents.mockImplementation((u, slot) => Promise.resolve(slot === 'meal_3' ? rows(1, 'dinner') : rows(1, 'lunch')));
    const { tree } = await mountF1({ mealSlot: 'meal_2', entryDate: todayLocalKey() });
    expect(plainTexts(tree)).toContain('row:Recent off:lunch0');
    await act(async () => { pressable(tree, 'food-search-meal-control').props.onPress(); });
    await act(async () => { mockChooserProps.current.onSelect('meal_3'); });
    await flush10();
    expect(mockGetSlotRecents).toHaveBeenCalledWith('u1', 'meal_3', 10);
    expect(plainTexts(tree)).toContain('Meal 3');
    expect(plainTexts(tree)).toContain('row:Recent off:dinner0');
    expect(mockChooserProps.current.visible).toBe(false);
  });

  test('Recent lists this meal first, then "From other meals" without repeats, capped at 30 rows in all', async () => {
    mockGetSlotRecents.mockImplementation((u, slot) => {
      if (slot === 'meal_2') return Promise.resolve([{ food_ref: 'off:own1', last_quantity_g: 60, log_count: 3 }, { food_ref: 'off:both', last_quantity_g: 70, log_count: 2 }]);
      if (slot === 'meal_1') return Promise.resolve([
        { food_ref: 'off:both', last_quantity_g: 99, log_count: 20 },
        ...Array.from({ length: 12 }, (_, i) => ({ food_ref: `off:m1-${i}`, last_quantity_g: 30, log_count: 8 })),
      ]);
      if (slot === 'meal_3' || slot === 'meal_4') return Promise.resolve(Array.from({ length: 12 }, (_, i) => ({ food_ref: `off:${slot}-${i}`, last_quantity_g: 40, log_count: 7 })));
      return Promise.resolve([]);
    });
    const { tree } = await mountF1({ mealSlot: 'meal_2', entryDate: '2026-07-03' });
    const lines = plainTexts(tree);
    const recentRows = lines.filter((l) => l.startsWith('row:Recent '));
    expect(recentRows.length).toBe(30);
    expect(lines.indexOf('row:Recent off:own1')).toBeLessThan(lines.indexOf('row:Recent off:both'));
    expect(lines.indexOf('row:Recent off:both')).toBeLessThan(lines.indexOf('From other meals'));
    expect(lines.indexOf('From other meals')).toBeLessThan(lines.indexOf('row:Recent off:m1-0'));
    expect(lines.filter((l) => l === 'row:Recent off:both')).toHaveLength(1);
    expect(lines.filter((l) => l === 'From other meals')).toHaveLength(1);
  });

  test('"+" on a row from another meal logs it to the meal shown in the header, at that row\'s own amount', async () => {
    mockGetSlotRecents.mockImplementation((u, slot) => Promise.resolve(slot === 'meal_1'
      ? [{ food_ref: 'off:elsewhere', last_quantity_g: 75, log_count: 4 }]
      : [{ food_ref: 'off:here', last_quantity_g: 50, log_count: 2 }]));
    mockLogFoodEntry.mockResolvedValue('entry-1');
    const { tree } = await mountF1({ mealSlot: 'meal_2', entryDate: '2026-07-03' });
    await act(async () => { await mockRowProps['Recent off:elsewhere'].onAdd(); });
    expect(mockLogFoodEntry).toHaveBeenCalledWith('u1', expect.objectContaining({
      mealSlot: 'meal_2', foodRef: 'off:elsewhere', quantityG: 75, entryDate: '2026-07-03',
    }));
    expect(mockToastShow).toHaveBeenCalledWith('Recent off:elsewhere added to Meal 2.', expect.objectContaining({ variant: 'undo' }));
    expect(tree).toBeTruthy();
  });

  test('a typed search lists results only (no "From other meals" heading)', async () => {
    mockGetSlotRecents.mockImplementation((u, slot) => Promise.resolve(slot === 'meal_1' ? rows(2, 'o') : []));
    const { tree } = await mountF1({ mealSlot: 'meal_2', entryDate: '2026-07-03' });
    expect(plainTexts(tree)).toContain('From other meals');
    await act(async () => { searchBox(tree).props.onChangeText('zzz'); });
    expect(plainTexts(tree)).not.toContain('From other meals');
  });
});

describe('F1-3 tabs say what they hold; three doors under the search field', () => {
  test('five tabs, same order, new names', async () => {
    const { tree } = await mountF1({ mealSlot: 'meal_2', entryDate: '2026-07-03' });
    expect(findTabs(tree).map((t) => t.props.label)).toEqual(['Recent', 'Fits today', 'Favourites', 'Most eaten', 'My foods']);
  });

  test('one row of three doors: Quick add, Saved meals, Recipes, each a named button', async () => {
    const { tree, nav } = await mountF1({ mealSlot: 'meal_2', entryDate: '2026-07-03' });
    for (const [key, label] of [['quick', 'Quick add calories'], ['meals', 'Saved meals'], ['recipes', 'Recipes']]) {
      const door = pressable(tree, `food-search-door-${key}`);
      expect(door).toBeTruthy();
      expect(door.props.accessibilityRole).toBe('button');
      expect(door.props.accessibilityLabel).toBe(label);
    }
    await act(async () => { pressable(tree, 'food-search-door-meals').props.onPress(); });
    expect(nav.navigate).toHaveBeenCalledWith('MyMeals', { mealSlot: 'meal_2', entryDate: '2026-07-03' });
    await act(async () => { pressable(tree, 'food-search-door-recipes').props.onPress(); });
    expect(nav.navigate).toHaveBeenCalledWith('MyRecipes', { mealSlot: 'meal_2', entryDate: '2026-07-03' });
    // The old single "Quick add calories" NavRow is gone: the door is the only Quick add control.
    expect(plainTexts(tree).filter((l) => /^Quick add/.test(l))).toEqual(['Quick add']);
  });

  test('"My foods" no longer holds Saved meals or Recipes rows (no duplicated doors)', async () => {
    const { tree } = await mountF1({ mealSlot: 'meal_2', entryDate: '2026-07-03' });
    const before = plainTexts(tree).filter((l) => l === 'Saved meals' || l === 'Recipes');
    expect(before).toEqual(['Saved meals', 'Recipes']); // the doors only
    await act(async () => { findTabs(tree).find((t) => t.props.label === 'My foods').props.onPress(); });
    const after = plainTexts(tree);
    expect(after.filter((l) => l === 'Saved meals' || l === 'Recipes')).toEqual(['Saved meals', 'Recipes']);
    expect(after).toContain('Add custom food');
    expect(after).toContain('Scan barcode');
  });

  test('recipe pick mode shows no doors and no meal control (nothing is logged from there)', async () => {
    const { tree } = await mountF1({ pickMode: 'recipe', mealSlot: 'meal_2', entryDate: '2026-07-03' });
    expect(pressable(tree, 'food-search-door-meals')).toBeUndefined();
    expect(pressable(tree, 'food-search-meal-control')).toBeUndefined();
    expect(searchBox(tree).props.autoFocus).toBe(true);
  });
});

describe('F1-4 initialTab suggested lands on "Fits today", unfocused, with one line of what is left', () => {
  const REMAINING = { kcal: 900, protein: 43.2, carbs: 100, fat: 30 };
  const SUGGESTION = { kind: 'food', foodRef: 'off:chicken', name: 'Chicken', quantityG: 150, macros: { kcal: 250, protein: 40, carbs: 0, fat: 5 } };
  beforeEach(() => {
    mockGetTargets.mockResolvedValue({ targetKcal: 2400, proteinG: 180, carbsG: 250, fatG: 70 });
    mockRank.mockReturnValue({ suggestions: [SUGGESTION], remaining: REMAINING, perMeal: { kcal: 450, protein: 21, carbs: 50, fat: 15 } });
  });

  test('opens on the tab, box unfocused, with the plain-words line from the Diary\'s own remaining figure', async () => {
    const { tree } = await mountF1({ initialTab: 'suggested', mealSlot: 'meal_2', entryDate: todayLocalKey() });
    expect(findTabs(tree).find((t) => t.props.label === 'Fits today').props.accessibilityState.selected).toBe(true);
    expect(searchBox(tree).props.autoFocus).toBe(false);
    expect(plainTexts(tree)).toContain('Fits what is left today: 43 g protein, 1,025 kcal');
    expect(mockReadRemaining).toHaveBeenCalledWith(expect.objectContaining({ userId: 'u1', dayKey: todayLocalKey() }));
    const line = tree.root.findByProps({ testID: 'fits-today-left-line' });
    expect(line.props.accessibilityLabel).toMatch(/^Fits what is left today: 43 grams of protein, /);
  });

  test('several meals left: the share for this meal is its own line under what is left', async () => {
    const { tree } = await mountF1({ initialTab: 'suggested', mealSlot: 'meal_2', entryDate: todayLocalKey() });
    const all = plainTexts(tree).join(' | ');
    expect(all).toMatch(/Fits what is left today: 43 g protein, 1,025 kcal/);
    expect(all).toMatch(/Sized for this meal/);
  });

  test('the last meal of the day: its share is everything left, so the figures are said once', async () => {
    mockRank.mockReturnValue({ suggestions: [SUGGESTION], remaining: REMAINING, perMeal: { kcal: 1025, protein: 43.2, carbs: 100, fat: 30 } });
    const { tree } = await mountF1({ initialTab: 'suggested', mealSlot: 'meal_2', entryDate: todayLocalKey() });
    const all = plainTexts(tree).join(' | ');
    expect(all).toMatch(/Fits what is left today: 43 g protein, 1,025 kcal/);
    expect(all).not.toMatch(/Sized for this meal/);
  });

  test('ED-safety: figures withheld means NO line, and no per-meal figures either', async () => {
    mockReadRemaining.mockResolvedValue({ withheld: true, remainingKcal: null });
    const { tree } = await mountF1({ initialTab: 'suggested', mealSlot: 'meal_2', entryDate: todayLocalKey() });
    const all = plainTexts(tree).join(' | ');
    expect(all).not.toMatch(/Fits what is left today/);
    expect(all).not.toMatch(/Sized for this meal/);
    expect(tree.root.findAllByProps({ testID: 'fits-today-left-line' })).toHaveLength(0);
  });

  test('ED-safety: a failed read fails closed (no line)', async () => {
    mockReadRemaining.mockResolvedValue(null);
    const { tree } = await mountF1({ initialTab: 'suggested', mealSlot: 'meal_2', entryDate: todayLocalKey() });
    expect(plainTexts(tree).join(' | ')).not.toMatch(/Fits what is left today/);
  });

  test('ED-safety: a rejected read fails closed too', async () => {
    mockReadRemaining.mockRejectedValue(new Error('boom'));
    const { tree } = await mountF1({ initialTab: 'suggested', mealSlot: 'meal_2', entryDate: todayLocalKey() });
    expect(plainTexts(tree).join(' | ')).not.toMatch(/Fits what is left today/);
  });

  test('only what is still to eat is named (no protein left: the calories alone)', async () => {
    mockRank.mockReturnValue({ suggestions: [SUGGESTION], remaining: { ...REMAINING, protein: 0 }, perMeal: { kcal: 450, protein: 0, carbs: 50, fat: 15 } });
    const { tree } = await mountF1({ initialTab: 'suggested', mealSlot: 'meal_2', entryDate: todayLocalKey() });
    expect(plainTexts(tree)).toContain('Fits what is left today: 1,025 kcal');
  });
});

describe('F1-5 a scanned food gets "Scan next" on its confirmation toast', () => {
  const SCANNED = { food_ref: 'off:beans', name: 'Beans', serving_g: 100, kcal_100g: 80, protein_100g: 5, carbs_100g: 10, fat_100g: 1 };

  test('adding a scanned food: Undo stays the action, "Scan next" reopens the scanner for the same meal and day', async () => {
    mockLogFoodEntry.mockResolvedValue('entry-9');
    const { nav } = await mountF1({ mealSlot: 'meal_2', entryDate: '2026-07-03', scannedFood: SCANNED });
    await untilSheetOpen();
    await act(async () => { await mockSheetProps.onSave({ quantityG: 100, mealSlot: 'meal_4', entryDate: '2026-07-02' }); });
    // The toast follows the save's own awaits: wait for it rather than assume it is there (seen missing under load).
    const added = () => mockToastShow.mock.calls.find(([m]) => /^Beans added/.test(m));
    for (let i = 0; i < 40 && !added(); i += 1) await flush10(); // eslint-disable-line no-await-in-loop
    const [, options] = added();
    expect(options.action.label).toBe('Undo');
    expect(options.secondaryAction.label).toBe('Scan next');
    options.secondaryAction.onPress();
    expect(nav.navigate).toHaveBeenCalledWith('ScanBarcode', { mealSlot: 'meal_4', entryDate: '2026-07-02' });
  });

  test('a food that did not come from the scanner has no "Scan next"', async () => {
    mockLogFoodEntry.mockResolvedValue('entry-9');
    await mountF1({ mealSlot: 'meal_2', entryDate: '2026-07-03', preselectedFood: SCANNED });
    await untilSheetOpen();
    await act(async () => { await mockSheetProps.onSave({ quantityG: 100, mealSlot: 'meal_2', entryDate: '2026-07-03' }); });
    const [, options] = mockToastShow.mock.calls.find(([m]) => /^Beans added/.test(m));
    expect(options.secondaryAction).toBeUndefined();
  });

  test('a scanned food added with a plate waiting carries "Scan next" on the one plate toast', async () => {
    mockLogFoodEntries.mockResolvedValue(['a', 'b']);
    const { tree, nav } = await mountF1({ mealSlot: 'meal_2', entryDate: '2026-07-03' });
    // A plate item from a typed search "+", then a scanned food arrives.
    mockSearchFoods.mockResolvedValue([{ food_ref: 'off:milk', name: 'Milk', serving_g: 200, kcal_100g: 46, protein_100g: 3.5, carbs_100g: 4.8, fat_100g: 1.6 }]);
    await act(async () => { searchBox(tree).props.onChangeText('milk'); });
    await act(async () => { await new Promise((r) => setTimeout(r, 300)); });
    await flush10();
    await act(async () => { await mockRowProps.Milk.onAdd(); });
    await act(async () => { tree.update(<FoodSearchScreen navigation={nav} route={{ params: { mealSlot: 'meal_2', entryDate: '2026-07-03', scannedFood: SCANNED } }} />); });
    await untilSheetOpen();
    await act(async () => { await mockSheetProps.onSave({ quantityG: 100, mealSlot: 'meal_2', entryDate: '2026-07-03' }); });
    const [msg, options] = mockToastShow.mock.calls.find(([m]) => /foods added/.test(m));
    expect(msg).toBe('2 foods added to Meal 2.');
    expect(options.secondaryAction.label).toBe('Scan next');
  });
});

// "Plan a bigger day": the Suggested list is sized from the banked day the Diary shows, not the stored one.
describe('Suggested: sized from the banked day', () => {
  const STORED = { targetKcal: 2400, proteinG: 180, carbsG: 250, fatG: 70 };
  const BANKED = { kcal: 2700, protein: 180, carbs: 325, fat: 70 };
  const sizedFrom = async (left) => {
    mockGetTargets.mockResolvedValue(STORED);
    mockReadRemaining.mockResolvedValue(left);
    mockRank.mockClear();
    await mount({ mealSlot: 'meal_1', entryDate: todayLocalKey(), initialTab: 'suggested' });
    return mockRank.mock.calls.at(-1)[0].targets;
  };

  test('a bigger day sizes suggestions for the bigger day', async () => {
    expect(await sizedFrom({ withheld: false, remainingKcal: 2700, effective: BANKED })).toEqual(BANKED);
  });

  test('withheld, or with no effective figures, the stored target is used as before', async () => {
    const stored = { kcal: 2400, protein: 180, carbs: 250, fat: 70 };
    expect(await sizedFrom({ withheld: true, remainingKcal: null, effective: null })).toEqual(stored);
    expect(await sizedFrom(null)).toEqual(stored);
  });
});
