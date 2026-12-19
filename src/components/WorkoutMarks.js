/**
 * WorkoutMarks: the workout status mark and the week bar, the two small parts
 * that carry review item 9 (the next-workout marker) on Train, the logger and
 * Today (LOC-742 Step 5; moved here from Indicators.js, which re-exports them).
 *
 * They live in their own file because they draw with plain views and an icon
 * only. Indicators.js imports react-native-svg for the ring, and loading that
 * module under Jest throws (SvgTouchableMixin) unless every suite mocks it, so
 * a screen or a logger row that wants a status mark would otherwise drag the
 * svg module into its import chain and break every suite that renders it.
 *
 * Amber is a marker and never the only carrier: the words beside each part say
 * the same thing.
 */
import { StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { redesignTokens } from '../styles/theme';

const pv = redesignTokens;

/**
 * Week bar: `total` segments, `done` charcoal, the next one amber, the rest
 * grey. The words beside it ("Week 3 of 8") carry the meaning.
 *
 * `states` (LOC-863): one state per segment, for a bar whose segments are not a
 * prefix: 'done' charcoal, 'current' amber, anything else ('todo', 'skipped')
 * grey. The workout's exercise bar uses it, because a lifter can jump to the
 * fifth exercise and the four before it are not done for having been passed.
 * @param {{ total: number, done?: number, current?: boolean, states?: string[] }} props
 */
export function SegmentBar({ total, done = 0, current = true, states }) {
  return (
    <View style={styles.segments} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {Array.from({ length: total }, (_, i) => {
        let bg = pv.color.ringTrack;
        if (states) {
          if (states[i] === 'done') bg = pv.color.ink;
          else if (states[i] === 'current') bg = pv.color.amberGraphic;
        } else if (i < done) bg = pv.color.ink;
        else if (current && i === done) bg = pv.color.amberGraphic;
        return <View key={i} style={[styles.segment, { backgroundColor: bg }]} />;
      })}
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
  const fill = state === 'next' ? pv.color.amber : state === 'done' ? pv.color.doneFill : 'transparent';
  let glyph = null;
  if (state === 'next') glyph = <Ionicons name="play" size={size * 0.55} color={pv.color.onAmber} />;
  else if (state === 'done') glyph = <Ionicons name="checkmark" size={size * 0.62} color={pv.color.onDone} />;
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

const styles = StyleSheet.create({
  // sweep-allow off-token-spacing: the approved segment bar's own 5 dp gap (the kit's `space.fine`), drawn here since this file is svg-free
  segments: { flexDirection: 'row', gap: 5, marginTop: 8 },
  // sweep-allow off-token-radius: the approved segment's own 3 dp rounding (the kit's `round.track`)
  segment: { flex: 1, height: 6, borderRadius: 3 },
  mark: { alignItems: 'center', justifyContent: 'center' },
  markTodo: { borderWidth: 1.5, borderColor: pv.color.outline },
});
