/**
 * The live workout's slots, as pure list work (no store, no database).
 *
 * A slot is one row of the logger's exercise list. Its id
 * (`routineExercise.id`) is minted when the workout is loaded and survives a
 * reorder, a session swap and a relaunch, so a set saved for a slot is filed
 * by that id and never by "whatever is on screen when the save ends".
 */

const slotIdOf = (entry) => entry?.routineExercise?.id ?? null;

/** True when `entry` is still the slot and the exercise a save was started on. */
export function isSameSlot(entry, { slotId = null, exerciseId = null } = {}) {
  if (!entry) return false;
  if ((entry.exercise?.id ?? null) !== exerciseId) return false;
  return slotId == null || slotIdOf(entry) === slotId;
}

/** The slot's current position, or -1 (a missing id falls back to the exercise). */
export function slotIndex(list, { slotId = null, exerciseId = null } = {}) {
  const rows = Array.isArray(list) ? list : [];
  if (slotId != null) {
    const at = rows.findIndex((e) => slotIdOf(e) === slotId);
    if (at >= 0) return at;
  }
  return exerciseId == null ? -1 : rows.findIndex((e) => (e?.exercise?.id ?? null) === exerciseId);
}

/** The list with `set` appended to its own slot; unchanged when the slot is gone or already holds it. */
export function appendSetToSlot(list, slot, set) {
  const at = slotIndex(list, slot);
  if (at < 0 || !set) return list;
  return list.map((e, i) => {
    if (i !== at || (e.sets || []).some((s) => s.id === set.id)) return e;
    // The slot was swapped while the save ran: the set belongs to the exercise that left it.
    if ((e.exercise?.id ?? null) !== (slot.exerciseId ?? null)) {
      const groups = Array.isArray(e.swappedOutSets) ? e.swappedOutSets : [];
      const last = groups[groups.length - 1];
      if (last?.exercise?.id === slot.exerciseId) {
        return { ...e, swappedOutSets: [...groups.slice(0, -1), { ...last, sets: [...(last.sets || []), set] }] };
      }
      return { ...e, swappedOutSets: [...groups, { exercise: slot.exercise ?? { id: slot.exerciseId }, sets: [set] }] };
    }
    return { ...e, sets: [...(e.sets || []), set] };
  });
}

/** Where a logged set lives: the preferred slot when it holds the set, else whichever one does, else -1. */
export function entryIndexOfSet(list, setId, preferred = -1) {
  const rows = Array.isArray(list) ? list : [];
  const holds = (e) => (e?.sets || []).some((s) => s.id === setId);
  return holds(rows[preferred]) ? preferred : rows.findIndex(holds);
}

/**
 * Undo a shortened session (Time Crunch, the 15-minute starter): give back
 * what the shortening took (the skipped mark, the planned sets, the rest) and
 * leave everything done since exactly as it is: sets logged, exercises
 * swapped, added, removed or moved. Writing the old list back wholesale took
 * those sets off the screen while they stayed stored.
 */
export function restoreShortened(live, before) {
  const was = new Map((before || []).filter((e) => slotIdOf(e) != null).map((e) => [slotIdOf(e), e]));
  return (live || []).map((entry) => {
    const old = was.get(slotIdOf(entry));
    if (!old) return entry;
    const next = { ...entry };
    if (old._timeCrunchSkipped === undefined) delete next._timeCrunchSkipped;
    else next._timeCrunchSkipped = old._timeCrunchSkipped;
    next.routineExercise = { ...entry.routineExercise, recommendedSets: old.routineExercise?.recommendedSets };
    if (entry.exercise && entry.exercise.id === old.exercise?.id) {
      next.exercise = { ...entry.exercise, restSec: old.exercise.restSec };
    }
    return next;
  });
}
