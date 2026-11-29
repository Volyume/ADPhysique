/**
 * T: the preview text primitive. One role per call (`pv.text`), Inter only,
 * colour limited to ink, muted or white on ink: amber is never a text colour
 * (2.03:1 on white). Honours the phone's text size up to the role's cap, so
 * every screen survives the largest size (S2); long copy wraps, it does not
 * collide. Tabular figures on numeric roles.
 */
import { StyleSheet } from 'react-native';
import Text from '../../components/Text';
import pv from './tokens';

const COLOURS = { ink: pv.color.ink, muted: pv.color.muted, onInk: pv.color.onInk };

/**
 * A figure and its unit are one unbreakable unit (LOC-768 item 60): "92.4 kg" never wraps to "92.4" over "kg".
 * Every preview string goes through this primitive, so a non-breaking space (U+00A0) joins them here, once, and
 * a line that runs out of room breaks at the spaces around the figure instead (the date side gives way).
 * The unit must end at a non-letter, so "kcal/day" joins and "30 grams" or "5 gentle" do not.
 */
const FIGURE_UNIT = /(\d) (kg|lbs?|kcal|g|cm|mins?|reps?|sets?|%)(?![A-Za-z0-9])/g;
export const joinFigureUnit = (text) => (typeof text === 'string' ? text.replace(FIGURE_UNIT, '$1\u00A0$2') : text);
// JSX such as `{n} kg` arrives as ['92.4', ' kg']: plain pieces are read as the one string they draw before the pair is looked for.
const isPlain = (c) => typeof c === 'string' || typeof c === 'number';
const joinChildren = (children) => {
  if (!Array.isArray(children)) return joinFigureUnit(children);
  return children.every(isPlain) ? joinFigureUnit(children.join('')) : children.map(joinFigureUnit);
};

/**
 * @param {{ role?: keyof typeof pv.text, tone?: 'ink'|'muted'|'onInk', style?: any, children?: any }} props
 */
export default function T({ role = 'body', tone = 'ink', style, children, ...rest }) {
  const { cap, tabular, ...face } = pv.text[role];
  return (
    <Text
      maxFontSizeMultiplier={cap}
      style={[face, { color: COLOURS[tone] }, tabular ? styles.tabular : null, style]}
      {...rest}
    >
      {joinChildren(children)}
    </Text>
  );
}

const styles = StyleSheet.create({ tabular: { fontVariant: ['tabular-nums'] } });
