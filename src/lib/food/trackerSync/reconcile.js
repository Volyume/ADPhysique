// Tracker sync: read the health store's changes and make the diary match.
//
// One phone syncs (shared.js); every other phone only shows the rows the cloud
// brings. A `quick:sync:` row is sync's while sync follows that row's tracker,
// and its id is fixed by the person and the meal. No other row
// is ever changed or deleted. Stopping with "keep it", or switching tracker,
// makes the rows the person's own (releaseRows) and protects their days, so
// sync never adds to them. Writes go through food/db.js, so rollups, the diary
// signal, meal reminders and the cloud push behave as for a quick add. Nothing
// here logs a food name or a figure.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import {
  logFoodEntries, updateFoodEntry, updateFoodEntries, deleteFoodEntry, deleteFoodEntries,
  restoreFoodEntry, isLoggableFoodEntry,
} from '../db';
import { mealPlace, slotFor } from '../importHistory';
import { localDayKey, parseLocalDay } from '../../dayKey';
import { isLocalDayKey } from '../../numericBoundary';
import { logWarn, logError, logInfo } from '../../errorLog';
import { healthConsentCacheKey } from '../../consent/healthConsentRead';
import { isSignOutWiping } from '../../sync/signOutGuard';
import * as native from './native';
import * as store from './store';
import * as shared from './shared';
import { trackerOf, syncRefFor, isSyncRef, displayNameFor } from './sources';
import { dayOf, groupSamples, entryIdFor } from './grouping';

const HISTORY_DAYS = 30;
// A full snapshot on Android can only speak for what Health Connect still
// lets the app read: 30 days before the grant, less a day of margin.
const ANDROID_SNAPSHOT_DAYS = 29;

function daysBefore(ms, days) {
  const d = new Date(ms);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - days);
  return d.getTime();
}

// The latest day that may have diary rows at `now`: tomorrow.
function lastDayKeyAt(now) {
  const d = parseLocalDay(localDayKey(now));
  d.setDate(d.getDate() + 1);
  return localDayKey(d.getTime());
}

// Article 9: nothing is read without affirmative health consent. A process
// that never mounted the app (the background task) has no answer in the store,
// so the person's cached grant decides there; anything else stays closed.
export async function hasHealthConsent(userId) {
  let consent = null;
  try {
    // eslint-disable-next-line global-require
    consent = require('../../../store/useAppStore').default.getState()?.healthConsent ?? null;
  } catch (_) { consent = null; }
  if (consent === true) return true;
  if (consent === false) return false;
  try {
    return (await AsyncStorage.getItem(healthConsentCacheKey(userId))) === 'true';
  } catch (_) {
    return false;
  }
}

// foodDomain's FOOD_LAST_PULLED_KEY: written only after a fully applied pull,
// with the server's time, so it changes on every pull that succeeds.
export const foodPulledKey = (userId) => `@volyume_food_last_pulled_${userId}`;

// The history floor is fixed at connection (30 days before it), not moving
// with today, so an edit of an older synced meal is never read as a removal.
function historyFloorMs(connectedAt) {
  return daysBefore(Number(connectedAt) || Date.now(), HISTORY_DAYS);
}

const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const str = (v) => (typeof v === 'string' && v.trim() ? v : null);

// ─── step: the native samples worth storing ──────────────────────────────

// Meals logged ahead are stored too (they are only offered once) and held back
// from the diary until their day is near. A sample that no longer qualifies (an
// edit moved it before the floor, say) is returned in `skipped`, so its stored
// copy goes.
function toSampleRows(upserts, floorMs) {
  const rows = [];
  const skipped = [];
  for (const s of upserts ?? []) {
    if (!str(s?.id)) continue;
    const tracker = trackerOf(s.sourceId, s.sourceName);
    const startMs = num(s.startMs) == null ? null : Math.round(s.startMs);
    const entryDate = startMs == null ? null : dayOf({ ...s, startMs }, localDayKey);
    if (!tracker || startMs == null || startMs < floorMs || !isLocalDayKey(entryDate)) {
      skipped.push(s.id);
      continue;
    }
    rows.push({
      id: s.id,
      tracker,
      sourceId: str(s.sourceId),
      entryDate,
      startMs,
      kcal: num(s.kcal),
      proteinG: num(s.proteinG),
      carbsG: num(s.carbsG),
      fatG: num(s.fatG),
      mealType: str(s.mealType),
      name: str(s.name),
      hasOffset: num(s.offsetMin) != null,
    });
  }
  return { rows, skipped };
}

// A sample with no time zone of its own was dated by the phone's zone when it
// was first read. Keep that day, so travel never moves a meal.
async function keepStoredDays(userId, rows) {
  const undated = rows.filter((r) => !r.hasOffset);
  if (undated.length === 0) return;
  const byId = new Map();
  const byStart = new Map();
  for (const s of await store.getSampleStamps(userId)) {
    byId.set(s.id, s.entry_date);
    byStart.set(`${s.tracker}|${s.start_ms}`, s.entry_date);
  }
  for (const r of undated) {
    const day = byId.get(r.id) ?? byStart.get(`${r.tracker}|${r.startMs}`);
    if (day) r.entryDate = day;
  }
}

// ─── step: one group to the diary row it should be ───────────────────────

const round1 = (v) => Math.round((v ?? 0) * 10) / 10;

function figuresOf(group) {
  return {
    kcal: Math.round(group.kcal),
    proteinG: round1(group.proteinG),
    carbsG: round1(group.carbsG),
    fatG: round1(group.fatG),
  };
}

// Local midnight, or one time shared by every meal of the day, is a
// placeholder and not the moment the person ate.
function eatenAtOf(group, groups) {
  const d = new Date(group.startMs);
  const midnight = d.getHours() === 0 && d.getMinutes() === 0
    && d.getSeconds() === 0 && d.getMilliseconds() === 0;
  const shared = groups.length > 1 && groups.every((g) => g.startMs === group.startMs);
  return midnight || shared ? null : group.startMs;
}

function diaryEntryFor({ group, groups, tracker, entryDate, mealsPerDay }) {
  return {
    entryDate,
    mealSlot: slotFor(mealPlace(group.mealType ?? '').idx, mealsPerDay),
    foodRef: syncRefFor(tracker),
    quantityG: 0,
    ...figuresOf(group),
    fibreG: null,
    isPlanned: false,
    eatenAt: eatenAtOf(group, groups),
    note: displayNameFor(group),
  };
}

function linkFor(group, { tracker, entryDate, entryId }) {
  const f = figuresOf(group);
  return {
    group_key: group.key,
    tracker,
    entry_date: entryDate,
    entry_id: entryId,
    kcal: f.kcal,
    protein_g: f.proteinG,
    carbs_g: f.carbsG,
    fat_g: f.fatG,
    macros_known: group.macrosKnown ? 1 : 0,
  };
}

const sameFigures = (a, b) => a.kcal === b.kcal && a.protein_g === b.protein_g
  && a.carbs_g === b.carbs_g && a.fat_g === b.fat_g;

// ─── step: write one row's new figures (never its day, meal or note) ──────

async function updateRowFigures(userId, row, group, tally) {
  const patch = {
    mealSlot: row.meal_slot,
    foodRef: row.food_ref,
    quantityG: row.quantity_g,
    ...figuresOf(group),
    fibreG: row.fibre_g ?? null,
    weightState: row.weight_state,
  };
  if (!isLoggableFoodEntry({ ...patch, entryDate: row.entry_date, isPlanned: false })) {
    tally.refused += 1;
    return false;
  }
  await updateFoodEntry(row.id, userId, patch);
  return true;
}

// ─── step: how a meal with no link relates to what is already there ──────

const slotOf = (group, mealsPerDay) => slotFor(mealPlace(group.mealType ?? '').idx, mealsPerDay);

// The same meal under a new key: a tracker's retime or rename changes the key.
// A time every meal of the day shares says nothing without the meal too.
function replaces(group, link, row, { groups, mealsPerDay }) {
  if (sameFigures(link, linkFor(group, { entryId: link.entry_id }))) return true;
  if (Number(String(link.group_key).split('|')[2]) !== group.startMs) return false;
  return eatenAtOf(group, groups) != null || row?.meal_slot === slotOf(group, mealsPerDay);
}

// ─── step: a group that already has a link ───────────────────────────────

async function refreshLinked(userId, ctx, group, link, tally) {
  const retired = link.kcal == null;
  const next = linkFor(group, { ...ctx, entryId: link.entry_id });
  if (!retired && sameFigures(link, next) && link.macros_known === next.macros_known) return;
  const row = await store.getDiaryRow(userId, link.entry_id);
  // A row the person removed stays removed; only the link moves on.
  if (row && row.deleted_at == null && (retired || !sameFigures(link, next))) {
    if (await updateRowFigures(userId, row, group, tally) && !retired) tally.updated += 1;
  }
  await store.putLink(userId, next);
}

// A row sync removed itself, and the meal is there again. Marked first, so a
// later removal is never mistaken for sync's own.
async function restoreRow(userId, ctx, group, row, tally) {
  await shared.setMarks(userId, [row.id], 'back');
  await restoreFoodEntry(row.id, userId);
  tally.added += 1;
  await updateRowFigures(userId, row, group, tally);
  await store.putLink(userId, linkFor(group, { ...ctx, entryId: row.id }));
}

// ─── step: a link whose meal should no longer be in the diary ─────────────

async function removeLinked(userId, link, tally) {
  const row = await store.getDiaryRow(userId, link.entry_id);
  if (row && row.deleted_at == null) {
    await deleteFoodEntry(row.id, userId);
    tally.removed += 1;
    await shared.setMarks(userId, [row.id], 'sync');
    await store.retireLink(userId, link);
    return;
  }
  // Already removed by the person: their removal stands. Where the row does not
  // carry the meal's own id, only the link remembers that, so it stays.
  if (row?.deleted_at != null && link.entry_id !== entryIdFor(userId, link.group_key)) return;
  await store.deleteLink(userId, link.group_key);
}

// ─── stopping or switching: rows leave sync's hands ──────────────────────

/**
 * "Stop and keep it", and a change of tracker: that tracker's rows become the
 * person's own quick adds (name, figures, time and meal as they are) and their
 * days are protected. Only the links that remember a removed meal stay. Safe
 * to run again after a failure part-way.
 */
export async function releaseRows(userId, tracker) {
  const rows = (await store.getLiveSyncRows(userId))
    .filter((r) => r.food_ref === syncRefFor(tracker));
  if (rows.length > 0) {
    // Days first: a row must never be released on a day sync may still add to.
    // eslint-disable-next-line global-require
    await require('../importHistoryFlow').recordImportedDays(userId, rows.map((r) => r.entry_date));
    await updateFoodEntries(userId, rows.map((r) => ({
      id: r.id,
      patch: {
        mealSlot: r.meal_slot,
        foodRef: 'quick:adhoc',
        quantityG: r.quantity_g,
        kcal: r.kcal,
        proteinG: r.protein_g,
        carbsG: r.carbs_g,
        fatG: r.fat_g,
        fibreG: r.fibre_g ?? null,
        weightState: r.weight_state,
      },
    })));
  }
  await store.deleteLinksExceptRemoved(userId, tracker);
}

/**
 * "Stop and remove it": every synced row and no other. The rows are marked as
 * sync's own removals, so connecting again brings them back; the links that
 * remember a meal the person removed stay.
 */
export async function removeAllSynced(userId) {
  const ids = (await store.getLiveSyncRows(userId)).map((r) => r.id);
  await store.deleteLinksExceptRemoved(userId);
  const removed = await deleteFoodEntries(userId, ids);
  // After the delete: a mark on a row still there would undo a later removal.
  await shared.setMarks(userId, ids, 'sync');
  return removed;
}

// ─── step: the day's new rows, in one write ──────────────────────────────

async function insertRows(userId, inserts, tally) {
  if (inserts.length === 0) return;
  await logFoodEntries(
    userId,
    inserts.map((i) => i.entry),
    { keepUntimed: true, telemetry: false, ids: inserts.map((i) => i.link.entry_id) },
  );
  tally.added += inserts.length;
  for (const i of inserts) {
    // eslint-disable-next-line no-await-in-loop
    await store.putLink(userId, i.link);
  }
}

// A link to a row that is no longer a synced one (released by another phone)
// is dropped, and its day is protected here too.
async function dropReleasedLinks(userId, entryDate, protectedDays) {
  const links = [];
  for (const link of await store.getLinksForDay(userId, entryDate)) {
    // eslint-disable-next-line no-await-in-loop
    const row = await store.getDiaryRow(userId, link.entry_id);
    // A removed row under a live link still says "removed": that link stays.
    if (row && !isSyncRef(row.food_ref) && (row.deleted_at == null || link.kcal == null)) {
      // eslint-disable-next-line global-require, no-await-in-loop
      await require('../importHistoryFlow').recordImportedDays(userId, [entryDate]);
      // eslint-disable-next-line no-await-in-loop
      await store.deleteLink(userId, link.group_key);
      protectedDays.add(entryDate);
    } else links.push(link);
  }
  return links;
}

async function reconcileDay(userId, tracker, entryDate, facts, tally) {
  const { mealsPerDay, connectedDay, protectedDays, marks } = facts;
  const groups = groupSamples(await store.getSamplesForDay(userId, tracker, entryDate));
  const before = tally.added + tally.updated + tally.removed;
  const links = await dropReleasedLinks(userId, entryDate, protectedDays);
  const unlinked = await store.getUnlinkedSyncRows(userId, entryDate);
  const groupIds = new Set(groups.map((g) => entryIdFor(userId, g.key)));
  // A protected day (a history import, or rows the person kept) is never added
  // to, nor is food logged before the tracker was connected counted twice. A
  // day sync has already written to, on any phone, is not "before the
  // connection" again.
  const hasRecord = protectedDays.has(entryDate) || await store.hasOwnRecord(userId, entryDate, {
    beforeConnection: links.length === 0 && unlinked.length === 0 && entryDate < connectedDay
      && ![...groupIds].some((id) => marks.get(id) === 'sync'),
  });
  if (hasRecord) tally.keptImportDays.push(entryDate);

  const ctx = { tracker, entryDate, mealsPerDay, groups };
  const own = new Map(links.filter((l) => l.tracker === tracker).map((l) => [l.group_key, l]));
  const keys = new Set(groups.map((g) => g.key));
  // A synced row that matches no meal here (another phone's key for it, say)
  // may be any of them: it is left as it is, and nothing is added to its day.
  const blocked = unlinked.some((r) => !groupIds.has(r.id));
  const mayAdd = !hasRecord && !blocked;

  // Links whose meal the tracker no longer holds under that key.
  const gone = [];
  for (const link of own.values()) {
    if (link.kcal == null || keys.has(link.group_key)) continue;
    // eslint-disable-next-line no-await-in-loop
    gone.push({ link, row: await store.getDiaryRow(userId, link.entry_id) });
  }

  // Meals with no link: a synced row already carrying the group's own id is
  // linked as it stands (its figures may be newer than what this phone has
  // read), and so is one the person removed. A row the person now owns under
  // that id is neither linked nor added again.
  const linked = [];
  const returned = []; // removed by sync itself, and back
  let newcomers = [];
  for (const group of groups) {
    const link = own.get(group.key);
    const id = link ? link.entry_id : entryIdFor(userId, group.key);
    // eslint-disable-next-line no-await-in-loop
    const row = await store.getDiaryRow(userId, id);
    const bySync = row?.deleted_at != null && row.food_ref === syncRefFor(tracker)
      && (marks.get(id) === 'sync' || (!!link && link.kcal == null));
    if (bySync) returned.push({ group, row });
    else if (link && (link.kcal != null || row)) linked.push({ group, link });
    else if (!row) {
      if (marks.get(id) !== 'gone') newcomers.push(group);
    } else if ((row.deleted_at != null || row.food_ref === syncRefFor(tracker))
      // Never a second link to one row.
      && !links.some((l) => l.entry_id === row.id && keys.has(l.group_key))) {
      // eslint-disable-next-line no-await-in-loop
      await store.putLink(userId, linkFor(group, { ...ctx, entryId: row.id }));
    }
  }

  // A meal the person removed stays removed when the tracker retimes or
  // renames it: the link moves to the new key, still on the removed row, and
  // the new key's own id is marked for any other phone.
  for (const old of [...gone]) {
    if (!old.row || old.row.deleted_at == null || marks.get(old.row.id) === 'sync') continue;
    const match = newcomers.find((g) => replaces(g, old.link, old.row, ctx));
    if (!match) continue;
    // eslint-disable-next-line no-await-in-loop
    await shared.setMarks(userId, [entryIdFor(userId, match.key)], 'gone');
    // eslint-disable-next-line no-await-in-loop
    await store.putLink(userId, linkFor(match, { ...ctx, entryId: old.link.entry_id }));
    // eslint-disable-next-line no-await-in-loop
    await store.deleteLink(userId, old.link.group_key);
    newcomers = newcomers.filter((g) => g !== match);
    gone.splice(gone.indexOf(old), 1);
  }

  const inserts = [];
  let replaceable = gone.filter((o) => o.row && o.row.deleted_at == null);
  for (const group of blocked ? [] : newcomers) {
    // A linked meal retimed or renamed swaps one row for one, so it adds
    // nothing and the day's record does not hold it back.
    const old = replaceable.find((o) => replaces(group, o.link, o.row, ctx));
    if (old) replaceable = replaceable.filter((o) => o !== old);
    else if (!mayAdd) continue;
    const entryId = entryIdFor(userId, group.key);
    const entry = diaryEntryFor({ ...ctx, group });
    if (!isLoggableFoodEntry(entry)) { tally.refused += 1; continue; }
    inserts.push({ entry, link: linkFor(group, { ...ctx, entryId }) });
  }
  for (const { group, link } of linked) {
    // eslint-disable-next-line no-await-in-loop
    await refreshLinked(userId, ctx, group, link, tally);
  }
  for (const { group, row } of mayAdd ? returned : []) {
    // eslint-disable-next-line no-await-in-loop
    await restoreRow(userId, ctx, group, row, tally);
  }

  const claimed = new Set((await store.getLinksForDay(userId, entryDate))
    .filter((l) => l.tracker === tracker && keys.has(l.group_key)).map((l) => l.entry_id));
  // On a blocked day with a meal that could not be added, nothing is taken
  // away either: the old row may be that meal.
  for (const { link } of blocked && newcomers.length > 0 ? [] : gone) {
    // eslint-disable-next-line no-await-in-loop
    if (claimed.has(link.entry_id)) await store.deleteLink(userId, link.group_key);
    // eslint-disable-next-line no-await-in-loop
    else await removeLinked(userId, link, tally);
  }
  await insertRows(userId, inserts, tally);
  if (tally.added + tally.updated + tally.removed > before) tally.changedDays.push(entryDate);
  if (groups.some((g) => !g.macrosKnown)) tally.macrosMissingDays.push(entryDate);
}

// Lazy: importHistoryFlow pulls in the file picker, which only these two
// reads need.
async function readImportFacts(userId) {
  // eslint-disable-next-line global-require
  const flow = require('../importHistoryFlow');
  return {
    mealsPerDay: await flow.readMealsPerDay(),
    protectedDays: await flow.readImportedDays(userId),
    marks: await shared.readMarks(userId),
  };
}

// ─── the run ─────────────────────────────────────────────────────────────

async function reconcileDays(userId, tracker, dates, { floorDay, lastDay, connectedDay }) {
  const tally = {
    changedDays: [], added: 0, updated: 0, removed: 0, refused: 0,
    keptImportDays: [], macrosMissingDays: [],
  };
  const facts = await readImportFacts(userId);
  for (const date of [...new Set(dates)].filter((x) => x >= floorDay && x <= lastDay).sort()) {
    if (isSignOutWiping()) break;
    // eslint-disable-next-line no-await-in-loop
    await reconcileDay(userId, tracker, date, { ...facts, connectedDay }, tally);
  }
  return tally;
}

/**
 * This phone stops syncing, on this phone only: no diary row is touched. Used
 * when another phone has taken over, or sync was turned off from one.
 */
export async function standDown(userId) {
  await native.setBackgroundEnabled(false);
  await store.deleteLinksExceptRemoved(userId);
  await store.deleteSamples(userId);
  await store.saveState(userId, {
    connected: 0, tracker: null, cursor: null, last_error: null,
  });
}

/**
 * One sync for one person. Never throws. `fresh`: the cloud diary and the
 * shared preferences came down for this run (always true for an on-device
 * account). Without it nothing is read or written.
 */
export async function runSync(userId, { reason, fresh = false } = {}) {
  let code = 'state_failed';
  let cause = null; // why the read failed: codes and class names only
  try {
    if (isSignOutWiping()) return { status: 'off' };
    const state = await store.getState(userId);
    if (state?.connected !== 1) return { status: 'off' };
    if (!(await hasHealthConsent(userId))) return { status: 'off' };
    // Which phone syncs is only known after a pull.
    if (!fresh) return { status: 'offline' };
    const owner = await shared.ownership(userId);
    if (owner.who === 'other' || owner.who === 'stopped') {
      await standDown(userId);
      return { status: owner.who === 'other' ? 'elsewhere' : 'off' };
    }
    if (owner.who === 'free' || (state.tracker && owner.tracker !== state.tracker)) {
      if (!(await shared.claim(userId, state.tracker))) return { status: 'offline' };
    }
    const status = await native.getStatus();
    if (!status.available) return { status: 'unavailable', reason: status.reason };
    // Android can tell that reading was not allowed (or was withdrawn in
    // Health Connect): that is a state to show, not an error, and the cursor
    // and rows stay as they are until access returns.
    if (status.hasAccess === false) return { status: 'no_access' };
    // Android without the background permission: wait for the app to be open.
    if (reason === 'background' && status.backgroundAccess === false) return { status: 'no_access' };

    code = 'read_failed';
    const floorMs = historyFloorMs(state.connected_at);
    const changes = await native.readChanges(state.cursor, floorMs);
    if (changes?.failure?.locked) {
      // Expected while the phone is locked (iOS wakes the app in the
      // background): nothing is reported, and the next run reads again. An
      // older failure mark becomes 'pending', which keeps the every-day check
      // and stops the screen saying the last check failed.
      if (state.last_error && state.last_error !== 'pending') {
        await store.saveState(userId, { last_error: 'pending' });
      }
      logInfo('food.trackerSync', 'health data locked', { reason: reason ?? null });
      return { status: 'locked' };
    }
    if (!changes || changes.failure) {
      const { nativeCode, errorDomain, errorCode } = changes?.failure ?? {};
      cause = { nativeCode, errorDomain, errorCode };
      throw new Error(code);
    }
    if (isSignOutWiping()) return { status: 'off' };

    code = 'apply_failed';
    // A run that failed or was killed after storing samples cannot learn the
    // touched days from the next read, so the next run checks every day.
    const recheckAll = !!state.last_error;
    await store.saveState(userId, { last_error: 'pending' });
    const now = Date.now();
    const { rows, skipped } = toSampleRows(changes.upserts, floorMs);
    await keepStoredDays(userId, rows);
    const touched = await store.applySamples(userId, {
      reset: changes.reset === true,
      resetFromMs: Platform.OS === 'android'
        ? Math.max(floorMs, daysBefore(now, ANDROID_SNAPSHOT_DAYS))
        : floorMs,
      deletedIds: [...(changes.deletedIds ?? []), ...skipped],
      rows,
      now,
    });

    let { tracker } = state;
    const trackers = await store.getSampleTrackers(userId);
    let everyDay = recheckAll;
    if (!tracker && trackers.length === 1) {
      [tracker] = trackers;
      everyDay = true;
      if (!(await shared.claim(userId, tracker))) throw new Error(code);
      await store.saveState(userId, { tracker });
    }
    if (!tracker && trackers.length > 1) {
      await store.saveState(userId, { cursor: changes.cursor, last_sync_at: now, last_error: null });
      return { status: 'choose', trackers };
    }

    const lastDay = lastDayKeyAt(now);
    let dates = touched.filter((t) => t.tracker === tracker).map((t) => t.entry_date);
    if (tracker && everyDay) {
      dates = dates.concat(
        await store.getSampleDays(userId, tracker), await store.getLiveLinkDays(userId),
      );
    } else if (tracker && state.last_sync_at) {
      // Meals logged ahead whose day has come into range since the last run.
      const seen = lastDayKeyAt(state.last_sync_at);
      dates = dates.concat((await store.getSampleDays(userId, tracker)).filter((x) => x > seen));
    }
    const connectedDay = state.connected_day ?? localDayKey(Number(state.connected_at) || now);
    const tally = await reconcileDays(
      userId, tracker, tracker ? dates : [],
      { floorDay: localDayKey(floorMs), lastDay, connectedDay },
    );
    if (isSignOutWiping()) return { status: 'off' };
    // Restarts iPhone background delivery if a refused sign-out had stopped it.
    await native.setBackgroundEnabled(true);
    const changed = tally.added + tally.updated + tally.removed > 0;
    await store.saveState(userId, {
      cursor: changes.cursor,
      last_sync_at: now,
      last_error: null,
      ...(changed ? { last_change_at: now } : null),
    });
    return { status: 'ok', ...tally };
  } catch (e) {
    try {
      await store.saveState(userId, { last_error: code });
      logWarn('food.trackerSync', 'sync failed', { code, reason: reason ?? null, ...cause });
      if (code === 'state_failed') logError('food.trackerSync.state', e, { code });
    } catch (_) { /* the store itself is unavailable: nothing to record */ }
    return { status: 'error', error: code };
  }
}
