/**
 * D139 (programme creation and planning masterpass, 2026-09-03), finding:
 * "five words (day, workout, routine, template, session) named one object".
 * Ruling 6: one word, "workout". Saved workouts, not templates.
 *
 * Source-level guard, matching the sibling WorkoutSummaryScreen suite's own
 * convention (e.g. WorkoutSummaryScreen.feedback.guard.test.js).
 */
const fs = require('fs');
const path = require('path');

const source = fs.readFileSync(path.join(__dirname, '..', 'WorkoutSummaryScreen.js'), 'utf8');

describe('D139 item 5: one word for a workout, on WorkoutSummaryScreen', () => {
  test('the save affordance says "workout", never "template"', () => {
    expect(source).toContain('label="Save this workout to reuse"'); // 2026-12-19 re-pin: the save is a NavRow row, not a Button title
    expect(source).toContain('accessibilityLabel="Save this workout to reuse"');
    expect(source).not.toContain('Save as workout template');
  });

  test('the field label reads "Workout name"', () => {
    // RE-POINTED (LOC-868): the name prompt moved to SaveWorkoutSheet, unchanged in words.
    const sheet = fs.readFileSync(path.join(__dirname, '..', '..', 'components', 'workout', 'summary', 'SaveWorkoutSheet.js'), 'utf8');
    expect(sheet).toContain('accessibilityLabel="Workout name"');
    expect(sheet).toContain('placeholder="Workout name"');
    expect(source).not.toContain('Workout template name');
    expect(source).not.toContain('placeholder="Template name"');
  });

  test('the empty-session guard and the failure toast are workout-worded', () => {
    // lead ruling 2026-12-23: the screens say "workout".
    expect(source).toContain("toast.show('Nothing to save from this workout.', { variant: 'info' });");
    expect(source).toContain("toast.show('Could not save this workout. Try again.', { variant: 'error' });");
    expect(source).not.toContain('No exercise data to save as a template.');
    expect(source).not.toContain('Could not save template.');
  });

  test('the success toast names "Saved workouts", not "Workout templates"', () => {
    expect(source).toContain('saved to Saved workouts');
    expect(source).not.toContain('saved to Workout templates');
  });
});
