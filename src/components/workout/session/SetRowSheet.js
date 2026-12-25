/**
 * SetRowSheet
 *
 * The overflow of one set row, opened by the logged row's check or the ellipsis
 * in its footer (12-BUILD-SPEC section 4: "the row's overflow opens the set
 * note" and "Delete through the row's overflow with the existing confirm",
 * register D220). It is presentational: it owns the note draft while it is open
 * and nothing else, no persistence and no store.
 *
 * Props
 *   visible      controls the sheet (the BottomSheet contract)
 *   onClose      called after Save note, Edit set and Delete set, and by the
 *                backdrop, a swipe down and hardware back
 *   title        the sheet's heading, e.g. "Set 3 · 70 kg × 8" or "Next set"
 *   note         the set's saved note, string or null
 *   canEditNote  true: the note is a multiline field with a Save note button;
 *                false: a saved note shows as plain text under "Note", and no
 *                note shows nothing
 *   onSaveNote   called with the draft trimmed of outer whitespace; "" clears
 *                the note. Save note then calls onClose.
 *   onEdit       optional. When given, the "Edit set" row calls it, then onClose
 *   onDelete     optional. When given, the "Delete set" row (error ink) calls
 *                it, then onClose. There is no confirm: the screen removes the
 *                row at once and offers Undo (a toast), so the delete is
 *                withdrawable instead of asked about.
 *   typeOptions  optional [{ value, label, description }]. With onChangeType,
 *                the types are chips with the current one chosen, so changing one is two taps from the set number.
 *   setType      the logged set's current type value (the checked option)
 *   onChangeType optional. Called with the chosen option's value, then onClose.
 *                Choosing the current type just closes the sheet.
 *   toFailure    true when the set carries the "to failure" mark (lib/toFailure.js)
 *   onToggleToFailure optional, working sets only. The tick row under the set types: called with the new value, then
 *                onClose. The same tap puts the mark on and takes it off.
 *   onAddSet     optional. "Add set": one more set on this exercise (the swipe's Add), then onClose
 *   onMarkNotDone optional, logged rows. "Mark as not done": the set is taken out of the log and its weight and reps wait in
 *                the next row to log again (the delete path, with its Undo), then onClose
 *   onRemove  optional, pending rows. "Remove set": one fewer set on this exercise (the swipe's Delete), then onClose
 *   addLabel / removeLabel optional. The words for the add and remove rows ("Add set" and "Remove set" by default; a
 *                warm-up row says "Add warm-up" and "Remove warm-up")
 *   removeReason optional. When given, "Remove set" is shown disabled with this plain reason under it
 *
 * Every set row opens this sheet from its set number, and from a hold on the row, so each swipe action is also
 * reachable without a gesture.
 *
 * The draft is seeded from `note` each time the sheet opens, so a half-typed
 * edit never comes back, and a `note` that changes while the sheet is open does
 * not overwrite what the person is typing. Save note stays disabled while the
 * draft equals the saved note. The field is the house multiline TextField, which
 * swaps to the library's own sheet input inside a BottomSheet.
 */

import { useState } from 'react';
import { View, StyleSheet, Keyboard } from 'react-native';
import BottomSheet from '../../BottomSheet';
import Button from '../../Button';
import ChipRow from '../../ChipRow';
import TextField from '../../TextField';
import Type from '../../Type';
import Icon from '../../Icon';
import Press from '../../Press';
import { redesignTokens } from '../../../styles/theme';
import { TO_FAILURE_LABEL } from '../../../lib/toFailure';

const pv = redesignTokens;

/** One hairline row of the sheet: glyph, label, optional detail, optional trailing text or tick. */
function Row({ icon, label, detail, trailing, onPress, a11y, testID, selected, accessibilityRole = 'button', accessibilityState, disabled = false }) {
  return (
    <Press
      style={[styles.row, disabled ? styles.rowDisabled : null]}
      onPress={disabled ? undefined : onPress}
      disabled={disabled}
      visual={56}
      label={a11y || label}
      testID={testID}
      accessibilityRole={accessibilityRole}
      accessibilityState={accessibilityState ?? (disabled ? { disabled: true } : (selected != null ? { selected } : undefined))}
    >
      {icon ? <View style={styles.rowIcon}><Icon name={icon} role="row" /></View> : null}
      <View style={styles.rowGrow}>
        <Type role="label">{label}</Type>
        {detail ? <Type role="detail" tone="muted">{detail}</Type> : null}
      </View>
      {trailing ? <Type role="sub" tone="muted">{trailing}</Type> : null}
      {selected ? <Icon name="check" role="row" /> : null}
    </Press>
  );
}

export default function SetRowSheet({
  visible,
  onClose,
  title,
  note,
  canEditNote = false,
  onSaveNote,
  onEdit,
  onDelete,
  typeOptions,
  setType,
  onChangeType,
  toFailure = false,
  onToggleToFailure,
  onAddSet,
  onMarkNotDone,
  onRemove,
  removeReason = null,
  addLabel = 'Add set',
  removeLabel = 'Remove set',
}) {
  const saved = note ?? '';
  const [draft, setDraft] = useState(saved);
  // Reseed the draft on the closed-to-open edge, during render, so the first
  // painted frame of an open sheet already shows the saved note.
  const [wasVisible, setWasVisible] = useState(!!visible);
  if (!!visible !== wasVisible) {
    setWasVisible(!!visible);
    if (visible) setDraft(saved);
  }

  const unchanged = draft.trim() === saved.trim();

  const currentType = setType ?? 'straight';
  const currentTypeLabel = (typeOptions ?? []).find((o) => o.value === currentType)?.label ?? 'Working';

  function handleSaveNote() {
    Keyboard.dismiss();
    onSaveNote?.(draft.trim());
    onClose?.();
  }

  // A swipe down, the backdrop and hardware back keep a typed note, as "Save note" does.
  function handleDismiss() {
    if (canEditNote && !unchanged) {
      Keyboard.dismiss();
      onSaveNote?.(draft.trim());
    }
    onClose?.();
  }

  function handleEdit() {
    onEdit?.();
    onClose?.();
  }

  function handleChooseType(value) {
    if (value !== currentType) onChangeType?.(value);
    onClose?.();
  }

  function handleToggleToFailure() {
    onToggleToFailure?.(!toFailure);
    onClose?.();
  }

  function handleAdd() {
    onAddSet?.();
    onClose?.();
  }

  function handleMarkNotDone() {
    onMarkNotDone?.();
    onClose?.();
  }

  function handleRemove() {
    onRemove?.();
    onClose?.();
  }

  function handleDelete() {
    onDelete?.();
    onClose?.();
  }

  return (
    <BottomSheet
      visible={visible}
      onClose={handleDismiss}
      keyboardAvoiding
      accessibilityLabel="Set options"
    >
      <View style={styles.sheet}>
        <Type role="sheetTitle" accessibilityRole="header">{title}</Type>

        {canEditNote ? (
          <View style={styles.noteBlock}>
            <TextField
              label="Note for this set"
              value={draft}
              onChangeText={setDraft}
              multiline
              placeholder="Add a note"
              testID="volyume-setrow-sheet-input"
            />
            <Button
              title="Save note"
              variant="primary"
              disabled={unchanged}
              disabledReason="Change the note to save it"
              onPress={handleSaveNote}
              accessibilityLabel="Save note for this set"
              testID="volyume-setrow-sheet-save"
            />
          </View>
        ) : saved.length > 0 ? (
          <View style={styles.noteBlock}>
            <Type role="detail" tone="muted">Note</Type>
            <Type role="body" testID="volyume-setrow-sheet-note">{saved}</Type>
          </View>
        ) : null}

        {onChangeType && typeOptions?.length ? (
          <View style={styles.typeBlock}>
            <Type role="detail" tone="muted">Set type</Type>
            <ChipRow
              columns={3}
              accessibilityLabel={`Set type, ${currentTypeLabel}`}
              testID="volyume-setrow-sheet-type"
              options={typeOptions.map((opt) => ({
                value: opt.value,
                label: opt.label,
                accessibilityLabel: `${opt.label}. ${opt.description ?? ''}`.trim(),
                testID: `volyume-setrow-sheet-type-${opt.value}`,
              }))}
              value={currentType}
              onChange={handleChooseType}
            />
          </View>
        ) : null}

        {onToggleToFailure ? (
          <Row
            icon={toFailure ? 'checkbox' : 'square-outline'}
            label={TO_FAILURE_LABEL}
            detail="You could not have done another rep. It still counts as a working set."
            a11y={`${TO_FAILURE_LABEL}. You could not have done another rep. It still counts as a working set.`}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: !!toFailure }}
            onPress={handleToggleToFailure}
            testID="volyume-setrow-sheet-to-failure"
          />
        ) : null}
        {onEdit ? (
          <Row icon="create-outline" label="Edit set" onPress={handleEdit} testID="volyume-setrow-sheet-edit" />
        ) : null}
        {onAddSet ? (
          <Row icon="add" label={addLabel} a11y={`${addLabel} on this exercise`} onPress={handleAdd} testID="volyume-setrow-sheet-add" />
        ) : null}
        {onMarkNotDone ? (
          <Row icon="arrow-undo-outline" label="Mark as not done" detail="The set leaves your log. Its weight and reps wait in the next row." onPress={handleMarkNotDone} testID="volyume-setrow-sheet-not-done" />
        ) : null}
        {onRemove ? (
          <Row
            icon="remove"
            label={removeLabel}
            detail={removeReason || undefined}
            disabled={!!removeReason}
            onPress={handleRemove}
            testID="volyume-setrow-sheet-remove"
          />
        ) : null}
        {onDelete ? (
          <Row icon="trash-outline" label="Delete set" onPress={handleDelete} testID="volyume-setrow-sheet-delete" />
        ) : null}
      </View>
    </BottomSheet>
  );
}

// Layout only. Type, colour and glyph sizes come from the shared parts above.
const styles = StyleSheet.create({
  sheet: { paddingHorizontal: pv.space.lg, paddingBottom: pv.space.lg },
  noteBlock: { gap: pv.space.sm, marginTop: pv.space.sm },
  typeBlock: { gap: pv.space.sm, marginTop: pv.space.lg, marginBottom: pv.space.md },
  row: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: pv.space.md,
    borderTopWidth: 1,
    borderTopColor: pv.color.rule,
    paddingVertical: pv.space.sm,
  },
  rowDisabled: { opacity: 0.5 },
  rowIcon: { width: 24, alignItems: 'center' },
  rowGrow: { flex: 1, minWidth: 0 },
});
