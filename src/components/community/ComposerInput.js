/**
 * ComposerInput (lead visual review 2026-09-06, ruling V17)
 *
 * The one multiline text field Community writes into: a story caption, a
 * moderation note, a comment or a message. Wraps
 * the shared `TextField` in `multiline` mode on `surface2` (`TextField`'s
 * own default) with `radius.md` (`TextField`'s own field radius), so every
 * one of those fields stops hand-rolling its own bordered `<TextInput>`.
 *
 * Props:
 *   value             the field's text
 *   onChangeText       (text) => void
 *   placeholder        prompt shown when empty
 *   maxLength          character ceiling
 *   minHeight          the field's minimum height; defaults to TextField's
 *                      own multiline minimum when omitted
 *   accessibilityLabel spoken label
 *   autoFocus          optional, focuses the field on mount
 *   well               D221 V9: render as a well (`background` fill, control
 *                      outline (3:1, F-365), focused `primary` ring); additive
 *
 * Any other native TextInput prop a caller still needs (an existing
 * `editable`, say) passes straight through to `TextField` unchanged.
 */

import { StyleSheet, useWindowDimensions } from 'react-native';
import TextField from '../TextField';

export default function ComposerInput({
  value,
  onChangeText,
  placeholder,
  maxLength,
  minHeight,
  accessibilityLabel,
  autoFocus = false,
  well = false,
  ...rest
}) {
  // Large text (L-015): the field's floor and ceiling grow with the phone's text size, so a wrapped placeholder or
  // caption is never cut by a fixed 96 or 120 dp box.
  const { fontScale } = useWindowDimensions();
  const grow = Math.max(1, fontScale || 1);
  return (
    <TextField
      value={value}
      onChangeText={onChangeText}
      placeholder={placeholder}
      maxLength={maxLength}
      // LOC-861 (F-311): a field never ships unnamed; the placeholder is the fallback name.
      accessibilityLabel={accessibilityLabel ?? placeholder ?? 'Write here'}
      autoFocus={autoFocus}
      multiline
      surface="surface2"
      well={well}
      inputStyle={[styles.input, { maxHeight: MAX_HEIGHT * grow }, minHeight ? { minHeight: minHeight * grow } : null]}
      {...rest}
    />
  );
}

// The field's own cap on how tall it grows before scrolling internally; not
// a prop, since every Community composer wants the same ceiling.
const MAX_HEIGHT = 120;
const styles = StyleSheet.create({
  input: { maxHeight: MAX_HEIGHT },
});
