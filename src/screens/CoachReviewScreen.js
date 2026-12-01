import { useState, useEffect, useRef } from 'react';
import { View, ScrollView, StyleSheet } from 'react-native';
import Text from '../components/Text';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { startOfWeek } from 'date-fns/startOfWeek';
import { endOfWeek } from 'date-fns/endOfWeek';
import { format } from 'date-fns/format';
import { isWithinInterval } from 'date-fns/isWithinInterval';
import { useNavigation } from '@react-navigation/native';
import { colors, spacing, fontSize, fontWeight, radius, type, withAlpha, circle, alpha, fontFamily } from '../styles/theme';
import useTheme from '../hooks/useTheme';
import { getAllWorkouts, getCompletedWorkoutSets, getExerciseLookup, getCurrentMesocycleWeek } from '../lib/database';
import { calculateWeeklyVolume, shouldDeload, MUSCLE_DISPLAY_NAMES, summariseWorkoutSets, buildLast4WeekDeloadBuckets } from '../lib/algorithms';
import { SkeletonCard } from '../components/Skeleton';
import useAppStore from '../store/useAppStore';
import { getPlanRoles } from '../lib/effectiveLandmarks';
import { useShallow } from 'zustand/react/shallow';
import Card from '../components/Card';
import BackHeader from '../components/BackHeader';
import EmptyState from '../components/EmptyState';
import SectionLabel from '../components/SectionLabel';
import { navigateCrossTab, navigateInStackOrCrossTab } from '../navigation/navigateCrossTab';
import { NavRow, NavGroup } from '../components/NavRow';
import { reviewWeekRange, reviewDecisionLabel } from '../lib/coachHomeCopy';
// D219 (design 5.3, lane A5): the check-in review reads the ONE judgement every
// surface that judges a muscle's weekly sets reads (volumeJudgement.js: the
// role-aware band function, the muscle's role from the active plan's facts),
// so a muscle the plan raised reads inside its focus range with the reason and
// nothing here calls planned focus volume "more than you can recover from".
import { judgeWeek, roleFor, toneColors, GROUP, TONE } from '../lib/volumeJudgement';
import { DOT_JOIN } from '../lib/format';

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

// What stood out: below maintenance, above the normal growth range for a muscle
// that is not a focus (and near the top of what studies have tested), or beyond
// the studied range. A focus muscle inside its focus range, or at the top of
// it, is the plan's own intent and never stands out.
function standsOut(judgement) {
  return judgement.group === GROUP.BELOW
    || judgement.group === GROUP.ABOVE_NORMAL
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

function SectionHeading({ title }) {
  return <SectionLabel>{title}</SectionLabel>;
}

function VolumeRow({ muscle, data }) {
  // CP-10 stage 3 (theming, item 1 coach-half polish, 2026-07-10): live theme.
  // See buildLiveStyles' header comment (defined below the frozen `styles`
  // block) for why.
  const t = useTheme();
  const live = buildLiveStyles(t);
  const judgement = judgeMuscle(muscle, data);
  const dot = toneColors(t.colors)[judgement.tone];
  const label = judgement.label;
  const displayName = MUSCLE_DISPLAY_NAMES[muscle] || muscle;
  const sets = Math.round(data.workingSets);

  if (t.redesign) {
    // Review item 62 (the clip check at 360 wide, 2.0x text): the verdict is
    // a line of its own under the name and the set count, in whole words,
    // never a fixed-width badge beside them. Same name, count and verdict.
    return (
      <View style={styles.volumeRowDesign} accessible accessibilityLabel={`${displayName}, ${sets} ${sets === 1 ? 'set' : 'sets'}, ${label}`}>
        <View style={styles.volumeTop}>
          <View style={[styles.volumeDot, { backgroundColor: dot }]} />
          <Text style={[styles.volumeMuscleName, styles.volumeShrink, live.volumeMuscleName]}>{displayName}</Text>
          <Text style={[styles.volumeSetCount, live.volumeSetCount]}>{sets} {sets === 1 ? 'set' : 'sets'}</Text>
        </View>
        <Text style={[styles.volumeVerdict, live.volumeSetCount]}>{label}</Text>
      </View>
    );
  }

  return (
    <View style={styles.volumeRow}>
      <View style={[styles.volumeDot, { backgroundColor: dot }]} />
      <Text style={[styles.volumeMuscleName, live.volumeMuscleName]}>{displayName}</Text>
      <Text style={[styles.volumeSetCount, live.volumeSetCount]}>{sets} {sets === 1 ? 'set' : 'sets'}</Text>
      <View style={[styles.volumeBadge, { backgroundColor: withAlpha(dot, alpha.tint) }]}>
        <Text style={[styles.volumeBadgeText, { color: dot }]}>{label}</Text>
      </View>
    </View>
  );
}

const PROGRESSION_WIN_NOTE = 'Consistent small improvements are the foundation of long-term progress.';

function InsightRow({ icon, iconColor, text, subtext }) {
  // CP-10 stage 3 (theming, item 1 coach-half polish, 2026-07-10): live theme.
  const t = useTheme();
  const live = buildLiveStyles(t);
  return (
    <View style={styles.insightRow}>
      <Ionicons name={icon} size={16} color={iconColor || t.colors.textSecondary} style={styles.insightIcon} />
      <View style={styles.insightTextWrap}>
        <Text style={[styles.insightText, live.insightText]}>{text}</Text>
        {subtext ? <Text style={[styles.insightSubtext, live.insightSubtext]}>{subtext}</Text> : null}
      </View>
    </View>
  );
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
  // CP-10 stage 3 (theming, item 1 coach-half polish, 2026-07-10): live theme.
  // See buildLiveStyles' header comment (defined below the frozen `styles`
  // block) for why.
  const t = useTheme();
  // LOC-742 Step 8 (review item 30): the button that opens this screen says
  // "View coaching review", so the redesigned screen carries the same name.
  const reviewTitle = t.redesign ? 'Coaching review' : 'Weekly volume review';
  const live = buildLiveStyles(t);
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

      const [allWorkouts, allSets, lookup, mesoWeek] = await Promise.all([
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
      ]);
      if (!isCurrentRequest()) return;
      setCurrentMesoWeek(mesoWeek);

      // This week's completed workouts
      const thisWeekWorkouts = allWorkouts.filter(w =>
        w.isCompleted &&
        isWithinInterval(new Date(w.startedAt || w.createdAt || 0), { start: weekStart, end: weekEnd }),
      );
      setWeeklyWorkouts(thisWeekWorkouts);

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
      const patchedBuckets = buildLast4WeekDeloadBuckets(allSets, allWorkouts, lookup, {
        weekAnchorMs: weekStartMs,
        // D219 (design 5.3): the over pass reads the band function and the
        // muscle's role, so a muscle the plan raised is never counted as over.
        roles: _planRoles,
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

  const watchMuscles = trainedMuscles.filter(([muscle, data]) => standsOut(judgeMuscle(muscle, data)));

  // X6: was trainedMuscles.reduce(...data.workingSets), which sums muscle
  // CREDIT (allocateExerciseVolume gives each secondary muscle 0.5+), not a
  // set count -- ten bench sets displayed as 20 "total sets". weeklySetCount
  // is a real count of this week's non-warm-up sets.
  const totalSets = weeklySetCount;

  const topMuscle = trainedMuscles.length > 0
    ? (MUSCLE_DISPLAY_NAMES[trainedMuscles[0][0]] || trainedMuscles[0][0])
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

  const dateLabel =
    weekRange.start && weekRange.end
      ? `${reviewWeekRange(weekRange.start.getTime())} ${format(weekRange.end, 'yyyy')}`
      : '';

  function retryLoad() {
    setLoadError(false);
    setLoading(true);
    loadData();
  }

  // --- Render -----------------------------------------------------------------

  if (loading) {
    return (
      <SafeAreaView style={[styles.safe, live.safe]} edges={['top', 'bottom']}>
        <BackHeader title={reviewTitle} />
        <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingHorizontal: t.screenPadding, gap: spacing.md }}>
          <SkeletonCard height={96} />
          <SkeletonCard height={180} />
          <SkeletonCard height={140} />
          <SkeletonCard height={140} />
        </ScrollView>
      </SafeAreaView>
    );
  }

  // U-B-6: a real read failure is shown as a retryable error, never as "no sessions".
  if (loadError) {
    return (
      <SafeAreaView style={[styles.safe, live.safe]} edges={['top', 'bottom']}>
        <BackHeader title={reviewTitle} />
        <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingHorizontal: t.screenPadding, gap: spacing.md }}>
          <EmptyState
            icon="warning-outline"
            title="Couldn't load your review"
            text="Your sessions are safe. This is a loading problem, not lost data."
            actionLabel="Try again"
            onAction={retryLoad}
          />
        </ScrollView>
      </SafeAreaView>
    );
  }

  const hasData = weeklyWorkouts.length > 0;

  return (
    <SafeAreaView style={[styles.safe, live.safe]} edges={['top', 'bottom']}>
      <BackHeader title={reviewTitle} />
      <ScrollView contentContainerStyle={[styles.content, { paddingHorizontal: t.screenPadding }]} showsVerticalScrollIndicator={false}>

        {/* Date range subline, relocated here now the BackHeader carries the
            page title (previously duplicated as an in-body "Training review"
            heading, drawing a double header under the native bar). */}
        {dateLabel ? <Text style={[styles.headerDate, live.headerDate]}>{dateLabel}</Text> : null}

        {/* -- No data state -- */}
        {!hasData && (
          <EmptyState
            icon="barbell-outline"
            title={`No sessions logged ${weekWord}`}
            text={isCurrentWeek
              ? 'Complete a session from Train and this review will show you the pattern.'
              : 'Nothing was logged in that week, so there is no pattern to show. The coaching decision below still covers it.'}
            actionLabel={isCurrentWeek ? 'Start a workout' : undefined}
            onAction={isCurrentWeek ? () => navigateCrossTab(navigation, 'HomeTab', 'BuildWorkout') : undefined}
            compact
          />
        )}

        {hasData && (
          <>
            {/* -- Sessions this week -- */}
            <Card>
              <Text style={[styles.cardTitle, live.cardTitle]}>{`Sessions ${weekWord}`}</Text>
              {/* Review item 64: on the redesigned path every cell is as wide as its own
                  content and the row wraps whole cells, so three sit across where they fit
                  and "Triceps most trained" drops whole to the next row at large text. */}
              <View style={[styles.statsRow, t.redesign && styles.statsRowWrap]}>
                <View style={[styles.statItem, t.redesign && styles.statItemOwn]}>
                  <Text style={[styles.statValue, live.statValue]}>{weeklyWorkouts.length}</Text>
                  <Text style={[styles.statLabel, live.statLabel]}>{weeklyWorkouts.length === 1 ? 'session' : 'sessions'}</Text>
                </View>
                {t.redesign ? null : <View style={[styles.statDivider, live.statDivider]} />}
                <View style={[styles.statItem, t.redesign && styles.statItemOwn]}>
                  <Text style={[styles.statValue, live.statValue]}>{Math.round(totalSets)}</Text>
                  <Text style={[styles.statLabel, live.statLabel]}>total sets</Text>
                </View>
                {topMuscle && (
                  <>
                    {t.redesign ? null : <View style={[styles.statDivider, live.statDivider]} />}
                    <View style={[styles.statItem, t.redesign && styles.statItemOwn]}>
                      <Text style={[styles.statValue, live.statValue]} numberOfLines={t.redesign ? undefined : 1}>{topMuscle}</Text>
                      <Text style={[styles.statLabel, live.statLabel]}>most trained</Text>
                    </View>
                  </>
                )}
              </View>
            </Card>

            {/* -- Volume status -- */}
            {trainedMuscles.length > 0 && (
              <View style={styles.section}>
                <SectionHeading title={`Volume ${weekWord}`} />
                <Text style={[styles.sectionSubtext, live.sectionSubtext]}>
                  How much training each muscle group received, and whether it falls within a helpful range for growth.
                </Text>
                <Card style={styles.cardNoPad}>
                  {trainedMuscles.map(([muscle, data], i) => (
                    <View
                      key={muscle}
                      style={[
                        styles.volumeRowWrap,
                        i < trainedMuscles.length - 1 && styles.volumeRowBorder,
                        i < trainedMuscles.length - 1 && live.volumeRowBorder,
                      ]}
                    >
                      <VolumeRow muscle={muscle} data={data} />
                    </View>
                  ))}
                </Card>
              </View>
            )}

            {/* -- What went well -- */}
            <View style={styles.section}>
              <SectionHeading title="What went well" />
              {optimalMuscles.length === 0 && progressionWins.length === 0 ? (
                <Card>
                  <Text style={[styles.emptySubText, live.emptySubText]}>
                    Keep logging sessions and patterns will show up here.
                  </Text>
                </Card>
              ) : (
                <Card style={styles.insightCard}>
                  {/* Review item 31: the same encouragement is said once under the
                      heading on the redesigned path, not under every win. */}
                  {t.redesign && progressionWins.length > 0 ? (
                    <Text style={[styles.sectionSubtext, live.sectionSubtext]}>{PROGRESSION_WIN_NOTE}</Text>
                  ) : null}
                  {optimalMuscles.map(([muscle, data]) => {
                    const j = judgeMuscle(muscle, data);
                    return (
                      <InsightRow
                        key={muscle}
                        icon="checkmark-circle-outline"
                        iconColor={t.colors.success}
                        text={`${MUSCLE_DISPLAY_NAMES[muscle] || muscle}${DOT_JOIN}${j.label.toLowerCase()}`}
                        subtext={j.reason ?? j.line}
                      />
                    );
                  })}
                  {progressionWins.map((win, i) => (
                    <InsightRow
                      key={`win-${i}`}
                      icon="trending-up-outline"
                      iconColor={t.colors.primary}
                      text={`${win.exerciseName}${DOT_JOIN}${win.detail}`}
                      subtext={t.redesign ? null : PROGRESSION_WIN_NOTE}
                    />
                  ))}
                </Card>
              )}
            </View>

            {/* -- What to watch -- */}
            <View style={styles.section}>
              <SectionHeading title="What stood out" />
              {watchMuscles.length === 0 && !showDeloadSuggestion && !jointFlag ? (
                <Card>
                  <Text style={[styles.emptySubText, live.emptySubText]}>
                    {`Nothing to flag ${weekWord}, your training is looking nicely balanced.`}
                  </Text>
                </Card>
              ) : (
                <Card style={styles.insightCard}>
                  {watchMuscles.map(([muscle, data]) => {
                    const j = judgeMuscle(muscle, data);
                    return (
                      <InsightRow
                        key={muscle}
                        icon="information-circle-outline"
                        iconColor={j.tone === TONE.BEYOND ? t.colors.macroCarb : t.colors.textMuted}
                        text={`${MUSCLE_DISPLAY_NAMES[muscle] || muscle}${DOT_JOIN}${j.label.toLowerCase()}`}
                        subtext={j.line}
                      />
                    );
                  })}

                  {showDeloadSuggestion && (
                    <InsightRow
                      icon="battery-half-outline"
                      iconColor={t.colors.warning}
                      text="Your recent sessions show signs of building fatigue"
                      subtext="This looks back over your last four weeks. It's a picture of how you've been recovering, not an instruction. Your plan sets your sessions."
                    />
                  )}

                  {jointFlag && (
                    <InsightRow
                      icon="medkit-outline"
                      iconColor={t.colors.error}
                      text={`Joint discomfort noted during sessions ${weekWord}`}
                      subtext="If a movement hurts, swap it for a pain-free one, or add the pain under Injuries & limitations so your plan works around it."
                    />
                  )}
                </Card>
              )}
            </View>

            {/* D204 addendum 3 (lead ruling, 2026-09-26): the "What to focus
                on next week" section is retired. Every line in it told the
                athlete how to train next week (reduce sets, add a session,
                make it a recovery week), the one thing D204 rules no surface
                does ("the plan prescribes the sessions"), and it sat under a
                row saying the review is "not an instruction". What it drew
                on is described above in "What stood out"; the plan and the
                weekly check-in carry any change. */}
          </>
        )}

        {/* LOC-858: the way on to the coaching decision, as the approved review
            frame ends (src/preview/b/coach/Review.js, tag loc742-samples). It
            is drawn for the week the screen was opened for, with or without
            sessions, and opens that week's CoachOutput. CoachOutput is
            registered in the Coach stack only, and this screen is also reached
            from Recovery (Progress stack): opened in place from the Coach stack
            (Back returns to this review), through the tab from anywhere else. */}
        {hasRequestedWeek ? (
          <NavGroup>
            <NavRow
              icon="git-branch-outline"
              label={reviewDecisionLabel(isCurrentWeek)}
              onPress={() => navigateInStackOrCrossTab(navigation, 'ProfileTab', 'CoachOutput', { weekStart: weekRange.start ? weekRange.start.getTime() : requestedWeekStart })}
            />
          </NavGroup>
        ) : null}

        <View style={styles.bottomSpacer} />
      </ScrollView>
    </SafeAreaView>
  );
}

// --- Styles -------------------------------------------------------------------

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: spacing.lg,
    gap: spacing.xl,
  },
  bottomSpacer: {
    height: spacing.xxxl,
  },

  // Date range subline (BackHeader now carries the page title).
  headerDate: {
    fontSize: fontSize.sm,
    color: colors.textMuted,
    marginBottom: -spacing.sm,
  },

  // Cards
  cardNoPad: {
    padding: 0,
    overflow: 'hidden',
  },
  cardTitle: {
    ...type.overline,
    color: colors.textMuted,
    marginBottom: spacing.md,
  },

  // Sessions stats row
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statItem: {
    flex: 1,
    alignItems: 'center',
    gap: spacing.xs,
  },
  // Redesigned path (review item 64): a row of whole cells, each sized by its content.
  statsRowWrap: {
    flexWrap: 'wrap',
    alignItems: 'flex-start',
    columnGap: spacing.lg,
    rowGap: spacing.md,
  },
  statItemOwn: {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 'auto',
    alignItems: 'flex-start',
  },
  statValue: {
    fontSize: fontSize.xl,
    fontFamily: fontFamily.heavy, fontWeight: fontWeight.heavy,
    color: colors.textPrimary,
    textAlign: 'center',
  },
  statLabel: {
    ...type.caption,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  statDivider: {
    width: 1,
    height: 36,
    backgroundColor: colors.border,
  },

  // Sections
  section: {
    gap: spacing.sm,
  },
  sectionSubtext: {
    ...type.captionTight,
    color: colors.textMuted,
  },

  // Volume rows
  volumeRowWrap: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  volumeRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSubtle,
  },
  volumeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  // Redesigned path: name and count on one line, the verdict under it.
  volumeRowDesign: { gap: spacing.xxs },
  volumeTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  volumeShrink: { flexShrink: 1, minWidth: 0 },
  volumeVerdict: { marginLeft: spacing.md + 8, flexShrink: 1 },
  volumeDot: {
    width: 8,
    height: 8,
    borderRadius: circle(8),
  },
  volumeMuscleName: {
    flex: 1,
    fontSize: fontSize.md,
    fontFamily: fontFamily.medium, fontWeight: fontWeight.medium,
    color: colors.textPrimary,
  },
  volumeSetCount: {
    fontSize: fontSize.sm,
    color: colors.textSecondary,
  },
  volumeBadge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xxs,
    borderRadius: radius.sm,
    minWidth: 80,
    alignItems: 'center',
  },
  volumeBadgeText: {
    fontSize: fontSize.xs,
    fontFamily: fontFamily.semibold, fontWeight: fontWeight.semibold,
  },

  // Insight rows
  insightCard: {
    gap: spacing.md,
  },
  insightRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  insightIcon: {
    marginTop: spacing.xxs,
  },
  insightTextWrap: {
    flex: 1,
    gap: spacing.xxs,
  },
  insightText: {
    ...type.bodySm,
    fontWeight: fontWeight.medium,
    color: colors.textPrimary,
  },
  insightSubtext: {
    ...type.captionTight,
    color: colors.textSecondary,
  },

  emptySubText: {
    ...type.bodySm,
    color: colors.textMuted,
  },
});

// CP-10 stage 3 (theming, item 1 coach-half polish, 2026-07-10): buildLiveStyles
// mirrors only the colour/fontSize/type-bearing sub-properties of the frozen
// `styles` block above, at identical rest values; pure layout keys (flex/
// padding/gap, no token) are correctly omitted. Same pattern as
// WorkoutSummaryScreen.js's buildLiveStyles.
function buildLiveStyles(t) {
  return {
    safe: { backgroundColor: t.colors.background },
    headerDate: { fontSize: t.fontSize.sm, color: t.colors.textMuted },
    cardTitle: { ...t.type.overline, color: t.colors.textMuted },
    statValue: { fontSize: t.fontSize.xl, color: t.colors.textPrimary },
    statLabel: { ...t.type.caption, color: t.colors.textSecondary },
    statDivider: { backgroundColor: t.colors.border },
    sectionSubtext: { ...t.type.captionTight, color: t.colors.textMuted },
    volumeRowBorder: { borderBottomColor: t.colors.borderSubtle },
    volumeMuscleName: { fontSize: t.fontSize.md, color: t.colors.textPrimary },
    volumeSetCount: { fontSize: t.fontSize.sm, color: t.colors.textSecondary },
    insightText: { ...t.type.bodySm, color: t.colors.textPrimary },
    insightSubtext: { ...t.type.captionTight, color: t.colors.textSecondary },
    emptySubText: { ...t.type.bodySm, color: t.colors.textMuted },
  };
}
