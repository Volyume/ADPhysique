/**
 * CameraActions: the alternatives at the foot of a camera surface, shared by both scanners.
 *
 * Design round 2 (2026-12-19, V-060/V-061/W-018, R1): the doors beside a live picture ("Enter barcode number", "No barcode?
 * Scan the label", "Skip name", "Type it in") were bare words on a scrim. They are the kit's secondary button, in a row of
 * equal widths (one alone takes the row), the same component on both scanners. `title` is what is drawn; `accessibilityLabel`
 * keeps the full spoken name.
 *
 * @param {{ actions: { key?: string, title: string, accessibilityLabel?: string, onPress: () => void }[], style?: any }} props
 */
import { StyleSheet, View } from 'react-native';
import Button from '../Button';
import { redesignTokens } from '../../styles/theme';

export default function CameraActions({ actions, style }) {
  const list = (actions || []).filter(Boolean);
  if (list.length === 0) return null;
  return (
    <View style={[styles.row, style]}>
      {list.map((a) => (
        <View key={a.key || a.title} style={styles.cell}>
          <Button title={a.title} variant="secondary" size="sm" fullWidth onPress={a.onPress} accessibilityLabel={a.accessibilityLabel || a.title} />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignSelf: 'stretch', columnGap: redesignTokens.space.sm },
  cell: { flex: 1, minWidth: 0 },
});
