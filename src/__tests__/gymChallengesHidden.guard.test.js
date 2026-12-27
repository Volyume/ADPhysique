/**
 * Gym challenges are hidden for launch (owner decision 27 Dec 2026): the code
 * is kept, and one switch closes every way in.
 */
const fs = require('fs');
const path = require('path');

const src = (...p) => fs.readFileSync(path.join(__dirname, '..', ...p), 'utf8').replace(/\r\n/g, '\n');

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => 'volt-nov'),
  setItem: jest.fn(async () => {}),
  removeItem: jest.fn(async () => {}),
}));
jest.mock('../lib/errorLog', () => ({ logError: jest.fn(), logInfo: jest.fn() }));

const AsyncStorage = require('@react-native-async-storage/async-storage');
const pending = require('../lib/challenges/pending');

test('a stored code is dropped, never replayed, and a new one is not kept', async () => {
  await expect(pending.peekPendingChallenge()).resolves.toBeNull();
  expect(AsyncStorage.removeItem).toHaveBeenCalledWith(pending.PENDING_CHALLENGE_KEY);
  await expect(pending.takePendingChallenge()).resolves.toBeNull();
  await expect(pending.setPendingChallenge('volt-nov')).resolves.toBe(false);
  await expect(pending.readInstallReferrerOnce()).resolves.toBeNull();
  await expect(pending.hasChallengeActiveFlag('u1')).resolves.toBe(false);
  expect(AsyncStorage.setItem).not.toHaveBeenCalled();
});

test('the Community hub reads no challenge, so it draws no row or invite', () => {
  expect(src('screens', 'CommunityHubScreen.js')).toMatch(
    /if \(!GYM_CHALLENGES_ENABLED\) return undefined;\n\s*let alive = true;\n\s*myChallenges\(\)/,
  );
});
