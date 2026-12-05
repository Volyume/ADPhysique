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
import { View, StyleSheet, useWindowDimensions } from 'react-native';
import Text from '../Text';
import Button from '../Button';
import SectionLabel from '../SectionLabel';
import DisplayFigure from '../DisplayFigure';
import { Ring } from '../Indicators';
import PressableCard from '../PressableCard';
import Icon from '../Icon';
import useTheme from '../../hooks/useTheme';
import { designRole } from '../../styles/designRole';
import { redesignTokens } from '../../styles/theme';
import { joinSep } from '../../lib/displayFormat';

const pv = redesignTokens;

// From this text size up, stats stack one to a row.
const STACK_STATS_FROM_SCALE = 1.5;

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
          style={styles.linkAction}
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
        style={styles.linkAction}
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

/** One figure with its label, and an optional ring (the approved "Workouts done" cell). */
export function Stat({ value, label, ring }) {
  // At large text a stat's figure is wider than half the row, so each takes the whole row instead of running over its neighbour.
  const { fontScale } = useWindowDimensions();
  return (
    <View style={[styles.stat, fontScale >= STACK_STATS_FROM_SCALE && styles.statStacked]} accessible accessibilityLabel={`${value}. ${label}`}>
      <View style={styles.statFigure}>
        <DisplayFigure role="stat" style={styles.figure}>{value}</DisplayFigure>
        {ring ? <Ring value={ring[0]} max={ring[1]} size={44} /> : null}
      </View>
      <Role role="detail" muted>{label}</Role>
    </View>
  );
}

/** A row of stats that wraps under itself at large text instead of cutting. */
export function Stats({ children }) {
  return <View style={styles.stats}>{children}</View>;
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
  // A text action lines up with the heading above it: its own side padding is pulled back.
  linkAction: { marginLeft: -pv.space.md },
  note: { borderRadius: pv.round.panel, padding: pv.space.lg, gap: pv.space.xs },
  rule: { height: StyleSheet.hairlineWidth },
  stats: { flexDirection: 'row', flexWrap: 'wrap', columnGap: pv.space.xl, rowGap: pv.space.md, marginTop: pv.space.sm },
  stat: { flexGrow: 1, flexBasis: 140, minWidth: 0, gap: pv.space.hair },
  statStacked: { flexBasis: '100%' },
  // The figure may wrap inside its own cell at large text (its unit drops under it), never run over the next stat.
  figure: { flexShrink: 1, minWidth: 0 },
  // The ring drops under the figure when the pair does not fit the cell (large text), never over the next stat.
  statFigure: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: pv.space.sm, rowGap: pv.space.xs },
  row: {
    flexDirection: 'row', alignItems: 'center', columnGap: pv.space.md, minHeight: pv.hit.min,
    paddingVertical: pv.space.sm, borderTopWidth: StyleSheet.hairlineWidth,
  },
  rowText: { flex: 1, minWidth: 0 },
  field: { paddingVertical: pv.space.sm },
  fieldValue: { marginTop: pv.space.hair },
  rowValue: { flexShrink: 0 },
});
