import { View, StyleSheet } from 'react-native';
import Text from './Text';
import Icon from './Icon';
import PressableCard from './PressableCard';
import useTheme from '../hooks/useTheme';
import { designRole } from '../styles/designRole';
import { redesignTokens, radius } from '../styles/theme';
import { FIELD_LABEL_ROLE, FIELD_VALUE_ROLE } from '../styles/fieldIdiom';

// A field that opens a picker, drawn as the approved frames draw every field: the muted label over the value, a
// chevron, a hairline under it. The same idiom as the shared Dropdown, so a form never mixes a row and a field
// (LOC-1117, review of 313bef406).
export default function FieldRow({ label, value, onPress, accessibilityLabel, style }) {
  const t = useTheme();
  const l = designRole(FIELD_LABEL_ROLE, t.colors.textMuted);
  const v = designRole(FIELD_VALUE_ROLE, t.colors.textPrimary);
  return (
    <View style={style}>
      <Text maxFontSizeMultiplier={l.maxFontSizeMultiplier} style={[l.style, styles.label]}>{label}</Text>
      <PressableCard
        style={[styles.row, { backgroundColor: t.colors.surface2, borderColor: t.colors.border }]}
        onPress={onPress}
        accessibilityLabel={accessibilityLabel || `${label}. ${value}`}
      >
        <Text maxFontSizeMultiplier={v.maxFontSizeMultiplier} style={[v.style, styles.text]}>{value}</Text>
        {/* Design audit 2026-12-19 (#75): a field that opens a picker draws the Dropdown's down chevron, so one form
            never mixes chevron-down and chevron-right for the same kind of control. */}
        <Icon name="chevron-down" role="inline" color={t.colors.textMuted} />
      </PressableCard>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row', alignItems: 'center', gap: redesignTokens.space.md,
    // The shared TextField's box (owner order 19 Dec 2026): same outline, radius, 50 dp height.
    paddingHorizontal: redesignTokens.space.lg, paddingVertical: redesignTokens.space.sm, minHeight: 50,
    borderWidth: 1.5, borderRadius: radius.md,
  },
  text: { flex: 1 },
  label: { marginBottom: redesignTokens.space.sm }, // the gap the shared TextField and Dropdown leave under their label
});
