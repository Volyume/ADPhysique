import { useMemo } from 'react';
import { View, StyleSheet } from 'react-native';
import Type from '../Type';
import { redesignTokens } from '../../styles/theme';
import useTheme from '../../hooks/useTheme';
import useStackAtLargeText from '../../hooks/useStackAtLargeText';
import Button from '../Button';
import Card from '../Card';
import Press from '../Press';
import Icon from '../Icon';
import SwipeActionsRow from '../SwipeActionsRow';
import { formatEnergy, formatNumber, energyUnitLabel, spokenEnergy } from '../../lib/format';
import { getMealAdditionsForEntries, filterAdditionsForProfile, ADDITIONS_INTRO } from '../../lib/food/mealAdditions';
import { foldedRowLabel } from '../../lib/food/mealSlots';
import useAppStore from '../../store/useAppStore';
import * as haptics from '../../lib/haptics';
import FoodRows from './FoodRows';
import { MealRule, SelectionBox, mealInset } from './EntryRow';
import { formatGrams, plural } from '../../lib/displayFormat';
import useHideNumbers from '../../hooks/useHideNumbers';

const pv = redesignTokens;

// One meal, one card (founder, 26 Dec 2026: "alignments all shit, it's just data dumped in a box"). Every line in it shares
// one left and one right edge (`mealInset`): the name with the meal's energy on the right, one line of macros under the
// name, then a two-line row per food with its energy in the same right-hand column, then "Add food" and "Save as meal".
// An empty meal is one slim row, its name and "Add", then a hairline and yesterday's meal and the usual foods as quiet
// lines. A meal with food has none of those lines: it ends with "Add food" (founder ruling 26 Dec 2026, diary rebuild).
//
// Swiping a food, or the name of a meal that has food, reveals Delete (SwipeActionsRow, the row the logger's sets use).
// Nothing around a swipe row animates its layout: a row that is itself being moved loses the finger.
//
// D138 / D230: each usual line states the portion it will log ("Porridge oats · 60 g") and logs it on tap (hold to
// change the portion). Every write is the diary's own, with its Undo toast.
// D138 (one-tap usual): a usual line LOGS on tap, so it must disclose the
// portion it will write before the tap, not after. `pluralise` keeps a
// household serving readable ("2 slices", "1 slice"); a label that already
// ends in an s is left alone.
function pluralise(label, n) {
  const l = String(label).trim();
  if (n === 1 || /s$/i.test(l)) return l;
  return `${l}s`;
}

/**
 * The portion a one-tap log of this usual would write, as the user reads it.
 * Household serving ("2 slices") when the food carries a named serving AND the
 * remembered grams divide cleanly to a half serving; otherwise grams. Returns
 * null when there is no remembered portion at all (the line then falls back to
 * the edit path rather than guessing a weight).
 */
export function usualPortion(food) {
  const grams = Math.round(Number(food?.last_quantity_g) || 0);
  if (!(grams > 0)) return null;
  const servingG = Number(food?.serving_g) || 0;
  const label = food?.serving_label ? String(food.serving_label).trim() : '';
  // A recipe logged in servings only (no cooked weight, founder ruling
  // 2026-10-16) never shows grams: its remembered portion reads in servings.
  if (food?.servings_only === true && servingG > 0) {
    const n = Math.round((grams / servingG) * 10) / 10;
    if (n > 0) {
      const text = `${n} ${plural(n, 'serving')}`;
      return { text, spoken: text };
    }
  }
  if (servingG > 0 && label) {
    const halves = (grams / servingG) * 2;
    const rounded = Math.round(halves);
    if (rounded > 0 && Math.abs(halves - rounded) < 0.02) {
      const n = rounded / 2;
      const text = `${n} ${pluralise(label, n)}`;
      return { text, spoken: text };
    }
  }
  return { text: `${grams} g`, spoken: `${grams} ${plural(grams, 'gram')}` };
}

// "60 g" / "2 slices" / null. Used by the chip label and by the diary's
// post-log toast, so the two always quote the same portion.
export function usualPortionText(food) {
  return usualPortion(food)?.text ?? null;
}

// "Porridge oats · 60 g"
export function usualChipLabel(food) {
  const name = food?.name ?? 'Food';
  const portion = usualPortion(food);
  return portion ? `${name} · ${portion.text}` : name;
}

// "Log porridge oats, 60 grams" - the portion is spoken, never implied.
export function usualChipAccessibilityLabel(food, slotLabel) {
  const name = food?.name ?? 'food';
  const portion = usualPortion(food);
  return portion ? `Log ${name}, ${portion.spoken}` : `Log ${name} to ${slotLabel}`;
}

// Item 3 (food Diary audit 2026-10-16): the planned line counts foods and
// says whether the whole meal is planned. "This meal is planned." only when
// it is one food and it is all of the meal.
export function plannedLine(plannedCount, foodCount) {
  if (plannedCount <= 0) return null;
  if (plannedCount >= foodCount) {
    return plannedCount === 1 ? 'This meal is planned.' : `All ${plannedCount} foods in this meal are planned.`;
  }
  return `${plannedCount} ${plural(plannedCount, 'food')} planned in this meal.`;
}

export default function MealSection({
  slot, entries, onAdd, onEdit, onDelete,
  usuals = null, onLogUsual, onEditUsual,
  // D138: where yesterday had food in the SAME slot, the first quiet line
  // copies that meal across. Shape:
  // { label: "Yesterday's Breakfast", count: 3 }; null when there is nothing
  // to copy.
  yesterdayCopy = null, onCopyYesterday,
  mealSuggestion = null, onLogMealSuggestion,
  selectionMode = false, selectedIds, onLongPressEntry, onToggleSelect,
  // While selecting, the meal's name takes all of its foods in, or out again.
  onToggleSelectMeal, onReorder, scrollRef, scrollOffset, scrollEdges,
  // Saves this meal's foods as a saved meal. Drawn only for a meal with 2 or more eaten foods, never in selection mode.
  onSaveAsMeal,
  // Deletes every food in this meal at once (the parent gives the one Undo that brings them all back).
  onDeleteMeal,
  // Takes away this empty meal. The parent passes it only for a meal the person added to the day themselves.
  onRemoveMeal,
  readOnly = false,
  // Food audit item 1 ("mark planned meal eaten", one tap): confirms just
  // THIS slot's planned rows via mealPlanService's real intake write path
  // (logFoodEntry -> is_planned=1, confirmPlannedDay -> is_planned=0), never
  // a cosmetic flag. Undefined when the parent has decided a write is not
  // currently possible (read-only, a future day); the button only ever
  // renders when this slot actually holds planned rows.
  onConfirmPlanned,
  // s2 / F-257 (owner answer 11 Dec 2026): under the wider safety chain the
  // Diary withholds the day's figures, so this meal draws no subtotal and its
  // foods draw no calorie or macro figure (the amount eaten stays).
  figuresWithheld = false,
}) {
  // CP-10 theming batch (component sweep, 2026-07-10): live theme.
  // Only at large text does the energy drop under the meal's name.
  const stackHeader = useStackAtLargeText();
  const t = useTheme();
  const energyUnit = useAppStore((s) => s.accessibility?.energyUnit ?? 'kcal');
  const hasEntries = entries.length > 0;
  // Food Diary audit 2026-10-16, item 3 (data wrong): planned is not eaten.
  // The subtotal counts only eaten rows, so it agrees with the ring and the
  // breakdown sheet (mealBreakdown skips `is_planned` the same way); a meal
  // holding only planned food shows no subtotal.
  const eatenEntries = entries.filter((e) => !e.is_planned);
  const slotKcal = Math.round(eatenEntries.reduce((a, e) => a + (e.kcal ?? 0), 0));
  const slotProtein = Math.round(eatenEntries.reduce((a, e) => a + (e.protein_g ?? 0), 0));
  const slotCarbs = Math.round(eatenEntries.reduce((a, e) => a + (e.carbs_g ?? 0), 0));
  const slotFat = Math.round(eatenEntries.reduce((a, e) => a + (e.fat_g ?? 0), 0));
  // Planned-but-unconfirmed rows in THIS meal (is_planned=1, staged by the
  // meal plan). MacroRings already shows the day-wide planned/eaten split
  // (the faded arc); this is the per-meal signal that drives the one-tap
  // confirm button below, no colour or score attached to it.
  const plannedCount = entries.reduce((n, e) => n + (e.is_planned ? 1 : 0), 0);
  const showMarkEaten = plannedCount > 0 && !selectionMode && typeof onConfirmPlanned === 'function';
  // GAP #5: one-tap "usuals" and D138's copy-yesterday line. Founder ruling 26 Dec 2026, diary rebuild: both show ONLY in
  // a meal with no food (this replaces F2-2 / N-005 and LOC-1024, which kept them on a started meal). Never in selection
  // mode (the card is a target then), and never in read-only (E10: logging is a write).
  const offersShown = !hasEntries && !selectionMode && !readOnly;
  const usualsShown = Array.isArray(usuals) ? usuals.slice(0, 3) : [];
  const showUsuals = offersShown && usualsShown.length > 0;
  const showYesterdayCopy = offersShown && !!yesterdayCopy && typeof onCopyYesterday === 'function';
  const showUsualsRow = showUsuals || showYesterdayCopy;
  // Founder must-fix #6 phase 2: a genuine curated-meal suggestion for an
  // empty pre/post-workout slot (mealSuggestion is only ever populated for
  // those two slots - see DiaryScreen). Personal history (usuals) wins when
  // both exist, so a user's own established habit is offered before a
  // generic library pick; the suggestion only shows once usuals have
  // nothing to offer.
  const showMealSuggestion = offersShown && !showUsualsRow && !!mealSuggestion;
  const showActionHub = !selectionMode && !readOnly;
  // Season to taste (founder 2026-07-01): once a curated / meal-plan meal is on
  // the day, carry its free additions into the diary too. Only shows when the
  // slot's foods resolve to a real curated meal; null (hidden) otherwise.
  // R1 (D28): additions are filtered by the profile's allergen excludes at
  // every render site - an excluded allergen is never suggested, silently.
  // Reads the profile here (like CuratedMealSheet) so no caller can forget.
  // D230 R17: the only profile field filterAdditionsForProfile reads is
  // `mealPlanExcludeTags` (mealAdditions.js), so that is all this selects: an
  // unrelated profile change no longer re-renders every meal card. The
  // curated-meal match and the filter run in a memo keyed on the entries.
  const hidden = useHideNumbers();
  const excludeTags = useAppStore((s) => s.userProfile?.mealPlanExcludeTags);
  const seasonAdds = useMemo(() => {
    // Item 23: the tip is about a meal still to be eaten, so it reads only the
    // planned rows (the existing is_planned flag, no new marker). Once the
    // meal is marked eaten, or when a curated meal was logged straight away,
    // there is nothing left to season and the row is gone.
    const plannedRows = entries.filter((e) => e.is_planned);
    const rawSeasonAdds = plannedRows.length && !selectionMode ? getMealAdditionsForEntries(plannedRows) : null;
    const filteredSeasonAdds = rawSeasonAdds
      ? filterAdditionsForProfile(rawSeasonAdds, { mealPlanExcludeTags: excludeTags })
      : null;
    return filteredSeasonAdds && filteredSeasonAdds.length ? filteredSeasonAdds : null;
  }, [selectionMode, entries, excludeTags]);
  // Item 22 (view only): a row stored under an old meal name (Breakfast, Lunch, Dinner) is drawn in this numbered card, in
  // its place in the meal's order; the old names are said once, under the card title. The stored meal_slot never changes.
  const oldNames = useMemo(() => [...new Set(
    entries.map((entry) => foldedRowLabel(entry.meal_slot, slot.key, slot.label)).filter(Boolean),
  )], [entries, slot.key, slot.label]);
  // Every total here is withheld on the same rule: the wider safety chain, or numbers hidden.
  const showTotals = eatenEntries.length > 0 && !figuresWithheld && !hidden;
  const canSwipe = !selectionMode && !readOnly;
  const canDeleteMeal = hasEntries && typeof onDeleteMeal === 'function';
  const canRemoveMeal = !hasEntries && typeof onRemoveMeal === 'function';
  const swipeActions = canDeleteMeal
    ? [{ key: 'deleteMeal', label: `Delete all foods in ${slot.label}`, shortLabel: 'Delete', icon: 'trash-outline', destructive: true, onPress: onDeleteMeal }]
    : canRemoveMeal
      ? [{ key: 'removeMeal', label: `Remove ${slot.label}`, shortLabel: 'Delete', icon: 'trash-outline', destructive: true, onPress: onRemoveMeal }]
      : [];
  const inset = mealInset();
  const selectsMeal = selectionMode && hasEntries && typeof onToggleSelectMeal === 'function';
  const mealSelected = selectsMeal && entries.every((e) => selectedIds?.has(e.id));
  const Header = selectsMeal ? Press : View;
  const headerPress = selectsMeal ? {
    label: `All of ${slot.label}, ${entries.length} ${plural(entries.length, 'food')}. ${mealSelected ? 'Selected' : 'Not selected'}. Tap to toggle.`,
    onPress: () => { haptics.selection(); onToggleSelectMeal(entries); },
    testID: `meal-select-${slot.key}`,
  } : null;
  const quietLine = ({ key, icon, text, ...press }) => (
    <Press key={key} style={[styles.quietLine, inset]} {...press}>
      <Icon name={icon} role="inline" color={pv.color.muted} />
      <Type role="body" tone="muted" numberOfLines={2} style={styles.quietText}>{text}</Type>
    </Press>
  );
  return (
    <Card padding="none" style={styles.card}>
      <SwipeActionsRow actions={swipeActions} enabled={canSwipe} haptic={false} keepContent rowBackground={t.colors.surface}>
        {(swipe) => (
          <Header style={[styles.header, inset, stackHeader && styles.headerWrap]} {...headerPress}>
            {selectsMeal ? <SelectionBox selected={mealSelected} /> : null}
            <View style={styles.titleBlock}>
              <View style={[styles.titleLine, stackHeader && styles.titleLineStacked]}>
                {/* D230 R16: the meal name is a heading, so the screen-reader heading rotor walks the Diary meal by
                    meal. It also carries the swipe's action, for a person who cannot swipe. */}
                <Type
                  role="value"
                  accessibilityRole="header"
                  style={styles.title}
                  accessibilityActions={canSwipe && swipeActions.length ? swipe.accessibilityActions : undefined}
                  onAccessibilityAction={canSwipe && swipeActions.length ? swipe.onAccessibilityAction : undefined}
                >
                  {slot.label}
                </Type>
                {showTotals ? (
                  <Type
                    role="value"
                    style={styles.figure}
                    accessibilityLabel={`${spokenEnergy(slotKcal, energyUnit)}, ${formatNumber(slotProtein)} ${plural(slotProtein, 'gram')} of protein`}
                  >
                    {`${formatEnergy(slotKcal, energyUnit)} ${energyUnitLabel(energyUnit)}`}
                  </Type>
                ) : null}
              </View>
              {showTotals ? (
                <Type
                  role="detail"
                  tone="muted"
                  style={styles.macros}
                  // The protein is said with the energy, so this line says the other two.
                  accessibilityLabel={`${formatNumber(slotCarbs)} ${plural(slotCarbs, 'gram')} of carbs, ${formatNumber(slotFat)} ${plural(slotFat, 'gram')} of fat`}
                >
                  {`P\u00a0${formatGrams(formatNumber(slotProtein))} \u00b7 C\u00a0${formatGrams(formatNumber(slotCarbs))} \u00b7 F\u00a0${formatGrams(formatNumber(slotFat))}`}
                </Type>
              ) : null}
              {oldNames.length ? <Type role="detail" tone="muted" style={styles.macros}>{`Includes ${oldNames.join(' and ')}`}</Type> : null}
            </View>
            {/* E10 read-only lapse views: no add affordances on a view-only diary. "Add" is TAP #1 of the pinned
                three-tap log (DiaryScreen.foodLogTapCount.guard.test.js); a meal with food has it on its last line. */}
            {showActionHub && !hasEntries ? (
              <Button
                variant="tertiary"
                size="sm"
                fullWidth={false}
                title="Add"
                icon="add"
                onPress={() => { haptics.selection(); onAdd?.(); }}
                accessibilityLabel={`Add food to ${slot.label}`}
                style={styles.addFood}
              />
            ) : null}
          </Header>
        )}
      </SwipeActionsRow>
      <FoodRows
        rows={entries}
        ruleAbove
        onEdit={onEdit}
        onDelete={onDelete}
        selectionMode={selectionMode}
        selectedIds={selectedIds}
        onLongPressEntry={onLongPressEntry}
        onToggleSelect={onToggleSelect}
        onReorder={onReorder}
        scrollRef={scrollRef}
        scrollOffset={scrollOffset}
        scrollEdges={scrollEdges}
        readOnly={readOnly}
        figuresWithheld={figuresWithheld}
      />
      {(hasEntries && (seasonAdds || showMarkEaten || showActionHub)) || showUsualsRow || showMealSuggestion ? <MealRule /> : null}
      {seasonAdds ? (
        <Type role="detail" tone="muted" style={[styles.season, inset]}>
          {/* Founder 2026-07-09: the label reads as a pick-any invitation
              (ADDITIONS_INTRO, src/lib/food/mealAdditions.js), not a checklist. */}
          {`${ADDITIONS_INTRO} ${seasonAdds.map((a) => a.name).join(', ')}.`}
        </Type>
      ) : null}
      {/* Food audit item 1: a planned meal stages into the diary as real rows
          (is_planned=1); one tap here confirms THIS meal eaten. Staging only,
          never automatic: nothing here runs without this explicit tap. */}
      {showMarkEaten ? (
        <View style={[styles.plannedRow, inset]}>
          <Type role="detail" tone="muted" style={styles.plannedText}>{plannedLine(plannedCount, entries.length)}</Type>
          {/* D230 R15: one wording, the same as the day's banner. */}
          <Button
            variant="secondary"
            size="sm"
            fullWidth={false}
            title="Mark as eaten"
            onPress={onConfirmPlanned}
            accessibilityLabel={`Mark ${slot.label} as eaten`}
            style={styles.markEaten}
          />
        </View>
      ) : null}
      {showMealSuggestion ? quietLine({
        icon: 'add',
        text: mealSuggestion.name ?? 'Meal',
        onPress: () => onLogMealSuggestion?.(mealSuggestion),
        label: `Add ${mealSuggestion.name ?? 'meal'} to ${slot.label}`,
      }) : null}
      {showYesterdayCopy ? quietLine({
        icon: 'copy-outline',
        // "Yesterday's Meal 3" reads as the action it is.
        text: `Copy ${yesterdayCopy.label.charAt(0).toLowerCase()}${yesterdayCopy.label.slice(1)}`,
        onPress: () => onCopyYesterday?.(),
        label: `${yesterdayCopy.label}, copy ${yesterdayCopy.count} ${plural(yesterdayCopy.count, 'food')} into ${slot.label}`,
      }) : null}
      {/* D138: one tap LOGS the remembered portion (the line states it); a hold opens the search/detail path to change
          the portion first. */}
      {showUsuals ? usualsShown.map((food) => quietLine({
        key: food.food_ref,
        icon: 'add',
        text: usualChipLabel(food),
        onPress: () => onLogUsual?.(food),
        onLongPress: () => onEditUsual?.(food),
        label: usualChipAccessibilityLabel(food, slot.label),
        accessibilityHint: 'Hold to change the portion first',
      })) : null}
      {showActionHub && hasEntries ? (
        <View style={[styles.footer, inset]}>
          <Button
            variant="tertiary"
            size="sm"
            fullWidth={false}
            title="Add food"
            icon="add"
            onPress={() => { haptics.selection(); onAdd?.(); }}
            accessibilityLabel={`Add food to ${slot.label}`}
          />
          {typeof onSaveAsMeal === 'function' && eatenEntries.length >= 2 ? (
            <Button
              variant="tertiary"
              size="sm"
              fullWidth={false}
              title="Save as meal"
              onPress={() => { haptics.selection(); onSaveAsMeal(); }}
              accessibilityLabel={`Save ${slot.label} as a meal`}
              testID={`meal-save-${slot.key}`}
            />
          ) : null}
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  // The card clips its rows, so a swiped row and its Delete stay inside the rounded corners.
  card: { overflow: 'hidden' },
  // At least the row height a Delete needs to be drawn whole.
  header: { flexDirection: 'row', alignItems: 'center', columnGap: pv.space.md, minHeight: pv.hit.min + pv.space.xs },
  // Food Diary audit 2026-10-16, item 13: at the largest text size the name and the action wrap.
  headerWrap: { flexWrap: 'wrap' },
  titleBlock: { flex: 1, minWidth: 0, paddingVertical: pv.space.md },
  titleLine: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', columnGap: pv.space.md },
  titleLineStacked: { flexDirection: 'column', alignItems: 'flex-start' },
  title: { flexShrink: 1 },
  // Tabular figures for the meal's energy and macros (D230 4.3, pinned by numerals.p107.guard.test.js).
  figure: { flexShrink: 0, textAlign: 'right', fontVariant: ['tabular-nums'] },
  macros: { marginTop: pv.space.xxs, fontVariant: ['tabular-nums'] },
  // The kit button hugs its label at the top of its row (`alignSelf: flex-start`); stretched, it is the whole height of
  // the header and its label sits level with the meal's name.
  addFood: { flexShrink: 0, alignSelf: 'stretch' },
  // One tap, one line: yesterday's meal, a usual food, a suggestion. A full-width row, not a boxed chip, one row high like
  // the "Add food" line (a long name may wrap to a second line, so the portion is never cut off).
  quietLine: { flexDirection: 'row', alignItems: 'center', columnGap: pv.space.sm, minHeight: pv.hit.min, paddingVertical: pv.space.xs },
  quietText: { flex: 1 },
  season: { paddingVertical: pv.space.md },
  // Per-meal "mark eaten" (food audit item 1): a quiet caption and one text action, no colour judgement.
  plannedRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: pv.space.sm, minHeight: pv.hit.min, paddingVertical: pv.space.sm },
  plannedText: { flex: 1 },
  markEaten: { flexShrink: 0 },
  footer: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: pv.space.md, minHeight: pv.hit.min },
});
