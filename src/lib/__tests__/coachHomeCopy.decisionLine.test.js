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
    expect(decisionNumbersLine(d, { suppressed: false })).toBe(`Calorie target ${signedEnergyChange(150)} \u00B7 Next week: 1 more set for each muscle that can take it`);
    const down = decision({ volumeSignal: -2, adjustments: { calories: { change: -100 } } });
    expect(decisionNumbersLine(down, { suppressed: false })).toBe(`Calorie target ${signedEnergyChange(-100)} \u00B7 Pull back 2 sets per muscle group`);
  });

  test('training moves while the calories do not', () => {
    expect(decisionNumbersLine(decision({ volumeSignal: 1 }), { suppressed: false })).toBe('Calorie target unchanged \u00B7 Next week: 1 more set for each muscle that can take it');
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
    expect(SCREEN).toMatch(/decisionNumbersLine\(drawn\(latestDecision\), \{ suppressed, energyUnit \}\)/);
    expect(SCREEN).toMatch(/\{decisionLine \? </);
  });
});

describe('decisionAsDrawn: Coach home names no step its decision screen does not make', () => {
  const { decisionAsDrawn, decisionVerdictLine } = require('../coachHomeCopy');
  const up = decision({ volumeSignal: 1 });
  test('a step the plan already takes reads as no change, on both lines', () => {
    const d = decisionAsDrawn(up, { offered: [] });
    expect(decisionNumbersLine(d, { suppressed: false })).toBe('Targets unchanged');
    expect(decisionVerdictLine(d, { suppressed: false, offered: [] })).toBe('No changes this week');
    const both = decisionAsDrawn(decision({ volumeSignal: 1, adjustments: { calories: { change: -100 } } }), { offered: ['calories'] });
    expect(decisionNumbersLine(both, { suppressed: false })).toBe(`Calorie target ${signedEnergyChange(-100)}`);
  });
  test('an offered, applied or turned down step, a pull back, Manual mode and a decision not drawn yet are untouched', () => {
    const cases = [[up, { offered: ['training'] }], [up, { offered: null }], [up, { offered: [], autonomy: 'manual' }], [decision({ volumeSignal: -1 }), { offered: [] }],
      [{ ...up, appliedAdjustments: { training: {} } }, { offered: [] }], [{ ...up, declinedAdjustments: { training: {} } }, { offered: [] }], [decision({ volumeSignal: 1, deloadSuggested: true }), { offered: [] }], [null, { offered: [] }]];
    for (const [d, ctx] of cases) expect(decisionAsDrawn(d, ctx)).toBe(d);
  });
});

describe('a review from an earlier week reads as history, with its date', () => {
  const { pastReviewLine } = require('../coachHomeCopy');
  const now = new Date(2026, 11, 25, 12).getTime();
  test('dated, undated and empty', () => {
    expect(pastReviewLine('Calorie target -100 kcal', { createdAt: new Date(2026, 11, 17, 9).getTime() }, now)).toBe('At your 17 Dec review: Calorie target -100 kcal');
    expect(pastReviewLine('Targets unchanged', {}, now)).toBe('At an earlier review: Targets unchanged');
    expect(pastReviewLine(null, { createdAt: now }, now)).toBeNull();
  });
  test('the Coach home uses it for any review that is not this week\'s', () => {
    const screen = fs.readFileSync(path.join(__dirname, '..', '..', 'screens', 'YouScreen.js'), 'utf8');
    expect(screen).toContain('const decisionLine = thisWeekDecision ? numbersLine : pastReviewLine(numbersLine, drawn(latestDecision), Date.now(), {');
  });
});

describe('the dated line under Hide numbers', () => {
  const { coverFigures } = require('../hideNumbers');
  test('the calorie figure goes, the direction and the date stay', () => {
    const said = coverFigures(true, 'At your 17 Dec review: Calorie target -100 kcal');
    expect(said).toMatch(/17 Dec/);
    expect(said).toMatch(/comes down/);
    expect(said).not.toMatch(/100/);
  });
  test('the same on a change still waiting', () => {
    const said = coverFigures(true, 'Proposed at your 17 Dec review, waiting for your answer: Calorie target -100 kcal');
    expect(said).toMatch(/17 Dec review, waiting for your answer/);
    expect(said).toMatch(/comes down/);
    expect(said).not.toMatch(/100/);
  });
});

// Device walk 2026-12-26: "At your 17 Dec review: Calorie target -100 kcal" read as a change made, while the review
// still offered Apply. The dated line now says where the change stands.
describe('the dated line says whether the change was made', () => {
  const { pastReviewLine } = require('../coachHomeCopy');
  const now = new Date(2026, 11, 26, 9).getTime();
  const weekStart = new Date(2026, 11, 14).getTime();
  const live = new Date(2026, 11, 21).getTime();
  const d = (extra = {}) => ({
    createdAt: new Date(2026, 11, 17, 9).getTime(), weekStart, adjustments: { calories: { change: -100 } }, ...extra,
  });
  const line = 'Calorie target -100 kcal';
  const said = (decision, ctx) => pastReviewLine(line, decision, now, { liveWeekStartMs: live, ...ctx });

  test('an Apply still offered: proposed and waiting', () => {
    expect(said(d(), { offered: ['calories'] })).toBe(`Proposed at your 17 Dec review, waiting for your answer: ${line}`);
  });
  test('no Apply drawn: proposed and not applied', () => {
    expect(said(d(), { offered: null })).toBe(`Proposed at your 17 Dec review, not applied: ${line}`);
  });
  test('turned down', () => {
    expect(said(d({ declinedAdjustments: { calories: { at: 1 } } }), { offered: ['calories'] }))
      .toBe(`Proposed at your 17 Dec review, you kept things as they were: ${line}`);
  });
  test('applied reads as before', () => {
    expect(said(d({ appliedAdjustments: { calories: { at: 1 } } }), { offered: ['calories'] })).toBe(`At your 17 Dec review: ${line}`);
  });
});
