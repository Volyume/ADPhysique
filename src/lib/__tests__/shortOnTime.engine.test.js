/**
 * "Short on time" and the engine: a workout shortened by choice never reads as missed sets.
 *
 * REAL database, REAL block review runner, REAL weight engine.
 *   (a) a block with no shortened workout is judged exactly as before the feature: the snapshot was captured on the
 *       code as it stood before the change, and nothing in this file may update it;
 *   (b) with 60% or more of a muscle's plan done, sets left out by choice leave the count of planned sets, so it is
 *       judged on what was asked for. Under 60% it is not judged at all: its dose holds, in the review and in what the
 *       next block starts from, and nothing is learned. The same block done in full does start higher, so this can fail;
 *   (c) the next weights: a lift left out is asked for exactly what it would have been with no workout that day; a lift
 *       that did fewer sets by choice holds its weight, and still falls when it should; every other lift is as before;
 *   (d) a record written twice is one record.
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
jest.mock('../sync', () => ({ scheduleSync: () => {} }));
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: async () => null, setItem: async () => {}, removeItem: async () => {},
}));

const {
  db, insertExerciseWithId, createAdaptationEvent, getAllAdaptationEventsForUser, getRecentAdaptationEvents, getLastNWorkoutSets, stampShortenedSessions,
} = require('../database');
const { shortEvent, SHORT_ON_TIME } = require('../shortOnTime');
const { assembleEvidencePacket, explainRecommendation, PROVENANCE, resolveSetPrescription } = require('../livePrescription');
const { buildSeedRangesForNextBlock, computeAndStoreBlockLedger, restampLedgerEligibility } = require('../blockLedgerRunner');
const { decisionFromPacket, nextDecisionFromPacket, reasonSentence } = require('../askForFeedback/reasons');

const DAY = 86400000;
const WEEK = 7 * DAY;
const BLOCK_WEEKS = 5;
const BLOCK_START = Date.now() - 7 * WEEK;
const CURL_SETS = 3;

/** One finished five-week block, two workouts a week: bench and curl, `sets` of each, curls only where `curls(n)`. */
async function seedBlock(user, curls = () => true, sets = CURL_SETS, plan = Array(BLOCK_WEEKS).fill(sets * 2)) {
  const d = await db();
  const id = (s) => `${user}-${s}`;
  await d.runAsync(
    `INSERT INTO mesocycles (id, user_id, name, start_date, duration_weeks, planned_weeks, deload_week, is_active, created_at, updated_at)
     VALUES (?, ?, 'Block', ?, ?, ?, ?, 0, ?, ?)`,
    [id('meso'), user, new Date(BLOCK_START).toISOString(), BLOCK_WEEKS, BLOCK_WEEKS, BLOCK_WEEKS, BLOCK_START, BLOCK_START],
  );
  let n = 0;
  for (let w = 1; w <= BLOCK_WEEKS; w += 1) {
    await d.runAsync(
      'INSERT INTO mesocycle_weeks (id, mesocycle_id, week_index, is_deload, rir_target, created_at) VALUES (?, ?, ?, ?, 2, ?)',
      [id(`mw${w}`), id('meso'), w, w === BLOCK_WEEKS ? 1 : 0, BLOCK_START],
    );
    for (const muscle of ['chest', 'biceps']) {
      await d.runAsync(
        `INSERT INTO planned_muscle_volume (id, mesocycle_week_id, muscle, planned_sets, mev, mav, mrv, source, created_at, updated_at)
         VALUES (?, ?, ?, ?, 4, 10, 16, 'template', ?, ?)`,
        [id(`pmv${w}${muscle}`), id(`mw${w}`), muscle, plan[w - 1], BLOCK_START, BLOCK_START],
      );
    }
    for (const day of [1, 4]) {
      n += 1;
      const at = BLOCK_START + (w - 1) * WEEK + day * DAY;
      await d.runAsync(
        `INSERT INTO workouts (id, user_id, mesocycle_id, mesocycle_week_id, started_at, is_completed, overall_pump, soreness_24h_before,
           joint_discomfort, created_at, updated_at) VALUES (?, ?, ?, ?, ?, 1, 3, 1, 0, ?, ?)`,
        [id(`w${n}`), user, id('meso'), id(`mw${w}`), at, at, at],
      );
      for (const lift of curls(n) ? ['bench', 'curl'] : ['bench']) {
        for (let s = 0; s < sets; s += 1) {
          await d.runAsync(
            `INSERT INTO workout_sets (id, user_id, workout_id, exercise_id, set_number, set_type, weight, actual_reps, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, 'straight', ?, ?, ?, ?)`,
            [id(`s${n}${lift}${s}`), user, id(`w${n}`), `sot-${lift}`, s + 1, lift === 'bench' ? 60 : 14, 7 + w, at + s, at + s],
          );
        }
      }
    }
  }
  return { mesoId: id('meso'), workoutId: (k) => id(`w${k}`), weekId: (k) => id(`mw${Math.ceil(k / 2)}`), count: n };
}

const judged = async (user, block) => {
  const { computedAt, blockStartDate, blockEndDate, mesocycleId, ...ledger } = await computeAndStoreBlockLedger(user, block.mesoId);
  return ledger;
};

beforeAll(async () => {
  await db();
  for (const [id, name, muscle, kind] of [['sot-bench', 'Test Bench', 'chest', 'compound'], ['sot-curl', 'Test Curl', 'biceps', 'isolation']]) {
    await insertExerciseWithId(id, { name, primaryMuscle: muscle, equipment: 'dumbbell', compoundIsolation: kind, isCustom: false });
  }
});

test('(a) a block with no shortened workout is judged exactly as before', async () => {
  const block = await seedBlock('normal');
  expect(await judged('normal', block)).toMatchSnapshot();
});

describe('(b) the block review', () => {
  // Three workouts in ten were shortened and their curls left out: 21 of 30 planned curl sets done.
  const SHORT = [2, 6, 10];
  const curls = (n) => !SHORT.includes(n);
  const entryFor = (ledger, muscle) => ledger.entries.find((e) => e.muscle === muscle);
  const adherence = (ledger, muscle) => entryFor(ledger, muscle).evidence.find((e) => e.signal === 'adherence_ratio').value;
  const leaveOut = async (block, line, k) => createAdaptationEvent(shortEvent(
    { exerciseId: 'sot-curl', muscle: 'biceps', rowId: 'row-curl', planned: CURL_SETS, kept: 0, ...line },
    { workoutId: block.workoutId(k), mesocycleWeekId: block.weekId(k) },
  ));

  test('left out by choice is judged on what was asked for; without the records the same block reads as missed', async () => {
    const missed = await seedBlock('missed', curls);
    const chosen = await seedBlock('chosen', curls);
    for (const k of SHORT) {
      await leaveOut(chosen, {}, k);
      await leaveOut(chosen, {}, k); // a finish that was retried counts once
    }
    const before = await judged('missed', missed);
    const after = await judged('chosen', chosen);
    expect(adherence(before, 'biceps')).toBeCloseTo(0.7, 5);
    expect(adherence(after, 'biceps')).toBeCloseTo(1, 5);
    // The lift that was kept is judged the same either way.
    expect(entryFor(after, 'chest')).toEqual(entryFor(before, 'chest'));
  });

  // 50 sets planned over the block from a start of 8, five done a workout, with strong progress throughout.
  const RAMP = [8, 10, 12, 12, 8];
  const half = (n) => n % 2 === 1;
  const leaveOutHalf = async (block) => { for (const k of [2, 4, 6, 8, 10]) await leaveOut(block, { planned: 5 }, k); };
  const startOf = async (user) => (await buildSeedRangesForNextBlock(user)).ranges.biceps;

  test('25 of 50 sets done, the rest left out by choice: the dose holds and nothing is learned', async () => {
    const full = await seedBlock('full50', undefined, 5, RAMP);
    const block = await seedBlock('half50', half, 5, RAMP);
    await leaveOutHalf(block);

    const all = entryFor(await judged('full50', full), 'biceps');
    expect(all.proposal.startSets).toBe(9); // done in full, the same progress earns a set
    expect((await startOf('full50')).startSets).toBe(9);

    const entry = entryFor(await judged('half50', block), 'biceps');
    expect(entry).toMatchObject({ classification: 'INSUFFICIENT_DATA', eligibility: 'left_out', proposal: { startSets: 8, peakSets: 12, stimulusChange: null } });
    expect(entry.rationale).toBe('Too many biceps sets were left out by choice this block to judge the dose, so the starting volume carries over unchanged.');
    expect(await startOf('half50')).toMatchObject({ startSets: 8, peakSets: 12 });
    // The later pass over stored reviews keeps the mark.
    await (await db()).runAsync("UPDATE mesocycles SET block_ledger = json_set(block_ledger, '$.capabilityWatermark', NULL) WHERE id = ?", [block.mesoId]);
    await restampLedgerEligibility('half50');
    const row = await (await db()).getFirstAsync('SELECT block_ledger FROM mesocycles WHERE id = ?', [block.mesoId]);
    expect(entryFor(JSON.parse(row.block_ledger), 'biceps').eligibility).toBe('left_out');
  });

  test('every set left out by choice holds too, and never reads as about 0% of the plan', async () => {
    const block = await seedBlock('none50', () => false, 5, RAMP);
    for (let k = 1; k <= 10; k += 1) await leaveOut(block, { planned: 5 }, k);
    const entry = entryFor(await judged('none50', block), 'biceps');
    expect(entry.eligibility).toBe('left_out');
    expect(entry.rationale).not.toMatch(/%/);
    expect(entry.proposal.startSets).toBe(8);
  });

  test('sets that were simply missed are still read as missed', async () => {
    const block = await seedBlock('mostly-missed', half, 5, RAMP);
    await leaveOut(block, { planned: 5, kept: 4 }, 2); // one set by choice, 24 missed
    const entry = entryFor(await judged('mostly-missed', block), 'biceps');
    expect(entry.eligibility).toBe('normal');
    expect(entry.rationale).toContain('51% of its planned sets');
  });

  test('sets done after all are not taken off twice, and the choice is never one of the coach\'s recent decisions', async () => {
    const plain = await seedBlock('plain');
    const undone = await seedBlock('undone');
    await leaveOut(undone, { kept: 1 }, 2); // recorded as one kept, but all three were done
    expect(await judged('undone', undone)).toEqual(await judged('plain', plain));
    const recent = await getRecentAdaptationEvents('undone', 52);
    expect(recent.some((e) => e.decision === SHORT_ON_TIME)).toBe(false);
  });
});

describe('(c) the next weights', () => {
  const NOW = Date.now();
  const lift = { id: 'sot-curl', name: 'Test Curl', exerciseType: 'weight_reps', category: 'isolation', compoundIsolation: 'isolation', equipment: 'dumbbell', primaryMuscle: 'biceps' };
  const next = (history) => {
    const packet = assembleEvidencePacket({ exercise: lift, prescription: { repsMin: 8, repsMax: 12 }, senior: {}, rawHistory: history, rawToday: [], overrideLoad: null, overrideReps: null, now: NOW });
    return [1, 2, 3].map((index) => resolveSetPrescription(packet, { index, setType: 'straight', evidenceClass: null }));
  };
  const history = async (user) => (await getLastNWorkoutSets('sot-curl', 'none', 3, user))
    .map((sets) => ({ at: Number(sets[0].createdAt), difficulty: 2, sets: sets.map(({ id, userId, workoutId, ...r }) => ({ ...r, id: `${r.setNumber}-${r.createdAt}`, workoutId: `w-${r.createdAt - r.setNumber}` })) }));

  test('a lift left out is asked for exactly what it would have been with no workout that day', async () => {
    // Same block twice; the last workout has no curls in one, and never happened in the other.
    await seedBlock('left-out', (n) => n < 10);
    const block = await seedBlock('no-workout', (n) => n < 10);
    const d = await db();
    await d.runAsync('DELETE FROM workout_sets WHERE workout_id = ?', [block.workoutId(10)]);
    await d.runAsync('DELETE FROM workouts WHERE id = ?', [block.workoutId(10)]);
    const a = next(await history('left-out'));
    expect(a[0].weight).toBeGreaterThan(0);
    expect(a).toEqual(next(await history('no-workout')));
  });

  describe('a lift that did fewer sets by choice', () => {
    const session = (n, reps, extra = {}) => ({
      ...extra,
      at: NOW - n * 7 * DAY,
      difficulty: 2,
      sets: reps.map((r, i) => ({ id: `${n}-${i}`, workoutId: `k${n}`, exerciseId: 'sot-curl', setNumber: i + 1, setType: 'straight', weight: 40, actualReps: r, targetRepsMin: 8, targetRepsMax: 12, failed: 0, isAmrap: 0, rir: null, evidenceClass: null, createdAt: NOW - n * 7 * DAY + i })),
    });
    const by = { shortened: true };
    const packetOf = (history, extra = {}) => assembleEvidencePacket({ exercise: lift, prescription: { repsMin: 8, repsMax: 12 }, senior: {}, rawHistory: history, rawToday: [], now: NOW, ...extra });

    test.each([
      ['a lone set', [12]],
      ['unequal sets', [12, 9]],
      ['every set kept at the top', [12, 12]],
    ])('%s: no raise, where the same sets without the choice raise it', (_name, reps) => {
      const before = session(2, [11, 10, 9]);
      expect(next([session(1, reps), before])[0].weight).toBeGreaterThan(40);
      const held = next([session(1, reps, by), before]);
      expect(held[0]).toMatchObject({ weight: 40, provenance: PROVENANCE.HOLD_BUILDING_RANGE, repsTarget: 12 });
      expect(Math.max(...held.map((s) => s.weight))).toBe(40);
    });
    test('an authored plan holds too, and an unrated raise cannot rest on the shortened day', () => {
      const authored = { phase: 'growth', kind: 'isolation' };
      const opens = (history, extra) => resolveSetPrescription(packetOf(history, extra), 1).weight;
      expect(opens([session(1, [12])], { authored })).toBeGreaterThan(40);
      expect(opens([session(1, [12], by)], { authored })).toBe(40);
      const unrated = { difficulty: null };
      const pair = (extra) => [{ ...session(1, [12, 12, 12]), ...unrated }, { ...session(2, [12], extra), ...unrated }];
      expect(opens(pair({}))).toBeGreaterThan(40);
      expect(opens(pair(by))).toBe(40);
    });
    test('the full sets done the time after raise it as usual', () => {
      expect(next([session(1, [12, 12, 12]), session(2, [12], by)])[0].weight).toBeGreaterThan(40);
    });
    test('falls and easing are as they were', () => {
      const missed = [session(1, [6], by), session(2, [6, 6, 5])];
      expect(next(missed)[0].weight).toBeLessThan(40);
      expect(next(missed)).toEqual(next([session(1, [6]), session(2, [6, 6, 5])]));
      const senior = { layoffDays: 20 };
      const eased = resolveSetPrescription(packetOf([session(1, [12], by)], { senior }), 1);
      expect(eased.weight).toBe(resolveSetPrescription(packetOf([session(1, [12])], { senior }), 1).weight);
      expect(eased.weight).toBeLessThan(40);
    });
    test('a session with no such record is prescribed exactly as before', () => {
      for (let a = 5; a <= 14; a += 1) {
        for (const reps of [[a], [a, a], [a, a - 1, a - 2], [a, 12, 8]]) {
          const plain = [session(1, reps), session(2, [a, a, a])];
          expect(next(plain.map((s) => ({ ...s, shortened: false })))).toEqual(next(plain));
          // Holds and falls are the same with the record too: only a raise is stopped.
          if (next(plain)[0].weight <= 40) expect(next([{ ...plain[0], ...by }, plain[1]]).map((s) => s.weight)).toEqual(next(plain).map((s) => s.weight));
        }
      }
    });
    test('the reason given is the true one, before and after the session', () => {
      const packet = packetOf([session(1, [12], by), session(2, [11, 10, 9])]);
      expect(JSON.stringify(explainRecommendation(packet, 1))).toContain('you chose to do fewer sets that day');
      expect(reasonSentence(decisionFromPacket(packet))).toContain('I chose to do fewer sets that day');
      const today = { sets: session(0, [12]).sets, at: NOW, difficulty: 2 };
      const start = packetOf([session(2, [11, 10, 9])]);
      expect(nextDecisionFromPacket(start, today).weightKg).toBeGreaterThan(40);
      expect(nextDecisionFromPacket(start, { ...today, shortened: true })).toMatchObject({ weightKg: 40, shortHeld: true });
    });
    test('where the step would have waited for reps anyway, the reason is still the shorter day', () => {
      const light = (list) => list.map((s) => ({ ...s, sets: s.sets.map((x) => ({ ...x, weight: 20 })) }));
      const packet = packetOf(light([session(1, [12], by), session(2, [11, 10, 9])]));
      expect(decisionFromPacket(packet)).toMatchObject({ weightKg: 20, shortHeld: true });
      expect(reasonSentence(decisionFromPacket(packet))).toContain('I chose to do fewer sets that day');
    });
  });

  test('the record at the finish is what marks the session, and only when sets were really left out', async () => {
    const block = await seedBlock('stamped');
    const sessions = (await getLastNWorkoutSets('sot-curl', 'none', 3, 'stamped')).map((sets) => ({ sets }));
    const write = (k, kept) => createAdaptationEvent(shortEvent({ exerciseId: 'sot-curl', muscle: 'biceps', rowId: 'r', planned: 4, kept }, { workoutId: block.workoutId(k), mesocycleWeekId: block.weekId(k) }));
    expect(await stampShortenedSessions('sot-curl', sessions)).toEqual(sessions);
    await write(10, 3); // three of four done
    await createAdaptationEvent(shortEvent({ exerciseId: 'sot-curl', muscle: 'biceps', rowId: 'r', planned: 3, kept: 1 }, { workoutId: block.workoutId(9), mesocycleWeekId: block.weekId(9) })); // all three done anyway
    expect((await stampShortenedSessions('sot-curl', sessions)).map((s) => s.shortened)).toEqual([true, undefined, undefined]);
    expect((await stampShortenedSessions('sot-bench', sessions)).some((s) => s.shortened)).toBe(false);
  });
});

test('(d) a record written again replaces itself: one a lift a workout', async () => {
  const block = await seedBlock('twice');
  const line = { exerciseId: 'sot-curl', muscle: 'biceps', rowId: 'r', planned: 3, kept: 0 };
  const at = { workoutId: block.workoutId(2), mesocycleWeekId: block.weekId(2) };
  await createAdaptationEvent(shortEvent(line, at));
  expect(await createAdaptationEvent(shortEvent({ ...line, kept: 1 }, at))).toBeTruthy();
  const mine = (await getAllAdaptationEventsForUser('twice')).filter((e) => e.reasonCode === SHORT_ON_TIME);
  expect(mine.map((e) => JSON.parse(e.signalsJson).kept)).toEqual([1]);
});
