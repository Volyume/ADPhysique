import { useState, useEffect, useMemo, useRef } from 'react';
import { appAlert } from '../components/AppAlert';
import { View, StyleSheet, Modal, ScrollView, Platform } from 'react-native';
import Text from '../components/Text';
import Press from '../components/Press';
import Type from '../components/Type';
import ExerciseThumb from '../components/ExerciseThumb';
import Icon from '../components/Icon';
import PeekMenu from '../components/PeekMenu';
import { FlashList } from '@shopify/flash-list';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { colors, fontSize, spacing, radius, type, withAlpha, circle, iconSize, redesignTokens, panelSlice } from '../styles/theme';
import useTheme from '../hooks/useTheme';
import BackHeader from '../components/BackHeader';
import EmptyState from '../components/EmptyState';
import { PageHeader } from '../components/Page';
import Button from '../components/Button';
import HeaderAction from '../components/HeaderAction';
import Card from '../components/Card';
import { Skeleton, SkeletonCard } from '../components/Skeleton';
import TextField from '../components/TextField';
import SectionLabel from '../components/SectionLabel';
import { SWAP_SCOPE } from '../lib/exercise/swapScope';
import { formatRange, plural } from '../lib/displayFormat';
import { applyExerciseSwap } from '../lib/exercise/swapApply';
import { getCurrentWeekPlanSets } from '../lib/sessionAdjustments';
import {
  SWAP_SCOPE_OPTIONS, swapScopeHint, slotMuscleChange, swapMuscleNote, swapMuscleDoneNote,
  applySessionSwaps,
} from '../lib/exercise/swapCarry';
import SegmentedControl from '../components/SegmentedControl';
import {
  getRoutineById, getRoutineExercisesWithDetails, getAllExercises,
  addExerciseToRoutine, removeExerciseFromRoutine, updateRoutineExercise,
  updateRoutineExerciseExercise, updateRoutineExerciseOrder, getActivePlan, getProgrammeById,
  getProgrammePlanFacts, setExerciseIntent, clearExerciseIntent, setExerciseSlotDefault,
  getActiveBlock, EXERCISE_INTENT, recordTypedSetCount,
  getRecentlyUsedExerciseIds, getExerciseUsageStats,
} from '../lib/database';
import { styleKeyFromTags, stylePoolFor, styleLabelFor } from '../lib/exercise/stylePools';
import {
  loadExerciseIntentState, rankPersonalised, repeatedDefaultCandidate, intentFor,
  movementFamilyOf, isFamilyBlocked,
} from '../lib/exercise/intent';
import { setMovementPatternAvoid, clearMovementPatternAvoid } from '../lib/exercise/movementConstraints';
import { familyLabel } from '../lib/exercise/movementFamily';
import {
  computeDivisionDiff, divisionFingerprintLine, planWearsDivision,
  computeDivisionCoverage, divisionCoverageLine,
} from '../lib/divisionDiff';
import { buildPlanInputs } from '../lib/planAutoGen';
import { muscleDisplayName } from '../lib/algorithms';
import { getExerciseWhyThis, getSplitRationale } from '../lib/whyThisTemplates';
import { explainSelection } from '../lib/planRationale';
import { rankSwaps } from '../lib/swapEngine';
import { recentSwaps, topUpSuggestions } from '../lib/exercise/swapSheet';
import { buildRecentAndFrequentIds } from '../lib/exercisePickerSections';
import { authoredSwapOptions, authoredWeekEffortLine, authoredPlanState } from '../lib/library/authored';
import { swapAdjacentBlocks } from '../lib/reorder';
import DragReorderList from '../components/DragReorderList';
import SwipeActionsRow, { swipeAccessibilityProps } from '../components/SwipeActionsRow';
import { useDragAutoScrollBridge } from '../components/DragReorderList';
import { logError } from '../lib/errorLog';
import { audit } from '../lib/observability';
import useAppStore from '../store/useAppStore';
import { useShallow } from 'zustand/react/shallow';
import { useToast } from '../components/Toast';
import SessionIntentSheet from '../components/SessionIntentSheet';
import useSessionStart from '../hooks/useSessionStart';
import {
  confirmStructureChange, structureSwapFilter, saveStructureAdd, saveStructureRemove, restoreStructureRemove,
  keepTypedStructureCount,
} from '../lib/structurePlanChange';
import { structureExerciseFromRow } from '../lib/structure/patterns';
import { SWAP_BLOCKED } from '../lib/structure/messages';
import ModalHeader from '../components/ModalHeader';
import ExercisePickerModal from '../components/ExercisePickerModal';
import BottomSheet from '../components/BottomSheet';
import RoutineVersionNotice from '../components/RoutineVersionNotice';
import InfoTooltip from '../components/InfoTooltip';
import { GLOSSARY } from '../lib/coachGlossary';
import * as haptics from '../lib/haptics';
import { kg, unitLabel } from '../lib/format';
import { parseDecimalInput } from '../lib/parseDecimalInput';
import { gymUnitFor, kgToEntryText, entryTextToStoredKg } from '../lib/gymLoad';

/**
 * T2-32 (D112 R5, closes audit T2-32): the plan-view marker for one routine
 * row, in the capability lane's own vocabulary (D112 R6 - never the
 * preference lane's "set aside", which is what openAvoidSheet below uses
 * for the unrelated preference kind). Pure; a read failure (or no
 * exercise/capState) returns null so the row simply carries no marker
 * rather than a wrong one.
 *
 * Round 16 (R16-1): the RANKING is constraintNoticeKind's - one driven
 * answer shared with ActiveWorkoutScreen's in-session notice. Round 15
 * extracted that ranking precisely because inline chains kept shipping
 * ordering defects, and this caption was the consumer the extraction
 * did not reach: its own chain kept the pre-round-15 order, so a
 * held-only episode set outranked a definite BASELINE conflict here
 * ("Held as-is at your request." with the standing permanent conflict
 * never spoken on the very surface built to resolve it) while the
 * session strip said the opposite about the same row.
 */
function capabilityPlanCaption(capState, exercise, serveOutcome = null) {
  if (!capState || capState.empty || !exercise) return null;
  try {
    // eslint-disable-next-line global-require
    const { episodeConflicts, baselineConflicts, constraintNoticeKind } = require('../lib/capability/effective');
    const episode = episodeConflicts(capState, exercise);
    const baseline = baselineConflicts(capState, exercise);
    const { kind, drivingEpisode } = constraintNoticeKind({
      hasMarker: false, episodeConflicts: episode, baselineConflicts: baseline,
    });
    if (kind === 'held') {
      // D112 R8: a PURE held state holds - the marker reflects the
      // user's own instruction (the helper guarantees no definite
      // baseline conflict is being silenced beneath it).
      return "Kept as it is at your request.";
    }
    if (kind === 'episode') {
      // Round 4 (F-3) via the helper: drivingEpisode IS the actionable
      // list (held rules excluded), serve's own gate.
      const allApplied = drivingEpisode.every((c) => c.row?.effectiveChoice === 'applied');
      if (!allApplied) return 'Clashes with your temporary change.';
      // Round 5 (R5-7): the applied caption speaks serve's own answer,
      // never a promise the applied test alone cannot back. serveOutcome
      // comes from the screen's capabilityServeOutcomes memo - the same
      // computeEffectiveSession serve runs, taken-set and
      // never-served-empty fail-safe included.
      if (serveOutcome === 'substituted') return 'Swapped in workouts while your change lasts.';
      if (serveOutcome === 'omitted') return 'Left out of workouts while your change lasts, with nothing forced in its place.';
      return 'Clashes with your temporary change.';
    }
    if (kind === 'baseline') return "Clashes with an injury or limitation you have set.";
    if (kind === 'unknown') return "Volyume could not check this against your limitations yet.";
    return null;
  } catch (_e) {
    return null;
  }
}

// Compute muscle coverage: { [muscleKey]: count } sorted by count descending
function computeMuscleCoverage(exercises) {
  const counts = {};
  for (const { exercise } of exercises) {
    const muscle = exercise?.primaryMuscle;
    if (!muscle) continue;
    counts[muscle] = (counts[muscle] || 0) + 1;
  }
  return Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .map(([muscle, count]) => ({ muscle, count }));
}

// Factual chips only: NO balance warnings here (founder device-walk
// 2026-06-12). A split day is supposed to be "unbalanced": the old
// day-level heuristic told every generated Back + Delts day it had "no
// hamstring work" and a Chest + Arms day it had "no pulling work" -
// criticising the app's own plans with week-level logic applied to one
// day. Balance is the generator's job across the WEEK; authoring-time
// feedback lives in the manual builder.
// CP-10 batch G (2026-07-11): sibling function-component scope (not
// prop-drilled `live`/`t` from RoutineDetailScreen, matching
// NutritionTargetsScreen's MacroCard/WhySection precedent from batch E), own
// useTheme() call. Uses its own separate `tagStyles` block (not the main
// screen's `styles`), so it gets its own buildTagLiveStyles(t) below rather
// than sharing the main buildLiveStyles(t).
function MuscleTagRow({ exercises }) {
  const t = useTheme();
  const coverage = computeMuscleCoverage(exercises);

  if (coverage.length === 0) return null;

  return (
    <View style={tagStyles.section}>
      {/* Design audit r8 V-016: the title is a heading above the panel, as every other section's is. */}
      <SectionLabel variant="title" heading>Muscles worked</SectionLabel>
      <Card>
      {/* Design audit 2026-12-19 (#73): the counts are rows in the panel (name, then the count), not 25 px tinted
          tags, the only chip of that size in the app; amber and green no longer sit on a fact. O5's wording stays:
          the count says "exercises", never a bare multiplier. */}
      <View>
        {coverage.map(({ muscle, count }, i) => (
          <View key={muscle} accessible accessibilityLabel={`${muscleDisplayName(muscle)}, ${count} ${count === 1 ? 'exercise' : 'exercises'}`} style={[tagStyles.muscleRow, i > 0 && { borderTopColor: t.colors.borderSubtle, borderTopWidth: StyleSheet.hairlineWidth }]}>
            <Type role="label">{muscleDisplayName(muscle)}</Type>
            <Type role="detail" tone="muted">{count} {count === 1 ? 'exercise' : 'exercises'}</Type>
          </View>
        ))}
      </View>
      </Card>
    </View>
  );
}

// The row is one stop for a screen reader, so its name carries what the row draws under the exercise's name.
function spokenPrescription(row, servedSets, groupOrder, units) {
  const circuit = row?.groupKind === 'circuit';
  const sets = circuit ? row.recommendedSets : (servedSets ?? row.recommendedSets);
  const reps = String(formatRange(row.recommendedRepsMin, row.recommendedRepsMax)).replace(/\s*[-\u2013]\s*/, ' to ');
  const rest = circuit ? row.roundRestSeconds : row.restSeconds;
  const group = row.supersetGroupId ? groupOrder.indexOf(row.supersetGroupId) : -1;
  return [
    group >= 0 ? `${circuit ? 'Circuit' : 'Superset'} ${String.fromCharCode(65 + group)}` : null,
    `${sets} ${circuit ? (sets === 1 ? 'round' : 'rounds') : (sets === 1 ? 'set' : 'sets')}`,
    `${reps} reps`,
    rest ? `${rest} seconds rest${circuit ? ' between rounds' : ''}` : null,
    row.startingWeight > 0 ? `Start at ${kg(row.startingWeight, { units })}` : null,
  ].filter(Boolean).join(', ');
}

export default function RoutineDetailScreen({ navigation, route }) {
  const rowMenuRef = useRef(null);
  const toast = useToast();
  const { routineId } = route.params || {};
  // F7: subscribe to just these fields (a bare useAppStore() re-renders on every store mutation).
  const { user, userProfile, startWorkout, setSessionAdjustments, reduceMotion, units } = useAppStore(useShallow(s => ({
    user: s.user,
    userProfile: s.userProfile,
    startWorkout: s.startWorkout,
    setSessionAdjustments: s.setSessionAdjustments,
    reduceMotion: s.accessibility?.reduceMotion,
    units: s.units,
  })));
  // F-296: this routine's Start runs the one start path Today uses.
  const sessionStart = useSessionStart({
    navigation, userId: user?.id, startWorkout, setSessionAdjustments, toast,
  });
  const [routine, setRoutine] = useState(null);
  // D255: 'failed' is a read that threw with nothing to draw, 'missing' a workout that is not on this phone.
  const [loadState, setLoadState] = useState('loading');
  const hasRoutineRef = useRef(false);
  const [exercises, setExercises] = useState([]);
  const [showAddExercise, setShowAddExercise] = useState(false);
  const [allExercises, setAllExercises] = useState([]);
  const [editingExercise, setEditingExercise] = useState(null);
  const [editSets, setEditSets] = useState('');
  const [editRepsMin, setEditRepsMin] = useState('');
  const [editRepsMax, setEditRepsMax] = useState('');
  const [editRest, setEditRest] = useState('');
  // F-17 (docs/final-certification-2026-09-05/07-FINDINGS.md, evidence
  // A9): a circuit station's between-round rest, editable here for the
  // first time. The per-station rest field is inert on a circuit (the
  // live session reads roundRestSeconds, ActiveWorkoutScreen's fullRest),
  // so on a circuit this replaces it rather than sitting beside it.
  const [editRoundRest, setEditRoundRest] = useState('');
  const [editStartWeight, setEditStartWeight] = useState('');
  // Next moves box to box in the edit sheet; Save shows busy and runs once at a time.
  const editRepsMinRef = useRef(null);
  const editRepsMaxRef = useRef(null);
  const editRestRef = useRef(null);
  const editStartWeightRef = useRef(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const savingEditRef = useRef(false);
  const [swapState, setSwapState] = useState(null);
  const [swapCandidates, setSwapCandidates] = useState([]);
  // Lifts done lately that would also swap in, listed under the suggestions.
  const [swapRecent, setSwapRecent] = useState([]);
  // T2-08 (D112 R5, closes audit T2-08): how many structurally-valid
  // candidates the capability lane alone narrowed out of the ranked list
  // just built, so the sheet can say so instead of silently narrowing.
  const [swapNarrowedCount, setSwapNarrowedCount] = useState(0);
  // C9: the canonical intent state for this screen's swap sheet, and the
  // "you usually choose X here" offer, if the evidence has earned one.
  const [intentState, setIntentState] = useState(null);
  const [defaultProposal, setDefaultProposal] = useState(null);
  // EL-11: this plan's style pool key (from its programme tags), and
  // whether the sheet's "Show all exercises" has relaxed the restriction
  // for the currently open sheet.
  const [swapStylePoolKey, setSwapStylePoolKey] = useState(null);
  const [swapStyleShowAll, setSwapStyleShowAll] = useState(false);
  // Register D227 (spec F1): true while the sheet shows an AUTHORED plan's
  // closed list; the sheet then offers no way out to the full library.
  const [swapClosedList, setSwapClosedList] = useState(false);
  // Review fix 4: true when the plan's kind or facts could not be read, so no swap is offered.
  const [swapUnavailable, setSwapUnavailable] = useState(false);
  // Register D227 lane B (H9): this week's target effort on an authored plan.
  const [effortLine, setEffortLine] = useState(null);
  // D219 lane A4 (design 4.12, founder R10): every swap asks once, "Just this
  // session" or "From now on". This screen edits the plan, so a fresh sheet
  // starts at "From now on" (what a swap here has always done). The ref is what
  // handleConfirmSwap reads: the sheet's list cells and the full-library picker
  // call it from closures that outlive a re-render. swapPlanFactsRef holds the
  // plan's facts (version 2 only) for the muscle note.
  const [swapScope, setSwapScope] = useState(SWAP_SCOPE.PROGRAMME);
  const swapScopeRef = useRef(SWAP_SCOPE.PROGRAMME);
  const swapPlanFactsRef = useRef(null);
  // D222 phase 7 (R75): the open swap sheet's structure-plan filter, or null.
  const swapStructureFilterRef = useRef(null);
  function chooseSwapScope(value) {
    swapScopeRef.current = value;
    setSwapScope(value);
  }
  // A "Just this session" swap leaves the plan alone: it is held here, by the
  // slot's routine exercise id, and reaches the workout started from this screen
  // (handleStartWorkout). Leaving the screen drops it; the plan never held it.
  const [sessionSwaps, setSessionSwaps] = useState({});
  // D219 (design 4.9, review finding 3): { routine exercise id: sets } for the
  // ACTIVE plan the new planner built, the sets this week serves (the resolver
  // the logger and the mini bar read); null for every other plan, where the
  // stored counts are the plan's, as before.
  const [servedSets, setServedSets] = useState(null);
  const [showSwapPicker, setShowSwapPicker] = useState(false);
  // iOS cannot present a second native modal while the first is still up, so
  // the ranked swap sheet must fully dismiss BEFORE the full-library picker is
  // presented. This latch hides the ranked sheet; the sheet's onDismiss (iOS)
  // then opens the picker. Without it the "Search all exercises" button looked
  // dead and only fired the picker after the next tap dismissed the sheet.
  const [pendingSwapPicker, setPendingSwapPicker] = useState(false);
  const [isReordering, setIsReordering] = useState(false);
  // D35: edge auto-scroll for the reorder-mode ScrollView below.
  const { scrollRef, scrollOffset, onScroll, onContentSizeChange } = useDragAutoScrollBridge();
  // A4: division fingerprint line ("Built for Bikini: ..."), set only when
  // this routine belongs to the user's ACTIVE generated division plan.
  const [divisionLine, setDivisionLine] = useState(null);
  // C16 DIVISION (completion pass): the honest other half of the fingerprint.
  // Null whenever the plan carries every judged role, which is the norm.
  const [divisionGapLine, setDivisionGapLine] = useState(null);
  // CP-10 batch G (2026-07-11): live theme (src/hooks/useTheme.js).
  const t = useTheme();
  const live = useMemo(() => buildLiveStyles(t), [t]);

  // T2-32 (D112 R5): the exercise/id -> full library row map, the same
  // lookup handleOpenSwap already builds locally (byId) for
  // repeatedDefaultCandidate - lifted to component scope because the plan
  // markers below need it per row, not just inside the swap flow. Routine
  // rows carry partial exercise objects without the demand columns the
  // resolver needs, so every conflict check resolves through this map.
  const allExercisesById = useMemo(
    () => new Map(allExercises.map((e) => [e.id, e])),
    [allExercises],
  );

  // T2-32: the plan-view markers reuse the screen's own intent state
  // (refreshIntentState already loads it on mount) where it has resolved;
  // only before that first resolves does this load the capability state on
  // its own, so the very first paint is never left with no answer at all.
  const [fallbackCapState, setFallbackCapState] = useState(null);
  useEffect(() => {
    if (intentState?.capability || !user?.id) return undefined;
    let cancelled = false;
    (async () => {
      try {
        // eslint-disable-next-line global-require
        const { loadCapabilityResolveState } = require('../lib/capability/resolve');
        const state = await loadCapabilityResolveState(user.id, {});
        if (!cancelled) setFallbackCapState(state);
      } catch (_e) { /* best-effort: the row markers simply stay absent */ }
    })();
    return () => { cancelled = true; };
  }, [intentState?.capability, user?.id]);
  const planCapState = intentState?.capability ?? fallbackCapState ?? null;

  // Round 5 (R5-7): what serve would actually DO to each of this
  // routine's rows, so the caption never promises a swap the serve
  // layer will not make. The caption used to say "Swapped in sessions"
  // off the applied test alone; a row with no eligible substitute is
  // OMITTED at serve - or, when every row of the session is omitted,
  // served untouched under the never-served-empty fail-safe (D116) -
  // and three different serve outcomes shared one promise. This memo
  // runs the SAME computation serve runs (computeEffectiveSession under
  // the exported composed senior question - the substitute answer is
  // one answer, five consumers) once per state change, never per row
  // (I4: bestEligibleSubstitute scans the library, so an inline per-row
  // call on a list surface is not acceptable). Keyed by the routine
  // row's own id; rows the library cannot resolve are judged on what
  // they carry, exactly as serve judges them. Before the screen's
  // intent state resolves the map is null and the caption falls back to
  // its no-promise line - honest for the one paint it lasts.
  const capabilityServeOutcomes = useMemo(() => {
    if (!planCapState || planCapState.empty || !intentState || !exercises.length) return null;
    try {
      // eslint-disable-next-line global-require
      const { computeEffectiveSession, EFFECTIVE_EFFECT } = require('../lib/capability/effective');
      // eslint-disable-next-line global-require
      const { substituteSeniorQuestion } = require('../lib/sessionEffective');
      const hasApplied = (planCapState.restrictions ?? [])
        .some((r) => r.role === 'episode' && r.effectiveChoice === 'applied');
      if (!hasApplied) return null;
      const baseRows = exercises.map(({ exercise }) => ({
        exercise: allExercisesById.get(exercise?.id) ?? exercise,
      }));
      const view = computeEffectiveSession(
        baseRows, allExercises, planCapState,
        substituteSeniorQuestion(planCapState, intentState),
      );
      const failSafe = view.lines.length > 0
        && view.lines.every((l) => l.effect === EFFECTIVE_EFFECT.OMITTED);
      const out = new Map();
      view.lines.forEach((line, i) => {
        const reId = exercises[i]?.routineExercise?.id;
        if (!reId) return;
        if (failSafe) { out.set(reId, 'served'); return; }
        if (line.effect === EFFECTIVE_EFFECT.SUBSTITUTED) out.set(reId, 'substituted');
        else if (line.effect === EFFECTIVE_EFFECT.OMITTED) out.set(reId, 'omitted');
        else out.set(reId, 'served');
      });
      return out;
    } catch (_e) { return null; }
  }, [planCapState, intentState, exercises, allExercises, allExercisesById]);

  useEffect(() => {
    // Both are async and neither returns to a caller that could handle a
    // rejection, so both are terminated here. Without this an unexpected
    // throw is an unhandled rejection: invisible in release, and it leaves
    // the screen mid-load with nothing on it.
    lastMountLoadAtRef.current = Date.now();
    if (routineId) loadRoutine().catch((e) => logError('RoutineDetailScreen.loadRoutine', e, { routineId }));
    // C9: seed the intent state so a row already under an exclusion offers
    // "Allow again" straight away rather than only after a swap sheet opens.
    refreshIntentState().catch((e) => logError('RoutineDetailScreen.refreshIntentState', e, { routineId }));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routineId, user?.id]);

  // Round 6 (R6-2, staleness limb): re-read on every FOCUS, not only on
  // mount. This screen stays mounted in the Plans stack while the user
  // trains (it navigates to ActiveWorkout in another tab), so an episode
  // captured mid-session left the capability captions and the
  // serve-outcome memo speaking a pre-capture answer, with no refresh
  // path short of popping the screen.
  // Round 8 (B3, replacing round 7's isFocused arming - the round-8
  // review read the navigation source and showed that arming misfires
  // both ways: on a push isFocused() is already true when effects run
  // while the focus event arrives later, so the mount double-load
  // survived; and a screen mounted unfocused swallowed its first
  // genuine focus, which is the exact staleness R6-2 closed). The
  // mount-adjacent focus is deduped by a short burst window instead:
  // the mount effect stamps its load, and a focus event inside the
  // window is that same mount's echo. The window's failure mode is one
  // extra load (benign, the pre-B3 behaviour); a genuine return is
  // seconds later and ALWAYS reloads - correctness over perfect
  // dedupe, staleness never.
  const lastMountLoadAtRef = useRef(0);
  // Round 17 (Q1): orders every intentState write on this screen - the
  // shape ActiveWorkoutScreen's writers carry since rounds 14-16.
  const intentSeqRef = useRef(0);
  useEffect(() => {
    const unsubscribe = navigation.addListener('focus', () => {
      if (Date.now() - lastMountLoadAtRef.current < 800) return;
      if (routineId) loadRoutine().catch((e) => logError('RoutineDetailScreen.loadRoutine', e, { routineId }));
      refreshIntentState().catch((e) => logError('RoutineDetailScreen.refreshIntentState', e, { routineId }));
    });
    return unsubscribe;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [navigation, routineId, user?.id]);

  async function loadRoutine() {
    // Train-page audit 2026-08-26. These three reads had no try/catch, and the
    // useEffect above calls loadRoutine() without a .catch(), so any read
    // failure became an unhandled rejection: the screen sat on its skeleton
    // for ever with no message, no toast and no way to retry but leaving and
    // coming back. `routine` stays null, so even the "no exercises" empty
    // state never rendered. Per CLAUDE.md a user-facing failure gets a calm
    // toast, never silence.
    let r;
    let withExercises;
    let all;
    try {
      r = await getRoutineById(routineId);
      if (!r) {
        hasRoutineRef.current = false;
        setRoutine(null);
        setLoadState('missing');
        return;
      }
      withExercises = await getRoutineExercisesWithDetails(routineId);
      all = await getAllExercises();
    } catch (e) {
      logError('RoutineDetailScreen.loadRoutine', e, { routineId });
      // With the workout already on screen the rows stay and a toast says the re-read failed; with nothing to
      // draw, the placeholder gives way to the failure and its Try again.
      if (hasRoutineRef.current) toast.show("Could not load this workout. Please try again.", { variant: 'error' });
      else setLoadState('failed');
      return;
    }
    // D219 (design 4.9: one number everywhere; review finding 3): the stored
    // count is WEEK 1's. For the active plan the new planner built, each row shows
    // what this week serves, from getCurrentWeekPlanSets, the logger's own
    // resolver run on these rows (null for any other plan and on any failure,
    // which keeps the stored counts as before). The edit sheet below still edits
    // and records the stored/typed count.
    let served = null;
    try {
      served = user?.id ? await getCurrentWeekPlanSets({ userId: user.id, routineId, rows: withExercises }) : null;
    } catch (e) {
      logError('RoutineDetailScreen.servedSets', e, { routineId });
    }
    hasRoutineRef.current = true;
    setRoutine(r);
    setLoadState('ready');
    setExercises(withExercises);
    setServedSets(served);
    setAllExercises(all);

    // Register D227 lane B (spec H9, A6): on the active AUTHORED plan the
    // session's plan screen states this week's target effort in one plain
    // line (the logger's own effort line stays retired, 2026-08-17). Best
    // effort: the line is simply absent on any other plan or a failed read.
    try {
      // eslint-disable-next-line global-require
      const { loadAuthoredContext } = require('../lib/library/authoredCoachIO');
      const ctx = user?.id && r?.programmeId ? await loadAuthoredContext(user.id) : null;
      setEffortLine(ctx && ctx.programmeId === r.programmeId
        ? authoredWeekEffortLine(ctx.facts, { routineId, phase: ctx.phase })
        : null);
    } catch (_e) { setEffortLine(null); }

    // A4: division fingerprint. Pure re-presentation of the volume overlay
    // the generator already applied to this plan: diff the division plan's
    // weekly set counts against the general plan for the SAME profile inputs.
    // The engine is deterministic, so this recomputes exactly what was
    // applied ONLY when fed the same generation library the generator saw
    // (filtered below - R7-2); fed the raw library it described a plan
    // generation never built. Only shown when this routine is part of the
    // ACTIVE generated division plan; best-effort, the line simply stays
    // absent on failure.
    try {
      const goal = userProfile?.trainingGoal;
      const active = r.programmeId && user?.id
        ? await getActivePlan(user.id).catch(() => null)
        : null;
      if (active && r.programmeId === active.id && planWearsDivision(active.name, goal)) {
        const inputs = buildPlanInputs(userProfile);
        // Round 7 (R7-2, closes T1-02's SECOND named path - the design
        // ruling said "both divisionDiff raw paths" and only the
        // heatmap's was rerouted): the recompute runs over the SAME
        // generation library the plan generator used - filtered by
        // equipment, preference AND capability, under the block-scoped
        // intent state (loadScopedIntentState, the R6-1 loader). Fed the
        // raw library, the fingerprint described a plan generation never
        // built, and the coverage line named "Injuries and limitations" as a cause
        // it never checked. Best-effort on failure: the lines render
        // ABSENT (round 8's A1 posture, stated below) - the round-7
        // wording here claimed a raw-library fallback that no longer
        // exists (round 10, contradiction class of evidence rule 2).
        let scoped = null;
        try {
          // eslint-disable-next-line global-require
          const { loadScopedIntentState } = require('../lib/sessionEffective');
          scoped = await loadScopedIntentState(user.id);
        } catch (_) { scoped = null; }
        // Round 8 (A1): an UNAVAILABLE lane read is a failed read. The
        // old fallback rendered the lines from the raw library - a
        // fingerprint of a plan generation never built - so the lines
        // now stay absent instead, which is this block's own stated
        // posture for every other failure.
        if (!scoped || scoped.unavailable || scoped.capability?.unavailable) {
          setDivisionLine(null);
          setDivisionGapLine(null);
        } else {
          // eslint-disable-next-line global-require
          const { filterLibraryForGeneration } = require('../lib/exercise/generation');
          const generationLibrary = filterLibraryForGeneration(all, scoped).library;
          // Round 8 (A1): the recompute carries generation's other
          // inputs too - the demonstrated structure and the canonical
          // name set - through the same exported code paths generation
          // uses. The one input that is rebuild-time-only (reviewed
          // replacement omissions, which live inside a continuity
          // proposal) is stated on the scorecard, never approximated.
          let extras = {};
          try {
            // eslint-disable-next-line global-require
            const { readDemonstratedStructure, canonicalNameSet } = require('../lib/planAutoGen');
            extras = {
              canonicalNames: canonicalNameSet(all),
              demonstratedStructure: await readDemonstratedStructure(user.id, inputs?.daysPerWeek),
            };
          } catch (_) { extras = {}; }
          const diff = inputs ? computeDivisionDiff({ ...inputs, ...extras, exerciseLibrary: generationLibrary }) : null;
          setDivisionLine(diff ? divisionFingerprintLine(goal, diff) : null);
          const coverage = inputs
            ? computeDivisionCoverage({ ...inputs, ...extras, exerciseLibrary: generationLibrary })
            : null;
          setDivisionGapLine(divisionCoverageLine(goal, coverage));
        }
      } else {
        setDivisionLine(null);
        setDivisionGapLine(null);
      }
    } catch (_) {
      setDivisionLine(null);
      setDivisionGapLine(null);
    }
  }

  // R9 (D70): commit-with-undo replaces the old blocking confirm + silent
  // success. Removing an exercise from a template is trivially reversible
  // (all its targets live on the captured row), so per the house rule the
  // write lands immediately and the 8-second undo toast re-adds it with
  // every field intact - alerts stay reserved for irreversible actions.
  async function removeExercise(routineExercise, exerciseName) {
    // D222 phase 7 (R77): on a plan the structure engine built, a removal
    // that goes beyond the plan's checks (a muscle falling below its minimum)
    // is made only once the person keeps it, after the plain reason; it then
    // leaves the plan's structure too. Any other plan: as before.
    const programmeId = routine?.programmeId ?? null;
    const gate = await confirmStructureChange(programmeId, { kind: 'removeExercise', ref: { routineExerciseId: routineExercise.id } });
    if (!gate.proceed) return;
    haptics.commit();
    const captured = { ...routineExercise };
    await removeExerciseFromRoutine(routineExercise.id);
    let structureBefore = null;
    if (gate.structure) {
      structureBefore = await saveStructureRemove(programmeId, routineExercise.id)
        .catch((e) => { logError('RoutineDetailScreen.structureRemove', e, { routineId }); return null; });
    }
    await loadRoutine();
    toast.show(`${exerciseName || 'Exercise'} removed.`, {
      variant: 'undo',
      action: {
        label: 'Undo',
        onPress: async () => {
          try {
            const restored = await addExerciseToRoutine(
              captured.routineId ?? routineId,
              captured.exerciseId,
              captured.orderInRoutine ?? exercises.length,
              captured.recommendedRepsMin ?? 6,
              captured.recommendedRepsMax ?? 12,
              captured.notes ?? null,
              captured.recommendedSets ?? 3,
              captured.startingWeight ?? null,
              captured.restSeconds ?? null,
              captured.supersetGroupId ?? null,
              true,
              captured.selectionReason ?? null,
              // A circuit station comes back as one, with its round rest.
              captured.groupKind ?? null,
              captured.roundRestSeconds ?? null,
            );
            // Close-review fix (R9): a reorder inside the undo window
            // renumbers the list densely, so the captured slot may now be
            // occupied and ORDER BY order_in_routine has no tiebreak - the
            // restored row's position would be implementation-defined.
            // Renumber deterministically: sort by order with the restored
            // row winning its captured slot, then persist only the rows
            // whose index actually changed.
            const rows = await getRoutineExercisesWithDetails(captured.routineId ?? routineId);
            const sorted = [...rows].sort((a, b) => {
              const ao = a.routineExercise.orderInRoutine ?? 0;
              const bo = b.routineExercise.orderInRoutine ?? 0;
              if (ao !== bo) return ao - bo;
              if (a.routineExercise.id === restored?.id) return -1;
              if (b.routineExercise.id === restored?.id) return 1;
              return 0;
            });
            for (let i = 0; i < sorted.length; i++) {
              if ((sorted[i].routineExercise.orderInRoutine ?? 0) !== i) {
                await updateRoutineExerciseOrder(sorted[i].routineExercise.id, i);
              }
            }
            // D222 phase 7 (R77): the structure takes the exercise back, on its restored row.
            if (structureBefore && restored?.id) {
              await restoreStructureRemove(programmeId, structureBefore, captured.id, restored.id);
            }
            await loadRoutine();
          } catch (_) { /* best effort - the toast window may outlive the screen */ }
        },
      },
    });
  }

  // Writes ONE exercise at position `at` through the existing path (structure gate, then the row write).
  // Returns true when the row was written, false when the person declined the structure change.
  // Throws on a write failure so the caller decides how to say it.
  async function writeExercise(exercise, at) {
    // D222 phase 7 (R77): on a plan the structure engine built, the new
    // exercise takes the ladder for its sets (3, the row's default) and an
    // addition that goes beyond the plan's checks is made only once the
    // person keeps it, after the plain reason. Any other plan: as before.
    const programmeId = routine?.programmeId ?? null;
    const asStructure = structureExerciseFromRow(exercise);
    const gate = await confirmStructureChange(programmeId, {
      kind: 'addExercise', routineId, exercise: asStructure, sets: 3,
    });
    if (!gate.proceed) return false;
    haptics.selection();
    const created = await addExerciseToRoutine(
      routineId,
      exercise.id,
      at,
      exercise.defaultRepMin || 6,
      exercise.defaultRepMax || 12,
    );
    if (gate.structure && asStructure && created?.id) {
      await saveStructureAdd(programmeId, { routineId, exercise: asStructure, sets: 3, routineExerciseId: created.id })
        .catch((e) => logError('RoutineDetailScreen.structureAdd', e, { routineId }));
    }
    return true;
  }

  async function addExercise(exercise) {
    const wrote = await writeExercise(exercise, exercises.length);
    if (!wrote) return;
    setShowAddExercise(false);
    await loadRoutine();
  }

  // Q-2 (usability round one, 2026-12-20): the picker's multi-pick. The ticked exercises are written one after
  // another, awaited in sequence, so order_in_routine follows tick order; one reload at the end. A failed write is
  // counted, the ones already written stay, and ONE toast says how many were added.
  async function addExercises(picked) {
    const list = Array.isArray(picked) ? picked : [];
    let at = exercises.length;
    let added = 0;
    let failed = 0;
    for (const exercise of list) {
      try {
        const wrote = await writeExercise(exercise, at);
        if (wrote) { at += 1; added += 1; }
      } catch (e) {
        failed += 1;
        logError('RoutineDetailScreen.addExercises', e, { routineId });
      }
    }
    setShowAddExercise(false);
    await loadRoutine();
    if (failed > 0) {
      toast.show(
        added > 0
          ? `Added ${added} of ${list.length} exercises. The rest could not be added, so try them again.`
          : 'Those exercises could not be added. Please try again.',
        { variant: 'warning' },
      );
    }
  }

  // Typed in the gym unit (pounds for a pound reader), stored in kilograms (F-174).
  // An untouched box keeps the stored kilograms (no display rounding round trip).
  function startWeightKg(text) {
    const unit = gymUnitFor(units);
    const stored = editingExercise?.routineExercise?.startingWeight;
    const typed = parseDecimalInput(text);
    return unit === 'lbs' ? entryTextToStoredKg(text, unit, stored) : typed;
  }

  function openEdit(routineExercise, exercise) {
    setEditingExercise({ routineExercise, exercise });
    setEditSets(String(routineExercise.recommendedSets ?? 3));
    setEditRepsMin(String(routineExercise.recommendedRepsMin ?? 6));
    setEditRepsMax(String(routineExercise.recommendedRepsMax ?? 12));
    setEditRest(String(routineExercise.restSeconds ?? ''));
    setEditRoundRest(String(routineExercise.roundRestSeconds ?? ''));
    setEditStartWeight(kgToEntryText(routineExercise.startingWeight ?? '', gymUnitFor(units)));
  }

  // F-17 (evidence A9): the members of the circuit this edit belongs to, in
  // routine order. EL-9 keeps rounds equal within a circuit, and nothing
  // enforced that here before - one station's rounds could diverge from its
  // siblings' with no way to notice. Rounds and round rest are therefore
  // written to EVERY member; reps and start weight stay per-station.
  const editingIsCircuit = editingExercise?.routineExercise?.groupKind === 'circuit';
  const editingCircuitMembers = editingIsCircuit
    ? exercises
      .map(row => row.routineExercise)
      .filter(re => re && re.supersetGroupId
        && re.supersetGroupId === editingExercise.routineExercise.supersetGroupId)
    : [];

  async function saveEdit() {
    if (!editingExercise) return;
    const sets = parseInt(editSets, 10);
    let repsMin = parseInt(editRepsMin, 10);
    let repsMax = parseInt(editRepsMax, 10);
    // WAVE-A-FINDINGS.md STATE_DEFECT (:296-311): this used to return
    // silently on invalid input (0/NaN), leaving the BottomSheet open with
    // no visible reason nothing happened. Every sibling save path in this
    // wave (ManualBuilderScreen.validate) shows a warning toast instead.
    if (!sets || !repsMin || !repsMax) {
      if (editingIsCircuit) {
        toast.show('Enter a value for rounds and reps before saving', { variant: 'warning' });
        return;
      }
      toast.show('Enter a value for sets and reps before saving', { variant: 'warning' });
      return;
    }
    // The rep range stays coherent, as in the plan builder: the box the person changed gives way, so a saved
    // target can never read "12-8 reps".
    if (repsMin > repsMax) {
      const onlyMinChanged = repsMin !== Number(editingExercise.routineExercise.recommendedRepsMin ?? 6)
        && repsMax === Number(editingExercise.routineExercise.recommendedRepsMax ?? 12);
      if (onlyMinChanged) repsMin = repsMax;
      else repsMax = repsMin;
    }
    if (editingIsCircuit) {
      // F-17 / EL-9 equal-rounds law: rounds and round rest belong to the
      // CIRCUIT, so they are written to every station in the group. The
      // per-station rest is left alone entirely - it is inert on a circuit
      // and the sheet no longer shows it, so it must not be nulled either.
      const roundRest = editRoundRest ? parseInt(editRoundRest, 10) : null;
      await updateRoutineExercise(editingExercise.routineExercise.id, {
        recommendedSets: sets,
        recommendedRepsMin: repsMin,
        recommendedRepsMax: repsMax,
        roundRestSeconds: roundRest,
        startingWeight: editStartWeight ? startWeightKg(editStartWeight) : null,
      });
      for (const member of editingCircuitMembers) {
        if (member.id === editingExercise.routineExercise.id) continue;
        // eslint-disable-next-line no-await-in-loop
        await updateRoutineExercise(member.id, {
          recommendedSets: sets,
          roundRestSeconds: roundRest,
        });
      }
    } else {
      // D222 phase 7 (R76): on a plan the structure engine built, a typed
      // count that goes beyond the plan's checks is saved only once the person
      // keeps it, after the plain reason. Every other plan answers at once.
      const setsChanged = sets !== Number(editingExercise.routineExercise.recommendedSets);
      let typedConfirmed = false;
      if (setsChanged && routine?.programmeId) {
        const gate = await confirmStructureChange(routine.programmeId, {
          kind: 'setSets', ref: { routineExerciseId: editingExercise.routineExercise.id }, count: sets,
        });
        if (!gate.proceed) return;
        typedConfirmed = gate.structure?.verdict === 'confirm';
      }
      await updateRoutineExercise(editingExercise.routineExercise.id, {
        recommendedSets: sets,
        recommendedRepsMin: repsMin,
        recommendedRepsMax: repsMax,
        restSeconds: editRest ? parseInt(editRest, 10) : null,
        startingWeight: editStartWeight ? startWeightKg(editStartWeight) : null,
      });
      // D219 (design 4.3): a set count the person typed themselves is theirs for
      // the rest of the block. On a plan the new planner built it is recorded in
      // the plan's facts, so every week serves it as typed (no climb on top of
      // it, and the planner's caps never trim it). Only a CHANGED count counts
      // as typed: editing reps or rest alone must not freeze the plan's own sets.
      // Any other plan is untouched (recordTypedSetCount answers false). A
      // failure here is logged and never blocks the edit: the routine row above
      // is already saved.
      if (sets !== Number(editingExercise.routineExercise.recommendedSets)) {
        try {
          await recordTypedSetCount(routine?.programmeId, editingExercise.routineExercise.id, sets);
          // D222 phase 7 (R76): the call above records every count that
          // passes a structure plan's checks; one beyond them, kept by the
          // person after the reason, is theirs and is recorded here.
          if (typedConfirmed) await keepTypedStructureCount(routine?.programmeId, editingExercise.routineExercise.id, sets);
        } catch (e) {
          logError('RoutineDetailScreen.recordTypedSetCount', e, { routineId });
        }
      }
    }
    setEditingExercise(null);
    await loadRoutine();
  }

  // A write that fails says so and leaves the sheet open with what was typed.
  async function handleSaveEdit() {
    if (savingEditRef.current) return;
    savingEditRef.current = true;
    setSavingEdit(true);
    try {
      await saveEdit();
    } catch (e) {
      logError('RoutineDetailScreen.saveEdit', e, { routineId });
      toast.show('Could not save your changes. Please try again.', { variant: 'error' });
    } finally {
      savingEditRef.current = false;
      setSavingEdit(false);
    }
  }

  async function handleOpenSwap(routineExercise, exercise, { relaxStyle = false } = {}) {
    // Round 17 (Q1): tap-time sequence participation, both directions -
    // the sheet's read wins over anything in flight at the tap, and a
    // load the user triggers after the tap wins over the sheet's.
    const swapSeq = ++intentSeqRef.current;
    let all = allExercises.length ? allExercises : await getAllExercises();
    const otherIds = exercises
      .map(({ exercise: ex }) => ex?.id)
      .filter(id => id && id !== exercise?.id);
    // EL-11: does this routine's plan carry a style:<pool> tag? Best-effort
    // and additive - a read failure just means no style restriction, same
    // as an ordinary plan.
    let styleKey = null;
    try {
      const programmeRow = routine?.programmeId ? await getProgrammeById(routine.programmeId) : null;
      styleKey = styleKeyFromTags(programmeRow?.tags);
    } catch (_) { styleKey = null; }
    setSwapStylePoolKey(styleKey);
    setSwapStyleShowAll(relaxStyle);
    // D219 lane A4 (design 4.12): a fresh open starts at "From now on"; a re-open
    // to show every exercise keeps the choice already made. The plan's facts (the
    // new planner's only) are read for the note on an exercise of another muscle.
    if (!relaxStyle) chooseSwapScope(SWAP_SCOPE.PROGRAMME);
    swapPlanFactsRef.current = null;
    // Register D227 (spec F1): an AUTHORED plan offers only the listed
    // substitutions of this exercise's slot; nothing relaxes it. Null (no
    // restriction) for every other plan, exactly as before.
    // Review fix 4: when the plan is authored, or its kind cannot be read, a
    // failed facts read offers no swap at all (fail closed). A hand-added
    // exercise is offered only the listed options of slots with its muscle.
    let closedPool = null;
    let unavailable = false;
    if (routine?.programmeId) {
      try {
        const state = authoredPlanState(await getProgrammeById(routine.programmeId));
        const facts = await getProgrammePlanFacts(routine.programmeId);
        swapPlanFactsRef.current = facts?.version === 2 ? facts : null;
        if (state === 'unknown') unavailable = true;
        if (state === 'authored') {
          closedPool = authoredSwapOptions(facts, exercise?.id, { routineId, muscle: exercise?.primaryMuscle ?? null });
          if (closedPool == null) unavailable = true;
        }
      } catch (_) { swapPlanFactsRef.current = null; unavailable = true; }
    }
    if (unavailable) closedPool = new Set();
    setSwapUnavailable(unavailable);
    setSwapClosedList(closedPool != null);
    // The candidates themselves are narrowed, so the ranking below is exactly
    // the one every other plan runs (swapSheetCapabilityNarrowing guard).
    if (closedPool) all = all.filter((e) => closedPool.has(e?.id));
    const stylePool = (styleKey && !relaxStyle) ? stylePoolFor(styleKey) : null;
    // C9 Work 3: structural suitability still decides WHICH exercises are
    // valid replacements - that judgement stays in swapEngine. The personal
    // layer only re-orders inside that list and explains the order, so no
    // amount of history can promote a structurally wrong exercise. Ask for
    // a wider slate than we show, since the personal pass may drop
    // excluded ones.
    const ranked = rankSwaps(exercise, all, {
      excludeIds: otherIds,
      numResults: 24,
      // Founder report 2026-08-19: swapping with Machines & Cables selected
      // still offered Barbell Back Squat, because no swap surface passed the
      // athlete's equipment at all and rankSwaps defaults to no filter.
      // Undefined profile means no filter, exactly as before.
      equipment: userProfile?.equipment ?? null,
      stylePool,
    });
    let ordered = ranked.slice(0, 12);
    let proposal = null;
    // T2-08 (D112 R5, closes audit T2-08): declared outside the try, exactly
    // like ordered/proposal above, so a personalisation failure still leaves
    // a safe default (0 = say nothing) rather than a stale count from a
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
        fromExerciseId: exercise?.id, routineId,
      }).slice(0, 12);
      // Work 6: only OFFER a default once the same deliberate choice has
      // repeated. Never automatic, never after one swap.
      // CC27: the library lookup upgrades the id-level answer to the
      // SENIOR question, so a capability- or family-blocked movement is
      // never proposed as a default (section 9.2.3).
      const byId = new Map(all.map((e) => [e.id, e]));
      proposal = repeatedDefaultCandidate(state, exercise?.id, {
        routineId, getExercise: (id) => byId.get(id) ?? null,
      });
      // T2-08: counted over the STRUCTURAL list (ranked), before
      // rankPersonalised's senior question (isEligibleExercise ->
      // isCapabilityEligible) narrows it into `ordered` - this is exactly
      // the set that would otherwise vanish from the sheet unremarked.
      if (state?.capability && !state.capability.empty) {
        // eslint-disable-next-line global-require
        const { capabilityBlockReason } = require('../lib/capability/resolve');
        narrowedCount = ranked.filter((c) => capabilityBlockReason(state.capability, c.exercise) !== null).length;
      }
      // Round 17 (Q1): guarded write - a load the user triggered after
      // this tap carries a higher sequence and wins.
      if (swapSeq === intentSeqRef.current) setIntentState(state);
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
    // D222 phase 7 (R75): on a plan the structure engine built, only exercises
    // that go in without breaking the plan's checks are offered; the same
    // filter guards a pick from the full library (handleConfirmSwap).
    swapStructureFilterRef.current = null;
    // The whole library through the same ranking and the person's own limits: what fills the list again and what Recent
    // is picked from.
    const wideRanked = rankSwaps(exercise, all, {
      excludeIds: otherIds, numResults: all.length, equipment: userProfile?.equipment ?? null, stylePool,
    });
    const wide = intent ? rankPersonalised(intent, wideRanked, { fromExerciseId: exercise?.id, routineId }) : wideRanked;
    let planAllows = null;
    try {
      const allowed = await structureSwapFilter(routine?.programmeId ?? null, {
        routineId, routineExerciseId: routineExercise?.id ?? null, exerciseId: exercise?.id ?? null,
      });
      if (allowed) {
        swapStructureFilterRef.current = allowed;
        ordered = ordered.filter((c) => allowed(c.exercise));
        planAllows = allowed;
        // The checks ran after the first twelve were taken, which left a coach-built plan a short list: fill it again
        // from the rest of the ranking.
        ordered = topUpSuggestions({ original: exercise, offered: ordered, wide, allowed, limit: 12 });
        if (proposal?.exerciseId && !allowed(all.find((e) => e.id === proposal.exerciseId) ?? { id: proposal.exerciseId })) proposal = null;
      }
    } catch (e) { logError('RoutineDetailScreen.structureSwapFilter', e, { routineId }); }
    let recent = [];
    if (user?.id) {
      const [recentIds, usage] = await Promise.all([
        getRecentlyUsedExerciseIds(user.id).catch(() => []), getExerciseUsageStats(user.id).catch(() => []),
      ]);
      recent = recentSwaps({
        original: exercise,
        exercises: wide.map((c) => c.exercise),
        allowed: planAllows,
        recentIds: buildRecentAndFrequentIds(recentIds, usage),
        excludeIds: ordered.map((c) => c.exercise?.id),
      });
    }
    setSwapRecent(recent.map((e) => wide.find((c) => c.exercise?.id === e.id)));
    setSwapCandidates(ordered);
    setDefaultProposal(proposal);
    setSwapNarrowedCount(narrowedCount);
    setSwapState({ routineExerciseId: routineExercise.id, exercise });
  }

  /**
   * The two avoidance strengths, plus "allow again" when the exercise is
   * already under an intent. Restoration is offered in the same place the
   * exclusion was set, so it is never hard to find.
   */
  function openAvoidSheet(routineExercise, exercise) {
    const current = intentState ? intentFor(intentState, exercise?.id) : null;
    if (current) {
      appAlert(
        `${exercise.name} is set aside`,
        'Volyume is leaving it out of suggestions. Your logged sets, records and progress for it are untouched.',
        [
          { text: 'Close', style: 'cancel' },
          {
            text: 'Allow again',
            onPress: async () => {
              try {
                await clearExerciseIntent(user.id, exercise.id);
                await refreshIntentState();
                toast.show(`Volyume can suggest ${exercise.name} again.`, { variant: 'success' });
              } catch (_) { /* best effort */ }
            },
          },
          {
            text: 'Avoid this movement pattern...',
            onPress: () => openPatternAvoidSheet(exercise),
          },
        ],
      );
      return;
    }
    appAlert(
      `Stop suggesting ${exercise.name}?`,
      'Your logged sets, records and progress for it stay exactly as they are. This only changes what Volyume offers you.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Avoid for this block',
          onPress: () => handleExcludeExercise(routineExercise, exercise, EXERCISE_INTENT.AVOIDED_BLOCK),
        },
        {
          text: "Do not suggest it",
          onPress: () => handleExcludeExercise(routineExercise, exercise, EXERCISE_INTENT.EXCLUDED),
        },
        {
          text: 'Avoid this movement pattern...',
          onPress: () => openPatternAvoidSheet(exercise),
        },
      ],
    );
  }

  /**
   * D107-2: the movement-PATTERN mirror of openAvoidSheet above, one level
   * up - constrains every exercise in the family (movementFamilyOf), not
   * just this one. Reachable from the same long-press entry point.
   */
  function openPatternAvoidSheet(exercise) {
    const family = movementFamilyOf(exercise);
    if (!family) {
      toast.show("This exercise does not belong to a movement group, so there is nothing to avoid.", { variant: 'warning' });
      return;
    }
    const label = familyLabel(family) ?? family;
    if (intentState && isFamilyBlocked(intentState, family)) {
      appAlert(
        `Avoiding ${label}`,
        'Volyume is leaving every exercise in this movement pattern out of suggestions. Your logged sets, records and progress stay exactly as they are.',
        [
          { text: 'Close', style: 'cancel' },
          {
            text: 'Allow again',
            onPress: async () => {
              try {
                await clearMovementPatternAvoid(user.id, family);
                await refreshIntentState();
                toast.show(`Volyume can suggest ${label} again.`, { variant: 'success' });
              } catch (_) { /* best effort */ }
            },
          },
        ],
      );
      return;
    }
    appAlert(
      `Avoid ${label}?`,
      'This leaves every exercise in this movement pattern out of suggestions, not just this one. Your logged sets, records and progress stay exactly as they are, and nothing already in this plan is changed automatically.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: '7 days', onPress: () => handleSetPatternAvoid(family, label, 7) },
        { text: '14 days', onPress: () => handleSetPatternAvoid(family, label, 14) },
        { text: '30 days', onPress: () => handleSetPatternAvoid(family, label, 30) },
        { text: 'For this block', onPress: () => handleSetPatternAvoid(family, label, 'this_block') },
        { text: 'Indefinitely', onPress: () => handleSetPatternAvoid(family, label, 'indefinite') },
      ],
    );
  }

  async function handleSetPatternAvoid(family, label, duration) {
    if (!user?.id) return;
    try {
      const block = duration === 'this_block' ? await getActiveBlock(user.id) : null;
      await setMovementPatternAvoid(user.id, family, duration, { activeMesocycleId: block?.id ?? null });
      await refreshIntentState();
      const durationCopy = duration === 'indefinite' ? ''
        : duration === 'this_block' ? ' for this block'
        : ` for ${duration} days`;
      toast.show(`Volyume will avoid ${label}${durationCopy}.`, { variant: 'success' });
    } catch (e) {
      logError('RoutineDetailScreen.handleSetPatternAvoid', e, { userId: user?.id });
      toast.show('That did not save. Please try again.', { variant: 'error' });
    }
  }

  async function refreshIntentState() {
    // Round 17 (Q1): the same sequence guard ActiveWorkoutScreen's
    // intent writers gained in rounds 14-16 - this screen's mount,
    // focus and swap-sheet reads used to write intentState unordered,
    // so an older read landing late could restore a pre-capture
    // capability state behind every plan caption and the serve-outcome
    // memo.
    const seq = ++intentSeqRef.current;
    try {
      const block = user?.id ? await getActiveBlock(user.id) : null;
      const state = await loadExerciseIntentState(user?.id, { activeMesocycleId: block?.id ?? null });
      if (seq === intentSeqRef.current) setIntentState(state);
    } catch (_) { /* additive */ }
  }

  /**
   * C9 Work 2: record what the user asked for, and - because this exercise
   * is already IN the plan - ask before touching the plan itself. Excluding
   * never mutates a plan on its own (founder law 5).
   */
  async function handleExcludeExercise(routineExercise, exercise, kind) {
    if (!user?.id || !exercise?.id) return;
    try {
      const block = kind === EXERCISE_INTENT.AVOIDED_BLOCK ? await getActiveBlock(user.id) : null;
      await setExerciseIntent(user.id, exercise.id, kind, {
        scopeMesocycleId: block?.id ?? null,
      });
      const label = kind === EXERCISE_INTENT.EXCLUDED
        ? `Volyume will stop suggesting ${exercise.name}.`
        : `Volyume will leave ${exercise.name} out for this block.`;
      await refreshIntentState();
      appAlert(
        label,
        'It is still in this plan. Replace it here too?',
        [
          { text: 'Keep current plan', style: 'cancel' },
          { text: 'Choose replacement', onPress: () => handleOpenSwap(routineExercise, exercise) },
        ],
      );
      await loadRoutine();
    } catch (e) {
      logError('RoutineDetailScreen.handleExcludeExercise', e, { userId: user?.id });
      toast.show('That did not save. Please try again.', { variant: 'error' });
    }
  }

  // R9 (D70): the swap commits immediately with an undo toast (swapping
  // back is the exact inverse write), replacing the old blocking confirm +
  // silent success. D219 lane A4 (design 4.12): sets and reps stay the same
  // either way, and the person chose the scope on the sheet: "From now on"
  // writes the plan (applyExerciseSwap), "Just this session" leaves it alone.
  async function handleConfirmSwap(newExercise) {
    if (!swapState) return;
    // D222 phase 7 (R75): a pick that would break a structure plan's checks
    // does not go in (the list never offers one; this guards the full library).
    if (swapStructureFilterRef.current && newExercise && !swapStructureFilterRef.current(newExercise)) {
      toast.show(SWAP_BLOCKED, { variant: 'info' });
      return;
    }
    const originalId = swapState.exercise?.id;
    const originalName = swapState.exercise?.name || 'exercise';
    const rowId = swapState.routineExerciseId;
    // The swap clears the start weight and may change the rest: Undo gives both back.
    const rowBefore = exercises.find((row) => row.routineExercise?.id === rowId)?.routineExercise ?? null;
    haptics.selection();
    // Re-linking a broken row repairs the plan, so it is always permanent.
    const toPlan = !!swapState.exercise?.unresolved || swapScopeRef.current === SWAP_SCOPE.PROGRAMME;
    const closeSheet = () => {
      setSwapState(null);
      setSwapCandidates([]);
      setDefaultProposal(null);
      setSwapStylePoolKey(null);
      setSwapStyleShowAll(false);
      setShowSwapPicker(false);
      setPendingSwapPicker(false);
    };
    if (!toPlan) {
      // Just this session: the plan is untouched. The choice is held for the
      // workout started from this screen, and logged as a session swap then.
      setSessionSwaps((prev) => ({ ...prev, [rowId]: { exercise: newExercise } }));
      closeSheet();
      toast.show(`${newExercise.name} will replace ${originalName} when you start this workout from here. Your plan is unchanged.`, {
        variant: 'undo',
        action: {
          label: 'Undo',
          onPress: () => setSessionSwaps((prev) => {
            const { [rowId]: _gone, ...rest } = prev;
            return rest;
          }),
        },
      });
      return;
    }
    let res = null;
    try {
      // C9 Work 3: the swap IS the evidence. Recorded with its context (which
      // exercise it replaced, in which routine) so preference stays
      // contextual - "usually chosen instead of A here", never "the user
      // prefers B". Only real actions write here; ranking never does.
      //
      // C16 quality law 1: PROGRAMME scope. This one really did edit the
      // plan, so it is the kind of swap that may legitimately count as
      // negative preference. EL-11: a swap made while the sheet was still
      // restricted to the plan's style pool (not relaxed via "Show all
      // exercises") stays inside the pool, so it is not preference evidence.
      res = await applyExerciseSwap({
        userId: user?.id,
        scope: SWAP_SCOPE.PROGRAMME,
        routineId,
        routineExerciseId: rowId,
        fromExercise: swapState.exercise,
        toExercise: newExercise,
        causeOverride: (swapStylePoolKey && !swapStyleShowAll) ? 'style' : null,
      });
    } catch (e) {
      logError('RoutineDetailScreen.handleConfirmSwap', e, { routineId, routineExerciseId: rowId });
      toast.show('That swap did not save. Please try again.', { variant: 'error' });
      return;
    }
    const proposal = defaultProposal;
    closeSheet();
    // The plan's row now holds the exercise the person chose for good, so an
    // earlier one-off for this row is superseded.
    setSessionSwaps((prev) => {
      if (!(rowId in prev)) return prev;
      const { [rowId]: _superseded, ...rest } = prev;
      return rest;
    });
    await loadRoutine();
    // Work 6: after a repeatedly-chosen replacement, OFFER to make it the
    // default. Never automatic, and the user can decline or change it later.
    if (proposal && originalId && proposal.exerciseId === newExercise.id) {
      appAlert(
        `You usually choose ${newExercise.name} here.`,
        'Use it as the default when this exercise comes up?',
        [
          { text: 'Keep current', style: 'cancel' },
          {
            text: 'Use it',
            onPress: () => setExerciseSlotDefault(user.id, originalId, newExercise.id, { routineId })
              .catch(() => {}),
          },
        ],
      );
      return;
    }
    // The calm note says what moved when the new exercise trains another
    // primary muscle (design 4.12; D204: it describes, it never advises).
    toast.show(`${originalName} swapped for ${newExercise.name} in future workouts.${res?.muscleChange ? ` ${swapMuscleDoneNote(res.muscleChange)}` : ''}`, {
      variant: 'undo',
      action: {
        label: 'Undo',
        onPress: async () => {
          try {
            if (originalId) {
              await updateRoutineExerciseExercise(rowId, originalId);
              if (rowBefore) {
                await updateRoutineExercise(rowId, {
                  startingWeight: rowBefore.startingWeight ?? null, restSeconds: rowBefore.restSeconds ?? null,
                });
              }
              await loadRoutine();
            }
          } catch (_) { /* best effort */ }
        },
      },
    });
  }

  // D32 (2026-07-10, campaign item 20): made BLOCK-AWARE, closing this
  // surface's pre-existing gap -- the old plain adjacent-index swap above
  // could split a superset/giant-set pair (e.g. moving a lone exercise past
  // a paired one landed it BETWEEN the pair's members). Reuses the same
  // block-move arithmetic every other reorder surface shares
  // (src/lib/reorder.js, unit-tested there directly): a block moves and
  // lands whole. Persists every exercise whose position actually changed
  // via the SAME updateRoutineExerciseOrder call this always used --
  // byte-identical two writes for the common lone-exercise-vs-lone-exercise
  // case, generalised to more writes only when a block of 2+ actually moved.
  async function handleMoveExercise(routineExerciseId, direction) {
    const index = exercises.findIndex(e => e.routineExercise.id === routineExerciseId);
    if (index === -1) return;
    const updated = swapAdjacentBlocks(exercises, index, direction, e => e.routineExercise?.supersetGroupId ?? null);
    if (updated === exercises) return; // already at the boundary
    haptics.selection();

    const previous = exercises;
    setExercises(updated);

    try {
      for (let i = 0; i < updated.length; i++) {
        if (previous[i]?.routineExercise.id !== updated[i].routineExercise.id) {
          await updateRoutineExerciseOrder(updated[i].routineExercise.id, i);
        }
      }
    } catch (e) {
      // Revert on failure, and say so: a silent snap back reads as a missed tap.
      setExercises(previous);
      logError('RoutineDetailScreen.moveExercise', e, { routineId });
      toast.show('Could not save your changes. Please try again.', { variant: 'error' });
    }
  }

  // D32: true long-press drag, additive to the chevrons above.
  // DragReorderList already fires the pickup/drop haptics itself. Persists
  // every exercise whose position actually changed, via the SAME
  // updateRoutineExerciseOrder call handleMoveExercise uses.
  async function handleReorderExercises(nextExercises) {
    const previous = exercises;
    setExercises(nextExercises);
    try {
      for (let i = 0; i < nextExercises.length; i++) {
        if (previous[i]?.routineExercise.id !== nextExercises[i].routineExercise.id) {
          await updateRoutineExerciseOrder(nextExercises[i].routineExercise.id, i);
        }
      }
    } catch (e) {
      setExercises(previous);
      logError('RoutineDetailScreen.reorderExercises', e, { routineId });
      toast.show('Could not save your changes. Please try again.', { variant: 'error' });
    }
  }

  async function handleStartWorkout() {
    audit('workout.start.tap', {
      routineId,
      exerciseCount: exercises.length,
    });
    if (exercises.length === 0) {
      appAlert(
        'No exercises',
        'This workout has no exercises yet.',
        [
          { text: 'Add exercise', onPress: () => setShowAddExercise(true) },
          {
            text: 'Start blank workout',
            onPress: () => navigation.navigate('BuildWorkout'),
          },
        ],
      );
      return;
    }
    try {
      // D219 lane A4 (design 4.12): a "Just this session" swap made here reaches
      // this workout, with the slot's sets and reps carried; the plan's own rows
      // are never changed.
      const sessionRows = applySessionSwaps(exercises, sessionSwaps);
      const initialExercises = sessionRows.map(({ exercise, routineExercise }) => ({
        exercise,
        routineExercise,
        sets: [],
        supersetGroupId: routineExercise?.supersetGroupId ?? null,
        // EL-9 (docs/exercise-library-expansion-2026-09-05/05-DECISIONS.md):
        // hydrate the circuit stamp + round rest alongside the superset id.
        groupKind: routineExercise?.groupKind ?? null,
        roundRestSeconds: routineExercise?.roundRestSeconds ?? null,
      }));
      await sessionStart.begin({
        routineId,
        initialExercises,
        routineName: routine?.name,
        // The one-offs happened in a session now: log each as a session swap (never
        // preference evidence), best-effort, and let them go.
        afterStart: () => {
          for (const row of exercises) {
            const held = sessionSwaps[row?.routineExercise?.id];
            if (held?.exercise?.id && held.exercise.id !== row.exercise?.id) {
              applyExerciseSwap({
                userId: user.id, scope: SWAP_SCOPE.SESSION, routineId,
                fromExercise: row.exercise, toExercise: held.exercise,
              }).catch(() => { /* best effort: a failed log never fails the start */ });
            }
          }
          setSessionSwaps({});
        },
      });
    } catch (e) {
      logError('RoutineDetailScreen.handleStartWorkout', e, { userId: user?.id, routineId });
      toast.show("Could not start your workout. Please try again.", { variant: 'error' });
    }
  }

  if (!routine && (loadState === 'failed' || loadState === 'missing')) {
    return (
      <SafeAreaView style={[styles.safe, live.safe]} edges={['top', 'bottom']}>
        <PageHeader><BackHeader title="Workout" /></PageHeader>
        <View style={[styles.list, live.list]}>
          {loadState === 'missing' ? (
            <Type role="body">That workout is not on this phone any more.</Type>
          ) : (
            <EmptyState
              title="Could not load this workout"
              text="Your saved workouts are safe on this phone."
              actionLabel="Try again"
              onAction={() => {
                setLoadState('loading');
                loadRoutine().catch((e) => logError('RoutineDetailScreen.loadRoutine', e, { routineId }));
              }}
            />
          )}
        </View>
      </SafeAreaView>
    );
  }

  if (!routine) {
    // DD9 (design-consistency-audit-2026-08-06): mirror the loaded layout
    // (start button, muscle-tag row, a couple of exercise rows) instead of a
    // blank first paint, the same pattern PlanDetailScreen.js's own `!plan`
    // branch uses for the equivalent pushed-detail screen.
    return (
      <SafeAreaView style={[styles.safe, live.safe]} edges={['top', 'bottom']}>
        <PageHeader><BackHeader title="Workout" /></PageHeader>
        <View style={[styles.list, live.list]}>
          <Skeleton width={'100%'} height={48} radius={radius.md} />
          <Skeleton width={'60%'} height={14} style={{ marginTop: spacing.sm }} />
          <SkeletonCard height={64} />
          <SkeletonCard height={64} />
          <SkeletonCard height={64} />
        </View>
      </SafeAreaView>
    );
  }

  // Stable A/B/C labels for superset groups, in first-appearance order.
  // Read-only here: supersets are created/edited in the plan builder
  // (which owns the write path); this surface only displays them.
  const supersetGroupOrder = [];
  for (const { routineExercise } of exercises) {
    const gid = routineExercise?.supersetGroupId;
    if (gid && !supersetGroupOrder.includes(gid)) supersetGroupOrder.push(gid);
  }
  // O17 (comprehension/trust audit 2026-08-06): the FIRST superset chip in
  // the list carries the "what is a superset" InfoTooltip, matching
  // ManualBuilderScreen.js:1182's single-explanation-per-screen pattern
  // (not every chip -- one is enough to teach the term).
  const firstSupersetIndex = exercises.findIndex(({ routineExercise }) => !!routineExercise?.supersetGroupId);

  // Design audit 2026-12-19 (#66): the kit's header action (glyph and word), the
  // same face as Options on the workout summary and Play story on Block review.
  const reorderToggle = (
    <HeaderAction
      ink
      flushEnd
      icon={isReordering ? 'checkmark' : 'reorder-three-outline'}
      label={isReordering ? 'Done' : 'Reorder'}
      onPress={() => { haptics.selection(); setIsReordering(prev => !prev); }}
      accessibilityLabel={isReordering ? 'Done reordering' : 'Reorder exercises'}
    />
  );

  // D32 (2026-07-10): the header above the exercise list is identical
  // whether it renders inside FlashList's ListHeaderComponent (browsing) or
  // above the drag list (reorder mode, see below) -- one JSX value shared
  // by both so the two containers can never drift apart.
  // D219 lane A4: the "just this session" swaps still on a row of this routine.
  const heldSwapCount = exercises.filter(({ routineExercise }) => !!sessionSwaps[routineExercise?.id]).length;
  // Design pass round 2 (2026-12-19): the header's pieces carry their own gap, and the list adds none, so the exercise
  // rows below are one continuous panel (the list's gap put 12 px between every row, which split the panel into
  // slices with only the first and last rounded).
  const listHeader = (
    <View style={styles.listHeader}>
      <RoutineVersionNotice
        userId={user?.id}
        routineId={routineId}
        routineName={routine?.name}
        refreshKey={exercises}
        onChanged={() => { loadRoutine().catch((e) => logError('RoutineDetailScreen.loadRoutine', e, { routineId })); }}
      />
      {/* LOC-918 (CEO ruling): the one primary action on this screen, the Train "Start workout" look. */}
      <Button
        title="Start this workout"
        variant="primary"
        icon="play"
        onPress={handleStartWorkout}
        style={styles.startAction}
      />
      {heldSwapCount > 0 ? (
        <Text style={[styles.divisionLine, live.divisionLine]}>
          {heldSwapCount === 1 ? '1 swap' : `${heldSwapCount} swaps`} for this workout only. Your plan is unchanged.
        </Text>
      ) : null}
      <MuscleTagRow exercises={exercises} />
      {effortLine ? (
        <Text style={[styles.divisionLine, live.divisionLine]}>{effortLine}</Text>
      ) : null}
      {divisionGapLine ? (
        <Text style={[styles.divisionLine, live.divisionLine]}>{divisionGapLine}</Text>
      ) : null}
      {divisionLine ? (
        <Text style={[styles.divisionLine, live.divisionLine]}>{divisionLine}</Text>
      ) : null}
      {routine.split_type ? (
        <Text style={[styles.splitRationale, live.splitRationale]}>{getSplitRationale(routine.split_type)}</Text>
      ) : null}
    </View>
  );

  // Same function either way (FlashList's renderItem and DragReorderList's
  // renderRow share the exact `{ item, index }` call shape) -- this already
  // branches internally on `isReordering` for its trailing action column, so
  // nothing here needs to change between the two containers below.
  // LOC-918 rebuild (piece 7b, CEO ruling: a card per exercise is the rejected layout): the rows are ONE panel. Each
  // row is a segment of the same surface, divided from the one above by the panel hairline (none on the first), the
  // first and last rounding the panel's corners. The main press (edit, or re-link) and the "..." menu or move
  // chevrons are SIBLINGS, never nested.
  // Swipe left: Edit sets and reps, and Remove from workout (the row menu's own routes). Remove already writes at once
  // and holds an eight-second Undo, so a full swipe may run it. Off while reordering (the drag list owns the gesture)
  // and for a broken-link row (its tap re-links).
  const rowSwipeActions = (routineExercise, exercise) => (isReordering || exercise.unresolved ? [] : [
    { key: 'edit', label: `Edit sets and reps for ${exercise.name}`, shortLabel: 'Edit', icon: 'create-outline', onPress: () => openEdit(routineExercise, exercise) },
    { key: 'remove', label: `Remove ${exercise.name} from workout`, shortLabel: 'Remove', icon: 'trash-outline', destructive: true, onPress: () => removeExercise(routineExercise, exercise.name) },
  ]);
  const renderExerciseRow = ({ item: { routineExercise, exercise }, index }) => (
          <SwipeActionsRow actions={rowSwipeActions(routineExercise, exercise)} fullSwipeKey="remove">
          <View
            style={[
              styles.exerciseRow, live.exerciseRow,
              index === 0 ? styles.exerciseRowFirst : { borderTopColor: redesignTokens.color.lineInPanel },
              index === exercises.length - 1 && styles.exerciseRowLast,
              exercise.unresolved && live.exerciseRowUnresolved,
            ]}
          >
          <Press
            style={styles.exerciseBody}
            {...swipeAccessibilityProps(rowSwipeActions(routineExercise, exercise))}
            onPress={() => {
              if (isReordering) return;
              if (exercise.unresolved) {
                // Broken-FK row left over from the pre-deterministic-ID
                // sync era. Open the existing swap modal so the user
                // can re-link this slot to a real exercise in one tap.
                setSwapState({
                  routineExerciseId: routineExercise.id,
                  exercise,
                });
                // Show all exercises as candidates rather than the
                // recovery-narrow list, we don't know what muscle the
                // original was so we can't filter intelligently.
                setSwapRecent([]);
                setSwapCandidates(allExercises.map(e => ({ exercise: e })));
                // T2-08: this is the unfiltered full library, not a
                // capability-narrowed ranked list - no narrowing to report.
                setSwapNarrowedCount(0);
                return;
              }
              openEdit(routineExercise, exercise);
            }}
            accessibilityRole={isReordering ? 'text' : 'button'}
            label={isReordering ? `${exercise.name}` : (exercise.unresolved ? `Re-link ${exercise.name}` : `Edit ${exercise.name}. ${spokenPrescription(routineExercise, servedSets?.[routineExercise.id], supersetGroupOrder, units)}`)}
          >
            <View style={styles.orderColumn}>
            <View style={[styles.orderBadge, live.orderBadge, exercise.unresolved && [styles.orderBadgeUnresolved, live.orderBadgeUnresolved]]}>
              <Type role="valueSmall" tone="muted">{index + 1}</Type>
            </View>
            <ExerciseThumb exercise={exercise} size="small" />
            </View>
            <View style={styles.exerciseInfo}>
              <View style={styles.exerciseTitleRow}>
                <Text style={[styles.exerciseName, live.exerciseName]}>
                  {exercise.name || "Exercise (could not restore)"}
                </Text>
                {exercise.unresolved && (
                  <View style={[styles.relinkChip, live.relinkChip]}>
                    <Icon name="link-outline" role="inline" color={t.colors.warning} />
                    <Type role="link">Tap to re-link</Type>
                  </View>
                )}
                {(() => {
                  const gid = routineExercise?.supersetGroupId;
                  const gIdx = gid ? supersetGroupOrder.indexOf(gid) : -1;
                  if (gIdx < 0) return null;
                  // EL-9 (docs/exercise-library-expansion-2026-09-05/
                  // 05-DECISIONS.md): a circuit is a different group KIND,
                  // shown with the same read-only chip style supersets use.
                  const isCircuit = routineExercise?.groupKind === 'circuit';
                  return (
                    <>
                      <View style={[styles.supersetChip, live.supersetChip]}>
                        <Icon name={isCircuit ? 'repeat' : 'link'} role="inline" color={t.colors.primary} />
                        <Type role="link">
                          {isCircuit ? 'Circuit' : 'Superset'} {String.fromCharCode(65 + gIdx)}
                        </Type>
                      </View>
                      {/* O17: only the first superset chip in the list carries
                          the explanation -- see firstSupersetIndex above. */}
                      {index === firstSupersetIndex ? (
                        <InfoTooltip text={isCircuit ? GLOSSARY.circuit : GLOSSARY.superset} size={14} />
                      ) : null}
                    </>
                  );
                })()}
              </View>
              <Text style={[styles.exerciseMeta, live.exerciseMeta]}>
                {routineExercise?.groupKind === 'circuit' ? (
                  <>
                    {routineExercise.recommendedSets} round{routineExercise.recommendedSets === 1 ? '' : 's'} ·{' '}
                    {formatRange(routineExercise.recommendedRepsMin, routineExercise.recommendedRepsMax)} reps
                    {routineExercise.roundRestSeconds ? ` · ${routineExercise.roundRestSeconds}s between rounds` : ''}
                  </>
                ) : (
                  <>
                    {servedSets?.[routineExercise.id] ?? routineExercise.recommendedSets}{' '}
                    {plural(servedSets?.[routineExercise.id] ?? routineExercise.recommendedSets, 'set')} ·{' '}
                    {formatRange(routineExercise.recommendedRepsMin, routineExercise.recommendedRepsMax)} reps
                    {routineExercise.restSeconds ? ` · ${routineExercise.restSeconds}s rest` : ''}
                  </>
                )}
              </Text>
              {routineExercise.startingWeight > 0 ? (
                <Text style={[styles.exerciseStartWeight, live.exerciseStartWeight]}>
                  Start: {kg(routineExercise.startingWeight, { units })}
                </Text>
              ) : null}
              <Type role="detail" tone="muted">
                {exercise.primaryMuscle ? muscleDisplayName(exercise.primaryMuscle) : ''}
              </Type>
              <View style={styles.exerciseNotes}>
                {(() => {
                  // C16 job 10 (completion pass): the reason the SELECTOR
                  // recorded when it chose this exercise, read from the saved
                  // row. It is the honest answer to "why is this here" - the
                  // subregion template below it describes what the movement
                  // does, which is a different question and was previously
                  // the only answer available. The template still covers
                  // plans generated before the reason was persisted, and
                  // manually added exercises, which genuinely have no
                  // engine reason.
                  const chosen = explainSelection(routineExercise.selectionReason);
                  const why = chosen ?? getExerciseWhyThis(exercise.name, exercise.subregion);
                  // Design round 4 (2026-12-20, X-018): the reason is read in full, wrapped, never cut to "works the whole...".
                  return why ? <Type role="detail" tone="muted" style={styles.exerciseWhy}>{why}</Type> : null;
                })()}
                {/* T2-32 (D112 R5, closes audit T2-32): the plan-view marker
                    for a row conflicted with the user's capability rules.
                    Resolved from the FULL library (routine rows carry partial
                    exercise objects without demand columns). Purely
                    informational - the row's existing Swap icon is the
                    action path, no new button. */}
                {(() => {
                  // Lead tighten (W3 review): only a FULL library row is
                  // judged - the routine row's partial exercise object has no
                  // demand columns and would read unknown-conflicts, marking
                  // an unresolved row with a caption it cannot earn.
                  const fullRow = allExercisesById.get(exercise.id);
                  const note = fullRow
                    ? capabilityPlanCaption(
                      planCapState, fullRow,
                      capabilityServeOutcomes?.get(routineExercise.id) ?? null,
                    )
                    : null;
                  return note ? <Type role="detail" tone="muted" style={styles.exerciseCapabilityNote}>{note}</Type> : null;
                })()}
              </View>
            </View>
          </Press>
            {isReordering ? (
              <View style={styles.reorderActions}>
                <Press
                  onPress={() => handleMoveExercise(routineExercise.id, 'up')}
                  style={[styles.reorderStep, live.reorderStep, index === 0 && styles.reorderStepDisabled]}
                  disabled={index === 0}
                  accessibilityState={{ disabled: index === 0 }}
                  label={`Move ${exercise.name} up`}
                >
                  <Icon
                    name="chevron-up"
                    role="inline"
                    color={index === 0 ? t.colors.border : t.colors.textMuted}
                  />
                </Press>
                <Press
                  onPress={() => handleMoveExercise(routineExercise.id, 'down')}
                  style={[styles.reorderStep, live.reorderStep, index === exercises.length - 1 && styles.reorderStepDisabled]}
                  disabled={index === exercises.length - 1}
                  accessibilityState={{ disabled: index === exercises.length - 1 }}
                  label={`Move ${exercise.name} down`}
                >
                  <Icon
                    name="chevron-down"
                    role="inline"
                    color={index === exercises.length - 1 ? t.colors.border : t.colors.textMuted}
                  />
                </Press>
              </View>
            ) : (
              // F-418, F-447: one 48 dp overflow replaces the four icons (edit, swap, stop suggesting, a red delete that
              // was always visible), so the name and notes get the width. Delete lives only in the menu, and
              // "stop suggesting" (F-399) is a named choice in it, reachable on every row.
              <Press
                label={`Options for ${exercise.name}`}
                visual={24}
                style={styles.cardOverflow}
                onPress={() => rowMenuRef.current?.open({
                  title: exercise.name,
                  items: [
                    { icon: 'create-outline', label: 'Edit sets and reps', onPress: () => openEdit(routineExercise, exercise) },
                    { icon: 'swap-horizontal', label: 'Swap exercise', onPress: () => handleOpenSwap(routineExercise, exercise) },
                    { icon: 'eye-off-outline', label: 'Stop suggesting this exercise', onPress: () => openAvoidSheet(routineExercise, exercise) },
                    { icon: 'trash-outline', label: 'Remove from workout', destructive: true, onPress: () => removeExercise(routineExercise, exercise.name) },
                  ],
                })}
              >
                <Icon name="more" role="control" color={t.colors.textMuted} />
              </Press>
            )}
          </View>
          </SwipeActionsRow>
  );

  const addExerciseFooter = (
    <Button
      title="Add exercise"
      icon="add"
      variant="secondary"
      onPress={() => setShowAddExercise(true)}
      style={styles.addAction}
      accessibilityLabel="Add exercise"
    />
  );

  return (
    <SafeAreaView style={[styles.safe, live.safe]} edges={['top', 'bottom']}>
      <PageHeader><BackHeader title={routine?.name || 'Workout'} right={reorderToggle} /></PageHeader>
      {isReordering ? (
        // D32 (2026-07-10): true long-press drag, block-aware (see
        // handleMoveExercise's own comment). FlashList's virtualisation
        // doesn't suit an absolute-positioned drag overlay, so reorder mode
        // swaps to a plain ScrollView + DragReorderList -- browsing mode
        // (below) is completely untouched. The chevrons inside each row
        // stay the accessible move path; DragReorderList hides its own
        // drag handle from screen readers.
        <ScrollView
          ref={scrollRef}
          onScroll={onScroll}
          onContentSizeChange={onContentSizeChange}
          scrollEventThrottle={16}
          contentContainerStyle={[styles.list, live.list]}
          keyboardShouldPersistTaps="handled"
        >
          {listHeader}
          {exercises.length > 0 ? (
            <DragReorderList
              items={exercises}
              keyExtractor={(item) => item.routineExercise.id}
              getGroupId={(item) => item.routineExercise?.supersetGroupId ?? null}
              onReorder={handleReorderExercises}
              handleAccessibilityLabel={(item) => `Drag to reorder ${item.exercise.name}`}
              renderRow={renderExerciseRow}
              gap={0}
              scrollRef={scrollRef}
              scrollOffset={scrollOffset}
            />
          ) : (
            <View style={styles.empty}>
              <Text style={[styles.emptyText, live.emptyText]}>No exercises yet. Add some below.</Text>
            </View>
          )}
          {/* Same footer FlashList renders below -- reorder mode showed it
              before this browse/reorder split, so it stays reachable here. */}
          {addExerciseFooter}
        </ScrollView>
      ) : (
        <FlashList
          data={exercises}
          keyExtractor={item => item.routineExercise.id}
          contentContainerStyle={[styles.list, live.list]}
          ListHeaderComponent={listHeader}
          renderItem={renderExerciseRow}
          ListFooterComponent={addExerciseFooter}
          ListEmptyComponent={
            !exercises.length ? (
              <View style={styles.empty}>
                <Text style={[styles.emptyText, live.emptyText]}>No exercises yet. Add some below.</Text>
              </View>
            ) : null
          }
        />
      )}

      {/* Edit exercise modal.
          D36a (item 17 modal tails, 2026-07-10): migrated off a hand-rolled
          Modal onto the shared BottomSheet chrome. Fixes a genuine inset bug
          (editSheet had no safe-area padding) alongside the migration.
          `keyboardAvoiding` replaces the KeyboardAvoidingView this sheet used
          to wrap itself in -- BottomSheet's own keyboardBehavior handles the
          lift, same as every other BottomSheet consumer with TextFields
          (QuickAddSheet, FoodDetailSheet); TextField itself already swaps to
          BottomSheetTextInput automatically inside a sheet (BottomSheet.js's
          InsideBottomSheetContext), so no other input change was needed. */}
      <BottomSheet
        visible={!!editingExercise}
        onClose={() => setEditingExercise(null)}
        keyboardAvoiding
        accessibilityLabel={editingExercise?.exercise?.name ? `Edit ${editingExercise.exercise.name}` : 'Edit exercise'}
      >
            <Type role="section" style={styles.editTitle}>{editingExercise?.exercise?.name}</Type>
            {/* D139: truthful scope line -- an edit here rewrites this
                routine's own template row only; it never touches the
                block's weekly set-target ledger (that only moves on a
                rebuild). */}
            <Type role="detail" tone="muted" style={styles.editScopeNote}>
              This changes this workout only. Your weekly set targets stay with the block.
            </Type>
            <View style={styles.editRow}>
              <TextField
                label={editingIsCircuit ? 'Rounds' : 'Sets'}
                labelNumberOfLines={1}
                containerStyle={styles.editField}
                fieldStyle={styles.editInputField}
                inputStyle={[styles.editInput, live.editInput]}
                accessibilityLabel={editingIsCircuit
                  ? `Rounds for the whole circuit, set on ${editingExercise?.exercise?.name || 'exercise'}`
                  : `Sets for ${editingExercise?.exercise?.name || 'exercise'}`}
                value={editSets}
                onChangeText={setEditSets}
                keyboardType="number-pad"
                selectTextOnFocus
                onAccessoryNext={() => editRepsMinRef.current?.focus()}
                maxLength={2}
                placeholderTextColor={t.colors.textMuted}
              />
              <TextField
                label="Reps min"
                labelNumberOfLines={1}
                containerStyle={styles.editField}
                fieldStyle={styles.editInputField}
                inputStyle={[styles.editInput, live.editInput]}
                accessibilityLabel={`Minimum reps for ${editingExercise?.exercise?.name || 'exercise'}`}
                value={editRepsMin}
                ref={editRepsMinRef}
                onChangeText={setEditRepsMin}
                keyboardType="number-pad"
                selectTextOnFocus
                onAccessoryNext={() => editRepsMaxRef.current?.focus()}
                maxLength={3}
                placeholderTextColor={t.colors.textMuted}
              />
              <TextField
                label="Reps max"
                labelNumberOfLines={1}
                containerStyle={styles.editField}
                fieldStyle={styles.editInputField}
                inputStyle={[styles.editInput, live.editInput]}
                accessibilityLabel={`Maximum reps for ${editingExercise?.exercise?.name || 'exercise'}`}
                value={editRepsMax}
                ref={editRepsMaxRef}
                onChangeText={setEditRepsMax}
                keyboardType="number-pad"
                selectTextOnFocus
                onAccessoryNext={() => editRestRef.current?.focus()}
                maxLength={3}
                placeholderTextColor={t.colors.textMuted}
              />
            </View>
            {editingIsCircuit ? (
              // F-17 (evidence A9): on a circuit the per-station rest is
              // inert - the live session rests roundRestSeconds after the
              // last station and nothing at all between stations - so the
              // sheet shows the rest that actually applies, and only that.
              <Type role="detail" tone="muted" style={styles.editScopeNote}>
                Rounds and rest between rounds apply to the whole circuit. There is no rest between stations.
              </Type>
            ) : null}
            <View style={styles.editRow}>
              {editingIsCircuit ? (
                <TextField
                  label="Rest between rounds (s)"
                  labelNumberOfLines={1}
                  containerStyle={styles.editField}
                  fieldStyle={styles.editInputField}
                  inputStyle={[styles.editInput, live.editInput]}
                  accessibilityLabel="Rest between rounds, in seconds, for the whole circuit"
                  value={editRoundRest}
                  ref={editRestRef}
                  onChangeText={setEditRoundRest}
                  keyboardType="number-pad"
                  selectTextOnFocus
                  onAccessoryNext={() => editStartWeightRef.current?.focus()}
                  placeholder="90"
                  maxLength={4}
                  placeholderTextColor={t.colors.textMuted}
                />
              ) : (
                <TextField
                  label="Rest (s)"
                  labelNumberOfLines={1}
                  containerStyle={styles.editField}
                  fieldStyle={styles.editInputField}
                  inputStyle={[styles.editInput, live.editInput]}
                  accessibilityLabel={`Rest seconds for ${editingExercise?.exercise?.name || 'exercise'}`}
                  value={editRest}
                  ref={editRestRef}
                  onChangeText={setEditRest}
                  keyboardType="number-pad"
                  selectTextOnFocus
                  onAccessoryNext={() => editStartWeightRef.current?.focus()}
                  placeholder="90"
                  maxLength={4}
                  placeholderTextColor={t.colors.textMuted}
                />
              )}
              <TextField
                label="Start weight"
                labelNumberOfLines={1}
                containerStyle={styles.editField}
                fieldStyle={styles.editInputField}
                inputStyle={[styles.editInput, live.editInput]}
                accessibilityLabel={`Starting weight for ${editingExercise?.exercise?.name || 'exercise'}`}
                value={editStartWeight}
                ref={editStartWeightRef}
                onChangeText={setEditStartWeight}
                keyboardType="decimal-pad"
                selectTextOnFocus
                placeholder={unitLabel(units)}
                maxLength={6}
                placeholderTextColor={t.colors.textMuted}
              />
            </View>
            {/* sweep-allow competing-primary: the edit sheet is its own surface; Save is that sheet's one main action, not a second one on the screen (Start this workout is the screen's one primary). */}
            <Button
              title="Save changes"
              style={styles.saveAction}
              onPress={handleSaveEdit}
              loading={savingEdit}
              accessibilityLabel="Save exercise targets"
            />
      </BottomSheet>

      {/* Plan-level swap modal */}
      <Modal
        visible={swapState != null && !pendingSwapPicker}
        animationType={reduceMotion ? 'none' : 'slide'}
        presentationStyle={Platform.OS === 'ios' ? 'pageSheet' : undefined}
        onRequestClose={() => { setSwapState(null); setSwapCandidates([]); setSwapStylePoolKey(null); setSwapStyleShowAll(false); setPendingSwapPicker(false); }}
        onDismiss={() => {
          // iOS only: fires after this sheet has fully dismissed. If the user
          // asked for the full library, present it now rather than stacking it
          // on top of the still-open sheet (which iOS silently refuses).
          if (pendingSwapPicker) setShowSwapPicker(true);
        }}
      >
        {/* AY-4 (2026-07-09 design audit): traps screen-reader navigation to
            this sheet while it's the modal's own content (matches
            BottomSheet.js/AppAlert.js/FeedbackSheet.js/PeekMenu.js). */}
        <SafeAreaView style={[styles.swapSafe, live.swapSafe]} edges={['top', 'bottom']} accessibilityViewIsModal>
          {/* R9 (D70): bespoke header bar replaced by the house ModalHeader
              (centred title, 44pt close, hairline rule) - the ranked-swap
              surface itself stays, it is deliberately richer than the plain
              library picker. */}
          <ModalHeader title="Swap exercise" onClose={() => { setSwapState(null); setSwapCandidates([]); setSwapStylePoolKey(null); setSwapStyleShowAll(false); setPendingSwapPicker(false); }} />
          <Text style={[styles.swapSubtitle, live.swapSubtitle]}>
            Replacing: <Text style={{ color: t.colors.primary }}>{swapState?.exercise?.name}</Text>
          </Text>
          {/* D219 lane A4 (design 4.12): sets and reps stay the same, rest suits the
              new exercise unless the person set it, and the sheet asks once:
              "Just this session" or "From now on". Re-linking a broken row repairs
              the plan, so it is never a one-off and the choice is not shown. */}
          <Type role="detail" tone="muted" style={styles.swapNote}>
            Choose a substitute. Sets and reps stay the same, and rest suits the new exercise unless you set it yourself.
          </Type>
          {!swapState?.exercise?.unresolved ? (
            <View style={styles.swapScopeBlock}>
              <SegmentedControl
                options={SWAP_SCOPE_OPTIONS}
                value={swapScope}
                onChange={chooseSwapScope}
                accessibilityLabel="Swap just for this workout, or from now on"
              />
              <Type role="detail" tone="muted" style={[styles.swapNote, styles.swapScopeHint]}>
                {swapScopeHint(swapScope, { fromName: swapState?.exercise?.name, surface: 'routine' })}
              </Type>
            </View>
          ) : null}
          {/* T2-08 (D112 R5, closes audit T2-08): the ranked list narrows
              silently against the user's capability rules (rankPersonalised
              -> isEligibleExercise); this says so instead, visibility only -
              ranking and filtering are unchanged. */}
          {swapNarrowedCount > 0 ? (
            <Type role="detail" tone="muted" style={styles.swapNote}>
              {swapNarrowedCount} movement{swapNarrowedCount === 1 ? '' : 's'} left out for your limitations.
            </Type>
          ) : null}
          {/* EL-11: user intent outranks inference - the pool is a default,
              never a hidden restriction, so "Show all exercises" is always
              one tap away while it applies. */}
          {swapStylePoolKey && !swapStyleShowAll && !swapClosedList ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.lg, marginBottom: spacing.xs }}>
              <Type role="detail" tone="muted" style={[styles.swapNote, { marginBottom: 0 }]}>
                Showing {styleLabelFor(swapStylePoolKey)} exercises
              </Type>
              <Button
                variant="tertiary"
                size="sm"
                fullWidth={false}
                trailingIcon="chevron-down"
                accessibilityState={{ expanded: false }}
                title="Show all exercises"
                onPress={() => handleOpenSwap(swapState?.routineExerciseId ? { id: swapState.routineExerciseId } : null, swapState?.exercise, { relaxStyle: true })}
                accessibilityLabel="Show all exercises"
              />
            </View>
          ) : null}
          <FlashList
            data={swapRecent.length ? [...swapCandidates, { heading: 'Recent' }, ...swapRecent] : swapCandidates}
            extraData={swapScope}
            keyExtractor={item => item.heading ?? item.exercise.id}
            getItemType={item => (item.heading ? 'heading' : 'row')}
            contentContainerStyle={{ padding: spacing.lg }}
            ItemSeparatorComponent={() => <View style={{ height: spacing.sm }} />}
            renderItem={({ item }) => {
              if (item.heading) return <SectionLabel heading>{item.heading}</SectionLabel>;
              // D219 lane A4 (design 4.12): "From now on" into an exercise that trains
              // another primary muscle says what moves, before it is confirmed.
              const muscleMove = swapScope === SWAP_SCOPE.PROGRAMME && !swapState?.exercise?.unresolved
                ? slotMuscleChange({ facts: swapPlanFactsRef.current, routineId, oldExercise: swapState?.exercise, newExercise: item.exercise })
                : null;
              return (
              <Card
                radius="md"
                style={styles.swapItem}
                onPress={() => handleConfirmSwap(item.exercise)}
                accessibilityLabel={`Swap in ${item.exercise.name}`}
              >
                <ExerciseThumb exercise={item.exercise} />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.swapItemName, live.swapItemName]}>{item.exercise.name}</Text>
                  {/* C9 Work 5: one short line, and only when the personal
                      layer has something true to say about why this row sits
                      where it does. Otherwise the structural reason stands.
                      No score, no percentage, no claim about growth. */}
                  {item.personal?.tag ? (
                    <Type role="detail" style={styles.swapItemText}>{item.personal.tag}</Type>
                  ) : null}
                  <Type role="detail" tone="muted" style={styles.swapItemText}>{item.reason}</Type>
                  {muscleMove ? (
                    <Type role="detail" tone="muted" style={styles.swapItemText}>{swapMuscleNote(muscleMove)}</Type>
                  ) : null}
                </View>
                <Ionicons name="chevron-forward" size={iconSize.sm} color={t.colors.textMuted} />
              </Card>
              );
            }}
            ListEmptyComponent={swapUnavailable ? (
              <Text style={{ color: t.colors.textMuted, textAlign: 'center', marginTop: spacing.xl }}>
                Swaps are not available right now. Please try again in a moment.
              </Text>
            ) : (
              <Text style={{ color: t.colors.textMuted, textAlign: 'center', marginTop: spacing.xl }}>
                {swapNarrowedCount > 0 ? 'No close matches within your limitations.' : 'No close matches yet.'}
              </Text>
            )}
            ListFooterComponent={swapClosedList ? (
              // D227 F1: an authored plan's list is closed, so there is no way
              // out to the full library from here.
              swapUnavailable ? null
                : <Type role="detail" tone="muted" style={styles.swapNote}>This plan offers only the alternatives it lists for this exercise.</Type>
            ) : (
              <Button
                title="Search all exercises or create your own"
                icon="search"
                variant="tertiary"
                onPress={() => {
                  // iOS: dismiss the ranked sheet first; its onDismiss opens
                  // the picker (two stacked native modals never present on iOS).
                  // Android has no such limit and does not fire Modal.onDismiss,
                  // so present the picker directly there.
                  if (Platform.OS === 'ios') setPendingSwapPicker(true);
                  else setShowSwapPicker(true);
                }}
                style={[styles.searchAllAction, { backgroundColor: 'transparent' }]}
                accessibilityLabel="Search all exercises or create your own"
              />
            )}
          />
        </SafeAreaView>
      </Modal>

      <ExercisePickerModal
        visible={showAddExercise}
        onClose={() => setShowAddExercise(false)}
        onSelect={addExercise}
        onSelectMany={addExercises}
        saveLabel="Add to plan"
        // EL-20: this routine's own exercises, so an empty-query browse
        // can surface "In your plan" ahead of Staples/All exercises.
        planExercises={exercises}
      />

      {/* Swap via the full library / a custom exercise, when none of the
          ranked substitutes fit. Routes the choice through handleConfirmSwap
          so it confirms + applies the same way as a ranked pick. */}
      <ExercisePickerModal
        visible={showSwapPicker}
        onClose={() => {
          // Cancelling the full picker closes the whole swap flow. Clearing
          // swapState keeps the ranked sheet from re-presenting into the
          // picker's dismiss animation (the reverse of the iOS stacking bug).
          setShowSwapPicker(false);
          setPendingSwapPicker(false);
          setSwapState(null);
          setSwapCandidates([]);
        }}
        onSelect={(ex) => { setShowSwapPicker(false); handleConfirmSwap(ex); }}
        saveLabel="Swap in"
      />
      <PeekMenu ref={rowMenuRef} />
      <SessionIntentSheet {...sessionStart.sheetProps} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  list: { padding: spacing.lg, paddingBottom: spacing.xxl },
  listHeader: { gap: spacing.md, marginBottom: redesignTokens.space.sectionGap },
  startAction: { marginBottom: spacing.md },
  // One panel of hairline-divided rows (no card per exercise): the row is a segment of the panel surface.
  exerciseRow: {
    ...panelSlice.side,
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: colors.surface,
    paddingLeft: spacing.lg,
    paddingRight: spacing.xs,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  exerciseRowFirst: { borderTopWidth: 0, ...panelSlice.first, borderTopLeftRadius: redesignTokens.round.panel, borderTopRightRadius: redesignTokens.round.panel },
  exerciseRowLast: { ...panelSlice.last, borderBottomLeftRadius: redesignTokens.round.panel, borderBottomRightRadius: redesignTokens.round.panel },
  exerciseBody: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    paddingVertical: spacing.md,
    minHeight: 48,
  },
  // Visual variant for rows whose exercise_id couldn't be resolved
  // against the local exercises table (cloud-restored from a build
  // that pre-dates deterministic canonical IDs + denormalised
  // exercise_name). The warning border tells the user this row
  // needs their attention; tapping opens the swap modal to re-link.
  // The picture sits under the number, in room the row's lines of text already make, so the name keeps its width.
  orderColumn: { alignItems: 'center', rowGap: spacing.xs },
  orderBadge: {
    width: 32,
    height: 32,
    borderRadius: circle(32),
    backgroundColor: colors.surface2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  orderBadgeUnresolved: { backgroundColor: withAlpha(colors.warning, 0.251) },
  exerciseNotes: { gap: spacing.xxs },
  cardOverflow: { minWidth: 48, minHeight: 48, marginTop: spacing.xxs, alignItems: 'center', justifyContent: 'center' },
  exerciseInfo: { flex: 1, gap: spacing.xxs },
  exerciseTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  exerciseName: { ...type.bodyStrong, color: colors.textPrimary },
  // The chip is words and a glyph on the warning fill: the warning ink is never the text.
  relinkChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xxs,
    borderRadius: radius.sm,
    backgroundColor: colors.warningBg,
  },
  supersetChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xxs,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xxs,
    borderRadius: radius.sm,
    backgroundColor: colors.primaryBg,
  },
  // R9 (D70): tabular numerals ("3 sets, 6-12 reps" is data), and colour
  // moves from colors.primary to colors.textSecondary - a meta line is
  // supporting text, not brand decoration (same D66 rationale as the
  // logger timer).
  exerciseMeta: { fontSize: fontSize.sm, color: colors.textSecondary, fontVariant: ['tabular-nums'] },
  exerciseWhy: { fontStyle: 'italic', marginTop: spacing.xxs },
  // T2-32 (D112 R5): a plain status caption, not the "why" rationale voice
  // above (no italic) - the capability lane states a fact, quietly.
  exerciseCapabilityNote: { marginTop: spacing.xxs },
  splitRationale: { ...type.bodySm, color: colors.textMuted, marginTop: spacing.xs, marginBottom: spacing.sm },
  divisionLine: { ...type.bodySm, color: colors.textMuted, marginTop: spacing.xs },
  exerciseStartWeight: { ...type.num('caption'), color: colors.textSecondary },
  cardActions: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  // B6: side by side, each drawn at 44 x 44 with no hit slop, so the two reaches never overlap and a near miss moves nothing.
  reorderActions: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.md, paddingRight: spacing.md },
  reorderStep: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.sm,
    backgroundColor: colors.surface2,
  },
  reorderStepDisabled: { opacity: 0.3 },
  // BottomSheet supplies the backdrop, panel chrome and drag handle now
  // (D36a migration) -- only the content-level styles below remain.
  editTitle: { marginBottom: spacing.xs },
  editScopeNote: { marginBottom: spacing.sm },
  editRow: { flexDirection: 'row', gap: spacing.md },
  editField: { flex: 1 },
  editInputField: { borderRadius: radius.md },
  editInput: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    fontSize: fontSize.md,
    textAlign: 'center',
  },
  saveAction: { marginTop: spacing.xs },
  addAction: { marginTop: redesignTokens.space.sectionGap },
  empty: { alignItems: 'center', paddingVertical: spacing.xl },
  emptyText: { ...type.body, color: colors.textMuted },
  swapSafe: { flex: 1, backgroundColor: colors.background },
  swapSubtitle: {
    fontSize: fontSize.sm,
    color: colors.textSecondary,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
  },
  // D219 lane A4: the scope choice sits under the sheet's note, on the note's own gutters.
  swapScopeBlock: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xs },
  swapScopeHint: { paddingHorizontal: 0, paddingTop: spacing.xs },
  swapNote: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.sm,
  },
  // Card owns background/radius/padding/border here.
  swapItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  swapItemName: {
    ...type.bodyStrong,
    color: colors.textPrimary,
    marginBottom: spacing.xxs,
  },
  // C9: the personal reason sits above the structural one (both are the same quiet detail line).
  swapItemText: { marginBottom: 0 },
  searchAllAction: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm,
    paddingVertical: spacing.lg, marginTop: spacing.sm,
  },
});

const tagStyles = StyleSheet.create({
  // Card owns background/radius/padding/border here.
  // The header's own gap spaces it now (design pass round 2), so no margin of its own.
  section: {
    gap: spacing.md,
  },
  muscleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 40, gap: spacing.md },
});

// CP-10 batch G (2026-07-11): the frozen `styles` block above stays byte-
// identical. This mirrors ONLY the colour/fontSize/type-bearing sub-
// properties of the matching frozen style, at identical rest values, so the
// screen carries no static island under a live theme toggle. Pure layout
// keys (flex/gap/padding/width/height/borderWidth/borderStyle/opacity, no
// token) are correctly omitted -- there is nothing to unfreeze for them.
// Same pattern as AddCustomFoodScreen.js's buildLiveStyles (batch D).
function buildLiveStyles(t) {
  const cautionTint = t.colors.warningBg; // one read: the unresolved row and its re-link chip share the tint
  return {
    list: { paddingHorizontal: t.screenPadding },
    safe: { backgroundColor: t.colors.background },
    exerciseRow: { backgroundColor: t.colors.surface },
    exerciseRowUnresolved: { backgroundColor: cautionTint },
    orderBadge: { backgroundColor: t.colors.surface2 },
    orderBadgeUnresolved: { backgroundColor: withAlpha(t.colors.warning, 0.251) },
    exerciseName: { ...t.type.bodyStrong, color: t.colors.textPrimary },
    relinkChip: { backgroundColor: cautionTint },
    supersetChip: { backgroundColor: t.colors.primaryBg },
    // R9 (D70): colour matches the frozen exerciseMeta above (textSecondary,
    // not primary - a meta line is supporting text, not brand decoration).
    exerciseMeta: { fontSize: t.fontSize.sm, color: t.colors.textSecondary },
    splitRationale: { ...t.type.bodySm, color: t.colors.textMuted },
    divisionLine: { ...t.type.bodySm, color: t.colors.textMuted },
    exerciseStartWeight: { ...t.type.num('caption'), color: t.colors.textSecondary },
    reorderStep: { backgroundColor: t.colors.surface2 },
    editInput: { fontSize: t.fontSize.md },
    emptyText: { ...t.type.body, color: t.colors.textMuted },
    swapSafe: { backgroundColor: t.colors.background },
    swapSubtitle: { fontSize: t.fontSize.sm, color: t.colors.textSecondary },
    swapItemName: { ...t.type.bodyStrong, color: t.colors.textPrimary },
  };
}

// CP-10 batch G (2026-07-11): separate live-styles builder for the `tagStyles`
// block above (MuscleTagRow's own StyleSheet, not the screen's main
// `styles`), same byte-identical-frozen-block rule.
