/**
 * unlikelyEntry.js: is a typed weight or rep count far outside what this person has done on this lift?
 *
 * The logger marks the box quietly and asks once before the set is saved; nothing is ever refused here. The limit comes
 * from the person's own working sets where there are any, wide enough that a real jump (a heavy single after sets of
 * eight, a lighter burnout set) never trips it, and is generous where there is no history. Only a number that is far
 * too BIG is unlikely: a light set is a warm-up, a deload or a bad day. Pure: no I/O, no clock. Weights are kilograms.
 */
const WEIGHT_NO_HISTORY_KG = 300;
const WEIGHT_NO_HISTORY_DUMBBELL_KG = 100;
const WEIGHT_NO_HISTORY_BIG_KG = 450;
const REPS_NO_HISTORY = 100;
// The lifts whose honest loads run far past a barbell's.
const BIG_LOAD = /leg press|calf|sled|hack squat|hip thrust|belt squat|trap bar|hex bar|deadlift|rack pull|yoke/i;

const num = (v) => {
  const n = typeof v === 'number' ? v : parseFloat(String(v ?? '').replace(',', '.'));
  return Number.isFinite(n) ? n : 0;
};
const typeOf = (ex) => ex?.exerciseType || ex?.exercise_type || 'weight_reps';

/** The heaviest weight, the best estimated max (Epley, reps to 12) and the most reps in the person's working sets. */
export function entryBests(history) {
  let weight = 0; let max = 0; let reps = 0;
  for (const s of Array.isArray(history) ? history : []) {
    if ((s?.setType ?? s?.set_type ?? 'straight') === 'warmup') continue;
    const w = num(s?.weight);
    const r = num(s?.actualReps ?? s?.actual_reps ?? s?.reps);
    if (r <= 0) continue;
    if (w > weight) weight = w;
    if (r > reps) reps = r;
    max = Math.max(max, w * (1 + Math.min(r, 12) / 30));
  }
  return { weight, max, reps };
}

/**
 * @param {{ weight: any, reps: any, exercise?: any, history?: Array<any>, best?: object, assisted?: boolean }} args
 *   best: entryBests(history) worked out beforehand, so a long history is not read again for every key typed.
 *   assisted: the figure is the help, so a big one is a lighter set and never unlikely.
 * @returns {{ weight: boolean, reps: boolean, heaviest: number, mostReps: number }}
 */
export function unlikelyEntry({ weight, reps, exercise = null, history = [], best: known = null, assisted = false }) {
  const type = typeOf(exercise);
  const best = known ?? entryBests(history);
  const out = { weight: false, reps: false, heaviest: best.weight, mostReps: best.reps };
  if (type === 'duration' || type === 'distance') return out;
  if (type !== 'reps_only' && !assisted) {
    const limit = best.weight > 0
      ? Math.max(best.max * 1.3, best.weight * 1.5, best.weight + 20)
      : BIG_LOAD.test(exercise?.name || '') ? WEIGHT_NO_HISTORY_BIG_KG
        : /dumbbell/i.test(exercise?.equipment || exercise?.name || '') ? WEIGHT_NO_HISTORY_DUMBBELL_KG
          : WEIGHT_NO_HISTORY_KG;
    out.weight = num(weight) > limit;
  }
  out.reps = num(reps) > (best.reps > 0 ? Math.max(best.reps * 3, 40) : REPS_NO_HISTORY);
  return out;
}

/** The one question, in plain words; null when nothing is unlikely. `load` writes a weight in the person's gym unit. */
export function unlikelyQuestion(flags, { weight, reps, load }) {
  if (!flags?.weight && !flags?.reps) return null;
  const title = flags.weight ? `Is ${load(num(weight))} right?` : `Is ${num(reps)} reps right?`;
  const parts = [];
  if (flags.weight) parts.push(flags.heaviest > 0 ? `The most you have logged on this lift is ${load(flags.heaviest)}.` : 'That is a very heavy set.');
  if (flags.reps) parts.push(flags.mostReps > 0 ? `The most reps you have logged on this lift is ${flags.mostReps}${flags.weight ? `, and this says ${num(reps)}` : ''}.` : 'That is a lot of reps.');
  return { title, message: `${parts.join(' ')} It counts towards your records once it is logged.`, field: flags.weight ? 'weight' : 'reps' };
}
