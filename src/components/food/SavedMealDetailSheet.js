import { useCallback, useEffect, useMemo, useState } from 'react';
import { View, StyleSheet } from 'react-native';
import Text from '../Text';
import { fontSize, spacing, type } from '../../styles/theme';
import useTheme from '../../hooks/useTheme';
import BottomSheet from '../BottomSheet';
import Button from '../Button';
import SectionLabel from '../SectionLabel';
import Stepper from '../Stepper';
import SavedMealItemRow, { RemovedNotice, useDraftList } from './SavedMealItemRow';
import { energyUnitLabel, formatEnergy, formatNumber } from '../../lib/format';
import { formatGrams } from '../../lib/displayFormat';
import { clampItemGrams, draftsFromItems, draftTotals, scaleDrafts } from '../../lib/food/savedMealItems';
import { addTitle } from '../../lib/food/diaryGrouping';
import useHideNumbers from '../../hooks/useHideNumbers';

const PORTIONS_MIN = 0.5;
const PORTIONS_MAX = 4;
const PORTIONS_STEP = 0.5;
const fmtPortions = (p) => (Number.isInteger(p) ? String(p) : p.toFixed(1));

/**
 * SavedMealDetailSheet: a saved meal before it is logged (D230 R12, which
 * replaces the L05-MM1 read-only peek and the bare "Add saved meal?" prompt).
 *
 * Tapping a saved meal opens this sheet. It lists each food with its grams and
 * the energy for those grams. Each food has the house Stepper (10 g steps, 1 to
 * 5000 g) and a 48 dp control that takes it out, with Undo in the sheet before
 * anything is written. The live total sits under the list. The one primary
 * button, "Add to <meal>", hands the foods AS SHOWN to the screen, which writes
 * them in one call. The saved meal itself is never changed by logging; the
 * second button, "Edit this meal", hands the list as shown to the edit sheet.
 *
 * "Portions" (half to four) logs more or less of the whole meal: the list and
 * total follow it, and a weight changed by hand applies on top. It belongs to
 * this log only: the edit sheet is handed the list at one portion.
 *
 * Names arrive resolved (the caller makes one batched resolveFoodRefs read);
 * until then, or for a food the library no longer holds, the name stored with
 * the meal is shown. This component does no I/O.
 *
 * Adherence-neutral (CLAUDE.md ED-safety): plain numbers, no colour-coded
 * good/bad framing, no target comparison. Nothing here reads a safety state.
 *
 * Props:
 *   visible    show / hide
 *   meal       { id, name, items: [{ foodRef, name, quantityG, kcal, proteinG, carbsG, fatG, fibreG }] } | null
 *   names      Map<foodRef, { name }> | null  resolved names
 *   energyUnit 'kcal' | 'kj'
 *   mealLabel  the meal the foods go to, e.g. "Breakfast" (the button reads "Add to Breakfast"); null while the diary is one list ("Add")
 *   busy       true while the write is in flight
 *   onClose    () => void
 *   onConfirm  (drafts) => void  the foods as shown
 *   onEdit     (drafts) => void  start editing the meal from the list, at one portion
 */
export default function SavedMealDetailSheet({
  visible, meal, names = null, energyUnit = 'kcal', mealLabel = 'your diary', busy = false,
  onClose, onConfirm, onEdit,
}) {
  const t = useTheme();
  const hidden = useHideNumbers();
  const live = useMemo(() => buildLiveStyles(t), [t]);
  const seed = useMemo(() => draftsFromItems(meal?.items), [meal]);
  const { drafts: kept, remove, undoRemove, lastRemoved } = useDraftList(seed);
  const [portions, setPortions] = useState(1);
  // A weight set by hand, with the portions it was set at, so it keeps its share when they change.
  const [byHand, setByHand] = useState({});
  useEffect(() => { setPortions(1); setByHand({}); }, [seed]);
  const atPortions = useCallback((n) => scaleDrafts(kept, n).map((d) => {
    const own = byHand[d.key];
    return own ? { ...d, quantityG: clampItemGrams((own.grams * n) / own.portions) } : d;
  }), [kept, byHand]);
  const drafts = useMemo(() => atPortions(portions), [atPortions, portions]);
  const setGrams = useCallback((key, grams) => {
    setByHand((prev) => ({ ...prev, [key]: { grams: clampItemGrams(grams), portions } }));
  }, [portions]);
  const totals = useMemo(() => draftTotals(drafts), [drafts]);
  const nameOf = (d) => names?.get?.(d.foodRef)?.name ?? d.name;
  const hadItems = seed.length > 0;

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      scroll
      accessibilityLabel={meal ? `${meal.name} foods` : 'Saved meal foods'}
    >
      {meal ? (
        <>
          <Text style={[styles.title, live.title]} numberOfLines={2} accessibilityRole="header">{meal.name}</Text>

          {hadItems ? (
            <View style={styles.section}>
              <SectionLabel heading>In this meal</SectionLabel>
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
              {drafts.length === 0 ? (
                <Text style={[styles.note, live.note]}>
                  Every food has been taken out. Put one back to add this meal.
                </Text>
              ) : hidden ? null : (
                <Text style={[styles.total, live.total]}>
                  {`Total: ${formatEnergy(totals.kcal, energyUnit)} ${energyUnitLabel(energyUnit)}, ${formatGrams(formatNumber(Math.round(totals.protein)))} protein, ${formatGrams(formatNumber(Math.round(totals.carbs)))} carbs, ${formatGrams(formatNumber(Math.round(totals.fat)))} fat.`}
                </Text>
              )}
            </View>
          ) : (
            <Text style={[styles.note, live.note]}>No food-by-food detail is stored for this meal.</Text>
          )}

          {hadItems ? (
            <View style={styles.portions}>
              <SectionLabel>Portions</SectionLabel>
              <Stepper
                value={portions}
                onChange={setPortions}
                min={PORTIONS_MIN}
                max={PORTIONS_MAX}
                step={PORTIONS_STEP}
                label="Portions"
                formatValue={fmtPortions}
                valueLabel={`${fmtPortions(portions)} ${portions === 1 ? 'portion' : 'portions'}`}
                decreaseLabel="Fewer portions"
                increaseLabel="More portions"
              />
            </View>
          ) : null}

          <Button
            title={addTitle(mealLabel)}
            onPress={() => onConfirm?.(drafts)}
            disabled={drafts.length === 0}
            disabledReason={drafts.length > 0 || busy ? undefined
              : hadItems ? 'Put a food back to add this meal' : 'No foods are stored for this meal'}
            loading={busy}
          />
          <View style={styles.actions}>
            <Button title="Edit this meal" variant="secondary" onPress={() => onEdit?.(atPortions(1))} fullWidth={false} disabled={!hadItems || busy} />
            <Button title="Close" variant="secondary" onPress={onClose} fullWidth={false} />
          </View>
        </>
      ) : null}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  title: { ...type.title },
  section: { gap: spacing.sm, paddingTop: spacing.xs },
  portions: { gap: spacing.sm, alignItems: 'flex-start' },
  note: { fontSize: fontSize.sm },
  total: { ...type.bodyStrong, fontSize: fontSize.sm },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: spacing.sm, marginTop: spacing.xs },
});

function buildLiveStyles(t) {
  return {
    title: { ...t.type.title, color: t.colors.textPrimary },
    note: { color: t.colors.textMuted, fontSize: t.fontSize.sm },
    total: { ...t.type.bodyStrong, color: t.colors.textPrimary, fontSize: t.fontSize.sm },
  };
}
