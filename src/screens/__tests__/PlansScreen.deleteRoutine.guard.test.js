/**
 * D141 item 4 (2026-09-04): deleting a saved workout never fails silently.
 *
 * The handler had no try/catch at all (its sibling "Delete folder" did), so
 * a thrown softDeleteRoutine became an unhandled rejection and the workout
 * simply failed to disappear with nothing said. Source guard, matching how
 * this screen's other founder-locked handlers are pinned.
 */
const fs = require('fs');
const path = require('path');

const src = fs.readFileSync(path.resolve(__dirname, '..', 'PlansScreen.js'), 'utf8');

test('the saved-workout delete logs and tells the user on failure, in calm copy', () => {
  const at = src.indexOf('function confirmDeleteTemplate(');
  expect(at).toBeGreaterThan(-1);
  const body = src.slice(at, at + 1200);
  expect(body).toMatch(/try \{\s*await softDeleteRoutine\(routine\.id\);\s*await loadData\(\);\s*\} catch \(e\) \{/);
  expect(body).toMatch(/logError\('PlansScreen\.handleDeleteRoutine', e, \{ userId: user\?\.id, routineId: routine\?\.id \}\)/);
  expect(body).toMatch(/Could not delete that workout\. Please try again/);
  expect(body).not.toMatch(/toast\.show\(e\?\.message/);
});

// D255 lane A: reversible, so Undo and no confirm (the house rule past sessions follow).
test('deleting a saved workout or a plan folder offers Undo and writes nothing until the window closes', () => {
  for (const [fn, write] of [['function confirmDeleteTemplate(', 'softDeleteRoutine'], ['function handleDeleteFolder(', 'deletePlanFolder']]) {
    const body = src.slice(src.indexOf(fn), src.indexOf(fn) + 900);
    expect(body).not.toMatch(/appAlert\(/);
    expect(body).toMatch(new RegExp(`scheduleSessionDelete\\([\\s\\S]*?await ${write}\\(`));
    expect(body).toMatch(/variant: 'undo'/);
    expect(body).toMatch(/label: 'Undo', onPress: \(\) => cancelSessionDelete/);
  }
});

// Swipe (owner order 19 Dec 2026): a faster route to actions the rows already have, never a new capability.
describe('Train rows swipe to the existing routes', () => {
  test('Recent sessions: Edit session and Delete are the History hook\'s own, and Repeat stays visible', () => {
    expect(src).toMatch(/useSessionOptions\(\{ navigation \}\)/);
    expect(src).toMatch(/onPress: \(\) => sessionOptions\.editSession\(w\)/);
    expect(src).toMatch(/destructive: true, onPress: \(\) => sessionOptions\.deleteSession\(w\)/);
    expect(src).toMatch(/action=\{i === 0 \? 'Repeat' : undefined\}/);
    // A deleted session leaves the list while its Undo window is open.
    expect(src).toMatch(/recentSessions = pendingDeletes\.size\s*\? trainWeek\.recentSessions\.filter\(\(w\) => !pendingDeletes\.has\(w\.id\)\)/);
  });

  test('Saved workouts: Start and Delete are the Options menu\'s own functions; the menu is the row\'s long-press; no full swipe', () => {
    expect(src).toMatch(/onPress: \(\) => handleStartTemplate\(routine\) \},\s*\{ key: 'delete'.*onPress: \(\) => confirmDeleteTemplate\(routine\)/);
    expect(src).toMatch(/label: 'Delete workout', destructive: true, onPress: \(\) => confirmDeleteTemplate\(routine\)/);
    // RE-POINTED 2026-12-20 (design round 3, X-015): the trailing "Options" link is gone (one row anatomy: name, sub, chevron); the same
    // menu opens on a long press, and Start and Delete stay on the swipe.
    expect(src).toMatch(/onLongPress=\{\(\) => handleTemplateOptions\(routine\)\}/);
    expect(src).not.toMatch(/fullSwipeKey/);
  });

  test('the swipe row hands the panel a hairline of its own and fills with the surface (clips to the panel)', () => {
    const row = fs.readFileSync(path.resolve(__dirname, '..', '..', 'components', 'train', 'SwipePanelRow.js'), 'utf8');
    expect(row).toMatch(/rowBackground=\{t\.colors\.surface\}/);
    expect(row).toMatch(/lineInPanel/);
    expect(row).toMatch(/first: true/);
  });
});
