import { Platform } from 'react-native';

// TalkBack reads an edit box's own text and never its accessibilityLabel once there is text in it, so a filled field
// was announced as "80, edit box" with no name (heard on the emulator, 2026-12-24). It does read the hint, so a filled
// box carries its name there as well. The hint must not be the label word for word: TalkBack drops a hint that repeats
// the label. VoiceOver reads label and value together and needs nothing.
export default function filledFieldHint({ value, defaultValue, accessibilityLabel, accessibilityHint }) {
  const filled = String(value ?? defaultValue ?? '') !== '';
  if (Platform.OS !== 'android' || !filled || !accessibilityLabel) return accessibilityHint;
  const name = `${accessibilityLabel} field`;
  return accessibilityHint ? `${name}. ${accessibilityHint}` : name;
}
