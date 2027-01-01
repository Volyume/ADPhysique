/**
 * Food domain SQLite CRUD.
 *
 * Locked schema: docs/DATABASE_SCHEMA_LOCKED.md (mirrors
 * supabase/migrate_015_food_logging.sql). Client-side tables are
 * created by SCHEMA_MIGRATIONS in database.js.
 *
 * Voice rules in returned strings: none directly here (this layer
 * deals with raw data). Surface copy lives in
 * COACHING_VOICE_SYNTHESIS_LOCKED.md and is applied by callers.
 */
import { db, runInTransaction } from '../database';
import { CURATED_MEALS, mealItems } from './curatedMeals';
import { scaleCuratedItems } from './mealSuggest';
import { resolveFoodRef, resolveFoodRefs } from './sources/localCache';
import { microSqlColumns, microSqlPlaceholders, microSqlUpsertExcluded, microValuesFromRow, microValuesFromInput } from './micronutrients';
import { isValidEntryGrams } from './servingEntry';
import { MAX_RECIPE_NOTES } from './recipeMethod';
import { nativeGramsForRef } from './cookYield';
import { serialisePortions } from './portions';
import { cleanFoodNote } from './entryNote';
import { todayLocalKey, localDayKey, parseLocalDay, addLocalCalendarDays } from '../dayKey';
import { fullDaysOf } from './fullDays';
// Single id generator (A2-036); aliased to keep the local uid() call sites.
import { generateUUID as uid } from '../uuid';
import { FOOD_SWAP_SCOPE, isFoodSwapScope } from './foodSwapScope';
import { FOOD_ENTRY_NOTE_PUSH, CUSTOM_FOOD_PORTIONS_PUSH, RECIPE_COOKED_WEIGHT_PUSH } from '../sync/featureFlags';
import { normaliseCookedWeight } from './recipeWeight';
import {
  isBoundedString,
  isLocalDayKey,
  isPersistedEpochMs,
  isStrictNumberInRange,
  parseCloudEpochMs,
} from '../numericBoundary';

// ─── food_entries (the diary) ────────────────────────────────────────────

// Ultimate-Audit item 12 (raw/cooked basis toggle, founder ruling
// NA-nutrition-1): the only three values weight_state may hold. Anything
// else (missing, stale client, corrupt sync payload) falls back to
// 'as_weighed' -- today's implicit meaning -- rather than guessing a basis.
const VALID_WEIGHT_STATES = new Set(['as_weighed', 'raw', 'cooked']);
const MAX_FOOD_METRIC = 100000;
const validFoodMetric = (value, { nullable = false } = {}) => (
  value == null ? nullable : isStrictNumberInRange(value, 0, MAX_FOOD_METRIC)
);
const validFoodIdentity = (entryDate, mealSlot, foodRef) => (
  isLocalDayKey(entryDate)
  && isBoundedString(mealSlot, 80)
  && isBoundedString(foodRef, 500)
);

function validDiaryNumbers(entry, { allowQuickZero = false } = {}) {
  const quantity = entry?.quantityG ?? entry?.quantity_g;
  const quickZero = allowQuickZero && quantity === 0;
  return typeof quantity === 'number'
    && (quickZero || isValidEntryGrams(quantity))
    && [entry?.kcal, entry?.proteinG ?? entry?.protein_g, entry?.carbsG ?? entry?.carbs_g,
      entry?.fatG ?? entry?.fat_g].every((value) => validFoodMetric(value))
    && validFoodMetric(entry?.fibreG ?? entry?.fibre_g, { nullable: true });
}
function _normaliseWeightState(v) {
  return VALID_WEIGHT_STATES.has(v) ? v : 'as_weighed';
}

// D215 (founder order 2026-10-02): food logged in a slot today stands down
// that slot's reminder for today (the meal reminders are re-laid through the
// scheduler's own gates, with the logged slot laid from tomorrow), and a
// planned-meal confirm re-checks whether anything is still unconfirmed, so
// the 20:00 nudge goes when the last planned meal is marked eaten. One
// re-lay per deed whatever the number of slots (the re-lay re-reads every
// slot; the scheduler serialises concurrent runs). Fire-and-forget and
// subtractive only; lazy-required so this module keeps no static
// notifications dependency.
function _standDownMealReminders(userId, entryDate, slots, { plannedConfirm = false } = {}) {
  try {
    const slot = (Array.isArray(slots) ? slots : []).find((s) => s != null && s !== '');
    if (slot != null) {
      // eslint-disable-next-line global-require
      const { standDownMeal } = require('../notifications/standDown');
      standDownMeal(String(slot), entryDate).catch(() => {});
    }
    if (plannedConfirm) {
      // eslint-disable-next-line global-require
      const { schedulePlannedMealConfirm } = require('../notifications/scheduler');
      schedulePlannedMealConfirm(userId).catch(() => {});
    }
  } catch (_) { /* notifications unavailable (tests): nothing to stand down */ }
}

// Item 12 (food data-layer audit 2026-10-16): a single write and its rollup
// run in the batch writes' runInTransaction. A test double of ../database
// that offers no runInTransaction runs the task as it is.
function _inTx(d, task) {
  return typeof runInTransaction === 'function' ? runInTransaction(d, task) : task();
}

// Food data-layer audit 2026-10-16, item 6: a planned meal that is cleared or
// deleted (not eaten) also changes whether anything is still unconfirmed
// today, so the 20:00 planned-meals nudge is re-checked through the same
// scheduler call the confirm paths make (D215). The scheduler keeps every gate
// of its own (the ED flag fails closed, quiet hours, the push budget).
function _recheckPlannedMealNudge(userId) {
  _standDownMealReminders(userId, null, [], { plannedConfirm: true });
}

// ─── "diary changed" signal (food data-layer audit 2026-10-16, item 7) ───
//
// Every write that changes diary rows tells its listeners, synchronously
// after its own commit, which person and which days changed:
// `{ userId, dates }`. The Diary listens so a write made elsewhere (a copy,
// an import, a sync pull, a planned day applied) shows without waiting for a
// focus. A listener can never break a write: each is called in its own
// try/catch and a throw is logged (scope only, no row, no figure).
const _diaryListeners = new Set();

/**
 * Listen for diary changes. `fn({ userId, dates })` is called after every
 * committed write that changed diary rows. Returns the unsubscribe function.
 *
 * @param {(evt: { userId: string, dates: string[] }) => void} fn
 * @returns {() => void}
 */
export function subscribeDiaryChanges(fn) {
  if (typeof fn !== 'function') return () => {};
  _diaryListeners.add(fn);
  return () => { _diaryListeners.delete(fn); };
}

/**
 * Tell every diary listener that `dates` changed for `userId`. Called by the
 * writes in this file and by the sync pull (foodDomain.js) once its rows and
 * rollups are applied. Never throws.
 */
export function notifyDiaryChanges(userId, dates) {
  if (_diaryListeners.size === 0) return;
  const list = [];
  for (const d of Array.isArray(dates) ? dates : [dates]) {
    if (typeof d === 'string' && d && !list.includes(d)) list.push(d);
  }
  if (list.length === 0) return;
  const evt = { userId, dates: list };
  for (const fn of [..._diaryListeners]) {
    try {
      fn(evt);
    } catch (e) {
      try {
        // eslint-disable-next-line global-require
        require('../errorLog').logError('food.diaryChanges.listener', e);
      } catch (_) { /* logging unavailable: the write already stands */ }
    }
  }
}

// Food data-layer audit 2026-10-16, item 5: a pulled row the appliers refuse
// (an out-of-range legacy row, a broken time) is still skipped, as before,
// but no longer silently: the table and the reason only, never an id, a day
// or a figure.
//
// Food review D7 (2026-10-16): tallied, not logged per row. A pull with many
// refused rows logged once per row; now the appliers only count, per table and
// per reason, and the pull (foodDomain _doPullAll) calls flushPullRejected()
// once at its end: one log per table, carrying the table, the count and the
// reasons tally only.
const _pullRejectTally = new Map(); // table -> { count, reasons: { [reason]: n } }

function _pullRejected(table, reason) {
  const t = _pullRejectTally.get(table) ?? { count: 0, reasons: {} };
  t.count += 1;
  t.reasons[reason] = (t.reasons[reason] ?? 0) + 1;
  _pullRejectTally.set(table, t);
}

/** Log the rows the appliers refused since the last flush, once per table, then clear. Never throws. */
export function flushPullRejected() {
  const entries = [..._pullRejectTally.entries()];
  _pullRejectTally.clear();
  for (const [table, { count, reasons }] of entries) {
    try {
      // eslint-disable-next-line global-require
      require('../errorLog').logWarn('food.pull.rejected', null, { table, count, reasons });
    } catch (_) { /* logging unavailable: the skip stands */ }
  }
}

// D230 R10: the ONE validator and the ONE insert behind logFoodEntry and
// logFoodEntries, so a row written in a batch is held to exactly what a row
// written alone is held to, and lands in exactly the same columns.
//
// Defence in depth (FOOD-001): the amount eaten must reconcile with the
// scaled macros. A quick-add carries no grams by design (foodRef 'quick:*',
// a deliberate quantity of 0 with macros entered directly), so 0 is allowed
// for it alone. Every real food must fall inside the shared 1 to 5000 g
// safety bound (isValidEntryGrams), the same gate FoodDetailSheet and the
// custom-food screen enforce. Anything else (negative, zero, blank, NaN, or
// over 5000 g) is rejected here so a corrupt weight can never be persisted as
// a diary row whose grams and macros disagree. Clamping is deliberately NOT
// used: the macros are already scaled by the caller for the passed grams, so
// silently changing the grams here would re-introduce the very mismatch.
//
// `label` names the caller in the thrown message ('logFoodEntry', or
// 'logFoodEntries (row 3)'). Returns what the insert needs beyond the entry.
// `keepUntimed` (logFoodEntries' option of the same name): an actual whose
// eatenAt is explicitly null keeps eaten_at NULL instead of earning "now".
function _prepareDiaryEntry(label, entry, now, { keepUntimed = false } = {}) {
  const note = cleanFoodNote(entry.note);
  const isQuickAdd = typeof entry.foodRef === 'string' && entry.foodRef.startsWith('quick:');
  const qtyIn = entry.quantityG;
  if (isQuickAdd) {
    if (qtyIn !== 0 && !isValidEntryGrams(qtyIn)) {
      throw new Error(`${label}: quick-add quantity must be 0 or between 1 and 5000 g`);
    }
  } else if (!isValidEntryGrams(qtyIn)) {
    throw new Error(`${label}: quantity must be between 1 and 5000 g`);
  }
  if (!validFoodIdentity(entry.entryDate, entry.mealSlot, entry.foodRef)
    || !validDiaryNumbers(entry, { allowQuickZero: isQuickAdd })
    || !isPersistedEpochMs(now)
    || (entry.eatenAt !== undefined && entry.eatenAt !== null && !isPersistedEpochMs(entry.eatenAt))
    || note === false) { // D230 R20: a note is a string of at most 120 characters, or absent
    throw new TypeError(`${label}: invalid food values`);
  }
  // is_planned=1 marks a meal-plan entry as scaffolding: excluded from the
  // rollup/adherence/FFM/sync until the user confirms they ate it (adherence
  // model 2026-06-15). Defaults to an actual (0).
  const isPlanned = entry.isPlanned ? 1 : 0;
  // Ultimate-Audit item 15 (D22 15b): a real (non-planned) log is an honest
  // "I ate this now" act, so it earns eaten_at = now unless the caller
  // explicitly supplies one. A planned meal-plan row has not been eaten yet
  // -- eaten_at stays NULL until it is confirmed (confirmPlannedEntry /
  // confirmPlannedDay), which is what stamps the real moment. A row written
  // with keepUntimed and an explicit null eatenAt (an imported row its file
  // did not time) is not an "I ate this now" act either, so it stays NULL,
  // the same honest "no known time" a bulk-confirmed day carries.
  let eatenAt;
  if (isPlanned) eatenAt = null;
  else if (Number.isFinite(entry.eatenAt)) eatenAt = entry.eatenAt;
  else eatenAt = keepUntimed && entry.eatenAt === null ? null : now;
  return {
    isPlanned,
    weightState: _normaliseWeightState(entry.weightState),
    eatenAt,
    note: note ?? null, // D230 R20: blank or absent saves NULL
  };
}

function _insertDiaryRow(d, userId, id, entry, prepared, loggedAt, now) {
  return d.runAsync(
    `INSERT INTO food_entries (
      id, user_id, entry_date, meal_slot, food_ref, quantity_g,
      kcal, protein_g, carbs_g, fat_g, fibre_g, logged_at,
      is_planned, weight_state, eaten_at, note, created_at, updated_at, sort_index
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id, userId, entry.entryDate, entry.mealSlot, entry.foodRef,
      entry.quantityG, entry.kcal, entry.proteinG,
      entry.carbsG, entry.fatG,
      entry.fibreG ?? null, loggedAt,
      prepared.isPlanned, prepared.weightState, prepared.eatenAt, prepared.note, now, now,
      loggedAt, // its place in the day: last (diaryOrder.js)
    ]
  );
}

// HP-2: source + slot only. The amount eaten (quantity_g) is the user's
// dietary content and does not belong in product telemetry.
function _foodRefSource(foodRef) {
  return foodRef?.startsWith('quick:') ? 'quick_add'
    : foodRef?.startsWith('custom:') ? 'custom'
      : 'global';
}

/**
 * Log a food entry for a user on a specific date and meal slot.
 * Macros are denormalised at log time so future edits to the
 * underlying food don't rewrite history.
 *
 * @param {string} userId
 * @param {object} entry
 * @param {string} entry.entryDate    - 'YYYY-MM-DD'
 * @param {'breakfast'|'lunch'|'dinner'|'preworkout'|'postworkout'|'snack'} entry.mealSlot
 * @param {string} entry.foodRef      - 'global:<uuid>' or 'custom:<uuid>'
 * @param {number} entry.quantityG
 * @param {number} entry.kcal
 * @param {number} entry.proteinG
 * @param {number} entry.carbsG
 * @param {number} entry.fatG
 * @param {number} [entry.fibreG]
 * @param {'as_weighed'|'raw'|'cooked'} [entry.weightState] - which basis the
 *   grams are in (Ultimate-Audit item 12). Defaults to 'as_weighed', today's
 *   behaviour: no conversion is ever performed, this is a stored label only.
 * @param {number} [entry.eatenAt] - ms epoch "time eaten" (Ultimate-Audit
 *   item 15, D22 15b). Defaults to the logging moment (now) for a real
 *   (non-planned) entry -- an individual log IS an honest "I ate this now"
 *   act. A planned (entry.isPlanned) row gets NULL instead: it has not been
 *   eaten yet, and confirming it later (confirmPlannedEntry /
 *   confirmPlannedDay) is what sets its real eaten_at.
 * @returns {Promise<string>} id of the new entry
 */
export async function logFoodEntry(userId, entry) {
  const now = Date.now();
  // The validation is _prepareDiaryEntry's (shared with logFoodEntries, so a
  // batch can never be looser than a single write); nothing is written until
  // it passes.
  const prepared = _prepareDiaryEntry('logFoodEntry', entry, now);
  const { isPlanned } = prepared;
  const d = await db();
  const id = uid();
  // Food data-layer audit 2026-10-16, item 12: the row and its day's rollup
  // commit together (the batch writes' runInTransaction), so a failed rollup
  // leaves no row the day's total does not count.
  await _inTx(d, async () => {
    await _insertDiaryRow(d, userId, id, entry, prepared, now, now);
    await recomputeRollup(userId, entry.entryDate);
  });
  notifyDiaryChanges(userId, [entry.entryDate]);
  // Per TELEMETRY_DASHBOARDS_LOCKED.md Panel 3 (food layer health).
  // Fire-and-forget; the track() call writes locally first so a
  // network outage does not block the user's diary entry.
  // Lazy-required so test environments that mock ./database can
  // skip pulling in the full supabase client.
  try {
    // eslint-disable-next-line global-require
    const { track } = require('../engineTelemetry');
    track(userId, 'food_logged', {
      food_ref_source: _foodRefSource(entry.foodRef),
      meal_slot: entry.mealSlot,
    }).catch(() => {});
    // E7.2 activation funnel: first-ever food logged (durable, once per user).
    // A real diary entry only, not planned scaffolding.
    if (!isPlanned) {
      // eslint-disable-next-line global-require
      const { trackFirst } = require('../telemetry/firsts');
      trackFirst(userId, 'first_food_logged').catch(() => {});
    }
  } catch (_) { /* tolerate test env without telemetry */ }
  if (!isPlanned) _standDownMealReminders(userId, entry.entryDate, [entry.mealSlot]); // D215
  _scheduleSync();
  return id;
}

/**
 * D230 R10: log N entries in ONE transaction.
 *
 * Built for the plate ("Log 3"), the copy paths (a meal, a day, "To today")
 * and anything else that writes several rows as one deed. Each row is held to
 * exactly what logFoodEntry holds a single row to (the shared
 * _prepareDiaryEntry: the 1 to 5000 g bound, the quick-add zero, the finite
 * macros, the identity, the planned row's NULL eaten_at; no clamping), and ALL
 * rows are validated BEFORE anything is written, so one bad row throws and
 * the diary is untouched. The inserts and the rollups then run in one
 * transaction, so a failure part-way rolls the whole write back: a person
 * never sees "2 of 3 foods were added".
 *
 * Once per deed, not once per row: ONE rollup recompute per distinct
 * entry_date (inside the transaction, so the rollup can never disagree with
 * the rows), ONE first-food telemetry, ONE meal-reminder stand-down per date
 * covering every actual slot written (a planned row stands nothing down,
 * D215), ONE sync schedule. The per-row `food_logged` telemetry event stays
 * per row: it is the dashboard's contract (Panel 3).
 *
 * `logged_at` is `now + index`, so the rows keep their write order exactly as
 * they had when each was its own write (the serving memory and the in-meal
 * order read logged_at). `created_at`/`updated_at` are `now`.
 *
 * Two options, both off by default (every existing caller is unchanged), for
 * a write that is NOT the person logging food in the app now (the food
 * history import, D230 R21):
 *  - `keepUntimed`: an actual whose `eatenAt` is explicitly `null` keeps
 *    eaten_at NULL (no time shown, ordered after the timed rows of its meal,
 *    left out of "Around this time"), instead of the write's own moment.
 *    An `eatenAt` left undefined still earns "now", as before.
 *  - `telemetry: false`: no per-row `food_logged` and no `first_food_logged`.
 *    An import is not a meal logged in the app: per-row events would flood
 *    the food panel with history, and the durable once-per-person first-food
 *    event would be spent on a file, so the person's own first log would
 *    never count. (A single content-free summary event would need a new name
 *    on the server's record_engine_telemetry allow-list, a cloud migration;
 *    none is sent until one exists.)
 * The rows are written exactly once, as they are meant to be: never inserted
 * and then corrected, since a row edited before its first push is bucketed
 * 'updated', which the server applies as a plain UPDATE of a row it does not
 * yet hold (supabase/migrate_195 food_sync_push), so it would never reach the
 * cloud.
 *
 * @param {string} userId
 * @param {object[]} entries - each as logFoodEntry's `entry`
 * `ids` (tracker sync) lets a caller name each new row's id, one per entry in
 * order, so the same meal gets the same row id on every device. Absent, each
 * row gets a fresh id as before.
 *
 * @param {{ keepUntimed?: boolean, telemetry?: boolean, ids?: string[]|null }} [options]
 * @returns {Promise<string[]>} the new ids, in the order of `entries`
 */
export async function logFoodEntries(userId, entries, { keepUntimed = false, telemetry = true, ids: givenIds = null } = {}) {
  if (!Array.isArray(entries)) throw new TypeError('logFoodEntries: entries must be an array');
  if (entries.length === 0) return [];
  if (givenIds !== null && (!Array.isArray(givenIds) || givenIds.length !== entries.length
    || !givenIds.every((id) => isBoundedString(id, 300)))) {
    throw new TypeError('logFoodEntries: ids must name every entry');
  }
  const now = Date.now();
  const prepared = entries.map((entry, i) => {
    const label = `logFoodEntries (row ${i + 1})`;
    if (!entry || typeof entry !== 'object') throw new TypeError(`${label}: invalid food values`);
    return _prepareDiaryEntry(label, entry, now, { keepUntimed: keepUntimed === true });
  });
  const dates = [];
  for (const entry of entries) if (!dates.includes(entry.entryDate)) dates.push(entry.entryDate);
  const d = await db();
  const ids = [];
  await _inTx(d, async () => {
    for (let i = 0; i < entries.length; i += 1) {
      const id = givenIds ? givenIds[i] : uid();
      // eslint-disable-next-line no-await-in-loop
      await _insertDiaryRow(d, userId, id, entries[i], prepared[i], now + i, now);
      ids.push(id);
    }
    for (const date of dates) {
      // eslint-disable-next-line no-await-in-loop
      await recomputeRollup(userId, date);
    }
  });
  // Committed. Everything below is best-effort and subtractive, as in
  // logFoodEntry: it can never fail the write.
  notifyDiaryChanges(userId, dates);
  if (telemetry !== false) {
    try {
      // eslint-disable-next-line global-require
      const { track } = require('../engineTelemetry');
      entries.forEach((entry) => {
        try {
          track(userId, 'food_logged', {
            food_ref_source: _foodRefSource(entry.foodRef),
            meal_slot: entry.mealSlot,
          }).catch(() => {});
        } catch (_) { /* one row's telemetry never blocks the next */ }
      });
      if (prepared.some((p) => !p.isPlanned)) {
        // eslint-disable-next-line global-require
        const { trackFirst } = require('../telemetry/firsts');
        trackFirst(userId, 'first_food_logged').catch(() => {});
      }
    } catch (_) { /* tolerate test env without telemetry */ }
  }
  for (const date of dates) {
    const slots = [];
    entries.forEach((entry, i) => {
      if (entry.entryDate === date && !prepared[i].isPlanned && !slots.includes(entry.mealSlot)) slots.push(entry.mealSlot);
    });
    if (slots.length > 0) _standDownMealReminders(userId, date, slots); // D215
  }
  _scheduleSync();
  return ids;
}

/**
 * Would this entry pass the diary's write validation? (D230 R9/R10 ruling.)
 *
 * The same shared validator logFoodEntry and logFoodEntries run, asked as a
 * yes or no instead of thrown, with no write and no side effect. A copy uses
 * it to leave out a source row that could never be logged (a legacy row from
 * an older build) BEFORE it hands the rest to the all-or-nothing batch, so
 * one rogue row can never make a whole day uncopyable. Anything that is not an
 * entry object is simply not loggable.
 *
 * @param {object} entry - as logFoodEntry's `entry`
 * @returns {boolean}
 */
export function isLoggableFoodEntry(entry) {
  try {
    _prepareDiaryEntry('isLoggableFoodEntry', entry, Date.now());
    return true;
  } catch (_) {
    return false;
  }
}

/**
 * Rebuild one exact serving-memory row from the diary's live ACTUAL evidence.
 * Planned and deleted rows are excluded in SQL, so a scaffolded meal or an
 * undone mistake can never teach quantity/frequency. Client-only derived data:
 * a conservative delete is preferable to retaining evidence we cannot prove.
 */
async function _rebuildSlotRecentFromActuals(d, userId, mealSlot, foodRef) {
  if (!userId || !mealSlot || !foodRef || foodRef.startsWith('quick:')) return;
  const row = await d.getFirstAsync(
    `WITH live AS (
       SELECT quantity_g, weight_state, logged_at
       FROM food_entries
       WHERE user_id = ? AND meal_slot = ? AND food_ref = ?
         AND deleted_at IS NULL AND is_planned = 0
     )
     SELECT COUNT(*) AS log_count,
            MAX(logged_at) AS last_logged_at,
            (SELECT quantity_g FROM live ORDER BY logged_at DESC LIMIT 1) AS last_quantity_g,
            (SELECT weight_state FROM live ORDER BY logged_at DESC LIMIT 1) AS last_weight_state
     FROM live`,
    [userId, mealSlot, foodRef],
  );
  const count = Number(row?.log_count) || 0;
  if (count <= 0 || !Number.isFinite(Number(row?.last_quantity_g))) {
    await d.runAsync(
      'DELETE FROM food_slot_recents WHERE user_id = ? AND meal_slot = ? AND food_ref = ?',
      [userId, mealSlot, foodRef],
    );
    return;
  }
  await d.runAsync(
    `INSERT INTO food_slot_recents
       (user_id, meal_slot, food_ref, log_count, last_logged_at, last_quantity_g)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(user_id, meal_slot, food_ref) DO UPDATE SET
       log_count = excluded.log_count,
       last_logged_at = excluded.last_logged_at,
       last_quantity_g = excluded.last_quantity_g`,
    [userId, mealSlot, foodRef, count, Number(row.last_logged_at) || 0,
      nativeGramsForRef(foodRef, Number(row.last_quantity_g), row.last_weight_state)],
  );
}

// D230 R10: the validator and the UPDATE behind updateFoodEntry and
// updateFoodEntries (the bulk "move"), shared so a row moved in a batch is
// held to exactly what a row edited alone is held to.
function _validEntryPatch(id, userId, patch) {
  return isBoundedString(id, 300) && isBoundedString(userId, 300)
    && validDiaryNumbers(patch, { allowQuickZero: patch?.foodRef?.startsWith?.('quick:') })
    && isBoundedString(patch?.mealSlot, 80)
    && isBoundedString(patch?.foodRef, 500)
    && (patch?.entryDate === undefined || isLocalDayKey(patch.entryDate))
    && (patch?.eatenAt === undefined || patch.eatenAt === null || isPersistedEpochMs(patch.eatenAt))
    && cleanFoodNote(patch?.note) !== false; // D230 R20
}

// Writes `patch` over the row `existing` describes and returns the entry_date
// the row now sits on. The caller recomputes the rollups and the serving
// memory; this is the one UPDATE.
async function _writeEntryPatch(d, userId, id, patch, existing, now) {
  const newDate = patch.entryDate ?? existing.entry_date;
  const weightState = _normaliseWeightState(patch.weightState);
  // Ultimate-Audit item 15 (D22 15b): the edit sheet offers a calm optional
  // "eaten at" time. `undefined` means the caller did not touch the field
  // (preserve whatever the entry already had, timed or not); an explicit
  // value (including null, "I don't know exactly") replaces it. This is the
  // one write path where a user can set a real eaten time on an entry that
  // was bulk-confirmed with none.
  const eatenAt = patch.eatenAt !== undefined
    ? (Number.isFinite(patch.eatenAt) ? patch.eatenAt : null)
    : (existing.eaten_at ?? null);
  // D230 R20: `undefined` keeps the note the row has; null, blank or text
  // replaces it (blank is NULL). Validated by _validEntryPatch before this.
  const cleanedNote = cleanFoodNote(patch.note);
  const note = cleanedNote !== undefined ? cleanedNote : (existing.note ?? null);
  await d.runAsync(
    `UPDATE food_entries SET
      entry_date = ?, meal_slot = ?, food_ref = ?, quantity_g = ?,
      kcal = ?, protein_g = ?, carbs_g = ?, fat_g = ?, fibre_g = ?,
      weight_state = ?, eaten_at = ?, note = ?, updated_at = ?
    WHERE id = ? AND user_id = ?`,
    [
      newDate, patch.mealSlot, patch.foodRef, patch.quantityG,
      patch.kcal, patch.proteinG, patch.carbsG, patch.fatG,
      patch.fibreG ?? null, weightState, eatenAt, note, now, id, userId,
    ]
  );
  return newDate;
}

export async function updateFoodEntry(id, userId, patch) {
  if (!_validEntryPatch(id, userId, patch)) {
    throw new TypeError('updateFoodEntry: invalid food values');
  }
  const d = await db();
  const now = Date.now();
  // Item 12 (food data-layer audit 2026-10-16): the edit, both days' rollups
  // and the serving memory commit together or not at all.
  const days = await _inTx(d, async () => {
    const existing = await d.getFirstAsync(
      `SELECT entry_date, meal_slot, food_ref, is_planned, eaten_at, note
       FROM food_entries WHERE id = ? AND user_id = ?`,
      [id, userId]
    );
    if (!existing) return null;
    const newDate = await _writeEntryPatch(d, userId, id, patch, existing, now);
    await recomputeRollup(userId, newDate);
    if (existing.entry_date !== newDate) {
      await recomputeRollup(userId, existing.entry_date);
    }
    if (!existing.is_planned) {
      await _rebuildSlotRecentFromActuals(d, userId, existing.meal_slot, existing.food_ref);
      if (existing.meal_slot !== patch.mealSlot || existing.food_ref !== patch.foodRef) {
        await _rebuildSlotRecentFromActuals(d, userId, patch.mealSlot, patch.foodRef);
      }
    }
    return [newDate, existing.entry_date];
  });
  if (!days) return false;
  notifyDiaryChanges(userId, days);
  _scheduleSync();
  return true;
}

/**
 * D230 R10: update N entries in ONE transaction (the Diary's bulk "Move to
 * another meal"). `updates` is `[{ id, patch }]`, each patch exactly what
 * updateFoodEntry takes; every patch is validated first (the same
 * _validEntryPatch), so one bad patch throws and nothing is written. Then the
 * UPDATEs run in one transaction with ONE rollup recompute per touched date
 * (the new day and the one it left), ONE serving-memory rebuild per distinct
 * (meal, food) an actual row left or joined, and ONE sync schedule. A row
 * that no longer exists is skipped, as updateFoodEntry returns false for it.
 * Returns how many rows were written.
 */
export async function updateFoodEntries(userId, updates) {
  if (!Array.isArray(updates)) throw new TypeError('updateFoodEntries: updates must be an array');
  if (updates.length === 0) return 0;
  for (const u of updates) {
    if (!u || !_validEntryPatch(u.id, userId, u.patch)) {
      throw new TypeError('updateFoodEntries: invalid food values');
    }
  }
  const d = await db();
  const now = Date.now();
  let written = 0;
  const dates = new Set();
  await runInTransaction(d, async () => {
    const memory = new Map();
    const remember = (slot, ref) => memory.set(`${slot}\u0000${ref}`, { slot, ref });
    for (const { id, patch } of updates) {
      // eslint-disable-next-line no-await-in-loop
      const existing = await d.getFirstAsync(
        `SELECT entry_date, meal_slot, food_ref, is_planned, eaten_at, note
         FROM food_entries WHERE id = ? AND user_id = ?`,
        [id, userId]
      );
      if (!existing) continue;
      // eslint-disable-next-line no-await-in-loop
      const newDate = await _writeEntryPatch(d, userId, id, patch, existing, now);
      written += 1;
      dates.add(newDate);
      dates.add(existing.entry_date);
      if (!existing.is_planned) {
        remember(existing.meal_slot, existing.food_ref);
        if (existing.meal_slot !== patch.mealSlot || existing.food_ref !== patch.foodRef) {
          remember(patch.mealSlot, patch.foodRef);
        }
      }
    }
    for (const date of dates) {
      // eslint-disable-next-line no-await-in-loop
      await recomputeRollup(userId, date);
    }
    for (const { slot, ref } of memory.values()) {
      // eslint-disable-next-line no-await-in-loop
      await _rebuildSlotRecentFromActuals(d, userId, slot, ref);
    }
  });
  if (written > 0) {
    notifyDiaryChanges(userId, [...dates]);
    _scheduleSync();
  }
  return written;
}

export async function deleteFoodEntry(id, userId) {
  const d = await db();
  const now = Date.now();
  // Item 12 (food data-layer audit 2026-10-16): the tombstone, the rollup and
  // the serving memory commit together or not at all.
  const existing = await _inTx(d, async () => {
    const row = await d.getFirstAsync(
      `SELECT entry_date, meal_slot, food_ref, is_planned
       FROM food_entries WHERE id = ? AND user_id = ?`,
      [id, userId]
    );
    if (!row) return null;
    await d.runAsync(
      `UPDATE food_entries SET deleted_at = ?, updated_at = ? WHERE id = ? AND user_id = ?`,
      [now, now, id, userId]
    );
    await recomputeRollup(userId, row.entry_date);
    if (!row.is_planned) {
      await _rebuildSlotRecentFromActuals(d, userId, row.meal_slot, row.food_ref);
    }
    return row;
  });
  if (!existing) return false;
  notifyDiaryChanges(userId, [existing.entry_date]);
  if (existing.is_planned) _recheckPlannedMealNudge(userId); // audit item 6
  _scheduleSync();
  return true;
}

// Reverse a soft-delete (food audit F-1: the Undo affordance). Clears
// deleted_at so the row is active again, bumps updated_at so the change is the
// latest write (last-write-wins sync resurrects it on every device), recomputes
// the day rollup and re-queues sync, the exact mirror of deleteFoodEntry.
//
// created_at is the moment of the Undo too (food data-layer audit 2026-10-16,
// item 1, as confirmPlannedDay and confirmPlannedEntry do): the push sends a
// row whose created_at equals its updated_at as `created`. With its old
// created_at it went up as `updated`, an UPDATE of a row the cloud had already
// deleted, so an Undo made after the delete had synced never reached the
// cloud. As `created` it is re-inserted (migrate_195 hard-deleted the row) or
// revives the tombstone (migrate_196, whose revive requires this created_at to
// be at or after the delete).
//
// updated_at is created_at + 1 ms (food review D3, 2026-10-16), so the push
// buckets the row `created` AND `updated`. Equal stamps sent it as `created`
// only, and when the delete had NOT synced yet (edited, deleted and restored
// between two pushes) `created` met a live cloud row and did nothing, so the
// edit never reached the cloud. Now the `created` record revives a tombstone
// (or inserts a row 195 hard-deleted) and the `updated` record, whose 196
// branch reads `AND deleted_at IS NULL`, writes the edit to the live row.
// Both are safe to repeat.
export async function restoreFoodEntry(id, userId) {
  const d = await db();
  const now = Date.now();
  const existing = await _inTx(d, async () => {
    const row = await d.getFirstAsync(
      `SELECT entry_date, meal_slot, food_ref, is_planned
       FROM food_entries WHERE id = ? AND user_id = ?`,
      [id, userId]
    );
    if (!row) return null;
    await d.runAsync(
      `UPDATE food_entries SET deleted_at = NULL, created_at = ?, updated_at = ? WHERE id = ? AND user_id = ?`,
      [now, now + 1, id, userId]
    );
    await recomputeRollup(userId, row.entry_date);
    if (!row.is_planned) {
      await _rebuildSlotRecentFromActuals(d, userId, row.meal_slot, row.food_ref);
    }
    return row;
  });
  if (!existing) return false;
  notifyDiaryChanges(userId, [existing.entry_date]);
  _scheduleSync();
  return true;
}

// D230 R10: soft-delete (deleted = true) or restore (deleted = false) N
// entries in ONE transaction. The per-row statements are deleteFoodEntry's and
// restoreFoodEntry's own, so a row behaves exactly as when it was written
// alone; what is shared is the deed: ONE rollup recompute per touched date,
// ONE serving-memory rebuild per distinct (meal, food) an ACTUAL row carried
// (planned scaffolding never touches it), ONE sync schedule. Ids that no
// longer exist are skipped (the single form returns false for them).
async function _setEntriesDeleted(userId, ids, deleted) {
  const list = [...new Set((Array.isArray(ids) ? ids : []).filter((id) => typeof id === 'string' && id))];
  if (list.length === 0) return 0;
  const d = await db();
  const now = Date.now();
  let changed = 0;
  let anyPlanned = false;
  const dates = new Set();
  await runInTransaction(d, async () => {
    const memory = new Map();
    for (const id of list) {
      // eslint-disable-next-line no-await-in-loop
      const existing = await d.getFirstAsync(
        `SELECT entry_date, meal_slot, food_ref, is_planned
         FROM food_entries WHERE id = ? AND user_id = ?`,
        [id, userId]
      );
      if (!existing) continue;
      if (deleted) {
        // eslint-disable-next-line no-await-in-loop
        await d.runAsync(
          `UPDATE food_entries SET deleted_at = ?, updated_at = ? WHERE id = ? AND user_id = ?`,
          [now, now, id, userId]
        );
      } else {
        // created_at too, as restoreFoodEntry (food data-layer audit
        // 2026-10-16, item 1), and updated_at one ms later (food review
        // D3): the restored row goes up as `created` AND `updated`.
        // eslint-disable-next-line no-await-in-loop
        await d.runAsync(
          `UPDATE food_entries SET deleted_at = NULL, created_at = ?, updated_at = ? WHERE id = ? AND user_id = ?`,
          [now, now + 1, id, userId]
        );
      }
      changed += 1;
      dates.add(existing.entry_date);
      if (existing.is_planned) anyPlanned = true;
      if (!existing.is_planned) {
        memory.set(`${existing.meal_slot}\u0000${existing.food_ref}`, { slot: existing.meal_slot, ref: existing.food_ref });
      }
    }
    for (const date of dates) {
      // eslint-disable-next-line no-await-in-loop
      await recomputeRollup(userId, date);
    }
    for (const { slot, ref } of memory.values()) {
      // eslint-disable-next-line no-await-in-loop
      await _rebuildSlotRecentFromActuals(d, userId, slot, ref);
    }
  });
  if (changed > 0) {
    notifyDiaryChanges(userId, [...dates]);
    if (deleted && anyPlanned) _recheckPlannedMealNudge(userId); // audit item 6
    _scheduleSync();
  }
  return changed;
}

/** Soft-delete N entries in one transaction (see _setEntriesDeleted). Returns how many were deleted. */
export function deleteFoodEntries(userId, ids) {
  return _setEntriesDeleted(userId, ids, true);
}

/** Undo of deleteFoodEntries: restore N soft-deleted entries in one transaction. Returns how many came back. */
export function restoreFoodEntries(userId, ids) {
  return _setEntriesDeleted(userId, ids, false);
}

// A meal reads in the order its foods were added, or the order the person left
// them in (founder ruling 26 Dec 2026, which replaces D230 R9's eaten order;
// diaryOrder.js has the same rule for rows on screen). Rows synced together
// share one logged_at, so among those with no saved place the eaten time, then
// the created time, then the id decide. A saved place is never moved by a time.
export async function getFoodEntriesForDay(userId, entryDate) {
  const d = await db();
  return d.getAllAsync(
    `SELECT * FROM food_entries
     WHERE user_id = ? AND entry_date = ? AND deleted_at IS NULL
     ORDER BY meal_slot, COALESCE(sort_index, logged_at), (sort_index IS NULL),
       CASE WHEN sort_index IS NULL THEN (eaten_at IS NULL) END,
       CASE WHEN sort_index IS NULL THEN eaten_at END,
       CASE WHEN sort_index IS NULL THEN created_at END,
       id`,
    [userId, entryDate]
  );
}

/** The entries with these ids as they are now, deleted ones included, so an Undo can see whether a row has changed since. */
export async function getFoodEntriesByIds(userId, ids) {
  const list = (ids ?? []).filter((id) => typeof id === 'string' && id);
  if (!userId || list.length === 0) return [];
  const d = await db();
  const rows = [];
  for (const id of list) {
    // eslint-disable-next-line no-await-in-loop
    const row = await d.getFirstAsync('SELECT * FROM food_entries WHERE id = ? AND user_id = ?', [id, userId]);
    if (row) rows.push(row);
  }
  return rows;
}

/**
 * Keep the order the person gave a day's foods. `changes` is diaryOrder.js orderChanges(). Only the place moves: no
 * figure, no total, no meal and no time, so there is no rollup to rebuild. updated_at moves so the order syncs. All or none.
 */
export async function setFoodEntryOrder(userId, changes) {
  const list = (changes ?? []).filter((c) => typeof c?.id === 'string' && c.id && Number.isSafeInteger(c.sortIndex));
  if (!userId || list.length === 0) return;
  const d = await db();
  const now = Date.now();
  await runInTransaction(d, async () => {
    for (const { id, sortIndex } of list) {
      // eslint-disable-next-line no-await-in-loop
      await d.runAsync(
        'UPDATE food_entries SET sort_index = ?, updated_at = ? WHERE id = ? AND user_id = ?',
        [sortIndex, now, id, userId],
      );
    }
  });
  _scheduleSync();
}

/**
 * Recent days (before asOfDate) that have live food logged, for the "copy a
 * previous day" picker (food audit F-3). Returns the most recent `limit` days,
 * each with how many items and the day's calories so the user can recognise it.
 *
 * PLANNED IS NOT EATEN (Campaign 17A Job 2): `is_planned = 0`. Without it a day
 * holding nothing but unconfirmed meal-plan scaffolding appeared in the picker
 * as a logged day, and its planned calories were counted into the day's total
 * the user recognises it by. Copying such a day would then write food they
 * never ate into another day as an actual.
 */
export async function getRecentLoggedDays(userId, asOfDate, limit = 14) {
  if (!userId || !asOfDate) return [];
  const d = await db();
  return d.getAllAsync(
    `SELECT entry_date, COUNT(*) AS count, SUM(kcal) AS kcal
     FROM food_entries
     WHERE user_id = ? AND deleted_at IS NULL AND is_planned = 0 AND entry_date < ?
     GROUP BY entry_date
     ORDER BY entry_date DESC
     LIMIT ?`,
    [userId, asOfDate, limit]
  );
}

/**
 * Whether the user has ANY live food entry at all. Cheap indexed existence
 * read, no rows materialised.
 */
export async function hasAnyFoodEntries(userId) {
  if (!userId) return false;
  const d = await db();
  // is_planned = 0: unconfirmed meal-plan scaffolding is not logged history
  // (hostile review E10 #4).
  const row = await d.getFirstAsync(
    `SELECT 1 AS one FROM food_entries
     WHERE user_id = ? AND deleted_at IS NULL AND is_planned = 0 LIMIT 1`,
    [userId]
  );
  return !!row;
}

/**
 * Confirm a day's planned meals as eaten (adherence model 2026-06-15): flips
 * is_planned 1 -> 0 so they count towards the rollup/adherence/FFM and sync as
 * normal actuals. Bumps logged_at + updated_at. Returns the number confirmed.
 *
 * @param {string} [mealSlot] optional (food audit item 1, "mark planned meal
 *   eaten" one-tap): when given, confirms only that meal's planned rows
 *   instead of the whole day, so a single staged meal can be logged without
 *   forcing every other planned meal on the day to confirm with it. Every
 *   existing whole-day call site omits this and is unaffected.
 *
 * Ultimate-Audit item 15 (D22 15b, timeline food logging): eaten_at is set
 * conditionally on which of the two this call is.
 *   - mealSlot given: a genuine single action at a real moment (confirming
 *     one meal), so its rows get eaten_at = now, same reasoning as
 *     confirmPlannedEntry below.
 *   - mealSlot omitted (the whole-day "mark all meals as eaten" bulk
 *     control): the app has no honest idea when each individual meal was
 *     actually eaten, so stamping every row with the SAME instant would be a
 *     false, invented timestamp (item-15-timeline-scoping.md Section 5 point
 *     3 -- reads as "ate everything at once", a pattern the app itself would
 *     have created). Those rows get eaten_at = NULL instead; the timeline
 *     displays them grouped under their meal tag with no clock time.
 */
export async function confirmPlannedDay(userId, entryDate, mealSlot = null) {
  const d = await db();
  const now = Date.now();
  // Capture exact identities before the flip. Placement alone teaches
  // nothing; explicit confirmation is the moment these rows become evidence.
  const identityParams = [userId, entryDate];
  let identitySql = `SELECT DISTINCT meal_slot, food_ref FROM food_entries
     WHERE user_id = ? AND entry_date = ? AND is_planned = 1 AND deleted_at IS NULL`;
  if (mealSlot) { identitySql += ' AND meal_slot = ?'; identityParams.push(mealSlot); }
  const confirmedIdentities = await d.getAllAsync(identitySql, identityParams);
  const eatenAt = mealSlot ? now : null;
  // created_at is the moment of confirmation too: a planned row is never
  // pushed (the push reads is_planned = 0 only), so confirming it is when it
  // first becomes something the cloud should hold. With its old created_at it
  // would be sent as an edit of a row the cloud has never seen, which the
  // server applies as a plain UPDATE, and it would never reach the cloud
  // (Wave 4 review, lead ruling 2026-10-16).
  const params = [now, eatenAt, now, now, userId, entryDate];
  // logged_at moves, so a row without a saved place takes the place it had: eating a food never moves it in the list.
  let sql = `UPDATE food_entries SET is_planned = 0, sort_index = COALESCE(sort_index, logged_at), logged_at = ?, eaten_at = ?, created_at = ?, updated_at = ?
     WHERE user_id = ? AND entry_date = ? AND is_planned = 1 AND deleted_at IS NULL`;
  if (mealSlot) { sql += ' AND meal_slot = ?'; params.push(mealSlot); }
  const res = await d.runAsync(sql, params);
  await recomputeRollup(userId, entryDate);
  if ((res?.changes ?? 0) > 0) {
    for (const identity of confirmedIdentities || []) {
      // eslint-disable-next-line no-await-in-loop
      await _rebuildSlotRecentFromActuals(d, userId, identity.meal_slot, identity.food_ref);
    }
    _standDownMealReminders(userId, entryDate, (confirmedIdentities || []).map((i) => i.meal_slot), { plannedConfirm: true }); // D215
    notifyDiaryChanges(userId, [entryDate]);
  }
  _scheduleSync();
  return res?.changes ?? 0;
}

/**
 * Confirm ONE planned entry as eaten (Ultimate-Audit item 15, D22 15b): the
 * flat timeline has no meal card to hang a per-meal confirm button on, so
 * "mark eaten" becomes a per-ROW action. A single tap on a single food is a
 * genuine, real-moment act, so it gets an honest eaten_at = now, exactly like
 * confirmPlannedDay's per-meal form. Returns 1 if a planned row was
 * confirmed, 0 if the id did not match a live planned row (already
 * confirmed, deleted, or someone else's).
 */
export async function confirmPlannedEntry(userId, entryId) {
  const d = await db();
  const now = Date.now();
  const existing = await d.getFirstAsync(
    `SELECT entry_date, meal_slot, food_ref FROM food_entries
     WHERE id = ? AND user_id = ? AND is_planned = 1 AND deleted_at IS NULL`,
    [entryId, userId]
  );
  if (!existing) return 0;
  const res = await d.runAsync(
    // created_at too, and the place kept, for the reasons given in confirmPlannedDay.
    `UPDATE food_entries SET is_planned = 0, sort_index = COALESCE(sort_index, logged_at), logged_at = ?, eaten_at = ?, created_at = ?, updated_at = ?
     WHERE id = ? AND user_id = ? AND is_planned = 1 AND deleted_at IS NULL`,
    [now, now, now, now, entryId, userId]
  );
  await recomputeRollup(userId, existing.entry_date);
  if ((res?.changes ?? 0) > 0) {
    await _rebuildSlotRecentFromActuals(d, userId, existing.meal_slot, existing.food_ref);
    _standDownMealReminders(userId, existing.entry_date, [existing.meal_slot], { plannedConfirm: true }); // D215
    notifyDiaryChanges(userId, [existing.entry_date]);
  }
  _scheduleSync();
  return res?.changes ?? 0;
}

/**
 * Undo confirmPlannedEntry: the food is planned again, in the same place. The confirmed row may already be in the cloud,
 * and planned rows never are, so turning the flag back would let the next pull return it as eaten. The confirmed row is
 * therefore deleted (the delete syncs) and the plan is written as a new, local row. Returns its id, or null when the
 * entry has gone or was planned already.
 */
export async function unconfirmPlannedEntry(userId, entryId) {
  const d = await db();
  const now = Date.now();
  const id = uid();
  const row = await _inTx(d, async () => {
    const r = await d.getFirstAsync(
      'SELECT * FROM food_entries WHERE id = ? AND user_id = ? AND is_planned = 0 AND deleted_at IS NULL',
      [entryId, userId],
    );
    if (!r) return null;
    await d.runAsync(
      'UPDATE food_entries SET deleted_at = ?, updated_at = ? WHERE id = ? AND user_id = ?',
      [now, now, entryId, userId],
    );
    await d.runAsync(
      `INSERT INTO food_entries (
        id, user_id, entry_date, meal_slot, food_ref, quantity_g,
        kcal, protein_g, carbs_g, fat_g, fibre_g, logged_at,
        is_planned, weight_state, eaten_at, note, created_at, updated_at, sort_index
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, NULL, ?, ?, ?, ?)`,
      [
        id, userId, r.entry_date, r.meal_slot, r.food_ref, r.quantity_g,
        r.kcal, r.protein_g, r.carbs_g, r.fat_g, r.fibre_g ?? null, r.logged_at,
        r.weight_state, r.note ?? null, now, now, r.sort_index ?? r.logged_at,
      ],
    );
    await recomputeRollup(userId, r.entry_date);
    await _rebuildSlotRecentFromActuals(d, userId, r.meal_slot, r.food_ref);
    return r;
  });
  if (!row) return null;
  notifyDiaryChanges(userId, [row.entry_date]);
  _recheckPlannedMealNudge(userId); // audit item 6
  _scheduleSync();
  return id;
}

/**
 * Distinct days in [startIso, endIso] that still hold unconfirmed planned meals
 * (is_planned=1). Used by the weekly check-in to offer a retroactive "I ate as
 * planned" backstop for days the user never confirmed in the diary.
 */
export async function getPlannedDaysInRange(userId, startIso, endIso) {
  const d = await db();
  const rows = await d.getAllAsync(
    `SELECT DISTINCT entry_date FROM food_entries
     WHERE user_id = ? AND entry_date >= ? AND entry_date <= ?
       AND is_planned = 1 AND deleted_at IS NULL
     ORDER BY entry_date`,
    [userId, startIso, endIso]
  );
  return rows.map((r) => r.entry_date);
}

/**
 * Discard a day's planned scaffolding without eating it (the "no" path).
 * Planned rows are local-only and never synced, so a hard delete is safe;
 * actuals on the day are untouched. Returns the number cleared.
 *
 * Food data-layer audit 2026-10-16: the clear tells the diary listeners
 * (item 7) and re-checks the 20:00 planned-meals nudge (item 6), which would
 * otherwise still fire for meals no longer planned.
 */
export async function clearPlannedDay(userId, entryDate) {
  const d = await db();
  const res = await d.runAsync(
    `DELETE FROM food_entries
     WHERE user_id = ? AND entry_date = ? AND is_planned = 1`,
    [userId, entryDate]
  );
  await recomputeRollup(userId, entryDate);
  const cleared = res?.changes ?? 0;
  if (cleared > 0) {
    notifyDiaryChanges(userId, [entryDate]);
    _recheckPlannedMealNudge(userId);
  }
  return cleared;
}

/**
 * Replace the PLANNED food of several days in ONE transaction (food
 * data-layer audit 2026-10-16, item 14): every planned row on `dayKeys` is
 * removed and `entries` (each as logFoodEntry's `entry`, written as planned
 * scaffolding whatever its own isPlanned says) are written in its place, and
 * each touched day's rollup is rebuilt, all inside one transaction. Every
 * entry is validated first (the shared _prepareDiaryEntry), so one bad entry
 * throws and nothing is changed. Actuals are never touched. This is what lets
 * the banked-day re-sync say "Nothing has changed" truthfully when it fails:
 * before it, each day was cleared and re-written as separate writes, so a
 * failure part-way left days cleared or half-rewritten.
 *
 * Returns { cleared, written }.
 */
export async function replacePlannedFoodForDays(userId, dayKeys, entries) {
  const days = [...new Set((Array.isArray(dayKeys) ? dayKeys : []).filter((k) => isLocalDayKey(k)))];
  const list = Array.isArray(entries) ? entries : [];
  if (days.length === 0) return { cleared: 0, written: 0 };
  const now = Date.now();
  const planned = list.map((entry, i) => {
    const label = `replacePlannedFoodForDays (row ${i + 1})`;
    if (!entry || typeof entry !== 'object') throw new TypeError(`${label}: invalid food values`);
    if (!days.includes(entry.entryDate)) throw new TypeError(`${label}: entry is not on a replaced day`);
    const row = { ...entry, isPlanned: true };
    return { row, prepared: _prepareDiaryEntry(label, row, now) };
  });
  const d = await db();
  let cleared = 0;
  await runInTransaction(d, async () => {
    for (const day of days) {
      // eslint-disable-next-line no-await-in-loop
      const res = await d.runAsync(
        'DELETE FROM food_entries WHERE user_id = ? AND entry_date = ? AND is_planned = 1',
        [userId, day]
      );
      cleared += res?.changes ?? 0;
    }
    for (let i = 0; i < planned.length; i += 1) {
      // eslint-disable-next-line no-await-in-loop
      await _insertDiaryRow(d, userId, uid(), planned[i].row, planned[i].prepared, now + i, now);
    }
    for (const day of days) {
      // eslint-disable-next-line no-await-in-loop
      await recomputeRollup(userId, day);
    }
  });
  if (cleared > 0 || planned.length > 0) {
    notifyDiaryChanges(userId, days);
    _recheckPlannedMealNudge(userId);
  }
  return { cleared, written: planned.length };
}

export async function getRecentFoodEntries(userId, limit = 25) {
  const d = await db();
  return d.getAllAsync(
    `SELECT * FROM food_entries
     WHERE user_id = ? AND deleted_at IS NULL
     ORDER BY logged_at DESC
     LIMIT ?`,
    [userId, limit]
  );
}

/**
 * Every ACTUAL entry in a date range.
 *
 * PLANNED IS NOT EATEN (Campaign 17A Job 2): `is_planned = 0`. Both callers
 * describe eaten food - the weekly micronutrient card and the diary CSV/PDF
 * export - and the export in particular is a document a user may hand to a
 * coach or a clinician. Unconfirmed meal-plan scaffolding must never appear in
 * it as intake. (WeeklyMicronutrientsCard also filters client-side; that stays
 * as defence in depth, not because this query needs it.)
 */
export async function getFoodEntriesForRange(userId, startDate, endDate) {
  const d = await db();
  return d.getAllAsync(
    `SELECT * FROM food_entries
     WHERE user_id = ? AND entry_date BETWEEN ? AND ? AND deleted_at IS NULL
       AND is_planned = 0
     ORDER BY entry_date, meal_slot, logged_at`,
    [userId, startDate, endDate]
  );
}

/**
 * The eaten-at evidence for "Around this time" (D230 R7): every ACTUAL entry
 * with a known eaten time between two local day keys (inclusive), reduced to
 * the four columns the pure ranker reads (food/aroundThisTime.js).
 *
 * PLANNED IS NOT EATEN: `is_planned = 0`, so unconfirmed meal-plan scaffolding
 * never teaches what the person eats at this hour. A deleted row is not
 * evidence either, and a row with no eaten_at (a bulk-confirmed plan row) has
 * no clock time to compare, so it is left out rather than given a false one.
 * Deterministic order (day, then time, then id) so the ranker's input never
 * depends on the storage engine's row order.
 */
export async function getEntriesForClockWindow(userId, { fromDate, toDate } = {}) {
  if (!userId || !fromDate || !toDate) return [];
  const d = await db();
  const rows = await d.getAllAsync(
    `SELECT food_ref, eaten_at, quantity_g, entry_date, weight_state
     FROM food_entries
     WHERE user_id = ? AND entry_date BETWEEN ? AND ?
       AND deleted_at IS NULL
       AND is_planned = 0
       AND eaten_at IS NOT NULL
     ORDER BY entry_date, eaten_at, id`,
    [userId, fromDate, toDate]
  );
  // The ranker offers these grams for a one-tap log, which reads them on the
  // food's own basis, so grams weighed raw or cooked are put on it here.
  return rows.map(({ weight_state: state, ...row }) => ({
    ...row, quantity_g: nativeGramsForRef(row.food_ref, row.quantity_g, state),
  }));
}

// ─── food_frequents (GAP row 28, server-computed cache) ──────────────────
//
// Derived data: the server recomputes the top-20-over-30-days nightly
// (cloud migration 051) and the client pulls a snapshot into this table.
// replaceFoodFrequents swaps the whole cache for one user in a single
// transaction so a reader never catches it mid-write.

export async function replaceFoodFrequents(userId, rows) {
  const d = await db();
  await runInTransaction(d, async () => {
    await d.runAsync('DELETE FROM food_frequents WHERE user_id = ?', [userId]);
    for (const r of rows || []) {
      if (!r?.food_ref) continue;
      await d.runAsync(
        `INSERT OR REPLACE INTO food_frequents
           (user_id, food_ref, log_count, last_logged_at, computed_at)
         VALUES (?, ?, ?, ?, ?)`,
        [userId, r.food_ref, r.log_count ?? 0, _isoToMs(r.last_logged_at), _isoToMs(r.computed_at)],
      );
    }
  });
}

export async function getFoodFrequents(userId, limit = 20) {
  const d = await db();
  return d.getAllAsync(
    `SELECT food_ref, log_count FROM food_frequents
     WHERE user_id = ? ORDER BY log_count DESC, last_logged_at DESC
     LIMIT ?`,
    [userId, limit],
  );
}

/**
 * The "Often" tab's own count (food audit follow-up 2026-10-16). The server
 * snapshot above only knows entries that have synced and is rebuilt nightly, so
 * a food logged today (or while offline, or on a phone not yet synced) was
 * missing or under-counted. This counts the device's own diary: actual entries
 * only (`is_planned = 0`: unconfirmed plan scaffolding is not eating), not
 * deleted, never a quick add (not a food), on the last `days` local days
 * (today included). Ranked most-logged first, ties by most recently logged,
 * then food_ref so equal rows always come back in one fixed order.
 *
 * @returns {Promise<Array<{food_ref: string, log_count: number, last_logged_at: number}>>}
 */
export async function getLocalFoodFrequents(userId, { days = 30, limit = 20 } = {}) {
  if (!userId) return [];
  const span = Number.isInteger(days) && days > 0 ? days : 30;
  const cap = Number.isInteger(limit) && limit > 0 ? limit : 20;
  const fromDate = localDayKey(addLocalCalendarDays(parseLocalDay(todayLocalKey()), -(span - 1)).getTime());
  const d = await db();
  return d.getAllAsync(
    `SELECT food_ref, COUNT(*) AS log_count, MAX(logged_at) AS last_logged_at
     FROM food_entries
     WHERE user_id = ? AND entry_date >= ?
       AND deleted_at IS NULL AND is_planned = 0
       AND food_ref NOT LIKE 'quick:%'
     GROUP BY food_ref
     ORDER BY log_count DESC, last_logged_at DESC, food_ref
     LIMIT ?`,
    [userId, fromDate, cap],
  );
}

// ─── food_slot_recents (COMP-002, client-only "Add again" memory) ────────
//
// Per-(user, slot, food) log frequency and last-used portion, written on
// every food log from the picker and read by the slot-aware "Add again"
// tab. Never synced: derived data that rebuilds itself as the user logs.

// The table holds grams with no weight state and its readers take them on the
// food's own basis, so `weightState` (what the grams were weighed as) converts.
export async function upsertSlotRecent(userId, { mealSlot, foodRef, quantityG, weightState }) {
  // Quick-adds aren't foods (no resolvable record) so they never earn a
  // slot-recent row.
  if (!userId || !mealSlot || !foodRef || foodRef.startsWith('quick:')) return;
  const d = await db();
  await d.runAsync(
    `INSERT INTO food_slot_recents
       (user_id, meal_slot, food_ref, log_count, last_logged_at, last_quantity_g)
     VALUES (?, ?, ?, 1, ?, ?)
     ON CONFLICT(user_id, meal_slot, food_ref) DO UPDATE SET
       log_count = log_count + 1,
       last_logged_at = excluded.last_logged_at,
       last_quantity_g = excluded.last_quantity_g`,
    [userId, mealSlot, foodRef, Date.now(),
      Number.isFinite(quantityG) ? nativeGramsForRef(foodRef, quantityG, weightState) : 0],
  );
}

export async function getSlotRecents(userId, mealSlot, limit = 10) {
  const d = await db();
  return d.getAllAsync(
    `SELECT food_ref, last_quantity_g, log_count
     FROM food_slot_recents
     WHERE user_id = ? AND meal_slot = ?
     ORDER BY log_count DESC, last_logged_at DESC
     LIMIT ?`,
    [userId, mealSlot, limit],
  );
}

/**
 * When each of the person's recipes and saved meals was last logged, at any
 * meal: rows of { food_ref: 'recipe:<id>' | 'meal:<id>', last_logged_at }.
 */
export async function getMealRefsLastLogged(userId) {
  const d = await db();
  return d.getAllAsync(
    `SELECT food_ref, MAX(last_logged_at) AS last_logged_at
     FROM food_slot_recents
     WHERE user_id = ? AND (food_ref LIKE 'recipe:%' OR food_ref LIKE 'meal:%')
     GROUP BY food_ref`,
    [userId],
  );
}

/**
 * Every remembered portion for a meal slot, as a Map of food_ref -> grams.
 *
 * Campaign 17B job 2. `getSlotRecents` above is the "Add again" LIST and is
 * capped at ten rows, so a food the user logs regularly but not in their top
 * ten had its remembered portion effectively lost: reaching that food through
 * SEARCH, or through Favourites, Frequents or Custom, opened the sheet at a
 * default serving even though the exact portion for that exact food in that
 * exact slot was sitting in this table.
 *
 * Keyed on the EXACT food_ref, which carries the source, so a portion is never
 * transferred across merely similar foods. One row per (user, slot, food) and
 * a primary-key read; cheap enough to load whole.
 */
export async function getSlotRecentQuantities(userId, mealSlot) {
  if (!userId || !mealSlot) return new Map();
  const d = await db();
  const rows = await d.getAllAsync(
    `SELECT food_ref, last_quantity_g
     FROM food_slot_recents
     WHERE user_id = ? AND meal_slot = ?`,
    [userId, mealSlot],
  ).catch(() => []);
  return new Map((rows || [])
    .filter((r) => r?.food_ref && Number.isFinite(Number(r.last_quantity_g)))
    .map((r) => [r.food_ref, Number(r.last_quantity_g)]));
}

/**
 * How much of each food the person logged last time, at any meal: a Map of food_ref -> grams on the food's own basis.
 * Read from their own live entries, never a planned row, a quick add (a tracker's row is one) or a saved meal. The latest day
 * wins, then the latest write in it, so food history imported today is not taken for the last thing eaten.
 *
 * A recipe is read from the per-meal memory instead: an edit that changes what a gram of the recipe is rescales that
 * memory (rescaleRecipeRecents) and leaves the entries, which are history, as they were.
 */
export async function getLastLoggedQuantities(userId) {
  if (!userId) return new Map();
  const d = await db();
  const rows = await d.getAllAsync(
    `SELECT food_ref, quantity_g, weight_state,
            MAX(entry_date || printf('%020d', logged_at)) AS latest
     FROM food_entries
     WHERE user_id = ? AND deleted_at IS NULL AND is_planned = 0 AND quantity_g > 0
       AND food_ref NOT LIKE 'quick:%' AND food_ref NOT LIKE 'meal:%'
       AND food_ref NOT LIKE 'recipe:%'
     GROUP BY food_ref`,
    [userId],
  );
  const recipes = await d.getAllAsync(
    `SELECT food_ref, last_quantity_g, MAX(last_logged_at) AS latest
     FROM food_slot_recents
     WHERE user_id = ? AND food_ref LIKE 'recipe:%' AND last_quantity_g > 0
     GROUP BY food_ref`,
    [userId],
  );
  const out = new Map();
  for (const r of rows || []) out.set(r.food_ref, nativeGramsForRef(r.food_ref, Number(r.quantity_g), r.weight_state));
  for (const r of recipes || []) out.set(r.food_ref, Number(r.last_quantity_g));
  return out;
}

// ─── custom_foods ────────────────────────────────────────────────────────

export async function insertCustomFood(userId, food) {
  const d = await db();
  const id = uid();
  const now = Date.now();
  await d.runAsync(
    `INSERT INTO custom_foods (
      id, user_id, name, brand, serving_g, serving_label,
      kcal_100g, protein_100g, carbs_100g, fat_100g,
      fibre_100g, sodium_100g, sugar_100g, ${microSqlColumns}, photo_url, notes,
      barcode_ean, portions_json, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ${microSqlPlaceholders}, ?, ?, ?, ?, ?, ?)`,
    [
      id, userId, food.name, food.brand ?? null,
      food.servingG, food.servingLabel ?? null,
      food.kcal100g, food.protein100g, food.carbs100g, food.fat100g,
      food.fibre100g ?? null, food.sodium100g ?? null, food.sugar100g ?? null,
      ...microValuesFromInput(food.micros),
      food.photoUrl ?? null, food.notes ?? null,
      food.barcodeEan ?? null,
      // D230 R20: the second and third custom portions (the first is
      // serving_g/serving_label). Validated and bounded here, null when none.
      serialisePortions(food.portions),
      now, now,
    ]
  );
  _scheduleSync();
  return id;
}

// D138: edit an existing custom food in place. Mirrors insertCustomFood's
// column handling exactly (same fields, same micro-column SQL fragments),
// scoped to this user's own, non-deleted row so one user can never edit
// another's food, or resurrect a soft-deleted one by surprise.
//
// Sync note (read against src/lib/sync/tables/foodDomain.js + registry.js):
// custom_foods is bidirectional/last-write-wins, keyed off `updated_at` --
// foodDomain.js's _bucketFoodRow (line ~79) buckets a row as 'created' only
// when created_at === updated_at, else 'updated', and
// getAllCustomFoodsSince(userId, sinceMs) (this file) selects
// WHERE updated_at > sinceMs. Stamping a fresh updated_at below is therefore
// both what makes the edit sync-eligible at all and what correctly
// classifies the push as an update rather than a duplicate create.
//
// Logged entries keep their own stored macros (scaleMacros denormalises into
// food_entries at log time), so this changes only FUTURE logs of the food;
// past diary rows are untouched -- historical integrity, not this call's job.
export async function updateCustomFood(userId, id, food) {
  const d = await db();
  const now = Date.now();
  const microCols = microSqlColumns.split(', ');
  await d.runAsync(
    `UPDATE custom_foods SET
      name = ?, brand = ?, serving_g = ?, serving_label = ?,
      kcal_100g = ?, protein_100g = ?, carbs_100g = ?, fat_100g = ?,
      fibre_100g = ?, sodium_100g = ?, sugar_100g = ?,
      ${microCols.map((c) => `${c} = ?`).join(', ')},
      photo_url = ?, notes = ?, barcode_ean = ?, portions_json = ?, updated_at = ?
     WHERE id = ? AND user_id = ? AND deleted_at IS NULL`,
    [
      food.name, food.brand ?? null,
      food.servingG, food.servingLabel ?? null,
      food.kcal100g, food.protein100g, food.carbs100g, food.fat100g,
      food.fibre100g ?? null, food.sodium100g ?? null, food.sugar100g ?? null,
      ...microValuesFromInput(food.micros),
      food.photoUrl ?? null, food.notes ?? null,
      food.barcodeEan ?? null,
      serialisePortions(food.portions),
      now,
      id, userId,
    ]
  );
  _scheduleSync();
  return id;
}

export async function getCustomFoodById(id, userId) {
  const d = await db();
  return d.getFirstAsync(
    `SELECT * FROM custom_foods WHERE id = ? AND user_id = ? AND deleted_at IS NULL`,
    [id, userId]
  );
}

export async function getAllCustomFoods(userId) {
  const d = await db();
  return d.getAllAsync(
    `SELECT * FROM custom_foods WHERE user_id = ? AND deleted_at IS NULL ORDER BY lower(name)`,
    [userId]
  );
}

// ─── food_swaps (Campaign 17A job 3: food/meal intent memory) ────────────
//
// The A->B food replacement event log, with the SCOPE that says what the
// user meant by it (src/lib/food/foodSwapScope.js). Append-only: there is no
// later version of an event that happened, so nothing here updates a row.
//
// The three actions this table exists to keep apart:
//   just_this_time  "no chicken in the house tonight" - the current plan
//                   occurrence and nothing else, never a preference;
//   persistent      "use turkey instead of chicken from now on" - real
//                   personalisation evidence;
//   (elsewhere)     "never suggest this" is standing intent about ONE food
//                   and lives on the profile's mealPlanExcludeFoods.
//
// Reading is food/intent.js's job. This module only writes and fetches.

/**
 * Record one food replacement. Returns the new row id, or null when there is
 * nothing to record (missing ids, a food replaced by itself, or a scope the
 * schema does not recognise - an unrecognised scope is REFUSED rather than
 * stored, because a row whose meaning is unknown is worse than no row).
 */
export async function recordFoodSwap(userId, fromFoodKey, toFoodKey, scope) {
  if (!userId || !fromFoodKey || !toFoodKey) return null;
  if (fromFoodKey === toFoodKey) return null;
  if (!isFoodSwapScope(scope)) return null;
  const d = await db();
  const now = Date.now();
  const id = uid();
  await d.runAsync(
    `INSERT INTO food_swaps
       (id, user_id, from_food_key, to_food_key, scope, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [id, userId, fromFoodKey, toFoodKey, scope, now, now],
  );
  _scheduleSync();
  return id;
}

/** The user's food-swap history, newest first. `limit` bounds the read, not the truth. */
export async function getFoodSwaps(userId, { fromFoodKey = null, limit = 400 } = {}) {
  if (!userId) return [];
  const d = await db();
  const args = [userId];
  let sql = `SELECT from_food_key AS fromFoodKey, to_food_key AS toFoodKey,
                    scope, created_at AS createdAt
               FROM food_swaps
              WHERE user_id = ? AND deleted_at IS NULL`;
  if (fromFoodKey) { sql += ' AND from_food_key = ?'; args.push(fromFoodKey); }
  sql += ' ORDER BY created_at DESC LIMIT ?';
  args.push(limit);
  return d.getAllAsync(sql, args).catch(() => []);
}

/**
 * Undo a standing replacement: soft-delete every PERSISTENT row from this
 * food. Just-this-time rows are left alone - they are history of what
 * happened, not a rule, and deleting them would rewrite the past. Returns the
 * number of rules withdrawn.
 */
export async function clearPersistentFoodReplacement(userId, fromFoodKey) {
  if (!userId || !fromFoodKey) return 0;
  const d = await db();
  const now = Date.now();
  const res = await d.runAsync(
    `UPDATE food_swaps SET deleted_at = ?, updated_at = ?
      WHERE user_id = ? AND from_food_key = ? AND scope = ? AND deleted_at IS NULL`,
    [now, now, userId, fromFoodKey, FOOD_SWAP_SCOPE.PERSISTENT],
  );
  _scheduleSync();
  return res?.changes ?? 0;
}

/**
 * Every food_swaps row for the user, including tombstones, for the sync push.
 * Aliased to camelCase like every other sync reader, so the push mapper reads
 * the ROW's own timestamps rather than the clock (sync.legacyForwardCompat).
 */
export async function getAllFoodSwapsSince(userId, sinceMs = 0) {
  const d = await db();
  return d.getAllAsync(
    `SELECT id, from_food_key AS fromFoodKey, to_food_key AS toFoodKey, scope,
            created_at AS createdAt, updated_at AS updatedAt, deleted_at AS deletedAt
       FROM food_swaps WHERE user_id = ? AND updated_at > ?`,
    [userId, sinceMs],
  ).catch(() => []);
}

/**
 * Apply one pulled cloud row. INSERT OR IGNORE, exactly like the exercise
 * swap applier: the table is an append-only event log, so a re-pull must
 * never duplicate an event and inflate how often a replacement was chosen.
 */
export async function insertOrUpdateFoodSwapFromCloud(userId, row) {
  if (!userId || !row?.id || !row?.from_food_key || !row?.to_food_key) return;
  if (!isFoodSwapScope(row.scope)) return;
  const d = await db();
  const ms = (v) => (v == null ? null : (typeof v === 'number' ? v : Date.parse(v) || null));
  await d.runAsync(
    `INSERT OR IGNORE INTO food_swaps
       (id, user_id, from_food_key, to_food_key, scope, created_at, updated_at, deleted_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      row.id, userId, row.from_food_key, row.to_food_key, row.scope,
      ms(row.created_at) ?? Date.now(), ms(row.updated_at) ?? Date.now(), ms(row.deleted_at),
    ],
  );
  // A withdrawn rule must propagate: the IGNORE above keeps the original
  // event row, so the tombstone is applied separately.
  if (row.deleted_at) {
    await d.runAsync(
      'UPDATE food_swaps SET deleted_at = ?, updated_at = ? WHERE id = ? AND user_id = ?',
      [ms(row.deleted_at), ms(row.updated_at) ?? Date.now(), row.id, userId],
    );
  }
}

// ─── daily_intake_rollups (trigger-equivalent, client-side) ──────────────

export async function recomputeRollup(userId, entryDate) {
  const d = await db();
  const row = await d.getFirstAsync(
    `SELECT
       COALESCE(SUM(kcal), 0) AS kcal_total,
       COALESCE(SUM(protein_g), 0) AS protein_g,
       COALESCE(SUM(carbs_g), 0) AS carbs_g,
       COALESCE(SUM(fat_g), 0) AS fat_g,
       COALESCE(SUM(fibre_g), 0) AS fibre_g,
       COUNT(*) AS entries_count
     FROM food_entries
     WHERE user_id = ? AND entry_date = ? AND deleted_at IS NULL AND is_planned = 0`,
    [userId, entryDate]
  );
  const now = Date.now();
  await d.runAsync(
    `INSERT INTO daily_intake_rollups (
      user_id, entry_date, kcal_total, protein_g, carbs_g, fat_g, fibre_g, entries_count, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(user_id, entry_date) DO UPDATE SET
      kcal_total = excluded.kcal_total,
      protein_g  = excluded.protein_g,
      carbs_g    = excluded.carbs_g,
      fat_g      = excluded.fat_g,
      fibre_g    = excluded.fibre_g,
      entries_count = excluded.entries_count,
      updated_at = excluded.updated_at`,
    [
      userId, entryDate,
      row.kcal_total, row.protein_g, row.carbs_g, row.fat_g,
      // Store the summed fibre as-is (COALESCEd to 0 above) like the other
      // macros; the old `|| null` turned a real 0 g total into NULL, making a
      // zero-fibre day indistinguishable from "no data" (food review D-m5).
      row.fibre_g, row.entries_count, now,
    ]
  );
}

// TZ-1: the moment from which no build keys a food entry by the UTC day.
// Phase 1 (commit 5057317da, 2026-06-03 05:52 UTC; first versioned build
// 1.1.1, 2026-06-04) switched every food write to the LOCAL day; the build
// in Closed Testing then was the pre-food-layer 1.1.0+4 and production
// opened at 1.2.0 (docs/CURRENT_STATUS.md, "Distribution state"), so a row
// created from this moment on had its day chosen by a local-day build.
export const TZ1_LOCAL_DAY_KEYS_FROM_MS = Date.UTC(2026, 5, 4);

const _utcDayKey = (ms) => new Date(ms).toISOString().slice(0, 10);

/**
 * Does this row carry the pre-TZ-1 UTC day-key bug, and nothing else?
 *
 * The bug wrote entry_date as the UTC day of the moment the meal was logged,
 * so its ONLY signature is: entry_date equals the UTC day of logged_at and
 * differs from the local day of logged_at, on a row written before the
 * phase 1 cutoff. Every other mismatch between entry_date and logged_at is a
 * day chosen on purpose (a meal logged today for yesterday, a copy to another
 * day, a planned meal, an imported history: logged_at is only ever the moment
 * of the write, and in the cloud the moment of the first push, since
 * food_sync_push leaves logged_at to its default now()), and a planned row is
 * never one (planning arrived after phase 1). A row with no readable
 * logged_at cannot be judged and is never moved.
 *
 * @param {{ entryDate: string, loggedAt: number, createdAt?: number|null, isPlanned?: boolean }} r
 * @returns {boolean}
 */
export function isPreTz1UtcKeyedRow({ entryDate, loggedAt, createdAt = null, isPlanned = false }) {
  if (isPlanned || !Number.isFinite(loggedAt)) return false;
  const written = Number.isFinite(createdAt) ? Math.max(createdAt, loggedAt) : loggedAt;
  if (written >= TZ1_LOCAL_DAY_KEYS_FROM_MS) return false;
  return entryDate === _utcDayKey(loggedAt) && entryDate !== localDayKey(loggedAt);
}

// TZ-1 phase 2: re-key historical food_entries to the LOCAL calendar day.
// Phase 1 switched new writes to local; rows written earlier (or pulled from a
// build that wrote UTC keys) still carry a UTC entry_date. Each row keeps its
// logged_at timestamp, so the local day is recomputed from it and the affected
// days' rollups are rebuilt. ONLY a row isPreTz1UtcKeyedRow recognises is
// moved: until 2026-10-16 every row whose key differed from its logged_at's
// local day was moved, which put a meal logged today for yesterday, a copied
// day and a planned meal on the day of the write (food level-up lane 4C,
// dayKeyRepair.realdb.test.js). Idempotent: only rows whose key actually
// changes are touched (updated_at bumped so the change syncs to cloud). Run
// once per user behind the caller's guard. Best-effort: it uses the device's
// current timezone applied to logged_at, so a user who logged in another
// timezone has those rows classified by the current one.
export async function rekeyFoodEntriesToLocalDay(userId) {
  if (!userId) return 0;
  const d = await db();
  const rows = await d.getAllAsync(
    `SELECT id, entry_date, logged_at, created_at, is_planned FROM food_entries
     WHERE user_id = ? AND deleted_at IS NULL`,
    [userId],
  );
  const affectedDays = new Set();
  const updates = [];
  for (const r of rows ?? []) {
    const loggedAt = r.logged_at == null ? NaN : Number(r.logged_at);
    if (!isPreTz1UtcKeyedRow({
      entryDate: r.entry_date,
      loggedAt,
      createdAt: r.created_at == null ? null : Number(r.created_at),
      isPlanned: Number(r.is_planned) === 1,
    })) continue;
    const newKey = localDayKey(loggedAt);
    affectedDays.add(r.entry_date);
    affectedDays.add(newKey);
    updates.push([r.id, newKey]);
  }
  if (updates.length === 0) return 0;
  const now = Date.now();
  // Re-key AND rebuild the affected days' rollups in ONE transaction so they
  // commit atomically. If the recompute throws, the entry_date updates roll
  // back too, the guard flag stays unset, and the next launch redoes the whole
  // thing cleanly. (Previously the recompute ran after the txn: a failure there
  // left the entries re-keyed but the rollups stale, and the re-run early-
  // returned before recomputing because nothing was left to update.)
  await runInTransaction(d, async () => {
    for (const [id, newKey] of updates) {
      await d.runAsync(
        'UPDATE food_entries SET entry_date = ?, updated_at = ? WHERE id = ?',
        [newKey, now, id],
      );
    }
    // Rebuild every day that lost or gained entries (old key and new key).
    for (const day of affectedDays) {
      await recomputeRollup(userId, day);
    }
  });
  notifyDiaryChanges(userId, [...affectedDays]);
  return updates.length;
}

// One-time repair of the rows the pre-2026-10-16 pull already moved (lead
// ruling on the Wave 4 hostile review, item 9). Until that date
// applyFoodEntryFromCloud put EVERY pulled row on the local day of its cloud
// logged_at, the moment of its first push, so a meal logged for yesterday, a
// copied day or an imported history moved to the day it was pushed on every
// device that pulled it, this one included. The cloud still holds the day the
// writing device chose (food_sync_push sends entry_date), so the row goes back
// to it, but ONLY when every one of these holds, which together say "the old
// pull put it there and nothing has touched it since":
//  - the local row exists and is not deleted;
//  - its updated_at equals the cloud row's (it is the applied copy, untouched);
//  - its entry_date equals localDayKey(cloud logged_at), the day the old pull
//    computed, and differs from the cloud entry_date;
//  - the cloud entry_date is a valid day key and is not the pre-phase-1 UTC
//    signature (isPreTz1UtcKeyedRow): that row was moved on purpose.
// updated_at is NOT bumped: the cloud already holds this day, so nothing
// re-pushes. Each move is a compare-and-set on the values just read, so an
// edit or a newer pull landing in between wins. The moves and both days'
// rollups commit in one transaction. `cloudRows` is food_sync_pull's
// food_entries rows (any group). Returns the number of rows moved.
export async function repairPulledEntryDays(userId, cloudRows) {
  if (!isBoundedString(userId, 300) || !Array.isArray(cloudRows) || cloudRows.length === 0) return 0;
  const candidates = [];
  for (const row of cloudRows) {
    if (!row || !isBoundedString(row.id, 300) || !isLocalDayKey(row.entry_date)) continue;
    // A row with no readable logged_at was stored on the moment of the pull,
    // which cannot be judged: never moved.
    const loggedAt = parseCloudEpochMs(row.logged_at);
    if (loggedAt == null) continue;
    const times = _cloudTimes(row);
    if (!times) continue;
    if (isPreTz1UtcKeyedRow({ entryDate: row.entry_date, loggedAt: times.loggedAt, createdAt: times.createdAt })) continue;
    const oldPullDay = localDayKey(times.loggedAt);
    if (oldPullDay === row.entry_date) continue;
    candidates.push({ id: row.id, cloudDay: row.entry_date, oldPullDay, updatedAt: times.updatedAt });
  }
  if (candidates.length === 0) return 0;
  const d = await db();
  const affectedDays = new Set();
  const moved = await runInTransaction(d, async () => {
    let n = 0;
    for (const c of candidates) {
      const r = await d.runAsync(
        `UPDATE food_entries SET entry_date = ?
         WHERE id = ? AND user_id = ? AND deleted_at IS NULL
           AND updated_at = ? AND entry_date = ?`,
        [c.cloudDay, c.id, userId, c.updatedAt, c.oldPullDay],
      );
      if (Number(r?.changes ?? 0) > 0) {
        n += 1;
        affectedDays.add(c.oldPullDay);
        affectedDays.add(c.cloudDay);
      }
    }
    for (const day of affectedDays) {
      await recomputeRollup(userId, day);
    }
    return n;
  });
  if (moved > 0) notifyDiaryChanges(userId, [...affectedDays]);
  return moved;
}

// How many eaten entries on a rollup's day came from a tracker: such a day is full (fullDays.js).
const SYNCED_ENTRIES_SQL = `(SELECT COUNT(*) FROM food_entries e
  WHERE e.user_id = r.user_id AND e.entry_date = r.entry_date
    AND e.deleted_at IS NULL AND e.is_planned = 0 AND e.kcal > 0
    AND e.food_ref LIKE 'quick:sync:%') AS synced_entries`;

// The tracker of a day's synced food that came as calories only (no macros at all), else NULL. The stored
// 0 g is then unknown, not none eaten, so protein, carbs and fat are not shown or averaged as certain.
const CALORIES_ONLY_SQL = `(SELECT MIN(e.food_ref) FROM food_entries e
  WHERE e.user_id = r.user_id AND e.entry_date = r.entry_date
    AND e.deleted_at IS NULL AND e.is_planned = 0 AND e.kcal > 0
    AND e.food_ref LIKE 'quick:sync:%'
    AND COALESCE(e.protein_g, 0) = 0 AND COALESCE(e.carbs_g, 0) = 0 AND COALESCE(e.fat_g, 0) = 0
    AND NOT EXISTS (SELECT 1 FROM tracker_links l
      WHERE l.user_id = e.user_id AND l.entry_id = e.id AND l.macros_known = 1)) AS calories_only_ref`;

export async function getRollupForDay(userId, entryDate) {
  const d = await db();
  return d.getFirstAsync(
    `SELECT r.*, ${CALORIES_ONLY_SQL} FROM daily_intake_rollups r WHERE r.user_id = ? AND r.entry_date = ?`,
    [userId, entryDate]
  );
}

// How many separate meals hold food on a rollup's day (fullDays.js reads it).
const MEALS_LOGGED_SQL = `(SELECT COUNT(DISTINCT e.meal_slot) FROM food_entries e
  WHERE e.user_id = r.user_id AND e.entry_date = r.entry_date
    AND e.deleted_at IS NULL AND e.is_planned = 0 AND e.kcal > 0) AS meals_logged`;

export async function getRollupsForRange(userId, startDate, endDate) {
  const d = await db();
  return d.getAllAsync(
    `SELECT r.*, ${MEALS_LOGGED_SQL}, ${SYNCED_ENTRIES_SQL}, ${CALORIES_ONLY_SQL}
     FROM daily_intake_rollups r
     WHERE r.user_id = ? AND r.entry_date BETWEEN ? AND ?
     ORDER BY r.entry_date`,
    [userId, startDate, endDate]
  );
}

/**
 * Compute the recent intake summary for the FFM floor safety gate over a 7-day
 * window. Returns { avgKcal, daysLogged } where daysLogged is the number of
 * distinct days in the last 7 with at least one entry, and avgKcal is the mean
 * across THOSE LOGGED DAYS (divided by daysLogged, not by 7) — so days the user
 * didn't log don't dilute the figure the floor gate sees (food review D-n3).
 *
 * Those top-level figures count EVERY logged day, today and part-logged days included: they are what
 * the safety system reads. `full` is what the coach judges by (fullDays.js): the same three figures
 * over the last seven days that are over, from full days only.
 */
export async function getRecentIntakeSummary(userId, asOfDate = null, capture = false) {
  const d = await db();
  const asOf = asOfDate ?? todayLocalKey();
  // Build the 7-day window on the LOCAL calendar. new Date('YYYY-MM-DD') parses
  // as UTC midnight, so in BST the start day used to slip back a day and the
  // window covered 8 days. parseLocalDay + localDayKey keep it aligned to the
  // same local day-keys the rollup rows are stored under.
  const startDate = parseLocalDay(asOf);
  startDate.setDate(startDate.getDate() - 6);
  const startStr = localDayKey(startDate.getTime());
  const { todayKey, fullStart, fullEnd } = daysThatAreOver(asOf);
  const allRows = await d.getAllAsync(
    `SELECT r.entry_date, r.kcal_total, ${capture ? `r.protein_g, r.carbs_g, r.fat_g, ${CALORIES_ONLY_SQL},` : ''} ${MEALS_LOGGED_SQL}, ${SYNCED_ENTRIES_SQL}
     FROM daily_intake_rollups r
     WHERE r.user_id = ? AND r.entry_date BETWEEN ? AND ? AND r.entries_count > 0
     ORDER BY r.entry_date`,
    [userId, fullStart < startStr ? fullStart : startStr, asOf]
  );
  const target = await d.getFirstAsync(
    'SELECT target_kcal FROM nutrition_targets WHERE user_id = ? LIMIT 1',
    [userId]
  );
  const inFullWindow = allRows.filter((r) => r.entry_date >= fullStart && r.entry_date <= fullEnd);
  let reviewWindow = null;
  if (capture) {
    const {shift} = require('../review/evidence');
    const timeline = await d.getAllAsync(
      'SELECT effective_day, values_json FROM weekly_target_history WHERE user_id=? AND effective_day<=? ORDER BY effective_day DESC LIMIT 10',
      [userId, fullEnd]).catch(() => []);
    const accepted = fullDaysOf(inFullWindow, {targetKcal:target?.target_kcal, todayKey});
    const days = Array.from({length:7}, (_,i) => {
      const date=shift(fullStart,i);
      const r=inFullWindow.find(x=>x.entry_date===date);
      const stamp=timeline.find(x=>x.effective_day<=date);
      let applicable=null;
      try { if(stamp) applicable=JSON.parse(stamp.values_json); } catch { /* unverified */ }
      return {date, full:accepted.includes(r), target:applicable, targetSince:stamp?.effective_day,
        targetKcal:r?.kcal_total, meals:r?.meals_logged,
        ...(r && !r.calories_only_ref ? {proteinG:r.protein_g,carbsG:r.carbs_g,fatG:r.fat_g} : {})};
    });
    reviewWindow={days,fullStart,fullEnd,start:startStr,end:asOf};
  }
  return {
    ...(capture ? {reviewWindow} : {}),
    ...intakeFigures(allRows.filter((r) => r.entry_date >= startStr)),
    full: {
      ...intakeFigures(fullDaysOf(inFullWindow, { targetKcal: target?.target_kcal ?? null, todayKey })),
      countsFullDays: true,
    },
  };
}

// The last seven days up to `asOf` that are over.
function daysThatAreOver(asOf) {
  const todayKey = todayLocalKey();
  const back = (key, days) => localDayKey(addLocalCalendarDays(parseLocalDay(key), -days).getTime());
  const fullEnd = asOf < todayKey ? asOf : back(todayKey, 1);
  return { todayKey, fullStart: back(fullEnd, 6), fullEnd };
}

function intakeFigures(rows) {
  if (!rows.length) return { avgKcal: null, daysLogged: 0, days: [] };
  const totalKcal = rows.reduce((acc, r) => acc + r.kcal_total, 0);
  return {
    avgKcal: Math.round(totalKcal / rows.length),
    daysLogged: rows.length,
    // Semantic evidence consumed by Campaign 19. Row ids and sync timestamps
    // are deliberately excluded: an edit that leaves the same daily kcal
    // input leaves the same signature.
    days: rows.map(row => ({
      entryDate: row.entry_date,
      kcalTotal: Math.round(Number(row.kcal_total)),
    })),
  };
}

// ─── food_favourites (likes) + food_dislikes ─────────────────────────────
//
// One table, one column (`kind`). A food can be:
//   - not in the table at all  -> 'none' (neutral; default state)
//   - kind = 'fav'             -> user likes it; surfaces in Favourites
//                                  section, suggested by future meal
//                                  suggester / recipe builder
//   - kind = 'dislike'         -> user explicitly excludes it; coach
//                                  + future suggesters skip it; user
//                                  can still log it deliberately
// Composite PK (user_id, food_ref) means each food is one state at
// a time. Toggling from 'fav' -> 'dislike' just updates the row
// rather than inserting a duplicate.

const VALID_KINDS = new Set(['fav', 'dislike']);

/**
 * Set or clear a food preference.
 *   setFoodPreference(uid, ref, 'fav')      -> insert/update to fav
 *   setFoodPreference(uid, ref, 'dislike')  -> insert/update to dislike
 *   setFoodPreference(uid, ref, null)       -> delete the row (back to neutral)
 *
 * Returns the new state: 'fav' | 'dislike' | null.
 */
export async function setFoodPreference(userId, foodRef, kind) {
  if (kind != null && !VALID_KINDS.has(kind)) {
    throw new Error(`setFoodPreference: invalid kind '${kind}'`);
  }
  const d = await db();
  if (kind === null) {
    // D1-#8: SOFT-delete, not a hard DELETE. Set deleted_at + bump last_used_at
    // so the tombstone out-clocks an older edit and propagates cross-device via
    // the food sync `deleted` slice; a hard delete left no trace to sync, so the
    // row re-pulled back from another device.
    await d.runAsync(
      `UPDATE food_favourites
       SET deleted_at = ?, last_used_at = ?
       WHERE user_id = ? AND food_ref = ?`,
      [Date.now(), Date.now(), userId, foodRef]
    );
    _scheduleSync();
    return null;
  }
  // Re-favouriting a previously deleted food clears its tombstone.
  await d.runAsync(
    `INSERT INTO food_favourites (user_id, food_ref, last_used_at, kind, deleted_at)
     VALUES (?, ?, ?, ?, NULL)
     ON CONFLICT(user_id, food_ref) DO UPDATE SET
       kind = excluded.kind,
       last_used_at = excluded.last_used_at,
       deleted_at = NULL`,
    [userId, foodRef, Date.now(), kind]
  );
  _scheduleSync();
  return kind;
}

/**
 * Current preference for one food, or null when neutral.
 */
export async function getFoodPreference(userId, foodRef) {
  const d = await db();
  const row = await d.getFirstAsync(
    `SELECT kind FROM food_favourites WHERE user_id = ? AND food_ref = ? AND deleted_at IS NULL`,
    [userId, foodRef]
  );
  return row?.kind ?? null;
}

/**
 * Cycle a food's preference: none -> fav -> dislike -> none. Used by
 * the long-press toggle on every food row in FoodSearchScreen.
 * Returns the new state.
 */
export async function cycleFoodPreference(userId, foodRef) {
  const current = await getFoodPreference(userId, foodRef);
  const next = current === null ? 'fav'
    : current === 'fav' ? 'dislike'
    : null;
  return setFoodPreference(userId, foodRef, next);
}

/**
 * Backwards-compatible wrapper that toggles ONLY between 'fav' and
 * neutral. Existing callers (older code paths) keep working
 * unchanged; new code should use setFoodPreference or
 * cycleFoodPreference. Returns true when the row is now a fav,
 * false when it was removed.
 */
export async function toggleFavourite(userId, foodRef) {
  const current = await getFoodPreference(userId, foodRef);
  if (current === 'fav') {
    await setFoodPreference(userId, foodRef, null);
    return false;
  }
  // 'dislike' or null both flip to 'fav' under the legacy toggle.
  await setFoodPreference(userId, foodRef, 'fav');
  return true;
}

export async function getFavourites(userId) {
  const d = await db();
  return d.getAllAsync(
    `SELECT food_ref, last_used_at FROM food_favourites
     WHERE user_id = ? AND kind = 'fav' AND deleted_at IS NULL
     ORDER BY last_used_at DESC`,
    [userId]
  );
}

export async function getDislikes(userId) {
  const d = await db();
  return d.getAllAsync(
    `SELECT food_ref, last_used_at FROM food_favourites
     WHERE user_id = ? AND kind = 'dislike' AND deleted_at IS NULL
     ORDER BY last_used_at DESC`,
    [userId]
  );
}

// ─── daily_water ─────────────────────────────────────────────────────────

export async function setWater(userId, entryDate, ml) {
  const now = Date.now();
  if (!isBoundedString(userId, 300) || !isLocalDayKey(entryDate)
    || !isStrictNumberInRange(ml, 0, 20000, { integer: true })
    || !isPersistedEpochMs(now)) throw new TypeError('setWater: invalid hydration values');
  const d = await db();
  // Setting water clears any prior tombstone (D1-#8): re-logging water on a
  // previously deleted day brings the row back to life.
  await d.runAsync(
    `INSERT INTO daily_water (user_id, entry_date, ml, updated_at, deleted_at) VALUES (?, ?, ?, ?, NULL)
     ON CONFLICT(user_id, entry_date) DO UPDATE SET ml = excluded.ml, updated_at = excluded.updated_at, deleted_at = NULL`,
    [userId, entryDate, ml, now]
  );
  _scheduleSync();
}

// D230 R14: apply a water DELTA atomically, so two taps inside one await
// window can never write the same base twice (the lost update setWater's
// read-then-write caller allowed). The day's row is created at 0 if absent,
// then one UPDATE adds the delta in SQL: a tombstoned day counts from 0 and
// comes back to life (the same rule setWater keeps), and the result stays
// inside setWater's own 0..20000 bounds. Runs on the transaction queue, so
// each call reads back exactly its own result; sync is scheduled as setWater
// does. Returns the day's new ml.
export async function adjustWaterMl(userId, entryDate, deltaMl) {
  const now = Date.now();
  if (!isBoundedString(userId, 300) || !isLocalDayKey(entryDate)
    || !isStrictNumberInRange(deltaMl, -20000, 20000, { integer: true })
    || !isPersistedEpochMs(now)) throw new TypeError('adjustWaterMl: invalid hydration values');
  const d = await db();
  const ml = await runInTransaction(d, async () => {
    await d.runAsync(
      `INSERT INTO daily_water (user_id, entry_date, ml, updated_at, deleted_at) VALUES (?, ?, 0, ?, NULL)
       ON CONFLICT(user_id, entry_date) DO NOTHING`,
      [userId, entryDate, now]
    );
    await d.runAsync(
      `UPDATE daily_water
       SET ml = MAX(0, MIN(20000, (CASE WHEN deleted_at IS NULL THEN ml ELSE 0 END) + ?)),
           updated_at = ?, deleted_at = NULL
       WHERE user_id = ? AND entry_date = ?`,
      [deltaMl, now, userId, entryDate]
    );
    const row = await d.getFirstAsync(
      `SELECT ml FROM daily_water WHERE user_id = ? AND entry_date = ?`,
      [userId, entryDate]
    );
    return row?.ml ?? 0;
  });
  _scheduleSync();
  return ml;
}

// D1-#8: SOFT-delete a day's water so the deletion propagates cross-device via
// the food sync `deleted` slice. Set deleted_at + bump updated_at so the
// tombstone out-clocks an older edit on the other device.
export async function deleteWater(userId, entryDate) {
  const d = await db();
  const now = Date.now();
  await d.runAsync(
    `UPDATE daily_water
     SET deleted_at = ?, updated_at = ?
     WHERE user_id = ? AND entry_date = ?`,
    [now, now, userId, entryDate]
  );
  _scheduleSync();
}

export async function getWater(userId, entryDate) {
  const d = await db();
  const row = await d.getFirstAsync(
    `SELECT ml FROM daily_water WHERE user_id = ? AND entry_date = ? AND deleted_at IS NULL`,
    [userId, entryDate]
  );
  return row?.ml ?? 0;
}

// F-005 (11 Dec 2026): every day with water logged, for the all-time export.
export async function getAllWaterDays(userId) {
  const d = await db();
  return d.getAllAsync(
    `SELECT entry_date, ml FROM daily_water
     WHERE user_id = ? AND deleted_at IS NULL AND ml > 0
     ORDER BY entry_date`,
    [userId]
  );
}

// ─── recipes (CRUD) ──────────────────────────────────────────────────────
//
// A recipe is the user's own composed food: name + total servings +
// notes + an ordered list of ingredients (food_ref + quantity_g).
// Schema lives in `recipes` + `recipe_ingredients`; both tables have
// soft-delete tombstones (deleted_at) so the cloud sees deletions
// after sync.
//
// computeRecipeMacros() sums the resolved ingredients' macros and
// returns both the total and the per-serving figures so the UI can
// render both numbers without redoing the math.

/**
 * Insert a new recipe. Returns the new id so the caller can navigate
 * straight into the builder for that recipe.
 */
export async function createRecipe(userId, { name, totalServings, notes = null, cookedWeightG = null }) {
  if (!name || !name.trim()) {
    throw new Error('createRecipe: name is required');
  }
  const servings = Number(totalServings);
  if (!Number.isFinite(servings) || servings <= 0) {
    throw new Error('createRecipe: totalServings must be > 0');
  }
  const d = await db();
  const id = uid();
  const now = Date.now();
  // Founder ruling "Add cooked weight": the whole cooked recipe's weight in
  // grams, or NULL (normaliseCookedWeight is the one gate).
  await d.runAsync(
    `INSERT INTO recipes
       (id, user_id, name, total_servings, notes, cooked_weight_g, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [id, userId, name.trim(), servings, notes, normaliseCookedWeight(cookedWeightG), now, now]
  );
  _scheduleSync();
  return id;
}

/**
 * Patch a recipe in place. Fields not present in `patch` are left
 * untouched. Always bumps `updated_at` so sync picks it up.
 */
export async function updateRecipe(userId, recipeId, patch = {}) {
  const d = await db();
  const now = Date.now();
  const fields = [];
  const params = [];
  if (patch.name !== undefined) {
    if (!patch.name || !patch.name.trim()) {
      throw new Error('updateRecipe: name cannot be blank');
    }
    fields.push('name = ?');
    params.push(patch.name.trim());
  }
  if (patch.totalServings !== undefined) {
    const servings = Number(patch.totalServings);
    if (!Number.isFinite(servings) || servings <= 0) {
      throw new Error('updateRecipe: totalServings must be > 0');
    }
    fields.push('total_servings = ?');
    params.push(servings);
  }
  if (patch.notes !== undefined) {
    fields.push('notes = ?');
    params.push(patch.notes ?? null);
  }
  // undefined leaves the cooked weight as it is; null clears it; anything
  // else is stored through normaliseCookedWeight (an unusable value clears).
  if (patch.cookedWeightG !== undefined) {
    fields.push('cooked_weight_g = ?');
    params.push(normaliseCookedWeight(patch.cookedWeightG));
  }
  if (!fields.length) return;
  fields.push('updated_at = ?');
  params.push(now, recipeId, userId);
  // Food review D8 (2026-10-16): the remembered portion is no longer rescaled
  // here. It was read before the builder saved the new ingredients, so a save
  // that changed the ingredients AND the cooked weight rescaled on the wrong
  // basis. The caller reads recipeBasisG before saving and calls
  // rescaleRecipeRecents after both updateRecipe and setRecipeIngredients.
  await d.runAsync(
    `UPDATE recipes
     SET ${fields.join(', ')}
     WHERE id = ? AND user_id = ? AND deleted_at IS NULL`,
    params
  );
  _scheduleSync();
}

/**
 * What one gram of a recipe is measured against (food review D8): the cooked
 * weight when set, else the sum of its live ingredient grams. 0 when the
 * recipe is gone (or deleted) or has neither.
 */
export async function recipeBasisG(userId, recipeId) {
  const d = await db();
  const r = await d.getFirstAsync(
    'SELECT cooked_weight_g FROM recipes WHERE id = ? AND user_id = ? AND deleted_at IS NULL',
    [recipeId, userId]
  );
  if (!r) return 0;
  if (Number(r.cooked_weight_g) > 0) return Number(r.cooked_weight_g);
  const g = await d.getFirstAsync(
    `SELECT COALESCE(SUM(quantity_g), 0) AS g FROM recipe_ingredients
     WHERE recipe_id = ? AND user_id = ? AND deleted_at IS NULL`,
    [recipeId, userId]
  );
  return Number(g?.g) || 0;
}

/**
 * Rescale the recipe's remembered portion (food_slot_recents, a one-tap
 * usual) so it still means the same number of servings after an edit changed
 * what a gram of it is (food review D8). `oldBasisG` is recipeBasisG read
 * BEFORE the edit; the new basis is read now, after the recipe and its
 * ingredients are saved. Skipped when either basis is not above 0 or they are
 * equal. Returns how many remembered portions changed.
 */
export async function rescaleRecipeRecents(userId, recipeId, oldBasisG) {
  const oldBasis = Number(oldBasisG);
  if (!(oldBasis > 0)) return 0;
  const newBasis = await recipeBasisG(userId, recipeId);
  if (!(newBasis > 0) || newBasis === oldBasis) return 0;
  const d = await db();
  const res = await d.runAsync(
    `UPDATE food_slot_recents SET last_quantity_g = ROUND(last_quantity_g * ?, 1)
     WHERE user_id = ? AND food_ref = 'recipe:' || ?`,
    [newBasis / oldBasis, userId, recipeId]
  );
  return Number(res?.changes ?? 0);
}

/**
 * Soft-delete a recipe and tombstone every ingredient under it.
 */
export async function deleteRecipe(userId, recipeId) {
  const d = await db();
  const now = Date.now();
  await d.runAsync(
    `UPDATE recipes
     SET deleted_at = ?, updated_at = ?
     WHERE id = ? AND user_id = ?`,
    [now, now, recipeId, userId]
  );
  await d.runAsync(
    `UPDATE recipe_ingredients
     SET deleted_at = ?, updated_at = ?
     WHERE recipe_id = ? AND user_id = ? AND deleted_at IS NULL`,
    [now, now, recipeId, userId]
  );
  _scheduleSync();
}

/**
 * Active recipes (not tombstoned), newest-touched first.
 */
export async function listRecipes(userId) {
  const d = await db();
  return d.getAllAsync(
    `SELECT id, name, total_servings, notes, cooked_weight_g, created_at, updated_at
     FROM recipes
     WHERE user_id = ? AND deleted_at IS NULL
     ORDER BY updated_at DESC`,
    [userId]
  );
}

/**
 * Active recipes (not tombstoned) with a computed whole-recipe macro
 * total, so "My recipes" can show numbers on the list without opening
 * each recipe first (L05-MR1, 2026-07-09 design audit: recipe rows
 * showed no calories/macros, unlike saved-meal rows). Unlike saved
 * meals, a recipe's ingredients only store food_ref + quantity_g (no
 * macro snapshot), so this resolves each DISTINCT food referenced
 * across every recipe once (memoised locally) rather than per-recipe.
 * A recipe with an unresolvable ingredient still returns a partial
 * total rather than throwing.
 */
export async function listRecipesWithTotals(userId) {
  const recipes = await listRecipes(userId);
  if (!recipes.length) return recipes;
  const d = await db();
  const ids = recipes.map((r) => r.id);
  const placeholders = ids.map(() => '?').join(',');
  const ingredientRows = await d.getAllAsync(
    `SELECT recipe_id, food_ref, quantity_g
     FROM recipe_ingredients
     WHERE user_id = ? AND recipe_id IN (${placeholders}) AND deleted_at IS NULL`,
    [userId, ...ids]
  );
  const byRecipe = new Map();
  for (const row of ingredientRows) {
    if (!byRecipe.has(row.recipe_id)) byRecipe.set(row.recipe_id, []);
    byRecipe.get(row.recipe_id).push(row);
  }
  const foodCache = new Map();
  const resolveCached = async (ref) => {
    if (foodCache.has(ref)) return foodCache.get(ref);
    const food = await resolveFoodRef(userId, ref);
    foodCache.set(ref, food);
    return food;
  };
  const round1 = (n) => Math.round(n * 10) / 10;
  const out = [];
  for (const recipe of recipes) {
    const ingredients = byRecipe.get(recipe.id) || [];
    let kcal = 0, protein = 0, carbs = 0, fat = 0;
    for (const ing of ingredients) {
      // eslint-disable-next-line no-await-in-loop
      const food = await resolveCached(ing.food_ref);
      if (!food) continue;
      const factor = (Number(ing.quantity_g) || 0) / 100;
      kcal += (Number(food.kcal_100g) || 0) * factor;
      protein += (Number(food.protein_100g) || 0) * factor;
      carbs += (Number(food.carbs_100g) || 0) * factor;
      fat += (Number(food.fat_100g) || 0) * factor;
    }
    out.push({
      ...recipe,
      totals: { kcal: Math.round(kcal), protein: round1(protein), carbs: round1(carbs), fat: round1(fat) },
    });
  }
  return out;
}

/**
 * The user's recipes, shaped for MEAL-PLAN GENERATION.
 *
 * Campaign 17B job 3: "A mature user's own saved meals and recipes should be
 * strong candidates in quick logging, meal-plan generation, continuity,
 * replacement and personal suggestions." Saved meals already reached the
 * assembler's pool; recipes never did, so a user who had built their own
 * dinners still had every plan assembled from the curated library.
 *
 * RECIPE DEFINITION vs AMOUNT EATEN. A recipe defines a whole dish over
 * `total_servings`; what a plan places in a meal slot is ONE SERVING. So the
 * totals here are per serving, and `totalServings` rides along so a caller
 * that needs more or less food can change the SERVINGS rather than rewriting
 * the recipe. Nothing in this path mutates a recipe.
 *
 * `items` carries each ingredient's food_ref so the exclusion gate
 * (planPreferences.savedMealAllowed) can judge the recipe exactly as it judges
 * a saved meal - by what is actually in it.
 */
export async function listRecipesForPlanning(userId) {
  if (!userId) return [];
  const recipes = await listRecipes(userId).catch(() => []);
  if (!recipes.length) return [];
  const d = await db();
  const ids = recipes.map((r) => r.id);
  const placeholders = ids.map(() => '?').join(',');
  const ingredientRows = await d.getAllAsync(
    `SELECT recipe_id, food_ref, quantity_g
     FROM recipe_ingredients
     WHERE user_id = ? AND recipe_id IN (${placeholders}) AND deleted_at IS NULL`,
    [userId, ...ids],
  ).catch(() => []);
  const byRecipe = new Map();
  for (const r of ingredientRows) {
    if (!byRecipe.has(r.recipe_id)) byRecipe.set(r.recipe_id, []);
    byRecipe.get(r.recipe_id).push(r);
  }
  const foodCache = new Map();
  const resolveCached = async (ref) => {
    if (foodCache.has(ref)) return foodCache.get(ref);
    const food = await resolveFoodRef(userId, ref).catch(() => null);
    foodCache.set(ref, food);
    return food;
  };
  const round1 = (n) => Math.round(n * 10) / 10;
  const out = [];
  for (const recipe of recipes) {
    const ingredients = byRecipe.get(recipe.id) || [];
    if (!ingredients.length) continue;
    let kcal = 0; let protein = 0; let carbs = 0; let fat = 0;
    const items = [];
    // Whole-recipe grams per food, and the notes: what tells an unedited saved idea apart.
    const gramsByRef = {};
    for (const ing of ingredients) {
      gramsByRef[ing.food_ref] = (gramsByRef[ing.food_ref] ?? 0) + (Number(ing.quantity_g) || 0);
      // eslint-disable-next-line no-await-in-loop
      const food = await resolveCached(ing.food_ref);
      items.push({ foodRef: ing.food_ref, name: food?.name ?? ing.food_ref });
      if (!food) continue;
      const factor = (Number(ing.quantity_g) || 0) / 100;
      kcal += (Number(food.kcal_100g) || 0) * factor;
      protein += (Number(food.protein_100g) || 0) * factor;
      carbs += (Number(food.carbs_100g) || 0) * factor;
      fat += (Number(food.fat_100g) || 0) * factor;
    }
    const servings = Math.max(1, Number(recipe.total_servings) || 1);
    // A recipe with no resolvable macros at all cannot be planned around; it
    // stays perfectly usable for manual logging, it just is not a candidate.
    if (kcal <= 0) continue;
    out.push({
      id: `recipe:${recipe.id}`,
      recipeId: recipe.id,
      name: recipe.name,
      totalServings: servings,
      items,
      gramsByRef,
      notes: recipe.notes ?? null,
      // ONE SERVING, the amount a meal slot actually holds.
      totals: {
        kcal: Math.round(kcal / servings),
        protein: round1(protein / servings),
        carbs: round1(carbs / servings),
        fat: round1(fat / servings),
      },
    });
  }
  return out;
}

/**
 * Recipe header + ingredients in order. Returns null when the recipe
 * doesn't exist or has been deleted.
 */
export async function getRecipeWithIngredients(userId, recipeId) {
  const d = await db();
  const recipe = await d.getFirstAsync(
    `SELECT id, user_id, name, total_servings, notes, cooked_weight_g, created_at, updated_at
     FROM recipes
     WHERE id = ? AND user_id = ? AND deleted_at IS NULL`,
    [recipeId, userId]
  );
  if (!recipe) return null;
  const ingredients = await d.getAllAsync(
    `SELECT id, food_ref, quantity_g, order_index
     FROM recipe_ingredients
     WHERE recipe_id = ? AND user_id = ? AND deleted_at IS NULL
     ORDER BY order_index ASC, created_at ASC`,
    [recipeId, userId]
  );
  return { ...recipe, ingredients };
}

/**
 * Replace a recipe's ingredient list. Caller passes the new full
 * ordered set; helper tombstones the existing rows and writes the
 * new ones. Atomic via withTransactionAsync.
 *
 * Each ingredient: { food_ref, quantity_g, id? }
 * - id missing → new row, fresh uuid
 * - id present → reuse it so any in-flight sync row identity holds
 */
export async function setRecipeIngredients(userId, recipeId, newIngredients) {
  if (!Array.isArray(newIngredients)) {
    throw new Error('setRecipeIngredients: newIngredients must be an array');
  }
  const d = await db();
  const now = Date.now();
  await runInTransaction(d, async () => {
    await d.runAsync(
      `UPDATE recipe_ingredients
       SET deleted_at = ?, updated_at = ?
       WHERE recipe_id = ? AND user_id = ? AND deleted_at IS NULL`,
      [now, now, recipeId, userId]
    );
    for (let i = 0; i < newIngredients.length; i++) {
      const ing = newIngredients[i];
      const id = ing.id || uid();
      const q = Number(ing.quantity_g);
      if (!ing.food_ref || !Number.isFinite(q) || q <= 0) continue;
      await d.runAsync(
        `INSERT OR REPLACE INTO recipe_ingredients
           (id, recipe_id, user_id, food_ref, quantity_g, order_index,
            created_at, updated_at, deleted_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL)`,
        [id, recipeId, userId, ing.food_ref, q, i, ing.created_at ?? now, now]
      );
    }
    await d.runAsync(
      `UPDATE recipes SET updated_at = ? WHERE id = ? AND user_id = ?`,
      [now, recipeId, userId]
    );
  });
  _scheduleSync();
}

/**
 * Compute macros for the recipe as a whole and per-serving.
 * `resolvedIngredients`: [{ food: <food row with kcal_100g etc>, quantity_g }]
 * Returns { total: {kcal, protein, carbs, fat, fibre}, perServing: {...} }
 */
export function computeRecipeMacros(resolvedIngredients, totalServings) {
  let kcal = 0, protein = 0, carbs = 0, fat = 0, fibre = 0;
  for (const item of resolvedIngredients || []) {
    if (!item || !item.food) continue;
    const factor = Number(item.quantity_g) / 100;
    if (!Number.isFinite(factor) || factor < 0) continue;
    kcal += (item.food.kcal_100g ?? 0) * factor;
    protein += (item.food.protein_100g ?? 0) * factor;
    carbs += (item.food.carbs_100g ?? 0) * factor;
    fat += (item.food.fat_100g ?? 0) * factor;
    fibre += (item.food.fibre_100g ?? 0) * factor;
  }
  const servings = Math.max(Number(totalServings) || 1, 0.01);
  const round1 = (n) => Math.round(n * 10) / 10;
  return {
    total: {
      kcal: Math.round(kcal),
      protein: round1(protein),
      carbs: round1(carbs),
      fat: round1(fat),
      fibre: round1(fibre),
    },
    perServing: {
      kcal: Math.round(kcal / servings),
      protein: round1(protein / servings),
      carbs: round1(carbs / servings),
      fat: round1(fat / servings),
      fibre: round1(fibre / servings),
    },
  };
}

// ─── Saved meals (My Meals templates) ────────────────────────────────────
// A saved meal is a named bundle of foods the user logs together (e.g.
// "my usual breakfast"). Unlike a recipe (a child-table ingredient list
// scaled by servings), a saved meal stores its foods inline as a JSON
// array in items_json, so applying it is just N food_entries inserts.
//
// Item shape (camelCase, aligned 1:1 with logFoodEntry's `entry` so apply
// can hand each item straight to it):
//   { foodRef, name, quantityG, kcal, proteinG, carbsG, fatG, fibreG }
//
// The cloud column is items_json (jsonb); the sync serialiser
// (_savedMealToCloud) parses this TEXT back to an array on push.

function _parseSavedMealItems(raw) {
  if (Array.isArray(raw)) return raw;
  if (typeof raw === 'string') {
    try {
      const v = JSON.parse(raw);
      return Array.isArray(v) ? v : [];
    } catch {
      return [];
    }
  }
  return [];
}

/**
 * Sum the per-item macros for list/detail display. Tolerant of missing
 * fields (an item with no fat contributes 0 fat).
 */
export function computeSavedMealTotals(items) {
  let kcal = 0, protein = 0, carbs = 0, fat = 0;
  for (const it of items || []) {
    kcal += Number(it?.kcal) || 0;
    protein += Number(it?.proteinG) || 0;
    carbs += Number(it?.carbsG) || 0;
    fat += Number(it?.fatG) || 0;
  }
  const round1 = (n) => Math.round(n * 10) / 10;
  return { kcal: Math.round(kcal), protein: round1(protein), carbs: round1(carbs), fat: round1(fat) };
}

/**
 * Create a saved meal from a set of food items. `items` is the inline
 * food array (see shape above). Returns the new id.
 */
export async function createSavedMeal(userId, { name, items } = {}) {
  if (!name || !name.trim()) {
    throw new Error('createSavedMeal: name is required');
  }
  if (!Array.isArray(items) || items.length === 0) {
    throw new Error('createSavedMeal: at least one item is required');
  }
  const d = await db();
  const id = uid();
  const now = Date.now();
  await d.runAsync(
    `INSERT INTO saved_meals (id, user_id, name, items_json, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [id, userId, name.trim(), JSON.stringify(items), now, now]
  );
  _scheduleSync();
  return id;
}

/**
 * Active saved meals (not tombstoned), newest-touched first. Each row
 * carries its parsed `items` array plus `totals` + `itemCount` so the
 * list can render macros without re-parsing.
 */
export async function listSavedMeals(userId) {
  const d = await db();
  const rows = await d.getAllAsync(
    `SELECT id, name, items_json, created_at, updated_at
     FROM saved_meals
     WHERE user_id = ? AND deleted_at IS NULL
     ORDER BY updated_at DESC`,
    [userId]
  );
  return rows.map((r) => {
    const items = _parseSavedMealItems(r.items_json);
    return {
      id: r.id,
      name: r.name,
      items,
      itemCount: items.length,
      totals: computeSavedMealTotals(items),
      created_at: r.created_at,
      updated_at: r.updated_at,
    };
  });
}

/**
 * One saved meal with its parsed items, or null if missing/deleted.
 */
export async function getSavedMeal(userId, id) {
  const d = await db();
  const row = await d.getFirstAsync(
    `SELECT id, name, items_json, created_at, updated_at
     FROM saved_meals
     WHERE id = ? AND user_id = ? AND deleted_at IS NULL`,
    [id, userId]
  );
  if (!row) return null;
  const items = _parseSavedMealItems(row.items_json);
  return { ...row, items, itemCount: items.length, totals: computeSavedMealTotals(items) };
}

/**
 * Rename a saved meal. Bumps updated_at so sync picks it up.
 */
export async function renameSavedMeal(userId, id, name) {
  if (!name || !name.trim()) {
    throw new Error('renameSavedMeal: name cannot be blank');
  }
  const d = await db();
  const now = Date.now();
  await d.runAsync(
    `UPDATE saved_meals SET name = ?, updated_at = ?
     WHERE id = ? AND user_id = ? AND deleted_at IS NULL`,
    [name.trim(), now, id, userId]
  );
  _scheduleSync();
}

/**
 * Replace a saved meal's name and items in one write (D230 R12, "Edit this
 * meal"). `items_json` keeps its current shape (see the item shape above), so
 * no schema changes and the sync serialiser reads it exactly as before.
 * `updated_at` is stamped so the whole row syncs (saved_meals syncs whole
 * rows). Every item is held to the diary's own bound before anything is
 * written (a foodRef, 1 to 5000 g, finite macros), so a saved meal can never
 * hold a row that logFoodEntries would later refuse. Throws, writing nothing,
 * on a blank name, no items, an invalid item, or a meal that is missing or
 * deleted.
 */
export async function updateSavedMeal(userId, mealId, { name, items } = {}) {
  const cleanName = typeof name === 'string' ? name.trim() : '';
  if (!cleanName) {
    throw new Error('updateSavedMeal: name cannot be blank');
  }
  if (!Array.isArray(items) || items.length === 0) {
    throw new Error('updateSavedMeal: at least one item is required');
  }
  items.forEach((it, i) => {
    const ok = it && typeof it === 'object'
      && typeof it.foodRef === 'string' && it.foodRef !== ''
      && typeof it.quantityG === 'number'
      // A quick add carries no grams by design (FOOD-001, as logFoodEntry).
      && (it.foodRef.startsWith('quick:') ? (it.quantityG === 0 || isValidEntryGrams(it.quantityG)) : isValidEntryGrams(it.quantityG))
      && [it.kcal, it.proteinG, it.carbsG, it.fatG].every((v) => validFoodMetric(v))
      && validFoodMetric(it.fibreG, { nullable: true });
    if (!ok) throw new Error(`updateSavedMeal: item ${i + 1} is not a valid food`);
  });
  const d = await db();
  const now = Date.now();
  const res = await d.runAsync(
    `UPDATE saved_meals SET name = ?, items_json = ?, updated_at = ?
     WHERE id = ? AND user_id = ? AND deleted_at IS NULL`,
    [cleanName, JSON.stringify(items), now, mealId, userId]
  );
  if (res && res.changes === 0) {
    throw new Error('updateSavedMeal: meal not found');
  }
  _scheduleSync();
}

/**
 * Soft-delete a saved meal so the tombstone reaches the cloud.
 */
export async function deleteSavedMeal(userId, id) {
  const d = await db();
  const now = Date.now();
  await d.runAsync(
    `UPDATE saved_meals SET deleted_at = ?, updated_at = ?
     WHERE id = ? AND user_id = ?`,
    [now, now, id, userId]
  );
  _scheduleSync();
}

/**
 * Log every food in a saved meal to the diary at the given slot + date.
 * Reuses logFoodEntry per item so rollup recompute, telemetry, and sync
 * scheduling all behave exactly like a manual log. Items missing a foodRef
 * or a positive quantity are skipped rather than logged as junk.
 *
 * Returns { logged, entryIds }: `logged` is the count (kept for the pre-C6
 * `n > 0` callsite contract), `entryIds` is every food_entries id actually
 * created, in insert order, so a caller can offer a full Undo (C6, Wave A)
 * that removes exactly the entries this call made, not just one.
 *
 * T1 (world-class audit 2026-07-03): also writes ONE food_slot_recents row
 * for the meal itself, keyed on a synthetic 'meal:<id>' ref (never written
 * to food_entries, so it can never leak into the diary, CSV export or
 * resolveFoodRef's food-row contract). This is the same client-only,
 * unsynced table and the same log_count/last_logged_at ranking single foods
 * already use for "Add again" (see food_slot_recents above); it does not
 * touch the per-item slot-recent rows below, so a meal log doesn't inflate
 * its individual ingredients' own recency. Derived memory only; never fails
 * the log.
 */
export async function applySavedMealToDiary(userId, id, { mealSlot, entryDate } = {}) {
  if (!mealSlot || !entryDate) {
    throw new Error('applySavedMealToDiary: mealSlot and entryDate are required');
  }
  const meal = await getSavedMeal(userId, id);
  if (!meal) return { logged: 0, entryIds: [] };
  const entryIds = [];
  for (const it of meal.items) {
    const q = Number(it?.quantityG);
    if (!it?.foodRef || !Number.isFinite(q) || q <= 0) continue;
    const entryId = await logFoodEntry(userId, {
      entryDate,
      mealSlot,
      foodRef: it.foodRef,
      quantityG: q,
      kcal: Number(it.kcal) || 0,
      proteinG: Number(it.proteinG) || 0,
      carbsG: Number(it.carbsG) || 0,
      fatG: Number(it.fatG) || 0,
      fibreG: it.fibreG != null ? Number(it.fibreG) : null,
    });
    entryIds.push(entryId);
  }
  if (entryIds.length > 0) {
    // quantityG has no meaning for a whole meal (it isn't measured in grams),
    // so 0 is stored; nothing reads last_quantity_g for a meal: ref.
    await upsertSlotRecent(userId, { mealSlot, foodRef: `meal:${id}`, quantityG: 0 }).catch(() => {});
  }
  return { logged: entryIds.length, entryIds };
}

/**
 * Resolve a food_slot_recents ref for the "Add again" pool, including a
 * saved meal's synthetic 'meal:<id>' ref (T1, world-class audit 2026-07-03).
 * A saved meal fans out into several food_entries rows rather than one (see
 * applySavedMealToDiary), so it has no single per-100g profile to resolve
 * the way resolveFoodRef does for a real food or a recipe; it gets its own
 * display shape here instead, treating the whole meal as "one serving" on a
 * 100 g basis (the same convention resolveFoodRef already uses for a
 * curated food with no serving size) so FoodRow's existing kcal-per-serving
 * maths shows the meal's true totals with no change to FoodRow itself.
 * `savedMealId` and `itemCount` ride along for the caller's relog + audit
 * use; they are not part of resolveFoodRef's food-row contract.
 *
 * Every other ref (global/custom/curated/recipe) passes straight through to
 * resolveFoodRef unchanged, so single-food and recipe resolution behave
 * exactly as before.
 */
export async function resolveSlotRecentRef(userId, foodRef) {
  if (typeof foodRef === 'string' && foodRef.startsWith('meal:')) {
    const id = foodRef.slice('meal:'.length);
    const meal = await getSavedMeal(userId, id);
    if (!meal) return null;
    return {
      food_ref: foodRef,
      savedMealId: meal.id,
      itemCount: meal.itemCount,
      name: meal.name,
      source: null,
      brand: null,
      serving_g: null,
      serving_label: `${meal.itemCount} ${meal.itemCount === 1 ? 'food' : 'foods'}`,
      kcal_100g: meal.totals.kcal,
      protein_100g: meal.totals.protein,
      carbs_100g: meal.totals.carbs,
      fat_100g: meal.totals.fat,
    };
  }
  return resolveFoodRef(userId, foodRef);
}

// Same 200-id chunking as localCache.js's REF_CHUNK_SIZE / seed.js's
// CHUNK_SIZE -- kept as its own local constant since it's the only batch
// query in this file that needs it (the food/custom/recipe batching lives
// in localCache.js's resolveFoodRefs, reused below).
const REF_CHUNK_SIZE = 200;
function _chunkRefs(arr, size) {
  const out = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}

/**
 * Batch form of resolveSlotRecentRef (D138 latency ruling): the diary's
 * "Add again" rail resolves one row per recent-slot ref, so this collapses
 * that into one query for every 'meal:<id>' ref plus one call into
 * resolveFoodRefs for everything else (global/custom/curated/recipe),
 * instead of a per-row round-trip. Mirrors resolveSlotRecentRef's own
 * split exactly: a 'meal:' ref gets the saved-meal-as-one-row shape (with
 * the same 100g-basis convention resolveFoodRef uses for a curated food
 * with no serving size); every other ref passes straight through to
 * resolveFoodRefs unchanged, so results match resolveSlotRecentRef ref for
 * ref.
 *
 * Returns a Map<ref, row|null>; an unresolvable ref (unknown saved meal id,
 * or anything resolveFoodRefs itself resolves to null) maps to null.
 *
 * @param {string} userId
 * @param {string[]} refs
 * @returns {Promise<Map<string, object|null>>}
 */
export async function resolveSlotRecentRefs(userId, refs) {
  const result = new Map();
  const list = Array.isArray(refs) ? refs : [];
  const uniqueRefs = [...new Set(list.filter((r) => r != null).map((r) => String(r)))];
  if (uniqueRefs.length === 0) return result;

  const mealIds = [];
  const otherRefs = [];
  for (const ref of uniqueRefs) {
    if (ref.startsWith('meal:')) mealIds.push(ref.slice('meal:'.length));
    else otherRefs.push(ref);
  }

  if (mealIds.length > 0) {
    const d = await db();
    for (const chunk of _chunkRefs(mealIds, REF_CHUNK_SIZE)) {
      const placeholders = chunk.map(() => '?').join(', ');
      const rows = await d.getAllAsync(
        `SELECT id, name, items_json, created_at, updated_at
         FROM saved_meals
         WHERE id IN (${placeholders}) AND user_id = ? AND deleted_at IS NULL`,
        [...chunk, userId]
      );
      for (const row of rows) {
        const items = _parseSavedMealItems(row.items_json);
        const itemCount = items.length;
        const totals = computeSavedMealTotals(items);
        const ref = `meal:${row.id}`;
        result.set(ref, {
          food_ref: ref,
          savedMealId: row.id,
          itemCount,
          name: row.name,
          source: null,
          brand: null,
          serving_g: null,
          serving_label: `${itemCount} ${itemCount === 1 ? 'food' : 'foods'}`,
          kcal_100g: totals.kcal,
          protein_100g: totals.protein,
          carbs_100g: totals.carbs,
          fat_100g: totals.fat,
        });
      }
    }
    for (const id of mealIds) {
      const ref = `meal:${id}`;
      if (!result.has(ref)) result.set(ref, null);
    }
  }

  if (otherRefs.length > 0) {
    const resolved = await resolveFoodRefs(userId, otherRefs);
    for (const [ref, food] of resolved) result.set(ref, food);
  }

  return result;
}

/**
 * Log a curated meal (from the suggestion library) into the diary. The
 * meal is defined as foods + grams; its items carry computed macros
 * (foodRef 'curated:<key>'), so this fans them out into food_entries
 * exactly like a saved meal. Returns the number of items logged, or 0
 * when the meal id is unknown.
 */
export async function applyCuratedMealToDiary(userId, mealId, options) {
  return (await logCuratedMealEntries(userId, mealId, options)).length;
}

/** The same write, handing back the new rows' ids so the caller can offer Undo. */
export async function logCuratedMealEntries(userId, mealId, { mealSlot, entryDate, factor = 1 } = {}) {
  if (!mealSlot || !entryDate) {
    throw new Error('applyCuratedMealToDiary: mealSlot and entryDate are required');
  }
  const meal = CURATED_MEALS.find(m => m.id === mealId);
  if (!meal) return [];
  const entries = [];
  for (const it of scaleCuratedItems(mealItems(meal), factor)) {
    const q = Number(it?.quantityG);
    if (!it?.foodRef || !Number.isFinite(q) || q <= 0) continue;
    entries.push({
      entryDate,
      mealSlot,
      foodRef: it.foodRef,
      quantityG: q,
      kcal: Number(it.kcal) || 0,
      proteinG: Number(it.proteinG) || 0,
      carbsG: Number(it.carbsG) || 0,
      fatG: Number(it.fatG) || 0,
      fibreG: null,
    });
  }
  // Food data-layer audit 2026-10-16, item 14: the whole meal is ONE write
  // (logFoodEntries, D230 R10), so a failure leaves none of it written
  // rather than the first few foods.
  return logFoodEntries(userId, entries);
}

// ───────────────────────────────────────────────────────────────────────
// Generated meal plan (deep-audit Theme G). One active plan per user,
// stored whole as JSON (the assembled day/week + the prefs and engine-
// target snapshot it was built from, so swaps and coach edits can
// re-solve). Synced bidirectionally via the registry (handler
// src/lib/sync/tables/mealPlans.js, cloud migration 086): the latest row
// per user moves, last-write-wins on epoch-ms updated_at, and soft-delete
// tombstones propagate.
// ───────────────────────────────────────────────────────────────────────

/**
 * Save (replace) the user's active meal plan. Deactivates any prior
 * active plan and inserts the new one in a single transaction. `plan` is
 * the assembled object plus its snapshots; it is stored verbatim as JSON.
 * Returns the new plan id.
 */
export async function saveActiveMealPlan(userId, plan) {
  if (!userId) throw new Error('saveActiveMealPlan: userId is required');
  if (!plan || typeof plan !== 'object') throw new Error('saveActiveMealPlan: plan is required');
  const d = await db();
  const id = uid();
  const now = Date.now();
  // runInTransaction(d, task) — withTransactionAsync passes no tx arg, so
  // the task uses the same d handle (the established pattern in this file).
  await runInTransaction(d, async () => {
    await d.runAsync(
      `UPDATE meal_plans SET is_active = 0, updated_at = ?
       WHERE user_id = ? AND is_active = 1 AND deleted_at IS NULL`,
      [now, userId]
    );
    await d.runAsync(
      `INSERT INTO meal_plans (id, user_id, plan_json, is_active, created_at, updated_at)
       VALUES (?, ?, ?, 1, ?, ?)`,
      [id, userId, JSON.stringify(plan), now, now]
    );
  });
  _scheduleSync();
  return id;
}

/**
 * The user's active meal plan with its parsed `plan` object, or null when
 * there is none. The stored snapshot round-trips unchanged.
 */
export async function getActiveMealPlan(userId) {
  const d = await db();
  const row = await d.getFirstAsync(
    `SELECT id, plan_json, created_at, updated_at
     FROM meal_plans
     WHERE user_id = ? AND is_active = 1 AND deleted_at IS NULL
     ORDER BY updated_at DESC`,
    [userId]
  );
  if (!row) return null;
  let plan = null;
  try { plan = JSON.parse(row.plan_json); } catch (_) { plan = null; }
  if (!plan) return null;
  return { id: row.id, plan, created_at: row.created_at, updated_at: row.updated_at };
}

/**
 * Persist an in-place change to the active plan (a swap or a coach edit).
 * Replaces the stored JSON and bumps updated_at; _scheduleSync then pushes
 * it through the registry. No-ops when the id is missing or already tombstoned.
 */
export async function updateMealPlan(userId, id, plan) {
  if (!plan || typeof plan !== 'object') throw new Error('updateMealPlan: plan is required');
  const d = await db();
  const now = Date.now();
  await d.runAsync(
    `UPDATE meal_plans SET plan_json = ?, updated_at = ?
     WHERE id = ? AND user_id = ? AND deleted_at IS NULL`,
    [JSON.stringify(plan), now, id, userId]
  );
  _scheduleSync();
}

/**
 * Soft-delete a meal plan; the tombstone propagates through the registry
 * sync handler (migration 086).
 */
export async function deleteMealPlan(userId, id) {
  const d = await db();
  const now = Date.now();
  await d.runAsync(
    `UPDATE meal_plans SET deleted_at = ?, is_active = 0, updated_at = ?
     WHERE id = ? AND user_id = ?`,
    [now, now, id, userId]
  );
  _scheduleSync();
}

/**
 * The user's most recent meal-plan row for sync, INCLUDING tombstones so a
 * delete on this device propagates to others. Raw row (plan_json stays a
 * string); null when the user has never had a plan.
 */
export async function getLatestMealPlanRowForSync(userId) {
  const d = await db();
  const row = await d.getFirstAsync(
    `SELECT id, plan_json, is_active, deleted_at, created_at, updated_at
     FROM meal_plans
     WHERE user_id = ?
     ORDER BY updated_at DESC
     LIMIT 1`,
    [userId]
  );
  return row || null;
}

/**
 * Apply a cloud meal-plan row locally with a last-write-wins guard: a
 * local row with the same id and an equal-or-newer updated_at is never
 * trampled. When the incoming row is the active plan, any other active
 * local plan is deactivated in the same transaction (one active plan per
 * user, same invariant saveActiveMealPlan keeps). Pull-side only: never
 * schedules a push. Returns true when the row was applied.
 */
export async function applyMealPlanRowFromCloud(userId, row) {
  if (!userId || !row?.id || typeof row.plan_json !== 'string') return false;
  const incomingUpdated = Number(row.updated_at) || 0;
  const d = await db();
  const local = await d.getFirstAsync(
    'SELECT updated_at FROM meal_plans WHERE id = ? AND user_id = ?',
    [row.id, userId]
  );
  if (local && Number(local.updated_at) >= incomingUpdated) return false;

  const isActive = row.is_active ? 1 : 0;
  const deletedAt = row.deleted_at == null ? null : Number(row.deleted_at);
  await runInTransaction(d, async () => {
    if (isActive && deletedAt == null) {
      // Bump updated_at on the deactivated sibling (food review D-m4): the old
      // `updated_at = updated_at` no-op meant the deactivation never re-pushed,
      // so a second device could keep showing two "active" plans. Stamping it
      // with the incoming change time lets the change query pick it up.
      await d.runAsync(
        `UPDATE meal_plans SET is_active = 0, updated_at = ?
         WHERE user_id = ? AND is_active = 1 AND id != ?`,
        [incomingUpdated, userId, row.id]
      );
    }
    await d.runAsync(
      `INSERT OR REPLACE INTO meal_plans
         (id, user_id, plan_json, is_active, deleted_at, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        row.id, userId, row.plan_json, isActive, deletedAt,
        Number(row.created_at) || incomingUpdated, incomingUpdated,
      ]
    );
  });
  return true;
}

/**
 * Log a recipe to the diary as a single entry (food_ref 'recipe:<id>'),
 * scaled to the servings eaten. Macros are denormalised at log time like
 * any other entry, and resolveFoodRef renders the recipe name plus a
 * per-serving profile so the row shows as one line and rescales on edit.
 * Reuses the same per-100g maths as a normal food log. Returns the new
 * entry id, or null when the recipe is missing or has no resolvable
 * ingredients (so nothing junk is written).
 *
 * T1 (world-class audit 2026-07-03): also writes a food_slot_recents row,
 * same as every other log path (FoodSearchScreen's quickLogRelog/confirmLog/
 * logPlate, DiaryScreen's onLogUsual). Without this a recipe could never
 * earn a place in the "Add again" ranked relog pool no matter how often it
 * was logged; resolveFoodRef already resolves 'recipe:<id>' into a normal
 * food-shaped row, so once it has a slot-recent row it joins that pool with
 * zero further changes. Derived memory only; never fails the log.
 */
export async function applyRecipeToDiary(userId, recipeId, { mealSlot, entryDate, servings = 1, grams = null } = {}) {
  if (!mealSlot || !entryDate) {
    throw new Error('applyRecipeToDiary: mealSlot and entryDate are required');
  }
  // D230 R12: `grams` is the second unit. The cooked amount typed in grams IS
  // the row's quantity_g; the macros then scale by the one formula below (the
  // recipe's per-100g profile times quantityG / 100), exactly as servings do.
  const byGrams = grams != null;
  const n = Number(byGrams ? grams : servings);
  if (!Number.isFinite(n) || n <= 0) return null;
  const food = await resolveFoodRef(userId, `recipe:${recipeId}`);
  if (!food || !(Number(food.serving_g) > 0)) return null;
  // Founder ruling "Add cooked weight": a recipe with no cooked weight has no
  // honest grams-to-portion figure, so it is logged by servings only.
  if (byGrams && food.servings_only === true) return null;
  const quantityG = byGrams ? Math.round(n * 10) / 10 : Math.round(food.serving_g * n * 10) / 10;
  const factor = quantityG / 100;
  const foodRef = `recipe:${recipeId}`;
  const entryId = await logFoodEntry(userId, {
    entryDate,
    mealSlot,
    foodRef,
    quantityG,
    kcal: Math.round((food.kcal_100g ?? 0) * factor),
    proteinG: Math.round((food.protein_100g ?? 0) * factor * 10) / 10,
    carbsG: Math.round((food.carbs_100g ?? 0) * factor * 10) / 10,
    fatG: Math.round((food.fat_100g ?? 0) * factor * 10) / 10,
    fibreG: food.fibre_100g != null ? Math.round((food.fibre_100g) * factor * 10) / 10 : null,
  });
  await upsertSlotRecent(userId, { mealSlot, foodRef, quantityG }).catch(() => {});
  return entryId;
}

/**
 * Distinct meal slots that have actually been EATEN on a day. Used to work out
 * how many meals are still to come today when sizing a suggestion to one
 * meal's share of the remaining macros.
 *
 * PLANNED IS NOT EATEN (Campaign 17A Job 2): `is_planned = 0`. This is the
 * meal-count reader the founder law names directly - a planned row must not
 * "teach meal-count behaviour". Without the filter, staging a meal plan into
 * the diary made the app believe those meals were already eaten, so it sized
 * the next suggestion against too few remaining meals. It also disagreed with
 * the rollup the same screen reads for `consumed`, which has always excluded
 * planned rows: the two halves of one calculation described different days.
 */
export async function getLoggedMealSlotsForDay(userId, entryDate) {
  const d = await db();
  const rows = await d.getAllAsync(
    `SELECT DISTINCT meal_slot FROM food_entries
     WHERE user_id = ? AND entry_date = ? AND deleted_at IS NULL AND is_planned = 0`,
    [userId, entryDate]
  );
  return (rows || []).map(r => r.meal_slot).filter(Boolean);
}

// ─── Sync row fetchers ───────────────────────────────────────────────────
// Each returns every row touched since `sinceMs` (EXCLUSIVE: updated_at >
// sinceMs), including soft-deleted rows so the cloud receives tombstones.
// Pure SQL reads. Used by sync._pushFoodChanges to assemble the
// food_sync_push payload.
//
// Audit B7: the foodDomain push advances its watermark to the server
// response timestamp while these compare a client-clock updated_at, so a row
// edited mid-push can in theory be skipped. The fix is to mirror the workouts
// watermark (inclusive .gte + advance to max local updated_at pushed), which
// is a careful change to this runtime-critical path and is deferred, not made
// blindly here. The comment previously claimed "inclusive", which was wrong.

export async function getAllFoodEntriesSince(userId, sinceMs = 0) {
  const d = await db();
  // Planned scaffolding (is_planned=1) is local-only and never synced; it
  // becomes a normal actual the moment the user confirms they ate it.
  return d.getAllAsync(
    `SELECT * FROM food_entries WHERE user_id = ? AND updated_at > ? AND is_planned = 0`,
    [userId, sinceMs]
  );
}

export async function getAllCustomFoodsSince(userId, sinceMs = 0) {
  const d = await db();
  return d.getAllAsync(
    `SELECT * FROM custom_foods WHERE user_id = ? AND updated_at > ?`,
    [userId, sinceMs]
  );
}

export async function getAllSavedMealsSince(userId, sinceMs = 0) {
  const d = await db();
  return d.getAllAsync(
    `SELECT * FROM saved_meals WHERE user_id = ? AND updated_at > ?`,
    [userId, sinceMs]
  );
}

export async function getAllRecipesSince(userId, sinceMs = 0) {
  const d = await db();
  return d.getAllAsync(
    `SELECT * FROM recipes WHERE user_id = ? AND updated_at > ?`,
    [userId, sinceMs]
  );
}

/**
 * Review finding D4 (food audit follow-up 2026-10-16): a "Not suggested"
 * (kind 'dislike') saved before migrate_196 sits in the cloud as 'fav', because
 * the old food_sync_push never stored `kind`. The push is watermarked on
 * last_used_at and the cloud keeps a row only when the pushed last_used_at is
 * strictly newer, so the unchanged row is never sent again and a new phone
 * gets it back as a favourite. This re-stamps each live dislike's
 * last_used_at to now (plus its rank, oldest first, so the "Not suggested"
 * list keeps its order), which puts it above the push watermark and the
 * cloud's comparison; the next push then stores `kind`. Run once per user per
 * device by the push (foodDomain FOOD_DISLIKE_REPUSH_KEY). Returns the count.
 */
export async function restampDislikesForRepush(userId, nowMs = Date.now()) {
  if (!userId) return 0;
  const d = await db();
  const rows = await d.getAllAsync(
    `SELECT food_ref FROM food_favourites
     WHERE user_id = ? AND kind = 'dislike' AND deleted_at IS NULL
     ORDER BY last_used_at ASC, food_ref ASC`,
    [userId]
  );
  if (!rows || rows.length === 0) return 0;
  await _inTx(d, async () => {
    for (let i = 0; i < rows.length; i += 1) {
      await d.runAsync(
        `UPDATE food_favourites SET last_used_at = ? WHERE user_id = ? AND food_ref = ?`,
        [nowMs + i, userId, rows[i].food_ref]
      );
    }
  });
  return rows.length;
}

export async function getAllFavouritesSince(userId, sinceMs = 0) {
  const d = await db();
  return d.getAllAsync(
    `SELECT * FROM food_favourites WHERE user_id = ? AND last_used_at > ?`,
    [userId, sinceMs]
  );
}

export async function getAllWaterSince(userId, sinceMs = 0) {
  const d = await db();
  return d.getAllAsync(
    `SELECT * FROM daily_water WHERE user_id = ? AND updated_at > ?`,
    [userId, sinceMs]
  );
}

// ─── Cloud-row appliers (used by sync._pullFoodChanges) ──────────────────
// Each takes a row in the cloud schema (ISO timestamps, snake_case) and
// upserts into local SQLite (ms timestamps). Returns the affected
// entry_date if relevant so the caller can recompute the rollup.

function _isoToMs(iso) {
  if (!iso) return null;
  const t = Date.parse(iso);
  return Number.isFinite(t) ? t : null;
}

function _cloudTimes(row, fallbackNow = Date.now()) {
  if (!isPersistedEpochMs(fallbackNow)) return null;
  const loggedAt = parseCloudEpochMs(row.logged_at, { fallback: fallbackNow });
  const createdAt = parseCloudEpochMs(row.created_at, { fallback: loggedAt });
  const updatedAt = parseCloudEpochMs(row.updated_at, { fallback: createdAt });
  const deletedAt = parseCloudEpochMs(row.deleted_at, { nullable: true });
  if ([loggedAt, createdAt, updatedAt, deletedAt].some((value) => value === undefined)) return null;
  return { loggedAt, createdAt, updatedAt, deletedAt };
}

// F1: last-write-wins gate for the core food appliers. Every other handler
// (cardio_log, daily_steps, recipe_ingredients, body_composition, and the
// daily_water / food_favourites food tables) already skips a cloud row when
// the local copy is the same age or newer. The four core food tables applied
// unconditionally with INSERT OR REPLACE, so a pull carrying an older server
// version could clobber a newer local edit that had not pushed yet (offline,
// failed push, or a cross-cycle interleave). This reads the local updated_at
// so the apply can skip when local >= cloud. Ties keep the local row, matching
// the >= convention used by the inline gates elsewhere. `table` is a fixed
// literal at every call site, never user input.
async function _localUpdatedMs(d, table, id, userId) {
  const r = await d.getFirstAsync(
    `SELECT updated_at FROM ${table} WHERE id = ? AND user_id = ?`,
    [id, userId],
  );
  return r?.updated_at != null ? Number(r.updated_at) : null;
}

// `affectedDays` (optional Set): receives every day whose rollup this apply
// changes, the day the row lands on AND the day it left when this device held
// it on another one (a cross-device move), so the caller rebuilds both. The
// return value stays the landing day, for the callers that read only that.
//
// `pushedUpTo` (the push watermark, foodDomain): a row DELETED on this device
// after it has a delete the cloud has not been told about yet, and that delete
// stands. The cloud stamps updated_at with the moment a push ARRIVES, so a copy
// undone while its own push was in flight (or on a phone whose clock is behind)
// came back newer than its delete: the delete was overwritten, and the undone
// food returned (walk of 26 Dec 2026). The delete goes up on the next push.
export async function applyFoodEntryFromCloud(userId, row, affectedDays = null, { pushedUpTo = null } = {}) {
  const quick = typeof row?.food_ref === 'string' && row.food_ref.startsWith('quick:');
  const times = _cloudTimes(row ?? {});
  if (!isBoundedString(userId, 300) || !isBoundedString(row?.id, 300)
    || !isBoundedString(row?.meal_slot, 80) || !isBoundedString(row?.food_ref, 500)) {
    _pullRejected('food_entries', 'identity');
    return null;
  }
  // An out-of-range legacy row (grams outside 1 to 5000, a figure out of
  // bounds) is still skipped, but logged (audit item 5).
  if (!validDiaryNumbers(row, { allowQuickZero: quick })) {
    _pullRejected('food_entries', 'figures');
    return null;
  }
  if (!times || (row.eaten_at != null && parseCloudEpochMs(row.eaten_at, { nullable: true }) === undefined)) {
    _pullRejected('food_entries', 'time');
    return null;
  }
  const { loggedAt, createdAt, updatedAt, deletedAt } = times;
  const d = await db();
  // F1: keep a newer/equal local edit rather than overwriting it with an
  // older cloud row. Returns null so the caller does not recompute the rollup.
  const localMs = await _localUpdatedMs(d, 'food_entries', row.id, userId);
  if (localMs != null && localMs >= updatedAt) return null;
  // TZ-1: the cloud entry_date is the day the writing device chose, and it is
  // kept. It is corrected to the local day of logged_at ONLY when it carries
  // the pre-phase-1 UTC-key signature (isPreTz1UtcKeyedRow), so a fresh-device
  // pull lands those old rows on the local day whether or not the one-time
  // re-key has run (no race), and a missing or unreadable cloud day falls
  // back to that local day. Until 2026-10-16 the local day of logged_at was
  // used for EVERY row; since the cloud's logged_at is the moment of the first
  // push (food_sync_push never sends it), a meal logged today for yesterday,
  // a copied day or an imported history moved to the day it was pushed as
  // soon as its own push came back in the pull (dayKeyRepair.realdb.test.js).
  // Returns the key so the caller rebuilds the right day's rollup.
  const cloudDay = isLocalDayKey(row.entry_date) ? row.entry_date : null;
  const entryDate = cloudDay != null && !isPreTz1UtcKeyedRow({ entryDate: cloudDay, loggedAt, createdAt })
    ? cloudDay
    : localDayKey(loggedAt);
  // Ultimate-Audit item 15 (D22 15b): eaten_at is NOT defaulted to loggedAt
  // here (unlike loggedAt's own `?? Date.now()` fallback above) -- NULL is a
  // real state (a bulk-confirmed row with no honest eaten time) and must
  // round-trip as NULL, never invented from the write timestamp.
  const eatenAt = _isoToMs(row.eaten_at);
  // The row as this device holds it now (null when it is new here): its note
  // may have to stand, and its day is the one the move leaves.
  const local = await d.getFirstAsync(
    'SELECT note, entry_date, sort_index, logged_at, deleted_at FROM food_entries WHERE id = ? AND user_id = ?',
    [row.id, userId],
  );
  // The watermark is kept 1 ms under the newest row pushed (foodDomain D-M1).
  if (local?.deleted_at != null && deletedAt == null && Number.isFinite(pushedUpTo) && localMs > pushedUpTo + 1) return null;
  // D230 R20: the cloud note is read ONLY while this build pushes notes
  // (FOOD_ENTRY_NOTE_PUSH). Once migrate_194 is applied, food_sync_pull's
  // to_jsonb(t) carries `note` on every row, NULL for every row this build
  // pushed (it never sends the key), so reading it with the flag off erased
  // each local note on the device's own push-then-pull. With the flag off the
  // local note always stands. With it on, a key the cloud does not carry
  // leaves this device's note as it is; a present value is cleaned, and one
  // that is not a clean note (not a string, over 120 characters) is dropped
  // to NULL rather than stored.
  let note;
  if (FOOD_ENTRY_NOTE_PUSH && Object.prototype.hasOwnProperty.call(row, 'note')) {
    const cleaned = cleanFoodNote(row.note);
    note = cleaned === false || cleaned === undefined ? null : cleaned;
  } else {
    note = local?.note ?? null;
  }
  // The food's place in its day. A cloud without the column (before migrate_219), or a row an older build wrote, says
  // nothing about it, so the place this phone holds stands; logged_at below becomes the cloud's moment of first push,
  // which would lose the order of foods pushed together.
  const cloudPlace = row.sort_index == null ? NaN : Number(row.sort_index);
  const sortIndex = Number.isSafeInteger(cloudPlace) ? cloudPlace : (local?.sort_index ?? local?.logged_at ?? null);
  await d.runAsync(
    `INSERT OR REPLACE INTO food_entries (
      id, user_id, entry_date, meal_slot, food_ref, quantity_g,
      kcal, protein_g, carbs_g, fat_g, fibre_g, weight_state, eaten_at, note, logged_at,
      deleted_at, created_at, updated_at, sort_index
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      row.id, userId, entryDate, row.meal_slot, row.food_ref,
      row.quantity_g, row.kcal, row.protein_g, row.carbs_g, row.fat_g,
      row.fibre_g ?? null, _normaliseWeightState(row.weight_state), eatenAt, note, loggedAt,
      deletedAt, createdAt, updatedAt, sortIndex,
    ]
  );
  if (affectedDays && typeof affectedDays.add === 'function') {
    affectedDays.add(entryDate);
    if (local?.entry_date && local.entry_date !== entryDate) affectedDays.add(local.entry_date);
  }
  return entryDate;
}

export async function applyCustomFoodFromCloud(userId, row) {
  const times = _cloudTimes({ ...row, logged_at: row?.created_at });
  const microValues = row ? microValuesFromRow(row) : [];
  const optionalText = [row?.brand, row?.serving_label, row?.photo_url, row?.notes, row?.barcode_ean];
  if (!isBoundedString(userId, 300) || !isBoundedString(row?.id, 300)
    || !isBoundedString(row?.name, 500) || !isStrictNumberInRange(row?.serving_g, 0.1, 5000)
    || ![row?.kcal_100g, row?.protein_100g, row?.carbs_100g, row?.fat_100g]
      .every((value) => validFoodMetric(value))
    || ![row?.fibre_100g, row?.sodium_100g, row?.sugar_100g, ...microValues]
      .every((value) => validFoodMetric(value, { nullable: true }))
    || optionalText.some((value) => value != null && !isBoundedString(value, 5000))
    || !times) {
    _pullRejected('custom_foods', 'values');
    return false;
  }
  const { createdAt, updatedAt, deletedAt } = times;
  // D230 R20: portions_json is read ONLY while this build pushes it
  // (CUSTOM_FOOD_PORTIONS_PUSH). Once migrate_195 is applied, food_sync_pull's
  // to_jsonb(t) carries the key on every row, NULL for every food this build
  // pushed (it never sends the key), so reading it with the flag off erased
  // the local portions on the device's own push-then-pull. With the flag off
  // the local portions always stand. With it on, a row that does not carry
  // the key (an older shape) leaves this device's portions as they are; a
  // present value is re-validated (parsePortions drops a bad item) before it
  // is stored.
  const hasPortionsKey = CUSTOM_FOOD_PORTIONS_PUSH
    && Object.prototype.hasOwnProperty.call(row, 'portions_json');
  const d = await db();
  // F1: keep a newer/equal local edit rather than overwriting it.
  const localMs = await _localUpdatedMs(d, 'custom_foods', row.id, userId);
  if (localMs != null && localMs >= updatedAt) return;
  // ON CONFLICT DO UPDATE, deliberately NOT INSERT OR REPLACE (E3 review):
  // REPLACE deletes the old row WITHOUT firing the custom_foods_fts delete
  // trigger (SQLite only fires it under recursive_triggers, which is off) and
  // re-inserts under a NEW rowid, so every cross-device edit — and even this
  // device's own push-then-pull cycle, since the server restamps updated_at —
  // left the old name's tokens orphaned in the search index. A true upsert
  // keeps the rowid and fires the UPDATE trigger, so the index stays exact.
  await d.runAsync(
    `INSERT INTO custom_foods (
      id, user_id, name, brand, serving_g, serving_label,
      kcal_100g, protein_100g, carbs_100g, fat_100g,
      fibre_100g, sodium_100g, sugar_100g, ${microSqlColumns}, photo_url, notes,
      barcode_ean, portions_json, deleted_at, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ${microSqlPlaceholders}, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      user_id = excluded.user_id,
      name = excluded.name,
      brand = excluded.brand,
      serving_g = excluded.serving_g,
      serving_label = excluded.serving_label,
      kcal_100g = excluded.kcal_100g,
      protein_100g = excluded.protein_100g,
      carbs_100g = excluded.carbs_100g,
      fat_100g = excluded.fat_100g,
      fibre_100g = excluded.fibre_100g,
      sodium_100g = excluded.sodium_100g,
      sugar_100g = excluded.sugar_100g,
      ${microSqlUpsertExcluded},
      photo_url = excluded.photo_url,
      notes = excluded.notes,
      barcode_ean = excluded.barcode_ean,
      portions_json = CASE WHEN ? = 1 THEN excluded.portions_json ELSE custom_foods.portions_json END,
      deleted_at = excluded.deleted_at,
      created_at = excluded.created_at,
      updated_at = excluded.updated_at`,
    [
      row.id, userId, row.name, row.brand ?? null,
      row.serving_g, row.serving_label ?? null,
      row.kcal_100g, row.protein_100g, row.carbs_100g, row.fat_100g,
      row.fibre_100g ?? null, row.sodium_100g ?? null, row.sugar_100g ?? null,
      ...microValues,
      row.photo_url ?? null, row.notes ?? null,
      row.barcode_ean ?? null,
      hasPortionsKey ? serialisePortions(row.portions_json) : null,
      deletedAt, createdAt, updatedAt,
      hasPortionsKey ? 1 : 0,
    ]
  );
  return true;
}

export async function applySavedMealFromCloud(userId, row) {
  const times = _cloudTimes({ ...row, logged_at: row?.created_at });
  if (!isBoundedString(userId, 300) || !isBoundedString(row?.id, 300)
    || !isBoundedString(row?.name, 500) || !times) {
    _pullRejected('saved_meals', 'values');
    return false;
  }
  const { createdAt, updatedAt, deletedAt } = times;
  const itemsJson = typeof row.items_json === 'string'
    ? row.items_json
    : JSON.stringify(row.items_json ?? []);
  if (!isBoundedString(itemsJson, 2_000_000)) {
    _pullRejected('saved_meals', 'items');
    return false;
  }
  const d = await db();
  // F1: keep a newer/equal local edit rather than overwriting it.
  const localMs = await _localUpdatedMs(d, 'saved_meals', row.id, userId);
  if (localMs != null && localMs >= updatedAt) return;
  await d.runAsync(
    `INSERT OR REPLACE INTO saved_meals (
      id, user_id, name, items_json, deleted_at, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [row.id, userId, row.name, itemsJson, deletedAt, createdAt, updatedAt]
  );
  return true;
}

export async function applyRecipeFromCloud(userId, row) {
  const servings = row?.servings ?? row?.total_servings ?? 1;
  const times = _cloudTimes({ ...row, logged_at: row?.created_at });
  if (!isBoundedString(userId, 300) || !isBoundedString(row?.id, 300)
    || !isBoundedString(row?.name, 500)
    || !isStrictNumberInRange(servings, 0.01, 1000)
    || (row?.notes != null && !isBoundedString(row.notes, MAX_RECIPE_NOTES)) || !times) {
    _pullRejected('recipes', 'values');
    return false;
  }
  const { createdAt, updatedAt, deletedAt } = times;
  const d = await db();
  // F1: keep a newer/equal local edit rather than overwriting it.
  const localMs = await _localUpdatedMs(d, 'recipes', row.id, userId);
  if (localMs != null && localMs >= updatedAt) return;
  // cooked_weight_g is read ONLY while this build pushes it
  // (RECIPE_COOKED_WEIGHT_PUSH, on since migrate_196 was applied 2026-10-16) and
  // the cloud row carries the key; otherwise the local value stands (the
  // custom_foods portions_json pattern). ON CONFLICT DO UPDATE rather than
  // INSERT OR REPLACE, so a column this applier does not write is kept.
  const hasCookedKey = RECIPE_COOKED_WEIGHT_PUSH
    && Object.prototype.hasOwnProperty.call(row, 'cooked_weight_g');
  await d.runAsync(
    `INSERT INTO recipes (
      id, user_id, name, total_servings, notes, cooked_weight_g,
      deleted_at, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      user_id = excluded.user_id,
      name = excluded.name,
      total_servings = excluded.total_servings,
      notes = excluded.notes,
      cooked_weight_g = CASE WHEN ? = 1 THEN excluded.cooked_weight_g ELSE recipes.cooked_weight_g END,
      deleted_at = excluded.deleted_at,
      created_at = excluded.created_at,
      updated_at = excluded.updated_at`,
    [
      // Cloud sends `servings` (migrate_021/023); tolerate the legacy
      // `total_servings` key, default 1 so a recipe never lands with NULL servings.
      row.id, userId, row.name, servings, row.notes ?? null,
      hasCookedKey ? normaliseCookedWeight(row.cooked_weight_g) : null,
      deletedAt, createdAt, updatedAt,
      hasCookedKey ? 1 : 0,
    ]
  );
  return true;
}

export async function applyFavouriteFromCloud(userId, row) {
  const lastUsedAt = parseCloudEpochMs(row?.last_used_at, { fallback: Date.now() });
  // D1-#8: carry the tombstone so a remote delete reaches this device. Under the
  // same last_used_at LWW gate below, a newer cloud row with deleted_at set
  // tombstones the local row (and a newer cloud un-delete revives it).
  const deletedAt = parseCloudEpochMs(row?.deleted_at, { nullable: true });
  if (!isBoundedString(userId, 300) || !isBoundedString(row?.food_ref, 500)
    || lastUsedAt === undefined || deletedAt === undefined) {
    _pullRejected('food_favourites', 'values');
    return false;
  }
  const d = await db();
  // Cloud rows that pre-date mig 048 don't have `kind`; default to
  // 'fav' so they keep behaving exactly as before. Reject anything
  // outside the validated set so a malformed row can't poison local
  // state.
  const kind = row.kind === 'dislike' ? 'dislike' : 'fav';
  // LWW on BOTH columns (food review D-M2): the previous applier took MAX on
  // last_used_at but overwrote `kind` unconditionally, so a stale cloud row
  // could re-assert an old like/dislike over a newer local change. Gate the
  // whole update on the cloud row being STRICTLY newer (food data-layer audit
  // 2026-10-16, item 3): a tie is this device's own push coming back, and
  // until migrate_196 the cloud never stored `kind` (every row read 'fav'),
  // so with `>=` a "Not suggested" turned back into a favourite on the next
  // pull. Ties keep the local row, the convention of the other food appliers.
  await d.runAsync(
    `INSERT INTO food_favourites (user_id, food_ref, last_used_at, kind, deleted_at)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(user_id, food_ref) DO UPDATE SET
       last_used_at = excluded.last_used_at,
       kind = excluded.kind,
       deleted_at = excluded.deleted_at
     WHERE excluded.last_used_at > food_favourites.last_used_at`,
    [userId, row.food_ref, lastUsedAt, kind, deletedAt]
  );
}

export async function applyWaterFromCloud(userId, row) {
  const updatedAt = parseCloudEpochMs(row?.updated_at, { fallback: Date.now() });
  // D1-#8: carry the tombstone so a remote delete reaches this device, gated by
  // the same updated_at LWW comparison.
  const deletedAt = parseCloudEpochMs(row?.deleted_at, { nullable: true });
  if (!isBoundedString(userId, 300) || !isLocalDayKey(row?.entry_date)
    || !isStrictNumberInRange(row?.ml, 0, 20000, { integer: true })
    || updatedAt === undefined || deletedAt === undefined) {
    _pullRejected('daily_water', 'values');
    return false;
  }
  const d = await db();
  await d.runAsync(
    `INSERT INTO daily_water (user_id, entry_date, ml, updated_at, deleted_at)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(user_id, entry_date) DO UPDATE SET
       ml = excluded.ml,
       updated_at = excluded.updated_at,
       deleted_at = excluded.deleted_at
     WHERE excluded.updated_at >= daily_water.updated_at`,
    [userId, row.entry_date, row.ml, updatedAt, deletedAt]
  );
  return true;
}

// ─── helpers ─────────────────────────────────────────────────────────────

function _scheduleSync() {
  try {
    // eslint-disable-next-line global-require
    require('../sync').scheduleSync();
  } catch (_) { /* sync module unavailable, tolerate */ }
}
