/**
 * oneWorkoutBehind.realdb.test.js (QA, 27 Dec 2026): a block is a sequence of workouts. With a build week's workout still
 * to do, every surface names the week that workout belongs to, on real SQLite with the real plan, position and adviser.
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
jest.mock('expo-haptics', () => ({}));
jest.mock('react-native-safe-area-context', () => ({ SafeAreaView: () => null }));
jest.mock('../../store/useAppStore', () => ({ __esModule: true, default: () => ({}) }));
jest.mock('../../hooks/useProgressData', () => ({ __esModule: true, default: () => ({}) }));
jest.mock('../../components/ReadinessCards', () => () => null);
jest.mock('../../components/AnimatedEntrance', () => () => null);
jest.mock('../errorLog', () => ({ logError: jest.fn(), logWarn: jest.fn(), logInfo: jest.fn() }));

const {
  db, activatePlanWithBlock, copyPlanFromLibrary, getLibraryPlans, getRoutinesForPlan, getRoutineExercisesWithDetails,
  getMesocycleWeeks, getActiveBlock, getCurrentMesocycleWeek, setMesocycleWeekDeload,
} = require('../database');
const { seedExercisesIfNeeded } = require('../seedExercises');
const { seedRoutinesIfNeeded } = require('../seedRoutines');
const { getSessionWeeklyAllocation } = require('../sessionAdjustments');
const { getBlockAdvice, loadRecoveryChoice } = require('../blockAdvisor');
const { readBlockWeek, decisionWeekLine, engineRecoveryWeek, decideForWeek, ownDecisionBlockWeek } = require('../blockWeek');
const { blockProgress } = require('../trainDisplay');
const { resolveProgrammePosition } = require('../programmePosition');
const { owedWeekIdForRoutine } = require('../sessionStart');
const { readTrainingAsDrawn } = require('../coachOutput/readTrainingAsDrawn');
const { decisionAsDrawn, decisionNumbersLine } = require('../coachHomeCopy');
const { gatherWidgetInputs } = require('../widgets/writer');
const { runWeeklyCoach } = require('../weeklyCoach');
const { localWeekStartMs } = require('../dayKey');
const { blockReading } = require('../../screens/ConsistencyScreen');
const { reviewRecoveryLine } = require('../recoveryState');

const DAY = 86400000;
let conn;
beforeAll(async () => {
  conn = await db();
  await seedExercisesIfNeeded();
  await seedRoutinesIfNeeded('user-owb-seed');
});

/** A six week plan with today in calendar week `week`, every workout done up to `done` weeks and all but one of the next. */
async function person(userId, { week, done, partOfNext = true }) {
  const lib = (await getLibraryPlans()).find((p) => p.name === 'Aesthetic Upper Rotation');
  const copy = await copyPlanFromLibrary(lib.id, userId);
  const blockId = await activatePlanWithBlock(userId, copy.id, lib.name, { allowLearnedCarry: false });
  const d = new Date();
  d.setDate(d.getDate() - (week - 1) * 7 - 1);
  const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  await conn.runAsync('UPDATE mesocycles SET start_date = ? WHERE id = ?', [key, blockId]);
  const weeks = await getMesocycleWeeks(blockId);
  const routines = await getRoutinesForPlan(copy.id);
  for (const w of weeks) {
    const list = w.week_index <= done ? routines : w.week_index === done + 1 && partOfNext ? routines.slice(0, -1) : [];
    for (const r of list) {
      const at = Date.now() - 2 * DAY;
      await conn.runAsync(
        `INSERT INTO workouts (id, user_id, mesocycle_id, routine_id, mesocycle_week_id, started_at, ended_at, is_completed, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`, [`${w.id}-${r.id}`, userId, blockId, r.id, w.id, at, at, at, at]);
    }
  }
  return { blockId, planId: copy.id, weeks };
}

const checkin = (over = {}) => ({
  checkin: { weekStart: Date.now() - 7 * DAY, energyScore: 5, sorenessScore: 2, stressScore: 2, calsAdherence: 'hit', trainingPerformance: 'exceeded', jointPain: false },
  morningWeights: Array.from({ length: 35 }, (_, i) => ({ loggedAt: Date.now() - (34 - i) * DAY, weightKg: 85 })),
  sessionsCompleted: 4, sessionsPlanned: 4, prsThisWeek: 13, goalPhase: 'maint', weeksInPhase: 4,
  currentCalTarget: 2400, currentStepsTarget: 8000, bodyweightKg: 85, units: 'kg', blockWeekIndex: 5, blockAccumWeeks: 5, ...over,
});

/** What each surface says, from the functions its screen calls. */
async function surfaces(userId, { planId }) {
  const position = await resolveProgrammePosition(userId);
  const advice = await getBlockAdvice(userId, await getActiveBlock(userId), {}, { isPro: true });
  const at = await readBlockWeek(userId);
  const output = { ...runWeeklyCoach(checkin({ recoveryWeek: engineRecoveryWeek(at) })), weekStart: localWeekStartMs(), blockWeek: at };
  const live = await readTrainingAsDrawn(output, { userId, autonomy: 'collaborative' });
  let sets = 0;
  for (const r of await getRoutinesForPlan(planId)) {
    const exercises = await getRoutineExercisesWithDetails(r.id);
    const { allocation } = await getSessionWeeklyAllocation({ workout: { mesocycleWeekId: position.activeWeekId, routineId: r.id }, exercises });
    sets += exercises.reduce((a, x) => a + (allocation?.[x.exercise.id] ?? 0), 0);
  }
  return {
    advice, output, sets,
    train: blockProgress(advice.blockStatus).label,
    decision: decisionWeekLine('', at),
    coachTab: decisionNumbersLine(decisionAsDrawn(output, { autonomy: 'collaborative', live }), { suppressed: false }),
    widget: (await gatherWidgetInputs(userId)).nextSession.weekInBlock,
    consistency: blockReading({ position, currentMesoWeek: await getCurrentMesocycleWeek(userId) }),
    review: reviewRecoveryLine(position.recoveryState),
  };
}

test('one week 5 workout still to do in calendar week 6: every surface says week 5, with recovery next', async () => {
  const p = await person('owb-1', { week: 6, done: 4 });
  const s = await surfaces('owb-1', p);
  expect([s.train, s.decision]).toEqual(['Week 5 of 6', 'Week 5 of 6']);
  expect(s.widget).toEqual({ week: 5, total: 6 });
  expect(s.consistency).toMatchObject({ weekIndex: 5, recoveryWeek: false });
  expect(s.advice).toMatchObject({ action: 'continue', body: 'Push week, with your recovery week next.' });
  expect(s.advice.recoveryChoice ?? null).toBeNull(); // the choice would not save in the block's last calendar week
  expect(s.coachTab).toContain('Next week is your recovery week');
  expect(s.review).toMatch(/^Next is your recovery week/);
  expect(s.sets).toBeGreaterThan(20);
  // The workout Start opens is recorded to, and served from, that same week.
  const { nextSession } = await resolveProgrammePosition('owb-1');
  expect(await owedWeekIdForRoutine('owb-1', nextSession.routineId)).toBe(p.weeks[4].id);
});

test('with all of it done, calendar week 6 is the recovery week everywhere, and the workouts served are light', async () => {
  const p = await person('owb-2', { week: 6, done: 5, partOfNext: false });
  const s = await surfaces('owb-2', p);
  expect([s.train, s.decision]).toEqual(['Recovery week, week 6 of 6', 'Recovery week, week 6 of 6']);
  expect(s.widget).toEqual({ week: 6, total: 6 });
  expect(s.consistency).toMatchObject({ weekIndex: 6, recoveryWeek: true });
  expect(s.advice.action).toBe('in_recovery');
  expect(s.coachTab).toContain('This is your recovery week');
  const build = await surfaces('owb-1', { planId: (await require('../database').getActivePlan('owb-1')).id });
  expect(s.sets).toBeLessThan(build.sets * 0.7);
});

test.each([[6, 3, 4], [5, 3, 4]])('calendar week %i with weeks to %i done: week %i, and no surface speaks of a recovery week now or next', async (week, done, told) => {
  const id = `owb-3-${week}`;
  const s = await surfaces(id, await person(id, { week, done }));
  expect([s.train, s.decision]).toEqual([`Week ${told} of 6`, `Week ${told} of 6`]);
  expect(s.widget).toEqual({ week: told, total: 6 });
  expect(s.consistency).toMatchObject({ weekIndex: told, recoveryWeek: false });
  expect(s.coachTab).not.toMatch(/recovery week/i);
  expect(s.review).toBeNull();
  expect(JSON.stringify(s.output)).not.toMatch(/recovery week/i);
  expect(s.advice.action).toBe('continue');
  expect(s.advice.body).not.toMatch(/recovery week next|This is your recovery week/);
  // The choice about the recovery week waits for the workouts still to do, on Train and the decision as on Consistency.
  expect(s.advice.recoveryChoice ?? null).toBeNull();
  expect(await loadRecoveryChoice(id, {})).toBeNull();
});

test('the coach\'s decision itself is the same one: only the words about the week differ', () => {
  const strip = ({ generatedAt: _g, recoveryWeek: _r, recoveryWeekDue: _d, whyThisWeek: _w, primary, adjustments, ...rest }) => ({
    ...rest, primaryKey: primary?.domain ?? null, adjustments: { ...adjustments, training: { ...adjustments.training, note: null } },
  });
  const cases = [{}, { sessionsCompleted: 1 }, { goalPhase: 'mild_cut', weeksInPhase: 9 }, { consecutivePoorRecoveryWeeks: 3, weeksInPhase: 8, goalPhase: 'mild_cut' }];
  for (const over of cases) {
    const inputs = checkin({ ...over, nowMs: Date.now() });
    const said = ['next', 'now', 'later'].map((recoveryWeek) => runWeeklyCoach({ ...inputs, recoveryWeek }));
    expect(said.map((o) => o.volumeSignal > 0 || o.deloadSuggested)).toEqual([false, false, false]);
    expect(strip(said[1])).toEqual(strip(said[0]));
    expect(strip(said[2])).toEqual(strip(said[0]));
  }
});

test('the engine\'s count of the signs that a recovery week is due is the one the dates\' week gives', () => {
  const inputs = checkin({ consecutivePoorRecoveryWeeks: 3, weeksInPhase: 8, goalPhase: 'mild_cut', nowMs: Date.now() });
  const decide = (recoveryWeek) => runWeeklyCoach({ ...inputs, recoveryWeek });
  expect(decide('next').recoveryWeekDue).toBe(true);
  expect(decideForWeek(decide, 'later', 'next')).toMatchObject({ recoveryWeekDue: true, deloadSuggested: false });
  expect(decideForWeek(decide, 'next', 'now').recoveryWeekDue).toBe(false);
});

test('the reading never puts the coach\'s hold on or takes it off, in any week of the block', () => {
  const day = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return d.toISOString().slice(0, 10); };
  for (const deloadApplied of [false, true]) for (const early of [null, 3]) {
    const weeks = [1, 2, 3, 4, 5, 6].map((i) => ({ week_index: i, is_deload: i === 6 || i === early ? 1 : 0 }));
    for (let week = 1; week <= 6; week += 1) {
      const block = { id: 'b', startDate: day((week - 1) * 7 + 1), plannedWeeks: 6 };
      const dates = ownDecisionBlockWeek(block, weeks, Date.now(), null, deloadApplied);
      expect(dates.week).toBe(week);
      for (let at = 1; at <= week; at += 1) {
        const told = ownDecisionBlockWeek(block, weeks, Date.now(), { activeWeekIndex: at, recoveryWeek: 6, blockId: 'b' }, deloadApplied);
        expect(told.week).toBe(at);
        expect(!!engineRecoveryWeek(told)).toBe(!!engineRecoveryWeek(dates));
      }
    }
  }
});

test('the coach\'s early lighter week: Train says what the decision says', async () => {
  const p = await person('owb-4', { week: 3, done: 2, partOfNext: false });
  const before = await surfaces('owb-4', p);
  expect(before.advice.recoveryWeekLine ?? null).toBeNull();
  await setMesocycleWeekDeload(p.weeks[2].id);
  const s = await surfaces('owb-4', p);
  expect(s.coachTab).toContain('This is your recovery week');
  expect(s.advice.body).toBe('This is your recovery week. Workouts are lighter so everything can settle.');
  expect(s.advice.recoveryWeekLine).toBe(s.advice.body);
  expect([s.train, s.decision]).toEqual(['Week 3 of 6', 'Week 3 of 6']);
});
