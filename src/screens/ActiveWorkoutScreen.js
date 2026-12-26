import React, { useState, useEffect, useRef, useCallback, useMemo, useDeferredValue } from 'react';
import { SET_TYPE_OPTIONS } from '../lib/setTypes';
import { carryToFailure, isToFailure, toFailureFields, TO_FAILURE_MARKER } from '../lib/toFailure';
import { appAlert } from '../components/AppAlert';
import { View, StyleSheet, ScrollView, Keyboard, Platform, BackHandler, AppState, useWindowDimensions, AccessibilityInfo, InputAccessoryView } from 'react-native';
import TextInput from '../components/TextInput';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { GestureDetector } from 'react-native-gesture-handler';
import Reanimated from 'react-native-reanimated';
import useExerciseSwipeGesture from '../components/workout/session/useExerciseSwipeGesture';
import SwapArrival, { useSwappedIn } from '../components/workout/session/SwapArrival';
import { useFocusEffect } from '@react-navigation/native';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import * as hapticsVocab from '../lib/haptics';
import { playSetLoggedSound } from '../lib/restSound';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { colors, spacing, redesignTokens } from '../styles/theme';
import { designRole } from '../styles/designRole';
import useTheme from '../hooks/useTheme';
import RestTimerPanel from '../components/RestTimer';
import ExercisePickerModal from '../components/ExercisePickerModal';
import { useDragAutoScrollBridge } from '../components/DragReorderList';
import Button, { PrimaryButton, SecondaryButton, TextAction } from '../components/Button';
import useStackAtLargeText from '../hooks/useStackAtLargeText';
import Type from '../components/Type';
import Press from '../components/Press';
import { usePageSide } from '../components/Page';
import { joinSep, plural, formatRange, formatSetsByReps, keepRangeTogether } from '../lib/displayFormat';
import { exerciseMetaLine } from '../lib/exerciseDisplay';
// D43 S1 (docs/ux-world-class-audit-2026-07-09/D43-LOGGER-REDESIGN-BLUEPRINT.md
// section 5): LoggedSetRow and EmptyExerciseView extracted verbatim into
// src/components/workout/. `export { LoggedSetRow }` below keeps existing
// imports of it from this screen working.
import EmptyExerciseView from '../components/workout/EmptyExerciseView';
import StatusStrip, { Notice } from '../components/workout/StatusStrip';
// R3 (founder order 2026-07-12, full logger rebuild): the page composes from
// dedicated workout components; the old inline chrome is deleted. Contract:
// docs/logger-rebuild-2026-07-12/BEHAVIOURAL-CONTRACT.md.
import LoggerTopBarView from '../components/workout/session/LoggerTopBar';
import memoLatest from '../components/workout/session/memoLatest';
import ExerciseHeaderView from '../components/workout/session/ExerciseHeader';
import { LeaveSheet, ExercisesSheet } from '../components/workout/session/LoggerSheets';
import RestSheet from '../components/workout/session/RestSheet';
import RestAlertOffer from '../components/workout/session/RestAlertOffer';
import SessionNotesSheet from '../components/workout/session/SessionNotesSheet';
// Logger phase 2B (physical-device corrective redesign): the whole session
// renders as ONE compact outline navigator under the header (WorkoutOutline)
// with the active exercise workspace below it - replacing the phase-2
// card-per-exercise vertical list that buried forward navigation beneath the
// active logger on a real device.
// Logger rebuild stages B and C (D220, 12-BUILD-SPEC sections 1.4 and 1.5):
// the set table and its rows replace the logged rows, the Now card and the
// upcoming previews; the row's check is the one control that logs a set; the
// docked keypad replaces the steppers and the system keyboard; the row sheet
// is the row's overflow (note, edit, delete).
import SetTable, { SetColumns } from '../components/workout/session/SetTable';
import SmartWarmupCard from '../components/workout/session/SmartWarmupCard';
import KeyboardBar from '../components/workout/session/KeyboardBar';
import KeyboardAvoid from '../components/KeyboardAvoid';
import SessionSheets from '../components/workout/session/SessionSheets';
import DurationCorrectionSheet from '../components/DurationCorrectionSheet';
import { durationCorrectionOffer } from '../lib/durationGap';
import { calculate1RM } from '../lib/algorithms';
import { entryBests, unlikelyEntry, unlikelyQuestion } from '../lib/unlikelyEntry';
// D229 addendum 5 (video shares): "Record a video of this set" in the exercise More sheet.
import usePhotoSuppression from '../hooks/usePhotoSuppression';
import useClipRecorder from '../components/clips/useClipRecorder';
import { CLIP_STRINGS, isFull, prVideoFor } from '../lib/clips/rules';
import SetRowSheet from '../components/workout/session/SetRowSheet';
import ExerciseRestSheet from '../components/workout/session/ExerciseRestSheet';
import WhyTargetSheet from '../components/workout/session/WhyTargetSheet';
import { publishWorkoutDetailContext } from '../lib/workoutDetailBridge';
import { celebrateRecord, recordBeatsText, toastRecord, withSetRecords } from '../components/workout/session/recordFeedback';
import { buildExerciseHistory } from '../lib/exerciseHistory';
import { recordsFloor, setsSince } from '../lib/recordsResets';
import { sessionRecordsFor } from '../lib/sessionRecords';
import { loggedSetFields, editedSetFields } from '../lib/loggedSetFields';
import { captionRevealY, loadableKg, loadablePrescription, plateCaption, plateGap, nearestLoad } from '../lib/plateCaption';
import { gymUnitFor, kgToLb, lbToKg, kgToBoxText, enteredInOtherUnit, entryTextToKg, kgToUnit, showLoad, showSet } from '../lib/gymLoad';
import { advanceWarmupQueue, warmupAfterWorkingSet, lastSessionEntry, restoreWarmupQueue, loadWarmupRamp, startManualWarmup, barKgFor, rampResume } from '../lib/warmupRamp';
import { smartWarmup, warmupShareText, warmupTarget, warmupReps, muscleAlreadyWorked, warmupStepsText, describeSmartWarmup } from '../lib/smartWarmup';
import { trackNow } from '../lib/telemetry/growth';
import { toBucket } from '../lib/telemetry/schema';
import { bump as bumpSessionCount, take as takeSessionCounts } from '../lib/telemetry/workoutSession';
import { openingReps, isTimedExercise } from '../lib/openingReps';
import { touchOf, isRepeatTouch } from '../lib/setTickGuard';
import { rememberOpeningDecision } from '../lib/askForFeedback/reasons';
import { stepValue, WEIGHT_RULES, LB_RULES, DISTANCE_RULES, REPS_RULES } from '../lib/keypadEntry';
import useAppStore from '../store/useAppStore';
import { useShallow } from 'zustand/react/shallow';
import { SWAP_SCOPE } from '../lib/exercise/swapScope';
import { applyExerciseSwap } from '../lib/exercise/swapApply';
import {
  restAfterSwap, restForAdded, carriedSetCount, slotMuscleOf,
} from '../lib/exercise/swapCarry';
import { addedSetCount, lastSessionPlan } from '../lib/addedLift';
import { loadNoteFor } from '../lib/loadNote';
import { getAllCompletedSetsForExercise, getRecordsResets, exerciseIdsFor, getWorkoutById, getRoutineById, getProgrammeById, createWorkoutSet, updateWorkout, deleteIncompleteWorkout, getAllExercises, getRecentlyUsedExerciseIds, getExerciseUsageStats, getWeek1SetsForExercise, getLastNWorkoutSets, getNextTimeNotes, markNoteShown, getWorkoutSetsForWorkout, updateWorkoutSet, deleteWorkoutSet, renumberWorkoutSets, getProgrammePlanFacts, getActiveBlock, EXERCISE_INTENT, getExerciseLookup, updateRoutineExercise, uid, getRoutineExercisesWithDetails, getSessionConstraintEffect, createAdaptationEvent } from '../lib/database';
import { routineBaseline, finishedStructure, addedRepRange, servedSetCounts, compareWorkoutStructure, updateAvailability, describeStructureChangeItems, excludeChanges } from '../lib/workoutStructure';
import { updateRoutineStructure, saveAsNewRoutine, precheckStructureChanges, updateOutcomeMessage } from '../lib/routineStructureSave';
import RoutineStructureSheet from '../components/RoutineStructureSheet';
import { buildSessionReport, finishCountLine } from '../lib/sessionReport';
import { localDayKey } from '../lib/dayKey';
import { styleKeyFromTags, stylePoolFor } from '../lib/exercise/stylePools';
import {
  loadExerciseIntentState, rankPersonalised, movementFamilyOf, isFamilyBlocked,
  intentFor, familyTargetKey, isEligibleExercise,
} from '../lib/exercise/intent';
import { familyLabel } from '../lib/exercise/movementFamily';
import { demandConflicts } from '../lib/capability/resolve';
import { rulePhrase } from '../lib/capability/phrase';
import { useToast } from '../components/Toast';
import { ToastSlot } from '../components/toastSlot';
import { structureSwapFilter } from '../lib/structurePlanChange';
import { fillSuggestions, orderLibrary, recentSwaps, swapReasonLine, topSetOf } from '../lib/exercise/swapSheet';
import { buildRecentAndFrequentIds } from '../lib/exercisePickerSections';
import { enqueueSyncOp } from '../lib/syncQueue';
import { logError } from '../lib/errorLog';
import { audit } from '../lib/observability';
import { swapAdjacentBlocks } from '../lib/reorder';
import {
  applyShortOption, followLoggedSets, isShortened, leftOutAtFinish, restoreFullWorkout, settleRestored, shortCap, shortEvent,
  workoutMinutes,
} from '../lib/shortOnTime';
import { loadShortOptions } from '../lib/sessionStart';
import { takeLoggerHistory } from '../lib/loggerHistory';
import { ShortOnTimeSheet } from '../components/ShortOptions';
import { appendSetToSlot, isSameSlot, restoreShortened, slotIndex, swapInList, joinSwappedSlots } from '../lib/loggerSlots';
import {
  detectPR,
  detectSetRecords,
  bestPRPerExercise,
  generateDeloadPrescription,
  isE1rmEligibleRow,
  } from '../lib/algorithms';
// Campaign 20 Phase 2 (docs/live-prescription-campaign-20-2026-08-16/
// CAMPAIGN-20-PHASE-1-DESIGN.md, FOUNDER-RULINGS-2026-08-16.md): the single
// authoritative live set prescription resolver, replacing the fragmented
// authorities traced in the design doc's section 2 (best-anchor seed, ghost
// decision, the retired computeSetTargets per-set loop, stalledAdvice).
import {
  PROVENANCE,
  resolveSetPrescription,
  resolveBarLoadStep,
  assembleEvidencePacket,
  explainPrescription,
  explainRecommendation,
  prescriptionReasonCopy,
  detectLoadOverride,
  detectRepsOverride,
} from '../lib/livePrescription';
import {
  nextWorkoutRecoveryLabel, trainRecoveryDetail, describePrescriptionDifferences,
} from '../lib/recoveryState';
import { rankSwaps } from '../lib/swapEngine';
import { authoredSwapOptions, authoredOptionalFor, authoredPlanState } from '../lib/library/authored';
import { isClusterType, clusterLabel, summariseCluster, mergeClusterNote } from '../lib/clusterSet';
import {
  countProgressSets,
  setNumberForKind,
  validateSetEntryValue,
  shouldConfirmBeforeFinish,
  missedExercises,
  missedNamesPhrase,
  everyExerciseHasWorkingSet,
  removeSetState,
  effectiveTargetSets,
  lastWorkingSetAt,
  nextEntrySeed,
  renumberSetsByKind,
  deriveEntryTyped,
  suggestionNeedsConfirmation,
  entryIsLifterInput,
  formatLoggedSet,
  slotAllSets,
  classifyFinish,
  swapExerciseInSlot,
  workoutHasSets,
  swapCarryWeight,
  formatSeconds,
  parseTimeToSeconds,
  entryDiffersFromSeeds,
} from '../lib/workoutHelpers';
import {
  circuitRoundState,
  formatRoundRestWords,
  CIRCUIT_MISSED_ROUND_LINE,
} from '../lib/circuitRound';
import {
  loadUnilateralExercises, setUnilateralExercise,
  loadUnilateralAsked, markUnilateralAsked,
  perSideRestPlan, halfRestSeconds, perSideByDefault, offersPerSide, tooSoonForOtherSide,
} from '../lib/unilateral';
import { applyTimeCrunch } from '../lib/mesocycle';
import { getTimeCrunchMessage, getStarterSessionMessage } from '../lib/whyThisTemplates';
import {
  applyReadinessToSets, getSessionWeeklyAllocation,
  resolveSessionEasingTweak,
} from '../lib/sessionAdjustments';
import { shouldOfferResume } from '../lib/staleWorkoutCheck';
import { clearPendingReEntryEase } from '../lib/reEntryEaseState';
import { shareSessionName } from '../lib/sessionShareData';
import { parseDecimalInput } from '../lib/parseDecimalInput';
// Activation ruling (first-run coherence pass): the rest strip's first
// appearance is also the first moment a lock-screen rest countdown could
// be delivered. Both helpers are non-prompting reads plus the single ask;
// nothing here touches quiet hours, categories or suppression.
import useExerciseNote from '../hooks/useExerciseNote';
import useHistoryArrival from '../hooks/useHistoryArrival';
import { requireHistoryNow } from '../lib/sync/historyHold';
import HistoryArrivingNotice from '../components/workout/session/HistoryArrivingNotice';
import { getNotificationPermissionStatus, requestNotificationPermissions } from '../lib/notifications/permissions';
import useScreenReady from '../lib/telemetry/useScreenReady';
import FeatureSeen from '../components/FeatureSeen';
import useSessionVersionNotice from '../hooks/useSessionVersionNotice';
import { joinDot, kgByReps, unitLabel, weightFigure } from '../lib/format';

// FQ-3 (D96): rir defaults to NULL. The per-set RIR picker is permanently
// removed (D14/D19), so no set carries a genuine per-set effort rating, and
// the old `rir: 2` default stamped a fabricated one onto every logged set -
// which defeated the engine's own novice-overload guard. Per-set effort is
// unknown unless genuinely known; the progression engine now reads the
// SESSION-level difficulty rating instead (livePrescription.js's
// prevSessionDifficulty evidence input, ex-computeSetTargets').
const pv = redesignTokens;
// The parts of the page a tick does not change keep still while it is saved.
const LoggerTopBar = memoLatest(LoggerTopBarView);
const ExerciseHeader = memoLatest(ExerciseHeaderView);
const RestTimer = memoLatest(RestTimerPanel);
const DEFAULT_SET = { weight: '', reps: 8, setType: 'straight', notes: '', rir: null };

// C5-P15-01 (D96): a warm-up is not a record attempt, and must not be one
// either side of a comparison. Tolerates both the camelCase session shape
// and the snake_case rows getAllCompletedSetsForExercise returns.
const isWorkingSetRow = (s) => (s?.setType ?? s?.set_type ?? 'straight') !== 'warmup';
// Founder ruling 2026-10-09 (D220 addendum 28, 4a): a set's type shows on
// its row. The marker is the set number for a working set and a letter for
// every other type: W warm-up, D drop set (which never takes a number, so
// no number repeats), M myo-reps, R rest-pause, A AMRAP.
const SET_TYPE_MARKERS = Object.freeze({ warmup: 'W', dropset: 'D', myo_reps: 'M', rest_pause: 'R', amrap: 'A' });
// F is a working set marked to failure: a mark, not a type (lib/toFailure.js).
const markerForSet = (setType, number, toFailure = false) => (toFailure ? TO_FAILURE_MARKER : SET_TYPE_MARKERS[setType ?? 'straight'] ?? number);

// Founder device order 2026-08-17: the in-card coach line is RETIRED. The
// Campaign 20 Stage 11 provenance copy bank (PROVENANCE_COPY /
// provenanceLineFor) and the whole coach-line chain that fed the NowCard
// context slot (session-adjustment reason > readiness why > provenance >
// targetReason) rendered a permanent explanation inside the logging
// workspace ("Down a little today. Steady here."). The founder's ruling:
// the weight and reps prescription IS the intelligence; explanation is
// on-demand only. The on-demand surfaces remain: the session-adjustment
// sheet and the readiness sheet both still show their written why, and
// deload/block-finished state stays on the Recovery banner. Only the
// group-focus flash and the warm-up label (functional, not explanatory)
// still use the NowCard context line. Never re-add a standing coach
// explanation to the set card without a founder order.

// Founder fix (2026-07-10): "the next exercise button ... doesn't always
// happen, it goes on and adds more and more sets". Root cause: targetSets
// below used to be adjustedSetCount ALONE, which resolves to undefined
// whenever the current slot's routineExercise carries no set targets - a
// blank/freeform workout (HomeScreen "Just want to log? Start a blank
// workout", startWorkout(workout, [])) and ANY exercise added mid-session
// via the "+ Add exercise" picker both land here. (Since R12-3/R13-1 such
// slots DO carry a minted routineExercise {id} for the effects record's
// per-slot identity, but it has no recommendedSets, so this fallback
// fires exactly as it did when the field was null.)
// `undefined && workingLogged >= undefined` is always falsy, so
// targetComplete never becomes true and the target-reached bottom-bar swap
// (Next exercise / Finish workout) never fires for these slots - the entry
// card just keeps offering "Log set" forever, matching the founder's report.
// Fallback, in order: the session-adjusted target -> the routine row's own
// recommendedSets (defensive; already folded into the first) -> this
// constant, only when the slot truly has no plan data at all. 3 is not a new
// number: it is the exact fallback this file already uses when displaying a
// target with a missing recommendedSets (see the "Target: N sets" line and
// the info-sheet target line further down), so a freeform/ad-hoc exercise
// now gets the same target-reached behaviour, not a silently different one.
const DEFAULT_FREEFORM_TARGET_SETS = 3;
// The logger keyboard goes away by itself after this long with nothing typed
// or stepped (founder, 2026-10-15).
const LOGGER_IDLE_DISMISS_MS = 5000;

// RC-3 (D96, Review C): the superset walkthrough joins the same once-ever
// convention. It was gated on a per-mount ref only, so the four-step lesson
// fired up to twice per session, for ever - and assignSupersets excludes
// beginners, so its only audience was experienced lifters. First exposure
// keeps the full sheet; afterwards the StatusStrip's superset chip carries
// the announcement.
const SUPERSET_WALKTHROUGH_SEEN_KEY = '@volyume_seen_superset_walkthrough';

// Usability round one (2026-12-20, A3 / U-009): the OS notification prompt no longer fires by itself at the first rest,
// mid-workout and cold. While a rest runs and the phone has not been asked yet, ONE quiet line under the rest strip says
// what the alert is for and offers "Turn on alerts" (this is the only thing that raises the OS prompt) and "Not now".
// "Not now" is remembered as the epoch ms it was tapped, and the line stays away for 14 days.
const REST_ALERT_OFFER_DISMISSED_KEY = '@volyume_rest_alert_offer_dismissed_at';
const REST_ALERT_OFFER_QUIET_MS = 14 * 24 * 60 * 60 * 1000;

// B8: keep-awake tag so this screen's activate/deactivate can never release
// a keep-awake hold some other surface owns. Per-INSTANCE suffix because the
// screen is registered in the Today stack (HomeStack) today, and a second
// registration must stay safe: expo-keep-awake tags are a set, not ref-counted, with a shared tag, two
// mounted instances would trade one hold and blur ordering would decide who
// wins.
const KEEP_AWAKE_TAG = 'volyume-active-workout';
// D220 addendum 23: on iOS the keyboard step bar is the open well's input
// accessory, docked on the keyboard by the system (the house mechanism every
// numeric TextField uses), never placed by a measured keyboard height.
const LOGGER_BAR_ACCESSORY_ID = 'volyume-logger-keyboard-bar';
let keepAwakeSeq = 0;
const IS_JEST = typeof process !== 'undefined'
  && process.env
  && !!process.env.JEST_WORKER_ID;

// Barbell test for the warm-up ramp's empty-bar row, same custom-spelling
// caveat as above ('barbell' seeded, 'Barbell' custom).
const BARBELL_EQUIPMENT = /barbell/i;





// The rep-progression anchor and never-below-session-best seeding rules now
// live inside the resolver (src/lib/livePrescription.js, Campaign 20 Phase 2
// Stage 12 - getBestAnchorSet/prefillRepsForTarget retired, ideas merged per
// design §3). countProgressSets still lives in src/lib/workoutHelpers.js
// (COMP-001) so the screen, Live Activity and watch companion share the same
// counting rule, unit-tested off the screen.

// D43 S1: LoggedSetRow moved to src/components/workout/LoggedSetRow.js
// (imported above). Re-exported here so existing `import { LoggedSetRow }
// from '.../ActiveWorkoutScreen'` call sites keep working unchanged.

/**
 * Rebuild a slot's routineExercise for a swapped-in exercise. The slot owns
 * the prescription (D219 lane A4, design 4.12, founder R10: "the new
 * exercise should have the same sets and reps ideally so we don't misplace
 * load"): its planned set count AND its rep range stay, exactly as the plan
 * path carries them (database.updateRoutineExerciseExercise). Only the load
 * is cleared: the slot's routineExercise carries the OLD exercise's
 * startingWeight, and a swapped-in move with no history of its own would
 * prefill that number (Campaign 16 job 7). Rest follows the new exercise at
 * the call site, where the outgoing exercise is known (restAfterSwap).
 * Shared by the manual swap path and the capability effective view (D112 R2,
 * audit T2-03) so both substitution routes carry identical load semantics.
 */
function rebuildRoutineExerciseFor(newExercise, prevRoutineEx) {
  if (!prevRoutineEx) return null;
  return {
    ...prevRoutineEx,
    exerciseId: newExercise.id,
    exerciseName: newExercise.name,
    startingWeight: null,
  };
}

// The set table's column labels: the scroll's second child, which sticks under the pinned header.
const STICKY_COLUMNS = [1];

export default function ActiveWorkoutScreen({ navigation, route }) {
  // Use a shallow selector so every store mutation (rest timer ticks,
  // PR celebration flag flips, accessibility toggles) doesn't re-render
  // the 2000-line tree. Without this the rest timer alone fires
  // 300-600 re-renders per workout because tickRestTimer() ran every
  // second and store-touch was wholesale.
  //
  // Actions are stable function references inside Zustand so they don't
  // need to participate in the shallow compare, we still pull them
  // off the store via the selector.
  const store = useAppStore(useShallow(s => ({
    user: s.user,
    activeWorkout: s.activeWorkout,
    workoutExercises: s.workoutExercises,
    currentExerciseIndex: s.currentExerciseIndex,
    setCurrentExerciseIndex: s.setCurrentExerciseIndex,
    setWorkoutExercises: s.setWorkoutExercises,
    addExerciseToWorkout: s.addExerciseToWorkout,
    addSetToCurrentExercise: s.addSetToCurrentExercise,
    updateSetInCurrentExercise: s.updateSetInCurrentExercise,
    removeSetFromCurrentExercise: s.removeSetFromCurrentExercise,
    session: s.session,
    startRestTimer: s.startRestTimer,
    defaultRestSeconds: s.defaultRestSeconds,
    autoStartRestTimer: s.autoStartRestTimer,
    openRestViewAfterLog: s.openRestViewAfterLog,
    workoutPrefsLoaded: s.workoutPrefsLoaded,
    loadWorkoutPrefs: s.loadWorkoutPrefs,
    endWorkout: s.endWorkout,
    workoutStartTime: s.workoutStartTime,
    lastActivityAt: s.lastActivityAt,
    updateLastActivity: s.updateLastActivity,
    sessionAdjustments: s.sessionAdjustments,
    revertSessionAdjustment: s.revertSessionAdjustment,
    dismissReadinessTweak: s.dismissReadinessTweak,
    barWeight: s.barWeight,
    gymUnits: s.gymUnits,
  })));
  const {
    user, activeWorkout, workoutExercises, currentExerciseIndex,
    setCurrentExerciseIndex, addExerciseToWorkout, addSetToCurrentExercise,
    updateSetInCurrentExercise, removeSetFromCurrentExercise, session,
    startRestTimer: startRestTimerStore, defaultRestSeconds, autoStartRestTimer, openRestViewAfterLog, workoutPrefsLoaded, loadWorkoutPrefs,
    endWorkout, workoutStartTime,
    updateLastActivity, sessionAdjustments, revertSessionAdjustment, dismissReadinessTweak,
    barWeight, gymUnits,
  } = store;
  // LOC-1090 (F-174): the unit gym weights are TYPED and SHOWN in (kg unless the person chose Pounds under Settings > Units; never the body unit).
  // Everything stored, computed or synced stays kilograms; `currentSet.weight`, the edit value, the
  // sets, the records and the engine all hold kg text/numbers. The conversion happens at the edges of
  // the logger: the open well's text, the wells, the Last cells, the steps and the figures drawn.
  const entryUnit = gymUnitFor(gymUnits);
  // F-174: the logger's own `units` is the STORAGE unit (always kilograms, metres for distance), whatever the
  // person reads in: the store's gym unit may be pounds (the person's choice), and the logger converts through
  // entryUnit / loadLb at its edges instead. Engine, records and distance wording keep this value.
  const units = 'kg';
  // Growth telemetry: every rest timer start is counted for the session summary.
  const startRestTimer = (seconds) => {
    bumpSessionCount('rest_timer_uses', activeWorkout?.id);
    return startRestTimerStore(seconds);
  };
  const reduceMotion = useAppStore(s => s.accessibility?.reduceMotion);
  // Workout Settings > Keep screen awake (default on, absent counts as on).
  const keepScreenAwake = useAppStore(s => s.keepScreenAwake !== false);
  // D229: the Film action and the PR offer. usePhotoSuppression starts
  // suppressed and is true under calm mode, an open ED flag or any failed
  // read, so Film is hidden until BOTH reads confirm it may show (fail
  // closed). The Your videos door in the exercise's three dots is NOT gated by
  // it: a person's own videos are never withheld. clipFlow owns the count, the
  // primer and the Your videos sheet; this screen only renders them.
  const clipsSuppressed = usePhotoSuppression(user?.id);
  const clipFlow = useClipRecorder({ navigation, userId: user?.id, workoutId: activeWorkout?.id });
  // Addendum 13 (F): "Watch" on the saved-video toast brings the logger back
  // with the video named in its params; the videos sheet opens with it
  // playing, and the param is cleared so a later focus does not reopen it.
  const watchClipId = route?.params?.watchClipId ?? null;
  useEffect(() => {
    if (!watchClipId) return;
    navigation.setParams({ watchClipId: undefined });
    clipFlow.openClips({ playId: watchClipId });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [watchClipId]);
  // Single boolean selector (not the per-second remaining count): this flips
  // twice per rest, so it cannot re-introduce the per-tick re-render the
  // shallow selector above exists to prevent.
  const restTimerActive = useAppStore(s => s.restTimerActive);
  const barHeightRef = useRef(0);
  const handleBarLayout = useCallback((e) => {
    const h = Math.round(e?.nativeEvent?.layout?.height ?? 0);
    if (h < 0) return;
    barHeightRef.current = h;
    setBarHeight(h);
  }, []);
  // Drop assisted machine regressions from swap suggestions for anyone past
  // their first block. A true beginner keeps them. Unknown experience is treated
  // as non-beginner so an athlete is never offered a crutch.
  const isBeginner = useAppStore(s => s.userProfile?.experience) === 'beginner';

  // CP-10 stage 3 (theming FINAL batch): live theme (src/hooks/useTheme.js).
  // See buildLiveStyles' header comment (defined further down this
  // file, after the frozen `styles` block -- see the comment there for why).
  const t = useTheme();
  const live = buildLiveStyles(t);
  const pageSide = usePageSide();
  // D107-2/D109-2: the one visible surface this screen needs for a
  // constraints-read failure (the quiet avoided-pattern notice itself
  // degrades silently by simply not showing, which is correct - only the
  // read failure specifically needs a notice).
  const toast = useToast();

  const [currentSet, setCurrentSet] = useState({ ...DEFAULT_SET });
  // C5-P13-02 (D96): the weight/reps the entry was last SEEDED with, so
  // "is there unsaved work in here" can compare against the values the app
  // itself put there rather than against the module default. Written at
  // every programmatic seed below; never written when the user types, taps
  // a suggestion chip, or a saved draft is restored.
  const seededEntryRef = useRef({ weight: DEFAULT_SET.weight, reps: DEFAULT_SET.reps });
  const [prevSets, setPrevSets] = useState([]);
  const [allTimeSets, setAllTimeSets] = useState([]);
  // Founder device report 2026-08-22 (PRs "don't always show"): allTimeSets
  // is cleared to [] the instant the exercise changes and refilled two
  // awaited DB reads later. A set logged inside that window saw an EMPTY
  // history, so the record was silently skipped - and worse, the empty
  // prHistory took the first-lift branch, so a veteran's working set was
  // announced as "your starting point". An empty list and an unread list
  // are not the same thing, and this ref is what tells them apart.
  const historyLoadedRef = useRef(false);
  // D229 addendum 9: the exercise the history above was read for. The
  // exercise-change reset runs after the new exercise's first render, so on
  // that render historyLoadedRef still says loaded while allTimeSets and
  // loggedSets still hold the previous exercise's sets; the PR offer reads
  // all three, so it also asks whose history it is.
  const historyExerciseRef = useRef(null);
  // LOC-960 (D11): the personal-record reset floor for the focused exercise
  // (0 when none): the later of the all-exercises and the per-exercise marker.
  // It only chooses which past sets a record or the PR check compares against;
  // no logged set is touched. Re-read when the exercise changes and when the
  // screen regains focus, so a reset made on the exercise detail screen is
  // in force the moment the person returns to the workout.
  const recordsFloorRef = useRef(0);
  const [recordsFloorMs, setRecordsFloorMs] = useState(0);
  // CC33 D112 R6 (audit T2-28a): true only while a swap opened from the
  // "Work around this" sheet is in flight - the ONE surface whose meaning
  // is "this movement is a capability problem today", so its swap carries
  // cause 'constraint' even before any rule exists (the narrow override
  // ruled in recordExerciseSwap). Cleared on confirm and on every close.
  const workAroundSwapRef = useRef(false);
  const [loggedSets, setLoggedSets] = useState([]);
  // Edit/delete an already-logged set mid-session (Hevy parity). `editingSet`
  // is the logged-set object being edited (null when the sheet is closed);
  // `editValue` is the SetEntry value object the sheet binds to.
  const [editingSet, setEditingSet] = useState(null);
  const [editValue, setEditValueState] = useState(null);
  // The latest value, readable before the next render: a save asked for in the same moment as a change (a step, then
  // Finish) must store the change, not the figure the last render held.
  const editValueRef = useRef(null);
  const setEditValue = useCallback((next) => {
    editValueRef.current = typeof next === 'function' ? next(editValueRef.current) : next;
    setEditValueState(editValueRef.current);
  }, []);
  // Flashes the SetEntry card border amber for ~700ms after a successful
  // Log set, so the tap is acknowledged visibly. Resets via a tracked
  // timeout so cycling exercises mid-flash doesn't leave it stuck on.
  // D44: superset/giant-set group-driven focus changes (the alternation jump
  // AND the round-return) previously moved the screen with zero cue - no
  // haptic distinct from the ordinary set-logged tick, no announcement, no
  // visible sign (founder report: "seems to swap exercise when there's still
  // a set to do at times without saying anything"). This transient message
  // drives a brief banner naming the destination exercise, cleared via a
  // tracked timeout the same way the auto-advance timer is.
  const [groupFocusMessage, setGroupFocusMessage] = useState(null);
  const groupFocusTimeoutRef = useRef(null);
  // Founder device report 2026-08-23 ("it's oddly saying I only had 1 PR
  // when I had about 10"): the session's records live in the store with the
  // rest of the session, not in this screen's state. The logger is built to
  // be left and returned to (ActiveSessionMiniBar navigates back into it)
  // and is rebuilt from scratch after a process kill, so screen state meant
  // the whole list was emptied the first time the user stepped out of it
  // and the summary counted only what came after.
  const detectedPRs = useAppStore(s => s.sessionPRs);
  const setDetectedPRs = useAppStore(s => s.setSessionPRs);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [showExercisePicker, setShowExercisePicker] = useState(false);
  // CL-6.1 (founder decision: prepare-not-commit). Past the target, "Log
  // another set" ARMS one more set (the entry card is already prefilled
  // with the last values) and the bottom bar returns to Log set; the
  // commit happens on that confirm, never on the arm tap. Disarms after
  // the set logs or when the exercise changes.
  const [extraSetArmed, setExtraSetArmed] = useState(false);
  // D228 item 9: "Use last session" (the exercise's More sheet). Holds the id
  // of the exercise whose pending sets follow last session's numbers by
  // position; null otherwise. Never logs anything.
  const [useLastRunId, setUseLastRunId] = useState(null);
  // Founder ruling 2026-10-09 (D220 addendum 28, 2a): Add set BEFORE the
  // target is met adds a pending row to this session's target for the
  // exercise (it did nothing visible until the target was met). Founder
  // request 2026-10-17: Remove set takes one away again. The adjustment is
  // kept PER EXERCISE id for as long as this screen is mounted (a map, not a
  // single number reset on every exercise change), so returning to an
  // exercise finds its rows as it left them. Positive = added, negative =
  // removed; targetSets below clamps the result.
  const [targetAdjustments, setTargetAdjustments] = useState({});
  const restoredRef = useRef(0); // how many times "Full workout" was used
  useEffect(() => {
    setExtraSetArmed(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentExerciseIndex, loggedSets.length]);
  // Phase 2B ACTIVE-SET STABILITY (screenshot failure 1): once three or more
  // sets are logged, the earlier ones collapse behind one constant-height
  // line and only the MOST RECENT completed set stays expanded above the
  // active row - so logging more work never pushes the inputs farther down
  // the page. Tap the line to expand (edit/delete lives on the expanded
  // rows); collapses again on every exercise change.
  // Stage B (D220): the fold now lives inside SetTable (12-BUILD-SPEC section
  // 6), which re-collapses on every exercise change because the table remounts
  // with the active section. The keypad and the row sheet are stage B and C
  // state: which well of the next row is open (`entryField`), which well of a
  // logged row is being edited (`editField`, paired with editingSet), whether
  // the phone keyboard was asked for instead of the pad (one edit at a time,
  // never sticky, so there is no way to lose the pad), the digits typed into
  // a time field (`timeBuffer`, timeEntry.js), and the row whose sheet is
  // open. `entryReplaceRef` is the select-all-on-focus rule: the first key
  // after a well opens replaces its value, the keys after it append.
  const [entryField, setEntryField] = useState(null);
  const [editField, setEditField] = useState(null);
  const [rowSheet, setRowSheet] = useState(null);
  // The in-session record is feedback, not a line of the page (LOC-1016, L2:
  // the approved frame draws nothing under the set table; the earning row
  // carries its own "Personal best" marker and the toast names the set). The
  // haptic, the announcement and the toast fire HERE, the moment the record is
  // earned, whatever exercise the next render shows (a superset's log jumps to
  // the partner; the feedback must not wait for the return).
  // D229 addendum 9, item 2 (Share): the toast carries the "Share" action when
  // a video of that set is saved, paired by the one rule (prVideoFor), and the
  // action opens the PR card with that video in place. Hidden under calm mode
  // or an open ED flag (only an explicit false from usePhotoSuppression shows
  // it, fail closed). The screen's current exercise, clips and verdict are read
  // from shareCtxRef, which every render refreshes (it is set below, once the
  // exercise is known), so the callback reads them as they are when it fires.
  const shareCtxRef = useRef(null);
  // One interaction, one haptic: set true when a record's own feedback fires,
  // so the plain set-logged tick for that same interaction is skipped.
  const recordNotedRef = useRef(false);
  const noteRecord = useCallback((record) => {
    if (!record) return;
    celebrateRecord(record, { reduceMotion: !!reduceMotion });
    recordNotedRef.current = true;
    const ctx = shareCtxRef.current;
    const ex = ctx?.exercise;
    const clip = ctx && ctx.suppressed === false && record.type !== 'first_lift' && ex?.id
      ? (prVideoFor(ctx.clips, [{ ...record, exerciseId: ex.id, exerciseName: ex.name }])?.clip ?? null)
      : null;
    // Opens the share screen on the PR card for this record with its video in
    // place. No sessionData (the session is not finished), so the PR card is
    // the card; nothing is posted anywhere by this. The session list keeps one
    // PR per exercise, the most significant, so this exercise's entry in the
    // list handed over is this record: the share screen's own pairing
    // (clipMatchesPR over prList) then lands on the record the video is of.
    const share = clip ? () => {
      const live = shareCtxRef.current;
      if (!live?.workoutId) return;
      // `displayUnits` is the logger's wording only; the share card and Community get the plain kilogram record.
      const { displayUnits: _wording, records: _all, ...plainRecord } = record;
      const prData = { ...plainRecord, exerciseId: ex.id, exerciseName: ex.name, units: live.units, setId: record.setId, setNumber: record.setNumber };
      const prList = [prData, ...(live.detectedPRs || []).filter((p) => p?.exerciseId !== ex.id)];
      live.navigation.navigate('ShareCard', { workoutId: live.workoutId, prData, prList, clipId: clip.id, units: live.units });
    } : null;
    // LOC-1100 (owner: one record, one signal): the card's signal for a record is the earning row's "Personal best"
    // marker, which stays and opens Records at that record. The toast would say the same thing a second time, so it
    // is shown ONLY when it carries something the row cannot: the "Share" action for a saved video of that set.
    // (Not for a first lift, not under calm mode: toastRecord's own rules.) The haptic and the announcement above
    // are feedback, not a line of the page, and stay.
    if (share) toastRecord(record, (message, options) => toast.show(message, options), { label: CLIP_STRINGS.prShareAction, a11y: CLIP_STRINGS.prShareA11y, onPress: share });
  }, [reduceMotion, toast]);
  // Stage D (D220): the rest length behind a section header's timer well.
  // `restOverrides` is this session's chosen length per exercise id (so a
  // freeform slot with no plan row can still be changed); a plan row is
  // also written so the length holds from now on. `showRestLengthFor` is
  // the index of the exercise whose sheet is open. `tickAllRemainingRef`
  // counts the sets the double check still has to log.
  const [restOverrides, setRestOverrides] = useState({});
  const [showRestLengthFor, setShowRestLengthFor] = useState(null);
  const tickAllRemainingRef = useRef(0);
  // Stage D (D220, 12-BUILD-SPEC section 2b): the history and records sheet
  // behind the active section's history well and its bests line.
  // 'add' opens the picker to append an exercise; 'swap' opens it to replace the
  // current one. Lets the Swap sheet fall through to the full library and the
  // custom-exercise form when the ranked suggestions aren't what the user wants.
  const [pickerMode, setPickerMode] = useState('add');
  const [noteText, setNoteText] = useState('');
  // R3 rebuild: the coach context line is closable plain info (founder
  // ruling 2026-07-12). Dismissal is per exercise for this session; the
  // adjustment CONTROLS (restore plan / dismiss tweak) stay in the exercise
  // info sheet, so closing the line hides words, never a decision. The old
  // showNoteInput latch is gone with the corner pencil - NowCard owns the
  // note row's own expand/collapse.
  // Superset notification, tracks which group IDs the user has already
  // seen the "heads up, paired exercises" modal for in this workout. We
  // show it once per pair so the user can grab both stations before
  // starting. Set, not array, for O(1) membership checks.
  const acknowledgedSupersetsRef = useRef(new Set());
  const supersetWalkthroughSeenRef = useRef(false);
  const [supersetHeadsUp, setSupersetHeadsUp] = useState(null);
  // shape: { groupId, memberNames: string[] } | null (2+ members: pair or giant set)
  const [saving, setSaving] = useState(false);
  // Finish-time duration check (brief section 7): the offer shown, and the resolver of the choice.
  const [durationOffer, setDurationOffer] = useState(null);
  const durationChoiceRef = useRef(null);
  // Finish-time structure prompt (brief section 6): the offer shown, and the resolver of the choice.
  const [structureOffer, setStructureOffer] = useState(null);
  const structureChoiceRef = useRef(null);
  // Myo-rep / rest-pause cluster in progress. null when not clustering.
  // shape: { setType, weight, reps: [activation, mini1, ...] }
  const [cluster, setCluster] = useState(null);
  const [clusterReps, setClusterReps] = useState('');
  // Exercise IDs the user has turned per-side logging on for. unilateralExercises, below, adds the default.
  const [unilateralOn, setUnilateralOn] = useState(() => new Set());
  // The ones they have made a choice about, so a no is told from never having chosen.
  const [unilateralAsked, setUnilateralAsked] = useState(() => new Set());
  const [unilateralPrefsLoaded, setUnilateralPrefsLoaded] = useState(false);
  // D-founder unilateral reversal (2026-07-11, founder device verdict): the
  // original D9 build asked the user to type an INDEPENDENT rep count for
  // the second side, which the founder ruled ED-adverse - it normalises
  // training one side harder than the other. A unilateral set now
  // prescribes the SAME reps for both sides; this state only GUIDES the
  // user through completing them - side one, a rest-class-governed pause
  // (lib/unilateral.js perSideRestPlan, unchanged), side two - and the
  // pair still commits as ONE workout_sets row (finishPerSide below), same
  // one-row storage invariant as before. null when no guided per-side set
  // is in progress.
  // shape: { setType, weight, reps, phase: 'side1' | 'side2' }
  const [perSide, setPerSide] = useState(null);
  // Campaign 20 Phase 2: setTargets/computeSetTargets are retired as the
  // screen's prescription authority (src/lib/livePrescription.js owns it
  // now, see packetBase/packet/prescriptions below). targetReason itself
  // retired with the in-card coach line (founder device order 2026-08-17);
  // deload/block-finished state stays on the Recovery banner.
  // packetBase: the bounded evidence pass's raw inputs (exercise,
  // prescription band, up to 3 comparable history sessions, senior
  // recovery facts), assembled ONCE per exercise load in loadHistory.
  // Re-resolution after each logged set and on every readiness change is
  // then purely in-memory (assembleEvidencePacket is pure) - see the
  // `packet`/`prescriptions` derivations below and handleCompleteSet.
  const [packetBase, setPacketBase] = useState(null);
  // Law G (design section 9.4): a logged working set whose weight/reps
  // differ from what was PRESENTED counts as a deliberate choice for the
  // rest of this exercise today. Reset on exercise change (loadHistory) and
  // implicitly on session end (the screen unmounts when the workout ends).
  const [overrideLoad, setOverrideLoad] = useState(null);
  const [overrideReps, setOverrideReps] = useState(null);
  // The prescription actually shown for the NEXT entry, tracked so
  // handleCompleteSet can detect a user override against what was
  // genuinely presented (not re-derived after the fact).
  const presentedPrescriptionRef = useRef(null);
  // Why each lift opened where it did, for the summary's "Ask for feedback" (lib/askForFeedback).
  const openingDecisionsRef = useRef({});
  const [showSetTypePicker, setShowSetTypePicker] = useState(false);
  const [showOverflow, setShowOverflow] = useState(false);
  // D32 (2026-07-10, campaign item 20): the purpose-built reorder sheet
  // (whole-workout drag), opened from the existing overflow menu. NO in-view
  // drag on this screen -- the single-exercise focus view stays untouched;
  // see the sheet's own render block further down for the rationale.
  // Logger rebuild stage A (D220): the toolbar's Rest and Notes tools open
  // the full rest view and the session note. The note is `workouts.notes`,
  // the same column the summary screen reads and writes, seeded from the
  // row on mount so a restored session shows the note it already has.
  const [showRestSheet, setShowRestSheet] = useState(false);
  const [showWhyTarget, setShowWhyTarget] = useState(false);
  const [showNotesSheet, setShowNotesSheet] = useState(false);
  // The kept exercise note's sheet: { id, note } of the exercise it was opened on, or null.
  const [exerciseNoteFor, setExerciseNoteFor] = useState(null);
  // LOC-863: the three sheets that hold what the approved layout takes off the main table.
  const [showLeaveSheet, setShowLeaveSheet] = useState(false);
  const [showExercisesSheet, setShowExercisesSheet] = useState(false);
  const [sessionNote, setSessionNote] = useState('');
  // The session title follows the summary's own rule (shareSessionName): the
  // routine's name, else the first exercises. A workout row carries no name
  // of its own (createWorkout writes none), so the routine row is read once.
  const [routineTitle, setRoutineTitle] = useState(null);
  useEffect(() => {
    const id = activeWorkout?.id;
    if (!id) return undefined;
    let cancelled = false;
    getWorkoutById(id)
      .then((w) => { if (!cancelled) setSessionNote(typeof w?.notes === 'string' ? w.notes : ''); })
      .catch(() => {}); // best effort: a missing note reads as none
    const routineId = activeWorkout?.routineId ?? null;
    if (routineId) {
      getRoutineById(routineId)
        .then((r) => { if (!cancelled) setRoutineTitle(r?.name ?? null); })
        .catch(() => {}); // best effort: no routine name falls back to the exercises
    } else {
      setRoutineTitle(null);
    }
    return () => { cancelled = true; };
  }, [activeWorkout?.id, activeWorkout?.routineId]);
  // One-off: this saved workout was updated by an earlier session. Restoring from here is offered only before any
  // set is logged, and changes the saved workout alone: the running session is never rebuilt under the lifter.
  const versionNotice = useSessionVersionNotice({
    userId: user?.id,
    routineId: activeWorkout?.routineId ?? null,
    routineName: routineTitle,
    hasLoggedSet: loggedSets.length > 0 || workoutExercises.some((e) => (e?.sets?.length ?? 0) > 0),
    canRestore: () => {
      const live = useAppStore.getState();
      return live.activeWorkout?.id === activeWorkout?.id && !(live.workoutExercises ?? []).some((e) => (e?.sets?.length ?? 0) > 0);
    },
  });
  const sessionTitle = (() => {
    const names = workoutExercises.map((e) => e?.exercise?.name).filter(Boolean);
    if (routineTitle && routineTitle.trim()) return routineTitle.trim();
    return names.length ? shareSessionName(null, names) : 'Workout';
  })();
  // D35: edge auto-scroll for the Exercises sheet's own scroll area (its drag-to-reorder list).
  const reorderSheetScroll = useDragAutoScrollBridge();
  // B8 gym basics: the warm-up helper opens ONLY from the exercise overflow menu,
  // pull, never push (the recorded no-auto-suggest decision below stands).
  // The working weight the ramp is built from. Tapping a ramp row
  // overwrites the entry with the warm-up weight, so without this anchor a
  // reopened ramp would recompute from the WARM-UP weight and collapse
  // ("no ramp needed"), losing the typed working weight entirely on a
  // first-time exercise (Wave 4 review finding). Anchored on first open
  // while the entry holds a working (non-warm-up) weight; cleared on
  // exercise change and whenever the entry shows a working weight again.
  const rampAnchorRef = useRef(null);
  // Founder decision 2026-10-19 (B8 overturned, option b): "Add warm-up
  // sets" on a compound exercise's card lines up the whole ramp as warm-up
  // rows ahead of the working sets, each logged by its own tick. Nothing is
  // logged for the user. { exerciseId, rows: [{ weight, reps }] still to
  // come after the entry, resume: the working entry to restore after the
  // last warm-up }. Cleared on exercise change and on any working set.
  const [warmupQueue, setWarmupQueue] = useState(null);
  const [showStaleModal, setShowStaleModal] = useState(false);
  const [showSwapModal, setShowSwapModal] = useState(false);
  const [swapCandidates, setSwapCandidates] = useState([]);
  // Every other exercise, for the sheet's second section: { exercises, equipment, why } (why: the plan's reason against one).
  const [swapLibrary, setSwapLibrary] = useState(null);
  // T2-08 (D112 R5, closes audit T2-08): how many structurally-valid
  // candidates the capability lane alone narrowed out of the ranked list
  // just built, so the sheet can say so instead of silently narrowing.
  const [swapNarrowedCount, setSwapNarrowedCount] = useState(0);
  // EL-11 (docs/exercise-library-expansion-2026-09-05/05-DECISIONS.md): when
  // this routine's plan carries a style:<pool> tag, swapStylePoolKey names
  // it and the sheet restricts candidates to the pool by default.
  // swapStyleShowAll is the explicit per-open relaxation ("Show all
  // exercises"); it resets to false every time the sheet is (re)opened.
  const [swapStylePoolKey, setSwapStylePoolKey] = useState(null);
  const [swapStyleShowAll, setSwapStyleShowAll] = useState(false);
  // Register D227 (spec F1): true while the sheet shows an AUTHORED plan's
  // closed list (that exercise's listed substitutions only): the sheet then
  // offers no way out to the full library.
  const [swapClosedList, setSwapClosedList] = useState(false);
  // Review fix 4: true when the plan's kind or facts could not be read, so no swap is offered.
  const [swapUnavailable, setSwapUnavailable] = useState(false);
  // Brief section 6 / decision 2: a swap in a workout is for this workout only;
  // the finish prompt (RoutineStructureSheet) is where it can become permanent.
  // swapPlanFactsRef holds the plan's facts (version 2 only), read when the
  // sheet opens, for the focus allowance on the slot's carried set count.
  // LOC-860 (F-179): the weight a swapped-in exercise starts from when it has
  // no history of its own: { exerciseId, weight }.
  const swapCarryRef = useRef(null);
  // F-180 (LOC-860): the numbers the lifter confirmed with the first tap, and where.
  const confirmedSuggestionRef = useRef(null);
  // One touch, one set (lib/setTickGuard.js): the touch of the tick being saved, the touch that logged the last set, and
  // the list of sets that one was added to (a press still holding that list is from before the set was on screen).
  const tickTouchRef = useRef(null);
  const loggedTouchRef = useRef(null);
  const loggedFromRef = useRef(null);
  // Whether the last set was logged from the keyboard's bar (Skip then goes on to the next weight box).
  const typedLogRef = useRef(false);
  function touchRepeats(touch) {
    return isRepeatTouch(loggedTouchRef.current, touch)
      || (completeSetInFlightRef.current && isRepeatTouch(tickTouchRef.current, touch));
  }
  function refuseCheck(touch) {
    if (completeSetInFlightRef.current || touchRepeats(touch)) return true;
    tickTouchRef.current = touch;
    return false;
  }
  // What a tick owes but the next set does not wait for: it runs on the frame after the rows have been drawn, and at once
  // when the phone was put away in the meantime, since a hidden app draws no frames and the rest would not start.
  function afterTickDrawn(work) {
    const run = () => {
      if (!useAppStore.getState().activeWorkout) return;
      try { work(); } catch (e) { logError('ActiveWorkout.postSave', e, { workoutId: activeWorkout?.id, exerciseId: exercise?.id }); }
    };
    if (AppState.currentState === 'active') requestAnimationFrame(run); else run();
  }
  const swapPlanFactsRef = useRef(null);
  // D222 phase 7 (R75): the open swap sheet's structure-plan filter, or null.
  const swapStructureFilterRef = useRef(null);
  // D107-2: exercise-intent state kept at screen scope (not just inside
  // handleOpenSwap's local read) so the logger can show a quiet notice when
  // the CURRENT exercise's movement pattern is being avoided - "never
  // silently rewritten": nothing here changes the plan, it only surfaces
  // the fact with a Swap shortcut.
  const [intentState, setIntentState] = useState(null);
  const [timeCrunchActive, setTimeCrunchActive] = useState(false);
  const [timeCrunchMsg, setTimeCrunchMsg] = useState('');
  const [shortChoices, setShortChoices] = useState(null); // "Short on time", opened from More
  const [preCrunchSnapshot, setPreCrunchSnapshot] = useState(null);
  // The rest choices as they were before Time Crunch cut them, so Undo
  // restores the rest as well as the exercises (pre-build review 2026-10-09).
  const [preCrunchRestOverrides, setPreCrunchRestOverrides] = useState(null);
  // COMP-013: a starter session is a one-tap 15-minute subset of Day 1, applied
  // once at session start. It reuses the time-crunch machinery (snapshot +
  // revert) but caps sets and exercise count via the starter options.
  const [starterActive, setStarterActive] = useState(false);
  const starterAppliedRef = useRef(false);
  const [isDeloadWeek, setIsDeloadWeek] = useState(false);
  // Stage 1 (2026-08-09): a finished block clamps to its deload row, so
  // isDeloadWeek alone would claim a live "Recovery week" for ever. The
  // targets legitimately hold at that row's volume; only the copy changes.
  const [blockFinished, setBlockFinished] = useState(false);
  // The C5-P13-01 session-header effort line ("This week: stop N short of
  // failure") was removed on the founder device order of 2026-08-17 - the
  // prescription carries the intelligence; the RIR gloss stays available
  // from Home's readiness chip surface.
  const [deloadDismissed, setDeloadDismissed] = useState(false);
  // C18 recovery visibility: the resolved state and the prescription changes
  // that are genuinely true of THIS session.
  const [recoveryState, setRecoveryState] = useState(null);
  const [recoveryDifferences, setRecoveryDifferences] = useState([]);
  // C18 progression: the required sessions for the athlete's active programme
  // week, so an ended-early resolution names the right instance.
  const [programmePosition, setProgrammePosition] = useState(null);
  const progressionBlockId = programmePosition?.blockId ?? null;
  // B2 (Wave-3 review): the session-wide dismissal of the readiness tweak
  // lives ON the active workout (store action dismissReadinessTweak) so it
  // survives screen remounts and the WK-1 crash restore, the a11y copy
  // promises "Applies to the whole session" and now means it.
  const readinessDismissed = !!activeWorkout?.readinessDismissed;
  // FQ-4 (D96): exerciseId -> this week's allocated working-set base, from
  // the persisted planned_muscle_volume rows. Null until resolved (or when
  // the session has no mesocycle week / no rows), in which case every
  // consumer falls back to the routine's static counts.
  const [weeklyAllocation, setWeeklyAllocation] = useState(null);
  // D219: true when that allocation came from prescribe() for a plan the new
  // planner built. The outline then shows the same served count for every
  // exercise, not only the current one (design 4.9, one number everywhere).
  const [planServedV2, setPlanServedV2] = useState(false);
  // Register D227 lane B (spec H8): the authored plan's optional exercise
  // ids for this session in this week (the machine shoulder press on Day 2 in
  // Growth), offered first in the Add exercise picker; empty otherwise.
  const [planOptional, setPlanOptional] = useState([]);
  const planOptionalIds = useMemo(() => planOptional.map((o) => o.exerciseId), [planOptional]);
  useEffect(() => {
    let cancelled = false;
    const allocationRead = getSessionWeeklyAllocation({ workout: activeWorkout, exercises: workoutExercises });
    allocationRead
      .then(({ allocation, v2 }) => {
        if (cancelled) return;
        setWeeklyAllocation(allocation);
        setPlanServedV2(!!v2);
      })
      .catch(() => {});
    // D227 H8: the same read names the plan's optional exercise, if any.
    allocationRead
      .then(({ planContext, authoredWeek }) => {
        if (cancelled) return;
        setPlanOptional(authoredOptionalFor(planContext?.facts, {
          routineId: activeWorkout?.routineId ?? null, phase: authoredWeek?.phase ?? null,
        }));
      })
      .catch(() => {});
    return () => { cancelled = true; };
  // The allocation depends only on the workout's week and the exercise list
  // identity, both fixed for the life of a session.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeWorkout?.id]);
  // Ghost pre-fill bookkeeping. The value itself is no longer rendered (the
  // ghost chip went in COMP-001; the muted input colour carries the state),
  // but the setter still arms/clears the pre-fill in loadHistory/onChange.
  const [_ghostSet, setGhostSet] = useState(null);
  const [nextTimeNotes, setNextTimeNotes] = useState([]);  // "next time" coaching notes for this routine
  // EP-15/UI-06 (Codex end-user-polish audit): a long "next time" note was
  // silently clamped to 4 lines with no way to read the rest. Tracks which
  // notes (by id) the user has expanded to their full text on this screen.
  const [expandedNoteIds, setExpandedNoteIds] = useState(() => new Set());
  // Cluster counter for myo-reps / rest-pause: 0 = activation set, 1+ = mini-set N+1
  const sessionSetsRef = useRef([]);   // tracks sets in this session, used for PR detection
  const pendingRemovalRef = useRef(null); // a removed exercise inside its Undo window (see handleRemoveExercise)
  const warmupHintSeenRef = useRef(false); // show one-liner warmup note only on first warmup of this session
  const finishingRef = useRef(false); // gates handleFinishWorkout so a rapid double-tap can't double-finish
  // D221 3a: the session start. Tell Community once per workout id; the helper
  // acts only with a profile, the switch on and the gate clear. Best effort.
  const presenceStartedRef = useRef(null);
  useEffect(() => {
    if (!activeWorkout?.id || !user?.id || presenceStartedRef.current === activeWorkout.id) return;
    presenceStartedRef.current = activeWorkout.id;
    // eslint-disable-next-line global-require
    require('../lib/community').announceTraining(user.id, true).catch(() => {});
  }, [activeWorkout?.id, user?.id]);
  const shownNoteIdsRef = useRef(new Set()); // note IDs already shown in this session
  // D32 (2026-07-10, campaign item 20): workoutExercises entries carry no
  // stable id of their own AS ENTRIES (since rounds 11-13 every slot's
  // routineExercise carries a minted id, but this key predates that and
  // keys the entry object, not the slot), so
  // the reorder sheet's DragReorderList needs SOME per-entry key. Object
  // identity is stable across a reorder (the array is only ever reshuffled,
  // never cloned per-entry, except where an entry is genuinely replaced --
  // e.g. a swap -- which correctly earns a fresh key). A WeakMap lazily
  // assigns one string id per entry object the first time it's seen.
  const workoutExerciseKeysRef = useRef(new WeakMap());
  const workoutExerciseKeySeqRef = useRef(0);
  function keyForWorkoutExercise(entry) {
    const map = workoutExerciseKeysRef.current;
    if (!map.has(entry)) {
      workoutExerciseKeySeqRef.current += 1;
      map.set(entry, `wx-${workoutExerciseKeySeqRef.current}`);
    }
    return map.get(entry);
  }

  const scrollRef = useRef(null);
  const insets = useSafeAreaInsets();
  // R2 (remediation 2026-07-11): this is the ONE screen that relies on raw
  // insets.bottom for its bottom bar (the tab bar hides here, so nothing
  // else absorbs the system inset). Expo SDK 54 Android is always
  // edge-to-edge, so a reported bottom inset of 0 on Android is always a
  // misreport (first-frame provider gap, OEM quirk) - never a real "no
  // system bar". Floor it at 48 (3-button nav height) so the Log set bar
  // can never render under the navigation buttons; devices that report
  // real insets are untouched.
  const safeBottom = insets.bottom > 0 ? insets.bottom : (Platform.OS === 'android' ? 48 : 0);
  const timerRef = useRef(null);

  // B8 (audit 05 §B8): keep the screen awake while the logger is FOCUSED,
  // the phone sits propped on the bench between sets and must not sleep
  // mid-session. Focus-scoped, not mount-scoped: this screen stays mounted
  // in the Train stack while the user browses another tab mid-session, and
  // the display shouldn't be pinned on for that. Android drops the
  // underlying window flag automatically when the app backgrounds, so no
  // AppState wiring is needed. Both calls are best-effort: a device that
  // refuses the flag must never crash the logger.
  const keepAwakeTagRef = useRef(null);
  if (keepAwakeTagRef.current === null) {
    keepAwakeSeq += 1;
    keepAwakeTagRef.current = `${KEEP_AWAKE_TAG}-${keepAwakeSeq}`;
  }
  useFocusEffect(
    useCallback(() => {
      // Off in Workout Settings: never activate. Wait for the stored
      // preference to load so an off switch is not briefly overridden.
      if (!keepScreenAwake || !workoutPrefsLoaded) return undefined;
      const tag = keepAwakeTagRef.current;
      activateKeepAwakeAsync(tag).catch(() => {});
      return () => {
        try {
          Promise.resolve(deactivateKeepAwake(tag)).catch(() => {});
        } catch (_) { /* best-effort */ }
      };
    }, [keepScreenAwake, workoutPrefsLoaded])
  );

  // A ramp anchored to one exercise means nothing for the next.
  useEffect(() => {
    rampAnchorRef.current = null;
    setWarmupQueue(null);
  }, [currentExerciseIndex]);


  const currentEntry = workoutExercises[currentExerciseIndex];
  const exercise = currentEntry?.exercise;
  const { note: keptNote, save: saveKeptNote } = useExerciseNote(user?.id, exercise?.id);
  shareCtxRef.current = { exercise, clips: clipFlow.clips, suppressed: clipsSuppressed, workoutId: activeWorkout?.id, units, detectedPRs, navigation };
  const routineExercise = currentEntry?.routineExercise;
  // EL-7/EL-9 (docs/exercise-library-expansion-2026-09-05/05-DECISIONS.md):
  // circuit membership is a property of the ROUTINE's stored prescription
  // (built in the manual builder), never created or mutated live - unlike
  // an ordinary superset pairing, which handleTogglePair can create
  // mid-session. loadCharacter is read defensively: the column is owned by
  // a separate campaign lane and may be null/absent.
  const isCircuitGroup = routineExercise?.groupKind === 'circuit';
  const exerciseLoadCharacter = exercise?.loadCharacter ?? exercise?.load_character ?? null;
  const isBallisticExercise = exerciseLoadCharacter === 'ballistic';
  // The evidence class a set logged RIGHT NOW on this exercise would carry.
  const currentEvidenceClass = isCircuitGroup && isBallisticExercise ? 'circuit_ballistic'
    : isCircuitGroup ? 'circuit'
    : isBallisticExercise ? 'ballistic'
    : null;
  // "Last" means no exercise AFTER this one still counts: handleNextExercise
  // skips _timeCrunchSkipped slots, so a trailing time-crunched exercise must
  // not make the second-to-last slot offer a Next button that would no-op --
  // it gets the Finish offer instead (product ruling 2026-07-10, closing the
  // gap the next-exercise landing surfaced).
  const isLastExercise = !workoutExercises.some(
    (entry, i) => i > currentExerciseIndex && !entry?._timeCrunchSkipped,
  );

  // CC29 (section 14 step 3): the APPLIED effective view, computed once
  // per fresh session at serve time. Substituted rows carry the quiet
  // temporary marker; omitted rows drop with a durable effects entry. The
  // BASE plan rows are untouched (this rewrites only the in-session list),
  // a resumed session with logged sets is never rewritten, and any
  // failure serves the base session unchanged.
  const effectiveAppliedRef = useRef(null);
  // T2-06 (D112 R5, closes audit T2-06): the session-level "unusually
  // reduced" signal - how many rows this serve-time pass dropped outright
  // (omitted, never substituted). Reset only when a genuinely NEW session
  // starts, never on the re-run this same effect causes by writing
  // workoutExercises itself (that would erase the count the instant after
  // setting it).
  const [omittedSessionCount, setOmittedSessionCount] = useState(0);
  useEffect(() => {
    setOmittedSessionCount(0);
  }, [activeWorkout?.id]);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        if (!user?.id || !activeWorkout?.id) return;
        if (effectiveAppliedRef.current === activeWorkout.id) return;
        // D112 R4 (closes audit T2-04): an empty session is APPLIED
        // (vacuously) - without marking it, the effect re-fired when the
        // first manually added exercise landed and substituted over the
        // user's own pick. The effective view shapes what the app serves
        // at session start, never what the user adds afterwards.
        if (!workoutExercises.length) { effectiveAppliedRef.current = activeWorkout.id; return; }
        const anyLogged = workoutExercises.some((e) => slotAllSets(e).length > 0);
        if (anyLogged) { effectiveAppliedRef.current = activeWorkout.id; return; }
        if (workoutExercises.some((e) => e?._capabilityTemp)) { effectiveAppliedRef.current = activeWorkout.id; return; }
        // eslint-disable-next-line global-require
        const { applyEffectiveViewToSession } = require('../lib/sessionEffective');
        // _userAdded rides into the row so the effective view can serve the
        // user's own additions untouched (D112 R4; survives relaunch too).
        const baseRows = workoutExercises.map((e) => (e?.exercise
          ? (e._userAdded ? { ...e.exercise, _userAdded: true } : e.exercise)
          : e));
        // R10-1: each slot's stable planned-row id rides beside the rows,
        // so the effects record can tell two slots of one exercise apart.
        const rowIds = workoutExercises.map((e) => e?.routineExercise?.id ?? null);
        const res = await applyEffectiveViewToSession(user.id, activeWorkout.id, baseRows, { rowIds });
        if (cancelled) return;
        effectiveAppliedRef.current = activeWorkout.id;
        if (res.untouched) return; // nothing applied
        // T2-06: applyEffectiveViewToSession drops an OMITTED row from the
        // returned list entirely (a SUBSTITUTED row is still pushed, 1 for
        // 1) - so the shortfall against baseRows.length is exactly the
        // omitted count. The one case this misses (every row blocked) is
        // the module's own fail-safe: it answers untouched (already
        // bailed above), which is the correct call there too - a session
        // can never be served empty.
        const omitted = baseRows.length - res.served.length;
        if (omitted > 0) setOmittedSessionCount(omitted);
        // Round 3 (R3-4, superseding R2-7's claimed-index scan): the
        // module now RETURNS each served row's base index, so no id
        // reconstruction happens here at all - the one place duplicate
        // exercise ids and omission holes could cross wires (a relaunch
        // once replaced a _userAdded entry with the plan row the app had
        // just omitted) no longer exists.
        const servedEntries = res.served.map((row, k) => {
          const idx = res.baseIndexes[k];
          const original = (idx >= 0 && idx < workoutExercises.length) ? workoutExercises[idx] : null;
          if (row._capabilityTemp) {
            return {
              ...(original ?? {}),
              exercise: { ...row, _capabilityTemp: undefined },
              // D112 R2 (closes audit T2-03): the slot's routineExercise
              // carries the EXCLUDED exercise's startingWeight and rep
              // band; rebuilt here from the substitute's own defaults,
              // exactly as the manual swap path rebuilds it.
              routineExercise: rebuildRoutineExerciseFor(row, original?.routineExercise),
              _capabilityTemp: row._capabilityTemp,
              sets: [],
            };
          }
          return original ?? { exercise: row, sets: [] };
        });
        useAppStore.getState().setWorkoutExercises(servedEntries);
      } catch (_e) { /* the base session stands */ }
    })();
    return () => { cancelled = true; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, activeWorkout?.id, workoutExercises.length]);

  // D107-2: reload the intent state whenever the exercise on screen changes,
  // so the "avoiding this movement pattern" notice below is checked against
  // the exercise actually being logged, not a stale one from a previous
  // slot. Best-effort and additive: a failure simply means no notice shows,
  // never that logging is affected.
  //
  // Round 14 (R14-2): reload on FOCUS too. The round-13 B5 ruling exists
  // for a rule captured mid-session through "Work around this" - which
  // navigates to Injuries and limitations and back - yet this state only ever
  // reloaded on exercise change or swap-sheet open, so the freshly
  // captured rule stayed invisible on the very row it was captured from
  // (the class R6-2 closed on RoutineDetailScreen). Same burst-window
  // discipline as B3: a focus within 800ms of the dep-triggered load is
  // its own echo. A sequence guard replaces the cancelled flag so an
  // older read landing late never overwrites a newer one.
  const intentLoadSeqRef = useRef(0);
  const intentLoadAtRef = useRef(0);
  const reloadIntentState = useCallback(() => {
    if (!user?.id) { setIntentState(null); return; }
    const seq = ++intentLoadSeqRef.current;
    getActiveBlock(user.id)
      .then(block => loadExerciseIntentState(user.id, { activeMesocycleId: block?.id ?? null }))
      .then(state => { if (seq === intentLoadSeqRef.current) setIntentState(state); })
      // Round 16 (R16-4, deleting round 15's false rationale): this
      // state is USER-scoped, not slot-scoped - loadExerciseIntentState
      // takes no exercise, and the per-slot clearing lives in
      // resolvedExercise, a different state with its own rule. So a
      // failed refresh keeps the last real state on EVERY trigger
      // (mount, exercise change, focus): a stale-but-true state beats
      // an erased one, which silently removed the constraint notice,
      // side-carve note and avoided-pattern chip. Only a missing user
      // clears (above). The one rejection source here is
      // getActiveBlock; loadExerciseIntentState cannot reject.
      .catch(() => {});
  }, [user?.id]);
  useEffect(() => {
    intentLoadAtRef.current = Date.now();
    reloadIntentState();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reloadIntentState, exercise?.id]);
  useEffect(() => {
    const unsub = navigation.addListener('focus', () => {
      if (Date.now() - intentLoadAtRef.current < 800) return;
      reloadIntentState();
    });
    return unsub;
  }, [navigation, reloadIntentState]);

  // CC33 adversarial review F1: the entry's own exercise object comes
  // from getRoutineExercisesWithDetails and carries NO demand columns,
  // so judging it read every axis as null - every capability question
  // below answered UNKNOWN for every planned row. Resolve the full
  // library row for JUDGEMENT only (display keeps the entry's object).
  //
  // Round 2 (R2-6): the first fix held the PREVIOUS slot's row across an
  // exercise change, so for a render pass the notices spoke about the
  // wrong movement, and the mount pass judged the demandless entry row
  // then flipped its own answer. The resolve is now stamped with the id
  // it was read for and adopted only while it matches, and until it
  // matches judgedExercise is null - the derivations below then say
  // NOTHING for that pass rather than something wrong. A resolve that
  // finds no row (an unresolved FK) adopts the partial entry, which
  // lands in the unknown lane and drives nothing automatic.
  const [resolvedExercise, setResolvedExercise] = useState(null); // { id, row|null }
  useEffect(() => {
    let cancelled = false;
    setResolvedExercise(null);
    if (!exercise?.id) return undefined;
    // eslint-disable-next-line global-require
    const { getExerciseById } = require('../lib/database');
    getExerciseById(exercise.id)
      .then((row) => { if (!cancelled) setResolvedExercise({ id: exercise.id, row: row ?? null }); })
      .catch(() => { if (!cancelled) setResolvedExercise({ id: exercise.id, row: null }); });
    return () => { cancelled = true; };
  }, [exercise?.id]);
  const judgedExercise = (exercise?.id && resolvedExercise?.id === exercise.id)
    ? (resolvedExercise.row ?? exercise)
    : null;

  // D107-2: is the exercise on screen right now under a movement-pattern
  // avoidance? Computed here (not inline in the StatusStrip builder below)
  // so both the notice chip and its accessibility label read the same facts.
  const patternAvoidFamily = exercise ? movementFamilyOf(exercise) : null;
  const patternAvoidTarget = patternAvoidFamily ? familyTargetKey(patternAvoidFamily) : null;
  const patternAvoidRow = (intentState && patternAvoidTarget) ? intentFor(intentState, patternAvoidTarget) : null;
  const patternAvoidActive = !!(patternAvoidFamily && intentState && isFamilyBlocked(intentState, patternAvoidFamily));
  const patternAvoidLabel = patternAvoidFamily ? (familyLabel(patternAvoidFamily) ?? patternAvoidFamily) : null;
  const patternAvoidCopy = (() => {
    if (!patternAvoidActive || !patternAvoidRow) return null;
    if (patternAvoidRow.kind === EXERCISE_INTENT.PATTERN_AVOID && patternAvoidRow.expiresAtMs) {
      const until = new Date(patternAvoidRow.expiresAtMs).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
      return `Avoiding ${patternAvoidLabel} until ${until}`;
    }
    if (patternAvoidRow.kind === EXERCISE_INTENT.AVOIDED_BLOCK) return `Avoiding ${patternAvoidLabel} for this block`;
    return `Avoiding ${patternAvoidLabel}`;
  })();

  // CC29 (section 17, RT2-1): the constraint notice, EPISODE-role only -
  // a baseline-shaped session is simply the user's session and carries no
  // furniture. One quiet line on the sanctioned status strip, with the
  // existing Swap shortcut; section 33.16's budget (one mention per
  // surface) holds because this is the strip's single constraint item.
  const constraintConflicts = (() => {
    if (!judgedExercise || !intentState?.capability || intentState.capability.empty) return [];
    try {
      // eslint-disable-next-line global-require
      const { episodeConflicts } = require('../lib/capability/effective');
      return episodeConflicts(intentState.capability, judgedExercise);
    } catch (_e) { return []; }
  })();
  // True when this movement is available only because a sided rule was
  // carved (the model answers, not this screen). Read-only. Judged on the
  // resolved row (F1): on the partial row every demand read null and this
  // could never answer true, so the side-carve note never fired.
  const carvedForOneSide = (() => {
    if (!judgedExercise || !intentState?.capability || intentState.capability.empty) return false;
    try {
      // eslint-disable-next-line global-require
      const { isSideCarvedAvailable } = require('../lib/capability/resolve');
      return isSideCarvedAvailable(intentState.capability, judgedExercise);
    } catch (_e) { return false; }
  })();
  // Round 8 (R8-1): the BOTH-SIDES prompt suppression consumes its own
  // answer, never carvedForOneSide. The round-7 union correctly turned
  // the carve OFF when both sides are restricted - which made
  // carvedForOneSide false for exactly that state, and the "do the same
  // reps on each side" proposal fired where it is MOST wrong: both
  // sides ruled out, not one. This asks the weaker question - does any
  // sided rule bear on this movement at all - so the prompt stays
  // suppressed whichever way the carve resolves. This gate answers
  // false on a failed or empty read - fine for a READER of it, and
  // the note's gate does the same - but that is exactly why the ask
  // effect holds on capabilityKnown BEFORE consulting it (round 18,
  // R18-1): under D129 ruling 1 a rendered notice may stay silent on
  // an unreadable input while an ACTION must wait, so the round-8
  // analogy between this gate and the note's held only for readers.
  const sidedRuleBearsOnThis = (() => {
    if (!judgedExercise || !intentState?.capability || intentState.capability.empty) return false;
    try {
      // eslint-disable-next-line global-require
      const { sidedRuleTouches } = require('../lib/capability/resolve');
      return sidedRuleTouches(intentState.capability, judgedExercise);
    } catch (_e) { return false; }
  })();

  // Which exercises log one side at a time (owner's ruling, 24 Dec 2026; reverses D9's "suggest, user confirms"). One the
  // library marks as done one side at a time logs that way from the start, with no question. The person's own choice from
  // the exercise menu wins in both directions and is remembered: `unilateralOn` holds a yes, `unilateralAsked` that they
  // chose at all. The default waits until the app KNOWS there is no one-sided limit on this movement (D120, D129, D130):
  // an unread capability or exercise row leaves it off. The person's own exercises start off, with the same switch.
  const unilateralExercises = useMemo(() => {
    const id = exercise?.id;
    if (!id || unilateralOn.has(id)) return unilateralOn;
    const row = resolvedExercise?.id === id ? resolvedExercise.row : null;
    let known = false;
    try {
      // eslint-disable-next-line global-require
      known = !!intentState && require('../lib/capability/resolve').capabilityKnown(intentState.capability);
    } catch (_e) { known = false; }
    return perSideByDefault({ row, chosen: !unilateralPrefsLoaded || unilateralAsked.has(id), capabilityKnown: known, sidedRule: sidedRuleBearsOnThis })
      ? new Set([...unilateralOn, id]) : unilateralOn;
  }, [exercise?.id, unilateralOn, unilateralAsked, unilateralPrefsLoaded, resolvedExercise, intentState, sidedRuleBearsOnThis]);

  // D112 R1 amendment to RT2-1 (closes audit T1-03's visible half): a
  // baseline-shaped plan is simply the user's plan and carries no marker,
  // but a plan row that CONTRADICTS the user's permanent rules is never
  // silently served as fine. The quiet note below marks it until the user
  // resolves it - the plan rewrite, a swap here, or an allowance.
  const baselineConflictsList = (() => {
    if (!judgedExercise || !intentState?.capability || intentState.capability.empty) return [];
    try {
      // eslint-disable-next-line global-require
      const { baselineConflicts } = require('../lib/capability/effective');
      return baselineConflicts(intentState.capability, judgedExercise);
    } catch (_e) { return []; }
  })();

  const constraintNotice = (() => {
    // CC33 adversarial review F4 (+ round 3 R3-3): an UNKNOWN conflict
    // must never be spoken as a fact - the held claim included, since
    // "you're holding your plan as-is FOR THIS" asserts the hold covers
    // this row. Rounds 13-15 then corrected the BRANCH ORDER three
    // times, one branch per round (marker vs new conflicts; held vs
    // marker; held vs baseline), so round 15 extracted the selection
    // into constraintNoticeKind (capability/effective.js) - one pure,
    // DRIVEN ranking instead of an inline chain whose truth table only
    // a fresh review could see. This block now only words each kind.
    // eslint-disable-next-line global-require
    const { constraintNoticeKind } = require('../lib/capability/effective');
    const { kind, drivingEpisode, definiteBaseline, unknowns } = constraintNoticeKind({
      hasMarker: !!currentEntry?._capabilityTemp?.fromName,
      episodeConflicts: constraintConflicts,
      baselineConflicts: baselineConflictsList,
    });
    if (kind === 'marker') {
      return { kind: 'episode', copy: `Temporarily in for ${currentEntry._capabilityTemp.fromName} while your change lasts` };
    }
    // D112 R8 (section 25): a PURE held state says so instead of
    // claiming Volyume is working around anything - the user asked it
    // to wait, and the quiet line reflects their own instruction back.
    // Purity is the helper's ruling (round 15): no marker (the line
    // would deny a change Volyume made) and no definite baseline
    // conflict (the actionable truth outranks a rule driving nothing).
    if (kind === 'held') {
      return { kind: 'held', copy: 'You are holding your plan as it is for this. Volyume changes nothing until you say so.' };
    }
    if (kind === 'episode') {
      // Natural coach-language order (2026-08-21): name what the conflict
      // is about when the rules give it a short honest name. Named from
      // the DRIVING rules alone (round 15): naming a held co-driver
      // claimed the hold covered this row. Round 16 (R16-3): a sided
      // rule whose axis is union-blocked phrases UNSIDED - naming one
      // side stated a fact the movement may contradict and attributed
      // the whole union to that side's lane (the R8-4 class, closed at
      // the picker in round 8 and found again here; one shared answer
      // now, sidedUnionShape).
      try {
        // eslint-disable-next-line global-require
        const { subjectPhrase, sidedUnionShape } = require('../lib/capability/phrase');
        const capForPhrase = intentState?.capability ?? null;
        const named = subjectPhrase(drivingEpisode
          .filter(c => c.ruleKind !== 'exercise')
          .map(c => (sidedUnionShape(c, capForPhrase) ? { ...c, laterality: null } : c)), {});
        // Round 6 (R6-4): state the conflict, offer the action - a
        // workaround-in-progress claim was false on the dominant path.
        if (named) return { kind: 'episode', copy: `This one involves ${named}, which sits outside your temporary change. Swap it when you are ready.` };
      } catch (_e) { /* fall through to the generic line */ }
      // Round 5 (Q-1): the generic line asserts no adaptation - the app
      // is adapting nothing further on a row showing this notice.
      return { kind: 'episode', copy: "This one sits outside your temporary change. Swap it when you are ready." };
    }
    if (kind === 'baseline') {
      try {
        // eslint-disable-next-line global-require
        const { subjectPhrase, sidedUnionShape } = require('../lib/capability/phrase');
        // R16-3 applies here too: a sided baseline rule in a closed
        // union phrases unsided.
        const capForPhrase = intentState?.capability ?? null;
        const named = subjectPhrase(definiteBaseline
          .filter(c => c.ruleKind !== 'exercise')
          .map(c => (sidedUnionShape(c, capForPhrase) ? { ...c, laterality: null } : c)), {});
        if (named) return { kind: 'baseline', copy: `This one involves ${named}, which clashes with an injury or limitation you have set. Swap it when you are ready.` };
      } catch (_e) { /* fall through to the generic line */ }
      return { kind: 'baseline', copy: "This one clashes with an injury or limitation you have set. Swap it when you are ready." };
    }
    if (kind === 'unknown') {
      try {
        // eslint-disable-next-line global-require
        const { subjectPhrase } = require('../lib/capability/phrase');
        // Round 17 (Q4, C7): the third named branch joins the other two -
        // a sided rule in a closed union phrases unsided here as well,
        // so no branch of this notice can name one side of a union.
        // eslint-disable-next-line global-require
        const { sidedUnionShape: unionShape } = require('../lib/capability/phrase');
        const capUnk = intentState?.capability ?? null;
        const named = subjectPhrase(unknowns
          .filter(c => c.ruleKind !== 'exercise')
          .map(c => (unionShape(c, capUnk) ? { ...c, laterality: null } : c)), {});
        if (named) return { kind: 'unknown', copy: `Volyume does not know yet whether this involves ${named}, so it stays as planned.` };
      } catch (_e) { /* fall through to the generic line */ }
      return { kind: 'unknown', copy: 'Volyume could not check this against your limitations yet, so it stays as planned.' };
    }
    return null;
  })();
  const constraintNoticeCopy = constraintNotice?.copy ?? null;

  // CC33 D112 R4 (closes audit T2-11): the preselect handed to How you
  // train when "Work around this" notes a temporary change - built from
  // whatever is actually driving THIS exercise's conflict right now
  // (episode outranks baseline, same precedence constraintNotice uses
  // above), or this exercise itself when nothing is driving one yet - the
  // ordinary case, since the sheet is offered before any rule exists.
  // Exercise names, never ids: HowYouTrainScreen resolves an exercise-kind
  // preselect against the library by name (TrainingConsiderationsScreen.js
  // is the contract this mirrors).
  const workAroundPreselect = (() => {
    if (!exercise) return null;
    // Round 15 naming note: this list deliberately includes held and
    // unknown rows (the preselect describes what BEARS on the row; the
    // user confirms), unlike constraintNoticeKind's drivingEpisode -
    // renamed so the two "driving" ideas cannot be read as one.
    const prefillConflicts = constraintConflicts.length ? constraintConflicts : baselineConflictsList;
    // Round 2 (R2-8): DEFINITE conflicts only pre-fill an axis. An
    // unknown one would pre-answer the add flow with a movement fact the
    // app has not established - the user still confirms, but the app
    // must not put the answer in their mouth. Unknown-driven rows fall
    // to the exercise-kind preselect, naming only the movement itself.
    const demandRule = prefillConflicts.find((c) => c.ruleKind === 'demand' && !c.unknown);
    if (demandRule) return { kind: 'demand', axes: [demandRule.ruleValue] };
    return exercise.name ? { kind: 'exercise', exerciseNames: [exercise.name] } : null;
  })();

  // COMP-015: this session's adjustment for the current exercise, if any. A
  // reverted one is ignored. A nonzero setDelta changes the working-set
  // target everywhere recommendedSets drives the session (orientation row,
  // target line, persistent notification); a hold (delta 0) carries only a
  // coaching line.
  const sessionAdjustment = exercise?.id
    ? (sessionAdjustments || []).find(a => a.exerciseId === exercise.id && !a.reverted) ?? null
    : null;
  // FQ-4 (D96): the session's working-set BASE is the week's persisted
  // volume allocation (the routine's static count scaled to this week's
  // planned_muscle_volume for the muscle) - the wire that makes an applied
  // coach change, the weekly ramp and the recovery week's per-muscle
  // reductions actually reach the next session. Null allocation (no
  // mesocycle, no rows, read failure) falls back to the routine's static
  // count, byte-identical to the pre-wiring behaviour. A session adjustment
  // (±1) already composes with the allocated base upstream
  // (sessionAdjustments feeds the allocator's output in as plannedSets).
  const ownSets = currentEntry?._ownSets ? routineExercise?.recommendedSets ?? null : null; // a swap's split (swapInList)
  const comp015SetCount = (sessionAdjustment && sessionAdjustment.setDelta !== 0)
    ? sessionAdjustment.adjustedSets
    : (weeklyAllocation?.[exercise?.id] ?? routineExercise?.recommendedSets);

  // B2: readiness-informed, downward-only tweak from the intent-sheet answer
  // OR an active C18 re-entry ease decision (lib/reEntryEaseState.js via the
  // store's applyReEntryEaseIfPending, stamped as activeWorkout.reEntryEaseApplied).
  // Pure rule table (lib/sessionAdjustments.js); a presented suggestion applied
  // to this session's TARGET display only. The stored plan and logged sets are
  // never touched, and the user can dismiss it for the whole session (the
  // SAME dismissal, whichever source drove it). Silent on deload weeks,
  // matching COMP-015's R0 (deload owns the session) - the re-entry
  // amendment leaves every existing structural authority senior.
  //
  // resolveSessionEasingTweak never stacks the two: at most one downward step
  // is ever produced.
  // Once dismissed ("Use planned targets instead") there is no tweak at all: the engine eases the
  // weights from this object itself, so leaving it set kept them eased after the lifter said no.
  const reEntryEaseActive = !isDeloadWeek && !readinessDismissed && !!activeWorkout?.reEntryEaseApplied;
  const readinessTweak = !isDeloadWeek && !readinessDismissed
    ? resolveSessionEasingTweak({
      intent: activeWorkout?.preWorkoutIntent ?? null,
      chips: { sleepQuality: activeWorkout?.sleepQuality, energyScore: activeWorkout?.energyScore },
      reEntryEaseActive,
    })
    : null;
  const readinessReduces = !!readinessTweak?.reduces && !readinessDismissed;

  // COMP-015 and the readiness tweak never stack: the LOWER set target wins,
  // so the combined surface can only ever move DOWN from the plan (a COMP-015
  // add is superseded on a below-par day; two drops never double-count).
  const readinessSetCount = readinessReduces
    // FQ-4: the readiness trim starts from the same allocated base as every
    // other session surface, so the two layers compose on one number.
    ? applyReadinessToSets(weeklyAllocation?.[exercise?.id] ?? routineExercise?.recommendedSets ?? addedSetCount(currentEntry), readinessTweak)
    : null;
  // "Short on time" is a ceiling over all of it (shortCap): it never adds a set and never stacks with an easing.
  const adjustedSetCount = shortCap(ownSets != null ? ownSets : (Number.isFinite(readinessSetCount) && Number.isFinite(comp015SetCount))
    ? Math.min(comp015SetCount, readinessSetCount)
    : (Number.isFinite(readinessSetCount) ? readinessSetCount : (comp015SetCount ?? addedSetCount(currentEntry))), currentEntry);

  // Campaign 20 Phase 2, Stage 3/4 (design section 9.1, 9.3): the live
  // evidence packet, rebuilt PURELY IN MEMORY every render from the bounded
  // evidence pass (packetBase, fetched once per exercise load in
  // loadHistory) plus whatever has changed since - today's logged sets
  // (loggedSets, live), a user override (Law G) and the current senior
  // readiness/re-entry context. No I/O here: assembleEvidencePacket is a
  // pure function. CRITICAL DOUBLE-TRIM GUARD: the resolver applies the
  // readiness load trim INTERNALLY (senior.readinessTweak, step 7 of its
  // precedence pipeline) - applyReadinessToTargets must never run again
  // over resolver-derived values, so displaySetTargets is retired outright,
  // not merely renamed.
  // Every weight the app puts in a box or suggests is one this kit can be set to (loadableKg). A distance is metres, not a load.
  function loadOptsFor(ex) {
    return {
      equipment: ex?.equipmentCategory ?? ex?.equipment_category ?? ex?.equipment ?? null,
      barKg: barKgFor(barWeight, entryUnit),
      unit: entryUnit,
      assisted: (ex?.loadSemantics ?? ex?.load_semantics) === 'assisted',
    };
  }
  function loadableFor(ex, kg) {
    return (ex?.exerciseType || 'weight_reps') === 'weight_reps' ? loadableKg(kg, loadOptsFor(ex)) : kg;
  }
  // The coach's answer as the boxes show it; the engine's own decision is not touched.
  function targetFor(evidence, position, today) {
    const rx = resolveSetPrescription(evidence, position);
    return loadablePrescription(rx, { ...loadOptsFor(exercise), atMost: !!evidence?.senior?.isDeload || evidence?.authored?.phase === 'reduction' }, today);
  }
  // Last workout's set as an entry.
  function lastEntryFor(lc, noWeight, fallbackReps) {
    const entry = lastSessionEntry(lc, noWeight, fallbackReps);
    return noWeight ? entry : { ...entry, weight: String(loadableFor(exercise, entry.weight)) };
  }
  const packet = useMemo(() => {
    if (!packetBase) return null;
    return assembleEvidencePacket({
      exercise: packetBase.exercise,
      prescription: packetBase.prescription,
      senior: {
        isDeload: packetBase.senior.isDeload,
        deloadTargets: packetBase.senior.deloadTargets,
        blockFinished: packetBase.senior.blockFinished,
        layoffDays: packetBase.senior.layoffDays,
        readinessTweak,
        reEntryEaseActive,
        readinessReductionActive: readinessReduces && !readinessDismissed,
      },
      rawHistory: packetBase.rawHistory,
      rawToday: loggedSets,
      overrideLoad,
      overrideReps,
      now: Date.now(),
      authored: packetBase.authored ?? null,
    });
  }, [packetBase, loggedSets, overrideLoad, overrideReps, readinessTweak, reEntryEaseActive, readinessReduces, readinessDismissed]);

  // G2 / item 17: why the opening suggestion is lower than last time
  // (layoff, consecutive miss). Shown ONLY in the Exercise info sheet, never
  // on the set card (founder order 2026-08-17).
  const prescriptionReason = useMemo(
    () => (packet ? prescriptionReasonCopy(explainPrescription(packet), entryUnit) : null),
    [packet, entryUnit],
  );

  // The Wave-3 readinessDrivesTarget seniority flag retired with the
  // in-card coach line it ordered (founder device order 2026-08-17).
  // Honest restore copy: dismissing the easing returns to the coach's
  // session target, which may include a COMP-015 change to the plan.
  const readinessRestoreLabel = (Number.isFinite(comp015SetCount)
    && Number.isFinite(routineExercise?.recommendedSets)
    && comp015SetCount !== routineExercise.recommendedSets)
    ? "Use your coach's targets instead"
    : 'Use planned targets instead';

  // COMP-015: coverage telemetry, fire once per exercise when its adjustment
  // line first becomes visible. muscle + direction + reasonCode only, no PII.
  const shownAdjRef = useRef(new Set());
  // Hydrate the device-local workout prefs (default rest, auto-start) once so a
  // session uses the user's saved default even if App.js bootstrap didn't run
  // them. Defaults (90s, auto-start on) preserve prior behaviour until loaded.
  useEffect(() => {
    if (!workoutPrefsLoaded) loadWorkoutPrefs();
  }, [workoutPrefsLoaded, loadWorkoutPrefs]);
  // Ready: the live workout is in the store and the device prefs are read.
  useScreenReady('ActiveWorkout', !!activeWorkout && workoutPrefsLoaded);

  useEffect(() => {
    if (!sessionAdjustment?.show || !exercise?.id) return;
    if (shownAdjRef.current.has(exercise.id)) return;
    shownAdjRef.current.add(exercise.id);
    try {
      // eslint-disable-next-line global-require
      const { track } = require('../lib/engineTelemetry');
      track(user?.id, 'session_adjustment_shown', {
        muscle: sessionAdjustment.muscle,
        direction: sessionAdjustment.setDelta < 0 ? 'drop' : sessionAdjustment.setDelta > 0 ? 'add' : 'hold',
        reasonCode: sessionAdjustment.reasonCode,
      })?.catch?.(() => {});
    } catch (_) { /* telemetry best-effort */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionAdjustment?.show, exercise?.id]);

  // Superset / giant-set grouping: entries sharing a supersetGroupId are one
  // unit. A pair is the two-member case; a giant set (campaign item 21) has 3+.
  const currentSGI = workoutExercises[currentExerciseIndex]?.supersetGroupId ?? null;
  const nextSGI = workoutExercises[currentExerciseIndex + 1]?.supersetGroupId ?? null;
  const isPairedWithNext = currentSGI != null && currentSGI === nextSGI;
  // Every member of the current group, in session order (for the heads-up).
  const groupMemberNames = currentSGI != null
    ? workoutExercises.filter(e => e.supersetGroupId === currentSGI).map(e => e.exercise?.name ?? '')
    : [];
  // The OTHER members (all of them, for a giant set), in session order.
  const partnerNames = currentSGI != null
    ? workoutExercises
        .filter((e, i) => i !== currentExerciseIndex && e.supersetGroupId === currentSGI)
        .map(e => e.exercise?.name ?? '')
        .filter(Boolean)
    : [];
  // First partner: kept for the truthiness gates that guard the chip/modal.
  const pairedExerciseName = partnerNames[0] ?? '';
  // British-English list join ("A", "A and B", "A, B and C"), no Oxford comma.
  const partnerNamesText = partnerNames.length <= 1
    ? (partnerNames[0] ?? '')
    : `${partnerNames.slice(0, -1).join(', ')} and ${partnerNames[partnerNames.length - 1]}`;

  // Logger redesign phase 2 (single-CTA state machine): the explicit
  // SECONDARY extra-set action. Arms extraSetArmed (CL-6.1 prepare-not-
  // commit: the commit still happens on the Log set tap that follows) and
  // cancels any running auto-advance countdown, returning the bar's single
  // primary to "Log set". This replaces the old "tap the ever-present
  // primary past target" path - past target the primary IS the advance now.
  // Add set (+1) and Remove set (-1) both move THIS exercise's target in the
  // per-exercise map; the clamp on targetSets and canRemovePendingSet keep it
  // from ever dropping below the sets already logged plus the next row.
  function adjustTargetSets(delta) {
    adjustTargetSetsFor(exercise?.id, delta);
  }
  // By exercise id, so an Undo that arrives after the lifter has jumped to another exercise still puts the set back on
  // the exercise it was taken from.
  function adjustTargetSetsFor(id, delta) {
    if (id == null) return;
    setTargetAdjustments((m) => ({ ...m, [id]: (m[id] ?? 0) + delta }));
  }

  function armExtraSet() {
    hapticsVocab.selection();
    if (!targetComplete) { adjustTargetSets(+1); return; }
    // A set the lifter took off earlier (Remove set lowered the target to what is logged): Add set raises the target
    // again, so the row is a planned one and the count reads true. Otherwise it is an extra past the plan, as before.
    if ((targetAdjustments[exercise?.id] ?? 0) < 0) { adjustTargetSets(+1); return; }
    setExtraSetArmed(true);
  }

  // Slice 2 (2026-12-18): Delete on a row still to come, from the swipe or the row sheet. Pending rows are a COUNT, not
  // objects: only the next row holds typed values (currentSet), and every later row is drawn from the prescription for
  // its position, so removing any of them is simply the target minus one and nothing typed has to move. A row that
  // exists only because Add set armed it past the target is disarmed instead. Toast with Undo; the Undo closes over the
  // exercise id, so it still works after a jump. Nothing here logs, advances or finishes anything.
  function removePendingRow() {
    const id = exercise?.id;
    if (id == null) return;
    const name = exercise?.name ?? 'this exercise';
    if (targetComplete && extraSetArmed) {
      hapticsVocab.selection();
      setExtraSetArmed(false);
      try { AccessibilityInfo.announceForAccessibility('Set removed'); } catch (_) { /* best-effort */ }
      toast.show('Set removed', { key: `set-remove-${id}`, variant: 'undo', action: { label: 'Undo', onPress: () => setExtraSetArmed(true) } });
      return;
    }
    const state = removeSetState(targetSets, workingLogged);
    if (!state.enabled) {
      toast.show(state.reason, { key: `set-remove-refused-${id}`, variant: 'info' });
      return;
    }
    hapticsVocab.selection();
    const restores = restoredRef.current;
    adjustTargetSetsFor(id, -1);
    try { AccessibilityInfo.announceForAccessibility(`One set removed from ${name}.`); } catch (_) { /* best-effort */ }
    toast.show('Set removed', {
      key: `set-remove-${id}`,
      variant: 'undo',
      action: {
        label: 'Undo',
        onPress: () => {
          hapticsVocab.selection();
          if (restoredRef.current === restores) adjustTargetSetsFor(id, +1); // "Full workout" since then already gave it back
        },
      },
    });
  }

  // "Mark as not done": the logged set leaves the log (the delete path, with its Undo) and its weight and reps wait in the
  // next row to log again. Weight is kg text, as handleUseHistorySet writes it.
  function markLoggedNotDone(set) {
    if (!set?.id) return;
    const noWeight = setTableKind === 'reps_only' || setTableKind === 'duration';
    const weight = noWeight ? '' : String(set.weight ?? '');
    const reps = set.actualReps ?? set.reps ?? '';
    const type = set.setType ?? set.set_type ?? 'straight';
    handleDeleteSetWithUndo(set, 'marked as not done');
    setCurrentSet((cs) => ({ ...cs, weight, reps, setType: type, ...toFailureFields(isToFailure(set)), isGhost: false }));
    confirmedSuggestionRef.current = { key: `${exercise?.id ?? ''}|${Math.max(0, loggedSets.length - 1)}`, weight, reps };
  }

  // Logger redesign phase 2: tap on a workout-list row = JUMP ONLY.
  // Permanent law (founder, phase 1 contract): JUMPING != REORDERING !=
  // SKIPPING. Nothing is marked skipped, no order changes, no programme
  // state moves; the backstop effect above cancels any armed auto-advance
  // on the index change.
  // Stage A (D220): after the index changes, the active section is laid out
  // at a new y; its wrapper's onLayout reports it and, when a scroll is
  // pending, scrolls the sheet there. The timeout is the fallback for a
  // layout that does not change (same y as before), with the last measured
  // y. Both the jump and the advance call this.
  const activeSectionYRef = useRef(0);
  const pendingSectionScrollRef = useRef(null);
  // The table's y inside the active section and each row's y inside the
  // table, so the row being typed into can be scrolled above the keypad.
  const tableYRef = useRef(0);
  const rowYRef = useRef({});
  const scrollViewportRef = useRef(0);
  const scrollOffsetRef = useRef(0);
  const captionBoxRef = useRef(null);
  const footerBoxRef = useRef(null); // Add set and Log remaining, under the caption
  const warmupBoxRef = useRef(null); // the Smart warm-up card, in the active section
  const stripBoxRef = useRef(null); // the chips row, in the active section
  const [barHeight, setBarHeight] = useState(0);
  // On mount (a restore after a kill included) the sheet opens on the
  // active section, not on the title.
  const firstLayoutScrollRef = useRef(true);
  function scrollToActiveSection(animated) {
    pendingSectionScrollRef.current = { animated: !!animated };
    setTimeout(() => {
      if (!pendingSectionScrollRef.current) return;
      pendingSectionScrollRef.current = null;
      scrollRef.current?.scrollTo({ y: Math.max(0, activeSectionYRef.current), animated: !!animated });
    }, 120);
  }
  function handleActiveSectionLayout(e) {
    const y = e?.nativeEvent?.layout?.y;
    if (typeof y !== 'number') return;
    activeSectionYRef.current = y;
    if (firstLayoutScrollRef.current) {
      firstLayoutScrollRef.current = false;
      if (currentExerciseIndex > 0) pendingSectionScrollRef.current = { animated: false };
    }
    const pending = pendingSectionScrollRef.current;
    if (pending) {
      pendingSectionScrollRef.current = null;
      scrollRef.current?.scrollTo({ y: Math.max(0, y), animated: pending.animated });
    }
    setTimeout(revealCaption, 400); // after any scroll above has landed, so the two never undo each other
  }

  // The exercise's More sheet, opened from the toolbar's More cell; the tap is audited as before.
  function handleOpenOverflow() {
    audit('workout.overflow.open', { exerciseId: exercise?.id });
    setShowOverflow(true);
  }
  // LOC-960 (D1, D4): Guide, History and Records are one full-screen detail pushed over this screen, which stays
  // mounted (so the entered values, scroll, completed sets and the rest timer's end timestamp are untouched). The
  // toolbar's Guide, History and Records cells, a set row's Last figure and its personal best marker come through here.
  function openExerciseDetail(tab, focus = null) {
    Keyboard.dismiss();
    if (!exercise?.id) return;
    navigation.navigate('WorkoutExerciseDetail', {
      exerciseId: exercise.id,
      exerciseName: exercise.name,
      tab,
      focus,
    });
  }
  // The "Personal best" row's tap (LOC-960 D4, ruled onto the row in LOC-1070): Records, with the record this set
  // earned highlighted and named. Only plain fields travel in the route params. A first lift is not a record.
  function openRecordRow(r) {
    const plain = (x) => ({ type: x.type, weight: x.weight ?? null, reps: x.reps ?? null, value: x.value ?? null, previousValue: x.previousValue ?? null, units: x.units || 'kg', displayUnits: loadLb ? 'lbs' : null, label: x.label ?? null });
    // Every record the set broke travels, not only the one the row's marker is drawn for (LOC-1167).
    openExerciseDetail('records', {
      record: { ...plain(r), records: (Array.isArray(r.records) && r.records.length > 0 ? r.records : [r]).map(plain) },
    });
  }
  // A LAST value opens the exact session it came from (its workout id, never just "the latest"), at the set the
  // cell itself shows: its own index, so a cell carried from an earlier row names the set it carries. It NEVER
  // writes into the set: applying last values is the explicit "Use ... for set N" control on that screen (or
  // "Same as last" / "Use last session"). A warm-up cell names its warm-up (History lists working sets only).
  function openLast(lc) {
    openExerciseDetail('history', {
      session: lc?.sessionKey ?? 'latest',
      workingIndex: lc && !lc.warmup && Number.isInteger(lc.index) && lc.index >= 0 ? lc.index : null,
      warmupIndex: lc?.warmup && Number.isInteger(lc.index) ? lc.index : null,
      carried: !!lc?.stale,
      source: 'last',
    });
  }
  // Minimise: leave the logger without ending the session. The workout stays in
  // the store, the mini bar above the tabs returns to it (ActiveSessionMiniBar),
  // and the stale-session check offers it again after a restart.
  function handleMinimise() {
    if (navigation?.canGoBack?.()) navigation.goBack();
  }

  // Stage A (D220): the toolbar's Notes tool and the note line under the
  // session title save to the workout row; the summary screen prefills the
  // same column, so the note typed here is the one the person sees at the end.
  async function handleSaveSessionNote(text) {
    const next = typeof text === 'string' ? text : '';
    setSessionNote(next);
    if (!activeWorkout?.id) return;
    try {
      await updateWorkout(activeWorkout.id, { notes: next || null });
    } catch (e) {
      logError('ActiveWorkoutScreen.saveSessionNote', e, { workoutId: activeWorkout.id });
      toast.show('Could not save your note yet. Please try again.', { variant: 'error' });
    }
  }

  async function handleSaveExerciseNote(id, text) {
    if (!id) return;
    const saved = await saveKeptNote(id, text);
    if (!saved) toast.show('Could not save your note yet. Please try again.', { variant: 'error' });
  }

  // Stage D (D220): the rest length for one exercise. This session's choice
  // wins, then the plan row's, then the default. Saving writes the plan row
  // (when there is one) and the store's entry, so the next session and the
  // rest of this one agree.
  function restSecondsForEntry(entry) {
    const id = entry?.exercise?.id;
    const chosen = id != null ? restOverrides[id] : undefined;
    if (Number.isFinite(chosen) && chosen > 0) return chosen;
    // An exercise the person added has no plan row to carry a rest: the one they set for it, else the rest its type gets
    // when the app plans it. A default they changed in Settings is their own choice and wins over the type.
    if (Number(entry?._restSeconds) > 0) return entry._restSeconds;
    const byType = (defaultRestSeconds || 90) === 90 ? restForAdded(entry) : null;
    if (byType) return byType;
    return entry?.routineExercise?.restSeconds || defaultRestSeconds || 90;
  }
  async function handleSaveRestLength(seconds) {
    const idx = showRestLengthFor;
    const entry = idx != null ? workoutExercises[idx] : null;
    const id = entry?.exercise?.id;
    if (id == null || !Number.isFinite(seconds)) return;
    setRestOverrides((prev) => ({ ...prev, [id]: seconds }));
    audit('workout.rest.length', { exerciseId: id, seconds });
    const rowId = entry?.routineExercise?.id;
    if (!rowId) {
      // No plan row to write: kept on the workout itself, so it holds when the logger is left and opened again.
      useAppStore.getState().setWorkoutExercises((list) => list.map((e, i) => (i === idx ? { ...e, _restSeconds: seconds } : e)));
      return;
    }
    try {
      await updateRoutineExercise(rowId, { restSeconds: seconds });
      useAppStore.getState().setWorkoutExercises((list) => list.map((e, i) => (
        i === idx && e?.routineExercise
          ? { ...e, routineExercise: { ...e.routineExercise, restSeconds: seconds } }
          : e
      )));
    } catch (e) {
      logError('ActiveWorkoutScreen.saveRestLength', e, { routineExerciseId: rowId });
      toast.show('Rest length kept for this workout only. It could not be saved to your plan.', { variant: 'error' });
    }
  }

  // Stage D (D220): the double check on the column labels logs the sets
  // still to come with the numbers shown, one after another, through the
  // same handler as a single tap. The person confirms the count first. Each
  // log re-seeds the entry; the effect below taps again once the previous
  // log has landed, and stops the moment a log does not land or the
  // exercise changes.
  function handleLogRemaining(count) {
    if (!(count > 0) || saving || completeSetInFlightRef.current) return;
    // The run saves the entry's numbers over and over, so an unlikely one is asked about before the dialog states it.
    if (askUnlikely(() => handleLogRemaining(count))) return;
    // R111 (LOC-1120 D4): a pending row shows the coach's rep RANGE, but a set
    // is saved as one number. So the run saves exactly the numbers in the next
    // row's entry for every remaining set, the dialog states those numbers, and
    // nothing is logged that the person has not been shown.
    const entry = { weight: currentSet.weight, reps: currentSet.reps };
    // The numbers each set of the run is saved at. Plain run: the entry for
    // every set. With "Use last session" on, the rows show last session's
    // numbers for their own position, so each set is saved at what its row
    // shows (the row's number, not the first entry's).
    const followLast = useLastRunId != null && useLastRunId === (exercise?.id ?? null);
    const plan = [entry];
    for (let n = workingLogged + 2; plan.length < count; n += 1) {
      const lc = followLast ? lastCellFor(n - 1) : null;
      // Otherwise the row shows the coach's weight for its own position
      // (a back-off or deload figure differs from the first row's), so that
      // weight is what is saved; the reps stay the one number the dialog states.
      const pw = !followLast && setTableKind === 'weight_reps' ? prescriptions[n - 1]?.weight : null;
      plan.push(lc
        ? { weight: setTableKind === 'reps_only' || setTableKind === 'duration' ? '' : String(loadableFor(exercise, lc.set.weight ?? 0)), reps: String(lc.set.actualReps ?? lc.set.reps ?? '') }
        : (pw != null && pw !== '' && parseDecimalInput(pw) > 0 ? { weight: pw, reps: entry.reps } : entry));
    }
    const phrase = (e) => {
      if (setTableKind === 'duration') return formatSeconds(Number(e.reps));
      if (setTableKind === 'distance') return `${e.weight || 0} ${units === 'kg' ? 'm' : 'yd'}, ${formatSeconds(Number(e.reps))}`;
      const repsWord = `${e.reps} ${plural(Number(e.reps), 'rep')}`;
      if (setTableKind === 'reps_only') return repsWord;
      // e.weight is kilograms, as the whole entry is: shown in the gym unit, as the rows show it.
      return `${showLoad(parseDecimalInput(e.weight), entryUnit)} for ${repsWord}`;
    };
    const phrases = plan.map(phrase);
    const same = phrases.every((x) => x === phrases[0]);
    const numbers = same ? `each at ${phrases[0]}` : phrases.map((x, i) => `set ${workingLogged + i + 1} at ${x}`).join('; ');
    appAlert(
      'Log the remaining sets?',
      `Logs the ${count} remaining ${plural(count, 'set')}, ${numbers}, one after another.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Log them',
          onPress: () => {
            tickAllRemainingRef.current = count;
            tickAllRunRef.current = { exerciseId: exercise?.id ?? null, expectedLength: loggedSets.length, total: count, entry, plan };
            tickAllStep();
          },
        },
      ],
    );
  }
  const tickAllRunRef = useRef(null);
  const [tickAllLook, setTickAllLook] = useState(0);
  // One tick-all step. A per-side exercise logs each remaining row as ONE set
  // with both sides (the same single workout_sets row and the same reps for
  // both sides finishPerSide writes), without the guided side-one/side-two
  // pause: the person confirmed the count first. Everything else is the
  // ordinary tap.
  function tickAllStep() {
    const uni = exercise ? unilateralExercises.has(exercise.id) : false;
    if (uni && !perSide) {
      const reps = parseInt(currentSet.reps, 10);
      if (!Number.isFinite(reps) || reps < 1) { clearTickAll(); return undefined; }
      return handleCompleteSet({
        actualReps: reps,
        sideReps: reps,
        perSideCompound: exercise?.compoundIsolation === 'compound',
      });
    }
    return completeSetPress(true);
  }
  function clearTickAll() {
    tickAllRemainingRef.current = 0;
    tickAllRunRef.current = null;
  }
  useEffect(() => {
    if (tickAllRemainingRef.current <= 0) return undefined;
    // A save still in flight: wait. This effect also depends on `saving`, so
    // it runs again the moment the save ends, even when loggedSets landed in
    // an earlier render than the end of the save (the two updates are not
    // always batched), which used to stall the run on the last set.
    if (saving) return undefined;
    // The save's last render can come a moment before its lock is let go, and a step taken then is refused and the run
    // stops after one set. Look again once it is.
    if (completeSetInFlightRef.current) {
      const again = setTimeout(() => setTickAllLook((n) => n + 1), 0);
      return () => clearTimeout(again);
    }
    const run = tickAllRunRef.current;
    // Continue only when exactly one more set landed on the SAME exercise;
    // anything else (a delete, a group jump, a failed log) ends the run.
    if (!run || run.exerciseId !== (exercise?.id ?? null) || loggedSets.length !== run.expectedLength + 1) {
      clearTickAll();
      return undefined;
    }
    run.expectedLength = loggedSets.length;
    tickAllRemainingRef.current -= 1;
    if (tickAllRemainingRef.current > 0) tickAllStep();
    else {
      // The run is complete: one beat and one spoken line for the whole run
      // (each set has already had its own tick and "Set N logged").
      const total = run.total;
      clearTickAll();
      hapticsVocab.commit();
      if (total > 0) {
        try {
          AccessibilityInfo.announceForAccessibility(`${total} ${plural(total, 'set')} logged.`);
        } catch (_) { /* announcement is best-effort */ }
      }
    }
    return undefined;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loggedSets.length, saving, tickAllLook]);
  useEffect(() => { clearTickAll(); }, [currentExerciseIndex]);
  useEffect(() => { if (activeWorkout?.id) openingDecisionsRef.current = {}; }, [activeWorkout?.id]);

  // A lift left out for time is planned again once a set is logged on it, and left out again if that set is taken back.
  useEffect(() => {
    if (followLoggedSets(workoutExercises) !== workoutExercises) useAppStore.getState().setWorkoutExercises(followLoggedSets);
  }, [workoutExercises]);

  function handleJumpToExercise(i) {
    if (i === currentExerciseIndex) return;
    audit('workout.exercise.jump', { fromIndex: currentExerciseIndex, toIndex: i });
    // A lift left out for time stays left out when it is only opened (D320,
    // over D220 addendum 34): logging a set on it is what plans it again
    // (followLoggedSets, below).
    setCurrentExerciseIndex(i);
    scrollToActiveSection(false);
  }

  // D44: the cue for a group-driven focus change (the forward alternation
  // jump in handleCompleteSet AND the round-return it now performs). Mirrors
  // the "Set N logged" announcement pattern (~1540) plus a haptic distinct
  // from the ordinary set-logged tick (selection(), not the impact used for
  // setLogged), plus a brief visible banner naming the destination so a
  // sighted user isn't just silently relocated. Copy is lead-reviewed voice
  // (calm, plain, no exclamation, British English): "Superset: now X" /
  // "Giant set: now X", matching the existing "Superset coming up" /
  // "Giant set coming up" 2-vs-3+ split used by the pre-set heads-up modal.
  function announceGroupFocusChange(destIdx, sgi) {
    const destName = workoutExercises[destIdx]?.exercise?.name ?? '';
    const groupSize = workoutExercises.filter(e => e.supersetGroupId === sgi).length;
    // EL-9: a circuit's station change is announced the same way a
    // superset's is (this function already covers both the forward
    // station-to-station jump and the round-return), just under its own
    // name - the group header on screen carries the round count.
    const destIsCircuit = workoutExercises[destIdx]?.routineExercise?.groupKind === 'circuit';
    const groupLabel = destIsCircuit ? 'Circuit' : (groupSize > 2 ? 'Giant set' : 'Superset');
    const message = `${groupLabel}: now ${destName}`;
    hapticsVocab.selection();
    try {
      AccessibilityInfo.announceForAccessibility(message);
    } catch (_) { /* announcement is best-effort */ }
    if (groupFocusTimeoutRef.current) clearTimeout(groupFocusTimeoutRef.current);
    setGroupFocusMessage(message);
    groupFocusTimeoutRef.current = setTimeout(() => setGroupFocusMessage(null), 2500);
  }

  function handleNextExercise(e) {
    // The keyboard bar's Log set closes the bar, which leaves this button under the same finger.
    if (touchRepeats(touchOf(e))) return;
    // WK-5: skip over exercises Time Crunch dropped (_timeCrunchSkipped). They
    // stay in the list so the action can be reverted, but advancing onto one
    // would let the user log against a slot they were told was dropped. Stop at
    // the first non-skipped exercise; if none remain, don't advance past the end
    // (setting an out-of-bounds index would render an empty exercise slot).
    let next = currentExerciseIndex + 1;
    while (next < workoutExercises.length && workoutExercises[next]?._timeCrunchSkipped) {
      next += 1;
    }
    if (next >= workoutExercises.length) return; // no non-skipped exercise ahead
    audit('workout.exercise.next', { fromIndex: currentExerciseIndex, toIndex: next });
    setCurrentExerciseIndex(next);
    scrollToActiveSection(true);
  }

  function handleTogglePair() {
    const updated = [...workoutExercises];
    if (isPairedWithNext) {
      // Unlink the whole group: clear the group id from EVERY member (a pair is
      // just the two-member case). Coherent for a giant set of 3+ - it never
      // leaves an orphaned lone member still carrying the group id.
      //
      // F-13 (docs/final-certification-2026-09-05/07-FINDINGS.md, evidence
      // A4): the group KIND goes with the group id. Leaving groupKind =
      // 'circuit' on an unlinked member left the athlete doing straight sets
      // that were still stamped evidence_class 'circuit' (isCircuitGroup
      // reads groupKind alone) and so still excluded from every learning
      // consumer, with nothing on screen saying so. roundRestSeconds goes
      // too: with no group there is no round to rest between, and fullRest
      // must fall back to the ordinary per-exercise rest.
      const gid = currentSGI;
      for (let i = 0; i < updated.length; i++) {
        if (updated[i].supersetGroupId === gid) {
          const re = updated[i].routineExercise;
          updated[i] = {
            ...updated[i],
            supersetGroupId: null,
            routineExercise: re
              ? { ...re, groupKind: null, roundRestSeconds: null }
              : re,
          };
        }
      }
    } else {
      // Link the current exercise with the next. If either is already in a
      // group, the other JOINS that group (growing a pair into a giant set);
      // otherwise a fresh group id links the two. A string id matches the
      // builder/engine scheme, so a mixed session never produces a NaN id.
      const nextIdx = currentExerciseIndex + 1;
      const curGid = updated[currentExerciseIndex].supersetGroupId;
      const nextGid = updated[nextIdx]?.supersetGroupId;
      const gid = curGid || nextGid || `ss-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      updated[currentExerciseIndex] = { ...updated[currentExerciseIndex], supersetGroupId: gid };
      updated[nextIdx] = { ...updated[nextIdx], supersetGroupId: gid };
    }
    useAppStore.getState().setWorkoutExercises(updated);
    hapticsVocab.selection();
  }

  // D43 S3 (blueprint 3.8): handleMoveExercise (the overflow's one-step
  // chevron move) is DELETED -- the reorder sheet below (D32) is now the
  // ONE reorder path, superseding D32's original "additive, both stay"
  // framing. Re-pinned in ActiveWorkoutScreen.reorder.guard.test.js (D43 S3).

  // D32 (2026-07-10, campaign item 20): the purpose-built reorder SHEET's
  // own accessible move path (chevrons inside the sheet, same shape the
  // sheet's drag rows use) -- distinct from handleMoveExercise above, which
  // stays untouched and still only moves the CURRENT exercise one step from
  // the main view's overflow menu. This one is block-aware (a superset/
  // giant-set group in the sheet's whole-workout list moves as a unit,
  // src/lib/reorder.js) and can move ANY row in the sheet, not just the one
  // currently focused. Persists through the SAME setWorkoutExercises path
  // (see handleReorderWorkoutExercises below) and keeps currentExerciseIndex
  // pointing at the same exercise.
  function handleSheetMoveExercise(index, direction) {
    const updated = swapAdjacentBlocks(workoutExercises, index, direction, (e) => e.supersetGroupId ?? null);
    if (updated === workoutExercises) return;
    const movedEntry = workoutExercises[currentExerciseIndex];
    useAppStore.getState().setWorkoutExercises(updated);
    const newIndex = updated.indexOf(movedEntry);
    if (newIndex !== -1 && newIndex !== currentExerciseIndex) setCurrentExerciseIndex(newIndex);
    hapticsVocab.selection();
  }

  // D32: the reorder sheet's drag path. DragReorderList already fires the
  // pickup/drop haptics itself. Persists through the SAME
  // setWorkoutExercises -> _persistActiveWorkout flow every other order-
  // affecting action here uses (add/remove/move/pair exercise); sets on
  // every entry are untouched (order metadata only), and
  // currentExerciseIndex is re-pointed at whichever array slot the exercise
  // the user was actually on ends up in, so the main view never jumps to a
  // different exercise underneath them after closing the sheet.
  function handleReorderWorkoutExercises(nextExercises) {
    const movedEntry = workoutExercises[currentExerciseIndex];
    useAppStore.getState().setWorkoutExercises(nextExercises);
    const newIndex = nextExercises.indexOf(movedEntry);
    if (newIndex !== -1 && newIndex !== currentExerciseIndex) setCurrentExerciseIndex(newIndex);
  }

  // Removing an exercise commits at once with an Undo toast (house rule), not a
  // confirm. The exercise entry (with its logged sets) leaves the list now and
  // Undo puts the same entry back in the same slot. The durable side effects
  // (substitution to omission, the omission record) are held until the Undo
  // window closes, so an Undo never leaves a stale record behind. They flush
  // when the window ends, on the next removal, before finishing, and on exit.
  function flushPendingRemovalEffects() {
    const pending = pendingRemovalRef.current;
    if (!pending) return;
    pendingRemovalRef.current = null;
    clearTimeout(pending.timer);
    try { pending.run(); } catch (_) { /* best effort, as before */ }
  }

  const flushRemovalOnExitRef = useRef(null);
  flushRemovalOnExitRef.current = flushPendingRemovalEffects;
  useEffect(() => () => { flushRemovalOnExitRef.current?.(); }, []);

  function handleRemoveExercise() {
    if (workoutExercises.length <= 1) {
      appAlert('Cannot remove', 'This is the only exercise in your workout.');
      return;
    }
    flushPendingRemovalEffects();
    const removedIndex = currentExerciseIndex;
    const removedName = exercise.name;
    audit('workout.exercise.removed', { exerciseId: exercise?.id });
    const removedEntry = workoutExercises[removedIndex];
    const runRemovalEffects = () => {
      // Round 11 (R11-1) + round 12 (R12-1): removing a row whose
      // slot serve substituted INTO ends that substitution with
      // nothing standing - the slot's entry converts to an
      // omission. The conversion keys on the SLOT'S RECORD, never
      // only the in-memory marker: a manual swap clears
      // _capabilityTemp, so the round-11 marker-gated call left a
      // swap-then-remove chain claiming a substitution the user
      // had deleted. With the marker gone the slot's stable id
      // finds the entry (rowId-only matching is exact in the
      // helper, so a slot with no substitution entry is a clean
      // no-op). Best-effort, like every effects write here.
      const removedTemp = removedEntry?._capabilityTemp;
      const removedRowId = removedTemp?.rowId ?? removedEntry?.routineExercise?.id ?? null;
      if ((removedTemp?.fromId || removedRowId != null) && user?.id && activeWorkout?.id) {
        // eslint-disable-next-line global-require
        const { convertSessionConstraintSubstitutionToOmission } = require('../lib/database');
        convertSessionConstraintSubstitutionToOmission(user.id, activeWorkout.id, {
          exerciseFrom: removedTemp?.fromId ?? null,
          rowId: removedRowId,
        }).catch(() => { /* best effort */ });
      }
      // CC29 (section 17; closes Audit G C3 for the constraint
      // cause): removing an EPISODE-affected exercise writes a
      // durable omission on this session's effects record. Removal
      // for any other reason writes nothing. Round 12 (R12-2): the
      // gate takes the shared removalExcusalConflicts answer - an
      // UNKNOWN-only conflict excuses nothing (the same row's own
      // notice says "Volyume doesn't know yet"; this writer must
      // not contradict it into the record), matching the certainty
      // and choice gates the completion writer has always applied.
      // A substituted slot's story is the conversion above, and a
      // row the user chose themselves (_userAdded - a picker add
      // or a manual swap) is the user's own to remove: neither
      // records an excusal here.
      // Round 18 (A15): judged on a FRESH capability read at
      // write time, like the completion writer - the screen's
      // own constraintConflicts is pending-gated, so a removal
      // during the mount window (or under a transient read
      // failure the focus reload later recovers from) answered
      // [] and a legitimate excusal was silently missed. The
      // resolver cannot reject (it returns stale-known or
      // unknown-empty on failure), and both failure shapes
      // yield no conflicts here - the same conservative
      // direction as before, now only for reads that genuinely
      // know nothing. The judged row is re-fetched the same way
      // the render-scope judgement resolves it; async on
      // purpose - the write is best-effort and the UI removal
      // below must not wait on it.
      // Round 19 (R19-4): a PERFORMED row's absence is never
      // excused - the same first-line refusal the completion
      // writer has always had (computeCompletionEffects returns
      // on row.performed), which this writer lacked entirely:
      // logging sets, then capturing a rule via "Work around
      // this", then removing the exercise wrote a durable
      // 'omitted' for a movement the user demonstrably trained
      // in that session - unrevocable, because the removed row
      // vanishes from the completion snapshot (the fabricated-
      // CONSTRAINED class D123 ruling 5 rejected). The entry's
      // sets array is the same fact completion consumes as
      // `performed`, read at tap time.
      if (!removedTemp && !removedEntry?._userAdded
        && !(removedEntry?.sets?.length)
        && user?.id && activeWorkout?.id && exercise?.id) {
        // removedRowId from the conversion above: with removedTemp
        // null it is exactly this row's planned-slot id.
        const removedSlot = currentExerciseIndex;
        const removedExerciseId = exercise.id;
        const judgedNow = judgedExercise;
        (async () => {
          try {
            // eslint-disable-next-line global-require
            const { loadCapabilityResolveState } = require('../lib/capability/resolve');
            // eslint-disable-next-line global-require
            const { episodeConflicts, removalExcusalConflicts } = require('../lib/capability/effective');
            // eslint-disable-next-line global-require
            const { getExerciseById, appendSessionConstraintEffects } = require('../lib/database');
            const fresh = await loadCapabilityResolveState(user.id, {});
            const row = judgedNow
              ?? (await getExerciseById(removedExerciseId).catch(() => null))
              ?? { id: removedExerciseId };
            const removalDefinite = removalExcusalConflicts(episodeConflicts(fresh, row));
            if (!removalDefinite.length) return;
            await appendSessionConstraintEffects(user.id, activeWorkout.id, [{
              slot: removedSlot,
              // R10-1: the record keys per planned slot.
              rowId: removedRowId,
              exerciseFrom: removedExerciseId,
              effect: 'omitted',
              constraintIds: removalDefinite.map(c => c.constraintId),
            }]);
          } catch (_) {
            // Best effort, and honestly scoped (round 19, I8): a
            // write lost here is LOST - the removed row is gone
            // from the completion snapshot and performedIds only
            // revoke, never create, so completion cannot
            // re-derive this entry. Conservative direction: an
            // excusal missed, never fabricated.
          }
        })();
      }
    };
    const store = useAppStore.getState();
    const updated = workoutExercises.filter((_, i) => i !== removedIndex);
    store.setWorkoutExercises(updated);
    setCurrentExerciseIndex(Math.min(removedIndex, updated.length - 1));
    setLoggedSets([]);
    setPrevSets([]);
    setAllTimeSets([]);
    sessionSetsRef.current = [];
    const timer = setTimeout(flushPendingRemovalEffects, 8500);
    pendingRemovalRef.current = { run: runRemovalEffects, timer, entry: removedEntry };
    toast.show(`${removedName} removed. Your plan is not changed.`, {
      key: 'exercise-remove',
      variant: 'undo',
      action: {
        label: 'Undo',
        onPress: () => {
          const pending = pendingRemovalRef.current;
          if (!pending || pending.entry !== removedEntry) return;
          clearTimeout(pending.timer);
          pendingRemovalRef.current = null;
          const live = useAppStore.getState();
          const restored = [...(live.workoutExercises || [])];
          restored.splice(Math.min(removedIndex, restored.length), 0, removedEntry);
          live.setWorkoutExercises(restored);
          setCurrentExerciseIndex(Math.min(removedIndex, restored.length - 1));
        },
      },
    });
  }

  async function handleOpenSwap({ relaxStyle = false } = {}) {
    // Round 16 (R16-4, replacing round 15's one-directional bump): the
    // sheet's read PARTICIPATES in the sequence guard from the moment
    // of the tap - so a reload in flight at tap time cannot overwrite
    // this read, and a load the user triggers AFTER the tap (an
    // exercise change) wins over it, both directions. Round 15's
    // post-await bump could orphan that later, newer load.
    const swapSeq = ++intentLoadSeqRef.current;
    let allExercises = await getAllExercises();
    const alreadyInWorkout = workoutExercises.map(e => e.exercise?.id).filter(Boolean);
    // C9 Work 3: ask for a wider structural slate than we show, then let the
    // personal layer re-order inside it and drop anything the user has
    // excluded. Structural suitability still decides who is a candidate.
    // equipment (founder report 2026-08-19): mid-session swaps offered kit the
    // athlete does not have, because no swap surface passed their profile and
    // rankSwaps defaults to no filter. Read lazily off the store rather than
    // adding a subscription: this runs on a tap, not on render.
    const swapEquipment = useAppStore.getState().userProfile?.equipment ?? null;
    // EL-11: does this routine's plan carry a style:<pool> tag? Best-effort
    // and additive - a read failure just means no style restriction, same
    // as an ordinary plan.
    let styleKey = null;
    let swapProgrammeId = null;
    let swapPlanUnreadable = false;
    try {
      const routineId = activeWorkout?.routineId ?? null;
      const routineRow = routineId ? await getRoutineById(routineId) : null;
      swapProgrammeId = routineRow?.programmeId ?? null;
      const programmeRow = routineRow?.programmeId ? await getProgrammeById(routineRow.programmeId) : null;
      styleKey = styleKeyFromTags(programmeRow?.tags);
    } catch (_) { styleKey = null; swapPlanUnreadable = !!activeWorkout?.routineId; }
    setSwapStylePoolKey(styleKey);
    setSwapStyleShowAll(relaxStyle);
    // Read the plan's facts (the new planner's only) for the focus allowance on
    // the slot's carried set count where the slot has a plan row.
    const offerScope = !workAroundSwapRef.current && !!routineExercise?.id && !!activeWorkout?.routineId;
    swapPlanFactsRef.current = null;
    if (offerScope && swapProgrammeId) {
      try {
        const facts = await getProgrammePlanFacts(swapProgrammeId);
        swapPlanFactsRef.current = facts?.version === 2 ? facts : null;
      } catch (_) { swapPlanFactsRef.current = null; }
    }
    // Register D227 (spec F1): an AUTHORED plan offers only the listed
    // substitutions of this exercise's slot; nothing relaxes it. A plan that
    // is not authored gets null (no restriction), exactly as before.
    // Review fix 4: when the plan is authored, or its kind cannot be read, a
    // failed facts read offers no swap at all (fail closed). A hand-added
    // exercise is offered only the listed options of slots with its muscle.
    let closedPool = null;
    let unavailable = swapPlanUnreadable;
    if (swapProgrammeId) {
      try {
        const state = authoredPlanState(await getProgrammeById(swapProgrammeId));
        if (state === 'unknown') unavailable = true;
        if (state === 'authored') {
          closedPool = authoredSwapOptions(
            await getProgrammePlanFacts(swapProgrammeId), exercise?.id,
            { routineId: activeWorkout?.routineId ?? null, muscle: exercise?.primaryMuscle ?? null },
          );
          if (closedPool == null) unavailable = true;
        }
      } catch (_) { unavailable = true; }
    }
    if (unavailable) closedPool = new Set();
    setSwapUnavailable(unavailable);
    setSwapClosedList(closedPool != null);
    // The candidates themselves are narrowed, so the ranking below is exactly
    // the one every other plan runs (swapSheetCapabilityNarrowing guard).
    const wholeLibrary = allExercises;
    if (closedPool) allExercises = allExercises.filter((e) => closedPool.has(e?.id));
    const stylePool = (styleKey && !relaxStyle) ? stylePoolFor(styleKey) : null;
    const ranked = rankSwaps(exercise, allExercises, {
      excludeIds: alreadyInWorkout, numResults: 20, excludeAssisted: !isBeginner, equipment: swapEquipment,
      stylePool,
    });
    let ordered = ranked.slice(0, 8);
    // T2-08 (D112 R5, closes audit T2-08): declared outside the try, exactly
    // like `ordered` above, so a personalisation failure still leaves a
    // safe default (0 = say nothing) rather than a stale count from a
    // previous open.
    let narrowedCount = 0;
    let intent = null;
    try {
      const block = user?.id ? await getActiveBlock(user.id) : null;
      const state = await loadExerciseIntentState(user?.id, {
        activeMesocycleId: block?.id ?? null,
        // Progression evidence is loaded only for the candidates on screen.
        progressionForIds: ranked.map((c) => c.exercise?.id).filter(Boolean),
      });
      intent = state;
      ordered = rankPersonalised(state, ranked, {
        fromExerciseId: exercise?.id,
        routineId: activeWorkout?.routineId ?? null,
      }).slice(0, 8);
      // T2-08: counted over the STRUCTURAL list (ranked), before
      // rankPersonalised's senior question (isEligibleExercise ->
      // isCapabilityEligible) narrows it into `ordered` - this is exactly
      // the set that would otherwise vanish from the sheet unremarked.
      if (state?.capability && !state.capability.empty) {
        // eslint-disable-next-line global-require
        const { capabilityBlockReason } = require('../lib/capability/resolve');
        narrowedCount = ranked.filter((c) => capabilityBlockReason(state.capability, c.exercise) !== null).length;
      }
      // Round 16 (R16-4): the write lands only while the tap-time
      // sequence still stands - a load the user triggered after the tap
      // has a higher number and wins, exactly as this read wins over
      // anything in flight when it was made. (Round 15's post-await
      // bump claimed "newest by construction", which was false: the
      // read is issued asynchronously and a later-started load can be
      // newer.)
      if (swapSeq === intentLoadSeqRef.current) setIntentState(state);
      // D109-2: the read failed open (structural list stands, nothing is
      // filtered by avoidance) - say so, rather than let the swap list look
      // like a clean slate when it may not be. D112 R3 (audit T2-09): the
      // capability lane gets its own honest line, in its own vocabulary -
      // only when nothing at all is known (an unavailable read WITH a
      // last-known state still filters with the user's own rules).
      const capUnknown = !!(state?.capability?.unavailable && state?.capability?.empty);
      if (state?.unavailable && capUnknown) {
        toast.show('Avoided movements and Injuries and limitations could not be checked, so nothing is filtered here.', { variant: 'warning' });
      } else if (state?.unavailable) {
        toast.show('Avoided movements could not be checked, so nothing is filtered for them here.', { variant: 'warning' });
      } else if (capUnknown) {
        toast.show('Volyume could not check Injuries and limitations just now, so nothing is filtered for it here.', { variant: 'warning' });
      }
    } catch (_) { /* personalisation is additive: the structural list stands */ }
    // EL-11 (docs/exercise-library-expansion-2026-09-05/05-DECISIONS.md):
    // a circuit swap keeps the group (nothing here changes membership) and
    // must keep the group's compatibility - the existing pairing rule is
    // "no two stations sharing a primary muscle back to back"
    // (classifySupersetPair's tier/proximity answers a richer practicality
    // question, not this exact exclusion, so this is the smallest filter
    // that expresses it directly). Adjacent = the immediate neighbours in
    // the group's cyclic rotation, wrapping round both ends.
    let fitsGroup = () => true;
    if (isCircuitGroup && currentSGI != null) {
      const members = workoutExercises.filter(e => e.supersetGroupId === currentSGI);
      const selfIdx = members.findIndex(e => e === currentEntry);
      if (selfIdx >= 0 && members.length > 1) {
        const adjacentMuscles = new Set(
          [members[(selfIdx - 1 + members.length) % members.length], members[(selfIdx + 1) % members.length]]
            .map(m => (m?.exercise?.primaryMuscle || '').toLowerCase())
            .filter(Boolean),
        );
        if (adjacentMuscles.size) {
          fitsGroup = (c) => !adjacentMuscles.has((c.exercise?.primaryMuscle || '').toLowerCase());
          ordered = ordered.filter(fitsGroup);
        }
      }
    }
    // Lead's ruling, 24 Dec 2026 (replaces R75 for a swap in a workout): such a
    // swap is for today only and never touches the plan, so the plan's checks
    // do not narrow it; the list is the one a workout with no plan gets. The
    // checks are kept only to know which picks the finish must never offer to
    // the plan (handleConfirmSwap). A swap in the plan itself still obeys them.
    swapStructureFilterRef.current = null;
    try {
      const allowed = await structureSwapFilter(swapProgrammeId, {
        routineId: activeWorkout?.routineId ?? null,
        routineExerciseId: routineExercise?.id ?? null,
        exerciseId: exercise?.id ?? null,
      });
      if (allowed) swapStructureFilterRef.current = allowed;
    } catch (e) { logError('ActiveWorkoutScreen.structureSwapFilter', e, {}); }
    // Fill the list from the same ranking over the whole library: the person's limits and the group's rule run after the
    // first eight were taken, so they left a list of one or none while good matches stood further down.
    const personalise = (list) => (intent ? rankPersonalised(intent, list, {
      fromExerciseId: exercise?.id, routineId: activeWorkout?.routineId ?? null,
    }) : list);
    let recent = [];
    if (!closedPool) {
      const wide = personalise(rankSwaps(exercise, allExercises, {
        excludeIds: alreadyInWorkout, numResults: allExercises.length, excludeAssisted: !isBeginner, equipment: swapEquipment, stylePool,
      })).filter(fitsGroup);
      ordered = fillSuggestions({ original: exercise, offered: ordered, wide });
      if (user?.id) {
        const [recentIds, usage] = await Promise.all([
          getRecentlyUsedExerciseIds(user.id).catch(() => []), getExerciseUsageStats(user.id).catch(() => []),
        ]);
        recent = recentSwaps({
          original: exercise,
          exercises: wide.map((c) => c.exercise),
          recentIds: buildRecentAndFrequentIds(recentIds, usage),
          excludeIds: ordered.map((c) => c.exercise?.id),
          equipment: swapEquipment,
        });
      }
    }
    const conflicts = intent?.capability ? demandConflicts(intent.capability, exercise).filter((c) => !c.unknown) : [];
    const avoids = conflicts.length ? rulePhrase(conflicts[0]) : null;
    const suggestions = await Promise.all(ordered.map(async (c, i) => {
      const last = topSetOf((await getLastNWorkoutSets(c.exercise?.id, activeWorkout?.id ?? '', 1).catch(() => []))[0]);
      const start = last ? null : loadableFor(c.exercise, swapCarryWeight({ loggedSets, entry: currentSet, from: exercise, to: c.exercise }));
      let figure = null;
      if (last) figure = `Last: ${last.weight > 0 ? showSet(last.weight, last.reps, loadUnit) : `${last.reps} ${plural(last.reps, 'rep')}`}`;
      else if (start != null) figure = `Starts at ${showLoad(start, loadUnit)}`;
      return { ...c, figure, line: swapReasonLine(exercise, c.exercise, { avoids, lead: i === 0 ? (c.personal?.tag || 'Closest match') : null }) };
    }));
    // The second section: everything else, less what the person has set aside or keeps out (the picker shows those).
    const others = rankSwaps(exercise, wholeLibrary, { excludeIds: alreadyInWorkout, numResults: wholeLibrary.length })
      .filter((c) => !intent || isEligibleExercise(intent, c.exercise));
    setSwapLibrary(unavailable ? null : {
      exercises: orderLibrary(others),
      recent,
      equipment: swapEquipment,
      held: new Set(),
      why: null,
    });
    setSwapCandidates(suggestions);
    setSwapNarrowedCount(narrowedCount);
    setShowSwapModal(true);
  }

  function handleConfirmSwap(newExercise) {
    // Outside the plan's checks: fine for today, never offered to the plan at the finish. An unreadable check counts as outside.
    let outsidePlan = false;
    try { outsidePlan = !!(swapStructureFilterRef.current && newExercise && !swapStructureFilterRef.current(newExercise)); } catch (_) { outsidePlan = true; }
    const store = useAppStore.getState();
    // Load semantics rebuilt by the module-level helper shared with the
    // capability effective view, so a manual swap and an automatic
    // substitution carry identical prescription behaviour (D112 R2): the
    // slot's sets and reps stay, the load is cleared.
    const prevRoutineEx = workoutExercises[currentExerciseIndex]?.routineExercise;
    const rebuiltRoutineEx = rebuildRoutineExerciseFor(newExercise, prevRoutineEx);
    // D219 lane A4 (design 4.12): rest follows the new exercise, where the
    // outgoing exercise is known and the rest was its tier's default (a rest
    // the person set stays). Sets and reps were carried by the rebuild above.
    const carriedRoutineEx = rebuiltRoutineEx && rebuiltRoutineEx.restSeconds !== undefined
      ? { ...rebuiltRoutineEx, restSeconds: restAfterSwap({ oldExercise: exercise, newExercise, restSeconds: rebuiltRoutineEx.restSeconds }) }
      : rebuiltRoutineEx;
    // The zero-history seed below wants the same band floor the rebuild
    // chose (the slot's own, carried); with no routineExercise to rebuild,
    // fall to the new exercise's own defaults exactly as before.
    const newRepMin = rebuiltRoutineEx?.recommendedRepsMin
      ?? newExercise.defaultRepMin ?? newExercise.default_rep_min ?? 6;
    // Round 10 (R10-2): swapping away a serve-substituted row is the
    // user overriding the app's workaround. The spread used to carry
    // _capabilityTemp forward, so the quiet line claimed "Temporarily in
    // for X" over the user's OWN pick, and the durable record kept
    // naming a substitute the user never trained. The marker is cleared
    // and the slot's substitution entry is amended to name what actually
    // stood in it. Round 11 (R11-4): EVERY manual swap marks the row the
    // user's own, not only a swap over a substitute - the round-10
    // conditional left an unmarked swapped row for the relaunch re-serve
    // pass (reachable once the last marker clears) to substitute over,
    // against the user's word (D112 R4). _userAdded means "the user
    // chose this row", and a swap is exactly that choice.
    const swapped = swapInList(workoutExercises, currentExerciseIndex, {
      exercise: newExercise,
      routineExercise: carriedRoutineEx,
      loggedSets,
      workingLogged,
      plannedSets: targetSets,
      newSlotId: uid(),
      swapInSlot: swapExerciseInSlot,
    });
    const updatedExercises = swapped.list;
    // After a split the substitute did sets of its own, so its record stands and the marker stays on its slot.
    const prevTemp = swapped.split ? null : workoutExercises[currentExerciseIndex]?._capabilityTemp;
    // LOC-860 (F-179): the sets already logged on the outgoing exercise are
    // kept. Lead's ruling, 24 Dec 2026: they stay under that exercise, which
    // closes, and the new one follows it (swapInList); nothing is appended.
    const carryWeight = loadableFor(newExercise, swapCarryWeight({ loggedSets, entry: currentSet, from: exercise, to: newExercise }));
    swapCarryRef.current = carryWeight != null && newExercise?.id && newExercise.id !== exercise?.id
      ? { exerciseId: newExercise.id, weight: carryWeight }
      : null;
    // A pick from outside an authored plan's own list is for today only: the finish prompt never offers it to the plan.
    const todayOnly = outsidePlan || (swapClosedList && !swapCandidates.some((c) => c.exercise?.id === newExercise?.id));
    updatedExercises[swapped.index] = {
      ...updatedExercises[swapped.index],
      ...(prevTemp ? { _capabilityTemp: undefined } : {}),
      _todayOnly: todayOnly || undefined,
      _swappedIn: true,
    };
    store.setWorkoutExercises(updatedExercises);
    if (swapped.split) {
      // The closed exercise's count is what was done; an earlier Add set or Remove set on it is already in that.
      setTargetAdjustments((prev) => ({ ...prev, [exercise.id]: 0 }));
      setCurrentExerciseIndex(swapped.index);
    }
    // D219 lane A4 (design 4.12): the week's sets stay with the slot. The
    // weekly allocation is keyed by exercise id, so the new id would fall back
    // to the unscaled stored count (R1 12.2); carry the old exercise's served
    // number onto it, held to the new exercise's caps on a plan the new planner
    // built. Nothing is carried where there was no weekly serve for the slot.
    const servedHere = weeklyAllocation?.[exercise?.id];
    const carriedSets = carriedSetCount({
      served: servedHere,
      newExercise,
      capped: planServedV2,
      focus: swapPlanFactsRef.current?.roles?.[slotMuscleOf(newExercise)] === 'focus',
    });
    if (carriedSets != null && newExercise?.id && newExercise.id !== exercise?.id) {
      setWeeklyAllocation((prev) => ({ ...(prev || {}), [newExercise.id]: carriedSets }));
    }
    if (prevTemp?.fromId && user?.id && activeWorkout?.id && newExercise?.id) {
      // eslint-disable-next-line global-require
      const { amendSessionConstraintSubstitution } = require('../lib/database');
      amendSessionConstraintSubstitution(user.id, activeWorkout.id, {
        exerciseFrom: prevTemp.fromId,
        rowId: prevTemp.rowId ?? null,
        exerciseTo: newExercise.id,
      }).catch(() => { /* best effort; the swap itself must never fail */ });
    }
    // "Cannot do this?" answered "Just for today": recorded on the session's
    // effects record so the summary can ask once whether it was a one-off or
    // belongs in Injuries and limitations. Its own effect name, so every reader
    // that counts 'omitted' / 'substituted' (coaching, check-in, block
    // ledger) never sees it.
    if (workAroundSwapRef.current && user?.id && activeWorkout?.id && exercise?.id && newExercise?.id && newExercise.id !== exercise.id) {
      // eslint-disable-next-line global-require
      const { appendSessionConstraintEffects } = require('../lib/database');
      appendSessionConstraintEffects(user.id, activeWorkout.id, [{
        slot: currentExerciseIndex,
        rowId: prevRoutineEx?.id ?? null,
        exerciseFrom: exercise.id,
        exerciseTo: newExercise.id,
        effect: 'declined_today',
      }]).catch(() => { /* best effort; the swap itself must never fail */ });
    }
    // C9 Work 3: a swap is a deliberate choice, so it is evidence too. Recorded
    // with the routine it happened in, so the preference stays contextual.
    // Best-effort: this must never fail the swap.
    //
    // C16 quality law 1 and D219 lane A4 (design 4.12): recorded with the scope
    // the person CHOSE. "Just this session" is SESSION scope and leaves the
    // plan alone: substituting here because the machine was busy must never
    // teach Volyume that the user dislikes the exercise (two busy-machine days
    // were enough to have it proposed for removal). "From now on" is PROGRAMME
    // scope and writes the slot's routine row through the plan-level swap path
    // (applyExerciseSwap), which carries the slot's sets and reps and updates
    // the plan's facts; it is an edit of the plan, as on the routine screen.
    if (user?.id && exercise?.id && newExercise?.id) {
      // Growth telemetry (exercise_swapped). The scope is the one the person
      // chose (always session now). Q4 ruling (2026-08-21, no-outside-party law;
      // src/lib/planAutoGen.js): "no capability-derived event leaving the
      // device at all". A Work-around-sheet swap (an injury or limitation the
      // person declared) is capability derived, so the telemetry NEVER sends
      // cause 'constraint' and a Work-around swap reports 'choice', the same
      // as any other pick. A swap made inside the plan's style pool => style;
      // every other pick => choice.
      // (causeOverride below is the local swap record, not telemetry, and is
      // unchanged.)
      try {
        bumpSessionCount('swaps', activeWorkout?.id);
        trackNow('exercise_swapped', {
          scope: 'session',
          cause: (!workAroundSwapRef.current && swapStylePoolKey && !swapStyleShowAll) ? 'style' : 'choice',
        });
      } catch (_) { /* telemetry never blocks the swap */ }
      applyExerciseSwap({
        userId: user.id,
        // A swap in a workout is for this workout only (brief section 6): the
        // plan is written, if at all, by the finish prompt.
        scope: SWAP_SCOPE.SESSION,
        routineId: activeWorkout?.routineId ?? null,
        routineExerciseId: null,
        fromExercise: exercise,
        toExercise: newExercise,
        // T2-28a: a Work-around-sheet swap is capability-motivated by the
        // user's own declaration, rule or no rule yet. EL-11: absent that,
        // a swap made while the sheet was still restricted to the plan's
        // style pool (not relaxed via "Show all exercises") is recorded
        // cause 'style' - staying inside the pool is not preference.
        causeOverride: workAroundSwapRef.current ? 'constraint'
          : (swapStylePoolKey && !swapStyleShowAll) ? 'style'
          : null,
      }).catch((e) => {
        // Best effort: the swap itself has already happened for this workout.
        logError('ActiveWorkoutScreen.recordSwap', e, { routineExerciseId: prevRoutineEx?.id ?? null });
      });
    }
    workAroundSwapRef.current = false;
    setSwapCandidates([]);
    setSwapStylePoolKey(null);
    setSwapStyleShowAll(false);
    setShowSwapModal(false);
    setPrevSets([]);
    setAllTimeSets([]);
    setLoggedSets([]);
    // C5-P14-02 (D96): a swapped-in exercise is a zero-history first-ever
    // set (handleConfirmSwap deliberately clears prevSets/allTimeSets and
    // nulls startingWeight), so it seeds from the same end of the band as the
    // zero-history branch in the exercise loader. seededEntryRef follows.
    const carriedStart = swapCarryRef.current && swapCarryRef.current.exerciseId === newExercise?.id
      ? swapCarryRef.current.weight : null;
    const swapReps = openingReps({ exercise: newExercise, plan: { ...rebuiltRoutineEx, recommendedRepsMin: newRepMin } });
    setCurrentSet({
      ...DEFAULT_SET,
      reps: swapReps,
      ...(carriedStart != null ? { weight: carriedStart, isGhost: true } : {}),
    });
    seededEntryRef.current = { weight: carriedStart ?? DEFAULT_SET.weight, reps: swapReps };
    setGhostSet(null);
    setCluster(null);
    setClusterReps('');
    setPerSide(null);
    setExtraSetArmed(false);
    setNoteText('');
    sessionSetsRef.current = [];
  }

  // Single entry point for the exercise picker, whether it was opened to add or
  // to swap. Swap replaces the current exercise (incl. a freshly created custom
  // one); add appends and jumps to it.
  function handlePickerSelect(ex) {
    if (pickerMode === 'swap') {
      handleConfirmSwap(ex);
    } else {
      const newIndex = workoutExercises.length;
      // D227 H8: the plan's optional exercise joins at its written sets.
      const optional = planOptional.find((o) => o.exerciseId === ex?.id);
      // Review fix 4: a proper routine exercise row like the others (an id,
      // 8 to 12 reps, 120 s rest), at the sets the plan writes.
      if (optional) {
        addExerciseToWorkout(ex, {
          id: uid(), recommendedSets: optional.sets, recommendedRepsMin: 8, recommendedRepsMax: 12, restSeconds: 120,
        });
      }
      else addExerciseToWorkout(ex);
      setCurrentExerciseIndex(newIndex);
    }
    setShowExercisePicker(false);
    setPickerMode('add');
  }

  // Lane P-1: several exercises picked in one visit join the session in ONE
  // store update, in the order ticked (no flicker), and the logger lands on the
  // first of them. A single add has no undo toast, so none is added here.
  function handlePickerSelectMany(list) {
    if (!Array.isArray(list) || list.length === 0) return;
    const newIndex = workoutExercises.length;
    const entries = list.map((ex) => {
      const optional = planOptional.find((o) => o.exerciseId === ex?.id);
      const routineExercise = optional
        ? { id: uid(), recommendedSets: optional.sets, recommendedRepsMin: 8, recommendedRepsMax: 12, restSeconds: 120 }
        : null;
      return { exercise: ex, routineExercise, sets: [], _userAdded: true };
    });
    useAppStore.getState().setWorkoutExercises((cur) => [...cur, ...entries]);
    setCurrentExerciseIndex(newIndex);
    setShowExercisePicker(false);
    setPickerMode('add');
  }

  function closeExercisePicker() {
    setShowExercisePicker(false);
    setPickerMode('add');
  }

  function openAddExercisePicker() {
    setPickerMode('add');
    setShowExercisePicker(true);
  }

  // A blank workout opens on the picker: choosing the first exercise is the only thing to do on the empty page. Closing
  // it leaves that page and its Add exercise button.
  useEffect(() => {
    if (route?.params?.pickFirst && workoutExercises.length === 0) openAddExercisePicker();
    // Once, as the screen opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // L07-F10: whether the CURRENT exercise has real unsaved work sitting in
  // the entry that a Cancel/Finish tap would silently drop -- a typed-but-
  // not-yet-logged set, a cluster mid-way through its mini-sets, or an
  // unsaved note. Shared by handleCancelWorkout (widens its confirm gate)
  // and handleFinishWorkout (names the set in its existing confirm copy).
  //
  // C5-P13-02 (D96): this compared against the MODULE CONSTANT, so it was
  // true in almost every ordinary state with no user input at all. A
  // zero-history exercise seeds reps from recommendedRepsMax (the seeded
  // plans use 10, 12, 25, 30), so `reps !== DEFAULT_SET.reps` was true
  // before anything was typed; and the carry-forward after any logged set
  // puts a number in `weight`, so `weight !== ''` was true for the rest of
  // the session. Consequences: a first-time user who opened a session and
  // touched nothing got the "Discard workout?" modal, and a user who
  // finished a complete session was told "You also have an unlogged set
  // for X that will be lost" about the carried-forward copy of the set
  // they had just saved. The comparison is now against the entry's own
  // resolved baseline (seededEntryRef, written at every programmatic seed:
  // plan/history prefill, ghost, carry-forward, deload prescription), so
  // "unchanged since seeding" is not in progress. A restored draft is
  // deliberately NOT a seed -- that IS unsaved user work. The cluster,
  // perSide and noteText clauses are unchanged.
  // The seed in force when this render's entry was drawn (see entryDiffersFromSeeds).
  const drawnSeed = seededEntryRef.current;
  function hasInProgressSetEntry() {
    return !!cluster
      || !!perSide
      || noteText.trim().length > 0
      || entryDiffersFromSeeds(currentSet, [drawnSeed, seededEntryRef.current]);
  }

  // Item 4a (D141): "Discard workout" must never lose data silently and must
  // never leave a native rest-timer surface running behind a screen that's
  // gone. The delete now runs FIRST, bounded against a stuck DB (~8s), and
  // endWorkout()/navigation only fire once the delete has actually
  // succeeded; a failure keeps the user on the screen so they can retry
  // instead of quietly discarding half of the work.
  //
  // Ordering finding: endWorkout() (useAppStore.js) clears restTimerActive/
  // restTimerEndsAt directly in the store, but it is NOT one of the five
  // live-activity lifecycle call sites pinned by
  // src/lib/__tests__/liveActivity.wiring.test.js - only stopRestTimer(),
  // tickRestTimer() (natural expiry) and restoreActiveWorkout() (launch
  // sweep) call require('live-activity').endRestActivity(). So a discard
  // while a rest is running would leave the iOS Live Activity (and, on
  // Android, the rest-timer-live foreground chronometer RestTimer.js only
  // tears down via its own restTimerActive effect) counting down a session
  // that no longer exists, until it expires on its own or the next launch's
  // stale-Activity sweep. stopRestTimer() is called explicitly below
  // whenever a rest is still active at the moment of discard, closing that
  // gap without touching the store file.
  // Set drafts (`@volyume_setdraft_<workoutId>_<exerciseId>`) outlive the
  // workout they belong to unless removed, so a finish or a discard removes
  // every draft key of THIS workout. Best effort: it never blocks or fails
  // the finish or the discard. draftsClearedForRef stops the draft effect's
  // closing flush from writing one back as the screen winds down.
  function clearWorkoutDrafts(workoutId) {
    if (!workoutId) return;
    draftsClearedForRef.current = workoutId;
    const prefix = `@volyume_setdraft_${workoutId}_`;
    AsyncStorage.getAllKeys()
      .then((keys) => {
        const mine = (keys || []).filter((k) => typeof k === 'string' && k.startsWith(prefix));
        return mine.length ? AsyncStorage.multiRemove(mine) : undefined;
      })
      .catch(() => { /* best-effort: a stale draft is harmless and never blocks the finish or discard */ });
  }
  // Growth telemetry (workout_discarded): sets logged and minutes in, read
  // before the store is cleared. Never blocks the discard.
  function trackWorkoutDiscarded() {
    try {
      const st = useAppStore.getState();
      const sets = (st.workoutExercises || []).reduce((sum, e) => sum + slotAllSets(e).length, 0);
      const mins = st.workoutStartTime ? (Date.now() - st.workoutStartTime) / 60000 : 0;
      trackNow('workout_discarded', { sets: toBucket('count', sets), duration: toBucket('minutes', mins) });
      takeSessionCounts(activeWorkout?.id);
      return sets;
    } catch (_) { return 0; }
  }
  async function discardWorkout(errorSource) {
    const discardId = activeWorkout?.id;
    if (!discardId) {
      endWorkout();
      navigation.goBack();
      return;
    }
    let timer;
    const bounded = new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error('discard: timed out waiting for delete')), 8000);
    });
    try {
      // deleteIncompleteWorkout resolves false when no live row matched
      // (already deleted, or already completed elsewhere). That is not a
      // failure to discard: the session is gone, and treating it as one
      // would trap the user on a screen for a workout that no longer
      // exists (a delete that finished after the bound below, then a second
      // tap). Only a thrown delete or the bound keeps them here.
      await Promise.race([deleteIncompleteWorkout(discardId), bounded]);
      // Fresh read: the rest timer may have started, stopped or expired
      // while the delete was in flight.
      if (useAppStore.getState().restTimerActive) {
        useAppStore.getState().stopRestTimer();
      }
      clearWorkoutDrafts(discardId);
      trackWorkoutDiscarded();
      endWorkout();
      // D221 3a: a discard clears presence. Best effort.
      // eslint-disable-next-line global-require
      if (user?.id) require('../lib/community').announceTraining(user.id, false).catch(() => {});
      navigation.goBack();
      // Lead ruling 2026-12-23: no question after a discard.
    } catch (e) {
      logError(errorSource, e, { workoutId: discardId });
      toast.show('Could not discard this workout. Please try again.', { variant: 'error' });
    } finally {
      clearTimeout(timer);
    }
  }

  // Whether the stored workout still holds sets the screen no longer lists
  // (their exercise was removed). A delete inside its Undo window does not
  // count. Unknown counts as yes, so the person is asked.
  async function hasStoredSets(workoutId) {
    if (!workoutId) return false;
    try {
      const rows = await getWorkoutSetsForWorkout(workoutId);
      return rows.some((r) => !pendingDeletesRef.current.has(r.id));
    } catch (e) {
      logError('ActiveWorkoutScreen.hasStoredSets', e, { workoutId });
      return true;
    }
  }
  // The empty session's row goes with it, or it stays behind as an unfinished
  // workout. The person has already left, so a failure is only recorded.
  function removeEmptyWorkoutRow(workoutId) {
    if (!workoutId) return;
    deleteIncompleteWorkout(workoutId)
      .catch((e) => { logError('ActiveWorkoutScreen.removeEmptyWorkoutRow', e, { workoutId }); });
  }
  const cancellingRef = useRef(false);
  async function handleCancelWorkout() {
    if (cancellingRef.current) return; // a second tap while the first is reading
    cancellingRef.current = true;
    const stored = await hasStoredSets(activeWorkout?.id);
    cancellingRef.current = false;
    const store = useAppStore.getState();
    const totalSets = store.workoutExercises.reduce((sum, e) => sum + slotAllSets(e).length, 0);
    // A genuinely empty session (no logged sets AND nothing typed/in-
    // progress) can discard silently, one tap, no dialog. But a typed-not-
    // yet-logged set, an in-progress cluster, or an unsaved note is real
    // unsaved work the old totalSets===0 check discarded with zero
    // confirmation, so widen the gate to cover it with the same calm
    // discard-confirm the app already uses once any set is logged.
    if (totalSets === 0 && !hasInProgressSetEntry() && !stored) {
      clearWorkoutDrafts(activeWorkout?.id);
      // Growth telemetry (adversarial review, minor): an empty session thrown
      // away in one tap is not a discarded workout, so nothing is sent; only
      // the in-memory counters are forgotten.
      try { takeSessionCounts(activeWorkout?.id); } catch (_) { /* counters are in memory only */ }
      store.endWorkout();
      removeEmptyWorkoutRow(activeWorkout?.id);
      // eslint-disable-next-line global-require
      try { require('../lib/notifications/activeWorkout').dismissActiveWorkoutNotification(); } catch (_) {}
      navigation.goBack();
    } else {
      confirmDiscard('ActiveWorkoutScreen.discardModal');
    }
  }
  // The one discard confirm, the app's own dialog (AppAlert: the house card,
  // a muted Keep training, the destructive action in the dialog's own red
  // action role). The hand-rolled modal it replaces drew "Discard workout"
  // at the 13 dp label role, which the founder could barely read (2026-10-09,
  // D220 addendum 26). Shared by the Leave workout sheet and the stale-session sheet.
  function confirmDiscard(source) {
    appAlert('Discard workout?', 'This workout will be deleted. Your plan will not move on.', [
      { text: 'Keep training', style: 'cancel' },
      { text: 'Discard workout', style: 'destructive', onPress: () => discardWorkout(source) },
    ]);
  }

  // Hardware back never offers to throw the workout away (lead ruling
  // 2026-12-23). It closes what is open first (the logger's sheets answer
  // their own Back; a well or an edit of a logged set is closed here), then
  // minimises exactly as the logger's own minimise control does: the workout
  // keeps running in the bar above the tabs, with or without sets logged.
  // Discard stays where the person asks for it (the Leave workout sheet).
  // Through a ref so the listener, installed once, runs the LATEST handler
  // (2026-10-09 audit C7).
  const handleHardwareBack = () => {
    if (finishingRef.current) return; // a finish is saving and will leave by itself
    if (inputOpen || editingSet) {
      handleInputOk();
      // Leaving an edit saves it, the same as when the keyboard goes away.
      if (editingSet) setEditLeftTick((n) => n + 1);
      return;
    }
    handleMinimise();
  };
  const hardwareBackRef = useRef(null);
  hardwareBackRef.current = handleHardwareBack;
  // Registered only while the logger is FOCUSED (audit blocker 1): the
  // logger stays mounted under a pushed screen (How you train from "I can't
  // do this") and under the other tabs, and a listener that always answered
  // true swallowed the back press from any of them.
  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        hardwareBackRef.current?.();
        return true;
      });
      return () => sub.remove();
    }, [])
  );

  // Load the person's own "log per side" choices once; the default (unilateralExercises) waits for them.
  useEffect(() => {
    let active = true;
    Promise.all([
      loadUnilateralExercises(),
      loadUnilateralAsked(),
      AsyncStorage.getItem(SUPERSET_WALKTHROUGH_SEEN_KEY).catch(() => null),
    ]).then(([on, asked, supersetSeen]) => {
      if (!active) return;
      setUnilateralOn(on);
      setUnilateralAsked(asked);
      supersetWalkthroughSeenRef.current = supersetSeen === 'true';
      setUnilateralPrefsLoaded(true);
    }).catch(() => { if (active) setUnilateralPrefsLoaded(true); });
    return () => { active = false; };
  }, []);

  // Stale workout check (>4h since last activity). Lane P-2: runs on mount, when the
  // logger regains focus and when the app returns to the foreground, through ONE
  // pure rule (staleWorkoutCheck.js). It asks once per pause (staleOfferedForRef),
  // never during a live rest timer or an unlogged set row on the focus and
  // foreground triggers, and answering Resume stamps lastActivityAt so the next
  // ask needs another four hours of inactivity.
  const staleOfferedForRef = useRef(null);
  const loggerFocusedRef = useRef(false);
  const staleCheckRef = useRef(null);
  staleCheckRef.current = (source) => {
    const st = useAppStore.getState();
    const offer = shouldOfferResume({
      lastActivityAt: st.lastActivityAt,
      now: Date.now(),
      offeredFor: staleOfferedForRef.current,
      sheetOpen: showStaleModal,
      restActive: !!st.restTimerActive,
      hasUnloggedEntry: source === 'mount' ? false : hasInProgressSetEntry(),
      guarded: source !== 'mount',
    });
    if (!offer) return;
    staleOfferedForRef.current = st.lastActivityAt;
    setShowStaleModal(true);
  };
  useEffect(() => {
    staleCheckRef.current?.('mount');
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useFocusEffect(
    useCallback(() => {
      loggerFocusedRef.current = true;
      if (useAppStore.getState().activeWorkout?.id) staleCheckRef.current?.('focus');
      return () => { loggerFocusedRef.current = false; };
    }, [])
  );
  useEffect(() => {
    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active' && loggerFocusedRef.current && useAppStore.getState().activeWorkout?.id) {
        staleCheckRef.current?.('foreground');
      }
    });
    return () => { try { sub?.remove(); } catch (_) {} };
  }, []);

  // Load "next time" coaching notes when the workout begins
  useEffect(() => {
    if (!activeWorkout || !user?.id) return;
    const routineId = activeWorkout.routineId ?? null;
    getNextTimeNotes(user.id, routineId).then(notes => {
      // Only surface notes not already shown in this session
      const unseen = notes.filter(n => !shownNoteIdsRef.current.has(n.id));
      if (unseen.length > 0) {
        unseen.forEach(n => shownNoteIdsRef.current.add(n.id));
        setNextTimeNotes(unseen);
      }
    }).catch(() => {});
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeWorkout?.id]);

  // Superset heads-up: when the user lands on an exercise that's part of a
  // group we haven't already shown the modal for in this workout, surface a
  // clear instructional sheet so a first-timer isn't lost. Shown once per
  // group id per workout, dismissing acknowledges; unlinking removes the
  // whole group; swap opens the swap UI for the current exercise. Works for a
  // pair (two members) or a giant set (3+).
  useEffect(() => {
    if (currentSGI == null) return;
    // RC-3: once the walkthrough has ever been seen, the chip is enough.
    if (supersetWalkthroughSeenRef.current) return;
    if (acknowledgedSupersetsRef.current.has(currentSGI)) return;
    if (!pairedExerciseName) return; // safety
    // It explains what is about to happen, so once a set of the group is logged it has nothing left to say.
    if (workoutExercises.some((e) => e.supersetGroupId === currentSGI && slotAllSets(e).length > 0)) return;
    // Tag as acknowledged immediately so navigating away+back doesn't re-fire
    // before the user dismisses.
    acknowledgedSupersetsRef.current.add(currentSGI);
    // RC-3: persist at fire time (the modal owns the screen from here), so
    // the lesson shows exactly once across the account's whole life.
    supersetWalkthroughSeenRef.current = true;
    AsyncStorage.setItem(SUPERSET_WALKTHROUGH_SEEN_KEY, 'true').catch(() => {});
    setSupersetHeadsUp({
      groupId: currentSGI,
      // Every member in session order (a pair is just two; a giant set 3+).
      memberNames: groupMemberNames.length ? groupMemberNames : [exercise?.name ?? 'this exercise'],
      // F-13 (evidence A4): a circuit is not a giant set. It is announced
      // as a circuit, with its rounds and round rest, and it is NOT
      // unlinkable here - a circuit is edited in the plan, not broken
      // apart mid-session. The kind is read from the STORED prescription,
      // never from the group's size.
      isCircuit: isCircuitGroup,
      rounds: routineExercise?.recommendedSets ?? null,
      ...(currentEntry?._shortKeep > 0 ? { rounds: shortCap(routineExercise?.recommendedSets, currentEntry) } : null),
      roundRestSeconds: routineExercise?.roundRestSeconds ?? null,
    });
    hapticsVocab.selection();
    // groupMemberNames is derived from currentSGI + workoutExercises and only
    // read once, behind the acknowledged-ref gate, so it needn't re-trigger.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentSGI, pairedExerciseName, exercise?.name]);


  // Usability round one (2026-12-20, A3 / U-009): ask for the rest alert in context, never by a cold OS prompt.
  // When a rest starts, read the permission WITHOUT prompting; only 'undetermined' (never asked) and not dismissed in the
  // last 14 days shows the offer line under the strip. Granted or denied: nothing is said here (a denial is shown, and
  // opened, in Settings > Workout). The OS prompt is raised only by the person's tap on "Turn on alerts".
  const [restAlertOffer, setRestAlertOffer] = useState(false);
  useEffect(() => {
    if (!restTimerActive) { setRestAlertOffer(false); return undefined; }
    let cancelled = false;
    (async () => {
      try {
        const dismissedAt = Number(await AsyncStorage.getItem(REST_ALERT_OFFER_DISMISSED_KEY)) || 0;
        if (dismissedAt && Date.now() - dismissedAt < REST_ALERT_OFFER_QUIET_MS) return;
        const status = await getNotificationPermissionStatus();
        if (!cancelled && status === 'undetermined') setRestAlertOffer(true);
      } catch (e) {
        // Never interrupt a rest over an offer or a permission read.
        logError('ActiveWorkoutScreen.restAlertOffer', e, {});
      }
    })();
    return () => { cancelled = true; };
  }, [restTimerActive]);
  // The rest length sheet says so when the phone has Volyume's notifications turned off (a refusal only: never asked is the
  // offer above). Read each time it opens, so coming back from the phone's settings is seen.
  const [restAlertsDenied, setRestAlertsDenied] = useState(false);
  const restSheetOpen = showRestLengthFor != null || showRestSheet;
  useEffect(() => {
    if (!restSheetOpen) return undefined;
    let cancelled = false;
    const read = () => getNotificationPermissionStatus()
      .then((status) => { if (!cancelled) setRestAlertsDenied(status === 'denied'); })
      .catch(() => {}); // unknown says nothing
    read();
    const sub = AppState.addEventListener('change', (next) => { if (next === 'active') read(); });
    return () => { cancelled = true; try { sub?.remove(); } catch (_) { /* best effort */ } };
  }, [restSheetOpen]);
  async function handleRestAlertTurnOn() {
    setRestAlertOffer(false);
    try {
      await requestNotificationPermissions();
    } catch (e) {
      logError('ActiveWorkoutScreen.restAlertTurnOn', e, {});
    }
  }
  function handleRestAlertNotNow() {
    setRestAlertOffer(false);
    AsyncStorage.setItem(REST_ALERT_OFFER_DISMISSED_KEY, String(Date.now())).catch(() => {}); // best effort: worst case the line shows again
  }

  // Workout timer, always derived from workoutStartTime so backgrounding never
  // causes drift. Re-syncs on every tick and on app-foreground events.
  // Logger rebuild stage A (D220, 12-BUILD-SPEC section 1.6): the visible
  // clock is SessionClock, ticking on its own; this effect now ticks every
  // 15 seconds, the throttle the lock-screen notification refresh below
  // already applied, so the whole screen no longer re-renders once a second.
  useEffect(() => {
    if (!workoutStartTime) return;

    function syncElapsed() {
      setElapsedSeconds(Math.floor((Date.now() - workoutStartTime) / 1000));
    }

    syncElapsed();
    if (IS_JEST) return undefined;
    timerRef.current = setInterval(syncElapsed, 15_000);

    const appStateSub = AppState.addEventListener('change', nextState => {
      if (nextState === 'active') syncElapsed();
    });

    return () => {
      clearInterval(timerRef.current);
      // Subscription remove() can throw on corrupt subscription objects (rare
      // but possible after RN reload). Swallow so the rest of the cleanup
      // continues; the worst case is one orphan listener until next reload.
      try { appStateSub?.remove(); } catch (_) {}
      // Drop any pending log-flash reset so it doesn't run on an unmounted
      // component (cancel + finish workout mid-flash would otherwise throw a
      // React warning).
      // D44: same guard for the group-focus banner reset (finish/cancel
      // within 2.5s of a superset jump would otherwise set state after
      // unmount).
      if (groupFocusTimeoutRef.current) clearTimeout(groupFocusTimeoutRef.current);
    };
  }, [workoutStartTime]);

  // Persistent lock-screen / shade notification. Mirrors current
  // exercise + set + elapsed time so the user sees their workout
  // state without unlocking. Two update paths:
  //
  //   1. Real-time updates (immediate, no throttle), fire whenever
  //      the user-visible state changes: current exercise, set count,
  //      target set count. The notification re-presents on the next
  //      render tick so the lock screen always shows the same set the
  //      user just logged, not the one before. Previously the 15s
  //      throttle dropped these updates and the user saw stale state
  //      until the next tick passed the throttle window.
  //
  //   2. Elapsed-time refresh (throttled to 15s), keeps the "12:34"
  //      counter in the notification body roughly fresh without
  //      hammering the notification manager every second.
  //
  // Splitting the two paths into separate effects means the
  // dependency arrays don't fight each other and we get instant
  // feedback on user actions + cheap upkeep on the timer.
  const lastNotifUpdateRef = useRef(0);
  // F-13: the circuit round derived further down (circuitRound), mirrored
  // into a ref so the two notification effects above it can read the
  // latest value without depending on a binding declared after them.
  // Plain mirror of a rendered value, no side effect.
  const circuitRoundRef = useRef(null);

  // Path 1: immediate update on state change.
  useEffect(() => {
    if (!workoutStartTime || !activeWorkout) return;
    lastNotifUpdateRef.current = Date.now();
    // eslint-disable-next-line global-require
    const { showActiveWorkoutNotification } = require('../lib/notifications/activeWorkout');
    showActiveWorkoutNotification({
      workoutName: activeWorkout?.name,
      elapsedSeconds,
      // Count only WORKING sets towards the index. Including warm-ups
      // produced "Set 3 of 2" on the lock-screen / persistent
      // notification when the user logged a warm-up before the first
      // working set. totalSetsForExercise is the *working* target.
      // F-13 (evidence A5): a circuit station counts ROUNDS, and the round
      // is the circuit's own (circuitRoundRef), not this station's set
      // count - the lock screen must not contradict the chip on screen.
      currentSetIndex: circuitRoundRef.current?.round ?? (countProgressSets(loggedSets) + 1),
      totalSetsForExercise: adjustedSetCount, // COMP-015: reflect any session adjustment
      isCircuit: !!circuitRoundRef.current,
      exerciseName: exercise?.name,
    }).catch(() => {});
    // Intentionally exclude elapsedSeconds, that's handled by
    // the throttled effect below. This effect responds only to
    // user-driven state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeWorkout?.id, loggedSets?.length, exercise?.name, adjustedSetCount, workoutStartTime]);

  // Path 2: throttled elapsed-time refresh.
  useEffect(() => {
    if (!workoutStartTime || !activeWorkout) return;
    const now = Date.now();
    if (now - lastNotifUpdateRef.current < 15_000) return;
    lastNotifUpdateRef.current = now;
    // eslint-disable-next-line global-require
    const { showActiveWorkoutNotification } = require('../lib/notifications/activeWorkout');
    showActiveWorkoutNotification({
      workoutName: activeWorkout?.name,
      elapsedSeconds,
      // Count only WORKING sets towards the index. Including warm-ups
      // produced "Set 3 of 2" on the lock-screen / persistent
      // notification when the user logged a warm-up before the first
      // working set. totalSetsForExercise is the *working* target.
      currentSetIndex: circuitRoundRef.current?.round ?? (countProgressSets(loggedSets) + 1),
      totalSetsForExercise: adjustedSetCount, // COMP-015
      isCircuit: !!circuitRoundRef.current, // F-13: "Round n of m" on a circuit
      exerciseName: exercise?.name,
    }).catch(() => {});
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [elapsedSeconds, activeWorkout, loggedSets?.length, exercise?.name, adjustedSetCount, workoutStartTime]);

  // Dismiss the persistent notification on screen unmount. Belt-and-
  // braces because endWorkout() / handleFinishWorkout also clear it,
  // but the unmount cleanup catches navigation-away cases.
  useEffect(() => () => {
    // eslint-disable-next-line global-require
    const { dismissActiveWorkoutNotification } = require('../lib/notifications/activeWorkout');
    dismissActiveWorkoutNotification().catch(() => {});
  }, []);

  // Lock-screen rest-timer "Log set" action. The ±15s / Skip-rest
  // buttons are handled in the notifications listener (they only touch the
  // store), but completing a set runs through the shared in-app path
  // (cluster vs normal handling), so it must fire here on the screen. The
  // action opens the app to the foreground; this listener picks it up and
  // runs handleCompleteSetPress, but ONLY when a rest is actually running,
  // so a stale tap is ignored. handleCompleteSetPressRef keeps the latest
  // closure without re-installing the listener every render.
  const handleCompleteSetPressRef = useRef(null);
  const completeSetInFlightRef = useRef(false);
  // Tracks whether the current set is still an unconfirmed ghost prefill, so the
  // lock-screen "Log set" action below can refuse to log values the user
  // hasn't actually entered.
  const currentSetGhostRef = useRef(false);
  useEffect(() => {
    // eslint-disable-next-line global-require
    const Notifications = require('expo-notifications');
    const sub = Notifications.addNotificationResponseReceivedListener((response) => {
      const data = response?.notification?.request?.content?.data;
      if (data?.type !== 'rest_timer') return;
      const actionId = response?.actionIdentifier;
      if (actionId === 'add_exercise') {
        // L07-F4: opening the picker is a plain UI action, not a set-logging
        // or rest-math call, so unlike complete_set it doesn't need the
        // active-rest guard below -- adding an exercise still makes sense
        // even if the rest happened to end just before the tap landed. It
        // still requires a live workout so a stale tap on a notification
        // left over from a finished/discarded session is a no-op.
        const stAdd = useAppStore.getState();
        if (!stAdd.activeWorkout?.id) return;
        try { openAddExercisePicker(); } catch (_) { /* never crash on a tap */ }
        return;
      }
      if (actionId !== 'complete_set') return;
      // Active-rest guard: only act on a live, running rest.
      const st = useAppStore.getState();
      if (!st.activeWorkout?.id || !st.restTimerActive) return;
      // Don't blind-log from the lock screen. If the current set is still a
      // ghost (the suggested next-set prefill the user hasn't confirmed),
      // tapping "Log set" would log a set they may not have performed,
      // so just let opensAppToForeground bring them in to confirm. When they've
      // entered real values (not a ghost), complete it one-tap as before.
      if (currentSetGhostRef.current) return;
      try { handleCompleteSetPressRef.current?.(); } catch (_) { /* never crash on a tap */ }
    });
    return () => { try { sub?.remove(); } catch (_) {} };
  }, []);

  // Before the load below, which may set it for the exercise it opens.
  useEffect(() => { setUseLastRunId(null); }, [currentExerciseIndex]);

  // Load previous performance and set defaults when exercise changes, and when its history lands late on a new phone
  const lateHistory = useHistoryArrival(exercise?.id, () => hasInProgressSetEntry() || currentSet.setType === 'warmup' || completeSetInFlightRef.current);
  useEffect(() => {
    if (!exercise || !activeWorkout) return;
    sessionSetsRef.current = [];
    // Swap at once so the UI never shows a previous exercise's data: this
    // slot's own sets come from the store, not from the reads below, so a set
    // logged while they run is numbered after them, and a failed read never
    // hides sets that are stored.
    const liveSlotSets = () => {
      const entry = useAppStore.getState().workoutExercises[currentExerciseIndex];
      return entry?.exercise?.id === exercise.id ? (entry.sets || []) : [];
    };
    setLoggedSets(liveSlotSets());
    setPrevSets([]);
    setAllTimeSets([]);
    historyLoadedRef.current = false;
    historyExerciseRef.current = null;
    // The plan's own reps while the history is read, never a stock 8 that then changes under the thumb.
    // With no plan row the range is the exercise's own, the one a saved routine is given for it.
    const ownRange = routineExercise?.recommendedRepsMin == null && !isTimedExercise(exercise) ? addedRepRange(exercise) : null;
    const opensAt = ownRange?.repsMin ?? openingReps({ exercise, plan: routineExercise });
    setCurrentSet({ ...DEFAULT_SET, reps: opensAt });
    seededEntryRef.current = { weight: DEFAULT_SET.weight, reps: opensAt };
    setGhostSet(null);
    // Campaign 20 Phase 2: the evidence packet and any user override are
    // exercise-scoped (design section 9.4/14) - clear immediately so a fast
    // exercise switch never carries the old exercise's packet or override
    // into the new one before loadHistory's fresh packet lands.
    setPacketBase(null);
    setOverrideLoad(null);
    setOverrideReps(null);
    presentedPrescriptionRef.current = null;
    setNoteText('');
    // An unfinished cluster belongs to the exercise it was started on;
    // abandon it on any exercise change (incl. superset auto-jump) so
    // its banner can't carry stale reps onto the next exercise. A
    // part-way-through per-side set is the same shape of risk.
    setCluster(null);
    setClusterReps('');
    setPerSide(null);

    // Guard so that async state updates don't land after the exercise
    // changes (rapid swap) or the screen unmounts mid-load. Without this,
    // a fast tap on the next-exercise button + slow DB read could
    // overwrite the new exercise's fresh state with stale data from the
    // previous exercise.
    let cancelled = false;

    // C18: the SAME authoritative position Home and Plans read. Words only (the recovery label, the finish question), so
    // the weights never wait for it. Train shows the GATED recovery state, so it cannot announce a recovery week Home is
    // correctly withholding.
    async function showProgrammePosition(currentWeek) {
      let pos = null;
      try {
        // eslint-disable-next-line global-require
        const { resolveProgrammePosition } = require('../lib/programmePosition');
        pos = await resolveProgrammePosition(user?.id);
      } catch (_) { /* progression is best-effort here */ }
      if (cancelled) return;
      if (pos?.recoveryState) setRecoveryState(pos.recoveryState);
      else setRecoveryState(currentWeek.recoveryState ?? null);
      setProgrammePosition(pos);
    }

    async function loadHistoryReads() {
      // The reads are lib/loggerHistory's, begun at the tap on Start, before this screen was drawn: begun here they
      // waited out several draws of it, and the weights stood empty for seconds.
      const taken = takeLoggerHistory({
        userId: user?.id, exerciseId: exercise.id, workoutId: activeWorkout.id, routineId: activeWorkout?.routineId ?? null,
      });
      // Already in: no wait at all, so the weights are in the same redraw as the resets above.
      const {
        lastN, allTime, localAuthored, currentWeek, rawHistory, stampedHistory,
      } = taken.then ? await taken : taken;
      if (cancelled) return;
      const prev = lastN[0] || [];

      // Layoff: days since this exercise was last trained (design section
      // 10.5) - the resolver applies the more-than-14-day 0.9 reduction itself, to every lifter (no age gate).
      const lastTs = (rawHistory[0]?.sets || []).reduce((m, s) => Math.max(m, s.createdAt ?? s.created_at ?? 0), 0);
      const layoffDays = lastTs > 0 ? Math.floor((Date.now() - lastTs) / (24 * 60 * 60 * 1000)) : null;

      // Warm-up sets are no longer forced on the first set of every
      // exercise. Forcing every exercise to start with a warm-up that
      // the user has to click through (or change the set type to
      // skip) is the friction the user kept hitting, they don't want
      // it. The default is now a clean working set. Users who want a
      // warm-up first tap the "Add warm-up set" button which flips
      // the current entry to warmup with sensible defaults.

      // Read the current mesocycle week for the deload state + prescription,
      // BEFORE assembling the packet: senior.isDeload/deloadTargets/
      // blockFinished are packet INPUTS (design section 14, Law F), so this
      // fetch has to land before the resolver can seed the entry.
      let localIsDeloadWeek = false;
      let localBlockFinished = false;
      let localDeloadTargets = null; // {weight, reps} pairs, the packet's shape
      let deloadRirSeed = null; // generateDeloadPrescription's own fixed RIR
      let localDifferences = null;
      try {
        if (currentWeek) {
          localIsDeloadWeek = !!currentWeek.isDeload;
          localBlockFinished = !!currentWeek.awaitingDecision;
          // If this is a deload week, generate deload prescription from
          // week-1 sets - now a SENIOR INPUT to the resolver
          // (packet.senior.deloadTargets, design section 14 Law F) rather
          // than a separate setTargets/currentSet write: the resolver's own
          // SENIOR_RECOVERY_HOLD branch below is what actually seeds the box.
          if (currentWeek.isDeload && currentWeek.mesocycleId && exercise?.id && !localAuthored) {
            // G2 / item 17 (owner 2026-10-20): the recovery week starts from
            // what the lifter actually used LAST time (their most recent
            // session of this exercise), not the block's week-1 weights, so
            // "the same exercises and weights" (weeklyCoach deloadNote) is
            // true. Week-1 sets stay as the fallback when there is no
            // earlier session. Fewer sets still come from weeklyAllocation.
            // A session already done inside the recovery week is skipped, so
            // a second recovery session never halves the reps twice.
            const lastBeforeRecovery = rawHistory.find(
              (h) => !(h.mesocycleWeekId && h.mesocycleWeekId === currentWeek.id),
            );
            // A myo-rep or rest-pause row holds the SUM of its reps, so it never
            // sizes a recovery set (engine review 2026-12-24, 3.15).
            const sizesRecoverySet = (r) => !['warmup', 'myo_reps', 'rest_pause'].includes(r?.setType ?? r?.set_type ?? 'straight');
            const lastSessionSets = (lastBeforeRecovery?.sets || []).filter(
              (r) => sizesRecoverySet(r) && Number(r?.weight) > 0,
            );
            const startingSets = lastSessionSets.length > 0
              ? lastSessionSets.map((r) => ({
                weight: r.weight,
                actualReps: r.actualReps ?? r.actual_reps ?? r.reps,
                setType: r.setType ?? r.set_type ?? 'straight',
                rir: r.rir,
              }))
              : await getWeek1SetsForExercise(currentWeek.mesocycleId, exercise.id);
            const week1Sets = startingSets.filter(sizesRecoverySet);
            if (cancelled) return;
            if (week1Sets.length > 0) {
              // First-half prescription: the weight used last time, reps down by about three (T2, deloadRepsFor), fewer sets from the plan
              const deloadTargets = generateDeloadPrescription(week1Sets, true);
              if (deloadTargets.length > 0) {
                localDeloadTargets = deloadTargets.map(t => ({ weight: t.weight, reps: t.reps }));
                deloadRirSeed = deloadTargets[0]?.rir ?? null;
                // C18: describe what THIS prescription actually changed,
                // measured against the baseline it was built from, rather
                // than asserting a generic reduction. Built from last time's
                // weights, so "lighter weights" is never claimed.
                localDifferences = describePrescriptionDifferences(week1Sets, deloadTargets);
              }
            }
          }
        }
      } catch (_e) {}
      if (cancelled) return;

      // Readiness/re-entry senior context, derived FRESH from the
      // just-fetched mesocycle week (not the render-scope isDeloadWeek
      // state, which has not caught up with localIsDeloadWeek yet on the
      // very first exercise load of a session) - keeps this seed's senior
      // gate exact rather than one render stale.
      const localReEntryEaseActive = !localIsDeloadWeek && !readinessDismissed && !!activeWorkout?.reEntryEaseApplied;
      const localReadinessTweak = !localIsDeloadWeek && !readinessDismissed
        ? resolveSessionEasingTweak({
          intent: activeWorkout?.preWorkoutIntent ?? null,
          chips: { sleepQuality: activeWorkout?.sleepQuality, energyScore: activeWorkout?.energyScore },
          reEntryEaseActive: localReEntryEaseActive,
        })
        : null;
      const localReadinessReduces = !!localReadinessTweak?.reduces && !readinessDismissed;

      // The packet's fixed inputs for this exercise load - stored so every
      // later re-resolution (each logged set in handleCompleteSet, every
      // readiness change in the `packet` useMemo above) rebuilds from these
      // SAME raw rows purely in memory. No further DB reads until the next
      // exercise change.
      const base = {
        exercise: {
          id: exercise.id,
          exerciseType: exercise?.exerciseType || 'weight_reps',
          category: exercise?.exerciseCategory || exercise?.exercise_category || 'compound',
          incrementKg: exercise?.incrementKg ?? exercise?.increment_kg ?? null,
          // Final pass S1 (certification 2026-09-05): the bell ladder in
          // livePrescription reads this; without it a 16 kg kettlebell
          // prefilled 16.75 kg. Category first, raw string as the fallback.
          equipmentCategory: exercise?.equipmentCategory ?? exercise?.equipment_category ?? exercise?.equipment ?? null,
          // Engine review 2026-12-24 (3.8): on an assistance machine less weight is harder.
          loadSemantics: exercise?.loadSemantics ?? exercise?.load_semantics ?? null,
          units,
          loadUnits: entryUnit,
          barKg: barKgFor(barWeight, 'kg'),
        },
        prescription: {
          repsMin: ownRange?.repsMin ?? routineExercise?.recommendedRepsMin,
          repsMax: ownRange?.repsMax ?? routineExercise?.recommendedRepsMax,
          targetSets: routineExercise?.recommendedSets ?? null,
          startingWeight: routineExercise?.startingWeight ?? null,
          goal: null,
        },
        rawHistory: stampedHistory,
        senior: {
          isDeload: localIsDeloadWeek,
          deloadTargets: localDeloadTargets,
          blockFinished: localBlockFinished,
          layoffDays,
        },
        authored: localAuthored,
      };
      // Everything the reads found goes to the screen in one draw, with the entry below: there is no wait from here to the
      // seed, so Best, Last and the weights appear together. Each draw in between cost a whole redraw of this screen.
      setPrevSets(prev);
      setAllTimeSets(allTime);
      historyLoadedRef.current = true;
      historyExerciseRef.current = exercise.id;
      // Read now, not from the render that started this load: a set may have
      // been logged since.
      setLoggedSets(liveSlotSets());
      if (currentWeek) {
        setIsDeloadWeek(localIsDeloadWeek);
        setBlockFinished(localBlockFinished);
        if (localDifferences) setRecoveryDifferences(localDifferences);
        showProgrammePosition(currentWeek);
      }
      setPacketBase(base);
      setOverrideLoad(null);
      setOverrideReps(null);

      // Seed the CURRENT entry from the resolver's prescription for the next
      // position (workingLogged + 1) - replacing the best-anchor seed, the
      // zero-history seed and the ghost overlay in one call (design section
      // 2's production trace of what this replaces, at the campaign
      // baseline commit d9f8d105). today.working carries any sets already
      // logged for this exercise earlier in the session (a superset
      // jump-back), so the resolver's own current-session evidence rule
      // (Law B) already applies here, not just after the next log.
      const allLoggedForExercise = liveSlotSets();
      const localPacket = assembleEvidencePacket({
        exercise: base.exercise,
        prescription: base.prescription,
        senior: {
          ...base.senior,
          readinessTweak: localReadinessTweak,
          reEntryEaseActive: localReEntryEaseActive,
          readinessReductionActive: localReadinessReduces,
        },
        rawHistory: base.rawHistory,
        rawToday: allLoggedForExercise,
        overrideLoad: null,
        overrideReps: null,
        now: Date.now(),
        authored: base.authored,
      });
      const seedPos = countProgressSets(allLoggedForExercise) + 1;
      // EL-10: a circuit station or ballistic exercise never receives an
      // automatic load-step suggestion (livePrescription's own TYPE GATE
      // reads this and falls back to history-only).
      const seedPrescription = targetFor(localPacket, { index: seedPos, evidenceClass: currentEvidenceClass }, allLoggedForExercise);
      presentedPrescriptionRef.current = { pos: seedPos, prescription: seedPrescription };
      // Founder Ruling 1 (B-plus): HIGH/MEDIUM confidence puts the
      // prescription in the REAL boxes as committed, ghost-styled values;
      // LOW confidence already falls back to the factual reference/starting
      // weight/blank inside resolveSetPrescription itself (its own `weight`
      // and `prefill` fields already encode that fallback), so no separate
      // confidence branch is needed here. C5-P14-02: the resolver's
      // FIRST_TIME_BAND reps target is band.min, so a genuinely blank-weight
      // first exposure still seeds reps at the bottom of the band.
      // Founder ruling 2026-10-09 (D220 addendum 28): when the resolver has
      // no weight, the next set repeats the last working set logged this
      // session for the exercise ("it had a weight from set 1 ... it should
      // take the weight from set 1 and repeat it"), never an empty well
      // beside a Last figure. A first set with no history stays blank.
      const lastWorking = [...allLoggedForExercise].reverse().find(isWorkingSetRow) || null;
      const carriedWeight = lastWorking && lastWorking.weight != null && lastWorking.weight !== '' ? lastWorking.weight : null;
      const carriedReps = lastWorking ? (lastWorking.actualReps ?? lastWorking.reps ?? null) : null;
      // The engine sets no time for a hold or a carry: its target there is a rep count, so the time comes from last time.
      const lastDone = prev.filter(isWorkingSetRow);
      const timedSeconds = isTimedExercise(exercise)
        ? openingReps({ exercise, plan: routineExercise, last: lastDone[seedPos - 1] ?? lastDone[lastDone.length - 1] }) : null;
      const seededWeight = seedPrescription.prefill ? (seedPrescription.weight ?? carriedWeight ?? '') : (carriedWeight ?? '');
      // Where the engine gives no numbers (not prefilled), the set inherits the preceding working set's reps.
      const seededReps = seedPrescription.prefill && seedPrescription.repsTarget != null ? seedPrescription.repsTarget : (carriedReps ?? timedSeconds ?? seedPrescription.repsTarget ?? DEFAULT_SET.reps);
      const seeded = {
        weight: seededWeight,
        reps: seededReps,
        isGhost: seedPrescription.prefill && seedPrescription.weight != null,
      };
      // LOC-860 (F-179): a swapped-in exercise with no history of its own
      // starts from the weight the slot had, as a suggestion (isGhost), so the
      // lifter does not retype it and F-180's confirmation still applies.
      // A carry meant for another exercise is stale: the slot has changed.
      if (swapCarryRef.current && swapCarryRef.current.exerciseId !== exercise.id) swapCarryRef.current = null;
      const swapCarry = swapCarryRef.current && swapCarryRef.current.exerciseId === exercise.id
        ? swapCarryRef.current.weight : null;
      if (swapCarry != null && (seeded.weight === '' || seeded.weight == null)) {
        seeded.weight = swapCarry;
        seeded.isGhost = true;
      }
      // LOC-860 (F-169): the deload and reduction weeks prescribe an effort
      // (the senior-hold deload's fixed RIR; the authored reduction week's
      // compound 3, isolation 2 to 3 reps in reserve). It is a TARGET, kept
      // on the entry as targetRir and never saved: `rir` on a stored set is
      // how the set felt, and loggedSetFields only ever writes the lifter's.
      if (localIsDeloadWeek && deloadRirSeed != null && seedPrescription.provenance === PROVENANCE.SENIOR_RECOVERY_HOLD) {
        seeded.targetRir = deloadRirSeed;
      }
      if (localAuthored?.phase === 'reduction' && Number.isFinite(localAuthored.rirTarget)) {
        seeded.targetRir = localAuthored.rirTarget;
      }
      // An exercise the person added, done before: last workout's sets come back as suggestions, one tick each, instead of
      // the coach's three rows. Where today is meant to be lighter only the count does (lastSessionPlan).
      const again = currentSGI == null ? lastSessionPlan({
        entry: currentEntry,
        lastSets: lastDone,
        position: seedPos,
        coach: seedPrescription,
        // "Sharp" and "average" are answers too, and neither eases anything: only a reduction counts.
        eased: localIsDeloadWeek || !!localAuthored || localReadinessReduces,
        most: localDeloadTargets?.length ?? null,
        layoffDays,
        assisted: base.exercise.loadSemantics === 'assisted',
      }) : null;
      if (again) {
        useAppStore.getState().setWorkoutExercises((list) => list.map((e, i) => (
          i === currentExerciseIndex && e?.exercise?.id === exercise.id ? { ...e, _lastSets: { exerciseId: exercise.id, count: again.count } } : e
        )));
        if (again.follow) {
          setUseLastRunId(exercise.id);
          if (again.set) {
            const lastEntry = lastEntryFor({ set: again.set }, setTableKind === 'reps_only' || setTableKind === 'duration', seeded.reps);
            Object.assign(seeded, { weight: lastEntry.weight, reps: lastEntry.reps, isGhost: true });
          }
        }
      }
      setCurrentSet({ ...DEFAULT_SET, ...seeded });
      seededEntryRef.current = { weight: seeded.weight, reps: seeded.reps };
      audit('workout.prescription.presented', {
        exerciseId: exercise.id,
        provenance: seedPrescription.provenance,
        confidence: seedPrescription.confidence,
        position: seedPos,
      });

      // Restore an in-progress draft (typed but not yet logged) so backgrounding
      // or a cold relaunch mid-set doesn't wipe what the user just entered. Only
      // restores when it belongs to THIS set position, so it never lands a stale
      // value on the wrong set.
      try {
        const raw = await AsyncStorage.getItem(`@volyume_setdraft_${activeWorkout.id}_${exercise.id}`);
        if (!cancelled && raw) {
          const draft = JSON.parse(raw);
          // The same count the save uses (countProgressSets), and a draft with
          // reps alone restores too (D220 addendum 30, audit C15).
          const nextCount = countProgressSets(liveSlotSets());
          const draftHasValue = draft && ((draft.weight !== '' && draft.weight != null) || (draft.reps !== '' && draft.reps != null));
          if (draft && draft.workingCount === nextCount && draftHasValue) {
            // A draft that says pounds is converted to the kilograms the logger holds; one with no unit (written
            // before the unit was stored) or in kilograms is read as it always was.
            const draftWeight = (draft.unit === 'lb' || draft.unit === 'lbs') && draft.weight !== '' && draft.weight != null
              && Number.isFinite(entryTextToKg(draft.weight, 'lbs'))
              ? String(entryTextToKg(draft.weight, 'lbs'))
              : draft.weight;
            setCurrentSet(cs => ({
              ...cs,
              weight: draftWeight,
              reps: draft.reps ?? cs.reps,
              rir: draft.rir ?? cs.rir,
              setType: draft.setType || cs.setType,
              ...toFailureFields(isToFailure(draft)),
              // Lead fix (Stage 15 review): a draft is USER-TYPED work from a
              // previous app run, never the app's own suggestion. Clearing
              // the ghost flag here keeps the untouched-ghost re-seed effect
              // (below, near `prescriptions`) from ever overwriting a
              // restored draft with a recomputed prescription.
              isGhost: false,
            }));
            // LOC-832: a lined-up warm-up ramp lives in memory, so it comes
            // back with the entry it was saved beside, or the remaining
            // warm-ups would vanish on a return to this exercise or a relaunch.
            const restoredQueue = restoreWarmupQueue(draft, exercise.id);
            if (restoredQueue) {
              setWarmupQueue(restoredQueue);
              const anchor = restoredQueue.resume ? parseDecimalInput(restoredQueue.resume.weight) : NaN;
              if (Number.isFinite(anchor) && anchor > 0) rampAnchorRef.current = anchor;
            }
          }
        }
      } catch (_) { /* draft restore is best-effort */ }
    }

    // D220 addendum 27 (audit A2): one thrown read used to reject unhandled and
    // leave the row blank with no trace; it is logged here and the load ends
    // cleanly (the cancelled guard inside the reads is untouched).
    async function loadHistory() {
      try {
        await loadHistoryReads();
      } catch (e) {
        logError('ActiveWorkoutScreen.loadHistory', e, { exerciseId: exercise?.id });
      } finally {
        // The draft may save from here on (audit D1b); see the draft effect.
        if (!cancelled) draftArmedRef.current = true;
      }
    }

    draftArmedRef.current = false;
    loadHistory();
    return () => { cancelled = true; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exercise?.id, currentExerciseIndex, lateHistory]);

  // Persist the in-progress set draft so leaving the app mid-set doesn't wipe
  // what was typed. iOS routinely terminates a memory-heavy app's JS process
  // while you're in another app, then remounts this screen on return (looks
  // like "I just switched apps"), the in-memory entry would otherwise be lost.
  // Keyed per workout + exercise, tagged with the working-set index so it only
  // restores onto the same set (see loadHistory). An empty weight clears it.
  const draftSaveTimer = useRef(null);
  const draftRef = useRef(null);
  const draftArmedRef = useRef(false);
  const draftsClearedForRef = useRef(null); // workout id whose drafts a finish or discard removed
  // Closing flush: the pending (debounced) payload is written when the
  // workout or exercise changes or the screen goes, instead of being lost
  // with its cleared timer. Declared BEFORE the draft effect so its cleanup
  // runs first, while the timer is still pending.
  useEffect(() => () => {
    const pending = draftRef.current;
    if (!draftSaveTimer.current || !pending) return;
    if (draftsClearedForRef.current && pending.key.startsWith(`@volyume_setdraft_${draftsClearedForRef.current}_`)) return;
    if (pending.payload) AsyncStorage.setItem(pending.key, JSON.stringify(pending.payload)).catch(() => {});
    else AsyncStorage.removeItem(pending.key).catch(() => {});
  }, [activeWorkout?.id, exercise?.id]);
  // Slice 3 (2026-12-18): the sets a lifter added or removed per exercise (targetAdjustments) must survive an app kill, as the
  // typed-but-unlogged numbers do. Same store as the set drafts, under the same per-workout prefix
  // (`@volyume_setdraft_<workoutId>_targets`), so the finish and the discard that remove every draft of the workout remove this
  // too, and draftsClearedForRef stops a write after that. Read once per workout; what the lifter did before the read came
  // back wins over what was saved.
  const targetsLoadedForRef = useRef(null);
  useEffect(() => {
    const workoutId = activeWorkout?.id;
    if (!workoutId) return undefined;
    let cancelled = false;
    AsyncStorage.getItem(`@volyume_setdraft_${workoutId}_targets`)
      .then((raw) => {
        if (cancelled) return;
        let saved = null;
        try { saved = raw ? JSON.parse(raw) : null; } catch (_) { saved = null; }
        if (saved && typeof saved === 'object' && !Array.isArray(saved)) {
          const clean = {};
          Object.keys(saved).forEach((id) => { if (Number.isFinite(saved[id]) && saved[id] !== 0) clean[id] = saved[id]; });
          setTargetAdjustments((now) => ({ ...clean, ...now }));
        }
      })
      .catch(() => { /* best-effort: no saved adjustments is the ordinary case */ })
      .finally(() => { if (!cancelled) targetsLoadedForRef.current = workoutId; });
    return () => { cancelled = true; };
  }, [activeWorkout?.id]);
  useEffect(() => {
    const workoutId = activeWorkout?.id;
    // Not before the saved map has been read: writing the empty initial map would erase it.
    if (!workoutId || targetsLoadedForRef.current !== workoutId) return;
    if (draftsClearedForRef.current === workoutId) return;
    const key = `@volyume_setdraft_${workoutId}_targets`;
    const live = {};
    Object.keys(targetAdjustments).forEach((id) => { if (targetAdjustments[id]) live[id] = targetAdjustments[id]; });
    if (Object.keys(live).length) AsyncStorage.setItem(key, JSON.stringify(live)).catch(() => {});
    else AsyncStorage.removeItem(key).catch(() => {});
  }, [targetAdjustments, activeWorkout?.id]);
  useEffect(() => {
    if (!activeWorkout?.id || !exercise?.id) { draftRef.current = null; return undefined; }
    // Not before this exercise's load has had its chance to restore (audit
    // D1b): on mount the entry is the default set, and a save or a clear
    // from that state raced the restore's read and could delete the typed
    // draft the restore exists for (or save the default reps over it).
    if (!draftArmedRef.current) return undefined;
    const key = `@volyume_setdraft_${activeWorkout.id}_${exercise.id}`;
    const workingCount = countProgressSets(loggedSets);
    const w = currentSet?.weight;
    const r = currentSet?.reps;
    // A reps-only or timed exercise never holds a weight, so its draft is
    // its reps (D220 addendum 30, audit C15).
    const kindNow = exercise?.exerciseType;
    const noWeight = kindNow === 'reps_only' || kindNow === 'duration';
    // Only typed work is a draft (audit D1a): the app's own untouched seed
    // saved as a draft came back on every revisit as if it were typed, in
    // primary ink, and the ghost re-seed stopped following edits.
    // "Typed" is the same answer the confirming tap uses (LOC-860, F-180):
    // numbers that differ from the seed, or that the lifter confirmed or
    // typed. An untouched seed written with the ghost flag false (the
    // hand-over from a warm-up, a carried weight) is not a draft: restored,
    // it would differ from the fresh seed and log on one tap as typed. A
    // warm-up row is kept as a draft because its lined-up ramp rides with it.
    const savedConfirm = confirmedSuggestionRef.current;
    const lifterInput = currentSet?.setType === 'warmup' || entryIsLifterInput({
      entry: currentSet,
      seed: seededEntryRef.current,
      confirmed: savedConfirm && savedConfirm.key === `${exercise.id}|${loggedSets.length}` ? savedConfirm : null,
    });
    const hasValue = lifterInput && (noWeight ? (r !== '' && r != null) : (w !== '' && w != null));
    const payload = !hasValue ? null
      : {
        workingCount,
        weight: currentSet.weight,
        // The unit of `weight` (audit P3, owner order 19 Dec 2026). The logger holds every load in kilograms, so this is
        // always 'kg'; it is written so a restore never has to guess, and a draft in pounds is converted when it is read.
        unit: 'kg',
        reps: currentSet.reps,
        rir: currentSet.rir,
        setType: currentSet.setType,
        ...carryToFailure(currentSet),
        // The lined-up warm-ups still to come travel with the warm-up entry.
        ...(warmupQueue && warmupQueue.exerciseId === exercise.id
          ? { warmupQueue: { rows: warmupQueue.rows, resume: warmupQueue.resume } }
          : {}),
      };
    draftRef.current = { key, payload }; // mirror for the immediate background flush
    if (draftSaveTimer.current) clearTimeout(draftSaveTimer.current);
    draftSaveTimer.current = setTimeout(() => {
      draftSaveTimer.current = null; // written: nothing left pending for the closing flush
      if (payload) AsyncStorage.setItem(key, JSON.stringify(payload)).catch(() => {});
      else AsyncStorage.removeItem(key).catch(() => {});
    }, 250);
    return () => { if (draftSaveTimer.current) { clearTimeout(draftSaveTimer.current); draftSaveTimer.current = null; } };
  }, [currentSet, loggedSets, warmupQueue, activeWorkout?.id, exercise?.id, exercise?.exerciseType]);

  // Flush the draft the INSTANT the app backgrounds, so a quick type-then-switch
  // (faster than the debounce above) still persists before iOS may kill the JS.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if ((s === 'background' || s === 'inactive') && draftRef.current?.payload) {
        AsyncStorage.setItem(draftRef.current.key, JSON.stringify(draftRef.current.payload)).catch(() => {});
      }
    });
    return () => { try { sub?.remove(); } catch (_) {} };
  }, []);

  // COMP-001 measurement: the logged list renders above the action row now;
  // emit the count as it grows so the fold maths can be validated in
  // production (no set data, just how many rows are on screen).
  useEffect(() => {
    if (loggedSets.length > 0) {
      audit('workout.loggedsets.visible', { count: loggedSets.length });
    }
  }, [loggedSets.length]);


  // The clock on screen, the finish, the summary and History all read these three, so they move together.
  function startClockAtFirstSet(loggedAt) {
    const at = Number(loggedAt) > 0 ? Number(loggedAt) : Date.now();
    useAppStore.getState().startWorkoutClock?.(at);
    updateWorkout(activeWorkout.id, { startedAt: at }).catch((e) => logError('ActiveWorkout.startClock', e, { workoutId: activeWorkout.id }));
  }

  async function handleCompleteSet(overrides = {}) {
    if (!exercise || !activeWorkout) return;
    if (loggedFromRef.current === loggedSets) return;
    // A2 (audit CL-3): logging ANOTHER set cancels any pending auto-advance.
    // Previously "Log another set" within the 1.8s window still yanked the
    // screen to the next exercise, stranding the extra set's context.
    const validation = validateSetEntryValue({
      value: currentSet,
      exercise,
      units: entryUnit === 'lbs' && (exercise?.exerciseType || 'weight_reps') === 'weight_reps' ? 'lb' : units,
      actualRepsOverride: overrides.actualReps,
      weightAction: 'completing this set',
    });
    if (!validation.ok) {
      clearTickAll(); // a refused set ends a "Log remaining" run: left waiting, the next single tick set it off again
      // Closing the message opens the empty box it names on the set being
      // entered (a first-time lifter's weight box is empty by design). Not for a
      // cluster or a pair, whose numbers come from their own sheets.
      const missing = validation.title === 'Weight needed' ? 'weight'
        : validation.title === 'Reps needed' ? 'reps' : null;
      if (missing && !cluster && !perSide && overrides.actualReps == null) {
        appAlert(validation.title, validation.message, [{ text: 'OK', onPress: () => openWell(missing) }]);
      } else {
        appAlert(validation.title, validation.message);
      }
      return;
    }
    // Cluster sets (myo-reps / rest-pause) commit the whole cluster as one
    // row: actualReps is the summed total and notes carry the breakdown.
    // Both arrive via `overrides` from finishCluster.
    const effectiveReps = validation.actualReps;
    const effectiveWeight = validation.weight;
    const effectiveNotes = overrides.notes ?? (noteText || null);
    const isWeightReps = validation.isWeightReps;

    // Founder request (2026-07-13 Android walk): the keyboard stayed up
    // after logging until manually dismissed. Logging the set IS the end
    // of typing, so dismiss on the action rather than on a timer (a timed
    // dismissal would yank the keyboard mid-entry between weight and
    // reps). Sits AFTER validation so a rejected set keeps the keyboard
    // up for correction.
    Keyboard.dismiss();
    // A re-render of this whole screen before the write cost every tick a quarter of a second, so one tick no longer asks
    // for it: completeSetInFlightRef refuses a second tap, a finish or an edit until the save ends, and the table answers
    // the tick itself (tickAhead). A "Log remaining" run steps on `saving` ending, so it still sets it.
    if (tickAllRemainingRef.current > 0) setSaving(true);
    // The slot this set is for. The save takes a moment, and the person can
    // move to another exercise before it ends.
    const slot = { slotId: routineExercise?.id ?? null, exerciseId: exercise.id, exercise };
    const stillOnSlot = () => {
      const st = useAppStore.getState();
      return isSameSlot(st.workoutExercises[st.currentExerciseIndex], slot);
    };
    // True once createWorkoutSet has resolved: from then on the set IS stored,
    // so a throw in the work after it must never claim the set was not stored.
    let setPersisted = false;
    // D2: warm-ups get the softer tick, working sets the standard beat.
    // One interaction, one haptic: a personal best fires only its own
    // feedback (noteRecord), so the tick waits until the record check below
    // has decided; it fires once, after that check or when the log ends.
    recordNotedRef.current = false;
    let setHapticPending = true;
    const fireSetHaptic = () => {
      if (!setHapticPending) return;
      setHapticPending = false;
      // Only a stored set gets the tick or the sound, and a record's own
      // feedback replaces both (one interaction, one feedback).
      if (!setPersisted || recordNotedRef.current) return;
      playSetLoggedSound(); // off by default; gated inside
      if ((currentSet.setType ?? 'straight') === 'warmup') hapticsVocab.warmupLogged();
      else hapticsVocab.setLogged();
    };

    try {
      // WK-3: number sets within their own kind so working sets read 1,2,3
      // regardless of any warm-ups logged first (the old loggedSets.length+1
      // counted warm-ups, so the first working set after a warm-up was "2").
      // Warm-ups get their own 1,2 sequence; set_type distinguishes them.
      const isWarmupSet = (currentSet.setType ?? 'straight') === 'warmup';
      // LOC-832: a lined-up "Add warm-up sets" ramp owns what loads after a
      // warm-up, so the generic switch to the first working set below must
      // leave the entry alone until the ramp is spent.
      const warmupAdvance = isWarmupSet
        ? advanceWarmupQueue(warmupQueue, exercise?.id ?? null)
        : { handled: false };
      const setNumber = setNumberForKind(loggedSets, isWarmupSet);
      // LOC-860 (F-169, F-171): how the set was performed. The prescribed
      // RIR is never stored as the lifter's, and a per-side set stores its
      // one prescribed rep count as both sides.
      const performed = loggedSetFields({ entry: currentSet, sideReps: overrides.sideReps ?? null });
      // D229 addendum 9: the number the rows and the Now card show for this
      // set (countProgressSets: warm-ups and drop sets never move it), which
      // is the number a video recorded for it carries. `setNumber` above is
      // the stored one, numbered within its kind, not the number on screen.
      const shownSetNumber = countProgressSets(loggedSets) + 1;
      // The superset partner this working set jumps to, decided up front so the
      // warm-up hand-back below knows whether this exercise stays on screen
      // (LOC-1197). Tick-all on a superset member logs THIS exercise's
      // remaining sets only: no partner jump while the run is on.
      let supersetGroupNow = null;
      let supersetPartnerIdx = -1;
      if (!isWarmupSet) {
        supersetGroupNow = workoutExercises[currentExerciseIndex]?.supersetGroupId ?? null;
        supersetPartnerIdx = supersetGroupNow != null
          ? workoutExercises.findIndex((e, i) => i > currentExerciseIndex && e.supersetGroupId === supersetGroupNow)
          : -1;
        if (tickAllRemainingRef.current > 0 && tickAllRunRef.current?.exerciseId === (exercise?.id ?? null)) {
          supersetGroupNow = null;
          supersetPartnerIdx = -1;
        }
      }

      const savedSet = await createWorkoutSet({
        userId: user.id,
        workoutId: activeWorkout.id,
        exerciseId: exercise.id,
        setNumber,
        setType: currentSet.setType || 'straight',
        targetRepsMin: routineExercise?.recommendedRepsMin ?? null,
        targetRepsMax: routineExercise?.recommendedRepsMax ?? null,
        actualReps: effectiveReps,
        weight: effectiveWeight,
        rir: performed.rir,
        rpe: null,
        failed: false,
        notes: effectiveNotes,
        isAmrap: currentSet.setType === 'amrap',
        ...carryToFailure(currentSet),
        leftReps: performed.leftReps,
        rightReps: performed.rightReps,
        // EL-7 (05-DECISIONS.md): stamped from structure + exercise
        // metadata, never chosen by the user. A warm-up never participates
        // in a circuit's round-cycling, so it stays conventional even on a
        // circuit-grouped or ballistic exercise (it is excluded from
        // evidence everywhere by set_type anyway).
        evidenceClass: currentSet.setType === 'warmup' ? null : currentEvidenceClass,
        // D219 learner data path (migrate_189, register D219 "Founder answers
        // on the learner design, 2026-10-05"): one extra fact about this set,
        // from the comparison hasInProgressSetEntry already makes, taken at the
        // tap. 1 = the person typed or changed the weight or the reps, 0 = both
        // are exactly what the screen filled in (seededEntryRef), null = no
        // seed to compare with. A cluster stores the sum of the mini-sets the
        // person typed, so loggedReps is what makes it typed. It records how
        // the numbers were entered and changes nothing about how they are
        // saved or shown.
        entryTyped: deriveEntryTyped({
          entry: currentSet,
          seed: seededEntryRef.current,
          loggedReps: effectiveReps,
        }),
      });

      setPersisted = true;
      loggedTouchRef.current = tickTouchRef.current;
      tickTouchRef.current = null;
      // The swap's carried weight has done its job once a set is logged, and
      // so has the confirmation of the numbers that were just logged.
      swapCarryRef.current = null;
      confirmedSuggestionRef.current = null;
      overrides.onStored?.();
      // A1: a delete still inside its Undo window is hidden on screen but
      // stored. Commit it now the new set is stored (never before the save:
      // nothing may be awaited between the tap and createWorkoutSet), so an
      // Undo can no longer bring back a set whose number this one now uses.
      await flushPendingDeletes();
      const setData = {
        id: savedSet.id,
        exerciseId: exercise.id,
        workoutId: activeWorkout.id,
        setNumber,
        setType: currentSet.setType,
        actualReps: effectiveReps,
        weight: effectiveWeight,
        rir: performed.rir,
        rpe: null,
        leftReps: performed.leftReps,
        rightReps: performed.rightReps,
        // The note the row was stored with (a cluster's breakdown included),
        // so the row sheet opens on it instead of empty (audit D5).
        notes: effectiveNotes ?? null,
        // D218 (founder order 2026-10-03, audit F-10): the same evidence
        // class the database row was stamped with above (EL-7), so the record
        // judged on log, the session's record list, the share image and the
        // live prescription's evidence read this set exactly as the stored
        // row reads after a relaunch. Without it an explosive set (a swing, a
        // clean) could celebrate a record live that History never shows, and
        // a circuit set fed today's evidence that the stored history refuses.
        evidenceClass: currentSet.setType === 'warmup' ? null : currentEvidenceClass,
        ...carryToFailure(currentSet),
      };

      // The workout's clock starts at its first logged set, not when the page was opened.
      if (!workoutHasSets(useAppStore.getState().workoutExercises)) startClockAtFirstSet(setData.createdAt);
      const newLoggedSets = [...loggedSets, setData];
      if (stillOnSlot()) {
        loggedFromRef.current = loggedSets;
        setLoggedSets(newLoggedSets);
        addSetToCurrentExercise(setData);
        // The to-failure mark is a fact about the set just logged, so it never rides on to the next one (a set type
        // does). A warm-up logged on the way leaves the mark waiting on the working set it was put on.
        if (isToFailure(currentSet)) setCurrentSet((cs) => ({ ...cs, ...toFailureFields(false) }));
      } else {
        // Moved on while it saved: the set goes to its own exercise, never
        // to the one now on screen.
        useAppStore.getState().setWorkoutExercises((list) => appendSetToSlot(list, slot, setData));
      }
      // C5-P13-03 (D96): logging a set used to extinguish the info pulse and
      // write the once-ever seen flag, whether or not the user had ever
      // opened the menu behind it. So the ONE cue pointing at the only place
      // "set", "rep", "working set" and "warm-up" are defined was destroyed
      // by the very action it exists to explain, and never returned on any
      // exercise in any later session. The cue is now retired only by an
      // actual overflow open (the tap handler already does exactly that), so
      // it survives until it has been used once. Nothing is added to the set
      // card, and the flag stays once-ever after that first open.
      audit('workout.set.logged', {
        exerciseId: exercise.id,
        setType: setData.setType,
        isWorking: setData.setType !== 'warmup',
        setIndex: newLoggedSets.length,
      });

      // Visual ack, flash the SetEntry card border amber for ~700 ms so the
      // user sees their tap landed. Tracked timeout so back-to-back logs
      // don't truncate the previous flash mid-frame.

      // P9 TalkBack: the haptic and the amber flash are silent to a screen
      // reader; speak the save so a TalkBack user knows the tap landed.
      // announceForAccessibility is a no-op when no screen reader runs.
      try {
        // By the exercise's kind (audit D12): a plank is a time, a run is a
        // distance and a time, never "45 reps" or "500 kg".
        const kindNow = exercise?.exerciseType || 'weight_reps';
        const spokenFacts = kindNow === 'duration'
          ? `, ${formatSeconds(effectiveReps)}`
          : kindNow === 'distance'
            ? `, ${setData.weight} ${units === 'kg' ? 'metres' : 'yards'}, ${formatSeconds(effectiveReps)}`
            : kindNow === 'reps_only'
              ? `, ${effectiveReps} reps`
              : `${setData.weight > 0 ? `, ${showLoad(setData.weight, entryUnit)}` : ''}, ${effectiveReps} reps`;
        AccessibilityInfo.announceForAccessibility(
          isWarmupSet
            ? 'Warm-up set logged'
            : `Set ${setNumber} logged${spokenFacts}`,
        );
      } catch (_) { /* announcement is best-effort */ }

      // PR Detection, check BEFORE adding current set to the session ref so it
      // can never match itself.  sessionSetsRef is a plain ref so it's never stale
      // the way React state can be between renders.
      //
      // C5-P15-01 (D96): WORKING sets only, both sides of the comparison.
      // The honest-first-lift guard below keys on prHistory being empty, and
      // warm-ups used to enter that history from both sources (the session
      // ref appended unconditionally, and getAllCompletedSetsForExercise has
      // no set_type filter). So a user who logged a 20kg warm-up spent the
      // quiet "logged as your starting point" acknowledgement on it, and
      // their first working set ever was then celebrated with the full gold
      // "New estimated max lift" for beating their own warm-up, and reached
      // the summary as "1 new PR". A warm-up is by definition not a record
      // attempt (buildRecordLine already returns null for one). detectPR's
      // maths and Campaign 2's PR definition are untouched: this changes
      // only which sets are eligible to be, or to be beaten by, a record.
      // If the exercise's history has not landed yet, read it now rather
      // than judging the set against an empty list. priorUnknown stays true
      // only when that read also fails, and then the set is left alone: no
      // record claimed, and no first-lift claim either, because both would
      // be assertions we cannot support.
      // Post-save work, part one (PR detection, prescription resolve, record
      // notifications): its own try, closed below at "Update last activity",
      // so a throw here is logged and the set stays saved, the rest timer
      // still starts and the screen carries on. (Body left at its original
      // indentation to keep the diff reviewable.)
      try {
      let priorSets = allTimeSets;
      let priorUnknown = false;
      if (!historyLoadedRef.current) {
        try {
          await requireHistoryNow(user?.id, exercise.id); // never waits: the rest timer is next
          priorSets = await getAllCompletedSetsForExercise(exercise.id, activeWorkout.id);
        } catch (_e) {
          priorSets = [];
          priorUnknown = true;
        }
      }
      // Founder ruling 2026-08-23, correcting BOTH the 2026-08-22 ruling and
      // FQ-7 before it: "Today's sets should be in comparison", and "if I PR
      // again a second time beating the first PR, it does not pop up".
      //
      // The bar is the best set Volyume has on record for this exercise,
      // today's earlier sets included, and it moves during the session. Beat
      // it and it is a record; beat the new one later and that is a record
      // too. Two rules had been standing between the user and that:
      //
      //  - FQ-7 required a set from a PREVIOUS session before anything could
      //    be a record, so on an exercise met for the first time set one got
      //    the honest starting-point line and every later set was silent,
      //    however far it climbed. That is the reported session: 80x15,
      //    80x15, then 100x15, and nothing for the 100.
      //  - The 2026-08-22 ruling then took today's sets OUT of the
      //    comparison, which was a misreading of the same report.
      //
      // Both are gone. The comparison is simply everything on record: past
      // sessions plus today's earlier working sets for this exercise. The
      // only set that cannot be a record is the one with nothing to compare
      // to, which still gets the honest acknowledgement below rather than a
      // record claim. detectPR's maths and the three record types are
      // untouched.
      // Today's earlier sets come from loggedSets, which loadHistory
      // rehydrates from the store (workoutExercises[i].sets) on every mount.
      // sessionSetsRef is a plain ref and starts empty again after the user
      // steps out of the logger and back in, which would silently drop
      // today's sets out of the comparison - the exact thing the ruling
      // above says must never happen.
      const prHistory = [
        ...priorSets.filter(isWorkingSetRow),
        ...loggedSets.filter(isWorkingSetRow),
      ].filter((row) => setsSince([row], recordsFloorRef.current).length > 0); // LOC-960 D11: only sets since a reset floor
      sessionSetsRef.current = [...sessionSetsRef.current, setData];
      // PR detection runs ONLY for weight-based schemas. duration/distance
      // reuse the weight field for time/distance, so running the weight x reps
      // 1RM/heaviest detector over them would report meaningless "PRs".
      // A warm-up never runs it at all (C5-P15-01).
      const prs = isWeightReps && !isWarmupSet && prHistory.length > 0 && !priorUnknown
        ? detectSetRecords(setData, prHistory, exercise, units, { floorMs: recordsFloorRef.current, celebratedOnly: true }) : [];
      if (isWeightReps && !isWarmupSet && !priorUnknown && prHistory.length === 0) {
        // Wave A A1: the first working set on record beats nothing, so
        // "PERSONAL RECORD" would be a false claim in the very session that
        // builds trust. Acknowledge it honestly and quietly instead
        // (PRCelebration renders its calm first-lift toast), and it never
        // joins the session's PR list. From set two onwards there is a bar,
        // so from set two onwards a record is possible.
        noteRecord({
          type: 'first_lift',
          weight: setData.weight,
          reps: setData.actualReps,
          units,
          displayUnits: loadLb ? 'lbs' : null,
          setId: setData.id,
        });
      } else if (prs.length > 0) {
        // detectPR returns EVERY record the set broke; all of them travel on the record (`records`), so the
        // announcement, the row's Records link and its banner name each one (LOC-1167).
        const earned = withSetRecords(prs, { units, displayUnits: loadLb ? 'lbs' : null, setId: setData.id, setNumber: shownSetNumber });
        noteRecord(earned);
        // Keep one PR per exercise (the most significant), so a multi-set,
        // multi-exercise session reports a handful of PRs, not dozens. The
        // per-set celebration above still fires each time a new best lands.
        // L07-F2: setId tags which logged set earned this PR, so an edit or
        // delete of that exact set (below, handleSaveEditedSet /
        // handleDeleteSetWithUndo) can correct a now-stale badge without
        // touching detectPR itself.
        setDetectedPRs(prev => bestPRPerExercise([
          ...prev,
          ...prs.map(p => ({ ...p, exerciseId: exercise.id, exerciseName: exercise.name, units, setId: setData.id, setNumber: shownSetNumber, records: earned.records, earnedAt: Date.now() })),
        ]));
      }

      fireSetHaptic();

      // The first-warm-up hint is shown once per session: any logged warm-up
      // has been seen, whoever loads the next entry (a lined-up ramp or the
      // switch to the first working set).
      if (isWarmupSet) warmupHintSeenRef.current = true;

      // Campaign 20 Phase 2, Stage 4/5 (design section 9.3/9.4/12): live
      // re-resolution replaces the unconditional carry-forward. Pure, in
      // memory - the SAME raw history from packetBase, with the just-logged
      // set appended to today's evidence. In the common case (no adjustment
      // fires) the resolver's own output equals what was just lifted, so the
      // felt behaviour IS carry-forward; it only differs where the resolver
      // has a genuine reason (back-off position, fatigue adjust, overshoot
      // add, senior recovery), and the provenance line then explains why.
      if (!stillOnSlot()) {
        // Another exercise is on screen: its entry is not this one's to seed.
      } else if (currentSet.setType !== 'warmup') {
        // LOC-1197 (R116, R250): logging a working set does NOT end lined-up
        // warm-ups. They stay until each is logged or the person skips them
        // (handleSkipWarmups); a new exercise still drops them (effect above).
        // The ordinal position the just-logged set occupies among eligible
        // working rows (design section 15's NEVER_ELIGIBLE_TYPES) - matches
        // `presented.pos` exactly whenever the just-logged set is the
        // position the resolver actually prescribed for.
        const seedPosForCompletedSet = countProgressSets(newLoggedSets);
        // Law G: a logged weight/reps that differs from what was PRESENTED
        // for this exact set counts as a deliberate choice for the rest of
        // this exercise today - including a tap on the history reference
        // row's "Use" (it silently overwrote the box before this log, so
        // the comparison below is naturally against the ORIGINAL
        // prescription, not the row the user chose).
        const openedWith = packet;
        afterTickDrawn(() => { openingDecisionsRef.current = rememberOpeningDecision(openingDecisionsRef.current, exercise.id, openedWith); });
        const presented = presentedPrescriptionRef.current;
        let nextOverrideLoad = overrideLoad;
        let nextOverrideReps = overrideReps;
        if (presented && presented.pos === seedPosForCompletedSet && presented.prescription) {
          const overrideOpts = {
            incrementKg: exercise?.incrementKg ?? exercise?.increment_kg ?? null,
            units,
            category: exercise?.exerciseCategory || exercise?.exercise_category || 'compound',
          };
          const loadOv = detectLoadOverride(setData.weight, presented.prescription.weight, overrideOpts);
          const repsOv = detectRepsOverride(setData.actualReps, presented.prescription.repsTarget);
          if (loadOv != null) {
            nextOverrideLoad = loadOv;
            setOverrideLoad(loadOv);
            audit('workout.prescription.overridden', {
              exerciseId: exercise.id,
              direction: (presented.prescription.weight != null && loadOv < presented.prescription.weight) ? 'down' : 'up',
            });
          }
          if (repsOv != null) {
            nextOverrideReps = repsOv;
            setOverrideReps(repsOv);
          }
        }

        // The working entry as it will show for the next set, worked out once
        // for the warm-up hand-back below (LOC-1197).
        let nextWorkingEntry = null;
        if (packetBase) {
          const nextPacket = assembleEvidencePacket({
            exercise: packetBase.exercise,
            prescription: packetBase.prescription,
            senior: {
              isDeload: packetBase.senior.isDeload,
              deloadTargets: packetBase.senior.deloadTargets,
              blockFinished: packetBase.senior.blockFinished,
              layoffDays: packetBase.senior.layoffDays,
              readinessTweak,
              reEntryEaseActive,
              readinessReductionActive: readinessReduces && !readinessDismissed,
            },
            rawHistory: packetBase.rawHistory,
            rawToday: newLoggedSets,
            overrideLoad: nextOverrideLoad,
            overrideReps: nextOverrideReps,
            now: Date.now(),
            authored: packetBase.authored ?? null,
          });
          const nextPos = countProgressSets(newLoggedSets) + 1;
          // EL-10: see the seedPrescription comment above - no automatic
          // load step for a circuit station or ballistic exercise.
          const nextPrescription = targetFor(nextPacket, { index: nextPos, evidenceClass: currentEvidenceClass }, newLoggedSets);
          presentedPrescriptionRef.current = { pos: nextPos, prescription: nextPrescription };
          audit('workout.prescription.presented', {
            exerciseId: exercise.id,
            provenance: nextPrescription.provenance,
            confidence: nextPrescription.confidence,
            position: nextPos,
          });
          if (nextPrescription.prefill) {
            const w = nextPrescription.weight != null ? nextPrescription.weight : setData.weight;
            const r = nextPrescription.repsTarget != null ? nextPrescription.repsTarget : setData.actualReps;
            setCurrentSet(cs => ({ ...cs, weight: w, reps: r, isGhost: nextPrescription.weight != null }));
            seededEntryRef.current = { weight: w, reps: r };
            nextWorkingEntry = { weight: w, reps: r, isGhost: nextPrescription.weight != null };
          } else {
            // Same fallback the old unconditional carry-forward always used.
            setCurrentSet(cs => ({ ...cs, weight: setData.weight, reps: setData.actualReps }));
            seededEntryRef.current = { weight: setData.weight, reps: setData.actualReps };
            nextWorkingEntry = { weight: setData.weight, reps: setData.actualReps, isGhost: !!currentSet.isGhost };
          }
        } else {
          // Defensive: packetBase should always be set by the time a set is
          // logged (loadHistory sets it before the CTA is even enabled), but
          // never leave the entry unseeded if it somehow isn't.
          setCurrentSet(cs => ({ ...cs, weight: setData.weight, reps: setData.actualReps }));
          // C5-P13-02: the carry-forward is the app seeding the next set, not
          // unsaved work. This is the state that made the finish confirm
          // claim an unlogged set for the whole rest of every session.
          seededEntryRef.current = { weight: setData.weight, reps: setData.actualReps };
          nextWorkingEntry = { weight: setData.weight, reps: setData.actualReps, isGhost: !!currentSet.isGhost };
        }
        // "Use last session" is on for this exercise: the next entry follows
        // last session's set at its position instead of the resolver's
        // number. seededEntryRef is left as the resolver wrote it, so the
        // entry reads as typed, exactly as a tap on the Last cell does.
        if (useLastRunId != null && useLastRunId === (exercise?.id ?? null) && !isClusterType(currentSet.setType)) {
          const lc = lastCellFor(seedPosForCompletedSet);
          const added = addedSetCount(currentEntry) != null;
          const was = added ? lastCellFor(seedPosForCompletedSet - 1) : null;
          if (added && was && ![was.set.weight, loadableFor(exercise, was.set.weight)].some((w) => Number(w ?? 0) === Number(setData.weight ?? 0))) {
            // A weight of their own on an added exercise: the sets after it go on from that, not from last workout.
            setUseLastRunId(null);
          } else if (lc && added) {
            nextWorkingEntry = { ...lastEntryFor(lc, setTableKind === 'reps_only' || setTableKind === 'duration', nextWorkingEntry?.reps ?? currentSet.reps), isGhost: true };
            const again = nextWorkingEntry;
            setCurrentSet((cs) => ({ ...cs, ...again }));
            seededEntryRef.current = { weight: again.weight, reps: again.reps };
          } else if (lc) {
            applyLastSetToEntry(lc);
            nextWorkingEntry = lastEntryFor(lc, setTableKind === 'reps_only' || setTableKind === 'duration', nextWorkingEntry?.reps ?? currentSet.reps);
          }
        }
        // R111: while a "Log remaining sets" run is mid-flight the entry stays
        // on the numbers the person confirmed in its dialog, not the next
        // resolver seed, so what is saved is what they were shown.
        const tickRun = tickAllRunRef.current;
        if (tickAllRemainingRef.current > 1 && tickRun?.entry && tickRun.exerciseId === (exercise?.id ?? null)) {
          const nextPlanned = tickRun.plan?.[tickRun.total - tickAllRemainingRef.current + 1] ?? tickRun.entry;
          setCurrentSet(cs => ({ ...cs, weight: nextPlanned.weight, reps: nextPlanned.reps }));
          seededEntryRef.current = { weight: nextPlanned.weight, reps: nextPlanned.reps };
          nextWorkingEntry = { weight: nextPlanned.weight, reps: nextPlanned.reps, isGhost: !!currentSet.isGhost };
        }
        // LOC-1197 (R116, R117): warm-ups still outstanding are not dropped by
        // a working set. The next one loads as the entry, so it can be logged
        // at its own weight, and the working entry seeded just above is what
        // comes back after the last one. A "Log remaining sets" run is left alone.
        if (tickAllRemainingRef.current <= 1) {
          // The hand-back is the working entry exactly as worked out above
          // (ghost state and Use last session included), not the resolver seed.
          const afterWorking = warmupAfterWorkingSet(warmupQueue, exercise?.id ?? null, nextWorkingEntry && { ...nextWorkingEntry, setType: currentSet.setType }, seededEntryRef.current);
          if (afterWorking && supersetPartnerIdx >= 0) {
            // The superset jump below moves to the partner, which clears the
            // in-memory queue. The outstanding warm-ups are saved as this
            // exercise's draft instead, and come back as its entry when it is
            // next shown. The partner's entry is left alone meanwhile.
            const nw = afterWorking.next;
            const draftKey = `@volyume_setdraft_${activeWorkout?.id}_${exercise?.id}`;
            // A typed draft still pending for this exercise must not flush over it.
            if (draftSaveTimer.current) { clearTimeout(draftSaveTimer.current); draftSaveTimer.current = null; }
            AsyncStorage.setItem(draftKey, JSON.stringify({
              workingCount: countProgressSets(newLoggedSets),
              weight: nw.weight,
              reps: nw.reps,
              rir: currentSet.rir,
              setType: 'warmup',
              warmupQueue: { rows: afterWorking.queue.rows, resume: afterWorking.queue.resume },
            })).catch(() => {}); // best-effort, like every draft write
          } else if (afterWorking) {
            const nw = afterWorking.next;
            setCurrentSet(cs => ({ ...cs, weight: nw.weight, reps: nw.reps, setType: 'warmup', isGhost: false }));
            seededEntryRef.current = { weight: nw.weight, reps: nw.reps };
            setWarmupQueue(afterWorking.queue);
          }
        }
      } else if (warmupAdvance.handled) {
        // A lined-up warm-up was logged: the next one loads, and after the
        // last the working entry comes back exactly as it was seeded.
        if (warmupAdvance.next) {
          const nextWarmup = warmupAdvance.next;
          setCurrentSet(cs => ({ ...cs, weight: nextWarmup.weight, reps: nextWarmup.reps, setType: 'warmup', isGhost: false }));
          seededEntryRef.current = { weight: nextWarmup.weight, reps: nextWarmup.reps };
          setWarmupQueue(warmupAdvance.queue);
        } else {
          const { resume } = warmupAdvance;
          setCurrentSet(cs => ({ ...cs, weight: resume.weight, reps: resume.reps, setType: resume.setType || 'straight', isGhost: resume.isGhost }));
          seededEntryRef.current = resume.seed
            ? { weight: resume.seed.weight, reps: resume.seed.reps }
            : { weight: resume.weight, reps: resume.reps };
          setWarmupQueue(null);
        }
      }

      } catch (postSaveError) {
        logError('ActiveWorkout.postSave', postSaveError, {
          workoutId: activeWorkout?.id,
          exerciseId: exercise?.id,
          setId: savedSet?.id,
        });
      }

      // Update last activity timestamp
      updateLastActivity();

      // Everything below moves the screen on from THIS exercise. With another exercise already on screen, only the rest is
      // still owed (none between the two halves of a superset).
      if (!stillOnSlot()) {
        if (autoStartRestTimer && supersetPartnerIdx < 0) {
          const owed = isCircuitGroup
            ? (routineExercise?.roundRestSeconds || defaultRestSeconds || 90)
            : restSecondsForEntry(currentEntry);
          startRestTimer(overrides.perSideCompound ? halfRestSeconds(owed) : owed);
        }
        return;
      }

      // Superset auto-jump: if this exercise is paired with another, jump to the
      // pair WITHOUT starting the rest timer. The rest happens after BOTH halves
      // of the pair are logged. Warmups are per-exercise so they don't trigger
      // the jump. `finally` below clears `saving`.
      //
      // K-1 fix (content-quality audit SF-1): jump only to a LATER partner (the
      // first half of a round). When we have just logged the LATER half, no
      // later partner exists, so we fall through to startRestTimer below and the
      // ~60-120s post-pair rest finally fires before the next round begins on the
      // first exercise. The old `i !== currentExerciseIndex` matched in BOTH
      // directions, so B jumped straight back to A and the rest timer never ran.
      let sgi = null;
      let pairIdx = -1;
      if (currentSet.setType !== 'warmup') {
        // Decided before the post-save work (supersetPartnerIdx above).
        sgi = supersetGroupNow;
        pairIdx = supersetPartnerIdx;
        if (pairIdx >= 0) {
          setCurrentExerciseIndex(pairIdx);
          scrollToActiveSection(true);
          setNoteText('');
          setGhostSet(null);
          // D44: cue the jump - previously silent (no haptic distinct from
          // setLogged, no announcement, no visible sign).
          announceGroupFocusChange(pairIdx, sgi);
          return;
        }
      }

      // Start rest timer with per-exercise duration, falling back to the user's
      // global default rest (Hevy teardown R1). Honour the auto-start pref: when
      // off, logging a set no longer kicks off the countdown automatically.
      // D9 amendment 2: a per-side (unilateral) COMPOUND set halves this
      // rest too (finishPerSide already halved the between-sides pause);
      // isolation gets the ordinary full rest here, its rest-class
      // difference is only the between-sides "switch sides" prompt.
      if (autoStartRestTimer) {
        // EL-9 (05-DECISIONS.md): a circuit's own rest_seconds is always 0
        // (the builder sets it - transition between stations). Reaching
        // here at all means this WAS the last station in the round (an
        // earlier station returns before this point), so the rest that
        // fires is the group's round_rest_seconds, not the per-exercise
        // rest_seconds or the global default.
        const fullRest = isCircuitGroup
          ? (routineExercise?.roundRestSeconds || defaultRestSeconds || 90)
          : restSecondsForEntry(currentEntry);
        afterTickDrawn(() => startRestTimer(overrides.perSideCompound ? halfRestSeconds(fullRest) : fullRest));
        // 12-BUILD-SPEC section 1.7: the full rest view opens by itself only
        // when the person switched that on in Settings (off by default).
        if (openRestViewAfterLog) setShowRestSheet(true);
      }

      // Auto-advance to next exercise when target sets just completed
      const newWorkingCount = countProgressSets(newLoggedSets);
      const justHitTarget = targetSets && newWorkingCount >= targetSets && workingLogged < targetSets;
      // L1 (D43 S3 review): arm extraSetArmed HERE, in the success path, when a
      // working set is logged with the target ALREADY met -- the "extra set"
      // case. This used to fire on the tap in handleCompleteSetPress, before
      // validation, so an invalid/aborted past-target tap flipped the mode and
      // hid the advance CTA (Next exercise / Finish) until the next successful
      // log. Arming only after a real log fixes that. This sits after the
      // superset forward-jump return above, so it arms only when we stay on the
      // exercise (a jump changes currentExerciseIndex, which resets this flag
      // anyway) -- exactly when the advance CTA is showing.
      if (currentSet.setType !== 'warmup' && targetSets && workingLogged >= targetSets && !extraSetArmed) {
        setExtraSetArmed(true);
      }
      // Founder request 2026-10-17: the set that finishes the session's work
      // asks whether to finish, and the set that finishes the LAST exercise
      // while another was never started asks whether to go back for it. The
      // list is the store's with THIS set in it (the closure's list was read
      // before the log). A prompt cancels any auto-advance the lines below
      // armed (promptAfterFinalExercise): moving the person on to an exercise
      // that is already done would only talk over it.
      const afterLog = workoutExercises.map((entry, i) => (
        i === currentExerciseIndex ? { ...entry, sets: newLoggedSets } : entry
      ));
      const missedAfterLog = missedExercises(afterLog);
      const everythingDone = !!justHitTarget && missedAfterLog.length === 0 && everyExerciseHasWorkingSet(afterLog);
      const leftSomething = !!justHitTarget && isLastExercise && missedAfterLog.length > 0;
      if (justHitTarget && !isLastExercise) {
        // F-183 (owner, 11 Dec): hitting the target no longer moves the screen
        // on by itself. The lifter presses Next exercise (the button under the
        // table) when they are done, so one more set never needs a race. The
        // branch stays so that, as before, the group round-return below does
        // not fire on the set that finishes this exercise's own target.
      } else if (sgi != null && pairIdx < 0) {
        // D44 round-return: this set was the LAST member of its group (no
        // member with a later index shares supersetGroupId, so the forward
        // jump above found nothing and fell through here - the K-1 rest
        // timer just started, unchanged). Nothing used to move focus back to
        // the group's first member for the next round, despite
        // ActiveWorkoutScreen.giantSet.guard.test.js's own comment asserting
        // "next round from A"; the user was silently stranded on the last
        // member. The justHitTarget branch above still wins when this
        // exercise's own set target completed on this same set - the
        // ordinary next-exercise auto-advance is correct once the whole
        // group's prescribed work here is done, so round-return only fires
        // when the round continues.
        const firstIdx = workoutExercises.findIndex(e => e.supersetGroupId === sgi);
        if (firstIdx >= 0 && firstIdx !== currentExerciseIndex) {
          setCurrentExerciseIndex(firstIdx);
          scrollToActiveSection(true);
          announceGroupFocusChange(firstIdx, sgi);
        }
      }

      if (everythingDone || leftSomething) {
        promptAfterFinalExercise(everythingDone ? 'done' : 'left', missedAfterLog);
      }

      // Clear ghost, will be re-computed for the next set index on the next render cycle
      setGhostSet(null);

      // Prepare next set
      setNoteText('');
      // If warmup was just completed, mark hint seen and auto-switch to
      // working set. Campaign 20 Phase 2: seeds from the resolver's first
      // working-position prescription instead of getBestAnchorSet/
      // prefillRepsForTarget (design section 19) - `packet` already carries
      // today's readiness/senior context reactively (see the useMemo above).
      if (currentSet.setType === 'warmup' && !warmupAdvance.handled) {
        // A ramp with no working entry to hand back is spent: drop it so the
        // switch below owns the entry.
        if (warmupAdvance.queueSpent) setWarmupQueue(null);
        // EL-10: see the seedPrescription comment above.
        const firstPrescription = packet ? targetFor(packet, { index: 1, setType: 'straight', evidenceClass: currentEvidenceClass }, []) : null;
        if (firstPrescription) {
          presentedPrescriptionRef.current = { pos: 1, prescription: firstPrescription };
        }
        if (firstPrescription && firstPrescription.prefill) {
          const w = firstPrescription.weight != null ? firstPrescription.weight : '';
          const r = firstPrescription.repsTarget != null ? firstPrescription.repsTarget : openingReps({ exercise, plan: routineExercise });
          setCurrentSet(cs => ({
            ...cs,
            setType: 'straight',
            weight: w,
            reps: r,
            isGhost: firstPrescription.weight != null,
          }));
          // C5-P13-02: the auto-switch to the first working set is a seed.
          seededEntryRef.current = { weight: w, reps: r };
        } else {
          setCurrentSet(cs => {
            const next = {
              ...cs,
              setType: 'straight',
              reps: (isTimedExercise(exercise) ? null : firstPrescription?.repsTarget)
                ?? openingReps({ exercise, plan: routineExercise, last: prevWorkingSets[0] }),
            };
            // Idempotent: the entry is being seeded for the first working
            // set, carrying whatever weight the warm-up left in it.
            seededEntryRef.current = { weight: next.weight, reps: next.reps };
            return next;
          });
        }
      }
    } catch (e) {
      if (setPersisted) {
        // The row is stored; only the work after it failed (the rest timer,
        // the auto-advance). A "not saved" message would invite a duplicate.
        logError('ActiveWorkout.postSave', e, {
          workoutId: activeWorkout?.id,
          exerciseId: exercise?.id,
          setType: currentSet.setType,
        });
      } else {
        logError('ActiveWorkoutScreen.handleCompleteSet', e, {
          userId: user?.id,
          workoutId: activeWorkout?.id,
          exerciseId: exercise?.id,
          setType: currentSet.setType,
        });
        // The check is the one control; its spoken name is the action's name.
        const retryAction = 'the check';
        appAlert(
          'Could not save set',
          `Your set was not saved. Tap ${retryAction} to try again. If it keeps happening, please contact support.`,
        );
      }
    } finally {
      fireSetHaptic(); // a stored set whose record check ended early still gets its tick
      setSaving(false);
    }
  }

  // ─── Edit / delete an already-logged set (Hevy parity) ──────────────
  // Tapping a row in the "This workout" receipt opens a sheet pre-filled with
  // the set's values via the same SetEntry component used to log it, so every
  // exercise type gets the correct inputs for free. Save writes the local row,
  // the store's current-exercise sets array, and the on-screen receipt; the
  // cloud copy ships on the next per-set push (updated_at is bumped by
  // updateWorkoutSet). PR detection IS re-run on an edit/delete (L07-F2, in
  // handleSaveEditedSet / handleDeleteSetWithUndo below) so an edited-up set can
  // still earn its celebration and an edited-down one clears a now-stale badge;
  // derived analytics recompute from the DB on next view.

  // F7 (audit UI): stable identity so the memoised LoggedSetRow actually
  // skips on the per-second timer tick, the previous inline `() =>
  // openEditSet(s)` closure was a fresh prop every render, defeating the memo.
  const openEditSet = React.useCallback((set) => {
    // D43 S4: only one row edits at a time -- this state is a single
    // editingSet/editValue pair (not a map keyed by set id), so opening a
    // second row's editor always replaces (collapses) whichever one was
    // open, by construction. No extra "close the other one" branch needed.
    setEditingSet(set);
    setEditValue({
      weight: set.weight,
      reps: set.actualReps ?? set.reps,
      setType: set.setType,
      isGhost: false,
    });
  }, [setEditValue]);

  // D43 S4: Cancel on the inline editor closes the same way the modal's
  // Cancel/backdrop-dismiss did.
  const closeEditSet = React.useCallback(() => {
    setEditingSet(null);
    setEditValue(null);
    setEditField(null);
  }, [setEditValue]);

  // Delete set from the logged row's sheet (Campaign item 14, D25, then the
  // founder request of 2026-10-17): no confirm any more, the set goes at once
  // and an Undo toast gives it back (handleDeleteSetWithUndo below).
  function openDeleteFromMenu(set) {
    handleDeleteSetWithUndo(set);
  }

  // Leaving an edit saves it (founder report 2026-10-11), so a save can be
  // asked for by a box tap and by the keyboard going away at nearly the same
  // moment: the ref lets only the first run. Resolves true once saved.
  const savingEditRef = useRef(false);
  // Finish tapped while an edit is being saved (the keyboard going away saves it too): the finish runs once the save
  // has landed and been drawn, never dropped and never on the figures from before the edit.
  const finishAfterEditRef = useRef(false);
  useEffect(() => {
    if (!finishAfterEditRef.current || saving || savingEditRef.current) return;
    finishAfterEditRef.current = false;
    finishRef.current?.();
  });
  // A tick made with a correction still open: it logs once the correction is saved and drawn.
  const tickAfterEditRef = useRef(null);
  useEffect(() => {
    if (!tickAfterEditRef.current || saving || savingEditRef.current || editingSet) return;
    const settle = tickAfterEditRef.current;
    tickAfterEditRef.current = null; // cleared first: the press below is the waiting tick itself
    Promise.resolve(handleCompleteSetPressRef.current?.()).then(settle, settle);
  });
  async function handleSaveEditedSet() {
    const latestEdit = editValueRef.current;
    if (saving || completeSetInFlightRef.current || savingEditRef.current || !editingSet || !latestEdit) return false;
    const validation = validateSetEntryValue({
      value: latestEdit,
      exercise,
      units: loadLb ? 'lb' : units,
      weightAction: 'saving this set',
    });
    if (!validation.ok) {
      appAlert(validation.title, validation.message);
      return false;
    }
    // For timed/distance the value columns are weight=distance/0 and
    // actualReps=seconds; SetEntry already stores those numbers, so parse
    // exactly as the log path does (parseFloat(weight) || 0, parseInt(reps)).
    const { actualReps, weight } = validation;

    setSaving(true);
    savingEditRef.current = true;
    try {
      // LOC-860 (F-171): a per-side set keeps its side counts in step with
      // the edited count; any other set writes just the two it always did.
      const editedFields = editedSetFields({ set: editingSet, weight, actualReps });
      await updateWorkoutSet(editingSet.id, editedFields);
      bumpSessionCount('edits', activeWorkout?.id);
      updateSetInCurrentExercise(editingSet.id, editedFields);
      setLoggedSets(prev => prev.map(s => (s.id === editingSet.id ? { ...s, ...editedFields } : s)));

      // L07-F2: re-run PR detection so an edited-up set can still trigger the
      // celebration, and an edited-DOWN set clears its own now-stale badge.
      // Mirrors the log-time detection above (handleCompleteSet) exactly:
      // history excludes this set's own (pre-edit) sessionSetsRef entry so it
      // can never match itself, detectPR itself is untouched.
      sessionSetsRef.current = sessionSetsRef.current.map(s => (
        s.id === editingSet.id ? { ...s, weight, actualReps } : s
      ));
      if (validation.isWeightReps) {
        // C5-P15-01 (D96): the same working-sets-only history as the
        // log-time detection, so an edited set can never be celebrated for
        // beating a warm-up either.
        // Founder ruling 2026-08-23: the same bar as the log path - past
        // sessions PLUS today's earlier sets for this exercise - so an
        // edited-up set is judged exactly as it would have been had it been
        // logged that way first time. Its own pre-edit entry is excluded by
        // id so it can never beat itself.
        const editPrHistory = setsSince([
          ...allTimeSets.filter(isWorkingSetRow),
          ...loggedSets.filter(s => s.id !== editingSet.id && isWorkingSetRow(s)),
        ], recordsFloorRef.current);
        // D218 (audit F-10): the edited set keeps its own type and evidence
        // class, so an edited warm-up, myo-rep or explosive set is judged as
        // the log path judges it (never a record), not as a plain working set.
        const editedType = editingSet.setType ?? editingSet.set_type ?? 'straight';
        const editedEvidenceClass = editingSet.evidenceClass !== undefined
          ? editingSet.evidenceClass
          : (editedType === 'warmup' ? null : currentEvidenceClass);
        const editedPrs = editPrHistory.length > 0 && editedType !== 'warmup'
          ? detectSetRecords({ weight, actualReps, setType: editedType, evidenceClass: editedEvidenceClass, workoutId: activeWorkout?.id }, editPrHistory, exercise, units, { floorMs: recordsFloorRef.current, celebratedOnly: true }) : [];
        // D229 addendum 9: the edited set's own number, as its row shows it.
        const editedIndex = loggedSets.findIndex((s) => s.id === editingSet.id);
        const editedSetNumber = editedIndex >= 0 ? countProgressSets(loggedSets.slice(0, editedIndex)) + 1 : undefined;
        const editedEarned = editedPrs.length > 0 && editPrHistory.length > 0
          ? withSetRecords(editedPrs, { units, displayUnits: loadLb ? 'lbs' : null, setId: editingSet.id, setNumber: editedSetNumber }) : null;
        if (editedEarned) noteRecord(editedEarned);
        setDetectedPRs(prev => {
          const withoutThisSet = prev.filter(p => p.setId !== editingSet.id);
          if (editedPrs.length === 0 || editPrHistory.length === 0) return withoutThisSet;
          return bestPRPerExercise([
            ...withoutThisSet,
            ...editedPrs.map(p => ({ ...p, exerciseId: exercise.id, exerciseName: exercise.name, units, setId: editingSet.id, setNumber: editedSetNumber, records: editedEarned.records })),
          ]);
        });
        if (detectedPRs.some((r) => r.setId === editingSet.id)) {
          reinstateEarlierRecord(loggedSets.map((s) => (s.id === editingSet.id ? { ...s, ...editedFields, evidenceClass: editedEvidenceClass } : s)));
        }
      }

      setEditingSet(null);
      setEditField(null);
      setEditValue(null);
      updateLastActivity();
      // Visual + tactile ack consistent with the log-set flash. A record's
      // own feedback replaces the tick (one interaction, one haptic).
      if (!recordNotedRef.current) hapticsVocab.setLogged();
      recordNotedRef.current = false;
      // P9 TalkBack: spoken counterpart of the ack above.
      try { AccessibilityInfo.announceForAccessibility('Set updated'); } catch (_) {}
      return true;
    } catch (e) {
      finishAfterEditRef.current = false; // a refused save keeps the workout open, with its reason
      logError('ActiveWorkoutScreen.handleSaveEditedSet', e, {
        userId: user?.id,
        workoutId: activeWorkout?.id,
        setId: editingSet?.id,
      });
      appAlert(
        'Could not save changes',
        'Your edit was not saved. Tap Save to retry. If this keeps happening, tell us from Settings > Help.',
      );
      return false;
    } finally {
      setSaving(false);
      savingEditRef.current = false;
    }
  }

  // ─── Delete set with Undo (founder request 2026-10-17) ───────────────
  //
  // The row leaves the screen and the totals at once (local state and the
  // store), and a toast offers Undo. NOTHING is deleted yet: Undo puts the row
  // straight back. The real delete (the local row, the cloud row or its queued
  // tombstone, then a renumber) runs only when the toast closes without Undo,
  // and always BEFORE a finish or when the screen goes, so a finished workout
  // never holds a set the person removed. Each entry carries everything the
  // commit needs (user, workout, exercise ids), so it never reads a stale
  // render. A process kill inside the toast's window leaves the row stored (it
  // was never deleted); the next finish counts it, which is the cost of an
  // Undo that cannot lose a set.
  const pendingDeletesRef = useRef(new Map());

  // Renumber one exercise's local rows after the database renumber, with the
  // same rule (renumberSetsByKind), in the store and, when the person is on
  // that exercise, on the screen.
  function renumberLocalSets(exerciseId) {
    const apply = (sets) => {
      const wanted = new Map(renumberSetsByKind(sets).map((n) => [n.id, n.setNumber]));
      let changed = false;
      const next = sets.map((x) => {
        const n = wanted.get(x.id);
        if (n === undefined || x.setNumber === n) return x;
        changed = true;
        return { ...x, setNumber: n };
      });
      return changed ? next : sets;
    };
    useAppStore.getState().setWorkoutExercises((list) => list.map((e) => (
      e?.exercise?.id === exerciseId ? { ...e, sets: apply(e.sets || []) } : e
    )));
    const st = useAppStore.getState();
    if (st.workoutExercises[st.currentExerciseIndex]?.exercise?.id === exerciseId) {
      setLoggedSets((prev) => apply(prev));
    }
  }

  // Put a removed row back where it was: the store entry for its exercise and,
  // when the person is looking at that exercise, the screen's list; the PR
  // entries and the PR-history row it carried come back with it.
  function restoreRemovedSet(p) {
    useAppStore.getState().setWorkoutExercises((list) => {
      const at = slotIndex(list, p);
      if (at < 0) return list;
      // Swapped since the delete: the set goes back to the exercise it was done on.
      if (!isSameSlot(list[at], p)) return appendSetToSlot(list, p, p.set);
      return list.map((e, i) => {
        if (i !== at || (e.sets || []).some((x) => x.id === p.set.id)) return e;
        const sets = [...(e.sets || [])];
        sets.splice(Math.min(p.position, sets.length), 0, p.set);
        return { ...e, sets };
      });
    });
    const st = useAppStore.getState();
    if (slotIndex(st.workoutExercises, p) === st.currentExerciseIndex && isSameSlot(st.workoutExercises[st.currentExerciseIndex], p)) {
      setLoggedSets((prev) => {
        if (prev.some((x) => x.id === p.set.id)) return prev;
        const next = [...prev];
        next.splice(Math.min(p.position, next.length), 0, p.set);
        return next;
      });
      if (p.sessionEntry && !sessionSetsRef.current.some((x) => x.id === p.set.id)) {
        sessionSetsRef.current = [...sessionSetsRef.current, p.sessionEntry];
      }
    }
    // One record per exercise: the returning one takes over from the earlier
    // record that stood in for it.
    if (p.prs.length) setDetectedPRs((prev) => bestPRPerExercise([...prev, ...p.prs.filter((r) => !prev.some((x) => x === r))]));
  }

  // The set that held this exercise's record is gone or no longer earns it: the
  // earlier record it had replaced comes back, quietly (it was already
  // celebrated when it was set).
  function reinstateEarlierRecord(sets) {
    const exType = exercise?.exerciseType || exercise?.exercise_type || 'weight_reps';
    if (exType !== 'weight_reps' && exType !== 'weighted_bodyweight') return;
    const earlier = sessionRecordsFor({
      sets, history: allTimeSets, exercise, units, displayUnits: loadLb ? 'lbs' : null, floorMs: recordsFloorRef.current,
    });
    if (earlier.length) setDetectedPRs((prev) => bestPRPerExercise([...prev, ...earlier]));
  }

  function undoDeleteSet(setId) {
    const p = pendingDeletesRef.current.get(setId);
    if (!p) return; // already committed (the screen closed first): nothing to give back
    pendingDeletesRef.current.delete(setId);
    restoreRemovedSet(p);
    hapticsVocab.selection();
    try { AccessibilityInfo.announceForAccessibility('Set restored'); } catch (_) { /* best-effort */ }
  }

  async function commitPendingDelete(setId, fromToast = false) {
    const p = pendingDeletesRef.current.get(setId);
    if (!p) return;
    pendingDeletesRef.current.delete(setId);
    // A6: when something other than the toast running out commits this
    // delete (a finish, the screen flush, another set action), the Undo
    // toast must not stay up offering a restore that no longer exists.
    if (!fromToast) { try { toast.hide?.(`set-delete-${setId}`); } catch (_) { /* best-effort */ } }
    let removed = false;
    try {
      // false = the row is already gone from this device, which is what was
      // asked; the cloud delete below still runs so it cannot be resurrected.
      await deleteWorkoutSet(p.userId, setId);
      removed = true;
      // Pair the cloud delete exactly like WorkoutHistoryScreen: remove the
      // cloud row, queueing a retry op on failure so a restore cannot
      // resurrect it.
      if (p.supabaseUserId) {
        // eslint-disable-next-line global-require
        const { deleteWorkoutSetFromCloud } = require('../lib/sync');
        deleteWorkoutSetFromCloud(p.supabaseUserId, setId)
          .then((cloudOk) => { if (!cloudOk) return enqueueSyncOp('workout_set_delete', setId, p.supabaseUserId); })
          .catch(() => enqueueSyncOp('workout_set_delete', setId, p.supabaseUserId));
      }
      // The remaining sets close the gap (1, 2, 3 per kind), so the next set
      // logged can never repeat a number.
      await renumberWorkoutSets(p.workoutId, p.exerciseId);
      renumberLocalSets(p.exerciseId);
    } catch (e) {
      logError('ActiveWorkoutScreen.commitPendingDelete', e, {
        userId: p.userId,
        workoutId: p.workoutId,
        setId,
      });
      // The set is gone and only the renumber failed: putting its row back
      // would show a set that no longer exists.
      if (removed) return;
      // Nothing was removed: the row comes back rather than hiding a set that
      // is still stored.
      restoreRemovedSet(p);
      appAlert('Could not delete set', 'That set could not be removed, so it is back in your workout. Please try again.');
    }
  }

  function flushPendingDeletes() {
    return Promise.all([...pendingDeletesRef.current.keys()].map((id) => commitPendingDelete(id)));
  }
  const flushPendingDeletesRef = useRef(flushPendingDeletes);
  flushPendingDeletesRef.current = flushPendingDeletes;
  // The screen going away (back to the bar, the finish, a discard) commits any
  // delete still inside its Undo window.
  useEffect(() => () => { flushPendingDeletesRef.current(); }, []);

  function handleDeleteSetWithUndo(target, done = 'deleted') {
    if (!target?.id || pendingDeletesRef.current.has(target.id)) return;
    const position = loggedSets.findIndex((x) => x.id === target.id);
    pendingDeletesRef.current.set(target.id, {
      set: target,
      position: position >= 0 ? position : loggedSets.length,
      slotId: routineExercise?.id ?? null,
      exerciseId: exercise?.id,
      exercise,
      workoutId: activeWorkout?.id,
      userId: user?.id,
      supabaseUserId: session?.user?.id ?? null,
      prs: detectedPRs.filter((r) => r.setId === target.id),
      sessionEntry: sessionSetsRef.current.find((x) => x.id === target.id) ?? null,
    });
    removeSetFromCurrentExercise(target.id);
    bumpSessionCount('discarded_sets', activeWorkout?.id);
    setLoggedSets((prev) => prev.filter((x) => x.id !== target.id));
    // L07-F2: drop this set from the session PR-detection ref so a later set
    // in the same exercise never compares against a deleted set, and clear any
    // PR badge this exact set earned so it doesn't linger stale (an Undo
    // brings both back).
    sessionSetsRef.current = sessionSetsRef.current.filter((x) => x.id !== target.id);
    setDetectedPRs((prev) => prev.filter((r) => r.setId !== target.id));
    if (detectedPRs.some((r) => r.setId === target.id)) reinstateEarlierRecord(loggedSets.filter((x) => x.id !== target.id));
    if (editingSet?.id === target.id) closeEditSet();
    updateLastActivity();
    // Spoken like a log and an edit are (audit P5).
    // Named by the number on its row, so two quick deletes never read the same and Undo says which set it gives back.
    const what = (target.setType ?? target.set_type) === 'warmup' ? 'Warm-up'
      : `Set ${countProgressSets(position >= 0 ? loggedSets.slice(0, position) : loggedSets) + 1}`;
    try { AccessibilityInfo.announceForAccessibility(`${what} ${done}`); } catch (_) { /* best-effort */ }
    toast.show(`${what} ${done}.`, {
      key: `set-delete-${target.id}`,
      variant: 'undo',
      action: { label: 'Undo', onPress: () => undoDeleteSet(target.id) },
      onTimeout: () => { commitPendingDelete(target.id, true); },
    });
  }

  // ─── Change a logged set's type (founder request 2026-10-17: "I forgot to
  // set one as a warm-up") ──────────────────────────────────────────────────
  //
  // Writes set_type through updateWorkoutSet (with the evidence class the set
  // would have been logged with as that type: none for a warm-up), renumbers
  // the exercise's sets, and judges the set's record again exactly as the edit
  // path does: a set that stops being a working set loses its badge, a set
  // that becomes one is checked against the history without itself.
  async function handleChangeLoggedSetType(target, newType) {
    if (!target?.id || !newType) return;
    // A1: a delete still inside its Undo window is hidden on screen but
    // stored; commit it first so the renumber below sees the same sets the
    // person sees.
    await flushPendingDeletes();
    const oldType = target.setType ?? target.set_type ?? 'straight';
    if (oldType === newType) return;
    const newEvidenceClass = newType === 'warmup' ? null : currentEvidenceClass;
    // The to-failure mark belongs to a working set, so it goes with the type it was put on.
    const unmark = isToFailure(target) ? toFailureFields(false) : {};
    try {
      await updateWorkoutSet(target.id, { setType: newType, evidenceClass: newEvidenceClass, ...unmark });
      bumpSessionCount('edits', activeWorkout?.id);
      const fields = { setType: newType, evidenceClass: newEvidenceClass, ...unmark };
      updateSetInCurrentExercise(target.id, fields);
      setLoggedSets((prev) => prev.map((x) => (x.id === target.id ? { ...x, ...fields } : x)));
      sessionSetsRef.current = sessionSetsRef.current.map((x) => (x.id === target.id ? { ...x, ...fields } : x));

      // Record re-check (mirrors handleSaveEditedSet's, which this does not
      // replace): history is past sessions plus today's other working sets.
      const exType = exercise?.exerciseType || exercise?.exercise_type || 'weight_reps';
      const isWeightReps = exType === 'weight_reps' || exType === 'weighted_bodyweight';
      const weight = target.weight;
      const actualReps = target.actualReps ?? target.reps;
      let prs = [];
      let prHistoryLength = 0;
      if (isWeightReps && isWorkingSetRow({ setType: newType })) {
        const history = setsSince([
          ...allTimeSets.filter(isWorkingSetRow),
          ...loggedSets.filter((x) => x.id !== target.id && isWorkingSetRow(x)),
        ], recordsFloorRef.current);
        prHistoryLength = history.length;
        if (history.length > 0) {
          prs = detectSetRecords({ weight, actualReps, setType: newType, evidenceClass: newEvidenceClass, workoutId: activeWorkout?.id }, history, exercise, units, { floorMs: recordsFloorRef.current, celebratedOnly: true });
        }
      }
      const at = loggedSets.findIndex((x) => x.id === target.id);
      const shownNumber = at >= 0 ? countProgressSets(loggedSets.slice(0, at)) + 1 : undefined;
      const typeEarned = prs.length > 0 && prHistoryLength > 0
        ? withSetRecords(prs, { units, displayUnits: loadLb ? 'lbs' : null, setId: target.id, setNumber: shownNumber }) : null;
      if (typeEarned) noteRecord(typeEarned);
      setDetectedPRs((prev) => {
        const without = prev.filter((r) => r.setId !== target.id);
        if (prs.length === 0 || prHistoryLength === 0) return without;
        return bestPRPerExercise([
          ...without,
          ...prs.map((r) => ({ ...r, exerciseId: exercise.id, exerciseName: exercise.name, units, setId: target.id, setNumber: shownNumber, records: typeEarned.records })),
        ]);
      });
      if (detectedPRs.some((r) => r.setId === target.id)) {
        reinstateEarlierRecord(loggedSets.map((x) => (x.id === target.id ? { ...x, ...fields } : x)));
      }

      await renumberWorkoutSets(activeWorkout.id, exercise.id);
      renumberLocalSets(exercise.id);
      updateLastActivity();
      if (!recordNotedRef.current) hapticsVocab.setLogged();
      recordNotedRef.current = false;
      const label = SET_TYPE_OPTIONS.find((o) => o.value === newType)?.label ?? 'that type';
      try { AccessibilityInfo.announceForAccessibility(`Set changed to ${label}`); } catch (_) { /* best-effort */ }
    } catch (e) {
      logError('ActiveWorkoutScreen.handleChangeLoggedSetType', e, {
        userId: user?.id,
        workoutId: activeWorkout?.id,
        setId: target?.id,
      });
      appAlert('Could not change set type', 'That change was not saved. Please try again.');
    }
  }

  // ─── Mark a logged set "to failure" (founder ruling, 24 Dec 2026) ──────
  // The mark only, on or off: the set keeps its type, its number and its
  // record, so nothing is judged or renumbered again.
  async function handleToggleToFailure(target, on) {
    if (!target?.id) return;
    const fields = toFailureFields(on);
    try {
      await updateWorkoutSet(target.id, fields);
      bumpSessionCount('edits', activeWorkout?.id);
      updateSetInCurrentExercise(target.id, fields);
      setLoggedSets((prev) => prev.map((x) => (x.id === target.id ? { ...x, ...fields } : x)));
      sessionSetsRef.current = sessionSetsRef.current.map((x) => (x.id === target.id ? { ...x, ...fields } : x));
      updateLastActivity();
      hapticsVocab.selection();
      try { AccessibilityInfo.announceForAccessibility(on ? 'Set marked to failure' : 'To failure mark removed'); } catch (_) { /* best-effort */ }
    } catch (e) {
      logError('ActiveWorkoutScreen.handleToggleToFailure', e, {
        userId: user?.id,
        workoutId: activeWorkout?.id,
        setId: target?.id,
      });
      appAlert('Could not change the mark', 'That change was not saved. Please try again.');
    }
  }

  // ─── Cluster sets (myo-reps / rest-pause) ───────────────────────────
  // The activation effort + each mini-set accumulate locally; the whole
  // cluster commits as one workout_sets row on finish (summed reps +
  // breakdown note). See lib/clusterSet.js.

  function startCluster() {
    const activationReps = parseInt(currentSet.reps, 10);
    if (!Number.isFinite(activationReps) || activationReps < 1) {
      toast.show('Reps needed. Add the number of reps you did for your activation set before starting the cluster.', { variant: 'error' });
      openWell('reps');
      return;
    }
    const isBodyweight = /body\s*weight/i.test(exercise?.equipment || '');
    const weightNum = parseDecimalInput(currentSet.weight);
    if (!isBodyweight && (currentSet.weight === '' || currentSet.weight == null || isNaN(weightNum) || weightNum <= 0)) {
      toast.show(`Weight needed. Add the weight you used (in ${loadLb ? 'lb' : unitLabel(units)}) before starting the cluster.`, { variant: 'error' });
      openWell('weight');
      return;
    }
    setCluster({
      setType: currentSet.setType,
      weight: currentSet.weight,
      reps: [activationReps],
    });
    setClusterReps('');
    hapticsVocab.setLogged();
    // Short intra-cluster rest hint (rest-pause is 10 to 20s).
    startRestTimer(20);
  }

  // Keyboard-completes-the-set (ULTIMATE-WR-1): the reps field's Done key and
  // the Complete-set button share ONE guarded completion, so cluster set-types
  // still start a cluster, a per-side (D9) exercise starts the two-phase
  // per-side flow, and everything else calls handleCompleteSet() directly.
  // Respects the same `saving` guard the button's disabled state enforces, so a
  // double Done cannot double-log. Per-side takes the same precedence over
  // cluster the old minimal design already gave it (an exercise is one or the
  // other, never both); its own second-phase input (below) drives
  // finishPerSide directly, never this shared button, so a truthy `perSide`
  // here is a no-op rather than mis-committing the in-progress pair.
  function handleCompleteSetPress() {
    return completeSetPress(false);
  }
  // `confirmed` is true only for a run the lifter already confirmed as a whole
  // (the ALL tick's own dialog); every other tap on a suggestion confirms it
  // first (LOC-860, F-180).
  // F-180 (LOC-860): the entry is still what the screen filled in, it is not
  // an exact repeat of the lifter's last working set, and it has not been
  // confirmed. A tap on it only confirms. Entries the logger would refuse
  // anyway are left to its own refusal message.
  // The key is the exercise and how many sets it has. Every logged set also
  // clears the confirmation (handleCompleteSet), so an older one cannot match
  // a later position when deleting a set inside its Undo window brings the
  // count back to a value it had before.
  function confirmationKey() { return `${exercise?.id ?? ''}|${loggedSets.length}`; }
  function entryNeedsConfirmation() {
    const saved = confirmedSuggestionRef.current;
    return suggestionNeedsConfirmation({
      entry: currentSet,
      seed: seededEntryRef.current,
      lastWorking: [...loggedSets].reverse().find(isWorkingSetRow) || null,
      confirmed: saved && saved.key === confirmationKey() ? saved : null,
    }) && validateSetEntryValue({ value: currentSet, exercise, units }).ok;
  }
  // Owner order 19 Dec 2026 (one-tap logging): the tick LOGS what the row shows, a suggestion included. The first-tap
  // confirmation of LOC-860 (F-180) is retired for the screen; the set is still stored as not typed (entry_typed 0), so
  // the learner data path tells a kept suggestion from a typed number exactly as before. `confirmed` stays in the
  // signature for the ALL tick's call (its own dialog already asked).
  // A weight or rep count far outside what this person has done on this lift is asked about once before it is saved, never
  // refused. Returns true when it asked; `proceed` runs on "It's correct", and the same number is not asked about again.
  const unlikelyOkRef = useRef(null);
  function askUnlikely(proceed) {
    const flags = entryUnlikely;
    const question = unlikelyQuestion(flags, { weight: currentSet.weight, reps: currentSet.reps, load: (n) => showLoad(n, entryUnit) });
    if (!question) return false;
    const key = [exercise?.id, flags.weight ? currentSet.weight : '', flags.reps ? currentSet.reps : ''].join('|');
    if (unlikelyOkRef.current === key) return false;
    appAlert(question.title, question.message, [
      { text: 'Fix it', style: 'cancel', onPress: () => openWell(question.field) },
      { text: "It's correct", onPress: () => { unlikelyOkRef.current = key; proceed(); } },
    ]);
    return true;
  }
  function completeSetPress(_confirmed) {
    if (saving) return;
    // R4 (D64): mid-pair, the permanent primary IS the side-two commit -
    // "Log other side" relabels the same button in the same position, so a
    // per-side set is exactly two taps on one stable control, no separate
    // confirm step and no sheet. (Before it: leaving a correction saves it.)
    typedLogRef.current = false;
    // Ticking the next set is leaving a correction, and leaving one saves it: the corrected set first, then this one.
    if (tickAfterEditRef.current) return undefined; // that tick is already waiting for the correction to be saved
    if (!_confirmed && editingSet && editIsDirty()) {
      return new Promise((resolve) => {
        tickAfterEditRef.current = resolve;
        handleSaveEditedSet().then((saved) => { if (!saved) { tickAfterEditRef.current = null; resolve(); } });
      });
    }
    if (perSide) return finishPerSide();
    if (!_confirmed && askUnlikely(() => handleCompleteSetPressRef.current?.())) return undefined;
    // D43 S3: the bottom bar's logging primary is now permanent (blueprint
    // 3.7), so there is no separate "Log another set" tap to arm the extra
    // set first -- tapping the ever-present primary past target logs another
    // set. extraSetArmed is armed inside handleCompleteSet's SUCCESS path
    // (L1 review fix), NOT here on the tap, so an invalid or aborted tap past
    // target no longer flips the mode and hides the advance CTA.
    const uni = exercise ? unilateralExercises.has(exercise.id) : false;
    // A warm-up is one tick for both sides.
    if (uni && (currentSet.setType ?? 'straight') !== 'warmup') return startPerSide();
    if (isClusterType(currentSet.setType)) return startCluster();
    // Release audit S2: one tap-to-log at a time. `saving` is React state, so two
    // taps landing before the re-render both got through and two rows were
    // written. The ref is set before the first await and cleared when it ends.
    if (completeSetInFlightRef.current) return undefined;
    if (!_confirmed) clearTickAll(); // a tick by hand is one set, whatever a run left behind
    completeSetInFlightRef.current = true;
    return handleCompleteSet().finally(() => { completeSetInFlightRef.current = false; });
  }
  // Keep the ref pointed at the latest closure so the rest-notification
  // "Log set" action listener (installed once) always calls current state.
  // Mid-cluster the action is Finish, as the bar's and the row's are (audit
  // unsure 2): handleCompleteSetPress would start the cluster over.
  handleCompleteSetPressRef.current = cluster ? finishCluster : handleCompleteSetPress;
  // Mirror the current set's ghost flag for that same listener's guard.
  currentSetGhostRef.current = !!currentSet?.isGhost || entryNeedsConfirmation();

  function addMiniSet() {
    const n = parseInt(clusterReps, 10);
    if (!Number.isFinite(n) || n <= 0) {
      toast.show('Reps needed. Add the number of reps you did for this mini-set.', { variant: 'error' });
      return;
    }
    setCluster((c) => (c ? { ...c, reps: [...c.reps, n] } : c));
    setClusterReps('');
    hapticsVocab.setLogged();
    startRestTimer(20);
  }

  async function finishCluster() {
    // One save at a time, as completeSetPress: a double tap wrote two rows.
    if (!cluster || saving || completeSetInFlightRef.current) return;
    // A mini-set typed but not yet added is still a mini-set done (audit
    // D6): it folds into the cluster rather than being dropped silently.
    const pending = parseInt(clusterReps, 10);
    const reps = Number.isFinite(pending) && pending > 0 ? [...cluster.reps, pending] : cluster.reps;
    const summary = summariseCluster(cluster.setType, reps);
    if (!summary) { setCluster(null); setClusterReps(''); return; }
    const notes = mergeClusterNote(noteText, summary.notes);
    completeSetInFlightRef.current = true;
    let stored = false;
    try {
      await handleCompleteSet({ actualReps: summary.totalReps, notes, onStored: () => { stored = true; } });
    } finally { completeSetInFlightRef.current = false; }
    // A refused or failed save keeps the mini-sets, so the retry it asks for has them.
    if (!stored) return;
    setCluster(null);
    setClusterReps('');
  }

  function cancelCluster() {
    setCluster(null);
    setClusterReps('');
  }

  // ─── Per-side (unilateral) sets, D-founder reversal ──────────────────
  // Sequential unilateral logging (all reps on one side, then the other -
  // not "alternating", which would mean swapping sides every rep): both
  // sides share the SAME prescribed reps, taken once from the set entry's
  // own reps field before starting. This flow only GUIDES the user through
  // completing them - side one, a rest-class-governed pause (lib/
  // unilateral.js perSideRestPlan, unchanged D9 amendment 2 behaviour),
  // side two - there is no second number to type. The pair still commits
  // as ONE workout_sets row via the normal handleCompleteSet path
  // (finishPerSide below), same one-row storage invariant as before. No
  // schema change: left_reps/right_reps (migration 054) carry that same one
  // count for both sides on every per-side set (LOC-860, F-171, via
  // lib/loggedSetFields.js), so the columns and the flow agree; formatPerSide
  // (lib/unilateral.js) stays the READ path, and older rows with no sides
  // still display as before.

  async function handleUnilateralAnswer(exerciseId, turnOn) {
    try {
      const [onSet, askedSet] = await Promise.all([
        setUnilateralExercise(exerciseId, turnOn),
        markUnilateralAsked(exerciseId),
      ]);
      setUnilateralOn(onSet);
      setUnilateralAsked(askedSet);
    } catch (e) {
      logError('ActiveWorkoutScreen.handleUnilateralAnswer', e, { exerciseId });
    }
  }

  // Opens the guided sheet at "side one". reps is the ONE prescribed count
  // used for both sides - never re-asked once side one starts.
  function startPerSide() {
    // The same check the save makes, by the exercise's kind: a hold needs a time and no weight, a carry over a distance needs
    // the distance and the time, a lift its weight and reps.
    const validation = validateSetEntryValue({
      value: currentSet, exercise, units: loadLb ? 'lb' : units, weightAction: 'starting your first side',
    });
    if (!validation.ok) {
      toast.show(`${validation.title}. ${validation.message}`, { variant: 'error' });
      openWell(/^(Weight|Distance)/.test(validation.title) ? 'weight' : 'reps');
      return;
    }
    const reps = parseInt(currentSet.reps, 10);
    // R4 (D64): pressing "Log set" IS side one's confirmation - the user
    // taps it when the first side is done, exactly like any other set.
    // Capture the pair immediately in the side-two phase and start the
    // rest-class-governed between-sides pause (D9 amendment 2, unchanged:
    // compound gets a real half-rest timer; isolation gets no timer, the
    // inline banner shows a plain "switch sides" prompt instead).
    setPerSide({
      setType: currentSet.setType,
      weight: currentSet.weight,
      reps,
      phase: 'side2',
      startedAt: Date.now(),
    });
    // The other side's Done box is the same box: the finger that logged this side is not a press for that one.
    loggedTouchRef.current = tickTouchRef.current;
    hapticsVocab.setLogged();
    const restPlan = perSideRestPlan(exercise?.compoundIsolation, restSecondsForEntry(currentEntry));
    if (restPlan.betweenSeconds != null) startRestTimer(restPlan.betweenSeconds);
  }

  // "Side two done": commits the pair as ONE workout_sets row, using the
  // SAME reps prescribed at the start for both sides - never a lower/higher
  // comparison, there is only ever one number.
  async function finishPerSide() {
    // One save at a time, as completeSetPress: a double tap wrote two rows.
    if (!perSide || completeSetInFlightRef.current) return;
    if (tooSoonForOtherSide(perSide.startedAt)) return;
    completeSetInFlightRef.current = true;
    let stored = false;
    // perSideCompound tells handleCompleteSet's post-set rest (below) to
    // halve the normal rest too (D9 amendment 2: compound halves EVERY
    // pause, between sides AND after the second side); isolation gets the
    // ordinary full rest there, its rest-class difference is only the
    // between-sides "switch sides" prompt handled in advancePerSideToSideTwo
    // above.
    try {
      await handleCompleteSet({
        actualReps: perSide.reps,
        sideReps: perSide.reps,
        perSideCompound: exercise?.compoundIsolation === 'compound',
        onStored: () => { stored = true; },
      });
    } finally { completeSetInFlightRef.current = false; }
    // A refused or failed save keeps the pair, so the retry it asks for has it.
    if (stored) setPerSide(null);
  }

  // What side one was, in the exercise's own words: a hold is a time, never "30 reps".
  function perSideText({ weight, reps }) {
    if (setTableKind === 'duration') return formatSeconds(reps);
    if (setTableKind === 'distance') return `${weight} ${units === 'kg' ? 'm' : 'yd'}, ${formatSeconds(reps)}`;
    return (setTableKind === 'weight_reps' && showSet(weight, reps, loadUnit)) || `${reps} ${plural(reps, 'rep')}`;
  }

  function cancelPerSide() {
    setPerSide(null);
  }

  // Any "Full workout": the lifts it gives back start again from the plan's count (settleRestored).
  function giveBack(restore) {
    const before = useAppStore.getState().workoutExercises;
    const after = restore(before);
    store.setWorkoutExercises(settleRestored(before, after).list);
    setTargetAdjustments((m) => settleRestored(before, after, m).adjustments);
    restoredRef.current += 1;
    setExtraSetArmed(false);
  }

  function handleRevertTimeCrunch() {
    if (!preCrunchSnapshot) return;
    // Only what the shortening took is given back; the work since stays.
    giveBack((live) => restoreShortened(live, preCrunchSnapshot));
    if (preCrunchRestOverrides) setRestOverrides(preCrunchRestOverrides);
    setPreCrunchRestOverrides(null);
    setTimeCrunchActive(false);
    setStarterActive(false);
    setTimeCrunchMsg('');
    setPreCrunchSnapshot(null);
    hapticsVocab.commit();
  }

  // "Short on time": everything the shortening left out comes back, the More sheet's own shortening included.
  function handleRestoreFullWorkout() {
    audit('workout.short.restore', {});
    if (timeCrunchActive) handleRevertTimeCrunch(); else hapticsVocab.commit();
    giveBack(restoreFullWorkout);
  }

  // Before the workout closes, what was left out by choice is written down, so the block review, the summary and the
  // coach's words never count it as missed. Best effort: a failed write never blocks the finish. Returns the records
  // that were not stored, to be written again once the workout has closed.
  async function recordLeftOut(slots) {
    const weekId = activeWorkout?.mesocycleWeekId;
    if (!weekId || !activeWorkout?.id) return [];
    try {
      const served = servedSetCounts({
        slots: restoreFullWorkout(slots), allocation: weeklyAllocation, sessionAdjustments,
        ease: readinessReduces ? (n) => applyReadinessToSets(n, readinessTweak) : null,
      });
      const lines = leftOutAtFinish(slots, {
        plannedFor: (e) => served[e?.routineExercise?.id],
        loggedFor: (e) => countProgressSets(slotAllSets(e)),
      });
      return await storeEvents(lines.map((line) => shortEvent(line, { workoutId: activeWorkout.id, mesocycleWeekId: weekId })));
    } catch (e) { logError('ActiveWorkoutScreen.recordLeftOut', e); return []; }
  }

  // Each record has its own id, so writing one again replaces it and never adds a second.
  async function storeEvents(events) {
    const unsaved = [];
    for (const event of events) {
      if (!await createAdaptationEvent(event).catch(() => null)) unsaved.push(event);
    }
    return unsaved;
  }

  // COMP-013: build the 15-minute starter, a true subset of Day 1. Reuses the
  // shared applyTimeCrunch with starter options (first 4 exercises, 2 sets
  // each), then maps the result back onto the session: trimmed exercises are
  // marked _timeCrunchSkipped, kept exercises keep their lifts/targets but have
  // their working-set target capped and rest cut. Revert restores Day 1 in full.
  function applyStarterSession() {
    const all = workoutExercises;
    if (!all.length) return;
    setPreCrunchSnapshot([...all]);

    const MAX_EX = 4;
    const MAX_SETS = 2;
    const asExercises = all.map(e => ({
      exerciseName:      e.exercise?.name ?? '',
      sets:              e.routineExercise?.recommendedSets ?? e.exercise?.recommendedSets ?? 3,
      restSec:           e.exercise?.restSec ?? 90,
      compoundIsolation: e.exercise?.compoundIsolation ?? 'isolation',
    }));
    const { exercises: trimmed } = applyTimeCrunch(
      asExercises, 15, workoutMinutes, { maxExercises: MAX_EX, maxSetsPerExercise: MAX_SETS },
    );

    // applyTimeCrunch's starter trim returns the first N entries in plan order,
    // so the first `keepCount` store entries are kept and the rest skipped. Map
    // by INDEX, not exercise name, duplicate or unnamed exercises can't collide.
    const keepCount = trimmed.length;
    // The cut is the "Short on time" ceiling (shortCap), so it holds against the week's own count too and the sets left
    // out are recorded at the finish.
    store.setWorkoutExercises(prev => prev.map((entry, i) => {
      const _shortOf = entry.routineExercise?.recommendedSets ?? entry.exercise?.recommendedSets ?? MAX_SETS;
      if (i >= keepCount) return { ...entry, _timeCrunchSkipped: true, _shortKeep: 0, _shortOf };
      return {
        ...entry,
        _shortKeep: MAX_SETS,
        _shortOf,
        exercise: entry.exercise ? {
          ...entry.exercise,
          restSec: Math.round((entry.exercise.restSec ?? 90) * 0.70),
        } : entry.exercise,
      };
    }));

    setTimeCrunchMsg(getStarterSessionMessage(route?.params?.starterRoutineName, keepCount, MAX_SETS));
    setTimeCrunchActive(true);
    setStarterActive(true);
  }

  // Apply the starter trim exactly once, when the session opens with the param.
  // Consume the param afterwards so a reused screen instance can never re-apply
  // it to a later (full) session via React Navigation's param merging.
  useEffect(() => {
    if (starterAppliedRef.current) return;
    if (!route?.params?.starterSession) return;
    if (!workoutExercises.length) return;
    starterAppliedRef.current = true;
    applyStarterSession();
    navigation.setParams({ starterSession: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [route?.params?.starterSession, workoutExercises.length]);

  // More, "Shorten workout": where the pre-workout "Short on time" choice would be offered (inside a block, nothing
  // limited), it is that choice, by the same rule and the same record. Readiness is asked once a day, so this is its
  // door on a later start. Anywhere else it shortens as it always has (handleTimeCrunch).
  async function handleShortenWorkout() {
    const choices = activeWorkout?.mesocycleWeekId && !starterActive ? await loadShortOptions({
      userId: user?.id,
      pending: {
        routineId: activeWorkout.routineId,
        mesocycleWeekId: activeWorkout.mesocycleWeekId,
        initialExercises: restoreFullWorkout(useAppStore.getState().workoutExercises),
      },
    }) : null;
    if (choices?.options.length) setShortChoices(choices); else handleTimeCrunch();
  }

  function handleChooseShort(option) {
    setShortChoices(null);
    const shortened = isShortened(useAppStore.getState().workoutExercises);
    if (!option) { if (shortened) handleRestoreFullWorkout(); return; }
    audit('workout.short.choose', { minutes: option.minutes });
    if (shortened) giveBack(restoreFullWorkout);
    store.setWorkoutExercises((list) => applyShortOption(list, option));
    const after = useAppStore.getState().workoutExercises;
    // An Add set or Remove set made before the choice would move the count the choice has just set.
    setTargetAdjustments((m) => {
      const next = { ...m };
      after.forEach((e) => { if (e._shortKeep !== undefined) delete next[e.exercise?.id]; });
      return next;
    });
    setExtraSetArmed(false);
    // The open lift may be one now left out: go on to the next one kept, or back to the last.
    if (after[currentExerciseIndex]?._timeCrunchSkipped) {
      const ahead = after.findIndex((e, i) => i > currentExerciseIndex && !e._timeCrunchSkipped);
      const back = after.map((e, i) => i < currentExerciseIndex && !e._timeCrunchSkipped).lastIndexOf(true);
      handleJumpToExercise(ahead >= 0 ? ahead : Math.max(0, back));
    }
    hapticsVocab.commit();
  }

  function handleTimeCrunch() {
    if (timeCrunchActive) return;
    setPreCrunchSnapshot([...workoutExercises]);
    const remainingExercises = workoutExercises.slice(currentExerciseIndex);
    if (!remainingExercises.length) return;

    // Build exercise list in planEngine format for estimator
    const asExercises = remainingExercises.map(e => ({
      exerciseName:       e.exercise?.name ?? '',
      sets:               Math.max(1, (e.exercise?.recommendedSets ?? 3) - (e.sets?.length ?? 0)),
      restSec:            restSecondsForEntry(e),
      compoundIsolation:  e.exercise?.compoundIsolation ?? 'isolation',
    }));

    // Target: fit remaining in half of a standard session (~25 min max)
    const targetMins = 25;
    const { restReduction, dropped } = applyTimeCrunch(
      asExercises,
      targetMins,
      workoutMinutes
    );

    // The whole workout as it now stands, by the same rule as "Short on time", so the two figures compare.
    const droppedNow = new Set(dropped);
    const newEstimate = workoutMinutes(workoutExercises.map((e, i) => {
      const planned = shortCap(e.routineExercise?.recommendedSets ?? e.exercise?.recommendedSets ?? 3, e);
      const done = slotAllSets(e).length;
      const ahead = i >= currentExerciseIndex;
      const out = e._timeCrunchSkipped || (ahead && done === 0 && droppedNow.has(e.exercise?.name ?? ''));
      return {
        sets: out ? done : Math.max(done, planned),
        restSec: Math.round(restSecondsForEntry(e) * (ahead ? 1 - restReduction : 1)),
      };
    }));
    const msg = getTimeCrunchMessage(dropped, restReduction, newEstimate);

    // Apply reduced rest to current session's pending exercises
    const droppedNames = new Set(dropped);

    if (store.setWorkoutExercises) {
      store.setWorkoutExercises(prev => {
        const updated = [...prev];
        for (let i = currentExerciseIndex; i < updated.length; i++) {
          const name = updated[i].exercise?.name ?? '';
          if (droppedNames.has(name) && slotAllSets(updated[i]).length === 0) {
            updated[i] = { ...updated[i], _timeCrunchSkipped: true };
          } else if (updated[i].exercise) {
            updated[i] = {
              ...updated[i],
              exercise: {
                ...updated[i].exercise,
                restSec: Math.round((updated[i].exercise.restSec ?? 90) * 0.70),
              },
            };
          }
        }
        return updated;
      });
    }

    // The cut the message promises must reach the timer (audit D13): the
    // timer reads restSecondsForEntry, never exercise.restSec, so the
    // reduction is written as the session's own rest choice for every
    // remaining exercise.
    setPreCrunchRestOverrides(restOverrides);
    setRestOverrides((prev) => {
      const next = { ...prev };
      for (let i = currentExerciseIndex; i < workoutExercises.length; i++) {
        const entry = workoutExercises[i];
        const id = entry?.exercise?.id;
        if (id == null || droppedNames.has(entry?.exercise?.name ?? '')) continue;
        next[id] = Math.max(15, Math.round(restSecondsForEntry(entry) * (1 - restReduction)));
      }
      return next;
    });
    setTimeCrunchActive(true);
    setTimeCrunchMsg(msg);
    hapticsVocab.error();
  }

  // Finish's in-flight state for the toolbar (D220 addendum 30, audit D10:
  // the toolbar's spinner was never driven). Mirrors finishingRef.
  const [finishing, setFinishing] = useState(false);
  function setFinishingFlag(v) { finishingRef.current = v; setFinishing(v); }
  // Founder request 2026-10-17. Both prompts are offered at the moment a set
  // brings an exercise to its target, never on a timer and never twice for the
  // same state: after "Keep going" the next prompt waits for another exercise
  // to reach its target (the key names the exercise and what was missed).
  // 'done'  every exercise has a working set: "That is everything".
  // 'left'  the last exercise is done but others were never started.
  // The buttons call through refs (finishRef, jumpRef) because this closure
  // was made before the set landed; the ref holds the current render's
  // handler, so the finish sees the set that was just logged.
  const endPromptKeyRef = useRef(null);
  const finishRef = useRef(null);
  const jumpRef = useRef(null);
  const skipEndedEarlyConfirmRef = useRef(false);
  finishRef.current = handleFinishWorkout;
  jumpRef.current = handleJumpToExercise;
  function promptAfterFinalExercise(kind, missed) {
    const key = `${kind}|${exercise?.id ?? ''}|${missed.map((m) => m.id).join(',')}`;
    if (endPromptKeyRef.current === key) return;
    endPromptKeyRef.current = key;
    if (kind === 'done') {
      appAlert(
        'That is everything',
        'Every exercise is done. Would you like to finish the workout?',
        [
          { text: 'Keep going', style: 'cancel' },
          { text: 'Finish', onPress: () => { finishRef.current?.(); } },
        ],
      );
      return;
    }
    appAlert(
      'Something left',
      `You have not done ${missedNamesPhrase(missed)} yet.`,
      [
        { text: 'Go back', onPress: () => { jumpRef.current?.(missed[0].index); } },
        {
          text: 'Finish anyway',
          onPress: () => {
            // Already asked: the ended-early confirm is not shown a second time.
            skipEndedEarlyConfirmRef.current = true;
            finishRef.current?.();
          },
        },
        { text: 'Keep going', style: 'cancel' },
      ],
    );
  }

  // Brief section 6 / decision 2: ask once, at finish, whether a structural
  // change stays for this workout or becomes a routine. Runs AFTER the
  // completed workout is saved, so nothing chosen (or failing) here can lose it.
  // Different weights or reps never prompt; a blank workout is offered only the
  // new-routine route. Routine writes carry structure, never achieved numbers.
  async function offerRoutineStructureSave(allSets, slots) {
    if (!user?.id || !activeWorkout?.id) return;
    // The previous version was restored while this session was open: its exercises are the version the lifter
    // just rejected, so nothing from it is offered back to the saved workout.
    if (useAppStore.getState().activeWorkout?.restoredPreviousVersion) return;
    const routineId = activeWorkout.routineId ?? null;
    let routine = null;
    let rows = [];
    if (routineId) {
      routine = await getRoutineById(routineId);
      if (!routine) return;
      rows = await getRoutineExercisesWithDetails(routineId);
    }
    // Rows the app served around a limitation, or the lifter swapped away from
    // for today because of one, are not the lifter's edit to the routine.
    let ignoreRowIds = [];
    try {
      const record = await getSessionConstraintEffect(user.id, activeWorkout.id);
      ignoreRowIds = (record?.effects ?? []).map((e) => e?.rowId).filter(Boolean);
    } catch (_) { /* no record: nothing is excluded */ }
    const planSlots = routine ? joinSwappedSlots(slots) : slots;
    ignoreRowIds.push(...planSlots.filter((e) => e?._todayOnly && e.routineExercise?.id).map((e) => e.routineExercise.id));
    const workingLogged = {};
    const layoutRows = {};
    (allSets ?? []).forEach((r) => {
      const id = r?.exerciseId ?? r?.exercise_id;
      if (id == null) return;
      (layoutRows[id] = layoutRows[id] ?? []).push(r);
    });
    const layout = {};
    Object.entries(layoutRows).forEach(([id, list]) => {
      workingLogged[id] = countProgressSets(list);
      layout[id] = {
        warmupSets: list.filter((r) => (r.setType ?? r.set_type ?? 'straight') === 'warmup').length,
        setTypes: list.map((r) => r.setType ?? r.set_type ?? 'straight'),
      };
    });
    const baseline = routineBaseline(rows, { ignoreRowIds });
    const servedSets = servedSetCounts({
      slots: planSlots, liveSlots: slots, allocation: weeklyAllocation, sessionAdjustments,
      ease: readinessReduces ? (n) => applyReadinessToSets(n, readinessTweak) : null,
    });
    let finished = finishedStructure({
      slots: planSlots, baseline, workingLogged, adjustments: targetAdjustments, servedSets, layout, ignoreRowIds, defaultSets: DEFAULT_FREEFORM_TARGET_SETS,
    });
    if (!routine) finished = finished.filter((f) => (workingLogged[f.exerciseId] ?? 0) > 0);
    const comparison = routine
      ? compareWorkoutStructure(baseline, finished)
      : { changed: finished.length > 0, kinds: {}, changes: [] };
    if (!comparison.changed) return;
    const availability = updateAvailability({ routine, userId: user.id, comparison, original: baseline });
    const exercises = {};
    rows.forEach((r) => { if (r?.exercise?.id != null) exercises[r.exercise.id] = r.exercise; });
    (slots ?? []).forEach((sl) => { if (sl?.exercise?.id != null) exercises[sl.exercise.id] = sl.exercise; });
    const changeItems = routine
      ? describeStructureChangeItems(comparison, { finished, nameOf: (id) => exercises[id]?.name ?? '' })
      : [];
    // Each change goes past the plan's own gate before it is shown: one its
    // rules block is listed as not applicable and left out of the update, and
    // one it only questions shows the plan's reason under it.
    let checked = changeItems.map((i) => ({ ...i, verdict: 'ok', reason: null }));
    try {
      if (routine) checked = await precheckStructureChanges({ routine, items: changeItems, exercises });
    } catch (e) { logError('ActiveWorkoutScreen.precheckStructureChanges', e, { workoutId: activeWorkout.id }); }
    const blockedChanges = checked.filter((c) => c.verdict === 'blocked').map((c) => c.change);
    const finishedForUpdate = blockedChanges.length ? excludeChanges(baseline, finished, blockedChanges) : finished;
    const changeLines = checked.filter((c) => c.verdict !== 'blocked').map((c) => c.line);
    const canUpdate = availability.canUpdate && changeLines.length > 0;
    const choice = await new Promise((resolve) => {
      structureChoiceRef.current = resolve;
      setStructureOffer({
        hasRoutine: !!routine,
        canUpdate,
        defaultName: routine ? `${routine.name} copy` : '',
        routineName: routine?.name ?? '',
        changes: checked.map((c) => ({ line: c.line, reason: c.reason, blocked: c.verdict === 'blocked' })),
      });
    });
    setStructureOffer(null);
    if (!choice || choice.mode === 'session') return;
    try {
      if (choice.mode === 'update' && canUpdate) {
        const res = await updateRoutineStructure({
          userId: user.id, routineId, original: baseline, finished: finishedForUpdate, exercises, workoutId: activeWorkout.id, changes: changeLines,
        });
        const outcome = updateOutcomeMessage(res);
        toast.show(outcome.text, outcome.caution ? { variant: 'warning', duration: 8000 } : { duration: 6000 });
      } else if (choice.mode === 'new') {
        const saved = await saveAsNewRoutine({ userId: user.id, name: choice.name, originalRows: rows, finished, exercises });
        toast.show(`Saved as ${saved.name}.`);
      }
    } catch (e) {
      logError('ActiveWorkoutScreen.routineStructureSave', e, { workoutId: activeWorkout.id, mode: choice.mode });
      toast.show(choice.mode === 'update'
        ? 'Your workout is saved. The saved workout may be only partly updated. You can restore the previous version from the plan.'
        : 'Your workout is saved. The saved workout could not be changed just now.', { variant: 'warning' });
    }
  }

  async function handleFinishWorkout() {
    if (!activeWorkout) { navigation.goBack(); return; }
    // A set save in flight has not reached the database yet: finishing now
    // would total the workout without it. Do nothing; the button works again
    // a moment later, when the save ends. An edit being saved is waited for instead (finishAfterEditRef).
    if (savingEditRef.current && !finishingRef.current) { finishAfterEditRef.current = true; return; }
    if (saving) return;
    if (completeSetInFlightRef.current) return;
    if (finishingRef.current) return; // double-tap guard
    // Read now, before anything is saved: saving an edit can re-seed the next
    // row, and this call would then compare the old entry with the new seed
    // and call an untouched row an unlogged set.
    const unloggedEntry = hasInProgressSetEntry();
    // A logged set still open with a changed number is saved first, as every
    // other way of leaving an edit does. A refusal shows its own reason and
    // the finish waits.
    if (editingSet && editIsDirty()) {
      setFinishingFlag(true);
      const saved = await handleSaveEditedSet();
      if (!saved) { setFinishingFlag(false); return; }
    }
    // A removed exercise's held effects are written before the session closes.
    flushPendingRemovalEffects();
    // A "Finish anyway" has already been confirmed once; read the flag and
    // clear it only now that this call is really going ahead (A3: a call the
    // guards above drop must not use up the confirmation), so it can never
    // carry over to a later Finish tap that does run.
    const skipEndedEarlyConfirm = skipEndedEarlyConfirmRef.current;
    skipEndedEarlyConfirmRef.current = false;
    setFinishingFlag(true);
    // A set deleted a moment ago is still inside its Undo window: delete it
    // for real first, so the finish counts (and the cloud holds) exactly the
    // sets the person kept.
    await flushPendingDeletes();
    audit('workout.finish.tap', {
      workoutId: activeWorkout?.id ?? null,
      loggedSetCount: loggedSets.length,
    });

    // Capture everything needed for the finish before the rating sheet might
    // cause a re-render that loses closure values.
    const snapshotExercises = workoutExercises;
    // Stage A: the screen's own tick is coarse now, so the finish reads the
    // clock directly.
    const snapshotElapsed = workoutStartTime
      // Release audit S2: never negative (a phone clock set back past the start).
      ? Math.max(0, Math.floor((Date.now() - workoutStartTime) / 1000))
      : elapsedSeconds;

    let pendingSessionResolution = null;

    async function doFinish() {
      // WK-2: count from the DB, not the in-memory exercise list, so
      // sets logged on an exercise later swapped out or removed still
      // count towards the workout total. Those rows stay in the DB and
      // in history/volume aggregates; snapshotExercises drops them,
      // which under-reported the finished workout. Fall back to memory
      // if the read fails.
      let allSets;
      try {
        const dbRows = await getWorkoutSetsForWorkout(activeWorkout.id);
        allSets = (dbRows && dbRows.length) ? dbRows : snapshotExercises.flatMap(e => slotAllSets(e));
      } catch (_) {
        allSets = snapshotExercises.flatMap(e => slotAllSets(e));
      }
      // D107-2 load semantics: the session's stored totalVolume counts a
      // per-hand dumbbell set as weight x 2 and leaves assistance out
      // entirely. D218 (founder order 2026-10-03, audit F-7, F-8): everything
      // the finish reports comes from ONE report over those rows
      // (sessionReport.js) and the shared exercise lookup (unfiltered,
      // survivor-aware, each set's own name snapshot as the fallback): the
      // Working sets and Total lifted tiles, the stored set_count and
      // total_volume (now with each exercise's type as well, so a distance
      // set's metres are not kilograms), the Exercises tile, the exercise
      // list and the share image's lifts. The list and the Exercises tile were
      // the in-memory logger list, so an exercise swapped out after its sets
      // were logged vanished from them while its sets still counted, and a
      // planned exercise with nothing logged was listed with a target as if
      // done. A failed lookup read names the sets from the logger's own
      // exercises.
      let exerciseLookup = null;
      try {
        exerciseLookup = await getExerciseLookup();
      } catch (_) { /* fall back to the logger's own exercise rows below */ }
      const loggerExercises = Object.fromEntries(
        snapshotExercises.filter(e => e.exercise?.id).map(e => [e.exercise.id, e.exercise]),
      );
      const report = buildSessionReport(allSets, exerciseLookup ?? loggerExercises);
      // Brief section 7 / decision 5: after a gap of 3 hours or more with no
      // logged set, offer once to keep or correct the duration. Normal
      // workouts get no prompt. Nothing is ended or discarded either way. The
      // workout is saved first with the recorded duration (below); the prompt
      // comes after, so quitting or dismissing it leaves a finished workout.
      let durationMinutes = Math.round(snapshotElapsed / 60);
      let durationOfferToShow = null;
      try {
        const finishedAt = Date.now();
        const setTimes = allSets.map((r) => r?.createdAt ?? r?.created_at).filter((n) => Number.isFinite(Number(n)) && Number(n) > 0);
        const offer = workoutStartTime && setTimes.length ? durationCorrectionOffer({
          startTime: workoutStartTime,
          setTimes,
          endTime: finishedAt,
        }) : null;
        if (offer?.needsPrompt) durationOfferToShow = offer;
      } catch (_) { /* the duration check never blocks the finish */ }
      const { setCount: totalSets, workingSetCount, tonnage } = report;
      const exerciseNames = report.allExerciseNames;
      // Founder device report 2026-08-24: a session done from a named
      // routine was being stored as a join of its first two exercise
      // names, so swapping an exercise in renamed the whole workout - the
      // share card titled a Back + Hams day "Ab Crunch Machine & Seated
      // Leg Curl +more". The routine name was never even offered:
      // shareSessionName's first argument was hard-coded null here, so the
      // fallback ran every time. The workout keeps the name of the day it
      // came from, and the exercise join stays what it was written to be,
      // the fallback for a free-form session that has no routine.
      let finishedRoutineName = null;
      if (activeWorkout.routineId) {
        try {
          finishedRoutineName = (await getRoutineById(activeWorkout.routineId))?.name ?? null;
        } catch (_) { /* fall back to the exercise-name title */ }
      }
      const sessionName = shareSessionName(finishedRoutineName, exerciseNames);
      const workoutUpdate = {
        endedAt: Date.now(),
        durationMinutes,
        isCompleted: true,
        name: sessionName,
        setCount: workingSetCount,
        totalVolume: tonnage,
      };
      if (pendingSessionResolution) {
        // eslint-disable-next-line global-require
        const { finishWorkoutWithSessionResolution } = require('../lib/database');
        await finishWorkoutWithSessionResolution(
          activeWorkout.id, workoutUpdate, user.id, pendingSessionResolution,
        );
      } else {
        await updateWorkout(activeWorkout.id, workoutUpdate);
      }
      // The workout is stored with its recorded duration. Now ask about the gap;
      // a chosen correction is written as an update (the end moves with it, as the
      // session editor does), and closing the sheet keeps the recorded duration.
      if (durationOfferToShow) {
        try {
          const chosen = await new Promise((resolve) => {
            durationChoiceRef.current = resolve;
            setDurationOffer(durationOfferToShow);
          });
          const minutes = Number(chosen);
          if (Number.isInteger(minutes) && minutes >= 1 && minutes !== durationOfferToShow.recordedMinutes) {
            const startMs = Number(activeWorkout.startedAt) || Number(workoutStartTime);
            const correction = { durationMinutes: minutes };
            if (Number.isFinite(startMs) && startMs > 0) correction.endedAt = startMs + minutes * 60000;
            await updateWorkout(activeWorkout.id, correction);
            durationMinutes = minutes;
          }
        } catch (e) {
          logError('ActiveWorkoutScreen.durationCorrection', e, { workoutId: activeWorkout.id });
        } finally {
          durationChoiceRef.current = null;
          setDurationOffer(null);
        }
      }
      // The workout is stored; only now may the lifter turn its structure into a routine.
      try {
        await offerRoutineStructureSave(allSets, snapshotExercises);
      } catch (e) {
        setStructureOffer(null);
        logError('ActiveWorkoutScreen.offerRoutineStructureSave', e, { workoutId: activeWorkout.id });
      }
      // C18 re-entry amendment: this finish (full completion OR ended-early,
      // both land here) resolves the required session activeWorkout was
      // started for. If it consumed a pending re-entry ease decision,
      // retire it now - one-session-only, and this is the one session it
      // was for. Best-effort: a failed clear leaves a decision that simply
      // won't match anything else (wrong session identity), never a wrongly
      // reapplied ease.
      if (activeWorkout?.reEntryEaseApplied && user?.id) {
        clearPendingReEntryEase(user.id).catch(() => {});
      }
      // Community product audit section 1: refresh the consistency
      // counters on workout completion. Best effort, and a no-op unless
      // the person has switched "Share my consistency" on - the module
      // itself gates on the toggle, calm mode/ED flag and minor status.
      if (user?.id) {
        // eslint-disable-next-line global-require
        const { publishConsistency, announceTraining, logFinishedSessionToChallenges } = require('../lib/community');
        publishConsistency(user.id).catch(() => {});
        announceTraining(user.id, false).catch(() => {}); // D221 3a: finish clears presence, best effort
        // D221 3c: session count only, best effort. Dated by the workout's own START day
        // (round 3R, F7), so a session begun late and finished after midnight counts
        // on the day it was done, not the day it ended.
        logFinishedSessionToChallenges(user.id, activeWorkout.id, localDayKey(Number(activeWorkout.startedAt) || Date.now())).catch(() => {});
      }
      // LB-8: the core value event. Counts + duration only, no
      // exercise names or loads.
      try {
        const uid = useAppStore.getState().user?.id;
        if (uid) {
          // eslint-disable-next-line global-require
          const { track } = require('../lib/engineTelemetry');
          track(uid, 'workout_completed', {
            set_count: workingSetCount,
            duration_min: Math.round(snapshotElapsed / 60),
            exercise_count: report.exerciseCount,
          }).catch(() => {});
          // E7.2 activation funnel: first-ever completed workout. C8 phase 1
          // attaches the coarse first-touch source (sanitised slug or null,
          // never a URL) so acquisition channels can be judged on activation.
          // eslint-disable-next-line global-require
          const { trackFirst } = require('../lib/telemetry/firsts');
          // eslint-disable-next-line global-require
          const { getFirstTouchSource } = require('../lib/attribution');
          trackFirst(uid, 'first_workout_logged', {
            first_touch_source: getFirstTouchSource(),
          }).catch(() => {});
        }
      } catch (_) { /* tolerate */ }
      // COMP-019: refresh the home-screen widget snapshot (consistency
      // tick). Fire-and-forget; it never blocks the finish flow.
      try {
        const uid2 = useAppStore.getState().user?.id;
        if (uid2) {
          // eslint-disable-next-line global-require
          require('../lib/widgets/writer').writeWidgetSnapshot(uid2).catch(() => {});
          // S6: a session just landed, so lay the next activation-nudge
          // stage (or clear it once activated). Self-guarding and
          // best-effort; never blocks the finish flow.
          // eslint-disable-next-line global-require
          require('../lib/notifications/scheduler').scheduleActivationNudge(uid2).catch(() => {});
          // D17: a completed session can shift the habit-derived training-
          // reminder schedule, so refresh it here too. Self-guarding
          // (no-ops until there is enough history) and best-effort; never
          // blocks the finish flow.
          // eslint-disable-next-line global-require
          require('../lib/notifications/trainingHabitSchedule').refreshHabitDerivedTrainingSchedule(uid2).catch(() => {});
          // C14 J6 (R-16): a genuine completed-training return re-lays the
          // weigh-in reminders that the three-week inactivity stand-down held
          // back. Silent: nothing is sent about the return, and the user's
          // stored preference was never changed by the stand-down. Self-
          // guarding (permission, Pro, their own toggle, quiet hours and the
          // ED gates all still apply) and best-effort; never blocks the
          // finish flow. A no-op for the everyday user whose reminders are
          // already laid, beyond re-laying the same schedule.
          // eslint-disable-next-line global-require
          require('../lib/notifications/scheduler').relayWeighInAfterTrainingReturn().catch(() => {});
        }
      } catch (_) { /* tolerate */ }
      // Push to cloud IMMEDIATELY on finish. Previously the
      // syncWorkout call only fired when the user tapped Close
      // on the Workout Summary screen, if they swiped away to
      // another tab or backgrounded the app between Finish and
      // Close, the completed workout never reached the cloud.
      // Cross-device sign-in then restored everything except
      // workouts and sets. Fire-and-forget; failures fall into
      // pending_sync_ops via syncWorkout's own retry path.
      try {
        const supabaseUserId = useAppStore.getState().session?.user?.id;
        if (supabaseUserId) {
          // eslint-disable-next-line global-require
          const { syncWorkout } = require('../lib/sync');
          syncWorkout(supabaseUserId, activeWorkout.id).catch(() => {});
        }
      } catch (_) { /* tolerate */ }
      // COMP-015: capture the session's real (nonzero, non-reverted)
      // adjustments BEFORE endWorkout clears the slice, so the summary
      // can show its confirmation row.
      const finishedAdjustments = (useAppStore.getState().sessionAdjustments || [])
        .filter(a => a.setDelta !== 0 && !a.reverted)
        .map(a => ({ muscle: a.muscle, setDelta: a.setDelta }));
      // The session's records, captured BEFORE endWorkout clears the slice -
      // the same shape of guard finishedAdjustments above already needs.
      // Read fresh: an edit saved by this same tap may have changed them.
      const { sessionPRs: detectedPRs } = useAppStore.getState();
      const finishedPRs = detectedPRs;
      // Finishing mid-rest: endWorkout() clears the rest timer in the store
      // but is not one of the Live Activity lifecycle call sites, so stop it
      // explicitly (the same fresh read the discard path makes) or the iOS
      // Live Activity keeps counting a session that is over.
      if (useAppStore.getState().restTimerActive) {
        useAppStore.getState().stopRestTimer();
      }
      clearWorkoutDrafts(activeWorkout.id);
      // Growth telemetry (workout_session_summary): counts only, as buckets.
      try {
        const c = takeSessionCounts(activeWorkout.id);
        trackNow('workout_session_summary', {
          edits: toBucket('count', c.edits),
          swaps: toBucket('count', c.swaps),
          rest_timer_uses: toBucket('count', c.rest_timer_uses),
          warmups_added: toBucket('count', c.warmups_added),
          discarded_sets: toBucket('count', c.discarded_sets),
        });
      } catch (_) { /* telemetry never blocks the finish */ }
      endWorkout();
      // D2: the whole-workout completion beat (the vocabulary event
      // existed but was never called anywhere).
      hapticsVocab.workoutComplete();
      // eslint-disable-next-line global-require
      try { require('../lib/notifications/activeWorkout').dismissActiveWorkoutNotification(); } catch (_) {}
      navigation.replace('WorkoutSummary', {
        workoutId: activeWorkout.id,
        sessionAdjustments: finishedAdjustments,
        routineId: activeWorkout.routineId || null,
        startedAt: activeWorkout.startedAt,
        endedAt: Date.now(),
        durationMinutes,
        exerciseCount: report.exerciseCount,
        setCount: totalSets,
        workingSetCount,
        tonnage,
        exerciseNames,
        detectedPRs: finishedPRs,
        openingDecisions: openingDecisionsRef.current,
        // D218 (audit F-7): one entry per exercise with a logged set, in the
        // order first logged, built from the same rows as the tiles; the rep
        // range comes from the logger's entry for that exercise when there is
        // one (it also seeds "Save as a workout").
        exerciseData: report.exercises.map((g) => {
          const entry = snapshotExercises.find(e => e.exercise?.id === g.exerciseId
            || (exerciseLookup && exerciseLookup.get(e.exercise?.id)?.id === g.exerciseId));
          return {
            exerciseId: g.exerciseId,
            name: g.name,
            recommendedSets: g.workingSetCount || 3,
            repsMin: entry?.routineExercise?.recommendedRepsMin || addedRepRange(entry?.exercise).repsMin,
            repsMax: entry?.routineExercise?.recommendedRepsMax || addedRepRange(entry?.exercise).repsMax,
            loggedSets: g.loggedSets,
          };
        }).filter(e => e.exerciseId),
      });
    }

    async function runFinish(sessionResolution = null) {
      pendingSessionResolution = sessionResolution;
      // CC29 (sections 5.3, 18): the completion effects record - which
      // planned-but-unperformed rows this session's ACTIVE EPISODE
      // constraints excuse. Written before close so the adherence reader
      // (getWeeklySessionStats) can tell effective completion from a real
      // early stop; merge-by-exercise keeps the mid-session removal
      // entries. Episode-role only (RT2-1); a session with no episode
      // effects writes nothing. Best-effort: a failure here never blocks
      // the finish.
      try {
        // Round 3 (QUALIFIED item 9), reason updated round 17, comment
        // corrected round 18: a FRESH capability read, not the screen's
        // intentState - the finish must judge on the newest facts
        // regardless of what the screen last rendered, and it costs one
        // read at session end. The resolver cannot reject (its whole
        // body is one try/catch): a failed read returns the stale-known
        // snapshot (usable) or the unknown-empty shape, which the
        // `!capState.empty` gate below skips - so nothing is excused on
        // a read that knows nothing. The round-17 claim of a
        // fallback-to-screen-state .catch described a path that could
        // never run; it is gone.
        // eslint-disable-next-line global-require
        const { loadCapabilityResolveState } = require('../lib/capability/resolve');
        const capState = user?.id
          ? await loadCapabilityResolveState(user.id, {})
          : null;
        if (user?.id && activeWorkout?.id) {
          let entries = [];
          if (capState && !capState.empty) {
            // eslint-disable-next-line global-require
            const { computeCompletionEffects } = require('../lib/capability/effective');
            // Round 2 (R2-4): resolve each row from the library for
            // judgement - the snapshot's own exercise objects are the
            // demandless routine literals for any row the serve pass did
            // not replace (a resumed session, a rule applied after
            // logging began), and with unknown excusing nothing a
            // demand-axis excusal could never fire off them. Same by-id
            // resolution serve itself performs; the memo-cached library
            // read costs nothing after first call. An unresolved id keeps
            // the partial row: unknown lane, excuses nothing, honestly.
            // eslint-disable-next-line global-require
            const { getAllExercises } = require('../lib/database');
            const libById = new Map(((await getAllExercises().catch(() => [])) ?? []).map((x) => [x.id, x]));
            ({ entries } = computeCompletionEffects(
              snapshotExercises.map((e) => {
                const raw = e?.exercise ?? e;
                return {
                  exercise: libById.get(raw?.id) ?? raw,
                  performed: (e.sets?.length ?? 0) > 0,
                  // R10-1: the record keys per planned slot.
                  rowId: e?.routineExercise?.id ?? null,
                  // R13-2: the marker rides into the projection, so the
                  // completion writer refuses the user's own rows
                  // exactly as the removal writer does.
                  userChosen: !!e?._userAdded,
                };
              }),
              capState,
            ));
          }
          // Round 10 (R10-3): the record corrects FORWARD on the
          // session's own logged facts. A movement the user re-added and
          // TRAINED was still carrying its serve-time omission, so the
          // receipt said "left out" beside the user's own logged sets,
          // the week counted a session constraint-excused that nothing
          // excused, and the block ledger's denominator dropped a slot
          // the user performed. performedIds is not an intent judgement
          // (the class the round-8 attribution probe ruled out) - it is
          // workout_sets fact, and the writer renames a performed
          // omission OR substitution with a _revoked suffix (round 11,
          // R11-1: both lanes' claims fall the same way once the
          // excluded movement happened) so every strict-matching reader
          // drops it. Runs OUTSIDE the capState gate: reconciliation
          // needs only the record and the logged sets, and must still
          // fire when the rules themselves ended mid-session.
          // Round 19 (R19-4): performed facts come from the DB, not
          // the in-memory list - WK-2's own reasoning (:3406) applied
          // to the record: sets logged on an exercise later REMOVED
          // from the session stay in workout_sets, but the removed row
          // is gone from snapshotExercises, so a snapshot-derived list
          // could never revoke an entry for a movement the user
          // demonstrably trained. Falls back to the snapshot only if
          // the read itself fails.
          let performedIds;
          try {
            const dbSetRows = await getWorkoutSetsForWorkout(activeWorkout.id);
            performedIds = [...new Set((dbSetRows ?? []).map((s) => s?.exerciseId).filter(Boolean))];
          } catch (_) {
            performedIds = snapshotExercises
              .filter((e) => (e.sets?.length ?? 0) > 0)
              .map((e) => (e?.exercise ?? e)?.id)
              .filter(Boolean);
          }
          if (entries.length || performedIds.length) {
            // eslint-disable-next-line global-require
            const { appendSessionConstraintEffects } = require('../lib/database');
            await appendSessionConstraintEffects(user.id, activeWorkout.id, entries, { performedIds }).catch(() => {});
          }
        }
      } catch (_e) { /* effects are additive; the finish must never block */ }
      const unsaved = await recordLeftOut(snapshotExercises);
      try {
        await doFinish();
        if (unsaved.length) {
          const lost = await storeEvents(unsaved);
          if (lost.length) logError('ActiveWorkoutScreen.recordLeftOut', new Error('The record of sets left out was not stored'), { records: lost.length });
        }
      } catch (e) {
        logError('ActiveWorkoutScreen.handleFinishWorkout', e, {
          userId: user?.id,
          workoutId: activeWorkout?.id,
          setCount: snapshotExercises.flatMap(ex => ex.sets || []).length,
        });
        // Reset the double-tap guard so the user can retry. On the
        // happy path the guard stays set forever because we've
        // already navigated away from this screen.
        setFinishingFlag(false);
        appAlert(
          'Could not finish workout',
          'Your sets are still saved, but the workout did not close on your device, so tap Finish workout again.',
        );
      } finally {
        pendingSessionResolution = null;
      }
    }

    // L07-F10: an unconditional confirm on every finish warned even when
    // nothing was at risk. shouldConfirmBeforeFinish (lib/workoutHelpers.js)
    // is the shared, unit-tested rule: it says "warn" only when the session
    // has zero logged sets, or a planned exercise (excluding one Time Crunch
    // consciously dropped via _timeCrunchSkipped) is about to be finished
    // with no sets at all. When every planned exercise already has a set,
    // there is nothing to silently discard, so finish immediately. A typed
    // but unlogged entry still counts as something at risk, so it keeps the
    // confirm even when every exercise is covered.
    if (!shouldConfirmBeforeFinish(snapshotExercises) && !unloggedEntry) {
      await runFinish();
      return;
    }

    // Name the unlogged set explicitly so the confirm covers the "unsaved/
    // in-progress" case too, not just the logged-set count.
    const inProgressNote = unloggedEntry
      ? ` You also have an unlogged set for ${exercise?.name || 'this exercise'} that will be lost.`
      : '';

    // ── C18 ENDED EARLY ──────────────────────────────────────────────────
    //
    // The athlete performed SOME of the planned work and is deliberately
    // stopping. Both of the obvious outcomes are forbidden: marking the whole
    // session COMPLETED claims work that never happened, and marking it
    // SKIPPED erases work that did. So this resolves the required instance as
    // ENDED_EARLY - progression moves on, the logged sets remain exactly what
    // they are, and the untouched exercises produce NO evidence rather than
    // zeros.
    //
    // Detected from the real session, not assumed: some exercise has logged
    // sets and some planned exercise has none. With nothing logged at all
    // this is not an ended-early session and the existing copy stands.
    const { isEndedEarly } = classifyFinish(snapshotExercises);

    // The workout's OWN stored week, never the block's current one: the finish
    // matches the row on it, so any other week fails to save. A workout stored
    // with no week has no instance to resolve and finishes as an ordinary one.
    const endedEarlyWeekId = activeWorkout?.mesocycleWeekId ?? null;
    const endedEarlyRoutineId = activeWorkout?.routineId ?? null;
    const canResolveEndedEarly = !!user?.id && !!endedEarlyWeekId && !!endedEarlyRoutineId;

    // "Finish anyway" from the Something left prompt was the confirmation, so
    // it closes the session as ended early without asking again. An unlogged
    // entry still gets the ordinary confirm: it would be lost silently.
    if (isEndedEarly && skipEndedEarlyConfirm && !unloggedEntry) {
      if (canResolveEndedEarly) {
        await runFinish({
          mesocycleWeekId: endedEarlyWeekId,
          routineId: endedEarlyRoutineId,
          mesocycleId: activeWorkout?.mesocycleId ?? progressionBlockId,
          resolution: 'ended_early',
          workoutId: activeWorkout.id,
        });
      } else {
        await runFinish();
      }
      return;
    }

    // The exercises never started, by name, so the confirm says what would be
    // left behind (founder request 2026-10-17). One way back, the cancel button,
    // which goes to the first missed exercise: a second 'Go back' beside it read as the same choice twice.
    const missedAtFinish = missedExercises(snapshotExercises);

    if (isEndedEarly && canResolveEndedEarly) {
      // eslint-disable-next-line global-require
      const { endEarlyConfirmation, recoveryFollows } = require('../lib/blockProgression');
      const sessions = programmePosition?.sessions ?? [];
      const instance = sessions.find((x) => x.routineId === activeWorkout?.routineId) ?? null;
      const recoveryNext = recoveryFollows(programmePosition, { routineId: activeWorkout?.routineId, weekId: endedEarlyWeekId });
      const copy = endEarlyConfirmation(
        instance ?? { name: activeWorkout?.name ?? '', order: 0 }, sessions, { recoveryNext },
      );
      appAlert(
        copy.title,
        `${missedAtFinish.length ? `You have not done ${missedNamesPhrase(missedAtFinish)} yet. ` : ''}${copy.body}${inProgressNote}`,
        [
          // Lead ruling 2026-12-23: the one way back also takes the person to the first exercise they have not
          // done (what the separate second button did), so the founder's way back of 2026-10-17 is kept in one button.
          {
            text: copy.cancel,
            style: 'cancel',
            onPress: () => { setFinishingFlag(false); if (missedAtFinish.length) handleJumpToExercise(missedAtFinish[0].index); },
          },
          {
            text: copy.confirm,
            onPress: async () => {
              // Workout closure and ENDED_EARLY are one SQLite transaction.
              // A crash can leave neither or both, never a progressed session
              // whose workout is still resumable.
              await runFinish({
                mesocycleWeekId: endedEarlyWeekId,
                routineId: endedEarlyRoutineId,
                mesocycleId: activeWorkout?.mesocycleId ?? progressionBlockId,
                resolution: 'ended_early',
                workoutId: activeWorkout.id,
              });
            },
          },
        ],
      );
      return;
    }

    // D218 (founder order 2026-10-03, audit F-7, F-19): the confirm counts
    // what is saved, from the database (a set logged on an exercise later
    // swapped out is still saved), across the exercises that have a set; it
    // counted the logger's list, planned exercises with nothing logged
    // included. A workout with nothing saved is not finished: there is
    // nothing to record, and a completed empty workout would count as a
    // session and complete the day's planned session. It is discarded
    // instead, or the person keeps going. Only a read that succeeded can say
    // nothing is saved: a failed read is not an empty workout (the sets of
    // an exercise swapped out live only in the database), so it never offers
    // the discard; it falls through to the confirm, which counts what the
    // logger holds, or says the sets could not be counted.
    let savedSets = null;
    try { savedSets = await getWorkoutSetsForWorkout(activeWorkout.id); } catch (_) { savedSets = null; }
    const savedSetsRead = Array.isArray(savedSets);
    const memorySets = snapshotExercises.flatMap(e => slotAllSets(e));
    if (savedSetsRead && savedSets.length === 0 && memorySets.length === 0) {
      // unloggedEntry is also true for a typed note or a cluster
      // entry, so the line names what was typed, not "a set".
      const typedSetNote = unloggedEntry
        ? ` What you typed in for ${exercise?.name || 'this exercise'} is not logged yet. You can keep going and log it, or discard the workout.`
        : ' You can keep going, or discard it.';
      appAlert(
        'Nothing logged yet',
        `This workout has no sets logged, so there is nothing to save.${typedSetNote}`,
        [
          { text: 'Keep going', style: 'cancel', onPress: () => { setFinishingFlag(false); } },
          {
            text: 'Discard workout',
            style: 'destructive',
            onPress: () => { setFinishingFlag(false); discardWorkout('ActiveWorkoutScreen.finishWithNothingLogged'); },
          },
        ],
      );
      return;
    }
    const confirmSets = savedSetsRead && savedSets.length ? savedSets : memorySets;
    let confirmLookup = null;
    try { confirmLookup = await getExerciseLookup(); } catch (_) { confirmLookup = null; }
    const confirmReport = buildSessionReport(confirmSets, confirmLookup);
    // N-03 (release audit): working sets, the count the summary shows and workouts.set_count stores (sessionReport.finishCountLine).
    const confirmCountLine = finishCountLine(confirmReport);
    appAlert(
      'Finish workout?',
      `${confirmCountLine}${inProgressNote}`,
      [
        { text: 'Keep going', style: 'cancel', onPress: () => { setFinishingFlag(false); } },
        { text: 'Finish workout', onPress: () => runFinish() },
      ],
    );
  }

  // COMP-015: session-adjusted working-set target, falling back to the
  // routine row's own recommendedSets (defensive - adjustedSetCount already
  // folds this in when there is no active adjustment), and finally to
  // DEFAULT_FREEFORM_TARGET_SETS so a slot with no routineExercise at all
  // (blank workout, or an exercise added mid-session) still resolves to a
  // real number instead of undefined. See DEFAULT_FREEFORM_TARGET_SETS above
  // for the full root-cause note.
  // This exercise's own Add set / Remove set adjustment (see
  // targetAdjustments), floored so the target is never below one set.
  const extraTargetSets = Math.max(
    targetAdjustments[exercise?.id] ?? 0,
    1 - (adjustedSetCount || routineExercise?.recommendedSets || DEFAULT_FREEFORM_TARGET_SETS),
  );
  const targetSets = (adjustedSetCount || routineExercise?.recommendedSets || DEFAULT_FREEFORM_TARGET_SETS) + extraTargetSets;
  const workingLogged = countProgressSets(loggedSets);
  const targetComplete = targetSets && workingLogged >= targetSets;

  // F-13 (docs/final-certification-2026-09-05/07-FINDINGS.md, evidence A8):
  // on a circuit the round belongs to the CIRCUIT, not to one station.
  // Reading each station's own logged-set count let A show "Round 3 of 3"
  // while B showed "Round 2 of 3" inside the same circuit at the same
  // moment. This is the one derivation every circuit surface reads: the
  // chip, the orientation row and the lock-screen text. The live loggedSets
  // list is authoritative for THIS station; the other stations come from
  // their own snapshotted sets. Auto-advance is untouched - it still fires
  // per station on that station's own target.
  const circuitRound = useMemo(() => {
    if (!isCircuitGroup || currentSGI == null) return null;
    const groupLogged = workoutExercises
      .map((entry, i) => (
        (entry?.supersetGroupId ?? null) === currentSGI
          ? (i === currentExerciseIndex ? workingLogged : countProgressSets(entry?.sets ?? []))
          : null
      ))
      .filter(n => n !== null);
    return circuitRoundState({ stationLogged: workingLogged, groupLogged, targetRounds: targetSets });
  }, [isCircuitGroup, currentSGI, workoutExercises, currentExerciseIndex, workingLogged, targetSets]);
  circuitRoundRef.current = circuitRound;

  // F-13 (evidence A4): the pre-set heads-up copy, forked on the group's
  // stored KIND rather than on its size. A circuit is announced as a
  // circuit, in plain words, with its rounds and its round rest; a superset
  // or giant set keeps exactly the copy it had.
  const headsUpIsCircuit = !!supersetHeadsUp?.isCircuit;
  const headsUpStations = supersetHeadsUp?.memberNames?.length ?? 0;
  const headsUpRounds = supersetHeadsUp?.rounds ?? null;
  const headsUpRestWords = formatRoundRestWords(supersetHeadsUp?.roundRestSeconds);
  const headsUpCircuitBody = [
    `${headsUpStations} stations done one after the other with no rest between them`,
    headsUpRestWords ? `, then rest ${headsUpRestWords} between rounds` : '',
    '.',
    headsUpRounds ? ` ${headsUpRounds} rounds in all.` : '',
  ].join('');

  // Campaign 20 Phase 2, Stage 3/4 (design section 9.3): prescriptions[i] is
  // the resolver's prescription for working position i+1 (1-based
  // elsewhere, 0-indexed here). Reactive to `packet` (readiness changes,
  // overrides, today's logged sets all flow through it), so the NowCard
  // range/provenance line and the upcoming-set previews below always read
  // the CURRENT resolved state, not a stale computeSetTargets snapshot.
  // Capped to cover at least the current entry even past targetSets (an
  // "extra set" logged beyond the plan).
  const prescriptions = useMemo(() => {
    if (!packet) return [];
    const count = Math.max(targetSets || 0, workingLogged + 1);
    const list = [];
    for (let pos = 1; pos <= count; pos++) {
      // EL-10: no automatic load-step suggestion for a circuit station or
      // ballistic exercise - every upcoming-set preview stays history-only.
      list.push(targetFor(packet, { index: pos, evidenceClass: currentEvidenceClass }, loggedSets));
    }
    return list;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [packet, targetSets, workingLogged, currentEvidenceClass, entryUnit, barWeight]);

  // Campaign 20 Phase 2 Stage 15 (restore/replay verification): keep the
  // LIVE (not-yet-logged) box in step with a mid-session edit or delete of
  // an EARLIER logged set. handleSaveEditedSet/handleDeleteSetWithUndo already
  // update loggedSets/workoutExercises, which the packet/prescriptions memo
  // above already reacts to (the upcoming-preview rows and the provenance
  // line pick this up for free) - but the box's actual weight/reps VALUE
  // lives in the separate `currentSet` state, seeded once by loadHistory or
  // handleCompleteSet and otherwise left alone so a user's own typed entry
  // is never silently overwritten. An untouched GHOST seed (isGhost: true -
  // the app's own suggestion, never something the user typed) is not user
  // input, so re-seeding it whenever the resolver's prescription for this
  // exact position changes underneath it is safe and correct. Without this,
  // editing or deleting the set the seed was computed from left the box
  // showing the pre-edit prescription until the athlete backed out of the
  // exercise and back in - a directly-connected defect surfaced by the
  // Stage 15 restore/replay test plan (docs/live-prescription-campaign-20-
  // 2026-08-16/CAMPAIGN-20-PHASE-1-DESIGN.md §20's replay tests).
  useEffect(() => {
    if (!currentSet.isGhost) return;
    // Last workout's own numbers are the suggestion on an added exercise: the coach's do not write over them.
    if (addedSetCount(currentEntry) != null && useLastRunId === (exercise?.id ?? null) && lastCellFor(workingLogged)) return;
    // A "Log remaining" run saves the numbers its dialog stated, not the coach's next suggestion.
    if (tickAllRemainingRef.current > 0) return;
    const live = prescriptions[workingLogged];
    if (!live) return;
    // The same fallback as the seed (D220 addendum 28): a re-seed never
    // blanks a well the last working set can fill.
    const lastWorking = [...loggedSets].reverse().find(isWorkingSetRow) || null;
    const swapCarried = swapCarryRef.current && swapCarryRef.current.exerciseId === (exercise?.id ?? null)
      ? swapCarryRef.current.weight : null;
    // The engine's numbers where it has them; otherwise the preceding working set's weight and reps.
    const seed = nextEntrySeed({ live, lastWorking, swapCarriedWeight: swapCarried, defaultReps: DEFAULT_SET.reps });
    const w = seed.weight;
    const r = seed.reps;
    if (String(w) === String(currentSet.weight) && r === currentSet.reps) return;
    setCurrentSet(cs => ({ ...cs, weight: w, reps: r, isGhost: seed.isGhost }));
    seededEntryRef.current = { weight: w, reps: r };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prescriptions, workingLogged]);

  // Card-header line 1 (COMP-001): where am I, what kind of set. The whole
  // line opens the set-type picker (it replaced SetEntry's card-foot row).
  const orientationLabel = (() => {
    if (currentSet.setType === 'warmup') {
      return `Warm-up set ${loggedSets.filter(s => s.setType === 'warmup').length + 1}`;
    }
    if (isDeloadWeek) return `Light set ${workingLogged + 1}: Easy`;
    // F-13 (evidence A5): on a circuit station this line said "Set 3 of 3 -
    // Superset" while the chip directly above it said "Circuit · Round 3 of
    // 3". A circuit counts rounds, and the round is the circuit's own (see
    // circuitRound above), so both now read from the same derivation.
    if (circuitRound) {
      const pos = circuitRound.targetRounds
        ? `Round ${circuitRound.round} of ${circuitRound.targetRounds}`
        : `Round ${circuitRound.round}`;
      return `${pos}: Circuit`;
    }
    // Past the target with no extra set armed there is no "set 4 of 3"
    // (audit D10): the line says the target is met.
    if (targetSets && workingLogged >= targetSets && !extraSetArmed) {
      return Number(targetSets) === 1 ? '1 set done' : `All ${targetSets} sets done`;
    }
    const pos = targetSets ? `Set ${workingLogged + 1} of ${targetSets}` : `Set ${workingLogged + 1}`;
    const mode = (currentSGI != null && pairedExerciseName)
      ? 'Superset'
      : (SET_TYPE_OPTIONS.find(o => o.value === currentSet.setType)?.label ?? 'Working');
    return `${pos}: ${mode}`;
  })();
  // Stage A (D220): the rest sheet's "next set" line is the position line the
  // Now card used to carry, with the entry's weight and reps when it holds
  // them.
  // Declared ABOVE restSheetNextLabel, which reads it (2026-10-09 audit C2:
  // declared below, it read undefined and every kind fell to weight_reps).
  const activeExerciseType = exercise?.exerciseType || 'weight_reps';
  const restSheetNextLabel = (() => {
    if (targetSets && workingLogged >= targetSets && !extraSetArmed) return orientationLabel;
    const w = currentSet?.weight;
    const r = currentSet?.reps;
    const kind = ['reps_only', 'duration', 'distance'].includes(activeExerciseType) ? activeExerciseType : 'weight_reps';
    if (kind === 'reps_only') return r ? `${orientationLabel} · ${r} reps` : orientationLabel;
    if (kind === 'duration') return r ? `${orientationLabel} · ${formatSeconds(r)}` : orientationLabel;
    if (kind === 'distance') return (w || r) ? `${orientationLabel} · ${w || 0} ${units === 'kg' ? 'm' : 'yd'} · ${formatSeconds(r || 0)}` : orientationLabel;
    if (w && r) return joinDot(orientationLabel, showSet(w, r, entryUnit));
    return orientationLabel;
  })();

  // stalledAdvice (the 3-session same-weight nudge with its hard-coded,
  // unit-blind +2.5 literal) is RETIRED as of Campaign 20 Phase 2 (design
  // section 3, authority 7). Its provenance-line successor retired in turn
  // with the in-card coach line (founder device order 2026-08-17).

  // The B2 readiness line for the coach slot retired with the in-card coach
  // line (founder device order 2026-08-17); the readiness sheet still
  // carries the written why on demand.


  const handleCurrentSetChange = useCallback((next) => {
    if (!next.isGhost && currentSet.isGhost) setGhostSet(null);
    // F-180 (LOC-860): numbers the lifter typed or stepped are theirs, even if
    // they equal what the screen had filled in, so they log on one tap.
    if (!next.isGhost) {
      confirmedSuggestionRef.current = {
        key: `${exercise?.id ?? ''}|${loggedSets.length}`, weight: next.weight, reps: next.reps,
      };
    }
    setCurrentSet(next);
  }, [currentSet.isGhost, exercise?.id, loggedSets.length]);

  // ── Stages B and C (D220, 12-BUILD-SPEC sections 1.4, 1.5, 2a, 4) ────────
  // The set table's rows and the keypad. Every number here is display plus a
  // callback into the handlers above: logging is handleCompleteSetPress, the
  // edit is openEditSet / handleSaveEditedSet, the entry writes through
  // handleCurrentSetChange so the ghost seed and the typed provenance keep
  // their meaning. Seconds live in `reps` and distance in `weight`, as the
  // app always stored them (workoutHelpers.formatLoggedSet).
  const setTableKind = ['reps_only', 'duration', 'distance'].includes(activeExerciseType)
    ? activeExerciseType : 'weight_reps';
  const timeField = (setTableKind === 'duration' || setTableKind === 'distance') ? 'reps' : null;
  // The unit this exercise's load is typed and shown in: pounds for loaded work when the body unit is lb. A
  // distance keeps its metres or yards, a time its seconds, and reps-only work has no load.
  const loadUnit = setTableKind === 'weight_reps' ? entryUnit : 'kg';
  const loadLb = loadUnit === 'lbs';
  // What the weight well shows for a stored kg text: the text just typed while it still means that figure, else the
  // figure in the gym unit (kgToBoxText). The typed text belongs to the exercise, kind and unit it was typed in: a
  // distance of 40 is never read back as 40 lb on the next lift.
  const weightTypedRef = useRef(null);
  const typedKey = `${exercise?.id ?? ''}|${setTableKind}|${loadUnit}`;
  function weightWellText(kgText) {
    const typed = weightTypedRef.current;
    if (typed && typed.key === typedKey && typed.kg === String(kgText ?? '')) return typed.text;
    return setTableKind === 'weight_reps' ? kgToBoxText(kgText, loadUnit) : String(kgText ?? '');
  }
  const isWarmupEntry = currentSet.setType === 'warmup';
  const activeField = editingSet ? editField : entryField;
  const activeSource = editingSet ? editValue : currentSet;
  const activeIsTime = activeField != null && activeField === timeField;
  const activeRules = activeField === 'reps'
    ? REPS_RULES
    : (setTableKind === 'distance' ? DISTANCE_RULES : WEIGHT_RULES);
  // The bar steps by the ONE increment rule the coach uses (D220 addendum
  // 34, audit D11): a dumbbell steps to the next bell on the rack, a
  // kettlebell to the next bell on the shelf, a barbell by the plate.
  // D220 addendum 37 (audit D7): the bar's step is the coach's increment
  // (resolveLoadIncrement) floored at a loadable step, so a 20 kg bar never
  // steps to 21 kg; a bell steps up to the next bell and DOWN to the
  // previous one, which is its own gap (12 kg steps down to 10, not to 8).
  const barLoadOpts = {
    incrementKg: loadLb ? null : (exercise?.incrementKg ?? exercise?.increment_kg ?? null),
    units: loadLb ? 'lbs' : units,
    category: exercise?.exerciseCategory || exercise?.exercise_category || 'compound',
    equipmentCategory: exercise?.equipmentCategory ?? exercise?.equipment_category ?? exercise?.equipment ?? null,
  };
  // Both keys step from the figure in the box.
  const barLoadBase = parseDecimalInput(weightWellText(activeSource?.weight ?? currentSet.weight)) || 0;
  const weightStepKg = resolveBarLoadStep(barLoadBase, barLoadOpts, 'up');
  const weightStepDownKg = resolveBarLoadStep(barLoadBase, barLoadOpts, 'down');
  // The reps well has no step keys: a rep count is typed (founder, D220 addendum 24). Weight steps by the plate; a
  // time well steps by 5 s inside the bar.
  const activeStep = activeField === 'weight' ? (setTableKind === 'distance' ? 1 : weightStepKg) : 1;
  const inputOpen = activeField != null;
  useEffect(() => {
    if (!inputOpen) {
      barHeightRef.current = 0;
      setBarHeight(0);
    }
  }, [inputOpen]);
  // The keyboard goes away by itself after 5 seconds with nothing typed or
  // stepped (founder, 2026-10-15: "the keyboard stays up unless you press
  // down. I would like that to go back down after like 5 seconds
  // inactivity"). For an entry it is the same as pressing the bar's OK: the
  // typed numbers stay, nothing is logged. For an edit of a logged set ONLY
  // the keyboard goes: the edit stays open with what was typed, and is saved
  // the way leaving it always is (a tap elsewhere), never by the clock,
  // which could save a half-typed number or raise a refusal with no touch
  // from the person (fresh-eyes review 2026-10-15, should-fix 19).
  // `inputActivity` is bumped by every keystroke, step, Next and well open,
  // which re-arms the clock; after it fires nothing re-arms until the next
  // touch.
  //
  // Usability round one (2026-12-20, A2 / U-010): the clock NEVER closes the keyboard while the focused row holds a
  // number the person typed or stepped and has not logged (an edit of a logged set: while it differs from what was
  // saved). The 5 seconds itself is kept: it is the founder's own order of 2026-10-15 ("like 5 seconds inactivity"),
  // so the lead's ruling to move it to 15 s is not applied here (see the report).
  const [inputActivity, setInputActivity] = useState(0);
  const idleDismissRef = useRef(null);
  // The row a change was made on: exercise, slot and sets logged so far. Logging a set, or moving to another
  // exercise, changes the key, so a change made on one row never holds the next row's keyboard open.
  const entryChangeKey = `${currentExerciseIndex}|${exercise?.id ?? ''}|${loggedSets.length}`;
  const changedEntryKeyRef = useRef(null);
  idleDismissRef.current = () => {
    // Founder, 2026-12-23: it goes down after 5 seconds whatever is in the box ("The keyboard should automatically
    // retract after 5 seconds of inactivity"). The 20 Dec hold for a typed, unlogged number is withdrawn; the number
    // stays in the box either way.
    Keyboard.dismiss();
    if (!editingSet) handleInputOk();
  };
  useEffect(() => {
    if (!inputOpen) return undefined;
    const id = setTimeout(() => { idleDismissRef.current?.(); }, LOGGER_IDLE_DISMISS_MS);
    return () => clearTimeout(id);
  }, [inputOpen, inputActivity]);
  function writeActiveField(field, next) {
    changedEntryKeyRef.current = entryChangeKey;
    if (editingSet) setEditValue((v) => ({ ...(v || {}), [field]: next, isGhost: false }));
    else handleCurrentSetChange({ ...currentSet, [field]: next, isGhost: false });
  }
  // An exercise change (a jump, an advance, a group jump) closes the keypad
  // and any edit, so a pad never writes into another exercise's entry.
  // Keyed on the exercise id as well as the index (audit D15): a swap and a
  // removal change the exercise without changing the index, and the new
  // exercise inherited the extra pending rows, the open well and the edit.
  // The row sheet closes too (audit D4): left open across an advance, its
  // Delete removed the set from the database and then filtered the NEW
  // exercise's sets in the store.
  useEffect(() => {
    setEntryField(null);
    setEditField(null);
    setEditingSet(null);
    setEditValue(null);
    setRowSheet(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentExerciseIndex, exercise?.id]);
  function editIsDirty() {
    if (!editingSet) return false;
    const latestEdit = editValueRef.current;
    return String(latestEdit?.weight ?? '') !== String(editingSet.weight ?? '')
      || String(latestEdit?.reps ?? '') !== String(editingSet.actualReps ?? editingSet.reps ?? '');
  }
  // Leaving an edit saves it (founder report 2026-10-11: the discard prompt
  // came up on a box tap, the edit having been left open when the keyboard
  // went away; amends D220 addendum 28, 3b, whose concern was a change lost
  // silently). Opening another well with a change in hand saves the change
  // first; a change that cannot be saved shows its reason and stays open.
  function openWell(field, set = null) {
    if (editingSet && editIsDirty() && (set?.id ?? null) !== editingSet.id) {
      handleSaveEditedSet().then((saved) => { if (saved) openWellNow(field, set); });
      return;
    }
    openWellNow(field, set);
  }
  function openWellNow(field, set = null) {
    hapticsVocab.selection();
    setInputActivity((n) => n + 1);
    // Typing is staying: a pending auto-advance would carry the pad away.
    if (set && editingSet && set.id === editingSet.id) {
      // The row already being edited: only the field moves, the typed
      // values stay (audit D2: re-opening the edit re-seeded them from the
      // saved set, so tapping the reps well threw the typed weight away).
      setEditField(field);
      setEntryField(null);
    } else if (set) {
      openEditSet(set);
      setEditField(field);
      setEntryField(null);
    } else {
      if (editingSet) { closeEditSet(); setEditField(null); }
      setEntryField(field);
    }
    inputRowRef.current = set ? (set.id ?? null) : 'next';
    replaceOnFirstKeyRef.current = true;
    setTimeDraft(null);
  }
  // Scroll so the row being typed into sits above the keypad. The pad's
  // height is known once it lays out, so this runs on that layout too.
  // Set while the person's finger moves the list: a programmatic scroll then
  // would fight the finger (founder report 2026-10-11, Sentry VOLYUME-3J).
  const userDraggingRef = useRef(false);
  // After a set is logged the next open row comes into view, now that only the sets scroll.
  const loggedCountRef = useRef(loggedSets.length);
  const nextRowOpenRef = useRef(false);
  useEffect(() => {
    const more = loggedSets.length > loggedCountRef.current;
    loggedCountRef.current = loggedSets.length;
    if (!more) return undefined;
    const id = setTimeout(() => {
      if (nextRowOpenRef.current) scrollRowAboveBar('next', spacing.sm);
      revealCaption();
    }, 200);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loggedSets.length]);
  // `spare`: room kept below the row for the rows after it, so at least three set rows show over the keyboard; the row
  // itself never goes under the column labels.
  function scrollRowAboveBar(rowId, padHeight, spare = 0) {
    if (userDraggingRef.current) return;
    const rowY = rowYRef.current[rowId];
    const viewport = scrollViewportRef.current;
    if (!Number.isFinite(rowY) || !viewport || !padHeight) return;
    const top = activeSectionYRef.current + tableYRef.current + rowY;
    const bottom = top + 64;
    const visibleBottom = viewport - padHeight;
    let y = null;
    const highest = Math.max(0, top - 48);
    if (bottom + spare > visibleBottom) {
      y = bottom + spare - visibleBottom + spacing.sm;
      y = Math.max(0, spare ? Math.min(y, highest) : y);
    }
    // With the keyboard up, what follows the rows is whole or wholly off, never half under the step bar.
    if (spare) y = clearOfTheEdge(y ?? scrollOffsetRef.current, highest) ?? y;
    if (y != null) scrollRef.current?.scrollTo({ y, animated: true });
  }
  // Where the list has to move from `offset` so that its bottom edge cuts neither the plate caption nor the Add set row,
  // or null when it cuts neither. The warm-up card or the chips at the top are not cut by the move either.
  function clearOfTheEdge(offset, maxY) {
    const tableTop = activeSectionYRef.current + tableYRef.current;
    const caption = captionBoxRef.current;
    const footer = footerBoxRef.current;
    const lead = warmupBoxRef.current ?? stripBoxRef.current;
    const at = {
      offset, viewport: scrollViewportRef.current, maxY,
      whole: lead ? { top: activeSectionYRef.current + lead.y, height: lead.height } : null,
    };
    const first = caption ?? footer;
    if (!first) return null;
    const last = footer ?? caption;
    const both = captionRevealY({ ...at, top: tableTop + first.y, height: last.y + last.height - first.y });
    if (both == null || !caption || !footer || !(both < offset)) return both;
    // No room for the two: the caption alone, if that fits.
    return captionRevealY({ ...at, top: tableTop + caption.y, height: caption.height });
  }
  // The rest panel docks under the list and takes height from it, resting or not (its Rest length row is there before a
  // set is logged), which could leave the plate caption or the Add set row cut in half at the panel's top edge. The list
  // moves up by the hidden part, so what is there reads whole.
  function revealCaption({ resized = false } = {}) {
    if (userDraggingRef.current) return;
    if (inputOpenRef.current) {
      if (inputRowRef.current) scrollRowAboveBar(inputRowRef.current, spacing.sm, 152);
      return;
    }
    // The keyboard has gone and the whole table fits again: back to the top, not part way down the warm-up card.
    const footer = footerBoxRef.current;
    const fits = footer && activeSectionYRef.current + tableYRef.current + footer.y + footer.height <= scrollViewportRef.current;
    const y = resized && fits && scrollOffsetRef.current > 0 ? 0 : clearOfTheEdge(scrollOffsetRef.current);
    if (y != null) scrollRef.current?.scrollTo({ y, animated: true });
  }
  const inputRowRef = useRef(null);
  // The keyboard going away on its own (Android back, an iOS drag-down)
  // closes the well too (2026-10-09 audit C6), unless another input already
  // holds focus: moving between wells can hide and re-show the keyboard.
  const inputOpenRef = useRef(false);
  // The listener is registered once, so it cannot read the edit; it counts
  // the leave and the effect below, which reads the current edit, settles it.
  const [editLeftTick, setEditLeftTick] = useState(0);
  // Android Back puts the keyboard away but leaves the well focused, so the step bar stays, now at the very bottom
  // of the screen: it then needs the safe inset the keyboard was covering (seen over the navigation bar, 2026-12-24).
  const [keyboardUp, setKeyboardUp] = useState(false);
  useEffect(() => {
    // The Will events (iOS only) come before the keyboard's slide, so the pinned header changes with it, not after it.
    const subs = [
      ...['keyboardWillShow', 'keyboardDidShow'].map((name) => Keyboard.addListener(name, () => setKeyboardUp(true))),
      ...['keyboardWillHide', 'keyboardDidHide'].map((name) => Keyboard.addListener(name, () => setKeyboardUp(false))),
    ];
    return () => subs.forEach((sub) => sub.remove());
  }, []);
  // While the keyboard is up for a set, the pinned header is the exercise name alone, so at least three set rows stay in view.
  const headerCompact = keyboardUp && (inputOpen || !!cluster);
  useEffect(() => {
    const sub = Keyboard.addListener('keyboardDidHide', () => {
      if (!inputOpenRef.current) return;
      if (TextInput.State.currentlyFocusedInput()) return;
      setEntryField(null);
      setEditField(null);
      setTimeDraft(null);
      setEditLeftTick((n) => n + 1);
    });
    return () => sub.remove();
  }, []);
  // The keyboard going away by any route (a blank tap, an iOS drag, Android
  // back) leaves an edit of a logged set: a change is saved, an untouched
  // edit closes. It had stayed open unseen, and the next box tap asked to
  // discard it (founder report 2026-10-11).
  useEffect(() => {
    if (!editLeftTick || !editingSet) return;
    if (editIsDirty()) handleSaveEditedSet(); else closeEditSet();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editLeftTick]);
  // D220 addendum 25: the first keystroke into a freshly opened well REPLACES
  // what the well held, as the retired keypad did. selectTextOnFocus is kept,
  // but on the founder's iPhone it did not select the seed under autoFocus
  // (the 2.9.0 screenshots show the caret after "63" and after "9", nothing
  // selected), so a typed digit appended to the seed instead of replacing
  // it. The flag is armed whenever a well opens or the keyboard moves to the
  // next well, and spent by the first change or step.
  const replaceOnFirstKeyRef = useRef(false);
  const activeInputValueRef = useRef('');
  // A time well's input shows what was typed, not a re-format of it on every
  // keystroke (2026-10-09 audit C9: "1:30" became 2:10 and a backspace from
  // 1:00 stuck). The draft is the text; the seconds are written beside it.
  const [timeDraft, setTimeDraft] = useState(null);
  useEffect(() => {
    if (inputOpen && barHeight > 0 && inputRowRef.current) scrollRowAboveBar(inputRowRef.current, barHeight);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inputOpen, barHeight, entryField, editField]);
  function closeInput() {
    setEntryField(null);
    setEditField(null);
    setTimeDraft(null);
  }
  // The bar's OK (founder, 2026-10-11): the keyboard goes away and the box
  // closes, keeping what was typed, logging nothing. Dismissed explicitly:
  // on Android the keyboard can outlive the field it was opened for.
  function handleInputOk() {
    Keyboard.dismiss();
    closeInput();
  }
  // The bar's Note (founder, 2026-10-11: notes open from "the notes button
  // alongside Log", never by themselves): the keyboard goes away, the typed
  // numbers stay, and the next set's note opens.
  function handleInputNote() {
    Keyboard.dismiss();
    closeInput();
    setRowSheet({ kind: 'next', title: 'Next set' });
  }
  function handleInputStep(delta) {
    if (!activeField) return;
    setInputActivity((n) => n + 1);
    replaceOnFirstKeyRef.current = false;
    hapticsVocab.selection();
    if (activeIsTime) {
      const secs = Math.min(Math.max((Number(activeSource?.reps) || 0) + delta, 0), 5999);
      writeActiveField('reps', secs);
      setTimeDraft(null);
      return;
    }
    if (activeField === 'reps') {
      writeActiveField('reps', stepValue(activeSource?.reps, delta, REPS_RULES, 1));
    } else {
      // The step down is its own size on a bell (see weightStepDownKg).
      if (delta < 0 && setTableKind !== 'distance') delta = -weightStepDownKg;
      if (loadLb) {
        // Steps are pounds (5 lb a plate pair); the stored value is the kilograms of the new pound figure.
        const nextLb = stepValue(barLoadBase, delta, LB_RULES, 0);
        writeActiveField('weight', String(lbToKg(nextLb)));
      } else {
        writeActiveField('weight', String(stepValue(weightWellText(activeSource?.weight), delta, activeRules, 0)));
      }
    }
  }
  function handleInputNext() {
    if (activeField !== 'weight') return;
    setInputActivity((n) => n + 1);
    if (editingSet) setEditField('reps'); else setEntryField('reps');
    replaceOnFirstKeyRef.current = true;
    setTimeDraft(null);
  }
  // On the next row the keyboard's last action LOGS the set (founder,
  // 2026-10-09: "you have to press the sets and reps button to allow you to
  // then press complete a set, it's too many clicks"): the input closes and
  // the same press handler the row's tick uses runs, so typing the reps and
  // pressing Log is the whole set. An edit of a logged set keeps Done.
  function handleInputLog(e) {
    if (refuseCheck(touchOf(e))) return;
    // A straight set that would be refused keeps the keyboard up for the
    // correction (audit P10): the press handler shows the refusal itself.
    if (!cluster && !perSide && !validateSetEntryValue({ value: currentSet, exercise, units }).ok) {
      handleCompleteSetPress();
      return;
    }
    closeInput();
    // The same action as the row's check: mid-cluster that is Finish cluster
    // (2026-10-09 audit B3: handleCompleteSetPress would restart the cluster).
    if (cluster) finishCluster(); else handleCompleteSetPress();
    typedLogRef.current = true; // after the press, which marks every log as a plain tick
  }
  // Skip on the rest panel. Someone who typed the last set and logged it from the keyboard is about to type the next one, so
  // its weight box opens; someone ticking the numbers as they stand is left to tick.
  function handleSkipRest() {
    useAppStore.getState().stopRestTimer();
    if (typedLogRef.current && nextRowShown && !inputOpen && !isWarmupEntry && !cluster && !perSide && setTableKind === 'weight_reps') openWell('weight');
    typedLogRef.current = false;
  }
  function handleInputDone() {
    if (editingSet) {
      const changed = editIsDirty();
      // The field stays open until the save lands (closeEditSet and the
      // save's success path clear it), so a refused save keeps the pad.
      if (changed) handleSaveEditedSet(); else closeEditSet();
      return;
    }
    closeInput();
  }
  const unshownReplaceRef = useRef(null);
  // The one input path (D220 addendum 18): the open well is a TextInput on
  // the phone's numeric keyboard, with the SetEntry fields' own parsing;
  // the step bar above the keyboard carries the steps, Next and Done.
  function handleInputChange(raw) {
    if (!activeField) return;
    setInputActivity((n) => n + 1);
    let text = raw;
    const unshown = unshownReplaceRef.current;
    unshownReplaceRef.current = null;
    if (replaceOnFirstKeyRef.current) {
      replaceOnFirstKeyRef.current = false;
      const held = String(activeInputValueRef.current ?? '');
      // The new text is the held value plus one typed character: the one
      // character is the value (a deletion or a selection-replace passes
      // through unchanged).
      if (held !== '' && text.length === held.length + 1 && text.startsWith(held)) {
        text = text.slice(held.length);
        unshownReplaceRef.current = { raw, text };
      }
    } else if (unshown && raw.length === unshown.raw.length + 1 && raw.startsWith(unshown.raw)) {
      // Typed onto the old text before the replacement was drawn ("609" then "6090"): it follows the replacement.
      text = unshown.text + raw.slice(unshown.raw.length);
      unshownReplaceRef.current = { raw, text };
    }
    if (activeIsTime) { setTimeDraft(text); writeActiveField('reps', parseTimeToSeconds(text)); return; }
    // A comma is a decimal point (audit C8; the house parseDecimalInput rule).
    text = text.replace(/,/g, '.');
    if (activeField === 'reps') {
      const n = parseInt(text, 10);
      // 1 to 200 reps; a keystroke that leaves that range is refused, never
      // clamped silently (D220 addendum 34, audit D14).
      if (!Number.isNaN(n)) {
        if (n >= 1 && n <= 200) writeActiveField('reps', n);
        else hapticsVocab.press(); // refused keystroke: a light tap says it did not take
      } else if (text === '') writeActiveField('reps', '');
      return;
    }
    if (loadLb) {
      // Pounds are typed to one decimal and stored as kilograms. The typed text is kept beside the stored
      // figure so the well shows what was typed (a half-typed "13" is not rewritten as "13.0").
      const okLb = /^\d{0,4}(\.\d?)?$/.test(text) && (text === '' || Number(text) <= 1100);
      if (okLb) {
        const kgNum = entryTextToKg(text, 'lbs');
        const kgText = Number.isFinite(kgNum) ? String(kgNum) : '';
        weightTypedRef.current = { text, kg: kgText, key: typedKey };
        writeActiveField('weight', kgText);
      } else hapticsVocab.press();
      return;
    }
    const ok = setTableKind === 'distance'
      ? /^\d{0,5}\.?\d{0,2}$/.test(text)
      : (/^\d{0,3}(\.\d{0,2})?$/.test(text) && (text === '' || Number(text) <= 500));
    if (ok) {
      weightTypedRef.current = { text, kg: text, key: typedKey };
      writeActiveField('weight', text);
    } else hapticsVocab.press(); // refused keystroke (a third decimal, over 500): a light tap
  }
  // An iOS number pad has no return key. Left typed as 'next' or 'done', the
  // founder's iPhone drew a floating return-key capsule over the keypad that
  // duplicated the bar's own Next and Log and opened a band of space between
  // the two (2.9.0 screenshots, D220 addendum 23), so on an iOS pad the
  // return key type is left unset and the bar is the input's accessory. The
  // time keyboard has a real return key and keeps its type; Android's action
  // key keeps its type.
  const iosPad = Platform.OS === 'ios' && !activeIsTime;
  // One accessory per input (2026-10-09 audit B1): React Native attaches an
  // InputAccessoryView to the input it finds ONCE, when the accessory enters
  // the window, so a bar shared across the weight and reps inputs stayed on
  // the first. The id names the field and the row, and the accessory is
  // keyed by it, so every open well mounts its own. Every iOS well gets one,
  // the time well included (audit B2).
  // The draft is only what the person typed: the well shows it while it still means the stored seconds. Any
  // other writer of the entry (the Last cell, Same as last, use last session, History "Use", a warm-up or a
  // prescription apply) moves the stored seconds away from the draft, and the well then shows what will be
  // saved instead of a stale 45 over a stored 60 (LOC-863, review round 2). One rule at the well, so no writer
  // can forget to clear the draft.
  const timeDraftHoldsStored = timeDraft != null && String(parseTimeToSeconds(timeDraft)) === String(activeSource?.reps ?? '');
  const barAccessoryId = activeField ? `${LOGGER_BAR_ACCESSORY_ID}-${activeField}-${editingSet ? editingSet.id : 'next'}` : null;
  const activeInputField = activeField ? {
    field: activeField,
    value: activeIsTime
      ? (timeDraftHoldsStored ? timeDraft : (activeSource?.reps === '' || activeSource?.reps == null ? '' : formatSeconds(activeSource.reps)))
      : (activeField === 'weight' ? weightWellText(activeSource?.weight) : String(activeSource?.[activeField] ?? '')),
    onChangeText: handleInputChange,
    // 'numbers-and-punctuation' is an iOS keyboard; Android has no mapping
    // for it and opened the letters keyboard on every time well (audit D8).
    // Android's number pad has no colon: a plain number is seconds
    // (parseTimeToSeconds), so 90 is 1:30.
    keyboardType: activeIsTime
      ? (Platform.OS === 'ios' ? 'numbers-and-punctuation' : 'numeric')
      : (activeField === 'weight' ? 'decimal-pad' : 'number-pad'),
    testID: activeField === 'weight' ? 'volyume-weight-input' : 'volyume-reps-input',
    returnKeyType: iosPad ? undefined : (activeField === 'weight' && timeField !== 'weight' ? 'next' : 'done'),
    inputAccessoryViewID: Platform.OS === 'ios' ? barAccessoryId : undefined,
    onSubmitEditing: activeField === 'weight' ? handleInputNext : (editingSet ? handleInputDone : handleInputLog),
  } : null;
  activeInputValueRef.current = activeInputField ? activeInputField.value : '';
  inputOpenRef.current = inputOpen;

  // Section 2a: last session at each position (the most recent earlier one,
  // none when last session had no set there), the coach's numbers
  // over the coach's rule, and the smallest set that would be a record at the
  // row's weight. Warm-ups and working sets number independently (D1 #2).
  const prevWorkingSets = prevSets.filter(isWorkingSetRow);
  const prevWarmupSets = prevSets.filter((x) => !isWorkingSetRow(x));
  // The workout a previous set belongs to: the key History names that session by.
  function sessionKeyOf(set) {
    return set?.workoutId ?? set?.workout_id ?? null;
  }
  function lastWarmupCellFor(warmIndex) {
    const w = prevWarmupSets[warmIndex];
    return w ? { text: shortSetText(w), stale: false, set: w, index: warmIndex, warmup: true, sessionKey: sessionKeyOf(w) } : null;
  }
  function shortSetText(set) {
    const reps = set.actualReps ?? set.actual_reps ?? set.reps ?? '';
    // Under scaled text the fact drops its spaces (D220 addendum 34, audit
    // C18): the Last column is a fixed 80 dp and nothing on the row
    // fit-scales, so "137.5×15" at 1.15x fits where "137.5 × 15" would not.
    const dot = t.textScaled ? '·' : ' · ';
    if (setTableKind === 'reps_only') return `${reps}`;
    if (setTableKind === 'duration') return formatSeconds(reps);
    if (setTableKind === 'distance') return `${set.weight ?? 0}${dot}${formatSeconds(reps)}`;
    // The unit is the column heading's (KG); a bodyweight row reads 0 like the well.
    return kgByReps(loadLb ? kgToUnit(set.weight ?? 0, 'lbs') : (set.weight ?? 0), reps, { showUnit: false, compact: t.textScaled, noLoad: '0' });
  }
  function lastCellFor(workingIndex) {
    // No set at this position last time: no cell (the empty indicator), never another set's value.
    const exact = lastWorkingSetAt(prevWorkingSets, workingIndex);
    if (!exact) return null;
    return { text: shortSetText(exact), stale: false, set: exact, index: workingIndex, sessionKey: sessionKeyOf(exact) };
  }
  // The single-cell "Use" and "Use last session" share this: last session's
  // set into the wells, counted as typed (Law A: history, never the target).
  // No weight for reps-only or timed work (audit P8), as History's Use.
  function applyLastSetToEntry(lc) {
    const lastNoWeight = setTableKind === 'reps_only' || setTableKind === 'duration';
    setCurrentSet((cs) => {
      const next = { ...cs, ...lastEntryFor(lc, lastNoWeight, cs.reps) };
      confirmedSuggestionRef.current = { key: confirmationKey(), weight: next.weight, reps: next.reps };
      return next;
    });
    // An open well now holds the applied value: the next key replaces it, as it does when a well opens.
    replaceOnFirstKeyRef.current = true;
  }
  function handleUseLastSession() {
    hapticsVocab.setLogged();
    audit('workout.lastsession.useAll', { exerciseId: exercise?.id, setIndex: workingLogged });
    if (editingSet) { closeEditSet(); setEditField(null); }
    setUseLastRunId(exercise?.id ?? null);
    const lc = lastCellFor(workingLogged);
    if (lc) applyLastSetToEntry(lc);
  }
  // LOC-960 (D11): the reset floor for the focused exercise, read when the
  // exercise changes and each time the logger regains focus (the exercise
  // detail screen is where a reset is made). A failed read keeps the last
  // floor: records are then judged on what was last known, never on nothing.
  useEffect(() => {
    if (!exercise?.id) return undefined;
    recordsFloorRef.current = 0;
    setRecordsFloorMs(0);
    let cancelled = false;
    async function readFloor() {
      try {
        const resets = await getRecordsResets(user?.id);
        if (cancelled) return;
        const floor = recordsFloor(resets, exerciseIdsFor(exercise.id));
        recordsFloorRef.current = floor;
        setRecordsFloorMs(floor);
      } catch (e) {
        logError('ActiveWorkout.readRecordsFloor', e, { exerciseId: exercise?.id });
      }
    }
    readFloor();
    const unsubscribe = navigation?.addListener?.('focus', readFloor);
    return () => { cancelled = true; unsubscribe?.(); };
  }, [exercise?.id, user?.id, navigation]);
  // D229 addendum 11 (founder, 2026-10-16: "I want to be able to record a
  // set not just when it's a PR attempt"): "Film" is a footer action on the
  // exercise card, for every set, beside Add set and Swap (the quiet form);
  // the record row's "This set would be a new PR · Film it" stays the
  // highlighted one. Opens the videos sheet at three, the privacy primer the
  // first time, otherwise the camera. `setNumber` is the set it is recorded
  // for: the exercise's next pending set, the number the Now card shows.
  function handleRecordClip() {
    clipFlow.openRecorder({
      source: 'workout',
      exerciseId: exercise?.id ?? null,
      exerciseName: exercise?.name ?? null,
      setNumber: workingLogged + 1,
      // Addendum 12: the camera's setup line is the exercise's own tip.
      exercisePattern: exercise?.movementPattern ?? exercise?.movement_pattern ?? null,
      exerciseEquipment: exercise?.equipment ?? null,
    });
  }
  function bandFor(index) {
    const p = prescriptions[index];
    if (p?.repsBand) return p.repsBand;
    if (routineExercise?.recommendedRepsMin != null) {
      return { min: routineExercise.recommendedRepsMin, max: routineExercise.recommendedRepsMax };
    }
    return null;
  }
  function rangeText(band) {
    if (!band) return null;
    return formatRange(band.min, band.max);
  }
  // Section 2b: previous sessions for the History segment (today's sets are
  // on the table already) and the records over everything on record for the
  // exercise, today's logged sets included (founder ruling 2026-08-23: the
  // bar moves during the session). Weight and reps exercises only.
  const todayWeight = parseDecimalInput(currentSet.weight);
  // A tick redraws this whole screen, and a tap made meanwhile waits for it. The figures over the table (Best, Today, Last
  // session) read every set ever logged on the lift, so they follow a moment later (useDeferredValue) in a draw of their
  // own; the set rows never wait for them.
  // Both lists move together, so a figure is never made from one lift's past and another's today.
  // Only a tick waits: when the history itself changes (read in, or another lift) the figures change with it.
  const figuresNow = useMemo(() => ({ past: allTimeSets, logged: loggedSets }), [allTimeSets, loggedSets]);
  const figuresLater = useDeferredValue(figuresNow);
  const { past: laterPast, logged: laterLogged } = figuresLater.past === figuresNow.past ? figuresLater : figuresNow;
  const exerciseLoadSemantics = exercise?.loadSemantics ?? exercise?.load_semantics ?? 'total';
  // Every kind has a history and records (D220 addendum 34, audit C16).
  const previousHistory = useMemo(() => (
    buildExerciseHistory({ sets: laterPast, units, kind: setTableKind, loadSemantics: exerciseLoadSemantics })
  ), [setTableKind, laterPast, units, exerciseLoadSemantics]);
  function handleUseHistorySet({ weight, reps }) {
    hapticsVocab.setLogged();
    audit('workout.history.use', { exerciseId: exercise?.id, setIndex: workingLogged });
    if (editingSet) { closeEditSet(); setEditField(null); }
    // Past the target the next row is hidden: using a set arms the extra
    // set so the row appears with it (audit D14), instead of writing into
    // a row nobody can see.
    if (targetComplete && !extraSetArmed) { setExtraSetArmed(true); }
    // A reps-only or timed set has no weight to use (D220 addendum 34).
    const noWeight = setTableKind === 'reps_only' || setTableKind === 'duration';
    setCurrentSet((cs) => {
      const next = { ...cs, weight: noWeight ? '' : String(loadableFor(exercise, weight ?? 0)), reps: reps ?? cs.reps, isGhost: false };
      confirmedSuggestionRef.current = { key: confirmationKey(), weight: next.weight, reps: next.reps };
      return next;
    });
  }

  // Tick-all is offered only for a plain straight entry with sets still to
  // come: never a warm-up, a cluster type, a per-side pair or a cluster in
  // progress, and only when the entry already holds loggable numbers.
  const pendingCount = Math.max(0, targetSets - workingLogged);
  // Past the target the next row is not shown until Add set arms one (or a
  // per-side pair or a cluster is mid-flight on it). Declared here, ABOVE
  // tickAllCount: it was declared below it (2026-10-09 audit C1), the
  // transform turned the const into a var, and tick-all read undefined, so
  // ALL never rendered.
  const nextRowShown = !(targetComplete && !extraSetArmed && !perSide && !cluster && !isWarmupEntry);
  const tickAllCount = (
    nextRowShown && pendingCount > 1
    && (currentSGI == null || !isCircuitGroup)
    && !isWarmupEntry && !cluster && !perSide
    && !isClusterType(currentSet.setType)
    && countProgressSets([{ setType: currentSet.setType }]) > 0
    && (setTableKind !== 'weight_reps' || parseDecimalInput(currentSet.weight) > 0)
    && Number(currentSet.reps) > 0
  ) ? pendingCount : 0;
  // "Use last session" is offered only where a single Last-cell tap is: a
  // plain straight entry with a last session of working sets and a row still
  // to come. Never a warm-up, a cluster type or a superset member.
  const canUseLastSession = prevWorkingSets.length > 0
    && nextRowShown && pendingCount > 0
    && currentSGI == null
    && !isWarmupEntry && !cluster && !perSide
    && !isClusterType(currentSet.setType);
  // Founder decision 2026-10-19 (B8 overturned, option b): "Add warm-up
  // sets" on a compound weighted exercise before anything is logged on it.
  // Never in a superset, a cluster or per-side work (the reasons the old
  // chip was removed), and never once a warm-up is lined up or logged.
  // Shown only while the entry is still a warm-up: a user who flips the
  // marker back to a working set has left the ramp.
  const warmupQueued = !!warmupQueue && warmupQueue.exerciseId === (exercise?.id ?? null) && isWarmupEntry;
  const warmupEntryWeight = parseDecimalInput(currentSet.weight);
  const warmupBarbell = BARBELL_EQUIPMENT.test(exercise?.equipment || '');
  // LOC-1090 (F-173): a read-only line saying how the typed weight loads on the
  // bar. Barbell weight-by-reps work only; a caption, never an editor.
  // In a recovery week the weight it names is never above the one asked for.
  const plateGapOpts = { atMost: !!packetBase?.senior?.isDeload };
  // The figure in the box, so the line and the box say one thing.
  const barLbs = entryUnit === 'lbs';
  const plateLoad = parseDecimalInput(weightWellText(currentSet.weight));
  // A load entered in the other unit (112.5 kg reads 248 lb): that figure is a sum, so the line does not name it.
  // One typed here, in this unit, was asked for: it is named whatever it happens to equal in the other.
  const typedHere = weightTypedRef.current?.key === typedKey && weightTypedRef.current.kg === String(currentSet.weight ?? '');
  if (!typedHere && enteredInOtherUnit(currentSet.weight, entryUnit)) plateGapOpts.converted = true;
  const plateBar = barLbs ? kgToLb(barKgFor(barWeight, 'lbs')) : barKgFor(barWeight, 'kg');
  const platesLine = warmupBarbell && setTableKind === 'weight_reps'
    ? plateCaption(plateLoad, plateBar, entryUnit) ?? plateGap(plateLoad, plateBar, entryUnit, plateGapOpts)
    : null;
  // The weight that line tells them to load, one tap away: it counts as typed, as a weight from the keyboard does.
  const nearest = platesLine == null ? null : nearestLoad(plateLoad, plateBar, entryUnit, plateGapOpts);
  const plateFix = nearest ? {
    testID: 'volyume-plate-use',
    label: `Use ${weightFigure(nearest.load)} ${barLbs ? 'lb' : 'kg'}`,
    onPress: () => {
      hapticsVocab.selection();
      handleCurrentSetChange({ ...currentSet, weight: String(barLbs ? lbToKg(nearest.load) : nearest.load), isGhost: false });
      replaceOnFirstKeyRef.current = true;
    },
  } : null;
  // Slice W (2026-12-18): ONE visible warm-up action above the table on every weight and reps exercise, compound or not,
  // until the last working set is logged (or once Add set has armed another). Not where the queue cannot run: supersets,
  // clusters, or between the two sides of a set. On a per-side exercise a warm-up is one tick for both sides. It reads "Smart warm-up" until warm-ups are lined up, then "Add
  // another warm-up". An entry the lifter set to Warm-up by hand with no ramp behind it is its own warm-up: no action.
  const canAddWarmups = !!exercise?.id
    && (setTableKind === 'weight_reps' || setTableKind === 'reps_only')
    && (!isWarmupEntry || warmupQueued)
    && currentSGI == null && !cluster && !perSide
    && !isClusterType(currentSet.setType)
    && (!targetComplete || extraSetArmed);
  // Smart warm-up (owner, 24 Dec 2026): the steps lib/smartWarmup works out for the first working set, read by the card above
  // the table and lined up by its tap. The weight is the entry, else the coach's suggestion, else last workout's top set.
  const warmupIsAssisted = (exercise?.loadSemantics ?? exercise?.load_semantics) === 'assisted';
  const warmupGoal = setTableKind === 'weight_reps' && !isWarmupEntry
    ? warmupTarget({ entryKg: warmupEntryWeight, suggestedKg: prescriptions[0]?.weight, lastSets: prevWorkingSets.map((s) => ({ ...s, weight: loadableFor(exercise, s.weight) })), assisted: warmupIsAssisted })
    : null;
  const warmupPlan = canAddWarmups && !isWarmupEntry
    ? smartWarmup({
      kind: setTableKind,
      workingKg: warmupGoal?.kg,
      reps: warmupReps(currentSet.reps, bandFor(0)),
      exercise,
      barKg: barKgFor(barWeight, entryUnit),
      unit: entryUnit,
      muscleWarm: muscleAlreadyWorked(workoutExercises, currentExerciseIndex),
    })
    : { rows: [], reason: null };
  // The card stands until a set is logged or warm-ups are lined up (then the More sheet has the row). Not where the muscle is
  // already warm: nothing is worth offering there.
  const showSmartWarmup = canAddWarmups && !isWarmupEntry && loggedSets.length === 0 && (warmupPlan.rows.length > 0 || !warmupPlan.reason);
  const smartWarmupDetail = (() => {
    if (warmupPlan.rows.length > 0) {
      const steps = warmupStepsText(warmupPlan.rows.map((r) => r.weight), loadUnit);
      if (!warmupGoal) return `One easy set of ${warmupPlan.rows[0].reps}`;
      return warmupIsAssisted ? `More help first: ${steps}` : `${steps}, then ${showLoad(warmupGoal.kg, loadUnit)}`;
    }
    return warmupGoal ? `Light enough to start at ${showLoad(warmupGoal.kg, loadUnit)}` : 'Add your working weight to see the steps';
  })();
  // The working entry to hand back once the last warm-up is logged: the one
  // the ramp was started from, kept through a restart of the ramp. An entry
  // that is already a warm-up with no queue has none (the logger's own switch
  // to the first working set applies).
  function warmupResumeEntry() {
    if (currentSet.setType === 'warmup') {
      return warmupQueue && warmupQueue.exerciseId === (exercise?.id ?? null) ? warmupQueue.resume : null;
    }
    return rampResume(currentSet, setTableKind === 'weight_reps' ? prescriptions[0] : null);
  }
  // One loader for the card's "Smart warm-up" and a row picked in the
  // overflow sheet (LOC-860): the picked row is the entry, every later row is
  // queued, so logging one warm-up never drops the rest.
  function loadWarmupRows(rows, index = 0) {
    const loaded = loadWarmupRamp({ exerciseId: exercise?.id ?? null, rows, index, resume: warmupResumeEntry() });
    if (!loaded) return;
    setGhostSet(null);
    setWarmupQueue(loaded.queue);
    setCurrentSet((cs) => ({ ...cs, weight: loaded.entry.weight, reps: loaded.entry.reps, setType: 'warmup', isGhost: false }));
    seededEntryRef.current = { weight: loaded.entry.weight, reps: loaded.entry.reps };
  }
  // The one warm-up action (slice W). One tap, no sheet:
  //  - warm-ups already lined up: one more EMPTY warm-up after the last lined-up one ("Add another warm-up");
  //  - otherwise the ramp for the working weight is lined up when there is one (before the first working set, a weight
  //    above the bar or zero);
  //  - with no ramp to suggest, ONE empty warm-up is lined up and a line says why, so the tap is never a dead end.
  function handleAddWarmups() {
    if (!canAddWarmups) return;
    // The box just typed in gives way to the first warm-up row, so its keyboard goes with it.
    if (inputOpen) handleInputOk();
    hapticsVocab.selection();
    if (warmupQueued) {
      bumpSessionCount('warmups_added', activeWorkout?.id, 1);
      setWarmupQueue((q) => (q ? { ...q, rows: [...q.rows, { weight: '', reps: '' }] } : q));
      try { AccessibilityInfo.announceForAccessibility('Another warm-up added'); } catch (_) { /* best-effort */ }
      return;
    }
    const rows = loggedSets.length === 0 ? warmupPlan.rows : [];
    if (rows.length > 0) {
      bumpSessionCount('warmups_added', activeWorkout?.id, rows.length);
      rampAnchorRef.current = warmupGoal?.kg ?? null;
      loadWarmupRows(rows, 0);
      const { reason } = warmupPlan;
      const fromLast = warmupGoal?.source === 'last';
      setWarmupQueue((q) => (q ? { ...q, reason, fromLast } : q));
      try { AccessibilityInfo.announceForAccessibility(rows.length === 1 ? 'One warm-up set added' : `${rows.length} warm-up sets added`); } catch (_) { /* best-effort */ }
      return;
    }
    const why = loggedSets.length > 0
      ? 'A ramp is only suggested before your first working set.'
      : warmupPlan.reason
        || (warmupGoal
          ? `This is light enough to start at ${showLoad(warmupGoal.kg, loadUnit)}, so no ramp is suggested.`
          : setTableKind === 'reps_only'
            ? 'There are too few reps here to build up to.'
            : 'No working weight yet, so there is no ramp to suggest.');
    if (!canAddManualWarmup) return;
    handleAddManualWarmup();
    toast.show(`${why} One empty warm-up is lined up for you to fill in.`, { variant: 'info' });
  }
  // Slice W: a lined-up warm-up (a row still to come) goes, with Undo. The ramp is a list, so this is one row out of it.
  function removeQueuedWarmup(index) {
    if (!warmupQueued || index < 0 || index >= warmupQueue.rows.length) return;
    const removed = warmupQueue.rows[index];
    const id = exercise?.id ?? null;
    hapticsVocab.selection();
    setWarmupQueue((q) => (q ? { ...q, rows: q.rows.filter((_, j) => j !== index) } : q));
    try { AccessibilityInfo.announceForAccessibility('Warm-up removed'); } catch (_) { /* best-effort */ }
    toast.show('Warm-up removed', {
      key: `warmup-remove-${id}`,
      variant: 'undo',
      action: {
        label: 'Undo',
        onPress: () => setWarmupQueue((q) => {
          if (!q || q.exerciseId !== id) return q;
          const rows = q.rows.slice();
          rows.splice(Math.min(index, rows.length), 0, removed);
          return { ...q, rows };
        }),
      },
    });
  }
  // Slice W: the warm-up the lifter is on (the next row) goes without being logged. The next lined-up one loads in its
  // place; with none left the working entry comes back, as when the last warm-up is logged or skipped. Undo puts the
  // whole queue and the typed entry back.
  function dropCurrentWarmup() {
    if (!warmupQueued) return;
    const before = { queue: warmupQueue, entry: { ...currentSet }, seeded: seededEntryRef.current };
    const advanced = advanceWarmupQueue(warmupQueue, exercise?.id ?? null);
    hapticsVocab.selection();
    if (advanced.handled && advanced.next) {
      setWarmupQueue(advanced.queue);
      setCurrentSet((cs) => ({ ...cs, weight: advanced.next.weight, reps: advanced.next.reps, setType: 'warmup', isGhost: false }));
      seededEntryRef.current = { weight: advanced.next.weight, reps: advanced.next.reps };
    } else {
      handleSkipWarmups();
    }
    try { AccessibilityInfo.announceForAccessibility('Warm-up removed'); } catch (_) { /* best-effort */ }
    toast.show('Warm-up removed', {
      key: `warmup-remove-${exercise?.id ?? ''}`,
      variant: 'undo',
      action: {
        label: 'Undo',
        onPress: () => {
          setWarmupQueue(before.queue);
          setCurrentSet((cs) => ({ ...cs, ...before.entry }));
          seededEntryRef.current = before.seeded;
        },
      },
    });
  }
  // Brief section 5: one individual warm-up set, empty, chosen by the lifter
  // from the exercise menu. Nothing is suggested and the working entry is
  // handed back after it is logged or skipped, as with the ramp above.
  const canAddManualWarmup = !!exercise?.id
    && (setTableKind === 'weight_reps' || setTableKind === 'reps_only')
    && !isWarmupEntry
    && currentSGI == null && !cluster && !perSide
    && !isClusterType(currentSet.setType);
  function handleAddManualWarmup() {
    if (!canAddManualWarmup) return;
    const started = startManualWarmup(currentSet, exercise.id);
    if (!started) return;
    hapticsVocab.selection();
    bumpSessionCount('warmups_added', activeWorkout?.id, 1);
    setGhostSet(null);
    setWarmupQueue(started.queue);
    setCurrentSet((cs) => ({ ...cs, weight: started.entry.weight, reps: started.entry.reps, setType: 'warmup', isGhost: false }));
    seededEntryRef.current = { weight: started.entry.weight, reps: started.entry.reps };
  }
  // R116 (LOC-1120 D3): the lined-up warm-ups stay until each is logged or the
  // person skips them. Skip drops the whole ramp, this entry included, and puts
  // the working entry back exactly as it was before the ramp was lined up.
  function handleSkipWarmups() {
    if (!warmupQueued) return;
    const resume = warmupQueue.resume;
    hapticsVocab.selection();
    setWarmupQueue(null);
    if (resume) {
      setCurrentSet((cs) => ({ ...cs, weight: resume.weight, reps: resume.reps, setType: resume.setType || 'straight', isGhost: !!resume.isGhost }));
      // Same seed choice as the advance hand-back: Use last session numbers
      // stay "chosen", not "untouched".
      seededEntryRef.current = resume.seed
        ? { weight: resume.seed.weight, reps: resume.seed.reps }
        : { weight: resume.weight, reps: resume.reps };
    } else {
      setCurrentSet((cs) => ({ ...cs, setType: 'straight', isGhost: false }));
    }
    try { AccessibilityInfo.announceForAccessibility('Warm-ups skipped'); } catch (_) { /* best-effort */ }
  }
  // The bar's last action on the next row names what it does (audit C11).
  const barLogLabel = cluster ? 'Finish'
    : perSide ? 'Other side'
      : (isClusterType(currentSet.setType) && !(exercise && unilateralExercises.has(exercise.id))) ? 'Start'
        : 'Log set';
  const nextCheckLabel = cluster ? 'Finish cluster'
    : perSide ? 'Log other side'
      : isWarmupEntry ? 'Log warm-up'
        : (isClusterType(currentSet.setType) && !(exercise && unilateralExercises.has(exercise.id))) ? 'Start cluster'
          : undefined;
  // Slice 2 (2026-12-18): every set row can be swiped left for Add and Delete, and every row's set number (or a hold on the
  // row) opens the row sheet with the same actions, so no action is gesture-only. A row still to come is a count: Delete
  // lowers the target (removePendingRow); the keypad being open, or a cluster or per-side pair mid-flight on the next row,
  // turns the swipe off for that row.
  const armedExtraRow = targetComplete && extraSetArmed;
  const removeState = armedExtraRow ? { enabled: true, reason: null } : removeSetState(targetSets, workingLogged);
  const swipeFor = (onDelete, deleteLabel = 'Delete set', { pending = false, onAdd = armExtraSet } = {}) => ({
    enabled: !inputOpen && !(pending && (cluster || perSide)),
    onAdd,
    onDelete,
    deleteLabel,
  });
  const actionsFor = (onDelete, deleteLabel = 'Delete set') => ({ onAdd: armExtraSet, onDelete, deleteLabel });
  const openNextRowSheet = () => { Keyboard.dismiss(); setRowSheet({ kind: 'next', title: 'Next set' }); };
  const weightWord = warmupIsAssisted ? 'assistance' : undefined;
  const setTableRows = [];
  // Marked on the box as it is typed (unlikelyEntry): judged against this lift's own past sets and today's.
  const usualBests = useMemo(() => entryBests([...allTimeSets, ...loggedSets]), [allTimeSets, loggedSets]);
  const entryUnlikely = unlikelyEntry({ weight: currentSet.weight, reps: currentSet.reps, exercise, best: usualBests, assisted: warmupIsAssisted });
  // The notification's "Log set" has no way to ask, so it only opens the app on such a number.
  if (entryUnlikely.weight || entryUnlikely.reps) currentSetGhostRef.current = true;
  loggedSets.forEach((s, i) => {
    const warm = !isWorkingSetRow(s);
    const progressNum = countProgressSets(loggedSets.slice(0, i + 1));
    const warmNum = loggedSets.slice(0, i + 1).filter((x) => !isWorkingSetRow(x)).length;
    const editingThis = editingSet != null && editingSet.id === s.id;
    const rowRecord = detectedPRs.find((pr) => pr.setId === s.id && pr.type !== 'first_lift') ?? null;
    const openLoggedRowSheet = () => { Keyboard.dismiss(); setRowSheet({ kind: 'logged', set: s, title: `${rowSheetTitleFor(s, warm, progressNum)} · ${shortSetText(s)}` }); };
    const values = editingThis && editValue ? editValue : { weight: s.weight, reps: s.actualReps ?? s.reps };
    const editUnlikely = editingThis && editValue
      ? unlikelyEntry({ weight: editValue.weight, reps: editValue.reps, exercise, history: [...allTimeSets, ...loggedSets].filter((x) => x.id !== s.id), assisted: warmupIsAssisted })
      : null;
    const lc = warm ? lastWarmupCellFor(warmNum - 1) : lastCellFor(progressNum - 1);
    setTableRows.push({
      weightWord,
      id: s.id ?? `logged-${i}`,
      marker: markerForSet(s.setType ?? s.set_type, progressNum, isToFailure(s)),
      last: lc ? { text: lc.text, stale: lc.stale } : null,
      wells: {
        weight: weightWellText(values.weight),
        reps: values.reps,
        state: editingThis ? 'editing' : 'logged',
        editingField: editingThis ? editField : null,
        unlikelyWeight: !!editUnlikely?.weight,
        unlikelyReps: !!editUnlikely?.reps,
      },
      check: 'logged',
      record: detectedPRs.some((pr) => pr.setId === s.id),
      onPressRecord: rowRecord ? () => openRecordRow(rowRecord) : undefined,
      recordBeats: rowRecord ? recordBeatsText({ ...rowRecord, displayUnits: loadLb ? 'lbs' : null }) : null,
      recordAt: rowRecord?.earnedAt ?? null,
      inputField: editingThis ? activeInputField : null,
      onPressLast: lc ? () => openLast(lc) : undefined,
      onPressWell: (field) => openWell(field, s),
      // The tick is the button for the set's sheet (its note, Edit set and
      // Delete set): it opens on a deliberate press only, never from the row
      // (founder, 2026-10-11: "It's really annoying notes popping up the
      // whole time"). Opening it is the person staying on this exercise: it
      // cancels a pending auto-advance (audit D4). The title names a typed
      // set by its type (audit P7: a drop set after set 2 was titled "Set 2").
      onCheck: openLoggedRowSheet,
      checkLabel: `${rowSheetTitleFor(s, warm, progressNum)} options`,
      // F-181: the set number is a visible button for the same sheet (note,
      // edit, delete with its Undo), so deleting or correcting a set is never
      // only a hold. The hold on the row stays as a second route.
      onPressMarker: openLoggedRowSheet,
      markerLabel: `${rowSheetTitleFor(s, warm, progressNum)} options`,
      onLongPressRow: openLoggedRowSheet,
      holdOff: inputOpen,
      swipe: swipeFor(() => handleDeleteSetWithUndo(s)),
      rowActions: actionsFor(() => handleDeleteSetWithUndo(s)),
      testIDs: { row: `volyume-set-row-${i}`, weight: `volyume-well-weight-${i}`, reps: `volyume-well-reps-${i}`, check: `volyume-set-check-${i}` },
    });
  });
  const nextLast = isWarmupEntry
    ? lastWarmupCellFor(loggedSets.filter((x) => !isWorkingSetRow(x)).length)
    : lastCellFor(workingLogged);
  // The "Use" action: last session's set into the wells, counted as typed (Law A: history, never the
  // target). The Last cell and the key bar's "Same as last" key (LOC-863) both run it.
  function applyLastSetForNext() {
    if (!nextLast) return;
    hapticsVocab.setLogged();
    audit('workout.beatline.apply', { exerciseId: exercise?.id, setIndex: workingLogged });
    applyLastSetToEntry(nextLast);
  }
  // "50% of 60 kg" beside each lined-up warm-up, where last time's figure would be.
  function warmupShare(weightKg) {
    const text = setTableKind === 'weight_reps' ? warmupShareText({
      weightKg, targetKg: warmupQueue?.resume?.weight, unit: loadUnit, assisted: warmupIsAssisted,
    }) : null;
    return text ? { text, note: true } : null;
  }
  nextRowOpenRef.current = nextRowShown;
  if (!platesLine) captionBoxRef.current = null;
  if (!showSmartWarmup) warmupBoxRef.current = null;
  if (nextRowShown) setTableRows.push({
    weightWord,
    id: 'next',
    marker: markerForSet(currentSet.setType, workingLogged + 1, isToFailure(currentSet)),
    // Between the two sides the row itself says what its check is waiting for.
    last: perSide ? { text: 'Other side', note: true } : warmupQueued ? warmupShare(currentSet.weight) : nextLast ? { text: nextLast.text, stale: nextLast.stale } : null,
    wells: {
      weight: weightWellText(currentSet.weight),
      reps: currentSet.reps,
      state: entryField && !editingSet ? 'editing' : 'next',
      editingField: !editingSet ? entryField : null,
      ghost: !!currentSet.isGhost,
      unlikelyWeight: entryUnlikely.weight,
      unlikelyReps: entryUnlikely.reps,
    },
    // The tick will log this row as it stands and stay on this exercise, so the table may answer before the save ends.
    tickAhead: !cluster && currentSGI == null && !isClusterType(currentSet.setType)
      && (!!perSide || isWarmupEntry || !(exercise && unilateralExercises.has(exercise.id))) && !entryUnlikely.weight && !entryUnlikely.reps
      && validateSetEntryValue({ value: currentSet, exercise, units }).ok,
    check: 'next',
    checkLabel: nextCheckLabel,
    busy: saving,
    inputField: !editingSet ? activeInputField : null,
    // The set number is the row's options (set type, add, remove), as on every other row.
    onPressMarker: openNextRowSheet,
    markerLabel: isWarmupEntry ? 'Warm-up options' : `Set ${workingLogged + 1}${isToFailure(currentSet) ? ' to failure' : ''} options`,
    onLongPressRow: openNextRowSheet,
    holdOff: inputOpen,
    // A warm-up entry is not a working set: Add adds another warm-up and Delete drops this one (slice W); a warm-up the
    // lifter set by hand with no ramp behind it has neither.
    swipe: isWarmupEntry
      ? (warmupQueued ? swipeFor(dropCurrentWarmup, 'Remove warm-up', { pending: true, onAdd: handleAddWarmups }) : undefined)
      : swipeFor(removePendingRow, 'Remove set', { pending: true }),
    rowActions: isWarmupEntry
      ? (warmupQueued ? { onAdd: handleAddWarmups, onDelete: dropCurrentWarmup, deleteLabel: 'Remove warm-up' } : undefined)
      : actionsFor(removePendingRow, 'Remove set'),
    // Owner's list, 24 Dec 2026 (row 9): on the set being entered, "Last" fills both boxes in one tap. The other rows still
    // open that workout, and History is one tap away above.
    onPressLast: nextLast && !perSide ? applyLastSetForNext : undefined,
    lastFills: !!nextLast,
    onPressWell: (field) => openWell(field),
    onCheck: cluster ? finishCluster : handleCompleteSetPress,
    testIDs: { row: 'volyume-next-set-row', marker: 'volyume-set-type-btn', last: 'volyume-last-cell', weight: 'volyume-well-weight', reps: 'volyume-well-reps' },
  });
  // The lined-up warm-ups still to come, ahead of the working rows.
  if (warmupQueued) {
    warmupQueue.rows.forEach((row, i) => {
      setTableRows.push({
        weightWord,
        id: `pending-warmup-${i}`,
        marker: markerForSet('warmup', i + 1),
        last: warmupShare(row.weight),
        wells: { weight: row.weight === '' ? '' : weightWellText(row.weight), reps: String(row.reps), state: 'pending' },
        check: 'pending',
        onPressMarker: () => { Keyboard.dismiss(); setRowSheet({ kind: 'pending-warmup', title: `Warm-up ${i + 1}`, index: i }); },
        markerLabel: `Warm-up ${i + 1} options`,
        onLongPressRow: () => { Keyboard.dismiss(); setRowSheet({ kind: 'pending-warmup', title: `Warm-up ${i + 1}`, index: i }); },
        holdOff: inputOpen,
        swipe: swipeFor(() => removeQueuedWarmup(i), 'Remove warm-up', { onAdd: handleAddWarmups }),
        rowActions: { onAdd: handleAddWarmups, onDelete: () => removeQueuedWarmup(i), deleteLabel: 'Remove warm-up' },
        testIDs: { row: `volyume-pending-warmup-row-${i}` },
      });
    });
  }
  for (let n = (isWarmupEntry ? workingLogged + 1 : workingLogged + 2); n <= targetSets; n += 1) {
    const p = prescriptions[n - 1] ?? null;
    // An added exercise with a set past last workout's: the engine has nothing at that place, so it repeats the set before.
    const pWeight = p?.weight ?? (addedSetCount(currentEntry) != null ? [...prescriptions.slice(0, n - 1)].reverse().find((x) => x?.weight != null)?.weight : null) ?? '';
    const lc = lastCellFor(n - 1);
    // A pending row's wells are the coach's numbers as placeholders: the
    // weight, and the rep range ("6-10") rather than one rep count, so the
    // target reads in the row with no column of its own (D220 addendum 8).
    const range = rangeText(bandFor(n - 1));
    const followLast = useLastRunId != null && useLastRunId === (exercise?.id ?? null) && lc;
    const followNoWeight = setTableKind === 'reps_only' || setTableKind === 'duration';
    // While warm-ups are lined up, the set they lead to keeps the numbers it comes back with.
    const waiting = warmupQueued && n === workingLogged + 1 ? warmupQueue.resume : null;
    setTableRows.push({
      weightWord,
      id: `pending-${n}`,
      marker: n,
      last: lc ? { text: lc.text, stale: lc.stale } : null,
      wells: {
        weight: waiting && !followNoWeight ? weightWellText(waiting.weight) : followLast
          ? (followNoWeight ? '' : weightWellText(loadableFor(exercise, lc.set.weight ?? 0)))
          : ((setTableKind === 'weight_reps') ? weightWellText(pWeight) : ''),
        reps: followLast
          ? String(lc.set.actualReps ?? lc.set.reps ?? '')
          : ((setTableKind === 'weight_reps' || setTableKind === 'reps_only') ? (range ?? p?.repsTarget ?? '') : ''),
        state: 'pending',
      },
      check: 'pending',
      onPressLast: lc ? () => openLast(lc) : undefined,
      onPressMarker: () => { Keyboard.dismiss(); setRowSheet({ kind: 'pending', title: `Set ${n}` }); },
      markerLabel: `Set ${n} options`,
      onLongPressRow: () => { Keyboard.dismiss(); setRowSheet({ kind: 'pending', title: `Set ${n}` }); },
      holdOff: inputOpen,
      swipe: swipeFor(removePendingRow, 'Remove set', { pending: true }),
      rowActions: actionsFor(removePendingRow, 'Remove set'),
      testIDs: { row: `volyume-pending-row-${n}` },
    });
  }
  function rowSheetTitleFor(set, warm, progressNum) {
    if (warm) return 'Warm-up';
    const type = set.setType ?? set.set_type ?? 'straight';
    if (type === 'straight') return `Set ${progressNum}${isToFailure(set) ? ' to failure' : ''}`;
    const label = SET_TYPE_OPTIONS.find((o) => o.value === type)?.label;
    return label ? `${label} · Set ${progressNum}` : `Set ${progressNum}`;
  }
  // The quiet lines above the table: the group-focus cue (D44) names the
  // destination for a sighted user; the warm-up line explains the W row once;
  // the first-time line says how to choose a first load when there is no
  // history at all (never restating the range the Target cell carries).
  // Smart warm-up: what the lined-up steps lead up to, following any edit; the reason when the ramp is a short one.
  // It stays until the first working set is logged, so ticking the last warm-up does not move the rows.
  const warmupsLogged = loggedSets.filter((x) => !isWorkingSetRow(x));
  const rampFinished = !warmupQueued && !isWarmupEntry && workingLogged === 0 && warmupsLogged.length > 0
    && rampAnchorRef.current > 0;
  const rampLine = warmupQueued || rampFinished
    ? describeSmartWarmup({
      weights: [...warmupsLogged, ...(warmupQueued ? [currentSet, ...warmupQueue.rows] : [])].map((x) => x.weight),
      targetKg: parseDecimalInput(warmupQueue?.resume?.weight) || rampAnchorRef.current,
      unit: loadUnit,
      assisted: warmupIsAssisted,
      repsOnly: setTableKind === 'reps_only',
      fromLast: !!warmupQueue?.fromLast,
    })
    : null;
  const entryContextLine = groupFocusMessage
    ? groupFocusMessage
    : rampLine
      ? [rampLine, warmupQueue?.reason, 'Not counted in your totals.'].filter(Boolean).join(' ')
    : isWarmupEntry
      ? (warmupHintSeenRef.current
        ? 'Warm-up. Not counted in your totals.'
        : 'Warm-up. Not counted in your totals. Use light weight and easy reps, then tap the check when you are ready to work.')
      : null;
  // LOC-860 (F-179): what was logged before this slot's exercise was swapped,
  // kept with its weights as a read-only line (the sets stay stored and
  // counted; they are not editable here).
  const swappedOutLine = (() => {
    const groups = workoutExercises[currentExerciseIndex]?.swappedOutSets;
    if (!Array.isArray(groups) || groups.length === 0) return null;
    const parts = groups
      .filter((g) => Array.isArray(g?.sets) && g.sets.length > 0)
      .map((g) => `${g.exercise?.name ?? 'Earlier exercise'}: ${g.sets.map((x) => formatLoggedSet(x, entryUnit, g.exercise?.exerciseType).text).join(', ')}`);
    return parts.length ? `Logged before the swap. ${parts.join('. ')}` : null;
  })();
  // On an assisted machine the figure is the help, so more of it is easier: the line and the labels say so.
  // Only once the history has been read: until then "First time on this lift" was shown for a lift done many times.
  const historyRead = historyLoadedRef.current && historyExerciseRef.current === exercise?.id;
  const firstTimeLine = rampFinished || !historyRead ? null : (!isWarmupEntry && workingLogged === 0 && prevWorkingSets.length === 0 && setTableKind === 'weight_reps')
    ? (() => {
      const band = bandFor(0);
      if (warmupIsAssisted) {
        return `First time on this lift. Choose an assistance weight that lets you do ${band?.max != null ? `about ${band.max} reps` : 'the full rep range'}. It is saved for next time.`;
      }
      return band?.max != null
        ? `First time on this lift. Choose a weight you could lift about ${band.max} times, with a couple of reps left in the tank. It is saved for next time.`
        : 'First time on this lift. Choose a weight you could lift for the full rep range, with a couple of reps left in the tank. It is saved for next time.';
    })()
    : null;

  // Logger phase 2B: the outline navigator's rows - the same done/total/
  // skipped derivation the phase-2 list (and ExerciseNav before it) used;
  // the current exercise's total honours any session adjustment. Tap = jump
  // only (handleJumpToExercise); long-press = the ONE reorder path, the
  // existing block-aware reorder sheet.
  const outlineItems = workoutExercises.map((entry, i) => {
    const gid = entry.supersetGroupId ?? null;
    const groupSize = gid != null
      ? workoutExercises.filter((e) => (e.supersetGroupId ?? null) === gid).length
      : 0;
    return {
      key: keyForWorkoutExercise(entry),
      name: entry.exercise?.name ?? '',
      done: countProgressSets(entry.sets ?? []),
      total: (i === currentExerciseIndex
        ? adjustedSetCount
        : entry.routineExercise?.recommendedSets) || DEFAULT_FREEFORM_TARGET_SETS,
      skipped: !!entry._timeCrunchSkipped,
      // F-13 (evidence A5): a circuit station is named by its own group
      // kind, never by the 2-vs-3+ superset/giant-set split.
      groupLabel: gid != null
        ? (entry.routineExercise?.groupKind === 'circuit'
          ? 'Circuit'
          : (groupSize > 2 ? 'Giant set' : 'Superset'))
        : null,
    };
  });
  // An exercise the person added counts the sets it took from last workout, open or not.
  outlineItems.forEach((item, i) => { if (i !== currentExerciseIndex) item.total = addedSetCount(workoutExercises[i]) ?? item.total; });
  // D219 (design 4.9): for a plan the new planner built, every row's total is
  // the week's served count (the same resolver the current exercise reads
  // above), so the outline never shows the stored week-1 number beside the
  // logger's. Any other plan keeps the rows exactly as derived above.
  const outlineItemsShown = planServedV2
    ? outlineItems.map((item, i) => (i === currentExerciseIndex
      ? item
      : { ...item, total: shortCap((workoutExercises[i]?._ownSets ? null : weeklyAllocation?.[workoutExercises[i]?.exercise?.id]) || item.total, workoutExercises[i]) }))
    : outlineItems.map((item, i) => (i === currentExerciseIndex ? item : { ...item, total: shortCap(item.total, workoutExercises[i]) }));

  // LOC-863 (piece 6 of LOC-855): the facts the approved header and its sheets
  // read, all from state the screen already holds.
  // The subtitle under the name (LOC-960 page 2, LOC-1083 X1): "Back · Barbell · 3 × 6–10 reps", the muscle and
  // equipment from the producer the exercise detail's header uses, then the sets served today and the rep range the
  // coach prescribes, for the kinds that count reps (sets alone for the rest).
  const prescribedBand = bandFor(0);
  const repsPrescribed = (setTableKind === 'weight_reps' || setTableKind === 'reps_only') && prescribedBand;
  const prescribedReps = repsPrescribed
    ? (prescribedBand.min === prescribedBand.max ? `${prescribedBand.min}` : formatRange(prescribedBand.min, prescribedBand.max))
    : null;
  // Said where the reps are, so it is plain before the first tick that they are for each side.
  const eachSide = unilateralExercises.has(exercise?.id) ? ' per side' : '';
  // As many sets as the table has rows for them: one added past the target counts from the moment its row is there.
  const setsShown = targetSets && Math.max(targetSets, workingLogged + (armedExtraRow ? 1 : 0));
  const prescriptionText = joinSep(
    exerciseMetaLine(exercise),
    keepRangeTogether(setsShown && repsPrescribed ? `${formatSetsByReps(setsShown, prescribedReps)} reps` + eachSide : null),
    setsShown && !repsPrescribed ? `${setsShown} ${plural(setsShown, 'set')}${eachSide}` : null,
    keepRangeTogether(!setsShown && repsPrescribed ? `${prescribedReps} reps${eachSide}` : null),
  ) || null;
  // PDF p02 (LOC-1100, R68): the sets and the rep range read as one unbreakable "3 × 6–10 reps" (keepRangeTogether), so
  // the prescription wraps whole or not at all at large text.
  // LOC-960 (D4): the two figures under the card's three buttons. "Estimated 1RM" (the best estimate Records shows;
  // opens Records) and "Last session" (opens that session in History with the set
  // captioned). Each is left out when there is nothing true to show: a first-time exercise has neither, an assistance
  // machine has no estimated max, a distance exercise no best-set line.
  // LOC-1100 (R76, PDF p02): the label is "Estimated 1RM" and the figure is the SAME best Records shows: the same
  // sets (every earlier set plus today's), the same reset floor, the same builder. So the card and Records cannot
  // disagree (defect 13).
  // Owner review on the phone, 19 Dec 2026 ("What's the value of the estimated 1RM when you can't see what your target
  // 1RM on the active session or logged 1RM is?"): the estimate alone had no reference, and Hevy and MacroFactor show
  // none on the live screen. So the left cell is "Best", the all-time best set by estimated max (recordsBest above, the
  // SAME figure Records shows, today's sets included, so the two cannot disagree), with the estimate as a quiet second
  // line. The right cell stays "Last session" (that session's best set) until a working set is logged here today; then it is "Today",
  // the best working set so far this session (by estimated max, the same builder over this session's sets alone; warm-ups
  // never count, the builder drops them), with its estimate against the best BEFORE today in words, so a set that beats
  // it reads "new best" (and is then the Best cell's figure too). Display only: PR detection is untouched.
  const priorBest = useMemo(() => buildExerciseHistory({
    sets: laterPast,
    units,
    kind: setTableKind,
    loadSemantics: exerciseLoadSemantics,
    floorMs: recordsFloorMs,
  }).records.lifetime.bestEstimatedMax, [laterPast, units, setTableKind, exerciseLoadSemantics, recordsFloorMs]);
  const todayHistory = useMemo(() => buildExerciseHistory({
    sets: laterLogged,
    units,
    kind: setTableKind,
    loadSemantics: exerciseLoadSemantics,
    floorMs: recordsFloorMs,
  }), [laterLogged, units, setTableKind, exerciseLoadSemantics, recordsFloorMs]);
  // "Last session" is one session's sets, which only change when the history is read: not worked out again on every draw.
  const lastSessionKey = previousHistory?.history?.[0]?.sessionKey ?? null;
  const lastSessionBest = useMemo(() => (lastSessionKey == null || setTableKind !== 'weight_reps' ? null : buildExerciseHistory({
    sets: laterPast.filter((x) => String(x?.workoutId ?? x?.workout_id ?? '__none__') === lastSessionKey),
    units,
    kind: setTableKind,
    loadSemantics: exerciseLoadSemantics,
  }).records.lifetime.bestEstimatedMax), [lastSessionKey, laterPast, units, setTableKind, exerciseLoadSemantics]);
  // Best is the better of the two bests above (the later set on a tie, as the builder ranks them), so a tick reads today's
  // few sets and never the whole history again.
  const todayBest = todayHistory.records.lifetime.bestEstimatedMax;
  const recordsBest = todayBest && (!priorBest || calculate1RM(todayBest.weight, todayBest.reps) >= calculate1RM(priorBest.weight, priorBest.reps))
    ? todayBest : priorBest;
  const headerStrip = (() => {
    const setText = (set) => {
      if (!set) return null;
      if (setTableKind === 'reps_only') return `${set.reps} ${set.reps === 1 ? 'rep' : 'reps'}`;
      if (setTableKind === 'duration') return formatSeconds(set.reps);
      if (setTableKind === 'weight_reps') return showSet(set.weight, set.reps, loadUnit, { noLoad: null }) || null;
      return null;
    };
    const estimate = (value) => (value != null ? `Est. max ${showLoad(value, loadUnit, { maxDp: 1 })}` : null);
    const weightBest = setTableKind === 'weight_reps' && recordsBest?.value != null ? recordsBest : null;
    const best = weightBest ? {
      value: setText(weightBest),
      detail: estimate(weightBest.value),
    } : null;
    let recent = null;
    if (workingLogged > 0) {
      const todayE1rm = setTableKind === 'weight_reps' ? todayHistory.records.lifetime.bestEstimatedMax : null;
      const todaySet = todayE1rm ?? todayHistory.history[0]?.sets.find((x) => x.isBest) ?? null;
      const value = setText(todaySet);
      if (value) {
        let detail = null;
        let newBest = false;
        if (todayE1rm?.value != null) {
          // No earlier best (a first session on the lift) means no comparison: a first lift is not a record.
          const ref = priorBest?.value;
          // Only a beaten best is called out. A set can be a record on another measure (most reps at a load)
          // while its estimate sits under the best, so "below best" beside a "Personal best" row read as a clash.
          const word = ref != null && todayE1rm.value > ref ? 'new best' : null;
          // The word sits on the label line ("Today · new best"), so the estimate line stays one line like Best's.
          detail = estimate(todayE1rm.value);
          newBest = !!word;
        }
        recent = { kind: 'today', value, detail, newBest };
      }
    }
    if (!recent) {
      // "Last session": that session's best set by estimated max with its estimate, the same builder and the same
      // reading as the Best and Today cells (one session's sets, no reset floor: the log is never floored). A kind or
      // session with no estimate (reps only, timed, assisted, every set past the estimate's rep range) shows its best
      // set as History marks it, with no estimate line.
      const last = previousHistory?.history?.[0];
      const lastE1rm = last ? lastSessionBest : null;
      const value = setText(lastE1rm?.value != null ? lastE1rm : last?.sets.find((x) => x.isBest));
      if (value) recent = { kind: 'last', value, detail: lastE1rm?.value != null ? estimate(lastE1rm.value) : null };
    }
    if (!best && !recent) return null;
    return { best, recent };
  })();
  // The Exercises sheet: every exercise with its state; the next one that is
  // not left out names the Skip row and the Next exercise button.
  // Each exercise's target as the lifter has shaped it (Add set and Remove set per exercise), so the list, the
  // segment bar and the finish prompt all read the same count; the current one is the live targetSets.
  const exerciseSheetItems = outlineItemsShown.map((item, i) => ({
    key: item.key,
    index: i,
    name: item.name,
    done: item.done,
    total: i === currentExerciseIndex
      ? (targetSets || item.total)
      : effectiveTargetSets(item.total, targetAdjustments[workoutExercises[i]?.exercise?.id]),
    skipped: item.skipped,
    groupLabel: item.groupLabel,
    current: i === currentExerciseIndex,
    complete: !item.skipped && item.total > 0 && item.done >= item.total,
  }));
  // The segment bar counts the lifts still in the workout: one left out is no segment (it is one again after "Full
  // workout"), except while it is the one open.
  const barItems = exerciseSheetItems.filter((it) => !it.skipped || it.current);
  let nextExerciseIndex = currentExerciseIndex + 1;
  while (nextExerciseIndex < workoutExercises.length && workoutExercises[nextExerciseIndex]?._timeCrunchSkipped) nextExerciseIndex += 1;
  const previousExerciseName = currentExerciseIndex > 0 ? (workoutExercises[currentExerciseIndex - 1]?.exercise?.name ?? 'the previous exercise') : null;
  const stackAdvance = useStackAtLargeText();
  // Equal halves where the label "Previous exercise" holds one line in half the row (400 dp and up, the 412 class).
  const equalAdvance = useWindowDimensions().width >= 400;
  // Swipe left / right on the exercise page = Next / Previous exercise. The SAME handlers the two buttons call
  // (handleNextExercise, handleJumpToExercise(index - 1)); nothing is blocked here that the buttons allow, except that
  // the swipe sleeps while a field, sheet, prompt or the rest view is open. On the last exercise there is no Next
  // exercise, so a left swipe does nothing there (exerciseSwipeTarget, isLast).
  const exerciseSwipeBlocked = inputOpen || showExercisePicker || !!rowSheet || showRestLengthFor != null || !!durationOffer
    || !!structureOffer || showSetTypePicker || showOverflow || showRestSheet || showWhyTarget
    || showNotesSheet || !!exerciseNoteFor || showLeaveSheet || showExercisesSheet || showStaleModal || showSwapModal || finishing;
  const justSwapped = useSwappedIn(workoutExercises, currentExerciseIndex);
  const exerciseSwipe = useExerciseSwipeGesture({
    onNext: () => { hapticsVocab.selection(); handleNextExercise(); },
    onPrevious: () => { hapticsVocab.selection(); handleJumpToExercise(currentExerciseIndex - 1); },
    index: currentExerciseIndex,
    count: workoutExercises.length,
    isLast: isLastExercise,
    blocked: exerciseSwipeBlocked,
    reduceMotion: !!reduceMotion,
  });
  const previousButton = previousExerciseName ? (
    <SecondaryButton
      label="Previous exercise"
      onPress={() => handleJumpToExercise(currentExerciseIndex - 1)}
      testID="volyume-btn-previous-exercise"
      accessibilityLabel={`Previous exercise, ${previousExerciseName}`}
    />
  ) : null;
  const nextExerciseName = nextExerciseIndex < workoutExercises.length ? (workoutExercises[nextExerciseIndex]?.exercise?.name ?? null) : null;
  // D229 addendum 9, item 1: "This set would be a new PR", before the set, said
  // on the exercise menu's Film row (LOC-1016, L2: no line under the set table
  // draws it any more). Only when the numbers ALREADY in the next row's box
  // would be a record, judged as handleCompleteSet will judge them on log: the
  // same validation, the same history (all-time sets plus this session's,
  // working sets only), detectPR with the same exercise argument (load
  // semantics), and the dialled set's own type and evidence class. No history
  // read yet, a failed read, or a read for another exercise means no wording:
  // never a guess. It names no number of its own.
  const recordOfferHistory = useMemo(() => setsSince([
    ...allTimeSets.filter(isWorkingSetRow),
    ...loggedSets.filter(isWorkingSetRow),
  ], recordsFloorMs), [allTimeSets, loggedSets, recordsFloorMs]);
  // Memoised: detectPR over the whole history is not re-run on renders that
  // change none of its inputs (the refs it reads only change alongside
  // allTimeSets, which recordOfferHistory already keys on).
  const nextSetWouldBePR = useMemo(() => {
    if (!exercise?.id) return false;
    if (!historyLoadedRef.current || historyExerciseRef.current !== exercise.id) return false;
    if (!nextRowShown || isWarmupEntry || cluster || perSide) return false;
    const offerSet = { setType: currentSet.setType, evidenceClass: currentEvidenceClass, workoutId: activeWorkout?.id };
    if (!isE1rmEligibleRow(offerSet)) return false;
    const entry = validateSetEntryValue({ value: currentSet, exercise, units });
    if (!entry.ok || !entry.isWeightReps || recordOfferHistory.length === 0) return false;
    return detectPR({ ...offerSet, weight: entry.weight, actualReps: entry.actualReps }, recordOfferHistory, exercise, units, { floorMs: recordsFloorMs }).length > 0;
  }, [exercise, nextRowShown, isWarmupEntry, cluster, perSide, currentSet, currentEvidenceClass, units, recordOfferHistory, recordsFloorMs, activeWorkout?.id]);
  // LOC-960 (D1): what the full-screen exercise detail needs from this screen while it is pushed over it: the
  // exercise and its plan facts for the Guide, the weight in the open set and the prescribed rep range for the
  // Records tab, and the ONE write the detail may make, `applySet`, behind its explicit "Use ... for set N" button.
  // Re-published whenever any of it changes; cleared when this screen unmounts.
  const detailContextRef = useRef(null);
  // "Use planned targets instead": the workout is no longer an eased one, so its stored below-par
  // answer is cleared too, and the engine reads it as ordinary evidence next time (`eased` in loadHistory).
  const handleUsePlannedTargets = () => {
    dismissReadinessTweak();
    if (activeWorkout?.id && activeWorkout.preWorkoutIntent === 'below_par') {
      updateWorkout(activeWorkout.id, { preWorkoutIntent: null })
        .catch((e) => logError('ActiveWorkout.usePlannedTargets', e, { workoutId: activeWorkout.id }));
    }
  };
  detailContextRef.current = { handleUseHistorySet, revertSessionAdjustment, dismissReadinessTweak: handleUsePlannedTargets };
  // The record check above already knows whether the set as it stands is a personal best, so its mark comes with the tick
  // instead of after the save. noteRecord still decides what is kept.
  const nextTableRow = setTableRows.find((row) => row.check === 'next');
  if (nextTableRow) {
    nextTableRow.recordAhead = nextSetWouldBePR;
    // Numbers the person put in themselves that would be a record say so on the row before the tick, with the mark it will
    // carry afterwards. A suggestion never does, nor where records are kept quiet (the same reading the Film row takes).
    nextTableRow.wouldRecord = nextSetWouldBePR && !currentSet.isGhost && clipsSuppressed === false;
  }
  const swappedIn = !!workoutExercises[currentExerciseIndex]?._swappedIn;
  useEffect(() => {
    publishWorkoutDetailContext(exercise ? {
      exercise,
      // The plan's note describes the exercise it was written for, so Guide does not show it on a swapped-in one. The slot keeps it.
      routineExercise: swappedIn && routineExercise?.notes ? { ...routineExercise, notes: null } : routineExercise,
      adjustedSetCount,
      targetSets,
      sessionAdjustment,
      readinessReduces,
      readinessTweak,
      readinessRestoreLabel,
      prescriptionReason,
      todayWeight: Number.isFinite(todayWeight) && todayWeight > 0 ? todayWeight : null,
      prescribedBand,
      setTableKind,
      setNumber: workingLogged + 1,
      applySet: (set) => detailContextRef.current.handleUseHistorySet(set),
      loadableWeight: (kg) => loadableFor(exercise, kg),
      revertSessionAdjustment: (id) => detailContextRef.current.revertSessionAdjustment?.(id),
      dismissReadinessTweak: () => detailContextRef.current.dismissReadinessTweak?.(),
    } : null);
  }, [exercise, routineExercise, swappedIn, adjustedSetCount, targetSets, sessionAdjustment, readinessReduces, readinessTweak, readinessRestoreLabel, prescriptionReason, todayWeight, prescribedBand?.min, prescribedBand?.max, setTableKind, workingLogged]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => publishWorkoutDetailContext(null), []);
  // Owner review on the phone, 19 Dec 2026 ("all the buttons are off screen", "stop repeating things and duplication"):
  // the header's toolbar is four fixed cells (Guide, History, Records, More; ExerciseHeader), and the rarer
  // exercise actions that used to scroll off its right edge are the first rows of the More sheet, in this order, each
  // with the handler, testID and words it had. Rest length is not among them: the rest panel is rest's one home.
  // Once a set is logged no ramp is suggested, so the row says what it does then: one empty warm-up.
  const warmupRowName = loggedSets.length > 0 ? 'Add a warm-up set' : 'Smart warm-up';
  const openExerciseNote = () => setExerciseNoteFor({ id: exercise.id, note: keptNote });
  const moreExerciseRows = [
    // Slice W: "Smart warm-up" until warm-ups are lined up, then "Add another warm-up" (handleAddWarmups).
    // One door: while the card above the table shows, it is the door and this row is not drawn.
    showSmartWarmup ? null : canAddWarmups
      ? {
        key: 'warmup',
        label: warmupQueued ? 'Add another warm-up' : warmupRowName,
        icon: 'flame-outline',
        onPress: handleAddWarmups,
        testID: 'volyume-btn-add-warmups',
        a11y: warmupQueued
          ? `Add another warm-up before ${exercise?.name ?? 'this exercise'}`
          : `${warmupRowName} before ${exercise?.name ?? 'this exercise'}`,
      }
      : null,
    // Round 2 (2026-12-18): Skip warm-ups follows the warm-up row, while warm-ups are lined up.
    warmupQueued
      ? { key: 'skip-warmups', label: 'Skip warm-ups', icon: 'play-skip-forward-outline', onPress: handleSkipWarmups, testID: 'volyume-btn-skip-warmups', a11y: 'Skip the remaining warm-up sets' }
      : null,
    // D229 addendum 9, item 1: when the numbers in the next row would be a record the Film row says so, in the rule's own
    // words, as its detail line, and only while there is room for another video. Fail closed: only on an explicit false.
    clipsSuppressed === false
      ? { key: 'film', label: CLIP_STRINGS.filmLabel, detail: nextSetWouldBePR && !isFull(clipFlow.count) ? CLIP_STRINGS.prOfferText : null, icon: 'videocam-outline', onPress: handleRecordClip, testID: 'volyume-btn-film-set', a11y: CLIP_STRINGS.rowA11y }
      : null,
    // Brief section 10 / decision 4: the explanation is on demand only, from this labelled row, never on the set card.
    // No packet yet (history still loading) means no row.
    // The person's own note for this exercise, kept from one workout to the next in every plan (exercise_user_notes).
    {
      key: 'exercise-note',
      label: keptNote ? 'Edit exercise note' : 'Add exercise note',
      detail: 'Shows every time you do this exercise',
      icon: 'create-outline',
      onPress: openExerciseNote,
      testID: 'volyume-btn-exercise-note',
      a11y: `${keptNote ? 'Edit' : 'Add'} the note for ${exercise?.name ?? 'this exercise'}`,
    },
    packet ? { key: 'why-target', label: 'Why this target', icon: 'help-circle-outline', onPress: () => setShowWhyTarget(true), testID: 'volyume-btn-why-target', a11y: `Why this target for ${exercise?.name ?? 'this exercise'}` } : null,
  ].filter(Boolean);
  // Built only while the sheet is open, from the same live packet the set card is prescribed from.
  const whyTarget = showWhyTarget && packet
    ? explainRecommendation(packet, { index: workingLogged + 1, evidenceClass: currentEvidenceClass })
    : null;

  const slotKey = `${currentEntry?.routineExercise?.id ?? currentExerciseIndex}-${exercise?.id ?? 'none'}`;
  const columnUnit = loadUnit === 'lbs' ? 'lb' : units;
  if (!exercise) {
    return (
      <SafeAreaView style={[styles.safe, live.safe]}>
        <EmptyExerciseView
          onAdd={openAddExercisePicker}
          onFinish={handleFinishWorkout}
          onCancel={handleCancelWorkout}
          startTime={workoutHasSets(workoutExercises) ? workoutStartTime : null}
          workoutExercises={workoutExercises}
          setCurrentExerciseIndex={setCurrentExerciseIndex}
          currentExerciseIndex={currentExerciseIndex}
        />
        <ExercisePickerModal
          visible={showExercisePicker}
          onClose={closeExercisePicker}
          onSelect={handlePickerSelect}
          onSelectMany={pickerMode === 'swap' ? undefined : handlePickerSelectMany}
          actionLabel={pickerMode === 'swap' ? 'Swap in' : 'Add to workout'}
          planOptional={pickerMode === 'swap' ? undefined : planOptionalIds}
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.safe, live.safe]} edges={['top']}>
      <KeyboardAvoid style={{ flex: 1 }}>
        {/* LOC-863 (piece 6 of LOC-855): the approved logger. The top bar is
            the exercise position, a segment bar and a labelled Finish; the
            close control opens the Leave workout sheet (Minimise, Finish
            workout now, Discard workout). Finish stays the ONE finish control in the bar, always
            present; the cancel and finish handlers and their test ids are
            the ones the toolbar had. */}
        {/* Owner review on the phone, 19 Dec 2026 ("I can't do it on the exercise name or bar of exercises"): ONE
            swipe detector wraps the whole logger body, the top bar with its segment bar, the scroll area and the docked
            column (rest panel, Previous / Next), so a sideways swipe works anywhere. Only the exercise page moves with
            the finger; the top bar and the docked column stay put. The keypad's bar is outside it (the swipe sleeps
            while a field is open). */}
        <GestureDetector gesture={exerciseSwipe.gesture}>
        <View style={styles.swipeBody} testID="volyume-swipe-body">
        <LoggerTopBar
          index={Math.max(0, barItems.findIndex((it) => it.current))}
          count={barItems.length}
          states={barItems.map((it) => (it.current ? 'current' : it.complete ? 'done' : 'todo'))}
          fills={barItems.map((it) => (it.total > 0 ? Math.min(1, it.done / it.total) : 0))}
          startTime={workoutHasSets(workoutExercises) ? workoutStartTime : null}
          onClose={() => { Keyboard.dismiss(); setShowLeaveSheet(true); }}
          onExercises={() => { Keyboard.dismiss(); setShowExercisesSheet(true); }}
          onFinish={handleFinishWorkout}
          finishBusy={finishing}
        />

        {/* T2-06 (D112 R5, closes audit T2-06): the session-level reduced
            signal - quiet text, not a banner, rendered once per session at
            the top of the outline area (never per-exercise, unlike the
            capability strip notice below). */}
        {omittedSessionCount > 0 ? (
          <Type role="detail" tone="muted" style={[styles.omittedSessionNote, { paddingHorizontal: pageSide }]}>
            {omittedSessionCount === 1
              ? 'One exercise is left out of this workout while your change lasts.'
              : `${omittedSessionCount} exercises are left out of this workout while your change lasts.`}
          </Type>
        ) : null}

        {/* One focused exercise (the approved layout): the heading, the notes,
            the set table, the actions under it and Next exercise. Every other
            exercise is one tap away in the Exercises sheet (the position in
            the top bar), never a card on this page. LOC-1016 (L1): the toast is drawn
            in the slot at the head of the docked column below this scroll area
            (ToastSlot inline), above the rest bar and number bar, so it covers neither them nor the
            scroll's last item at any text size. */}
        <Reanimated.View style={[styles.scrollHost, exerciseSwipe.pageStyle]} testID="volyume-exercise-page">
        {/* Owner, 24 Dec 2026 ("keep the exercise, guide etc and previous static but just scroll the sets"): the header
            stays put above the scroll, and the table's column labels stick under it. While the keyboard is up it is the
            exercise name alone, so the sets keep the room. */}
        <View key={`${slotKey}-header`} style={[styles.pinnedHeader, { paddingHorizontal: pageSide }]} testID="volyume-pinned-header">
          <SwapArrival swapped={justSwapped}>
            <ExerciseHeader
              name={exercise.name}
              prescription={prescriptionText}
              strip={headerStrip}
              skipped={!!currentEntry?._timeCrunchSkipped}
              onGuide={() => openExerciseDetail('guide')}
              onHistory={() => openExerciseDetail('history')}
              onRecords={() => openExerciseDetail('records')}
              onMore={handleOpenOverflow}
              guideExercise={exercise}
              compact={headerCompact}
              note={keptNote}
              onNote={openExerciseNote}
            />
          </SwapArrival>
        </View>
        <ScrollView
          ref={scrollRef}
          style={styles.scroll}
          stickyHeaderIndices={STICKY_COLUMNS}
          contentContainerStyle={[styles.sessionScrollContent, { paddingHorizontal: pageSide }, inputOpen && barHeight > 0 ? { paddingBottom: barHeight } : null]}
          onLayout={(e) => {
            scrollViewportRef.current = e?.nativeEvent?.layout?.height ?? 0;
            // The keyboard resizes this view after the bar has laid out, so
            // the earlier scroll ran against the full height (2026-10-09
            // audit C4): run it again against the real one. The viewport
            // now ends at the keyboard (or the bar), so only a margin is
            // subtracted.
            if (inputOpenRef.current && inputRowRef.current) scrollRowAboveBar(inputRowRef.current, spacing.sm, 152);
            else revealCaption({ resized: true });
          }}
          onScroll={(e) => { scrollOffsetRef.current = e?.nativeEvent?.contentOffset?.y ?? 0; }}
          scrollEventThrottle={32}
          keyboardShouldPersistTaps="handled"
          // 'interactive' on iOS: iOS fires 'on-drag' for the PROGRAMMATIC
          // auto-scroll that keeps the focused input visible, so the
          // keyboard dropped after one keystroke (founder device report
          // 2026-07-13).
          //
          // 'none' on Android (founder device report, pre-gym build defect
          // pass): the SAME class of bug, previously assumed not to apply to
          // Android because 'interactive' doesn't exist there - it applies
          // regardless. Every keystroke on Weight can change this card's
          // layout height (the Est. max caption line and the record-flag row
          // both mount/unmount as weight and reps cross zero or a record
          // threshold), and RN's built-in scroll-into-view for the focused
          // input fires a native scroll event to compensate. Android's
          // ScrollView cannot distinguish that PROGRAMMATIC scroll from a
          // user drag, so 'on-drag' dismissed the keyboard after every single
          // character - proven by removing this one prop value: source of
          // truth is Android's RN implementation of keyboardDismissMode
          // (com.facebook.react.views.scroll), which has no equivalent to
          // iOS's gesture-phase-aware 'interactive' mode. 'none' is the
          // deterministic fix: Android loses drag-to-dismiss on this screen
          // (Log set, the header X and the overflow sheet's own drag handle
          // remain the ways to dismiss/leave), but typing becomes reliable,
          // which is the defect that made the screen unusable.
          //
          // 'none' on iOS too (founder report 2026-10-11, Sentry VOLYUME-3J):
          // dragging the list dragged the keyboard ('interactive'), the
          // keyboard-avoiding padding then relaid the list out, and each
          // layout fired an animated scroll against the finger; the app froze
          // in UIKit layout and iOS ended it. The keyboard now goes away by
          // a blank tap, OK, Log set or Done, never by a drag.
          keyboardDismissMode="none"
          // No programmatic scroll while the person's finger moves the list.
          onScrollBeginDrag={() => { userDraggingRef.current = true; }}
          onScrollEndDrag={() => { userDraggingRef.current = false; }}
        >
          {/* Keyed by the slot and its exercise, never the entry object: the
              store replaces that object on every log, edit and delete, which
              remounted the whole section each time (the fold re-collapsed,
              every row and input remounted; 2026-10-09 audit C3). A swap
              keeps the slot id and changes the exercise, so it still resets. */}
          <View key={`${currentEntry?.routineExercise?.id ?? currentExerciseIndex}-${exercise?.id ?? 'none'}`} onLayout={handleActiveSectionLayout} style={styles.focus}>
          {canAddWarmups || warmupQueued ? <FeatureSeen feature="warmup_chip" /> : null}

          {/* Inside the scroll, under the pinned header, so the header never moves when it goes. */}
          {versionNotice.visible ? (
            <Notice
              testID="logger-version-notice"
              text="This is the version you updated last time."
              actions={[
                { label: 'Restore previous', onPress: versionNotice.askRestore, accessibilityLabel: 'Restore previous version' },
                { label: 'Dismiss', onPress: versionNotice.dismiss, accessibilityLabel: 'Dismiss this notice' },
              ]}
            />
          ) : null}

          {/* D43 S2: the "N notes" accordion is retired. Content-labelled
              chips (StatusStrip) replace it -- Deload, Superset, Coach note,
              Starter session, Target met -- named by WHAT they are, never
              hidden behind a count. Same underlying content/handlers as
              before; the notices are the shared Notice panel (LOC-863). */}
          {(() => {
            const items = [];
            if (starterActive) {
              items.push({
                key: 'starter',
                label: 'Starter workout',
                icon: 'flash-outline',
                content: (
                  <Notice
                    key="starter"
                    icon="flash-outline"
                    text={timeCrunchMsg}
                    actions={[{ label: 'Full workout', kind: 'action', onPress: handleRevertTimeCrunch, accessibilityLabel: 'Do the full workout instead' }]}
                  />
                ),
              });
            }
            const chosenAtStart = isShortened(workoutExercises);
            if (!starterActive && (chosenAtStart || timeCrunchActive)) {
              // "Short on time": stays for the whole workout, and is read from the slots, so it survives a relaunch.
              items.push({
                key: 'short',
                label: 'Shorter workout',
                icon: 'time-outline',
                content: (
                  <Notice
                    key="short"
                    icon="time-outline"
                    text={chosenAtStart ? 'You chose a shorter workout for today. Your plan stays as it is, and nothing left out counts as missed.' : timeCrunchMsg}
                    actions={[{ label: 'Full workout', kind: 'action', onPress: handleRestoreFullWorkout, accessibilityLabel: 'Do the full workout instead' }]}
                  />
                ),
              });
            }
            if (currentSGI != null && !!pairedExerciseName && isCircuitGroup) {
              // EL-9: "Circuit A · Round 2 of 3" - the group header this
              // chip doubles as. F-13 (evidence A8, A13): the round is the
              // CIRCUIT's, not this station's own working-set position, and
              // a circuit rotates rather than alternating, so the verb is
              // "with". A station more than one round behind the circuit
              // says so in one line rather than leaving the athlete to work
              // out why the number jumped.
              const roundNum = circuitRound?.round ?? 1;
              items.push({
                key: 'circuit',
                label: 'Circuit',
                icon: 'repeat',
                content: (
                  <Notice key="circuit" icon="repeat">
                    <Type role="sub" paragraph>
                      Circuit · Round {roundNum} of {targetSets} · with {partnerNamesText}
                    </Type>
                    {circuitRound?.missedRound ? (
                      <Type role="sub" tone="muted" paragraph>
                        {CIRCUIT_MISSED_ROUND_LINE}
                      </Type>
                    ) : null}
                  </Notice>
                ),
              });
            } else if (currentSGI != null && !!pairedExerciseName) {
              items.push({
                key: 'superset',
                label: 'Superset',
                icon: 'link',
                content: (
                  <Notice key="superset" icon="link">
                    <Type role="sub" paragraph>
                      Superset: alternates with {partnerNamesText}
                    </Type>
                  </Notice>
                ),
              });
            }
            // D107-2: "an exercise already IN the active plan is never
            // silently rewritten" - this is the quiet notice that law
            // requires. Nothing here changes the plan; it only surfaces the
            // fact, with a Swap shortcut reusing the existing swap sheet.
            if (patternAvoidActive && patternAvoidCopy) {
              items.push({
                key: 'pattern-avoid',
                label: 'Avoided pattern',
                icon: 'shield-outline',
                content: (
                  <Notice
                    key="pattern-avoid"
                    icon="shield-outline"
                    text={patternAvoidCopy}
                    actions={[{ label: 'Swap', kind: 'door', onPress: handleOpenSwap, accessibilityLabel: `Swap ${exercise?.name ?? 'this exercise'}` }]}
                  />
                ),
              });
            }
            if (constraintNoticeCopy) {
              items.push({
                key: 'capability-constraint',
                // The label follows the lane: a permanent rule is not a
                // "temporary change" (D112 R6 vocabulary law). An UNKNOWN
                // notice (F4) labels by the lane's settings home too - it
                // is a fact about what the app knows, not a change.
                label: (constraintNotice?.kind === 'baseline' || constraintNotice?.kind === 'unknown')
                  ? 'Limitation' : 'Temporary change',
                icon: 'body-outline',
                content: (
                  <Notice
                    key="capability-constraint"
                    icon="body-outline"
                    text={constraintNoticeCopy}
                    actions={[{ label: 'Swap', kind: 'door', onPress: handleOpenSwap, accessibilityLabel: `Swap ${exercise?.name ?? 'this exercise'}` }]}
                  />
                ),
              });
            }
            nextTimeNotes.forEach(note => {
              // EP-15/UI-06: the note text itself may run past 4 lines. Clamp
              // by default (numberOfLines) but offer a More/Less toggle so the
              // full note stays reachable rather than being silently cut. The
              // toggle is a 48 dp control (F-196).
              const isNoteExpanded = expandedNoteIds.has(note.id);
              items.push({
                key: `note-${note.id}`,
                label: 'Coach note',
                icon: 'bulb-outline',
                content: (
                  <Notice
                    key={`note-${note.id}`}
                    icon="bulb-outline"
                    actions={[{
                      label: 'Got it',
                      accessibilityLabel: 'Dismiss note',
                      // Not the same as the chip: the chip only folds the note away for now; this records it as shown,
                      // so it does not come back next session. Drawn as the compact outlined button (an action in place).
                      kind: 'action',
                      onPress: async () => {
                        try { await markNoteShown(note.id); } catch (_e) {}
                        setNextTimeNotes(prev => prev.filter(n => n.id !== note.id));
                      },
                    }]}
                  >
                    <Type role="sub" paragraph numberOfLines={isNoteExpanded ? undefined : 4}>
                      {note.note}
                    </Type>
                    <Button
                      variant="tertiary"
                      size="sm"
                      fullWidth={false}
                      title={isNoteExpanded ? 'Less' : 'More'}
                      trailingIcon={isNoteExpanded ? 'chevron-up' : 'chevron-down'}
                      accessibilityLabel={isNoteExpanded ? 'Show less of this note' : 'Show more of this note'}
                      accessibilityState={{ expanded: isNoteExpanded }}
                      style={styles.noteToggle}
                      onPress={() => setExpandedNoteIds(prev => {
                        const next = new Set(prev);
                        if (isNoteExpanded) next.delete(note.id); else next.add(note.id);
                        return next;
                      })}
                    />
                  </Notice>
                ),
              });
            });
            if (isDeloadWeek && !deloadDismissed) {
              items.push({
                key: 'deload',
                label: 'Recovery',
                icon: 'battery-charging-outline',
                content: (
                  <Notice
                    key="deload"
                    icon="battery-charging-outline"
                    /* C18: the title comes from the RESOLVED state, so a
                       mid-block recovery adjustment is never announced as
                       the block's recovery week, and the sub-line
                       describes what this session genuinely changed. */
                    title={blockFinished
                      ? 'Block finished'
                      : (nextWorkoutRecoveryLabel(recoveryState) === 'Recovery-adjusted'
                        ? 'Recovery-adjusted workout'
                        : 'Recovery week')}
                    text={blockFinished
                      ? 'Holding at recovery-week volume until you choose your next block'
                      : /* The title above already says "Recovery week". */
                        (trainRecoveryDetail(recoveryState, recoveryDifferences)?.replace(/^Recovery week\. /, '')
                        ?? 'Lighter on purpose. Full recovery, no PRs.')}
                    /* FB-05 (D96): "Skip" on the one banner telling the
                       user this week is deliberately lighter reads as
                       "skip the recovery week". Every sibling in this
                       strip already says "Got it"; behaviour unchanged
                       (it still just dismisses the banner). */
                    actions={[{ label: 'Got it', onPress: () => setDeloadDismissed(true), accessibilityLabel: 'Dismiss recovery week banner' }]}
                  />
                ),
              });
            }
            if (targetComplete) {
              items.push({
                key: 'target-reached',
                label: 'Target met',
                icon: 'checkmark-circle',
                content: (
                  <Notice
                    key="target-reached"
                    icon="checkmark-circle"
                    text={`Target reached: ${targetSets} working set${targetSets !== 1 ? 's' : ''} done`}
                  />
                ),
              });
            }
            if (items.length === 0) { stripBoxRef.current = null; return null; }
            return (
              <View onLayout={(e) => { stripBoxRef.current = e?.nativeEvent?.layout ?? null; }}>
                <StatusStrip items={items} />
              </View>
            );
          })()}

          {/* T2-20/T1-24 (D112 R5; roles split in round 8, R8-1): this
              note renders when the movement is actually side-carved for
              this user (carvedForOneSide, the union carve). The per-side
              logging PROMPT is gated separately, on sidedRuleBearsOnThis
              (sidedRuleTouches): any sided rule bearing on the movement
              suppresses the prompt whichever way the carve resolves, so
              the two flags deliberately differ. The side itself is never
              threaded back from the resolver (isSideCarvedAvailable is a
              plain boolean over the matching rows), so only the generic
              line is honestly available here - naming a side would mean
              re-deriving it independently in this screen, a second source
              of truth this file's lane cannot introduce. Always visible
              (quiet text, not a tap-to-expand chip): no action to take. */}
          {carvedForOneSide ? (
            <Type role="detail" tone="muted" style={styles.sideCarveNote}>
              Volyume counts this one side at a time, matching the side you set.
            </Type>
          ) : null}

          {/* D44: the group-focus cue is hidden from the accessibility tree
              (the spoken announcement already covers screen readers, so this
              avoids double narration); the warm-up line is read. */}
          {entryContextLine ? (
            <Type
              role="detail"
              tone="muted"
              style={styles.sideCarveNote}
              accessibilityElementsHidden={!!groupFocusMessage}
              importantForAccessibility={groupFocusMessage ? 'no-hide-descendants' : 'auto'}
            >
              {entryContextLine}
            </Type>
          ) : null}
          <HistoryArrivingNotice exerciseId={exercise?.id} userId={user?.id} />
          {firstTimeLine ? (
            <Type role="detail" tone="muted" style={styles.sideCarveNote}>{firstTimeLine}</Type>
          ) : null}
          {swappedOutLine ? (
            <Type role="detail" tone="muted" testID="volyume-swapped-out-line" style={styles.sideCarveNote}>{swappedOutLine}</Type>
          ) : null}

          {/* One set table for the active exercise: logged rows, the next row,
              pending rows. The next row's check is the only control that logs
              a straight set (handleCompleteSetPress: validation, the SQLite
              insert, the store, PR detection, the rest timer, auto-advance and
              the per-side and cluster routes are unchanged behind it). A well
              opens the docked keypad; a logged row's well edits it in place;
              the logged row's check or set number opens the row sheet (note,
              edit, delete). The fold of three or more logged rows lives inside
              the table. Warm-ups are no longer auto-suggested (recorded
              decision, B8): a warm-up is chosen on the next row's marker or
              pulled from exercise options. Founder decision 2026-10-19
              overturns B8 for compound exercises only: "Smart warm-up"
              lines up the ramp, and still logs nothing until the user ticks.
              Owner, 24 Dec 2026 ("not as tidy or obvious"): it is a card
              directly above the table until a set or a warm-up is there. */}
          {showSmartWarmup ? (
            <View onLayout={(e) => { warmupBoxRef.current = e?.nativeEvent?.layout ?? null; }}>
              <SmartWarmupCard detail={smartWarmupDetail} exerciseName={exercise?.name} onPress={handleAddWarmups} />
            </View>
          ) : null}
          {/* Closes the gap above the column labels only when something is drawn before it. */}
          <View />
          </View>
          <SetColumns key={`${slotKey}-columns`} kind={setTableKind} units={units} columnsLabel={{ weight: warmupIsAssisted ? `Assist ${columnUnit}` : columnUnit }} note={setTableKind === 'weight_reps' ? loadNoteFor(exercise, { oneSide: unilateralExercises.has(exercise?.id) }) : null} />
          <View key={`${slotKey}-sets`} style={styles.focus} onLayout={(e) => { tableYRef.current = e?.nativeEvent?.layout?.y ?? 0; revealCaption(); }}>
          <SetTable
            rows={setTableRows}
            kind={setTableKind}
            units={loadLb ? 'lbs' : units}
            columnsPinned
            refuseCheck={refuseCheck}
            onAddSet={armExtraSet}
            onLogRemaining={tickAllCount > 0 ? () => handleLogRemaining(tickAllCount) : undefined}
            remainingCount={tickAllCount}
            caption={platesLine}
            captionTestID="volyume-plate-caption"
            captionAction={plateFix}
            onCaptionLayout={(box) => { captionBoxRef.current = box; revealCaption(); }}
            onFooterLayout={(box) => { footerBoxRef.current = box; revealCaption(); }}
            onRowLayout={(id, y) => { rowYRef.current[id] = y; }}
          />
          {/* Owner review on the phone, 19 Dec 2026: the routine's plan note is NOT drawn here. It showed on some
              exercises and not others, pushed the rest card down, and repeated what Guide already leads with
              (GuideBody draws routineExercise.notes above Setup / Execution / Watch). Guide is its one home. */}

          {/* R69 (LOC-1120 D1): the saved note is drawn under the table as the
              approved frame's compact grey panel; a tap opens the note sheet. */}
          {sessionNote.trim().length > 0 ? (
            <Press
              style={styles.notePanel}
              onPress={() => setShowNotesSheet(true)}
              label={`Note: ${sessionNote.trim()}. Edit note`}
              testID="volyume-note-panel"
            >
              <Type role="detail" tone="muted">Note</Type>
              <Type role="sub" numberOfLines={3}>{sessionNote.trim()}</Type>
            </Press>
          ) : null}

          {/* R4 (D64): the between-sides banner. Appears only mid-pair
              (side one logged via the primary, side two pending on the same
              relabelled primary below). The rest timer below runs the
              between-sides pause for compounds; isolation gets the plain
              switch-sides prompt here instead. */}
          {perSide ? (
            <Notice
              title="Side one logged"
              actions={[{ label: 'Cancel set', kind: 'action', onPress: cancelPerSide, accessibilityLabel: 'Cancel this per-side set, nothing is logged' }]}
            >
              <Type role="sub" paragraph>
                {`${perSideText(perSide)}. Same on your other side`}
              </Type>
              <Type role="sub" tone="muted" paragraph>
                {exercise?.compoundIsolation === 'compound'
                  ? 'Rest, switch sides, then tap the check to log the other side.'
                  : 'Switch sides when you are ready, then tap the check to log the other side.'}
              </Type>
            </Notice>
          ) : null}

          {/* Cluster banner: drives myo-rep / rest-pause mini-sets. */}
          {cluster ? (
            <Notice
              title={`${clusterLabel(cluster.setType)} cluster`}
              actions={[{ label: 'Cancel', kind: 'action', onPress: cancelCluster, accessibilityLabel: 'Cancel cluster' }]}
            >
              <Type role="valueSmall">
                {cluster.reps.join(' + ')} = {showSet(cluster.weight, cluster.reps.reduce((a, n) => a + n, 0), loadUnit, { noLoad: null }) || `${cluster.reps.reduce((a, n) => a + n, 0)} reps`}
              </Type>
              <View style={styles.clusterInputRow}>
                <TextInput
                  style={styles.clusterInput}
                  value={clusterReps}
                  onChangeText={setClusterReps}
                  placeholder="Mini-set reps"
                  placeholderTextColor={t.colors.textMuted}
                  accessibilityLabel="Mini-set reps"
                  keyboardType="number-pad"
                  // D220 addendum 27 (audit C20): on iOS a return key type on a
                  // number pad makes React Native build its own toolbar; the
                  // pad has no return key there, so the Mini-set button adds.
                  returnKeyType={Platform.OS === 'ios' ? undefined : 'done'}
                  onSubmitEditing={addMiniSet}
                />
                <TextAction label="Mini-set" icon="add" onPress={addMiniSet} accessibilityLabel="Add mini-set" />
              </View>
              {/* D220 ruling (1): the row's check is the one confirm; mid-cluster
                  it reads "Finish cluster" and finishes it. */}
              <Type role="sub" tone="muted" paragraph>
                Tap the check when the cluster is done.
              </Type>
            </Notice>
          ) : null}

          </View>
        </ScrollView>
        </Reanimated.View>

        {/* A2 (audit CL-4): the rest strip docks HERE, under the sets and
            outside the workspace scroll, at a stable position, so rest state is
            glanceable by the thumb without ever pushing the active set down the
            page. insets.bottom IS required below: E15's VolyumeTabBar returns
            null while ActiveWorkout is focused (VolyumeTabBar.js), so nothing
            else absorbs the system inset. RestTimer self-hides when idle. */}
        <View>
        {/* LOC-1086: the toast is in the flow of this docked column, above the hint and the rest strip, so
            the scroll area above gives up the room and the toast never lies over Next exercise (or anything
            else in the scroll). It was an overlay on the scroll's foot (LOC-1016), which moved the overlap
            from the rest bar onto the advance button. */}
        <ToastSlot inline navigation={navigation} />
        {/* LOC-1100 (owner: minimal explanatory text, no instructions needed): the once-ever "Rest started because
            you logged a set" caption and its "Got it" are gone; the strip explains itself. The notification ask
            above still runs once at the first rest. */}
        {/* So the lifter can see whether that machine is free: the exercise Next will go to, as the rest card's last
            row (owner review on the phone, 19 Dec 2026: the loose line between the card and the button read as
            disconnected). None when Next would not move, and none while the keypad is up. */}
        {/* The rest panel is rest's one home (owner review on the phone, 19 Dec 2026): it carries the exercise's rest length
            control, running or not, and opens the same rest length sheet the More sheet used to. A grouped station rests by
            its group (D220 addendum 10), so it has none. */}
        <RestTimer
          controlsHidden={inputOpen}
          footer={!inputOpen && !isLastExercise && nextExerciseName ? (
            <View style={styles.upNext} testID="volyume-up-next" accessible accessibilityLabel={`Up next: ${nextExerciseName}`}>
              <Type role="detail" tone="muted" numberOfLines={1}>Up next</Type>
              {/* Two lines, so a long name at large text wraps under the label instead of being cut (360 at 2.0x). */}
              <Type role="label" numberOfLines={2} style={styles.upNextName}>{nextExerciseName}</Type>
            </View>
          ) : null}
          onRestLength={currentSGI == null ? () => setShowRestLengthFor(currentExerciseIndex) : null}
          onSkip={handleSkipRest}
          restLengthSeconds={currentSGI == null ? restSecondsForEntry(workoutExercises[currentExerciseIndex]) : null}
        />
        {/* A3: the one quiet line under the strip, only while a rest runs, the phone has not been asked, and not with the keypad up. */}
        {restAlertOffer && restTimerActive && !inputOpen ? (
          <RestAlertOffer onTurnOn={handleRestAlertTurnOn} onNotNow={handleRestAlertNotNow} />
        ) : null}

        {/* Next exercise: the prominent advance of the approved layout. The
            lifter presses it to move on; nothing moves the screen for them
            (F-183). On the last exercise there is nothing to move on to and
            Finish is the top bar's, so the forward slot holds nothing and
            Previous exercise takes the full width (owner review on the phone,
            19 Dec 2026: no second door to the same action). A one-exercise
            workout has no advance row at all. */}
        {!inputOpen && (previousExerciseName || !isLastExercise) ? (
          <View style={[styles.advance, { paddingHorizontal: pageSide }]}>
            {/* LOC-1100 (PDF p02): Previous exercise is a visible button beside Next exercise, not a row in the
                overflow. It is left out on the first exercise, and Next is left out on the last. */}
            <View style={[styles.advanceRow, stackAdvance ? styles.advanceStacked : null]}>
              {previousExerciseName && !stackAdvance ? (
                <View style={isLastExercise || equalAdvance ? styles.advanceCell : styles.advancePrevious}>{previousButton}</View>
              ) : null}
              {!isLastExercise ? (
                <View style={stackAdvance ? null : styles.advanceCell}>
                  <PrimaryButton
                    label="Next exercise"
                    onPress={handleNextExercise}
                    testID="volyume-btn-next-exercise"
                    accessibilityLabel={`Next exercise${nextExerciseName ? `, ${nextExerciseName}` : ''}`}
                  />
                </View>
              ) : null}
              {/* Round 2 (2026-12-18): at large text the buttons stack, and Previous exercise comes last, directly under
                  Next exercise (it used to be drawn above the rest timer, on main too). */}
              {previousExerciseName && stackAdvance ? <View>{previousButton}</View> : null}
            </View>
          </View>
        ) : null}

        {/* Stage B (D220): the bottom bar is retired. Its jobs: Log set is the
            next row's check; Next exercise is the button under the table;
            Finish is the top bar's; Log another set is Add
            set under the table. The safe-area inset the bar absorbed is a
            spacer here while no well is open; the keyboard's step bar carries
            it while one is. */}
        </View>
        </View>
        </GestureDetector>
        {inputOpen ? null : <View style={{ height: safeBottom }} />}
        {/* D220 addendum 23: on iOS the bar rides the keyboard as the open
            well's input accessory; on Android the window resizes for the
            keyboard and the bar sits at the bottom of this column, straight
            above it. Neither carries a safe inset: the keyboard covers the
            gesture bar (2026-10-09 audit C5: the Android fallback inset of
            48 dp was a band of space between the bar and the keypad). */}
        {inputOpen && Platform.OS === 'ios' ? (
          <InputAccessoryView key={barAccessoryId} nativeID={barAccessoryId}>
            <View onLayout={handleBarLayout}>
              <KeyboardBar
                step={activeStep}
                stepDown={activeField === 'weight' && setTableKind !== 'distance' ? weightStepDownKg : undefined}
                unit={setTableKind === 'distance' ? (units === 'kg' ? 'm' : 'yd') : (loadLb ? 'lb' : units)}
                mode={activeIsTime ? 'time' : 'number'}
                onStep={activeField === 'reps' && !activeIsTime ? undefined : handleInputStep}
                onSameAsLast={!editingSet && nextRowShown && nextLast ? applyLastSetForNext : undefined}
                onNext={activeField === 'weight' ? handleInputNext : undefined}
                onDone={editingSet ? handleInputDone : handleInputLog}
                doneLabel={editingSet ? 'Done' : barLogLabel}
                onDismiss={editingSet ? undefined : handleInputOk}
                onNote={editingSet || activeField === 'weight' ? undefined : handleInputNote}
                safeBottom={0}
              />
            </View>
          </InputAccessoryView>
        ) : null}
        {inputOpen && Platform.OS !== 'ios' ? (
          <View onLayout={handleBarLayout}>
            <KeyboardBar
              step={activeStep}
              stepDown={activeField === 'weight' && setTableKind !== 'distance' ? weightStepDownKg : undefined}
              unit={setTableKind === 'distance' ? (units === 'kg' ? 'm' : 'yd') : (loadLb ? 'lb' : units)}
              mode={activeIsTime ? 'time' : 'number'}
              onStep={activeField === 'reps' && !activeIsTime ? undefined : handleInputStep}
              onSameAsLast={!editingSet && nextRowShown && nextLast ? applyLastSetForNext : undefined}
              onNext={activeField === 'weight' ? handleInputNext : undefined}
              onDone={editingSet ? handleInputDone : handleInputLog}
              doneLabel={editingSet ? 'Done' : barLogLabel}
              onDismiss={editingSet ? undefined : handleInputOk}
              onNote={editingSet || activeField === 'weight' ? undefined : handleInputNote}
              safeBottom={keyboardUp ? 0 : safeBottom}
            />
          </View>
        ) : null}

        {/* Stage A (D220): the full rest view behind the toolbar's Rest tool
            (the 44 dp strip stays the always-on surface) and the session
            note behind its Notes tool and the title's note line. */}
        <RestSheet
          visible={showRestSheet}
          onClose={() => setShowRestSheet(false)}
          nextLabel={restSheetNextLabel}
        />
        <SessionNotesSheet
          visible={showNotesSheet}
          value={sessionNote}
          onSave={handleSaveSessionNote}
          onClose={() => setShowNotesSheet(false)}
        />
        {/* The kept exercise note. It saves to the exercise it was opened on, even if the page moves on meanwhile. */}
        <SessionNotesSheet
          visible={!!exerciseNoteFor}
          value={exerciseNoteFor?.note ?? ''}
          title="Exercise note"
          hint="Shows every time you do this exercise, in any plan."
          placeholder="Seat height, grip, pin setting"
          testID="volyume-exercise-note-sheet"
          onSave={(text) => handleSaveExerciseNote(exerciseNoteFor?.id, text)}
          onRemove={() => handleSaveExerciseNote(exerciseNoteFor?.id, '')}
          onClose={() => setExerciseNoteFor(null)}
        />
        {/* LOC-863: what the approved layout takes off the main table. */}
        <LeaveSheet
          visible={showLeaveSheet}
          onClose={() => setShowLeaveSheet(false)}
          onMinimise={handleMinimise}
          onFinish={handleFinishWorkout}
          onDiscard={handleCancelWorkout}
        />
        <ExercisesSheet
          visible={showExercisesSheet}
          onClose={() => setShowExercisesSheet(false)}
          sessionName={sessionTitle}
          items={exerciseSheetItems}
          onJump={handleJumpToExercise}
          entries={workoutExercises}
          keyForEntry={keyForWorkoutExercise}
          onAddExercise={openAddExercisePicker}
          onReorder={handleReorderWorkoutExercises}
          onMove={handleSheetMoveExercise}
          scroll={reorderSheetScroll}
        />
        {/* Stages B and C (D220, 12-BUILD-SPEC section 4): the row's overflow.
            The next row's note is the one the next logged set carries
            (noteText, cleared on log as before); a logged row offers Edit set
            (the keypad on its weight well) and Delete set (the existing
            confirm-then-remove flow via openDeleteFromMenu). */}
        <WhyTargetSheet visible={showWhyTarget} explanation={whyTarget} onClose={() => setShowWhyTarget(false)} />
        <ExerciseRestSheet
          visible={showRestLengthFor != null}
          alertsOff={restAlertsDenied}
          value={showRestLengthFor != null ? restSecondsForEntry(workoutExercises[showRestLengthFor]) : 90}
          onSave={handleSaveRestLength}
          onClose={() => setShowRestLengthFor(null)}
        />
        <SetRowSheet
          visible={!!rowSheet}
          onClose={() => setRowSheet(null)}
          title={rowSheet?.title ?? ''}
          note={rowSheet?.kind === 'next' ? noteText : (rowSheet?.set?.notes ?? null)}
          canEditNote={rowSheet?.kind !== 'pending' && rowSheet?.kind !== 'pending-warmup'}
          onSaveNote={(text) => {
            // A logged set's note saves to the set (D220 addendum 34, audit
            // D15); the next set's note is the entry's draft as before.
            if (rowSheet?.kind === 'logged' && rowSheet.set?.id) {
              const notes = text || null;
              const id = rowSheet.set.id;
              updateWorkoutSet(id, { notes }).catch((e) => logError('ActiveWorkoutScreen.saveSetNote', e, { setId: id }));
              updateSetInCurrentExercise(id, { notes });
              // The session's own row too, so the sheet reopens on the saved
              // note (audit D5).
              setLoggedSets((prev) => prev.map((row) => (row.id === id ? { ...row, notes } : row)));
              return;
            }
            setNoteText(text);
          }}
          onEdit={rowSheet?.kind === 'logged' ? () => openWell((setTableKind === 'weight_reps' || setTableKind === 'distance') ? 'weight' : 'reps', rowSheet.set) : undefined}
          onDelete={rowSheet?.kind === 'logged' ? () => openDeleteFromMenu(rowSheet.set) : undefined}
          // Set type: a logged set's, or the next row's (the entry's type). A later pending row has no type of its own: it is
          // a count of sets still to come, and takes its type when it becomes the next row.
          typeOptions={rowSheet?.kind === 'logged' || rowSheet?.kind === 'next' ? SET_TYPE_OPTIONS : undefined}
          setType={rowSheet?.kind === 'next' ? (currentSet.setType ?? 'straight') : (rowSheet?.set?.setType ?? rowSheet?.set?.set_type ?? 'straight')}
          onChangeType={rowSheet?.kind === 'logged'
            ? (value) => handleChangeLoggedSetType(rowSheet.set, value)
            : rowSheet?.kind === 'next'
              ? (value) => { hapticsVocab.selection(); setCurrentSet((cs) => ({ ...cs, setType: value, ...toFailureFields(false) })); }
              : undefined}
          // "To failure" is a mark on a working set, not a type: offered under the types, on the same rows, for a working set.
          toFailure={rowSheet?.kind === 'next' ? isToFailure(currentSet) : isToFailure(rowSheet?.set)}
          onToggleToFailure={rowSheet?.kind === 'logged' && (rowSheet.set?.setType ?? rowSheet.set?.set_type ?? 'straight') === 'straight'
            ? (on) => handleToggleToFailure(rowSheet.set, on)
            : rowSheet?.kind === 'next' && (currentSet.setType ?? 'straight') === 'straight'
              ? (on) => { hapticsVocab.selection(); setCurrentSet((cs) => ({ ...cs, ...toFailureFields(on) })); }
              : undefined}
          onAddSet={!rowSheet ? undefined
            : (rowSheet.kind === 'pending-warmup' || (rowSheet.kind === 'next' && isWarmupEntry))
              ? (warmupQueued ? handleAddWarmups : undefined)
              : armExtraSet}
          addLabel={rowSheet?.kind === 'pending-warmup' || (rowSheet?.kind === 'next' && isWarmupEntry) ? 'Add warm-up' : 'Add set'}
          removeLabel={rowSheet?.kind === 'pending-warmup' || (rowSheet?.kind === 'next' && isWarmupEntry) ? 'Remove warm-up' : 'Remove set'}
          onMarkNotDone={rowSheet?.kind === 'logged' ? () => markLoggedNotDone(rowSheet.set) : undefined}
          onRemove={rowSheet?.kind === 'pending-warmup'
            ? () => removeQueuedWarmup(rowSheet.index)
            : (rowSheet?.kind === 'next' && isWarmupEntry)
              ? (warmupQueued ? dropCurrentWarmup : undefined)
              : (rowSheet?.kind === 'pending' || rowSheet?.kind === 'next') ? removePendingRow : undefined}
          removeReason={(rowSheet?.kind === 'pending-warmup' || isWarmupEntry) || removeState.enabled ? null : removeState.reason}
        />

        {/* Exercise Picker Modal, shared by Add and Swap (see pickerMode) */}
        <ExercisePickerModal
          visible={showExercisePicker}
          onClose={closeExercisePicker}
          onSelect={handlePickerSelect}
          onSelectMany={pickerMode === 'swap' ? undefined : handlePickerSelectMany}
          actionLabel={pickerMode === 'swap' ? 'Swap in' : 'Add to workout'}
          planOptional={pickerMode === 'swap' ? undefined : planOptionalIds}
        />

        <DurationCorrectionSheet
          visible={!!durationOffer}
          recordedMinutes={durationOffer?.recordedMinutes ?? 0}
          suggestedMinutes={durationOffer?.suggestedMinutes ?? 1}
          gapMinutes={durationOffer?.gapMinutes ?? 0}
          reason={durationOffer?.reason ?? 'gap'}
          setCount={durationOffer?.setCount ?? 0}
          onChoose={(m) => { const r = durationChoiceRef.current; durationChoiceRef.current = null; r?.(m); }}
        />
        <RoutineStructureSheet
          visible={!!structureOffer}
          hasRoutine={!!structureOffer?.hasRoutine}
          canUpdate={!!structureOffer?.canUpdate}
          defaultName={structureOffer?.defaultName ?? ''}
          routineName={structureOffer?.routineName ?? ''}
          changes={structureOffer?.changes ?? []}
          onChoose={(c) => { const r = structureChoiceRef.current; structureChoiceRef.current = null; r?.(c); }}
        />
        <ShortOnTimeSheet
          choices={shortChoices}
          shortened={isShortened(workoutExercises)}
          onClose={() => setShortChoices(null)}
          onSelect={handleChooseShort}
        />
        <SessionSheets
          clipCount={clipFlow.count}
          onOpenClips={() => clipFlow.openClips()}
          supersetHeadsUp={supersetHeadsUp}
          reduceMotion={reduceMotion}
          setSupersetHeadsUp={setSupersetHeadsUp}
          insets={insets}
          headsUpIsCircuit={headsUpIsCircuit}
          headsUpStations={headsUpStations}
          headsUpCircuitBody={headsUpCircuitBody}
          headsUpRestWords={headsUpRestWords}
          handleTogglePair={handleTogglePair}
          handleOpenSwap={handleOpenSwap}
          exercise={exercise}
          handleUnilateralAnswer={handleUnilateralAnswer}
          showStaleModal={showStaleModal}
          setShowStaleModal={setShowStaleModal}
          updateLastActivity={updateLastActivity}
          handleFinishWorkout={handleFinishWorkout}
          confirmDiscard={confirmDiscard}
          showSetTypePicker={showSetTypePicker}
          setShowSetTypePicker={setShowSetTypePicker}
          setCurrentSet={setCurrentSet}
          currentSet={currentSet}
          units={loadUnit}
          showOverflow={showOverflow}
          setShowOverflow={setShowOverflow}
          setShowNotesSheet={setShowNotesSheet}
          workAroundSwapRef={workAroundSwapRef}
          navigation={navigation}
          workAroundPreselect={workAroundPreselect}
          exerciseRows={moreExerciseRows}
          currentExerciseIndex={currentExerciseIndex}
          workoutExercises={workoutExercises}
          unilateralExercises={unilateralExercises}
          canLogPerSide={offersPerSide(resolvedExercise?.id === exercise?.id ? resolvedExercise?.row : null, exercise)}
          canUseLastSession={canUseLastSession}
          handleUseLastSession={handleUseLastSession}
          isLastExercise={isLastExercise}
          isPairedWithNext={isPairedWithNext}
          timeCrunchActive={timeCrunchActive}
          handleTimeCrunch={handleShortenWorkout}
          handleRevertTimeCrunch={handleRevertTimeCrunch}
          timeCrunchMsg={timeCrunchMsg}
          handleRemoveExercise={handleRemoveExercise}
          showSwapModal={showSwapModal}
          setSwapStylePoolKey={setSwapStylePoolKey}
          setSwapStyleShowAll={setSwapStyleShowAll}
          setShowSwapModal={setShowSwapModal}
          swapNarrowedCount={swapNarrowedCount}
          swapStylePoolKey={swapStylePoolKey}
          swapStyleShowAll={swapStyleShowAll}
          swapClosedList={swapClosedList}
          swapCandidates={swapCandidates}
          swapLibrary={swapLibrary}
          activeWorkout={activeWorkout}
          handleConfirmSwap={handleConfirmSwap}
          swapUnavailable={swapUnavailable}
          setPickerMode={setPickerMode}
          setShowExercisePicker={setShowExercisePicker}
          SET_TYPE_OPTIONS={SET_TYPE_OPTIONS}
        />
        {/* D229: the video primer and the videos sheet (at three videos). */}
        {clipFlow.sheets}
        {/* The discard confirm is the app's own dialog (confirmDiscard, D220
            addendum 26); the hand-rolled modal that lived here is gone. */}

        {/* D43 S4: the edit/delete logged-set MODAL is removed. Editing is
            in place: a logged row's well opens the keypad on it (D220,
            stages B and C), Done saves through handleSaveEditedSet, and
            Delete set lives on the row sheet with the same confirm. */}

      </KeyboardAvoid>
    </SafeAreaView>
  );
}

// D43 S1: EmptyExerciseView moved to src/components/workout/
// EmptyExerciseView.js (imported above as a default export); it was never
// exported from this screen (a private in-file component), so there is no
// re-export to keep here -- the import above is the only call site.

// The approved logger's layout (LOC-863, piece 6 of LOC-855) is drawn by the
// shared kit parts (Type, Press, Button, Notice, the session components), so
// this screen keeps only the few layout keys the page itself needs: the old
// card, toolbar, banner and button styles are gone with the layout they drew.
const valueFace = StyleSheet.flatten(designRole('valueSmall').style);

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  // T2-06/T2-20 (D112 R5): quiet standalone lines, never a banner.
  omittedSessionNote: { paddingTop: spacing.xs, paddingBottom: spacing.xxs },
  sideCarveNote: { paddingTop: spacing.xs, paddingBottom: spacing.xxs },
  scroll: { flex: 1 },
  // Holds the scroll and the toast slot at its foot (LOC-1016, L1); the same flex the scroll had.
  scrollHost: { flex: 1 },
  // The one swipe area: the top bar, the scroll area and the docked column.
  swipeBody: { flex: 1 },
  // The page: one focused exercise on the page padding the token gives (set
  // inline from usePageSide), at the logger's own vertical rhythm.
  // Room at the foot to bring the Add set row clear of the rest panel with the warm-up card wholly scrolled past.
  sessionScrollContent: { paddingBottom: spacing.xxl + spacing.lg },
  // The exercise name, the toolbar and the Best / Today strip, above the scroll.
  // No gap of its own below: the list starts with one, and the two together pushed Add set under the rest panel.
  pinnedHeader: { paddingTop: spacing.sm },
  focus: { gap: spacing.md },
  notePanel: { marginTop: redesignTokens.space.md, backgroundColor: redesignTokens.color.surface, borderRadius: redesignTokens.round.panel, padding: redesignTokens.space.md },
  // One line: the quiet label on the left, the exercise on the right, as a settings row reads. At large text it wraps.
  upNext: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: redesignTokens.space.md, rowGap: redesignTokens.space.xxs },
  upNextName: { flexShrink: 1, textAlign: 'right' },
  advance: { marginTop: 0 },
  advanceRow: { flexDirection: 'row', gap: spacing.sm },
  advanceStacked: { flexDirection: 'column' },
  advanceCell: { flex: 1, minWidth: 0 },
  // LOC-1100 (R76): "Previous exercise" is a single line at 360; below the width where an equal half holds it, it keeps the
  // width its label needs and Next takes the rest. From 400 dp up the two are equal halves (X10-014, usability round one).
  advancePrevious: { flexShrink: 0 },
  noteToggle: { alignSelf: 'flex-start', minHeight: 48, justifyContent: 'center' },
  clusterInputRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  // sweep-allow container-border: the mini-set field's outline is the control outline (3:1), design system rule 9
  clusterInput: {
    flex: 1, minHeight: 44, backgroundColor: pv.color.paper, color: pv.color.ink,
    borderRadius: pv.round.secondary, borderWidth: 1, borderColor: pv.color.outline,
    paddingHorizontal: spacing.md, ...valueFace,
  },
});

// CP-10 stage 3 (theming FINAL batch, 2026-07-10): buildLiveStyles is the
// shared "frozen base + live override" map for this screen's function-component
// scopes -- each calls `const t = useTheme(); const live = buildLiveStyles(t);`
// and appends `live.KEY` after `styles.KEY`. Only the keys that still carry a
// colour are mirrored here.
function buildLiveStyles(t) {
  return {
    safe: { backgroundColor: t.colors.background },
  };
}
