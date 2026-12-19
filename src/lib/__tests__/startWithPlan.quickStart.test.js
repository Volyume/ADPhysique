/**
 * B-J2-3: a quick-start person (profile marked coachingDeferred, no training
 * goal) who taps "Start with a plan" used to get the toast "Could not start
 * your plan. Please try again." A retry can never work: the real generator
 * (planAutoGen.generatePlanDryRun) refuses with 'Profile incomplete' when
 * there is no training goal, and prepareStartWithPlan reported that as
 * 'dry_run_failed'.
 *
 * This runs the REAL generator (only storage and the capability pre-flight
 * are stubbed) so the reproduction is the live behaviour, not a mock of it.
 * It now returns 'profile_incomplete', before the pre-flight, writing
 * nothing; callers send the person to coaching setup (the screen guard in
 * src/screens/__tests__/startWithPlan.quickStart.guard.test.js).
 */
// The alert dialog draws the kit's Button, which reaches the haptics module; the native module is absent under Jest.
jest.mock('expo-haptics', () => ({ selectionAsync: jest.fn(), impactAsync: jest.fn(), notificationAsync: jest.fn(), ImpactFeedbackStyle: {}, NotificationFeedbackType: {} }));
jest.mock('../database', () => ({
  getActivePlan: jest.fn(async () => null),
  getRoutinesForPlan: jest.fn(async () => []),
  getRoutineExercisesWithDetails: jest.fn(async () => []),
  getAllPlansForUser: jest.fn(async () => []),
  getAllExercises: jest.fn(async () => []),
  getActiveBlock: jest.fn(async () => null),
}));
jest.mock('../capability/preflight', () => ({
  capabilityPreflight: jest.fn(async () => ({ proceed: true })),
  offerCapabilityPreflightChoice: jest.fn(),
}));
jest.mock('../errorLog', () => ({ logError: jest.fn(), logWarn: jest.fn(), logInfo: jest.fn() }));

const { capabilityPreflight } = require('../capability/preflight');
const { generatePlanDryRun } = require('../planAutoGen');
const { prepareStartWithPlan } = require('../startWithPlan');

const QUICK_START_PROFILE = { coachingDeferred: true };

describe('B-J2-3: a quick-start profile has no training goal', () => {
  beforeEach(() => jest.clearAllMocks());

  test('the real generator refuses it as "Profile incomplete" (the cause)', async () => {
    const res = await generatePlanDryRun('u1', QUICK_START_PROFILE);
    expect(res).toEqual({ ok: false, error: 'Profile incomplete' });
  });

  test.each([
    ['a quick-start profile', QUICK_START_PROFILE],
    ['no profile at all', null],
    ['an empty profile', {}],
    ['an empty-string goal', { coachingDeferred: true, trainingGoal: '' }],
  ])('%s: prepare says profile_incomplete, not a failure to retry', async (_name, profile) => {
    const res = await prepareStartWithPlan('u1', profile, { mode: 'first' });
    expect(res.ok).toBe(false);
    expect(res.reason).toBe('profile_incomplete');
    expect(res.preview).toBeNull();
    expect(res.otherPlansCount).toBe(0);
  });

  test('it asks nothing first: the pre-flight does not run', async () => {
    await prepareStartWithPlan('u1', QUICK_START_PROFILE, { mode: 'first' });
    expect(capabilityPreflight).not.toHaveBeenCalled();
  });

  test('a profile with a training goal is not caught by it', async () => {
    const res = await prepareStartWithPlan('u1', { trainingGoal: 'muscle' }, { mode: 'first' });
    expect(res.reason).not.toBe('profile_incomplete');
    expect(capabilityPreflight).toHaveBeenCalled();
  });
});
