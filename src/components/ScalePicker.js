/**
 * ScalePicker: the one scale and choice picker (LOC-861 piece 4, F-222).
 *
 * The register found scale pickers hand-built three times (the weekly check-in
 * ChipRow, the workout summary RatingRow, the session intent sheet's readiness
 * chips) with uneven wrapping on about 16 screens. This is the single
 * replacement: a short list of options, one of them chosen, drawn as equal
 * boxes that share one selected state (`styles/selected.js`), at least 48 dp
 * high and wide, and that wrap into BALANCED rows when they do not fit one
 * (five options become 3 and 2, never 4 and 1) so the same setting looks the
 * same on every screen and at every text size.
 *
 * It is a radio group. `allowClear` lets a second tap on the chosen option
 * clear it (the check-in's optional questions). `showValues` draws the stored
 * number under each word (1 to 5 scales). The stored value, and what the screen
 * does with it, stay the caller's: this component only reports the choice.
 *
 * A 1 to 5 point scale (`showValues`) has its own layout, because the approved check-in draws it that way
 * (`src/preview/b/coach/common.js` ScaleRow; LOC-978, render pass 2, K3): all the points in ONE row of compact
 * cells at normal text, and, once the phone's text is large (hooks/useStackAtLargeText.js, the one pairing
 * rule), one point to a line. It never takes the balanced 3 and 2 wrap, and every scale on a screen takes the
 * same layout, so two questions on one screen can no longer disagree.
 */
import { useState } from 'react';
import { View, StyleSheet, useWindowDimensions } from 'react-native';
import PressableCard from './PressableCard';
import Type from './Type';
import useTheme from '../hooks/useTheme';
import useStackAtLargeText from '../hooks/useStackAtLargeText';
import { selectedChoice } from '../styles/selected';
import { spacing } from '../styles/theme';
import { touchTarget } from '../styles/layout';
import { usePageSide } from './Page';

const GAP = spacing.sm;
const GAP_COMPACT = spacing.xs;
const CHAR_WIDTH = 8; // average label glyph at the 15 role, before the text scale

/**
 * How many options sit in each row, as a list (balanced): total `n`, the
 * width the row has, the width one box needs.
 * @param {number} n
 * @param {number} width
 * @param {number} minBox
 * @returns {number[]}
 */
export function scaleRows(n, width, minBox) {
  if (n <= 0) return [];
  const perRow = Math.max(1, Math.floor((width + GAP) / (minBox + GAP)));
  const rows = Math.ceil(n / perRow);
  const balanced = Math.ceil(n / rows);
  const out = [];
  let left = n;
  while (left > 0) {
    const take = Math.min(balanced, left);
    out.push(take);
    left -= take;
  }
  return out;
}

/**
 * The rows of a 1 to 5 point scale: every point in one row, or one point to a row when the text is large.
 * @param {number} n
 * @param {boolean} stacked true at large text (hooks/useStackAtLargeText.js)
 * @returns {number[]}
 */
export function pointScaleRows(n, stacked) {
  if (n <= 0) return [];
  return stacked ? Array.from({ length: n }, () => 1) : [n];
}

/**
 * @param {{
 *   options: Array<{ value: string|number, label?: string, accessibilityLabel?: string }>,
 *   value: string|number|null|undefined,
 *   onChange: (value: any) => void,
 *   accessibilityLabel?: string,
 *   allowClear?: boolean,
 *   showValues?: boolean,
 *   testID?: string,
 * }} props
 */
export default function ScalePicker({ options, value, onChange, accessibilityLabel, allowClear = false, showValues = false, testID }) {
  const t = useTheme();
  const stackedAtLargeText = useStackAtLargeText('pointScale');
  const { fontScale, width: windowWidth } = useWindowDimensions();
  const side = usePageSide();
  const [width, setWidth] = useState(0);
  // Until the row is measured (its first frame, and any host that never reports a layout) the room is the
  // page's own width, so the first frame wraps where the measured one does for a row on the page, and a row
  // of options is never drawn as one line wider than the screen.
  const room = width > 0 ? width : Math.max(0, windowWidth - 2 * side);
  const scale = Math.min(Math.max(fontScale, 1), 2);
  const longest = options.reduce((m, o) => Math.max(m, String(o.label ?? o.value).length), 1);
  const minBox = Math.max(touchTarget.minimum, Math.ceil(longest * CHAR_WIDTH * scale) + 2 * spacing.sm);
  // A point scale (numbers under the words) is one row of compact cells, or one point to a line at large text.
  const pointScale = showValues;
  const compact = pointScale && !stackedAtLargeText;
  const rows = pointScale ? pointScaleRows(options.length, stackedAtLargeText) : scaleRows(options.length, room, minBox);
  let at = 0;
  return (
    <View
      testID={testID}
      accessibilityRole="radiogroup"
      accessibilityLabel={accessibilityLabel}
      onLayout={(e) => setWidth(Math.round(e.nativeEvent.layout.width))}
      style={[styles.wrap, compact && styles.wrapCompact]}
    >
      {rows.map((count, ri) => {
        const slice = options.slice(at, at + count);
        at += count;
        return (
          <View key={ri} style={[styles.row, compact && styles.rowCompact]}>
            {slice.map((opt) => {
              const chosen = opt.value === value;
              // A compact cell stacks the word over its number, so it keeps air above and below both.
              const s = selectedChoice(t, chosen, { horizontal: compact ? GAP_COMPACT : spacing.sm, vertical: compact ? spacing.xs : 0 });
              const word = opt.label != null ? String(opt.label) : String(opt.value);
              // Usability round one, R2-3 (2026-12-20): a label never splits onto two lines; "Very high" took three lines (Very, high, 5)
              // beside neighbours that took two, so the row was uneven. The check-in's fifth point is now the one word "Severe", which fits
              // with the row's normal side padding; a longer label wraps at its own space rather than being cut.
              const printed = word;
              return (
                <PressableCard
                  key={String(opt.value)}
                  onPress={() => onChange(chosen && allowClear ? null : opt.value)}
                  accessibilityRole="radio"
                  accessibilityLabel={opt.accessibilityLabel || (showValues && opt.label != null ? `${opt.label}, ${opt.value}` : word)}
                  accessibilityState={{ checked: chosen }}
                  style={[styles.box, s.box]}
                >
                  {compact ? (
                    <>
                      <View style={styles.wordArea}>
                        {printed.split('\n').map((line, li) => (
                          <Type key={li} role="detailSmall" style={styles.word}>{line}</Type>
                        ))}
                      </View>
                      {/* One tick rule (design pass 2026-12-19): a single-choice box shows no tick; the edge, the wash and the semibold word mark it. */}
                      <View style={styles.inner}>
                        {opt.label != null ? <Type role="valueSmall" tone="muted">{String(opt.value)}</Type> : null}
                      </View>
                    </>
                  ) : pointScale ? (
                    // One point to a line at large text: "Low 1" on ONE line, the word then its figure (the approved
                    // frame; LOC-1017 K4). Label and number used to take two lines, so the list stood twice as tall.
                    <View style={styles.inner}>
                      <Type role={s.labelRole} style={styles.word}>{word}</Type>
                      {opt.label != null ? <Type role="valueSmall" tone="muted">{String(opt.value)}</Type> : null}
                    </View>
                  ) : (
                    <>
                      <View style={styles.inner}>
                        <Type role={s.labelRole} style={styles.word}>{word}</Type>
                      </View>
                    </>
                  )}
                </PressableCard>
              );
            })}
            {/* Design audit 2026-12-19 (#93): a short last row (7 days as 4 then 3) keeps every box the width of the
                row above it, so no box is wider than its neighbours. */}
            {Array.from({ length: Math.max(0, rows[0] - count) }, (_, k) => <View key={`pad-${k}`} style={styles.spacer} />)}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: GAP },
  wrapCompact: { gap: GAP_COMPACT },
  row: { flexDirection: 'row', gap: GAP },
  rowCompact: { gap: GAP_COMPACT },
  spacer: { flex: 1 },
  box: {
    flex: 1,
    minHeight: touchTarget.minimum,
    minWidth: touchTarget.minimum,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
  },
  inner: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xs, flexShrink: 1 },
  word: { textAlign: 'center', flexShrink: 1 },
  // flexGrow, not flex: a zero basis left the word out of the cell's height and the number sat on the bottom edge.
  wordArea: { flexGrow: 1, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' },
});
