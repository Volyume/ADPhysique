/**
 * TextInput: the house input primitive (D104-1, Campaign 27 phase 2b, D220
 * addendum 31). React Native's TextInput with the READING font-scale cap
 * from the theme's one table applied by default; a caller passes its own
 * maxFontSizeMultiplier from the same table for a fixed-geometry field.
 * The ref and the statics (TextInput.State) are React Native's.
 *
 * Founder, 2026-12-23: the keyboard goes down after 5 seconds with nothing
 * typed, everywhere (lib/keyboardIdle). A box of several lines is left alone,
 * and a screen that runs its own clock passes idleDismiss={false}.
 */
import { forwardRef, useEffect, useRef } from 'react';
import { TextInput as RNTextInput } from 'react-native';
import { fontScaleCaps } from '../styles/theme';
import { keyboardTouched, keyboardReleased } from '../lib/keyboardIdle';
import filledFieldHint from '../lib/filledFieldName';

const TextInput = forwardRef(function TextInput({ maxFontSizeMultiplier, idleDismiss, onFocus, onBlur, onChangeText, ...props }, ref) {
  const field = useRef({}).current;
  const timed = idleDismiss !== false && !props.multiline;
  useEffect(() => () => keyboardReleased(field), [field]);
  return (
    <RNTextInput
      ref={ref}
      maxFontSizeMultiplier={maxFontSizeMultiplier == null ? fontScaleCaps.reading : maxFontSizeMultiplier}
      {...props}
      accessibilityHint={filledFieldHint(props)}
      onFocus={(e) => { if (timed) keyboardTouched(field); onFocus?.(e); }}
      onChangeText={(text) => { if (timed) keyboardTouched(field); onChangeText?.(text); }}
      onBlur={(e) => { keyboardReleased(field); onBlur?.(e); }}
    />
  );
});
TextInput.State = RNTextInput.State;

export default TextInput;
