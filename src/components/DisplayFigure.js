/**
 * DisplayFigure: a hero figure with its unit ("1,992 kcal/day", "92.4 kg"),
 * drawn as a wrapping row of whole pieces (LOC-742 Step 2, review items 3, 60
 * and 61; ported from the approved kit's display branch of `T`).
 *
 * A display figure is far wider than its card at 2.0x text, so a no-break run
 * would be cut off. The figure and its unit are two separate pieces: when the
 * pair does not fit the line, the unit moves down as a whole piece. The type
 * is never shrunk and never clipped, and the figure grows with the phone's text
 * size up to the role's cap exactly like the label beside it.
 *
 * Only a figure followed by a unit is split ("34 kg × 8" is "34", "kg",
 * "× 8"); any other text draws as one Text. The row is one accessible element
 * whose label is the whole text, read as written.
 */
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Text from './Text';
import useTheme from '../hooks/useTheme';
import { designRole, designRoleSize } from '../styles/designRole';
import { splitDisplayFigure } from '../lib/displayFormat';

// A style that places the figure's row (margins) goes to the row; one that
// draws text (a colour) goes to each piece.
const LAYOUT_STYLE = /^(margin|padding|flex|align|width|height|min|max|position|top|left|right|bottom|gap|rowGap|columnGap)/;
function splitStyle(style) {
  const flat = StyleSheet.flatten(style) || {};
  const row = {};
  const piece = {};
  for (const k of Object.keys(flat)) (LAYOUT_STYLE.test(k) ? row : piece)[k] = flat[k];
  return { row, piece };
}

/**
 * @param {{ children: string|number, role?: 'big'|'bigCompact'|'stat', muted?: boolean, style?: any, testID?: string }} props
 */
export default function DisplayFigure({ children, role = 'stat', muted = false, style, testID = 'display-figure' }) {
  const t = useTheme();
  const { fontScale } = useWindowDimensions();
  const color = muted ? t.colors.textMuted : t.colors.textPrimary;
  const text = String(children);
  const parts = splitDisplayFigure(text);
  const piece = (extra, kids) => {
    const r = designRole(role, color);
    return <Text maxFontSizeMultiplier={r.maxFontSizeMultiplier} style={[r.style, extra]}>{kids}</Text>;
  };
  if (!parts) {
    return <View testID={testID} accessible accessibilityLabel={text} style={style}>{piece(null, text)}</View>;
  }
  const { row, piece: pieceStyle } = splitStyle(style);
  const { fontSize, cap } = designRoleSize(role);
  const gap = Math.round(fontSize * 0.28 * Math.min(Math.max(fontScale, 0.5), cap));
  return (
    <View testID={testID} accessible accessibilityLabel={text} style={[styles.row, { columnGap: gap }, row]}>
      {piece(pieceStyle, parts.figure)}
      {piece(pieceStyle, parts.unit)}
      {parts.rest ? piece(pieceStyle, parts.rest) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline' },
});
