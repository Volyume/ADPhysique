/**
 * Screen mount harness: "C3: auto-advance countdown is visible and cancellable".
 *
 * One group of the former single src/__tests__/screen-mount.test.js, split
 * out (LOC-397, roadmap P0-2) so each group runs in its own Jest module
 * registry and in parallel, and a failure in one group cannot empty the
 * screens of the next. The shared mocks, store reset and mount helpers are
 * src/__tests__/screenMountHarness.js; its header says what this harness
 * catches and what it does not. The screens this group mounts are loaded
 * below at module scope, outside the per-test budget
 * (src/__tests__/mountGuards.js says why). The tests are moved verbatim.
 */
const {
  TestRenderer,
  useAppStore,
  mountScreen,
  unmountTree,
  preloadScreens,
} = require('./screenMountHarness');

preloadScreens(['ActiveWorkoutScreen']);

// ─── F-183 (owner, 11 Dec 2026): no auto-advance ─────────────────────────────
//
// Hitting the working-set target used to arm setTimeout(handleNextExercise,
// 1800) (C3 made it visible, this file used to pin that). The owner asked for
// it gone: the lifter presses Next exercise. This pins that logging the
// target-hitting set leaves the screen on the exercise however long it waits,
// that no countdown renders, that Add set still arms an extra set, and that
// the Next exercise press moves on at once.
describe('F-183: hitting the set target never moves the screen on by itself', () => {
  // Stage B (D220): the countdown line is decorative (no onPress), so it
  // needs a finder that does not require a pressable.
  function findAnyByTestID(tree, testID) {
    const out = [];
    function visit(node) {
      if (!node || typeof node === 'string' || typeof node === 'number') return;
      if (node.props?.testID === testID) out.push(node);
      const c = node.children;
      if (Array.isArray(c)) c.forEach(visit); else if (c && typeof c === 'object') visit(c);
    }
    const root = tree.toJSON();
    if (Array.isArray(root)) root.forEach(visit); else visit(root);
    return out;
  }
  function findByTestID(tree, testID) {
    const out = [];
    function visit(node) {
      if (!node || typeof node === 'string' || typeof node === 'number') return;
      if (node.props?.testID === testID && node.props?.onPress) out.push(node);
      const c = node.children;
      if (Array.isArray(c)) c.forEach(visit); else if (c && typeof c === 'object') visit(c);
    }
    const root = tree.toJSON();
    if (Array.isArray(root)) root.forEach(visit); else visit(root);
    return out;
  }
  function collectText(node, out = []) {
    if (node == null) return out;
    if (typeof node === 'string' || typeof node === 'number') { out.push(String(node)); return out; }
    if (Array.isArray(node)) { node.forEach(n => collectText(n, out)); return out; }
    if (node.children) collectText(node.children, out);
    return out;
  }

  // One exercise with ONE straight set already logged this session against a
  // 2-set target (workingLogged 1 of 2), so the next logged set crosses the
  // target. A second exercise gives the advance
  // somewhere to go (isLastExercise must be false for Next exercise to show). No prior
  // session exists in the test DB, so handleCompleteSet's history query
  // returns empty and the pre-fill falls through to routineExercise's
  // startingWeight / recommendedRepsMax, giving the tap a valid weight and
  // reps without typing anything.
  function baseState() {
    return {
      user: { id: 'u-advance', isLocal: false },
      session: { user: { id: 'u-advance' } },
      tier: 'pro',
      firstRunComplete: true,
      userProfile: { firstName: 'A', goal: 'lean_gain', units: 'metric' },
      activeWorkout: { id: 'w-advance', userId: 'u-advance', routineId: 'r-advance', startedAt: Date.now(), isCompleted: false },
      workoutStartTime: Date.now(),
      workoutExercises: [
        {
          exercise: { id: 'exA', name: 'Barbell Bench Press', equipment: 'Barbell', primaryMuscle: 'chest', exerciseType: 'weight_reps' },
          routineExercise: { id: 'reA', recommendedSets: 2, recommendedRepsMin: 8, recommendedRepsMax: 10, startingWeight: 60 },
          sets: [
            { id: 'sA1', exerciseId: 'exA', workoutId: 'w-advance', setNumber: 1, setType: 'straight', actualReps: 10, weight: 60, rir: 2, rpe: null },
          ],
        },
        {
          exercise: { id: 'exB', name: 'Barbell Row', equipment: 'Barbell', primaryMuscle: 'back', exerciseType: 'weight_reps' },
          routineExercise: { id: 'reB', recommendedSets: 2, recommendedRepsMin: 8, recommendedRepsMax: 10 },
          sets: [],
        },
      ],
      currentExerciseIndex: 0,
      restTimerActive: false,
      restTimerDuration: 0,
      restTimerRemaining: 0,
      accessibility: { reduceMotion: false },
    };
  }

  async function logTargetSet(tree) {
    const logButtons = findByTestID(tree, 'volyume-btn-complete-set');
    expect(logButtons.length).toBe(1);
    await TestRenderer.act(async () => {
      logButtons[0].props.onPress();
      for (let i = 0; i < 20; i++) await Promise.resolve();
    });
  }

  test('logging the target-hitting set stays on the exercise, however long it waits, with no countdown', async () => {
    useAppStore.setState(baseState());
    const Screen = require('../screens/ActiveWorkoutScreen').default;
    let tree = null;
    try {
      const { tree: t, errors } = await mountScreen(Screen);
      tree = t;
      expect(errors).toEqual([]);
      jest.useFakeTimers();
      try {
        await logTargetSet(tree);
        const text = collectText(tree.toJSON()).join('  ');
        expect(text).not.toMatch(/Next exercise in a moment/);
        expect(text).not.toMatch(/Stay here/);
        expect(findAnyByTestID(tree, 'volyume-countdown-line').length).toBe(0);
        expect(findByTestID(tree, 'volyume-btn-next-exercise').length).toBe(1);
        // Past the target the next row waits for Add set: no check to tap.
        expect(findByTestID(tree, 'volyume-btn-complete-set').length).toBe(0);
        await TestRenderer.act(async () => {
          jest.advanceTimersByTime(60000);
          await Promise.resolve();
        });
        expect(useAppStore.getState().currentExerciseIndex).toBe(0);
      } finally {
        jest.useRealTimers();
      }
    } finally {
      unmountTree(tree);
    }
  });

  test('Add set after the target arms set 3 on the same exercise', async () => {
    useAppStore.setState(baseState());
    const Screen = require('../screens/ActiveWorkoutScreen').default;
    let tree = null;
    try {
      const { tree: t } = await mountScreen(Screen);
      tree = t;
      jest.useFakeTimers();
      try {
        await logTargetSet(tree);
        const extraButtons = findByTestID(tree, 'volyume-btn-extra-set');
        expect(extraButtons.length).toBeGreaterThan(0);
        await TestRenderer.act(async () => { extraButtons[0].props.onPress(); });
        await TestRenderer.act(async () => {
          jest.advanceTimersByTime(5000);
          await Promise.resolve();
        });
        expect(useAppStore.getState().currentExerciseIndex).toBe(0);
        const check = findByTestID(tree, 'volyume-btn-complete-set').find((n) => n.props.accessibilityLabel);
        expect(check.props.accessibilityLabel).toBe('Log set 3');
      } finally {
        jest.useRealTimers();
      }
    } finally {
      unmountTree(tree);
    }
  });

  test('pressing Next exercise moves on at once, and only that press does', async () => {
    useAppStore.setState(baseState());
    const Screen = require('../screens/ActiveWorkoutScreen').default;
    let tree = null;
    try {
      const { tree: t } = await mountScreen(Screen);
      tree = t;
      jest.useFakeTimers();
      try {
        await logTargetSet(tree);
        const nextButton = findByTestID(tree, 'volyume-btn-next-exercise')[0];
        expect(nextButton).toBeTruthy();
        await TestRenderer.act(async () => {
          nextButton.props.onPress();
          for (let i = 0; i < 10; i++) await Promise.resolve();
        });
        expect(useAppStore.getState().currentExerciseIndex).toBe(1);
        await TestRenderer.act(async () => {
          jest.advanceTimersByTime(5000);
          await Promise.resolve();
        });
        expect(useAppStore.getState().currentExerciseIndex).toBe(1);
      } finally {
        jest.useRealTimers();
      }
    } finally {
      unmountTree(tree);
    }
  });
});
