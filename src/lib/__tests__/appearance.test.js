/**
 * Founder ruling 26 Dec 2026 (reverses 18 Dec, "dark is the default"): a new install opens in Light; a person who
 * already has the app keeps exactly what they see, including one with nothing saved (dark). lib/appearance.js says how
 * the two are told apart; these pin it through the real store load and the real palette.
 */
import fs from 'fs';
import path from 'path';
import AsyncStorage from '@react-native-async-storage/async-storage';

let mockInstalledAt = null;
jest.mock('expo-application', () => ({
  getInstallationTimeAsync: () => (mockInstalledAt == null ? Promise.reject(new Error('unreadable')) : Promise.resolve(new Date(mockInstalledAt))),
}));

const {
  APPEARANCE_DEVICE_KEY, LIGHT_FOR_INSTALLS_FROM_MS, firstRunAppearance, resolveAppearance,
  saveSignedOutAppearance, noteSettingsReturn, takeSettingsReturn,
} = require('../appearance');
const useAppStore = require('../../store/useAppStore').default;
const { resolveTheme } = require('../../styles/theme');

const A11Y = '@volyume_a11y_prefs';
const NEW = LIGHT_FOR_INSTALLS_FROM_MS + 60000;
const OLD = LIGHT_FOR_INSTALLS_FROM_MS - 60000;

beforeEach(async () => {
  await AsyncStorage.clear();
  mockInstalledAt = NEW;
  useAppStore.setState({ accessibilityLoaded: false, accessibility: { ...useAppStore.getState().accessibility, appearance: 'dark' } });
});

async function boot() {
  await useAppStore.getState().loadAccessibility();
  return useAppStore.getState().accessibility.appearance;
}

test('a fresh install opens in light, stays light next launch, and creates no synced blob', async () => {
  expect(await boot()).toBe('light');
  expect(await AsyncStorage.getItem(APPEARANCE_DEVICE_KEY)).toBe('light');
  expect(await AsyncStorage.getItem(A11Y)).toBeNull();
  expect(await boot()).toBe('light');
});

test('the signed-out first screen on a fresh install is light: the palette boot hands the theme', async () => {
  const appearance = await resolveAppearance(null);
  expect(appearance).toBe('light');
  expect(resolveTheme({ appearance }).resolvedTheme).toBe('light');
  const app = fs.readFileSync(path.join(__dirname, '..', '..', '..', 'App.js'), 'utf8');
  const bootstrap = app.slice(app.indexOf('async function bootstrapAccessibility'), app.indexOf('async function bootstrapVisualSystem'));
  expect(bootstrap).toMatch(/resolveAppearance\(prefs\)[\s\S]*applyAccessibility\(\{ \.\.\.\(prefs \|\| \{\}\), appearance \}\)[\s\S]*useAppStore\.setState/);
});

test.each([
  ['stored dark', { appearance: 'dark' }, 'dark'],
  ['stored light', { appearance: 'light' }, 'light'],
  ['a saved blob with no appearance key', { higherContrast: true }, 'dark'],
])('an existing install with %s shows %s', async (_name, blob, want) => {
  await AsyncStorage.setItem(A11Y, JSON.stringify(blob));
  expect(await boot()).toBe(want);
});

test('an existing install that never saved anything stays dark, by install time alone', async () => {
  mockInstalledAt = OLD;
  expect(await boot()).toBe('dark');
  expect(await AsyncStorage.getItem(APPEARANCE_DEVICE_KEY)).toBe('dark');
});

test('a sign-out wipe and a new sign-in never turns a new install dark', async () => {
  expect(await resolveAppearance(null)).toBe('light');
  await AsyncStorage.clear();
  await AsyncStorage.setItem('@volyume_user_profile_u1', '{}');
  expect(await resolveAppearance(null)).toBe('light');
});

test('an unreadable install time stays dark', async () => {
  mockInstalledAt = null;
  expect(await boot()).toBe('dark');
  expect(firstRunAppearance(NaN)).toBe('dark');
});

test('after a sign-out wipe the answer is the same as on first run', async () => {
  for (const [installed, want] of [[OLD, 'dark'], [NEW, 'light']]) {
    mockInstalledAt = installed;
    await AsyncStorage.clear();
    expect(await resolveAppearance(null)).toBe(want);
  }
});

test('a signed-out choice holds on the next launch, and updates a blob only when one is there', async () => {
  await resolveAppearance(null);
  await saveSignedOutAppearance('dark');
  expect(await boot()).toBe('dark');
  expect(await AsyncStorage.getItem(A11Y)).toBeNull();
  await AsyncStorage.setItem(A11Y, JSON.stringify({ appearance: 'dark', showFibre: false }));
  await saveSignedOutAppearance('light');
  expect(JSON.parse(await AsyncStorage.getItem(A11Y))).toEqual({ appearance: 'light', showFibre: false });
});

test('the return to Settings is used once and only just after the switch', async () => {
  await noteSettingsReturn(1000);
  expect(await takeSettingsReturn(2000)).toBe(true);
  expect(await takeSettingsReturn(2000)).toBe(false);
  await noteSettingsReturn(1000);
  expect(await takeSettingsReturn(1000 + 3 * 60 * 1000)).toBe(false);
});
