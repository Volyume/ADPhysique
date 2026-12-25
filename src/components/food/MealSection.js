import { useMemo } from 'react';
import { View, StyleSheet } from 'react-native';
import Type from '../Type';
import { redesignTokens } from '../../styles/theme';
import useStackAtLargeText from '../../hooks/useStackAtLargeText';
import Chip from '../Chip';
import Button from '../Button';
import Press from '../Press';
import Icon from '../Icon';
import { formatEnergy, formatNumber, energyUnitLabel, spokenEnergy } from '../../lib/format';
import { getMealAdditionsForEntries, filterAdditionsForProfile, ADDITIONS_INTRO } from '../../lib/food/mealAdditions';
import { foldedRowLabel } from '../../lib/food/mealSlots';
import useAppStore from '../../store/useAppStore';
import * as haptics from '../../lib/haptics';
import { SwipeableEntryRow } from './EntryRow';
import AnimatedRow from '../AnimatedRow';
import { touchTarget } from '../../styles/layout';
import { plural } from '../../lib/displayFormat';
import useHideNumbers from '../../hooks/useHideNumbers';

const pv = redesignTokens;

// One meal as a compact row of the approved Diary (LOC-865 piece 8, F-265;
// `src/preview/b/nutrition/Diary.js` at tag loc742-samples): the meal name over
// one detail line ("Includes Breakfast . 511 kcal . 25 g protein", the calories
// AND protein subtotal a training user defends), "+ Add food" as a quiet text
// action on the same row, the foods beneath as one-line rows, and ONE hairline
// between meals. There is no grey card per meal and no full-width Add food
// pill (the owner's build 11 screenshots, 06 and 07); an empty meal is its
// name and its action on a single row.
//
// D138 (diary as a daily workspace): an empty slot's chip row is now a
// one-tap repeat surface. Each usual chip states the portion it will log
// ("Porridge oats · 60 g") and logs it on tap (hold to change the portion);
// where yesterday had food in this same slot, a "Yesterday's <meal>" chip
// leads the row and copies that meal across. Both write paths are the
// diary's own (logFoodEntry + an undo toast), never a silent shortcut.
//
// D230 (food level-up, rulings R1-R4, R15, R16): the card is the house
// `Card`; the chips are the house `Chip` (role "button", an action, at the
// 48 dp touch target, the glyph in the chip's own ink); "Add food" is the
// house `Button`; the meal name is a heading; the subtotal reads
// "420 kcal · 32 g protein". R1: the chips render on an empty DAY too, not
// only once the day has an entry, so the first food of the day is one tap.
// R3: the two standing lines that explained the chips are gone; the chip's
// label states what it logs and its accessibility hint says how to change
// the portion first.
// D138 (one-tap usual): a usual chip now LOGS on tap, so it must disclose the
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
 * null when there is no remembered portion at all (the chip then falls back to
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
  // The first meal of the day draws no hairline above it (the page's own spacing does that).
  first = false,
  usuals = null, onLogUsual, onEditUsual,
  // D138: on an EMPTY slot where yesterday had food in the SAME slot, the
  // first chip in the usuals row copies that meal across. Shape:
  // { label: "Yesterday's Breakfast", count: 3 }; null when there is nothing
  // to copy.
  yesterdayCopy = null, onCopyYesterday,
  mealSuggestion = null, onLogMealSuggestion,
  selectionMode = false, selectedIds, onLongPressEntry, onToggleSelect,
  // Usability round one (F2-6): opens this meal's menu ("Save as a meal", "Select foods"). Drawn only for a meal with
  // 2 or more eaten foods, and never in selection mode.
  onOpenMenu,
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
  // One look for every meal: the name and "Add food" share a line, and only at large text does the button drop under the name.
  const stackHeader = useStackAtLargeText();
  const energyUnit = useAppStore((s) => s.accessibility?.energyUnit ?? 'kcal');
  const hasEntries = entries.length > 0;
  // Food Diary audit 2026-10-16, item 3 (data wrong): planned is not eaten.
  // The subtotal counts only eaten rows, so it agrees with the ring and the
  // breakdown sheet (mealBreakdown skips `is_planned` the same way); a meal
  // holding only planned food shows no subtotal.
  const eatenEntries = entries.filter((e) => !e.is_planned);
  const slotKcal = Math.round(eatenEntries.reduce((a, e) => a + (e.kcal ?? 0), 0));
  const slotProtein = Math.round(eatenEntries.reduce((a, e) => a + (e.protein_g ?? 0), 0));
  // Planned-but-unconfirmed rows in THIS meal (is_planned=1, staged by the
  // meal plan). MacroRings already shows the day-wide planned/eaten split
  // (the faded arc); this is the per-meal signal that drives the one-tap
  // confirm button below, no colour or score attached to it.
  const plannedCount = entries.reduce((n, e) => n + (e.is_planned ? 1 : 0), 0);
  const showMarkEaten = plannedCount > 0 && !selectionMode && typeof onConfirmPlanned === 'function';
  // GAP #5: one-tap "usuals". Only on an empty slot (a slot with food doesn't
  // need the prompt) and never in selection mode (the card is a target then).
  // E10 read-only lapse views: never in read-only either, logging a usual is
  // a write.
  // Usability round one (F2-2, N-005, 2026-12-20): a STARTED meal keeps up to 2 usual chips (the second item of a
  // usual breakfast is still one tap), and never one for a food already in that meal today (planned or eaten); an
  // empty meal keeps up to 3 as before.
  const inMeal = new Set(entries.map((e) => e.food_ref));
  const usualsShown = !Array.isArray(usuals) ? []
    : hasEntries ? usuals.filter((f) => !inMeal.has(f.food_ref)).slice(0, 2) : usuals.slice(0, 3);
  const showUsuals = !selectionMode && !readOnly && usualsShown.length > 0;
  // D138: the copy-yesterday chip lives in the same row and under the same
  // conditions (empty slot, writable, not a selection target), so the row can
  // appear for it alone on a slot with no recents yet.
  // LOC-1024 (F-279): the chip is no longer tied to an empty meal. The Diary passes `yesterdayCopy` only while
  // yesterday's same meal has a food today's does not, so it stays on a meal that has some of those foods and
  // goes when none are left to copy.
  const showYesterdayCopy = !selectionMode && !readOnly
    && !!yesterdayCopy && typeof onCopyYesterday === 'function';
  const showUsualsRow = showUsuals || showYesterdayCopy;
  // Founder must-fix #6 phase 2: a genuine curated-meal suggestion for an
  // empty pre/post-workout slot (mealSuggestion is only ever populated for
  // those two slots - see DiaryScreen). Personal history (usuals) wins when
  // both exist, so a user's own established habit is offered before a
  // generic library pick; the suggestion only shows once usuals have
  // nothing to offer.
  const showMealSuggestion = !hasEntries && !selectionMode && !readOnly && !showUsualsRow && !!mealSuggestion;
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
  // Item 22 (view only): rows stored under an old meal name (Breakfast,
  // Lunch, Dinner) are drawn in this numbered card. Own rows come first, then
  // each old-named group in a stable order; the old names are named once, as
  // a sub-line under the card title. The stored meal_slot never changes.
  const { rows, oldNames } = useMemo(() => {
    const tagged = entries.map((entry, i) => ({
      entry, i, oldName: foldedRowLabel(entry.meal_slot, slot.key, slot.label),
    }));
    tagged.sort((a, b) => (a.oldName ? 1 : 0) - (b.oldName ? 1 : 0)
      || (a.oldName && b.oldName && a.oldName !== b.oldName
        ? String(a.entry.meal_slot).localeCompare(String(b.entry.meal_slot)) : 0)
      || a.i - b.i);
    const names = [];
    for (const r of tagged) if (r.oldName && !names.includes(r.oldName)) names.push(r.oldName);
    return { rows: tagged.map((r) => r.entry), oldNames: names };
  }, [entries, slot.key, slot.label]);
  const subtotalText = eatenEntries.length > 0 && !figuresWithheld && !hidden
    // Design audit 2026-12-19 (#19): "g protein" is held together, so at 360 the line never leaves "protein" alone.
    ? `${formatEnergy(slotKcal, energyUnit)} ${energyUnitLabel(energyUnit)} \u00b7 ${formatNumber(slotProtein)} g\u00a0protein`
    : null;
  // Design audit r8 V-051: the totals lead and "Includes ..." trails, on one line that truncates the tail, so the header never wraps.
  const detailLine = [subtotalText, oldNames.length ? `Includes ${oldNames.join(' and ')}` : null].filter(Boolean).join(' \u00b7 ');
  return (
    <View style={[styles.meal, !first && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: pv.color.lineInPanel }]}>
      <View style={[styles.header, !stackHeader && styles.headerOneLine]}>
        {/* D230 R16: the meal name is a heading, so the screen-reader
            heading rotor walks the Diary meal by meal. */}
        <View style={styles.titleBlock}>
          <Type role="label" accessibilityRole="header">{slot.label}</Type>
          {detailLine ? (
            // Design round 4 (2026-12-20, Z-014): the totals are one line and "Includes ..." is its own line under them
            // (it was the tail of the same line, cut to "Includes..." at 360). Read as one sentence.
            <View
              accessible
              style={styles.detailBlock}
              accessibilityLabel={`${oldNames.length ? `Includes ${oldNames.join(' and ')}. ` : ''}${subtotalText ? `${spokenEnergy(slotKcal, energyUnit)}, ${formatNumber(slotProtein)} ${plural(slotProtein, 'gram')} of protein` : ''}`.trim()}
            >
              {subtotalText ? <Type role="detail" tone="muted" numberOfLines={1} style={styles.detail}>{subtotalText}</Type> : null}
              {oldNames.length ? <Type role="detail" tone="muted" style={styles.detail}>{`Includes ${oldNames.join(' and ')}`}</Type> : null}
            </View>
          ) : null}
        </View>
        {/* E10 read-only lapse views: no add affordances on a view-only diary.
            "Add food" is a quiet text action beside the meal name (F-265), and
            is TAP #1 of the pinned three-tap log
            (DiaryScreen.foodLogTapCount.guard.test.js). */}
        {showActionHub ? (
          <View style={styles.headerActions}>
            {typeof onOpenMenu === 'function' && eatenEntries.length >= 2 ? (
              <Press
                onPress={() => { haptics.selection(); onOpenMenu(); }}
                visual={24}
                label={`More actions for ${slot.label}`}
                testID={`meal-menu-${slot.key}`}
              >
                <Icon name="ellipsis-horizontal" role="control" color={pv.color.muted} />
              </Press>
            ) : null}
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
          </View>
        ) : null}
      </View>
      {showMealSuggestion ? (
        <View style={styles.usuals}>
          <Chip
            label={mealSuggestion.name ?? 'Meal'}
            icon="add"
            onPress={() => onLogMealSuggestion?.(mealSuggestion)}
            accessibilityRole="button"
            accessibilityLabel={`Add ${mealSuggestion.name ?? 'meal'} to ${slot.label}`}
            numberOfLines={1}
            style={styles.usualChip}
            labelStyle={styles.usualChipText}
          />
        </View>
      ) : null}
      {showUsualsRow ? (
        <View style={styles.usuals}>
          {showYesterdayCopy ? (
            <Chip
              label={yesterdayCopy.label}
              icon="copy-outline"
              onPress={() => onCopyYesterday?.()}
              accessibilityRole="button"
              accessibilityLabel={
                `${yesterdayCopy.label}, copy ${yesterdayCopy.count} `
                + `${plural(yesterdayCopy.count, 'entry', 'entries')} into ${slot.label}`
              }
              numberOfLines={1}
              style={styles.usualChip}
              labelStyle={styles.usualChipText}
            />
          ) : null}
          {showUsuals ? usualsShown.map((food) => (
            // D138: one tap LOGS the remembered portion (the label states it);
            // a hold opens the search/detail path to change the portion first.
            <Chip
              key={food.food_ref}
              label={usualChipLabel(food)}
              icon="add"
              onPress={() => onLogUsual?.(food)}
              onLongPress={() => onEditUsual?.(food)}
              accessibilityRole="button"
              accessibilityLabel={usualChipAccessibilityLabel(food, slot.label)}
              accessibilityHint="Hold to change the portion first"
              numberOfLines={1}
              style={styles.usualChip}
              labelStyle={styles.usualChipText}
            />
          )) : null}
        </View>
      ) : null}
      {/* D2: rows animate in/out and siblings glide into freed space, so a
          delete or add is no longer a jump-cut. Keys are entry ids (stable),
          which AnimatedRow requires. A tap on a row opens its sheet, so the
          old decorative chevron lane (L05-D1/D6) is gone: the approved row is
          one line and the whole row is the control. */}
      {rows.map((e) => (
        <AnimatedRow key={e.id}>
          <SwipeableEntryRow
            entry={e}
            onEdit={() => onEdit(e)}
            onDelete={onDelete}
            selectionMode={selectionMode}
            selected={!!selectedIds?.has(e.id)}
            onLongPress={() => onLongPressEntry?.(e)}
            onToggleSelect={() => onToggleSelect?.(e)}
            readOnly={readOnly}
            figuresWithheld={figuresWithheld}
          />
        </AnimatedRow>
      ))}
      {seasonAdds ? (
        <Type role="detail" tone="muted" style={styles.season}>
          {/* Founder 2026-07-09: the label reads as a pick-any invitation
              (ADDITIONS_INTRO, src/lib/food/mealAdditions.js), not a checklist. */}
          {`${ADDITIONS_INTRO} ${seasonAdds.map((a) => a.name).join(', ')}.`}
        </Type>
      ) : null}
      {/* Food audit item 1: a planned meal stages into the diary as real rows
          (is_planned=1); one tap here confirms THIS meal eaten. Staging only,
          never automatic: nothing here runs without this explicit tap. */}
      {showMarkEaten ? (
        <View style={styles.plannedRow}>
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
    </View>
  );
}

const styles = StyleSheet.create({
  meal: { paddingVertical: pv.space.xs },
  // Food Diary audit 2026-10-16, item 13: at the largest text size the name
  // and the action wrap instead of running into each other.
  header: {
    flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center',
    columnGap: pv.space.md, minHeight: pv.hit.min,
  },
  headerOneLine: { flexWrap: 'nowrap' },
  titleBlock: { flexShrink: 1, minWidth: 0, paddingVertical: pv.space.sm },
  // Tabular figures for the meal's kcal and protein totals (D230 4.3, pinned by numerals.p107.guard.test.js).
  detailBlock: { marginTop: pv.space.xs / 2 },
  detail: { fontVariant: ['tabular-nums'] },
  // Design audit 2026-12-19 (#18): "+ Add" ends on the visible edge of the food rows' chevrons (the chevron glyph's
  // stroke stops 9/24 of its box short of the box's right side), not 6 px past it.
  headerActions: { flexDirection: 'row', alignItems: 'center', flexShrink: 0, columnGap: pv.space.md },
  addFood: { flexShrink: 0, minHeight: pv.hit.min, marginRight: Math.round((pv.iconRole.inline * 9) / 24) },
  // One-tap "usuals" chips: a quiet wrap of the foods most logged into this
  // slot, between the header and the foods. Each is the house Chip at the
  // platform touch target (D230 R4, R16).
  usuals: { flexDirection: 'row', flexWrap: 'wrap', gap: pv.space.sm, paddingBottom: pv.space.sm },
  usualChip: { minHeight: touchTarget.minimum, maxWidth: '100%' },
  // Layout only: a long food name ellipsises inside the chip rather than pushing it past the page.
  usualChipText: { flexShrink: 1 },
  season: { paddingVertical: pv.space.sm },
  // Per-meal "mark eaten" (food audit item 1): a quiet caption and one text action, no colour judgement.
  plannedRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: pv.space.sm },
  plannedText: { flex: 1 },
  markEaten: { flexShrink: 0 },
});
