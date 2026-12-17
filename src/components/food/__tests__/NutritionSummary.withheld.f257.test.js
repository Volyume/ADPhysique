/**
 * LOC-1214 (s2, F-257; owner answer 11 Dec 2026, superseding D75 for these
 * states): under the wider safety chain the Diary's day panel draws no ring,
 * no calorie or macro figure, no breakdown door and no footer, only one quiet
 * line that names no reason and never says "Hidden". With `withheld` off the
 * panel is unchanged. Rendered against the real component.
 */
import { create, act } from 'react-test-renderer';
import { Text as RNText } from 'react-native';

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
const { WITHHELD_SUMMARY_LINE } = require('../NutritionSummary');
const { Ring } = require('../../Indicators');
const useAppStore = require('../../../store/useAppStore').default;

const TARGETS = { targetKcal: 2600, proteinG: 180, carbsG: 300, fatG: 80, fibreG: 30, proteinGPerKg: 2 };
const LOGGED = { kcal_total: 1200, protein_g: 80, carbs_g: 120, fat_g: 30 };

function render(props) {
  let r;
  act(() => { r = create(<NutritionSummary {...props} />); });
  return r;
}
const allText = (r) => r.root.findAllByType(RNText).map((n) => [].concat(n.props.children).join('')).join(' | ');
const labels = (r) => r.root.findAll((n) => typeof n.props.accessibilityLabel === 'string').map((n) => n.props.accessibilityLabel).join(' | ');

beforeEach(() => { useAppStore.setState({ accessibility: { energyUnit: 'kcal' } }); });

describe.each([
  ['target form, logged', { targets: TARGETS, rollup: LOGGED }],
  ['target form, empty day', { targets: TARGETS, rollup: null }],
  ['totals form, logged', { targets: null, rollup: LOGGED }],
])('withheld: %s', (_label, props) => {
  test('no ring, no figure, no door, no footer; the one line', () => {
    const footer = <RNText>Targets updated. See why</RNText>;
    const r = render({ ...props, footer, onOpenBreakdown: jest.fn(), withheld: true });
    expect(r.root.findAll((n) => n.props.testID === 'nutrition-summary-withheld').length).toBeGreaterThan(0);
    expect(r.root.findAllByType(Ring)).toHaveLength(0);
    const text = `${allText(r)} | ${labels(r)}`;
    expect(text).toContain(WITHHELD_SUMMARY_LINE);
    expect(text).not.toMatch(/\d/);
    expect(text).not.toMatch(/kcal|kJ|calorie|protein|carbs|fat|Hidden|Targets updated/i);
    expect(r.root.findAll((n) => typeof n.props.onPress === 'function')).toHaveLength(0);
  });
});

test('not withheld: the panel draws its ring and figures as before (control)', () => {
  const r = render({ targets: TARGETS, rollup: LOGGED });
  expect(r.root.findAllByType(Ring).length).toBeGreaterThan(0);
  expect(allText(r)).toMatch(/1,400/);
  expect(allText(r)).not.toContain(WITHHELD_SUMMARY_LINE);
});

test('the withheld line names no reason and has no em dash', () => {
  expect(WITHHELD_SUMMARY_LINE).not.toMatch(/calm|flag|eating|SCOFF|hidden|—/i);
});
