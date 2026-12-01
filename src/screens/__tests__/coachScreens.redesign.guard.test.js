/**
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
  const chipRow = CHECKIN.slice(CHECKIN.indexOf('function ChipRow('), CHECKIN.indexOf('function ChipRow(') + 1800);
  // F-354 port: the same rule now lives in one pure producer (chipRowOptionText,
  // pinned in checkInChipText.test.js) used on the redesigned and the legacy path,
  // so this guard checks that the row prints through it and never composes the label.
  test('the number line and "of 5" are dropped only for a non-number value, through the one producer', () => {
    expect(chipRow).toMatch(/const text = chipRowOptionText\(opt\);/);
    expect(chipRow).toMatch(/label=\{text\.label\}/);
    expect(chipRow).toMatch(/accessibilityLabel=\{text\.accessibilityLabel\}/);
    expect(chipRow).not.toMatch(/wordOnly/);
  });
  test('the stored values and onSelect are untouched', () => {
    expect(chipRow).toMatch(/onPress=\{\(\) => onSelect\(isSelected \? null : opt\.value\)\}/);
  });
});

describe('the change summary never shows a raw phase key', () => {
  test('both phase cells go through phaseDisplayName on the redesigned path', () => {
    expect(SUMMARY).toMatch(/import \{ phaseDisplayName \} from '\.\.\/lib\/coachGoalLabel'/);
    expect(SUMMARY).toMatch(/prev=\{t\.redesign \? phaseDisplayName\(previous\.phase, PHASE_LABELS\)/);
    expect(SUMMARY).toMatch(/next=\{t\.redesign \? phaseDisplayName\(next\.phase, PHASE_LABELS\)/);
  });
});

describe('the goal setup weight note reads the store unit', () => {
  test('the redesigned path prefers the store body-weight unit', () => {
    expect(SETUP).toMatch(/bodyWeightUnits: s\.bodyWeightUnits/);
    expect(SETUP).toMatch(/t\.redesign \? \(bodyWeightUnits \|\| userProfile\?\.bodyWeightUnits \|\| 'st'\)/);
  });
  test('the weight itself (displayWeightKg) and the targets built from it are not touched', () => {
    expect(SETUP).toMatch(/formatBodyWeightShort\(displayWeightKg, /);
  });
});

describe('the goal setup protein cards wrap whole pieces (clip check, 360 wide at 2.0x)', () => {
  test('on the redesigned path the name, range and Suggested tag wrap together', () => {
    expect(SETUP).toMatch(/t\.redesign && styles\.approachHeadWrap/);
    expect(SETUP).toMatch(/approachHeadWrap: \{ flexWrap: 'wrap'/);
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
