/**
 * ProgressPhotoPrompt (Photos LOOP-3, PHASE-2-WAVE3-DESIGN-SPEC D4).
 *
 * A calm, opt-in invitation back to a SECOND progress photo, offered ONLY on a
 * training/competence win the app already celebrates (a new PB, or a
 * session/consistency-streak milestone) inside WorkoutSummaryScreen. It is NEVER
 * offered on a weigh-in, a bodyweight change, a body-composition entry, a
 * calorie/macro event, or any schedule. The trigger is competence, full stop.
 *
 * This is an ED-safety-adjacent surface. It re-uses the shared fail-closed gate
 * (usePhotoSuppression) exactly, adds nothing parallel, and stays framed on a
 * TRAINING moment: no before/after, no transformation, no appearance or body or
 * weight language anywhere.
 *
 * Gates (all must pass, fail-closed — the card never flashes before they clear):
 *   1. usePhotoSuppression() — true (calm mode OR open ED flag OR any read
 *      failure) → NEVER render. Starts suppressed; only shows once it resolves
 *      false. Reused exactly; no parallel gate.
 *   2. Permanent opt-out — a one-tap "Don't ask again" persists OPTOUT_KEY
 *      ('photo_prompt_optout'); once set, never render again. A read failure of
 *      the flag fails closed (treated as opted out).
 *   3. Frequency ceiling — at most once per calendar day AND never twice for the
 *      same milestone id, persisted in SHOWN_KEY (mirrors the partner-moment
 *      ≤1/day + per-id dedupe idiom).
 *
 * The invitation is a dismissable Card appended inside the celebration surface,
 * never a modal, never a push.
 */

import { useEffect, useRef, useState } from 'react';
import { View, StyleSheet } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Card from './Card';
import Button from './Button';
import Icon from './Icon';
import Type from './Type';
import usePhotoSuppression from '../hooks/usePhotoSuppression';
import useAppStore from '../store/useAppStore';
import { spacing } from '../styles/theme';
import useTheme from '../hooks/useTheme';
import useStackAtLargeText from '../hooks/useStackAtLargeText';
import { todayLocalKey } from '../lib/dayKey';
import { track } from '../lib/telemetry';
import { logError } from '../lib/errorLog';

// Permanent opt-out flag (spec-mandated exact key). Once set, the invitation
// never renders again.
export const OPTOUT_KEY = 'photo_prompt_optout';
// Frequency state: { day: 'YYYY-MM-DD' (last day a prompt was shown),
// ids: [milestoneId, ...] (every milestone already shown, permanent) }. The day
// enforces the ≤1/day ceiling; the ids enforce the never-twice-per-milestone
// dedupe. ids accumulate across days (per-milestone is permanent, day-blind).
export const SHOWN_KEY = '@volyume_photo_prompt_shown_v1';

// Fail-closed read of the permanent opt-out flag: any read failure suppresses.
async function readOptedOut() {
  try {
    const v = await AsyncStorage.getItem(OPTOUT_KEY);
    return v === '1' || v === 'true';
  } catch (e) {
    logError('ProgressPhotoPrompt.readOptedOut', e, {});
    return true; // fail closed: unreadable → treat as opted out
  }
}

// Fail-closed read of the frequency state: an unreadable state resolves to
// "already shown today" so the prompt is suppressed rather than shown.
async function readShownState() {
  try {
    const v = await AsyncStorage.getItem(SHOWN_KEY);
    if (!v) return { day: null, ids: [] };
    const parsed = JSON.parse(v);
    return {
      day: typeof parsed?.day === 'string' ? parsed.day : null,
      ids: Array.isArray(parsed?.ids) ? parsed.ids : [],
    };
  } catch (e) {
    logError('ProgressPhotoPrompt.readShownState', e, {});
    return { day: todayLocalKey(), ids: [] }; // fail closed
  }
}

// Record an impression: stamp today (≤1/day) and log the milestone id
// (never-twice). Best-effort local persistence; never throws. The id log is
// capped so it cannot grow unbounded on a long-lived install.
async function recordShown(milestoneId) {
  try {
    const state = await readShownState();
    const ids = state.ids.includes(milestoneId) ? state.ids : [...state.ids, milestoneId];
    await AsyncStorage.setItem(
      SHOWN_KEY,
      JSON.stringify({ day: todayLocalKey(), ids: ids.slice(-200) }),
    );
  } catch (e) {
    logError('ProgressPhotoPrompt.recordShown', e, {});
  }
}

/**
 * @param {object} props
 * @param {string|null} props.milestoneId  The competence-event id (a PB or a
 *   session-streak milestone). Falsy → never renders. The caller passes this
 *   ONLY for a competence win, never for a body/weight event.
 * @param {() => void} props.onAddPhoto  Routes to the existing photo add flow.
 * @param {(shown: boolean) => void} [props.onDecided]  Called once the frequency and opt-out
 *   gates have answered, with whether the invitation is showing. The summary's one prompt slot
 *   (src/lib/summaryPromptSlot.js, F-453) reads it to hold the Community offer back only while
 *   this invitation is actually on the screen. Never called while the safety gate is closed.
 */
export default function ProgressPhotoPrompt({ milestoneId, onAddPhoto, onDecided }) {
  const t = useTheme();
  const stack = useStackAtLargeText();
  const suppressed = usePhotoSuppression();
  const [visible, setVisible] = useState(false);
  // Guards a double-impression: once an impression is recorded for a milestone
  // this mount, a benign re-render never re-fires telemetry or re-stamps state.
  const impressedRef = useRef(null);
  // The slot's callback is read at answer time; a new function each render must not re-run the gates.
  const onDecidedRef = useRef(onDecided);
  onDecidedRef.current = onDecided;

  // Competence + not-suppressed. Suppression starts true, so this is false on
  // first paint and the card never flashes before the gate resolves.
  const eligible = !!milestoneId && !suppressed;

  useEffect(() => {
    let alive = true;
    // Any gate failing hides the card outright (safety wins over persistence):
    // if suppression flips true mid-view, the invitation disappears.
    if (!eligible) { setVisible(false); return undefined; }
    (async () => {
      const [optedOut, shown] = await Promise.all([readOptedOut(), readShownState()]);
      if (!alive) return;
      const alreadyToday = shown.day === todayLocalKey();
      const seenThisMilestone = shown.ids.includes(milestoneId);
      if (optedOut || alreadyToday || seenThisMilestone) {
        setVisible(false);
        onDecidedRef.current?.(false);
        return;
      }
      setVisible(true);
      onDecidedRef.current?.(true);
      if (impressedRef.current !== milestoneId) {
        impressedRef.current = milestoneId;
        recordShown(milestoneId);
        // Telemetry is best-effort and lands only once the allow-list migration
        // is applied; feature key only, no PII, no values.
        const uid = useAppStore.getState().user?.id;
        track(uid, 'photo_prompt_shown').catch(() => {});
      }
    })();
    return () => { alive = false; };
  }, [eligible, milestoneId]);

  function handleAdd() {
    const uid = useAppStore.getState().user?.id;
    track(uid, 'photo_prompt_accepted').catch(() => {});
    setVisible(false);
    onAddPhoto?.();
  }

  function handleNotNow() {
    // Dismiss this instance only (the impression is already recorded, so it does
    // not return today or for this milestone).
    setVisible(false);
  }

  async function handleOptOut() {
    setVisible(false);
    try {
      await AsyncStorage.setItem(OPTOUT_KEY, '1');
    } catch (e) {
      logError('ProgressPhotoPrompt.optOut', e, {});
    }
  }

  if (!visible) return null;

  // LOC-868 (F-211): one primary ("Add a photo") and two quiet text actions, all
  // through Button, in the kit's panel with its own type roles. The bespoke
  // "Do not ask again" touchable and the three pill tiers are gone; the gates
  // above and the copy are untouched.
  return (
    <Card style={styles.card} accessibilityLabel="Mark the moment">
      <View style={styles.headerRow}>
        <Icon name="camera" role="row" color={t.colors.textMuted} />
        <View style={styles.headerText}>
          <Type role="labelStrong">Mark the moment</Type>
          {/* Design round 5 (X-004, 2026-12-20): two lines, not five; the invitation is the card itself, so it is not said twice. */}
          <Type role="sub" tone="muted" paragraph>The scale can&apos;t tell muscle from water. Photos can. Private to this phone.</Type>
        </View>
      </View>
      {/* Owner order 19 Dec 2026: one secondary action, then the two quiet choices as tertiary buttons at the
          standard size (a 48 dp target each), side by side, not tiny text beside a cream button. */}
      <Button
        title="Add a photo"
        variant="secondary"
        onPress={handleAdd}
        accessibilityLabel="Add a photo"
      />
      {/* Round 2 (M-004): at large text the two quiet choices stack, each the full width, so neither label wraps to three lines. */}
      <View style={[styles.actions, stack && styles.actionsStacked]}>
        <View style={styles.quiet}>
          <Button
            title="Not now"
            variant="tertiary"
            size="sm"
            onPress={handleNotNow}
            accessibilityLabel="Not now"
          />
        </View>
        <View style={styles.quiet}>
          <Button
            title="Don't ask again"
            variant="tertiary"
            size="sm"
            onPress={handleOptOut}
            accessibilityLabel="Don't ask again"
          />
        </View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.md },
  headerRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  headerText: { flex: 1, minWidth: 0, gap: spacing.xs },
  actions: { flexDirection: 'row', flexWrap: 'wrap', columnGap: spacing.sm, rowGap: spacing.xs },
  actionsStacked: { flexDirection: 'column', flexWrap: 'nowrap' },
  quiet: { flexGrow: 1, flexBasis: 0, minWidth: 96 },
});
