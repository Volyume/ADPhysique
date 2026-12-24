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
import { View, StyleSheet, Pressable } from 'react-native';
import Switch from '../Switch';
import Text from '../Text';
import useTheme from '../../hooks/useTheme';
import { spacing, withAlpha, alpha, redesignTokens } from '../../styles/theme';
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
  // The switch is 27 dp high, so a touch anywhere on the row flips it. Not a screen-reader stop of its own.
  const flips = !disabled && typeof onValueChange === 'function';
  const Row = flips ? Pressable : View;
  const flipProps = flips ? { accessible: false, onPress: () => onValueChange(!value) } : null;
  const iconNode = icon ? <Icon name={icon} role="row" color={t.colors.textMuted} /> : null;
  const titleNode = info ? (
    // Design round 5 (V5-008): `info` keeps the long explanation one tap away, beside the title, so the line under it stays short.
    <View style={styles.titleRow}>
      <Text style={[t.type.body, { color: t.colors.textPrimary }]}>{title}</Text>
      <InfoTooltip text={info} />
    </View>
  ) : <Text style={[t.type.body, { color: t.colors.textPrimary }]}>{title}</Text>;
  const subtitleNode = subtitle ? (
    <Text style={[t.type.bodySm, { color: t.colors.textSecondary }]}>{subtitle}</Text>
  ) : null;
  const switchNode = (
    <View style={styles.control}>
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
  );
  // Round 8 (LP8-003): in a panel the rule is the row's TOP edge, pulled up by its own width and the panel's edge, so the
  // panel's overflow cuts off the first row's rule and no rule is left under the last row. Bare on a page it keeps the rule below.
  // Dark keeps its rule below every row (panelEdgeWidth is 0 there), so the dark panels are unchanged.
  const rule = inPanel && redesignTokens.color.panelEdgeWidth > 0
    ? { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: t.colors.borderSubtle, marginTop: -(StyleSheet.hairlineWidth + redesignTokens.color.panelEdgeWidth) }
    : { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: t.colors.borderSubtle };
  if (stacked) {
    // Large text (L-026, LQ8-002 2026-12-20): the switch stays on the title's line (the title wraps beside it); the
    // subtitle takes the row's full width under them.
    return (
      <Row {...flipProps} style={[styles.row, styles.rowStacked, rule, { paddingHorizontal: gutter, minHeight: subtitle ? ROW_TWO_LINES : ROW_ONE_LINE }]}>
        <View style={styles.headRow}>
          {iconNode ? <View style={styles.headIcon}>{iconNode}</View> : null}
          <View style={styles.text}>{titleNode}</View>
          {switchNode}
        </View>
        {subtitleNode}
      </Row>
    );
  }
  return (
    <Row {...flipProps} style={[styles.row, rule, { paddingHorizontal: gutter, minHeight: subtitle ? ROW_TWO_LINES : ROW_ONE_LINE }]}>
      {iconNode}
      <View style={[styles.text, styles.textCentred]}>
        {titleNode}
        {subtitleNode}
      </View>
      {switchNode}
    </Row>
  );
}

const styles = StyleSheet.create({
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
  },
  headRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md, alignSelf: 'stretch' },
  // The glyph sits on the title's first line (the title's line is taller than the glyph at large text).
  headIcon: { marginTop: spacing.xs },
  rowStacked: { flexDirection: 'column', alignItems: 'stretch', justifyContent: 'center' },
  text: { flex: 1, minWidth: 0, alignSelf: 'stretch' },
  // The column is as tall as the switch: a one-line title sits on the switch's centre line, not at its top.
  textCentred: { justifyContent: 'center' },
  control: { minHeight: touchTarget.minimum, justifyContent: 'center' },
});
