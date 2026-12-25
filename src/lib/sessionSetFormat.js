/**
 * sessionSetFormat: the one way a logged set is described on every past-session
 * surface (workout summary, history, exercise detail) (LOC-868, F-233).
 *
 * Three screens used to describe the same set three ways: the summary passed
 * only weight and reps to the lockup (a 45-second plank printed "BW × 45"),
 * history built its own string, and exercise detail added suffixes by hand.
 * This module is the single reading of a set row:
 *
 *   - the text comes from formatLoggedSet, which already knows the exercise
 *     type (weight and reps, bodyweight reps, a duration, a distance);
 *   - a set that carries a load and reps (`load` is set) can be drawn as the
 *     SetLockup figure, every other kind is plain text and never draws "BW ×";
 *   - the set type is a word ("Warm-up", "Drop set", "Myo-reps", "Rest-pause",
 *     "Circuit", "Ballistic"), never a code, and a working set marked to failure
 *     says "To failure" in the same place;
 *   - warm-ups are collapsed into one line ("2 warm-up sets") instead of being
 *     dropped, and working sets stay one line each.
 *
 * Pure: no I/O, no store. Display only; stored sets are never changed.
 */
import { formatLoggedSet } from './workoutHelpers';
import { plural, SEP } from './displayFormat';
import { isToFailure, TO_FAILURE_LABEL } from './toFailure';

const SET_TYPE_WORDS = Object.freeze({
  warmup: 'Warm-up',
  dropset: 'Drop set',
  myo_reps: 'Myo-reps',
  rest_pause: 'Rest-pause',
});

const EVIDENCE_WORDS = Object.freeze({
  circuit: 'Circuit',
  ballistic: 'Ballistic',
  circuit_ballistic: 'Circuit, ballistic',
});

const LOAD_TYPES = new Set(['weight_reps', 'weighted_bodyweight', 'assisted_bodyweight']);

const typeOf = (s) => s?.setType ?? s?.set_type ?? 'straight';
const evidenceOf = (s) => s?.evidenceClass ?? s?.evidence_class ?? null;
const repsOf = (s) => s?.actualReps ?? s?.actual_reps ?? s?.reps ?? 0;

/** The word for a set's type (or its to-failure mark) and evidence class, or '' for a plain working set. */
export function setTypeWord(set) {
  const parts = [];
  const word = isToFailure(set) ? TO_FAILURE_LABEL : SET_TYPE_WORDS[typeOf(set)];
  if (word) parts.push(word);
  const evidence = EVIDENCE_WORDS[evidenceOf(set)];
  if (evidence) parts.push(evidence);
  return parts.join(', ');
}

/**
 * One set as the screens draw it.
 * @param {object} set  a logged set ({ weight, reps|actualReps, setType, evidenceClass })
 * @param {string} units  the person's gym-weight unit
 * @param {string} [exerciseType]
 * @returns {{ text: string, typeWord: string, load: { weight: number, reps: number }|null }}
 *   `load` is non-null only when the set is a load and reps, so a screen may draw
 *   it with SetLockup; otherwise draw `text`.
 */
export function describeSet(set, units, exerciseType) {
  const type = exerciseType || set?.exerciseType || 'weight_reps';
  const { text } = formatLoggedSet(set || {}, units, type);
  const weight = Number(set?.weight);
  const reps = Number(repsOf(set));
  const drawsAsLoad = LOAD_TYPES.has(type) && Number.isFinite(weight) && weight > 0 && Number.isFinite(reps) && reps > 0;
  return {
    text,
    typeWord: setTypeWord(set),
    load: drawsAsLoad ? { weight, reps } : null,
  };
}

/**
 * The lines for one exercise's sets: working sets one by one in logged order,
 * warm-ups folded into one line.
 * @param {object[]} sets
 * @param {{ units?: string, exerciseType?: string }} [opts]
 * @returns {{ lines: Array<{ key: string, text: string, typeWord: string, load: object|null }>,
 *   warmupLine: string|null, warmupCount: number, workingCount: number, isEmpty: boolean }}
 */
export function describeExerciseSets(sets, opts = {}) {
  const list = Array.isArray(sets) ? sets.filter(Boolean) : [];
  const lines = [];
  let warmupCount = 0;
  list.forEach((s, i) => {
    if (typeOf(s) === 'warmup') { warmupCount += 1; return; }
    lines.push({ key: s.id != null ? String(s.id) : `set-${i}`, ...describeSet(s, opts.units, opts.exerciseType) });
  });
  const warmupLine = warmupCount > 0 ? `${warmupCount} warm-up ${plural(warmupCount, 'set')}` : null;
  return { lines, warmupLine, warmupCount, workingCount: lines.length, isEmpty: list.length === 0 };
}

/**
 * The working lines folded into one chip per run of equal weight (F-229). A top
 * set then two back-offs, 100 kg × 5, 80 kg × 8, 80 kg × 8, is two chips:
 * "100 kg × 5" and "80 kg × 8, 8". Weight and reps stay paired, every set stays
 * visible and in the order it was logged; only neighbours merge, so a weight
 * that comes back later is its own chip, and so is the same weight under another
 * set type. A set with no load (a time, a distance, reps only) is never merged.
 * @param {Array<{ key: string, text: string, typeWord: string, load: { weight: number, reps: number }|null }>} lines
 * @returns {Array<{ key: string, text: string, typeWord: string, load: { weight: number, reps: number }|null, reps: number[] }>}
 */
export function groupSetRuns(lines) {
  const out = [];
  for (const line of Array.isArray(lines) ? lines : []) {
    const prev = out[out.length - 1];
    if (prev && line.load && prev.load && prev.load.weight === line.load.weight && prev.typeWord === line.typeWord) {
      prev.reps.push(line.load.reps);
      prev.text = `${prev.text}, ${line.load.reps}`;
    } else {
      out.push({ ...line, reps: line.load ? [line.load.reps] : [] });
    }
  }
  return out;
}

/**
 * One text line for a whole exercise: a chip per run of equal weight, the
 * warm-up fold last, parts joined with the one separator (a chip may carry
 * several reps, so a comma between chips would read as one more rep).
 */
export function summariseExerciseSets(sets, opts = {}) {
  const { lines, warmupLine } = describeExerciseSets(sets, opts);
  const parts = groupSetRuns(lines).map((l) => (l.typeWord ? `${l.text} (${l.typeWord.toLowerCase()})` : l.text));
  if (warmupLine) parts.push(warmupLine);
  return parts.join(SEP);
}
