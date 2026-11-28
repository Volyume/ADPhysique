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
      {children}
    </Text>
  );
}

const styles = StyleSheet.create({ tabular: { fontVariant: ['tabular-nums'] } });
