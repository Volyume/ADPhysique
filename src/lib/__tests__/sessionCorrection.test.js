/**
 * LOC-1091 (F-228 correct a finished session, F-172 log a past workout).
 *
 * Pins, against the REAL planner, the real finish report (buildSessionReport) and the real record detector
 * (pastWorkoutPRs), with the database functions replaced by an in-memory table that behaves as they do:
 *  - a mis-keyed 100 kg for 80 kg is correctable, and the false record and false volume go with it (the fault F-228
 *    names: "a typo permanently writes false records and volume");
 *  - a warm-up never counts toward the stored set count or volume, however a set is typed after the edit;
 *  - removing a set removes it locally, in the cloud, or queues the cloud delete when that fails; the workout and its
 *    sets are pushed through syncWorkout;
 *  - a corrected date moves the session and its sets by the same distance (every record order and window reads a
 *    set's own time);
 *  - a workout logged after the fact is stored finished, on its day, with no active-block link, and a failed write
 *    never leaves half a session behind;
 *  - the draft is validated with the logger's own words before anything is written.
 */
jest.mock('../database', () => ({
  createCompletedWorkout: jest.fn(),
  createWorkoutSet: jest.fn(),
  updateWorkoutSet: jest.fn(),
  deleteWorkoutSet: jest.fn(),
  renumberWorkoutSets: jest.fn(),
  updateWorkout: jest.fn(),
  shiftWorkoutSetTimes: jest.fn(),
  getWorkoutSetsForWorkout: jest.fn(),
  getExerciseLookup: jest.fn(),
  deleteWorkoutAndSets: jest.fn(),
  // The real one is one SQLite transaction (sessionCorrection.atomic.realdb.test.js).
  runWorkoutSetsTransaction: (task) => task(),
}));
jest.mock('../sync', () => ({
  syncWorkout: jest.fn(() => Promise.resolve()),
  deleteWorkoutSetFromCloud: jest.fn(() => Promise.resolve(true)),
}));
jest.mock('../syncQueue', () => ({ enqueueSyncOp: jest.fn(() => Promise.resolve()) }));
jest.mock('../widgets/writer', () => ({ writeWidgetSnapshot: jest.fn(() => Promise.resolve()) }));
jest.mock('../errorLog', () => ({ logError: jest.fn(), logWarn: jest.fn(), logInfo: jest.fn() }));

const DB = require('../database');
const SYNC = require('../sync');
const { enqueueSyncOp } = require('../syncQueue');
const { buildExerciseLookup } = require('../exercise/lookup');
const { pastWorkoutPRs } = require('../pastWorkoutPRs');
const {
  applySessionCorrection, logPastWorkout, planSetChanges, validateSessionDraft, draftFromRows, removeExerciseFromDraft,
} = require('../sessionCorrection');

const EX = [
  { id: 'bench', name: 'Bench Press', exerciseType: 'weight_reps', primaryMuscle: 'chest' },
  { id: 'plank', name: 'Plank', exerciseType: 'duration', primaryMuscle: 'abs' },
];
const LOOKUP = buildExerciseLookup(EX);
const DAY = 86_400_000;
const T0 = Date.UTC(2026, 10, 2, 10, 0, 0);

let rows; // the in-memory workout_sets table for one workout
let workoutPatch; // what updateWorkout last received
let nextId;

const row = (id, exerciseId, weight, reps, extra = {}) => ({
  id, workoutId: 'w1', exerciseId, exerciseName: null, setNumber: 1, setType: 'straight', weight, actualReps: reps,
  createdAt: T0 + rows.length, ...extra,
});

beforeEach(() => {
  jest.clearAllMocks();
  nextId = 1;
  rows = [];
  workoutPatch = null;
  DB.getExerciseLookup.mockResolvedValue(LOOKUP);
  DB.getWorkoutSetsForWorkout.mockImplementation(async () => rows.map((r) => ({ ...r })));
  DB.updateWorkoutSet.mockImplementation(async (id, f) => {
    rows = rows.map((r) => (r.id === id ? { ...r, ...f } : r));
  });
  DB.createWorkoutSet.mockImplementation(async (d) => {
    const r = { id: `new${nextId++}`, ...d };
    rows.push(r);
    return r;
  });
  DB.deleteWorkoutSet.mockImplementation(async (_u, id) => { rows = rows.filter((r) => r.id !== id); return true; });
  DB.renumberWorkoutSets.mockResolvedValue([]);
  DB.shiftWorkoutSetTimes.mockImplementation(async (_w, d) => { rows = rows.map((r) => ({ ...r, createdAt: r.createdAt + d })); });
  DB.updateWorkout.mockImplementation(async (_id, f) => { workoutPatch = f; });
  DB.createCompletedWorkout.mockImplementation(async (userId, f) => ({ id: 'w1', userId, ...f }));
  DB.deleteWorkoutAndSets.mockResolvedValue(true);
});

const WORKOUT = { id: 'w1', routineId: null, startedAt: T0, endedAt: T0 + 3_600_000, notes: '' };

// Records the session shows once opened: worked out from the stored rows against an earlier best of 90 x 5.
const prior = { bench: [{ id: 'old', exerciseId: 'bench', weight: 90, actualReps: 5, setType: 'straight', createdAt: 5 }] };
const recordsNow = () => pastWorkoutPRs({ sets: rows, priorSetsByExercise: prior, exerciseById: LOOKUP });

describe('F-228: correcting a finished session', () => {
  test('a mis-keyed weight is corrected, and the false record and false volume are corrected with it', async () => {
    rows = [row('s1', 'bench', 100, 5), row('s2', 'bench', 80, 5)]; // the 100 was meant to be 80
    expect(recordsNow()).toHaveLength(1); // the false record exists before the correction
    const originalRows = rows.map((r) => ({ ...r }));
    const draft = { startedAt: T0, notes: '', sets: draftFromRows(rows) };
    draft.sets[0].weight = '80';

    const out = await applySessionCorrection({ userId: 'u1', supabaseUserId: 'sb1', workout: WORKOUT, originalRows, draft });

    expect(DB.updateWorkoutSet).toHaveBeenCalledWith('s1', { weight: 80 });
    expect(recordsNow()).toEqual([]); // 80 x 5 does not beat 90 x 5
    expect(out.totalVolume).toBe(800); // 80 x 5 + 80 x 5, not 900
    expect(workoutPatch).toMatchObject({ setCount: 2, totalVolume: 800 });
  });

  test('a warm-up never counts toward the stored set count or volume, including one an edit turns into a warm-up', async () => {
    rows = [row('s1', 'bench', 60, 8), row('s2', 'bench', 100, 5)];
    const originalRows = rows.map((r) => ({ ...r }));
    const draft = { startedAt: T0, notes: '', sets: draftFromRows(rows) };
    draft.sets[0].setType = 'warmup';

    const out = await applySessionCorrection({ userId: 'u1', supabaseUserId: 'sb1', workout: WORKOUT, originalRows, draft });

    expect(DB.updateWorkoutSet).toHaveBeenCalledWith('s1', { setType: 'warmup', evidenceClass: null });
    expect(out.setCount).toBe(1);
    expect(out.totalVolume).toBe(500);
    // and a warm-up is never a record
    expect(pastWorkoutPRs({ sets: rows, priorSetsByExercise: { bench: [] }, exerciseById: LOOKUP })).toEqual([]);
  });

  test('a removed set is deleted locally, renumbered, deleted in the cloud, and the workout is pushed again', async () => {
    rows = [row('s1', 'bench', 80, 5), row('s2', 'bench', 80, 5, { setNumber: 2 })];
    const originalRows = rows.map((r) => ({ ...r }));
    const draft = { startedAt: T0, notes: '', sets: draftFromRows(rows).slice(0, 1) };

    await applySessionCorrection({ userId: 'u1', supabaseUserId: 'sb1', workout: WORKOUT, originalRows, draft });

    expect(DB.deleteWorkoutSet).toHaveBeenCalledWith('u1', 's2');
    expect(DB.renumberWorkoutSets).toHaveBeenCalledWith('w1', 'bench');
    expect(SYNC.deleteWorkoutSetFromCloud).toHaveBeenCalledWith('sb1', 's2');
    expect(SYNC.syncWorkout).toHaveBeenCalledWith('sb1', 'w1');
    expect(enqueueSyncOp).not.toHaveBeenCalled();
  });

  test('a failed cloud delete is queued, the logger\'s own fallback', async () => {
    SYNC.deleteWorkoutSetFromCloud.mockResolvedValueOnce(false);
    rows = [row('s1', 'bench', 80, 5), row('s2', 'bench', 80, 5)];
    const originalRows = rows.map((r) => ({ ...r }));
    await applySessionCorrection({
      userId: 'u1', supabaseUserId: 'sb1', workout: WORKOUT, originalRows,
      draft: { startedAt: T0, notes: '', sets: draftFromRows(rows).slice(0, 1) },
    });
    expect(enqueueSyncOp).toHaveBeenCalledWith('workout_set_delete', 's2', 'sb1');
  });

  test('a signed-out phone writes locally and pushes nothing', async () => {
    rows = [row('s1', 'bench', 80, 5)];
    const originalRows = rows.map((r) => ({ ...r }));
    const draft = { startedAt: T0, notes: '', sets: draftFromRows(rows) };
    draft.sets[0].actualReps = '6';
    await applySessionCorrection({ userId: 'u1', supabaseUserId: null, workout: WORKOUT, originalRows, draft });
    expect(DB.updateWorkoutSet).toHaveBeenCalledWith('s1', { actualReps: 6 });
    expect(SYNC.syncWorkout).not.toHaveBeenCalled();
  });

  test('a set added to an exercise is numbered after the last, stamped after the session\'s sets, with no entry fact guessed', async () => {
    rows = [row('s1', 'bench', 80, 5, { setNumber: 1 })];
    const originalRows = rows.map((r) => ({ ...r }));
    const draft = { startedAt: T0, notes: '', sets: [...draftFromRows(rows), { id: null, key: 'k', exerciseId: 'bench', exerciseName: null, setType: 'straight', weight: '82.5', actualReps: '4' }] };
    await applySessionCorrection({ userId: 'u1', supabaseUserId: 'sb1', workout: WORKOUT, originalRows, draft });
    const made = DB.createWorkoutSet.mock.calls[0][0];
    expect(made).toMatchObject({ userId: 'u1', workoutId: 'w1', exerciseId: 'bench', setNumber: 2, weight: 82.5, actualReps: 4 });
    expect(made).not.toHaveProperty('entryTyped'); // unknown, never guessed (D219)
    expect(made.createdAt).toBeGreaterThan(originalRows[0].createdAt);
  });

  test('a corrected date moves the session, its end and its sets by the same distance', async () => {
    rows = [row('s1', 'bench', 80, 5)];
    const originalRows = rows.map((r) => ({ ...r }));
    const draft = { startedAt: T0 - 3 * DAY, notes: 'Felt heavy', sets: draftFromRows(rows) };
    await applySessionCorrection({ userId: 'u1', supabaseUserId: 'sb1', workout: WORKOUT, originalRows, draft });
    expect(DB.shiftWorkoutSetTimes).toHaveBeenCalledWith('w1', -3 * DAY);
    expect(workoutPatch).toMatchObject({ startedAt: T0 - 3 * DAY, endedAt: T0 + 3_600_000 - 3 * DAY, notes: 'Felt heavy' });
    expect(rows[0].createdAt).toBe(originalRows[0].createdAt - 3 * DAY);
  });

  test('an unchanged draft writes no set and moves no date', async () => {
    rows = [row('s1', 'bench', 80, 5)];
    const originalRows = rows.map((r) => ({ ...r }));
    await applySessionCorrection({ userId: 'u1', supabaseUserId: 'sb1', workout: WORKOUT, originalRows, draft: { startedAt: T0, notes: '', sets: draftFromRows(rows) } });
    expect(DB.updateWorkoutSet).not.toHaveBeenCalled();
    expect(DB.createWorkoutSet).not.toHaveBeenCalled();
    expect(DB.deleteWorkoutSet).not.toHaveBeenCalled();
    expect(DB.shiftWorkoutSetTimes).not.toHaveBeenCalled();
  });

  test('a session with no routine is renamed from what it now holds; a routine session keeps its routine name', async () => {
    rows = [row('s1', 'bench', 80, 5)];
    const originalRows = rows.map((r) => ({ ...r }));
    const draft = { startedAt: T0, notes: '', sets: draftFromRows(rows) };
    await applySessionCorrection({ userId: 'u1', workout: WORKOUT, originalRows, draft });
    expect(workoutPatch.name).toBe('Bench Press');
    await applySessionCorrection({ userId: 'u1', workout: { ...WORKOUT, routineId: 'r1' }, originalRows, draft });
    expect(workoutPatch).not.toHaveProperty('name');
  });
});

describe('planSetChanges', () => {
  test('lists exactly the changed sets, the added ones and the removed ones', () => {
    const original = [row('a', 'bench', 80, 5), row('b', 'bench', 80, 5), row('c', 'plank', 0, 30)];
    const sets = draftFromRows(original).filter((s) => s.id !== 'b');
    sets[0].weight = '85';
    sets.push({ id: null, key: 'n', exerciseId: 'plank', exerciseName: null, setType: 'straight', weight: '0', actualReps: '40' });
    const plan = planSetChanges(original, { sets });
    expect(plan.updates).toEqual([{ id: 'a', fields: { weight: 85 } }]);
    expect(plan.deletes.map((d) => d.id)).toEqual(['b']);
    expect(plan.creates).toHaveLength(1);
    expect(plan.exerciseIds.sort()).toEqual(['bench', 'plank']);
  });
});

describe('validateSessionDraft', () => {
  const ok = { id: 'a', key: 'a', exerciseId: 'bench', exerciseName: null, setType: 'straight', weight: '80', actualReps: '5' };
  test('accepts a sound draft', () => {
    expect(validateSessionDraft({ startedAt: T0, sets: [ok] }, { lookup: LOOKUP, now: T0 + 1 }).ok).toBe(true);
  });
  test('refuses a future date, no sets, a range, missing reps and missing weight, in the logger\'s words', () => {
    const v = (d) => validateSessionDraft({ startedAt: T0, sets: [ok], ...d }, { lookup: LOOKUP, now: T0 + 1 });
    expect(v({ startedAt: T0 + 10 }).title).toBe('Date needed');
    expect(v({ sets: [] }).title).toBe('No sets');
    expect(v({ sets: [{ ...ok, weight: '6-10' }] }).title).toBe('Weight needed');
    expect(v({ sets: [{ ...ok, actualReps: '' }] }).title).toBe('Reps needed');
    expect(v({ sets: [{ ...ok, weight: '' }] }).title).toBe('Weight needed');
  });
  test('a plank needs seconds, not a weight', () => {
    const plank = { ...ok, exerciseId: 'plank', weight: '', actualReps: '45' };
    expect(validateSessionDraft({ startedAt: T0, sets: [plank] }, { lookup: LOOKUP, now: T0 + 1 }).ok).toBe(true);
  });
});

describe('F-172: logging a past workout', () => {
  const sets = [
    { id: null, key: 'a', exerciseId: 'bench', exerciseName: null, setType: 'warmup', weight: '60', actualReps: '8' },
    { id: null, key: 'b', exerciseId: 'bench', exerciseName: null, setType: 'straight', weight: '100', actualReps: '5' },
  ];

  test('is stored finished on its own day, sets stamped inside it, totals from the stored rows, pushed once', async () => {
    const start = T0 - 9 * DAY;
    const out = await logPastWorkout({ userId: 'u1', supabaseUserId: 'sb1', draft: { startedAt: start, notes: ' Garage session ', sets } });
    expect(DB.createCompletedWorkout).toHaveBeenCalledWith('u1', expect.objectContaining({ startedAt: start, notes: 'Garage session' }));
    const stamps = DB.createWorkoutSet.mock.calls.map((c) => c[0].createdAt);
    expect(stamps.every((t) => t >= start && t < start + DAY)).toBe(true);
    expect(stamps[1]).toBeGreaterThan(stamps[0]);
    expect(out).toMatchObject({ id: 'w1', setCount: 1, totalVolume: 500 }); // the warm-up is out of both
    expect(workoutPatch).toMatchObject({ name: 'Bench Press', setCount: 1, totalVolume: 500 });
    expect(SYNC.syncWorkout).toHaveBeenCalledTimes(1);
    expect(SYNC.syncWorkout).toHaveBeenCalledWith('sb1', 'w1');
  });

  test('numbers working sets and warm-ups the way the logger does, through the one renumber', async () => {
    await logPastWorkout({ userId: 'u1', draft: { startedAt: T0, notes: '', sets } });
    expect(DB.renumberWorkoutSets).toHaveBeenCalledWith('w1', 'bench');
  });

  test('a failure part-way leaves no half-written session behind', async () => {
    DB.createWorkoutSet.mockRejectedValueOnce(new Error('disk'));
    await expect(logPastWorkout({ userId: 'u1', draft: { startedAt: T0, notes: '', sets } })).rejects.toThrow('disk');
    expect(DB.deleteWorkoutAndSets).toHaveBeenCalledWith('u1', 'w1');
    expect(SYNC.syncWorkout).not.toHaveBeenCalled();
  });
});

describe('review fixes: set types and evidence class match what the logger stores', () => {
  test('a session holding myo-reps and rest-pause sets saves a note change', async () => {
    rows = [row('s1', 'bench', 80, 5, { setType: 'myo_reps' }), row('s2', 'bench', 80, 5, { setType: 'rest_pause', setNumber: 2 })];
    const originalRows = rows.map((r) => ({ ...r }));
    const draft = { startedAt: T0, notes: 'felt strong', sets: draftFromRows(rows) };
    expect(validateSessionDraft(draft, { lookup: LOOKUP, now: T0 + 1 })).toEqual({ ok: true });
    await applySessionCorrection({ userId: 'u1', supabaseUserId: null, workout: WORKOUT, originalRows, draft });
    expect(workoutPatch).toMatchObject({ notes: 'felt strong' });
    expect(DB.updateWorkoutSet).not.toHaveBeenCalled();
  });

  test('a value no other reader knows is refused', () => {
    const draft = { startedAt: T0, notes: '', sets: draftFromRows([row('s1', 'bench', 80, 5, { setType: 'failure' })]) };
    expect(validateSessionDraft(draft, { lookup: LOOKUP, now: T0 + 1 }).ok).toBe(false);
  });

  const BALLISTIC = buildExerciseLookup([{ id: 'swing', name: 'Kettlebell Swing', exerciseType: 'weight_reps', primaryMuscle: 'glutes', loadCharacter: 'ballistic' }]);

  test('a ballistic lift logged after the fact is stamped ballistic, as the live logger stamps it', async () => {
    DB.getExerciseLookup.mockResolvedValue(BALLISTIC);
    const sets = [{ id: null, key: 'k', exerciseId: 'swing', exerciseName: null, setType: 'straight', weight: '24', actualReps: '10' }];
    await logPastWorkout({ userId: 'u1', draft: { startedAt: T0, notes: '', sets } });
    expect(DB.createWorkoutSet).toHaveBeenCalledWith(expect.objectContaining({ exerciseId: 'swing', evidenceClass: 'ballistic' }));
  });

  test('a warm-up added or a plain lift gets no class', async () => {
    const sets = [
      { id: null, key: 'k', exerciseId: 'bench', exerciseName: null, setType: 'straight', weight: '80', actualReps: '5' },
    ];
    await logPastWorkout({ userId: 'u1', draft: { startedAt: T0, notes: '', sets } });
    expect(DB.createWorkoutSet).toHaveBeenCalledWith(expect.objectContaining({ evidenceClass: null }));
  });

  test('a warm-up turned into a working set on a ballistic lift takes the class; the reverse clears it', async () => {
    DB.getExerciseLookup.mockResolvedValue(BALLISTIC);
    rows = [row('s1', 'swing', 8, 10, { setType: 'warmup', evidenceClass: null }), row('s2', 'swing', 24, 10, { evidenceClass: 'ballistic' })];
    const originalRows = rows.map((r) => ({ ...r }));
    const draft = { startedAt: T0, notes: '', sets: draftFromRows(rows) };
    draft.sets[0].setType = 'straight';
    draft.sets[1].setType = 'warmup';
    await applySessionCorrection({ userId: 'u1', workout: WORKOUT, originalRows, draft });
    expect(DB.updateWorkoutSet).toHaveBeenCalledWith('s1', { setType: 'straight', evidenceClass: 'ballistic' });
    expect(DB.updateWorkoutSet).toHaveBeenCalledWith('s2', { setType: 'warmup', evidenceClass: null });
  });

  test('a circuit session keeps its stored class on a retyped or added set (read from the stored siblings)', () => {
    const stored = [row('s1', 'swing', 24, 10, { evidenceClass: 'circuit_ballistic' }), row('s2', 'swing', 8, 10, { setType: 'warmup', evidenceClass: null })];
    const draft = { sets: [...draftFromRows(stored), { id: null, key: 'n', exerciseId: 'swing', setType: 'straight', weight: '24', actualReps: '10' }] };
    draft.sets[1].setType = 'dropset';
    const plan = planSetChanges(stored, draft, { lookup: BALLISTIC });
    expect(plan.updates).toEqual([{ id: 's2', fields: { setType: 'dropset', evidenceClass: 'circuit_ballistic' } }]);
    expect(plan.creates[0].evidenceClass).toBe('circuit_ballistic');
  });
});

describe('H1/H2: length and removing an exercise', () => {
  test('a corrected length is stored as duration and end time, and blank leaves it alone', async () => {
    rows = [row('s1', 'bench', 80, 5)];
    const originalRows = rows.map((r) => ({ ...r }));
    const draft = { startedAt: T0, notes: '', durationMinutes: '45', sets: draftFromRows(rows) };
    await applySessionCorrection({ userId: 'u1', supabaseUserId: 'sb1', workout: { ...WORKOUT, durationMinutes: 400 }, originalRows, draft });
    expect(workoutPatch).toMatchObject({ durationMinutes: 45, endedAt: T0 + 45 * 60000 });
    await applySessionCorrection({ userId: 'u1', supabaseUserId: 'sb1', workout: { ...WORKOUT, durationMinutes: 400 }, originalRows, draft: { ...draft, durationMinutes: '' } });
    expect(workoutPatch).not.toHaveProperty('durationMinutes');
    expect(SYNC.syncWorkout).toHaveBeenCalledWith('sb1', 'w1');
  });

  test('a length that is not whole minutes is refused before anything is written', () => {
    const draft = { startedAt: T0, notes: '', durationMinutes: '4.5', sets: draftFromRows([row('s1', 'bench', 80, 5)]) };
    expect(validateSessionDraft(draft, { lookup: LOOKUP }).ok).toBe(false);
    expect(validateSessionDraft({ ...draft, durationMinutes: '' }, { lookup: LOOKUP }).ok).toBe(true);
  });

  test('removing an exercise deletes its sets, keeps the rest, and drops a false record with it', async () => {
    rows = [row('s1', 'bench', 100, 5), row('s2', 'bench', 100, 5, { setNumber: 2 }), row('p1', 'plank', 0, 60)];
    expect(recordsNow().length).toBeGreaterThan(0);
    const originalRows = rows.map((r) => ({ ...r }));
    const draft = { startedAt: T0, notes: '', sets: removeExerciseFromDraft(draftFromRows(rows), 'bench') };
    const out = await applySessionCorrection({ userId: 'u1', supabaseUserId: 'sb1', workout: WORKOUT, originalRows, draft });
    expect(DB.deleteWorkoutSet).toHaveBeenCalledWith('u1', 's1');
    expect(DB.deleteWorkoutSet).toHaveBeenCalledWith('u1', 's2');
    expect(DB.deleteWorkoutSet).not.toHaveBeenCalledWith('u1', 'p1');
    expect(SYNC.deleteWorkoutSetFromCloud).toHaveBeenCalledWith('sb1', 's1');
    expect(recordsNow()).toEqual([]);
    expect(out.totalVolume).toBe(0);
    expect(workoutPatch.name).toBe('Plank');
  });

  test('removing the only exercise leaves no sets, which the draft check refuses', () => {
    const draft = { startedAt: T0, notes: '', sets: removeExerciseFromDraft(draftFromRows([row('s1', 'bench', 80, 5)]), 'bench') };
    expect(validateSessionDraft(draft, { lookup: LOOKUP }).ok).toBe(false);
  });
});

describe('the logger ceilings (500 kg, 1100 lb, 200 reps) hold in the editor', () => {
  const set = (over) => ({ id: null, key: 'n', exerciseId: 'x', setType: 'straight', weight: '100', actualReps: '5', ...over });
  const check = (s, ctx = {}) => validateSessionDraft({ startedAt: T0, sets: [s] }, { now: T0 + 1, ...ctx });

  test('at the ceiling saves; over it is refused', () => {
    expect(check(set({ weight: '500', actualReps: '200' })).ok).toBe(true);
    expect(check(set({ weight: '500.5' })).title).toBe('Check the weight');
    expect(check(set({ actualReps: '201' })).title).toBe('Check the reps');
  });

  test('pounds are judged and named in pounds (the draft holds kilograms)', () => {
    expect(check(set({ weight: '498.952' }), { entryUnit: 'lbs' }).ok).toBe(true); // 1100 lb
    expect(check(set({ weight: '499.406' }), { entryUnit: 'lbs' }).message).toBe('Enter a weight of 1100 lb or less before saving this set.'); // 1101 lb
  });

  test('seconds and metres are not capped', () => {
    expect(check(set({ exerciseType: 'duration', weight: '', actualReps: '600' })).ok).toBe(true);
    expect(check(set({ exerciseType: 'distance', weight: '5000', actualReps: '1500' })).ok).toBe(true);
  });

  test('a figure the stored set already held does not block another correction', () => {
    const originalRows = [{ id: 's1', weight: 600, actualReps: 250 }];
    const held = set({ id: 's1', weight: '600', actualReps: 250 });
    expect(check(held, { originalRows }).ok).toBe(true);
    expect(check({ ...held, weight: '601' }, { originalRows }).ok).toBe(false);
  });
});
