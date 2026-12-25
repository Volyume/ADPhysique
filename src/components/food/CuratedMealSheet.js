import { useEffect, useState } from 'react';
import { View, StyleSheet } from 'react-native';
import Text from '../Text';
import Ionicons from '@expo/vector-icons/Ionicons';
import { colors, fontSize, fontWeight, spacing, type, fontFamily } from '../../styles/theme';
import useTheme from '../../hooks/useTheme';
import BottomSheet from '../BottomSheet';
import SectionLabel from '../SectionLabel';
import Button from '../Button';
import MethodSteps from './MethodSteps';
import Stepper from '../Stepper';
import Type from '../Type';
import { getMealMethod } from '../../lib/food/mealMethods';
import { energyUnitLabel, joinDot, formatEnergy } from '../../lib/format';
import { CURATED_MEALS, mealItems } from '../../lib/food/curatedMeals';
import { portionWords, scaleCuratedItems } from '../../lib/food/mealSuggest';
import { getMealAdditions, filterAdditionsForProfile, ADDITIONS_INTRO, ADDITIONS_FOOTNOTE } from '../../lib/food/mealAdditions';
import useAppStore from '../../store/useAppStore';
import { formatGrams } from '../../lib/displayFormat';
import useHideNumbers from '../../hooks/useHideNumbers';
import { shown } from '../../lib/hideNumbers';

/**
 * CuratedMealSheet, "visit" a suggested curated meal before logging it
 * (founder 2026-06-30). Shows the meal's items + macros, then a few FREE flavour
 * additions with a short "why" so a novice learns the meal is a base they can
 * season and build on (a friend asked if he could add saffron to chicken & rice).
 * The additions are educational only, they are NOT logged, so the diary stays
 * honest; the single action logs the MEAL itself via onLog.
 *
 * A meal with a method (mealMethods.js) reads as a recipe: its time, numbered
 * steps and keeping note sit under the items. Where the caller can keep it as
 * one of the person's own recipes it passes onSave, the one secondary action.
 * The sheet scrolls with its actions pinned (BottomSheet `scroll` + `footer`):
 * the one primary "Add to <meal>", with the secondary actions under it.
 *
 * The Fits today list opens it too, at the size the row offered (`factor`), and
 * for the person's own recipes and saved meals (`kind` 'recipe' or 'saved',
 * with `itemsAt`), which carry no optional extras.
 *
 * Props:
 *   visible    show / hide
 *   meal       the suggested meal: { id, name, macros: { kcal, protein, carbs, fat }, factor?, kind?, itemsAt? }
 *   logging    true while the meal is being written (disables the button)
 *   energyUnit 'kcal' | 'kj' display unit
 *   mealLabel  the meal it adds to, by the person's own name for it
 *   onLog      (factor) => void   add the meal to the diary at the portions chosen here (0.5 to 2)
 *   onSave     () => void   optional: keep it as one of the person's recipes
 *   saving     true while that recipe is being written
 *   onClose    () => void
 */
export default function CuratedMealSheet({
  visible, meal, logging = false, energyUnit = 'kcal', mealLabel = 'diary', onLog, onSave, saving = false, onClose,
}) {
  // CP-10 theming batch (component sweep, 2026-07-10): live theme.
  const t = useTheme();
  const live = buildLiveStyles(t);
  // Resolve the meal's component items from its id (the ranked suggestion only
  // carries macros, not the item list). Additions fall back to a safe generic
  // set if the meal isn't explicitly authored.
  const def = meal ? CURATED_MEALS.find((x) => x.id === meal.id) : null;
  const own = meal?.kind === 'recipe' || meal?.kind === 'saved';
  const offered = meal?.factor ?? 1;
  // Portions start at the size the list offered and belong to this log only.
  const [factor, setFactor] = useState(offered);
  useEffect(() => { setFactor(offered); }, [meal?.id, offered]);
  const libraryItems = def ? mealItems(def) : [];
  let items = factor !== 1 && def ? scaleCuratedItems(libraryItems, factor) : libraryItems;
  if (own) items = meal.itemsAt?.(factor) ?? [];
  // The caller closes the sheet by dropping the meal, one render before the portions reset.
  const sizeWords = meal && factor !== 1 ? portionWords(factor, meal.kind === 'recipe' ? 'serving' : 'portion') : null;
  // R1 safety fix (2026-07-10): additions carrying an FSA allergen the user
  // excluded in Settings > Dietary needs are silently omitted. Read from the
  // store here (not a prop) so no caller of this sheet can forget to filter.
  const userProfile = useAppStore((s) => s.userProfile);
  const hidden = useHideNumbers();
  const additions = own ? [] : filterAdditionsForProfile(getMealAdditions(def || meal), userProfile);
  let macros = meal?.macros || null;
  if (macros && factor !== offered) {
    if (own) macros = meal.macrosAt?.(factor) ?? macros;
    else {
      const sum = (key) => items.reduce((total, it) => total + (Number(it[key]) || 0), 0);
      macros = { kcal: sum('kcal'), protein: sum('proteinG'), carbs: sum('carbsG'), fat: sum('fatG') };
    }
  }
  // The person's own recipe carries its steps; a library meal's method is looked up.
  let method = null;
  if (own) method = meal.steps?.length ? { steps: meal.steps } : null;
  else if (meal) method = getMealMethod(meal.id);

  const footer = meal ? (
    <View style={styles.footer}>
      <Button
        title={`Add to ${mealLabel}`}
        onPress={() => onLog?.(factor)}
        loading={logging}
        accessibilityLabel={`Add ${meal.name} to ${mealLabel}`}
      />
      <View style={styles.actions}>
        {onSave ? (
          <Button
            title="Save to my recipes"
            variant="secondary"
            fullWidth={false}
            onPress={onSave}
            loading={saving}
            accessibilityLabel={`Save ${meal.name} to my recipes`}
          />
        ) : null}
        <Button title="Close" variant="secondary" onPress={onClose} fullWidth={false} />
      </View>
    </View>
  ) : null;

  return (
    <BottomSheet visible={visible} onClose={onClose} scroll footer={footer} accessibilityLabel="Meal details">
      {meal ? (
        <>
          <Text style={[styles.title, live.title]} accessibilityRole="header">{meal.name}</Text>
          {macros ? (
            <Text style={[styles.subtitle, live.subtitle]}>
              {joinDot('Adds to your diary', sizeWords, ...shown(hidden, [`${formatEnergy(macros.kcal, energyUnit)} ${energyUnitLabel(energyUnit)}`, `${formatGrams(Math.round(macros.protein))} protein`, `${formatGrams(Math.round(macros.carbs))} carbs`, `${formatGrams(Math.round(macros.fat))} fat`], []))}
            </Text>
          ) : null}

          {items.length ? (
            <View style={styles.section}>
              <SectionLabel heading>{meal.kind === 'recipe' ? 'In this recipe' : 'In this meal'}</SectionLabel>
              {items.map((it) => (
                <View key={it.key ?? it.foodRef} style={styles.itemRow}>
                  <Text style={[styles.itemName, live.itemName]}>{it.name}</Text>
                  <Text style={[styles.itemMeta, live.itemMeta]}>
                    {joinDot(it.fixed ? 'Quick add' : `${formatGrams(Math.round(it.quantityG))}`, shown(hidden, `${formatEnergy(it.kcal, energyUnit)} ${energyUnitLabel(energyUnit)}`))}
                  </Text>
                </View>
              ))}
            </View>
          ) : null}

          {items.length ? (
            <View style={styles.portions}>
              <SectionLabel>Portions</SectionLabel>
              <Stepper
                value={factor}
                onChange={setFactor}
                min={0.5}
                max={2}
                step={0.25}
                label="Portions"
                valueLabel={`${factor} ${factor === 1 ? 'portion' : 'portions'}`}
                decreaseLabel="Fewer portions"
                increaseLabel="More portions"
              />
              {own ? null : <Type role="detail" tone="muted">{`Makes ${factor} ${factor === 1 ? 'portion' : 'portions'}`}</Type>}
            </View>
          ) : null}

          {method ? (
            <View style={styles.section}>
              <SectionLabel heading>Method</SectionLabel>
              <MethodSteps steps={method.steps} minutes={method.minutes} batch={method.batch} />
            </View>
          ) : null}

          {/* When every addition is filtered out by the user's allergen
              excludes, the whole block renders nothing, no "hidden because"
              copy (the user asked never to see that allergen). */}
          {additions.length ? (
            <View style={styles.section}>
              <View style={styles.addHead}>
                <Ionicons name="leaf-outline" size={15} color={t.colors.primary} />
                <SectionLabel heading>Optional extras</SectionLabel>
              </View>
              <Text style={[styles.intro, live.intro]}>{ADDITIONS_INTRO}</Text>
              {additions.map((a) => (
                <View key={a.name} style={[styles.addRow, live.addRow]}>
                  <Text style={[styles.addName, live.addName]}>{a.name}</Text>
                  <Text style={[styles.addWhy, live.addWhy]}>{a.why}</Text>
                </View>
              ))}
              <Text style={[styles.footnote, live.footnote]}>{ADDITIONS_FOOTNOTE}</Text>
            </View>
          ) : null}
        </>
      ) : null}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: fontSize.lg, fontFamily: fontFamily.bold, fontWeight: fontWeight.bold, color: colors.textPrimary },
  subtitle: { fontSize: fontSize.sm, color: colors.textMuted, marginTop: -spacing.xs },
  section: { gap: spacing.xs, paddingTop: spacing.sm },
  itemRow: {
    flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: spacing.md,
    paddingVertical: spacing.xs,
  },
  itemName: { flexGrow: 1, flexShrink: 1, flexBasis: '55%', fontSize: fontSize.md, color: colors.textPrimary },
  itemMeta: { fontSize: fontSize.sm, color: colors.textMuted },
  portions: { gap: spacing.sm, alignItems: 'flex-start', paddingTop: spacing.sm },
  addHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  intro: { fontSize: fontSize.sm, color: colors.textSecondary, lineHeight: fontSize.sm + 5, marginBottom: spacing.xs },
  addRow: {
    paddingVertical: spacing.xs,
    borderTopWidth: 1, borderTopColor: colors.borderSubtle,
  },
  addName: { fontSize: fontSize.md, fontFamily: fontFamily.semibold, fontWeight: fontWeight.semibold, color: colors.textPrimary },
  addWhy: { fontSize: fontSize.sm, color: colors.textSecondary, marginTop: spacing.hair },
  footnote: { ...type.caption, color: colors.textMuted, marginTop: spacing.sm },
  footer: { gap: spacing.sm },
  actions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: spacing.sm },
});

// CP-10 theming batch (component sweep, 2026-07-10): live override for the
// frozen `styles` block above, same "frozen base + live override" pattern as
// BillingPeriodSelector.js's buildLiveStyles. section/itemRow/addHead/footer/
// actions have no colour tokens.
function buildLiveStyles(t) {
  return {
    title: { color: t.colors.textPrimary },
    subtitle: { color: t.colors.textMuted },
    itemName: { color: t.colors.textPrimary },
    itemMeta: { color: t.colors.textMuted },
    intro: { color: t.colors.textSecondary },
    addRow: { borderTopColor: t.colors.borderSubtle },
    addName: { color: t.colors.textPrimary },
    addWhy: { color: t.colors.textSecondary },
    footnote: { color: t.colors.textMuted },
  };
}
