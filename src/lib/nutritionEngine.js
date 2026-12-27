/**
 * nutritionEngine.js
 * Pure-function nutrition target calculator for the Volyume app.
 * No side effects, no DB calls, just math. One import: the DST-safe local
 * calendar helper from dayKey.js, which is itself import-free (the same
 * no-cycle exception algorithms.js documents), so day semantics stay
 * single-sourced instead of duplicated here.
 * Adaptive TDEE: computeEWMA, computeWeeklyWeightChange, computeAdaptiveTDEEAdjustment
 */

import { civilDayDifference, localDayKey } from './dayKey';
import { easeCutProtein } from './bestCoach/cutProtein';
import { leanMassHoldWords } from './leanMassWords';

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

// Mifflin-St Jeor / Katch-McArdle activity multipliers tuned downward from the
// generic 1.725 / 1.9 values for gym-only populations. The downward tuning is
// based on coaching observation that standard multipliers overestimate gym-only
// TDEE by 200-400 kcal/day. Theoretical basis in the constrained-TDEE literature
// (Pontzer et al. 2016, Current Biology 26:410-417) is contested by Davy et al.
// 2025 (PNAS, 10.1073/pnas.2519626122). Users should compare their 4-week weight
// trend against targets and adjust if needed.
const ACTIVITY_MULTIPLIERS = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.65,       // 5 gym sessions/week, was 1.725, reduced for gym-only population
  very_active: 1.725, // 6+ gym sessions/week, was 1.9, reduced for gym-only population
};

const PHASE_ADJUSTMENTS = {
  lean_gain: 0.10,
  build: 0.14,
  maintain: 0.0,
  recomp: -0.05,
  mild_cut: -0.13,
  aggressive_cut: -0.22,
};

// Founder naming law 2026-08-18: ONE vocabulary for the bulk family
// everywhere - the slow phase is "lean gain", the faster phase is "bulk" -
// matching coachingGoals' TRAINING_PHASES labels word for word, so the
// phase a user picks in onboarding is the phase every later surface names.
// ("Build muscle (slow)"/"(fast)" was this table's own private dialect.)
const PHASE_LABELS = {
  lean_gain: 'Build muscle (lean gain)',
  build: 'Build muscle (bulk)',
  maintain: 'Maintain weight',
  recomp: 'Hold muscle, lose fat',
  mild_cut: 'Lose weight (steady)',
  aggressive_cut: 'Lose weight (fast)',
};

/**
 * The person-facing name of a nutrition goal key ("aggressive_cut" gives
 * "Lose weight (fast)"), or null for a key this table does not know. Today's
 * nutrition-phase line prints this and never the raw key (F-086). Read-only:
 * the table above is unchanged and no target is derived here.
 * @param {string|null|undefined} key
 * @returns {string|null}
 */
export function nutritionPhaseLabel(key) {
  return (typeof key === 'string' && Object.prototype.hasOwnProperty.call(PHASE_LABELS, key)) ? PHASE_LABELS[key] : null;
}

// Three protein approaches, user selects which fits their preference.
//
// standard , mainstream sports nutrition guidelines. Adequate for muscle
//             growth and easy to sustain day-to-day.
// optimised, midpoint of current hypertrophy research (gains plateau ~1.62 g/kg BW;
//             2.0–2.3 g/kg LBM gives a practical buffer above that). DEFAULT.
// advanced , higher-end competitive protocol. Rates rise aggressively in
//             deficits to maximise lean mass retention. Based on published
//             contest-prep research (2.3–3.1 g/kg LBM range).
//
// Rates are g per kg of LEAN BODY MASS (preferred when body fat is measured):
// `range` is shown to the user under a plain "g/kg" label, which a user reads
// as grams per kg of BODYWEIGHT. So range states the bodyweight-basis span
// actually delivered across the common goals (the no-BF% path most users are
// on). It also brackets the lean-mass path: an LBM rate x lean fraction lands
// in the same band, so the displayed range is honest for both. (Previously
// range showed the higher lean-mass-only numbers, which over-stated the target
// for the common bodyweight path, e.g. "2.5-3.0" shown but 2.2 delivered.)
//
// E3 P1 (elite coaching standards round two, 2026-12-20): in GAINING and
// MAINTENANCE the rates come down to the evidence range (Morton 2018: no added
// benefit above ~1.6 g/kg bodyweight, a buffer to 2.0-2.2; the lean-mass rates
// sit the same distance above). Only lean_gain, build and maintain moved;
// recomp, mild_cut and aggressive_cut are exactly as before. The protein floor
// follows the same split: `floor` is the gaining/maintenance floor, and
// `legacyFloor` is the old figure that cutting and recomp keep.
export const PROTEIN_APPROACHES = {
  standard: {
    label: 'Standard',
    range: '',
    description: 'A solid target for consistent gym training. Enough to support muscle growth and recovery without being excessive.',
    lbm: { lean_gain: 2.3, build: 2.3, maintain: 2.3, recomp: 2.6, mild_cut: 2.8, aggressive_cut: 3.0 },
    bw:  { lean_gain: 2.0, build: 2.0, maintain: 2.0, recomp: 2.2, mild_cut: 2.5, aggressive_cut: 2.7 },
    floor: 1.8,
    legacyFloor: 2.0,
  },
  optimised: {
    label: 'Optimised',
    range: '',
    description: 'The real target if you are serious about building muscle. Comfortably above the minimum, with headroom to spare.',
    lbm: { lean_gain: 2.5, build: 2.5, maintain: 2.4, recomp: 2.9, mild_cut: 3.1, aggressive_cut: 3.2 },
    bw:  { lean_gain: 2.2, build: 2.2, maintain: 2.1, recomp: 2.6, mild_cut: 2.8, aggressive_cut: 3.0 },
    floor: 2.0,
    legacyFloor: 2.2,
  },
  advanced: {
    label: 'Advanced',
    range: '',
    description: 'Upper-end protocol for competitive athletes and hard cuts. Pushes protein as high as practical to protect every gram of muscle.',
    lbm: { lean_gain: 2.7, build: 2.7, maintain: 2.5, recomp: 3.1, mild_cut: 3.2, aggressive_cut: 3.3 },
    bw:  { lean_gain: 2.4, build: 2.4, maintain: 2.2, recomp: 2.8, mild_cut: 3.0, aggressive_cut: 3.2 },
    floor: 2.2,
    legacyFloor: 2.5,
  },
  custom: {
    label: 'Custom',
    range: 'Your value',
    description: 'Override with a specific g/kg rate. Use if your coach or dietitian has given you a personalised target.',
    lbm: null,
    bw:  null,
    floor: 1.2,
  },
};

// E3 P1: the range string is COMPUTED from the bodyweight table, so the label
// shown beside each approach can never drift from the numbers delivered.
export function proteinRangeLabel(approachKey) {
  const bw = PROTEIN_APPROACHES[approachKey]?.bw;
  if (!bw) return PROTEIN_APPROACHES[approachKey]?.range ?? '';
  const v = Object.values(bw);
  return `${Math.min(...v).toFixed(1)}–${Math.max(...v).toFixed(1)} g/kg`;
}
for (const k of ['standard', 'optimised', 'advanced']) PROTEIN_APPROACHES[k].range = proteinRangeLabel(k);

// The protein floor (g/kg bodyweight) for a goal. A PROTEIN floor only: it
// bounds grams of protein inside calcProtein and is never read by the calorie
// floor, the FFM floor or any gate. Cutting and recomp keep the old figure.
const LOWERED_FLOOR_GOALS = new Set(['lean_gain', 'build', 'maintain']);
function proteinFloorFor(approach, goal) {
  return (approach.legacyFloor != null && !LOWERED_FLOOR_GOALS.has(goal)) ? approach.legacyFloor : approach.floor;
}

const KCAL_PER_G_PROTEIN = 4;
const KCAL_PER_G_CARB = 4;
const KCAL_PER_G_FAT = 9;
export const MAX_SAFE_LOSS_RATE = 0.008;   // 0.8 % BW/week
export const HARD_GATE_LOSS_RATE = 0.015;  // 1.5 % BW/week
export const KCAL_PER_KG_FAT = 7700;       // rough energy equivalent of 1 kg body fat

// MATADOR trial (2017, Int J Obesity): intermittent energy restriction with 2-week breaks
// every 8–12 weeks preserves metabolic rate better than continuous restriction.
// What we tell the user is "one to two weeks at maintenance calories" everywhere
// (the suggestion is protective, so it is never shortened below one week).
export const DIET_BREAK_THRESHOLD_WEEKS = 8;

// FFM (fat-free mass) energy floor. The IOC RED-S consensus
// (Mountjoy et al. 2014 BJSM 48:491-497; updated Mountjoy et al. 2023
// BJSM 57:1073-1097, DOI 10.1136/bjsports-2023-106994) labels sustained
// intake at or below 30 kcal per kg of fat-free mass per day as
// "problematic low energy availability". Precision Coaching uses this
// as a hard floor: when the 7-day rolling intake average falls at or
// below the user's FFM-derived floor, deficit suggestions are refused
// and a held-decision card surfaces.
export const FFM_FLOOR_KCAL_PER_KG = 30;

// When BF% is unknown or unreliable, FFM is estimated from population
// averages. Conservative defaults chosen so the floor errs on the
// higher (safer) side rather than the lower side that would let the
// engine keep cutting under-fuelled users. Sex-aware because typical
// body fat percentages differ meaningfully by sex.
const FFM_FALLBACK_FRACTION = {
  male:   0.78, // ~22% BF (conservative for typical male trainee)
  female: 0.72, // ~28% BF (conservative for typical female trainee)
};

// The ceiling getPlanNutritionContext puts on the protein it hands the plan when
// body weight is known but body fat % is not (the lean-mass calculation already
// bounds the known-BF% case). Morton et al. (2018) found no further muscle
// benefit above ~1.6 g/kg BW (upper CI ~2.2), which is why 2.2 is a safe
// ceiling for planning. It is NOT a limit on the targets shown to the user:
// cutting rates above it (to 3.2 g/kg) are deliberate, to protect lean mass.
export const PROTEIN_MAX_GKGBW = 2.2;

// Hard ceiling for a coach/user-entered custom protein rate. Generous enough
// for lean contest prep on a bodyweight basis, but catches mis-entries (a
// "10" meaning 10 g/kg BW). Above this there is no added benefit.
export const PROTEIN_CUSTOM_MAX_GKGBW = 3.5;

// Fat targets in g/kg BW by phase.
// Carbs fill whatever remains after protein + fat are satisfied.
// Surplus phases: fat is kept lean so carbs remain high for performance.
// Deficit phases: fat stays constant; carbs are reduced first.
const FAT_TARGETS_GKG = {
  lean_gain:       1.0,
  build:           0.9,
  maintain:        1.0,
  recomp:          0.85,
  mild_cut:        0.8,
  aggressive_cut:  0.75,
};

// ---------------------------------------------------------------------------
// Adaptive TDEE, EWMA weight trend and calorie correction
// ---------------------------------------------------------------------------

const EWMA_ALPHA = 0.28; // smoothing factor : MacroFactor uses ~0.3

// Compute exponentially-weighted moving average of daily weights.
// weightData: array of { weightKg, date } sorted oldest-first.
// Returns smoothed weight for each point, same length as input.
//
// Distinct from weeklyCoach.computeEWMA. This one uses an aggressive
// alpha (0.28, ~3.5-day memory) for diet-planning surfaces (BodyMetrics,
// CoachOutput nutrition trend). The slow variant in weeklyCoach uses
// alpha 0.1 (~10-day memory) for the weekly-coach trend signal. Output
// shapes differ deliberately ({ ...point, ewma } here vs
// { loggedAt, rawKg, ewmaKg } there) so callers can't accidentally use
// the wrong one and have the wrong field names compile.
export function computeEWMA(weightData, alpha = EWMA_ALPHA) {
  if (!Array.isArray(weightData)) return [];
  // Drop malformed rows (null entries, missing or non-numeric weightKg) so one
  // corrupt weigh-in can neither crash the smoother nor poison every later
  // point with NaN. DATA-001 (EN-6 parity): a non-positive weight is corrupt
  // too — require Number(weightKg) > 0 (matching weeklyCoach.computeEWMA), so a
  // single 0 kg / negative import artefact can't drag the trend into a fake
  // rapid-loss signal. Defensive filter only; no target/floor maths change.
  const clean = weightData.filter((p) => p && Number.isFinite(Number(p.weightKg)) && Number(p.weightKg) > 0);
  if (clean.length === 0) return [];
  // Campaign 21 temporal finding 3 (parity with weeklyCoach.computeEWMA):
  // one weight truth per local day - a duplicate same-day weigh-in must not
  // double-learn into the smoothed trend - and smoothing must run in
  // chronological order rather than input order, so row arrival order can
  // never change the trend. Latest-timestamped row of each local day wins
  // (canonicalWeightEvidence semantics). Rows without a usable loggedAt
  // keep their input position and collapse under one key so nothing is
  // silently dropped.
  const byDay = new Map();
  for (const point of clean) {
    const at = Number(point.loggedAt);
    const key = Number.isFinite(at) ? localDayKey(at) : `unkeyed_${byDay.size}`;
    const prev = byDay.get(key);
    if (!prev || (Number.isFinite(at) && at > Number(prev.loggedAt))) byDay.set(key, point);
  }
  const ordered = [...byDay.values()].sort((a, b) => (Number(a.loggedAt) || 0) - (Number(b.loggedAt) || 0));
  const result = [];
  let ewma = Number(ordered[0].weightKg);
  for (const point of ordered) {
    ewma = alpha * Number(point.weightKg) + (1 - alpha) * ewma;
    result.push({ ...point, ewma: parseFloat(ewma.toFixed(3)) });
  }
  return result;
}

// Generic EWMA over a plain numeric series, same smoothing factor as the
// weight trend. Used for the body fat trend chart (GAP row 25) so the
// line follows the trend rather than the daily noise. Non-numeric or
// empty input yields []. Each output is rounded to 2 dp.
export function ewmaValues(values, alpha = EWMA_ALPHA) {
  if (!Array.isArray(values)) return [];
  const nums = values.map((v) => Number(v)).filter((n) => Number.isFinite(n));
  if (nums.length === 0) return [];
  const out = [];
  let ewma = nums[0];
  for (const n of nums) {
    ewma = alpha * n + (1 - alpha) * ewma;
    out.push(parseFloat(ewma.toFixed(2)));
  }
  return out;
}

// Compute weekly weight change rate from EWMA-smoothed data.
// ewmaData: output of computeEWMA, sorted oldest-first.
// Returns kg/week (positive = gaining, negative = losing).
//
// Requires at least 8 points so the window between recent (index -1) and
// older (index -8) spans a full 7 days. With only 7 points the gap is 6
// days and the rate would read ~17% optimistic.
export function computeWeeklyWeightChange(ewmaData) {
  if (!ewmaData || ewmaData.length < 2) return null;
  const last = ewmaData[ewmaData.length - 1];
  const lastDay = last && last.date != null ? last.date : null;
  const lastOrdinal = civilDayDifference(lastDay, '1970-01-01');

  // Date-aware path: normalise to a true 7-day rate from timestamps, so a
  // user who logs several times a day (or skips days) gets a correct
  // kg/week rather than "index -8 == 7 days ago". Requires ~a week of span
  // so the rate isn't extrapolated from a day or two of noise.
  if (Number.isFinite(lastOrdinal)) {
    const MIN_SPAN_DAYS = 6;
    let older = null;
    let spanDays = NaN;
    for (let i = ewmaData.length - 2; i >= 0; i--) {
      const candidateSpan = civilDayDifference(lastDay, ewmaData[i].date);
      if (!Number.isFinite(candidateSpan)) continue;
      if (candidateSpan >= MIN_SPAN_DAYS) {
        older = ewmaData[i];
        spanDays = candidateSpan;
        break; // newest entry that is at least ~a week back
      }
    }
    if (!older) return null;
    if (spanDays <= 0) return null;
    const ratePerWeek = ((last.ewma - older.ewma) / spanDays) * 7;
    return parseFloat(ratePerWeek.toFixed(3));
  }

  // Back-compat fallback when entries carry no usable date: the original
  // index-based window (assumes ~daily logging).
  if (ewmaData.length < 8) return null;
  const olderByIndex = ewmaData[ewmaData.length - 8].ewma;
  return parseFloat((last.ewma - olderByIndex).toFixed(3));
}

const KCAL_PER_KG = 7700; // energy in 1 kg of body tissue (mixed lean + fat)

// Confidence week-count for the adaptive resize. Counts DISTINCT calendar
// days the EWMA series covers, not raw rows, so several weigh-ins on the
// same day can't inflate confidence: 28 rows spread across 10 days reads as
// 1 week, not 4. (COMP-026 prerequisite: the production caller now supplies a
// wide weight window, so a row-count week would over-credit a burst of
// same-day logs.) Falls back to the row count when entries carry no usable
// date, preserving byte-identical behaviour for date-less callers/tests.
function ewmaCoverageWeeks(ewmaData) {
  const days = new Set();
  for (const p of ewmaData) {
    const ms = p && p.date != null ? Date.parse(p.date) : NaN;
    if (Number.isFinite(ms)) days.add(new Date(ms).toISOString().slice(0, 10));
  }
  const distinctDays = days.size > 0 ? days.size : ewmaData.length;
  return Math.floor(distinctDays / 7);
}

// Compute TDEE adjustment from actual weight trend vs. expected.
// Requires at least 3 weeks (21 data points) before producing a reliable correction.
//
// params:
//   ewmaData       , output of computeEWMA, sorted oldest-first
//   prescribedKcal , the calorie target the app has been recommending
//   adherenceFactor, 0.0–1.0 (from check-in: 1.0 = fully on target, 0.7 = mostly)
//
// Returns:
//   { adjustmentKcal, adjustedTDEE, actualKgPerWeek, expectedKgPerWeek,
//     confidence, insight, weeks }
export function computeAdaptiveTDEEAdjustment({
  ewmaData,
  prescribedKcal,
  currentTDEEEstimate,
  adherenceFactor = 1.0,
  // FFM-floor safety context. When provided, Precision Coaching refuses
  // to suggest further deficit (clamps negative adjustments to zero) once
  // the 7-day rolling intake average sits at or below the user's
  // FFM-derived energy floor. Positive adjustments (increase calories)
  // are unaffected; the floor only blocks cuts.
  //
  // Locked in COACHING_VOICE_SYNTHESIS_LOCKED.md, MOVE_1_FOOD_FOUNDATION_AND_FFM.md.
  // Threshold from Mountjoy 2014/2023 IOC RED-S consensus (30 kcal/kg FFM/day).
  ffmFloorContext = null,
  // Move #3: upward-only override. Set by the caller when the rapid-
  // loss safety condition fires (weekly loss <= -1.5% AND energy low).
  // True clamps any negative adjustment to zero -- only upward
  // corrections survive. The gating-bypass semantics (no 2-week
  // cooldown, no consecutiveOffTargetWeeks gate) live in the caller
  // (runWeeklyCoach); this function just forces the upward-only shape
  // of the adjustment value so a misconfigured caller can't push a
  // cut while the override is on.
  rapidLossOverride = false,
  // B1 (founder-approved 2026-07-02, adherence-neutral mechanics): the user's
  // ACTUAL 7-day logged intake average, when a real food diary exists. When
  // finite and positive, it replaces the prescribedKcal x adherence-bucket
  // guess in the energy-balance model — the model reads what was eaten, not
  // what was promised. Absent/invalid keeps the bucket estimate, so
  // behaviour for non-logging users is byte-identical (replay-pinned).
  // Deterministic: a plain number in, no I/O, no learning.
  actualIntakeKcal = null,
  // COMP-026 (B): the adaptive-update gain that damps the raw energy-balance
  // signal. Default 0.5 reproduces the original 50% damping byte-identically
  // for every existing caller/test. The step-trend modifier may raise it to at
  // most 0.65 when a sustained step shift agrees with the weight-trend
  // discrepancy. Clamped to [0.5, 0.65] here as a hard invariant: a
  // misconfigured caller can never weaken the damping below 50% nor pierce the
  // 0.65 cap, and the FFM floor / rapid-loss / +/-5% clamps all stay senior.
  updateGain = 0.5,
}) {
  const MIN_POINTS = 14; // need at least 2 weeks

  if (!ewmaData || ewmaData.length < MIN_POINTS || !prescribedKcal || !currentTDEEEstimate) {
    return { adjustmentKcal: 0, confidence: 'insufficient_data', insight: null, floorHeld: false };
  }

  const weeks = ewmaCoverageWeeks(ewmaData);
  const actualKgPerWeek = computeWeeklyWeightChange(ewmaData);
  if (actualKgPerWeek === null) return { adjustmentKcal: 0, confidence: 'insufficient_data', insight: null };

  // B1: the logged truth beats the adherence-bucket guess. With a real food
  // diary the model uses the actual 7-day average; without one it keeps the
  // original prescribedKcal x adherenceFactor estimate unchanged.
  const estimatedActualKcal = (Number.isFinite(actualIntakeKcal) && actualIntakeKcal > 0)
    ? actualIntakeKcal
    : prescribedKcal * adherenceFactor;

  // What weight change the prescribed intake SHOULD produce at the estimated TDEE
  const surplusOrDeficit = estimatedActualKcal - currentTDEEEstimate; // kcal/day
  const expectedKgPerWeek = parseFloat(((surplusOrDeficit * 7) / KCAL_PER_KG).toFixed(3));

  // Discrepancy: actual - expected (in kg/week)
  const discrepancy = actualKgPerWeek - expectedKgPerWeek;

  // Convert discrepancy to daily kcal correction
  // If gaining more than expected → TDEE is lower than estimated → reduce TDEE estimate
  const rawAdjustmentKcal = Math.round(-discrepancy * KCAL_PER_KG / 7);

  // Dampen adjustment: apply the update gain (default 50%) of the signal to
  // avoid overcorrection. COMP-026's step modifier may raise the gain to at
  // most 0.65; clamp here so it can never weaken below 0.5 or exceed 0.65.
  const safeGain = Math.min(0.65, Math.max(0.5, Number(updateGain) || 0.5));
  const adjustmentKcal = Math.round(rawAdjustmentKcal * safeGain);
  const adjustedTDEE = Math.round(currentTDEEEstimate + adjustmentKcal);

  // Confidence based on data length
  const confidence = weeks >= 4 ? 'high' : weeks >= 3 ? 'medium' : 'low';

  // Plain-English insight
  let insight = null;
  const absAdj = Math.abs(adjustmentKcal);
  if (absAdj < 50) {
    insight = `Your weight is tracking exactly as planned. No change needed.`;
  } else {
    // State the ACTUAL direction of the weight move from the sign of
    // actualKgPerWeek, not from the sign of the adjustment (audit 2026-07-01):
    // a positive adjustment (adding kcal) fires when a dieter is losing FASTER
    // than planned, so the old "slower than planned" copy told a fast-losing
    // user the opposite of reality — misleading, and mildly harmful in an
    // ED-sensitive app. Describe fact + action, no faster/slower judgement.
    const rate = Math.abs(actualKgPerWeek).toFixed(2);
    const dir = actualKgPerWeek > 0 ? 'risen' : actualKgPerWeek < 0 ? 'fallen' : 'held steady';
    const move = actualKgPerWeek === 0 ? 'Your weight has held steady' : `Your weight has ${dir} ${rate} kg/week`;
    const action = adjustmentKcal < 0
      ? `Trimming ${absAdj} kcal/day to match what your recent trend suggests you are burning.`
      : `Adding ${absAdj} kcal/day to match what your recent trend suggests you are burning.`;
    insight = `${move}. ${action}`;
  }

  // FFM-floor safety check. Runs only when the caller supplied an
  // ffmFloorContext with enough recent food-intake data (>=5 days in
  // the last 7) and a credible-or-fallback body composition input.
  // If the user's 7-day rolling intake sits at or below their
  // FFM-derived floor, Precision Coaching refuses any further deficit
  // suggestion this run. Positive adjustments (add calories) are
  // never blocked.
  let floorHeld = false;
  let finalAdjustmentKcal = adjustmentKcal;
  let finalInsight = insight;
  if (
    ffmFloorContext &&
    typeof ffmFloorContext.weightKg === 'number' &&
    typeof ffmFloorContext.recentIntakeAvgKcal === 'number' &&
    typeof ffmFloorContext.recentIntakeDaysLogged === 'number' &&
    ffmFloorContext.recentIntakeDaysLogged >= 5
  ) {
    const floor = computeFFMFloor(ffmFloorContext.weightKg, {
      bodyFatPercent: ffmFloorContext.bodyFatPercent ?? null,
      bodyFatSource:  ffmFloorContext.bodyFatSource ?? null,
      sex:            ffmFloorContext.sex ?? null,
    });
    if (ffmFloorContext.recentIntakeAvgKcal <= floor.floorKcal && adjustmentKcal < 0) {
      // Clamp the cut. Increases are never clamped.
      floorHeld = true;
      finalAdjustmentKcal = 0;
      finalInsight = `Precision Coaching has held your calorie target. ${leanMassHoldWords({
        lineKcal: floor.floorKcal, averagedKcal: ffmFloorContext.recentIntakeAvgKcal, targetKcal: prescribedKcal,
      })}`;
    }
  }

  // Move #3 upward-only override. Clamps negative adjustments to
  // zero so the caller can't accidentally push a cut while the
  // rapid-loss safety condition is open. Applied last so it composes
  // with the FFM floor without double-counting.
  if (rapidLossOverride && finalAdjustmentKcal < 0) {
    finalAdjustmentKcal = 0;
  }

  return {
    adjustmentKcal: finalAdjustmentKcal,   // negative = cut kcal, positive = add kcal
    adjustedTDEE,
    actualKgPerWeek,
    expectedKgPerWeek,
    confidence,
    insight: finalInsight,
    weeks,
    floorHeld,
  };
}

// ---------------------------------------------------------------------------
// COMP-026 (B) — step-trend confidence modifier
// ---------------------------------------------------------------------------
//
// Steps NEVER produce, size, or reverse a calorie change, and are NEVER given a
// kcal value (the documented MyFitnessPal "eat-back" anti-pattern). This
// function decides only how fast the adaptive-TDEE resize is allowed to update:
// when the user's daily-step LEVEL has sustainably shifted AND that shift agrees
// with the direction the weight-trend discrepancy already points, the update
// gain rises from 0.50 to at most 0.65 -- a bounded x1.3 on a number that is
// already damped, FFM-floor-clamped and +/-5%-capped downstream. In every other
// situation the gain stays 0.50. Deterministic: no randomness, no clock read.
//
// All thresholds are named constants the founder may retune at maths review.
const STEP_WINSOR_CAP = 40000;      // clamp one day before use (DB caps at 200k)
const STEP_DELTA_MIN = 1500;        // smallest sustained level shift, steps/day
const STEP_DELTA_RATIO_MIN = 0.20;  // ...and >= 20% of the (floored) baseline
const STEP_BASELINE_FLOOR = 4000;   // stops tiny baselines passing the ratio test
const STEP_PERSIST_MIN = 1000;      // each recent half must clear baseline by this
const STEP_GAIN_BASE = 0.50;
const STEP_GAIN_MAX = 0.65;
const STEP_GAIN_RAMP_SPAN = 2500;   // delta span (above MIN) over which gain ramps

// Days-since-epoch for a 'YYYY-MM-DD' key. UTC-based and used only for
// differences, so it is timezone-stable for day arithmetic. NaN on bad input.
function _stepDayNumber(key) {
  const parts = String(key).split('-').map(Number);
  const [y, m, d] = parts;
  if (!y || !m || !d) return NaN;
  return Math.floor(Date.UTC(y, m - 1, d) / 86400000);
}

function _stepMedian(nums) {
  if (!nums.length) return null;
  const s = nums.slice().sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

// computeStepTrendModifier({ stepRows, todayKey, adjustmentSign })
//   -> { gain, active, direction, recentMedian, baselineMedian, deltaSteps, reason }
//
// stepRows       : getDailyStepsRange output over the last ~42 days,
//                  [{ entryDate: 'YYYY-MM-DD', steps, source }], any order.
//                  steps <= 0 or a missing day is "unlogged" (this engine's
//                  own rule; independent of the retired check-in weekly-
//                  average collection helper, which is gone -- see
//                  weeklyCheckInCopy.guard.test.js).
// todayKey       : local day-key anchoring the windows. recent = last 14 days
//                  (ages 0..13), baseline = the 28 days before that (14..41).
// adjustmentSign : sign of the raw energy-balance adjustment the weight trend
//                  produced (+1 = TDEE underestimated / add calories,
//                  -1 = overestimated / cut, 0 = none). The gain only rises when
//                  the step shift AGREES with this sign.
export function computeStepTrendModifier({ stepRows, todayKey, adjustmentSign = 0 } = {}) {
  const inactive = (reason, extra = {}) => ({
    gain: STEP_GAIN_BASE,
    active: false,
    direction: 0,
    recentMedian: null,
    baselineMedian: null,
    deltaSteps: null,
    reason,
    ...extra,
  });

  const todayNum = _stepDayNumber(todayKey);
  if (!Array.isArray(stepRows) || !Number.isFinite(todayNum)) {
    return inactive('insufficient_step_data');
  }

  // Bucket logged days by age into the recent (0..13) and baseline (14..41)
  // windows. winsorise each day at 40k so one fat-finger or double-counted
  // Android raw-sum day can't move a median.
  const recent = [];
  const baseline = [];
  for (const row of stepRows) {
    if (!row) continue;
    const steps = Math.min(STEP_WINSOR_CAP, Number(row.steps) || 0);
    if (steps <= 0) continue; // unlogged / zero day
    const age = todayNum - _stepDayNumber(row.entryDate);
    if (!Number.isFinite(age) || age < 0) continue;
    if (age <= 13) recent.push({ age, steps });
    else if (age <= 41) baseline.push({ age, steps });
  }

  // Data sufficiency: >= 10 of the last 14 days AND >= 14 of the prior 28.
  // Tighter than the 4-of-7 display default because this feeds coach maths.
  if (recent.length < 10 || baseline.length < 14) {
    return inactive('insufficient_step_data');
  }

  const recentMedian = _stepMedian(recent.map((r) => r.steps));
  const baselineMedian = _stepMedian(baseline.map((r) => r.steps));
  const deltaSteps = recentMedian - baselineMedian;
  const absDelta = Math.abs(deltaSteps);
  const partial = { recentMedian, baselineMedian, deltaSteps };

  // Sustained-shift candidacy: absolute AND relative thresholds both bind.
  const ratio = absDelta / Math.max(baselineMedian, STEP_BASELINE_FLOOR);
  if (absDelta < STEP_DELTA_MIN || ratio < STEP_DELTA_RATIO_MIN) {
    return inactive('not_shifted', partial);
  }

  // Persistence: split the recent 14 into older (ages 7..13) and newer
  // (ages 0..6) halves; the median of each must sit on the SAME side of the
  // baseline by >= 1,000 steps/day. One big weekend cannot pass; a real
  // two-week-old habit change does. Halves with < 3 logged days fail.
  const dir = Math.sign(deltaSteps); // +1 up, -1 down
  const olderHalf = recent.filter((r) => r.age >= 7).map((r) => r.steps);
  const newerHalf = recent.filter((r) => r.age <= 6).map((r) => r.steps);
  if (olderHalf.length < 3 || newerHalf.length < 3) {
    return inactive('not_sustained', partial);
  }
  const persistsBy = (m) =>
    dir > 0 ? m - baselineMedian >= STEP_PERSIST_MIN : baselineMedian - m >= STEP_PERSIST_MIN;
  if (!persistsBy(_stepMedian(olderHalf)) || !persistsBy(_stepMedian(newerHalf))) {
    return inactive('not_sustained', partial);
  }

  // Direction agreement (the non-negotiable): steps-up only accelerates a
  // positive (add-calories) adjustment, steps-down only a negative one. On
  // disagreement, or when the weight trend produced no adjustment, the gain
  // stays 0.50. The modifier can never reverse or create an adjustment.
  if (adjustmentSign === 0 || Math.sign(adjustmentSign) !== dir) {
    return {
      gain: STEP_GAIN_BASE, active: false, direction: dir, ...partial,
      reason: 'direction_disagree',
    };
  }

  // Gain schedule: linear from 0.50 at a 1,500-step shift to the hard cap 0.65
  // at >= 4,000. Maximum effect on any week's change: x1.3 on an already-capped,
  // already-floor-clamped number.
  const ramp = Math.min(1, Math.max(0, (absDelta - STEP_DELTA_MIN) / STEP_GAIN_RAMP_SPAN));
  const gain = STEP_GAIN_BASE + (STEP_GAIN_MAX - STEP_GAIN_BASE) * ramp;
  return {
    gain: parseFloat(gain.toFixed(4)),
    active: true,
    direction: dir,
    ...partial,
    reason: 'active',
  };
}

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

export function isAuthoritativeBodyFatSource(bodyFatSource) {
  return bodyFatSource === 'dexa' || bodyFatSource === 'caliper' || bodyFatSource === 'bia';
}

export function isBaselineBodyFatSource(bodyFatSource) {
  return isAuthoritativeBodyFatSource(bodyFatSource) ||
    bodyFatSource === 'visual' ||
    bodyFatSource === 'manual' ||
    bodyFatSource === 'self_reported';
}

function calcBMR(sex, ageYears, heightCm, weightKg, bodyFatPercent, bodyFatSource) {
  const useKatchMcArdle =
    Number.isFinite(bodyFatPercent) &&
    // Range guard: a corrupt or fat-fingered body fat reading (negative, 0,
    // or > 60%) would poison the lean-mass formula and produce absurd calorie
    // and protein targets. Mirror the same physiological band computeFFMFloor
    // already enforces, and fall back to Mifflin outside it.
    bodyFatPercent > 0 &&
    bodyFatPercent < 60 &&
    isBaselineBodyFatSource(bodyFatSource);

  if (useKatchMcArdle) {
    const lbm = weightKg * (1 - bodyFatPercent / 100);
    return { bmr: 370 + 21.6 * lbm, formula: 'katch_mcardle', lbm };
  }

  const base =
    sex === 'male'
      ? 10 * weightKg + 6.25 * heightCm - 5 * ageYears + 5
      : 10 * weightKg + 6.25 * heightCm - 5 * ageYears - 161;

  return { bmr: base, formula: 'mifflin', lbm: null };
}

/** Formula-only prior used by the Campaign 19 canonical resolver. */
export function calculateFormulaMaintenance({
  sex, ageYears, heightCm, weightKg, bodyFatPercent = null,
  bodyFatSource = null, activityLevel,
} = {}) {
  if (![ageYears, heightCm, weightKg].every(v => Number.isFinite(Number(v)) && Number(v) > 0)) return null;
  if (!['male', 'female'].includes(sex) || !Object.prototype.hasOwnProperty.call(ACTIVITY_MULTIPLIERS, activityLevel)) {
    return null;
  }
  const safeAge = Math.min(Math.max(Math.round(Number(ageYears)), 13), 100);
  const safeHeight = Math.min(Math.max(Number(heightCm), 100), 250);
  const safeWeight = Math.min(Math.max(Number(weightKg), 30), 350);
  const calculated = calcBMR(
    sex, safeAge, safeHeight, safeWeight,
    Number.isFinite(Number(bodyFatPercent)) ? Number(bodyFatPercent) : null,
    bodyFatSource,
  );
  const multiplier = ACTIVITY_MULTIPLIERS[activityLevel] ?? 1.55;
  return {
    formulaPriorKcal: Math.round(calculated.bmr * multiplier),
    bmrKcal: Math.round(calculated.bmr),
    formulaMethod: calculated.formula,
  };
}

/**
 * Compute the FFM-derived energy floor for a user.
 *
 * Returns the minimum daily kcal Precision Coaching will permit on a
 * cut, based on the user's fat-free mass and the Mountjoy 2014/2023
 * 30 kcal/kg FFM/day threshold for problematic low energy availability.
 *
 * When the user has a credible BF% measurement (DEXA, caliper, BIA,
 * but not visual self-estimate), FFM is computed from weight × (1 -
 * BF%/100). When BF% is unknown or visual-only, FFM falls back to a
 * sex-aware conservative population estimate that errs on the
 * higher (safer) FFM side so the floor protects more, not less.
 *
 * @param {number} weightKg
 * @param {object} options
 * @param {number|null} options.bodyFatPercent
 * @param {string|null} options.bodyFatSource - 'dexa'|'caliper'|'bia'|'visual'|null
 * @param {'male'|'female'|null} options.sex
 * @returns {{ floorKcal: number, ffmKg: number, source: 'katch_mcardle'|'fallback' }}
 */
/** The line a target held at its lowest point carries, so every reader treats it as floored. */
export const SAFE_MINIMUM_LINE = 'This target sits at your safe minimum. Days below safe minimum are not part of the plan.';

// Engine review 2026-12-24 (4.5): below these the engine never sets a deficit.
export const DEFICIT_MIN_AGE_YEARS = 18;
export const DEFICIT_MIN_BMI = 18.5;

/**
 * PURE. Why no deficit may be set for this person: 'under_18', 'low_bmi',
 * 'pregnancy' (pregnant or postnatal, founder ruling 24 Dec 2026), or null. Only known figures count; a missing one never invents a reason.
 */
export function deficitHoldReason({ ageYears = null, heightCm = null, weightKg = null, pregnancy = null } = {}) {
  if (pregnancy) return 'pregnancy'; // first: it also takes every trend verdict off a review (deficitHold.reviewShown)
  const known = (v) => (v != null && v !== '' && Number.isFinite(Number(v)) && Number(v) > 0 ? Number(v) : null);
  const age = known(ageYears);
  if (age != null && age < DEFICIT_MIN_AGE_YEARS) return 'under_18';
  const height = known(heightCm);
  const weight = known(weightKg);
  if (height != null && weight != null && weight / ((height / 100) ** 2) < DEFICIT_MIN_BMI) return 'low_bmi';
  return null;
}

export function computeFFMFloor(weightKg, { bodyFatPercent = null, bodyFatSource = null, sex = null } = {}) {
  if (typeof weightKg !== 'number' || !isFinite(weightKg) || weightKg <= 0) {
    throw new Error('computeFFMFloor: weightKg must be a positive number');
  }

  const credibleBF =
    bodyFatPercent !== null &&
    bodyFatPercent !== undefined &&
    isFinite(bodyFatPercent) &&
    bodyFatPercent > 0 &&
    bodyFatPercent < 60 &&
    isAuthoritativeBodyFatSource(bodyFatSource);

  if (credibleBF) {
    const ffmKg = weightKg * (1 - bodyFatPercent / 100);
    return {
      floorKcal: Math.round(ffmKg * FFM_FLOOR_KCAL_PER_KG),
      ffmKg: Math.round(ffmKg * 10) / 10,
      source: 'katch_mcardle',
    };
  }

  const fraction = FFM_FALLBACK_FRACTION[sex] ?? FFM_FALLBACK_FRACTION.male;
  const ffmKg = weightKg * fraction;
  return {
    floorKcal: Math.round(ffmKg * FFM_FLOOR_KCAL_PER_KG),
    ffmKg: Math.round(ffmKg * 10) / 10,
    source: 'fallback',
  };
}

/**
 * THE single statement of the sex-aware calorie floor (Campaign 1
 * review findings 6/14): 1,500 kcal for men, 1,200 for women (founder
 * floors, never lower), and the HIGHER floor for unknown sex - sex is
 * onboarding-enforced, so null only occurs in failure states, and a
 * floor that is too high errs protective. coachApply and
 * food/calorieBank re-export/delegate to this so the rule can never
 * again be restated three slightly different ways.
 */
export function kcalFloorForSex(sex) {
  return sex === 'female' ? 1200 : 1500;
}

/**
 * THE canonical weight resolution for every FFM-floor / energy-
 * availability evaluation (Campaign 1 P0-6, 2026-08-10). Two call sites
 * in weeklyCoach used to resolve the fallback weight differently
 * (profile -> last raw weigh-in for the adaptive-TDEE context; profile ->
 * today's EWMA for the enforcing gate), so with no profile weight and a
 * volatile morning weigh-in the two safety floors could disagree - the
 * user could be shown one floor while a different one actually gated the
 * adjustment. One resolver, one order, both sites.
 *
 * C10A R-18 (founder-commissioned): the order was profile FIRST, and
 * `users_profile.weightKg` is set at onboarding and never refreshed by a
 * weigh-in - logMorningWeight writes `morning_weights` and touches no
 * profile row. So for every user who states a weight at enrolment, the
 * FFM floor was computed from that enrolment weight for ever, no matter
 * how many times they weighed in afterwards. The freshest evidence the
 * product already treats as current bodyweight now speaks first:
 *
 *   1. today's 7-day EWMA of the weigh-in series (smoothed, needs >= 3)
 *   2. the most recent valid weigh-in (so a 1-2-weigh-in user is still
 *      covered rather than falling back to enrolment)
 *   3. profile bodyweight - the user's own stated truth, and the only
 *      source for someone who has never weighed in
 *
 * "Freshest" is not "newest row": both weigh-in inputs come from
 * getMorningWeights, which already excludes soft-deleted rows, and
 * computeEWMA already drops non-positive values - so a deleted or
 * unusable newest entry cannot become the floor's input. This resolver
 * only orders what those readers already validated.
 *
 * The FORMULA and the 30 kcal/kg threshold are untouched. Note the
 * direction honestly: for a user who has lost weight since enrolment the
 * floor now computes from the lower, real weight, so it is lower than the
 * stale figure produced before. That is the floor being correct rather
 * than being loosened - it is 30 kcal/kg of the lean mass the user
 * actually carries, not of a body they no longer have.
 *
 * Returns null only when NO positive weight exists anywhere; callers
 * hold the status quo in that case rather than inventing a floor.
 */
export function resolveFfmFloorWeightKg({
  profileWeightKg = null,
  ewmaTodayKg = null,
  lastWeighInKg = null,
} = {}) {
  const pos = (v) => (Number.isFinite(Number(v)) && Number(v) > 0 ? Number(v) : null);
  return pos(ewmaTodayKg) ?? pos(lastWeighInKg) ?? pos(profileWeightKg);
}

// Preventive low-energy-availability caution lines (U3, founder 2026-07-01).
// Sex-aware and set ABOVE the 30 kcal/kg FFM hard floor so the warning fires
// BEFORE a user is prescribed an under-fuelling cut, not after. Proxy EA uses
// the same simplified intake/FFM model as computeFFMFloor (it does not subtract
// exercise expenditure, which the app does not track reliably).
export const EA_CAUTION_KCAL_PER_KG = { male: 35, female: 40 };

/**
 * Preventive energy-availability caution for a PLANNED calorie target (U3).
 *
 * Returns null when there is nothing to warn about (not a deficit, EA at/above
 * the sex-aware caution line, or inputs unusable). Otherwise returns the proxy
 * EA, the caution line, and a suggested EASED target that lifts EA back to the
 * line — capped at maintenance and never below the sex calorie floor, so the
 * nudge can only ever RAISE calories, never push below a safety floor.
 *
 * @param {number} targetKcal        the planned daily target
 * @param {number} maintenanceKcal   the user's maintenance (TDEE)
 * @param {object} body              { weightKg, bodyFatPercent, bodyFatSource, sex }
 */
export function energyAvailabilityCaution(targetKcal, maintenanceKcal, { weightKg, bodyFatPercent = null, bodyFatSource = null, sex = null } = {}) {
  if (!isFinite(targetKcal) || !isFinite(maintenanceKcal) || !isFinite(weightKg) || weightKg <= 0) return null;
  // Only relevant when a cut is being prescribed; low EA at maintenance is a
  // separate, rarer concern and would false-alarm here.
  if (!(targetKcal < maintenanceKcal)) return null;
  const { ffmKg } = computeFFMFloor(weightKg, { bodyFatPercent, bodyFatSource, sex });
  if (!isFinite(ffmKg) || ffmKg <= 0) return null;
  const proxyEA = targetKcal / ffmKg;
  // F3 (audit EN-7): unknown sex takes the FEMALE 40 kcal/kg line — the more
  // cautious of the two — matching the err-safer rule the FFM fallback
  // documents. Previously unknown fell to the male 35 line, so a female
  // profile with missing sex was warned about under-fuelling ~12% later.
  const line = sex === 'male' ? EA_CAUTION_KCAL_PER_KG.male : EA_CAUTION_KCAL_PER_KG.female;
  if (proxyEA >= line) return null;
  // Campaign 1 review finding 14: the one canonical floor statement.
  const sexFloor = kcalFloorForSex(sex);
  // Ease the deficit up to the caution line, but never above maintenance and
  // never below the sex floor. Since proxyEA < line implies targetKcal <
  // line * ffmKg, this is always >= targetKcal (in a deficit), so it only raises.
  let suggestedKcal = Math.round(line * ffmKg);
  suggestedKcal = Math.min(suggestedKcal, Math.round(maintenanceKcal));
  suggestedKcal = Math.max(suggestedKcal, sexFloor);
  return {
    proxyEA: Math.round(proxyEA * 10) / 10,
    cautionKcalPerKg: line,
    ffmKg: Math.round(ffmKg * 10) / 10,
    suggestedKcal: suggestedKcal > targetKcal ? suggestedKcal : null,
    // Under the 30 kcal/kg line as well: first set-up shows the caution then.
    underLeanMassLine: targetKcal < Math.round(ffmKg * FFM_FLOOR_KCAL_PER_KG),
  };
}

function calcConfidence(bodyFatSource) {
  if (bodyFatSource === 'dexa' || bodyFatSource === 'caliper') return 'high';
  if (bodyFatSource === 'bia') return 'medium';
  if (
    bodyFatSource === 'visual' ||
    bodyFatSource === 'manual' ||
    bodyFatSource === 'self_reported' ||
    bodyFatSource === 'photo_scan'
  ) return 'low';
  return 'medium'; // no body fat provided
}

// N2: the BMI at which an unknown body-fat figure switches protein to a lean-mass basis.
const PROTEIN_LEAN_BASIS_BMI = 30;

// Returns { proteinG, basis, proteinRateUsed } where basis is 'lbm' or 'bodyweight'.
function calcProtein(goal, weightKg, lbm, bodyFatSource, proteinApproach = 'optimised', customGPerKg = null, bmiContext = null) {
  // The 'custom' entry only carries metadata (label, floor); its lbm/bw
  // tables are null because the rate comes from the user. If 'custom' is
  // selected without a value, fall back to 'optimised' so the bw/lbm
  // lookup below has tables to read. Without this fallback, the next
  // line dereferences null and Hermes throws "Cannot convert null value
  // to object".
  const effectiveApproach =
    proteinApproach === 'custom' && !(customGPerKg != null && customGPerKg > 0)
      ? 'optimised'
      : proteinApproach;
  const approach = PROTEIN_APPROACHES[effectiveApproach] ?? PROTEIN_APPROACHES.optimised;
  const floorG = proteinFloorFor(approach, goal) * weightKg;

  // Custom override, apply rate directly to bodyweight (coaches typically specify g/kg BW).
  if (proteinApproach === 'custom' && customGPerKg != null && customGPerKg > 0) {
    // Clamp to a sane ceiling: above ~3.5 g/kg BW there is no added benefit
    // and the value is almost certainly a mis-entry (e.g. a fat-fingered 10).
    const rate = Math.min(customGPerKg, PROTEIN_CUSTOM_MAX_GKGBW);
    const proteinG = Math.max(rate * weightKg, floorG);
    return { proteinG, basis: 'bodyweight', proteinRateUsed: rate };
  }

  const hasBaselineLbm =
    lbm !== null &&
    lbm !== undefined &&
    lbm > 0 &&
    isBaselineBodyFatSource(bodyFatSource);

  let proteinG;
  let basis;
  let proteinRateUsed;
  if (hasBaselineLbm) {
    proteinRateUsed = approach.lbm[goal] ?? approach.lbm.maintain;
    proteinG = proteinRateUsed * lbm;
    basis = 'lbm';
  } else {
    proteinRateUsed = approach.bw[goal] ?? approach.bw.maintain;
    proteinG = proteinRateUsed * weightKg;
    basis = 'bodyweight';
    // N2 (elite coaching standards round one, 2026-12-20): with no body-fat figure
    // the bodyweight rate is applied to TOTAL weight, which for a heavier person
    // is far more than the lean-mass rate the tables are built on (110 kg on a
    // cut came out near 4 g per kg of lean mass). At a BMI of 30 or more (height
    // needed; unknown height changes nothing) the grams come from the approach's
    // own LEAN rate times an estimated lean mass (weight x the same sex fraction
    // the energy floor uses), and never more than the bodyweight result. Total
    // calories are untouched: only the protein share falls, and the existing
    // macro split puts the freed energy into carbohydrate.
    const h = bmiContext && Number(bmiContext.heightCm);
    if (Number.isFinite(h) && h > 0 && weightKg / ((h / 100) ** 2) >= PROTEIN_LEAN_BASIS_BMI) {
      const fraction = FFM_FALLBACK_FRACTION[bmiContext.sex] ?? FFM_FALLBACK_FRACTION.male;
      const leanRate = approach.lbm[goal] ?? approach.lbm.maintain;
      const leanBasedG = leanRate * (weightKg * fraction);
      if (leanBasedG < proteinG) {
        proteinG = leanBasedG;
        proteinRateUsed = Math.max(leanBasedG, floorG) / weightKg; // effective g per kg of bodyweight
      }
    }
  }

  return { proteinG: Math.max(proteinG, floorG), basis, proteinRateUsed };
}

function estimateWeeklyRate(targetKcal, maintenanceKcal, _weightKg) {
  const dailyDelta = targetKcal - maintenanceKcal;
  const weeklyDelta = dailyDelta * 7;
  // 1 kg body fat ≈ 7700 kcal deficit/surplus
  return weeklyDelta / KCAL_PER_KG_FAT;
}

// ---------------------------------------------------------------------------
// Main export: calculateNutritionTargets
// ---------------------------------------------------------------------------

// Physique competitor categories warrant the advanced protein approach
// because coaches prescribe 2.4 g/kg BW for bulking phases in these
// categories. 'strength_hypertrophy' used to live here too, but that
// concept moved to TRAINING_PHASES.strength_size, a phase emphasis,
// not a physique. Strength-size users on general physique get the
// standard 2.0 g/kg protein target, which is fine for them.
export const ADVANCED_PROTEIN_GOALS = [
  'mens_physique', 'classic_physique', 'bodybuilding',
  'bikini', 'wellness', 'figure', 'womens_physique',
];

// Experience-based surplus multipliers. Beginners utilise larger surpluses efficiently;
// advanced lifters gain fat rapidly above a modest surplus (~200-350 kcal).
// Source: PMC10620361 (2023 parallel-groups RCT); Barakat et al. (2020) narrative review.
const SURPLUS_EXP_MULT = {
  beginner:    { lean_gain: 1.30, build: 1.25 },
  intermediate:{ lean_gain: 1.00, build: 1.00 },
  advanced:    { lean_gain: 0.65, build: 0.80 },
  competitive: { lean_gain: 0.50, build: 0.65 },
};

// E3 P2: the surplus a gaining goal really applies, as a whole percent, from the
// SAME constants calculateNutritionTargets reads (PHASE_ADJUSTMENTS x the
// experience factor), so any screen that states it cannot drift. Non-gaining
// goals and unknown keys return null. Pure.
export function surplusPercentFor(goal, experienceLevel) {
  const base = PHASE_ADJUSTMENTS[goal];
  if (!(base > 0)) return null;
  const row = SURPLUS_EXP_MULT[experienceLevel] ?? SURPLUS_EXP_MULT.intermediate;
  return Math.round(base * (row[goal] ?? 1) * 100);
}

// N1 (elite coaching standards round one, 2026-12-20): the weekly coach judges a
// gaining week against a goal rate, and that rate must follow the SAME
// experience factor the surplus does, from this one table (no second copy).
// `goalPhase` is the coach's phase vocabulary or the engine's: mild_bulk /
// lean_gain read the lean_gain column, mod_bulk / bulk / build the build column.
// Any other phase (cut, recomp, maintenance) and any unknown experience read
// 1, so nothing changes for them. Pure.
export function surplusExperienceFactor(experienceLevel, goalPhase) {
  const column = { mild_bulk: 'lean_gain', lean_gain: 'lean_gain', mod_bulk: 'build', bulk: 'build', build: 'build' }[goalPhase];
  if (!column) return 1;
  const row = SURPLUS_EXP_MULT[experienceLevel] ?? SURPLUS_EXP_MULT.intermediate;
  return row[column] ?? 1;
}

// Weekly body weight gain targets by experience level (kg/week).
// Beginners can gain more tissue per week; advanced lifters hit the ceiling faster.
export const GAIN_RATE_TARGETS = {
  beginner:    { min: 0.25, max: 0.50 },
  intermediate:{ min: 0.15, max: 0.30 },
  advanced:    { min: 0.05, max: 0.20 },
  competitive: { min: 0.03, max: 0.15 },
};

// The fat floor: 0.5 g per kg, never under 40 g. One statement, read by the
// starting targets below and by a coach calorie change (coachApply.js).
export function fatFloorG(weightKg) {
  return Math.max(0.5 * weightKg, 40);
}

export function calculateNutritionTargets(inputs) {
  const {
    sex,
    ageYears,
    heightCm,
    weightKg,
    bodyFatPercent: _bfp = null,
    bodyFatPct: _bfpAlias = null,  // accept both spellings
    bodyFatSource = null,
    activityLevel,
    goal,
    trainingGoal = null,
    proteinApproach: _proteinApproachInput = null,
    customProteinGPerKg = null,
    targetRateKgPerWeek: _targetRateKgPerWeek = null,
    // Campaign 19: supplied only by the canonical resolver. It is cumulative
    // history, not the latest weekly adjustment, and is applied exactly once.
    effectiveMaintenanceResidualKcal: _effectiveResidual = 0,
    experienceLevel = 'intermediate', // 'beginner' | 'intermediate' | 'advanced' | 'competitive'
    pregnancy = null, // 'pregnant' | 'postnatal' | null: never a deficit (deficitHoldReason)
  } = inputs;

  // Clamp inputs to physiologically safe ranges, guards against typos and invalid onboarding data.
  // Number.isFinite (not ??) so an explicit NaN (e.g. parseFloat('.')) falls
  // back to the default instead of poisoning every downstream calorie/macro
  // value with NaN. null/undefined still hit the default as before.
  const safeAge    = Math.min(Math.max(Math.round(Number.isFinite(ageYears) ? ageYears : 28), 13), 100);
  const safeHeight = Math.min(Math.max(Number.isFinite(heightCm) ? heightCm : 170, 100), 250);
  const safeWeight = Math.min(Math.max(Number.isFinite(weightKg) ? weightKg : 75, 30), 350);

  const bodyFatPercent = _bfp ?? _bfpAlias;

  // Auto-select advanced protein approach for physique competitor and strength goals
  // unless the caller has explicitly specified a different approach.
  const proteinApproach = _proteinApproachInput
    ?? (ADVANCED_PROTEIN_GOALS.includes(trainingGoal) ? 'advanced' : 'optimised');

  const warnings = [];

  // --- BMR ---
  const { bmr, formula, lbm } = calcBMR(
    sex,
    safeAge,
    safeHeight,
    safeWeight,
    bodyFatPercent,
    bodyFatSource,
  );
  const bmrKcal = Math.round(bmr);

  // --- TDEE / Maintenance ---
  const multiplier = ACTIVITY_MULTIPLIERS[activityLevel] ?? 1.55;
  const formulaMaintenanceKcal = Math.round(bmr * multiplier);
  const effectiveResidual = Number.isFinite(Number(_effectiveResidual))
    ? Math.round(Number(_effectiveResidual)) : 0;
  const maintenanceKcal = Math.max(1, formulaMaintenanceKcal + effectiveResidual);

  // --- Phase calorie adjustment ---
  let phaseAdj = PHASE_ADJUSTMENTS[goal] ?? 0;
  // Scale surplus phases by experience level: beginners can use larger surpluses;
  // advanced lifters accumulate fat rapidly above a modest surplus.
  if (phaseAdj > 0) {
    const expMult = SURPLUS_EXP_MULT[experienceLevel] ?? SURPLUS_EXP_MULT.intermediate;
    const mult = expMult[goal] ?? 1.0;
    phaseAdj = phaseAdj * mult;
  }
  // Campaign 1 P0-7 D4: a missing body weight is silently substituted with
  // 75 kg above for BMR arithmetic (display continuity), but an INVENTED
  // weight must never size a DEFICIT - it understates the loss fraction
  // for lighter users and delays the 1.5% hard gate and 0.8% caution. With
  // no real weight the cut holds at maintenance until one is recorded.
  const weightAssumed = !Number.isFinite(weightKg);
  if (weightAssumed && phaseAdj < 0) {
    warnings.push(
      'Body weight is missing, so a deficit cannot be sized safely. Holding at maintenance until a weight is recorded.',
    );
    phaseAdj = 0;
  }
  // Engine review 2026-12-24 (4.5): under 18, or under a BMI of 18.5, a deficit
  // is never set; the target is maintenance at the lowest.
  const deficitHeld = phaseAdj < 0 && !!deficitHoldReason({ ageYears, heightCm, weightKg, pregnancy });
  if (deficitHeld) phaseAdj = 0;
  let targetKcal = Math.round(maintenanceKcal * (1 + phaseAdj));

  // --- Safety floors ---
  // floorApplied is the STRUCTURED signal that a safety system raised this
  // target (sex floor or the 1.5% hard gate). Downstream consumers (e.g.
  // the meal-plan TD/NTD cycle, which must never carve calories off a
  // floored target) gate on this flag, never on warning-string matching.
  let floorApplied = deficitHeld;
  if (deficitHeld) warnings.push(SAFE_MINIMUM_LINE);
  // Campaign 1 P0-7 D4: UNKNOWN sex takes the HIGHER floor (1500), never
  // the lower one - the one canonical statement (kcalFloorForSex above).
  const kcalFloor = kcalFloorForSex(sex);
  if (targetKcal < kcalFloor) {
    warnings.push(
      `Target calories (${targetKcal} kcal) below safe minimum (${kcalFloor} kcal). Raising to floor.`,
    );
    targetKcal = kcalFloor;
    floorApplied = true;
  }

  // --- Loss rate checks ---
  const estimatedRate = estimateWeeklyRate(targetKcal, maintenanceKcal, safeWeight);
  const isDeficit = targetKcal < maintenanceKcal;

  if (isDeficit) {
    const lossFraction = Math.abs(estimatedRate) / safeWeight;

    if (lossFraction > HARD_GATE_LOSS_RATE) {
      warnings.push(
        `Estimated loss rate (${(lossFraction * 100).toFixed(2)} % BW/week) exceeds the 1.5 % hard gate. ` +
          `Calories have been raised to limit loss to 1.5 % BW/week.`,
      );
      // Cap at 1.5 % loss: weekly deficit = 1.5% × BW × 7700 kcal/kg
      const maxWeeklyDeficit = HARD_GATE_LOSS_RATE * safeWeight * KCAL_PER_KG_FAT;
      const maxDailyDeficit = maxWeeklyDeficit / 7;
      targetKcal = Math.round(maintenanceKcal - maxDailyDeficit);
      floorApplied = true;
    } else if (lossFraction > MAX_SAFE_LOSS_RATE) {
      warnings.push(
        `Estimated loss rate (${(lossFraction * 100).toFixed(2)} % BW/week) exceeds the recommended 0.8 % threshold. ` +
          `Consider slowing the rate to preserve muscle mass.`,
      );
    }
  }

  // --- U3: preventive low-energy-availability caution on the FINAL target ---
  // The 30 kcal/kg FFM line does not move a set-up target (founder, 27 Dec 2026): it stops
  // the coach and a same-goal recalculation taking one lower. This only warns
  // EARLIER, when the prescribed deficit lands below the sex-aware caution line
  // (men 35 / women 40 kcal/kg FFM), and offers an eased target the UI can
  // surface as a one-tap nudge. Never lowers the target or a safety floor.
  const eaCaution = energyAvailabilityCaution(targetKcal, maintenanceKcal, {
    weightKg: safeWeight, bodyFatPercent, bodyFatSource, sex,
  });
  if (eaCaution) {
    const easeLine = eaCaution.suggestedKcal
      ? ` Easing to about ${eaCaution.suggestedKcal} kcal would keep more energy available for training and recovery.`
      : ' Easing the deficit a little would keep more energy available for training and recovery.';
    warnings.push(
      `This target is low on energy availability (about ${eaCaution.proxyEA} kcal per kg of lean mass, under the ${eaCaution.cautionKcalPerKg} guideline).${easeLine}`,
    );
  }

  // --- Macros ---
  const { proteinG: proteinByRate, basis: proteinBasis, proteinRateUsed: rateByTable } =
    calcProtein(goal, safeWeight, lbm, bodyFatSource, proteinApproach, customProteinGPerKg, {
      heightCm: Number.isFinite(heightCm) && heightCm > 0 ? safeHeight : null,
      sex,
    });
  // Fat: g/kg BW by phase keeps fat at hormonal minimum so carbs remain high.
  const fatTargetGkg = FAT_TARGETS_GKG[goal] ?? 1.0;
  const fatFloor = fatFloorG(safeWeight);
  let fatG = Math.max(Math.round(fatTargetGkg * safeWeight), fatFloor);
  const fatKcal = fatG * KCAL_PER_G_FAT;

  // Best coach 5.1 item 5 (D275): on a low-calorie cut, protein leaves room for carbohydrate (bestCoach/cutProtein.js).
  const approachKey = PROTEIN_APPROACHES[proteinApproach] && !(proteinApproach === 'custom' && !(customProteinGPerKg > 0)) ? proteinApproach : 'optimised';
  const proteinRaw = easeCutProtein({
    proteinG: proteinByRate, fatG, goal, approach: approachKey, targetKcal,
    floorG: proteinFloorFor(PROTEIN_APPROACHES[approachKey], goal) * safeWeight,
  });
  const proteinRateUsed = proteinRaw < proteinByRate
    ? proteinRaw / (proteinBasis === 'lbm' ? lbm : safeWeight) : rateByTable;
  const proteinG = Math.round(proteinRaw);
  const proteinKcal = proteinG * KCAL_PER_G_PROTEIN;

  const carbKcal = Math.max(targetKcal - proteinKcal - fatKcal, 0);
  const carbsG = Math.round(carbKcal / KCAL_PER_G_CARB);

  // Recompute actual targetKcal from rounded macros
  const actualTargetKcal = proteinKcal + fatKcal + carbKcal;

  // --- Output ranges ---
  const kcalMin = Math.round(actualTargetKcal * 0.9);
  const kcalMax = Math.round(actualTargetKcal * 1.1);

  // --- Estimated weekly rate (recalculated with final targetKcal) ---
  const finalEstimatedRate = estimateWeeklyRate(actualTargetKcal, maintenanceKcal, safeWeight);

  // --- Per-meal protein distribution ---
  // Research: 3-5 protein meals per day, each crossing the ~25-40g leucine threshold,
  // produces ~25% greater 24-hour MPS than the same total in 1-2 large meals.
  // Source: Mamerow et al. (2014), J Nutrition; Frontiers Nutrition (2024).
  const mealFrequency = (goal === 'aggressive_cut') ? 5 : 4;
  const perMealProteinG = Math.round(proteinG / mealFrequency);

  // --- Weekly gain/loss rate targets ---
  const gainRateTarget = GAIN_RATE_TARGETS[experienceLevel] ?? GAIN_RATE_TARGETS.intermediate;

  return {
    bmrFormula: formula === 'mifflin' ? 'Standard calorie formula' : 'Lean mass-adjusted formula',
    bmr: bmrKcal,
    bmrKcal,
    bmrMethod: formula,
    activityLevel,
    tdee: maintenanceKcal,
    maintenanceKcal,
    formulaMaintenanceKcal,
    effectiveMaintenanceResidualKcal: effectiveResidual,
    targetKcal: actualTargetKcal,
    kcalMin,
    kcalMax,
    proteinG,
    carbsG,
    fatG,
    proteinGPerKg: parseFloat((proteinG / safeWeight).toFixed(2)),
    proteinBasis,        // 'lbm' (preferred) or 'bodyweight' (fallback)
    proteinGPerKgLbm: lbm ? parseFloat((proteinG / lbm).toFixed(2)) : null,
    proteinApproach,     // 'standard' | 'optimised' | 'advanced'
    proteinRateUsed,     // exact g/kg rate applied
    perMealProteinG,     // target protein per meal to saturate MPS
    mealFrequency,       // recommended meals per day
    targetRateKgPerWeek: parseFloat(finalEstimatedRate.toFixed(3)),
    gainRateTargetMin: gainRateTarget.min,  // expected weekly rate (kg/week) for this experience level
    gainRateTargetMax: gainRateTarget.max,
    confidence: calcConfidence(bodyFatSource),
    phase: PHASE_LABELS[goal] ?? goal,
    goal,
    experienceLevel,
    formulaUsed: formula,
    warnings,
    floorApplied,    // structured: a safety system raised this target
    eaCaution,       // U3: { proxyEA, cautionKcalPerKg, ffmKg, suggestedKcal } or null
    isConsentRequired: true,
  };
}

// ---------------------------------------------------------------------------
// Diet break trigger
// ---------------------------------------------------------------------------

// Returns a flag and message when a user has been in a calorie deficit for
// >= DIET_BREAK_THRESHOLD_WEEKS weeks.
// Based on MATADOR trial finding: intermittent energy restriction with 2-week
// breaks every 8–12 weeks preserves metabolic rate better than continuous restriction.
// The message says "one to two weeks at maintenance calories", as the coach copy does.
//
// deficitStartDate, Date (or date-parseable value) when the deficit began
// currentDate     , defaults to now; override in tests
export function shouldSuggestDietBreak(deficitStartDate, currentDate = new Date()) {
  // Guard a null/invalid start date. new Date(null) is epoch 0, which would
  // read as ~2900 weeks of deficit and fire a spurious diet-break suggestion.
  const startMs = deficitStartDate == null ? NaN : new Date(deficitStartDate).getTime();
  if (!Number.isFinite(startMs)) {
    return { suggest: false, weeksInDeficit: 0 };
  }
  const spanDays = civilDayDifference(currentDate, new Date(startMs));
  const weeksInDeficit = Number.isFinite(spanDays) ? Math.floor(spanDays / 7) : 0;

  if (weeksInDeficit >= DIET_BREAK_THRESHOLD_WEEKS) {
    return {
      suggest: true,
      weeksInDeficit,
      message:
        `You have been in a calorie deficit for ${weeksInDeficit} weeks. ` +
        `A diet break of one to two weeks at maintenance calories may help maintain your metabolic rate ` +
        `and training performance before continuing. (Based on MATADOR trial findings.)`,
    };
  }

  return { suggest: false, weeksInDeficit };
}

// ---------------------------------------------------------------------------
// Export: getPlanNutritionContext
// ---------------------------------------------------------------------------

export function getPlanNutritionContext(targets, { bodyMetricsData = [], adherenceFactor = 1.0, bodyweightKg = null, bodyFatPercent = null } = {}) {
  const { targetKcal, maintenanceKcal, goal } = targets;

  // Protein cap: when bodyweight is known but body fat % is NOT known, cap protein at
  // 2.2 g/kg BW per day. When BF% is known, the lean-mass-based calculation already
  // handles the upper bound correctly.
  // Morton et al. (2018) meta-analysis upper CI, no benefit beyond 2.2 g/kg without BF% data
  let { proteinG } = targets;
  if (
    bodyweightKg != null &&
    bodyweightKg > 0 &&
    (bodyFatPercent == null || bodyFatPercent === undefined)
  ) {
    const proteinCapG = PROTEIN_MAX_GKGBW * bodyweightKg;
    if (proteinG > proteinCapG) {
      proteinG = Math.round(proteinCapG);
    }
  }

  // Phase type
  let phaseType;
  if (targetKcal > maintenanceKcal) {
    phaseType = 'surplus';
  } else if (targetKcal < maintenanceKcal) {
    phaseType = 'deficit';
  } else {
    phaseType = 'maintenance';
  }

  // Recovery modifier: surplus supports more volume; deep deficits reduce recovery
  let recoveryModifier;
  if (phaseType === 'surplus') {
    // lean_gain vs build
    recoveryModifier = goal === 'build' ? 1.15 : 1.1;
  } else if (phaseType === 'maintenance' || goal === 'recomp') {
    recoveryModifier = 1.0;
  } else {
    // deficit, scale by how deep the cut is
    const deficitFraction = (maintenanceKcal - targetKcal) / maintenanceKcal;
    if (deficitFraction <= 0.13) {
      recoveryModifier = 0.95; // mild_cut
    } else if (deficitFraction <= 0.22) {
      recoveryModifier = 0.85; // aggressive_cut
    } else {
      recoveryModifier = 0.75; // contest_prep
    }
  }

  // Volume ceiling
  let volumeCeiling;
  if (phaseType === 'surplus') {
    volumeCeiling = 'high';
  } else if (phaseType === 'maintenance' || goal === 'recomp' || goal === 'mild_cut') {
    volumeCeiling = 'moderate';
  } else {
    volumeCeiling = 'low'; // aggressive_cut / contest_prep
  }

  // Failure exposure: how often to train to true failure
  let failureExposureLevel;
  if (phaseType === 'deficit' && goal === 'aggressive_cut') {
    failureExposureLevel = 'low';
  } else if (phaseType === 'surplus') {
    failureExposureLevel = 'high';
  } else {
    failureExposureLevel = 'moderate';
  }

  // Deload frequency
  let deloadFrequencyWeeks;
  if (recoveryModifier <= 0.85) {
    deloadFrequencyWeeks = 4;
  } else if (recoveryModifier <= 1.0) {
    deloadFrequencyWeeks = 5;
  } else {
    deloadFrequencyWeeks = 6;
  }

  // One-sentence explanation
  const explanations = {
    lean_gain:
      'A small calorie surplus and steady training. You gain muscle slowly with little fat.',
    build:
      'A bigger surplus gives you more to recover from, so you can train hard and add weight over time.',
    maintain:
      'Eating at maintenance holds your performance. Steady training keeps your gains without piling on fatigue.',
    recomp:
      'A slight deficit with high protein. You lose a bit of fat while holding onto muscle.',
    mild_cut:
      'A gentle deficit keeps your strength up. Training eases off a little to match lower recovery.',
    aggressive_cut:
      'A big deficit makes recovery harder, so training drops back and you stop short of failure to keep muscle.',
  };
  const explanation = explanations[goal] ?? 'Set up for your current phase.';

  // ONE DAILY TRUTH (Campaign 17A, founder law). A `refeedRecommendation`
  // field was returned here (maintenance for 1-2 days via carbs, on the dead
  // 'aggressive_cut' goal). Nothing has ever read it, and a scheduled higher
  // day is now forbidden outright: the athlete's only per-day movement is
  // their own calorie bank. No floor, gate or detector reads this function's
  // output, so removing the field changes no safety behaviour.

  // Diet-break recommendations for the contest-prep phase were removed with that
  // (unreachable) phase; the live diet-break path is shouldSuggestDietBreak +
  // getPlanNutritionContext (audit 2026-06-21).
  let dietBreakRecommendation = null;

  // --- Adaptive TDEE from body weight trend ---
  // bodyMetricsData items are { weightKg, recorded_at }; sort oldest-first before processing.
  let ewmaCurrentKg = null;
  let weeklyWeightChange = null;
  let adaptiveTDEEAdjustment = { adjustmentKcal: 0, confidence: 'insufficient_data', insight: null };

  if (bodyMetricsData && bodyMetricsData.length >= 14) {
    const sorted = [...bodyMetricsData]
      .sort((a, b) => new Date(a.recorded_at) - new Date(b.recorded_at))
      .map(entry => ({ weightKg: entry.weightKg, date: entry.recorded_at }));

    const ewmaData = computeEWMA(sorted);
    if (ewmaData.length > 0) {
      ewmaCurrentKg = ewmaData[ewmaData.length - 1].ewma;
    }
    weeklyWeightChange = computeWeeklyWeightChange(ewmaData);
    adaptiveTDEEAdjustment = computeAdaptiveTDEEAdjustment({
      ewmaData,
      prescribedKcal: targetKcal,
      currentTDEEEstimate: maintenanceKcal,
      adherenceFactor,
    });
  }

  return {
    phaseType,
    // The 2.2 g/kg BW protein cap applied above, surfaced so it stays
    // observable. Its only previous observer was the refeed's carb figure,
    // which went with the refeed (one-daily-truth law, Campaign 17A).
    proteinG,
    recoveryModifier: parseFloat(recoveryModifier.toFixed(2)),
    volumeCeiling,
    failureExposureLevel,
    deloadFrequencyWeeks,
    explanation,
    dietBreakRecommendation,
    ewmaCurrentKg,
    weeklyWeightChange,
    adaptiveTDEEAdjustment,
  };
}
