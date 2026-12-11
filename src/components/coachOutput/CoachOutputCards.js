import { View, StyleSheet } from 'react-native';
import Card from '../Card';
import Type from '../Type';
import Icon from '../Icon';
import InfoTooltip from '../InfoTooltip';
import LabelValueRow from '../LabelValueRow';
import { NavRow } from '../NavRow';
import { Divider } from '../Page';
import useTheme from '../../hooks/useTheme';
import { redesignTokens } from '../../styles/theme';

// The Coaching decision screen's parts, rebuilt to the approved Decision frame
// (LOC-866, LOC-855 piece 9, F-135). Every part is one of the app's own shapes:
//
//   CardTitle          a panel's name (Type role `section`), with its own (i)
//                      beside it when it has one: one glyph per title.
//   DecisionPanel      the grey panel the decision sits in; its footer is the
//                      hairline row 'How this decision was made'.
//   DecisionEyebrow    the week line (role `eyebrow`, sentence case) and, when the
//                      decision is older than its week, one muted line saying so.
//   PanelRule          the hairline between a panel's decision and its notes.
//   WeekRow            one fact of the week through LabelValueRow: the label and
//                      the value never cut a word, the value wraps and right-aligns,
//                      and at 1.3x text the value drops under its label. A row's own
//                      mark (a tick or a "worth a look" glyph) or its own (i) sits in
//                      one narrow column at the end, one glyph per row, so the values
//                      stay in one straight column.
//   TextRow            a statement with its reason under it.
//
// Rows share one rule: a hairline between them, never around them; the panel
// around a group is the shared Card. No amber tile, no coloured box.

const S = redesignTokens.space;

/**
 * One panel title; its (i) sits right beside it. The row does not wrap: the title is the part that gives way,
 * wrapping its own words beside the glyph, so at 2.0x text the (i) never drops to a line of its own
 * (LOC-978, render pass 2, decision defect "info glyphs on a line of their own").
 */
export function CardTitle({ title, tooltip }) {
  return (
    <View style={styles.titleRow}>
      <Type role="section" accessibilityRole="header" style={styles.titleText}>{title}</Type>
      {tooltip ? <InfoTooltip text={tooltip} /> : null}
    </View>
  );
}

/**
 * The panel the decision sits in: a grey panel with one padded body, and an optional footer
 * that runs the panel's full width (the hairline row).
 */
export function DecisionPanel({ children, footer = null, testID }) {
  return (
    <Card padding="none" testID={testID}>
      <View style={[styles.panelBody, footer && styles.panelBodyWithFooter]}>{children}</View>
      {footer}
    </Card>
  );
}

/** The hairline between a panel's decision and the notes under it. */
export function PanelRule() {
  return (
    <View style={styles.rule}>
      <Divider inPanel />
    </View>
  );
}

/**
 * The week line, in the check-in's own words ("Week 1 · Maintenance · Mon 7 Sep – Sun 13 Sep"),
 * and the one muted line a decision older than its week carries.
 */
export function DecisionEyebrow({ weekLine, ageNote = null }) {
  return (
    <View style={styles.eyebrow}>
      <Type role="eyebrow" tone="muted">{weekLine}</Type>
      {ageNote ? <Type role="detail" tone="muted">{ageNote}</Type> : null}
    </View>
  );
}

/**
 * The foot of the hero panel: the notes (why, last change, timing, confidence) and the
 * hairline row to how the decision was made. `children` are the notes, already in their roles.
 */
export function DecisionFooter({ children, onWhy, hasNotes = true }) {
  return (
    <>
      {hasNotes ? <View style={styles.footerNotes}>{children}</View> : null}
      <View style={styles.footerRow}>
        <NavRow inPanel haptic={false} label="How this decision was made" onPress={onWhy} accessibilityLabel="How this decision was made" />
      </View>
    </>
  );
}

const MARK_WORD = Object.freeze({ good: 'on plan', attention: 'worth a look' });

/**
 * One fact of the week. `mark` is 'good' | 'attention' | null; the rows
 * builder (viewCopy.buildWeekRows) never marks a body-weight or a food row.
 * `icon` and `wrap` are accepted and ignored: the rows carry no leading glyph, and a
 * value is never cut, so a long sentence needs no flag to run to the lines it needs.
 */
export function WeekRow({ label, value, mark = null, tooltip = null, first = false, reserve }) {
  const t = useTheme();
  const hasGlyph = !!mark || !!tooltip;
  const showColumn = reserve === undefined ? hasGlyph : reserve;
  return (
    <View
      style={[styles.weekRow, !first && { borderTopColor: redesignTokens.color.lineInPanel, borderTopWidth: StyleSheet.hairlineWidth * 2 }]}
      testID={`week-row-${String(label).toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}
    >
      <View style={styles.weekMain}>
        <LabelValueRow label={label} value={value} />
      </View>
      {showColumn ? (
        <View style={styles.weekGlyph}>
          {mark ? (
            <Icon
              name={mark === 'good' ? 'check' : 'alert-circle-outline'}
              role="inline"
              color={mark === 'good' ? t.colors.textMuted : t.colors.textPrimary}
              label={MARK_WORD[mark]}
            />
          ) : tooltip ? <InfoTooltip text={tooltip} /> : null}
        </View>
      ) : null}
    </View>
  );
}

/** The week's facts as one panel of rows. Renders nothing for no rows. */
export function WeekRowsCard({ rows }) {
  if (!Array.isArray(rows) || rows.length === 0) return null;
  const reserve = rows.some((r) => !!r.mark || !!r.tooltip);
  return (
    <Card padding="md" style={styles.weekCard}>
      {rows.map(({ key, ...row }, i) => (
        <WeekRow key={key} first={i === 0} reserve={reserve} {...row} />
      ))}
    </Card>
  );
}

/** A statement with its reason under it. */
export function TextRow({ icon = null, title, sub = null, first = false }) {
  const t = useTheme();
  return (
    <View
      style={[styles.textRow, !first && { borderTopColor: t.colors.borderSubtle, borderTopWidth: StyleSheet.hairlineWidth * 2 }]}
      accessible
      accessibilityRole="text"
      accessibilityLabel={[title, sub].filter(Boolean).join(' ')}
    >
      {icon ? <Icon name={icon} role="row" color={t.colors.textMuted} /> : null}
      <View style={styles.textRowBody}>
        <Type role="label">{title}</Type>
        {sub ? <Type role="sub" tone="muted">{sub}</Type> : null}
      </View>
    </View>
  );
}

export function RapidLossAlert() {
  const t = useTheme();
  return (
    <Card padding="lg" style={styles.rapidLoss}>
      <View style={styles.rapidLossHeader}>
        <Icon name="alert-circle-outline" role="row" color={t.colors.textPrimary} />
        <Type role="section" accessibilityRole="header" style={styles.titleText}>Weight dropping quickly</Type>
      </View>
      <Type role="body">
        Your weight is falling more than 1.5% of your body weight per week and your energy is low. Losing at this rate risks losing muscle alongside fat and makes training harder. Eating a little more this week protects muscle while you lose.
      </Type>
    </Card>
  );
}

const styles = StyleSheet.create({
  titleRow: { flexDirection: 'row', alignItems: 'center', columnGap: S.sm },
  titleText: { flexShrink: 1 },
  panelBody: { paddingHorizontal: S.lg, paddingTop: S.lg, paddingBottom: S.lg, gap: S.sm },
  rule: { marginVertical: S.xs },
  eyebrow: { gap: S.xs },
  panelBodyWithFooter: { paddingBottom: S.sm },
  footerNotes: { paddingHorizontal: S.lg, paddingBottom: S.md, gap: S.sm },
  footerRow: { paddingHorizontal: S.lg },
  weekCard: { paddingVertical: S.xs },
  // The (i) or mark stays beside the row's FIRST line (its label) at any text size: when the value drops under
  // the label at large text the glyph does not drift to the middle of the two lines (LOC-978, render pass 2).
  weekRow: { flexDirection: 'row', alignItems: 'flex-start', columnGap: S.sm },
  weekMain: { flex: 1, minWidth: 0 },
  weekGlyph: { width: S.lg + S.sm, alignItems: 'center', justifyContent: 'center', paddingTop: S.sm },
  textRow: { flexDirection: 'row', alignItems: 'flex-start', columnGap: S.md, paddingHorizontal: S.lg, paddingVertical: S.md },
  textRowBody: { flex: 1, minWidth: 0, gap: S.xs },
  rapidLoss: { gap: S.sm },
  rapidLossHeader: { flexDirection: 'row', alignItems: 'center', columnGap: S.sm },
});
