/**
 * RoutineDetailScreen swipe wiring (source guard). The exercise row's swipe (SwipeActionsRow) runs the row menu's own
 * handlers: Edit sets and reps -> openEdit, Remove from workout -> removeExercise (which already writes at once and holds
 * its Undo toast, so it alone may be the full swipe). It is off while reordering and for a broken-link row, and each
 * action is an accessibility action on the row's main press. The pan itself is unproven until run on a device.
 */
const fs = require('fs');
const path = require('path');

const SRC = fs.readFileSync(path.join(__dirname, '..', 'RoutineDetailScreen.js'), 'utf8');

describe('RoutineDetailScreen swipe actions', () => {
  test('Edit and Remove call the same functions as the options menu', () => {
    expect(SRC).toMatch(/key: 'edit'[^\n]*onPress: \(\) => openEdit\(routineExercise, exercise\)/);
    expect(SRC).toMatch(/key: 'remove'[^\n]*destructive: true[^\n]*onPress: \(\) => removeExercise\(routineExercise, exercise\.name\)/);
    expect(SRC).toMatch(/label: 'Edit sets and reps', onPress: \(\) => openEdit\(routineExercise, exercise\)/);
    expect(SRC).toMatch(/label: 'Remove from workout', destructive: true, onPress: \(\) => removeExercise\(routineExercise, exercise\.name\)/);
  });

  test('off while reordering and for an unresolved row; full swipe is Remove only (it has Undo)', () => {
    expect(SRC).toMatch(/isReordering \|\| exercise\.unresolved \? \[\]/);
    expect(SRC).toMatch(/<SwipeActionsRow actions=\{rowSwipeActions\(routineExercise, exercise\)\} fullSwipeKey="remove">/);
  });

  test('the actions are accessibility actions on the row main press', () => {
    expect(SRC).toMatch(/style=\{styles\.exerciseBody\}\s*\{\.\.\.swipeAccessibilityProps\(rowSwipeActions\(routineExercise, exercise\)\)\}/);
  });
});
