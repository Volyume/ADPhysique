/**
 * sync/historyHold.js: while a restore is under way on a new phone, what may be read as this person's training history.
 *
 * The restore brings the plan down first (sync.js, pullTrainingFirst) and the rest of the history after it, so for a
 * while the database holds part of a person's workouts. Nothing may treat that part as the whole: today's weights would
 * be worked out from the few sessions that had arrived, and a lift below an old best would be called a record.
 *
 * The history is "held" from the moment a restore starts pulling until every workout and set is in. Held:
 *  - a read of one exercise's history waits until all of THAT exercise's sets are here, fetching them there and then
 *    if they have not come yet, and throws when they cannot be had (its callers already treat a failed read as
 *    "unknown": nothing prescribed, no record claimed);
 *  - decisions that need everything (adding a set, rebuilding or switching the plan, judging a finished block, starting
 *    the next one) wait for the end.
 * The hold ends on a pass in which every row was written. A pass that read everything but could not write some rows
 * narrows it to those (noteHistoryPartial): only their exercises stay held, and a decision waits only when a missing row
 * is among what it reads. Every later sync tries them again. The weekly review also waits for the rest of the restore,
 * weigh-ins and food included (awaitWholeRestore).
 *
 * It is kept in the restore's own pending marker (deviceRestore.js), so a restore the app was closed on is still held
 * at the next launch, and nothing is held on any other phone. A marker that cannot be read holds nothing.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getPullWatermark } from './watermark';

export const pendingKey = (userId) => `@volyume_restore_pending_${userId}`;
/** A read never keeps the logger waiting longer than this. */
export const HISTORY_WAIT_MS = 8000;
/** After a fetch that failed, reads answer "unknown" at once for this long before trying again. */
export const HISTORY_RETRY_MS = 20_000;

// One person at a time: { userId, state }, state = null (nothing held) or
// { training: boolean, ready: Set<exerciseId>, failed: null | [{ id, at, block }], rest: boolean }.
// `failed`: a full pass has been made and only these rows are missing (exercise, when trained, its block).
// `rest`: everything that is not training history has arrived.
let current = null;
// Whose plan has arrived (or is known not to exist) in this launch's restore.
let planKnownFor = null;
const loading = new Map(); // userId -> the marker read in flight
const fetching = new Map(); // exerciseId -> its fetch in flight
const failedAt = new Map(); // exerciseId -> when its fetch last failed
const missed = new Set(); // exercises a read was told "unknown" for
const arrivals = new Set(); // (exerciseId) => void, told when a missed one is here

function setCurrent(userId, state) {
  current = { userId, state };
  fetching.clear();
  failedAt.clear();
  missed.clear();
}

function tellArrived(ids) {
  for (const id of ids) {
    missed.delete(id);
    for (const listener of [...arrivals]) listener(id);
  }
}

// eslint-disable-next-line global-require
const survivor = (exerciseId) => require('../exercise/retiredIds').survivorExerciseId(exerciseId);

const DAY_MS = 24 * 60 * 60 * 1000;
// What the block ledger reads before a block (blockLedgerRunner.js PRIOR_WINDOW_DAYS), and the weekly review before its week.
const BEFORE_BLOCK_MS = 180 * DAY_MS;
const BEFORE_REVIEW_MS = 35 * DAY_MS;
// How many errors the last full pass had that were only these rows.
let rowErrors = null;

const isKnown = (state, id) => (state.failed ? !state.failed.some((f) => f.id === id) : state.ready.has(id));
// A row with no date could be anywhere, so it counts as inside.
const within = (f, from, to) => f.at == null || (f.at >= from - DAY_MS && f.at < to);
const startOf = (block) => { const at = new Date(block?.startDate ?? NaN).getTime(); return Number.isFinite(at) ? at : null; };
const touchesBlock = (failed, block) => {
  const start = startOf(block);
  return failed.some((f) => f.block === block.id || (start != null && within(f, start - BEFORE_BLOCK_MS, start)));
};

// The workouts cursor moves only once every workout has come down, so a phone that has one is owed no history, whatever
// an old marker says (a restore that ended on a food table, say).
const historyCameDown = async (userId) => (await getPullWatermark(userId, 'workouts')) > 0;

async function save(userId, state) {
  try {
    await AsyncStorage.setItem(pendingKey(userId), JSON.stringify({
      held: true, training: state.training, ready: [...state.ready], ...(state.failed ? { failed: state.failed, rest: state.rest } : {}),
    }));
  } catch (_) { /* this launch still holds; the next restore starts the hold again */ }
}

async function read(userId) {
  if (current?.userId === userId) return current.state;
  if (!loading.has(userId)) {
    loading.set(userId, (async () => {
      let state = null;
      try {
        const marker = JSON.parse(await AsyncStorage.getItem(pendingKey(userId)));
        if (marker?.held === true && !(await historyCameDown(userId))) {
          state = { training: marker.training === true, ready: new Set(marker.ready ?? []), failed: marker.failed ?? null, rest: marker.rest === true };
          if (state.rest) planKnownFor = userId; // the plan came with it
        }
      } catch (_) { state = null; }
      if (current?.userId !== userId) setCurrent(userId, state);
    })().finally(() => loading.delete(userId)));
  }
  await loading.get(userId);
  return current?.userId === userId ? current.state : null;
}

/**
 * A sign-in restore is starting (deviceRestore.js). An unfinished one keeps what it had, unless the phone is empty:
 * then nothing it remembers is true any more.
 */
export async function markRestorePending(userId, { empty = false } = {}) {
  rowErrors = null;
  if (!empty && await AsyncStorage.getItem(pendingKey(userId)) != null) { await read(userId); return; }
  setCurrent(userId, null);
  planKnownFor = null;
  await AsyncStorage.setItem(pendingKey(userId), '1');
}

/** Whether a restore is still owed on this phone: its marker is there and the whole history has never arrived. */
export async function restoreOwed(userId) {
  try {
    const raw = await AsyncStorage.getItem(pendingKey(userId));
    const marker = JSON.parse(raw);
    return raw != null && marker?.held !== false && marker?.rest !== true && !(await historyCameDown(userId));
  } catch (_) { return false; }
}

/** Has a restore been started on this phone and not finished yet, whatever part of it is missing? */
export async function isRestorePending(userId) {
  return !!userId && await AsyncStorage.getItem(pendingKey(userId)) != null;
}

/** A restore is about to pull: hold the history. One already held (an earlier launch) keeps what it had ready. */
export async function beginHistoryHold(userId) {
  if (await read(userId)) return;
  const state = { training: false, ready: new Set(), failed: null, rest: false };
  setCurrent(userId, state);
  await save(userId, state);
}

/** The plan, its sessions and every workout's own row are in: single exercises can now be fetched whole. */
export async function noteTrainingIn(userId) {
  planKnownFor = userId;
  const state = await read(userId);
  if (!state) return;
  state.training = true;
  await save(userId, state);
}

/** During a restore: is the plan here, or known not to exist? */
export function isPlanKnown(userId) {
  return !!userId && planKnownFor === userId;
}

/** Every workout and set is in, none of them failed: nothing is held any more. */
export async function noteHistoryComplete(userId) {
  const state = await read(userId);
  if (!state) return;
  const waitedFor = [...missed];
  setCurrent(userId, null);
  try {
    // The marker itself belongs to the restore, which may still be bringing food and photos.
    if (state.rest) await AsyncStorage.removeItem(pendingKey(userId));
    else if (await AsyncStorage.getItem(pendingKey(userId)) != null) await AsyncStorage.setItem(pendingKey(userId), JSON.stringify({ held: false }));
  } catch (_) { /* the next clean pull says it again */ }
  tellArrived(waitedFor);
}

/**
 * Every workout and set was read, but some could not be written: `failed` names them ({ id: exercise, at, block }), and
 * only they stay held. `errors` is how many failures the pass counted for them.
 */
export async function noteHistoryPartial(userId, failed, errors) {
  const state = await read(userId);
  if (!state) return;
  rowErrors = errors;
  state.failed = failed;
  await save(userId, state);
  tellArrived([...missed].filter((id) => isKnown(state, id)));
}

/** A restore ended with this many errors. When they were only the rows still held, everything else has arrived. */
export async function noteRestoreEnded(userId, errors) {
  const state = await read(userId);
  if (!state?.failed || state.rest || rowErrors === null || errors !== rowErrors) return;
  state.rest = true;
  planKnownFor = userId;
  await save(userId, state);
}

/** Is this person's training history still on its way as a whole (no full pass made yet)? */
export async function isHistoryHeld(userId) {
  const state = userId ? await read(userId) : null;
  return !!state && !state.failed;
}

/** After a full pass: is this exercise one of the few whose rows are still missing? */
export async function isExerciseHeld(userId, exerciseId) {
  const state = userId && exerciseId ? await read(userId) : null;
  return !!state?.failed && !isKnown(state, survivor(exerciseId));
}

/** For a read over every exercise: tells the ones whose history here is whole from the ones it may not judge. */
export async function historyIsWhole(userId) {
  const state = userId ? await read(userId) : null;
  return (exerciseId) => !state || isKnown(state, survivor(exerciseId));
}

/** Is a row missing between these moments (of these exercises, when named)? */
export async function isHistoryMissing(userId, fromMs, toMs, exerciseIds = null) {
  const state = userId ? await read(userId) : null;
  if (!state) return false;
  if (!state.failed) return true;
  const ids = exerciseIds && new Set([...exerciseIds].map(survivor));
  return state.failed.some((f) => within(f, fromMs, toMs) && (!ids || f.id == null || ids.has(f.id)));
}

/** Is a row missing from what judging this block reads: its own workouts, and those of the months before it? */
export async function isBlockHistoryMissing(userId, block) {
  const state = userId ? await read(userId) : null;
  return !!state && (!state.failed || touchesBlock(state.failed, block));
}

// A next block learns from the finished ones. One already judged keeps its stored answer, unless none of its workouts
// is here; one not judged yet will be judged from its rows.
async function finishedBlocksWait(userId, failed) {
  /* eslint-disable global-require */
  const { getAllMesocyclesForUser, getBlocksWithTrainingEvidence } = require('../database');
  const { getBlockStatus } = require('../mesocycle');
  /* eslint-enable global-require */
  const blocks = await getAllMesocyclesForUser(userId);
  const judged = blocks.filter((b) => b.blockLedger && failed.some((f) => f.block === b.id));
  const evidence = await getBlocksWithTrainingEvidence(userId, judged.map((b) => b.id));
  if (judged.some((b) => !evidence.has(b.id))) return true;
  return blocks.some((b) => !b.blockLedger && startOf(b) != null
    && getBlockStatus(startOf(b), b.plannedWeeks ?? b.durationWeeks ?? 5).awaitingDecision && touchesBlock(failed, b));
}

/**
 * Must a new block, or another plan, wait? Both are sized from the finished blocks, and those are not all here yet.
 * Not for a person still in first-run setup: the account has said it holds nothing of theirs to wait for.
 */
export async function planChangeMustWait(userId) {
  // eslint-disable-next-line global-require
  const { firstRunComplete, deviceRestore } = require('../../store/useAppStore').default?.getState?.() ?? {};
  if (!userId || firstRunComplete === false) return false;
  const state = await read(userId);
  if (state) return !state.failed || finishedBlocksWait(userId, state.failed);
  return (deviceRestore === 'running' && await restoreOwed(userId));
}

function withTimeout(promise, ms) {
  let timer;
  return Promise.race([
    promise,
    new Promise((_ok, bad) => { timer = setTimeout(() => bad(new Error('this exercise\'s history has not arrived yet')), ms); }),
  ]).finally(() => clearTimeout(timer));
}

// One fetch at a time per exercise, shared by everyone who asks while it runs.
function fetchExercise(userId, id, state) {
  if (!fetching.has(id)) {
    const fetched = (async () => {
      // eslint-disable-next-line global-require
      await require('../sync').pullExerciseHistory(userId, id);
      if (current?.userId !== userId || current.state !== state) return;
      state.ready.add(id);
      await save(userId, state);
    })();
    fetching.set(id, fetched);
    const done = () => { if (fetching.get(id) === fetched) fetching.delete(id); };
    fetched.then(() => { done(); if (missed.has(id)) tellArrived([id]); }, () => { done(); failedAt.set(id, Date.now()); });
  }
  return fetching.get(id);
}

const failedLately = (id, now) => now - (failedAt.get(id) ?? -Infinity) < HISTORY_RETRY_MS;

/**
 * Resolves when every set of this exercise is on the phone (at once, unless the history is held). Throws when they are
 * not here and cannot be fetched now.
 */
export async function awaitExerciseHistory(userId, exerciseId, { timeoutMs = HISTORY_WAIT_MS, now = Date.now() } = {}) {
  if (!userId || !exerciseId) return;
  const state = await read(userId);
  if (!state) return;
  const id = survivor(exerciseId);
  if (isKnown(state, id)) return;
  try {
    // Its rows have come and could not be written: the next sync tries them again, not this read.
    if (state.failed) throw new Error('this exercise\'s history could not be saved here');
    // Without every workout's own row there is no telling which sets belong to a finished workout.
    if (!state.training) throw new Error('the training history has not arrived yet');
    if (failedLately(id, now)) throw new Error('this exercise\'s history could not be fetched');
    try {
      await withTimeout(fetchExercise(userId, id, state), timeoutMs);
    } catch (e) {
      // Too slow counts as failed: the next read answers at once, and the fetch may still land behind it.
      failedAt.set(id, Date.now());
      throw e;
    }
  } catch (e) {
    const latest = await read(userId);
    if (!latest || isKnown(latest, id)) return; // it landed meanwhile
    missed.add(id);
    throw e;
  }
}

/**
 * For a moment that must not wait (a set has just been saved): throws at once unless every set of this exercise is on
 * the phone, and has it fetched behind the scenes.
 */
export async function requireHistoryNow(userId, exerciseId) {
  const state = userId && exerciseId ? await read(userId) : null;
  if (!state) return;
  const id = survivor(exerciseId);
  if (isKnown(state, id)) return;
  if (state.training && !state.failed && !failedLately(id, Date.now())) fetchExercise(userId, id, state).catch(() => {});
  throw new Error('this exercise\'s history has not arrived yet');
}

/** Calls back when an exercise a read had to answer "unknown" for is here after all. Returns the unsubscribe. */
export function onHistoryArrival(exerciseId, callback) {
  const listener = (id) => { if (id === survivor(exerciseId)) callback(); };
  arrivals.add(listener);
  return () => { arrivals.delete(listener); };
}

/**
 * For a screen that judges a whole week (the coach, which saves what it works out): waits for a restore that is still
 * running, and throws if anything the review of this week reads is still owed: weigh-ins, food, or a workout of that
 * week, the weeks before it or the block being trained. Resolves at once on every other phone.
 */
export async function awaitWholeRestore(userId, { weekStart = Date.now() } = {}) {
  // eslint-disable-next-line global-require
  const store = require('../../store/useAppStore').default;
  if (store.getState().deviceRestore === 'running') {
    await new Promise((resolve) => {
      const stop = store.subscribe((s) => {
        if (s.deviceRestore === 'running' && s.user?.id === userId) return;
        stop();
        resolve();
      });
    });
  }
  const state = await read(userId);
  if (!state && !(await isRestorePending(userId))) return;
  let owed = !state?.failed || !state.rest;
  if (!owed) {
    // eslint-disable-next-line global-require
    const block = await require('../database').getActiveBlock(userId);
    owed = state.failed.some((f) => within(f, weekStart - BEFORE_REVIEW_MS, Infinity)) || (!!block && touchesBlock(state.failed, block));
  }
  if (owed) throw new Error('the restore has not finished yet');
}

/** Test helper. */
export function _resetHistoryHoldForTests() {
  current = null;
  planKnownFor = null;
  rowErrors = null;
  loading.clear();
  missed.clear();
  arrivals.clear();
  fetching.clear();
  failedAt.clear();
}
