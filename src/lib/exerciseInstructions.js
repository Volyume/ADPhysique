/**
 * exerciseInstructions.js — the structured instructions for a built-in
 * exercise (D151), read straight from the corpus by canonical name.
 *
 * The exercises table carries the joined `cue` paragraph for legacy
 * readers; the two surfaces that show instructions while someone is
 * standing at the rack (the active-workout exercise sheet and the
 * exercise detail screen) render the fields separately as Setup /
 * Execution / Watch, so the first visible layer reads in seconds.
 *
 * Returns null for a custom exercise or any name the corpus does not
 * know, so callers fall back to their own notes or default copy. A
 * retired name resolves to its survivor's instructions, matching how the
 * top-up already remaps those rows.
 */
import { CORPUS_BY_NAME } from './exerciseCorpus/index.js';

const lettersOf = (s) => String(s).toLowerCase().replace(/[^a-z0-9]/g, '');
const wordsOf = (s) => String(s).toLowerCase().split(/[^a-z0-9]+/).filter(Boolean).map((w) => w.replace(/s$/, ''));

/** A name fit to show: plain, short, written as a name (long words capitalised) with no notes, digits or slashes. */
const readsAsName = (alias) => alias.length <= 40
  && /^[A-Z][A-Za-z '&()-]*$/.test(alias) && !/\s-\s/.test(alias)
  && alias.split(/[^A-Za-z]+/).every((w) => w.length < 4 || w === 'with' || w === 'from' || /^[A-Z]/.test(w));

let corpusNames = null;
const isAnotherExercise = (key) => {
  corpusNames = corpusNames ?? new Set([...CORPUS_BY_NAME.keys()].map(lettersOf));
  return corpusNames.has(key);
};

/**
 * The other names a built-in exercise goes by, for the one line under its title. The search's own alias list also holds
 * scraped spellings (lower case, other languages, notes), which find an exercise but are not for showing: only one that
 * reads as a name, is not the title said shorter or longer and is not another exercise's own name; three at most. [] for a
 * custom exercise.
 */
export function otherNamesFor(exercise) {
  if (!exercise?.name) return [];
  if (exercise.isCustom === 1 || exercise.isCustom === true || exercise.is_custom === 1) return [];
  const aliases = Array.isArray(exercise.aliases) && exercise.aliases.length
    ? exercise.aliases : (CORPUS_BY_NAME.get(exercise.name)?.aliases ?? []);
  const seen = new Set([lettersOf(exercise.name)]);
  const title = new Set(wordsOf(exercise.name));
  const out = [];
  for (const alias of aliases) {
    if (typeof alias !== 'string' || !readsAsName(alias)) continue;
    const key = lettersOf(alias);
    if (seen.has(key) || isAnotherExercise(key)) continue;
    // The title said shorter, longer or in another order is not another name.
    const words = new Set(wordsOf(alias));
    if ([...words].every((w) => title.has(w)) || [...title].every((w) => words.has(w))) continue;
    seen.add(key);
    out.push(alias);
    if (out.length === 3) break;
  }
  return out;
}

export function instructionsFor(exercise) {
  if (!exercise || !exercise.name) return null;
  if (exercise.isCustom === 1 || exercise.isCustom === true || exercise.is_custom === 1) return null;
  let entry = CORPUS_BY_NAME.get(exercise.name);
  if (entry?.retiredInto) entry = CORPUS_BY_NAME.get(entry.retiredInto);
  if (!entry || typeof entry.setup !== 'string' || typeof entry.execution !== 'string') return null;
  return {
    setup: entry.setup,
    execution: entry.execution,
    watch: typeof entry.watch === 'string' && entry.watch.trim() ? entry.watch : null,
  };
}
