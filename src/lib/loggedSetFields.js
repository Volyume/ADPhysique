/**
 * loggedSetFields - the fields of a logged set that say how it was performed,
 * as opposed to what was prescribed for it (LOC-860, F-169 and F-171).
 *
 * Pure, no I/O.
 *
 * `rir` (reps in reserve) is a measurement of how the set felt. A deload or
 * reduction week prescribes a target RIR, and the logger used to copy that
 * target into the entry and then save it as the set's `rir`, so history,
 * exports and coach reads took a prescription for a measurement. The logger
 * has no RIR control (D14/D19), so a saved `rir` is null unless the entry says
 * the lifter gave it (`rirSource: 'lifter'`, which nothing sets today). The
 * prescribed target stays on the entry as `targetRir` and is never stored.
 *
 * `left_reps` and `right_reps` (migration 054) were written null, so the
 * columns and the per-side flow disagreed. The per-side flow takes ONE rep
 * count and uses it for both sides, so both columns carry that count; the set
 * is still one stored row whose `actual_reps` is that same count.
 */

/**
 * @param {{entry?: ?{rir?: *, rirSource?: string}, sideReps?: ?number}} input
 * @returns {{rir: ?number, leftReps: ?number, rightReps: ?number}}
 */
export function loggedSetFields({ entry = null, sideReps = null } = {}) {
  const rirValue = entry && entry.rirSource === 'lifter' && entry.rir != null && entry.rir !== ''
    ? parseInt(entry.rir, 10)
    : null;
  const bothSides = Number.isInteger(sideReps) && sideReps > 0 ? sideReps : null;
  return {
    rir: Number.isFinite(rirValue) ? rirValue : null,
    leftReps: bothSides,
    rightReps: bothSides,
  };
}

/**
 * The fields an edit of a logged set writes (LOC-860, F-171). Editing the rep
 * count of a set that carries per-side counts must move those counts with it,
 * or `actual_reps` and `left_reps`/`right_reps` disagree and sync pushes the
 * stale pair. A set that carries no sides gets none: an edit never invents
 * them. The edited count is a whole number, as the logger's own rules make it.
 *
 * @param {{set?: ?object, weight: *, actualReps: *}} input
 * @returns {{weight: *, actualReps: *, leftReps?: number, rightReps?: number}}
 */
export function editedSetFields({ set = null, weight, actualReps } = {}) {
  const has = (v) => v !== null && v !== undefined && v !== '';
  const carriesSides = !!set && (
    has(set.leftReps) || has(set.rightReps) || has(set.left_reps) || has(set.right_reps)
  );
  const count = parseInt(actualReps, 10);
  if (!carriesSides || !Number.isInteger(count) || count <= 0) return { weight, actualReps };
  return { weight, actualReps, leftReps: count, rightReps: count };
}
