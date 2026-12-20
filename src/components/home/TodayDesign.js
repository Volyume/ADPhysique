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
import Button from '../Button';
import PromptCard from '../PromptCard';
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
 * An action that does something in place at the end of a row or card ("Log food", "Edit", "Check in",
 * "Dismiss"): the kit's one compact outlined button (Button, secondary, small), so a tappable word is never
 * drawn as bare bold text. Its touch area is grown to 48 dp by Button itself. `icon` is kept for the callers
 * that still pass it and is not drawn: the words carry the action.
 */
export function TodayTextAction({ label, onPress, accessibilityLabel, testID }) {
  return (
    <Button
      variant="secondary"
      size="sm"
      fullWidth={false}
      title={label}
      onPress={onPress}
      accessibilityLabel={accessibilityLabel || label}
      testID={testID}
    />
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
 * The attention notice (review items 46 and 50): the words, then the action word and its chevron, on the one
 * dismissible prompt card. No underlined link. `onDismiss` (a "not now" the code already offers on some lines)
 * stays as its own small control on the card's inner edge, never inside the tap.
 */
export function TodayAttentionRow({
  text, actionLabel, onPress, onDismiss, accessibilityLabel, wrap = true, testID,
}) {
  // Design audit 2026-12-19 (#8, #12): the notice is the one dismissible prompt card (PromptCard), with the panel's
  // own 16 inset (it was 12, 4 px off every other Today card) and the cross on the chevron column.
  return (
    <PromptCard
      line={text}
      actionLabel={actionLabel}
      onPress={onPress}
      onDismiss={onDismiss}
      accessibilityLabel={accessibilityLabel || text}
      dismissLabel={onDismiss ? `Dismiss: ${accessibilityLabel || text}` : undefined}
      wrap={wrap}
      testID={testID}
      dismissTestID={testID ? `${testID}-dismiss` : undefined}
    />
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
  panel: { backgroundColor: pv.color.surface, borderRadius: pv.round.panel, borderWidth: pv.color.panelEdgeWidth, borderColor: pv.color.panelEdge, paddingHorizontal: pv.space.lg, paddingVertical: pv.space.hair * 2 },
  row: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: pv.space.md, paddingVertical: pv.space.sm },
  rowRule: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: pv.color.rule },
  rowRuleInPanel: { borderTopColor: pv.color.lineInPanel },
  rowCopy: { flex: 1, minWidth: 0 },
  rowDetail: { marginTop: pv.space.hair * 2 },
  labelLine: { flexDirection: 'row', alignItems: 'center', gap: pv.space.xs },
  labelText: { flexShrink: 1 },
  info: { justifyContent: 'center', alignItems: 'center' },
  rowTrailingStack: { alignItems: 'flex-start', marginTop: pv.space.hair * 2 },
  chip: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: pv.space.sm, marginTop: pv.space.sm },
  chipText: { flex: 1, minWidth: 0 },
});
