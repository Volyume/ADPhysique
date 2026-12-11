/**
 * scripts/paper-render/decisionFixture.js
 *
 * The coaching decision the persona carries, built from the engine's own
 * record (LOC-980, H3). It was an authored object with a few of the engine's
 * keys; since LOC-866 a past week with a stored decision is shown as stored,
 * and the screen reads `trend` and `weekLabel` from that record with no
 * default (CoachOutputScreen `const { weekLabel, trend, ... } = output`), so
 * the screen did not mount (`trend.delta` of undefined) and a record without
 * `weekLabel` drew the word "undefined". The engine emits both on every
 * record with `hasEnoughData`.
 *
 * So the record is now runWeeklyCoach()'s own output for the persona's week,
 * stored the way the screen stores one (`{ weekStart, ...result,
 * consecutiveOffTargetWeeks, lastCalAdjustmentWeekStart }`,
 * CoachOutputScreen withCarriedCounters), and it can never lack a field the
 * engine emits: the engine is the producer. The engine is pure and
 * deterministic: the same persona, the same record, on every run.
 *
 * The engine's weight input runs 35 days back on the same formula as the
 * seed's morning weights (seedPersona.js step 6), which stores only the last 14:
 * the engine needs 4+ weeks for high confidence, and the screen shows the stored
 * record for a past week, so the older weigh-ins are an input to this record only
 * and are not in the persona's database.
 *
 * Pure Node plus the engine: no Jest, no database, no clock read (the one
 * clock is `nowMs`, passed in). Required from seedPersona.js.
 */
'use strict';

const DAY_MS = 24 * 60 * 60 * 1000;

// The persona's morning weights (seedPersona.js step 6): +0.1 kg a week, ending
// at 82.4 kg on NOW_MS, with the same deterministic day-to-day wobble.
const END_WEIGHT_KG = 82.4;
const TREND_KG_PER_DAY = 0.1 / 7;
const round1 = (n) => Math.round(n * 10) / 10;

/** 35 days of the persona's morning weights up to `nowMs` (the engine needs 4+ weeks for high confidence). */
function personaMorningWeights(personaNowMs, nowMs) {
  const out = [];
  for (let back = 34; back >= 0; back -= 1) {
    const t = nowMs - back * DAY_MS;
    // Days before the persona's "today" (the same index the seed's noise uses).
    const i = Math.round((personaNowMs - t) / DAY_MS);
    out.push({ loggedAt: t, weightKg: round1(END_WEIGHT_KG - i * TREND_KG_PER_DAY + Math.sin(i * 1.7) * 0.15) });
  }
  return out;
}

/**
 * The persona's stored decision for the week starting `weekStart`: Alex, a lean
 * bulk (week 6), three of four sessions done, weight +0.1 kg a week, check-in
 * answers as seedPersona saves them (energy 4, soreness 2, stress 2, 7.5 h).
 * `decidedAtMs` is when the week's review was run (a Wednesday evening).
 */
function engineDecision({ weekStart, decidedAtMs, personaNowMs }) {
  // eslint-disable-next-line global-require
  const { runWeeklyCoach } = require('../../src/lib/weeklyCoach');
  const result = runWeeklyCoach({
    nowMs: decidedAtMs,
    checkin: {
      weekStart, energyScore: 4, sorenessScore: 2, stressScore: 2, sleepHours: 7.5,
      calsAdherence: 'hit', stepsAdherence: 'hit', trainingPerformance: 'hit',
      jointPain: false, soreMuscles: null, notes: null,
    },
    morningWeights: personaMorningWeights(personaNowMs, decidedAtMs),
    sessionsCompleted: 3,
    sessionsPlanned: 4,
    prsThisWeek: 2,
    goalPhase: 'mild_bulk',
    trainingGoal: 'lean_gain',
    weeksInPhase: 6,
    currentCalTarget: 2650,
    currentStepsTarget: 8000,
    bodyweightKg: END_WEIGHT_KG,
    units: 'kg',
  });
  return {
    weekStart,
    ...result,
    consecutiveOffTargetWeeks: 0,
    lastCalAdjustmentWeekStart: result.adjustments?.calories?.change ? weekStart : null,
  };
}

module.exports = { engineDecision, personaMorningWeights };
