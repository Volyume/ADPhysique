/**
 * CheckingLines: the coach's steps, one at a time, in the screen's own quiet text (founder 25 Dec 2026). No spinner,
 * dots, bubble or mark. Not drawn under reduced motion: the callers show none then.
 */
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import Type from './Type';
import { spacing } from '../styles/theme';

export const STEP_MS = 400;

/** @param {{ lines: string[], testID?: string }} props */
export default function CheckingLines({ lines, testID }) {
  const [at, setAt] = useState(0);

  useEffect(() => {
    if (at >= lines.length - 1) return undefined;
    const timer = setTimeout(() => setAt(at + 1), STEP_MS);
    return () => clearTimeout(timer);
  }, [at, lines.length]);

  return (
    <View style={{ minHeight: spacing.xl }} accessibilityLiveRegion="polite" testID={testID}>
      <Type role="sub" tone="muted">{lines[Math.min(at, lines.length - 1)]}</Type>
    </View>
  );
}
