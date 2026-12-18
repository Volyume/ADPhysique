/**
 * Kit pass 2, finding 7: the Training blocks screen links to the existing screens that start, change and end a block.
 */
import { create, act } from 'react-test-renderer';

jest.mock('../../store/useAppStore', () => ({ __esModule: true, default: jest.fn() }));
jest.mock('zustand/react/shallow', () => ({ useShallow: (fn) => fn }));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: ({ children }) => children,
}));
jest.mock('@react-navigation/native', () => ({
  useFocusEffect: (cb) => { const React = require('react'); React.useEffect(() => cb(), [cb]); },
}));
// SvgBarSparkline pulls in react-native-svg (native-only); stub it like
// LiftProgressScreen.test.js stubs Sparkline.
jest.mock('../../components/SvgBarSparkline', () => () => null);
jest.mock('../../lib/haptics', () => ({ selection: jest.fn() }));
jest.mock('../../components/InfoTooltip', () => () => null);
jest.mock('../../components/Button', () => {
  const { Text, TouchableOpacity } = require('react-native');
  return ({ title, onPress, accessibilityLabel }) => (
    <TouchableOpacity accessibilityLabel={accessibilityLabel || title} onPress={onPress}>
      <Text>{title}</Text>
    </TouchableOpacity>
  );
});
jest.mock('../../lib/errorLog', () => ({ logError: jest.fn(), logWarn: jest.fn() }));

let capturedListProps = null;
jest.mock('@shopify/flash-list', () => ({
  FlashList: (props) => { capturedListProps = props; return null; },
}));

jest.mock('../../lib/database', () => ({
  getAllMesocycles: jest.fn(),
  getAllWorkouts: jest.fn(),
  getCompletedWorkoutSets: jest.fn(),
  getActivePlan: jest.fn(),
  getRoutinesForPlan: jest.fn(),
  // D107-2 load semantics: the tonnage bars now read the exercise library
  // for the per-exercise weight-meaning map. Empty list = every set reads
  // 'total', the pre-semantics behaviour these suites were written against.
  getAllExercises: jest.fn().mockResolvedValue([]),
  // D218 bridge: the reporting read (unfiltered lookup) is built from this
  // suite's own getAllExercises fixture, so each test's fixture stays the contract.
  getExerciseLookup: jest.fn(async () => {
    const db = jest.requireMock('../../lib/database');
    const { buildExerciseLookup } = jest.requireActual('../../lib/exercise/lookup');
    return buildExerciseLookup(await db.getAllExercises());
  }),
}));

import useAppStore from '../../store/useAppStore';
import {
  getAllMesocycles, getAllWorkouts, getCompletedWorkoutSets, getActivePlan, getRoutinesForPlan,
} from '../../lib/database';
import MesocycleBuilderScreen from '../MesocycleBuilderScreen';


const store = { user: { id: 'user-1' } };
const nav = { navigate: jest.fn(), goBack: jest.fn() };

async function flush() {
  await act(async () => { await Promise.resolve(); await Promise.resolve(); await Promise.resolve(); });
}

beforeEach(() => {
  jest.clearAllMocks();
  capturedListProps = null;
  useAppStore.mockImplementation((selector) => (typeof selector === 'function' ? selector(store) : store));
  getAllWorkouts.mockResolvedValue([]);
  getCompletedWorkoutSets.mockResolvedValue([]);
  getAllMesocycles.mockResolvedValue([]);
  getRoutinesForPlan.mockResolvedValue([]);
});

const links = (tree) => (tree.toJSON() === null ? [] : tree.root.findAll((n) => typeof n.props?.onPress === 'function' && typeof n.props?.accessibilityLabel === 'string' && /Adjust training plan|Plans/.test(n.props.accessibilityLabel)));

async function header() {
  await act(async () => { create(<MesocycleBuilderScreen navigation={nav} />); });
  await flush();
  const Header = capturedListProps.ListHeaderComponent;
  let tree;
  act(() => { tree = create(<>{Header}</>); });
  return tree;
}

describe('kit pass 2, finding 7: Training blocks links to the screens that already start, change and end a block', () => {
  test('with an active programme it links to Adjust training plan and Plans, and each press goes there', async () => {
    getActivePlan.mockResolvedValue({ id: 'p1', name: 'Push Pull Legs' });
    const tree = await header();
    const labels = links(tree).map((n) => n.props.accessibilityLabel);
    expect(labels).toContain('Adjust training plan');
    expect(labels).toContain('Plans');
    links(tree).find((n) => n.props.accessibilityLabel === 'Adjust training plan').props.onPress();
    expect(nav.navigate).toHaveBeenCalledWith('PlanUpdate');
    links(tree).find((n) => n.props.accessibilityLabel === 'Plans').props.onPress();
    expect(nav.navigate).toHaveBeenCalledWith('Plans');
  });

  test('with no programme and no block there is nothing to adjust, so no links', async () => {
    getActivePlan.mockResolvedValue(null);
    const tree = await header();
    expect(links(tree)).toHaveLength(0);
  });
});
