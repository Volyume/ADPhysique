/**
 * SectionHeader for Community (LOC-871, LOC-855 piece 14, F-344, F-350, F-351; LOC-975, D3).
 *
 * The heading itself, and its one trailing link, are the shared `components/SectionHeader` (the
 * approved heading: 18 semibold title, a muted regular link with a chevron). What is Community's own
 * is the gutter: inside a Page the page's token supplies the side padding, so the heading adds none; a
 * Community screen that has not adopted the page yet keeps the gutter it has always carried. This file
 * declares no heading or link style of its own.
 *
 * Props: title, trailing { label, onPress, accessibilityLabel? }, flush (drop the gutter, for a
 * heading inside a sheet or a body that already pays it).
 */
import { View, StyleSheet } from 'react-native';
import SharedSectionHeader from '../SectionHeader';
import useTheme from '../../hooks/useTheme';
import { useInPage, useGutterPaid } from './pageContext';

export const SECTION_HEADER_HEIGHT = 44;

export default function SectionHeader({ title, trailing, flush = false }) {
  const t = useTheme();
  const inPage = useInPage();
  const paid = useGutterPaid();
  const gutter = flush || inPage || paid ? 0 : t.screenPadding;
  return (
    <View style={[styles.wrap, { paddingHorizontal: gutter }]}>
      {/* A group of rows or settings takes the Settings label (the muted eyebrow); only a heading with its own
          link keeps the section title, since the group label takes no link (owner order 19 Dec 2026). */}
      <SharedSectionHeader
        variant={trailing ? 'section' : 'group'}
        title={title}
        linkLabel={trailing ? trailing.label : undefined}
        onLinkPress={trailing ? trailing.onPress : undefined}
        linkAccessibilityLabel={trailing ? trailing.accessibilityLabel : undefined}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    justifyContent: 'center',
    minHeight: SECTION_HEADER_HEIGHT,
    // Design audit 2026-12-19 (#79, #86): the shared heading carries its own top space; a second one here made the
    // section gaps 60-80 px.
    paddingTop: 0,
    paddingBottom: 0,
  },
});
