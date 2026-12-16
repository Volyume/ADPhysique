/**
 * Page and Divider: the page and hairline of the approved layout (LOC-861
 * piece 4, F-324, F-321).
 *
 * Page takes its side padding from the token only (`pageSide`: 24, or 16 at
 * 360 wide and under) so no screen types its own. `usePageSide()` is the same
 * number for a screen that lays out its own scroller. Divider is the hairline
 * of a row list (`borderSubtle`; in a grey panel `lineInPanel`), the only line
 * the design draws between rows.
 */
import { createContext, useContext } from 'react';
import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import useTheme from '../hooks/useTheme';
import VirtualPage from './VirtualPage';
import { redesignTokens, spacing } from '../styles/theme';

/**
 * The side a `Page` gives its content, offered to anything inside it (the header in its `header`
 * prop). A header outside a Page has no value and keeps the fixed side it always drew (16), so
 * adopting the token is per screen, when the screen adopts Page (pieces 6 to 14), and no screen
 * is moved by this piece (LOC-861 review round 3).
 */
export const PageSideContext = createContext(null);

/** The side a header should use: the surrounding Page's, else the `fallback` the header always drew. */
export function useHeaderSide(fallback) {
  const fromPage = useContext(PageSideContext);
  return fromPage != null ? fromPage : fallback;
}

/**
 * The page token for a body that is not inside a `Page` (LOC-975, D12): a bottom sheet's gutter, the content
 * under a bare stack header, a row's own gutter. With the redesign on it is the page token for the live width
 * (24, or 16 at 360 and under), the same number `t.screenPadding` and `usePageSide()` give; with it off it keeps the
 * fixed 16 (`spacing.lg`) the old look always drew. It reads no `Page` context, so a body and the header over it
 * never differ.
 */
export function useBodySide() {
  const t = useTheme();
  const { width } = useWindowDimensions();
  return t.redesign ? redesignTokens.space.pageSide(width) : spacing.lg;
}

/**
 * The side a stack or sheet header pads by (LOC-975, D12). Inside a Page (or a PageHeader) it is that page's side;
 * outside one it is `useBodySide()`, so a bare header and the body under it share one edge and no screen needs a
 * wrapper just to line up.
 */
export function useStackHeaderSide() {
  const bodySide = useBodySide();
  return useHeaderSide(bodySide);
}

/**
 * Gives a header the page side, for a screen that lays out its own scroller with `usePageSide()` and so draws
 * its header outside a `Page`: the header and the content under it share one edge (LOC-866).
 * @param {{ children?: any }} props
 */
export function PageHeader({ children }) {
  const { width } = useWindowDimensions();
  return <PageSideContext.Provider value={redesignTokens.space.pageSide(width)}>{children}</PageSideContext.Provider>;
}

/**
 * The top inset of a tab root's scroller, from the one token (`space.tabRootTop`), so Today, Train, Nutrition
 * and Progress, which lay out their own scroller, sit their title where Coach (a `Page` with its header outside
 * the scroller) does. With the redesign off a root keeps the padding it always had (LOC-975, D2/C1).
 * @param {{ redesign?: boolean }} theme the live theme (`useTheme()`)
 */
export function tabRootContentStyle(theme) {
  return theme && theme.redesign ? { paddingTop: redesignTokens.space.tabRootTop } : null;
}

/** The page's side padding at the current width. */
export function usePageSide() {
  const { width } = useWindowDimensions();
  return redesignTokens.space.pageSide(width);
}

/**
 * Scrolling page on the page colour with the approved side padding.
 * `scrollRef` reaches the ScrollView for a screen that scrolls to the top on a re-tap of its tab.
 * `virtual` builds the sections lazily (VirtualPage, F-168) for a long page; the look is the same.
 * @param {{ children?: any, header?: any, footer?: any, testID?: string, scrollRef?: any, virtual?: boolean }} props
 */
export default function Page({ children, header, footer, testID, scrollRef, virtual }) {
  const Scroller = virtual ? VirtualPage : ScrollView;
  const t = useTheme();
  const side = usePageSide();
  return (
    <PageSideContext.Provider value={side}>
      <View style={[styles.page, { backgroundColor: t.colors.background }]} testID={testID}>
        {header}
        <Scroller
          ref={scrollRef}
          style={footer ? styles.scroll : undefined}
          contentContainerStyle={[styles.content, { paddingHorizontal: side }]}
          showsVerticalScrollIndicator={false}
        >
          {children}
        </Scroller>
        {footer}
      </View>
    </PageSideContext.Provider>
  );
}

/** @param {{ inPanel?: boolean }} props */
export function Divider({ inPanel }) {
  return <View style={[styles.divider, { backgroundColor: inPanel ? redesignTokens.color.lineInPanel : redesignTokens.color.line }]} />;
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  scroll: { flexGrow: 1, flexShrink: 1 },
  content: { paddingTop: redesignTokens.space.md, paddingBottom: redesignTokens.space.xl },
  divider: { height: StyleSheet.hairlineWidth * 2 },
});
