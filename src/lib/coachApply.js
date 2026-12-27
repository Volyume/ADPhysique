/**
 * Pure helpers for the confirm-then-apply coach flow (GAP_ANALYSIS
 * rows 3-7). Founder direction 2026-05-27: the coach surfaces each
 * adjustment as a suggestion with an Apply button; nothing changes
 * until the user taps. Calories included (founder decision 2026-05-28:
 * uniform model, no silent auto-apply). One later, founder-ruled exception
 * (D16): a user who chose coachAutonomy 'coached' has the coach apply on their
 * behalf, never while any safety hold is open (weeklyCoach's
 * autoApplyHoldActive forces confirm-first), and always through these same
 * clamps.
 *
 * The screen orchestrates the side effects:
 *   compute new state  →  persist the real write (nutrition_targets,
 *   planned volume, …)  →  markApplied on the coach output  →  re-save
 *   the output (output_json blob)  →  re-render.
 *
 * Applied state rides inside the coach output's output_json blob
 * (appliedAdjustments map + the legacy adjustments[key].applied flag
 * the render already reads), so there is no schema migration and
 * nothing for the frozen closed-test build to break against.
 *
 * These functions are the pure, testable compute + applied-state
 * pieces. No I/O here.
 */

// Sex-aware ED calorie floors. These MUST match nutritionEngine.js
// (sex === 'male' ? 1500 : 1200) — the coach Apply path is an enforcement
// point of the same safety invariant, so applying a calorie adjustment must
// never write a male target below 1500 or a female/unknown target below 1200
// (audit 2026-07-01 CRITICAL: the Apply path floored everyone at 1200, so a
// male cut suggestion could be written below the 1500 male floor). KCAL_FLOOR
// stays the female/default (unknown-sex) floor for backwards compatibility.
import { kcalFloorForSex as engineKcalFloorForSex, fatFloorG } from './nutritionEngine';
// D219 (founder Q6: only the two volume functions of this file change): the
// plan's set counts for a week come from prescribe.js, a pure module whose
// only import is science.js. It must stay that way: this file is an
// ED-safety module and may never reach src/lib/recovery (the edIsolation
// guard, made transitive).
import { prescribeWeek } from './plan/prescribe';
// D219 lane A3 (founder Q6: only the two volume functions change): a check-in
// on a plan the new planner built is placed by checkinPlacement.js, which
// imports only science.js and prescribe.js, so the same rule holds.
import { planCheckin } from './plan/checkinPlacement';

export const KCAL_FLOOR = 1200;
export const KCAL_FLOOR_MALE = 1500;

// The sex-aware floor for a calorie target. Campaign 1 review finding 14:
// delegates to THE canonical statement in nutritionEngine so the rule can
// never again drift between restatements (unknown sex takes the HIGHER
// 1500 floor; female stays 1200; founder floors untouched).
export function kcalFloorForSex(sex) {
  return engineKcalFloorForSex(sex);
}

// Absolute weekly per-muscle set ceiling used as a last-resort backstop in
// computeVolumeApply when a planned_muscle_volume row carries neither mrv nor
// mav (degenerate/partially-synced data). Without it the apply path fell back
// to +Infinity, leaving that muscle's volume progression uncapped — the one
// line that could let progression run away (plan-progression-logging audit
// 2026-06-16, §2 "ONE residual risk"; PROG-1). Set above any legitimate
// division-scaled MRV (Bikini glutes top out near 30) so it never clips real
// data; it only bites genuinely malformed rows.
export const ABSOLUTE_WEEKLY_SET_CEILING = 30;

/**
 * Compute new nutrition targets for a calorie adjustment.
 *
 * Protein is the priority macro and is held constant. Fat scales with the
 * kcal change but never below the engine's own fat floor, and carbs take the
 * calories that are left, the same order calculateNutritionTargets uses, so
 * the macros add up to the target shown beside them (engine review
 * 2026-12-24, 3.7). A row with no protein or fat figure has no sum to keep:
 * its carbs scale as they always did. When protein and the fat floor alone
 * come to more than the new target, carbs are 0 and the target is that sum:
 * the floors stay and the figure shown is what the macros really add up to
 * (never under the change's own result, so never less protective). The
 * sex-aware floor stops a cut suggestion ever pushing the target below the
 * user's ED safety floor (1500 male, 1200 female/unknown).
 *
 * @param {object} nutrition current targets row (must carry targetKcal)
 * @param {number} change    kcal delta to apply
 * @param {string} [sex]     'male' raises the floor to 1500; anything else 1200
 * @param {number|null} [bodyweightKg] sizes the fat floor (0.5 g per kg, never
 *   under 40 g); unknown leaves the 40 g part of the floor
 * @param {{ leanMassLineKcal?: number|null }} [limits] a weekly reduction that
 *   would land under this line is refused (Option A, 27 Dec 2026): the review
 *   already sized it to stay above, so only a target or a suggestion that has
 *   changed since gets here. The end of a diet break does not pass it.
 * @returns {null | { newKcal: number, targets: object }}
 *   null when there is nothing to apply: no change, no current target
 *   to scale from, or the floor clamps the result back to the current
 *   value (so applying would be a no-op).
 */
export function computeCalorieTargets(nutrition, change, sex, bodyweightKg = null, { leanMassLineKcal = null } = {}) {
  const current = nutrition?.targetKcal;
  if (!change || !current) return null;
  const newKcal = Math.max(kcalFloorForSex(sex), current + change);
  let finalKcal = newKcal;
  if (newKcal === current) return null;
  if (change < 0 && leanMassLineKcal > 0 && newKcal < leanMassLineKcal) return null;
  const ratio = newKcal / current;
  const weight = Number(bodyweightKg);
  const fatG = nutrition.fatG
    ? Math.max(Math.round(nutrition.fatG * ratio), Math.ceil(fatFloorG(weight > 0 ? weight : 0)))
    : (nutrition.fatG ?? null);
  let carbsG = nutrition.carbsG ?? null;
  if (carbsG != null) {
    carbsG = nutrition.proteinG && fatG
      ? Math.max(0, Math.round((newKcal - nutrition.proteinG * 4 - fatG * 9) / 4))
      : Math.round(carbsG * ratio);
    const floorSum = nutrition.proteinG && fatG ? nutrition.proteinG * 4 + fatG * 9 : 0;
    if (floorSum > newKcal) {
      // A reduction that would come out at or above today's target is no reduction.
      if (change < 0 && floorSum >= current) return null;
      finalKcal = floorSum;
    }
  }
  // Spread the existing row first so untouched fields survive the save.
  // saveNutritionTargets writes the whole row, so a targets object that
  // only carried the three changed macros would null out tdee
  // (maintenance), bmr, phase and the rest. Only targetKcal, fat and
  // carbs move; protein is held.
  return {
    newKcal: finalKcal,
    targets: {
      ...nutrition,
      targetKcal: finalKcal,
      proteinG: nutrition.proteinG ?? null,
      fatG,
      carbsG,
    },
  };
}

/**
 * Compute the targets for a diet-break apply: raise a deficit back up to
 * maintenance for the week, holding protein (macros as computeCalorieTargets).
 * Maintenance is the stored `tdee` value (there is no separate
 * maintenanceKcal column).
 *
 * @returns {null | { newKcal: number, targets: object }}
 *   null when there is nothing to apply: no current target, no
 *   maintenance figure to raise to, or already at/above maintenance.
 */
export function computeDietBreakTargets(nutrition, sex, effectiveMaintenanceKcal = undefined, bodyweightKg = null) {
  const current = nutrition?.targetKcal;
  const maintenance = effectiveMaintenanceKcal === undefined
    ? nutrition?.tdee
    : (Number(effectiveMaintenanceKcal) > 0 ? Number(effectiveMaintenanceKcal) : null);
  if (!current || !maintenance) return null;
  if (maintenance <= current) return null;
  return computeCalorieTargets(nutrition, Math.round(maintenance - current), sex, bodyweightKg);
}

// ONE DAILY TRUTH (Campaign 17A, founder law). `MACRO_CYCLE_REST_DAY_CARB_CUT`,
// `computeMacroCycle` (the training-day / rest-day carb split) and
// `computeRefeedDay` (a single day raised to maintenance) used to live here.
// All three are gone. They made a day's calorie and macro target depend on
// which calendar day the athlete trained, and a Volyume athlete trains
// whenever life allows. There is now ONE base daily target; the only thing
// that moves a single day is the athlete's own calorie bank, which they set
// themselves and which holds the weekly total.

// Stage 7 (§3.4, founder order 2026-08-09): the strain-scaled deload
// share. 60% of the achieved peak on a fresh block, stepping down five
// points per strain point to a 40% floor at strain >= 4. The strain
// score is interBlock's recovery_cost_weight (or the persisted weekly
// recovery read mapped by the caller). MONOTONIC by construction:
// greater strain can only make the recovery dose easier or equal, never
// harder (pinned in deload.stage7). An UNREADABLE strain fails CLOSED
// to heavy (Stage 7-8 review #13): the unknown case takes the smallest,
// most protective recovery dose, mirroring the runner's fail-closed
// suppression read — never the lightest cut.
const clampStrainPoints = (strainScore) => {
  const n = typeof strainScore === 'string' && strainScore.trim() !== ''
    ? Number(strainScore) : strainScore;
  const strain = Number.isFinite(n) ? Math.max(0, n) : 4;
  return Math.min(strain, 4);
};

// The share as integer percentage points, so set targets are computed in
// integer maths (review NIT #14: 0.6 - 0.05*3 floats to 0.44999…, which
// rounded a half-set DOWN; peak x pct / 100 keeps round-half-up exact).
export function deloadSharePct(strainScore) {
  return 60 - 5 * clampStrainPoints(strainScore);
}

export function deloadShare(strainScore) {
  return deloadSharePct(strainScore) / 100;
}

// Founder ruling (Stage 7 refinement, 2026-08-09): MEV is a
// productive-training landmark, NOT automatically a recovery-week
// minimum — it must never force a deload UPWARD past the percentage
// dose. The recovery-week floor is half of MEV, never below one set.
export function deloadFloor(mev) {
  return Math.max(1, Math.round((Number.isFinite(mev) ? mev : 0) * 0.5));
}

/**
 * Compute the planned-volume changes for a deload apply. With a context
 * ({ peaks: { [muscle]: achievedWeeklyPeak }, strainScore, strains }) —
 * `strains` optionally per muscle, falling back to the block-level
 * strainScore — each muscle lands at max(deloadFloor, achieved peak x
 * the strain-scaled share): §3.4's personalised deload, anchored to
 * what the muscle actually DID this block rather than a flat floor, and
 * never forced upward by MEV (founder ruling above). The achieved peak
 * is capped at the row's own planned sets before the share applies
 * (review #4): achieved peaks carry half-credit for secondary work
 * while planned rows count direct sets only, so an uncapped peak let a
 * heavily-pressed muscle keep its full row and turn the recovery week
 * into a no-op. Capped, every deload is a genuine cut of the row it
 * lands on. Without context (or for a muscle with no recorded peak)
 * the legacy flat-MEV cut is byte-identical. A deload can only ever
 * reduce a row; rows that would not move are omitted.
 *
 * @returns {Array<{ muscle, plannedSets, mev, mav, mrv }>}
 */
export function computeDeloadVolume(plannedRows, context = null) {
  if (!Array.isArray(plannedRows)) return [];
  const changes = [];
  for (const row of plannedRows) {
    const mev = row.mev ?? 0;
    const current = row.planned_sets ?? 0;
    const peak = context?.peaks?.[row.muscle];
    const strain = context?.strains?.[row.muscle] ?? context?.strainScore;
    const target = Number.isFinite(peak) && peak > 0
      ? Math.max(
        deloadFloor(mev),
        Math.round((Math.min(peak, current) * deloadSharePct(strain)) / 100),
      )
      : mev;
    if (current > target) {
      changes.push({
        muscle: row.muscle,
        plannedSets: target,
        mev: row.mev ?? null,
        mav: row.mav ?? null,
        mrv: row.mrv ?? null,
      });
    }
  }
  return changes;
}

/**
 * Record an adjustment as applied on a coach output object. Returns a
 * new object (does not mutate the input) with:
 *   - appliedAdjustments[key] = { appliedAt, ...details }
 *   - adjustments[key].applied = true (+ details merged), so the
 *     existing render that reads e.g. calories.applied / calories.newKcal
 *     keeps working without change.
 */
export function markApplied(output, key, details = {}) {
  if (!output || !key) return output;
  const appliedAdjustments = { ...(output.appliedAdjustments || {}) };
  appliedAdjustments[key] = { appliedAt: Date.now(), ...details };
  const next = { ...output, appliedAdjustments };
  if (next.adjustments && next.adjustments[key]) {
    next.adjustments = {
      ...next.adjustments,
      [key]: { ...next.adjustments[key], applied: true, ...details },
    };
  }
  return next;
}

/**
 * CAMPAIGN 18 JOB B. Record that the user said no.
 *
 * Kept in its OWN map rather than folded into appliedAdjustments, because a
 * decline is not an apply and `isApplied` must keep meaning exactly what it
 * has always meant. Persisted in the same coach-output row, so it rides the
 * existing sync and restore path with no migration.
 */
export function markDeclined(output, key, details = {}) {
  if (!output || !key) return output;
  const declinedAdjustments = { ...(output.declinedAdjustments || {}) };
  declinedAdjustments[key] = { declinedAt: Date.now(), ...details };
  return { ...output, declinedAdjustments };
}

/** Has this adjustment been explicitly declined? */
export function isDeclined(output, key) {
  if (!output || !key) return false;
  return !!output.declinedAdjustments?.[key];
}

/**
 * Has this adjustment been applied? Reads the appliedAdjustments map
 * first, falling back to the legacy adjustments[key].applied flag.
 */
export function isApplied(output, key) {
  if (!output || !key) return false;
  if (output.appliedAdjustments?.[key]) return true;
  return !!output.adjustments?.[key]?.applied;
}

/**
 * Compute the planned-volume changes for a training volumeDelta apply.
 *
 * Founder decision 2026-05-28: Apply spreads the delta across every
 * trained muscle in the target week's planned volume. Each muscle is
 * clamped to its own [mev, mrv] so a push never exceeds recoverable
 * volume and a pull-back never drops below the minimum effective dose.
 *
 * Takes the raw planned_muscle_volume rows for the target week
 * (snake_case, straight from getPlannedMuscleVolume) and returns only
 * the muscles that actually change, shaped for upsertPlannedMuscleVolume.
 *
 * @returns {Array<{ muscle, plannedSets, mev, mav, mrv }>}
 */
export function computeVolumeApply(plannedRows, volumeDelta, holdMuscles = null, planContext = null) {
  // D219 lane A3 (design 4.10, register D219, founder Q6): for a plan the new
  // planner built (`planContext.facts.version === 2`) the check-in's step is
  // placed by checkinPlacement.planCheckin instead of being added to next
  // week's rows. `plannedRows` are then the block's planned_muscle_volume rows
  // from THIS week on (every week, snake_case as SQLite returns them) and
  // `planContext` is { facts, sessions, weeks: [{ id, index, deload }] (this
  // week first), catalogue?, withheld? }. A hold (volumeDelta 0) and a
  // withheld increase are real steps here: they keep this week's level. The
  // result is the rows to write, each carrying its `mesocycleWeekId` and
  // `weekIndex`, for next week and every later week the level carries into.
  // The calorie floors and every ED path are elsewhere in this file and are
  // untouched. Every other plan takes the path below, byte-identical.
  if (planContext?.facts?.version === 2
    && Array.isArray(planContext.sessions) && Array.isArray(planContext.weeks)) {
    if (!Array.isArray(plannedRows)) return [];
    const heldV2 = holdMuscles instanceof Set
      ? holdMuscles
      : new Set(Array.isArray(holdMuscles) ? holdMuscles : []);
    return planCheckin({
      sessions: planContext.sessions,
      facts: planContext.facts,
      weeks: planContext.weeks,
      rows: plannedRows,
      signal: volumeDelta,
      withheld: planContext.withheld === true,
      held: heldV2,
      catalogue: planContext.catalogue ?? null,
    }).changes;
  }
  if (!Array.isArray(plannedRows) || !volumeDelta) return [];
  const changes = [];
  // CC31 (section 20, per-muscle application): an INCREASE never lands on
  // a held muscle - one under an active capability episode (re-checked by
  // the caller at Apply time, never from the stale proposal) or one the
  // user flagged sore at this week's check-in (PD-7: the structured
  // answer consumed directly, at its own grain). Reductions pass through
  // untouched: the safety direction stays open, and unaffected muscles
  // coach exactly as before.
  const held = holdMuscles instanceof Set
    ? holdMuscles
    : new Set(Array.isArray(holdMuscles) ? holdMuscles : []);
  for (const row of plannedRows) {
    if (volumeDelta > 0 && held.has(row.muscle)) continue;
    const mev = row.mev ?? 0;
    // Hard ceiling for the push. Prefer mrv; fall back to mav, then to the
    // absolute backstop — never +Infinity, so a null-mrv row cannot uncap
    // progression (PROG-1, audit §2).
    const mrv = row.mrv ?? row.mav ?? ABSOLUTE_WEEKLY_SET_CEILING;
    // Campaign 21 temporal finding 7: a non-numeric planned_sets (a corrupt
    // or foreign-client row) used to survive as string concatenation junk in
    // the output. An unusable base holds that row instead - the same
    // fail-closed posture as the landmark guards above.
    const currentRaw = Number(row.planned_sets ?? 0);
    if (!Number.isFinite(currentRaw)) continue;
    const current = currentRaw;
    let next = current + volumeDelta;
    if (next < mev) next = mev;
    if (next > mrv) next = mrv;
    if (next !== current) {
      changes.push({
        muscle: row.muscle,
        plannedSets: next,
        mev: row.mev ?? null,
        mav: row.mav ?? null,
        mrv: row.mrv ?? null,
      });
    }
  }
  return changes;
}

// The legacy multiplier's limits (D338). Week-1 volume under 2 sets is not a baseline to scale from; a block's own
// climb from its starting volume to its peak is under 3 times; and 10 sets of one exercise in a workout is past any
// plan Volyume writes (the planner's own cap is 4 for a compound and 3 for an isolation exercise).
export const LEGACY_MIN_BASELINE_SETS = 2;
export const LEGACY_MAX_FACTOR = 3;
export const LEGACY_MAX_SERVED_SETS = 10;

/**
 * FQ-4 (D96, founder ruling 2026-08-10): the pure allocator that carries the
 * week's PERSISTED per-muscle volume allocation into actual session set
 * counts - the missing link in COACH PROPOSAL → APPLY → PERSISTED TARGET →
 * VOLUME ALLOCATION → SET TARGETS → ACTUAL NEXT SESSION. Until this landed,
 * planned_muscle_volume was display-only: the weekly ramp, the recovery
 * week's per-muscle reductions and every confirmed Apply changed a number no
 * session ever read.
 *
 * Deterministic and identity-safe: each exercise's baseline set count is
 * scaled by (this week's planned sets / the block's week-1 planned sets) for
 * its primary muscle, rounded to the nearest whole set, floored at one
 * working set. A muscle with no row in either week, a zero baseline, or a
 * missing week resolves to factor 1, so legacy blocks and ad-hoc sessions
 * are byte-identical to the pre-wiring behaviour. Nothing here consults the
 * UNAPPLIED coach output: only persisted rows move a session, which is the
 * confirm-then-apply law end-to-end.
 *
 * D219 (design 4.9, register D219 build ruling 1): a plan the new planner
 * built carries `facts.version === 2` in `programmes.plan_facts`. For such a
 * plan the caller passes `planContext` ({ facts, sessions }, built by
 * sessionAdjustments from the plan's routines in rotation order) and the
 * week's sets come from `prescribeWeek` instead of the multiplier above: each
 * muscle's weekly row is shared across its sessions and exercises, never past
 * 4 sets for a compound or 3 for an isolation exercise, in every week of the
 * block. The result is restricted to `exercises` and keeps this function's
 * shape (exerciseId -> sets). Without `planContext`, or with any other
 * version, the multiplier runs exactly as before (byte-identical for every
 * legacy plan).
 *
 * @param {Array<{exerciseId:string, primaryMuscle:string, recommendedSets:number, slotId?:string, cap?:number}>} exercises
 *        `slotId` (v2 only) is the plan slot the exercise occupies today (the
 *        routine exercise row id); without it the slot id is the exerciseId.
 *        `cap` (v2 only) is the most sets this exercise may be served (its own
 *        per-exercise cap, sessionAdjustments.servedSetsCap); the slot's count
 *        is held to it
 * @param {Object<string, number>} weekPlannedByMuscle    this week's planned_sets per muscle
 * @param {Object<string, number>} baselinePlannedByMuscle week-1 planned_sets per muscle
 * @param {?{facts: object, sessions: Array}} [planContext]  the v2 plan context, or null
 * @returns {Object<string, number>} exerciseId -> allocated working-set count
 */
export function computeWeeklySessionAllocation(exercises, weekPlannedByMuscle, baselinePlannedByMuscle, planContext = null) {
  const out = {};
  if (!Array.isArray(exercises)) return out;
  if (planContext?.facts?.version === 2 && Array.isArray(planContext.sessions)) {
    const facts = planContext.facts;
    const { sets } = prescribeWeek({
      sessions: planContext.sessions,
      weekTargets: weekPlannedByMuscle || {},
      facts: { exposureShares: facts.exposureShares, sessionCaps: facts.sessionCaps },
    });
    for (const ex of exercises) {
      const id = ex?.exerciseId;
      if (!id) continue;
      const served = sets[ex?.slotId ?? id];
      if (!(Number.isFinite(served) && served >= 1)) continue;
      // D219 review fix 1 (design 4.12): the slot's sets are served to whichever
      // exercise is in it today, held to THAT exercise's own cap (sessionAdjustments
      // sets `cap`), so a one-off swap to an isolation exercise is never served a
      // compound's 4. No cap given (or none that is a whole number of sets) serves
      // the slot's count as before.
      out[id] = Number.isFinite(ex?.cap) && ex.cap >= 1 ? Math.min(served, ex.cap) : served;
    }
    return out;
  }
  const week = weekPlannedByMuscle || {};
  const base = baselinePlannedByMuscle || {};
  for (const ex of exercises) {
    const id = ex?.exerciseId;
    const sets = Number(ex?.recommendedSets);
    if (!id || !Number.isFinite(sets) || sets < 1) continue;
    const m = ex?.primaryMuscle;
    const w = Number(week[m]);
    const b = Number(base[m]);
    // A ratio means something only against a real week-1 volume. A muscle planned at next to nothing in week 1 (front
    // delts and adductors start at 0, and a good block can make that 1) once turned a later week's 8 into eight times
    // every set: 32 sets of overhead press in one workout. Under LEGACY_MIN_BASELINE_SETS the plan's own sets stand;
    // above it the climb is held to LEGACY_MAX_FACTOR and no exercise is served past LEGACY_MAX_SERVED_SETS (D338).
    const ratio = Number.isFinite(w) && Number.isFinite(b) && b >= LEGACY_MIN_BASELINE_SETS && w > 0 ? w / b : 1;
    const factor = Math.min(ratio, LEGACY_MAX_FACTOR);
    out[id] = Math.min(Math.max(1, Math.round(sets * factor)), Math.max(sets, LEGACY_MAX_SERVED_SETS));
  }
  return out;
}
