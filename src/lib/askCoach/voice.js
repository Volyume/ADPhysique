/**
 * voice.js: how the person likes the coach to word things (founder 25 Dec 2026). It changes only how a model words the
 * coach's own decisions: never the engine's text, a figure or a decision.
 *
 * Kept on this phone only. Calmer coaching syncs through an allow-list in the sync layer; this is not on it.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

export const COACH_VOICE_KEY = '@volyume_coach_voice';

export const COACH_VOICE_OPTIONS = Object.freeze([
  { key: 'straight', label: 'Straight', sub: 'Plain and calm, as the rest of the app is.' },
  { key: 'encouraging', label: 'Encouraging', sub: 'Warmer, with praise when your training has earned it.' },
  { key: 'strict', label: 'Strict', sub: 'Brief and direct.' },
]);

/** The stored choice; 'straight' when there is none or it cannot be read. */
export async function getCoachVoice() {
  try {
    const stored = await AsyncStorage.getItem(COACH_VOICE_KEY);
    return COACH_VOICE_OPTIONS.some((o) => o.key === stored) ? stored : 'straight';
  } catch (_) {
    return 'straight';
  }
}

export async function setCoachVoice(voice) {
  await AsyncStorage.setItem(COACH_VOICE_KEY, voice);
}

/** 'Strict' is read as 'straight' wherever it is not offered. The stored choice is never rewritten. */
export function effectiveVoice(voice, strictAllowed) {
  return voice === 'strict' && !strictAllowed ? 'straight' : voice;
}
