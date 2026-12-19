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
 * Props (Band): children, style, panel (the surface panel of rows). Props (BandBody): children, style.
 * Props (BandLine): text, action { label, onPress, accessibilityLabel? }.
 */
import { View, StyleSheet } from 'react-native';
import Type from '../Type';
import Button from '../Button';
import useTheme from '../../hooks/useTheme';
import { spacing, redesignTokens } from '../../styles/theme';
import { useInPage, useInPanel, PanelContext } from './pageContext';

/** The side gutter outside a Page: none inside one; the panel's inner inset inside a panel. */
function useGutter() {
  const t = useTheme();
  const inPage = useInPage();
  const inPanel = useInPanel();
  if (inPanel) return spacing.lg;
  return inPage ? 0 : t.screenPadding;
}

export default function Band({ children, style, panel = false }) {
  const gutter = useGutter();
  const t = useTheme();
  if (panel) {
    // The Settings panel: `surface` fill, the panel radius, rows clipped to it (owner order 19 Dec 2026).
    return (
      <PanelContext.Provider value>
        <View style={[{ marginHorizontal: gutter, backgroundColor: t.colors.surface, borderRadius: redesignTokens.round.panel }, styles.panel, style]}>{children}</View>
      </PanelContext.Provider>
    );
  }
  return <View style={[{ marginHorizontal: gutter }, style]}>{children}</View>;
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
          title={action.label}
          onPress={action.onPress}
          accessibilityLabel={action.accessibilityLabel || action.label}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { overflow: 'hidden' },
  gap: { height: spacing.lg },
  body: { paddingBottom: spacing.md, gap: spacing.sm },
  line: { paddingVertical: spacing.md, alignItems: 'flex-start', gap: spacing.xs },
});
