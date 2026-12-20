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
import { useState, useMemo } from 'react';
import { View, StyleSheet, useWindowDimensions } from 'react-native';
import Type from './Type';
import Press from './Press';
import Icon from './Icon';
import { redesignTokens } from '../styles/theme';

// Characters one line holds on a 360 wide phone at the body size: below `lines` times this the note surely fits.
const CHARS_PER_LINE = 34;

/**
 * Round 4 (Q-006, 2026-12-20): the collapsed preview ends at a word boundary, never mid-word ("plus more o..."). The
 * text is cut at the last space before `limit` characters and an ellipsis is added; trailing punctuation before it is
 * dropped. A text with no space before the limit is left to the line clamp. Display only: the full text stays the
 * accessibility label and is what "More" opens.
 * @param {string} text
 * @param {number} limit
 */
export function cutAtWord(text, limit) {
  const s = String(text || '');
  if (s.length <= limit) return s;
  const head = s.slice(0, limit + 1);
  // A space right after the cut means the head already ends on a whole word.
  const at = head.endsWith(' ') ? limit : head.lastIndexOf(' ');
  if (at <= 0) return s;
  return `${s.slice(0, at).replace(/[\s,;:.\-–]+$/, '')}…`;
}

export default function DisclosedText({ text, lines = 3, role = 'body', tone, more = null, style, testID, charsPerLine = CHARS_PER_LINE }) {
  const [open, setOpen] = useState(false);
  const { fontScale } = useWindowDimensions();
  const mayCut = String(text || '').length > lines * charsPerLine / Math.max(1, Number(fontScale) || 1);
  const canOpen = !!more || mayCut;
  // The preview: the words that fit `lines` lines at this text size (the same estimate), cut at a space. On a phone the
  // first layout reports the real lines; when the estimate was generous, the preview is trimmed to the whole lines drawn.
  const [measured, setMeasured] = useState(null);
  const estimate = useMemo(
    () => cutAtWord(text, Math.floor(lines * charsPerLine / Math.max(1, Number(fontScale) || 1))),
    [text, lines, charsPerLine, fontScale],
  );
  const preview = measured && measured.from === estimate ? measured.text : estimate;
  const collapsed = !open && canOpen;
  const onTextLayout = (e) => {
    const drawn = e?.nativeEvent?.lines;
    if (!collapsed || !Array.isArray(drawn) || drawn.length <= lines) return;
    const whole = drawn.slice(0, lines).map((l) => l.text).join('').replace(/[\s,;:.\-–]+$/, '');
    if (whole) setMeasured({ from: estimate, text: `${whole}…` });
  };
  return (
    <View style={style} testID={testID}>
      <Type role={role} tone={tone} paragraph numberOfLines={collapsed ? lines : undefined} ellipsizeMode="tail" onTextLayout={collapsed ? onTextLayout : undefined} accessibilityLabel={String(text)}>{collapsed ? preview : text}</Type>
      {open ? more : null}
      {canOpen ? (
        <Press
          label={open ? 'Show less' : 'Show more'}
          onPress={() => setOpen((o) => !o)}
          visual={20}
          accessibilityState={{ expanded: open }}
          style={styles.action}
        >
          {/* Design round 4 (2026-12-20, Z-019, X-025, X-034): a quiet muted regular-weight toggle, never bold. */}
          <Type role="detail" tone="muted">{open ? 'Show less' : 'Show more'}</Type>
          <Icon name={open ? 'chevron-up' : 'chevron-down'} role="inline" color={redesignTokens.color.muted} />
        </Press>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  action: { alignSelf: 'flex-start', marginTop: redesignTokens.space.xs, flexDirection: 'row', alignItems: 'center', gap: redesignTokens.space.xs },
});
