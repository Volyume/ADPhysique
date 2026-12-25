/**
 * smartWarmup: the warm-up steps behind the logger's "Smart warm-up" (owner, 24 Dec 2026: "calculated warm up
 * towards their previous lifts ... intelligently").
 *
 * It replaces one fixed ramp (40, 60, 80% whatever the lift) with one chosen from the set it leads up to:
 *   - the working weight: typed or prescribed for the first working set, else the coach's suggestion, else the
 *     heaviest working set of the last workout (warmupTarget);
 *   - the working reps: five or fewer is heavy work and gets a last single near the working weight; more than ten
 *     gets two steps;
 *   - the lift: an isolation exercise needs one step, two when it is heavy; a light lift needs fewer;
 *   - the session: an exercise whose main muscle has already done working sets today gets a short ramp, or none
 *     when it is an isolation exercise.
 *
 * Every weight can be loaded: whole plate pairs on the person's own bar, the dumbbell rack the working weight is on,
 * real kettlebell sizes, 2.5 kg on anything else; 5 lb steps, worked out in pounds, for a pound lifter. No step ever
 * reaches the working weight. On an assistance machine more weight is EASIER, so its one step adds help.
 *
 * It only reads the coach's number, never changes it. The logger lines the rows up as ordinary warm-up sets (the
 * queue in warmupRamp.js) after an explicit tap; nothing here is added or logged for the person.
 *
 * Pure, no I/O, deterministic. Weights in and out are stored kilograms.
 */
import { kgToLb, lbToKg, loadFigure, unitWord, showLoad } from './gymLoad';
import { weightFigure } from './format';
import { KETTLEBELL_LADDER_KG } from './livePrescription';

// Share of the working weight, and reps. Reps fall as the weight climbs, so the ramp rehearses without tiring.
const HEAVY = [[0.4, 8], [0.6, 5], [0.8, 3], [0.9, 1]];
const MODERATE = [[0.4, 8], [0.6, 5], [0.8, 3]];
const TWO_STEPS = [[0.5, 8], [0.75, 4]];
const LIGHT_COMPOUND = [[0.6, 8]];
const ONE_ISOLATION = [[0.5, 10]];
const WARM_HEAVY = [[0.6, 5], [0.8, 2]];
const WARM = [[0.6, 5]];

const BAR_REPS = 10;
const HEAVY_MAX_REPS = 5;
const MODERATE_MAX_REPS = 10;
// Total load moved, in kg (a pair of dumbbells counts both).
const VERY_LIGHT_KG = 15;
const LIGHT_KG = 40;
const SINGLE_FROM_KG = 60;
// A plate step close to the empty bar adds nothing the bar did not.
const FIRST_PLATE_STEP = 1.5;
const HELP_STEP_KG = 10;
const HELP_STEP_LB = 20;

export const SMART_WARMUP_REASONS = Object.freeze({
  alreadyWarm: 'An earlier exercise has already warmed this muscle up.',
  shorter: 'Shorter, as an earlier exercise already worked this muscle.',
});

const isWorking = (s) => (s?.setType ?? s?.set_type ?? 'straight') !== 'warmup';
const positive = (v) => {
  const n = Number(v);
  return v != null && v !== '' && Number.isFinite(n) && n > 0 ? n : null;
};

/**
 * The weight to warm up towards, in stored kilograms.
 * @param {{entryKg?: *, suggestedKg?: *, lastSets?: object[], assisted?: boolean}} input
 * @returns {{kg: number, source: 'entry'|'suggested'|'last'}|null}
 */
export function warmupTarget({ entryKg, suggestedKg, lastSets = [], assisted = false } = {}) {
  const entry = positive(entryKg);
  if (entry) return { kg: entry, source: 'entry' };
  const suggested = positive(suggestedKg);
  if (suggested) return { kg: suggested, source: 'suggested' };
  const last = (lastSets || []).filter(isWorking).map((s) => positive(s?.weight)).filter(Boolean);
  if (!last.length) return null;
  // The hardest set: on an assistance machine that is the least help.
  return { kg: assisted ? Math.min(...last) : Math.max(...last), source: 'last' };
}

/** The working reps the ramp is chosen by: the middle of the rep range, or the entry when it is outside the range. */
export function warmupReps(entryReps, band) {
  const typed = positive(entryReps);
  const min = positive(band?.min);
  const max = positive(band?.max) ?? min;
  if (!min) return typed;
  if (typed && (typed < min || typed > max)) return typed;
  return (min + max) / 2;
}

/** True when another exercise with the same main muscle has a working set logged this session. */
export function muscleAlreadyWorked(workoutExercises, currentIndex) {
  const muscleOf = (ex) => String(ex?.primaryMuscle ?? ex?.primary_muscle ?? '').trim().toLowerCase();
  const muscle = muscleOf(workoutExercises?.[currentIndex]?.exercise);
  if (!muscle) return false;
  return workoutExercises.some((slot, i) => {
    const own = i !== currentIndex && muscleOf(slot?.exercise) === muscle && (slot?.sets || []).some(isWorking);
    return own || (slot?.swappedOutSets || []).some((g) => muscleOf(g?.exercise) === muscle && (g?.sets || []).some(isWorking));
  });
}

function stepsFor({ reps, totalKg, isolation, muscleWarm }) {
  const heavy = reps != null && reps <= HEAVY_MAX_REPS;
  if (muscleWarm) return heavy && totalKg >= LIGHT_KG ? WARM_HEAVY : WARM;
  if (isolation) return totalKg >= LIGHT_KG ? TWO_STEPS : ONE_ISOLATION;
  if (totalKg < VERY_LIGHT_KG) return LIGHT_COMPOUND;
  if (totalKg < LIGHT_KG || (reps != null && reps > MODERATE_MAX_REPS)) return TWO_STEPS;
  return heavy && totalKg >= SINGLE_FROM_KG ? HEAVY : MODERATE;
}

const nearest = (value, step, from = 0) => from + Math.round((value - from) / step) * step;

// Dumbbell racks (the rule livePrescription reads them by): 1 kg steps under 10 kg, then 2 kg steps for a person
// lifting an even weight that is not on the 2.5 kg grid, 2.5 kg steps for everyone else.
function nearestDumbbell(target, working) {
  if (target < 10) return Math.max(1, Math.round(target));
  const on = (step) => Math.abs(working / step - Math.round(working / step)) < 1e-9;
  return Math.max(10, nearest(target, !on(2.5) && on(2) ? 2 : 2.5));
}

function nearestKettlebell(target) {
  const top = KETTLEBELL_LADDER_KG[KETTLEBELL_LADDER_KG.length - 1];
  if (target > top) return nearest(target, 4);
  return KETTLEBELL_LADDER_KG.reduce((best, bell) => (Math.abs(bell - target) < Math.abs(best - target) ? bell : best));
}

/**
 * The warm-up steps for one exercise.
 *
 * @param {object} input
 * @param {'weight_reps'|'reps_only'|string} [input.kind] the logger's set table kind
 * @param {number|string|null} input.workingKg stored kilograms (the assistance, on an assistance machine)
 * @param {number|null} [input.reps] working reps (warmupReps)
 * @param {object} [input.exercise] equipment, loadSemantics, compoundIsolation
 * @param {number} [input.barKg] the person's bar, already read through barKgFor
 * @param {'kg'|'lbs'} [input.unit] the gym unit
 * @param {boolean} [input.muscleWarm] muscleAlreadyWorked
 * @returns {{rows: {weight: number|string, reps: number}[], reason: string|null}} lightest first; no rows when no
 *   step fits, with the reason when there is one to give
 */
export function smartWarmup({ kind = 'weight_reps', workingKg, reps = null, exercise = null, barKg = 20, unit = 'kg', muscleWarm = false } = {}) {
  const isolation = (exercise?.compoundIsolation ?? exercise?.compound_isolation) === 'isolation';
  if (muscleWarm && isolation) return { rows: [], reason: SMART_WARMUP_REASONS.alreadyWarm };
  const reason = muscleWarm ? SMART_WARMUP_REASONS.shorter : null;

  // No load to climb with: one easy set at half the reps.
  if (kind === 'reps_only') {
    const target = positive(reps);
    return target && target >= 4 ? { rows: [{ weight: '', reps: Math.round(target / 2) }], reason } : { rows: [], reason: null };
  }
  if (kind !== 'weight_reps') return { rows: [], reason: null };
  const equipment = String(exercise?.equipment ?? exercise?.equipmentCategory ?? exercise?.equipment_category ?? '').toLowerCase();
  const bodyweight = /body\s*weight/.test(equipment);
  const workingStored = positive(workingKg);
  if (!workingStored) {
    const target = positive(reps);
    return bodyweight && target && target >= 4 ? { rows: [{ weight: 0, reps: Math.round(target / 2) }], reason } : { rows: [], reason: null };
  }

  const lb = unit === 'lbs';
  const working = lb ? kgToLb(workingStored) : workingStored;
  const toStored = (w) => (lb ? lbToKg(w) : Math.round(w * 1000) / 1000);
  const semantics = exercise?.loadSemantics ?? exercise?.load_semantics ?? 'total';
  const plate = lb ? 5 : 2.5;

  if (semantics === 'assisted') {
    return { rows: [{ weight: toStored(working + (lb ? HELP_STEP_LB : HELP_STEP_KG)), reps: 6 }], reason: null };
  }
  if (semantics === 'added_bodyweight' || bodyweight) {
    // Bodyweight alone first where the logger takes a zero, then half the added weight when that is worth a set.
    const rows = bodyweight ? [{ weight: 0, reps: 5 }] : [];
    const half = nearest(working / 2, plate);
    if (workingStored >= 10 && half > 0 && half < working) rows.push({ weight: toStored(half), reps: 3 });
    return { rows, reason };
  }

  const barbell = equipment.includes('barbell');
  const bar = lb ? kgToLb(barKg) : Number(barKg);
  if (barbell && !(working > bar)) return { rows: [], reason: null };
  const round = (target) => {
    if (barbell) return nearest(target, plate, bar);
    if (!lb && equipment.includes('dumbbell')) return nearestDumbbell(target, working);
    if (!lb && equipment.includes('kettlebell')) return nearestKettlebell(target);
    return nearest(target, plate);
  };

  const totalKg = workingStored * (semantics === 'per_hand' ? 2 : 1);
  const rows = [];
  if (barbell && !muscleWarm) rows.push({ weight: toStored(bar), reps: BAR_REPS });
  let previous = rows.length ? bar : 0;
  for (const [share, stepReps] of stepsFor({ reps: positive(reps), totalKg, isolation, muscleWarm })) {
    const w = round(working * share);
    if (!(w > previous) || !(w < working) || (barbell && w < bar * FIRST_PLATE_STEP)) continue;
    rows.push({ weight: toStored(w), reps: stepReps });
    previous = w;
  }
  return { rows, reason: rows.length ? reason : null };
}

const figure = (kg, unit) => weightFigure(loadFigure(kg, unit), unit === 'lbs' ? 1 : 2);

/**
 * A warm-up row's share of the working weight it leads up to: "50% of 60 kg". Worked from the weight actually on the row,
 * after plate and rack rounding, so the two figures always agree. Null where a share says nothing: no weight on the row
 * (bodyweight, reps only, not yet typed), no working weight, a row that reaches it, or an assistance machine.
 */
export function warmupShareText({ weightKg, targetKg, unit = 'kg', assisted = false } = {}) {
  const weight = positive(weightKg);
  const target = positive(targetKg);
  if (assisted || !weight || !target || weight >= target) return null;
  return `${Math.round((weight / target) * 100)}% of ${showLoad(target, unit)}`;
}

/** The steps as figures in the gym unit: "20, 40, 60 kg". Blank rows the person has yet to fill in are left out. */
export function warmupStepsText(weights, unit = 'kg') {
  const loads = (weights || []).filter((w) => w !== '' && w != null && Number.isFinite(Number(w))).map(Number);
  if (!loads.length) return '';
  const words = loads.map((w) => (w === 0 ? 'bodyweight' : figure(w, unit))).join(', ');
  return loads[loads.length - 1] === 0 ? words : `${words} ${unitWord(unit)}`;
}

/**
 * The one quiet line for a lined-up ramp: "Ramp to 100 kg: 20, 40, 60, 80, 90 kg."
 * @param {{weights: *[], targetKg: *, unit?: string, assisted?: boolean, repsOnly?: boolean, fromLast?: boolean}} input
 * @returns {string|null} null when there is nothing to describe
 */
export function describeSmartWarmup({ weights, targetKg, unit = 'kg', assisted = false, repsOnly = false, fromLast = false } = {}) {
  if (repsOnly) return 'One easy set at about half your reps.';
  const steps = warmupStepsText(weights, unit);
  const target = positive(targetKg);
  // Bodyweight alone: the one easy set of reps.
  if (steps && !target && (weights || []).every((w) => Number(w) === 0)) return 'One easy set at about half your reps.';
  if (!steps || !target) return null;
  const to = showLoad(target, unit);
  if (assisted) return `More help first: ${steps}, then ${to}.`;
  return `Ramp to ${to}${fromLast ? ', your top set last workout' : ''}: ${steps}.`;
}
