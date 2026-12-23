/**
 * RELEASE AUDIT F-007: "Remove exercise" in the logger. The only removal path (More sheet, then
 * handleRemoveExercise) refuses to remove the only exercise. Best-practice audit B3 replaced the "Remove exercise?"
 * confirm with the house undo toast (as food and plan removals): the exercise leaves at once, Undo puts the same entry
 * (with its logged sets) back in the same slot, and the durable side effects wait for the Undo window to close.
 */
const fs = require('fs');
const path = require('path');

const read = (rel) => fs.readFileSync(path.join(__dirname, '..', '..', rel), 'utf8');

describe('F-007 removing an exercise from the live workout', () => {
  const src = read('screens/ActiveWorkoutScreen.js');
  const start = src.indexOf('function handleRemoveExercise()');
  const body = src.slice(start, src.indexOf('async function handleOpenSwap(', start));

  test('the removal is an undo toast, not a confirm, and the only exercise is still refused', () => {
    // lead ruling 2026-12-23: the screens say "workout".
    expect(body).toMatch(/'Cannot remove', 'This is the only exercise in your workout\.'/);
    expect(body).not.toMatch(/'Remove exercise\?'/);
    expect(body).toMatch(/variant: 'undo'/);
    expect(body).toMatch(/label: 'Undo'/);
  });

  test('Undo reinserts the same entry (its sets travel with it) at the same index', () => {
    expect(body).toMatch(/restored\.splice\(Math\.min\(removedIndex, restored\.length\), 0, removedEntry\)/);
    expect(body).toMatch(/live\.setWorkoutExercises\(restored\)/);
  });

  test('the held side effects are flushed before finishing and on exit', () => {
    expect(src).toMatch(/flushPendingRemovalEffects\(\);\s*const snapshotExercises|A removed exercise's held effects are written before the session closes\.\s*flushPendingRemovalEffects\(\);/);
    expect(src).toMatch(/useEffect\(\(\) => \(\) => \{ flushRemovalOnExitRef\.current\?\.\(\); \}, \[\]\)/);
  });

  test('the More sheet is the only caller and goes through that function', () => {
    const sheet = read('components/workout/session/SessionSheets.js');
    expect(sheet).toMatch(/handleRemoveExercise\(\); \}\}/);
    expect(src.match(/handleRemoveExercise=\{handleRemoveExercise\}/g)).toHaveLength(1);
  });
});
