/**
 * deferCoachingSetup.test.js (LOC-870, F-030): the one deferral the start
 * choice's quick start and the wizard's "Finish later" both run. The order is
 * the contract: save the profile marked coachingDeferred, land on the Train tab,
 * open the route once if one was asked for, THEN complete first run. A failed
 * save rethrows and never completes first run. It touches no setup draft.
 */
const mockCalls = [];
let mockStore;

jest.mock('../../../store/useAppStore', () => ({
  __esModule: true,
  default: { getState: () => mockStore },
}));

const { deferCoachingSetup } = require('../deferCoachingSetup');

beforeEach(() => {
  mockCalls.length = 0;
  mockStore = {
    user: { id: 'u1' },
    userProfile: { name: 'A', sex: 'male' },
    saveLocalProfile: jest.fn(async (...a) => { mockCalls.push(['save', ...a]); }),
    setPostSetupLanding: jest.fn((v) => mockCalls.push(['landing', v])),
    setPostSetupOpen: jest.fn((v) => mockCalls.push(['open', v])),
    completeFirstRun: jest.fn(async () => { mockCalls.push(['complete']); }),
  };
});

test('saves the marked profile, lands on the Train tab, opens the route, completes first run, in that order', async () => {
  await deferCoachingSetup({ openRoute: 'PlanLibrary' });
  expect(mockCalls).toEqual([
    ['save', 'u1', { name: 'A', sex: 'male', coachingDeferred: true }],
    ['landing', 'PlansTab'],
    ['open', 'PlanLibrary'],
    ['complete'],
  ]);
});

test('with no route it opens nothing', async () => {
  await deferCoachingSetup();
  expect(mockStore.setPostSetupOpen).not.toHaveBeenCalled();
  expect(mockCalls.map((c) => c[0])).toEqual(['save', 'landing', 'complete']);
});

test('a profile that is not there yet is still marked', async () => {
  mockStore.userProfile = null;
  await deferCoachingSetup();
  expect(mockCalls[0]).toEqual(['save', 'u1', { coachingDeferred: true }]);
});

test('a failed save rethrows and never completes first run', async () => {
  mockStore.saveLocalProfile = jest.fn().mockRejectedValue(new Error('boom'));
  await expect(deferCoachingSetup({ openRoute: 'ManualBuilder' })).rejects.toThrow('boom');
  expect(mockStore.completeFirstRun).not.toHaveBeenCalled();
  expect(mockStore.setPostSetupLanding).not.toHaveBeenCalled();
});
