import useReturnToTab from '../hooks/useReturnToTab';
import { useState, useEffect, useRef, Children } from 'react';
import DisclosedText from '../components/DisclosedText';
import { appAlert } from '../components/AppAlert';
import { View, StyleSheet, Linking, Platform } from 'react-native';
import Switch from '../components/Switch';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { spacing, withAlpha, alpha } from '../styles/theme';
import useTheme from '../hooks/useTheme';
import { requestNotificationPermissions, getNotificationPermissionStatus } from '../lib/notifications';
import ChipRow from '../components/ChipRow';
import useCoachingReminders from '../components/reminders/useCoachingReminders';
import { useReminderTimePicker } from '../components/reminders/ReminderTimePicker';
import { formatClock, formatNextFire } from '../lib/reminderClock';
import {
  scheduleTrainingReminders,
  cancelTrainingReminders,
  REMINDER_PREF_KEY,
  REMINDER_TIME_KEY,
  SCHEDULE_KEY,
} from '../lib/notifications/trainingReminders';
import {
  setPreference as setPrefRow,
  migrateFromLegacyBlob,
} from '../lib/notifications/preferences';
import { setCategoryEnabled, isCategoryEnabled, pushCategoryPrefsNow } from '../lib/notifications/categoryPrefs';
import { CATEGORY } from '../lib/notifications/categories';
import { scheduleMealReminders, scheduleActivationNudge, cancelActivationNudge, scheduleReturnNudge, cancelReturnNudge, MEAL_REMINDERS_KEY } from '../lib/notifications/scheduler';
import { restoreNotifications } from '../lib/notifications';
import {
  getQuietHours,
  setQuietHours,
  DEFAULT_QUIET_HOURS,
} from '../lib/notifications/quietHours';
import { getPreference } from '../lib/notifications/preferences';
import { setCommunityQuietHours } from '../lib/community';
import useAppStore from '../store/useAppStore';
import { SettingsPage, SectionHeader, SettingRow, settingsStyles as styles, useSettingsStyles } from '../components/SettingsPrimitives';
import { AttentionLine } from '../components/States';
import SettingsChoice from '../components/SettingsChoice';
import Type from '../components/Type';
import { useToast } from '../components/Toast';
import { ICON_MEANING } from '../lib/iconMeaning';
import { trackNow } from '../lib/telemetry/growth';

const NOTIF_PREFS_KEY = '@volyume_notification_prefs';

// Opt-in meal-log reminders (gap #4). Default OFF, convenience-only. Every reminder time on this screen is
// chosen with a real time picker (F-040), not from a preset list.
// Campaign 1 P0-5: the key constant now lives in the scheduler (its restore
// path reads it to re-lay reminders after the launch wipe); imported below.
const DEFAULT_MEAL_REMINDERS = [
  { id: 'breakfast', label: 'Breakfast', hour: 8, minute: 0, enabled: false },
  { id: 'lunch', label: 'Lunch', hour: 12, minute: 30, enabled: false },
  { id: 'dinner', label: 'Dinner', hour: 18, minute: 30, enabled: false },
];

// E2.2 (dossier C18): quiet hours had a setter but no settings UI. The window itself is enforced by every scheduler
// helper via quietHours.js; its two times are chosen with the same real time picker as every other reminder (F-040).

// Community quiet hours (community product audit `40-GAP-CLOSURE.md` §1, "Quiet hours" BUILD row).
const COMMUNITY_QUIET_HOURS_CATEGORY = 'community_quiet_hours';
const DEFAULT_COMMUNITY_QUIET_HOURS = Object.freeze({
  enabled: false, startHour: 22, startMinute: 0, endHour: 7, endMinute: 0,
});





// applyNotifications and its debounced scheduleApply wrapper lived here,
// unreachable since a half-finished refactor removed their handlers. Every
// responsibility they held has a live owner (D94-1, SETTINGS-OWNERSHIP.md
// ruling #3): applyCoachingReminders (src/lib/notifications/coachingReminderSchedule.js)
// re-lays the morning weight, evening backstop and weekly check-in reminders and
// writes both the blob and the SQLite rows, and persistTrainingPreference below
// owns the training_reminder mirror. Deleted under D95 (AUDIT-DEFERRED-TELEMETRY P3-1);
// the dead path also wrote the prefs blob WHOLESALE, so re-wiring it would
// have silently dropped every key it did not know about.

// Growth telemetry: a reminder category switched OFF. Mapping to the schema's
// categories: training reminder -> training; meal reminders -> meals; the three
// Community toggles -> community; the return and getting-started nudges -> other.
// The two coaching reminders (weigh-in, check-in) are reported by their own switches' telemetry, as they always
// were (growth.js), not here. Never blocks the toggle.
function trackReminderOff(category) {
  try { trackNow('reminders_turned_off', { category }); } catch (_) { /* telemetry never blocks */ }
}

/**
 * The one Reminders screen (F-039, F-040; owner-approved 11 Dec 2026, LOC-1027). Two screens used to split one
 * mental model, "Notifications" and "Coaching reminders", each pointing at the other, so a lifter wanting to stop
 * the 7 a.m. buzz had to guess where it lived. Now one screen, in the order a person thinks of them: Weigh-in,
 * Check-in, Training, Meals, Community, Quiet hours. Both route names open it ('NotificationSettings' and
 * 'CoachingReminders'), so every link, deep link and button that reached either still arrives; the route's
 * `section` param (weighin, checkin, training, meals, community, quiet) scrolls to a section.
 *
 * Every reminder time is chosen with a real time picker (src/components/reminders/ReminderTimePicker.js).
 * Nothing here decides whether a reminder may be sent: calm mode, an open ED flag and the screening verdict are
 * the scheduler's and safetyState's, and this screen only states what they hold (weighInHeld).
 */
export default function NotificationSettingsScreen({ navigation, route }) {
  // Opened across tabs with `returnToTab`: Back goes to the tab it was opened from.
  useReturnToTab(navigation, route);
  // Volyume is fully free (founder ruling): morning weight, weekly check-in
  // and meal reminders are coaching inputs available to everyone, same as
  // the general-utility training reminders. No tier read on this screen.
  // F-041: the page, the rows and the panel come from the shared Settings
  // primitives, which read the live theme themselves (useSettingsStyles), so
  // the screen carries no static colour island of its own.
  const live = useSettingsStyles();
  const toast = useToast();
  // F-282 (LOC-865): the Diary's "Set up reminders" opens this screen with `section: 'meals'`, and the screen scrolls
  // to that section once its place is known, instead of leaving the person at the top to find it. F-039 gives every
  // section the same: `section` is weighin, checkin, training, meals, community or quiet. No param: unchanged.
  const scrollRef = useRef(null);
  const [sectionY, setSectionY] = useState({});
  const wantedSection = route?.params?.section;
  useEffect(() => {
    const y = wantedSection ? sectionY[wantedSection] : null;
    if (y != null) scrollRef.current?.scrollTo?.({ y: Math.max(0, y - 8), animated: false });
  }, [wantedSection, sectionY]);
  const markSection = (key) => (e) => {
    const y = e.nativeEvent.layout.y;
    setSectionY((prev) => (prev[key] === y ? prev : { ...prev, [key]: y }));
  };
  // F-040: one real time picker for every time row on the screen.
  const timePicker = useReminderTimePicker();
  const [trainingEnabled, setTrainingEnabled] = useState(false);
  // S6: the early-activation nudge is tier-blind with its own one-tap disable.
  // Blob-backed (the source the scheduler reads); default on.
  const [activationNudgeEnabled, setActivationNudgeEnabled] = useState(true);
  // D142: the return nudge's own one-tap switch, blob-backed, default on.
  const [returnNudgeEnabled, setReturnNudgeEnabled] = useState(true);
  // SD-15: Community's two toggles, blob-backed, default on -- same shape as
  // the getting-started nudges above.
  const [communityFollowEnabled, setCommunityFollowEnabled] = useState(true);
  const [communityActivityEnabled, setCommunityActivityEnabled] = useState(true);
  // SD-21: the message toggle, same blob-backed shape, default on.
  const [communityMessageEnabled, setCommunityMessageEnabled] = useState(true);
  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(NOTIF_PREFS_KEY);
        const blob = raw ? (JSON.parse(raw) ?? {}) : {};
        setActivationNudgeEnabled(blob.activationNudgeEnabled !== false);
        setReturnNudgeEnabled(blob.returnNudgeEnabled !== false);
        setCommunityFollowEnabled(blob.communityFollowEnabled !== false);
        setCommunityActivityEnabled(blob.communityActivityEnabled !== false);
        setCommunityMessageEnabled(blob.communityMessageEnabled !== false);
      } catch (_) { /* default on */ }
    })();
  }, []);
  const [trainingHour, setTrainingHour] = useState(8);
  const [trainingMinute, setTrainingMinute] = useState(0);
  // FM-02 / C5-P18-05 (D96): null while unread, false when no habit-derived
  // schedule exists yet (so nothing can fire), true once one does. Read-only:
  // this decides one sentence of copy, never what is scheduled.
  const [trainingScheduleReady, setTrainingScheduleReady] = useState(null);
  useEffect(() => {
    let cancelled = false;
    AsyncStorage.getItem(SCHEDULE_KEY)
      .then((raw) => {
        if (cancelled) return;
        let days = [];
        try { days = JSON.parse(raw)?.days ?? []; } catch (_) { days = []; }
        setTrainingScheduleReady(Array.isArray(days) && days.length > 0);
      })
      .catch(() => { if (!cancelled) setTrainingScheduleReady(null); });
    return () => { cancelled = true; };
  }, []);
  const [mealReminders, setMealReminders] = useState(DEFAULT_MEAL_REMINDERS);
  const [permissionStatus, setPermissionStatus] = useState(null);

  // Load saved prefs on mount and request permissions.
  //
  // Read order: SQLite mirror first (synced cross-device via
  // notification_preferences migration 044), then fall back to the
  // legacy AsyncStorage blob if SQLite is empty (fresh install or
  // install that pre-dates migration 044). When the legacy blob is
  // the source, migrateFromLegacyBlob seeds the SQLite mirror so the
  // next sync push has rows to ship. Codex re-audit 2026-05-26
  // finding #2: fresh devices that pulled cloud prefs into SQLite
  // were still rendering AsyncStorage defaults.
  useEffect(() => {
    async function init() {
      const userId = useAppStore.getState().user?.id;
      // Try SQLite mirror first
      const sqliteCategories = new Set();
      let fallbackTrainingEnabled = null;
      let fallbackTrainingHour = 8;
      let fallbackTrainingMinute = 0;
      let hasFallbackTraining = false;
      if (userId) {
        try {
          // eslint-disable-next-line global-require
          const { getAllPreferences } = require('../lib/notifications/preferences');
          const rows = await getAllPreferences(userId);
          if (rows.length > 0) {
            for (const r of rows) {
              sqliteCategories.add(r.category);
              if (r.category === 'training_reminder') {
                setTrainingEnabled(!!r.enabled);
                if (typeof r.time_pref === 'string' && r.time_pref.includes(':')) {
                  const [h, m] = r.time_pref.split(':').map(n => parseInt(n, 10));
                  if (Number.isFinite(h)) setTrainingHour(h);
                  if (Number.isFinite(m)) setTrainingMinute(m);
                }
              }
            }
          }
        } catch (_) { /* fall through to AsyncStorage */ }
      }

      try {
        const raw = await AsyncStorage.getItem(NOTIF_PREFS_KEY);
        if (raw) {
          const prefs = JSON.parse(raw);
          // Apply legacy AsyncStorage values only when SQLite was
          // missing that category. Otherwise SQLite wins (it is the
          // synced source).
          if (!sqliteCategories.has('training_reminder')) {
            if (prefs.trainingEnabled !== undefined) {
              fallbackTrainingEnabled = !!prefs.trainingEnabled;
              hasFallbackTraining = true;
              setTrainingEnabled(prefs.trainingEnabled);
            }
            if (prefs.trainingHour !== undefined) {
              fallbackTrainingHour = prefs.trainingHour;
              hasFallbackTraining = true;
              setTrainingHour(prefs.trainingHour);
            }
            if (prefs.trainingMinute !== undefined) {
              fallbackTrainingMinute = prefs.trainingMinute;
              hasFallbackTraining = true;
              setTrainingMinute(prefs.trainingMinute);
            }
          }
          // One-shot back-fill into the SQLite mirror so existing
          // installs that pre-date migration 044 get their prefs
          // into the per-category rows the sync push expects. Safe
          // to call on every mount: setPreference is an UPSERT and
          // migrateFromLegacyBlob skips rows that already exist in
          // SQLite, so a more-recent SQLite write is never stamped
          // with the older AsyncStorage value. Codex re-audit
          // 2026-05-26 F6.
          try {
            const userId = useAppStore.getState().user?.id;
            if (userId) await migrateFromLegacyBlob(userId, prefs);
          } catch (_) { /* tolerate; AsyncStorage read still succeeded */ }
        }
      } catch (_) {}

      if (!sqliteCategories.has('training_reminder')) {
        let legacyTrainingEnabled = fallbackTrainingEnabled;
        let legacyTrainingHour = fallbackTrainingHour;
        let legacyTrainingMinute = fallbackTrainingMinute;
        let hasLegacyTraining = hasFallbackTraining;

        try {
          const trainingEnabledRaw = await AsyncStorage.getItem(REMINDER_PREF_KEY);
          if (trainingEnabledRaw !== null) {
            legacyTrainingEnabled = trainingEnabledRaw === 'true';
            hasLegacyTraining = true;
            setTrainingEnabled(legacyTrainingEnabled);
          }
        } catch (_) {}

        try {
          const trainingTimeRaw = await AsyncStorage.getItem(REMINDER_TIME_KEY);
          if (trainingTimeRaw) {
            const { hour, minute } = JSON.parse(trainingTimeRaw);
            if (typeof hour === 'number') {
              legacyTrainingHour = hour;
              hasLegacyTraining = true;
              setTrainingHour(hour);
            }
            if (typeof minute === 'number') {
              legacyTrainingMinute = minute;
              hasLegacyTraining = true;
              setTrainingMinute(minute);
            }
          }
        } catch (_) {}

        if (userId && hasLegacyTraining) {
          try {
            await setPrefRow(userId, 'training_reminder', {
              enabled: legacyTrainingEnabled ?? false,
              time_pref: `${String(legacyTrainingHour).padStart(2, '0')}:${String(legacyTrainingMinute).padStart(2, '0')}`,
            });
          } catch (_) {}
        }
      }

      // C5-P27-01 (D96): a mount-time STATUS read, never a prompt.
      // requestNotificationPermissions() returns early only when the status is
      // already granted and otherwise shows the OS dialog, so a Free user who
      // opened this screen just to look met "Allow Volyume to send you
      // notifications?" before touching a control, with nothing on screen
      // explaining why. permissions.js exports the non-prompting sibling for
      // exactly this (ProSetupCompleteScreen already uses it). Every
      // user-action path below still prompts as it did: the meal toggle
      // requests on switch-on, and the training toggle still refuses politely
      // when permission is absent.
      // C14 job 3: last word on the training toggle goes to the ONE
      // authority, after the legacy reads above have had their chance to
      // seed the time. This screen used to let the per-category SQLite row
      // decide, while the scheduler decided from a different key, so the
      // switch could read OFF while reminders kept arriving. Whatever this
      // shows is now exactly what scheduleTrainingReminders will do.
      try {
        setTrainingEnabled(await isCategoryEnabled(CATEGORY.TRAINING_REMINDER));
      } catch (_) { /* leave the value the reads above produced */ }

      try {
        const status = await getNotificationPermissionStatus();
        setPermissionStatus(status);
      } catch (_) {
        setPermissionStatus('denied');
      }
    }
    init();
  }, []);

  // The blob keys this screen writes beside the training reminder. The two coaching reminders' values come from
  // their own hook (they were once read here from a different source and written back, so a training save could
  // overwrite them with this screen's stale copy).
  function getPrefs({
    te = trainingEnabled,
    th = trainingHour,
    tm = trainingMinute,
  } = {}) {
    return {
      morningEnabled: coaching.morningEnabled,
      morningHour: coaching.morningHour,
      morningMinute: coaching.morningMinute,
      checkinEnabled: coaching.checkinEnabled,
      checkinDay: coaching.checkinDay,
      checkinHour: coaching.checkinHour,
      checkinMinute: coaching.checkinMinute,
      trainingEnabled: te,
      trainingHour: th,
      trainingMinute: tm,
      lastCheckinMs: coaching.lastCheckinMs,
    };
  }

  // C14 job 3: ONE write path. setCategoryEnabled owns the authority (the
  // prefs blob), the legacy '@volyume_reminder_enabled_v1' mirror and the
  // per-category projection row, so a save can no longer land in two of
  // the three and leave them disagreeing. It merges over the existing
  // blob, so keys this screen does not own (missedCheckinEnabled from
  // Coaching reminders, coachReady) still survive a training save.
  async function persistTrainingPreference(nextPrefs) {
    try {
      const userId = useAppStore.getState().user?.id;
      const trainingTime =
        (nextPrefs.trainingHour ?? 8).toString().padStart(2, '0')
        + ':' + (nextPrefs.trainingMinute ?? 0).toString().padStart(2, '0');
      await setCategoryEnabled(userId, CATEGORY.TRAINING_REMINDER, !!nextPrefs.trainingEnabled, {
        timePref: trainingTime,
        extraBlob: nextPrefs,
      });
    } catch (_) {}
  }

  async function handleTrainingToggle(value) {
    if (!value) trackReminderOff('training');
    if (value && permissionStatus !== 'granted') {
      // UX audit D3: never asked yet means ask now, as the meal switches do.
      // Ask whatever the mount-time read said: Android reports 'denied' for a
      // phone that was never asked. A real refusal shows no dialog and comes
      // straight back as 'denied'.
      const status = await requestNotificationPermissions().catch(() => 'denied');
      setPermissionStatus(status);
      if (status !== 'granted') {
        appAlert(
          'Notifications disabled',
          'You\'ll need to enable notifications in your device settings first.',
          [
            { text: 'Not now', style: 'cancel' },
            { text: 'Open Settings', onPress: () => Linking.openSettings() },
          ],
        );
        return;
      }
    }
    const nextPrefs = getPrefs({ te: value });
    setTrainingEnabled(value);
    try {
      // C14 job 3: the legacy key is written by persistTrainingPreference
      // now, alongside the authority and the projection, so this no longer
      // writes it separately and cannot half-apply the change.
      await persistTrainingPreference(nextPrefs);
      if (value) {
        await scheduleTrainingReminders();
      } else {
        await cancelTrainingReminders();
      }
    } catch (_) {}
  }

  // D142: same shape as the activation-nudge toggle below.
  async function handleReturnNudgeToggle(value) {
    if (!value) trackReminderOff('other');
    setReturnNudgeEnabled(value);
    try {
      const userId = useAppStore.getState().user?.id;
      await setCategoryEnabled(userId, CATEGORY.RETURN_NUDGE, value);
      if (value) {
        await scheduleReturnNudge(userId ?? null, { force: true });
      } else {
        await cancelReturnNudge();
      }
    } catch (e) {
      // eslint-disable-next-line global-require
      try { require('../lib/errorLog').logError('NotificationSettings.returnNudgeToggle', e, { value }); } catch (_) {}
      setReturnNudgeEnabled(!value);
    }
  }

  async function handleActivationNudgeToggle(value) {
    if (!value) trackReminderOff('other');
    setActivationNudgeEnabled(value);
    try {
      // C14 job 3: setCategoryEnabled merges over the existing blob, so
      // the other schedule keys survive the toggle without this screen
      // doing its own read-modify-write. The scheduler still reads
      // activationNudgeEnabled from that blob.
      const userId = useAppStore.getState().user?.id;
      await setCategoryEnabled(userId, CATEGORY.ACTIVATION_NUDGE, value);
      if (value) {
        await scheduleActivationNudge(userId ?? null);
      } else {
        await cancelActivationNudge();
      }
    } catch (_) {}
  }

  // SD-15: Community follows/activity have no local schedule to lay or
  // cancel -- the community-notify Edge Function sends them off a live
  // follow/reaction/comment event and reads the projection
  // row at that moment. So there is no schedule/cancel call here, only
  // the one authority write plus an immediate projection push so an
  // opt-out takes effect before the next ordinary sync.
  async function handleCommunityFollowToggle(value) {
    if (!value) trackReminderOff('community');
    setCommunityFollowEnabled(value);
    try {
      const userId = useAppStore.getState().user?.id;
      await setCategoryEnabled(userId, CATEGORY.COMMUNITY_FOLLOW, value);
      await pushCategoryPrefsNow(userId);
      toast.show(value ? 'Community follows on' : 'Community follows off', { variant: 'success' });
    } catch (_) {
      toast.show('Could not save that change', { variant: 'error' });
    }
  }

  async function handleCommunityActivityToggle(value) {
    if (!value) trackReminderOff('community');
    setCommunityActivityEnabled(value);
    try {
      const userId = useAppStore.getState().user?.id;
      await setCategoryEnabled(userId, CATEGORY.COMMUNITY_ACTIVITY, value);
      await pushCategoryPrefsNow(userId);
      toast.show(value ? 'Community activity on' : 'Community activity off', { variant: 'success' });
    } catch (_) {
      toast.show('Could not save that change', { variant: 'error' });
    }
  }

  // SD-21: same no-schedule shape as the two toggles above -- messages are
  // sent by community-notify off a live event, and the projection is what it
  // reads before delivering.
  async function handleCommunityMessageToggle(value) {
    if (!value) trackReminderOff('community');
    setCommunityMessageEnabled(value);
    try {
      const userId = useAppStore.getState().user?.id;
      await setCategoryEnabled(userId, CATEGORY.COMMUNITY_MESSAGE, value);
      await pushCategoryPrefsNow(userId);
      toast.show(value ? 'Community messages on' : 'Community messages off', { variant: 'success' });
    } catch (_) {
      toast.show('Could not save that change', { variant: 'error' });
    }
  }

  // F-040: any time, to the minute (it was nine presets, 06:00 to 20:00).
  function handleTrainingTimePick() {
    timePicker.open({
      title: 'What time should the training reminder arrive?',
      hour: trainingHour,
      minute: trainingMinute,
      onPick: async ({ hour: h, minute: m }) => {
        const nextPrefs = getPrefs({ th: h, tm: m });
        setTrainingHour(h);
        setTrainingMinute(m);
        try {
          await AsyncStorage.setItem(REMINDER_TIME_KEY, JSON.stringify({ hour: h, minute: m }));
          await persistTrainingPreference(nextPrefs);
          if (trainingEnabled) {
            await scheduleTrainingReminders();
          }
        } catch (_) {}
      },
    });
  }

  // Load saved meal reminders on mount (default OFF).
  useEffect(() => {
    AsyncStorage.getItem(MEAL_REMINDERS_KEY).then((raw) => {
      if (!raw) return;
      try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length) setMealReminders(parsed);
      } catch (_) { /* keep defaults */ }
    }).catch(() => {});
  }, []);

  // Quiet hours (E2.2).
  const [quietHours, setQuietHoursState] = useState(DEFAULT_QUIET_HOURS);
  useEffect(() => {
    getQuietHours().then(setQuietHoursState).catch(() => {});
  }, []);

  // The two coaching reminders (weigh-in, check-in) and their follow-ups, moved here from the old Coaching
  // reminders screen (F-039): the same state, the same one debounced apply.
  const coaching = useCoachingReminders({ toast, permissionStatus, quietHours });

  // Community quiet hours (40-GAP-CLOSURE.md §1, "Quiet hours"): off by
  // default, stored as a row in the existing local notification
  // preferences store (same shape every other category here uses) and
  // projected to the server via `community_set_quiet_hours` -- the
  // device-local window Volyume already enforces is invisible to an Edge
  // Function, and this is what lets a Community push see it (SD-15a).
  const [communityQuietHours, setCommunityQuietHoursState] = useState(DEFAULT_COMMUNITY_QUIET_HOURS);
  useEffect(() => {
    const userId = useAppStore.getState().user?.id;
    if (!userId) return;
    getPreference(userId, COMMUNITY_QUIET_HOURS_CATEGORY).then((row) => {
      if (!row) return;
      try {
        const parsed = row.time_pref ? JSON.parse(row.time_pref) : {};
        setCommunityQuietHoursState({ ...DEFAULT_COMMUNITY_QUIET_HOURS, ...parsed, enabled: !!row.enabled });
      } catch (_) { /* keep the default */ }
    }).catch(() => {});
  }, []);

  async function persistCommunityQuietHours(patch) {
    const next = { ...communityQuietHours, ...patch };
    setCommunityQuietHoursState(next);
    const userId = useAppStore.getState().user?.id;
    if (!userId) return;
    try {
      await setPrefRow(userId, COMMUNITY_QUIET_HOURS_CATEGORY, {
        enabled: next.enabled,
        time_pref: JSON.stringify({
          startHour: next.startHour, startMinute: next.startMinute,
          endHour: next.endHour, endMinute: next.endMinute,
        }),
      });
    } catch (_) { /* the toggle still applies on device */ }
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      await setCommunityQuietHours(
        next.enabled ? next.startHour * 60 + next.startMinute : null,
        next.enabled ? next.endHour * 60 + next.endMinute : null,
        tz,
      );
    } catch (_) { /* best effort: a failed push is retried on the next change */ }
  }

  function pickCommunityQuietTime(edge) {
    const isStart = edge === 'start';
    timePicker.open({
      title: isStart ? 'When do Community quiet hours start?' : 'When do Community quiet hours end?',
      hour: isStart ? communityQuietHours.startHour : communityQuietHours.endHour,
      minute: isStart ? communityQuietHours.startMinute : communityQuietHours.endMinute,
      onPick: ({ hour: nh, minute: nm }) => persistCommunityQuietHours(isStart
        ? { startHour: nh, startMinute: nm }
        : { endHour: nh, endMinute: nm }),
    });
  }

  // Persist the window, then re-lay everything already scheduled so existing
  // reminders are recomputed against the NEW window rather than the one they
  // were laid under. restoreNotifications covers the scheduler-owned prompts
  // (tier-gated inside, E10-F4); training and meal reminders re-lay through
  // their own helpers. All best-effort: the saved window itself governs every
  // future schedule regardless.
  async function persistQuietHours(patch) {
    const next = { ...quietHours, ...patch };
    setQuietHoursState(next);
    try { await setQuietHours(next); } catch (_) { return; }
    try {
      const raw = await AsyncStorage.getItem(NOTIF_PREFS_KEY);
      if (raw) {
        const userId = useAppStore.getState().user?.id ?? null;
        await restoreNotifications(JSON.parse(raw), userId);
      }
      if (trainingEnabled) await scheduleTrainingReminders();
      if (mealReminders.some((r) => r.enabled)) await scheduleMealReminders(mealReminders);
    } catch (_) { /* window applies to all future schedules regardless */ }
  }

  function pickQuietTime(edge) {
    const isStart = edge === 'start';
    timePicker.open({
      title: isStart ? 'When do quiet hours start?' : 'When do quiet hours end?',
      hour: isStart ? quietHours.startHour : quietHours.endHour,
      minute: isStart ? quietHours.startMinute : quietHours.endMinute,
      onPick: ({ hour: nh, minute: nm }) => persistQuietHours(isStart
        ? { startHour: nh, startMinute: nm }
        : { endHour: nh, endMinute: nm }),
    });
  }

  async function persistMealReminders(next) {
    setMealReminders(next);
    try { await AsyncStorage.setItem(MEAL_REMINDERS_KEY, JSON.stringify(next)); } catch (_) {}
    if (permissionStatus === 'granted') {
      try { await scheduleMealReminders(next); } catch (_) {}
    }
  }

  function toggleMealReminder(id, value) {
    if (!value) trackReminderOff('meals');
    const next = mealReminders.map((r) => (r.id === id ? { ...r, enabled: value } : r));
    if (value && permissionStatus !== 'granted') {
      requestNotificationPermissions().then((status) => {
        setPermissionStatus(status);
        persistMealReminders(next);
      }).catch(() => persistMealReminders(next));
      return;
    }
    persistMealReminders(next);
  }

  function pickMealReminderTime(id) {
    const r = mealReminders.find((x) => x.id === id);
    if (!r) return;
    timePicker.open({
      title: `What time should the ${r.label.toLowerCase()} reminder arrive?`,
      hour: r.hour,
      minute: r.minute,
      onPick: ({ hour: h, minute: m }) => {
        persistMealReminders(mealReminders.map((x) => (x.id === id ? { ...x, hour: h, minute: m } : x)));
      },
    });
  }

  function askPermission() {
    requestNotificationPermissions()
      .then((status) => setPermissionStatus(status))
      .catch(() => setPermissionStatus('denied'));
  }

  const clock = (h, m) => formatClock(h, m);
  const weighInTime = clock(coaching.morningHour, coaching.morningMinute);
  const sec = (key) => ({ onLayout: markSection(key) });

  return (
    <SettingsPage title="Reminders" scrollRef={scrollRef}>
      {/* Permission banner. F8 (discoverability audit 2026-08-10): "enable
          them in your device settings" had no way to get there. Mirrors the
          camera-flow pattern already shipped (ScanBarcodeScreen.js,
          ScanLabelScreen.js) -- Linking.openSettings() as an explicit
          tap-through, not just an instruction. F-041: the shared attention
          line, the words carry the meaning (no warning-coloured text). */}
      {permissionStatus === 'denied' && (
        <AttentionLine panel actionLabel="Open Settings" onAction={() => Linking.openSettings()}>
          Notifications are currently disabled. Enable them in your device settings to use these features.
        </AttentionLine>
      )}
      {/* F-039: the old Coaching reminders screen asked for permission on opening, the one place a person who had
          not yet been asked could grant it. This screen only reads the status on opening (C5-P27-01), so that
          grant is now an explicit tap here, never a surprise dialog. */}
      {permissionStatus === 'undetermined' && (
        <AttentionLine panel actionLabel="Allow notifications" onAction={askPermission}>
          Volyume has not been allowed to send reminders yet. Allow notifications for these reminders to arrive.
        </AttentionLine>
      )}

      {/* Weigh-in (moved here from Coaching reminders, F-039). Optional, off until the person says yes (F-144):
          turning it off stops the nudge, never the logging. */}
      <View {...sec('weighin')}><SectionHeader title="Weigh-in" /></View>
      <View style={[styles.section, live.section]}>
        <SettingRow
          icon="scale-outline"
          label="Morning weight reminder"
          showArrow={false}
          rightElement={(
            <ReminderSwitch
              value={coaching.morningEnabled}
              onValueChange={coaching.handleMorningToggle}
              accessibilityLabel="Morning weight reminder toggle"
            />
          )}
        />
        {coaching.morningEnabled && (
          <>
            {coaching.weighInHeld ? (
              <Type role="sub" accessibilityLiveRegion="polite" style={local.heldNote}>
                Weigh-in reminders are paused for now, so none will be sent. Your choices here are kept.
              </Type>
            ) : null}
            <SettingRow
              label="Reminder time"
              // F-143: while the reminder is held no time is stated; the row stays so the choice is still kept.
              value={coaching.weighInHeld ? undefined : weighInTime}
              onPress={() => timePicker.open({
                title: 'What time should the weigh-in reminder arrive?',
                hour: coaching.morningHour,
                minute: coaching.morningMinute,
                onPick: coaching.setMorningTime,
              })}
              accessibilityLabel="Set morning weight reminder time"
            />
            {coaching.morningShift.shifted && !coaching.weighInHeld ? (
              <Type role="sub" tone="muted" style={local.heldNote}>
                Quiet hours currently run to {formatClock(coaching.morningShift.hour, coaching.morningShift.minute)}, so a {weighInTime} reminder waits until then. You can change quiet hours below.
              </Type>
            ) : null}
          </>
        )}
        {/* C5-P28-03 (D96): the 19:30 backstop rides this same reminder and was named on no screen the user could reach. Disclosure
            only (the `also` text, behind the same "Show more"); what is scheduled, and its ED gates, are unchanged. */}
        {/* Design round 5 (X-034, Z-019, 2026-12-20): the note is short enough to show whole, backstop included, so this panel has no "Show more". */}
        <SectionNote>
          Weight shifts day to day. Three or more readings a week opens the weekly check-in. A quiet 7.30 pm backstop goes quiet once you log.
        </SectionNote>
      </View>
      {/* Check-in (moved here from Coaching reminders, F-039). */}
      <View {...sec('checkin')}><SectionHeader title="Check-in" /></View>
      <View style={[styles.section, live.section]}>
        <SettingRow
          icon={ICON_MEANING.reminders}
          label="Weekly check-in reminder"
          showArrow={false}
          rightElement={(
            <ReminderSwitch
              value={coaching.checkinEnabled}
              onValueChange={coaching.handleCheckinToggle}
              accessibilityLabel="Weekly check-in reminder toggle"
            />
          )}
        />
        {/* The day is kept whether or not a reminder is on (setup pre-chooses it since the founder ruling of 25 Dec 2026), so it can be changed either way. */}
        <SettingsChoice label="Day">
          {/* Design audit r13 R2/R8: seven equal chips on ONE line at 360 and 412 (two-letter labels, the full day name spoken); the row still breaks at large text. */}
          <ChipRow
            columns={7}
            fillLast
            chipStyle={local.dayChip}
            options={DAYS.map((d, i) => ({ value: i, label: d.slice(0, 2), accessibilityLabel: `Check-in day ${d}` }))}
            value={coaching.checkinDay}
            onChange={coaching.handleCheckinDay}
            accessibilityLabel="Check-in day"
          />
        </SettingsChoice>
        {coaching.checkinEnabled && (
          <SettingRow
            label="Reminder time"
            value={clock(coaching.checkinHour, coaching.checkinMinute)}
            onPress={() => timePicker.open({
              title: 'What time should the check-in reminder arrive?',
              hour: coaching.checkinHour,
              minute: coaching.checkinMinute,
              onPick: coaching.setCheckinTime,
            })}
            accessibilityLabel="Set check-in reminder time"
          />
        )}
        <SettingRow
          icon="hand-left-outline"
          label="Follow up if a check-in slips by"
          sub="A gentle nudge that evening, and one more two days later."
          showArrow={false}
          rightElement={(
            <ReminderSwitch
              value={coaching.missedEnabled}
              onValueChange={coaching.handleMissedToggle}
              accessibilityLabel="Check-in follow-up toggle"
            />
          )}
        />
        {coaching.checkinEnabled && coaching.lastCheckinMs > 0 ? (
          <Type role="detail" tone="muted" style={local.sectionNote}>
            {`Your next check-in will be ${formatNextFire(coaching.nextFire)}${coaching.bumped ? ', so your coach has a full week of fresh information to work from' : ''}.`}
          </Type>
        ) : null}
        <SectionNote>
          You can change the day any time. The next reminder comes at least 7 days after your last check-in.
        </SectionNote>
      </View>
      {/* Training, with the two gentle nudges about starting and coming back. */}
      <View {...sec('training')}><SectionHeader title="Training" /></View>
      <View style={[styles.section, live.section]}>
        {/* Helper text. FM-02 / C5-P18-05 (D96): the schedule is derived
            from at least two FULL weeks of logged sessions
            (trainingHabitSchedule.MIN_HISTORY_WEEKS), so a week-1 user could
            switch this on, pick a time, see a persistent "Reminder time"
            row and receive nothing for a fortnight with nothing on screen
            saying why. The warm-up is stated, in the same shape as the
            denied-permission line the meal reminders already carry. No
            behaviour change and no new state: the honest "nothing is
            scheduled yet" signal is the absence of a derived schedule.
            F-041: it is the row's own sub line, so no divider sits above it. */}
        <SettingRow
          icon="barbell-outline"
          label="Remind me to train"
          sub={trainingScheduleReady === false ? 'Pick the time. Starts once you have a couple of weeks of workouts.' : 'Pick the time. It follows the days you usually train.'}
          showArrow={false}
          rightElement={(
            <ReminderSwitch
              value={trainingEnabled}
              onValueChange={handleTrainingToggle}
              accessibilityLabel="Training reminder toggle"
            />
          )}
        />
        {trainingEnabled && (
          <SettingRow
            label="Reminder time"
            value={clock(trainingHour, trainingMinute)}
            onPress={handleTrainingTimePick}
            accessibilityLabel="Set reminder time"
          />
        )}
        {/* S6: the early-activation nudge (tier-blind). Its own one-tap disable. */}
        <SettingRow
          icon="rocket-outline"
          label="Getting-started nudges"
          sub="A gentle reminder in your first weeks if you have not trained yet."
          showArrow={false}
          rightElement={(
            <ReminderSwitch
              value={activationNudgeEnabled}
              onValueChange={handleActivationNudgeToggle}
              accessibilityLabel="Getting-started nudge toggle"
            />
          )}
        />
        {/* D142: the return nudge. One calm note after three weeks without
            opening the app; never repeated, never under calm mode or an
            open wellbeing flag. */}
        <SettingRow
          icon="leaf-outline"
          label="Welcome-back note"
          sub="One calm note after three weeks away. Never more than one."
          showArrow={false}
          rightElement={(
            <ReminderSwitch
              value={returnNudgeEnabled}
              onValueChange={handleReturnNudgeToggle}
              accessibilityLabel="Welcome-back note toggle"
            />
          )}
        />
      </View>

      {/* Meal-log reminders (opt-in, gap #4): convenience-only, never a
          streak. Volyume is fully free (founder ruling), so this is
          available to everyone; the diary it points at carries no tier
          gate either. */}
      <View {...sec('meals')}><SectionHeader title="Meals" /></View>
      <View style={[styles.section, live.section]}>
        {mealReminders.map((r) => (
          <View key={r.id}>
            <SettingRow
              icon="restaurant-outline"
              label={r.label}
              showArrow={false}
              rightElement={(
                <ReminderSwitch
                  value={r.enabled}
                  onValueChange={(v) => toggleMealReminder(r.id, v)}
                  accessibilityLabel={`${r.label} reminder toggle`}
                />
              )}
            />
            {r.enabled && (
              <SettingRow
                label="Reminder time"
                value={clock(r.hour, r.minute)}
                onPress={() => pickMealReminderTime(r.id)}
                accessibilityLabel={`Set ${r.label} reminder time`}
              />
            )}
          </View>
        ))}
        {/* F3: planned-meal confirm reminder (moved here from Coaching reminders). Optional, default on. */}
        <SettingRow
          icon="restaurant-outline"
          label="Confirm planned meals"
          sub="One evening nudge if planned meals are not marked as eaten."
          showArrow={false}
          rightElement={(
            <ReminderSwitch
              value={coaching.plannedConfirmEnabled}
              onValueChange={coaching.handlePlannedConfirmToggle}
              accessibilityLabel="Meal-plan reminder toggle"
            />
          )}
        />
        <SectionNote>
          Optional reminders to log meals. No streaks and no pressure. Turn any of them off whenever you like.
          {/* F9 (discoverability audit 2026-08-10): toggleMealReminder
              persists a switch as on even when permission is denied, but
              never actually schedules anything -- so the switch looked
              live with no explanation nearby. One honest line, no
              behaviour change. */}
          {permissionStatus === 'denied' ? ' Notifications are disabled in your device settings, so a reminder switched on here will not fire yet.' : ''}
        </SectionNote>
      </View>
      {/* SD-15: Community's two notification categories, blob-backed,
          default on -- same row/toggle components and persistence calls
          as the sections above. */}
      <View {...sec('community')}><SectionHeader title="Community" /></View>
      <View style={[styles.section, live.section]}>
        <SettingRow
          icon="people-outline"
          label="New followers"
          sub="Follow requests and new followers."
          showArrow={false}
          rightElement={(
            <ReminderSwitch
              value={communityFollowEnabled}
              onValueChange={handleCommunityFollowToggle}
              accessibilityLabel="New followers toggle"
            />
          )}
        />
        <SettingRow
          icon="chatbubble-outline"
          label="Reactions and comments"
          sub="When someone reacts to or comments on your posts."
          showArrow={false}
          rightElement={(
            <ReminderSwitch
              value={communityActivityEnabled}
              onValueChange={handleCommunityActivityToggle}
              accessibilityLabel="Reactions and comments toggle"
            />
          )}
        />
        <SettingRow
          icon="mail-outline"
          label="Messages"
          sub="From people you are connected with."
          showArrow={false}
          rightElement={(
            <ReminderSwitch
              value={communityMessageEnabled}
              onValueChange={handleCommunityMessageToggle}
              accessibilityLabel="Messages toggle"
            />
          )}
        />
        <SettingRow
          icon="moon-outline"
          label="Community quiet hours"
          sub="Community pushes in this window wait until it ends."
          showArrow={false}
          rightElement={(
            <ReminderSwitch
              value={communityQuietHours.enabled}
              onValueChange={(v) => persistCommunityQuietHours({ enabled: v })}
              accessibilityLabel="Community quiet hours toggle"
            />
          )}
        />
        {communityQuietHours.enabled ? (
          <>
            <SettingRow
              label="Starts"
              value={clock(communityQuietHours.startHour, communityQuietHours.startMinute)}
              onPress={() => pickCommunityQuietTime('start')}
              accessibilityLabel="Set Community quiet hours start time"
            />
            <SettingRow
              label="Ends"
              value={clock(communityQuietHours.endHour, communityQuietHours.endMinute)}
              onPress={() => pickCommunityQuietTime('end')}
              accessibilityLabel="Set Community quiet hours end time"
            />
          </>
        ) : null}
        <SectionNote>
          These arrive when something happens, and never while a wellbeing check is open.
        </SectionNote>
      </View>
      {/* Quiet hours (E2.2): the window every reminder respects. */}
      <View {...sec('quiet')}><SectionHeader title="Quiet hours" /></View>
      <View style={[styles.section, live.section]}>
        <SettingRow
          icon="moon-outline"
          label="Quiet hours"
          sub={`Reminders in this window wait until it ends.${permissionStatus === 'denied' ? ' Notifications are disabled in your device settings, so nothing will fire until they are enabled.' : ''}`}
          showArrow={false}
          rightElement={(
            <ReminderSwitch
              value={quietHours.enabled !== false}
              onValueChange={(v) => persistQuietHours({ enabled: v })}
              accessibilityLabel="Quiet hours toggle"
            />
          )}
        />
        {quietHours.enabled !== false && (
          <>
            <SettingRow
              label="Starts"
              value={clock(quietHours.startHour, quietHours.startMinute)}
              onPress={() => pickQuietTime('start')}
              accessibilityLabel="Set quiet hours start time"
            />
            <SettingRow
              label="Ends"
              value={clock(quietHours.endHour, quietHours.endMinute)}
              onPress={() => pickQuietTime('end')}
              accessibilityLabel="Set quiet hours end time"
            />
          </>
        )}
        {/* Bottom note. F-041: it used to say the reminders needed no server, which is
            false for Community alerts (sent when something happens). The
            weekly-cap and Android-channel sentences are unchanged. */}
        <SectionNote>
          {`Volyume never sends marketing notifications. Email is separate and set under Privacy and legal. Reminders are set on this phone, and Community alerts are sent when something happens. You can turn any of them off here or in your device settings. To stay unobtrusive, Volyume also caps how many nudges it sends in a week, so an expected one can occasionally be skipped.${Platform.OS === 'android' ? ' Your device groups these into notification channels you can tune in system settings.' : ''}`}
        </SectionNote>
      </View>

      {timePicker.element}
    </SettingsPage>
  );
}

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

// The switch every row on this screen carries. F-041: the thumb is the
// primary colour only while the switch is ON and the muted ink when it is off
// (never amber when off), with the same track as the other Settings screens
// (SettingsPrivacyScreen, SettingsWorkoutScreen).
function ReminderSwitch({ value, onValueChange, accessibilityLabel }) {
  const t = useTheme();
  return (
    <Switch
      value={value}
      onValueChange={onValueChange}
      trackColor={{ false: t.colors.surface3, true: withAlpha(t.colors.primary, alpha.half) }}
      thumbColor={value ? t.colors.primary : t.colors.textMuted}
      accessibilityLabel={accessibilityLabel}
    />
  );
}

// A helper line that belongs to the group above it. Design audit r13 R6 (V-116, W-032): it is the LAST ROW of that
// group's panel (the panel's own side padding, a hairline over it), never a paragraph floating between panels.
// Design round 3 (2026-12-20, X-034): a note shows three lines at most; the rest is behind "More" (the wording is unchanged).
// Design round 4 (2026-12-20, Z-019): at most one "Show more" per panel, so a panel's second note rides in `also` and opens with the first.
function SectionNote({ children, also }) {
  const text = Children.toArray(children).filter((c) => typeof c === 'string').join('').replace(/\s+/g, ' ').trim();
  const more = also ? <Type role="detail" tone="muted" paragraph style={local.alsoNote}>{also}</Type> : null;
  return <DisclosedText text={text} more={more} lines={3} role="detail" tone="muted" charsPerLine={44} style={local.sectionNote} />;
}

const local = StyleSheet.create({
  dayChip: { paddingHorizontal: spacing.xs },
  // A held or shifted weigh-in note sits inside the panel under its switch row, on the panel's own side padding.
  heldNote: { paddingHorizontal: spacing.lg, paddingVertical: spacing.sm },
  // No top padding: the row above already carries it (spacing pass, lead ruling 2026-12-23).
  sectionNote: { paddingHorizontal: spacing.lg, paddingBottom: spacing.md },
  alsoNote: { marginTop: spacing.sm },
});
