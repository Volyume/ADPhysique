/**
 * VirtualPage: a drop-in for a long screen's outer ScrollView that builds its
 * sections lazily (F-168, LOC-1212).
 *
 * The long screens (Diary, Today, Train, Exercise) used to build every section
 * at once inside a plain ScrollView. VirtualPage takes the same children and
 * the same ScrollView props, flattens the children (through fragments, and
 * dropping the `null`/`false` of conditional sections) and hands each section
 * to a VirtualizedList (the list FlatList is built on) as one row. The first sections draw on the first frame; the
 * rest draw in small batches as the page settles or scrolls, and sections far
 * off screen are released. The look is unchanged: each section is the same
 * element in the same content container, so padding and `gap` apply as before.
 *
 * Not FlashList (the E8 rule for row lists): a page's sections are each a different component, so FlashList's
 * cell recycling would hand one section's cell to another and remount it, the cost this exists to remove.
 *
 * The ref keeps the ScrollView calls the screens use (`scrollTo({ y })`,
 * `scrollToEnd()`), plus `offsetOf(key)`: the content y of a section by its
 * React key, which replaces the `onLayout` y a screen used to read off a
 * direct ScrollView child (inside a FlatList that y is relative to the row).
 */
import { Children, Fragment, cloneElement, forwardRef, isValidElement, useCallback, useImperativeHandle, useMemo, useRef } from 'react';
import { VirtualizedList, View } from 'react-native';

/** First-frame sections and the batch after: small, so first paint builds only the top of the page. */
export const INITIAL_SECTIONS = 4;
export const SECTION_BATCH = 4;
// Screens' worth of sections kept drawn around the viewport (the list's default is 21).
export const WINDOW_SCREENS = 11;

/**
 * The page's sections in order: fragments are opened, conditional holes
 * (`null`, `false`, `undefined`, `''`) are dropped. A section without its own
 * key gets one from its place among its siblings, counting the holes, as
 * React itself keys them inside a ScrollView: a conditional section that
 * appears or goes never shifts the keys of the sections after it, so they
 * are not remounted (LOC-1212 review finding 2).
 * @param {any} children
 * @returns {any[]}
 */
export function flattenSections(children) {
  const out = [];
  const walk = (node, prefix) => {
    Children.forEach(node, (child, index) => {
      if (child == null || typeof child === 'boolean' || child === '') return;
      const place = `${prefix}${index}`;
      if (isValidElement(child) && child.type === Fragment) {
        const own = child.key != null ? `$${child.key}` : place;
        walk(/** @type {any} */ (child.props).children, `${own}.`);
        return;
      }
      out.push(isValidElement(child) && child.key == null ? cloneElement(child, { key: `section-${place}` }) : child);
    });
  };
  walk(children, '');
  return out;
}

/**
 * A stable key per section: its own React key, else its position.
 * @param {any} section
 * @param {number} index
 */
export function sectionKey(section, index) {
  return isValidElement(section) && section.key != null ? String(section.key) : `section-${index}`;
}

const getItem = (data, index) => data[index];
const getItemCount = (data) => data.length;

const VirtualPage = forwardRef(function VirtualPage({ children, ...scrollProps }, ref) {
  const listRef = useRef(null);
  const offsets = useRef({});
  const data = useMemo(() => {
    const seen = new Set();
    return flattenSections(children).map((node, i) => {
      // Two sections from different lists may share a key; the list needs them unique.
      let key = sectionKey(node, i);
      if (seen.has(key)) key = `${key}#${i}`;
      seen.add(key);
      return { key, node };
    });
  }, [children]);
  const dataRef = useRef(data);
  dataRef.current = data;
  // scrollToIndex past the built window: jump near it by the average height so it builds, then land on it.
  const onScrollToIndexFailed = useCallback(({ index, averageItemLength }) => {
    listRef.current?.scrollToOffset({ offset: index * averageItemLength, animated: false });
    setTimeout(() => listRef.current?.scrollToIndex({ index, animated: true }), 50);
  }, []);

  useImperativeHandle(ref, () => ({
    scrollTo: ({ y = 0, animated = true } = {}) => listRef.current?.scrollToOffset({ offset: y, animated }),
    scrollToEnd: (opts) => listRef.current?.scrollToEnd(opts),
    offsetOf: (key) => (Number.isFinite(offsets.current[key]) ? offsets.current[key] : null),
    // Scroll a section to the top (less `inset`), drawing it first if it is still off the built window.
    scrollToKey: (key, { inset = 0, animated = true } = {}) => {
      const y = offsets.current[key];
      if (Number.isFinite(y)) { listRef.current?.scrollToOffset({ offset: Math.max(0, y - inset), animated }); return; }
      const index = dataRef.current.findIndex((d) => d.key === key);
      if (index >= 0) listRef.current?.scrollToIndex({ index, animated, viewOffset: inset });
    },
    // react-navigation's useScrollToTop calls this on a scroll responder.
    scrollToTop: () => listRef.current?.scrollToOffset({ offset: 0, animated: true }),
  }), []);

  const renderItem = useCallback(({ item }) => item.node, []);
  // The list's own cell wrapper, so the y recorded is the section's y in the content (a View inside the cell
  // would always read 0). Stable for the page's life: a new component type would remount every section.
  const CellRenderer = useMemo(() => function VirtualPageCell({ item, onLayout, children, cellKey: _cellKey, index: _index, ...rest }) {
    return (
      <View
        {...rest}
        onLayout={(e) => {
          offsets.current[item.key] = e.nativeEvent.layout.y;
          if (onLayout) onLayout(e);
        }}
      >
        {children}
      </View>
    );
  }, []);

  return (
    <VirtualizedList
      ref={listRef}
      data={data}
      getItem={getItem}
      getItemCount={getItemCount}
      renderItem={renderItem}
      CellRendererComponent={CellRenderer}
      keyExtractor={(item) => item.key}
      initialNumToRender={INITIAL_SECTIONS}
      maxToRenderPerBatch={SECTION_BATCH}
      windowSize={WINDOW_SCREENS}
      onScrollToIndexFailed={onScrollToIndexFailed}
      {...scrollProps}
    />
  );
});

export default VirtualPage;
