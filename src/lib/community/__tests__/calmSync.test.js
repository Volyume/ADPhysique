/**
 * afterCalmModeChange: turning calm mode on or off reaches the server at once.
 * The server withholds a calm person's counters by reading the `user_prefs`
 * mirror, so the one pref is pushed now, the training profile is republished,
 * and turning calm ON also takes the "training now" marker down. Each step is
 * independent and best effort: the call never throws.
 */
jest.mock('../../sync', () => ({ syncUserPref: jest.fn(() => Promise.resolve()) }));
jest.mock('../trainingConsistency', () => ({ publishConsistency: jest.fn(() => Promise.resolve({ sent: true })) }));
jest.mock('../presence', () => ({ setTrainingNow: jest.fn(() => Promise.resolve({ training: false })) }));

const { syncUserPref } = require('../../sync');
const { publishConsistency } = require('../trainingConsistency');
const { setTrainingNow } = require('../presence');
const { afterCalmModeChange } = require('../calmSync');

beforeEach(() => jest.clearAllMocks());

test('calm on: pushes the pref, republishes and clears presence', async () => {
  await afterCalmModeChange('u1', 'calm');
  expect(syncUserPref).toHaveBeenCalledWith('u1', '@volyume_wellbeing_mode', 'calm');
  expect(publishConsistency).toHaveBeenCalledWith('u1');
  expect(setTrainingNow).toHaveBeenCalledWith(false);
});

test('calm off: pushes the OFF value and republishes, and leaves presence alone', async () => {
  await afterCalmModeChange('u1', 'normal');
  expect(syncUserPref).toHaveBeenCalledWith('u1', '@volyume_wellbeing_mode', 'normal');
  expect(publishConsistency).toHaveBeenCalledWith('u1');
  expect(setTrainingNow).not.toHaveBeenCalled();
});

test('a failing step (thrown or rejected) never stops the others and never throws', async () => {
  syncUserPref.mockImplementation(() => { throw new Error('sync'); });
  publishConsistency.mockRejectedValue(new Error('publish'));
  setTrainingNow.mockRejectedValue(new Error('presence'));
  await expect(afterCalmModeChange('u1', 'calm')).resolves.toBeUndefined();
  expect(publishConsistency).toHaveBeenCalled();
  expect(setTrainingNow).toHaveBeenCalled();
});

test('no signed-in user: nothing is sent', async () => {
  await afterCalmModeChange(null, 'calm');
  expect(syncUserPref).not.toHaveBeenCalled();
  expect(publishConsistency).not.toHaveBeenCalled();
  expect(setTrainingNow).not.toHaveBeenCalled();
});

test('the pref is one the single-key push accepts, so OFF is not filtered out', () => {
  const { shouldSyncPref } = jest.requireActual('../../sync');
  expect(shouldSyncPref(jest.requireActual('../../wellbeing').WELLBEING_KEY)).toBe(true);
  expect(jest.requireActual('../../wellbeing').WELLBEING_KEY).toBe('@volyume_wellbeing_mode');
});

test('Settings calls it after the mode is written, without awaiting it', () => {
  const src = require('fs').readFileSync(require('path').join(__dirname, '../../../screens/SettingsCoachingScreen.js'), 'utf8');
  const fn = src.slice(src.indexOf('async function toggleCalmMode'), src.indexOf('async function setPaused'));
  expect(fn).toMatch(/await setWellbeingMode\(mode\);[\s\S]*afterCalmModeChange\(user\.id, mode\)/);
  expect(fn).not.toMatch(/await afterCalmModeChange/);
});
