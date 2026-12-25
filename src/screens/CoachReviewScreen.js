import { useState, useEffect, useRef } from 'react';
import { View, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { startOfWeek } from 'date-fns/startOfWeek';
import { endOfWeek } from 'date-fns/endOfWeek';
import { isWithinInterval } from 'date-fns/isWithinInterval';
import { useNavigation } from '@react-navigation/native';
import { redesignTokens } from '../styles/theme';
import useTheme from '../hooks/useTheme';
import { getAllWorkouts, getCompletedWorkoutSets, getExerciseLookup, getCurrentMesocycleWeek, getWeeklySessionStats } from '../lib/database';
import { calculateWeeklyVolume, shouldDeload, summariseWorkoutSets, buildLast4WeekDeloadBuckets, muscleDisplayName } from '../lib/algorithms';
import { SkeletonCard } from '../components/Skeleton';
import useAppStore from '../store/useAppStore';
import { getPlanRoles } from '../lib/effectiveLandmarks';
import { loadRecoveryWeekIds } from '../lib/recoveryWeekIds';
import { useShallow } from 'zustand/react/shallow';
import Card from '../components/Card';
import Page from '../components/Page';
import Type from '../components/Type';
import Icon from '../components/Icon';
import BackHeader from '../components/BackHeader';
import EmptyState from '../components/EmptyState';
import SectionHeader from '../components/SectionHeader';
import { navigateInStackOrCrossTab } from '../navigation/navigateCrossTab';
import { NavRow, NavGroup } from '../components/NavRow';
import { reviewDecisionLabel } from '../lib/coachHomeCopy';
import { formatWeekRange } from '../lib/checkinDerive';
// D219 (design 5.3, lane A5): the check-in review reads the ONE judgement every
// surface that judges a muscle's weekly sets reads (volumeJudgement.js: the
// role-aware band function, the muscle's role from the active plan's facts),
// so a muscle the plan raised reads inside its focus range with the reason and
// nothing here calls planned focus volume "more than you can recover from".
import { judgeWeek, roleFor, GROUP } from '../lib/volumeJudgement';
import { isListedGroup } from '../lib/volumeBandLabels';
import { DOT_JOIN } from '../lib/format';
import { plural } from '../lib/displayFormat';

// --- Helpers -----------------------------------------------------------------

// D219: the one judgement of a muscle's week (the figure shown is the figure
// judged: the credit rounded once), with its role from the plan's facts. The
// colour is the tone's, never a warning or error token (the highest band is an
// information colour).
function judgeMuscle(muscle, data) {
  return judgeWeek({ muscle, sets: Math.round(data.workingSets), role: roleFor(_planRoles, muscle) });
}

// What went well: a muscle inside the normal growth range or its focus range.
function isInGrowthRange(judgement) {
  return judgement.group === GROUP.NORMAL || judgement.group === GROUP.FOCUS;
}

// What stood out: above the normal growth range for a muscle
// that is not a focus (and near the top of what studies have tested), or beyond
// the studied range. A focus muscle inside its focus range, or at the top of
// it, is the plan's own intent and never stands out.
function standsOut(judgement) {
  return judgement.group === GROUP.ABOVE_NORMAL
    || judgement.group === GROUP.BEYOND
    || (judgement.group === GROUP.TOP && judgement.role !== 'focus' && judgement.role !== 'raised');
}

// Build progressive overload wins by comparing this week's sets to prior sets
// for the same exercise. Returns array of { exerciseName, detail } strings.
function detectProgressionWins(thisWeekSets, allSets, exerciseMap, weekStartMs, weekWord = 'this week') {
  const wins = [];
  const seenExercises = new Set();

  // Group this week's working sets by exercise
  const thisWeekByExercise = {};
  for (const s of thisWeekSets) {
    if ((s.setType || s.setType === 'warmup') && s.setType === 'warmup') continue;
    const exId = s.exerciseId || s.exercise_id;
    if (!exId) continue;
    if (!thisWeekByExercise[exId]) thisWeekByExercise[exId] = [];
    thisWeekByExercise[exId].push(s);
  }

  // The reviewed week's own Monday (LOC-858): "prior" means before THAT week,
  // not before the current one, so a completed week is judged against what
  // came before it.
  const thisWeekStart = weekStartMs;

  for (const [exId, sets] of Object.entries(thisWeekByExercise)) {
    if (seenExercises.has(exId)) continue;
    seenExercises.add(exId);

    const ex = exerciseMap[exId];
    if (!ex) continue;

    // Prior sets for this exercise (before this week, completed workouts)
    const priorSets = allSets.filter(
      s => (s.exerciseId || s.exercise_id) === exId &&
           (s.createdAt || 0) < thisWeekStart &&
           (s.setType !== 'warmup'),
    );
    if (priorSets.length === 0) continue;

    const thisMaxWeight = Math.max(...sets.map(s => s.weight || 0));
    const thisMaxReps = Math.max(...sets.map(s => s.actualReps || s.actual_reps || 0));

    const priorMaxWeight = Math.max(...priorSets.map(s => s.weight || 0));
    const priorMaxReps = Math.max(...priorSets.map(s => s.actualReps || s.actual_reps || 0));

    if (thisMaxWeight > priorMaxWeight && thisMaxWeight > 0) {
      wins.push({ exerciseName: ex.name, detail: `heavier weight ${weekWord}` });
    } else if (thisMaxReps > priorMaxReps && thisMaxReps > 0) {
      wins.push({ exerciseName: ex.name, detail: `more reps ${weekWord}` });
    }

    if (wins.length >= 3) break;
  }

  return wins;
}

// D219: each muscle's role in the active plan (focus, raised, standard,
// maintenance), from the plan facts. Module-scoped so the leaf VolumeRow reads
// the same map the screen resolved; loadData writes it before any row renders.
// Empty reads every muscle standard (a plan with no facts, or none at all).
let _planRoles = {};

// --- Sub-components -----------------------------------------------------------

const PROGRESSION_WIN_NOTE = 'Consistent small improvements are the foundation of long-term progress.';
const S = redesignTokens.space;

/**
 * One muscle's week, as the approved review draws it (`src/preview/b/coach/Review.js`, tag loc742-samples):
 * the name and its set count on one line, the band its sets fall in as the muscle's own second line. Every
 * muscle carries its band; a band is never lifted into a header over a run of muscles (LOC-978, render pass 2,
 * R1, which reverses LOC-866's F-136 regrouping).
 */
function MuscleRow({ muscle, data, verdict, first }) {
  const name = muscleDisplayName(muscle);
  const sets = Math.round(data.workingSets);
  const setsText = `${sets} ${plural(sets, 'set')}`;
  return (
    <View
      style={[styles.muscleRow, !first && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: redesignTokens.color.lineInPanel }]}
      accessible
      accessibilityLabel={`${name}, ${setsText}, ${verdict}`}
    >
      <View style={styles.muscleTop}>
        <Type role="label" style={styles.muscleName}>{name}</Type>
        <Type role="label" tone="muted">{setsText}</Type>
      </View>
      <Type role="detail" tone="muted">{verdict}</Type>
    </View>
  );
}

/** A line of the review: an optional mark, the point, and an optional detail. */
function InsightRow({ icon, text, subtext, first }) {
  const t = useTheme();
  return (
    <View style={[styles.insightRow, !first && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: redesignTokens.color.lineInPanel }]}>
      {icon ? <Icon name={icon} role="inline" color={t.colors.textMuted} /> : null}
      <View style={styles.insightCopy}>
        <Type role="label">{text}</Type>
        {subtext ? <Type role="detail" tone="muted" style={styles.insightSub}>{subtext}</Type> : null}
      </View>
    </View>
  );
}

/**
 * The "What went well" rows, the one producer of that list: a muscle range that held and an exercise that moved
 * up are both a win, so both are a single line behind the same tick, with no line under it (the approved review,
 * `Review.js`: one mark, one line, the encouragement said once under the heading). The muscle rows name the
 * muscles that share a band and the band's own words; the exercise rows name the exercise and what moved.
 * @param {Array<{ label: string, names: string[] }>} groups muscles grouped by the band they share
 * @param {Array<{ exerciseName: string, detail: string }>} wins exercises that progressed
 * @returns {Array<{ key: string, text: string }>}
 */
export function wentWellRows(groups, wins) {
  return [
    ...groups.map((g) => ({ key: `${g.label}-${g.names.join('|')}`, text: `${joinNames(g.names)}${DOT_JOIN}${g.label.toLowerCase()}` })),
    ...wins.map((win, i) => ({ key: `win-${i}`, text: `${win.exerciseName}${DOT_JOIN}${win.detail}` })),
  ];
}

/** "Back, Glutes and Quads": names joined the way a sentence reads. */
function joinNames(names) {
  if (names.length <= 1) return names.join('');
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

// --- Main screen --------------------------------------------------------------

export default function CoachReviewScreen({ route }) {
  const navigation = useNavigation();
  // LOC-858: the week this review covers. The Coach home's "View coaching
  // review" button passes the Monday of the decision it advertises, so a
  // completed week (23 to 29 Nov) opens as itself, never as the current
  // incomplete week. No param (Recovery's "Weekly volume review") reads the
  // current week, as before. The param is only ever passed by a caller that
  // holds a completed decision, which is why the decision row below keys off it.
  const requestedWeekStart = Number(route?.params?.weekStart);
  const hasRequestedWeek = Number.isFinite(requestedWeekStart) && requestedWeekStart > 0;
  const t = useTheme();
  // LOC-742 Step 8 (review item 30): the button that opens this screen says
  // "View coaching review", so the screen carries the same name. Recovery's "Weekly volume review"
  // row opens it with no week and no decision behind it, so there the screen carries that row's own
  // name and never claims to be the coaching review (LOC-1118, R186).
  const reviewTitle = hasRequestedWeek ? 'Coaching review' : 'Weekly volume review';
  // F7: subscribe to just these fields (a bare useAppStore() re-renders on every store mutation).
  const { user } = useAppStore(useShallow(s => ({
    user: s.user,
  })));

  const [loading, setLoading] = useState(true);
  const [weeklyWorkouts, setWeeklyWorkouts] = useState([]);
  const [volumeByMuscle, setVolumeByMuscle] = useState({});
  // X6 (cross-surface consistency audit 2026-07-30): a real set count, NOT
  // derived from volumeByMuscle. allocateExerciseVolume credits secondary
  // muscles at 0.5+ each, so summing workingSets across muscles double-counts
  // a set for every secondary it trains (10 bench sets read as 20 "total
  // sets"). Muscle credit is a volume metric; a set total must count sets.
  const [weeklySetCount, setWeeklySetCount] = useState(0);
  // LOC-1118 (R203, R231): the session count is the decision's own (getWeeklySessionStats `finished`: every
  // session the lifter finished that has a set, including one ended early), so this review and the decision read the same figure for one week.
  const [sessionCount, setSessionCount] = useState(null);
  const [progressionWins, setProgressionWins] = useState([]);
  const [deloadResult, setDeloadResult] = useState(null);
  const [weekRange, setWeekRange] = useState({ start: null, end: null });
  const [loadError, setLoadError] = useState(false);
  // Wave C item 1 (lead ruling, 2026-08-17): the same block-week fact
  // HomeScreen reads to gate its recovery banner (getCurrentMesocycleWeek).
  const [currentMesoWeek, setCurrentMesoWeek] = useState(null);
  const loadRequestRef = useRef(0);

  useEffect(() => {
    loadData();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, requestedWeekStart]);

  // Coming back to the review reads again, so a session logged or edited meanwhile shows. Only a return
  // after leaving counts: the mount is read by the effect above.
  const reloadRef = useRef(null);
  reloadRef.current = () => loadData();
  useEffect(() => {
    let left = false;
    const onBlur = navigation?.addListener?.('blur', () => { left = true; });
    const onFocus = navigation?.addListener?.('focus', () => { if (left) { left = false; reloadRef.current(); } });
    return () => { onBlur?.(); onFocus?.(); };
  }, [navigation]);

  async function loadData() {
    _planRoles = await getPlanRoles(user?.id);
    const requestId = loadRequestRef.current + 1;
    loadRequestRef.current = requestId;
    const isCurrentRequest = () => loadRequestRef.current === requestId;
    if (!user?.id) {
      setWeeklyWorkouts([]);
      setVolumeByMuscle({});
      setProgressionWins([]);
      setDeloadResult(null);
      setCurrentMesoWeek(null);
      setLoadError(false);
      setLoading(false);
      return;
    }

    try {
      setLoadError(false);
      const reviewedDay = hasRequestedWeek ? new Date(requestedWeekStart) : new Date();
      const weekStart = startOfWeek(reviewedDay, { weekStartsOn: 1 });
      const weekEnd = endOfWeek(reviewedDay, { weekStartsOn: 1 });
      setWeekRange({ start: weekStart, end: weekEnd });

      const weekStartMs = weekStart.getTime();
      const weekEndMs = weekEnd.getTime();

      const [allWorkouts, allSets, lookup, mesoWeek, sessionStats] = await Promise.all([
        getAllWorkouts(user.id),
        getCompletedWorkoutSets(user.id),
        // D218 (founder order 2026-10-03, audit F-3): the review REPORTS logged
        // sets, so it reads the shared lookup (unfiltered, survivor-aware,
        // name-snapshot fallback), not the filtered library. A soft-deleted
        // custom exercise's sets were dropped from the volume and the wins
        // here while the "total sets" tile counted them. A failed read is the
        // retryable error state below (U-B-6), never a silently empty review.
        getExerciseLookup(),
        // Wave C item 1: getCurrentMesocycleWeek already fails closed (returns
        // null on any read error), so no separate try/catch is needed here.
        getCurrentMesocycleWeek(user.id),
        // A failed read leaves the figure out rather than falling back to a looser count.
        Promise.resolve().then(() => getWeeklySessionStats(user.id, weekStartMs)).catch(() => null),
      ]);
      if (!isCurrentRequest()) return;
      setCurrentMesoWeek(mesoWeek);

      // This week's completed workouts
      const thisWeekWorkouts = allWorkouts.filter(w =>
        w.isCompleted &&
        isWithinInterval(new Date(w.startedAt || w.createdAt || 0), { start: weekStart, end: weekEnd }),
      );
      setWeeklyWorkouts(thisWeekWorkouts);
      const shown = sessionStats?.finished ?? sessionStats?.completed;
      setSessionCount(Number.isFinite(Number(shown)) ? Number(shown) : null);

      // This week's sets
      const thisWeekSets = allSets.filter(
        s => (s.createdAt || 0) >= weekStartMs && (s.createdAt || 0) <= weekEndMs,
      );

      // Volume by muscle (the lookup resolves each set: a deleted custom
      // exercise, a retired id's survivor, an unknown id by its name snapshot)
      const volume = calculateWeeklyVolume(thisWeekSets, lookup);
      setVolumeByMuscle(volume);
      // X6: the set COUNT for the week, independent of muscle-credit volume
      // (summariseWorkoutSets excludes warm-ups only, same basis every other
      // "sets" figure in the app uses).
      setWeeklySetCount(summariseWorkoutSets(thisWeekSets).workingSetCount);

      // Progressive overload wins. The detector reads only each exercise's
      // name, by the id the sets carry, from a plain { [id]: row } map: the
      // lookup's own id map (every row incl. soft-deleted, retired ids aliased
      // to their survivor). A lookup that resolved nothing reads as an empty map.
      const wins = detectProgressionWins(thisWeekSets, allSets, lookup ? Object.fromEntries(lookup.byId) : {}, weekStartMs, weekStartMs >= startOfWeek(new Date(), { weekStartsOn: 1 }).getTime() ? 'this week' : 'that week');
      setProgressionWins(wins);


      // Campaign 24 §2 (D33 ruling): bucket-building for shouldDeload moved
      // to the shared buildLast4WeekDeloadBuckets (src/lib/algorithms.js),
      // on the D6-correct answered-only path (zeroFillUnrated is never
      // passed, so it defaults to false). CORRECTION: this screen used to
      // coerce unrated soreness/joint values to 0
      // (`w.soreness24hBefore || 0`), the Campaign 1 P0-7 D6 bug already
      // fixed in useProgressData/HomeScreen; that coercion diluted genuine
      // evidence toward "no signal" and suppressed the deload triggers. This
      // is a deliberate, disclosed change to this screen's deload-signal
      // sensitivity (rated weeks now carry full weight instead of being
      // diluted by unrated ones), not a silent one -- shouldDeload itself is
      // untouched. weekAnchorMs reproduces this screen's Monday-anchored
      // bucket grammar; the weeks-since-lighter-week scan stays now-rolling
      // (parity with useProgressData), matching this screen's prior
      // behaviour exactly.
      // Sets done in a planned recovery week are no rep evidence (engine review 3.13).
      const recoveryWeekIds = await loadRecoveryWeekIds(allWorkouts, weekStartMs - 21 * 86400000);
      if (!isCurrentRequest()) return;
      const patchedBuckets = buildLast4WeekDeloadBuckets(allSets, allWorkouts, lookup, {
        weekAnchorMs: weekStartMs,
        // D219 (design 5.3): the over pass reads the band function and the
        // muscle's role, so a muscle the plan raised is never counted as over.
        roles: _planRoles,
        recoveryWeekIds,
      });

      const deload = shouldDeload(patchedBuckets);
      // Register D227 lane B (spec E3): on an AUTHORED plan the single-signal
      // score never fires; the plan's own triggers drive the coach's card.
      // eslint-disable-next-line global-require
      const authored = deload?.deload && await require('../lib/library/authoredCoachIO').isActivePlanAuthored(user?.id);
      setDeloadResult(authored ? { ...deload, deload: false, reasons: [] } : deload);

    } catch (_e) {
      // U-B-6: distinguish a genuine read failure from an empty week. Show a
      // retryable error state instead of the false "no sessions" card (parity
      // with the Pro CoachOutput screen). Data is not lost, this is a read fault.
      if (!isCurrentRequest()) return;
      setLoadError(true);
    } finally {
      if (isCurrentRequest()) setLoading(false);
    }
  }

  // Derived display data
  const trainedMuscles = Object.entries(volumeByMuscle)
    .filter(([, data]) => data.workingSets > 0)
    .sort(([, a], [, b]) => b.workingSets - a.workingSets);

  const optimalMuscles = trainedMuscles.filter(([muscle, data]) => isInGrowthRange(judgeMuscle(muscle, data)));

  // Owner ruling 25 Dec 2026: a muscle in the lowest band is in neither list.
  const listedMuscles = trainedMuscles.filter(([muscle, data]) => isListedGroup(judgeMuscle(muscle, data).group));

  const watchMuscles = listedMuscles.filter(([muscle, data]) => standsOut(judgeMuscle(muscle, data)));

  // X6: was trainedMuscles.reduce(...data.workingSets), which sums muscle
  // CREDIT (allocateExerciseVolume gives each secondary muscle 0.5+), not a
  // set count -- ten bench sets displayed as 20 "total sets". weeklySetCount
  // is a real count of this week's non-warm-up sets.
  const totalSets = weeklySetCount;

  const topMuscle = trainedMuscles.length > 0
    ? muscleDisplayName(trainedMuscles[0][0])
    : null;

  // Wave C item 1 (lead ruling, 2026-08-17) / FB-02: identical predicate to
  // HomeScreen.js:1776 (`inScheduledRecovery`) so this screen's recovery-week
  // suggestion can never fire inside a week already scheduled as recovery or
  // a finished block awaiting its decision -- the missing gate that let this
  // screen contradict the structural block state on the same day. Reads the
  // same getCurrentMesocycleWeek fact Home reads, not a re-derivation.
  const inScheduledRecovery = !!currentMesoWeek?.isDeload || !!currentMesoWeek?.awaitingDecision;
  // LOC-858: a completed week's review is about that week. The fatigue line is
  // a statement about how the last four weeks look NOW (its rolling lighter-week
  // scan reads today), so it belongs to the current week's review only.
  const isCurrentWeek = !weekRange.start
    || weekRange.start.getTime() >= startOfWeek(new Date(), { weekStartsOn: 1 }).getTime();
  const deloadSuggestionEligible = !!deloadResult?.deload && !inScheduledRecovery;
  const showDeloadSuggestion = deloadSuggestionEligible && isCurrentWeek;
  // A completed week's review says "that week", never "this week" (LOC-858).
  const weekWord = isCurrentWeek ? 'this week' : 'that week';

  // Joint discomfort flag from recent workouts
  const jointFlag = weeklyWorkouts.some(w => (w.jointDiscomfort || 0) >= 2);

  // F-136: the week is written exactly as the weekly check-in writes it ("Mon 14 Sep – Sun 20 Sep").
  const dateLabel = weekRange.start && weekRange.end ? formatWeekRange(weekRange.start) : '';

  function retryLoad() {
    setLoadError(false);
    setLoading(true);
    loadData();
  }

  // --- Render -----------------------------------------------------------------

  if (loading) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: t.colors.background }]} edges={['top', 'bottom']}>
        <Page header={<BackHeader title={reviewTitle} />}>
          <View style={styles.skeletons}>
            <SkeletonCard height={96} />
            <SkeletonCard height={180} />
            <SkeletonCard height={140} />
            <SkeletonCard height={140} />
          </View>
        </Page>
      </SafeAreaView>
    );
  }

  // U-B-6: a real read failure is shown as a retryable error, never as "no sessions".
  if (loadError) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: t.colors.background }]} edges={['top', 'bottom']}>
        <Page header={<BackHeader title={reviewTitle} />}>
          <EmptyState
            icon="alert"
            title="Could not load your review"
            text="Your workouts are safe. This is a loading problem, not lost data."
            actionLabel="Try again"
            onAction={retryLoad}
          />
        </Page>
      </SafeAreaView>
    );
  }

  const hasData = weeklyWorkouts.length > 0;

  // R1 (render pass 2): one list, each muscle with its own band as its second line, as the approved review draws it.
  const volumeRows = listedMuscles.map(([muscle, data]) => ({ muscle, data, verdict: judgeMuscle(muscle, data).label }));

  // What went well: one line per band (the muscles that share it), not the same sentence under each muscle.
  const wellGroups = [];
  for (const [muscle, data] of optimalMuscles) {
    const j = judgeMuscle(muscle, data);
    const name = muscleDisplayName(muscle);
    const group = wellGroups.find((g) => g.label === j.label);
    if (group) group.names.push(name); else wellGroups.push({ label: j.label, names: [name] });
  }
  const wellRows = wentWellRows(wellGroups, progressionWins);

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: t.colors.background }]} edges={['top', 'bottom']}>
      <Page header={<BackHeader title={reviewTitle} />}>

        {dateLabel ? <Type role="sub" tone="muted">{dateLabel}</Type> : null}

        {/* -- No data state -- */}
        {!hasData && (
          <EmptyState
            icon="train"
            title={`No workouts logged ${weekWord}`}
            text={isCurrentWeek
              ? 'Complete a workout from Train and this review will show you the pattern.'
              : 'Nothing was logged in that week, so there is no pattern to show. The coaching decision below still covers it.'}
            actionLabel={isCurrentWeek ? 'Build a workout' : undefined}
            onAction={isCurrentWeek ? () => navigateInStackOrCrossTab(navigation, 'HomeTab', 'BuildWorkout') : undefined}
            compact
          />
        )}

        {hasData && (
          <>
            {/* -- The week in numbers: whole cells that wrap, so three sit across where they fit and the
                   most trained muscle drops whole to the next row at large text (review item 64). -- */}
            <View style={styles.stats}>
              <SectionHeader title={isCurrentWeek ? 'Week so far' : 'That week'} />
              <Card padding="md">
              <View style={styles.statsRow}>
                {sessionCount != null ? (
                  <View style={styles.stat} accessible accessibilityLabel={`${sessionCount} ${plural(sessionCount, 'workout')}`}>
                    <Type role="big">{String(sessionCount)}</Type>
                    <Type role="detail" tone="muted">{sessionCount === 1 ? 'workout' : 'workouts'}</Type>
                  </View>
                ) : null}
                <View style={styles.stat} accessible accessibilityLabel={`${Math.round(totalSets)} total sets`}>
                  <Type role="big">{String(Math.round(totalSets))}</Type>
                  <Type role="detail" tone="muted">total sets</Type>
                </View>
                {topMuscle ? (
                  <View style={styles.stat} accessible accessibilityLabel={`${topMuscle} most trained`}>
                    <Type role="big">{topMuscle}</Type>
                    <Type role="detail" tone="muted">most trained</Type>
                  </View>
                ) : null}
              </View>
              </Card>
            </View>

            {/* -- Volume status -- */}
            {volumeRows.length > 0 && (
              <View style={styles.section}>
                <SectionHeader title={`Volume ${weekWord}`} />
                <Type role="sub" tone="muted">
                  How much training each muscle group received, and whether it falls within a helpful range for growth.
                </Type>
                <Card padding="md" style={styles.list}>
                  {volumeRows.map((row, i) => (
                    <MuscleRow key={row.muscle} muscle={row.muscle} data={row.data} verdict={row.verdict} first={i === 0} />
                  ))}
                </Card>
              </View>
            )}

            {/* -- What went well -- */}
            <View style={styles.section}>
              <SectionHeader title="What went well" />
              {wellRows.length === 0 ? (
                <Card padding="md" style={styles.list}>
                  <Type role="body" tone="muted">Keep logging workouts and patterns will show up here.</Type>
                </Card>
              ) : (
                <>
                  {progressionWins.length > 0 ? <Type role="sub" tone="muted">{PROGRESSION_WIN_NOTE}</Type> : null}
                  <Card padding="md" style={styles.list}>
                    {wellRows.map((row, i) => (
                      <InsightRow key={row.key} first={i === 0} icon="check" text={row.text} />
                    ))}
                  </Card>
                </>
              )}
            </View>

            {/* -- What to watch -- */}
            <View style={styles.section}>
              <SectionHeader title="What stood out" />
              {watchMuscles.length === 0 && !showDeloadSuggestion && !jointFlag ? (
                <Card padding="md" style={styles.list}>
                  <Type role="body" tone="muted">{`Nothing to flag ${weekWord}. Your training is looking nicely balanced.`}</Type>
                </Card>
              ) : (
                <Card padding="md" style={styles.list}>
                  {(() => {
                    const rows = [];
                    watchMuscles.forEach(([muscle, data]) => {
                      const j = judgeMuscle(muscle, data);
                      rows.push({ key: muscle, text: `${muscleDisplayName(muscle)}${DOT_JOIN}${j.label.toLowerCase()}`, subtext: j.line });
                    });
                    if (showDeloadSuggestion) {
                      rows.push({
                        key: 'fatigue',
                        text: 'Your recent workouts show signs of building fatigue',
                        subtext: "This looks back over your last four weeks. It's a picture of how you've been recovering, not an instruction. Your plan sets your workouts.",
                      });
                    }
                    if (jointFlag) {
                      rows.push({
                        key: 'joint',
                        text: `Joint discomfort noted during workouts ${weekWord}`,
                        subtext: 'If a movement hurts, swap it for a pain-free one, or add the pain under Injuries and limitations so your plan works around it.',
                      });
                    }
                    return rows.map((r, i) => <InsightRow key={r.key} first={i === 0} text={r.text} subtext={r.subtext} />);
                  })()}
                </Card>
              )}
            </View>

            {/* D204 addendum 3 (lead ruling, 2026-09-26): the "What to focus on next week" section is retired.
                Every line in it told the athlete how to train next week, the one thing D204 rules no surface
                does ("the plan prescribes the sessions"). The plan and the weekly check-in carry any change. */}
          </>
        )}

        {/* LOC-858: the way on to the coaching decision, as the approved review frame ends
            (src/preview/b/coach/Review.js, tag loc742-samples). It is drawn for the week the screen was
            opened for, with or without sessions, and opens that week's CoachOutput. CoachOutput is
            registered in the Coach stack only, and this screen is also reached from Recovery (Progress
            stack): opened in place from the Coach stack (Back returns to this review), through the tab from
            anywhere else. The approved review ends on this one row, so "Your week" is not repeated here: the
            Coach home carries the way into the weekly story. */}
        {hasRequestedWeek ? (
          <View style={styles.section}>
            <NavGroup>
              <NavRow
                first
                label={reviewDecisionLabel(isCurrentWeek)}
                onPress={() => navigateInStackOrCrossTab(navigation, 'ProfileTab', 'CoachOutput', { weekStart: weekRange.start ? weekRange.start.getTime() : requestedWeekStart })}
              />
            </NavGroup>
          </View>
        ) : null}
      </Page>
    </SafeAreaView>
  );
}

// --- Styles -------------------------------------------------------------------

const styles = StyleSheet.create({
  safe: { flex: 1 },
  skeletons: { gap: S.md },
  stats: { marginTop: S.xl, gap: S.headingGap },
  statsRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', columnGap: S.lg, rowGap: S.md },
  stat: { flexGrow: 1, flexShrink: 1, flexBasis: 'auto', alignItems: 'flex-start' },
  section: { marginTop: S.xl, gap: S.headingGap },
  list: {},
  muscleRow: { paddingVertical: S.sm },
  muscleTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', columnGap: S.md },
  muscleName: { flexShrink: 1 },
  insightRow: { flexDirection: 'row', alignItems: 'flex-start', columnGap: S.sm, paddingVertical: S.sm },
  insightCopy: { flex: 1, minWidth: 0 },
  insightSub: { marginTop: S.xs },
});
