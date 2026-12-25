/**
 * askForFeedback.entry.guard.test.js: where "Send to AI" sits and what it may do (founder 24 and 25 Dec 2026). Source
 * pins; the behaviour is in WorkoutSummaryScreen.pastSession.test.js and feedbackWorkout.test.js.
 */
const fs = require('fs');
const path = require('path');

const read = (p) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8').replace(/\r\n/g, '\n');
const SUMMARY = read('screens/WorkoutSummaryScreen.js');
const SHEET = read('components/SendToAiSheet.js');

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

test('the safety state is read again at the tap, before anything is copied, handed over, opened or shared, and nothing goes to a server or a model', () => {
  const press = SHEET.slice(SHEET.indexOf('async function send('), SHEET.indexOf('<BottomSheet visible'));
  const read_ = press.indexOf('readSafetyState(');
  expect(read_).toBeGreaterThan(0);
  for (const leaves of ['Clipboard.setStringAsync(', 'handToAndroidApp(', 'Linking.openURL(', 'shareElsewhere(']) {
    expect(press.indexOf(leaves)).toBeGreaterThan(read_);
  }
  expect(press.indexOf('if (!out.blocked)')).toBeLessThan(press.indexOf('Clipboard.setStringAsync('));
  expect(press).toContain('if (!out.blocked)');
  expect(SHEET.match(/Share\.share\(/g)).toHaveLength(1);
  expect(SHEET + read('lib/feedbackWorkout.js') + read('lib/askForFeedback/handOff.js')).not.toMatch(/fetch\(|supabase|functions\.invoke|https?:/);
  // The addresses live in one pure module, which only spells them: it calls nothing.
  expect(read('lib/askForFeedback/aiTargets.js')).not.toMatch(/fetch\(|supabase|functions\.invoke|import |require\(/);
});

test('body weight is off unless turned on in Settings, and is left out whenever it may not be offered', () => {
  const pref = read('lib/askForFeedback/bodyWeightPref.js');
  expect(pref).toContain("=== 'true'");
  expect(pref).not.toMatch(/supabase|setUserPref|database/);
  expect(SHEET).toContain('loaded.wantsBodyWeight && bodyWeightOffered({');
  expect(SHEET).not.toContain('Switch');
  const settings = read('screens/SettingsDataScreen.js');
  expect(settings).toContain('label="Include body weight in Send to AI"');
  expect(settings).toContain('const [sendBodyWeight, setSendBodyWeightState] = useState(false);');
  expect(settings).toContain('const figuresWithheld = withholdsFiguresWiderChain(useSafetyState(user?.id));');
});
