import { useEffect, useRef } from 'react';
import { View, StyleSheet, AppState, Platform, Animated, Easing, AccessibilityInfo } from 'react-native';
import Type from './Type';
import Icon from './Icon';
import Press from './Press';
import { SectionLinkFace } from './SectionHeader';
import { usePageSide } from './Page';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { appAlert } from './AppAlert';
import { useShallow } from 'zustand/react/shallow';
import { redesignTokens } from '../styles/theme';
import useAppStore from '../store/useAppStore';
// D2: all haptics ride the named vocabulary so the reduce-motion setting
// silences them (the old raw expo-haptics calls bypassed it).
import { restCountdown, restDone, selection as hapticSelection } from '../lib/haptics';
import { playRestBeep, preloadRestBeeps } from '../lib/restSound';
import { clampRestDelta } from '../lib/restTimerMath';
import { formatSeconds, slotAllSets } from '../lib/workoutHelpers';
import { useRestOver, useRestOverSeconds } from '../lib/restOver';
import useStackAtLargeText from '../hooks/useStackAtLargeText';

// The rest cues' vibration has its own switch (Workout Settings), independent
// of the rest sounds. Read at fire time so a change applies mid-rest. Absent
// counts as on (today's behaviour).
const restVibrates = () => useAppStore.getState().restVibrationEnabled !== false;

// Live lock-screen rest-timer notification (U1 / 13-engagement R3). The old
// "Set N of M" bug that disabled the workout notification is solved by
// countProgressSets (workoutHelpers); this surface shows only the rest
// countdown + the action buttons (L07-F4 added a fifth), no set numbering, so it can't recur.
import {
  presentRestTimerNotification,
  dismissRestTimerNotification,
} from '../lib/notifications/activeWorkout';
// E6A: shortService rest-window host. When a rest fits the ~3-minute
// window on Android, the native chronometer notification (owned by the
// foreground service) replaces the per-tick JS sticky: the lock-screen
// countdown stays live while backgrounded and the process is protected for
// the window. Longer rests keep the sticky path unchanged.
import {
  shouldUseRestForeground,
  startRestForeground,
  stopRestForeground,
  startRestChronometerNotification,
  cancelRestChronometerNotification,
  scheduleBackgroundRestCues,
  cancelBackgroundRestCues,
  canScheduleExactAlarms,
  requestExactAlarmAccess,
  REST_FOREGROUND_MAX_MS,
} from '../lib/notifications/restForeground';

// E6A: the exact-alarm ask happens exactly once per install, in context (the
// first rest), and never again after either answer, the permanent surface
// is the Settings row. Keyed device-locally.
const EXACT_ALARM_PROMPTED_KEY = '@volyume_exact_alarm_prompted';

// Phase 2B: the old short-screen COMPACT variant is retired - the strip IS
// the compact form on every screen now, so there is no taller state left to
// fall back from.

// Two deltas only (COMP-001): the −30/+30 pair added visual weight without
// covering anything long-press-repeat can't. Holding ±15 repeats at 200 ms, and a
// screen reader gets the same through an action (F-200), because it cannot hold.
// Drawn as the approved strip draws them: outlined buttons that say what they do.
const TIME_ADJUSTMENTS = [
  { delta: -15, label: '\u221215 s', spoken: 'Remove 15 seconds', bigSpoken: 'Remove 1 minute' },
  { delta: 15, label: '+15 s', spoken: 'Add 15 seconds', bigSpoken: 'Add 1 minute' },
];

const pv = redesignTokens;

// "1 minute 30 seconds", "45 seconds": a rest length as a screen reader should say it.
function spokenLength(total) {
  const n = Math.max(0, Math.round(Number(total) || 0));
  const m = Math.floor(n / 60);
  const sec = n % 60;
  const parts = [];
  if (m > 0) parts.push(`${m} minute${m === 1 ? '' : 's'}`);
  if (sec > 0 || m === 0) parts.push(`${sec} second${sec === 1 ? '' : 's'}`);
  return parts.join(' ');
}

// controlsHidden: while a well is being typed into the keyboard bar sits
// directly under the strip, so the strip keeps its readout and its drain
// line and hides its controls (D220 addendum 30, audit D5: two rows
// of controls stacked, a thumb aimed at one hit the other).
//
// onRestLength / restLengthSeconds: the exercise's rest length (owner review on the phone, 19 Dec 2026: "Why have we got
// rest under more when the same function is on the rest bar"). This panel is rest's one home, so the length is set here:
// with no rest running the panel's first row is "Rest length 1:30" and its Change link; with a rest running it is not
// drawn. While a rest runs the strip carries only -15 s, +15 s and Skip (Round 3, 2026-12-20, usability round one:
// rest controls in one tap, no Adjust link); the rest length is set from the idle panel. No onRestLength (a grouped
// station rests by its group) means no rest length control.
//
// onSkip: what Skip does in place of only stopping the rest (the logger also opens the next weight box for someone typing).
export default function RestTimer({ controlsHidden = false, footer = null, onRestLength = null, restLengthSeconds = null, onSkip = null } = {}) {
  // Subscribe to only the fields this component needs; using
  // `useAppStore()` without a selector re-renders this on every store
  // mutation (PR celebrations, set saves, profile updates, etc.) which
  // ran through every second of every workout.
  const {
    restTimerActive, restTimerRemaining, restTimerDuration,
    stopRestTimer: endRest, tickRestTimer, addRestTime, reduceMotion,
  } = useAppStore(useShallow(s => ({
    restTimerActive: s.restTimerActive,
    restTimerRemaining: s.restTimerRemaining,
    restTimerDuration: s.restTimerDuration,
    stopRestTimer: s.stopRestTimer,
    tickRestTimer: s.tickRestTimer,
    addRestTime: s.addRestTime,
    reduceMotion: s.accessibility?.reduceMotion,
  })));
  const stopRestTimer = onSkip ?? endRest;

  // The strip is the approved ink panel (LOC-863, piece 6 of LOC-855; the
  // approved Logger's rest frame): a charcoal block pinned under the sets, a
  // small "Rest" caption over the readout, and outlined +15 s and Skip buttons,
  // so rest reads at a glance and never competes with the set being logged.
  // Every behaviour above this render (ticks, notification, foreground service,
  // exact-alarm ask, 3-2-1 escalation, catch-up, announcements) is untouched.
  // The end state is NOT a colour (F-205): the last ten seconds keep the white
  // readout, the countdown digits take over for the last three, and the words
  // "Start next set" say it is over.
  const side = usePageSide();
  const stacked = useStackAtLargeText();
  const lengthText = restLengthSeconds != null ? formatSeconds(restLengthSeconds) : null;

  const intervalRef = useRef(null);
  // How far past the end of the last rest the person is, counted from the clock; null when no rest has run out.
  const overBy = useRestOverSeconds();
  // E6A: whether the current rest is riding the shortService chronometer
  // host. While true (and inside the host's window, see fgsDeadlineRef) the
  // per-tick JS sticky below stays silent so exactly ONE rest notification
  // ever shows.
  const fgsActiveRef = useRef(false);
  // The wall-clock moment the host's OS window closes. The shortService
  // deadline is fixed at startForeground and notify() never extends it, so
  // once this passes the host is gone (self-stop or onTimeout) and the
  // sticky path must take the shade back.
  const fgsDeadlineRef = useRef(0);

  useEffect(() => {
    if (restTimerActive) {
      intervalRef.current = setInterval(() => { tickRestTimer(); }, 1000);
    } else {
      clearInterval(intervalRef.current);
      // Rest ended / skipped / stopped: tear down the lock-screen notification
      // and the shortService host. The host stop is UNCONDITIONAL (E6A
      // review): a start still in flight has not flipped the ref yet, and a
      // ref-gated stop would leave that ghost service counting down a
      // skipped rest. Stopping an idle service is a no-op.
      dismissRestTimerNotification().catch(() => {});
      cancelRestChronometerNotification().catch(() => {});
      cancelBackgroundRestCues().catch(() => {});
      fgsActiveRef.current = false;
      stopRestForeground().catch(() => {});
    }
    return () => clearInterval(intervalRef.current);
  }, [restTimerActive, tickRestTimer]);

  // E6A: start (or re-anchor after a ±15 s adjust / a chained rest) the
  // shortService chronometer for rests that fit the window. Keyed on the
  // wall-clock end anchor, not the per-second remaining, so it runs once per
  // rest/adjust. Each re-anchor STOPS the running host first and starts a
  // fresh service instance (E6A review): the OS shortService deadline is
  // fixed at startForeground, so re-anchoring into the same instance could
  // outlive it and silently lose the notification. Re-anchors only happen
  // from in-app taps, so the app is active and may start a fresh FGS.
  const restTimerEndsAt = useAppStore(s => s.restTimerEndsAt);
  useEffect(() => {
    if (!restTimerActive || !restTimerEndsAt) return;
    if (!shouldUseRestForeground(restTimerEndsAt)) {
      // Window no longer fits (e.g. +15 s pushed it past the cap): hand the
      // countdown back to the sticky path. Unconditional stop, as above.
      fgsActiveRef.current = false;
      stopRestForeground().catch(() => {});
      return;
    }
    const anchor = restTimerEndsAt;
    (async () => {
      try {
        if (AppState.currentState !== 'active') return; // no FGS starts from the background
        // R2-8b (founder crash, build 2692): NO stop-before-start on a
        // re-anchor. The service already treats ACTION_START_REST on a live
        // instance as an in-place re-anchor (notification update + re-capped
        // self-stop), and the old stop-then-start churn is what crashed:
        // Android accepts the new start (creating a startForeground
        // obligation) while the previous stop's stopSelf() kills the service
        // with that start still queued, so the obligation is never met and
        // the OS executes the app. The E6A worry this choreography served
        // (outliving the fixed OS deadline) is handled NATIVELY by the
        // instance cap - worst case a very long chained window ends the
        // chronometer a little early, which is harmless next to a crash.
        const s = useAppStore.getState();
        const ex = s.workoutExercises?.[s.currentExerciseIndex];
        const ok = await startRestForeground({
          endsAtMs: anchor,
          exerciseName: ex?.exercise?.name ?? ex?.name,
        });
        if (!ok) { fgsActiveRef.current = false; return; }
        // In-flight re-check (E6A review): the rest may have ENDED while the
        // native start was pending - a stale success must not leave a ghost
        // countdown. R2-8b: an anchor MISMATCH with the rest still active
        // means a newer re-anchor owns the host now - leave it alone (the
        // old stop here could kill the newer rest's queued start).
        const now = useAppStore.getState();
        if (!now.restTimerActive) {
          fgsActiveRef.current = false;
          stopRestForeground().catch(() => {});
          return;
        }
        if (now.restTimerEndsAt !== anchor) return;
        fgsActiveRef.current = true;
        fgsDeadlineRef.current = Date.now() + REST_FOREGROUND_MAX_MS;
        // The service chronometer replaces both fallbacks; drop any sticky
        // or plain chronometer already posted for this rest so the shade
        // never shows two countdowns.
        dismissRestTimerNotification().catch(() => {});
        cancelRestChronometerNotification().catch(() => {});
      } catch (_) {
        fgsActiveRef.current = false;
      }
    })();
  }, [restTimerActive, restTimerEndsAt]);

  // Lock-screen notification for rests OUTSIDE the shortService window (or
  // when the service start fails). Founder device order 2026-08-18 ("the
  // resting notification never updates the time"): the first choice here is
  // now the module's PLAIN chronometer notification - the OS renders the
  // ticking countdown itself with the app suspended, no per-second JS, no
  // window cap. The static "Ends HH:MM" sticky (with its action buttons)
  // survives only as the LAST resort, for builds without the native module
  // (Expo Go). Posted once per rest / re-anchor; the same native id makes a
  // ±15s adjust an in-place update, no flicker.
  // E6A: silent while the shortService chronometer is carrying the live count.
  useEffect(() => {
    if (!restTimerActive || !restTimerEndsAt) {
      dismissRestTimerNotification().catch(() => {});
      cancelRestChronometerNotification().catch(() => {});
      return;
    }
    if (fgsActiveRef.current) {
      // Service chronometer owns the shade within its OS window; past the
      // fixed deadline the host is gone, so this path takes the shade back.
      if (Date.now() < fgsDeadlineRef.current) return;
      fgsActiveRef.current = false;
    }
    const anchor = restTimerEndsAt;
    (async () => {
      const s = useAppStore.getState();
      const ex = s.workoutExercises?.[s.currentExerciseIndex];
      const exerciseName = ex?.exercise?.name ?? ex?.name;
      const posted = await startRestChronometerNotification({ endsAtMs: anchor, exerciseName })
        .catch(() => false);
      // Stale-anchor guard (mirrors the service path): the rest may have
      // ended or been re-anchored while the native call was in flight.
      const now = useAppStore.getState();
      if (!now.restTimerActive) {
        cancelRestChronometerNotification().catch(() => {});
        return;
      }
      if (now.restTimerEndsAt !== anchor) return;
      if (posted) {
        // The live chronometer replaces the static sticky if one is up.
        dismissRestTimerNotification().catch(() => {});
        return;
      }
      presentRestTimerNotification({
        endsAtMs: anchor,
        workoutName: s.activeWorkout?.name,
        exerciseName,
      }).catch(() => {});
    })();
  }, [restTimerActive, restTimerEndsAt]);

  // Foreground re-sync: JS timers are suspended while the app is backgrounded,
  // so the interval above stops ticking. tickRestTimer now recomputes the
  // remaining time from the wall clock, so calling it the moment the app
  // returns to the foreground catches the timer up to real elapsed time
  // (it may have already finished while away) instead of resuming frozen.
  useEffect(() => {
    const sub = AppState.addEventListener('change', nextState => {
      // Founder order 2026-08-18 ("I want them on and active even if the app
      // is minimised"): the 3-2-1 pips are JS timers, and Android freezes a
      // backgrounded process, so leaving the app used to mean silence. On
      // the way OUT, hand the cue times to the OS (AlarmManager plays the
      // same cached beeps natively); on the way BACK, cancel them so the
      // in-app timer owns the sound again and nothing is ever heard twice.
      if (nextState !== 'active') {
        if (restTimerActive) {
          const endsAt = useAppStore.getState().restTimerEndsAt;
          if (endsAt) scheduleBackgroundRestCues(endsAt).catch(() => {});
        }
        return;
      }
      cancelBackgroundRestCues().catch(() => {});
      if (!restTimerActive) return;
      // A2: if rest ELAPSED while backgrounded, the catch-up tick jumps
      // straight to inactive and every end cue used to be skipped. Detect the
      // elapsed case before ticking and fire the GO beat once on return.
      const endsAt = useAppStore.getState().restTimerEndsAt;
      const elapsedWhileAway = endsAt != null && endsAt <= Date.now();
      tickRestTimer();
      if (elapsedWhileAway) {
        // The OS already played the go tone while we were away; returning to
        // a finished rest should not play it a second time. The haptic still
        // fires, and the panel says how far over the rest is.
        if (restVibrates()) restDone();
      }
    });
    return () => { try { sub?.remove(); } catch (_) {} };
  }, [restTimerActive, tickRestTimer]);

  // Preload beeps once when the timer first becomes active in this mount
  // pays the WAV synth + disk-write cost up front so the first countdown
  // tick doesn't drop audio. preloadRestBeeps is a no-op if expo-av isn't
  // installed yet (graceful fallback to haptics only).
  useEffect(() => {
    if (restTimerActive) preloadRestBeeps();
  }, [restTimerActive]);

  // P9 TalkBack: one spoken edge when the rest begins (the per-second live
  // region is gone; see the timer-row comment below).
  useEffect(() => {
    if (!restTimerActive) return;
    try { AccessibilityInfo.announceForAccessibility('Rest timer started'); } catch (_) {}
  }, [restTimerActive]);

  // E6A exact alarms, the one-time calm ask (memo: "a calm one-time grant
  // prompt"). Android 12+ batches alarms, so the end-of-rest alert can land
  // late; granting exact-alarm access makes it second-accurate with no other
  // change (expo-notifications upgrades automatically). Never between sets
  // (lead ruling 2026-12-23): asked when the logger opens with nothing logged
  // and no rest running, so it is out of the way before the first set. Asked
  // once ever, and only when the rest alert itself is on; either answer is
  // final here, the Settings row remains for later. Rests run without it.
  const prefsLoaded = useAppStore(s => s.workoutPrefsLoaded);
  useEffect(() => {
    if (Platform.OS !== 'android' || !prefsLoaded) return;
    const st = useAppStore.getState();
    if (st.restTimerActive || (st.workoutExercises || []).some((e) => slotAllSets(e).length > 0)) return;
    if (!useAppStore.getState().restEndAlertEnabled) return;
    (async () => {
      try {
        if (await AsyncStorage.getItem(EXACT_ALARM_PROMPTED_KEY)) return;
        if (await canScheduleExactAlarms()) return;
        await AsyncStorage.setItem(EXACT_ALARM_PROMPTED_KEY, '1');
        appAlert(
          'Exact rest alerts',
          'Android can delay alerts a little to save battery, so the rest-finished alert may land a few seconds late. Allow exact alarms and it fires to the second. If not now, you can allow it later from Settings.',
          [
            { text: 'Not now', style: 'cancel' },
            { text: 'Allow exact alarms', onPress: () => { requestExactAlarmAccess().catch(() => {}); } },
          ],
        );
      } catch (_) { /* never interrupt a workout over a prompt failure */ }
    })();
  }, [prefsLoaded]);

  // Countdown alerts. 3-2-1 escalates both haptic and audio pitch so the
  // user can feel/hear which tick they're on without looking at the screen.
  //   3s → 660 Hz beep + Medium haptic
  //   2s → 770 Hz beep + Heavy haptic
  //   1s → 880 Hz beep + Heavy haptic + Warning notification
  //   0s → the "GO" tone and buzz, in the overSince effect below
  useEffect(() => {
    if (!restTimerActive) return;
    if (restTimerRemaining === 3) {
      playRestBeep('three');
      if (restVibrates()) restCountdown(3);
    } else if (restTimerRemaining === 2) {
      playRestBeep('two');
      if (restVibrates()) restCountdown(2);
    } else if (restTimerRemaining === 1) {
      playRestBeep('one');
      if (restVibrates()) restCountdown(1);
    }
    // Intentionally keyed on restTimerRemaining only: this fires once per
    // tick and is guarded by the restTimerActive check above, so adding
    // restTimerActive to the deps would only re-run the guarded no-op when
    // the timer stops. Documented rather than widened to avoid re-firing a
    // beep on a state change (A2-050).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restTimerRemaining]);

  // The end of a rest that runs out on screen. The store clears the timer in the same update that reaches zero, so the
  // effect above (which needs a running timer) never sees a 0 and its go tone, buzz and spoken line were lost. The moment
  // is read here instead, once per rest; a rest that ended a while ago (phone locked) has had its cue from the OS.
  const overSince = useRestOver((s) => s.since);
  const cuedRef = useRef(null);
  useEffect(() => {
    if (overSince == null || cuedRef.current === overSince) return;
    cuedRef.current = overSince;
    if (Date.now() - overSince > 2000 || AppState.currentState !== 'active') return;
    playRestBeep('go');
    // D2: the GO haptic signature lives in the vocabulary (restDone), so reduce-motion silences it like every other.
    if (restVibrates()) restDone();
    // P9 TalkBack: one spoken edge; the beeps and haptics carry the 3-2-1.
    try { AccessibilityInfo.announceForAccessibility('Rest over. Start your next set.'); } catch (_) {}
  }, [overSince]);

  // Component-wide cleanup: clears the active interval and the rest
  // notification so a sign-out mid-rest doesn't leave a phantom
  // notification ticking down.
  useEffect(() => () => {
    clearInterval(intervalRef.current);
    // Clear the lock-screen notification too, so a sign-out / navigation
    // mid-rest doesn't leave a phantom rest notification on the lock screen.
    dismissRestTimerNotification().catch(() => {});
    cancelRestChronometerNotification().catch(() => {});
    cancelBackgroundRestCues().catch(() => {});
  }, []);

  function handleAdjust(delta) {
    hapticSelection();
    // Read remaining straight off the store: during a long-press repeat this
    // runs inside a setInterval whose closure would otherwise clamp against
    // the remaining value captured at press time.
    const remaining = useAppStore.getState().restTimerRemaining;
    const safeAmount = clampRestDelta(delta, remaining);
    if (safeAmount !== 0) addRestTime(safeAmount);
  }

  // Long-press repeat on the ±15 buttons: hold to keep adjusting (covers the
  // old −30/+30 buttons' use case). Cleared on release and on unmount.
  const repeatRef = useRef(null);
  function stopRepeat() {
    if (repeatRef.current) {
      clearInterval(repeatRef.current);
      repeatRef.current = null;
    }
  }
  function startRepeat(delta) {
    stopRepeat();
    repeatRef.current = setInterval(() => handleAdjust(delta), 200);
  }
  useEffect(() => () => stopRepeat(), []);

  // D2: a thin draining fill under the row so remaining rest reads at a
  // glance without parsing the numeral. The fill's WIDTH is the fraction of
  // the rest left (0 to 1, interpolated to a percentage), driven on the JS
  // thread: a 2 dp line needs no more than one layout a second, and a width
  // cannot misread the way a native-driven scale with a transform origin
  // could (founder device report 2026-10-09, D220 addendum 20: the line
  // drained in about half a second on the 2.9.0 build while the numerals
  // were right). Under reduce-motion the fill steps statically instead of
  // animating.
  const drain = useRef(new Animated.Value(1)).current;
  const drainWidth = useRef(drain.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] })).current;
  const wasActiveRef = useRef(false);
  useEffect(() => {
    if (!restTimerActive) { wasActiveRef.current = false; return; }
    const total = Math.max(1, Number(restTimerDuration) || 90);
    const frac = Math.max(0, Math.min(1, restTimerRemaining / total));
    // A new rest starts from where it is (full), never sweeping up from
    // wherever the last rest's drain stopped (audit P1).
    if (!wasActiveRef.current) {
      wasActiveRef.current = true;
      drain.setValue(frac);
    }
    if (reduceMotion) {
      drain.setValue(frac);
      return;
    }
    // Animate towards where the bar should be one second from now, so the
    // drain is continuous rather than stepping on each tick; ±15 adjustments
    // glide to their new position over the same second.
    Animated.timing(drain, {
      toValue: Math.max(0, Math.min(1, (restTimerRemaining - 1) / total)),
      duration: 1000,
      easing: Easing.linear,
      // A width is a layout prop: JS-driven by design (see above).
      useNativeDriver: false,
    }).start();
    // drain is a stable ref; keying on the tick + settings is deliberate.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restTimerRemaining, restTimerActive, restTimerDuration, reduceMotion]);

  const isCountdown = restTimerActive && restTimerRemaining <= 3 && restTimerRemaining > 0;

  // Idle is "no rest running", whatever the store still holds: before the first rest it holds a fixed 90, which drew a
  // stopped clock with -15 s, +15 s and Skip beside it, controls for a rest that had not started.
  if (!restTimerActive && overBy == null) {
    // No rest running. The panel still carries the rest length (its one home) and the next exercise, so neither floats
    // loose above the button; with the keypad up only the next exercise stays, as before.
    const lengthRow = onRestLength && !controlsHidden ? (
      <Press
        onPress={() => { hapticSelection(); onRestLength(); }}
        style={styles.lengthRow}
        visual={48}
        label={lengthText ? `Rest length, ${spokenLength(restLengthSeconds)}. Change` : 'Rest length. Change'}
        testID="volyume-rest-length"
      >
        <Icon name="timer-outline" role="row" color={pv.color.muted} />
        <View style={[styles.lengthText, stacked && styles.lengthTextStacked]}>
          <Type role="label" numberOfLines={stacked ? undefined : 1}>Rest length</Type>
          {lengthText ? <Type role="valueSmall" tone="muted" numberOfLines={1}>{lengthText}</Type> : null}
        </View>
        <SectionLinkFace label="Change" />
      </Press>
    ) : null;
    if (!footer && !lengthRow) return null;
    return (
      <View style={[styles.container, { marginHorizontal: side }]} testID="volyume-rest-idle">
        {lengthRow}
        {footer ? <View style={lengthRow ? styles.footer : styles.footerAlone}>{footer}</View> : null}
      </View>
    );
  }

  const mins = Math.floor(restTimerRemaining / 60);
  const secs = restTimerRemaining % 60;
  const timeStr = `${mins}:${secs.toString().padStart(2, '0')}`;

  if (!restTimerActive) {
    // The rest is over: the same two lines as the running strip, now saying so and counting up, so nothing jumps and how
    // far over you are is plain. It stays until a set is logged or another rest starts. The length keeps its one home.
    const change = onRestLength && !controlsHidden;
    const face = (
      <>
        <Icon name="check" role="row" />
        <View style={styles.timerReadout}>
          <Type role="detailSmall" tone="muted" numberOfLines={1}>Rest over, start next set</Type>
          <Type role="big" testID="volyume-rest-over">{`+${formatSeconds(overBy)}`}</Type>
        </View>
      </>
    );
    const spoken = `Rest over by ${spokenLength(overBy)}. Start your next set`;
    return (
      <View style={[styles.container, { marginHorizontal: side }]}>
        {change ? (
          <Press
            onPress={() => { hapticSelection(); onRestLength(); }}
            style={[styles.row, styles.overRow]}
            label={`${spoken}. Change rest length`}
            testID="volyume-rest-done"
          >
            <View style={[styles.face, styles.overFace]}>{face}</View>
            <SectionLinkFace label="Change" />
          </Press>
        ) : (
          <View style={styles.row} testID="volyume-rest-done" accessible accessibilityLabel={spoken}>
            <View style={styles.face}>{face}</View>
          </View>
        )}
        {footer ? <View style={styles.footer}>{footer}</View> : null}
      </View>
    );
  }

  return (
    <View style={[styles.container, { marginHorizontal: side }]} testID="volyume-rest-strip">
      {/* The draining remaining-rest fill, a 2 dp line along the card's top
          edge. Decorative (the readout below carries the accessible
          announcement), so hidden from AT. */}
      {/* Drawn only while a rest is running: on an idle card the empty track read as a stray line along the top. */}
      {restTimerActive ? (
        <View
          style={styles.drainTrack}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          <Animated.View style={[styles.drainFill, { width: drainWidth }]} />
        </View>
      ) : null}
      {/* LOC-1100 (owner: "Build to the PDF", PDF p02): the rest timer is a card, a clock, the words
          "Rest timer" over the countdown, and one Adjust control on the right. The -15 s, +15 s and
          Skip controls are behind Adjust, the same buttons and the same behaviour as the strip had.
          The row is deliberately NOT a live region: TalkBack announces every label change, so a
          per-second label spoke the whole rest aloud, minute after minute (P9 audit finding 1). It
          stays accessible with a current-value label; the spoken edges are "rest started" (effect
          above) and "rest over" (the 0-tick branch), with beeps + haptics carrying the 3-2-1. */}
      {/* Round 2 (2026-12-18, owner review): the card used to look like a button with a bare "Adjust" inside it. Now the
          whole face (clock, readout and the link) is ONE press target that does what Adjust did (opens or closes the
          -15 s, +15 s and Skip controls below), and Adjust is drawn as the app's link face (words and a chevron), as
          "Change" is on Today. The controls below are their own targets, unchanged. With the keypad up (controlsHidden)
          the face is plain. */}
      {/* Round 3 (2026-12-20, usability round one, U-002): -15 s, +15 s and Skip are on the strip the whole time a rest runs.
          No Adjust link, no open and closed state. The countdown stays the big thing at the left; the three controls sit in
          one row at its right, equal height (48 dp targets), Skip last. At large text there is no room beside the time, so
          the same three become one row of equal width under it. With the keypad up (controlsHidden) they are not drawn. */}
      {(() => {
        const showControls = !controlsHidden;
        const spokenNow = isCountdown
          ? `Rest, ${restTimerRemaining} second${restTimerRemaining === 1 ? '' : 's'} remaining`
          : `Rest timer, ${mins} minute${mins === 1 ? '' : 's'} ${secs} second${secs === 1 ? '' : 's'} remaining`;
        const controls = showControls ? (
          <View style={[styles.actions, stacked ? styles.actionsUnder : styles.actionsBeside]} testID="volyume-rest-controls">
            {TIME_ADJUSTMENTS.map(({ delta, label, spoken, bigSpoken }) => (
              <Press
                key={delta}
                style={[styles.adjust, stacked ? styles.adjustEqual : null]}
                onPress={() => handleAdjust(delta)}
                onLongPress={() => startRepeat(delta)}
                delayLongPress={300}
                onPressOut={stopRepeat}
                visual={48}
                label={spoken}
                accessibilityActions={[{ name: 'adjustMore', label: bigSpoken }]}
                onAccessibilityAction={(e) => { if (e?.nativeEvent?.actionName === 'adjustMore') handleAdjust(delta * 4); }}
                testID={delta < 0 ? 'volyume-rest-minus' : 'volyume-rest-plus'}
              >
                <Type role="action" numberOfLines={1}>{label}</Type>
              </Press>
            ))}
            <Press
              onPress={stopRestTimer}
              style={[styles.adjust, stacked ? styles.adjustEqual : null]}
              visual={48}
              label="Skip rest timer"
              testID="volyume-rest-skip"
            >
              <Type role="action" numberOfLines={1}>Skip</Type>
            </Press>
          </View>
        ) : null;
        return (
          <View style={[styles.row, stacked && styles.rowStacked]}>
            <View
              style={styles.face}
              accessible
              accessibilityLabel={spokenNow}
              testID="volyume-rest-face"
            >
              <Icon name="timer-outline" role="row" color={pv.color.muted} />
              <View style={styles.timerReadout}>
                <Type role="detailSmall" tone="muted" numberOfLines={1}>Rest timer</Type>
                <Type role="big" testID="volyume-rest-readout">{isCountdown ? String(restTimerRemaining) : timeStr}</Type>
              </View>
            </View>
            {controls}
          </View>
        );
      })()}
      {footer ? <View style={styles.footer}>{footer}</View> : null}
    </View>
  );
}

// The rest card (PDF p02). It sits under the sets (outside the workspace scroll),
// so appearing and disappearing never displaces the active set inputs.
const styles = StyleSheet.create({
  // Owner review on the phone, 19 Dec 2026: the outlined card was the one outlined box on a screen of filled panels
  // and read as left over from the old design. It is the same filled panel as the lift summary above the sets, and
  // it carries the next exercise as its last row (`footer`) so nothing floats between it and Next exercise.
  // Every row of this panel is inset by the same 16 dp as the Best / Today panel above it, so the two panels' words
  // and chevrons share one left and one right edge (owner review on the phone, 19 Dec 2026).
  container: {
    backgroundColor: pv.color.surface,
    borderRadius: pv.round.panel,
    overflow: 'hidden',
    marginTop: pv.space.sm,
    marginBottom: pv.space.md,
  },
  // The running strip: the countdown at the left, the three controls at its right in one row. At large text the row
  // wraps and the controls become one full-width row of three equal parts under the time.
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    columnGap: pv.space.md,
    rowGap: pv.space.sm,
    paddingVertical: pv.space.sm,
    paddingHorizontal: pv.space.lg,
  },
  rowStacked: { flexDirection: 'column', alignItems: 'stretch' },
  face: { flexDirection: 'row', alignItems: 'center', columnGap: pv.space.md, flexShrink: 1, minWidth: 0 },
  // The readout takes the room beside the clock and may shrink (minWidth: 0).
  timerReadout: { flexShrink: 1, minWidth: 0 },
  actions: { flexDirection: 'row', gap: pv.space.sm },
  actionsBeside: { marginLeft: 'auto', flexShrink: 0 },
  actionsUnder: { alignSelf: 'stretch' },
  adjustEqual: { flex: 1, flexBasis: 0, minWidth: 0 },
  // An outlined button: a 48 dp target that says what it does.
  // sweep-allow container-border: the outlined button on the rest card, design system rule 5
  adjust: {
    minHeight: 48,
    minWidth: 52,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: pv.space.sm,
    borderWidth: 1,
    borderColor: pv.color.outline,
    borderRadius: pv.round.button,
  },
  drainTrack: { height: 2, backgroundColor: pv.color.track, overflow: 'hidden' },
  drainFill: { height: 2, alignSelf: 'flex-start', backgroundColor: pv.color.ink },
  overRow: { flexWrap: 'nowrap' },
  overFace: { flex: 1 },
  // The idle panel's rest length row: the clock, the words and the length, and the Change link, on the panel's 16 dp inset.
  lengthRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: pv.space.md,
    minHeight: 56,
    paddingVertical: pv.space.sm,
    paddingHorizontal: pv.space.lg,
  },
  lengthText: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'baseline', gap: pv.space.sm },
  // At large text the words and the length stack, so neither is cut short beside the Change link.
  lengthTextStacked: { flexDirection: 'column', alignItems: 'flex-start', gap: 0 },
  footerAlone: { paddingHorizontal: pv.space.lg, paddingVertical: pv.space.md },
  footer: {
    paddingHorizontal: pv.space.lg,
    paddingVertical: pv.space.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: pv.color.outlineQuiet,
  },
});
