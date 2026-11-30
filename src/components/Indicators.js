/**
 * Indicators: the approved design's small progress and status parts (LOC-742
 * Step 2; ported from the preview kit's Indicators.js, tag loc742-samples):
 * Ring (with the start tick), SegmentBar (the week bar), MacroBar (a labelled
 * bar), BarRows (a bar chart read row by row), StatusMark, CountBadge and Dot.
 *
 * Amber is a MARKER here (the ring's arc, the current segment, the bar fill)
 * and always sits beside a number or a label that carries the meaning, so no
 * state depends on amber alone. These parts always draw the approved look
 * (colours from `redesignTokens`, nothing hard-coded); a screen reaches them
 * only on its redesigned path, behind the one redesign flag.
 *
 * The chart rules these parts keep (review items 45, 57 and 58): value labels
 * sit in a cell beside the track, never where a line can cross them; day
 * labels have a cell of their own whose width follows the text size, so a
 * label never sits under a bar track at 2.0x.
 */
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Svg, { Circle, Line } from 'react-native-svg';
import Ionicons from '@expo/vector-icons/Ionicons';
import Text from './Text';
import { designRole, designRoleSize } from '../styles/designRole';
import { redesignTokens } from '../styles/theme';
import { textWidth } from '../lib/textWidth';

const pv = redesignTokens;
const R = 17;
const CIRC = 2 * Math.PI * R;
const clamp01 = (v) => Math.min(1, Math.max(0, v));

function Label({ role = 'detail', muted, style, children, ...rest }) {
  const r = designRole(role, muted ? pv.color.muted : pv.color.ink);
  return <Text maxFontSizeMultiplier={r.maxFontSizeMultiplier} style={[r.style, style]} {...rest}>{children}</Text>;
}

/**
 * Progress ring. `startTick` (S5) draws a short charcoal tick at the start so
 * an empty ring reads as "nothing yet" rather than broken. Decorative: the
 * words beside it carry the figure.
 * @param {{ value: number, max: number, size?: number, startTick?: boolean }} props
 */
export function Ring({ value, max, size = 40, startTick }) {
  const frac = max > 0 ? clamp01(value / max) : 0;
  return (
    <View style={{ width: size, height: size }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={size} height={size} viewBox="0 0 44 44">
        <Circle cx={22} cy={22} r={R} stroke={pv.color.ringTrack} strokeWidth={4.5} fill="none" />
        {frac > 0 ? (
          <Circle cx={22} cy={22} r={R} stroke={pv.color.amber} strokeWidth={4.5} strokeLinecap="round" fill="none" strokeDasharray={`${frac * CIRC} ${CIRC}`} transform="rotate(-90 22 22)" />
        ) : null}
        {startTick ? <Line x1={22} y1={2.5} x2={22} y2={7.5} stroke={pv.color.ink} strokeWidth={2.2} strokeLinecap="round" /> : null}
      </Svg>
    </View>
  );
}

/**
 * Week bar: `total` segments, `done` charcoal, the next one amber, the rest
 * grey. The words beside it ("Week 3 of 8") carry the meaning.
 */
export function SegmentBar({ total, done, current = true }) {
  return (
    <View style={styles.segments} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {Array.from({ length: total }, (_, i) => {
        let bg = pv.color.ringTrack;
        if (i < done) bg = pv.color.ink;
        else if (current && i === done) bg = pv.color.amber;
        return <View key={i} style={[styles.segment, { backgroundColor: bg }]} />;
      })}
    </View>
  );
}

/**
 * One macro: a label, its figures as text, and a thin bar. The label is
 * required (S4: unlabelled bars cannot be read). `figures` is the text the
 * caller formats ("166 g left" or "0 / 228 g"). The label and the figures
 * share a row while they fit; when they do not (large text), the figures drop
 * whole below the label and wrap in their own line, so they are never held on
 * one line past the page.
 */
export function MacroBar({ label, figures, value, max, accessibilityLabel }) {
  const frac = max > 0 ? clamp01(value / max) : 0;
  return (
    <View style={styles.macro} accessible accessibilityLabel={accessibilityLabel || `${label}, ${figures}`}>
      <View style={styles.macroTop}>
        <Label style={styles.macroLabel}>{label}</Label>
        <Label muted style={styles.macroFigures}>{figures}</Label>
      </View>
      <View style={styles.track}><View style={[styles.fill, { width: `${frac * 100}%` }]} /></View>
    </View>
  );
}

/**
 * Workout status mark: the NEXT workout is an amber filled circle with a play
 * glyph, a DONE workout a filled charcoal circle with a tick, one still to
 * come an empty outlined circle. Amber is a marker and never the only carrier:
 * the row's own words say the same thing.
 * @param {{ state: 'next'|'done'|'todo', size?: number }} props
 */
export function StatusMark({ state, size = 28 }) {
  const fill = state === 'next' ? pv.color.amber : state === 'done' ? pv.color.ink : 'transparent';
  let glyph = null;
  if (state === 'next') glyph = <Ionicons name="play" size={size * 0.55} color={pv.color.ink} />;
  else if (state === 'done') glyph = <Ionicons name="checkmark" size={size * 0.62} color={pv.color.onInk} />;
  return (
    <View
      testID={`status-mark-${state}`}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.mark, { width: size, height: size, borderRadius: size / 2, backgroundColor: fill }, state === 'todo' && styles.markTodo]}
    >
      {glyph}
    </View>
  );
}

/**
 * Ink count badge (S14): shown only when there is something new; never amber,
 * 99+ cap. Fixed chrome: its digit keeps the 1.15 numeral cap because it sits
 * in an 18 px circle and has no visible label to be smaller than (its name is
 * the accessibility label of the control it rides on).
 */
export function CountBadge({ count }) {
  if (!count || count < 1) return null;
  const r = designRole('detailSmall', pv.color.onInk);
  return (
    <View style={styles.badge} testID="count-badge" accessibilityElementsHidden importantForAccessibility="no">
      <Text maxFontSizeMultiplier={pv.cap.numeral} style={[r.style, styles.badgeText]}>{count > 99 ? '99+' : String(count)}</Text>
    </View>
  );
}

/**
 * The room a label or a figure needs beside a bar track at the phone's text
 * size (item 58): the size the text is really drawn at (the role's size times
 * the text scale, capped at the role's own cap) times the measured advance
 * widths of the face (`textWidth`). A label's cell is given THIS width and no
 * less, so the text can never run on into the track.
 * @param {string[]} texts
 * @param {string} role
 * @param {number} fontScale
 */
export function barCellWidth(texts, role, fontScale) {
  const { fontSize, cap } = designRoleSize(role);
  const drawn = fontSize * Math.min(Math.max(fontScale, 0.5), cap);
  return Math.ceil(Math.max(0, ...texts.map((t) => textWidth(t, drawn)))) + 2;
}

/**
 * The narrowest column that holds every title whole (item 62): the widest
 * single word of any title at the size it is really drawn, plus the card's own
 * padding and border. A card grid gives each card this as its basis AND its
 * minimum width, so the layout wraps to fewer cards per row (one if need be)
 * before a title is ever cut off.
 * @param {string[]} titles
 * @param {string} role
 * @param {number} fontScale
 * @param {number} chrome the card's horizontal padding and border, both sides
 */
export function titleCardWidth(titles, role, fontScale, chrome) {
  const words = titles.flatMap((t) => String(t).split(/\s+/)).filter(Boolean);
  return barCellWidth(words, role, fontScale) + chrome;
}

/**
 * A bar chart read row by row: a label (a day), its track and its figure. The
 * label and the figure sit in cells of their own whose width follows the text
 * size; the track takes what is left, so at the largest text the track gives
 * way and the words never overlap it. The track fills to `value` of `max`.
 * @param {{ rows: { key: string, label: string, value: number, valueText: string, accessibilityLabel?: string }[], max: number }} props
 */
export function BarRows({ rows, max }) {
  const { fontScale } = useWindowDimensions();
  const labelW = barCellWidth(rows.map((r) => r.label), 'detail', fontScale);
  const valueW = barCellWidth(rows.map((r) => r.valueText), 'detail', fontScale);
  return (
    <View testID="bar-rows">
      {rows.map((r) => (
        <View key={r.key} style={styles.barRow} accessible accessibilityLabel={r.accessibilityLabel || `${r.label}, ${r.valueText}`}>
          <View style={{ width: labelW }} testID="bar-label-cell"><Label muted>{r.label}</Label></View>
          <View style={styles.barTrack} testID="bar-track">
            <View style={[styles.fill, { width: `${max > 0 ? Math.min(100, Math.max(0, Math.round((r.value / max) * 100))) : 0}%` }]} />
          </View>
          <View style={{ width: valueW }} testID="bar-value-cell"><Label style={styles.barValue}>{r.valueText}</Label></View>
        </View>
      ))}
    </View>
  );
}

/** Ink dot for a tab or segment with something new and no count to show. */
export function Dot() {
  return <View style={styles.dot} accessibilityElementsHidden importantForAccessibility="no" />;
}

const styles = StyleSheet.create({
  segments: { flexDirection: 'row', gap: 5, marginTop: 8 },
  segment: { flex: 1, height: 6, borderRadius: 3 },
  barRow: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 28 },
  barTrack: { flex: 1, minWidth: 24, height: 5, backgroundColor: pv.color.track, borderRadius: 3, overflow: 'hidden' },
  barValue: { textAlign: 'right' },
  macro: { marginTop: 11 },
  macroTop: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', columnGap: 6 },
  macroLabel: { flexShrink: 1 },
  macroFigures: { flexShrink: 1, flexGrow: 1, textAlign: 'right' },
  track: { height: 5, backgroundColor: pv.color.track, borderRadius: 3, overflow: 'hidden', marginTop: 5 },
  fill: { height: '100%', backgroundColor: pv.color.amber },
  badge: { minWidth: 18, height: 18, borderRadius: 9, backgroundColor: pv.color.ink, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5 },
  badgeText: { fontVariant: ['tabular-nums'] },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: pv.color.ink },
  mark: { alignItems: 'center', justifyContent: 'center' },
  markTodo: { borderWidth: 1.5, borderColor: pv.color.outline },
});
