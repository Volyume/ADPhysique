/**
 * The "to failure" mark (founder ruling, 24 Dec 2026): a fact about a working
 * set, said by the person who did it. The mark only: no effort picker, no RPE
 * and no reps in reserve go with it.
 *
 * It is NOT a set type. The set stays 'straight', so the engine, the records
 * and the volume counts read it as the working set it is, and no engine module
 * may read this file (toFailure.engineUnchanged.test.js pins both).
 *
 * Storage: `workout_sets.amrap_reps` = 1, on a working set. The name is older
 * than the use. The column has been in the local table, the cloud table, the
 * push and the pull since the first release; nothing ever wrote a value to it
 * and nothing but the sync layer ever read it, so the mark needs no migration
 * and an older build carries it untouched. Two nearer-sounding columns are
 * wrong: `failed` means "not completed" and takes a set out of the records,
 * and `is_amrap` stays set on an AMRAP set that was changed back to Working.
 * This module is the only place that knows the column.
 */

/** The words of the mark, as a label. In a sentence it is lower case. */
export const TO_FAILURE_LABEL = 'To failure';

/** The letter in the set number's place on the logger's row, beside W, D, M, R and A. */
export const TO_FAILURE_MARKER = 'F';

/** True for a working set that carries the mark. Any other set type never does, whatever its row holds. */
export function isToFailure(set) {
  if (!set || (set.setType ?? set.set_type ?? 'straight') !== 'straight') return false;
  return Number(set.amrapReps ?? set.amrap_reps) > 0;
}

/** The set fields that put the mark on (true) or take it off (false). */
export function toFailureFields(on) {
  return { amrapReps: on ? 1 : null };
}

/** The mark carried from one set object to another: nothing at all for a set without it. */
export function carryToFailure(set) {
  return isToFailure(set) ? toFailureFields(true) : {};
}
