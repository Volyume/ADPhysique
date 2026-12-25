/**
 * A body profile row that cannot be read changes nothing, is logged, and never rejects; and the offline launch asks
 * for the fill (source guard; the ordinary launch is run in scoffScoreRaise.realdb.test.js).
 */
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('../errorLog', () => ({ logError: jest.fn(), logWarn: jest.fn(), logInfo: jest.fn() }));
jest.mock('../database', () => ({ getUserBodyProfile: jest.fn() }));

const fs = require('fs');
const path = require('path');
const useAppStore = require('../../store/useAppStore').default;
const { getUserBodyProfile } = require('../database');
const { logError } = require('../errorLog');
const { restoreMissingScoffScore } = require('../scoffScoreRaise');

test.each([[undefined], [3]])('store %p, row unreadable', async (score) => {
  const profile = { firstName: 'Sam', scoffScore: score };
  useAppStore.setState({ user: { id: 'u1' }, userProfile: profile, userProfileOwnerId: 'u1' });
  getUserBodyProfile.mockRejectedValue(new Error('locked'));
  logError.mockClear();
  await expect(restoreMissingScoffScore('u1')).resolves.toBeUndefined();
  expect(useAppStore.getState().userProfile).toBe(profile);
  expect(logError).toHaveBeenCalledWith('scoffScoreRaise', expect.any(Error), { uid: 'u1' });
});

test('app start: again once the saved sign-in has a person, as the first call ran before anybody was signed in', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', '..', 'navigation', 'RootNavigator.js'), 'utf8');
  expect(src).toMatch(/setUser\(saved\);\n\s+restoreMissingScoffScore\(saved\.id\);/);
});
