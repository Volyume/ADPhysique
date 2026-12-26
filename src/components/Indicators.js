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
import Text from './Text';
import { designRole, designRoleSize } from '../styles/designRole';
import { redesignTokens } from '../styles/theme';
import { textWidth } from '../lib/textWidth';
import useStackAtLargeText from '../hooks/useStackAtLargeText';
import useTheme from '../hooks/useTheme';

const pv = redesignTokens;
// Light (audit T-013): a bar's track is one step darker than the shared pale track tone, so the empty part of a bar still
// reads on a white page or a grey panel. Dark keeps the shared track tone.
const lightTrack = () => ({ backgroundColor: pv.color.outlineQuiet });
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
export function Ring({ value, max, size = 40, startTick, segments, color, stroke = 4.5 }) {
  const frac = max > 0 ? clamp01(value / max) : 0;
  // `segments` (the Nutrition day card's Eaten ring): the arc drawn as coloured parts, each `{ share, color }` with the
  // shares summing to 1, so the ring also says what the arc is made of.
  const parts = [];
  if (segments && frac > 0) {
    let from = 0;
    segments.forEach((sg, i) => {
      const len = Math.max(0, sg.share) * frac * CIRC;
      if (len > 0) parts.push({ key: i, color: sg.color, len, from });
      from += len;
    });
  }
  return (
    <View style={{ width: size, height: size }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={size} height={size} viewBox="0 0 44 44">
        <Circle cx={22} cy={22} r={R} stroke={pv.color.ringTrack} strokeWidth={stroke} fill="none" />
        {parts.map((pt) => (
          <Circle key={pt.key} cx={22} cy={22} r={R} stroke={pt.color} strokeWidth={stroke} fill="none" strokeDasharray={`${pt.len} ${CIRC}`} strokeDashoffset={-pt.from} transform="rotate(-90 22 22)" />
        ))}
        {frac > 0 && !parts.length ? (
          <Circle cx={22} cy={22} r={R} stroke={color || pv.color.amberGraphic} strokeWidth={stroke} strokeLinecap="round" fill="none" strokeDasharray={`${frac * CIRC} ${CIRC}`} transform="rotate(-90 22 22)" />
        ) : null}
        {startTick ? <Line x1={22} y1={2.5} x2={22} y2={7.5} stroke={pv.color.ink} strokeWidth={2.2} strokeLinecap="round" /> : null}
      </Svg>
    </View>
  );
}

/**
 * One macro: a label, its figures as text, and a thin bar. The label is
 * required (S4: unlabelled bars cannot be read). `figures` is the text the
 * caller formats ("166 g left" or "0 / 228 g"). The label and the figures
 * share a row while they fit; when they do not (large text), the figures drop
 * whole below the label and wrap in their own line, so they are never held on
 * one line past the page. `barless` draws the figures with no track under them (a macro with no target to aim at).
 */
export function MacroBar({ label, figures, value, max, accessibilityLabel, barless = false, first = false }) {
  const frac = max > 0 ? clamp01(value / max) : 0;
  // Large text (L-017, L-027): every macro row stacks the same way, the label over its figures, left-aligned,
  // so one row never wraps to an orphan "kcal" while its neighbours stay on a line.
  const stacked = useStackAtLargeText();
  const light = useTheme().resolvedTheme === 'light';
  return (
    <View style={[styles.macro, first && styles.macroFirst]} accessible accessibilityLabel={accessibilityLabel || `${label}, ${figures}`}>
      <View style={[styles.macroTop, stacked && styles.macroTopStacked]}>
        <Label style={styles.macroLabel}>{label}</Label>
        <Label muted style={[styles.macroFigures, stacked && styles.macroFiguresStacked]}>{figures}</Label>
      </View>
      {barless ? null : <View style={[styles.track, light && lightTrack()]}><View style={[styles.fill, { width: `${frac * 100}%` }]} /></View>}
    </View>
  );
}

// The workout status mark and the week bar live in WorkoutMarks.js (svg-free, so
// the logger and Train can use them without loading react-native-svg); they are
// re-exported here so this file stays the one place the kit's small parts are named.
export { StatusMark, SegmentBar } from './WorkoutMarks';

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
  const light = useTheme().resolvedTheme === 'light';
  return (
    <View testID="bar-rows">
      {rows.map((r) => (
        <View key={r.key} style={styles.barRow} accessible accessibilityLabel={r.accessibilityLabel || `${r.label}, ${r.valueText}`}>
          <View style={{ width: labelW }} testID="bar-label-cell"><Label muted>{r.label}</Label></View>
          <View style={StyleSheet.flatten([styles.barTrack, light && lightTrack()])} testID="bar-track">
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
  barRow: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 28 },
  barTrack: { flex: 1, minWidth: 24, height: 5, backgroundColor: pv.color.track, borderRadius: pv.round.track, overflow: 'hidden' },
  barValue: { textAlign: 'right' },
  macro: { marginTop: pv.space.md },
  // First in its panel: the panel's inset is the only space above it (spacing pass, lead ruling 2026-12-23).
  macroFirst: { marginTop: 0 },
  macroTop: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', columnGap: 6 },
  macroLabel: { flexShrink: 1 },
  macroFigures: { flexShrink: 1, flexGrow: 1, textAlign: 'right' },
  macroTopStacked: { flexDirection: 'column', alignItems: 'flex-start', flexWrap: 'nowrap' },
  macroFiguresStacked: { textAlign: 'left', flexGrow: 0, alignSelf: 'stretch' },
  track: { height: 5, backgroundColor: pv.color.track, borderRadius: pv.round.track, overflow: 'hidden', marginTop: pv.space.fine },
  fill: { height: '100%', backgroundColor: pv.color.amberGraphic },
  badge: { minWidth: 18, height: 18, borderRadius: pv.round.badge, backgroundColor: pv.color.ink, alignItems: 'center', justifyContent: 'center', paddingHorizontal: pv.space.fine },
  badgeText: { fontVariant: ['tabular-nums'] },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: pv.color.ink },
});
