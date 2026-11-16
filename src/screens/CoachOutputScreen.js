import { createContext, useCallback, useContext, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  View, ScrollView, TouchableOpacity, StyleSheet, Linking, AccessibilityInfo,
} from 'react-native';
import Text from '../components/Text';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import useAppStore from '../store/useAppStore';
import { useShallow } from 'zustand/react/shallow';
import { runWeeklyCoach, mapCalsAdherence } from '../lib/weeklyCoach';
// Campaign 18: the week as one account, written from the engine's own context.
import { buildCoachStory } from '../lib/coachStory';
// Campaign 18 outcome follow-up: what changed, why, and what happened after.
import {
  buildInterventionRecord, INTERVENTION_KIND, interventionsFromHistory,
  classifyOutcome, observationWindowMet, outcomeCopy,
} from '../lib/coachIntervention';
import { reviewRecoveryLine } from '../lib/recoveryState';
// Campaign 18 job B: remembering that the user said no.
import { buildDeclineRecord, declinesFromHistory } from '../lib/coachDecline';
import { contextFacts } from '../lib/coachContext';
import { buildRampPositionLine } from '../lib/blockExplain';
import { buildHoldReceipt } from '../lib/coachLedger';
import { isCompletedCoachDecision } from '../lib/coachDecision';
import { COACH_OUTPUT_VIEWED_KEY_FOR } from '../lib/home/unseenCoachChange';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  getLatestCheckin,
  getRecentCheckins,
  getMorningWeights,
  getWeeklySessionStats,
  getWeeklyPRCount,
  getBestLiftThisWeek,
  getNutritionTargets,
  applyCoachCalorieAdjustmentAtomically,
  getUserBodyProfile,
  getBodyMetricLog,
  saveCoachOutput,
  getLatestCoachOutput,
  getCoachOutputHistory,
  getCoachOutputWeekStartsSince,
  getOpenEdPatternFlag,
  raiseEdPatternFlag,
  clearEdPatternFlag,
  getCurrentMesocycleWeek,
  getNextMesocycleWeek,
  getPlannedMuscleVolume,
  applyCoachTrainingAdjustmentAtomically,
  getActivePeakWeekPlan,
} from '../lib/database';
import { pushEdPatternFlagsNow } from '../lib/sync/tables/edPatternFlags';
import { getProgressScanCoachSummary } from '../lib/progressScanStore';
import {
  applyProgressScanCoachContext,
  resolveProgressScanCoachNote,
} from '../lib/progressScanCoachResolver';
import { getProgressScanHideExactPreference } from '../lib/progressScanPreferences';
// Integration wave (integration-plan.md §6): the v2 assessment receipt that
// extends the existing "Progress photo context" card. composeScanEvidencePacket
// is the shared v1-evidence-then-v2-packet composition (progressScanCheckInEvidence.js)
// also used by WeeklyCheckInScreen, so the two-step assembly lives in one place.
import { composeScanEvidencePacket, buildPhotoCorroborationBasis } from '../lib/progressScanCheckInEvidence';
import { confidenceChipLabel } from '../lib/progressScanResultsContract';
// Suppression unification (Wave 4): this screen already fails-closed on calm
// mode / an open ED-pattern flag with its own raw reads, reused across many
// features on this screen beyond the scan card (contest countdown, ED-lockout
// narrative, weekly-share suppression). Swapping the whole screen to the
// usePhotoSuppression() hook would mean restructuring this single large load
// effect and duplicating those reads against the hook's own async lifecycle,
// which is out of this wave's scope. Instead the scan-context suppression
// specifically is routed through the SAME pure OR the hook uses
// (isPhotoSuppressed), so a future change to that policy cannot silently
// drift between the hook and this screen.
import { isPhotoSuppressed } from '../hooks/usePhotoSuppression';
import { useToast } from '../components/Toast';
import { isCompetitionGoal } from '../lib/coachingGoals';
import { getCycleTracking } from '../lib/cyclePrefs';
import { contestCountdown, parseShowDate } from '../lib/contestCountdown';
import { getRecentIntakeSummary } from '../lib/food/db';
import { localWeekStartMs, localWeekEndMs, localDayKey } from '../lib/dayKey';
import { track as trackEngineEvent } from '../lib/engineTelemetry';
// NAV-4 (founder decision): the differential paywall no longer renders here.
// Its only audience is the free tier, which withProGuard keeps out of this
// screen, so the render was dead. It now lives in HomeScreen's banner stack.
import { SkeletonCard } from '../components/Skeleton';
import {
  learnEffectiveMaintenanceForUser,
  resolveEffectiveMaintenanceForUser,
} from '../lib/effectiveMaintenanceService';
import { readMaintenanceInputs } from '../lib/maintenanceInputs';
import { effectiveMaintenanceReceipt, resolveEffectiveMaintenance } from '../lib/effectiveMaintenance';
import { computeCalorieTargets, computeVolumeApply, computeDeloadVolume, deloadShare, computeDietBreakTargets, markApplied, isApplied, markDeclined, isDeclined } from '../lib/coachApply';
import { loadVolumeIncreaseHolds } from '../lib/coachApplySafety';
// D219 lane A3 (design 4.10): the check-in for a plan the new planner built is
// placed set by set. resolveCheckinPlan only reads; writeCheckinPlan runs on
// Apply. Both give way to today's path (null) for every other plan.
import { resolveCheckinPlan, writeCheckinPlan, checkinWithheld } from '../lib/checkinPlan';
// A1 (NU-3/4/6): pure display classifiers + row strings for honest Apply rows.
// They only CALL coachApply's real policy functions; nothing is recomputed.
import {
  classifyCalorieApply,
  floorHoldLine,
  floorClampLine,
  preTapTargetLine,
  signedEnergyChange,
} from '../lib/coachApplyView';
// NU-6: every energy figure this screen renders honours the kJ display
// preference, as the food domain already does. Engine values stay kcal.
import { formatEnergy, energyUnitLabel } from '../lib/format';
import { applyCoachAdjustmentToActivePlan, planNextWeek } from '../lib/food/mealPlanService';
import { buildPlanEditNarration } from '../lib/food/planExplain';
import { buildRegisteredCoachResponse, resolveRegister, withScience } from '../lib/coachRegister';
import { WELLBEING_KEY } from '../lib/wellbeing';
import {
  cancelMorningNotification,
  cancelMealReminders,
  cancelPlannedMealConfirm,
  relayMealRemindersFromPrefs,
  schedulePlannedMealConfirm,
  scheduleMorningWeightNotification,
  scheduleEveningWeightReminder,
} from '../lib/notifications';
import { logError } from '../lib/errorLog';
import CollapsibleSection from '../components/CollapsibleSection';
import Card from '../components/Card';
import BackHeader from '../components/BackHeader';
import EmptyState from '../components/EmptyState';
// L04-11: the jargon-translation layer (InfoTooltip + the single static,
// founder-signed-off glossary) already ships on 26 other files; this screen
// carries the coach's own vocabulary (deload, training volume, the smoothed
// weight trend) and had none of it wired in.
import InfoTooltip from '../components/InfoTooltip';
import { GLOSSARY } from '../lib/coachGlossary';
// M4 (audit 03b §3.3b): the Apply rows ride the Button primitive's
// idle → loading → success morph; the settle wrappers below animate the
// swap into the settled row state (Applied chip, or the NU-3 hold line).
import Button from '../components/Button';
import CoachingSetupCard from '../components/CoachingSetupCard';
import useCoachingSetUp from '../hooks/useCoachingSetUp';
import SectionLabel from '../components/SectionLabel';
import { appAlert } from '../components/AppAlert';
import Reanimated, { FadeIn, FadeOut, FadeInDown } from 'react-native-reanimated';
import { selectCoachOutputZones } from '../lib/coachOutputZones';
import { isGreatWeek } from '../lib/shareCard/greatWeek';
import { getTrainingStatus, gainCeilingFor } from '../lib/trainingStatus';
import { enforceEnergyChoice } from '../lib/energyChoiceEnforce';
import { colors, fontSize, fontWeight, spacing, radius, withAlpha, alpha, type, motion, letterSpacing, fontFamily } from '../styles/theme';
import useTheme from '../hooks/useTheme';
import { touchTarget } from '../styles/layout';
// CP-10 stage 3 (theming, item 1 coach-half polish, 2026-07-10): NO haptics
// import here. coachOutputApplyMorph.guard.test.js pins this screen as
// haptics-free by construction (a hold path must never accidentally buzz);
// that pre-existing safety guard is stricter than the campaign brief's
// per-surface exclusions, so every touchable on this screen stays haptic-free
// -- flagged as a STOP item in the campaign report rather than silently
// worked around.
import {
  ED_PATTERN_LOCKOUT_COPY,
  ED_PATTERN_CLEARED_COPY,
  RAPID_LOSS_CORRECTED_COPY,
  getEdSupportLink,
} from '../lib/whyThisTemplates';
import {
  DAY_NAMES_FULL,
  buildConfidenceLine,
  buildTimingLine,
  formatCoachingRateWeight,
  buildWeekRows,
  splitLead,
  weekRangeLabel,
  decisionAgeNote,
} from '../lib/coachOutput/viewCopy';
import {
  CardTitle,
  LinkRow,
  RapidLossAlert,
  TextRow,
  WeekRowsCard,
} from '../components/coachOutput/CoachOutputCards';
import { SettingRow } from '../components/SettingsPrimitives';
import { deriveSafetyState, withholdsWeightFigures } from '../lib/safetyState';
import useSafetyState from '../hooks/useSafetyState';

// D15 (founder ruling 2026-07-09, plan-G section 2.2/4, Q3 "both" placement):
// the adherence-why line's one-time seen-flag, same '@volyume_seen_*'
// once-ever convention as ActiveWorkoutScreen's info tip / DiaryScreen's
// hint captions. Shown once on the first real (non-baseline) weekly coach
// output, then never again. The other placement is ProSetupCompleteScreen.
const ADHERENCE_WHY_SEEN_KEY = '@volyume_seen_coach_adherence_why';

// ─── Sub-components ───────────────────────────────────────────────────────────

// M4 settle wrappers (audit 03b §3.3b). ApplyExit fades the Apply button
// out when it unmounts (to the Applied chip, or to a hold line) and never
// animates on mount, so screen load stays still. HoldEnter fades the NU-3
// hold line in ONLY when it arrives from a tap (`live`); a pre-tap hold
// rendered at load is static. Both self-gate on reduce motion and fall back
// to a plain View if the builders are unavailable (AnimatedRow's defensive
// shape), so they can never break the screen.
function ApplyExit({ children, style }) {
  const reduceMotion = useAppStore(s => s.accessibility?.reduceMotion);
  if (reduceMotion) return <View style={style}>{children}</View>;
  try {
    return (
      <Reanimated.View exiting={FadeOut.duration(motion.exit)} style={style}>
        {children}
      </Reanimated.View>
    );
  } catch (_) {
    return <View style={style}>{children}</View>;
  }
}

function HoldEnter({ live, children }) {
  const reduceMotion = useAppStore(s => s.accessibility?.reduceMotion);
  if (reduceMotion || !live) return <View>{children}</View>;
  try {
    return (
      <Reanimated.View entering={FadeIn.duration(motion.enter)}>
        {children}
      </Reanimated.View>
    );
  } catch (_) {
    return <View>{children}</View>;
  }
}

// A1 one-amber rule: `emphasis` marks the hero decision row (verdict-size
// label + the screen's ONE amber-filled Apply); every other row's Apply is
// the quiet outline variant. `detail` is the NU-4 pre-tap absolute/duration
// line; `holdNote` (NU-3) renders INSTEAD of the button when the computation
// would write nothing, so an Apply can never end in silence, `holdArrived`
// marks a tap-time hold so only that settle animates. `applyState` drives
// the Button morph; while it is 'success' the button stays mounted through
// its checkmark beat (the row is already applied underneath, so the chip
// waits for onApplySettled to avoid saying "Applied" twice at once).
// Campaign 18 job B: "Keep it as it is" is a real answer, and giving it a
// control is what lets Volyume tell a decision from an unopened screen.
// One solid action per screen (P1-03): the screen's Done is the solid primary
// UNLESS the hero decision is drawing its own solid Apply. The card that draws
// that Apply reports it, so Done follows what is actually on screen (a floor
// hold, a note, a change of zero, an applied row, manual autonomy or a held
// calm/ED state all hide the Apply, and then Done is the one action).
const HeroApplyContext = createContext(null);
function useReportSolidApply(shown) {
  const report = useContext(HeroApplyContext);
  const id = useId();
  useLayoutEffect(() => {
    if (!report) return undefined;
    report(id, shown);
    return () => report(id, false);
  }, [report, id, shown]);
}

function AdjustmentRow({
  onDecline, declined = false,
  iconName, label, note, detail, holdNote, holdArrived, applied,
  onApply, applyState = 'idle', onApplySettled, emphasis, tooltip,
}) {
  // CP-10 stage 3 (theming, item 1 coach-half polish, 2026-07-10): live theme.
  // See buildLiveStyles' header comment (defined below the frozen `styles`
  // block) for why.
  const t = useTheme();
  const live = buildLiveStyles(t);
  const settling = applyState === 'success';
  const showApply = (!!onApply && !applied && !holdNote) || settling;
  useReportSolidApply(!!emphasis && showApply);
  return (
    <View style={styles.adjustmentRow}>
      {/* D206 redesign: an actionable row wears the app's row idiom, the
          amber glyph on its tinted box (SettingRow, the Coach tab's NavRow);
          rows you cannot act on use a small grey glyph instead. */}
      <View style={[styles.adjustmentIconWrap, live.adjustmentIconWrap]}>
        <Ionicons name={iconName} size={18} color={t.colors.primary} />
      </View>
      <View style={styles.adjustmentContent}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs, flexWrap: 'wrap' }}>
          <Text style={emphasis ? [styles.adjustmentLabelHero, live.adjustmentLabelHero] : [styles.adjustmentLabel, live.adjustmentLabel]}>{label}</Text>
          {/* L04-11: the recovery-week (deload) row is the one jargon term
              named inline in an Apply row's label rather than a section
              header, so the gloss sits right next to it. */}
          {tooltip ? <InfoTooltip text={tooltip} size={13} /> : null}
          {applied && !settling && (
            <View style={[styles.appliedChip, live.appliedChip]}>
              <Ionicons name="checkmark" size={10} color={t.colors.success} />
              <Text style={[styles.appliedChipText, live.appliedChipText]}>Applied</Text>
            </View>
          )}
        </View>
        {note ? <Text style={[styles.adjustmentNote, live.adjustmentNote]}>{note}</Text> : null}
        {detail ? <Text style={[styles.adjustmentDetail, live.adjustmentDetail]}>{detail}</Text> : null}
        {holdNote && !applied ? (
          <HoldEnter live={holdArrived}>
            <Text style={[styles.adjustmentHold, live.adjustmentHold]}>{holdNote}</Text>
          </HoldEnter>
        ) : null}
      </View>
      {declined ? (
        <Text style={[styles.adjustmentDetail, live.adjustmentDetail]}>
          You chose to keep this as it is.
        </Text>
      ) : null}
      {showApply && (
        <ApplyExit style={styles.applySlot}>
          <Button
            title="Apply"
            variant={emphasis ? 'primary' : 'secondary'}
            size="sm"
            fullWidth={false}
            state={applyState}
            onSettled={onApplySettled}
            onPress={onApply}
            style={styles.applyPill}
            accessibilityLabel={`Apply: ${label}`}
          />
          {onDecline ? (
            <Button
              title="Keep as is"
              variant="secondary"
              size="sm"
              fullWidth={false}
              onPress={onDecline}
              style={styles.applyPill}
              accessibilityLabel={`Keep as is, do not apply: ${label}`}
            />
          ) : null}
        </ApplyExit>
      )}
    </View>
  );
}

// NU-4: the header drops the old "next week" claim (the write is indefinite);
// the calorie row states the post-tap absolute and honest duration BEFORE the
// tap. NU-3: a floor-held computation renders its reason instead of a button.
function NextWeekCard({
  adjustments, onApplyCalories,
  // Campaign 18 job B: declining is an action, so it gets a control.
  onDeclineCalories, declined = false,
  applyStateFor, onApplySettled,
  energyUnit, caloriePreview, calorieNotice, hero, heroRow,
  // D206: as the hero, the card carries the decision's eyebrow (the week)
  // and footer (the reason, the last change, confidence, the link).
  eyebrow = null, footer = null,
}) {
  const { calories } = adjustments;

  const calLabel =
    calories === null
      ? null
      : calories.change === 0
      ? 'Target stays the same'
      : signedEnergyChange(calories.change, energyUnit);

  // NU-3: the floor hold (pre-tap classification) or a tap-time notice
  // replaces the button; the row explains itself instead of no-opping.
  const calorieHold = caloriePreview?.kind === 'floor_hold'
    ? floorHoldLine(caloriePreview.floorKcal, energyUnit)
    : (calorieNotice ?? null);
  // NU-4: the pre-tap absolute + duration; on a partial clamp the figure is
  // the clamped one, named as the safe minimum. After a clamped apply the
  // row keeps saying what actually landed (NU-3 partial-clamp wording).
  const calorieDetail = calories?.applied
    ? (calories.clampedToFloor && calories.newKcal ? floorClampLine(calories.newKcal, energyUnit) : null)
    : ((caloriePreview?.kind === 'ok' || caloriePreview?.kind === 'floor_clamp')
        ? preTapTargetLine(caloriePreview.newKcal, energyUnit, { clampedToFloor: caloriePreview.kind === 'floor_clamp' })
        : null);
  // Only an actual change is applyable. "Hold at current target"
  // (change === 0) has nothing to write, so no button.
  const caloriesApplyable = calories !== null && calories.change !== 0 && !calories.applied && !calorieHold;

  return (
    <Card style={styles.card} elevated={hero} tone={hero ? 'primary' : undefined}>
      {eyebrow}
      <CardTitle title="Nutrition" />
      {calories !== null ? (
        <AdjustmentRow
          iconName="flame-outline"
          label={calories.applied && calories.newKcal
            ? `${calLabel} → ${formatEnergy(calories.newKcal, energyUnit)} ${energyUnitLabel(energyUnit)}/day`
            : calLabel}
          note={calories.note}
          detail={calorieDetail}
          holdNote={calorieHold}
          holdArrived={!!calorieNotice}
          applied={!!calories.applied}
          onApply={caloriesApplyable && !declined ? onApplyCalories : undefined}
          applyState={applyStateFor('calories')}
          onApplySettled={() => onApplySettled('calories')}
          emphasis={hero && heroRow === 'calories'}
          onDecline={caloriesApplyable && !declined ? onDeclineCalories : undefined}
          declined={declined}
        />
      ) : (
        <AdjustmentRow
          iconName="flame-outline"
          label="Calorie target stays the same"
          note="Nothing in your week calls for a change to your calories."
        />
      )}
      {footer}
    </Card>
  );
}

// Weekly training-volume signal as a confirm-then-apply card. Founder
// decision 2026-05-28: the coach owns weekly volume. Apply spreads the
// signal across every trained muscle in next week's planned volume.
// A zero signal is informational (no button); a non-zero signal with
// no upcoming week to write to (canApply false) shows the guidance but
// no button.
function TrainingNextWeekCard({
  output, onApply, canApply, applyStateFor, onApplySettled,
  deloadSuggested, deloadNote, onApplyDeload, hero, navigation,
  blockFinished = false,
  nextWeekIsDeload = false,
  currentWeekIsDeload = false,
  // D219 lane A3 (design 4.10): the words for a plan the new planner built
  // (checkinPlacement.describeCheckin), or null for every other plan.
  checkin = null,
  // C18 recovery-visibility amendment: the block's RESOLVED recovery state,
  // so this card can tell a mid-block recovery adjustment apart from the
  // block's own recovery week instead of calling both "your recovery week".
  currentRecoveryState = null,
  rampLine = null,
  eyebrow = null, footer = null,
}) {
  // CP-10 stage 3 (theming, item 1 coach-half polish, 2026-07-10): live theme.
  // See buildLiveStyles' header comment (defined below the frozen `styles`
  // block) for why.
  const t = useTheme();
  const live = buildLiveStyles(t);
  const signal = output.volumeSignal ?? 0;
  const applied = isApplied(output, 'training');
  const note = output.adjustments?.training?.note;
  const mag = Math.abs(signal);
  const setWord = mag === 1 ? 'set' : 'sets';
  // Stage 4: an upward apply never targets a recovery week's rows, and
  // the row must not read as an addable "+N sets" when it cannot be.
  const upwardBlocked = signal > 0 && nextWeekIsDeload;
  // FB-06 (D96): the same honesty inside the recovery week the user is
  // already in. Copy gate only -- applyable is already false here (there is
  // no next week in the block for canApply to resolve).
  const upwardInRecovery = signal > 0 && currentWeekIsDeload;
  // C18: the shared state sentence, or null when there is nothing to say.
  const recoveryReviewLine = reviewRecoveryLine(currentRecoveryState);
  const label =
    (upwardBlocked || upwardInRecovery) ? 'Volume stays the same through your recovery week'
    : signal > 0 ? `Add ${mag} ${setWord} to each muscle group`
    : signal < 0 ? `Pull back ${mag} ${setWord} per muscle group`
    : 'Volume stays the same';
  // D219 lane A3 (design 4.10): on a plan the new planner built the card names
  // where each added set goes, shows Apply for a hold as well as a step (and not
  // for +1, which is the plan's own climb), and says what happens if it is left.
  const v2 = !applied && !deloadSuggested ? checkin : null;
  const appliedHeading = applied ? (output.appliedAdjustments?.training?.checkinHeading ?? null) : null;
  const shownLabel = v2 ? v2.heading : (appliedHeading ?? label);
  const applyable = v2
    ? canApply && v2.showApply && !applied
    : canApply && signal !== 0 && !applied && !upwardBlocked;

  // When the coach calls a deload, the recovery week IS the training
  // decision, so it replaces the incremental volume row. Applying brings
  // it forward to next week.
  const deloadApplied = isApplied(output, 'deload');

  return (
    <Card style={styles.card} elevated={hero} tone={hero ? 'primary' : undefined}>
      {eyebrow}
      <CardTitle title="Training next week" tooltip={GLOSSARY.volume} />
      {deloadSuggested ? (
        <>
          <AdjustmentRow
            iconName="bed-outline"
            label={deloadApplied ? 'Recovery week set for next week' : 'Take a recovery week'}
            note={deloadApplied && output.appliedAdjustments?.deload?.sharePct
              // Review #4/#5 honesty: the target is the share of the
              // muscle's achieved peak CAPPED at its current row, so
              // "recent working volume" is the claim the maths supports,
              // not "heaviest completed week".
              ? `Recovery week eased to about ${output.appliedAdjustments.deload.sharePct}% of the sets each muscle has been doing recently.`
              : deloadNote}
            tooltip={GLOSSARY.deload}
            applied={deloadApplied}
            onApply={canApply && !deloadApplied ? onApplyDeload : undefined}
            applyState={applyStateFor('deload')}
            onApplySettled={() => onApplySettled('deload')}
            emphasis={hero}
          />
          {!canApply && !deloadApplied && (
            <View style={[styles.planNote, live.planNote]}>
              <Ionicons name="information-circle-outline" size={14} color={t.colors.textMuted} />
              <Text style={[styles.planNoteText, live.planNoteText]}>
                {blockFinished
                  ? 'This block has finished, so there is no upcoming week to change. Choose your next block on the Train tab.'
                  : 'Start your next training week to bring the recovery week forward.'}
              </Text>
            </View>
          )}
        </>
      ) : (
        <>
          <AdjustmentRow
            iconName="barbell-outline"
            label={applied && output.appliedAdjustments?.training?.musclesChanged
              ? `${shownLabel} · ${output.appliedAdjustments.training.musclesChanged} updated`
              : shownLabel}
            note={note}
            applied={applied}
            onApply={applyable ? onApply : undefined}
            applyState={applyStateFor('training')}
            onApplySettled={() => onApplySettled('training')}
            emphasis={hero}
          />
          {v2 ? (
            <View style={styles.checkinLines}>
              {[...v2.lines, ...v2.unplacedLines, v2.notRaisedLine, v2.ifLeft].filter(Boolean).map((line) => (
                <Text key={line} style={[styles.adjustmentNote, live.adjustmentNote]}>{line}</Text>
              ))}
            </View>
          ) : null}
          <View style={[styles.planNote, live.planNote]}>
            <Ionicons name="information-circle-outline" size={14} color={t.colors.textMuted} />
            <Text style={[styles.planNoteText, live.planNoteText]}>
              {blockFinished
                ? 'This block has finished, so there is no week for volume changes to go into yet. Choose your next block on the Train tab first.'
                // FB-06 (D96): the third honest branch, checked before the
                // next-week one so the copy names the week the user is
                // actually in. Inside the scheduled recovery week there is
                // no next week in this block at all, so the note used to
                // fall through to "These are next week's planned sets"
                // beside a row reading "Add 2 sets to each muscle group".
                // Copy gate only: weeklyCoach's numbers are unchanged and
                // the Apply button was already absent (canApply is false).
                // C18 recovery-visibility amendment: the state SENTENCE comes
                // from the one shared authority (reviewRecoveryLine), so this
                // review cannot describe the athlete's state differently from
                // Home, the next-workout label or Train. Only the clause about
                // what this CARD does stays local to the card.
                : currentWeekIsDeload
                  ? `Nothing is added this week. ${recoveryReviewLine ?? 'Volume changes start again with your next block.'}`
                  : upwardBlocked
                    ? 'Next week is your recovery week, so your coach will not add sets to it. Recovery weeks stay light on purpose.'
                    : recoveryReviewLine
                      ? `${recoveryReviewLine} ${rampLine ? `${rampLine} ` : ''}These are next week's planned sets. Each session can still adjust them on the day.`
                      : rampLine
                        ? `${rampLine} These are next week's planned sets. Each session can still adjust them on the day.`
                        : "These are next week's planned sets. Each session can still adjust them on the day."}
            </Text>
          </View>
          {/* CO-2: this card said what changed ("N updated") but never linked
              to the plan it changed, unlike its nutrition-side sibling two
              lines away (the food-level receipt's "See your meal plan" link,
              same component/style/a11y). Same pattern here, once applied. */}
          {applied && output.appliedAdjustments?.training?.musclesChanged && navigation ? (
            // Founder device report 2026-08-06 ("random look and feel, text
            // only links"): every quiet action on this screen converges on
            // the shared Button outline variant. Amber stays reserved for
            // the hero Apply (A1 one-amber rule).
            <Button
              title="See your updated plan"
              variant="secondary"
              size="sm"
              icon="barbell-outline"
              fullWidth={false}
              style={styles.quietActionSpace}
              onPress={() => navigation.navigate('PlansTab', { screen: 'Plans', initial: false })}
              accessibilityLabel="See your updated plan"
            />
          ) : null}
        </>
      )}
      {footer}
    </Card>
  );
}

// NU-4: the button drops the old "week" claim (the write has no expiry) and
// the card states the post-tap absolute + honest duration before the tap.
// NU-3: a tap-time null renders its reason (notice) instead of silence.
function DietBreakCard({ weeksInDeficit, continuityEvidenced = true, applied, onApply, applyState, onApplySettled, energyUnit, previewKcal, notice, allowApplyWithNotice = false, hero, eyebrow = null, footer = null }) {
  useReportSolidApply(!!hero && ((!applied && !!onApply && (!notice || allowApplyWithNotice)) || applyState === 'success'));
  // CP-10 stage 3 (theming, item 1 coach-half polish, 2026-07-10): live theme.
  // See buildLiveStyles' header comment (defined below the frozen `styles`
  // block) for why.
  const t = useTheme();
  const live = buildLiveStyles(t);
  const settling = applyState === 'success';
  return (
    <Card style={styles.dietBreakCard} elevated={hero} tone={hero ? 'primary' : undefined}>
      {eyebrow}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs, flexWrap: 'wrap' }}>
        <Text style={hero ? [styles.dietBreakTitleHero, live.dietBreakTitleHero] : [styles.dietBreakTitle, live.dietBreakTitle]}>Diet break worth considering</Text>
        <InfoTooltip text={GLOSSARY.maintenanceCalories} size={13} />
        {applied && !settling && (
          <View style={[styles.appliedChip, live.appliedChip]}>
            <Ionicons name="checkmark" size={10} color={t.colors.success} />
            <Text style={[styles.appliedChipText, live.appliedChipText]}>Applied</Text>
          </View>
        )}
      </View>
      <Text style={[styles.dietBreakBody, live.dietBreakBody]}>
        {!continuityEvidenced
          // C6 P-2 (D97-20): after a coaching gap, claim only the provable
          // set-age of the cut, never continuous deficit eating.
          ? `This cut has been set for ${weeksInDeficit} weeks. `
          : weeksInDeficit >= 8
            ? `You have been in a calorie deficit for ${weeksInDeficit} weeks. `
            : 'You have been in a calorie deficit for over eight weeks. '}
        {'A short break at maintenance calories, for one to two weeks, lets your body settle back and helps the next stretch of the cut work better. It is a suggestion, and setting maintenance calories changes your target from the moment you tap the button.'}
      </Text>
      <Text style={[styles.dietBreakFootnote, live.dietBreakFootnote]}>
        Based on the MATADOR trial (2017). This is a suggestion, not a requirement.
      </Text>
      {!applied && previewKcal != null ? (
        <Text style={[styles.adjustmentDetail, live.adjustmentDetail]}>{preTapTargetLine(previewKcal, energyUnit)}</Text>
      ) : null}
      {!applied && notice ? (
        <HoldEnter live>
          <Text style={[styles.adjustmentHold, live.adjustmentHold]}>{notice}</Text>
        </HoldEnter>
      ) : null}
      {((!applied && onApply && (!notice || allowApplyWithNotice)) || settling) && (
        <ApplyExit style={styles.applySlotStart}>
          <Button
            title="Set maintenance calories"
            variant={hero ? 'primary' : 'secondary'}
            size="sm"
            fullWidth={false}
            state={applyState}
            onSettled={onApplySettled}
            onPress={onApply}
            style={styles.applyPill}
            accessibilityLabel="Set maintenance calories for a diet break"
          />
        </ApplyExit>
      )}
      {footer}
    </Card>
  );
}

// ONE DAILY TRUTH (Campaign 17A, founder law). `MacroCycleCard` (the
// training-day / rest-day carb split) and `RefeedCard` (a single day raised
// to maintenance) used to be rendered here as confirm-then-apply cards. Both
// are gone, along with the coach output that fed them: a Volyume athlete
// trains whenever life allows, so a target that depends on knowing which
// calendar day they train is a guess. There is ONE base daily target.

// Lead review 2026-09-26 (plain-English sweep, accuracy): this section also
// carries the safety blocks. A rapid-loss correction RAISES calories and a
// lifted pause is not a hold, so "What stays the same" alone was untrue
// whenever one of them showed. The heading now names what is actually there;
// the ED-pattern and rapid-loss blocks themselves are untouched.
const SAFETY_DECISION_TYPES = ['ed_pattern_lockout', 'ed_pattern_cleared', 'rapid_loss_corrected'];
export function heldSectionLabel(decisions) {
  const list = Array.isArray(decisions) ? decisions : [];
  const safety = list.some((d) => SAFETY_DECISION_TYPES.includes(d?.type));
  const holds = list.some((d) => !SAFETY_DECISION_TYPES.includes(d?.type));
  if (safety && holds) return 'Safety checks, and what stays the same';
  if (safety) return 'Safety checks';
  return 'What stays the same';
}

function HeldDecisionsCard({ decisions, energyUnit }) {
  // CP-10 stage 3 (theming, item 1 coach-half polish, 2026-07-10): live theme.
  // No haptics in this card: it is a held-decision surface (hard exclusion,
  // campaign item 1 authority doc).
  //
  // D206 redesign (founder order 2026-09-26): the card sits under the
  // screen's "What we held" section label, so it carries no title of its
  // own. The structured safety blocks (ED pattern, rapid-loss compression)
  // render first, exactly as before, inside the card's own padding. Each
  // standard hold is one row: what was held, then why, split at the
  // engine sentence's first full stop (the words are untouched). The
  // previous-weeks shelf and its "See all weeks" button duplicated the
  // Coaching history screen, and the "See how Precision Coaching decides"
  // button duplicated the decision card's own link, so both now live once:
  // Coaching history under "Plan ahead", the method link on the decision.
  if (!decisions || decisions.length === 0) return null;
  const edLockout = decisions.find(d => d.type === 'ed_pattern_lockout');
  const edCleared = decisions.find(d => d.type === 'ed_pattern_cleared');
  const rapidLossCorrected = decisions.find(d => d.type === 'rapid_loss_corrected');
  const hasSafetyBlocks = !!(edLockout || edCleared || rapidLossCorrected);
  // Other decisions render as plain-reason rows; the structured variants
  // (ED-pattern, rapid-loss compression) render in their own rich blocks.
  const standardDecisions = decisions.filter(
    d => d.type !== 'ed_pattern_lockout' &&
         d.type !== 'ed_pattern_cleared' &&
         d.type !== 'rapid_loss_corrected',
  );
  return (
    <Card padding="none" style={styles.heldCard}>
      {hasSafetyBlocks ? (
        <View style={styles.heldSafety}>
          {edLockout ? <EdPatternLockoutBlock decision={edLockout} /> : null}
          {edCleared ? <EdPatternClearedBlock /> : null}
          {rapidLossCorrected ? <RapidLossCorrectedBlock decision={rapidLossCorrected} energyUnit={energyUnit} /> : null}
        </View>
      ) : null}
      {standardDecisions.map((d, i) => {
        const { title, sub } = splitLead(d.reason);
        return (
          <TextRow
            key={i}
            first={i === 0 && !hasSafetyBlocks}
            icon="pause-circle-outline"
            title={title}
            sub={sub}
          />
        );
      })}
    </Card>
  );
}

function EdPatternLockoutBlock({ decision }) {
  // CP-10 stage 3 (theming, item 1 coach-half polish, 2026-07-10): live theme.
  // See buildLiveStyles' header comment (defined below the frozen `styles`
  // block) for why. No haptics here: explicit ED-pattern-lockout exclusion
  // (campaign item 1 authority doc).
  const live = buildLiveStyles(useTheme());
  const [showReadMore, setShowReadMore] = useState(false);
  const supportLink = getEdSupportLink(
    // Best-effort locale: Intl.DateTimeFormat reports the device
    // locale. On a phone without an i18n setup we still get a sane
    // default from the helper's fallback chain.
    (() => {
      try { return Intl.DateTimeFormat().resolvedOptions().locale; } catch (_) { return null; }
    })(),
  );
  async function openSupport() {
    try { await Linking.openURL(supportLink.url); } catch (_) {}
  }
  useEffect(() => {
    // AY-7/D7: announce the card the moment it appears, so a TalkBack user
    // learns the hold happened without manually exploring the Coach tab
    // (precedent: PRCelebration.js's "must be ANNOUNCED, not just shown").
    // D7's hard constraint: read the already-approved on-screen copy
    // verbatim, no new or paraphrased ED-safety wording. This joins exactly
    // the same ED_PATTERN_LOCKOUT_COPY strings the Text nodes below render,
    // in the same order, one per line.
    try {
      AccessibilityInfo.announceForAccessibility(
        [
          ED_PATTERN_LOCKOUT_COPY.header,
          ED_PATTERN_LOCKOUT_COPY.title,
          ED_PATTERN_LOCKOUT_COPY.body,
          decision?.goalLockAdvanced ? ED_PATTERN_LOCKOUT_COPY.bodyGoalLockExtension : null,
          ED_PATTERN_LOCKOUT_COPY.bottomNote,
        ].filter(Boolean).join('\n'),
      );
    } catch (_) { /* best-effort, no-op without a screen reader */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <View style={[styles.edLockoutCard, live.edLockoutCard]}>
      <Text style={[styles.edLockoutHeader, live.edLockoutHeader]}>{ED_PATTERN_LOCKOUT_COPY.header}</Text>
      <Text style={[styles.edLockoutTitle, live.edLockoutTitle]}>{ED_PATTERN_LOCKOUT_COPY.title}</Text>
      <Text style={[styles.edLockoutBody, live.edLockoutBody]}>{ED_PATTERN_LOCKOUT_COPY.body}</Text>
      {decision?.goalLockAdvanced ? (
        <Text style={[styles.edLockoutBody, live.edLockoutBody]}>{ED_PATTERN_LOCKOUT_COPY.bodyGoalLockExtension}</Text>
      ) : null}
      {showReadMore ? (
        <View style={[styles.edLockoutReadMoreBox, live.edLockoutReadMoreBox]}>
          <Text style={[styles.edLockoutReadMoreText, live.edLockoutReadMoreText]}>{ED_PATTERN_LOCKOUT_COPY.readMoreBody}</Text>
        </View>
      ) : null}
      <View style={styles.edLockoutCtaRow}>
        <TouchableOpacity onPress={openSupport} style={[styles.edLockoutCtaPrimary, live.edLockoutCtaPrimary]} accessibilityRole="button">
          <Text style={[styles.edLockoutCtaPrimaryText, live.edLockoutCtaPrimaryText]}>
            {ED_PATTERN_LOCKOUT_COPY.ctaSupport} · {supportLink.name}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => setShowReadMore(v => !v)} style={[styles.edLockoutCtaGhost, live.edLockoutCtaGhost]} accessibilityRole="button">
          <Text style={[styles.edLockoutCtaGhostText, live.edLockoutCtaGhostText]}>
            {showReadMore ? 'Hide' : ED_PATTERN_LOCKOUT_COPY.ctaReadMore}
          </Text>
        </TouchableOpacity>
      </View>
      <Text style={[styles.edLockoutBottomNote, live.edLockoutBottomNote]}>{ED_PATTERN_LOCKOUT_COPY.bottomNote}</Text>
    </View>
  );
}

function EdPatternClearedBlock() {
  // CP-10 stage 3 (theming, item 1 coach-half polish, 2026-07-10): live theme.
  // See buildLiveStyles' header comment (defined below the frozen `styles`
  // block) for why.
  const live = buildLiveStyles(useTheme());
  useEffect(() => {
    // AY-7/D7: same announce-on-appearance treatment as the lockout block
    // above, reading ED_PATTERN_CLEARED_COPY verbatim (header, title, body,
    // in the order the Text nodes below render them). No new wording.
    try {
      AccessibilityInfo.announceForAccessibility(
        [
          ED_PATTERN_CLEARED_COPY.header,
          ED_PATTERN_CLEARED_COPY.title,
          ED_PATTERN_CLEARED_COPY.body,
        ].join('\n'),
      );
    } catch (_) { /* best-effort, no-op without a screen reader */ }
  }, []);
  return (
    <View style={[styles.edClearedCard, live.edClearedCard]}>
      <Text style={[styles.edClearedHeader, live.edClearedHeader]}>{ED_PATTERN_CLEARED_COPY.header}</Text>
      <Text style={[styles.edClearedTitle, live.edClearedTitle]}>{ED_PATTERN_CLEARED_COPY.title}</Text>
      <Text style={[styles.edClearedBody, live.edClearedBody]}>{ED_PATTERN_CLEARED_COPY.body}</Text>
    </View>
  );
}

// Move #3: rapid-loss compression structured block. Reuses the
// ed-cleared card style (calm green, not alert red) because the
// engine has already acted: this is reporting the action, not asking
// the user to do anything. The kcal delta on the row makes the
// magnitude explicit so the user sees the size of the change, not
// just that "something happened".
function RapidLossCorrectedBlock({ decision, energyUnit }) {
  // CP-10 stage 3 (theming, item 1 coach-half polish, 2026-07-10): live theme.
  // See buildLiveStyles' header comment (defined below the frozen `styles`
  // block) for why.
  const live = buildLiveStyles(useTheme());
  const delta = decision?.kcalDelta;
  return (
    <View style={[styles.edClearedCard, live.edClearedCard]}>
      <Text style={[styles.edClearedHeader, live.edClearedHeader]}>{RAPID_LOSS_CORRECTED_COPY.header}</Text>
      <Text style={[styles.edClearedTitle, live.edClearedTitle]}>{RAPID_LOSS_CORRECTED_COPY.title}</Text>
      <Text style={[styles.edClearedBody, live.edClearedBody]}>{RAPID_LOSS_CORRECTED_COPY.body}</Text>
      {/* NU-6: the figure (not the locked copy) honours the kJ preference. */}
      {typeof delta === 'number' && delta > 0 ? (
        <Text style={[styles.edClearedBody, live.edClearedBody]}>{`Daily target raised by ${signedEnergyChange(delta, energyUnit)}.`}</Text>
      ) : null}
    </View>
  );
}

// ─── Screens ──────────────────────────────────────────────────────────────────

function LoadingView() {
  const t = useTheme();
  return (
    <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingHorizontal: t.screenPadding, gap: spacing.md }}>
      <SkeletonCard height={72} />
      <SkeletonCard height={140} />
      <SkeletonCard height={180} />
      <SkeletonCard height={120} />
    </ScrollView>
  );
}

function InsufficientDataView({ dataNote, receipt, onClose }) {
  // CP-10 stage 3 (theming, item 1 coach-half polish, 2026-07-10): live theme.
  // See buildLiveStyles' header comment (defined below the frozen `styles`
  // block) for why.
  const t = useTheme();
  const live = buildLiveStyles(t);
  return (
    <ScrollView contentContainerStyle={[styles.content, { paddingHorizontal: t.screenPadding }]}>
      <Card style={styles.card}>
        <View style={styles.insufficientIconRow}>
          <Ionicons name="time-outline" size={32} color={t.colors.primary} />
        </View>
        <Text style={[styles.insufficientTitle, live.insufficientTitle]}>Not enough to go on yet.</Text>
        {/* A3 (audit 04 §4): the hold is a decision, so it renders as a full
            receipt, what the coach read, the rule it applied, and the named
            unlock date, not a bare "come back later" panel. The neutral
            (ED-flag) receipt has no rows by construction. */}
        {receipt?.ledger?.rows?.length ? (
          <View style={styles.receiptRows}>
            <Text style={[styles.receiptLabel, live.receiptLabel]}>{receipt.ledger.title}</Text>
            {receipt.ledger.rows.map((row) => (
              <View key={row.key} style={styles.receiptRow}>
                <Ionicons
                  name={row.done ? 'checkmark-circle' : 'ellipse-outline'}
                  size={14}
                  color={row.done ? t.colors.success : t.colors.textMuted}
                />
                <Text style={[styles.receiptRowText, live.receiptRowText]}>{row.label}</Text>
              </View>
            ))}
          </View>
        ) : null}
        <Text style={[styles.insufficientBody, live.insufficientBody]}>
          {receipt?.rule ?? dataNote ??
            'Your coach looks at your training and weight from day one. It waits until it has about two weeks of weigh-ins and a check-in before changing your calories or training volume. That way a change follows a real pattern, not one unusual week. Keep logging your sessions, your morning weight and your weekly check-in. The first change comes once the pattern is clear.'}
        </Text>
        {receipt?.unlockLine ? (
          <Text style={[styles.receiptUnlock, live.receiptUnlock]}>{receipt.unlockLine}</Text>
        ) : null}
      </Card>
      <Button
        title="Got it"
        onPress={onClose}
        size="lg"
        style={styles.doneBtn}
        textStyle={[styles.doneBtnText, live.doneBtnText]}
      />
    </ScrollView>
  );
}

// Shown when the coach load itself failed (network down, a cloud read threw).
// Distinct from InsufficientDataView so a transient error never masquerades as
// "you haven't logged enough", it offers a retry instead of a dead end.
function LoadErrorView({ onRetry, onClose }) {
  const t = useTheme();
  // D1 sweep (DD5): routed through the shared EmptyState primitive, the
  // same 'transient load failure, your data is safe' shape CoachReviewScreen.js
  // and BlockReflectionScreen.js already use, instead of a hand-built
  // Card/icon/title/body/Button/quiet-link layout.
  return (
    <ScrollView contentContainerStyle={[styles.content, { paddingHorizontal: t.screenPadding }]}>
      <EmptyState
        icon="cloud-offline-outline"
        title="Couldn't load your coach."
        text="Something went wrong fetching this week's data, usually a dropped connection. Everything you've logged is safe. Try again in a moment."
        actionLabel="Try again"
        onAction={onRetry}
        secondaryLabel="Close"
        onSecondary={onClose}
      />
    </ScrollView>
  );
}

// Progress-scan assessment receipt helpers (integration-plan.md §6/§7).
// Pure, exported for direct unit test (the rest of this screen's scan-context
// behaviour is source-guarded, see progressScanCoachIsolation.guard.test.js;
// these two are plain string helpers with no store/engine/screen state, so a
// real test is cheaper and more precise than another regex guard).

// The resolver's card body (progressScanCoachResolver.js decisionLine(), the
// calorie branch) already carries the exact same literal sentence as the v2
// receipt's usedSentence (progressScanCheckInEvidence.js NON_AUTHORITY_SENTENCE)
// by design -- both exist so every scan-derived render path states the same
// non-authority fact. Render it once: only surface the receipt's usedSentence
// line when the card body does not already contain it verbatim.
export function dedupeUsedSentence(bodyText, usedSentence) {
  if (!usedSentence) return null;
  if (typeof bodyText === 'string' && bodyText.includes(usedSentence)) return null;
  return usedSentence;
}

// Accessibility label summarising the assessment block: the receipt headline,
// plus the confidence tier in plain words when the scan was actually valid
// (matching the block's own visible confidence chip).
export function scanAssessmentAccessibilityLabel(packet) {
  if (!packet?.receipt) return '';
  const confidence = packet.status === 'valid' ? `, ${confidenceChipLabel(packet.confidenceTier)}` : '';
  return `Progress scan assessment: ${packet.receipt.headline}${confidence}`;
}

// ─── Main screen ──────────────────────────────────────────────────────────────

export default function CoachOutputScreen({ navigation, route }) {
  const toast = useToast();
  // Founder brief 2026-10-19 (coaching-first onboarding with an optional quick
  // start): until coaching is set up this screen shows the setup card only,
  // and the weekly coach run below never starts.
  const coachingSetUp = useCoachingSetUp();
  // Default to the current local week when no week is passed. The weekly
  // "your plan is ready" notification routes here with no params; without this
  // weekStart was undefined, which made getWeeklySessionStats build a NaN
  // window (0 sessions), weekRangeLabel render an Invalid Date, and the screen
  // fall through to the baseline view, the "building baseline" screen the user
  // saw on tapping the notification.
  // PM-01(a) (D96): the week this screen is scoped to. `redirectWeekStart` is
  // set once, by the loader, when the resolved week has NO check-in but a
  // completed decision exists for an earlier week: the screen then opens that
  // decision instead of computing a fresh verdict for a week the user has not
  // lived yet. The screen already accepted a weekStart param, so this is a
  // redirect, not new machinery.
  const [redirectWeekStart, setRedirectWeekStart] = useState(null);
  const weekStart = redirectWeekStart ?? route.params?.weekStart ?? localWeekStartMs();
  // F7: subscribe to just these fields (a bare useAppStore() re-renders on every store mutation).
  const { user, userProfile, units, bodyWeightUnits, tier: storeTier, energyUnit, reduceMotion } = useAppStore(useShallow(s => ({
    user: s.user,
    userProfile: s.userProfile,
    units: s.units,
    bodyWeightUnits: s.bodyWeightUnits,
    tier: s.tier,
    // NU-6: kJ display preference, same read as the food domain screens.
    energyUnit: s.accessibility?.energyUnit ?? 'kcal',
    reduceMotion: !!s.accessibility?.reduceMotion,
  })));
  // CP-10 stage 3 (theming, item 1 coach-half polish, 2026-07-10): live theme.
  // See buildLiveStyles' header comment (defined below the frozen `styles`
  // block) for why. Memoised on `t` (this screen is large and re-renders
  // often across the apply/settle state machine above).
  const t = useTheme();
  const live = useMemo(() => buildLiveStyles(t), [t]);
  // D228 item 2, tier c: the one safety read, taken before any early return.
  // It decides only whether the weekly weight figures print in "Your week"
  // (below); the decision, its numbers and the apply rows are not read from it.
  const safety = useSafetyState(user?.id);

  // Ultimate-Audit item 11 (D16, founder ruling 2026-07-10): apply-control
  // mode, read the same local-only way coachTone is read for register
  // resolution (userProfile?.coachTone ?? 'automatic', line ~1088 below).
  // Orthogonal to coachTone: this governs WHO confirms an adjustment, never
  // what the engine decides. Manual removes every Apply control below;
  // Coached and Collaborative both keep the SAME handlers wired -- the
  // effect after the load effect races Coached ahead of the tap when no
  // safety hold is open (output.autoApplyHoldActive), otherwise it falls
  // back to the identical confirm-first behaviour Collaborative always has.
  const coachAutonomy = userProfile?.coachAutonomy ?? 'collaborative';
  const applyDisabled = coachAutonomy === 'manual';

  const [output, setOutput] = useState(null);
  const [checkin, setCheckin] = useState(null);
  const [loading, setLoading] = useState(true);
  // Distinguishes a load failure (network/cloud threw) from a genuine
  // not-enough-data result, so a transient error shows a retry instead of the
  // misleading "building your baseline" screen. reloadKey re-runs the effect.
  const [loadError, setLoadError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [coachHistory, setCoachHistory] = useState([]);
  // Campaign 18: accepted interventions awaiting or carrying an outcome.
  const [priorInterventions, setPriorInterventions] = useState([]);
  const [applyingKey, setApplyingKey] = useState(null);
  // RB-10 (D96, Review B): applyingKey is state, so the guard in each Apply
  // handler is one render behind a same-frame double tap. Today both
  // invocations converge (every handler re-reads its base and writes
  // absolute values), but that is convergence by accident of shape; this
  // ref makes the entry guard synchronous, the same pattern the wizard and
  // the activation paths use.
  const applyingRef = useRef(false);
  // C1: the Coached walk's once-per-week attempt record (see the auto-apply
  // effect). Keys are `${adjustment}:${output.weekStart}`.
  const autoApplyAttemptedRef = useRef(new Set());
  // Food-level receipt after a calorie apply edits an active meal plan
  // ({ headline, body, deepLink, floorNote } from planExplain, or null).
  const [planEditNote, setPlanEditNote] = useState(null);
  // Seamless next-week meal setup from the check-in (founder 2026-06-15).
  const [planningWeek, setPlanningWeek] = useState(false);
  // Next mesocycle week that a training-volume apply would write to.
  // Loaded once on mount; null when there's no active block or the
  // current week is the last one (nothing to push volume into).
  const [nextTrainingWeekId, setNextTrainingWeekId] = useState(null);
  // D219 lane A3 (design 4.10): the check-in card's words for a plan the new
  // planner built: where each added set goes, what could not be placed, whether
  // Apply shows and what happens if the card is left. Null for every other
  // plan, which keeps today's card. A preview only: nothing is written until
  // the person taps Apply (D96).
  const [checkinV2, setCheckinV2] = useState(null);
  // CC33 D112 R5 (closes audit T2-25's copy half): the durable
  // reintroduction line - non-null while the current or next week's
  // planned volume carries rows stamped source 'reintroduction' (the
  // §23 ramp), so the build-back is named on every week it is
  // happening, not only in the one toast at episode end.
  const [rampNote, setRampNote] = useState(null);
  // Stage 1 (2026-08-09): when the active block is finished
  // (awaitingDecision) there is no upcoming week, so training applies
  // rightly disable; this flag lets the card SAY so instead of the apply
  // path dying silently (blueprint §3.5: the coach output carries the
  // block-finished state, not a mystery).
  const [blockAwaitingDecision, setBlockAwaitingDecision] = useState(false);
  // Stage 4 (2026-08-09): a positive volume apply must never land on a
  // recovery week's rows — a deload is light on purpose, and the peak-week
  // push would otherwise write extra sets straight into it.
  const [nextWeekIsDeload, setNextWeekIsDeload] = useState(false);
  // FB-06 (D96): whether the week the user is IN is the scheduled recovery
  // week. In week 6 of 6 there is no next row, so nextWeekIsDeload is false
  // and blockAwaitingDecision is false too (the block is in 'recovery', not
  // 'completed_awaiting_decision'), which left the card's note falling
  // through to the generic "These are next week's planned sets" beside a
  // row reading "Add 2 sets to each muscle group". There is no next week.
  const [currentWeekIsDeload, setCurrentWeekIsDeload] = useState(false);
  const [currentRecoveryState, setCurrentRecoveryState] = useState(null);
  // Stage 8: the live block position for the training card's ramp line.
  const [blockWeekForRamp, setBlockWeekForRamp] = useState(null);
  // Five-part coach response inputs (Theme A): weigh-ins inside the
  // displayed week, the calm-mode preference, and the check-in day name
  // for the forward-pull anchor. All best-effort; the response renders
  // fewer parts when any are missing.
  const [weighInsThisWeek, setWeighInsThisWeek] = useState(null);
  // A3: the held-decision receipt for the insufficient-data view (null when
  // the coach has enough data).
  const [holdReceipt, setHoldReceipt] = useState(null);
  const [calmMode, setCalmMode] = useState(false);
  // P1-03: the hero card's solid Apply reports itself here (see HeroApplyContext).
  const [solidApplyIds, setSolidApplyIds] = useState([]);
  const reportSolidApply = useCallback((id, shown) => {
    setSolidApplyIds((prev) => {
      if (shown === prev.includes(id)) return prev;
      return shown ? [...prev, id] : prev.filter((x) => x !== id);
    });
  }, []);
  // D15: the adherence-why line, shown only on the user's first real weekly
  // coach output (see ADHERENCE_WHY_SEEN_KEY above).
  const [showAdherenceWhy, setShowAdherenceWhy] = useState(false);
  const [progressScanCoachContext, setProgressScanCoachContext] = useState(null);
  const [checkinDayName, setCheckinDayName] = useState(null);
  // U-B-1 §3: the "More adjustments" secondary zone is collapsed by default.
  const [moreOpen, setMoreOpen] = useState(false);
  // A1 (NU-3/NU-4): the current nutrition targets + sex, captured at load so
  // the Apply rows can say BEFORE the tap what the tap would write, and when
  // the ED floor holds or clamps it. Refreshed after any apply that writes
  // nutrition_targets so the other rows re-classify against reality. Display
  // classification only; the tap path still re-reads at tap time.
  const [currentTargets, setCurrentTargets] = useState(null);
  const [liveMaintenanceAuthority, setLiveMaintenanceAuthority] = useState(null);
  const [dietBreakPreviewChanged, setDietBreakPreviewChanged] = useState(false);
  const [profileSex, setProfileSex] = useState(null);
  // NU-3: tap-time explanation when a compute nulls (a stale-suggestion
  // race); keyed by adjustment. An Apply must never end in silence.
  const [applyNotice, setApplyNotice] = useState({});
  // M4 (audit 03b §3.3b): presentational success-beat markers, keyed by
  // adjustment. The DATA truth (markApplied → setOutput) lands immediately,
  // the double-apply guards never wait on animation (fit rule 5); this only
  // keeps the Button mounted through its checkmark beat, after which
  // onSettled clears the key and the row swaps to its Applied chip. A floor
  // hold never sets a marker: holds settle into the NU-3 line, never a
  // success beat. The screen itself calls no haptic vocabulary; the amber
  // hero Apply fires the Button primitive's press-time selection tick (a
  // uniform press acknowledgement, not an outcome signal) and the commit
  // beat only on a real success, a hold reaches neither (03b §3.3f: a
  // safety hold is never a success or error buzz).
  const [applySettling, setApplySettling] = useState({});
  // Settling WINS over loading: once the write has landed and set the marker,
  // the row is 'success' even if the handler still holds applyingKey through a
  // secondary async tail (handleApplyCalories awaits the plan pull-through
  // AFTER markApplied). Without this precedence the row read 'loading' while
  // already applied, so the Button unmounted mid-beat and the Applied chip
  // flashed before the checkmark. The double-apply guard is unaffected: it
  // reads applyingKey/isApplied, not this presentational state.
  const applyStateFor = (key) => (
    applySettling[key] ? 'success' : (applyingKey === key ? 'loading' : 'idle')
  );
  const onApplySettled = (key) => {
    setApplySettling(s => {
      const next = { ...s };
      delete next[key];
      return next;
    });
  };
  // B4: contest countdown state. Visibility rules live in the pure lib
  // (docs/b4-contest-countdown-ed-review): any truthy wellbeing flag,
  // including a 'read_failed' sentinel from a failed read, hides it
  // entirely, so this surface fails CLOSED. Safety holds render above.
  const [countdown, setCountdown] = useState(null);
  // Campaign 1 P0-7 D12: derived outside the effect so the fail-closed
  // read (a missing profile is a positive screen) is also the effect's
  // dependency - it re-evaluates when the profile arrives.
  const countdownScoffPositive = userProfile == null || (userProfile.scoffScore ?? 0) >= 2;

  useEffect(() => {
    if (!user?.id || !isCompetitionGoal(userProfile?.trainingGoal)) {
      setCountdown(null);
      return undefined;
    }
    let cancelled = false;
    (async () => {
      const plan = await getActivePeakWeekPlan(user.id).catch(() => null);
      const showDateMs = parseShowDate(plan?.showDate);
      if (showDateMs === null) {
        if (!cancelled) setCountdown(null);
        return;
      }
      const openFlag = await getOpenEdPatternFlag(user.id).catch(() => 'read_failed');
      // Fail closed: read wellbeing raw so a genuine failure is distinguishable
      // from 'unspecified'. getWellbeingMode swallows failures, which would fail
      // OPEN here (calm false -> the countdown shows over a possibly-calm state).
      const wb = await AsyncStorage.getItem(WELLBEING_KEY).then((v) => v || 'unspecified').catch(() => 'read_failed');
      // D228 item 2: one composition (src/lib/safetyState.js); same verdict.
      const cdState = deriveSafetyState({ mode: wb, edFlag: openFlag });
      const calm = cdState.calm || cdState.readFailed;
      const state = contestCountdown({
        showDateMs,
        nowMs: Date.now(),
        edPatternOpen: openFlag,
        calmMode: calm,
        // Campaign 1 P0-7 D12: fail CLOSED when the profile itself is
        // unavailable - a missing profile must not read as a negative
        // wellbeing screen (the other two suppression reads on this
        // screen already fail closed; this one did not).
        scoffPositive: countdownScoffPositive,
      });
      if (!cancelled) setCountdown(state);
    })();
    return () => { cancelled = true; };
  }, [user?.id, userProfile?.trainingGoal, countdownScoffPositive]);

  // Activation funnel (lead activation ruling, 2026-09-03): fires once per
  // mount, the moment this screen actually renders a completed coaching
  // decision (isCompletedCoachDecision -- the same predicate that gates
  // Home's own "this week's decision" banner), never on a later re-render
  // caused by an Apply tap updating `output`. `hold` reads the same
  // heldDecisions array the held-decision card already renders from.
  // `first` uses a trackFirst-style seen key (AsyncStorage) rather than a
  // second query, since the event itself isn't a first_* name.
  const coachResultViewedRef = useRef(false);
  useEffect(() => {
    if (coachResultViewedRef.current) return;
    if (!user?.id || !isCompletedCoachDecision(output, checkin)) return;
    coachResultViewedRef.current = true;
    (async () => {
      try {
        const key = `@volyume_seen_coach_result_${user.id}`;
        const seen = await AsyncStorage.getItem(key).catch(() => null);
        if (!seen) await AsyncStorage.setItem(key, '1').catch(() => {});
        trackEngineEvent(user.id, 'coach_result_viewed', {
          first: !seen,
          hold: !!(output.heldDecisions && output.heldDecisions.length > 0),
        }).catch(() => {});
      } catch (_) { /* best-effort telemetry */ }
    })();
  }, [user?.id, output, checkin]);

  // Confirm-then-apply: write the suggested calorie change to
  // nutrition_targets only when the user taps Apply, then record it on
  // the coach output so the row flips to "Applied" and can't be applied
  // twice. Current targets are re-read at tap time so we never scale
  // from a stale snapshot.
  async function handleApplyCalories() {
    if (applyingRef.current || applyingKey || !user?.id || !output) return;
    if (isApplied(output, 'calories')) return;
    setPlanEditNote(null); // clear any stale receipt before re-applying
    applyingRef.current = true;
    setApplyingKey('calories');
    try {
      const current = await getNutritionTargets(user.id);
      const change = output.adjustments?.calories?.change ?? 0;
      // Sex feeds the ED calorie floor (1500 male / 1200 female) in the Apply
      // path, mirroring nutritionEngine. Read the body profile (source of sex);
      // fall back to userProfile.
      const bodyProfile = await getUserBodyProfile(user.id).catch(() => null);
      const sex = bodyProfile?.sex ?? userProfile?.sex ?? null;
      // NU-3: classify against the just-read targets so a null can never end
      // the spinner silently. The floor hold is named as the floor; anything
      // else gets a plain reason. The clamp flag rides into the applied row
      // so a partial write says what actually landed.
      const check = classifyCalorieApply(current, change, sex);
      const computed = computeCalorieTargets(current, change, sex);
      if (!computed) {
        setApplyNotice(n => ({
          ...n,
          calories: check.kind === 'floor_hold'
            ? floorHoldLine(check.floorKcal, energyUnit)
            : 'Nothing to apply right now. Your targets have changed since this was suggested.',
        }));
        return;
      }
      // Release-gate fix (matches handleApplyDietBreak's existing contract
      // below): the visible absolute target is part of consent. This screen
      // can stay mounted (tab switch, not unmount) while the athlete's
      // targets change elsewhere - another screen recalculating them, or a
      // cross-device sync landing in the background - so the row's
      // pre-tap preview (caloriePreview, built from the currentTargets
      // state at last render) can go stale relative to what a fresh read
      // right now would actually produce. Applying the fresh value
      // unconditionally would persist and receipt a number the athlete was
      // never shown. Refresh and require a second tap instead, exactly as
      // the diet-break row already does.
      if (Number(caloriePreview?.newKcal) !== Number(computed.newKcal)) {
        setCurrentTargets(current);
        setApplyNotice(n => ({
          ...n,
          calories: 'Your targets changed. Review the updated amount, then tap again.',
        }));
        return;
      }
      // The requested step and the step that actually landed can differ at
      // the calorie floor. Everything downstream must follow the latter or
      // the accepted-intervention record and meal plan will disagree with the
      // authoritative nutrition target.
      const appliedChange = computed.newKcal - Number(current.targetKcal);
      // CAMPAIGN 18 OUTCOME FOLLOW-UP. The structured truth this change
      // leaves behind, written only here - on the user's deliberate tap - so
      // Volyume can never score a change it proposed and they declined.
      const updated = markApplied(output, 'calories', {
        newKcal: computed.newKcal,
        ...(check.kind === 'floor_clamp' ? { clampedToFloor: true } : {}),
        intervention: buildInterventionRecord({
          kind: INTERVENTION_KIND.CALORIE_TARGET,
          appliedAtMs: Date.now(),
          direction: Math.sign(appliedChange),
          magnitude: Math.abs(appliedChange),
          appliedValue: computed.newKcal,
          because: output?.limiters?.nutrition?.because ?? null,
          // The facts that were GOOD when this was authorised, so a later
          // read can tell whether it was decided on real evidence.
          authorisedBy: contextFacts(output?.context)
            .filter((f) => f.signal === 'good')
            .map((f) => f.key),
          heldConstant: (output?.adjustments?.training?.signal === 'hold') ? ['training'] : [],
          baseline: output?.context?.weight?.trend
            ? { key: 'weight.trend', value: output.context.weight.trend.value }
            : null,
          goalPhase: output?.goalPhase ?? null,
          maintenanceAuthority: output?.effectiveMaintenance?.authority ?? null,
        }),
      });
      // C3 (final audit 2026-10-17): the new target and its applied receipt
      // are ONE commit (applyCoachCalorieAdjustmentAtomically). As two writes,
      // an app killed between them left the target moved with no receipt, so
      // Apply was offered again and a second tap could stack another step on
      // an already-moved target. Now either both land or neither does: a
      // throw here reaches the outer catch with nothing changed.
      await applyCoachCalorieAdjustmentAtomically({
        userId: user.id,
        targets: computed.targets,
        coachOutput: { weekStart, ...updated },
      });
      setCurrentTargets(computed.targets);
      await AsyncStorage.setItem(
        '@volyume_nutrition_targets', JSON.stringify(computed.targets),
      ).catch(() => {});
      setOutput(updated);
      setApplySettling(s => ({ ...s, calories: true }));
      trackEngineEvent(user.id, 'coach_recommendation_accepted', { kind: 'calories' }).catch(() => {});

      // If the user is on a generated meal plan, pull the same calorie
      // change THROUGH the plan at the food level and show the coach
      // saying what moved (the transparent-coach moat, at the gram of
      // rice). Floor-clamped inside the service; silent when off-plan.
      try {
        // C1: the plan-edit narration follows the same register resolution as
        // the five-part response (tone preference wins, automatic falls back
        // to experience), so the coach never mixes tones on one screen.
        const register = resolveRegister({
          coachTone: userProfile?.coachTone ?? 'automatic',
          // RC-2 (D96, Review C): the wizard writes `experience`;
          // `experienceLevel` has no producer anywhere, so Automatic
          // resolved to the beginner register for EVERY user, including
          // those who answered "Competitive - 5+ years". Read both keys.
          experienceLevel: userProfile?.experienceLevel ?? userProfile?.experience ?? null,
          trainingAgeYears: userProfile?.trainingAgeYears ?? null,
        });
        const { change: planChange } = await applyCoachAdjustmentToActivePlan(user.id, {
          adjustmentKcal: appliedChange,
          targetSnapshot: computed.targets,
          minimumKcal: check.floorKcal,
        });
        const narration = buildPlanEditNarration(planChange, { register });
        setPlanEditNote(narration);
      } catch (e) {
        // Off-plan is the common, silent case; but a real persist failure
        // should be observable rather than vanish.
        logError('CoachOutputScreen.applyPlanEdit', e, { userId: user?.id });
      }
    } catch (e) {
      logError('CoachOutputScreen.handleApplyCalories', e, { userId: user?.id });
      // Nothing was written (the apply is one commit), so say so plainly.
      setApplyNotice(n => ({ ...n, calories: 'That did not apply, so nothing has changed. Please try again.' }));
    } finally {
      setApplyingKey(null);
      applyingRef.current = false;
    }
  }

  // CAMPAIGN 18 JOB B. Declining is a deliberate act, not the absence of a
  // tap. Without an explicit control Volyume could not tell "they said no"
  // from "they never opened the screen", and only the first of those is a
  // decision worth remembering.
  async function handleDeclineCalories() {
    if (applyingRef.current || applyingKey || !user?.id || !output) return;
    if (isApplied(output, 'calories') || isDeclined(output, 'calories')) return;
    const change = output?.adjustments?.calories?.change;
    if (!change) return;
    try {
      const updated = markDeclined(output, 'calories', {
        decline: buildDeclineRecord({
          domain: 'nutrition',
          kind: 'calorie_target',
          direction: Math.sign(change),
          magnitude: Math.abs(change),
          // The CIRCUMSTANCES, so a later week can tell whether anything has
          // actually moved since they said no.
          signature: output?.evidenceSignature ?? null,
          declinedAtMs: Date.now(),
        }),
      });
      await saveCoachOutput(user.id, { weekStart, ...updated });
      setOutput(updated);
      trackEngineEvent(user.id, 'coach_recommendation_declined', { kind: 'calories' }).catch(() => {});
    } catch (e) {
      logError('CoachOutputScreen.handleDeclineCalories', e, { userId: user?.id });
    }
  }

  // Confirm-then-apply for the weekly training volume signal (founder
  // decision 2026-05-28: the coach owns weekly volume). Apply spreads
  // the signal across every trained muscle in next week's planned
  // volume, each clamped to its own [mev, mrv]. Source tagged 'coach'
  // so it's distinguishable from the template ramp and the per-session
  // adaptive writes.
  async function handleApplyTraining() {
    if (applyingRef.current || applyingKey || !user?.id || !output) return;
    if (isApplied(output, 'training')) return;
    const delta = output.volumeSignal ?? 0;
    if (!nextTrainingWeekId) return;
    // D219 lane A3 (design 4.10): a hold has an Apply only where the card shows
    // one, on a plan the new planner built. On every other plan a zero signal
    // is informational, exactly as before.
    if (!delta && !checkinV2?.showApply) return;
    // Stage 4: never add sets to a recovery week (the card explains this
    // instead of offering the button; this guard is the backstop).
    if (delta > 0 && nextWeekIsDeload) return;
    applyingRef.current = true;
    setApplyingKey('training');
    try {
      // CC31 (section 20): the per-muscle apply re-checks eligibility at
      // APPLY time, never from the stale proposal. An increase never
      // lands on a muscle under an active capability episode, nor on one
      // the user flagged sore at this week's check-in (PD-7: the
      // structured answer, consumed at its own grain). Reductions and
      // unaffected muscles are untouched. D112 R3 (closes audit T2-19):
      // a failed re-check WITHHOLDS the increase for this run - the
      // capability lane fails safe, never body-wide on a guess.
      let holdMuscles = new Set();
      if (delta > 0) {
        // Capability and soreness are one fail-closed read unit. In particular,
        // a rejected check-in query is unknown soreness, never "no soreness".
        holdMuscles = await loadVolumeIncreaseHolds(user.id);
      }
      if (delta > 0 && holdMuscles === null) {
        // D112 R3: the re-check did not happen, so nothing is known about
        // what this user is training around. Wait, say so calmly, retry.
        toast.show('Volyume could not check Injuries & limitations just now, so this increase waits. Try again in a moment.', { variant: 'warning' });
        return;
      }
      // D219 lane A3 (design 4.10): for a plan the new planner built the step
      // is placed set by set and carried into the later weeks, recomputed now
      // from what is on the device (never from the card the person saw). Null
      // for every other plan, which takes today's path below, unchanged.
      const v2 = await resolveCheckinPlan({
        userId: user.id, profile: userProfile, signal: delta, withheld: checkinWithheld(output), holdMuscles,
      });
      if ((!v2 && !delta) || (v2 && (v2.nextWeekId !== nextTrainingWeekId || !v2.card.showApply))) {
        // The plan moved on since the card was drawn (a new week, a rebuilt
        // plan). Nothing is written, and the tap does not end in silence.
        toast.show('Your plan changed since this card was shown, so nothing was applied. Open your coaching decision again to see the latest.', { variant: 'warning' });
        return;
      }
      let changes;
      if (v2) {
        await writeCheckinPlan(v2);
        changes = v2.nextWeekChanges;
      } else {
        const rows = await getPlannedMuscleVolume(nextTrainingWeekId);
        changes = computeVolumeApply(rows, delta, holdMuscles);
      }
      // D219 lane A3: what the receipt keeps of a check-in on a new-planner plan.
      const v2Details = v2 ? {
        checkinKind: v2.plan.kind,
        checkinStep: v2.plan.step,
        checkinHeading: v2.card.heading,
        exercisesAdded: v2.plan.opened.length,
      } : null;
      const updated = markApplied(output, 'training', {
        volumeDelta: delta, musclesChanged: v2 ? new Set(v2.changes.map((c) => c.muscle)).size : changes.length,
        ...v2Details,
        // Campaign 18: same record, training side. Judged on recovery and
        // performance rather than on the scale, which is what the old
        // outcome pairing got wrong.
        intervention: buildInterventionRecord({
          // A hold adds and removes nothing: a null kind builds no volume-start
          // record, so nothing is judged later and no later increase waits on it.
          kind: (v2 && !delta) ? null : INTERVENTION_KIND.VOLUME_START,
          appliedAtMs: Date.now(),
          direction: Math.sign(delta),
          magnitude: Math.abs(delta),
          because: output?.limiters?.training?.because ?? null,
          authorisedBy: contextFacts(output?.context)
            .filter((f) => f.signal === 'good')
            .map((f) => f.key),
          heldConstant: (output?.adjustments?.calories == null) ? ['nutrition'] : [],
          baseline: output?.context?.recovery?.systemic
            ? { key: 'recovery.systemic', value: output.context.recovery.systemic.value }
            : null,
          // C18 adversarial closure job B2: BOTH readings the change will be
          // judged against, taken at the moment it is applied. Recovery alone
          // could not tell "the extra work bought progress at a fair cost"
          // apart from "the extra work bought nothing", which is the whole
          // question a volume change asks.
          baselines: {
            'training.progress': output?.context?.training?.progress?.value ?? null,
            'recovery.systemic': output?.context?.recovery?.systemic?.value ?? null,
          },
          goalPhase: output?.goalPhase ?? null,
        }),
      });
      await applyCoachTrainingAdjustmentAtomically({
        userId: user.id,
        weekStart,
        mesocycleWeekId: nextTrainingWeekId,
        changes,
        coachOutput: { weekStart, ...updated },
      });
      setOutput(updated);
      setApplySettling(s => ({ ...s, training: true }));
      trackEngineEvent(user.id, 'coach_recommendation_accepted', { kind: 'volume' }).catch(() => {});
    } catch (e) {
      logError('CoachOutputScreen.handleApplyTraining', e, { userId: user?.id });
    } finally {
      setApplyingKey(null);
      applyingRef.current = false;
    }
  }

  // Confirm-then-apply for an early deload (founder decision 2026-05-28:
  // "what's done in real life"). Applying brings the recovery week
  // forward: next mesocycle week is flipped to a deload (is_deload, RIR
  // backed off) and its planned volume cut to the floor (source 'coach').
  // ActiveWorkoutScreen reads is_deload off that week to drive the
  // deload prescription (week-1 weight, easy effort) when the user gets
  // there. The block's scheduled final deload stays; the coach
  // re-evaluates each week. blockAdvisor only advises, it never writes,
  // so there is nothing to reconcile against on the write side.
  async function handleApplyDeload() {
    if (applyingRef.current || applyingKey || !user?.id || !output) return;
    if (isApplied(output, 'deload')) return;
    if (!nextTrainingWeekId) return;
    applyingRef.current = true;
    setApplyingKey('deload');
    try {
      // Register D227 lane B (spec E3, H4): on an AUTHORED plan the reduction
      // week serves the plan's Reduction column at its own effort (RIR 3, the
      // same exercises at normal reps), and the block's planned reduction week
      // is released when it falls within 2 weeks of this one. Every other plan
      // takes the strain-scaled path below, unchanged.
      // eslint-disable-next-line global-require
      const { resolveAuthoredReductionApply } = require('../lib/library/authoredCoachIO');
      const authoredApply = await resolveAuthoredReductionApply(user.id, nextTrainingWeekId);
      let changes;
      let sharePctApplied = null;
      if (authoredApply) {
        changes = authoredApply.changes;
      } else {
        const rows = await getPlannedMuscleVolume(nextTrainingWeekId);
        // Stage 7 (§3.4): the deload lands at the strain-scaled share of
        // each muscle's ACHIEVED peak this block rather than a flat MEV
        // cut. Strain maps from the persisted weekly recovery read; a
        // failed peak load degrades to the legacy flat cut, never blocks.
        // eslint-disable-next-line global-require
        const { getAchievedWeeklyPeaks } = require('../lib/blockLedgerRunner');
        const peaks = await getAchievedWeeklyPeaks(user.id).catch(() => null);
        const strainScore = output.recoveryFlag === 'deload_suggested' ? 4
          : output.recoveryFlag === 'concerned' ? 2 : 0;
        changes = computeDeloadVolume(rows, peaks ? { peaks, strainScore } : null);
        sharePctApplied = peaks ? Math.round(deloadShare(strainScore) * 100) : null;
      }
      const updated = markApplied(output, 'deload', {
        weekId: nextTrainingWeekId, musclesChanged: changes.length,
        // Stage 8 (§3.6): the applied share, so the card can explain the
        // recovery dose from what actually happened — null when the
        // legacy flat cut ran (no peaks available).
        sharePct: sharePctApplied,
        ...(authoredApply ? { plannedReductionReleased: !!authoredApply.release } : {}),
      });
      await applyCoachTrainingAdjustmentAtomically({
        userId: user.id,
        weekStart,
        mesocycleWeekId: nextTrainingWeekId,
        changes,
        coachOutput: { weekStart, ...updated },
        setDeload: true,
        // D227 E3/H4: the authored reduction week's own effort, and the
        // planned reduction week released in the same commit.
        ...(authoredApply ? { deloadRirTarget: authoredApply.rirTarget, releaseWeek: authoredApply.release } : {}),
      });
      // Only publish deload UI truth after the week, every volume target and
      // the applied receipt committed together.
      setNextWeekIsDeload(true);
      setOutput(updated);
      setApplySettling(s => ({ ...s, deload: true }));
      trackEngineEvent(user.id, 'coach_recommendation_accepted', { kind: 'deload' }).catch(() => {});
    } catch (e) {
      logError('CoachOutputScreen.handleApplyDeload', e, { userId: user?.id });
    } finally {
      setApplyingKey(null);
      applyingRef.current = false;
    }
  }

  // Confirm-then-apply for a diet break (founder decision 2026-05-28:
  // maintenance week). Applying raises the deficit back to maintenance
  // (stored tdee) for the week, protein held, fat + carbs scaled. Same
  // destination as the calorie apply (nutrition_targets), so it flows to
  // every diary surface that reads the targets. Re-reads current targets
  // at tap time so it never scales from a stale snapshot.
  async function handleApplyDietBreak() {
    if (applyingRef.current || applyingKey || !user?.id || !output) return;
    if (isApplied(output, 'dietBreak')) return;
    applyingRef.current = true;
    setApplyingKey('dietBreak');
    try {
      const current = await getNutritionTargets(user.id);
      const bodyProfile = await getUserBodyProfile(user.id).catch(() => null);
      const sex = bodyProfile?.sex ?? userProfile?.sex ?? null;
      // D214 addendum 4 (BM-14): the resolver's inputs through the one
      // mapping every surface uses (maintenanceInputs.js); the weight is the
      // latest weigh-in, as on every other surface, not the profile's.
      const dietBreakInputs = await readMaintenanceInputs(user.id, { userProfile, targets: current, profile: bodyProfile });
      const freshAuthority = await resolveEffectiveMaintenanceForUser(user.id, dietBreakInputs);
      const computed = computeDietBreakTargets(
        current,
        sex,
        freshAuthority.resolved.effectiveMaintenanceKcal,
      );
      if (!computed) {
        // NU-3: never a silent no-op. A diet-break null means there is no
        // deficit left to raise (the floor cannot block an increase).
        setApplyNotice(n => ({
          ...n,
          dietBreak: 'Nothing to raise. Your target already sits at or above maintenance.',
        }));
        setDietBreakPreviewChanged(false);
        return;
      }
      // The visible absolute target is part of consent. If live inputs moved
      // since the card loaded, refresh the preview and require a second tap
      // instead of applying a number the athlete was never shown.
      if (Number(dietBreakPreviewKcal) !== Number(computed.newKcal)) {
        setCurrentTargets(current);
        setLiveMaintenanceAuthority(freshAuthority.resolved);
        setDietBreakPreviewChanged(true);
        setApplyNotice(n => ({
          ...n,
          dietBreak: 'Your maintenance estimate changed. Review the updated target, then tap again.',
        }));
        return;
      }
      const updated = markApplied(output, 'dietBreak', {
        newKcal: computed.newKcal,
        maintenanceAuthority: effectiveMaintenanceReceipt(freshAuthority.resolved),
      });
      // C3: target and receipt in one commit, as the calorie row above.
      await applyCoachCalorieAdjustmentAtomically({
        userId: user.id,
        targets: computed.targets,
        coachOutput: { weekStart, ...updated },
      });
      setCurrentTargets(computed.targets);
      await AsyncStorage.setItem(
        '@volyume_nutrition_targets', JSON.stringify(computed.targets),
      ).catch(() => {});
      setOutput(updated);
      setApplySettling(s => ({ ...s, dietBreak: true }));
      // kind: 'other' -- dietBreak is not one of the calories/volume/deload
      // buckets and stays out of the small enum rather than growing it.
      trackEngineEvent(user.id, 'coach_recommendation_accepted', { kind: 'other' }).catch(() => {});
      setLiveMaintenanceAuthority(freshAuthority.resolved);
      setDietBreakPreviewChanged(false);
    } catch (e) {
      logError('CoachOutputScreen.handleApplyDietBreak', e, { userId: user?.id });
      // Nothing was written (the apply is one commit), so say so plainly.
      setApplyNotice(n => ({ ...n, dietBreak: 'That did not apply, so nothing has changed. Please try again.' }));
    } finally {
      setApplyingKey(null);
      applyingRef.current = false;
    }
  }

  useEffect(() => {
    async function load() {
      const checkin = await getLatestCheckin(user.id, weekStart);
      // PM-01(a) / PM-03 (D96): a week with no check-in is not a week the
      // coach has reviewed. Running the engine on it produced the
      // low-adherence verdict from an empty week ("get back to your full
      // plan", on a Monday morning), PERSISTED it, and Home then advertised
      // it as this week's decision -- while the Coach tab, using the
      // completed-decision predicate, correctly said nothing. It also
      // permanently retired the week-one trial ledger, the one surface built
      // to make the loop visible before the first review.
      //
      // A real weekly check-in always sets an energy score (step 0 is
      // required), so that is the "this week was reviewed" signal, exactly as
      // WeeklyCheckInScreen's own alreadyDone test uses it. With no check-in
      // for this week, open the latest COMPLETED decision instead; if there
      // is none, the screen still renders (the hold receipt / baseline view
      // below) but nothing is written. No engine change: weeklyCoach and
      // coachApply are untouched.
      const weekWasCheckedIn = checkin?.energyScore != null;
      if (!weekWasCheckedIn && redirectWeekStart == null) {
        const latestOutput = await getLatestCoachOutput(user.id).catch(() => null);
        const latestWeek = Number(latestOutput?.weekStart);
        if (Number.isFinite(latestWeek) && latestWeek < weekStart) {
          const latestCheckin = await getLatestCheckin(user.id, latestWeek).catch(() => null);
          if (isCompletedCoachDecision(latestOutput, latestCheckin)) {
            setRedirectWeekStart(latestWeek);
            return; // the effect re-runs against the reviewed week
          }
        }
      }
      // COMP-026 (A): the adaptive-TDEE resize needs ~4+ weeks of weight to
      // reach 'high' confidence and size the calorie change from real energy
      // balance instead of the blunt fixed step. A 14-day window capped
      // confidence at 'low', leaving that path dead in production. Widen to a
      // 60-day window; confidence is distinct-calendar-day based
      // (ewmaCoverageWeeks) so the wider fetch can't be gamed by same-day logs.
      const weights = await getMorningWeights(user.id, 60);
      // Weigh-ins inside the displayed week feed the five-part response's
      // acknowledgement and cue. Counted here so the pure builder never
      // needs a DB read. Counted as DISTINCT local days, never raw rows:
      // the engine's hold and confidence credit one weigh-in per morning
      // (weeklyCoach weighInDayCount), so a same-morning double log must
      // not show the user more credit than the engine gave.
      try {
        // C5: the next local Monday, not +168h (a DST week is 167 or 169h).
        const weekEnd = localWeekEndMs(weekStart);
        setWeighInsThisWeek(new Set(
          weights
            .filter(w => Number.isFinite(Number(w.loggedAt)) && Number(w.loggedAt) >= weekStart && Number(w.loggedAt) < weekEnd)
            .map(w => localDayKey(Number(w.loggedAt)))
        ).size);
      } catch (_) { setWeighInsThisWeek(null); }
      // Calm mode tightens the response the same way an open ED flag does
      // (no rate language, no weigh-in counts), per the COMP-004 rules.
      // Fail closed: an unreadable wellbeing read tightens the response (calm),
      // matching the open-ED-flag path; getWellbeingMode swallows failures.
      const wbMode = await AsyncStorage.getItem(WELLBEING_KEY).then((v) => v || 'unspecified').catch(() => 'read_failed');
      // D228 item 2: one composition (src/lib/safetyState.js); same verdict.
      const wbState = deriveSafetyState({ mode: wbMode, edFlag: null });
      const calmNow = wbState.calm || wbState.readFailed;
      const hideExactScanRanges = await getProgressScanHideExactPreference();
      setCalmMode(calmNow);
      // Check-in day for the forward-pull anchor; same preference read as
      // HomeScreen. Falls back to "the next check-in" when unset. The numeric
      // day also feeds the A3 hold receipt's unlock date below.
      let checkinDayNum = 0;
      try {
        const rawPrefs = await AsyncStorage.getItem('@volyume_notification_prefs');
        if (rawPrefs) {
          const prefs = JSON.parse(rawPrefs);
          if (Number.isFinite(prefs?.checkinDay)) {
            checkinDayNum = prefs.checkinDay;
            setCheckinDayName(DAY_NAMES_FULL[prefs.checkinDay] ?? null);
          }
        }
      } catch (_) { /* forward line falls back to "the next check-in" */ }
      const sessionStats = await getWeeklySessionStats(user.id, weekStart);
      const prs = await getWeeklyPRCount(user.id, weekStart);
      const nutrition = await getNutritionTargets(user.id);

      // Food intake (trailing 7 days) + body composition feed the calorie
      // safety floor and the adaptive-TDEE sizing. Without these the RED-S
      // FFM floor can never fire and the adherence correction stays neutral.
      // Campaign 1 P0-7 D1: a FAILED intake read must be distinguishable
      // from a genuinely empty diary - the old catch returned the exact
      // "no food logged" shape, so a food-DB error silently disabled the
      // RED-S FFM floor gate and a calorie cut could proceed on a user
      // already at or below their floor. The engine holds any cut when
      // readFailed is set.
      const intake = await getRecentIntakeSummary(user.id).catch(() => ({ avgKcal: null, daysLogged: 0, readFailed: true }));
      const bodyProfile = await getUserBodyProfile(user.id).catch(() => null);
      const latestBf = (await getBodyMetricLog(user.id, 60).catch(() => []))
        .find(m => m.bodyFatPercent != null) ?? null;
      // D214 addendum 4 (BM-14): the resolver's inputs through the one
      // mapping every surface uses (maintenanceInputs.js): the saved targets'
      // goal before the profile's, the latest body composition with its
      // source. The coach's own inputs below (latestBf, the weights) are
      // unchanged.
      const maintenanceInputs = await readMaintenanceInputs(user.id, { userProfile, targets: nutrition, profile: bodyProfile, weights });
      const maintenanceAuthority = await resolveEffectiveMaintenanceForUser(user.id, maintenanceInputs, { weights, intake });

      // A1 (NU-3/NU-4): keep the just-read targets + sex for the pre-tap
      // Apply-row classification, and clear any stale tap-time notices.
      setCurrentTargets(nutrition ?? null);
      setProfileSex(bodyProfile?.sex ?? userProfile?.sex ?? null);
      setApplyNotice({});
      setDietBreakPreviewChanged(false);

      // ALGO-004: map the check-in's stored calorie answer
      // ('yes'/'no'/'untracked') onto the engine vocabulary via the single
      // shared helper in weeklyCoach, so the persistence and runtime
      // vocabularies can't drift. 'no' splits to under/over from the logged
      // average vs target (so the adherence-sized correction and the
      // differential paywall gate, which only count under/over, actually fire);
      // with no in-app food data it stays a neutral off-target. Done here at the
      // boundary, not in the DB, so the stored value and the frozen build are
      // untouched.
      const mapCals = (raw, avgKcal) => mapCalsAdherence(raw, avgKcal, nutrition?.targetKcal);
      const engineCheckin = checkin
        ? { ...checkin, calsAdherence: mapCals(checkin.calsAdherence, intake.avgKcal) }
        : checkin;
      // NU-1: the narration layer (buildOffItems/buildFocus and the registered
      // coach response) speaks the same engine vocabulary
      // (hit/under/over/untracked), so the MAPPED check-in is what goes into
      // state. Storing the raw 'yes'/'no' row left every calorie branch of the
      // narration dead: "Off target" never appeared in "what was off".
      setCheckin(engineCheckin);

      // Compute weeksInPhase from stored start timestamp
      const phaseStartedAt = userProfile?.phaseStartedAt ?? null;
      const weeksInPhase = phaseStartedAt
        ? Math.max(1, Math.floor((Date.now() - phaseStartedAt) / (7 * 86400000)) + 1)
        : 1;
      // C6 P-2 (D97-20): distinct phase weeks with a saved weekly run,
      // plus the week being run now. Bounds the engine's CLAIM copy (week
      // label, diet-break wording) so months away are never narrated as
      // continuously coached months; the phase clock above is untouched.
      const evidencedWeeksInPhase = phaseStartedAt
        ? new Set([...(await getCoachOutputWeekStartsSince(user.id, phaseStartedAt)), weekStart]).size
        : 1;

      // Compute consecutivePoorRecoveryWeeks from recent check-ins
      const recentCheckins = await getRecentCheckins(user.id, 4);
      // C6 Phase 26 (D97): "consecutive" means adjacent CALENDAR weeks.
      // These runs used to iterate ROWS, so a months-long gap chained an
      // ancient week onto today's and a returning user's first hard week
      // counted as the "second consecutive" - false certainty in both
      // directions (lapse-is-not-failure law). A row joins the run only
      // when it is the expected next-older week; a gap ends the run.
      // consecutiveGrade3RecoveryWeeks below is deliberately NOT
      // adjacency-gated: it certifies the ABSENCE of persistent fatigue,
      // and an unknown gap must keep withholding that certification.
      const WEEK_STEP_MS = 7 * 86400000;
      const isAdjacent = (expected, ws) =>
        expected == null || (ws != null && Math.abs(ws - expected) <= 86400000);
      const consecutivePoorRecoveryWeeks = (() => {
        // Campaign 1 P0-7 D2: a row with NO recorded scores is no evidence
        // and must not terminate the run - the old ?? 3 defaults made a
        // partial row (e.g. the sleep-only row the workout summary writes)
        // silently reset this counter to 0, and matrixDeload hard-gates on
        // it. Only recorded values count or end the run.
        let count = 0;
        let expected = null;
        for (const ci of recentCheckins) {
          const ws = ci.weekStart ?? null;
          if (!isAdjacent(expected, ws)) break; // a calendar gap ends the run
          expected = ws != null ? ws - WEEK_STEP_MS
            : (expected != null ? expected - WEEK_STEP_MS : null);
          const e = ci.energyScore;
          const s = ci.sorenessScore;
          if (e == null && s == null) continue; // no evidence: skip, never break
          if ((e != null && e <= 2) || (s != null && s >= 4)) count++;
          else break;
        }
        return count;
      })();

      // Stage 4 review remediation: consecutive PRIOR weeks already in
      // grade-3 soreness territory (the poor-recovery counter above only
      // sees energy <= 2 / soreness >= 4). Same unbroken-run derivation,
      // but the current week's own check-in is excluded — it is the week
      // being judged, not its history.
      const consecutiveGrade3RecoveryWeeks = (() => {
        // Campaign 1 P0-7 D3: this counter certifies the ABSENCE of
        // persistent fatigue so the peak-week softening may fire (an
        // upward-leaning move). Unknown history cannot certify absence:
        // a missing soreness score counts as grade-3 territory (the run
        // continues) rather than as the old ?? 2 "not sore" that broke
        // the run at 0 and unlocked the softening. This withholds an
        // upgrade on unknowns - it never proposes anything downward, so
        // no pain is manufactured.
        let count = 0;
        for (const ci of recentCheckins) {
          if ((ci.weekStart ?? 0) >= weekStart) continue; // this week's row
          if (ci.sorenessScore == null || ci.sorenessScore >= 3) count++;
          else break;
        }
        return count;
      })();

      // Compute consecutiveOffTargetWeeks from recent coach outputs.
      // C6 Phase 26 (D97): chain only when the last output is the
      // immediately previous week - getLatestCoachOutput has no age
      // bound, so a six-month-old off-target output used to increment on
      // the first run after a return, as though the absent months were
      // consecutive off-target weeks. (The sibling
      // lastCalAdjustmentWeeksAgo below already counts real elapsed
      // weeks; this brings the counter to the same standard.)
      // C2 (final audit 2026-10-17): the PREVIOUS week's output, never this
      // week's own row. Unbounded, a same-week reopen read back the row this
      // run saved on first open, so the off-target counter recomputed from
      // itself (to 0, then persisted) and the cooldown counted 0 weeks since
      // the change this very week had only proposed, hiding it. Bounded, a
      // reopen feeds the engine exactly what the first open did.
      const lastOutput = await getLatestCoachOutput(user.id, { beforeWeekStart: weekStart });
      const lastOutputAdjacent = lastOutput?.weekStart != null
        && Math.abs(weekStart - lastOutput.weekStart - WEEK_STEP_MS) <= 86400000;
      const consecutiveOffTargetWeeks = lastOutputAdjacent && lastOutput?.trend?.onTarget === false
        ? (lastOutput?.consecutiveOffTargetWeeks ?? 0) + 1
        : 0;

      // D15 (founder ruling 2026-07-09, plan-G section 3): consecutiveExceededWeeks,
      // same derivation style as consecutivePoorRecoveryWeeks directly above
      // (iterate the same recentCheckins rows, most-recent-first, count the
      // unbroken run, break at the first non-match). "Exceeded" is the
      // check-in's own stored trainingPerformance verdict (checkinDerive.js's
      // over-performance case), not a newly invented metric.
      const consecutiveExceededWeeks = (() => {
        let count = 0;
        let expected = null;
        for (const ci of recentCheckins) {
          const ws = ci.weekStart ?? null;
          // C6 Phase 26 (D97): same adjacency rule - ancient "exceeded"
          // weeks chained across a gap fed the D15 faster-update path
          // with false upward evidence.
          if (!isAdjacent(expected, ws)) break;
          expected = ws != null ? ws - WEEK_STEP_MS
            : (expected != null ? expected - WEEK_STEP_MS : null);
          if (ci.trainingPerformance === 'exceeded') count++;
          else break;
        }
        return count;
      })();

      // Last calorie adjustment direction (from previous output)
      const lastCalAdjustmentDirection = lastOutput?.adjustments?.calories?.change
        ? (lastOutput.adjustments.calories.change > 0 ? 'up' : 'down')
        : null;
      // ALGO-005: real elapsed weeks since the last calorie change, not a binary
      // 1/99. Each saved output carries lastCalAdjustmentWeekStart (the week a
      // change was last applied, carried forward across holds), so the two-week
      // cooldown counts the actual elapsed weeks rather than treating "adjusted
      // last week" and "adjusted ten weeks ago" the same. 99 when no calorie
      // change has ever been recorded.
      const prevCalAdjustmentWeekStart = lastOutput?.lastCalAdjustmentWeekStart ?? null;
      const lastCalAdjustmentWeeksAgo = prevCalAdjustmentWeekStart != null
        ? Math.max(0, Math.round((weekStart - prevCalAdjustmentWeekStart) / (7 * 86400000)))
        : 99;

      // ED-pattern detector context (Move #2). Build the rolling
      // weekly history from the recent check-ins we already loaded.
      // Each entry: { energy, adherence, hasCheckin, hasFoodData }.
      // Most-recent-first to match the detector's contract.
      // PIPE-005: recover the direction (under/over) of each past week's
      // calorie adherence. For every recent check-in week, read that week's own
      // trailing-7-day intake average (anchored to the week-ending day-key) and
      // map a plain 'no' into under/over against the current target. Older weeks
      // are judged against the current target, which is an approximation when
      // the target has since changed, but it recovers the direction the
      // multi-week logic needs instead of dropping it.
      const recentWeeklyHistory = await Promise.all(recentCheckins.map(async (ci) => {
        let weekAvg = null;
        if (ci.weekStart) {
          try {
            const weekEndKey = localDayKey(ci.weekStart + 6 * 86400000);
            const weekIntake = await getRecentIntakeSummary(user.id, weekEndKey);
            weekAvg = weekIntake?.avgKcal ?? null;
          } catch (_) { /* leave null; mapCals keeps a neutral off-target */ }
        }
        return {
          energy: ci.energyScore ?? null,
          adherence: mapCals(ci.calsAdherence, weekAvg),
          hasCheckin: true,
          // Food data presence is best-judged at the check-in row:
          // hasFoodData true when calsAdherence was tracked.
          hasFoodData: ci.calsAdherence != null && ci.calsAdherence !== 'untracked',
        };
      }));
      const goalLockAdvanced = !!userProfile?.goalLockAdvanced;
      // ED-safety, fail CLOSED: a transient flag read maps to the truthy
      // 'read_failed' sentinel so the weekly-share suppress stays true at a
      // possibly-flagged user (matches the contest-countdown read above).
      const openFlag = await getOpenEdPatternFlag(user.id).catch(() => 'read_failed');
      const edPatternOpen = !!openFlag;
      const scanCoachSummary = await getProgressScanCoachSummary(user.id, {
        suppressed: isPhotoSuppressed(calmNow, edPatternOpen),
      }).catch(() => null);


      // Stage 4 (2026-08-09): week-in-block fatigue context. A finished
      // block awaiting the user's decision is NOT a live week, so it
      // passes null and the engine runs context-free.
      const mesoWkForCoach = await getCurrentMesocycleWeek(user.id).catch(() => null);
      const liveBlockWeek = mesoWkForCoach && !mesoWkForCoach.awaitingDecision ? mesoWkForCoach : null;
      // Stage 8 (§3.6): the ramp position for the training card's note.
      // Only for the CURRENT week (review #11: the block position is
      // always live, so attaching it to a past week's output mismatched
      // the two), and carrying the WRITTEN planned totals for this and
      // next week so the climb claim derives from the plan, not the
      // week index (review #7). Totals are best-effort: without them the
      // line simply makes no climb claim.
      const viewingCurrentWeek = weekStart === localWeekStartMs();
      let rampWeek = null;
      if (viewingCurrentWeek && liveBlockWeek) {
        rampWeek = { weekIndex: liveBlockWeek.weekIndex, plannedWeeks: liveBlockWeek.plannedWeeks };
        try {
          // eslint-disable-next-line global-require
          const { getPlannedMuscleVolumeForBlock } = require('../lib/database');
          const planRows = await getPlannedMuscleVolumeForBlock(liveBlockWeek.mesocycleId);
          const weekTotal = (wk) => planRows
            .filter(r => (r.week_index ?? r.weekIndex) === wk)
            .reduce((acc, r) => acc + (r.planned_sets ?? 0), 0);
          rampWeek.thisWeekSets = weekTotal(liveBlockWeek.weekIndex);
          rampWeek.nextWeekSets = weekTotal(liveBlockWeek.weekIndex + 1);
        } catch (_e) { /* climb claim simply stays silent */ }
      }
      setBlockWeekForRamp(rampWeek);

      // C10G F-6: the block-so-far strength slope, the alternative route to
      // the top performance grade (D91-9). Only for a LIVE block, and only
      // ever a real reading: a read failure or a block with no usable
      // strength series passes null, which leaves the engine's legacy
      // PR-only performance read exactly as it was.
      let blockSlopePct = null;
      if (liveBlockWeek) {
        // eslint-disable-next-line global-require
        const { computeLiveBlockSlopePct } = require('../lib/blockLedgerRunner');
        blockSlopePct = await computeLiveBlockSlopePct(user.id).catch(() => null);
      }

      // CAMPAIGN 18 outcome follow-up: the interventions the user has actually
      // ACCEPTED, read BEFORE the run so the anti-oscillation gate can see
      // them. Best-effort - a read failure yields no records, which leaves
      // the engine's pre-Campaign-18 behaviour exactly as it was.
      const coachOutputHistory = await getCoachOutputHistory(user.id, 8).catch(() => []);
      const priorInterventions = interventionsFromHistory(coachOutputHistory);
      setPriorInterventions(priorInterventions);
      // CAMPAIGN 18 job B: what the user has already said no to.
      const priorDeclines = declinesFromHistory(coachOutputHistory);
      // C18 adversarial closure job B4: the volume dials the athlete holds
      // themselves. A volume outcome read against a muscle they set by hand
      // is CONFOUNDED, not a verdict on our change. Best-effort: an empty
      // list on failure leaves the loop exactly as it was. D219 (founder
      // answer 2026-10-05, "Remove the editor"): nobody holds such a dial any
      // more, so the getter is inert and this list is always empty.
      // eslint-disable-next-line global-require
      const { getManualVolumeMuscles } = require('../lib/effectiveLandmarks');
      const manualVolumeMuscles = await getManualVolumeMuscles(user.id).catch(() => []);

      // Campaign 23 R2 (D99, superseding D18's render-time-only split): the
      // coarse corroboration basis — {eligible, scanDirection} only, never a
      // score/band/estimate/id — derived pre-run from the same bounded,
      // suppression-aware scan summary loaded above. The engine resolves the
      // 'supports' direction against its OWN emitted trend and applies its
      // one-step rule under its own senior blocked-set (ED hold, FFM floor,
      // rapid-loss, safety hold, SCOFF, calm), so the recorded, synced and
      // displayed confidence are one value.
      const photoCorroborationBasis = buildPhotoCorroborationBasis(scanCoachSummary, { nowMs: Date.now() });
      // CC31 (section 20): the physicalConstraint fact, assembled from the
      // capability lane's own reads. Best-effort: any failure passes null
      // and the engine behaves exactly as before the fact existed.
      let physicalConstraint = null;
      try {
        // eslint-disable-next-line global-require
        const { loadCapabilityResolveState, capabilityKnown, blockingConflicts } = require('../lib/capability/resolve');
        const capState = await loadCapabilityResolveState(user.id, {});
        if (!capabilityKnown(capState)) throw new Error('capability state unavailable');
        // D112 R8: held episodes drive no constraint-aware coaching -
        // the user asked the app to wait, so the fact excludes them.
        const episodeIds = new Set((capState.restrictions ?? [])
          .filter((r) => r.role === 'episode' && r.adaptationMode !== 'hold').map((r) => r.id));
        if (episodeIds.size) {
          // eslint-disable-next-line global-require
          const { getAllExercises } = require('../lib/database');
          // eslint-disable-next-line global-require
          const { getCapabilityWeekNote } = require('../lib/capability/weekNote');
          const library = await getAllExercises();
          const affected = new Set();
          for (const ex of library) {
            if (!ex?.primaryMuscle) continue;
            // Decision layer (D112 R4): allowed exercises do not count a
            // muscle as constraint-affected - clinician rules excepted.
            if (blockingConflicts(capState, ex).some((c) => !c.unknown && episodeIds.has(c.constraintId))) {
              affected.add(ex.primaryMuscle);
            }
          }
          const note = await getCapabilityWeekNote(user.id, weekStart).catch(() => null);
          // D112 R4 (audit T2-18): the rules' own subject ("standing
          // work", "overhead work with your left arm") rides the fact,
          // so coach copy can name what the USER actually recorded
          // rather than attributing derived muscle lists to them as
          // their own words. Null when no short honest name exists -
          // the phrase module's own law - and copy falls back without
          // the attribution.
          let subject = null;
          try {
            // eslint-disable-next-line global-require
            const { subjectPhrase } = require('../lib/capability/phrase');
            const byName = new Map(library.map((ex) => [ex.id, ex.name]));
            subject = subjectPhrase(
              // Same scope as the fact: held episodes are excluded (R8).
              (capState.restrictions ?? []).filter((r) => r.role === 'episode' && r.adaptationMode !== 'hold'),
              { nameOf: (exId) => byName.get(exId) ?? null },
            );
          } catch (_e) { subject = null; }
          physicalConstraint = {
            active: true,
            subject,
            affectedMuscles: [...affected],
            excusedThisWeek: sessionStats.constraintExcusedSessions ?? 0,
            // D112 R7 (audit T2-13): sessions the restriction reshaped at
            // all - substitutions included - so a fully-substituted week
            // can still read CONSTRAINED.
            reshapedThisWeek: sessionStats.constraintReshapedSessions ?? 0,
            weeklyAnswer: note?.answer ?? null,
          };
        }
      } catch (_e) { physicalConstraint = null; }
      // D226: the private training status becomes ONE number for the engine
      // (gainCeilingPct, null for natural). The status itself never enters the
      // run's inputs, output, the saved weekly run or the coach report.
      const gainCeilingPct = gainCeilingFor(await getTrainingStatus());
      const result = runWeeklyCoach({
        checkin: engineCheckin,
        physicalConstraint,
        priorInterventions,
        priorDeclines,
        manualVolumeMuscles,
        gainCeilingPct,
        photoCorroborationBasis,
        morningWeights: weights,
        sessionsCompleted: sessionStats.completed,
        sessionsPlanned: sessionStats.planned,
        prsThisWeek: prs,
        blockWeekIndex: mesoWkForCoach?.awaitingDecision ? null : (mesoWkForCoach?.weekIndex ?? null),
        blockAccumWeeks: liveBlockWeek && Number.isFinite(liveBlockWeek.plannedWeeks) && liveBlockWeek.plannedWeeks > 1
          ? liveBlockWeek.plannedWeeks - 1
          : null,
        blockE1rmSlopePct: blockSlopePct,
        consecutiveGrade3RecoveryWeeks,
        // Calorie safety + adherence sizing inputs (food log + body comp).
        recentIntakeAvgKcal: intake.avgKcal,
        recentIntakeDaysLogged: intake.daysLogged,
        // Campaign 1 P0-7 D1: the read-failure sentinel reaches the engine
        // so a food-DB error holds calorie cuts instead of bypassing the
        // FFM floor gate.
        intakeReadFailed: !!intake.readFailed,
        bodyFatPercent: latestBf?.bodyFatPercent ?? null,
        bodyFatSource: latestBf?.bodyFatSource ?? null,
        // Campaign 1 P0-7 D4: a failed body-profile read must not null out
        // sex (which selects the calorie floor) - fall back to the main
        // profile's onboarding-enforced value, as the display path already
        // does.
        sex: bodyProfile?.sex ?? userProfile?.sex ?? null,
        // C10D: the extra cycle opt-in, read fresh. Without it the engine
        // defaults to OFF and performs no cycle-specific interpretation,
        // including on a menstrual flag parsed from the free-text note.
        cycleTrackingEnabled: await getCycleTracking().catch(() => false),
        // Step targets are not part of the shipped coaching product.
        dailyStepsSeries: null,
        stepsTodayKey: null,
        goalPhase: userProfile?.goalPhase ?? 'maint',
        trainingGoal: userProfile?.trainingGoal ?? null,
        weeksInPhase,
        evidencedWeeksInPhase,
        goalStartDate: userProfile?.goalStartDate ?? null,
        consecutiveOffTargetWeeks,
        consecutivePoorRecoveryWeeks,
        // D15: sustained over-performance escalation input + its calm-mode
        // gate. calmNow was already read above (the same wellbeing check
        // every other suppression on this screen uses).
        consecutiveExceededWeeks,
        calmMode: calmNow,
        lastCalAdjustmentDirection,
        lastCalAdjustmentWeeksAgo,
        currentCalTarget: nutrition?.targetKcal ?? null,
        currentProteinG: nutrition?.proteinG ?? null,
        currentCarbsG: nutrition?.carbsG ?? null,
        currentFatG: nutrition?.fatG ?? null,
        currentMaintenanceKcal: nutrition?.tdee ?? null,
        maintenanceAuthority: maintenanceAuthority.resolved,
        currentStepsTarget: 0,
        stepsEnabled: false,
        bodyweightKg: userProfile?.weightKg ?? null,
        units,
        // Campaign 1 P0-7 D12: fail CLOSED on a missing profile (see the
        // countdown read above for the rationale).
        scoffPositive: userProfile == null || (userProfile.scoffScore ?? 0) >= 2,
        recentWeeklyHistory,
        // Founder decision 2026-07-02 (Wave-3 review): the food-diary
        // stand-in needs a completed check-in within 14 days. Most recent
        // first from getRecentCheckins; created_at is the completion time.
        // C6 P-4 (D97-20): COMPLETED means a row with check-in answers -
        // the sleep-only row a workout summary writes is no evidence and
        // must not hold the recalibration gate open.
        lastCheckinAt: (() => {
          const completed = recentCheckins.find((ci) =>
            ci.energyScore != null || ci.sorenessScore != null || ci.calsAdherence != null);
          return completed?.createdAt ?? completed?.weekStart ?? null;
        })(),
        goalLockAdvanced,
        edPatternOpen,
        // Move #4 differential paywall inputs. Tier comes from
        // proGate so paid users (or beta users) skip the trigger.
        // hasUsedTrial is inverted from cascade.canStillTrial; if
        // they still have entitlement, the CTA is "Try free for 7
        // days" (the Play intro offer it routes to) rather than the
        // buy-now variant.
        // M-1 (audit): use store.tier (the value every feature gate reads) so
        // the differential-paywall trigger can't disagree with the gates;
        // isPaidTier is the fallback before the store tier has hydrated.
        userTier: storeTier ?? require('../lib/proGate').isPaidTier(userProfile),
        // Fully free product (D137): there is no trial to have used; the
        // engine's differential paywall output is disabled regardless.
        hasUsedTrial: false,
      });
      // Register D227 lane B (spec E3): on an AUTHORED plan the early reduction
      // week is suggested by the plan's own triggers (two or more of five,
      // read from what the app records), in place of the coach's generic
      // deload count; the card and its Apply are the coach's existing ones.
      // Only the live week is judged; a past week's review suggests none.
      // Best effort: a failed read leaves the coach's own suggestion.
      try {
        // eslint-disable-next-line global-require
        const { isActivePlanAuthored, loadAuthoredReductionTriggers } = require('../lib/library/authoredCoachIO');
        if (await isActivePlanAuthored(user.id)) {
          const triggers = viewingCurrentWeek
            ? await loadAuthoredReductionTriggers(user.id, {
              checkin: { energyScore: engineCheckin?.energyScore ?? null, sleepHours: engineCheckin?.sleepHours ?? null },
            })
            : null;
          // eslint-disable-next-line global-require
          const { authoredReductionNote } = require('../lib/library/authoredCoach');
          result.deloadSuggested = !!triggers?.suggested;
          result.deloadNote = triggers?.suggested ? authoredReductionNote(triggers) : null;
          result.authoredReductionTriggers = triggers ? triggers.triggers.map((x) => x.key) : [];
        }
      } catch (e) {
        logError('CoachOutputScreen.authoredReduction', e, { userId: user?.id });
      }
      // Learning is observational. An ED/FFM/manual-target intervention hold
      // cannot erase a valid energy-balance observation; only an evidence
      // confounder (cycle override or an unusual-event check-in) holds it.
      const learnedMaintenance = await learnEffectiveMaintenanceForUser(
        user.id,
        maintenanceAuthority,
        result.effectiveMaintenance?.adaptiveObservation,
        {
          confounded: !!engineCheckin?.cycleOverride || !!engineCheckin?.notes?.trim(),
        },
      );
      const receiptAuthority = learnedMaintenance.updated
        ? resolveEffectiveMaintenance({
          formulaPriorKcal: maintenanceAuthority.formula?.formulaPriorKcal,
          memo: learnedMaintenance.memo,
          context: maintenanceAuthority.context,
          evidenceSignature: maintenanceAuthority.evidenceSignature,
        })
        : maintenanceAuthority.resolved;
      result.effectiveMaintenance = {
        ...result.effectiveMaintenance,
        authority: effectiveMaintenanceReceipt(receiptAuthority),
        learningStatus: learnedMaintenance.updated ? 'persisted' : learnedMaintenance.reason,
      };
      setLiveMaintenanceAuthority(receiptAuthority);
      const resultEdPatternOpen = edPatternOpen
        || !!result.edPatternFired
        || !!(result.heldDecisions ?? []).some(d => d.type === 'ed_pattern_lockout');
      const scanNote = resolveProgressScanCoachNote({
        scan: scanCoachSummary,
        output: result,
        suppressed: isPhotoSuppressed(calmNow, resultEdPatternOpen),
        trendOnly: hideExactScanRanges,
      });
      // v2 assessment receipt (integration-plan.md §6): classified from the
      // engine's OWN outputs already in scope here (result.trend/goalPhase/
      // heldDecisions/loadSignal), never from a re-run or a scan-derived
      // value. Anchored to nowMs = this run's own moment: the screen re-runs
      // runWeeklyCoach fresh on every load (result above), so the decision
      // and this receipt always move together from the same live inputs.
      // Anchoring to weekStart (Monday) would wrongly exclude the primary
      // flow, a scan taken just before a mid-week check-in; and the evidence
      // layer rejects any capturedAt after nowMs, so a scan can never enter
      // a window that predates it. targetsChanged is derived from the
      // calorie adjustment the card already shows, never invented.
      const scanCalorieChange = result.adjustments?.calories?.change;
      const scanTargetsChanged = Number.isFinite(scanCalorieChange) && scanCalorieChange !== 0;
      const scanEvidencePacket = scanNote ? composeScanEvidencePacket({
        scan: scanCoachSummary,
        note: scanNote,
        weightTrend: result.trend,
        goalPhase: result.goalPhase,
        targetsChanged: scanTargetsChanged,
        heldDecisions: result.heldDecisions,
        loadSignal: result.loadSignal,
        nowMs: Date.now(),
      }) : null;
      setProgressScanCoachContext(scanNote ? { ...scanNote, packet: scanEvidencePacket } : null);

      // Persist ED-pattern state machine transition + telemetry.
      // Raise on first fire, clear on confirmed clearance.
      try {
        if (result.edPatternFired && !edPatternOpen) {
          await raiseEdPatternFlag(user.id, {
            reason: 'multi-signal harm check',
            signals: result.edPatternSignals,
          });
          // Founder decision B (2026-09-23, D196; answers D92-11): tell the
          // cloud now, so migrate_180's gate and the push-suppression gates
          // learn within seconds rather than at the next sync cycle. Best
          // effort and never awaited on the user's path: the next cycle's
          // bulkUploadLocalData re-pushes whatever this misses. The signals
          // never travel (the RPC has no parameter for them).
          pushEdPatternFlagsNow(user.id).catch(() => {});
          // D226: an open flag puts the engine's own calorie target back.
          enforceEnergyChoice(user.id).catch(() => {});
          // Q1 ED-safety: the flag is raised here in the foreground, so cancel
          // the (now audible) weigh-in prompts immediately. Their weekly
          // triggers are otherwise laid days ahead and would fire in the
          // background, where no delivery handler runs, under the open flag.
          // The schedule gate keeps restoreNotifications from re-laying them.
          try { await cancelMorningNotification(); } catch (_) {}
          // D228 item 4 (founder, 2026-10-15): the food prompts go quiet at
          // the same moment. The meal run and today's planned-meal confirm
          // were laid before the flag and would otherwise fire until the next
          // launch (and the confirm has no foreground gate of its own until
          // handler.js's D228 branch). Both schedulers refuse to re-lay under
          // the open flag.
          try { await cancelMealReminders(); } catch (_) {}
          try { await cancelPlannedMealConfirm(); } catch (_) {}
          await trackEngineEvent(user.id, 'ed_pattern_flag_fired', {
            signals: result.edPatternSignals,
            goalLockAdvanced,
          });
        } else if (result.edPatternClearedThisWeek && edPatternOpen) {
          await clearEdPatternFlag(user.id);
          // Decision B: the clear travels the same way, forward-only on the
          // server (cleared_at is set once, never nulled). Best effort.
          pushEdPatternFlagsNow(user.id).catch(() => {});
          // Re-lay the weigh-in prompts now the flag has cleared (per the saved
          // morning toggle; both helpers self-guard and self-cancel).
          try {
            const rawPrefs = await AsyncStorage.getItem('@volyume_notification_prefs');
            const prefs = rawPrefs ? JSON.parse(rawPrefs) : null;
            if (prefs?.morningEnabled) {
              await scheduleMorningWeightNotification(prefs.morningHour ?? 7, prefs.morningMinute ?? 0);
              await scheduleEveningWeightReminder(prefs.eveningHour ?? 19, prefs.eveningMinute ?? 30);
            }
          } catch (_) { /* best-effort re-lay */ }
          // D228 item 4: the food prompts return as they were set (both
          // helpers read the preference and self-guard).
          relayMealRemindersFromPrefs().catch(() => {});
          schedulePlannedMealConfirm(user.id).catch(() => {});
          await trackEngineEvent(user.id, 'ed_pattern_flag_cleared', null);
        }
      } catch (e) {
        logError('CoachOutputScreen.edPatternPersist', e);
      }

      // Move #3 telemetry. Fire once when the rapid-loss compression
      // applies on this run. Idempotent at the row level (per
      // weekStart) because saveCoachOutput de-dupes the parent row,
      // but the engine event itself is allowed to repeat if a user
      // re-opens the weekly card -- the cohort dashboard counts
      // unique user-days, not raw event rows.
      try {
        if (result.rapidLossCorrectionApplied) {
          const heldRow = (result.heldDecisions ?? []).find(
            d => d.type === 'rapid_loss_corrected',
          );
          await trackEngineEvent(user.id, 'rapid_loss_compression_triggered', {
            weekly_loss_pct: heldRow?.weeklyLossPct ?? null,
            energy_score: heldRow?.energyScore ?? null,
            kcal_delta: heldRow?.kcalDelta ?? result.adjustments?.calories?.change ?? null,
            days_compressed: 7,
          });
        }
      } catch (e) {
        logError('CoachOutputScreen.rapidLossTelemetry', e);
      }

      // Per TELEMETRY_DASHBOARDS_LOCKED.md engine events catalogue.
      // weekly_coach_run powers the engine health panel; ffm_floor_hold_fired
      // powers the FFM-floor hold rate alert. Fire-and-forget.
      try {
        trackEngineEvent(user.id, 'weekly_coach_run', {
          held_decisions_count: (result.heldDecisions ?? []).length,
          flags_fired: result.edPatternFired ? ['ed_pattern'] : [],
          ffm_floor_held: !!result.ffmFloorHeld,
          rapid_loss_compression: !!result.rapidLossCorrectionApplied,
          adjustment_magnitude_kcal: result.adjustments?.calories?.change ?? 0,
        }).catch(() => {});
        if (result.ffmFloorHeld) {
          trackEngineEvent(user.id, 'ffm_floor_hold_fired', {
            ffm_floor_kcal: result.ffmFloorContext?.floorKcal ?? null,
            current_intake_avg_kcal: result.ffmFloorContext?.recentIntakeAvgKcal ?? null,
          }).catch(() => {});
        }
        // COMP-026 (B): emit when the step-trend modifier was actually evaluated
        // (steps supplied, not on the rapid-loss path). Flags + buckets only:
        // no step counts, no weight, no PII.
        if (result.stepModifier && result.stepModifier.reason !== 'not_evaluated') {
          trackEngineEvent(user.id, 'step_tdee_modifier_evaluated', {
            active: !!result.stepModifier.active,
            direction: result.stepModifier.direction ?? 0,
            gain: result.stepModifier.gain ?? 0.5,
            reason: result.stepModifier.reason ?? null,
            applied: !!result.stepTrendApplied,
          }).catch(() => {});
        }
      } catch (e) {
        logError('CoachOutputScreen.engineTelemetry', e);
      }

      // Calorie changes are no longer auto-applied. Per founder
      // direction (GAP rows 3-7, 2026-05-28) every coach adjustment is
      // confirm-then-apply: the suggestion is surfaced with an Apply
      // button and only writes to nutrition_targets when the user taps.
      // See handleApplyCalories below.
      // ALGO-005: carry forward the week a calorie change was last applied, so
      // future runs compute real elapsed weeks. This week's weekStart when a
      // change is applied now; otherwise the value carried from the previous
      // output (or null if none has ever been made).
      const lastCalAdjustmentWeekStart = result.adjustments?.calories?.change
        ? weekStart
        : prevCalAdjustmentWeekStart;
      // Coach-wiring audit finding 1 (2026-07-13): the off-target counter fed
      // to the engine was derived from lastOutput.consecutiveOffTargetWeeks
      // but NEVER persisted, so it could only ever be 0 or 1 and the standard
      // calorie-adjustment gate (needs 2-3 consecutive weeks) could never
      // fire. Persist the value that was passed in this week, and keep it in
      // the React state object too: the apply handlers re-save the whole
      // record from state, so a missing field there would wipe it on the
      // first tap of Apply.
      const persistedResult = { ...result, consecutiveOffTargetWeeks, lastCalAdjustmentWeekStart };
      // PM-01(a) / PM-03: persist only a week the user actually checked in
      // for. This save used to run on EVERY load, so merely opening the
      // screen (the Monday push, the volyume://coach deep link) manufactured
      // a stored "decision" for a week with no evidence in it. The apply
      // handlers still re-save from state, and they can only run on a real
      // review.
      if (weekWasCheckedIn) {
        await saveCoachOutput(user.id, { weekStart, ...persistedResult });
      }

      // C2 (c): saveCoachOutput keeps this week's stored Applied and
      // Declined records across the recompute (preserveAppliedAdjustments),
      // but the in-memory output did not, so a reopen offered Apply again on
      // a change already taken and a second tap stacked another step. Show
      // what is stored: carry the same two maps into the state object, under
      // the same rule the save uses (a map the fresh run carries wins). The
      // object is this run's own, already saved above, so filling it in place
      // keeps it the one object the apply handlers re-save from.
      try {
        const storedThisWeek = await getLatestCoachOutput(user.id, { beforeWeekStart: weekStart + 1 });
        if (storedThisWeek && Number(storedThisWeek.weekStart) === Number(weekStart)) {
          for (const key of ['appliedAdjustments', 'declinedAdjustments']) {
            if (!persistedResult[key] && storedThisWeek[key]) persistedResult[key] = storedThisWeek[key];
          }
        }
      } catch (e) {
        logError('CoachOutputScreen.storedActionsMerge', e, { userId: user?.id });
      }

      setOutput(persistedResult);

      // T2 (world-class-audit-2026-07-03/05-cohesion.md #4): viewing a real
      // review counts as "seen" even if the user never taps the Home banner's
      // own dismiss control. Reuses the SAME per-week flag the Home banner
      // writes (HomeScreen.js @volyume_coach_banner_dismissed_<weekStart>)
      // for the banner's own text. The insufficient-data ("building your
      // baseline") view is not a coach change, so it clears nothing.
      //
      // ITEM 6 (D141): the You-tab badge no longer rides that per-week flag
      // (which HomeScreen also cleared via its own dismiss X, and which
      // expired after 7 days regardless of whether anyone had looked). It now
      // rides a durable, per-user "last viewed" marker holding this output's
      // weekStart -- written HERE, the moment a real review is actually shown
      // -- which HomeScreen compares against the latest output
      // (resolveHasUnseenCoachChange, src/lib/home/unseenCoachChange.js) with
      // no time expiry. Per-user key: nothing to clear on sign-out, a
      // different account simply has no marker of its own yet.
      if (result.hasEnoughData) {
        AsyncStorage.setItem(`@volyume_coach_banner_dismissed_${weekStart}`, 'true').catch(() => {});
        useAppStore.getState().setHasUnseenCoachChange(false);
        if (user?.id) {
          AsyncStorage.setItem(
            COACH_OUTPUT_VIEWED_KEY_FOR(user.id),
            JSON.stringify({ weekStart }),
          ).catch(() => {});
        }

        // D15: adherence-why, said once, on the first REAL weekly output
        // (baseline/insufficient-data runs never reach this branch). The
        // other placement is ProSetupCompleteScreen, shown once at setup.
        try {
          const seenAdherenceWhy = await AsyncStorage.getItem(ADHERENCE_WHY_SEEN_KEY);
          if (seenAdherenceWhy !== 'true') {
            setShowAdherenceWhy(true);
            await AsyncStorage.setItem(ADHERENCE_WHY_SEEN_KEY, 'true');
          }
        } catch (_) { /* best-effort; a read/write failure just skips the one-off line */ }
      }

      // A3 (audit 04 §4): when the coach holds for thin data, build the full
      // held-decision receipt, the live counts vs the published thresholds,
      // the rule (the engine's own hold message), and the named unlock date.
      // Neutral (no weigh-in counts) under an open ED flag.
      if (!result.hasEnoughData) {
        try {
          // Mirror the engine's weighInDayCount exactly (weeklyCoach: a
          // 7-day window anchored at the LATEST weigh-in, distinct local
          // days, untimed rows counting one each) so the receipt can never
          // show more credit than the hold it explains was computed from.
          const timedRows = weights.filter(w => Number.isFinite(Number(w.loggedAt)));
          const untimedRows = weights.length - timedRows.length;
          let weighIns7d;
          if (!timedRows.length) {
            weighIns7d = untimedRows;
          } else {
            const latestMs = Math.max(...timedRows.map(w => Number(w.loggedAt)));
            const windowStartMs = latestMs - 7 * 86400000;
            weighIns7d = new Set(
              timedRows
                .filter(w => Number(w.loggedAt) >= windowStartMs)
                .map(w => localDayKey(Number(w.loggedAt)))
            ).size + untimedRows;
          }
          const earliest = weights.length ? Math.min(...weights.map(w => w.loggedAt ?? Infinity)) : null;
          setHoldReceipt(buildHoldReceipt({
            dataNote: result.dataNote ?? null,
            weighIns7d,
            completedSessions: sessionStats.completed ?? 0,
            firstWeightAt: Number.isFinite(earliest) ? earliest : null,
            checkinDay: checkinDayNum,
            edFlagOpen: edPatternOpen,
          }));
        } catch (_) { setHoldReceipt(null); }
      } else {
        setHoldReceipt(null);
      }

      // Resolve the week a training-volume apply would write to: the
      // week after the current one in the active mesocycle. Null when
      // there's no active block or the current week is the last (no
      // upcoming week to push volume into) -- the Apply button hides.
      try {
        const cur = await getCurrentMesocycleWeek(user.id);
        const next = cur?.id ? await getNextMesocycleWeek(cur.id) : null;
        setNextTrainingWeekId(next?.id ?? null);
        setBlockAwaitingDecision(!!cur?.awaitingDecision);
        // getNextMesocycleWeek returns the raw row (snake_case is_deload).
        setNextWeekIsDeload(next?.is_deload === 1);
        // T2-25: the reintroduction ramp's durable line. Current week
        // and next week both count - the account is written at the
        // boundary about the coming week, and the line should hold
        // from the run before the first stepped week to the last one.
        try {
          // eslint-disable-next-line global-require
          const { rampMusclesFromPlannedRows, reintroductionRampLine } = require('../lib/capability/reintroduction');
          // eslint-disable-next-line global-require
          const { muscleDisplayName } = require('../lib/algorithms');
          const [curRows, nextRows] = await Promise.all([
            cur?.id ? getPlannedMuscleVolume(cur.id) : Promise.resolve([]),
            next?.id ? getPlannedMuscleVolume(next.id) : Promise.resolve([]),
          ]);
          const muscles = [...new Set([
            ...rampMusclesFromPlannedRows(curRows),
            ...rampMusclesFromPlannedRows(nextRows),
          ])];
          setRampNote(muscles.length
            ? reintroductionRampLine(muscles.map((m) => muscleDisplayName(m) ?? m))
            : null);
        } catch (_e) { setRampNote(null); }
        // FB-06: the signal was already loaded here, just never read.
        setCurrentWeekIsDeload(!!cur?.isDeload && !cur?.awaitingDecision);
        // C18: the GATED state, same as Home and Train.
        // eslint-disable-next-line global-require
        const { resolveProgrammePosition } = require('../lib/programmePosition');
        const pos = await resolveProgrammePosition(user.id).catch(() => null);
        setCurrentRecoveryState(pos?.recoveryState ?? cur?.recoveryState ?? null);
      } catch (_e) {
        setNextTrainingWeekId(null);
        setBlockAwaitingDecision(false);
        setNextWeekIsDeload(false);
        setCurrentWeekIsDeload(false);
        setCurrentRecoveryState(null);
        setRampNote(null);
      }

      // Load the last 5 outputs; skip the first (current week) for the history shelf
      const history = await getCoachOutputHistory(user.id, 5);
      setCoachHistory(history.slice(1, 5));

      setLoading(false);
    }
    // Founder brief 2026-10-19: a quick-start person has no baseline or
    // targets, so runWeeklyCoach (and the coach_outputs write it feeds) must
    // not run at all. The setup card is rendered instead, below.
    if (!coachingSetUp) {
      setLoading(false);
      return;
    }
    // Re-run when user.id flips from null → real (post-auth bootstrap)
    // so the screen doesn't get stuck in "no data" if the auth race lost.
    if (!user?.id) {
      setLoading(false);
      return;
    }
    setLoadError(false);
    setLoading(true);
    load().catch(e => {
      logError('CoachOutputScreen.load', e, { userId: user?.id });
      // A thrown load is an error, not "no data yet": surface a retry.
      setLoadError(true);
      setLoading(false);
    });
  // PM-01(a): redirectWeekStart is in the dependency list so the one-shot
  // redirect to the reviewed week re-runs the load against it.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, reloadKey, redirectWeekStart, coachingSetUp]);

  // D219 lane A3 (design 4.10): the check-in card for a plan the new planner
  // built. Read only, and any failure leaves today's card: the preview must
  // never block this screen. Once applied the receipt keeps its own heading.
  const trainingApplied = isApplied(output, 'training');
  useEffect(() => {
    let cancelled = false;
    async function preview() {
      if (!user?.id || !output?.hasEnoughData || !nextTrainingWeekId
        || output.deloadSuggested || trainingApplied) {
        if (!cancelled) setCheckinV2(null);
        return;
      }
      try {
        const signal = output.volumeSignal ?? 0;
        // An increase never reaches a muscle held by a capability limit or a
        // soreness answer; a failed read shows the card without that line and
        // the Apply tap re-checks (and waits if it still cannot read). The read
        // is only made for an increase on a plan the new planner built.
        const resolved = await resolveCheckinPlan({
          userId: user.id,
          profile: userProfile,
          signal,
          withheld: checkinWithheld(output),
          holdMuscles: () => loadVolumeIncreaseHolds(user.id),
        });
        if (!cancelled) setCheckinV2(resolved ? resolved.card : null);
      } catch (e) {
        logError('CoachOutputScreen.checkinPreview', e, { userId: user?.id });
        if (!cancelled) setCheckinV2(null);
      }
    }
    preview();
    return () => { cancelled = true; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, output?.weekStart, output?.volumeSignal, output?.deloadSuggested, nextTrainingWeekId, trainingApplied, userProfile?.equipment]);

  // Ultimate-Audit item 11 (D16, founder ruling 2026-07-10,
  // pass3-v2-founder-decisions.md:166 + NA-coaching-10, pass4-blueprints-
  // coaching-progress.md:283-291): Coached mode invokes the SAME apply
  // handlers a Collaborative tap would, instead of waiting for the tap.
  // Every clamp and floor inside those handlers and inside coachApply.js
  // (kcalFloorForSex, the [mev, mrv] volume clamp) runs identically either
  // way -- only who confirms differs. D16 refinement: any open safety hold
  // (output.autoApplyHoldActive, the ONE place weeklyCoach.js computes
  // "is a hold open right now") forces confirm-first regardless of mode, so
  // Coached falls back to the standard tap-to-apply Collaborative already
  // has (the onApply props below stay wired in both modes; only Manual
  // strips them). One apply at a time: each handler's own applyingKey guard
  // stops two running together, and this effect re-fires as `output` (and
  // nextTrainingWeekId) settle after every apply, walking the list until
  // nothing un-applied remains -- never re-deriving order from anything but
  // the engine's own output.
  useEffect(() => {
    if (coachAutonomy !== 'coached') return;
    if (!output || !user?.id) return;
    if (applyingKey) return;
    if (output.autoApplyHoldActive) return; // D16: hold forces confirm-first
    // C6 Phases 16 + 26 (D97): auto-apply executes the CURRENT cycle's
    // decision only - this week's output, or the immediately reviewed
    // week the Monday redirect lands on. The redirect itself has no age
    // bound (it opens the latest completed decision), so a returning
    // Coached user's months-old reviewed-but-unapplied output would
    // otherwise be executed into TODAY's block the moment the tab
    // opened. An older output keeps its manual Apply buttons; resuming
    // is the user's tap, never a resurrection.
    {
      const liveWeek = localWeekStartMs();
      const outWeek = Number(output?.weekStart ?? weekStart);
      if (Number.isFinite(outWeek) && liveWeek - outWeek > 7 * 86400000) return;
    }

    // Deload supersedes the incremental training-volume push for the week
    // (TrainingNextWeekCard shows one or the other, never both); Coached
    // mode follows the same either/or so it can never apply a push the
    // Collaborative UI would never have offered this week.
    // C1 (final audit 2026-10-17): each auto apply is attempted ONCE per
    // adjustment per reviewed week. A handler that ends without marking the
    // row applied (the calorie floor holds, a diet break with the target
    // already at or above maintenance, a plan that changed under the
    // training push, a "tap again" preview refresh, a failed write) used to
    // flip applyingKey and re-fire this effect into the same no-op for ever:
    // repeated database reads and the same notice again and again. The key
    // is marked BEFORE the call, so the walk moves on to the next decision
    // instead; the row keeps its manual Apply (the handlers never consult
    // this ref), so a tap still works.
    const attemptWeek = output?.weekStart ?? weekStart;
    const autoAttempted = (key) => autoApplyAttemptedRef.current.has(`${key}:${attemptWeek}`);
    const markAutoAttempted = (key) => { autoApplyAttemptedRef.current.add(`${key}:${attemptWeek}`); };
    // What actually happens (item 6, 2026-10): weeklyCoach.js counts
    // deloadSuggested in autoApplyHoldActive, so a freshly built output with
    // a deload returns at the hold check above and the recovery week waits
    // for the person's tap in Coached mode too. This branch only runs for an
    // output that carries deloadSuggested without the hold flag (for example
    // one stored before the flag existed); it is left as it is.
    if (output.deloadSuggested) {
      if (!isApplied(output, 'deload') && nextTrainingWeekId && !autoAttempted('deload')) {
        markAutoAttempted('deload');
        handleApplyDeload();
      }
      return;
    }
    // Stage 4: mirror handleApplyTraining's deload-row guard, or the walk
    // would call a handler that returns without changing state and stall
    // here for ever — silently skipping every nutrition apply below.
    if (output.volumeSignal && !isApplied(output, 'training') && nextTrainingWeekId
      && !(output.volumeSignal > 0 && nextWeekIsDeload) && !autoAttempted('training')) {
      markAutoAttempted('training');
      handleApplyTraining();
      return;
    }
    if (output.adjustments?.calories && output.adjustments.calories.change !== 0 && !isApplied(output, 'calories')
      && !autoAttempted('calories')) {
      markAutoAttempted('calories');
      handleApplyCalories();
      return;
    }
    if (output.dietBreakSuggested && !isApplied(output, 'dietBreak') && !autoAttempted('dietBreak')) {
      markAutoAttempted('dietBreak');
      handleApplyDietBreak();
      return;
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [coachAutonomy, output, applyingKey, nextTrainingWeekId, user?.id]);

  function handleClose() {
    // The user arrived here from the Coach tab via WeeklyCheckIn. Closing
    // the coach output should land them back on the You root, not on the
    // WeeklyCheckIn screen they just submitted. Both screens sit in the
    // same Profile stack, so popToTop is the right primitive: You
    // (YouScreen) is the stack root.
    navigation.popToTop();
  }

  // Back affordance: BackHeader's chevron uses the same Hub-bound handler as
  // the in-screen "Got it" button (popToTop to the You root, not a literal
  // goBack onto the WeeklyCheckIn screen just submitted), so both read as
  // one consistent "back" across every state of this screen.

  // ── Setup gate (founder brief 2026-10-19) ─────────────────────────────────
  if (!coachingSetUp) {
    return (
      <SafeAreaView style={[styles.safe, live.safe]} edges={['top', 'bottom']}>
        <BackHeader title="Coaching decision" onBack={handleClose} />
        <View style={{ paddingHorizontal: t.screenPadding }}>
          <CoachingSetupCard surface="coach_output" onPress={() => navigation.navigate('CoachingSetup')} />
        </View>
      </SafeAreaView>
    );
  }

  // ── Loading state ──────────────────────────────────────────────────────────
  if (loading) {
    return (
      <SafeAreaView style={[styles.safe, live.safe]} edges={['top', 'bottom']}>
        <BackHeader title="Coaching decision" onBack={handleClose} />
        <LoadingView />
      </SafeAreaView>
    );
  }

  // ── Load error state (retryable) ───────────────────────────────────────────
  if (loadError) {
    return (
      <SafeAreaView style={[styles.safe, live.safe]} edges={['top', 'bottom']}>
        <BackHeader title="Coaching decision" onBack={handleClose} />
        <LoadErrorView onRetry={() => setReloadKey(k => k + 1)} onClose={handleClose} />
      </SafeAreaView>
    );
  }

  // ── Insufficient data state ────────────────────────────────────────────────
  if (!output || !output.hasEnoughData) {
    return (
      <SafeAreaView style={[styles.safe, live.safe]} edges={['top', 'bottom']}>
        <BackHeader title="Coaching decision" onBack={handleClose} />
        <InsufficientDataView dataNote={output?.dataNote} receipt={holdReceipt} onClose={handleClose} />
      </SafeAreaView>
    );
  }

  // ── Main card ──────────────────────────────────────────────────────────────
  const {
    weekLabel,
    trend,
    adjustments,
    cyclePhaseNote,
    whyThisWeek,
    deloadSuggested,
    deloadNote,
    dietBreakSuggested,
    dietBreakWeeksInDeficit,
    heldDecisions,
    rapidWeightLossFlag,
    confidence,
    prsThisWeek,
    sessionsCompleted,
    sessionsPlanned,
    // Campaign 18: the very context and classification this run decided from.
    context: coachCtx,
    limiters: coachLimiters,
  } = output;

  // CAMPAIGN 18 JOBS 10 + 12. One week, one account, written from the SAME
  // context object the engine decided on rather than from a second reading of
  // the same week - so the story cannot describe a decision the engine did
  // not take. `changes` carries only what the engine actually produced.
  // Not memoised, deliberately: this destructure sits AFTER the screen's
  // early returns, so a hook here would be called conditionally. buildCoachStory
  // is a pure string assembly over an object the run already produced - the
  // same reasoning the file's own buildLiveStyles(t) call documents above.
  // CAMPAIGN 18 OUTCOME FOLLOW-UP, at the surface. The most recent accepted
  // change, classified against the context THIS run produced - so the line
  // the user reads and the memory a later decision uses are the same
  // judgement, not two.
  const lastIntervention = priorInterventions[0] ?? null;
  const lastOutcome = lastIntervention
    ? classifyOutcome(lastIntervention, {
      after: coachCtx,
      windowMet: observationWindowMet(lastIntervention, { nowMs: Date.now() }),
    })
    : null;
  const lastOutcomeLine = lastOutcome
    ? outcomeCopy(lastIntervention, lastOutcome.outcome)
    : null;

  const weeklyStory = buildCoachStory({
    context: coachCtx,
    limiters: coachLimiters,
    // CAMPAIGN 18. Three memory lines, in priority order: a recommendation
    // that has RETURNED says why it has (job B3); a change that worked and is
    // still working says so (job A3); otherwise the outcome of the last
    // change. Only one leads the account - three would be a lecture.
    outcome: output.returningAfterDecline
      ? { text: output.returningAfterDecline, state: 'returning' }
      : output.holdReinforcement
        ? { text: output.holdReinforcement.text, state: 'hold_reinforced' }
        : lastOutcomeLine ? { text: lastOutcomeLine, state: lastOutcome.outcome } : null,
    changes: {
      calorieKcal: adjustments?.calories?.change ?? 0,
      volumeNote: adjustments?.training?.signal === 'hold' ? 'Your training volume stays where it is.' : null,
      // T2-25: ready-made by reintroductionRampLine from the weeks' own
      // source-stamped rows (the load effect above); the story wraps it
      // with its own why, exactly as volumeNote arrives.
      reintroductionNote: rampNote,
    },
  });

  // Trend chip: arrow icon shows direction only. Class B body-data surface
  // (COMP-027): a body-weight trend never wears red. R2 cohesion (2026-09-26,
  // founder order) retired the icon's onTrack/watch/neutral colour coding so
  // every StatChip on this screen renders in one identical treatment; the
  // weight numeral itself is always textPrimary (set on the value below).
  const edPatternOpen = !!(heldDecisions?.some(d => d.type === 'ed_pattern_lockout'));
  const canShowProgressScanCoachContext = !!progressScanCoachContext && !isPhotoSuppressed(calmMode, edPatternOpen);
  // v2 assessment receipt: dedupe the non-authority sentence against the
  // card body BEFORE render (see dedupeUsedSentence above), computed once
  // here rather than inline in JSX.
  const scanAssessmentPacket = canShowProgressScanCoachContext ? (progressScanCoachContext.packet ?? null) : null;
  // D86: the compact card renders headline + ONE muted line (the receipt's
  // detail, else the shared non-authority sentence), so dedupe runs against
  // the text that is actually rendered now.
  const scanAssessmentUsedSentence = scanAssessmentPacket
    ? dedupeUsedSentence([scanAssessmentPacket.receipt.headline, scanAssessmentPacket.receipt.detail].filter(Boolean).join(' '), scanAssessmentPacket.receipt.usedSentence)
    : null;
  // Campaign 23 R2 (D99, superseding the D18 render-time-only transform
  // that used to live here): the corroboration now happens INSIDE
  // runWeeklyCoach (fed the coarse basis at the call site above), so the
  // recorded `confidence` on this output already carries the bounded
  // one-step raise where it applied — recorded, synced and displayed are
  // one value, and older stored outputs simply display the confidence they
  // recorded. No render-time re-derivation, no photo-derived flags read.
  const displayConfidence = confidence;
  // R2 cohesion (2026-09-26): trendColor (onTrack/watch/muted) is retired
  // with the StatChip valence-colour treatment it fed; the arrow's shape is
  // the only signal now, and it is unaffected by an open ED flag.
  let trendIcon = 'remove-outline';
  if (trend.delta !== null) {
    trendIcon = trend.delta > 0.01 ? 'arrow-up-outline'
      : trend.delta < -0.01 ? 'arrow-down-outline' : 'remove-outline';
  }

  // NU-5: the chip's caption names the number a "7-day trend" (the check-in's
  // vocabulary), so the old "this week" suffix comes off the value here.
  // Display-only; the engine label is untouched.
  // C6 R-14 (D97-22): the engine's delta label is kg-only (its `units`
  // input is the immutable kg gym unit), so stone/lbs users read their
  // weekly change in kg on the one screen that decides from it while
  // every other body-weight surface honours bodyWeightUnits. Display-only
  // reformat here from the raw kg delta: stone users read weekly deltas
  // in lbs (the UK convention for changes); the maths and every stored
  // value stay kg.
  const weightChipValue = (() => {
    if (trend.delta == null || !trend.deltaLabel) return 'No weights logged';
    const bwu = bodyWeightUnits || 'st';
    if (bwu === 'kg') return trend.deltaLabel.replace(/ this week$/, '');
    const lbs = Math.round(Math.abs(trend.delta) * 2.2046226218 * 10) / 10;
    return `${trend.delta >= 0 ? '+' : '-'}${lbs} lb${lbs === 1 ? '' : 's'}`;
  })();

  // Five-part coach response (Theme A, OPP-C01/C02/C06), rendered in the
  // user's register (C1, founder decision #2): tone preference wins, else
  // automatic keys off experience. Same facts, same decisions; suppression
  // (open ED flag or calm mode) renders the supportive base untouched.
  const baseCoachResponse = buildRegisteredCoachResponse({
    output,
    checkin,
    history: coachHistory,
    weighInsThisWeek,
    units,
    edFlagOpen: edPatternOpen,
    calmMode,
    checkinDayName,
    weekStartMs: weekStart,
    coachTone: userProfile?.coachTone ?? 'automatic',
    // RC-2 (D96, Review C): same dual-key read as the plan-edit
    // narration above - `experience` is the key the profile actually has.
    experienceLevel: userProfile?.experienceLevel ?? userProfile?.experience ?? null,
    trainingAgeYears: userProfile?.trainingAgeYears ?? null,
    // T15 (comprehension-trust audit 2026-08-06): the "Show the science"
    // toggle finally reaches the copy it always claimed to change.
    showScience: !!userProfile?.showScience,
  });
  const coachResponse = applyProgressScanCoachContext(baseCoachResponse, canShowProgressScanCoachContext ? progressScanCoachContext : null);

  // A "great week" (blueprint docs/blueprint-great-week-share-card-2026-06-22.md
  // §5) is the only time we offer the celebratory recap share, and never while
  // any ED-safety signal is open. The CTA below is gated on this.
  // D228 item 3 (founder, 2026-10-15): the offer itself reads calm mode and
  // the open flag. isGreatWeek only sees a flag raised THIS week, so a person
  // with an already-open flag, or calm on, used to be offered a share whose
  // card then arrived stripped. Now the offer does not appear at all. The
  // hook's verdict (`safety`, re-read on focus) is read as well, so a flag
  // raised or calm turned on after this screen's own reads cannot leave a
  // stale offer standing (fresh-eyes review 2026-10-15, item 4).
  const greatWeek = isGreatWeek(output).great && !edPatternOpen && !calmMode && !safety.suppressed;

  // Share the week as the Precision Coaching recap card. The card leads with the
  // real achievement, the weight lost/gained this week and the PRs, built in
  // ShareCardScreen via greatWeek.js. The card only fires on a safe, on-target
  // week, and under `suppress` (open ED flag or calm mode) every number is
  // stripped to the bare consistency wins. Only what the user chooses to share
  // leaves the device.
  async function handleShareWeek() {
    // The standout lift of the week (biggest e1RM gain, else heaviest set) is
    // the card hero. Fetched on demand; a failure just omits the hero.
    let bestLift = null;
    try {
      bestLift = await getBestLiftThisWeek(user.id, weekStart);
      // Gym weights are stored in the user's chosen unit (kg|lbs); carry the
      // label so the card shows the right one.
      if (bestLift) bestLift = { ...bestLift, units: units || 'kg' };
    } catch (e) {
      logError('CoachOutputScreen.handleShareWeek', e, { userId: user?.id });
    }
    navigation.navigate('ShareCard', {
      weeklyRecapData: output,
      bestLift,
      units: units || 'kg',
      bodyWeightUnits: bodyWeightUnits || 'st',
      suppress: edPatternOpen || calmMode,
    });
  }

  // U-B-1 §3: hero / secondary / safety zoning. The hero is the engine's top
  // applyable decision (output.primary); the rest collapse under "More
  // adjustments"; the safety blocks (rapid-loss, diet-break-as-safety, held)
  // are rendered in an always-visible group below and are NEVER collapsed.
  const zones = selectCoachOutputZones(output, { dietBreakSuggested });

  // A1 (NU-3/NU-4): pre-tap classification of each nutrition apply against
  // the CURRENT targets, so a row the floor would hold explains itself
  // instead of offering a dead button, and every applyable calorie row
  // states the post-tap absolute + duration before the tap. Display only;
  // every tap still re-reads and re-computes via coachApply.
  const caloriePreview = adjustments?.calories && !isApplied(output, 'calories')
    ? classifyCalorieApply(currentTargets, adjustments.calories.change ?? 0, profileSex)
    : null;
  const dietBreakPreviewKcal = dietBreakSuggested && !isApplied(output, 'dietBreak') && currentTargets
    ? (computeDietBreakTargets(
      currentTargets,
      profileSex,
      liveMaintenanceAuthority?.effectiveMaintenanceKcal ?? null,
    )?.newKcal ?? null)
    : null;
  // ── D206 redesign (founder order 2026-09-26) ──────────────────────────────
  // "Redesign it in line with the rest of the app ... Cut the duplicate."
  // The decision leads the screen as ONE elevated card in Today's hero
  // shape: the week as its muted eyebrow, the decision, then its reason,
  // what came of the last change, how solid this week's read was, and one
  // quiet link to how the coach decides. On a hold week it is its own card;
  // on a change week the hero adjustment card carries the same eyebrow and
  // footer, so both kinds of week read the same way.
  const decisionAge = decisionAgeNote(weekStart, localWeekStartMs());
  const decisionEyebrow = (
    <View style={styles.decisionEyebrow}>
      <SectionLabel tone="muted" numberOfLines={2}>{`${weekLabel} · ${weekRangeLabel(weekStart)}`}</SectionLabel>
      {/* C6 RB6-9 (D97-25): a decision older than its own week says so.
          The Apply buttons stay live - resuming is the user's tap. */}
      {decisionAge ? <Text style={[styles.decisionMeta, live.decisionMeta]}>{decisionAge}</Text> : null}
    </View>
  );
  // NU-8: the engine grades every weekly decision's data confidence
  // (assessDataConfidence) and persists it; one calm line says how solid
  // this week's read was. Campaign 23 R2 (D99): the weigh-in clause is keyed
  // off the OBSERVABLE weigh-in count alone, never the caption, so a
  // photo-corroborated caption can never hide genuine data thinness.
  // Item 12: the line names its basis (weigh-ins and the check-in); the old
  // "Only N weigh-ins" clause is part of the same sentence now.
  const confidenceLine = buildConfidenceLine(displayConfidence, weighInsThisWeek);
  // Item 15: when the decision starts and when it is looked at again.
  const hasPendingChange = (output?.adjustments?.calories && output.adjustments.calories.change !== 0 && !isApplied(output, 'calories'))
    || (Number(output?.volumeSignal) !== 0 && !isApplied(output, 'training'))
    || (!!output?.deloadSuggested && !isApplied(output, 'deload'))
    || (!!output?.dietBreakSuggested && !isApplied(output, 'dietBreak'));
  const timingLine = buildTimingLine({ checkinDayName, pending: !!hasPendingChange && !applyDisabled });
  const decisionFooter = (
    <View style={styles.decisionFooter}>
      {/* D93 / D-2: Manual mode strips the Apply pills; one line says who
          owns the change, on a hold week as on a change week. */}
      {applyDisabled ? (
        <Text style={[styles.decisionMeta, live.decisionMeta]}>
          Manual mode: these are suggestions. Your coach doesn't apply anything itself; any change is yours to make. Change modes in Settings, under Coaching.
        </Text>
      ) : null}
      {whyThisWeek ? <Text style={[styles.decisionWhy, live.decisionWhy]}>{whyThisWeek}</Text> : null}
      {/* CAMPAIGN 18 outcome follow-up: what came of the LAST accepted
          change, the thing the athlete has been waiting to hear. */}
      {weeklyStory?.outcome ? (
        <View style={styles.decisionOutcome}>
          <Ionicons name="refresh-outline" size={16} color={t.colors.textSecondary} style={styles.decisionOutcomeGlyph} />
          <Text style={[styles.decisionWhy, live.decisionWhy, styles.decisionOutcomeText]}>{weeklyStory.outcome.text}</Text>
        </View>
      ) : null}
      <Text style={[styles.decisionMeta, live.decisionMeta]}>{timingLine}</Text>
      {confidenceLine ? <Text style={[styles.decisionMeta, live.decisionMeta]}>{confidenceLine}</Text> : null}
      <View style={[styles.decisionRule, live.decisionRule]} />
      <LinkRow
        icon="information-circle-outline"
        label="How this decision was made"
        onPress={() => navigation.navigate('Methodology', { source: 'why_block' })}
      />
    </View>
  );

  const trainingCardEl = (
    <TrainingNextWeekCard
      output={output}
      onApply={applyDisabled ? undefined : handleApplyTraining}
      canApply={!!nextTrainingWeekId}
      blockFinished={blockAwaitingDecision}
      nextWeekIsDeload={nextWeekIsDeload}
      currentWeekIsDeload={currentWeekIsDeload}
      checkin={checkinV2}
      currentRecoveryState={currentRecoveryState}
      // Stage 8 (§3.6): ramp position; the coach clause appears only for
      // an APPLIED delta that actually changed rows (review #6), and the
      // climb claim only from the written weekly totals (review #7).
      rampLine={buildRampPositionLine({
        weekIndex: blockWeekForRamp?.weekIndex,
        plannedWeeks: blockWeekForRamp?.plannedWeeks,
        appliedDelta: output?.appliedAdjustments?.training?.volumeDelta ?? null,
        musclesChanged: output?.appliedAdjustments?.training?.musclesChanged ?? null,
        thisWeekSets: blockWeekForRamp?.thisWeekSets ?? null,
        nextWeekSets: blockWeekForRamp?.nextWeekSets ?? null,
      })}
      applyStateFor={applyStateFor}
      onApplySettled={onApplySettled}
      deloadSuggested={deloadSuggested}
      deloadNote={deloadNote}
      onApplyDeload={applyDisabled ? undefined : handleApplyDeload}
      hero={zones.heroKind === 'training'}
      eyebrow={zones.heroKind === 'training' ? decisionEyebrow : null}
      footer={zones.heroKind === 'training' ? decisionFooter : null}
      navigation={navigation}
    />
  );
  const nutritionCardEl = (
    <NextWeekCard
      adjustments={adjustments}
      onApplyCalories={applyDisabled ? undefined : handleApplyCalories}
      onDeclineCalories={applyDisabled ? undefined : handleDeclineCalories}
      declined={isDeclined(output, 'calories')}
      applyStateFor={applyStateFor}
      onApplySettled={onApplySettled}
      energyUnit={energyUnit}
      caloriePreview={caloriePreview}
      calorieNotice={applyNotice.calories ?? null}
      hero={zones.heroKind === 'nutrition'}
      heroRow="calories"
      eyebrow={zones.heroKind === 'nutrition' ? decisionEyebrow : null}
      footer={zones.heroKind === 'nutrition' ? decisionFooter : null}
    />
  );
  const dietBreakCardEl = dietBreakSuggested ? (
    <DietBreakCard
      weeksInDeficit={dietBreakWeeksInDeficit}
      continuityEvidenced={output?.dietBreakContinuityEvidenced !== false}
      applied={isApplied(output, 'dietBreak')}
      onApply={applyDisabled ? undefined : handleApplyDietBreak}
      applyState={applyStateFor('dietBreak')}
      onApplySettled={() => onApplySettled('dietBreak')}
      energyUnit={energyUnit}
      previewKcal={dietBreakPreviewKcal}
      notice={applyNotice.dietBreak ?? null}
      allowApplyWithNotice={dietBreakPreviewChanged}
      hero={zones.heroKind === 'dietBreak'}
      eyebrow={zones.heroKind === 'dietBreak' ? decisionEyebrow : null}
      footer={zones.heroKind === 'dietBreak' ? decisionFooter : null}
    />
  ) : null;
  const CARD_BY_KIND = {
    training: trainingCardEl,
    nutrition: nutritionCardEl,
  };
  // One solid button per screen (P1-03): while the hero decision shows its own
  // solid Apply (the A1 amber), Done is the quiet way out; otherwise Done is the
  // screen's one action. The hero card reports whether its Apply is on screen.
  const heroSolidApplyShown = solidApplyIds.length > 0;
  const heroCardBare = zones.heroKind === 'dietBreak'
    ? dietBreakCardEl
    : (zones.heroKind ? CARD_BY_KIND[zones.heroKind] : null);
  const heroCardEl = heroCardBare
    ? <HeroApplyContext.Provider value={reportSolidApply}>{heroCardBare}</HeroApplyContext.Provider>
    : null;
  const secondaryEls = zones.secondaryKinds.map(k => CARD_BY_KIND[k]).filter(Boolean);

  const handlePlanNextWeek = async (repeat) => {
    if (!user?.id || planningWeek) return;
    setPlanningWeek(true);
    try {
      const res = await planNextWeek(user.id, userProfile, { repeat });
      if (res?.error === 'no_target') {
        setPlanningWeek(false);
        navigation.navigate('NutritionTargets');
        return;
      }
      // Land on the week plan to swap, get the shopping list, and add the week.
      navigation.navigate('DiaryTab', { screen: 'MealPlan', initial: false });
    } catch (_) {
      setPlanningWeek(false);
    }
  };

  // "Plan next week's meals" is one row under Plan ahead; its two ways in
  // (a fresh week, or last week again) are the house alert's choices.
  const openMealPlanChoice = () => {
    if (planningWeek) return;
    appAlert(
      "Plan next week's meals",
      "A full week built to next week's targets, with a shopping list. Start a fresh week, or repeat last week's meals.",
      [
        { text: 'Fresh week', onPress: () => handlePlanNextWeek(false) },
        { text: 'Repeat last week', onPress: () => handlePlanNextWeek(true) },
        { text: 'Cancel', style: 'cancel' },
      ],
    );
  };

  // D206: the week's facts, once. The 7-day trend keeps its NU-5 label, its
  // T15 science bracket and its D93 disclosure gloss (ON THIS SURFACE ONLY
  // the gloss says the decision reads the coaching trend, not this number);
  // the coaching trend is the rate the decision was made from (C10F).
  // D228 item 2, tier c: the 7-day weight chip and the coaching-rate row are
  // weight-change figures, withheld under an open flag, a failed read or the
  // unknown state (NOT under calm alone, where the coach's own suppression
  // already softens the language). `edPatternOpen` above comes from this
  // week's held decisions and lags the stored flag, so the hook's verdict and
  // the held decision both withhold: either one is enough.
  const weightFiguresWithheld = withholdsWeightFigures(safety) || edPatternOpen;
  const weekRows = buildWeekRows({
    withholdWeight: weightFiguresWithheld,
    // Same two sources as the line above: the hook's verdict (calm, an open
    // flag, a failed read or the unknown state) and this week's held
    // decision, which can lead the stored flag.
    suppressed: safety.suppressed || edPatternOpen,
    sessionsCompleted,
    sessionsPlanned,
    prsThisWeek,
    weight: {
      value: weightChipValue,
      icon: trendIcon,
      label: withScience('7-day trend', 'EWMA', !!userProfile?.showScience),
      tooltip: trend.delta !== null
        ? `${GLOSSARY.ewma} This is the scale reading. The weekly decision is made from the coaching trend shown beside it, which ignores one-off spikes and accounts for how long ago you last logged.`
        : null,
    },
    // The rate's value is signed like the 7-day row above it, from the
    // engine's own number; a stored output from before C10F carried only
    // the label, which reads as it always did.
    rate: (trend.coachingRateLabel || Number.isFinite(trend.coachingRatePct)) ? {
      // Item 15: in the person's own body-weight unit, from the engine's own
      // %/wk and smoothed weight; no figure at all when either is missing
      // (never the old %/wk). Hidden under withholdsWeightFigures by
      // buildWeekRows.
      value: formatCoachingRateWeight(trend.coachingRatePct, trend.ewma7, bodyWeightUnits || 'st')
        ?? (Number.isFinite(trend.coachingRatePct) ? null : trend.coachingRateLabel),
      label: 'Coaching trend',
      tooltip: 'The rate this week\'s decision was made from. It smooths out one-off spikes and measures across the time that actually passed since your last regular weigh-ins, so it can differ a little from the raw scale reading.',
    } : null,
    context: coachCtx,
    checkin,
  });
  // What comes next: the reintroduction ramp's own line when it is
  // stepping (T2-25; the other story changes are the adjustment cards
  // above), then the coach's forward line in the user's register, split
  // into its day and its tail.
  const rampChanges = (weeklyStory?.changing ?? []).filter((c) => c.from === 'plan.reintroduction');
  const forwardLead = coachResponse.forward ? splitLead(coachResponse.forward) : null;

  // E9: the weekly reveal is a staged disclosure. Four beats land in
  // sequence on the UI thread: header, the coach's read, the verdict (the
  // hero gets the long beat so the main move lands with weight), then the
  // evidence (chips + ledger). Everything below the ledger renders static;
  // the SAFETY zone and held decisions are deliberately NEVER animated.
  const stage = (i, duration = motion.enter) =>
    reduceMotion ? undefined : FadeInDown.duration(duration).delay(i * motion.micro);

  return (
    <SafeAreaView style={[styles.safe, live.safe]} edges={['top', 'bottom']}>
      <BackHeader title="Coaching decision" onBack={handleClose} />
      <ScrollView
        contentContainerStyle={[styles.content, { paddingHorizontal: t.screenPadding }]}
        showsVerticalScrollIndicator={false}
      >
        {/* D15 (founder ruling 2026-07-09): the adherence-why line, said once
            ever, on the first real weekly output (showAdherenceWhy is set at
            load time from the '@volyume_seen_*' flag and never re-shown). */}
        {showAdherenceWhy ? (
          <View style={styles.coachNoteRow}>
            <Ionicons name="bulb-outline" size={14} color={t.colors.primary} />
            <Text style={[styles.coachNoteText, live.coachNoteText]}>
              Your coach learns most from consistency. The more sessions you log, the better it understands how your body responds, and the more precisely it can adjust your plan.
            </Text>
          </View>
        ) : null}

        {/* 1. THE DECISION. One elevated card, Today's hero shape. A change
            week's hero adjustment card carries the same eyebrow and footer;
            a hold week draws it here. "Hold everything" is a decision too,
            never amber (Wave A B6); with safety holds active the copy
            defers to them rather than claiming the plan is simply working. */}
        <Reanimated.View entering={stage(0, motion.hero)}>
          {heroCardEl ?? (
            <Card elevated style={styles.decisionCard}>
              {decisionEyebrow}
              <Text style={[styles.decisionTitle, live.decisionTitle]} accessibilityRole="header">
                {heldDecisions && heldDecisions.length > 0
                  ? 'No changes this week.'
                  : 'Nothing to change. The plan is working.'}
              </Text>
              {decisionFooter}
            </Card>
          )}
        </Reanimated.View>

        {/* The remaining adjustments, collapsed under one expander. Each card
            keeps its own Apply and "Applied" chip exactly. */}
        {/* Item 15: with two or fewer cards (always today) both show. */}
        {secondaryEls.length > 0 && secondaryEls.length <= 2 ? (
          <View>
            {secondaryEls.map((el, i) => <View key={i}>{el}</View>)}
          </View>
        ) : null}
        {secondaryEls.length > 2 ? (
          <CollapsibleSection
            title={`More adjustments (${secondaryEls.length})`}
            open={moreOpen}
            onToggle={() => setMoreOpen(v => !v)}
          >
            {secondaryEls.map((el, i) => <View key={i}>{el}</View>)}
          </CollapsibleSection>
        ) : null}

        {/* Food-level receipt: when the calorie change edited an active meal
            plan, the coach says what moved. The deep link to the plan lives
            here, beside the receipt it belongs to. */}
        {planEditNote ? (
          <Card style={styles.planEditCard} accessibilityRole="summary">
            <CardTitle title="Your meal plan" />
            <Text style={[styles.planEditHeadline, live.planEditHeadline]}>{planEditNote.headline}</Text>
            <Text style={[styles.planEditBody, live.planEditBody]}>{planEditNote.body}</Text>
            {planEditNote?.deepLink ? (
              <Button
                title={planEditNote.deepLink.label}
                variant="secondary"
                size="sm"
                icon="restaurant-outline"
                fullWidth={false}
                onPress={() => navigation.navigate('DiaryTab', { screen: 'MealPlan', initial: false })}
                accessibilityLabel={planEditNote.deepLink.label}
              />
            ) : null}
          </Card>
        ) : null}

        {/* SAFETY zone (U-B-1 §3): always visible, NEVER collapsed, directly
            under the decision it qualifies. Rapid-loss alert, the diet break
            when it is a safety block (not the hero), and the held decisions
            (with their ED-pattern and rapid-loss blocks, untouched). */}
        {rapidWeightLossFlag && <RapidLossAlert />}
        {zones.dietBreakInSafety ? dietBreakCardEl : null}
        {heldDecisions && heldDecisions.length > 0 ? (
          <View style={styles.section}>
            <SectionLabel heading>{heldSectionLabel(heldDecisions)}</SectionLabel>
            <HeldDecisionsCard decisions={heldDecisions} energyUnit={energyUnit} />
          </View>
        ) : null}

        {/* 2. YOUR WEEK: every fact once, as rows (D206, "cut the
            duplicate"). */}
        {weekRows.length > 0 ? (
          <Reanimated.View entering={stage(1)} style={styles.section}>
            <SectionLabel heading>Your week</SectionLabel>
            <WeekRowsCard rows={weekRows} />
            {/* U4: cycle-phase reassurance for a small period-week water rise
                (advisory; only for a female user who flagged her period). */}
            {cyclePhaseNote?.note ? (
              <View style={styles.coachNoteRow}>
                <Ionicons name="water-outline" size={14} color={t.colors.primary} />
                <Text style={[styles.coachNoteText, live.coachNoteText]}>{cyclePhaseNote.note}</Text>
              </View>
            ) : null}
          </Reanimated.View>
        ) : null}

        {/* D86 (founder 2026-07-23): progress photos are an optional add-on to
            check-ins, so their note is one compact card: the receipt headline
            plus a single muted line (the receipt's detail when present, else
            the shared non-authority sentence), every branch stating that
            targets come from logged data. Packet composition, ED/calm
            suppression and engine isolation are untouched
            (progressScanCoachIsolation.guard.test.js). Card has no
            `accessible` prop, so the accessible grouping stays on this View. */}
        {canShowProgressScanCoachContext ? (
          <View
            accessible
            accessibilityRole="summary"
            accessibilityLabel={scanAssessmentPacket ? scanAssessmentAccessibilityLabel(scanAssessmentPacket) : progressScanCoachContext.body}
          >
            <Card style={styles.planEditCard}>
              <CardTitle title={progressScanCoachContext.title} />
              {scanAssessmentPacket ? (
                <>
                  <Text style={[styles.planEditBody, live.planEditBody]}>{scanAssessmentPacket.receipt.headline}</Text>
                  {(scanAssessmentPacket.receipt.detail || scanAssessmentUsedSentence) ? (
                    <Text style={[styles.scanAssessmentDetail, live.scanAssessmentDetail]}>
                      {scanAssessmentPacket.receipt.detail ?? scanAssessmentUsedSentence}
                    </Text>
                  ) : null}
                </>
              ) : (
                <Text style={[styles.planEditBody, live.planEditBody]}>{progressScanCoachContext.body}</Text>
              )}
            </Card>
          </View>
        ) : null}

        {/* 3. NEXT: the reintroduction ramp while it steps, then the coach's
            forward line (its register, its day). */}
        {(rampChanges.length > 0 || forwardLead) ? (
          <View style={styles.section}>
            <SectionLabel heading>Next</SectionLabel>
            <Card padding="none">
              {rampChanges.map((c, i) => (
                <TextRow key={c.text} first={i === 0} icon="trending-up-outline" title={c.text} sub={c.why} />
              ))}
              {forwardLead ? (
                <TextRow
                  first={rampChanges.length === 0}
                  icon="calendar-outline"
                  title={forwardLead.title}
                  sub={forwardLead.sub}
                />
              ) : null}
            </Card>
          </View>
        ) : null}

        {/* B4: contest countdown. Deliberately BELOW the safety shelf (rule 1:
            holds outrank the countdown, unchanged) and null under any open
            wellbeing flag (rule 2/5, enforced in the pure lib). Neutral
            styling, never amber. Process checkpoints only; peak week adds the
            standard medical line (docs/b4-contest-countdown-ed-review-2026-07-02.md). */}
        {countdown ? (
          <Card style={styles.countdownCard} accessibilityRole="summary">
            <Text style={[styles.countdownLine, live.countdownLine]}>{countdown.line}</Text>
            {countdown.checkpoint ? (
              <>
                <Text style={[styles.countdownCheckpointTitle, live.countdownCheckpointTitle]}>{countdown.checkpoint.title}</Text>
                <Text style={[styles.countdownCheckpointDetail, live.countdownCheckpointDetail]}>{countdown.checkpoint.detail}</Text>
              </>
            ) : null}
            {countdown.isPeakWeek ? (
              <Text style={[styles.countdownDisclaimer, live.countdownDisclaimer]}>
                Volyume provides estimates and guidance, not medical advice. Consult a qualified professional before making significant changes to your diet or training.
              </Text>
            ) : null}
          </Card>
        ) : null}

        {/* 4. PLAN AHEAD: rows that take you somewhere, in the app's own row
            idiom (SettingRow, the Coach tab's NavRow): the amber glyph box
            means "this goes somewhere". Coaching history is always here, so
            a consistently on-target user has a route to it (Wave A B6). The
            great-week share appears only on a genuinely great, ED-safe week
            (blueprint §5/§7); no haptic on either (wellbeing-adjacent). */}
        <View style={styles.section}>
          <SectionLabel heading>Plan ahead</SectionLabel>
          <Card padding="none" style={styles.navGroup}>
            <SettingRow
              icon="restaurant-outline"
              label="Plan next week's meals"
              sub={planningWeek ? 'Building your week' : "Built to next week's targets, with a shopping list."}
              onPress={openMealPlanChoice}
              accessibilityLabel="Plan next week's meals"
            />
            {greatWeek ? (
              <SettingRow
                icon="share-outline"
                label="Create share image"
                sub="This week, as an image to share."
                onPress={handleShareWeek}
                accessibilityLabel="Create share image"
              />
            ) : null}
            <SettingRow
              icon="time-outline"
              label="Coaching history"
              sub="Every week's decision and what stayed the same."
              onPress={() => navigation.navigate('CoachHeldHistory')}
              accessibilityLabel="Coaching history"
            />
          </Card>
        </View>

        <Button
          title="Done"
          variant={heroSolidApplyShown ? 'secondary' : 'primary'}
          tick
          fullWidth
          onPress={handleClose}
          accessibilityLabel="Done"
        />

        {/* D86 (founder 2026-07-23): the medical-guidance line stays; the
            science grounding lives on the Methodology screen, one tap from
            the decision card's link. */}
        <Text style={[styles.credentialNote, live.credentialNote]}>
          Volyume provides estimates and guidance, not medical advice. Consult a qualified professional before making significant changes to your diet or training.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  // ── D206 redesign (founder order 2026-09-26) ───────────────────────────────
  // A section is the Coach tab's own: a label, then its group, 12 apart
  // (YouScreen `section`); the page spaces sections by its content gap.
  section: { gap: spacing.md },
  // The decision card, Today's hero shape: the week eyebrow, the decision
  // at h2 (the one loud line on the screen), then the footer.
  decisionCard: { gap: spacing.sm },
  decisionEyebrow: { gap: spacing.xxs },
  decisionTitle: { ...type.h2, color: colors.textPrimary },
  decisionFooter: { gap: spacing.sm },
  decisionWhy: { ...type.bodySm, color: colors.textSecondary },
  decisionMeta: { ...type.captionTight, color: colors.textMuted },
  decisionOutcome: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  decisionOutcomeGlyph: { marginTop: spacing.xxs },
  decisionOutcomeText: { flex: 1 },
  decisionRule: { height: StyleSheet.hairlineWidth, backgroundColor: colors.borderSubtle, marginTop: spacing.xs },
  // Plan ahead's rows run edge to edge inside their card, as in Settings.
  navGroup: { overflow: 'hidden' },
  // The held card's structured safety blocks keep the padding they had.
  heldSafety: { padding: spacing.lg, gap: spacing.md },
  coachNoteRow: {
    flexDirection: 'row', alignItems: 'flex-start', gap: spacing.xs,
    paddingHorizontal: spacing.md, paddingVertical: spacing.sm,
  },
  coachNoteText: { ...type.bodySm, flex: 1, color: colors.textSecondary },
  // R2 cohesion (2026-09-26, founder order): this card renders through the
  // <Card> primitive now (box + radius + padding come from there); only the
  // internal gap remains local. planEditHead is gone with it -- the title on
  // all three uses is a SectionLabel, default tone.
  planEditCard: {
    gap: spacing.xs,
  },
  planEditHeadline: { ...type.body, color: colors.textPrimary },
  planEditBody: { ...type.bodySm, color: colors.textSecondary },
  // D86: scanAssessmentBlock/scanAssessmentHeadline deleted with the receipt
  // sub-block; the compact card renders headline via planEditBody and one
  // muted line via scanAssessmentDetail.
  scanAssessmentDetail: { ...type.caption, color: colors.textSecondary },
  // Founder device report 2026-08-06: the screen's quiet actions (formerly a
  // mix of hand-rolled pills and bare text links) all render the shared
  // Button secondary variant now; only these layout crumbs remain local.
  // quietActionCentred retired (R2 cohesion): Coaching history moved into
  // footerActions below, full width, no longer centred.
  quietActionSpace: { marginTop: spacing.xs },
  // D219 lane A3: the check-in card's set-by-set lines sit under the Apply row.
  checkinLines: { marginTop: spacing.sm, gap: spacing.xs },
  safe: {
    flex: 1,
    backgroundColor: colors.background,
  },

  // Scroll content
  content: {
    padding: spacing.lg,
    gap: spacing.lg,
    paddingBottom: spacing.xxxl,
  },

  // Insufficient data
  insufficientIconRow: {
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  // R2 cohesion (2026-09-26): role-based type (rule 3); only this screen's
  // own layout (centring, the gap below it) stays local.
  insufficientTitle: {
    ...type.h3,
    color: colors.textPrimary,
    marginBottom: spacing.sm,
    textAlign: 'center',
  },
  insufficientBody: {
    ...type.body,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  // A3 held-decision receipt inside the insufficient-data card.
  receiptRows: {
    alignSelf: 'stretch',
    gap: spacing.xs,
    marginBottom: spacing.md,
  },
  receiptLabel: {
    ...type.caption,
    color: colors.textMuted,
    marginBottom: spacing.xxs,
  },
  receiptRow: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.xs,
  },
  receiptRowText: {
    ...type.bodySm, color: colors.textSecondary,
  },
  receiptUnlock: {
    ...type.caption,
    color: colors.textPrimary,
    fontWeight: fontWeight.semibold,
    textAlign: 'center',
    marginTop: spacing.sm,
  },



  // Generic card: box (surface, radius, border, padding) now comes from
  // the <Card> primitive; only the non-box gap remains as a local extra.
  card: {
    gap: spacing.md,
  },

  // Next week adjustments
  adjustmentRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    paddingVertical: spacing.xs,
  },
  adjustmentIconWrap: {
    width: 32,
    height: 32,
    // R2 (2026-07-11): icon-backing family -> radius.md (control/input/
    // icon-backing class, FOOD-DESIGN-STANDARD.md section 4). Was radius.sm.
    borderRadius: radius.md,
    backgroundColor: colors.primaryBg,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.hair,
  },
  adjustmentContent: {
    flex: 1,
    gap: spacing.xxs,
  },
  adjustmentLabel: {
    ...type.bodyStrong,
    color: colors.textPrimary,
    flexShrink: 1,
  },
  // A1 verdict: the hero decision statement reads at heading size with
  // tabular numerals (03 gap #1 elite description).
  adjustmentLabelHero: {
    ...type.h3,
    color: colors.textPrimary,
    flexShrink: 1,
    fontVariant: ['tabular-nums'],
  },
  appliedChip: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.xs2,
    backgroundColor: colors.successBg ?? colors.surface2,
    borderRadius: radius.full,
    paddingHorizontal: spacing.sm, paddingVertical: spacing.xxs,
    borderWidth: 1, borderColor: withAlpha(colors.success ?? colors.primary, alpha.mid),
  },
  appliedChipText: {
    ...type.captionStrong,
    color: colors.success ?? colors.primary,
  },
  adjustmentNote: {
    ...type.bodySm,
    color: colors.textSecondary,
  },
  // NU-4: the pre-tap absolute + duration line (and the applied clamp line).
  adjustmentDetail: {
    ...type.bodySm,
    color: colors.textPrimary,
    fontWeight: fontWeight.semibold,
    fontVariant: ['tabular-nums'],
  },
  // NU-3: the floor/hold explanation that renders instead of the button.
  adjustmentHold: {
    ...type.bodySm,
    color: colors.textPrimary,
    fontWeight: fontWeight.semibold,
  },
  // M4: the Apply buttons ride the Button primitive (primary = the A1
  // one-amber hero, outline = every quiet Apply); this override keeps the
  // shipped pill geometry on top of the primitive's chrome.
  applyPill: {
    borderRadius: radius.full,
    paddingHorizontal: spacing.lg,
    minWidth: 84,
    minHeight: touchTarget.minimum, // U-B-1 §5: WCAG/iOS touch target
  },
  applySlot: { alignSelf: 'center' },
  applySlotStart: { alignSelf: 'flex-start', marginTop: spacing.md },

  // Why this week
  planNote: {
    flexDirection: 'row', alignItems: 'flex-start', gap: spacing.xs,
    marginTop: spacing.md, paddingTop: spacing.md,
    borderTopWidth: 1, borderTopColor: colors.border,
  },
  planNoteText: {
    ...type.caption, flex: 1, color: colors.textMuted, lineHeight: 17,
  },

  // U-B-1 §5: ≥44px tap target for the quiet held-decision link.


  // Diet break card (box from <Card>; only the gap is a local extra)
  dietBreakCard: {
    gap: spacing.sm,
  },
  // R2 cohesion (2026-09-26): role-based type (rule 3).
  dietBreakTitle: {
    ...type.title,
    color: colors.textPrimary,
  },
  // A1 verdict: heading-size title when the diet break IS the decision.
  dietBreakTitleHero: {
    ...type.h3,
    color: colors.textPrimary,
  },
  dietBreakBody: {
    ...type.bodySm,
    color: colors.textSecondary,
  },
  dietBreakFootnote: {
    ...type.caption,
    color: colors.textMuted,
    lineHeight: 18,
  },

  // Button adoption: fill/radius/padding now come from <Button size="lg">
  // (primary variant); only the local margin and the larger-than-default
  // label size survive as overrides.
  doneBtn: {
    marginTop: spacing.sm,
  },
  doneBtnText: {
    fontSize: fontSize.lg,
  },
  // A1 one-amber rule: Done on the main card is a quiet text action (03 gap
  // #1). The solid doneBtn above stays for the insufficient-data and error
  // views, where it is the only action on screen.
  // Wave A B6: the permanent quiet route to the coaching history.
  // B4 countdown: deliberately neutral (no amber). R2 cohesion (2026-09-26):
  // renders through <Card> now, same family as its sibling surface cards
  // (planEditCard/holdHeroCard/coachLeadCard/focusCard); marginTop is gone
  // (the scroll content's own gap already separates it). The key stays,
  // empty, only so the JSX below still names styles.countdownCard -- the
  // ED/calm suppression gate that hides this surface is untouched.
  countdownCard: {},
  countdownLine: {
    ...type.h3,
    color: colors.textPrimary,
  },
  countdownCheckpointTitle: {
    ...type.bodyStrong,
    color: colors.textSecondary,
    marginTop: spacing.sm,
  },
  countdownCheckpointDetail: {
    ...type.body,
    color: colors.textSecondary,
    marginTop: spacing.xs,
  },
  countdownDisclaimer: {
    ...type.caption,
    color: colors.textMuted,
    marginTop: spacing.md,
  },
  credentialNote: {
    ...type.caption,
    color: colors.textMuted,
    lineHeight: 17,
    textAlign: 'center',
    paddingHorizontal: spacing.md,
    marginTop: spacing.sm,
  },
  // D86: credentialNoteRow/credentialNoteInline/credentialTermRow deleted
  // with the credential jargon row; credentialNote (the medical line) stays.

  // Held decisions transparency card (box from <Card>; gap is the local extra)
  heldCard: {
    gap: spacing.sm,
  },
  edLockoutCard: {
    backgroundColor: colors.surface2,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.warning,
    padding: spacing.lg,
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  edLockoutHeader: {
    fontSize: fontSize.xs,
    fontFamily: fontFamily.semibold, fontWeight: fontWeight.semibold,
    color: colors.warning,
    textTransform: 'uppercase',
    letterSpacing: letterSpacing.overline,
  },
  edLockoutTitle: {
    fontSize: fontSize.lg,
    fontFamily: fontFamily.bold, fontWeight: fontWeight.bold,
    color: colors.textPrimary,
  },
  edLockoutBody: {
    fontSize: fontSize.sm,
    color: colors.textPrimary,
    lineHeight: 21,
  },
  edLockoutReadMoreBox: {
    marginTop: spacing.xs,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  edLockoutReadMoreText: {
    fontSize: fontSize.sm,
    color: colors.textSecondary,
    lineHeight: 21,
  },
  edLockoutCtaRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.xs,
    flexWrap: 'wrap',
  },
  edLockoutCtaPrimary: {
    flex: 1,
    minWidth: 140,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.primaryFill,
    alignItems: 'center',
  },
  edLockoutCtaPrimaryText: {
    color: colors.onPrimary,
    fontFamily: fontFamily.bold, fontWeight: fontWeight.bold,
    fontSize: fontSize.sm,
  },
  edLockoutCtaGhost: {
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
  },
  edLockoutCtaGhostText: {
    color: colors.textSecondary,
    fontFamily: fontFamily.medium, fontWeight: fontWeight.medium,
    fontSize: fontSize.sm,
  },
  edLockoutBottomNote: {
    marginTop: spacing.xs,
    fontSize: fontSize.xs,
    color: colors.textMuted,
    fontStyle: 'italic',
    lineHeight: 18,
  },
  edClearedCard: {
    backgroundColor: colors.surface2,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.success,
    padding: spacing.lg,
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  edClearedHeader: {
    fontSize: fontSize.xs,
    fontFamily: fontFamily.semibold, fontWeight: fontWeight.semibold,
    color: colors.success,
    textTransform: 'uppercase',
    letterSpacing: letterSpacing.overline,
  },
  edClearedTitle: {
    fontSize: fontSize.lg,
    fontFamily: fontFamily.bold, fontWeight: fontWeight.bold,
    color: colors.textPrimary,
  },
  edClearedBody: {
    fontSize: fontSize.sm,
    color: colors.textPrimary,
    lineHeight: 21,
  },
});

// CP-10 stage 3 (theming, item 1 coach-half polish, 2026-07-10): the shared
// "frozen base + live override" map for this screen's many function-component
// scopes (AdjustmentRow, TrainingNextWeekCard, DietBreakCard,
// HeldDecisionsCard, EdPatternLockoutBlock, EdPatternClearedBlock,
// RapidLossCorrectedBlock, InsufficientDataView, LoadErrorView, and the
// default-exported CoachOutputScreen) -- each calls
// `const t = useTheme(); const live = buildLiveStyles(t);` (the default
// export memoises this on `t` with useMemo, this screen is large and
// re-renders often across its apply/settle state machine) and appends
// `live.KEY` after `styles.KEY` in every style array, same pattern as
// WorkoutSummaryScreen.js's buildLiveStyles. Extracted to one function so
// every scope stays in step with the frozen `styles` block above and with
// each other -- every key here mirrors only the colour/fontSize/type-bearing
// sub-properties of the matching frozen style, at identical rest values;
// pure layout keys (flex/gap/padding/width, no token) are correctly omitted,
// there is nothing to unfreeze for them. This is colour/type PLUMBING ONLY:
// it changes no logic, no copy, no render-condition ordering, including in
// the ED-safety-adjacent blocks (held decisions, ED lockout/cleared,
// rapid-loss-corrected), whose render logic stays byte-identical apart from
// these style-array appends.
function buildLiveStyles(t) {
  return {
    decisionTitle: { ...t.type.h2, color: t.colors.textPrimary },
    decisionWhy: { ...t.type.bodySm, color: t.colors.textSecondary },
    decisionMeta: { ...t.type.captionTight, color: t.colors.textMuted },
    decisionRule: { backgroundColor: t.colors.borderSubtle },
    coachNoteText: { ...t.type.bodySm, color: t.colors.textSecondary },
    // R2 cohesion (2026-09-26): planEditCard/holdHeroCard/coachLeadCard/
    // nextReadCard/focusCard/countdownCard now draw their box through
    // <Card>, which already reads the live theme itself, so their live
    // entries (and planEditHead/focusLabel/storyHeading, all retired in
    // favour of SectionLabel) are gone from here too.
    planEditHeadline: { ...t.type.body, color: t.colors.textPrimary },
    planEditBody: { ...t.type.bodySm, color: t.colors.textSecondary },
    scanAssessmentDetail: { ...t.type.caption, color: t.colors.textSecondary },
    safe: { backgroundColor: t.colors.background },
    insufficientTitle: { ...t.type.h3, color: t.colors.textPrimary },
    insufficientBody: { ...t.type.body, color: t.colors.textSecondary },
    receiptLabel: { ...t.type.caption, color: t.colors.textMuted },
    receiptRowText: { ...t.type.bodySm, color: t.colors.textSecondary },
    receiptUnlock: { ...t.type.caption, color: t.colors.textPrimary },
    adjustmentIconWrap: { backgroundColor: t.colors.primaryBg },
    adjustmentLabel: { ...t.type.bodyStrong, color: t.colors.textPrimary },
    adjustmentLabelHero: { ...t.type.h3, color: t.colors.textPrimary },
    appliedChip: {
      backgroundColor: t.colors.successBg ?? t.colors.surface2,
      borderColor: withAlpha(t.colors.success ?? t.colors.primary, alpha.mid),
    },
    appliedChipText: { ...t.type.captionStrong, color: t.colors.success ?? t.colors.primary },
    adjustmentNote: { ...t.type.bodySm, color: t.colors.textSecondary },
    adjustmentDetail: { ...t.type.bodySm, color: t.colors.textPrimary },
    adjustmentHold: { ...t.type.bodySm, color: t.colors.textPrimary },
    planNote: { borderTopColor: t.colors.border },
    planNoteText: { ...t.type.caption, color: t.colors.textMuted },
    dietBreakTitle: { ...t.type.title, color: t.colors.textPrimary },
    dietBreakTitleHero: { ...t.type.h3, color: t.colors.textPrimary },
    dietBreakBody: { ...t.type.bodySm, color: t.colors.textSecondary },
    dietBreakFootnote: { ...t.type.caption, color: t.colors.textMuted },
    doneBtnText: { fontSize: t.fontSize.lg },
    countdownLine: { ...t.type.h3, color: t.colors.textPrimary },
    countdownCheckpointTitle: { ...t.type.bodyStrong, color: t.colors.textSecondary },
    countdownCheckpointDetail: { ...t.type.body, color: t.colors.textSecondary },
    countdownDisclaimer: { ...t.type.caption, color: t.colors.textMuted },
    credentialNote: { ...t.type.caption, color: t.colors.textMuted },
    edLockoutCard: { backgroundColor: t.colors.surface2, borderColor: t.colors.warning },
    edLockoutHeader: { fontSize: t.fontSize.xs, color: t.colors.warning },
    edLockoutTitle: { fontSize: t.fontSize.lg, color: t.colors.textPrimary },
    edLockoutBody: { fontSize: t.fontSize.sm, color: t.colors.textPrimary },
    edLockoutReadMoreBox: { borderTopColor: t.colors.border },
    edLockoutReadMoreText: { fontSize: t.fontSize.sm, color: t.colors.textSecondary },
    edLockoutCtaPrimary: { backgroundColor: t.colors.primaryFill },
    edLockoutCtaPrimaryText: { color: t.colors.onPrimary, fontSize: t.fontSize.sm },
    edLockoutCtaGhost: { borderColor: t.colors.border },
    edLockoutCtaGhostText: { color: t.colors.textSecondary, fontSize: t.fontSize.sm },
    edLockoutBottomNote: { fontSize: t.fontSize.xs, color: t.colors.textMuted },
    edClearedCard: { backgroundColor: t.colors.surface2, borderColor: t.colors.success },
    edClearedHeader: { fontSize: t.fontSize.xs, color: t.colors.success },
    edClearedTitle: { fontSize: t.fontSize.lg, color: t.colors.textPrimary },
    edClearedBody: { fontSize: t.fontSize.sm, color: t.colors.textPrimary },
  };
}
