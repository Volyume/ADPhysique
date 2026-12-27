/**
 * keepBuilding.realdb.test.js (founder order, 26 Dec 2026): "Keep building" and "Take recovery week" on real SQLite,
 * through the real init path, the real plans, the real logger allocation and the real block adviser.
 *
 * Pins: the default is unchanged; an added week is the Push week again, set for set; the choice stands week after week;
 * recovery is always the last week; every reader of the block sees the same week; restrictions win; the next block is
 * the plan's own length again.
 */
jest.mock('../dbCrypto', () => {
  const { DatabaseSync } = require('node:sqlite');
  const raw = new DatabaseSync(':memory:');
  const adapt = {
    execAsync: async (sql) => raw.exec(sql),
    getAllAsync: async (sql, params = []) => raw.prepare(sql).all(...params),
    getFirstAsync: async (sql, params = []) => raw.prepare(sql).get(...params) ?? null,
    runAsync: async (sql, params = []) => {
      const r = raw.prepare(sql).run(...params);
      return { changes: Number(r.changes ?? 0), lastInsertRowId: Number(r.lastInsertRowid ?? 0) };
    },
    withTransactionAsync: async (fn) => {
      raw.exec('BEGIN');
      try { await fn(); raw.exec('COMMIT'); } catch (e) { raw.exec('ROLLBACK'); throw e; }
    },
    isInTransactionSync: () => raw.isTransaction,
    closeAsync: async () => {},
  };
  return { openEncryptedDb: async () => ({ db: adapt, encrypted: true }), __raw: raw };
});
jest.mock('expo-sqlite');
jest.mock('../sync', () => ({ scheduleSync: () => {} }));
jest.mock('../notifications/scheduler', () => ({ scheduleBlockReadyForActiveBlock: jest.fn(async () => {}) }));
jest.mock('../errorLog', () => ({ logError: jest.fn(), logWarn: jest.fn(), logInfo: jest.fn() }));

const { logError } = require('../errorLog');
const {
  db, activatePlanWithBlock, copyPlanFromLibrary, getLibraryPlans, getProgrammePlanFacts,
  getRoutinesForPlan, getRoutineExercisesWithDetails, getMesocycleWeeks, getCurrentMesocycleWeek, getNextMesocycleWeek,
  getActiveBlock, getActivePlan, raiseEdPatternFlag, insertMesocycleWeekFromCloud, insertMesocycleFromCloud, rebuildPlanKeepingBlockV2, getPlannedMuscleVolumeForBlock,
} = require('../database');
const { seedExercisesIfNeeded } = require('../seedExercises');
const { seedRoutinesIfNeeded, LIBRARY_PLANS, AUTHORED_PRIVATE_PLAN_ENTRY } = require('../seedRoutines');
const { getSessionWeeklyAllocation } = require('../sessionAdjustments');
const { keepBuilding, takeRecoveryWeek, rollKeepBuilding } = require('../keepBuilding');
const { loadRecoveryChoice } = require('../blockAdvisor');
const { decisionBlockWeek, blockWeekFacts, decisionWeekLine } = require('../blockWeek');
const { blockProgress } = require('../trainDisplay');
const { resolveProgrammePosition } = require('../programmePosition');

const NAME = 'Mens Physique Off Season';
let conn;
beforeAll(async () => {
  conn = await db();
  await seedExercisesIfNeeded();
  LIBRARY_PLANS.push(AUTHORED_PRIVATE_PLAN_ENTRY);
  await seedRoutinesIfNeeded('user-kb-seed');
});
beforeEach(() => logError.mockClear());
afterEach(() => expect(logError).not.toHaveBeenCalled());

const dayKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
/** Move the block so today is in week `week` (its second day), with every workout of the weeks before it done. */
async function atWeek(blockId, week) {
  const d = new Date();
  d.setDate(d.getDate() - (week - 1) * 7 - 1);
  await conn.runAsync('UPDATE mesocycles SET start_date = ? WHERE id = ?', [dayKey(d), blockId]);
  const { user_id: userId } = await conn.getFirstAsync('SELECT user_id FROM mesocycles WHERE id = ?', [blockId]);
  const { id: planId } = await getActivePlan(userId);
  await conn.runAsync('DELETE FROM workouts WHERE mesocycle_id = ?', [blockId]);
  for (const w of (await getMesocycleWeeks(blockId)).filter((x) => x.week_index < week)) {
    for (const r of await getRoutinesForPlan(planId)) {
      const at = d.getTime() + (w.week_index - 1) * 7 * 86400000;
      await conn.runAsync(
        `INSERT INTO workouts (id, user_id, mesocycle_id, routine_id, mesocycle_week_id, started_at, ended_at, is_completed, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`, [`${w.id}-${r.id}`, userId, blockId, r.id, w.id, at, at, at, at]);
    }
  }
}
async function start(userId, name = NAME) {
  const lib = (await getLibraryPlans()).find((p) => p.name === name);
  const copy = await copyPlanFromLibrary(lib.id, userId);
  const blockId = await activatePlanWithBlock(userId, copy.id, name, { allowLearnedCarry: false });
  return { blockId, planId: copy.id };
}
const weekSets = async (blockId) => {
  const rows = await getPlannedMuscleVolumeForBlock(blockId);
  const n = (await getMesocycleWeeks(blockId)).length;
  return Array.from({ length: n }, (_, i) => rows.filter((r) => r.week_index === i + 1).reduce((a, r) => a + r.planned_sets, 0));
};
const flags = async (blockId) => (await getMesocycleWeeks(blockId)).map((w) => Number(w.is_deload));
async function served(planId, week) {
  let total = 0;
  for (const routine of await getRoutinesForPlan(planId)) {
    const rows = await getRoutineExercisesWithDetails(routine.id);
    const { allocation } = await getSessionWeeklyAllocation({ workout: { mesocycleWeekId: week.id, routineId: routine.id }, exercises: rows });
    total += rows.reduce((a, r) => a + (allocation?.[r.exercise.id] ?? 0), 0);
  }
  return total;
}
async function decisionWeek(userId) {
  const block = await getActiveBlock(userId);
  return decisionBlockWeek(block, await getMesocycleWeeks(block.id), Date.now());
}

describe('the owner\'s plan, week 7 of 8', () => {
  const U = 'user-kb-owner';
  let blockId; let planId; let before;
  beforeAll(async () => { ({ blockId, planId } = await start(U)); await atWeek(blockId, 7); before = await weekSets(blockId); });

  test('nothing chosen: the plan stands, recovery is week 8, and nothing is laid by opening a screen', async () => {
    expect(await rollKeepBuilding(U)).toBe(false);
    expect(await weekSets(blockId)).toEqual([71, 80, 93, 93, 93, 93, 93, 47]);
    expect(await flags(blockId)).toEqual([0, 0, 0, 0, 0, 0, 0, 1]);
    expect(await decisionWeek(U)).toEqual({ week: 7, total: 8, recovery: 'next' });
    expect(await loadRecoveryChoice(U, {})).toMatchObject({
      standing: false, keep: true, take: false,
      line: 'Push week, with your recovery week next. You can take it as planned or keep building.',
    });
  });

  test('the decision names the week Train names', async () => {
    const at = await decisionWeek(U);
    const train = blockProgress(blockWeekFacts(await getActiveBlock(U))).label;
    expect(train).toBe('Week 7 of 8');
    expect(decisionWeekLine('Week 4 \u00b7 Build muscle (lean gain)', at)).toBe(`${train} \u00b7 Build muscle (lean gain)`);
  });

  test('Keep building: next week is a build week at the Push week\'s sets, and recovery is still the last week', async () => {
    expect(await keepBuilding(U)).toBe(true);
    expect(await weekSets(blockId)).toEqual([71, 80, 93, 93, 93, 93, 93, 93, 47]);
    expect(await flags(blockId)).toEqual([0, 0, 0, 0, 0, 0, 0, 0, 1]);
    const meso = await conn.getFirstAsync('SELECT * FROM mesocycles WHERE id = ?', [blockId]);
    expect([meso.planned_weeks, meso.duration_weeks, meso.deload_week]).toEqual([9, 9, 9]);
    expect(JSON.parse(meso.rir_ladder)).toEqual([2, 2, 1, 1, 1, 1, 1, 1, 3]);
    const facts = await getProgrammePlanFacts(planId);
    expect(facts.authored.run.phases).toEqual(['ramp1', 'ramp2', 'growth', 'growth', 'growth', 'growth', 'growth', 'growth', 'reduction']);
    // What the logger serves, not only what is planned.
    const weeks = await getMesocycleWeeks(blockId);
    expect(await served(planId, weeks[7])).toBe(93);
    expect(await served(planId, weeks[8])).toBe(47);
    expect(await decisionWeek(U)).toEqual({ week: 7, total: 9, recovery: null });
    expect(await getNextMesocycleWeek((await getCurrentMesocycleWeek(U)).id)).toMatchObject({ week_index: 8, is_deload: 0 });
    expect((await resolveProgrammePosition(U)).recoveryWeek).toBe(9);
    expect(await loadRecoveryChoice(U, {})).toMatchObject({ standing: true, take: true, keep: false, line: 'Building on until you take a recovery week.' });
  });

  test('the choice stands: each new week lays the next build week without asking', async () => {
    for (const week of [8, 9, 10, 11]) {
      await atWeek(blockId, week);
      expect(await rollKeepBuilding(U)).toBe(true);
      expect(await rollKeepBuilding(U)).toBe(false);
      expect(await decisionWeek(U)).toEqual({ week, total: week + 2, recovery: null });
      expect((await loadRecoveryChoice(U, {})).reminder).toBe(false);
    }
    expect((await weekSets(blockId)).slice(-3)).toEqual([93, 93, 47]);
  });

  test('after four added build weeks the coach raises recovery once, and not again for four more', async () => {
    await atWeek(blockId, 12);
    await rollKeepBuilding(U);
    expect(await loadRecoveryChoice(U, {})).toMatchObject({
      reminder: true, keep: true, take: true,
      line: 'Your block has run 11 weeks without a recovery week. Your coach suggests taking one soon.',
    });
    expect(await keepBuilding(U)).toBe(true);
    expect(await loadRecoveryChoice(U, {})).toMatchObject({ reminder: false, keep: false });
    for (const [week, reminder] of [[13, false], [15, false], [16, true]]) {
      await atWeek(blockId, week);
      while (await rollKeepBuilding(U)) { /* a week at a time */ }
      expect((await loadRecoveryChoice(U, {})).reminder).toBe(reminder);
    }
  });

  test('Take recovery week: next week is the recovery week and the block ends with it', async () => {
    expect(await takeRecoveryWeek(U)).toBe(true);
    expect(await decisionWeek(U)).toEqual({ week: 16, total: 17, recovery: 'next' });
    const sets = await weekSets(blockId);
    expect(sets).toHaveLength(17);
    expect(sets.slice(-2)).toEqual([93, 47]);
    const weeks = await getMesocycleWeeks(blockId);
    expect(weeks[16]).toMatchObject({ is_deload: 1, rir_target: 3 });
    expect(await served(planId, weeks[16])).toBe(47);
    const current = await getCurrentMesocycleWeek(U);
    expect(current).toMatchObject({ weekIndex: 16, plannedWeeks: 17, keepBuilding: { on: false, from: 7 } });
    expect(await rollKeepBuilding(U)).toBe(false);
    // Changed their mind: the week left over is used again, never a second row for the same week.
    expect(await keepBuilding(U)).toBe(true);
    const all = await conn.getAllAsync('SELECT week_index FROM mesocycle_weeks WHERE mesocycle_id = ?', [blockId]);
    expect(new Set(all.map((w) => w.week_index)).size).toBe(all.length);
    expect((await weekSets(blockId)).slice(-3)).toEqual([93, 93, 47]);
  });

  test('a finished block is not started again', async () => {
    await atWeek(blockId, 30);
    expect(await rollKeepBuilding(U)).toBe(false);
    expect((await getCurrentMesocycleWeek(U)).awaitingDecision).toBe(true);
    expect(await loadRecoveryChoice(U, {})).toBeNull();
  });

  test('the next block is the plan\'s own eight weeks again', async () => {
    const next = await activatePlanWithBlock(U, planId, NAME, { allowLearnedCarry: false });
    expect(await weekSets(next)).toEqual([93, 93, 93, 93, 93, 93, 93, 47]);
    expect(before).toEqual([71, 80, 93, 93, 93, 93, 93, 47]);
  });
});

test('a six week template block works the same way', async () => {
  const U = 'user-kb-template';
  const { blockId } = await start(U, 'Aesthetic Upper Rotation');
  const before = await weekSets(blockId);
  await atWeek(blockId, 5);
  expect(await keepBuilding(U)).toBe(true);
  expect(await weekSets(blockId)).toEqual([...before.slice(0, 5), before[4], before[5]]);
  expect(await takeRecoveryWeek(U)).toBe(true);
  expect(await weekSets(blockId)).toEqual(before);
  const meso = await conn.getFirstAsync('SELECT planned_weeks, rir_ladder FROM mesocycles WHERE id = ?', [blockId]);
  expect(meso.planned_weeks).toBe(6);
  expect(JSON.parse(meso.rir_ladder)).toEqual([3, 2, 2, 1, 1, 4]);
});

test('inside the recovery week nothing can be added, and earlier weeks offer nothing', async () => {
  const U = 'user-kb-now';
  const { blockId } = await start(U);
  await atWeek(blockId, 8);
  expect(await keepBuilding(U)).toBe(false);
  expect(await takeRecoveryWeek(U)).toBe(false);
  await atWeek(blockId, 4);
  expect(await loadRecoveryChoice(U, {})).toBeNull();
});

test('a plan the planner built, rebuilt after Keep building: the added week keeps the Push week\'s sets', async () => {
  const U = 'user-kb-planner';
  const { blockId, planId } = await start(U, 'Aesthetic Upper Rotation');
  const facts = (chest) => ({ version: 2, kind: 'library', roles: { chest: 'standard' }, rirLadder: [3, 2, 2, 1, 1, 4], weeklyTargets: { chest } });
  const rebuild = (chest) => rebuildPlanKeepingBlockV2(U, { mode: 'in_place', programmeId: planId, routines: [], buildFacts: () => facts(chest), weeklyTargets: { chest } });
  const chestSets = async () => (await getPlannedMuscleVolumeForBlock(blockId)).filter((r) => r.muscle === 'chest')
    .sort((a, b) => a.week_index - b.week_index).map((r) => r.planned_sets);
  await rebuild([8, 9, 10, 11, 12, 6]);
  await atWeek(blockId, 5);
  await keepBuilding(U);
  expect(await chestSets()).toEqual([8, 9, 10, 11, 12, 12, 6]);
  expect(await getProgrammePlanFacts(planId)).toMatchObject({ weeklyTargets: { chest: [8, 9, 10, 11, 12, 12, 6] }, rirLadder: [3, 2, 2, 1, 1, 1, 4] });
  await rebuild([9, 10, 11, 12, 14, 7]);
  expect((await chestSets()).slice(4)).toEqual([14, 14, 7]);
  expect(await flags(blockId)).toEqual([0, 0, 0, 0, 0, 0, 1]);
});

test('an older cloud copy of the block cannot shorten it again', async () => {
  const U = 'user-kb-echo';
  const { blockId } = await start(U);
  await atWeek(blockId, 7);
  const old = await conn.getFirstAsync('SELECT * FROM mesocycles WHERE id = ?', [blockId]);
  const oldWeeks = await conn.getAllAsync('SELECT * FROM mesocycle_weeks WHERE mesocycle_id = ?', [blockId]);
  const iso = (ms) => new Date(ms - 1000).toISOString();
  await keepBuilding(U);
  await insertMesocycleFromCloud(U, { ...old, is_active: true, updated_at: iso(old.updated_at), created_at: iso(old.created_at) });
  for (const w of oldWeeks) await insertMesocycleWeekFromCloud({ id: w.id, mesocycle_id: blockId, week_number: w.week_index, is_deload: !!w.is_deload, notes: null, updated_at: iso(w.updated_at) });
  expect(await decisionWeek(U)).toEqual({ week: 7, total: 9, recovery: null });
  expect(await flags(blockId)).toEqual([0, 0, 0, 0, 0, 0, 0, 0, 1]);
});

test('several screens asking at once lay one week, not one each', async () => {
  const U = 'user-kb-race';
  const { blockId } = await start(U);
  await atWeek(blockId, 7);
  await keepBuilding(U);
  await atWeek(blockId, 8);
  expect(await Promise.all([rollKeepBuilding(U), rollKeepBuilding(U), rollKeepBuilding(U)])).toEqual([true, false, false]);
  const all = await conn.getAllAsync('SELECT week_index FROM mesocycle_weeks WHERE mesocycle_id = ? ORDER BY week_index', [blockId]);
  expect(all.map((w) => w.week_index)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  expect(await weekSets(blockId)).toEqual([71, 80, 93, 93, 93, 93, 93, 93, 93, 47]);
});

test('restrictions win: with an open eating-pattern flag no build week is offered or added', async () => {
  const U = 'user-kb-flag';
  const { blockId } = await start(U);
  await atWeek(blockId, 7);
  await keepBuilding(U);
  await raiseEdPatternFlag(U, { reason: 'test', signals: {} });
  await atWeek(blockId, 8);
  expect(await rollKeepBuilding(U)).toBe(false);
  expect(await decisionWeek(U)).toEqual({ week: 8, total: 9, recovery: 'next' });
  expect(await loadRecoveryChoice(U, {})).toMatchObject({ keep: false });
  expect(await keepBuilding(U)).toBe(false);
});

test('the choice comes back from the cloud with the week it is kept on', async () => {
  const U = 'user-kb-cloud';
  const { blockId } = await start(U);
  await atWeek(blockId, 7);
  const last = (await getMesocycleWeeks(blockId))[7];
  await insertMesocycleWeekFromCloud({
    id: last.id, mesocycle_id: blockId, week_number: 8, is_deload: true,
    notes: '{"keepBuilding":true,"from":7,"seen":0}', updated_at: new Date(Date.now() + 1000).toISOString(),
  });
  expect(await rollKeepBuilding(U)).toBe(true);
  expect(await decisionWeek(U)).toEqual({ week: 7, total: 9, recovery: null });
});
