/**
 * keepBuilding.js: the recovery week as a recommendation rather than a fixed date (founder order, 26 Dec 2026).
 *
 * The default is unchanged: recovery comes where the plan puts it. A person who chooses "Keep building" keeps that
 * choice for the block: each week another build week is laid before recovery, without asking again, until they take
 * the recovery week. Recovery is always the block's last week and is never removed.
 *
 * HOW IT IS STORED. No schema change. The block gets longer (planned_weeks, duration_weeks and deload_week move
 * together, so every reader of the block sees the new shape), and the choice is kept on the recovery week's own row
 * (keepBuildingNotes.js). A row never changes its place: the old recovery row becomes a build week and the row after
 * it becomes recovery, so the ids already written to workouts and to the cloud stay true.
 *
 * WHAT AN ADDED WEEK IS. The working week before it, set for set and at the same effort. Nothing is stepped up: the
 * weekly decision places any more sets on it, by its own rules, as on every build week.
 *
 * ONE WEEK AHEAD. While the choice stands the block always runs to two weeks past the current one, so "next week" is
 * a build week on every screen and in the coach's decision, and recovery follows it.
 */
import { db, runInTransaction, uid, getActiveBlock, getActivePlan, getProgrammePlanFacts, setProgrammePlanFacts, getOpenEdPatternFlag } from './database';
import { blockWeekFacts } from './blockWeek';
import { keepBuildingNotes, keepBuildingOf, isSpareWeek, SPARE_WEEK_NOTES } from './keepBuildingNotes';
import { isAuthoredFacts, authoredBlockNumber, authoredBlockPhases, authoredWeeklyTargets, authoredRirLadder } from './library/authored';
import { buildWeeksSoFar } from './recoveryChoice';
import { logError } from './errorLog';

/** A list with one entry per block week, with one more working week before the last entry. */
const withWorkingWeek = (list) => [...list.slice(0, -1), list[list.length - 2], list[list.length - 1]];
/** The same list cut to `total` weeks: the working weeks before, then the last entry. */
const cutTo = (list, total) => [...list.slice(0, total - 1), list[list.length - 1]];

/**
 * The plan's own record of its weeks, reshaped with the block. Only lists as long as the block are touched. Pure.
 * @param {object|null} facts programme plan facts
 * @param {{ mesocycleId: string, weeks: number, reshape: (list: Array) => Array }} args weeks: the length before
 */
export function reshapePlanFacts(facts, { mesocycleId, weeks, reshape }) {
  if (!facts || typeof facts !== 'object') return facts;
  if (isAuthoredFacts(facts)) {
    const run = facts.authored.run;
    if (run?.mesocycleId && run.mesocycleId !== mesocycleId) return facts;
    const blockNumber = authoredBlockNumber(facts, mesocycleId);
    const phases = authoredBlockPhases(facts, blockNumber);
    if (phases.length !== weeks) return facts;
    const next = JSON.parse(JSON.stringify(facts));
    next.authored.run = { ...(next.authored.run ?? {}), block: blockNumber, phases: reshape(phases) };
    // A check-in applied again this week starts from the schedule it was first applied to: that one is longer too.
    const before = next.authored.lastCheckin?.before;
    if (before && next.authored.lastCheckin.block === blockNumber) {
      const base = Array.isArray(before.phases) && before.phases.length === weeks ? before.phases
        : (blockNumber > 1 ? next.authored.blocks?.later : next.authored.blocks?.first);
      if (Array.isArray(base) && base.length === weeks) before.phases = reshape(base);
      else before.phases = [...next.authored.run.phases];
    }
    next.weeklyTargets = authoredWeeklyTargets(next, blockNumber);
    next.rirLadder = authoredRirLadder(next, blockNumber);
    return next;
  }
  const fits = (v) => Array.isArray(v) && v.length === weeks;
  const targets = facts.weeklyTargets && typeof facts.weeklyTargets === 'object' ? facts.weeklyTargets : null;
  const nextTargets = targets && Object.fromEntries(Object.entries(targets).map(([m, v]) => [m, fits(v) ? reshape(v) : v]));
  return {
    ...facts,
    ...(nextTargets ? { weeklyTargets: nextTargets } : null),
    ...(fits(facts.rirLadder) ? { rirLadder: reshape(facts.rirLadder) } : null),
  };
}

function movedDate(date, weeks) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(date ?? ''));
  if (!m) return date ?? null;
  return new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + weeks * 7)).toISOString().slice(0, 10);
}

/** Give one week another week's planned sets, muscle by muscle. */
async function writeSets(d, weekId, rows, now) {
  for (const r of rows) {
    await d.runAsync(
      `INSERT INTO planned_muscle_volume (id, mesocycle_week_id, muscle, planned_sets, mev, mav, mrv, source, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET planned_sets = excluded.planned_sets, mev = excluded.mev, mav = excluded.mav,
         mrv = excluded.mrv, source = excluded.source, updated_at = excluded.updated_at`,
      [`pmv_${weekId}_${r.muscle}`, weekId, r.muscle, r.planned_sets, r.mev, r.mav, r.mrv, r.source, now, now],
    );
  }
}

const setsOf = (d, weekId) => d.getAllAsync('SELECT * FROM planned_muscle_volume WHERE mesocycle_week_id = ?', [weekId]);
const writeWeek = (d, id, { isDeload, rir, notes }, now) => d.runAsync(
  'UPDATE mesocycle_weeks SET is_deload = ?, rir_target = ?, notes = ?, updated_at = ? WHERE id = ?',
  [isDeload ? 1 : 0, rir, notes, now, id],
);

async function writeBlockLength(d, block, from, to, reshape, now) {
  let ladder = null;
  try { ladder = JSON.parse(block.rir_ladder); } catch (_) { /* an unreadable ladder is left as it is */ }
  const nextLadder = Array.isArray(ladder) && ladder.length === from ? JSON.stringify(reshape(ladder)) : block.rir_ladder;
  await d.runAsync(
    `UPDATE mesocycles SET planned_weeks = ?, duration_weeks = ?, deload_week = ?, rir_ladder = ?, end_date = ?, updated_at = ?
      WHERE id = ?`,
    [to, to, to, nextLadder, movedDate(block.end_date, to - from), now, block.id],
  );
  block.rir_ladder = nextLadder;
  block.end_date = movedDate(block.end_date, to - from);
}

async function readBlock(userId) {
  const active = await getActiveBlock(userId);
  const status = active?.startDate ? blockWeekFacts(active) : null;
  if (!status || status.awaitingDecision) return null;
  const d = await db();
  const block = await d.getFirstAsync('SELECT * FROM mesocycles WHERE id = ? AND user_id = ?', [active.id, userId]);
  const all = await d.getAllAsync('SELECT * FROM mesocycle_weeks WHERE mesocycle_id = ? ORDER BY week_index ASC', [active.id]);
  const total = status.totalWeeks;
  const rows = all.filter((w) => !isSpareWeek(w) && w.week_index <= total);
  // Only a block whose weeks are all there, one row each, ending in its recovery week, is ever reshaped.
  if (!block || total < 3 || rows.length !== total || rows.some((w, i) => w.week_index !== i + 1)) return null;
  if (Number(rows[total - 1].is_deload) !== 1) return null;
  return { d, block, rows, all, total, current: status.currentWeek, keep: keepBuildingOf(rows[total - 1]) };
}

/** Restrictions win: with an open eating-pattern flag, or a flag that cannot be read, no build week is added. */
async function mayAdd(userId) {
  const flag = await getOpenEdPatternFlag(userId).catch(() => 'read_failed');
  return !flag;
}

async function planFactsFor(userId) {
  const plan = await getActivePlan(userId);
  return { planId: plan?.id ?? null, facts: plan?.id ? await getProgrammePlanFacts(plan.id) : null };
}

function afterChange(userId) {
  try {
    // eslint-disable-next-line global-require
    require('./sync').scheduleSync();
  } catch (e) { logError('keepBuilding.sync', e, { userId }); }
  try {
    // The "block finished" notice is laid for the block's end, which has moved.
    // eslint-disable-next-line global-require
    require('./notifications/scheduler').scheduleBlockReadyForActiveBlock(userId).catch(() => {});
  } catch (e) { logError('keepBuilding.notice', e, { userId }); }
}

/**
 * One change at a time. Home, Train and the Coach tab can each ask for the next week in the same moment: every change
 * reads the block only after the one before it is written, so a week is never laid twice.
 */
let queue = Promise.resolve();
function inTurn(work) {
  const run = queue.then(work);
  queue = run.catch(() => {});
  return run;
}

/** Lay build weeks before recovery until the block runs two weeks past the current one. */
async function extend(userId, state, notes) {
  const { d, block, rows, all, current } = state;
  const wanted = current + 2;
  const { planId, facts } = await planFactsFor(userId);
  let nextFacts = facts;
  await runInTransaction(d, async () => {
    const now = Date.now();
    let { total } = state;
    while (total < wanted) {
      const recovery = rows[total - 1];
      const recoverySets = await setsOf(d, recovery.id);
      // The working week it copies: the last one before recovery that was not itself a lighter week.
      const model = [...rows.slice(0, total - 1)].reverse().find((w) => Number(w.is_deload) !== 1);
      if (!model) throw new Error('keepBuilding: the block has no working week to continue from');
      const modelSets = await setsOf(d, model.id);
      let last = all.find((w) => w.week_index === total + 1);
      if (!last) {
        last = { id: uid(), mesocycle_id: block.id, week_index: total + 1 };
        await d.runAsync(
          `INSERT INTO mesocycle_weeks (id, mesocycle_id, week_index, is_deload, rir_target, created_at, updated_at)
           VALUES (?, ?, ?, 1, ?, ?, ?)`,
          [last.id, block.id, last.week_index, recovery.rir_target, now, now],
        );
        all.push(last);
      }
      await writeSets(d, last.id, recoverySets, now);
      await writeWeek(d, last.id, { isDeload: true, rir: recovery.rir_target, notes }, now);
      await writeSets(d, recovery.id, modelSets, now);
      await writeWeek(d, recovery.id, { isDeload: false, rir: model.rir_target, notes: null }, now);
      rows.push({ ...last, is_deload: 1, rir_target: recovery.rir_target });
      rows[total - 1] = { ...recovery, is_deload: 0, rir_target: model.rir_target };
      await writeBlockLength(d, block, total, total + 1, withWorkingWeek, now);
      nextFacts = reshapePlanFacts(nextFacts, { mesocycleId: block.id, weeks: total, reshape: withWorkingWeek });
      total += 1;
    }
    if (planId && nextFacts !== facts) await setProgrammePlanFacts(planId, nextFacts, { scheduleSync: false });
    // Already long enough (the reminder answered): only the choice is written.
    if (state.total >= wanted) await d.runAsync('UPDATE mesocycle_weeks SET notes = ?, updated_at = ? WHERE id = ?', [notes, now, rows[total - 1].id]);
  });
  afterChange(userId);
}

/**
 * "Keep building". Returns true when the choice stands. Refused (false) with no live block, in the recovery week
 * itself, or under a restriction.
 */
export const keepBuilding = (userId) => inTurn(async () => {
  const state = await readBlock(userId);
  if (!state || state.current >= state.total || !(await mayAdd(userId))) return false;
  const from = state.keep?.from ?? state.total - 1;
  await extend(userId, state, keepBuildingNotes({ on: true, from, seen: buildWeeksSoFar(state.rows, state.current, from).due }));
  return true;
});

/** "Take recovery week": the week after this one becomes the recovery week, and the block ends with it. */
export const takeRecoveryWeek = (userId) => inTurn(async () => {
  const state = await readBlock(userId);
  if (!state || state.current >= state.total) return false;
  const { d, block, rows, total, current, keep } = state;
  const next = current + 1;
  const { planId, facts } = await planFactsFor(userId);
  await runInTransaction(d, async () => {
    const now = Date.now();
    const recovery = rows[total - 1];
    const notes = keepBuildingNotes({ on: false, from: keep?.from ?? total - 1, seen: 0 });
    if (next < total) await writeSets(d, rows[next - 1].id, await setsOf(d, recovery.id), now);
    await writeWeek(d, rows[next - 1].id, { isDeload: true, rir: recovery.rir_target, notes }, now);
    for (const w of rows.slice(next)) await writeWeek(d, w.id, { isDeload: false, rir: w.rir_target, notes: SPARE_WEEK_NOTES }, now);
    if (next < total) {
      const reshape = (list) => cutTo(list, next);
      await writeBlockLength(d, block, total, next, reshape, now);
      const nextFacts = reshapePlanFacts(facts, { mesocycleId: block.id, weeks: total, reshape });
      if (planId && nextFacts !== facts) await setProgrammePlanFacts(planId, nextFacts, { scheduleSync: false });
    }
  });
  afterChange(userId);
  return true;
});

/**
 * While the choice stands, lay the next build week as the weeks pass. Called before a screen reads the block. A week
 * the person never opened the app in counts, a finished block does not start again, and a recovery week already
 * trained in is left alone. Never throws.
 */
export const rollKeepBuilding = (userId) => inTurn(async () => {
  try {
    if (!userId) return false;
    const active = await getActiveBlock(userId);
    const facts = active?.startDate ? blockWeekFacts(active) : null;
    if (!facts || facts.awaitingDecision || facts.totalWeeks - facts.currentWeek >= 2) return false;
    const state = await readBlock(userId);
    if (!state?.keep?.on || state.total - state.current >= 2) return false;
    if (state.current >= state.total) {
      const trained = await state.d.getFirstAsync(
        'SELECT id FROM workouts WHERE mesocycle_week_id = ? LIMIT 1', [state.rows[state.total - 1].id],
      );
      if (trained) return false;
    }
    if (!(await mayAdd(userId))) return false;
    await extend(userId, state, keepBuildingNotes({ on: true, from: state.keep.from ?? state.total - 1, seen: state.keep.seen }));
    return true;
  } catch (e) {
    logError('keepBuilding.roll', e, { userId });
    return false;
  }
});
