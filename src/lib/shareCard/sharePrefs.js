/**
 * The share screen's remembered choices.
 *
 * Someone who shares every workout the same way should set it once: the share
 * screen opens on the format, theme, card, main number, sticker style and
 * included details they last chose, so sharing is two taps.
 *
 * What is NEVER remembered, on purpose:
 *  - "Weight progress" on the weekly card: it starts off every time and the
 *    person switches it on for that one share (D228 item 3);
 *  - a photo, a video, a look, a highlight, a quote or a chosen lift: they
 *    belong to one workout.
 * Nothing here can lift the safety gate: the screen's `suppress` is read on its
 * own and wins over anything stored.
 *
 * Only what the person chose is stored, so a default can still change under
 * someone who never touched it.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

export const SHARE_PREFS_KEY = '@volyume_share_card_choices';

const oneOf = (...allowed) => (v) => allowed.includes(v);
const isBool = (v) => typeof v === 'boolean';

// Every choice that may be stored, with what counts as a valid value.
const RULES = Object.freeze({
  format: oneOf('story', 'full', 'portrait', 'square', 'sticker'),
  theme: oneOf('dark', 'light'),
  sessionCard: oneOf('session', 'muscles', 'records'),
  mainNumber: oneOf('total', 'bests', 'sets'),
  stickerStyle: oneOf('light', 'dark', 'panel'),
  showDate: isBool,
  showPlanName: isBool,
  showVolume: isBool,
  showPRWeight: isBool,
  showPrevBest: isBool,
  showBestLift: isBool,
});

/** Only the known choices with valid values; anything else is dropped. */
export function cleanSharePrefs(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const key of Object.keys(RULES)) {
    if (RULES[key](raw[key])) out[key] = raw[key];
  }
  return out;
}

/** The stored choices, or {} when there are none or they cannot be read. */
export async function loadSharePrefs() {
  try {
    const raw = await AsyncStorage.getItem(SHARE_PREFS_KEY);
    return raw ? cleanSharePrefs(JSON.parse(raw)) : {};
  } catch (_e) {
    return {};
  }
}

// One write at a time, so two quick choices never lose each other.
let queue = Promise.resolve();

/** Remember one choice. Best effort: a failed write only means a default next time. */
export function rememberSharePref(key, value) {
  if (!RULES[key] || !RULES[key](value)) return queue;
  queue = queue.then(async () => {
    try {
      const prefs = await loadSharePrefs();
      await AsyncStorage.setItem(SHARE_PREFS_KEY, JSON.stringify({ ...prefs, [key]: value }));
    } catch (_e) { /* the default stands next time */ }
  });
  return queue;
}
