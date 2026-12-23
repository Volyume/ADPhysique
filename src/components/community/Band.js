/**
 * Band, BandGap, BandBody and BandLine: the sections of a Community screen.
 *
 * LOC-871 (LOC-855 piece 14, F-344, F-349, F-353): the grey bordered card of
 * the old band is gone. A Band is a plain section on the page: no fill, no
 * border, no radius, and, inside the kit `Page`, no side margin (the page
 * token supplies it), so its rows are divided by the hairline the approved
 * layout draws and nothing sits in a box. A screen that has not adopted the
 * page yet keeps the side gutter it always had (`t.screenPadding`), flat.
 *
 * `BandGap` is the page rhythm between sections. `BandBody` is the body of a
 * form section: its fields and hints, a `spacing.sm` rhythm. `BandLine` is the
 * section-empty state: one muted line with at most one text action beneath it.
 *
 * Props (Band): children, style, panel (the surface panel of rows), form (the panel of a field group). Props (BandBody): children, style.
 * Props (BandLine): text, action { label, onPress, accessibilityLabel? }.
 */
import { View, StyleSheet } from 'react-native';
import Type from '../Type';
import Button from '../Button';
import useTheme from '../../hooks/useTheme';
import { spacing, redesignTokens } from '../../styles/theme';
import { useInPage, useInPanel, useGutterPaid, PanelContext, GutterPaidContext } from './pageContext';

/** The side gutter outside a Page: none inside one; the panel's inner inset inside a panel. */
function useGutter() {
  const t = useTheme();
  const inPage = useInPage();
  const inPanel = useInPanel();
  const paid = useGutterPaid();
  // The panel pays its own inner inset (below), and a flat Band its side margin: nothing inside adds a second one.
  if (inPanel || paid) return 0;
  return inPage ? 0 : t.screenPadding;
}

// `form` (design round 6, V6-001, 2026-12-20): the panel a labelled field group sits in. Same fill, radius and 16 inset as
// `panel`, plus the 16 above and below, so the fields do not touch the edge. The group's heading sits ABOVE it.
export default function Band({ children, style, panel = false, form = false }) {
  const asPanel = panel || form;
  const gutter = useGutter();
  const paid = useGutterPaid();
  const t = useTheme();
  if (asPanel) {
    // The Settings panel: `surface` fill, the panel radius, rows clipped to it (owner order 19 Dec 2026). Design audit
    // 2026-12-19 (#2): the panel pays the kit's inner inset (16) itself, as NavGroup does, so every row inside it
    // (EntryRow, PersonRow, CohortRow, GroupRow) starts on the same edge and the hairlines stop at the inset.
    return (
      <PanelContext.Provider value>
        <View style={[{ marginHorizontal: gutter, backgroundColor: t.colors.surface, borderRadius: redesignTokens.round.panel, borderWidth: redesignTokens.color.panelEdgeWidth, borderColor: redesignTokens.color.panelEdge }, styles.panel, form && styles.formPanel, style]}>{children}</View>
      </PanelContext.Provider>
    );
  }
  return (
    <GutterPaidContext.Provider value={paid || gutter > 0}>
      <View style={[{ marginHorizontal: gutter }, style]}>{children}</View>
    </GutterPaidContext.Provider>
  );
}

/** The space between two sections. */
export function BandGap() {
  return <View style={styles.gap} />;
}

/** The body of a form section: fields, hints and notes under a heading. */
export function BandBody({ children, style }) {
  const gutter = useGutter();
  return <View style={[styles.body, { paddingHorizontal: gutter }, style]}>{children}</View>;
}

/** A quiet section-empty line, with at most one text action. */
export function BandLine({ text, action }) {
  const gutter = useGutter();
  return (
    <View style={[styles.line, { paddingHorizontal: gutter }]}>
      <Type role="sub" tone="muted">{text}</Type>
      {action ? (
        <Button
          variant="tertiary"
          size="sm"
          fullWidth={false}
          trailingIcon="chevron-forward"
          title={action.label}
          onPress={action.onPress}
          accessibilityLabel={action.accessibilityLabel || action.label}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { overflow: 'hidden', paddingHorizontal: redesignTokens.space.lg },
  formPanel: { paddingVertical: redesignTokens.space.lg },
  gap: { height: spacing.lg },
  // Design audit 2026-12-19 (#79): no foot padding; the BandGap alone is the space to the next section (it read 60-80).
  body: { gap: spacing.sm },
  line: { paddingVertical: spacing.md, alignItems: 'flex-start', gap: spacing.xs },
});
