/**
 * weightJumpFacts: the weight jump line is ABSENT in every state that withholds it, and whenever a read it depends on
 * for safety fails or comes back without its value (D317). The safety composition, the hold rule and the input mapping
 * are the real ones; only the raw reads are mocked, in the shapes they really fail in: the database throws, and the
 * best-effort reader (maintenanceInputs.js) turns that throw into null.
 */
const mockDb = {
  getOpenEdPatternFlag: jest.fn(), getAllWorkouts: jest.fn(), getExerciseLookup: jest.fn(), getWorkoutSetsForWorkoutIds: jest.fn(),
  getNutritionTargets: jest.fn(), getUserBodyProfile: jest.fn(), getLatestCoachOutput: jest.fn(), getMorningWeights: jest.fn(),
  getLatestBodyComposition: jest.fn(),
};
let mockStore;
jest.mock('../database', () => new Proxy({ __esModule: true }, { get: (o, k) => (k in o ? o[k] : (...a) => mockDb[k](...a)) }));
jest.mock('../errorLog', () => ({ logError: jest.fn(), logWarn: jest.fn(), logInfo: jest.fn() }));
jest.mock('../../store/useAppStore', () => ({ __esModule: true, default: { getState: () => { if (!mockStore) throw new Error('no store'); return mockStore; } } }));

import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  readWeightJumpLine, readWeightJumpLines, firstJumpSaid, forgetJumpsSaid,
} from '../weightJumpFacts';
import { readDeficitHold } from '../deficitHold';
import { WELLBEING_KEY } from '../wellbeing';
import { markEdFlagOpened, markEdFlagClosed } from '../safetyRaised';
import { localDayKey } from '../dayKey';
import { nutritionPhaseLabel } from '../nutritionEngine';

const realGet = AsyncStorage.getItem.getMockImplementation();
const at = (ago, h = 7) => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate() - ago, h, 5).getTime(); };
const rowsAt = (from, to) => [...Array.from({ length: 10 }, (_, i) => ({ weightKg: from, loggedAt: at(10 - i) })), { weightKg: to, loggedAt: at(0) }];
const weighIns = rowsAt(80, 80.9);
const CALM_REVIEW = { weekStart: 1, goalPhase: 'mild_cut', heldDecisions: [], rapidWeightLossFlag: false };
const read = (over = {}) => readWeightJumpLine({ userId: 'u1', weighIns, dayKey: localDayKey(at(0)), bwu: 'kg', userProfile: { scoffScore: 0 }, ...over });

beforeEach(async () => {
  await AsyncStorage.clear();
  mockStore = { user: { id: 'u1' }, userProfile: { scoffScore: 0, trainingPhase: 'cut', goalPhase: 'mild_cut', goal: 'mild_cut', dateOfBirth: '1990-05-01', ageYears: 36, heightCm: 178 } };
  Object.values(mockDb).forEach((f) => f.mockReset().mockResolvedValue(null));
  mockDb.getAllWorkouts.mockResolvedValue([]);
  mockDb.getUserBodyProfile.mockResolvedValue({ dateOfBirth: '1990-05-01', heightCm: 178, scoffScore: 0 });
  // As saveNutritionTargets stores them: the goal by its key, the phase by its name.
  mockDb.getNutritionTargets.mockResolvedValue({ goal: 'mild_cut', phase: 'Lose weight (steady)' });
  mockDb.getLatestCoachOutput.mockResolvedValue(CALM_REVIEW);
  mockDb.getMorningWeights.mockResolvedValue(weighIns);
});
afterEach(() => { markEdFlagClosed('u1'); AsyncStorage.getItem.mockImplementation(realGet); });

test('with nothing withheld the line is there', async () => {
  expect((await read()).line).toMatch(/^Up 0\.9.kg on yesterday\./);
});

const profile = (over) => mockDb.getUserBodyProfile.mockResolvedValue({ dateOfBirth: '1990-05-01', heightCm: 178, scoffScore: 0, ...over });
const review = (over) => mockDb.getLatestCoachOutput.mockResolvedValue({ ...CALM_REVIEW, ...over });
const seventeen = () => { const d = new Date(); return `${d.getFullYear() - 17}-01-01`; };

test.each(['maintain', 'recomp', 'mild_cut', 'aggressive_cut'])('the saved targets for %s, as the engine names their phase, leave it free to speak', async (goal) => {
  expect(nutritionPhaseLabel(goal)).toBeTruthy();
  mockDb.getNutritionTargets.mockResolvedValue({ goal, phase: nutritionPhaseLabel(goal) });
  expect(await read()).not.toBeNull();
});

describe('absent in every state that withholds it', () => {
  const states = {
    'calmer coaching': () => AsyncStorage.setItem(WELLBEING_KEY, 'calm'),
    'an open flag': () => { mockDb.getOpenEdPatternFlag.mockResolvedValue({ id: 'f' }); },
    'a flag raised on this phone since': () => { markEdFlagOpened('u1'); },
    'a flag that opens while the log is read': () => { mockDb.getAllWorkouts.mockImplementation(async () => { markEdFlagOpened('u1'); return []; }); },
    'a Wellbeing check score raised since the render': () => { mockStore.userProfile.scoffScore = 2; },
    'a positive score on the saved profile only': () => profile({ scoffScore: 3 }),
    'under 18': () => profile({ dateOfBirth: seventeen() }),
    'a low BMI at the latest weigh-in': () => { mockDb.getMorningWeights.mockResolvedValue(rowsAt(55, 55)); },
    'a nutrition goal to gain weight': () => { mockDb.getNutritionTargets.mockResolvedValue({ goal: 'lean_gain' }); },
    'targets whose phase alone names a lean gain': () => { mockDb.getNutritionTargets.mockResolvedValue({ goal: 'mild_cut', phase: nutritionPhaseLabel('lean_gain') }); },
    'targets whose phase alone names a bulk': () => { mockDb.getNutritionTargets.mockResolvedValue({ goal: 'mild_cut', phase: nutritionPhaseLabel('build') }); },
    'targets with a phase nobody knows': () => { mockDb.getNutritionTargets.mockResolvedValue({ goal: 'mild_cut', phase: 'Something else' }); },
    'a training phase to gain weight': () => { mockStore.userProfile.trainingPhase = 'strength_size'; },
    'a coach phase to gain weight': () => { mockStore.userProfile.goalPhase = 'bulk'; },
    'a review with the eating-pattern lockout': () => review({ heldDecisions: [{ type: 'ed_pattern_lockout' }] }),
    'a review that raised a flag': () => review({ edPatternFired: true }),
    'a review with rapid loss': () => review({ rapidWeightLossFlag: true }),
    'a review with the rapid-loss correction': () => review({ heldDecisions: [{ type: 'rapid_loss_corrected' }] }),
    'a review at the energy floor': () => review({ ffmFloorHeld: true }),
    'a review holding on the energy floor': () => review({ heldDecisions: [{ type: 'ffm_floor' }] }),
  };
  test.each(Object.keys(states))('%s', async (name) => {
    expect(await read()).not.toBeNull(); // the same weigh-in has a line until the state comes on
    await states[name]();
    expect(await read()).toBeNull();
  });
  test('a rise that itself takes the BMI over the line: 165 cm, 50.0 then 50.9 kg', async () => {
    profile({ heightCm: 165 });
    const at165 = (from, to) => { const rows = rowsAt(from, to); mockDb.getMorningWeights.mockResolvedValue(rows); return read({ weighIns: rows }); };
    expect(await at165(60, 60.9)).not.toBeNull();
    expect(await at165(50, 50.9)).toBeNull();
  });
  test('a positive score the caller still holds, and no signed-in person', async () => {
    expect(await read({ userProfile: { scoffScore: 2 } })).toBeNull();
    expect(await read({ userId: null })).toBeNull();
  });
  test('an unanswered Wellbeing check does not withhold, as before', async () => {
    profile({ scoffScore: null });
    delete mockStore.userProfile.scoffScore;
    expect(await read({ userProfile: null })).not.toBeNull();
  });
  test('the log is not read under a withhold, nor for a weigh-in that is no jump', async () => {
    await AsyncStorage.setItem(WELLBEING_KEY, 'calm');
    await read();
    await AsyncStorage.clear();
    await read({ weighIns: weighIns.slice(0, -1) });
    expect(mockDb.getAllWorkouts).not.toHaveBeenCalled();
  });
});

describe('a safety read that fails, or has no value, is no line', () => {
  const failing = {
    'the profile': 'getUserBodyProfile', 'the targets': 'getNutritionTargets', 'the review': 'getLatestCoachOutput', 'the weights': 'getMorningWeights', 'the flag': 'getOpenEdPatternFlag',
  };
  test.each(Object.keys(failing))('%s throws', async (name) => {
    expect(await read()).not.toBeNull();
    mockDb[failing[name]].mockRejectedValue(new Error('sqlite closed'));
    expect(await read()).toBeNull();
  });
  test('and the second time it is read counts as much as the first', async () => {
    mockDb.getUserBodyProfile.mockResolvedValueOnce({ dateOfBirth: '1990-05-01', heightCm: 178 }).mockRejectedValueOnce(new Error('x'));
    expect(await read()).toBeNull();
    expect(mockDb.getUserBodyProfile).toHaveBeenCalledTimes(2);
  });
  test('the best-effort hold reader says "no reason" for that same failure, which is why it is not the one asked', async () => {
    mockDb.getUserBodyProfile.mockRejectedValue(new Error('sqlite closed'));
    mockStore.userProfile = { ...mockStore.userProfile };
    expect((await readDeficitHold('u1')).reason).toBeNull();
    expect(await read()).toBeNull();
  });
  test('calmer coaching and the store cannot be read', async () => {
    AsyncStorage.getItem.mockImplementation((k) => (k === WELLBEING_KEY ? Promise.reject(new Error('x')) : Promise.resolve(null)));
    expect(await read()).toBeNull();
    AsyncStorage.getItem.mockImplementation(realGet);
    expect(await read()).not.toBeNull();
    mockStore = null;
    expect(await read()).toBeNull();
  });
  const missing = {
    'no age': () => profile({ dateOfBirth: null }),
    'no height': () => profile({ heightCm: null }),
    'no profile at all': () => { mockDb.getUserBodyProfile.mockResolvedValue(null); },
    'no profile in the store': () => { mockStore.userProfile = null; },
    'somebody else in the store': () => { mockStore.user.id = 'u2'; },
    'no weights': () => { mockDb.getMorningWeights.mockResolvedValue([]); },
    'no goal': () => { mockDb.getNutritionTargets.mockResolvedValue(null); mockStore.userProfile = { scoffScore: 0 }; },
    'no saved review': () => { mockDb.getLatestCoachOutput.mockResolvedValue(null); },
    'a review whose text could not be read': () => { mockDb.getLatestCoachOutput.mockResolvedValue({ id: 'co', outputJson: '{"rapid' }); },
    'a score that is not a number': () => profile({ scoffScore: 'x' }),
  };
  test.each(Object.keys(missing))('%s', async (name) => {
    expect(await read()).not.toBeNull();
    missing[name]();
    expect(await read()).toBeNull();
  });
});

describe('the training log', () => {
  test('a hard leg session the day before, from a finished workout only', async () => {
    mockDb.getWorkoutSetsForWorkoutIds.mockResolvedValue(Array.from({ length: 9 }, () => ({ workoutId: 'w', exerciseId: 'squat' })));
    mockDb.getExerciseLookup.mockResolvedValue({ squat: { primaryMuscle: 'quads' } });
    mockDb.getAllWorkouts.mockResolvedValue([{ id: 'w', isCompleted: true, startedAt: at(1, 18) }]);
    expect((await read()).reason).toBe('legs');
    mockDb.getAllWorkouts.mockResolvedValue([{ id: 'w', isCompleted: false, startedAt: at(1, 18) }]);
    expect((await read()).reason).toBeNull();
  });
  test('a failed log read costs its own reason and not the line', async () => {
    mockDb.getAllWorkouts.mockRejectedValue(new Error('x'));
    expect((await read()).reason).toBeNull();
  });
});

test('several days at once: only the ones with a line come back', async () => {
  const rows = weighIns.map((r, i) => (i === 7 ? { ...r, weightKg: 81 } : r));
  const lines = await readWeightJumpLines({ userId: 'u1', weighIns: rows, dayKeys: [3, 2, 1, 0].map((d) => localDayKey(at(d))), bwu: 'kg' });
  expect([...lines.keys()]).toEqual([localDayKey(at(3)), localDayKey(at(0))]);
  expect(lines.get(localDayKey(at(3))).line).toMatch(/^Up 1.kg on the day before\./);
});

test('a person\'s day is told once while the app is open', () => {
  forgetJumpsSaid();
  expect([firstJumpSaid('u1', 'd1'), firstJumpSaid('u1', 'd1'), firstJumpSaid('u1', 'd2'), firstJumpSaid('u2', 'd1')]).toEqual([true, false, true, true]);
});
