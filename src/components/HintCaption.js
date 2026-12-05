import { View, StyleSheet } from 'react-native';
import Type from './Type';
import Press from './Press';
import { usePageSide } from './Page';
import { redesignTokens } from '../styles/theme';

const pv = redesignTokens;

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
 * LOC-865 piece 8 (F-283, F-268): the caption and the action share a row and wrap together at large
 * text (the row wraps, the caption may shrink below its content width), so neither is cut.
 */
export default function HintCaption({ text, onDismiss, style }) {
  const side = usePageSide();
  return (
    <View style={[styles.row, { paddingHorizontal: side }, style]}>
      <Type role="sub" tone="muted" style={styles.text}>{text}</Type>
      <Press onPress={onDismiss} visual={24} label="Got it, dismiss this hint" style={styles.dismiss}>
        <Type role="action">Got it</Type>
      </Press>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    paddingTop: pv.space.xs,
    paddingBottom: pv.space.sm,
    columnGap: pv.space.sm,
  },
  text: { flex: 1, minWidth: 0 },
  // The drawn control is 24 tall; Press grows its target to 48 through the hit slop, so the row does not grow.
  dismiss: { minHeight: 24, paddingHorizontal: pv.space.sm, alignItems: 'center', justifyContent: 'center' },
});
