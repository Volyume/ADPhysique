// lead ruling 2026-12-23: text a person reads says "workout", not "session"; the wording pins below follow.
/**
 * RoutineDetailScreen.editScopeNote.guard.test.js -- D139 (lead programme
 * ruling): the sets/reps/rest edit sheet must say its scope truthfully.
 * saveEdit rewrites this routine's own routine_exercises row only; it never
 * touches the block's weekly set-target ledger (mesocycles.block_ledger),
 * which only moves on a rebuild. The old sheet said nothing about scope, so
 * a user could plausibly believe editing one workout's sets moved the
 * block's weekly targets.
 *
 * Source-level pin (repo convention: fs.readFileSync + regex), matching
 * RoutineDetailScreen.editSheetBottomSheet.guard.test.js's own approach for
 * the same sheet.
 */
import fs from 'fs';
import path from 'path';

const ROUTINE_DETAIL = fs.readFileSync(
  path.join(__dirname, '..', 'RoutineDetailScreen.js'),
  'utf8',
);

function editSheetWindow() {
  return ROUTINE_DETAIL.match(/\{\/\* Edit exercise modal\.[\s\S]*?<\/BottomSheet>/)?.[0] ?? '';
}

describe('the edit-exercise sheet states its scope truthfully (D139)', () => {
  test('a muted scope line sits inside the edit sheet, right after the title', () => {
    const editWindow = editSheetWindow();
    expect(editWindow).toContain(
      'This changes this workout only. Your weekly set targets stay with the block.',
    );
    // Right after the exercise-name title, before the sets/reps/rest fields --
    // read before editing, not buried below the inputs.
    const titleIdx = editWindow.indexOf('{editingExercise?.exercise?.name}');
    const noteIdx = editWindow.indexOf('This changes this workout only');
    // F-13/F-17 (docs/final-certification-2026-09-05/07-FINDINGS.md): the
    // first field is labelled "Rounds" on a circuit station and "Sets"
    // otherwise, so the marker is the label expression rather than a literal.
    const firstFieldIdx = editWindow.indexOf("label={editingIsCircuit ? 'Rounds' : 'Sets'}");
    expect(titleIdx).toBeGreaterThan(-1);
    expect(noteIdx).toBeGreaterThan(titleIdx);
    expect(noteIdx).toBeLessThan(firstFieldIdx);
  });

  test('the note uses the muted caption style, not a warning colour', () => {
    // RE-POINTED (LOC-918, piece 7b): the note is the shared Type in the muted detail role (F-327); the style key keeps only its margin.
    expect(ROUTINE_DETAIL).toContain('<Type role="detail" tone="muted" style={styles.editScopeNote}>');
    expect(ROUTINE_DETAIL).toContain('editScopeNote: { marginBottom: spacing.sm },');
  });

  test('the swap sheet toast is left untouched ("in future sessions")', () => {
    // Negative control: this build does not touch the swap sheet's existing
    // scope copy (already correct, per the brief).
    expect(ROUTINE_DETAIL).toMatch(/in future workouts/);
  });
});
