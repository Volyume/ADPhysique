/**
 * RELEASE AUDIT 4.3.0, area S2 (resilience): questions 2, 3, 7, 8, 10, against a REAL SQLite (node:sqlite) through the
 * REAL database.js, food/db.js and bulkEntryOps. Only the edges are stood in for (cloud sync, telemetry, scheduler).
 *
 * Each test title says PASS or FAULT. A FAULT test asserts the CURRENT (faulty) behaviour so the suite stays green and the
 * defect stays pinned; when the source is repaired, flip the assertion.
 *
 *  Q2  PASS   a kill before Finish leaves a resumable incomplete workout whose sets are all on disk; Finish is one UPDATE;
 *             a retried Finish does not duplicate anything.
 *  Q2  PASS   the ended-early finish (workout + session resolution) is one transaction: a failure leaves the workout open.
 *  Q3  FAULT  nothing at the data layer stops a second identical Log set / Save weigh-in / Save check-in (concurrent calls
 *             both insert). The screens guard with React state (`saving`, `busy`), not a ref (except Finish).
 *  Q3  FAULT  saveWeeklyCheckin is select-then-insert outside a transaction and weekly_checkins has no UNIQUE(user, week):
 *             two overlapping saves leave two rows for one week.
 *  Q3  FIXED  Copy yesterday / Copy from another day now has an in-flight guard on the screen (copyingRef); the data
 *             layer still has no idempotency of its own, so the guard is what stops a double tap doubling the day.
 *  Q7  PASS   a session started before midnight and finished after it lands on its START day and week, and the week count stays right.
 *  Q7  FAULT  updateWorkout stores a negative duration unchallenged (clock set back).
 *  Q8  PASS   a failed SQLite write rejects (is not swallowed) at createWorkoutSet, logFoodEntry and the finish; nothing partial.
 *  Q10 PASS   delete then Undo restores the day's total; double delete and double Undo are harmless; an edit that moves an
 *             entry across the day boundary recomputes BOTH days.
 */
const mockState = { realTx: false, inTx: false, failSqlLike: null };

jest.mock('../dbCrypto', () => {
  const { DatabaseSync } = require('node:sqlite');
  const raw = new DatabaseSync(':memory:');
  const adapt = {
    execAsync: async (sql) => raw.exec(sql),
    getAllAsync: async (sql, params = []) => raw.prepare(sql).all(...params),
    getFirstAsync: async (sql, params = []) => raw.prepare(sql).get(...params) ?? null,
    runAsync: async (sql, params = []) => {
      if (mockState.failSqlLike && mockState.failSqlLike.test(sql)) {
        const e = new Error('database or disk is full');
        e.code = 'ERR_SQLITE_ERROR';
        throw e;
      }
      const r = raw.prepare(sql).run(...params);
      return { changes: Number(r.changes ?? 0), lastInsertRowId: Number(r.lastInsertRowid ?? 0) };
    },
    withTransactionAsync: async (fn) => {
      if (!mockState.realTx) { await fn(); return; }
      raw.exec('BEGIN');
      mockState.inTx = true;
      try {
        await fn();
        raw.exec('COMMIT');
      } catch (e) {
        raw.exec('ROLLBACK');
        throw e;
      } finally {
        mockState.inTx = false;
      }
    },
    isInTransactionSync: () => mockState.inTx,
    closeAsync: async () => {},
  };
  return { openEncryptedDb: async () => ({ db: adapt, encrypted: true }), __raw: raw };
});
jest.mock('expo-sqlite');
jest.mock('../sync', () => ({
  scheduleSync: jest.fn(),
  syncAll: jest.fn(() => Promise.resolve()),
  cancelScheduledSync: jest.fn(),
}));
jest.mock('../errorLog', () => ({ logError: jest.fn(), logWarn: jest.fn(), logInfo: jest.fn() }));
jest.mock('../engineTelemetry', () => ({ track: jest.fn(() => Promise.resolve()) }));
jest.mock('../telemetry/firsts', () => ({ trackFirst: jest.fn(() => Promise.resolve()) }));
jest.mock('../notifications/standDown', () => ({
  standDownMeal: jest.fn(() => Promise.resolve(false)),
  standDownCheckin: jest.fn(() => Promise.resolve(false)),
  standDownTraining: jest.fn(() => Promise.resolve(false)),
}));
jest.mock('../notifications/scheduler', () => ({
  schedulePlannedMealConfirm: () => Promise.resolve(),
  relayMealRemindersFromPrefs: () => Promise.resolve(),
}));

const dbm = require('../database');
const food = require('../food/db');
const bulk = require('../food/bulkEntryOps');
const { __raw: raw } = require('../dbCrypto');

const U = 'u-s2';
const one = (sql, ...p) => raw.prepare(sql).get(...p);
const all = (sql, ...p) => raw.prepare(sql).all(...p);

beforeAll(async () => {
  await dbm.db();
  mockState.realTx = true;
});
afterEach(() => { mockState.failSqlLike = null; });

const setInput = (workoutId, over = {}) => ({
  userId: U, workoutId, exerciseId: 'ex-1', setNumber: 1, setType: 'straight', actualReps: 8, weight: 100, ...over,
});

describe('Q2 Finish: kill, retry, atomicity', () => {
  test('PASS: killed before Finish, the workout is open and resumable and every logged set is on disk', async () => {
    const w = await dbm.createWorkout(U);
    await dbm.createWorkoutSet(setInput(w.id ?? w, { setNumber: 1 }));
    const wid = w.id ?? w;
    await dbm.createWorkoutSet(setInput(wid, { setNumber: 2 }));
    await dbm.createWorkoutSet(setInput(wid, { setNumber: 3 }));
    const row = one('SELECT is_completed, ended_at FROM workouts WHERE id = ?', wid);
    expect(row.is_completed).toBe(0);
    expect(all('SELECT id FROM workout_sets WHERE workout_id = ?', wid)).toHaveLength(3);
    // it is invisible to the "finished" week count until Finish
    const wk = await dbm.getWeeklySessionStats(U, Date.now() - 7 * 86400000);
    expect(wk.finished).toBe(0);
  });

  test('PASS: Finish is a single UPDATE (completion, totals, end time together); a retried Finish duplicates nothing', async () => {
    const wid = (await dbm.createWorkout(U)).id;
    await dbm.createWorkoutSet(setInput(wid));
    const finish = { endedAt: Date.now(), durationMinutes: 45, isCompleted: true, name: 'Push', setCount: 1, totalVolume: 800 };
    await dbm.updateWorkout(wid, finish);
    await dbm.updateWorkout(wid, finish); // the "Could not finish, tap again" retry, or a double tap that slipped through
    const r = one('SELECT * FROM workouts WHERE id = ?', wid);
    expect(r.is_completed).toBe(1);
    expect(r.set_count).toBe(1);
    expect(r.total_volume).toBe(800);
    expect(all('SELECT id FROM workouts WHERE id = ?', wid)).toHaveLength(1);
    expect(all('SELECT id FROM workout_sets WHERE workout_id = ?', wid)).toHaveLength(1);
  });

  test('PASS: ended-early finish is one transaction; a failing resolution write leaves the workout open and no resolution', async () => {
    const wid = (await dbm.createWorkout(U)).id;
    await dbm.createWorkoutSet(setInput(wid));
    raw.prepare('UPDATE workouts SET routine_id = ?, mesocycle_week_id = ? WHERE id = ?').run('r-1', 'mw-1', wid);
    mockState.failSqlLike = /INSERT INTO session_resolutions/;
    await expect(dbm.finishWorkoutWithSessionResolution(
      wid,
      { endedAt: Date.now(), durationMinutes: 10, isCompleted: true, setCount: 1, totalVolume: 800 },
      U,
      { mesocycleWeekId: 'mw-1', routineId: 'r-1', mesocycleId: null, resolution: 'ended_early', workoutId: wid },
    )).rejects.toThrow(/disk is full/);
    mockState.failSqlLike = null;
    expect(one('SELECT is_completed FROM workouts WHERE id = ?', wid).is_completed).toBe(0); // rolled back
    expect(all('SELECT id FROM session_resolutions WHERE workout_id = ?', wid)).toHaveLength(0);
  });
});

describe('Q3 double submit', () => {
  test('FAULT (data layer): two overlapping Log set calls insert two rows with the same set number; only the screen state flag stands in the way', async () => {
    const wid = (await dbm.createWorkout(U)).id;
    await Promise.all([
      dbm.createWorkoutSet(setInput(wid, { setNumber: 1 })),
      dbm.createWorkoutSet(setInput(wid, { setNumber: 1 })),
    ]);
    const rows = all('SELECT id, set_number FROM workout_sets WHERE workout_id = ?', wid);
    expect(rows).toHaveLength(2);
    expect(rows[0].set_number).toBe(rows[1].set_number);
  });

  test('PASS (repaired): two overlapping weigh-in saves for one day leave ONE row, the second call applied as an update', async () => {
    const at = Date.now();
    await Promise.all([
      dbm.logBodyMetric(U, { loggedAt: at, weightKg: 80 }),
      dbm.logBodyMetric(U, { loggedAt: at + 5, weightKg: 81, waistCm: 90 }),
    ]);
    const dayRows = all('SELECT id, weight_kg, waist_cm FROM body_metric_log WHERE user_id = ? AND deleted_at IS NULL', U);
    expect(dayRows).toHaveLength(1);
    expect(dayRows[0].weight_kg).toBe(81);
    expect(dayRows[0].waist_cm).toBe(90);
    // a later save that omits the waist keeps it
    await dbm.logBodyMetric(U, { loggedAt: at + 10, weightKg: 82 });
    const after = all('SELECT weight_kg, waist_cm FROM body_metric_log WHERE user_id = ? AND deleted_at IS NULL', U);
    expect(after).toEqual([{ weight_kg: 82, waist_cm: 90 }]);
  });

  test('PASS (repaired): two overlapping Save check-in calls leave ONE weekly_checkins row for the week, the second call applied as an update', async () => {
    // This week's local Monday: the save finds the week's row by when it was made (now), so a fixed week goes stale.
    const monday = new Date();
    monday.setHours(0, 0, 0, 0);
    monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
    const weekStart = monday.getTime();
    const user = 'u-s2-checkin';
    await Promise.all([
      dbm.saveWeeklyCheckin(user, { weekStart, energyScore: 3, sorenessScore: 2, stressScore: 2 }),
      dbm.saveWeeklyCheckin(user, { weekStart, energyScore: 5, sorenessScore: 4, stressScore: 1 }),
    ]);
    const rows = all('SELECT id, energy_score, soreness_score, stress_score FROM weekly_checkins WHERE user_id = ? AND week_start = ?', user, weekStart);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ energy_score: 5, soreness_score: 4, stress_score: 1 });
    // sequentially it behaves the same: the second save updates the first
    const user2 = 'u-s2-checkin-seq';
    const data = { weekStart, energyScore: 3, sorenessScore: 2, stressScore: 2 };
    await dbm.saveWeeklyCheckin(user2, data);
    await dbm.saveWeeklyCheckin(user2, data);
    expect(all('SELECT id FROM weekly_checkins WHERE user_id = ?', user2)).toHaveLength(1);
    // a failed save rejects to its caller and does not wedge the queue
    await expect(dbm.saveWeeklyCheckin(user2, { weekStart: NaN })).rejects.toBeDefined();
    await dbm.saveWeeklyCheckin(user2, { ...data, energyScore: 4 });
    expect(all('SELECT energy_score FROM weekly_checkins WHERE user_id = ?', user2)).toEqual([{ energy_score: 4 }]);
  });

  test('24 Dec 2026: a restored check-in keeps the time it was made, and this week\'s answers never land on another week\'s row', async () => {
    const week = (n) => { const d = new Date(); d.setDate(d.getDate() - ((d.getDay() + 6) % 7) - 7 * n); d.setHours(0, 0, 0, 0); return d.getTime(); };
    const rowsOf = (u) => all('SELECT week_start, energy_score, created_at FROM weekly_checkins WHERE user_id = ? ORDER BY week_start', u);
    const u = 'u-s2-restored';
    const made = week(1) + 3 * 86400000;
    await dbm.insertWeeklyCheckinFromCloud(u, { id: 'wc-old', week_start: week(1), energy_score: 2, created_at: new Date(made).toISOString(), updated_at: new Date().toISOString() });
    expect(rowsOf(u)[0].created_at).toBe(made);
    // A row with no made-at time falls back to its edit time, never to "now".
    await dbm.insertWeeklyCheckinFromCloud('u-s2-restored-2', { id: 'wc-old-2', week_start: week(1), energy_score: 2, updated_at: new Date(made).toISOString() });
    expect(rowsOf('u-s2-restored-2')[0].created_at).toBe(made);
    // Last week's check-in made late, inside this week: this week's save is its own row, and a second save of last week's updates it.
    const late = 'u-s2-late';
    await dbm.saveWeeklyCheckin(late, { weekStart: week(1), energyScore: 2 });
    await dbm.saveWeeklyCheckin(late, { weekStart: week(0), energyScore: 5 });
    await dbm.saveWeeklyCheckin(late, { weekStart: week(1), energyScore: 1 });
    expect(rowsOf(late).map((r) => [r.week_start, r.energy_score])).toEqual([[week(1), 1], [week(0), 5]]);
  });

  test('PASS: two overlapping Save food calls are two rows by design (each tap is a log); the Add button disables on state only', async () => {
    const u = 'u-s2-food-dbl';
    const e = { entryDate: '2026-12-10', mealSlot: 'meal_1', foodRef: 'custom:x', quantityG: 100, kcal: 200, proteinG: 10, carbsG: 20, fatG: 5 };
    await Promise.all([food.logFoodEntry(u, e), food.logFoodEntry(u, e)]);
    const n = one('SELECT COUNT(*) c FROM food_entries WHERE user_id = ?', u).c;
    expect(n).toBe(2); // data layer cannot tell a double tap from two deliberate logs; the guard is FoodDetailSheet.js:368 (state)
  });

  test('FIXED: Copy yesterday is guarded by an in-flight ref on the screen, so a double tap writes one copy (the data layer alone still doubles, which is why the screen guard matters)', async () => {
    const u = 'u-s2-copy';
    const src = '2026-12-09';
    const dst = '2026-12-10';
    await food.logFoodEntries(u, [
      { entryDate: src, mealSlot: 'meal_1', foodRef: 'custom:a', quantityG: 100, kcal: 300, proteinG: 20, carbsG: 30, fatG: 8 },
      { entryDate: src, mealSlot: 'meal_2', foodRef: 'custom:b', quantityG: 150, kcal: 500, proteinG: 30, carbsG: 50, fatG: 12 },
    ]);
    const srcEntries = await food.getFoodEntriesForDay(u, src);
    // Data layer: copyEntriesToDate has no idempotency of its own, so two overlapping calls still double the day.
    await Promise.all([
      bulk.copyEntriesToDate(u, srcEntries, dst),
      bulk.copyEntriesToDate(u, srcEntries, dst),
    ]);
    const copied = all('SELECT id FROM food_entries WHERE user_id = ? AND entry_date = ? AND deleted_at IS NULL', u, dst);
    expect(copied).toHaveLength(4); // 2 foods x 2 copies
    const total = one('SELECT kcal_total FROM daily_intake_rollups WHERE user_id = ? AND entry_date = ?', u, dst).kcal_total;
    expect(total).toBe(1600); // not 800
    // The screen handler: a ref checked and set synchronously before its first await, and released in a finally.
    const fs = require('fs');
    const path = require('path');
    const s = fs.readFileSync(path.resolve(__dirname, '../../screens/DiaryScreen.js'), 'utf8');
    const body = s.slice(s.indexOf('const copyFromDate = useCallback'), s.indexOf('const openCopyPicker'));
    expect(body).toMatch(/if \(copyingRef\.current\) return;\s*copyingRef\.current = true;/);
    expect(body.indexOf('copyingRef.current = true')).toBeLessThan(body.indexOf('await '));
    expect(body).toMatch(/finally \{\s*copyingRef\.current = false;\s*\}/);
  });
});

describe('Q7 midnight rollover', () => {
  test('PASS: started 23:50 on a Sunday, finished 00:20 Monday: lands on the Sunday week by start day; the next week is not credited', async () => {
    const sunday = new Date(2026, 11, 13, 23, 50, 0, 0).getTime(); // Sun 13 Dec 2026 local
    const monday = new Date(2026, 11, 14, 0, 20, 0, 0).getTime();
    const weekOfSunday = new Date(2026, 11, 7, 0, 0, 0, 0).getTime(); // Mon 7 Dec
    const weekOfMonday = new Date(2026, 11, 14, 0, 0, 0, 0).getTime();
    const u = 'u-s2-rollover';
    const wid = 'w-rollover';
    raw.prepare('INSERT INTO workouts (id, user_id, started_at, is_completed, created_at, updated_at) VALUES (?, ?, ?, 0, ?, ?)')
      .run(wid, u, sunday, sunday, sunday);
    raw.prepare("INSERT INTO workout_sets (id, user_id, workout_id, exercise_id, set_number, actual_reps, weight, created_at) VALUES ('s-r1', ?, ?, 'ex-1', 1, 5, 50, ?)")
      .run(u, wid, sunday + 5 * 60000);
    raw.prepare("INSERT INTO workout_sets (id, user_id, workout_id, exercise_id, set_number, actual_reps, weight, created_at) VALUES ('s-r2', ?, ?, 'ex-1', 2, 5, 50, ?)")
      .run(u, wid, monday - 5 * 60000);
    await dbm.updateWorkout(wid, { endedAt: monday, durationMinutes: 30, isCompleted: true, setCount: 2, totalVolume: 500 });
    expect((await dbm.getWeeklySessionStats(u, weekOfSunday)).finished).toBe(1);
    expect((await dbm.getWeeklySessionStats(u, weekOfMonday)).finished).toBe(0);
  });

  test('FAULT (P3): a negative duration (clock set back) is stored as given', async () => {
    const wid = (await dbm.createWorkout(U)).id;
    await dbm.updateWorkout(wid, { durationMinutes: -30, endedAt: Date.now(), isCompleted: true });
    expect(one('SELECT duration_minutes FROM workouts WHERE id = ?', wid).duration_minutes).toBe(-30);
  });
});

describe('Q8 a failed SQLite write is surfaced to the caller', () => {
  test('PASS: createWorkoutSet rejects on a full disk and leaves no row (the screen shows "Could not save set", ActiveWorkoutScreen.js:4269)', async () => {
    const wid = (await dbm.createWorkout(U)).id;
    mockState.failSqlLike = /INSERT INTO workout_sets/;
    await expect(dbm.createWorkoutSet(setInput(wid))).rejects.toThrow(/disk is full/);
    mockState.failSqlLike = null;
    expect(all('SELECT id FROM workout_sets WHERE workout_id = ?', wid)).toHaveLength(0);
  });

  test('PASS: logFoodEntry rejects and rolls back the row and the rollup together', async () => {
    const u = 'u-s2-full';
    mockState.failSqlLike = /daily_intake_rollups/;
    await expect(food.logFoodEntry(u, {
      entryDate: '2026-12-11', mealSlot: 'meal_1', foodRef: 'custom:z', quantityG: 100, kcal: 100, proteinG: 1, carbsG: 1, fatG: 1,
    })).rejects.toThrow();
    mockState.failSqlLike = null;
    expect(one('SELECT COUNT(*) c FROM food_entries WHERE user_id = ?', u).c).toBe(0);
  });

  test('PASS: the Finish UPDATE failing rejects (screen alert "Could not finish workout", guard reset) and the workout stays open', async () => {
    const wid = (await dbm.createWorkout(U)).id;
    mockState.failSqlLike = /UPDATE workouts SET/;
    await expect(dbm.updateWorkout(wid, { isCompleted: true, endedAt: Date.now() })).rejects.toThrow(/disk is full/);
    mockState.failSqlLike = null;
    expect(one('SELECT is_completed FROM workouts WHERE id = ?', wid).is_completed).toBe(0);
  });
});

describe('Q10 food diary delete, undo, day-boundary edit', () => {
  const E = (over = {}) => ({
    entryDate: '2026-12-12', mealSlot: 'meal_1', foodRef: 'custom:q', quantityG: 100, kcal: 400, proteinG: 20, carbsG: 40, fatG: 10, ...over,
  });
  const kcal = (u, d) => one('SELECT kcal_total FROM daily_intake_rollups WHERE user_id = ? AND entry_date = ?', u, d)?.kcal_total ?? 0;

  test('PASS: delete, Undo, double delete and double Undo leave the day total exactly right', async () => {
    const u = 'u-s2-undo';
    const id = await food.logFoodEntry(u, E());
    await food.logFoodEntry(u, E({ mealSlot: 'meal_2', kcal: 100 }));
    expect(kcal(u, '2026-12-12')).toBe(500);
    expect(await food.deleteFoodEntry(id, u)).toBe(true);
    await food.deleteFoodEntry(id, u); // second delete of a tombstone: no throw
    expect(kcal(u, '2026-12-12')).toBe(100);
    expect(await food.restoreFoodEntry(id, u)).toBe(true);
    await food.restoreFoodEntry(id, u);
    expect(kcal(u, '2026-12-12')).toBe(500);
    expect(one('SELECT COUNT(*) c FROM food_entries WHERE user_id = ? AND deleted_at IS NULL', u).c).toBe(2);
  });

  test('PASS: an edit that moves an entry across the day boundary recomputes both days', async () => {
    const u = 'u-s2-boundary';
    const id = await food.logFoodEntry(u, E({ entryDate: '2026-12-12', kcal: 400 }));
    await food.logFoodEntry(u, E({ entryDate: '2026-12-13', kcal: 50, mealSlot: 'meal_2' }));
    await food.updateFoodEntry(id, u, { ...E({ entryDate: '2026-12-13', kcal: 400 }) });
    expect(kcal(u, '2026-12-12')).toBe(0);
    expect(kcal(u, '2026-12-13')).toBe(450);
  });
});
