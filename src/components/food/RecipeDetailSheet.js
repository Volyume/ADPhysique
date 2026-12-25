import { View, StyleSheet, ActivityIndicator } from 'react-native';
import Text from '../Text';
import { colors, fontSize, fontWeight, spacing, fontFamily } from '../../styles/theme';
import useTheme from '../../hooks/useTheme';
import BottomSheet from '../BottomSheet';
import Button from '../Button';
import SectionLabel from '../SectionLabel';
import MethodSteps from './MethodSteps';
import { splitRecipeNotes } from '../../lib/food/recipeMethod';
import { energyUnitLabel, joinDot, formatEnergy } from '../../lib/format';
import { perServingTotals } from '../../lib/food/macros';
import { plural, formatGrams } from '../../lib/displayFormat';
import useHideNumbers from '../../hooks/useHideNumbers';
import { shown } from '../../lib/hideNumbers';

/**
 * RecipeDetailSheet — Campaign 24 Wave B (docs/whole-app-coherence-
 * campaign-24-2026-08-17/WAVE-B-FINDINGS.md, MyRecipesScreen.js IA_DEFECT
 * finding).
 *
 * The read-only "view contents" equivalent of SavedMealDetailSheet
 * (../food/SavedMealDetailSheet.js, L05-MM1 design audit 2026-07-09,
 * decision D6) for MyRecipesScreen, so the two "saved food collection"
 * screens DiaryScreen presents as parallel options (DiaryScreen.js:1673-1710,
 * "Use a saved meal from your diary, or a recipe you built") offer equal
 * inspect capability. Same contract as its sibling: a LIGHTWEIGHT READ-ONLY
 * peek, opened from an explicit info-circle "View" affordance on the row.
 * Tapping the row itself still opens the servings-picker log flow
 * unchanged; this sheet never lets an ingredient be added, removed, or
 * edited, never writes anything, and never changes how logging
 * (MyRecipesScreen's servings picker) or editing (RecipeBuilder) work.
 *
 * Unlike a saved meal, a recipe's ingredients only store food_ref +
 * quantity_g (no macro snapshot), and MyRecipesScreen's row list only
 * carries the resolved WHOLE-recipe total (listRecipesWithTotals), not a
 * per-ingredient breakdown — so opening this sheet needs one extra,
 * read-only fetch (getRecipeWithIngredients + resolveFoodRef per
 * ingredient, done by the caller), unlike SavedMealDetailSheet which reuses
 * the already-loaded row. `items` arrives pre-resolved; this component does
 * no I/O of its own.
 *
 * A recipe with a method (the steps kept at the end of its notes,
 * recipeMethod.js) lists it under the ingredients. The sheet scrolls as one
 * (BottomSheet `scroll`), so a long method is reachable at any text size.
 *
 * D230 R15 and R16: the title carries the header role, and the failed-read
 * line is a full sentence (it used to read "Couldn't load ...").
 *
 * Adherence-neutral (CLAUDE.md ED-safety): plain numbers, no colour-coded
 * good/bad framing, no target comparison — matching SavedMealDetailSheet's
 * existing treatment.
 *
 * Props:
 *   visible    show / hide
 *   recipe     { name, totals: { kcal, protein, carbs, fat }, total_servings, notes } | null
 *   items      [{ food_ref, name, quantityG, kcal }] | null while loading/unset
 *   loading    true while the ingredient read is in flight
 *   loadError  true if the ingredient read failed (totals above still show)
 *   energyUnit 'kcal' | 'kj' display unit
 *   onClose    () => void
 */
export default function RecipeDetailSheet({
  visible, recipe, items, loading, loadError, energyUnit = 'kcal', onClose,
}) {
  // CP-10 theming batch (component sweep, 2026-07-10) convention, matched.
  const t = useTheme();
  const live = buildLiveStyles(t);
  const hidden = useHideNumbers();
  const rows = Array.isArray(items) ? items : [];
  const totals = recipe?.totals;
  const servings = Number(recipe?.total_servings) || 1;
  const perServing = totals ? perServingTotals(totals, servings) : null;
  const { steps } = splitRecipeNotes(recipe?.notes);

  return (
    <BottomSheet visible={visible} onClose={onClose} scroll accessibilityLabel={recipe ? `${recipe.name} details` : 'Recipe details'}>
      {recipe ? (
        <>
          <Text style={[styles.title, live.title]} accessibilityRole="header">{recipe.name}</Text>
          {perServing && !hidden ? (
            <Text style={[styles.subtitle, live.subtitle]}>
              {joinDot('Per serving', `${formatEnergy(perServing.kcal, energyUnit)} ${energyUnitLabel(energyUnit)}`, `${formatGrams(perServing.protein)} protein`, `${formatGrams(perServing.carbs)} carbs`, `${formatGrams(perServing.fat)} fat`)}
            </Text>
          ) : null}
          {totals ? (
            <Text style={[styles.subtitleWhole, live.subtitle]}>
              {joinDot(`Whole recipe (${servings} ${plural(servings, 'serving')})`, ...shown(hidden, [`${formatEnergy(totals.kcal, energyUnit)} ${energyUnitLabel(energyUnit)}`, `${formatGrams(totals.protein)} protein`, `${formatGrams(totals.carbs)} carbs`, `${formatGrams(totals.fat)} fat`], []))}
            </Text>
          ) : null}

          {loading ? (
            <View style={styles.loadingRow}>
              <ActivityIndicator size="small" color={t.colors.primary} />
            </View>
          ) : loadError ? (
            <Text style={[styles.emptyNote, live.emptyNote]}>{hidden ? 'The ingredient list did not load.' : 'The ingredient list did not load. The totals above are still correct.'}</Text>
          ) : rows.length ? (
            <View style={styles.section}>
              <SectionLabel heading>In this recipe</SectionLabel>
              {rows.map((it, i) => (
                <View key={it.food_ref ? `${it.food_ref}-${i}` : i} style={styles.itemRow}>
                  <Text style={[styles.itemName, live.itemName]}>{it.name ?? 'Food'}</Text>
                  <Text style={[styles.itemMeta, live.itemMeta]}>
                    {joinDot(`${formatGrams(Math.round(it.quantityG ?? 0))}`, shown(hidden, `${formatEnergy(it.kcal ?? 0, energyUnit)} ${energyUnitLabel(energyUnit)}`))}
                  </Text>
                </View>
              ))}
            </View>
          ) : (
            <Text style={[styles.emptyNote, live.emptyNote]}>No ingredients in this recipe yet.</Text>
          )}

          {steps.length ? (
            <View style={styles.section}>
              <SectionLabel heading>Method</SectionLabel>
              <MethodSteps steps={steps} />
            </View>
          ) : null}

          <View style={styles.actions}>
            <Button title="Close" variant="secondary" onPress={onClose} fullWidth={false} />
          </View>
        </>
      ) : null}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: fontSize.lg, fontFamily: fontFamily.bold, fontWeight: fontWeight.bold, color: colors.textPrimary },
  subtitle: { fontSize: fontSize.sm, color: colors.textMuted, marginTop: -spacing.xs },
  subtitleWhole: { fontSize: fontSize.sm, color: colors.textMuted, marginTop: spacing.xxs },
  loadingRow: { paddingVertical: spacing.md, alignItems: 'center' },
  section: { gap: spacing.xs, paddingTop: spacing.sm },
  itemRow: {
    flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: spacing.md,
    paddingVertical: spacing.xs,
  },
  itemName: { flexGrow: 1, flexShrink: 1, flexBasis: '55%', fontSize: fontSize.md, color: colors.textPrimary },
  itemMeta: { fontSize: fontSize.sm, color: colors.textMuted },
  emptyNote: { fontSize: fontSize.sm, color: colors.textMuted, paddingTop: spacing.sm },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', marginTop: spacing.sm },
});

// CP-10 theming batch (component sweep, 2026-07-10): live override for the
// frozen `styles` block above, same "frozen base + live override" pattern as
// SavedMealDetailSheet.js's buildLiveStyles. section/itemRow/actions/
// loadingRow have no colour tokens.
function buildLiveStyles(t) {
  return {
    title: { color: t.colors.textPrimary },
    subtitle: { color: t.colors.textMuted },
    itemName: { color: t.colors.textPrimary },
    itemMeta: { color: t.colors.textMuted },
    emptyNote: { color: t.colors.textMuted },
  };
}
