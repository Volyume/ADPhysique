import React, { useState, useEffect, useRef, useCallback } from 'react';
import { View, StyleSheet, Animated, useWindowDimensions } from 'react-native';
// Campaign item 14 (D25): react-native-keyboard-controller for the main
// content scroll's inline notes fields (which previously had NO keyboard
// avoidance at all). KeyboardAwareScrollView replaces the main content
// ScrollView; KeyboardGestureArea adds interactive (drag-to-dismiss) keyboard
// handling on Android to match iOS's native interactive dismiss. The
// template-name prompt is the shared BottomSheet (SaveWorkoutSheet), which owns
// its own keyboard avoidance (keyboardAvoiding prop) - no separate
// KeyboardAvoidingView needed.
import {
  KeyboardAwareScrollView,
  KeyboardGestureArea,
} from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { spacing, motion, redesignTokens } from '../styles/theme';
import { designRole } from '../styles/designRole';
import useTheme from '../hooks/useTheme';
import InfoTooltip from '../components/InfoTooltip';
import { GLOSSARY } from '../lib/coachGlossary';
import RollingNumber from '../components/RollingNumber';
import BlockShapeCard from '../components/BlockShapeCard';
import useStackAtLargeText from '../hooks/useStackAtLargeText';
import Button from '../components/Button';
import Card from '../components/Card';
import ChipRow from '../components/ChipRow';
import Icon from '../components/Icon';
import Press from '../components/Press';
import Type from '../components/Type';
import SectionLabel from '../components/SectionLabel';
import ScreenHeader from '../components/ScreenHeader';
import HeaderAction from '../components/HeaderAction';
import EmptyState from '../components/EmptyState';
import { SkeletonPage } from '../components/States';
import { PageSideContext, usePageSide } from '../components/Page';
import TextField from '../components/TextField';
import { useFeedback } from '../components/FeedbackSheet';
import { shouldPrompt } from '../lib/feedback';
import {
  getCompletedWorkoutSets, getAllExercises, getAllWorkouts, updateWorkout, getExerciseLookup,
  getActivePlan, getRoutinesForPlan, getWorkoutSetsForWorkout, getAllCompletedSetsForExercise,
  createAdaptationEvent, getCurrentMesocycleWeek,
  saveWeeklyCheckin, saveNextTimeNote, getRoutineWorkoutTonnages,
  getRoutineById, getWorkoutById, getOpenEdPatternFlag,
  getAllAdaptationEventsForUser, getSessionConstraintEffect,
} from '../lib/database';
import { readPosition, weekByWorkouts } from '../lib/blockWeek';
import { leftOutByWorkout, shortSummary } from '../lib/shortOnTime';
import { groupSessionExercises, uncreditedSessionSets, uncreditedSetNotes, sessionSummaryParams } from '../lib/sessionReport';
import { isCalm, WELLBEING_KEY } from '../lib/wellbeing';
import { claimMilestones } from '../lib/milestones';
import { selection as hapticSelection, prAchieved as hapticMilestone } from '../lib/haptics';
import { MilestoneBurst } from '../components/PRCelebration';
import ProgressPhotoPrompt from '../components/ProgressPhotoPrompt';
import { resolveSummaryPromptSlot } from '../lib/summaryPromptSlot';
import { sessionPerformanceGrade } from '../lib/livePrescription';
import { calculateWeeklyVolume, calculateExcludedWeeklyVolume, VOLUME_LANDMARKS, runAdaptiveEngine, muscleDisplayName } from '../lib/algorithms';
import { getEffectiveLandmarks, getPlanRoles } from '../lib/effectiveLandmarks';
import { getVolumeInsight, getVolumeWhy } from '../lib/volumeInsightCopy';
// D219 (design 5.3, lane A5): the ONE judgement every surface that judges a
// muscle's weekly sets reads (the role-aware band function, the muscle's role
// from the active plan's facts), one map of words shared with the Volume
// heatmap, so a band reads the same on both screens and a muscle the plan
// raised reads inside its focus range, never "Too much".
import { judgeWeek, roleFor, toneColors } from '../lib/volumeJudgement';
import { isListedGroup, volumeGroupLines, volumeToneLine } from '../lib/volumeBandLabels';
import {
  topSetFromExerciseData, intensityTier, liftOptionsFromExerciseData, shareCardTitle, shareHighlightOptions,
  compareWithRoutineHistory,
} from '../lib/sessionShareData';
import { shareSetRows } from '../lib/shareCard/musclesTrained';
import { pastWorkoutPRs } from '../lib/pastWorkoutPRs';
import {
  personalBestRows, comparisonCopy, pastSessionTitle, sessionDateText, postAudienceLine,
} from '../lib/pastSessionSummary';
import useAppStore from '../store/useAppStore';
import { useShallow } from 'zustand/react/shallow';
import { useToast } from '../components/Toast';
import { ToastSlot } from '../components/toastSlot';
import useSessionOptions from '../hooks/useSessionOptions';
import useCoachingPause from '../hooks/useCoachingPause';
import useRaisedSafety from '../hooks/useRaisedSafety';
import { syncWorkout } from '../lib/sync';
import { incrementSessionCount, shouldPromptReview, requestReview } from '../lib/storeReview';
import { workoutDayMs } from '../lib/workoutDate';
import { localWeekStartMs, localWeekEndMs } from '../lib/dayKey';
import { loadTotal, DOT_JOIN, workoutMinutes } from '../lib/format';
import { formatLoad } from '../lib/displayFormat';
import { navigateCrossTab } from '../navigation/navigateCrossTab';
import { currentTabName } from '../hooks/useReturnToTab';
import { logError } from '../lib/errorLog';
import { touchTarget } from '../styles/layout';
import {
  loadMe, hasProfile, readCachedMe, readShareSettings, writeShareSettings, refreshMe, sessionsSharingSentence,
  publishConsistency, publishAmbientItems, sessionShareGateState,
  flushPendingAmbientItems, hasSeenSessionShareOffer, recordSessionShareOfferSeen,
} from '../lib/community';
// D228 item 1: the first automatic post waits for one confirmation. Direct
// imports, beside the barrel, because these two modules are new in this lane.
import { readFirstPostConfirmed } from '../lib/community/firstPost';
// D229 addendum 5 (video shares): the video row ("Record a video", then
// "Use your video on the share").
import { NavRow, NavGroup } from '../components/NavRow';
import useClipRecorder from '../components/clips/useClipRecorder';
import HistoryClipsRow from '../components/clips/HistoryClipsRow';
import {
  CLIP_STRINGS, KEEP_DAYS_KEY, savedLine, summaryClipRowCopy, summaryClipRowVisible,
} from '../lib/clips/rules';
import { deleteClip } from '../lib/clips/store';
// LOC-868 (piece 11): the summary's own parts (rows, exercise rows, the share
// offer, the sets' loading/failure/empty states and the save sheet).
import SummaryRow from '../components/workout/summary/SummaryRow';
import SummaryExerciseRows from '../components/workout/summary/SummaryExerciseRows';
import ShareOfferRow from '../components/workout/summary/ShareOfferRow';
import SaveWorkoutSheet from '../components/workout/summary/SaveWorkoutSheet';
import ShareChoiceSheet from '../components/workout/summary/ShareChoiceSheet';
import PastSetsState from '../components/workout/summary/PastSetsState';
// "Send to AI" (founder 25 Dec 2026): the workout as text, to the AI app the person chooses.
import SendToAiSheet from '../components/SendToAiSheet';
import AskCoachSheet from '../components/AskCoachSheet';
import useAskCoachOpen from '../hooks/useAskCoachOpen';
import CoachWords from '../components/CoachWords';
import useCoachText, { DECIDE_WITHIN_MS, HOLD_AT_MOST_MS } from '../hooks/useCoachText';
import { COACH_NOTE_ENABLED } from '../lib/askCoach/config';
import { noteFacts } from '../lib/askCoach/coachText';
import { ASK_COACH_TITLE, SUMMARY_ROW_SUB } from '../lib/askCoach/copy';
import { feedbackAvailable } from '../lib/feedbackWorkout';
import useSafetyState from '../hooks/useSafetyState';
import { SAFETY_STATE_UNKNOWN } from '../lib/safetyState';
import useDeficitHold from '../hooks/useDeficitHold';

// The full feedback explainer, verbatim, behind the info icon (design round 3, 2026-12-20, X-004; the F-063 and C5-P17-03 words are kept).
const FEEDBACK_EXPLAINER_FULL = "Your answers shape how your recovery is read and, when coaching is active, whether next workout's workload still makes sense. Skip anything you are not sure about.\n\nRate Difficulty so your weights can go up when you reach the top of a rep range. Without it, next workout keeps the same weight.";

const RATING_LABELS = {
  sessionDifficulty: ['', 'Very Easy', 'Easy', 'Moderate', 'Hard', 'Brutal'],
  overallPump: ['', 'None', 'Mild', 'Good'],
  fatigueLevel: ['', 'Fresh', 'Mild', 'Moderate', 'High', 'Exhausted'],
  jointDiscomfort: ['None', 'Slight', 'Moderate', 'Significant'],
};

/**
 * CC33 W3 (D112 R5, closes audit T2-07/T2-22): the post-workout quiet line
 * naming what a temporary capability change worked around this session.
 * Pure - counts come straight from the session's session_constraint_effects
 * record (written at serve time and on completion), never from the
 * name-resolved detail list below it, so the top line always renders once
 * the record itself resolves even if a particular exercise's name does not
 * (the detail list's own "never fall back to the raw id" rule is scoped to
 * ITS rows, not this count).
 */
function buildConstraintSummaryLine(substituted, omitted, userChosen = 0) {
  if (substituted > 0 && omitted > 0) {
    return `Today worked around your temporary change: ${substituted} swapped, ${omitted} left out.`;
  }
  if (substituted > 0) {
    // Round 11 (R11-1): when any swapped slot holds the USER's own pick
    // (toChosenByUser), "for one that works right now" would attribute
    // their choice to the app - the neutral sentence states the count
    // and the detail lines below say whose pick each one was.
    if (userChosen > 0) {
      return `Today worked around your temporary change: ${substituted} exercise${substituted === 1 ? '' : 's'} swapped.`;
    }
    return `Today worked around your temporary change: ${substituted} exercise${substituted === 1 ? '' : 's'} swapped for ${substituted === 1 ? 'one that works' : 'ones that work'} right now.`;
  }
  if (omitted > 0) {
    return `Today worked around your temporary change: ${omitted} exercise${omitted === 1 ? '' : 's'} left out, with nothing forced in their place.`;
  }
  return null;
}

// "A", "A and B", "A, B and C" for the declined-today question.
function joinNames(names) {
  if (names.length <= 1) return names[0] ?? '';
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

function RatingRow({ label, field, value, max, onChange, hint }) {
  const labels = RATING_LABELS[field];
  const values = field === 'jointDiscomfort'
    ? [0, 1, 2, 3]
    : Array.from({ length: max }, (_, i) => i + 1);
  // Usability round one (2026-12-20): a scale nobody has to guess. The numbers are equal cells across the panel (the
  // kit's ChipRow), and the words for the two ends sit under them, so "1" and "5" are named before anything is tapped;
  // the chosen value's own word shows beside the heading as before. At large text the row breaks by the kit's rule and
  // the end words are dropped, because the ends are no longer the row's two edges (each chip still speaks its word).
  const stacked = useStackAtLargeText();
  const first = labels?.[values[0]];
  const last = labels?.[values[values.length - 1]];
  return (
    <View style={styles.ratingRow}>
      <View style={styles.ratingLabelRow}>
        <Type role="label" tone="muted">{label}</Type>
        {labels?.[value] ? <Type role="detail">{labels[value]}</Type> : null}
      </View>
      {hint ? <Type role="detail" tone="muted">{hint}</Type> : null}
      <ChipRow
        options={values.map((i) => ({ value: i, label: String(i), accessibilityLabel: labels?.[i] ? `${i}, ${labels[i]}` : String(i) }))}
        value={value}
        onChange={onChange}
        accessibilityLabel={label}
      />
      {!stacked && first && last ? (
        // Sighted anchors only: each chip already says its own word.
        <View style={styles.ratingEnds} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
          <Type role="detail" tone="muted">{first}</Type>
          <Type role="detail" tone="muted">{last}</Type>
        </View>
      ) : null}
    </View>
  );
}

export default function WorkoutSummaryScreen({ navigation, route }) {
  const params = route.params || {};
  const {
    workoutId, exerciseNames: passedExerciseNames = [], readOnly = false,
    // P3(a) (progress-tab audit 2026-09-24, D200-2): the "Rate your last
    // session" reopen from Consistency. Honoured ONLY together with
    // readOnly: true -- see handleDone and the prefill/rating-card effects
    // below, every one of which treats a stray allowRating on the live
    // route (readOnly false) as inert.
    allowRating = false,
    routineId: passedRoutineId = null, routineName: passedRoutineName = null,
    detectedPRs = [], exerciseData = [],
    // COMP-015: the session's nonzero adjustments, passed from the finish flow
    // ([{ muscle, setDelta }]). Live path only; history (readOnly) has none.
    sessionAdjustments = [],
  } = params;
  // LOC-868 (F-224): a past session opens from its workout id alone (a deep
  // link, an Exercise Detail history row). When the caller passes none of the
  // session's own facts the screen reads the stored workout and its sets and
  // builds the same facts sessionSummaryParams hands every other door.
  const hasSessionFacts = ['durationMinutes', 'startedAt', 'endedAt', 'tonnage', 'setCount', 'workingSetCount', 'exerciseCount']
    .some((k) => params[k] != null);
  const needsSessionLoad = readOnly && !!workoutId && !hasSessionFacts;
  const [loadedSession, setLoadedSession] = useState(null);
  // idle -> failed (a read error, can retry) | missing (no such workout on this phone)
  const [sessionLoadState, setSessionLoadState] = useState('idle');
  const [sessionLoadTick, setSessionLoadTick] = useState(0);
  const sessionFacts = loadedSession ?? params;
  const {
    durationMinutes, exerciseCount, setCount, workingSetCount, tonnage,
    startedAt = null, endedAt = null,
  } = sessionFacts;
  const exerciseNames = loadedSession ? loadedSession.exerciseNames : passedExerciseNames;
  const routineId = loadedSession ? loadedSession.routineId : passedRoutineId;
  const sessionReady = !needsSessionLoad || loadedSession != null;
  // F7: subscribe to just these fields (a bare useAppStore() re-renders on every store mutation).
  const { paused: coachingPaused } = useCoachingPause();
  const { user, units, bodyWeightUnits, userProfile, session, hasUnseenCoachChange } = useAppStore(useShallow(s => ({
    user: s.user,
    units: s.units,
    bodyWeightUnits: s.bodyWeightUnits,
    userProfile: s.userProfile,
    session: s.session,
    // CO-3 (cohesion audit 2026-07-09): the SAME unseen-coach-change signal
    // that drives the Coach-tab icon badge (T2), reused here so the summary
    // only ever links to Coach when there's a genuinely relevant, fresh
    // review to see, never a generic upsell.
    hasUnseenCoachChange: s.hasUnseenCoachChange,
  })));
  // CP-10 stage 3 (theming FINAL batch): live theme (src/hooks/useTheme.js).
  // See buildLiveStyles' header comment (defined further down this
  // file, after the frozen `styles` block -- see the comment there for why).
  const t = useTheme();
  // LOC-742 Step 11 (S2): a figure and its unit are joined by a no-break space,
  // so "52 min" cannot wrap inside a half-width cell. From 1.5x text the four
  // stats stack one under another, each full width, so a large figure is never
  // cut. LOC-868: the page gutter is the Page token (24, or 16 at 360 and under).
  const { fontScale } = useWindowDimensions();
  const stackVolumeFooter = useStackAtLargeText();
  const stackStats = !!t.redesign && fontScale >= 1.5;
  const pageSide = usePageSide();
  const insets = useSafeAreaInsets();
  const live = {
    safe: { backgroundColor: t.colors.background },
    content: { paddingHorizontal: pageSide },
    stickyFooter: { borderTopColor: t.colors.borderSubtle, backgroundColor: t.colors.background, paddingHorizontal: pageSide },
  };
  const toast = useToast();
  // LOC-976 (D9): the All sessions row is two lines and a chevron, so a past session's actions (Repeat,
  // Delete) are offered here, on the summary the row opens, by one visible "Options" action. It reads the same
  // producer as the hold on the History row. After a delete the session is gone, so the screen goes back to the list.
  const sessionOptions = useSessionOptions({ navigation, onDeleted: () => navigation.goBack() });
  // D229: the video row's videos, primer and sheet. The camera is opened with
  // source 'summary'; on a save it comes back here with `clipId` merged into
  // this route's params (see the effect after handleShareCard).
  const clipFlow = useClipRecorder({ navigation, userId: user?.id, workoutId });
  // Renamed to feedbackSheet to avoid clashing with the per-set
  // feedback state below (sessionDifficulty, overallPump, etc.).
  // Both live in the same scope, JS doesn't let two consts share a
  // name in the same block.
  const feedbackSheet = useFeedback();
  const [feedback, setFeedback] = useState({
    sessionDifficulty: 3,
    overallPump: 2,
    fatigueLevel: 2,
    jointDiscomfort: 0,
  });
  // Campaign 1 P0-7 D9 (root cause): the summary used to WRITE these
  // defaults to the workout row on mount - an unanswered form became an
  // explicit "no joint discomfort / moderate session" in the database,
  // defeating the joint hold and admitting the row as deload evidence.
  // Only fields the user actually touches are written now, and the
  // adaptive engine only runs on a rated session (D7).
  const feedbackDirtyRef = useRef(new Set());
  const notesDirtyRef = useRef(false);
  // Campaign 1 review blocker 1: the set of fields carrying a REAL answer
  // (touched this visit, or stored from a previous one). The engine
  // mapping passes null for anything not in this set, so a default can
  // never masquerade as a rating.
  const realFieldsRef = useRef(new Set());
  const [feedbackTouched, setFeedbackTouched] = useState(false);
  const rateFeedback = (field) => (v) => {
    feedbackDirtyRef.current.add(field);
    realFieldsRef.current.add(field);
    setFeedbackTouched(true);
    setFeedback((f) => ({ ...f, [field]: v }));
  };
  // COMP-008: soreness and sleep are now captured before the session and live
  // on the workout row. The summary reads them back so the adaptive engine
  // still gets a soreness input and the weekly recovery record still receives a
  // sleep value, both sourced from the more accurate pre-workout capture.
  const [preWorkoutReadiness, setPreWorkoutReadiness] = useState({
    soreness24hBefore: null,
    sleepQuality: null,
  });
  const [notes, setNotes] = useState('');
  const [nextTimeNote, setNextTimeNote] = useState('');
  // The day's name (e.g. "Back + Delts (Width)") for the share card title.
  // The live finish flow arrives with routineId but not the name, so the
  // effect below fetches it; the history route now passes the name it
  // already holds, which seeds this so the title is right on first paint
  // rather than after a round trip (founder device report 2026-08-24).
  const [routineName, setRoutineName] = useState(passedRoutineName || '');
  const [weeklyVolume, setWeeklyVolume] = useState({});
  const [excludedVolume, setExcludedVolume] = useState({});
  // D218 (audit F-21): this workout's working sets that credit no muscle in
  // the volume card, so the card can say so rather than leave the tile and the
  // card disagreeing in silence. { noMuscle, explosive } set counts.
  const [uncreditedSets, setUncreditedSets] = useState(null);
  // C5-P16-01 (D96): how far through the session's own week this is, so the
  // volume card can state a week in progress instead of delivering a
  // finished-week verdict after session one.
  const [weekProgress, setWeekProgress] = useState({ logged: 0, planned: null, inProgress: false });
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(null);
  const [completedWorkoutCount, setCompletedWorkoutCount] = useState(null);
  // COMP-013: the calibrated first-session acknowledgement, shown only on the
  // live summary of a user's very first completed session. null = not the first
  // session, or suppressed under calmer experience / an open ED pattern flag
  // (the header's neutral "Workout complete" is acknowledgement enough; no push).
  // Item 42: a flag opened on this phone since the wellbeing read below withholds what that read would.
  // Founder ruling 24 Dec 2026: a concerning Wellbeing check score withholds here exactly as an open flag does.
  const raised = useRaisedSafety(user?.id);
  const raisedAny = raised.edFlag || raised.scoffHeld;
  const raisedAnyRef = useRef(raisedAny); // read after an await, by the loader and the Community post below
  raisedAnyRef.current = raisedAny;
  const [loadedFirstLine, setFirstSessionLine] = useState(null);
  const firstSessionLine = raisedAny ? null : loadedFirstLine;
  // D1 (int-04 F1): the beginner early-win ladder. The single milestone rung
  // crossed by this session (first_week, 5/10/25/50/100 sessions), or null.
  // Claimed once per rung from local workout rows; inherits the same calm/ED
  // suppression as firstSessionLine. PRs are owned by PRCelebration and the
  // first session by COMP-013, so neither double-celebrates here.
  const [loadedMilestone, setMilestone] = useState(null);
  const milestone = raisedAny ? null : loadedMilestone;
  // D2: the gold particle burst for the big rungs (50/100 sessions).
  const [milestoneBurst, setMilestoneBurst] = useState(false);
  // D2: calm-mode / open-ED suppression flag for the peak-surface celebratory
  // cards (the programme-arc strip + the phase-completion card). Set once from
  // the shared wellbeing read in loadVolumeAndHistory.
  const [loadedSuppressed, setCalmSuppressed] = useState(false);
  const calmSuppressed = loadedSuppressed || raisedAny;
  // Communities revamp phase 3 (spec section 1, blueprint Q2): the
  // once-only "Show your gym you trained today?" offer. `shareOfferEligible`
  // is set inside loadVolumeAndHistory (the very first completed workout
  // ever, and not suppressed) alongside firstSessionLine/milestone;
  // `showShareOffer` is decided in its own effect below (async: the
  // device-recorded seen flag and the Community profile), so a slow
  // Community read never blocks the rest of this screen's first paint.
  const [shareOfferEligible, setShareOfferEligible] = useState(false);
  const [shareOfferReady, setShowShareOffer] = useState(false);
  const showShareOffer = shareOfferReady && !raisedAny;
  // F-453: null until the photo invitation's own gates have answered, then whether it is showing.
  const [photoPromptShown, setPhotoPromptShown] = useState(null);
  // The auto session item's own id and payload, once genuinely created
  // (never for a queued-offline or gated/skipped attempt, which has no
  // row yet): "Add a note" opens compose already pointed at this row.
  const [autoSessionPost, setAutoSessionPost] = useState(null);
  // Founder order 2026-09-22: the share strip under the hero says what
  // actually happened to this session, so the auto-share attempt records
  // its outcome ({created, queued, skipped}) and the device's own answer
  // to "is this account a Community member" (cached profile; null until
  // read). `calmKnown` is true once the calm/ED read has settled, so the
  // strip can never flash at a person it must not be shown to.
  const [ambientOutcome, setAmbientOutcome] = useState(null);
  const [communityMember, setCommunityMember] = useState(null);
  const [calmKnown, setCalmKnown] = useState(false);
  // The saved flag alone, apart from calm mode: it withholds the live finish's comparison, as a concerning score does.
  const [flagOpen, setFlagOpen] = useState(false);
  // Keep the completion state calm: the workout is done, and the primary
  // actions must be visible immediately. These optional answers still feed the
  // coaching loop, but only open when the lifter deliberately rates the session.
  const [feedbackExpanded, setFeedbackExpanded] = useState(false);
  const [expandedVolumeWhy, setExpandedVolumeWhy] = useState(null);
  // The muscles in the week's most common state are folded behind one row; the ones that differ stay in view.
  const [showAllVolume, setShowAllVolume] = useState(false);
  const [adaptiveDecisions, setAdaptiveDecisions] = useState({});
  const [readOnlyExerciseData, setReadOnlyExerciseData] = useState([]);
  // LOC-868 (F-234): a past session's sets are loading, loaded, or failed to
  // load. The failure used to be swallowed, so a failed read looked like a
  // session with nothing in it.
  const [pastSetsState, setPastSetsState] = useState(readOnly ? 'loading' : 'ready');
  // A past session's records are read after its sets; the coach's note is worded from them, so it waits for both.
  const [recordsRead, setRecordsRead] = useState(!readOnly);
  // LOC-868 (F-227): the stored session note, shown on a past session. Display
  // only: the editable notes field is the live finish's, and a past session's
  // rating reopen never writes notes.
  const [pastNotes, setPastNotes] = useState('');
  // D90 #3 (2026-08-06): the ONE landmark precedence (adapted > plan > profile
  // > research; the manual layer that used to head it is retired, D219 founder
  // answer 2026-10-05) resolved once per load. D219 (design 5.3): the volume card no
  // longer judges by it (it reads volumeJudgement.js); the adaptive session
  // engine below still takes its landmarks from it. { table, source } from
  // effectiveLandmarks.js.
  const [landmarkResolution, setLandmarkResolution] = useState(null);
  // D219: each muscle's role in the active plan (focus, raised, standard,
  // maintenance), from the plan facts; empty reads every muscle standard.
  const [planRoles, setPlanRoles] = useState({});
  const [templateModalVisible, setTemplateModalVisible] = useState(false);
  const [templateName, setTemplateName] = useState('');

  // 4-week comparison: how does this session stack up against the same
  // routine over the last 4 weeks? null while loading or when there's no
  // routine / no prior history to compare to (a one-off session is also
  // an "n/a" case).
  const [comparison, setComparison] = useState(null);
  // A workout opened from history: its own records and comparison, worked
  // out again for its share image only (founder, 2026-09-27, of a workout
  // shared from history: "add back in PRs", and the comparison was missing
  // too). The finish flow supplies both on the live path; the history
  // summary itself shows neither, as before.
  const [historyPRs, setHistoryPRs] = useState([]);
  // A history open's own records and comparison (historyPRs,
  // shareComparison), so a workout shared later shows what it would have
  // shown at the finish (founder, 2026-09-27). Worked out once, here: the
  // share hand-off and the video row (D229 addendum 9: its PR form) read the
  // same list.
  const sharePRs = readOnly ? historyPRs : detectedPRs;
  const [shareComparison, setShareComparison] = useState(null);
  // Whether that read is over: null is also what "nothing to compare with" looks like.
  const [shareComparisonRead, setShareComparisonRead] = useState(false);
  // The week's read failed, so the wellbeing answer it ends with is not coming.
  const [volumeReadFailed, setVolumeReadFailed] = useState(false);
  // The "what changed for you" read is over: its card sits above the sets.
  const [constraintRead, setConstraintRead] = useState(false);
  const [shortLine, setShortLine] = useState(null); // "Short on time": said once, here and when reopened from history
  // C5-P16-02 (D96): the next planned session in the plan's rotation.
  const [nextSessionName, setNextSessionName] = useState('');

  // CC33 W3 (D112 R5, closes audit T2-07/T2-22): the post-workout quiet
  // line naming what a temporary capability change worked around this
  // session, and the "What changed" expand state for its detail list.
  // null = nothing to say (no record, a read failure, or a record with no
  // resolvable entries) - the line and the expander both render nothing.
  const [readConstraintEffect, setConstraintEffect] = useState(null);
  const [constraintDetailExpanded, setConstraintDetailExpanded] = useState(false);
  // Exercises answered "Just for today" on "Cannot do this?" and not trained
  // in the end: names for the one-off-or-limitation question. Live path only.
  const [declinedToday, setDeclinedToday] = useState([]);

  const feedbackDebounceRef = useRef(null);

  // allowRating (D200-2/P3(a)): the rating card starts expanded for a "Rate
  // your last session" reopen. Flips `feedbackExpanded` once on mount
  // rather than changing its initializer, which
  // WorkoutSummaryScreen.feedback.guard.test.js pins at `useState(false)`;
  // the toggle still opens/closes normally afterwards, live or read-only.
  useEffect(() => {
    if (readOnly && allowRating) setFeedbackExpanded(true);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!readOnly && routineId && user?.id) {
      (async () => {
        try {
          const activePlan = await getActivePlan(user.id);
          if (activePlan) {
            const planRoutines = await getRoutinesForPlan(activePlan.id);
            const idx = planRoutines.findIndex(r => r.id === routineId);
            if (idx >= 0) {
              // C18 BLOCK PROGRESSION. The blind increment that used to live
              // here is GONE. `advancePlanNextWorkout` moved
              // `next_workout_index` on by one whatever routine had just been
              // finished, so an athlete whose next required session was Legs,
              // who trained Push & Arms instead, had the pointer moved PAST
              // Legs - never performed, never marked anything, simply consumed
              // by a counter.
              //
              // Completing a workout now resolves the instance that was
              // ACTUALLY performed, because the completed workout row IS the
              // completion evidence and carries its own (mesocycle_week_id,
              // routine_id). Nothing needs to be advanced, and out-of-order
              // training cannot consume anything.
              // C5-P16-02 (D96): what happens next. Unchanged in intent, but
              // it now asks the authoritative resolver rather than assuming
              // the rotation moved on - so after an out-of-order session it
              // names the workout that is genuinely still outstanding.
              // eslint-disable-next-line global-require
              const { resolveNextSession } = require('../lib/programmePosition');
              // eslint-disable-next-line global-require
              const { sessionDisplayName } = require('../lib/blockProgression');
              const nextSession = await resolveNextSession(user.id).catch(() => null);
              if (nextSession?.name) {
                // eslint-disable-next-line global-require
                const { resolveProgrammePosition } = require('../lib/programmePosition');
                const pos = await resolveProgrammePosition(user.id).catch(() => null);
                setNextSessionName(sessionDisplayName(nextSession, pos?.sessions ?? []));
              }
            }
          }
        } catch (_e) {}
      })();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // LOC-868 (F-224, F-227): a past session reads its stored workout once. Its
  // note is shown; when it was opened from its id alone, its duration, dates,
  // routine and the counts come from the workout and its sets.
  useEffect(() => {
    if (!readOnly || !workoutId) return undefined;
    let cancelled = false;
    setSessionLoadState('idle');
    (async () => {
      try {
        const w = await getWorkoutById(workoutId);
        if (cancelled) return;
        if (!w) {
          if (needsSessionLoad) setSessionLoadState('missing');
          return;
        }
        setPastNotes(typeof w.notes === 'string' ? w.notes.trim() : '');
        if (!needsSessionLoad) return;
        const [rows, lookup] = await Promise.all([
          getWorkoutSetsForWorkout(workoutId),
          getExerciseLookup().catch(() => null),
        ]);
        if (cancelled) return;
        const facts = sessionSummaryParams(w, rows, lookup);
        if (facts.durationMinutes == null && Number(w.startedAt) > 0 && Number(w.endedAt) > 0) {
          facts.durationMinutes = Math.max(0, Math.round((Number(w.endedAt) - Number(w.startedAt)) / 60000));
        }
        setLoadedSession(facts);
      } catch (e) {
        logError('WorkoutSummary.loadPastSession', e, { workoutId });
        if (!cancelled && needsSessionLoad) setSessionLoadState('failed');
      }
    })();
    return () => { cancelled = true; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [readOnly, workoutId, sessionLoadTick]);

  useEffect(() => {
    if (!sessionReady) return;
    // LOC-868 review (F-234): the weekly-volume reads can fail or return early
    // (no user yet); a past session's sets must not wait on them, or a failed
    // volume read leaves the sets on their skeleton with no Try again.
    loadVolumeAndHistory().catch((e) => {
      logError('WorkoutSummary.loadVolumeAndHistory', e, { workoutId });
      setVolumeReadFailed(true);
    });
    if (readOnly && workoutId) loadPastSets();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionReady]);

  // Communities revamp phase 3 (spec section 2): on workout completion,
  // when "Share what I did" is on and the ED/calm gate allows,
  // `publishAmbientItems` creates the session item and up to three PR
  // items. Live summary only (the workout is already complete by the
  // time this screen shows). A best-effort opportunistic flush of any
  // previously queued items rides along, so returning to the app after
  // being offline also drains the queue without a dedicated global hook.
  // D228 item 1: the FIRST such post waits for the person's one-time
  // confirmation (the sheet below); the flush holds the queue until then.
  const ambientPublishedRef = useRef(false);

  // The normal publish for THIS workout. It is only ever reached past the
  // gate and the confirmation.
  const runAmbientPublish = async () => {
    const prList = (detectedPRs || []).map((p) => ({
      exerciseId: p.exerciseId,
      exerciseName: p.exerciseName,
      weight: p.weight,
      reps: p.reps,
      units: p.units,
      // F2: detectPR's previousValue is type-dependent (algorithms.js)
      // -- an e1RM for 1rm_estimate, a rep count for
      // most_reps_at_weight -- and only a weight for heaviest_weight.
      // ActivityItemRow renders this figure as a weight, so only pass
      // it through for the one PR type where that is true.
      previousBest: p.type === 'heaviest_weight' ? (p.previousValue ?? null) : null,
      date: startedAt ?? endedAt ?? Date.now(),
    }));
    // D221 3d: the completed-session count (this one included) decides
    // whether a milestone follows; a failed read just means none.
    let completedCount = null;
    try {
      // eslint-disable-next-line global-require
      completedCount = await require('../lib/database').getCompletedWorkoutCount(user.id);
    } catch (_e) { /* no milestone this time */ }
    const out = await publishAmbientItems({
      userId: user.id, workoutId, prList, units: units === 'lbs' ? 'lbs' : 'kg', completedCount,
    });
    setAmbientOutcome(out ?? { created: 0, queued: 0, skipped: 'failed' });
    if (out?.sessionPostId) {
      setAutoSessionPost({ id: out.sessionPostId, payload: out.sessionPayload });
    }
    // D194 addendum 2: the server refused the session because the
    // profile's own setting does not allow it. Refresh the profile now,
    // which mirrors the real setting onto this device, so the sharing
    // screen the strip links to shows the truth.
    if (out?.sessionRefused === 'not_allowed') refreshMe(user.id).catch(() => {});
  };

  useEffect(() => {
    if (readOnly || !workoutId || !user?.id || ambientPublishedRef.current) return;
    ambientPublishedRef.current = true;
    (async () => {
      try {
        const share = await readShareSettings(user.id);
        flushPendingAmbientItems(user.id).catch(() => {});
        // Founder order 2026-09-22: every early exit records an outcome for
        // the strip. A device with no cached profile is not a member as far
        // as it knows: no doomed create call, and the strip shows the
        // invitation instead of a confirmation that could never come.
        const me = await readCachedMe(user.id).catch(() => null);
        const member = !!me && hasProfile(me);
        setCommunityMember(member);
        if (!member) { setAmbientOutcome({ created: 0, queued: 0, skipped: 'no_profile' }); return; }
        // Who a post of this workout would reach, for the quiet line under the headline numbers.
        const reach = { audience: me.sessions_audience ?? null, isMinor: !!me.is_minor };
        if (!share.share_sessions) { setAmbientOutcome({ created: 0, queued: 0, skipped: 'sharing_off', ...reach }); return; }
        // D228 item 1 (option B). The order below is the law: the calm / open
        // ED flag gate FIRST (it decides before anything is asked or posted;
        // a gate that cannot answer is closed), then the person's one-time
        // confirmation, and only then the publish. Unconfirmed: nothing is
        // posted and nothing pops up.
        let gateOpen = false;
        try {
          gateOpen = (await sessionShareGateState(user.id, share.share_sessions)).allowed === true;
        } catch (_e) { gateOpen = false; }
        if (raisedAnyRef.current) gateOpen = false;
        if (!gateOpen) { setAmbientOutcome({ created: 0, queued: 0, skipped: 'gated' }); return; }
        if (!(await readFirstPostConfirmed(user.id))) {
          // Founder order 2026-10-17: no pop-up. Unconfirmed: nothing is
          // posted and nothing is asked; the outcome is recorded silently.
          // Posting a session to Community happens from the share screen.
          setAmbientOutcome({ created: 0, queued: 0, skipped: 'not_confirmed', ...reach });
          return;
        }
        await runAmbientPublish();
      } catch (_e) {
        // best effort: never the reason the summary fails to show
        setAmbientOutcome((prev) => prev ?? { created: 0, queued: 0, skipped: 'failed' });
      }
    })();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [readOnly, workoutId, user?.id]);

  // Communities revamp phase 3 (Q2): decide whether to show the
  // once-only offer, once eligibility (the first completed workout ever,
  // not suppressed) is known. Skipped entirely without a Community
  // profile yet (Join is a bigger ask than this one line belongs to) and
  // when the day-level toggle is already on.
  //
  // Lead ruling (safety verdict R3): this offer turns on "Share my
  // consistency" ONLY -- day-level facts, never "Share what I did". The
  // higher-disclosure toggle is an express, informed act that needs its
  // full wording (audience choice, what it turns each workout into) at
  // the Training profile screen, not a one-line summary prompt; this
  // offer's own tertiary link routes there instead of setting it here.
  useEffect(() => {
    if (readOnly || !shareOfferEligible || !user?.id) return undefined;
    let cancelled = false;
    (async () => {
      try {
        const seen = await hasSeenSessionShareOffer(user.id);
        if (seen || cancelled) return;
        const { me } = await loadMe({});
        if (cancelled || !hasProfile(me)) return;
        const share = await readShareSettings(user.id);
        if (cancelled) return;
        if (share.consistency) {
          // Already sharing consistency: nothing this offer would change,
          // and it must never show again after this point either.
          await recordSessionShareOfferSeen(user.id);
          return;
        }
        setShowShareOffer(true);
      } catch (_e) { /* best effort: never block the summary on this */ }
    })();
    return () => { cancelled = true; };
  }, [readOnly, shareOfferEligible, user?.id]);

  async function acceptShareOffer() {
    if (!user?.id) return;
    hapticSelection();
    setShowShareOffer(false);
    await recordSessionShareOfferSeen(user.id);
    const current = await readShareSettings(user.id);
    // An unreadable store must not be written back as if it were the truth.
    if (current.read_failed) return;
    const settings = { ...current, consistency: true };
    await writeShareSettings(user.id, settings);
    publishConsistency(user.id).catch(() => {});
    toast.show('Shown to people who follow you.');
  }

  // Named for the source-level pin `HowYouTrainScreen.capabilityFlows.
  // guard.test.js` sweeps every "Not now" button against in any file
  // touching the capability-rewrite lane's identifiers (this file also
  // imports getSessionConstraintEffect, unrelated, for the constraint-
  // effect summary line): the sweep sees this handler's own name, which
  // is accurate here too -- it declines the offer, now.
  async function declineNow() {
    if (!user?.id) { setShowShareOffer(false); return; }
    setShowShareOffer(false);
    await recordSessionShareOfferSeen(user.id);
  }

  // Load the routine/day name so the share card can title the session with the
  // real workout name rather than a join of the first two exercise names.
  useEffect(() => {
    let cancelled = false;
    if (!routineId) return undefined;
    (async () => {
      try {
        const r = await getRoutineById(routineId);
        if (!cancelled && r?.name) setRoutineName(r.name);
      } catch (_e) { /* fall back to the exercise-name title */ }
    })();
    return () => { cancelled = true; };
  }, [routineId]);

  // CC33 W3 (D112 R5, closes audit T2-07/T2-22): read the session's durable
  // constraint-effects record (written by sessionEffective.js at serve time
  // and by ActiveWorkoutScreen on removal/completion) and resolve each
  // entry's names against the library. Runs for BOTH the live finish flow
  // and a history reopen (this screen is reachable from history too - no
  // separate history work needed), keyed only on workoutId + userId.
  // Best-effort throughout: any read failure leaves constraintEffect null,
  // so nothing renders - no crash, no error line.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        if (!user?.id || !workoutId) return;
        try {
          const left = leftOutByWorkout(await getAllAdaptationEventsForUser(user.id)).get(workoutId);
          if (!cancelled && left) setShortLine(shortSummary(left));
        } catch (_e) { /* best effort: no line */ }
        const record = await getSessionConstraintEffect(user.id, workoutId);
        const effects = record?.effects;
        if (!Array.isArray(effects) || !effects.length) return;
        const library = await getAllExercises();
        const byId = new Map(library.map((e) => [e.id, e]));
        let substituted = 0;
        let omitted = 0;
        let userChosen = 0;
        const lines = [];
        effects.forEach((entry, i) => {
          if (entry?.effect === 'substituted') {
            substituted += 1;
            if (entry.toChosenByUser) userChosen += 1;
            const fromName = byId.get(entry.exerciseFrom)?.name;
            const toName = entry.exerciseTo ? byId.get(entry.exerciseTo)?.name : null;
            // Never fall back to the raw id: a name that doesn't resolve
            // simply omits its detail line (the summary count above is
            // unaffected - it counts the record's entries, not this list).
            // Round 11 (R11-1): an amended entry names the USER's pick,
            // so its line says whose choice stood - the app's wording on
            // the user's own swap was the round-11 C2/B8 break.
            if (fromName && toName) {
              lines.push({
                key: `s-${i}-${entry.exerciseFrom}`,
                text: entry.toChosenByUser ? `You chose ${toName} in for ${fromName}` : `${toName} in for ${fromName}`,
              });
            }
          } else if (entry?.effect === 'omitted') {
            omitted += 1;
            const fromName = byId.get(entry.exerciseFrom)?.name;
            if (fromName) {
              lines.push({ key: `o-${i}-${entry.exerciseFrom}`, text: `${fromName} left out` });
            }
          }
        });
        if (cancelled) return;
        if (!substituted && !omitted) return;
        setConstraintEffect({ substituted, omitted, userChosen, lines });
      } catch (_e) { /* best-effort: no line, no crash */ } finally {
        if (!cancelled) setConstraintRead(true);
      }
    })();
    return () => { cancelled = true; };
  }, [user?.id, workoutId]);

  // "Cannot do this?" answered "Just for today": the live finish asks once
  // whether it was a one-off. Its own read, live path only, so the effects
  // line above stays reachable from history exactly as before. A movement
  // the user went back to and trained was not, in the end, one they could
  // not do, so it is not asked about. Best-effort: a failure shows nothing.
  useEffect(() => {
    if (readOnly || !user?.id || !workoutId) return undefined;
    let cancelled = false;
    (async () => {
      try {
        const record = await getSessionConstraintEffect(user.id, workoutId);
        const effects = Array.isArray(record?.effects) ? record.effects : [];
        const trained = new Set(exerciseData.map((e) => e.exerciseId));
        const declined = effects.filter((e) => e?.effect === 'declined_today' && e.exerciseFrom && !trained.has(e.exerciseFrom));
        if (!declined.length) return;
        const library = await getAllExercises();
        const byId = new Map(library.map((e) => [e.id, e]));
        const names = [...new Set(declined.map((e) => byId.get(e.exerciseFrom)?.name).filter(Boolean))];
        if (!cancelled && names.length) setDeclinedToday(names);
      } catch (_e) { /* best-effort: no card, no crash */ }
    })();
    return () => { cancelled = true; };
    // exerciseData is a route param, fixed for this screen.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [readOnly, user?.id, workoutId]);

  // Contextual feedback prompt, fires ONCE after the user has
  // completed their first ~3 sessions. Suppressed thereafter via
  // the @volyume_feedback_prompt_history_v1 store. Never fires in
  // read-only mode (viewing old history).
  // Lead ruling 2026-12-23: it never covers the summary. The window is noted
  // while the summary is up and the sheet opens once the person has left it.
  const feedbackSheetRef = useRef(feedbackSheet);
  feedbackSheetRef.current = feedbackSheet;
  const feedbackPromptKeyRef = useRef(null);
  useEffect(() => {
    if (readOnly) return;
    const totalDone = completedWorkoutCount ?? 0;
    // Trigger windows: after session 1 (the "is this for you?" beat)
    // and after session 10 (the "still working?" beat). Both gated
    // by the 14-day suppression in feedback.js.
    if (totalDone === 1) feedbackPromptKeyRef.current = 'first_workout_summary';
    else if (totalDone === 10) feedbackPromptKeyRef.current = 'tenth_workout_summary';
  }, [readOnly, completedWorkoutCount]);
  useEffect(() => () => {
    const triggerKey = feedbackPromptKeyRef.current;
    if (!triggerKey) return;
    // A beat for the next screen to settle. Never over a running workout (Repeat leaves straight into one).
    setTimeout(async () => {
      if (useAppStore.getState().activeWorkout) return;
      const ok = await shouldPrompt(triggerKey).catch(() => false);
      if (ok) feedbackSheetRef.current?.open({ trigger: 'contextual', triggerKey });
    }, 600);
  }, []);

  // 4-week comparison against prior sessions of the SAME routine, and the
  // last of them (compareWithRoutineHistory). Skipped for one-off sessions
  // (no routineId). A workout opened from history is compared with the
  // sessions in the 4 weeks before it, never the ones since, and only for its
  // share image (shareComparison): the query leaves the workout itself out,
  // so nothing is counted twice.
  useEffect(() => {
    if (!routineId || !user?.id) return;
    const refMs = readOnly ? (Number(startedAt) || Date.parse(startedAt) || 0) : Date.now();
    if (!(refMs > 0)) return;
    const since = refMs - 28 * 24 * 60 * 60 * 1000; // 4 weeks
    const store = readOnly ? setShareComparison : setComparison;
    // Every earlier workout on the routine is read, not only the last four weeks, so "First time on this workout" is
    // said only when it has never been done (compareWithRoutineHistory).
    getRoutineWorkoutTonnages(user.id, routineId, 0, workoutId)
      .then((rows) => store(compareWithRoutineHistory(rows, tonnage || 0, { sinceMs: since, beforeMs: readOnly ? refMs : null })))
      .catch(() => store(null))
      .finally(() => { if (readOnly) setShareComparisonRead(true); });
  }, [readOnly, routineId, user?.id, workoutId, tonnage, startedAt]);

  // COMP-008: pull the pre-workout soreness + sleep off the workout row so the
  // engine and the weekly sleep write read the concurrent capture rather than a
  // post-session rating. A Skip-started (or pre-COMP-008) session leaves these
  // null, which both readers already treat as a neutral default.
  useEffect(() => {
    // allowRating (D200-2/P3(a) section 3(i)): runs so stored ratings show
    // and count as real, same as a live reopen of an already-rated session.
    if ((readOnly && !allowRating) || !workoutId) return;
    let cancelled = false;
    (async () => {
      try {
        const w = await getWorkoutById(workoutId);
        if (!cancelled && w) {
          setPreWorkoutReadiness({
            soreness24hBefore: w.soreness24hBefore ?? null,
            sleepQuality: w.sleepQuality ?? null,
          });
          // Campaign 1 P0-7 D9: prefill stored ratings so a re-open shows
          // (and re-writes) the user's real answers rather than clobbering
          // them with defaults. Prefill never marks fields dirty; stored
          // ratings DO count as a rated session for the engine gate.
          // (Rows written by pre-fix builds may carry the old stamped
          // defaults; those are indistinguishable from real answers and
          // prefill as-is - unrecoverable legacy, documented in D92.)
          const stored = {};
          if (w.sessionDifficulty != null) stored.sessionDifficulty = w.sessionDifficulty;
          if (w.overallPump != null) stored.overallPump = w.overallPump;
          if (w.jointDiscomfort != null) stored.jointDiscomfort = w.jointDiscomfort;
          if (w.fatigueLevel != null) stored.fatigueLevel = w.fatigueLevel;
          if (Object.keys(stored).length) {
            setFeedback((f) => ({ ...f, ...stored }));
            for (const k of Object.keys(stored)) realFieldsRef.current.add(k);
            setFeedbackTouched(true);
          }
          // Logger rebuild stage A (D220): a note typed during the session
          // (the logger's Notes tool writes `workouts.notes`) prefills the
          // field here, so the finish write below carries it forward instead
          // of clobbering it with an empty field. Live path only: the rating
          // reopen never writes notes (handleDone), so it never loads them.
          if (!readOnly && typeof w.notes === 'string' && w.notes) setNotes(w.notes);
        }
      } catch (_e) {}
    })();
    return () => { cancelled = true; };
  }, [readOnly, allowRating, workoutId]);

  // COMP-005: block-end recap. When the session just finished sits in the final
  // planned week of the active mesocycle, offer the block story in-flow (no
  // push needed, the user is right here). Heuristic detection: there is no
  // status='completed' writer, so the final-week reached (weekIndex >=
  // plannedWeeks) is the signal, tolerant of training past the planned end.
  const [blockStory, setBlockStory] = useState(null);
  // D2: the current mesocycle week, for the "Week N of M" programme-arc strip.
  const [mesoWeek, setMesoWeek] = useState(null);
  // The week the strip names: the one their workouts are in (blockWeek.weekByWorkouts), as every other screen says it.
  const [stripWeek, setStripWeek] = useState(null);
  useEffect(() => {
    if (readOnly || !user?.id) return;
    let cancelled = false;
    (async () => {
      try {
        const wk = await getCurrentMesocycleWeek(user.id);
        if (cancelled || !wk) return;
        const { currentWeek, calendarWeek } = weekByWorkouts(
          { currentWeek: wk.weekIndex, awaitingDecision: wk.awaitingDecision }, await readPosition(user.id), wk.mesocycleId,
        );
        if (cancelled) return;
        setStripWeek({ weekIndex: currentWeek, isDeload: calendarWeek == null && wk.isDeload });
        setMesoWeek(wk);
        // FB-03 (D96): "Block finished. 6 weeks completed, including your
        // recovery week." used to fire on `weekIndex >= plannedWeeks &&
        // !awaitingDecision`, which is precisely the recovery week ITSELF,
        // not the state after it -- so a user training four days in their
        // recovery week saw it four times, the first on day 35 with five
        // days of the block still to run. The state that genuinely means
        // finished is awaitingDecision, and the in-file comment already
        // said the intent was to celebrate it ONCE, so a seen key makes
        // that true. The block story route and share artefact are
        // untouched.
        if (wk.mesocycleId && wk.awaitingDecision) {
          const seenKey = `@volyume_block_finished_seen_${wk.mesocycleId}`;
          const seen = await AsyncStorage.getItem(seenKey).catch(() => null);
          if (cancelled) return;
          if (!seen) {
            await AsyncStorage.setItem(seenKey, 'true').catch(() => {});
            if (cancelled) return;
            setBlockStory({ mesocycleId: wk.mesocycleId, name: wk.mesoName });
          }
        }
      } catch (_e) {}
    })();
    return () => { cancelled = true; };
  }, [readOnly, user?.id]);

  useEffect(() => {
    // Campaign 1 P0-7 D7: the engine only runs on a RATED session. The
    // untouched form's defaults used to land exactly on under_stimulus
    // (+2 sets) and were persisted as an adaptation event - a volume
    // increase recommended from feedback the user never gave.
    if (!feedbackTouched) {
      setAdaptiveDecisions({});
      return;
    }
    // Map feedback to adaptive engine scales per muscle, then run adaptive engine
    // soreness24hBefore: 1=fresh→2, 2=mild→3, 3=sore→4 (now sourced pre-workout)
    // sessionDifficulty: 1=veryEasy→1(exceeded), 2=easy→1, 3=moderate→2(met), 4=hard→3(struggled), 5=brutal→4(failed)
    // (in a 1-rep-in-reserve week: hard→2(met), brutal→3(struggled); see sessionPerformanceGrade)
    // overallPump: 1=none→1, 2=mild→2, 3=good→4
    // jointDiscomfort: 0=none→0, 1=slight→1, 2=moderate→2, 3=significant→3
    // Campaign 1 review blocker 1: unanswered maps to NULL, never to a
    // default rating - the engine holds on missing required signals.
    const soreness = preWorkoutReadiness.soreness24hBefore == null
      ? null
      : ([0, 2, 3, 4][preWorkoutReadiness.soreness24hBefore - 1] ?? null);
    // T6 (elite coaching standards round one): in a block week that asks for one
    // rep in reserve or closer, an honest "Hard" is the prescribed effort, so the
    // derived grade comes from sessionPerformanceGrade (Hard = met, Brutal =
    // struggled there; unchanged in every other week). The stored rating is not touched.
    const performance = realFieldsRef.current.has('sessionDifficulty')
      ? sessionPerformanceGrade(feedback.sessionDifficulty, mesoWeek?.rirTarget ?? null, !!mesoWeek?.isDeload)
      : null;
    const pump = realFieldsRef.current.has('overallPump')
      ? ([1, 1, 2, 4][feedback.overallPump - 1] ?? null)
      : null;
    const joint = realFieldsRef.current.has('jointDiscomfort')
      ? (feedback.jointDiscomfort ?? 0)
      : 0;

    // Build per-muscle feedback using the weekly volume
    const muscleFeedback = {};
    for (const [muscle, volData] of Object.entries(weeklyVolume)) {
      // The adaptive session engine reads the resolved landmark table as its
      // inputs; it is not a verdict, so it keeps the table (D219 lane A5 moved
      // only the judging surfaces onto the band function).
      const { mev = 6, mav = 14, mrv = 22 } = landmarkResolution?.table?.[muscle] || VOLUME_LANDMARKS[muscle] || {};
      muscleFeedback[muscle] = {
        soreness,
        performance,
        pump,
        joint,
        currentSets: volData.workingSets,
        mev,
        mav,
        mrv,
      };
    }
    const decisions = runAdaptiveEngine(muscleFeedback);
    setAdaptiveDecisions(decisions);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [feedback, weeklyVolume, preWorkoutReadiness, feedbackTouched, mesoWeek]);

  useEffect(() => {
    if (!workoutId || readOnly) return;
    // Campaign 1 P0-7 D9: write ONLY what the user touched. The old
    // unconditional payload stamped the default ratings onto the row on
    // mount, turning "unanswered" into explicit negative evidence
    // (joint_discomfort = 0 etc.). updateWorkout is a preserving partial
    // writer, so undefined fields are left alone.
    if (feedbackDirtyRef.current.size === 0 && !notesDirtyRef.current) return;
    if (feedbackDebounceRef.current) clearTimeout(feedbackDebounceRef.current);
    feedbackDebounceRef.current = setTimeout(async () => {
      try {
        const patch = {};
        for (const field of feedbackDirtyRef.current) patch[field] = feedback[field];
        // COMP-008: soreness_24h_before is written pre-session by
        // createWorkout; the summary no longer rates or writes it, so it
        // must not be sent here or it would clobber the pre-workout value.
        if (notesDirtyRef.current) patch.notes = notes || null;
        await updateWorkout(workoutId, patch);
      } catch (_e) {}
    }, 1000);
    return () => {
      if (feedbackDebounceRef.current) clearTimeout(feedbackDebounceRef.current);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [feedback, notes]);

  async function loadVolumeAndHistory() {
    if (!user?.id) return;
    // O16 (comprehension-trust audit 2026-08-06): "This week's volume" used a
    // rolling trailing-7-days window from the moment of viewing; every other
    // weekly surface (and this screen's own sleep check-in write) anchors to
    // the Monday-start local week. Anchored to the SESSION's week, bounded
    // both ends, so a history reopen shows that week's totals rather than a
    // window trailing from today.
    // C5: the end is the next local Monday (calendar arithmetic), not start
    // plus 7 x 24 h, which lands an hour off in the two DST weeks a year.
    const sessionWeekStart = localWeekStartMs(workoutDayMs({ startedAt, endedAt }));
    const sessionWeekEnd = localWeekEndMs(sessionWeekStart);
    // D218 (founder order 2026-10-03, audit F-1, F-3): the shared exercise
    // lookup, unfiltered (a soft-deleted custom exercise still credits its
    // muscles, as the volume trend and Recovery already count it),
    // survivor-aware, and each set's own name snapshot as the fallback. The
    // filtered library dropped such sets from this card and skipped the
    // exercise from the history list below.
    const [allSets, lookup, allWorkouts] = await Promise.all([
      getCompletedWorkoutSets(user.id),
      getExerciseLookup().catch(() => null),
      getAllWorkouts(user.id),
    ]);
    const resolved = await getEffectiveLandmarks(user.id).catch(() => null);
    setLandmarkResolution(resolved);
    setPlanRoles(await getPlanRoles(user.id));
    const recentSets = allSets.filter(s => s.createdAt >= sessionWeekStart && s.createdAt < sessionWeekEnd);
    const exerciseMap = lookup ?? {};
    const volume = calculateWeeklyVolume(recentSets, exerciseMap);
    setWeeklyVolume(volume);
    // D218 (audit F-21): this workout's own working sets that the card cannot
    // credit to a muscle, by reason (an explosive set; an exercise with no
    // muscle group chosen; an exercise this device does not have). With no
    // lookup it is null and the card says nothing about them, rather than
    // calling every set uncredited (src/lib/sessionReport.js).
    if (workoutId) setUncreditedSets(uncreditedSessionSets(allSets, workoutId, lookup));
    // Final pass S4 (certification 2026-09-05, same law as F-12): the volume
    // read drops explosive (ballistic) sets, so a muscle trained partly
    // through swings must not be told to add sets for work it has done.
    // The excluded read is the same inputs, counting only what was dropped.
    setExcludedVolume(calculateExcludedWeeklyVolume(recentSets, exerciseMap));

    // C5-P16-01 (D96): is this week finished, or still in progress?
    //
    // The window above is correct and deliberate (the session's own week to
    // date), but one session's sets were then judged against a FULL week's
    // landmarks, so after session 1 of a 4-session week every muscle read
    // "Below target · below the minimum for growth" and the explanation
    // told the user to add sets next week -- sets their plan already covers
    // on Wednesday and Friday. The card contradicted the app's own
    // prescription at the most trust-sensitive moment in the product.
    // The badge and its colour are unchanged; only the explanation waits
    // until the week can actually be judged.
    const sessionsThisWeek = allWorkouts.filter(w => w.isCompleted
      && workoutDayMs({ startedAt: w.startedAt, endedAt: w.endedAt }) >= sessionWeekStart
      && workoutDayMs({ startedAt: w.startedAt, endedAt: w.endedAt }) < sessionWeekEnd).length;
    let plannedSessions = null;
    try {
      const plan = await getActivePlan(user.id);
      if (plan?.id) {
        const planRoutines = await getRoutinesForPlan(plan.id);
        if (planRoutines?.length) plannedSessions = planRoutines.length;
      }
    } catch (_e) { /* best-effort: without it the week reads as complete */ }
    const weekOver = Date.now() >= sessionWeekEnd;
    setWeekProgress({
      logged: sessionsThisWeek,
      planned: plannedSessions,
      // In progress only while the week is still running AND the plan says
      // more sessions are due. A read failure or an unplanned session
      // resolves to "complete", which keeps today's behaviour.
      inProgress: !weekOver && plannedSessions != null && sessionsThisWeek < plannedSessions,
    });

    const fourWeeksAgo = Date.now() - 28 * 24 * 60 * 60 * 1000;
    const completed = allWorkouts.filter(w => w.isCompleted && w.startedAt >= fourWeeksAgo);
    setCompletedWorkoutCount(completed.length);

    // The wellbeing read, taken in BOTH modes (LOC-868, F-226). It used to be
    // taken only for the live summary, so `calmSuppressed` was never set on a
    // past session and its comparison with the 4-week average, now drawn,
    // would have reached a person in calm mode or with an open flag. Calm-mode
    // / open-ED flag suppress the comparison and, on the live summary, the
    // first-session line, the milestone and the share offer. When suppressed we
    // skip the milestone claim entirely, so a rung crossed during a wellbeing
    // hold is caught and shown later rather than silently consumed.
    let calm = false;
    let edFlag = null;
    try {
      // Fail CLOSED: read the raw wellbeing flag rather than the memoised
      // getWellbeingMode() helper (which swallows storage errors down to
      // 'unspecified'). A genuine read failure here must suppress, not
      // silently fall through to an unsuppressed surface.
      const [mode, flag] = await Promise.all([
        AsyncStorage.getItem(WELLBEING_KEY).then((v) => v || 'unspecified').catch(() => 'read_failed'),
        user?.id ? getOpenEdPatternFlag(user.id).catch(() => 'read_failed') : Promise.resolve(null),
      ]);
      calm = isCalm(mode) || mode === 'read_failed';
      edFlag = flag;
    } catch (_) {
      // A read that cannot even be started is a read that failed: withhold.
      calm = true;
    }
    if (raisedAnyRef.current) calm = true; // withheld, and no milestone claimed, as under calm mode or a flag
    const suppressed = calm || !!edFlag;
    setFlagOpen(!!edFlag); // 'read_failed' counts as open
    setCalmSuppressed(suppressed);
    setCalmKnown(true);

    // COMP-013 + D1: the first-session line and the early-win milestone ladder
    // share that read. Live summary only (never the read-only history
    // view). The just-finished workout is already marked complete by the time
    // this runs, so it is counted here.
    if (!readOnly) {
      const completedWorkouts = allWorkouts.filter(w => w.isCompleted);
      const totalCompleted = completedWorkouts.length;
      // Communities revamp phase 3 (Q2): eligibility only, not the
      // decision to show -- that also needs the device-recorded seen
      // flag and a Community profile, both read async in their own
      // effect below.
      // L20 (D221): the very first summary shows the share strip only;
      // this day-level offer comes from the second completed session on
      // (still once only, via the device-recorded seen flag).
      setShareOfferEligible(totalCompleted >= 2 && !suppressed);

      // COMP-013: first completed session ever → the calibrated acknowledgement.
      if (totalCompleted === 1) {
        setFirstSessionLine(suppressed ? null : 'Your first workout is done, and that is the hard part over.');
      }

      // D1: claim the early-win milestone for this session. Skipped on the very
      // first session (COMP-013 owns that beat) and whenever suppressed. PRs are
      // owned by PRCelebration, so everHitPR is held false here, first_pr never
      // fires a second celebration on top of the PR burst.
      if (!suppressed && totalCompleted > 1 && user?.id) {
        try {
          const sessionDaysMs = completedWorkouts
            .map(w => w.startedAt)
            .filter(Number.isFinite);
          const shown = await claimMilestones(user.id, {
            sessionCount: totalCompleted,
            sessionDaysMs,
            everHitPR: false,
          });
          if (shown) {
            setMilestone(shown);
            // D2 (design audit 03 win #4): scale the payoff to the rung. The
            // big rungs (50/100 sessions) earn the gold particle burst and the
            // celebration haptic ladder; the earlier rungs keep the quiet
            // tick. Same calm/ED suppression as the card (this branch), and
            // the burst itself renders nothing under reduce-motion.
            if (shown.key === 'sessions_50' || shown.key === 'sessions_100') {
              setMilestoneBurst(true);
              hapticMilestone();
            } else {
              hapticSelection();
            }
          }
        } catch (_) {}
      }
    }

    // A readOnly (history) view's sets load on their own, from the effect that
    // calls this function (LOC-868 review, F-234).
  }

  // A past session's sets, their exercises, and the records the workout set.
  // LOC-868 (F-234): this is its own function so a failed read can say so and
  // be tried again; the failure used to be swallowed by an empty catch, and a
  // session whose read failed looked like one with nothing in it.
  async function loadPastSets(knownLookup = null) {
    if (!readOnly || !workoutId) return;
    setPastSetsState('loading');
    try {
      const lookup = knownLookup ?? await getExerciseLookup().catch(() => null);
      const wSets = await getWorkoutSetsForWorkout(workoutId);
      // D218 (founder order 2026-10-03, audit F-1, F-10): every exercise
      // with a logged set is listed, named through the shared lookup (row,
      // then the set's own name snapshot, then "Exercise"), never skipped;
      // this skipped any exercise the filtered library could not resolve
      // while the tiles above still counted its sets. Each set carries its
      // evidence class and exercise type, so the share image's lift options
      // leave explosive, distance and duration sets out, as at the finish.
      const exerciseById = Object.fromEntries(lookup?.byId ?? []);
      const seen = [];
      for (const s of wSets) {
        if (!seen.includes(s.exerciseId)) seen.push(s.exerciseId);
      }
      const grouped = groupSessionExercises(wSets, lookup ?? exerciseById).map((g) => ({
        exerciseId: g.exerciseId,
        name: g.name,
        exerciseType: g.exerciseType,
        loggedSets: g.loggedSets,
      }));
      setReadOnlyExerciseData(grouped);
      setPastSetsState('ready');

      // The workout's own records, for its share image and now for the screen
      // (historyPRs above): each exercise's sets from before this workout, the
      // bar the logger judged against. Anything logged from this workout's
      // first set on belongs to it or to a later workout. Best effort: a failed
      // read means no records, never a broken summary.
      try {
        const firstLogged = Math.min(...wSets.map((s) => Number(s.createdAt ?? s.created_at)).filter((n) => n > 0));
        const cutoff = Number.isFinite(firstLogged) ? firstLogged : (Number(startedAt) || 0);
        const priorSetsByExercise = {};
        for (const exId of seen) {
          // eslint-disable-next-line no-await-in-loop
          const rows = await getAllCompletedSetsForExercise(exId, workoutId);
          priorSetsByExercise[exId] = cutoff > 0
            ? (rows || []).filter((r) => Number(r.createdAt ?? r.created_at) < cutoff)
            : [];
        }
        setHistoryPRs(pastWorkoutPRs({
          sets: wSets, priorSetsByExercise, exerciseById: lookup ?? exerciseById, units: units === 'lbs' ? 'lbs' : 'kg', date: startedAt ?? endedAt ?? null,
        }));
      } catch (e) {
        logError('WorkoutSummary.historyPRs', e);
      }
      setRecordsRead(true);
    } catch (e) {
      logError('WorkoutSummary.pastSets', e, { workoutId });
      setPastSetsState('error');
    }
  }

  // LOC-868 review: every entry point to the finish write chain (the footer
  // Done and the header back) goes through this one latch, so a double tap, or
  // Done then back, cannot write the adaptation events, the session count and
  // the sync a second time. It stays latched once the screen is leaving and is
  // released only when a save failed and the person can try again.
  const doneInFlightRef = useRef(false);
  // LOC-1024 review (F-405): Repeat on a session that still has something to save runs the SAME save as Done and
  // only then starts the repeat, so a note, the ratings, the adaptation events and the sync are never lost. Once
  // that save has gone through, a later Done only leaves (the writes must not run twice).
  const savedForRepeatRef = useRef(false);
  // B2: set once the save has gone through and the screen is on its way out, so the beforeRemove handler below lets that
  // removal pass instead of saving a second time.
  const leaveAllowedRef = useRef(false);
  async function handleDone() {
    if (savedForRepeatRef.current) { leaveAllowedRef.current = true; navigation.popToTop(); return; }
    if (doneInFlightRef.current) return;
    doneInFlightRef.current = true;
    let stay = true;
    try {
      stay = (await finishAndLeave()) === 'retry';
    } finally {
      if (stay) doneInFlightRef.current = false;
    }
  }

  // B2: Done and the header back run the finish chain (the "next time" note, the ratings, the adaptation events, the
  // sync, the review count). Android's hardware back, iOS's swipe-back and any other navigation that removes this screen
  // used to skip it, and a typed note was lost in silence. Every removal of a live summary now runs the SAME chain once
  // (the latch above makes it idempotent), then carries on with the removal it interrupted. The chain itself is not
  // changed. A failed save keeps the person here with the existing error card, exactly as Done does.
  const finishAndLeaveRef = useRef(null);
  finishAndLeaveRef.current = finishAndLeave;
  useEffect(() => {
    if (typeof navigation?.addListener !== 'function') return undefined;
    return navigation.addListener('beforeRemove', (e) => {
      if (!workoutId) return;
      if (readOnly && !allowRating) return; // a plain history view has nothing to save
      if (leaveAllowedRef.current || savedForRepeatRef.current) return;
      e.preventDefault();
      if (doneInFlightRef.current) return; // a save is already running and will leave when it is done
      doneInFlightRef.current = true;
      const action = e.data.action;
      finishAndLeaveRef.current(() => {
        leaveAllowedRef.current = true;
        navigation.dispatch(action);
      }).then((outcome) => {
        if (outcome === 'retry') doneInFlightRef.current = false;
      }).catch(() => { doneInFlightRef.current = false; });
    });
  }, [navigation, workoutId, readOnly, allowRating]);

  async function handleRepeat() {
    const target = { id: workoutId, routineId: routineId ?? null };
    // A plain history view has nothing to save.
    if (readOnly && !allowRating) { sessionOptions.repeat(target); return; }
    if (savedForRepeatRef.current) { sessionOptions.repeat(target); return; }
    if (doneInFlightRef.current) return;
    doneInFlightRef.current = true;
    let stay = true;
    try {
      stay = (await finishAndLeave(() => {
        savedForRepeatRef.current = true;
        sessionOptions.repeat(target);
      })) === 'retry';
    } finally {
      if (stay) doneInFlightRef.current = false;
    }
  }

  async function finishAndLeave(afterSave) {
    // allowRating (D200-2/P3(a) section 3(iv)): a "Rate your last session"
    // reopen. Saves ONLY the touched rating keys through the same
    // updateWorkout call the live path uses below, never a notes key
    // (notes are not loaded in this mode -- see the prefill effect and the
    // rating card above -- so sending one would clobber real notes with
    // null) and never the weekly_checkins sleep write, then closes. A save
    // failure keeps the existing calm toast/error-card pattern and stays on
    // screen, exactly like the live path's own catch block below.
    if (readOnly && allowRating) {
      setSaving(true);
      setSaveError(null);
      if (feedbackDebounceRef.current) clearTimeout(feedbackDebounceRef.current);
      const ratings = {};
      for (const k of ['sessionDifficulty', 'overallPump', 'jointDiscomfort', 'fatigueLevel']) {
        if (realFieldsRef.current.has(k)) ratings[k] = feedback[k];
      }
      try {
        await updateWorkout(workoutId, ratings);
      } catch (e) {
        logError('WorkoutSummaryScreen.saveWorkoutFeedback', e, { workoutId, userId: user?.id });
        setSaving(false);
        setSaveError('Could not save your workout notes and ratings on your device. Try Close again.');
        toast.show('Could not save your workout yet. Try Close again.', { variant: 'error' });
        return 'retry';
      }
      setSaving(false);
      if (afterSave) afterSave(); else { leaveAllowedRef.current = true; navigation.goBack(); }
      return;
    }
    if (readOnly) {
      navigation.goBack();
      return;
    }
    if (!workoutId) { navigation.popToTop(); return; }
    setSaving(true);
    setSaveError(null);
    if (feedbackDebounceRef.current) clearTimeout(feedbackDebounceRef.current);
    try {
      // C5-P17-01 (D96): Close writes ONLY real answers. Campaign 1 P0-7 D9
      // fixed the autosave so untouched defaults never persist; this path
      // slipped through and stamped every skipped rating as "moderate
      // session, no joint discomfort", which the block ledger then counted
      // as genuine evidence. A field not in realFieldsRef (touched this
      // visit or stored from a previous one) is simply not sent - the
      // preserving updateWorkout leaves it NULL, and the engine's unrated-
      // session gate keeps working as designed.
      // COMP-008: soreness_24h_before is written pre-session by createWorkout;
      // never sent here so the post-workout save can't clobber it.
      const ratings = {};
      for (const k of ['sessionDifficulty', 'overallPump', 'jointDiscomfort', 'fatigueLevel']) {
        if (realFieldsRef.current.has(k)) ratings[k] = feedback[k];
      }
      await updateWorkout(workoutId, {
        ...ratings,
        notes: notes || null,
      });
    } catch (e) {
      logError('WorkoutSummaryScreen.saveWorkoutFeedback', e, { workoutId, userId: user?.id });
      setSaving(false);
      setSaveError('Could not save your workout notes and ratings on your device. Try Close again.');
      toast.show('Could not save your workout yet. Try Close again.', { variant: 'error' });
      return 'retry';
    }

    // Contribute this session's sleep-quality rating to the week's recovery
    // record. This is the ONLY field WorkoutSummary writes to weekly_checkins:
    // sleep_quality is read by CoachReview + the recovery-trend insight, and the
    // weekly coach does NOT read it. Everything else this screen used to write
    // either duplicated a weekly-coach input on a conflicting scale (energy,
    // soreness, training_performance) or is sourced better elsewhere (per-session
    // soreness/fatigue live on the workouts row). The save is preserving, so
    // passing only sleepQuality leaves the user's calorie / steps / cardio /
    // training answers for the week untouched.
    //
    // COMP-008: sleep is now captured pre-session and lives on the workout row,
    // so the value comes from preWorkoutReadiness rather than a post-workout
    // rating. Only write when the lifter actually answered it, passing null
    // would clear a sleep value the weekly check-in (or an earlier session)
    // already set this week, since saveWeeklyCheckin treats explicit null as
    // "clear".
    if (user?.id && preWorkoutReadiness.sleepQuality != null) {
      try {
        await saveWeeklyCheckin(user.id, {
          // FF-006: attribute the sleep-quality rating to the workout's own
          // week, not the wall clock at summary-close time. A late or
          // cross-midnight close used to land it in the wrong weekly bucket.
          // localWeekStartMs is the locked-rule, local Monday-anchored helper.
          weekStart: localWeekStartMs(workoutDayMs({ startedAt, endedAt })),
          sleepQuality: preWorkoutReadiness.sleepQuality,
        });
      } catch (e) {
        logError('WorkoutSummaryScreen.saveSleepQuality', e, { workoutId, userId: user?.id });
      }
    }

    // Write adaptation events for engine decisions. These are an
    // in-session record of how each muscle responded (soreness /
    // performance / pump / joint), surfaced in the Engine Log on the Coach tab.
    //
    // The per-session engine no longer writes NEXT-WEEK planned volume.
    // Founder decision 2026-05-28: the weekly coach owns next-week
    // volume (confirm-then-apply on the coach card), so the per-session
    // engine stays in-session only. Letting both write next week's plan
    // double-counted volume. nextWeekSets is still recorded on the
    // adaptation event as a signal, it just no longer mutates the plan.
    try {
      const currentWeek = await getCurrentMesocycleWeek(user?.id);
      if (currentWeek?.id && Object.keys(adaptiveDecisions).length > 0) {
        for (const [muscle, dec] of Object.entries(adaptiveDecisions)) {
          // Campaign 1 review blocker 1: an insufficient-feedback hold is
          // the absence of evidence, not evidence - it is never persisted
          // as an adaptation event.
          if (dec?.reasonCode === 'insufficient_feedback') continue;
          await createAdaptationEvent({
            mesocycleWeekId: currentWeek.id,
            muscle,
            decision: dec.decision,
            delta: dec.delta,
            reasonCode: dec.reasonCode,
            reasonText: dec.reasonText,
            signals: {
              soreness: dec.soreness ?? null,
              performance: dec.performance ?? null,
              pump: dec.pump ?? null,
              joint: dec.joint ?? null,
              currentSets: dec.currentSets,
              nextWeekSets: dec.nextWeekSets,
            },
          });
        }
      }
    } catch (e) {
      logError('WorkoutSummaryScreen.createAdaptationEvents', e, { workoutId, userId: user?.id });
    }

    // Save "next time" note if the user typed one
    if (user?.id && nextTimeNote.trim()) {
      try {
        await saveNextTimeNote(user.id, { routineId: routineId ?? null, note: nextTimeNote.trim() });
      } catch (e) {
        logError('WorkoutSummaryScreen.saveNextTimeNote', e, { workoutId, userId: user?.id });
      }
    }

    // Background sync to Supabase, fire and forget, never blocks navigation
    const supabaseUserId = session?.user?.id;
    if (supabaseUserId && workoutId) {
      syncWorkout(supabaseUserId, workoutId).catch(() => {});
    }

    // Count the completed session and ask for an App Store / Play Store
    // review once the habit gates pass (sessions + days, see storeReview.js).
    incrementSessionCount().then(() => {
      shouldPromptReview().then(should => { if (should) requestReview(); });
    }).catch(() => {});

    setSaving(false);
    if (afterSave) afterSave(); else { leaveAllowedRef.current = true; navigation.popToTop(); }
  }

  function handleShareCard() {
    // WAVE-D-FINDINGS.md IA_DEFECT (:1811, lead ruling item 3): the live
    // path's `exerciseData` route param is never populated for a readOnly
    // (history) open -- WorkoutHistoryScreen's navigate call only supplies
    // `readOnlyExerciseData` (loaded separately, above), which is the SAME
    // shape topSetFromExerciseData expects ([{ name, loggedSets }]), so it
    // is the correct read here rather than a second data load. `detectedPRs`
    // stays at its route-params default ([]) in readOnly; the share takes the
    // workout's own records worked out again (historyPRs) instead. Same
    // fallback pattern already used for the on-screen exercise list (:1369).
    const shareExerciseData = readOnly ? readOnlyExerciseData : exerciseData;
    // The records are sharePRs (worked out once, beside historyPRs); the
    // comparison is the history open's own as well.
    const shareComp = readOnly ? shareComparison : comparison;
    // Top set across the whole session, heaviest non-warmup set drives the
    // "best lift" highlight on the share card.
    const topSet = topSetFromExerciseData(shareExerciseData);

    // Intensity tier, drives the badge on the share card. Heuristic, but
    // gives a "great workout" flavour without needing a full grading system.
    const sets = workingSetCount ?? setCount ?? 0;
    const ton = tonnage || 0;
    const tier = intensityTier(sharePRs.length, ton, sets);

    // Title with the real day name (e.g. "Back + Delts (Width)") when we have
    // it, otherwise the time of day the session started ("Morning workout").
    // Founder order 2026-09-26: exercise names do not appear on the share
    // image at all, so neither a name list nor the old join-of-exercises
    // title is handed over.
    const sessionName = shareCardTitle(routineName, startedAt ?? endedAt);
    const sessionData = {
      sessionName,
      // The session's own day, so a workout shared later from history is
      // dated when it happened rather than on the day it was shared.
      date: startedAt ?? endedAt ?? null,
      duration: durationMinutes ?? null,
      workingSets: sets,
      exerciseCount: exerciseCount || 0,
      tonnage: ton,
      prCount: sharePRs.length,
      topSet,
      // Every lift the athlete can choose as the image's top lift, one per
      // exercise (founder order 2026-09-26: "I want the user to be able to
      // select their Top Lift rather than it just doing one").
      liftOptions: liftOptionsFromExerciseData(shareExerciseData),
      // This workout's sets, for the share screen's Muscles design.
      muscleRows: shareSetRows(shareExerciseData),
      // The optional highlight lines (founder, 2026-09-26 and 2026-09-27):
      // only how this workout compares with its last 4 weeks and with the
      // last session, never the week, the block, a workout count or a
      // first; off unless switched on.
      highlightOptions: shareHighlightOptions({ comparison: shareComp, units: units === 'lbs' ? 'lbs' : 'kg' }),
      intensityTier: tier,
      // R8/M5 (share-card audit 2026-07-27): the session card hard-coded 'kg'
      // for the tonnage hero/stat/top-lift line regardless of the user's
      // chosen gym unit.
      units: units === 'lbs' ? 'lbs' : 'kg',
    };
    const prData = sharePRs.length > 0 ? sharePRs[0] : null;
    // Pass every PR from the session so the share card can let the user choose
    // which one to feature (a session can set several); prData stays as the
    // first for back-compat.
    // `workoutId` rides along for Community entry point 7 only: ShareCard's
    // own card build never reads it (social-discovery blueprint section 1).
    // D229: when a video is chosen for the share (just recorded here, or the
    // summary row's "Use your video on the share") the share screen opens with
    // that video as the background. Same params, plus its id, which
    // handleUseClip parks in a ref (the footer's Share button passes nothing,
    // so it is unchanged).
    const clipId = pendingClipIdRef.current;
    pendingClipIdRef.current = null;
    if (clipId) {
      navigation.navigate('ShareCard', { sessionData, workoutId, prData, prList: sharePRs, clipId });
      return;
    }
    navigation.navigate('ShareCard', { sessionData, workoutId, prData, prList: sharePRs });
  }

  // D229: open the share screen with a chosen video as its background.
  function handleUseClip(clipId) {
    if (!clipId) return;
    pendingClipIdRef.current = clipId;
    handleShareCard();
  }

  // D229: the video camera returns here with `clipId` merged into this route's
  // params (source 'summary'). Clear it at once, so Back from the share screen
  // lands here without opening it again, then open the share screen with the
  // video chosen: the video is on screen there, so the camera shows no toast.
  // A session with no working sets has no Share offer, so none is opened for
  // it; the video is kept with the workout and the house saved-with-Undo toast
  // says so here instead.
  const returnedClipId = route.params?.clipId ?? null;
  const pendingClipIdRef = useRef(null);
  useEffect(() => {
    if (!returnedClipId) return;
    navigation.setParams({ clipId: undefined });
    if (!readOnly && displayWorkingSets > 0) { handleUseClip(returnedClipId); return; }
    // The line follows the person's own keep setting, read before it shows.
    AsyncStorage.getItem(KEEP_DAYS_KEY).catch(() => null).then((raw) => toast.show(savedLine(raw, { place: 'summary' }), {
      variant: 'undo',
      // Addendum 13 (F): "Watch" opens the videos sheet with this one playing.
      secondaryAction: {
        label: CLIP_STRINGS.watch,
        onPress: () => clipFlow.openClips({ playId: returnedClipId }),
      },
      action: {
        label: CLIP_STRINGS.undo,
        onPress: () => {
          deleteClip(returnedClipId)
            .then(() => clipFlow.refreshCount())
            .catch((e) => {
              logError('WorkoutSummary.clipUndo', e, { clipId: returnedClipId });
              toast.show(CLIP_STRINGS.undoFailed, { variant: 'error' });
            });
        },
      },
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [returnedClipId]);

  // CO-3: destination for the quiet "See your progress" link. A PR routes
  // straight to that lift's own trend (the most relevant single number to
  // check right now); otherwise the general lift-progress list, since no
  // single exercise is what the volume verdict is about.
  function handleSeeProgress() {
    if (firstPrWithExercise) {
      openExerciseFromSummary(firstPrWithExercise.exerciseId);
      return;
    }
    openFromSummary('LiftProgress');
  }

  // Back from anything the summary opens returns to the summary. The exercise screen is registered in every stack
  // that holds this one, so it opens in place; any other target opens in place where this stack holds it, and
  // otherwise in its own tab carrying the tab to come back to (useReturnToTab on the target).
  function openExerciseFromSummary(exerciseId) {
    navigation.navigate('WorkoutExerciseDetail', { exerciseId });
  }

  function openFromSummary(screen, params) {
    if (navigation.getState?.()?.routeNames?.includes(screen)) {
      navigation.navigate(screen, params);
      return;
    }
    navigateCrossTab(navigation, 'ProfileTab', screen, { ...params, returnToTab: currentTabName(navigation) });
  }

  // D2 (decision 4b: share artefacts are FREE): a 2-tap share of the early-win
  // milestone, reusing ShareCard's generic milestone layout. No Pro gate.
  function handleShareMilestone() {
    if (!milestone) return;
    navigation.navigate('ShareCard', {
      milestoneData: {
        eyebrow: 'Milestone',
        title: milestone.title,
        heroValue: milestone.heroValue ?? '',
        heroUnit: milestone.heroUnit ?? '',
        caption: milestone.body,
        date: Date.now(),
      },
    });
  }

  // C7: the summary's ONE share entry. Usually it opens the normal share screen at once. When the session also
  // crossed a milestone or finished a block, one question first names what to share, so those two artefacts keep
  // a way in without a button each. Never pre-selects a video (founder 2026-10-17).
  const [shareChoiceVisible, setShareChoiceVisible] = useState(false);
  const shareChoices = [];
  if (milestone || (!readOnly && blockStory && !calmSuppressed)) {
    shareChoices.push({ key: 'workout', icon: 'share-social-outline', label: 'This workout', onPress: handleShareCard });
    if (milestone) shareChoices.push({ key: 'milestone', icon: 'ribbon-outline', label: 'Milestone', sub: milestone.title, onPress: handleShareMilestone });
    if (!readOnly && blockStory && !calmSuppressed) shareChoices.push({ key: 'block', icon: 'calendar-outline', label: 'Block finished', sub: blockStory.name || undefined, onPress: handleShareBlock });
  }
  function handleShareFooter() {
    if (shareChoices.length === 0) { handleShareCard(); return; }
    setShareChoiceVisible(true);
  }

  // D2: share the phase-completion (a block finished) as a free artefact.
  function handleShareBlock() {
    if (!blockStory) return;
    const weeks = mesoWeek?.plannedWeeks;
    navigation.navigate('ShareCard', {
      milestoneData: {
        eyebrow: 'Block finished',
        title: blockStory.name || 'Training block finished',
        heroValue: Number.isFinite(weeks) ? String(weeks) : '',
        heroUnit: Number.isFinite(weeks) ? 'weeks trained' : '',
        caption: 'A full training block completed.',
        date: Date.now(),
      },
    });
  }

  function handleSaveAsTemplate() {
    if (!exerciseData.length) {
      // Compliance pass (remediation 2026-07-11, food design standard section 6
      // / checklist 11): a non-destructive "nothing to do here" guard is a calm
      // toast, not a blocking alert. A blocking confirm stays reserved for
      // genuinely destructive actions (there are none on this screen).
      toast.show('Nothing to save from this workout.', { variant: 'info' });
      return;
    }
    setTemplateName(exerciseNames.slice(0, 2).join(' & ') || 'My Workout');
    setTemplateModalVisible(true);
  }

  async function confirmSaveTemplate() {
    const name = templateName.trim();
    if (!name) return;
    setTemplateModalVisible(false);
    try {
      const { createWorkoutTemplateFromWorkout } = require('../lib/database');
      await createWorkoutTemplateFromWorkout(user.id, name, exerciseData);
      toast.show(`"${name}" saved to Saved workouts`, { variant: 'success' });
    } catch (_) {
      toast.show('Could not save this workout. Try again.', { variant: 'error' });
    }
  }

  // D218 (audit F-21): every muscle the week credits is listed; the card is a
  // list, and the cap of six hid the rest with no note.
  const musclesWorked = Object.keys(weeklyVolume)
    .filter(m => weeklyVolume[m]?.workingSets > 0)
    .sort((a, b) => (weeklyVolume[b]?.workingSets || 0) - (weeklyVolume[a]?.workingSets || 0));
  // Owner ruling 25 Dec 2026: a muscle in the lowest band has no row on the volume card.
  const musclesListed = musclesWorked.filter((m) => isListedGroup(judgeWeek({
    muscle: m, sets: Math.round(weeklyVolume[m].workingSets), role: roleFor(planRoles, m),
  }).group));
  // D218 (audit F-21): what the volume card does not count from this workout,
  // said in the card. Explosive work on a muscle with other sets is already
  // said on that muscle's row; this line covers explosive work on muscles with
  // no row, and sets whose exercise has no muscle group.
  const explosiveOnlyMuscles = Object.keys(excludedVolume || {})
    .filter(m => (excludedVolume[m]?.excludedSets ?? 0) > 0 && !musclesListed.includes(m));
  const volumeNotes = uncreditedSetNotes(uncreditedSets);
  if ((uncreditedSets?.explosive ?? 0) > 0 && explosiveOnlyMuscles.length > 0) {
    volumeNotes.push('Explosive lifts like swings are not counted here.');
  }

  const displayWorkingSets = workingSetCount ?? setCount ?? 0;

  // "Send to AI": there only while the text itself may be built, for this safety state and these sets. Otherwise
  // it is absent, never disabled. It is its own action, so sharing the picture keeps its single tap.
  const feedbackSafety = useSafetyState(user?.id);
  const holdReason = useDeficitHold(navigation);
  const [askFeedbackVisible, setAskFeedbackVisible] = useState(false);
  const canAskFeedback = !!workoutId && !!user?.id
    && feedbackAvailable(feedbackSafety, readOnly ? readOnlyExerciseData : exerciseData);
  const closeAskFeedback = useCallback(() => setAskFeedbackVisible(false), []);
  // Withheld while the sheet is open: it stays closed when the action comes back.
  useEffect(() => { if (!canAskFeedback) setAskFeedbackVisible(false); }, [canAskFeedback]);
  const givenRating = (field) => (realFieldsRef.current.has(field) ? feedback[field] : null);
  // What both sheets read this workout with.
  const feedbackRequest = {
    userId: user?.id,
    workoutId,
    units,
    userProfile,
    bodyWeightUnits,
    // Handed over by the workout just finished; a workout opened later has none and is worked out again.
    openingDecisions: readOnly ? null : params.openingDecisions ?? null,
    ratings: { difficulty: givenRating('sessionDifficulty'), jointDiscomfort: givenRating('jointDiscomfort') },
    records: sharePRs,
  };
  // "Ask your coach": where the text above may be built, on the latest finished workout only, and only once the sheet's own
  // check has passed for this person.
  const { open: canAskCoach, prepared: askCoachFacts } = useAskCoachOpen(
    navigation, canAskFeedback && !holdReason ? { surface: 'summary', userId: user.id, request: feedbackRequest } : null,
  );
  const [askCoachVisible, setAskCoachVisible] = useState(false);
  const closeAskCoach = useCallback(() => setAskCoachVisible(false), []);
  useEffect(() => { if (!canAskCoach) setAskCoachVisible(false); }, [canAskCoach]);
  // The coach's note: the same gate, once the sets are read. Only the latest finished workout may ask for one (noteFacts).
  const coachNote = useCoachText(
    COACH_NOTE_ENABLED && canAskFeedback && !holdReason && sessionReady && (!readOnly || (pastSetsState === 'ready' && recordsRead)),
    { kind: 'note', userId: user?.id, id: workoutId, units, load: () => noteFacts({ request: feedbackRequest }) },
    // No loading state holds the top of this screen, so the note has a place only when memory knows it at first draw.
    // Safety starts unknown, which is not yet a no: only a settled no takes a remembered place away.
    {
      ready: sessionReady,
      holdMs: HOLD_AT_MOST_MS,
      justFinished: !readOnly,
      hasSets: !readOnly && exerciseData.some((e) => e?.loggedSets?.length > 0),
      closed: !COACH_NOTE_ENABLED || !!holdReason || raisedAny
        || (feedbackSafety !== SAFETY_STATE_UNKNOWN && !(readOnly && pastSetsState !== 'ready') && !canAskFeedback),
    },
  );
  // A past session is drawn once, complete: its sets, records, wellbeing read, changes and comparison sit above or among
  // one another, so each one arriving late pushed the rest down. Held on the page's skeleton until they are in, for no
  // longer than the screen waits for anything else, and never again once drawn. The live finish is not held: its
  // controls must be there at once. What had not been read when the page was first drawn (the wait ran out, or the sets
  // failed and are tried again) is left out for this visit rather than put in above what is already on screen.
  const [holdExpired, setHoldExpired] = useState(false);
  const firstDrawRef = useRef(null);
  const comparisonDue = !!routineId && !!user?.id && !!(Number(startedAt) || Date.parse(startedAt));
  const pastSettled = (pastSetsState === 'error' || (pastSetsState === 'ready' && recordsRead))
    && (calmKnown || volumeReadFailed) && constraintRead && (!comparisonDue || shareComparisonRead);
  const holdsPast = readOnly && !!workoutId;
  const holding = holdsPast && !firstDrawRef.current && !holdExpired && !pastSettled;
  if (sessionReady && !holding && !firstDrawRef.current) {
    firstDrawRef.current = {
      comparison: !holdsPast || (calmKnown && (!comparisonDue || shareComparisonRead)),
      records: !holdsPast || recordsRead,
      changes: !holdsPast || constraintRead,
    };
  }
  const drawn = firstDrawRef.current;
  const constraintEffect = drawn?.changes === false ? null : readConstraintEffect;
  useEffect(() => {
    if (!readOnly || !workoutId || !sessionReady) return undefined;
    const timer = setTimeout(() => setHoldExpired(true), DECIDE_WITHIN_MS);
    return () => clearTimeout(timer);
  }, [readOnly, workoutId, sessionReady]);
  // D229: the video row's words, which change with the workout's videos, and
  // (addendum 9) name a PR set's video when one was recorded.
  const clipRowCopy = summaryClipRowCopy(clipFlow.clips, sharePRs);
  // Addendum 15: a video of a PR set is kept by the app, so the keep window
  // never clears the one video most worth keeping. Best effort, once the
  // PRs and the videos are both known; the store ignores a repeat.
  useEffect(() => {
    if (!user?.id || !workoutId || readOnly || !clipFlow.clips?.length || !sharePRs?.length) return;
    // eslint-disable-next-line global-require
    require('../lib/clips/store').keepClipsForPRs(user.id, workoutId, sharePRs).catch(() => {
      // Logged in the store; a miss here only means the video follows the rule.
    });
  }, [user?.id, workoutId, readOnly, clipFlow.clips, sharePRs]);
  // CO-3 (cohesion audit 2026-07-09, docs/ux-world-class-audit-2026-07-09/
  // cohesion-01-flow-language.md): quiet onward links so workout completion
  // gestures at the rest of the app instead of dead-ending. Live path only,
  // readOnly is a history view where neither signal below is meaningful.
  //
  // Progress: only when this session set a PR (link straight to that lift's
  // own trend) or logged meaningful volume against the 4-week baseline (the
  // 'best'/'up' comparison verdict already computed above for the hero
  // card). Training-only, never a weight/body/intake reference.
  const firstPrWithExercise = detectedPRs.find(pr => pr?.exerciseId) || null;
  const showProgressLink = !readOnly
    && (!!firstPrWithExercise || comparison?.verdict === 'best' || comparison?.verdict === 'up');
  // V-017: whether the "Your block" panel is drawn (it then carries the progress link as its last row).
  const blockShown = !readOnly && !calmSuppressed && mesoWeek?.plannedWeeks >= 2;
  // Design round 2 (2026-12-19, W-005): the label is the one phrase and the lift is its detail line, so the lift's name
  // never wraps an orphan word under the label at 360.
  const progressLinkLabel = 'See your progress';
  const progressLinkDetail = firstPrWithExercise
    ? (firstPrWithExercise.exerciseName || firstPrWithExercise.exercise || 'that lift')
    : undefined;

  // Coach: only when there is a genuinely relevant state to point at, never
  // a generic upsell.
  // Paused coaching stays quiet here as on the tab bar dot (D237 addendum): no door to a change the user asked not to see.
  const showCoachLink = !readOnly && hasUnseenCoachChange && !coachingPaused;

  // Photos LOOP-3 (D4): the competence-event id the photo invitation dedupes on.
  // COMPETENCE ONLY — a claimed session/consistency milestone (its stable rung
  // key), else a new PB this session (keyed per workout so it fires at most once
  // per session). Never a weigh-in, bodyweight, body-composition or appearance
  // event. Null on the read-only history view and when no competence win fired,
  // so ProgressPhotoPrompt renders nothing. The prompt re-gates on suppression /
  // opt-out / frequency itself.
  const photoPromptMilestoneId = readOnly || raisedAny
    ? null
    : milestone?.key
      ? `milestone:${milestone.key}`
      : detectedPRs.length > 0
        ? `pb:${workoutId}`
        : null;

  // F-453 / F-454: the summary has ONE prompt slot (src/lib/summaryPromptSlot.js, L17). A photo invitation
  // that is showing, or has not yet been told it will not, holds the Community offer back; the offer is
  // not marked seen by waiting, so it returns on the next summary that qualifies. The Goal lock, the
  // Wellbeing check and Beat UK are not prompts and are not decided here.
  // Under calm mode or an open flag the photo invitation never draws and never answers (ProgressPhotoPrompt stays
  // silent), so a suppressed summary must not let it hold the slot: the same calm/ED read that gates the share strip.
  const photoInviteWaiting = !!photoPromptMilestoneId && !(calmKnown && calmSuppressed) && photoPromptShown !== false;
  const promptSlot = resolveSummaryPromptSlot({
    photoMilestone: photoInviteWaiting,
    shareDaysOffer: !readOnly && showShareOffer,
  });

  // The records this screen draws: the finish flow's own list on the live path,
  // the workout's records worked out again on a past session (sharePRs, one
  // per lift). LOC-868 (F-226): both are rows now, the past session's no longer
  // only an input of its share image.
  const unitLabel = units === 'lbs' ? 'lbs' : 'kg';
  const recordRows = drawn?.records === false ? [] : personalBestRows(sharePRs, unitLabel);

  // Founder ruling 2026-08-23, after "it's oddly saying I only had 1 PR
  // when I had about 10". sharePRs is bestPRPerExercise's output, so it
  // has always been one entry per LIFT, not one per record: working up
  // through three new bests on the same lift is one entry. Read as "1 new
  // PR" that flatly contradicted the three celebrations the session had
  // just given. The founder's call was to keep the list at one per lift
  // and say what the number actually counts. With rows (one per lift, each
  // naming its lift) the count is stated only when there is more than one;
  // a single lift is named by its own row.
  const prCountLine = sharePRs.length > 1 ? `New bests on ${sharePRs.length} lifts` : null;

  // The 4-week comparison. The live finish keeps what it always did: the
  // established verdicts show, and the 'first' line is withheld under calm mode
  // or an open flag. A past session is stricter (register F-226: suppressed
  // under calm mode or the ED flag): the whole line waits for the wellbeing
  // read to settle and is withheld when it found calm mode, an open flag, or
  // could not be read, since that session has no first-time beat to protect
  // and the line is only a comparison of training volume with its own past.
  // A concerning Wellbeing check score, or a flag (just raised, or open from an earlier launch), withholds every verdict on the live finish too (founder
  // ruling 24 Dec 2026); calm mode alone keeps what it always had.
  const comparisonLine = readOnly
    ? (calmKnown && !calmSuppressed && drawn?.comparison !== false ? comparisonCopy(shareComparison, { past: true }) : null)
    : (raisedAny || !calmKnown || flagOpen ? null : comparisonCopy(comparison, { calmSuppressed }));

  // Founder order 2026-09-22: what the Community share strip under the
  // hero says (see the render comment there). Null until the auto-share
  // attempt has settled and the device knows whether this account has a
  // Community profile. Factual states only (founder order 2026-10-17): no
  // invitation and no post action; posting is the share screen's job.
  const openCompose = (params) => { hapticSelection(); navigation.navigate('CommunityCompose', params); };
  const shareStripState = (() => {
    if (autoSessionPost) {
      return {
        title: 'Shared to Community',
        sub: sessionsSharingSentence(true, ambientOutcome?.sessionAudience ?? 'followers'),
        action: {
          title: 'Add a note',
          a11y: 'Add a note to this workout',
          onPress: () => openCompose({ postId: autoSessionPost.id, kind: 'session', payload: autoSessionPost.payload }),
        },
        link: null,
      };
    }
    if (!ambientOutcome || communityMember == null) return null;
    if (ambientOutcome.queued > 0) {
      return {
        title: 'Shares to Community when you are back online',
        sub: `It goes up on its own. Nothing to redo. ${sessionsSharingSentence(true, ambientOutcome.sessionAudience ?? 'followers')}`,
        action: null,
        link: null,
      };
    }
    // D194 addendum 2: said plainly, never dressed as an invitation. The
    // automatic post was tried and the profile's own setting refused it.
    if (ambientOutcome.sessionRefused === 'not_allowed') {
      return {
        title: 'Not shared to Community',
        sub: 'Your Community sharing settings did not allow this workout, so it was not posted.',
        action: null,
        link: {
          title: 'Check sharing settings',
          a11y: 'Open your Community sharing settings',
          onPress: () => navigateCrossTab(navigation, 'CommunityTab', 'CommunityTrainingProfile'),
        },
      };
    }
    // Nothing else is said here: posting a session to Community happens only
    // from the share screen (founder order 2026-10-17).
    return null;
  })();

  // LOC-868 (piece 11): the title and eyebrow. A fresh finish is titled
  // "Workout complete" under its routine's name; a past session is titled by
  // its own name and dated, with no success tick (F-227).
  // History sends the title its row shows (`sessionTitle`); other doors keep the routine's name or the time of day.
  const headerTitle = readOnly ? (route.params?.sessionTitle || pastSessionTitle(routineName, startedAt ?? endedAt)) : 'Workout complete';
  // A member whose finished workout was not posted on its own is told, in one quiet line, who a post of it would reach.
  const audienceLine = communityMember && ['sharing_off', 'not_confirmed'].includes(ambientOutcome?.skipped)
    ? postAudienceLine(ambientOutcome)
    : null;
  const eyebrowText = readOnly ? sessionDateText({ startedAt, endedAt }) : routineName;
  const sessionState = needsSessionLoad && !sessionReady ? sessionLoadState : null;

  // Every card on this page is the kit's one grey panel; rows are hairlines.
  const chevronColor = t.colors.textMuted;

  function renderStats() {
    return (
      // Design audit r8 V-017: the four result figures are one filled panel like the sections under them.
      <View style={[styles.stats, { backgroundColor: t.colors.surface, borderRadius: redesignTokens.round.panel, borderWidth: redesignTokens.color.panelEdgeWidth, borderColor: redesignTokens.color.panelEdge, padding: spacing.lg }]}>
        <View style={stackStats ? styles.statsStacked : styles.statsRow}>
          <StatBox
            // WAVE-A-FINDINGS.md UNIT_DEFECT (:1220-1226): hard-coded 'kg'
            // regardless of the store's units, mislabelling an lbs user's
            // total. Matches the already-fixed ShareCard sibling (R8/M5,
            // :936: `units === 'lbs' ? 'lbs' : 'kg'`).
            value={loadTotal(tonnage || 0, units === 'lbs' ? 'lbs' : 'kg')}
            label="Total weight lifted"
            tooltip={'Sets × reps × weight, added together. It is a rough guide to how much work you did, and more is not always better.'}
            still={readOnly} animateOrder={0}
            stacked={stackStats}
          />
          <StatBox value={workoutMinutes(durationMinutes) ?? '-'} label="Time" still={readOnly} animateOrder={1} stacked={stackStats} />
        </View>
        <View style={stackStats ? styles.statsStacked : styles.statsRow}>
          <StatBox
            value={String(displayWorkingSets)}
            label={displayWorkingSets === 1 ? 'Set' : 'Sets'}
            // D218 (audit F-17): the rule this tile applies. It used to call
            // itself "the sets counted in your weekly totals", but those
            // totals leave explosive lifts out and this tile does not.
            tooltip={'Every set you logged in this workout except warm-ups, however it felt. The weekly muscle totals leave out explosive lifts like swings.'}
            still={readOnly} animateOrder={2}
            stacked={stackStats}
          />
          <StatBox value={String(exerciseCount || 0)} label={exerciseCount === 1 ? 'Exercise' : 'Exercises'} still={readOnly} animateOrder={3} stacked={stackStats} />
        </View>
      </View>
    );
  }

  return (
    // R2-5 (remediation 2026-07-11, founder device walk build 2684): edges is
    // ['top'] only, NOT ['top', 'bottom']. This screen always renders INSIDE a
    // tab stack (HomeStack / ProgressStack) with VolyumeTabBar below it, and
    // that band already owns the system bottom inset (it pads by insets.bottom;
    // VolyumeTabBar.js, content-hugging since 2026-07-12). Claiming 'bottom'
    // here made
    // the SafeAreaView add the inset a SECOND time as padding under the sticky
    // footer, which is the ~70dp dead band the founder photographed between the
    // Close/Share footer and the tab bar. Exactly one component owns each system
    // inset: the tab band owns bottom on this screen, so the screen must not.
    // (The inverse case, ActiveWorkout, where the band HIDES, is the one that
    // owns its own bottom inset - bottomBarInset.guard.test.js pins both sides.)
    // The inset is read from the provider, not measured by a native SafeAreaView: that one measures where the view is,
    // and drew a frame with no top inset while the screen was still sliding in (emulator, 25 Dec 2026).
    <View style={[styles.safe, live.safe, { paddingTop: insets.top }]}>
      <PageSideContext.Provider value={pageSide}>
        <ScreenHeader
          variant="stack"
          title={headerTitle}
          onBack={handleDone}
          right={readOnly && workoutId && sessionReady ? (
            // Design audit 2026-12-19 (#66): the kit's header action (glyph and word), not bare header text.
            <HeaderAction
              ink
              flushEnd
              icon="ellipsis-horizontal"
              label="Options"
              accessibilityLabel={`Options for ${headerTitle}`}
              onPress={() => sessionOptions.openOptions({ id: workoutId, routineId: routineId ?? null, routineName })}
            />
          ) : undefined}
        />
      </PageSideContext.Provider>
      {sessionState ? (
        <View style={[styles.content, live.content]}>
          {sessionState === 'idle' ? <SkeletonPage /> : null}
          {sessionState === 'failed' ? (
            <EmptyState
              title="Could not load this workout"
              text="Your workouts are saved on this phone. Try again in a moment."
              actionLabel="Try again"
              onAction={() => setSessionLoadTick((n) => n + 1)}
            />
          ) : null}
          {sessionState === 'missing' ? (
            <EmptyState
              title="Could not find this workout"
              text="It is not saved on this phone, so there is nothing to show."
            />
          ) : null}
        </View>
      ) : (
      <>
      <KeyboardGestureArea interpolator="ios" style={styles.flex}>
      <KeyboardAwareScrollView
        // R2-6 (remediation 2026-07-11): the scroll content's bottom padding is
        // its OWN rhythm (styles.content -> paddingBottom: spacing.xxxl), NOT a
        // footer-height clearance. The sticky footer is a normal-flow SIBLING
        // below this scroll (SafeAreaView -> KeyboardGestureArea{scroll} ->
        // footer), so the scroll never renders UNDER the footer and needs no
        // overlay clearance. The old Math.max(spacing.xxxl, footerHeight + lg)
        // double-reserved that phantom overlay, leaving ~85-100dp of dead space
        // above the buttons at the end of the scroll. KeyboardAwareScrollView
        // manages the keyboard inset itself (bottomOffset), and the footer,
        // being a sibling, can never cover a focused notes field - so the
        // footerHeight measurement plumbing is gone entirely.
        contentContainerStyle={[styles.content, live.content]}
        bottomOffset={24}
        keyboardShouldPersistTaps="handled"
      >
        {holding ? <SkeletonPage /> : (
        <>
        <View style={styles.intro}>
          {eyebrowText ? <SectionLabel>{eyebrowText}</SectionLabel> : null}
          {!readOnly ? <Type role="subject">Nice work</Type> : null}
          {firstSessionLine ? <Type role="sub" tone="muted" paragraph>{firstSessionLine}</Type> : null}
        </View>

        {/* The coach's note (25 Dec 2026): words only, held at six lines only while it is awaited. */}
        <CoachWords {...coachNote} lines={6} testID="summary-coach-note" />

        {/* D3 (design audit 03) and F-213: the total weight lifted leads the
            screen, then how long, how many sets and exercises; the record
            follows at once. The old amber milestone card above it, and the
            banner-weight cards between, are quiet rows below. */}
        {renderStats()}

        {/* 4-week comparison verdict. Renders once we have a prior session to
            compare against, or (live finish only) the 'first' verdict: a
            session with nothing to compare against still deserves an honest
            line about what was saved, rather than silence. The 'first' line
            is withheld under calm mode / an open ED flag, exactly like
            firstSessionLine. A past session draws its own comparison only past
            that same read, never before it has settled (F-226). */}
        {comparisonLine ? (
          <Card style={styles.comparison} accessible accessibilityLabel={`${comparisonLine.headline}. ${comparisonLine.sub}`}>
            {/* Design audit 2026-12-19 (#62): the same glyph size and gap as the milestone and photo panels, so the
                text of adjacent panels starts on one edge. */}
            <Icon name={comparisonLine.icon} role="row" color={chevronColor} />
            <View style={styles.flex1}>
              <Type role="labelStrong">{comparisonLine.headline}</Type>
              <Type role="detail" tone="muted">{comparisonLine.sub}</Type>
            </View>
          </Card>
        ) : null}

        {recordRows.length > 0 ? (
          <RevealSection delay={1340}>
            <View style={styles.section}>
              <View style={styles.sectionHead}>
                <SectionLabel variant="title" heading>Personal bests</SectionLabel>
                {/* C5-P34-02 (D96): this is where a novice meets the term for
                    the first time (the in-session celebration labels are plain
                    English and stay that way). GLOSSARY.pr was authored for
                    exactly this and had one consumer, a screen only reachable
                    after a whole block has finished. Same tooltip primitive and
                    same string as BlockReflectionScreen; no new copy and no
                    PR-maths change. */}
                <InfoTooltip text={GLOSSARY.pr} />
              </View>
              {prCountLine ? <Type role="detail" tone="muted">{prCountLine}</Type> : null}
              <Card>
                {recordRows.map((row, i) => (
                  <SummaryRow
                    key={row.key}
                    first={i === 0}
                    label={row.name}
                    detail={row.detail}
                    onPress={row.exerciseId
                      ? () => openExerciseFromSummary(row.exerciseId)
                      : undefined}
                  />
                ))}
              </Card>
            </View>
          </RevealSection>
        ) : null}

        {/* D1 (int-04 F1): the early-win milestone, the celebratory beat for a
            beginner crossing first week / 5 / 10 / 25 / 50 / 100 sessions.
            Only rendered on the rare session a rung is crossed (and never
            under calm/ED). Calm in tone, a quiet panel with one text action,
            not a coloured card at the top. */}
        {milestone ? (
          <RevealSection delay={120}>
            <Card style={styles.panel}>
              <View style={styles.panelHead}>
                <Icon name={milestone.icon} role="row" color={chevronColor} />
                <View style={styles.flex1}>
                  <Type role="labelStrong">{milestone.title}</Type>
                  <Type role="sub" tone="muted" paragraph>{milestone.body}</Type>
                </View>
              </View>
              {/* C7: the milestone is shared from the footer's one Share button, which offers it. */}
            </Card>
          </RevealSection>
        ) : null}

        {/* Founder order 2026-09-22 ("we can't have story sharing hidden all
            the way down the screen as an optional; we need more
            encouragement"): the Community share surface sits here, right
            under the session's headline numbers, on every live summary that
            is not under calm mode or an open ED flag. What it says follows
            what actually happened to this session:
              - shared by "Share what I did" (on by default since this
                order): a plain confirmation and "Add a note";
              - queued offline: says so, and offers no second button, since
                a manual post now would duplicate the queued one when it
                flushes;
              - a refused attempt: said plainly, with the route to the settings.
            Under suppression nothing appears: the gate exists so a flagged
            person is never pressed to share. The "Add a note" action is the
            summary's one Community text action (decision D6: the approved
            frame's "Post to Community" maps to it; posting itself stays
            automatic). It sits on this row, beside the confirmation it belongs
            to, rather than in the sticky footer. */}
        {!readOnly && workoutId && calmKnown && !calmSuppressed && shareStripState ? (
          <RevealSection delay={260}>
            <Card style={styles.panel}>
              <View style={styles.stripBody}>
                <Type role="labelStrong">{shareStripState.title}</Type>
                <Type role="sub" tone="muted" paragraph>{shareStripState.sub}</Type>
              </View>
              {shareStripState.action || shareStripState.link ? (
                <View style={styles.actions}>
                  {shareStripState.action ? (
                    <Button
                      variant="tertiary"
                      size="sm"
                      fullWidth={false}
                      trailingIcon="chevron-forward"
                      title={shareStripState.action.title}
                      onPress={shareStripState.action.onPress}
                      accessibilityLabel={shareStripState.action.a11y}
                    />
                  ) : null}
                  {shareStripState.link ? (
                    <Button
                      variant="tertiary"
                      size="sm"
                      fullWidth={false}
                      trailingIcon="chevron-forward"
                      title={shareStripState.link.title}
                      onPress={shareStripState.link.onPress}
                      accessibilityLabel={shareStripState.link.a11y}
                    />
                  ) : null}
                </View>
              ) : null}
            </Card>
          </RevealSection>
        ) : null}

        {!readOnly && workoutId && calmKnown && !calmSuppressed && audienceLine ? (
          <Type role="detail" tone="muted" paragraph testID="summary-share-audience">{audienceLine}</Type>
        ) : null}

        {/* Communities revamp phase 3 (spec section 1, Q2; lead ruling,
            safety verdict R3): the once-only day-level-only offer, after
            the very first completed workout ever. One line, two buttons,
            plus a tertiary link to the fuller "Share what I did" toggle
            (its own express act, with its own full wording); never shown
            again once answered either way. F-211: "Show them" is the solid
            primary, listed first; "Not now" the quiet text action. */}
        {!readOnly && promptSlot === 'shareDaysOffer' ? (
          <RevealSection delay={1130}>
            <ShareOfferRow
              text="Would you like people who follow you to see which days you trained? Your weight, food and photos are never shared."
              linkText="You can also share your workouts from your training profile."
              onAccept={acceptShareOffer}
              onDecline={declineNow}
              onOpenSettings={() => navigateCrossTab(navigation, 'CommunityTab', 'CommunityTrainingProfile')}
            />
          </RevealSection>
        ) : null}

        {/* Community entry point 6 (social-discovery blueprint section 1) and
            D228 addendum Q1 (founder, 2026-10-15): under calm mode or an open
            ED flag nothing on this summary offers a post. The quiet button
            that used to survive here is gone with the strip: a flagged
            person is not pressed to share, and the server withholds their
            automatic posts for the flag's duration (migrate_192). */}

        {/* D2: programme-arc strip, where this session sits in the block, so
            the work reads as a journey towards the recovery week, not an
            open-ended grind. Suppressed under calm/ED; needs a real ≥2-week
            block. Reuses the same BlockShapeCard as Home and Consistency. */}
        {blockShown && (
          <RevealSection delay={1160}>
            <View style={styles.section}>
              <SectionLabel variant="title" heading>Your block</SectionLabel>
              {/* Design audit 2026-12-19: the block strip sits in a filled panel like every other section on this page. */}
              <Card style={styles.panel}>
              {mesoWeek.mesoName ? (
                <Type role="labelStrong">{mesoWeek.mesoName}</Type>
              ) : null}
              <BlockShapeCard
                weekIndex={stripWeek?.weekIndex ?? mesoWeek.weekIndex}
                plannedWeeks={mesoWeek.plannedWeeks}
                isDeload={stripWeek?.isDeload ?? mesoWeek.isDeload}
                finished={!!mesoWeek.awaitingDecision}
                keepBuilding={mesoWeek.keepBuilding}
                compact
              />
              {/* C5-P16-02 (D96): one plain sentence naming the next
                  planned session, on the card that already knows where
                  this session sits in the block. */}
              {/* Founder device order 2026-08-18: the "It is ready on
                  Today..." tail read as nonsense on device - the session
                  name alone says everything. */}
              {nextSessionName ? (
                <Type role="sub" tone="muted">
                  Next up: {nextSessionName}
                </Type>
              ) : null}
              {/* Design audit r8 V-017: the progress link is this panel's last row, so the block and its link are one
                  panel, not two. Without the block panel it stays in the onward rows below. */}
              {showProgressLink ? (
                <SummaryRow
                  label={progressLinkLabel}
                  detail={progressLinkDetail}
                  onPress={handleSeeProgress}
                />
              ) : null}
              </Card>
            </View>
          </RevealSection>
        )}

        {/* CO-3 (cohesion audit 2026-07-09): quiet onward links, so workout
            completion gestures at the rest of the app instead of dead-ending.
            Hairline rows, not banners. Training-only copy. Each link appears
            only under its own genuinely-relevant state (see
            showProgressLink/showCoachLink above), never as a generic upsell. */}
        {((showProgressLink && !blockShown) || showCoachLink) && (
          <RevealSection delay={1360}>
            {/* Design audit 2026-12-19: the onward rows sit in a panel like every other row group on this page.
                Design pass round 3: the panel adds only its sides, so a lone row is a normal row's height (52) as
                every single-row panel is, not the row plus the panel's 16 dp above and below. */}
            <Card style={styles.rowPanel}>
              {showProgressLink && !blockShown && (
                <SummaryRow
                  first
                  label={progressLinkLabel}
                  detail={progressLinkDetail}
                  onPress={handleSeeProgress}
                />
              )}
              {showCoachLink && (
                <SummaryRow
                  first={!(showProgressLink && !blockShown)}
                  label="See this week&apos;s coaching decision"
                  accessibilityLabel="See this week's coaching decision"
                  onPress={() => openFromSummary('CoachOutput')}
                />
              )}
            </Card>
          </RevealSection>
        )}

        {/* CC33 W3 (D112 R5, closes audit T2-07/T2-22): the post-workout
            quiet line naming what a temporary capability change worked
            around this session, secondary text style, never a banner - with
            an expandable "What changed" detail in plain words and a quiet
            link to Injuries and limitations. Independent of showProgressLink/
            showCoachLink above (readOnly-safe: reachable from history too,
            since WorkoutSummaryScreen serves both the live finish flow and
            a history reopen). */}
        {/* "Cannot do this?" answered "Just for today": asked once, on the
            live finish only, whether it was a one-off or belongs in
            Injuries and limitations. "Add it" opens the add flow pre-filled
            with the movement; that flow asks permanent-or-temporary and
            offers the plan update itself. "Just today" saves nothing. */}
        {!readOnly && declinedToday.length > 0 ? (
          <RevealSection delay={1360}>
            <Card style={styles.panel}>
              <Type role="body" paragraph>
                {`You could not do ${joinNames(declinedToday)} today. Was that a one-off, or should Volyume add ${declinedToday.length === 1 ? 'it' : 'them'} to Injuries and limitations and adjust your plan?`}
              </Type>
              <View style={styles.actions}>
                <Button
                  title="Add it"
                  variant="secondary"
                  size="sm"
                  fullWidth={false}
                  onPress={() => {
                    hapticSelection();
                    const exerciseNames = declinedToday;
                    setDeclinedToday([]);
                    navigation.navigate('HowYouTrain', { preselect: { kind: 'exercise', exerciseNames } });
                  }}
                  accessibilityLabel="Add it to Injuries and limitations"
                />
                <Button
                  title="Just today"
                  variant="tertiary"
                  size="sm"
                  fullWidth={false}
                  onPress={() => { hapticSelection(); setDeclinedToday([]); }}
                  accessibilityLabel="It was just today"
                />
              </View>
            </Card>
          </RevealSection>
        ) : null}
        {shortLine && drawn?.changes !== false ? (
          <RevealSection delay={1380}>
            <View style={styles.section}>
              <Type role="sub" paragraph>{shortLine}</Type>
            </View>
          </RevealSection>
        ) : null}
        {constraintEffect ? (
          <RevealSection delay={1380}>
            <View style={styles.section}>
              <Type role="sub" paragraph>
                {buildConstraintSummaryLine(constraintEffect.substituted, constraintEffect.omitted, constraintEffect.userChosen)}
              </Type>
              {constraintEffect.lines.length > 0 && (
                <>
                  <Press
                    label={constraintDetailExpanded ? 'Hide what changed' : 'What changed'}
                    onPress={() => setConstraintDetailExpanded((v) => !v)}
                    accessibilityState={{ expanded: constraintDetailExpanded }}
                    style={styles.toggleRow}
                  >
                    <Type role="action">
                      {constraintDetailExpanded ? 'Hide what changed' : 'What changed'}
                    </Type>
                    <Icon name={constraintDetailExpanded ? 'chevron-up' : 'chevron-down'} role="inline" color={chevronColor} />
                  </Press>
                  {constraintDetailExpanded && (
                    <View style={styles.detailLines}>
                      {constraintEffect.lines.map((line) => (
                        <Type key={line.key} role="sub" tone="muted">{line.text}</Type>
                      ))}
                    </View>
                  )}
                </>
              )}
              <SummaryRow
                first
                label="Injuries and limitations"
                accessibilityLabel="Injuries and limitations"
                onPress={() => navigation.navigate('HowYouTrain')}
              />
            </View>
          </RevealSection>
        ) : null}

        <RevealSection delay={1220}>{(() => {
          const display = readOnly
            ? readOnlyExerciseData
            : exerciseData.length > 0 ? exerciseData : [];
          // A past session says which of its three states its sets are in (F-234).
          if (readOnly && pastSetsState !== 'ready') {
            return (
              <View style={styles.section}>
                <SectionLabel variant="title" heading>Your sets</SectionLabel>
                <PastSetsState state={pastSetsState} onRetry={() => loadPastSets()} />
              </View>
            );
          }
          if (!display.length) {
            return readOnly ? (
              <View style={styles.section}>
                <SectionLabel variant="title" heading>Your sets</SectionLabel>
                <PastSetsState state="empty" />
              </View>
            ) : null;
          }
          return (
            <View style={styles.section}>
              <SectionLabel variant="title" heading>Your sets</SectionLabel>
              {/* Design audit 2026-12-19 (#50, #64): the sets sit in one filled panel, as Personal bests above. */}
              <Card>
                <SummaryExerciseRows
                  exercises={display}
                  units={unitLabel}
                  onOpenExercise={readOnly
                    ? (exerciseId) => openExerciseFromSummary(exerciseId)
                    : undefined}
                />
              </Card>
              {canAskCoach ? (
                <NavGroup>
                  <NavRow first label={ASK_COACH_TITLE} sub={SUMMARY_ROW_SUB} onPress={() => setAskCoachVisible(true)} testID="summary-ask-coach" />
                </NavGroup>
              ) : null}
            </View>
          );
        })()}</RevealSection>

        {/* B5 (usability round one, 2026-12-20): the ONE rating that lets weights go up is not hidden. Difficulty is the single
            session-effort answer the engine reads (livePrescription nextSessionOpeningLoad holds the load without it), so it is
            shown open as one row of chips right after "Your sets". Same options, same stored values and the same handler
            (rateFeedback) as the row it replaces; still optional, nothing selected until the person taps. The rest of the
            feedback card stays collapsed under "Workout feedback" further down. */}
        {!readOnly && (
          <View style={styles.section} testID="summary-effort-row">
            <Card style={styles.panel}>
              <RatingRow label="Difficulty" field="sessionDifficulty" value={realFieldsRef.current.has('sessionDifficulty') ? feedback.sessionDifficulty : null} max={5} onChange={rateFeedback('sessionDifficulty')} />
              {!realFieldsRef.current.has('sessionDifficulty') ? (
                <Type role="sub" tone="muted" testID="summary-difficulty-nudge">Rate Difficulty so your weights can go up.</Type>
              ) : (
                <Type role="sub" tone="muted">Optional. Change it any time before you tap Done.</Type>
              )}
            </Card>
          </View>
        )}

        {/* F-227: a past session's own note, shown. Display only. */}
        {readOnly && pastNotes ? (
          <View style={styles.section}>
            <SectionLabel variant="title" heading>Notes</SectionLabel>
            <Type role="body" paragraph>{pastNotes}</Type>
          </View>
        ) : null}

        {/* D3: the videos recorded for this workout, which the History card's
            expanded view used to hold. NEVER withheld by calm mode or an open
            ED flag: a person's own videos on their own phone are theirs to
            view and delete, so there is no suppression read for it here. */}
        {readOnly ? <HistoryClipsRow userId={user?.id} workoutId={workoutId} /> : null}

        {musclesListed.length > 0 && (
          <RevealSection delay={1460}>
          <View style={styles.section}>
            <View style={styles.sectionHead}>
              {/* O16: a history reopen shows the SESSION's week, so the
                  heading must not claim the current one. */}
              <SectionLabel variant="title" heading>{readOnly ? "That week's volume" : "This week's volume"}</SectionLabel>
              {/* D219 (design 5.3, lane A5): the (i) names the bands of the one
                  judgement, in the Volume heatmap's own words, and says what the
                  plan's role does. Nothing says a muscle has too much, and no
                  line tells anyone to do less (D204: a surface describes). */}
              <InfoTooltip text={
                `${readOnly ? 'How many sets you did for each muscle group.' : 'How much you\'ve trained each muscle group this week.'}\n\n` +
                `${volumeGroupLines()}\n\n` +
                `${volumeToneLine()}\n\n` +
                'A set counts once for the muscle it works most and half for each muscle that helps.'
              } />
            </View>
            {/* C5-P16-01 (D96): the week-in-progress statement, so the
                counts below read as a week under way rather than a verdict
                on a finished one. */}
            {!readOnly && weekProgress.inProgress && weekProgress.planned != null ? (
              <Type role="detail" tone="muted">
                Week in progress: {weekProgress.logged} of {weekProgress.planned} workouts logged.
              </Type>
            ) : null}
            {/* F-223: mid-week the rows count sets "so far"; that is said once
                here, so no row repeats it. */}
            {!readOnly && weekProgress.inProgress ? (
              <Type role="detail" tone="muted">Set counts are for the week so far.</Type>
            ) : null}
            {/* D3: hairline rows between muscles, no card per muscle. F-212:
                each muscle's status word is printed ONCE (beside its name),
                and when every muscle shares the same word it is said once for
                the list, not once per row; the count under the name never
                repeats it. One "Why this status?" disclosure serves the list. */}
            {(() => {
              const rows = musclesListed.map((muscle) => {
                const data = weeklyVolume[muscle];
                // D219: the ONE judgement, on the figure shown (the week's credit
                // rounded once), with this muscle's role in the active plan.
                const judgement = judgeWeek({
                  muscle, sets: Math.round(data.workingSets), role: roleFor(planRoles, muscle),
                });
                // CP-10 stage 3 (theming FINAL batch, 2026-07-10): the tone colours
                // come from this screen's own t.colors so the muscle-volume tone
                // stays in step with the rest of this screen's theme generation.
                // D219: no warning or error token; the highest band is a note.
                const color = toneColors(t.colors)[judgement.tone];
                // C5-P16-01 (D96): mid-week, the band line and its explanation
                // are withheld in favour of the neutral count line this card
                // already has as its fallback branch. The status word is
                // unchanged; only the explanation waits until the week is one
                // that can be judged.
                const weekJudgeable = readOnly || !weekProgress.inProgress;
                // D219: the line and the explanation come from the SAME judgement
                // the status word was read from, so they cannot disagree.
                // S4: advice waits when this muscle also did work the read
                // excluded; the count line then says so instead.
                const hasExcludedWork = (excludedVolume?.[muscle]?.excludedSets ?? 0) > 0;
                const adviceAllowed = weekJudgeable && !hasExcludedWork;
                const insight = adviceAllowed ? getVolumeInsight(judgement) : null;
                const why = adviceAllowed ? getVolumeWhy(judgement) : null;
                const name = muscleDisplayName(muscle);
                const detail = insight
                  || `${Math.round(data.workingSets)} ${Math.round(data.workingSets) === 1 ? 'set' : 'sets'}${weekJudgeable ? ' this week' : ''}${hasExcludedWork ? '. Explosive lifts like swings are not counted here.' : ''}`;
                return { muscle, name, judgement, color, detail, why };
              });
              const uniform = new Set(rows.map((r) => r.judgement.label)).size === 1;
              const withWhy = rows.filter((r) => r.why);
              // The most common state (ties go to the one met first, so the order is stable), and what folds.
              const labelCounts = new Map();
              for (const r of rows) labelCounts.set(r.judgement.label, (labelCounts.get(r.judgement.label) ?? 0) + 1);
              let commonLabel = null;
              for (const [label, n] of labelCounts) if (commonLabel === null || n > labelCounts.get(commonLabel)) commonLabel = label;
              const commonRows = rows.filter((r) => r.judgement.label === commonLabel);
              const foldable = rows.length > 5 && commonRows.length >= 4;
              const visibleRows = foldable && !showAllVolume ? rows.filter((r) => r.judgement.label !== commonLabel) : rows;
              return (
                <>
                  {uniform ? (
                    <View style={styles.statusLine}>
                      <View style={[styles.toneDot, { backgroundColor: rows[0].color }]} />
                      <Type role="labelStrong">{rows[0].judgement.label}</Type>
                    </View>
                  ) : null}
                  {/* Design audit 2026-12-19 (#50, #65): one filled panel for the muscle list.
                      Audit: a long list that repeats one state is noise, so the muscles NOT in the week's most common
                      state come first and the common ones fold behind "Show all N". Numbers and wording of the states
                      are untouched; only what is drawn at first changes. */}
                  {visibleRows.length > 0 || foldable ? (
                    <Card style={!expandedVolumeWhy && (foldable || withWhy.length > 0) ? styles.endsInRow : null}>
                      {visibleRows.map((r, mi) => (
                        <SummaryRow
                          key={r.muscle}
                          first={mi === 0}
                          label={r.name}
                          detail={r.detail}
                          stackTrailing
                          trailing={uniform ? null : (
                            <View style={[styles.statusWrap, styles.statusWrapStacked]}>
                              <View style={[styles.toneDot, styles.statusDot, { backgroundColor: r.color }]} />
                              <Type role="detail" style={styles.statusText}>{r.judgement.label}</Type>
                            </View>
                          )}
                        />
                      ))}
                      {/* Layout fix 2026-12-19: the fold summary and its toggle are the panel's last row, after a
                          hairline, not bare text on the page under it. Summary left, toggle right; from 1.3x text
                          the toggle drops to its own full-width row so neither is squeezed. */}
                      {foldable ? (
                        <View
                          style={[
                            styles.foldFooter,
                            stackVolumeFooter && styles.foldFooterStacked,
                            visibleRows.length > 0 && { borderTopColor: t.colors.borderSubtle, borderTopWidth: StyleSheet.hairlineWidth },
                          ]}
                        >
                          {!showAllVolume && !uniform ? (
                            <Type role="detail" tone="muted" style={stackVolumeFooter ? null : styles.foldSummary}>
                              {`${commonRows.length} ${commonRows.length === 1 ? 'muscle' : 'muscles'}: ${commonLabel}.`}
                            </Type>
                          ) : <View style={styles.foldSummary} />}
                          <Press
                            label={showAllVolume ? 'Show fewer muscles' : `Show all ${rows.length}`}
                            onPress={() => setShowAllVolume((v) => !v)}
                            accessibilityState={{ expanded: showAllVolume }}
                            style={[styles.toggleRow, !stackVolumeFooter && styles.foldToggle]}
                          >
                            <Type role="action">{showAllVolume ? 'Show fewer' : `Show all ${rows.length}`}</Type>
                            <Icon name={showAllVolume ? 'chevron-up' : 'chevron-down'} role="inline" color={chevronColor} />
                          </Press>
                        </View>
                      ) : null}
                      {/* Design audit r8 V-017: "Why this status?" is the volume panel's last row, not a bare row under it. */}
                      {withWhy.length > 0 ? (
                    <View style={[styles.whyFooter, { borderTopColor: t.colors.borderSubtle }]}>
                      <Press
                        label={expandedVolumeWhy ? 'Hide explanation' : 'Why this status?'}
                        onPress={() => setExpandedVolumeWhy(expandedVolumeWhy ? null : 'all')}
                        accessibilityState={{ expanded: !!expandedVolumeWhy }}
                        style={styles.toggleRow}
                      >
                        <Type role="action">{expandedVolumeWhy ? 'Hide explanation' : 'Why this status?'}</Type>
                        <Icon name={expandedVolumeWhy ? 'chevron-up' : 'chevron-down'} role="inline" color={chevronColor} />
                      </Press>
                      {expandedVolumeWhy ? (
                        <View style={styles.detailLines}>
                          {withWhy.map((r) => (
                            <View key={r.muscle} style={styles.whyBlock}>
                              <Type role="labelStrong">{r.name}</Type>
                              <Type role="sub" tone="muted" paragraph>{r.why}</Type>
                            </View>
                          ))}
                        </View>
                      ) : null}
                    </View>
                  ) : null}
                    </Card>
                  ) : null}
                </>
              );
            })()}
            {volumeNotes.map((note) => (
              <Type key={note} role="detail" tone="muted">{note}</Type>
            ))}
          </View>
          </RevealSection>
        )}
        {/* D218 (audit F-21): a workout whose sets credit no muscle still says
            why the volume card has nothing to show for it. */}
        {musclesListed.length === 0 && volumeNotes.length > 0 && (
          <View style={styles.section}>
            <SectionLabel variant="title" heading>{readOnly ? "That week's volume" : "This week's volume"}</SectionLabel>
            {volumeNotes.map((note) => (
              <Type key={note} role="detail" tone="muted">{note}</Type>
            ))}
          </View>
        )}

        {/* Photos LOOP-3 (D4): the calm, opt-in "mark the moment" invitation,
            appended inside the celebration surface on a competence win only (a
            PB or a session-streak milestone). ProgressPhotoPrompt owns every
            gate itself (fail-closed suppression, permanent opt-out, ≤1/day
            + per-milestone dedupe); a null milestone id renders nothing.
            Design pass round 3: no wrapper View, so a hidden prompt (it
            returns null) leaves no empty child in the page's gap stack.
            B7 (usability round one, 2026-12-20): it sits below "Your sets" and the week's volume, never between the
            personal bests and the sets. Same component, same two dismissals. */}
        {photoPromptMilestoneId ? (
          <ProgressPhotoPrompt
            milestoneId={photoPromptMilestoneId}
            onAddPhoto={() => openFromSummary('ProgressPhotos')}
            onDecided={setPhotoPromptShown}
          />
        ) : null}

        {/* COMP-005 + D2: block-end recap. Under calm/ED this stays the quiet
            neutral link (the recap is still reachable, no celebration cues). */}
        {!readOnly && blockStory && calmSuppressed && (
          <RevealSection delay={1480}>
            <SummaryRow
              first
              leading={<Icon name="film-outline" role="row" color={chevronColor} />}
              label="You&apos;ve finished this block. Have a look back at how it went."
              accessibilityLabel="Watch your block story"
              onPress={() => navigateCrossTab(navigation, 'ProfileTab', 'RecapStory', { variant: 'block', mesocycleId: blockStory.mesocycleId, blockName: blockStory.name })}
            />
          </RevealSection>
        )}

        {/* D2: phase-completion, the full beat when a block's final week
            closes (recap line + what's next), with the block story and a free
            share artefact (decision 4b). Suppressed under calm/ED, which falls
            back to the neutral link above. */}
        {!readOnly && blockStory && !calmSuppressed && (
          <RevealSection delay={1480}>
            <Card style={styles.panel}>
              <Type role="labelStrong">Block finished</Type>
              {blockStory.name ? (
                <Type role="label">{blockStory.name}</Type>
              ) : null}
              <Type role="sub" tone="muted" paragraph>
                {Number.isFinite(mesoWeek?.plannedWeeks)
                  ? `${mesoWeek.plannedWeeks} weeks completed, including your recovery week.`
                  : 'A full training block completed.'}
              </Type>
              <View style={styles.actions}>
                <Button
                  title="Watch your block story"
                  icon="sparkles"
                  variant="tertiary"
                  size="sm"
                  fullWidth={false}
                  onPress={() => navigateCrossTab(navigation, 'ProfileTab', 'RecapStory', { variant: 'block', mesocycleId: blockStory.mesocycleId, blockName: blockStory.name })}
                  accessibilityLabel="Watch your block story"
                />
              </View>
            </Card>
            <View style={styles.blockNext}>
              {/* Stage 1 honesty (2026-08-09): the old line promised "sensible progressions from this one" which the
                  app does not make yet (seeding is a fresh ramp until the Stage 6 ledger); point to the real decision
                  instead. C7: that pointer is a real row now, not plain text telling the person to find a tab. */}
              <NavGroup>
                <NavRow
                  first
                  icon="calendar-outline"
                  label="Choose your next block"
                  sub="When you are ready, from Train."
                  onPress={() => navigateCrossTab(navigation, 'PlansTab', 'Plans')}
                  accessibilityLabel="Choose your next block in Train"
                />
              </NavGroup>
            </View>
          </RevealSection>
        )}

        {/* COMP-015: confirmation row, closes the loop at the moment the user
            is about to give the next round of feedback. Live path only. */}
        {!readOnly && sessionAdjustments.length > 0 && (
          <RevealSection delay={1520}>
            <View style={styles.adjustedLine}>
              <Icon name="sparkles" role="inline" color={chevronColor} />
              <Type role="sub" style={styles.flex1}>
                Adjusted today: {sessionAdjustments.map(a =>
                  `${(muscleDisplayName(a.muscle)).toLowerCase()}, ${a.setDelta < 0 ? '1 set fewer' : '1 set added'}`,
                ).join(DOT_JOIN)}
              </Type>
            </View>
          </RevealSection>
        )}

        {/* D3 (design audit 03): the "tell the coach" zone, the session's
            inputs grouped at the end, separated from the "what happened" zone
            above. Same controls, same handlers; only the grouping changed. */}
        {/* allowRating (D200-2/P3(a) section 3(ii)): a "Rate your last
            session" reopen renders ONLY the toggle + four RatingRows below,
            never the header/purpose copy or either notes field. Notes are
            not loaded in this mode (see the prefill effect above) and
            handleDone's allowRating save never sends a notes key, so an
            editable notes box here would silently discard whatever was
            typed into it. */}
        {(!readOnly || allowRating) && (
          <View style={styles.section}>
            {!readOnly && (
              <View style={styles.sectionHead}>
                <SectionLabel variant="title" heading>Workout feedback</SectionLabel>
                <Type role="detail" tone="muted">Optional</Type>
              </View>
            )}
            {/* Design audit 2026-12-19: the feedback controls sit in one filled panel under the heading. */}
            <Card style={styles.panel}>
            {!readOnly && (
              <>
                {/* Design round 3 (2026-12-20, X-004): the explainer is two lines at most; the full sentences (verbatim) sit behind the
                    kit info icon on the heading. Nothing asked, no scale and no answer the coaching reads has changed. */}
                <View style={styles.feedbackHeadRow}>
                  <Type role="label">How did the workout feel?</Type>
                  <InfoTooltip text={FEEDBACK_EXPLAINER_FULL} />
                </View>
                <Type role="sub" tone="muted">Your answers shape how recovery is read.</Type>
                {/* F-063 (LOC-876, owner s7): the engine only adds weight after a topped rep range when Difficulty is rated
                    (livePrescription.js nextSessionOpeningLoad, HOLD_EFFORT_UNKNOWN), so an unrated session silently holds the
                    load. Say so at the point of asking while Difficulty is still unanswered, short here, in full in the info
                    sheet. Presentation only: the engine rule is unchanged. */}
                <Type role="sub" tone="muted">Skip anything you are not sure about.</Type>
              </>
            )}
            <Press
              label={feedbackExpanded ? 'Hide workout rating' : 'Rate this workout'}
              onPress={() => setFeedbackExpanded(e => !e)}
              accessibilityState={{ expanded: feedbackExpanded }}
              style={styles.toggleRow}
            >
              <Type role="labelStrong">
                {feedbackExpanded ? 'Hide workout rating' : 'Rate this workout'}
              </Type>
              <Icon name={feedbackExpanded ? 'chevron-up' : 'chevron-down'} role="inline" color={chevronColor} />
            </Press>
            {feedbackExpanded && (
              <View style={styles.feedbackBlock}>
                {/* COMP-008: Soreness, Energy and Sleep moved to the
                    pre-workout intent prompt. The block keeps the three session
                    responses you can only judge once the work is done, plus
                    fatigue. */}
                {/* D93 (Campaign 2, Phase 6): purpose at the point of asking,
                    no direction taught. "Skip anything you're not sure about"
                    is load-bearing: unanswered saves as null and the engine
                    holds on insufficient feedback rather than guessing.
                    C5-P17-03 (D96): the sentence itself now renders above
                    the expander toggle, so it is read BEFORE the decision to
                    rate, not after it. */}
                {/* C5-P17-02 (D96): a row shows a selection only when a REAL
                    answer exists (touched this visit or stored). The form
                    used to open with "Moderate" / "None" pre-selected -
                    four answers the user never gave, contradicting its own
                    "Skip anything you're not sure about". */}
                {/* B5 (usability round one, 2026-12-20): on the live summary Difficulty is the open row after "Your sets" (the one
                    answer that lets weights go up), so it is not asked a second time in here. The "Rate your last session" reopen
                    (readOnly) has no such row and keeps it here, unchanged. */}
                {readOnly ? <RatingRow label="Difficulty" field="sessionDifficulty" value={realFieldsRef.current.has('sessionDifficulty') ? feedback.sessionDifficulty : null} max={5} onChange={rateFeedback('sessionDifficulty')} /> : null}
                <RatingRow label="Muscle engagement" field="overallPump" value={realFieldsRef.current.has('overallPump') ? feedback.overallPump : null} max={3} onChange={rateFeedback('overallPump')} />
                <RatingRow label="Joint discomfort" field="jointDiscomfort" value={realFieldsRef.current.has('jointDiscomfort') ? feedback.jointDiscomfort : null} max={3} onChange={rateFeedback('jointDiscomfort')} hint="Joints and tendons, not normal muscle soreness" />
                <RatingRow label="Fatigue" field="fatigueLevel" value={realFieldsRef.current.has('fatigueLevel') ? feedback.fatigueLevel : null} max={5} onChange={rateFeedback('fatigueLevel')} />
                {!readOnly && (
                  <TextField accessibilityLabel="Workout feedback notes"
                    inputStyle={styles.notesInput}
                    value={notes}
                    onChangeText={(t) => { notesDirtyRef.current = true; setNotes(t); }}
                    placeholder="Anything notable from this workout"
                    placeholderTextColor={t.colors.textMuted}
                    multiline
                  />
                )}
              </View>
            )}
            {!readOnly && (
              <>
                <Type role="label">Notes for next time</Type>
                <TextField accessibilityLabel="Notes for next time"
                  inputStyle={styles.notesInput}
                  value={nextTimeNote}
                  onChangeText={setNextTimeNote}
                  // Design round 4 (2026-12-20, X-004): the example is one short line (it was three lines of placeholder in a 72 dp box).
                  // WAVE-A-FINDINGS.md COPY_DEFECT (:1744): the example hard-coded
                  // kg regardless of the user's chosen unit; same root cause as
                  // the hero-stat fix above, bundled per the change plan.
                  placeholder={`Anything to remember? e.g. try ${units === 'lbs' ? formatLoad(84, 'lbs') : formatLoad(85, 'kg')}, wider grip`}
                  placeholderTextColor={t.colors.textMuted}
                  multiline
                  numberOfLines={2}
                />
              </>
            )}
            </Card>
          </View>
        )}

        {/* Design round 3 (2026-12-20, X-004, X-005): the video row, Repeat and Save are rows of ONE panel, in every state
            (they were three separate panels with gaps). The video row changes with the workout. No videos: "Record a video".
            With videos: "Use your video on the share", naming the newest, and a tap opens the share screen with it. HIDDEN
            under calm mode or an open ED flag, fail closed: it waits for the same raw wellbeing and flag read that gates the
            share strip (calmKnown), and shows no explanation in its place. Never in the read-only history view, and only for a
            session that has a Share to use a video on. LOC-1024 (F-405): the summary offers Repeat itself, through the app's one
            repeat path; "Save this workout to reuse" is the next row; its confirmation is the toast below. */}
        {(() => {
          const showClip = summaryClipRowVisible({
            readOnly, workoutId, settled: calmKnown, suppressed: calmSuppressed, shareable: displayWorkingSets > 0,
          });
          const showRepeat = !!(workoutId && sessionReady && (readOnly || exerciseData.length > 0));
          const showSave = !readOnly && !routineId && exerciseData.length > 0;
          if (!showClip && !showRepeat && !showSave) return null;
          return (
            <RevealSection delay={1650}>
              <NavGroup>
                {showClip ? (
                  <NavRow
                    first
                    icon="videocam-outline"
                    label={clipRowCopy.label}
                    sub={clipRowCopy.sub}
                    onPress={() => (clipRowCopy.newest
                      ? handleUseClip(clipRowCopy.newest.id)
                      : clipFlow.openRecorder({ source: 'summary' }))}
                  />
                ) : null}
                {showRepeat ? (
                  <NavRow
                    first={!showClip}
                    icon="repeat-outline"
                    label="Repeat this workout"
                    onPress={handleRepeat}
                    accessibilityLabel="Repeat this workout"
                  />
                ) : null}
                {showSave ? (
                  <NavRow
                    first={!showClip && !showRepeat}
                    icon="bookmark-outline"
                    label="Save this workout to reuse"
                    onPress={handleSaveAsTemplate}
                    accessibilityLabel="Save this workout to reuse"
                  />
                ) : null}
              </NavGroup>
            </RevealSection>
          );
        })()}
        </>
        )}
      </KeyboardAwareScrollView>
      </KeyboardGestureArea>
      {/* LOC-1086: the toast is in the flow, directly above the Done footer, so the scroll gives up the room
          and the toast never lies over "Save this workout to reuse" or any other control. */}
      <ToastSlot inline navigation={navigation} />

      {/* Sticky footer, a NORMAL-FLOW sibling below the scroll (not an overlay).
          Flat spacing.lg bottom token, never insets.bottom: R2-5 (2026-07-11)
          makes the SafeAreaView own only the top edge, and the VolyumeTabBar
          band below this screen owns the system bottom inset, so this footer
          sits flush on the band with no dead space between them. The 2026-07-03
          founder-evidenced rule (the tab band absorbs the inset, so a sticky
          footer here uses a flat token) still holds; bottomBarInset.guard.test.js
          pins it. R2-6 (2026-07-11): the footer no longer measures its own
          height - the scroll padding is independent of it (the footer never
          overlays the scroll), so the onLayout/footerHeight plumbing is gone.
          LOC-868: the approved frame's two actions, stacked and full width:
          "Done" is the solid ink primary (the terminal action of the training
          loop), "Share workout" the outlined secondary. */}
      <View style={[styles.stickyFooter, live.stickyFooter, { paddingBottom: spacing.lg }]}>
        {saveError ? (
          <View style={styles.saveError}>
            <Icon name="warning-outline" role="inline" color={t.colors.textPrimary} />
            <Type role="sub" style={styles.flex1}>{saveError}</Type>
          </View>
        ) : null}
        <View style={styles.footerStack}>
          {/* Coherence pass: the terminal action of the core training loop
              is the screen's primary CTA, in the same register as Today's
              "Start workout" that began it. "Done" closes the loop; "Close"
              read as dismissing a dialog. */}
          <Button
            title={saving ? 'Saving' : 'Done'}
            variant="primary"
            onPress={handleDone}
            disabled={saving}
            disabledReason="Saving your workout on this phone"
            accessibilityLabel="Done"
            accessibilityState={{ disabled: saving }}
          />
          {/* R11/L2 (share-card audit 2026-07-27): a zero-working-set session
              (e.g. a warm-up-only or cardio-only log) still offered Share and
              rendered a card reading "0 SETS / 0m" -- nothing worth sharing.
              WAVE-D-FINDINGS.md IA_DEFECT (lead ruling item 3): a past
              session opened from history used to have NO share affordance
              at all, ever again, unlike every other progress surface's
              "share your own evidence" standing capability. handleShareCard
              now reads readOnlyExerciseData in readOnly mode (above), so the
              !readOnly guard is no longer needed here. The footer's Share
              always opens the normal share screen (founder 2026-10-17: the
              person picks the background there; a video is never
              pre-selected by this button). */}
          {displayWorkingSets > 0 && (
            <Button
              title="Share workout"
              icon="share-social-outline"
              variant="secondary"
              onPress={handleShareFooter}
              accessibilityLabel="Share workout"
              testID="summary-share-footer"
            />
          )}
          {canAskFeedback ? (
            <Button
              title="Send to AI"
              icon="sparkles-outline"
              variant="tertiary"
              size="sm"
              onPress={() => setAskFeedbackVisible(true)}
              accessibilityLabel="Send this workout to AI"
              testID="summary-ask-feedback"
            />
          ) : workoutId && user?.id && displayWorkingSets > 0 ? (
            <SendToAiPlace />
          ) : null}
          {/* F-234: a live finish with no working sets says why there is no
              Share instead of silently dropping it. (A past session says it in
              its sets, above.) */}
          {!readOnly && displayWorkingSets === 0 ? (
            <Type role="detail" tone="muted">Nothing to share: this workout has no sets logged.</Type>
          ) : null}
        </View>
      </View>

      {/* Template name prompt. Compliance pass (remediation 2026-07-11, food
          design standard section 5): the shared BottomSheet chrome, never a
          hand-rolled sheet (checklist item 9). It owns the scrim, drag handle
          and keyboard avoidance (SaveWorkoutSheet). */}
      {canAskFeedback ? (
        <SendToAiSheet
          visible={askFeedbackVisible}
          onClose={closeAskFeedback}
          safety={feedbackSafety}
          holdReason={holdReason}
          request={feedbackRequest}
        />
      ) : null}
      {canAskCoach ? (
        <AskCoachSheet
          visible={askCoachVisible}
          onClose={closeAskCoach}
          surface="summary"
          prepared={askCoachFacts}
          userId={user.id}
          units={units}
          request={feedbackRequest}
        />
      ) : null}
      <ShareChoiceSheet visible={shareChoiceVisible} onClose={() => setShareChoiceVisible(false)} choices={shareChoices} />
      <SaveWorkoutSheet
        visible={templateModalVisible}
        onClose={() => setTemplateModalVisible(false)}
        name={templateName}
        onChangeName={setTemplateName}
        onConfirm={confirmSaveTemplate}
      />
      {/* D2: gold burst over the summary for the 50/100-session rungs. Set
          only inside the calm/ED-suppressed-free branch; renders nothing
          under reduce-motion; never blocks taps. */}
      {milestoneBurst && !raisedAny ? <MilestoneBurst onDone={() => setMilestoneBurst(false)} /> : null}
      {/* D229: the video primer and the videos sheet (at three videos). */}
      {clipFlow.sheets}
      </>
      )}
      {sessionOptions.menu}
    </View>
  );
}

// The room "Send to AI" takes, held from the first draw so "Done" does not move when the reads that allow it are in.
// The same button, unseen, so it is that height at every text size; it is not an action.
function SendToAiPlace() {
  return (
    <View style={styles.unseen} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" testID="summary-ask-feedback-place">
      <Button title={'\u00a0'} icon="sparkles-outline" variant="tertiary" size="sm" disabled />
    </View>
  );
}

// Keep the summary layout stable. These sections used to fade in with staggered
// opacity delays, but the completion controls must be available immediately on
// tired thumbs and should never depend on native-driver animation state.
function RevealSection({ children }) {
  return <View>{children}</View>;
}

// StatBox renders a single stat: the figure in the `stat` role (tabular by
// construction, the role's own text-size cap), its unit smaller and muted
// beside it, and its label under it. When the value is a pure number-like string
// (a number with an optional unit) the figure animates from 0 up to the target
// across ~900ms; the user sees "Total: 4,000 -> 8,432 -> 14,120" tick by rather
// than the number just appearing. Reduce-motion users get the final value
// immediately.
//
// LOC-868: no box, no icon. The four stats sit on the page as figures with
// labels, as in the approved summary.
//
// Named export (CP-10 stage 3, theming FINAL batch, 2026-07-10): this screen
// as a whole is impractical to mount in a test (SQLite, wellbeing reads,
// mesocycle week -- see this screen's own guard tests' header comments), but
// StatBox only needs a handful of primitive props and one store field
// (reduceMotion), so it is exported purely so the live-theme flip contract
// can be pinned against a real mounted instance (see
// cp10Stage3WorkoutShellsLiveTheme.test.js). No behaviour change.
export function StatBox({ value, label, tooltip, animateOrder = 0, stacked = false, still = false }) {
  const t = useTheme();
  const reduceMotion = useAppStore(s => s.accessibility?.reduceMotion);
  // Parse the value to detect whether it's "10,432 kg" (number with
  // optional suffix) or "52 min" (number + unit) or "8" (pure number).
  // We keep the suffix as the unit and animate only the number.
  const parsed = React.useMemo(() => {
    const m = String(value || '').match(/^([\d,]+(?:\.\d+)?)(.*)$/);
    if (!m) return null;
    const cleanNum = parseFloat(m[1].replace(/,/g, ''));
    if (!Number.isFinite(cleanNum)) return null;
    return { num: cleanNum, unit: m[2].trim() };
  }, [value]);

  // `still`: a past session is drawn once, complete, so its figures are there with the panel (no fade, no count-up).
  const atRest = reduceMotion || still;
  const opacity = useRef(new Animated.Value(atRest ? 1 : 0)).current;
  const translateY = useRef(new Animated.Value(atRest ? 0 : 8)).current;
  const delay = animateOrder * 80;

  useEffect(() => {
    if (atRest) return;
    // Staggered reveal, each StatBox starts ~80ms after the previous one.
    Animated.parallel([
      Animated.timing(opacity, { toValue: 1, duration: motion.enter, delay, useNativeDriver: true }),
      Animated.timing(translateY, { toValue: 0, duration: motion.enter, delay, useNativeDriver: true }),
    ]).start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  // E9/E15-4: the count-up rides RollingNumber on the UI thread (the old
  // requestAnimationFrame counter re-rendered this box every frame).
  // Non-numeric values render static, as before.
  const figure = designRole('stat', t.colors.textPrimary);

  return (
    <Animated.View
      accessible
      accessibilityLabel={`${label}, ${value}`}
      style={[styles.statCell, stacked && styles.statCellStacked, { opacity, transform: [{ translateY }] }]}
    >
      {parsed ? (
        // The box above says the label and the figure. The counting number is a read-only input underneath, which a
        // screen reader announced a second time as a disabled edit box.
        <View style={styles.figureRow} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
          <RollingNumber
            value={parsed.num}
            from={still ? null : 0}
            delayMs={delay}
            style={figure.style}
            accessibilityLabel={String(value)}
            maxFontSizeMultiplier={figure.maxFontSizeMultiplier}
          />
          {parsed.unit ? <Type role="detail" tone="muted">{parsed.unit}</Type> : null}
        </View>
      ) : (
        <Type role="stat">{value}</Type>
      )}
      <View style={styles.statLabelRow}>
        <Type role="detail" tone="muted">{label}</Type>
        {tooltip ? <InfoTooltip text={tooltip} /> : null}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  blockNext: { marginTop: spacing.sm },
  safe: { flex: 1 },
  flex: { flex: 1 },
  flex1: { flex: 1, minWidth: 0 },
  content: { gap: spacing.xl, paddingTop: spacing.md, paddingBottom: spacing.xxxl },
  intro: { gap: spacing.xs },
  stats: { gap: spacing.lg },
  statsRow: { flexDirection: 'row', columnGap: spacing.lg },
  statsStacked: { flexDirection: 'column', rowGap: spacing.lg },
  // Stacked (1.5x text and up): a column item must not use flex: 1, which gives
  // it no height in a column that sizes to its content.
  statCell: { flex: 1, minWidth: 0, gap: spacing.xs },
  statCellStacked: { flex: 0, alignSelf: 'stretch' },
  figureRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: spacing.xs },
  statLabelRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: spacing.xs },
  comparison: { flexDirection: 'row', alignItems: 'flex-start', columnGap: spacing.md },
  section: { gap: spacing.sm },
  sectionHead: { flexDirection: 'row', alignItems: 'center', columnGap: spacing.sm },
  panel: { gap: spacing.md },
  rowPanel: { paddingVertical: 0 },
  panelHead: { flexDirection: 'row', alignItems: 'flex-start', columnGap: spacing.md },
  // A panel's action starts under its text, past the 22 px glyph and its gap.
  alignUnderText: { marginLeft: redesignTokens.iconRole.row + spacing.md, alignSelf: 'flex-start' },
  stripBody: { gap: spacing.xs },
  actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: spacing.sm, rowGap: spacing.xs },
  toggleRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', columnGap: spacing.md,
    minHeight: touchTarget.minimum,
  },
  // The fold footer inside the muscle panel: summary left, toggle right; stacked at large text.
  // Spacing pass 2026-12-23: a panel ending in a toggle row takes no bottom pad of its own.
  endsInRow: { paddingBottom: 0 },
  whyFooter: { borderTopWidth: StyleSheet.hairlineWidth },
  foldFooter: { flexDirection: 'row', alignItems: 'center', columnGap: spacing.md },
  foldFooterStacked: { flexDirection: 'column', alignItems: 'stretch' },
  foldSummary: { flex: 1, minWidth: 0 },
  foldToggle: { flexShrink: 0 },
  detailLines: { gap: spacing.sm },
  whyBlock: { gap: spacing.xxs },
  statusLine: { flexDirection: 'row', alignItems: 'center', columnGap: spacing.sm },
  // Design audit 2026-12-19 (#65): a status that wraps keeps its dot on its first line, not centred on two.
  statusWrap: { flexDirection: 'row', alignItems: 'flex-start', columnGap: spacing.xs, flexShrink: 1, maxWidth: '50%' },
  // Round 2 (M-017): restacked under the muscle name at large text, the status takes the row's whole width, the dot on its first line.
  statusWrapStacked: { maxWidth: '100%' },
  statusDot: { marginTop: spacing.xs },
  statusText: { flexShrink: 1 },
  toneDot: { width: spacing.sm, height: spacing.sm, borderRadius: spacing.xs },
  adjustedLine: { flexDirection: 'row', alignItems: 'flex-start', columnGap: spacing.sm },
  feedbackBlock: { gap: spacing.md },
  feedbackHeadRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  ratingRow: { gap: spacing.xs },
  ratingLabelRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', columnGap: spacing.sm },
  ratingEnds: { flexDirection: 'row', justifyContent: 'space-between', columnGap: spacing.sm },
  notesInput: { minHeight: 56, textAlignVertical: 'top' },
  stickyFooter: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: spacing.sm,
  },
  saveError: { flexDirection: 'row', alignItems: 'flex-start', columnGap: spacing.xs, paddingBottom: spacing.sm },
  footerStack: { rowGap: spacing.sm },
  unseen: { opacity: 0 },
});
