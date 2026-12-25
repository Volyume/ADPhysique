// lead ruling 2026-12-23: text a person reads says "workout", not "session"; the wording pins below follow.
/**
 * F-087 (LOC-866, LOC-855 piece 9): Workout settings and Coaching settings.
 *
 * The register found: the "Calmer coaching" explainer as six inline bullets in one
 * paragraph beside the switch (with a missing full stop), jargon option names
 * ("Coached / Collaborative / Manual", "Automatic / Supportive / Precise", "Session
 * readiness check"), "On." / "Off." prefixes that repeat the switch, the session-length
 * description crushed beside five chips (maxWidth 180), the rest-timer stepper squeezing
 * its label, and one stepper writing "45s" under a minute and "1:30" over it.
 *
 * This pins, against the real helpers and the screen source (the screens pull in the live
 * store and native modules, the house convention is a source guard for layout):
 *   - every calm-mode fact is its own sentence with a full stop, none is a bullet inside a
 *     string, and every fact the old paragraph held is still there (safety copy);
 *   - plain option names, with the stored keys unchanged;
 *   - no "On." / "Off." prefix on the two switch descriptions;
 *   - the session-length control is on its own row (SettingsChoice) and the rest timer is a
 *     row with its stepper (LOC-970 reshaped both: bare numbers under one "Minutes" caption), with one m:ss duration format.
 * It fails on the code before this change (the lib files did not exist and the screens
 * carried the old strings).
 */
const fs = require('fs');
const path = require('path');

const read = (rel) => fs.readFileSync(path.resolve(__dirname, '..', rel), 'utf8');
const COACHING = read('SettingsCoachingScreen.js');
const WORKOUT = read('SettingsWorkoutScreen.js');

const {
  CALM_INTRO, CALM_FACTS, CALM_SAFETY_LINE, CALM_LIST_LEAD, calmFactLines,
  COACH_TONE_OPTIONS, COACH_AUTONOMY_OPTIONS, optionSub,
} = require('../../lib/coachingSettingsCopy');
const { formatRestSeconds } = require('../../lib/restDuration');

describe('F-087 Calmer coaching: one fact per sentence', () => {
  test('every fact ends in a full stop and none carries an inline bullet or line break', () => {
    expect(CALM_FACTS.length).toBeGreaterThanOrEqual(6);
    for (const fact of CALM_FACTS) {
      expect(fact).toMatch(/\.$/);
      expect(fact).not.toMatch(/[•\n]/);
    }
    expect(CALM_INTRO).not.toMatch(/[•\n]/);
    expect(CALM_INTRO).toMatch(/\.$/);
    expect(CALM_SAFETY_LINE).toMatch(/\.$/);
  });

  test('the old paragraph held these facts and every one is still said (safety copy kept)', () => {
    const all = [CALM_INTRO, ...calmFactLines()].join(' ');
    for (const fact of [
      'Your plan, your numbers and your weight figures do not change.',
      'Hides your Community counts, presence, group boards and challenge board from other members',
      'Stops new automatic posts from your workouts',
      'Posts already on the feed stay',
      'Stops reminders to come back, and keeps the monthly recap neutral',
      'Switches off photo prompts, comparisons and share cards',
      'Turns the PR vibration into a plain tap',
      "Quietens Home's comparison prompts",
      'The safety limits on calories and training load are always on, in both modes.',
    ]) {
      expect(all).toContain(fact);
    }
    expect(calmFactLines()[0]).toBe(CALM_LIST_LEAD);
    expect(calmFactLines().slice(-1)[0]).toBe(CALM_SAFETY_LINE);
  });

  test('the screen draws the lines through the helper, not one string with bullets', () => {
    // Re-pinned 2026-12-20: founder-approved presentation change (the list sits in a closed collapsible; the safety line stays visible under the switch).
    expect(COACHING).toMatch(/calmFactLines\(\)\.slice\(0, -1\)\.map/);
    expect(COACHING).toMatch(/title="What calmer coaching changes"/);
    expect(COACHING).toMatch(/calmFactLines\(\)\[calmFactLines\(\)\.length - 1\]/);
    expect(COACHING).not.toMatch(/\\n\\u2022/);
    expect(COACHING).not.toMatch(/Calmer coaching:\\n/);
  });
});

describe('F-087 plain option names, stored keys unchanged', () => {
  test('tone and autonomy keep their keys and lose the jargon names', () => {
    expect(COACH_TONE_OPTIONS.map((o) => o.key)).toEqual(['automatic', 'supportive', 'precise']);
    // RE-PINNED (LOC-876 s5 / F-121): "Apply for me" is retired (nothing applies
    // without a tap); a stored 'coached' still reads as 'collaborative'.
    expect(COACH_AUTONOMY_OPTIONS.map((o) => o.key)).toEqual(['collaborative', 'manual']);
    const labels = [...COACH_TONE_OPTIONS, ...COACH_AUTONOMY_OPTIONS].map((o) => o.label).join('|');
    expect(labels).not.toMatch(/Automatic|Supportive|Precise|Coached|Collaborative|Manual/);
    for (const o of [...COACH_TONE_OPTIONS, ...COACH_AUTONOMY_OPTIONS]) {
      expect(o.label.length).toBeLessThanOrEqual(14); // one line in a three-way picker
    }
  });

  test('the chosen option carries one sentence, shown once, and an unknown key falls back to the default', () => {
    expect(optionSub(COACH_AUTONOMY_OPTIONS, 'manual')).toBe('Your coach shows each change and the reason. You make the change yourself.');
    expect(optionSub(COACH_AUTONOMY_OPTIONS, 'nonsense')).toBe("Your coach puts the week's changes together. One tap on Apply makes them. Anything safety-related waits for you to confirm each change.");
    expect(optionSub(COACH_TONE_OPTIONS, 'nonsense')).toBe(COACH_TONE_OPTIONS[0].sub);
    // The screen shows the chosen sentence in SettingsChoice and never the full set.
    expect(COACHING).toMatch(/sub=\{optionSub\(COACH_TONE_OPTIONS, coachTone\)\}/);
    expect(COACHING).toMatch(/sub=\{optionSub\(COACH_AUTONOMY_OPTIONS, autonomyChoiceKey\(coachAutonomy\)\)\}/); // LOC-876 F-121
  });

  test('the readiness row is renamed and the switch descriptions no longer start "On." or "Off."', () => {
    expect(COACHING).not.toContain('Session readiness check');
    expect(COACHING).toContain('label="Questions before a workout"');
    expect(COACHING).not.toMatch(/'Off\. /);
    expect(COACHING).not.toMatch(/'On\. /);
    // The consequence sentences themselves are kept.
    expect(COACHING).toContain('Workouts start straight away.');
    expect(COACHING).toContain('Poor sleep or heavy soreness can ease that workout');
  });
});

describe('F-087 Workout settings: controls on their own row, one duration format', () => {
  test('session length keeps its own row (SettingsChoice) and the rest timer is a row with its stepper, not a chip box beside the text', () => {
    expect(WORKOUT).toMatch(/<SettingsChoice\s+label="Workout length"/);
    // LOC-970 (D12, owner page 06): the rest timer is a SettingRow, the stepper at its right at normal text and
    // under its sentence at large text (SettingRow restacks a control at the pairing switch), so it is no longer a
    // SettingsChoice block. What F-087 guarded stays: no 180 dp cap on the words, and the stepper is the row's
    // rightElement (SettingRow stacks it under the words at large text), so the words keep the width.
    expect(WORKOUT).toMatch(/rightElement=\{\s*<NumericStepper/);
    expect(WORKOUT).toMatch(/<SettingRow\s+icon="time-outline"\s+label="Default rest timer"/);
    expect(WORKOUT).not.toMatch(/<SettingsChoice\s+label="Default rest timer"/);
    expect(WORKOUT).not.toMatch(/maxWidth:\s*180/);
    // LOC-970: the buttons show the bare number and one "Minutes" caption names the unit (was `${min} min` on each).
    // RE-PINNED 2026-12-20 (third-round X-032): session length is one ChipRow whose chips read "30 min" etc. (the unit sits in each chip).
    expect(WORKOUT).toMatch(/<ChipRow/);
  });

  test('the rest duration is always minutes and seconds', () => {
    expect(formatRestSeconds(45)).toBe('0:45');
    expect(formatRestSeconds(30)).toBe('0:30');
    expect(formatRestSeconds(90)).toBe('1:30');
    expect(formatRestSeconds(600)).toBe('10:00');
    expect(formatRestSeconds(undefined)).toBe('1:30'); // the 90 s default
    expect(WORKOUT).not.toMatch(/\$\{s\}s/);
  });
});

// Usability round two (Y10-001): at large text each stepper row puts its label above the stepper (SettingRow stackControl),
// so "Bar weight" is not cut by the stepper and "Default rest timer" is not squeezed to a word a line. Source guard (the house
// convention for layout); the frame was looked at at 412 and font scale 2.0.
describe('Y10-001 stepper rows stack at large text', () => {
  test('both stepper rows (Bar weight, Default rest timer) pass stackControl from the large-text switch', () => {
    const rows = WORKOUT.split('<SettingRow').slice(1).filter((r) => /label="(Bar weight|Default rest timer)"/.test(r));
    expect(rows).toHaveLength(2);
    rows.forEach((r) => expect(r.slice(0, r.indexOf('rightElement'))).toContain('stackControl={stackedText}'));
  });
});

// 25 Dec 2026: the switch for the coach's words sits beside the coach's voice and writes the device-local choice.
describe("Coach's words", () => {
  test('the row, its switch and what the switch does', () => {
    expect(COACHING.indexOf('testID="coach-voice"')).toBeLessThan(COACHING.indexOf('label={WORDS_ROW_LABEL}'));
    expect(COACHING.indexOf('label={WORDS_ROW_LABEL}')).toBeLessThan(COACHING.indexOf('title="Workout readiness"'));
    expect(COACHING).toContain('sub={WORDS_ROW_SUB}');
    expect(COACHING).toContain('value={wordsOn}');
    expect(COACHING).toContain('await setCoachWordsOff(!value);');
    expect(COACHING).toContain('readCoachWords().then(({ off }) => { if (alive) setWordsOn(!off); });');
  });
});
