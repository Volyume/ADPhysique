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
    if (old._shortKeep === undefined) { delete next._shortKeep; delete next._shortOf; }
    next.routineExercise = { ...entry.routineExercise, recommendedSets: old.routineExercise?.recommendedSets };
    if (entry.exercise && entry.exercise.id === old.exercise?.id) {
      next.exercise = { ...entry.exercise, restSec: old.exercise.restSec };
    }
    return next;
  });
}

/**
 * The list after a swap, and where the logger stands in it. Never an append (owner, 24 Dec 2026: the old exercise stayed
 * and the new one landed at the end).
 *
 * - No working set logged on the slot: the new exercise takes the slot, same position, id and planned sets.
 * - Working sets logged: they stay under the exercise they were done on, which closes at that count, and the new
 *   exercise takes the planned sets still to do, directly after it.
 * - A superset or circuit member is replaced in its slot either way (its earlier sets stay on the slot), so the group
 *   keeps its members and its order.
 *
 * `_ownSets` marks a slot whose recommendedSets is its target outright, not the week's allocation for the exercise.
 *
 * @returns {{list: Array, index: number, split: boolean}}
 */
export function swapInList(list, index, {
  exercise, routineExercise = null, loggedSets = [], workingLogged = 0, plannedSets = 0, newSlotId, swapInSlot,
}) {
  const rows = [...(list || [])];
  const slot = rows[index];
  if (!slot) return { list: rows, index, split: false };
  if (!(workingLogged > 0) || slot.supersetGroupId != null) {
    rows[index] = swapInSlot(slot, { exercise, routineExercise, loggedSets });
    return { list: rows, index, split: false };
  }
  const closed = {
    ...slot,
    sets: Array.isArray(slot.sets) && slot.sets.length ? slot.sets : loggedSets,
    routineExercise: { ...slot.routineExercise, recommendedSets: workingLogged },
    _ownSets: true,
  };
  const added = {
    exercise,
    routineExercise: { ...routineExercise, id: newSlotId, recommendedSets: Math.max(1, (Number(plannedSets) || 0) - workingLogged) },
    sets: [],
    _userAdded: true,
    _ownSets: true,
    _swappedFrom: slotIdOf(slot),
  };
  rows.splice(index, 1, closed, added);
  return { list: rows, index: index + 1, split: true };
}

/**
 * A swap made after sets were logged is two slots in the workout and one row in the plan. For the finish prompt the
 * pair is read as that one row with its exercise swapped, as a swap before any set is.
 */
export function joinSwappedSlots(list) {
  const out = [];
  const ids = []; // the slot id each result entry was built from last, so a chain of swaps joins to its first row
  (list || []).forEach((entry) => {
    const at = entry?._swappedFrom != null ? ids.indexOf(entry._swappedFrom) : -1;
    if (at < 0) {
      out.push(entry);
      ids.push(slotIdOf(entry));
      return;
    }
    const { _shortKeep, _shortOf } = out[at]; // a row shortened for time is still one after the swap
    out[at] = {
      ...entry, routineExercise: { ...entry.routineExercise, id: slotIdOf(out[at]) }, ...(_shortKeep !== undefined ? { _shortKeep, _shortOf } : null),
    };
    ids[at] = slotIdOf(entry);
  });
  return out;
}
