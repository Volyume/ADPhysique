// Campaign 24 Wave A, WAVE-A-FINDINGS.md STATE_DEFECT (:296-311). saveEdit
// used to return silently on invalid sets/reps input (0/NaN, e.g. the user
// clears a field and taps Save): no toast, no visible reason the BottomSheet
// stayed open. Every sibling save path in this wave (ManualBuilderScreen's
// validate()) shows a warning toast on invalid input; this pins the same
// pattern here, matching this file's existing source-guard convention
// (RoutineDetailScreen.reorder.guard.test.js /
// RoutineDetailScreen.editSheetBottomSheet.guard.test.js) rather than a
// full render, since this screen's real data loads make a render harness
// heavy.
import fs from 'fs';
import path from 'path';

const ROUTINE_DETAIL = fs.readFileSync(
  path.join(__dirname, '..', 'RoutineDetailScreen.js'),
  'utf8',
);

describe('RoutineDetailScreen saveEdit warns on invalid input instead of a silent no-op (Wave A)', () => {
  test('invalid sets/reps shows a warning toast and returns before the write', () => {
    const fnSource = ROUTINE_DETAIL.match(/async function saveEdit\(\) \{[\s\S]*?\n  \}/)?.[0] ?? '';
    expect(fnSource).toContain('if (!sets || !repsMin || !repsMax) {');
    expect(fnSource).toContain(
      "toast.show('Enter a value for sets and reps before saving', { variant: 'warning' });"
    );
    // The toast fires, then the function bails, before updateRoutineExercise.
    const guardIndex = fnSource.indexOf('if (!sets || !repsMin || !repsMax) {');
    const writeIndex = fnSource.indexOf('await updateRoutineExercise(');
    expect(guardIndex).toBeGreaterThan(-1);
    expect(writeIndex).toBeGreaterThan(guardIndex);
  });

  test('the guard is no longer a bare silent return', () => {
    expect(ROUTINE_DETAIL).not.toContain('if (!sets || !repsMin || !repsMax) return;');
  });
});

// D255 lane A: the edit sheet's writes are guarded, Save cannot run twice, and a rep range stays in order.
describe('RoutineDetailScreen edit sheet save', () => {
  const wrapper = ROUTINE_DETAIL.match(/async function handleSaveEdit\(\) \{[\s\S]*?\n  \}/)?.[0] ?? '';

  test('a failed write says so and the sheet is not closed by the catch', () => {
    expect(wrapper).toContain('await saveEdit();');
    expect(wrapper).toContain("toast.show('Could not save your changes. Please try again.', { variant: 'error' });");
    expect(wrapper).not.toContain('setEditingExercise');
  });

  test('a second tap while saving does nothing, and the button shows busy', () => {
    expect(wrapper).toContain('if (savingEditRef.current) return;');
    expect(ROUTINE_DETAIL).toMatch(/title="Save changes"[\s\S]{0,120}onPress=\{handleSaveEdit\}\s*loading=\{savingEdit\}/);
  });

  test('reps minimum never exceeds maximum', () => {
    expect(ROUTINE_DETAIL).toContain('if (repsMin > repsMax) {');
  });
});
