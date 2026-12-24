/**
 * After a sign-in on a new phone the pull wrote the person's profile to disk only,
 * so the running app stayed on rebuilt defaults (stone, no goal) until a relaunch.
 */
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('../../lib/database', () => ({}));

const useAppStore = require('../useAppStore').default;

beforeEach(() => {
  useAppStore.setState({
    user: { id: 'user-1' }, userProfile: { units: 'kg' }, _profileBlobRebuilt: true, bodyWeightUnits: 'st', gymUnits: 'kg', units: 'kg', barWeight: 20,
  });
});
const adopt = (uid, value) => useAppStore.getState().adoptPulledProfile(uid, value);

test('the restored profile replaces the rebuilt defaults at once', () => {
  adopt('user-1', JSON.stringify({ firstName: 'Sam', bodyWeightUnits: 'kg', gymUnits: 'lbs', barWeight: 15, phaseStartedAt: 123 }));
  const s = useAppStore.getState();
  expect(s.userProfile).toMatchObject({ firstName: 'Sam', phaseStartedAt: 123 });
  expect(s).toMatchObject({ bodyWeightUnits: 'kg', barWeight: 15, _profileBlobRebuilt: false });
  expect(s.units).toBe(s.gymUnits);
});

test('another account\'s profile, or an unreadable one, changes nothing', () => {
  for (const [uid, value] of [['user-2', '{"firstName":"Alex"}'], ['user-1', '{broken'], ['user-1', 'null'], ['user-1', '[]']]) adopt(uid, value);
  expect(useAppStore.getState()).toMatchObject({ userProfile: { units: 'kg' }, _profileBlobRebuilt: true, bodyWeightUnits: 'st' });
});
