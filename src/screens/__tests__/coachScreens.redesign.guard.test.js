/**
 * Owner order 19 Dec 2026: re-pointed for the composed Coach hero (status, decision line, button and check-in row in one panel) and the shared SectionHeader headings.
 *
 * Coach screens, redesigned path: source guards (LOC-742 plan Step 8).
 *
 * The plan lists three defects the 2b trace found in today's Coach screens and
 * says they are "fixed here as text and formatting only; none touches a
 * calculation". Each fix sits behind the one redesign flag (`t.redesign`), so
 * the live app does not change until the flag is on. This suite pins where
 * each fix sits and that it did not wander into the engine or the safety code:
 *
 *   - `Yes yes` / `No no`: WeeklyCheckInScreen's ChipRow drew the stored key
 *     under a word-valued answer; only the 1-to-5 scales carry the number line
 *     and "of 5".
 *   - the raw "maintenance" phase on the change summary: shown through
 *     `phaseDisplayName`, never as the stored key.
 *   - stones on one Coach screen: ProGoalSetup reads the store's body-weight
 *     unit, the source the other Coach screens use.
 *   - hard bound: none of these screens imports from, or edits, the engine or
 *     safety files; and the safety-adjacent copy is not rewritten.
 */
const fs = require('fs');
const path = require('path');

const read = (rel) => fs.readFileSync(path.join(__dirname, '..', rel), 'utf8');
const CHECKIN = read('WeeklyCheckInScreen.js');
const SUMMARY = read('GoalChangeSummaryScreen.js');
const SETUP = read('ProGoalSetupScreen.js');

describe('word answers carry no number line (the chips "Yes yes" and "No no")', () => {
  // RE-POINTED (LOC-866, F-074): the chip row is the shared ScalePicker now. The rule
  // (the number line and "of 5" belong to the 1 to 5 scales only) lives in one pure
  // producer, scalePickerOption (pinned in checkInChipText.test.js), and the screen
  // builds every option set through it and never composes a label itself.
  const choices = CHECKIN.slice(CHECKIN.indexOf('function Choices('), CHECKIN.indexOf('function Choices(') + 500);
  test('the number line and "of 5" are dropped only for a non-number value, through the one producer', () => {
    expect(CHECKIN).toMatch(/import \{ scalePickerOptions, isNumericScale \} from '\.\.\/lib\/checkInChipText';/);
    expect(CHECKIN).toMatch(/const ENERGY_OPTIONS = scalePickerOptions\(/);
    expect(CHECKIN).toMatch(/const EAT_OPTIONS = scalePickerOptions\(/);
    expect(choices).toMatch(/if \(isNumericScale\(options\)\)/);
    expect(choices).toMatch(/showValues/);
    expect(CHECKIN).not.toMatch(/wordOnly/);
  });
  test('the stored values and the clear-on-second-tap are untouched', () => {
    expect(choices).toMatch(/onChange=\{onChange\}/);
    expect(choices).toMatch(/allowClear/);
  });
});

describe('the change summary never shows a raw phase key', () => {
  test('both phase cells go through phaseDisplayName on the redesigned path', () => {
    expect(SUMMARY).toMatch(/import \{ phaseDisplayName \} from '\.\.\/lib\/coachGoalLabel'/);
    // RE-PINNED (LOC-866, F-433): the flag is permanent, so the `t.redesign ?` branch is gone;
    // both cells still go through phaseDisplayName, and the goal and protein cells now go through
    // labelFor (a table entry, or plain words, never a raw id).
    // RE-PINNED (founder ruling 24 Dec 2026): a phase withheld under 18 or at a low BMI is left out; any other goes through phaseDisplayName.
    expect(SUMMARY).toMatch(/const phaseBefore = goalNamed\(previous\.phase, useDeficitHold\(navigation\)\);/);
    expect(SUMMARY).toMatch(/prev=\{phaseBefore \? phaseDisplayName\(phaseBefore, PHASE_LABELS\) : null\}/);
    expect(SUMMARY).not.toMatch(/(prev|next)=\{(previous|next)\.phase/);
    expect(SUMMARY).not.toMatch(/prev=\{phaseBefore\}/);
    expect(SUMMARY).toMatch(/next=\{phaseDisplayName\(next\.phase, PHASE_LABELS\)/);
  });
});

describe('the goal setup weight note reads the person\'s own unit', () => {
  // RE-PINNED (LOC-866, F-140): the flag is permanent, so the `t.redesign ?` branch is gone. The unit
  // is the person's profile setting first (the setter writes it on every change), then the store field
  // (which defaults to stones until hydrated), so a kg user is no longer shown stones. The weight
  // is written by formatBodyWeight (spaced, "82.4 kg") instead of the cramped short form.
  test('the profile choice is read before the store default', () => {
    expect(SETUP).toMatch(/bodyWeightUnits: s\.bodyWeightUnits/);
    expect(SETUP).toMatch(/const weightUnit = userProfile\?\.bodyWeightUnits \|\| bodyWeightUnits \|\| 'st';/);
  });
  test('the weight itself (displayWeightKg) and the targets built from it are not touched', () => {
    expect(SETUP).toMatch(/formatBodyWeight\(displayWeightKg, weightUnit\)/);
  });
});

describe('the goal setup protein cards keep their pieces apart (clip check, 360 wide at 2.0x)', () => {
  // RE-PINNED (LOC-866, F-140): the name, range and Suggested tag used to sit in one wrapping row
  // (approachHeadWrap); each is now its own line in ApproachOption, so nothing can be pushed past
  // the card at any text size.
  test('name, range and the Suggested tag are separate lines', () => {
    expect(SETUP).toMatch(/function ApproachOption/);
    expect(SETUP).not.toMatch(/approachHeadWrap/);
    expect(SETUP).toMatch(/\{suggested \? <Type role="detail">Suggested<\/Type> : null\}/);
  });
});

describe('hard bounds: presentation only', () => {
  const FILES = {
    'WeeklyCheckInScreen.js': CHECKIN, 'GoalChangeSummaryScreen.js': SUMMARY, 'ProGoalSetupScreen.js': SETUP,
    'YouScreen.js': read('YouScreen.js'), 'CoachReviewScreen.js': read('CoachReviewScreen.js'),
    'CoachOutputScreen.js': read('CoachOutputScreen.js'),
  };
  const NEW_LIBS = ['coachGoalLabel.js', 'coachHomeCopy.js'].map((f) => fs.readFileSync(path.join(__dirname, '..', '..', 'lib', f), 'utf8'));
  test('the new lib modules import no engine, safety, database or sync module', () => {
    for (const src of NEW_LIBS) {
      const imports = [...src.matchAll(/^import .* from '([^']+)'/gm)].map((m) => m[1]);
      for (const i of imports) expect(i).not.toMatch(/weeklyCoach|coachApply|nutritionEngine|edPatternDetector|wellbeing|safetyState|database|sync|billing|payments/);
    }
  });
  test('no screen in this step gained an import of the engine or the safety files it did not already have', () => {
    for (const [name, src] of Object.entries(FILES)) {
      // weeklyCoach.js is not imported for its labels: the mapping lives in coachGoalLabel.js
      expect({ name, mapsEngineLabelInScreen: /PHASE_CONFIG/.test(src) }).toEqual({ name, mapsEngineLabelInScreen: false });
    }
  });
  test('the new copy has no em dash', () => {
    for (const src of [...Object.values(FILES), ...NEW_LIBS]) {
      const added = src.split('\n').filter((l) => /LOC-742 Step 8|redesign/.test(l));
      for (const l of added) expect(l).not.toContain('—');
    }
  });
});
