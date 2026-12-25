/**
 * "Short on time" at the start of a workout: when it is offered, and what the coach does with a shortened workout.
 *   - sized from the sets the week serves; nothing outside a training block, while a temporary limitation is changing
 *     the workout, for a starter workout, or when a read fails;
 *   - the version chosen is marked on this workout's entries, and the prepared ones are not changed;
 *   - in a shortened workout the coach adds no set and logs none; an ordinary workout is adjusted as before;
 *   - the same while a new phone is still bringing the training history back, or an exercise's own
 *     history is not whole (sync/historyHold.js).
 */
const mockDb = {};
jest.mock('../database', () => new Proxy({}, { get: (_t, k) => (k === '__esModule' ? true : (...a) => (mockDb[k] ? mockDb[k](...a) : Promise.resolve(null))) }));
const mockCapability = jest.fn(async () => ({ restrictions: [] }));
jest.mock('../capability/resolve', () => ({ ...jest.requireActual('../capability/resolve'), loadCapabilityResolveState: (...a) => mockCapability(...a) }));
jest.mock('../errorLog', () => ({ logError: jest.fn(), logWarn: jest.fn(), logInfo: jest.fn() }));
jest.mock('../algorithms', () => ({
  ...jest.requireActual('../algorithms'),
  computeSessionAdjustments: jest.fn(() => [
    { exerciseId: 'bench', muscle: 'chest', setDelta: 1, adjustedSets: 5, reasonCode: 'session_add_set' },
    { exerciseId: 'row', muscle: 'back', setDelta: -1, adjustedSets: 3, reasonCode: 'session_drop_set' },
  ]),
}));

jest.mock('../sync/historyHold', () => ({ isHistoryMissing: jest.fn(async () => false), historyIsWhole: jest.fn(async () => () => true) }));

const { commitSessionStart, loadShortOptions, NO_READINESS } = require('../sessionStart');
const { computeAndLogSessionAdjustments } = require('../sessionAdjustments');
const { applyShortOption, isShortened } = require('../shortOnTime');

const entry = (id, muscle, kind, sets) => ({
  exercise: { id, name: id, primaryMuscle: muscle, compoundIsolation: kind },
  routineExercise: { id: `r-${id}`, exerciseId: id, recommendedSets: sets, restSeconds: 120 },
  sets: [],
});
const EXERCISES = [entry('bench', 'chest', 'compound', 4), entry('row', 'back', 'compound', 4), entry('curl', 'biceps', 'isolation', 3), entry('raise', 'side_delts', 'isolation', 3)];
const pending = { routineId: 'r1', initialExercises: EXERCISES, mesocycleWeekId: 'wk1' };

beforeEach(() => { Object.keys(mockDb).forEach((k) => delete mockDb[k]); mockCapability.mockResolvedValue({ restrictions: [] }); });

test('offered for a planned workout in a block, and only then', async () => {
  const offered = await loadShortOptions({ userId: 'u1', pending });
  expect(offered.options).toHaveLength(2);
  expect((await loadShortOptions({ userId: 'u1', pending: { ...pending, starter: true } })).options).toEqual([]);
  expect((await loadShortOptions({ userId: 'u1', pending: { ...pending, routineId: null } })).options).toEqual([]);
  expect((await loadShortOptions({ userId: 'u1', pending: { ...pending, mesocycleWeekId: null } })).options).toEqual([]);
  mockCapability.mockResolvedValueOnce({ restrictions: [{ role: 'episode', effectiveChoice: 'applied' }] });
  expect((await loadShortOptions({ userId: 'u1', pending })).options).toEqual([]);
  // On hold: it changes nothing, so it hides nothing.
  mockCapability.mockResolvedValueOnce({ restrictions: [{ role: 'episode', effectiveChoice: 'applied', adaptationMode: 'hold' }] });
  expect((await loadShortOptions({ userId: 'u1', pending })).options.length).toBeGreaterThan(0);
  mockCapability.mockResolvedValueOnce({ unavailable: true, restrictions: [] });
  expect((await loadShortOptions({ userId: 'u1', pending })).options).toEqual([]);
  mockCapability.mockRejectedValueOnce(new Error('locked'));
  expect((await loadShortOptions({ userId: 'u1', pending })).options).toEqual([]);
});

test('the version chosen starts the workout; the prepared entries are untouched', async () => {
  mockDb.createWorkout = async () => ({ id: 'w1', mesocycleWeekId: 'wk1', routineId: 'r1' });
  const { options } = await loadShortOptions({ userId: 'u1', pending });
  const startWorkout = jest.fn();
  const go = (short) => commitSessionStart({ userId: 'u1', pending, intent: null, readiness: NO_READINESS, startWorkout, setSessionAdjustments: jest.fn(), navigation: { navigate: jest.fn() }, short });
  await go(options[1]);
  await go(null);
  expect(isShortened(startWorkout.mock.calls[0][1])).toBe(true);
  expect(startWorkout.mock.calls[1][1]).toBe(EXERCISES);
  expect(isShortened(EXERCISES)).toBe(false);
});

test('a shortened workout is given no extra set and logs none; an ordinary one is adjusted as before', async () => {
  const run = async (exercises) => {
    const logged = [];
    Object.assign(mockDb, {
      createAdaptationEvent: async (e) => { logged.push(e.reasonCode); },
      getSessionAdjustmentSignals: async () => ({ perMuscle: {}, checkin: null }),
      getAdaptiveLandmarkHistory: async () => [], getWeeklyVolumeByMuscle: async () => [], getRecentAdaptationEvents: async () => [],
    });
    const out = await computeAndLogSessionAdjustments({ userId: 'u1', workout: { id: 'w1', routineId: 'r1', mesocycleWeekId: 'wk1' }, exercises });
    return { codes: out.map((d) => d.reasonCode), logged };
  };
  expect(await run(EXERCISES)).toEqual({ codes: ['session_add_set', 'session_drop_set'], logged: ['session_add_set', 'session_drop_set'] });
  const short = applyShortOption(EXERCISES, { keep: [{ rowId: 'r-curl', sets: 0, of: 3 }] });
  expect(await run(short)).toEqual({ codes: ['session_drop_set'], logged: ['session_drop_set'] });
  const hold = require('../sync/historyHold');
  hold.isHistoryMissing.mockResolvedValueOnce(true);
  expect(await run(EXERCISES)).toEqual({ codes: ['session_drop_set'], logged: ['session_drop_set'] });
  hold.historyIsWhole.mockResolvedValueOnce(() => false);
  expect(await run(EXERCISES)).toEqual({ codes: ['session_drop_set'], logged: ['session_drop_set'] });
});
