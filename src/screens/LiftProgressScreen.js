import { useState, useCallback, useRef, useMemo } from 'react';
import {
  View, StyleSheet, RefreshControl, useWindowDimensions,
} from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { SafeAreaView } from 'react-native-safe-area-context';
import { safeDate, safeFormatDate, safeNumber, safeToFixed } from '../lib/safeFormat';
import { useFocusEffect } from '@react-navigation/native';
import { redesignTokens, panelSlice } from '../styles/theme';
import { designRole } from '../styles/designRole';
import useTheme from '../hooks/useTheme';
import useReturnToTab from '../hooks/useReturnToTab';
import { stackAtFontScale } from '../hooks/useStackAtLargeText';
import BackHeader from '../components/BackHeader';
import AnimatedEntrance from '../components/AnimatedEntrance';
import Press from '../components/Press';
import Type from '../components/Type';
import Icon from '../components/Icon';
import ExerciseThumb from '../components/ExerciseThumb';
import ChipRow from '../components/ChipRow';
import Card from '../components/Card';
import PeekMenu from '../components/PeekMenu';
import { NavRow } from '../components/NavRow';
import InfoTooltip from '../components/InfoTooltip';
import SectionLabel from '../components/SectionLabel';
import SearchBar from '../components/SearchBar';
import QuietEmpty from '../components/QuietEmpty';
import EmptyState from '../components/EmptyState';
import SetLockup from '../components/SetLockup';
import { Divider, PageSideContext, usePageSide } from '../components/Page';
import { SkeletonRow } from '../components/Skeleton';
import VolyumeChart from '../components/VolyumeChart';
import { getCompletedWorkoutSets, getExerciseLookup, getLatestBodyWeight, getUserBodyProfile } from '../lib/database';
import { buildLiftProgressRows, buildExerciseMetricSeries, seriesDeltaPct } from '../lib/liftProgress';
import { buildLoadSemanticsById } from '../lib/algorithms';
import { getStrengthLevel, nextLevelLoadKg, hasStandardsForSex, summariseStrengthStanding, matchStandardKey } from '../lib/strengthStandards';
import { describeSet } from '../lib/sessionSetFormat';
import { buildWeeklyLoadSeries, getWeeklyLoadWindow, DEFAULT_LOAD_WEEKS } from '../lib/progressSeries';
import { formatNumber, isPoundUnit, kg, kgByReps, loadIn, loadTotal, unitLabel } from '../lib/format';
import { joinSep, plural } from '../lib/displayFormat';
import useAppStore from '../store/useAppStore';
import { useShallow } from 'zustand/react/shallow';
import { logError } from '../lib/errorLog';
import useSafetyState from '../hooks/useSafetyState';
import { withholdsWeightFigures } from '../lib/safetyState';
import { touchTarget } from '../styles/layout';
import useHideNumbers from '../hooks/useHideNumbers';

const space = redesignTokens.space;

// Lifts, the single home for "am I getting stronger" (LOC-868, piece 11; the
// approved `LiftProgress` frame). It leads with the headline (how many lifts
// got stronger in the last 30 days, then those lifts), one fixed filter row
// above the list (search, All lifts / Recent bests, and ONE control for the
// trend each row draws), then every lift you have trained by its
// estimated-1RM trajectory, most recent first, as hairline rows. Where you
// stand overall (the strength level, behind one disclosure row) and the weekly
// "Weight lifted" chart sit BELOW the list, so the first lift is the first
// thing under the controls rather than several screens down (F-239). Tap a
// lift for its full chart, PRs and goal on ExerciseDetail.

// Drawn for the eye only: a screen reader hears the same words from the panel that holds them.
const NOT_READ = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' };

// A lift is at a recent best when its latest session is its best estimated max
// to date (and it has been trained more than once, so "best" means something).
function isRecentBest(row) {
  return row.sessions > 1 && row.latestE1rm != null && row.bestE1rm != null
    && row.latestE1rm >= row.bestE1rm - 0.05;
}

/**
 * A relative-strength row's second line: the ratio to body weight, then the
 * distance to the next level (D231: moved here from the retired Athlete
 * profile's strength baselines, with the rule it carried). Under an open ED
 * flag, a failed read or the unknown state (`withheld`, D228 item 2 tier c) the
 * ratio goes and the distance stays: it is a figure in the lift's own unit, as
 * the standing headline's "to Advanced" line already is. With no next level
 * and a withheld ratio there is no line. The ratio is written one way at every
 * size, "1.95x your body weight" (F-243: the same list used to mix this with
 * a percentage form). Pure.
 */
export function strengthRowSub({ level, bestE1rm, units, withheld }) {
  const hasNext = !!(level?.nextLabel && level?.nextTarget) && bestE1rm != null && Number.isFinite(Number(bestE1rm));
  const distance = hasNext
    ? `${kg(Math.max(0, level.nextTarget - Number(bestE1rm)), { units, maxDp: 1 })} to ${level.nextLabel}`
    : null;
  if (withheld) return distance;
  const ratio = `${level.ratio.toFixed(2)}x your body weight`;
  return joinSep(ratio, distance);
}

/**
 * "Next level at 102.5 kg \u00d7 5": the next level as a set to aim for. Silent
 * at the top level, without a logged best, and wherever body weight is
 * withheld, since the load is a multiple of it. Pure.
 */
export function nextLevelLine({ level, bestE1rm, units, withheld }) {
  if (withheld || !(Number(bestE1rm) > 0)) return null;
  const load = nextLevelLoadKg(level, { units });
  return load ? `Next level at ${kgByReps(load, 5, { units })}` : null;
}

/**
 * The standing headline in two plain sentences (F-243, the register's own
 * example): "Novice overall, across 5 main lifts. 2.1 kg to Intermediate on
 * Overhead press." The distance is a figure in the lift's own unit, so it is
 * not a body-weight figure and prints under every safety state, as it did.
 * Null with no standing. Pure.
 */
export function standingSummary(standing, units) {
  if (!standing) return null;
  const lifts = plural(standing.count, 'lift');
  const first = `${standing.overallLabel} overall, across ${standing.count} main ${lifts}.`;
  const second = standing.nearest
    ? `${kg(standing.nearest.delta, { units })} to ${standing.nearest.toLabel} on ${standing.nearest.lift}.`
    : 'At the top of the standards on every tracked lift.';
  return `${first} ${second}`;
}

// R1 (per-exercise metric switcher): the lenses the sparkline can draw, beyond
// the default best-set estimated-1RM trend. Each maps one logged set to a
// number; the session value is the max of its sets (best effort that session),
// except totalReps/volume which sum the session. Mirrors Hevy's bestSet /
// heaviestWeight / totalReps / bestSetVolume enum, framed as the user's own
// progress (no comparison, no rank). Reuses already-loaded sets, no new query.
// T24/O20 (comprehension-trust-audit-2026-08-06): this lens used to be
// labelled "Volume", but the app already defines "Volume" app-wide as
// weekly hard sets for a muscle (GLOSSARY.volume) -- a session's
// weight-times-reps total is a different thing and colliding the two names
// misled users. Renamed to plain "Total lifted" language; same underlying
// series (see buildExerciseMetricSeries's 'volume' key), only the copy
// changed.
const METRICS = [
  { key: 'e1rm', label: 'Est. max' },
  { key: 'heaviest', label: 'Heaviest weight' },
  { key: 'reps', label: 'Total reps' },
  { key: 'volume', label: 'Total lifted' },
];

// Item 7 (campaign 2026-07-10): the row's headline numeral used to stay
// e1RM-based even when a non-default metric lens was selected, so a
// volume-shaped sparkline sat under an "est. max" label. Each entry names
// the headline label for its lens and whether the value is a weight in the
// display unit (kg/lbs suffix) or a bare count, mirroring ExerciseDetail's
// WEIGHT_METRICS split.
//
// T24/O20: 'volume' is a weight (kg), not a bare count -- isWeight flips to
// true so the headline renders the unit and (session totals can run into
// five figures) an en-GB thousands separator, instead of a bare unitless
// number.
const METRIC_HEADLINE = {
  e1rm: { label: 'Est. max', isWeight: true },
  heaviest: { label: 'heaviest', isWeight: true },
  reps: { label: 'most reps', isWeight: false },
  volume: { label: 'total lifted', isWeight: true },
};

// At the shared large-text scale and over (hooks/useStackAtLargeText.js), two lines hold only a few words, so a
// lift name may take two more (the same rule ClampedName applies to a name).

/** A latest workout under this share of the lift's best estimate is not compared with the first one. */
const LIGHT_LATEST_SHARE = 0.6;

function trendColor(t, deltaPct) {
  if (deltaPct == null) return t.colors.textMuted;
  // Design audit 2026-12-19 (#55): a rise is ink, not the light-blue `success` that no other text in the app wears.
  if (deltaPct > 0) return t.colors.textPrimary;
  if (deltaPct < 0) return t.colors.error;
  return t.colors.textMuted;
}

export default function LiftProgressScreen({ navigation, route }) {
  useReturnToTab(navigation, route);
  // F7: subscribe to just these fields (a bare useAppStore() re-renders on every store mutation).
  const { user, units, storeSex } = useAppStore(useShallow(s => ({
    user: s.user,
    units: s.units,
    storeSex: s.userProfile?.sex ?? null,
  })));
  // D228 item 2, tier c (founder 2026-10-15): under an open ED flag, a failed
  // read or the unknown state (never calm alone) the relative-strength card
  // says "Based on your body weight" with no figure, and each lift keeps its
  // level word and drops its "N x your body weight" line.
  const safety = useSafetyState(user?.id);
  // A concerning Wellbeing check score withholds the same (founder ruling, 24 Dec 2026).
  const withholdWeight = withholdsWeightFigures(safety) || safety.scoffPositive === true;
  // s4 / F-119 (owner answer 11 Dec 2026): the strength standing is a verdict
  // built on a body-weight ratio, so calm mode softens it too. Calm joins the
  // tier above for this card only: no body-weight figure, no ratio; the level
  // word and the distance in the lift's own unit stay.
  // Pregnant or postnatal (bodyAnswers.js): the same, as the weight is not read.
  const withholdStanding = withholdWeight || !!safety?.calm || !!safety?.weightReadOff;
  const [rows, setRows] = useState([]);
  const hideNumbers = useHideNumbers();
  const [bodyWeight, setBodyWeight] = useState(null);
  const [strengthLevels, setStrengthLevels] = useState({});
  // The sex the standards are read for: the stored body profile's, else the store's (as the coach reads it).
  const [sex, setSex] = useState(null);
  // LOC-742 Step 6 (review items 48 and 55): the same pass the Progress tab's
  // Strength headline reads, so the "Getting stronger" count and its list agree.
  // Campaign 23 (§20/§27): the Training Load hero + its 8-week chart demoted
  // off the Progress landing into this drilldown, Monday-anchored (§6, IA-2:
  // the landing's rolling-week hero used to disagree with the Monday-
  // anchored volume strip on the same screen about what "this week" meant).
  const [weeklyLoad, setWeeklyLoad] = useState([]);
  const [weeklyLoadSessionCount, setWeeklyLoadSessionCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState('all'); // 'all' | 'best'
  // C1: free-text filter on exercise name, same case-insensitive substring
  // match as ExercisePickerModal's search box. Purely client-side over the
  // already-loaded rows; keeps the existing most-recent-first sort.
  const [query, setQuery] = useState('');
  // R1 per-exercise metric switcher: which lens the row sparklines draw.
  // 'e1rm' is the default (matches the est-max headline). The other lenses
  // recompute from the same loaded sets, no new data source.
  const [metric, setMetric] = useState('e1rm');
  const [metricSeries, setMetricSeries] = useState(() => new Map());
  const [loadError, setLoadError] = useState(false);
  const peekRef = useRef(null);
  const loadRequestRef = useRef(0);
  const loadedForRef = useRef(null);
  // CP-10 batch G (2026-07-11): live theme (src/hooks/useTheme.js).
  const t = useTheme();
  const side = usePageSide();

  useFocusEffect(useCallback(() => {
    // The skeleton is for the first read only; a later one is quiet, and the list stays while it runs.
    loadData({ quiet: loadedForRef.current != null && loadedForRef.current === user?.id });
    loadedForRef.current = user?.id ?? null;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, storeSex]));

  async function loadData({ quiet = false } = {}) {
    const requestId = loadRequestRef.current + 1;
    loadRequestRef.current = requestId;
    const isCurrentRequest = () => loadRequestRef.current === requestId;

    if (!quiet) {
      setLoading(true);
      setLoadError(false);
    }

    if (!user?.id) {
      setRows([]);
      setMetricSeries(new Map());
      setBodyWeight(null);
      setStrengthLevels({});
      setWeeklyLoad([]);
      setWeeklyLoadSessionCount(0);
      setLoading(false);
      return true;
    }

    try {
      // D218 (founder order 2026-10-03, audit F-4 and F-13): the shared
      // exercise lookup (unfiltered, survivor-aware, a set's own name snapshot
      // as the fallback), not the filtered library. A null lookup (a test
      // double) reads as an empty library.
      const [sets, lookup, bw] = await Promise.all([
        getCompletedWorkoutSets(user.id),
        getExerciseLookup(),
        getLatestBodyWeight(user.id),
      ]);
      if (!isCurrentRequest()) return false;
      let standardsSex = storeSex;
      try { standardsSex = (await getUserBodyProfile(user.id))?.sex ?? storeSex; } catch (_) { /* the store's answer stands */ }
      if (!isCurrentRequest()) return false;
      setSex(standardsSex);
      const exercises = lookup?.rows ?? [];
      const builtRows = buildLiftProgressRows(sets, lookup);
      // Each row carries its library row, for the still beside its name.
      setRows(builtRows.map((r) => ({ ...r, exercise: lookup?.get?.(r.exerciseId) ?? null })));
      // Recompute the alternate metric series from the same sets, so the
      // metric switcher has every lens ready without a reload. Pass an
      // exercise-type map so distance/duration exercises (which reuse the
      // weight column) don't plot nonsense volume/heaviest series, and the
      // load-semantics map so an assistance machine's e1RM lens is empty
      // (D218: the number entered is the help). The series is keyed by the
      // RESOLVED exercise id, as the rows above are, so a lift logged under a
      // retired id and its survivor draws one series on every lens.
      const typeById = new Map(
        exercises.map(e => [e.id, e.exercise_type ?? e.exerciseType ?? 'weight_reps']),
      );
      const resolvedSets = lookup
        ? (sets || []).map((s) => {
          const id = lookup.resolve(s)?.id;
          return id != null && id !== (s.exerciseId ?? s.exercise_id) ? { ...s, exerciseId: id } : s;
        })
        : sets;
      setMetricSeries(buildExerciseMetricSeries(resolvedSets, typeById, lookup?.loadSemanticsById ?? null, units));
      const exerciseTypeById = Object.fromEntries(typeById);
      // D107-2: per-hand sets count x2 in weekly load, assistance excluded.
      const loadSemanticsById = buildLoadSemanticsById(exercises);
      // AnalyticsScreen.stage3Guards.test.js pins this exact call (one
      // production call site, weekBoundary: 'monday') byte-for-byte -- do
      // not add args here. The B2 gate below reads its own Date.now() a
      // statement later instead of sharing a `now` through this call.
      setWeeklyLoad(buildWeeklyLoadSeries(sets, { exerciseTypeById, loadSemanticsById, weekBoundary: 'monday' }));
      // B2 (progress-tab audit 2026-09-24): the hero gate used to count
      // distinct workouts over ALL loaded sets (all time), while the hero's
      // own chart above only ever draws the last 8 Monday-anchored weeks --
      // a returning user with old sessions and nothing recent saw the hero
      // appear with an empty "This week: 0" chart. Gate on distinct
      // workouts whose sets fall inside that SAME window instead.
      // getWeeklyLoadWindow shares the exact bounds-building code the call
      // above's monday branch uses internally, so this cannot drift from
      // what that chart actually draws (both resolve `now` a statement
      // apart, never far enough to cross a Monday boundary).
      const loadWindow = getWeeklyLoadWindow(DEFAULT_LOAD_WEEKS);
      const inWindowWorkoutIds = new Set(
        (sets || [])
          .filter(s => {
            const at = Number(s.createdAt ?? s.created_at) || 0;
            return at >= loadWindow.startMs && at < loadWindow.endMs;
          })
          .map(s => s.workoutId ?? s.workout_id),
      );
      setWeeklyLoadSessionCount(inWindowWorkoutIds.size);

      if (bw?.weightKg) {
        // Bodyweight is canonical kg and so are the estimated maxes (gym weight
        // is stored in kilograms whatever unit it is read in, F-174), so the
        // ratio is kg over kg. Compare like with like (A2-043: a lbs user's
        // ratio was once lbs/kg, inflated ~2.2x, so everyone read as Elite).
        // The "Based on X body weight" line converts for pounds at display.
        const bwValue = Math.round(bw.weightKg * 10) / 10;
        setBodyWeight(bwValue);
        // B4 (progress-tab audit 2026-09-24): the STANDARD's category
        // (bench/squat/deadlift/ohp/row) is the identity, not the exercise's
        // own name -- two variants of the same lift (the high-bar and the
        // low-bar back squat) are both scored against the SAME standard and
        // must collapse to one row, keyed by category,
        // keeping whichever variant currently has the best ratio and naming
        // the row after that variant.
        const levels = {};
        for (const r of builtRows) {
          if (!r.bestE1rm) continue;
          const exercise = lookup?.get(r.exerciseId);
          const key = matchStandardKey(exercise);
          if (!key) continue;
          const lvl = getStrengthLevel(exercise, r.bestE1rm, bwValue, standardsSex);
          if (!lvl) continue;
          if (!levels[key] || lvl.ratio > levels[key].level.ratio) {
            levels[key] = { name: r.name, level: lvl, bestE1rm: r.bestE1rm };
          }
        }
        setStrengthLevels(levels);
      } else {
        setBodyWeight(null);
        setStrengthLevels({});
      }
      setLoadError(false);
      return true;
    } catch (e) {
      if (!isCurrentRequest()) return false;
      logError('LiftProgressScreen.loadData', e);
      // A quiet re-read that fails leaves what is on screen in place.
      if (quiet) return true;
      setRows([]);
      setMetricSeries(new Map());
      setBodyWeight(null);
      setStrengthLevels({});
      setWeeklyLoad([]);
      setWeeklyLoadSessionCount(0);
      setLoadError(true);
      return true;
    } finally {
      if (isCurrentRequest()) setLoading(false);
    }
  }

  async function handleRefresh() {
    setRefreshing(true);
    const completedCurrent = await loadData();
    if (completedCurrent) setRefreshing(false);
  }

  // Campaign 23 (§9): the standing share CTA moved off the Progress landing
  // with the hero itself. Sharing weekly load is still available, one tap
  // deep, from here.
  function makeWeightLiftedCard() {
    if (!weeklyLoad || weeklyLoad.length < 2) return;
    const u = unitLabel(units === 'lbs' ? 'lbs' : 'kg');
    const latest = weeklyLoad[weeklyLoad.length - 1]?.value || 0;
    const avg = Math.round(weeklyLoad.reduce((sum, p) => sum + p.value, 0) / weeklyLoad.length);
    navigation.navigate('ShareCard', {
      milestoneData: {
        eyebrow: 'Weight lifted',
        title: 'Your weight lifted',
        heroValue: Math.round(loadIn(latest, u)).toLocaleString('en-GB'),
        heroUnit: `${u} lifted, this week`,
        caption: `Averaging ${loadTotal(avg, u)} a week over the last ${weeklyLoad.length} weeks.`,
        date: Date.now(),
        stats: [],
      },
    });
  }

  function openLiftMenu(row, originRect) {
    const items = [
      {
        icon: 'analytics-outline',
        label: 'View exercise detail',
        // Origin-aware hero zoom (D31): grow ExerciseDetail from the tapped
        // row even via the peek menu; the card sits behind the menu, so the
        // growth still reads from its real position. Falls back to centre
        // zoom when the rect couldn't be measured.
        onPress: () => navigation.navigate('ExerciseDetail', { exerciseId: row.exerciseId, tab: 'history', __heroOrigin: originRect || undefined }),
      },
    ];
    // EP-23/UI-11: bestE1rm/lastTrainedAt can be malformed after a bad
    // restore/sync; only offer sharing when the weight is actually a finite
    // number, and never let a bad lastTrainedAt crash the long-press menu by
    // calling toISOString() on an Invalid Date.
    if (safeNumber(row.bestE1rm) > 0) {
      items.push({
        icon: 'share-outline',
        label: 'Share this PR',
        onPress: () => navigation.navigate('ShareCard', {
          prData: {
            exerciseName: row.name,
            weight: safeToFixed(row.bestE1rm, 1),
            reps: '1',
            units,
            date: (safeDate(row.lastTrainedAt) ?? new Date()).toISOString(),
          },
        }),
      });
    }
    peekRef.current?.open({ title: row.name, items });
  }

  // F-239: the four metric chips became ONE control. It opens the existing
  // peek menu with the four lenses, the chosen one ticked; the choice stays
  // this screen's local state.
  function openMetricMenu() {
    peekRef.current?.open({
      title: 'Trend shown on each lift',
      items: METRICS.map(m => ({
        icon: metric === m.key ? 'checkmark-circle' : 'ellipse-outline',
        label: m.label,
        onPress: () => setMetric(m.key),
      })),
    });
  }

  const standing = useMemo(() => {
    const rowByName = Object.fromEntries(rows.map(r => [r.name, r]));
    // B4: strengthLevels is now keyed by standard category, one entry per
    // category (see loadData) -- Object.values's length is therefore
    // already the category count summariseStrengthStanding reports as
    // "main lifts", with no further change needed there.
    return summariseStrengthStanding(
      Object.values(strengthLevels).map(({ name, level }) => ({
        lift: name,
        oneRm: rowByName[name]?.bestE1rm ?? null,
        level,
      })),
    );
  }, [rows, strengthLevels]);

  const hasStanding = bodyWeight && Object.keys(strengthLevels).length > 0;
  // B3: bodyweight is set and lifts exist, but none of them matched any of
  // the five tracked standards (e.g. only isolation/machine work logged so
  // far) -- the prior render left this slot blank instead of saying so.
  // With no table for this person's sex there is no level to promise, so neither prompt shows.
  const standardsApply = hasStandardsForSex(sex);
  const noMatchingStandard = standardsApply && bodyWeight && rows.length > 0 && Object.keys(strengthLevels).length === 0;
  const tabRows = filter === 'best' ? rows.filter(isRecentBest) : rows;
  // C1: substring match on name, case-insensitive; an empty query is a no-op
  // so clearing the box restores the tab's full, already-sorted list.
  const q = query.trim().toLowerCase();
  const data = q ? tabRows.filter(r => r.name.toLowerCase().includes(q)) : tabRows;

  const currentMetric = METRICS.find(m => m.key === metric) || METRICS[0];
  const listTitle = q ? 'Matching lifts' : filter === 'best' ? 'Recent bests' : 'All lifts';

  // The headline, then the title of the list the rows below belong to. The
  // controls are NOT here: they are fixed above the list (see `filters`).
  // Design audit r8 V-075/V-076: the "Getting stronger" block listed the same lifts as "All lifts" below it, so it is
  // gone from this screen (the Progress tab keeps its Strength headline); "Recent bests" is the filter for it. The
  // trend control sits on the list's own heading row instead of a third, differently sized chip beside the filters.
  const header = rows.length > 0 ? (
    <View style={styles.listHead}>
      <SectionLabel variant="title" heading style={styles.listTitle}>{listTitle}</SectionLabel>
      <Press
        label={`Trend shown: ${currentMetric.label}. Change`}
        onPress={openMetricMenu}
        // Design round 2 (2026-12-19, R8): the lens control is a plain action (words and a chevron), not a boxed choice.
        style={styles.metricControl}
        testID="lift-metric-control"
      >
        <Type role="label">{currentMetric.label}</Type>
        <Icon name="chevron-down" role="inline" color={t.colors.textMuted} />
      </Press>
    </View>
  ) : null;

  // Below the list (F-239): where you stand overall behind one disclosure row,
  // then the Campaign 23 "Weight lifted" hero (the demoted Training Load hero
  // + 8-week chart, relabelled and Monday-anchored) with its share image.
  const footer = (
    <View style={styles.footer}>
      <StandingSection
        standing={standing}
        strengthLevels={strengthLevels}
        bodyWeight={bodyWeight}
        withheld={withholdStanding || hideNumbers}
        // A gym weight stays under Hide numbers; the safety state still withholds it (it is a multiple of body weight).
        nextWithheld={withholdStanding}
        units={units}
        hasStanding={!!hasStanding}
        noMatchingStandard={!!noMatchingStandard}
        showBodyWeightDoor={standardsApply && !bodyWeight && rows.length > 0}
        onAddBodyWeight={() => navigation.navigate('BodyMetrics')}
      />
      {weeklyLoadSessionCount >= 3 && (
        <View style={styles.weightLiftedSection}>
          <SectionLabel variant="title" heading>Training</SectionLabel>
          <WeightLiftedHero series={weeklyLoad} units={units} onMakeCard={makeWeightLiftedCard} />
        </View>
      )}
    </View>
  );

  // One fixed block above the list: search, then ONE row holding the two
  // filter chips and the single trend control. It wraps whole rather than
  // clipping at large text, and every control is at least 48 dp.
  const filters = rows.length > 0 ? (
    <View testID="lift-filters" style={[styles.filters, { paddingHorizontal: side }]}>
      <SearchBar
        style={styles.searchBar}
        value={query}
        onChangeText={setQuery}
        placeholder="Search exercises"
        accessibilityLabel="Search lifts"
      />
      <View testID="lift-filter-row" style={styles.filterRow}>
        <ChipRow
          style={styles.filterChips}
          chipStyle={styles.chipTarget}
          options={[{ value: 'all', label: 'All lifts' }, { value: 'best', label: 'Recent bests' }]}
          value={filter}
          onChange={setFilter}
          accessibilityLabel="Lift filter"
        />
      </View>
    </View>
  ) : null;

  return (
    <PageSideContext.Provider value={side}>
      <SafeAreaView style={[styles.safe, { backgroundColor: t.colors.background }]} edges={['top', 'bottom']}>
        <BackHeader title="Lifts" />
        {filters}
        <FlashList
          // Dragging the results puts the keyboard away (owner report 22 Dec 2026: a search keyboard never left the screen).
          keyboardDismissMode="on-drag"
          data={data}
          keyExtractor={r => String(r.exerciseId)}
          contentContainerStyle={{ paddingHorizontal: side, paddingBottom: space.xl }}
          keyboardShouldPersistTaps="handled"
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={t.colors.primary} />
          }
          ListHeaderComponent={header}
          ListFooterComponent={footer}
          renderItem={({ item, index }) => (
            <LiftRow
              item={item}
              index={index}
              units={units}
              metric={metric}
              metricSeries={metricSeries}
              navigation={navigation}
              onLongPress={openLiftMenu}
              last={index === data.length - 1}
            />
          )}
          ListEmptyComponent={
            loading ? (
              // Campaign 24 §1.4: this used to render nothing at all during
              // first paint (a blank flash), the one Progress-detail screen
              // without a loading placeholder -- ConsistencyScreen (same tab)
              // shows SkeletonCard rows, YearOfLiftsScreen shows a "Building…"
              // caption. This list is row-shaped, so SkeletonRow is the
              // closer structural match.
              <View style={styles.loadingWrap}>
                <SkeletonRow />
                <SkeletonRow />
                <SkeletonRow />
                <SkeletonRow />
                <SkeletonRow />
              </View>
            ) : loadError ? (
              <View style={styles.emptyStateWrap}>
                <EmptyState
                  title="Could not load your lifts"
                  text="Your workout history is safe on this phone."
                  actionLabel="Try again"
                  onAction={() => loadData()}
                />
              </View>
            ) : (
              // Spacing pass 2026-12-23: the quiet panel carries its own top margin, so no wrapper pad above it.
              <View>
                <QuietEmpty
                  icon={q ? 'search-outline' : 'barbell-outline'}
                  title={q ? 'No matching lifts' : filter === 'best' ? 'Your bests will show here' : 'Your lifts start here'}
                  text={q
                    ? 'No lift name matches your search. Try a different search.'
                    : filter === 'best'
                      ? "When a workout beats your best estimated max, that lift appears here. Keep training and they'll come."
                      : "Log a few workouts and each lift's trend builds up here."}
                  compact
                />
              </View>
            )
          }
          ItemSeparatorComponent={PanelDivider}
        />
        <PeekMenu ref={peekRef} />
      </SafeAreaView>
    </PageSideContext.Provider>
  );
}

// One lift as a hairline row (F-243): the name on up to two lines, a quiet
// line for the muscle, sessions and last date, the last session's top set
// ("Last time 60 kg × 8", F-230), the headline for the chosen lens with its
// change, and the trend with a chevron. A tap opens the exercise, a long press
// opens the peek menu. The estimated max is printed once, as the headline.
// Design pass round 2 (2026-12-19): the lifts are one panel (the kit panel, radius 12, 16 in), each row a segment of
// it parted by the panel's hairline, the first and last rounding its corners (the rows sat bare on the page). The list
// stays one FlashList, so the panel is drawn per row.
function PanelDivider() {
  const t = useTheme();
  return (
    <View style={[styles.panelSegment, { backgroundColor: t.colors.surface }]}>
      <View style={[styles.panelRule, { backgroundColor: redesignTokens.color.lineInPanel }]} />
    </View>
  );
}

function LiftRow({
  item, index, units, metric, metricSeries, navigation, onLongPress, last = false,
}) {
  const t = useTheme();
  const { fontScale } = useWindowDimensions();
  // The sparkline series for the selected metric. 'e1rm' is the
  // default best-set trend already on the row; the other lenses come
  // from the recomputed per-exercise series. Falls back to the row's
  // own trend so a row never renders blank.
  const nonE1rmSeries = metric === 'e1rm' ? null : metricSeries.get(item.exerciseId)?.[metric];
  const hasNonE1rmSeries = Array.isArray(nonE1rmSeries) && nonE1rmSeries.length > 0;
  // Item 7 (campaign 2026-07-10): the headline numeral + label now
  // track the selected metric lens, same fallback as the sparkline
  // above -- an exercise with no computed series for this lens (e.g.
  // distance/duration types skipped by buildExerciseMetricSeries)
  // falls back to the e1RM headline rather than showing nothing.
  const headlineMetric = (metric === 'e1rm' || !hasNonE1rmSeries) ? 'e1rm' : metric;
  const headlineMeta = METRIC_HEADLINE[headlineMetric];
  const headlineValue = headlineMetric === 'e1rm' ? item.bestE1rm : Math.max(...nonE1rmSeries);
  // B1 (progress-tab audit 2026-09-24): the "+N%" badge + "since
  // first log" caption follow whichever headline is ACTUALLY on
  // screen (headlineMetric, which itself already falls back to
  // e1rm when this exercise has no series for the selected lens --
  // see hasNonE1rmSeries above), not always the e1RM change. The
  // e1RM lens keeps its existing item.deltaPct (today's value,
  // unchanged); every other lens computes its own first-to-latest
  // change from that lens's own series, hidden when that series has
  // fewer than two points.
  const badgeDeltaPct = headlineMetric === 'e1rm' ? item.deltaPct : seriesDeltaPct(nonE1rmSeries);
  // The change is the first workout against the latest one. A latest workout far under the best (a light or warm-up
  // only day) says nothing about progress, and "-55%" beside the best figure read as a loss: no figure then.
  const lightLatest = item.latestE1rm > 0 && item.latestE1rm < item.bestE1rm * LIGHT_LATEST_SHARE;
  const showBadge = !lightLatest && (headlineMetric === 'e1rm'
    ? (badgeDeltaPct != null && item.sessions > 1)
    : (badgeDeltaPct != null));

  // F-230: the last session's top set, described by the one set formatter.
  const lastSet = item.latestWeight > 0 && item.latestReps > 0
    ? describeSet({ weight: item.latestWeight, reps: item.latestReps }, units, 'weight_reps')
    : null;
  const valueStyle = StyleSheet.flatten(designRole('value', t.colors.textPrimary).style);
  const meta = joinSep(
    `${item.sessions} ${plural(item.sessions, 'workout')}`,
    safeDate(item.lastTrainedAt) ? `last ${safeFormatDate(item.lastTrainedAt, 'd MMM')}` : null,
  );
  const nameLines = stackAtFontScale(fontScale) ? 4 : 2;
  const deltaColor = trendColor(t, badgeDeltaPct);

  return (
    <AnimatedEntrance index={index}>
      <Press
        style={[styles.row, styles.panelSegment, { backgroundColor: t.colors.surface }, index === 0 && styles.panelFirst, last && styles.panelLast]}
        // Origin-aware hero zoom (D31): the pushed ExerciseDetail grows
        // from this row's measured rect; a null rect (unmeasurable
        // handle) falls back to the app's centre zoom.
        onPressWithLayout={(rect) => navigation.navigate('ExerciseDetail', { exerciseId: item.exerciseId, tab: 'history', __heroOrigin: rect || undefined })}
        onLongPressWithLayout={(rect) => onLongPress(item, rect)}
        label={[
          item.name,
          lastSet ? `last time ${lastSet.text}` : null,
          `${kg(item.bestE1rm, { units })} estimated max`,
          (!lightLatest && item.deltaPct != null && item.sessions > 1)
            ? `${item.deltaPct > 0 ? 'up' : item.deltaPct < 0 ? 'down' : 'no change'} ${Math.abs(item.deltaPct)} percent since your first logged workout`
            : null,
        ].filter(Boolean).join(', ')}
        accessibilityHint="Long press for options"
      >
        {/* Design audit r8 V-075: name, ONE muted sub line, the value over its change, a chevron. No sparkline, no
            "Last time" line (the exercise screen has the history), so a row is two lines at 360 as at 412. */}
        <ExerciseThumb exercise={item.exercise} />
        <View style={styles.rowMain}>
          <Type role="label" numberOfLines={nameLines}>{item.name}</Type>
          {meta ? <Type role="detail" tone="muted">{meta}</Type> : null}
        </View>
        <View style={styles.rowValue}>
          {headlineMeta.isWeight
            ? (Number(headlineValue) > 0
              ? <SetLockup weight={headlineValue} units={units} style={valueStyle} />
              : <Type role="value">{kg(0, { units })}</Type>)
            : <Type role="value">{headlineValue}</Type>}
          {showBadge ? (
            <Type role="detail" style={{ color: deltaColor }}>
              {`${badgeDeltaPct > 0 ? '+' : ''}${badgeDeltaPct}% since first`}
            </Type>
          ) : null}
        </View>
        <Icon name="chevron" role="inline" color={t.colors.textMuted} />
      </Press>
    </AnimatedEntrance>
  );
}

// Where you stand overall (D231: the strength level moved here from the
// retired Athlete profile). One quiet disclosure row says it in two sentences;
// open, it shows each tracked lift's level and, unless the figures are
// withheld, its ratio to body weight. The withhold is unchanged (D228 item 2,
// tier c): under an open ED flag, a failed read or the unknown state the
// ratio and the body weight go, the level word and the distance stay. The
// fallbacks (no body weight yet, no matching lift) are one line each.
function StandingSection({
  standing, strengthLevels, bodyWeight, withheld, nextWithheld, units, hasStanding, noMatchingStandard,
  showBodyWeightDoor, onAddBodyWeight,
}) {
  const t = useTheme();
  const [open, setOpen] = useState(false);
  if (hasStanding) {
    const summary = standingSummary(standing, units);
    return (
      <View style={[styles.standing, { backgroundColor: t.colors.surface }]}>
        <Press
          label={summary ? `Strength level. ${summary}` : 'Strength level'}
          onPress={() => setOpen(v => !v)}
          accessibilityState={{ expanded: open }}
          style={styles.disclosure}
          testID="standing-disclosure"
        >
          <View style={styles.rowMain}>
            <Type role="label">Strength level</Type>
            {/* Design round 5 (X-029, V5-012): the full summary, never clamped, so no ellipsis at 360 (three lines at most). */}
            {summary ? <Type role="sub" tone="muted">{summary}</Type> : null}
          </View>
          <Icon name={open ? 'chevron-up' : 'chevron-down'} role="inline" color={t.colors.textMuted} />
        </Press>
        {open ? (
          <View testID="standing-detail">
            <View style={styles.relativeHead}>
              <SectionLabel>Relative strength</SectionLabel>
              <InfoTooltip
                text={'How your best estimated lifts compare to your own body weight, for five barbell lifts. Men and women have separate thresholds.\n\nEach lift has its own thresholds: pressing movements sit lower, squats and deadlifts higher, so the same ratio can mean different levels on different lifts.\n\nBeginner > Novice > Intermediate > Advanced > Elite'}
              />
            </View>
            <Type role="detail" tone="muted" style={styles.basedOn}>
              {withheld ? 'Based on your body weight' : `Based on ${kg(bodyWeight, { units })} body weight`}
            </Type>
            {/* B4: one row per matched STANDARD CATEGORY (key), named after
                whichever exercise variant produced that category's best ratio
                -- not one row per exercise name. */}
            {Object.entries(strengthLevels).map(([key, entry]) => {
              const rowSub = strengthRowSub({
                level: entry.level, bestE1rm: entry.bestE1rm, units, withheld,
              });
              const nextLine = nextLevelLine({
                level: entry.level, bestE1rm: entry.bestE1rm, units, withheld: nextWithheld,
              });
              return (
                <View key={key}>
                  <Divider />
                  <View style={styles.strengthRow}>
                    <View style={styles.rowMain}>
                      <Type role="label" numberOfLines={2}>{entry.name}</Type>
                      {rowSub ? <Type role="detail" tone="muted">{rowSub}</Type> : null}
                      {nextLine ? <Type role="detail" tone="muted">{nextLine}</Type> : null}
                    </View>
                    <Type role="labelStrong">{entry.level.label}</Type>
                  </View>
                </View>
              );
            })}
          </View>
        ) : null}
      </View>
    );
  }
  if (noMatchingStandard) {
    // B3: the third state -- bodyweight is known and lifts exist, but
    // none matched a tracked standard yet. Calm, one line, no action
    // (there is nothing to tap here, unlike the body-weight prompt
    // below): it just names what would make the card appear.
    return (
      <View style={[styles.standing, { backgroundColor: t.colors.surface }]}>
        <Type role="sub" tone="muted" style={styles.standingLine}>
          Your strength level appears once you log a barbell bench press, back squat, conventional deadlift, overhead press or bent-over row.
        </Type>
      </View>
    );
  }
  if (showBodyWeightDoor) {
    return (
      <View style={[styles.standing, { backgroundColor: t.colors.surface }]}>
        <Press label="Add your body weight" onPress={onAddBodyWeight} style={styles.disclosure}>
          <Icon name="body-outline" role="row" color={t.colors.textMuted} />
          <View style={styles.rowMain}>
            <Type role="label">Add your body weight</Type>
            <Type role="detail" tone="muted">
              Add your body weight once and we&apos;ll show you how your lifts compare to your body weight.
            </Type>
          </View>
          <Icon name="chevron" role="inline" color={t.colors.textMuted} />
        </Press>
      </View>
    );
  }
  return null;
}

// Campaign 23 (§6/§20/§27): relocated from the Progress landing's A5 hero
// (AnalyticsScreen.js), unchanged except relabelled "Weight lifted" (the
// prior "Training load" headline claimed a construct this only computes as
// tonnage) and Monday-anchored (buildWeeklyLoadSeries weekBoundary:
// 'monday'). Scrub state lives here so a scrub re-renders this card only.
function WeightLiftedHero({ series, units, onMakeCard }) {
  const t = useTheme();
  const [chartW, setChartW] = useState(0);
  const [scrubIdx, setScrubIdx] = useState(null);
  const lastIdx = series.length - 1;
  const bars = useMemo(
    () => series.map((pt, i) => ({
      value: pt.value,
      color: i === lastIdx ? t.colors.primary : t.colors.primaryDim,
    })),
    [series, lastIdx, t],
  );
  if (series.length < 2) return null;
  const activeIdx = scrubIdx != null && scrubIdx >= 0 && scrubIdx < series.length ? scrubIdx : lastIdx;
  const active = series[activeIdx];
  const weekLabel = active.weeksAgo === 0
    ? 'This week'
    : active.weeksAgo === 1 ? 'Last week' : `${active.weeksAgo} weeks ago`;
  const unit = unitLabel(units === 'lbs' ? 'lbs' : 'kg');
  return (
    <Card style={styles.endsInRow} accessibilityLabel={`Weight lifted. ${weekLabel}: ${kg(active.value, { units: unit })}.`}>
      {/* The panel's own label says these, so they and the axis ends are not read again. */}
      <Type role="label" tone="muted" {...NOT_READ}>Weight lifted</Type>
      <View style={styles.heroValueRow} {...NOT_READ}>
        <Type role="stat">{formatNumber(isPoundUnit(unit) ? Math.round(loadIn(active.value, unit)) : active.value)}</Type>
        <Type role="value" tone="muted">{unit}</Type>
      </View>
      <Type role="detail" tone="muted" {...NOT_READ}>{weekLabel}</Type>
      <View
        style={styles.heroChartSlot}
        onLayout={e => setChartW(Math.round(e.nativeEvent.layout.width))}
      >
        {chartW > 0 && (
          <VolyumeChart
            variant="bar"
            data={bars}
            width={chartW}
            height={64}
            barGap={space.xs}
            interactive
            onScrubIndex={setScrubIdx}
            accessibilityLabel={`Weekly weight lifted, last ${series.length} weeks. This week highlighted.`}
          />
        )}
      </View>
      <View style={styles.heroAxisRow} {...NOT_READ}>
        <Type role="detailSmall" tone="muted">{`${series.length - 1} ${plural(series.length - 1, 'week')} ago`}</Type>
        <Type role="detailSmall" tone="muted">this week</Type>
      </View>
      {/* Design round 2 (2026-12-19, W-025/R1): the share door is the card's last row, not a small button stuck in its corner. */}
      <NavRow inPanel icon="share-social-outline" label="Create share image" onPress={onMakeCard} accessibilityLabel="Create share image" />
    </Card>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },

  // ── The fixed block above the list ──
  filters: { paddingBottom: space.sm },
  searchBar: { marginBottom: space.sm },
  // One row: the two filter chips and the single trend control. It wraps whole
  // at large text, never clips; every control is at least 48 dp tall.
  filterRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'stretch', gap: space.sm },
  filterChips: { flex: 1 },
  chipTarget: { minHeight: touchTarget.minimum },
  metricControl: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    minHeight: touchTarget.minimum,
    paddingHorizontal: space.sm,
  },

  // ── The list ──
  listHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md, marginTop: space.md, marginBottom: space.md },
  listTitle: { flexShrink: 1 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: touchTarget.minimum,
    paddingVertical: space.md,
  },
  rowMain: { flex: 1, minWidth: 0, gap: space.hair },
  panelSegment: { ...panelSlice.side, paddingHorizontal: space.lg },
  panelRule: { height: StyleSheet.hairlineWidth },
  panelFirst: { ...panelSlice.first, borderTopLeftRadius: redesignTokens.round.panel, borderTopRightRadius: redesignTokens.round.panel },
  panelLast: { ...panelSlice.last, borderBottomLeftRadius: redesignTokens.round.panel, borderBottomRightRadius: redesignTokens.round.panel },
  statRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: space.xs, rowGap: space.hair, marginTop: space.xs },
  rowValue: { alignItems: 'flex-end', flexShrink: 0, gap: space.hair },

  // ── Below the list ──
  footer: { paddingTop: space.lg },
  // Design pass round 2 (2026-12-19): the standing block is a kit panel (radius 12, 16 in), not rows on the page.
  standing: { marginBottom: space.lg, borderRadius: redesignTokens.round.panel, borderWidth: redesignTokens.color.panelEdgeWidth, borderColor: redesignTokens.color.panelEdge, paddingHorizontal: space.lg, overflow: 'hidden' },
  disclosure: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: touchTarget.minimum,
    paddingVertical: space.md,
  },
  standingLine: { paddingVertical: space.md },
  relativeHead: { flexDirection: 'row', alignItems: 'center', gap: space.xs, marginTop: space.sm },
  basedOn: { marginBottom: space.xs },
  strengthRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md },

  // ── Weight lifted (Campaign 23, relocated from the Progress landing) ──
  weightLiftedSection: { gap: space.md, marginBottom: space.lg },
  heroValueRow: { flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', gap: space.xs, marginTop: space.xs },
  heroChartSlot: { marginTop: space.md, minHeight: 64 },
  heroAxisRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  // A panel whose last child is a NavRow (48 dp tall already) takes no bottom inset of its own (design round 4, 2026-12-20).
  endsInRow: { paddingBottom: 0 },

  emptyStateWrap: { paddingTop: space.xl },
  loadingWrap: { paddingTop: space.md, paddingHorizontal: space.sm },
});
