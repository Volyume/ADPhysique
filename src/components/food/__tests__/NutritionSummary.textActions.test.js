/**
 * RE-POINTED (founder ruling, 26 Dec 2026): the full summary's three text actions ("By meal", "Nutrition
 * targets", "Show less") and the tap that opened it are gone. What LOC-871 protected is kept for the controls the
 * card has now: the two page arrows do not overlap in touch area, and a sideways swipe on the card is never read
 * as something else (it turns the page; a small drift does nothing).
 */
import fs from 'fs';
import path from 'path';
import { create, act } from 'react-test-renderer';
import { StyleSheet } from 'react-native';

// The real gesture chain is native; this stand-in keeps the callback the card registers, so a swipe can be driven.
const mockPan = {};
jest.mock('react-native-gesture-handler', () => {
  const React = require('react');
  const chain = { activeOffsetX: () => chain, failOffsetY: () => chain, runOnJS: () => chain, onEnd: (cb) => { mockPan.onEnd = cb; return chain; } };
  return { __esModule: true, Gesture: { Pan: () => chain }, GestureDetector: (props) => React.createElement('GestureDetector', props, props.children) };
});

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

function card() {
  let r;
  act(() => { r = create(<NutritionSummary targets={TARGETS} rollup={LOGGED} onTargetPress={() => {}} />); });
  return r;
}
const spoken = (r) => r.root.find((n) => n.props.testID === 'summary-pages' && typeof n.type === 'string').props.accessibilityLabel;

beforeEach(() => { useAppStore.setState({ accessibility: { energyUnit: 'kcal' } }); });

// RE-POINTED (founder ruling, 26 Dec 2026): the actions row is now the two arrows either side of the dots.
describe('the card\'s page arrows', () => {
  test('sit in one row whose gap is a scale step, and their touch areas do not overlap', () => {
    const r = card();
    const arrow = (id) => r.root.find((n) => n.props.testID === id && typeof n.props.onPress === 'function');
    const rows = r.root.findAll((n) => typeof n.type === 'string' && n.findAll((c) => c.props?.testID === 'summary-page-back').length > 0 && StyleSheet.flatten(n.props.style)?.gap !== undefined);
    const row = rows[rows.length - 1];
    const style = StyleSheet.flatten(row.props.style);
    expect(style.flexDirection).toBe('row');
    expect(Object.values(spacing)).toContain(style.gap);
    // Between the two arrows lie three gaps and the two dots.
    const dots = row.findAll((n) => n.type === 'View' && [].concat(n.props.style).some((x) => x && x.width && x.height));
    expect(dots).toHaveLength(2);
    const dotWidth = StyleSheet.flatten(dots[0].props.style.filter(Boolean)).width;
    expect(arrow('summary-page-back').props.hitSlop + arrow('summary-page-next').props.hitSlop)
      .toBeLessThanOrEqual(3 * style.gap + 2 * dotWidth);
    expect(r.root.findAll((n) => n.props.title === 'Show less' || n.props.title === 'By meal')).toHaveLength(0);
  });
});

// RE-POINTED (founder ruling, 26 Dec 2026): there is no tap to open; the card's own swipe turns its page.
test('a sideways swipe on the card turns the page, and a small drift does not', () => {
  const r = card();
  const first = spoken(r);
  act(() => { mockPan.onEnd({ translationX: -10 }); });
  expect(spoken(r)).toBe(first);
  act(() => { mockPan.onEnd({ translationX: -120 }); });
  expect(spoken(r)).not.toBe(first);
  expect(spoken(r)).toContain('of 2,600 kcal');
  act(() => { mockPan.onEnd({ translationX: 120 }); });
  expect(spoken(r)).toBe(first);
});

// RE-POINTED (founder ruling, 26 Dec 2026): on the Diary the day swipe waits for the card's swipe to fail.
test('the Diary hands the card a gesture its day swipe waits for', () => {
  const SRC = fs.readFileSync(path.join(__dirname, '..', '..', '..', 'screens', 'DiaryScreen.js'), 'utf8');
  expect(SRC).toMatch(/const cardPages = useMemo\(\(\) => Gesture\.Pan\(\), \[\]\);/);
  expect(SRC).toMatch(/left\.requireExternalGestureToFail\(waitFor\); right\.requireExternalGestureToFail\(waitFor\);/);
  expect(SRC).toMatch(/return \[build\(cardPages\), build\(\)\];/);
  expect(SRC).toMatch(/<NutritionSummary\s+pagesGesture=\{cardPages\}/);
});
