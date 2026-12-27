/**
 * The Diary on the redesigned path (LOC-742 plan section 3, Step 7), mounted
 * against the REAL DiaryScreen with the redesign palette (the same
 * `resolveTheme({ redesign: true })` the app uses; the flag itself is off by
 * default, so every older Diary suite runs the legacy path and stays green).
 *
 * What this suite pins:
 *  - THE DAY CARD (owner requirement 1; RE-POINTED, founder ruling, 26 Dec
 *    2026): two pages, and the calories, protein, carbs and fat REMAINING are
 *    all present as numbers, each with its label and a bar;
 *  - EMPTY DAY (S5): the same card, nothing eaten;
 *  - SCAN (S9): one outlined "Scan" in the action row under the summary, and
 *    the floating scan button is gone (never two); the legacy path keeps its
 *    floating button;
 *  - THE S15 STATE MATRIX on this screen: an open ED flag withholds the
 *    "Higher-calorie day" door and (through the lib's own gate, tested here)
 *    the reminder offer; since LOC-1214 (F-257, D235, the owner's Yes of
 *    11 Dec 2026 superseding D75 for these states) calm mode, an open flag
 *    and a positive SCOFF score also withhold the day's figures (the withheld
 *    panel, no ring, no "to go"); a failed flag read fails closed;
 *  - the legacy path is untouched: MacroRings, no summary.
 */
// These suites are about the diary grouped by meal, so they run with its switch on (founder ruling 26 Dec 2026: flat diary by default, grouping optional).
jest.mock('../../lib/food/diaryGrouping', () => ({ ...jest.requireActual('../../lib/food/diaryGrouping'), isDiaryGrouped: () => true }));
import { create, act } from 'react-test-renderer';

jest.mock('react-native-svg', () => {
  const React = require('react');
  const mk = (name) => (props) => React.createElement(name, props, props.children);
  return { __esModule: true, Svg: mk('Svg'), Path: mk('Path'), G: mk('G'), Circle: mk('Circle'), Rect: mk('Rect'), Line: mk('Line'), default: mk('Svg') };
});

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

jest.mock('../../lib/food/db', () => ({
  getFoodEntriesForDay: jest.fn(() => Promise.resolve([])),
  getRecentLoggedDays: jest.fn(() => Promise.resolve([])),
  deleteFoodEntry: jest.fn(() => Promise.resolve()),
  restoreFoodEntry: jest.fn(() => Promise.resolve()),
  updateFoodEntry: jest.fn(() => Promise.resolve()),
  getRollupForDay: jest.fn(() => Promise.resolve(null)),
  applyCuratedMealToDiary: jest.fn(() => Promise.resolve()),
  setWater: jest.fn(() => Promise.resolve()),
  getWater: jest.fn(() => Promise.resolve(0)),
  createSavedMeal: jest.fn(() => Promise.resolve()),
  confirmPlannedDay: jest.fn(() => Promise.resolve(0)),
  clearPlannedDay: jest.fn(() => Promise.resolve()),
  getSlotRecents: jest.fn(() => Promise.resolve([])),
}));

const mockGetOpenEdPatternFlag = jest.fn(() => Promise.resolve(false));
const mockGetNutritionTargets = jest.fn(() => Promise.resolve(null));
jest.mock('../../lib/database', () => ({
  getNutritionTargets: (...args) => mockGetNutritionTargets(...args),
  getOpenEdPatternFlag: (...args) => mockGetOpenEdPatternFlag(...args),
  getLatestBodyWeight: jest.fn(() => Promise.resolve(null)),
  getLatestBodyComposition: jest.fn(() => Promise.resolve(null)),
  getLatestCoachOutput: jest.fn(() => Promise.resolve(null)),
}));

// The Diary's first load requires the notification scheduler from inside an
// effect (only for the meal reminder offer's storage key, with a literal
// fallback). In this environment that require walks expo-notifications and
// FAILS after 2 to 6 s on a cold cache, which landed inside the FIRST test's
// 5 s budget on a loaded machine and made the tests after it fail while that
// load was still running. The screen only reads this one constant, so the
// suite supplies it (the same value) and the slow failing require never runs.
// The 5000 ms is untouched.
jest.mock('../../lib/notifications/scheduler', () => ({ MEAL_REMINDERS_KEY: '@volyume_meal_reminders' }));

let mockRedesign = true;
jest.mock('../../hooks/useTheme', () => ({
  __esModule: true,
  default: () => require('../../styles/theme').resolveTheme({ redesign: mockRedesign, theme: 'dark' }),
}));

import DiaryScreen from '../DiaryScreen';
// The redesigned parts are required lazily by the screen (flag off loads none
// of them). Load them here, at import time, so the transform cost of a cold
// cache is not paid inside the first test's 5 s budget.
import '../../components/food/NutritionSummary';
import '../../components/Indicators';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { WELLBEING_KEY } from '../../lib/wellbeing';
import useAppStore from '../../store/useAppStore';
import { getFoodEntriesForDay, getRollupForDay } from '../../lib/food/db';
import { resolveMealReminderOfferEligible } from '../../lib/food/mealReminderOffer';

const LOGGED_ROLLUP = { kcal_total: 1200, protein_g: 80, carbs_g: 120, fat_g: 30, fibre_g: 12 };

function makeTargets(overrides = {}) {
  return {
    id: 'nt1', userId: 'u1', bmr: 1700, tdee: 2600, targetKcal: 2600,
    proteinG: 180, carbsG: 300, fatG: 80, fibreG: 30, proteinGPerKg: 2, phase: 'maintain',
    floorApplied: false, warnings: [],
    ...overrides,
  };
}
const makeNav = () => ({ navigate: jest.fn(), getParent: () => ({ addListener: () => () => {} }) });

// Every tree mounted by a test is unmounted in afterEach: the Diary's loads and
// subscriptions settle after a test ends, and a tree left mounted re-rendered
// after the environment was torn down ("import a file after the Jest
// environment has been torn down"), which made this file exit 1 though every
// test passed.
const mounted = [];
async function mountDiary(nav = makeNav()) {
  let tree;
  await act(async () => { tree = create(<DiaryScreen navigation={nav} route={{ params: {} }} />); });
  mounted.push(tree);
  await act(async () => {
    for (let i = 0; i < 15; i++) await Promise.resolve();
    await new Promise(r => setImmediate(r));
    for (let i = 0; i < 10; i++) await Promise.resolve();
  });
  return tree;
}
const textOf = (tree) => tree.root
  .findAll((n) => typeof n.type === 'string' && n.type === 'Text')
  .map((n) => [].concat(n.props.children).join(''))
  .join(' | ')
  .replace(/\u00a0/g, ' ');
const byId = (tree, id) => tree.root.findAll((n) => n.props.testID === id);
// The hero is a wrapping row of whole pieces ("1,400" over "kcal"); the row's own
// label is the figure as written.
const heroLabel = (tree) => byId(tree, 'summary-hero').map((n) => n.props.accessibilityLabel).find(Boolean);
// The figure in the Remaining ring.
const ringFigure = (tree) => [].concat(tree.root.find((n) => n.props.testID === 'summary-hero' && typeof n.type === 'string').props.children).join('');
const spoken = (tree) => tree.root.find((n) => n.props.testID === 'summary-pages' && typeof n.type === 'string').props.accessibilityLabel.replace(/\u00a0/g, ' ');
const scanButtons = (tree) => tree.root
  .findAllByProps({ accessibilityLabel: 'Scan barcode' })
  .filter((n) => typeof n.props.onPress === 'function');
const bankButtons = (tree) => tree.root
  .findAllByProps({ accessibilityLabel: 'Plan the days you train or a higher-calorie day' })
  .filter((n) => typeof n.props.onPress === 'function');

afterEach(async () => {
  await act(async () => {
    while (mounted.length) mounted.pop().unmount();
    for (let i = 0; i < 10; i++) await Promise.resolve();
    await new Promise((r) => setImmediate(r));
  });
});

beforeEach(() => {
  jest.clearAllMocks();
  mockRedesign = true;
  mockGetOpenEdPatternFlag.mockResolvedValue(false);
  mockGetNutritionTargets.mockResolvedValue(makeTargets());
  getRollupForDay.mockResolvedValue(null);
  useAppStore.setState({
    user: { id: 'u1', email: 't@e.com', isLocal: false },
    session: { user: { id: 'u1' } },
    tier: 'pro',
    firstRunComplete: true,
    userProfile: { firstName: 'Test', goal: 'lean_gain', trainingFocus: 'hypertrophy', units: 'metric', sex: 'female' },
  });
});

describe('the compact summary once anything is logged (owner requirement 1)', () => {
  // RE-POINTED (founder ruling, 26 Dec 2026): the figures sit on the card's two pages; "to go" is spoken.
  test('calories, protein, carbs and fat remaining are all numbers, each macro with its label and a bar', async () => {
    getRollupForDay.mockResolvedValue(LOGGED_ROLLUP);
    const tree = await mountDiary();
    expect(byId(tree, 'nutrition-summary-compact').length).toBeGreaterThan(0);
    expect(byId(tree, 'nutrition-summary-full')).toHaveLength(0);
    const text = textOf(tree);
    // 2,600 - 1,200 = 1,400 kcal; 180 - 80 = 100 g; 300 - 120 = 180 g; 80 - 30 = 50 g.
    expect(ringFigure(tree)).toBe('1,400');
    expect(text.split(' | ')).toEqual(expect.arrayContaining(['Remaining', '1,400 kcal', '100 g', '180 g', '50 g']));
    expect(spoken(tree)).toMatch(/Protein 100 g to go\. Carbs 180 g to go\. Fat 50 g to go/);
    // The legacy rings card is not drawn beside it.
    expect(byId(tree, 'macro-summary')).toHaveLength(0);
  });

  test('past a target the figure says "over" in plain words, never an alarm word', async () => {
    getRollupForDay.mockResolvedValue({ kcal_total: 2700, protein_g: 190, carbs_g: 300, fat_g: 80 });
    const tree = await mountDiary();
    const text = textOf(tree);
    // RE-POINTED (founder ruling, 26 Dec 2026): the ring's word is "Over", the row reads "100 kcal over".
    expect(ringFigure(tree)).toBe('100');
    expect(text.split(' | ')).toEqual(expect.arrayContaining(['Over', '100 kcal over', '10 g over']));
    expect(text).not.toMatch(/exceed|limit|too much|failed|warning/i);
  });
});

// RE-POINTED (founder ruling, 26 Dec 2026): there is no opened panel; fibre, protein per kilo and the split left the card.
describe('the day card has no opened form', () => {
  test('no button opens it, no fibre, per-kilo or split line, and the two page arrows are there', async () => {
    getRollupForDay.mockResolvedValue(LOGGED_ROLLUP);
    const tree = await mountDiary();
    expect(tree.root.findAll((n) => n.props.accessibilityHint === 'Opens the full summary')).toHaveLength(0);
    expect(textOf(tree)).not.toMatch(/Fibre|g\/kg|% protein|Show less|By meal/);
    expect(byId(tree, 'summary-page-back').length).toBeGreaterThan(0);
    expect(byId(tree, 'summary-page-next').length).toBeGreaterThan(0);
  });
});

describe('an empty day (S5)', () => {
  // RE-POINTED (founder ruling, 26 Dec 2026): the same card as a day with food.
  test('the same two-page card, nothing eaten, and the whole target remaining', async () => {
    const tree = await mountDiary();
    expect(byId(tree, 'nutrition-summary-compact').length).toBeGreaterThan(0);
    expect(byId(tree, 'nutrition-summary-full')).toHaveLength(0);
    expect(ringFigure(tree)).toBe('2,600');
    expect(textOf(tree)).toContain('0 / 2,600 kcal');
  });
});

describe('Scan is one outlined button in the action row (S9)', () => {
  test('redesign: one Scan button, no floating button, and a "Log food" beside it', async () => {
    const nav = makeNav();
    const tree = await mountDiary(nav);
    const scans = scanButtons(tree);
    expect(scans.length).toBeGreaterThan(0);
    // The action row's Scan is a Button (its hosts carry no `scanFab` position).
    const fabs = scans.filter((n) => JSON.stringify(n.props.style || {}).includes('"position":"absolute"'));
    expect(fabs).toHaveLength(0);
    expect(textOf(tree)).toContain('Log food');
    // D230 R16: the redesigned Scan keeps the live button's hint.
    // Pinned on the HOST element, the one a screen reader reads: the composite
    // <Button> carries the prop whatever Button does with it.
    const host = scans.filter((n) => typeof n.type === 'string');
    expect(host.length).toBeGreaterThan(0);
    expect(host.some((n) => n.props.accessibilityHint === 'Opens the camera to scan a barcode.')).toBe(true);
    await act(async () => { scans[0].props.onPress(); });
    expect(nav.navigate).toHaveBeenCalledWith('ScanBarcode', expect.objectContaining({ entryDate: expect.any(String) }));
  });

  // RE-WRITTEN (LOC-865 piece 8): the floating scan button of the old layout is gone (the design-system sweep
  // allows no TouchableOpacity or literal icon on this screen, and the redesign shipped in 4.0.0). "Log food" and
  // "Scan" are the action row on every path, so a flag-off build still reaches both from the same place.
  test('legacy path: no floating scan button; the action row (Log food, Scan) is drawn', async () => {
    mockRedesign = false;
    const tree = await mountDiary();
    const scans = scanButtons(tree);
    expect(scans.length).toBeGreaterThan(0);
    expect(scans.filter((n) => JSON.stringify(n.props.style || {}).includes('"position":"absolute"'))).toHaveLength(0);
    expect(textOf(tree)).toContain('Log food');
  });
});

describe('the legacy rings card is gone from the Diary (LOC-1119, D2)', () => {
  test('flag off: the same approved summary is drawn, never the rings card', async () => {
    mockRedesign = false;
    getRollupForDay.mockResolvedValue(LOGGED_ROLLUP);
    const tree = await mountDiary();
    expect(byId(tree, 'macro-summary')).toHaveLength(0);
    expect(byId(tree, 'nutrition-summary-compact').length).toBeGreaterThan(0);
  });

  test('no targets set: nothing is "remaining", so the totals form of the approved panel is drawn', async () => {
    mockGetNutritionTargets.mockResolvedValue(null);
    getRollupForDay.mockResolvedValue(LOGGED_ROLLUP);
    const tree = await mountDiary();
    expect(byId(tree, 'macro-summary')).toHaveLength(0);
    expect(byId(tree, 'nutrition-summary-compact')).toHaveLength(0);
    expect(byId(tree, 'nutrition-summary-totals').length).toBeGreaterThan(0);
    expect(heroLabel(tree)).toBe('1,200');
    expect(textOf(tree)).toContain('kcal eaten');
    expect(textOf(tree)).not.toContain('to go');
  });
});

describe('S15 matrix on the redesigned Diary', () => {
  // LOC-1214 (F-257): the wider chain withholds the day's figures on the mounted screen.
  const expectWithheld = (tree) => {
    expect(byId(tree, 'nutrition-summary-withheld').length).toBeGreaterThan(0);
    expect(byId(tree, 'nutrition-summary-compact')).toHaveLength(0);
    expect(textOf(tree)).not.toContain('to go');
    expect(textOf(tree)).not.toMatch(/\bkcal\b/);
  };

  test('open ED flag: no higher-calorie door, and the day figures are withheld (F-257)', async () => {
    mockGetOpenEdPatternFlag.mockResolvedValue(true);
    getRollupForDay.mockResolvedValue(LOGGED_ROLLUP);
    const tree = await mountDiary();
    expect(bankButtons(tree)).toHaveLength(0);
    expectWithheld(tree);
  });

  test('calm mode: the day figures are withheld and the higher-calorie door is closed (F-257)', async () => {
    const AsyncStorage = require('@react-native-async-storage/async-storage').default;
    const { WELLBEING_KEY } = require('../../lib/wellbeing');
    await AsyncStorage.setItem(WELLBEING_KEY, 'calm');
    try {
      getRollupForDay.mockResolvedValue(LOGGED_ROLLUP);
      const tree = await mountDiary();
      expect(bankButtons(tree)).toHaveLength(0);
      expectWithheld(tree);
    } finally {
      await AsyncStorage.removeItem(WELLBEING_KEY);
    }
  });

  test('a positive SCOFF score: the day figures are withheld and the door is closed (F-257, F-104 chain)', async () => {
    useAppStore.setState({ userProfile: { ...useAppStore.getState().userProfile, scoffScore: 2 } });
    getRollupForDay.mockResolvedValue(LOGGED_ROLLUP);
    const tree = await mountDiary();
    expect(bankButtons(tree)).toHaveLength(0);
    expectWithheld(tree);
  });

  test('a SCOFF score under 2 changes nothing: the figures show (control)', async () => {
    useAppStore.setState({ userProfile: { ...useAppStore.getState().userProfile, scoffScore: 1 } });
    getRollupForDay.mockResolvedValue(LOGGED_ROLLUP);
    const tree = await mountDiary();
    // RE-POINTED (founder ruling, 26 Dec 2026): the drawn figure is "100 g"; "to go" is spoken.
    expect(textOf(tree).split(' | ')).toContain('100 g');
    expect(spoken(tree)).toContain('100 g to go');
    expect(byId(tree, 'nutrition-summary-withheld')).toHaveLength(0);
  });

  test('a failed flag read fails closed: no higher-calorie door', async () => {
    mockGetOpenEdPatternFlag.mockRejectedValue(new Error('transient read failure'));
    const tree = await mountDiary();
    expect(bankButtons(tree)).toHaveLength(0);
  });

  test('no flag: the higher-calorie door is there', async () => {
    const tree = await mountDiary();
    expect(bankButtons(tree).length).toBeGreaterThan(0);
  });

  test('the reminder offer is never offered under calm mode, an open flag or a failed read (the lib gate the screen uses)', () => {
    const base = {
      hasAccount: true, hasNutritionTargets: true, daysLoggedLast7: 4,
      mealRemindersEnabled: false, calmMode: false, edFlagOpen: false, dismissed: false,
    };
    expect(resolveMealReminderOfferEligible(base)).toBe(true);
    expect(resolveMealReminderOfferEligible({ ...base, calmMode: true })).toBe(false);
    expect(resolveMealReminderOfferEligible({ ...base, edFlagOpen: true })).toBe(false);
    // A failed read arrives as the fail-closed value (calmMode / edFlagOpen true).
    expect(resolveMealReminderOfferEligible({ ...base, calmMode: true, edFlagOpen: true })).toBe(false);
  });
});

describe('the day moves on overnight (the tab stays mounted)', () => {
  const { AppState } = require('react-native');
  afterEach(() => { jest.useRealTimers(); jest.restoreAllMocks(); });
  async function overnight(pickDay) {
    jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'queueMicrotask', 'requestAnimationFrame'] });
    jest.setSystemTime(new Date(2026, 11, 22, 23, 0));
    const listeners = [];
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_e, cb) => { listeners.push(cb); return { remove: () => {} }; });
    const tree = await mountDiary();
    if (pickDay) await pickDay(tree);
    jest.setSystemTime(new Date(2026, 11, 23, 7, 0));
    await act(async () => { listeners.forEach((cb) => cb('active')); });
    return tree;
  }
  test('a screen left on today shows the new today', async () => {
    const tree = await overnight();
    expect(textOf(tree)).toContain('Today');
    expect(textOf(tree)).not.toContain('Tue 22 Dec');
  });
  test('a day the person chose stays', async () => {
    const tree = await overnight(async (t) => {
      await act(async () => { t.root.find((n) => typeof n.props.onPress === 'function' && (n.props.accessibilityLabel === 'Previous day' || n.props.label === 'Previous day')).props.onPress(); });
    });
    expect(textOf(tree)).toContain('Mon 21 Dec');
  });
});

describe('food synced from a tracker has its own block on the Meals card', () => {
  const row = (id, extra) => ({
    id, user_id: 'u1', entry_date: '2026-01-01', meal_slot: 'meal_4', food_ref: 'quick:sync:cronometer', quantity_g: 0,
    kcal: 1781, protein_g: 133, carbs_g: 254, fat_g: 27, is_planned: 0, note: 'Meal', ...extra,
  });
  const labels = (tree) => tree.root.findAll((n) => typeof n.type === 'string' && typeof n.props.accessibilityLabel === 'string')
    .map((n) => n.props.accessibilityLabel).join(' | ');

  const realOS = Platform.OS;
  const store = require('../../lib/food/trackerSync/store');
  beforeEach(() => {
    Platform.OS = 'ios';
    getFoodEntriesForDay.mockResolvedValue([row('s1')]);
    // This phone is the one that syncs, unless a test says otherwise.
    jest.spyOn(store, 'getState').mockResolvedValue({ connected: 1, last_sync_at: null });
    jest.spyOn(store, 'getSyncRowFacts').mockResolvedValue(new Map([['s1', { tracker: 'cronometer', macrosKnown: true }]]));
  });
  afterEach(() => {
    Platform.OS = realOS;
    getFoodEntriesForDay.mockResolvedValue([]);
  });

  test('synced food is one block above Meal 1, in no numbered meal, and never titled "Meal"', async () => {
    const tree = await mountDiary();
    const text = textOf(tree);
    expect(text.indexOf('Cronometer')).toBeGreaterThan(-1);
    expect(text.indexOf('Cronometer')).toBeLessThan(text.indexOf('Meal 1'));
    // RE-ANCHORED (founder ruling, 26 Dec 2026): one macro line, as a meal's.
    expect(text).toContain('P 133 g · C 254 g · F 27 g');
    expect(text).toContain('Synced from Apple Health');
    expect(text).not.toContain('From Cronometer');
    expect(text).not.toMatch(/(^|\| )Meal( \||$)/);
    // Meal 4 has no subtotal of its own: the synced figure is drawn once, by the block.
    expect(text.match(/1,781 kcal/g)).toHaveLength(1);
  });

  test('a phone that does not sync names no health store', async () => {
    store.getState.mockResolvedValue(null);
    const text = textOf(await mountDiary());
    // With no store name and no time there is no third line at all.
    expect(text).toContain('P 133 g');
    expect(text).not.toMatch(/Synced|Apple Health|Health Connect/);
  });

  test('a row this phone never linked names no health store, even while this phone syncs', async () => {
    store.getSyncRowFacts.mockResolvedValue(new Map());
    expect(textOf(await mountDiary())).not.toMatch(/Apple Health|Health Connect/);
  });

  test('a yesterday holding only the followed tracker offers no "Copy yesterday"', async () => {
    const { ownerKey } = require('../../lib/sync/trackerPrefs');
    const mine = row('own', { food_ref: 'global:oats' });
    const userId = useAppStore.getState().user.id;
    const yesterdayOnly = async (rows) => {
      let first = null;
      getFoodEntriesForDay.mockImplementation(async (_u, date) => {
        first ??= date;
        return date === first ? [] : rows;
      });
      return byId(await mountDiary(), 'diary-copy-yesterday');
    };
    await AsyncStorage.setItem(ownerKey(userId), JSON.stringify({ device: 'phone', tracker: 'cronometer' }));
    expect(await yesterdayOnly([row('y')])).toHaveLength(0);
    expect((await yesterdayOnly([row('y'), mine])).length).toBeGreaterThan(0);
    await AsyncStorage.removeItem(ownerKey(userId));
  });

  test('wellbeing calm mode: the block draws and says no calorie or macro figure', async () => {
    await AsyncStorage.setItem(WELLBEING_KEY, 'calm');
    const tree = await mountDiary();
    const all = `${textOf(tree)} | ${labels(tree)}`;
    expect(all).toContain('Cronometer');
    expect(all).toContain('synced from Apple Health');
    expect(all).not.toMatch(/1,781|133\sg|254|[PCF]\s\d|kilocalorie|calorie/);
    await AsyncStorage.removeItem(WELLBEING_KEY);
  });
});
