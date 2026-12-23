// lead ruling 2026-12-23: text a person reads says "workout", not "session"; the wording pins below follow.
/**
 * LOC-1091 (F-228, F-172): source guards for the wiring the unit tests cannot see.
 *  - SessionEdit is registered in every stack that registers WorkoutSummary (a summary opened from Train, Progress,
 *    Plans or Coach must still reach Edit session) and has its back label;
 *  - the session options menu offers Edit session, and Delete goes through the five-second Undo holder, never the
 *    immediate delete it used to call;
 *  - History offers "Log a past session" and hides sessions inside their Undo window;
 *  - the screen saves only through lib/sessionCorrection.js (no direct set write, no sync call of its own).
 */
const fs = require('fs');
const path = require('path');

const read = (p) => fs.readFileSync(path.join(__dirname, '..', '..', p), 'utf8');
const { expandSharedScreens } = require('../../navigation/expandSharedScreens');
// LOC-1026: shared routes are mounted by name, so the guard reads the expanded source, as the older source guards do.
const NAV = expandSharedScreens(read('navigation/RootNavigator.js'));
const HOOK = read('hooks/useSessionOptions.js');
const HISTORY = read('screens/WorkoutHistoryScreen.js');
const SCREEN = read('screens/SessionEditScreen.js');

test('every stack that registers WorkoutSummary registers SessionEdit next to it', () => {
  const summaries = (NAV.match(/name="WorkoutSummary"/g) || []).length;
  const edits = (NAV.match(/name="SessionEdit"/g) || []).length;
  expect(summaries).toBeGreaterThan(0);
  expect(edits).toBe(summaries);
  expect(read('navigation/backLabel.js')).toMatch(/SessionEdit: 'Edit workout'/);
});

test('the options menu offers Edit session and Delete runs through the Undo holder', () => {
  expect(HOOK).toMatch(/label: 'Edit workout'/);
  expect(HOOK).toMatch(/navigation\.navigate\('SessionEdit', \{ workoutId: workout\.id \}\)/);
  expect(HOOK).toMatch(/scheduleSessionDelete\(workout\.id/);
  expect(HOOK).toMatch(/variant: 'undo'/);
  expect(HOOK).toMatch(/cancelSessionDelete\(workout\.id\)/);
  // deleteWorkoutAndSets is called only inside the committed delete, never straight from the alert button
  const alertButton = HOOK.slice(HOOK.indexOf("style: 'destructive'"));
  expect(alertButton.slice(0, alertButton.indexOf('});'))).not.toMatch(/deleteWorkoutAndSets/);
});

test('History logs a past workout and hides sessions inside their Undo window', () => {
  expect(HISTORY).toMatch(/label="Log a past workout"/);
  expect(HISTORY).toMatch(/navigation\.navigate\('SessionEdit', \{ mode: 'log' \}\)/);
  expect(HISTORY).toMatch(/sessionOptions\.pendingDeletes\.has\(item\.workout\.id\)/);
});

test('the screen writes only through lib/sessionCorrection', () => {
  expect(SCREEN).toMatch(/applySessionCorrection\(/);
  expect(SCREEN).toMatch(/logPastWorkout\(/);
  expect(SCREEN).not.toMatch(/updateWorkoutSet|createWorkoutSet|deleteWorkoutSet|syncWorkout|updateWorkout\(/);
});

test('the set types the edit screen offers are the logger\'s own list, one module', () => {
  const types = require('../../lib/setTypes');
  const { SESSION_SET_TYPES } = require('../../lib/sessionCorrection');
  expect(SESSION_SET_TYPES).toBe(types.SET_TYPE_VALUES);
  expect(types.SET_TYPE_VALUES).toEqual(expect.arrayContaining(['straight', 'warmup', 'dropset', 'myo_reps', 'rest_pause', 'amrap']));
  // neither screen keeps a second hand-written list
  expect(read('screens/ActiveWorkoutScreen.js')).not.toMatch(/const SET_TYPE_OPTIONS\s*=/);
  expect(read('screens/ActiveWorkoutScreen.js')).toMatch(/from '\.\.\/lib\/setTypes'/);
  expect(SCREEN).toMatch(/from '\.\.\/lib\/setTypes'/);
  expect(read('lib/sessionCorrection.js')).not.toMatch(/'failure'/);
});
