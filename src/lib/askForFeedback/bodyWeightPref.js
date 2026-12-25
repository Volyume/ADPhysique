// "Include body weight in Send to AI". Off by default.
//
// Stored in AsyncStorage on this phone only, like the app's other device preferences (cyclePrefs.js). It is not in the
// preference-sync allowlist (sync.js SYNCED_PREF_PATTERNS), so it never goes to the cloud. A read that fails counts as
// off.

import AsyncStorage from '@react-native-async-storage/async-storage';

export const SEND_TO_AI_BODY_WEIGHT_KEY = '@volyume_send_to_ai_body_weight';

export async function getSendBodyWeight() {
  try {
    return (await AsyncStorage.getItem(SEND_TO_AI_BODY_WEIGHT_KEY)) === 'true';
  } catch (_) {
    return false;
  }
}

export async function setSendBodyWeight(enabled) {
  try {
    await AsyncStorage.setItem(SEND_TO_AI_BODY_WEIGHT_KEY, enabled ? 'true' : 'false');
  } catch (_) { /* best effort: it stays as it was, which is off unless it was turned on before */ }
}
