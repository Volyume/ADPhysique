/**
 * appearance.js: which palette this phone opens in, Light or Dark.
 *
 * Founder ruling, 26 Dec 2026 (reverses the 18 Dec ruling that dark is the default): a new install opens in Light,
 * with a visible Light / Dark switch on the first screen and at the top of Settings. A person who already has the app
 * keeps what they see today, including one who never opened the setting and so has nothing saved (dark).
 *
 * In order:
 *   1. a saved accessibility blob decides ('light', and anything else, a missing key included, is dark);
 *   2. then this phone's own note (APPEARANCE_DEVICE_KEY): the first-run decision, or a choice made signed out;
 *   3. then, once: the app installed before LIGHT_FOR_INSTALLS_FROM_MS is someone who already has it, so dark;
 *      otherwise a new install, so light. The answer is written down.
 * The install time is the phone's own record, so it holds for an over-the-air update, for a signed-out or
 * never-opened setting, and after a sign-out has wiped storage (the same answer comes out again). Stored account
 * data is deliberately not read: after a wipe and a new sign-in it would turn a new, light install dark.
 * Anything unreadable stays dark and writes nothing.
 *
 * LIGHT_FOR_INSTALLS_FROM_MS must be no earlier than the day this ships: an older, dark build installed on or after
 * it, with nothing saved, would open in light after the update.
 *
 * theme.js still reads "no appearance" as dark; Light reaches it only as the explicit value this file returns.
 *
 * The device key is not a synced pref (lib/sync.js lists what is), and a signed-out choice deliberately does not
 * create the synced blob: the first upload after sign-in would carry that blob over the account's saved settings.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { A11Y_PREFS_KEY } from './accessibilityPrefs';

export const APPEARANCE_DEVICE_KEY = '@volyume_appearance_device';
export const SETTINGS_RETURN_KEY = '@volyume_return_to_settings';
// The day of the ruling: an app installed before it has been showing dark.
export const LIGHT_FOR_INSTALLS_FROM_MS = Date.UTC(2026, 11, 26);
const SETTINGS_RETURN_FRESH_MS = 2 * 60 * 1000;

/** The first-run answer, from facts only. An unknown install time reads as an older install. */
export function firstRunAppearance(installedAtMs) {
  return Number.isFinite(installedAtMs) && installedAtMs >= LIGHT_FOR_INSTALLS_FROM_MS ? 'light' : 'dark';
}

async function installTimeMs() {
  // eslint-disable-next-line global-require
  const Application = require('expo-application');
  const at = await Application.getInstallationTimeAsync();
  return at ? new Date(at).getTime() : NaN;
}

/**
 * The palette for this launch. `saved` is the parsed accessibility blob, or null when none was read.
 * @returns {Promise<'light'|'dark'>}
 */
export async function resolveAppearance(saved) {
  if (saved) return saved.appearance === 'light' ? 'light' : 'dark';
  try {
    const noted = await AsyncStorage.getItem(APPEARANCE_DEVICE_KEY);
    if (noted === 'light' || noted === 'dark') return noted;
    const choice = firstRunAppearance(await installTimeMs());
    await AsyncStorage.setItem(APPEARANCE_DEVICE_KEY, choice);
    return choice;
  } catch (_) {
    return 'dark';
  }
}

/** A choice made with nobody signed in: kept on this phone, and in the blob only if one is already there. */
export async function saveSignedOutAppearance(value) {
  await AsyncStorage.setItem(APPEARANCE_DEVICE_KEY, value);
  const raw = await AsyncStorage.getItem(A11Y_PREFS_KEY);
  if (raw) await AsyncStorage.setItem(A11Y_PREFS_KEY, JSON.stringify({ ...JSON.parse(raw), appearance: value }));
}

/** Set just before the restart a Settings switch causes, so the person comes back to Settings. */
export async function noteSettingsReturn(now = Date.now()) {
  try { await AsyncStorage.setItem(SETTINGS_RETURN_KEY, String(now)); } catch (_) { /* lands on the home tab */ }
}

/** True once, and only shortly after noteSettingsReturn(). */
export async function takeSettingsReturn(now = Date.now()) {
  try {
    const raw = await AsyncStorage.getItem(SETTINGS_RETURN_KEY);
    if (!raw) return false;
    await AsyncStorage.removeItem(SETTINGS_RETURN_KEY);
    const age = now - Number(raw);
    return age >= 0 && age < SETTINGS_RETURN_FRESH_MS;
  } catch (_) {
    return false;
  }
}
