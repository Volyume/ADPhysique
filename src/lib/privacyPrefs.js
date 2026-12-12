import AsyncStorage from '@react-native-async-storage/async-storage';

// LEGACY key. Until LOC-877 (F-006) usage data was opt-out and the choice
// lived here as { analyticsOptOut }, device-only. It is no longer read: an
// "analyticsOptOut: false" stored here was never an informed yes, so it must
// not count as consent. The key stays excluded from pref sync
// (PREF_EXCLUDE_PATTERNS in sync.js) so any old cloud row stays inert.
export const PRIVACY_PREFS_KEY = '@volyume_privacy_prefs';

// Usage data is OPT-IN (owner decision 11 Dec 2026, F-006). The key holds
// JSON { granted: boolean, uid: string } and exists only after the person has
// chosen on this account. The stored `uid` is the account that gave the
// consent: a value that belongs to another account, or to no account, reads
// as "no" (same pattern as @volyume_health_consent_<userId>). Consent is per
// person, and this makes that true whatever order sign-out, the storage wipe
// and the next sign-in happen in. Unlike the legacy key it IS synced with the
// account (guarded, every writer stamps; see sync.js), so the choice follows
// the person to a new phone instead of silently reverting to the default.
export const USAGE_DATA_CONSENT_KEY = '@volyume_usage_data_consent';

// Returns { prefs, readFailed }. `prefs` is { analyticsConsent: boolean }
// or null when nothing is stored; `readFailed` is true ONLY when the read
// itself threw. Both a miss and a failed read mean "no consent" now, so the
// caller keeps telemetry off either way; the flag is kept so the caller can
// leave in-memory state untouched after a failed read (Campaign 1 P0-2).
export async function loadPrivacyPrefs(userId) {
  // Nobody is signed in: there is no one to hold a consent. Nothing is read,
  // so a previous account's value can never be picked up in that window.
  if (!userId) return { prefs: null, readFailed: false };
  try {
    const raw = await AsyncStorage.getItem(USAGE_DATA_CONSENT_KEY);
    if (!raw) return { prefs: null, readFailed: false };
    const parsed = JSON.parse(raw);
    return {
      prefs: { analyticsConsent: parsed?.granted === true && parsed?.uid === userId },
      readFailed: false,
    };
  } catch (_) {
    return { prefs: null, readFailed: true };
  }
}

// The value written for a choice. One place, so the store and the tests
// agree on the shape.
export function usageDataConsentValue(granted, userId) {
  return JSON.stringify({ granted: granted === true, uid: userId || null });
}
