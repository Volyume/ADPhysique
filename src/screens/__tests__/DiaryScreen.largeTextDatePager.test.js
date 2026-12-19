/**
 * N7 (LOC-855 corrective, LOC-1074, render pass 4): the Nutrition date row at large text stays ONE row.
 *
 * LOC-1017 had moved the arrows and tools to a second row under the date at 2.0x; the pass 4 render check
 * restored the approved frame ("‹ Today, 24 Nov ›" on one row): the date may wrap inside the row, the arrows
 * never drop to a second row. Written to fail on `4378fb54d`, where at 2.0x the date and the day tools had a
 * column as their common parent.
 *
 * (Earlier text, LOC-1017:)
 *
 * At 360 wide and 2.0x text the date "Today, Thu 17 Sep" sat on one row between three 48 dp targets (the previous
 * and next day and the day tools), so it wrapped to 2 lines, and the calendar glyph beside it stayed 16 dp while
 * the words grew. From the one large-text switch (hooks/useStackAtLargeText.js) the date takes the pager's full
 * width, the controls sit on a row under it, and the glyph grows with the text. At normal text the row is the one
 * it always was. Written to fail on `38b3f9cb1`: the date shared a row with the tools control at 2.0x and the
 * glyph was 16 at every scale.
 *
 * Harness (native mocks, whole-module DB mocks) is DiaryScreen.foodLevelUp.test.js's.
 */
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
import useAppStore from '../../store/useAppStore';
import { isoDate, shiftDate } from '../../lib/food/diaryDates';
import { setMealLabelOverrides } from '../../lib/food/mealSlots';

const TODAY = isoDate(new Date());
const YESTERDAY = shiftDate(TODAY, -1);

const targets = {
  id: 'nt1', userId: 'u1', bmr: 1700, tdee: 2600, targetKcal: 2600,
  proteinG: 180, carbsG: 300, fatG: 80, phase: 'maintain',
  floorApplied: false, warnings: [],
};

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


const byLabel = (tree, label) => tree.root.findAll(
  (n) => n.props?.accessibilityLabel === label && typeof n.props?.onPress === 'function',
  { deep: false },
);
const byLabelStart = (tree, start) => tree.root.findAll(
  (n) => typeof n.props?.accessibilityLabel === 'string'
    && n.props.accessibilityLabel.startsWith(start)
    && typeof n.props?.onPress === 'function',
  { deep: false },
);
// Deep style flatten (the RN test mock's own flatten is one level only).
function flattenStyle(style) {
  if (!style) return {};
  if (Array.isArray(style)) return Object.assign({}, ...style.map(flattenStyle));
  return typeof style === 'object' ? style : {};
}

const { Dimensions } = require('react-native');

async function mountDiaryAt(fontScale) {
  const orig = Dimensions.get;
  Dimensions.get = (k) => ({ ...orig(k), width: 360, fontScale });
  try {
    return await mountDiary();
  } finally { Dimensions.get = orig; }
}

const chain = (n) => { const out = []; for (let p = n; p; p = p.parent) out.push(p); return out; };
const lcaDirection = (a, b) => {
  const up = new Set(chain(b));
  const lca = chain(a).find((n) => up.has(n) && typeof n.type === 'string');
  return flattenStyle(lca.props.style).flexDirection || 'column';
};
const hostByLabelStart = (tree, start) => tree.root.find(
  (n) => typeof n.type === 'string' && typeof n.props.accessibilityLabel === 'string' && n.props.accessibilityLabel.startsWith(start),
);
const dateGlyph = (tree) => hostByLabelStart(tree, 'Today').find((n) => typeof n.type === 'string' && n.props.viewBox === '0 0 24 24');

// LOC-1115: unmount every tree when its test ends, so a mounted tree cannot slow the tests after it.
require('../../__tests__/helpers/autoUnmount').installAutoUnmount();

describe('N7: the date row at large text', () => {
  test.each([[1.0, 16], [1.29, 21], [2.0, null]])(
    'at %fx the date and the arrows share one row, and the calendar glyph is %s dp (dropped at large text)',
    async (scale, glyph) => {
      dayWith({ today: [] });
      const tree = await mountDiaryAt(scale);
      const date = hostByLabelStart(tree, 'Today');
      for (const l of ['Previous day', 'Next day']) {
        expect(lcaDirection(date, hostByLabelStart(tree, l))).toBe('row');
        // The same parent, so one row: the nearest common ancestor is the pager's own row.
      }
      if (glyph === null) expect(() => dateGlyph(tree)).toThrow();
      else expect(Number(dateGlyph(tree).props.width)).toBe(glyph);
    },
  );

  test('the date takes the room between the arrows and may shrink', async () => {
    dayWith({ today: [] });
    const tree = await mountDiaryAt(2.0);
    const date = hostByLabelStart(tree, 'Today');
    const st = flattenStyle(date.props.style);
    expect(st.flex).toBe(1);
    expect(st.minWidth).toBe(0);
  });

  test('every pager control is still there at 2.0x: previous, next and the date (the tools are a row near the foot, LOC-1119)', async () => {
    dayWith({ today: [] });
    const tree = await mountDiaryAt(2.0);
    ['Previous day', 'Next day'].forEach((l) => expect(byLabel(tree, l)).toHaveLength(1));
    expect(byLabelStart(tree, 'Today')).toHaveLength(1);
  });
});

describe('N7 (round 2): a day that is not today at 2.0x', () => {
  async function mountYesterdayAt(scale) {
    dayWith({});
    const orig = Dimensions.get;
    Dimensions.get = (k) => ({ ...orig(k), width: 360, fontScale: scale });
    try {
      const tree = await mountDiary();
      await act(async () => { byLabel(tree, 'Previous day')[0].props.onPress(); });
      await flush();
      return tree;
    } finally { Dimensions.get = orig; }
  }

  test('the Today jump is not on the row with the arrows and the date, so the heading word has room', async () => {
    const tree = await mountYesterdayAt(2.0);
    const jump = byLabel(tree, 'Jump to today');
    expect(jump).toHaveLength(1);
    const host = hostByLabelStart(tree, 'Jump to today');
    const prev = hostByLabelStart(tree, 'Previous day');
    // Not a sibling inside the pager row: the nearest common ancestor is the column, not the pager row.
    const hostParent = (n) => chain(n).slice(1).find((x) => typeof x.type === 'string');
    expect(hostParent(host)).not.toBe(hostParent(prev));
    for (const l of ['Previous day', 'Next day']) {
      expect(lcaDirection(hostByLabelStart(tree, 'Yesterday'), hostByLabelStart(tree, l))).toBe('row');
    }
  });

  // RE-POINTED (kit pass on the tab roots): the Today jump is a compact button on the row under the pager (beside the
  // "Day tools" link) at every text size, so the pager row keeps its three parts only.
  // RE-POINTED (design audit 2026-12-19, #14): "Day tools" is the Meals heading's link once the meals are on the page,
  // so the row under the pager carries the Today jump alone; the pager row still keeps its three parts only.
  test('at normal text the Today jump sits on the row under the pager, and Day tools is the Meals heading link', async () => {
    const tree = await mountYesterdayAt(1.0);
    const host = hostByLabelStart(tree, 'Jump to today');
    const prev = hostByLabelStart(tree, 'Previous day');
    const hostParent = (n) => chain(n).slice(1).find((x) => typeof x.type === 'string');
    expect(hostParent(host)).not.toBe(hostParent(prev));
    const tools = hostByLabelStart(tree, 'Day tools');
    expect(hostParent(tools)).not.toBe(hostParent(host));
  });
});
