/**
 * Personal-record reset markers (LOC-970, LOC-960 piece 2).
 *
 * A "reset" tells the Records card to count personal records only from a
 * chosen moment onward. It NEVER deletes or edits a logged set: the markers
 * are a floor in time that the Records reads apply, nothing more.
 *
 * Shape (JSON, stored on the user's body profile row and synced with it):
 *   { all: <epochMs|null>, byExercise: { [exerciseId]: <epochMs> } }
 *
 * - `all` resets every exercise from that moment.
 * - `byExercise[id]` resets one exercise from that moment.
 * - The effective floor for an exercise is the LATER of the two, so a
 *   per-exercise reset made after an all-exercises reset moves that one
 *   exercise's floor forward, and an all-exercises reset made after it moves
 *   every floor forward.
 * - Undoing one kind of marker never touches the other kind.
 *
 * Pure: no I/O, no React, no clock. Every function returns a fresh value and
 * never mutates its input. Reads are tolerant (malformed input reads as no
 * markers); nothing here throws.
 */

/** @typedef {{ all: number|null, byExercise: Record<string, number> }} RecordsResets */

/** The state with no markers. Frozen so a caller cannot mutate the shared value. */
export const EMPTY_RECORDS_RESETS = Object.freeze({
  all: null,
  byExercise: Object.freeze({}),
});

/** A marker is a finite, positive epoch-ms timestamp. */
function _validMs(v) {
  return typeof v === 'number' && Number.isFinite(v) && v > 0;
}

/**
 * Read any stored shape into a fresh, well-formed value. Accepts null,
 * undefined, a JSON string or an object. Non-finite or non-positive
 * timestamps and non-string keys are ignored; malformed JSON reads as empty.
 * Never throws.
 * @param {unknown} raw
 * @returns {RecordsResets}
 */
export function normaliseRecordsResets(raw) {
  let value = raw;
  if (typeof value === 'string') {
    try {
      value = JSON.parse(value);
    } catch (_) {
      return { all: null, byExercise: {} };
    }
  }
  const out = { all: null, byExercise: {} };
  if (!value || typeof value !== 'object' || Array.isArray(value)) return out;
  if (_validMs(value.all)) out.all = value.all;
  const by = value.byExercise;
  if (by && typeof by === 'object' && !Array.isArray(by)) {
    for (const key of Object.keys(by)) {
      if (key.length > 0 && _validMs(by[key])) out.byExercise[key] = by[key];
    }
  }
  return out;
}

/** True when at least one marker (all-exercises or per-exercise) is set. */
export function hasAnyReset(resets) {
  const r = normaliseRecordsResets(resets);
  return r.all != null || Object.keys(r.byExercise).length > 0;
}

/**
 * The JSON string to store, or null when there are no markers at all.
 * @param {unknown} resets
 * @returns {string|null}
 */
export function serialiseRecordsResets(resets) {
  const r = normaliseRecordsResets(resets);
  if (r.all == null && Object.keys(r.byExercise).length === 0) return null;
  return JSON.stringify({ all: r.all, byExercise: r.byExercise });
}

/**
 * The effective floor, in epoch ms, below which sets do not count towards
 * records. 0 when no marker applies. `exerciseIds` is one id or an array of
 * equivalent ids (the same movement under different plan ids); the floor is
 * the later of the all-exercises marker and every matching per-exercise one.
 * @param {unknown} resets
 * @param {string|string[]|null|undefined} exerciseIds
 * @returns {number}
 */
export function recordsFloor(resets, exerciseIds) {
  const r = normaliseRecordsResets(resets);
  const ids = Array.isArray(exerciseIds) ? exerciseIds : [exerciseIds];
  let floor = r.all != null ? r.all : 0;
  for (const id of ids) {
    if (typeof id !== 'string') continue;
    if (Object.prototype.hasOwnProperty.call(r.byExercise, id) && r.byExercise[id] > floor) {
      floor = r.byExercise[id];
    }
  }
  return floor;
}

/** A copy with one exercise reset from `atMs`. An invalid id or time returns an unchanged copy. */
export function withExerciseReset(resets, exerciseId, atMs) {
  const r = normaliseRecordsResets(resets);
  if (typeof exerciseId === 'string' && exerciseId.length > 0 && _validMs(atMs)) {
    r.byExercise[exerciseId] = atMs;
  }
  return r;
}

/** A copy with one exercise's own marker removed. The all-exercises marker is untouched. */
export function withoutExerciseReset(resets, exerciseId) {
  const r = normaliseRecordsResets(resets);
  if (typeof exerciseId === 'string') delete r.byExercise[exerciseId];
  return r;
}

/** A copy with every exercise reset from `atMs`. Per-exercise markers are untouched. */
export function withAllReset(resets, atMs) {
  const r = normaliseRecordsResets(resets);
  if (_validMs(atMs)) r.all = atMs;
  return r;
}

/** A copy with the all-exercises marker removed. Per-exercise markers are untouched. */
export function withoutAllReset(resets) {
  const r = normaliseRecordsResets(resets);
  r.all = null;
  return r;
}

/**
 * THE one rule for whether a set counts towards records once a reset is in
 * force, shared by the PR check (setsSince below) and the Records tab
 * (exerciseHistory.js), so the two can never disagree: a set counts when it was
 * logged at or after the floor, and a set with no usable time counts too (it
 * cannot be shown to be older than the reset). With no floor everything counts.
 * @param {number|null|undefined} createdAtMs
 * @param {number} floorMs
 * @returns {boolean}
 */
export function countsAfterFloor(createdAtMs, floorMs) {
  const floor = Number(floorMs);
  if (!Number.isFinite(floor) || floor <= 0) return true;
  const at = Number(createdAtMs);
  return !Number.isFinite(at) || at <= 0 || at >= floor;
}

/**
 * The rows logged BEFORE `floorMs`: what "View records from before the reset" reads (LOC-1100). It is the exact
 * complement of `setsSince`, so a row is in one of the two and never both; a row with no usable time cannot be
 * shown to be older than the reset, so it is not here (it counts after the floor). With no floor there is no
 * "before", so the result is empty. Nothing is mutated and no stored set is touched.
 * @param {Array<object>} rows
 * @param {number} floorMs
 * @returns {Array<object>}
 */
export function setsBefore(rows, floorMs) {
  const list = Array.isArray(rows) ? rows : [];
  const floor = Number(floorMs);
  if (!Number.isFinite(floor) || floor <= 0) return [];
  return list.filter((row) => !countsAfterFloor(row?.createdAt ?? row?.created_at, floor));
}

/**
 * The rows logged at or after `floorMs`: what the records and the PR check
 * compare against once a reset is in force. A row with no usable time is kept
 * (it cannot be shown to be older than the reset). With no floor the input is
 * returned as it came. Nothing is mutated and no stored set is touched; this
 * only chooses which rows a record comparison reads.
 * @param {Array<object>} rows
 * @param {number} floorMs
 * @returns {Array<object>}
 */
export function setsSince(rows, floorMs) {
  const list = Array.isArray(rows) ? rows : [];
  const floor = Number(floorMs);
  if (!Number.isFinite(floor) || floor <= 0) return list;
  return list.filter((row) => countsAfterFloor(row?.createdAt ?? row?.created_at, floor));
}
