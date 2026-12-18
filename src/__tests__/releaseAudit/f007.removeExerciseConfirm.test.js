/**
 * RELEASE AUDIT F-007: "Remove exercise" in the logger. Checked: the only removal path (More sheet, then
 * handleRemoveExercise) always asks "Remove exercise?" with Cancel / Remove (destructive) before anything is removed,
 * and refuses to remove the only exercise. A confirmation exists, so no Undo toast was added (the rule was: only if
 * there is neither).
 */
const fs = require('fs');
const path = require('path');

const read = (rel) => fs.readFileSync(path.join(__dirname, '..', '..', rel), 'utf8');

describe('F-007 removing an exercise from the live workout', () => {
  const src = read('screens/ActiveWorkoutScreen.js');
  const body = src.slice(src.indexOf('function handleRemoveExercise()'), src.indexOf('function handleRemoveExercise()') + 600);

  test('the removal is behind a destructive confirmation with a Cancel', () => {
    expect(body).toMatch(/'Remove exercise\?'/);
    expect(body).toMatch(/\{ text: 'Cancel', style: 'cancel' \}/);
    expect(body).toMatch(/text: 'Remove',\s+style: 'destructive'/);
  });

  test('the More sheet is the only caller and goes through that function', () => {
    const sheet = read('components/workout/session/SessionSheets.js');
    expect(sheet).toMatch(/handleRemoveExercise\(\); \}\}/);
    expect(src.match(/handleRemoveExercise=\{handleRemoveExercise\}/g)).toHaveLength(1);
  });
});
