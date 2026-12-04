/**
 * SectionHeader: the one section heading for Community (LOC-871, LOC-855
 * piece 14, F-344, F-350, F-351).
 *
 * The title is the kit's `section` role (18 semibold ink), announced as a
 * heading, never a capitalised overline and never a word the screen's own
 * header already says. At most one trailing text action with a 48 dp target.
 * Side padding comes from the page; a screen that has not adopted the page
 * keeps its gutter.
 *
 * Props: title, trailing { label, onPress, accessibilityLabel? }, flush (drop
 * the gutter, for a heading inside a sheet or a body that already pays it).
 */
import { View, StyleSheet } from 'react-native';
import Type from '../Type';
import Press from '../Press';
import useTheme from '../../hooks/useTheme';
import { spacing } from '../../styles/theme';
import { touchTarget } from '../../styles/layout';
import { useInPage } from './pageContext';

export const SECTION_HEADER_HEIGHT = 44;

export default function SectionHeader({ title, trailing, flush = false }) {
  const t = useTheme();
  const inPage = useInPage();
  const gutter = flush || inPage ? 0 : t.screenPadding;
  return (
    <View style={[styles.wrap, { paddingHorizontal: gutter }]}>
      <Type role="section" accessibilityRole="header" numberOfLines={2} style={styles.title}>{title}</Type>
      {trailing ? (
        <Press
          label={trailing.accessibilityLabel || trailing.label}
          onPress={trailing.onPress}
          style={styles.action}
        >
          <Type role="link" tone="muted" numberOfLines={1}>{trailing.label}</Type>
        </Press>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: SECTION_HEADER_HEIGHT,
    paddingTop: spacing.md,
    paddingBottom: spacing.xs,
    gap: spacing.md,
  },
  title: { flexShrink: 1 },
  action: {
    minHeight: touchTarget.minimum,
    minWidth: touchTarget.minimum,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
});
