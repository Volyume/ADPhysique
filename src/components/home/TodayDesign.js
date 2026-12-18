/**
 * TodayDesign: the parts the redesigned Today is drawn from (LOC-742 Step 4,
 * plan section 3; ported from the approved kit's Layout, Buttons and States,
 * tag loc742-samples). Each part draws the approved look from `redesignTokens`
 * and `designRole` only, with nothing hard-coded; Today reaches them only on
 * its redesigned path (`t.redesign`, behind the one redesign flag), so with the
 * flag off none of this renders.
 *
 * Grouping uses the two devices the design allows: the grey panel for "act or
 * read today" and hairline rows for "go somewhere else". A row carries one
 * action: a "+" text action sits on a row that has no chevron (review item 7).
 * The "needs you" line and the plan-rebuild and offer lines are the SAME plain
 * attention row, with no fill and no underlined link (review items 46 and 50).
 * Start workout, drawn by the shared Button, is the only dark button on Today.
 *
 * Presentation only: every handler and every gate reaches these parts as a
 * prop from the code that already owned it.
 */
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import Icon, { ICON_MEANING, ICON_ROLES, textIconScale } from '../Icon';
import Text from '../Text';
import PressableCard from '../PressableCard';
import { designRole } from '../../styles/designRole';
import useStackAtLargeText from '../../hooks/useStackAtLargeText';
import { redesignTokens } from '../../styles/theme';

const pv = redesignTokens;
const ICON_ROLE_INLINE = ICON_ROLES.inline;

/** Text in one of the approved roles, at the role's own text-size cap. */
export function DesignText({ role = 'body', muted, color, style, children, ...rest }) {
  const r = designRole(role, color ?? (muted ? pv.color.muted : pv.color.ink));
  return <Text maxFontSizeMultiplier={r.maxFontSizeMultiplier} style={[r.style, style]} {...rest}>{children}</Text>;
}

/** The action word each "needs you" occupant carries (the approved Today frames, B02). */
export const ATTENTION_ACTION = Object.freeze({
  block_complete: 'Choose',
  plan_choice: 'Update',
  coach_decision: 'See why',
  check_in: 'Check in',
  first_review: 'Open',
  limitation_decision: 'Open',
  recovery_state: 'Read',
  deload_suggestion: 'See why',
  re_entry: 'Answer',
  plan_note: 'See',
  phase_mismatch: 'Update',
  safety: 'Open',
});

/** The grey grouped panel. */
export function TodayPanel({ children, style, testID }) {
  return <View style={[styles.panel, style]} testID={testID}>{children}</View>;
}

/**
 * A quiet inline action ("+ Log weight"): glyph and words, a 44 dp hit area.
 * It wraps under its label when the row is too narrow (S2).
 */
export function TodayTextAction({ label, icon = 'add', onPress, accessibilityLabel, testID }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel || label}
      hitSlop={pv.hit.slop(44)}
      onPress={onPress}
      testID={testID}
      style={styles.textAction}
    >
      {icon ? <Icon name={icon} role="inline" color={pv.color.ink} /> : null}
      <DesignText role="action">{label}</DesignText>
    </Pressable>
  );
}

/**
 * A hairline-separated row: leading glyph (or a `leading` node, such as a
 * status mark), label, muted detail, an optional
 * trailing control and a chevron. `chevron={false}` for a row whose one tap
 * target is its trailing action; a row never carries both (item 7). At large
 * text (1.3x and over) a trailing action drops under the label instead of
 * squeezing it (S2).
 *
 * `info` ({ onPress, accessibilityLabel }) draws a small info control right after the label that opens
 * an explanation on demand (F-203: the reason behind a target). It sits inside the label line, so the
 * row keeps its height and its one trailing action; it is its own 44pt tap target, never the row's.
 */
export function TodayRow({
  label, detail, leadingIcon, leading, trailing, info, chevron = true, onPress, onLongPress, delayLongPress, first, inPanel, accessibilityLabel, accessibilityState, accessibilityActions, onAccessibilityAction, testID,
}) {
  const stackAtLargeText = useStackAtLargeText();
  // The info glyph sits beside the label, so it grows with the words (LOC-1017, N7).
  const { fontScale } = useWindowDimensions();
  const stacked = Boolean(trailing) && stackAtLargeText;
  const Wrap = onPress ? PressableCard : View;
  const wrapProps = onPress
    ? {
      onPress,
      onLongPress,
      delayLongPress,
      accessibilityLabel: accessibilityLabel || (detail ? `${label}, ${detail}` : label),
      accessibilityState,
      accessibilityActions,
      onAccessibilityAction,
    }
    : {};
  return (
    <Wrap
      {...wrapProps}
      testID={testID}
      style={[styles.row, !first && styles.rowRule, !first && inPanel && styles.rowRuleInPanel]}
    >
      {leading || (leadingIcon ? <Icon name={leadingIcon} role="row" color={pv.color.muted} /> : null)}
      <View style={styles.rowCopy}>
        {info ? (
          <View style={styles.labelLine}>
            <DesignText role="label" style={styles.labelText}>{label}</DesignText>
            <Pressable
              onPress={info.onPress}
              hitSlop={pv.hit.slop(ICON_ROLE_INLINE)}
              accessibilityRole="button"
              accessibilityLabel={info.accessibilityLabel}
              testID={testID ? `${testID}-info` : undefined}
              style={styles.info}
            >
              <Icon name={ICON_MEANING.targetReason} role="inline" color={pv.color.muted} scale={textIconScale(fontScale)} />
            </Pressable>
          </View>
        ) : <DesignText role="label">{label}</DesignText>}
        {detail ? <DesignText role="detail" muted style={styles.rowDetail}>{detail}</DesignText> : null}
        {stacked ? <View style={styles.rowTrailingStack}>{trailing}</View> : null}
      </View>
      {stacked ? null : trailing}
      {chevron && onPress ? <Icon name="chevron" role="inline" color={pv.color.muted} /> : null}
    </Wrap>
  );
}

/**
 * The plain attention row (review items 46 and 50): the words, then the action
 * and a chevron at the right, between two hairlines. No fill and no underlined
 * link. `onDismiss` (a "not now" the code already offers on some lines) stays
 * as its own small control beside the row, never inside it.
 */
export function TodayAttentionRow({
  text, actionLabel, onPress, onDismiss, accessibilityLabel, wrap = true, testID,
}) {
  return (
    <View style={styles.attentionWrap}>
      <PressableCard
        onPress={onPress}
        accessibilityLabel={accessibilityLabel || text}
        style={styles.attention}
        testID={testID}
      >
        <DesignText role="sub" style={styles.attentionText} numberOfLines={wrap ? undefined : 2}>{text}</DesignText>
        {actionLabel ? (
          <View style={styles.attentionAction}>
            <DesignText role="action">{actionLabel}</DesignText>
            <Icon name="chevron" role="inline" color={pv.color.muted} />
          </View>
        ) : null}
      </PressableCard>
      {onDismiss ? (
        <Pressable
          onPress={onDismiss}
          hitSlop={pv.hit.slop(44)}
          accessibilityRole="button"
          accessibilityLabel={`Dismiss: ${accessibilityLabel || text}`}
          testID={testID ? `${testID}-dismiss` : undefined}
          style={styles.dismiss}
        >
          <Icon name="close" role="inline" color={pv.color.muted} />
        </Pressable>
      ) : null}
    </View>
  );
}

/**
 * The training-block line under the workout name: one calm muted line and a
 * chevron, opening the block-shape sheet (the same line the legacy chip read).
 */
export function TodayChip({ line, onPress, accessibilityLabel }) {
  return (
    <PressableCard onPress={onPress} accessibilityLabel={accessibilityLabel || line} style={styles.chip} testID="readiness-chip">
      <DesignText role="detail" muted style={styles.chipText}>{line}</DesignText>
      <Icon name="chevron" role="inline" color={pv.color.muted} />
    </PressableCard>
  );
}

const styles = StyleSheet.create({
  panel: { backgroundColor: pv.color.surface, borderRadius: pv.round.panel, paddingHorizontal: pv.space.md, paddingVertical: pv.space.hair * 2 },
  textAction: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: pv.space.xs, flexShrink: 1 },
  row: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: pv.space.md, paddingVertical: pv.space.sm },
  rowRule: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: pv.color.line },
  rowRuleInPanel: { borderTopColor: pv.color.lineInPanel },
  rowCopy: { flex: 1, minWidth: 0 },
  rowDetail: { marginTop: pv.space.hair * 2 },
  labelLine: { flexDirection: 'row', alignItems: 'center', gap: pv.space.xs },
  labelText: { flexShrink: 1 },
  info: { justifyContent: 'center', alignItems: 'center' },
  rowTrailingStack: { alignItems: 'flex-start', marginTop: pv.space.hair * 2 },
  // The notice is a card (the card colour, the panel radius and inset of every other card), not a table row between rules.
  attentionWrap: { flexDirection: 'row', alignItems: 'center', backgroundColor: pv.color.surface, borderRadius: pv.round.panel, paddingHorizontal: pv.space.md },
  attention: { flex: 1, minHeight: 52, paddingVertical: pv.space.sm, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: pv.space.sm },
  attentionText: { flexShrink: 1 },
  attentionAction: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: pv.space.xs },
  dismiss: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  chip: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: pv.space.sm, marginTop: pv.space.sm },
  chipText: { flex: 1, minWidth: 0 },
});
