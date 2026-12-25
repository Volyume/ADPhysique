/**
 * handOff.js: hands the "Send to AI" message straight to a named Android app.
 *
 * The launch rejects at once when the app is not installed, and otherwise settles only when the person comes BACK to
 * Volyume. So it is given a short wait: still pending then means the other app is in front.
 */
import { startActivityAsync } from 'expo-intent-launcher';
import { androidShareIntent } from './aiTargets';

/** True when the app took the message; false when it could not be started, or the id is not listed. */
export async function handToAndroidApp(id, text, { launch = startActivityAsync, waitMs = 700 } = {}) {
  const intent = androidShareIntent(id, text);
  if (!intent) return false;
  // Both outcomes are handled here, so a rejection after the wait is never left unhandled.
  const started = new Promise((resolve) => { resolve(launch(intent.action, intent.params)); })
    .then(() => true, () => false);
  let timer;
  const waited = new Promise((resolve) => { timer = setTimeout(resolve, waitMs, true); });
  try {
    return await Promise.race([started, waited]);
  } finally {
    clearTimeout(timer);
  }
}
