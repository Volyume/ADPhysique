/**
 * EntryRow: a hairline row in a Community section that is a door or a line of
 * settings rather than a person (LOC-871, LOC-855 piece 14, F-344, F-440).
 *
 * The approved row (the kit's RowLink, as `NavRow` draws it): an optional plain
 * muted glyph, the title in the `label` role, an optional second line in
 * `detail` muted, and a chevron (or the caller's `trailing`), at least 52 dp
 * tall, divided from the row above by the hairline. No tile behind the glyph,
 * no box, no side gutter inside a Page (the page token supplies it).
 *
 * Props:
 *   icon        a glyph name for the leading mark, drawn through `Icon` at the row role
 *   leading     a node used instead of the glyph (an avatar)
 *   title       the row's name
 *   subtitle    optional second line, never truncated (a requirement is a
 *               sentence the person needs whole)
 *   trailing    a node in place of the chevron; `null` for nothing
 *   first       no hairline above this row (the first of a section)
 *   onPress, onPressWithLayout  the open handlers (the latter is D188)
 *   big         accepted and ignored: a door is a row like every other
 *   destructive the title and glyph in `error` (Leave Community, Delete)
 *   disabled    dimmed to muted, a no-op press, the accessibility state
 *               `disabled` (a row that is not available yet)
 *   gutter      the side padding when the row is not in a page; defaults to `spacing.lg` (none in a page)
 *   accessibilityLabel  overrides the composed "title. subtitle"
 *   trailingActions  true when `trailing` holds a button (round 3R, SF2). It is
 *               detected for any trailing element that is not plain `Text`;
 *               pass it to force or to switch it off. The row is then NOT one
 *               accessible element: its text is a labelled group and each inner
 *               control carries its own label, so VoiceOver and TalkBack can
 *               reach "Accept", "Decline", "Change" and the like.
 */
import { Children, isValidElement } from 'react';
import { View, StyleSheet } from 'react-native';
import Text from '../Text';
import Type from '../Type';
import Icon from '../Icon';
import PressableCard from '../PressableCard';
import useTheme from '../../hooks/useTheme';
import { spacing } from '../../styles/theme';
import { holdHyphens } from '../../lib/displayFormat';
import useStackAtLargeText from '../../hooks/useStackAtLargeText';
import { useInPage, useInPanel } from './pageContext';

const ROW_MIN = 52;
const NOOP = () => {};

/** True for a trailing element that is more than a line of text. */
export function hasInteractiveTrailing(trailing) {
  if (trailing === undefined || trailing === null || trailing === false) return false;
  return Children.toArray(trailing).some((c) => isValidElement(c) && c.type !== Text);
}

export default function EntryRow({
  icon, leading, title, subtitle, trailing, onPress, onPressWithLayout, first = false, destructive = false, disabled = false, accessibilityLabel, trailingActions, gutter: gutterProp,
}) {
  const t = useTheme();
  // `gutter` lets a row on a bleed (a sheet's menu rows) carry the page token itself (LOC-975, D12).
  const inPage = useInPage();
  const inPanel = useInPanel();
  // Inside a panel the panel pays the inset (Band), so the row adds none.
  const gutter = gutterProp != null ? gutterProp : (inPage || inPanel ? 0 : spacing.lg);
  const actions = trailingActions ?? hasInteractiveTrailing(trailing);
  // At large text a button at the row's end drops under the words instead of squeezing or overlapping them (lane V).
  const stackTrailing = useStackAtLargeText() && actions;
  const label = accessibilityLabel || [title, subtitle].filter(Boolean).join('. ');
  const pressable = !disabled && !!(onPress || onPressWithLayout);
  const tone = disabled ? 'muted' : 'ink';
  const glyph = disabled || destructive ? (destructive ? t.colors.error : t.colors.textMuted) : t.colors.textMuted;
  return (
    <PressableCard
      onPress={disabled ? NOOP : onPress}
      onPressWithLayout={disabled ? undefined : onPressWithLayout}
      disabled={disabled || (!onPress && !onPressWithLayout)}
      accessibilityRole="button"
      accessibilityState={disabled ? { disabled: true } : undefined}
      accessibilityLabel={actions ? undefined : label}
      accessible={actions ? false : undefined}
      style={[
        styles.row,
        { paddingHorizontal: gutter, minHeight: ROW_MIN },
        !first && { borderTopColor: t.colors.borderSubtle, borderTopWidth: StyleSheet.hairlineWidth },
      ]}
    >
      <View style={[styles.inner, stackTrailing && styles.innerStacked]}>
        <View
          style={styles.group}
          accessible={actions ? true : undefined}
          accessibilityRole={actions ? (pressable ? 'button' : 'text') : undefined}
          accessibilityLabel={actions ? label : undefined}
        >
          {leading || (icon ? <Icon name={icon} role="row" color={glyph} /> : null)}
          <View style={styles.text}>
            <Type role="label" tone={tone} style={destructive ? { color: t.colors.error } : undefined}>{holdHyphens(title)}</Type>
            {subtitle ? <Type role="detail" tone="muted" style={styles.sub}>{subtitle}</Type> : null}
          </View>
        </View>
        {trailing === undefined ? <Icon name="chevron" role="inline" color={t.colors.textMuted} /> : (stackTrailing ? <View style={styles.trailingStacked}>{trailing}</View> : trailing)}
      </View>
    </PressableCard>
  );
}

const styles = StyleSheet.create({
  row: { justifyContent: 'center' },
  inner: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.sm },
  innerStacked: { flexDirection: 'column', alignItems: 'stretch', gap: spacing.sm },
  trailingStacked: { alignSelf: 'flex-start' },
  sub: { marginTop: spacing.xxs },
  group: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  text: { flex: 1 },
});
