import { useState, useCallback, useEffect, useMemo, useRef, createContext, useContext } from 'react';
import {
  View, StyleSheet, Linking, AccessibilityInfo,
} from 'react-native';
import { navigateCrossTab } from '../navigation/navigateCrossTab';
import { SafeAreaView } from 'react-native-safe-area-context';
import useReturnToTab, { currentTabName } from '../hooks/useReturnToTab';
import useAppStore from '../store/useAppStore';
import { useShallow } from 'zustand/react/shallow';
import { runWeeklyCoach, mapCalsAdherence, WEIGHT_READ_OFF_NOTE } from '../lib/weeklyCoach';
import {
  consecutiveOffTargetWeeksFor, consecutivePoorRecoveryWeeksFor, consecutiveExceededWeeksFor,
} from '../lib/offTargetChain';
import { liveSafetyHolds } from '../lib/coachOutput/liveSafetyHolds';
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
import {
  coachFiguresWithheld, buildCalorieWords, heldRowsLeft, heldRowsBesideClimb, plannedWeekWords, saysChangeIsSettling, calorieStaysNote, calorieFollowUpLine, holdFollowUpLine,
  nextCheckinDateLabel, buildEarlyWarnings, whatWouldChangeLine, safetySpeaks, buildCelebration, cutStartWeight, dietBreakLine, startingLineText,
} from '../lib/coachOutput/coachLines';
import { trendInBand } from '../lib/trendInBand';
import { priorWeekRates, earlyRepeatReviews } from '../lib/bestCoach/trailingWeeks';
import { readIntakePattern, readTrainedFrequency, readRecoveryLink } from '../lib/bestCoach/reads';
import { recentHoldTypes } from '../lib/bestCoach/weekChanged';
import { intakePatternReason } from '../lib/bestCoach/weekdayPatterns';
import { frequencyLine } from '../lib/bestCoach/trainedFrequency';
import { recoveryLinkLine } from '../lib/bestCoach/sixCheckins';
import { isCompletedCoachDecision } from '../lib/coachDecision';
import {reviewing} from '../lib/review/flags';
import {allocations, snapshot, targets as reviewTargets} from '../lib/review/evidence';
import WeeklyReviewQuestions from '../components/WeeklyReviewQuestions';
import CoachWords from '../components/CoachWords';
import useCoachText from '../hooks/useCoachText';
import { COACH_CHANGE_ENABLED, COACH_REVIEW_ENABLED } from '../lib/askCoach/config';
import { changeFacts, reviewFacts } from '../lib/askCoach/coachText';
import { COACH_OUTPUT_VIEWED_KEY_FOR, COACH_OFFERED_APPLY_KEY_FOR } from '../lib/home/unseenCoachChange';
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
  getActiveBlock,
  getMesocycleWeeks,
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
import { getRecentIntakeSummary, getActiveMealPlan, updateMealPlan } from '../lib/food/db';
import { coachingIntake, coachFoodAnswer } from '../lib/food/fullDays';
import { localWeekStartMs, localWeekEndMs, localDayKey, civilDayDifference } from '../lib/dayKey';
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
import { ageFromDateOfBirth } from '../lib/ageFromDateOfBirth';
import { stripAutoNotes } from '../lib/checkinDerive';
import { effectiveMaintenanceReceipt, resolveEffectiveMaintenance } from '../lib/effectiveMaintenance';
import { computeCalorieTargets, computeVolumeApply, computeDeloadVolume, deloadShare, computeDietBreakTargets, markApplied, isApplied, markDeclined, isDeclined } from '../lib/coachApply';
import { loadVolumeIncreaseHolds } from '../lib/coachApplySafety';
// D219 lane A3 (design 4.10): the check-in for a plan the new planner built is
// placed set by set. resolveCheckinPlan only reads; writeCheckinPlan runs on
// Apply. Both give way to today's path (null) for every other plan.
import { resolveCheckinPlan, writeCheckinPlan, checkinWithheld } from '../lib/checkinPlan';
import { LEAN_MASS_APPLY_LINE } from '../lib/leanMassWords';
// A1 (NU-3/4/6): pure display classifiers + row strings for honest Apply rows.
// They only CALL coachApply's real policy functions; nothing is recomputed.
import {
  classifyCalorieApply,
  leanMassLineOf,
  floorHoldLine,
  floorClampLine,
  preTapTargetLine,
  macroLine,
  signedEnergyChange,
} from '../lib/coachApplyView';
// NU-6: every energy figure this screen renders honours the kJ display
// preference, as the food domain already does. Engine values stay kcal.
import { formatEnergy, energyUnitLabel, MINUS, NBSP, unitLabel } from '../lib/format';
import { formatBodyWeight } from '../lib/units';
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
import { COACHING_HISTORY_TITLE } from '../lib/coachHomeCopy';
import InfoTooltip from '../components/InfoTooltip';
import { GLOSSARY } from '../lib/coachGlossary';
// M4 (audit 03b §3.3b): the Apply rows ride the Button primitive's
// idle → loading → success morph; the settle wrappers below animate the
// swap into the settled row state (Applied chip, or the NU-3 hold line).
import Button from '../components/Button';
import { pendingApplyKeys, offeredChangeKeys, combinedApplyRow, decisionChangeState, trainingOffersApply, caloriesOfferApply, dietBreakOffersApply } from '../lib/coachOutput/applyAll';
import { RECOVERY_WEEK_ROW, recoveryWeekStory, addedSetsLine, trainingOffer, trainingWeekFacts } from '../lib/coachOutput/trainingAsDrawn';
import { checkinPreviewInput } from '../lib/coachOutput/readTrainingAsDrawn';
import CoachingSetupCard from '../components/CoachingSetupCard';
import CoachingPausedCard from '../components/CoachingPausedCard';
import useCoachingPause, { useResumeCoaching } from '../hooks/useCoachingPause';
import useCoachingSetUp from '../hooks/useCoachingSetUp';
import SectionLabel from '../components/SectionLabel';
import { appAlert } from '../components/AppAlert';
import Reanimated, { FadeIn, FadeOut, FadeInDown } from 'react-native-reanimated';
import { selectCoachOutputZones } from '../lib/coachOutputZones';
import { getTrainingStatus, gainCeilingFor } from '../lib/trainingStatus';
import { enforceEnergyChoice } from '../lib/energyChoiceEnforce';
import { colors, motion, redesignTokens } from '../styles/theme';
import useTheme from '../hooks/useTheme';
import useStackAtLargeText from '../hooks/useStackAtLargeText';
import { displayWeekLabel } from '../lib/coachGoalLabel';
import { decideForWeek, decisionWeekLine, engineRecoveryWeek, ownDecisionBlockWeek, readBlockWeek, readPosition, weekByWorkouts } from '../lib/blockWeek';
import { previewChange } from '../lib/coachOutput/caloriesAsDrawn';
import { rollKeepBuilding, takeRecoveryWeek } from '../lib/keepBuilding';
import RecoveryChoice from '../components/RecoveryChoice';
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
  decisionWeekRange,
  decisionAgeNote,
} from '../lib/coachOutput/viewCopy';
import {
  CardTitle,
  DecisionEyebrow,
  DecisionFooter,
  DecisionPanel,
  PanelRule,
  RapidLossAlert,
  TextRow,
  WeekRowsCard,
} from '../components/coachOutput/CoachOutputCards';
import Type from '../components/Type';
import Icon from '../components/Icon';
import Page from '../components/Page';
import { NavRow, NavGroup } from '../components/NavRow';
import { deriveSafetyState, withholdsWeightFigures } from '../lib/safetyState';
import useSafetyState from '../hooks/useSafetyState';
import useDeficitHold from '../hooks/useDeficitHold';
import { reviewShown } from '../lib/deficitHold';
import {
  dietBreakRecord, dietBreakReceipt, computeDietBreakReturnTargets, DIET_BREAK_UNREAD,
  DIET_BREAK_WEEK_CHOICES, DIET_BREAK_DEFAULT_WEEKS, DIET_BREAK_RETURN_QUESTION,
} from '../lib/dietBreak';
import ChipRow from '../components/ChipRow';
import WeekShareSheet from '../components/WeekShareSheet';
import { weekShareWithheld } from '../lib/weekShare';
import { medicineLineFor, pregnancyIn, reviewSince, trendReadFrom } from '../lib/bodyAnswers';
import { isGreatWeek, weeklyRecapDataFor } from '../lib/shareCard/greatWeek';
import useRaisedSafety from '../hooks/useRaisedSafety';
import { isOwnMarked } from '../lib/ownTargets';
import useHideNumbers from '../hooks/useHideNumbers';
import { coverFigures } from '../lib/hideNumbers';
import { awaitWholeRestore } from '../lib/sync/historyHold';

// Usability round two (F4, lead review 2026-12-20): this screen is only open to a person who has set coaching up.
// A row carrying the own-targets marker is that person's own typed figures from before setup (it can only survive
// here if setup's own save failed), so the coach treats it as no stored targets, exactly as before own targets
// existed: nothing is sized from it and nothing is applied over it.
async function readCoachTargets(userId) {
  const row = await getNutritionTargets(userId);
  return isOwnMarked(row) ? null : row;
}


// D15 (founder ruling 2026-07-09, plan-G section 2.2/4, Q3 "both" placement):
// the adherence-why line's one-time seen-flag, same '@volyume_seen_*'
// once-ever convention as ActiveWorkoutScreen's info tip / DiaryScreen's
// hint captions. Shown once on the first real (non-baseline) weekly coach
// output, then never again. The other placement is ProSetupCompleteScreen.
const ADHERENCE_WHY_SEEN_KEY = '@volyume_seen_coach_adherence_why';
// The once-ever coach note (D15), written once so the visible line and its spoken label are one string.
const ADHERENCE_WHY_TEXT = 'The more workouts and weigh-ins you log, the more your coach has to go on, and the closer its changes fit you.';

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

// The screen's one solid action. Every place the Coaching decision draws its main button (the
// hero Apply, and "Got it" when there is nothing yet to decide) draws it here, so there is one
// main button in this file; the quieter Apply, "Keep as is", Done and the safety links are
// secondary or tertiary Buttons. At run time only one solid button is on the page: the hero's
// Apply (the engine's own top decision, selectCoachOutputZones), or "Got it" on the
// insufficient-data page, which has no other action.
function MainAction(props) {
  return <Button {...props} />;
}

// A1 one-main-action rule: `emphasis` marks the hero decision row (the screen's
// ONE solid Apply, full width under the text); every other row's Apply is the
// outlined secondary. `detail` is the NU-4 pre-tap absolute/duration line;
// `holdNote` (NU-3) renders INSTEAD of the button when the computation would
// write nothing, so an Apply can never end in silence, `holdArrived` marks a
// tap-time hold so only that settle animates. `applyState` drives the Button
// morph; while it is 'success' the button stays mounted through its checkmark
// beat (the row is already applied underneath, so the "Applied" text waits for
// onApplySettled to avoid saying "Applied" twice at once).
// Campaign 18 job B: "Keep as is" is a real answer, and giving it a control is
// what lets Volyume tell a decision from an unopened screen.
// LOC-866 (F-135): rebuilt to the approved Decision frame. The change is the value
// line, its reason sits under it, the Apply is a full-width button UNDER the text
// (never a pill beside a crushed title), "Applied" replaces it as plain text, and
// "Keep as is" is the quiet tertiary action. No amber tile, no coloured chip.
//
// LOC-876 s5: when the hero row's Apply is the combined Apply for the whole
// week, it is spoken for what it does (every pending change), not for the
// one change printed beside it. The screen provides the combined handler and
// its spoken name here; a row whose onApply IS that handler uses the name.
const CombinedApplyContext = createContext(null);

function AdjustmentRow({
  declined = false,
  label, note, detail, holdNote, holdArrived, applied,
  applyState = 'idle', tooltip,
}) {
  const settling = applyState === 'success';
  return (
    <View style={styles.adjustment}>
      <View style={styles.adjustmentLabelRow}>
        <Type role="valueSmall" style={styles.adjustmentLabel}>{label}</Type>
        {/* L04-11: the recovery-week (deload) row is the one jargon term
            named inline in an Apply row's label rather than a section
            header, so the gloss sits right next to it. */}
        {tooltip ? <InfoTooltip text={tooltip} /> : null}
      </View>
      {note ? <Type role="sub" tone="muted">{note}</Type> : null}
      {detail ? <Type role="label">{detail}</Type> : null}
      {holdNote && !applied ? (
        <HoldEnter live={holdArrived}>
          <Type role="label">{holdNote}</Type>
        </HoldEnter>
      ) : null}
      {declined ? (
        <Type role="detail" tone="muted">
          You chose to keep this as it is.
        </Type>
      ) : null}
      {applied && !settling ? (
        <Type role="action" accessibilityRole="text" style={styles.applied}>Applied</Type>
      ) : null}
    </View>
  );
}

// Owner order 19 Dec 2026: the two choices are drawn at the foot of the decision, OUTSIDE the grey panel (a button
// never sits inside a tinted card): one primary button and one secondary button of equal width (stacked, full width
// each, at large text). Same handlers, same states, same labels as before; only where and how they are drawn moved.
// `emphasis` marks the hero decision (the screen's ONE solid Apply); any other row's Apply is the outlined secondary.
function AdjustmentActions({
  onDecline, label, holdNote, applied,
  onApply, applyState = 'idle', onApplySettled, emphasis,
}) {
  const stacked = useStackAtLargeText();
  const settling = applyState === 'success';
  const showApply = (!!onApply && !applied && !holdNote) || settling;
  const applyProps = {
    title: 'Apply',
    state: applyState,
    onSettled: onApplySettled,
    onPress: onApply,
    accessibilityLabel: `Apply: ${label}`,
    style: stacked ? undefined : styles.equalWidth,
  };
  const combined = useContext(CombinedApplyContext);
  if (combined?.label && onApply && onApply === combined.handler) applyProps.accessibilityLabel = combined.label;
  if (!showApply) return null;
  return (
    <ApplyExit style={[styles.applySlot, !stacked && styles.applySlotRow]}>
      {emphasis ? (
        <MainAction {...applyProps} />
      ) : (
        <Button {...applyProps} variant="secondary" />
      )}
      {onDecline ? (
        <Button
          title="Keep as is"
          variant="secondary"
          onPress={onDecline}
          style={stacked ? undefined : styles.equalWidth}
          accessibilityLabel={`Keep as is, do not apply: ${label}`}
        />
      ) : null}
    </ApplyExit>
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
  // Best coach 2.6: the numbered words for this week (coachLines.js); undefined / null = the saved sentence.
  changeNote, holdNoteText = null, currentTargets = null,
}) {
  const { calories } = adjustments;
  const hideNumbers = useHideNumbers();
  const floored = calories?.applied ? (calories.intervention?.magnitude ? calories.intervention.direction * calories.intervention.magnitude : null)
    : previewChange(caloriePreview, currentTargets?.targetKcal);

  const calLabel =
    calories === null
      ? null
      : calories.change === 0
      ? 'Target stays the same'
      // The floor holds all of it, or part of it: the row says what is really changed.
      : floored === 0 ? 'Target stays the same'
      : hideNumbers ? (calories.change > 0 ? 'Calorie target goes up' : 'Calorie target comes down')
      : signedEnergyChange(floored ?? calories.change, energyUnit);

  // NU-3: the floor hold (pre-tap classification) or a tap-time notice
  // replaces the button; the row explains itself instead of no-opping.
  const calorieHold = caloriePreview?.kind === 'floor_hold'
    ? floorHoldLine(caloriePreview.floorKcal, energyUnit)
    : caloriePreview?.kind === 'lean_mass_hold' ? LEAN_MASS_APPLY_LINE
    : (calorieNotice ?? null);
  // NU-4: the pre-tap absolute + duration; on a partial clamp the figure is
  // the clamped one, named as the safe minimum. After a clamped apply the
  // row keeps saying what actually landed (NU-3 partial-clamp wording).
  const calorieDetail = calories?.applied
    ? (calories.clampedToFloor && calories.newKcal ? floorClampLine(calories.newKcal, energyUnit) : null)
    : ((caloriePreview?.kind === 'ok' || caloriePreview?.kind === 'floor_clamp')
        ? [preTapTargetLine(caloriePreview.newKcal, energyUnit, { clampedToFloor: caloriePreview.kind === 'floor_clamp', fromKcal: hideNumbers ? null : currentTargets?.targetKcal }), macroLine(caloriePreview.macros, hideNumbers ? null : currentTargets)].filter(Boolean).join(' ')
        : null);
  // Only an actual change is applyable. "Hold at current target"
  // (change === 0) has nothing to write, so no button.
  const caloriesApplyable = caloriesOfferApply({ calories, hold: !!calorieHold });

  const rowProps = calories !== null ? {
    label: calories.applied && calories.newKcal && !hideNumbers
      ? `${calLabel} → ${formatEnergy(calories.newKcal, energyUnit)} ${energyUnitLabel(energyUnit)}/day`
      : calLabel,
    note: coverFigures(hideNumbers, changeNote === undefined ? calories.note : changeNote),
    detail: coverFigures(hideNumbers, calorieDetail),
    holdNote: coverFigures(hideNumbers, calorieHold),
    holdArrived: !!calorieNotice,
    applied: !!calories.applied,
    onApply: caloriesApplyable && !declined ? onApplyCalories : undefined,
    applyState: applyStateFor('calories'),
    onApplySettled: () => onApplySettled('calories'),
    emphasis: hero && heroRow === 'calories',
    onDecline: caloriesApplyable && !declined ? onDeclineCalories : undefined,
    declined,
  } : null;

  return (
    <DecisionPanel
      title="Nutrition"
      footer={footer}
      actions={rowProps ? (
        <>
          <AdjustmentActions {...rowProps} />
          {/* F3-4 (N-023, 2026-12-20): the way back, said where the choice is made. True today: Nutrition targets
              recalculates the calorie target from the goal whenever the person opens "Adjust". An accepted change also has an
              Undo toast (offerUndo). */}
          {rowProps.onApply && !rowProps.applied && !rowProps.holdNote ? (
            <Type role="detail" tone="muted" style={styles.reverseNote} testID="apply-reversal-note">
              You can adjust your calories at any time in Nutrition targets.
            </Type>
          ) : null}
        </>
      ) : null}
    >
      {eyebrow}
      {rowProps ? (
        <AdjustmentRow {...rowProps} />
      ) : (
        <AdjustmentRow
          label="Calorie target stays the same"
          note={coverFigures(hideNumbers, holdNoteText) ?? 'Nothing in your week calls for a change to your calories.'}
        />
      )}
      {footer ? <PanelRule /> : null}
    </DecisionPanel>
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
  // F-071: "Keep as is" beside each Apply this card draws, so every change
  // the coach calls waiting can be turned down.
  onDecline, onDeclineDeload,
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
  // The coach's words on a change already applied (25 Dec 2026), or null.
  coachLine = null,
  // Planned sets next week, before and after this change, or null.
  setsPreview = null,
  // The recovery week choice (components/RecoveryChoice), or null.
  recoveryChoice = null,
  // Next week's own flag as the plan stands now, whichever week's decision is shown: no step up is written into it.
  addingBlocked = nextWeekIsDeload,
  eyebrow = null, footer = null,
}) {
  const signal = output.volumeSignal ?? 0;
  // Founder ruling, 26 Dec 2026: beside the recovery week the card says one thing, once. The engine has already held any
  // step up (weeklyCoach recoveryWeek); a week too thin to judge is still followed by the recovery week it has.
  const recovery = recoveryWeekStory(output)
    ?? (signal === 0 && !deloadSuggested ? (currentWeekIsDeload ? 'now' : nextWeekIsDeload ? 'next' : null) : null);
  const applied = isApplied(output, 'training') && !recovery;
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
    recovery ? RECOVERY_WEEK_ROW[recovery]
    : (upwardBlocked || upwardInRecovery) ? RECOVERY_WEEK_ROW[upwardInRecovery ? 'now' : 'next']
    : signal > 0 ? addedSetsLine(mag)
    : signal < 0 ? `Pull back ${mag} ${setWord} per muscle group`
    : 'Sets stay the same';
  // D219 lane A3 (design 4.10): on a plan the new planner built the card names
  // where each added set goes, shows Apply for a hold as well as a step (and not
  // for +1, which is the plan's own climb), and says what happens if it is left.
  const v2 = !applied && !deloadSuggested && !recovery ? checkin : null;
  const { note, saidInNote } = plannedWeekWords(
    output.adjustments?.training?.note, v2, signal, { recoveryWeek: upwardBlocked || upwardInRecovery },
  );
  const appliedHeading = applied ? (output.appliedAdjustments?.training?.checkinHeading ?? null) : null;
  const shownLabel = v2 ? v2.heading : (appliedHeading ?? label);
  const declined = isDeclined(output, 'training');
  const applyable = trainingOffersApply({ checkin: v2, canApply, signal, applied, upwardBlocked: signal > 0 && addingBlocked, declined });

  // When the coach calls a deload, the recovery week IS the training
  // decision, so it replaces the incremental volume row. Applying brings
  // it forward to next week.
  const deloadApplied = isApplied(output, 'deload');
  const deloadDeclined = isDeclined(output, 'deload');
  const deloadNeedsNote = deloadSuggested && !canApply && !deloadApplied;

  const rowProps = deloadSuggested ? {
    label: deloadApplied ? 'Recovery week set for next week' : 'Take a recovery week',
    note: deloadApplied && output.appliedAdjustments?.deload?.sharePct
      // Review #4/#5 honesty: the target is the share of the
      // muscle's achieved peak CAPPED at its current row, so
      // "recent working volume" is the claim the maths supports,
      // not "heaviest completed week".
      ? `About ${output.appliedAdjustments.deload.sharePct}% of the sets each muscle has been doing recently.`
      : deloadNote,
    tooltip: GLOSSARY.deload,
    applied: deloadApplied,
    onApply: canApply && !deloadApplied && !deloadDeclined ? onApplyDeload : undefined,
    onDecline: canApply && !deloadApplied && !deloadDeclined ? onDeclineDeload : undefined,
    declined: deloadDeclined,
    applyState: applyStateFor('deload'),
    onApplySettled: () => onApplySettled('deload'),
    emphasis: hero,
  } : {
    label: applied && output.appliedAdjustments?.training?.musclesChanged
      ? `${shownLabel} · ${output.appliedAdjustments.training.musclesChanged} updated`
      : shownLabel,
    note,
    applied,
    onApply: applyable ? onApply : undefined,
    onDecline: applyable ? onDecline : undefined,
    declined,
    applyState: applyStateFor('training'),
    onApplySettled: () => onApplySettled('training'),
    emphasis: hero,
  };

  // Whether this week's change of sets is still to be accepted, whichever button (this row's or the combined one) does it.
  const setsOffered = deloadSuggested ? canApply && !deloadApplied && !deloadDeclined : applyable;
  const setsLine = setsOffered && setsPreview && setsPreview.before !== setsPreview.after
    ? `Planned sets next week: ${setsPreview.before} now, ${setsPreview.after} after this change (${setsPreview.after > setsPreview.before ? '+' : '-'}${Math.abs(setsPreview.after - setsPreview.before)}).`
    : null;

  return (
    <DecisionPanel title="Training next week" tooltip={GLOSSARY.volume} footer={footer} actions={<AdjustmentActions {...rowProps} />}>
      {eyebrow}
      {setsLine ? <Type role="label" testID="planned-sets-preview">{setsLine}</Type> : null}
      {deloadSuggested ? (
        <>
          <AdjustmentRow {...rowProps} />
          {deloadNeedsNote || footer ? <PanelRule /> : null}
          {deloadNeedsNote ? (
            <Type role="detail" tone="muted">
              {blockFinished
                ? 'This block has finished, so there is no upcoming week to change. Choose your next block on the Train tab.'
                : 'Start your next training week to bring the recovery week forward.'}
            </Type>
          ) : null}
        </>
      ) : (
        <>
          <AdjustmentRow {...rowProps} />
          {recovery ? null : <PanelRule />}
          {v2 ? (
            <View style={styles.checkinLines}>
              {[...v2.lines, ...v2.unplacedLines, v2.notRaisedLine, v2.ifLeft].filter(Boolean).filter((line) => line !== saidInNote).map((line) => (
                <Type key={line} role="sub" tone="muted">{line}</Type>
              ))}
            </View>
          ) : null}
          {recovery ? null : <Type role="detail" tone="muted">
            {blockFinished
              ? 'This block has finished, so there is no week for a change of sets to go into yet. Choose your next block on the Train tab first.'
              // FB-06 (D96): the third honest branch, checked before the
              // next-week one so the copy names the week the user is
              // actually in. Inside the scheduled recovery week there is
              // no next week in this block at all, so the note used to
              // fall through to "These are next week's planned sets"
              // beside a row that adds sets.
              // Copy gate only: weeklyCoach's numbers are unchanged and
              // the Apply button was already absent (canApply is false).
              // C18 recovery-visibility amendment: the state SENTENCE comes
              // from the one shared authority (reviewRecoveryLine), so this
              // review cannot describe the athlete's state differently from
              // Home, the next-workout label or Train. Only the clause about
              // what this CARD does stays local to the card.
              : currentWeekIsDeload
                ? `Nothing is added this week. ${recoveryReviewLine ?? 'Changes to your sets start again with your next block.'}`
                : upwardBlocked
                  ? 'Your coach will not add sets to it. Recovery weeks stay light on purpose.'
                  : recoveryReviewLine
                    ? `${recoveryReviewLine} These are next week's planned sets. Each workout can still adjust them on the day.`
                    : rampLine
                      ? `${rampLine} These are next week's planned sets. Each workout can still adjust them on the day.`
                      : "These are next week's planned sets. Each workout can still adjust them on the day."}
          </Type>}
          {recoveryChoice}
          {/* CO-2: this card said what changed ("N updated") but never linked
              to the plan it changed, unlike its nutrition-side sibling two
              lines away (the food-level receipt's "See your meal plan" link,
              same component/style/a11y). Same pattern here, once applied. */}
          {applied && output.appliedAdjustments?.training?.musclesChanged && navigation ? (
            // Founder device report 2026-08-06 ("random look and feel, text
            // only links"): every quiet action on this screen converges on
            // the shared Button outline variant. The solid button is reserved
            // for the hero Apply (one main action per screen).
            <Button
              title="See your updated plan"
              variant="secondary"
              size="sm"
              icon="train"
              fullWidth={false}
              style={styles.quietActionSpace}
              onPress={() => navigation.navigate('PlansTab', { screen: 'Plans', initial: false })}
              accessibilityLabel="See your updated plan"
            />
          ) : null}
        </>
      )}
      <CoachWords words={coachLine} lines={3} testID="coach-change-words" />
    </DecisionPanel>
  );
}

// What happens at the end: the next check-in asks (lib/dietBreak.js); nothing changes until it is answered.
const DIET_BREAK_END_NOTE = 'Your training plan does not change. After the break, a check-in asks whether to go back to your plan, once nothing is holding that back. Your coach lowers nothing until you answer.';
const DIET_BREAK_OVER_NOTE = 'This break is already finished, so nothing has changed.';

// NU-4: the button drops the old "week" claim (the write has no expiry) and
// the card states the post-tap absolute + honest duration before the tap.
// NU-3: a tap-time null renders its reason (notice) instead of silence.
function DietBreakCard({ weeksInDeficit, continuityEvidenced = true, applied, declined = false, onApply, onDecline, applyState, onApplySettled, energyUnit, previewKcal, notice, allowApplyWithNotice = false, hero, eyebrow = null, footer = null, figuresWithheld = true, currentTargets = null, previewMacros = null, weeks = DIET_BREAK_DEFAULT_WEEKS, onWeeks }) {
  const combinedApplyCtx = useContext(CombinedApplyContext);
  const hideNumbers = useHideNumbers();
  const stacked = useStackAtLargeText();
  const settling = applyState === 'success';
  const applyProps = {
    title: 'Set maintenance calories',
    state: applyState,
    onSettled: onApplySettled,
    onPress: onApply,
    accessibilityLabel: 'Set maintenance calories for a diet break',
    ...(combinedApplyCtx?.label && onApply && onApply === combinedApplyCtx.handler ? { accessibilityLabel: combinedApplyCtx.label } : {}),
  };
  // Owner order 19 Dec 2026: drawn at the foot of the decision, outside the panel (see AdjustmentActions).
  const dietBreakActions = ((onApply && dietBreakOffersApply({ applied, declined, notice, allowApplyWithNotice })) || settling) ? (
    <ApplyExit style={[styles.applySlot, !stacked && styles.applySlotRow]}>
      {hero
        ? <MainAction {...applyProps} style={stacked ? undefined : styles.equalWidth} />
        : <Button {...applyProps} variant="secondary" style={stacked ? undefined : styles.equalWidth} />}
      {onDecline && !settling ? (
        <Button
          title="Keep as is"
          variant="secondary"
          onPress={onDecline}
          style={stacked ? undefined : styles.equalWidth}
          accessibilityLabel="Keep as is, do not set maintenance calories"
        />
      ) : null}
    </ApplyExit>
  ) : null;
  return (
    <DecisionPanel title="Diet break worth considering" tooltip={GLOSSARY.maintenanceCalories} footer={footer} actions={dietBreakActions}>
      {eyebrow}
      {/* C6 P-2 (D97-20): after a coaching gap the line claims only how long the cut has been set (dietBreakLine). */}
      <Type role="body">{dietBreakLine({ weeksInDeficit, continuityEvidenced, previewKcal: applied || figuresWithheld || hideNumbers ? null : previewKcal, energyUnit })}</Type>
      <Type role="detail" tone="muted">
        Based on the MATADOR trial (2017). This is a suggestion, not a requirement.
      </Type>
      {!applied && previewKcal != null && !hideNumbers ? (
        <Type role="label">{preTapTargetLine(previewKcal, energyUnit, { fromKcal: figuresWithheld ? null : currentTargets?.targetKcal, noDuration: true })}</Type>
      ) : null}
      {!applied && previewKcal != null && !hideNumbers && !figuresWithheld && macroLine(previewMacros, currentTargets) ? (
        <Type role="detail" tone="muted">{macroLine(previewMacros, currentTargets)}</Type>
      ) : null}
      {!applied && !declined && onWeeks ? (
        <ChipRow
          accessibilityLabel="Length of the break"
          options={DIET_BREAK_WEEK_CHOICES.map((w) => ({ value: w, label: w === 1 ? '1 week' : `${w} weeks` }))}
          value={weeks}
          onChange={onWeeks}
        />
      ) : null}
      {!applied && !declined ? (
        <Type role="detail" tone="muted" testID="diet-break-end-note">{DIET_BREAK_END_NOTE}</Type>
      ) : null}
      {!applied && notice ? (
        <HoldEnter live>
          <Type role="label">{coverFigures(hideNumbers, notice)}</Type>
        </HoldEnter>
      ) : null}
      {declined && !applied ? (
        <Type role="detail" tone="muted">
          You chose to keep this as it is.
        </Type>
      ) : null}
      {applied && !settling ? (
        <Type role="action" accessibilityRole="text" style={styles.applied}>Applied</Type>
      ) : null}
      {footer ? <PanelRule /> : null}
    </DecisionPanel>
  );
}

// ONE DAILY TRUTH (Campaign 17A, founder law). `MacroCycleCard` (the
// training-day / rest-day carb split) and `RefeedCard` (a single day raised
// to maintenance) used to be rendered here as confirm-then-apply cards. Both
// are gone, along with the coach output that fed them: a Volyume athlete
// trains whenever life allows, so a target that depends on knowing which
// calendar day they train is a guess. There is ONE base daily target.

// LOC-1018 (DC1): the approved Decision frame has no panel repeating "Calorie target stays the same",
// because the Nutrition panel already says exactly that when no calorie change is on offer. The ONE hold
// that is only that sentence is the on-target one ("Your weight trend is on target"), so it alone is left
// out here. Every other hold says something the Nutrition panel's fixed line does not, so it is always
// drawn: the safety holds (ED pattern, FFM floor, unreadable diary, wellbeing restriction), the cycle,
// settling, waiting and tested-target holds, and the training-volume holds. Nothing is rewritten.
export const ON_TARGET_HOLD_REASON = 'Calorie target stays the same. Your weight trend is on target.';
export function visibleHeldDecisions(decisions) {
  const list = Array.isArray(decisions) ? decisions : [];
  return list.filter((d) => !(d?.type === 'calories' && d?.reason === ON_TARGET_HOLD_REASON));
}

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

export function HeldDecisionsCard({ decisions, energyUnit }) {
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
  // Past decisions screen, and the "See how Precision Coaching decides"
  // button duplicated the decision card's own link, so both now live once:
  // Past decisions under "Plan ahead", the method link on the decision.
  // LOC-866 (F-135): the safety blocks are plain ink text on this one grey panel (no
  // warning-coloured bordered box, no capitals); every sentence and link is unchanged.
  const hideNumbers = useHideNumbers();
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
    <Card padding="none">
      {hasSafetyBlocks ? (
        <View style={styles.heldSafety}>
          {edLockout ? <EdPatternLockoutBlock decision={edLockout} /> : null}
          {edCleared ? <EdPatternClearedBlock /> : null}
          {rapidLossCorrected ? <RapidLossCorrectedBlock decision={rapidLossCorrected} energyUnit={energyUnit} /> : null}
        </View>
      ) : null}
      {standardDecisions.map((d, i) => {
        // Best coach 2.3: the weekday figures in the person's own energy unit (the saved sentence is in kcal).
        const { title, sub } = splitLead(coverFigures(hideNumbers, d.pattern
          ? intakePatternReason(d.pattern, { held: d.type === 'weekday_pattern', energyUnit }) : d.reason));
        return (
          <TextRow
            key={i}
            first={i === 0 && !hasSafetyBlocks}
            icon="pause"
            title={title}
            sub={sub}
          />
        );
      })}
    </Card>
  );
}

function EdPatternLockoutBlock({ decision }) {
  // No haptics here: explicit ED-pattern-lockout exclusion (campaign item 1
  // authority doc). The two buttons below are secondary and tertiary Buttons,
  // which are silent, and say `tick={false}` so that stays true if the default
  // ever changes.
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
    <View style={styles.safetyBlock}>
      <Type role="label">{ED_PATTERN_LOCKOUT_COPY.header}</Type>
      <Type role="section" accessibilityRole="header">{ED_PATTERN_LOCKOUT_COPY.title}</Type>
      <Type role="body">{ED_PATTERN_LOCKOUT_COPY.body}</Type>
      {decision?.goalLockAdvanced ? (
        <Type role="body">{ED_PATTERN_LOCKOUT_COPY.bodyGoalLockExtension}</Type>
      ) : null}
      {showReadMore ? (
        <Type role="sub" tone="muted">{ED_PATTERN_LOCKOUT_COPY.readMoreBody}</Type>
      ) : null}
      <View style={styles.safetyActions}>
        <Button
          title={`${ED_PATTERN_LOCKOUT_COPY.ctaSupport} · ${supportLink.name}`}
          variant="secondary"
          tick={false}
          onPress={openSupport}
          accessibilityLabel={`${ED_PATTERN_LOCKOUT_COPY.ctaSupport} · ${supportLink.name}`}
        />
        <Button
          title={showReadMore ? 'Hide' : ED_PATTERN_LOCKOUT_COPY.ctaReadMore}
          variant="tertiary"
          size="sm"
          tick={false}
          fullWidth={false}
          style={styles.keepAsIs}
          onPress={() => setShowReadMore(v => !v)}
          accessibilityLabel={showReadMore ? 'Hide' : ED_PATTERN_LOCKOUT_COPY.ctaReadMore}
          accessibilityState={{ expanded: showReadMore }}
        />
      </View>
      <Type role="detail" tone="muted">{ED_PATTERN_LOCKOUT_COPY.bottomNote}</Type>
    </View>
  );
}

function EdPatternClearedBlock() {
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
    <View style={styles.safetyBlock}>
      <Type role="label">{ED_PATTERN_CLEARED_COPY.header}</Type>
      <Type role="section" accessibilityRole="header">{ED_PATTERN_CLEARED_COPY.title}</Type>
      <Type role="body">{ED_PATTERN_CLEARED_COPY.body}</Type>
    </View>
  );
}

// Move #3: rapid-loss compression structured block. Calm ink text on the same
// panel (never an alert colour) because the engine has already acted: this is
// reporting the action, not asking the user to do anything. The kcal delta on the
// row makes the magnitude explicit so the user sees the size of the change, not
// just that "something happened".
function RapidLossCorrectedBlock({ decision, energyUnit }) {
  const delta = decision?.kcalDelta;
  const hideNumbers = useHideNumbers();
  return (
    <View style={styles.safetyBlock}>
      <Type role="label">{RAPID_LOSS_CORRECTED_COPY.header}</Type>
      <Type role="section" accessibilityRole="header">{RAPID_LOSS_CORRECTED_COPY.title}</Type>
      <Type role="body">{RAPID_LOSS_CORRECTED_COPY.body}</Type>
      {/* NU-6: the figure (not the locked copy) honours the kJ preference. */}
      {typeof delta === 'number' && delta > 0 ? (
        <Type role="body">{hideNumbers ? 'Daily target raised.' : `Daily target raised by ${signedEnergyChange(delta, energyUnit)}.`}</Type>
      ) : null}
    </View>
  );
}

// ─── Screens ──────────────────────────────────────────────────────────────────

function LoadingView() {
  return (
    <View style={styles.stack}>
      <SkeletonCard height={72} />
      <SkeletonCard height={140} />
      <SkeletonCard height={180} />
      <SkeletonCard height={120} />
    </View>
  );
}

function InsufficientDataView({ dataNote, receipt, onClose, startingLine = null }) {
  return (
    <View style={styles.stack}>
      <Card style={styles.insufficientCard}>
        <View style={styles.insufficientIconRow}>
          <Icon name="clock" role="feature" color={redesignTokens.color.muted} />
        </View>
        <Type role="section" accessibilityRole="header" style={styles.centred}>{receipt?.title ?? 'Not enough to go on yet.'}</Type>
        {receipt?.changeLine ? <Type role="label" style={styles.centred} testID="what-would-change">{receipt.changeLine}</Type> : null}
        {/* A3 (audit 04 §4): the hold is a decision, so it renders as a full
            receipt, what the coach read, the rule it applied, and the named
            unlock date, not a bare "come back later" panel. The neutral
            (ED-flag) receipt has no rows by construction. */}
        {receipt?.ledger?.rows?.length ? (
          <View style={styles.receiptRows}>
            <Type role="detail" tone="muted">{receipt.ledger.title}</Type>
            {receipt.ledger.rows.map((row) => (
              <View key={row.key} style={styles.receiptRow}>
                <Icon
                  name={row.done ? 'check' : 'circle'}
                  role="inline"
                  color={redesignTokens.color.muted}
                />
                <Type role="sub" tone="muted" style={styles.receiptRowText}>{row.label}</Type>
              </View>
            ))}
          </View>
        ) : null}
        <Type role="body" tone="muted" style={styles.centred}>
          {receipt?.rule ?? dataNote ??
            'Your coach looks at your training and weight from day one. It waits until it has about two weeks of weigh-ins and a check-in before changing your calories or your sets. That way a change follows a real pattern, not one unusual week. Keep logging your workouts, your morning weight and your weekly check-in. The first change comes once the pattern is clear.'}
        </Type>
        {startingLine ? (
          <Type role="body" style={styles.centred}>{startingLine}</Type>
        ) : null}
        {receipt?.unlockLine ? (
          <Type role="label" style={styles.centred}>{receipt.dateLine ?? receipt.unlockLine}</Type>
        ) : null}
      </Card>
      <MainAction title="Got it" onPress={onClose} />
    </View>
  );
}

// Shown when the coach load itself failed (network down, a cloud read threw).
// Distinct from InsufficientDataView so a transient error never masquerades as
// "you haven't logged enough", it offers a retry instead of a dead end.
// No "Close" under the failure: Back in the header already leaves (one door per job).
function LoadErrorView({ onRetry }) {
  // D1 sweep (DD5): routed through the shared EmptyState primitive, the
  // same 'transient load failure, your data is safe' shape CoachReviewScreen.js
  // and BlockReflectionScreen.js already use, instead of a hand-built
  // Card/icon/title/body/Button/quiet-link layout.
  return (
    <EmptyState
      icon="alert"
      title="Could not load your coaching decision"
      text="Everything you have logged is safe on this phone."
      actionLabel="Try again"
      onAction={onRetry}
    />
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

// The meal builder lives in the Diary's stack; `returnToTab` brings Back to the tab it was opened from.
function openMealPlan(navigation) {
  const from = currentTabName(navigation);
  navigation.navigate('DiaryTab', { screen: 'MealPlan', initial: false, ...(from ? { params: { returnToTab: from } } : null) });
}

export default function CoachOutputScreen({ navigation, route }) {
  // Opened across tabs with `returnToTab`: Back goes to the tab it was opened from.
  useReturnToTab(navigation, route);
  const toast = useToast();
  // Founder brief 2026-10-19 (coaching-first onboarding with an optional quick
  // start): until coaching is set up this screen shows the setup card only,
  // and the weekly coach run below never starts.
  const coachingSetUp = useCoachingSetUp();
  // Lane F6 (N-027): while coaching is paused no weekly run starts here (no new decision, no Apply). `pauseReady`
  // is false while the pause's own safety read is pending, and the run waits for it, so it never starts on an
  // unchecked pause. The pause stands down for an open flag or a fast weight fall (coachingPause.js).
  const coachingPause = useCoachingPause();
  const resumeCoaching = useResumeCoaching();
  const pauseKey = `${coachingPause.flagged}:${coachingPause.ready}:${coachingPause.paused}`;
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
  const deficitHeld = useDeficitHold(navigation);
  const pregnancyNow = useAppStore(pregnancyIn);
  // Founder ruling 24 Dec 2026: a concerning Wellbeing check score withholds the scan card as an open flag does.
  const { scoffHeld } = useRaisedSafety(user?.id);

  // Ultimate-Audit item 11 (D16, founder ruling 2026-07-10): apply-control
  // mode, read the same local-only way coachTone is read for register
  // resolution (userProfile?.coachTone ?? 'automatic', line ~1088 below).
  // Orthogonal to coachTone: this governs WHO confirms an adjustment, never
  // what the engine decides. Manual removes every Apply control below;
  // Coached and Collaborative both keep the SAME handlers wired. LOC-876 s5:
  // neither applies without a tap; with no safety hold open both get the one
  // combined Apply, and under a hold each row keeps its own confirm-first
  // Apply (output.autoApplyHoldActive).
  const coachAutonomy = userProfile?.coachAutonomy ?? 'collaborative';
  const applyDisabled = coachAutonomy === 'manual';

  const [output, setOutput] = useState(null);
  const [weekShareOpen, setWeekShareOpen] = useState(false);
  const closeWeekShare = useCallback(() => setWeekShareOpen(false), []);
  const [checkin, setCheckin] = useState(null);
  // LOC-1118: the lifter's own session count for the week (every finished session). The engine keeps `completed`.
  const [sessionsFinished, setSessionsFinished] = useState(null);
  const [loading, setLoading] = useState(true);
  // Distinguishes a load failure (network/cloud threw) from a genuine
  // not-enough-data result, so a transient error shows a retry instead of the
  // misleading "building your baseline" screen. reloadKey re-runs the effect.
  const [loadError, setLoadError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [questionHistory, setQuestionHistory] = useState([]);
  const [coachHistory, setCoachHistory] = useState([]);
  // Best coach 2.11 / 2.6: the check-in day and the two facts the review's one celebration line reads.
  const [checkinDayIndex, setCheckinDayIndex] = useState(null);
  const [startingFacts, setStartingFacts] = useState(null);
  // Best coach 2.4 and 2.9: what the last month and the last six check-ins show about the training plan.
  const [planReads, setPlanReads] = useState({ frequency: null, recovery: null });
  const [celebrationFacts, setCelebrationFacts] = useState({ bestLift: null, cutStartKg: null });
  // Campaign 18: accepted interventions awaiting or carrying an outcome.
  const [priorInterventions, setPriorInterventions] = useState([]);
  const [applyingKey, setApplyingKey] = useState(null);
  // s5 / F-071, F-072, F-121 (owner answer 11 Dec 2026): one Apply for the
  // week's combined decision, and nothing applies until it is tapped, in any
  // mode. The tap sets this; the walk effect below then applies the pending
  // changes one at a time through the same handlers a row's own Apply uses.
  const [applyAllRequested, setApplyAllRequested] = useState(false);
  // The cards' current Apply offers, read by the combined-Apply walk effect.
  const applyOffersRef = useRef({});
  // F-071: the offer record (offeredChangeKeys) of the latest render, saved
  // by the effect below whenever it changes.
  const offeredRecordRef = useRef(null);
  const savedOfferedRecordRef = useRef(null);
  // RB-10 (D96, Review B): applyingKey is state, so the guard in each Apply
  // handler is one render behind a same-frame double tap. Today both
  // invocations converge (every handler re-reads its base and writes
  // absolute values), but that is convergence by accident of shape; this
  // ref makes the entry guard synchronous, the same pattern the wizard and
  // the activation paths use.
  const applyingRef = useRef(false);
  // The newest decision on screen, for an Undo tapped after later renders.
  const outputRef = useRef(null);
  // The last drawn withheld verdict, read by a handler when it offers Undo (true until a full render has said).
  const withheldRef = useRef(true);
  const [setsPreview, setSetsPreview] = useState(null);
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
  const [recoveryChoice, setRecoveryChoice] = useState(null);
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
  // row that adds sets. There is no next week.
  // It is what the card SAYS: 'now', 'next' or null for the week the person's workouts are in (trainingWeekFacts). The
  // flag above stays the dates' next week, the one a change of sets is written to.
  const [recoveryStands, setRecoveryStands] = useState(null);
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
  const hideNumbers = useHideNumbers();
  const [calmMode, setCalmMode] = useState(false);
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
  const [dietBreakWeeks, setDietBreakWeeks] = useState(DIET_BREAK_DEFAULT_WEEKS);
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
  outputRef.current = output;

  // What the lean-mass line is worked out from for a review saved before it carried the figure.
  const leanMassBody = {
    sex: profileSex, weightKg: userProfile?.weightKg ?? null,
    bodyFatPercent: userProfile?.bodyFatPct ?? null, bodyFatSource: userProfile?.bodyFatSource ?? null,
  };

  async function handleApplyCalories() {
    if (applyingRef.current || applyingKey || !user?.id || !output) return;
    if (isApplied(output, 'calories')) return;
    setPlanEditNote(null); // clear any stale receipt before re-applying
    applyingRef.current = true;
    setApplyingKey('calories');
    try {
      const current = await readCoachTargets(user.id);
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
      // The lean-mass line is checked again here, as the calorie floor is (Option A, 27 Dec 2026).
      const limits = { leanMassLineKcal: leanMassLineOf(output, leanMassBody) };
      const check = classifyCalorieApply(current, change, sex, userProfile?.weightKg ?? null, limits);
      const computed = computeCalorieTargets(current, change, sex, userProfile?.weightKg ?? null, limits);
      if (!computed) {
        setApplyNotice(n => ({
          ...n,
          calories: check.kind === 'floor_hold'
            ? floorHoldLine(check.floorKcal, energyUnit)
            : check.kind === 'lean_mass_hold' ? LEAN_MASS_APPLY_LINE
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
        before:reviewTargets(current), after:reviewTargets(computed.targets),
        decisionNote:output.adjustments?.calories?.note,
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
      outputRef.current = updated;
      setApplySettling(s => ({ ...s, calories: true }));
      trackEngineEvent(user.id, 'coach_recommendation_accepted', { kind: 'calories' }).catch(() => {});
      let mealPlanBefore = null;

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
        mealPlanBefore = await getActiveMealPlan(user.id).catch(() => null);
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
      offerUndo({
        previousTargets: current, previousAdjustment: output.adjustments?.calories ?? null,
        newKcal: computed.newKcal, mealPlanBefore,
      });
    } catch (e) {
      logError('CoachOutputScreen.handleApplyCalories', e, { userId: user?.id });
      // Nothing was written (the apply is one commit), so say so plainly.
      setApplyNotice(n => ({ ...n, calories: 'That did not apply, so nothing has changed. Please try again.' }));
    } finally {
      setApplyingKey(null);
      applyingRef.current = false;
    }
  }

  // Undo of an accepted calorie CUT, offered on this screen. Never of a raise (a diet break and every protective
  // raise are raises), so putting the old target back can only give calories, never take them below what the engine
  // or a hold set; and never while figures are withheld or a safety line speaks. It puts back the targets and the
  // decision row exactly as they were, through the same one-commit save the Apply used, and the meal plan if the
  // Apply had pulled through it. An empty applied map (not a missing one) is what lets the save clear the receipt.
  function offerUndo({ previousTargets, previousAdjustment, newKcal, mealPlanBefore = null }) {
    const key = 'calories';
    if (!(Number(previousTargets?.targetKcal) > Number(newKcal))) return;
    if (withheldRef.current || safetySpeaks(output)) return;
    const restore = async () => {
      if (!user?.id) return;
      // The combined Apply may still be writing the next change: wait for it rather than drop the tap.
      for (let i = 0; i < 50 && applyingRef.current; i += 1) await new Promise((r) => setTimeout(r, 100));
      if (applyingRef.current) {
        toast.show('Another change is still being applied, so nothing was undone.', { variant: 'warning' });
        return;
      }
      applyingRef.current = true;
      try {
        const live = await readCoachTargets(user.id);
        const latest = outputRef.current;
        if (Number(live?.targetKcal) !== Number(newKcal) || !latest || !isApplied(latest, key)) {
          toast.show('Your targets have changed since, so nothing was undone.', { variant: 'warning' });
          return;
        }
        const appliedAdjustments = { ...(latest.appliedAdjustments || {}) };
        delete appliedAdjustments[key];
        const restored = { ...latest, appliedAdjustments, reviewUndo: {
          ...latest.reviewUndo, [key]: {at: Date.now(), prior:latest.appliedAdjustments[key], restored:reviewTargets(previousTargets)}
        } };
        if (previousAdjustment) restored.adjustments = { ...restored.adjustments, [key]: previousAdjustment };
        await applyCoachCalorieAdjustmentAtomically({
          userId: user.id,
          targets: previousTargets,
          coachOutput: { weekStart, ...restored },
        });
        await AsyncStorage.setItem('@volyume_nutrition_targets', JSON.stringify(previousTargets)).catch(() => {});
        if (mealPlanBefore) {
          await updateMealPlan(user.id, mealPlanBefore.id, mealPlanBefore.plan)
            .catch((e) => logError('CoachOutputScreen.undoPlanEdit', e, { userId: user?.id }));
          setPlanEditNote(null);
        }
        outputRef.current = restored;
        setCurrentTargets(previousTargets);
        setOutput(restored);
        setApplyNotice((n) => ({ ...n, [key]: null }));
        toast.show('Undone. Your targets are as they were.');
      } catch (e) {
        logError('CoachOutputScreen.undoApply', e, { userId: user?.id, key });
        toast.show('That could not be undone. Your targets are unchanged.', { variant: 'warning' });
      } finally {
        applyingRef.current = false;
      }
    };
    toast.show('Calorie target updated.', {
      variant: 'undo',
      action: { label: 'Undo', onPress: () => { restore(); } },
    });
  }

  // CAMPAIGN 18 JOB B. Declining is a deliberate act, not the absence of a
  // tap. Without an explicit control Volyume could not tell "they said no"
  // from "they never opened the screen", and only the first of those is a
  // decision worth remembering.
  //
  // F-071: every change the screen offers an Apply for has a "Keep as is",
  // so "ready to apply" can always end in applied or turned down. Beside the
  // combined Apply it turns down every change that Apply would make. Only a
  // calorie decline carries a decline record (the evidence later weeks read)
  // and its telemetry; turning down training, a recovery week or a diet break
  // is only remembered on this decision, so the engine reads nothing new.
  async function handleDeclineCalories() {
    if (applyingRef.current || applyingKey || !user?.id || !output) return;
    if (isApplied(output, 'calories') || isDeclined(output, 'calories')) return;
    if (!output?.adjustments?.calories?.change) return;
    try {
      const updated = withDeclines(['calories']);
      await saveCoachOutput(user.id, { weekStart, ...updated });
      setOutput(updated);
      trackEngineEvent(user.id, 'coach_recommendation_declined', { kind: 'calories' }).catch(() => {});
    } catch (e) {
      logError('CoachOutputScreen.handleDeclineCalories', e, { userId: user?.id });
    }
  }
  // "Keep as is" beside the combined Apply: every change it would apply.
  async function handleDecline(keys) {
    if (applyingRef.current || applyingKey || !user?.id || !output) return;
    const open = (keys || []).filter((k) => !isApplied(output, k) && !isDeclined(output, k));
    if (!open.length) return;
    try {
      const updated = withDeclines(open);
      await saveCoachOutput(user.id, { weekStart, ...updated });
      setOutput(updated);
      if (open.includes('calories')) {
        trackEngineEvent(user.id, 'coach_recommendation_declined', { kind: 'calories' }).catch(() => {});
      }
    } catch (e) {
      logError('CoachOutputScreen.handleDecline', e, { userId: user?.id, keys: open });
    }
  }
  // The decision with each key turned down. Only a calorie decline carries a
  // decline record (the evidence later weeks read); turning down training, a
  // recovery week or a diet break is only remembered on this decision, so the
  // engine reads nothing new.
  function withDeclines(keys) {
    const change = output?.adjustments?.calories?.change;
    let updated = keys.includes('calories') && change
      ? markDeclined(output, 'calories', {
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
      })
      : output;
    for (const key of keys) {
      if (key !== 'calories') updated = markDeclined(updated, key);
    }
    return updated;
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
        toast.show('Volyume could not check Injuries and limitations just now, so this increase waits. Try again in a moment.', { variant: 'warning' });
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
      let reviewRows = reviewing && v2 ? await getPlannedMuscleVolume(nextTrainingWeekId).catch(()=>null) : null;
      let changes;
      if (v2) {
        await writeCheckinPlan(v2);
        changes = v2.nextWeekChanges;
      } else {
        const rows = await getPlannedMuscleVolume(nextTrainingWeekId);
        reviewRows = reviewing ? rows : null;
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
        planWeek:nextTrainingWeekId, allocation:allocations(reviewRows, changes, holdMuscles),
        decisionNote:output.adjustments?.training?.note,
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
      // While the block is building on, the lighter week IS its recovery week: the added weeks after it go first.
      if (recoveryChoice?.standing && !await takeRecoveryWeek(user.id)) throw new Error('the recovery week was not taken');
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

  // The answer to "Go back to your plan?" (lib/dietBreak.js). The break is read again at the tap, so an answer
  // given already (an earlier week, another phone) or a target changed since is never acted on twice. "Yes" takes
  // the break's calories off through the same floors and one-commit save as every calorie change; "no" and
  // "end the break" only record the answer.
  async function handleDietBreakReturn(answer) {
    if (applyingRef.current || applyingKey || !user?.id || !output?.dietBreakReturn) return;
    if (isApplied(output, 'dietBreakReturn') || isDeclined(output, 'dietBreakReturn')) return;
    applyingRef.current = true;
    setApplyingKey('dietBreakReturn');
    const say = (words) => setApplyNotice(n => ({ ...n, dietBreakReturn: words }));
    try {
      const current = await readCoachTargets(user.id);
      const record = dietBreakRecord(await getCoachOutputHistory(user.id, 52), {
        currentCalTarget: current?.targetKcal ?? null, goalStartDate: userProfile?.goalStartDate ?? null,
      });
      const { breakAt } = output.dietBreakReturn;
      if (weekStart !== localWeekStartMs() || !record || record.breakAt !== breakAt || record.resolvedAtMs != null
        || (answer === 'back' && !record.canReturn)) {
        say(DIET_BREAK_OVER_NOTE);
        return;
      }
      if (answer !== 'back') {
        const updated = markDeclined(output, 'dietBreakReturn', { breakAt, ...(answer === 'end' ? { ended: true } : {}) });
        await saveCoachOutput(user.id, { weekStart, ...updated });
        setOutput(updated);
        outputRef.current = updated;
        return;
      }
      const computed = computeDietBreakReturnTargets(
        current, output.dietBreakReturn.raiseKcal, profileSex, userProfile?.weightKg ?? null,
      );
      if (!computed) {
        setApplyNotice(n => ({ ...n, dietBreakReturn: 'Nothing to change. Your target stays as it is.' }));
        return;
      }
      // The figures shown are part of consent: if they moved, show the new ones and ask for a second tap.
      if (Number(dietBreakReturnPreview?.newKcal) !== Number(computed.newKcal)
        || Number(currentTargets?.targetKcal) !== Number(current.targetKcal)) {
        setCurrentTargets(current);
        say('Your targets changed. Review the updated amount, then tap again.');
        return;
      }
      const updated = markApplied(output, 'dietBreakReturn', { newKcal: computed.newKcal, breakAt });
      await applyCoachCalorieAdjustmentAtomically({
        userId: user.id, targets: computed.targets, coachOutput: { weekStart, ...updated },
      });
      setCurrentTargets(computed.targets);
      await AsyncStorage.setItem('@volyume_nutrition_targets', JSON.stringify(computed.targets)).catch(() => {});
      setOutput(updated);
      outputRef.current = updated;
      say(null);
    } catch (e) {
      logError('CoachOutputScreen.handleDietBreakReturn', e, { userId: user?.id });
      say('That did not apply, so nothing has changed. Please try again.');
    } finally {
      setApplyingKey(null);
      applyingRef.current = false;
    }
  }

  async function handleApplyDietBreak() {
    if (applyingRef.current || applyingKey || !user?.id || !output) return;
    if (isApplied(output, 'dietBreak')) return;
    applyingRef.current = true;
    setApplyingKey('dietBreak');
    try {
      const current = await readCoachTargets(user.id);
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
        dietBreakInputs?.weightKg ?? userProfile?.weightKg ?? null,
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
        ...dietBreakReceipt(dietBreakWeeks, Number(current.targetKcal), computed.newKcal),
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
      outputRef.current = updated;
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
      // A new phone's restore first: the weekly review is saved, so it is never made from part of the data.
      await awaitWholeRestore(user.id, { weekStart });
      // "Keep building": the next build week is laid before anything reads the block.
      await rollKeepBuilding(user.id);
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
      // LOC-866: the week's own clock. The engine and every window it reads
      // (the 7-day weigh-in window, the trailing-7-day food average, the
      // phase clock, the scan evidence cut-off) are anchored on one moment.
      // For the live week that is now. For a PAST week it is the last
      // millisecond of THAT week: anchored on today, a week opened from
      // Friday onward had lost its weigh-ins from the window, drew the
      // "Not enough to go on yet" hold, and saved that hold over the week's
      // real decision. The same week must read the same on every day.
      const viewingCurrentWeek = weekStart === localWeekStartMs();
      const analysisNowMs = viewingCurrentWeek ? Date.now() : localWeekEndMs(weekStart) - 1;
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
            setCheckinDayIndex(prefs.checkinDay);
          }
        }
      } catch (_) { /* forward line falls back to "the next check-in" */ }
      const sessionStats = await getWeeklySessionStats(user.id, weekStart);
      setSessionsFinished(sessionStats.finished ?? sessionStats.completed ?? null);
      const records = [];
      const prs = await getWeeklyPRCount(user.id, weekStart, reviewing ? records : null);
      const nutrition = await readCoachTargets(user.id);

      // Food intake (trailing 7 days) + body composition feed the calorie
      // safety floor and the adaptive-TDEE sizing. Without these the RED-S
      // FFM floor can never fire and the adherence correction stays neutral.
      // Campaign 1 P0-7 D1: a FAILED intake read must be distinguishable
      // from a genuinely empty diary - the old catch returned the exact
      // "no food logged" shape, so a food-DB error silently disabled the
      // RED-S FFM floor gate and a calorie cut could proceed on a user
      // already at or below their floor. The engine holds any cut when
      // readFailed is set.
      const intake = await getRecentIntakeSummary(user.id, viewingCurrentWeek ? null : localDayKey(analysisNowMs), reviewing).catch(() => ({ avgKcal: null, daysLogged: 0, readFailed: true }));
      // LOC-866: a PAST week is judged twice (see runEngine below). The week's own pass reads the food average as of
      // the end of that week; the live safety pass reads exactly what this screen read before: the trailing seven
      // days as of today. For the live week the two are one read.
      const liveIntake = viewingCurrentWeek
        ? intake
        : await getRecentIntakeSummary(user.id).catch(() => ({ avgKcal: null, daysLogged: 0, readFailed: true }));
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
      // The coach's reading only: the detector's history below maps the stored answer with every logged day.
      const coachAnswer = (intakeSummary) => coachFoodAnswer(checkin.calsAdherence, intakeSummary, nutrition?.targetKcal);
      const mapCalsFor = (intakeSummary) => (checkin
        ? { ...checkin, calsAdherence: mapCals(coachAnswer(intakeSummary).answer, coachAnswer(intakeSummary).avgKcal) }
        : checkin);
      const engineCheckin = mapCalsFor(intake);
      // NU-1: the narration layer (buildOffItems/buildFocus and the registered
      // coach response) speaks the same engine vocabulary
      // (hit/under/over/untracked), so the MAPPED check-in is what goes into
      // state. Storing the raw 'yes'/'no' row left every calorie branch of the
      // narration dead: "Off target" never appeared in "what was off".
      setCheckin(engineCheckin);

      // Compute weeksInPhase from stored start timestamp
      const phaseStartedAt = userProfile?.phaseStartedAt ?? null;
      // (whole local days, so a clock change never shifts the week: engine review 3.18)
      const weeksInPhaseFor = (clockMs) => (phaseStartedAt
        ? Math.max(1, Math.floor(civilDayDifference(clockMs, phaseStartedAt) / 7) + 1)
        : 1);
      const weeksInPhase = weeksInPhaseFor(analysisNowMs);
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
      // LOC-1205 (F-066): a check-in made under six days after the one before it is not another week of evidence;
      // the run steps over it (offTargetChain.js, one rule for every week counter).
      const consecutivePoorRecoveryWeeks = consecutivePoorRecoveryWeeksFor(recentCheckins);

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
      // LOC-1205 (F-066): adjacency by calendar week is not enough now that a check-in can be early; the chain
      // also needs this check-in to be made at least six days after the previous one (offTargetChain.js).
      // A week judged before the weight read was last switched on or off is not chained onto (bodyAnswers.js).
      const readFrom = trendReadFrom(userProfile);
      const chainOutput = reviewSince(lastOutput, readFrom);
      const consecutiveOffTargetWeeks = consecutiveOffTargetWeeksFor({ lastOutput: chainOutput, weekStart, nowMs: analysisNowMs, checkins: recentCheckins });

      // D15 (founder ruling 2026-07-09, plan-G section 3): consecutiveExceededWeeks,
      // same derivation style as consecutivePoorRecoveryWeeks directly above
      // (iterate the same recentCheckins rows, most-recent-first, count the
      // unbroken run, break at the first non-match). "Exceeded" is the
      // check-in's own stored trainingPerformance verdict (checkinDerive.js's
      // over-performance case), not a newly invented metric.
      const consecutiveExceededWeeks = consecutiveExceededWeeksFor(recentCheckins);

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
        // A saved 'no' whose finished days are under target reads 'under', whatever a day in progress adds.
        let weekRows = [];
        if (ci.weekStart && ci.calsAdherence === 'no') {
          try {
            weekRows = await require('../lib/food/db').getRollupsForRange(
              user.id, localDayKey(ci.weekStart), localDayKey(ci.weekStart + 6 * 86400000),
            );
          } catch (_) { /* the average above still stands */ }
        }
        return {
          energy: ci.energyScore ?? null,
          adherence: require('../lib/checkinDerive').detectorCalsReading({
            stored: ci.calsAdherence, mapped: mapCals(ci.calsAdherence, weekAvg), rollups: weekRows, targetKcal: nutrition?.targetKcal,
          }),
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
        suppressed: isPhotoSuppressed(calmNow, edPatternOpen) || countdownScoffPositive || scoffHeld || !!pregnancyIn(useAppStore.getState()),
      }).catch(() => null);


      // Stage 4 (2026-08-09): week-in-block fatigue context. A finished
      // block awaiting the user's decision is NOT a live week, so it
      // passes null and the engine runs context-free.
      const mesoWkForCoach = await getCurrentMesocycleWeek(user.id).catch(() => null);
      const liveBlockWeek = mesoWkForCoach && !mesoWkForCoach.awaitingDecision ? mesoWkForCoach : null;
      // Stage 8 (§3.6): the ramp position for the training card's note.
      // Only for the CURRENT week (review #11: the block position is
      // always live, so attaching it to a past week's output mismatched
      // the two), and carrying the sets the plan's workouts serve in this
      // week and in next so the climb claim derives from the plan, not the
      // week index (review #7). Never the per-muscle targets: they are not
      // the sets in the workouts. Totals are best-effort: without them the
      // line simply makes no climb claim.
      // The week named is the one the person's workouts are in, as everywhere else on this screen (blockWeek.weekByWorkouts).
      const positionNow = liveBlockWeek ? await readPosition(user.id) : null;
      let rampWeek = null;
      if (viewingCurrentWeek && liveBlockWeek) {
        const { currentWeek: weekIndex } = weekByWorkouts({ currentWeek: liveBlockWeek.weekIndex }, positionNow, liveBlockWeek.mesocycleId);
        rampWeek = { weekIndex, plannedWeeks: liveBlockWeek.plannedWeeks };
        try {
          // eslint-disable-next-line global-require
          const { getPlanWeekSetTotals } = require('../lib/sessionAdjustments');
          Object.assign(rampWeek, await getPlanWeekSetTotals({
            userId: user.id, mesocycleId: liveBlockWeek.mesocycleId, weekIndex,
          }));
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
      if (reviewing) {
        const earlier = viewingCurrentWeek ? coachOutputHistory : await getCoachOutputHistory(user.id,52).catch(()=>[]);
        setQuestionHistory(earlier.filter(row=>row.weekStart<weekStart).slice(0,4));
      }
      // Best coach 2.1: the last two weekly rates, so calories are judged on three weeks. An early repeat check-in
      // is stepped over by the same rule every other week counter uses.
      const trailingRates = priorWeekRates(coachOutputHistory.filter((o) => reviewSince(o, readFrom)), {
        weekStart,
        goalPhase: userProfile?.goalPhase ?? 'maint',
        isRepeat: earlyRepeatReviews(recentCheckins),
      });
      // Best coach 2.3: the weekday pattern in the food diary, on the week's own clock.
      const weekdayPattern = await readIntakePattern(user.id, { targetKcal: nutrition?.targetKcal, endMs: analysisNowMs });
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
      // LOC-866: built per engine run (see runEngine below), on that run's own clock.
      const photoCorroborationBasisFor = (clockMs) => buildPhotoCorroborationBasis(scanCoachSummary, { nowMs: clockMs });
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
      if (viewingCurrentWeek) {
        const [frequency, recovery] = await Promise.all([
          readTrainedFrequency(user.id, { weekStart, restricted: !!physicalConstraint }),
          readRecoveryLink(user.id),
        ]);
        setPlanReads({ frequency, recovery });
      } else {
        setPlanReads({ frequency: null, recovery: null });
      }
      // D226: the private training status becomes ONE number for the engine
      // (gainCeilingPct, null for natural). The status itself never enters the
      // run's inputs, output, the saved weekly run or the coach report.
      const gainCeilingPct = gainCeilingFor(await getTrainingStatus());
      // C10D: the extra cycle opt-in, read fresh (once; both passes use it).
      const cycleTrackingEnabled = await getCycleTracking().catch(() => false);
      // LOC-866 (CEO ruling, option A): ONE function builds the engine's inputs and runs it, called once for the
      // week's own pass and, for a past week, once more on the live clock. The inputs that depend on the clock
      // (the engine's own nowMs, the food average, the phase clock, the scan basis, the check-in's mapped calorie
      // answer) come in as arguments; everything else is the same read for both.
      // A year of reviews, so a break and its answer are both found (lib/dietBreak.js).
      // A read that fails is not "no break": the engine holds cuts (fail closed).
      const dietBreak = await getCoachOutputHistory(user.id, 52).then((rows) => dietBreakRecord(rows, {
        currentCalTarget: nutrition?.targetKcal ?? null, goalStartDate: userProfile?.goalStartDate ?? null,
      })).catch((e) => {
        logError('CoachOutputScreen.dietBreakRead', e, { userId: user?.id });
        return DIET_BREAK_UNREAD;
      });
      // This week's stored record, if there is one (LOC-866 below says how a past week's is shown).
      let storedThisWeek = null;
      try {
        const stored = await getLatestCoachOutput(user.id, { beforeWeekStart: weekStart + 1 });
        if (stored && Number(stored.weekStart) === Number(weekStart)) storedThisWeek = stored;
      } catch (e) {
        logError('CoachOutputScreen.storedWeekRead', e, { userId: user?.id });
      }
      // The block week this decision belongs to, at its own clock, by the reading Train uses. The engine, the week line
      // and every reader of the saved decision take the recovery week from here. An early recovery week the person took
      // from this very decision is that decision's own change, not the block's plan, so it is not read back as one.
      const activeBlock = await getActiveBlock(user.id).catch(() => null);
      const blockWeeks = activeBlock?.id ? await getMesocycleWeeks(activeBlock.id).catch(() => []) : [];
      // The week is the one their workouts are in. A past week's own reading keeps the week it was made with: the position is
      // only ever known for now.
      const positionThen = viewingCurrentWeek ? positionNow : { activeWeekIndex: storedThisWeek?.blockWeek?.week ?? null };
      const blockWeekAt = (atMs, position) => ownDecisionBlockWeek(activeBlock, blockWeeks, atMs, position, isApplied(storedThisWeek, 'deload'));
      const decisionWeek = blockWeekAt(analysisNowMs, positionThen);
      const datesRecoveryAt = (atMs) => blockWeekAt(atMs, null)?.recovery ?? null;
      const runEngine = ({ clockMs, intake, engineCheckin, weeksInPhase, photoCorroborationBasis }) => decideForWeek((recoveryWeek) => runWeeklyCoach({
        checkin: engineCheckin,
        physicalConstraint,
        priorInterventions,
        recoveryWeek,
        // Elite coaching round one (N1): the gaining goal rate follows the lifter's experience, as the surplus already does.
        experienceLevel: userProfile?.experienceLevel ?? userProfile?.experience ?? null,
        // Elite coaching round two (E3 P3): the chosen nutrition goal, so "Lose weight (fast)" is judged against its own rate.
        nutritionGoal: nutrition?.goal ?? null,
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
        // What the coach judges the week by; the pair above stays for the lean-mass floor.
        fullDayIntakeAvgKcal: coachingIntake(intake).avgKcal,
        fullDaysLogged: coachingIntake(intake).daysLogged,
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
        // Engine review 2026-12-24 (4.5): the engine holds reductions under 18 or under a BMI of 18.5.
        ageYears: ageFromDateOfBirth(bodyProfile?.dateOfBirth ?? userProfile?.dateOfBirth, clockMs) ?? userProfile?.age ?? null,
        heightCm: bodyProfile?.heightCm ?? userProfile?.heightCm ?? null,
        pregnancy: pregnancyIn(useAppStore.getState()),
        // C10D: the extra cycle opt-in, read fresh. Without it the engine
        // defaults to OFF and performs no cycle-specific interpretation,
        // including on a menstrual flag parsed from the free-text note.
        cycleTrackingEnabled,
        // Step targets are not part of the shipped coaching product.
        dailyStepsSeries: null,
        stepsTodayKey: null,
        goalPhase: userProfile?.goalPhase ?? 'maint',
        trainingGoal: userProfile?.trainingGoal ?? null,
        weeksInPhase,
        evidencedWeeksInPhase,
        goalStartDate: userProfile?.goalStartDate ?? null,
        dietBreak,
        consecutiveOffTargetWeeks,
        priorWeekRates: trailingRates,
        intakePattern: weekdayPattern,
        recentHoldTypes: recentHoldTypes(coachOutputHistory, weekStart),
        // Engine review 2026-12-24 (3.6): the run restarts when the direction flips.
        lastOffTargetDirection: chainOutput?.trend?.offTargetDirection ?? null,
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
        // LOC-866: this run's own clock (see analysisNowMs for the week's, Date.now() for the live pass).
        nowMs: clockMs,
      }), engineRecoveryWeek(clockMs === analysisNowMs ? decisionWeek : blockWeekAt(clockMs, positionNow)), datesRecoveryAt(clockMs));
      // Pass 1: the week's own decision. The live week's only pass; for a past week the only result ever saved.
      const pass1 = runEngine({
        clockMs: analysisNowMs,
        intake,
        engineCheckin,
        weeksInPhase,
        photoCorroborationBasis: photoCorroborationBasisFor(analysisNowMs),
      });
      // Pass 2 (a past week only): exactly what this screen ran before the clock fix: the live clock, the live food
      // average, the live phase clock, the live open-flag read. It is never saved. It alone drives the ED-flag raise
      // and clear and their side effects, so those behave as they always did, and when it carries a live safety hold
      // it is the result shown, in full (see liveSafetyHolds).
      const livePass = viewingCurrentWeek ? null : runEngine({
        clockMs: Date.now(),
        intake: liveIntake,
        engineCheckin: mapCalsFor(liveIntake),
        weeksInPhase: weeksInPhaseFor(Date.now()),
        photoCorroborationBasis: photoCorroborationBasisFor(Date.now()),
      });
      if (decisionWeek) for (const r of [pass1, livePass]) if (r) r.blockWeek = decisionWeek;
      const safetyResult = livePass ?? pass1;
      const liveHolds = livePass ? liveSafetyHolds(livePass, { calm: calmNow }) : [];
      const showLive = liveHolds.length > 0;
      const result = showLive ? livePass : pass1;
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
          for (const r of new Set([result, pass1])) {
            // With the block's own recovery week next there is nothing to bring forward: the signs are kept for the
            // choice beside it (recoveryChoice.js).
            const forward = !!triggers?.suggested && !engineRecoveryWeek(r.blockWeek);
            r.deloadSuggested = forward;
            r.deloadNote = forward ? authoredReductionNote(triggers) : null;
            if (r.recoveryWeek && datesRecoveryAt(r === pass1 ? analysisNowMs : Date.now()) === 'next') r.recoveryWeekDue = !!triggers?.suggested;
            r.authoredReductionTriggers = triggers ? triggers.triggers.map((x) => x.key) : [];
          }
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
        // LOC-866: as before the clock fix, the observation of the LIVE run (the safety pass on a past week).
        safetyResult.effectiveMaintenance?.adaptiveObservation,
        {
          // So does a pregnancy or postnatal answer: that weight is no reading of what the body burns.
          confounded: !!engineCheckin?.cycleOverride || !!stripAutoNotes(engineCheckin?.notes) || !!pregnancyIn(useAppStore.getState()),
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
      for (const r of new Set([result, pass1])) {
        r.effectiveMaintenance = {
          ...r.effectiveMaintenance,
          authority: effectiveMaintenanceReceipt(receiptAuthority),
          learningStatus: learnedMaintenance.updated ? 'persisted' : learnedMaintenance.reason,
        };
      }
      setLiveMaintenanceAuthority(receiptAuthority);
      // LOC-866: the ED state is the live run's (the safety pass on a past week), as it always was.
      const resultEdPatternOpen = edPatternOpen
        || !!safetyResult.edPatternFired
        || !!(safetyResult.heldDecisions ?? []).some(d => d.type === 'ed_pattern_lockout');
      const scanNote = resolveProgressScanCoachNote({
        scan: scanCoachSummary,
        output: result,
        suppressed: isPhotoSuppressed(calmNow, resultEdPatternOpen),
        trendOnly: hideExactScanRanges,
      });
      // v2 assessment receipt (integration-plan.md §6): classified from the
      // engine's OWN outputs already in scope here (result.trend/goalPhase/
      // heldDecisions/loadSignal), never from a re-run or a scan-derived
      // value. Anchored to nowMs = this run's own moment (analysisNowMs: now
      // for the live week, the end of the week for a past one): the screen
      // re-runs runWeeklyCoach fresh on every load (result above), so the
      // decision and this receipt always move together from the same inputs.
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
        nowMs: showLive ? Date.now() : analysisNowMs,
      }) : null;
      setProgressScanCoachContext(scanNote ? { ...scanNote, packet: scanEvidencePacket } : null);

      // Persist ED-pattern state machine transition + telemetry.
      // Raise on first fire, clear on confirmed clearance.
      // LOC-866: driven by safetyResult: the live run (the live clock, today's weight trend). On a past week that
      // is the second pass, never the week's own, so a flag is never cleared on an old week's trend.
      try {
        if (safetyResult.edPatternFired && !edPatternOpen) {
          await raiseEdPatternFlag(user.id, {
            reason: 'multi-signal harm check',
            signals: safetyResult.edPatternSignals,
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
            signals: safetyResult.edPatternSignals,
            goalLockAdvanced,
          });
        } else if (safetyResult.edPatternClearedThisWeek && edPatternOpen) {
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
        if (safetyResult.rapidLossCorrectionApplied) {
          const heldRow = (safetyResult.heldDecisions ?? []).find(
            d => d.type === 'rapid_loss_corrected',
          );
          await trackEngineEvent(user.id, 'rapid_loss_compression_triggered', {
            weekly_loss_pct: heldRow?.weeklyLossPct ?? null,
            energy_score: heldRow?.energyScore ?? null,
            kcal_delta: heldRow?.kcalDelta ?? safetyResult.adjustments?.calories?.change ?? null,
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
          held_decisions_count: (safetyResult.heldDecisions ?? []).length,
          flags_fired: safetyResult.edPatternFired ? ['ed_pattern'] : [],
          ffm_floor_held: !!safetyResult.ffmFloorHeld,
          rapid_loss_compression: !!safetyResult.rapidLossCorrectionApplied,
          adjustment_magnitude_kcal: safetyResult.adjustments?.calories?.change ?? 0,
        }).catch(() => {});
        if (safetyResult.ffmFloorHeld) {
          trackEngineEvent(user.id, 'ffm_floor_hold_fired', {
            ffm_floor_kcal: safetyResult.ffmFloorContext?.floorKcal ?? null,
            current_intake_avg_kcal: safetyResult.ffmFloorContext?.recentIntakeAvgKcal ?? null,
          }).catch(() => {});
        }
        // COMP-026 (B): emit when the step-trend modifier was actually evaluated
        // (steps supplied, not on the rapid-loss path). Flags + buckets only:
        // no step counts, no weight, no PII.
        if (safetyResult.stepModifier && safetyResult.stepModifier.reason !== 'not_evaluated') {
          trackEngineEvent(user.id, 'step_tdee_modifier_evaluated', {
            active: !!safetyResult.stepModifier.active,
            direction: safetyResult.stepModifier.direction ?? 0,
            gain: safetyResult.stepModifier.gain ?? 0.5,
            reason: safetyResult.stepModifier.reason ?? null,
            applied: !!safetyResult.stepTrendApplied,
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
      const lastCalAdjustmentWeekStartFor = (r) => (r.adjustments?.calories?.change
        ? weekStart
        : prevCalAdjustmentWeekStart);
      // Coach-wiring audit finding 1 (2026-07-13): the off-target counter fed
      // to the engine was derived from lastOutput.consecutiveOffTargetWeeks
      // but NEVER persisted, so it could only ever be 0 or 1 and the standard
      // calorie-adjustment gate (needs 2-3 consecutive weeks) could never
      // fire. Persist the value that was passed in this week, and keep it in
      // the React state object too: the apply handlers re-save the whole
      // record from state, so a missing field there would wipe it on the
      // first tap of Apply.
      // The engine's own off-target count (restarted on a change of direction) when it reached one.
      const withCarriedCounters = (r) => ({
        ...r, consecutiveOffTargetWeeks: r.consecutiveOffTargetWeeks ?? consecutiveOffTargetWeeks, lastCalAdjustmentWeekStart: lastCalAdjustmentWeekStartFor(r),
      });
      // LOC-866: what is SAVED is only ever the week's own pass (pass1). On the live week that is the result shown;
      // on a past week the live safety pass (livePass) may be the one shown, and it is never saved.
      const persistedResult = withCarriedCounters(pass1);
      if (reviewing && weekWasCheckedIn && viewingCurrentWeek && !showLive) {
        persistedResult.weekStart = weekStart;
        persistedResult.reviewManualVolume = (manualVolumeMuscles?.size ?? manualVolumeMuscles?.length ?? 0)>0;
        persistedResult.reviewEvidence = snapshot({userId:user.id, weekStart, at:analysisNowMs,
          checkin, stats:sessionStats, intake, nutrition, answer:coachAnswer(intake), records,
          result:persistedResult, previous:storedThisWeek});
      }
      if (storedThisWeek?.reviewUndo) persistedResult.reviewUndo = storedThisWeek.reviewUndo;
      // PM-01(a) / PM-03: persist only a week the user actually checked in
      // for. This save used to run on EVERY load, so merely opening the
      // screen (the Monday push, the volyume://coach deep link) manufactured
      // a stored "decision" for a week with no evidence in it. The apply
      // handlers still re-save from state, and they can only run on a real
      // review.
      //
      // LOC-866: and a PAST week that already has its decision stored is
      // never rewritten by opening it. The stored record is what the user was
      // told that week, with what they applied or declined; a later re-run
      // (new weigh-ins, a different day, a re-weighted window) must not
      // replace it. It is shown as stored, unless the live run carries a safety
      // hold (see liveSafetyHolds), in which case the live run is shown instead,
      // as it was before the clock fix, and still nothing is saved from it. Only
      // the live week is re-saved on open (its inputs are still arriving), and a
      // past week with no stored decision (checked in, never opened) is computed
      // once for that week and saved.
      // C2 (c): saveCoachOutput keeps this week's stored Applied and Declined
      // records across the recompute (preserveAppliedAdjustments), but the
      // in-memory output did not, so a reopen offered Apply again on a change
      // already taken and a second tap stacked another step. Show what is
      // stored: carry the same two maps into the state object, under the same
      // rule the save uses (a map the fresh run carries wins).
      const withStoredActions = (shown) => {
        if (storedThisWeek) {
          for (const key of ['appliedAdjustments', 'declinedAdjustments']) {
            if (!shown[key] && storedThisWeek[key]) shown[key] = storedThisWeek[key];
          }
        }
        return shown;
      };
      if (!viewingCurrentWeek && storedThisWeek && !showLive) {
        setOutput(storedThisWeek);
      } else {
        if (weekWasCheckedIn && (viewingCurrentWeek || !storedThisWeek)) {
          await saveCoachOutput(user.id, { weekStart, ...persistedResult });
        }
        // The object shown is the one the apply handlers re-save from.
        setOutput(withStoredActions(showLive ? withCarriedCounters(livePass) : persistedResult));
      }
      // eslint-disable-next-line global-require
      setRecoveryChoice(viewingCurrentWeek ? await require('../lib/blockAdvisor').loadRecoveryChoice(user.id, userProfile) : null);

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
            completedSessions: sessionStats.finished ?? sessionStats.completed ?? 0,
            firstWeightAt: Number.isFinite(earliest) ? earliest : null,
            checkinDay: checkinDayNum,
            edFlagOpen: edPatternOpen || result.weightReadOff === true, // no weigh-in counted or asked for
            // Best coach P10: a person who has had reviews is waiting on data, not on a first review.
            hasEarlierReview: !!lastOutput,
            nextCheckinDate: nextCheckinDateLabel({ weekStart, checkinDay: checkinDayNum, nowMs: Date.now() }),
          }));
          setStartingFacts({
            weighIns: weighIns7d,
            sessions: sessionStats.finished ?? sessionStats.completed ?? 0,
            averageKg: weights.length ? weights.slice(-7).reduce((a, w) => a + Number(w.weightKg), 0) / Math.min(7, weights.length) : null,
          });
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
        // getNextMesocycleWeek returns the raw row (snake_case is_deload); read in trainingWeekFacts, which the
        // Coach tab reads too.
        const weekFacts = trainingWeekFacts(cur, next, cur ? await readBlockWeek(user.id) : null);
        setRecoveryStands(weekFacts.recovery);
        setNextTrainingWeekId(weekFacts.nextTrainingWeekId);
        setBlockAwaitingDecision(!!cur?.awaitingDecision);
        setNextWeekIsDeload(weekFacts.nextWeekIsDeload);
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
        // C18: the GATED state, same as Home and Train.
        // eslint-disable-next-line global-require
        const { resolveProgrammePosition } = require('../lib/programmePosition');
        const pos = await resolveProgrammePosition(user.id).catch(() => null);
        setCurrentRecoveryState(pos?.recoveryState ?? cur?.recoveryState ?? null);
      } catch (_e) {
        setNextTrainingWeekId(null);
        setBlockAwaitingDecision(false);
        setNextWeekIsDeload(false);
        setRecoveryStands(null);
        setCurrentRecoveryState(null);
        setRampNote(null);
      }

      // Load the last 5 outputs; skip the first (current week) for the history shelf
      const history = await getCoachOutputHistory(user.id, 5);
      setCoachHistory(history.slice(1, 5));
      setCelebrationFacts({
        bestLift: prs > 0 ? await getBestLiftThisWeek(user.id, weekStart).catch(() => null) : null,
        cutStartKg: cutStartWeight(weights, userProfile?.goalStartDate ?? null),
      });

      setLoading(false);
    }
    // Founder brief 2026-10-19: a quick-start person has no baseline or
    // targets, so runWeeklyCoach (and the coach_outputs write it feeds) must
    // not run at all. The setup card is rendered instead, below.
    if (!coachingSetUp) {
      setLoading(false);
      return;
    }
    // Lane F6: a pause that has not been checked yet holds the run (the screen keeps its loading state); a pause in
    // effect never runs it. Both leave every saved decision exactly as it was.
    if (coachingPause.flagged && !coachingPause.ready) return;
    if (coachingPause.paused) {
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
  }, [user?.id, reloadKey, pauseKey, redirectWeekStart, coachingSetUp]);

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
        // An increase never reaches a muscle held by a capability limit or a
        // soreness answer; a failed read shows the card without that line and
        // the Apply tap re-checks (and waits if it still cannot read). The read
        // is only made for an increase on a plan the new planner built.
        const resolved = await resolveCheckinPlan(checkinPreviewInput(output, { userId: user.id, profile: userProfile }));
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

  // LOC-876 s5 (F-071, F-072, F-121; owner answer 11 Dec 2026): the week's
  // changes are ONE decision with ONE Apply, and nothing is applied without a
  // tap in any mode. This effect replaced the D16 Coached auto-apply: the same
  // walk over the same handlers, now started by the combined Apply below.
  // Every clamp and floor inside the handlers and coachApply.js runs exactly
  // as before. Any open safety hold (output.autoApplyHoldActive) still forces
  // confirm-first change by change: no combined Apply is offered and a
  // request already made stops. One apply at a time: each handler's own
  // applyingKey guard stops two running together, and this effect re-fires
  // as `output` settles after every apply, walking until nothing pending
  // remains.
  useEffect(() => {
    // F-121: the walk starts only from the person's tap on the combined
    // Apply; Coached mode no longer applies anything without a tap.
    if (!applyAllRequested) return;
    if (!output || !user?.id) return;
    if (applyingKey) return;
    if (output.autoApplyHoldActive) { setApplyAllRequested(false); return; } // D16: hold forces confirm-first
    // C6 Phases 16 + 26 (D97): only the CURRENT cycle's decision is walked;
    // pendingApplyKeys returns nothing for an older output, so it is never
    // resurrected into today's block, and its rows keep their own Apply.

    // C1 (final audit 2026-10-17): each change is attempted ONCE per tap per
    // reviewed week. A handler that ends without marking the row applied (the
    // calorie floor holds, a diet break with the target already at or above
    // maintenance, a plan that changed under the training push, a failed
    // write) must not re-fire into the same no-op for ever, so the key is
    // marked BEFORE the call and the walk moves on. The row keeps its own
    // Apply, so a later tap still works. The order and guards are the pure
    // pendingApplyKeys (lib/coachOutput/applyAll.js), the old Coached walk's
    // own rules, shared with the button so the two cannot drift.
    const attemptWeek = output?.weekStart ?? weekStart;
    const next = pendingApplyKeys(output, {
      autonomy: coachAutonomy, nextTrainingWeekId, nextWeekIsDeload,
      liveWeekStartMs: localWeekStartMs(), fallbackWeekStart: weekStart,
      offers: applyOffersRef.current,
    }).find((key) => !autoApplyAttemptedRef.current.has(`${key}:${attemptWeek}`));
    if (!next) { setApplyAllRequested(false); return; }
    autoApplyAttemptedRef.current.add(`${next}:${attemptWeek}`);
    if (next === 'deload') handleApplyDeload();
    else if (next === 'training') handleApplyTraining();
    else if (next === 'calories') handleApplyCalories();
    else if (next === 'dietBreak') handleApplyDietBreak();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [applyAllRequested, coachAutonomy, output, applyingKey, nextTrainingWeekId, nextWeekIsDeload, user?.id]);

  // Old and new sets beside each other before a change to the plan is accepted: next week's planned total now, and
  // the total the same functions the Apply uses would write. A display read only; a failed read shows no line.
  useEffect(() => {
    let cancelled = false;
    setSetsPreview(null);
    const delta = output?.volumeSignal ?? 0;
    const deload = !!output?.deloadSuggested;
    if (!user?.id || !nextTrainingWeekId || (!deload && !delta && !checkinV2?.showApply)) return undefined;
    if (isApplied(output, deload ? 'deload' : 'training')) return undefined;
    (async () => {
      try {
        const rows = await getPlannedMuscleVolume(nextTrainingWeekId);
        let changes;
        let reviewHolds = [];
        if (deload) {
          // eslint-disable-next-line global-require
          const { resolveAuthoredReductionApply } = require('../lib/library/authoredCoachIO');
          const authored = await resolveAuthoredReductionApply(user.id, nextTrainingWeekId);
          if (authored) changes = authored.changes;
          else {
            // eslint-disable-next-line global-require
            const { getAchievedWeeklyPeaks } = require('../lib/blockLedgerRunner');
            const peaks = await getAchievedWeeklyPeaks(user.id).catch(() => null);
            const strainScore = output.recoveryFlag === 'deload_suggested' ? 4 : output.recoveryFlag === 'concerned' ? 2 : 0;
            changes = computeDeloadVolume(rows, peaks ? { peaks, strainScore } : null);
          }
        } else {
          const holds = delta > 0 ? await loadVolumeIncreaseHolds(user.id) : new Set();
          if (holds === null) return;
          reviewHolds = holds;
          const v2 = await resolveCheckinPlan({
            userId: user.id, profile: userProfile, signal: delta, withheld: checkinWithheld(output), holdMuscles: holds,
          });
          // The preview must describe the same offer and week that Apply accepts.
          if ((v2 && (v2.nextWeekId !== nextTrainingWeekId || !v2.card.showApply)) ||
              (!v2 && (!delta || checkinV2?.showApply))) return;
          changes = v2 ? v2.nextWeekChanges : computeVolumeApply(rows, delta, holds);
        }
        const after = new Map((changes ?? []).map((c) => [c.muscle, c.plannedSets]));
        let before = 0;
        let next = 0;
        for (const row of rows ?? []) {
          const sets = Number(row.planned_sets) || 0;
          before += sets;
          next += after.has(row.muscle) ? after.get(row.muscle) : sets;
        }
        if (!cancelled && before > 0) setSetsPreview({ before, after: next, allocation:allocations(rows, changes, reviewHolds) });
      } catch (e) {
        logError('CoachOutputScreen.setsPreview', e, { userId: user?.id });
      }
    })();
    return () => { cancelled = true; };
  }, [user?.id, output, nextTrainingWeekId, checkinV2, userProfile]);

  // F-071: save what this screen offers an Apply for (offeredChangeKeys,
  // computed in the render below), so the Coach home line and the Coach tab
  // badge read the same "waiting" the buttons show. Written only when it
  // changes; best-effort, a failed write leaves the last record (or none,
  // which reads as nothing waiting).
  useEffect(() => {
    const record = offeredRecordRef.current;
    if (!user?.id || !record || record === savedOfferedRecordRef.current) return;
    savedOfferedRecordRef.current = record;
    AsyncStorage.setItem(COACH_OFFERED_APPLY_KEY_FOR(user.id), record).catch(() => {});
  });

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

  // The coach's own words (25 Dec 2026), each asked for once. Closed states are read again inside; every card below is
  // as it was, with or without them.
  const coachTextReady = !loading && !!output?.hasEnoughData && !safety.suppressed && !calmMode;
  const coachReview = useCoachText(!reviewing && COACH_REVIEW_ENABLED && coachTextReady, {
    kind: 'review',
    userId: user?.id,
    units,
    id: output ? `${output.weekStart}|${output.deloadSuggested ? 'd' : ''}${output.volumeSignal ?? 0}` : null,
    load: () => reviewFacts({ userId: user.id, output, profile: userProfile }),
  }, { ready: !loading, waits: true });
  const changeKind = ['deload', 'training'].find((k) => output && isApplied(output, k));
  const coachChange = useCoachText(!reviewing && COACH_CHANGE_ENABLED && coachTextReady && !!changeKind, {
    kind: 'change',
    userId: user?.id,
    units,
    id: changeKind ? `${output.weekStart}|${changeKind}` : null,
    load: () => changeFacts({ userId: user.id, output }),
  }, { ready: !loading, waits: true, keptOnly: true });

  // ── Setup gate (founder brief 2026-10-19) ─────────────────────────────────
  if (!coachingSetUp) {
    return (
      <SafeAreaView style={[styles.safe, live.safe]} edges={['top', 'bottom']}>
        <Page header={<BackHeader title="Coaching decision" onBack={handleClose} />}>
          <CoachingSetupCard surface="coach_output" onPress={() => navigation.navigate('CoachingSetup')} />
        </Page>
      </SafeAreaView>
    );
  }

  // ── Paused (lane F6, N-027) ────────────────────────────────────────────────
  if (coachingPause.paused) {
    return (
      <SafeAreaView style={[styles.safe, live.safe]} edges={['top', 'bottom']}>
        <Page header={<BackHeader title="Coaching decision" onBack={handleClose} />}>
          <CoachingPausedCard pausedAt={coachingPause.pausedAt} onResume={resumeCoaching} testID="coach-output-paused" />
        </Page>
      </SafeAreaView>
    );
  }

  // ── Loading state ──────────────────────────────────────────────────────────
  // Held, too, for the one local read that says whether the coach's words have a place, so none arrives under a drawn page.
  if (loading || coachReview.pending || coachChange.pending) {
    return (
      <SafeAreaView style={[styles.safe, live.safe]} edges={['top', 'bottom']}>
        <Page header={<BackHeader title="Coaching decision" onBack={handleClose} />}>
          <LoadingView />
        </Page>
      </SafeAreaView>
    );
  }

  // ── Load error state (retryable) ───────────────────────────────────────────
  if (loadError) {
    return (
      <SafeAreaView style={[styles.safe, live.safe]} edges={['top', 'bottom']}>
        <Page header={<BackHeader title="Coaching decision" onBack={handleClose} />}>
          <LoadErrorView onRetry={() => setReloadKey(k => k + 1)} />
        </Page>
      </SafeAreaView>
    );
  }

  // Best coach (2026-12-24): the one gate for every line on this screen that carries a weight rate or a calorie
  // figure (coachLines.js). It composes the existing gates and fails closed; withheld means the saved,
  // number-free sentences are drawn exactly as they were saved.
  const figuresWithheld = coachFiguresWithheld({
    safety,
    edPatternOpen: !!(output?.heldDecisions?.some(d => d.type === 'ed_pattern_lockout')),
    calmMode,
    scoffPositive: userProfile == null || (userProfile.scoffScore ?? 0) >= 2,
    ageYears: ageFromDateOfBirth(userProfile?.dateOfBirth, Date.now()) ?? userProfile?.age ?? null,
    heightCm: userProfile?.heightCm ?? null,
    pregnancy: pregnancyNow,
    weightKg: output?.trend?.ewma7 ?? userProfile?.weightKg ?? null,
  });

  // The same gate for the words alone, with "Hide numbers": then too the number-free sentences are drawn.
  const wordsWithheld = figuresWithheld || hideNumbers;
  withheldRef.current = figuresWithheld;

  // ── Insufficient data state ────────────────────────────────────────────────
  // The weight read is off (bodyAnswers.js), now or when this review was made: the page counts and asks for no weigh-ins.
  const weightReadOff = !!pregnancyNow || output?.weightReadOff === true;
  if (!output || !output.hasEnoughData) {
    return (
      <SafeAreaView style={[styles.safe, live.safe]} edges={['top', 'bottom']}>
        <Page header={<BackHeader title="Coaching decision" onBack={handleClose} />}>
          <InsufficientDataView
            dataNote={weightReadOff ? WEIGHT_READ_OFF_NOTE : output?.dataNote}
            receipt={weightReadOff ? null : holdReceipt}
            startingLine={!weightReadOff && holdReceipt && !holdReceipt.title ? startingLineText({
              ...startingFacts,
              averageText: startingFacts?.averageKg ? formatBodyWeight(startingFacts.averageKg, bodyWeightUnits || 'st') : null,
              figuresWithheld: wordsWithheld,
            }) : null}
            onClose={handleClose}
          />
          {reviewing && output && !figuresWithheld && !weightReadOff && !safety.suppressed && !deficitHeld && !calmMode ? (
            <WeeklyReviewQuestions owner={user?.id} output={output} history={questionHistory}
              hidden={hideNumbers} energyUnit={energyUnit} live={currentTargets}/>
          ) : null}
        </Page>
      </SafeAreaView>
    );
  }

  // ── Main card ──────────────────────────────────────────────────────────────
  const {
    trend,
    adjustments,
    cyclePhaseNote,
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
  // Under 18 or a BMI under 18.5: the target is at maintenance, so a deficit goal is not described as standing.
  const shown = reviewShown(output, deficitHeld);
  const { weekLabel, whyThisWeek } = shown;
  const goalHeld = shown !== output;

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
      // This line says what the weight did, which needs no food diary. Where figures are withheld it reads as before.
      weightTrendAlone: !figuresWithheld,
      // LOC-866: a past week's follow-up is judged as of that week, not today.
      // By the day, not the minute: a change applied on a Thursday at noon has had its two weeks at the
      // check-in two Thursdays later, also when that one is made at nine.
      windowMet: observationWindowMet(lastIntervention, {
        nowMs: weekStart === localWeekStartMs() ? new Date().setHours(23, 59, 59, 999) : localWeekEndMs(weekStart) - 1,
      }),
    })
    : null;
  // Best coach 2.2: last week's call, followed up by name and in numbers where they may be shown.
  const numberedOutcome = lastOutcome ? calorieFollowUpLine({
    record: lastIntervention, outcome: lastOutcome.outcome, output, figuresWithheld: wordsWithheld,
    nowMs: weekStart === localWeekStartMs() ? Date.now() : localWeekEndMs(weekStart) - 1,
    bodyWeightUnits: bodyWeightUnits || 'st', energyUnit,
  }) : null;
  const lastOutcomeLine = numberedOutcome
    ?? (lastOutcome ? outcomeCopy(lastIntervention, lastOutcome.outcome) : null)
    ?? holdFollowUpLine({ output, history: coachHistory, weekStart, figuresWithheld: wordsWithheld });

  const weeklyStory = buildCoachStory({
    weightReadOff,
    context: coachCtx,
    limiters: coachLimiters,
    // CAMPAIGN 18. Three memory lines, in priority order: a recommendation
    // that has RETURNED says why it has (job B3); a change that worked and is
    // still working says so (job A3); otherwise the outcome of the last
    // change. Only one leads the account - three would be a lecture.
    // With the goal held there is no rate to follow a calorie change up against.
    outcome: goalHeld && (output.holdReinforcement || lastIntervention?.kind === 'calorie_target') ? null : output.returningAfterDecline
      ? { text: output.returningAfterDecline, state: 'returning' }
      : output.holdReinforcement
        ? { text: numberedOutcome ? `${numberedOutcome} Your coach is leaving it alone.` : output.holdReinforcement.text, state: 'hold_reinforced' }
        : lastOutcomeLine ? { text: lastOutcomeLine, state: lastOutcome?.outcome ?? 'hold_followed_up' } : null,
    changes: {
      calorieKcal: adjustments?.calories?.change ?? 0,
      volumeNote: adjustments?.training?.signal === 'hold' ? 'Your sets stay as they are.' : null,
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
  const canShowProgressScanCoachContext = !!progressScanCoachContext && !isPhotoSuppressed(calmMode, edPatternOpen)
    && !countdownScoffPositive && !scoffHeld && !pregnancyNow;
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
  let trendIcon = 'minus';
  if (trend.delta !== null) {
    trendIcon = trend.delta > 0.01 ? 'arrowUp'
      : trend.delta < -0.01 ? 'arrowDown' : 'minus';
  }

  // NU-5: the chip's caption names the number a "7-day trend" (the check-in's
  // vocabulary), so the old "this week" suffix comes off the value here.
  // Display-only. LOC-872 (F-165): the engine label now reads "+0.5 kg this week"
  // (figure, unit space, true minus), so the strip below leaves "+0.5 kg"; the
  // lbs / stone branch writes the same true minus.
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
    return `${trend.delta >= 0 ? '+' : MINUS}${lbs} lb`;
  })();

  // Five-part coach response (Theme A, OPP-C01/C02/C06), rendered in the
  // user's register (C1, founder decision #2): tone preference wins, else
  // automatic keys off experience. Same facts, same decisions; suppression
  // (open ED flag or calm mode) renders the supportive base untouched.
  const baseCoachResponse = buildRegisteredCoachResponse({
    output: weightReadOff ? { ...output, weightReadOff: true } : output,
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
  const greatWeek = isGreatWeek(shown).great && !edPatternOpen && !calmMode && !safety.suppressed;

  // The great-week row of the weekly share (WeekShareSheet): the Precision Coaching recap card. The card leads with the
  // real achievement, the week's workouts and the PRs, built in
  // ShareCardScreen via greatWeek.js. The card only fires on a safe, on-target
  // week, and under `suppress` (open ED flag or calm mode) every number is
  // stripped to the bare consistency wins. Only what the user chooses to share
  // leaves the device. Lead ruling, 25 Dec 2026: its "Weight progress" switch is not offered from here.
  async function handleShareWeek() {
    setWeekShareOpen(false);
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
      // N-01 (release audit): the card shows the lifter-facing finished count (LOC-1118), the same figure the week
      // rows above print, not the stored engine evidence count that drops an ended-early session.
      weeklyRecapData: weeklyRecapDataFor(shown, sessionsFinished),
      bestLift,
      units: units || 'kg',
      bodyWeightUnits: bodyWeightUnits || 'st',
      suppress: edPatternOpen || calmMode,
      weightSwitch: false,
    });
  }

  // The weekly share's image: `weekData` is the week's own card (workouts, sets, lifts, muscles), built with no body or food
  // input (weekShare.js).
  function handleShareWeekCard(weekData) {
    setWeekShareOpen(false);
    navigation.navigate('ShareCard', { weekData, suppress: edPatternOpen || calmMode || safety.suppressed });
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
    ? classifyCalorieApply(currentTargets, adjustments.calories.change ?? 0, profileSex, userProfile?.weightKg ?? null,
      { leanMassLineKcal: leanMassLineOf(output, leanMassBody) })
    : null;
  const dietBreakReturnPreview = output?.dietBreakReturn && !isApplied(output, 'dietBreakReturn') && currentTargets
    ? computeDietBreakReturnTargets(currentTargets, output.dietBreakReturn.raiseKcal, profileSex, userProfile?.weightKg ?? null)
    : null;
  // s5: whether each card draws an Apply right now, from the same functions
  // the cards use, so the combined Apply only carries changes a card offers
  // and every change a card offers is in it (lib/coachOutput/applyAll.js).
  const applyOffers = {
    training: trainingOffer(output, { checkin: checkinV2, nextTrainingWeekId, nextWeekIsDeload }),
    calories: caloriesOfferApply({
      calories: adjustments?.calories ? { ...adjustments.calories, applied: isApplied(output, 'calories') } : null,
      hold: ['floor_hold', 'lean_mass_hold'].includes(caloriePreview?.kind) || !!applyNotice.calories,
      declined: isDeclined(output, 'calories'),
    }),
    dietBreak: dietBreakOffersApply({
      applied: isApplied(output, 'dietBreak'),
      declined: isDeclined(output, 'dietBreak'),
      notice: applyNotice.dietBreak ?? null,
      allowApplyWithNotice: dietBreakPreviewChanged,
    }),
  };
  const dietBreakPreview = dietBreakSuggested && !isApplied(output, 'dietBreak') && currentTargets
    ? computeDietBreakTargets(
      currentTargets,
      profileSex,
      liveMaintenanceAuthority?.effectiveMaintenanceKcal ?? null,
    )
    : null;
  const dietBreakPreviewKcal = dietBreakPreview?.newKcal ?? null;
  // ── D206 redesign (founder order 2026-09-26) ──────────────────────────────
  // "Redesign it in line with the rest of the app ... Cut the duplicate."
  // The decision leads the screen as ONE elevated card in Today's hero
  // shape: the week as its muted eyebrow, the decision, then its reason,
  // what came of the last change, how solid this week's read was, and one
  // quiet link to how the coach decides. On a hold week it is its own card;
  // on a change week the hero adjustment card carries the same eyebrow and
  // footer, so both kinds of week read the same way.
  const decisionAge = decisionAgeNote(weekStart, localWeekStartMs());
  // LOC-866 (F-135): the week line is a sentence-case eyebrow, the range written as the
  // weekly check-in writes it ("Mon 7 Sep – Sun 13 Sep", no year). LOC-742 Step 8 (item 47):
  // the engine's phase word ("Lean bulk") is shown as the goal's own name ("Build muscle
  // (lean gain)") at display only; weeklyCoach.js and the saved output keep the engine's word.
  const decisionEyebrow = (
    <DecisionEyebrow
      weekLine={[decisionWeekLine(displayWeekLabel(weekLabel, userProfile?.trainingPhase, shown.goalPhase), output.blockWeek), decisionWeekRange(weekStart)].filter(Boolean).join(' · ')}
      /* C6 RB6-9 (D97-25): a decision older than its own week says so.
         The Apply buttons stay live - resuming is the user's tap. */
      ageNote={decisionAge}
    />
  );
  // NU-8: the engine grades every weekly decision's data confidence
  // (assessDataConfidence) and persists it; one calm line says how solid
  // this week's read was. Campaign 23 R2 (D99): the weigh-in clause is keyed
  // off the OBSERVABLE weigh-in count alone, never the caption, so a
  // photo-corroborated caption can never hide genuine data thinness.
  // Item 12: the line names its basis (weigh-ins and the check-in); the old
  // "Only N weigh-ins" clause is part of the same sentence now.
  const foodCoverage = output.context?.nutrition?.coverage ?? null;
  const confidenceLine = weightReadOff ? null : buildConfidenceLine(displayConfidence, weighInsThisWeek, {
    askForMore: !figuresWithheld, basisOnly: figuresWithheld || !!adjustments?.calories?.change,
    fullFoodDays: !figuresWithheld && foodCoverage?.countsFullDays && foodCoverage.signal === 'good' ? foodCoverage.value : null,
  });
  // Best coach 2.6: the calorie decision in the person's own numbers, said once.
  const calorieWords = buildCalorieWords(output, {
    figuresWithheld: wordsWithheld, bodyWeightUnits: bodyWeightUnits || 'st', energyUnit, checkinDayName,
    newKcal: isApplied(output, 'calories') ? (adjustments?.calories?.newKcal ?? null) : (caloriePreview?.newKcal ?? null),
    clamped: caloriePreview?.kind === 'floor_clamp' || !!adjustments?.calories?.clampedToFloor,
    floorHeld: ['floor_hold', 'lean_mass_hold'].includes(caloriePreview?.kind),
    history: coachHistory, weekStart,
  });
  const settlingSaidAbove = weeklyStory?.outcome?.text === lastOutcomeLine
    && lastOutcome?.outcome === 'insufficient_evidence' && saysChangeIsSettling(calorieWords);
  if (hideNumbers && weeklyStory?.outcome) weeklyStory.outcome = { ...weeklyStory.outcome, text: coverFigures(true, weeklyStory.outcome.text) };
  const celebration = buildCelebration({
    output, history: coachHistory, weekStart, ...celebrationFacts, figuresWithheld: wordsWithheld,
    trainingSuppressed: safety.suppressed || calmMode || edPatternOpen,
    weightText: (v) => `${v}${NBSP}${unitLabel(units || 'kg')}`,
  });
  // P3: the week's one celebration opens the page. The coach's acknowledgement ("All 4 sessions in this week") is
  // not drawn: every fact in it is already a "Your week" row, and D206 rules each fact is said once.
  const openingLine = output.primary?.reasonKey === 'stabilise_sessions' ? null : (celebration?.text ?? null);
  const thisWeeksDecision = weekStart === localWeekStartMs();
  // The training card says when the recovery week is next, so it is not said again here.
  const earlyWarnings = thisWeeksDecision
    ? buildEarlyWarnings({ output, nowMs: Date.now(), figuresWithheld: wordsWithheld, recoveryLine: recoveryLinkLine(planReads.recovery) }) : [];
  const planOffer = output.physicalConstraint?.active ? null : frequencyLine(planReads.frequency);
  // Item 15: when the decision starts and when it is looked at again.
  // F-071: "pending" is exactly the changes this screen offers an Apply for (offeredChangeKeys), the
  // same record the Coach home line and the Coach tab badge read, so a change held at the floor, the
  // plan's own climb or a change turned down with "Keep as is" is never called pending anywhere.
  const offeredKeys = offeredChangeKeys(output, {
    autonomy: coachAutonomy, nextTrainingWeekId, nextWeekIsDeload,
    liveWeekStartMs: localWeekStartMs(), fallbackWeekStart: weekStart,
    offers: applyOffers,
  });
  offeredRecordRef.current = output ? JSON.stringify({ weekStart: Number(output.weekStart ?? weekStart), keys: offeredKeys }) : null;
  const hasPendingChange = decisionChangeState(output, {
    autonomy: coachAutonomy, liveWeekStartMs: localWeekStartMs(), offered: offeredKeys,
  }).pending.length > 0;
  const timingLine = buildTimingLine({
    checkinDayName,
    pending: !!hasPendingChange && !applyDisabled,
    nextCheckinDate: nextCheckinDateLabel({ weekStart, checkinDay: checkinDayIndex, nowMs: Date.now() }),
  });
  // s5 / F-071, F-072: with no safety hold open, the week's pending changes
  // are applied together by ONE Apply in the decision footer, and the rows
  // lose their own Apply so the decision reads as one. Under a hold (or in
  // Manual mode, or for an older decision) the list is empty and each row
  // keeps its confirm-first Apply exactly as before.
  applyOffersRef.current = applyOffers;
  const applyAllKeys = pendingApplyKeys(output, {
    autonomy: coachAutonomy, nextTrainingWeekId, nextWeekIsDeload,
    liveWeekStartMs: localWeekStartMs(), fallbackWeekStart: weekStart,
    offers: applyOffers,
  });
  const combinedApply = applyAllKeys.length > 0 || applyAllRequested;
  // One row carries the combined Apply: the hero card when its change is
  // pending (the approved Decision frame has one Apply, under the hero),
  // otherwise the first pending change's row, so a pending change is never
  // left with no Apply (combinedApplyRow, lib/coachOutput/applyAll.js).
  const heroApplyKind = combinedApplyRow(applyAllKeys, zones.heroKind);
  const rowApply = (handler, kind) => {
    if (applyDisabled) return undefined;
    if (!combinedApply) return handler;
    return kind === heroApplyKind ? handleApplyAll : undefined;
  };
  // F-071: "Keep as is" sits beside whichever Apply a row draws; beside the
  // combined Apply it turns down every change that Apply would make.
  const rowDecline = (key, kind) => {
    if (applyDisabled) return undefined;
    if (!combinedApply) return key === 'calories' ? handleDeclineCalories : () => handleDecline([key]);
    return kind === heroApplyKind ? () => handleDecline(applyAllKeys) : undefined;
  };
  const handleApplyAll = () => {
    if (applyAllRequested || applyingKey) return;
    // A fresh tap may retry a change the last tap could not make (C1 marks
    // each change once per walk, not for ever).
    const attemptWeek = output?.weekStart ?? weekStart;
    applyAllKeys.forEach((key) => autoApplyAttemptedRef.current.delete(`${key}:${attemptWeek}`));
    setApplyAllRequested(true);
  };
  // The spoken name of the combined Apply: every pending change, not only
  // the hero change printed beside it.
  const combinedApplyValue = combinedApply && !applyDisabled
    ? { handler: handleApplyAll, label: applyAllKeys.length > 1 ? "Apply this week's changes" : null }
    : null;

  const shownHeldDecisions = heldRowsLeft(visibleHeldDecisions(shown.heldDecisions), calorieWords.covers);
  const decisionReason = calorieWords.lead ?? whyThisWeek;
  const changeLine = whatWouldChangeLine(output, { figuresWithheld: wordsWithheld });
  // LOC-1018 (DC4): the engine's "why this week" is always drawn, on a training step-up too. The
  // approved Decision frame carries both the line under the change and this reason (bold, in the
  // panel's foot); LOC-866 had left it out when the two were worded alike.
  const decisionFooter = (
    <DecisionFooter onWhy={() => navigation.navigate('Methodology', { source: 'why_block' })}>
      {/* D93 / D-2: Manual mode strips the Apply buttons; one line says who
          owns the change, on a hold week as on a change week. */}
      {applyDisabled ? (
        <Type role="detail" tone="muted">
          Manual mode: these are suggestions. Your coach doesn't apply anything itself; any change is yours to make. Change modes in Settings, under Coaching.
        </Type>
      ) : null}
      {changeLine ? <Type role="sub" tone="muted" testID="what-would-change">{changeLine}</Type> : null}
      {decisionReason ? <Type role="body">{coverFigures(hideNumbers, decisionReason)}</Type> : null}
      {/* CAMPAIGN 18 outcome follow-up: what came of the LAST accepted
          change, the thing the athlete has been waiting to hear. */}
      {weeklyStory?.outcome ? (settlingSaidAbove ? null :
        <View style={styles.decisionOutcome}>
          <Type role="sub" tone="muted" style={styles.decisionOutcomeText}>{weeklyStory.outcome.text}</Type>
        </View>
      ) : null}
      <Type role="detail" tone="muted">{timingLine}</Type>
      {confidenceLine ? <Type role="detail" tone="muted">{confidenceLine}</Type> : null}
    </DecisionFooter>
  );

  const trainingCardEl = (
    <TrainingNextWeekCard
      output={output}
      onApply={rowApply(handleApplyTraining, 'training')}
      onDecline={rowDecline('training', 'training')}
      canApply={!!nextTrainingWeekId}
      blockFinished={blockAwaitingDecision}
      // The words are the decision's own week's; only the block on adding sets is the plan's as it stands now.
      nextWeekIsDeload={recoveryStands === 'next' && thisWeeksDecision}
      currentWeekIsDeload={recoveryStands === 'now' && thisWeeksDecision}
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
      onApplyDeload={rowApply(handleApplyDeload, 'training')}
      onDeclineDeload={rowDecline('deload', 'training')}
      hero={zones.heroKind === 'training'}
      eyebrow={zones.heroKind === 'training' ? decisionEyebrow : null}
      footer={zones.heroKind === 'training' ? decisionFooter : null}
      navigation={navigation}
      addingBlocked={nextWeekIsDeload}
      recoveryChoice={recoveryChoice && !deloadSuggested && !coachingPause.paused
        ? <RecoveryChoice choice={recoveryChoice} words="coachLine" onChanged={() => setReloadKey(k => k + 1)} /> : null}
      coachLine={coachChange.words}
      setsPreview={setsPreview}
    />
  );
  const nutritionCardEl = (
    <NextWeekCard
      adjustments={adjustments}
      onApplyCalories={rowApply(handleApplyCalories, 'calories')}
      onDeclineCalories={rowDecline('calories', 'calories')}
      declined={isDeclined(output, 'calories')}
      applyStateFor={applyStateFor}
      onApplySettled={onApplySettled}
      energyUnit={energyUnit}
      caloriePreview={caloriePreview}
      currentTargets={currentTargets}
      calorieNotice={applyNotice.calories ?? null}
      changeNote={calorieWords.changeNote}
      holdNoteText={calorieWords.holdNote ?? calorieStaysNote(output)}
      hero={zones.heroKind === 'nutrition'}
      heroRow="calories"
      eyebrow={zones.heroKind === 'nutrition' ? decisionEyebrow : null}
      footer={zones.heroKind === 'nutrition' ? decisionFooter : null}
    />
  );
  const dietBreakCardEl = dietBreakSuggested ? (
    <DietBreakCard
      weeksInDeficit={dietBreakWeeksInDeficit}
      figuresWithheld={figuresWithheld}
      continuityEvidenced={output?.dietBreakContinuityEvidenced !== false}
      applied={isApplied(output, 'dietBreak')}
      weeks={dietBreakWeeks}
      onWeeks={applyDisabled ? undefined : setDietBreakWeeks}
      onApply={rowApply(handleApplyDietBreak, 'dietBreak')}
      onDecline={rowDecline('dietBreak', 'dietBreak')}
      declined={isDeclined(output, 'dietBreak')}
      applyState={applyStateFor('dietBreak')}
      onApplySettled={() => onApplySettled('dietBreak')}
      energyUnit={energyUnit}
      previewKcal={dietBreakPreviewKcal}
      previewMacros={dietBreakPreview?.targets ?? null}
      currentTargets={currentTargets}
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
  const heroCardEl = zones.heroKind === 'dietBreak'
    ? dietBreakCardEl
    : (zones.heroKind ? CARD_BY_KIND[zones.heroKind] : null);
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
      openMealPlan(navigation);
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
  // Founder ruling 24 Dec 2026: a concerning Wellbeing check score withholds these rows as an open flag does (calm alone
  // still keeps the weight row).
  const scoreWithheld = countdownScoffPositive || scoffHeld;
  const weightFiguresWithheld = withholdsWeightFigures(safety) || edPatternOpen || scoreWithheld || safety.weightReadOff === true;
  const medicineLine = medicineLineFor(userProfile, { withheld: figuresWithheld || edPatternOpen || scoreWithheld || !!deficitHeld });
  const weekRows = buildWeekRows({
    withholdWeight: weightFiguresWithheld,
    // Same two sources as the line above: the hook's verdict (calm, an open
    // flag, a failed read or the unknown state) and this week's held
    // decision, which can lead the stored flag.
    suppressed: safety.suppressed || edPatternOpen || scoreWithheld,
    sessionsCompleted: sessionsFinished ?? sessionsCompleted,
    sessionsPlanned,
    prsThisWeek,
    weight: {
      value: weightChipValue,
      icon: trendIcon,
      label: withScience('Weight trend', 'EWMA', !!userProfile?.showScience),
      tooltip: trend.delta !== null
        ? `${GLOSSARY.ewma} This is the scale reading. The weekly decision is made from a steadier version of this figure, which ignores one-off spikes and accounts for how long ago you last logged.`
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
      label: 'Weight trend',
      tooltip: 'The rate this week\'s decision was made from. It smooths out one-off spikes and measures across the time that actually passed since your last regular weigh-ins, so it can differ a little from the raw scale reading.',
    } : null,
    context: coachCtx,
    checkin,
  });
  // "Hide numbers": the weight row goes. Where a safety state withholds it, its line has no figure and stays.
  const shownWeekRows = hideNumbers && !weightFiguresWithheld ? weekRows.filter((r) => r.key !== 'rate' && r.key !== 'weight') : weekRows;
  // What comes next: the reintroduction ramp's own line when it is
  // stepping (T2-25; the other story changes are the adjustment cards
  // above), then the coach's forward line in the user's register, split
  // into its day and its tail.
  const rampChanges = (weeklyStory?.changing ?? []).filter((c) => c.from === 'plan.reintroduction');
  // P3: the one thing to do this week (the coach's cue) takes the place of the forward line's general tail. It can
  // ask for weigh-ins and food logging, so it follows the figures gate; in a week with a calorie change the tail
  // stays, because the cue's "keep the week the same" would contradict the change.
  const { cue: weekCue, forward: forwardLine } = coachResponse;
  const forwardLead = forwardLine
    ? { ...splitLead(forwardLine), ...(weekCue && !figuresWithheld && !adjustments?.calories?.change ? { sub: weekCue } : {}) } : null;

  // E9: the weekly reveal is a staged disclosure. Four beats land in
  // sequence on the UI thread: header, the coach's read, the verdict (the
  // hero gets the long beat so the main move lands with weight), then the
  // evidence (chips + ledger). Everything below the ledger renders static;
  // the SAFETY zone and held decisions are deliberately NEVER animated.
  const stage = (i, duration = motion.enter) =>
    reduceMotion ? undefined : FadeInDown.duration(duration).delay(i * motion.micro);

  return (
    <CombinedApplyContext.Provider value={combinedApplyValue}>
    <SafeAreaView style={[styles.safe, live.safe]} edges={['top', 'bottom']}>
      <Page header={<BackHeader title="Coaching decision" onBack={handleClose} />}>
        <View style={styles.stack}>
        {/* D15 (founder ruling 2026-07-09): the adherence-why line, said once
            ever, on the first real weekly output (showAdherenceWhy is set at
            load time from the '@volyume_seen_*' flag and never re-shown).
            LOC-866 (F-135): a small muted line with a bulb glyph above the
            decision, never a lead paragraph. */}
        {showAdherenceWhy && !weightReadOff ? (
          <View style={styles.coachNoteRow} testID="coach-note" accessible accessibilityLabel={ADHERENCE_WHY_TEXT}>
            <Icon name="bulb" role="inline" color={t.colors.textMuted} />
            <Type role="detail" tone="muted" style={styles.coachNoteText}>{ADHERENCE_WHY_TEXT}</Type>
          </View>
        ) : null}

        {openingLine ? (
          <Type role="body" testID="coach-opening-line">{openingLine}</Type>
        ) : null}

        {medicineLine ? (
          <Type role="sub" testID="medicine-line">{medicineLine}</Type>
        ) : null}

        <CoachWords {...coachReview} words={coverFigures(hideNumbers, coachReview.words)} engine={coverFigures(hideNumbers, coachReview.engine)} lines={4} testID="coach-review-words" />

        {/* 1. THE DECISION. One panel in the approved Decision frame. A change
            week's hero adjustment card carries the same eyebrow and footer;
            a hold week draws it here. "Hold everything" is a decision too;
            with safety holds active the copy defers to them rather than
            claiming the plan is simply working. */}
        <Reanimated.View entering={stage(0, motion.hero)}>
          {heroCardEl ?? (
            <DecisionPanel
              title={shownHeldDecisions.length === 0 && trendInBand(shown.trend) && !rapidWeightLossFlag
                ? 'Nothing to change. The plan is working.'
                : 'No changes this week.'}
              footer={decisionFooter}
            >
              {decisionEyebrow}
              <PanelRule />
            </DecisionPanel>
          )}
        </Reanimated.View>

        {/* The remaining adjustments, collapsed under one expander. Each card
            keeps its own Apply and "Applied" text exactly. */}
        {/* Item 15: with two or fewer cards (always today) both show. */}
        {secondaryEls.length > 0 && secondaryEls.length <= 2 ? (
          <View style={styles.secondaryStack}>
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

        {reviewing && !figuresWithheld && !weightFiguresWithheld && !safety.suppressed && !deficitHeld && !goalHeld && !calmMode ? (
          <WeeklyReviewQuestions owner={user?.id} output={output} history={questionHistory}
            offered={thisWeeksDecision ? offeredKeys : []} preview={thisWeeksDecision ? caloriePreview : null}
            sets={thisWeeksDecision ? setsPreview : null} live={currentTargets}
            hidden={hideNumbers} energyUnit={energyUnit} scheduled={thisWeeksDecision && nextWeekIsDeload}
            navigation={navigation}
            outcome={lastOutcome && !(output.reviewManualVolume && lastIntervention?.kind==='volume_start') ? lastOutcomeLine : null} assessment={lastOutcome} intervention={lastIntervention}
            visible={[openingLine, whyThisWeek, lastOutcomeLine, ...shownWeekRows.map(row=>row.detail)]}/>
        ) : null}

        {/* Food-level receipt: when the calorie change edited an active meal
            plan, the coach says what moved. The deep link to the plan lives
            here, beside the receipt it belongs to. */}
        {planEditNote ? (
          <Card style={styles.planEditCard} accessibilityRole="summary">
            <CardTitle title="Your meal plan" />
            <Type role="body">{coverFigures(hideNumbers, planEditNote.headline)}</Type>
            <Type role="sub" tone="muted">{coverFigures(hideNumbers, planEditNote.body)}</Type>
            {planEditNote?.deepLink ? (
              <Button
                title={planEditNote.deepLink.label}
                variant="secondary"
                size="sm"
                icon="nutrition"
                fullWidth={false}
                onPress={() => openMealPlan(navigation)}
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
        {/* Going back is a return to a deficit: never drawn while figures are withheld, a hold or a safety line
            stands, and never on a past week. Manual mode changes nothing, so it can only end the break. */}
        {output?.dietBreakReturn && weekStart === localWeekStartMs() && !figuresWithheld && !deficitHeld && !safetySpeaks(output) ? (
          <DecisionPanel
            title="Your diet break"
            actions={!isApplied(output, 'dietBreakReturn') && !isDeclined(output, 'dietBreakReturn') ? (
              <View style={[styles.applySlot, styles.applySlotRow]}>
                {applyDisabled ? (
                  <>
                    <Button title="Nutrition targets" variant="secondary" onPress={() => navigation.navigate('NutritionTargets')} style={styles.equalWidth} />
                    <Button title="End the break" variant="secondary" onPress={() => handleDietBreakReturn('end')} style={styles.equalWidth} />
                  </>
                ) : (
                  <>
                    <Button title="Go back to my plan" variant="secondary" onPress={() => handleDietBreakReturn('back')} style={styles.equalWidth} />
                    <Button title="Stay at this target" variant="secondary" onPress={() => handleDietBreakReturn('stay')} style={styles.equalWidth} />
                  </>
                )}
              </View>
            ) : null}
          >
            <Type role="body">{DIET_BREAK_RETURN_QUESTION}</Type>
            {dietBreakReturnPreview && !hideNumbers && !isDeclined(output, 'dietBreakReturn') ? (
              <Type role="label" testID="diet-break-return-figures">
                {preTapTargetLine(dietBreakReturnPreview.newKcal, energyUnit, { fromKcal: currentTargets?.targetKcal, noDuration: true })}
              </Type>
            ) : null}
            {applyDisabled ? (
              <Type role="detail" tone="muted">Manual mode: your coach changes nothing. To go back, set your target in Nutrition targets.</Type>
            ) : null}
            {isApplied(output, 'dietBreakReturn') ? <Type role="action" style={styles.applied}>Applied</Type> : null}
            {isDeclined(output, 'dietBreakReturn') ? <Type role="detail" tone="muted">You chose to keep this as it is.</Type> : null}
            {applyNotice.dietBreakReturn ? <Type role="label">{applyNotice.dietBreakReturn}</Type> : null}
          </DecisionPanel>
        ) : null}
        {shownHeldDecisions.length > 0 ? (
          <View style={styles.section}>
            <SectionLabel variant="title" heading>{heldSectionLabel(shownHeldDecisions)}</SectionLabel>
            <HeldDecisionsCard decisions={heldRowsBesideClimb(shownHeldDecisions, blockWeekForRamp ?? {})} energyUnit={energyUnit} />
          </View>
        ) : null}

        {/* 2. YOUR WEEK: every fact once, as rows (D206, "cut the
            duplicate"). */}
        {shownWeekRows.length > 0 ? (
          <Reanimated.View entering={stage(1)} style={styles.section}>
            <SectionLabel variant="title" heading>Your week</SectionLabel>
            <WeekRowsCard rows={shownWeekRows} />
            {/* U4: cycle-phase reassurance for a small period-week water rise
                (advisory; only for a female user who flagged her period). */}
            {cyclePhaseNote?.note ? (
              <View style={styles.coachNoteRow}>
                <Type role="detail" tone="muted" style={styles.coachNoteText}>{coverFigures(hideNumbers, cyclePhaseNote.note)}</Type>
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
                  <Type role="body">{scanAssessmentPacket.receipt.headline}</Type>
                  {(scanAssessmentPacket.receipt.detail || scanAssessmentUsedSentence) ? (
                    <Type role="detail" tone="muted">
                      {scanAssessmentPacket.receipt.detail ?? scanAssessmentUsedSentence}
                    </Type>
                  ) : null}
                </>
              ) : (
                <Type role="body">{progressScanCoachContext.body}</Type>
              )}
            </Card>
          </View>
        ) : null}

        {/* 3. NEXT: the reintroduction ramp while it steps, then the coach's
            forward line (its register, its day). */}
        {(rampChanges.length > 0 || earlyWarnings.length > 0 || planOffer || forwardLead) ? (
          <View style={styles.section}>
            <SectionLabel variant="title" heading>Next</SectionLabel>
            <Card padding="none">
              {rampChanges.map((c, i) => (
                <TextRow key={c.text} first={i === 0} icon="trendUp" title={c.text} sub={c.why} />
              ))}
              {earlyWarnings.map((w, i) => {
                const { title, sub } = splitLead(w.text);
                return <TextRow key={w.key} first={i === 0 && rampChanges.length === 0} icon="calendar" title={title} sub={sub} />;
              })}
              {planOffer ? (
                <TextRow first={rampChanges.length === 0 && earlyWarnings.length === 0} icon="calendar" title={planOffer.title} sub={planOffer.sub} />
              ) : null}
              {planOffer?.action ? (
                <NavRow label={planOffer.action} onPress={() => navigateCrossTab(navigation, 'PlansTab', 'PlanUpdate', { days: planReads.frequency.days })} />
              ) : null}
              {forwardLead ? (
                <TextRow
                  first={rampChanges.length === 0 && earlyWarnings.length === 0 && !planOffer}
                  icon="calendar"
                  title={coverFigures(hideNumbers, forwardLead.title)}
                  sub={coverFigures(hideNumbers, forwardLead.sub)}
                />
              ) : null}
            </Card>
          </View>
        ) : null}

        {/* B4: contest countdown. Deliberately BELOW the safety shelf (rule 1:
            holds outrank the countdown, unchanged) and null under any open
            wellbeing flag (rule 2/5, enforced in the pure lib). Neutral
            styling. Process checkpoints only; peak week adds the
            standard medical line (docs/b4-contest-countdown-ed-review-2026-07-02.md). */}
        {countdown ? (
          <Card style={styles.countdownCard} accessibilityRole="summary">
            <Type role="section">{countdown.line}</Type>
            {countdown.checkpoint ? (
              <>
                <Type role="label">{countdown.checkpoint.title}</Type>
                <Type role="sub" tone="muted">{countdown.checkpoint.detail}</Type>
              </>
            ) : null}
            {countdown.isPeakWeek ? (
              <Type role="detailSmall" tone="muted">
                Volyume provides estimates and guidance, not medical advice. Consult a qualified professional before making significant changes to your diet or training.
              </Type>
            ) : null}
          </Card>
        ) : null}

        {/* 4. PLAN AHEAD: hairline rows that take you somewhere (NavRow, the
            Coach tab's own row), no tile behind them. Past decisions is always
            here, so a consistently on-target user has a route to it (Wave A B6).
            The weekly share is on every reviewed week; the recap row inside it
            only on a genuinely great, ED-safe one (blueprint §5/§7). No haptic
            on either (wellbeing-adjacent). */}
        <View style={styles.section}>
          <SectionLabel variant="title" heading>Plan ahead</SectionLabel>
          <NavGroup>
            <NavRow
              first
              label="Plan next week's meals"
              sub={planningWeek ? 'Building your week' : "Built to next week's targets, with a shopping list."}
              onPress={openMealPlanChoice}
              haptic={false}
              accessibilityLabel="Plan next week's meals"
            />
            <NavRow
              label="Share this week"
              sub="An image, or a summary for your own coach."
              onPress={() => setWeekShareOpen(true)}
              haptic={false}
              accessibilityLabel="Share this week"
            />
            {/* LOC-978 (render pass 2): the approved decision frame names this row "Coaching history", the name of
                the screen it opens (src/preview/b/coach/data.js HELD.title). "Past decisions" stays the Coach
                home's own row, as the approved Coach frame has it. */}
            <NavRow
              label={COACHING_HISTORY_TITLE}
              sub="Every week's decision and what stayed the same."
              onPress={() => navigation.navigate('CoachHeldHistory')}
              haptic={false}
              accessibilityLabel={COACHING_HISTORY_TITLE}
            />
          </NavGroup>
        </View>

        <Button
          title="Done"
          variant="secondary"
          onPress={handleClose}
          accessibilityLabel="Done"
        />

        {/* D86 (founder 2026-07-23): the medical-guidance line stays; the
            science grounding lives on the Methodology screen, one tap from
            the decision card's link. */}
        <Type role="detailSmall" tone="muted" style={styles.credentialNote}>
          Volyume provides estimates and guidance, not medical advice. Consult a qualified professional before making significant changes to your diet or training.
        </Type>
        </View>
      </Page>
      <WeekShareSheet
        visible={weekShareOpen}
        onClose={closeWeekShare}
        request={{ userId: user?.id, weekStart, output: shown, profile: userProfile }}
        withheld={weekShareWithheld(safety, deficitHeld) || edPatternOpen || calmMode || scoreWithheld}
        units={units || 'kg'}
        onShareImage={handleShareWeekCard}
        onShareRecap={greatWeek ? handleShareWeek : undefined}
      />
    </SafeAreaView>
    </CombinedApplyContext.Provider>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

// LOC-866 (F-135): every value is a token of the approved kit (`redesignTokens.space`); type is
// by role (Type), colour is the live theme's, so this block carries layout only.
const S = redesignTokens.space;
const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.background,
  },
  // The page's blocks, 16 apart; a section (its title and its group) sits a little further
  // from the block above it, as the Coach tab's sections do.
  stack: { gap: S.lg },
  section: { gap: redesignTokens.space.headingGap, marginTop: S.sm },
  // The other decisions are titled sections ("Nutrition"), so they sit the one section gap (24) from the decision's
  // buttons and from each other, as the sections below do (design audit 2026-12-19, round 2; it was 16).
  secondaryStack: { gap: S.sectionGap, marginTop: S.sm },
  // The once-ever coach note and the cycle-phase note: one small muted line with a glyph.
  coachNoteRow: { flexDirection: 'row', alignItems: 'flex-start', gap: S.sm },
  coachNoteText: { flex: 1, minWidth: 0 },
  decisionOutcome: { flexDirection: 'row', alignItems: 'flex-start', gap: S.sm },
  decisionOutcomeText: { flex: 1, minWidth: 0 },
  // An adjustment: the change as the value line, its reason, then the full-width Apply under the text.
  adjustment: { gap: S.xs },
  // No wrap: the label gives way and wraps its own words beside its (i), so the glyph never sits alone at 2.0x.
  adjustmentLabelRow: { flexDirection: 'row', alignItems: 'center', columnGap: S.sm },
  adjustmentLabel: { flexShrink: 1 },
  applySlot: { alignSelf: 'stretch', gap: S.sm },
  reverseNote: { marginTop: S.sm },
  applySlotRow: { flexDirection: 'row' },
  equalWidth: { flex: 1, minWidth: 0 },
  keepAsIs: { alignSelf: 'center' },
  applied: { textAlign: 'center', paddingVertical: S.md },
  quietActionSpace: { marginTop: S.xs },
  // D219 lane A3: the check-in card's set-by-set lines sit under the Apply row.
  checkinLines: { gap: S.xs },
  planEditCard: { gap: S.xs },
  countdownCard: { gap: S.sm },
  credentialNote: { textAlign: 'center' },
  // The held card's structured safety blocks: plain text on the one grey panel.
  heldSafety: { padding: S.lg, gap: S.lg },
  safetyBlock: { gap: S.sm },
  safetyActions: { gap: S.sm, marginTop: S.xs },
  // Insufficient data
  insufficientCard: { gap: S.md },
  insufficientIconRow: { alignItems: 'center' },
  centred: { textAlign: 'center' },
  // A3 held-decision receipt inside the insufficient-data card.
  receiptRows: { alignSelf: 'stretch', gap: S.xs },
  receiptRow: { flexDirection: 'row', alignItems: 'flex-start', gap: S.sm },
  receiptRowText: { flex: 1, minWidth: 0 },
});

// The screen's live background (the frozen `styles.safe` above is read once at import).
function buildLiveStyles(t) {
  return {
    safe: { backgroundColor: t.colors.background },
  };
}
