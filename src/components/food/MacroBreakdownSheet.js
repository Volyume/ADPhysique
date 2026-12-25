import { View, StyleSheet, Pressable } from 'react-native';
import Text from '../Text';
import { fontWeight, spacing, fontFamily } from '../../styles/theme';
import useTheme from '../../hooks/useTheme';
import { formatEnergy, formatNumber, energyUnitLabel } from '../../lib/format';
import useAppStore from '../../store/useAppStore';
import * as haptics from '../../lib/haptics';
import BottomSheet from '../BottomSheet';
import Button from '../Button';
import { mealSlotLabel, slotOrder } from '../../lib/food/mealSlots';
import { TRACKER_LABEL, trackerOfRef } from '../../lib/food/trackerSync/sources';
import { plural } from '../../lib/displayFormat';
import useHideNumbers from '../../hooks/useHideNumbers';
import { HIDE_NUMBERS_COPY } from '../../lib/hideNumbers';
import { themedStyles } from '../../hooks/useThemedStyles';

/**
 * Sum each meal slot's macros from the day's enriched food_entries.
 * Returns one row per slot that has at least one entry, in canonical meal
 * order, plus a day total. Empty slots are dropped so the sheet shows what was
 * eaten, not a grid of zeros. Works for any slot key (numbered, legacy or
 * peri-workout), so nothing logged is left out of the breakdown.
 *
 * Planned is not eaten (D230 lead ruling on lane 1B's stop, 2026-10-16): a
 * planned, unconfirmed row (`is_planned`) is skipped, so a meal's row and
 * the Total here are the SAME eaten figures the rings card shows (the
 * rollup, the export and the goal readers already exclude planned rows;
 * this sheet was the one reader that summed them). A meal holding only
 * planned rows has nothing eaten and is dropped like an empty one; the
 * sheet's planned line (`hasPlanned`) says why.
 */
export function mealBreakdown(entries = []) {
  const bySlot = {};
  const total = { kcal: 0, protein: 0, carbs: 0, fat: 0, count: 0 };
  for (const e of entries) {
    if (e?.is_planned) continue;
    // A tracker's food is its own line under the tracker's name, as on the Meals card.
    const tracker = trackerOfRef(e?.food_ref);
    const slot = tracker ? `sync:${tracker}` : e?.meal_slot;
    if (!bySlot[slot]) bySlot[slot] = { kcal: 0, protein: 0, carbs: 0, fat: 0, count: 0 };
    const s = bySlot[slot];
    s.kcal += e.kcal ?? 0;
    s.protein += e.protein_g ?? 0;
    s.carbs += e.carbs_g ?? 0;
    s.fat += e.fat_g ?? 0;
    s.count += 1;
    total.kcal += e.kcal ?? 0;
    total.protein += e.protein_g ?? 0;
    total.carbs += e.carbs_g ?? 0;
    total.fat += e.fat_g ?? 0;
    total.count += 1;
  }
  // Tracker lines lead, as their blocks do on the Meals card.
  const trackerLabel = (key) => (key.startsWith('sync:') ? TRACKER_LABEL[key.slice(5)] : null);
  const order = (key) => (trackerLabel(key) ? -1 : slotOrder(key));
  const rows = Object.keys(bySlot)
    .sort((a, b) => order(a) - order(b) || a.localeCompare(b))
    .map((key) => ({ key, label: trackerLabel(key) ?? mealSlotLabel(key), ...round(bySlot[key]) }));
  return { rows, total: round(total) };
}

function round(s) {
  return {
    kcal: Math.round(s.kcal),
    protein: Math.round(s.protein),
    carbs: Math.round(s.carbs),
    fat: Math.round(s.fat),
    count: s.count,
  };
}

// Atwater factors (kcal per gram): protein 4, carbs 4, fat 9. Used for the
// descriptive %-of-calories split. This is purely DESCRIPTIVE of what was
// eaten, no target, no colour judgement.
//
// Food Diary audit 2026-10-16, item 9: each meal used to carry TWO energy
// figures ("677 kcal" and "31x4 + 98x4 + 19x9 = 687 kcal"), and the second
// never matched the ring, because the stored energy of a food is its label's,
// not its macros times 4, 4 and 9. No ruling (D230 R3, R4, R15) asks for the
// formula, so it is gone: the meal's figure is the stored energy, the one the
// ring and the meal card show, with thousands grouping ("2,246 kcal").
function MacroLine({ kcal, protein, carbs, fat, energyUnit, notSentBy = null, noMacrosFrom = null }) {
  // CP-10 theming batch (component sweep, 2026-07-10): live theme.
  const t = useTheme();
  const styles = themedStyles(buildStyles, t);
  const hidden = useHideNumbers();
  if (hidden) return <View style={styles.macroCell}><Text style={styles.rowMacros}>{HIDE_NUMBERS_COPY.word}</Text></View>;
  const pKcal = protein * 4;
  const cKcal = carbs * 4;
  const fKcal = fat * 9;
  const macroKcal = pKcal + cKcal + fKcal;
  // R15 (D230): the split in words, the macros spaced, a middle dot between
  // facts; the same grammar as the rings card and the diary rows.
  const split = macroKcal > 0
    ? `${Math.round((pKcal / macroKcal) * 100)}% protein · ${Math.round((cKcal / macroKcal) * 100)}% carbs · ${Math.round((fKcal / macroKcal) * 100)}% fat`
    : null;
  // Calories-only tracker food with nothing else in the figure: 0 g would be a claim nobody made.
  if (notSentBy) {
    return (
      <View style={styles.macroCell}>
        <Text style={styles.rowMacros}>
          {formatEnergy(kcal, energyUnit)} {energyUnitLabel(energyUnit)} · Not sent by {notSentBy}
        </Text>
      </View>
    );
  }
  const missing = noMacrosFrom ? `plus food from ${noMacrosFrom} with no macros` : null;
  return (
    <View style={styles.macroCell}>
      <Text
        style={styles.rowMacros}
        accessibilityLabel={`${formatEnergy(kcal, energyUnit)} ${energyUnit === 'kj' ? 'kilojoules' : 'calories'}, ${formatNumber(protein)} ${plural(protein, 'gram')} of protein, ${formatNumber(carbs)} carbs, ${formatNumber(fat)} fat`}
      >
        {formatEnergy(kcal, energyUnit)} {energyUnitLabel(energyUnit)} · {formatNumber(protein)} P · {formatNumber(carbs)} C · {formatNumber(fat)} F
      </Text>
      {split ? (
        <Text style={styles.rowMacroSplit}>{split} of calories{missing ? `, ${missing}` : ''}</Text>
      ) : null}
    </View>
  );
}

/**
 * Tapping the macro rings opens this (GAP row 27): a per-meal macro
 * breakdown for the day on view. Read-only; tap a meal slot to do
 * anything with it is handled back on the diary itself.
 *
 * `hasPlanned` (R3, D230 food level-up): true when the day holds any planned
 * (unconfirmed) entries. The sheet then carries ONE quiet line saying what
 * planned means. This is the on-demand home of the fact the Diary's rings card
 * used to state as a standing line; the caller (DiaryScreen) derives the flag
 * from its existing `plannedCount`, the sheet does not infer it.
 */
export default function MacroBreakdownSheet({ visible, entries, dateLabel, onClose, onSelectMeal, hasPlanned = false, noMacrosRef = null }) {
  // CP-10 theming batch (component sweep, 2026-07-10): live theme.
  const t = useTheme();
  const styles = themedStyles(buildStyles, t);
  const { rows, total } = mealBreakdown(entries);
  // The day's calories-only tracker, if it has one (the rollup's calories_only_ref).
  const noMacrosFrom = TRACKER_LABEL[trackerOfRef(noMacrosRef)] ?? null;
  const noMacros = (r) => !r.protein && !r.carbs && !r.fat;
  // Energy DISPLAY unit (kcal | kj). Display-only: the rollup kcal values stay
  // kcal; only the rendered energy number + label convert.
  const energyUnit = useAppStore((s) => s.accessibility?.energyUnit ?? 'kcal');

  return (
    <BottomSheet visible={visible} onClose={onClose} scroll accessibilityLabel="Macro breakdown by meal">
      <View style={styles.header}>
        <Text accessibilityRole="header" style={styles.title}>By meal</Text>
        {dateLabel ? <Text style={styles.subtitle}>{dateLabel}</Text> : null}
      </View>

      {hasPlanned ? (
        <Text style={styles.plannedNote}>
          Planned food is added ahead. It counts once you mark it as eaten.
        </Text>
      ) : null}

      {rows.length === 0 ? (
        <Text style={styles.empty}>Nothing logged yet. Your macro breakdown will appear here.</Text>
      ) : (
        <View>
          {rows.map((r) => (
            // F-6: tap a meal to jump to its card on the diary (no longer a
            // read-only dead-end). Falls back to a plain row when no handler.
            <Pressable
              key={r.key}
              style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}
              onPress={onSelectMeal ? () => { haptics.selection(); onSelectMeal(r.key); } : undefined}
              disabled={!onSelectMeal}
              accessibilityRole={onSelectMeal ? 'button' : undefined}
              accessibilityLabel={onSelectMeal ? `Go to ${r.label}` : undefined}
            >
              <Text style={styles.rowLabel}>{r.label}</Text>
              <MacroLine
                kcal={r.kcal}
                protein={r.protein}
                carbs={r.carbs}
                fat={r.fat}
                energyUnit={energyUnit}
                notSentBy={noMacrosFrom && r.key.startsWith('sync:') && noMacros(r) ? r.label : null}
              />
            </Pressable>
          ))}
          <View style={[styles.row, styles.totalRow]}>
            <Text style={styles.totalLabel}>Total</Text>
            <MacroLine
              kcal={total.kcal}
              protein={total.protein}
              carbs={total.carbs}
              fat={total.fat}
              energyUnit={energyUnit}
              notSentBy={noMacros(total) ? noMacrosFrom : null}
              noMacrosFrom={noMacrosFrom}
            />
          </View>
        </View>
      )}

      {/* Item 13 (food Diary audit 2026-10-16): a large bold "Done" on a plain
          surface read as a heading; it is the house Button now. */}
      <Button
        title="Done"
        variant="secondary"
        onPress={() => { haptics.selection(); onClose?.(); }}
        accessibilityLabel="Done"
        style={styles.doneBtn}
      />
    </BottomSheet>
  );
}

function buildStyles(t) {
  return StyleSheet.create({
    header: { marginBottom: spacing.md },
    title: {
      fontSize: t.fontSize.lg,
      fontFamily: fontFamily.semibold,
      fontWeight: fontWeight.semibold,
      color: t.colors.textPrimary,
    },
    subtitle: { fontSize: t.fontSize.sm, marginTop: spacing.xxs, color: t.colors.textMuted },
    // R3 (D230): the one quiet line about planned food. A sentence, so it wears
    // a body role and wraps (never clamped), in the muted ink of a fact.
    plannedNote: { marginBottom: spacing.md, ...t.type.bodySm, color: t.colors.textMuted },
    // Wraps at the largest text size: the figures go under the meal's name.
    row: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'space-between',
      alignItems: 'center',
      columnGap: spacing.md,
      paddingVertical: spacing.md,
      borderBottomWidth: 1,
      borderBottomColor: t.colors.borderSubtle,
    },
    rowLabel: {
      fontSize: t.fontSize.md,
      fontFamily: fontFamily.medium,
      fontWeight: fontWeight.medium,
      color: t.colors.textPrimary,
    },
    macroCell: { alignItems: 'flex-end', flexShrink: 1, marginLeft: 'auto' },
    rowMacros: { fontSize: t.fontSize.sm, color: t.colors.textMuted },
    // Descriptive sub-line: the %-of-calories split. Factual, neutral colour.
    rowMacroSplit: {
      fontSize: t.fontSize.xs,
      marginTop: spacing.xxs,
      fontVariant: ['tabular-nums'],
      textAlign: 'right',
      color: t.colors.textMuted,
    },
    totalRow: { borderBottomWidth: 0, marginTop: spacing.xs },
    totalLabel: {
      fontSize: t.fontSize.md,
      fontFamily: fontFamily.bold,
      fontWeight: fontWeight.bold,
      color: t.colors.textPrimary,
    },
    empty: { fontSize: t.fontSize.sm, paddingVertical: spacing.lg, textAlign: 'center', color: t.colors.textSecondary },
    // Layout only: the house Button owns its look.
    doneBtn: { marginTop: spacing.lg },
  });
}


