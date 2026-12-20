/**
 * weighInReminderOffer.js: the one morning weigh-in reminder offer for a person who never met it in coaching setup
 * or the weekly check-in (usability round one, lane F4-5, 2026-12-20; report finding N-041).
 *
 * It is shown on Today after the person saves a weigh-in, once, and only when ALL of these hold:
 *   - the existing ED gate allows weight reminders (mayPromptWeightReminders: calm mode, an open flag, a positive
 *     screening score and a failed read all say no, fail closed). Never bypassed here.
 *   - nobody has asked this person already: setup wrote a morning-reminder choice into the notification prefs
 *     (morningEnabled is set either way), or the check-in recorded its own ask, or the reminder is already on.
 *   - the operating system has not denied notifications.
 *   - "Not now" was not tapped in the last 30 days (the key holds only a timestamp).
 * "Turn on reminder" asks the OS then, and switches the existing weigh-in reminder on at its existing default time
 * (07:00, the Reminders screen's own default) through applyCoachingReminders, the setter that screen uses, with the
 * stored prefs kept as they were.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { mayPromptWeightReminders } from './safetyState';

export const WEIGH_IN_OFFER_AWAY_MS = 30 * 86400000;
const NOTIF_PREFS_KEY = '@volyume_notification_prefs';
// The check-in's own "asked" marker (WeeklyCheckInScreen weightReminderAskedKey); read here so one ask is made in the app.
const checkInAskedKey = (userId) => `@volyume_checkin_weight_reminder_asked_${userId}`;
export const weighInOfferKey = (userId) => `@volyume_weighin_offer_notnow_${userId}`;
export const DEFAULT_MORNING_HOUR = 7;
export const DEFAULT_MORNING_MINUTE = 0;

// Lazy: the permissions module pulls expo-notifications, which this lib must not load at import (Today imports it).
function perms() {
  // eslint-disable-next-line global-require
  return require('./notifications/permissions');
}

async function readPrefs() {
  try {
    const raw = await AsyncStorage.getItem(NOTIF_PREFS_KEY);
    return raw ? (JSON.parse(raw) ?? {}) : {};
  } catch (_) {
    return {};
  }
}

/** Pure: has anyone already put this question to the person? */
export function alreadyAsked({ prefs, checkInAsked }) {
  if (checkInAsked) return true;
  if (!prefs) return false;
  return prefs.morningEnabled !== undefined && prefs.morningEnabled !== null;
}

/** Pure: is a "Not now" still holding the offer away? */
export function snoozed(stamp, now = Date.now()) {
  const n = Number(stamp);
  return Number.isFinite(n) && n > 0 && now - n < WEIGH_IN_OFFER_AWAY_MS;
}

/** @returns {Promise<boolean>} whether the card may be drawn now. Any failed read is a no. */
export async function shouldOfferWeighInReminder({ userId, scoffScore, now = Date.now() }) {
  if (!userId) return false;
  try {
    const [stamp, checkInAsked, prefs] = await Promise.all([
      AsyncStorage.getItem(weighInOfferKey(userId)),
      AsyncStorage.getItem(checkInAskedKey(userId)),
      readPrefs(),
    ]);
    if (snoozed(stamp, now) || alreadyAsked({ prefs, checkInAsked: !!checkInAsked })) return false;
    const status = await perms().getNotificationPermissionStatus();
    if (status === 'denied') return false;
    return await mayPromptWeightReminders(userId, { scoffScore });
  } catch (_) {
    return false;
  }
}

/** "Not now": keeps the offer away for 30 days. The stored value is a timestamp and nothing else. */
export async function snoozeWeighInOffer(userId, now = Date.now()) {
  if (!userId) return;
  await AsyncStorage.setItem(weighInOfferKey(userId), String(now)).catch(() => {}); // best-effort: the card may return once
}

/**
 * "Turn on reminder". Asks the OS, then lays the reminder through the Reminders screen's setter. Returns true when it
 * is on. A refusal ends the offer for 30 days and changes nothing else.
 */
export async function turnOnWeighInReminder(userId) {
  // The gate is read again at the moment of the write: the state may have changed since the card was drawn.
  const allowed = await mayPromptWeightReminders(userId, {
    scoffScore: require('../store/useAppStore').default.getState().userProfile?.scoffScore, // eslint-disable-line global-require
  });
  if (!allowed) return false;
  const status = await perms().requestNotificationPermissions();
  if (status !== 'granted') {
    await snoozeWeighInOffer(userId);
    return false;
  }
  const existing = await readPrefs();
  // Lazy: the scheduler layer pulls the store, which imports lib modules.
  // eslint-disable-next-line global-require
  const { applyCoachingReminders } = require('./notifications/coachingReminderSchedule');
  await applyCoachingReminders({
    ...existing,
    morningEnabled: true,
    morningHour: existing.morningHour ?? DEFAULT_MORNING_HOUR,
    morningMinute: existing.morningMinute ?? DEFAULT_MORNING_MINUTE,
  }, 'granted', { userInitiated: true });
  return true;
}
