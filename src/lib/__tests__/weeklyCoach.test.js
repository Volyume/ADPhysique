/**
 * End-to-end simulation of multi-week Precision Coaching journeys.
 *
 * Each scenario exercises runWeeklyCoach against realistic inputs and
 * asserts: the right calorie decision fires (or holds), the right
 * decision-reason copy is produced, banned phrases stay out of the
 * user-visible strings, and the output shape matches what
 * CoachOutputScreen reads.
 *
 * The previous session sketched these scenarios in /tmp/sim-coach.js
 * (ephemeral); these tests are committed so future regressions surface
 * in CI.
 */
import { runWeeklyCoach } from '../weeklyCoach';

const DAY = 86_400_000;
const NOW = Date.UTC(2026, 4, 20, 0, 0, 0); // 2026-05-20, matches the test phone clock

/**
 * 14 days of weights linearly interpolated from startKg to startKg+kgPerWeek*2,
 * timestamps ending today (i=count-1). Matches the previous-session sim's
 * fixture math so behaviour assertions about onTarget/EWMA-convergence stay
 * stable across runs.
 */
function trend(startKg, kgPerWeek, count = 14) {
  const out = [];
  const endKg = startKg + kgPerWeek * 2;
  for (let i = 0; i < count; i++) {
    const t = NOW - (count - 1 - i) * DAY;
    const w = startKg + (endKg - startKg) * (i / Math.max(1, count - 1));
    out.push({ loggedAt: t, weightKg: Math.round(w * 100) / 100 });
  }
  return out;
}

// `trend()` keeps the original fixture shape (14 days, fixed NOW)
// for tests that rely on its specific EWMA dampening characteristics.
// `trendSharp()` is the right helper when the test labels a specific
// weekly rate and expects runWeeklyCoach to read the trend at that
// rate: it anchors to Date.now() (so getEwmaSevenDaysAgo's
// Date.now()-anchored lookback lines up with the data) and uses 35
// days so the alpha=0.1 EWMA has time to converge.
function trendSharp(startKg, kgPerWeek, count = 35) {
  const out = [];
  const t0 = Date.now();
  const weeks = (count - 1) / 7;
  const endKg = startKg + kgPerWeek * weeks;
  for (let i = 0; i < count; i++) {
    const t = t0 - (count - 1 - i) * DAY;
    const w = startKg + (endKg - startKg) * (i / Math.max(1, count - 1));
    out.push({ loggedAt: t, weightKg: Math.round(w * 100) / 100 });
  }
  return out;
}

function checkin(overrides = {}) {
  return {
    weekStart: NOW - 7 * DAY,
    energyScore: 3,
    sorenessScore: 3,
    stressScore: 3,
    sleepHours: 7,
    calsAdherence: 'hit',
    stepsAdherence: 'hit',
    trainingPerformance: 'hit',
    jointPain: false,
    soreMuscles: null,
    notes: null,
    ...overrides,
  };
}

function baseInputs(overrides = {}) {
  return {
    // Re-anchored under D97-22 (C6 R-1): the weigh-in week window is now
    // clock-anchored, so fixtures built against the fixed NOW must run
    // against that same clock (nowMs was always an injectable input; the
    // fixtures' meaning - "weights ending now, judged now" - is unchanged).
    nowMs: NOW,
    checkin: checkin(),
    morningWeights: [],
    sessionsCompleted: 4,
    sessionsPlanned: 4,
    prsThisWeek: 0,
    goalPhase: 'mild_cut',
    trainingGoal: 'build_muscle',
    weeksInPhase: 4,
    consecutiveOffTargetWeeks: 0,
    consecutivePoorRecoveryWeeks: 0,
    lastCalAdjustmentDirection: null,
    lastCalAdjustmentWeeksAgo: 99,
    currentCalTarget: 2400,
    currentStepsTarget: 8000,
    bodyweightKg: 85,
    units: 'kg',
    ...overrides,
  };
}

// ── Shape and copy guardrails ──────────────────────────────────────────────

describe('adaptive TDEE sizes the calorie change when confident (#9)', () => {
  // Off-target mild cut, losing slower than the target rate, 35 days of data
  // (>= 4 weeks -> high confidence). The change should now be sized by the
  // actual-vs-expected energy balance, which depends on the maintenance (TDEE)
  // estimate; the old fixed step ignored maintenance entirely.
  const inputs = (maint) => baseInputs({
    goalPhase: 'mild_cut',
    morningWeights: trendSharp(85, -0.15),
    nowMs: Date.now(), // trendSharp anchors to the live clock (D97-22 re-anchor)
    consecutiveOffTargetWeeks: 2,
    lastCalAdjustmentWeeksAgo: 2,
    currentCalTarget: 2260,
    currentMaintenanceKcal: maint,
    bodyweightKg: 85,
    checkin: checkin({ calsAdherence: 'hit' }),
  });

  test('the change is in the cut direction and respects the +/-5% cap', () => {
    const out = runWeeklyCoach(inputs(2600));
    expect(out.adjustments.calories).not.toBeNull();
    expect(out.adjustments.calories.change).toBeLessThan(0);
    expect(Math.abs(out.adjustments.calories.change)).toBeLessThanOrEqual(Math.round(2260 * 0.05));
  });

  test('the magnitude tracks the maintenance estimate (proof the adaptive path is driving it)', () => {
    const lo = runWeeklyCoach(inputs(2600));
    const hi = runWeeklyCoach(inputs(2800));
    // A maintenance-independent fixed step would give the same number both
    // times; the adaptive energy balance does not.
    expect(lo.adjustments.calories.change).not.toBe(hi.adjustments.calories.change);
  });

  test('without a maintenance estimate it falls back to the fixed step', () => {
    const out = runWeeklyCoach(baseInputs({
      goalPhase: 'mild_cut',
      morningWeights: trendSharp(85, -0.15),
      nowMs: Date.now(), // trendSharp anchors to the live clock (D97-22 re-anchor)
      consecutiveOffTargetWeeks: 2,
      lastCalAdjustmentWeeksAgo: 2,
      currentCalTarget: 2260,
      currentMaintenanceKcal: null,
      bodyweightKg: 85,
      checkin: checkin({ calsAdherence: 'hit' }),
    }));
    // Fixed cut step (-150 for adherence 'hit'), capped to +/-5% (113),
    // then rounded towards zero to the nearest 25 (D268).
    expect(out.adjustments.calories.change).toBe(-100);
  });
});

describe('an early check-in does not advance the off-target weeks (LOC-1205, F-066)', () => {
  const { consecutiveOffTargetWeeksFor } = require('../offTargetChain');
  const DAY = 86400000;
  const weekStart = new Date(2026, 11, 14).getTime();
  const lastWeek = weekStart - 7 * DAY;
  // Completion times of the two check-ins (weekly_checkins.created_at), `gapDays` apart; the earlier review was
  // first OPENED `openedLateDays` after its check-in, which must not matter.
  const run = (gapDays, now = Date.now(), openedLateDays = 0) => {
    const lastOutput = {
      weekStart: lastWeek, trend: { onTarget: false }, consecutiveOffTargetWeeks: 1,
      createdAt: now - gapDays * DAY + openedLateDays * DAY,
    };
    const checkins = [
      { weekStart, createdAt: now },
      { weekStart: lastWeek, createdAt: now - gapDays * DAY },
    ];
    const consecutiveOffTargetWeeks = consecutiveOffTargetWeeksFor({ lastOutput, weekStart, nowMs: now, checkins });
    const out = runWeeklyCoach(baseInputs({
      goalPhase: 'mild_cut',
      morningWeights: trendSharp(85, -0.15),
      nowMs: now,
      consecutiveOffTargetWeeks,
      lastCalAdjustmentWeeksAgo: 2,
      currentCalTarget: 2260,
      currentMaintenanceKcal: 2600,
      bodyweightKg: 85,
      checkin: checkin({ calsAdherence: 'hit' }),
    }));
    return { consecutiveOffTargetWeeks, out };
  };

  test('a normal check-in a week after the last still chains and changes calories', () => {
    const { consecutiveOffTargetWeeks, out } = run(7);
    expect(consecutiveOffTargetWeeks).toBe(2);
    expect(out.adjustments.calories).not.toBeNull();
  });

  test('a check-in two days after the last, in the next calendar week, holds the count and the calories', () => {
    const { consecutiveOffTargetWeeks, out } = run(2);
    expect(consecutiveOffTargetWeeks).toBe(1);
    expect(out.adjustments.calories).toBeNull();
  });

  test('a review opened late does not hold the chain: check-ins seven days apart still chain', () => {
    const { consecutiveOffTargetWeeks, out } = run(7, Date.now(), 2);
    expect(consecutiveOffTargetWeeks).toBe(2);
    expect(out.adjustments.calories).not.toBeNull();
  });

  test('the first review sets a baseline: no earlier output, enough weigh-in days, no calorie change', () => {
    const out = runWeeklyCoach(baseInputs({
      goalPhase: 'mild_cut',
      morningWeights: trendSharp(85, -0.15),
      nowMs: Date.now(),
      consecutiveOffTargetWeeks: consecutiveOffTargetWeeksFor({ lastOutput: null, weekStart, nowMs: Date.now() }),
      lastCalAdjustmentWeeksAgo: 99,
      currentCalTarget: 2260,
      checkin: checkin({ calsAdherence: 'hit' }),
    }));
    expect(out.adjustments.calories).toBeNull();
  });
});

describe("goalPhase 'bulk' is coached as a bulk, not maintenance (#24)", () => {
  test("the 'bulk' coaching-phase key maps to a real bulk config", () => {
    // coachingGoals emits coachingPhaseKey 'bulk' for "Build muscle (bulk)"
    // and "Strength + size"; PHASE_CONFIG had no 'bulk' entry, so it used to
    // fall through to maintenance (label 'Maintenance', goal rate 0%).
    const out = runWeeklyCoach(baseInputs({ goalPhase: 'bulk' }));
    expect(out.weekLabel).toContain('Lean bulk');
    expect(out.weekLabel).not.toContain('Maintenance');
  });
});

describe('runWeeklyCoach output shape', () => {
  test('always returns the keys CoachOutputScreen reads', () => {
    const out = runWeeklyCoach(baseInputs());
    expect(out).toHaveProperty('weekLabel');
    expect(out).toHaveProperty('trend');
    expect(out).toHaveProperty('adjustments');
    expect(out).toHaveProperty('whatWorking');
    expect(out).toHaveProperty('whyThisWeek');
    expect(out).toHaveProperty('confidence');
  });

  test('U-B-1 §2: primary mirrors the engine ladder (holding → null; off-target → calories)', () => {
    // On-target hold with steps already low (no bump): nothing fires, so the
    // hero is the lead/holding state, not an applyable card.
    const holding = runWeeklyCoach(baseInputs({
      morningWeights: trend(85, -0.53),
      weeksInPhase: 4,
      consecutiveOffTargetWeeks: 0,
      checkin: checkin({ stepsAvg: 5000 }),
    }));
    expect(holding.primary.reasonKey).toBe('on_target_holding');
    expect(holding.primary.domain).toBeNull();

    // Lean bulk gaining too slowly → off_target_cal_up → calories hero.
    const calUp = runWeeklyCoach(baseInputs({
      goalPhase: 'mild_bulk',
      morningWeights: trend(80, 0),
      bodyweightKg: 80,
      currentCalTarget: 3000,
      weeksInPhase: 5,
      consecutiveOffTargetWeeks: 2,
      lastCalAdjustmentWeeksAgo: 99,
    }));
    expect(calUp.adjustments.calories.change).toBeGreaterThan(0);
    expect(calUp.primary.domain).toBe('calories');
  });

  // Lead review 2026-09-26 (plain-English sweep): the ladder's last branch
  // used to be on_target_holding for EVERY week without a change, so an
  // off-target week that was still waiting told the athlete their weight
  // was moving at the planned rate. It now reads the engine's onTarget.
  test('a week that waits while OFF target never says the weight is on target', () => {
    const waiting = runWeeklyCoach(baseInputs({
      goalPhase: 'mild_bulk',
      morningWeights: trend(80, 0),
      bodyweightKg: 80,
      currentCalTarget: 3000,
      weeksInPhase: 5,
      consecutiveOffTargetWeeks: 0,
      lastCalAdjustmentWeeksAgo: 99,
      checkin: checkin({ stepsAvg: 5000 }),
    }));
    expect(waiting.adjustments.calories?.change ?? 0).toBe(0);
    expect(waiting.primary.reasonKey).toBe('holding_off_target');
    expect(waiting.primary.domain).toBeNull();
    expect(waiting.whyThisWeek).not.toMatch(/moving at the planned rate\. No change needed/);
    expect(waiting.whyThisWeek).toBe("Your weight trend is not at the rate your plan aims for yet. Your calorie target stays the same this week.");
  });

  test('the dose receipt names the direction of the last change, and the actor', () => {
    const src = require('fs').readFileSync(require('path').resolve(__dirname, '../weeklyCoach.js'), 'utf8');
    expect(src).toContain("const lastChange = change > 0 ? 'increase' : 'reduction';");
    expect(src).toContain('Your last ${lastChange} was not enough to move your weight as planned, so this change is larger than your coach would normally make.');
    expect(src).not.toContain('larger than we would normally make');
  });

  test('no banned narrator/marketing phrases in any user-visible string', () => {
    const samples = [
      runWeeklyCoach(baseInputs({ morningWeights: [] })),
      runWeeklyCoach(baseInputs({ morningWeights: trend(85, 0), consecutiveOffTargetWeeks: 2 })),
      runWeeklyCoach(baseInputs({ morningWeights: trend(85, -0.5) })),
      runWeeklyCoach(baseInputs({ goalPhase: 'mild_bulk', morningWeights: trend(80, 0.6), consecutiveOffTargetWeeks: 2 })),
    ];
    const banned = [/algorithm/i, /Volyume (does|builds|will|adjusts|tracks)/, /£/, /myo[- ]?rep/i, /drop set/i, /amrap/i];
    for (const out of samples) {
      const txt = JSON.stringify({
        why: out.whyThisWeek,
        what: out.whatWorking,
        held: out.heldDecisions,
        cal: out.adjustments?.calories?.note,
        dataNote: out.dataNote,
      });
      for (const pat of banned) expect(txt).not.toMatch(pat);
    }
  });
});

// ── Data-hold gate (first week, no weights) ────────────────────────────────

describe('data-hold gate', () => {
  test('with no morning weights logged, returns data_hold + no calorie change', () => {
    const out = runWeeklyCoach(baseInputs({ morningWeights: [], weeksInPhase: 1 }));
    expect(out.hasEnoughData).toBe(false);
    expect(out.confidence).toBe('data_hold');
    expect(out.adjustments.calories).toBeNull();
    expect(typeof out.dataNote).toBe('string');
    expect(out.dataNote.length).toBeGreaterThan(0);
  });

  test('data-hold copy is direct (post-narrator rewrite)', () => {
    const out = runWeeklyCoach(baseInputs({ morningWeights: [] }));
    expect(out.whatWorking?.join(' ')).not.toMatch(/Showing up and logging/);
    expect(out.adjustments?.training?.note ?? '').not.toMatch(/We need a few more weigh-ins/);
  });

  test('< 3 weights still triggers data hold (need at least 3 for any trend)', () => {
    const sparse = [{ weightKg: 85, loggedAt: NOW - 2 * DAY }, { weightKg: 85.1, loggedAt: NOW - DAY }];
    const out = runWeeklyCoach(baseInputs({ morningWeights: sparse }));
    expect(out.hasEnoughData).toBe(false);
  });
});

// ── On-target case (no action) ─────────────────────────────────────────────

describe('on-target weeks', () => {
  test('mild_cut, weights trending at target rate → calories held, on target', () => {
    // mild cut target is -0.375%/wk, for an 85kg lifter ≈ -0.32kg/wk
    const out = runWeeklyCoach(baseInputs({
      morningWeights: trend(85, -0.32),
      weeksInPhase: 4,
      consecutiveOffTargetWeeks: 0,
    }));
    expect(out.adjustments.calories).toBeNull();
    expect(out.heldDecisions?.some(d => d.type === 'calories')).toBe(true);
  });
});

// ── Off-target threshold gating ────────────────────────────────────────────

describe('off-target threshold gating', () => {
  test('week 1 stalled → hold (need consecutive weeks first)', () => {
    const out = runWeeklyCoach(baseInputs({
      morningWeights: trend(85, 0),
      weeksInPhase: 3,
      consecutiveOffTargetWeeks: 1,
    }));
    expect(out.adjustments.calories).toBeNull();
    expect(out.heldDecisions?.some(d => /more week/i.test(d.reason))).toBe(true);
  });

  test('week 2 stalled on cut → apply calorie reduction', () => {
    const out = runWeeklyCoach(baseInputs({
      morningWeights: trend(85, 0),
      weeksInPhase: 4,
      consecutiveOffTargetWeeks: 2,
      lastCalAdjustmentWeeksAgo: 99,
    }));
    expect(out.adjustments.calories).not.toBeNull();
    expect(out.adjustments.calories.change).toBeLessThan(0);
    // cap at 5% of current target (2400 * 0.05 = 120)
    expect(Math.abs(out.adjustments.calories.change)).toBeLessThanOrEqual(120);
  });

  test('weight dropping too fast on cut → apply calorie increase (protect muscle)', () => {
    const out = runWeeklyCoach(baseInputs({
      // trendSharp anchors to Date.now() and uses 35 days so the
      // EWMA actually converges to the requested weekly rate; the
      // default trend() helper (14 days, fixed NOW) dampens the
      // delta to less than half the requested rate and was the
      // reason this test sat failing in the suite.
      morningWeights: trendSharp(85, -1.3), // -1.5%/wk for 85kg, way over target
      nowMs: Date.now(), // trendSharp anchors to the live clock (D97-22 re-anchor)
      weeksInPhase: 5,
      consecutiveOffTargetWeeks: 2,
      lastCalAdjustmentWeeksAgo: 99,
    }));
    expect(out.adjustments.calories).not.toBeNull();
    expect(out.adjustments.calories.change).toBeGreaterThan(0);
  });

  test('lean bulk gaining too fast → apply calorie reduction', () => {
    const out = runWeeklyCoach(baseInputs({
      goalPhase: 'mild_bulk',
      morningWeights: trendSharp(80, 0.6),
      nowMs: Date.now(), // trendSharp anchors to the live clock (D97-22 re-anchor)
      bodyweightKg: 80,
      currentCalTarget: 3000,
      weeksInPhase: 5,
      consecutiveOffTargetWeeks: 2,
      lastCalAdjustmentWeeksAgo: 99,
    }));
    expect(out.adjustments.calories).not.toBeNull();
    expect(out.adjustments.calories.change).toBeLessThan(0);
  });

  test('lean bulk gaining too slowly (flat weight) → apply calorie increase', () => {
    // The symmetric partner of the gaining-too-fast case: a bulker whose
    // weight is flat is under their target gain rate, so the coach feeds them
    // more, not less. Confirmed against the real engine in the pre-launch
    // adversarial pass; this pins the direction so it can't regress.
    const out = runWeeklyCoach(baseInputs({
      goalPhase: 'mild_bulk',
      morningWeights: trend(80, 0), // flat: below the lean-bulk gain target
      bodyweightKg: 80,
      currentCalTarget: 3000,
      weeksInPhase: 5,
      consecutiveOffTargetWeeks: 2,
      lastCalAdjustmentWeeksAgo: 99,
    }));
    expect(out.adjustments.calories).not.toBeNull();
    expect(out.adjustments.calories.change).toBeGreaterThan(0);
    // direction up, still inside the +/-5% cap (3000 * 0.05 = 150)
    expect(out.adjustments.calories.change).toBeLessThanOrEqual(150);
  });
});

// ── Steps average as a secondary signal ────────────────────────────────────

describe('steps average as a secondary signal', () => {
  const losingTooSlowly = (over = {}) => baseInputs({
    morningWeights: trend(85, 0),
    weeksInPhase: 4,
    consecutiveOffTargetWeeks: 2,
    lastCalAdjustmentWeeksAgo: 99,
    currentStepsTarget: 8000,
    ...over,
  });

  test('steps well below the current target → holds the target instead of bumping', () => {
    const out = runWeeklyCoach(losingTooSlowly({ checkin: checkin({ stepsAvg: 5000 }) }));
    expect(out.adjustments.steps).not.toBeNull();
    expect(out.adjustments.steps.change).toBe(0);
    expect(out.adjustments.steps.note).toMatch(/before adding more/i);
  });

  test('steps at the current target → bumps the target as usual', () => {
    const out = runWeeklyCoach(losingTooSlowly({ checkin: checkin({ stepsAvg: 8200 }) }));
    expect(out.adjustments.steps).not.toBeNull();
    expect(out.adjustments.steps.change).toBeGreaterThan(0);
  });

  test('no steps average (legacy check-in) → bump behaviour unchanged', () => {
    const out = runWeeklyCoach(losingTooSlowly({ checkin: checkin({ stepsAvg: null }) }));
    expect(out.adjustments.steps).not.toBeNull();
    expect(out.adjustments.steps.change).toBeGreaterThan(0);
  });
});

// ── Guardrails: cooldown + adherence ───────────────────────────────────────

describe('guardrails', () => {
  test('cooldown active (adjusted 1 week ago) → hold even if conditions met', () => {
    const out = runWeeklyCoach(baseInputs({
      morningWeights: trend(85, 0),
      weeksInPhase: 5,
      consecutiveOffTargetWeeks: 3,
      lastCalAdjustmentDirection: 'down',
      lastCalAdjustmentWeeksAgo: 1,
    }));
    expect(out.adjustments.calories).toBeNull();
    expect(out.heldDecisions?.some(d => d.type === 'calories')).toBe(true);
  });

  test('untracked calories → hold with "adjusting would be a guess" reason', () => {
    const out = runWeeklyCoach(baseInputs({
      checkin: checkin({ calsAdherence: 'untracked' }),
      morningWeights: trend(85, 0),
      weeksInPhase: 4,
      consecutiveOffTargetWeeks: 3,
      lastCalAdjustmentWeeksAgo: 99,
    }));
    expect(out.adjustments.calories).toBeNull();
    expect(out.heldDecisions?.some(d => /not tracked|guess/i.test(d.reason))).toBe(true);
  });
});

// ── Cardio prescription (the dead-else-if fix) ─────────────────────────────

// D95 (Campaign 4): the cardio-prescription behaviour tests died with the
// feature under the founder's cardio boundary ruling; the inverse pins live
// in campaign4.boundaries.test.js (no cardio key in adjustments, calories
// and steps unchanged on the same fixtures).

// ── Step opt-out (stepsEnabled) ────────────────────────────────────────────

describe('stepsEnabled opt-out', () => {
  // A cut that is losing too slowly: the case that normally bumps steps.
  const losingSlowly = {
    morningWeights: trend(85, 0),
    consecutiveOffTargetWeeks: 2,
    currentStepsTarget: 8000,
    consecutivePoorRecoveryWeeks: 0,
    checkin: checkin({ energyScore: 4, sorenessScore: 2 }),
  };

  test('defaults on: a slow cut still produces a step prescription', () => {
    const out = runWeeklyCoach(baseInputs(losingSlowly));
    expect(out.adjustments.steps).not.toBeNull();
  });

  test('opted out: no step prescription is made', () => {
    const out = runWeeklyCoach(baseInputs({ ...losingSlowly, stepsEnabled: false }));
    expect(out.adjustments.steps).toBeNull();
  });


  test('opted out: the week reason is not the step-bump message', () => {
    const out = runWeeklyCoach(baseInputs({ ...losingSlowly, stepsEnabled: false }));
    // steps_bump can only fire off a non-null stepsAdjustment, which is null
    // here, so the resolved reason must not be about raising the step target.
    expect(out.whyThisWeek).toBeTruthy();
    expect(out.whyThisWeek.toLowerCase()).not.toContain('step target');
  });

  test('opted out: a hit step adherence is not claimed as working', () => {
    const out = runWeeklyCoach(baseInputs({
      ...losingSlowly,
      stepsEnabled: false,
      checkin: checkin({ energyScore: 4, sorenessScore: 2, stepsAdherence: 'hit' }),
    }));
    expect(JSON.stringify(out.whatWorking)).not.toContain('Step target');
  });
});

// ── Field defaults and missing-data robustness ─────────────────────────────

describe('robustness to missing fields', () => {
  test('null checkin still produces output (no crash)', () => {
    const out = runWeeklyCoach(baseInputs({ checkin: null }));
    expect(out).toBeDefined();
    expect(out.weekLabel).toBeDefined();
  });

  test('missing bodyweightKg falls back gracefully', () => {
    const out = runWeeklyCoach(baseInputs({ bodyweightKg: null, morningWeights: trend(85, 0) }));
    expect(out).toBeDefined();
  });

  test('null currentCalTarget never triggers a calorie change', () => {
    const out = runWeeklyCoach(baseInputs({
      currentCalTarget: null,
      morningWeights: trend(85, 0),
      consecutiveOffTargetWeeks: 3,
    }));
    expect(out.adjustments.calories).toBeNull();
  });
});

// ── ONE DAILY TRUTH (Campaign 17A, founder law) ────────────────────────────
// The 'macro cycle gating' and 'refeed gating and cadence' describe blocks
// that stood here pinned two coach outputs: a training-day / rest-day carb
// split, and a single day raised to maintenance. The founder retired both:
// "VOLYUME HAS THE SAME BASE CALORIE AND MACRO TARGET EVERY DAY... The user's
// training days are not fixed calendar days. They train whenever life allows."
// These pins replace them, asserting the coach can no longer emit either -
// including for the exact users who used to receive them.

describe('ONE DAILY TRUTH: the coach emits no day-cycling proposal', () => {
  const macros = { currentCalTarget: 2400, currentProteinG: 200, currentCarbsG: 280, currentFatG: 70 };
  const nut = { currentCalTarget: 2000, currentMaintenanceKcal: 2600, currentProteinG: 200, currentFatG: 60 };

  test('an advanced cutter - who used to get the carb cycle - gets no macroCycle', () => {
    const out = runWeeklyCoach(baseInputs({
      ...macros, morningWeights: trend(85, -0.35), goalPhase: 'mild_cut', goalLockAdvanced: true,
    }));
    expect(out.macroCycle).toBeUndefined();
  });

  test('a physique competitor on a cut - who used to get a refeed - gets none', () => {
    const out = runWeeklyCoach(baseInputs({
      ...nut, morningWeights: trend(85, -1.0), goalPhase: 'mild_cut', trainingGoal: 'bikini',
      lastRefeedAt: null,
    }));
    expect(out.refeed).toBeUndefined();
  });

  test('a legacy lastRefeedAt input cannot revive the cadence', () => {
    const DAY = 86_400_000;
    const withGap = runWeeklyCoach(baseInputs({
      ...nut, morningWeights: trend(85, -1.0), goalPhase: 'mild_cut', trainingGoal: 'bikini',
      lastRefeedAt: NOW - 30 * DAY,
    }));
    expect(withGap.refeed).toBeUndefined();
    expect(withGap.macroCycle).toBeUndefined();
  });

  test('no coach output field mentions a training-day or rest-day target', () => {
    const out = runWeeklyCoach(baseInputs({
      ...macros, ...nut, morningWeights: trend(85, -0.35), goalPhase: 'mild_cut',
      goalLockAdvanced: true, trainingGoal: 'bikini',
    }));
    const json = JSON.stringify(out);
    expect(json).not.toMatch(/training day|rest day|refeed|carb cycle/i);
  });
});
