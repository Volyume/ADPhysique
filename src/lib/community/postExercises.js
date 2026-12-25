/**
 * What a shared workout says about its exercises. Pure, no device reads.
 *
 * A session post carries exercise names (`exercises`) and, since the owner's
 * ruling of 2026-12-25 (amends CR-05), one `{ id, sets }` per name in
 * `exerciseSets`: how many working sets, and the built-in library's id, or null
 * for the person's own exercise. A post from before that has names only.
 */
import { CORPUS, CORPUS_BY_NAME } from '../exerciseCorpus/index.js';
import { canonicalExerciseId } from '../exercise/canonicalId';
import { survivorExerciseId, survivorExerciseName } from '../exercise/retiredIds';
import { muscleDisplayName } from '../algorithms';

let nameById = null;

/** The library's own name for an id, following a retired one; null when this build does not know it. */
function libraryName(id) {
  if (!nameById) nameById = new Map(CORPUS.map((e) => [canonicalExerciseId(e.name), e.name]));
  return nameById.get(survivorExerciseId(id)) ?? null;
}

/**
 * The library id to put in a post, or null for anything that is not a library
 * exercise. A person's own exercise never matches, even when it shares a name.
 *
 * @param {{id?: (string|null), name?: string, isCustom?: boolean}} exercise
 */
export function libraryExerciseId({ id = null, name = '', isCustom = false } = {}) {
  if (isCustom) return null;
  const known = libraryName(id) ?? CORPUS_BY_NAME.get(survivorExerciseName(name))?.name ?? null;
  return known ? canonicalExerciseId(known) : null;
}

/** Read defensively: an old or malformed payload draws nothing, never throws. */
function text(value) { return typeof value === 'string' ? value.trim() : ''; }

/**
 * One row per exercise a session post carries. `sets` is null when the post has
 * no counts (or they do not line up with the names); `picture` is what the
 * thumbnail looks up.
 *
 * @param {object} payload a `session` payload
 * @param {number} max
 * @returns {Array<{name: string, label: string, sets: (number|null), picture: {name: string, isCustom?: boolean}}>}
 */
export function postExercises(payload, max) {
  const names = Array.isArray(payload?.exercises) ? payload.exercises : [];
  const counts = Array.isArray(payload?.exerciseSets) && payload.exerciseSets.length === names.length
    ? payload.exerciseSets : null;
  return names.map((raw, i) => {
    const name = text(raw);
    if (!name) return null;
    if (!counts) return { name, label: name, sets: null, picture: { name } };
    const id = text(counts[i]?.id);
    const n = Number(counts[i]?.sets);
    const sets = Number.isInteger(n) && n > 0 ? n : 0;
    return {
      name,
      label: sets ? `${sets} ${sets === 1 ? 'set' : 'sets'} ${name}` : name,
      sets,
      picture: id ? { name: libraryName(id) ?? name } : { name, isCustom: true },
    };
  }).filter(Boolean).slice(0, max);
}

function mainMuscle({ name, isCustom }) {
  return isCustom ? null : CORPUS_BY_NAME.get(survivorExerciseName(name))?.primaryMuscle ?? null;
}

/**
 * The main muscle of each exercise as a share of the working sets, or of the
 * exercises when the post has no counts. Largest first; equal shares keep the
 * order they were trained in. An exercise the library does not know is left out
 * rather than guessed at.
 *
 * @param {ReturnType<typeof postExercises>} exercises
 * @returns {{bySets: boolean, known: number, rows: Array<{key: string, label: string, value: number, valueText: string}>}}
 */
export function muscleSplit(exercises) {
  const list = exercises ?? [];
  const bySets = list.length > 0 && list.every((e) => e.sets != null);
  const totals = new Map();
  let known = 0;
  for (const e of list) {
    const muscle = mainMuscle(e.picture);
    const n = bySets ? e.sets : 1;
    if (!muscle || !n) continue;
    known += n;
    totals.set(muscle, (totals.get(muscle) ?? 0) + n);
  }
  const rows = [...totals].sort((a, b) => b[1] - a[1]).map(([key, value]) => ({
    key, label: muscleDisplayName(key), value, valueText: `${Math.round((value / known) * 100)}%`,
  }));
  return { bySets, known, rows };
}
