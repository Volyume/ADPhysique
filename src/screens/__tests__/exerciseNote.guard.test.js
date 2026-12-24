/**
 * The kept exercise note's surface. Pinned: it is one line inside the logger's
 * pinned header (never a block that pushes the sets off screen), it opens the
 * editor in full, the More sheet is the door to add one, the editor saves to
 * the exercise it was opened on, and the Guide shows it.
 */
const fs = require('fs');
const path = require('path');

const read = (rel) => fs.readFileSync(path.join(__dirname, '../..', rel), 'utf8').replace(/\r\n/g, '\n');
const LOGGER = read('screens/ActiveWorkoutScreen.js');
const HEADER = read('components/workout/session/ExerciseHeader.js');

test('the note is one ellipsised line in the header, hidden while the keyboard is up, and a tap opens it', () => {
  const line = HEADER.slice(HEADER.indexOf('{note ? ('), HEADER.indexOf('testID="volyume-action-bar"'));
  expect(line).toMatch(/onPress=\{onNote\}/);
  expect(line).toMatch(/numberOfLines=\{1\}/);
  expect(line).toMatch(/visual=\{NOTE_LINE_HEIGHT\}/);
  expect(HEADER.indexOf('{note ? (')).toBeGreaterThan(HEADER.indexOf('{compact ? null : (<>'));
  const pinned = LOGGER.slice(LOGGER.indexOf('testID="volyume-pinned-header"'), LOGGER.indexOf('ref={scrollRef}'));
  expect(pinned).toMatch(/note=\{keptNote\}\s*onNote=\{openExerciseNote\}/);
});

test('More is the door to add or edit it, and the editor keeps the exercise it was opened on', () => {
  expect(LOGGER).toMatch(/key: 'exercise-note',\s*label: keptNote \? 'Edit exercise note' : 'Add exercise note'/);
  expect(LOGGER).toContain('setExerciseNoteFor({ id: exercise.id, note: keptNote })');
  expect(LOGGER).toContain('onSave={(text) => handleSaveExerciseNote(exerciseNoteFor?.id, text)}');
  expect(LOGGER).toContain("onRemove={() => handleSaveExerciseNote(exerciseNoteFor?.id, '')}");
  // The page does not swipe to another exercise under the open sheet.
  expect(LOGGER.slice(LOGGER.indexOf('const exerciseSwipeBlocked'), LOGGER.indexOf('const exerciseSwipe ='))).toContain('!!exerciseNoteFor');
});

test('the Guide shows it, in a workout and outside one', () => {
  expect(read('screens/WorkoutExerciseDetailScreen.js')).toMatch(/keptNote=\{keptNote\}/);
  expect(read('components/workout/exerciseDetail/GuideBody.js')).toMatch(/label="Your note" text=\{keptNote\}/);
});

test('the note\'s words never go to the error log', () => {
  expect(read('hooks/useExerciseNote.js')).not.toMatch(/logError\([^)]*\b(note|text)\b/);
});
