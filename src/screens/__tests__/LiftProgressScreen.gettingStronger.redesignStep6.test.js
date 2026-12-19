/**
 * LiftProgressScreen "Getting stronger" with the redesign on (LOC-742 plan
 * section 3, Step 6; spec docs/design/loc742-step6-progress-spec.md; review
 * items 48 and 55, F-238).
 *
 * Pins, against the REAL screen and the real strength pass (only the data reads
 * are mocked):
 *  - the headline count equals the number of rows listed (55), both read from
 *    the one `computeStrengthLifts` result the Progress tab's Strength headline
 *    also reads;
 *  - only lifts that improved are listed under "Getting stronger" (48): a lift
 *    that held steady is compared, counted in the "of", and never listed;
 *  - with the redesign off the block is absent and the screen is unchanged.
 */
import { create, act } from 'react-test-renderer';

let mockRedesign = true;
const mockThemes = {};
jest.mock('../../hooks/useTheme', () => ({
  __esModule: true,
  // Built once per flag value, as the real hook memoises it: a fresh palette on every call made each
  // render of a screen that calls useTheme in many components slow enough to time out under load.
  default: () => { const k = String(mockRedesign); return (mockThemes[k] = mockThemes[k] || require('../../styles/theme').resolveTheme({ redesign: mockRedesign, theme: 'dark' })); },
}));
jest.mock('react-native-svg', () => {
  const React = require('react');
  const mk = (name) => (props) => React.createElement(name, props, props.children);
  return { __esModule: true, Svg: mk('Svg'), Path: mk('Path'), G: mk('G'), Circle: mk('Circle'), Rect: mk('Rect'), Line: mk('Line'), default: mk('Svg') };
});


jest.mock('../../store/useAppStore', () => ({ __esModule: true, default: jest.fn() }));
jest.mock('zustand/react/shallow', () => ({ useShallow: (fn) => fn }));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: ({ children }) => children,
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@react-navigation/native', () => ({
  useFocusEffect: (cb) => { const React = require('react'); React.useEffect(() => cb(), [cb]); },
}));
jest.mock('../../components/Sparkline', () => () => null);
jest.mock('../../components/VolyumeChart', () => () => null);
jest.mock('../../components/PeekMenu', () => {
  const React = require('react');
  return React.forwardRef((_props, ref) => {
    React.useImperativeHandle(ref, () => ({ open: () => {}, close: () => {} }));
    return null;
  });
});
jest.mock('../../lib/haptics', () => ({ selection: jest.fn(), commit: jest.fn() }));
jest.mock('../../lib/errorLog', () => ({ logError: jest.fn() }));
let capturedListProps = null;
jest.mock('@shopify/flash-list', () => ({
  FlashList: (props) => { capturedListProps = props; return null; },
}));
jest.mock('../../lib/database', () => ({
  getCompletedWorkoutSets: jest.fn(),
  getAllExercises: jest.fn(),
  getExerciseLookup: jest.fn(),
  getLatestBodyWeight: jest.fn(),
}));

import useAppStore from '../../store/useAppStore';
import {
  getCompletedWorkoutSets, getAllExercises, getExerciseLookup, getLatestBodyWeight,
} from '../../lib/database';
import { buildExerciseLookup } from '../../lib/exercise/lookup';
import LiftProgressScreen from '../LiftProgressScreen';

const store = { user: { id: 'user-1' }, units: 'kg' };
const nav = { navigate: jest.fn() };

function set({ exerciseId, workoutId, weight, reps, at, setType = 'straight', exerciseName = null }) {
  return {
    exerciseId, workoutId, weight, actualReps: reps, createdAt: at, setType, exerciseName,
  };
}

async function flush() {
  await act(async () => { await Promise.resolve(); await Promise.resolve(); await Promise.resolve(); });
}

function renderedText(element) {
  let tree;
  act(() => { tree = create(element); });
  const out = [];
  const walk = (node) => {
    if (node == null) return;
    if (typeof node === 'string' || typeof node === 'number') { out.push(String(node)); return; }
    if (Array.isArray(node)) { node.forEach(walk); return; }
    if (node.children) walk(node.children);
  };
  walk(tree.toJSON());
  return out.join('');
}

async function mountWith(sets) {
  getCompletedWorkoutSets.mockResolvedValue(sets);
  await act(async () => { create(<LiftProgressScreen navigation={nav} />); });
  await flush();
}


const DAY = 24 * 60 * 60 * 1000;
const NOW_MS = Date.now();
const ex = (id, name) => ({ id, name, primaryMuscle: 'chest', exerciseType: 'weight_reps', loadSemantics: 'total' });
const LIBRARY = [ex('bench', 'Barbell Bench Press'), ex('squat', 'Barbell Squat'), ex('curl', 'EZ-bar Curl')];

function sessions() {
  const at = (d) => NOW_MS - d * DAY;
  return [
    set({ exerciseId: 'bench', workoutId: 'w1', weight: 100, reps: 5, at: at(20) }),
    set({ exerciseId: 'bench', workoutId: 'w2', weight: 110, reps: 5, at: at(2) }),
    set({ exerciseId: 'squat', workoutId: 'w1', weight: 140, reps: 5, at: at(25) }),
    set({ exerciseId: 'squat', workoutId: 'w3', weight: 150, reps: 5, at: at(1) }),
    set({ exerciseId: 'curl', workoutId: 'w1', weight: 30, reps: 10, at: at(22) }),
    set({ exerciseId: 'curl', workoutId: 'w4', weight: 30, reps: 10, at: at(3) }),
  ];
}

beforeEach(() => {
  mockRedesign = true;
  jest.clearAllMocks();
  capturedListProps = null;
  useAppStore.mockImplementation((selector) => (typeof selector === 'function' ? selector(store) : store));
  getAllExercises.mockResolvedValue(LIBRARY);
  getExerciseLookup.mockResolvedValue(buildExerciseLookup(LIBRARY));
  getLatestBodyWeight.mockResolvedValue(null);
});

describe('Lifts "Getting stronger" (review items 48 and 55)', () => {
  test('the headline count equals the rows listed, and a steady lift is not listed', async () => {
    await mountWith(sessions());
    let header;
    act(() => { header = create(capturedListProps.ListHeaderComponent); });
    const block = header.root.findAll((n) => n.props && n.props.testID === 'getting-stronger')[0];
    expect(block).toBeTruthy();
    const text = renderedText(block.props.children);
    expect(text).toContain('Getting stronger');
    expect(text).toContain('2 of 3');
    const rows = block.findAll((n) => typeof n.type === 'string' && typeof n.props?.accessibilityLabel === 'string'
      && /^(Barbell Bench Press|Barbell Squat|EZ-bar Curl)\./.test(n.props.accessibilityLabel) && typeof n.props.onPress === 'function');
    expect(rows).toHaveLength(2);
    expect(rows.map((r) => r.props.accessibilityLabel).join(' ')).not.toContain('EZ-bar Curl');
  });

  test('a row opens that exercise', async () => {
    await mountWith(sessions());
    let header;
    act(() => { header = create(capturedListProps.ListHeaderComponent); });
    const row = header.root.findAll((n) => typeof n.props?.accessibilityLabel === 'string'
      && /^Barbell Squat\./.test(n.props.accessibilityLabel) && typeof n.props.onPress === 'function')[0];
    act(() => { row.props.onPress(); });
    expect(nav.navigate).toHaveBeenCalledWith('ExerciseDetail', { exerciseId: 'squat', tab: 'history' });
  });

  test('with the redesign off the block is absent (the screen is unchanged)', async () => {
    mockRedesign = false;
    await mountWith(sessions());
    let header;
    act(() => { header = create(capturedListProps.ListHeaderComponent); });
    expect(header.root.findAll((n) => n.props && n.props.testID === 'getting-stronger')).toHaveLength(0);
  });
});
