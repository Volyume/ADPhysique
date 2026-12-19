/**
 * LOC-864 (piece 7): the workout editor, Avoided movements, Create workout, the camera and the reorder sheet rows
 * of the register (F-399, F-413, F-418, F-427, F-428, F-447). These screens pull the whole SQLite and sync graph,
 * so, as with the neighbouring screen guards, the claims are pinned at the source; each was written to fail on the
 * code it replaced.
 */
const fs = require('fs');
const path = require('path');

const read = (rel) => fs.readFileSync(path.join(__dirname, '..', '..', rel), 'utf8');

describe('F-418, F-447: the workout editor card', () => {
  const src = read('screens/RoutineDetailScreen.js');
  const row = src.slice(src.indexOf('const renderExerciseRow ='), src.indexOf('const addExerciseFooter'));

  test('one overflow replaces the four icons; delete is only inside it', () => {
    expect(row).toContain('label={`Options for ${exercise.name}`}');
    expect(row).toContain("label: 'Remove from workout', destructive: true");
    // No always-visible red delete icon, and no row of four 20 dp icon buttons.
    expect(row).not.toMatch(/name="trash-outline" size=\{20\}/);
    expect(row).not.toContain('styles.cardActions');
    expect(row).not.toMatch(/accessibilityLabel=\{`Remove \$\{exercise\.name\}`\}/);
  });

  test('the overflow is a 48 dp control', () => {
    expect(src).toMatch(/cardOverflow: \{ minWidth: 48, minHeight: 48/);
  });

  // RE-POINTED (LOC-918 rebuild, piece 7b): the exercises are one hairline-divided panel, not a card per exercise.
  // The notes now wrap whole under the row's own text column, and the "..." menu is a SIBLING of the main press.
  test('the notes (why, capability) wrap whole under the row text; the menu is a sibling of the main press', () => {
    const body = row.indexOf('styles.exerciseBody');
    const notes = row.indexOf('styles.exerciseNotes');
    const overflow = row.indexOf('styles.cardOverflow');
    expect(body).toBeGreaterThan(-1);
    expect(notes).toBeGreaterThan(body);
    expect(overflow).toBeGreaterThan(notes);
    expect(row).toContain('styles.exerciseRow');
    expect(row).not.toContain('styles.exerciseCard');
    expect(row.indexOf('styles.exerciseWhy')).toBeGreaterThan(notes);
    expect(row.indexOf('styles.exerciseCapabilityNote')).toBeGreaterThan(notes);
  });

  // RE-POINTED (LOC-918 rebuild, piece 7b): CEO ruling, Start this workout is the screen's one dark primary Button
  // (the Train "Start workout" look); Add exercise stays secondary.
  // RE-POINTED (design audit 2026-12-19, #73): the muscle counts are rows in the panel, one per muscle, so they can
  // never run off the card's edge (the F-418 concern), and there is no horizontal scroller.
  test('the routine is named in the header, Start is the one primary, the muscle counts stay on the card', () => {
    expect(src).toContain("<BackHeader title={routine?.name || 'Edit workout'}");
    expect(src).toMatch(/title="Start this workout"\s+variant="primary"/);
    expect(src).toMatch(/title="Add exercise"\s+icon="add"\s+variant="secondary"/);
    const chips = src.slice(src.indexOf('function MuscleTagRow'), src.indexOf('export default function RoutineDetailScreen'));
    expect(chips).not.toMatch(/<ScrollView[^>]*horizontal/);
    expect(chips).toContain('coverage.map(');
    expect(src).toMatch(/muscleRow: \{[^}]*justifyContent: 'space-between'/);
  });
});

describe('F-399: avoiding a movement', () => {
  const screen = read('screens/AvoidedMovementsScreen.js');
  test('the stop-suggesting choice is in every exercise row\'s overflow, named plainly', () => {
    expect(read('screens/RoutineDetailScreen.js')).toContain("label: 'Stop suggesting this exercise'");
  });
  test('the Avoided movements screen can add as well as remove, through the same writer as the exercise route', () => {
    expect(screen).toContain('title="Add a movement to avoid"');
    expect(screen).toMatch(/setMovementPatternAvoid\(user\.id, family\.key, duration/);
    expect(screen).toContain('clearMovementPatternAvoid(user.id, row.family)');
    expect(screen).not.toContain('live under');
  });
  test('the pattern list offers the labelled families once each, in label order', () => {
    const { listMovementFamilies } = require('../../lib/exercise/movementFamily');
    const list = listMovementFamilies();
    expect(list.length).toBeGreaterThan(10);
    expect(new Set(list.map((f) => f.key)).size).toBe(list.length);
    expect(list.map((f) => f.key)).not.toContain('side');
    expect(list.map((f) => f.label)).toEqual([...list.map((f) => f.label)].sort((a, b) => a.localeCompare(b)));
    const { familyLabel } = require('../../lib/exercise/movementFamily');
    for (const f of list) expect(familyLabel(f.key)).toBe(f.label);
  });
});

describe('F-427: Create workout', () => {
  const src = read('screens/BuildWorkoutScreen.js');
  test('one name for the screen, and the empty workout says what to do', () => {
    // RE-PINNED (B10): the header reads "New saved workout" when opened from Saved workouts, otherwise "New workout".
    expect(src).toContain("<BackHeader title={saveFirst ? 'New saved workout' : 'New workout'} />");
    expect(src).not.toContain('title="Create workout"');
    expect(src).toContain('testID="build-workout-empty"');
    expect(src).toContain('Nothing added yet');
  });
});

describe('F-428: the camera', () => {
  test('a setting reads as one phrase, not two fragments', () => {
    const src = read('screens/ClipCameraScreen.js');
    const control = src.slice(src.indexOf('function ValueControl'), src.indexOf('export default function ClipCameraScreen'));
    expect((control.match(/<Text /g) || []).length).toBe(2);
    expect(control).toMatch(/\{caption\}\s*\n\s*\{' '\}\s*\n\s*<Text style=\{valueStyle\}/);
  });
  test('the length is said once: the hint line carries no figure', () => {
    const { autoStopLine, lengthLabel } = require('../../lib/clips/rules');
    expect(lengthLabel(90)).toBe('90 s');
    expect(autoStopLine(90)).not.toMatch(/\d/);
  });
  test('the tab bar does not draw over the camera', () => {
    expect(read('components/VolyumeTabBar.js')).toMatch(/nested === 'ActiveWorkout' \|\| nested === 'YearOfLifts' \|\| nested === 'RecapStory' \|\| nested === 'ClipCamera'/);
  });
});

describe('F-413: the Exercises sheet (the merged reorder list) chevrons are 48 dp each, side by side, with no overlapping slop', () => {
  // RE-PINNED (19 Dec 2026): the Reorder sheet merged into the Exercises sheet, so the chevrons live in LoggerSheets.js.
  const src = read('components/workout/session/LoggerSheets.js');
  test('geometry', () => {
    // RE-PINNED (LOC-1120, D2): the chevrons are two shared Press controls of 48 by 48.
    expect(src).toMatch(/chevrons: \{ flexDirection: 'row' \}/);
    expect(src).toMatch(/moveControl: \{[^}]*minWidth: 48, minHeight: 48/);
    const sheet = src.slice(src.indexOf('<View style={styles.chevrons}>'), src.indexOf('</View>', src.indexOf('<View style={styles.chevrons}>') + 1500));
    expect(sheet).not.toContain('hitSlop');
  });
});
