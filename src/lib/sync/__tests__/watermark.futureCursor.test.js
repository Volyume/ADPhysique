/**
 * A sync cursor in this phone's future hides every later change from the sync,
 * so it is never stored, and one already stored counts as none.
 */
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'));

const AsyncStorage = require('@react-native-async-storage/async-storage').default
  ?? require('@react-native-async-storage/async-storage');
const {
  getPullWatermark, setPullWatermark, getPushWatermark, setPushWatermark, PUSH_WM_PREFIX,
} = require('../watermark');

beforeEach(() => AsyncStorage.clear());

describe('a cursor never sits in the future', () => {
  test('a row stamped by a fast clock does not carry the cursor past later edits', async () => {
    const before = Date.now();
    await setPushWatermark('u1', 'workouts', before + 86400000);
    await setPullWatermark('u1', 'workouts', before + 86400000);
    expect(await getPushWatermark('u1', 'workouts')).toBeLessThan(before);
    expect(await getPullWatermark('u1', 'workouts')).toBeLessThan(before);
  });

  test('a stored future cursor reads as none, so the next cycle covers everything', async () => {
    await AsyncStorage.setItem(`${PUSH_WM_PREFIX}u1_workouts`, String(Date.now() + 86400000));
    expect(await getPushWatermark('u1', 'workouts')).toBe(0);
  });

  test('clearPushWatermarksForUser removes only this user\'s push cursors', async () => {
    const { clearPushWatermarksForUser } = require('../watermark');
    await setPushWatermark('u1', 'workouts', 100);
    await setPushWatermark('u2', 'workouts', 100);
    await setPullWatermark('u1', 'workouts', 100);
    await AsyncStorage.setItem('@volyume_food_last_pushed_u1', '100');
    expect(await clearPushWatermarksForUser('u1')).toBe(2);
    expect(await getPushWatermark('u1', 'workouts')).toBe(0);
    expect(await getPushWatermark('u2', 'workouts')).toBe(100);
    expect(await getPullWatermark('u1', 'workouts')).toBe(100);
  });
});
