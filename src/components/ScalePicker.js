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
 */
import { useState } from 'react';
import { View, StyleSheet, useWindowDimensions } from 'react-native';
import PressableCard from './PressableCard';
import Type from './Type';
import Icon from './Icon';
import useTheme from '../hooks/useTheme';
import { selectedChoice } from '../styles/selected';
import { spacing } from '../styles/theme';
import { touchTarget } from '../styles/layout';
import { usePageSide } from './Page';

const GAP = spacing.sm;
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
  const rows = scaleRows(options.length, room, minBox);
  let at = 0;
  return (
    <View
      testID={testID}
      accessibilityRole="radiogroup"
      accessibilityLabel={accessibilityLabel}
      onLayout={(e) => setWidth(Math.round(e.nativeEvent.layout.width))}
      style={styles.wrap}
    >
      {rows.map((count, ri) => {
        const slice = options.slice(at, at + count);
        at += count;
        return (
          <View key={ri} style={styles.row}>
            {slice.map((opt) => {
              const chosen = opt.value === value;
              const s = selectedChoice(t, chosen, { horizontal: spacing.sm, vertical: 0 });
              const word = opt.label != null ? String(opt.label) : String(opt.value);
              return (
                <PressableCard
                  key={String(opt.value)}
                  onPress={() => onChange(chosen && allowClear ? null : opt.value)}
                  accessibilityRole="radio"
                  accessibilityLabel={opt.accessibilityLabel || (showValues && opt.label != null ? `${opt.label}, ${opt.value}` : word)}
                  accessibilityState={{ checked: chosen }}
                  style={[styles.box, s.box]}
                >
                  <View style={styles.inner}>
                    {s.tick ? <Icon name="check" role="inline" color={s.label.color} /> : null}
                    <Type role={s.labelRole} style={styles.word}>{word}</Type>
                  </View>
                  {showValues && opt.label != null ? <Type role="detail" tone="muted">{String(opt.value)}</Type> : null}
                </PressableCard>
              );
            })}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: GAP },
  row: { flexDirection: 'row', gap: GAP },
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
});
