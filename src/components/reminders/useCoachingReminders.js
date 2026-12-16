/**
 * useCoachingReminders - the state and handlers of the two coaching reminders (the morning weigh-in and the
 * weekly check-in) and their two follow-ups, for the one Reminders screen (F-039, LOC-1027).
 *
 * Moved out of CoachingRemindersScreen, which is gone: this screen's logic is what it was. Both reminders are real
 * on/off switches, off until the person says yes (F-144: drawn from the one authority, CATEGORY_PREFS); every change goes through
 * the one debounced `applyCoachingReminders` (src/lib/notifications/coachingReminderSchedule.js) so the schedule
 * and the stored choice cannot disagree. The new part is only that a time is a whole `{ hour, minute }` from a real
 * time picker (F-040), not an hour chip.
 *
 * Suppression is not decided here and not changed here: `weighInHeld` is the same fail-closed verdict the
 * scheduler reads (calmer coaching on, an open flag, a positive screening score), and the screen states no
 * reminder time while it holds.
 */
import { useEffect, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  scheduleMissedCheckinFollowups,
  cancelMissedCheckinFollowups,
  schedulePlannedMealConfirm,
  cancelPlannedMealConfirm,
} from '../../lib/notifications';
import { applyCoachingReminders } from '../../lib/notifications/coachingReminderSchedule';
import { setCategoryEnabled, CATEGORY_PREFS } from '../../lib/notifications/categoryPrefs';
import { CATEGORY } from '../../lib/notifications/categories';
import { shiftHourMinuteOutOfQuietHours } from '../../lib/notifications/quietHours';
import { computeNextCheckinFireDate } from '../../lib/notifications/nextCheckinDate';
import useAppStore from '../../store/useAppStore';

const NOTIF_PREFS_KEY = '@volyume_notification_prefs';

/**
 * @param {{ toast: { show: Function }, permissionStatus: string|null, quietHours: object|null }} args
 */
export default function useCoachingReminders({ toast, permissionStatus, quietHours }) {
  // Both coaching reminders are optional, and off until the person has said yes (F-144, LOC-876, LOC-1215). The
  // default comes from the one authority the schedulers read (CATEGORY_PREFS.defaultEnabled, false for both), so an
  // unset value is drawn off and a later time or day edit saves it off: the screen can never lay a weigh-in the
  // person did not ask for.
  const [morningEnabled, setMorningEnabled] = useState(CATEGORY_PREFS[CATEGORY.MORNING_WEIGHT].defaultEnabled === true);
  const [checkinEnabled, setCheckinEnabled] = useState(
    CATEGORY_PREFS[CATEGORY.WEEKLY_CHECKIN_REMINDER].defaultEnabled === true,
  );
  const [morningHour, setMorningHour] = useState(7);
  const [morningMinute, setMorningMinute] = useState(0);
  // PM-05 (D96): Sunday, matching the eight other readers of this preference (WeeklyCheckInScreen's gate,
  // scheduler.js, coachLedger, HomeScreen, YouScreen).
  const [checkinDay, setCheckinDay] = useState(0); // Sun
  const [checkinHour, setCheckinHour] = useState(18);
  const [checkinMinute, setCheckinMinute] = useState(0);
  const [lastCheckinMs, setLastCheckinMs] = useState(0);
  // OPP-C03: the missed-check-in follow-up pair. Optional (default on).
  const [missedEnabled, setMissedEnabled] = useState(true);
  const [plannedConfirmEnabled, setPlannedConfirmEnabled] = useState(true);
  // F-143: weigh-in reminders can be held back; the screen then states no reminder time. Fails closed.
  const [weighInHeld, setWeighInHeld] = useState(false);
  const debounceTimer = useRef(null);

  useEffect(() => {
    async function init() {
      try {
        const raw = await AsyncStorage.getItem(NOTIF_PREFS_KEY);
        if (raw) {
          const prefs = JSON.parse(raw);
          if (prefs.morningHour !== undefined) setMorningHour(prefs.morningHour);
          if (prefs.morningMinute !== undefined) setMorningMinute(prefs.morningMinute);
          if (prefs.checkinDay !== undefined) setCheckinDay(prefs.checkinDay);
          if (prefs.checkinHour !== undefined) setCheckinHour(prefs.checkinHour);
          if (prefs.checkinMinute !== undefined) setCheckinMinute(prefs.checkinMinute);
          if (prefs.missedCheckinEnabled !== undefined) setMissedEnabled(prefs.missedCheckinEnabled !== false);
          if (prefs.plannedMealConfirmEnabled !== undefined) setPlannedConfirmEnabled(prefs.plannedMealConfirmEnabled !== false);
          // F-144 (LOC-876): a stored reminder is on only when the person said yes.
          if (prefs.morningEnabled !== undefined) setMorningEnabled(prefs.morningEnabled === true);
          if (prefs.checkinEnabled !== undefined) setCheckinEnabled(prefs.checkinEnabled === true);
        }
      } catch (_) { /* defaults stand */ }

      try {
        // eslint-disable-next-line global-require
        const { getLatestCheckin } = require('../../lib/database');
        const userId = useAppStore.getState().user?.id;
        if (userId) {
          const latest = await getLatestCheckin(userId);
          if (latest?.weekStart) setLastCheckinMs(latest.weekStart);
        }
      } catch (_) { /* no last check-in to bump against */ }

      try {
        // eslint-disable-next-line global-require
        const { weightRemindersAllowedNow } = require('../../lib/safetyState');
        setWeighInHeld(!(await weightRemindersAllowedNow()));
      } catch (_) { setWeighInHeld(true); /* fail closed: state no time we may not send */ }
    }
    init();
  }, []);

  useEffect(() => () => {
    if (debounceTimer.current) clearTimeout(debounceTimer.current);
  }, []);

  function scheduleApply(next, { userInitiated = false } = {}) {
    if (debounceTimer.current) clearTimeout(debounceTimer.current);
    debounceTimer.current = setTimeout(async () => {
      try {
        await applyCoachingReminders({
          morningEnabled: next.morningEnabled ?? morningEnabled,
          checkinEnabled: next.checkinEnabled ?? checkinEnabled,
          morningHour: next.morningHour ?? morningHour,
          morningMinute: next.morningMinute ?? morningMinute,
          checkinDay: next.checkinDay ?? checkinDay,
          checkinHour: next.checkinHour ?? checkinHour,
          checkinMinute: next.checkinMinute ?? checkinMinute,
          lastCheckinMs,
        }, permissionStatus, { userInitiated });
        // F-143: ONE confirmation. The toast is it.
        toast.show('Reminder schedule saved', { variant: 'success' });
      } catch (_e) {
        toast.show('Could not save reminder', { variant: 'error' });
      }
    }, 400);
  }

  // C14 job 4: the real off switches go through the same debounced apply as the time pickers.
  function handleMorningToggle(value) {
    setMorningEnabled(value);
    // Switching it ON is an explicit request, so it is not held back by the three-week inactivity stand-down.
    scheduleApply({ morningEnabled: value }, { userInitiated: value });
  }

  function handleCheckinToggle(value) {
    setCheckinEnabled(value);
    scheduleApply({ checkinEnabled: value });
  }

  /** F-040: any time of day, to the minute. */
  function setMorningTime({ hour, minute }) {
    setMorningHour(hour);
    setMorningMinute(minute);
    scheduleApply({ morningHour: hour, morningMinute: minute });
  }

  function handleCheckinDay(day) {
    setCheckinDay(day);
    scheduleApply({ checkinDay: day });
  }

  /** F-040: any time of day, to the minute. */
  function setCheckinTime({ hour, minute }) {
    setCheckinHour(hour);
    setCheckinMinute(minute);
    scheduleApply({ checkinHour: hour, checkinMinute: minute });
  }

  async function handleMissedToggle(value) {
    setMissedEnabled(value);
    try {
      // C14 job 3: ONE write path (setCategoryEnabled merges over the blob and writes the projection row).
      const userId = useAppStore.getState().user?.id;
      await setCategoryEnabled(userId, CATEGORY.CHECKIN_MISSED, value);
      if (value) {
        await scheduleMissedCheckinFollowups(userId ?? null);
      } else {
        await cancelMissedCheckinFollowups();
      }
      toast.show(value ? 'Check-in follow-up on' : 'Check-in follow-up off', { variant: 'success' });
    } catch (_) {
      toast.show('Could not save that change', { variant: 'error' });
    }
  }

  async function handlePlannedConfirmToggle(value) {
    setPlannedConfirmEnabled(value);
    try {
      const userId = useAppStore.getState().user?.id;
      await setCategoryEnabled(userId, CATEGORY.PLANNED_MEAL_CONFIRM, value);
      if (value) {
        await schedulePlannedMealConfirm(userId ?? null);
      } else {
        await cancelPlannedMealConfirm();
      }
      toast.show(value ? 'Meal-plan reminder on' : 'Meal-plan reminder off', { variant: 'success' });
    } catch (_) {
      toast.show('Could not save that change', { variant: 'error' });
    }
  }

  // C5-P28-01 (D96): quiet hours silently shift an early weigh-in reminder; the screen states the time it arrives.
  const morningShift = quietHours
    ? shiftHourMinuteOutOfQuietHours(morningHour, morningMinute, quietHours)
    : { shifted: false };
  const nextFire = computeNextCheckinFireDate(checkinDay, checkinHour, checkinMinute, lastCheckinMs, 7);
  const lastFire = lastCheckinMs > 0 ? new Date(lastCheckinMs) : null;
  const gapDays = lastFire ? Math.round((nextFire.getTime() - lastFire.getTime()) / (24 * 60 * 60 * 1000)) : 0;
  const bumped = lastCheckinMs > 0 && gapDays > 7;

  return {
    morningEnabled, checkinEnabled, morningHour, morningMinute,
    checkinDay, checkinHour, checkinMinute, lastCheckinMs,
    missedEnabled, plannedConfirmEnabled, weighInHeld,
    morningShift, nextFire, bumped,
    handleMorningToggle, handleCheckinToggle, setMorningTime,
    handleCheckinDay, setCheckinTime, handleMissedToggle, handlePlannedConfirmToggle,
  };
}
