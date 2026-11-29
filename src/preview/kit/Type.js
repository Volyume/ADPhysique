/**
 * T: the preview text primitive. One role per call (`pv.text`), Inter only,
 * colour limited to ink, muted or white on ink: amber is never a text colour
 * (2.03:1 on white). Honours the phone's text size up to the role's cap, so
 * every screen survives the largest size (S2); long copy wraps, it does not
 * collide. Tabular figures on numeric roles.
 */
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Text from '../../components/Text';
import pv from './tokens';

const COLOURS = { ink: pv.color.ink, muted: pv.color.muted, onInk: pv.color.onInk };

/**
 * A figure and its unit are one unit (LOC-768 items 60 and 61). Two rules, both held at every text size:
 *  - the pair never splits mid-run ("92.4 kg" never wraps to "92.4" over "kg"), and
 *  - no text is clipped or pushed past its container.
 * Inline roles (a row value, a label) get the first from a non-breaking space (U+00A0) joined here, once, since every
 * preview string goes through this primitive: a line that runs out of room breaks at the spaces around the figure
 * instead (the date side gives way). A non-breaking run is one unbreakable word, so it is only safe while it is short:
 * a display figure at 2.0x ("1,992 kcal/day" at 60 px) is wider than its card, and a run that cannot break is cut off.
 * The display roles therefore take the second rule by shape: the figure and the unit are two separate pieces in a
 * wrapping row, each whole, and a pair that does not fit the line moves its unit down as a whole piece.
 * The unit must end at a non-letter, so "kcal/day" joins and "30 grams" or "5 gentle" do not.
 */
const FIGURE_UNIT = /(\d) (kg|lbs?|kcal|g|cm|mins?|reps?|sets?|%)(?![A-Za-z0-9])/g;
export const joinFigureUnit = (text) => (typeof text === 'string' ? text.replace(FIGURE_UNIT, '$1\u00A0$2') : text);
/**
 * A web address has no space to break at, so a long one (".org" at 2.0x) is wider than its line and runs past it
 * (LOC-768 round 3d, LOC-800). The same primitive that joins a figure and its unit gives an address its break points:
 * a zero-width space after each dot, so the line breaks beside a dot and never in the middle of a word. Only an address
 * is touched: a letter-led dotted name that ends in a web suffix, with an optional path.
 */
const WEB_ADDRESS = /\b[A-Za-z][A-Za-z0-9-]*(?:\.[A-Za-z][A-Za-z0-9-]*)*\.(?:com|org|app|uk|net|io|gov|dev|eu)\b(?:\/\S*)?/g;
export const breakAtDots = (text) => (typeof text === 'string' ? text.replace(WEB_ADDRESS, (a) => a.replace(/\./g, '.\u200B')) : text);
const shape = (text) => breakAtDots(joinFigureUnit(text));
// JSX such as `{n} kg` arrives as ['92.4', ' kg']: plain pieces are read as the one string they draw before the pair is looked for.
const isPlain = (c) => typeof c === 'string' || typeof c === 'number';
const joinChildren = (children) => {
  if (!Array.isArray(children)) return shape(children);
  return children.every(isPlain) ? shape(children.join('')) : children.map(shape);
};
const plainString = (children) => {
  if (isPlain(children)) return String(children);
  return Array.isArray(children) && children.every(isPlain) ? children.join('') : null;
};

/** The roles drawn at display size: the hero figures of the kit. They never carry a no-break run (see above). */
export const DISPLAY_ROLES = Object.freeze(['big', 'bigCompact', 'stat']);
const UNIT_PIECE = /^(\S*\d) ((?:kg|lbs?|kcal|g|cm|mins?|reps?|sets?|%)(?![A-Za-z0-9])\S*)(?: (.+))?$/;
/**
 * A display text read as figure, unit and what follows ("34 kg × 8" is "34", "kg", "× 8"); null when it is not a
 * figure with a unit at its start.
 * @param {string|null} text
 */
export function splitDisplayFigure(text) {
  const m = typeof text === 'string' ? UNIT_PIECE.exec(text) : null;
  return m ? { figure: m[1], unit: m[2], rest: m[3] || null } : null;
}
// A style that places the figure's row ("marginVertical") goes to the row; one that draws text (a colour) goes to each piece.
const LAYOUT_STYLE = /^(margin|padding|flex|align|width|height|min|max|position|top|left|right|bottom|gap|rowGap|columnGap)/;
const splitStyle = (style) => {
  const flat = StyleSheet.flatten(style) || {};
  const row = {};
  const piece = {};
  for (const k of Object.keys(flat)) (LAYOUT_STYLE.test(k) ? row : piece)[k] = flat[k];
  return { row, piece };
};

/**
 * @param {{ role?: keyof typeof pv.text, tone?: 'ink'|'muted'|'onInk', style?: any, children?: any }} props
 */
export default function T({ role = 'body', tone = 'ink', style, children, ...rest }) {
  const { cap, tabular, ...face } = pv.text[role];
  const { fontScale } = useWindowDimensions();
  const display = DISPLAY_ROLES.includes(role);
  const text = (extra, kids, props = {}) => (
    <Text
      maxFontSizeMultiplier={cap}
      style={[face, { color: COLOURS[tone] }, tabular ? styles.tabular : null, extra]}
      {...props}
    >
      {kids}
    </Text>
  );
  if (!display) return text(style, joinChildren(children), rest);
  const parts = splitDisplayFigure(plainString(children));
  if (!parts) return text(style, children, rest);
  const { row, piece } = splitStyle(style);
  const gap = Math.round(face.fontSize * 0.28 * Math.min(Math.max(fontScale, 0.5), cap));
  return (
    <View
      testID="display-figure"
      accessible
      accessibilityLabel={plainString(children)}
      style={[styles.figureRow, { columnGap: gap }, row]}
      {...rest}
    >
      {text(piece, parts.figure)}
      {text(piece, parts.unit)}
      {parts.rest ? text(piece, parts.rest) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  tabular: { fontVariant: ['tabular-nums'] },
  figureRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline' },
});
