/**
 * TextBesideAction: a block of text with one trailing action or value, the one layout for that pair
 * (LOC-1017, render pass 3: T1, L3, N7, H4, K4).
 *
 * At normal text the text takes the row's width and the action sits at its end, as the page draws it. Once the
 * phone's text is large (hooks/useStackAtLargeText.js, the one switch every pairing reads) the pair stacks: the text
 * takes the full width and the action drops under it, left aligned and at its full width, never squeezed into a
 * sliver beside a wrapping block. The approved frames draw it that way at 2.0x ("Repeat" under the session's facts,
 * "Got it" under the hint). A screen with a text block and a trailing control uses this and never writes its own
 * row, switch or number.
 *
 * `children` is the text block, `action` the trailing control (absent: the text alone). `style` is the container's,
 * `gap` the space between the two at either layout, `align` the cross-axis alignment at rest.
 */
import { View, StyleSheet } from 'react-native';
import useStackAtLargeText from '../hooks/useStackAtLargeText';
import { redesignTokens } from '../styles/theme';

/**
 * @param {{
 *   children: any,
 *   action?: any,
 *   style?: any,
 *   gap?: number,
 *   align?: 'center'|'flex-start'|'flex-end',
 *   testID?: string,
 * }} props
 */
export default function TextBesideAction({ children, action = null, style, gap = redesignTokens.space.sm, align = 'center', testID }) {
  const stacked = useStackAtLargeText();
  if (!action) return <View testID={testID} style={style}>{children}</View>;
  if (stacked) {
    return (
      <View testID={testID} style={[styles.stacked, { rowGap: gap }, style]}>
        <View style={styles.text}>{children}</View>
        <View style={styles.actionStacked}>{action}</View>
      </View>
    );
  }
  return (
    <View testID={testID} style={[styles.row, { columnGap: gap, alignItems: align }, style]}>
      <View style={styles.textRow}>{children}</View>
      <View style={styles.action}>{action}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row' },
  textRow: { flex: 1, minWidth: 0 },
  action: { flexShrink: 0 },
  stacked: { flexDirection: 'column', alignItems: 'stretch' },
  text: { alignSelf: 'stretch' },
  actionStacked: { alignSelf: 'flex-start' },
});
