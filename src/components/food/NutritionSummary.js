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
import { useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Icon from '../Icon';
import Text from '../Text';
import DisplayFigure from '../DisplayFigure';
import Button from '../Button';
import { Ring, MacroBar } from '../Indicators';
import useAppStore from '../../store/useAppStore';
import { designRole } from '../../styles/designRole';
import useStackAtLargeText from '../../hooks/useStackAtLargeText';
import { redesignTokens } from '../../styles/theme';
import { energyUnitLabel, formatEnergy, spokenEnergy, toEnergy } from '../../lib/format';
import { formatCount, formatGrams, joinSep } from '../../lib/displayFormat';
import { TRACKER_LABEL, trackerOfRef } from '../../lib/food/trackerSync/sources';
import useDiaryGrouping from '../../hooks/useDiaryGrouping';
import useHideNumbers from '../../hooks/useHideNumbers';
import { HIDE_NUMBERS_COPY } from '../../lib/hideNumbers';

const pv = redesignTokens;
// A press whose finger travelled further sideways than this (dp) is a swipe.
const TAP_TRAVEL = 10;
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
/** The one line the withheld panel draws (F-257): no figure, no reason, no "Hidden". */
export const WITHHELD_SUMMARY_LINE = 'The day\'s numbers are set aside for now. Your food is listed below, ready when you want it.';

// Usability round one (F2-5, N-011, 2026-12-20): `lastRow` is the card's last row, the one door from "what is left"
// to "what to eat" (a NavRow the caller builds). It is drawn only in the two target forms (compact, full): never in the
// withheld panel (figures withheld: it returns above) and never in the totals-only panel (no targets, so nothing is left).
export default function NutritionSummary({ rollup, targets, planned, dayTypeLabel, onOpenBreakdown, onTargetPress, footer = null, lastRow = null, withheld = false }) {
  const [open, setOpen] = useState(false);
  // A sideways swipe over the summary changes the day (or, at a day with no neighbour, does nothing): it is never a tap
  // on the card under the finger.
  const downX = useRef(null);
  const tapOnly = (onTap) => ({
    onPressIn: (e) => { downX.current = e?.nativeEvent?.pageX ?? null; },
    onPress: (e) => {
      const upX = e?.nativeEvent?.pageX;
      if (downX.current != null && upX != null && Math.abs(upX - downX.current) > TAP_TRAVEL) return;
      onTap?.();
    },
  });
  const { grouped } = useDiaryGrouping();
  const stacked = useStackAtLargeText();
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
  const compact = loggedAnything && !open && !totalsOnly;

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
      macroRemainingText(eaten[m.key], goals[m.key]),
      plannedG[m.key] > 0 ? `+${formatGrams(formatCount(plannedG[m.key]))} planned` : null,
    ) : joinSep(
      formatGrams(formatCount(eaten[m.key])),
      plannedG[m.key] > 0 ? `+${formatGrams(formatCount(plannedG[m.key]))} planned` : null,
    ),
  }));
  if (notSent) macros.forEach((m) => Object.assign(m, { remaining: 'Not sent', full: 'Not sent' }));
  let fibre = fibreFigures(rollup?.fibre_g, targets?.fibreG);
  if (notSent && fibre && !fibre.value) fibre = { ...fibre, figures: 'Not sent' };
  const proteinPerKg = notSent ? null : proteinPerKgToday(eaten.protein, goals.protein, targets?.proteinGPerKg);
  const split = macroSplit(eaten);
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

  const targetAction = onTargetPress ? (
    <Button
      title="Nutrition targets"
      variant="secondary"
      size="sm"
      fullWidth={false}
      onPress={onTargetPress}
      accessibilityLabel={`Target ${spokenEnergy(kcalTarget, energyUnit)}. Open nutrition targets.`}
    />
  ) : null;

  if (totalsOnly) {
    const eatenFigure = formatEnergy(kcal, energyUnit);
    const unit = energyUnitLabel(energyUnit);
    const totalsSpeak = loggedAnything
      ? `Daily nutrition. ${spokenEnergy(kcal, energyUnit)} eaten. ${macros.map((m) => `${m.label} ${m.total}`).join('. ')}.${notSentLine ? ` ${notSentLine}.` : ''}`
      : 'Daily nutrition. Nothing logged yet.';
    return (
      <View style={styles.panel} testID="nutrition-summary-totals">
        <Pressable
          accessibilityRole={onOpenBreakdown && loggedAnything ? 'button' : 'text'}
          accessibilityLabel={totalsSpeak}
          accessibilityHint={onOpenBreakdown && loggedAnything ? (grouped ? 'Shows the day by meal' : "Shows the day's breakdown") : undefined}
          disabled={!(onOpenBreakdown && loggedAnything)}
          {...tapOnly(onOpenBreakdown)}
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
        </Pressable>
        {footer ? <View style={styles.footer}>{footer}</View> : null}
      </View>
    );
  }

  if (!compact) {
    return (
      <View style={styles.panel} testID="nutrition-summary-full">
        {dayTypeLabel ? <Label muted style={styles.dayType}>{dayTypeLabel}</Label> : null}
        <View style={styles.fullTop}>
          <Ring value={kcal} max={kcalTarget} size={70} startTick={!loggedAnything} />
          <View style={styles.fullCopy}>
            <DisplayFigure role="big" testID="summary-hero">{hero.value}</DisplayFigure>
            <Label role="label" style={styles.tight}>{`${hero.unit} ${hero.word}`}</Label>
            <Label muted style={styles.tight}>
              {loggedAnything ? joinSep(targetLine, plannedLine) : 'Nothing logged yet'}
            </Label>
          </View>
        </View>
        <View style={styles.fullRule}>
          {macros.map((m) => (
            <View key={m.key}>
              <MacroBar label={m.label} figures={loggedAnything ? m.full : joinSep(m.max > 0 ? `0 of ${formatGrams(formatCount(m.max))}` : formatGrams(formatCount(0)), plannedG[m.key] > 0 ? `+${formatGrams(formatCount(plannedG[m.key]))} planned` : null)} value={m.value} max={m.max} barless={!(m.max > 0)} />
              {m.key === 'protein' && proteinPerKg != null ? (
                <Label muted style={styles.tight} testID="summary-protein-per-kg">{`${proteinPerKg} g/kg bodyweight today`}</Label>
              ) : null}
            </View>
          ))}
          {fibre ? <MacroBar label="Fibre" figures={fibre.figures} value={fibre.value} max={fibre.max} /> : null}
          {notSentLine ? <Label muted style={styles.split}>{notSentLine}</Label> : null}
        </View>
        {split ? (
          <Label muted style={styles.split} testID="summary-macro-split" accessibilityLabel={`${split.p}% protein, ${split.c}% carbs, ${split.f}% fat of calories`}>
            {`${split.p}% protein · ${split.c}% carbs · ${split.f}% fat of calories`}
          </Label>
        ) : null}
        <View style={styles.fullActions}>
          {onOpenBreakdown && loggedAnything ? (
            <Button title={grouped ? 'By meal' : 'Breakdown'} variant="secondary" size="sm" fullWidth={false} onPress={onOpenBreakdown} accessibilityLabel={`Show the day's breakdown${grouped ? ' by meal' : ''}`} />
          ) : null}
          {targetAction}
          {loggedAnything ? (
            <Button title="Show less" variant="secondary" size="sm" fullWidth={false} onPress={() => setOpen(false)} accessibilityLabel="Show the short summary" />
          ) : null}
        </View>
        {footer ? <View style={styles.footer}>{footer}</View> : null}
        {lastRow ? <View style={styles.lastRow}>{lastRow}</View> : null}
      </View>
    );
  }

  return (
    <View style={styles.panel} testID="nutrition-summary-compact">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={speak}
        accessibilityHint="Opens the full summary"
        accessibilityState={{ expanded: false }}
        accessibilityLiveRegion="polite"
        {...tapOnly(() => setOpen(true))}
        style={styles.compactPress}
      >
        {dayTypeLabel ? <Label muted style={styles.dayType} testID="summary-day-type">{dayTypeLabel}</Label> : null}
        {/* The row is one button with its own spoken sentence: its figures are not stops of their own as well (heard
            twice on the emulator, 2026-12-24). */}
        <View style={styles.compactTop} importantForAccessibility="no-hide-descendants">
          <Ring value={kcal} max={kcalTarget} size={32} />
          <View style={styles.compactHero}>
            <DisplayFigure role="bigCompact" testID="summary-hero">{hero.value}</DisplayFigure>
            <Label role="label" muted style={styles.heroWord}>{`${hero.unit} ${hero.word}`}</Label>
          </View>
          <Icon name="chevron" role="inline" color={pv.color.muted} />
        </View>
        {plannedLine ? <Label muted style={styles.plannedCompact}>{plannedLine}</Label> : null}
        {stacked ? (
          <View testID="summary-macros-stacked">
            {macros.map((m) => <MacroBar key={m.key} label={m.label} figures={m.remaining} value={m.value} max={m.max} barless={!(m.max > 0)} />)}
          </View>
        ) : (
          <View style={styles.cells} testID="summary-macros-cells" importantForAccessibility="no-hide-descendants">
            {macros.map((m) => (
              <View key={m.key} style={styles.cell} accessible accessibilityLabel={`${m.label}, ${m.remaining}`}>
                <Label muted>{m.label}</Label>
                <Label role="valueSmall" style={styles.cellValue}>{m.remaining}</Label>
                {m.max > 0 ? <View style={styles.track}><View style={[styles.fill, { width: `${clamp01(m.value / m.max) * 100}%` }]} /></View> : null}
              </View>
            ))}
          </View>
        )}
        {notSentLine ? <Label muted style={styles.plannedCompact}>{notSentLine}</Label> : null}
      </Pressable>
      {footer ? <View style={styles.footer}>{footer}</View> : null}
      {lastRow ? <View style={styles.lastRow}>{lastRow}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { backgroundColor: pv.color.surface, borderRadius: pv.round.panel, borderWidth: pv.color.panelEdgeWidth, borderColor: pv.color.panelEdge, paddingHorizontal: pv.space.lg, paddingTop: pv.space.lg, paddingBottom: pv.space.md },
  // The card's last row sits under its own hairline and runs to the panel's bottom edge, as every panel's rows do.
  lastRow: { borderTopWidth: 1, borderTopColor: pv.color.lineInPanel, marginTop: pv.space.md, marginBottom: -pv.space.md },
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
