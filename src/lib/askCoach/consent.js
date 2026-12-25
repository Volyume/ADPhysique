/**
 * consent.js: the one-time notice before anything is sent to be worded, and the switch that turns it all off (the owner,
 * 25 Dec 2026). Kept on this phone only, as the coach's voice is (voice.js).
 *
 * Two facts, held apart: `answered` (the notice was answered) and `off`. Something may be sent only when the notice has
 * been answered and it is not off, so turning it on again in settings never skips a notice that was never answered. A
 * read that fails counts as unanswered.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { anySheetOpenNow } from '../sheetA11yIsolation';

export const COACH_WORDS_KEY = '@volyume_coach_words';

const UNANSWERED = Object.freeze({ answered: false, off: false });
const listeners = new Set();
let showNotice = null;
let pending = null;

// The last answer read or written, for a screen to know before its first paint (coachText.js). It decides what is drawn,
// never what is sent: every send reads the stored answer.
let memory = null;
export const peekCoachWords = () => memory ?? UNANSWERED;
export const forgetCoachWords = () => { memory = null; };

export async function readCoachWords() {
  try {
    const stored = JSON.parse(await AsyncStorage.getItem(COACH_WORDS_KEY));
    memory = { answered: stored?.answered === true, off: stored?.off === true };
    return memory;
  } catch (_) {
    return UNANSWERED;
  }
}

/** May anything be sent now? */
export async function coachWordsAllowed() {
  const { answered, off } = await readCoachWords();
  return answered && !off;
}

async function write(next) {
  // Best-effort: a failed write leaves it unanswered or as it was, and unanswered sends nothing.
  await AsyncStorage.setItem(COACH_WORDS_KEY, JSON.stringify(next)).then(() => { memory = next; }, () => {});
  listeners.forEach((listener) => listener(next));
}

/** The settings switch. */
export async function setCoachWordsOff(off) {
  await write({ ...(await readCoachWords()), off: off === true });
}

/** The notice's two buttons: OK (true) or Turn this off (false). */
export async function answerCoachWords(ok) {
  await write({ answered: true, off: !ok });
  settle(ok);
}

/** Called with the new state on every change. Returns the way to stop. */
export function subscribeCoachWords(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function settle(ok) {
  pending?.resolve(ok);
  pending = null;
  showNotice?.(false);
}

/** The notice was closed with neither button: nothing is sent, and it is asked again another time. */
export const leaveCoachWordsNotice = () => settle(false);

/** The one host of the notice (CoachWordsNotice), mounted at the app's root. Returns the way to stop. */
export function hostCoachWordsNotice(show) {
  showNotice = show;
  return () => {
    if (showNotice !== show) return;
    settle(false);
    showNotice = null;
  };
}

/**
 * Show the notice and wait for the answer: true for OK. False, with nothing shown, when it is turned off, there is
 * nowhere to show it, or another sheet is up (one is not presented over another here: it is asked another time).
 * Everything that asks while the notice is up gets the same answer.
 */
export async function askForCoachWords() {
  const { answered, off } = await readCoachWords();
  if (off) return false;
  if (answered) return true;
  if (!showNotice) return false;
  if (!pending) {
    if (anySheetOpenNow()) return false;
    let resolve;
    const promise = new Promise((r) => { resolve = r; });
    pending = { promise, resolve };
    showNotice(true);
  }
  return pending.promise;
}
