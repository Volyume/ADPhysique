/**
 * The logger's three sheets on the REAL bottom sheet behaviour (round 2, 2026-12-18).
 *
 * The ordinary mock of @gorhom/bottom-sheet is instant: it never fires onAnimate, so it cannot see how the shared
 * BottomSheet reports a user close (now when the swipe STARTS) or how it brings back a sheet whose consumer ignored the
 * close. These tests run the real screen over src/__tests__/gorhomModalModel.js (a port of gorhom's modal state
 * machine; how it is wired is in HomeScreen.changeSheetReopen.test.js) for the row sheet, the More sheet and the
 * exercise list: open, pick an action, open again; and close by a swipe and reopen at once.
 */
const {
  TestRenderer, useAppStore, mountScreen, unmountTree, preloadScreens,
} = require('./screenMountHarness');

jest.doMock('@gorhom/bottom-sheet', () => require('./gorhomModalModel'));
const gorhom = require('@gorhom/bottom-sheet');

preloadScreens(['ActiveWorkoutScreen']);

function state() {
  return {
    user: { id: 'u-real', isLocal: false },
    session: { user: { id: 'u-real' } },
    tier: 'pro',
    firstRunComplete: true,
    userProfile: { firstName: 'A', goal: 'lean_gain', units: 'metric' },
    activeWorkout: { id: 'w-real', userId: 'u-real', routineId: 'r-real', startedAt: Date.now(), isCompleted: false },
    workoutStartTime: Date.now(),
    workoutExercises: [
      {
        exercise: { id: 'exA', name: 'Barbell Bench Press', equipment: 'Barbell', primaryMuscle: 'chest', exerciseType: 'weight_reps' },
        routineExercise: { id: 'reA', recommendedSets: 4, recommendedRepsMin: 8, recommendedRepsMax: 10, startingWeight: 60 },
        sets: [{ id: 'sA1', exerciseId: 'exA', workoutId: 'w-real', setNumber: 1, setType: 'straight', actualReps: 10, weight: 60, rir: 2, rpe: null }],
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

const settle = () => gorhom.__settle(TestRenderer.act);
const pan = () => gorhom.__pan(TestRenderer.act);
const sheetOpen = () => gorhom.__world.modals.some((m) => m.inner && m.inner.next === 0);
const text = (tree) => JSON.stringify(tree.toJSON());
function pressBy(tree, match) {
  const node = tree.root.findAll((n) => n.props && typeof n.props.onPress === 'function' && match(n.props))[0];
  expect(node).toBeTruthy();
  TestRenderer.act(() => { node.props.onPress({ stopPropagation: () => {} }); });
}
const byLabel = (tree, label) => pressBy(tree, (p) => p.accessibilityLabel === label);
const byId = (tree, id) => pressBy(tree, (p) => p.testID === id);

async function withScreen(fn) {
  gorhom.__reset();
  await require('@react-native-async-storage/async-storage').default.clear();
  useAppStore.setState(state());
  const Screen = require('../screens/ActiveWorkoutScreen').default;
  let tree = null;
  try {
    tree = (await mountScreen(Screen)).tree;
    await fn(tree);
  } finally {
    unmountTree(tree);
  }
}

describe('the logger sheets on the real sheet behaviour', () => {
  test('(a) row sheet: open on row 1, pick an action, open on row 3: it opens with row 3', async () => {
    await withScreen(async (tree) => {
      byLabel(tree, 'Set 1 options');
      settle();
      expect(sheetOpen()).toBe(true);
      expect(text(tree)).toContain('Mark as not done');
      byId(tree, 'volyume-setrow-sheet-add'); // an action that closes the sheet
      settle();
      expect(sheetOpen()).toBe(false);
      byLabel(tree, 'Set 3 options');
      settle();
      expect(sheetOpen()).toBe(true);
      expect(text(tree)).toContain('Set 3');
      expect(text(tree)).toContain('Remove set');
      expect(text(tree)).not.toContain('Mark as not done'); // row 3 is still to come, not row 1's content
    });
  });

  test('(b) More sheet: open, pick a row, open again', async () => {
    await withScreen(async (tree) => {
      byId(tree, 'volyume-section-more');
      settle();
      expect(sheetOpen()).toBe(true);
      expect(text(tree)).toContain('This exercise');
      byLabel(tree, 'I cannot do Barbell Bench Press today');
      settle();
      expect(sheetOpen()).toBe(false);
      byId(tree, 'volyume-section-more');
      settle();
      expect(sheetOpen()).toBe(true);
      expect(text(tree)).toContain('This workout');
    });
  });

  test('(c) exercise list: open, jump to an exercise, open again', async () => {
    await withScreen(async (tree) => {
      byId(tree, 'volyume-exercise-position');
      settle();
      expect(sheetOpen()).toBe(true);
      byId(tree, 'volyume-exercise-row-1');
      settle();
      // the list's row runs its action a tick after the sheet starts closing
      await TestRenderer.act(async () => { await new Promise((r) => setTimeout(r, 5)); });
      expect(useAppStore.getState().currentExerciseIndex).toBe(1);
      expect(sheetOpen()).toBe(false);
      byId(tree, 'volyume-exercise-position');
      settle();
      expect(sheetOpen()).toBe(true);
      expect(text(tree)).toContain('Exercises');
    });
  });

  test('(d) each closed by a swipe and reopened at once, and again later', async () => {
    await withScreen(async (tree) => {
      const openers = [
        () => byLabel(tree, 'Set 3 options'),
        () => byId(tree, 'volyume-section-more'),
        () => byId(tree, 'volyume-exercise-position'),
      ];
      for (const [i, open] of openers.entries()) {
        try { open(); } catch (e) { throw new Error('opener ' + i + ' failed: ' + e.message); }
        settle();
        expect(sheetOpen()).toBe(true);
        pan(); // the user drags it down; the close animation has not ended
        open();
        settle();
        expect(sheetOpen()).toBe(true);
        pan();
        settle();
        expect(sheetOpen()).toBe(false);
        open();
        settle();
        expect(sheetOpen()).toBe(true);
        pan();
        settle();
      }
    });
  });
});
