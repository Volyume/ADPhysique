/**
 * Opens the phone's mail app, for "check your email to confirm" notices
 * (F-025). No dependency: Android asks for the default mail app through its
 * APP_EMAIL category, iOS opens Mail with its own URL scheme, and anything
 * else falls back to a blank mailto. Never throws.
 *
 * @returns {Promise<boolean>} true when something was opened
 */
import { Linking, Platform } from 'react-native';

export default async function openMailApp() {
  try {
    if (Platform.OS === 'android' && typeof Linking.sendIntent === 'function') {
      await Linking.sendIntent('android.intent.action.MAIN', [
        { key: 'android.intent.category.APP_EMAIL', value: '' },
      ]);
      return true;
    }
  } catch (_) { /* fall through to the generic route */ }
  try {
    await Linking.openURL(Platform.OS === 'ios' ? 'message://' : 'mailto:');
    return true;
  } catch (_) {
    return false;
  }
}
