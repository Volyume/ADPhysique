/**
 * The full Nutrition summary's three text actions ("By meal", "Nutrition targets", "Show less") do not overlap
 * in touch area and sit on a gap from the spacing scale (LOC-871 review round 3).
 *
 * A bare text action carries no side padding (the approved TextAction) and a side touch slop. The first version
 * made that slop the whole of the old padding (12 dp), so with the row's 8 dp gap each button's slop reached 4 dp
 * into the next label and a tap at the end of "By meal" opened "Nutrition targets". Written to FAIL on that Button.
 * It reads the three real buttons out of the real panel: their slops against the real container gap.
 */
import { create, act } from 'react-test-renderer';
import { StyleSheet } from 'react-native';

jest.mock('react-native-svg', () => {
  const React = require('react');
  const mk = (name) => (props) => React.createElement(name, props, props.children);
  return { __esModule: true, Svg: mk('Svg'), Path: mk('Path'), G: mk('G'), Circle: mk('Circle'), Rect: mk('Rect'), Line: mk('Line'), default: mk('Svg') };
});
jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(), notificationAsync: jest.fn(), selectionAsync: jest.fn(),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
}));
jest.mock('../../../hooks/useTheme', () => ({
  __esModule: true,
  default: () => require('../../../styles/theme').resolveTheme({ redesign: true, theme: 'dark' }),
}));

const NutritionSummary = require('../NutritionSummary').default;
const useAppStore = require('../../../store/useAppStore').default;
const { spacing } = require('../../../styles/theme');

const TARGETS = { targetKcal: 2600, proteinG: 180, carbsG: 300, fatG: 80, fibreG: 30, proteinGPerKg: 2 };
const LOGGED = { kcal_total: 1200, protein_g: 80, carbs_g: 120, fat_g: 30 };

function fullPanel() {
  let r;
  act(() => { r = create(<NutritionSummary targets={TARGETS} rollup={LOGGED} onOpenBreakdown={() => {}} onTargetPress={() => {}} />); });
  const press = r.root.find((n) => n.props.accessibilityHint === 'Opens the full summary' && typeof n.props.onPress === 'function');
  act(() => { press.props.onPress(); });
  return r;
}

beforeEach(() => { useAppStore.setState({ accessibility: { energyUnit: 'kcal' } }); });

describe('the full summary\'s text actions', () => {
  test('the three actions are siblings in one row whose gap is a scale step, and their touch areas do not overlap', () => {
    const r = fullPanel();
    const actions = (node) => {
      const byLabel = new Map();
      node.findAll((n) => n.props?.accessibilityRole === 'button' && n.props.hitSlop && n.props.accessibilityLabel)
        .forEach((n) => { if (!byLabel.has(n.props.accessibilityLabel)) byLabel.set(n.props.accessibilityLabel, n.props.hitSlop); });
      return [...byLabel.values()];
    };
    // the row is the host whose subtree holds all three actions and that carries a column gap
    const rows = r.root.findAll((n) => typeof n.type === 'string' && StyleSheet.flatten(n.props.style)?.columnGap !== undefined && actions(n).length === 3);
    expect(rows.length).toBeGreaterThan(0);
    const row = rows[rows.length - 1];
    const gap = StyleSheet.flatten(row.props.style).columnGap;
    expect(Object.values(spacing)).toContain(gap);
    const slops = actions(row);
    for (let i = 0; i < slops.length - 1; i += 1) {
      expect(slops[i].right + slops[i + 1].left).toBeLessThanOrEqual(gap);
    }
  });
});

test('a press that travels sideways is a day swipe, so it never opens the card; a still press does', () => {
  let r;
  act(() => { r = create(<NutritionSummary targets={TARGETS} rollup={LOGGED} onOpenBreakdown={() => {}} onTargetPress={() => {}} />); });
  const card = () => r.root.findAll((n) => n.props.accessibilityHint === 'Opens the full summary' && typeof n.props.onPress === 'function')[0];
  const at = (pageX) => ({ nativeEvent: { pageX } });
  act(() => { card().props.onPressIn(at(300)); card().props.onPress(at(120)); });
  expect(card()).toBeTruthy();
  act(() => { card().props.onPressIn(at(300)); card().props.onPress(at(303)); });
  expect(card()).toBeUndefined();
});
