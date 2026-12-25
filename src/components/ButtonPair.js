/**
 * ButtonPair: two buttons that sit together at normal text and stack, full width, at large text
 * (LOC-977, render pass 2, N3).
 *
 * The approved frames draw Nutrition's "Log food" and "Scan" side by side and then one above the other
 * when the phone's text is large (`src/preview/b/nutrition/Diary.js`, `actionsStack`). The Diary kept its
 * own wrapping row, so at 2.0x on a 360 wide phone both stayed on one line, "Log food" wrapped to two
 * lines and its plus came away from the label. Every paired-button row reads this one switch instead
 * (`useStackAtLargeText`, the rule the check-in's choices read too), so a screen never types a text size
 * of its own.
 *
 * `primary` takes the room the second button leaves; `secondary` keeps its own width. With `equal` the two
 * share the row in halves (Save and Cancel, Retake and Use photo). Both are house `Button` elements: the pair
 * sets `fullWidth` on each (the primary always, the secondary only when stacked or equal, where it takes its
 * whole cell like the primary).
 */
import { cloneElement } from 'react';
import { StyleSheet, View } from 'react-native';
import useStackAtLargeText from '../hooks/useStackAtLargeText';
import { redesignTokens } from '../styles/theme';

const pv = redesignTokens;

/**
 * @param {{ primary: any, secondary: any, equal?: boolean, reverseWhenStacked?: boolean, alignTop?: boolean, style?: any, testID?: string }} props
 */
export default function ButtonPair({ primary, secondary, equal = false, reverseWhenStacked = false, alignTop = false, style, testID }) {
  const stacked = useStackAtLargeText();
  // Round 3 (N-002): a pair drawn "quiet action left, main action right" lists the quiet one first in the slots; with
  // `reverseWhenStacked` the stack puts the main action on top (a thumb reaches it first), as the large-text rule asks.
  return (
    <View style={[styles.row, alignTop && styles.top, stacked && (reverseWhenStacked ? styles.stackedReverse : styles.stacked), style]} testID={testID}>
      <View style={stacked ? undefined : styles.grow}>{cloneElement(primary, { fullWidth: true })}</View>
      <View style={stacked ? undefined : equal ? styles.grow : styles.fixed}>{cloneElement(secondary, { fullWidth: stacked || equal })}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: pv.space.sm },
  // For a pair where one button can carry a disabled reason under it: the two buttons stay level.
  top: { alignItems: 'flex-start' },
  stacked: { flexDirection: 'column', alignItems: 'stretch' },
  stackedReverse: { flexDirection: 'column-reverse', alignItems: 'stretch' },
  grow: { flex: 1, minWidth: 0 },
  fixed: { minWidth: 100, flexShrink: 0 },
});
