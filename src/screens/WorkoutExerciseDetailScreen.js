/**
 * WorkoutExerciseDetailScreen: the full-screen exercise detail with Guide |
 * History | Records (LOC-960 piece 2, plan D1, the owner's design pages 02 to 05).
 *
 * Pushed on the stack OVER ActiveWorkout, which stays mounted: the entered
 * values, scroll position, completed sets and the rest timer's end timestamp
 * are exactly where the person left them, and the back gesture, system back
 * and "Return to workout" all pop to it. Nothing here writes into the workout
 * except the explicit "Use ... for set N" control (workoutDetailBridge).
 *
 * Layout (fixed, scrolling, fixed): a header with the "Workout" back control
 * and the session clock, the exercise name and "group · equipment", the three
 * tabs; an independently scrolling body; and a footer with the rest countdown
 * and "Return to workout". The name stays in the fixed header at every text
 * size (two lines, PDF p03 to p05); from 1.3x text only the "group · equipment"
 * line moves into the scrolling body so the fixed parts never eat the screen.
 *
 * It also opens outside a workout (from Manage all records): no clock, no rest
 * footer, the back control names wherever it came from.
 *
 * Every figure comes from `buildExerciseHistory` (exerciseHistory.js), the one
 * records function, so the card, the PR check and this screen cannot disagree.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, View, useWindowDimensions } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import { useShallow } from 'zustand/react/shallow';
import useAppStore from '../store/useAppStore';
import Type from '../components/Type';
import EmptyState from '../components/EmptyState';
import { SkeletonCard, SkeletonRow } from '../components/Skeleton';
import Icon from '../components/Icon';
import { BackLink } from '../components/ScreenHeader';
import Button from '../components/Button';
import ClampedName from '../components/ClampedName';
import GuideExtras from '../components/exercise/GuideExtras';
import TargetSection from '../components/exercise/TargetSection';
import useExercisePlateau from '../components/exercise/useExercisePlateau';
import { navigateInStackOrCrossTab } from '../navigation/navigateCrossTab';
import { survivorExerciseId } from '../lib/exercise/retiredIds';
import { exerciseNameFor, exerciseTypeOf, loadSemanticsOf } from '../lib/exercise/lookup';
import SegmentedControl from '../components/SegmentedControl';
import useReturnToTab from '../hooks/useReturnToTab';
import useTheme from '../hooks/useTheme';
import useExerciseNote from '../hooks/useExerciseNote';
import { redesignTokens as pv } from '../styles/theme';
import SessionClock from '../components/workout/session/SessionClock';
import GuideBody from '../components/workout/exerciseDetail/GuideBody';
import HistoryBody from '../components/workout/exerciseDetail/HistoryBody';
import RecordsBody from '../components/workout/exerciseDetail/RecordsBody';
import { useLargeText } from '../components/workout/exerciseDetail/parts';
import { useWorkoutDetailContext } from '../lib/workoutDetailBridge';
import { logError } from '../lib/errorLog';
import { useGuideMarker } from '../lib/exerciseLoops';
import { exerciseMetaLine } from '../lib/exerciseDisplay';
import { otherNamesFor } from '../lib/exerciseInstructions';
import { gymUnitFor } from '../lib/gymLoad';
import { formatSeconds } from '../lib/workoutHelpers';
import { useRestOverSeconds } from '../lib/restOver';
import {
  getExerciseById, getCompletedSetHistoryForExercise, getExerciseLookup,
} from '../lib/database';
import { loadExerciseRecordSources, recordSetsOf, sessionRecordFocus } from '../lib/exerciseRecordSources';
import { setsBefore } from '../lib/recordsResets';
import { buildExerciseHistory } from '../lib/exerciseHistory';
import { formatDate } from '../lib/displayFormat';
import {
  buildChartModel, resolveFocus, exerciseKindOf, restSecondsLeft, derivePRSessionDates, chartTakeawayLine,
} from '../lib/exerciseDetailModel';

const TABS = [
  { label: 'Guide', value: 'guide' },
  { label: 'History', value: 'history' },
  { label: 'Records', value: 'records' },
];

function intervalsDisabled() {
  return typeof process !== 'undefined' && !!process.env && !!process.env.JEST_WORKER_ID;
}

// The rest countdown, read from the store's end timestamp (a wall-clock anchor, so this screen
// can never disturb the timer: it only reads it). Re-derived each second while one is running.
function useRestRemaining() {
  const { active, endsAt } = useAppStore(useShallow((s) => ({ active: s.restTimerActive, endsAt: s.restTimerEndsAt })));
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return undefined;
    setNow(Date.now());
    if (intervalsDisabled()) return undefined;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [active, endsAt]);
  return restSecondsLeft(active, endsAt, now);
}

function RestFooter({ onReturn }) {
  const t = useTheme();
  const large = useLargeText();
  const { width } = useWindowDimensions();
  const left = useRestRemaining();
  const over = useRestOverSeconds();
  const isOver = left <= 0 && over != null;
  const clock = isOver ? `+${formatSeconds(over)}` : formatSeconds(left);
  return (
    <View
      style={{
        borderTopWidth: 1,
        borderTopColor: t.colors.borderSubtle,
        paddingHorizontal: pv.space.pageSide(width),
        paddingVertical: pv.space.sm,
        flexDirection: large ? 'column' : 'row',
        alignItems: large ? 'stretch' : 'center',
        justifyContent: 'space-between',
        gap: pv.space.sm,
        backgroundColor: t.colors.background,
      }}
      testID="volyume-detail-footer"
    >
      <View style={{ flexShrink: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: pv.space.md }} accessible accessibilityLabel={isOver ? `Rest over by ${formatSeconds(over)}` : left > 0 ? `Rest remaining ${clock}` : 'No rest timer running'}>
        <Icon name="time-outline" role="row" />
        <View style={{ flexShrink: 1, minWidth: 0, flexDirection: large ? 'row' : 'column', alignItems: large ? 'baseline' : 'flex-start', columnGap: pv.space.md, flexWrap: 'wrap' }}>
          <Type role="detailSmall" tone="muted">{isOver ? 'Rest over' : left > 0 ? 'Rest remaining' : 'Rest timer'}</Type>
          <Type role="value" testID="volyume-detail-rest">{left > 0 || isOver ? clock : 'Not running'}</Type>
        </View>
      </View>
      <Button variant="primary" size="md" title="Return to workout" fullWidth={large} onPress={onReturn} testID="volyume-detail-return" />
    </View>
  );
}

export default function WorkoutExerciseDetailScreen() {
  const navigation = useNavigation();
  const route = useRoute();
  // Opened across tabs with `returnToTab`: Back goes to the tab it was opened from.
  useReturnToTab(navigation, route);
  const t = useTheme();
  const large = useLargeText();
  const { width } = useWindowDimensions();
  const side = pv.space.pageSide(width);
  const params = route.params || {};
  // D218 (audit F-6): a retired exercise id in the route (a stale link, a stored reference) is read as the exercise it
  // became, for the exercise, its history and its target alike; every other id is unchanged.
  const exerciseId = params.exerciseId != null ? survivorExerciseId(params.exerciseId) : null;
  const { user, gymUnits, activeWorkout, workoutStartTime } = useAppStore(useShallow((s) => ({
    user: s.user, gymUnits: s.gymUnits, activeWorkout: s.activeWorkout, workoutStartTime: s.workoutStartTime,
  })));
  const userId = user?.id ?? null;
  const ctx = useWorkoutDetailContext();
  // In a workout only when the logger is mounted for this very exercise.
  const inWorkout = !!ctx && !!activeWorkout && ctx.exercise?.id === exerciseId;

  const [exercise, setExercise] = useState(inWorkout ? ctx.exercise : null);
  // 'loading' | 'ok' | 'not_found' | 'read_failed' (the merged screen keeps the old Exercise detail's two calm error cards).
  const [loadState, setLoadState] = useState(inWorkout ? 'ok' : 'loading');
  const [reloadKey, setReloadKey] = useState(0);
  useEffect(() => {
    if (inWorkout) { setExercise(ctx.exercise); setLoadState('ok'); return undefined; }
    let cancelled = false;
    (async () => {
      try {
        let row = exerciseId ? await getExerciseById(exerciseId) : null;
        if (!row && exerciseId) {
          // D218 (audit F-5): the app links here from a History row and a Lift Progress row for an exercise the
          // library cannot resolve (an id from another device, a row that was never seeded) although the sets are
          // right there. With sets, render from a STAND-IN named by the shared lookup (the sets' own name snapshot,
          // a retired name read as its survivor, else "Exercise"): history, chart and records, with no target,
          // similar exercises, edit or delete (there is no row to attach them to). With no sets the card says so.
          const mySets = await getCompletedSetHistoryForExercise(exerciseId, userId);
          if (Array.isArray(mySets) && mySets.length > 0) {
            let lookup = null;
            try { lookup = await getExerciseLookup(); } catch (_) { lookup = null; } // naming aid only
            const byName = lookup?.resolve(mySets[0]) ?? null;
            row = {
              id: exerciseId,
              name: exerciseNameFor(lookup, mySets[0]),
              exerciseType: exerciseTypeOf(byName),
              loadSemantics: loadSemanticsOf(byName),
              isCustom: 0,
              unresolved: true,
            };
          }
        }
        if (cancelled) return;
        setExercise(row ?? null);
        setLoadState(row ? 'ok' : 'not_found');
      } catch (e) {
        logError('WorkoutExerciseDetail.exercise', e, { exerciseId });
        if (!cancelled) { setExercise(null); setLoadState('read_failed'); }
      }
    })();
    return () => { cancelled = true; };
  }, [inWorkout, ctx?.exercise, exerciseId, userId, reloadKey]);

  const { note: keptNote } = useExerciseNote(userId, exerciseId);
  const [tab, setTab] = useState(params.tab || 'history');
  const [focus, setFocus] = useState(params.focus || null);
  const [viewBefore, setViewBefore] = useState(!!params.viewBefore);
  // A param change (an entry point re-opening this screen, Manage records returning with `viewBefore`).
  useEffect(() => {
    if (params.tab) setTab(params.tab);
    setFocus(params.focus || null);
    setViewBefore(!!params.viewBefore);
  }, [params.tab, params.focus, params.viewBefore]);

  // Data: every earlier completed set, plus (in a workout) today's, which the records include.
  const [priorSets, setPriorSets] = useState(null);
  const [todaySets, setTodaySets] = useState([]);
  const [floorMs, setFloorMs] = useState(0);
  // D255: a failed read of the sets is not "No sessions yet for this exercise".
  const [setsFailed, setSetsFailed] = useState(false);
  useFocusEffect(useCallback(() => {
    let cancelled = false;
    (async () => {
      if (!exerciseId) return;
      try {
        const src = await loadExerciseRecordSources({ exerciseId, userId, activeWorkoutId: activeWorkout?.id ?? null });
        if (cancelled) return;
        setPriorSets(src.priorSets);
        setTodaySets(src.todaySets);
        setFloorMs(src.floorMs);
        setSetsFailed(false);
      } catch (e) {
        logError('WorkoutExerciseDetail.load', e, { exerciseId });
        if (!cancelled) setSetsFailed(true);
      }
    })();
    return () => { cancelled = true; };
  // reloadKey is "Try again": it has no reader here, only the re-run.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exerciseId, activeWorkout?.id, userId, reloadKey]));

  // D246: the Guide tab is marked until it is first opened for this exercise.
  const guideUnopened = useGuideMarker(exercise, tab === 'guide');
  const tabs = guideUnopened
    ? TABS.map((o) => (o.value === 'guide' ? { ...o, marked: true, accessibilityLabel: 'Guide, Not opened yet' } : o))
    : TABS;

  const kind = ctx?.setTableKind && inWorkout ? ctx.setTableKind : exerciseKindOf(exercise);
  // LOC-1090 (F-174): loaded work is shown in the gym unit (kg unless the person chose Pounds under Settings > Units); a distance
  // keeps its metres and yards (RecordsBody reads 'kg' as metres).
  const unit = kind === 'weight_reps' ? gymUnitFor(gymUnits) : 'kg';
  const loadSemantics = exercise?.loadSemantics ?? exercise?.load_semantics ?? 'total';
  const todayWeight = inWorkout ? ctx.todayWeight : null;
  const band = inWorkout ? ctx.prescribedBand : null;

  const historyModel = useMemo(() => (
    buildExerciseHistory({ sets: priorSets || [], units: unit, kind, loadSemantics })
  ), [priorSets, unit, kind, loadSemantics]);
  // "View records from before the reset" reads ONLY the sets logged before the reset (the complement of what the
  // records read after it), so it shows what the reset set aside and nothing it did not (LOC-1100). Today's sets
  // are after any reset and so never in it. Nothing stored is touched.
  const recordsModel = useMemo(() => {
    const all = recordSetsOf({ priorSets, todaySets, activeWorkoutId: activeWorkout?.id });
    const before = viewBefore && floorMs > 0;
    return buildExerciseHistory({
      sets: before ? setsBefore(all, floorMs) : all,
      units: unit,
      kind,
      loadSemantics,
      todayWeight,
      floorMs: before ? 0 : floorMs,
      fallbackToLastWeight: true,
    });
  }, [priorSets, todaySets, unit, kind, loadSemantics, todayWeight, floorMs, viewBefore, activeWorkout?.id]);

  // The set's own records when the route handed none (LOC-1167, ruling B): the logger links only a celebrated set,
  // so a set that merely moves the Heaviest lift card or a rep row is marked here, from the same producer.
  const recordFocus = useMemo(() => {
    if (focus?.record) return focus.record;
    if (viewBefore || !activeWorkout?.id) return null;
    // The stored unit key (never a display word); the shape the p15 guard and the gymLoad guard both read.
    const loadLb = kind === 'weight_reps' && unit === 'lbs';
    return sessionRecordFocus({
      todaySets, priorSets, loadSemantics, units: kind === 'weight_reps' ? 'kg' : unit, floorMs,
      displayUnits: loadLb ? 'lbs' : null,
    });
  }, [focus, viewBefore, activeWorkout?.id, todaySets, priorSets, loadSemantics, kind, unit, floorMs]);

  const [metric, setMetric] = useState(null);
  // The chosen lens survives a reopen (as the old Exercise detail's did); a lens the exercise does not offer reads its first.
  useEffect(() => {
    let cancelled = false;
    AsyncStorage.getItem('@volyume_chart_metric_detail').then((v) => { if (!cancelled && v) setMetric(v); }).catch(() => {});
    return () => { cancelled = true; };
  }, []);
  const chooseMetric = useCallback((key) => {
    setMetric(key);
    AsyncStorage.setItem('@volyume_chart_metric_detail', key).catch(() => {});
  }, []);
  const [rangeKey, setRangeKey] = useState('3m');
  const chart = useMemo(() => buildChartModel({
    sets: priorSets || [], exerciseId: exerciseId || 'x', loadSemantics, exerciseType: kind === 'weight_reps' ? 'weight_reps' : kind, metric, rangeKey, units: unit,
  }), [priorSets, exerciseId, loadSemantics, kind, metric, rangeKey, unit]);

  const prDates = useMemo(() => derivePRSessionDates(priorSets || [], exercise), [priorSets, exercise]);
  const takeaway = useMemo(() => chartTakeawayLine(chart, { units: unit, loadSemantics }), [chart, unit, loadSemantics]);
  const plateauText = useExercisePlateau({ exercise, exerciseId, userId, sets: priorSets });
  const sessionCount = useMemo(() => new Set((priorSets || []).map((x) => x.workoutId ?? x.workout_id ?? `t:${x.createdAt}`)).size, [priorSets]);

  const resolvedFocus = useMemo(() => resolveFocus(historyModel.history, focus), [historyModel, focus]);

  const [scope, setScope] = useState('lifetime');
  const [showAllReps, setShowAllReps] = useState(false);
  const [weightsOpen, setWeightsOpen] = useState(false);

  const scrollRef = useRef(null);
  const scrollToY = useCallback((y) => {
    scrollRef.current?.scrollTo({ y: Math.max(0, y + pv.space.lg + 160), animated: true });
  }, []);
  // A different tab starts at its top.
  useEffect(() => { scrollRef.current?.scrollTo({ y: 0, animated: false }); }, [tab]);

  const name = exercise?.name ?? params.exerciseName ?? '';
  const meta = exerciseMetaLine(exercise);
  const otherNames = otherNamesFor(exercise);
  const otherNamesLine = otherNames.length ? (
    <Type role="detail" tone="muted" numberOfLines={1} testID="volyume-detail-other-names">{`Also called ${otherNames.join(', ')}`}</Type>
  ) : null;

  // Design round 4 (2026-12-20, X-009): the label is always "Back" here; it used to alternate with the screen it came from.
  const backLabel = 'Back';
  const goBack = useCallback(() => { navigation.goBack(); }, [navigation]);

  function applySet(set) {
    ctx?.applySet?.(set);
    navigation.goBack();
  }
  function openRecord(row) {
    setFocus({ session: row.workoutId ?? 'latest', match: { weight: row.weight, reps: row.reps }, source: 'record' });
    setTab('history');
  }
  // F-224 (moved from the old Exercise detail): a history row opens that session's summary.
  function openSession(workoutId) {
    navigation.navigate('WorkoutSummary', { workoutId, readOnly: true });
  }
  function openManage() {
    navigation.navigate('ManageRecords', { exerciseId, exerciseName: name });
  }

  const sinceLabel = !viewBefore && floorMs > 0
    ? formatDate(new Date(floorMs), 'short')
    : null;

  const header = (
    // Design audit 2026-12-19 (#67): the shared StackHeader's own 2 px above the back row and 2 px above the title, so
    // the title lands at y76 as on every other stack screen.
    <View style={{ paddingHorizontal: side, paddingTop: pv.space.xxs }}>
      {/* Owner order 19 Dec 2026: the shared stack header's back link (muted 20 px chevron, `link` label, 48 dp row,
          2 px above the title), not a larger bespoke Back. */}
      <View style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <BackLink label={backLabel} spoken="Back" onPress={goBack} testID="volyume-detail-back" />
        {/* Design round 2 (2026-12-19, W-009): the figure is the live workout's elapsed time, so it wears a clock glyph and
            shows only inside a workout (it never draws when this opens from Records). */}
        {inWorkout && workoutStartTime ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', columnGap: pv.space.xs }}>
            <Icon name="clock" role="inline" color={t.colors.textMuted} />
            <SessionClock startTime={workoutStartTime} />
          </View>
        ) : null}
      </View>
      {/* LOC-1100 (owner: "Build to the PDF", p03 to p05): the exercise name stays in the fixed header at every
          text size, wrapping to two lines (the full name is one tap away), never moved into the scroll. */}
      <View style={{ marginTop: pv.space.xxs }}>
        <ClampedName name={name} role="pageTitle" lines={2} fixedLines />
      </View>
      {large ? null : otherNamesLine}
      {large || !meta ? null : <Type role="eyebrow" tone="muted" style={{ marginTop: pv.space.xs, marginBottom: pv.space.xs }}>{meta}</Type>}
    </View>
  );

  let body;
  if (loadState === 'not_found') {
    body = (
      <View accessibilityLiveRegion="polite" style={{ paddingTop: pv.space.xl }}>
        <Type role="body">That exercise is not on this phone any more.</Type>
      </View>
    );
  } else if (loadState === 'read_failed') {
    body = (
      <View accessibilityLiveRegion="polite" style={{ paddingTop: pv.space.xl }}>
        <EmptyState
          title="Could not load exercise details"
          text="Your workout history is safe on this phone."
          actionLabel="Try again"
          onAction={() => { setLoadState('loading'); setReloadKey((k) => k + 1); }}
          actionAccessibilityLabel="Try loading exercise details again"
          busy={loadState === 'loading'}
        />
      </View>
    );
  } else if (tab === 'guide') {
    body = (
      <GuideBody
        exercise={exercise}
        routineExercise={inWorkout ? ctx.routineExercise : null}
        keptNote={keptNote}
        // The count the logger's header reads (Add set and Remove set included) when the logger publishes it.
        adjustedSetCount={inWorkout ? (ctx.targetSets ?? ctx.adjustedSetCount) : null}
        sessionAdjustment={inWorkout ? ctx.sessionAdjustment : null}
        readinessReduces={inWorkout ? !!ctx.readinessReduces : false}
        readinessTweak={inWorkout ? ctx.readinessTweak : null}
        readinessRestoreLabel={inWorkout ? ctx.readinessRestoreLabel : ''}
        onRevertAdjustment={inWorkout ? () => { ctx.revertSessionAdjustment?.(exerciseId); goBack(); } : null}
        onDismissReadiness={inWorkout ? () => { ctx.dismissReadinessTweak?.(); goBack(); } : null}
      >
        <GuideExtras exercise={exercise} navigation={navigation} />
      </GuideBody>
    );
  } else if (priorSets === null && setsFailed) {
    body = (
      <View accessibilityLiveRegion="polite">
        <EmptyState
          title="Could not load your workouts"
          text="Your workout history is safe on this phone."
          actionLabel="Try again"
          onAction={() => { setSetsFailed(false); setReloadKey((k) => k + 1); }}
        />
      </View>
    );
  } else if (priorSets === null) {
    body = (
      <View testID="volyume-detail-loading" accessible accessibilityRole="progressbar" accessibilityLabel="Loading" style={{ paddingTop: pv.space.lg, gap: pv.space.sm }}>
        <SkeletonCard height={132} />
        <SkeletonRow />
        <SkeletonRow />
        <SkeletonRow />
      </View>
    );
  } else if (tab === 'history') {
    body = (
      <HistoryBody
        history={historyModel.history}
        volumeChange={historyModel.volumeChange}
        chart={chart}
        onMetric={chooseMetric}
        rangeKey={rangeKey}
        onRange={setRangeKey}
        units={unit}
        focus={resolvedFocus}
        focusSource={focus?.source ?? null}
        onUseSet={inWorkout && ctx.applySet ? applySet : null}
        useSetNumber={inWorkout ? ctx.setNumber : null}
        loadableWeight={inWorkout ? ctx.loadableWeight : null}
        onScrollToY={scrollToY}
        prDates={prDates}
        takeaway={takeaway}
        plateauText={plateauText}
        sessionCount={sessionCount}
        onOpenSession={openSession}
        kind={kind}
        onBuild={inWorkout ? null : () => navigateInStackOrCrossTab(navigation, 'HomeTab', 'BuildWorkout')}
      />
    );
  } else {
    body = (
      <RecordsBody
        model={recordsModel}
        kind={kind}
        loadSemantics={loadSemantics}
        scope={scope}
        onScope={setScope}
        band={band}
        showAllReps={showAllReps}
        onShowAllReps={setShowAllReps}
        weightsOpen={weightsOpen}
        onWeightsOpen={setWeightsOpen}
        sinceLabel={sinceLabel}
        viewingBefore={viewBefore}
        recordFocus={recordFocus}
        units={unit}
        onOpenRecord={openRecord}
        onManage={openManage}
        targetSlot={!viewBefore && exercise ? (
          <TargetSection
            exercise={exercise}
            exerciseId={exerciseId}
            priorSets={priorSets}
            recordsBestMax={recordsModel.records.lifetime?.bestEstimatedMax?.value ?? 0}
            units={unit}
          />
        ) : null}
      />
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.colors.background }} edges={['top', 'bottom']} testID="volyume-exercise-detail">
      {header}
      {/* V-036: a failed load has nothing for the tabs to switch between, so they wait for the retry. */}
      {loadState === 'read_failed' || loadState === 'not_found' ? null : (
        <View style={{ paddingHorizontal: side }}>
          <SegmentedControl options={tabs} value={tab} onChange={setTab} accessibilityLabel="Exercise detail" variant="tabs" />
        </View>
      )}
      <ScrollView
        ref={scrollRef}
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingHorizontal: side, paddingTop: pv.space.lg, paddingBottom: pv.space.lg }}
        testID="volyume-detail-scroll"
      >
        {large ? otherNamesLine : null}
        {large && meta ? (
          <View style={{ marginBottom: pv.space.md }}>
            <Type role="eyebrow" tone="muted">{meta}</Type>
          </View>
        ) : null}
        {body}
      </ScrollView>
      {inWorkout ? <RestFooter onReturn={goBack} /> : null}
    </SafeAreaView>
  );
}
