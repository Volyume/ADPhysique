import AsyncStorage from '@react-native-async-storage/async-storage';
import { cleanSharePrefs, loadSharePrefs, rememberSharePref, SHARE_PREFS_KEY } from '../sharePrefs';

jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));

beforeEach(() => AsyncStorage.clear());

test('nothing stored, or something unreadable, is no choice at all', async () => {
  expect(await loadSharePrefs()).toEqual({});
  await AsyncStorage.setItem(SHARE_PREFS_KEY, '{not json');
  expect(await loadSharePrefs()).toEqual({});
});

test('two quick choices are both kept', async () => {
  rememberSharePref('format', 'square');
  await rememberSharePref('showDate', false);
  expect(await loadSharePrefs()).toEqual({ format: 'square', showDate: false });
});

test('weight progress, a photo and a quote can never be stored', async () => {
  await rememberSharePref('showProgress', true);
  await rememberSharePref('quote', 'x');
  expect(await AsyncStorage.getItem(SHARE_PREFS_KEY)).toBeNull();
  expect(cleanSharePrefs({ showProgress: true, bgPhoto: 'x', quote: 'y', suppress: false })).toEqual({});
});

test('an unknown value is dropped, and a card that is not a workout design is not remembered', async () => {
  expect(cleanSharePrefs({ format: 'poster', theme: 'light', showDate: 'yes', mainNumber: 'sets' })).toEqual({ theme: 'light', mainNumber: 'sets' });
  await rememberSharePref('sessionCard', 'weekly');
  expect(await loadSharePrefs()).toEqual({});
});
