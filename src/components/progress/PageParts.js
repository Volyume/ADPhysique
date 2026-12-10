/**
 * PageParts: the few pieces the redesigned Progress pages share (LOC-867, piece 10).
 *
 * Progress home, Body metrics and Progress photos are all drawn from the same
 * approved parts: a section heading with its one tertiary link, a hairline
 * rule between blocks, a pair of stats, a calm note in place of a withheld
 * figure, and a hairline row. They were written once on Progress home and are
 * read from here so the three pages cannot drift apart.
 *
 * Presentation only. No page decides a safety withhold here: each page passes
 * the line it was given by its own policy.
 */
import { Children, cloneElement } from 'react';
import { View, StyleSheet } from 'react-native';
import Text from '../Text';
import Button from '../Button';
import SectionLabel from '../SectionLabel';
import { Ring } from '../Indicators';
import PressableCard from '../PressableCard';
import Icon from '../Icon';
import useTheme from '../../hooks/useTheme';
import { designRole } from '../../styles/designRole';
import { redesignTokens } from '../../styles/theme';
import { joinSep } from '../../lib/displayFormat';
import useStackAtLargeText from '../../hooks/useStackAtLargeText';

const pv = redesignTokens;

/** A Text in one of the approved type roles, with the role's own cap on the phone's text size. */
export function Role({ role, muted, style, children, ...rest }) {
  const t = useTheme();
  const r = designRole(role, muted ? t.colors.textMuted : t.colors.textPrimary);
  return <Text maxFontSizeMultiplier={r.maxFontSizeMultiplier} style={[r.style, style]} {...rest}>{children}</Text>;
}

/** A section's heading with its one link. The link wraps under the heading at large text instead of cutting. */
export function SectionHead({ title, linkLabel, onLinkPress, linkHint, info }) {
  return (
    <View style={styles.sectionHead}>
      <View style={styles.sectionTitle}>
        <SectionLabel variant="title" heading>{title}</SectionLabel>
      </View>
      {info ?? null}
      {linkLabel ? (
        <Button
          title={linkLabel}
          trailingIcon="chevron-forward"
          variant="tertiary"
          size="sm"
          fullWidth={false}
          onPress={onLinkPress}
          accessibilityLabel={linkHint ? `${linkLabel}. ${linkHint}` : linkLabel}
        />
      ) : null}
    </View>
  );
}

/** A tertiary action with its plus ("+ Log weight", "+ Add measurements"): the approved frame's one add style. */
export function AddAction({ label, onPress, icon = 'add', accessibilityLabel, style }) {
  return (
    <View style={[styles.action, style]}>
      <Button
        title={label}
        icon={icon}
        variant="tertiary"
        size="sm"
        fullWidth={false}
        onPress={onPress}
        accessibilityLabel={accessibilityLabel ?? label}
      />
    </View>
  );
}

/** A calm note in place of a withheld figure: a quiet panel, the line as the code has it. */
export function CalmNote({ title, children }) {
  const t = useTheme();
  return (
    <View style={[styles.note, { backgroundColor: t.colors.surface }]} accessibilityLabel={joinSep(title, children)} accessible>
      {title ? <Role role="labelStrong">{title}</Role> : null}
      <Role role="body" muted>{children}</Role>
    </View>
  );
}

/** One hairline between blocks. */
export function Rule() {
  const t = useTheme();
  return <View style={[styles.rule, { backgroundColor: t.colors.borderSubtle }]} />;
}

/**
 * One figure with its label, and an optional ring: the ring first, then the figure at title size over its label,
 * as the approved "Workouts done" cell draws it (LOC-977, P4). `ruled` draws the hairline on its leading side that
 * the approved row puts between two figures; `Stats` sets it on every stat after the first.
 */
export function Stat({ value, label, ring, ruled = false }) {
  // At large text (the one switch, 1.3) a stat's figure is wider than half the row, so each takes the whole row
  // instead of running over its neighbour, and the divider has nothing to divide.
  const stacked = useStackAtLargeText();
  const t = useTheme();
  return (
    <View
      style={[styles.stat, stacked && styles.statStacked, ruled && !stacked && [styles.statRuled, { borderLeftColor: t.colors.borderSubtle }]]}
      accessible
      accessibilityLabel={`${value}. ${label}`}
    >
      {ring ? <Ring value={ring[0]} max={ring[1]} size={44} /> : null}
      <View style={styles.statCopy}>
        <Role role="value">{value}</Role>
        <Role role="detail" muted>{label}</Role>
      </View>
    </View>
  );
}

/** A row of stats that wraps under itself at large text instead of cutting, with a divider between figures. */
export function Stats({ children }) {
  return (
    <View style={styles.stats}>
      {Children.toArray(children).map((child, i) => cloneElement(child, { ruled: i > 0 }))}
    </View>
  );
}

/**
 * The approved "fields" list: a muted label over its value, a hairline between fields. A field with `onPress` is a
 * tappable (the low-confidence score's "Show anyway"), spoken with the label it was given.
 */
export function FieldList({ fields }) {
  const t = useTheme();
  return (
    <View>
      {fields.map((f, i) => {
        const body = (
          <>
            <Role role="detail" muted>{f.label}</Role>
            <Role role="label" style={styles.fieldValue}>{f.value}</Role>
          </>
        );
        const fieldStyle = [styles.field, i > 0 && { borderTopColor: t.colors.borderSubtle, borderTopWidth: StyleSheet.hairlineWidth }];
        return f.onPress ? (
          <PressableCard key={f.label} style={fieldStyle} onPress={f.onPress} accessibilityRole="button" accessibilityLabel={f.accessibilityLabel}>
            {body}
          </PressableCard>
        ) : (
          <View key={f.label} style={fieldStyle} accessible={!!f.accessibilityLabel} accessibilityLabel={f.accessibilityLabel}>
            {body}
          </View>
        );
      })}
    </View>
  );
}

/**
 * A hairline row of the approved frame: a label with a detail beneath it on the left, an optional value on the
 * right, a chevron when it opens something. Rows sit on the page, separated by their own top hairline, with no box.
 */
export function HairlineRow({
  label, detail, detail2, value, onPress, onPressWithLayout, first = false, accessibilityLabel, accessibilityHint, children,
}) {
  const t = useTheme();
  const spoken = accessibilityLabel ?? joinSep(label, value, detail, detail2);
  const body = (
    <>
      <View style={styles.rowText}>
        <Role role="label">{label}</Role>
        {detail ? <Role role="detail" muted>{detail}</Role> : null}
        {detail2 ? <Role role="detail" muted>{detail2}</Role> : null}
        {children}
      </View>
      {value ? <Role role="valueSmall" style={styles.rowValue}>{value}</Role> : null}
      {onPress || onPressWithLayout ? <Icon name="chevron" role="inline" color={t.colors.textMuted} /> : null}
    </>
  );
  const rowStyle = [styles.row, { borderTopColor: first ? 'transparent' : t.colors.borderSubtle }];
  if (!onPress && !onPressWithLayout) {
    return <View style={rowStyle} accessible accessibilityLabel={spoken}>{body}</View>;
  }
  return (
    <PressableCard
      style={rowStyle}
      onPress={onPress}
      onPressWithLayout={onPressWithLayout}
      accessibilityRole="button"
      accessibilityLabel={spoken}
      accessibilityHint={accessibilityHint}
    >
      {body}
    </PressableCard>
  );
}

const styles = StyleSheet.create({
  sectionHead: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: pv.space.md },
  sectionTitle: { flexShrink: 1 },
  action: { marginTop: pv.space.xs, alignSelf: 'flex-start' },
  // No side margin of its own (LOC-977, P1, P2). A text action once pulled its 12 dp of side padding back with a
  // negative margin; a bare text action (tertiary, hugging its label) has no side padding any more (LOC-871), so the
  // pull moved it 12 dp OUT of the page margin: a link wrapped under its heading, or "+ Log weight", stood left of
  // the 16 dp margin and at 2.0x on the screen edge.
  note: { borderRadius: pv.round.panel, padding: pv.space.lg, gap: pv.space.xs },
  rule: { height: StyleSheet.hairlineWidth },
  // No column gap: the approved row spaces its figures by the first one's 8 dp right padding, the rule, then 14 dp
  // of left padding, so the divider sits about 8 dp after the first figure (a 24 dp gap pushed it to 32).
  stats: { flexDirection: 'row', flexWrap: 'wrap', rowGap: pv.space.md, marginTop: pv.space.sm },
  stat: { flexGrow: 1, flexBasis: 140, minWidth: 0, flexDirection: 'row', alignItems: 'center', columnGap: pv.space.sm, paddingRight: pv.space.sm },
  statStacked: { flexBasis: '100%' },
  // The approved divider between two figures: a hairline on the second figure's leading side.
  statRuled: { borderLeftWidth: StyleSheet.hairlineWidth * 2, paddingLeft: pv.space.md },
  // The figure and its label may wrap inside their own cell at large text, never run over the next stat.
  statCopy: { flexShrink: 1, minWidth: 0 },
  row: {
    flexDirection: 'row', alignItems: 'center', columnGap: pv.space.md, minHeight: pv.hit.min,
    paddingVertical: pv.space.sm, borderTopWidth: StyleSheet.hairlineWidth,
  },
  rowText: { flex: 1, minWidth: 0 },
  field: { paddingVertical: pv.space.sm },
  fieldValue: { marginTop: pv.space.hair },
  rowValue: { flexShrink: 0 },
});
