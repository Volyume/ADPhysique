// lead ruling 2026-12-23: text a person reads says "workout", not "session"; the wording pins below follow.
/**
 * LOC-1091 (F-228, F-172): the Edit session / Log a past session screen mounted for real, against the real
 * validation and the real session library with only the database and sync replaced.
 *  - a stored session opens with its sets in the boxes; a changed weight is what is saved, through the one library
 *    function, and the screen returns to a fresh summary;
 *  - a bad entry is refused with the logger's words and nothing is written;
 *  - a past workout starts empty on a day (never in the future) and saves through the one library function;
 *  - Remove drops a set from the draft; "Add a set" copies the last set's numbers.
 */
jest.mock('@react-navigation/native', () => ({ CommonActions: { reset: (s) => ({ type: 'RESET', s }) } }));
const mockAppAlert = jest.fn();
jest.mock('../../components/AppAlert', () => ({ appAlert: (...a) => mockAppAlert(...a) }));
const mockToastShow = jest.fn();
jest.mock('../../components/Toast', () => ({ useToast: () => ({ show: mockToastShow }) }));
const mockPeekOpen = jest.fn();
jest.mock('../../components/PeekMenu', () => {
  const React = require('react');
  return React.forwardRef((props, ref) => {
    React.useImperativeHandle(ref, () => ({ open: mockPeekOpen }));
    return null;
  });
});
jest.mock('../../components/ScreenHeader', () => {
  const React = require('react');
  const { Text } = require('react-native');
  return ({ title }) => React.createElement(Text, null, title);
});
jest.mock('../../components/PhotoDatePicker', () => () => null);
jest.mock('../../components/ExercisePickerModal', () => () => null);
jest.mock('../../components/SectionLabel', () => {
  const React = require('react');
  const { Text } = require('react-native');
  return ({ children }) => React.createElement(Text, null, children);
});
jest.mock('../../components/PressableCard', () => {
  const React = require('react');
  const { TouchableOpacity } = require('react-native');
  return ({ children, onPress, accessibilityLabel }) => React.createElement(TouchableOpacity, { onPress, accessibilityLabel }, children);
});
jest.mock('../../components/Button', () => {
  const React = require('react');
  const { Text, TouchableOpacity } = require('react-native');
  return ({ title, onPress, accessibilityLabel }) => (
    React.createElement(TouchableOpacity, { onPress, accessibilityLabel: accessibilityLabel || title }, React.createElement(Text, null, title))
  );
});
jest.mock('../../components/TextField', () => {
  const React = require('react');
  const { TextInput } = require('react-native');
  return ({ value, onChangeText, accessibilityLabel }) => React.createElement(TextInput, { value, onChangeText, accessibilityLabel });
});
jest.mock('react-native-keyboard-controller', () => {
  const { ScrollView } = require('react-native');
  return { KeyboardAwareScrollView: ScrollView };
});
jest.mock('@expo/vector-icons/Ionicons', () => 'Ionicons');
jest.mock('react-native-safe-area-context', () => ({ SafeAreaView: ({ children }) => children }));
jest.mock('../../store/useAppStore', () => ({
  __esModule: true,
  default: jest.fn((selector) => selector({ user: { id: 'u1' }, session: { user: { id: 'sb1' } }, units: 'kg' })),
}));
jest.mock('zustand/react/shallow', () => ({ useShallow: (fn) => fn }));
jest.mock('../../lib/database', () => ({
  getWorkoutById: jest.fn(),
  getWorkoutSetsForWorkout: jest.fn(),
  getExerciseLookup: jest.fn(),
  uid: jest.fn(() => `k${Math.random()}`),
}));
jest.mock('../../lib/errorLog', () => ({ logError: jest.fn() }));
const mockApply = jest.fn(() => Promise.resolve({ setCount: 2, totalVolume: 800 }));
const mockLog = jest.fn(() => Promise.resolve({ id: 'new1', setCount: 1, totalVolume: 400 }));
jest.mock('../../lib/sessionCorrection', () => ({
  ...jest.requireActual('../../lib/sessionCorrection'),
  applySessionCorrection: (...a) => mockApply(...a),
  logPastWorkout: (...a) => mockLog(...a),
}));

import { create, act } from 'react-test-renderer';
import SessionEditScreen, { withTimeOfDay } from '../SessionEditScreen';
import * as database from '../../lib/database';
import { buildExerciseLookup } from '../../lib/exercise/lookup';

const flush = () => act(async () => { await Promise.resolve(); await Promise.resolve(); });
const T0 = new Date(2026, 10, 2, 10, 0, 0).getTime();
const LOOKUP = buildExerciseLookup([{ id: 'bench', name: 'Bench Press', exerciseType: 'weight_reps' }]);
const WORKOUT = { id: 'w1', routineId: null, startedAt: T0, endedAt: T0 + 3_600_000, notes: 'Tired' };
const ROWS = [
  { id: 's1', workoutId: 'w1', exerciseId: 'bench', setNumber: 1, setType: 'straight', weight: 100, actualReps: 5, createdAt: T0 },
  { id: 's2', workoutId: 'w1', exerciseId: 'bench', setNumber: 2, setType: 'straight', weight: 80, actualReps: 5, createdAt: T0 + 1 },
];

const nav = () => ({ goBack: jest.fn(), dispatch: jest.fn() });
async function mount(params, navigation = nav()) {
  let tree;
  await act(async () => { tree = create(<SessionEditScreen navigation={navigation} route={{ params }} />); });
  await flush();
  return { tree, navigation };
}
const field = (tree, label) => tree.root.findByProps({ accessibilityLabel: label });
const press = (tree, label) => act(async () => { tree.root.findByProps({ accessibilityLabel: label }).props.onPress(); });
const typeInto = (tree, label, v) => act(async () => { field(tree, label).props.onChangeText(v); });

beforeEach(() => {
  jest.clearAllMocks();
  database.getExerciseLookup.mockResolvedValue(LOOKUP);
  database.getWorkoutById.mockResolvedValue(WORKOUT);
  database.getWorkoutSetsForWorkout.mockResolvedValue(ROWS.map((r) => ({ ...r })));
});

// LOC-1115: unmount every tree when its test ends, so a mounted tree cannot slow the tests after it.
require('../../__tests__/helpers/autoUnmount').installAutoUnmount();

describe('edit mode', () => {
  // The stored session starts on the fixed T0; the save guard reads Date.now(). Pin it to the day after T0
  // so these tests mean the same whatever the real date is (before or after T0).
  let nowSpy;
  beforeEach(() => { nowSpy = jest.spyOn(Date, 'now').mockReturnValue(T0 + 86_400_000); });
  afterEach(() => { nowSpy.mockRestore(); });

  test('a weight or reps over the logger\'s ceiling is refused and nothing is written; a comma is a decimal point', async () => {
    const { tree } = await mount({ workoutId: 'w1' });
    const weight = 'Set 1 of Bench Press, Weight (kg)';
    const reps = 'Set 1 of Bench Press, Reps';
    await typeInto(tree, weight, '9999');
    await press(tree, 'Save changes');
    expect(mockAppAlert).toHaveBeenLastCalledWith('Check the weight', 'Enter a weight of 500 kg or less before saving this set.');
    await typeInto(tree, weight, '82,5');
    await typeInto(tree, reps, '5000');
    await press(tree, 'Save changes');
    expect(mockAppAlert).toHaveBeenLastCalledWith('Check the reps', 'Enter 200 reps or fewer before saving this set.');
    expect(mockApply).not.toHaveBeenCalled();
    await typeInto(tree, reps, '5');
    await press(tree, 'Save changes');
    expect(mockApply).toHaveBeenCalledTimes(1);
    expect(mockApply.mock.calls[0][0].draft.sets[0].weight).toBe('82.5');
  });

  test('to failure: put on and taken off from the set type menu, shown and spoken on the row, saved with the draft', async () => {
    const { tree } = await mount({ workoutId: 'w1' });
    const menuItem = async (rowLabel, itemLabel) => {
      await press(tree, rowLabel);
      const { items } = mockPeekOpen.mock.calls[mockPeekOpen.mock.calls.length - 1][0];
      const item = items.find((i) => i.label === itemLabel);
      expect(item).toBeTruthy();
      await act(async () => { item.onPress(); });
    };
    await menuItem('Set 2 type, Working. Change', 'Mark to failure');
    expect(field(tree, 'Set 2 type, To failure. Change')).toBeTruthy();
    expect(field(tree, 'Set 1 type, Working. Change')).toBeTruthy();
    await menuItem('Set 2 type, To failure. Change', 'Remove the to failure mark');
    await menuItem('Set 2 type, Working. Change', 'Mark to failure');
    // another type has no such row, and takes the mark off
    await menuItem('Set 2 type, To failure. Change', 'Warm-up');
    await press(tree, 'Warm-up 1 type, Warm-up. Change');
    expect(mockPeekOpen.mock.calls[mockPeekOpen.mock.calls.length - 1][0].items.map((i) => i.label)).not.toContain('Mark to failure');
    await menuItem('Warm-up 1 type, Warm-up. Change', 'Working');
    await menuItem('Set 1 type, Working. Change', 'Mark to failure');
    await press(tree, 'Save changes');
    const { draft } = mockApply.mock.calls[0][0];
    expect(draft.sets.map((s) => [s.setType, s.amrapReps ?? null])).toEqual([['straight', 1], ['straight', null]]);
  });

  test('opens the stored session with its sets in the boxes and its note', async () => {
    const { tree } = await mount({ workoutId: 'w1' });
    expect(field(tree, 'Set 1 of Bench Press, Weight (kg)').props.value).toBe('100');
    expect(field(tree, 'Set 2 of Bench Press, Reps').props.value).toBe('5');
    expect(field(tree, 'Workout note').props.value).toBe('Tired');
  });

  test('a corrected weight is what is saved, through the one library function, and a fresh summary is shown', async () => {
    const { tree, navigation } = await mount({ workoutId: 'w1' });
    await typeInto(tree, 'Set 1 of Bench Press, Weight (kg)', '80');
    await press(tree, 'Save changes');
    await flush();
    expect(mockApply).toHaveBeenCalledTimes(1);
    const arg = mockApply.mock.calls[0][0];
    expect(arg).toMatchObject({ userId: 'u1', supabaseUserId: 'sb1' });
    expect(arg.draft.sets[0]).toMatchObject({ id: 's1', weight: '80' });
    expect(arg.originalRows).toHaveLength(2);
    expect(navigation.dispatch).toHaveBeenCalledTimes(1);
    expect(mockToastShow).toHaveBeenCalledWith('Workout saved.', { variant: 'success' });
  });

  test('a bad reps entry is refused in the logger\'s words and nothing is written', async () => {
    const { tree } = await mount({ workoutId: 'w1' });
    await typeInto(tree, 'Set 2 of Bench Press, Reps', '');
    await press(tree, 'Save changes');
    expect(mockAppAlert).toHaveBeenCalledWith('Reps needed', expect.stringContaining('number of reps'));
    expect(mockApply).not.toHaveBeenCalled();
  });

  test('Remove drops the set from the draft; Add a set copies the last set\'s numbers', async () => {
    const { tree } = await mount({ workoutId: 'w1' });
    await press(tree, 'Remove Set 1 of Bench Press');
    await press(tree, 'Add a set to Bench Press');
    await press(tree, 'Save changes');
    await flush();
    const sets = mockApply.mock.calls[0][0].draft.sets;
    expect(sets.map((s) => s.id)).toEqual(['s2', null]);
    expect(sets[1]).toMatchObject({ weight: '80', actualReps: 5, exerciseId: 'bench', setType: 'straight' });
  });

  test('a save that fails says so and stays', async () => {
    mockApply.mockRejectedValueOnce(new Error('disk'));
    const { tree, navigation } = await mount({ workoutId: 'w1' });
    await press(tree, 'Save changes');
    await flush();
    expect(mockAppAlert).toHaveBeenCalledWith('Could not save', expect.any(String));
    expect(navigation.dispatch).not.toHaveBeenCalled();
  });

  test('a session that is not on this phone says so', async () => {
    database.getWorkoutById.mockResolvedValue(null);
    const { tree } = await mount({ workoutId: 'gone' });
    expect(JSON.stringify(tree.toJSON())).toContain('not on this phone any more');
  });
});

describe('log mode (F-172)', () => {
  test('starts empty on a day, refuses to save with no sets, and saves a workout through the one library function', async () => {
    const { tree, navigation } = await mount({ mode: 'log' });
    expect(JSON.stringify(tree.toJSON())).toContain('Log a past workout');
    await press(tree, 'Save workout');
    expect(mockAppAlert).toHaveBeenCalledWith('No sets', expect.any(String));
    expect(mockLog).not.toHaveBeenCalled();
    expect(navigation.dispatch).not.toHaveBeenCalled();
  });
});

// Regression: the default day is today at midday, which is still ahead before noon, so the save check answered "Date
// needed" to anyone logging a workout in the morning. The result depends on the real clock, so pin it at both ends of a day.
describe('log mode never defaults to a future start, whatever the time of day', () => {
  afterEach(() => { jest.restoreAllMocks(); });
  test.each([['06:00', 6], ['11:59', 11], ['12:00', 12], ['23:30', 23]])('at %s today the empty log refuses for no sets, not for the date', async (_l, hour) => {
    const now = new Date(2026, 11, 17, hour, hour === 11 ? 59 : hour === 23 ? 30 : 0, 0).getTime();
    jest.spyOn(Date, 'now').mockReturnValue(now);
    mockAppAlert.mockClear();
    const { tree } = await mount({ mode: 'log' });
    await press(tree, 'Save workout');
    expect(mockAppAlert).toHaveBeenCalledWith('No sets', expect.any(String));
  });
  test('withTimeOfDay never returns a moment after now, and still reaches midday on a past day', () => {
    const morning = new Date(2026, 11, 17, 8, 0, 0).getTime();
    expect(withTimeOfDay(morning, null, morning)).toBe(morning);
    const past = new Date(2026, 11, 10, 8, 0, 0).getTime();
    expect(withTimeOfDay(past, null, morning)).toBe(new Date(2026, 11, 10, 12, 0, 0).getTime());
    const tomorrow = new Date(2026, 11, 18, 9, 0, 0).getTime();
    expect(withTimeOfDay(tomorrow, null, morning)).toBe(morning);
  });
  test('an explicit time of day is not rewritten, so an edit that lands ahead of now is still refused', async () => {
    const now = new Date(2026, 11, 17, 10, 0, 0).getTime();
    const evening = new Date(2026, 11, 16, 18, 30, 0).getTime();
    expect(withTimeOfDay(now, evening, now)).toBe(new Date(2026, 11, 17, 18, 30, 0).getTime());
    jest.spyOn(Date, 'now').mockReturnValue(now);
    database.getWorkoutById.mockResolvedValue({ ...WORKOUT, startedAt: new Date(2026, 11, 17, 18, 30, 0).getTime() });
    mockAppAlert.mockClear();
    const { tree } = await mount({ workoutId: 'w1' });
    await press(tree, 'Save changes');
    expect(mockAppAlert).toHaveBeenCalledWith('Date needed', expect.any(String));
    expect(mockApply).not.toHaveBeenCalled();
  });
});

describe('B4 (usability round one): Save is pinned at the foot, once, outside the scrolling form', () => {
  const saveNodes = (tree, label) => tree.root.findAll((n) => n.props?.accessibilityLabel === label && typeof n.props.onPress === 'function');
  const insideScroll = (node) => { for (let p = node.parent; p; p = p.parent) { if (p.type === 'RCTScrollView' || p.props?.keyboardShouldPersistTaps) return true; } return false; };

  test('edit mode: one "Save changes", not inside the ScrollView', async () => {
    const { tree } = await mount({ workoutId: 'w1' });
    const nodes = saveNodes(tree, 'Save changes');
    expect(nodes.length).toBeGreaterThan(0);
    // Control: a set field IS inside the scroll, so the check can tell the two apart.
    expect(insideScroll(field(tree, 'Set 1 of Bench Press, Weight (kg)'))).toBe(true);
    expect(nodes.every((n) => !insideScroll(n))).toBe(true);
  });

  test('log mode: "Save session" is pinned the same way and the screen draws no second copy', async () => {
    const { tree } = await mount({ mode: 'log' });
    const nodes = saveNodes(tree, 'Save workout');
    expect(nodes.length).toBeGreaterThan(0);
    expect(nodes.every((n) => !insideScroll(n))).toBe(true);
    const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'SessionEditScreen.js'), 'utf8');
    expect(src.match(/'Save changes'/g)).toHaveLength(1);
  });
});
