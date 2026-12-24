/**
 * askForFeedback.entry.guard.test.js: where "Ask for feedback" sits and what it may do (founder 24 Dec 2026). Source
 * pins; the behaviour is in WorkoutSummaryScreen.pastSession.test.js and feedbackWorkout.test.js.
 */
const fs = require('fs');
const path = require('path');

const read = (p) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8').replace(/\r\n/g, '\n');
const SUMMARY = read('screens/WorkoutSummaryScreen.js');
const SHEET = read('components/AskForFeedbackSheet.js');

test('the action sits under Share workout, after Done, and only while the text may be built', () => {
  const footer = SUMMARY.slice(SUMMARY.indexOf('styles.footerStack}'));
  const at = ["accessibilityLabel=\"Done\"", 'summary-share-footer', '{canAskFeedback ? (', 'summary-ask-feedback'].map((s) => footer.indexOf(s));
  expect(at.every((i) => i > 0)).toBe(true);
  expect([...at].sort((a, b) => a - b)).toEqual(at);
  expect(SUMMARY).toMatch(/feedbackAvailable\(feedbackSafety, readOnly \? readOnlyExerciseData : exerciseData\)/);
});

test('it is never part of sharing the picture', () => {
  const from = SUMMARY.indexOf('const shareChoices = [];');
  const path_ = SUMMARY.slice(from, SUMMARY.indexOf('function handleShareBlock()'));
  expect(path_).toContain('handleShareFooter');
  expect(path_).not.toMatch(/[Ff]eedback/);
});

test('the safety state is read again at the press, before the share sheet opens, and nothing goes to a server or a model', () => {
  const press = SHEET.slice(SHEET.indexOf('async function share()'), SHEET.indexOf('const footer = ('));
  expect(press.indexOf('readSafetyState(')).toBeGreaterThan(0);
  expect(press.indexOf('Share.share(')).toBeGreaterThan(press.indexOf('readSafetyState('));
  expect(press).toContain('if (!out.blocked)');
  expect(SHEET + read('lib/feedbackWorkout.js')).not.toMatch(/fetch\(|supabase|functions\.invoke|https?:/);
});

test('body weight starts off each time and its switch is left out, not disabled', () => {
  expect(SHEET).toContain('useState(false)');
  expect(SHEET).toContain('setIncludeBodyWeight(false)');
  expect(SHEET).toContain('{offersBodyWeight && !blocked ? (');
  expect(SHEET.match(/<SwitchRow[^>]*>/)[0]).not.toContain('disabled');
});
