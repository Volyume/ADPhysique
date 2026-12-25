/**
 * Does food synced from a tracker count at the weekly check-in?
 * The real database layer and the real engine: a synced week against the same week typed into Volyume.
 */
jest.mock('../../dbCrypto', () => {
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
    withTransactionAsync: async (fn) => { await fn(); },
    isInTransactionSync: () => false,
    closeAsync: async () => {},
  };
  return { openEncryptedDb: async () => ({ db: adapt, encrypted: true }), __raw: raw };
});
jest.mock('expo-sqlite');
jest.mock('../../sync', () => ({ scheduleSync: jest.fn() }));
jest.mock('../../notifications/standDown', () => ({ standDownMeal: jest.fn(() => Promise.resolve()) }));
jest.mock('../../errorLog', () => ({ logError: jest.fn(), logWarn: jest.fn(), logInfo: jest.fn() }));
jest.mock('../../engineTelemetry', () => ({ track: jest.fn(() => Promise.resolve()) }));

const dbm = require('../../database');
const food = require('../db');
const { __raw: raw } = require('../../dbCrypto');
const { groupSamples } = require('../trackerSync/grouping');
const { displayNameFor, syncRefFor } = require('../trackerSync/sources');
const { deriveCalsAdherence, finishedLoggedDays } = require('../../checkinDerive');
const { coachFoodAnswer, coachingIntake, isFullDayOfEntries } = require('../fullDays');
const { readRemainingToday } = require('../remainingToday');
const { proteinInsight } = require('../insights');
const { runWeeklyCoach, mapCalsAdherence } = require('../../weeklyCoach');

const TARGET = 2900;
const WEEK = ['2026-11-23', '2026-11-24', '2026-11-25', '2026-11-26', '2026-11-27', '2026-11-28', '2026-11-29'];
const MONDAY_AFTER = new Date(2026, 10, 30, 9, 0).getTime();
const SUNDAY_EARLY = new Date(2026, 10, 29, 7, 17).getTime();

beforeAll(async () => { await dbm.db(); });
afterEach(() => jest.restoreAllMocks());
const at = (ms) => jest.spyOn(Date, 'now').mockReturnValue(ms);
const setTarget = (u, kcal) => raw.prepare('INSERT INTO nutrition_targets (id, user_id, target_kcal) VALUES (?, ?, ?)').run(`t-${u}`, u, kcal);

let n = 0;
// A synced day as the sync writes it: the real grouping of one health-store record, then reconcile's row shape.
async function syncDay(u, day, { kcal, proteinG = null, carbsG = null, fatG = null }) {
  n += 1;
  const [group] = groupSamples([{
    id: `s${n}`, tracker: 'cronometer', entry_date: day, start_ms: new Date(`${day}T00:00:00`).getTime(),
    kcal, protein_g: proteinG, carbs_g: carbsG, fat_g: fatG, meal_type: null, name: null,
  }]);
  await food.logFoodEntries(u, [{
    entryDate: day, mealSlot: 'meal_1', foodRef: syncRefFor('cronometer'), quantityG: 0,
    kcal: Math.round(group.kcal), proteinG: group.proteinG ?? 0, carbsG: group.carbsG ?? 0, fatG: group.fatG ?? 0,
    fibreG: null, isPlanned: false, eatenAt: null, note: displayNameFor(group),
  }], { keepUntimed: true, telemetry: false, ids: [`sync-${n}`] });
}
async function typeDay(u, day, { kcal, proteinG = 0, carbsG = 0, fatG = 0 }) {
  await food.logFoodEntries(u, [{
    entryDate: day, mealSlot: 'meal_1', foodRef: 'quick:adhoc', quantityG: 0, kcal, proteinG, carbsG, fatG,
  }], { telemetry: false });
}

const DAY_MS = 86400000;
const WEIGHTS = Array.from({ length: 35 }, (_, i) => ({ weightKg: 80, loggedAt: MONDAY_AFTER - (34 - i) * DAY_MS }));
// Everything the check-in and the coach make of one user's week of food.
async function readWeek(u) {
  const rollups = await food.getRollupsForRange(u, WEEK[0], WEEK[6]);
  const summary = await food.getRecentIntakeSummary(u, WEEK[6]);
  const stored = deriveCalsAdherence({ rollups, targetKcal: TARGET });
  const answer = coachFoodAnswer(stored, summary, TARGET);
  const out = runWeeklyCoach({
    nowMs: MONDAY_AFTER, goalPhase: 'mild_bulk', morningWeights: WEIGHTS, sessionsCompleted: 4, sessionsPlanned: 4,
    weeksInPhase: 8, consecutiveOffTargetWeeks: 3, lastCalAdjustmentWeeksAgo: 99, currentCalTarget: TARGET,
    currentMaintenanceKcal: 2700, bodyweightKg: 80, sex: 'male',
    checkin: { energyScore: 4, sorenessScore: 2, calsAdherence: mapCalsAdherence(answer.answer, answer.avgKcal, TARGET) },
    recentIntakeAvgKcal: summary.avgKcal, recentIntakeDaysLogged: summary.daysLogged,
    fullDayIntakeAvgKcal: coachingIntake(summary).avgKcal, fullDaysLogged: coachingIntake(summary).daysLogged,
  });
  return {
    days: rollups.map((r) => [r.entry_date, r.kcal_total, r.protein_g, r.carbs_g, r.fat_g]),
    summary, stored, answer,
    decision: { adjustments: out.adjustments, held: out.heldDecisions.map((h) => h.type), coverage: out.context.nutrition.coverage },
  };
}

test.each([
  ['on target', 2900, 'yes'],
  ['well under target', 2300, 'no'],
])('seven synced days %s are read exactly as the same figures typed into Volyume', async (label, kcal, stored) => {
  at(MONDAY_AFTER);
  const [synced, typed] = [`synced-${kcal}`, `typed-${kcal}`];
  const figures = { kcal, proteinG: 160, carbsG: 330, fatG: 80 };
  for (const u of [synced, typed]) setTarget(u, TARGET);
  for (const d of WEEK) {
    await syncDay(synced, d, figures);
    await typeDay(typed, d, figures);
  }
  const a = await readWeek(synced);
  expect(a.summary).toMatchObject({ daysLogged: 7, avgKcal: kcal, full: { daysLogged: 7, avgKcal: kcal } });
  expect(a.stored).toBe(stored);
  expect(a).toEqual(await readWeek(typed));
});

test('calories-only synced days count their calories, and the weekly decision matches the week with macros', async () => {
  at(MONDAY_AFTER);
  for (const u of ['kcal-only', 'with-macros']) setTarget(u, TARGET);
  for (const d of WEEK) {
    await syncDay('kcal-only', d, { kcal: 2900 });
    await syncDay('with-macros', d, { kcal: 2900, proteinG: 160, carbsG: 330, fatG: 80 });
  }
  const a = await readWeek('kcal-only');
  const b = await readWeek('with-macros');
  expect(a.summary).toEqual(b.summary);
  expect(a.stored).toBe('yes');
  expect(a.decision).toEqual(b.decision);
});

test("today's part-synced total is not a full day, and the coach's reading of the week ignores it", async () => {
  at(SUNDAY_EARLY);
  setTarget('partial', 4460);
  for (const d of WEEK.slice(1, 6)) await syncDay('partial', d, { kcal: 4460, proteinG: 200, carbsG: 500, fatG: 120 });
  await syncDay('partial', WEEK[6], { kcal: 1781, proteinG: 133, carbsG: 254, fatG: 27 });
  const summary = await food.getRecentIntakeSummary('partial');
  expect(summary.full).toMatchObject({ avgKcal: 4460, daysLogged: 5 });
  // Even where the check-in's own stored answer is "no", the coach checks it against the full days.
  expect(coachFoodAnswer('no', summary, 4460)).toEqual({ answer: 'yes', avgKcal: 4460 });
});

test('a synced row and Volyume food on the same day are both counted', async () => {
  at(MONDAY_AFTER);
  await syncDay('both', WEEK[0], { kcal: 2000, proteinG: 100, carbsG: 200, fatG: 60 });
  await typeDay('both', WEEK[0], { kcal: 500, proteinG: 40, carbsG: 40, fatG: 10 });
  expect(await food.getRollupForDay('both', WEEK[0])).toMatchObject({ kcal_total: 2500, protein_g: 140, entries_count: 2 });
});

// Founder rulings 2026-12-25.
test('one synced entry under 60% of target makes a full day, with or without a target; Volyume food does not', async () => {
  at(MONDAY_AFTER);
  setTarget('low-synced', 4460);
  setTarget('low-typed', 4460);
  await syncDay('low-synced', WEEK[0], { kcal: 900 });
  await syncDay('no-target', WEEK[0], { kcal: 900 });
  await typeDay('low-typed', WEEK[0], { kcal: 900 });
  await typeDay('no-target-typed', WEEK[0], { kcal: 900 });
  const full = async (u) => (await food.getRecentIntakeSummary(u, WEEK[6])).full;
  expect(await full('low-synced')).toMatchObject({ daysLogged: 1, avgKcal: 900 });
  expect(await full('no-target')).toMatchObject({ daysLogged: 1, avgKcal: 900 });
  expect(await full('low-typed')).toMatchObject({ daysLogged: 0 });
  expect(await full('no-target-typed')).toMatchObject({ daysLogged: 0 });
  // The diary's "Part logged" note reads the entries on screen the same way.
  const entries = await food.getFoodEntriesForDay('low-synced', WEEK[0]);
  expect(isFullDayOfEntries(WEEK[0], entries, { targetKcal: 4460, todayKey: WEEK[1] })).toBe(true);
});

test('a removed synced entry no longer makes its day full', async () => {
  at(MONDAY_AFTER);
  setTarget('removed', 4460);
  await syncDay('removed', WEEK[0], { kcal: 900 });
  await food.deleteFoodEntry(`sync-${n}`, 'removed');
  await typeDay('removed', WEEK[0], { kcal: 500 });
  expect((await food.getRecentIntakeSummary('removed', WEEK[6])).full.daysLogged).toBe(0);
});

test("the check-in pre-fill ignores today's part-synced day", async () => {
  at(SUNDAY_EARLY);
  for (const d of WEEK.slice(0, 6)) await syncDay('prefill', d, { kcal: 4460 });
  await syncDay('prefill', WEEK[6], { kcal: 1781 });
  const rollups = await food.getRollupsForRange('prefill', WEEK[0], WEEK[6]);
  expect(finishedLoggedDays(rollups)).toHaveLength(6);
  expect(deriveCalsAdherence({ rollups, targetKcal: 4460 })).toBe('yes');
});

test('calories-only synced food reads as protein unknown, not none', async () => {
  at(MONDAY_AFTER);
  setTarget('unknown', 2900);
  for (const d of WEEK.slice(0, 4)) await syncDay('unknown', d, { kcal: 2900, proteinG: 160, carbsG: 300, fatG: 80 });
  for (const d of WEEK.slice(4, 7)) await syncDay('unknown', d, { kcal: 900 });
  const rollups = await food.getRollupsForRange('unknown', WEEK[0], WEEK[6]);
  expect(rollups.map((r) => r.calories_only_ref)).toEqual([null, null, null, null, ...Array(3).fill('quick:sync:cronometer')]);
  expect((await food.getRollupForDay('unknown', WEEK[6])).calories_only_ref).toBe('quick:sync:cronometer');
  expect((await food.getRollupForDay('unknown', WEEK[0])).calories_only_ref).toBeNull();
  // Newly full low days do not drag the protein reading: they are left out of it.
  expect(proteinInsight({ rollups, targetProteinG: 160 }).headline)
    .toBe('Protein was close to target on 4 of your last 4 days with macros.');
  const today = await readRemainingToday({ userId: 'unknown', dayKey: WEEK[6] });
  expect(today.proteinNotSentBy).toBe('Cronometer');
  expect(await readRemainingToday({ userId: 'unknown', dayKey: WEEK[0] })).not.toHaveProperty('proteinNotSentBy');
});

test('a synced row whose sync recorded every macro as zero is known, not unknown', async () => {
  at(MONDAY_AFTER);
  await syncDay('zeros', WEEK[0], { kcal: 100, proteinG: 0, carbsG: 0, fatG: 0 });
  raw.prepare(`INSERT INTO tracker_links (user_id, group_key, tracker, entry_date, entry_id, kcal, macros_known, updated_at)
    VALUES ('zeros', 'g', 'cronometer', ?, ?, 100, 1, 1)`).run(WEEK[0], `sync-${n}`);
  expect((await food.getRollupForDay('zeros', WEEK[0])).calories_only_ref).toBeNull();
});
