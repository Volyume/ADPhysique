/**
 * PinnedDaySummary: the day's two figures in one line at the top of the diary, once the summary card has scrolled away
 * (founder instruction 26 Dec 2026: close the gap to Cronometer, whose summary stays put). The words and formats are
 * NutritionSummary's own, and so is the withhold: while the panel shows no figures there is no bar at all. A tap goes
 * back to the top.
 *
 * The page tells it where the panel ends and how far it has scrolled through the ref, so a scroll redraws this line only,
 * never the diary under it.
 */
import { forwardRef, useImperativeHandle, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Press from '../Press';
import Type from '../Type';
import useAppStore from '../../store/useAppStore';
import useTheme from '../../hooks/useTheme';
import useHideNumbers from '../../hooks/useHideNumbers';
import { energyUnitLabel, formatEnergy, spokenEnergy } from '../../lib/format';
import { formatCount, formatGrams } from '../../lib/displayFormat';
import { kcalRemaining, macroRemainingText, macrosNotSent } from './NutritionSummary';
import { redesignTokens } from '../../styles/theme';

const pv = redesignTokens;

/** The two figures as the panel words them, or null when the panel has none to show. */
export function pinnedFigures({ rollup, targets, energyUnit = 'kcal' }) {
  const kcal = Math.round(rollup?.kcal_total ?? 0);
  const protein = Math.round(rollup?.protein_g ?? 0);
  if (!targets && !(kcal > 0)) return null;
  const hero = targets ? kcalRemaining(kcal, targets.targetKcal ?? 0, energyUnit) : {
    value: formatEnergy(kcal, energyUnit), unit: energyUnitLabel(energyUnit), word: 'eaten', spoken: `${spokenEnergy(kcal, energyUnit)} eaten`,
  };
  const goal = targets?.proteinG ?? 0;
  let proteinText = goal > 0 ? macroRemainingText(protein, goal) : formatGrams(formatCount(protein));
  if (macrosNotSent(rollup).notSent) proteinText = 'Not sent';
  return { energy: `${hero.value} ${hero.unit} ${hero.word}`, protein: `Protein ${proteinText}`, spoken: `${hero.spoken}. Protein ${proteinText}.` };
}

const PinnedDaySummary = forwardRef(function PinnedDaySummary({ rollup, targets, withheld = false, ready = true, onPress }, ref) {
  const t = useTheme();
  const hidden = useHideNumbers();
  const energyUnit = useAppStore((s) => s.accessibility?.energyUnit ?? 'kcal');
  const [past, setPast] = useState(false);
  const end = useRef(Infinity);
  const y = useRef(0);
  const check = () => setPast(y.current >= end.current);
  useImperativeHandle(ref, () => ({
    setEnd: (v) => { end.current = v; check(); },
    setScroll: (v) => { y.current = v; check(); },
  }));
  const figures = withheld || hidden || !ready ? null : pinnedFigures({ rollup, targets, energyUnit });
  if (!past || !figures) return null;
  return (
    <View style={[styles.bar, { backgroundColor: t.colors.background, borderBottomColor: t.colors.borderSubtle }]}>
      <Press
        onPress={onPress}
        label={figures.spoken}
        accessibilityHint="Goes back to the top of the day"
        style={[styles.line, { paddingHorizontal: t.screenPadding }]}
        testID="pinned-day-summary"
      >
        <Type role="labelStrong" numberOfLines={1} style={styles.energy}>{figures.energy}</Type>
        <Type role="label" numberOfLines={1} style={styles.protein}>{figures.protein}</Type>
      </Press>
    </View>
  );
});

export default PinnedDaySummary;

const styles = StyleSheet.create({
  bar: { position: 'absolute', top: 0, left: 0, right: 0, borderBottomWidth: StyleSheet.hairlineWidth },
  line: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', columnGap: pv.space.md, minHeight: pv.hit.min },
  energy: { flexShrink: 1, fontVariant: ['tabular-nums'] },
  protein: { flexShrink: 1, textAlign: 'right', fontVariant: ['tabular-nums'] },
});
