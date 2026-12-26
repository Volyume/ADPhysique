/**
 * weightTrend.test.js — the pure derivation behind COMP-004's "Your trend".
 *
 * Locks the state ladder, the Class B colour caps (no 'act' on a body-weight
 * surface), the ED-flag neutralisation, and the maintenance-estimate gating.
 */
import { deriveWeightTrend, trendStateFor, ED_KEPT_INSIGHT } from '../weightTrend';
import { BODY_METRICS_FLAG_LINE } from '../bodyMetricsPolicy';

// Build n EWMA points spaced one day apart, oldest-first.
function series(n, startKg = 80) {
  const out = [];
  const base = Date.parse('2026-01-01T07:00:00Z');
  for (let i = 0; i < n; i++) {
    out.push({ weightKg: startKg, ewma: startKg, date: new Date(base + i * 86400000).toISOString() });
  }
  return out;
}

describe('trendStateFor', () => {
  test('maps entry counts to the state ladder', () => {
    expect(trendStateFor(0)).toBe(0);
    expect(trendStateFor(6)).toBe(1);
    expect(trendStateFor(7)).toBe(2);
    expect(trendStateFor(13)).toBe(2);
    expect(trendStateFor(14)).toBe(3);
    expect(trendStateFor(41)).toBe(3);
    expect(trendStateFor(42)).toBe(4);
  });
});

describe('deriveWeightTrend', () => {
  test('state 0 does not render', () => {
    expect(deriveWeightTrend({ ewmaData: [] }).render).toBe(false);
    expect(deriveWeightTrend({ ewmaData: series(0) }).state).toBe(0);
  });

  test('state 1 shows the 7-day prompt, no rate, no dot, no maintenance', () => {
    const vm = deriveWeightTrend({ ewmaData: series(4) });
    expect(vm.render).toBe(true);
    expect(vm.state).toBe(1);
    expect(vm.showRate).toBe(false);
    expect(vm.dot).toBeNull();
    expect(vm.maintenance).toBeNull();
    // The rung is 7 weigh-ins, with its denominator; it is the direction that waits (Body metrics draws a trend before).
    expect(vm.insight).toMatch(/^Not enough weigh-ins yet to show which way your weight is going: \d of 7\.$/);
  });

  // Closing review B1 (D214 addendum 10): under an open ED flag a count over
  // weighing is a compliance count (addendum 7, question 12), so the state-1
  // line is the kept line and names no count.
  test('state 1 under an open ED flag never prints the weigh-in count', () => {
    const vm = deriveWeightTrend({ ewmaData: series(3), edFlagOpen: true });
    expect(vm.state).toBe(1);
    // RE-POINTED (D228 addendum Q2-A, 2026-10-15): the kept line is the one
    // Body metrics prints, "Your weigh-ins are kept here.".
    expect(vm.insight).toBe(BODY_METRICS_FLAG_LINE);
    expect(vm.insight).toBe('Your weigh-ins are kept here.');
    expect(vm.insight).not.toMatch(/\d of 7|weigh-ins:/);
  });

  test('state 2 builds the estimate when confidence is insufficient', () => {
    const vm = deriveWeightTrend({
      ewmaData: series(10),
      weeklyChange: 0.1,
      adaptiveBurn: { confidence: 'insufficient_data', adjustedTDEE: 0, weeks: 1 },
    });
    expect(vm.state).toBe(2);
    expect(vm.dot).toBe('neutral');
    expect(vm.maintenance).toEqual({ building: true });
    expect(vm.showRate).toBe(false);
  });

  test('state 3 on-track: inside band reads onTrack with the calm hold line', () => {
    const vm = deriveWeightTrend({
      ewmaData: series(20),
      weeklyChange: -0.45,
      adaptiveBurn: {
        confidence: 'medium', adjustedTDEE: 2450, weeks: 3,
        actualKgPerWeek: -0.45, expectedKgPerWeek: -0.5,
      },
    });
    expect(vm.state).toBe(3);
    expect(vm.dot).toBe('onTrack');
    expect(vm.insight).toBe('Moving at the planned rate. Your calorie target stays the same.'); // census 0.10: the coach verdict's own words
    expect(vm.showRate).toBe(true);
    expect(vm.weeklyChange).toBe(-0.45);
    expect(vm.maintenance.kcal).toBe(2450);
    expect(vm.maintenance.label).toMatch(/Firming up/);
  });

  test('diverging trend caps at watch, never act (Class B: no red on weight)', () => {
    const vm = deriveWeightTrend({
      ewmaData: series(30),
      weeklyChange: 0.6,
      adaptiveBurn: {
        confidence: 'medium', adjustedTDEE: 2600, weeks: 4,
        actualKgPerWeek: 0.6, expectedKgPerWeek: -0.5, // way above plan
      },
    });
    expect(vm.dot).toBe('watch');
    expect(vm.dot).not.toBe('act');
    expect(vm.insight).toMatch(/^Moving (faster|slower) than planned\. Nothing to change yet\.$/); // census 0.10, sign-aware
    expect(vm.insight).toMatch(/nothing to change yet/i);
  });

  test('high confidence at 42+ entries uses the unqualified label', () => {
    const vm = deriveWeightTrend({
      ewmaData: series(50),
      weeklyChange: -0.5,
      adaptiveBurn: {
        confidence: 'high', adjustedTDEE: 2400, weeks: 7,
        actualKgPerWeek: -0.5, expectedKgPerWeek: -0.5,
      },
    });
    expect(vm.state).toBe(4);
    // Re-anchored under RD6-8 (D97-25): the label names the assumed
    // intake when no diary evidence informed the estimate.
    expect(vm.maintenance.label).toBe('From 7 weeks of weigh-ins, assuming you ate to target');
  });

  // RE-POINTED (D228 addendum Q2-A, founder 2026-10-15, "Go as recommended"):
  // under an open flag the Analytics body pillar no longer prints a direction
  // word ("rising", "drifting down", "broadly stable"); it reads the same
  // figure-free line Body metrics reads, whatever the rate.
  test('ED flag open: the Body metrics line, no direction word, no rate, no maintenance, no dot', () => {
    const base = {
      ewmaData: series(30),
      adaptiveBurn: { confidence: 'high', adjustedTDEE: 2400, weeks: 4, actualKgPerWeek: 0.6, expectedKgPerWeek: -0.5 },
      edFlagOpen: true,
    };
    const rising = deriveWeightTrend({ ...base, weeklyChange: 0.3 });
    expect(rising.dot).toBeNull();
    expect(rising.showRate).toBe(false);
    expect(rising.maintenance).toBeNull();
    expect(rising.insight).toBe(BODY_METRICS_FLAG_LINE);
    expect(deriveWeightTrend({ ...base, weeklyChange: 0.15 }).insight).toBe(BODY_METRICS_FLAG_LINE);

    const falling = deriveWeightTrend({ ...base, weeklyChange: -0.3 });
    expect(falling.insight).toBe(BODY_METRICS_FLAG_LINE);

    const stable = deriveWeightTrend({ ...base, weeklyChange: 0.01 });
    expect(stable.insight).toBe(BODY_METRICS_FLAG_LINE);
    // no numbers and no direction leak into ED-flag copy
    for (const vm of [rising, falling, stable]) {
      expect(vm.insight).not.toMatch(/\d|rising|drifting|stable|slightly|down|up/i);
    }
    expect(ED_KEPT_INSIGHT).toBe(BODY_METRICS_FLAG_LINE);
  });

  // COMP-026 (B): the step-trend line.
  describe('step-trend line', () => {
    const base = {
      ewmaData: series(30),
      weeklyChange: 0.1,
      adaptiveBurn: { confidence: 'high', adjustedTDEE: 2400, weeks: 4, actualKgPerWeek: 0.6, expectedKgPerWeek: -0.5 },
    };

    test('no stepTrend (or not applied) shows no line', () => {
      expect(deriveWeightTrend(base).stepTrendLine).toBeNull();
      expect(deriveWeightTrend({ ...base, stepTrend: { applied: false, direction: 1 } }).stepTrendLine).toBeNull();
    });

    test('applied + up direction shows the faster-update line', () => {
      const vm = deriveWeightTrend({ ...base, stepTrend: { applied: true, direction: 1 } });
      expect(vm.stepTrendLine).toMatch(/movement has risen/i);
      expect(vm.stepTrendLine).not.toMatch(/\d/); // no numbers
      expect(vm.stepTrendLine).not.toMatch(/step/i); // never a steps->kcal implication
    });

    test('applied + down direction shows the settling-sooner line', () => {
      const vm = deriveWeightTrend({ ...base, stepTrend: { applied: true, direction: -1 } });
      expect(vm.stepTrendLine).toMatch(/moving less/i);
    });

    test('suppressed entirely under an open ED flag, even when applied', () => {
      const vm = deriveWeightTrend({ ...base, edFlagOpen: true, stepTrend: { applied: true, direction: -1 } });
      expect(vm.stepTrendLine).toBeUndefined(); // ED branch returns before the line is built
    });
  });
});

describe('C6 RD6-8 (D97-25): the maintenance label states its intake basis', () => {
  const { deriveWeightTrend } = require('../weightTrend');
  const entries = Array.from({ length: 49 }, (_, i) => ({ weight: 80 - i * 0.02, date: `d${i}` }));
  const burn = { confidence: 'high', weeks: 7, adjustedTDEE: 2450, actualKgPerWeek: -0.2, expectedKgPerWeek: -0.25 };

  test('with 5+ logged days the label credits the food diary', () => {
    const vm = deriveWeightTrend({ ewmaData: entries, weeklyChange: -0.2, adaptiveBurn: burn, intakeDaysLogged: 6 });
    expect(vm.maintenance.label).toBe('From 7 weeks of weigh-ins and your logged food');
  });

  test('below the coach evidence bar the label admits the assumption', () => {
    const vm = deriveWeightTrend({ ewmaData: entries, weeklyChange: -0.2, adaptiveBurn: burn, intakeDaysLogged: 2 });
    expect(vm.maintenance.label).toMatch(/assuming you ate to target$/);
    expect(vm.maintenance.label).not.toMatch(/weeks of data/);
  });
});


// S6-1 (progress-tab audit 2026-09-24, register D200): calm mode is a branch
// of the SHARED derivation, so every consumer (the Progress landing's Body
// pillar via useWeightTrend today) withholds the figure, the rate, the
// maintenance estimate and the dot without a screen-level gate of its own.
// The Photos pillar beside it and Body metrics itself already withhold under
// calm; this pins the Body pillar's view-model to the same rule.
describe('S6-1: calm mode withholds every figure in the shared derivation', () => {
  const { CALM_INSIGHT, CALM_INSIGHT_NONE } = require('../weightTrend');
  const fullBurn = { adjustedTDEE: 2400, confidence: 'high', weeks: 6, actualKgPerWeek: -0.3, expectedKgPerWeek: -0.35 };

  test.each([
    ['state 0, no weigh-ins', 0],
    ['state 1, four entries', 4],
    ['state 2, ten entries', 10],
    ['state 3, twenty entries', 20],
    ['state 4, fifty entries', 50],
  ])('%s: renders the calm line only, no figure, no rate, no maintenance, no dot', (_label, n) => {
    const vm = deriveWeightTrend({ ewmaData: series(n), weeklyChange: -0.3, adaptiveBurn: fullBurn, calm: true });
    expect(vm.render).toBe(true);
    expect(vm.calm).toBe(true);
    expect(vm.ewmaNow).toBeNull();
    expect(vm.showRate).toBe(false);
    expect(vm.showRaw).toBe(false);
    expect(vm.hasSparkline).toBe(false);
    expect(vm.maintenance).toBeNull();
    expect(vm.dot).toBeNull();
    expect(vm.weeklyChange).toBeUndefined();
    // RE-ANCHORED D214 addendum 4 (BM-17): with no weigh-in at all the calm
    // line promises rather than claims.
    expect(vm.insight).toBe(n === 0 ? CALM_INSIGHT_NONE : CALM_INSIGHT);
  });

  test('the calm lines carry no number and no prompt to weigh in', () => {
    [CALM_INSIGHT, CALM_INSIGHT_NONE].forEach((line) => {
      expect(line).not.toMatch(/\d/);
      expect(line).not.toMatch(/log|weigh in|record/i);
      expect(line).not.toMatch(/\u2014/);
    });
  });

  test('calm wins over an open ED flag and still reports the flag', () => {
    const vm = deriveWeightTrend({ ewmaData: series(20), weeklyChange: -0.6, calm: true, edFlagOpen: true });
    expect(vm.calm).toBe(true);
    expect(vm.edFlagOpen).toBe(true);
    expect(vm.ewmaNow).toBeNull();
    expect(vm.insight).toBe(CALM_INSIGHT);
  });

  test('calm omitted (every existing caller) is unchanged: state 3 still shows the figure and the rate', () => {
    const vm = deriveWeightTrend({ ewmaData: series(20), weeklyChange: -0.3, adaptiveBurn: fullBurn });
    expect(vm.calm).toBeUndefined();
    expect(vm.ewmaNow).toBe(80);
    expect(vm.showRate).toBe(true);
    expect(vm.weeklyChange).toBe(-0.3);
  });
});

describe('planVerdictLine: no coach verdict, the coach\'s own sentences', () => {
  const { planVerdictLine, deriveWeightTrend, coachVerdictInsight } = require('../weightTrend');
  const read = (rate, plannedRate, extra = {}) => planVerdictLine({
    twoWeek: { enough: true, ratePerWeek: rate, deltaKg: rate * 2 }, trendKg: 80, plannedRate, ...extra,
  });

  test.each([
    ['cut on plan', -0.35, -0.4, 'Moving at the planned rate.'],
    ['cut faster, within the safe rate', -0.6, -0.3, 'Moving faster than planned.'],
    ['cut slower', -0.05, -0.4, 'Moving slower than planned.'],
    ['cut going up', 0.3, -0.4, 'Moving slower than planned.'],
    ['gain on plan', 0.2, 0.2, 'Moving at the planned rate.'],
    ['gain faster', 0.6, 0.2, 'Moving faster than planned.'],
    ['gain slower', -0.1, 0.25, 'Moving slower than planned.'],
    ['maintenance on plan', 0.05, 0, 'Holding steady, as planned.'],
    ['maintenance up', 0.4, 0, 'Drifting up.'],
    ['maintenance down', -0.4, 0, 'Drifting down.'],
  ])('%s', (_name, rate, planned, expected) => {
    expect(read(rate, planned)).toBe(expected);
  });

  test('too little to read says what is still needed; nothing without a plan', () => {
    expect(planVerdictLine({ twoWeek: { enough: false, count: 3 }, trendKg: 80, plannedRate: -0.4 }))
      .toBe('Not enough weigh-ins yet to show which way your weight is going: 3 of 7.');
    expect(read(-0.3, null)).toBeNull();
  });

  test('loss faster than the safe rate is never judged, over two weeks or one', () => {
    expect(read(-0.8, -0.8)).toBeNull();
    expect(read(-0.3, -0.3, { weeklyChange: -1.3 })).toBeNull();
  });

  test('the on-target band is the weekly coach\'s own', () => {
    const source = require('fs').readFileSync(require.resolve('../weeklyCoach'), 'utf8');
    expect(source).toContain('Math.max(0.2 * Math.abs(phase.goalRatePct) + 0.05, 0.15)');
  });

  test('the shared derivation: the plan speaks only without a coach verdict', () => {
    const now = Date.UTC(2026, 8, 17, 12);
    const ewmaData = Array.from({ length: 30 }, (_, i) => ({ ewma: 84 - i * 0.05, date: now - (29 - i) * 86400000 }));
    const base = { ewmaData, weeklyChange: -0.35, plannedRate: -0.35, nowMs: now };
    const plain = deriveWeightTrend(base);
    expect(plain.insight).toBe('Moving at the planned rate.');
    expect(plain.planLine).toBe(plain.insight);
    const coachVerdict = { onTarget: false, direction: 1, goalPhase: 'mild_cut', at: now };
    const coached = deriveWeightTrend({ ...base, coachVerdict });
    expect(coached.insight).toBe(coachVerdictInsight(coachVerdict, now));
    expect(coached.planLine).toBeNull();
    expect(deriveWeightTrend({ ...base, edFlagOpen: true }).planLine).toBeUndefined();
    expect(deriveWeightTrend({ ...base, calm: true }).planLine).toBeUndefined();
  });
});

describe('one sentence on Progress and Body metrics (defect seen on c923a04af)', () => {
  const { deriveWeightTrend } = require('../weightTrend');
  const { weightVerdictLines } = require('../bodyMetricsDisplay');
  const { bodyweightSection } = require('../progress/progressHome');
  const now = Date.UTC(2026, 8, 17, 12);
  const series = (perDay) => Array.from({ length: 30 }, (_, i) => ({ ewma: 80 + i * perDay, date: now - (29 - i) * 86400000 }));
  const vmFor = (perDay, plannedRate, extra = {}) => deriveWeightTrend({ ewmaData: series(perDay), weeklyChange: perDay * 7, plannedRate, nowMs: now, ...extra });
  // Body metrics prints the plan (or coach) verdict and then the direction weightVerdictLines allows.
  const bodySentences = (vm) => {
    const said = weightVerdictLines(vm, vm.twoWeek, 'kg');
    return [said.verdict, said.direction].filter(Boolean).join(' ');
  };

  test.each([
    ['holding steady on a cut', 0, -0.4, 'Moving slower than planned.'],
    ['steady, inside the band of a small cut', -0.02, -0.25, 'Moving at the planned rate.'],
    ['steady on maintenance', 0, 0, 'Holding steady, as planned.'],
  ])('%s: the verdict alone, the same on both', (_n, perDay, planned, line) => {
    const vm = vmFor(perDay, planned);
    expect(bodyweightSection(vm, 'kg').line).toBe(line);
    expect(bodySentences(vm)).toBe(line);
  });

  test('a moving trend carries the same direction sentence after the verdict on both', () => {
    const vm = vmFor(-0.02 / 2 - 0.04, -0.35);
    const line = bodyweightSection(vm, 'kg').line;
    expect(line).toBe(bodySentences(vm));
    expect(line).toMatch(/^Moving at the planned rate\. Down .+ over the last 2 weeks, about .+ a week\.$/);
  });

  test("the coach's verdict stands alone on both, never beside a two-week direction", () => {
    const vm = vmFor(0, -0.4, { coachVerdict: { onTarget: false, direction: 1, goalPhase: 'mild_cut', at: now } });
    expect(bodyweightSection(vm, 'kg').line).toBe('Moving slower than planned.');
    expect(bodySentences(vm)).toBe('Moving slower than planned.');
  });

  test('no plan read (numbers hidden, under 18): no verdict', () => {
    expect(vmFor(0, null).verdictLine).toBeNull();
    expect(vmFor(0, -0.4, { calm: true }).verdictLine).toBeUndefined();
    expect(vmFor(0, -0.4, { edFlagOpen: true }).verdictLine).toBeUndefined();
  });
});

describe('the taking-shape weeks (7 to 13 weigh-ins)', () => {
  const { deriveWeightTrend } = require('../weightTrend');
  const now = Date.UTC(2026, 8, 17, 12);
  const ewmaData = Array.from({ length: 10 }, (_, i) => ({ ewma: 80, date: now - (9 - i) * 86400000 }));
  test('no coach verdict is shown that early, on either screen', () => {
    const vm = deriveWeightTrend({ ewmaData, plannedRate: -0.4, nowMs: now, coachVerdict: { onTarget: false, direction: 1, goalPhase: 'mild_cut', at: now } });
    expect(vm.state).toBe(2);
    expect(vm.insight).toBe('Your trend is still taking shape. It becomes clearer with each weigh-in.');
    expect(vm.verdictLine).toBeNull();
  });
});
