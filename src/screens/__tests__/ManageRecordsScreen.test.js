/**
 * ManageRecordsScreen.test.js - LOC-970 (LOC-960 piece 2, plan D11).
 *
 * The records management view, on the REAL screen with the database reads mocked
 * as an in-memory profile. Pins, for one exercise and for every exercise:
 *  - Reset asks first (a confirm that says history is kept and the reset can be
 *    undone); cancelling changes nothing; confirming writes the marker (this
 *    exercise's own, or the all-exercises one) and nothing else;
 *  - View earlier records is a read-only look: it writes nothing; for one
 *    exercise it returns to that exercise's Records tab with `viewBefore`; for
 *    every exercise it lists the exercises that have logged sets;
 *  - Undo clears only its own kind of marker: undoing the all-exercises reset
 *    keeps a later single-exercise marker, and the reverse; it is disabled when
 *    there is nothing to undo;
 *  - the baseline line states the effective floor (the later of the two markers);
 *  - no logged set is touched: the screen can only reach the two reset
 *    functions (a write to anything else would be an undefined mock here).
 */
import { create, act } from 'react-test-renderer';

jest.mock('@react-navigation/native', () => {
  const React = require('react');
  return {
    useNavigation: () => mockNav,
    useRoute: () => mockRoute,
    useFocusEffect: (cb) => { React.useEffect(() => cb(), [cb]); },
  };
});
jest.mock('../../components/SettingsPrimitives', () => ({
  SettingsPage: ({ children }) => require('react').createElement(require('react').Fragment, null, children),
}));
jest.mock('../../components/AppAlert', () => ({ appAlert: jest.fn() }));
jest.mock('@expo/vector-icons/Ionicons', () => 'Ionicons');
jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
  selectionAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
}));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: ({ children }) => children,
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('../../store/useAppStore', () => ({
  __esModule: true,
  default: jest.fn((selector) => selector({ user: { id: 'u1' } })),
}));
jest.mock('zustand/react/shallow', () => ({ useShallow: (fn) => fn }));
jest.mock('../../lib/errorLog', () => ({ logError: jest.fn(), logWarn: jest.fn() }));
jest.mock('../../lib/database', () => ({
  getRecordsResets: jest.fn(),
  saveRecordsResets: jest.fn(),
  exerciseIdsFor: (id) => [id],
  getLoggedExerciseIds: jest.fn(),
  getExerciseLookup: jest.fn(),
}));

import ManageRecordsScreen from '../ManageRecordsScreen';
import { appAlert } from '../../components/AppAlert';
import {
  getRecordsResets, saveRecordsResets, getLoggedExerciseIds, getExerciseLookup,
} from '../../lib/database';
import { normaliseRecordsResets } from '../../lib/recordsResets';

let mockRoute;
let mockNav;
let stored;

const press = (tree, id) => tree.root.findAll((n) => typeof n.type === 'string' && n.props.testID === id && typeof n.props.onPress === 'function')[0];
const textOf = (node) => {
  if (node == null) return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(textOf).join('');
  return textOf(node.children);
};
async function flush() { await act(async () => { for (let i = 0; i < 8; i++) await Promise.resolve(); }); }
async function mount(params) {
  mockRoute = { params };
  let tree;
  await act(async () => { tree = create(<ManageRecordsScreen />); });
  await flush();
  return tree;
}
function confirmReset() {
  const call = appAlert.mock.calls[appAlert.mock.calls.length - 1];
  return { title: call[0], message: call[1], buttons: call[2] };
}

const T = Date.UTC(2026, 10, 1);
beforeEach(() => {
  jest.clearAllMocks();
  mockNav = { navigate: jest.fn(), goBack: jest.fn() };
  stored = normaliseRecordsResets(null);
  getRecordsResets.mockImplementation(async () => stored);
  saveRecordsResets.mockImplementation(async (next) => { stored = normaliseRecordsResets(next); return stored; });
});

describe('one exercise', () => {
  test('Reset asks first, says history is kept and reversible, and cancelling writes nothing', async () => {
    const tree = await mount({ exerciseId: 'ex1', exerciseName: 'Bench Press' });
    await act(async () => { press(tree, 'volyume-manage-reset').props.onPress(); });
    const { title, message, buttons } = confirmReset();
    expect(title).toBe('Reset records for this exercise?');
    expect(message).toMatch(/history, graphs and sets are kept/);
    expect(message).toMatch(/undo this at any time/);
    expect(buttons.map((b) => b.text)).toEqual(['Cancel', 'Reset records']);
    expect(saveRecordsResets).not.toHaveBeenCalled();
    expect(stored.byExercise).toEqual({});
  });

  test('confirming writes this exercise\'s marker only and the baseline line shows its date', async () => {
    const tree = await mount({ exerciseId: 'ex1', exerciseName: 'Bench Press' });
    await act(async () => { press(tree, 'volyume-manage-reset').props.onPress(); });
    await act(async () => { confirmReset().buttons[1].onPress(); });
    await flush();
    expect(saveRecordsResets).toHaveBeenCalledTimes(1);
    expect(Object.keys(stored.byExercise)).toEqual(['ex1']);
    expect(stored.all).toBeNull();
    expect(textOf(tree.toJSON())).toMatch(/Records for this exercise start from/);
  });

  test('Undo clears this exercise\'s marker and is disabled when there is none', async () => {
    stored = normaliseRecordsResets({ all: null, byExercise: { ex1: T, ex2: T } });
    const tree = await mount({ exerciseId: 'ex1' });
    expect(press(tree, 'volyume-manage-undo')).toBeDefined();
    await act(async () => { press(tree, 'volyume-manage-undo').props.onPress(); });
    await flush();
    expect(stored.byExercise).toEqual({ ex2: T });
    // RE-PINNED 2026-12-20 (design round 5, V5-019): nothing to act on means no button is drawn; the reason shows instead.
    expect(press(tree, 'volyume-manage-undo')).toBeUndefined();
  });

  test('View earlier records writes nothing and returns to this exercise\'s Records tab in "before the reset" view', async () => {
    stored = normaliseRecordsResets({ all: null, byExercise: { ex1: T } });
    const tree = await mount({ exerciseId: 'ex1', exerciseName: 'Bench Press' });
    await act(async () => { press(tree, 'volyume-manage-view-before').props.onPress(); });
    expect(saveRecordsResets).not.toHaveBeenCalled();
    expect(mockNav.navigate).toHaveBeenCalledWith({
      name: 'WorkoutExerciseDetail',
      params: { exerciseId: 'ex1', exerciseName: 'Bench Press', tab: 'records', viewBefore: true },
      merge: true,
    });
  });

  test('with no reset there is nothing earlier to view, so the button is disabled', async () => {
    const tree = await mount({ exerciseId: 'ex1' });
    // RE-PINNED 2026-12-20 (design round 5, V5-019): nothing to act on means no button is drawn; the reason shows instead.
    expect(press(tree, 'volyume-manage-view-before')).toBeUndefined();
  });

  test('under the all-exercises marker alone: the baseline says so, own Undo is disabled and the reason is shown', async () => {
    stored = normaliseRecordsResets({ all: T, byExercise: {} });
    const tree = await mount({ exerciseId: 'ex1' });
    // RE-PINNED 2026-12-20 (design round 5, V5-019): nothing to act on means no button is drawn; the reason shows instead.
    expect(press(tree, 'volyume-manage-undo')).toBeUndefined();
    expect(textOf(tree.toJSON())).toMatch(/comes from the reset for every exercise/);
    expect(press(tree, 'volyume-manage-view-before')).toBeDefined();
  });

  test('the effective floor is the later of the two markers', async () => {
    stored = normaliseRecordsResets({ all: T, byExercise: { ex1: T + 5 * 86400000 } });
    const tree = await mount({ exerciseId: 'ex1' });
    const day = new Date(T + 5 * 86400000).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
    expect(textOf(tree.toJSON())).toContain(day);
  });
});

describe('every exercise (from Settings)', () => {
  test('Reset all asks first and writes the all-exercises marker, leaving a single-exercise marker alone', async () => {
    stored = normaliseRecordsResets({ all: null, byExercise: { ex1: T } });
    const tree = await mount({});
    await act(async () => { press(tree, 'volyume-manage-reset').props.onPress(); });
    expect(confirmReset().title).toBe('Reset records for every exercise?');
    await act(async () => { confirmReset().buttons[1].onPress(); });
    await flush();
    expect(stored.all).toBeGreaterThan(0);
    expect(stored.byExercise).toEqual({ ex1: T });
  });

  test('Undo clears the all-exercises marker and keeps a single-exercise marker', async () => {
    stored = normaliseRecordsResets({ all: T, byExercise: { ex1: T + 1000 } });
    const tree = await mount({});
    await act(async () => { press(tree, 'volyume-manage-undo').props.onPress(); });
    await flush();
    expect(stored.all).toBeNull();
    expect(stored.byExercise).toEqual({ ex1: T + 1000 });
  });

  test('View earlier records lists the exercises with logged sets; each opens its Records tab before the reset', async () => {
    getLoggedExerciseIds.mockResolvedValue([{ exerciseId: 'ex1', setCount: 4, lastAt: 1 }, { exerciseId: 'ex2', setCount: 2, lastAt: 0 }]);
    getExerciseLookup.mockResolvedValue({ nameFor: (s) => ({ ex1: 'Bench Press', ex2: 'Row' }[s.exerciseId]) });
    const tree = await mount({});
    await act(async () => { press(tree, 'volyume-manage-view-before').props.onPress(); });
    await flush();
    expect(saveRecordsResets).not.toHaveBeenCalled();
    expect(textOf(tree.toJSON())).toContain('Bench Press');
    await act(async () => { press(tree, 'volyume-manage-exercise-ex2').props.onPress(); });
    expect(mockNav.navigate).toHaveBeenCalledWith('WorkoutExerciseDetail', { exerciseId: 'ex2', exerciseName: 'Row', tab: 'records', viewBefore: true });
  });
});

describe('a failed save', () => {
  test('is said calmly and leaves the shown state as it was', async () => {
    const tree = await mount({ exerciseId: 'ex1' });
    saveRecordsResets.mockRejectedValueOnce(new Error('disk'));
    await act(async () => { press(tree, 'volyume-manage-reset').props.onPress(); });
    await act(async () => { confirmReset().buttons[1].onPress(); });
    await flush();
    expect(confirmReset().title).toBe('That did not save');
    expect(stored.byExercise).toEqual({});
  });
});
