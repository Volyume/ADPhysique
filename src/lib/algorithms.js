// All 10 hypertrophy algorithms, pure functions, no side effects

import {
  SESSION_REASON_CODES,
  SESSION_SHOWN_CODES,
  CHECKIN_MUSCLE_MAP,
  getSessionAdjustmentMessage,
} from './whyThisTemplates';
// C12: DST-safe local calendar helpers. Both modules are import-free, so
// there is no cycle. Plateau time claims are made in LOCAL weeks and days,
// never by dividing milliseconds by a week constant.
import { localWeekStartMs } from './dayKey';
// LOC-872 (F-165): the record labels are written by the app's one set writer
// (a figure, a no-break space, its unit; the multiplication sign). Display
// text only: every numeric field of a record is unchanged. `kg`/`kgByReps`
// apply no conversion; detectPR's weights are already in the gym unit `units`.
import { kg as formatKg, kgByReps } from './format';
import { localDaysElapsed } from './mesocycle';
// D219 (design 5.3, lane A5): the deload check's over pass reads the ONE band
// function. plan/bands.js imports only plan/science.js, so there is no cycle.
import { BAND, ROLE, bandFor } from './plan/bands';
import { setsSince } from './recordsResets';
import { painAndSorenessPersist, lighterWeekLine } from './bestCoach/trainingEvidence';

// Weekly set landmarks per muscle group. Single source of truth, imported by planEngine too.
//
// mv  = maintenance volume: minimum to prevent detraining between blocks
// mev = minimum effective volume: minimum to make meaningful progress
// mav = maximum adaptive volume: productive sweet spot before recovery cost rises
// mrv = maximum recoverable volume: hard ceiling before accumulated fatigue impairs recovery
//
// These are population starting points, not precise prescriptions.
// computeAdaptiveLandmarks() personalises them from session feedback after 3+ data points.
// Label them as "starting range" in user-facing copy, not as objective fact.
export const VOLUME_LANDMARKS = {
  chest:       { mv: 4,  mev: 6,  mav: 14, mrv: 22 },
  back:        { mv: 8,  mev: 10, mav: 16, mrv: 25 },
  // Front/rear delts, triceps, biceps, forearms and traps all receive large
  // INDIRECT volume from compound work (pressing, rows, deads/shrugs/curls) and
  // recover well. The tracker credits indirect sets at 0.5 each, so a direct-only
  // ceiling flagged these muscles "too much" too early (volume-landmark audit
  // 2026-06-05). Their mav/mrv now reflect total (direct + indirect) recovery
  // capacity. The plan GENERATOR keeps its conservative programming ceilings via
  // GENERATOR_LANDMARK_OVERRIDES, so what we program is unchanged; only how we
  // judge adequacy on the heatmap moved.
  front_delts: { mv: 0,  mev: 0,  mav: 8,  mrv: 14 },
  side_delts:  { mv: 0,  mev: 8,  mav: 16, mrv: 26 },
  rear_delts:  { mv: 0,  mev: 6,  mav: 16, mrv: 24 },
  biceps:      { mv: 5,  mev: 6,  mav: 14, mrv: 22 },
  triceps:     { mv: 4,  mev: 6,  mav: 14, mrv: 22 },
  forearms:    { mv: 2,  mev: 4,  mav: 16, mrv: 22 },
  quads:       { mv: 6,  mev: 8,  mav: 14, mrv: 20 },
  hamstrings:  { mv: 4,  mev: 6,  mav: 14, mrv: 20 },
  // Glute ceiling raised for the physique divisions (coach-plan audit
  // 2026-06-01): Bikini/Wellness/Figure work glutes at 16-22+ sets, so the
  // mrv must support it. computeLandmarks reads mev/mrv, so mrv is the binding
  // change; mav is kept consistent for the algorithms.js consumers.
  glutes:      { mv: 0,  mev: 4,  mav: 14, mrv: 22 },
  // Adductors (inner thigh) are a distinct target (founder decision,
  // docs/audit/volyume-exercise-audit-2026-05-30). mev is 0 so a user who
  // never directly trains them is not flagged as having a lagging muscle;
  // direct adductor work counts towards mav/mrv once it is logged.
  adductors:   { mv: 0,  mev: 0,  mav: 10, mrv: 14 },
  calves:      { mv: 6,  mev: 8,  mav: 14, mrv: 20 },
  abs:         { mv: 0,  mev: 4,  mav: 16, mrv: 25 },
  traps:       { mv: 0,  mev: 4,  mav: 14, mrv: 24 },
  neck:        { mv: 0,  mev: 2,  mav: 8,  mrv: 12 },
  tibialis:    { mv: 0,  mev: 2,  mav: 8,  mrv: 12 },
};

export const MUSCLE_DISPLAY_NAMES = {
  chest: 'Chest',
  back: 'Back',
  front_delts: 'Front delts',
  side_delts: 'Side delts',
  rear_delts: 'Rear delts',
  biceps: 'Biceps',
  triceps: 'Triceps',
  forearms: 'Forearms',
  quads: 'Quads',
  hamstrings: 'Hamstrings',
  glutes: 'Glutes',
  adductors: 'Adductors',
  calves: 'Calves',
  abs: 'Abs',
  traps: 'Traps',
  neck: 'Neck',
  tibialis: 'Tibialis',
};

// One statement of how a muscle key is SPOKEN (D95, AUDIT-DUPLICATES D-4).
// interBlock.js, blockExplain.js and divisionDiff.js each carried a private
// copy of this body; all three returned the same string for every canonical
// key, for 'shoulders', and for any other snake_case key, so this is their
// behaviour rather than a new one. An unknown key is humanised rather than
// leaked raw, because a custom_exercises row synced from an older or foreign
// client can carry an arbitrary primary_muscle string. A missing key falls
// back to the calm generic word, which was the most defensive of the three
// bodies (the other two returned an empty label or threw). Note this is NOT
// the `muscleDisplayName(m)` convention used elsewhere in this file
// and in the insights/copy modules, which deliberately leaks the raw key.
export function muscleDisplayName(muscleKey) {
  const key = String(muscleKey || 'muscle');
  const known = MUSCLE_DISPLAY_NAMES[key];
  if (known) return known;
  const spaced = key.replace(/_/g, ' ');
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

// Algorithm 4: 1RM Ensemble Calculator
// The rep count above which the estimate stops rising: calculate1RM's own clamp.
const E1RM_REP_CLAMP = 20;
export function calculate1RM(weight, reps) {
  // CALC-2: coerce first so a NUMERIC string ("5") still computes, while a
  // non-numeric one ("abc") becomes NaN and is guarded. The old guard let a
  // non-numeric reps through and returned NaN (breaking PR detection); a naive
  // Number.isFinite guard would have wrongly rejected the numeric-string case.
  const w = Number(weight);
  const reps0 = Number(reps);
  if (!Number.isFinite(w) || w <= 0 || !Number.isFinite(reps0) || reps0 < 1) {
    return Number.isFinite(w) && w > 0 ? w : 0;
  }
  if (reps0 === 1) return w;

  // 1RM estimators lose validity past ~12-15 reps, and Brzycki's denominator
  // runs towards its pole as reps climb, so a 25-30 rep set used to return a
  // wildly inflated estimate (≈5x the weight at 30 reps) that fired spurious
  // 1RM PRs. Clamp the rep count the formula sees at 20: above that we plateau
  // at the 20-rep estimate rather than extrapolate into nonsense. (A2-040.)
  const r = Math.min(reps0, 20);
  const epley = w * (1 + r / 30);
  const brzycki = w / (1.0278 - 0.0278 * r);

  // C10L (founder ruling): the 20-rep clamp already conceded that high-rep
  // 1RM prediction loses fidelity, but between 11 and 20 reps Brzycki still
  // carried HALF the weight, so the estimate inherited more and more of that
  // inflation on the way to the clamp. A lighter high-rep set could then
  // manufacture an Est. max PR, a steeper block e1RM slope and (since C10G
  // wired the slope into runWeeklyCoach) stronger weekly performance
  // evidence than its quality warranted. Above 10 reps the estimate is now
  // Epley alone.
  //
  // Why this is the minimal correction rather than a new model: at 10 reps
  // the two estimators have all but converged (Epley 1.3333x load, Brzycki
  // 1.3337x - 0.03% apart), so dropping Brzycki ABOVE 10 introduces no
  // downward step. Epley(11) = 1.3667x still exceeds the blended 10-rep
  // 1.3335x, the whole 1-10 range is untouched, high-rep progress stays
  // measurable, and no new published-named formula is claimed. No
  // sex-specific, exercise-specific, bodyweight, RIR or velocity term is
  // introduced; that would be a different modelling project.
  if (r <= 10) return epley * 0.6 + brzycki * 0.4;
  return epley;
}

// Algorithm 9: Tonnage
//
// `exerciseTypeById` (optional) maps exerciseId -> exercise_type. The new
// exercise_type axis lets 'distance'/'duration' sets reuse the weight column
// to store metres (and reps for seconds), so weight × reps for those is NOT
// kilograms of load — counting it would inflate tonnage with garbage. When the
// map is supplied we exclude 'distance' and 'duration' sets; 'weight_reps' and
// 'weighted_bodyweight' are real load and counted, 'reps_only' carries weight 0
// so contributes 0 anyway. The map is optional and the default for an unknown /
// absent type is 'weight_reps' (counted), so existing callers that pass no map
// keep byte-identical behaviour.
const NON_LOAD_EXERCISE_TYPES = new Set(['distance', 'duration']);

// D107-2 load semantics (LOAD-SEMANTICS-SPEC): what the entered weight
// number MEANS per exercise. `loadSemanticsById` (optional) maps
// exerciseId -> load_semantics; absent map or unknown id reads 'total',
// which is byte-identical to the pre-semantics behaviour.
//   per_hand: the entered weight is ONE of two implements, so real load per
//     rep is weight x 2.
//   assisted: the entered weight is the machine's ASSISTANCE, not load.
//     EXCLUDED from tonnage entirely - counting bodyweight minus assistance
//     would pull the user's bodyweight into training analytics, which is
//     ED-adjacent and out (spec v1 law; any change is a founder question).
//   added_bodyweight: external addition only, counted as entered (the
//     bodyweight component is deliberately NOT estimated - same law).
export function loadMultiplierFor(semantics) {
  if (semantics === 'per_hand') return 2;
  if (semantics === 'assisted') return 0;
  return 1;
}

/** Build the exerciseId -> load_semantics map from any exercise list. */
export function buildLoadSemanticsById(exercises) {
  const out = {};
  for (const e of exercises ?? []) {
    if (e?.id) out[e.id] = e.loadSemantics ?? e.load_semantics ?? 'total';
  }
  return out;
}

/**
 * D218 (founder order 2026-10-03, "ensure all exercises are logged and
 * reported correct after the workout ends"): the exercise a logged set
 * belongs to, from either a plain `{ [exerciseId]: row }` map (the historical
 * shape) or the shared exercise lookup (src/lib/exercise/lookup.js), which
 * also answers a soft-deleted custom exercise, a retired id (with its
 * survivor) and an unknown id (by the set's own name snapshot). Duck-typed so
 * this pure module never imports the corpus.
 */
export function exerciseForSet(mapOrLookup, set) {
  if (!mapOrLookup || !set) return null;
  if (typeof mapOrLookup.resolve === 'function') return mapOrLookup.resolve(set) ?? null;
  const id = set.exerciseId || set.exercise_id;
  return mapOrLookup[id] ?? null;
}

/**
 * D218 (audit F-9, F-12, F-13, F-14): the one gate for every READER that turns
 * logged sets into an estimated max or a best lift after the workout (the
 * weekly record count, the best lift of the week, Lift Progress, Exercise
 * Detail's records, the recaps), so none of them can credit a set the live
 * record detector (detectPR) would refuse:
 *  - isE1rmEligibleRow: warm-ups, myo-reps, rest-pause and explosive rows out;
 *  - a weight-and-reps schema: distance and duration store metres and
 *    seconds in these columns, and a reps-only set carries no load;
 *  - not an assistance machine: the entered number is the help, so an
 *    estimate on it reads more help as a bigger lift (D107-2; detectPR
 *    judges assisted work in its own branch, by less assistance);
 *  - a real load and real reps.
 */
export function isEstimatedMaxRow(set, exerciseType = 'weight_reps', loadSemantics = 'total') {
  if (!set || !isE1rmEligibleRow(set)) return false;
  const type = exerciseType ?? 'weight_reps';
  if (type !== 'weight_reps' && type !== 'weighted_bodyweight') return false;
  if (loadSemantics === 'assisted') return false;
  const weight = Number(set.weight) || 0;
  const reps = Number(set.actualReps ?? set.actual_reps ?? set.reps) || 0;
  return weight > 0 && reps > 0;
}

export function calculateTonnage(sets, exerciseTypeById = null, loadSemanticsById = null) {
  return sets.reduce((total, s) => {
    if (isHardSet(s) && isLoadBearingSet(s, exerciseTypeById)) {
      const id = s.exerciseId ?? s.exercise_id;
      const mult = loadSemanticsById ? loadMultiplierFor(loadSemanticsById[id]) : 1;
      total += (s.weight || 0) * (s.actualReps || s.actual_reps || 0) * mult;
    }
    return total;
  }, 0);
}

// True unless the set's exercise is a non-load (distance/duration) type, which
// repurposes the weight/reps columns for metres/seconds. Unknown or absent type
// defaults to load-bearing (weight_reps) so behaviour is unchanged without a map.
function isLoadBearingSet(set, exerciseTypeById) {
  if (!exerciseTypeById) return true;
  const id = set.exerciseId ?? set.exercise_id;
  const type = exerciseTypeById[id];
  return !NON_LOAD_EXERCISE_TYPES.has(type);
}

// Summarise a finished workout's logged sets. totalSets counts every set
// (incl. warm-ups); workingSetCount excludes only warm-ups; tonnage is also
// over non-warm-up sets. NOTE: isHardSet excludes warm-ups ONLY, so a dropset
// counts as a full working set and its tonnage is included. (Whether a
// dropset should count as a whole set is a separate product decision; this
// documents the current behaviour rather than the earlier comment which
// wrongly claimed dropsets were excluded.) The finish flow feeds this the
// actual workout_sets from the DB, so sets logged on an exercise later
// swapped out or removed still count towards the total (WK-2), instead of the
// in-memory exercise list which drops them. Tolerant of camelCase (in-memory)
// and snake_case (DB row) set_type.
export function summariseWorkoutSets(sets, { exerciseTypeById = null, loadSemanticsById = null } = {}) {
  const list = Array.isArray(sets) ? sets : [];
  const workingSetCount = list.filter(s => (s.setType ?? s.set_type) !== 'warmup').length;
  return {
    totalSets: list.length,
    workingSetCount,
    tonnage: calculateTonnage(list, exerciseTypeById, loadSemanticsById),
  };
}

function isHardSet(set) {
  const setType = set.setType || set.set_type || 'straight';
  return setType !== 'warmup';
}

// Shared per-set muscle allocation. ONE place decides how a logged set's
// exercise distributes working-set credit across muscles, so the heatmap
// tiles (calculateWeeklyVolume) and the trend chart (getWeeklyVolumeByMuscle
// in database.js) can never disagree on "weekly sets for muscle X". Returns
// [{ muscle, sets, role }]: the primary muscle at 1.0, each secondary at its
// contribution (default 0.5). Legacy 'shoulders' normalises to side_delts as
// a primary and front_delts as a secondary (preserved behaviour).
export function allocateExerciseVolume(exercise) {
  const out = [];
  if (!exercise) return out;

  let primary = (exercise.primaryMuscle || exercise.primary_muscle || '').toLowerCase();
  if (primary === 'shoulders') primary = 'side_delts';
  if (primary) out.push({ muscle: primary, sets: 1, role: 'primary' });

  let secondaryMuscles = Array.isArray(exercise.secondaryMuscles) ? exercise.secondaryMuscles : null;
  if (!secondaryMuscles) {
    if (typeof exercise.secondary_muscles === 'string') {
      try { secondaryMuscles = JSON.parse(exercise.secondary_muscles); }
      catch (_) { secondaryMuscles = []; }
    } else if (Array.isArray(exercise.secondary_muscles)) {
      secondaryMuscles = exercise.secondary_muscles;
    } else {
      secondaryMuscles = [];
    }
  }
  if (!Array.isArray(secondaryMuscles)) secondaryMuscles = [];

  for (const sec of secondaryMuscles) {
    let muscle = sec && typeof sec === 'object' ? sec.muscle : sec;
    if (typeof muscle !== 'string' || !muscle) continue;
    muscle = muscle.toLowerCase();
    if (muscle === 'shoulders') muscle = 'front_delts';
    const contribution = (sec && typeof sec === 'object' ? sec.contribution : undefined) ?? 0.5;
    out.push({ muscle, sets: contribution, role: 'secondary' });
  }
  return out;
}

// Algorithm 1: Weekly Volume Tracking Per Muscle
export function calculateWeeklyVolume(sets, exerciseMap = {}) {
  const volumeByMuscle = {};

  for (const set of sets) {
    if (!isHardSet(set)) continue;
    // EL-7: a ballistic set is not hypertrophy evidence and never counts
    // toward per-muscle set volume; a circuit set (real loaded working
    // sets) still does, exactly like an ordinary set.
    if (isBallisticEvidenceRow(set)) continue;

    const exercise = exerciseForSet(exerciseMap, set);
    if (!exercise) continue;

    const reps = set.actualReps || set.actual_reps || 0;
    const tonnage = (set.weight || 0) * reps;

    for (const { muscle, sets: contribution, role } of allocateExerciseVolume(exercise)) {
      if (!muscle) continue;
      if (!volumeByMuscle[muscle]) {
        volumeByMuscle[muscle] = { workingSets: 0, reps: 0, tonnage: 0 };
      }
      volumeByMuscle[muscle].workingSets += contribution;
      // Reps and tonnage are attributed to the muscle the load directly
      // trains (the primary), not to synergists.
      if (role === 'primary') {
        volumeByMuscle[muscle].reps += reps;
        volumeByMuscle[muscle].tonnage += tonnage;
      }
    }
  }

  return volumeByMuscle;
}

/**
 * EL-7 / A7 (docs/final-certification-2026-09-05/04-TRAINING-STYLES.md):
 * calculateWeeklyVolume silently DROPS every ballistic set, so a swing-heavy
 * week reads as barely trained. Advice must never be built on evidence the
 * engine has deliberately excluded, so consumers need a way to see what was
 * dropped. This is a pure, additive companion read: the same inputs and the
 * same allocation as calculateWeeklyVolume, counting ONLY the sets it skipped
 * for evidence class. calculateWeeklyVolume's own output is untouched.
 *
 * Plain 'circuit' sets are NOT counted here: EL-7 rules that a circuit set
 * COUNTS toward per-muscle volume (real loaded working sets), so nothing was
 * excluded for it. 'circuit_ballistic' is ballistic and is counted.
 *
 * @param {Array} sets - logged sets, same shape calculateWeeklyVolume takes
 * @param {Object} exerciseMap - { [exerciseId]: exercise }
 * @returns {Object} { [muscle]: { excludedSets: number } } where excludedSets
 *   is the allocation-weighted count (primary 1.0, each secondary at its
 *   contribution), matching how the volume read would have credited them.
 *   Muscles with nothing excluded are absent.
 */
export function calculateExcludedWeeklyVolume(sets, exerciseMap = {}) {
  const excludedByMuscle = {};
  if (!Array.isArray(sets)) return excludedByMuscle;

  for (const set of sets) {
    if (!set || typeof set !== 'object') continue;
    if (!isHardSet(set)) continue;
    if (!isBallisticEvidenceRow(set)) continue;

    const exercise = exerciseForSet(exerciseMap, set);
    if (!exercise) continue;

    for (const { muscle, sets: contribution } of allocateExerciseVolume(exercise)) {
      if (!muscle) continue;
      if (!excludedByMuscle[muscle]) excludedByMuscle[muscle] = { excludedSets: 0 };
      excludedByMuscle[muscle].excludedSets += contribution;
    }
  }

  return excludedByMuscle;
}

// Default load increment for a progression step. Gym weight is stored in the
// user's display unit (kg|lbs) and is never converted, so the jump has to match
// the plates that unit actually comes in: 2.5/1.25 kg, or 5/2.5 lb. This mirrors
// the `units === 'lbs' ? 5 : 2.5` convention already used in ActiveWorkoutScreen.
// A custom per-exercise increment (incrementKg) overrides this where supplied.
// (A2-043: before this, lbs users got kg-sized jumps with an lbs label.)
export function defaultIncrement(weight, units = 'kg', category = 'compound') {
  if (units === 'lbs') {
    if (category === 'isolation') return weight >= 45 ? 2.5 : 1.25;
    if (category === 'accessory') return weight >= 90 ? 2.5 : 1.25;
    return weight >= 135 ? 5 : 2.5; // compound
  }
  if (category === 'isolation') return weight >= 20 ? 1 : 0.5;
  if (category === 'accessory') return weight >= 40 ? 1.25 : 0.75;
  return weight >= 60 ? 2.5 : 1.25; // compound
}

// getProgressionSuggestion (Algorithm 2, Double Progression Suggestion) and
// computeSetTargets (per-set next-session targets) were RETIRED in Campaign
// 20 Phase 2 Stage 12 (docs/live-prescription-campaign-20-2026-08-16/
// CAMPAIGN-20-PHASE-1-DESIGN.md §3, authorities #1 and #4). Both had zero
// production callers by this point (getProgressionSuggestion always did;
// computeSetTargets lost its last caller when ActiveWorkoutScreen.js was
// wired through the resolver in the prior commit). Their laws now live in
// src/lib/livePrescription.js:
//   - computeSetTargets' double-progression core, FQ-3 effort gate, 5% cap,
//     consecutive-miss rule, layoff handling and anchor pass -> the
//     top-set-framed nextSessionOpeningLoad (Law E amends the flat-raise
//     anchor to be back-off-aware);
//   - getProgressionSuggestion's CALC-5 bodyweight-never-loads guard (the
//     old FR-C4-4 pin) -> migrated onto the resolver tests, see
//     src/lib/__tests__/livePrescription.test.js "CALC-5 / FR-C4-4" describe.
//     FR-C4-4 is fully closed: the guard is the resolver's own
//     prevWeight > 0 check, not a borrowed comment.
// See src/lib/__tests__/livePrescription.fq3.test.js (renamed from
// computeSetTargets.fq3.test.js) for the re-anchored FQ-3 law pin.

// Algorithm 3: PR Detection
/**
 * C6 P11-1 (D97-18): rows whose actual_reps is NOT a rep count are
 * ineligible for estimated-max records. A cluster commit (myo-reps /
 * rest-pause) stores the SUM of every effort in one row, so Epley on it
 * fabricates a huge estimate from a light load (50kg x "27" out-scores a
 * genuine 62.5kg x 6) and the inflated value then owns the records wall
 * for months. Warm-ups were already excluded by callers; this is the
 * shared eligibility read for every e1RM surface. High-rep fidelity for
 * ORDINARY sets is a separate founder question and is NOT touched here.
 */
export function isE1rmEligibleRow(row) {
  const t = row?.setType ?? row?.set_type ?? 'straight';
  if (t === 'warmup' || t === 'myo_reps' || t === 'rest_pause') return false;
  // EL-7 (docs/exercise-library-expansion-2026-09-05/05-DECISIONS.md): a
  // ballistic set (light load, high reps, non-maximal effort) is not a
  // strength-effort row - Epley on it fabricates an e1RM exactly as a
  // cluster row's summed reps did (C6 P11-1). 'circuit_ballistic' is
  // caught by the substring check too; a plain 'circuit' row stays
  // eligible here so PR detection (below) still counts a circuit set.
  const ec = row?.evidenceClass ?? row?.evidence_class ?? null;
  if (typeof ec === 'string' && ec.includes('ballistic')) return false;
  return true;
}

/**
 * EL-7: e1RM-eligible AND not a circuit set. Circuit sets ARE PR-eligible
 * (isE1rmEligibleRow above; a PR is a PR, CAP-14 precedent) but must NOT
 * feed trend/plateau detection - the deferredToManual/constrained skip
 * precedent, judging nothing, teaching nothing. Use this instead of
 * isE1rmEligibleRow anywhere that reads TREND (detectPlateau,
 * detectProgressionConsistency), never for PR detection itself.
 */
export function isTrendEligibleRow(row) {
  if (!isE1rmEligibleRow(row)) return false;
  const ec = row?.evidenceClass ?? row?.evidence_class ?? null;
  return ec !== 'circuit';
}

/** EL-7: true for 'ballistic' or 'circuit_ballistic'; false for everything else. */
export function isBallisticEvidenceRow(row) {
  const ec = row?.evidenceClass ?? row?.evidence_class ?? null;
  return typeof ec === 'string' && ec.includes('ballistic');
}

/** A load this many times the next heaviest ever done is a slip of the finger (a 100 typed as 1,000), not a lift. */
export const MISTYPED_LOAD_FACTOR = 3;

/**
 * PURE. The sets a record is judged against, without mistyped loads (engine
 * review 2026-12-24, 4.7): up to three sets that stand more than three times
 * above every other weight done on the exercise, with at least three sets below
 * them. One such set blocked every later record until a reset. Only the
 * comparison changes: the stored sets are untouched. An assistance machine is
 * left alone (there a big number is the easy end and never sets the bar).
 */
export function withoutMistypedLoads(sets, exercise = null) {
  if (!Array.isArray(sets) || sets.length < 4) return sets;
  if ((exercise?.loadSemantics ?? exercise?.load_semantics) === 'assisted') return sets;
  const kg = sets.map((s) => Number(s?.weight) || 0).filter((w) => w > 0).sort((a, b) => b - a);
  for (let above = Math.min(3, kg.length - 3); above >= 1; above -= 1) {
    if (kg[above - 1] > kg[above] * MISTYPED_LOAD_FACTOR) {
      const ceiling = kg[above];
      return sets.filter((s) => !((Number(s?.weight) || 0) > ceiling));
    }
  }
  return sets;
}

// LOC-960 (D11): `opts.floorMs` is the personal-record reset floor
// (recordsResets.recordsFloor). Sets logged before it are not compared
// against, so the next eligible set after a reset is judged on its own. Only
// the comparison set changes: the maths, the eligibility and the three record
// types are untouched, and no stored set is read, edited or deleted.
//
// Most reps at a weight (owner, 24 Dec 2026): real only when that many reps were
// never done at that weight or any harder one (heavier, or less assistance), and
// only when the weight was lifted in an EARLIER workout: a set never earns it by
// beating just this workout's own earlier sets. Rows of the set's own workout are
// told by `newSet.workoutId`; without it every row counts as an earlier workout.
function mostRepsAtWeightBar(rows, newSet, weight, { assisted = false } = {}) {
  const today = newSet?.workoutId ?? newSet?.workout_id ?? null;
  const loadOf = (s) => Number(s.weight) || 0;
  const maxReps = (list) => list.reduce((best, s) => Math.max(best, s.actualReps || s.actual_reps || 0), 0);
  const atWeight = rows.filter((s) => Math.abs(loadOf(s) - weight) < 0.1);
  const harder = rows.filter((s) => (assisted ? loadOf(s) < weight : loadOf(s) > weight));
  const earlier = today == null ? atWeight : atWeight.filter((s) => (s.workoutId ?? s.workout_id ?? null) !== today);
  if (maxReps(earlier) === 0) return null;
  // `previous` is the best on record at this weight, today's sets included (founder ruling 2026-08-23).
  const previous = maxReps(atWeight);
  return { previous, toBeat: Math.max(previous, maxReps(harder)) };
}

export function detectPR(newSet, historicalSets, exercise, units = 'kg', opts = null) {
  const prs = [];
  historicalSets = withoutMistypedLoads(setsSince(historicalSets, opts?.floorMs), exercise);
  const weight = newSet.weight || 0;
  const reps = newSet.actualReps || newSet.actual_reps || 0;

  const semantics = exercise?.loadSemantics ?? exercise?.load_semantics ?? 'total';
  // Review 3.14: on an assistance machine 0 is no help at all, the best there is; empty stays unknown.
  const isRealAssistance = (w) => w != null && w !== '' && Number(w) >= 0;
  if (!reps || (semantics === 'assisted' ? !isRealAssistance(newSet.weight) : !weight)) return prs;
  // C6 P11-1 (D97-18): a cluster row can neither set nor seed an
  // estimated-max record - its rep count is a sum of efforts.
  if (!isE1rmEligibleRow(newSet)) return prs;

  // D107-2 load semantics: on an assistance machine the entered weight is
  // the ASSISTANCE, so every ordinary comparison INVERTS - less is
  // stronger. Handled in its own branch: Epley on an assistance number is
  // meaningless (no 1RM estimate), heavier assistance is never progress
  // (no heaviest-weight record), and the two records that DO make sense
  // are lower assistance at no fewer reps, and more reps at the same
  // assistance. per_hand and added_bodyweight compare like with like on
  // the entered number and fall through unchanged.
  if (semantics === 'assisted') {
    const eligible = historicalSets.filter(
      s => isRealAssistance(s.weight) && (s.actualReps || s.actual_reps || 0) > 0,
    );
    if (!eligible.length) return prs;
    const lowestAssistance = eligible.reduce(
      (best, s) => Math.min(best, Number(s.weight)), Infinity,
    );
    const repsAtLowest = eligible
      .filter(s => Math.abs((s.weight || 0) - lowestAssistance) < 0.1)
      .reduce((best, s) => Math.max(best, s.actualReps || s.actual_reps || 0), 0);
    if (weight < lowestAssistance - 0.001 && reps >= repsAtLowest) {
      prs.push({
        type: 'least_assistance',
        weight,
        value: weight,
        previousValue: lowestAssistance,
        reps,
        label: `New best: ${kgByReps(weight, `${reps} reps`, { units, assisted: true })}`,
      });
    }
    const repsBar = mostRepsAtWeightBar(eligible, newSet, weight, { assisted: true });
    if (repsBar && reps > repsBar.toBeat) {
      prs.push({
        type: 'most_reps_at_weight',
        weight,
        value: reps,
        previousValue: repsBar.previous,
        reps,
        label: `Most reps at ${formatKg(weight, { units })} assistance: ${reps} reps`,
      });
    }
    return prs;
  }

  const new1RM = calculate1RM(weight, reps);

  const best1RM = historicalSets.reduce((best, s) => {
    if (!isE1rmEligibleRow(s)) return best;
    const est = calculate1RM(s.weight || 0, s.actualReps || s.actual_reps || 0);
    return est > best ? est : best;
  }, 0);

  if (best1RM > 0 && new1RM > best1RM * 1.001) {
    prs.push({
      type: '1rm_estimate',
      value: new1RM,
      previousValue: best1RM,            // for "+X% vs previous" copy
      reps,
      weight,
      label: `New estimated max: ${formatKg(new1RM, { units, maxDp: 1 })}`,
    });
  }

  // EL-7 (LOC-970 sweep): a ballistic set is not a strength effort, so a past one never sets the bar for a heaviest
  // weight or a rep count either (it already could not feed an estimated max above). The Records tab leaves
  // ballistic rows out of every record, so the banner and the tab judge the same history.
  const strengthSets = historicalSets.filter((s) => !isBallisticEvidenceRow(s));
  const heaviestEver = strengthSets.reduce(
    (best, s) => ((s.weight || 0) > best ? s.weight || 0 : best),
    0,
  );
  // LOC-860 (F-177): a heavier weight is a record only if it is not a lesser
  // effort than the set it beats: the reps must at least match the best reps
  // done at the previous heaviest weight. A heavier single after a heavy set of
  // eight was celebrated as "Heaviest weight" with nothing behind it; that set
  // can still earn the estimated-max or most-reps record on its own merit.
  // With no history there is no previous heaviest set, so nothing to match
  // (the logger routes the first set on record to the quiet "first lift").
  const repsAtHeaviest = heaviestEver > 0
    ? strengthSets
      .filter(s => Math.abs((s.weight || 0) - heaviestEver) < 0.1)
      .reduce((best, s) => Math.max(best, s.actualReps || s.actual_reps || 0), 0)
    : 0;
  if (weight > heaviestEver && reps >= repsAtHeaviest) {
    prs.push({
      type: 'heaviest_weight',
      weight,
      value: weight,
      previousValue: heaviestEver > 0 ? heaviestEver : null,
      reps,
      label: `New heaviest weight: ${kgByReps(weight, `${reps} reps`, { units })}`,
    });
  }

  const repsBar = mostRepsAtWeightBar(strengthSets, newSet, weight);
  if (repsBar && reps > repsBar.toBeat) {
    prs.push({
      type: 'most_reps_at_weight',
      weight,
      value: reps,                       // the metric here is reps, not weight
      previousValue: repsBar.previous,
      reps,
      label: `Most reps at ${formatKg(weight, { units })}: ${reps} reps`,
    });
  }

  return prs;
}

/**
 * Every record one set breaks, as the logger and the Records tab name them (LOC-1167): detectPR's records, unchanged
 * and first, then up to two COMPANION records for figures the Records tab holds that a record-breaking set can move
 * without any detectPR type naming them:
 *  - `heaviest_lift` (not assisted): a heavier weight at any reps that detectPR did not name (F-177), or a tie at the
 *    heaviest weight with more reps. The Heaviest lift card is the heaviest
 *    weight, then the most reps at it (exerciseHistory.pickHeaviest: not failed, not ballistic, after the reset floor,
 *    myo-reps and rest-pause rows included), so it changes though the heaviest WEIGHT did not.
 *  - `best_weight_at_reps`: the set's own row in the rep table (a first set at a rep count makes the row, previousValue
 *    null). The comparison is exerciseHistory.repRecords itself, the function that draws the table, so the row the
 *    banner names and the row the table moves cannot disagree (not failed, myo-reps and rest-pause out, whole reps,
 *    after the floor). On an assisted exercise less assistance is better and the record carries `assisted: true`.
 * A companion is a record in its own right (CEO ruling B, LOC-1167 comment 7d2e55bb: a set that moves a Records figure
 * has broken that record, celebrated by detectPR or not), so it is returned even when detectPR reported nothing. Each
 * carries `companion: true`; detectPR's records, when there are any, stay first so prs[0] is still the headline, and
 * bestPRPerExercise ranks a companion below every detectPR type. A set the Records tab would not count at all (no
 * weight or reps, a cluster or ballistic row, no history since the floor) returns []. detectPR itself is untouched.
 */
export function detectSetRecords(newSet, historicalSets, exercise, units = 'kg', opts = null) {
  const out = detectSetRecordsAll(newSet, historicalSets, exercise, units, opts);
  // `celebratedOnly` (the logger's celebration paths and the pre-set record line): a set the Records tab moves but
  // detectPR does not celebrate (F-177: a heavier set for fewer reps is no "personal best") stays quiet there. The
  // Records tab itself reads the whole list.
  return opts?.celebratedOnly && !out.some((p) => !p.companion) ? [] : out;
}

function detectSetRecordsAll(newSet, loggedSets, exercise, units, opts) {
  const historicalSets = withoutMistypedLoads(loggedSets, exercise);
  const prs = detectPR(newSet, historicalSets, exercise, units, opts);
  const assisted = (exercise?.loadSemantics ?? exercise?.load_semantics ?? 'total') === 'assisted';
  const weight = newSet.weight || 0;
  const reps = newSet.actualReps || newSet.actual_reps || 0;
  if (!weight || !reps || !isE1rmEligibleRow(newSet) || setsSince(historicalSets, opts?.floorMs).length === 0) return prs;
  const repsOf = (s) => s.actualReps || s.actual_reps || 0;
  const out = prs.slice();
  if (!assisted) {
    // pickHeaviest's rows: the floor, ballistic and failed rows out.
    const isFailed = (s) => { const f = s.failed ?? s.isFailed ?? s.is_failed; return f === true || Number(f) === 1; };
    const strengthSets = setsSince(historicalSets, opts?.floorMs).filter(s => !isBallisticEvidenceRow(s) && !isFailed(s));
    const heaviestEver = strengthSets.reduce((best, s) => ((s.weight || 0) > best ? s.weight || 0 : best), 0);
    // Exact comparisons, as pickHeaviest makes them (a heavier weight wins at any reps, then more reps at the same weight).
    const repsAtHeaviest = heaviestEver > 0
      ? strengthSets.filter(s => (s.weight || 0) === heaviestEver).reduce((best, s) => Math.max(best, repsOf(s)), 0)
      : 0;
    // detectPR's heaviest_weight refuses a heavier set with fewer reps (F-177), so that gap is covered here; skipped
    // when it already named one.
    const heavier = weight > heaviestEver && !prs.some((p) => p.type === 'heaviest_weight');
    const tieMoreReps = weight === heaviestEver && reps > repsAtHeaviest;
    if (heaviestEver > 0 && (heavier || tieMoreReps)) {
      out.push({
        type: 'heaviest_lift',
        companion: true,
        weight,
        value: weight,
        previousValue: repsAtHeaviest,   // the reps of the lift it replaces
        reps,
        label: `New heaviest lift: ${kgByReps(weight, `${reps} reps`, { units })}`,
      });
    }
  }
  if (Number.isInteger(reps)) {
    // Lazy: exerciseHistory imports this module.
    const { repRecords } = require('./exerciseHistory');
    const row = repRecords(historicalSets, { loadSemantics: assisted ? 'assisted' : 'total', floorMs: opts?.floorMs || 0 })
      .find((r) => r.reps === reps);
    const beats = !row || (assisted ? weight < row.weight : weight > row.weight);
    if (beats) {
      out.push({
        type: 'best_weight_at_reps',
        companion: true,
        weight,
        value: weight,
        previousValue: row ? row.weight : null,
        reps,
        ...(assisted ? { assisted: true } : {}),
        label: `${assisted ? 'Least assistance' : 'Best'} at ${reps} ${reps === 1 ? 'rep' : 'reps'}: ${formatKg(weight, { units })}`,
      });
    }
  }
  return out;
}

// Significance order for collapsing a session's PRs: an estimated-1RM PR
// is the headline strength gain, then a new heaviest weight, then most
// reps at a weight.
const PR_TYPE_RANK = {
  '1rm_estimate': 3,
  heaviest_weight: 2,
  // D107-2: the assisted counterpart of a heaviest-weight record (lower
  // assistance at no fewer reps) carries the same significance.
  least_assistance: 2,
  most_reps_at_weight: 1,
};

/**
 * Collapse a session's raw PR list to ONE PR per exercise.
 *
 * detectPR can return up to three PR types for a single set, and every
 * set that beats the running best counts again, so six exercises can
 * report dozens of PRs. A session should read as "one PR for that
 * exercise": this keeps the most significant PR per exercise (by type
 * rank, then larger value within a type) and preserves the order each
 * exercise's first PR was seen. Display only, the stored all-time
 * records are computed from full set history elsewhere, so this never
 * loses a real record.
 *
 * @param {Array<object>} prs  PR objects, each ideally with exerciseId
 *                             (falls back to exerciseName), type, value.
 * @returns {Array<object>}    one PR per exercise.
 */
export function bestPRPerExercise(prs) {
  if (!Array.isArray(prs) || prs.length === 0) return [];
  const bestByKey = new Map();
  const order = [];
  for (const pr of prs) {
    if (!pr) continue;
    const key = pr.exerciseId ?? pr.exerciseName ?? pr.exercise ?? '';
    const rank = PR_TYPE_RANK[pr.type] ?? 0;
    const existing = bestByKey.get(key);
    if (!existing) {
      bestByKey.set(key, pr);
      order.push(key);
      continue;
    }
    const existingRank = PR_TYPE_RANK[existing.type] ?? 0;
    if (rank > existingRank
        || (rank === existingRank && (pr.value ?? 0) > (existing.value ?? 0))) {
      bestByKey.set(key, pr);
    } else if (sameWeightMoreReps(pr, existing)) {
      bestByKey.set(key, carryRecordToBetterSet(existing, pr, rank === existingRank));
    }
  }
  return order.map(k => bestByKey.get(k));
}

const prWeight = (pr) => Number(pr?.weight) || 0;
const prReps = (pr) => Number(pr?.reps) || 0;
/**
 * Is `later` the same weight as `kept` for more reps? That set is the better set outright, on a loaded or an assisted
 * lift alike, yet it can rank below the kept record: the estimated max stops counting reps at 20 (calculate1RM), so
 * 85 kg × 40 earns no new estimated max over 85 kg × 30 and is left with "most reps", which every other type outranks.
 * (Owner report from the phone, 22 Dec 2026: the summary named 85 kg × 30 as the new best in a session with 85 kg × 40.)
 */
function sameWeightMoreReps(later, kept) {
  const w = prWeight(later);
  return w > 0 && Math.abs(w - prWeight(kept)) < 0.1 && prReps(later) > prReps(kept) && prReps(kept) > 0;
}

/**
 * The kept record, moved onto the better set. The record's kind and the bar it beat (type, value, previousValue) stay
 * the kept record's: a set at the same weight for more reps beats everything the kept set beat. The set it names (weight,
 * reps, setId, setNumber, the set's own `records`) is the better one, so the summary, the share image and the logger row
 * all point at the session's best set. `sameRank`: the later record is the same kind at the same value, so it is taken
 * whole. Display only, like the rest of this collapse.
 */
function carryRecordToBetterSet(kept, later, sameRank) {
  if (sameRank) return later;
  const units = later.units ?? kept.units ?? 'kg';
  const reps = prReps(later);
  const label = kept.type === 'heaviest_weight'
    ? `New heaviest weight: ${kgByReps(later.weight, `${reps} reps`, { units })}`
    : kept.type === 'least_assistance'
      ? `New best: ${kgByReps(later.weight, `${reps} reps`, { units, assisted: true })}`
      : kept.label;
  const moved = { ...later, type: kept.type, value: kept.value, previousValue: kept.previousValue, label };
  if (kept.companion) moved.companion = true; else delete moved.companion;
  return moved;
}

/**
 * D219 (design 5.3, lane A5): has a week's fractional total gone past what its
 * role's band supports? This is the deload check's "over" pass, and it reads
 * the same band function and the muscle's role as every surface that judges
 * weekly sets (volumeJudgement.js), not the landmark table's MRV. A focus (or
 * raised) muscle is counted only past the 42 weekly sets studies have tested; a
 * muscle that is not a focus past 30 (the top of the focus range, far above the
 * 20 its plan peaks at). Nothing below that is counted for any role, so the 27
 * weekly biceps sets of a muscle the plan raised are never "more sets than it
 * can usually recover from" (a set count cannot say that, Meeusen 2013).
 *
 * @param {number} weeklyFractionalSets  calculateWeeklyVolume's workingSets
 * @param {string} [role]  focus | raised | standard | maintenance (unknown is standard)
 * @returns {boolean}
 */
export function weeklyTotalBeyondRoleBand(weeklyFractionalSets, role = ROLE.STANDARD) {
  const band = bandFor(weeklyFractionalSets);
  if (band === BAND.BEYOND_STUDIED) return true;
  const focusLike = role === ROLE.FOCUS || role === ROLE.RAISED;
  return !focusLike && band === BAND.TOP_OF_STUDIED;
}

// Algorithm 7: Deload Detection
// Signal weighting: performance 50%, wellness composite 30%, soreness 20%.
// Rationale: Coleman et al. (2024, PeerJ) found soreness is an unreliable deload trigger
// in trained populations (MPS–hypertrophy uncoupling reduces DOMS meaning after adaptation);
// performance decline and joint/motivation signals precede physiological overreaching
// (Kreher & Schwartz 2012; Meeusen et al. 2013). Autoregulated deloads preferred over
// pre-planned (Bell Delphi 2023; Bell survey 2024): trigger fires when evidence warrants it.
//
// INPUT SCALES (do not "normalise" these away): each weekly bucket's
// avgSoreness and avgJointDiscomfort come from the per-session sliders, which
// are 1-3 (1=fresh/none .. 3=sore/significant), NOT the 1-5 weekly check-in
// soreness. The thresholds below (soreness >= 2.5, joint >= 1.5) are
// calibrated for that 1-3 scale. The adaptive engine maps the sliders to 1-5
// at its own boundary (SORENESS_MAP in database.js / WorkoutSummaryScreen);
// this function deliberately works in the raw slider scale instead.
export function shouldDeload(last4WeeksData) {
  if (!last4WeeksData || last4WeeksData.length < 2) return { deload: false, reasons: [] };

  const reasons = [];
  let score = 0; // 0–100; deload triggers at ≥ 50

  // Performance (50% weight): the rep average of the earliest week that has
  // rep evidence against the latest week that has it. Founder decisions
  // 2026-10-03 (register D218, addendum 3): a week off is not a drop, so a
  // week with no comparable sets (no training at all, or only planks, swings
  // or myo-reps) holds no rep evidence and is never read as a drop to zero;
  // when the first or last of the weeks has none, the nearest week that has
  // it stands in. Evidence is a positive number of reps; with fewer than two
  // such weeks there is nothing to compare. When both ends have evidence this
  // is the first-against-last comparison it always was.
  const repWeeks = last4WeeksData
    .map((w) => w?.avgReps)
    .filter((v) => typeof v === 'number' && Number.isFinite(v) && v > 0);
  const earlierReps = repWeeks.length >= 2 ? repWeeks[0] : null;
  const recentReps = repWeeks.length >= 2 ? repWeeks[repWeeks.length - 1] : null;
  // Engine review 2026-12-24 (3.13): a planned move to a lower rep range is not
  // a drop. The fall in the ranges' own midpoints between the same two weeks is
  // taken off first; a week whose sets carry no range changes nothing.
  const targetOf = (w) => (typeof w?.avgTargetReps === 'number' && Number.isFinite(w.avgTargetReps) ? w.avgTargetReps : null);
  const withReps = last4WeeksData.filter((w) => repWeeks.includes(w?.avgReps));
  const fromTarget = targetOf(withReps[0]);
  const toTarget = targetOf(withReps[withReps.length - 1]);
  const plannedFall = fromTarget != null && toTarget != null ? Math.max(0, fromTarget - toTarget) : 0;
  if (earlierReps != null && recentReps < earlierReps - 2 - plannedFall) {
    score += 50;
    // Plain-English sweep 2026-09-26 (founder order): 'rep performance' was
    // coach shorthand; the check compares average reps per set.
    reasons.push('Your average reps per set have dropped over the last 4 weeks');
  }

  // Wellness composite (30% weight, split across joint + volume signals).
  const weeksSinceDeload = last4WeeksData[last4WeeksData.length - 1]?.weeksSinceLastDeload || 99;
  // Campaign 1 P0-7 D6: average ANSWERED weeks only. Coercing unanswered
  // weeks to 0 halved or quartered genuine joint evidence and suppressed
  // the 18-point trigger; a week with no answers contributes nothing in
  // either direction (blockLedgerGather posture).
  const jointRatedWeeks = last4WeeksData
    .map(w => (w.avgJointDiscomfort == null ? null : Number(w.avgJointDiscomfort)))
    .filter(v => v != null && Number.isFinite(v));
  const avgJointDiscomfort = jointRatedWeeks.length
    ? jointRatedWeeks.reduce((sum, v) => sum + v, 0) / jointRatedWeeks.length
    : 0;
  if (avgJointDiscomfort >= 1.5 && weeksSinceDeload >= 3) {
    score += 18;
    reasons.push('Recurring joint discomfort across the block');
  }
  const overMRVWeeks = last4WeeksData.filter(w => w.hasOverMRV).length;
  if (overMRVWeeks >= 2) {
    score += 12;
    // D219 (design 5.3): hasOverMRV (the property keeps its name for its
    // readers) now means a week past what the muscle's role supports
    // (weeklyTotalBeyondRoleBand); the old reason claimed a muscle "cannot
    // recover" from the sets, which a set count cannot say.
    reasons.push('Far more weekly sets on a muscle than your plan calls for, in 2 or more weeks');
  }

  // Soreness (20% weight, down-weighted; unreliable in trained populations).
  // Require 3+ weeks at high soreness AND time since last deload ≥ 4 weeks
  // Campaign 1 P0-7 D6: null weeks (nothing rated) can neither satisfy nor
  // dilute the requirement; only genuinely-rated high weeks count.
  const highSorenessWeeks = last4WeeksData.filter(w => w.avgSoreness != null && w.avgSoreness >= 2.5).length;
  if (highSorenessWeeks >= 3 && weeksSinceDeload >= 4) {
    score += 20;
    reasons.push('Sustained soreness across 3 or more weeks');
  }

  // Best coach 5.2 item 6 (D279): persistent pain with persistent soreness is enough on its own.
  return { deload: score >= 50 || (weeksSinceDeload >= 4 && painAndSorenessPersist(last4WeeksData)), reasons };
}

const DELOAD_BUCKET_WEEK_MS = 7 * 24 * 60 * 60 * 1000;

function deloadBucketSetAt(s) {
  return s.createdAt ?? s.created_at ?? 0;
}

function deloadBucketWorkoutAt(w) {
  return w.startedAt ?? w.createdAt ?? w.created_at ?? 0;
}

function deloadBucketWorkoutCompleted(w) {
  return w.isCompleted ?? w.is_completed ?? false;
}

// D218: the exercise type the rep average reads for one set, from the
// caller's id-to-type map when it has one (Home), else from the exercise map.
function deloadRepsTypeOf(set, exerciseMap, repsTypeById) {
  const id = set?.exerciseId ?? set?.exercise_id;
  if (repsTypeById && id != null && repsTypeById[id] != null) return repsTypeById[id];
  const ex = exerciseForSet(exerciseMap, set);
  return ex?.exerciseType ?? ex?.exercise_type ?? ex?.type ?? 'weight_reps';
}

/**
 * Builds the last 4 weekly evidence buckets shouldDeload() reads: average
 * reps, soreness/joint-discomfort, over-MRV volume, and weeks since the
 * last lighter/recovery week. One derivation for every caller that feeds
 * shouldDeload, so a correction to one rule (e.g. the "untrained week" scan
 * boundary, Campaign 24 §2) cannot fix one copy and leave the others to
 * drift, as CoachReviewScreen's averages had (see zeroFillUnrated below --
 * Campaign 24 D33 ruling corrected that caller onto the answered-only path,
 * so no caller may set it true any more; the option and its dead branch
 * stay only as the documented record of the bug this replaced).
 *
 * @param {Array} sets - workout sets (already time/completion-filtered by
 *   the caller as appropriate; see opts.repsViaWorkoutRoster for a caller
 *   that instead scopes "this week's sets" via the workout roster).
 * @param {Array} workouts - workout rows (isCompleted, startedAt,
 *   soreness24hBefore, jointDiscomfort).
 * @param {object|null} exerciseMap - exerciseId -> exercise, required for
 *   the hasOverMRV pass and the derived weeksSinceLastDeload scan. Pass
 *   null/undefined to skip the hasOverMRV pass entirely (every bucket's
 *   hasOverMRV is false) -- the honest answer for a caller with no
 *   landmarks pass available (HomeScreen's documented D92 residual:
 *   under-suggests a deload by 12 points, never over-suggests). Must be
 *   paired with a finite opts.weeksSinceLastDeloadOverride, since the
 *   derived scan also needs exerciseMap.
 * @param {object} [opts]
 * @param {number} [opts.now] - anchor instant, default Date.now(). Also
 *   used as the scan anchor for the derived weeksSinceLastDeload even when
 *   opts.weekAnchorMs is set (matches CoachReviewScreen: Monday-anchored
 *   buckets, but a now-rolling lighter-week scan).
 * @param {number|null} [opts.weekAnchorMs] - if set, the 4 buckets are
 *   Monday-anchored (or whatever grammar the caller's own anchor encodes)
 *   weeks ending at this timestamp plus one week (CoachReviewScreen's
 *   grammar: bucket 3, the most recent, is [weekAnchorMs, weekAnchorMs +
 *   1 week)). If null (default), buckets are 4 trailing weeks measured
 *   back from `now` (useProgressData/HomeScreen's rolling grammar).
 * @param {boolean} [opts.excludeWarmups] - retired by D218 (2026-10-03):
 *   the avgReps calc now always reads trend-eligible working sets of
 *   rep-based exercises, for every caller, so a warm-up never enters it.
 *   A caller still passing it changes nothing.
 * @param {Object<string,string>|null} [opts.repsTypeById] - exercise id to
 *   exercise type, for the avgReps type gate when the caller passes no
 *   exerciseMap (HomeScreen, which must keep hasOverMRV false).
 * @param {boolean} [opts.repsViaWorkoutRoster=false] - source "this
 *   week's sets" for the avgReps calc from the set of sets belonging to a
 *   completed workout whose own startedAt falls in the bucket (HomeScreen's
 *   current behaviour: `wIds = weekWorkouts.map(w => w.id)`, then
 *   `sets.filter(s => wIds.has(s.workoutId))`) instead of filtering sets
 *   directly by their own createdAt (useProgressData/CoachReviewScreen's
 *   behaviour, and this option's default).
 * @param {boolean} [opts.zeroFillUnrated=false] - coerce unrated
 *   soreness/joint values to 0 instead of excluding them from the average.
 *   No production caller may pass this any more (Campaign 24 D33: this was
 *   CoachReviewScreen's pre-fix behaviour, the already-fixed-elsewhere bug,
 *   Campaign 1 P0-7 D6). Kept as a disabled, documented option rather than
 *   deleted so the shape of the bug this replaced stays legible; defaults
 *   to false (the correct, answered-only behaviour).
 * @param {Object<string,string>|null} [opts.roles] - D219 (design 5.3): each
 *   muscle's role in the active plan (focus, raised, standard, maintenance),
 *   from the plan facts. The hasOverMRV pass reads the band function and this
 *   role (weeklyTotalBeyondRoleBand): a focus muscle inside its focus range is
 *   never counted. Absent, every muscle reads the standard bands.
 * @param {Set<string>|null} [opts.recoveryWeekIds] - block-week ids that are
 *   planned recovery weeks (recoveryWeekIds.js). A set done in one holds no rep
 *   evidence: the plan asked for fewer reps, so it is not a drop (engine review
 *   2026-12-24, 3.13). Absent, no week is known to be one, as before.
 * @param {number|null} [opts.weeksSinceLastDeloadOverride] - if a finite
 *   number, every bucket gets this flat value instead of the derived,
 *   per-bucket-back-projected figure (HomeScreen's current `99`, since it
 *   has no exerciseMap to run the derivation's volume pass with).
 * @returns {Array<{avgReps, avgSoreness, avgJointDiscomfort, hasOverMRV,
 *   weeksSinceLastDeload}>} 4 entries, oldest first, ready for
 *   shouldDeload(). avgReps is null for a week with no comparable sets, a
 *   week with no training included (D218 and its addendum 3): no rep
 *   evidence, which shouldDeload never reads as a drop.
 */
export function buildLast4WeekDeloadBuckets(sets, workouts, exerciseMap, opts = {}) {
  const {
    now = Date.now(),
    weekAnchorMs = null,
    repsViaWorkoutRoster = false,
    zeroFillUnrated = false,
    weeksSinceLastDeloadOverride = null,
    repsTypeById = null,
    roles = null,
    recoveryWeekIds = null,
  } = opts;
  const WEEK_MS = DELOAD_BUCKET_WEEK_MS;
  const recoveryWorkoutIds = new Set(recoveryWeekIds?.size
    ? workouts.filter((w) => recoveryWeekIds.has(w.mesocycleWeekId ?? w.mesocycle_week_id)).map((w) => w.id)
    : []);

  const rawBuckets = [];
  for (let o = 0; o < 4; o++) {
    let start, end;
    if (weekAnchorMs != null) {
      // Monday-anchored grammar: bucket o=3 (most recent) is
      // [weekAnchorMs, weekAnchorMs + 1 week).
      start = weekAnchorMs - (3 - o) * WEEK_MS;
      end = start + WEEK_MS;
    } else {
      // Rolling grammar: measured back from `now`, oldest first.
      const wk = 3 - o;
      end = now - wk * WEEK_MS;
      start = end - WEEK_MS;
    }

    const wkSets = sets.filter((s) => {
      const at = deloadBucketSetAt(s);
      return at >= start && at < end;
    });
    const wkWorkouts = workouts.filter((w) => {
      const at = deloadBucketWorkoutAt(w);
      return at >= start && at < end && deloadBucketWorkoutCompleted(w);
    });

    const repsSets = repsViaWorkoutRoster
      ? (() => {
          const wIds = new Set(wkWorkouts.map((w) => w.id));
          return sets.filter((s) => wIds.has(s.workoutId ?? s.workout_id));
        })()
      : wkSets;
    // D218 (founder order 2026-10-03, audit F-25): the rep average reads
    // comparable working sets only, for every caller: trend-eligible rows
    // (warm-ups, myo-reps, rest-pause, explosive and circuit rows out, the
    // EL-7 trend rule) of an exercise whose reps are repetitions (a duration
    // set stores seconds and a distance set metres in these columns). Two
    // planks logged as 60 seconds in the oldest week were enough to raise a
    // deload suggestion, and Home, Consistency and the coach review averaged
    // warm-ups differently for the same history. `excludeWarmups` is now
    // always true in effect; the type comes from `repsTypeById` when the
    // caller passes no exercise map (Home), else from the map. A week with
    // no comparable sets carries null, "no rep evidence", whether it held
    // only planks or swings or no training at all (founder decision
    // 2026-10-03, D218 addendum 3: a week off is not a drop); read as 0 it
    // scored a 50-point rep drop and suggested a recovery week.
    const setsForReps = repsSets.filter((s) => (
      isTrendEligibleRow(s) && !NON_LOAD_EXERCISE_TYPES.has(deloadRepsTypeOf(s, exerciseMap, repsTypeById))
      && !recoveryWorkoutIds.has(s.workoutId ?? s.workout_id)
    ));
    const avgReps = setsForReps.length > 0
      ? setsForReps.reduce((sum, s) => sum + (s.actualReps ?? s.actual_reps ?? 0), 0) / setsForReps.length
      : null;
    // 3.13: the middle of the planned rep range, over the sets that carry one.
    const targets = setsForReps
      .map((s) => [Number(s.targetRepsMin ?? s.target_reps_min), Number(s.targetRepsMax ?? s.target_reps_max)])
      .filter(([lo, hi]) => lo > 0 && hi > 0)
      .map(([lo, hi]) => (lo + hi) / 2);
    const avgTargetReps = targets.length ? targets.reduce((a, b) => a + b, 0) / targets.length : undefined;

    let avgSoreness;
    let avgJointDiscomfort;
    if (zeroFillUnrated) {
      // Dead in production (Campaign 24 D33) -- see JSDoc above.
      avgSoreness = wkWorkouts.length > 0
        ? wkWorkouts.reduce((sum, w) => sum + (w.soreness24hBefore ?? w.soreness_24h_before ?? 0), 0) / wkWorkouts.length
        : 0;
      avgJointDiscomfort = wkWorkouts.length > 0
        ? wkWorkouts.reduce((sum, w) => sum + (w.jointDiscomfort ?? w.joint_discomfort ?? 0), 0) / wkWorkouts.length
        : 0;
    } else {
      // Campaign 1 P0-7 D6: answered-only averages, null when nothing was
      // rated -- unanswered sessions coerced to 0 diluted genuine
      // soreness/joint evidence and suppressed the deload triggers.
      // FINDING 8 (adversarial audit 2026-08-26). `v != null` is a
      // not-null check standing in for a validity check, and NaN is not null.
      // A single unusable rating turned the average into NaN, and because
      // every threshold comparison against NaN is false, the deload triggers
      // it feeds could not fire at all. Someone genuinely sore would simply
      // not be offered the deload, silently, with the evidence right there.
      // Line 584 of this same file already had the correct shape; these two
      // are the ones that missed it. Number is deliberate as well as finite:
      // these rows can arrive from a cloud pull, and a string would make
      // `sum + v` a concatenation rather than an arithmetic mean.
      const sorenessRated = wkWorkouts
        .map((w) => w.soreness24hBefore ?? w.soreness_24h_before ?? null)
        .filter((v) => typeof v === 'number' && Number.isFinite(v));
      avgSoreness = sorenessRated.length
        ? sorenessRated.reduce((sum, v) => sum + v, 0) / sorenessRated.length
        : null;
      // Finding 8, same class, same fix.
      const jointRated = wkWorkouts
        .map((w) => w.jointDiscomfort ?? w.joint_discomfort ?? null)
        .filter((v) => typeof v === 'number' && Number.isFinite(v));
      avgJointDiscomfort = jointRated.length
        ? jointRated.reduce((sum, v) => sum + v, 0) / jointRated.length
        : null;
    }

    let hasOverMRV = false;
    if (exerciseMap) {
      const vol = calculateWeeklyVolume(wkSets, exerciseMap);
      // D219 (design 5.3): the band function and the role, not the MRV. `roles`
      // is the active plan's facts' role map (volumeJudgement.roleFor reads the
      // same map); without one every muscle reads the standard bands.
      hasOverMRV = Object.entries(vol).some(([muscle, data]) => (
        !!VOLUME_LANDMARKS[muscle] && weeklyTotalBeyondRoleBand(data.workingSets, roles?.[muscle])
      ));
    }

    rawBuckets.push({
      avgReps, avgSoreness, avgJointDiscomfort, hasOverMRV, ...(avgTargetReps === undefined ? {} : { avgTargetReps }),
    });
  }

  // Weeks since the last lighter/recovery week: scan backwards for a
  // genuinely trained low-volume week (< 15 total working sets), an
  // untrained week ending the scan (fatigue cannot accumulate across a
  // week with no training, so the scan stops there -- Campaign 1 D97-22).
  // Always a now-rolling scan, even under the Monday-anchored bucket
  // grammar (matches CoachReviewScreen: Monday buckets, now-rolling scan).
  const weeksSinceLighter = weeksSinceLastDeloadOverride != null
    ? null
    : (() => {
        const totals = [];
        for (let wk = 1; wk <= 12; wk++) {
          const end = now - wk * WEEK_MS;
          const start = end - WEEK_MS;
          const wkSets = sets.filter((s) => {
            const at = deloadBucketSetAt(s);
            return at >= start && at < end;
          });
          if (wkSets.length === 0) { totals.push(null); continue; }
          const vol = calculateWeeklyVolume(wkSets, exerciseMap);
          totals.push(Object.values(vol).reduce((sum, v) => sum + (v.workingSets || 0), 0));
        }
        // Best coach 5.2 item 7 (D280): lighter against this person's own usual week, never above 15 sets.
        const light = lighterWeekLine(totals);
        for (let wk = 1; wk <= 12; wk++) {
          if (totals[wk - 1] == null) return wk; // accumulation boundary, not a rest week
          if (totals[wk - 1] < light) return wk; // a genuinely trained lighter week
        }
        return 12; // no lighter week found in last 12 weeks
      })();

  return rawBuckets.map((bucket, o) => ({
    ...bucket,
    weeksSinceLastDeload: weeksSinceLastDeloadOverride != null
      ? weeksSinceLastDeloadOverride
      : weeksSinceLighter + (3 - o),
  }));
}

// RP-style soreness × performance → volume decision
// Inputs use numeric scales:
//   soreness:    1=none  2=healed_early  3=healed_on_time  4=still_sore
//   performance: 1=exceeded  2=met  3=struggled  4=failed_to_match
//   pump:        1=none  2=low  3=moderate  4=great
//   joint:       0=none  1=low  2=moderate  3=high
// Returns: { decision, delta, reasonCode, reasonText }
// Campaign 1 P0-7 D7: hold-by-default parameter shape. The old defaults
// (soreness 2, performance 2, pump 3) landed an ARGUMENT-FREE call in the
// good-recovery branch and returned add_set +1 - so absent feedback could
// recommend an increase. soreness 3 / performance 3 routes to hold; real
// callers always pass recorded values.
export function computeAdaptiveDecision({ soreness = 3, performance = 3, pump = 3, joint = 0 } = {}) {
  // Campaign 1 review BLOCKER 1: a missing REQUIRED signal holds. An
  // explicit null (as runAdaptiveEngine now passes for unanswered
  // feedback) is not a rating and must never route through the
  // good-recovery branch. The joint override below still runs first -
  // real reported pain always wins regardless of what else is missing.
  if (joint >= 3) {
    return {
      decision: 'rotate_exercise',
      delta: 0,
      reasonCode: 'joint_high',
      // PD-2 fix (CC27): the old text claimed "Rotating to a lower-risk
      // exercise next session" - but no code performs any rotation, and
      // "lower-risk" is a safety claim no deterministic rule supports
      // (CAP-18 honest-explanation law). The decision is a RECOMMENDATION
      // the user acts on through the swap sheet; the copy now says exactly
      // that and nothing more.
      reasonText: 'High joint discomfort. Worth choosing a different exercise here; nothing changes until you swap it.',
    };
  }
  if (soreness == null || performance == null) {
    return {
      decision: 'hold',
      delta: 0,
      reasonCode: 'insufficient_feedback',
      reasonText: 'Not enough workout feedback to judge. Holding your current sets.',
    };
  }
  if (pump == null) pump = 3;
  // Joint pain overrides everything, rotate the exercise
  if (joint >= 3) {
    return {
      decision: 'rotate_exercise',
      delta: 0,
      reasonCode: 'joint_high',
      // PD-2 fix (CC27): the old text claimed "Rotating to a lower-risk
      // exercise next session" - but no code performs any rotation, and
      // "lower-risk" is a safety claim no deterministic rule supports
      // (CAP-18 honest-explanation law). The decision is a RECOMMENDATION
      // the user acts on through the swap sheet; the copy now says exactly
      // that and nothing more.
      reasonText: 'High joint discomfort. Worth choosing a different exercise here; nothing changes until you swap it.',
    };
  }

  // Systemic MRV breach, deload trigger
  if (performance === 4 && soreness >= 3) {
    return {
      decision: 'deload_trigger',
      delta: 0,
      reasonCode: 'systemic_mrv_breach',
      reasonText: 'Still sore and performance dropped. Your body needs more recovery.',
    };
  }

  // Still sore at next session → drop a set
  if (soreness === 4) {
    return {
      decision: 'drop_set',
      delta: -1,
      reasonCode: 'residual_soreness',
      reasonText: 'Still sore at the next workout. Dropping 1 set to allow recovery.',
    };
  }

  // Joint discomfort (moderate), hold volume, no increase
  if (joint >= 2) {
    return {
      decision: 'hold',
      delta: 0,
      reasonCode: 'joint_moderate',
      reasonText: 'Moderate joint discomfort. Keeping the same number of sets. Keep an eye on it.',
    };
  }

  // 2-axis readiness: soreness ≤ 2 (none or healed early) AND performance ≤ 2 (exceeded or met)
  if (soreness <= 2 && performance <= 2) {
    if (pump === 1) {
      // No pump = clear under-stimulus → add 2 sets
      return {
        decision: 'add_set',
        delta: 2,
        reasonCode: 'under_stimulus',
        reasonText: 'Full recovery between workouts. You are ready for more work. Add 2 sets next week.',
      };
    }
    if (pump === 4 && soreness === 2) {
      // Great pump, healed early, still productive but recovering fine
      return {
        decision: 'hold',
        delta: 0,
        reasonCode: 'optimal_response',
        reasonText: 'Good effort and quick recovery. Your current sets are working well. Hold here.',
      };
    }
    return {
      decision: 'add_set',
      delta: 1,
      reasonCode: 'good_recovery_good_performance',
      reasonText: 'Good recovery and performance. Add 1 set next week.',
    };
  }

  // Struggling or failed but still recovering, hold
  if (performance >= 3 && soreness <= 3) {
    return {
      decision: 'hold',
      delta: 0,
      reasonCode: 'performance_struggle',
      reasonText: 'Performance struggled. Keep the same number of sets and focus on clean technique.',
    };
  }

  // Default: hold
  return {
    decision: 'hold',
    delta: 0,
    reasonCode: 'hold_default',
    reasonText: 'Your set count looks good here. Continue as planned.',
  };
}

// Run the adaptive engine for all muscles after a session week
// weekFeedback: { [muscle]: { soreness, performance, pump, joint, currentSets, mev, mav, mrv } }
// Returns: { [muscle]: adaptiveDecision & { nextWeekSets } }
export function runAdaptiveEngine(weekFeedback = {}) {
  const results = {};

  for (const [muscle, data] of Object.entries(weekFeedback)) {
    // Campaign 1 review BLOCKER 1: pass absence THROUGH. The old
    // `?? 2 / ?? 2 / ?? 3` re-manufactured exactly the permissive
    // defaults the P0-7 D7/D9 fix removed one layer up, so a session
    // with no feedback at all still returned add_set +1. Missing
    // required signals now hold (computeAdaptiveDecision's
    // insufficient_feedback early return); joint stays 0-when-missing
    // because absence of a joint answer adds no pain signal, and the
    // joint HOLD path only ever restricts.
    const decision = computeAdaptiveDecision({
      soreness: data.soreness ?? null,
      performance: data.performance ?? null,
      pump: data.pump ?? null,
      joint: data.joint ?? 0,
    });

    const current = Math.round(data.currentSets ?? data.mav ?? 10);
    const mev = data.mev ?? 6;
    const mrv = data.mrv ?? 20;

    let nextWeekSets = current + (decision.delta ?? 0);
    // Engine review 2026-12-24 (3.16): the minimum never turns a drop into a
    // rise. A muscle already under its minimum drops from where it is.
    const floorSets = (decision.delta ?? 0) < 0 && current < mev ? 0 : mev;
    nextWeekSets = Math.round(Math.max(floorSets, Math.min(mrv, nextWeekSets)));

    results[muscle] = { ...decision, nextWeekSets, currentSets: current };
  }

  return results;
}

// Adaptive volume landmarks, adjusts MEV/MAV/MRV per muscle based on user's feedback signals
// history: array of { muscle, pumpScore, sorenessScore, jointDiscomfort, performanceTrend, prFrequency, missedReps, weeklyVolume }
// Each entry = one logged session/week for that muscle
export function computeAdaptiveLandmarks(history = [], baseDefaults = VOLUME_LANDMARKS) {
  const adapted = {};

  // Group history by muscle
  const byMuscle = {};
  for (const entry of history) {
    if (!entry.muscle) continue;
    if (!byMuscle[entry.muscle]) byMuscle[entry.muscle] = [];
    byMuscle[entry.muscle].push(entry);
  }

  for (const muscle of Object.keys(baseDefaults)) {
    const base = baseDefaults[muscle];
    const entries = byMuscle[muscle] || [];

    if (entries.length < 3) {
      // Not enough data, use defaults
      adapted[muscle] = { ...base, dataPoints: entries.length, isAdapted: false };
      continue;
    }

    // Score: higher pump + lower soreness + no joint issues + performance improving = can handle more volume
    // Signals (all 1–5 scale except missedReps which is a count):
    // pump: 1=none → 5=great (higher = better, stimulus proxy)
    // soreness: 1=none → 5=very sore (lower = better, recovery cost)
    // jointDiscomfort: 0=none → 3=significant (lower = better, injury risk)
    // performanceTrend: -1=declining, 0=flat, 1=improving (higher = better)
    // prFrequency: PRs per 4 weeks (higher = adapting well)
    // missedReps: avg reps missed per set (higher = fatigued)

    const recent = entries.slice(-8); // last 8 data points
    const avgPump = recent.reduce((s, e) => s + (e.pumpScore || 3), 0) / recent.length;
    const avgSoreness = recent.reduce((s, e) => s + (e.sorenessScore || 2), 0) / recent.length;
    const avgJoint = recent.reduce((s, e) => s + (e.jointDiscomfort || 0), 0) / recent.length;
    const avgPerf = recent.reduce((s, e) => s + (e.performanceTrend || 0), 0) / recent.length;
    const avgPRFreq = recent.reduce((s, e) => s + (e.prFrequency || 0), 0) / recent.length;
    const avgMissed = recent.reduce((s, e) => s + (e.missedReps || 0), 0) / recent.length;

    // Compute a net stimulus/recovery score: positive = can handle more, negative = need less.
    // Weight order (research-supported): performance trend > missed reps > joint > soreness > pump.
    // Pump is exercise-selection-dependent and over-weighted in naive models.
    const stimulusScore = (avgPump - 3) * 0.3;          // pump above 3 = mild positive signal
    const recoveryScore = -(avgSoreness - 2) * 0.4;     // soreness above 2 = recovery cost
    const jointScore = -(avgJoint) * 0.8;               // joint issues = hard stop signal
    const perfScore = avgPerf * 0.8;                    // performance trend is the strongest signal
    const prScore = Math.min(avgPRFreq * 0.3, 0.6);     // PRs = adapting
    const fatigueScore = -(avgMissed * 0.6);            // missing reps = primary fatigue signal

    const netScore = stimulusScore + recoveryScore + jointScore + perfScore + prScore + fatigueScore;

    // Adjust landmarks by up to ±4 sets based on net score
    const adjustment = Math.round(Math.max(-4, Math.min(4, netScore * 2)));

    // Find the volume that produced best results (highest pump × performance, lowest soreness)
    const scoredEntries = recent.map(e => ({
      volume: e.weeklyVolume || base.mav,
      quality: ((e.pumpScore || 3) + (e.performanceTrend || 0) - (e.sorenessScore || 2) - (e.jointDiscomfort || 0)),
    })).sort((a, b) => b.quality - a.quality);

    const bestVolume = scoredEntries[0]?.volume || base.mav;

    // Best coach 5.2 item 10 (D281): recovering well makes room for more sets; it never raises the minimum.
    const mev = Math.max(0, base.mev + Math.min(0, adjustment));
    const mrv = Math.max(mev, base.mav + 1, base.mrv + Math.floor(adjustment / 2));
    // Engine review 2026-12-24 (3.12): each number moves on its own evidence, so
    // the target is held inside the moved pair: minimum <= target <= maximum.
    const mav = Math.max(base.mev + 1, Math.min(base.mrv - 1, Math.round(bestVolume)));

    adapted[muscle] = {
      mev,
      mav: Math.min(mrv, Math.max(mev, mav)),
      mrv,
      isAdapted: true,
      dataPoints: entries.length,
      netScore: Math.round(netScore * 10) / 10,
      bestVolume,
      note: netScore > 1
        ? `You recover well here. Target raised by ${adjustment} ${adjustment === 1 ? 'set' : 'sets'}.`
        : netScore < -1
        ? `Recovery cost is high. Target lowered by ${Math.abs(adjustment)} ${Math.abs(adjustment) === 1 ? 'set' : 'sets'}.`
        : 'Landmark based on your response data',
    };
  }

  return adapted;
}

// ── COMP-015: visible per-muscle session autoregulation ────────────────────────
//
// `computeSessionAdjustments` is a pure function (no side effects, no Date.now
// inside — the caller passes `now`), so a crash-recovery recompute from the
// same as-of-session-start inputs is bit-identical. It NEVER mutates the plan,
// routines, or weekly volume: it returns at most a ±1 set delta per affected
// exercise for THIS session only. The weekly coach remains the sole owner of
// next-week volume direction (founder decision 2026-05-28); the session layer
// is read-only against the plan and reinforces — never races — the weekly coach,
// because only one of the two ever writes.
//
// Day-of-week anchors in the copy are formatted by an injectable `formatDay`
// (default: UTC weekday) so the function stays deterministic in tests; the UI
// layer may pass a device-local formatter.
const _UTC_WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const _defaultFormatDay = (ts) => (ts == null ? null : _UTC_WEEKDAYS[new Date(ts).getUTCDay()]);
const HOURS_72 = 72 * 60 * 60 * 1000;
const DAYS_4 = 4 * 24 * 60 * 60 * 1000;
// C6 Phase 12 (D97): the engine's existing detraining boundary (the PR
// rebound window's REBOUND_GAP_MAX_DAYS in blockLedgerGather.js uses the
// same 14 days: "a longer gap is detraining, not rebound"). Session
// feedback older than this cannot certify readiness for MORE volume.
const DAYS_14 = 14 * 24 * 60 * 60 * 1000;

/**
 * D219 (design 4.11, register D219): where one muscle's session +1 may go on a
 * plan the new planner built. Every exercise of such a plan carries `plan`, the
 * limits of its slot (sessionAdjustments.buildPlanLimits writes them from the
 * plan's own facts and this week's served sets):
 *  - cap: sets the exercise may take (science.exerciseCap);
 *  - sessionDirect and sessionDirectCap, sessionFractional and
 *    sessionFractionalCap: the muscle's sets in today's session against the
 *    plan's session caps;
 *  - weekFractional and weekTop: the muscle's planned week (every session, the
 *    muscle's whole planned total, not one exercise's sets) against the role's
 *    top.
 * The set goes to the exercise with the most room under its cap (the first on a
 * tie), and only while one more set keeps the session under both caps and the
 * week under the top; the week is read as the larger of the planned week and
 * what the week has already held plus today's session, so a week that ran
 * ahead is never under-counted. Returns null when no exercise of the muscle
 * carries `plan` (every plan the new planner did not build), else
 * { exercise: the exercise to give the set, or null when nothing may take it,
 * projectedWeek }. Pure.
 */
function planAddTarget(group, doneThisWeek) {
  const planned = (Array.isArray(group) ? group : []).filter((e) => e && e.plan && typeof e.plan === 'object');
  if (planned.length === 0) return null;
  const EPS = 1e-9;
  const num = (v) => (Number.isFinite(v) ? v : 0);
  let best = null;
  let bestRoom = 0;
  let projectedWeek = 0;
  planned.forEach((e, i) => {
    const p = e.plan;
    const week = Math.max(num(p.weekFractional), num(doneThisWeek) + num(p.sessionFractional));
    if (i === 0) projectedWeek = week;
    const room = num(p.cap) - e.plannedSets;
    const fits = room >= 1
      && num(p.sessionDirect) + 1 <= num(p.sessionDirectCap) + EPS
      && num(p.sessionFractional) + 1 <= num(p.sessionFractionalCap) + EPS
      && week + 1 <= num(p.weekTop) + EPS;
    if (fits && room > bestRoom) { best = e; bestRoom = room; }
  });
  return { exercise: best, projectedWeek };
}

/**
 * @param {object} input
 * @param {Array}  input.todaysExercises  [{ exerciseId, primaryMuscle, plannedSets, plan? }]. `plan` is present
 *                                          only on a plan the new planner built (D219, design 4.11): the limits of the
 *                                          exercise's slot, { cap, sessionDirect, sessionDirectCap, sessionFractional,
 *                                          sessionFractionalCap, weekFractional, weekTop } (planAddTarget below)
 * @param {object} input.muscleSignals    { [muscle]: { lastTrainedAt, lastFeedback: { pump, joint, performance },
 *                                          checkinSore, checkinAt, presessionSoreness, displayName } }
 * @param {object} input.weeklyContext    { doneThisWeekByMuscle, landmarks, weeklySignal:'reduce'|'hold'|'push',
 *                                          safetyHold, isDeload, weekStartMs }
 * @param {Array}  input.recentSessionEvents  this mesocycle's session_* events [{ muscle, decision, createdAt }]
 * @param {number} input.now
 * @param {string} [input.presessionIntent]   'sharp'|'average'|'below_par'|null
 * @param {function} [input.formatDay]
 * @returns {Array} [{ exerciseId, muscle, setDelta, adjustedSets, plannedSets, reasonCode, reasonText, show, signals }]
 */
export function computeSessionAdjustments({
  todaysExercises = [],
  muscleSignals = {},
  weeklyContext = {},
  recentSessionEvents = [],
  now = 0,
  presessionIntent = null,
  formatDay = _defaultFormatDay,
} = {}) {
  // R0: deload weeks belong entirely to the deload prescription. Engine silent.
  if (weeklyContext.isDeload) return [];

  const landmarks = weeklyContext.landmarks ?? {};
  const doneByMuscle = weeklyContext.doneThisWeekByMuscle ?? {};
  const weekStartMs = weeklyContext.weekStartMs ?? 0;
  const weeklySignal = weeklyContext.weeklySignal ?? 'hold';
  const safetyHold = !!weeklyContext.safetyHold;

  // First primary exercise per muscle today, in stable encounter order. Only
  // one exercise per muscle ever adjusts (and only its PRIMARY muscle — never
  // secondary credit, matching allocateExerciseVolume semantics).
  const firstExerciseForMuscle = new Map();
  const exercisesForMuscle = new Map();
  const muscleOrder = [];
  for (const ex of todaysExercises) {
    const m = ex.primaryMuscle;
    if (!m || ex.exerciseId == null) continue;          // ad-hoc / unscoped → silent
    if (!Number.isFinite(ex.plannedSets) || ex.plannedSets < 1) continue;
    if (!firstExerciseForMuscle.has(m)) {
      firstExerciseForMuscle.set(m, ex);
      exercisesForMuscle.set(m, []);
      muscleOrder.push(m);
    }
    exercisesForMuscle.get(m).push(ex);
  }

  // Add-frequency cap (this week) and revert memory (this meso), both derived
  // from adaptation_events — no new state.
  //
  // C10B (F9 trace): "revert expiry" was carried as undefined product law.
  // It is not undefined in the code. The caller passes a SIX-WEEK window
  // (sessionAdjustments: getRecentAdaptationEvents(userId, 6), a rolling
  // created_at >= now - 6 weeks), so a muscle suppressed by two reverts
  // becomes proposable again once those events age out - roughly one
  // mesocycle, an existing lifecycle boundary rather than an invented
  // duration. Reinstall does not resurrect it either: restored events keep
  // their true recorded_at, so an old revert stays outside the window.
  const addedThisWeek = new Set();
  const revertCounts = {};
  for (const ev of recentSessionEvents) {
    if (!ev || !ev.muscle) continue;
    const code = ev.decision ?? ev.reasonCode;
    if (code && code.startsWith('session_add') && (ev.createdAt ?? 0) >= weekStartMs) {
      addedThisWeek.add(ev.muscle);
    }
    if (code === 'session_adjustment_reverted') {
      revertCounts[ev.muscle] = (revertCounts[ev.muscle] ?? 0) + 1;
    }
  }

  const candidates = [];
  for (const muscle of muscleOrder) {
    const ex = firstExerciseForMuscle.get(muscle);
    const sig = muscleSignals[muscle] ?? {};
    const plannedSets = ex.plannedSets;
    const displayName = sig.displayName || muscleDisplayName(muscle);
    const lk = landmarks[muscle] ?? VOLUME_LANDMARKS[muscle] ?? {};
    const mev = lk.mev ?? 0;
    const mav = lk.mav ?? Infinity;
    const mrv = lk.mrv ?? Infinity;
    // Projected weekly sets for this muscle if today runs as planned.
    const projectedPlanned = (doneByMuscle[muscle] ?? 0) + plannedSets;
    // D219 (design 4.11): on a plan the new planner built, the +1 reads the
    // muscle's whole planned week and goes to the exercise with the most room
    // under its cap (null on every other plan: the rule below is unchanged).
    const addPlan = planAddTarget(exercisesForMuscle.get(muscle), doneByMuscle[muscle] ?? 0);
    let target = ex;
    let readWeek = false; // true when the +1 gate (not the easing) decided, so the signals record the week it read

    const lastTrainedAt = sig.lastTrainedAt ?? null;
    const trainedWithin72h = lastTrainedAt != null && (now - lastTrainedAt) <= HOURS_72 && (now - lastTrainedAt) >= 0;
    const lf = sig.lastFeedback ?? {};
    const lastJoint = lf.joint ?? 0;             // 0..3
    const lastPump = lf.pump ?? 3;               // 1..3 (None/Mild/Good)
    const lastPerformance = lf.performance ?? 2; // 1=exceeded 2=met 3=struggled 4=failed

    // sore-for-M = (fresh check-in flagged M) OR (came in "Sore" today AND M
    // was trained in the most recent session ≤72h ago).
    const checkinFresh = sig.checkinAt != null && (now - sig.checkinAt) <= DAYS_4 && (now - sig.checkinAt) >= 0;
    const checkinSoreForM = checkinFresh && !!sig.checkinSore;
    const presessionSoreForM = sig.presessionSoreness === 3 && trainedWithin72h;
    const soreForM = checkinSoreForM || presessionSoreForM;
    const soreSource = presessionSoreForM ? 'recent' : 'checkin';

    let reasonCode = null;
    let setDelta = 0;
    let msgOpts = { muscleName: displayName };

    if (revertCounts[muscle] >= 2) {
      // Revert memory: the user has won this argument twice this meso. Hold.
      reasonCode = SESSION_REASON_CODES.HOLD_USER_PREF;
    } else if (lastJoint >= 2) {
      // R1: recent joint discomfort → hold, suppress any add.
      reasonCode = SESSION_REASON_CODES.HOLD_JOINT;
    } else if (soreForM && trainedWithin72h) {
      // R2: residual soreness on a recently trained muscle → drop 1 set, if the
      // landmark floor allows it (weekly stays ≥ mev) and the exercise keeps ≥1.
      if (projectedPlanned - 1 >= mev && plannedSets - 1 >= 1) {
        reasonCode = SESSION_REASON_CODES.DROP_RESIDUAL_SORENESS;
        setDelta = -1;
        msgOpts = { muscleName: displayName, source: soreSource, dayName: formatDay(lastTrainedAt) };
      }
      // else: clamped by the floor → silent (no event), an edge on very low
      // weekly volume where dropping further is inadvisable.
    } else if (soreForM) {
      // R3: sore but last trained >72h ago → stale/systemic, weekly's territory.
      reasonCode = SESSION_REASON_CODES.HOLD_STALE_SORENESS;
    } else {
      // R4 / R5: well-recovered, under-stimulated → consider +1.
      // C6 Phase 12 (D97): the feedback feeding this branch must be
      // RECENT. lastFeedback carries no date of its own and the soreness
      // branches are age-gated, so this was the one branch that survived
      // a long absence - a six-month-old "easy, mild pump" session read
      // as readiness for more volume on the first session back (absence
      // converted into evidence). Feedback older than the engine's
      // 14-day detraining boundary now certifies nothing; the branch
      // simply does not fire. Conservative only: no new adds, ever.
      const feedbackRecent = lastTrainedAt != null
        && (now - lastTrainedAt) <= DAYS_14 && (now - lastTrainedAt) >= 0;
      const stimulusReady =
        feedbackRecent &&
        lastPerformance <= 2 &&
        lastPump <= 2 &&
        (addPlan ? addPlan.exercise !== null : projectedPlanned < mav) &&
        !addedThisWeek.has(muscle);
      if (stimulusReady) {
        readWeek = !!addPlan;
        const blockedBySafety = safetyHold;
        const blockedByWeekly = weeklySignal === 'reduce';
        if (blockedBySafety) {
          reasonCode = SESSION_REASON_CODES.HOLD_SAFETY;       // R5
        } else if (blockedByWeekly) {
          reasonCode = SESSION_REASON_CODES.HOLD_WEEKLY_PRECEDENCE; // R5
        } else if (addPlan) {
          // R4 on a plan with facts: the planner's own limits (exercise cap,
          // session caps, the role's top) were checked when the target was
          // chosen, so the set can never pass any of them.
          reasonCode = SESSION_REASON_CODES.ADD_UNDER_STIMULUS;
          setDelta = +1;
          target = addPlan.exercise;
        } else if (projectedPlanned + 1 <= mrv && projectedPlanned + 1 <= mav) {
          // R4: clamp keeps projected ≤ mav (and ≤ mrv) — the session layer
          // never pushes a muscle past its working ceiling on its own.
          reasonCode = SESSION_REASON_CODES.ADD_UNDER_STIMULUS;
          setDelta = +1;
        }
      }
      // R6: default → no event, no line.
    }

    if (!reasonCode) continue;

    // R5 honesty holds surface only after a "Sharp" pre-session answer.
    const isPrecedenceHold =
      reasonCode === SESSION_REASON_CODES.HOLD_SAFETY ||
      reasonCode === SESSION_REASON_CODES.HOLD_WEEKLY_PRECEDENCE;
    const show = SESSION_SHOWN_CODES.has(reasonCode)
      || (isPrecedenceHold && presessionIntent === 'sharp');

    candidates.push({
      exerciseId: target.exerciseId,
      muscle,
      setDelta,
      adjustedSets: target.plannedSets + setDelta,
      plannedSets: target.plannedSets,
      reasonCode,
      reasonText: getSessionAdjustmentMessage(reasonCode, msgOpts),
      show,
      signals: {
        soreForM,
        soreSource: soreForM ? soreSource : null,
        lastTrainedAt,
        checkinAt: sig.checkinAt ?? null,
        presessionSoreness: sig.presessionSoreness ?? null,
        lastPump,
        lastPerformance,
        lastJoint,
        projectedPlanned: readWeek ? addPlan.projectedWeek : projectedPlanned,
        weeklySignal,
        safetyHold,
      },
    });
  }

  // Per-session cap: at most 2 ADJUSTED (nonzero delta) exercises. Recovery has
  // right of way, so drops are kept before adds when trimming. Holds (delta 0)
  // are unaffected — they cost no set change and stay logged.
  const nonzero = candidates.filter(c => c.setDelta !== 0);
  if (nonzero.length > 2) {
    const ranked = [...nonzero].sort((a, b) => a.setDelta - b.setDelta); // drops (−1) first
    const keep = new Set(ranked.slice(0, 2).map(c => c.exerciseId));
    return candidates.filter(c => c.setDelta === 0 || keep.has(c.exerciseId));
  }
  return candidates;
}

// Maps a session difficulty rating (1=Very Easy … 5=Brutal) to the adaptive
// engine's performance scale (1=exceeded … 4=failed), the same mapping
// WorkoutSummary uses when it runs the weekly adaptive engine. Null → 2 (met),
// a neutral read that triggers neither a drop nor an add on its own.
const _DIFFICULTY_TO_PERFORMANCE = { 1: 1, 2: 1, 3: 2, 4: 3, 5: 4 };

/**
 * Pure assembler: turns the raw reads (getSessionAdjustmentSignals + the
 * weekly/meso context) into the exact input object computeSessionAdjustments
 * expects. Kept pure and separate from the IO so the scale mappings (difficulty
 * → performance, sore-muscle CSV → keys, volumeSignal → reduce/hold/push) are
 * unit-testable without a database.
 */
export function buildSessionAdjustmentInput({
  todaysExercises = [],
  perMuscle = {},
  checkin = null,
  presessionSoreness = null,
  presessionIntent = null,
  coachOutput = null,
  isDeload = false,
  weeklyVolumeByMuscle = {},
  landmarks = {},
  recentSessionEvents = [],
  weekStartMs = 0,
  now = 0,
} = {}) {
  // Sore-muscle display names from the latest check-in → engine keys.
  const soreKeys = new Set();
  if (checkin && checkin.soreMuscles) {
    for (const name of String(checkin.soreMuscles).split(',').map(s => s.trim()).filter(Boolean)) {
      const keys = CHECKIN_MUSCLE_MAP[name] || [name.toLowerCase()];
      for (const k of keys) soreKeys.add(k);
    }
  }
  const checkinAt = checkin?.checkinAt ?? null;

  const muscleSignals = {};
  for (const ex of todaysExercises) {
    const m = ex.primaryMuscle;
    if (!m || muscleSignals[m]) continue;
    const last = perMuscle[m] ?? {};
    muscleSignals[m] = {
      lastTrainedAt: last.lastTrainedAt ?? null,
      lastFeedback: {
        pump: last.pump ?? 3,
        joint: last.joint ?? 0,
        performance: _DIFFICULTY_TO_PERFORMANCE[last.sessionDifficulty] ?? 2,
      },
      checkinSore: soreKeys.has(m),
      checkinAt,
      presessionSoreness: presessionSoreness ?? null,
      displayName: muscleDisplayName(m),
    };
  }

  const vs = coachOutput?.volumeSignal ?? 0;
  const weeklySignal = vs < 0 ? 'reduce' : vs > 0 ? 'push' : 'hold';

  return {
    todaysExercises,
    muscleSignals,
    weeklyContext: {
      doneThisWeekByMuscle: weeklyVolumeByMuscle,
      landmarks,
      weeklySignal,
      safetyHold: !!coachOutput?.safetyHold,
      isDeload: !!isDeload,
      weekStartMs,
    },
    recentSessionEvents,
    now,
    presessionIntent,
  };
}

/**
 * C12 job 1: ONE session's strength performance, as a single number.
 *
 * The BEST canonical eligible estimated max in the session — the same law
 * buildExerciseMetricSeries already uses for the Lift Progress e1RM chart
 * (`Math.max(..., calculate1RM(weight, reps))`), so the two surfaces cannot
 * describe the same history differently. Shared here rather than duplicated;
 * liftProgress calls this too.
 *
 * It is deliberately the BEST set, not the average. A plateau must answer
 * "has this exercise's best demonstrated performance stopped progressing?",
 * and workout STRUCTURE legitimately moves a mean without the athlete
 * changing: adding back-off sets, adding hypertrophy work, or shifting the
 * rep-range distribution all drag a session average around while the top set
 * climbs, and dropping back-offs lifts the average while nothing improved.
 *
 * Eligibility is the canonical law (isE1rmEligibleRow, C10D): warm-ups,
 * myo-rep and rest-pause rows are refused, because cluster rows store SUMMED
 * reps. The estimator is the canonical calculate1RM (C10L). Returns 0 when
 * the session holds no eligible loaded work.
 */
export function sessionBestE1rm(sets = []) {
  let best = 0;
  for (const s of Array.isArray(sets) ? sets : []) {
    // EL-7: this is a TREND representative (detectPlateau,
    // detectProgressionConsistency below), never a PR check, so circuit
    // sets are excluded here too - isTrendEligibleRow, not isE1rmEligibleRow.
    if (!isTrendEligibleRow(s)) continue;
    const weight = Number(s?.weight) || 0;
    const reps = Number(s?.actualReps ?? s?.actual_reps) || 0;
    if (weight <= 0 || reps <= 0) continue;
    const est = calculate1RM(weight, reps);
    if (est > best) best = est;
  }
  return best;
}

/**
 * N-05 (release audit): the session representative, by load semantics. For a
 * normal exercise it is the set behind sessionBestE1rm (null when nothing is eligible). On an
 * ASSISTED exercise the entered weight is the machine's assistance, so there is
 * no estimated max: the representative is the set with the LEAST assistance,
 * ties broken by more reps (the same ordering detectPR's assisted branch uses).
 */
function sessionRepresentative(sets, loadSemantics) {
  let best = null;
  if (loadSemantics !== 'assisted') {
    const e = sessionBestE1rm(sets);
    if (!(e > 0)) return null;
    // The set behind that figure, with the most reps where two tie, for the
    // comparison past the rep clamp.
    for (const s of sets) {
      const reps = Number(s?.actualReps ?? s?.actual_reps) || 0;
      if (sessionBestE1rm([s]) === e && !(best && best.reps >= reps)) best = { est: e, weight: Number(s.weight), reps };
    }
    return best;
  }
  for (const s of Array.isArray(sets) ? sets : []) {
    if (!isTrendEligibleRow(s)) continue;
    // Zero assistance is the BEST outcome (no help needed); a null or missing assistance is unknown and ignored.
    if (s?.weight == null || s.weight === '') continue;
    const weight = Number(s.weight);
    const reps = Number(s?.actualReps ?? s?.actual_reps) || 0;
    if (!Number.isFinite(weight) || weight < 0 || reps <= 0) continue;
    if (!best || weight < best.weight - 0.001 || (Math.abs(weight - best.weight) <= 0.001 && reps > best.reps)) {
      best = { weight, reps };
    }
  }
  return best;
}

/** Did `curr` beat `prev`? Same margin as before for loaded work, except that past the estimate's rep clamp, where it cannot move, more reps at the same weight are progress (engine review 2026-12-24, 3.11); assisted: less help at no fewer reps, or more reps at the same help (detectPR's assisted rules). */
function representativeProgressed(curr, prev, loadSemantics) {
  if (loadSemantics !== 'assisted') {
    if (curr.est > prev.est * E1RM_PROGRESS_MARGIN) return true;
    return Math.abs(curr.weight - prev.weight) <= 0.001
      && Math.min(curr.reps, prev.reps) >= E1RM_REP_CLAMP && curr.reps > prev.reps;
  }
  if (curr.weight < prev.weight - 0.001) return curr.reps >= prev.reps;
  return Math.abs(curr.weight - prev.weight) <= 0.001 && curr.reps > prev.reps;
}

// C12 job 1: "did this session beat the last one?" uses the app's EXISTING
// definition of a better estimated max — detectPR's 0.1% margin — rather than
// a new plateau-specific threshold.
const E1RM_PROGRESS_MARGIN = 1.001;

// C12 job 2: a plateau claims TIME, so the evidence must span time. Three
// sessions in one week is not a three-week plateau, and three sessions
// scattered across ten weeks is not one continuous stall. Reuses the existing
// 14-day plateau staleness concept as the maximum gap between consecutive
// pieces of evidence rather than introducing a second constant.
const PLATEAU_MIN_WEEKS = 3;
const PLATEAU_MIN_SPAN_DAYS = 14;
const PLATEAU_MAX_GAP_DAYS = 14;

/** Newest-first session timestamp: the latest set in the session. */
function sessionAt(sets = []) {
  let at = 0;
  for (const s of Array.isArray(sets) ? sets : []) {
    const t = Number(s?.createdAt ?? s?.created_at) || 0;
    if (t > at) at = t;
  }
  return at;
}

// Plateau detection for a specific exercise across sessions.
// exerciseSessions: array of sessions newest-first, each an array of sets for that exercise.
// Returns { plateau, consecutiveStalls, resolution, weeks, sessions, spanDays }
export function detectPlateau(exerciseSessions = [], _repMin = 6, _repMax = 12, { loadSemantics = 'total' } = {}) {
  // C10D RD6-3 (detection-basis half): only rows the app already accepts as
  // comparable progression evidence may decide this. isE1rmEligibleRow is
  // that existing law - the same one detectProgressionConsistency uses -
  // and it rejects warm-ups, myo-reps and rest-pause rows. Cluster sets
  // store SUMMED reps, so an unfiltered session average could invent a rep
  // jump that never happened (erasing a real plateau) or collapse one into
  // existence; a warm-up added or dropped between sessions could do the
  // same. Bad evidence must not decide that a lift is plateaued, in either
  // direction.
  //
  // Nothing else moves: the four-session window, the three adjacent
  // comparisons, the session-average basis, the +-0.01kg/+-0.5rep
  // thresholds and the 2/3-stall resolutions are all untouched. Sessions
  // left with no eligible rows drop out rather than counting as a stalled
  // comparison, and if fewer than three sessions survive the existing
  // insufficient/no-plateau state is returned - never a compensating
  // relaxation of the evidence requirement.
  const NONE = { plateau: false, consecutiveStalls: 0, resolution: null, weeks: null, sessions: 0, spanDays: 0 };
  // EL-7: isTrendEligibleRow, not isE1rmEligibleRow - a circuit set is
  // PR-eligible but must never decide a plateau (judging nothing, teaching
  // nothing).
  const eligibleSessions = (Array.isArray(exerciseSessions) ? exerciseSessions : [])
    .map((sets) => (Array.isArray(sets) ? sets.filter(isTrendEligibleRow) : []))
    .filter((sets) => sets.length > 0);
  if (eligibleSessions.length < 3) return NONE;

  // Look at up to the 4 most recent sessions (3 adjacent comparisons), so a
  // run of 3 consecutive stalls can actually be detected. The previous
  // slice(0, 3) only ever yielded 2 comparisons, capping consecutiveStalls
  // at 2, which made the "3+ stalls -> swap_exercise" resolution dead code.
  const recent = eligibleSessions.slice(0, 4);
  let consecutiveStalls = 0;

  for (let i = 0; i < recent.length - 1; i++) {
    // C12 job 1: compare each session's BEST eligible estimated max against
    // the previous session's. The old basis was the session AVERAGE weight
    // and average reps, which measured workout structure as much as
    // performance: three back-off sets added to an improving top set pulled
    // the mean down and read as a stall, and dropping back-offs lifted the
    // mean and read as progress.
    const curr = sessionRepresentative(recent[i], loadSemantics);
    const prev = sessionRepresentative(recent[i + 1], loadSemantics);
    if (!curr || !prev) continue;
    // "Progressed" is the app's existing better-estimated-max test (assisted: less assistance).
    // Engine review 2026-12-24 (3.2): newest first, so the run that ends today
    // stops at the first comparison that progressed; older stalls are over.
    if (representativeProgressed(curr, prev, loadSemantics)) break;
    consecutiveStalls++;
  }

  if (consecutiveStalls < 2) {
    return { ...NONE, consecutiveStalls };
  }
  // Assisted: less assistance across the stalled run is progress even when reps slipped on the way, so a run whose
  // assistance FELL is inconclusive, never a stall (no plateau, no swap advice).
  if (loadSemantics === 'assisted') {
    const run0 = recent.slice(0, consecutiveStalls + 1);
    const newestRep = sessionRepresentative(run0[0], loadSemantics);
    const oldestRep = sessionRepresentative(run0[run0.length - 1], loadSemantics);
    if (newestRep && oldestRep && newestRep.weight < oldestRep.weight - 0.001) return { ...NONE, consecutiveStalls };
  }

  // ── C12 job 2: the run must span real time, in LOCAL weeks ──────────────
  // The stalled run is the consecutiveStalls + 1 sessions ending at the
  // newest. Every date question below is answered with the app's DST-safe
  // local helpers, never by dividing milliseconds by a week constant.
  //
  // C13 job 2 separates two different questions that were sharing one
  // window. QUALIFICATION - "is there a current plateau at all?" - stays on
  // the recent four-session window, which is all it ever needed. DURATION -
  // "how far back does this stall actually reach?" - is a different
  // question, and answering it from the same four sessions under-reported a
  // genuine ten-week stall as three or four weeks. Once qualified, the run
  // is extended backwards through the FULL eligible history while the same
  // two laws keep holding: no progression, and no gap beyond the existing
  // 14-day continuity boundary.
  const run = recent.slice(0, consecutiveStalls + 1).map(sessionAt).filter((t) => t > 0);
  if (run.length < consecutiveStalls + 1) return { ...NONE, consecutiveStalls };
  for (let i = consecutiveStalls + 1; i < eligibleSessions.length; i++) {
    const olderAt = sessionAt(eligibleSessions[i]);
    if (!(olderAt > 0)) break;                       // undated: stop, never guess
    const gap = localDaysElapsed(olderAt, run[run.length - 1]);
    if (gap > PLATEAU_MAX_GAP_DAYS) break;           // the stall is not continuous here
    const older = sessionRepresentative(eligibleSessions[i], loadSemantics);
    const newer = sessionRepresentative(eligibleSessions[i - 1], loadSemantics);
    if (!older || !newer) break;
    if (representativeProgressed(newer, older, loadSemantics)) break; // real progression ends the stall
    run.push(olderAt);
  }
  const newest = run[0];
  const oldest = run[run.length - 1];

  // (a) at least three DISTINCT local calendar weeks. Mon/Wed/Fri in one
  //     week is three sessions, not a three-week plateau. Measured over the
  //     EXTENDED run, so a longer continuous stall only ever helps.
  const distinctWeeks = new Set(run.map((t) => localWeekStartMs(t))).size;
  // (b) at least a fortnight of local days end to end.
  const spanDays = localDaysElapsed(oldest, newest);
  // (c) no hole bigger than the existing 14-day plateau staleness boundary:
  //     week 1 / week 7 / week 10 is sparse history, not one current stall.
  let biggestGap = 0;
  for (let i = 0; i < run.length - 1; i++) {
    const gap = localDaysElapsed(run[i + 1], run[i]);
    if (gap > biggestGap) biggestGap = gap;
  }
  if (distinctWeeks < PLATEAU_MIN_WEEKS
    || spanDays < PLATEAU_MIN_SPAN_DAYS
    || biggestGap > PLATEAU_MAX_GAP_DAYS) {
    return { ...NONE, consecutiveStalls };
  }

  // C13 job 2: `weeks` now means ELAPSED duration, not a count of calendar
  // buckets touched. The old meaning called a 24-day stall "3 weeks" because
  // its evidence happened to fall in three calendar weeks; the two are
  // reported separately now so neither name is misleading. calendarWeeks is
  // retained because it is what the QUALIFICATION gate above tests.
  const durationWeeks = Math.max(1, Math.round(spanDays / 7));

  return {
    plateau: true,
    consecutiveStalls,
    sessions: run.length,
    // Elapsed duration of the continuous stall, in whole weeks.
    weeks: durationWeeks,
    durationWeeks,
    calendarWeeks: distinctWeeks,
    spanDays,
    resolution: consecutiveStalls >= 3
      ? 'swap_exercise'      // 3+ stalls: substitute this exercise for 4-6 weeks
      : 'change_rep_range',  // 2 stalls: try a different rep range (e.g. 15-20) for 3 weeks
    // C6 RD6-3 (D97-25) named the measured quantity because the session
    // AVERAGE could not support a "no progress" claim. C12 changed the
    // measurement to the BEST set, which CAN support it, and job 2
    // guarantees the time span, so the sentence now states both honestly.
    // It still invites a look rather than prescribing, and carries no
    // guilt language: nothing here says stuck, failing, behind or should.
    message: consecutiveStalls >= 3
      ? `Your best set here has not moved in about ${durationWeeks} weeks. Worth a look: a different exercise for this muscle for 4–6 weeks is a solid reset.`
      : `Your best set here has not moved in about ${durationWeeks} weeks. Worth a look: a higher rep range (15–20) for a few weeks can restart progress.`,
  };
}

/**
 * Campaign 9 closeout: progression consistency for ONE exercise.
 *
 * This is deliberately detectPlateau's mirror image, not a new formula. It
 * reuses that function's comparable-exposure model exactly: the same
 * newest-first session list, the same four-session window (three adjacent
 * comparisons), the same canonical eligibility (isE1rmEligibleRow, C10D) and
 * - since C13 job 1 - the same SESSION REPRESENTATIVE and the same progress
 * margin, so the app can never say a muscle is both progressing and
 * plateaued from the same data.
 *
 * C13 job 1: that mirror was BROKEN by Campaign 12. Plateau moved to the
 * best canonical eligible e1RM per session while this function kept
 * comparing session AVERAGE weight and AVERAGE reps, so one exercise history
 * could read 'progressing' for Campaign 9's ranking and 'plateaued' for the
 * user at the same moment - purely because the two summarised a session
 * differently. Both now call sessionBestE1rm and both call a gain
 * `curr > prev * E1RM_PROGRESS_MARGIN`.
 *
 * The question this answers is therefore "does this exercise's best
 * demonstrated strength performance show a consistent improving pattern?",
 * not "did the average set in the workout get heavier?" - a mean moves when
 * back-off sets are added or dropped without the athlete changing at all.
 *
 * WHAT THIS MEANS, AND WHAT IT DOES NOT
 *
 * 'progressing' says: this user has been able to add load or reps on this
 * exercise, recently, across enough sessions to mean something. That is an
 * observation about them and this movement.
 *
 * It is NOT a claim that the exercise produces more hypertrophy than any
 * other, and nothing may present it as one. Ordinary training logs cannot
 * support that construct.
 *
 * @param {Array<Array<object>>} exerciseSessions newest-first, one array of
 *   sets per session, all for the SAME exercise.
 * @returns {{status:'progressing'|'holding'|'insufficient', gains:number, comparisons:number}}
 */
export function detectProgressionConsistency(exerciseSessions = [], { loadSemantics = 'total' } = {}) {
  // EL-7: isTrendEligibleRow - a circuit set is never trend evidence.
  const eligible = (Array.isArray(exerciseSessions) ? exerciseSessions : [])
    .map((sets) => (Array.isArray(sets) ? sets.filter(isTrendEligibleRow) : []))
    .filter((sets) => sets.length > 0);
  // Same observation floor as detectPlateau: fewer than three sessions is
  // not a trend, it is a couple of data points.
  if (eligible.length < 3) return { status: 'insufficient', gains: 0, comparisons: 0 };

  const recent = eligible.slice(0, 4);
  let gains = 0;
  let comparisons = 0;
  for (let i = 0; i < recent.length - 1; i++) {
    // C13 job 1: the SAME representative and margin detectPlateau uses.
    const curr = sessionRepresentative(recent[i], loadSemantics);
    const prev = sessionRepresentative(recent[i + 1], loadSemantics);
    if (!curr || !prev) continue;
    comparisons += 1;
    if (representativeProgressed(curr, prev, loadSemantics)) gains += 1;
  }
  if (comparisons < 2) return { status: 'insufficient', gains, comparisons };
  // A majority of the recent comparisons moved. Anything less is honest
  // "holding", never a negative claim about the exercise.
  return { status: gains >= Math.ceil(comparisons / 2) ? 'progressing' : 'holding', gains, comparisons };
}

// T2 (elite coaching standards round one, 2026-12-20): a recovery week is HALF
// THE SETS at the SAME load, not a double cut. The reps used to be halved as
// well, which on a peak set taken one rep from failure lands near six reps in
// reserve while the app says four. Now the reps come down by three (about four
// in reserve from a set taken one from failure), never below 60% of the base
// reps, never above the base reps and never below one.
export function deloadRepsFor(baseReps) {
  const base = Math.max(1, Math.round(Number(baseReps) || 0));
  return Math.min(base, Math.max(1, Math.max(base - 3, Math.ceil(base * 0.6))));
}

// RP-classic deload prescription
// prevSets: last session's working sets for this exercise (to anchor week-1 loads)
// isFirstHalf: true = first 2 sessions of deload week (week-1 load, reps by deloadRepsFor)
//              false = last 2 sessions (50% of week-1 load, reps by deloadRepsFor)
// Returns array of { weight, reps, setType, rir, isDeload } per working set
export function generateDeloadPrescription(prevSets, isFirstHalf = true) {
  if (!prevSets || prevSets.length === 0) return [];

  // Engine review 2026-12-24 (3.15): a myo-rep or rest-pause row stores the SUM
  // of its efforts (isE1rmEligibleRow), so its reps never size a straight set.
  const working = prevSets.filter(
    s => !['warmup', 'myo_reps', 'rest_pause'].includes(s.setType || s.set_type || 'straight'),
  );
  if (!working.length) return [];

  return working.map(set => {
    // CALC-6: clamp to >= 0 so a stray negative logged weight can't produce a
    // negative prescribed load (|| 0 only caught 0/null, not negatives).
    const baseWeight = Math.max(0, set.weight || 0);
    const baseReps = set.actualReps || set.actual_reps || set.reps || 8;
    const deloadWeight = isFirstHalf ? baseWeight : Math.round(baseWeight * 0.5 * 4) / 4;
    const deloadReps = deloadRepsFor(baseReps);

    return {
      weight: deloadWeight,
      reps: deloadReps,
      setType: 'straight',
      rir: 4,
      isDeload: true,
    };
  });
}

// Identify muscle groups that have been consistently below MEV across recent weeks.
// weeklyVolumeHistory: array of {muscle -> workingSets} objects, oldest first
// minWeeks: how many consecutive below-MEV weeks to flag (default 3)
// Returns array of { muscle, displayName, avgSets, mev, weeksBelow } sorted by priority
export function detectLaggingMuscles(weeklyVolumeHistory = [], minWeeks = 3) {
  if (weeklyVolumeHistory.length < minWeeks) return [];
  const recentWeeks = weeklyVolumeHistory.slice(-minWeeks);
  const results = [];
  for (const muscle of Object.keys(VOLUME_LANDMARKS)) {
    const { mev } = VOLUME_LANDMARKS[muscle];
    if (mev <= 0) continue; // skip muscles with no effective minimum (e.g. front delts)
    let weeksBelow = 0;
    let totalSets = 0;
    for (const week of recentWeeks) {
      const sets = week[muscle] ?? 0;
      totalSets += sets;
      if (sets < mev) weeksBelow++;
    }
    if (weeksBelow >= minWeeks) {
      results.push({
        muscle,
        displayName: muscleDisplayName(muscle),
        avgSets: Math.round((totalSets / recentWeeks.length) * 10) / 10,
        mev,
        weeksBelow,
      });
    }
  }
  // Sort: muscles with the most weeks below MEV first, then by largest deficit
  results.sort((a, b) =>
    b.weeksBelow - a.weeksBelow ||
    (b.mev - b.avgSets) - (a.mev - a.avgSets),
  );
  return results;
}
