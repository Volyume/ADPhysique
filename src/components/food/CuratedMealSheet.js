import { useEffect, useState } from 'react';
import { View, StyleSheet } from 'react-native';
import { redesignTokens } from '../../styles/theme';
import useTheme from '../../hooks/useTheme';
import { themedStyles } from '../../hooks/useThemedStyles';
import BottomSheet from '../BottomSheet';
import SectionHeader from '../SectionHeader';
import Card from '../Card';
import { NavGroup } from '../NavRow';
import DisplayFigure from '../DisplayFigure';
import Icon from '../Icon';
import useStackAtLargeText from '../../hooks/useStackAtLargeText';
import Button from '../Button';
import MethodSteps from './MethodSteps';
import Stepper from '../Stepper';
import Type from '../Type';
import { getMealMethod } from '../../lib/food/mealMethods';
import { energyUnitLabel, joinDot, formatEnergy, spokenEnergy } from '../../lib/format';
import { CURATED_MEALS, mealItems } from '../../lib/food/curatedMeals';
import { portionWords, scaleCuratedItems } from '../../lib/food/mealSuggest';
import { getMealAdditions, filterAdditionsForProfile, ADDITIONS_INTRO, ADDITIONS_FOOTNOTE } from '../../lib/food/mealAdditions';
import useAppStore from '../../store/useAppStore';
import { formatGrams } from '../../lib/displayFormat';
import useHideNumbers from '../../hooks/useHideNumbers';
import { shown } from '../../lib/hideNumbers';

const S = redesignTokens.space;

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
  const t = useTheme();
  const styles = themedStyles(buildStyles, t);
  const stacked = useStackAtLargeText();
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

  const figures = macros ? [
    { label: 'Protein', value: formatGrams(Math.round(macros.protein)) },
    { label: 'Carbs', value: formatGrams(Math.round(macros.carbs)) },
    { label: 'Fat', value: formatGrams(Math.round(macros.fat)) },
  ] : [];

  const footer = meal ? (
    <View style={styles.footer}>
      <Button
        title={`Add to ${mealLabel}`}
        onPress={() => onLog?.(factor)}
        loading={logging}
        accessibilityLabel={`Add ${meal.name} to ${mealLabel}`}
      />
      {/* Two equal halves under the primary (26 Dec 2026): sized to their words and pushed right, they read as leftovers. */}
      <View style={styles.actions}>
        {onSave ? (
          <View style={styles.actionCell}>
            <Button
              title="Save recipe"
              variant="secondary"
              onPress={onSave}
              loading={saving}
              accessibilityLabel={`Save ${meal.name} to my recipes`}
            />
          </View>
        ) : null}
        <View style={styles.actionCell}>
          <Button title="Close" variant="secondary" onPress={onClose} />
        </View>
      </View>
    </View>
  ) : null;

  return (
    <BottomSheet visible={visible} onClose={onClose} scroll footer={footer} accessibilityLabel="Meal details">
      {meal ? (
        <View style={styles.body}>
          <View style={styles.section}>
            <View style={styles.titleBlock}>
              <Type role="sheetTitle" accessibilityRole="header">{meal.name}</Type>
              {macros ? <Type role="detail" tone="muted">{joinDot('Adds to your diary', sizeWords)}</Type> : null}
            </View>
            {macros ? shown(hidden, (
              <Card accessible accessibilityLabel={[spokenEnergy(macros.kcal, energyUnit), ...figures.map((f) => `${f.value} ${f.label.toLowerCase()}`)].join(', ')}>
                <View style={styles.energy}>
                  <DisplayFigure role="bigCompact">{formatEnergy(macros.kcal, energyUnit)}</DisplayFigure>
                  <Type role="label" tone="muted">{energyUnitLabel(energyUnit)}</Type>
                </View>
                <View style={styles.cells}>
                  {figures.map((f) => (
                    <View key={f.label} style={styles.cell}>
                      <Type role="detail" tone="muted">{f.label}</Type>
                      <Type role="valueSmall">{f.value}</Type>
                    </View>
                  ))}
                </View>
              </Card>
            )) : null}
          </View>

          {items.length ? (
            <View style={styles.section}>
              <SectionHeader title={meal.kind === 'recipe' ? 'In this recipe' : 'In this meal'} />
              <NavGroup>
                {items.map((it, i) => (
                  <View key={it.key ?? it.foodRef} style={[styles.row, stacked && styles.rowStacked, i > 0 && styles.rule]}>
                    <Type role="body" style={styles.rowMain}>{it.name}</Type>
                    <Type role="detail" tone="muted" style={!stacked && styles.rowFigure}>
                      {joinDot(it.fixed ? 'Quick add' : `${formatGrams(Math.round(it.quantityG))}`, shown(hidden, `${formatEnergy(it.kcal, energyUnit)} ${energyUnitLabel(energyUnit)}`))}
                    </Type>
                  </View>
                ))}
              </NavGroup>
            </View>
          ) : null}

          {items.length ? (
            <NavGroup>
              <View style={[styles.row, stacked && styles.rowStacked]}>
                <View style={!stacked && styles.rowMain}>
                  <Type role="label">Portions</Type>
                  {own ? null : <Type role="detail" tone="muted">{`Makes ${factor} ${factor === 1 ? 'portion' : 'portions'}`}</Type>}
                </View>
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
              </View>
            </NavGroup>
          ) : null}

          {method ? (
            <View style={styles.section}>
              <SectionHeader title="Method" />
              <MethodSteps steps={method.steps} minutes={method.minutes} batch={method.batch} />
            </View>
          ) : null}

          {/* When every addition is filtered out by the user's allergen
              excludes, the whole block renders nothing, no "hidden because"
              copy (the user asked never to see that allergen). */}
          {additions.length ? (
            <View style={styles.section}>
              <View style={styles.addHead}>
                <Icon name="leaf" role="inline" color={t.colors.primary} />
                <SectionHeader title="Optional extras" style={styles.addTitle} />
              </View>
              <Type role="detail" tone="muted">{ADDITIONS_INTRO}</Type>
              <NavGroup>
                {additions.map((a, i) => (
                  <View key={a.name} style={[styles.addRow, i > 0 && styles.rule]}>
                    <Type role="label">{a.name}</Type>
                    <Type role="detail" tone="muted">{a.why}</Type>
                  </View>
                ))}
              </NavGroup>
              <Type role="detail" tone="muted">{ADDITIONS_FOOTNOTE}</Type>
            </View>
          ) : null}
        </View>
      ) : null}
    </BottomSheet>
  );
}

// The sheet reads the redesign tokens, which follow the live theme; `t` keys the cache (useThemedStyles).
// eslint-disable-next-line no-unused-vars
function buildStyles(t) {
  return StyleSheet.create({
    // The panel hairline follows the theme.
    rule: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: redesignTokens.color.lineInPanel },
    body: { gap: S.sectionGap },
    section: { gap: S.headingGap },
    titleBlock: { gap: S.xs },
    energy: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: S.xs },
    cells: { flexDirection: 'row', gap: S.md, marginTop: S.snug },
    cell: { flex: 1, minWidth: 0 },
    row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: S.md, paddingVertical: S.md },
    rowStacked: { flexDirection: 'column', alignItems: 'flex-start', gap: S.xs },
    rowMain: { flex: 1, minWidth: 0 },
    rowFigure: { flexShrink: 0, textAlign: 'right' },
    addHead: { flexDirection: 'row', alignItems: 'center', gap: S.xs },
    addTitle: { flex: 1 },
    addRow: { paddingVertical: S.md, gap: S.xxs },
    footer: { gap: S.sm },
    actions: { flexDirection: 'row', gap: S.sm },
    actionCell: { flex: 1, minWidth: 0 },
  });
}
