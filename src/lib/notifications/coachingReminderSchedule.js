/**
 * coachingReminderSchedule - lays (or cancels) the two coaching reminders, the morning weigh-in (with its evening
 * backstop) and the weekly check-in, according to the person's choice, and records the choice (F-039, LOC-1027).
 *
 * Moved VERBATIM out of CoachingRemindersScreen when the two reminder screens became one Reminders screen; the
 * calls, their order and the merge over the stored blob are exactly what they were. A function here, not in the
 * screen, so the one place that schedules these two reminders has one home whatever screen drives it.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  scheduleMorningWeightNotification,
  scheduleEveningWeightReminder,
  scheduleCheckinReminder,
  scheduleMissedCheckinFollowups,
  cancelMorningNotification,
  cancelCheckinNotification,
  cancelEveningWeightReminder,
} from './index';
import { setPreference as setPrefRow } from './preferences';
import useAppStore from '../../store/useAppStore';

const NOTIF_PREFS_KEY = '@volyume_notification_prefs';

export async function applyCoachingReminders(prefs, permissionStatus, { userInitiated = false } = {}) {
  // Cancels and re-lays each coaching reminder ACCORDING TO THE USER'S
  // CHOICE. C14 job 4: both were previously forced on with no way off,
  // on the reasoning that the coach needs the inputs. That confused the
  // input with the prompt. Turning the reminder off does not stop the
  // user logging a weight or filling in a check-in, and Volyume must not
  // send a recurring optional notification a user has no way to stop.
  // The data the coach needs is unchanged; only the nudge is optional.
  //
  // Training reminders are independent and managed by NotificationSettings.
  //
  // Cancel ONLY the two notifications this screen owns (morning weight +
  // weekly check-in). Previously this called cancelAllNotifications(), which
  // wiped every scheduled notification laid elsewhere (cascade gates, trial
  // day-3, win-back, weekly coach-ready) until the next launch re-laid them,
  // the historic wipe-bug class NotificationSettingsScreen already fixed.
  // Each schedule* helper self-cancels its own ID too, so the explicit
  // cancels here only matter for the permission-not-granted case.
  // F-144 (LOC-876): off until the person has said yes; an unset value is off.
  const morningOn = prefs.morningEnabled === true;
  const checkinOn = prefs.checkinEnabled === true;
  await cancelMorningNotification();
  await cancelCheckinNotification();
  if (permissionStatus === 'granted') {
    if (morningOn) {
      // C14 lead ruling (D33): switching the reminder ON here is an
      // explicit, present-tense request, so it is honoured immediately
      // rather than held by the three-week inactivity stand-down. Every
      // other gate (ED flag, tier, quiet hours, permission) still applies.
      await scheduleMorningWeightNotification(
        prefs.morningHour, prefs.morningMinute, { userInitiated },
      );
      // Q1: evening weigh-in backstop rides the same toggle (self-gates on ED flag).
      await scheduleEveningWeightReminder(prefs.eveningHour ?? 19, prefs.eveningMinute ?? 30, { userInitiated });
    } else {
      // The backstop rides the same switch, as the screen copy says it does.
      await cancelEveningWeightReminder();
    }
    if (checkinOn) {
      await scheduleCheckinReminder(
        prefs.checkinDay, prefs.checkinHour, prefs.checkinMinute,
        { lastCheckinMs: prefs.lastCheckinMs ?? 0, minGapDays: 7 },
      );
    }
  }
  // Merge over the existing blob so keys this screen doesn't own
  // (missedCheckinEnabled, coachReady, training) survive a save here.
  let existing = {};
  try {
    const raw = await AsyncStorage.getItem(NOTIF_PREFS_KEY);
    if (raw) existing = JSON.parse(raw) ?? {};
  } catch (_) {}
  // eslint-disable-next-line global-require
  try { require('../sync').notePrefWrite(NOTIF_PREFS_KEY); } catch (_) {} // C6 S-2 (D97-23)
  await AsyncStorage.setItem(NOTIF_PREFS_KEY, JSON.stringify({
    ...existing,
    ...prefs,
    morningEnabled: morningOn,
    checkinEnabled: checkinOn,
  }));
  // Mirror into the per-category SQLite rows so the registry-driven sync
  // push (src/lib/sync/tables/notificationPreferences.js) has a fresh
  // row to ship to the cloud notification_preferences table (migration
  // 044). This is the LIVE and only writer for morning_weight /
  // weekly_checkin_reminder. NotificationSettingsScreen.applyNotifications
  // used to do this mirroring, but it was unreachable and left the cloud rows
  // frozen at whatever migrateFromLegacyBlob first back-filled; the mirror
  // moved here under D94-1 and the dead path was deleted under D95. Same
  // shape that path wrote.
  try {
    const userId = useAppStore.getState().user?.id;
    if (userId) {
      const morningTime =
        (prefs.morningHour ?? 8).toString().padStart(2, '0')
        + ':' + (prefs.morningMinute ?? 0).toString().padStart(2, '0');
      const dow = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'][prefs.checkinDay ?? 0];
      const checkinTime =
        (prefs.checkinHour ?? 18).toString().padStart(2, '0')
        + ':' + (prefs.checkinMinute ?? 0).toString().padStart(2, '0');
      await setPrefRow(userId, 'morning_weight', { enabled: morningOn, time_pref: morningTime });
      await setPrefRow(userId, 'weekly_checkin_reminder', {
        enabled: checkinOn,
        time_pref: `${dow}_${checkinTime}`,
      });
    }
  } catch (_) { /* tolerate; AsyncStorage write already succeeded */ }
  // OPP-C03: the check-in day/time may have changed, so re-lay the
  // missed-check-in follow-up pair against the freshly saved schedule
  // (the helper self-cancels its own pair and self-guards on tier,
  // toggle and ED flag).
  if (permissionStatus === 'granted') {
    try {
      await scheduleMissedCheckinFollowups(useAppStore.getState().user?.id ?? null);
    } catch (_) {}
  }
}
