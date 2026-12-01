/**
 * ProgressScreen, the Progress tab's landing (LOC-742 Step 3, decision D232).
 * Registered only in the redesign shell. It must be the same Progress rows
 * Coach drew, from the same component, so nothing is re-derived and no safety
 * rule (Body figures withheld, photos hidden under calm mode or an open flag)
 * can disagree with Coach. Pins, against the real screen:
 *   - the header reads "Progress";
 *   - flag on (the redesign ships on in 4.0.0): the body is the redesigned
 *     landing, ProgressHome, rendered once with the same navigation, scroll
 *     ref and `focusWeightTrend` arrival. Flag off (the old landing, still in
 *     src): CoachProgress is rendered once, with the screen's navigation and scroll
 *     ref, and the `focusWeightTrend` arrival is passed through and cleared
 *     with setParams once the Body row has been scrolled to;
 *   - the screen scrolls to the top on a re-tap of the tab;
 *   - the screen reads no data of its own (no store, database or sync import).
 */
import { create, act } from 'react-test-renderer';
import { readFileSync } from 'fs';
import { join } from 'path';

// The suite pins BOTH bodies, so the redesign switch is the explicit
// `prefs.redesign` override resolveTheme already offers for tests; the screen
// reads it as `useTheme().redesign`.
let mockRedesign = true;
jest.mock('../../hooks/useTheme', () => ({
  __esModule: true,
  default: () => require('../../styles/theme').resolveTheme({ redesign: mockRedesign }),
}));

const mockScrollToTop = jest.fn();
jest.mock('@react-navigation/native', () => ({
  useScrollToTop: (...a) => mockScrollToTop(...a),
  useFocusEffect: jest.fn(),
}));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: ({ children }) => children,
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('../../components/coach/CoachProgress', () => ({ __esModule: true, default: () => null }));
// The flag-on body and its data hook: stubbed, so the native-module import chain
// (ProgressHome -> Button -> expo-haptics) stays out and the props can be pinned.
jest.mock('../../components/progress/ProgressHome', () => ({ __esModule: true, default: () => null }));
jest.mock('../../hooks/useProgressTab', () => ({ __esModule: true, default: () => ({}) }));

import ProgressScreen from '../ProgressScreen';
import CoachProgress from '../../components/coach/CoachProgress';
import ProgressHome from '../../components/progress/ProgressHome';
import ScreenHeader from '../../components/ScreenHeader';

beforeEach(() => { mockRedesign = true; });

function mount(params) {
  const navigation = { setParams: jest.fn() };
  const tree = create(<ProgressScreen navigation={navigation} route={{ params }} />);
  return { tree, navigation };
}

describe('flag on: the redesigned landing', () => {
  test('the header reads Progress and the Progress rows are ProgressHome, rendered once, with no Coach body', () => {
    const { tree, navigation } = mount(undefined);
    expect(tree.root.findByType(ScreenHeader).props.title).toBe('Progress');
    expect(tree.root.findAllByType(CoachProgress)).toHaveLength(0);
    const rows = tree.root.findAllByType(ProgressHome);
    expect(rows).toHaveLength(1);
    expect(rows[0].props.navigation).toBe(navigation);
    expect(rows[0].props.focusBody).toBe(false);
    expect(rows[0].props.scrollRef).toBeDefined();
    expect(rows[0].props.data).toEqual({});
  });

  test('the Today trend door arrives as focusWeightTrend, and is cleared once the Body row has been scrolled to', async () => {
    const { tree, navigation } = mount({ focusWeightTrend: true });
    const rows = tree.root.findByType(ProgressHome);
    expect(rows.props.focusBody).toBe(true);
    await act(async () => { rows.props.onFocusBodyDone(); });
    expect(navigation.setParams).toHaveBeenCalledWith({ focusWeightTrend: undefined });
  });
});

describe('flag off: the old landing is still the Coach component', () => {
  beforeEach(() => { mockRedesign = false; });

  test('the header reads Progress and the Progress rows are the Coach component, rendered once', () => {
    const { tree, navigation } = mount(undefined);
    expect(tree.root.findByType(ScreenHeader).props.title).toBe('Progress');
    expect(tree.root.findAllByType(ProgressHome)).toHaveLength(0);
    const rows = tree.root.findAllByType(CoachProgress);
    expect(rows).toHaveLength(1);
    expect(rows[0].props.navigation).toBe(navigation);
    expect(rows[0].props.focusBody).toBe(false);
    expect(rows[0].props.scrollRef).toBeDefined();
  });

  test('the Today trend door arrives as focusWeightTrend, and is cleared once the Body row has been scrolled to', async () => {
    const { tree, navigation } = mount({ focusWeightTrend: true });
    const rows = tree.root.findByType(CoachProgress);
    expect(rows.props.focusBody).toBe(true);
    await act(async () => { rows.props.onFocusBodyDone(); });
    expect(navigation.setParams).toHaveBeenCalledWith({ focusWeightTrend: undefined });
  });
});

test('a re-tap of the tab scrolls to the top', () => {
  mount(undefined);
  expect(mockScrollToTop).toHaveBeenCalled();
});

test('the screen reads no data of its own, so it cannot disagree with Coach about what is withheld', () => {
  const src = readFileSync(join(__dirname, '..', 'ProgressScreen.js'), 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  expect(src).not.toMatch(/useAppStore|database|sync|useWeightTrend|useVisualPillar|edFlag|wellbeing/);
  expect(src).toContain("import CoachProgress from '../components/coach/CoachProgress';");
  expect(src).toContain("import ProgressHome from '../components/progress/ProgressHome';");
});
