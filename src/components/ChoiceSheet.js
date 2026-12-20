// LOC-1117: the one plain "choose one" sheet for a filter that was a row of chips (Plan library collections and
// divisions, All sessions filter). A title, then hairline rows; the chosen row carries a tick. Opened from one plain row
// (NavRow), so the choices are not drawn on the page until asked for.
import { View, StyleSheet } from 'react-native';
import BottomSheet from './BottomSheet';
import Press from './Press';
import Type from './Type';
import Icon from './Icon';
import useTheme from '../hooks/useTheme';
import { spacing } from '../styles/theme';

/**
 * @param {{ visible: boolean, onClose: () => void, title: string,
 *   options: Array<{ key: string, label: string, sub?: string, group?: string }>, selectedKey?: string|null,
 *   onSelect: (key: string) => void }} props
 */
export default function ChoiceSheet({ visible, onClose, title, options, selectedKey = null, onSelect }) {
  const t = useTheme();
  let lastGroup = null;
  return (
    <BottomSheet visible={visible} onClose={onClose} accessibilityLabel={title}>
      <Type role="section" style={styles.title}>{title}</Type>
      {options.map((o, i) => {
        const groupHead = o.group && o.group !== lastGroup ? (
          <Type key={`g-${o.group}`} role="detail" tone="muted" style={styles.group}>{o.group}</Type>
        ) : null;
        lastGroup = o.group || lastGroup;
        const selected = o.key === selectedKey;
        return (
          <View key={o.key}>
            {groupHead}
            <Press
              label={o.label}
              accessibilityState={{ selected }}
              onPress={() => onSelect(o.key)}
              style={[styles.row, i > 0 && !groupHead ? { borderTopColor: t.colors.borderSubtle, borderTopWidth: StyleSheet.hairlineWidth } : null]}
            >
              {o.sub ? (
                <View style={styles.text}>
                  <Type role="label">{o.label}</Type>
                  <Type role="detail" tone="muted">{o.sub}</Type>
                </View>
              ) : <Type role="label" style={styles.text}>{o.label}</Type>}
              {selected ? <Icon name="checkmark" role="inline" color={t.colors.textPrimary} /> : null}
            </Press>
          </View>
        );
      })}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  title: { marginBottom: spacing.sm },
  group: { marginTop: spacing.md, marginBottom: spacing.xxs },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 48, paddingVertical: spacing.sm, gap: spacing.sm },
  text: { flex: 1 },
});
