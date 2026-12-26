/**
 * coachGoalLabel (LOC-742 Step 8, review item 47 and note 2): the decision
 * screen shows the goal under the name the person chose ("Build muscle (lean
 * gain)"), where the engine prints its own phase word ("Lean bulk",
 * weeklyCoach.js PHASE_CONFIG). The mapping is at display only: this suite
 * pins that the displayed label is the mapped one, that the engine's word is
 * not changed or renamed in place, and that the table stays in step with the
 * engine's own. weeklyCoach.js is read, never edited.
 */
const fs = require('fs');
const path = require('path');
const {
  ENGINE_PHASE_LABELS, goalNameForPhaseKey, goalNameForNutritionKey, goalLabelForEngineLabel, displayWeekLabel, phaseDisplayName,
} = require('../coachGoalLabel');
const { TRAINING_PHASES, PHASE_LABELS } = require('../coachingGoals');

const ENGINE = fs.readFileSync(path.join(__dirname, '..', 'weeklyCoach.js'), 'utf8');

describe('the engine table this mapping reads', () => {
  const block = ENGINE.slice(ENGINE.indexOf('const PHASE_CONFIG = {'), ENGINE.indexOf('};', ENGINE.indexOf('const PHASE_CONFIG = {')));
  const engineLabels = Object.fromEntries([...block.matchAll(/(\w+):\s*\{\s*label:\s*'([^']+)'/g)].map((m) => [m[1], m[2]]));

  test('every engine phase key has the label this module expects (drift fails here)', () => {
    expect(Object.keys(engineLabels).sort()).toEqual(['maint', 'mild_bulk', 'mild_cut', 'mod_bulk', 'recomp']);
    for (const [key, label] of Object.entries(engineLabels)) expect(ENGINE_PHASE_LABELS[key]).toBe(label);
  });

  test('every coaching phase key a person can pick resolves to an engine label', () => {
    for (const p of TRAINING_PHASES) expect({ phase: p.value, label: typeof ENGINE_PHASE_LABELS[p.coachingPhaseKey] }).toEqual({ phase: p.value, label: 'string' });
  });

  test('the engine still prints "Lean bulk" for the lean gain phase (the engine value is unchanged)', () => {
    expect(engineLabels.mild_bulk).toBe('Lean bulk');
    expect(ENGINE).toMatch(/weekLabel,?\s*\n/);
  });
});

describe('goalLabelForEngineLabel', () => {
  test('"Lean bulk" is shown as the lean gain goal\'s own name', () => {
    expect(goalLabelForEngineLabel('Lean bulk', 'lean_gain')).toBe('Build muscle (lean gain)');
    expect(goalLabelForEngineLabel('Lean bulk', 'lean_gain')).toBe(PHASE_LABELS.lean_gain);
  });
  test('each goal that the engine words differently takes the person\'s own name', () => {
    expect(goalLabelForEngineLabel('Lean bulk', 'bulk')).toBe(PHASE_LABELS.bulk);
    expect(goalLabelForEngineLabel('Lean bulk', 'weak_point')).toBe(PHASE_LABELS.weak_point);
    expect(goalLabelForEngineLabel('Mild cut', 'cut')).toBe(PHASE_LABELS.cut);
    expect(goalLabelForEngineLabel('Maintenance', 'maintain')).toBe(PHASE_LABELS.maintain);
    expect(goalLabelForEngineLabel('Hold muscle, lose fat', 'recomp')).toBe(PHASE_LABELS.recomp);
  });
  // RE-POINTED (lead ruling 2026-12-24): the engine's own word is never printed; the stored phase key names the decision.
  test('an older decision is named by the phase it was made under, never by the current one', () => {
    expect(goalLabelForEngineLabel('Mild cut', 'lean_gain')).toBe(PHASE_LABELS.cut);
    expect(goalLabelForEngineLabel('Lean bulk', 'lean_gain', 'mod_bulk')).toBe(PHASE_LABELS.bulk);
    expect(goalLabelForEngineLabel('Lean bulk', 'cut', 'mild_bulk')).toBe(PHASE_LABELS.lean_gain);
  });
  test('a week the engine did not judge stores "maint" beside the real label, and the label wins', () => {
    expect(goalLabelForEngineLabel('Mild cut', 'cut', 'maint')).toBe(PHASE_LABELS.cut);
  });
  test('no phase or an unknown phase says what is certain; a label the engine does not use, or an empty one, is unchanged', () => {
    // "Lean bulk" covers the slow and the fast gain, so with nothing to tell them apart only the shared part is said.
    expect(goalLabelForEngineLabel('Lean bulk', null)).toBe('Build muscle');
    expect(goalLabelForEngineLabel('Lean bulk', 'not_a_phase')).toBe('Build muscle');
    expect(goalLabelForEngineLabel('Contest prep', 'cut')).toBe('Contest prep');
    expect(goalLabelForEngineLabel('', 'lean_gain')).toBe('');
  });
});

describe('one name for one goal, from either stored key', () => {
  test('a coaching key and a nutrition key of the same phase give the same name', () => {
    for (const p of TRAINING_PHASES) {
      expect(goalNameForPhaseKey(p.coachingPhaseKey, p.value)).toBe(p.label);
      expect(goalNameForNutritionKey(p.nutritionKey, p.value)).toBe(p.label);
    }
  });
  test('the fast cut, which no phase has, keeps its own nutrition name', () => {
    expect(goalNameForNutritionKey('aggressive_cut', 'cut', 'Lose weight (fast)')).toBe('Lose weight (fast)');
  });
  test('an unknown key reads as words, no key as nothing', () => {
    expect(goalNameForPhaseKey('some_new_phase')).toBe('Some new phase');
    expect(goalNameForPhaseKey(null)).toBeNull();
  });
});

describe('displayWeekLabel', () => {
  test('maps the goal part of "Week 3 · Lean bulk" and keeps the rest', () => {
    expect(displayWeekLabel('Week 3 · Lean bulk', 'lean_gain')).toBe('Week 3 · Build muscle (lean gain)');
  });
  test('a label not in that shape is returned as it came', () => {
    expect(displayWeekLabel('Week 3', 'lean_gain')).toBe('Week 3');
    expect(displayWeekLabel(undefined, 'lean_gain')).toBeUndefined();
  });
  test('the input string is not touched (strings are immutable, the saved output keeps the engine word)', () => {
    const saved = Object.freeze({ weekLabel: 'Week 3 · Lean bulk' });
    displayWeekLabel(saved.weekLabel, 'lean_gain');
    expect(saved.weekLabel).toBe('Week 3 · Lean bulk');
  });
});

describe('the decision screen draws the mapped label at display only', () => {
  const SCREEN = fs.readFileSync(path.join(__dirname, '..', '..', 'screens', 'CoachOutputScreen.js'), 'utf8');
  test('it maps through displayWeekLabel, on the redesigned path, from the person\'s own phase', () => {
    expect(SCREEN).toMatch(/import \{ displayWeekLabel \} from '\.\.\/lib\/coachGoalLabel'/);
    // RE-POINTED (LOC-866, F-135): the redesign flag is permanent, so the `t.redesign ? ... : weekLabel` branch is
    // gone; the week line (DecisionEyebrow) always draws the mapped label.
    // RE-POINTED (founder ruling, 26 Dec 2026): decisionWeekLine puts the block's week where the goal's count of weeks was.
    expect(SCREEN).toMatch(/weekLine=\{\[decisionWeekLine\(displayWeekLabel\(weekLabel, userProfile\?\.trainingPhase, shown\.goalPhase\), output\.blockWeek\), decisionWeekRange\(weekStart\)\]\.filter\(Boolean\)\.join\(' · '\)\}/);
    expect(SCREEN).not.toMatch(/t\.redesign \?/);
  });
  test('it never writes the mapped label back into the output', () => {
    expect(SCREEN).not.toMatch(/weekLabel\s*=\s*displayWeekLabel/);
    expect(SCREEN).not.toMatch(/weekLabel:\s*displayWeekLabel/);
  });
});

describe('phaseDisplayName (the change summary\'s raw "maintenance")', () => {
  test('a known phase value takes its table label', () => {
    expect(phaseDisplayName('maintain', PHASE_LABELS)).toBe(PHASE_LABELS.maintain);
  });
  test('the old raw word "maintenance" reads as the maintain label, never raw', () => {
    expect(phaseDisplayName('maintenance', PHASE_LABELS)).toBe(PHASE_LABELS.maintain);
  });
  test('any other unknown key reads as plain words', () => {
    expect(phaseDisplayName('lean_gain_v2', PHASE_LABELS)).toBe('Lean gain v2');
    expect(phaseDisplayName(null, PHASE_LABELS)).toBe('');
  });
});
