/**
 * HubSegments (LOC-742 Step 9; review item 32 and S14): the Community segment
 * switch (Feed, People, Groups, You) with an ink dot beside the label of a
 * segment that has something new (the Groups segment, when a group chat has
 * unread messages). The switch itself is the shared `SegmentedControl`, which
 * this part wraps without changing; the dot is drawn over it, placed from the
 * measured advance widths of the label at the size the phone really draws it,
 * so it follows the label at any text size and never sits on the label.
 *
 * The dot is decorative and hidden from screen readers: the shared switch
 * speaks only a segment's label, and the news itself is read on the rows inside
 * it (a group's own row says "3 unread").
 *
 * Props: options [{ label, value, dot?: boolean }], value, onChange,
 * accessibilityLabel. `dot` is read per option; nothing draws at zero.
 */
import { useState } from 'react';
import { View, StyleSheet, useWindowDimensions } from 'react-native';
import SegmentedControl from '../SegmentedControl';
import { Dot } from '../Indicators';
import { designRoleSize } from '../../styles/designRole';
import { redesignTokens } from '../../styles/theme';
import { textWidth } from '../../lib/textWidth';

/**
 * The gap SegmentedControl's redesigned row leaves between segments. It copies
 * that file's own `designRow.gap`; HubInboxRows.test.js reads both and fails if
 * they drift, so the dot cannot silently slip off its label.
 */
const SEGMENT_GAP = 3;
const DOT = 8;
const DOT_AFTER_LABEL = 4;

/**
 * Where a segment's dot sits: just after the end of its centred label, a
 * little above the middle of the row. Pure.
 * @param {{ index: number, count: number, rowWidth: number, labelWidth: number, rowHeight?: number }} at
 * @returns {{ left: number, top: number }}
 */
export function dotPosition({ index, count, rowWidth, labelWidth, rowHeight = redesignTokens.hit.min }) {
  const segment = (rowWidth - SEGMENT_GAP * (count - 1)) / count;
  const centre = index * (segment + SEGMENT_GAP) + segment / 2;
  // A label wider than its segment wraps; the dot then stays inside the segment.
  const half = Math.min(labelWidth, segment - 2 * (DOT + DOT_AFTER_LABEL)) / 2;
  return { left: Math.floor(centre + half + DOT_AFTER_LABEL), top: Math.round((rowHeight - DOT) / 2 - 8) };
}

export { SEGMENT_GAP };

export default function HubSegments({ options, value, onChange, accessibilityLabel }) {
  const { fontScale } = useWindowDimensions();
  const [rowWidth, setRowWidth] = useState(0);
  const { fontSize, cap } = designRoleSize('switchLabel');
  const drawn = fontSize * Math.min(Math.max(fontScale, 0.5), cap);
  return (
    <View onLayout={(e) => setRowWidth(e.nativeEvent.layout.width)}>
      <SegmentedControl
        options={options.map(({ label, value: v }) => ({ label, value: v }))}
        value={value}
        onChange={onChange}
        accessibilityLabel={accessibilityLabel}
      />
      {rowWidth > 0 ? options.map((o, i) => {
        if (!o.dot) return null;
        const at = dotPosition({ index: i, count: options.length, rowWidth, labelWidth: textWidth(o.label, drawn) });
        return <View key={String(o.value)} pointerEvents="none" style={[styles.dot, at]}><Dot /></View>;
      }) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  dot: { position: 'absolute' },
});
