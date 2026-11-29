/**
 * Indicators: Ring, SegmentBar (the eight-segment week bar), MacroBar,
 * CountBadge. Amber is a marker here (the arc, the current segment, the bar
 * fill) and always sits beside a number or label that carries the meaning,
 * so no state depends on amber alone (design assessment (c), rule 3).
 * Maps to VolyumeChart.js (rings) and Sparkline.js for the bar family.
 */
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Line } from 'react-native-svg';
import pv from './tokens';
import T from './Type';
import Icon from './Icon';

const R = 17;
const CIRC = 2 * Math.PI * R;

/**
 * Progress ring. `startTick` (S5) draws a short charcoal tick at the start so
 * an empty ring reads as "nothing yet" rather than broken.
 * @param {{ value: number, max: number, size?: number, startTick?: boolean }} props
 */
export function Ring({ value, max, size = 40, startTick }) {
  const frac = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0;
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
 * caller formats ("166 g left" or "0 / 228 g").
 */
export function MacroBar({ label, figures, value, max, accessibilityLabel }) {
  const frac = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0;
  return (
    <View style={styles.macro} accessible accessibilityLabel={accessibilityLabel || `${label}, ${figures}`}>
      <View style={styles.macroTop}>
        <T role="detail" style={styles.macroLabel}>{label}</T>
        <T role="detail" tone="muted" style={styles.tabular}>{figures}</T>
      </View>
      <View style={styles.track}><View style={[styles.fill, { width: `${frac * 100}%` }]} /></View>
    </View>
  );
}

/**
 * Workout status mark (the approved Train screen): the NEXT workout is an amber filled circle with
 * a play glyph so it stands out, a DONE workout a filled charcoal circle with a tick, and one still
 * to come an empty outlined circle. Amber is a marker here and never the only carrier: the row's
 * own words ("Next workout", "Completed yesterday") say the same thing.
 * @param {{ state: 'next'|'done'|'todo', size?: number }} props
 */
export function StatusMark({ state, size = 28 }) {
  const fill = state === 'next' ? pv.color.amber : state === 'done' ? pv.color.ink : 'transparent';
  const glyph = state === 'next' ? <Icon name="play" size={size * 0.55} color={pv.color.ink} /> : state === 'done' ? <Icon name="check" size={size * 0.62} color={pv.color.onInk} /> : null;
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
 * Ink count badge (S14): shown only when there is something new; never amber, 99+ cap.
 * Fixed chrome: its digit keeps the 1.15 numeral cap because it sits in an 18 px circle on the
 * Community icon and has no visible label to be smaller than (its name is the accessibility label,
 * "Community, 3 new"). It is the one tabular text that does not honour the reading cap, and
 * sampleWorld.test.js names it as the single exemption (testID "count-badge").
 */
export function CountBadge({ count }) {
  if (!count || count < 1) return null;
  return (
    <View style={styles.badge} testID="count-badge" accessibilityElementsHidden importantForAccessibility="no">
      <T role="detailSmall" tone="onInk" maxFontSizeMultiplier={pv.cap.numeral} style={styles.badgeText}>{count > 99 ? '99+' : String(count)}</T>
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
  macro: { marginTop: 11 },
  macroTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 6 },
  macroLabel: { flexShrink: 1 },
  tabular: { fontVariant: ['tabular-nums'], flexShrink: 0 },
  track: { height: 5, backgroundColor: pv.color.track, borderRadius: 3, overflow: 'hidden', marginTop: 5 },
  fill: { height: '100%', backgroundColor: pv.color.amber },
  badge: { minWidth: 18, height: 18, borderRadius: 9, backgroundColor: pv.color.ink, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5 },
  badgeText: { fontVariant: ['tabular-nums'] },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: pv.color.ink },
  mark: { alignItems: 'center', justifyContent: 'center' },
  markTodo: { borderWidth: 1.5, borderColor: pv.color.outline },
});
