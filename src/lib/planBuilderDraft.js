/**
 * planBuilderDraft.js: the plan being built by hand, kept on the phone so it survives the app being closed.
 * Device-local, keyed by user id, never synced and never a saved plan: ManualBuilderScreen offers to carry on
 * or discard it, and clears it once the plan is saved. Routine ids are dropped, so carrying on can only ever
 * make new days. The same shape as proOnboardingDraft: pure build/parse, best-effort storage.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY_PFX = '@volyume_plan_builder_draft_';
const VERSION = 1;

export const builderDraftKey = (userId) => (userId ? `${KEY_PFX}${userId}` : null);

const exerciseCount = (days) => days.reduce((n, d) => n + d.exercises.length, 0);

/** The storable draft, or null when there is nothing worth keeping (no exercise in any day). */
export function buildBuilderDraft({ name, goal = null, days }) {
  if (!Array.isArray(days) || !days.every((d) => Array.isArray(d?.exercises)) || exerciseCount(days) === 0) return null;
  return {
    v: VERSION,
    name: typeof name === 'string' ? name : '',
    goal,
    days: days.map((d) => ({ ...d, routineId: null })),
  };
}

/** Anything malformed reads as no draft. */
export function parseBuilderDraft(raw) {
  if (!raw || typeof raw !== 'string') return null;
  let d;
  try { d = JSON.parse(raw); } catch (_) { return null; }
  if (d?.v !== VERSION || !Array.isArray(d.days)) return null;
  if (!d.days.every((x) => Array.isArray(x?.exercises) && x.exercises.every((e) => e?.id && e?.localId))) return null;
  const draft = buildBuilderDraft(d);
  return draft && { ...draft, exerciseCount: exerciseCount(draft.days) };
}

export async function saveBuilderDraft(userId, state) {
  const key = builderDraftKey(userId);
  if (!key) return;
  try {
    const draft = buildBuilderDraft(state);
    if (draft) await AsyncStorage.setItem(key, JSON.stringify(draft));
    else await AsyncStorage.removeItem(key);
  } catch (_) { /* best effort */ }
}

export async function loadBuilderDraft(userId) {
  const key = builderDraftKey(userId);
  if (!key) return null;
  try { return parseBuilderDraft(await AsyncStorage.getItem(key)); } catch (_) { return null; }
}

export async function clearBuilderDraft(userId) {
  const key = builderDraftKey(userId);
  if (!key) return;
  try { await AsyncStorage.removeItem(key); } catch (_) { /* best effort */ }
}
