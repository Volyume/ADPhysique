import { View, StyleSheet } from 'react-native';
import Type from '../Type';
import Icon from '../Icon';
import Press from '../Press';
import { spacing } from '../../styles/theme';
import { touchTarget } from '../../styles/layout';
import useTheme from '../../hooks/useTheme';
import { energyUnitLabel, formatEnergy, spokenEnergy } from '../../lib/format';
import { resolveServingG, scaleMacros } from '../../lib/food/macros';
import useAppStore from '../../store/useAppStore';
import { plural } from '../../lib/displayFormat';
import useHideNumbers from '../../hooks/useHideNumbers';
import { shown } from '../../lib/hideNumbers';

// O18 (comprehension/trust audit 2026-08-06): 'OFF' read as "food gone off"
// to a first-time user (it is the Open Food Facts source code). Readable
// short form here; the rest were already plain-language.
// D230 R15 (food level-up 2026-10-16): one source vocabulary across the food
// area, every source named, none abbreviated into jargon ("Snapped" and "You"
// read as nothing in particular; a curated staple and a recipe had no name).
export const SOURCE_LABEL = {
  off: 'Food Facts',
  cofid: 'CoFID',
  usda: 'USDA',
  user_ocr: 'From a label',
  custom: 'Yours',
  curated: 'Volyume',
  recipe: 'Recipe',
};

// Per-100g foods (curated staples, some database rows) carry no serving
// size. Fall back to a 100g basis so the row shows "100g - X kcal" rather
// than "nullg".
export function servingGrams(food) {
  return food?.serving_g && food.serving_g > 0 ? food.serving_g : 100;
}

export function kcalForServing(food) {
  if (!food) return null;
  return Math.round((food.kcal_100g ?? 0) * servingGrams(food) / 100);
}

// A saved meal's row stands for the whole meal (resolveSlotRecentRefs gives it
// the meal's totals on a 100 g basis and a "3 foods" label), not one food.
function isSavedMealRow(food) {
  return food?.savedMealId != null
    || (typeof food?.food_ref === 'string' && food.food_ref.startsWith('meal:'));
}

// A serving label that already states its own amount ("30 g", "1 slice
// (36g)", "250ml", the free text Open Food Facts carries) is shown as it is.
const AMOUNT_IN_LABEL = /\d\s*(g|ml|kg|l)\b/i;
// A label that is only a unit (a custom drink's "ml") names the unit of the
// serving figure itself.
const UNIT_ONLY_LABEL = /^(g|ml)$/i;
// A label that starts with its own count ("1 slice", "2 tbsp", "½ cup").
const COUNTED_LABEL = /^[\d½¼¾]/;

/**
 * D230 R6: the portion a search row shows, which is exactly the portion its
 * "+" adds to the foods to log. Both read resolveServingG (the remembered
 * portion for this meal, else one named serving, else 100 g), so the figure
 * on the row and the amount the tap writes can never disagree.
 *
 * "1 slice (36 g)" when the amount is one named serving, "60 g" otherwise; a
 * saved meal shows its own label ("3 foods"). `spoken` is the same portion in
 * words for the row's accessibility label.
 */
export function rowPortion(food) {
  // A recipe logged in servings only has no gram amount of its own: the row
  // says "1 serving" and the one-tap add is exactly that serving.
  if (food?.servings_only === true && Number(food?.serving_g) > 0) {
    return { grams: Number(food.serving_g), text: '1 serving', spoken: '1 serving' };
  }
  const grams = resolveServingG(food);
  if (isSavedMealRow(food)) {
    const label = food?.serving_label || 'Saved meal';
    return { grams, text: label, spoken: label };
  }
  const servingG = Number(food?.serving_g) || 0;
  const label = typeof food?.serving_label === 'string' ? food.serving_label.trim() : '';
  if (servingG > 0 && label && Math.abs(grams - servingG) < 0.5) {
    const sg = Math.round(servingG);
    if (UNIT_ONLY_LABEL.test(label)) {
      const unit = label.toLowerCase();
      return { grams, text: `${sg} ${unit}`, spoken: `${sg} ${unit === 'ml' ? 'millilitres' : 'grams'}` };
    }
    if (AMOUNT_IN_LABEL.test(label)) return { grams, text: label, spoken: label };
    const counted = COUNTED_LABEL.test(label) ? label : `1 ${label}`;
    return { grams, text: `${counted} (${sg} g)`, spoken: `${counted}, ${sg} grams` };
  }
  const g = Math.round(grams);
  return { grams, text: `${g} g`, spoken: `${g} ${plural(g, 'gram')}` };
}

// `preference`: 'fav' | 'dislike' | null. 'dislike' is the user's
// "don't suggest this" instruction (Campaign 17B job 8: one name for it
// across Diary, Search and Meal Plan). When set, the row
// renders muted text + a small cross-circle next to the name to
// signal "you've said you don't eat this". Tapping still works
// (the user can deliberately log a disliked food); it only
// affects coach suggestions and the Favourites surface.
//
// D230 R6 (food level-up 2026-10-16): the row speaks the diary row's grammar
// (EntryRow). Line one is the name, with a small ink star when it is a
// favourite; line two is the brand, the portion and its energy ("Hovis ·
// 1 slice (36 g) · 89 kcal"), with the source last; line three is the
// macros for that same portion in a quiet caption ("4 P · 17 C · 1 F"),
// spoken in words ("4 grams protein, 17 carbs, 1 fat"). The "+" adds that
// portion in one tap: an ink glyph on a 48 dp target. A "don't suggest" row
// carries no "+" (a food the person has asked not to be offered is not
// offered in one tap); a tap on the row body still opens the sheet.
export default function FoodRow({
  food,
  isFav,
  preference,
  onPress,
  onLongPress,
  onAdd,
  addAccessibilityLabel,
  // 'plate' (default): "+" adds to the foods to log. 'log': "+" logs the row's portion straight
  // away (the Recent / Favourites / Often one-tap re-log), so the hint says so.
  addMode = 'plate',
  longPressHint,
  // D138: a plain edit affordance for a custom food (the Custom tab only).
  // A trailing pencil, matching the house pattern of a small icon button
  // beside a row's primary control (see LoggedSetRow's edit chrome) rather
  // than overloading the existing long-press (already the favourite/exclude
  // preference cycle).
  onEdit,
  editAccessibilityLabel,
  // LOC-1024 (F-260): a line under the macros when the food's name matches an allergen the person set.
  allergenLine = null,
  // The row's swipe actions as accessibility actions (src/components/SwipeActionsRow.js): { accessibilityActions, onAccessibilityAction }.
  swipeA11y = null,
}) {
  const t = useTheme();
  const sourceTag = SOURCE_LABEL[food.source] ?? null;
  // Energy DISPLAY unit (kcal | kj) is applied here, at the render sites
  // only; the maths stays in kcal.
  const energyUnit = useAppStore((s) => s.accessibility?.energyUnit ?? 'kcal');
  const portion = rowPortion(food);
  const macros = scaleMacros(food, portion.grams);
  const kcal = Math.round(macros.kcal ?? 0);
  const p = Math.round(macros.proteinG ?? 0);
  const c = Math.round(macros.carbsG ?? 0);
  const f = Math.round(macros.fatG ?? 0);
  // Food audit follow-up 2026-10-16: the row SPEAKS "calories" ("kilojoules" in
  // kJ), the word EntryRow uses, never "kcal" or "kilocalories"; the visible
  // text keeps the unit label.
  const hidden = useHideNumbers();
  const energyText = shown(hidden, `${formatEnergy(kcal, energyUnit)} ${energyUnitLabel(energyUnit)}`);
  const metaLine = [food.brand || null, portion.text, energyText, sourceTag].filter(Boolean).join(' · ');
  const spokenMacros = `${p} ${plural(p, 'gram')} of protein, ${c} carbs, ${f} fat`;
  // Back-compat: callers that still pass `isFav` get the legacy
  // star-only behaviour. New callers pass `preference`.
  const pref = preference ?? (isFav ? 'fav' : null);
  const isDislike = pref === 'dislike';
  const showAdd = typeof onAdd === 'function' && !isDislike;
  const a11yPref = pref === 'fav' ? ' Starred.'
    : pref === 'dislike' ? ' Not suggested.'
    : '';
  const a11yBrand = food.brand ? `, ${food.brand}` : '';
  // LOC-865 (F-321, F-331): the approved food row. A hairline row on the page, no box: the
  // name, then the portion line and the macro line in muted detail, then the one-tap add or the
  // chevron. The page gives the side padding; every control is a full 48 dp target.
  const mutedLine = isDislike ? t.colors.textMuted : undefined;
  return (
    <Press
      label={`${food.name}${a11yBrand}, ${portion.spoken}${shown(hidden, `, ${spokenEnergy(kcal, energyUnit)}, ${spokenMacros}`, '')}.${a11yPref}${allergenLine ? ` ${allergenLine}.` : ''}`}
      onPress={onPress}
      onLongPress={onLongPress}
      accessibilityActions={swipeA11y?.accessibilityActions}
      onAccessibilityAction={swipeA11y?.onAccessibilityAction}
      accessibilityHint={onLongPress ? (longPressHint ?? 'Long-press to cycle favourite, Don\'t suggest again, neutral') : undefined}
      style={[styles.row, { borderBottomColor: t.colors.borderSubtle }]}
    >
      <View style={styles.rowMain}>
        <View style={styles.nameRow}>
          <Type
            role="label"
            numberOfLines={2}
            style={[styles.rowName, isDislike && { color: mutedLine, textDecorationLine: 'line-through' }]}
          >
            {food.name}
          </Type>
          {pref === 'fav' ? (
            <View style={styles.star} importantForAccessibility="no" accessibilityElementsHidden>
              <Icon name="star" role="inline" color={t.colors.textPrimary} />
            </View>
          ) : null}
        </View>
        <Type role="detail" tone="muted" numberOfLines={2} style={styles.rowLine}>{metaLine}</Type>
        {hidden ? null : <Type role="detail" tone="muted" numberOfLines={1} style={styles.rowLine}>{`${p} P · ${c} C · ${f} F`}</Type>}
        {allergenLine ? (
          <View style={styles.allergenLine}>
            <Icon name="warning-outline" role="inline" color={t.colors.textPrimary} />
            <Type role="detail" style={styles.allergenText}>{allergenLine}</Type>
          </View>
        ) : null}
      </View>
      {pref === 'dislike' ? (
        <View style={styles.rowChevron} importantForAccessibility="no" accessibilityElementsHidden>
          <Icon name="close-circle" role="inline" color={t.colors.textMuted} />
        </View>
      ) : null}
      {onEdit ? (
        <Press
          label={editAccessibilityLabel || `Edit ${food.name}`}
          onPress={onEdit}
          style={styles.glyph}
        >
          <Icon name="pencil-outline" role="inline" color={t.colors.textMuted} />
        </Press>
      ) : null}
      {showAdd ? (
        <Press
          label={addAccessibilityLabel || `Add ${food.name}`}
          onPress={onAdd}
          accessibilityHint={addMode === 'log' ? `Adds ${portion.spoken} now. You can undo it.` : `Adds ${portion.spoken} to the foods to log.`}
          style={styles.glyph}
        >
          <Icon name="plus" role="control" color={t.colors.textPrimary} />
        </Press>
      ) : (
        <View style={styles.rowChevron} importantForAccessibility="no" accessibilityElementsHidden>
          <Icon name="chevron" role="inline" color={t.colors.textMuted} />
        </View>
      )}
    </Press>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row', alignItems: 'center',
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    minHeight: 64,
  },
  rowMain: { flex: 1, minWidth: 0, paddingRight: spacing.sm },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  rowName: { flexShrink: 1 },
  star: { flexShrink: 0 },
  rowLine: { marginTop: spacing.xxs },
  allergenLine: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginTop: spacing.xxs },
  allergenText: { flexShrink: 1 },
  // The add and edit glyphs are bare ink or muted glyphs on a full 48 dp target (no pill).
  glyph: {
    width: touchTarget.minimum,
    height: touchTarget.minimum,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowChevron: { marginLeft: spacing.xs },
});
