// Strength standards: a best estimated max as a multiple of body weight, for
// men and for women.
//
// SOURCE: Strength Level (strengthlevel.com), "Strength Standards", the
// "Bodyweight Ratio" tables for the entire community, read 24 December 2026:
//   /strength-standards/bench-press, /squat, /deadlift, /shoulder-press and
//   /bent-over-row.
// Figures are the published ones, unrounded and unadjusted. The site bases
// them on lifts its own users enter, so they describe people who track their
// lifting, not the general public. They ignore age. The site calls the
// overhead press "Shoulder Press".
//
// A level is shown ONLY for the lifts below (lead ruling, 24 Dec 2026). A lift
// is known by its library row: the canonical name, barbell equipment, and not
// a custom exercise. A loose name match used to read a 200 kg hack squat
// machine as an "Elite" squat. Machines, cables, Smith machines, dumbbells and
// barbell variations with standards of their own (front squat, sumo or Romanian
// deadlift, incline or close-grip bench, seated press) have no level at all.
//
// Levels, ascending: [Beginner, Novice, Intermediate, Advanced, Elite]. A ratio
// below Beginner is labelled "Untrained", so the next milestone still shows.
import { survivorExerciseName } from './exercise/retiredIds';
import { calculate1RM } from './algorithms';
import { KG_PER_LB, isPoundUnit } from './format';

export const STRENGTH_STANDARDS = {
  bench: {
    lifts: ['Barbell Bench Press'],
    male: [0.50, 1.00, 1.25, 1.50, 2.00],
    female: [0.30, 0.50, 0.75, 1.10, 1.45],
  },
  squat: {
    // Both are the back squat; only where the bar sits differs.
    lifts: ['Barbell Back Squat', 'Low-Bar Back Squat'],
    male: [0.75, 1.25, 1.75, 2.25, 2.75],
    female: [0.50, 0.75, 1.25, 1.75, 2.25],
  },
  deadlift: {
    lifts: ['Conventional Deadlift'],
    male: [1.00, 1.50, 2.00, 2.50, 3.25],
    female: [0.75, 1.00, 1.50, 2.00, 2.50],
  },
  ohp: {
    lifts: ['Barbell Overhead Press'],
    male: [0.35, 0.55, 0.80, 1.05, 1.35],
    female: [0.20, 0.35, 0.50, 0.70, 0.95],
  },
  row: {
    lifts: ['Barbell Row (Bent Over)'],
    male: [0.50, 0.75, 1.00, 1.50, 1.75],
    female: [0.30, 0.45, 0.70, 0.95, 1.25],
  },
};

export const LEVEL_LABELS = ['Beginner', 'Novice', 'Intermediate', 'Advanced', 'Elite'];

const KEY_BY_LIFT = new Map(
  Object.entries(STRENGTH_STANDARDS).flatMap(([key, std]) => std.lifts.map((name) => [name, key])),
);

/** Whether there is a table for this sex. Anything but 'male' or 'female' has none, so no level is shown. */
export function hasStandardsForSex(sex) {
  return sex === 'male' || sex === 'female';
}

/**
 * Which standard (if any) a library exercise is scored against. The key is
 * also the identity a standing counts by (B4, progress-tab audit 2026-09-24):
 * two lifts on one standard are one main lift.
 *
 * @param {{name?: string, equipment?: string, isCustom?: any}|null} exercise - the exercise ROW, never a bare name
 * @returns {string|null} a STRENGTH_STANDARDS key, or null
 */
export function matchStandardKey(exercise) {
  if (!exercise || typeof exercise !== 'object' || typeof exercise.name !== 'string') return null;
  if (exercise.equipment !== 'barbell') return null;
  if (exercise.isCustom ?? exercise.is_custom) return null;
  return KEY_BY_LIFT.get(survivorExerciseName(exercise.name)) ?? null;
}

/**
 * The strength level for an exercise, its best estimated max and a body weight.
 *
 * @param {object} exercise   - the library exercise row
 * @param {number} oneRm      - estimated max, in the same unit as bodyweight
 * @param {number} bodyweight - latest body weight
 * @param {string} sex        - 'male' or 'female'; anything else has no level
 * @returns {null | {
 *   label: string,            // 'Untrained' | 'Beginner' | ... | 'Elite'
 *   ratio: number,            // oneRm / bodyweight
 *   nextTarget: number|null,  // weight (same unit) needed for the next level
 *   nextLabel: string|null,   // name of the next level, if any
 * }}
 */
export function getStrengthLevel(exercise, oneRm, bodyweight, sex) {
  if (!(oneRm > 0) || !(bodyweight > 0) || !hasStandardsForSex(sex)) return null;
  const key = matchStandardKey(exercise);
  if (!key) return null;
  const levels = STRENGTH_STANDARDS[key][sex];
  const ratio = oneRm / bodyweight;
  // The tolerance keeps a lift that is exactly on a threshold on it (61.6 / 56 in floating point).
  const reached = levels.filter((level) => ratio >= level - 1e-9).length;
  const nextRatio = levels[reached];
  return {
    label: STRENGTH_TIERS[reached],
    ratio,
    nextTarget: nextRatio ? nextRatio * bodyweight : null,
    nextLabel: nextRatio ? LEVEL_LABELS[reached] : null,
  };
}

/**
 * The lightest barbell load (kg), on the gym unit's plate steps (2.5 kg or
 * 5 lb), whose set of `reps` estimates a max at the next level. It inverts the
 * app's own estimate, so logging that set moves the level. Null at the top
 * level or without a level.
 */
export function nextLevelLoadKg(level, { units = 'kg', reps = 5 } = {}) {
  const target = level?.nextTarget;
  if (!(target > 0)) return null;
  const step = isPoundUnit(units) ? 5 * KG_PER_LB : 2.5;
  return Math.ceil(target / calculate1RM(1, reps) / step - 1e-9) * step;
}

// All tiers low to high, including the below-Beginner "Untrained" floor, so a
// standing can be averaged across lifts into a single overall label.
export const STRENGTH_TIERS = ['Untrained', ...LEVEL_LABELS];

/**
 * Roll the per-lift strength levels into one glanceable standing: an overall
 * tier across the tracked compounds (the rounded-down average), plus the
 * single nearest rank-up so the user has one concrete thing to chase.
 *
 * @param {Array<{lift: string, oneRm: number, level: {label, nextTarget, nextLabel}}>} entries
 * @returns {null | {
 *   count: number,
 *   overallLabel: string,
 *   nearest: null | { lift: string, toLabel: string, delta: number },
 * }}
 */
export function summariseStrengthStanding(entries) {
  const valid = (entries || []).filter(
    e => e && e.level && STRENGTH_TIERS.includes(e.level.label),
  );
  if (valid.length === 0) return null;

  const meanIdx =
    valid.reduce((sum, e) => sum + STRENGTH_TIERS.indexOf(e.level.label), 0) /
    valid.length;
  const overallLabel = STRENGTH_TIERS[Math.floor(meanIdx)];

  let nearest = null;
  for (const e of valid) {
    const { nextTarget, nextLabel } = e.level;
    if (nextTarget == null || nextLabel == null || e.oneRm == null) continue;
    const delta = nextTarget - e.oneRm;
    if (delta <= 0) continue; // already past it; the bucket will catch up
    if (!nearest || delta < nearest.delta) {
      nearest = { lift: e.lift, toLabel: nextLabel, delta };
    }
  }
  if (nearest) nearest.delta = Math.round(nearest.delta * 10) / 10;

  return { count: valid.length, overallLabel, nearest };
}
