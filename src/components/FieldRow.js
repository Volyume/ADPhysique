import { View, StyleSheet } from 'react-native';
import Text from './Text';
import Icon from './Icon';
import PressableCard from './PressableCard';
import useTheme from '../hooks/useTheme';
import { designRole } from '../styles/designRole';
import { redesignTokens } from '../styles/theme';
import { FIELD_LABEL_ROLE, FIELD_VALUE_ROLE } from '../styles/fieldIdiom';

// A field that opens a picker, drawn as the approved frames draw every field: the muted label over the value, a
// chevron, a hairline under it. The same idiom as the shared Dropdown, so a form never mixes a row and a field
// (LOC-1117, review of 313bef406).
export default function FieldRow({ label, value, onPress, accessibilityLabel, style }) {
  const t = useTheme();
  const l = designRole(FIELD_LABEL_ROLE, t.colors.textMuted);
  const v = designRole(FIELD_VALUE_ROLE, t.colors.textPrimary);
  return (
    <PressableCard
      style={[styles.row, { borderBottomColor: t.colors.borderSubtle }, style]}
      onPress={onPress}
      accessibilityLabel={accessibilityLabel || `${label}. ${value}`}
    >
      <View style={styles.text}>
        <Text maxFontSizeMultiplier={l.maxFontSizeMultiplier} style={[l.style, styles.label]}>{label}</Text>
        <Text maxFontSizeMultiplier={v.maxFontSizeMultiplier} style={v.style}>{value}</Text>
      </View>
      <Icon name="chevron" role="inline" color={t.colors.textMuted} />
    </PressableCard>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row', alignItems: 'center', gap: redesignTokens.space.md,
    paddingTop: 0, paddingBottom: redesignTokens.space.sm, borderBottomWidth: StyleSheet.hairlineWidth * 2,
  },
  text: { flex: 1 },
  label: { marginBottom: redesignTokens.space.xxs }, // the same `space.xxs` the shared Dropdown leaves under its label
});
