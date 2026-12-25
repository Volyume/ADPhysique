/**
 * ActiveSessionMiniBar, the E15 flagship (greenlit 2026-07-02; design in
 * audit/e15-signature-elements.md §1).
 *
 * A docked bar pinned directly above the tab bar on every tab while a
 * workout is live, so leaving ActiveWorkout never loses the session from
 * view. It is a REMOTE DISPLAY of the session store: it owns no session
 * state, writes nothing (it only ticks the store's wall-clock rest), and rides the crash-restore machinery by
 * construction (it renders whatever restoreActiveWorkout rebuilt). Tapping
 * anywhere returns to ActiveWorkout, where the draft/interruption machinery
 * owns logging.
 *
 * Performance contract (the §1 Android-honest note): this renders on every
 * frame of every screen mid-session, so the per-second rest tick is
 * isolated in the self-subscribing MiniBarStatus child (the HeaderRestChip
 * pattern), only that slot re-renders per tick, never the bar or the app
 * shell. The live-dot pulse is a single UI-thread opacity loop.
 *
 * Reduce Motion: appears/disappears instantly, the dot is static, the
 * countdown still ticks (a countdown is information, not decoration).
 * Calm/ED: exercise name + timer only, nothing celebratory, no
 * weight/food-adjacent number, so no suppression applies.
 */
import { useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';
import Text from './Text';
import Ionicons from '@expo/vector-icons/Ionicons';
import Animated, {
  SlideInDown, SlideOutDown,
  useSharedValue, useAnimatedStyle, withRepeat, withTiming,
} from 'react-native-reanimated';
import { useShallow } from 'zustand/react/shallow';
import useAppStore from '../store/useAppStore';
import { getSessionWeeklyAllocation } from '../lib/sessionAdjustments';
import PressableCard from './PressableCard';
import { useToastClearance } from './toastSlot';
import { openLiveWorkout } from '../navigation/navigateCrossTab';
import { colors, spacing, fontSize, fontWeight, circle, shadow, motion, type, fontFamily } from '../styles/theme';
import useTheme from '../hooks/useTheme';
import { touchTarget } from '../styles/layout';
import { plural } from '../lib/displayFormat';
import { shortCap } from '../lib/shortOnTime';
import { useRestOverSeconds } from '../lib/restOver';
import { formatSeconds } from '../lib/workoutHelpers';

// The whole bar is the tap target (PressableCard, below), so its height is
// the platform minimum rather than a magic number.
const BAR_HEIGHT = touchTarget.minimum;

// Self-subscribing status slot: rest countdown while resting, how far over it is once it has run out ("+0:12", as the
// rest panel writes it, until a set is logged), set progress otherwise, never a timer at 00:00, and never "Set 3 of 2" (past the
// recommended count it reads plain sets-done; that numbering confusion is
// the class the founder retired on the Android notification).
function MiniBarStatus() {
  // CP-10 stage 3 (theming batch 2): live theme, same append-after pattern
  // as batch 1.
  const t = useTheme();
  const { restActive, tickRestTimer, remaining, setsDone, recommended, exerciseId, shortKeep, activeWorkout, workoutExercises } = useAppStore(useShallow((s) => {
    const ex = s.workoutExercises?.[s.currentExerciseIndex];
    return {
      restActive: s.restTimerActive,
      tickRestTimer: s.tickRestTimer,
      remaining: s.restTimerRemaining,
      setsDone: ex?.sets?.length ?? 0,
      recommended: ex?.routineExercise?.recommendedSets ?? null,
      exerciseId: ex?.exercise?.id ?? null,
      shortKeep: ex?._shortKeep,
      activeWorkout: s.activeWorkout,
      workoutExercises: s.workoutExercises,
    };
  }));
  // D219 (design 4.9, one number everywhere): for a plan the new planner
  // built, the week's sets for this exercise come from the same resolver the
  // logger reads (getSessionWeeklyAllocation), not the stored week-1 count.
  // Any other plan, or any failure, keeps the stored count exactly as before.
  const [served, setServed] = useState(null);
  useEffect(() => {
    let cancelled = false;
    if (!activeWorkout?.id) { setServed(null); return undefined; }
    getSessionWeeklyAllocation({ workout: activeWorkout, exercises: workoutExercises })
      .then(({ allocation, v2 }) => { if (!cancelled) setServed(v2 ? allocation : null); })
      .catch(() => {}); // best effort: the stored count stands
    return () => { cancelled = true; };
  // Resolved once per session: the allocation depends only on the workout's
  // week and routine, both fixed for the life of a session (the logger keys
  // its own resolution the same way), so a logged set must not re-resolve it.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeWorkout?.id]);
  const over = useRestOverSeconds();
  const target = served?.[exerciseId] ?? recommended;
  // The logger's RestTimer is the other ticker, and it is not mounted after the
  // app is swiped away and reopened: without this the restored countdown stands
  // still. The tick reads the wall clock, so two tickers cannot run it fast.
  useEffect(() => {
    if (!restActive || !tickRestTimer) return undefined;
    tickRestTimer();
    const id = setInterval(tickRestTimer, 1000);
    return () => clearInterval(id);
  }, [restActive, tickRestTimer]);
  if (restActive && remaining > 0) {
    const mins = Math.floor(remaining / 60);
    const secs = remaining % 60;
    return (
      <Animated.View
        style={styles.statusWrap}
        accessibilityLabel={`Rest, ${mins} minute${mins === 1 ? '' : 's'} ${secs} second${secs === 1 ? '' : 's'} remaining`}
      >
        <Ionicons name="timer-outline" size={13} color={t.colors.primary} />
        <Text style={[styles.statusTimer, { fontSize: t.fontSize.sm, color: t.colors.primary }]}>{`${mins}:${String(secs).padStart(2, '0')}`}</Text>
      </Animated.View>
    );
  }
  if (over != null) {
    return (
      <Animated.View style={styles.statusWrap} accessibilityLabel={`Rest over by ${formatSeconds(over)}`} testID="volyume-minibar-rest-over">
        <Ionicons name="timer-outline" size={13} color={t.colors.textPrimary} />
        <Text style={[styles.statusTimer, { fontSize: t.fontSize.sm, color: t.colors.textPrimary }]}>{`+${formatSeconds(over)}`}</Text>
      </Animated.View>
    );
  }
  // "Short on time" lowers the count shown, as the logger does.
  const label = setLabel(setsDone, shortCap(target, { _shortKeep: shortKeep }));
  return <Text style={[styles.statusText, { ...t.type.captionStrong, color: t.colors.textMuted }]}>{label}</Text>;
}

// When this app process started: a workout whose last activity is older was brought back from disk, not started here.
const LAUNCHED_AT = Date.now();
let reopened = false;
/** A workout still going when the app was killed opens again by itself, once per launch. One left for hours does not. */
export const REOPEN_WITHIN_MS = 60 * 60 * 1000;
export function shouldReopen({ startTime, lastActivityAt, launchedAt, now }) {
  const start = Number(startTime);
  const last = Number(lastActivityAt);
  return start > 0 && last > 0 && start < launchedAt && last < launchedAt && now - last < REOPEN_WITHIN_MS;
}

// The pulsing "live" dot: one opacity worklet on motion.pulse; static under
// Reduce Motion.
function LiveDot({ reduceMotion, live }) {
  const opacity = useSharedValue(1);
  useEffect(() => {
    if (reduceMotion) { opacity.value = 1; return; }
    opacity.value = withRepeat(withTiming(0.35, { duration: motion.pulse }), -1, true);
  }, [reduceMotion, opacity]);
  const pulse = useAnimatedStyle(() => ({ opacity: opacity.value }));
  return <Animated.View style={[styles.liveDot, live, pulse]} />;
}

export default function ActiveSessionMiniBar({ navigation }) {
  // CP-10 stage 3 (theming batch 2): live theme, same append-after pattern
  // as batch 1. `styles` stays frozen; `live` carries the colour-bearing
  // keys only. Called before the early-return below so hook order stays
  // stable across renders.
  const t = useTheme();
  const live = {
    bar: { backgroundColor: t.colors.surfaceElevated, borderTopColor: t.colors.borderSubtle },
    liveDot: { backgroundColor: t.colors.success },
    exercise: { ...t.type.label, color: t.colors.textPrimary },
  };
  const { hasActiveWorkout, exerciseName, reduceMotion } = useAppStore(useShallow((s) => {
    const ex = s.workoutExercises?.[s.currentExerciseIndex];
    return {
      hasActiveWorkout: !!s.activeWorkout,
      exerciseName: ex?.exercise?.name ?? ex?.name ?? 'Workout in progress',
      reduceMotion: !!s.accessibility?.reduceMotion,
    };
  }));

  // Killed mid-workout: the restore puts the session back in the store while Today is on screen. This opens it, so the
  // person lands on the same exercise with the rest still counting, with no tap. Only from the first screen of the app:
  // someone already elsewhere (a notification, another tab) is left where they are.
  useEffect(() => {
    if (!hasActiveWorkout || reopened) return;
    reopened = true;
    const nav = navigation?.getState?.();
    const tab = nav?.routes?.[nav.index];
    if (tab?.name !== 'HomeTab' || (tab.state?.index ?? 0) > 0) return;
    const { workoutStartTime, lastActivityAt } = useAppStore.getState();
    if (shouldReopen({ startTime: workoutStartTime, lastActivityAt, launchedAt: LAUNCHED_AT, now: Date.now() })) openLiveWorkout(navigation);
  }, [hasActiveWorkout, navigation]);

  // A toast (the Undo one) is drawn above this bar, not over it.
  useToastClearance(hasActiveWorkout ? BAR_HEIGHT : 0);

  if (!hasActiveWorkout) return null;

  return (
    <Animated.View
      entering={reduceMotion ? undefined : SlideInDown.duration(motion.state)}
      exiting={reduceMotion ? undefined : SlideOutDown.duration(motion.exit)}
    >
      <PressableCard
        style={[styles.bar, live.bar]}
        // ActiveWorkout is registered in the Today and Train stacks, so this
        // opens the copy that is live (openLiveWorkout), through the tab
        // navigator (the F4 silent-drop class), with initial: false per the
        // lazy-tab rule.
        onPress={() => openLiveWorkout(navigation)}
        accessibilityLabel={`Workout in progress: ${exerciseName}. Return to your workout.`}
      >
        <LiveDot reduceMotion={reduceMotion} live={live.liveDot} />
        <Text style={[styles.exercise, live.exercise]} numberOfLines={1}>{exerciseName}</Text>
        <MiniBarStatus />
        <Ionicons name="chevron-up" size={16} color={t.colors.textMuted} />
      </PressableCard>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.sm,
    height: BAR_HEIGHT, paddingHorizontal: spacing.lg,
    backgroundColor: colors.surfaceElevated,
    borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.borderSubtle,
    ...shadow.sm,
  },
  liveDot: {
    width: 8, height: 8, borderRadius: circle(8),
    backgroundColor: colors.success,
  },
  exercise: { ...type.label, color: colors.textPrimary, flex: 1 },
  statusWrap: { flexDirection: 'row', alignItems: 'center', gap: spacing.xxs },
  statusTimer: {
    color: colors.primary, fontSize: fontSize.sm, fontFamily: fontFamily.semibold, fontWeight: fontWeight.semibold,
    fontVariant: ['tabular-nums'],
  },
  statusText: { ...type.captionStrong, color: colors.textMuted },
});

function setLabel(setsDone, target) {
  return target && setsDone < target
    ? `Set ${setsDone + 1} of ${target}`
    : `${setsDone} ${plural(setsDone, 'set')} done`;
}
