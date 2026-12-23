import useAppStore from '../useAppStore';

describe('cross-account in-memory reset', () => {
  afterEach(() => {
    useAppStore.setState(useAppStore.getInitialState(), true);
  });

  test('A user, active workout, entitlement and profile state are gone before B publication', () => {
    useAppStore.setState({
      user: { id: 'account-a' },
      session: { user: { id: 'account-a' } },
      userProfile: { firstName: 'Account A' },
      userProfileFieldUpdatedAt: { first_name: 123 },
      tier: 'pro',
      billingPeriod: 'annual',
      _optimisticPaidUntil: Date.now() + 60_000,
      healthConsent: true,
      healthConsentChecked: true,
      activeWorkout: { id: 'a-workout' },
      workoutExercises: [{ id: 'a-exercise' }],
      currentExerciseIndex: 4,
      restTimerActive: true,
      hasUnseenCoachChange: true,
      cloudSyncStatus: 'complete',
    });

    useAppStore.getState().resetAccountMemoryForTransition();

    const state = useAppStore.getState();
    const initial = useAppStore.getInitialState();
    for (const key of [
      'user', 'session', 'userProfile', 'userProfileFieldUpdatedAt', 'tier',
      'billingPeriod', '_optimisticPaidUntil', 'healthConsent',
      'healthConsentChecked', 'activeWorkout', 'workoutExercises',
      'currentExerciseIndex', 'restTimerActive', 'hasUnseenCoachChange',
      'cloudSyncStatus',
    ]) {
      expect(state[key]).toEqual(initial[key]);
    }
    expect(typeof state.resetAccountMemoryForTransition).toBe('function');
  });
});

// D255: a part-answered check-in survives a closed app, in the secure store only, for that account and week.
describe('the stored check-in draft', () => {
  const secure = require('expo-secure-store');
  const flushWrites = () => new Promise((r) => setImmediate(r));
  let kept = null;
  beforeEach(() => {
    jest.spyOn(secure, 'setItemAsync').mockImplementation(async (_k, v) => { kept = v; });
    jest.spyOn(secure, 'getItemAsync').mockImplementation(async () => kept);
    jest.spyOn(secure, 'deleteItemAsync').mockImplementation(async () => { kept = null; });
    useAppStore.setState({ user: { id: 'account-a' }, checkInDrafts: {} });
  });
  afterEach(() => { useAppStore.setState(useAppStore.getInitialState(), true); });

  test('comes back after memory is lost, for the same account and week only', async () => {
    useAppStore.getState().setCheckInDraft(100, { energyScore: 3 });
    useAppStore.setState({ checkInDrafts: {} });
    await expect(useAppStore.getState().loadCheckInDraft(100)).resolves.toEqual({ energyScore: 3 });
    await expect(useAppStore.getState().loadCheckInDraft(200)).resolves.toBeNull();
    useAppStore.getState().clearCheckInDraft(100);
    await expect(useAppStore.getState().loadCheckInDraft(100)).resolves.toBeNull();
  });

  test('signing out removes it', async () => {
    useAppStore.getState().setCheckInDraft(100, { energyScore: 3 });
    useAppStore.setState({ user: null });
    await useAppStore.getState().loadCheckInDraft(100);
    await flushWrites();
    expect(kept).toBeNull();
  });
});
