// Tracker sync: local SQLite persistence (tracker_samples, tracker_links,
// tracker_state). Device-local only; never pushed to the cloud.
//
// A link with kcal NULL is RETIRED: sync itself removed its diary row (the
// meal left the tracker). It holds no figures, and lets the same meal come back
// if it reappears, which a row the person deleted never does.

import { db, runInTransaction } from '../../database';
import { localDayKey } from '../../dayKey';

export async function getState(userId) {
  const d = await db();
  return (await d.getFirstAsync('SELECT * FROM tracker_state WHERE user_id = ?', [userId])) ?? null;
}

export async function startState(userId, now) {
  const d = await db();
  await d.runAsync(
    `INSERT OR REPLACE INTO tracker_state
       (user_id, connected, tracker, cursor, connected_at, connected_day, last_sync_at, last_change_at,
        last_error)
     VALUES (?, 1, NULL, NULL, ?, ?, NULL, NULL, NULL)`,
    [userId, now, localDayKey(now)],
  );
}

const STATE_COLUMNS = ['connected', 'tracker', 'cursor', 'last_sync_at', 'last_change_at', 'last_error'];

// UPDATE only: a state row wiped at sign-out is never recreated by a late write.
export async function saveState(userId, patch) {
  const columns = STATE_COLUMNS.filter((c) => Object.prototype.hasOwnProperty.call(patch, c));
  if (columns.length === 0) return;
  const d = await db();
  await d.runAsync(
    `UPDATE tracker_state SET ${columns.map((c) => `${c} = ?`).join(', ')} WHERE user_id = ?`,
    [...columns.map((c) => patch[c]), userId],
  );
}

/** What keepStoredDays needs: which day each stored sample was given. */
export async function getSampleStamps(userId) {
  const d = await db();
  return d.getAllAsync(
    'SELECT id, tracker, start_ms, entry_date FROM tracker_samples WHERE user_id = ?', [userId],
  );
}

/**
 * Apply one read to the sample store in one transaction. `rows` are already
 * filtered to the two trackers. `reset` means the read is a full snapshot, so
 * the stored samples from `resetFromMs` on are replaced (older ones are beyond
 * what the snapshot can speak for and stay). Returns the (tracker, entry_date) pairs any
 * change touched: on reset the union of the old and new days, and days a
 * sample left.
 */
export async function applySamples(userId, { reset, resetFromMs = 0, deletedIds, rows, now }) {
  const d = await db();
  const touched = [];
  await runInTransaction(d, async () => {
    if (reset) {
      touched.push(...await d.getAllAsync(
        'SELECT DISTINCT tracker, entry_date FROM tracker_samples WHERE user_id = ? AND start_ms >= ?',
        [userId, resetFromMs],
      ));
      await d.runAsync(
        'DELETE FROM tracker_samples WHERE user_id = ? AND start_ms >= ?', [userId, resetFromMs],
      );
    }
    const before = async (id) => {
      const old = await d.getFirstAsync(
        'SELECT tracker, entry_date FROM tracker_samples WHERE user_id = ? AND id = ?', [userId, id],
      );
      if (old) touched.push(old);
    };
    for (const id of deletedIds) {
      // eslint-disable-next-line no-await-in-loop
      await before(id);
      // eslint-disable-next-line no-await-in-loop
      await d.runAsync('DELETE FROM tracker_samples WHERE user_id = ? AND id = ?', [userId, id]);
    }
    for (const r of rows) {
      // eslint-disable-next-line no-await-in-loop
      await before(r.id);
      // eslint-disable-next-line no-await-in-loop
      await d.runAsync(
        `INSERT OR REPLACE INTO tracker_samples
           (id, user_id, tracker, source_id, entry_date, start_ms, kcal, protein_g, carbs_g, fat_g,
            meal_type, name, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [r.id, userId, r.tracker, r.sourceId, r.entryDate, r.startMs, r.kcal, r.proteinG, r.carbsG,
          r.fatG, r.mealType, r.name, now],
      );
      touched.push({ tracker: r.tracker, entry_date: r.entryDate });
    }
  });
  return touched;
}

export async function getSamplesForDay(userId, tracker, entryDate) {
  const d = await db();
  return d.getAllAsync(
    'SELECT * FROM tracker_samples WHERE user_id = ? AND tracker = ? AND entry_date = ?',
    [userId, tracker, entryDate],
  );
}

export async function getSampleDays(userId, tracker) {
  const d = await db();
  const rows = await d.getAllAsync(
    'SELECT DISTINCT entry_date FROM tracker_samples WHERE user_id = ? AND tracker = ?',
    [userId, tracker],
  );
  return rows.map((r) => r.entry_date);
}

export async function getSampleTrackers(userId) {
  const d = await db();
  const rows = await d.getAllAsync(
    'SELECT DISTINCT tracker FROM tracker_samples WHERE user_id = ? ORDER BY tracker', [userId],
  );
  return rows.map((r) => r.tracker);
}

export async function deleteSamples(userId) {
  const d = await db();
  await d.runAsync('DELETE FROM tracker_samples WHERE user_id = ?', [userId]);
}

/** Every link for a day, both trackers, retired ones included. */
export async function getLinksForDay(userId, entryDate) {
  const d = await db();
  return d.getAllAsync(
    'SELECT * FROM tracker_links WHERE user_id = ? AND entry_date = ?', [userId, entryDate],
  );
}

export async function getLiveLinkDays(userId) {
  const d = await db();
  const rows = await d.getAllAsync(
    'SELECT DISTINCT entry_date FROM tracker_links WHERE user_id = ? AND kcal IS NOT NULL', [userId],
  );
  return rows.map((r) => r.entry_date);
}

export async function putLink(userId, link) {
  const d = await db();
  await d.runAsync(
    `INSERT OR REPLACE INTO tracker_links
       (user_id, group_key, tracker, entry_date, entry_id, kcal, protein_g, carbs_g, fat_g,
        macros_known, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [userId, link.group_key, link.tracker, link.entry_date, link.entry_id, link.kcal, link.protein_g,
      link.carbs_g, link.fat_g, link.macros_known, Date.now()],
  );
}

export async function retireLink(userId, link) {
  await putLink(userId, {
    ...link, kcal: null, protein_g: null, carbs_g: null, fat_g: null, macros_known: null,
  });
}

export async function deleteLink(userId, groupKey) {
  const d = await db();
  await d.runAsync('DELETE FROM tracker_links WHERE user_id = ? AND group_key = ?', [userId, groupKey]);
}

/** Live synced diary rows on a day that no link accounts for. */
export async function getUnlinkedSyncRows(userId, entryDate) {
  const d = await db();
  return d.getAllAsync(
    `SELECT id FROM food_entries
     WHERE user_id = ? AND entry_date = ? AND deleted_at IS NULL AND food_ref LIKE 'quick:sync:%'
       AND id NOT IN (SELECT entry_id FROM tracker_links WHERE user_id = ?)`,
    [userId, entryDate, userId],
  );
}

/** Every live synced diary row, on any day. */
export async function getLiveSyncRows(userId) {
  const d = await db();
  return d.getAllAsync(
    `SELECT * FROM food_entries
     WHERE user_id = ? AND deleted_at IS NULL AND food_ref LIKE 'quick:sync:%'`,
    [userId],
  );
}

/**
 * Drop one tracker's links (every tracker's without one), keeping those that
 * remember a removed meal.
 */
export async function deleteLinksExceptRemoved(userId, tracker = null) {
  const d = await db();
  await d.runAsync(
    `DELETE FROM tracker_links WHERE user_id = ? AND (? IS NULL OR tracker = ?)
       AND NOT (kcal IS NOT NULL AND entry_id IN
         (SELECT id FROM food_entries WHERE user_id = ? AND deleted_at IS NOT NULL))`,
    [userId, tracker, tracker, userId],
  );
}

export async function countDaysReceived(userId) {
  const d = await db();
  const row = await d.getFirstAsync(
    'SELECT COUNT(DISTINCT entry_date) AS n FROM tracker_links WHERE user_id = ? AND kcal IS NOT NULL',
    [userId],
  );
  return Number(row?.n) || 0;
}

/** Days from `sinceDay` with a synced meal that arrived with calories only. */
export async function countMacrosMissingDays(userId, sinceDay) {
  const d = await db();
  const row = await d.getFirstAsync(
    `SELECT COUNT(DISTINCT entry_date) AS n FROM tracker_links
     WHERE user_id = ? AND kcal IS NOT NULL AND macros_known = 0 AND entry_date >= ?`,
    [userId, sinceDay],
  );
  return Number(row?.n) || 0;
}

/** A diary row by id, deleted or not (read only). */
export async function getDiaryRow(userId, id) {
  const d = await db();
  return (await d.getFirstAsync(
    'SELECT * FROM food_entries WHERE id = ? AND user_id = ?', [id, userId],
  )) ?? null;
}

/**
 * Does the day already hold the person's own record of it? A `quick:import`
 * row always counts. So does any food logged here on a day BEFORE the tracker
 * was connected: that day is already on record, and adding the tracker's copy
 * would count it twice. From the connection day on, food logged here and food
 * from the tracker are different meals and both count.
 */
export async function hasOwnRecord(userId, entryDate, { beforeConnection = false } = {}) {
  const d = await db();
  const row = await d.getFirstAsync(
    `SELECT 1 AS found FROM food_entries
     WHERE user_id = ? AND entry_date = ? AND deleted_at IS NULL
       AND (food_ref = 'quick:import'
         OR (? = 1 AND COALESCE(is_planned, 0) = 0 AND food_ref NOT LIKE 'quick:sync:%'))
     LIMIT 1`,
    [userId, entryDate, beforeConnection ? 1 : 0],
  );
  return !!row;
}

/** Map(entryId -> { tracker, macrosKnown }) for a day's linked synced rows. */
export async function getSyncRowFacts(userId, entryDate) {
  const d = await db();
  const rows = await d.getAllAsync(
    `SELECT l.entry_id, l.tracker, l.macros_known
     FROM tracker_links l
     JOIN food_entries f ON f.id = l.entry_id AND f.user_id = l.user_id
     WHERE f.user_id = ? AND f.entry_date = ? AND f.food_ref LIKE 'quick:sync:%'
       AND l.kcal IS NOT NULL`,
    [userId, entryDate],
  );
  return new Map((rows ?? []).map((r) => [
    r.entry_id, { tracker: r.tracker, macrosKnown: r.macros_known === 1 },
  ]));
}
