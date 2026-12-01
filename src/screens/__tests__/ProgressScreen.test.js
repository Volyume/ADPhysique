/**
 * ProgressScreen, the Progress tab's landing (LOC-742 Step 3, decision D232).
 * Registered only in the redesign shell. It must be the same Progress rows
 * Coach drew, from the same component, so nothing is re-derived and no safety
 * rule (Body figures withheld, photos hidden under calm mode or an open flag)
 * can disagree with Coach. Pins, against the real screen:
 *   - the header reads "Progress";
 *   - CoachProgress is rendered once, with the screen's navigation and scroll
 *     ref, and the `focusWeightTrend` arrival is passed through and cleared
 *     with setParams once the Body row has been scrolled to;
 *   - the screen scrolls to the top on a re-tap of the tab;
 *   - the screen reads no data of its own (no store, database or sync import).
 */
import { create, act } from 'react-test-renderer';
import { readFileSync } from 'fs';
import { join } from 'path';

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
// Step 6's flag-on branch (LOC-847 combine): never drawn here, so its native-module
// import chain (ProgressHome -> Button -> expo-haptics) and its data hook are mocked.
jest.mock('../../components/progress/ProgressHome', () => ({ __esModule: true, default: () => null }));
jest.mock('../../hooks/useProgressTab', () => ({ __esModule: true, default: () => ({}) }));

import ProgressScreen from '../ProgressScreen';
import CoachProgress from '../../components/coach/CoachProgress';
import ScreenHeader from '../../components/ScreenHeader';

function mount(params) {
  const navigation = { setParams: jest.fn() };
  const tree = create(<ProgressScreen navigation={navigation} route={{ params }} />);
  return { tree, navigation };
}

test('the header reads Progress and the Progress rows are the Coach component, rendered once', () => {
  const { tree, navigation } = mount(undefined);
  expect(tree.root.findByType(ScreenHeader).props.title).toBe('Progress');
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

test('a re-tap of the tab scrolls to the top', () => {
  mount(undefined);
  expect(mockScrollToTop).toHaveBeenCalled();
});

test('the screen reads no data of its own, so it cannot disagree with Coach about what is withheld', () => {
  const src = readFileSync(join(__dirname, '..', 'ProgressScreen.js'), 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  expect(src).not.toMatch(/useAppStore|database|sync|useWeightTrend|useVisualPillar|edFlag|wellbeing/);
  expect(src).toContain("import CoachProgress from '../components/coach/CoachProgress';");
});
