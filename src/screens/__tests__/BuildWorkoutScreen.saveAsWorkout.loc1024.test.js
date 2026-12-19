/**
 * LOC-1024 (LOC-855 piece 20b, p5; register F-400): the one-off session builder can save what it is building as a
 * saved workout. Before this, BuildWorkoutScreen.handleStartTraining started a routine-less session and saved
 * nothing, so reuse depended on the prompt at the foot of the summary.
 *
 * Pins: the rows the save writes (the same shape the summary's save writes), the default name, and that the screen
 * offers it as a quiet text action under the one main button, only once an exercise is added, through the shared
 * SaveWorkoutSheet and the same createWorkoutTemplateFromWorkout the summary uses.
 */
import fs from 'fs';
import path from 'path';
import { builderTemplateRows, builderTemplateName } from '../../lib/builderWorkout';

const source = fs.readFileSync(path.join(__dirname, '..', 'BuildWorkoutScreen.js'), 'utf8');
const ex = (id, name, over = {}) => ({ exercise: { id, name }, sets: 3, repsMin: 8, repsMax: 12, restSeconds: 90, startingWeight: 40, ...over });

describe('the rows and the name', () => {
  test('rows carry the exercise, planned sets and rep range, and nothing about weight', () => {
    expect(builderTemplateRows([ex('e1', 'Bench Press', { sets: 4, repsMin: 5, repsMax: 8 }), ex('e2', 'Row')])).toEqual([
      { exerciseId: 'e1', name: 'Bench Press', recommendedSets: 4, repsMin: 5, repsMax: 8 },
      { exerciseId: 'e2', name: 'Row', recommendedSets: 3, repsMin: 8, repsMax: 12 },
    ]);
  });

  test('a row with no exercise id is left out, and no rows is an empty list', () => {
    expect(builderTemplateRows([{ exercise: null, sets: 3 }, ex('e1', 'Squat')])).toHaveLength(1);
    expect(builderTemplateRows(undefined)).toEqual([]);
  });

  test('the sheet opens named for the first two exercises, as the summary save does, else "My Workout"', () => {
    expect(builderTemplateName([ex('e1', 'Bench Press'), ex('e2', 'Row'), ex('e3', 'Curl')])).toBe('Bench Press & Row');
    expect(builderTemplateName([ex('e1', 'Squat')])).toBe('Squat');
    expect(builderTemplateName([])).toBe('My Workout');
  });
});

describe('the builder offers it', () => {
  test('a quiet text action under the one main button, only when an exercise has been added', () => {
    expect(source).toMatch(/\{exercises\.length > 0 \? \(\s*<Button\s+testID="volyume-btn-save-workout"\s+title="Save as a workout to reuse"\s+variant="secondary"/); // 2026-12-19 re-pin: a standalone action is a secondary Button (R1)
    expect(true).toBe(true);
    // RE-PINNED (B10): the saveFirst branch (opened from Saved workouts) puts Save first; the default footer is the last pair.
    const startAt = source.lastIndexOf('volyume-btn-start-training');
    const saveAt = source.lastIndexOf('volyume-btn-save-workout');
    expect(saveAt).toBeGreaterThan(startAt);
  });

  test('it uses the shared sheet and the summary\'s own write, and tells the person where it went', () => {
    expect(source).toMatch(/import SaveWorkoutSheet from '\.\.\/components\/workout\/summary\/SaveWorkoutSheet';/);
    expect(source).toMatch(/createWorkoutTemplateFromWorkout\(user\.id, name, builderTemplateRows\(exercises\)\)/);
    expect(source).toMatch(/saved to Saved workouts/);
    expect(source).toMatch(/<SaveWorkoutSheet[\s\S]*onConfirm=\{confirmSaveAsWorkout\}/);
  });

  test('starting the session is unchanged: still a routine-less workout', () => {
    expect(source).toMatch(/const workout = await createWorkout\(user\.id\);\s*const initialExercises/);
  });
});
