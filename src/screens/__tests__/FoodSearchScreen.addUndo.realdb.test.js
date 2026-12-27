/**
 * The Undo of an add never deletes an entry changed since (outside audit,
 * 2026-12-27): add 150 g from the food sheet, change it to 225 g, press the
 * add's Undo. Driven through the REAL FoodSearchScreen and the REAL food/db.js
 * writes on a real SQLite (node:sqlite).
 */
const mockState = { realTx: false, inTx: false };
const mockToastShow = jest.fn();
const mockToastHide = jest.fn();

import { create, act } from 'react-test-renderer';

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
jest.mock('@shopify/flash-list', () => ({
  FlashList: ({ data = [], renderItem, ListEmptyComponent }) => {
    const React = require('react');
    const { View } = require('react-native');
    if (!data.length) {
      const Empty = ListEmptyComponent;
      return <View>{typeof Empty === 'function' ? <Empty /> : Empty}</View>;
    }
    return (
      <View>
        {data.map((item, index) => (
          <React.Fragment key={item.key ?? index}>
            {renderItem({ item, index })}
          </React.Fragment>
        ))}
      </View>
    );
  },
}));
jest.mock('@react-navigation/native', () => ({
  useFocusEffect: (cb) => { const React = require('react'); React.useEffect(() => cb(), [cb]); },
}));
jest.mock('../../components/Toast', () => ({ useToast: () => ({ show: mockToastShow, hide: mockToastHide }) }));
jest.mock('../../components/Skeleton', () => ({ SkeletonRow: () => null }));
jest.mock('../../components/food/CuratedMealSheet', () => () => null);
jest.mock('../../components/AppAlert', () => ({ appAlert: jest.fn() }));
jest.mock('../../components/food/FoodRow', () => ({ food }) => {
  const { Text } = require('react-native');
  return <Text>{food?.name ?? 'Food row'}</Text>;
});
jest.mock('../../lib/observability', () => ({ audit: jest.fn() }));
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(() => Promise.resolve(null)),
  setItem: jest.fn(() => Promise.resolve()),
}));

// Sheets: captured on every render so the test can invoke onSave directly,
// the same call the real sheet makes on its own "Save" / "Add to diary" tap.
let mockSheetProps = null;
jest.mock('../../components/food/FoodDetailSheet', () => (props) => {
  // Lane 3C (D230 R13): the screen mounts a second FoodDetailSheet for the
  // typed line's review, closed here (no food). This suite is about the
  // picker's sheet, so only an OPEN sheet is captured, as before.
  if (props.visible) mockSheetProps = props;
  return null;
});
let mockQuickAddProps = null;
jest.mock('../../components/food/QuickAddSheet', () => (props) => { mockQuickAddProps = props; return null; });

jest.mock('../../lib/dbCrypto', () => {
  const { DatabaseSync } = require('node:sqlite');
  const raw = new DatabaseSync(':memory:');
  const adapt = {
    execAsync: async (sql) => raw.exec(sql),
    getAllAsync: async (sql, params = []) => raw.prepare(sql).all(...params),
    getFirstAsync: async (sql, params = []) => raw.prepare(sql).get(...params) ?? null,
    runAsync: async (sql, params = []) => {
      const r = raw.prepare(sql).run(...params);
      return { changes: Number(r.changes ?? 0), lastInsertRowId: Number(r.lastInsertRowid ?? 0) };
    },
    withTransactionAsync: async (fn) => {
      if (!mockState.realTx) { await fn(); return; }
      raw.exec('BEGIN');
      mockState.inTx = true;
      try {
        await fn();
        raw.exec('COMMIT');
      } catch (e) {
        raw.exec('ROLLBACK');
        throw e;
      } finally {
        mockState.inTx = false;
      }
    },
    isInTransactionSync: () => mockState.inTx,
    closeAsync: async () => {},
  };
  return { openEncryptedDb: async () => ({ db: adapt, encrypted: true }), __raw: raw };
});
jest.mock('expo-sqlite');
jest.mock('../../lib/sync', () => ({ scheduleSync: jest.fn() }));
jest.mock('../../lib/sync/telemetry', () => ({ logSyncError: jest.fn() }));
jest.mock('../../lib/errorLog', () => ({ logError: jest.fn(), logWarn: jest.fn(), logInfo: jest.fn() }));
jest.mock('../../lib/engineTelemetry', () => ({ track: jest.fn(() => Promise.resolve()) }));
jest.mock('../../lib/telemetry/firsts', () => ({ trackFirst: jest.fn(() => Promise.resolve()) }));
jest.mock('../../lib/notifications/scheduler', () => ({
  schedulePlannedMealConfirm: () => Promise.resolve(),
  relayMealRemindersFromPrefs: () => Promise.resolve(),
}));
// The writes are real; only the browse lists are stood in.
jest.mock('../../lib/food/db', () => ({
  ...jest.requireActual('../../lib/food/db'),
  // Counted, then really run.
  deleteFoodEntries: jest.fn((...a) => jest.requireActual('../../lib/food/db').deleteFoodEntries(...a)),
  getFavourites: jest.fn(() => Promise.resolve([])),
  getDislikes: jest.fn(() => Promise.resolve([])),
  getAllCustomFoods: jest.fn(() => Promise.resolve([])),
  getFoodFrequents: jest.fn(() => Promise.resolve([])),
  getLocalFoodFrequents: jest.fn(() => Promise.resolve([])),
  getRollupForDay: jest.fn(() => Promise.resolve(null)),
  getLoggedMealSlotsForDay: jest.fn(() => Promise.resolve([])),
  getSlotRecents: jest.fn(() => Promise.resolve([])),
  getLastLoggedQuantities: jest.fn(() => Promise.resolve(new Map())),
  resolveSlotRecentRef: jest.fn(() => Promise.resolve(null)),
}));
jest.mock('../../lib/food/curatedMeals', () => ({ getCuratedCandidates: jest.fn(() => []) }));
jest.mock('../../lib/food/mealSuggest', () => ({
  rankSuggestions: jest.fn(() => ({ suggestions: [], remaining: null, perMeal: null })),
  mealsLeftToday: jest.fn(() => 1),
}));
jest.mock('../../lib/food/frequents', () => ({
  refreshFrequentsIfStale: jest.fn(() => Promise.resolve()),
  mergeFrequents: () => [],
}));
jest.mock('../../lib/food/waterfall', () => ({ searchFoods: jest.fn(() => Promise.resolve([])) }));
jest.mock('../../lib/food/sources/localCache', () => ({ resolveFoodRef: jest.fn(() => Promise.resolve(null)) }));

const dbm = require('../../lib/database');
const foodDb = require('../../lib/food/db');
const { __raw: raw } = require('../../lib/dbCrypto');
const useAppStore = require('../../store/useAppStore').default;
const FoodSearchScreen = require('../FoodSearchScreen').default;

const DAY = '2026-07-03';
const FOOD = {
  food_ref: 'off:chicken', name: 'Chicken breast', source: 'off',
  kcal_100g: 165.3, protein_100g: 31.02, carbs_100g: 0.37, fat_100g: 3.58,
};
let seq = 0;
let user;
const live = () => raw.prepare('SELECT * FROM food_entries WHERE user_id = ? AND deleted_at IS NULL').all(user);
const dayKcal = () => raw.prepare('SELECT kcal_total FROM daily_intake_rollups WHERE user_id = ? AND entry_date = ?').get(user, DAY)?.kcal_total ?? 0;

async function flush() {
  await act(async () => { await new Promise((r) => setTimeout(r, 30)); });
}

beforeAll(async () => { await dbm.db(); });
beforeEach(() => {
  jest.clearAllMocks();
  mockSheetProps = null;
  mockQuickAddProps = null;
  user = `u-add-undo-${++seq}`;
  useAppStore.mockImplementation((selector) => selector({ user: { id: user }, userProfile: {}, accessibility: { energyUnit: 'kcal' } }));
});

async function addFromSheet(quantityG = 150) {
  const nav = { navigate: jest.fn(), goBack: jest.fn(), replace: jest.fn(), setParams: jest.fn() };
  const route = { params: { mealSlot: 'snack', entryDate: DAY, scannedFood: FOOD } };
  await act(async () => { create(<FoodSearchScreen navigation={nav} route={route} />); });
  await flush();
  await act(async () => { await mockSheetProps.onSave({ quantityG, mealSlot: 'snack', entryDate: DAY }); });
  await flush();
  const [, options] = mockToastShow.mock.calls.find(([, o]) => o?.variant === 'undo');
  return options;
}

const edit = (row, over) => foodDb.updateFoodEntry(row.id, user, {
  entryDate: row.entry_date, mealSlot: row.meal_slot, foodRef: row.food_ref, quantityG: row.quantity_g,
  kcal: row.kcal, proteinG: row.protein_g, carbsG: row.carbs_g, fatG: row.fat_g, fibreG: row.fibre_g,
  weightState: row.weight_state, ...over,
});

const press = async (options) => { await act(async () => { await options.action.onPress(); }); };

test('add 150 g, change to 225 g, the old Add Undo leaves the 225 g entry', async () => {
  const options = await addFromSheet(150);
  const [row] = live();
  await edit(row, { quantityG: 225, kcal: 372 });
  await press(options);
  expect(live().map((r) => r.quantity_g)).toEqual([225]);
  expect(dayKcal()).toBe(372);
});

test('the add toast carries the diary key, so editing the entry in the Diary withdraws it', async () => {
  const options = await addFromSheet(150);
  expect(options.key).toBe(`diary-food:${live()[0].id}`);
});

test('an untouched add undoes, and the day total goes back to nothing', async () => {
  const options = await addFromSheet(150);
  expect(dayKcal()).toBeGreaterThan(0);
  const remembered = () => raw.prepare('SELECT * FROM food_slot_recents WHERE user_id = ?').all(user);
  expect(remembered()).toHaveLength(1);
  await press(options);
  expect(live()).toEqual([]);
  expect(dayKcal()).toBe(0);
  expect(remembered()).toEqual([]);
});

test('an untouched quick add undoes', async () => {
  const nav = { navigate: jest.fn(), goBack: jest.fn(), replace: jest.fn(), setParams: jest.fn() };
  await act(async () => { create(<FoodSearchScreen navigation={nav} route={{ params: { mealSlot: 'snack', entryDate: DAY } }} />); });
  await flush();
  await act(async () => { await mockQuickAddProps.onSave({ kcal: 300, protein: 20, carbs: 30, fat: 10, mealSlot: 'snack' }); });
  const [, options] = mockToastShow.mock.calls.find(([, o]) => o?.variant === 'undo');
  expect(live()).toHaveLength(1);
  await press(options);
  expect(live()).toEqual([]);
});

test('a meal change or a note added since also keeps the entry', async () => {
  for (const change of [{ mealSlot: 'breakfast' }, { note: 'half left' }]) {
    mockToastShow.mockClear();
    user = `u-add-undo-${++seq}`;
    const options = await addFromSheet(150);
    await edit(live()[0], change);
    await press(options);
    expect(live()).toHaveLength(1);
  }
});

test('a new order alone never costs the Undo (the Diary\'s rule for its copies)', async () => {
  const options = await addFromSheet(150);
  await foodDb.setFoodEntryOrder(user, [{ id: live()[0].id, sortIndex: 3 }]);
  await press(options);
  expect(live()).toEqual([]);
});

test('two presses at once delete once and say nothing is wrong', async () => {
  const options = await addFromSheet(150);
  const stamp = () => raw.prepare('SELECT deleted_at, updated_at FROM food_entries WHERE user_id = ?').get(user);
  await act(async () => { await Promise.all([options.action.onPress(), options.action.onPress()]); });
  const first = stamp();
  expect(first.deleted_at).not.toBeNull();
  expect(foodDb.deleteFoodEntries).toHaveBeenCalledTimes(1);
  await press(options);
  expect(stamp()).toEqual(first);
  expect(mockToastShow.mock.calls.filter(([, o]) => o?.variant === 'error')).toEqual([]);
});
