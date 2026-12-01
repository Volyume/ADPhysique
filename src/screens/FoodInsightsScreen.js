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
 */
import { useState, useCallback, useMemo, useRef } from 'react';
import {
  View, StyleSheet, ScrollView, useWindowDimensions,
} from 'react-native';
import Text from '../components/Text';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { colors, fontSize, fontWeight, spacing, radius, type, withAlpha, alpha, fontFamily, redesignTokens } from '../styles/theme';
import { designRole } from '../styles/designRole';
import useTheme from '../hooks/useTheme';
import { toEnergy, energyUnitLabel, formatEnergy } from '../lib/format';
import BackHeader from '../components/BackHeader';
import Button from '../components/Button';
import Card from '../components/Card';
import SectionLabel from '../components/SectionLabel';
import WindowChips from '../components/WindowChips';
import EmptyState from '../components/EmptyState';
import { SkeletonCard } from '../components/Skeleton';
import VolyumeChart from '../components/VolyumeChart';
import { formatCount, joinSep } from '../lib/displayFormat';
import { useToast } from '../components/Toast';
import { navigateCrossTab } from '../navigation/navigateCrossTab';
import {
  getRollupsForRange, getFoodEntriesForRange,
} from '../lib/food/db';
import { localDayKey, parseLocalDay } from '../lib/dayKey';
import { getNutritionTargets } from '../lib/database';
import { exportDiaryCsv, exportDiaryPdf } from '../lib/food/csvExport';
import { ADHERENCE_TOLERANCE, within } from '../lib/food/adherence';
import { summariseNutrients, NUTRIENT_ROWS } from '../lib/food/nutrientSummary';
// Campaign 17B job 7: insights that answer "so what", and that say plainly
// when the diary does not cover enough of the window to support a claim.
import { loggingCoverage, buildInsights } from '../lib/food/insights';
import WeeklyMicronutrientsCard from '../components/food/WeeklyMicronutrientsCard';
import useAppStore from '../store/useAppStore';
import { useShallow } from 'zustand/react/shallow';
import { logError } from '../lib/errorLog';
import * as haptics from '../lib/haptics';
import useSafetyState from '../hooks/useSafetyState';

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

export default function FoodInsightsScreen({ navigation }) {
  const { user } = useAppStore(useShallow((s) => ({ user: s.user })));
  const energyUnit = useAppStore((s) => s.accessibility?.energyUnit ?? 'kcal');
  const energyWord = energyUnit === 'kj' ? 'kilojoules' : 'calories';
  const userId = user?.id;
  const toast = useToast();
  // D228 item 2 (tier c): the one safety read. `quiet` is calm OR an open flag
  // OR a failed read OR not yet known, so it fails closed.
  const safety = useSafetyState(userId);
  const quiet = safety.suppressed;
  // CP-10 batch E (2026-07-10): live theme (src/hooks/useTheme.js). This
  // screen renders its rows via plain .map() inside a ScrollView (no
  // FlatList/FlashList/SectionList), so an unmemoised call matches
  // AddCustomFoodScreen's own precedent (batch D).
  const t = useTheme();
  const live = buildLiveStyles(t);
  // Live-subscribing so a resize (e.g. Android split-screen/freeform) picks
  // up the correct chart width, matching RestTimer.js's useWindowDimensions
  // pattern rather than a frozen module-scope Dimensions.get().
  const { width: windowWidth } = useWindowDimensions();
  const CHART_WIDTH = useMemo(() => windowWidth - spacing.lg * 2 - spacing.lg * 2, [windowWidth]);

  const [rollups, setRollups] = useState([]);
  const [targets, setTargets] = useState(null);
  const [loading, setLoading] = useState(true);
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
    navigateCrossTab(navigation, 'ProfileTab', 'NutritionTargets');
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
      setLoadError(false);
      setLoading(false);
      return;
    }
    setLoading(true);
    setLoadError(false);
    try {
      const [rs, targetsRow] = await Promise.all([
        getRollupsForRange(userId, fetchStartDate, endDate),
        getNutritionTargets(userId),
      ]);
      if (!isCurrentRequest()) return;
      setRollups(rs);
      setTargets(targetsRow);
    } catch (e) {
      if (!isCurrentRequest()) return;
      logError('FoodInsights.load', e, { userId });
      setRollups([]);
      setTargets(null);
      setLoadError(true);
    } finally {
      if (isCurrentRequest()) setLoading(false);
    }
  }, [userId, fetchStartDate, endDate]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const rollupByDate = useMemo(() => {
    const out = new Map();
    for (const r of rollups) out.set(r.entry_date, r);
    return out;
  }, [rollups]);

  const adherence = useMemo(() => {
    if (!targets) return null;
    let kcalDays = 0, pDays = 0, cDays = 0, fDays = 0, fibreDays = 0, logged = 0;
    for (const d of days) {
      const r = rollupByDate.get(d);
      if (!r || r.entries_count === 0) continue;
      logged++;
      if (within(r.kcal_total, targets.targetKcal, ADHERENCE_TOLERANCE.kcal)) kcalDays++;
      if (within(r.protein_g, targets.proteinG, ADHERENCE_TOLERANCE.protein)) pDays++;
      if (within(r.carbs_g, targets.carbsG, ADHERENCE_TOLERANCE.carbs)) cDays++;
      if (within(r.fat_g, targets.fatG, ADHERENCE_TOLERANCE.fat)) fDays++;
      // Fibre is "more is fine": a day counts at or above the aim, no ceiling.
      if ((r.fibre_g ?? 0) >= FIBRE_AIM_G) fibreDays++;
    }
    return { kcalDays, pDays, cDays, fDays, fibreDays, logged };
  }, [days, rollupByDate, targets]);

  // Nutrient averages (build gap #18): factual mean grams/day of each tracked
  // macro over the window's LOGGED days. Adherence-neutral, no target, no
  // colour, no streak. Aggregates the rollups the screen already loaded for the
  // window (no extra query); macro-level only (the rollup carries no
  // sodium/sugar, and micronutrients are decision-gated).
  const nutrientAverages = useMemo(() => {
    const windowRollups = days.map((d) => rollupByDate.get(d)).filter(Boolean);
    return summariseNutrients(windowRollups);
  }, [days, rollupByDate]);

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
  }), [coverage, days, rollupByDate, targets, quiet]);

  // Calories chart rows. 7/14-day windows render one bar per day; 30/90-day
  // windows aggregate into weekly bars (avg kcal/day of the LOGGED days that
  // week) so the list stays legible (NA-nutrition-9, founder: weekly bars).
  const chartBars = useMemo(() => {
    if (!isWeekly) {
      return days.map((d) => {
        const r = rollupByDate.get(d);
        return { key: d, label: dayLabel(d), kcal: Math.round(r?.kcal_total ?? 0) };
      });
    }
    const weeks = [];
    for (let i = 0; i < days.length; i += 7) {
      const chunk = days.slice(i, i + 7);
      let sum = 0, n = 0;
      for (const d of chunk) {
        const r = rollupByDate.get(d);
        if (r && r.entries_count > 0) { sum += r.kcal_total ?? 0; n++; }
      }
      weeks.push({ key: chunk[0], label: weekLabel(chunk[0]), kcal: n > 0 ? Math.round(sum / n) : 0 });
    }
    return weeks;
  }, [days, rollupByDate, isWeekly]);

  // Calorie line trend (COMP-019 / VolyumeChart): one point per day across the
  // whole window. Unlike the per-day bar list (which has to aggregate weekly
  // past 14 days to stay readable), the line x-compresses, so it stays legible
  // at 30/90 days. Only LOGGED days carry a value; unlogged days drop out so the
  // line never dips to a false zero. First/last day labelled, like BodyMetrics.
  const calorieLine = useMemo(() => {
    return days
      .map((d, i) => {
        const r = rollupByDate.get(d);
        const logged = r && r.entries_count > 0;
        return logged
          ? {
            value: Math.round(r.kcal_total ?? 0),
            label: i === 0 || i === days.length - 1 ? weekLabel(d) : '',
            iso: d,
          }
          : null;
      })
      .filter(Boolean);
  }, [days, rollupByDate]);

  // Flat target rule drawn as a faint secondary series behind the calorie line,
  // so "vs target" reads at a glance without a valence colour (data2 convention).
  const calorieTargetRule = useMemo(() => {
    const targetKcal = targets?.targetKcal;
    if (!targetKcal || calorieLine.length < 2) return null;
    return calorieLine.map(() => ({ value: targetKcal }));
  }, [calorieLine, targets]);

  // Protein-grams-over-time line (same pattern, reusing the chart). Logged days
  // only; faint flat rule at the protein target.
  const proteinLine = useMemo(() => {
    return days
      .map((d, i) => {
        const r = rollupByDate.get(d);
        const logged = r && r.entries_count > 0;
        return logged
          ? {
            value: Math.round(r.protein_g ?? 0),
            label: i === 0 || i === days.length - 1 ? weekLabel(d) : '',
            iso: d,
          }
          : null;
      })
      .filter(Boolean);
  }, [days, rollupByDate]);

  const proteinTargetRule = useMemo(() => {
    const proteinTarget = targets?.proteinG;
    if (!proteinTarget || proteinLine.length < 2) return null;
    return proteinLine.map(() => ({ value: proteinTarget }));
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
        const r = rollupByDate.get(iso);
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
  }, [rollupByDate, windowDays]);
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
        toast.show(`${result.rowCount} ${result.rowCount === 1 ? 'entry' : 'entries'} exported to ${kind === 'pdf' ? 'PDF' : 'CSV'}.`, { variant: 'success' });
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

  return (
    <SafeAreaView style={[styles.safe, live.safe]} edges={['top', 'bottom']}>
      <BackHeader title="Trends" onBack={() => navigation.goBack()} />

      {/* Window selector (ULTIMATE-NUT-05). Pinned below the header so it stays
          visible while the cards scroll. D230 (R4, 4.8): the house WindowChips,
          ink-selected because the window is a control, not the screen's one
          amber. The accessibility prefix names the group (R16). */}
      <View style={[styles.windowBar, { paddingHorizontal: t.screenPadding }]} accessibilityLabel="Nutrition window">
        <WindowChips
          windows={WINDOW_OPTIONS}
          selectedKey={windowDays}
          onSelect={onSelectWindow}
          accessibilityPrefix="Nutrition window"
          inkSelected
        />
      </View>

      <ScrollView contentContainerStyle={[styles.scrollContent, { paddingHorizontal: t.screenPadding }]}>
        {loading ? (
          <View style={styles.loadingStack} accessibilityLabel="Loading your trends">
            <SkeletonCard height={120} />
            <SkeletonCard height={180} />
            <SkeletonCard height={140} />
          </View>
        ) : loadError ? (
          <EmptyState
            icon="warning-outline"
            title="Your trends did not load"
            text="That did not work. Please try again in a moment."
            actionLabel="Try again"
            onAction={load}
          />
        ) : (
        <>
        {/* Campaign 17B job 7: what we can honestly say, and what we cannot.
            First on the screen because everything below it has to be read in
            this light. Facts about the DIARY, never a judgement of the person:
            no score, no streak, no nagging to log more. */}
        {insights.length > 0 ? (
          <>
            <SectionLabel heading style={styles.sectionLabelSpacing}>What the week shows</SectionLabel>
            <Card style={styles.card}>
              {insights.map((ins, i) => (
                <View
                  key={ins.key}
                  style={i > 0 ? styles.insightRowSpaced : null}
                  accessible
                  accessibilityLabel={`${ins.headline} ${ins.body}`}
                >
                  <Text style={[styles.insightHeadline, live.insightHeadline]}>{ins.headline}</Text>
                  <Text style={[styles.insightBody, live.insightBody]}>{ins.body}</Text>
                </View>
              ))}
            </Card>
          </>
        ) : null}

        {/* Period-average summary: avg kcal/day over the selected window + a
            neutral, factual "vs the period before" delta (no good/bad
            colour). Above the chart so the headline number reads first. */}
        {periodAvg ? (
          <>
            <SectionLabel heading style={styles.sectionLabelSpacing}>{periodHeadline}</SectionLabel>
            <Card style={styles.card}>
              <Text
                style={[styles.summaryValue, live.summaryValue]}
                accessibilityLabel={`Averaging ${formatEnergy(periodAvg.current.avg, energyUnit)} ${energyWord} a day ${periodPhrase}`}
              >
                {formatEnergy(periodAvg.current.avg, energyUnit)} {energyUnitLabel(energyUnit)}/day
              </Text>
              <Text style={[styles.summaryCaption, live.summaryCaption]}>
                Average over {periodAvg.current.n} {periodAvg.current.n === 1 ? 'day' : 'days'} logged{periodIsWeek ? ' this week' : ` in the last ${windowDays} days`}.
              </Text>
              {quiet ? null : periodAvg.delta != null ? (
                <Text style={[styles.summaryDelta, live.summaryDelta]}>
                  {periodAvg.delta === 0
                    ? `Same as the ${periodIsWeek ? 'week' : `${windowDays} days`} before.`
                    : `${periodAvg.delta > 0 ? '+' : '−'}${formatEnergy(Math.abs(periodAvg.delta), energyUnit)} ${energyUnitLabel(energyUnit)}/day vs the ${periodIsWeek ? 'week' : `${windowDays} days`} before.`}
                </Text>
              ) : (
                <Text style={[styles.summaryDelta, live.summaryDelta]}>No logged days before that to compare.</Text>
              )}
            </Card>
          </>
        ) : null}

        <SectionLabel heading style={styles.sectionLabelSpacing}>Calorie trend</SectionLabel>
        <Card style={styles.card}>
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
                    title: `${formatEnergy(p.value, energyUnit)} ${energyUnitLabel(energyUnit)}`,
                    sub: weekLabel(p.iso),
                  };
                }}
              />
              {targets?.targetKcal ? (
                <Text style={[styles.cardFootnote, live.cardFootnote]}>
                  {`Each point is a logged day. Faint line is your ${formatEnergy(targets.targetKcal, energyUnit)} ${energyUnitLabel(energyUnit)} target.`}
                </Text>
              ) : (
                <Text
                  style={[styles.cardFootnote, live.cardFootnote, styles.cardFootnoteLink, live.cardFootnoteLink]}
                  onPress={goToNutritionTargets}
                  accessibilityRole="link"
                  accessibilityLabel="Set a calorie target in Nutrition targets to see the target line"
                >
                  Each point is a logged day. Set a calorie target in Nutrition targets to see the target line.
                </Text>
              )}
            </>
          ) : (
            <Text style={[styles.emptyText, live.emptyText]}>
              Log at least two days to see your calorie trend.
            </Text>
          )}
        </Card>

        <SectionLabel heading style={styles.sectionLabelSpacing}>Calories</SectionLabel>
        <Card style={styles.card}>
          {t.redesign ? (() => {
            // Required here so the flag-off screen loads the modules it always did.
            const { BarRows } = require('../components/Indicators');
            // LOC-742 Step 7 (item 58): the day labels, the tracks and the
            // figures each have a cell of their own whose width follows the
            // text size, so at 2.0x a day name never sits under a bar track.
            // Same bars, same figures and the same "on target" words as the
            // live rows below; only the layout is the approved one.
            return (
            <BarRows
              max={maxKcal}
              rows={chartBars.map((b) => {
                const targetMet = !quiet && within(b.kcal, targets?.targetKcal, ADHERENCE_TOLERANCE.kcal);
                const figure = formatCount(toEnergy(b.kcal, energyUnit));
                return {
                  key: b.key,
                  label: b.label,
                  value: b.kcal,
                  valueText: targetMet ? joinSep(figure, 'on target') : figure,
                  accessibilityLabel: `${b.label}, ${toEnergy(b.kcal, energyUnit)} ${energyUnitLabel(energyUnit)}${isWeekly ? ' average' : ''}${targetMet ? ', on target' : ''}`,
                };
              })}
            />
            );
          })() : chartBars.map((b) => {
            const pct = Math.min(1, b.kcal / maxKcal);
            // Quiet: the bar is not judged against the target at all.
            const targetMet = !quiet && within(b.kcal, targets?.targetKcal, ADHERENCE_TOLERANCE.kcal);
            return (
              <View
                key={b.key}
                style={styles.barRow}
                accessible
                accessibilityLabel={`${b.label}, ${formatEnergy(b.kcal, energyUnit)} ${energyUnitLabel(energyUnit)}${isWeekly ? ' average' : ''}${targetMet ? ', on target' : ''}`}
              >
                <Text style={[styles.barDay, live.barDay]}>{b.label}</Text>
                <View style={[styles.barTrack, live.barTrack]}>
                  <View style={[
                    styles.barFill,
                    live.barFill,
                    { width: `${Math.round(pct * 100)}%` },
                    targetMet && { backgroundColor: t.colors.success },
                  ]} />
                </View>
                <Text style={[styles.barValue, live.barValue]}>{formatEnergy(b.kcal, energyUnit)}</Text>
                {/* D230 (4.8): the cue is text as well as colour. Absent in quiet
                    mode, where targetMet is never true. */}
                {targetMet ? <Text style={[styles.barOnTarget, live.barOnTarget]}>on target</Text> : null}
              </View>
            );
          })}
          {targets?.targetKcal ? (
            <Text style={[styles.cardFootnote, live.cardFootnote]}>
              {quiet
                ? (isWeekly
                  ? `Target: ${formatEnergy(targets.targetKcal, energyUnit)} ${energyUnitLabel(energyUnit)}/day. Each bar is a weekly average.`
                  : `Target: ${formatEnergy(targets.targetKcal, energyUnit)} ${energyUnitLabel(energyUnit)}.`)
                : (isWeekly
                  ? `Target: ${formatEnergy(targets.targetKcal, energyUnit)} ${energyUnitLabel(energyUnit)}/day. Each bar is a weekly average.`
                  : `Target: ${formatEnergy(targets.targetKcal, energyUnit)} ${energyUnitLabel(energyUnit)}.`)}
            </Text>
          ) : quiet ? null : (
            <Text
              style={[styles.cardFootnote, live.cardFootnote, styles.cardFootnoteLink, live.cardFootnoteLink]}
              onPress={goToNutritionTargets}
              accessibilityRole="link"
              accessibilityLabel="Set a calorie target in Nutrition targets to see target colours"
            >
              Set your calorie target in Nutrition targets to see target colours.
            </Text>
          )}
        </Card>

        {/* Protein-consistency headline (ULTIMATE-NUT-04): the single most
            behaviour-relevant figure, surfaced above the four-row macro block.
            Derived from the existing protein-hit count (within 10% of target,
            NA-nutrition-8), pDays / logged. Hidden until a day is logged,
            mirroring the macro block's guard. */}
        {adherence && adherence.logged > 0 && (!quiet || proteinLine.length >= 2) ? (
          <>
            <SectionLabel heading style={styles.sectionLabelSpacing}>Protein</SectionLabel>
            <Card style={styles.card}>
              {/* Quiet (D228 item 2, tier c): the hit count goes; the grams
                  over time and the target line stay. */}
              {quiet ? null : (
                <Text style={[styles.proteinHeadline, live.proteinHeadline]}>
                  You hit your protein on {adherence.pDays} of {adherence.logged} {adherence.logged === 1 ? 'day' : 'days'} you logged.
                </Text>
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
                      return { title: `${p.value} g protein`, sub: weekLabel(p.iso) };
                    }}
                  />
                </View>
              ) : null}
              {quiet ? (
                targets?.proteinG ? (
                  <Text style={[styles.cardFootnote, live.cardFootnote]}>
                    {`Faint line is your ${targets.proteinG} g target.`}
                  </Text>
                ) : null
              ) : (
                targets?.proteinG ? (
                  <Text style={[styles.cardFootnote, live.cardFootnote]}>
                    {`Faint line is your ${targets.proteinG} g target.`}
                  </Text>
                ) : null
              )}
            </Card>
          </>
        ) : null}

        {/* Quiet (D228 item 2, tier c): the macro adherence block is hit counts
            over target ranges throughout, so the whole block goes (label,
            rows, footnotes and its empty state). Totals live in the averages
            below. */}
        {quiet ? null : (
        <>
        <SectionLabel heading style={styles.sectionLabelSpacing}>Macro balance</SectionLabel>
        <Card style={styles.card}>
          {adherence && adherence.logged > 0 ? (
            <>
              <AdherenceRow label="Calories" hit={adherence.kcalDays}  total={adherence.logged} />
              <AdherenceRow label="Protein"  hit={adherence.pDays}     total={adherence.logged} />
              <AdherenceRow label="Carbs"    hit={adherence.cDays}     total={adherence.logged} />
              <AdherenceRow label="Fat"      hit={adherence.fDays}     total={adherence.logged} />
              <AdherenceRow label="Fibre"    hit={adherence.fibreDays} total={adherence.logged} />
              <Text style={[styles.cardFootnote, live.cardFootnote]}>
                Out of {adherence.logged} {adherence.logged === 1 ? 'day' : 'days'} logged.
                {adherence.logged < MIN_DAYS_FOR_ADHERENCE_BAR
                  ? ' The bars fill in once there are a few days to read a pattern from.'
                  : ''}
              </Text>
              <Text style={[styles.cardFootnote, live.cardFootnote]}>
                Fibre counts on days you reached {FIBRE_AIM_G} g or more. More is fine.
              </Text>
            </>
          ) : (
            <View style={styles.emptyActionStack}>
              <Text style={[styles.emptyText, live.emptyText]}>
                Log food on a few days to see this view fill out.
              </Text>
              <Button
                title="Open diary"
                variant="secondary"
                size="sm"
                fullWidth={false}
                onPress={() => navigation.goBack()}
                accessibilityLabel="Open diary"
              />
            </View>
          )}
        </Card>
        </>
        )}

        {/* Nutrient averages (build gap #18): plain mean grams/day per macro
            over the window. Adherence-NEUTRAL by design, value in textPrimary,
            label in textMuted, no good/bad colour, no target, no streak. Macro-
            level only (no sodium/sugar on the rollup; micronutrients gated). */}
        <SectionLabel heading style={styles.sectionLabelSpacing}>Averages</SectionLabel>
        <Card style={styles.card}>
          {nutrientAverages.days > 0 ? (
            <>
              {NUTRIENT_ROWS.map((row) => (
                <View
                  key={row.key}
                  style={styles.nutrientRow}
                  accessible
                  accessibilityLabel={`${row.label}, ${nutrientAverages.avg[row.key]} grams a day on average`}
                >
                  <Text style={[styles.nutrientLabel, live.nutrientLabel]}>{row.label}</Text>
                  <Text style={[styles.nutrientValue, live.nutrientValue]}>{nutrientAverages.avg[row.key]} g/day</Text>
                </View>
              ))}
              <Text style={[styles.cardFootnote, live.cardFootnote]}>
                Average over {nutrientAverages.days} {nutrientAverages.days === 1 ? 'day' : 'days'} logged.
              </Text>
            </>
          ) : (
            <Text style={[styles.emptyText, live.emptyText]}>
              Log food on a few days to see your averages.
            </Text>
          )}
        </Card>

        {/* Ultimate-Audit item 16 (MN-1), D22 16b secondary surface: 7-day
            average, coverage-floor gated, awareness register. */}
        <WeeklyMicronutrientsCard userId={userId} startDate={weeklyMicroStart} endDate={weeklyMicroEnd} />

        <Button
          title={`Export ${windowDays} days as CSV`}
          icon="download-outline"
          onPress={() => onExport('csv')}
          loading={exporting}
          disabled={exporting}
          accessibilityLabel={`Export the last ${windowDays} days as a CSV file`}
        />
        <Button
          title="Export as PDF report"
          icon="document-text-outline"
          variant="outline"
          onPress={() => onExport('pdf')}
          disabled={exporting}
          accessibilityLabel={`Export the last ${windowDays} days as a PDF report to share with a coach or GP`}
          style={styles.exportSecondary}
        />
        </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

// C5-P21-02 (D96): below this many logged days the bar TRACK is drawn but not
// filled. A full bar is a strong visual claim, and a single logged day drew
// five of them at 100%. The per-day figures ("1/1", "Out of 1 day logged")
// stay visible throughout, so nothing is hidden; only the claim the bar makes
// waits until there is a pattern to claim. No change to adherence.js
// tolerances or to what counts as a hit.
const MIN_DAYS_FOR_ADHERENCE_BAR = 3;

// LOC-742 Step 7: the adherence rows on the redesigned path. The live row gives
// its label a fixed 72 px cell and its figure a fixed 44 px cell, which cannot
// grow with the text size ("Calories" ran 29 px past its cell at 2.0x on a 360
// wide phone). Here each cell is as wide as its own text at the size it is
// really drawn (barCellWidth, the same part the Calories bars use), and when
// the label, the track and the figure cannot all fit the line the label goes
// whole above the track instead of being cut. Same words, same spoken label.
const ADHERENCE_LABELS = ['Calories', 'Protein', 'Carbs', 'Fat', 'Fibre'];
const ADHERENCE_MIN_TRACK = 24;
const ADHERENCE_GAP = 8;
const ADHERENCE_CHROME = 96; // screen padding and the card's own padding, both sides

function RedesignAdherenceRow({ label, hit, total, enoughDays, pct }) {
  // Required here so the flag-off screen loads the modules it always did.
  const { barCellWidth } = require('../components/Indicators');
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
  // CP-10 batch E (2026-07-10): sibling function-component scope (not
  // prop-drilled `live`/`t` from FoodInsightsScreen, matching
  // AddCustomFoodScreen's Field/NumField precedent from batch D), own
  // useTheme() call and shared buildLiveStyles(t).
  const t = useTheme();
  const live = useMemo(() => buildLiveStyles(t), [t]);
  const enoughDays = total >= MIN_DAYS_FOR_ADHERENCE_BAR;
  const pct = total > 0 ? Math.round((hit / total) * 100) : 0;
  if (t.redesign) return <RedesignAdherenceRow label={label} hit={hit} total={total} enoughDays={enoughDays} pct={pct} />;
  return (
    <View style={styles.adherenceRow} accessible accessibilityLabel={`${label}, hit ${hit} of ${total} days`}>
      <Text style={[styles.adherenceLabel, live.adherenceLabel]}>{label}</Text>
      <View style={[styles.adherenceTrack, live.adherenceTrack]}>
        {enoughDays ? (
          <View style={[styles.adherenceFill, live.adherenceFill, { width: `${pct}%` }]} />
        ) : null}
      </View>
      <Text style={[styles.adherenceValue, live.adherenceValue]}>{hit}/{total}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  redesignAdherenceRow: { flexDirection: 'row', alignItems: 'center', gap: ADHERENCE_GAP, marginBottom: spacing.sm },
  redesignAdherenceStacked: { marginBottom: spacing.sm },
  redesignAdherenceTrackRow: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: ADHERENCE_GAP },
  redesignAdherenceTrack: { flex: 1, minWidth: ADHERENCE_MIN_TRACK, height: 5, borderRadius: 3, overflow: 'hidden', backgroundColor: redesignTokens.color.track },
  redesignAdherenceFill: { height: '100%', backgroundColor: redesignTokens.color.amber },
  redesignAdherenceValue: { textAlign: 'right' },
  safe: { flex: 1, backgroundColor: colors.background },
  scrollContent: { padding: spacing.lg, paddingBottom: spacing.xxxl },
  loadingStack: { gap: spacing.lg },

  windowBar: { paddingTop: spacing.md },

  sectionLabelSpacing: { marginBottom: spacing.sm },
  card: {
    marginBottom: spacing.lg,
  },
  cardFootnote: { ...type.caption, color: colors.textMuted, marginTop: spacing.md },
  // L05-cross (2026-07-09 design audit): the tappable variant of the
  // footnote above, used only when it links through to Nutrition targets.
  cardFootnoteLink: { color: colors.primary, textDecorationLine: 'underline' },
  proteinHeadline: { ...type.title, color: colors.textPrimary },
  proteinChartWrap: { marginTop: spacing.md },
  emptyActionStack: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.md },
  emptyText: { color: colors.textMuted, fontSize: fontSize.sm, textAlign: 'center', paddingVertical: spacing.lg },

  // Weekly-average summary: headline numeral always textPrimary, delta neutral
  // (textSecondary), never a good/bad valence colour (locked coaching voice).
  // Campaign 17B job 7: an observation and its "so what", nothing louder.
  insightRowSpaced: { marginTop: spacing.md },
  insightHeadline: { ...type.body, color: colors.textPrimary, fontWeight: fontWeight.semibold },
  insightBody: { ...type.bodySm, color: colors.textMuted, marginTop: spacing.xxs },

  summaryValue: { ...type.title, color: colors.textPrimary },
  summaryCaption: { ...type.caption, color: colors.textMuted, marginTop: spacing.xxs },
  summaryDelta: { fontSize: fontSize.sm, color: colors.textSecondary, fontFamily: fontFamily.semibold, fontWeight: fontWeight.semibold, marginTop: spacing.sm },

  barRow: { flexDirection: 'row', alignItems: 'center', marginBottom: spacing.sm },
  barDay: { color: colors.textSecondary, fontSize: fontSize.sm, width: 48 }, // fits weekly date labels (e.g. "30 Jun")
  barTrack: {
    flex: 1, height: 12, borderRadius: radius.sm,
    backgroundColor: colors.surface2,
    overflow: 'hidden',
    marginHorizontal: spacing.sm,
  },
  barFill: { height: '100%', backgroundColor: colors.primary, borderRadius: radius.sm },
  barValue: { color: colors.textPrimary, fontSize: fontSize.sm, width: 56, textAlign: 'right' },
  barOnTarget: { ...type.caption, color: colors.textMuted, marginLeft: spacing.xs },

  adherenceRow: { flexDirection: 'row', alignItems: 'center', marginBottom: spacing.sm },
  adherenceLabel: { color: colors.textSecondary, fontSize: fontSize.sm, width: 72 },
  adherenceTrack: {
    flex: 1, height: 8, borderRadius: radius.xs,
    backgroundColor: colors.surface2,
    overflow: 'hidden',
    marginHorizontal: spacing.sm,
  },
  adherenceFill: { height: '100%', backgroundColor: colors.primary, borderRadius: radius.xs },
  adherenceValue: { color: colors.textPrimary, fontSize: fontSize.sm, width: 44, textAlign: 'right' },

  // Nutrient averages (build gap #18): a plain two-column factual row, "Protein
  // … 146 g/day". Label textMuted, value textPrimary, deliberately NO valence
  // colour, no bar, no target (adherence-neutral, ED-safety requirement).
  nutrientRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  nutrientLabel: { flexShrink: 1, color: colors.textMuted, fontSize: fontSize.sm },
  nutrientValue: { flexShrink: 1, color: colors.textPrimary, fontSize: fontSize.sm, fontFamily: fontFamily.semibold, fontWeight: fontWeight.semibold },

  exportSecondary: { marginTop: spacing.sm },
});

// CP-10 batch E (2026-07-10): the frozen `styles` block above stays byte-
// identical. This mirrors ONLY the colour/fontSize/type-bearing sub-
// properties of the matching frozen style, at identical rest values, shared
// by this file's two function-component scopes (FoodInsightsScreen,
// AdherenceRow) so they can never drift out of step with each other or the
// frozen block. Pure layout keys (flex/gap/padding/width, no token) are
// correctly omitted -- there is nothing to unfreeze for them. Same pattern
// as AddCustomFoodScreen.js's buildLiveStyles (batch D). colors.success on
// the "on target" bar fill is theme-neutral factual state, not an ED-gated
// valence mapping (that care applies to NutritionTargetsScreen), so it
// converts mechanically like every other colour token here.
function buildLiveStyles(t) {
  return {
    safe: { backgroundColor: t.colors.background },
    cardFootnote: { ...t.type.caption, color: t.colors.textMuted },
    cardFootnoteLink: { color: t.colors.primary },
    proteinHeadline: { ...t.type.title, color: t.colors.textPrimary },
    emptyText: { color: t.colors.textMuted, fontSize: t.fontSize.sm },
    insightHeadline: { ...t.type.body, color: t.colors.textPrimary },
    insightBody: { ...t.type.bodySm, color: t.colors.textMuted },
    summaryValue: { ...t.type.title, color: t.colors.textPrimary },
    summaryCaption: { ...t.type.caption, color: t.colors.textMuted },
    summaryDelta: { fontSize: t.fontSize.sm, color: t.colors.textSecondary },
    barDay: { color: t.colors.textSecondary, fontSize: t.fontSize.sm },
    barTrack: { backgroundColor: t.colors.surface2 },
    barFill: { backgroundColor: t.colors.primary },
    barValue: { color: t.colors.textPrimary, fontSize: t.fontSize.sm },
    barOnTarget: { ...t.type.caption, color: t.colors.textMuted },
    adherenceLabel: { color: t.colors.textSecondary, fontSize: t.fontSize.sm },
    adherenceTrack: { backgroundColor: t.colors.surface2 },
    adherenceFill: { backgroundColor: t.colors.primary },
    adherenceValue: { color: t.colors.textPrimary, fontSize: t.fontSize.sm },
    nutrientLabel: { color: t.colors.textMuted, fontSize: t.fontSize.sm },
    nutrientValue: { color: t.colors.textPrimary, fontSize: t.fontSize.sm },
  };
}
