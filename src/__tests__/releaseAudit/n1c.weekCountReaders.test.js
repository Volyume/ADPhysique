// lead ruling 2026-12-23: text a person reads says "workout", not "session"; the wording pins below follow.
/**
 * RELEASE AUDIT N-02 follow-up. getWeeklySessionStats returns TWO figures from one query:
 *  - `finished`: distinct plan sessions finished this week, never above the plan (coach, check-in, weekly story,
 *    share card: "done of planned", the same rule Today's plan week uses);
 *  - `finishedWorkouts`: every finished workout this week (the raw count). Readers that label it "Workouts this
 *    week" / "sessions so far this week" because no live plan week is claimed read this one.
 * Real in-memory SQLite, as n1b does.
 */
jest.mock('../../lib/dbCrypto', () => {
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
    withTransactionAsync: async (fn) => fn(),
    isInTransactionSync: () => false,
    closeAsync: async () => {},
  };
  return { openEncryptedDb: async () => ({ db: adapt, encrypted: true }), __raw: raw };
});
jest.mock('expo-sqlite');
jest.mock('../../lib/sync', () => ({ scheduleSync: () => {} }));
jest.mock('@react-native-async-storage/async-storage', () => ({ getItem: jest.fn(async () => null), setItem: jest.fn(async () => {}) }));
jest.mock('../../lib/widgets/friends', () => ({ readCachedFriends: jest.fn(async () => null), fetchFriendsTrainedToday: jest.fn() }));
jest.mock('../../lib/widgets/storage', () => ({ persistWidgetSnapshot: jest.fn(async () => true) }));

const { db, getWeeklySessionStats } = require('../../lib/database');
const { readCalendarWeekWorkouts } = require('../../lib/progress/calendarWeekWorkouts');
const { weeklyWorkoutCount } = require('../../lib/progress/weeklyWorkoutCount');
const { buildPlanWeekSummary } = require('../../lib/progress/planWeek');
const { gatherWidgetInputs } = require('../../lib/widgets/writer');
const { buildWeeklyRecapParams, weeklyRecapDataFor } = require('../../lib/shareCard/greatWeek');
const { localWeekStartMs } = require('../../lib/dayKey');

const H = 3600000;
const NOW = Date.now();
const WEEK = localWeekStartMs(NOW);
let n = 0;

async function plan(user, id, routineIds) {
  const d = await db();
  await d.runAsync('INSERT INTO programmes (id, user_id, name, is_active, is_library, created_at, updated_at) VALUES (?, ?, ?, 1, 0, 1, 1)', [id, user, 'Plan']);
  for (const r of routineIds) {
    // eslint-disable-next-line no-await-in-loop
    await d.runAsync('INSERT INTO routines (id, user_id, name, is_active, programme_id, created_at, updated_at) VALUES (?, ?, ?, 1, ?, 1, 1)', [`${user}-${r}`, user, r, id]);
  }
}
async function done(user, routineId, at, { endedEarly = false } = {}) {
  const d = await db();
  n += 1;
  const id = `w${n}`;
  const rid = routineId ? `${user}-${routineId}` : null;
  await d.runAsync('INSERT INTO workouts (id, user_id, routine_id, name, started_at, is_completed, created_at, updated_at) VALUES (?, ?, ?, ?, ?, 1, ?, ?)', [id, user, rid, 'S', at, at, at]);
  await d.runAsync("INSERT INTO workout_sets (id, user_id, workout_id, exercise_id, set_number, actual_reps, weight, created_at) VALUES (?, ?, ?, 'x', 1, 5, 50, ?)", [`s${n}`, user, id, at]);
  if (endedEarly) {
    await d.runAsync(
      "INSERT INTO session_resolutions (id, user_id, mesocycle_week_id, routine_id, workout_id, resolution, resolved_at, created_at, updated_at) VALUES (?, ?, 'wk', ?, ?, 'ended_early', ?, ?, ?)",
      [`sr${n}`, user, rid, id, at, at, at],
    );
  }
}

beforeAll(async () => { await db(); });

describe('(1) no plan: three blank workouts this week = 3 on Today and the widget', () => {
  const U = 'u-noplan';
  beforeAll(async () => {
    await done(U, null, WEEK + 1 * H);
    await done(U, null, WEEK + 2 * H);
    await done(U, null, WEEK + 3 * H);
  });
  test('stats, Today week line and the widget all read 3', async () => {
    const s = await getWeeklySessionStats(U, WEEK);
    expect(s.finishedWorkouts).toBe(3);
    const calendar = await readCalendarWeekWorkouts(U, NOW);
    expect(calendar).toBe(3);
    expect(weeklyWorkoutCount({ position: null, finished: false, calendarCount: calendar })).toMatchObject({ done: 3, of: null, value: '3' });
    expect(buildPlanWeekSummary({ position: null, calendarCount: calendar }).headlineNumber).toBe('3');
    const w = await gatherWidgetInputs(U);
    expect(w.consistency).toEqual({ completed: 3, planned: null });
  });
});

describe('(2) a live plan of 4: A, A, B, blank = 2 of 4 for coach, check-in, share card and Today', () => {
  const U = 'u-plan4';
  beforeAll(async () => {
    await plan(U, 'p4', ['A', 'B', 'C', 'D']);
    await done(U, 'A', WEEK + 1 * H);
    await done(U, 'A', WEEK + 2 * H);
    await done(U, 'B', WEEK + 3 * H);
    await done(U, null, WEEK + 4 * H);
  });
  test('plan-limited figure is 2 of 4; the raw figure is 4 workouts', async () => {
    // Hand: distinct plan sessions {A, B} = 2; the plan has 4 routines; raw workouts = 2 A + 1 B + 1 blank = 4.
    const s = await getWeeklySessionStats(U, WEEK);
    expect(s.planned).toBe(4);
    expect(s.finished).toBe(2);
    expect(s.finishedWorkouts).toBe(4);
  });
});

describe('(3) block finished and awaiting a decision, two workouts this week = 2', () => {
  const U = 'u-blockdone';
  beforeAll(async () => {
    await plan(U, 'pb', ['A', 'B', 'C', 'D']);
    await done(U, null, WEEK + 1 * H);
    await done(U, null, WEEK + 2 * H);
  });
  test('the no-live-week branches count the workouts, not plan sessions', async () => {
    const calendar = await readCalendarWeekWorkouts(U, NOW);
    expect(calendar).toBe(2);
    expect(weeklyWorkoutCount({ position: { sessions: [{ state: 'outstanding' }] }, finished: true, calendarCount: calendar }))
      .toMatchObject({ done: 2, of: null });
    const summary = buildPlanWeekSummary({ position: { sessions: [{ state: 'outstanding' }] }, finished: true, calendarCount: calendar });
    expect(summary.headlineNumber).toBe('2');
    expect(summary.subline).toBe('Block finished');
    // Coach and check-in still read the plan-limited figure: no plan routine was trained, so 0 of 4.
    expect((await getWeeklySessionStats(U, WEEK)).finished).toBe(0);
  });
});

describe('(4) a session ended early counts as finished (LOC-1118) in both figures', () => {
  const U = 'u-early';
  beforeAll(async () => {
    await plan(U, 'pe', ['A', 'B']);
    await done(U, 'A', WEEK + 1 * H);
    await done(U, 'B', WEEK + 2 * H, { endedEarly: true });
  });
  test('2 of 2 planned and 2 workouts', async () => {
    const s = await getWeeklySessionStats(U, WEEK);
    expect(s.completed).toBe(1); // evidence count drops the ended-early session
    expect(s.finished).toBe(2);
    expect(s.finishedWorkouts).toBe(2);
  });
});

describe('N-01 behaviour: the share card says 4/4 where Today says 4 of 4 after an ended-early session', () => {
  const U = 'u-share';
  beforeAll(async () => {
    await plan(U, 'ps', ['A', 'B', 'C', 'D']);
    await done(U, 'A', WEEK + 1 * H);
    await done(U, 'B', WEEK + 2 * H);
    await done(U, 'C', WEEK + 3 * H);
    await done(U, 'D', WEEK + 4 * H, { endedEarly: true });
  });
  const sessionsStat = (params) => (params.stats || []).find((x) => x.label === 'Workouts');
  test('hand-worked: 3 full + 1 ended early of 4 planned', async () => {
    const stats = await getWeeklySessionStats(U, WEEK);
    expect(stats.completed).toBe(3); // the engine evidence count drops the ended-early session
    expect(stats.finished).toBe(4); // Today's "4 of 4"
    const stored = { sessionsPlanned: 4, sessionsCompleted: stats.completed };
    // before the repair the card was built from the stored output: "3/4"
    expect(sessionsStat(buildWeeklyRecapParams(stored)).value).toBe('3/4');
    // after: the screen hands the card the finished count
    expect(sessionsStat(buildWeeklyRecapParams(weeklyRecapDataFor(stored, stats.finished))).value).toBe('4/4');
    // no finished count read: the stored output is used as it stands
    expect(weeklyRecapDataFor(stored, null)).toBe(stored);
  });
});
