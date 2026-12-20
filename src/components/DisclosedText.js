/**
 * DisclosedText: a note that shows at most `lines` lines (design round 3, 2026-12-20, X-025, X-034) and keeps the rest
 * behind the kit's "More" disclosure. The words are never changed or cut from the screen: the whole text, and any
 * `more` content, is one tap away, and a screen reader reads the full text whatever is drawn.
 *
 * Props: text (the note), lines (default 3), role / tone (the Type role, default body, muted), more (extra content
 * shown after the text once opened: further paragraphs, rows), style, testID.
 * The control shows when there is extra content, or the text may run past `lines` (a length estimate that errs
 * towards offering "More", never towards hiding words).
 */
import { useState } from 'react';
import { View, StyleSheet, useWindowDimensions } from 'react-native';
import Type from './Type';
import { TextAction } from './Button';
import { redesignTokens } from '../styles/theme';

// Characters one line holds on a 360 wide phone at the body size: below `lines` times this the note surely fits.
const CHARS_PER_LINE = 34;

export default function DisclosedText({ text, lines = 3, role = 'body', tone, more = null, style, testID, charsPerLine = CHARS_PER_LINE }) {
  const [open, setOpen] = useState(false);
  const { fontScale } = useWindowDimensions();
  const mayCut = String(text || '').length > lines * charsPerLine / Math.max(1, Number(fontScale) || 1);
  const canOpen = !!more || mayCut;
  return (
    <View style={style} testID={testID}>
      <Type role={role} tone={tone} paragraph numberOfLines={open || !canOpen ? undefined : lines} accessibilityLabel={String(text)}>{text}</Type>
      {open ? more : null}
      {canOpen ? (
        <TextAction
          label={open ? 'Less' : 'More'}
          onPress={() => setOpen((o) => !o)}
          accessibilityLabel={open ? 'Show less' : 'Show more'}
          accessibilityState={{ expanded: open }}
          style={styles.action}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  action: { alignSelf: 'flex-start', marginTop: redesignTokens.space.xs },
});
