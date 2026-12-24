/**
 * An imported history reaches every reader of training history. A Hevy file goes through the real
 * parser, the real writer and a real SQLite database; then each reader is asked: the logger's
 * starting weights, the strength level and records, the exercise history, and the import's own summary.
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
jest.mock('../errorLog', () => ({ logError: jest.fn(), logWarn: jest.fn(), logInfo: jest.fn() }));
const mockStorage = new Map();
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: async (k) => mockStorage.get(k) ?? null,
  setItem: async (k, v) => { mockStorage.set(k, v); },
  removeItem: async (k) => { mockStorage.delete(k); },
}));

const { parseCSV, detectFormat, parseHevy, analyzeImport, runImport } = require('../importExternal');
const { seedExercisesIfNeeded } = require('../seedExercises');
const database = require('../database');
const { buildEvidencePacket, resolveSetPrescription } = require('../livePrescription');
const { buildLiftProgressRows } = require('../liftProgress');
const { getStrengthLevel } = require('../strengthStandards');
const { buildExerciseHistory } = require('../exerciseHistory');
const { handoverGroups, loadImportHandover } = require('../importHandover');

const U = 'u-import';
const NOW = new Date(2026, 11, 24, 18, 0).getTime();
const DAY = 24 * 60 * 60 * 1000;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const HEADER = 'title,start_time,end_time,description,exercise_title,superset_id,exercise_notes,set_index,set_type,weight_kg,reps,distance_km,duration_seconds,rpe';
const hevyDate = (daysAgo, hour) => {
  const d = new Date(NOW - daysAgo * DAY);
  return `"${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}, ${hour}:00"`;
};
// One exercise of one workout, `sets` as [type, kg, reps].
const lift = (daysAgo, name, sets) => sets.map(([kind, weight, reps], i) => (
  `Day,${hevyDate(daysAgo, 10)},${hevyDate(daysAgo, 11)},,"${name}",,,${i},${kind},${weight},${reps},,,`
));
const warmedUp = (kg, reps = 8) => [['warmup', 20, 10], ['warmup', 40, 5], ['normal', kg, reps], ['normal', kg, reps]];

const CSV = [
  HEADER,
  ...[36, 29, 22, 15, 8, 3].flatMap((ago, i) => lift(ago, 'Bench Press (Barbell)', warmedUp(80 + i * 2.5))),
  ...[30, 23, 16, 9, 2].flatMap((ago) => lift(ago, 'Squat (Barbell)', warmedUp(100))),
  ...lift(20, 'Bent Over Row (Barbell)', warmedUp(70)),
  ...lift(80, 'Overhead Press (Barbell)', warmedUp(50)),
  ...lift(3, 'Pull Up', [['normal', '', 9], ['normal', '', 8]]),
  ...lift(3, 'Zottman Thing (Machine)', [['normal', 40, 10]]),
].join('\n');

const idOf = async (name) => (await database.getAllExercises()).find((e) => e.name === name)?.id;

// As the logger asks: the days since the lift are counted from its newest set.
async function prescribe(name, { index = 1, repsMin = 6, repsMax = 10 } = {}) {
  const exercise = (await database.getAllExercises()).find((e) => e.name === name);
  const last = (await database.getLastNWorkoutSets(exercise.id, 'today', 1, U))[0];
  const layoffDays = Math.floor((NOW - Math.max(...last.map((s) => s.createdAt))) / DAY);
  const packet = await buildEvidencePacket({
    exerciseId: exercise.id, currentWorkoutId: 'today', exercise, prescription: { repsMin, repsMax }, senior: { layoffDays }, now: NOW,
  });
  return { ...resolveSetPrescription(packet, index), packet };
}

beforeAll(async () => {
  await database.db();
  await seedExercisesIfNeeded();
  const rows = parseCSV(CSV);
  expect(detectFormat(rows)).toBe('hevy');
  const parsed = parseHevy(rows);
  const result = await runImport(U, parsed, await analyzeImport(U, parsed));
  expect(result).toMatchObject({ workouts: parsed.workouts.length, skipped: 0, exercisesCreated: 1 });
}, 60000);

describe('the logger starts from imported sets', () => {
  test('a lift trained this week starts from its last weight', async () => {
    const p = await prescribe('Barbell Bench Press');
    expect(p.packet.history[0].comparable).toBe(true);
    expect(p.weight).toBeGreaterThanOrEqual(92.5);
    expect(p.reference).toEqual({ weight: 92.5, reps: 8 });
  });

  test('a lift left for more than two weeks starts lighter, inside the 45 days too', async () => {
    const p = await prescribe('Barbell Row (Bent Over)');
    expect(p.packet.history[0].comparable).toBe(true);
    expect(p.weight).toBeGreaterThan(0);
    expect(p.weight).toBeLessThan(70);
  });

  test('a lift older than 45 days still starts from the imported weight, eased, warm-ups or not', async () => {
    const p = await prescribe('Barbell Overhead Press');
    expect(p.packet.history[0].comparable).toBe(false);
    expect(p.reference).toEqual({ weight: 50, reps: 8 });
    expect(p.weight).toBeGreaterThan(0);
    expect(p.weight).toBeLessThan(50);
  });

  test('warm-ups and working sets are numbered apart, as the logger numbers its own', async () => {
    const [sets] = await database.getLastNWorkoutSets(await idOf('Barbell Bench Press'), 'today', 1, U);
    const numbers = (warm) => sets.filter((s) => (s.setType === 'warmup') === warm).map((s) => s.setNumber);
    expect(numbers(true)).toEqual([1, 2]);
    expect(numbers(false)).toEqual([1, 2]);
  });

  test('a bodyweight lift brings its reps', async () => {
    const pullUp = (await database.getAllExercises()).find((e) => /^Pull-?Up/.test(e.name));
    const p = await prescribe(pullUp.name);
    expect(p.reference?.reps).toBe(9);
  });
});

test('the strength level reads the imported lift', async () => {
  const lookup = await database.getExerciseLookup();
  const rows = buildLiftProgressRows(await database.getCompletedWorkoutSets(U), lookup);
  const bench = rows.find((r) => r.name === 'Barbell Bench Press');
  expect(bench.sessions).toBe(6);
  expect(getStrengthLevel(lookup.get(bench.exerciseId), bench.bestE1rm, 80, 'male')).toMatchObject({ label: 'Intermediate' });
});

test('records and the exercise history list every imported working set, on its own day', async () => {
  const id = await idOf('Barbell Bench Press');
  const priorSets = await database.getAllCompletedSetsForExercise(id, '', U); // what Records and the exercise screen read
  const history = buildExerciseHistory({ sets: priorSets, now: NOW });
  expect(history.history).toHaveLength(6);
  expect(JSON.stringify(history.history[0])).toContain('92.5');
  expect(new Date(priorSets[0].createdAt).toDateString()).toBe(new Date(NOW - 3 * DAY).toDateString());
  expect(await database.getCompletedSetHistoryForExercise(id, U)).toHaveLength(24);
});

test('the plan builder reads the imported lifts and the weekly sets behind them', async () => {
  const recentlyUsed = await database.getRecentlyUsedExerciseIds(U, 400); // which variants to prefer
  expect(recentlyUsed).toEqual(expect.arrayContaining([await idOf('Barbell Bench Press'), await idOf('Barbell Overhead Press')]));
  const weeks = await database.getWeeklyVolumeByMuscle(U, 4, NOW); // the volume it ramps from
  expect(weeks.every((w) => w.volumeByMuscle.chest >= 2)).toBe(true);
});

describe('what the last screen says about this file', () => {
  const load = (over) => loadImportHandover(U, { storeSex: 'male', now: NOW, ...over });
  beforeAll(() => database.logBodyMetric(U, { weightKg: 80, loggedAt: NOW }));

  test('its exact words', async () => {
    const handover = await load();
    const words = handoverGroups(handover, { withholdStrength: false })
      .map((g) => [g.title, ...g.lines.map((l) => `${l.title}: ${l.sub}`.replace(/\u00a0/g, ' '))]);
    expect(words).toEqual([
      ['Where you are strong',
        'Barbell Bench Press: Intermediate. Best estimated max 116.2 kg.',
        'Barbell Row (Bent Over): Intermediate. Best estimated max 88 kg.'],
      ['What has been moving', 'Barbell Bench Press: Estimated max up 16% across 6 workouts in the last 8 weeks.'],
      ['What has stalled', 'Barbell Back Squat: No gain for 4 weeks, across 5 workouts.'],
    ]);
    expect(handover.plan).toBe('Lifts you trained in the last two weeks start at about your last weights. Older ones start a little lighter.');
  });

  test('pounds for a person who trains in pounds', async () => {
    const [strong] = handoverGroups(await load({ units: 'lbs' }), { withholdStrength: false });
    expect(strong.lines[0].sub).toMatch(/\d\slb\.$/);
  });

  test('nothing for a person with no history', async () => {
    expect(await loadImportHandover('someone-else', { now: NOW })).toBeNull();
  });
});
