/**
 * SwitchRow (D221 visual law V3, lane 2B): a line of settings with a switch,
 * in a band. The same anatomy as `EntryRow` (64 dp with a subtitle, 56 dp
 * without, a 32 dp `surface2` mark when an icon is given, a hairline below
 * spanning the band) with the platform `Switch` at the end in place of a
 * chevron. The row itself is not pressable: the switch is the control, a
 * 48 dp target, and carries the row's label so a screen reader announces
 * what it changes.
 *
 * Props:
 *   icon       optional Ionicons name for the leading mark
 *   title      the setting's name
 *   subtitle   optional second line, never truncated
 *   value      the switch's state
 *   onValueChange, disabled
 *   accessibilityLabel  overrides the title as the switch's label
 */
import { View, StyleSheet } from 'react-native';
import Switch from '../Switch';
import Text from '../Text';
import useTheme from '../../hooks/useTheme';
import { spacing, withAlpha, alpha } from '../../styles/theme';
import Icon from '../Icon';
import InfoTooltip from '../InfoTooltip';
import { useInPage, useInPanel } from './pageContext';
import { touchTarget } from '../../styles/layout';
import useStackAtLargeText from '../../hooks/useStackAtLargeText';

const ROW_ONE_LINE = 56;
const ROW_TWO_LINES = 64;

export default function SwitchRow({
  icon, title, subtitle, value, onValueChange, disabled = false, accessibilityLabel, info,
}) {
  const t = useTheme();
  // The same inset as an EntryRow: the page edge in a page; in a panel the panel pays the inset (Band).
  const inPage = useInPage();
  const inPanel = useInPanel();
  const gutter = inPage || inPanel ? 0 : spacing.lg;
  // Large text (L-026): the switch drops under its text, left aligned, so the text keeps the row's full width.
  const stacked = useStackAtLargeText();
  const iconNode = icon ? <Icon name={icon} role="row" color={t.colors.textMuted} /> : null;
  const textBlock = (
    <View style={styles.text}>
      {/* Design round 5 (V5-008): `info` keeps the long explanation one tap away, beside the title, so the line under it stays short. */}
      {info ? (
        <View style={styles.titleRow}>
          <Text style={[t.type.body, { color: t.colors.textPrimary }]}>{title}</Text>
          <InfoTooltip text={info} />
        </View>
      ) : <Text style={[t.type.body, { color: t.colors.textPrimary }]}>{title}</Text>}
      {subtitle ? (
        <Text style={[t.type.bodySm, { color: t.colors.textSecondary }]}>{subtitle}</Text>
      ) : null}
    </View>
  );
  return (
    <View
      style={[
        styles.row,
        stacked && styles.rowStacked,
        { paddingHorizontal: gutter, minHeight: subtitle ? ROW_TWO_LINES : ROW_ONE_LINE, borderBottomColor: t.colors.borderSubtle },
      ]}
    >
      {stacked && icon ? (
        // LQ7-005 (2026-12-20): stacked, the icon stays on the title's first line, not on a line of its own.
        <View style={styles.headRow}>{iconNode}{textBlock}</View>
      ) : (
        <>{iconNode}{textBlock}</>
      )}
      <View style={[styles.control, stacked && styles.controlStacked]}>
        <Switch
          value={!!value}
          onValueChange={onValueChange}
          disabled={disabled}
          accessibilityLabel={accessibilityLabel || title}
          trackColor={{ false: t.colors.surface3, true: withAlpha(t.colors.primary, alpha.half) }}
          thumbColor={t.colors.primary}
          ios_backgroundColor={t.colors.surface2}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md, alignSelf: 'stretch' },
  rowStacked: { flexDirection: 'column', alignItems: 'flex-start' },
  text: { flex: 1, minWidth: 0, alignSelf: 'stretch' },
  controlStacked: { alignSelf: 'flex-start' },
  control: { minHeight: touchTarget.minimum, justifyContent: 'center' },
});
