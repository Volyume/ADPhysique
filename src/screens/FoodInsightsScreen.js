/**
 * FoodInsightsScreen - food adherence over a selectable window (Move #1).
 *
 * Locked in MOVE_1_FOOD_FOUNDATION_AND_FFM.md and
 * UI_FLOWS_LOCKED.md. Three blocks:
 *   1. Kcal vs target as horizontal bars over the chosen window
 *      (7/14-day per-day bars; 30/90-day weekly-aggregated bars).
 *   2. Macro hit rate over the chosen window.
 *   3. Export the diary as CSV.
 *
 * Window selector (7/14/30/90 days) added in ULTIMATE-NUT-05; default 7.
 *
 * The Insights tab in the locked nav doesn't exist yet (still on the
 * legacy four-tab layout); we surface this screen via a header
 * button on Diary so the data is visible day one of the food layer.
 *
 * Voice rules from COACHING_VOICE_SYNTHESIS_LOCKED.md.
 *
 * D228 item 2, tier c (founder 2026-10-15): under calm mode, an open ED flag,
 * a failed safety read or before any read has resolved (useSafetyState starts
 * suppressed) the screen keeps every total and average and drops the VALENCE:
 * the on-target colouring and labels on the bars, the protein hit count, the
 * macro adherence block, the "vs the period before" comparison and the
 * "close to target on N of M days" insights. The bars are drawn in one plain
 * colour, the target is still stated, and nothing is said in place of what
 * goes. Nobody who is not calm and not flagged sees any difference.
 *
 * LOC-865 (piece 8, F-287, F-289): the approved layout. One number format
 * throughout (thousands separators, grams with their space). With fewer logged
 * days than the diary needs before it can say anything (the lib's own
 * `enoughToSayAnything`), the hit counts and the "0/1" fractions are not drawn:
 * one plain line says the pattern fills in as days are logged, and a day with
 * nothing logged shows a dash rather than a zero. The export actions appear only
 * when the window has a logged day to export.
 */
import { useState, useCallback, useMemo, useRef } from 'react';
import {
  View, StyleSheet, ScrollView, useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { spacing, radius, withAlpha, alpha, redesignTokens } from '../styles/theme';
import { designRole } from '../styles/designRole';
import useTheme from '../hooks/useTheme';
import { toEnergy, energyUnitLabel, formatEnergy } from '../lib/format';
import BackHeader from '../components/BackHeader';
import Button from '../components/Button';
import { NavRow, NavGroup } from '../components/NavRow';
import Card from '../components/Card';
import Type from '../components/Type';
import Text from '../components/Text';
import SectionLabel from '../components/SectionLabel';
import WindowChips from '../components/WindowChips';
import EmptyState from '../components/EmptyState';
import { SkeletonCard } from '../components/Skeleton';
import VolyumeChart from '../components/VolyumeChart';
import { BarRows, barCellWidth } from '../components/Indicators';
import { usePageSide, PageSideContext } from '../components/Page';
import { formatCount, formatGrams, joinSep, DASH, plural } from '../lib/displayFormat';
import { useToast } from '../components/Toast';
import useReturnToTab from '../hooks/useReturnToTab';
import { navigateCrossTab } from '../navigation/navigateCrossTab';
import {
  getRollupsForRange, getFoodEntriesForRange,
} from '../lib/food/db';
import { localDayKey, parseLocalDay, todayLocalKey } from '../lib/dayKey';
import { fullDaysOf } from '../lib/food/fullDays';
import { getNutritionTargets } from '../lib/database';
import { readDayBankContext } from '../lib/food/remainingToday';
import { resolveEffectiveTargets } from '../lib/food/effectiveTargets';
import useCoachingSetUp from '../hooks/useCoachingSetUp';
import { exportDiaryCsv, exportDiaryPdf } from '../lib/food/csvExport';
import { ADHERENCE_TOLERANCE, within } from '../lib/food/adherence';
import { summariseNutrients, NUTRIENT_ROWS } from '../lib/food/nutrientSummary';
// Campaign 17B job 7: insights that answer "so what", and that say plainly
// when the diary does not cover enough of the window to support a claim.
import { loggingCoverage, buildInsights } from '../lib/food/insights';
import { loggedDayLine, targetRuleFor } from '../lib/food/loggedDayLine';
import WeeklyMicronutrientsCard from '../components/food/WeeklyMicronutrientsCard';
import useAppStore from '../store/useAppStore';
import { useShallow } from 'zustand/react/shallow';
import { logError } from '../lib/errorLog';
import * as haptics from '../lib/haptics';
import useSafetyState from '../hooks/useSafetyState';
import useRaisedSafety from '../hooks/useRaisedSafety';
import { withholdsFiguresWiderChain } from '../lib/safetyState';
import useHideNumbers from '../hooks/useHideNumbers';
import { HIDE_NUMBERS_COPY } from '../lib/hideNumbers';

function isoDate(d) { return localDayKey(d.getTime()); } // TZ-1: local calendar day
function shift(d, days) {
  const out = new Date(d);
  out.setDate(out.getDate() + days);
  return out;
}

// ULTIMATE-NUT-05: window-parameterised day list (was the fixed 7-day list).
function lastNDayIsoList(n) {
  const out = [];
  const today = new Date();
  for (let i = n - 1; i >= 0; i--) out.push(isoDate(shift(today, -i)));
  return out;
}

// Window options for the header selector (default 7). Above 14 days the
// per-day bar list is illegible, so 30/90 render weekly-aggregated bars
// (NA-nutrition-9, founder decision 2026-06-14: weekly-aggregated bars).
const WINDOWS = [7, 14, 30, 90];
const WINDOW_OPTIONS = WINDOWS.map((n) => ({ key: n, label: `${n} days` }));
const WEEKLY_THRESHOLD = 14; // windows beyond this aggregate into weekly bars

// Fibre has no per-user target in nutrition_targets (kcal/P/C/F only), so we
// anchor adherence to the UK public reference: NHS Eatwell advises aiming for
// 30 g of fibre a day. Fibre is a "more is fine" nutrient, a day counts when
// it lands AT OR ABOVE this aim, never an upper bound (no over-target shame).
const FIBRE_AIM_G = 30;

// Charts are drawn at the ScrollView content width (screen minus the lg padding
// on each side and the Card's lg padding on each side), mirroring BodyMetrics.

function dayLabel(iso) {
  const d = parseLocalDay(iso); // TZ-1: parse the key as local, not UTC
  return d.toLocaleDateString('en-GB', { weekday: 'short' });
}

// Short calendar label for a weekly bar, keyed on the week's first day.
function weekLabel(iso) {
  const d = parseLocalDay(iso); // TZ-1: parse the key as local, not UTC
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

// Calories and protein cannot be negative, so their axes start at zero; the
// top leaves a little room above the highest point or the target line.
function axisTop(...series) {
  let m = 0;
  for (const rows of series) for (const r of rows || []) if (Number.isFinite(r?.value)) m = Math.max(m, r.value);
  return m > 0 ? Math.ceil(m * 1.15) : 1;
}

export default function FoodInsightsScreen({ navigation, route }) {
  // Progress opens this across tabs and passes `returnToTab`, so Back goes there.
  useReturnToTab(navigation, route);
  const { user } = useAppStore(useShallow((s) => ({ user: s.user })));
  const energyUnit = useAppStore((s) => s.accessibility?.energyUnit ?? 'kcal');
  // The person's own Display settings for these two lines, as the food sheet reads them.
  const showSugar = useAppStore((s) => s.accessibility?.showSugar !== false);
  const showSalt = useAppStore((s) => s.accessibility?.showSodium !== false);
  const energyWord = energyUnit === 'kj' ? 'kilojoules' : 'calories';
  const userId = user?.id;
  const userProfile = useAppStore((s) => s.userProfile);
  const coachingSetUp = useCoachingSetUp();
  const toast = useToast();
  // D228 item 2 (tier c): the one safety read. `quiet` is calm OR an open flag
  // OR a failed read OR not yet known, so it fails closed.
  const safety = useSafetyState(userId);
  // A concerning Wellbeing check score quiets it as an open flag does (founder ruling 24 Dec 2026).
  const { scoffHeld } = useRaisedSafety(userId);
  const quiet = safety.suppressed || scoffHeld;
  const hideNumbers = useHideNumbers();
  const bankClosed = withholdsFiguresWiderChain(safety);
  // CP-10 batch E (2026-07-10): live theme (src/hooks/useTheme.js). This
  // screen renders its rows via plain .map() inside a ScrollView (no
  // FlatList/FlashList/SectionList), so an unmemoised call matches
  // AddCustomFoodScreen's own precedent (batch D).
  const t = useTheme();
  // Live-subscribing so a resize (e.g. Android split-screen/freeform) picks
  // up the correct chart width, matching RestTimer.js's useWindowDimensions
  // pattern rather than a frozen module-scope Dimensions.get().
  const { width: windowWidth } = useWindowDimensions();
  const pageSide = usePageSide();
  // The page side on each edge, then the card's own padding (lg) on each edge.
  const CHART_WIDTH = useMemo(() => windowWidth - pageSide * 2 - spacing.lg * 2, [windowWidth, pageSide]);

  const [rollups, setRollups] = useState([]);
  const [targets, setTargets] = useState(null);
  const [bankContext, setBankContext] = useState(null);
  const [loading, setLoading] = useState(true);
  // The window already drawn: a return to it reloads quietly, with no placeholder.
  const loadedKeyRef = useRef(null);
  const [loadError, setLoadError] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [windowDays, setWindowDays] = useState(7); // ULTIMATE-NUT-05; default 7
  const loadRequestRef = useRef(0);
  const isWeekly = windowDays > WEEKLY_THRESHOLD;

  // L05-cross (2026-07-09 design audit): the "set a calorie target" hints
  // below named a screen ("Coach") with no way to actually get there.
  // Nutrition targets lives in the Profile tab (titled "Coach" in the tab
  // bar), a different stack from this screen, so a cross-tab jump is needed.
  const goToNutritionTargets = useCallback(() => {
    navigateCrossTab(navigation, 'ProfileTab', 'NutritionTargets', { returnToTab: 'DiaryTab' });
  }, [navigation]);

  // Re-keyed on windowDays so startDate/endDate and the range queries recompute.
  const days = useMemo(() => lastNDayIsoList(windowDays), [windowDays]);
  const startDate = days[0];
  const endDate = days[days.length - 1];
  // Ultimate-Audit item 16 (MN-1), D22 16b: the weekly micronutrient average
  // is a FIXED 7-day window, independent of the window selector above (the
  // ruling calls it "Food Insights weekly average", not "windowed average").
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const weeklyMicroDays = useMemo(() => lastNDayIsoList(7), []);
  const weeklyMicroStart = weeklyMicroDays[0];
  const weeklyMicroEnd = weeklyMicroDays[weeklyMicroDays.length - 1];
  // L05-FI4 (2026-07-09 design audit): the period-vs-previous-period
  // comparison below needs rollups for TWICE the selected window (the
  // window itself plus the equal span immediately before it), so the fetch
  // range is widened to match rather than only ever covering the charts'
  // narrower `days` window.
  const fetchStartDate = useMemo(() => lastNDayIsoList(windowDays * 2)[0], [windowDays]);

  const load = useCallback(async () => {
    const requestId = loadRequestRef.current + 1;
    loadRequestRef.current = requestId;
    const isCurrentRequest = () => loadRequestRef.current === requestId;
    if (!userId) {
      setRollups([]);
      setTargets(null);
      setBankContext(null);
      setLoadError(false);
      setLoading(false);
      return;
    }
    const windowKey = `${userId}|${fetchStartDate}|${endDate}`;
    if (loadedKeyRef.current !== windowKey) setLoading(true);
    setLoadError(false);
    try {
      const [rs, targetsRow, bank] = await Promise.all([
        getRollupsForRange(userId, fetchStartDate, endDate),
        getNutritionTargets(userId),
        // D252: the person's own training or higher-calorie days, read through
        // the same gate as the Meal plan. A failed read is no bank.
        readDayBankContext({
          userId,
          sex: userProfile?.sex ?? null,
          calorieBank: userProfile?.calorieBank ?? null,
          scoffScore: userProfile?.scoffScore,
          coachingSetUp,
        }).catch((e) => {
          logError('FoodInsights.readBank', e, { userId });
          return null;
        }),
      ]);
      if (!isCurrentRequest()) return;
      setRollups(rs);
      setTargets(targetsRow);
      setBankContext(bank);
      loadedKeyRef.current = windowKey;
    } catch (e) {
      if (!isCurrentRequest()) return;
      loadedKeyRef.current = null;
      logError('FoodInsights.load', e, { userId });
      setRollups([]);
      setTargets(null);
      setBankContext(null);
      setLoadError(true);
    } finally {
      if (isCurrentRequest()) setLoading(false);
    }
  }, [userId, fetchStartDate, endDate, userProfile?.sex, userProfile?.calorieBank, userProfile?.scoffScore, coachingSetUp]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const rollupByDate = useMemo(() => {
    const out = new Map();
    for (const r of rollups) out.set(r.entry_date, r);
    return out;
  }, [rollups]);

  // Averages are of full days only, as the coach's are: not today, and not a day that is part logged.
  const fullByDate = useMemo(() => new Map(
    fullDaysOf(rollups, { targetKcal: targets?.targetKcal, todayKey: todayLocalKey() }).map((r) => [r.entry_date, r]),
  ), [rollups, targets]);

  // D249/D252: anything that judges ONE day uses that day's own target (the
  // stored target plus the day's gated delta; calories and carbs move, protein
  // and fat do not). Weekly averages and the target lines stay on the stored one.
  const dayTargets = useCallback(
    // Item 42: no bank moves a day once a score or flag is raised, as the next read will answer.
    (dayKey) => resolveEffectiveTargets(targets, { bankedDelta: bankContext && !bankClosed ? bankContext.deltaFor(dayKey) : 0 }),
    [targets, bankContext, bankClosed],
  );

  const adherence = useMemo(() => {
    if (!targets) return null;
    let kcalDays = 0, pDays = 0, cDays = 0, fDays = 0, fibreDays = 0, logged = 0, macroDays = 0;
    for (const d of days) {
      const r = rollupByDate.get(d);
      if (!r || r.entries_count === 0) continue;
      logged++;
      const day = dayTargets(d);
      if (within(r.kcal_total, day.targetKcal, ADHERENCE_TOLERANCE.kcal)) kcalDays++;
      // Calories-only tracker food: that day's protein, carbs, fat and fibre are unknown, so it is not counted for them.
      if (!r.calories_only_ref) {
        macroDays++;
        if (within(r.protein_g, targets.proteinG, ADHERENCE_TOLERANCE.protein)) pDays++;
        if (within(r.carbs_g, day.carbsG, ADHERENCE_TOLERANCE.carbs)) cDays++;
        if (within(r.fat_g, targets.fatG, ADHERENCE_TOLERANCE.fat)) fDays++;
        // Fibre is "more is fine": a day counts at or above the aim, no ceiling.
        if ((r.fibre_g ?? 0) >= FIBRE_AIM_G) fibreDays++;
      }
    }
    return { kcalDays, pDays, cDays, fDays, fibreDays, logged, macroDays };
  }, [days, rollupByDate, targets, dayTargets]);

  // Nutrient averages (build gap #18): factual mean grams/day of each tracked
  // macro over the window's LOGGED days. Adherence-neutral, no target, no
  // colour, no streak. Aggregates the rollups the screen already loaded for the
  // window (no extra query); macro-level only (the rollup carries no
  // sodium/sugar, and micronutrients are decision-gated).
  const nutrientAverages = useMemo(() => {
    const windowRollups = days.map((d) => fullByDate.get(d)).filter(Boolean);
    const all = summariseNutrients(windowRollups);
    // Protein, carbs, fat and fibre average over the days that have macros.
    const macros = summariseNutrients(windowRollups.filter((r) => !r.calories_only_ref));
    return { days: all.days, macroDays: macros.days, avg: macros.avg };
  }, [days, fullByDate]);

  // Campaign 17B job 7. Every figure below this point is drawn from the days
  // that were actually logged, so the screen has to say how many that was
  // before it says anything else. "If diary coverage is incomplete: say so.
  // Do not create false adherence or nutrient conclusions."
  const coverage = useMemo(() => loggingCoverage(days, rollupByDate), [days, rollupByDate]);
  const insights = useMemo(() => buildInsights({
    coverage,
    rollups: days.map((d) => rollupByDate.get(d)).filter(Boolean),
    targets,
    quiet,
    targetKcalFor: (dayKey) => dayTargets(dayKey)?.targetKcal,
  }), [coverage, days, rollupByDate, targets, quiet, dayTargets]);

  // Calories chart rows. 7/14-day windows render one bar per day; 30/90-day
  // windows aggregate into weekly bars (avg kcal/day of the LOGGED days that
  // week) so the list stays legible (NA-nutrition-9, founder: weekly bars).
  const chartBars = useMemo(() => {
    if (!isWeekly) {
      return days.map((d) => {
        const r = rollupByDate.get(d);
        return { key: d, label: dayLabel(d), kcal: Math.round(r?.kcal_total ?? 0), logged: Number(r?.entries_count) > 0 };
      });
    }
    const weeks = [];
    for (let i = 0; i < days.length; i += 7) {
      const chunk = days.slice(i, i + 7);
      let sum = 0, n = 0;
      for (const d of chunk) {
        const r = fullByDate.get(d);
        if (r && r.entries_count > 0) { sum += r.kcal_total ?? 0; n++; }
      }
      weeks.push({ key: chunk[0], label: weekLabel(chunk[0]), kcal: n > 0 ? Math.round(sum / n) : 0, logged: n > 0 });
    }
    return weeks;
  }, [days, rollupByDate, fullByDate, isWeekly]);

  // Calorie line trend (COMP-019 / VolyumeChart): one point per day across the
  // whole window. Unlike the per-day bar list (which has to aggregate weekly
  // past 14 days to stay readable), the line x-compresses, so it stays legible
  // at 30/90 days. Only LOGGED days carry a value; unlogged days drop out so the
  // line never dips to a false zero. First/last logged day labelled, spaced by date.
  const calorieLine = useMemo(
    () => loggedDayLine(days, rollupByDate, (r) => r.kcal_total, weekLabel),
    [days, rollupByDate],
  );

  // Flat target rule drawn as a faint secondary series behind the calorie line,
  // so "vs target" reads at a glance without a valence colour (data2 convention).
  const calorieTargetRule = useMemo(() => {
    const targetKcal = targets?.targetKcal;
    if (!targetKcal || calorieLine.length < 2) return null;
    return targetRuleFor(calorieLine, targetKcal);
  }, [calorieLine, targets]);

  // Protein-grams-over-time line (same pattern, reusing the chart). Logged days
  // only; faint flat rule at the protein target.
  const proteinLine = useMemo(
    () => loggedDayLine(days.filter((d) => !rollupByDate.get(d)?.calories_only_ref), rollupByDate, (r) => r.protein_g, weekLabel),
    [days, rollupByDate],
  );

  const proteinTargetRule = useMemo(() => {
    const proteinTarget = targets?.proteinG;
    if (!proteinTarget || proteinLine.length < 2) return null;
    return targetRuleFor(proteinLine, proteinTarget);
  }, [proteinLine, targets]);

  // Period-average summary: avg kcal/day over the selected window vs the same
  // number of days immediately before it. Factual, no valence colour, just
  // "this period / last period / the change", so a quieter or busier spell
  // reads neutrally (locked coaching voice).
  //
  // L05-FI4 (2026-07-09 design audit): this used to be hardcoded to a 7-vs-7
  // split no matter which window (7/14/30/90) was selected, so the headline
  // stayed "THIS WEEK" even for a 90-day view. Now scoped to `windowDays` on
  // both sides of the comparison, and the headline/copy below follow suit.
  const periodAvg = useMemo(() => {
    const avgOf = (isoList) => {
      let sum = 0, n = 0;
      for (const iso of isoList) {
        const r = fullByDate.get(iso);
        if (r && r.entries_count > 0) { sum += r.kcal_total ?? 0; n++; }
      }
      return n > 0 ? { avg: Math.round(sum / n), n } : null;
    };
    const span = lastNDayIsoList(windowDays * 2);
    const current = avgOf(span.slice(windowDays));   // the selected window
    const previous = avgOf(span.slice(0, windowDays)); // the same span before it
    if (!current) return null;
    const delta = previous ? current.avg - previous.avg : null;
    return { current, previous, delta };
  }, [fullByDate, windowDays]);
  const periodIsWeek = windowDays === 7;
  const periodPhrase = periodIsWeek ? 'this week' : `over the last ${windowDays} days`;
  const periodHeadline = periodIsWeek ? 'This week' : `Last ${windowDays} days`;

  async function onExport(kind = 'csv') {
    if (!userId || exporting) return;
    setExporting(true);
    try {
      const entries = await getFoodEntriesForRange(userId, startDate, endDate);
      if (!entries.length) {
        toast.show(`No entries in the last ${windowDays} days.`, { variant: 'info' });
        return;
      }
      const result = kind === 'pdf'
        ? await exportDiaryPdf({ userId, entries, startDate, endDate })
        : await exportDiaryCsv({ userId, entries, startDate, endDate });
      if (result.unavailable) {
        toast.show('PDF export is not available on this device.', { variant: 'warning' });
        return;
      }
      if (result.rowCount > 0) {
        toast.show(`${result.rowCount} ${plural(result.rowCount, 'entry', 'entries')} exported to ${kind === 'pdf' ? 'PDF' : 'CSV'}.`, { variant: 'success' });
      }
    } catch (e) {
      logError('FoodInsights.export', e, { userId, kind });
      toast.show('Your export was not created. Try again in a moment.', { variant: 'error' });
    } finally {
      setExporting(false);
    }
  }

  const onSelectWindow = useCallback((n) => {
    if (n === windowDays) return;
    haptics.selection();
    setWindowDays(n);
  }, [windowDays]);

  // Scale to the bars actually rendered (daily values, or weekly averages),
  // so longer windows scale correctly rather than against daily peaks.
  const maxKcal = useMemo(() => {
    let m = targets?.targetKcal ?? 0;
    for (const b of chartBars) m = Math.max(m, b.kcal);
    return m || 1;
  }, [chartBars, targets]);

  // Fewer logged days than the diary can say anything from (lib/food/insights MIN_LOGGED_DAYS): the early state.
  const early = !coverage.enoughToSayAnything;
  const canExport = coverage.loggedDays >= 1;
  const targetKcal = targets?.targetKcal;
  const unitLabel = energyUnitLabel(energyUnit);
  const targetLine = (suffix) => `Target: ${formatEnergy(targetKcal, energyUnit)} ${unitLabel}${suffix}`;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: t.colors.background }]} edges={['top', 'bottom']}>
      <PageSideContext.Provider value={pageSide}>
        <BackHeader title="Trends" onBack={() => navigation.goBack()} />
      </PageSideContext.Provider>

      {/* Window selector (ULTIMATE-NUT-05). Pinned below the header so it stays
          visible while the cards scroll. LOC-865 (F-287): the house WindowChips
          with the shared selected grammar (ink edge, SemiBold label, tick), the
          same as every other chip row, not a second selected look. The accessibility
          prefix names the group (R16). */}
      <View style={[styles.windowBar, { paddingHorizontal: pageSide }]} accessibilityLabel="Nutrition window">
        <WindowChips
          windows={WINDOW_OPTIONS}
          selectedKey={windowDays}
          onSelect={onSelectWindow}
          accessibilityPrefix="Nutrition window"
        />
      </View>

      <ScrollView contentContainerStyle={[styles.scrollContent, { paddingHorizontal: pageSide }]}>
        {loading ? (
          <View style={styles.loadingStack} accessibilityLabel="Loading your trends">
            <SkeletonCard height={120} />
            <SkeletonCard height={180} />
            <SkeletonCard height={140} />
          </View>
        ) : loadError ? (
          <EmptyState
            icon="warning-outline"
            title="Could not load your trends"
            text="Your food log is safe on this phone."
            actionLabel="Try again"
            onAction={load}
          />
        ) : (
        <>
        {/* Campaign 17B job 7: what we can honestly say, and what we cannot.
            First on the screen because everything below it has to be read in
            this light. Facts about the DIARY, never a judgement of the person:
            no score, no streak, no nagging to log more. */}
        {/* "Hide numbers": every block below here is calories, macros or how they compare, so they go together. */}
        {hideNumbers ? <Card style={styles.card}><Type role="sub" tone="muted">{HIDE_NUMBERS_COPY.line}</Type></Card> : null}
        {insights.length > 0 && !hideNumbers ? (
          <Block heading={<BlockHeading>What the week shows</BlockHeading>}>
            {insights.map((ins, i) => (
              <View
                key={ins.key}
                style={i > 0 ? styles.insightRowSpaced : null}
                accessible
                accessibilityLabel={`${ins.headline} ${ins.body}`}
              >
                <Type role="label">{ins.headline}</Type>
                <Type role="detail" tone="muted" style={styles.tight}>{ins.body}</Type>
              </View>
            ))}
          </Block>
        ) : null}

        {/* Period-average summary: avg kcal/day over the selected window + a
            neutral, factual "vs the period before" delta (no good/bad
            colour). Above the chart so the headline number reads first. */}
        {periodAvg && !hideNumbers ? (
          <Block heading={<BlockHeading>{periodHeadline}</BlockHeading>}>
            {/* The figure and its unit are two nodes in a wrapping row: one text joins them with a
                no-break space, which cannot wrap and ran off the page at the largest text size. */}
            <View
              style={styles.statRow}
              accessible
              accessibilityLabel={`Averaging ${formatEnergy(periodAvg.current.avg, energyUnit)} ${energyWord} a day ${periodPhrase}`}
            >
              <Type role="stat">{formatEnergy(periodAvg.current.avg, energyUnit)}</Type>
              <Type role="value" tone="muted">{unitLabel}/day</Type>
            </View>
            <Type role="detail" tone="muted" style={styles.tight}>
              Average over {periodAvg.current.n} full {periodAvg.current.n === 1 ? 'day' : 'days'} logged{periodIsWeek ? ' this week' : ` in the last ${windowDays} days`}.
            </Type>
            {quiet ? null : periodAvg.delta != null ? (
              <Type role="detail" tone="muted" style={styles.tight}>
                {periodAvg.delta === 0
                  ? `Same as the ${periodIsWeek ? 'week' : `${windowDays} days`} before.`
                  : `${formatEnergy(Math.abs(periodAvg.delta), energyUnit)} ${unitLabel}/day ${periodAvg.delta > 0 ? 'more' : 'less'} than the ${periodIsWeek ? 'week' : `${windowDays} days`} before.`}
              </Type>
            ) : (
              <Type role="detail" tone="muted" style={styles.tight}>No full days before that to compare.</Type>
            )}
          </Block>
        ) : null}

        {/* Design audit r8 V-062: with fewer than two logged days there is no trend to draw, and "What the week shows" above already says
            so, so the block is absent rather than an apology under a heading. */}
        {calorieLine.length >= 2 && !hideNumbers ? (
        <Block heading={<BlockHeading>Calorie trend</BlockHeading>}>
          {calorieLine.length >= 2 ? (
            <>
              <VolyumeChart
                data={calorieLine}
                data2={calorieTargetRule}
                min={0}
                max={axisTop(calorieLine, calorieTargetRule)}
                width={CHART_WIDTH}
                height={140}
                color={t.colors.primary}
                color2={withAlpha(t.colors.textMuted, alpha.half)}
                thickness={2}
                thickness2={1}
                curved
                showDots={calorieLine.length <= 6}
                dotRadius={3}
                sections={3}
                yAxisSuffix=""
                backgroundColor={t.colors.surface}
                interactive
                accessibilityLabel="Daily calories trend"
                formatTooltip={(i) => {
                  const p = calorieLine[i];
                  if (!p) return null;
                  return {
                    title: `${formatEnergy(p.value, energyUnit)} ${unitLabel}`,
                    sub: weekLabel(p.iso),
                  };
                }}
              />
              {targetKcal ? (
                <Type role="detail" tone="muted" style={styles.tight}>
                  {`Each point is a logged day. Faint line is your ${formatEnergy(targetKcal, energyUnit)} ${unitLabel} target.`}
                </Type>
              ) : (
                <View style={styles.tight}>
                  <Type role="detail" tone="muted">Each point is a logged day. Set a calorie target to see the target line.</Type>
                  <Button
                    variant="tertiary"
                    size="sm"
                    fullWidth={false}
                    trailingIcon="chevron-forward"
                    title="Nutrition targets"
                    onPress={goToNutritionTargets}
                    accessibilityLabel="Set a calorie target in Nutrition targets to see the target line"
                  />
                </View>
              )}
            </>
          ) : null}
        </Block>
        ) : null}

        {/* Design round 5 (X-026, 2026-12-20): with one logged day in the window the bars are six dashes and one bar, and the This week figure above
            already says it, so the panel waits until there are two logged days. */}
        {hideNumbers || (early && chartBars.filter((b) => b.logged).length < 2) ? null : (
        <Block heading={<BlockHeading>Calories</BlockHeading>}>
          {/* LOC-742 Step 7 (item 58): the day labels, the tracks and the
              figures each have a cell of their own whose width follows the
              text size, so at 2.0x a day name never sits under a bar track.
              LOC-865 (F-289): a day with nothing logged shows a dash, not a
              zero, so a mostly empty week does not read as a column of zeros. */}
          <BarRows
            max={maxKcal}
            rows={chartBars.map((b) => {
              // A weekly bar is an average, so it is held against the daily target.
              const barTarget = isWeekly ? targetKcal : dayTargets(b.key)?.targetKcal;
              const targetMet = !quiet && b.logged && within(b.kcal, barTarget, ADHERENCE_TOLERANCE.kcal);
              const figure = b.logged ? formatCount(toEnergy(b.kcal, energyUnit)) : DASH;
              return {
                key: b.key,
                label: b.label,
                value: b.kcal,
                valueText: targetMet ? joinSep(figure, 'on target') : figure,
                accessibilityLabel: b.logged
                  ? `${b.label}, ${toEnergy(b.kcal, energyUnit)} ${energyUnitLabel(energyUnit)}${isWeekly ? ' average' : ''}${targetMet ? ', on target' : ''}`
                  : `${b.label}, nothing logged`,
              };
            })}
          />
          {targetKcal ? (
            <Type role="detail" tone="muted" style={styles.tight}>
              {isWeekly ? targetLine('/day. Each bar is a weekly average.') : targetLine('.')}
            </Type>
          ) : quiet ? null : (
            // Usability round two (X10-009): the "Nutrition targets" door is the trend card's, one door to one place; this card keeps the note only.
            <Type role="detail" tone="muted" style={styles.tight}>Set your calorie target to see target colours.</Type>
          )}
        </Block>
        )}

        {/* Protein-consistency headline (ULTIMATE-NUT-04): the single most
            behaviour-relevant figure. Derived from the protein-hit count
            (within 10% of target, NA-nutrition-8), pDays / logged. LOC-865
            (F-289): below the days the diary needs before it can say anything
            the count is not drawn (one logged day read "0 of 1"); the card then
            stands only for its chart. */}
        {!hideNumbers && adherence && adherence.macroDays > 0 && (!quiet || proteinLine.length >= 2) && (!early || proteinLine.length >= 2) ? (
          <Block heading={<BlockHeading>Protein</BlockHeading>}>
            {/* Quiet (D228 item 2, tier c): the hit count goes; the grams
                over time and the target line stay. */}
            {quiet || early ? null : (
              <Type role="label">
                You hit your protein on {adherence.pDays} of {adherence.macroDays} {adherence.macroDays === 1 ? 'day' : 'days'} {adherence.macroDays < adherence.logged ? 'with macros' : 'you logged'}.
              </Type>
            )}
            {/* Protein grams over time (reuses the calorie-trend chart pattern):
                one point per logged day, faint flat rule at the protein target. */}
            {proteinLine.length >= 2 ? (
              <View style={styles.proteinChartWrap}>
                <VolyumeChart
                  data={proteinLine}
                  data2={proteinTargetRule}
                  min={0}
                  max={axisTop(proteinLine, proteinTargetRule)}
                  width={CHART_WIDTH}
                  height={120}
                  color={t.colors.primary}
                  color2={withAlpha(t.colors.textMuted, alpha.half)}
                  thickness={2}
                  thickness2={1}
                  curved
                  showDots={proteinLine.length <= 6}
                  dotRadius={3}
                  sections={3}
                  yAxisSuffix=""
                  backgroundColor={t.colors.surface}
                  interactive
                  accessibilityLabel="Daily protein trend in grams"
                  formatTooltip={(i) => {
                    const p = proteinLine[i];
                    if (!p) return null;
                    return { title: `${formatGrams(formatCount(p.value))} protein`, sub: weekLabel(p.iso) };
                  }}
                />
              </View>
            ) : null}
            {targets?.proteinG ? (
              <Type role="detail" tone="muted" style={styles.tight}>
                {`Faint line is your ${formatGrams(formatCount(targets.proteinG))} target.`}
              </Type>
            ) : null}
          </Block>
        ) : null}

        {/* Quiet (D228 item 2, tier c): the macro adherence block is hit counts
            over target ranges throughout, so the whole block goes (label,
            rows, footnotes and its empty state). Totals live in the averages
            below. */}
        {/* Design round 4 (2026-12-20, X-026): on a day or two the block was a heading over one sentence the "What the week shows"
            panel at the top already says ("not enough yet for the figures below"), so it is not drawn until there is a pattern. */}
        {quiet || hideNumbers || (adherence && adherence.logged > 0 && early) ? null : (
        <Block heading={<BlockHeading>Macro balance</BlockHeading>}>
          {adherence && adherence.logged > 0 && early ? (
            /* F-289: no "0/1" rows on a day or two; the pattern fills in as days are logged. */
            <Type role="sub" tone="muted">
              {`You have logged ${adherence.logged} ${plural(adherence.logged, 'day')} so far. This fills in once there are a few days to read a pattern from.`}
            </Type>
          ) : adherence && adherence.logged > 0 ? (
            <>
              <AdherenceRow label="Calories" hit={adherence.kcalDays}  total={adherence.logged} />
              {adherence.macroDays > 0 ? (
                <>
                  <AdherenceRow label="Protein"  hit={adherence.pDays}     total={adherence.macroDays} />
                  <AdherenceRow label="Carbs"    hit={adherence.cDays}     total={adherence.macroDays} />
                  <AdherenceRow label="Fat"      hit={adherence.fDays}     total={adherence.macroDays} />
                  <AdherenceRow label="Fibre"    hit={adherence.fibreDays} total={adherence.macroDays} />
                </>
              ) : null}
              <Type role="detail" tone="muted" style={styles.tight}>
                Out of {adherence.logged} {adherence.logged === 1 ? 'day' : 'days'} logged.
              </Type>
              {adherence.macroDays < adherence.logged ? (
                <Type role="detail" tone="muted" style={styles.tight}>
                  {adherence.macroDays === 0
                    ? 'Your tracker sent calories only, so there are no protein, carbs, fat or fibre counts.'
                    : `Protein, carbs, fat and fibre from ${adherence.macroDays} ${adherence.macroDays === 1 ? 'day' : 'days'} with macros.`}
                </Type>
              ) : null}
              {adherence.macroDays > 0 ? (
                <Type role="detail" tone="muted" style={styles.tight}>
                  Fibre counts on days you reached {FIBRE_AIM_G} g or more. More is fine.
                </Type>
              ) : null}
            </>
          ) : (
            <View style={styles.emptyActionStack}>
              <Type role="sub" tone="muted">
                Log food on a few days to see this view fill out.
              </Type>
              <Button
                variant="tertiary"
                size="sm"
                fullWidth={false}
                trailingIcon="chevron-forward"
                title="Open diary"
                onPress={() => navigation.navigate('Diary')}
                accessibilityLabel="Open diary"
              />
            </View>
          )}
        </Block>
        )}

        {/* Nutrient averages (build gap #18): plain mean grams/day per macro
            over the window. Adherence-NEUTRAL by design: ink value, muted label,
            no good/bad colour, no target, no streak. Macro-level only (no
            sodium/sugar on the rollup; micronutrients gated). */}
        {hideNumbers ? null : (
        <Block heading={<BlockHeading>Averages</BlockHeading>}>
          {nutrientAverages.days > 0 ? (
            <>
              {/* A nutrient the diary never recorded (a 0 g average) is left out, not shown as a real zero. */}
              {NUTRIENT_ROWS.filter((row) => Number(nutrientAverages.avg[row.key]) > 0).map((row, i) => (
                <View
                  key={row.key}
                  style={[styles.nutrientRow, i > 0 && styles.nutrientRowNext]}
                  accessible
                  accessibilityLabel={`${row.label}, ${nutrientAverages.avg[row.key]} grams a day on average`}
                >
                  <Type role="body" style={styles.nutrientLabel}>{row.label}</Type>
                  <Type role="value" style={styles.nutrientValue}>{formatCount(nutrientAverages.avg[row.key])} g/day</Type>
                </View>
              ))}
              {/* F-286: the "This week" card above already says how many days this covers. */}
              {periodAvg?.current.n === nutrientAverages.days ? null : (
                <Type role="detail" tone="muted" style={styles.tight}>
                  Average over {nutrientAverages.days} full {nutrientAverages.days === 1 ? 'day' : 'days'} logged.
                </Type>
              )}
              {nutrientAverages.macroDays < nutrientAverages.days ? (
                <Type role="detail" tone="muted" style={styles.tight}>
                  {nutrientAverages.macroDays === 0
                    ? 'Your tracker sent calories only, so there is no protein average.'
                    : `Protein, carbs, fat and fibre from ${nutrientAverages.macroDays} ${nutrientAverages.macroDays === 1 ? 'day' : 'days'} with macros.`}
                </Type>
              ) : null}
            </>
          ) : (
            <Type role="sub" tone="muted">
              Log food on a few days to see your averages.
            </Type>
          )}
        </Block>
        )}

        {/* Ultimate-Audit item 16 (MN-1), D22 16b secondary surface: 7-day
            average, coverage-floor gated, awareness register. */}
        <WeeklyMicronutrientsCard
          userId={userId} startDate={weeklyMicroStart} endDate={weeklyMicroEnd}
          showSugar={showSugar && !hideNumbers} showSalt={showSalt}
        />

        {/* F-289: the export actions are for a window that has something to export. Two equal
            quiet actions, so neither reads as the screen's main button. */}
        {canExport ? (
          // Design round 3 (2026-12-20, X-026): the two exports are the rows of ONE panel, not two outline buttons.
          <View style={styles.exportStack}>
            <NavGroup>
              <NavRow
                first
                icon="download-outline"
                label={`Export ${windowDays} days as CSV`}
                onPress={exporting ? undefined : () => onExport('csv')}
                accessibilityLabel={`Export the last ${windowDays} days as a CSV file`}
              />
              <NavRow
                icon="document-text-outline"
                label="Export as PDF report"
                onPress={exporting ? undefined : () => onExport('pdf')}
                accessibilityLabel={`Export the last ${windowDays} days as a PDF report to share with a coach or GP`}
              />
            </NavGroup>
          </View>
        ) : null}
        </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

// One titled block of the page: the shared section heading over a grey panel.
function BlockHeading({ children }) {
  return <SectionLabel heading variant="title" style={styles.blockTitle}>{children}</SectionLabel>;
}

function Block({ heading, children }) {
  return (
    <View style={styles.block}>
      {heading}
      <Card style={styles.card}>{children}</Card>
    </View>
  );
}

// C5-P21-02 (D96): below this many logged days the bar TRACK is drawn but not
// filled. A full bar is a strong visual claim, and a single logged day drew
// five of them at 100%. LOC-865 (F-289): below the lib's "enough to say
// anything" line the rows themselves are not drawn at all (see the Macro
// balance block above), so this floor now only matters between the two lines.
// No change to adherence.js tolerances or to what counts as a hit.
const MIN_DAYS_FOR_ADHERENCE_BAR = 3;

// LOC-742 Step 7: the adherence rows. The label gets a cell as wide as its own
// text at the size it is really drawn (barCellWidth, the same part the Calories
// bars use) and so does the figure; when the label, the track and the figure
// cannot all fit the line the label goes whole above the track instead of
// being cut. Same words, same spoken label.
const ADHERENCE_LABELS = ['Calories', 'Protein', 'Carbs', 'Fat', 'Fibre'];
const ADHERENCE_MIN_TRACK = 24;
const ADHERENCE_GAP = 8;
const ADHERENCE_CHROME = 96; // screen padding and the card's own padding, both sides

function RedesignAdherenceRow({ label, hit, total, enoughDays, pct }) {
  const { fontScale, width } = useWindowDimensions();
  const valueText = `${hit}/${total}`;
  const labelW = barCellWidth(ADHERENCE_LABELS, 'detail', fontScale);
  const valueW = barCellWidth([valueText], 'detail', fontScale);
  const stacked = labelW + valueW + ADHERENCE_MIN_TRACK + 2 * ADHERENCE_GAP > width - ADHERENCE_CHROME;
  const muted = designRole('detail', redesignTokens.color.muted);
  const ink = designRole('detail', redesignTokens.color.ink);
  const labelNode = (
    <View style={stacked ? null : { width: labelW }} testID="adherence-label-cell">
      <Text maxFontSizeMultiplier={muted.maxFontSizeMultiplier} style={muted.style}>{label}</Text>
    </View>
  );
  const trackRow = (
    <View style={styles.redesignAdherenceTrackRow}>
      <View style={styles.redesignAdherenceTrack} testID="adherence-track">
        {enoughDays ? <View style={[styles.redesignAdherenceFill, { width: `${pct}%` }]} /> : null}
      </View>
      <View style={{ width: valueW }} testID="adherence-value-cell">
        <Text maxFontSizeMultiplier={ink.maxFontSizeMultiplier} style={[ink.style, styles.redesignAdherenceValue]}>{valueText}</Text>
      </View>
    </View>
  );
  return (
    <View
      style={stacked ? styles.redesignAdherenceStacked : styles.redesignAdherenceRow}
      accessible
      accessibilityLabel={`${label}, hit ${hit} of ${total} days`}
      testID="adherence-row"
    >
      {labelNode}
      {trackRow}
    </View>
  );
}

function AdherenceRow({ label, hit, total }) {
  const enoughDays = total >= MIN_DAYS_FOR_ADHERENCE_BAR;
  const pct = total > 0 ? Math.round((hit / total) * 100) : 0;
  return <RedesignAdherenceRow label={label} hit={hit} total={total} enoughDays={enoughDays} pct={pct} />;
}

const styles = StyleSheet.create({
  redesignAdherenceRow: { flexDirection: 'row', alignItems: 'center', gap: ADHERENCE_GAP, marginBottom: spacing.sm },
  redesignAdherenceStacked: { marginBottom: spacing.sm },
  redesignAdherenceTrackRow: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: ADHERENCE_GAP },
  redesignAdherenceTrack: { flex: 1, minWidth: ADHERENCE_MIN_TRACK, height: 5, borderRadius: radius.hair, overflow: 'hidden', backgroundColor: redesignTokens.color.track },
  redesignAdherenceFill: { height: '100%', backgroundColor: redesignTokens.color.amber },
  redesignAdherenceValue: { textAlign: 'right' },
  safe: { flex: 1 },
  scrollContent: { paddingTop: spacing.md, paddingBottom: spacing.xxxl },
  loadingStack: { gap: spacing.lg },
  windowBar: { paddingTop: spacing.md },
  // The kit rhythm (design audit 2026-12-19, round 2): 24 between sections, 12 from a heading to its panel.
  block: { marginTop: redesignTokens.space.sectionGap },
  blockTitle: { marginBottom: redesignTokens.space.headingGap },
  card: { gap: spacing.xs },
  tight: { marginTop: spacing.xs },
  statRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: spacing.sm },
  insightRowSpaced: { marginTop: spacing.md },
  proteinChartWrap: { marginTop: spacing.md },
  emptyActionStack: { alignItems: 'flex-start', gap: spacing.sm },
  nutrientRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    gap: spacing.sm, minHeight: spacing.xl + spacing.sm,
  },
  // Rows in a panel are split by the in-panel hairline (design audit 2026-12-19, round 2).
  nutrientRowNext: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: redesignTokens.color.lineInPanel },
  nutrientLabel: { flexShrink: 1 },
  nutrientValue: { flexShrink: 1 },
  exportStack: { marginTop: redesignTokens.space.sectionGap, gap: spacing.sm },
});
