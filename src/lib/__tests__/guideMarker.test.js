/**
 * The not-opened-yet mark on Guide (founder verdict 26 Dec 2026: the unseen guide is marked by a dot, not an outline;
 * owner, 24 Dec 2026: "The guide button should light up amber first time looked at per
 * exercise. It doesn't"): every exercise whose Guide was never opened is marked, whatever the phone's video list says.
 */
jest.mock('@react-native-async-storage/async-storage', () => {
  const store = {};
  return {
    __esModule: true,
    default: {
      getItem: jest.fn(async (k) => store[k] ?? null),
      setItem: jest.fn(async (k, v) => { store[k] = v; }),
    },
  };
});
jest.mock('expo-file-system/legacy', () => ({
  cacheDirectory: 'file:///cache/',
  readAsStringAsync: jest.fn(async () => { throw new Error('no list held'); }),
}));

import AsyncStorage from '@react-native-async-storage/async-storage';
import { guideKeyOf, isGuideUnopened, markGuideOpened } from '../exerciseLoops';

const extension = { id: 'a', name: 'Cross-Body Cable Tricep Extension' };
const pulldown = { id: 'b', name: 'Underhand Lat Pulldown' };

test('the mark needs no video list and no network, and goes for good once that Guide is opened', async () => {
  global.fetch = jest.fn();
  expect(await isGuideUnopened(guideKeyOf(extension))).toBe(true);
  expect(await isGuideUnopened(guideKeyOf(pulldown))).toBe(true);
  await markGuideOpened(guideKeyOf(extension));
  expect(await isGuideUnopened(guideKeyOf(extension))).toBe(false);
  expect(await isGuideUnopened(guideKeyOf(pulldown))).toBe(true);
  expect(global.fetch).not.toHaveBeenCalled();
  // Kept on the phone, so the next launch knows it too.
  expect(JSON.parse(await AsyncStorage.getItem('@volyume_exercise_guide_seen'))).toEqual(['cross-body-cable-tricep-extension']);
});

test('a planned, swapped-in and added copy of one exercise share one memory', () => {
  const key = 'cross-body-cable-tricep-extension';
  expect(guideKeyOf(extension)).toBe(key);
  expect(guideKeyOf({ ...extension, id: 'other-id', _userAdded: true })).toBe(key);
});

test('two Guides opened quickly are both remembered', async () => {
  markGuideOpened('one'); await markGuideOpened('two');
  expect(await isGuideUnopened('one')).toBe(false);
  expect(await isGuideUnopened('two')).toBe(false);
});

test('a custom exercise is remembered by its own id; no exercise is never marked', async () => {
  expect(guideKeyOf({ id: 'c1', name: 'My machine', isCustom: 1 })).toBe('id:c1');
  expect(guideKeyOf(null)).toBeNull();
  expect(await isGuideUnopened(null)).toBe(false);
});
