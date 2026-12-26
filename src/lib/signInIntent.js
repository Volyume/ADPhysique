/**
 * signInIntent.js: whether the person last asked to sign in to an account they already have, or to make a new
 * one (AuthSheet's mode). Used once: a person who asked to sign in and arrives at first run on an empty account
 * has most likely used a different sign-in method from last time, and is told so. Device-only, no personal data.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getSupabaseClient, hasLiveSession } from './supabase';

const KEY = '@volyume_sign_in_intent';
// An account made on this phone is signed in to straight after (email confirmation), and is new and empty.
const JUST_MADE_MS = 7 * 24 * 60 * 60 * 1000;

export const EMPTY_ACCOUNT_LINE = 'There is no saved training or weigh-ins on this account. If you have used Volyume before, you may have signed in a different way last time: sign out and try Apple, Google or email.';

export async function noteSignInIntent(mode, now = Date.now()) {
  try {
    if (mode !== 'signin') { await AsyncStorage.setItem(KEY, `signup:${now}`); return; }
    const held = await AsyncStorage.getItem(KEY);
    if (held?.startsWith('signup:') && now - Number(held.slice(7)) < JUST_MADE_MS) return;
    await AsyncStorage.setItem(KEY, 'signin');
  } catch (_) { /* best effort */ }
}

/**
 * Whether the account itself holds no workout, weigh-in or plan. Asked of the account, not of the phone, so a
 * sync that failed or has not run can never read as empty: any doubt is false.
 */
export async function accountHasNothingSaved(userId) {
  try {
    const client = getSupabaseClient();
    if (!client || !userId || !(await hasLiveSession())) return false;
    for (const table of ['workouts', 'morning_weights', 'programmes']) {
      const { count, error } = await client.from(table).select('id', { count: 'exact', head: true }).eq('user_id', userId);
      if (error || count !== 0) return false;
    }
    return true;
  } catch (_) { return false; }
}

export async function askedToSignIn() {
  try { return (await AsyncStorage.getItem(KEY)) === 'signin'; } catch (_) { return false; }
}
