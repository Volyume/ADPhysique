/**
 * Bulk operations for the Diary multi-select toolbar (GAP row 26).
 *
 * These run the BATCHED primitives of food/db.js (logFoodEntries /
 * updateFoodEntries / deleteFoodEntries / restoreFoodEntries; D230 R10), so
 * a selection is ONE transaction: one rollup recompute per touched day, one
 * sync schedule, and a failure part-way rolls the whole deed back instead of
 * leaving half of it written. Rollups, the sync queue and telemetry stay
 * consistent because the rows are written by the same validators and the
 * same INSERT/UPDATE as a single write. They take the enriched food_entries
 * rows the Diary already holds in memory (snake_case columns plus
 * _name/_brand) and operate over a selection.
 *
 * Move is the one with teeth: updateFoodEntries rewrites every column,
 * so a partial patch would null out the macros. entryToPatch always
 * sends the whole row and changes only what the caller overrides.
 */
import {
  logFoodEntries, updateFoodEntry, updateFoodEntries, deleteFoodEntries, restoreFoodEntries, isLoggableFoodEntry, getFoodEntriesByIds,
} from './db';
import { cleanFoodNote } from './entryNote';
import { inDiaryOrder } from './diaryOrder';
import { parseLocalDay } from '../dayKey';
import { isSyncRef, syncedRowName, trackerOfRef } from './trackerSync/sources';
import { logError } from '../errorLog';

// The key of a toast that speaks for one diary food: a newer change to the food withdraws it (toast.hide).
export const entryToastKey = (id) => `diary-food:${id}`;

export function entryToPatch(entry, overrides = {}) {
  return {
    entryDate: entry.entry_date,
    mealSlot: entry.meal_slot,
    foodRef: entry.food_ref,
    quantityG: entry.quantity_g,
    kcal: entry.kcal,
    proteinG: entry.protein_g,
    carbsG: entry.carbs_g,
    fatG: entry.fat_g,
    fibreG: entry.fibre_g ?? null,
    weightState: entry.weight_state,
    ...overrides,
  };
}

// Is the stored row still what `patch` (the shape updateFoodEntry takes) left it as? Its place is not part of it, so
// a reorder never costs an Undo.
function isStill(row, patch) {
  const same = (stored, wrote) => wrote === undefined || (stored ?? null) === (wrote ?? null);
  // The cloud keeps a figure to its own number of decimals, and a pull may bring the row back so.
  const close = (stored, wrote) => same(stored, wrote) || (stored != null && wrote != null && Math.abs(stored - wrote) < 0.06);
  return !!row && row.deleted_at == null
    && same(row.entry_date, patch.entryDate) && same(row.meal_slot, patch.mealSlot) && same(row.food_ref, patch.foodRef)
    && close(row.quantity_g, patch.quantityG) && close(row.kcal, patch.kcal) && close(row.protein_g, patch.proteinG)
    && close(row.carbs_g, patch.carbsG) && close(row.fat_g, patch.fatG) && close(row.fibre_g, patch.fibreG)
    && same(row.weight_state, patch.weightState ?? undefined) && same(row.eaten_at, patch.eatenAt)
    && same(row.note, patch.note === undefined ? undefined : cleanFoodNote(patch.note) || null);
}

/**
 * Undo one edit: `before` is the entry as it was, `wrote` the patch the edit stored. The entry goes back only while it is
 * still as that edit left it, so an older toast can never overwrite a newer change. Returns whether it went back.
 */
export async function undoEntryEdit(userId, before, wrote) {
  const [now] = await getFoodEntriesByIds(userId, [before.id]);
  if (!isStill(now, wrote)) return false;
  return (await updateFoodEntry(before.id, userId, entryToPatch(before, { eatenAt: before.eaten_at ?? null, note: before.note ?? '' }))) !== false;
}

/**
 * Undo a copy: `copied` is copyEntriesToDate's own, `[{ id, patch }]`. A copied food the person has changed since is
 * theirs, so it stays. Returns how many stayed.
 */
export async function undoCopy(userId, copied) {
  const now = new Map((await getFoodEntriesByIds(userId, copied.map((c) => c.id))).map((r) => [r.id, r]));
  const untouched = copied.filter((c) => isStill(now.get(c.id), c.patch)).map((c) => c.id);
  if (untouched.length > 0) await deleteFoodEntries(userId, untouched);
  return copied.filter((c) => now.get(c.id)?.deleted_at === null && !untouched.includes(c.id)).length;
}

/**
 * The Undo of an add, made as soon as the rows are written: they are read back as stored, and pressing it removes only
 * those still so (undoCopy), once. An entry edited, moved or changed by sync since is kept. Resolves to the press,
 * which returns how many stayed and throws when nothing could be read back, so the failure is said.
 */
export async function undoForAdd(userId, ids) {
  let added = [];
  try {
    added = (await getFoodEntriesByIds(userId, ids))
      .map((row) => ({ id: row.id, patch: entryToPatch(row, { eatenAt: row.eaten_at ?? null, note: row.note ?? '' }) }));
  } catch (e) {
    logError('food.undoForAdd', e, { count: ids.length }); // the food is logged either way
  }
  let pressed = false;
  return async () => {
    if (pressed) return 0;
    pressed = true;
    if (added.length !== ids.length) throw new Error('the added food was not read back');
    return undoCopy(userId, added);
  };
}

export async function deleteEntries(userId, entries) {
  await deleteFoodEntries(userId, entries.map((e) => e.id));
}

// Undo a bulk delete (food audit F-1): restore each soft-deleted row by id.
export async function restoreEntries(userId, entries) {
  await restoreFoodEntries(userId, entries.map((e) => e.id));
}

export async function moveEntriesToSlot(userId, entries, mealSlot) {
  const updates = entries
    .filter((e) => e.meal_slot !== mealSlot && !e._synced)
    .map((e) => ({ id: e.id, patch: entryToPatch(e, { mealSlot }) }));
  if (updates.length === 0) return;
  await updateFoodEntries(userId, updates);
}

/**
 * The moment a copied row was eaten (D230 R9): the SOURCE row's local clock
 * time (hours, minutes, seconds) on the TARGET day, so yesterday's 13:05
 * lunch is 13:05 on the day it is copied to. Computed on the local calendar
 * with the day-key helpers (parseLocalDay is the target's local midnight,
 * setHours moves along the local clock); never by adding whole days of
 * milliseconds, which is an hour out across a GMT/BST change (the copy of a
 * March 13:05 into April would read 14:05). A wall-clock time that does not
 * exist on the target day (01:30 on the spring-forward night) lands on the
 * hour the clock moved to. Returns null for a source with no usable time, so
 * the caller leaves eatenAt unset and the write stamps the target's "now",
 * as a single write does.
 */
export function eatenAtOnDate(sourceEatenAtMs, entryDate) {
  if (sourceEatenAtMs == null || !Number.isFinite(Number(sourceEatenAtMs))) return null;
  const source = new Date(Number(sourceEatenAtMs));
  const day = parseLocalDay(entryDate);
  if (Number.isNaN(source.getTime()) || Number.isNaN(day.getTime())) return null;
  day.setHours(source.getHours(), source.getMinutes(), source.getSeconds(), 0);
  return day.getTime();
}

/**
 * A copy leaves out the food of a tracker that is still being followed: it
 * brings its own, so a copy would count it twice. `followed` is that tracker,
 * or null where none is followed and every row is the person's to copy.
 */
export function withoutFollowedRows(entries, followed) {
  if (!followed) return entries ?? [];
  return (entries ?? []).filter((e) => trackerOfRef(e.food_ref) !== followed);
}

/**
 * What a copy of this row is stored as: its food_ref and its note. A copy of a
 * tracker's meal is the person's own quick add (no tracker follows it), and an
 * unnamed one takes the tracker's name, never "Meal".
 */
function copiedAs(entry) {
  return {
    foodRef: isSyncRef(entry.food_ref) ? 'quick:adhoc' : entry.food_ref,
    note: syncedRowName(entry) ?? entry.note,
  };
}

/**
 * What makes two rows of one meal the same food, for every copy's "already
 * logged" check. A real food is its food_ref. A quick add has no food behind it
 * and they all share one ref, so it is its name with its stored energy and
 * amount, compared exactly. Read off the row the copy would write, so a row
 * and its own copy always match.
 */
export function copyKeyOf(entry, { withAmount = false } = {}) {
  const { foodRef, note } = copiedAs(entry);
  if (typeof foodRef !== 'string' || !foodRef.startsWith('quick:')) {
    return withAmount ? JSON.stringify([foodRef, entry.quantity_g]) : String(foodRef);
  }
  return JSON.stringify([foodRef, cleanFoodNote(note) || null, entry.kcal, entry.quantity_g]);
}

/**
 * The foods a day already holds, as `<meal>|<copyKeyOf>`, for a copy INTO that
 * day. The followed tracker's rows are in no meal, so they never stand in for a
 * food of the person's own. `slotOf` says which meal a stored meal_slot is
 * drawn in.
 */
export function loggedCopyKeys(entries, { followed = null, slotOf = (slot) => slot } = {}) {
  return new Set(withoutFollowedRows(entries, followed).map((e) => `${slotOf(e.meal_slot)}|${copyKeyOf(e)}`));
}

/**
 * Whether a day already holds a food, for a whole-day copy into it. Grouped by meal it is the same food in the same meal.
 * With the day as one list no meal is shown, so the meal is not compared: it is the same food in the same amount.
 */
export function copyChecker(entries, { grouped, followed = null, slotOf = (slot) => slot }) {
  const keyOf = (e) => (grouped ? `${slotOf(e.meal_slot)}|${copyKeyOf(e)}` : copyKeyOf(e, { withAmount: true }));
  const have = new Set(withoutFollowedRows(entries, followed).filter((e) => !e.is_planned).map(keyOf));
  return (e) => have.has(keyOf(e));
}

/**
 * Replay a set of entries onto another date.
 *
 * D138 (per-meal "Copy from yesterday"): an optional `mealSlot` filter copies
 * ONE slot's rows rather than a whole day, and the created entry ids are
 * returned (as `ids`, below) so the caller can offer a single Undo that
 * removes every copied row (the multi-entry undo pattern MyMealsScreen
 * already uses for a saved meal). Callers that copy a whole day pass no
 * options.
 *
 * D230 R9, for EVERY copy path (per meal, whole day, any day, "To today"):
 *  - A PLAN IS NEVER COPIED. Planned rows (is_planned = 1) are unconfirmed
 *    scaffolding, not food eaten ("planned is not eaten"), so they are
 *    filtered here in the lib, not left to each screen; a copy can never
 *    write a planned row, and can never turn one into an actual.
 *  - Each copied row keeps its time of day (eatenAtOnDate), and the
 *    copy reads in the order of the day it came from. A source row with no eaten_at gets the
 *    write's own "now".
 *  - weight_state and quantity_g carry over; food_ref is unchanged, except
 *    that a copy of a tracker-synced meal is written as a quick add.
 *
 * D230 R10: the copy is ONE logFoodEntries call, atomic: every row it writes
 * is validated as a single write is, and either all of them are copied or
 * none are. The ids come back in the day's order.
 *
 * A source row that could never be logged (a legacy row from an older build:
 * grams outside 1 to 5000, a macro out of bounds) is LEFT OUT before the
 * batch, by the same validator the write runs (isLoggableFoodEntry), and
 * counted in `skipped`. One rogue row therefore never makes a whole day
 * uncopyable, and the batch itself stays all-or-nothing. A planned row is not
 * "skipped": it was never a candidate (see above) and is not counted.
 *
 * @returns {Promise<{ ids: string[], skipped: number, copied: { id: string, patch: object }[] }>} the new entry ids
 *   (empty when nothing qualified), how many eaten source rows were left out
 *   for failing validation, and what each new entry was written as (undoCopy)
 */
export async function copyEntriesToDate(userId, entries, entryDate, { mealSlot = null } = {}) {
  // In the day's own order: the copy is stamped row by row, so it reads the same way.
  const rows = inDiaryOrder((entries ?? []).filter((e) => !e.is_planned && (!mealSlot || e.meal_slot === mealSlot)));
  const payloads = rows.map((e) => {
    const eatenAt = eatenAtOnDate(e.eaten_at, entryDate);
    const { foodRef, note } = copiedAs(e);
    return {
      entryDate,
      mealSlot: e.meal_slot,
      foodRef,
      quantityG: e.quantity_g,
      kcal: e.kcal,
      proteinG: e.protein_g,
      carbsG: e.carbs_g,
      fatG: e.fat_g,
      fibreG: e.fibre_g ?? null,
      weightState: e.weight_state,
      ...(eatenAt == null ? {} : { eatenAt }),
      // D230 R20: the note travels with the entry.
      ...(typeof note === 'string' && note !== '' ? { note } : null),
    };
  });
  // Judge the payload that would be written (eaten time and all), not the
  // source row: it is exactly what logFoodEntries will validate.
  const loggable = payloads.filter((p) => isLoggableFoodEntry(p));
  const skipped = payloads.length - loggable.length;
  if (loggable.length === 0) return { ids: [], skipped, copied: [] };
  const ids = await logFoodEntries(userId, loggable);
  return { ids, skipped, copied: ids.map((id, i) => ({ id, patch: loggable[i] })) };
}
