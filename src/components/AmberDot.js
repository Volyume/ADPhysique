/**
 * The one amber dot: the logger's personal best mark and the not-opened-yet mark on a Guide (D246). Decorative: the
 * words beside it, or the control's spoken label, say what it means.
 */
import { StyleSheet, View } from 'react-native';
import { redesignTokens as pv } from '../styles/theme';

export default function AmberDot() {
  return <View style={styles.dot} />;
}

const styles = StyleSheet.create({
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: pv.color.amber },
});
