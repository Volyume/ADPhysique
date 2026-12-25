/**
 * Food insights on the redesigned path (LOC-742 plan section 3, Step 7; review
 * items 58 and 59), against the real screen with the redesign palette. The
 * flag is off by default and FoodInsightsScreen.test.js runs the legacy path.
 *
 *  - 58: in Calories the day labels, the tracks and the figures each have a
 *    cell of their own whose width follows the text size, so at 2.0x a day name
 *    never sits under a bar track;
 *  - 59: the charts mark every logged day when six or fewer (the live rule);
 *  - under calm mode or an open flag the screen keeps its totals and charts and
 *    drops the judgement words, as it does today (S15).
 */
import { create, act } from 'react-test-renderer';
import { Dimensions } from 'react-native';

jest.mock('react-native-svg', () => {
  const React = require('react');
  const mk = (name) => (props) => React.createElement(name, props, props.children);
  return { __esModule: true, Svg: mk('Svg'), Path: mk('Path'), G: mk('G'), Circle: mk('Circle'), Rect: mk('Rect'), Line: mk('Line'), default: mk('Svg') };
});
jest.mock('../../hooks/useTheme', () => ({
  __esModule: true,
  default: () => require('../../styles/theme').resolveTheme({ redesign: true, theme: 'dark' }),
}));
jest.mock('../../store/useAppStore', () => ({ __esModule: true, default: jest.fn() }));
jest.mock('zustand/react/shallow', () => ({ useShallow: (fn) => fn }));
jest.mock('react-native-safe-area-context', () => ({ SafeAreaView: ({ children }) => children }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
  selectionAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
}));
jest.mock('../../components/Card', () => ({ children }) => children);
// VolyumeChart pulls in react-native-svg / gesture-handler (native-only), so
// stub it to a host string like the other screen tests do (ExerciseDetail).
jest.mock('../../components/VolyumeChart', () => 'VolyumeChart');
jest.mock('../../components/Toast', () => ({ useToast: () => ({ show: jest.fn() }) }));
jest.mock('@react-navigation/native', () => ({
  useFocusEffect: (cb) => { const React = require('react'); React.useEffect(() => cb(), [cb]); },
}));
jest.mock('../../lib/food/db', () => ({
  getRollupsForRange: jest.fn(),
  getFoodEntriesForRange: jest.fn(),
}));
jest.mock('../../lib/database', () => ({ getNutritionTargets: jest.fn(), getOpenEdPatternFlag: jest.fn() }));
jest.mock('../../lib/food/csvExport', () => ({ exportDiaryCsv: jest.fn() }));
// D228 item 2 (tier c): the screen reads the safety state through the hook.
// Most tests drive it with a state the real pure derivation produced; one
// block below runs the real hook end to end over mocked reads.
const mockSafety = { current: null, real: false };
jest.mock('../../hooks/useSafetyState', () => {
  const actual = jest.requireActual('../../hooks/useSafetyState');
  return { __esModule: true, default: (...a) => (mockSafety.real ? actual.default(...a) : mockSafety.current) };
});

import useAppStore from '../../store/useAppStore';
import { getRollupsForRange } from '../../lib/food/db';
import { getNutritionTargets } from '../../lib/database';
import { localDayKey } from '../../lib/dayKey';
import { deriveSafetyState, SAFETY_STATE_UNKNOWN } from '../../lib/safetyState';
import FoodInsightsScreen from '../FoodInsightsScreen';

// The safety states the screen can meet, each from the real derivation.
const STATES = {
  normal: deriveSafetyState({ mode: 'normal', edFlag: null }),
  calm: deriveSafetyState({ mode: 'calm', edFlag: null }),
  flag: deriveSafetyState({ mode: 'normal', edFlag: { id: 'f1' } }),
  flagReadFailed: deriveSafetyState({ mode: 'normal', edFlag: 'read_failed' }),
  wellbeingReadFailed: deriveSafetyState({ mode: 'read_failed', edFlag: null }),
  unknown: SAFETY_STATE_UNKNOWN,
};
beforeEach(() => { mockSafety.real = false; mockSafety.current = STATES.normal; });


const nav = { goBack: jest.fn(), navigate: jest.fn() };
const TARGETS = { targetKcal: 2400, proteinG: 180, carbsG: 250, fatG: 70 };

function lastN(n) {
  const out = [];
  const today = new Date();
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    out.push(localDayKey(d.getTime()));
  }
  return out;
}
const rollup = (date, kcal, protein = 180) => ({ entry_date: date, entries_count: 1, kcal_total: kcal, protein_g: protein, carbs_g: 250, fat_g: 70 });
async function flush() { await act(async () => { await Promise.resolve(); await Promise.resolve(); }); }

async function render(rollups, fontScale = 1, userProfile = undefined) {
  useAppStore.mockImplementation((sel) => sel({ user: { id: 'u1' }, userProfile }));
  getNutritionTargets.mockResolvedValue(TARGETS);
  getRollupsForRange.mockResolvedValue(rollups);
  const orig = Dimensions.get;
  Dimensions.get = (k) => ({ ...orig(k), width: 360, fontScale });
  let tree;
  try {
    await act(async () => { tree = create(<FoodInsightsScreen navigation={nav} />); });
    await flush();
  } finally { Dimensions.get = orig; }
  return tree;
}
const byId = (tree, id) => tree.root.findAll((n) => n.props.testID === id && typeof n.type === 'string');
const rowsOf = (tree) => byId(tree, 'bar-rows');
const textIn = (inst) => inst.findAll((n) => typeof n.type === 'string' && n.type === 'Text').map((n) => [].concat(n.props.children).join('')).join(' ');

beforeEach(() => { mockSafety.real = false; mockSafety.current = deriveSafetyState({ mode: 'normal', edFlag: null }); jest.clearAllMocks(); });

describe('Trends on the redesigned path (item 58): day labels have a cell of their own', () => {
  const week = () => lastN(7).map((d, i) => rollup(d, i === 2 ? 2400 : 1840 + i * 10));

  test('the calories bars are read row by row: label cell, track, figure cell, with thousands separators', async () => {
    const tree = await render(week());
    expect(rowsOf(tree).length).toBeGreaterThan(0);
    expect(byId(tree, 'bar-label-cell').length).toBeGreaterThanOrEqual(7);
    expect(byId(tree, 'bar-track').length).toBeGreaterThanOrEqual(7);
    expect(byId(tree, 'bar-value-cell').length).toBeGreaterThanOrEqual(7);
    const labels = tree.root.findAll((n) => typeof n.type === 'string' && /kcal/.test(n.props.accessibilityLabel || '') && /^[A-Z][a-z]{2}, /.test(n.props.accessibilityLabel));
    expect(labels.length).toBeGreaterThanOrEqual(7);
    const figures = byId(tree, 'bar-value-cell').map(textIn);
    expect(figures.join(' ')).toMatch(/1,8\d\d/);
  });

  test('at 2.0x text the label and figure cells grow, so a day name is never under a track', async () => {
    const small = await render(week(), 1);
    const widthOf = (tree) => byId(tree, 'bar-label-cell').map((c) => c.props.style.width);
    const w1 = widthOf(small)[0];
    const big = await render(week(), 2);
    const w2 = widthOf(big)[0];
    expect(w2).toBeGreaterThan(w1);
    // The track keeps a floor and gives way, rather than the words overlapping it.
    expect(byId(big, 'bar-track')[0].props.style.minWidth).toBeGreaterThanOrEqual(24);
  });

  test('the on-target words stay in the figure cell, and the row keeps its spoken label', async () => {
    const tree = await render(week());
    const spoken = tree.root.findAll((n) => typeof n.type === 'string' && /, on target$/.test(n.props.accessibilityLabel || ''));
    expect(spoken.length).toBeGreaterThan(0);
    expect(byId(tree, 'bar-value-cell').map(textIn).join(' ')).toMatch(/on target/);
  });

  test('under calm mode the judgement words are dropped and the bars stay (live behaviour, unchanged)', async () => {
    mockSafety.current = deriveSafetyState({ mode: 'calm', edFlag: null });
    const tree = await render(week());
    expect(rowsOf(tree).length).toBeGreaterThan(0);
    const all = JSON.stringify(tree.toJSON());
    expect(all).not.toMatch(/on target/);
  });

  test('under an open flag the same: totals and charts kept, no judgement words', async () => {
    mockSafety.current = deriveSafetyState({ mode: 'normal', edFlag: { id: 'f1' } });
    const tree = await render(week());
    expect(rowsOf(tree).length).toBeGreaterThan(0);
    expect(JSON.stringify(tree.toJSON())).not.toMatch(/on target/);
  });
});

describe('the adherence rows grow with the text size (QA clip check of 6becaf7fd: "Calories" ran 29 px past its cell at 2.0x)', () => {
  const week = () => lastN(7).map((d, i) => rollup(d, 1840 + i * 10));
  const { barCellWidth } = require('../../components/Indicators');

  test('the label cell is as wide as the widest label at the size it is drawn, and the figure cell follows its own text', async () => {
    const small = await render(week(), 1);
    const big = await render(week(), 2);
    const w = (tree, id) => byId(tree, id).map((c) => c.props.style && c.props.style.width).filter(Boolean);
    expect(w(small, 'adherence-label-cell').length).toBe(5);
    expect(w(big, 'adherence-label-cell').length).toBe(5);
    expect(w(big, 'adherence-label-cell')[0]).toBeGreaterThan(w(small, 'adherence-label-cell')[0]);
    // At 2.0x the cell holds "Calories" whole (13 px at 2.0x), not the old fixed 72.
    expect(w(big, 'adherence-label-cell')[0]).toBe(barCellWidth(['Calories', 'Protein', 'Carbs', 'Fat', 'Fibre'], 'detail', 2));
    expect(w(big, 'adherence-label-cell')[0]).toBeGreaterThan(72);
    expect(w(big, 'adherence-value-cell')[0]).toBeGreaterThan(44);
  });

  test('the row keeps its spoken label and the words', async () => {
    const tree = await render(week(), 2);
    const rows = byId(tree, 'adherence-row');
    expect(rows.length).toBeGreaterThanOrEqual(5);
    expect(rows.map((r) => r.props.accessibilityLabel).find((l) => /^Calories, hit \d+ of \d+ days$/.test(l || ''))).toBeTruthy();
  });
});

describe('Trends dots follow the live rule (item 59)', () => {
  test('six or fewer logged days: every point is marked; seven: the line alone', async () => {
    const few = await render(lastN(7).slice(2).map((d) => rollup(d, 2000)));
    const charts = few.root.findAll((n) => n.type === 'VolyumeChart');
    expect(charts.length).toBeGreaterThan(0);
    for (const c of charts) expect(c.props.showDots).toBe(true);
    const seven = await render(lastN(7).map((d) => rollup(d, 2000)));
    for (const c of seven.root.findAll((n) => n.type === 'VolyumeChart')) expect(c.props.showDots).toBe(false);
  });
});

describe('the old look is gone from the screen (LOC-865, piece 8)', () => {
  // This guard used to pin the flag-off fallback (the hand-built bar rows and the 72 px adherence
  // label). The redesign is on for 4.0.0 and the screen now draws the approved layout only, so the
  // guard pins that the old rows are not coming back.
  test('source: one set of bar rows (BarRows) and one adherence row, no flag-off branch', () => {
    const fs = require('fs');
    const SRC = fs.readFileSync(require('path').join(__dirname, '..', 'FoodInsightsScreen.js'), 'utf8');
    expect(SRC).not.toMatch(/\) : chartBars\.map\(\(b\) => \{/);
    expect(SRC).not.toMatch(/styles\.barDay|adherenceLabel:/);
    expect(SRC).toMatch(/<BarRows\b/);
    expect(SRC).not.toMatch(/buildLiveStyles/);
  });
});

// "Hide numbers" (D321 item 6): the figures go, what the person logs with stays.
test('Hide numbers: Trends draws no calorie or macro figure and no chart of them, and says why', async () => {
  const { expectNumbersHidden } = require('../../__tests__/helpers/hiddenNumbers');
  const tree = await expectNumbersHidden({
    mount: (hidden) => render(lastN(7).map((d) => rollup(d, 2000)), 1, { hideNumbers: hidden }),
    keeps: ['Your numbers are hidden.'],
  });
  expect(tree.root.findAll((n) => n.type === 'VolyumeChart')).toHaveLength(0);
  expect(rowsOf(tree)).toHaveLength(0);
});
