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
import Ionicons from '@expo/vector-icons/Ionicons';
import Text from '../Text';
import PressableCard from '../PressableCard';
import { designRole } from '../../styles/designRole';
import { redesignTokens } from '../../styles/theme';

const pv = redesignTokens;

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
      {icon ? <Ionicons name={icon} size={17} color={pv.color.ink} /> : null}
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
 */
export function TodayRow({
  label, detail, leadingIcon, leading, trailing, chevron = true, onPress, first, inPanel, accessibilityLabel, accessibilityState, testID,
}) {
  const { fontScale } = useWindowDimensions();
  const stacked = Boolean(trailing) && fontScale >= 1.3;
  const Wrap = onPress ? PressableCard : View;
  const wrapProps = onPress
    ? { onPress, accessibilityLabel: accessibilityLabel || (detail ? `${label}, ${detail}` : label), accessibilityState }
    : {};
  return (
    <Wrap
      {...wrapProps}
      testID={testID}
      style={[styles.row, !first && styles.rowRule, !first && inPanel && styles.rowRuleInPanel]}
    >
      {leading || (leadingIcon ? <Ionicons name={leadingIcon} size={22} color={pv.color.muted} /> : null)}
      <View style={styles.rowCopy}>
        <DesignText role="label">{label}</DesignText>
        {detail ? <DesignText role="detail" muted style={styles.rowDetail}>{detail}</DesignText> : null}
        {stacked ? <View style={styles.rowTrailingStack}>{trailing}</View> : null}
      </View>
      {stacked ? null : trailing}
      {chevron && onPress ? <Ionicons name="chevron-forward" size={17} color={pv.color.muted} /> : null}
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
            <Ionicons name="chevron-forward" size={17} color={pv.color.muted} />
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
          <Ionicons name="close" size={18} color={pv.color.muted} />
        </Pressable>
      ) : null}
    </View>
  );
}

/** Section heading with an optional right-aligned link; at large text the link drops under it. */
export function TodaySectionHead({ title, linkLabel, onLinkPress }) {
  return (
    <View style={styles.sectionHead}>
      <DesignText role="section" accessibilityRole="header" style={styles.sectionTitle}>{title}</DesignText>
      {linkLabel ? (
        <Pressable accessibilityRole="link" accessibilityLabel={linkLabel} hitSlop={pv.hit.slop(44)} onPress={onLinkPress} style={styles.textLink}>
          <DesignText role="link" muted>{linkLabel}</DesignText>
          <Ionicons name="chevron-forward" size={16} color={pv.color.muted} />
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
      <Ionicons name="chevron-forward" size={16} color={pv.color.muted} />
    </PressableCard>
  );
}

const styles = StyleSheet.create({
  panel: { backgroundColor: pv.color.surface, borderRadius: pv.round.panel, paddingHorizontal: 14, paddingVertical: 2 },
  textAction: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 5, flexShrink: 1 },
  textLink: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 3, flexShrink: 1 },
  row: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 11, paddingVertical: 9 },
  rowRule: { borderTopWidth: StyleSheet.hairlineWidth * 2, borderTopColor: pv.color.line },
  rowRuleInPanel: { borderTopColor: pv.color.lineInPanel },
  rowCopy: { flex: 1, minWidth: 0 },
  rowDetail: { marginTop: 2 },
  rowTrailingStack: { alignItems: 'flex-start', marginTop: 2 },
  attentionWrap: { flexDirection: 'row', alignItems: 'center', borderTopWidth: StyleSheet.hairlineWidth * 2, borderBottomWidth: StyleSheet.hairlineWidth * 2, borderColor: pv.color.line },
  attention: { flex: 1, minHeight: 52, paddingVertical: 9, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 10 },
  attentionText: { flexShrink: 1 },
  attentionAction: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 4 },
  dismiss: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  sectionHead: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 6, minHeight: 35 },
  sectionTitle: { flexShrink: 1 },
  chip: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginTop: 6 },
  chipText: { flex: 1, minWidth: 0 },
});
