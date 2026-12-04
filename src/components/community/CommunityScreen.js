/**
 * CommunityScreen and CommunityListScreen: the page the approved Community
 * screens sit on (LOC-871, LOC-855 piece 14).
 *
 * Both draw the kit's page: the safe area at the top, the stack header (the
 * title printed once, a back control) and the side padding from the token
 * only (`Page`, 24, or 16 at 360 wide and under). `CommunityScreen` is the
 * scrolling page for content built from sections and hairline rows.
 * `CommunityListScreen` is the same frame for a screen whose body is its own
 * virtualised list: it offers the page side to everything inside it (so a
 * `Band`, `SectionHeader` or `EntryRow` draws the flat approved layout and
 * takes no gutter of its own) and hands the same side to the list's content
 * container through `usePageSide()` and `listContent(side)`.
 *
 * Props (both): title, onBack, right (header), footer (a pinned field),
 * testID. CommunityScreen: children. CommunityListScreen: children is the list.
 */
import { View, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import BackHeader from '../BackHeader';
import Page, { PageSideContext, usePageSide } from '../Page';
import useTheme from '../../hooks/useTheme';
import { redesignTokens } from '../../styles/theme';

/** The content-container style a list gives its rows: the page side, and the page's own top and foot space. */
export function listContent(side) {
  return { paddingHorizontal: side, paddingTop: redesignTokens.space.md, paddingBottom: redesignTokens.space.xl };
}

export default function CommunityScreen({ title, onBack, right, footer, testID, children }) {
  const t = useTheme();
  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: t.colors.background }]} edges={['top']}>
      <Page header={title ? <BackHeader title={title} onBack={onBack} right={right} /> : undefined} footer={footer} testID={testID}>
        {children}
      </Page>
    </SafeAreaView>
  );
}

export function CommunityListScreen({ title, onBack, right, footer, testID, header, children }) {
  const t = useTheme();
  const side = usePageSide();
  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: t.colors.background }]} edges={['top']}>
      <PageSideContext.Provider value={side}>
        <View style={styles.safe} testID={testID}>
          {header ?? (title ? <BackHeader title={title} onBack={onBack} right={right} /> : null)}
          {children}
          {footer}
        </View>
      </PageSideContext.Provider>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
});
