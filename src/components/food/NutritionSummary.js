/**
 * NutritionSummary: the Diary's day panel in the approved design (LOC-742
 * Step 7; ported from the preview kit's Nutrition.js, tag loc742-samples, and
 * built on the Step 2 parts Ring, MacroBar and DisplayFigure).
 *
 * With no target (coaching not set up, or no targets yet) it draws a TOTALS
 * form of the same panel (LOC-1119, D2): the ring with nothing to fill, the
 * calories eaten, and the three macro totals as plain figures. The Diary no
 * longer draws the legacy `MacroRings` card in any state.
 *
 * Two forms of one panel:
 *  - FULL (nothing logged yet, or opened by a tap on the compact form): the
 *    ring (with its start tick while nothing is logged, S5), the hero figure
 *    and three labelled macro bars;
 *  - COMPACT (once anything is logged, S4): the ring, the calories remaining,
 *    and the protein, carbs and fat remaining as NUMBERS, each with its label
 *    and a thin bar (owner requirement 1: the numbers stay visible on a full
 *    diary). At large text (1.3x and over) the three cells stack as labelled
 *    rows so nothing collides (S2).
 *
 * Nothing the live card shows is dropped (review of 56841bb64): the full panel
 * keeps the planned grams of each macro, the Fibre bar with its "more is fine"
 * rule (a "to go" readout while under, never an "over"), the protein "g/kg
 * bodyweight today" line and the macro split in words. The compact form keeps
 * the planned kcal.
 *
 * WITHHELD (`withheld`, s2 / F-257, owner answer 11 Dec 2026): under the
 * wider safety chain (calm, a positive SCOFF score, an open flag, a failed
 * read; safetyState.withholdsFiguresWiderChain, decided by the Diary) the
 * panel draws no ring, no calorie or macro figure, no breakdown door and no
 * footer: one quiet line in their place, which names no reason and never says
 * "Hidden". This supersedes D75 for those states only.
 *
 * Presentational and read-only. It does the one subtraction `MacroRings`
 * already does (target less eaten) and nothing else: no target is derived,
 * floored, raised or lowered here, and nothing is gated by calm mode or an
 * open ED flag beyond the `withheld` form above. The energy unit setting (kcal or kJ)
 * is honoured as `MacroRings` honours it.
 */
import { useCallback, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Icon from '../Icon';
import Text from '../Text';
import DisplayFigure from '../DisplayFigure';
import Button from '../Button';
import { Ring } from '../Indicators';
import useAppStore from '../../store/useAppStore';
import { designRole } from '../../styles/designRole';
import { motion, redesignTokens } from '../../styles/theme';
import { energyUnitLabel, formatEnergy, spokenEnergy, toEnergy } from '../../lib/format';
import { formatCount, formatGrams, joinSep } from '../../lib/displayFormat';
import { TRACKER_LABEL, trackerOfRef } from '../../lib/food/trackerSync/sources';
import useHideNumbers from '../../hooks/useHideNumbers';
import { HIDE_NUMBERS_COPY } from '../../lib/hideNumbers';

const pv = redesignTokens;
const clamp01 = (v) => Math.min(1, Math.max(0, v));

function Label({ role = 'detail', muted, style, children, ...rest }) {
  const r = designRole(role, muted ? pv.color.muted : pv.color.ink);
  return <Text maxFontSizeMultiplier={r.maxFontSizeMultiplier} style={[r.style, style]} {...rest}>{children}</Text>;
}

/**
 * The remaining figure of one macro: "166 g to go", or "12 g over" past the
 * target. Factual and neutral, as `MacroRings` words it ("to go" / "over") and
 * as the approved frames word it (LOC-977, N1: "101 g to go", never "left").
 * @param {number} eaten
 * @param {number} target
 */
export function macroRemainingText(eaten, target) {
  const left = Math.round(target - eaten);
  return left >= 0 ? `${formatGrams(formatCount(left))} to go` : `${formatGrams(formatCount(-left))} over`;
}

/**
 * The calories remaining as one display figure and its word ("1,230 kcal",
 * "remaining"; "120 kcal", "over"; the approved frames read "kcal remaining", LOC-977, N1). Past the target the figure is the amount over,
 * in the same neutral ink (never an alarm colour).
 * @param {number} eaten
 * @param {number} target
 * @param {'kcal'|'kj'} unit
 */
export function kcalRemaining(eaten, target, unit = 'kcal') {
  const left = Math.round(target - eaten);
  const over = left < 0;
  return {
    over,
    figure: `${formatEnergy(Math.abs(left), unit)} ${energyUnitLabel(unit)}`,
    // The number alone and its unit, drawn by BOTH panels: the number large and bold, the unit with the word
    // beside or beneath it in the regular label ("2,100" then "kcal remaining"), as the approved Diary does
    // (LOC-1018, N6: the compact panel had set the unit in the bold figure, "1,025 kcal").
    value: formatEnergy(Math.abs(left), unit),
    unit: energyUnitLabel(unit),
    word: over ? 'over' : 'remaining',
    spoken: `${spokenEnergy(Math.abs(left), unit)} ${over ? 'over' : 'remaining'}`,
  };
}

/**
 * The Fibre bar: a "more is fine" macro, so it reads "to go" while under its
 * target and never says "over" (as `MacroRings` never has). Shown when there is
 * a fibre target or some fibre logged; null otherwise.
 * @param {number|undefined} eatenG
 * @param {number|null|undefined} targetG
 */
export function fibreFigures(eatenG, targetG) {
  const eaten = Math.round(eatenG ?? 0);
  const target = targetG ?? null;
  if (target == null && eaten <= 0) return null;
  if (target == null || target <= 0) return { figures: formatGrams(formatCount(eaten)), value: eaten, max: 0 };
  const toGo = Math.round(target - eaten);
  return {
    figures: joinSep(`${formatGrams(formatCount(eaten))} of ${formatGrams(formatCount(target))}`, toGo > 0 ? `${formatGrams(formatCount(toGo))} to go` : null),
    value: eaten,
    max: target,
  };
}

/** The tracker whose food came as calories only, by name; `notSent` when nothing else that day has any macros. */
export function macrosNotSent(rollup) {
  const from = TRACKER_LABEL[trackerOfRef(rollup?.calories_only_ref)];
  const grams = [rollup?.protein_g, rollup?.carbs_g, rollup?.fat_g].map((v) => Math.round(v ?? 0));
  return { from, notSent: !!from && grams.every((g) => !g) };
}

/**
 * Protein eaten per kilo of bodyweight, the way `MacroRings` derives it: the
 * bodyweight is back-calculated from the target's own g/kg ratio. Null when
 * the ratio is missing.
 */
export function proteinPerKgToday(eatenProteinG, proteinTargetG, gPerKg) {
  const weightKg = gPerKg > 0 && proteinTargetG > 0 ? proteinTargetG / gPerKg : null;
  return weightKg > 0 ? Math.round((eatenProteinG / weightKg) * 10) / 10 : null;
}

/** Share of the day's energy from protein, carbs and fat (Atwater 4, 4, 9); null when nothing is logged. */
export function macroSplit({ protein, carbs, fat }) {
  const total = protein * 4 + carbs * 4 + fat * 9;
  if (total <= 0) return null;
  return {
    p: Math.round((protein * 4 / total) * 100),
    c: Math.round((carbs * 4 / total) * 100),
    f: Math.round((fat * 9 / total) * 100),
  };
}

/**
 * @param {{
 *   rollup: any, targets?: any, planned?: any, dayTypeLabel?: string|null,
 *   onOpenBreakdown?: () => void, onTargetPress?: () => void, footer?: any, lastRow?: any,
 * }} props `targets` null or absent draws the totals form: with no target
 *   there is nothing to be remaining of, so the figures are what was eaten.
 */
// As BottomSheet reads it: the system's reduce-motion setting, false where the hook is not there.
const useSystemReducedMotion = typeof useReducedMotion === 'function' ? useReducedMotion : () => false;

/** The one line the withheld panel draws (F-257): no figure, no reason, no "Hidden". */
export const WITHHELD_SUMMARY_LINE = 'The day\'s numbers are set aside for now. Your food is listed below, ready when you want it.';

// Usability round one (F2-5, N-011, 2026-12-20): `lastRow` is the card's last row, the one door from "what is left"
// to "what to eat" (a NavRow the caller builds). It is drawn only in the two target forms (compact, full): never in the
// withheld panel (figures withheld: it returns above) and never in the totals-only panel (no targets, so nothing is left).
export default function NutritionSummary({ rollup, targets, planned, dayTypeLabel, onTargetPress, pagesGesture, footer = null, lastRow = null, withheld = false }) {
  // The card's two pages (founder, 26 Dec 2026): what is left, then eaten of target. `page` lights the dot; `pageW` is one page's width.
  const [page, setPage] = useState(0);
  const [pageW, setPageW] = useState(0);
  // The two pages sit side by side in a strip that slides; `slide` is the strip's offset.
  const slide = useSharedValue(0);
  const reduceMotion = useSystemReducedMotion();
  const pageWRef = useRef(0);
  pageWRef.current = pageW;
  const goToPage = useCallback((to) => {
    setPage(to);
    const x = -to * pageWRef.current;
    // Reduce motion: the page changes in place, no slide.
    slide.value = reduceMotion ? x : withTiming(x, { duration: motion.state, easing: Easing.bezier(...motion.easeStandard) });
  }, [slide, reduceMotion]);
  const stripSlide = useAnimatedStyle(() => ({ transform: [{ translateX: slide.value }] }));
  // The card's own sideways swipe. A screen whose sideways swipe covers this card passes the gesture in (`pagesGesture`)
  // and waits for it, so a swipe on the card turns the page and nothing else. A drag that starts up or down is the page's scroll.
  const ownSwipe = useMemo(() => Gesture.Pan(), []);
  const pagesSwipe = useMemo(() => (pagesGesture || ownSwipe)
    .activeOffsetX([-12, 12])
    .failOffsetY([-12, 12])
    .runOnJS(true)
    .onEnd((e) => { if (e.translationX < -24) goToPage(1); else if (e.translationX > 24) goToPage(0); }), [pagesGesture, ownSwipe, goToPage]);
  const energyUnit = useAppStore((s) => s.accessibility?.energyUnit ?? 'kcal');

  // "Hide numbers" draws the same bare panel with its own words, and keeps what the panel opens. A withhold always wins.
  const hidden = useHideNumbers();
  if (hidden && !withheld) {
    return (
      <View style={styles.panel} testID="nutrition-summary-hidden">
        <View accessible accessibilityLabel={`Daily nutrition. ${HIDE_NUMBERS_COPY.line}`}>
          <Label role="label">Daily nutrition</Label>
          <Label muted style={styles.withheldLine}>{HIDE_NUMBERS_COPY.line}</Label>
        </View>
        {onTargetPress ? <Button title="Nutrition targets" variant="secondary" size="sm" fullWidth={false} onPress={onTargetPress} /> : null}
        {footer ? <View style={styles.footer}>{footer}</View> : null}
        {lastRow && targets ? <View style={styles.lastRow}>{lastRow}</View> : null}
      </View>
    );
  }

  if (withheld) {
    return (
      <View style={styles.panel} testID="nutrition-summary-withheld" accessible accessibilityLabel={`Daily nutrition. ${WITHHELD_SUMMARY_LINE}`}>
        <Label role="label">Daily nutrition</Label>
        <Label muted style={styles.withheldLine}>{WITHHELD_SUMMARY_LINE}</Label>
      </View>
    );
  }

  const kcal = Math.round(rollup?.kcal_total ?? 0);
  const eaten = {
    protein: Math.round(rollup?.protein_g ?? 0),
    carbs: Math.round(rollup?.carbs_g ?? 0),
    fat: Math.round(rollup?.fat_g ?? 0),
  };
  const plannedKcal = Math.round(planned?.kcal ?? 0);
  const plannedG = {
    protein: Math.round(planned?.protein_g ?? 0),
    carbs: Math.round(planned?.carbs_g ?? 0),
    fat: Math.round(planned?.fat_g ?? 0),
  };
  const kcalTarget = targets?.targetKcal ?? 0;
  const goals = { protein: targets?.proteinG ?? 0, carbs: targets?.carbsG ?? 0, fat: targets?.fatG ?? 0 };
  const totalsOnly = !targets;
  const loggedAnything = kcal > 0 || eaten.protein > 0 || eaten.carbs > 0 || eaten.fat > 0;
  // Tracker food that came as calories only. With no macros at all the stored 0 g is unknown: no figure is
  // drawn or said for it. With macros from other food too, those are shown and one line says what is missing.
  const { from: noMacrosFrom, notSent } = macrosNotSent(rollup);
  let notSentLine = null;
  if (notSent) notSentLine = `Protein, carbs and fat not sent by ${noMacrosFrom}`;
  else if (noMacrosFrom) notSentLine = `Plus food from ${noMacrosFrom} with no macros`;
  // An empty day is the same two pages as a day with food (founder, 26 Dec 2026): one card, whatever the day holds.

  const hero = kcalRemaining(kcal, kcalTarget, energyUnit);
  const macros = [
    { key: 'protein', label: 'Protein' },
    { key: 'carbs', label: 'Carbs' },
    { key: 'fat', label: 'Fat' },
  ].map((m) => ({
    ...m,
    value: eaten[m.key],
    max: goals[m.key],
    total: notSent ? 'Not sent' : formatGrams(formatCount(eaten[m.key])),
    // F4-1c (2026-12-20): a macro with no target (a person's own targets set calories and protein only) shows what was
    // eaten and nothing to aim at: no "of 0 g", no "over". A coached person always has all three targets, so nothing changes for them.
    remaining: goals[m.key] > 0 ? macroRemainingText(eaten[m.key], goals[m.key]) : formatGrams(formatCount(eaten[m.key])),
    full: goals[m.key] > 0 ? joinSep(
      `${formatGrams(formatCount(eaten[m.key]))} of ${formatGrams(formatCount(goals[m.key]))}`,
      plannedG[m.key] > 0 ? `+${formatGrams(formatCount(plannedG[m.key]))} planned` : null,
    ) : joinSep(
      formatGrams(formatCount(eaten[m.key])),
      plannedG[m.key] > 0 ? `+${formatGrams(formatCount(plannedG[m.key]))} planned` : null,
    ),
  }));
  if (notSent) macros.forEach((m) => Object.assign(m, { remaining: 'Not sent', full: 'Not sent' }));
  // The approved full panel reads "eaten of target" ("1,625 of 2,650 kcal"; sampleWorld.js:506).
  const targetLine = `${formatCount(toEnergy(kcal, energyUnit))} of ${formatCount(toEnergy(kcalTarget, energyUnit))} ${energyUnitLabel(energyUnit)}`;
  const plannedLine = plannedKcal > 0 ? `+${formatCount(toEnergy(plannedKcal, energyUnit))} ${energyUnitLabel(energyUnit)} planned` : null;
  // The planned kcal is drawn on the compact form, so it is spoken too (as
  // MacroRings says it).
  const speak = [
    // D252: the day's own name ("Training day", "Rest day", "Higher-calorie day") is drawn on the compact form too,
    // so it is spoken with it. It is the reason today's figure differs from yesterday's.
    dayTypeLabel ? `${dayTypeLabel}.` : null,
    `Daily nutrition. ${hero.spoken}.`,
    `${macros.map((m) => `${m.label} ${m.remaining}`).join('. ')}.`,
    plannedKcal > 0 ? `${spokenEnergy(plannedKcal, energyUnit)} planned but not yet confirmed eaten.` : null,
    notSentLine ? `${notSentLine}.` : null,
  ].filter(Boolean).join(' ');

  const speakEaten = `Daily nutrition. ${targetLine}. ${macros.map((m) => `${m.label} ${m.full}`).join('. ')}.${plannedKcal > 0 ? ` ${spokenEnergy(plannedKcal, energyUnit)} planned but not yet confirmed eaten.` : ''}${notSentLine ? ` ${notSentLine}.` : ''}`;

  if (totalsOnly) {
    const eatenFigure = formatEnergy(kcal, energyUnit);
    const unit = energyUnitLabel(energyUnit);
    const totalsSpeak = loggedAnything
      ? `Daily nutrition. ${spokenEnergy(kcal, energyUnit)} eaten. ${macros.map((m) => `${m.label} ${m.total}`).join('. ')}.${notSentLine ? ` ${notSentLine}.` : ''}`
      : 'Daily nutrition. Nothing logged yet.';
    return (
      <View style={styles.panel} testID="nutrition-summary-totals">
        <View
          accessible
          accessibilityRole="text"
          accessibilityLabel={totalsSpeak}
          style={styles.compactPress}
        >
          <View style={styles.fullTop} importantForAccessibility="no-hide-descendants">
            <Ring value={0} max={0} size={loggedAnything ? 32 : 70} startTick={!loggedAnything} />
            <View style={styles.fullCopy}>
              <DisplayFigure role={loggedAnything ? 'bigCompact' : 'big'} testID="summary-hero">{eatenFigure}</DisplayFigure>
              <Label role="label" muted style={styles.tight}>{loggedAnything ? `${unit} eaten` : `${unit} · nothing logged yet`}</Label>
            </View>
          </View>
          <View style={styles.cells} testID="summary-totals-cells" importantForAccessibility="no-hide-descendants">
            {macros.map((m) => (
              <View key={m.key} style={styles.cell} accessible accessibilityLabel={`${m.label}, ${m.total}`}>
                <Label muted>{m.label}</Label>
                <Label role="valueSmall" style={styles.cellValue}>{m.total}</Label>
              </View>
            ))}
          </View>
          {notSentLine ? <Label muted style={styles.plannedCompact}>{notSentLine}</Label> : null}
        </View>
        {footer ? <View style={styles.footer}>{footer}</View> : null}
      </View>
    );
  }

  // Founder ruling, 26 Dec 2026: no minimised and opened card, and no "Show less" or "By meal" buttons. The card is two
  // pages you swipe between, as Cronometer's day summary is: what is left, then eaten of target. One figure per line on
  // each; the percentage split and fibre (not a macro) are gone. There is no third page: fibre is the only other day total held.
  const pageStyle = pageW ? { width: pageW } : styles.pageUnmeasured;
  const ringSize = pageW ? Math.min(104, Math.floor((pageW - 2 * pv.space.md) / 3)) : 88;
  const leftOf = (eatenN, targetN, fmt) => {
    const left = Math.round(targetN - eatenN);
    return left >= 0 ? fmt(left) : `${fmt(-left)} over`;
  };
  const grams = (n) => formatGrams(formatCount(n));
  // Which macro an arc or bar is: protein teal, carbs blue, fat violet, the same on the Eaten ring and the bars. Amber is
  // the calories alone: the Remaining ring and the Calories bar match across the two pages (founder, 26 Dec 2026).
  const macroColor = { protein: pv.color.proteinGraphic, carbs: pv.color.carbGraphic, fat: pv.color.fatGraphic };
  // The Eaten ring's arc by where the energy came from (4, 4 and 9 kcal a gram); one amber arc when the macros were not sent.
  const macroKcal = macros.map((m) => ({ color: macroColor[m.key], kcal: Math.max(0, Number(eaten[m.key]) || 0) * (m.key === 'fat' ? 9 : 4) }));
  const macroKcalSum = macroKcal.reduce((n, m) => n + m.kcal, 0);
  const eatenSplit = !notSent && macroKcalSum > 0 ? macroKcal.map((m) => ({ color: m.color, share: m.kcal / macroKcalSum })) : undefined;
  const targetRows = [
    {
      key: 'energy', label: energyUnit === 'kj' ? 'Energy' : 'Calories', value: kcal, max: kcalTarget,
      of: kcalTarget > 0 ? `${formatEnergy(kcal, energyUnit)} / ${formatEnergy(kcalTarget, energyUnit)} ${hero.unit}` : `${formatEnergy(kcal, energyUnit)} ${hero.unit}`,
      left: kcalTarget > 0 ? `${hero.value} ${hero.unit}${hero.over ? ' over' : ''}` : null,
    },
    ...macros.map((m) => ({
      key: m.key, label: m.label, value: m.value, max: m.max, color: macroColor[m.key],
      of: notSent ? 'Not sent' : (m.max > 0 ? `${formatCount(m.value)} / ${grams(m.max)}` : grams(m.value)),
      left: !notSent && m.max > 0 ? leftOf(m.value, m.max, grams) : null,
    })),
  ];
  return (
    <View style={styles.panel} testID="nutrition-summary-compact">
      {dayTypeLabel ? <Label muted style={styles.dayType} testID="summary-day-type">{dayTypeLabel}</Label> : null}
      <View style={styles.pages} onLayout={(e) => setPageW(e.nativeEvent.layout.width)}>
        <GestureDetector gesture={pagesSwipe}>
        <Animated.View
          style={[styles.strip, stripSlide]}
          testID="summary-pages"
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel={page === 0 ? speak : speakEaten}
          accessibilityHint="Swipe for the other figures"
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
          onAccessibilityAction={(e) => goToPage(e.nativeEvent.actionName === 'increment' ? 1 : 0)}
        >
          {/* Page one, as Cronometer's energy summary: the day's energy as three rings. */}
          <View style={[pageStyle, styles.ringsPage]} testID="summary-page-energy" importantForAccessibility="no-hide-descendants">
            <View style={styles.targetHead}>
              <Label muted>Energy summary</Label>
              <Label muted>Target</Label>
            </View>
            <View style={styles.rings}>
            {[
              { key: 'eaten', word: 'Eaten', figure: formatEnergy(kcal, energyUnit), value: kcal, max: kcalTarget, segments: eatenSplit },
              // The target is the whole ring, in the quiet text tone: it is the full amount the other two are measured against.
              { key: 'target', word: 'Target', figure: formatEnergy(kcalTarget, energyUnit), value: kcalTarget > 0 ? 1 : 0, max: 1, color: pv.color.muted },
              // The same amber fill as the Calories bar on the next page: eaten so far, the gap is what remains.
              { key: 'left', word: hero.over ? 'Over' : 'Remaining', figure: hero.value, value: kcal, max: kcalTarget },
            ].map((r) => (
              <View key={r.key} style={styles.ringCol}>
                <View style={{ width: ringSize, height: ringSize }}>
                  <Ring value={r.value} max={r.max} size={ringSize} segments={r.segments} color={r.color} stroke={RING_STROKE} />
                  <View style={styles.ringCentre}>
                    <Label role="valueSmall" testID={r.key === 'left' ? 'summary-hero' : undefined}>{r.figure}</Label>
                    <Label muted>{hero.unit}</Label>
                  </View>
                </View>
                <Label role="label" style={styles.ringWord}>{r.word}</Label>
              </View>
            ))}
            </View>
          </View>
          {/* Page two, as Cronometer's targets: eaten / target beside the name, what is left at the end, a bar beneath. */}
          <View style={[pageStyle, styles.targetsPage]} testID="summary-page-targets" importantForAccessibility="no-hide-descendants">
            <View style={styles.targetHead}>
              <Label muted>Targets</Label>
              <Label muted>Remaining</Label>
            </View>
            {targetRows.map((r) => (
              <View key={r.key} style={styles.targetRow}>
                <View style={styles.targetLine}>
                  <Label role="valueSmall" style={styles.targetName}>
                    {r.label}
                    <Label role="detail">{`  ${r.of}`}</Label>
                  </Label>
                  {r.left ? <Label role="valueSmall">{r.left}</Label> : null}
                </View>
                {r.max > 0 ? <View style={[styles.track, styles.targetTrack]}><View style={[styles.fill, { width: `${clamp01(r.value / r.max) * 100}%` }, r.color ? { backgroundColor: r.color } : null]} /></View> : null}
              </View>
            ))}
            {plannedLine ? <Label muted style={styles.plannedCompact}>{plannedLine}</Label> : null}
          </View>
        </Animated.View>
        </GestureDetector>
      </View>
      {notSentLine ? <Label muted style={styles.plannedCompact}>{notSentLine}</Label> : null}
      {/* Where you are and that it swipes (founder, 26 Dec 2026): an arrow either side of the dots, each a real control. */}
      <View style={styles.dots}>
        <Pressable accessibilityRole="button" accessibilityLabel="Previous page, energy summary" accessibilityState={{ disabled: page === 0 }} disabled={page === 0} hitSlop={pv.space.md} onPress={() => goToPage(0)} style={page === 0 ? styles.arrowOff : null} testID="summary-page-back">
          <Icon name="chevron-back" role="inline" color={pv.color.muted} />
        </Pressable>
        <View style={[styles.dot, page === 0 ? styles.dotOn : null]} />
        <View style={[styles.dot, page === 1 ? styles.dotOn : null]} />
        <Pressable accessibilityRole="button" accessibilityLabel="Next page, targets" accessibilityState={{ disabled: page === 1 }} disabled={page === 1} hitSlop={pv.space.md} onPress={() => goToPage(1)} style={page === 1 ? styles.arrowOff : null} testID="summary-page-next">
          <Icon name="chevron" role="inline" color={pv.color.muted} />
        </Pressable>
      </View>
      {footer ? <View style={styles.footer}>{footer}</View> : null}
      {lastRow ? <View style={styles.lastRow}>{lastRow}</View> : null}
    </View>
  );
}

// The three rings' line, a little finer than the bars on the next page (Cronometer's is about 7 points to an 8.5 point bar).
const RING_STROKE = 2.7;

const styles = StyleSheet.create({
  panel: { backgroundColor: pv.color.surface, borderRadius: pv.round.panel, borderWidth: pv.color.panelEdgeWidth, borderColor: pv.color.panelEdge, paddingHorizontal: pv.space.lg, paddingTop: pv.space.lg, paddingBottom: pv.space.md },
  // The card's last row sits under its own hairline and runs to the panel's bottom edge, as every panel's rows do.
  lastRow: { borderTopWidth: 1, borderTopColor: pv.color.lineInPanel, marginTop: pv.space.md, marginBottom: -pv.space.md },
  pageUnmeasured: { width: '100%' },
  pages: { overflow: 'hidden' },
  strip: { flexDirection: 'row' },
  ringsPage: { justifyContent: 'space-between' },
  targetsPage: { justifyContent: 'space-between' },
  rings: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: pv.space.sm },
  ringCol: { alignItems: 'center' },
  ringCentre: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
  ringWord: { marginTop: pv.space.xs },
  targetHead: { flexDirection: 'row', justifyContent: 'space-between' },
  targetRow: { marginTop: pv.space.xs },
  targetTrack: { height: pv.space.sm, borderRadius: pv.space.sm, marginTop: pv.space.xxs },
  targetLine: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: pv.space.md },
  targetName: { flex: 1, minWidth: 0 },
  dots: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: pv.space.md, marginTop: pv.space.md },
  arrowOff: { opacity: 0.35 },
  dot: { width: pv.space.sm, height: pv.space.sm, borderRadius: pv.space.sm, backgroundColor: pv.color.track },
  dotOn: { backgroundColor: pv.color.ink },
  dayType: { marginBottom: 6 },
  fullTop: { flexDirection: 'row', alignItems: 'center', gap: pv.space.panel, paddingBottom: pv.space.md },
  fullCopy: { flex: 1, minWidth: 0 },
  fullRule: { borderTopWidth: 1, borderTopColor: pv.color.lineInPanel, paddingTop: 2 },
  fullActions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 8, marginTop: 4 },
  footer: { marginTop: 6, alignItems: 'flex-start' },
  tight: { marginTop: 2 },
  withheldLine: { marginTop: 4, marginBottom: 4 },
  split: { marginTop: 8 },
  plannedCompact: { marginTop: 6 },
  compactPress: { minHeight: 48 },
  compactTop: { flexDirection: 'row', alignItems: 'center', gap: pv.space.snug },
  compactHero: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 6, minWidth: 0 },
  heroWord: { flexShrink: 1 },
  cells: { flexDirection: 'row', gap: 12, marginTop: pv.space.snug },
  cell: { flex: 1, minWidth: 0 },
  cellValue: { marginTop: 1 },
  track: { height: 4, backgroundColor: pv.color.track, borderRadius: 2, overflow: 'hidden', marginTop: pv.space.fine },
  fill: { height: '100%', backgroundColor: pv.color.amberGraphic },
});
