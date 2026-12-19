/**
 * The Coach home's decision line (owner order 19 Dec 2026): one line stating the latest decision in numbers,
 * read from the saved decision, worded as the decision screen words it, and ABSENT whenever the state is not
 * known to be clear (calm mode, an open ED flag, a positive screening score, a failed read, an ED-pattern
 * lockout on the decision itself). Presentation only: nothing here reads, stores or recomputes a target.
 */
const fs = require('fs');
const path = require('path');
const { decisionNumbersLine } = require('../coachHomeCopy');
const { signedEnergyChange } = require('../coachApplyView');

const decision = (over = {}) => ({
  weekStart: 1,
  deloadSuggested: false,
  volumeSignal: 0,
  adjustments: { calories: { change: 0 }, training: { signal: 'hold' } },
  heldDecisions: [],
  ...over,
});

describe('decisionNumbersLine', () => {
  test('no change at all reads "Targets unchanged"', () => {
    expect(decisionNumbersLine(decision(), { suppressed: false })).toBe('Targets unchanged');
  });

  test('a calorie change and a training change read as the decision screen words them', () => {
    const d = decision({ volumeSignal: 1, adjustments: { calories: { change: 150 } } });
    expect(decisionNumbersLine(d, { suppressed: false })).toBe(`Calorie target ${signedEnergyChange(150)} \u00B7 Add 1 set to each muscle group`);
    const down = decision({ volumeSignal: -2, adjustments: { calories: { change: -100 } } });
    expect(decisionNumbersLine(down, { suppressed: false })).toBe(`Calorie target ${signedEnergyChange(-100)} \u00B7 Pull back 2 sets per muscle group`);
  });

  test('training moves while the calories do not', () => {
    expect(decisionNumbersLine(decision({ volumeSignal: 1 }), { suppressed: false })).toBe('Calorie target unchanged \u00B7 Add 1 set to each muscle group');
    expect(decisionNumbersLine(decision({ deloadSuggested: true }), { suppressed: false })).toBe('Calorie target unchanged \u00B7 Recovery week suggested');
  });

  test('the figure is the decision screen formatter, in the chosen energy unit', () => {
    for (const unit of ['kcal', 'kJ']) {
      for (const change of [150, -628]) {
        const line = decisionNumbersLine(decision({ adjustments: { calories: { change } } }), { suppressed: false, energyUnit: unit });
        expect(line).toContain(signedEnergyChange(change, unit));
      }
    }
  });

  test('suppressed (calm mode, an open ED flag, a positive screening score, a failed or unsettled read) draws no line', () => {
    const d = decision({ volumeSignal: 1, adjustments: { calories: { change: 150 } } });
    expect(decisionNumbersLine(d, { suppressed: true })).toBeNull();
    // Suppressed is the default: nothing is stated until the state is known to be clear.
    expect(decisionNumbersLine(d)).toBeNull();
  });

  test('a decision carrying an ED-pattern lockout draws no line even when the screen is not suppressed', () => {
    const d = decision({ volumeSignal: 1, adjustments: { calories: { change: 150 } }, heldDecisions: [{ type: 'ed_pattern_lockout' }] });
    expect(decisionNumbersLine(d, { suppressed: false })).toBeNull();
  });

  test('no decision, no line', () => {
    expect(decisionNumbersLine(null, { suppressed: false })).toBeNull();
    expect(decisionNumbersLine(undefined, { suppressed: false })).toBeNull();
  });
});

describe('YouScreen wiring', () => {
  const SCREEN = fs.readFileSync(path.join(__dirname, '..', '..', 'screens', 'YouScreen.js'), 'utf8');
  test('the line is built from the same `suppressed` verdict as the status verdict, and never on its own', () => {
    expect(SCREEN).toMatch(/const suppressed = !coachReadiness \|\| !!coachReadiness\.edSuppressed \|\| loadError;/);
    expect(SCREEN).toMatch(/decisionNumbersLine\(latestDecision, \{ suppressed, energyUnit \}\)/);
    expect(SCREEN).toMatch(/\{decisionLine \? </);
  });
});
