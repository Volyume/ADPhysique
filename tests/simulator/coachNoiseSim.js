/**
 * The engine review's 200-seed simulation (docs/engine-review-2026-12-24.md, section 5.1 item 1),
 * kept in the repo so every coaching rule is measured the same way.
 *
 * A person weighs in every morning, eats the target exactly and applies every change the coach
 * makes. Day-to-day noise is a fixed-seed generator, so a run is the same run every time. The loop
 * chains weeks the way CoachOutputScreen does: the previous review's off-target count and direction,
 * the weeks since the last calorie change, and the stored weekly rates.
 */
import { runWeeklyCoach } from '../../src/lib/weeklyCoach';
import { consecutiveOffTargetWeeksFor } from '../../src/lib/offTargetChain';
import { priorWeekRates } from '../../src/lib/bestCoach/trailingWeeks';
import { computeCalorieTargets } from '../../src/lib/coachApply';

const DAY = 86400000;
const WEEK = 7 * DAY;
const T0 = new Date(2026, 8, 7, 7, 0, 0).getTime(); // a Monday morning
export const SEEDS = 200;

function lcg(seed) {
  let s = seed;
  return () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; };
}
const gauss = (r) => Math.sqrt(-2 * Math.log(r() + 1e-12)) * Math.cos(2 * Math.PI * r());

/**
 * @param {object} o seed, tdee (what the body really uses), believedTdee (the figure on file),
 *   target0, bw0, phase, weeks, waterDrop (kg lost to water across the first week), every (days between weigh-ins),
 *   extraInputs (fixed engine inputs), inputsFor({ history, weekStart, week }) for a rule's own caller-derived inputs
 */
export function simulateWeighIns({
  seed, noise = 0.4, tdee = 2700, believedTdee = null, target0 = 2350, bw0 = 82, phase = 'mild_cut', weeks = 14,
  sex = 'male', waterDrop = 0, every = 1, energy = 3, extraInputs = {}, inputsFor = null,
}) {
  const r = lcg(seed);
  let trueW = bw0;
  let water = waterDrop;
  let target = target0;
  const weights = [];
  const changes = [];
  const weekly = [];
  const history = []; // saved outputs, newest first
  const weigh = (d) => {
    const g = gauss(r);
    if (((d % every) + every) % every !== 0) return;
    weights.push({ weightKg: +(trueW + water + noise * g).toFixed(1), loggedAt: T0 + d * DAY });
  };
  for (let d = -28; d < 0; d++) weigh(d);
  let lastAdj = null;
  for (let w = 1; w <= weeks; w++) {
    const weekStart = T0 + (w - 1) * WEEK - 7 * 3600000;
    for (let d = (w - 1) * 7; d < w * 7; d++) {
      trueW += (target - tdee) / 7700;
      if (waterDrop && d < 7) water -= waterDrop / 7;
      weigh(d);
    }
    const nowMs = T0 + (w * 7 - 1) * DAY + 3 * 3600000;
    const last = history[0] ?? null;
    const res = runWeeklyCoach({
      nowMs, goalPhase: phase, morningWeights: weights.slice(-60),
      sessionsCompleted: 4, sessionsPlanned: 4, weeksInPhase: w,
      consecutiveOffTargetWeeks: last ? consecutiveOffTargetWeeksFor({ lastOutput: last, weekStart, nowMs }) : 0,
      lastOffTargetDirection: last?.trend?.offTargetDirection ?? null,
      lastCalAdjustmentWeeksAgo: lastAdj == null ? 99 : Math.round((weekStart - lastAdj) / WEEK),
      currentCalTarget: target, currentMaintenanceKcal: believedTdee ?? tdee, bodyweightKg: bw0, sex,
      priorWeekRates: priorWeekRates(history, { weekStart, goalPhase: phase }),
      stepsEnabled: false, currentStepsTarget: 0,
      checkin: { energyScore: energy, sorenessScore: 2, calsAdherence: 'hit', weekStart },
      ...extraInputs,
      ...(inputsFor ? inputsFor({ history, weekStart, week: w, target }) : {}),
    });
    const ch = res.adjustments?.calories?.change ?? 0;
    history.unshift({ ...res, weekStart });
    weekly.push({ w, target, change: ch, rapid: !!res.rapidLossCorrectionApplied, rate: res.trend?.coachingRatePct ?? null, onTarget: res.trend?.onTarget ?? null, weight: trueW });
    if (ch) { changes.push({ w, ch, from: target, rapid: !!res.rapidLossCorrectionApplied }); target = computeCalorieTargets({ targetKcal: target }, ch, sex, bw0)?.newKcal ?? target; lastAdj = weekStart; }
  }
  return { changes, target, weekly, history, endWeight: trueW, trueRate: (((target - tdee) * 7) / 7700 / trueW) * 100 };
}

const runs = (o) => Array.from({ length: SEEDS }, (_, i) => simulateWeighIns({ seed: i + 1, ...o }));

/** The two headline numbers of the review, plus what they are read beside. */
export function headline(opts = {}) {
  const right = runs({ tdee: 2700, target0: 2350, weeks: 12, ...opts });
  const wrong = runs({ tdee: 2400, target0: 2350, weeks: 14, ...opts });
  const rates = wrong.map((x) => x.trueRate).sort((a, b) => a - b);
  return {
    noiseChanged: right.filter((x) => x.changes.length).length,
    noiseBothWays: right.filter((x) => x.changes.some((c) => c.ch > 0) && x.changes.some((c) => c.ch < 0)).length,
    stillSlow: rates.filter((x) => x > -0.25).length,
    wrongWay: wrong.filter((x) => x.changes.some((c) => c.ch > 0)).length,
    medianRate: +rates[SEEDS / 2].toFixed(2),
    all: [...right, ...wrong],
  };
}

/** Every step of every run stays inside 5% of the target it changed (the rapid-loss increase has its own 300 kcal cap). */
export function largestStepShare(all) {
  return Math.max(0, ...all.flatMap((x) => x.changes.filter((c) => !c.rapid).map((c) => Math.abs(c.ch) / c.from)));
}
export const lowestTarget = (all) => Math.min(...all.flatMap((x) => [x.target, ...x.weekly.map((y) => y.target)]));
