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

// ─── C3 (ultimate-audit 2026-07-03): the auto-advance countdown is visible
// and cancellable ──────────────────────────────────────────────────────────
//
// Hitting the working-set target used to arm a silent
// setTimeout(handleNextExercise, 1800) with nothing on screen to say it was
// running; the only way to stay on the exercise was to log another set.
// This pins that the countdown now renders a "Next exercise in a moment ·
// Stay here" row the moment it arms, and that tapping "Stay here" clears the
// pending advance (fake timers past the old 1800ms window afterwards leave
// the exercise unchanged). A second test pins the un-cancelled behaviour is
// unchanged: leaving it alone still advances.
describe('C3: auto-advance countdown is visible and cancellable', () => {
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
  // target and arms the countdown. A second exercise gives the advance
  // somewhere to go (isLastExercise must be false to arm at all). No prior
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

  // RE-PINNED (logger redesign phase 2, founder ruling Option B): the
  // countdown is now a state of the SINGLE primary CTA. Crossing the target
  // swaps the same slot to "Next exercise" (its own progress track carries
  // the 1.8s wait) with "Log another set" as the explicit secondary; the
  // old floating "Next exercise in a moment / Stay here" row no longer
  // exists. Choosing the extra set cancels the pending advance - the same
  // cancellation guarantee "Stay here" used to provide, one honest action.
  test('logging the target-hitting set swaps the single CTA to Next exercise; Log another set cancels the pending advance', async () => {
    useAppStore.setState(baseState());
    const Screen = require('../screens/ActiveWorkoutScreen').default;
    let tree = null;
    try {
      const { tree: t, errors } = await mountScreen(Screen);
      tree = t;
      expect(tree).not.toBeNull();
      expect(errors).toEqual([]);

      const logButtons = findByTestID(tree, 'volyume-btn-complete-set');
      expect(logButtons.length).toBe(1);

      jest.useFakeTimers();
      try {
        // Log the second working set: target (2) reached.
        await TestRenderer.act(async () => {
          logButtons[0].props.onPress();
          for (let i = 0; i < 20; i++) await Promise.resolve();
        });

        // Stage B (D220): the countdown is visible as the active section's
        // footer line; the retired floating row and the retired bar's
        // advance button are both absent; the check stays the one primary.
        const afterLog = collectText(tree.toJSON()).join('  ');
        expect(afterLog).not.toMatch(/Next exercise in a moment/);
        expect(afterLog).not.toMatch(/Stay here/);
        expect(findByTestID(tree, 'volyume-btn-next-exercise').length).toBe(0);
        expect(findAnyByTestID(tree, 'volyume-countdown-line').length).toBeGreaterThan(0);
        // Past the target the next row waits for Add set: no check to tap.
        expect(findByTestID(tree, 'volyume-btn-complete-set').length).toBe(0);

        // The footer's Add set is the explicit extra-set action; choosing it
        // cancels the pending advance (the line goes) and arms set 3.
        const extraButtons = findByTestID(tree, 'volyume-btn-extra-set');
        expect(extraButtons.length).toBeGreaterThan(0);
        await TestRenderer.act(async () => { extraButtons[0].props.onPress(); });
        expect(findAnyByTestID(tree, 'volyume-countdown-line').length).toBe(0);
        expect(findByTestID(tree, 'volyume-btn-complete-set').length).toBeGreaterThan(0);

        // Advancing well past the 1800ms window must NOT move the screen
        // on: the cancelled countdown stays cancelled, and the entry is
        // armed for set 3 on exercise A.
        await TestRenderer.act(async () => {
          jest.advanceTimersByTime(2500);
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

  // Option B's "the timer is a ceiling": tapping the advance CTA during the
  // countdown moves on immediately, and no second (duplicate) advance fires
  // when the old timer window later expires.
  test('tapping Next exercise during the countdown advances immediately with no duplicate fire', async () => {
    useAppStore.setState(baseState());
    const Screen = require('../screens/ActiveWorkoutScreen').default;
    let tree = null;
    try {
      const { tree: t } = await mountScreen(Screen);
      tree = t;
      const logButtons = findByTestID(tree, 'volyume-btn-complete-set');

      jest.useFakeTimers();
      try {
        await TestRenderer.act(async () => {
          logButtons[0].props.onPress();
          for (let i = 0; i < 20; i++) await Promise.resolve();
        });

        // Stage B (D220): the tap that moves on is the next section's header.
        const nextHeader = tree.root.findAll((n) => n.props && typeof n.props.accessibilityLabel === 'string'
          && n.props.accessibilityLabel.startsWith('Exercise 2,') && typeof n.props.onPress === 'function')[0];
        expect(nextHeader).toBeTruthy();
        await TestRenderer.act(async () => {
          nextHeader.props.onPress();
          for (let i = 0; i < 10; i++) await Promise.resolve();
        });
        expect(useAppStore.getState().currentExerciseIndex).toBe(1);

        // The old timer must have been cancelled by the tap: running the
        // clock past 1800ms cannot advance again (there is no exercise 3,
        // and a stray fire would be a no-op advance attempt - the index
        // must simply hold).
        await TestRenderer.act(async () => {
          jest.advanceTimersByTime(2500);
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

  test('leaving the countdown alone still auto-advances (the underlying A2 behaviour is unchanged)', async () => {
    useAppStore.setState(baseState());
    const Screen = require('../screens/ActiveWorkoutScreen').default;
    let tree = null;
    try {
      const { tree: t } = await mountScreen(Screen);
      tree = t;
      const logButtons = findByTestID(tree, 'volyume-btn-complete-set');

      jest.useFakeTimers();
      try {
        await TestRenderer.act(async () => {
          logButtons[0].props.onPress();
          for (let i = 0; i < 20; i++) await Promise.resolve();
        });
        expect(useAppStore.getState().currentExerciseIndex).toBe(0);

        await TestRenderer.act(async () => {
          jest.advanceTimersByTime(2500);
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
