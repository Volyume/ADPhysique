/**
 * hideNumbersKept.js: this phone's own last-known "Hide numbers" (lib/hideNumbers.js), so that no figure is drawn before
 * the profile is read. App.js reads it beside the display prefs, before the first screen is drawn; the profile then
 * confirms or changes it, and the store writes it back. It is never synced, and a sign-out clears it with everything else.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { logError } from './errorLog';

// No "@volyume_" prefix on purpose: that prefix is what a backup carries, and an older backup must not set this phone's copy.
export const HIDE_NUMBERS_KEPT_KEY = 'volyume_hide_numbers_last_known';
const PROFILE_PREFIX = '@volyume_user_profile_';

/**
 * Whether to start with the numbers hidden. Nothing kept yet (the first launch with this version) is answered by the
 * profile saved on this phone; a value that cannot be read starts hidden, until the profile says otherwise.
 */
export async function readKeptHideNumbers() {
  try {
    const kept = await AsyncStorage.getItem(HIDE_NUMBERS_KEPT_KEY);
    if (kept != null) return kept !== '0';
    const keys = (await AsyncStorage.getAllKeys()).filter((k) => k.startsWith(PROFILE_PREFIX) && !k.startsWith(`${PROFILE_PREFIX}ts_`));
    const profiles = await Promise.all(keys.map(async (k) => JSON.parse(await AsyncStorage.getItem(k))));
    return profiles.some((p) => p?.hideNumbers === true);
  } catch (e) {
    logError('hideNumbersKept.read', e);
    return true;
  }
}

export async function keepHideNumbers(on) {
  try { await AsyncStorage.setItem(HIDE_NUMBERS_KEPT_KEY, on ? '1' : '0'); } catch (e) { logError('hideNumbersKept.write', e); }
}
