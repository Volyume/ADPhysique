/**
 * F-141 (LOC-1206, owner decision 11 Dec 2026): "switch to 5 days and cut" is one flow.
 *
 * What this suite pins: the phase save is ONE producer (src/lib/goalPhaseSave.js) that both
 * Update goal and phase (Coach tab) and Adjust training plan (Train tab) call; that it writes the
 * phase fields, the phase clock and the deficit start date; that the calorie floor in the engine is
 * what bounds the saved targets (the producer adds no path round it); and that it never invents
 * body data (an incomplete profile saves the phase but leaves the stored targets as they were).
 */
const mockSaveTargets = jest.fn(async () => {});
let mockStoreProfile;
let mockTargetsRow = null;
jest.mock('../database', () => ({
  saveNutritionTargets: (...a) => mockSaveTargets(...a),
  getNutritionTargets: async () => mockTargetsRow,
  getMorningWeightsLast14Days: async () => [],
  getLatestBodyComposition: async () => null,
  getUserBodyProfile: async () => null,
}));
jest.mock('../effectiveMaintenanceService', () => ({
  resolveEffectiveMaintenanceForUser: async () => ({ resolved: { appliedResidualKcal: 0 } }),
}));
jest.mock('../../store/useAppStore', () => ({
  __esModule: true,
  default: { getState: () => ({ user: { id: 'u1' }, userProfile: mockStoreProfile }) },
}));
const mockEnforce = jest.fn(async () => 'no_choice');
jest.mock('../energyChoiceEnforce', () => ({ enforceEnergyChoice: (...a) => mockEnforce(...a) }));
jest.mock('@react-native-async-storage/async-storage', () => {
  const m = new Map();
  return { __esModule: true, default: {
    getItem: async (k) => (m.has(k) ? m.get(k) : null),
    setItem: async (k, v) => { m.set(k, v); },
  } };
});

const fs = require('fs');
const path = require('path');
const { saveGoalPhase, currentProteinApproach } = require('../goalPhaseSave');

const COMPLETE = {
  sex: 'female', age: 30, heightCm: 165, weightKg: 58, daysPerWeek: 5, experience: 'intermediate',
  trainingGoal: 'general', trainingPhase: 'lean_gain', proteinApproach: 'optimised',
};
const user = { id: 'u1' };

beforeEach(() => {
  mockSaveTargets.mockClear();
  mockTargetsRow = null;
  mockStoreProfile = { ...COMPLETE };
});

async function run(over = {}, profile = COMPLETE) {
  const saved = [];
  const notices = [];
  const out = await saveGoalPhase({
    user, userProfile: profile, selectedPhase: 'cut', proteinApproach: 'optimised',
    saveLocalProfile: async (id, p) => { saved.push([id, p]); },
    notify: (m, o) => notices.push([m, o]),
    ...over,
  });
  return { out, saved, notices };
}

test('a change to cut writes the phase, the phase clock and the deficit start date, then the targets', async () => {
  const { out, saved } = await run();
  expect(saved).toHaveLength(1);
  const p = saved[0][1];
  expect(p.trainingPhase).toBe('cut');
  expect(typeof p.phaseStartedAt).toBe('number');
  expect(typeof p.goalStartDate).toBe('string');
  expect(p.daysPerWeek).toBe(5);
  expect(mockSaveTargets).toHaveBeenCalledTimes(1);
  expect(out.nextTargets.targetKcal).toBeGreaterThan(0);
});

test('the saved calories never sit below the 1,200 kcal floor for a woman, the engine bound the producer relies on', async () => {
  const { out } = await run({}, { ...COMPLETE, weightKg: 45, heightCm: 150, age: 50, daysPerWeek: 2 });
  mockStoreProfile = { ...COMPLETE, weightKg: 45, heightCm: 150, age: 50, daysPerWeek: 2 };
  const again = await run({}, mockStoreProfile);
  expect(out.nextTargets.targetKcal).toBeGreaterThanOrEqual(1200);
  expect(again.out.nextTargets.targetKcal).toBeGreaterThanOrEqual(1200);
});

test('a phase that is not a deficit clears the deficit start date and the phase clock only moves when the phase moves', async () => {
  mockStoreProfile = { ...COMPLETE, trainingPhase: 'cut', goalStartDate: '2026-01-01T00:00:00.000Z', phaseStartedAt: 5 };
  const { saved } = await run({ selectedPhase: 'cut' }, mockStoreProfile);
  expect(saved[0][1].goalStartDate).toBe('2026-01-01T00:00:00.000Z');
  expect(saved[0][1].phaseStartedAt).toBe(5);
  const { saved: leaving } = await run({ selectedPhase: 'lean_gain' }, mockStoreProfile);
  expect(leaving[0][1].goalStartDate).toBeNull();
  expect(leaving[0][1].phaseStartedAt).not.toBe(5);
});

test('an incomplete profile saves the phase and invents no body: stored targets stay, the person is told', async () => {
  mockStoreProfile = { ...COMPLETE, sex: undefined };
  const { out, saved, notices } = await run({}, mockStoreProfile);
  expect(saved[0][1].trainingPhase).toBe('cut');
  expect(mockSaveTargets).not.toHaveBeenCalled();
  expect(out.nextTargets).toBeNull();
  expect(notices.some(([m]) => /calorie targets were not updated/.test(m))).toBe(true);
});

test('currentProteinApproach reads the saved targets row first, then the profile, then the category default', async () => {
  mockTargetsRow = { proteinApproach: 'advanced' };
  expect(await currentProteinApproach('u1', { proteinApproach: 'standard' })).toBe('advanced');
  mockTargetsRow = null;
  expect(await currentProteinApproach('u1', { proteinApproach: 'standard' })).toBe('standard');
  expect(await currentProteinApproach('u1', { trainingGoal: 'general' })).toBe('optimised');
});

describe('one producer: both setup screens use it and neither keeps a private copy', () => {
  const read = (...p) => fs.readFileSync(path.join(__dirname, '..', '..', ...p), 'utf8');
  test('Update goal and phase saves through the review, Adjust training plan with its rebuild, both by saveGoalPhase', () => {
    // RE-PINNED 2026-12-24 (trust fault): the form only previews; the review's Save calls the producer.
    expect(read('screens', 'ProGoalSetupScreen.js')).toMatch(/await previewGoalPhase\(\{/);
    expect(read('screens', 'ProGoalSetupScreen.js')).not.toMatch(/saveGoalPhase|saveLocalProfile|setPeakWeekShowDate/);
    expect(read('lib', 'goalReview.js')).toMatch(/await saveGoalPhase\(\{/);
    expect(read('screens', 'PlanUpdateScreen.js')).toMatch(/await saveGoalPhase\(\{/);
  });
  test('neither screen calculates or saves nutrition targets itself', () => {
    for (const f of ['ProGoalSetupScreen.js', 'PlanUpdateScreen.js']) {
      expect(read('screens', f)).not.toMatch(/calculateNutritionTargets|saveNutritionTargets|buildNutritionEngineInputs/);
    }
  });
  test('Adjust training plan saves the phase only after the plan is in place (rebuild first)', () => {
    const src = read('screens', 'PlanUpdateScreen.js');
    const confirm = src.slice(src.indexOf('async function handleConfirmRebuild'));
    expect(confirm.indexOf('await generateAndSavePlan(')).toBeGreaterThan(-1);
    expect(confirm.indexOf('await generateAndSavePlan(')).toBeLessThan(confirm.indexOf('await savePhaseIfChanged('));
    const kit = src.slice(src.indexOf('async function handleInstallKitPlan'));
    expect(kit.indexOf('await installLibraryPlanForKit(')).toBeLessThan(kit.indexOf('await savePhaseIfChanged('));
  });
});

describe('F-141: coaching not set up (quick start) refuses the phase save', () => {
  test('a deferred profile writes no targets and no profile', async () => {
    const deferred = { ...COMPLETE, coachingDeferred: true };
    mockStoreProfile = deferred;
    const saved = [];
    await expect(saveGoalPhase({
      user, userProfile: deferred, selectedPhase: 'cut', proteinApproach: 'optimised',
      saveLocalProfile: async (id, p) => { saved.push([id, p]); },
      notify: () => {},
    })).rejects.toMatchObject({ code: 'coaching_deferred' });
    expect(mockSaveTargets).not.toHaveBeenCalled();
    expect(saved).toHaveLength(0);
  });

  test('refused when only the store copy is deferred (a stale render copy)', async () => {
    mockStoreProfile = { ...COMPLETE, coachingDeferred: true };
    await expect(saveGoalPhase({
      user, userProfile: COMPLETE, selectedPhase: 'cut', proteinApproach: 'optimised',
      saveLocalProfile: async () => {}, notify: () => {},
    })).rejects.toMatchObject({ code: 'coaching_deferred' });
    expect(mockSaveTargets).not.toHaveBeenCalled();
  });
});

describe('the review: nothing is written until it is confirmed', () => {
  const { previewGoalPhase, goalPhaseSnapshot, restoreGoalPhase } = require('../goalPhaseSave');
  const args = { user, userProfile: COMPLETE, selectedPhase: 'cut', proteinApproach: 'optimised' };

  test('the preview writes no targets, and its figures are the ones the save then writes', async () => {
    const preview = await previewGoalPhase(args);
    expect(mockSaveTargets).not.toHaveBeenCalled();
    const { out } = await run();
    expect(preview.nextTargets).toEqual(out.nextTargets);
    expect(preview.nextTargets.targetRateKgPerWeek).toBeLessThan(0);
    expect(preview.heldReason).toBeNull();
  });

  test('the preview says why calories are held, and refuses a deferred profile as the save does', async () => {
    mockStoreProfile = { ...COMPLETE, sex: undefined };
    expect(await previewGoalPhase({ ...args, userProfile: mockStoreProfile })).toMatchObject({ nextTargets: null, heldReason: 'biology' });
    mockStoreProfile = { ...COMPLETE, coachingDeferred: true };
    await expect(previewGoalPhase(args)).rejects.toMatchObject({ code: 'coaching_deferred' });
    expect(mockSaveTargets).not.toHaveBeenCalled();
  });

  test('"was" is the target the person has now (the saved row), not an older cached copy', async () => {
    await run(); // leaves a cached copy
    mockTargetsRow = { targetKcal: 2427, proteinApproach: 'optimised' };
    expect((await previewGoalPhase(args)).previousTargets.targetKcal).toBe(2427);
  });

  test('undo puts back the exact targets and phase clock, keeps later profile edits, runs the safety rule, and ignores another account', async () => {
    mockTargetsRow = { targetKcal: 2345, proteinApproach: 'advanced' };
    mockStoreProfile = { ...COMPLETE, phaseStartedAt: 5, goalStartDate: null };
    const before = await goalPhaseSnapshot('u1');
    mockStoreProfile = { ...mockStoreProfile, trainingPhase: 'cut', phaseStartedAt: 99, goalStartDate: 'x', weightKg: 57 };
    const saved = [];
    expect(await restoreGoalPhase(before, async (id, p) => { saved.push(p); })).toBe(true);
    expect(mockSaveTargets).toHaveBeenCalledWith('u1', mockTargetsRow);
    expect(saved[0]).toMatchObject({ trainingPhase: 'lean_gain', phaseStartedAt: 5, goalStartDate: null, weightKg: 57 });
    expect(mockEnforce).toHaveBeenCalledWith('u1');
    mockSaveTargets.mockClear();
    expect(await restoreGoalPhase({ ...before, userId: 'other' }, async () => {})).toBe(false);
    expect(mockSaveTargets).not.toHaveBeenCalled();
  });
});

describe('goalChangeSummaryParams', () => {
  test('one builder: previous and next phase, targets, and the plan stays as it is', () => {
    const { goalChangeSummaryParams } = require('../goalPhaseSave');
    const p = goalChangeSummaryParams({
      previousProfile: { goal: 'g', phase: 'lean_gain', approach: 'optimised' },
      previousTargets: { targetKcal: 2800, proteinG: 170 },
      nextTargets: { targetKcal: 2200, proteinG: 180 },
      selectedPhase: 'cut', proteinApproach: 'optimised',
    });
    expect(p.previous.kcal).toBe(2800);
    expect(p.next).toMatchObject({ phase: 'cut', kcal: 2200, protein: 180 });
    expect(p.planRerolled).toBe(false);
    expect(p.planKeptReason).toBe('training_on_train');
  });
});

// Option A (founder approval, 27 Dec 2026): the same phase saved again never lowers a target under the lean-mass line.
describe('the same phase saved again', () => {
  const { previewGoalPhase } = require('../goalPhaseSave');
  const { computeFFMFloor } = require('../nutritionEngine');
  const BODY = { ...COMPLETE, age: 40, weightKg: 90, daysPerWeek: 2, trainingPhase: 'cut' };
  const line = computeFFMFloor(90, { sex: 'female' }).floorKcal;
  const preview = async (selectedPhase = 'cut') => (await previewGoalPhase({ user, userProfile: mockStoreProfile, selectedPhase, proteinApproach: 'optimised' })).nextTargets.targetKcal;
  test('is held at the target now, or at the line; a new phase and a raise are not touched', async () => {
    mockStoreProfile = BODY;
    const fresh = await preview();
    expect(fresh).toBeLessThan(line);
    mockTargetsRow = { targetKcal: fresh + 60, goal: 'mild_cut' };
    expect(await preview()).toBe(fresh + 60);
    expect((await run({}, BODY)).out.nextTargets.targetKcal).toBe(fresh + 60);
    mockTargetsRow = { targetKcal: line + 300, goal: 'mild_cut' };
    expect(await preview()).toBe(line);
    mockTargetsRow = { targetKcal: fresh - 60, goal: 'mild_cut' };
    expect(await preview()).toBe(fresh);
    mockTargetsRow = { targetKcal: fresh + 60, goal: 'lean_gain' };
    mockStoreProfile = { ...BODY, trainingPhase: 'lean_gain' };
    expect(await preview('cut')).toBe(fresh);
  });
});
