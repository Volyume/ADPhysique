/**
 * notifications/handler.js
 *
 * Foreground delivery handler for expo-notifications. The OS calls
 * handleNotification just before showing a notification while the
 * app is alive. We use that window to suppress notifications whose
 * action has already been completed today / this week (logged
 * weight, completed check-in, trained today, a meal logged in the
 * slot being prompted for). The point: don't
 * pester the user with "log your weight" 30 minutes after they
 * logged it.
 *
 * Call configureNotificationHandler once on app start.
 */

import * as Notifications from 'expo-notifications';

export function configureNotificationHandler() {
  Notifications.setNotificationHandler({
    handleNotification: async (notification) => {
      const dataType = notification?.request?.content?.data?.type;
      try {
        // A2: the end-of-rest alert exists for the LOCKED/backgrounded phone.
        // In the foreground the in-app timer row, beeps and haptics already
        // carry the moment, so showing it again would double-fire.
        if (dataType === 'rest_end') {
          return { shouldShowAlert: false, shouldShowBanner: false, shouldShowList: false, shouldPlaySound: false, shouldSetBadge: false };
        }
        // morning_weight now fires with sound (Q1), and the evening backstop is
        // a second daily weight prompt — so both stand down once the weight is
        // logged AND while the shared safety verdict says no: an open ED flag,
        // calm mode or a positive screening score (a loud/repeated weigh-in
        // prompt at a flagged user is the harm pattern; suppression here is
        // protection, it never weakens a floor or threshold). The verdict is
        // safetyState.weightRemindersAllowedNow, the same composition the schedulers
        // and the set-up offer ask, so a trigger laid before calm went on or a
        // flag opened never shows while the app is open.
        if ((dataType === 'morning_weight' || dataType === 'evening_weight')
            && (await _alreadyLoggedWeightToday() || await _weightRemindersWithheld())) {
          return { shouldShowAlert: false, shouldShowBanner: false, shouldShowList: false, shouldPlaySound: false, shouldSetBadge: false };
        }
        // Lane F6 (N-027): a coaching push laid before the pause (or on another device) stays silent while the
        // pause is in effect. Only these four coaching types; every safety withhold is untouched.
        if ((dataType === 'weekly_checkin' || dataType === 'checkin_missed'
            || dataType === 'weekly_coach_ready' || dataType === 'block_ready_to_review')
            && await _coachingPaused()) {
          return { shouldShowAlert: false, shouldShowBanner: false, shouldShowList: false, shouldPlaySound: false, shouldSetBadge: false };
        }
        if (dataType === 'weekly_checkin' && await _alreadyCheckedInThisWeek()) {
          return { shouldShowAlert: false, shouldShowBanner: false, shouldShowList: false, shouldPlaySound: false, shouldSetBadge: false };
        }
        if (dataType === 'training_reminder' && await _alreadyTrainedToday()) {
          return { shouldShowAlert: false, shouldShowBanner: false, shouldShowList: false, shouldPlaySound: false, shouldSetBadge: false };
        }
        // OPP-C03 follow-ups: stand down if the user has in fact checked in
        // recently (the episode resolved after the pair was laid), and stay
        // silent entirely under an open ED flag (suppression consumed here,
        // never altered).
        if (dataType === 'checkin_missed'
            && (await _checkedInRecently() || await _edFlagOpen())) {
          return { shouldShowAlert: false, shouldShowBanner: false, shouldShowList: false, shouldPlaySound: false, shouldSetBadge: false };
        }
        // Campaign 1 review BLOCKER 2 (ED-safety): meal-log reminders are
        // food-adjacent and must stay silent under an open ED flag - a
        // flag can open AFTER the daily trigger was laid, so the
        // schedule-time gate alone is not enough. Suppression consumed
        // here, never altered.
        if (dataType === 'meal_log_reminder' && await _edFlagOpen()) {
          return { shouldShowAlert: false, shouldShowBanner: false, shouldShowList: false, shouldPlaySound: false, shouldSetBadge: false };
        }
        // D228 item 4 (founder, 2026-10-15): the planned-meal confirm is a
        // food push laid for 20:00 that had no delivery gate, so a flag
        // raised after it was laid still reached a flagged person in the
        // foreground. Same fail-closed read, suppression consumed here.
        if (dataType === 'planned_meal_confirm' && await _edFlagOpen()) {
          return { shouldShowAlert: false, shouldShowBanner: false, shouldShowList: false, shouldPlaySound: false, shouldSetBadge: false };
        }
        // D215 (founder order 2026-10-02): a meal reminder for a slot the
        // person has already logged today stands down, as the weigh-in prompt
        // does once the weight is in. The ED branch above is unchanged and
        // still runs first.
        if (dataType === 'meal_log_reminder'
            && await _mealLoggedToday(notification?.request?.content?.data?.slot)) {
          return { shouldShowAlert: false, shouldShowBanner: false, shouldShowList: false, shouldPlaySound: false, shouldSetBadge: false };
        }
        // S6: the activation nudge stands down if the user has progressed past
        // the stage it was laid for (they trained since), or an ED flag has
        // opened — schedule-time state can go stale before delivery. Suppression
        // is consumed here, never altered.
        if (dataType === 'activation_nudge'
            && (await _activationStagePassed(notification?.request?.content?.data?.stage) || await _edFlagOpen())) {
          return { shouldShowAlert: false, shouldShowBanner: false, shouldShowList: false, shouldPlaySound: false, shouldSetBadge: false };
        }
      } catch (_) {
        // Fall through to showing the notification on any DB error.
      }
      return {
        shouldShowAlert: true,
        // iOS audit (2026-07-13): shouldShowAlert alone is the deprecated
        // legacy key -- iOS 14+ needs shouldShowBanner/shouldShowList or the
        // foreground banner silently never shows (Android still honours the
        // legacy key, which is why only iOS went quiet).
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: false,
        shouldSetBadge: false,
      };
    },
  });
}

async function _alreadyLoggedWeightToday() {
  try {
    // eslint-disable-next-line global-require
    const { getMorningWeightToday } = require('../database');
    // eslint-disable-next-line global-require
    const useAppStore = require('../../store/useAppStore').default;
    const uid = useAppStore.getState().user?.id;
    if (!uid) return false;
    const entry = await getMorningWeightToday(uid);
    return !!entry?.weightKg;
  } catch (_) { return false; }
}

async function _alreadyCheckedInThisWeek() {
  try {
    // eslint-disable-next-line global-require
    const { getLatestCheckin } = require('../database');
    // eslint-disable-next-line global-require
    const useAppStore = require('../../store/useAppStore').default;
    const uid = useAppStore.getState().user?.id;
    if (!uid) return false;
    // NOTIF-3: anchor the week on the LOCAL Monday, matching _alreadyTrainedToday
    // and the rest of the app. The old UTC anchor disagreed with the local
    // day/week used everywhere else, so suppression fired for the wrong week
    // for users not at UTC+0.
    const d = new Date();
    const daysFromMon = d.getDay() === 0 ? 6 : d.getDay() - 1;
    const monMs = new Date(d.getFullYear(), d.getMonth(), d.getDate() - daysFromMon).getTime();
    const ci = await getLatestCheckin(uid, monMs);
    // A row can exist from a completed workout (which contributes only
    // sleep_quality), so bare presence is not "checked in". A real weekly
    // check-in always sets an energy score, so gate on that, otherwise the
    // reminder is wrongly suppressed for a user who trained but never checked in.
    return !!(ci && ci.energyScore != null);
  } catch (_) { return false; }
}

// A real check-in (energy score present, same rule as the reminder skip) in
// the last 72 hours means the missed-check-in episode the follow-up was laid
// for has been resolved; the push must not pester them.
async function _checkedInRecently() {
  try {
    // eslint-disable-next-line global-require
    const { getLatestCheckin } = require('../database');
    // eslint-disable-next-line global-require
    const useAppStore = require('../../store/useAppStore').default;
    const uid = useAppStore.getState().user?.id;
    if (!uid) return false;
    const ci = await getLatestCheckin(uid);
    if (!ci || ci.energyScore == null) return false;
    const madeAt = ci.createdAt ?? ci.weekStart ?? 0;
    return madeAt >= Date.now() - 72 * 60 * 60 * 1000;
  } catch (_) { return false; }
}

// Lane F6: is "Pause coaching" in effect? Cheap with no pause set; any failure answers false (never silence a push
// on a state that could not be read).
async function _coachingPaused() {
  try {
    // eslint-disable-next-line global-require
    const state = require('../../store/useAppStore').default.getState();
    if (!state?.userProfile?.coachingPausedAt) return false;
    // eslint-disable-next-line global-require
    const { isCoachingPausedNow } = require('../coachingPauseState');
    return await isCoachingPausedNow(state.userProfile, state.user?.id);
  } catch (_) { return false; }
}

async function _edFlagOpen() {
  try {
    // eslint-disable-next-line global-require
    const { getOpenEdPatternFlag } = require('../database');
    // eslint-disable-next-line global-require
    const useAppStore = require('../../store/useAppStore').default;
    const uid = useAppStore.getState().user?.id;
    if (!uid) return false;
    return !!(await getOpenEdPatternFlag(uid));
  } catch (_) {
    // ED-safety, fail CLOSED: a transient flag read error must SUPPRESS the
    // weight/checkin/nudge delivery, never fall through to showing it at a
    // possibly-flagged user. Treat a read failure as flag-open.
    return true;
  }
}

// The shared weigh-in verdict (safetyState.weightRemindersAllowedNow), inverted.
// Fails CLOSED: any throw withholds the prompt.
async function _weightRemindersWithheld() {
  try {
    // eslint-disable-next-line global-require
    const { weightRemindersAllowedNow } = require('../safetyState');
    return !(await weightRemindersAllowedNow());
  } catch (_) {
    return true;
  }
}

async function _alreadyTrainedToday() {
  try {
    // eslint-disable-next-line global-require
    const { getAllWorkouts } = require('../database');
    // eslint-disable-next-line global-require
    const useAppStore = require('../../store/useAppStore').default;
    const uid = useAppStore.getState().user?.id;
    if (!uid) return false;
    const all = await getAllWorkouts(uid);
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    return all.some(w => w.isCompleted && w.startedAt >= todayStart.getTime());
  } catch (_) { return false; }
}

// D215: the one "logged in this slot today" read, shared with the meal
// scheduler's lay-time skip (standDown.js). Fails open to "not logged".
async function _mealLoggedToday(slot) {
  try {
    // eslint-disable-next-line global-require
    const { isMealSatisfiedToday } = require('./standDown');
    return await isMealSatisfiedToday(slot);
  } catch (_) { return false; }
}

// S6: has the user progressed past the stage this activation nudge was laid
// for? A cold_start (0 sessions) is stale once they have 1; stalled_1 once they
// have 2; stalled_2 once they have 3. Counts only, no body data.
async function _activationStagePassed(stage) {
  try {
    // eslint-disable-next-line global-require
    const { NUDGE_STAGE } = require('../activationNudge');
    const stageThreshold = {
      [NUDGE_STAGE.COLD_START]: 0,
      [NUDGE_STAGE.STALLED_1]: 1,
      [NUDGE_STAGE.STALLED_2]: 2,
    };
    const threshold = stageThreshold[stage];
    if (threshold == null) return false; // unknown stage: do not suppress
    // eslint-disable-next-line global-require
    const { getAllWorkouts } = require('../database');
    // eslint-disable-next-line global-require
    const useAppStore = require('../../store/useAppStore').default;
    const uid = useAppStore.getState().user?.id;
    if (!uid) return false;
    const all = await getAllWorkouts(uid);
    const completed = all.filter(w => w.isCompleted).length;
    return completed > threshold;
  } catch (_) { return false; }
}
