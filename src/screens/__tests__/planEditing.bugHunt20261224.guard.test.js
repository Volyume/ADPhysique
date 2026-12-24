/**
 * Bug hunt 2026-12-24 (plan and routine editing): an edit or an Undo gives
 * back everything the row held, and a day added to a plan stays in it.
 */
const fs = require('fs');
const path = require('path');

const read = (rel) => fs.readFileSync(path.join(__dirname, '..', '..', rel), 'utf8').replace(/\r\n/g, '\n');
const BUILDER = read('screens/ManualBuilderScreen.js');
const ROUTINE = read('screens/RoutineDetailScreen.js');

test('saving an edited plan files a new day under the plan', () => {
  expect(BUILDER).toContain('await persistDays(programmeId);');
  expect(BUILDER).not.toContain('persistDays();');
});

test('saving an edited plan keeps each exercise\'s start weight, note and reason', () => {
  const load = BUILDER.slice(BUILDER.indexOf('const loadedDays'), BUILDER.indexOf('if (cancelled) return;'));
  const write = BUILDER.slice(BUILDER.indexOf('await addExerciseToRoutine('), BUILDER.indexOf('for (const routineId of removedRoutineIds)'));
  for (const field of ['startingWeight', 'notes', 'selectionReason']) {
    expect(load).toContain(`${field}: routineExercise.${field} ?? null`);
    expect(write).toContain(`ex.${field} ?? null`);
  }
});

test('a retry after a failed activation updates the stored days instead of adding them again', () => {
  expect(BUILDER).toContain('savedIds.set(day.localId, routineId);');
  expect(BUILDER).toContain('routineId: savedIds.get(x.localId)');
});

test('Undo of a removed circuit station restores its circuit, and Undo of a swap its start weight', () => {
  expect(ROUTINE).toMatch(/captured\.groupKind \?\? null,\n\s*captured\.roundRestSeconds \?\? null,\n\s*\);/);
  const undo = ROUTINE.slice(ROUTINE.indexOf('await updateRoutineExerciseExercise(rowId, originalId);'));
  expect(undo.slice(0, 400)).toContain('startingWeight: rowBefore.startingWeight ?? null');
});

test('the readiness sheet starts one workout however often it is tapped', () => {
  const hook = read('hooks/useSessionStart.js');
  const confirm = hook.slice(hook.indexOf('async function confirm('), hook.indexOf('await rememberTodaysReadiness'));
  expect(confirm).toContain('pendingRef.current = null;');
});
