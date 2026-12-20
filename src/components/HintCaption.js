import { StyleSheet, View } from 'react-native';
import Press from './Press';
import Type from './Type';
import Icon from './Icon';
import useTheme from '../hooks/useTheme';
import useGlyphScale from '../hooks/useGlyphScale';
import { usePageSide } from './Page';
import { redesignTokens } from '../styles/theme';

const pv = redesignTokens;
// The cross is drawn 24 dp and grown to 48 by its slop, so the caption row stays as compact as it was.
const CROSS = 24;
const CROSS_SLOP = { top: 12, bottom: 12, left: 12, right: 12 };

/**
 * A quiet, one-time caption for a long-press gesture that otherwise has no
 * visible affordance (Wave A C7, 2026-07-03). Callers own the AsyncStorage
 * "seen" flag and decide when to stop rendering this (typically: the moment
 * the user performs the gesture it's teaching, or the "Got it" tap here).
 *
 * Deliberately plain: no icon, no background, no border, so it reads as a
 * passing tip, not another card competing for attention.
 *
 * Drawn in the kit's roles (LOC-863 review of piece 6): the words in the
 * reading `sub` role (a hint is copy to be read, not a small-tier caption, F-320),
 * "Got it" as a text action whose 48 dp target comes from its hit area (the row
 * stays as compact as the caption was, so the water card and the scroll lists
 * that carry a hint do not grow), the side padding from the page token like every
 * row above and below it.
 *
 * LOC-1017 (render pass 3, L3 and N7) dropped "Got it" under the words at large text, when it was a boxed button
 * that squeezed the caption to a sliver. Design pass round 3 (2026-12-19): the action is the 24 dp cross now, as on
 * PromptCard, so it stays beside the words at every text size (it fell to a line of its own at 2.0x, under a
 * caption it no longer squeezes). The words wrap beside it; neither is cut.
 */
export default function HintCaption({ text, onDismiss, style, crossless = false, footnote = false }) {
  const side = usePageSide();
  const t = useTheme();
  const glyph = useGlyphScale();
  if (footnote) {
    // Design round 6 (V6-013, 2026-12-20): a footnote under a panel is the same caption with nothing to put away: no cross,
    // no "Got it" press, just the words in the reading `sub` role.
    return (
      <View style={[styles.row, { paddingHorizontal: side }, style]}>
        <View style={styles.words}>
          <Type role="sub" tone="muted">{text}</Type>
        </View>
      </View>
    );
  }
  if (crossless) {
    // Design round 2 (2026-12-19, V-052): a hint inside a data card carries no stray cross; tapping the words puts it away.
    return (
      <Press onPress={onDismiss} label="Got it, dismiss this hint" style={[styles.row, { paddingHorizontal: side }, style]}>
        <View style={styles.words}>
          <Type role="sub" tone="muted">{text}</Type>
        </View>
      </Press>
    );
  }
  return (
    <View style={[styles.row, { paddingHorizontal: side }, style]}>
      <View style={styles.words}>
        <Type role="sub" tone="muted">{text}</Type>
      </View>
      <View style={styles.dismiss}>
        {/* Design audit 2026-12-19 (#17): the hint is put away with the prompt card's cross, not a boxed "Got it"
            button inside a data card. Same handler, same spoken name, a 48 dp target through the slop. */}
        <Press
          onPress={onDismiss}
          label="Got it, dismiss this hint"
          hitSlop={CROSS_SLOP}
          style={styles.cross}
        >
          <Icon name="close" role="inline" scale={glyph} tight={glyph > 1} color={t.colors.textMuted} />
        </Press>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    columnGap: pv.space.md,
    paddingTop: pv.space.xs,
    paddingBottom: pv.space.sm,
  },
  // The words take the row the cross leaves, and wrap there at any text size.
  words: { flex: 1, minWidth: 0 },
  // The cross only hides the hint: drawn 24 dp, grown to 48 by its slop, beside the first line of the words.
  dismiss: { flexShrink: 0, alignItems: 'center', justifyContent: 'center' },
  cross: { minWidth: CROSS, minHeight: CROSS, alignItems: 'center', justifyContent: 'center' },
});
