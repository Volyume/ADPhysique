/**
 * structurePlanChange.js: the one gate the finish update, its pre-check and
 * the plan screen share, and the restore of a plan's facts.
 */
jest.mock('../errorLog', () => ({ logError: jest.fn(), logWarn: jest.fn(), logInfo: jest.fn() }));
const mockDb = { facts: null, saved: null };
jest.mock('../database', () => ({
  getProgrammePlanFacts: jest.fn(async () => mockDb.facts),
  setProgrammePlanFacts: jest.fn(async (_id, f) => { mockDb.saved = f; }),
  getProgrammeById: jest.fn(async () => ({ userId: 'u1', isActive: false })),
  getCurrentMesocycleWeek: jest.fn(async () => null),
  getMesocycleWeeks: jest.fn(async () => []),
  getPlannedMuscleVolumeForBlock: jest.fn(async () => []),
  upsertPlannedMuscleVolume: jest.fn(),
}));
const mockVerdict = { v: 'ok', faults: [] };
jest.mock('../structure/stored', () => ({
  isStructureFacts: (f) => !!f?.structure,
  planFromFacts: (f) => JSON.parse(JSON.stringify(f.structure.plan)),
  applyChange: jest.fn((plan) => ({ plan, verdict: mockVerdict.v, faults: mockVerdict.faults })),
  refreshStructureFacts: (facts, plan) => ({ ...facts, structure: { ...facts.structure, plan } }),
  findExercise: (plan, ref) => {
    for (let si = 0; si < plan.sessions.length; si += 1) {
      const ei = plan.sessions[si].exercises.findIndex((e) => e.routineExerciseId === ref.routineExerciseId);
      if (ei >= 0) return { si, ei };
    }
    return null;
  },
  faultsOf: jest.fn(), swapAllowed: jest.fn(), freshLadder: jest.fn(),
}));
const mockAsk = jest.fn();
jest.mock('../../components/AppAlert', () => ({ appAlert: (...a) => mockAsk(...a) }));

const {
  judgeStructureChange, confirmStructureChange, restorePlanFacts,
} = require('../structurePlanChange');

const planOf = (id) => ({ sessions: [{ exercises: [{ routineExerciseId: id, weeks: [{ sets: 3 }] }] }] });
const structureFacts = (id, extra = {}) => ({ version: 2, structure: { plan: planOf(id) }, ...extra });

beforeEach(() => { jest.clearAllMocks(); mockDb.facts = null; mockDb.saved = null; mockVerdict.v = 'ok'; mockVerdict.faults = []; });

describe('the gate', () => {
  test('no structure plan: nothing to judge, the change proceeds as today', async () => {
    mockDb.facts = { version: 2 };
    expect(await judgeStructureChange('p1', { kind: 'removeExercise', ref: { routineExerciseId: 'r1' } })).toBeNull();
    expect(await confirmStructureChange('p1', { kind: 'removeExercise', ref: { routineExerciseId: 'r1' } }, { consented: true }))
      .toEqual({ proceed: true, structure: null });
  });
  test('a blocked verdict is never bypassed by consent', async () => {
    mockDb.facts = structureFacts('r1');
    mockVerdict.v = 'blocked';
    mockVerdict.faults = [{ code: 'change', detail: 'no such exercise' }];
    const r = await confirmStructureChange('p1', { kind: 'removeExercise', ref: { routineExerciseId: 'r1' } }, { consented: true });
    expect(r.proceed).toBe(false);
    expect(mockAsk).not.toHaveBeenCalled();
  });
  test('a confirm verdict proceeds on consent and judge reports it with a reason', async () => {
    mockDb.facts = structureFacts('r1');
    mockVerdict.v = 'confirm';
    mockVerdict.faults = [{ code: 'C3', detail: 'x' }];
    const change = { kind: 'removeExercise', ref: { routineExerciseId: 'r1' } };
    const preview = await judgeStructureChange('p1', change);
    expect(preview.verdict).toBe('confirm');
    expect(typeof preview.reason).toBe('string');
    expect((await confirmStructureChange('p1', change, { consented: true })).proceed).toBe(true);
    expect(mockAsk).not.toHaveBeenCalled();
  });
});

describe('restorePlanFacts', () => {
  test('a structure plan: the plan from before, the re-added row on its new id, typed counts remapped', async () => {
    mockDb.facts = structureFacts('r9', { typed: { r9: 4 } });
    const before = structureFacts('r3', { typed: { r3: 5, r1: 2 } });
    const saved = await restorePlanFacts('p1', before, new Map([['r3', 'n100']]));
    expect(saved.structure.plan.sessions[0].exercises[0].routineExerciseId).toBe('n100');
    expect(saved.typed).toEqual({ n100: 5, r1: 2 });
    expect(mockDb.saved.typed).toEqual({ n100: 5, r1: 2 });
  });
  test('typed counts that did not exist before are gone after the restore', async () => {
    mockDb.facts = structureFacts('r1', { typed: { r1: 6 } });
    const saved = await restorePlanFacts('p1', structureFacts('r1'), new Map());
    expect(saved.typed).toBeUndefined();
  });
  test('any other plan: its facts as they were, typed remapped', async () => {
    mockDb.facts = { version: 2, typed: { r1: 9 } };
    await restorePlanFacts('p1', { version: 2, typed: { r3: 5 } }, new Map([['r3', 'n7']]));
    expect(mockDb.saved).toEqual({ version: 2, typed: { n7: 5 } });
  });
  test('nothing to restore from: nothing written', async () => {
    mockDb.facts = { version: 2 };
    expect(await restorePlanFacts('p1', null, new Map())).toBeNull();
    expect(mockDb.saved).toBeNull();
  });
});
