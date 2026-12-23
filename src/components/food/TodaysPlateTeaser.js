/**
 * TodaysPlateTeaser - a READ-ONLY example day shown to FREE users on the
 * Pro-locked Food diary screen (deep-audit Theme G, founder decision #6;
 * the monetisation research's highest-conviction conversion lever:
 * show-then-sell at the success moment).
 *
 * Deliberate free/Pro line: this is a PERMANENT, static preview built from
 * a fixed sample target (NOT the user's data - free users have no
 * nutrition target), with a fixed seed so it is stable. It exposes NO Pro
 * function: nothing is tappable, there is no swap, no log, no generate.
 * It only shows what a generated day looks like, so the upgrade ask lands
 * at the moment the value is visible. Once shipped this preview never goes
 * back behind the paywall (the Strava lesson).
 */
import { useMemo } from 'react';
import { View, StyleSheet } from 'react-native';
import Text from '../Text';
import { fontWeight, spacing, radius, fontFamily } from '../../styles/theme';
import useTheme from '../../hooks/useTheme';
import { energyUnitLabel, formatEnergy } from '../../lib/format';
import useAppStore from '../../store/useAppStore';
import { assembleDayPlan } from '../../lib/food/mealPlanAssembler';
import { mealSlotLabel } from '../../lib/food/mealSlots';
import { themedStyles } from '../../hooks/useThemedStyles';

// A representative omnivore day. Illustrative only; deterministic seed so
// every free user sees the same calm, sensible example.
const SAMPLE_TARGET = Object.freeze({ kcal: 2200, proteinG: 165, carbsG: 230, fatG: 65 });
const SAMPLE_BAND = Object.freeze({ kcalMin: 1980, kcalMax: 2420 });

export default function TodaysPlateTeaser() {
  // CP-10 theming batch (component sweep, 2026-07-10): live theme.
  const t = useTheme();
  const styles = themedStyles(buildStyles, t);
  // Energy DISPLAY unit (kcal | kj). Display-only: SAMPLE_TARGET and the
  // assembled plan totals stay kcal (the engine works in kcal); only the
  // rendered energy number + label convert.
  const energyUnit = useAppStore((s) => s.accessibility?.energyUnit ?? 'kcal');
  const day = useMemo(() => assembleDayPlan({
    target: SAMPLE_TARGET,
    band: SAMPLE_BAND,
    prefs: { mealsPerDay: 4, diet: 'omnivore' },
    seed: 7,
  }), []);

  if (!day || !day.slots?.length) return null;

  return (
    <View style={styles.card} accessibilityRole="summary" accessibilityLabel="Example meal plan day. Pro builds this around your own targets.">
      <Text style={styles.eyebrow}>A day on Pro</Text>
      <Text style={styles.title}>Your meals, sorted.</Text>
      <Text style={styles.sub}>
        Pro builds a day of real food to your own calories and macros, and lets
        you swap anything and log it in a tap. Here is what a day looks like.
      </Text>

      <View style={styles.plates} pointerEvents="none">
        {day.slots.map((slot) => (
          <View key={slot.slot} style={styles.plate}>
            <View style={styles.plateHead}>
              <Text style={styles.plateSlot}>{mealSlotLabel(slot.slot)}</Text>
              <Text style={styles.plateKcal}>{formatEnergy(slot.totals.kcal, energyUnit)} {energyUnitLabel(energyUnit)}</Text>
            </View>
            <Text style={styles.plateName} numberOfLines={1}>{slot.name}</Text>
          </View>
        ))}
        <View style={styles.totalRow}>
          <Text style={styles.totalText}>
            {`${formatEnergy(day.totals.kcal, energyUnit)} ${energyUnitLabel(energyUnit)} · P ${Math.round(day.totals.protein)} g · C ${Math.round(day.totals.carbs)} g · F ${Math.round(day.totals.fat)} g`}
          </Text>
        </View>
      </View>

      <Text style={styles.foot}>An example, not medical advice. Your plan is built around your numbers.</Text>
    </View>
  );
}

function buildStyles(t) {
  return StyleSheet.create({
    card: {
      borderRadius: radius.lg,
      borderWidth: 1,
      padding: spacing.lg,
      gap: spacing.xs,
      alignSelf: 'stretch',
      marginBottom: spacing.lg,
      backgroundColor: t.colors.surface,
      borderColor: t.colors.border,
    },
    eyebrow: { ...t.type.captionStrong, color: t.colors.primary },
    title: {
      fontSize: t.fontSize.lg,
      fontFamily: fontFamily.bold,
      fontWeight: fontWeight.bold,
      color: t.colors.textPrimary,
    },
    sub: { ...t.type.bodySm, marginBottom: spacing.sm, color: t.colors.textSecondary },
    plates: { gap: spacing.sm },
    plate: { borderRadius: radius.md, padding: spacing.sm, gap: 2, backgroundColor: t.colors.surface2 },
    plateHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    plateSlot: {
      fontSize: t.fontSize.xs,
      fontFamily: fontFamily.semibold,
      fontWeight: fontWeight.semibold,
      textTransform: 'uppercase',
      color: t.colors.textSecondary,
    },
    plateKcal: { fontSize: t.fontSize.xs, fontVariant: ['tabular-nums'], color: t.colors.textSecondary },
    plateName: {
      fontSize: t.fontSize.sm,
      fontFamily: fontFamily.semibold,
      fontWeight: fontWeight.semibold,
      color: t.colors.textPrimary,
    },
    totalRow: { paddingTop: spacing.xs, alignItems: 'flex-end' },
    totalText: { fontSize: t.fontSize.xs, fontVariant: ['tabular-nums'], color: t.colors.textSecondary },
    foot: { ...t.type.captionTight, marginTop: spacing.sm, color: t.colors.textMuted },
  });
}


