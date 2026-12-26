/**
 * The training jobs measured against the best rival on 24 December 2026
 * (docs/competitor-audit-2026-12-24/V1-volyume-training-measured.md). Source pins for the screen wiring; the rules
 * themselves are tested where they live (swapSheet, recordFeedback, plateCaption, Stepper).
 */
const fs = require('fs');
const path = require('path');

const read = (p) => fs.readFileSync(path.join(__dirname, '../..', p), 'utf8').replace(/\r\n/g, '\n');
const LOGGER = read('screens/ActiveWorkoutScreen.js');

describe('starting', () => {
  test('a blank workout opens on the picker, and only while it is empty', () => {
    expect(LOGGER).toContain('if (route?.params?.pickFirst && workoutExercises.length === 0) openAddExercisePicker();');
    expect(read('screens/HomeScreen.js')).toContain('pickFirst: true');
    expect(read('screens/PlansScreen.js')).toContain('pickFirst: true');
  });

  test('the picker takes focus once its window is up, so the keyboard comes with the cursor', () => {
    const src = read('components/ExercisePickerModal.js');
    expect(src).toContain("key={modalShown ? 'shown' : 'opening'}");
    expect(src).toContain('autoFocus={modalShown}');
  });

  test("the first row opens on the plan's own reps, and the entry baseline agrees with it", () => {
    expect(LOGGER).toContain('const opensAt = ownRange?.repsMin ?? openingReps({ exercise, plan: routineExercise });');
    // Its own range only where no plan row gives one.
    expect(LOGGER).toContain('const ownRange = routineExercise?.recommendedRepsMin == null && ');
    expect(LOGGER).toContain('setCurrentSet({ ...DEFAULT_SET, reps: opensAt });');
    expect(LOGGER).toContain('seededEntryRef.current = { weight: DEFAULT_SET.weight, reps: opensAt };');
  });

  test('"First time on this lift" waits until this lift\'s history has been read', () => {
    expect(LOGGER).toContain('const historyRead = historyLoadedRef.current && historyExerciseRef.current === exercise?.id;');
    expect(LOGGER).toContain('const firstTimeLine = rampFinished || !historyRead ? null : (');
  });
});

describe('during the workout', () => {
  test('the record that opens Records carries what it beat', () => {
    expect(LOGGER).toContain('previousValue: x.previousValue ?? null');
  });

  test('the superset explainer stays away once a set of the pair is logged', () => {
    expect(LOGGER).toContain('if (workoutExercises.some((e) => e.supersetGroupId === currentSGI && slotAllSets(e).length > 0)) return;');
  });

  test('opening one swiped row closes the other', () => {
    const src = read('components/workout/session/SwipeableSetRow.js');
    expect(src).toContain('if (openRow && openRow !== ref.current)');
    expect(src).toContain('openRow = ref.current;');
  });
});
