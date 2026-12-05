import { View, StyleSheet } from 'react-native';
import Type from './Type';
import Icon from './Icon';
import Press from './Press';
import useTheme from '../hooks/useTheme';
import { redesignTokens } from '../styles/theme';

// Shared collapsible section, extracted from MethodologyScreen (U-B-1 §3) and
// generalised: renders `children` when given, otherwise the legacy `body`
// string. The header is a hairline row (the approved RowLink shape, F-138 /
// LOC-866): the title wraps whole beside a chevron, the row is at least 48 dp
// tall and carries the accessibility expanded-state, so the disclosure is
// screen-reader navigable. A run of sections is separated by the hairline the
// rest of the app uses; the first of a run passes `first` (no line above it) and
// a run inside a grey panel passes `inPanel` (the panel's own line colour).
// No box around a section: the redesign draws containers as a panel or as
// hairline rows only.
export default function CollapsibleSection({ title, body, open, onToggle, children, first = false, inPanel = false }) {
  const t = useTheme();
  const line = inPanel ? redesignTokens.color.lineInPanel : t.colors.borderSubtle;
  return (
    <View style={!first ? { borderTopWidth: StyleSheet.hairlineWidth * 2, borderTopColor: line } : null}>
      <Press
        label={title}
        onPress={onToggle}
        accessibilityState={{ expanded: !!open }}
        style={styles.header}
      >
        <Type role="label" style={styles.title}>{title}</Type>
        <Icon name={open ? 'chevron-up' : 'chevron-down'} role="inline" color={t.colors.textMuted} />
      </Press>
      {open
        ? (children != null
          ? <View style={styles.children}>{children}</View>
          : (body ? <Type role="body" tone="muted" paragraph style={styles.body}>{body}</Type> : null))
        : null}
    </View>
  );
}

const S = redesignTokens.space;

const styles = StyleSheet.create({
  // At least 48 dp (the platform minimum) so the whole row is the tap target.
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    columnGap: S.md,
    minHeight: 48,
    paddingVertical: S.sm,
  },
  title: { flex: 1, minWidth: 0 },
  body: { paddingBottom: S.md },
  children: { paddingBottom: S.md, gap: S.md },
});
