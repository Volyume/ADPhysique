/**
 * feedbackWorkout.test.js: the facts "Send to AI" hands the text builder (founder 24 Dec 2026).
 *
 * What must hold: the action is there exactly when the text may be built; body weight is offered only while weight
 * figures are allowed; a planned lift is never called missed when it may have been swapped or was left out for an
 * injury; a set count is stated only when this phone knows it; and a workout opened later is explained with the sessions
 * before it, never the ones since.
 */
import { resolveSetPrescription } from '../livePrescription';
import {
  bodyWeightOffered, cutNote, evidenceSessions, feedbackAvailable, feedbackLift, loadFeedbackWorkout, matchPlan,
  recoveryTargets, servedSets, weightSuggested, whenDone,
} from '../feedbackWorkout';
import { buildFeedbackPrompt } from '../askForFeedback/buildFeedbackPrompt';
import { deriveSafetyState, SAFETY_STATE_UNKNOWN } from '../safetyState';

jest.mock('../errorLog', () => ({ logError: jest.fn(), logWarn: jest.fn(), logInfo: jest.fn() }));
jest.mock('../deficitHold', () => ({ readDeficitHold: jest.fn(async () => ({ reason: null, inputs: { weightKg: 80, ageYears: 30, heightCm: 180 } })) }));
const mockStore = { barWeight: 20 };
jest.mock('../../store/useAppStore', () => ({ __esModule: true, default: { getState: () => mockStore } }));
jest.mock('../programmePosition', () => ({ resolveProgrammePosition: jest.fn(async () => null) }));
const mockDb = {};
jest.mock('../database', () => new Proxy({}, { get: (_t, k) => (k === '__esModule' ? true : mockDb[k] ?? (async () => null)) }));

const DAY = 86400000;
const START = Date.UTC(2026, 11, 22, 18, 0, 0);
const safe = deriveSafetyState({ mode: 'normal', edFlag: null, scoffScore: 0 });
const set = (extra = {}) => ({ setType: 'straight', weight: 60, actualReps: 10, ...extra });

describe('feedbackAvailable', () => {
  const done = [{ name: 'Bench press', loggedSets: [set()] }];
  test.each([
    ['nothing withheld', safe, true],
    ['no safety state', null, false],
    ['not read yet', SAFETY_STATE_UNKNOWN, false],
    ['calm mode', deriveSafetyState({ mode: 'calm', edFlag: null, scoffScore: 0 }), false],
    ['an open wellbeing flag', deriveSafetyState({ mode: 'normal', edFlag: { id: 'f' }, scoffScore: 0 }), false],
    ['a concerning score', deriveSafetyState({ mode: 'normal', edFlag: null, scoffScore: 2 }), false],
    ['a failed safety read', deriveSafetyState({ mode: 'read_failed', edFlag: null, scoffScore: 0 }), false],
  ])('%s', (_name, safety, expected) => {
    expect(feedbackAvailable(safety, done)).toBe(expected);
    // The action and the text give the same answer.
    const text = buildFeedbackPrompt({ safety, session: { startedAt: START }, lifts: [{ name: 'Bench press', sets: [set()] }] });
    expect(!text.blocked).toBe(expected);
  });
  test('no working sets, no action', () => {
    expect(feedbackAvailable(safe, [])).toBe(false);
    expect(feedbackAvailable(safe, undefined)).toBe(false);
    expect(feedbackAvailable(safe, [{ name: 'Bench press', loggedSets: [set({ setType: 'warmup' })] }])).toBe(false);
  });
});

test('body weight is offered only with a weight on record and nothing withholding it', () => {
  expect(bodyWeightOffered({ safety: safe, holdReason: null, bodyWeightKg: 80 })).toBe(true);
  expect(bodyWeightOffered({ safety: safe, holdReason: 'under_18', bodyWeightKg: 80 })).toBe(false);
  expect(bodyWeightOffered({ safety: safe, holdReason: 'low_bmi', bodyWeightKg: 80 })).toBe(false);
  expect(bodyWeightOffered({ safety: SAFETY_STATE_UNKNOWN, holdReason: null, bodyWeightKg: 80 })).toBe(false);
  expect(bodyWeightOffered({ safety: deriveSafetyState({ mode: 'normal', edFlag: { id: 'f' } }), holdReason: null, bodyWeightKg: 80 })).toBe(false);
  expect(bodyWeightOffered({ safety: safe, holdReason: null, bodyWeightKg: null })).toBe(false);
});

test('the cut note names only what was cut for length, once', () => {
  expect(cutNote([])).toBeNull();
  expect(cutNote([{ key: 'reason', detail: 'No recorded reason for Bench press.' }])).toBeNull();
  expect(cutNote([
    { key: 'next', detail: 'What the coach plans for each lift next is left out to keep it short.' },
    { key: 'history', detail: '9 earlier sessions left out to keep it short.' },
    { key: 'lift_detail', detail: '2 lifts that met the plan shown on one line.' },
  ])).toBe('Left out to keep it short: what your coach plans for each lift next; 9 earlier sessions; the detail of 2 lifts that met the plan.');
});

describe('matchPlan', () => {
  const row = (id, changedAt = START - DAY) => ({ exerciseId: id, name: id, slotId: `s-${id}`, changedAt });
  const call = (p) => matchPlan({ startedAt: START, fresh: true, effects: [], ...p });

  test('a planned lift with no sets is missed; a lift outside the plan was added', () => {
    expect(call({ loggedIds: ['bench'], planRows: [row('bench'), row('row')] }).skipped).toEqual(['row']);
    const added = call({ loggedIds: ['bench', 'curl'], planRows: [row('bench')] });
    expect([...added.added]).toEqual(['curl']);
    expect(added.skipped).toEqual([]);
  });
  test('one of each may be a swap, so neither is said', () => {
    const r = call({ loggedIds: ['bench', 'pulldown'], planRows: [row('bench'), row('row')] });
    expect(r.skipped).toEqual([]);
    expect([...r.added]).toEqual([]);
    expect(r.rowFor.has('pulldown')).toBe(false);
  });
  test('a swap the app made for an injury counts as planned, and an omitted lift is never named', () => {
    const r = call({
      loggedIds: ['press'],
      planRows: [row('bench'), row('dips'), row('fly')],
      effects: [{ effect: 'substituted', exerciseFrom: 'bench', exerciseTo: 'press' }, { effect: 'omitted', exerciseFrom: 'dips' }, { effect: 'declined_today', exerciseFrom: 'fly' }],
    });
    expect(r.rowFor.get('press').exerciseId).toBe('bench');
    expect(r.skipped).toEqual([]);
  });
  test('a lift put in the plan after the workout was not missed, and an old workout never says "added"', () => {
    expect(call({ loggedIds: ['bench'], planRows: [row('bench'), row('row', START + DAY)] }).skipped).toEqual([]);
    expect([...call({ loggedIds: ['bench', 'curl'], planRows: [row('bench')], fresh: false }).added]).toEqual([]);
  });
});

test('the set count is stated only when it is known', () => {
  expect(servedSets({ row: { sets: 3 }, allocated: 4 })).toBe(4);
  expect(servedSets({ row: { sets: 3 } })).toBe(3);
  expect(servedSets({ row: { sets: 3 }, delta: -1 })).toBe(2);
  expect(servedSets({ row: { sets: 1 }, delta: -1 })).toBe(1);
  expect(servedSets({ row: { sets: 3 }, eased: true })).toBeNull();
  expect(servedSets({ row: null })).toBeNull();
});

test('recovery weeks do not use up the three sessions the coach learns from', () => {
  const s = (n, isDeload = false) => ({ at: n, isDeload });
  expect(evidenceSessions([s(6), s(5, true), s(4), s(3), s(2)]).map((x) => x.at)).toEqual([6, 5, 4, 3]);
});

test('a day eased on purpose does not use up the three sessions either', () => {
  const s = (n, extra = {}) => ({ at: n, isDeload: false, ...extra });
  // Two eased days in a row: the three ordinary sessions before them are still read.
  expect(evidenceSessions([s(6, { eased: true }), s(5, { eased: true }), s(4), s(3), s(2), s(1)]).map((x) => x.at)).toEqual([6, 5, 4, 3, 2]);
  // Never more than the six the logger reads.
  expect(evidenceSessions([s(8, { eased: true }), s(7, { eased: true }), s(6, { eased: true }), s(5, { eased: true }), s(4), s(3), s(2)]).map((x) => x.at)).toEqual([8, 7, 6, 5, 4, 3]);
});

test('recovery targets come from the last session outside that week', () => {
  const heavy = [set({ rir: 1 }), set({ rir: 1 }), set({ rir: 1 })];
  const targets = recoveryTargets([{ mesocycleWeekId: 'w5', sets: [set({ weight: 40 })] }, { mesocycleWeekId: 'w4', sets: heavy }], 'w5');
  expect(targets.length).toBeGreaterThan(0);
  expect(targets.every((x) => x.weight > 40)).toBe(true);
  expect(recoveryTargets([], 'w5')).toBeNull();
});

test('a starting weight counts as suggested only where this phone knows it was', () => {
  const kept = { weight: 60, entryTyped: 0 };
  const typed = { weight: 60, entryTyped: 1 };
  expect(weightSuggested({ recorded: { weightKg: 60 }, first: typed, hasHistory: true })).toBe(true);
  expect(weightSuggested({ recorded: { weightKg: null }, first: kept, hasHistory: true })).toBe(false);
  expect(weightSuggested({ recorded: null, first: kept, hasHistory: true })).toBe(true);
  expect(weightSuggested({ recorded: null, first: typed, hasHistory: true })).toBe(false);
  expect(weightSuggested({ recorded: null, first: kept, hasHistory: false })).toBe(false);
  expect(weightSuggested({ recorded: { weightKg: 0 }, first: { weight: 0, entryTyped: 0 }, hasHistory: true })).toBe(false);
});

describe('feedbackLift', () => {
  const group = { exerciseId: 'bench', name: 'Bench press', exerciseType: 'weight_reps', loadSemantics: 'total', rows: [set()] };
  test('a lift outside the plan carries no plan, reason or evidence', () => {
    const l = feedbackLift({ group, row: undefined, packet: { history: [] }, recorded: { code: 'x' }, startedAt: START });
    expect([l.prescription, l.packet, l.decision, l.setDelta]).toEqual([null, null, null, 0]);
  });
  test('the recorded decision wins, and a lift trained since has no evidence left to promise a next session from', () => {
    const recorded = { code: 'x' };
    const l = feedbackLift({ group, row: { repsMin: 8, repsMax: 10 }, packet: { history: [], authored: null }, recorded, trainedSince: true, startedAt: START });
    expect(l.decision).toBe(recorded);
    expect(l.packet).toBeNull();
  });
});

// The whole path on this phone's records: loader, then the builder.
describe('loadFeedbackWorkout', () => {
  const bench = { id: 'bench', name: 'Bench press', exerciseType: 'weight_reps', exerciseCategory: 'compound', incrementKg: 2.5, loadSemantics: 'total' };
  const workout = (id, daysAgo, extra = {}) => ({
    id, routineId: 'r1', mesocycleId: null, mesocycleWeekId: null, isCompleted: 1, sessionDifficulty: 3, jointDiscomfort: null,
    startedAt: START - daysAgo * DAY, endedAt: START - daysAgo * DAY + 3000000, durationMinutes: 50, ...extra,
  });
  const sets = (w, weight, reps, typed = 1) => reps.map((r, i) => ({
    id: `${w.id}-${i}`, workoutId: w.id, exerciseId: 'bench', exerciseName: 'Bench press', setNumber: i + 1, setType: 'straight', weight, actualReps: r,
    targetRepsMin: 8, targetRepsMax: 10, entryTyped: typed, createdAt: w.startedAt + (i + 1) * 60000,
  }));
  const older = workout('w1', 14);
  const before = workout('w2', 7);
  const own = workout('w3', 0);
  const since = workout('w4', -7);

  function phone({ later = false, routineId = 'r1' } = {}) {
    const all = [...(later ? [since] : []), { ...own, routineId }, before, older];
    const byWorkout = { w1: sets(older, 60, [10, 9, 9]), w2: sets(before, 60, [10, 10, 10]), w3: sets(own, 62.5, [9, 8, 8], 0), w4: sets(since, 80, [5, 5, 5]) };
    Object.assign(mockDb, {
      getWorkoutById: async (id) => all.find((w) => w.id === id) ?? null,
      getWorkoutSetsForWorkout: async (id) => byWorkout[id],
      getExerciseLookup: async () => jest.requireActual('../exercise/lookup').buildExerciseLookup([bench]),
      getAllWorkouts: async () => all,
      getLastNWorkoutSets: async (_ex, not, n) => all.filter((w) => w.id !== not).slice(0, n).map((w) => byWorkout[w.id]),
      getRoutineExercisesWithDetails: async () => [{ exercise: bench, routineExercise: { id: 's1', recommendedSets: 3, recommendedRepsMin: 8, recommendedRepsMax: 10, createdAt: START - 90 * DAY } }],
      getRoutineById: async () => ({ id: 'r1', programmeId: null }),
      stampCapabilityConstrainedSessions: async (_u, _e, h) => h,
      getAllMesocyclesForUser: async () => [],
      getAllAdaptationEventsForUser: async () => [],
    });
  }
  const load = (extra) => loadFeedbackWorkout({ userId: 'u1', workoutId: 'w3', units: 'kg', userProfile: { experience: 'intermediate' }, bodyWeightUnits: 'kg', ...extra });
  const textOf = (facts, extra) => buildFeedbackPrompt({ ...facts.input, safety: safe, ...extra }).text;

  test('straight after the finish: the plan, the reason, the sessions before, what comes next', async () => {
    phone();
    const facts = await load();
    const text = textOf(facts);
    expect(text).toContain('62.5 kg x 9, 8, 8');
    expect(text).toContain('3 sets');
    expect(text).toMatch(/Why: /);
    expect(text).toMatch(/Next/);
    expect(text).not.toContain('Body weight');
    expect(textOf(facts, { includeBodyWeight: true })).toContain('Body weight: 80 kg.');
  });
  test('read in pounds: the stored kilograms are never taken for pounds, so the reason and the next weight are the logger\'s', async () => {
    phone();
    const facts = await load({ units: 'lbs' });
    expect(facts.input.lifts[0].packet.exercise).toMatchObject({ units: 'kg', loadUnits: 'lbs' });
    expect(resolveSetPrescription(facts.input.lifts[0].packet, 1).weight).toBe(63.503); // 140 lb, up from 60 kg
  });
  test.each([[18, 63], [20, 62.5]])('the bar in Settings (%s kg) decides the next weight, as in the logger', async (barWeight, next) => {
    phone();
    mockStore.barWeight = barWeight;
    const { getLastNWorkoutSets } = mockDb;
    const [detail] = await mockDb.getRoutineExercisesWithDetails();
    mockDb.getRoutineExercisesWithDetails = async () => [{ ...detail, exercise: { ...bench, equipmentCategory: 'barbell' } }];
    const heavier = (rows, by) => rows.map((x) => ({ ...x, weight: x.weight + by }));
    mockDb.getLastNWorkoutSets = async (...a) => (await getLastNWorkoutSets(...a)).map((rows) => heavier(rows, 0.5));
    const { packet } = (await load()).input.lifts[0];
    mockStore.barWeight = 20;
    expect(packet.exercise.barKg).toBe(barWeight);
    expect(resolveSetPrescription(packet, 1).weight).toBe(next); // up from 60.5 kg
  });
  test('opened after a later session: that session is nowhere in the text, and nothing is promised about the next', async () => {
    phone();
    const atFinish = await load();
    phone({ later: true });
    const later = await load();
    expect(textOf(later)).not.toContain('80 kg');
    expect(later.input.lifts[0].history.map((h) => h.at)).toEqual([before.startedAt, older.startedAt]);
    expect(later.input.lifts[0].decision).toEqual(atFinish.input.lifts[0].decision);
    expect(later.input.lifts[0].packet).toBeNull();
  });
  // A six-week block whose sixth week is the recovery week. `now` is the week the workout was done in.
  function inBlock(now, { flagged = [6] } = {}) {
    phone();
    const weeks = [1, 2, 3, 4, 5, 6].map((n) => ({ id: `wk${n}`, week_index: n, is_deload: flagged.includes(n) ? 1 : 0, rir_target: 2 }));
    const base = mockDb.getWorkoutById;
    Object.assign(mockDb, {
      getWorkoutById: async (id) => ({ ...(await base(id)), mesocycleId: 'm1', mesocycleWeekId: `wk${now}` }),
      getAllMesocyclesForUser: async () => [{ id: 'm1', startDate: START - (now - 1) * 7 * DAY, plannedWeeks: 6, deloadWeek: null }],
      getMesocycleWeeks: async () => weeks,
      getMesocycleWeekById: async (id) => weeks.find((w) => w.id === id) ?? null,
      getPlannedMuscleVolumeForBlock: async () => [],
      getRoutineById: async () => ({ id: 'r1', programmeId: 'p1' }),
    });
  }
  test('the planned recovery week: its own lighter targets, and no promise from it', async () => {
    inBlock(6);
    const facts = await load();
    expect(facts.input.plan).toMatchObject({ week: 6, weeks: 6, recovery: 'planned', nextIsRecovery: false });
    expect(facts.input.lifts[0].packet.senior.isDeload).toBe(true);
    expect(facts.input.lifts[0].packet.senior.deloadTargets.length).toBeGreaterThan(0);
    expect(textOf(facts)).toContain('full training returns after this lighter spell');
  });
  test('left out by choice ("Short on time"): never missed, and the shorter count is the one met', async () => {
    inBlock(3);
    const rows = await mockDb.getRoutineExercisesWithDetails();
    const extra = { exercise: { ...bench, id: 'curl', name: 'Curl' }, routineExercise: { ...rows[0].routineExercise, id: 's9' } };
    const full = rows.map((r) => ({ ...r, routineExercise: { ...r.routineExercise, recommendedSets: 5 } }));
    mockDb.getRoutineExercisesWithDetails = async () => [...full, extra];
    const events = mockDb.getAllAdaptationEventsForUser;
    const missed = textOf(await load());
    expect(missed).toContain('not done');
    const { shortEvent } = require('../shortOnTime');
    const stored = (exerciseId, planned, kept) => {
      const e = shortEvent({ exerciseId, muscle: 'chest', rowId: exerciseId, planned, kept }, { workoutId: own.id, mesocycleWeekId: 'wk3' });
      return { ...e, createdAt: START + 1000, signalsJson: JSON.stringify(e.signals) };
    };
    mockDb.getAllAdaptationEventsForUser = async () => [stored('curl', 3, 0), stored(bench.id, 5, 3)];
    const facts = await load();
    const text = textOf(facts);
    expect(facts.input.plan).toMatchObject({ shortened: true, skipped: [] });
    expect(facts.input.lifts[0].prescription.sets).toBe(3);
    expect(facts.input.lifts[0].setDelta).toBe(0); // the person's choice, never "the coach took off sets"
    expect(text).toContain('I had less time, so I chose a shorter version. What I left out was my choice, not missed.');
    expect(text).not.toMatch(/not done|Curl/);
    // The coach's words are built from the same input: nothing in them says a set was missed.
    const said = JSON.stringify(require('../askCoach/facts').summaryFacts(facts.input, safe));
    expect(said).toContain('What you left out was your choice, not missed.');
    expect(said).not.toMatch(/not done|Curl/);
    mockDb.getAllAdaptationEventsForUser = events;
  });
  test('a lighter week the coach put in early is not called the planned one', async () => {
    inBlock(3, { flagged: [3, 6] });
    expect((await load()).input.plan.recovery).toBe('adaptive');
  });
  test('the last hard session before the recovery week says what comes next, and only for this plan', async () => {
    const { resolveProgrammePosition } = require('../programmePosition');
    inBlock(5);
    const at = { planId: 'p1', activeWeekIndex: 5, nextSession: null, weekResolved: true };
    resolveProgrammePosition.mockResolvedValueOnce(at);
    const facts = await load();
    expect(facts.input.plan).toMatchObject({ week: 5, recovery: null, nextIsRecovery: true });
    expect(textOf(facts)).toContain('my planned recovery week');
    resolveProgrammePosition.mockResolvedValueOnce({ ...at, nextSession: { routineId: 'r2' }, weekResolved: false });
    expect((await load()).input.plan.nextIsRecovery).toBe(false);
    resolveProgrammePosition.mockResolvedValueOnce({ ...at, planId: 'other' });
    expect((await load()).input.plan.nextIsRecovery).toBe(false);
  });
  // 25 Dec 2026: one of three cases, decided here, from the local calendar day it was finished and the workouts since.
  describe('opened on another day', () => {
    const days = (n) => START + n * DAY + 3 * 3600000;
    const WEEKS = { today: 'Purpose of today:', another: 'Purpose of this workout:' };

    test('the day it was finished, another day, and trained since', async () => {
      phone();
      const today = await load({ now: START + 3600000 });
      expect(today.input.session).toMatchObject({ when: 'today', daysAgo: 0 });
      expect(textOf(today)).toContain(WEEKS.today);
      const earlier = await load({ now: days(12) });
      expect(earlier.input.session).toMatchObject({ when: 'earlier', daysAgo: 12, asOf: days(12) });
      expect(textOf(earlier)).toContain(WEEKS.another);
      expect(textOf(earlier)).toContain('This workout was 12 days ago.');
      phone({ later: true });
      const since = await load({ now: days(12) });
      expect(since.input.session.when).toBe('since');
      expect(textOf(since)).toContain('I have trained since this workout');
      expect(textOf(since)).not.toContain('Next normal session');
    });

    test('midnight decides, not twenty-four hours, and a clock put back is still today', () => {
      const endedAt = new Date(2026, 9, 24, 23, 30).getTime(); // the night the clocks go back
      const at = (...d) => whenDone({ endedAt, trainedLater: false, now: new Date(...d).getTime() });
      expect(at(2026, 9, 24, 23, 59)).toMatchObject({ when: 'today', daysAgo: 0 });
      expect(at(2026, 9, 25, 0, 1)).toMatchObject({ when: 'earlier', daysAgo: 1 });
      expect(at(2026, 9, 26, 23, 0)).toMatchObject({ when: 'earlier', daysAgo: 2 });
      expect(at(2026, 9, 23, 12, 0)).toMatchObject({ when: 'today', daysAgo: 0 });
    });

    // Handed the phone's raw sessions as the logger reads them, on the day it is opened.
    test.each([7, 13, 30])('%i days on: the weight the logger would open the lift with', async (n) => {
      phone();
      const now = days(n);
      const { assembleEvidencePacket, resolveSetPrescription } = require('../livePrescription');
      const facts = await load({ now });
      const own3 = sets(own, 62.5, [9, 8, 8], 0);
      const engine = resolveSetPrescription(assembleEvidencePacket({
        exercise: facts.input.lifts[0].packet.exercise,
        prescription: facts.input.lifts[0].packet.prescription,
        rawHistory: [[own, own3], [before, sets(before, 60, [10, 10, 10])], [older, sets(older, 60, [10, 9, 9])]]
          .map(([w, rows]) => ({ at: w.startedAt, difficulty: w.sessionDifficulty, sets: rows })),
        senior: { isDeload: false, layoffDays: Math.floor((now - own3[2].createdAt) / DAY) },
        now,
      }), 1);
      const line = textOf(facts).match(/^Next normal session: (.*)$/m)[1];
      expect(line).toContain(` ${engine.weight} kg`);
      expect(engine.weight < 62.5).toBe(n === 30);
    });

    test('the block has finished, or this is a recovery week, by now: no next weights', async () => {
      inBlock(3);
      for (const week of [{ awaitingDecision: true, isDeload: true }, { awaitingDecision: false, isDeload: true }]) {
        mockDb.getCurrentMesocycleWeek = async () => week;
        const text = textOf(await load({ now: days(30) }));
        expect(text).not.toContain('Next normal session');
        expect(text).toContain('It has been 30 days since this workout. The coach will set the next weights when I next train.');
      }
      mockDb.getCurrentMesocycleWeek = async () => ({ awaitingDecision: false, isDeload: false });
      expect(textOf(await load({ now: days(9) }))).toContain('Next normal session');
      delete mockDb.getCurrentMesocycleWeek;
    });

    test('a rep range changed in the plan since: no next weight for that lift', async () => {
      phone();
      mockDb.getRoutineExercisesWithDetails = async () => [{ exercise: bench, routineExercise: { id: 's1', recommendedSets: 3, recommendedRepsMin: 5, recommendedRepsMax: 6, createdAt: START - 90 * DAY, updatedAt: START + DAY } }];
      const text = textOf(await load({ now: days(9) }));
      expect(text).not.toContain('Next normal session');
      expect(text).toContain('The coach will set the next weights when I next train.');
    });

    test('an old recovery week with training since promises nothing', async () => {
      inBlock(6);
      const all = await mockDb.getAllWorkouts();
      mockDb.getAllWorkouts = async () => [since, ...all];
      const text = textOf(await load({ now: days(30) }));
      expect(text).not.toContain('full training returns');
      expect(text).toContain('I have trained since this workout, so what came next has already happened.');
    });
  });

  test('a workout from no plan says so', async () => {
    phone({ routineId: null });
    const facts = await load();
    expect(facts.input.plan).toBeNull();
    expect(textOf(facts)).toContain('This was not a planned workout: I chose the exercises and sets myself.');
  });
  test('a workout that is not on this phone fails, so the sheet can say so', async () => {
    phone();
    await expect(load({ workoutId: 'nope' })).rejects.toThrow();
  });
});
