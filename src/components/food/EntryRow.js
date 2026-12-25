import { useCallback, useRef } from 'react';
import { View, StyleSheet } from 'react-native';
import Swipeable from 'react-native-gesture-handler/Swipeable';
import Type from '../Type';
import Icon from '../Icon';
import Press from '../Press';
import { redesignTokens } from '../../styles/theme';
import useTheme from '../../hooks/useTheme';
import { formatEnergy, energyUnitLabel, toEnergy } from '../../lib/format';
import useAppStore from '../../store/useAppStore';
import * as haptics from '../../lib/haptics';
import { displayFoodNote } from '../../lib/food/entryNote';
import { syncRowLine, isSyncRef, syncedRowName } from '../../lib/food/trackerSync/sources';
import useStackAtLargeText from '../../hooks/useStackAtLargeText';
import { plural } from '../../lib/displayFormat';
import useHideNumbers from '../../hooks/useHideNumbers';

const pv = redesignTokens;

export function friendlyFoodName(entry) {
  if (entry?._name && typeof entry._name === 'string') return entry._name;
  const ref = entry?.food_ref ?? '';
  // A tracker's unnamed group reads as the tracker, never "Meal".
  const synced = syncedRowName(entry);
  if (synced) return synced;
  // D230 R20: a quick add has no food to name it, so its note IS its name.
  if (ref.startsWith('quick:')) return displayFoodNote(entry?.note) ?? 'Quick add';
  if (ref.startsWith('custom:')) return 'Custom food';
  return 'Food';
}

export function EntryRow({
  entry, onEdit,
  selectionMode = false, selected = false, onLongPress, onToggleSelect,
  readOnly = false,
  // Ultimate-Audit item 15 (D22 15a, timeline food logging): the meal name
  // as a small quiet tag on the row, replacing the old per-meal card header
  // now that the flat chronological timeline has no meal card to carry it.
  // Undefined/null when the caller has no meal context (kept optional so
  // every existing render of EntryRow that never passed this stays
  // byte-identical).
  mealLabel = null,
  // P9 TalkBack: swipe-to-delete is a pan gesture TalkBack captures for
  // navigation, so the row exposes delete as a screen-reader custom action
  // (TalkBack actions menu) when the parent provides a delete handler.
  onAccessibilityDelete = null,
  // s2 / F-257 (owner answer 11 Dec 2026): under the wider safety chain the
  // row shows and says the food and its amount only, no calorie or macro figure.
  figuresWithheld: withheld = false,
}) {
  const hidden = useHideNumbers();
  const figuresWithheld = withheld || hidden;
  // CP-10 theming batch (component sweep, 2026-07-10): live theme.
  const t = useTheme();
  // N2 (LOC-977): at large text the amount drops under the full name, as the approved meal rows draw it.
  const stacked = useStackAtLargeText();
  const energyUnit = useAppStore((s) => s.accessibility?.energyUnit ?? 'kcal');
  const kcal = Math.round(entry.kcal ?? 0);
  const p = Math.round(entry.protein_g ?? 0);
  const c = Math.round(entry.carbs_g ?? 0);
  const f = Math.round(entry.fat_g ?? 0);
  const name = friendlyFoodName(entry);
  const brand = entry?._brand ?? null;
  // D230 R20: the note as one quiet line under the meta line. A quick add
  // already shows its note as its name, so it is not repeated here.
  const noteLine = (entry?.food_ref ?? '').startsWith('quick:') ? null : displayFoodNote(entry?.note);
  // Quick-add entries carry macros directly with no meaningful gram weight.
  const isQuick = (entry?.food_ref ?? '').startsWith('quick:');
  // The eaten time (Ultimate-Audit item 15, D22 15b) is shown in the entry sheet a tap opens (EatenTimePicker);
  // a bulk-confirmed entry carries no eaten_at and shows no false time there.
  // A recipe whose grams are not grams of the cooked dish reads in servings
  // (founder ruling 2026-10-16, cooked weight; the Diary sets `_portion`).
  const amountText = isQuick ? null : (entry?._portion ?? `${Math.round(entry.quantity_g)} g`);
  // D230 R15/R16 (4.3): the caption reads "8 P · 36 C · 5 F"; the row's
  // spoken label says the same thing in words, never the letters. Food Diary
  // audit 2026-10-16, item 12: "1 gram of protein" (never "1 grams
  // protein") and the energy as a word ("265 calories", never "265 kcal").
  const spokenMacros = `${p} ${plural(p, 'gram')} of protein, ${c} carbs, ${f} fat`;
  const energyValue = toEnergy(kcal, energyUnit);
  const energyWord = energyUnit === 'kj'
    ? (energyValue === 1 ? 'kilojoule' : 'kilojoules')
    : (energyValue === 1 ? 'calorie' : 'calories');
  const energy = `${formatEnergy(kcal, energyUnit)} ${energyWord}`;
  // Item 11 (food Diary audit 2026-10-16): a planned row (added ahead from a
  // plan, not eaten yet) reads differently from an eaten one: a quiet
  // "Planned" label in secondary ink, and said in the row's label.
  const isPlanned = !!entry?.is_planned;
  const spokenPlanned = isPlanned ? ' Planned, not eaten yet.' : '';
  // Tracker sync: where a synced row came from (its note is already its name).
  // A synced row with no link and no macros at all came as calories only.
  const macrosKnown = entry?._macrosKnown ?? (isSyncRef(entry?.food_ref)
    && !entry?.protein_g && !entry?.carbs_g && !entry?.fat_g ? false : undefined);
  const syncLine = syncRowLine(entry?.food_ref, macrosKnown);
  const spokenNote = `${noteLine ? ` Note: ${noteLine}${/[.!?]$/.test(noteLine) ? '' : '.'}` : ''}${syncLine ? ` ${syncLine}.` : ''}`;
  // Item 9 (campaign 2026-07-10): weight_state (raw/cooked/as_weighed) only
  // showed in FoodDetailSheet's edit sheet before. A quiet inline chip on
  // the row itself surfaces the weighing basis without opening the sheet --
  // but ONLY when it was explicitly set to raw or cooked; the as_weighed
  // default (or a missing value on older rows) shows nothing, so the vast
  // majority of rows carry no extra noise. ED-safety bound: this states the
  // weighing basis only, neutral tokens (no colour-coding, no calorie/
  // portion emphasis), same idiom as the mealTag chip below.
  const weightStateLabel = entry?.weight_state === 'raw'
    ? 'Raw'
    : entry?.weight_state === 'cooked'
      ? 'Cooked'
      : null;
  // The approved Diary food row (LOC-865 piece 8, F-265): the food on the left, "70 g · 265 kcal" on the
  // right, one line, no per-row rule (the meal is ruled, not each food). What the old two-line row carried
  // is kept: the P / C / F figures and the time move into the entry sheet that a tap opens (and the row's
  // spoken label still says the macros); the planned, raw / cooked, brand and note facts sit on one quiet
  // second line only when the row has them.
  const figure = [amountText, figuresWithheld ? null : `${formatEnergy(kcal, energyUnit)} ${energyUnitLabel(energyUnit)}`].filter(Boolean).join(' \u00b7 ');
  // What the row says: the food, then its figures unless they are withheld (then its amount, if it has one).
  const spokenFigures = figuresWithheld
    ? (amountText ? `, ${amountText}` : '')
    : `, ${energy}${macrosKnown === false ? '' : `, ${spokenMacros}`}`;
  const facts = [isPlanned ? 'Planned' : null, weightStateLabel, brand, noteLine, syncLine, mealLabel].filter(Boolean).join(' \u00b7 ');
  return (
    <Press
      style={[styles.entryRow, { backgroundColor: selected ? t.colors.surface2 : t.colors.surface }]}
      // E10 read-only lapse views: a view-only row carries no edit, selection
      // or long-press affordance; it is a plain fact of what was logged.
      // Haptics completion pass (2026-07-10, campaign item 5): a tap either
      // opens the edit sheet or toggles multi-select, both neutral
      // "row-opens-sheet"/selection interactions, never the food-log write
      // itself.
      onPress={readOnly ? undefined : () => { haptics.selection(); (selectionMode ? onToggleSelect : onEdit)?.(); }}
      onLongPress={readOnly ? undefined : onLongPress}
      delayLongPress={300}
      disabled={readOnly}
      accessibilityActions={!readOnly && onAccessibilityDelete
        ? [{ name: 'delete', label: 'Delete entry' }]
        : undefined}
      onAccessibilityAction={!readOnly && onAccessibilityDelete
        ? (e) => { if (e.nativeEvent.actionName === 'delete') onAccessibilityDelete(); }
        : undefined}
      // D230 R20 (Wave 4 review, item 11): the note line is said too, so a
      // screen reader hears what a sighted person reads under the meta line.
      // A quick add's note is already its name, so it is not said twice.
      label={
        readOnly
          ? `${name}${spokenFigures}.${spokenPlanned}${spokenNote}`
          : selectionMode
            ? `${name}${spokenFigures}.${spokenPlanned}${spokenNote} ${selected ? 'Selected' : 'Not selected'}. Tap to toggle.`
            // A followed tracker's meal opens details, not the editor.
            : `${name}${spokenFigures}.${spokenPlanned}${spokenNote} ${entry._synced ? 'Tap for details.' : 'Tap to edit.'}`
      }
      // D94 (Campaign 3, Phase 10): the long press is now an accelerator
      // (the edit sheet carries the visible route), but screen-reader users
      // deserve the same shortcut disclosure sighted users get by habit.
      accessibilityHint={selectionMode || readOnly ? undefined : 'Press and hold to select several entries.'}
    >
      {selectionMode ? (
        <SelectionBox selected={selected} />
      ) : null}
      <View style={styles.entryMain}>
        <View style={[styles.line, stacked && styles.lineStacked]}>
          {/* Item 13 (food Diary audit 2026-10-16): two lines, so a name is
              read at the largest text size rather than cut to "Porridge...".
              N2 (LOC-977): stacked, the name is read whole and the amount sits under it. */}
          <Type role="body" numberOfLines={stacked ? undefined : 2} style={styles.entryName}>{name}</Type>
          <Type role="detail" tone="muted" style={[styles.figure, stacked && styles.figureStacked]}>{figure}</Type>
        </View>
        {facts ? <Type role="detail" tone="muted" numberOfLines={1} ellipsizeMode="tail" style={styles.facts}>{facts}</Type> : null}
      </View>
      {/* A row that opens something carries a chevron (operability review fault 8). In select mode the tick
          circle on the left is the mark, so the chevron gives way; a view-only row opens nothing. */}
      {!selectionMode && !readOnly ? <RowChevron /> : null}
    </Press>
  );
}

/** The mark a diary row carries when a tap opens something. */
export function RowChevron() {
  const t = useTheme();
  return <View style={styles.chevron}><Icon name="chevron" role="inline" color={t.colors.textMuted} /></View>;
}

/** The multi-select tick box on a diary row. */
export function SelectionBox({ selected }) {
  const t = useTheme();
  return (
    <View style={[styles.checkbox, { borderColor: selected ? t.colors.primaryFill : t.colors.border, backgroundColor: selected ? t.colors.primaryFill : 'transparent' }]}>
      {selected ? <Icon name="check" role="inline" color={t.colors.onPrimary} /> : null}
    </View>
  );
}

/** Swipe to delete around a diary row. `children` gets the same delete for the row's screen-reader action. */
export function SwipeToDelete({ entry, onDelete, enabled, children }) {
  const t = useTheme();
  const ref = useRef(null);
  const renderRightActions = useCallback(() => (
    <Press
      style={[styles.swipeDelete, { backgroundColor: t.colors.error }]}
      label="Delete entry"
      onPress={() => onDelete?.(entry, () => ref.current?.close?.())}
    >
      <Icon name="trash-outline" role="row" color={t.colors.onPrimary} />
      <Type role="detail" tone="onInk">Delete</Type>
    </Press>
  ), [entry, onDelete, t.colors.error, t.colors.onPrimary]);
  return (
    <Swipeable
      ref={ref}
      renderRightActions={renderRightActions}
      overshootRight={false}
      rightThreshold={48}
      // E10 read-only lapse views: swipe-to-delete is a write; disabled entirely.
      enabled={enabled}
    >
      {children(() => onDelete?.(entry, () => ref.current?.close?.()))}
    </Swipeable>
  );
}

export function SwipeableEntryRow({
  entry, onEdit, onDelete,
  selectionMode = false, selected = false, onLongPress, onToggleSelect,
  readOnly = false,
  mealLabel = null,
  figuresWithheld = false,
}) {
  return (
    <SwipeToDelete entry={entry} onDelete={onDelete} enabled={!selectionMode && !readOnly}>
      {(remove) => (
        <EntryRow
          entry={entry}
          onEdit={onEdit}
          selectionMode={selectionMode}
          selected={selected}
          onLongPress={onLongPress}
          onToggleSelect={onToggleSelect}
          readOnly={readOnly}
          mealLabel={mealLabel}
          figuresWithheld={figuresWithheld}
          onAccessibilityDelete={remove}
        />
      )}
    </SwipeToDelete>
  );
}

export default EntryRow;

const styles = StyleSheet.create({
  // A flush list row. Its background (the page's own, or the selected tint) is set on the row from the theme,
  // so it is opaque and the swipe-to-delete action behind it is occluded as the row slides. The meal above it
  // draws the one hairline; the foods are not ruled.
  // N4 (LOC-977): the approved meal row is one body line and 8 dp of air (about 30 dp), not a 48 dp box. CEO ruling
  // (LOC-992, 10 Dec): keep the approved height; the whole row width stays tappable. No hitSlop: the Swipeable around
  // each row clips it on Android and the rows sit edge to edge, so it could never reach 48 dp.
  entryRow: {
    flexDirection: 'row', alignItems: 'center',
    paddingVertical: pv.space.xs,
  },
  // sweep-allow container-border: a selection checkbox is a control outline, never a container edge
  checkbox: {
    width: 22, height: 22, borderRadius: pv.round.secondary,
    borderWidth: 2,
    alignItems: 'center', justifyContent: 'center',
    marginRight: pv.space.md,
  },
  // The name column takes what the figure leaves; the figure never wraps mid-number.
  entryMain: { flex: 1, minWidth: 0 },
  line: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', columnGap: pv.space.md },
  entryName: { flexShrink: 1 },
  // Tabular figures, so a column of right-aligned kcal figures lines up (D230 4.3, pinned by numerals.p107.guard.test.js).
  figure: { flexShrink: 0, textAlign: 'right', fontVariant: ['tabular-nums'] },
  lineStacked: { flexDirection: 'column', alignItems: 'flex-start', justifyContent: 'flex-start', rowGap: pv.space.hair },
  figureStacked: { flexShrink: 1, textAlign: 'left' },
  facts: { marginTop: pv.space.xs / 2 },
  chevron: { marginLeft: pv.space.sm },
  swipeDelete: {
    width: 90,
    justifyContent: 'center',
    alignItems: 'center',
    gap: pv.space.xs,
  },
});
