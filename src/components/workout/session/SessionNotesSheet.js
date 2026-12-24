/**
 * SessionNotesSheet
 *
 * Edits the one note on a whole session, opened by the Notes tool in the
 * session toolbar and by the note line under the session title
 * (12-BUILD-SPEC sections 3 and 4, register D220). It is a dumb editor: it owns
 * the draft while it is open and nothing else, no persistence and no store.
 *
 * Props
 *   visible  controls the sheet (the BottomSheet contract)
 *   value    the saved note, "" or null for none
 *   onSave   called with the draft trimmed of outer whitespace; "" means the
 *            person cleared the note
 *   onClose  called after Save, by Cancel, and by the backdrop, a swipe down
 *            and hardware back
 *   title, placeholder, hint, testID, onRemove  the same editor for one
 *            exercise's kept note: its own words, a line under the title, and
 *            a "Remove note" button while there is a saved note
 *
 * Save calls onSave and then onClose, so the caller only has to store the note
 * and flip its own visible flag. A swipe down, the backdrop and hardware back
 * do the same when the note was changed (no discard prompt). Cancel only calls
 * onClose and drops the draft.
 *
 * The draft is seeded from `value` each time the sheet opens, so a cancelled
 * edit never comes back and a note changed elsewhere is what opens next. A
 * `value` that changes while the sheet is open does not overwrite what the
 * person is typing. The field is the house multiline TextField, which swaps to
 * the library's own sheet input inside a BottomSheet (the Android keyboard
 * fix, TextField.js).
 */

import { useMemo, useState } from 'react';
import { View, StyleSheet, Keyboard } from 'react-native';
import Text from '../../Text';
import Type from '../../Type';
import BottomSheet from '../../BottomSheet';
import Button from '../../Button';
import TextField from '../../TextField';
import useTheme from '../../../hooks/useTheme';
import { spacing } from '../../../styles/theme';

export default function SessionNotesSheet({
  visible, value, onSave, onClose, onRemove = null,
  title = 'Workout notes', placeholder = 'Add notes here', hint = null, testID = 'volyume-notes-sheet',
}) {
  const spoken = title.toLowerCase();
  const t = useTheme();
  const live = useMemo(() => ({
    title: { ...t.type.title, color: t.colors.textPrimary },
  }), [t]);

  const [draft, setDraft] = useState(value ?? '');
  // Reseed the draft on the closed-to-open edge, during render, so the first
  // painted frame of an open sheet already shows the saved note.
  const [wasVisible, setWasVisible] = useState(!!visible);
  if (!!visible !== wasVisible) {
    setWasVisible(!!visible);
    if (visible) setDraft(value ?? '');
  }

  function handleSave() {
    Keyboard.dismiss();
    onSave?.(draft.trim());
    onClose?.();
  }

  function handleCancel() {
    Keyboard.dismiss();
    onClose?.();
  }

  function handleRemove() {
    Keyboard.dismiss();
    onRemove?.();
    onClose?.();
  }

  // A swipe down, the backdrop and hardware back keep what was typed, as Save does. Only Cancel drops it.
  function handleDismiss() {
    Keyboard.dismiss();
    if (draft.trim() !== (value ?? '').trim()) onSave?.(draft.trim());
    onClose?.();
  }

  return (
    <BottomSheet
      visible={visible}
      onClose={handleDismiss}
      keyboardAvoiding
      accessibilityLabel={title}
    >
      <Text style={live.title} accessibilityRole="header">{title}</Text>
      {hint ? <Type role="sub" tone="muted">{hint}</Type> : null}
      <TextField
        value={draft}
        onChangeText={setDraft}
        multiline
        placeholder={placeholder}
        accessibilityLabel={title}
        testID={`${testID}-input`}
      />
      <View style={styles.actions}>
        <Button
          title="Cancel"
          variant="secondary"
          fullWidth={false}
          style={styles.action}
          onPress={handleCancel}
          accessibilityLabel={`Cancel ${spoken}`}
          testID={`${testID}-cancel`}
        />
        <Button
          title="Save"
          fullWidth={false}
          style={styles.action}
          onPress={handleSave}
          accessibilityLabel={`Save ${spoken}`}
          testID={`${testID}-save`}
        />
      </View>
      {onRemove && value ? (
        <Button
          title="Remove note"
          variant="tertiary"
          onPress={handleRemove}
          accessibilityLabel={`Remove ${spoken}`}
          testID={`${testID}-remove`}
        />
      ) : null}
    </BottomSheet>
  );
}

// Layout only (theme-invariant). The title's type role and colour come from
// the live theme above.
const styles = StyleSheet.create({
  actions: { flexDirection: 'row', gap: spacing.sm },
  action: { flex: 1 },
});
