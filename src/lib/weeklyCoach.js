/**
 * weeklyCoach.js
 * Core algorithm for the weekly coaching output (every user: Volyume is fully
 * free, so there is no Pro tier to scope it to).
 * Pure functions only, no side effects, no DB calls, no I/O.
 *
 * Translates check-in data + weight trend + training data into a
 * unified coaching card: trend summary, what's working, adjustments,
 * and a plain-English rationale.
 */

import { trailingVerdict } from './bestCoach/trailingWeeks';
import { cutIsSettling, withoutSettlingWeeks } from './bestCoach/cutSettle';
import { steadyGoalStep } from './bestCoach/steadyGoals';
import { tidyStep } from './bestCoach/calorieStep';
import { leanMassHoldWords, leanMassStopWords, LEAN_MASS_TARGET_WHY } from './leanMassWords';
import { intakePatternReason } from './bestCoach/weekdayPatterns';
import { cycleExplainsIt, CYCLE_POINT_REASON } from './bestCoach/samePointInCycle';
import { saidWeekChanged, WEEK_CHANGED_REASON } from './bestCoach/weekChanged';
import { getTrainingNote } from './coachingGoals';
import { muscleDisplayName } from './algorithms';
import {
  shouldSuggestDietBreak,
  computeFFMFloor,
  resolveFfmFloorWeightKg,
  computeAdaptiveTDEEAdjustment,
  computeStepTrendModifier,
  computeEWMA as nutritionComputeEWMA,
  surplusExperienceFactor,
  deficitHoldReason,
  SAFE_MINIMUM_LINE,
} from './nutritionEngine';
import { localDayKey } from './dayKey';
// LOC-872 (F-165): the weight labels below are written in the one number
// format (a figure, a no-break space, its unit; the true minus). Text only:
// weightDelta and every other numeric field are unchanged. No conversion is
// applied; the figures are already in `units`.
import { kg as formatKg, signedKg } from './format';
import { robustTrackingLatest, robustTrackingSevenDaysAgoPoint } from './robustTrend';
import { detectEdPatternFlag, hasEdPatternCleared } from './edPatternDetector';
import { detectDifferentialTrigger } from './differentialPaywall';
import { FULL_ACCESS_FOR_ALL } from './proGate';
import { cycleTrendAnnotation } from './cyclePhase';
// Campaign 23 R2 (D99): the one shared scan-vs-trend classification, so the
// corroboration direction is resolved against this run's own emitted trend
// rather than a caller-side reading of a different trend. Pure module, no
// cycle (progressScanCheckInEvidence is source-guarded to never import this
// engine).
import { deriveCorroborationDirectionAgainstTrend } from './progressScanCheckInEvidence';
// Campaign 18: one shared reading of the week's evidence, and one shared
// answer to what is actually limiting progress.
import { buildCoachContext, MIN_INTAKE_DAYS, MIN_FULL_INTAKE_DAYS } from './coachContext';
import { classifyLimiters, LIMITER, coordinateChanges, conflictOutcome } from './coachPrecedence';
import { stripAutoNotes } from './checkinDerive';
import { weighInPlausibility } from './bodyMetricValidate';
import {
  wouldReverseRecent, doseEscalation, holdReinforcement, volumeDecisionMemory,
} from './coachIntervention';
import {
  evidenceSignature, suppressedByDecline, heldByDeclineCopy, returningCopy,
  materialEvidenceChange,
} from './coachDecline';
import { shouldShowCycleQuestion } from './cyclePrefs';

// ─── EWMA ────────────────────────────────────────────────────────────────────

/**
 * Exponential weighted moving average over an array of { weightKg, loggedAt } entries.
 * alpha = 0.1 ≈ 10-day memory; alpha = 0.05 ≈ 20-day memory.
 * Returns an array of { loggedAt, rawKg, ewmaKg } aligned to input.
 *
 * Distinct from nutritionEngine.computeEWMA. This one uses a slow alpha
 * (~10-day memory) for the weekly-coach trend signal. The faster variant
 * in nutritionEngine uses alpha 0.28 (~3.5-day memory) for diet-planning
 * surfaces. Output shapes differ deliberately so callers can't mix them
 * up by accident.
 */
export function computeEWMA(weights, alpha = 0.1) {
  if (!Array.isArray(weights)) return [];
  // Drop malformed rows (null entries, missing or non-numeric weightKg) before
  // smoothing so one corrupt weigh-in cannot crash the coach or poison the
  // trend with NaN. F3 (EN-6): non-positive weights are corrupt rows too — a
  // single 0 kg import/sync artefact drags the EWMA hard enough to fire a fake
  // rapid-loss/ED signal from noise.
  const clean = weights.filter((w) => w && Number.isFinite(Number(w.weightKg)) && Number(w.weightKg) > 0);
  if (clean.length === 0) return [];
  // Campaign 21 temporal finding 3: one weight truth per local day. The
  // confidence gate (C10C) and canonicalWeightEvidence already collapse
  // same-day duplicates, but the EWMA applied its update once per ROW, so
  // a duplicate same-day weigh-in double-learned into the smoothed trend
  // feeding the calorie magnitude and the ED rapid-loss signal. Collapse
  // to the latest-timestamped row of each local day (exactly
  // canonicalWeightEvidence's documented semantics) before smoothing.
  const byDay = new Map();
  for (const w of clean) {
    const key = localDayKey(Number(w.loggedAt));
    const prev = byDay.get(key);
    if (!prev || Number(w.loggedAt) > Number(prev.loggedAt)) byDay.set(key, w);
  }
  const sorted = [...byDay.values()].sort((a, b) => a.loggedAt - b.loggedAt);
  const result = [];
  let ema = Number(sorted[0].weightKg);
  for (const w of sorted) {
    ema = alpha * Number(w.weightKg) + (1 - alpha) * ema;
    result.push({ loggedAt: w.loggedAt, rawKg: Number(w.weightKg), ewmaKg: Math.round(ema * 100) / 100 });
  }
  return result;
}

/**
 * Returns the latest EWMA value from a weights array, or null if insufficient data.
 */
export function getLatestEwma(weights, alpha = 0.1) {
  const series = computeEWMA(weights, alpha);
  return series.length ? series[series.length - 1].ewmaKg : null;
}

/**
 * Engine review 2026-12-24 (4.3): the weigh-ins every trend reads, without the
 * one reading that cannot be real. PURE; the stored rows are untouched.
 *
 * A reading is left out only when all of this holds: it is further from BOTH of
 * its two nearest readings than the app's own "Save it anyway?" rule allows
 * (weighInPlausibility: more than 5% or 5 kg), those two agree with each other,
 * the nearest is within three days and the other within seven. So it takes two
 * other days to overrule one. A second reading that agrees with it keeps it, and
 * so does a gap: a large change over a week or more is never dropped, and a loss
 * the other days show is measured from those days. Rows with no usable time or
 * weight are left for the readers' own filters.
 */
export function withoutImplausibleWeighIns(weights) {
  if (!Array.isArray(weights)) return weights;
  const usable = weights
    .filter((w) => w && w.loggedAt != null && Number.isFinite(Number(w.loggedAt)) && Number(w.weightKg) > 0)
    .map((w) => ({ row: w, at: Number(w.loggedAt), kg: Number(w.weightKg) }))
    .sort((a, b) => a.at - b.at);
  if (usable.length < 3) return weights;
  const far = (a, b) => weighInPlausibility(a, b).implausible && weighInPlausibility(b, a).implausible;
  const DAY = 86400000;
  const dropped = new Set();
  usable.forEach((x, i) => {
    const near = usable
      .slice(Math.max(0, i - 2), i + 3)
      .filter((y) => y !== x)
      .sort((a, b) => Math.abs(a.at - x.at) - Math.abs(b.at - x.at));
    const [a, b] = near;
    if (Math.abs(a.at - x.at) <= 3 * DAY && Math.abs(b.at - x.at) <= 7 * DAY
      && far(x.kg, a.kg) && far(x.kg, b.kg) && !weighInPlausibility(a.kg, b.kg).implausible) dropped.add(x.row);
  });
  return dropped.size ? weights.filter((w) => !dropped.has(w)) : weights;
}

/**
 * Signed weekly trend in % of body weight per week. -1.5 means the
 * EWMA has dropped 1.5% in the last 7 days. Returns null when
 * there aren't enough readings to compute a meaningful trend.
 *
 * Used by the ED-pattern detector for its rapid-loss signal.
 */
export function computeWeeklyTrendPct(morningWeights, currentBodyweightKg = null, nowMs = Date.now()) {
  if (!morningWeights || morningWeights.length < 4) return null;
  // Campaign 21 temporal finding 5: the windows here bound the PAST only,
  // so a clock-skewed future-dated row could become the trend's "latest"
  // point. Future rows are excluded outright - conservative direction: the
  // count can only fall, so evidence holds fire MORE often, never less.
  morningWeights = morningWeights.filter(
    (w) => Number(w?.loggedAt) <= nowMs,
  );
  if (morningWeights.length < 4) return null;
  // Engine review 2026-12-24 (4.3): after the count, so leaving a mistyped
  // reading out never turns a loss the other days show into "no trend".
  morningWeights = withoutImplausibleWeighIns(morningWeights);
  // C10A RB6-2 (founder-commissioned): the comparator can be a pre-gap
  // point, so the raw difference can describe months of change. This
  // returns a PER-WEEK rate, which is what every consumer's threshold is
  // stated in, so the elapsed span is divided out. No reading is dropped
  // and no threshold moved; a long gap simply stops being read as though
  // both weights were taken a week apart.
  const ewmaNow = getLatestEwma(morningWeights);
  const ewmaPrior = getEwmaSevenDaysAgo(morningWeights, 0.1, nowMs);
  if (ewmaNow == null || ewmaPrior == null) return null;
  const reference = currentBodyweightKg || ewmaNow;
  if (!reference) return null;
  const weeks = elapsedWeeksSinceComparator(weeklyComparatorMs(morningWeights, nowMs), nowMs) ?? 1;
  return (((ewmaNow - ewmaPrior) / reference) * 100) / weeks;
}

/**
 * C10A RB6-2: the timestamp of the comparator the weekly rate is measured
 * against - the most recent EWMA point at or before nowMs - 7d. Exported
 * so the rate can be normalised by the time that actually elapsed.
 */
export function weeklyComparatorMs(morningWeights, nowMs = Date.now()) {
  const cutoff = nowMs - 7 * 86400000;
  let comparatorMs = null;
  for (const w of (Array.isArray(morningWeights) ? morningWeights : [])) {
    const t = Number(w?.loggedAt);
    if (Number.isFinite(t) && t <= cutoff && (comparatorMs == null || t > comparatorMs)) comparatorMs = t;
  }
  return comparatorMs;
}

/**
 * C10A RB6-2: how many weeks actually separate the comparator from now.
 *
 * The rapid-loss and max-safe-loss thresholds are stated PER WEEK. The
 * comparator, however, is only guaranteed to be at or before seven days
 * ago - after a long gap it can be months old, and the raw difference was
 * being handed to a per-week threshold as though the two readings were a
 * week apart. A 6% loss across 180 days was read as -6%/week and tripped
 * a -1.5%/week gate that the true rate (about -0.23%/week) does not.
 *
 * Dividing by the elapsed span is the whole fix: it keeps every reading
 * (so a genuine large loss is never discarded, which is what a freshness
 * cut-off would have risked), invents no new duration, and leaves the
 * threshold itself untouched. Floored at 1 so a comparator exactly seven
 * days old behaves exactly as it always has.
 */
export function elapsedWeeksSinceComparator(comparatorMs, nowMs = Date.now()) {
  if (!Number.isFinite(comparatorMs)) return null;
  const days = (nowMs - comparatorMs) / 86400000;
  if (!Number.isFinite(days) || days <= 0) return null;
  return Math.max(1, days / 7);
}

/**
 * C6 RB6-2 (D97-25): is the week-over-week comparator itself recent?
 * The comparator is the most recent timed point at or before nowMs - 7d;
 * a genuine weekly comparison requires it within the 14-day detraining
 * boundary. Exported for the pins.
 */
export function weeklyComparatorFresh(morningWeights, nowMs) {
  const cutoff = nowMs - 7 * 86400000;
  let comparatorMs = null;
  for (const w of (Array.isArray(morningWeights) ? morningWeights : [])) {
    const t = Number(w?.loggedAt);
    if (Number.isFinite(t) && t <= cutoff && (comparatorMs == null || t > comparatorMs)) comparatorMs = t;
  }
  return comparatorMs != null && comparatorMs >= nowMs - 14 * 86400000;
}

/**
 * Returns the EWMA from 7 days ago (approximate), or null.
 * F10 (EN-5): `nowMs` is the injectable clock (defaults to Date.now() for
 * existing callers) so identical inputs give identical outputs. Inside
 * runWeeklyCoach the clock is read ONCE at the entry and threaded down;
 * it is never re-read mid-run.
 */
export function getEwmaSevenDaysAgo(weights, alpha = 0.1, nowMs = Date.now()) {
  const series = computeEWMA(weights, alpha);
  if (series.length < 2) return null;
  const cutoff = nowMs - 7 * 86400000;
  // Find the most recent entry at or before 7 days ago. If none precedes the
  // cutoff the 7-day trend is NOT yet computable — return null rather than
  // falling back to the earliest recent reading (which would treat a sub-7-day
  // span as a full weekly rate and ~2x-overstate loss/gain, feeding a wrong
  // on/off-target verdict and calorie adjustment). D1 #3.
  const older = [...series].reverse().find(e => e.loggedAt <= cutoff);
  return older?.ewmaKg ?? null;
}

// ─── Data confidence assessment ──────────────────────────────────────────────

/**
 * Returns a confidence level for the current check-in data set.
 * Used to gate calorie/training adjustments, we hold the plan when data is thin.
 *
 * level: 'high' | 'medium' | 'low' | 'data_hold'
 * reasons: array of plain-English strings explaining the level
 * holdMessage: string to surface to the user when data_hold
 */
export function assessDataConfidence({ weigh_ins, adherenceKnown, weeksInPhase, hasUnusualEvent }) {
  const reasons = [];
  let level = 'high';

  if (weigh_ins < 3) {
    return {
      level: 'data_hold',
      // C10C: the gate counts DISTINCT calendar days (weighInDayCount
      // above), so "3 weigh-ins" was incomplete - three readings on one
      // morning do not satisfy it. The holdMessage already said so; this
      // reason line now matches it.
      reasons: ['Morning weights on fewer than 3 different days this week'],
      holdMessage: "Your coach needs morning weigh-ins on at least 3 different days to read your weight trend. Your calorie target stays the same until then.",
    };
  }

  if (hasUnusualEvent && weigh_ins < 5) {
    return {
      level: 'data_hold',
      reasons: ['Unusual event flagged with limited weight data'],
      holdMessage: "You left a note about this week and there are only a few weigh-ins, so your coach is not reading the scale this time. Your calorie target stays the same.",
    };
  }

  if (weigh_ins < 5) { level = 'medium'; reasons.push('Fewer than 5 weigh-ins'); }
  if (!adherenceKnown) { if (level === 'high') level = 'medium'; reasons.push('Nutrition adherence not reported'); }
  if (weeksInPhase < 2) { level = 'low'; reasons.push('Less than 2 weeks of trend data'); }
  if (hasUnusualEvent) { if (level === 'high') level = 'medium'; reasons.push('Unusual week flagged'); }

  return { level, reasons, holdMessage: null };
}

// ─── Photo-corroboration bounded step (D18, founder decision 2026-07-09) ──────
// Founder ruling D18 (docs/ux-world-class-audit-2026-07-09/DECISIONS-2026-07-09.md)
// on plan-F §4.4 (docs/exercise-planning-2026-07-09/plan-F-photo-corroboration.md):
// a strong, ALREADY-AGREEING progress-photo trend may raise the data-confidence
// caption by EXACTLY ONE bounded step, never lower it, never originate it.
//
// The ordered ladder the step walks. 'data_hold' is deliberately absent: a data
// hold is a safety hold and can never be lifted by a photo signal (indexOf
// returns -1 below, so the level is returned unchanged). 'high' is the ceiling
// (the Math.min clamps there).
export const PHOTO_CORROBORATION_CONFIDENCE_LADDER = Object.freeze(['low', 'medium', 'high']);

/**
 * Bounded photo-corroboration step (D18 / plan-F §4.4). A strong, already-
 * agreeing progress-photo trend may raise the data-confidence level by EXACTLY
 * ONE step (low -> medium, medium -> high), never lowering, never originating,
 * never moving 'data_hold', clamped at 'high'. Pure: no I/O, no randomness;
 * same inputs give the same output (deterministic per CLAUDE.md §2).
 *
 * This function ONLY ever returns a level. It has no path into any calorie,
 * macro, training, refeed, diet-break or floor value: the caller (runWeeklyCoach)
 * uses the pre-corroboration `confidence.level` for every decision
 * (offTargetWeeksRequired and everything downstream) and only feeds the raised
 * level into the EMITTED `confidence` display field, so adjustments,
 * heldDecisions and all safety floors stay byte-identical whether or not a scan
 * corroborates (pinned by the bounded-delta safety-floor isolation guard,
 * D18).
 *
 * @param {string} baseLevel - the logs-only confidence level
 *   ('high'|'medium'|'low'|'data_hold').
 * @param {object|null} [photoCorroboration] - caller-supplied signal; the
 *   engine never reads a scan itself.
 * @param {boolean} photoCorroboration.eligible - true only for a scored scan
 *   at Moderate+ confidence with 3+ comparable points (caller-derived from the
 *   v2 evidence packet's eligibleForAssessment).
 * @param {string|null} photoCorroboration.direction - 'supports' (agrees with
 *   the decision the logs already leaned toward) raises one step; 'conflicts'
 *   and null never move the level (the rule never lowers and never originates).
 * @param {object} [opts]
 * @param {boolean} [opts.suppressed=false] - when true (calm mode / open or
 *   just-fired ED flag / any safety hold) the level is returned unchanged.
 * @returns {string} the (possibly) one-step-raised level.
 */
export function corroborateConfidenceLevel(baseLevel, photoCorroboration, { suppressed = false } = {}) {
  if (suppressed) return baseLevel;
  if (!photoCorroboration || photoCorroboration.eligible !== true) return baseLevel;
  if (photoCorroboration.direction !== 'supports') return baseLevel; // never lowers, never originates
  const idx = PHOTO_CORROBORATION_CONFIDENCE_LADDER.indexOf(baseLevel);
  if (idx < 0) return baseLevel; // 'data_hold' or unknown: never moved
  return PHOTO_CORROBORATION_CONFIDENCE_LADDER[Math.min(idx + 1, PHOTO_CORROBORATION_CONFIDENCE_LADDER.length - 1)];
}

// ─── Autoregulation matrix ────────────────────────────────────────────────────

/**
 * Maps check-in data to a recovery score 1–4.
 *   1 = No soreness, healed early (energy ≥4, soreness ≤1)
 *   2 = Healed just in time (energy ≥3, soreness ≤2)
 *   3 = Still slightly sore (energy ≤3 or soreness ≥3)
 *   4 = Soreness limits performance (soreness ≥4 WITH a second poor signal)
 *
 * T3 (elite coaching standards round one, 2026-12-20; lead ruling): one sore
 * week does not cost sets. Soreness ≥4 on its own (energy fine, stress fine,
 * performance grade 1-2, no earlier poor-recovery week) is grade 3: hold the
 * volume. Soreness ≥4 TOGETHER with performance grade ≥3, an earlier
 * poor-recovery week, energy ≤2 or high stress stays grade 4 (volume -2 and the
 * deload flag), exactly as before. Average sleep under 6.5 h can only worsen a
 * grade 1-2 read to 3 (hold), never to 4 and never on its own, the same way
 * stress works; missing sleep changes nothing. `ctx` carries the second-signal
 * facts; a caller that passes none keeps the old soreness-≥4 = grade 4 read.
 */
const SLEEP_HOLD_BELOW_HOURS = 6.5;
function getRecoveryScore(energyScore, sorenessScore, stressScore = null, ctx = null) {
  const e = energyScore ?? 3;
  const s = sorenessScore ?? 3;
  const st0 = stressScore ?? null;
  let score;
  if (s >= 4) {
    const knowsContext = ctx != null && Number.isFinite(ctx.performanceScore);
    const secondPoorSignal = !knowsContext
      || e <= 2
      || (st0 != null && st0 >= 4)
      || ctx.performanceScore >= 3
      || (Number.isFinite(ctx.consecutivePoorRecoveryWeeks) && ctx.consecutivePoorRecoveryWeeks >= 1);
    score = secondPoorSignal ? 4 : 3;
  } else if (e <= 2 || s >= 3) score = 3;
  else if (e >= 4 && s <= 1) score = 1;
  else score = 2;
  // PIPE-001 / ALGO-006: high life stress impairs recovery. Stress runs 1 (low)
  // to 5 (very high) on the check-in. A high-stress week can only worsen the
  // read towards a hold, never improve it, so the matrix won't push more volume
  // onto someone who is frazzled outside the gym. Below 4 (high) it's left to
  // energy and soreness as before, so existing behaviour is unchanged.
  const st = st0;
  if (st != null && st >= 4 && score < 3) score = 3;
  // T3: short sleep works exactly like stress: it can lift a 1-2 read to a hold
  // (3), never to 4, and an unknown sleep figure changes nothing.
  const sleep = ctx != null && ctx.sleepHours != null ? Number(ctx.sleepHours) : null;
  if (sleep != null && Number.isFinite(sleep) && sleep > 0 && sleep < SLEEP_HOLD_BELOW_HOURS && score < 3) score = 3;
  return score;
}

// Stage 4 (§3.3, founder order 2026-08-09): strong PR evidence is DENSITY,
// not a binary. Roughly one all-time PR per three completed sessions.
const PR_DENSITY_STRONG = 0.3;
// A caller-supplied block e1RM slope at or above this reads as strong
// performance even without all-time PRs (returning users progress for
// weeks below old bests; the binary missed them entirely).
const BLOCK_SLOPE_STRONG_PCT = 1.5;

/**
 * Maps training data to a performance score 1–4.
 * trainingPerformance: 'exceeded' | 'hit' | 'struggled' | 'dropped' | null
 *
 * Stage 4 (§3.3): the old top-grade route "any PR + adherence" over-
 * rewarded a single cheap PR every time. With the completed-session count
 * available the top grade needs PR DENSITY (or a real block e1RM slope,
 * caller-supplied); without a session count the legacy binary stands so
 * older callers are unchanged.
 */
function getPerformanceScore(sessionAdherence, prsThisWeek, trainingPerformance, sessionsCompleted = null, blockE1rmSlopePct = null) {
  const prStrong = sessionsCompleted != null && sessionsCompleted > 0
    ? prsThisWeek / sessionsCompleted >= PR_DENSITY_STRONG
    : prsThisWeek > 0;
  const slopeStrong = blockE1rmSlopePct != null && blockE1rmSlopePct >= BLOCK_SLOPE_STRONG_PCT;
  if (trainingPerformance === 'exceeded' || ((prStrong || slopeStrong) && sessionAdherence >= 0.9)) return 1;
  if (trainingPerformance === 'dropped' || sessionAdherence < 0.5) return 4;
  if (trainingPerformance === 'struggled' || sessionAdherence < 0.75) return 3;
  if (trainingPerformance === 'hit' || sessionAdherence >= 0.75) return 2;
  return 2;
}

/**
 * Stage 4 (founder order 2026-08-09, blueprint §3.3; cause-gating from
 * the Stage 4 adversarial review): week-in-block fatigue context. An
 * observed recovery grade 3 in the block's PEAK week (the final
 * accumulation week) is the ramp doing its job — expected accumulating
 * fatigue — so the push/hold branch reads it as a 2. The softening is
 * STRICTLY cause-gated: only a grade 3 caused by SORENESS with decent
 * energy and no high life stress is the ramp talking. A grade 3 from
 * low energy or high stress (PIPE-001: stress can only worsen the read,
 * never improve it) is never softened. It is also NEVER softened when:
 * the grade is 4 (deload thresholds untouched), the week is anything
 * but the peak (an early grade 3 is a genuine early warning), or the
 * fatigue is persistent — EITHER counter (>= 1 prior poor-recovery week
 * or >= 1 prior grade-3 soreness week) means it predates the peak.
 * Blocks shorter than 3 accumulation weeks have no meaningful ramp to
 * accumulate fatigue from, so no softening there either.
 */
function contextAdjustedRecovery(recoveryScore, {
  blockWeekIndex = null,
  blockAccumWeeks = null,
  consecutivePoorRecoveryWeeks = 0,
  consecutiveGrade3RecoveryWeeks = 0,
  sorenessScore = null,
  energyScore = null,
  stressScore = null,
} = {}) {
  const isPeakWeek = Number.isFinite(blockWeekIndex) && Number.isFinite(blockAccumWeeks)
    && blockAccumWeeks >= 3 && blockWeekIndex === blockAccumWeeks;
  // T3: a soreness-4 week that was softened from grade 4 to 3 is NEVER eased
  // further into a push (that would add sets the old rule would have cut).
  const sorenessDriven = sorenessScore != null && sorenessScore >= 3 && sorenessScore < 4
    && (energyScore == null || energyScore >= 3)
    && (stressScore == null || stressScore < 4);
  if (recoveryScore === 3 && isPeakWeek && sorenessDriven
    && consecutivePoorRecoveryWeeks < 1 && consecutiveGrade3RecoveryWeeks < 1) return 2;
  return recoveryScore;
}

/**
 * Autoregulation matrix: recovery (1–4) × performance (1–4) → volume signal.
 * Returns: { volumeDelta: -2|-1|0|1|2|3, trainingSignal: 'reduce'|'hold'|'push', deloadFlag: boolean }
 *
 * Stage 4: `recoveryForPush` is the week-context-adjusted recovery grade
 * used ONLY by the hold/push branches; the deload branch always reads the
 * RAW grade (the founder red line: deload thresholds unchanged).
 */
function autoregulationMatrix(recoveryScore, performanceScore, recoveryForPush = recoveryScore) {
  // Deload: recovery 4 regardless of performance, or both 3+4 — RAW grade.
  if (recoveryScore === 4 || (recoveryScore >= 3 && performanceScore >= 4)) {
    return { volumeDelta: -2, trainingSignal: 'reduce', deloadFlag: true };
  }
  // Hold: either dimension is 3 (but not both at extreme)
  if (recoveryForPush === 3 || performanceScore === 3) {
    return { volumeDelta: 0, trainingSignal: 'hold', deloadFlag: false };
  }
  // Push: both at 1 or 2
  if (recoveryForPush === 1 && performanceScore === 1) {
    return { volumeDelta: 3, trainingSignal: 'push', deloadFlag: false };
  }
  if (recoveryForPush === 1 || performanceScore === 1) {
    return { volumeDelta: 2, trainingSignal: 'push', deloadFlag: false };
  }
  // Both 2
  return { volumeDelta: 1, trainingSignal: 'push', deloadFlag: false };
}

// ─── Phase configuration ──────────────────────────────────────────────────────

// EN-4 (founder rulings 2026-07-02): the dead agg_cut/mod_cut rows are gone —
// coachingGoals.phaseToCoachingKey has never emitted them, so no stored user
// can hold them (an unknown key falls back to maint below). recomp is LIVE:
// the recomp phase maps here at -0.125 %/wk instead of aliasing to maint.
// recomp is deliberately NOT a cut (isCut: false): it must never gain the cut
// levers (calorie resize, refeed, diet break, macro cycling) — pinned by
// phaseVocab.en4.replay.test.js V3.
const PHASE_CONFIG = {
  mild_cut:  { label: 'Mild cut',        goalRatePct: -0.375, isCut: true, isBulk: false },
  recomp:    { label: 'Hold muscle, lose fat', goalRatePct: -0.125, isCut: false, isBulk: false },
  maint:     { label: 'Maintenance',     goalRatePct: 0,      isCut: false, isBulk: false },
  mild_bulk: { label: 'Lean bulk',       goalRatePct: 0.1875, isCut: false, isBulk: true },
  mod_bulk:  { label: 'Lean bulk',       goalRatePct: 0.375,  isCut: false, isBulk: true },
};

// Steps target bands by phase (lower, upper in steps/day)
const STEPS_BANDS = {
  mild_cut:  { lower: 9000,  upper: 11000 },
  recomp:    { lower: 9000,  upper: 11000 },
  maint:     { lower: 8000,  upper: 10000 },
  mild_bulk: { lower: 7000,  upper: 9000  },
  mod_bulk:  { lower: 7000,  upper: 9000  },
};

// Map the coaching-phase vocabulary used upstream (coachingGoals
// TRAINING_PHASES.coachingPhaseKey) onto the keys this module configures.
// 'bulk' ("Build muscle (bulk)" / "Strength + size", a moderate surplus) had
// no PHASE_CONFIG/STEPS_BANDS entry, so it silently fell through to
// maintenance: a bulking user was coached at a 0% goal rate and never
// recognised as on-target for their surplus. Map it to mod_bulk.
const PHASE_ALIASES = { bulk: 'mod_bulk' };

function normalisePhaseKey(goalPhase) {
  return PHASE_ALIASES[goalPhase] ?? goalPhase;
}

// E3 P3 (elite coaching standards round two, 2026-12-20): a person whose chosen
// nutrition goal is "Lose weight (fast)" (aggressive_cut, -22 %) was judged
// against the steady cut's -0.375 %/week, so a healthy 0.6 %/week loss read as
// "dropping faster than the rate you chose" and the coach ADDED calories. The
// fast cut is judged against -0.6 %/week, strictly inside the 0.8 %/week
// max-safe-loss caution (nutritionEngine MAX_SAFE_LOSS_RATE), which is not
// touched. The steady cut's own rate stays a second on-target rate
// (`alsoOnTargetRatePct`): the slow side keeps today's tolerance, so the new rule
// can only STOP an upward correction, never start a deeper cut sooner than before.
const FAST_CUT_GOAL_RATE_PCT = -0.6;

export function phaseConfig(goalPhase, experienceLevel = null, nutritionGoal = null) {
  const key = normalisePhaseKey(goalPhase);
  const base = PHASE_CONFIG[key] ?? PHASE_CONFIG.maint;
  if (key === 'mild_cut' && nutritionGoal === 'aggressive_cut') {
    return { ...base, goalRatePct: FAST_CUT_GOAL_RATE_PCT, alsoOnTargetRatePct: base.goalRatePct };
  }
  // N1 (elite coaching standards round one, 2026-12-20): a GAINING phase's goal
  // rate follows the lifter's experience by the same factor the surplus uses
  // (nutritionEngine.surplusExperienceFactor), so an advanced lifter on a
  // deliberately small surplus is judged against a rate that surplus can
  // deliver. Cutting, recomp and maintenance are never scaled; an unknown
  // experience reads as intermediate (x1), byte-identical to before.
  if (!base.isBulk) return base;
  const factor = surplusExperienceFactor(experienceLevel, key);
  if (factor === 1) return base;
  return { ...base, goalRatePct: base.goalRatePct * factor };
}

function stepsBand(goalPhase, bodyweightKg = null) {
  const band = STEPS_BANDS[normalisePhaseKey(goalPhase)] ?? STEPS_BANDS.maint;
  // Reduce upper band for very large athletes
  if (bodyweightKg && bodyweightKg > 100) {
    return { lower: band.lower, upper: band.upper - 1000 };
  }
  return band;
}

// ─── "Why this week" copy library ────────────────────────────────────────────
// Tagged by signal type. All strings are ≤ 2 sentences, plain English.
// NO jargon: no MEV/MAV/MRV/RIR/RPE/mesocycle/deload.

// User-facing reason strings surfaced under the coaching header on
// CoachOutputScreen. Founder decision 2026-06-03: state the call plainly
// without naming "Precision Coaching" in every line. The header carries the
// branding; the body reads like a coach talking. Terse, factual, mirror-data.
//
// Voice rules: docs/COACHING_VOICE_SYNTHESIS_LOCKED.md. Honesty test
// applied to every line.
const WHY_LIBRARY = {
  on_target_holding: [
    "Your weight trend is right where your plan aims. Same again this week.",
  ],
  // Lead review 2026-09-26: the ladder's last branch used to be
  // on_target_holding for EVERY week without a change, so an off-target
  // week that was waiting (not enough off-target weeks yet, a recent change
  // still settling, a hold) told the athlete their weight was on target.
  // The branch now reads the engine's own onTarget.
  holding_off_target: [
    "Your weight trend is not at the rate your plan aims for yet. Your calorie target stays the same this week.",
  ],
  holding_no_trend: [
    "There are not enough weigh-ins yet to read your weight trend, so your targets stay the same this week.",
  ],
  off_target_cal_up: [
    "Your weight trend is not at the rate your plan aims for, so your calorie target goes up.",
  ],
  off_target_cal_down: [
    "Your weight trend is not at the rate your plan aims for, so your calorie target comes down.",
  ],
  recovery_lagging: [
    "Your recovery is down. Your calorie target stays the same until it is back.",
  ],
  performance_regressed: [
    "Your strength is dipping. Your calorie target stays the same until your strength steadies.",
  ],
  // The weight read is off (weightReadOff): said without a word of weight.
  training_and_recovery: [
    "This week's review is based on your training and your recovery.",
  ],
  building_baseline: [
    "Your coach reads everything you log from day one, and changes nothing until there is enough to go on.",
  ],
  stabilise_sessions: [
    "Most of this week's planned workouts did not happen. That is not enough to judge the plan on, so nothing changes.",
  ],
  steps_bump: [
    "Your weight is behind target, so your step target goes up: it is the least tiring change to make.",
  ],
  deload_suggested: [
    "Your coach suggests a recovery week next week. One recovery week now sets up stronger weeks after it.",
  ],
  diet_break_suggested: [
    "Tiredness and hunger usually build up over a long cut. A short break lets both settle before the next stretch.",
  ],
  push_volume: [
    "Your recovery is good and your training does not point to holding back, so there is room for more sets.",
  ],
  // Founder ruling, 26 Dec 2026: a good week into the block's own recovery week. The card above it names the week.
  recovery_week_ahead: [
    "You trained well this week, so your plan carries on as it is.",
  ],
  recovery_week_now: [
    "This week was lighter on purpose, so nothing is added from it.",
  ],
  // D15 (founder ruling 2026-07-09): fires only when exceededEscalationApplied
  // is true, i.e. only on the week the bounded one-step escalation actually
  // moves a number. No streak/shame framing, no mention of weight, body or
  // intake (training-volume-only), matches the existing push_volume register.
  exceeded_escalation: [
    "You have been ahead of your plan for three weeks running, so your coach is moving you along a little faster this week.",
  ],
  low_data_weight: [
    "Only a few weigh-ins this week. Your weight trend gets clearer with more daily weigh-ins.",
  ],
  ffm_floor_hold: [
    "Your calorie target holds. You are already eating at or below what we estimate your lean mass needs.",
  ],
  rapid_loss_corrected: [
    "Weight dropped fast this week with low energy, so calories go up now rather than waiting two weeks.",
  ],
};

/** The training note when the week ahead, or this one, is the recovery week. The card's row names the week itself. */
export const RECOVERY_WEEK_NOTE = Object.freeze({
  next: 'Fewer sets and easier effort, with the same exercises and the same weights.',
  now: 'Fewer sets and easier effort this week, with the same exercises and the same weights.',
});

/** Best coach P7: the signs behind a suggested recovery week, in one sentence. */
export function recoveryWeekWhy({ poorRecoveryWeeks = 0, slowRecovery = false, shortSleep = false } = {}) {
  const n = Number.isFinite(poorRecoveryWeeks) ? Math.round(poorRecoveryWeeks) : 0;
  const signs = [
    n >= 2 ? `your energy or soreness has been poor for ${n} check-ins in a row` : null,
    slowRecovery ? "this week's check-in shows you are not recovering between workouts" : null,
    shortSleep ? 'you slept under 6 hours a night with low energy' : null,
  ].filter(Boolean);
  if (!signs.length) return WHY_LIBRARY.deload_suggested[0];
  const list = signs.length === 1 ? signs[0] : `${signs.slice(0, -1).join(', ')} and ${signs[signs.length - 1]}`;
  return `${list.charAt(0).toUpperCase()}${list.slice(1)}, so your coach suggests a recovery week next week. One recovery week now sets up stronger weeks after it.`;
}

/** The first weeks of a plan with the weight read off: nothing is asked for and no reason is named. */
export const WEIGHT_READ_OFF_NOTE = 'Your targets stay as they are this week.';
const RAISE_NOTE_NO_WEIGHT = 'Your daily calories go up a little this week.';

function pickWhy(keys, seed = 0) {
  const pool = keys.flatMap(k => WHY_LIBRARY[k] ?? []);
  if (!pool.length) return "Continue as planned. Check back next week.";
  return pool[seed % pool.length];
}

/**
 * PIPE-003: lift lightweight structured flags out of the free-text note rather
 * than collapsing it to a single yes/no. The boolean hasUnusualEvent still
 * drives the confidence hold; these flags let the engine treat an illness or
 * injury week as a safety reason to hold progression and let callers surface
 * the context. Deliberately simple word matching, not NLP. Word boundaries
 * keep "ill" from firing on "will"/"skill" and "pain" stays its own token.
 */
export function parseNoteFlags(notes) {
  const flags = { travel: false, illness: false, injury: false, missedLogging: false, menstrual: false };
  if (!notes || typeof notes !== 'string') return flags;
  const t = notes.toLowerCase();
  flags.travel = /\b(travel\w*|holiday|vacation|flight|flying|hotel|trip|away)\b/.test(t);
  flags.illness = /\b(ill|illness|sick|cold|flu|fever|virus|covid|unwell|poorly)\b/.test(t);
  flags.injury = /\b(injur\w*|tweak\w*|strain\w*|sprain\w*|hurt|pulled|pain)\b/.test(t);
  flags.missedLogging = /\b(forgot|missed|untracked)\b/.test(t) || /did\s*n[o']?t?\s*log/.test(t) || /no\s+log/.test(t);
  flags.menstrual = /\b(period|menstr\w*|pms)\b/.test(t) || t.includes('time of the month');
  return flags;
}

/**
 * ALGO-004: the single source of truth for translating the check-in's stored
 * calorie answer ('yes'/'no'/'untracked') into the engine vocabulary
 * ('hit'/'under'/'over'/'no'/'untracked'). Used by the coach screen at load,
 * by the history builder, and by tests, so the stored and runtime vocabularies
 * can't drift across the persistence boundary. avgKcal + targetKcal split a
 * plain 'no' into a direction; without them a 'no' stays a neutral off-target
 * rather than guessing a direction and sizing a correction the wrong way.
 */
export function mapCalsAdherence(raw, avgKcal = null, targetKcal = null) {
  if (raw == null) return null;
  if (raw === 'untracked' || raw === 'hit' || raw === 'under' || raw === 'over') return raw;
  if (raw === 'yes') return 'hit';
  if (raw === 'no') {
    if (avgKcal != null && targetKcal) return avgKcal < targetKcal ? 'under' : 'over';
    return 'no';
  }
  return raw;
}

// ─── Main algorithm ───────────────────────────────────────────────────────────

/**
 * runWeeklyCoach(inputs) → output card object
 *
 * @param {object} inputs
 * @param {object|null}   inputs.checkin                    - from weekly_checkins row (camelCase)
 * @param {Array}         inputs.morningWeights             - [{weightKg, loggedAt}] last 14 days
 * @param {number}        inputs.sessionsCompleted
 * @param {number}        inputs.sessionsPlanned
 * @param {number}        inputs.prsThisWeek
 * @param {string}        inputs.goalPhase                  - 'mild_cut'|'recomp'|'maint'|'mild_bulk'|'mod_bulk' (or the 'bulk' alias)
 * @param {number}        inputs.weeksInPhase               - weeks since phase was set
 * @param {number|null}   inputs.evidencedWeeksInPhase      - C6 P-2 (D97-20): distinct weeks in this
 *   phase with a saved weekly run, caller-derived. Bounds CLAIM copy only (week label, diet-break
 *   wording); never the phase clock, gates or triggers. Null = claims behave as before.
 * @param {number}        inputs.consecutiveOffTargetWeeks  - weeks trend has been off-target same direction
 * @param {number|null}   inputs.lastOffTargetDirection     - the previous review's trend.offTargetDirection
 *   (1 above the planned rate, -1 below it, null unknown). When it is the opposite of this week's, the
 *   run above is not the same direction and restarts at 0.
 * @param {number}        inputs.consecutivePoorRecoveryWeeks
 * @param {number}        inputs.consecutiveExceededWeeks   - D15 (founder ruling 2026-07-09): consecutive
 *   PRIOR weeks whose check-in trainingPerformance verdict was 'exceeded' (checkinDerive.js's
 *   over-performance case). Caller-derived from logged history exactly like the two counters
 *   above; gates the bounded one-step volume escalation below, never invents the underlying signal.
 * @param {boolean}       inputs.calmMode                   - D15: wellbeing calm-mode read. Gates ONLY
 *   the sustained over-performance escalation (never the base weekly push signal, which stays
 *   unsuppressed like every other training-only surface in this file).
 * @param {number|null}   inputs.blockWeekIndex             - Stage 4: live block week (1-based); null when
 *   no live block (including completed_awaiting_decision).
 * @param {number|null}   inputs.blockAccumWeeks            - Stage 4: accumulation weeks (plannedWeeks - 1).
 * @param {number|null}   inputs.blockE1rmSlopePct          - Block-so-far e1RM slope (%) from
 *   blockMetrics; an alternative strong-performance route to PR density. Wired C10G (F-6) via
 *   blockLedgerRunner.computeLiveBlockSlopePct; null means no reading, never "flat".
 * @param {string|null}   inputs.lastCalAdjustmentDirection - 'up'|'down'|null
 * @param {number}        inputs.lastCalAdjustmentWeeksAgo  - weeks since last cal change (cooldown)
 * @param {number|null}   inputs.currentCalTarget           - kcal/day, or null if not set
 * @param {number}        inputs.currentStepsTarget
 * @param {number|null}   inputs.bodyweightKg
 * @param {string}        inputs.units                      - 'kg'|'lbs'
 * @param {boolean}       inputs.scoffPositive              - wellbeing screen was positive; gates deficit suggestions
 * @param {number}        [inputs.nowMs]                    - injectable clock (epoch ms); defaults to Date.now()
 */
/** D226 addendum: the weeks at the start of a gain phase in which a fast gain is read as settling (water and glycogen), not as off target. */
export const GAIN_SETTLE_WEEKS = 4;

export function runWeeklyCoach(inputs) {
  const {
    // F10 (EN-5): the engine's single clock read. Every time-anchored read in
    // this run (7-day trend cutoff, steps today-key fallback, diet-break weeks,
    // refeed cadence, ED-detector trend) uses this ONE value, so identical
    // inputs + the same nowMs give byte-identical outputs. Defaulting here at
    // the public entry keeps every existing caller unchanged; the clock is
    // never read a second time inside the run.
    nowMs = Date.now(),
    checkin,
    // CC31 (section 20): the physicalConstraint fact, assembled by the
    // caller from the capability lane's own reads (never inside this
    // pure engine). null = no active restriction, byte-identical to
    // every existing caller.
    physicalConstraint = null,
    // D226 (founder decision 2026-10-12): in a gain phase, the fastest weekly
    // gain (% bodyweight) still read as on target. The caller sets it from the
    // person's private training status (never passed here by name, never in
    // the output). null = the phase's own band, byte-identical to every
    // existing caller. Gain phases only: a cut is never widened.
    gainCeilingPct = null,
    // N1: the lifter's experience ('beginner' | 'intermediate' | 'advanced' |
    // 'competitive'), caller-supplied like gainCeilingPct. null / unknown =
    // intermediate (x1): every existing caller is byte-identical. Scales the
    // GAINING goal rate only.
    experienceLevel = null,
    // Best coach 2.1: the coaching rates of the one or two reviews just before this one, newest first
    // (bestCoach/trailingWeeks.priorWeekRates). Absent: the off-target count alone decides, as before.
    priorWeekRates: priorWeekRatesIn = null,
    // Best coach 2.3 (D269): the weekday pattern in the food diary (bestCoach/weekdayPatterns.intakePattern), or null.
    intakePattern: intakePatternRead = null,
    // The hold types on the last four weeks' reviews (bestCoach/weekChanged.recentHoldTypes): a one-week hold is one week.
    recentHoldTypes: recentHolds = [],
    // E3 P3: the person's chosen NUTRITION goal key (nutrition_targets.goal),
    // caller-supplied, a pure input. Only 'aggressive_cut' on a cut phase
    // changes anything; null / unknown / missing is byte-identical to before.
    nutritionGoal = null,
    morningWeights: _loggedWeights = [],
    sessionsCompleted: _sessionsCompletedRaw = 0,
    sessionsPlanned: _sessionsPlannedRaw = 3,
    prsThisWeek: _prsThisWeekRaw = 0,
    goalPhase = 'maint',
    trainingGoal = null,
    weeksInPhase: _weeksInPhaseRaw = 1,
    // C6 P-2 (D97-20): distinct weeks in this phase with real coached
    // evidence (saved weekly runs), caller-derived like the consecutive-week
    // counters. The phase CLOCK is untouched (gates, deload and diet-break
    // triggers still read wall-clock weeksInPhase); this input only bounds
    // the CLAIMS the run makes about the user's past, so months away can
    // never be narrated as continuously coached months. Null (every legacy
    // caller) keeps claims byte-identical to before.
    evidencedWeeksInPhase: _evidencedWeeksRaw = null,
    goalStartDate = null,
    // A diet break with a length (lib/dietBreak.js dietBreakRecord), or null: none, or one started without a length.
    dietBreak = null,
    consecutiveOffTargetWeeks: _consecutiveOffTargetWeeks = 0,
    lastOffTargetDirection = null,
    consecutivePoorRecoveryWeeks = 0,
    // D15 (founder ruling 2026-07-09, plan-G section 3): sustained
    // over-performance counter, threaded in exactly like the two counters
    // above rather than recomputed inside the engine, so the engine stays
    // pure and the derivation lives with the other consecutive-week reads
    // at the caller (CoachOutputScreen). Default 0 keeps every existing
    // caller (tests, the simulator harness) byte-identical.
    consecutiveExceededWeeks = 0,
    // D15: defaults false so every existing caller is unaffected. See the
    // ED-SAFETY note above the escalation block below for why this is the
    // one training-only signal in this file that IS calm-mode-gated.
    calmMode = false,
    // Stage 4 (2026-08-09, blueprint §3.3): week-in-block fatigue context.
    // blockWeekIndex is the live block week (1-based); blockAccumWeeks the
    // number of accumulation weeks (plannedWeeks - 1). Callers pass null
    // when no live block exists (including a finished block awaiting its
    // decision), which keeps the engine byte-identical to before.
    blockWeekIndex = null,
    blockAccumWeeks = null,
    // Founder ruling, 26 Dec 2026: where the decision's own week stands against the block's recovery week, read from
    // the stored week rows (blockWeek.decisionBlockWeek). 'next': the week ahead is a recovery week. 'now': the week
    // reviewed is one. Null (every other caller): the run is byte-identical to before.
    recoveryWeek = null,
    // A caller-supplied block-so-far e1RM slope (%) from
    // blockMetrics.computeBlockPerformance, combined across the live
    // block's trained muscles by blockMetrics.effectiveBlockSlopePct and
    // supplied by CoachOutputScreen (C10G F-6 wired this; it had been an
    // unused seam since Stage 4). Null keeps the legacy PR-only
    // performance read, so every other caller is unchanged.
    blockE1rmSlopePct = null,
    // Stage 4 review remediation: consecutive prior weeks whose check-in
    // soreness was already grade-3 territory (sorenessScore >= 3),
    // caller-derived like the sibling counters. The poor-recovery counter
    // only sees energy <= 2 / soreness >= 4, so without this a user sore
    // every single week would still read as "expected peak fatigue".
    consecutiveGrade3RecoveryWeeks = 0,
    // D18 (founder decision 2026-07-09, plan-F §4.4): optional caller-supplied
    // photo-corroboration signal, { eligible: boolean, direction: 'supports' |
    // 'conflicts' | null }. Defaults null so every existing caller is
    // Campaign 23 R2 (D99, superseding D18's render-time-only split): the
    // COARSE photo-corroboration basis, {eligible, scanDirection} only —
    // built by buildPhotoCorroborationBasis (progressScanCheckInEvidence.js)
    // from the bounded scan summary; never a score, band, estimate, id or
    // measurement. It can ONLY raise the EMITTED data-confidence by one
    // bounded step (see the PHOTO CORROBORATION block before the return);
    // it never reaches any calorie/macro/training/floor path, and the
    // direction is resolved HERE against this run's own emitted trend so
    // 'supports' always means "agrees with the decision actually made".
    photoCorroborationBasis = null,
    lastCalAdjustmentDirection: _lastCalAdjustmentDirection = null,
    lastCalAdjustmentWeeksAgo = 99,
    currentCalTarget = null,
    // PIPE-007 (by design, founder 2026-06-08): weekly coaching decisions run
    // off total calories and weight trend, not macro adherence. Protein
    // sufficiency is set at plan time, not policed weekly here. (The
    // currentProteinG/CarbsG/FatG and lastRefeedAt inputs fed the carb cycle
    // and the refeed cadence; both were retired under the one-daily-truth law
    // - Campaign 17A - so the coach no longer reads them.)
    // Campaign 19 canonical authority. Legacy callers may still provide only
    // currentMaintenanceKcal; production supplies maintenanceAuthority and the
    // learned residual is never reconstructed from a weekly adjustment.
    currentMaintenanceKcal: _currentMaintenanceKcal = null,
    maintenanceAuthority = null,
    currentStepsTarget = 8000,
    // Whether a daily step target is in play. DORMANT IN PRODUCTION
    // (comment corrected 2026-08-10, Campaign 4 review; behaviour
    // unchanged). It used to say the user opts out "at setup or in
    // Settings" - there is no such control, and there never is one today:
    // the ONLY production call site (CoachOutputScreen: "Step targets are
    // not part of the shipped coaching product") passes stepsEnabled:false
    // with currentStepsTarget:0, so every branch below that needs a step
    // target is unreachable in the shipped app. The default stays true so
    // prior callers and the engine's own tests are unchanged. Whether to
    // revive or retire the steps lever is an open product call, recorded
    // as founder item FR-C4-11. When false the coach makes no step
    // prescription; any deficit change comes from the calorie side.
    stepsEnabled = true,
    bodyweightKg = null,
    units = 'kg',
    scoffPositive = false,
    // FFM-floor safety context (Move #1). Optional; floor only fires
    // when the caller supplies a 7-day intake average AND at least 5
    // days of food data within that window. Body composition inputs
    // determine which FFM path computeFFMFloor takes.
    bodyFatPercent = null,
    bodyFatSource = null,
    sex = null,
    // Engine review 2026-12-24 (4.5): with these known, a person under 18 or
    // under a BMI of 18.5 is never taken further under maintenance. Null = unknown.
    ageYears = null,
    heightCm = null,
    // 'pregnant' | 'postnatal' | 'unknown' (the profile is not read yet) | null (founder ruling, 24 Dec 2026). The weight
    // read is off: no weigh-ins are asked for or missed, no verdict, no change from the trend. It only withholds: the
    // rapid-loss correction, the detector and every floor run exactly as they do without it.
    pregnancy = null,
    // C10D: cycle awareness is an EXTRA opt-in above Article 9 consent and
    // defaults OFF. Defaulting false here means any caller that has not
    // explicitly passed it gets no cycle-specific interpretation - the
    // permission fails closed, as a privacy opt-in must.
    cycleTrackingEnabled = false,
    // CAMPAIGN 18 outcome follow-up: the interventions the user has actually
    // ACCEPTED, most-recent-first, from coachIntervention.interventionsFromHistory.
    // Optional; an empty list leaves every existing caller byte-identical.
    priorInterventions = [],
    // CAMPAIGN 18 job B: recommendations the user has explicitly DECLINED,
    // most-recent-first, from coachDecline.declinesFromHistory. Optional.
    priorDeclines = [],
    // C18 adversarial closure job B4: the muscles whose volume the ATHLETE
    // sets by hand (effectiveLandmarks.getManualLandmarks). A volume change
    // cannot be judged on a dial the user is holding themselves, so this
    // reaches the context and confounds any volume outcome read against it.
    // Optional; an empty list leaves every existing caller byte-identical.
    manualVolumeMuscles = [],
    // Every logged day, part-logged days included. Only the lean-mass floor reads these when the pair below is given.
    recentIntakeAvgKcal = null,
    recentIntakeDaysLogged = 0,
    // Full days of food only (food/fullDays.js): what every coaching judgement reads. Left out, the pair above stands in.
    fullDayIntakeAvgKcal = null,
    fullDaysLogged = undefined,
    // Campaign 1 P0-7 D1: true when the intake read THREW (as opposed to a
    // genuinely empty diary). The FFM floor gate cannot evaluate without
    // intake, so a failed read holds any calorie CUT rather than letting
    // the cut proceed floor-blind.
    intakeReadFailed = false,
    // Wave-3 review + founder decision 2026-07-02: epoch ms of the most
    // recently COMPLETED weekly check-in (the caller reads it from the
    // check-in store). Gates B1's food-diary stand-in: a skipped week only
    // adjusts while a completed check-in exists within the last 14 days,
    // because the cycle flag, energy score and most ED-detector signals
    // only exist inside a check-in. Missing/unknown fails toward the freeze.
    lastCheckinAt = null,
    // ED-pattern detector context (Move #2). Optional: when not
    // supplied the detector is skipped. recentWeeklyHistory is
    // most-recent-first, each entry { energy, adherence, hasCheckin,
    // hasFoodData }. goalLockAdvanced no longer changes the firing
    // threshold (F-120): two signals fire for everyone. edPatternOpen is the current open flag
    // state read from the DB (so we know whether to check for
    // clearance instead of for a fresh raise).
    recentWeeklyHistory = null,
    goalLockAdvanced = false,
    edPatternOpen = false,
    // Move #4 differential paywall context. Trigger only fires for
    // free-tier users; paid tiers carry the
    // 'differential_paywall_disabled' feature flag per
    // COMPLETE_TIER_SCOPE_LOCKED.md. hasUsedTrial selects the CTA
    // (try_pro_14d vs buy_pro). weeksLiftStalled and missingTdeeSignal
    // are caller-computed: weeksLiftStalled from insightsEngine's
    // stalled_lift signal duration; missingTdeeSignal true when
    // reported calorie adherence and observed weight movement
    // contradict (caller does the comparison).
    userTier = 'complete',     // default to complete keeps closed-test users out
    hasUsedTrial = false,
    weeksLiftStalled = null,
    missingTdeeSignal = false,
    blockEnded = false,
    // COMP-026 (B) step-trend modifier inputs. Optional; null/absent leaves
    // every prior caller byte-identical (no modifier, update gain stays 0.50).
    // dailyStepsSeries is getDailyStepsRange output over ~42 days
    // ([{ entryDate, steps, source }]); stepsTodayKey anchors the recent/
    // baseline windows and defaults to today (a test can pin it).
    dailyStepsSeries = null,
    stepsTodayKey = null,
  } = inputs;

  const currentMaintenanceKcal = maintenanceAuthority
    ? maintenanceAuthority.effectiveMaintenanceKcal
    : _currentMaintenanceKcal;

  // Defensive sanitisation. These come from DB counts and date math; coerce any
  // non-finite value to a safe integer so it can never leak into user-facing
  // copy (e.g. "You hit all -Infinity of your sessions" or "Week Infinity").
  const _safeInt = (v, d) => (Number.isFinite(v) ? Math.max(0, Math.round(v)) : d);
  const sessionsCompleted = _safeInt(_sessionsCompletedRaw, 0);
  const sessionsPlanned = _safeInt(_sessionsPlannedRaw, 3);
  const prsThisWeek = _safeInt(_prsThisWeekRaw, 0);
  const weeksInPhase = Number.isFinite(_weeksInPhaseRaw) ? Math.max(1, Math.round(_weeksInPhaseRaw)) : 1;
  // C6 P-2 (D97-20): evidence-bounded phase claims. weeksInPhase stays the
  // wall-clock phase clock for every gate and trigger (NOT reset, NOT
  // decayed - D91-25 untouched). But copy that asserts what the user has
  // been doing ("Week N", "below maintenance for N weeks") must not count
  // weeks with no coached evidence. A one-week tolerance absorbs the
  // boundary week either side of a phase start, so a continuously coached
  // user's numbers are unchanged; a genuine gap switches the claims to the
  // evidenced count and to set-age wording that asserts only provable facts.
  const evidencedWeeksInPhase = Number.isFinite(_evidencedWeeksRaw)
    ? Math.max(1, Math.min(weeksInPhase, Math.round(_evidencedWeeksRaw)))
    : null;
  const weightReadOff = !!pregnancy;
  const phaseClaimGap = evidencedWeeksInPhase != null && evidencedWeeksInPhase < weeksInPhase - 1;
  const claimedWeeksInPhase = phaseClaimGap ? evidencedWeeksInPhase : weeksInPhase;

  // Engine review 2026-12-24 (3.21, 4.3): one set of weigh-ins for the whole
  // run. A future-dated row is not evidence for anything, the rapid-loss read
  // included, and one implausible reading cannot decide a week on its own.
  const pastWeights = _loggedWeights.filter((w) => !(Number(w?.loggedAt) > nowMs));
  const morningWeights = withoutImplausibleWeighIns(pastWeights);

  // ── DATA CONFIDENCE ───────────────────────────────────────────────────────
  // F10 (EN-8): "this week's weigh-ins" counts DISTINCT local calendar days,
  // not raw rows. morningWeights spans ~14 days and can carry same-day
  // duplicates (re-weighs, import/sync artefacts), so the raw row count let
  // three weigh-ins on ONE day pass the 3-weigh-in gate as a week of data.
  // Timestamped rows are deduped by localDayKey and windowed to the 7 days
  // ending at the most recent weigh-in (data-anchored, not clock-anchored, so
  // the read stays pure); rows without a usable timestamp cannot be deduped or
  // windowed and keep counting one each, exactly as before. The result is
  // always <= the old row count, so this gate can only ever HOLD more than
  // before — never adjust more.
  const weighInDayCount = (() => {
    const rows = (Array.isArray(pastWeights) ? pastWeights : []).filter(Boolean);
    const timed = rows.filter((w) => Number.isFinite(Number(w.loggedAt)));
    const untimed = rows.length - timed.length;
    if (!timed.length) return untimed;
    // C6 R-1 (D97-22): the week window is anchored on nowMs, the engine's
    // one injected clock - NOT on the newest row. Data-anchoring meant a
    // user whose last seven weigh-ins were six months ago scored a full
    // week of "this week's" data, cleared the hold at high confidence and
    // could be cut on a trend that was never measured. Clock-anchoring is
    // strictly more conservative: the count can only fall, so the data
    // hold can only fire MORE often, never less. Purity is unchanged
    // (nowMs is already a pure input; every sibling window uses it).
    const weekWindowStartMs = nowMs - 7 * 86400000;
    const distinctDays = new Set(
      timed
        // Campaign 21 temporal finding 5: bounded on BOTH sides - a
        // clock-skewed future row must not inflate the confidence count
        // (that would weaken the data hold, the anti-conservative direction).
        .filter((w) => Number(w.loggedAt) >= weekWindowStartMs && Number(w.loggedAt) <= nowMs)
        .map((w) => localDayKey(Number(w.loggedAt))),
    );
    return distinctDays.size + untimed;
  })();
  const confidence = assessDataConfidence({
    weigh_ins: weightReadOff ? 7 : weighInDayCount, // not read, so never too few
    adherenceKnown: checkin?.calsAdherence !== 'untracked' && checkin?.calsAdherence != null,
    weeksInPhase,
    // Engine review 2026-12-24 (3.4): only the person's own words can flag an
    // unusual week. The check-in screen appends its own "Joint pain flagged
    // this week." and "Sore: ..." sentences to the note, and those are the
    // same structured answers the engine already reads (PD-3, noteFlags below).
    hasUnusualEvent: !!stripAutoNotes(checkin?.notes),
  });

  // E3 P3: calm mode and an open ED flag keep today's judgement exactly (the fast-cut rate is not applied).
  const phase = phaseConfig(goalPhase, experienceLevel, (calmMode || edPatternOpen) ? null : nutritionGoal);
  const energyScore    = checkin?.energyScore    ?? null;
  const sorenessScore  = checkin?.sorenessScore  ?? null;
  // PIPE-001: stress (1 low … 5 very high) feeds recovery scoring below.
  const stressScore    = checkin?.stressScore    ?? null;
  const calsAdherence  = checkin?.calsAdherence  ?? 'untracked';
  // What every coaching judgement below reads. The lean-mass floor keeps the every-logged-day pair as well.
  const coachIntakeAvgKcal = fullDaysLogged === undefined ? recentIntakeAvgKcal : fullDayIntakeAvgKcal;
  const coachIntakeDays = Number(fullDaysLogged === undefined ? recentIntakeDaysLogged : fullDaysLogged) || 0;
  const coachIntakeBar = fullDaysLogged === undefined ? MIN_INTAKE_DAYS : MIN_FULL_INTAKE_DAYS;
  const coachIntake = {
    recentIntakeAvgKcal: coachIntakeAvgKcal, recentIntakeDaysLogged: coachIntakeDays,
    countsFullDays: fullDaysLogged !== undefined,
  };
  // PIPE-004 (kept by design): stepsAdherence is a legacy subjective chip the
  // current check-in no longer collects. It stays as an explicit fallback for
  // old rows that carry it (used in WHAT'S WORKING below); modern rows pass
  // stepsAvg instead. Founder decision 2026-06-08: keep the fallback, don't
  // drop it, so historical check-ins still read correctly.
  const stepsAdherence = checkin?.stepsAdherence ?? null;
  // Week's average steps: auto when 4+ days are registered, else the manual
  // figure the user typed on the check-in. A secondary signal: it refines the
  // step note and stops the coach raising a target the user is not yet
  // hitting. Null on legacy check-ins, in which case behaviour is unchanged.
  const stepsAvg       = checkin?.stepsAvg       ?? null;
  const cycleOverride  = !!(checkin?.cycleOverride);
  const sleepHours     = checkin?.sleepHours     ?? null;

  // Seed for rotating copy variants. Anchor to Monday-UTC week buckets so the
  // same calendar week always yields the same seed regardless of whether the
  // caller stored weekStart as a Sunday-anchored or Monday-anchored timestamp.
  // (The notifications module uses Monday; some older check-in rows stored
  // Sunday, without this normalisation the same week could produce different
  // copy variants depending on the write path.)
  // NOTE (UK-local rule exemption): the UTC arithmetic here is deliberate and is
  // NOT a user-facing date. It is only a deterministic bucket for choosing a
  // copy variant, so it must be stable across timezones, not local. Do not
  // "fix" it to local: that would make the same week pick different copy by
  // timezone. The user-facing week boundary lives in dayKey.localWeekStartMs.
  const weekSeed = (() => {
    if (!checkin?.weekStart) return 0;
    const d = new Date(checkin.weekStart);
    const day = (d.getUTCDay() + 6) % 7; // 0 = Monday
    d.setUTCHours(0, 0, 0, 0);
    d.setUTCDate(d.getUTCDate() - day);
    return Math.floor(d.getTime() / (7 * 86400000));
  })();

  // ── EWMA weight calculations ──────────────────────────────────────────────
  const ewma7Today   = morningWeights.length >= 3 ? getLatestEwma(morningWeights) : null;
  const ewma7LastWk  = morningWeights.length >= 3 ? getEwmaSevenDaysAgo(morningWeights, 0.1, nowMs) : null;
  const bwRef        = bodyweightKg ?? ewma7Today ?? null;

  // ── C10I: ONE resolved safety weight per coach run ────────────────────────
  // PRODUCT LAW (founder, Campaign 10I): one run -> one resolved safety
  // weight -> one FFM-floor context -> every FFM-floor consumer reads that
  // same truth. The adaptive calorie path and the senior final clamp used to
  // call resolveFfmFloorWeightKg separately, each deriving `lastWeighInKg`
  // its own way: the adaptive path took the last element of a copy sorted
  // ascending by loggedAt, the gate ran a `>` scan for the maximum. Those
  // agree on ordinary data and DISAGREE on tied loggedAt values - Array
  // .prototype.sort is stable so the sorted copy ends on the LAST tied row in
  // input order, while a strict `>` scan keeps the FIRST. Two weigh-ins
  // sharing a timestamp could therefore give the adaptive clamp one floor and
  // the enforcing gate another inside a single run.
  //
  // Resolving once here removes that by construction, and removes the standing
  // risk that two copies of a fallback drift apart in future. Campaign 10A's
  // precedence is untouched: resolveFfmFloorWeightKg still reads
  // EWMA today -> last valid weigh-in -> profile, and FFM_FLOOR_KCAL_PER_KG,
  // the sex floors and the rapid-loss thresholds are not touched here.
  //
  // Tie rule: most recent loggedAt wins; a tie keeps the LAST such row in
  // input order (>=), which is what the adaptive path - the one that actually
  // sized the calorie change - already did. Ties are a data anomaly either
  // way; what matters is that both consumers now see the same one.
  const lastValidWeighInKg = (() => {
    let best = null;
    for (const w of Array.isArray(morningWeights) ? morningWeights : []) {
      if (!w || !Number.isFinite(Number(w.weightKg)) || Number(w.weightKg) <= 0 || w.loggedAt == null) continue;
      if (best == null || w.loggedAt >= best.loggedAt) best = w;
    }
    return best ? Number(best.weightKg) : null;
  })();
  const ffmSafetyWeightKg = resolveFfmFloorWeightKg({
    profileWeightKg: bodyweightKg,
    ewmaTodayKg: ewma7Today,
    lastWeighInKg: lastValidWeighInKg,
  });

  // C6 R-1 (D97-22): when every weigh-in predates the seven-day window,
  // "today's" EWMA and "last week's" EWMA are the SAME stale point and the
  // delta degenerates to 0 - which read as "+0kg this week" / "stable"
  // about a week with no readings. A week with no readings has no delta:
  // null, so deltaLabel falls back to its honest 'Log morning weight'.
  const latestWeighInMs = (() => {
    const timed = (Array.isArray(morningWeights) ? morningWeights : [])
      .map((w) => Number(w?.loggedAt)).filter(Number.isFinite);
    return timed.length ? Math.max(...timed) : null;
  })();
  const weekHasReadings = latestWeighInMs != null && latestWeighInMs >= nowMs - 7 * 86400000;
  // C6 RB6-2 (D97-25): the OTHER end of the comparison must be recent
  // too - on the first weigh-ins back the comparator was a pre-gap point
  // and a months-long change was spoken (and safety-flagged) as "this
  // week". Both guards feed every consumer downstream: display, the
  // rapid-loss flag (via actualRatePct) and the decision trend below.
  const comparatorFresh = weeklyComparatorFresh(morningWeights, nowMs);

  const weightDelta  = (weekHasReadings && ewma7Today != null && ewma7LastWk != null)
    ? Math.round((ewma7Today - ewma7LastWk) * 100) / 100
    : null;

  // C10A RB6-2: same normalisation as computeWeeklyTrendPct, and it must
  // be the same or the rapid-loss flag and the ED detector would read the
  // same weigh-ins as two different rates. weightDelta is measured against
  // the comparator found below, so the span is divided out here too.
  const comparatorWeeks = elapsedWeeksSinceComparator(
    weeklyComparatorMs(morningWeights, nowMs), nowMs,
  ) ?? 1;
  const plainRatePct = (weightDelta != null && bwRef)
    ? ((weightDelta / bwRef) * 100) / comparatorWeeks
    : null;
  // A corrupt weight can overflow the sum; "Infinity%" is not a rate.
  const actualRatePct = Number.isFinite(plainRatePct) ? plainRatePct : null;

  // COMP-024 decision-promotion: the off-target DECISION reads (onTarget /
  // offTargetDirection) use the cycle-robust TREND-TRACKING trend
  // (robustTrackingEwma: Holt's level+trend + an asymmetric robust clamp on the
  // residual-from-prediction). It damps transient water-weight spikes WITHOUT
  // lagging sustained gains/losses — the median-|residual| scale lets a
  // consistent trend pass while clamping lone outliers, fixing the over-damping
  // that held the original promotion (the bulk_aggressive regression, §12).
  // SAFETY stays on the plain less-damped EWMA: rapid-loss (actualRatePct <=
  // -1.5 below), the +calorie boost magnitude, and the ED detector
  // (computeWeeklyTrendPct) all read the plain trend, never this robust read.
  const robustNow = morningWeights.length >= 3 ? robustTrackingLatest(morningWeights) : null;
  const robustPriorPoint = morningWeights.length >= 3
    ? robustTrackingSevenDaysAgoPoint(morningWeights, {}, nowMs) : null;
  const robustPrior = robustPriorPoint?.ewmaKg ?? null;
  const robustWeightDelta = (robustNow != null && robustPrior != null)
    ? Math.round((robustNow - robustPrior) * 100) / 100
    : null;
  // C10B: this rate is compared against phase.goalRatePct, which is stated
  // PER WEEK, so the elapsed span has to be divided out here too. The
  // sub-week direction was already guarded (robustTrackingSevenDaysAgo
  // returns null rather than scaling a 2-4 day span up); the super-week
  // direction was not, so a comparator months old had its whole change
  // read as one week's. That is the DECISION read: it drives onTarget and
  // offTargetDirection, and through them the calorie adjustment - a 4%
  // loss across 90 days read as -4%/week flipped the verdict from
  // "slower than target" to "faster than target" and moved calories the
  // wrong way. Same helper as the safety path, so the two cannot disagree
  // about how long a gap was; no threshold or policy is touched.
  const robustWeeks = elapsedWeeksSinceComparator(robustPriorPoint?.loggedAt ?? null, nowMs) ?? 1;
  const robustRatePct = (robustWeightDelta != null && bwRef)
    ? ((robustWeightDelta / bwRef) * 100) / robustWeeks
    : null;
  // Fall back to the plain rate when there isn't enough data for the robust read.
  const decisionRatePct = weightReadOff ? null : (robustRatePct != null ? robustRatePct : actualRatePct);

  // On-target band: proportional to the goal rate, but never tighter than
  // 0.15 %/week — real morning-weigh-in noise. Without the floor, maintenance
  // (goalRatePct 0) collapsed to a ±0.05 %/week band and judged normal noise as
  // off-target (wrong verdict/copy). The floor only WIDENS the band for low-goal
  // phases; cut/bulk bands are unchanged, and it never makes the coach more
  // eager to declare off-target. Rapid-loss safety reads the plain trend
  // separately and is unaffected. D1 #6.
  const onTargetBand = Math.max(0.2 * Math.abs(phase.goalRatePct) + 0.05, 0.15);
  // C10F: the number shown as evidence for the coaching decision must be
  // the rate the decision actually used. `rateLabel` below is built from
  // the plain-EWMA weightDelta, while onTarget/offTargetDirection come
  // from decisionRatePct (the robust read, time-normalised by C10B), so
  // the chip could show one figure while the verdict beside it was
  // reached from another. This is that same effective rate, rounded for
  // display only - no second trend is calculated.
  const coachingRatePct = decisionRatePct != null
    ? Math.round(decisionRatePct * 100) / 100
    : null;
  const coachingRateLabel = coachingRatePct == null
    ? null
    : (coachingRatePct > 0.01 ? `gaining ${Math.abs(coachingRatePct)}%/wk`
      : coachingRatePct < -0.01 ? `losing ${Math.abs(coachingRatePct)}%/wk`
        : 'holding steady');

  // D226: a gain faster than the phase's band but at or under the caller's
  // gain ceiling reads as on target, so the coach does not pull calories back.
  const withinGainCeiling = phase.isBulk && Number.isFinite(gainCeilingPct) && gainCeilingPct > phase.goalRatePct
    && decisionRatePct != null && decisionRatePct > phase.goalRatePct && decisionRatePct <= gainCeilingPct;
  // D226 addendum (founder 2026-10-12: "Going enhanced from a cut to a bulk
  // will see big gains in water retention and glycogen on the bat and then it
  // slows down ... I'll likely gain 10lbs in the first couple of weeks"): the
  // first GAIN_SETTLE_WEEKS of a gain phase are a settling period. Refilled
  // glycogen carries water with it, so a fast early gain is read as on target
  // and never starts the off-target streak that would trim calories at the
  // first chance. A gain slower than target still reads as off target (the
  // coach can still raise). Gain phases only: cuts are untouched.
  const gainSettling = phase.isBulk && weeksInPhase < GAIN_SETTLE_WEEKS
    && decisionRatePct != null && decisionRatePct > phase.goalRatePct;
  // E3 P3: the fast cut also keeps the steady cut's on-target band (see phaseConfig).
  const inAlsoBand = decisionRatePct != null && Number.isFinite(phase.alsoOnTargetRatePct)
    && Math.abs(decisionRatePct - phase.alsoOnTargetRatePct) <= Math.max(0.2 * Math.abs(phase.alsoOnTargetRatePct) + 0.05, 0.15);
  const inBand = decisionRatePct != null && (Math.abs(decisionRatePct - phase.goalRatePct) <= onTargetBand || inAlsoBand);
  // Best coach 2.7 (D266): the same for the first weeks of a cut, on the figures only (cutSettle.js). A new
  // detector hit is not known yet here; it blocks and reports on its own, whatever this week reads as.
  const cutSettleAllowed = !calmMode && !edPatternOpen && !scoffPositive
    && deficitHoldReason({ ageYears, heightCm, weightKg: ewma7Today ?? bodyweightKg, pregnancy }) === null;
  const cutSettling = cutIsSettling({
    isCut: phase.isCut, weeksInPhase, ratePct: decisionRatePct, goalRatePct: phase.goalRatePct,
    energyScore: checkin?.energyScore ?? null, safetyClear: cutSettleAllowed,
  }) && !inBand;
  const onTarget = (decisionRatePct != null)
    ? (inBand || withinGainCeiling || gainSettling || cutSettling)
    : null;

  const offTargetDirection = (decisionRatePct != null)
    ? Math.sign(decisionRatePct - phase.goalRatePct)
    : 0;

  // Engine review 2026-12-24 (3.6): the counter means weeks off target in the
  // SAME direction (see the parameter note above). A week off target the other
  // way starts a new run, so the earlier weeks stop counting. The effective
  // count and this week's direction are emitted so the next review can chain.
  const offTargetSide = onTarget === false ? offTargetDirection : null;
  const directionFlipped = !!offTargetSide && !!lastOffTargetDirection
    && Math.sign(lastOffTargetDirection) === -offTargetSide;
  const consecutiveOffTargetWeeks = directionFlipped || weightReadOff ? 0 : _consecutiveOffTargetWeeks;

  // Counted before an implausible reading is left out: it was still a weigh-in.
  const enoughWeightData = weightReadOff || pastWeights.length >= 4;
  const hasEnoughData = weeksInPhase >= 2 && enoughWeightData;

  // ── Format trend labels ───────────────────────────────────────────────────
  const u = units === 'lbs' ? 'lbs' : 'kg';
  const displayDelta = weightDelta != null
    ? (weightDelta >= 0 ? `+${formatKg(Math.abs(weightDelta), { units: u })}` : signedKg(weightDelta, { units: u }))
    : null;

  // C6 RB6-2 CLAIM half (D97-25, lead-ruled; the safety half is
  // founder-gated): when the week-over-week comparator is a pre-gap
  // point, the change is real but it is NOT "this week" and NOT a
  // "/wk" rate - a six-month loss was being narrated in per-week
  // vocabulary on the surface that decides about food. Wording only;
  // every numeric consumer is untouched pending the founder's fork.
  const deltaLabel = weightReadOff ? null : displayDelta
    ? (comparatorFresh ? `${displayDelta} this week` : `${displayDelta} since you last logged regularly`)
    : enoughWeightData ? 'Calculating…' : 'Log morning weight';

  const rateLabel = !weightReadOff && weightDelta != null
    ? (comparatorFresh
      ? (weightDelta > 0.01 ? `gaining ${formatKg(Math.abs(weightDelta), { units: u })}/wk` :
         weightDelta < -0.01 ? `losing ${formatKg(Math.abs(weightDelta), { units: u })}/wk` : 'stable')
      : (Math.abs(weightDelta) <= 0.01 ? 'little change across the gap'
        : `${weightDelta > 0 ? 'up' : 'down'} ${formatKg(Math.abs(weightDelta), { units: u })} across the gap`))
    : null;

  // ── Week label ────────────────────────────────────────────────────────────
  const weekLabel = [
    Number.isFinite(claimedWeeksInPhase) && claimedWeeksInPhase >= 1 ? `Week ${Math.round(claimedWeeksInPhase)}` : null,
    phase.label,
  ].filter(Boolean).join(' · ');

  // ── PRE-FILTERS ───────────────────────────────────────────────────────────
  //
  // CAMPAIGN 18. The pre-filter returns get a context too, and they get it
  // from this ONE builder rather than each assembling its own. These are the
  // thinnest-evidence weeks in the product - too few weigh-ins, or half the
  // sessions missed - and they are exactly the weeks a consumer most needs to
  // be told WHAT is unknown. A return shape that sometimes carries a context
  // would force every reader to special-case the case job 8 is about.
  const preFilterContext = () => buildCoachContext({
    nowMs,
    training: { sessionsCompleted, sessionsPlanned, prsThisWeek, blockE1rmSlopePct },
    recovery: {
      hasCheckin: !!checkin && (checkin.energyScore != null || checkin.sorenessScore != null
        || checkin.calsAdherence != null),
      energyScore: checkin?.energyScore ?? null,
      sorenessScore: checkin?.sorenessScore ?? null,
      consecutivePoorRecoveryWeeks, lastCheckinAt,
    },
    nutrition: {
      targetKcal: currentCalTarget, ...coachIntake,
      intakeReadFailed, calsAdherence: checkin?.calsAdherence ?? null,
    },
    // No trend is claimed on these paths: `hasEnoughData` is false, or the
    // week was not trained enough to read. UNKNOWN is the honest answer and
    // the one the pre-filter itself already reached.
    weight: { ratePctPerWeek: null, weighInCount: morningWeights.length, goalPhase, onTarget: null },
    intent: { goalPhase, trainingGoal, manualVolumeMuscles },
  });

  // ── SAFETY READS, BEFORE ANY EARLY RETURN ─────────────────────────────────
  // Engine review 2026-12-24 (4.1): the rapid-loss read and the eating-disorder
  // detector run here, ahead of the three thin-evidence returns below, so a week
  // of missed sessions, a new phase or few weigh-ins never skips them. One set
  // of values: the early returns and the full review read the same ones.
  // ── RAPID WEIGHT LOSS SAFETY FLAG ────────────────────────────────────────
  // F3 (EN-9): `<=` so this flag agrees with the correction gate above
  // (rapidLossOverride) and the ED detector (isRapidLoss) at exactly -1.5%.
  // Previously the correction fired at the boundary while this flag reported
  // false — two consumers of the same sacred threshold disagreeing.
  const rapidWeightLossFlag = !!(
    actualRatePct !== null &&
    actualRatePct <= -1.5 &&
    energyScore !== null && energyScore <= 2 &&
    !cycleOverride
  );

  // Move #3 rapid-loss compression: when the safety condition fires
  // (weekly loss <= -1.5% AND energy_score <= 2 AND not cycle-flagged)
  // the coach bypasses the two-week cooldown AND the
  // consecutiveOffTargetWeeks gate to add calories immediately. Upward-only
  // by design -- the same condition during a bulk does not compress the
  // downward gate. Locked in MOVE_3_UPWARD_GATE_COMPRESSION.md.
  // Engine review 2026-12-24 (4.4): maintenance and recomp get the same
  // protective increase as a cut. A building phase keeps its own increase.
  // Pregnant or postnatal: in a building phase too, since the ordinary increase there reads the trend.
  const rapidLossOverride = rapidWeightLossFlag && (!phase.isBulk || weightReadOff);
  // The answer never costs a raise: the same week is worked out without it, and an increase it gives still stands.
  const raiseWithoutAnswer = weightReadOff
    // eslint-disable-next-line object-shorthand -- the clock is named so the guard (LOC-866) can see every call passes its own
    ? Math.max(0, runWeeklyCoach({ ...inputs, pregnancy: null, nowMs: nowMs })?.adjustments?.calories?.change ?? 0)
    : 0;
  // Magnitude scales with how far past -1.5% the actual rate
  // sits. Base +125 (matches the existing fast-loss adjustment),
  // +150 per additional 1.0% of weekly loss, capped at +300 per
  // MOVE_3_UPWARD_GATE_COMPRESSION.md.
  const rapidLossChange = rapidLossOverride
    ? Math.max(raiseWithoutAnswer, Math.min(300, Math.round(125 + Math.max(0, -1.5 - actualRatePct) * 150)))
    : 0;
  const RAPID_LOSS_NOTE = "Weight is dropping faster than the target rate and energy is low. Adding calories straight away to protect recovery.";
  const rapidLossHeldDecision = (calorieAdjustment) => ({
    type: 'rapid_loss_corrected',
    reason: `Calorie target raised by ${calorieAdjustment.change} kcal. Weight dropped ${Math.abs(actualRatePct).toFixed(1)}% this week with low energy; the standard two-week wait is bypassed.`,
    kcalDelta: calorieAdjustment.change,
    weeklyLossPct: parseFloat(actualRatePct.toFixed(2)),
    energyScore,
  });

  // ── ED-PATTERN DETECTOR (Move #2) ─────────────────────────────────────────
  // Multi-signal harm-prevention check. Reads recent weight trend +
  // weekly history and decides whether to raise an ED-pattern flag
  // or, if one is already open, whether to clear it. The output is
  // attached to the coach output so the caller (DB layer) can write
  // the state machine transition. A raised flag also injects an
  // ed_pattern_lockout held decision so the held-decisions card
  // renders the locked copy with CTAs.
  const weightTrendPctPerWeek = computeWeeklyTrendPct(pastWeights, bodyweightKg, nowMs);
  let edPatternResult = null;
  let edPatternClearedThisWeek = false;
  if (recentWeeklyHistory) {
    if (edPatternOpen) {
      const cleared = hasEdPatternCleared({ weightTrendPctPerWeek }, recentWeeklyHistory);
      if (cleared) {
        edPatternClearedThisWeek = true;
      }
    } else {
      const result = detectEdPatternFlag(
        { weightTrendPctPerWeek },
        recentWeeklyHistory,
        goalLockAdvanced,
      );
      if (result.fired) {
        edPatternResult = result;
      }
    }
  }

  // E3 P3, lead review 2026-12-20: the fast-cut rate never applies in a week the
  // detector fires. Today a person losing faster than the steady rate in such a
  // week is given calories back; the fast-cut judgement would have held instead.
  // So the week is judged again exactly as before the rule existed (the key
  // dropped), which is the same pure function on the same inputs: deterministic,
  // one extra pass at most, and identical to the pre-rule output byte for byte.
  if (edPatternResult?.fired && nutritionGoal != null) {
    return runWeeklyCoach({ ...inputs, nutritionGoal: null, nowMs: inputs.nowMs });
  }

  const edPatternHeld = !!(edPatternResult?.fired || edPatternOpen);
  const edLockoutDecision = {
    type: 'ed_pattern_lockout',
    reason: 'Calorie cut held. Multiple safety signals are active. See the held-decision card for details.',
    signals: edPatternResult?.signals ?? null,
    goalLockAdvanced: !!goalLockAdvanced,
  };

  // 4.1: puts those reads on a thin-evidence review. Nothing found leaves the
  // review as it was. Something found makes it a full review, because the screen
  // shows the safety card, the alert and the Apply row on full reviews only. An
  // open flag is never cleared here: a thin week is not evidence that it settled.
  const withSafety = (output) => {
    const raise = rapidLossOverride && !scoffPositive && currentCalTarget != null;
    if (!edPatternHeld && !rapidWeightLossFlag) return output;
    const why = raise ? pickWhy(['rapid_loss_corrected'], weekSeed) : output.whyThisWeek;
    return {
      ...output,
      hasEnoughData: true,
      dataNote: null,
      adjustments: raise
        ? { ...output.adjustments, calories: { change: rapidLossChange, note: RAPID_LOSS_NOTE } }
        : output.adjustments,
      whyThisWeek: why,
      primary: { domain: null, reasonKey: raise ? 'rapid_loss_corrected' : (output.primary?.reasonKey ?? 'holding_no_trend') },
      heldDecisions: [
        ...(edPatternHeld ? [edLockoutDecision] : []),
        ...(output.heldDecisions ?? []),
        ...(raise ? [rapidLossHeldDecision({ change: rapidLossChange })] : []),
      ],
      rapidWeightLossFlag,
      rapidLossCorrectionApplied: raise,
      edPatternFired: !!edPatternResult?.fired,
      edPatternSignals: edPatternResult?.signals ?? null,
      edPatternClearedThisWeek: false,
      goalLockAdvanced: !!goalLockAdvanced,
      autoApplyHoldActive: true,
    };
  };

  if (confidence.level === 'data_hold') {
    const ewmaNow = morningWeights.length ? getLatestEwma(morningWeights) : null;
    // CAMPAIGN 18. The context exists on THIS path too, and that is the point
    // rather than a formality: the data-hold return is precisely the week
    // where a consumer most needs to be told what is unknown and why. Leaving
    // it off here would force every reader to special-case the one case job 8
    // is about, and a missing context would read as an absent problem rather
    // than as an unanswerable question. The weight and nutrition readings
    // resolve to UNKNOWN by construction here, because there is not enough to
    // say - which is the correct answer, not a degraded one.
    const holdContext = buildCoachContext({
      nowMs,
      training: { sessionsCompleted, sessionsPlanned, prsThisWeek },
      recovery: {
        hasCheckin: !!checkin && (checkin.energyScore != null || checkin.sorenessScore != null
          || checkin.calsAdherence != null),
        energyScore: checkin?.energyScore ?? null,
        sorenessScore: checkin?.sorenessScore ?? null,
        lastCheckinAt,
      },
      nutrition: {
        targetKcal: currentCalTarget, ...coachIntake,
        intakeReadFailed, calsAdherence: checkin?.calsAdherence ?? null,
      },
      weight: { ratePctPerWeek: null, weighInCount: morningWeights.length, goalPhase, onTarget: null },
      intent: { goalPhase, trainingGoal, manualVolumeMuscles },
    });
    return withSafety({
      hasEnoughData: false,
      context: holdContext,
      limiters: classifyLimiters(holdContext),
      dataNote: confidence.holdMessage,
      confidence: confidence.level,
      // D18/D99: a data hold is a safety hold — corroboration can never
      // lift it (this return runs before the corroboration block is ever
      // reached, so no basis input can move this level).
      weekLabel: `Week ${Number.isFinite(claimedWeeksInPhase) ? Math.round(claimedWeeksInPhase) : 1} · ${phaseConfig(goalPhase).label}`,
      // Engine review 2026-12-24 (3.5): no verdict was reached, so none is stored.
      trend: { ewma7: ewmaNow, delta: null, onTarget: null, deltaLabel: 'Log morning weight', rateLabel: null },
      whatWorking: ['Check-in saved.'],
      adjustments: { training: { signal: 'hold', note: appendWeeklyAnswerSuggestion('Your plan stays as it is. Your coach needs a few more weigh-ins before it can act.', physicalConstraint) }, calories: null, steps: null },
      whyThisWeek: confidence.holdMessage,
      deloadSuggested: false, deloadNote: null, dietBreakSuggested: false, dietBreakNote: null,
      heldDecisions: [],
      rapidWeightLossFlag: false,
      ffmFloorHeld: false,
      ffmFloorContext: null,
      adherenceNote: null, prsThisWeek, sessionsCompleted, sessionsPlanned,
      volumeSignal: 0, loadSignal: 'hold', recoveryFlag: 'normal', goalPhase,
      exceededEscalationApplied: false,
      peakWeekContextApplied: false,
      // D16: no adjustments exist on this path (all null above), so there is
      // nothing an autonomous mode could auto-apply either way.
      autoApplyHoldActive: false,
      effectiveMaintenance: {
        authority: maintenanceAuthority,
        adaptiveObservation: null,
        learningStatus: 'held_for_insufficient_coach_data',
      },
    });
  }

  // Not enough data yet
  if (!hasEnoughData) {
    const dataNote = weightReadOff ? WEIGHT_READ_OFF_NOTE : weeksInPhase < 2
      ? 'Your coach reads everything you log from day one. Its first change can come at your week 3 check-in, once there are two weeks of weigh-ins to compare. Until then your targets stay as they are.'
      // 3.17: the weekly gate above (3 different days) has already passed here, so
      // asking for 3 days, or 4, would ask for what this person has just done.
      : 'Keep logging your morning weight. Your coach needs a few more weigh-ins before it can read your trend.';
    return withSafety(_buildBaselineOutput({ weightReadOff, weekLabel, deltaLabel, rateLabel, ewma7Today, weightDelta: weightReadOff ? null : weightDelta, prsThisWeek, sessionsCompleted, sessionsPlanned, dataNote, weekSeed, onTarget, inBand, offTargetSide, consecutiveOffTargetWeeks, context: preFilterContext() }));
  }

  // Adherence gate (Andy Morgan rule): < 50% sessions → stabilise first.
  // Campaign 1 P0-7 D5: an unknown denominator routes to the stabilise
  // path (0), never to "perfect adherence" (1) - matching interBlock's
  // protective plannedSets > 0 ? ... : 0 posture.
  const sessionAdherence = sessionsPlanned > 0 ? sessionsCompleted / sessionsPlanned : 0;
  if (sessionAdherence < 0.5) {
    return withSafety(_buildAdherenceOutput({ weightReadOff, weekLabel, deltaLabel, rateLabel, ewma7Today, weightDelta: weightReadOff ? null : weightDelta, prsThisWeek, sessionsCompleted, sessionsPlanned, weekSeed, onTarget, inBand, offTargetSide, consecutiveOffTargetWeeks, context: preFilterContext() }));
  }

  // ── RECOVERY & PERFORMANCE SIGNALS (autoregulation matrix) ─────────────
  const poorEnergy   = energyScore != null && energyScore <= 2;
  const highSoreness = sorenessScore != null && sorenessScore >= 4;
  const poorRecovery = poorEnergy || highSoreness;
  const excellentRec = energyScore != null && energyScore >= 4 && sorenessScore != null && sorenessScore <= 2;

  const trainingPerformance = checkin?.trainingPerformance ?? null;
  const performanceScore = getPerformanceScore(sessionAdherence, prsThisWeek, trainingPerformance, sessionsCompleted, blockE1rmSlopePct);
  // T3: the second-signal facts the recovery grade needs (see getRecoveryScore).
  const recoveryCtx = { performanceScore, consecutivePoorRecoveryWeeks, sleepHours };
  const recoveryScore   = getRecoveryScore(energyScore, sorenessScore, stressScore, recoveryCtx);
  // Stage 4: the deload branch inside the matrix always reads the RAW
  // recovery grade; only hold/push read the week-context adjustment,
  // which is cause-gated (soreness-driven only) and persistence-gated.
  const recoveryForPush = contextAdjustedRecovery(recoveryScore, {
    blockWeekIndex, blockAccumWeeks, consecutivePoorRecoveryWeeks,
    consecutiveGrade3RecoveryWeeks, sorenessScore, energyScore, stressScore,
  });
  const peakWeekContextApplied = recoveryForPush !== recoveryScore;
  const matrix = autoregulationMatrix(recoveryScore, performanceScore, recoveryForPush);

  // C10F: did the user's reported STRESS actually change the training
  // decision? getRecoveryScore lets high life stress worsen the recovery
  // read (never improve it), and that downgrade was silent: a user could
  // report high stress, have it hold their training back, and never be
  // told it counted.
  //
  // Materiality is measured, not assumed - the same principle as C10E.
  // Both functions are pure, so the counterfactual is just a second call
  // with stress omitted. If the matrix lands on the same signal either
  // way, stress changed nothing and nothing is claimed. No threshold,
  // mapping or delta is touched; this only observes.
  const stressDowngradeMaterial = (() => {
    const st = Number(stressScore);
    if (!Number.isFinite(st) || st < 4) return false;
    const withoutStress = getRecoveryScore(energyScore, sorenessScore, null, recoveryCtx);
    if (withoutStress === recoveryScore) return false;
    const withoutPush = contextAdjustedRecovery(withoutStress, {
      blockWeekIndex, blockAccumWeeks, consecutivePoorRecoveryWeeks,
      consecutiveGrade3RecoveryWeeks, sorenessScore, energyScore, stressScore,
    });
    const alt = autoregulationMatrix(withoutStress, performanceScore, withoutPush);
    return alt.trainingSignal !== matrix.trainingSignal || alt.volumeDelta !== matrix.volumeDelta;
  })();

  let volumeSignal = matrix.volumeDelta;
  let trainingSignal = matrix.trainingSignal;
  const matrixDeload = matrix.deloadFlag && consecutivePoorRecoveryWeeks >= 1;

  // PIPE-002 + PIPE-003 safety cap. A flagged joint pain, or an illness/injury
  // mentioned in the free-text note, blocks progression regardless of the
  // autoregulation read. Pain and illness are safety signals: hold volume and
  // drop any push. It can only cap an increase, never turn a planned reduce or
  // deload into a progress, so a recovery week still reduces as intended.
  const jointPainFlagged = !!(checkin?.jointPain);
  // PD-3 (bundle 2): structured data enters the engine ONCE. The
  // check-in screen appends its own generated sentences ("Joint pain
  // flagged this week." / "Sore: ...") to the notes for display, and the
  // word "pain" in the app's OWN sentence re-parsed here as a second
  // injury signal from the same answer. The parser now reads only what
  // the USER typed (checkinDerive.stripAutoNotes is the existing
  // recovery for exactly these appended lines); the structured jointPain
  // answer above remains the single explicit channel.
  const noteFlags = parseNoteFlags(stripAutoNotes(checkin?.notes));
  const safetyHold = jointPainFlagged || noteFlags.injury || noteFlags.illness;
  let safetyHoldNote = null;
  if (safetyHold && trainingSignal !== 'reduce') {
    // C10E: MATERIALITY. Read whether this hold actually changes anything
    // BEFORE mutating. The branch can run when volume was already flat and
    // the signal was not a push, in which case the flag altered nothing and
    // claiming "your note held this back" would be a false cause.
    const holdChangedDecision = volumeSignal > 0 || trainingSignal === 'push';
    if (volumeSignal > 0) volumeSignal = 0;
    if (trainingSignal === 'push') trainingSignal = 'hold';
    // C10E: PROVENANCE, attributed to its real source. The note-derived
    // flags say what the user MENTIONED - never that they are ill or
    // injured, which is a diagnosis their own words do not support - and
    // only when the flag actually changed the outcome. Parser names, flag
    // names and every other internal state stay unmentioned.
    if (jointPainFlagged) {
      // Unchanged behaviour. Joint pain is the EXPLICIT question, not a
      // parsed note, so it always says the plan is respecting what the
      // user answered - the materiality rule below governs free-text
      // provenance only.
      // D204 addendum 2 ruling (lead, 2026-09-26): pain guidance is a safety
      // carve-out, but it points to the app's own tools (a swap, Injuries &
      // limitations), never to lifting lighter than the plan says.
      safetyHoldNote = 'You flagged joint pain, so the plan stays as it is rather than adding work. If a movement hurts, swap it for a pain-free one, or add the pain under Injuries and limitations so your plan works around it.';
    } else if (holdChangedDecision) {
      safetyHoldNote = noteFlags.injury
        ? 'Kept steady because you mentioned an injury in this check-in, rather than adding work until it settles.'
        : 'Kept steady because you mentioned feeling unwell in this check-in, rather than adding work until it settles.';
    }
  }

  // ── THE RECOVERY WEEK HOLD (founder ruling, 26 Dec 2026) ─────────────────
  // One more hold on the same path as the safety hold above. It can only take a
  // proposed increase to zero, and it runs before the notes, the coordination
  // gate, the escalation and the reason ladder, so all of them describe the
  // decision that was really made. A reduction is never touched. The raw read
  // is kept in recoveryWeekHeld.
  let recoveryWeekHeld = null;
  if (recoveryWeek && (volumeSignal > 0 || trainingSignal === 'push')) {
    recoveryWeekHeld = { volumeSignal, trainingSignal };
    volumeSignal = 0;
    trainingSignal = 'hold';
  }

  const recoveryFlag = matrixDeload ? 'deload_suggested' : ((poorRecovery || safetyHold) ? 'concerned' : 'normal');
  const loadSignal = trainingSignal === 'push' ? 'progress' : trainingSignal;

  // Stage 4 review remediation: a context-softened push must never borrow
  // the generic "recovery is excellent" push copy — the user just reported
  // real (expected) fatigue. Name the actual mechanism instead.
  const recoveryWeekNote = recoveryWeek && volumeSignal === 0 && trainingSignal === 'hold'
    ? RECOVERY_WEEK_NOTE[recoveryWeek] ?? null : null;
  const baseTrainingNote = recoveryWeekNote ?? (peakWeekContextApplied && trainingSignal === 'push'
    ? 'Tiredness in the hardest week of your block is part of the plan, not a warning. ' + (sessionsPlanned > 0 && sessionsCompleted >= sessionsPlanned ? `You did all ${sessionsPlanned} planned workouts in it. ` : '') + 'Your recovery week comes next.'
    : getTrainingNote(trainingGoal, volumeSignal, trainingSignal, matrixDeload));
  // D15: reassignable. The sustained-escalation block below only ever
  // overwrites this AFTER confirming safetyHold is false (so safetyHoldNote
  // is guaranteed null at that point) and recomputes it from the same
  // getTrainingNote helper with the escalated volumeSignal, never hand-rolling
  // new copy.
  // C10F: when the stress downgrade genuinely moved the decision, say so,
  // using the user's own answer as the provenance. No grade number, no
  // matrix cell, no threshold - just the consequence and where it came
  // from. A safety hold is the stronger reason and keeps the front of the
  // line; stress is not credited on top of it.
  const stressNote = (stressDowngradeMaterial && !safetyHoldNote)
    ? 'Kept training steady because you reported high stress this week.'
    : null;
  const leadNote = safetyHoldNote ?? stressNote;
  let trainingNote = leadNote ? `${leadNote} ${baseTrainingNote}` : baseTrainingNote;

  // ── CALORIE ADJUSTMENT ────────────────────────────────────────────────────
  let calorieAdjustment = null;
  let rapidLossCorrectionApplied = false;
  // Campaign 18: set when the athlete's own observed response to a previous
  // change of the same kind resized this one.
  let doseEscalated = null;

  // At low/medium confidence, require an extra week before adjusting
  const offTargetWeeksRequired = confidence.level === 'high' ? 2 : 3;

  // B1: a real food diary (>= 5 logged days this week) is an adherence record
  // in its own right, so a SKIPPED check-in no longer freezes recalibration —
  // the check-in stays the wellbeing/safety capture and the moment the
  // adjustment is presented, but the maths refreshes weekly from weights +
  // rollups. Without food data the old rule stands: untracked never adjusts.
  // Founder decision 2026-07-02 (Wave-3 review): the stand-in only unfreezes
  // recalibration while the wellbeing capture has not gone dark. One skipped
  // week still adjusts (B1's point); a user with no completed check-in in the
  // last 14 days returns to the old freeze. This week's own check-in counts.
  // C6 P-4 (D97-20): "completed check-in" means a row with check-in
  // ANSWERS. The sleep-only row a workout summary writes is not wellbeing
  // capture (same evidence rule as the recovery counters and FB-36), so it
  // can neither stand as this week's check-in here nor - via the caller's
  // lastCheckinAt - hold the 14-day gate open. Stricter only: without a
  // real check-in the recalibration freeze stands, exactly the founder
  // decision's stated intent.
  const checkinCompleted = !!checkin
    && (checkin.energyScore != null || checkin.sorenessScore != null || checkin.calsAdherence != null);
  const checkinRecentEnough = checkinCompleted
    || (Number.isFinite(lastCheckinAt) && (nowMs - lastCheckinAt) <= 14 * 86400000);
  const foodDiaryStandsIn = coachIntakeDays >= coachIntakeBar
    && Number(coachIntakeAvgKcal) > 0
    && checkinRecentEnough;
  // ── CAMPAIGN 18: THE WHOLE-ATHLETE CONTEXT ───────────────────────────────
  //
  // Built HERE, from this run's own inputs, rather than by the screen. The
  // engine and the receipt then necessarily describe the same week: there is
  // one context per run and both the decision below and the story the user
  // reads are derived from it. A screen-built context could drift from the
  // decision it claims to explain, which is the exact class of defect
  // Campaign 18 exists to remove.
  //
  // It duplicates nothing: every value handed in was already computed above
  // by the authority that owns it.
  const coachContext = buildCoachContext({
    nowMs,
    training: {
      sessionsCompleted, sessionsPlanned, prsThisWeek,
      blockE1rmSlopePct, blockWeekIndex, blockAccumWeeks,
      physicalConstraint,
    },
    recovery: {
      hasCheckin: checkinCompleted,
      energyScore, sorenessScore,
      consecutivePoorRecoveryWeeks, lastCheckinAt,
    },
    nutrition: {
      targetKcal: currentCalTarget,
      ...coachIntake, intakeReadFailed,
      calsAdherence,
    },
    weight: {
      // The ROUNDED coaching rate, which is the C10F rule already in force:
      // "the number shown as evidence for the coaching decision must be the
      // rate the decision actually used". Classification is unaffected -
      // `onTarget` below is computed upstream from the full-precision value -
      // and the context therefore stays byte-identical across two runs of the
      // same week, which the raw rate is not when the caller leaves nowMs to
      // the clock.
      ratePctPerWeek: coachingRatePct,
      weighInCount: morningWeights.length,
      goalPhase,
      onTarget,
      // offTargetDirection is sign(actual - goal); the ENERGY the athlete is
      // short of moves the other way. Negating it once here means the
      // precedence layer never has to know this engine's sign convention.
      shortfall: -offTargetDirection,
    },
    intent: { goalPhase, trainingGoal, manualVolumeMuscles },
  });
  const coachLimiters = classifyLimiters(coachContext);

  // ── VOLUME OUTCOME MEMORY (C18 adversarial closure, job B1/B3) ────────────
  // The training half of the learning loop, which did not exist: volume
  // interventions were recorded at the apply site and read into this run, and
  // then NOTHING here consulted them. The app could add sets, watch that fail,
  // and add the same sets again the next week with no memory of having tried.
  //
  // It can only WITHHOLD. `holdIncrease` takes a proposed increase to zero;
  // `blockEscalation` refuses the discretionary D15 step below. Neither can
  // create a change, enlarge one or reverse one, and a REDUCTION is never
  // touched - easing an athlete who is not recovering must never wait for a
  // previous decision to finish being judged. So this composes with every
  // safety gate above rather than competing with any of them.
  const volumeMemory = volumeDecisionMemory({
    records: priorInterventions, after: coachContext, nowMs,
    proposedDirection: Math.sign(volumeSignal),
  });
  let volumeMemoryHeld = null;
  if (volumeMemory.holdIncrease && volumeSignal > 0) {
    volumeSignal = 0;
    volumeMemoryHeld = volumeMemory.because;
    trainingNote = getTrainingNote(trainingGoal, volumeSignal, trainingSignal, matrixDeload);
  }


  // ── BEST COACH 2.1 (D265): THE TRAILING THREE WEEKS ──────────────────────
  // With three weekly rates to read, their average decides whether calories may
  // move and which way; without them the week-by-week count decides as before.
  // A week read as on target for a reason other than its band (a settling phase,
  // the gain ceiling) is never overruled.
  const trailing = weightReadOff || (onTarget === true && !inBand) ? null : trailingVerdict({
    ratePct: decisionRatePct,
    // Rates from a gain phase's settling weeks are water, not a trend.
    priorRates: phase.isBulk ? priorWeekRatesIn?.slice(0, Math.max(0, weeksInPhase - GAIN_SETTLE_WEEKS)) : (cutSettleAllowed && phase.isCut ? withoutSettlingWeeks(priorWeekRatesIn, { weeksInPhase, goalRatePct: phase.goalRatePct }) : priorWeekRatesIn),
    goalRatePct: phase.goalRatePct, bandPct: onTargetBand, thin: offTargetWeeksRequired > 2,
  });
  const trailingOff = !!trailing?.off
    && !(phase.isBulk && trailing.direction > 0 && Number.isFinite(gainCeilingPct) && trailing.averagePct <= gainCeilingPct)
    && !(Number.isFinite(phase.alsoOnTargetRatePct) && Math.abs(trailing.averagePct - phase.alsoOnTargetRatePct) <= 0.15);
  const weeksSayChange = trailing ? trailingOff : consecutiveOffTargetWeeks >= offTargetWeeksRequired;
  const changeDirection = trailing ? trailing.direction : offTargetDirection;

  const canAdjustCals = (
    !cycleOverride &&
    !scoffPositive &&
    currentCalTarget != null &&
    // Founder 2026-10-21: the rapid-loss raise is a safety correction
    // (upward only, capped), so it no longer waits for a food answer. An
    // untracked week still holds every other calorie change.
    (calsAdherence !== 'untracked' || foodDiaryStandsIn || rapidLossOverride) &&
    (
      rapidLossOverride ||
      (
        weeksSayChange &&
        lastCalAdjustmentWeeksAgo >= 2  // cooldown: don't adjust two weeks in a row
      )
    )
  );

  // Adaptive TDEE (decision: "adaptive when confident"). Once there are ~4
  // weeks of weight data, size the calorie change from the actual-vs-expected
  // energy balance instead of a blunt fixed step. computeAdaptiveTDEEAdjustment
  // is already damped (50%) and FFM-floor-clamped; below we only let it RESIZE
  // the change in the SAME direction the simple off-target logic chose (never
  // reverse it), still inside the off-target gate, the 2-week cooldown and the
  // +/-5% cap. Before ~4 weeks, or without a maintenance estimate, the fixed
  // steps stand. The rapid-loss safety boost is never overridden.
  let adaptiveCal = { adjustmentKcal: 0, confidence: 'insufficient_data' };
  let maintenanceObservation = adaptiveCal;
  // COMP-026 (B): computed on every eligible run (for telemetry + the COMP-004
  // line); only feeds the gain back in when it is active. Default-inert.
  let stepModifier = { gain: 0.5, active: false, direction: 0, reason: 'not_evaluated' };
  let stepTrendApplied = false;
  if (currentMaintenanceKcal && currentCalTarget && Array.isArray(morningWeights) && morningWeights.length >= 14) {
    const scaledAdherenceFactor = calsAdherence === 'under' ? 0.9
      : calsAdherence === 'over' ? 1.1
      : 1.0; // 'hit'
    // F-081 (owner 11 Dec, register s7): cap the adherence-scaled cut when
    // the diary cannot judge the week. A thin diary cannot evidence
    // under-eating, so the factor may not fall below 1.0 (which would size a
    // larger cut). An 'over' week keeps its 1.1, which can only soften a cut.
    const diaryDaysThin = !(coachIntakeDays >= coachIntakeBar);
    const adherenceFactor = diaryDaysThin
      ? Math.max(1.0, scaledAdherenceFactor)
      : scaledAdherenceFactor;
    const series = morningWeights
      // F3 (EN-6): > 0, matching computeEWMA — a corrupt 0 kg row here fed
      // computeFFMFloor (which throws on non-positive weight) with no
      // try/catch above it, so one bad row could abort the whole coach run.
      .filter(w => w && Number.isFinite(Number(w.weightKg)) && Number(w.weightKg) > 0 && w.loggedAt != null)
      .slice()
      .sort((a, b) => a.loggedAt - b.loggedAt)
      .map(w => ({ weightKg: w.weightKg, date: new Date(w.loggedAt).toISOString() }));
    const ewmaData = nutritionComputeEWMA(series);
    // F3 (EN-6): the FFM-floor context only forms around a genuinely positive
    // weight; otherwise it is omitted (the floor simply doesn't evaluate,
    // which holds the status quo rather than throwing).
    // Campaign 1 P0-6 routed both evaluations through the one canonical
    // resolver; C10I removes the second RESOLUTION as well - this reads the
    // run's single ffmSafetyWeightKg (see the block by ewma7Today above), the
    // same value the enforcing gate below uses.
    const ffmFloorContext = (recentIntakeAvgKcal != null && recentIntakeDaysLogged >= 5 && ffmSafetyWeightKg != null)
      ? {
        weightKg: ffmSafetyWeightKg,
        recentIntakeAvgKcal, recentIntakeDaysLogged, bodyFatPercent, bodyFatSource, sex,
      }
      : null;
    const adaptiveArgs = {
      ewmaData,
      prescribedKcal: currentCalTarget,
      currentTDEEEstimate: currentMaintenanceKcal,
      adherenceFactor,
      // B1: with a real food diary (enough full days) the model reads
      // the ACTUAL average of those days
      // instead of the prescribed x bucket guess. Null keeps the old estimate
      // byte-identically (replay-pinned).
      actualIntakeKcal: (coachIntakeDays >= coachIntakeBar && Number(coachIntakeAvgKcal) > 0)
        ? Number(coachIntakeAvgKcal)
        : null,
      ffmFloorContext,
      rapidLossOverride,
    };
    adaptiveCal = computeAdaptiveTDEEAdjustment(adaptiveArgs);
    // Freeze the observation before step-trend intervention sizing. Steps can
    // alter how quickly a prescription moves, never what logged intake and
    // weight history say maintenance is.
    maintenanceObservation = adaptiveCal;

    // COMP-026 (B): a sustained step-level shift that AGREES with the direction
    // the weight trend already chose lets the resize update a little faster
    // (gain 0.50 -> max 0.65). The sign is taken from the first (gain-0.50)
    // pass; when the modifier is active we recompute with its gain so every
    // safety clamp (FFM floor, rapid-loss, +/-5% cap) re-applies on top. Steps
    // never produce, size or reverse a change. Never runs on the rapid-loss
    // path (that boost is fixed and senior).
    if (Array.isArray(dailyStepsSeries) && dailyStepsSeries.length && !rapidLossOverride) {
      stepModifier = computeStepTrendModifier({
        stepRows: dailyStepsSeries,
        todayKey: stepsTodayKey || localDayKey(nowMs),
        adjustmentSign: Math.sign(adaptiveCal.adjustmentKcal),
      });
      if (stepModifier.active && stepModifier.gain !== 0.5) {
        adaptiveCal = computeAdaptiveTDEEAdjustment({ ...adaptiveArgs, updateGain: stepModifier.gain });
      }
    }
  }
  const useAdaptiveCal = adaptiveCal.confidence === 'high';

  let stepTooSmall = false;
  if (canAdjustCals && (rapidLossOverride || (trailing ? trailingOff : !onTarget))) {
    let change = 0;
    let calNote = '';
    let steadyStep = 0;

    if (rapidLossOverride) {
      change = rapidLossChange;
      calNote = RAPID_LOSS_NOTE;
      rapidLossCorrectionApplied = true;
    } else if (phase.isCut && changeDirection > 0) {
      // Losing too slowly
      change = calsAdherence === 'hit' ? -150 : -100;
      calNote = calmMode
        ? "Your weight trend is coming down, at a pace a little under the rate you chose. Taking a little off your daily calories should bring it back on pace."
        : "Your weight trend is coming down more slowly than the rate you chose. Taking a little off your daily calories should bring it back on pace.";
    } else if (phase.isCut && changeDirection < 0) {
      // Losing too fast, protect muscle (standard, non-compressed)
      change = +125;
      calNote = calmMode
        ? "Your weight trend is dropping at a pace a little above the rate you chose. Adding a little to your daily calories slows it down, which protects muscle."
        : "Your weight trend is dropping faster than the rate you chose. Adding a little to your daily calories slows it down, which protects muscle.";
    } else if (phase.isBulk && changeDirection < 0) {
      // Gaining too slowly
      change = +150;
      calNote = calmMode
        ? "Your weight trend is rising, at a pace a little under the rate you chose. Adding a little to your daily calories should bring it back on pace."
        : "Your weight trend is rising more slowly than the rate you chose. Adding a little to your daily calories should bring it back on pace.";
    } else if (phase.isBulk && changeDirection > 0) {
      // Gaining too fast
      change = -125;
      calNote = calmMode
        ? "Your weight trend is rising at a pace a little above the rate you chose. Taking a little off your daily calories keeps fat gain in check."
        : "Your weight trend is rising faster than the rate you chose. Taking a little off your daily calories keeps fat gain in check.";
    } else if (!phase.isCut && !phase.isBulk) {
      // Best coach 2.8 (D267): maintenance and recomp get one small step after three weeks of drift.
      steadyStep = steadyGoalStep({
        goalPhase, trailingOff, unanimous: !!trailing?.unanimous, direction: changeDirection,
        targetKcal: currentCalTarget, maintenanceKcal: currentMaintenanceKcal,
      });
      change = steadyStep;
      calNote = steadyStep < 0
        ? 'Your weight has drifted up over the last three weeks. Taking a little off your daily calories should bring it back to where your plan aims.'
        : 'Your weight has drifted down over the last three weeks. Adding a little to your daily calories should bring it back to where your plan aims.';
    }

    // Adaptive resize (when confident): use the energy-balance-sized change
    // instead of the fixed step, but only in the SAME direction the logic
    // above chose, and never for the rapid-loss safety boost. This right-sizes
    // the nudge (smaller when the discrepancy is small, avoiding
    // overcorrection) without ever reversing the direction or bypassing a
    // safety gate.
    if (useAdaptiveCal && !rapidLossOverride && !steadyStep && change !== 0
        && adaptiveCal.adjustmentKcal !== 0
        && Math.sign(adaptiveCal.adjustmentKcal) === Math.sign(change)) {
      change = adaptiveCal.adjustmentKcal;
      // COMP-026 (B): the applied change was energy-balance-sized AND the step
      // modifier was active and agreed, so this week's change was gain-resized.
      // Drives the COMP-004 line + the CoachOutput receipt. The "moving less"
      // copy is suppressed by the card under any open wellbeing/ED flag.
      stepTrendApplied = stepModifier.active;
    }

    // ── CAMPAIGN 18 DOSE LEARNING ────────────────────────────────────────
    //
    // FOUNDER LAW A2: "the fact that +100 was insufficient may support a
    // larger next step than blindly repeating +100. But constrain this
    // heavily." Every one of those constraints lives in doseEscalation, which
    // returns an inert multiplier unless the previous same-direction change
    // was accepted, fully observed, in the same goal phase, and came back
    // UNCHANGED rather than confounded or improved.
    //
    // IT CANNOT MANUFACTURE A CHANGE. It only ever multiplies a `change` this
    // week's own evidence already produced, inside the same `if (change !==
    // 0)` region, and the ±5% cap below still binds afterwards - so the
    // learned step is bounded by exactly the same ceiling as an unlearned
    // one. Never applied on the rapid-loss safety path.
    if (change !== 0 && !rapidLossOverride && !steadyStep) {
      const dose = doseEscalation({
        records: priorInterventions, after: coachContext, nowMs,
        direction: Math.sign(change), goalPhase,
      });
      if (dose.escalate) {
        change = Math.round(change * dose.multiplier);
        doseEscalated = dose;
      }
    }

    // Cap at ±5% of current target. Engine review 2026-12-24 (4.2): never on
    // the rapid-loss increase, which has its own absolute +300 cap. The
    // percentage shrank it most for the people on the lowest targets.
    if (currentCalTarget > 0 && !rapidLossOverride) {
      const maxChange = Math.round(currentCalTarget * 0.05);
      change = Math.sign(change) * Math.min(Math.abs(change), maxChange);
    }
    // Best coach 5.1 item 3 (D268): a size a person can eat to, or no change at all.
    if (change !== 0 && !rapidLossOverride) {
      change = tidyStep(change, { protective: !phase.isBulk });
      stepTooSmall = change === 0;
    }

    if (change !== 0) {
      // COMP-026 (B) receipt: when the applied change was gain-resized by an
      // active step trend, append one sentence (the WHY_LIBRARY receipt
      // pattern). Rides with calorieAdjustment so it disappears too if a senior
      // clamp (FFM floor / ED lockout) later nulls the change.
      let note = stepTrendApplied
        ? `${calNote} Your step trend backed this up, so there is more confidence behind the size of this change.`
        : calNote;
      // Campaign 18: the receipt says WHY the step is bigger than last time,
      // in the user's own history rather than in a multiplier.
      // CAMPAIGN 18. The receipt compares this step to the step we would
      // ORDINARILY have made, never to the previous one - because it is not
      // necessarily bigger than the previous one. A +100 that did not work
      // can be followed by an +83, when +55 was the ordinary call and the
      // safety cap bound the rest; saying "bigger than last time" there would
      // be plainly false to anyone reading their own history.
      if (doseEscalated) {
        // Lead review 2026-09-26: escalation runs in both directions
        // (coachIntervention.js matches the prior record's direction), so a
        // cut must never be called an increase; and the actor is your coach.
        const lastChange = change > 0 ? 'increase' : 'reduction';
        note = `${note} Your last ${lastChange} was not enough to move your weight as planned, so this change is larger than your coach would normally make.`;
      }
      calorieAdjustment = { change, note };
    }
  }


  // ── CAMPAIGN 18 JOB 4, CASE B: AN UNTESTED TARGET IS NOT A WRONG ONE ─────
  //
  // FOUNDER LAW: "Weight trend below desired direction + poor nutrition
  // adherence -> do not reward poor execution with an automatic target
  // increase. Explain that the current target has not really been tested."
  //
  // The gate above already refused to adjust with NO adherence evidence. What
  // it could not see was adherence evidence that was present and BAD: a user
  // bulking, not gaining, and eating three hundred calories a day under the
  // number they were given, had that number raised - so the app moved a
  // target the athlete had never actually eaten.
  //
  // The hold is direction-aware, which is the whole subtlety. It fires only
  // when the miss points the same way as the shortfall, i.e. when the miss
  // ALREADY EXPLAINS the outcome. Someone eating at or over target and still
  // not gaining has genuinely disproved their target, and that change goes
  // through untouched.
  //
  // SAFETY IS SENIOR AND UNTOUCHED. The rapid-loss correction is exempt
  // outright: a protective increase must never wait for evidence of good
  // behaviour. The FFM floor, the calorie floors and the ED lockout all sit
  // below this point in the run and still apply to anything that survives it.
  // This gate can only ever hold a change back, never create or enlarge one.
  // Whether the hold's copy may quote a measured average, or must speak only
  // of what the user reported. Never quote a number the diary cannot support.
  const intakeDaysForCopy = (!intakeReadFailed && Number.isFinite(Number(coachIntakeAvgKcal)))
    ? coachIntakeDays
    : 0;
  let targetNotTestedHeld = false;
  if (
    calorieAdjustment
    && !rapidLossOverride
    && coachLimiters.nutrition.limiter === LIMITER.EXECUTION
  ) {
    targetNotTestedHeld = true;
    calorieAdjustment = null;
  }

  // ── CAMPAIGN 18 DECLINE MEMORY (job B) ───────────────────────────────────
  //
  // "A user can decline a recommendation but Volyume does not remember the
  // decline. Therefore the same recommendation may be offered again next week
  // as though the conversation never happened."
  //
  // Withheld only when it is the SAME recommendation, in the SAME direction,
  // on materially the SAME evidence. The moment the trajectory, the coverage
  // or the goal moves, it is free to return - and it returns saying why.
  //
  // SAFETY IS NOT A RECOMMENDATION, so this never touches the rapid-loss
  // path, and it sits above the FFM floor / ED lockout gates which run later
  // and are untouched by it. There is nothing here to decline in those cases.
  let declineHeld = null;
  const currentSignature = evidenceSignature(coachContext, { goalPhase });
  if (calorieAdjustment && !rapidLossOverride) {
    declineHeld = suppressedByDecline({
      declines: priorDeclines,
      domain: 'nutrition',
      kind: 'calorie_target',
      direction: Math.sign(calorieAdjustment.change),
      signature: currentSignature,
    });
    if (declineHeld) calorieAdjustment = null;
  }

  // ── CAMPAIGN 18 ANTI-OSCILLATION ─────────────────────────────────────────
  //
  // FOUNDER LAW: "A recent intervention awaiting sufficient evidence should
  // generally prevent another weakly supported reversal." The forbidden
  // pattern is +100, one noisy weigh-in, -100.
  //
  // Only a REVERSAL is blocked. Continuing in the same direction is a dose
  // decision, which the two-week cooldown and the off-target counter already
  // govern. And the observation window is the app's own cooldown, so this
  // adds no new clock - it adds the DIRECTION test the cooldown never had,
  // which is what the rapid-loss bypass could otherwise walk straight
  // through.
  //
  // SAFETY OVERRIDES IT, exactly as the founder specified: a rapid-loss
  // correction is never held, because protecting an athlete losing weight
  // too fast must never wait for a previous decision to finish being judged.
  let oscillationHeld = null;
  if (calorieAdjustment && !rapidLossOverride) {
    oscillationHeld = wouldReverseRecent(
      priorInterventions, 'nutrition', Math.sign(calorieAdjustment.change), { nowMs, goalPhase },
    );
    if (oscillationHeld) calorieAdjustment = null;
  }

  // ── FFM FLOOR SAFETY GATE ────────────────────────────────────────────────
  // Mountjoy 2014/2023 IOC RED-S consensus: 30 kcal/kg fat-free mass per
  // day is the threshold below which sustained intake is "problematic
  // low energy availability". If the user's 7-day rolling intake sits
  // at or below their FFM-derived floor and Precision Coaching was
  // about to suggest a calorie cut, Precision Coaching refuses the cut
  // and surfaces it as a held decision instead. Calorie INCREASES are
  // never blocked. Data sufficiency gate: only fires with >=5 days of
  // intake logged in the last 7.
  let ffmFloorHeld = false;
  let ffmFloorContext = null;
  // Intake at or under that floor, whether or not a cut was asked for: no return from a diet break is offered then.
  let intakeAtFfmFloor = false;
  // Wave-3 review blocker fix (2026-07-02): the gate used to require a
  // profile bodyweightKg with no fallback, so a null profile weight let a
  // cut through while intake sat at or below the floor.
  // Campaign 1 P0-6 gave the gate the same canonical RESOLVER as the adaptive
  // floor context; C10I gives it the same canonical RESOLVED VALUE. There is
  // exactly one ffmSafetyWeightKg per run (resolved by ewma7Today above), so
  // the floor a user is shown is necessarily the floor that gates them - not
  // by two code paths agreeing, but by there being one path. A
  // 1-2-weigh-in user (no EWMA yet) still keeps floor protection through the
  // resolver's last-weigh-in step.
  // Two readings can hold: every logged day (5 or more, unchanged), and the full days the coach judged the week
  // on (added when full days came in: it can only hold more). The lower one is compared and quoted.
  const floorIntake = [
    { recentIntakeAvgKcal, recentIntakeDaysLogged, enough: recentIntakeDaysLogged >= 5 },
    {
      recentIntakeAvgKcal: fullDayIntakeAvgKcal, recentIntakeDaysLogged: coachIntakeDays,
      enough: fullDaysLogged !== undefined && coachIntakeDays >= coachIntakeBar,
    },
  ].filter((r) => r.enough && Number.isFinite(r.recentIntakeAvgKcal))
    .sort((a, b) => a.recentIntakeAvgKcal - b.recentIntakeAvgKcal)[0] ?? null;
  if (ffmSafetyWeightKg != null && floorIntake) {
    const floor = computeFFMFloor(ffmSafetyWeightKg, {
      bodyFatPercent,
      bodyFatSource,
      sex,
    });
    ffmFloorContext = {
      floorKcal: floor.floorKcal,
      ffmKg: floor.ffmKg,
      source: floor.source,
      // C10I: the run's single resolved safety weight, surfaced so the law
      // "one run -> one weight -> one floor" is assertable from outside the
      // engine rather than only by reading the file.
      weightKg: ffmSafetyWeightKg,
      recentIntakeAvgKcal: floorIntake.recentIntakeAvgKcal,
      recentIntakeDaysLogged: floorIntake.recentIntakeDaysLogged,
    };
    intakeAtFfmFloor = floorIntake.recentIntakeAvgKcal <= floor.floorKcal;
    if (
      floorIntake.recentIntakeAvgKcal <= floor.floorKcal &&
      calorieAdjustment != null &&
      calorieAdjustment.change < 0
    ) {
      ffmFloorHeld = true;
      calorieAdjustment = null;
    }
  }

  // Engine review 2026-12-24 (4.5): never a deficit for a person under 18 or
  // under a BMI of 18.5. A reduction may bring a surplus down to maintenance, not
  // past it; with no maintenance figure to compare with, it is held.
  let safeMinimumHeld = false;
  if (calorieAdjustment != null && calorieAdjustment.change < 0
    && deficitHoldReason({ ageYears, heightCm, weightKg: ffmSafetyWeightKg, pregnancy })
    && !(currentCalTarget + calorieAdjustment.change >= currentMaintenanceKcal && currentMaintenanceKcal > 0)) {
    safeMinimumHeld = true;
    calorieAdjustment = null;
  }

  // Pregnant or postnatal: the scale is not read, so nothing is lowered, from a surplus either.
  // A raise is never withheld: the rapid-loss correction stands in its own words, any other in words with no weight in them.
  if (weightReadOff && !(calorieAdjustment?.change > 0 && rapidLossCorrectionApplied)) {
    calorieAdjustment = raiseWithoutAnswer > 0 ? { change: raiseWithoutAnswer, note: RAISE_NOTE_NO_WEIGHT } : null;
  }

  // Campaign 1 P0-7 D1: when the intake read FAILED, the floor gate above
  // never evaluated - hold any cut rather than proceed floor-blind. Same
  // most-protective shape as the FFM hold; upward/neutral moves pass.
  let intakeReadHeld = false;
  if (intakeReadFailed && calorieAdjustment != null && calorieAdjustment.change < 0) {
    intakeReadHeld = true;
    calorieAdjustment = null;
  }

  // ── BEST COACH: ONE-WEEK HOLDS ON A REDUCTION (2.3 D269, 2.10 D272, 2.13 D273, 5.1 item 7 D274) ──
  // Each names something better than a lower number to look at first. They can only withhold an ordinary
  // reduction: an increase and the rapid-loss correction are untouched, and every safety gate has already run
  // above, so a gate that holds the reduction speaks for itself. The two that quote food or were asked about
  // weight are off wherever such figures are withheld (cutSettleAllowed); the other two still hold there, in
  // words with no weight in them.
  let coachHold = null;
  if (calorieAdjustment && calorieAdjustment.change < 0 && !rapidLossOverride) {
    const cycleAllowed = shouldShowCycleQuestion(sex, cycleTrackingEnabled);
    if (parseNoteFlags(stripAutoNotes(checkin?.notes)).illness) {
      coachHold = { type: 'unwell', reason: 'Calorie target stays the same. You mentioned feeling unwell, and that moves scale weight on its own, so your coach leaves it for a week.' };
    } else if (cutSettleAllowed && intakePatternRead && !recentHolds.includes('weekday_pattern')) {
      coachHold = { type: 'weekday_pattern', pattern: intakePatternRead, reason: intakePatternReason(intakePatternRead) };
    } else if (cutSettleAllowed && saidWeekChanged(checkin?.notes) && !recentHolds.includes('week_changed')) {
      coachHold = { type: 'week_changed', reason: WEEK_CHANGED_REASON };
    } else if (cycleExplainsIt({ cycleTracking: cycleAllowed, weights: morningWeights, nowMs, goalRatePct: phase.goalRatePct, bandPct: onTargetBand })) {
      coachHold = { type: 'same_cycle_point', reason: CYCLE_POINT_REASON };
    }
    if (coachHold) {
      if (!cutSettleAllowed) coachHold.reason = 'Calorie target stays the same this week.';
      calorieAdjustment = null;
    }
  }

  // ── A DIET BREAK UNDER WAY (lead's decision 25 Dec 2026) ─────────────────
  // While a break with a length is running, and after it until the person answers, calories stay at the break
  // level: no reduction is offered. An increase is untouched.
  // A target set by hand above the break level cannot be "gone back" from: that break is let go a week after its end.
  const onDietBreak = !!dietBreak && !dietBreak.readFailed && dietBreak.resolvedAtMs == null && phase.isCut
    && !(dietBreak.canReturn === false && nowMs >= dietBreak.endsAtMs + 8 * 86400000);
  // The week after an answer settles first (lead's decision 25 Dec 2026). Increases and safety actions are untouched.
  const settlingAfterBreak = phase.isCut && dietBreak?.settlesUntilMs != null && nowMs < dietBreak.settlesUntilMs;
  // The saved reviews could not be read: there may be a break in them, so nothing is lowered this time.
  const dietBreakUnread = phase.isCut && dietBreak?.readFailed === true;
  const dietBreakHolds = onDietBreak || settlingAfterBreak || dietBreakUnread;
  if (dietBreakHolds && calorieAdjustment != null && calorieAdjustment.change < 0) calorieAdjustment = null;

  // ── THE LEAN-MASS LINE ON THE TARGET ITSELF (founder approval, 27 Dec 2026, Option A) ──
  // The gate above reads logged food, so a person who does not log could be cut through the same line week after week.
  // Whatever is logged, no reduction takes the target under it: a cut from above is made smaller so it stays at or over
  // the line, and a target already under it (set-up can put it there) is held, never lowered and never raised. It runs
  // after every other hold, so it only ever sees a reduction all of them let through. The figure is computeFFMFloor's.
  // An open eating-pattern flag takes every reduction off below, in its own words and with no figure.
  let leanMassLineKcal = null;
  if (calorieAdjustment != null && calorieAdjustment.change < 0 && ffmSafetyWeightKg != null && !edPatternHeld) {
    const line = computeFFMFloor(ffmSafetyWeightKg, { bodyFatPercent, bodyFatSource, sex });
    leanMassLineKcal = line.floorKcal;
    if (currentCalTarget + calorieAdjustment.change < line.floorKcal) {
      const change = tidyStep(Math.min(0, line.floorKcal - currentCalTarget));
      if (change < 0) {
        // The "larger than usual" receipt would not be true of a change made smaller.
        const said = calorieAdjustment.note.replace(/ Your last (?:increase|reduction) was not enough .*$/, '');
        calorieAdjustment = { change, note: `${said} ${leanMassStopWords(line.floorKcal)}` };
      } else {
        ffmFloorHeld = true;
        ffmFloorContext = {
          floorKcal: line.floorKcal, ffmKg: line.ffmKg, source: line.source, weightKg: ffmSafetyWeightKg,
          recentIntakeAvgKcal: ffmFloorContext?.recentIntakeAvgKcal ?? null,
          recentIntakeDaysLogged: ffmFloorContext?.recentIntakeDaysLogged ?? recentIntakeDaysLogged,
          heldBy: 'target',
        };
        calorieAdjustment = null;
      }
    }
  }

  // ── THE COORDINATION GATE (C18 adversarial closure, job C) ───────────────
  //
  // Precedence used to exist only in the STORY: chooseInterventions encoded
  // the minimum-effective-intervention law and its only consumer was the copy
  // layer, so the app could describe a discipline it did not practise. This is
  // where it acquires decision force, over the engines' REAL proposals for
  // this run rather than over a hypothetical.
  //
  // Option 2, deliberately: the domain engines stay authoritative. Every
  // calorie floor, the FFM energy floor, the ED lockouts and the whole
  // autoregulation matrix have already run above; this gate sees only what
  // survived them and can do nothing but withhold. Safety outranks it - the
  // rapid-loss correction passes untouched, and a volume REDUCTION is never a
  // coordination question.
  const coordination = coordinateChanges({
    context: coachContext,
    limiters: coachLimiters,
    proposed: {
      calorieChange: calorieAdjustment?.change ?? 0,
      volumeChange: volumeSignal,
    },
    safety: { calorie: !!rapidLossOverride },
  });
  let coordinationCalorieHeld = null;
  let coordinationVolumeHeld = null;
  if (calorieAdjustment && !coordination.allowCalorieChange && !weightReadOff) { // with it, only a raise is left by now
    coordinationCalorieHeld = coordination.holds
      .find((h) => h.domain === 'nutrition')?.reason ?? 'one_change_at_a_time';
    // targetNotTestedHeld already nulled the untested-target case above, so
    // anything reaching here is the one-change-at-a-time rule.
    calorieAdjustment = null;
  }
  if (volumeSignal !== 0 && !coordination.allowVolumeChange) {
    coordinationVolumeHeld = coordination.holds
      .find((h) => h.domain === 'training')?.reason ?? 'one_change_at_a_time';
    volumeSignal = 0;
    // CC31 (section 20, CAP-18): when the hold's reason is the user's own
    // restriction, the note says so in the restriction's terms - never
    // adherence, never a recovery verdict about the person.
    trainingNote = coordinationVolumeHeld === 'constraint_active'
      ? (() => {
        // D112 R4 (audit T2-18): the rules' own subject first; the
        // muscle scope only as our reading, never as the user's words.
        const pcFact = coachContext?.training?.physicalConstraint;
        const subject = typeof pcFact?.subject === 'string' && pcFact.subject ? pcFact.subject : null;
        if (subject) return `Training worked around ${subject} this week, so your sets stay as they are and this week is not used to judge your training. Everything unaffected carries on as normal.`;
        const scope = constraintScopePhrase(pcFact);
        return scope
          ? `Training worked around your ${scope} this week, so your sets stay as they are and this week is not used to judge your training. Everything unaffected carries on as normal.`
          : 'Training worked around your temporary change this week, so your sets stay as they are and this week is not used to judge your training. Everything unaffected carries on as normal.';
      })()
      : getTrainingNote(trainingGoal, volumeSignal, trainingSignal, matrixDeload);
  }

  // ── STEPS PRESCRIPTION ────────────────────────────────────────────────────
  let stepsAdjustment = null;
  const band = stepsBand(goalPhase, bwRef);

  if (!stepsEnabled) {
    // No step target in play, so no step prescription at all. THIS IS THE
    // BRANCH PRODUCTION TAKES: the only call site passes stepsEnabled:false
    // (see the parameter note above and FR-C4-11). There is no user-facing
    // opt-out control; the branches below are retained-dormant code.
    stepsAdjustment = null;
  } else if (phase.isCut && !onTarget && offTargetDirection > 0 && !poorRecovery && !weightReadOff) {
    if (stepsAvg != null && currentStepsTarget > 0 && stepsAvg < currentStepsTarget * 0.9) {
      // Secondary signal: the user is not even hitting their current target,
      // so raising it would not help. Ask them to hold the current one first.
      stepsAdjustment = {
        target: currentStepsTarget,
        change: 0,
        note: `You averaged ${stepsAvg.toLocaleString('en-GB')} steps against your ${currentStepsTarget.toLocaleString('en-GB')} target. Hit that consistently before adding more.`,
      };
    } else {
      // Losing too slowly, bump steps if room
      const newTarget = Math.min(currentStepsTarget + 1000, band.upper);
      if (newTarget > currentStepsTarget) {
        stepsAdjustment = {
          target: newTarget,
          change: newTarget - currentStepsTarget,
          note: "Adding a bit more daily movement is the gentlest way to increase your calorie deficit without touching your food.",
        };
      } else {
        stepsAdjustment = {
          target: currentStepsTarget,
          change: 0,
          note: "Your step target is already near the upper limit, so it stays the same. Any further change comes from your calories.",
        };
      }
    }
  } else if (phase.isCut || (!phase.isBulk && phase.goalRatePct <= 0)) {
    // Cuts, maintenance AND recomp get the explicit hold note; bulks set no
    // step target at all. Written as a rate test (not a key test) so recomp's
    // -0.125 %/wk mapping (EN-4) keeps the note maintenance gave it.
    stepsAdjustment = {
      target: currentStepsTarget,
      change: 0,
      note: "Steps target stays the same this week.",
    };
  }

  // D95 (Campaign 4): the cardio prescription/acknowledgement block is
  // removed under the founder's cardio boundary ruling. Calories and steps
  // settle above this point, so no other prescription changes.

  // ── DELOAD / RECOVERY WEEK SUGGESTION ────────────────────────────────────
  let deloadSuggested = false;
  let deloadNote = null;
  let deloadTriggers = 0;

  if (consecutivePoorRecoveryWeeks >= 2)               deloadTriggers++;
  if (matrixDeload)                                    deloadTriggers++;
  if (weeksInPhase >= 6 && phase.isCut)                deloadTriggers++;
  if (sleepHours != null && sleepHours < 6 && poorEnergy) deloadTriggers++;

  // The week ahead is already the recovery week: there is nothing to bring forward.
  if (deloadTriggers >= 2 && !recoveryWeek) {
    deloadSuggested = true;
    // Stage 7-8 review #5: the applied cut is now the strain-scaled
    // share of each muscle's own recent volume (computeDeloadVolume),
    // so "around half" over-promised. The note stays qualitative; the
    // apply row states the exact share once it is applied.
    // D204 (lead review 2026-09-26): this is the COACH proposing a lighter
    // week for the plan, so it describes the change instead of giving the
    // athlete orders, and it no longer guesses how their body feels.
    // Best coach P7 (2026-12-24): next week in every line, and the signs named.
    // whyThisWeek (below) says why; this line says what the week is.
    deloadNote = 'Fewer sets next week, with the same exercises and the same weights.';
  }

  // ── DIET BREAK SUGGESTION ─────────────────────────────────────────────────
  let dietBreakSuggested = false;
  let dietBreakNote = null;
  let dietBreakWeeksInDeficit = 0;

  // Prefer the precise goalStartDate from the user profile (set when they
  // select a cutting phase) so the trigger is anchored to the real start
  // date rather than the approximate weeksInPhase counter.
  // Pregnant or postnatal: the target is already at maintenance or above, and no next stretch of a cut is spoken of.
  // After an answered break the eight weeks count from the answer, not from the start of the cut.
  const breakAnsweredAt = dietBreak?.resolvedAtMs ?? null;
  const deficitSince = breakAnsweredAt == null ? goalStartDate
    : new Date(Math.max(breakAnsweredAt, goalStartDate ? new Date(goalStartDate).getTime() : 0));
  if (phase.isCut && !weightReadOff && !onDietBreak) {
    if (deficitSince) {
      // F10 (EN-5): pass the injected clock into shouldSuggestDietBreak's
      // existing currentDate parameter (its default is new Date()).
      const dietBreakResult = shouldSuggestDietBreak(deficitSince, new Date(nowMs));
      if (dietBreakResult.suggest) {
        dietBreakSuggested = true;
        dietBreakWeeksInDeficit = dietBreakResult.weeksInDeficit;
        // C6 P-2 (D97-20): with a phase-continuity gap the suggestion stays
        // (it is protective) but the claim may only state the provable fact
        // - when the cut was SET - never what the user has been eating.
        dietBreakNote = phaseClaimGap
          ? `This cut has been set for ${dietBreakResult.weeksInDeficit} weeks. One to two weeks at maintenance calories will help your body reset before continuing.`
          : dietBreakResult.weeksInDeficit >= 12
            ? `You have been eating below maintenance for ${dietBreakResult.weeksInDeficit} weeks. One to two weeks at maintenance calories will help your body reset before continuing.`
            : 'Eight or more consecutive weeks eating below maintenance is a long time. One to two weeks at maintenance calories helps your body reset and makes the next stretch more effective.';
      }
    } else if (weeksInPhase >= 8) {
      // Fallback when goalStartDate is not stored (older profiles).
      dietBreakSuggested = true;
      dietBreakWeeksInDeficit = weeksInPhase;
      dietBreakNote = phaseClaimGap
        ? `This cut has been set for ${weeksInPhase} weeks. One to two weeks at maintenance calories will let your body reset before continuing.`
        : weeksInPhase >= 12
          ? `You have been eating below maintenance for ${weeksInPhase} weeks. One to two weeks at maintenance calories will let your body reset before continuing.`
          : 'Eight or more consecutive weeks below maintenance is a long stretch. One to two weeks at maintenance calories lets your body reset and makes the next stretch more effective.';
    }
  }

  // ── ONE DAILY TRUTH (Campaign 17A, founder law) ───────────────────────────
  // The high-day/low-day carb cycle (old GAP row 6) and the scheduled refeed
  // day (old GAP row 7) used to be produced here as confirm-then-apply cards.
  // Both are gone, and deliberately: they made the athlete's calorie target
  // depend on knowing which calendar days they train, and a Volyume athlete
  // trains whenever life allows. The coach now proposes ONE base daily target
  // and nothing else moves a day except the athlete's own calorie bank.
  //
  // ── HELD DECISIONS ────────────────────────────────────────────────────────
  const heldDecisions = [];

  // ED-pattern lockout takes the top slot: it's the strongest hold,
  // and the held-decision card uses its type to switch to the rich
  // locked-copy variant rather than the plain reason string. Same
  // shape as the FFM floor: a downward calorie suggestion is wiped
  // so the engine never pushes a deeper deficit while the flag is up.
  if (edPatternHeld) {
    if (calorieAdjustment && calorieAdjustment.change < 0) {
      calorieAdjustment = null;
    }
    heldDecisions.push(edLockoutDecision);
  } else if (edPatternClearedThisWeek) {
    heldDecisions.push({
      type: 'ed_pattern_cleared',
      reason: 'Hold lifted. The signals that triggered the hold have settled for two weeks. Standard coaching resumes next week.',
    });
  }

  // FFM-floor hold goes second because it's a safety hold that
  // supersedes the other calorie-hold reasons. The user needs to see
  // this one above any "still gathering data" or "trend is on target"
  // type messages.
  if (ffmFloorHeld && ffmFloorContext) {
    heldDecisions.push({
      type: 'ffm_floor',
      reason: `Calorie target held. ${leanMassHoldWords({
        lineKcal: ffmFloorContext.floorKcal,
        averagedKcal: intakeAtFfmFloor ? ffmFloorContext.recentIntakeAvgKcal : null,
        targetKcal: currentCalTarget,
      })}`,
    });
  }

  // Campaign 18 job 4 case B. Said in the user's words, and said as a fact
  // about the TARGET rather than as a judgement of the person: the number has
  // not been tested yet, so there is nothing to learn from changing it.
  // Ranked below the safety holds and above the generic ones.
  if (targetNotTestedHeld) {
    heldDecisions.push({
      type: 'target_not_tested',
      ...(cutSettleAllowed && intakePatternRead && offTargetDirection > 0 ? { pattern: intakePatternRead } : {}),
      reason: (cutSettleAllowed && intakePatternRead && offTargetDirection > 0) ? intakePatternReason(intakePatternRead, { held: false })
        : intakeDaysForCopy >= coachIntakeBar
        ? `Calorie target stays the same. You logged about ${Math.round(coachIntakeAvgKcal)} kcal a day against a ${currentCalTarget} kcal target, so this target has not really been tried yet. Your coach gives it a fair run before changing the number.`
        : 'Calorie target stays the same. Your check-in says this week\'s eating was off the target, so the target has not had a fair run yet. Your coach gives it one before changing the number.',
    });
  }

  // Campaign 18 decline memory. Acknowledges their choice rather than
  // repeating the offer at them.
  // The eating-pattern hold speaks alone (F3, EN-10).
  if (coachHold && !edPatternHeld) heldDecisions.push(coachHold);
  if (declineHeld) {
    heldDecisions.push({
      type: 'declined_last_time',
      reason: heldByDeclineCopy(declineHeld.decline),
    });
  }

  // Campaign 18 anti-oscillation, in the user's words. A fact about TIMING,
  // never about them: the previous change has not finished being read yet.
  if (oscillationHeld) {
    heldDecisions.push({
      type: 'awaiting_last_change',
      reason: `Calorie target stays the same. It was ${oscillationHeld.direction > 0 ? 'raised' : 'lowered'} recently and it has not had long enough to show in your weight trend. Changing it back now would tell your coach nothing.`,
    });
  }

  // C18 adversarial closure, job B1. The TRAINING side of the same idea, and
  // it is a held decision rather than only a sentence: volumeSignal was
  // genuinely taken to zero above. States what their own history showed and
  // stops - never that they cannot handle volume.
  if (volumeMemoryHeld) {
    heldDecisions.push({
      type: 'volume_outcome_memory',
      reason: volumeMemoryHeld === 'last_volume_increase_made_things_worse'
        ? 'Training sets stay the same. The last time sets were added, your recovery and your lifts went the other way, so your coach is not adding more this week.'
        : 'Training sets stay the same. Your sets were changed recently and that has not had long enough to show yet, so changing them again now would tell your coach nothing.',
    });
  }

  // C18 job C: the coordination gate, in the user's words. A fact about
  // SEQUENCE, never about them - two changes at once would leave neither
  // readable, so the smaller one goes first.
  if (coordinationCalorieHeld === 'one_change_at_a_time') {
    heldDecisions.push({
      type: 'one_change_at_a_time',
      reason: 'Calorie target stays the same. Your training sets are changing this week, and changing both at once would make it impossible to tell which change made the difference.',
    });
  }
  if (coordinationVolumeHeld) {
    heldDecisions.push({
      type: coordinationVolumeHeld === 'one_change_at_a_time'
        ? 'one_change_at_a_time' : 'training_volume_held',
      reason: coordinationVolumeHeld === 'sessions_missed'
        ? `Training sets stay the same. You did ${sessionsCompleted} of your ${sessionsPlanned} planned workouts, so there is room in the plan as it stands before adding to it.`
        : coordinationVolumeHeld === 'recovery_calls_for_restraint'
          ? 'Training sets stay the same. Your recovery this week points to easing off rather than adding sets.'
          : 'Training sets stay the same. Your calorie target is changing this week, so your progress in the gym cannot be judged clearly enough to add sets on top of it.',
    });
  }

  // Campaign 1 P0-7 D1: the intake-read hold explains itself the same way.
  if (intakeReadHeld) {
    heldDecisions.push({
      type: 'intake_read_failed',
      reason: 'Calorie target held. Your food diary could not be read this run, so the energy check could not confirm a reduction is safe. Nothing changes until the next successful check.',
    });
  }

  // Move #3: surface the rapid-loss compression as a structured
  // held-decision row. Renders in HeldDecisionsCard with the locked
  // RAPID_LOSS_CORRECTED_COPY title + body. Includes the magnitude
  // applied so the card can show "+N kcal added" instead of being
  // an abstract reason string.
  if (rapidLossCorrectionApplied && calorieAdjustment) {
    heldDecisions.push(rapidLossHeldDecision(calorieAdjustment));
  }

  // One neutral line in place of every reason below that speaks of the weight trend.
  const weightReadOffSaid = weightReadOff && currentCalTarget !== null && calorieAdjustment === null
    && !scoffPositive && !ffmFloorHeld && !edPatternHeld;
  if (weightReadOffSaid) {
    heldDecisions.push({ type: 'calories', code: 'weight_read_off', reason: 'Calorie target stays the same. Your coach is not reading your weight at the moment.' });
  }

  // F3 (EN-10): never stack a generic "calories held" reason under the ED
  // lockout — two different explanations for the same held decision dilute
  // the safety message the lockout card is meant to lead with.
  const onDietBreakSaid = dietBreakHolds && currentCalTarget !== null && calorieAdjustment === null
    && !ffmFloorHeld && !edPatternHeld && !coachHold && !weightReadOffSaid;
  if ((phase.isCut || phase.isBulk) && currentCalTarget !== null && calorieAdjustment === null && !ffmFloorHeld && !edPatternHeld && !coachHold && !weightReadOffSaid && !onDietBreakSaid) {
    if (safeMinimumHeld) {
      heldDecisions.push({ type: 'calories', reason: SAFE_MINIMUM_LINE });
    } else if (scoffPositive) {
      heldDecisions.push({ type: 'calories', reason: "Calories held. Wellbeing screen flagged restriction concerns." });
    } else if (cycleOverride) {
      heldDecisions.push({ type: 'calories', reason: "Your calories stay the same this week. You noted your cycle this week, so the scale is not a reliable guide." });
    } else if (onTarget && !inBand && gainSettling) {
      heldDecisions.push({ type: 'calories', reason: 'Calorie target stays the same. Early in a building phase, fast gain is mostly water and stored carbohydrate, so your coach waits for it to settle.' });
    } else if (cutSettling) {
      heldDecisions.push({ type: 'calories', reason: 'Calorie target stays the same. The first weeks of a cut lose water as well as fat, so your coach waits for your weight trend to settle before reading its rate.' });
    } else if (onTarget && !inBand) {
      // D226 review fix: one neutral sentence; the saved and synced output
      // never points to the private training status.
      heldDecisions.push({ type: 'calories', reason: 'Calorie target stays the same. Your gain is above the usual rate but still inside the range your coach allows for this phase.' });
    } else if (onTarget) {
      heldDecisions.push({ type: 'calories', reason: "Calorie target stays the same. Your weight trend is on target." });
    } else if (lastCalAdjustmentWeeksAgo < 2) {
      heldDecisions.push({ type: 'calories', code: 'last_change_settling', reason: "Calorie target stays the same. It changed recently, and a change takes about two weeks to show in your weight trend." });
    } else if (stepTooSmall) {
      heldDecisions.push({ type: 'calories', code: 'step_too_small', reason: 'Calorie target stays the same. The change your weight trend asks for is too small to matter from one day to the next.' });
    } else if (trailing && !trailingOff) {
      heldDecisions.push({ type: 'calories', code: 'three_weeks_close', reason: 'Calorie target stays the same. One slow or fast week is normal, and over the last three weeks your weight trend is close enough to the rate your plan aims for.' });
    } else if (!trailing && consecutiveOffTargetWeeks < offTargetWeeksRequired) {
      const weeksLeft = offTargetWeeksRequired - consecutiveOffTargetWeeks;
      heldDecisions.push({ type: 'calories', code: 'waiting_for_weeks', reason: `Calorie target stays the same. One slow or fast week is normal, so your coach waits for ${weeksLeft} more week${weeksLeft !== 1 ? 's' : ''} of the same weight trend before changing it.` });
    } else if (calsAdherence === 'untracked') {
      heldDecisions.push({ type: 'calories', code: 'food_not_tracked', reason: "Your calories stay where they are. Food was not tracked this week, so any change would be a guess." });
    }
  }

  // Best coach 2.8 (D267): an off-target week on maintenance or recomp says what it is waiting for. Same senior
  // holds as the block above; the lines carry no figures.
  if (!phase.isCut && !phase.isBulk && trailing && onTarget === false && currentCalTarget !== null && calorieAdjustment === null
    && !scoffPositive && !cycleOverride && !safeMinimumHeld && !ffmFloorHeld && !edPatternHeld && !coachHold && !weightReadOffSaid
    && !heldDecisions.some((h) => ['target_not_tested', 'one_change_at_a_time', 'intake_read_failed'].includes(h.type))) {
    if (trailingOff && lastCalAdjustmentWeeksAgo < 2) {
      heldDecisions.push({ type: 'calories', code: 'last_change_settling', reason: 'Calorie target stays the same. It changed recently, and a change takes about two weeks to show in your weight trend.' });
    } else if (!trailingOff) {
      heldDecisions.push({ type: 'calories', code: 'three_weeks_close', reason: 'Calorie target stays the same. One slow or fast week is normal, and over the last three weeks your weight trend is close enough to the rate your plan aims for.' });
    }
  }

  // ── AUTONOMY-MODE HOLD GATE (D16, Ultimate-Audit item 11 refinement) ──────
  // Founder ruling 2026-07-10 (pass3-v2-founder-decisions.md:166 named the
  // Coached/Collaborative/Manual modes; NA-coaching-10, :186-187, "Coached
  // never auto-applies while a safety hold / ED-flag / suppression is
  // active"). Hold set: deload, poor recovery, safety hold, FFM floor, ED
  // flag, rapid loss, wellbeing-screen restriction, calm mode (D16 list
  // plus scoffPositive, restored hands-on: the June rule's "suppression"
  // covers it and every sibling gate, D15/D18, already includes it). Whatever coachAutonomy
  // mode is active in the caller, an open hold forces confirm-first
  // behaviour -- a more autonomous mode changes WHO confirms, never whether
  // the apply path's clamps run. This is the ONE place that answers "is a
  // hold open right now"; CoachOutputScreen reads this single emitted flag
  // rather than re-deriving the hold list, the same "emit one flag so a
  // display-only consumer never has to re-derive the reads it cannot see"
  // pattern as photoCorroborationBlocked (D18) below. Deterministic: derived
  // only from already-computed named booleans in this run, no I/O, no
  // randomness, no new engine input required.
  const autoApplyHoldActive = !!(
    deloadSuggested ||
    matrixDeload ||
    poorRecovery ||
    safetyHold ||
    ffmFloorHeld ||
    edPatternHeld ||
    rapidWeightLossFlag ||
    scoffPositive ||
    calmMode
  );

  // The break has finished: the review asks before anything changes. Going back is a return to a deficit, so it
  // is not offered while any hold on a deficit stands; with joint pain, an injury or illness, or poor recovery;
  // while weight is already falling faster than the goal rate; or beside an increase this review is offering.
  const fallingFast = [actualRatePct, decisionRatePct].some((r) => r != null && r < phase.goalRatePct - onTargetBand);
  const dietBreakDue = onDietBreak && nowMs >= dietBreak.endsAtMs
    && !(dietBreak.snoozedUntilMs != null && nowMs < dietBreak.snoozedUntilMs);
  const dietBreakReturn = dietBreakDue && dietBreak.canReturn !== false && calorieAdjustment == null
    && !edPatternHeld && !scoffPositive && !calmMode && !rapidWeightLossFlag && !ffmFloorHeld
    && !intakeAtFfmFloor && !intakeReadFailed && !weightReadOff && !safetyHold && !poorRecovery && !fallingFast
    && deficitHoldReason({ ageYears, heightCm, weightKg: ffmSafetyWeightKg, pregnancy }) === null
    ? { breakAt: dietBreak.breakAt, weeks: dietBreak.weeks, raiseKcal: dietBreak.raiseKcal } : null;

  if (onDietBreakSaid) {
    const [code, reason] = dietBreakUnread
      ? ['diet_break_unread', 'Calorie target stays the same this week. Your past reviews could not be read.']
      : !onDietBreak
        ? ['diet_break_return', 'Calorie target stays the same this week. Your diet break has only just been answered.']
        : dietBreakReturn
          ? ['diet_break', 'Calorie target stays the same until you answer about your diet break.']
          : dietBreakDue
            ? ['diet_break', 'Calorie target stays the same. Your diet break has run, and going back to your plan is not offered this week.']
            : ['diet_break', 'Calorie target stays the same while your diet break settles.'];
    heldDecisions.push({ type: 'calories', code, reason });
  }

  // ── SUSTAINED OVER-PERFORMANCE ESCALATION (D15) ───────────────────────────
  // Founder ruling 2026-07-09 (D15 / plan-G section 3.2, "BOTH (a) and (b)"):
  // once the check-in's own trainingPerformance verdict has read 'exceeded'
  // for consecutiveExceededWeeks running (the new caller-supplied counter
  // above) AND this week's own autoregulation read is ALREADY a push, the
  // push may move exactly one extra step, never past autoregulationMatrix's
  // own existing +3 ceiling (line ~196 above) and never bypassing
  // computeVolumeApply's downstream [mev, mrv] clamp (coachApply.js:283-307)
  // — that clamp is untouched by this change. It moves nothing on a
  // hold/reduce week and never invents a push that was not already there.
  //
  // Gated off entirely (weaker signal always wins) while ANY safety hold is
  // open: a surfaced deload suggestion, the matrix's own deload read, poor
  // recovery, the joint-pain/illness/injury safety hold, the FFM-floor
  // calorie hold, an open or just-fired ED-pattern flag, the rapid
  // weight-loss safety correction, a positive wellbeing-screen restriction
  // flag, or calm mode. Deterministic: a new named input, same-input-same-
  // output, no I/O, no randomness.
  const EXCEEDED_ESCALATION_WEEKS = 3;
  const MATRIX_PUSH_CEILING = 3; // autoregulationMatrix's own existing ceiling
  const exceededEscalationEligible = (
    consecutiveExceededWeeks >= EXCEEDED_ESCALATION_WEEKS &&
    trainingSignal === 'push' &&
    // Stage 4 review remediation: a push manufactured by the peak-week
    // softening is not the raw-matrix evidence D15 was built on.
    !peakWeekContextApplied &&
    !deloadSuggested &&
    !matrixDeload &&
    !poorRecovery &&
    !safetyHold &&
    !ffmFloorHeld &&
    !edPatternHeld &&
    !rapidWeightLossFlag &&
    !scoffPositive &&
    !calmMode &&
    // C18 job B3: the athlete's own last volume increase either did nothing
    // or cost them, or is still being observed. Escalating a dose on top of
    // that is memoryless repetition, and this step is the discretionary one.
    !volumeMemory.blockEscalation &&
    // C18 job C: the coordination gate withheld the volume change itself, so
    // the discretionary step must not resurrect it one line later.
    !coordinationVolumeHeld
  );
  let exceededEscalationApplied = false;
  if (exceededEscalationEligible && volumeSignal < MATRIX_PUSH_CEILING) {
    volumeSignal = Math.min(volumeSignal + 1, MATRIX_PUSH_CEILING);
    trainingNote = getTrainingNote(trainingGoal, volumeSignal, trainingSignal, matrixDeload);
    exceededEscalationApplied = true;
  }

  // CC31 (section 19): the conditional answer's consumer - see
  // appendWeeklyAnswerSuggestion for the law (suggestions only, after
  // every volume decision has settled).
  trainingNote = appendWeeklyAnswerSuggestion(
    trainingNote, coachContext?.training?.physicalConstraint,
  );

  // ── WHAT'S WORKING ────────────────────────────────────────────────────────
  const whatWorking = [];

  // Identity register (T9 follow-up, founder GO): name the behaviour as who
  // the user is becoming, not a bare count. Copy only; thresholds unchanged and
  // the honesty test holds (true whenever the sessions were genuinely trained).
  if (sessionAdherence >= 1.0) {
    whatWorking.push(`You did all ${sessionsPlanned} workouts this week. That is showing up.`);
  } else if (sessionAdherence >= 0.75) {
    whatWorking.push(`You did ${sessionsCompleted} of your ${sessionsPlanned} workouts this week. That is showing up.`);
  }

  if (prsThisWeek > 0) {
    whatWorking.push(`You set ${prsThisWeek} new PR${prsThisWeek > 1 ? 's' : ''} this week.`);
  }

  // Prefer the registered/entered average; fall back to the legacy subjective
  // chip for old check-ins that only carry stepsAdherence.
  if (stepsEnabled && stepsAvg != null && currentStepsTarget > 0) {
    if (stepsAvg >= currentStepsTarget) {
      whatWorking.push(`You hit your step target, averaging ${stepsAvg.toLocaleString('en-GB')} a day.`);
    } else if (stepsAvg >= currentStepsTarget * 0.9) {
      whatWorking.push(`You came close to your step target, averaging ${stepsAvg.toLocaleString('en-GB')} a day.`);
    }
  } else if (stepsEnabled && stepsAdherence === 'hit') {
    whatWorking.push('You hit your step target.');
  } else if (stepsEnabled && stepsAdherence === 'mostly') {
    whatWorking.push('You came close to your step target.');
  }

  if (calsAdherence === 'hit') {
    whatWorking.push('You hit your calorie target.');
  }

  // CAMPAIGN 18 JOB 6. SCOPE IS PART OF THE CLAIM. This reading is SYSTEMIC -
  // it comes from the check-in's energy/soreness/stress answers about the
  // whole athlete. A muscle-scoped recovery cost is a different question with
  // a different answer, and interBlock legitimately reduces one muscle's
  // start sets on it. Unqualified, "your recovery was in range" sitting beside
  // "chest holds because the recovery cost ran high" reads as the app
  // contradicting itself. Naming the scope makes both sentences true at once,
  // which is the founder's own resolution: "that is not a contradiction if
  // the UI says so accurately."
  if (excellentRec) {
    whatWorking.push('Your energy and overall recovery were strong.');
  } else if (!poorRecovery && energyScore != null) {
    whatWorking.push('Your recovery overall was in range.');
  }

  if (onTarget && inBand && coachingRateLabel != null && !weightReadOff) {
    // Quotes the coaching rate, not the scale delta: the verdict and the
    // number beside it now come from the same evidence.
    whatWorking.push(`Your weight trend is on target (${coachingRateLabel}).`);
  }

  // Fallback, only when literally nothing to say
  if (whatWorking.length === 0) {
    whatWorking.push('You logged your check-in.');
  }

  // ── "WHY THIS WEEK" ───────────────────────────────────────────────────────
  const whyKeys = [];

  // FFM-floor hold supersedes other why-keys when it fires. The user
  // needs to see the safety reason above any other framing. Rapid-
  // loss compression takes precedence over the generic
  // off_target_cal_up so the user sees the safety framing rather than
  // the standard adjustment story.
  if (ffmFloorHeld)                             whyKeys.push('ffm_floor_hold');
  else if (rapidLossCorrectionApplied)          whyKeys.push('rapid_loss_corrected');
  else if (deloadSuggested)                     whyKeys.push('deload_suggested');
  else if (dietBreakSuggested)                  whyKeys.push('diet_break_suggested');
  // Engine review 2026-12-24 (3.19): the recovery line says the calorie target
  // stays the same, so it only speaks in a week where it does.
  else if (poorRecovery && !calorieAdjustment?.change) whyKeys.push('recovery_lagging');
  // D15: the sustained-escalation receipt takes precedence over the plain
  // push_volume line (it is a more specific instance of the same push,
  // only ever set when exceededEscalationApplied is true, which itself
  // requires trainingSignal === 'push' with every safety hold clear).
  else if (recoveryWeekHeld && !calorieAdjustment?.change) whyKeys.push(recoveryWeek === 'now' ? 'recovery_week_now' : 'recovery_week_ahead');
  else if (exceededEscalationApplied)           whyKeys.push('exceeded_escalation');
  else if (volumeSignal >= 1 && excellentRec)   whyKeys.push('push_volume');
  else if (weightReadOff && calorieAdjustment)  whyKeys.push('training_and_recovery');
  else if (calorieAdjustment?.change > 0)       whyKeys.push('off_target_cal_up');
  else if (calorieAdjustment?.change < 0)       whyKeys.push('off_target_cal_down');
  else if (stepsAdjustment?.target > currentStepsTarget) whyKeys.push('steps_bump');
  else if (weightReadOff)                       whyKeys.push('training_and_recovery');
  else if (onTarget === true)                   whyKeys.push('on_target_holding');
  else if (onTarget === false)                  whyKeys.push('holding_off_target');
  else                                          whyKeys.push('holding_no_trend');

  if (!enoughWeightData) whyKeys.push('low_data_weight');

  // Best coach P7: the recovery week names the signs it was suggested from. Never
  // the cut's length, which is about weight loss and is saved with the review.
  const whyThisWeek = whyKeys[0] === 'deload_suggested'
    ? recoveryWeekWhy({
      poorRecoveryWeeks: consecutivePoorRecoveryWeeks,
      slowRecovery: matrixDeload,
      shortSleep: sleepHours != null && sleepHours < 6 && poorEnergy,
    })
    : cutSettling && whyKeys[0] === 'on_target_holding'
      ? 'The first weeks of a cut lose water as well as fat, so your coach is not judging the rate yet. Same again this week.'
      : ffmFloorHeld && ffmFloorContext?.heldBy === 'target'
        ? LEAN_MASS_TARGET_WHY
        : pickWhy(whyKeys, weekSeed);

  // ── PRIMARY (U-B-1 §2) ────────────────────────────────────────────────────
  // Surface the engine's EXISTING single-winner priority (whyKeys[0], the
  // deterministic ladder above) as a structured field so the CoachOutput hero
  // reflects the engine's own top decision rather than a screen heuristic.
  // Additive + deterministic: it reads the already-computed ladder and changes
  // nothing about which adjustments fire, any threshold, or the confirm-then-
  // apply contract. ED-safety reasons (ffm_floor_hold, rapid_loss_corrected)
  // and the holding state map to domain:null — they are shown by the always-
  // visible safety/lead zone and must NEVER become a collapsible/applyable hero.
  const PRIMARY_DOMAIN_BY_WHY = {
    deload_suggested: 'deload',
    diet_break_suggested: 'dietBreak',
    recovery_lagging: 'training',
    push_volume: 'training',
    recovery_week_ahead: 'training',
    recovery_week_now: 'training',
    exceeded_escalation: 'training',
    off_target_cal_up: 'calories',
    off_target_cal_down: 'calories',
    steps_bump: 'steps',
  };
  const primaryReasonKey = whyKeys[0] ?? null;
  const primary = {
    domain: PRIMARY_DOMAIN_BY_WHY[primaryReasonKey] ?? null,
    reasonKey: primaryReasonKey,
  };

  // ── DIFFERENTIAL PAYWALL (Move #4) ────────────────────────────────────────
  // Pure detector. Returns { shown:false } for paid users, when the
  // adherence 2-of-3 gate fails, or when no context signal matches.
  //
  // FULLY-FREE PRODUCT (founder decision 2026-09-03, src/lib/proGate.js).
  // The trigger's whole purpose was to WITHHOLD: on a match it emitted
  // `with_food_data_message` - a line telling a free user what their food
  // log COULD have shown - plus a `paywall_cta`. Nothing is withheld any
  // more; the nutrition insight this pointed at is simply available. So the
  // engine never produces the trigger while the override is on. This is the
  // smallest possible change: FULL_ACCESS_FOR_ALL is a module constant, so
  // the run stays pure and deterministic (identical inputs, identical
  // outputs), `detectDifferentialTrigger` is untouched and still unit-tested
  // directly, and every other field of the coach output is byte-identical.
  const differential_output = FULL_ACCESS_FOR_ALL ? { shown: false } : detectDifferentialTrigger({
    userTier,
    hasUsedTrial,
    calsAdherence,
    recentWeeklyHistory,
    energyScore,
    sorenessScore,
    deloadSuggested,
    blockEnded,
    weeksLiftStalled,
    missingTdeeSignal,
  });

  // ── ASSEMBLE OUTPUT ───────────────────────────────────────────────────────
  // U4 (additive, no maths changed): a reassuring note when a female user who
  // flagged their period this week shows a small water-plausible rise. Never
  // fires on a loss, never alters a target/floor/threshold — annotation only.
  // C10D: the menstrual flag can also arrive from parseNoteFlags reading
  // the user's free-text note, and that path bypassed the opt-in entirely -
  // so a user who never enabled cycle awareness could still be shown a
  // cycle-specific reading of her own words. The opt-in governs the
  // INTERPRETATION regardless of which surface supplied the information.
  // Same predicate the check-in question uses, not a second notion of
  // permission. The note itself is untouched and the preference is never
  // written to from here.
  const cycleInterpretationAllowed = shouldShowCycleQuestion(sex, cycleTrackingEnabled);
  const cyclePhaseNote = weightReadOff ? null : cycleTrendAnnotation({
    sex,
    menstrual: cycleInterpretationAllowed ? noteFlags?.menstrual : false,
    trendPctPerWeek: weightTrendPctPerWeek,
  });

  // ── PHOTO CORROBORATION (D99, founder ruling 2026-08-17; supersedes D18's
  // render-time-only split — the corroborated confidence is now THE emitted,
  // persisted confidence) ─────────────────────────────────────────────────
  // A strong, already-agreeing progress-photo trend (basis eligible === true
  // means a scored, in-window scan with 3+ comparable points at Moderate+
  // confidence; direction 'supports' means the scan agrees with the trend
  // this run itself emitted) may raise the EMITTED data-confidence by
  // EXACTLY ONE bounded step, clamped at 'high', never lowering, never
  // originating, never moving 'data_hold' (the data_hold early return above
  // never reaches this block). Privacy-law amendment (D99-3): "Raw photos
  // and scan-derived measurements remain on-device. A locally derived,
  // non-reversible corroboration signal may contribute only to the bounded
  // confidence of an authoritative coaching result; underlying visual
  // evidence is never uploaded or synced."
  //
  // It moves ONLY the emitted `confidence` field. The pre-corroboration
  // `confidence.level` is what fed offTargetWeeksRequired and therefore every
  // calorie/macro/training/floor decision earlier in this run, so adjustments,
  // heldDecisions and all floors stay byte-identical whether or not a scan
  // corroborates — the narrowed bounded-delta safety-floor isolation guard
  // (D18) pins exactly that.
  // Deterministic: a pure function of named inputs, no I/O, no randomness.
  //
  // Suppressed entirely (photoCorroborationBlocked) under calm mode, an open or
  // just-fired ED-pattern flag, the FFM-floor hold, the rapid-loss safety
  // correction, the joint-pain/illness/injury safety hold, or a positive
  // wellbeing-screen restriction flag — wired into the existing hold reads in
  // this run, not a new mechanism. The flag is emitted so a display-only
  // consumer can gate the same rule faithfully (it carries the scoffPositive/
  // calm reads it cannot otherwise see) without persisting or syncing any
  // photo-derived value (photos and their derived data never leave the device).
  const photoCorroborationBlocked = !!(
    edPatternHeld ||
    ffmFloorHeld ||
    rapidWeightLossFlag ||
    safetyHold ||
    scoffPositive ||
    calmMode
  );
  // Campaign 23 R2 (D99): direction resolved against THIS run's own trend
  // via the one shared classification — 'supports' means the scan agrees
  // with the trend this decision was actually made from, exactly the
  // semantics the D18 render path had when it classified against
  // result.trend. The emitted `confidence` below is what persists/syncs:
  // the ordinary coach output, no photo-derived input or source flag
  // (D99-2). The pre-corroboration confidence.level fed every
  // calorie/macro/training/floor decision earlier in this run, so all of
  // those stay byte-identical whether or not a scan corroborates.
  const photoCorroboration = photoCorroborationBasis?.eligible === true
    ? {
      eligible: true,
      direction: deriveCorroborationDirectionAgainstTrend({
        scanDirection: photoCorroborationBasis.scanDirection,
        weightTrend: { delta: weightDelta },
        goalPhase,
      }),
    }
    : { eligible: false, direction: null };
  const emittedConfidenceLevel = corroborateConfidenceLevel(
    confidence.level,
    photoCorroboration,
    { suppressed: photoCorroborationBlocked },
  );

  return {
    ...(weightReadOff ? { weightReadOff: true } : {}),
    hasEnoughData: true,
    dataNote: null,
    // CAMPAIGN 18. The very context this run decided from, handed out so the
    // receipt and the weekly story are written from the same object rather
    // than from a second reading of the same week. Rule Zero: a value
    // computed and discarded is not delivered, so this is consumed by
    // coachStory.buildWeeklyStory on CoachOutputScreen.
    context: coachContext,
    limiters: coachLimiters,
    // CC31 (PD-4 wiring): the anti-causal register, recorded on the real
    // output path so every stored weekly run carries what this layer may
    // and may never claim. The invariant suite holds the run's actual
    // copy to the neverClaim entries.
    claims: conflictOutcome(coachContext),
    // Campaign 18 job A3: a change that worked is a reason to LEAVE THINGS
    // ALONE, and the athlete is told so in those words. Never a reason to
    // change anything.
    // Campaign 18 job B: the signature this week's advice was given in, so a
    // decline records the circumstances rather than just the fact.
    evidenceSignature: currentSignature,
    // And, when a previously declined recommendation has come back, WHY.
    returningAfterDecline: (calorieAdjustment && !declineHeld)
      ? (() => {
        const prior = (priorDeclines ?? []).find((d) => d.domain === 'nutrition'
          && d.kind === 'calorie_target'
          && d.direction === Math.sign(calorieAdjustment.change));
        if (!prior) return null;
        const moved = materialEvidenceChange(prior.signature, currentSignature);
        return moved.changed ? returningCopy(prior, moved.because) : null;
      })()
      : null,
    holdReinforcement: holdReinforcement({
      records: priorInterventions, after: coachContext, nowMs,
      onTarget: onTarget === true, goalPhase,
    }),
    doseEscalated,
    // Campaign 23 R2 (D99): the one emitted confidence — already carries
    // the bounded one-step scan corroboration where it applied, so the
    // recorded, synced and displayed values are the same value. No
    // photo-derived input or source flag is emitted or persisted (the D18
    // photoCorroborationApplied/Blocked flags are retired with the
    // render-time overlay they existed to gate).
    confidence: emittedConfidenceLevel,
    weekLabel,
    trend: {
      ewma7: ewma7Today,
      delta: weightReadOff ? null : weightDelta,
      // Engine review 2026-12-24 (3.5): null when no rate could be read, so an
      // unknown week never counts as an off-target one (offTargetChain.js).
      onTarget: onTarget ?? null,
      offTargetDirection: offTargetSide,
      // D226 review fix: truly inside the phase's band (trendInBand.js);
      // onTarget above is the decision read.
      inBand: inBand === true,
      deltaLabel,
      rateLabel,
      // C10F: the rate the DECISION used, exposed so the surface that
      // shows the verdict can show the evidence behind it. `delta` and
      // `rateLabel` above stay the scale reading, unchanged, for the
      // surfaces that legitimately want it.
      coachingRatePct,
      coachingRateLabel,
      // Best coach 2.6: the rate the plan aims for, so a line can put the two side by side.
      goalRatePct: phase.goalRatePct,
      // Best coach 2.1: the three-week average the calorie decision read, when there were three weeks to read.
      ...(trailing ? { trailingRatePct: trailing.averagePct } : {}),
    },
    // Best coach 2.6: what a hold is waiting on, as numbers. The words are written at
    // render (coachOutput/coachLines.js), where the safety state decides what may be shown.
    reviewReasons: {
      // Only the final winning rule may attribute the decision to stress.
      stress: !!stressNote && trainingNote.startsWith(stressNote),
      recovery: whyKeys[0] === 'deload_suggested' ? {
        poorWeeks: consecutivePoorRecoveryWeeks, slowRecovery: matrixDeload,
        shortSleep: sleepHours != null && sleepHours < 6 && poorEnergy,
      } : null,
      calorieHold: ffmFloorHeld ? (ffmFloorContext?.heldBy === 'target' ? 'target' : 'intake') : null,
    },
    holdFacts: {
      offTargetWeeksRequired,
      lastCalAdjustmentWeeksAgo: Number.isFinite(lastCalAdjustmentWeeksAgo) ? lastCalAdjustmentWeeksAgo : null,
      weeksInPhase,
      calorieTargetKcal: currentCalTarget,
      phaseIsCut: phase.isCut,
      phaseIsBulk: phase.isBulk,
      weeksInDeficit: phase.isCut && !onDietBreak
        ? (deficitSince ? shouldSuggestDietBreak(deficitSince, new Date(nowMs)).weeksInDeficit : weeksInPhase) : null,
    },
    // The run length this decision used (restarted when the direction flipped).
    consecutiveOffTargetWeeks,
    // U4: cycle-phase water-rise reassurance (or null). Additive; see cyclePhase.js.
    cyclePhaseNote,
    whatWorking,
    adjustments: {
      training: { signal: trainingSignal, note: trainingNote },
      calories: calorieAdjustment,
      steps: stepsAdjustment,
    },
    // U-B-1 §2: the engine's top decision, derived from whyKeys[0] above.
    primary,
    whyThisWeek,
    deloadSuggested,
    deloadNote,
    dietBreakSuggested,
    dietBreakNote,
    dietBreakWeeksInDeficit,
    // Present only when a finished break is waiting for its answer (nothing added otherwise).
    ...(dietBreakReturn ? { dietBreakReturn } : {}),
    // C6 P-2 (D97-20): false when a phase-continuity gap means "in a
    // deficit for N weeks" cannot be claimed; the card then states the
    // cut's set-age instead. True for every continuously coached user
    // and every legacy caller.
    dietBreakContinuityEvidenced: !phaseClaimGap,
    heldDecisions,
    rapidWeightLossFlag,
    rapidLossCorrectionApplied,
    ffmFloorHeld,
    ffmFloorContext,
    // The line a reduction was checked against, so Apply checks the same figure. Present only beside a reduction.
    ...(leanMassLineKcal != null && calorieAdjustment?.change < 0 ? { leanMassLineKcal } : {}),
    edPatternFired: !!edPatternResult?.fired,
    edPatternSignals: edPatternResult?.signals ?? null,
    edPatternClearedThisWeek,
    goalLockAdvanced: !!goalLockAdvanced,
    adherenceNote: null,
    prsThisWeek,
    sessionsCompleted,
    sessionsPlanned,
    volumeSignal,
    loadSignal,
    recoveryFlag,
    // Present only for a decision beside the recovery week, so every reader describes the same week.
    ...(recoveryWeek ? { recoveryWeek, recoveryWeekHeld, recoveryWeekDue: recoveryWeek === 'next' && deloadTriggers >= 2 } : {}),
    // C18 adversarial closure job B1: the reason code for a volume increase
    // withheld by the athlete's own outcome history, null when nothing was
    // withheld. Provenance, not copy - the held-decision row above renders it.
    volumeMemoryHeld,
    // And whether the discretionary D15 step was refused for the same reason,
    // so the explanation layer never claims an escalation that did not happen.
    volumeEscalationBlocked: !!volumeMemory.blockEscalation,
    // C18 job C: what the shared coordination gate actually withheld this run,
    // so the story layer reports the precedence that HAPPENED rather than the
    // precedence it would have chosen on its own.
    coordination: {
      calorieHeld: coordinationCalorieHeld,
      volumeHeld: coordinationVolumeHeld,
      bothIndependentlyJustified: coordination.both,
    },
    // D15: true only on the week the bounded one-step escalation actually
    // moved volumeSignal. Drives the exceeded_escalation copy (whyKeys
    // above) and lets the caller persist it into the saved output (so next
    // run's consecutiveExceededWeeks derivation and telemetry both have it).
    exceededEscalationApplied,
    // Stage 4: true only when the peak-week fatigue context actually
    // softened this week's recovery read for the push/hold branch (the
    // Stage 8 explanation layer names it; deload paths never set it).
    peakWeekContextApplied,
    // PIPE-002 / PIPE-003: surface the safety context so the caller and
    // telemetry can see why progression was held this week.
    jointPainFlagged,
    safetyHold,
    noteFlags,
    goalPhase,
    // D16: single emitted "any hold is open" flag for autonomy-mode
    // auto-apply gating (see the AUTONOMY-MODE HOLD GATE block above).
    autoApplyHoldActive,
    differential_output,
    // COMP-026 (B): the full modifier result for telemetry
    // (step_tdee_modifier_evaluated) and the COMP-004 trend line. stepTrendApplied
    // is true only when an applied calorie change THIS run was actually
    // gain-resized AND survived every senior safety clamp (FFM floor / ED
    // lockout can null the change after the resize, in which case it is false).
    stepModifier,
    stepTrendApplied: stepTrendApplied && calorieAdjustment != null,
    // Observation is emitted independently of whether a senior safety rule or
    // manual target blocks intervention. The caller may persist it only after
    // the Campaign 19 actual-intake/fresh-weight judgeability gate.
    effectiveMaintenance: {
      authority: maintenanceAuthority,
      adaptiveObservation: maintenanceObservation,
      learningStatus: maintenanceObservation.confidence === 'high' ? 'candidate' : 'held',
    },
  };
}

// ─── Helper output builders ───────────────────────────────────────────────────

// CC31 (section 19) + founder order 2026-08-21: the weekly conditional
// answer's copy-only consumer, applied to EVERY note-bearing return so
// the suggestion reaches users on data-hold, baseline and adherence
// weeks too (it previously lived only on the full-data path, where a
// user without regular weigh-ins would never see it). Both directions
// of hold-vs-suggest-review: "in the way" points at adjusting the
// restriction, "mostly didn't come up" points at closing it. Copy only:
// no number changes, no constraint writes; "fine" acknowledges in copy
// (D112 R4, audit T2-17) and still changes nothing else; no answer
// changes nothing at all.
function appendWeeklyAnswerSuggestion(note, pcFact) {
  if (!note || !pcFact?.active) return note;
  // D112 R4 (audit T2-18): the user's answer is named against the rules'
  // OWN subject ("working around standing work"), never by attributing a
  // derived muscle list to them as their words. With no honest subject,
  // the muscle scope appears only as OUR reading, clearly separated from
  // what they said.
  const subject = typeof pcFact.subject === 'string' && pcFact.subject ? pcFact.subject : null;
  const scope = constraintScopePhrase(pcFact);
  if (pcFact.weeklyAnswer === 'in_the_way') {
    if (subject) return `${note} You said working around ${subject} got in the way more than expected. If that carries on, you can adjust things under Injuries and limitations.`;
    return scope
      ? `${note} You said working around your temporary change got in the way more than expected; that mainly touches your ${scope} work. If that carries on, you can adjust things under Injuries and limitations.`
      : `${note} You said working around your temporary change got in the way more than expected. If that carries on, you can adjust it under Injuries and limitations.`;
  }
  if (pcFact.weeklyAnswer === 'not_relevant') {
    if (subject) return `${note} You said working around ${subject} mostly did not get in the way. If you are done working around it, you can end that under Injuries and limitations.`;
    return scope
      ? `${note} You said working around your temporary change mostly did not get in the way; that mainly touches your ${scope} work. If you are done working around it, you can end that under Injuries and limitations.`
      : `${note} You said your temporary change mostly did not come up. If you are done with it, you can end it under Injuries and limitations.`;
  }
  // D112 R4 (audit T2-17): 'fine' is an answer too. It changes no
  // number, and saying so is the point - the one question the app asked
  // now visibly landed.
  if (pcFact.weeklyAnswer === 'fine') {
    return subject
      ? `${note} You said this week went fine around ${subject}, so everything carries on as planned.`
      : `${note} You said this week went fine around your temporary change, so everything carries on as planned.`;
  }
  return note;
}

// Natural coach-language order (2026-08-21): when the constraint fact
// covers one or two muscles, the coach names them ("your chest and
// shoulders") the way a person who remembers would; three or more, or
// none recorded, keeps the generic wording. Copy only - the fact and
// every decision made from it are untouched.
function constraintScopePhrase(pcFact) {
  const muscles = Array.isArray(pcFact?.affectedMuscles) ? pcFact.affectedMuscles : [];
  if (!muscles.length || muscles.length > 2) return null;
  return muscles.map((m) => String(muscleDisplayName(m)).toLowerCase()).join(' and ');
}

function _buildBaselineOutput({ weightReadOff = false, weekLabel, deltaLabel, rateLabel, ewma7Today, weightDelta, prsThisWeek, sessionsCompleted, sessionsPlanned, dataNote, weekSeed, onTarget, inBand = null, offTargetSide = null, consecutiveOffTargetWeeks = 0, context = null }) {
  return {
    ...(weightReadOff ? { weightReadOff: true } : {}),
    hasEnoughData: false,
    dataNote,
    // Campaign 18: every return shape carries the context (see the pre-filter
    // builder above for why this path in particular must).
    context,
    limiters: context ? classifyLimiters(context) : null,
    weekLabel,
    trend: { ewma7: ewma7Today, delta: weightDelta, onTarget: onTarget ?? null, offTargetDirection: offTargetSide, ...(inBand == null ? {} : { inBand: inBand === true }), deltaLabel, rateLabel },
    consecutiveOffTargetWeeks,
    whatWorking: ['Logging consistently. The data is building.'],
    adjustments: {
      training: { signal: 'hold', note: appendWeeklyAnswerSuggestion('Continue your plan as written.', context?.training?.physicalConstraint) },
      calories: null,
      steps: null,
    },
    whyThisWeek: pickWhy(['building_baseline'], weekSeed),
    peakWeekContextApplied: false,
    deloadSuggested: false,
    deloadNote: null,
    dietBreakSuggested: false,
    dietBreakNote: null,
    heldDecisions: [],
    rapidWeightLossFlag: false,
    ffmFloorHeld: false,
    ffmFloorContext: null,
    adherenceNote: null,
    prsThisWeek,
    sessionsCompleted,
    sessionsPlanned,
    volumeSignal: 0,
    loadSignal: 'progress',
    recoveryFlag: 'normal',
    goalPhase: 'maint',
    exceededEscalationApplied: false,
    // D16: no adjustments exist on this path (all null above), so there is
    // nothing an autonomous mode could auto-apply either way.
    autoApplyHoldActive: false,
  };
}

function _buildAdherenceOutput({ weightReadOff = false, weekLabel, deltaLabel, rateLabel, ewma7Today, weightDelta, prsThisWeek, sessionsCompleted, sessionsPlanned, weekSeed, onTarget, inBand = null, offTargetSide = null, consecutiveOffTargetWeeks = 0, context = null }) {
  const limiters = context ? classifyLimiters(context) : null;
  // D112 R7 (audit T2-15): when the shortfall itself reads CONSTRAINED -
  // the restriction demonstrably shaped this week's sessions - the
  // stabilise copy must not demand the full plan back. The gate still
  // holds every change (that part is right either way); only the framing
  // follows the truth. Genuine no-show weeks keep the Andy Morgan words.
  const constrained = limiters?.training?.limiter === LIMITER.CONSTRAINED;
  const pcFact = context?.training?.physicalConstraint ?? null;
  const subject = typeof pcFact?.subject === 'string' && pcFact.subject ? pcFact.subject : null;
  const trainingNote = constrained
    ? (subject
      ? `Training worked around ${subject} this week, so the workouts that did not happen are not held against you. Your plan stays as it is, ready when you are.`
      : 'Training worked around your temporary change this week, so the workouts that did not happen are not held against you. Your plan stays as it is, ready when you are.')
    : 'Your plan is exactly where you left it. Pick it up at your next workout and your coach reads the week from there.';
  const adherenceNote = constrained
    ? `${sessionsCompleted} of ${sessionsPlanned} workouts completed, with your temporary change shaping the week. Nothing here counts against you, and no change to your plan is made from it.`
    : `${sessionsCompleted} of ${sessionsPlanned} planned workouts done. Nothing in your plan changes until there is a fuller week to go on.`;
  return {
    ...(weightReadOff ? { weightReadOff: true } : {}),
    hasEnoughData: true,
    dataNote: null,
    context,
    limiters,
    weekLabel,
    trend: { ewma7: ewma7Today, delta: weightDelta, onTarget: onTarget ?? null, offTargetDirection: offTargetSide, ...(inBand == null ? {} : { inBand: inBand === true }), deltaLabel, rateLabel },
    consecutiveOffTargetWeeks,
    whatWorking: [sessionsCompleted > 0 ? `You did ${sessionsCompleted} of your ${sessionsPlanned} planned workouts.` : 'You did your check-in in a week with no training.'],
    adjustments: {
      training: { signal: 'hold', note: appendWeeklyAnswerSuggestion(trainingNote, pcFact) },
      calories: null,
      steps: null,
    },
    // Best coach P9: the count, never a judgement.
    whyThisWeek: sessionsPlanned > 0
      ? `You did ${sessionsCompleted === 0 ? 'none' : sessionsCompleted} of your ${sessionsPlanned} planned workouts this week. That is not enough to judge the plan on, so nothing changes.`
      : pickWhy(['stabilise_sessions'], weekSeed),
    // U-B-1 §2: this path has no applyable adjustment to hero — the lead/holding
    // state shows instead (domain null), reasonKey mirrors whyThisWeek.
    primary: { domain: null, reasonKey: 'stabilise_sessions' },
    peakWeekContextApplied: false,
    deloadSuggested: false,
    deloadNote: null,
    dietBreakSuggested: false,
    dietBreakNote: null,
    adherenceNote,
    prsThisWeek,
    sessionsCompleted,
    sessionsPlanned,
    volumeSignal: 0,
    loadSignal: 'hold',
    recoveryFlag: 'normal',
    goalPhase: 'maint',
    exceededEscalationApplied: false,
    // D16: no adjustments exist on this path (all null above), so there is
    // nothing an autonomous mode could auto-apply either way.
    autoApplyHoldActive: false,
  };
}
