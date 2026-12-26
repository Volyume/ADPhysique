import { useRef } from 'react';
import { View, StyleSheet } from 'react-native';
import Type from '../Type';
import Icon from '../Icon';
import Press from '../Press';
import Button from '../Button';
import SwipeActionsRow from '../SwipeActionsRow';
import { redesignTokens } from '../../styles/theme';
import useTheme from '../../hooks/useTheme';
import { formatEnergy, toEnergy } from '../../lib/format';
import useAppStore from '../../store/useAppStore';
import * as haptics from '../../lib/haptics';
import { displayFoodNote } from '../../lib/food/entryNote';
import { syncRowLine, isSyncRef, syncedRowName } from '../../lib/food/trackerSync/sources';
import useStackAtLargeText from '../../hooks/useStackAtLargeText';
import { plural } from '../../lib/displayFormat';
import useHideNumbers from '../../hooks/useHideNumbers';

const pv = redesignTokens;

/**
 * The one left and right edge every line inside a meal card shares: the panel's 16 inset, less the edge the card draws in
 * light (as Card and NavGroup do). Read at render, because the edge follows the theme. The lines carry it themselves, so
 * a swiped row's Delete reaches the card's own edge.
 */
export const mealInset = () => ({ paddingHorizontal: pv.space.lg - pv.color.panelEdgeWidth });

/**
 * The line between two rows of a food card, drawn outside the swipe so it never slides with a row. The workout logger's
 * set row is the standard (founder ruling 26 Dec 2026): 1 dp and the row's full width, never a hairline inset. The logger's
 * own line is 1.2:1 in dark, where its boxed fields do the separating; a food row has no boxes, so in dark the line takes
 * the tone of those boxes (`outlineQuiet`, 1.6:1 on the card). In light the card's line is the stronger of the two (1.9:1).
 */
export function MealRule() {
  const t = useTheme();
  const tone = t.resolvedTheme === 'light' ? pv.color.lineInPanel : pv.color.outlineQuiet;
  return <View style={[styles.rule, { backgroundColor: tone }]} />;
}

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
  // P9 TalkBack: swipe-to-delete is a pan gesture TalkBack captures for
  // navigation, so the row exposes delete as a screen-reader custom action
  // (TalkBack actions menu) when the parent provides a delete handler.
  onAccessibilityDelete = null,
  // The same for a new place in the list, which is otherwise a drag: `onMove('up' | 'down')`.
  onMove = null, canMoveUp = false, canMoveDown = false,
  // The hold that starts selecting is the list's own (FoodRows), so the row says it and offers it to a screen reader.
  onSelect = null,
  // A planned food's own "Mark as eaten" (the flat list; grouped, the meal has it).
  onMarkEaten = null,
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
  // A quick add already shows its note as its name, so it is not said twice.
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
  // The weighing basis is said only when it was set to raw or cooked, never the default.
  const spokenBasis = { raw: ' Weighed raw.', cooked: ' Weighed cooked.' }[entry?.weight_state] ?? '';
  const spokenNote = `${brand ? ` ${brand}.` : ''}${spokenBasis}${noteLine ? ` Note: ${noteLine}${/[.!?]$/.test(noteLine) ? '' : '.'}` : ''}${syncLine ? ` ${syncLine}.` : ''}`;
  // Two lines and no more (founder ruling 26 Dec 2026: "only show calories and service size right per ingredient"): the
  // food with its energy alone on the right, one column down the card, and under it the amount. The brand, the note, raw or
  // cooked and the macros are in the sheet a tap opens, and in the spoken label. "Planned" stays: it is a state, not data.
  // The number alone (founder ruling 26 Dec 2026, diary rebuild): the meal's total carries the unit, and the row says it.
  const figure = figuresWithheld ? null : formatEnergy(kcal, energyUnit);
  // What the row says: the food, then its figures unless they are withheld (then its amount, if it has one).
  const spokenFigures = figuresWithheld
    ? (amountText ? `, ${amountText}` : '')
    : `, ${energy}${macrosKnown === false ? '' : `, ${spokenMacros}`}`;
  const facts = [isPlanned ? 'Planned' : null, amountText].filter(Boolean).join(' \u00b7 ');
  const showMarkEaten = isPlanned && !selectionMode && !readOnly && typeof onMarkEaten === 'function';
  const actions = readOnly ? [] : [
    ...(onAccessibilityDelete ? [{ name: 'delete', label: 'Delete food' }] : []),
    ...(showMarkEaten ? [{ name: 'markEaten', label: 'Mark as eaten' }] : []),
    ...(onSelect && !selectionMode ? [{ name: 'select', label: 'Select' }] : []),
    ...(onMove && canMoveUp ? [{ name: 'moveUp', label: 'Move up' }] : []),
    ...(onMove && canMoveDown ? [{ name: 'moveDown', label: 'Move down' }] : []),
  ];
  const onAction = {
    delete: () => onAccessibilityDelete(), moveUp: () => onMove('up'), moveDown: () => onMove('down'),
    markEaten: () => onMarkEaten(entry), select: () => onSelect(),
  };
  return (
    <Press
      style={[styles.entryRow, mealInset(), { backgroundColor: selected ? t.colors.surface2 : t.colors.surface }]}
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
      accessibilityActions={actions.length ? actions : undefined}
      onAccessibilityAction={actions.length ? (e) => onAction[e.nativeEvent.actionName]?.() : undefined}
      // D230 R20 (Wave 4 review, item 11): the note is said too, with the brand and
      // the weighing basis, though the row no longer draws them.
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
      accessibilityHint={selectionMode || readOnly ? undefined : onSelect && onMove
        ? 'Press and hold to select several foods, or hold and drag to move it.' : 'Press and hold to select several foods.'}
    >
      {selectionMode ? (
        <SelectionBox selected={selected} />
      ) : null}
      <View style={styles.entryMain}>
        <View style={[styles.line, stacked && styles.lineStacked]}>
          {/* Item 13 (food Diary audit 2026-10-16): two lines, so a name is
              read at the largest text size rather than cut to "Porridge...".
              N2 (LOC-977): stacked, the name is read whole and the amount sits under it. */}
          <Type role="labelStrong" numberOfLines={stacked ? undefined : 2} style={stacked ? undefined : styles.entryName}>{name}</Type>
          {figure ? <Type role="valueSmall" style={[styles.figure, stacked && styles.figureStacked]}>{figure}</Type> : null}
        </View>
        {facts ? <Type role="detail" tone="muted" numberOfLines={1} ellipsizeMode="tail" style={styles.facts}>{facts}</Type> : null}
      </View>
      {showMarkEaten ? (
        <Button
          variant="secondary"
          size="sm"
          fullWidth={false}
          title="Mark as eaten"
          onPress={() => onMarkEaten(entry)}
          accessibilityLabel={`Mark ${name} as eaten`}
          style={styles.markEaten}
          testID={`entry-mark-eaten-${entry.id}`}
        />
      ) : null}
    </Press>
  );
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

/**
 * Swipe to delete around a diary row: the app's one swipe row, as the logger's sets are swiped. `children` gets the same
 * delete for the row's screen-reader action. No haptic of its own: the Diary gives the commit beat once the row has gone.
 */
export function SwipeToDelete({ entry, onDelete, enabled, children }) {
  const t = useTheme();
  const closeRef = useRef(null);
  const remove = () => onDelete?.(entry, () => closeRef.current?.());
  return (
    <SwipeActionsRow
      actions={[{ key: 'delete', label: 'Delete food', shortLabel: 'Delete', icon: 'close', destructive: true, onPress: remove }]}
      // E10 read-only lapse views: swipe-to-delete is a write; disabled entirely.
      enabled={enabled}
      haptic={false}
      // The food's name stays in view beside the Delete.
      keepContent
      rowBackground={t.colors.surface}
    >
      {({ close }) => { closeRef.current = close; return children(remove); }}
    </SwipeActionsRow>
  );
}

export function SwipeableEntryRow({
  entry, onEdit, onDelete,
  selectionMode = false, selected = false, onLongPress, onToggleSelect,
  readOnly = false,
  figuresWithheld = false,
  onMove = null, canMoveUp = false, canMoveDown = false, onSelect = null, onMarkEaten = null,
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
          figuresWithheld={figuresWithheld}
          onAccessibilityDelete={remove}
          onMove={onMove}
          canMoveUp={canMoveUp}
          canMoveDown={canMoveDown}
          onSelect={onSelect}
          onMarkEaten={onMarkEaten}
        />
      )}
    </SwipeToDelete>
  );
}

export default EntryRow;

const styles = StyleSheet.create({
  rule: { height: 1 },
  // A full-width line of the meal card. Its background (the card's own, or the selected tint) is set on the row from the
  // theme, so it is opaque and the Delete behind it is hidden until the row slides. The logger's set row height, its
  // content centred in it, so a one-line row (a quick add) and a name with its amount are the same row.
  entryRow: {
    flexDirection: 'row', alignItems: 'center',
    minHeight: 56, paddingVertical: pv.space.sm,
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
  entryName: { flex: 1 },
  // Tabular figures, so a column of right-aligned kcal figures lines up (D230 4.3, pinned by numerals.p107.guard.test.js).
  figure: { flexShrink: 0, textAlign: 'right', fontVariant: ['tabular-nums'] },
  lineStacked: { flexDirection: 'column', alignItems: 'flex-start', justifyContent: 'flex-start', rowGap: pv.space.hair },
  figureStacked: { flexShrink: 1, textAlign: 'left' },
  facts: { marginTop: pv.space.xxs },
  markEaten: { marginLeft: pv.space.md, flexShrink: 0 },
});
