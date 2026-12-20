/**
 * RELEASE AUDIT F-006: "Blank workout" in the Today workout-options sheet goes to BuildWorkout, whose two start paths
 * (Start training, and Skip to a blank workout) call createWorkout + startWorkout with no live-workout check, unlike
 * "Start a blank workout" on Today and Train (sessionStart.commitBlankStart behind refuseStartWhileLive, LOC-1025).
 *
 * Proof, in three parts:
 *  1. startWorkout REPLACES the live workout in the store: the first workout (and its logged exercises) is no longer
 *     the active one, its row stays unfinished in the database and is orphaned.
 *  2. The sheet's "Blank workout" must refuse while a workout is live and offer "Return to workout".
 *  3. BuildWorkout's own start paths (reachable from six other doors) must refuse as well.
 */
jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
  selectionAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
}));
const mockLive = { activeWorkout: null };
jest.mock('../../store/useAppStore', () => {
  const fn = (selector) => selector({ accessibility: { reduceMotion: true }, activeWorkout: mockLive.activeWorkout });
  return { __esModule: true, default: fn };
});
const mockAlert = jest.fn();
jest.mock('../../components/AppAlert', () => ({ appAlert: (...a) => mockAlert(...a) }));
const mockOpenLive = jest.fn();
jest.mock('../../navigation/navigateCrossTab', () => ({
  openLiveWorkout: (...a) => mockOpenLive(...a),
  navigateCrossTab: jest.fn(),
  navigateInStackOrCrossTab: jest.fn(),
}));

import fs from 'fs';
import path from 'path';
import { create, act } from 'react-test-renderer';
import HomeChangeWorkoutSheet from '../../components/HomeChangeWorkoutSheet';

const read = (rel) => fs.readFileSync(path.join(__dirname, '..', '..', rel), 'utf8');

function renderSheet() {
  const navigation = { navigate: jest.fn() };
  const onClose = jest.fn();
  let tree;
  act(() => {
    tree = create(
      <HomeChangeWorkoutSheet
        visible onClose={onClose} activePlan={{ name: 'P' }} displayWorkout={{ routine: { id: 'r1', name: 'Push' } }}
        planAllWorkouts={[{ id: 'r1', name: 'Push' }]} nextWorkout={{ idx: 0 }} exerciseCounts={{ r1: 5 }}
        selectedWorkoutOverride={null} onSelectOverride={jest.fn()} navigation={navigation}
      />,
    );
  });
  return { tree, navigation, onClose };
}
function press(tree, label) {
  const node = tree.root.findAll((n) => n.props.accessibilityLabel === label && typeof n.props.onPress === 'function')[0];
  expect(node).toBeTruthy();
  act(() => node.props.onPress());
}

describe('F-006 a second workout started through the builder', () => {
  test('1. startWorkout replaces the live workout in the store (the first one is orphaned)', () => {
    const store = fs.readFileSync(path.join(__dirname, '..', '..', 'store', 'useAppStore.js'), 'utf8');
    const m = store.match(/startWorkout: \(workout, initialExercises = \[\]\) => \{[\s\S]*?set\(\{[\s\S]*?\}\);/);
    expect(m).not.toBeNull();
    // It assigns activeWorkout and workoutExercises unconditionally: there is no "already live" branch.
    expect(m[0]).toMatch(/activeWorkout: workout,/);
    expect(m[0]).toMatch(/workoutExercises: withSetsArrays\(initialExercises\)/);
    expect(m[0]).not.toMatch(/get\(\)\.activeWorkout/);
  });

  test('2. with a workout running, "Blank workout" refuses and offers "Return to workout"; it does not open the builder', () => {
    mockLive.activeWorkout = { id: 'live-1' };
    mockAlert.mockClear();
    const { tree, navigation, onClose } = renderSheet();
    press(tree, 'Build a workout');
    expect(navigation.navigate).not.toHaveBeenCalledWith('BuildWorkout');
    expect(onClose).toHaveBeenCalled();
    expect(mockAlert).toHaveBeenCalledTimes(1);
    const [title, , buttons] = mockAlert.mock.calls[0];
    // Re-pinned 2026-12-20: usability round one (B1e): the message names the open workout and "Return to workout" leads.
    expect(title).toBe('Your workout is still open');
    expect(buttons.map((b) => b.text)).toEqual(['Return to workout', 'Not now']);
    buttons[0].onPress();
    expect(mockOpenLive).toHaveBeenCalled();
  });

  test('2b. with nothing running, "Blank workout" still opens the builder', () => {
    mockLive.activeWorkout = null;
    mockAlert.mockClear();
    const { tree, navigation } = renderSheet();
    press(tree, 'Build a workout');
    expect(navigation.navigate).toHaveBeenCalledWith('BuildWorkout');
    expect(mockAlert).not.toHaveBeenCalled();
  });

  test('3. BuildWorkout\'s own start paths refuse while a workout is live, before any workout row is created', () => {
    const src = read('screens/BuildWorkoutScreen.js');
    for (const fn of ['handleStartTraining', 'handleSkip']) {
      const body = src.slice(src.indexOf(`async function ${fn}`), src.indexOf('createWorkout(user.id)', src.indexOf(`async function ${fn}`)));
      expect(body).toMatch(/if \(refuseIfWorkoutLive\(\)\) return;/);
    }
    expect(src).toMatch(/function refuseIfWorkoutLive\(\) \{\n\s+return refuseStartWhileLive\(/);
  });
});
