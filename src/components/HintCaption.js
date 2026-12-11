import { StyleSheet } from 'react-native';
import Type from './Type';
import Press from './Press';
import TextBesideAction from './TextBesideAction';
import { usePageSide } from './Page';
import useStackAtLargeText from '../hooks/useStackAtLargeText';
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
 * LOC-1017 (render pass 3, L3 and N7): the caption and the action share a row at normal text, and at large text
 * "Got it" drops under the words at its full width (`TextBesideAction`, the one switch), instead of staying beside
 * a caption that shrinks to a sliver and wraps to 6 lines. Neither is cut.
 */
export default function HintCaption({ text, onDismiss, style }) {
  const side = usePageSide();
  const stacked = useStackAtLargeText();
  return (
    <TextBesideAction
      style={[styles.row, { paddingHorizontal: side }, style]}
      action={(
        <Press onPress={onDismiss} visual={24} label="Got it, dismiss this hint" style={[styles.dismiss, stacked && styles.dismissStacked]}>
          <Type role="action">Got it</Type>
        </Press>
      )}
    >
      <Type role="sub" tone="muted">{text}</Type>
    </TextBesideAction>
  );
}

const styles = StyleSheet.create({
  row: {
    paddingTop: pv.space.xs,
    paddingBottom: pv.space.sm,
  },
  // The drawn control is 24 tall; Press grows its target to 48 through the hit slop, so the row does not grow.
  dismiss: { minHeight: 24, paddingHorizontal: pv.space.sm, alignItems: 'center', justifyContent: 'center' },
  // Under the words the action starts at the text's own left edge.
  dismissStacked: { paddingHorizontal: 0 },
});
