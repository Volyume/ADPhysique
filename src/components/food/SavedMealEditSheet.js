import { useEffect, useMemo, useState } from 'react';
import { View, StyleSheet } from 'react-native';
import Text from '../Text';
import { fontSize, spacing, type } from '../../styles/theme';
import useTheme from '../../hooks/useTheme';
import BottomSheet from '../BottomSheet';
import Button from '../Button';
import ButtonPair from '../ButtonPair';
import SectionLabel from '../SectionLabel';
import TextField from '../TextField';
import SavedMealItemRow, { RemovedNotice, useDraftList } from './SavedMealItemRow';
import { energyUnitLabel, formatEnergy, formatNumber } from '../../lib/format';
import { formatGrams } from '../../lib/displayFormat';
import { draftToItem, draftTotals } from '../../lib/food/savedMealItems';
import useHideNumbers from '../../hooks/useHideNumbers';

/**
 * SavedMealEditSheet: "Edit this meal" (D230 R12), the same list as the log
 * sheet turned into an editor. The person can rename the meal, change the
 * grams of a food, take a food out (with Undo in the sheet), and add a food.
 * "Save" hands { name, items } to the screen, which writes the meal's new
 * items_json and name in one updateSavedMeal call. Nothing is written until
 * then; "Cancel" leaves the meal exactly as it was.
 *
 * "Add a food" leaves the sheet for the food search (a round trip through route
 * params, as the recipe builder adds an ingredient). So the screen can bring
 * the sheet back with the food added, the sheet hands the screen its current
 * `{ name, drafts }` first; the screen passes that back as `seed` with the new
 * food appended.
 *
 * The name bound is the one saved-meal names already have (60 characters, as the
 * rename and the save-as-meal sheet set it). This component does no I/O.
 *
 * Props:
 *   visible     show / hide
 *   title       sheet title: 'Edit this meal' (default) or 'Create a saved meal' for a new one
 *   seed        { name, drafts } the starting state (a new seed replaces the sheet's state)
 *   names       Map<foodRef, { name }> | null  resolved names
 *   energyUnit  'kcal' | 'kj'
 *   saving      true while the write is in flight
 *   onClose     () => void   Cancel
 *   onAddFood   ({ name, drafts }) => void
 *   onSave      ({ name, items }) => void
 */
export const SAVED_MEAL_NAME_MAX = 60;

export default function SavedMealEditSheet({
  visible, seed, title = 'Edit this meal', names = null, energyUnit = 'kcal', saving = false, onClose, onAddFood, onSave,
}) {
  const t = useTheme();
  const hidden = useHideNumbers();
  const live = useMemo(() => buildLiveStyles(t), [t]);
  const [name, setName] = useState(seed?.name ?? '');
  // Lead ruling 2026-12-23: no "needs a food" message until a save has been tried with none.
  const [triedSave, setTriedSave] = useState(false);
  useEffect(() => { setName(seed?.name ?? ''); setTriedSave(false); }, [seed]);
  const { drafts, setGrams, remove, undoRemove, lastRemoved } = useDraftList(seed?.drafts);
  const totals = useMemo(() => draftTotals(drafts), [drafts]);
  const nameOf = (d) => names?.get?.(d.foodRef)?.name ?? d.name;
  const trimmed = name.trim();
  const canSave = trimmed.length > 0;
  const save = () => {
    if (drafts.length === 0) { setTriedSave(true); return; }
    onSave?.({ name: trimmed, items: drafts.map((d) => draftToItem(d, nameOf(d))) });
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      scroll
      keyboardAvoiding
      accessibilityLabel={title === 'Edit this meal' ? 'Edit saved meal' : title}
    >
      <Text style={[styles.title, live.title]} accessibilityRole="header">{title}</Text>
      <TextField
        value={name}
        onChangeText={setName}
        placeholder="Meal name"
        placeholderTextColor={t.colors.textMuted}
        maxLength={SAVED_MEAL_NAME_MAX}
        returnKeyType="done"
        accessibilityLabel="Meal name"
      />
      <View style={styles.section}>
        <SectionLabel>Foods</SectionLabel>
        {drafts.map((d) => (
          <SavedMealItemRow
            key={d.key}
            draft={d}
            name={nameOf(d)}
            energyUnit={energyUnit}
            onGrams={setGrams}
            onRemove={remove}
          />
        ))}
        <RemovedNotice name={lastRemoved ? nameOf(lastRemoved) : null} onUndo={undoRemove} />
        {drafts.length === 0 ? (triedSave ? (
          <Text style={[styles.note, live.note]} accessibilityLiveRegion="polite">
            {lastRemoved ? 'This meal needs at least one food. Add one or put one back.' : 'This meal needs at least one food. Add one to save it.'}
          </Text>
        ) : null) : hidden ? null : (
          <Text style={[styles.total, live.total]}>
            {`Total: ${formatEnergy(totals.kcal, energyUnit)} ${energyUnitLabel(energyUnit)}, ${formatGrams(formatNumber(Math.round(totals.protein)))} protein, ${formatGrams(formatNumber(Math.round(totals.carbs)))} carbs, ${formatGrams(formatNumber(Math.round(totals.fat)))} fat.`}
          </Text>
        )}
        <Button
          title="Add a food"
          variant="secondary"
          icon="add"
          onPress={() => onAddFood?.({ name, drafts })}
          disabled={saving}
        />
      </View>
      <ButtonPair
        equal
        alignTop
        reverseWhenStacked
        style={styles.actions}
        primary={<Button title="Cancel" variant="secondary" onPress={onClose} disabled={saving} />}
        secondary={(
          <Button
            title={seed?.mealId ? 'Save changes' : 'Save meal'}
            onPress={save}
            disabled={!canSave}
            disabledReason={saving || canSave ? undefined : 'Add a name to save'}
            loading={saving}
          />
        )}
      />
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  title: { ...type.title },
  section: { gap: spacing.sm, paddingTop: spacing.xs },
  note: { fontSize: fontSize.sm },
  total: { ...type.bodyStrong, fontSize: fontSize.sm },
  actions: { marginTop: spacing.xs },
});

function buildLiveStyles(t) {
  return {
    title: { ...t.type.title, color: t.colors.textPrimary },
    note: { color: t.colors.textMuted, fontSize: t.fontSize.sm },
    total: { ...t.type.bodyStrong, color: t.colors.textPrimary, fontSize: t.fontSize.sm },
  };
}
