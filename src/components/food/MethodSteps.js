/**
 * MethodSteps: a recipe's method, drawn the same way wherever one is read (the
 * person's own recipe sheet, a suggested meal's sheet and the meal plan).
 *
 * The list is the plain numbered list of CommunityJoinScreen's four rules: a
 * numeral column, then the sentence, no dividers. The heading is the caller's.
 * Read-only, no I/O.
 *
 * Props:
 *   steps    string[]; nothing is drawn when empty
 *   minutes  optional, "About 25 minutes" above the list
 *   batch    optional sentence on keeping and freezing, under the list
 */
import { View, StyleSheet } from 'react-native';
import Type from '../Type';
import { spacing } from '../../styles/theme';

export default function MethodSteps({ steps, minutes = null, batch = null }) {
  if (!steps?.length) return null;
  return (
    <View style={styles.wrap}>
      {minutes ? <Type role="detail" tone="muted">{`About ${minutes} minutes`}</Type> : null}
      <View style={styles.list} accessibilityRole="list">
        {steps.map((line, i) => (
          <View key={`${i}-${line}`} style={styles.line} accessible accessibilityLabel={`${i + 1}. ${line}`}>
            <Type role="body" tone="muted" style={styles.number}>{`${i + 1}.`}</Type>
            <Type role="body" style={styles.text}>{line}</Type>
          </View>
        ))}
      </View>
      {batch ? <Type role="detail" tone="muted">{batch}</Type> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.xs },
  list: { paddingVertical: spacing.sm, gap: spacing.sm },
  line: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  number: { minWidth: spacing.xl },
  text: { flex: 1, minWidth: 0 },
});
