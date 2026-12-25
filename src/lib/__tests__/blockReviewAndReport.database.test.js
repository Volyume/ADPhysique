/**
 * blockReviewAndReport.database.test.js: the Block review's facts and the handover report's "Injuries and limitations",
 * read through the REAL database.js on an in-memory SQLite, so the column names and stored shapes the pure tests
 * assume are the ones the app writes. Also pins that a neutral report never reads the limitation records.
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
    withTransactionAsync: async (fn) => fn(),
    isInTransactionSync: () => false,
    closeAsync: async () => {},
  };
  return { openEncryptedDb: async () => ({ db: adapt, encrypted: true }), __raw: raw };
});
jest.mock('expo-sqlite');
jest.mock('../sync', () => ({ scheduleSync: () => {}, syncAll: () => Promise.resolve() }));
jest.mock('../engineTelemetry', () => ({ track: () => Promise.resolve() }));
jest.mock('../telemetry/firsts', () => ({ trackFirst: () => Promise.resolve() }));

const AsyncStorage = require('@react-native-async-storage/async-storage').default ?? require('@react-native-async-storage/async-storage');
const dbm = require('../database');
const { __raw: raw } = require('../dbCrypto');
const { WELLBEING_KEY } = require('../wellbeing');
const { loadBlockReviewFacts, loadNextBlock, strengthSection, coachChanges } = require('../blockReviewSections');
const { gatherCoachReportData, buildCoachReportHtml } = require('../coachReport');

const U = 'user-block-review';
const day = (n, h = 18) => new Date(2026, 8, 7 + n, h).getTime(); // day 0 = Mon 7 Sep 2026
const NOW = day(45);

/** Insert, filling any NOT NULL column with no default that the row does not name. */
function put(table, row) {
  const cols = raw.prepare(`PRAGMA table_info(${table})`).all();
  const full = { ...row };
  for (const c of cols) {
    if (c.notnull && c.dflt_value == null && !(c.name in full)) full[c.name] = /INT|REAL/i.test(c.type) ? 1 : '';
  }
  const keys = Object.keys(full);
  raw.prepare(`INSERT INTO ${table} (${keys.join(', ')}) VALUES (${keys.map(() => '?').join(', ')})`).run(...Object.values(full));
}

beforeAll(async () => {
  await dbm.getAllMesocyclesForUser(U); // opens the database and runs the migrations
  raw.exec('PRAGMA foreign_keys = OFF');
  put('exercises', { id: 'br-bench', name: 'Block Review Bench', primary_muscle: 'chest', exercise_type: 'weight_reps', load_semantics: 'total' });
  put('programmes', { id: 'br-plan', user_id: U, name: 'Upper Lower', is_active: 1, is_library: 0, created_at: day(-1), updated_at: day(-1) });
  put('routines', { id: 'br-push', user_id: U, programme_id: 'br-plan', name: 'Push', is_active: 1, position: 1, created_at: day(-1), updated_at: day(-1) });
  put('routine_exercises', { id: 'br-re1', routine_id: 'br-push', exercise_id: 'br-bench', created_at: day(-1), updated_at: day(-1) });
  put('mesocycles', { id: 'br-m1', user_id: U, name: 'Block one', start_date: '2026-09-07', end_date: '2026-10-18', planned_weeks: 6, duration_weeks: 6, deload_week: 6, is_active: 1, progression_anchor_week: 1, created_at: day(0), updated_at: day(0) });
  [80, 82.5, 85, 85, 87.5, 45].forEach((kg, i) => {
    const w = i + 1;
    put('mesocycle_weeks', { id: `br-wk${w}`, mesocycle_id: 'br-m1', week_index: w, is_deload: w === 6 ? 1 : 0, created_at: day(0) });
    const at = day(i * 7);
    put('workouts', { id: `br-w${w}`, user_id: U, routine_id: 'br-push', mesocycle_id: 'br-m1', mesocycle_week_id: `br-wk${w}`, started_at: at, ended_at: at + 3600e3, is_completed: 1, created_at: at, updated_at: at });
    put('workout_sets', { id: `br-s${w}`, user_id: U, workout_id: `br-w${w}`, exercise_id: 'br-bench', set_number: 1, set_type: 'straight', weight: kg, actual_reps: 8, created_at: at, updated_at: at });
  });
  put('coach_outputs', {
    id: 'br-c1', user_id: U, week_start: day(7, 0), created_at: day(8), updated_at: day(8),
    output_json: JSON.stringify({ volumeSignal: 1, adjustments: { training: { signal: 'push', note: 'Your recovery is good.' }, calories: { change: -150, note: 'Slower than planned.' } }, appliedAdjustments: { training: { appliedAt: day(8), musclesChanged: 8 }, calories: { appliedAt: day(8) } } }),
  });
  put('adaptation_events', { id: 'br-e1', mesocycle_week_id: 'br-wk3', muscle: 'chest', exercise_id: 'br-bench', decision: 'session_drop_residual_soreness', delta: -1, reason_code: 'session_drop_residual_soreness', reason_text: 'Chest is still sore from Friday. 1 set fewer today.', created_at: day(14) });
  put('capability_constraints', { id: 'br-cc1', user_id: U, role: 'baseline', source: 'clinician_reported', rule_kind: 'demand', rule_value: 'overhead_position', laterality: 'left', starts_at: day(2), state: 'active', created_at: day(2), updated_at: day(2) });
  put('weekly_checkins', { id: 'br-ck1', user_id: U, week_start: day(14, 0), energy_score: 3, joint_pain: 1, notes: 'Left shoulder on pressing. Joint pain flagged this week.', created_at: day(14), updated_at: day(14) });
  put('session_constraint_effects', { id: 'sce_br-w3', user_id: U, workout_id: 'br-w3', effects_json: JSON.stringify([{ effect: 'omitted', exerciseFrom: 'x' }]), created_at: day(14), updated_at: day(14) });
});

test('the block\'s facts: the lift\'s change, workouts against planned, and what was applied', async () => {
  const facts = await loadBlockReviewFacts(U, 'br-m1');
  expect(strengthSection(facts.lifts).rows).toEqual([{ name: 'Block Review Bench', range: '100.5 to 110\u00a0kg', change: '+9.5\u00a0kg' }]);
  expect(facts.workouts).toBe('You did 6 of the 6 workouts planned in this block.');
  expect(facts.deficitHeld).toBe(false);
  const labels = (withheld) => coachChanges({ ...facts.coach, figuresWithheld: withheld }).rows.map((r) => r.label);
  expect(labels(false)).toEqual([expect.stringMatching(/^Calorie target -150/), '1 more set for each muscle that can take it', 'Chest -1 set']);
  expect(labels(true)).toEqual(['1 more set for each muscle that can take it', 'Chest -1 set']);
});

test('the finished block says what the next one would do; any other block says nothing', async () => {
  jest.useFakeTimers({ now: NOW, doNotFake: ['nextTick', 'setImmediate', 'setTimeout', 'queueMicrotask'] });
  try {
    const next = await loadNextBlock(U, 'br-m1');
    expect(next.title).toBe('Your exercises stay the same');
    expect(next.lines.length).toBeGreaterThan(0);
    expect(await loadNextBlock(U, 'another')).toBeNull();
  } finally { jest.useRealTimers(); }
});

test('a block that is not there has no facts', async () => {
  expect(await loadBlockReviewFacts(U, 'nope')).toBeNull();
});

test('the report reads the limitation, the pain answer and the left-out exercise', async () => {
  const data = await gatherCoachReportData(U, { nowMs: NOW });
  expect(data.neutral).toBe(false);
  const html = buildCoachReportHtml(data);
  expect(html).toMatch(/<td>Overhead work with your left shoulder<\/td><td>Since 9 Sept? 2026<\/td>/);
  expect(html).toMatch(/<td>Week commencing 21 Sept? 2026<\/td><td>Yes\. Note: Left shoulder on pressing\.<\/td>/);
  expect(html).toContain('<td>Exercises left out</td><td class="n">1</td>');
});

test('calm mode: the neutral report neither reads nor prints them', async () => {
  await AsyncStorage.setItem(WELLBEING_KEY, 'calm');
  const read = jest.spyOn(dbm, 'getCapabilityConstraints');
  const data = await gatherCoachReportData(U, { nowMs: NOW });
  expect(data).toMatchObject({ neutral: true, limitations: null });
  expect(read).not.toHaveBeenCalled();
  expect(buildCoachReportHtml(data)).not.toContain('Injuries and limitations');
  await AsyncStorage.removeItem(WELLBEING_KEY);
});

test('a past block is not the current one while another block is active', async () => {
  expect((await loadBlockReviewFacts(U, 'br-m1')).current).toBe(true);
  jest.spyOn(dbm, 'getActiveBlock').mockResolvedValueOnce({ id: 'later' });
  expect((await loadBlockReviewFacts(U, 'br-m1')).current).toBe(false);
});
