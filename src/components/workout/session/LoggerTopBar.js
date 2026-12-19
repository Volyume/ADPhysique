/**
 * LoggerTopBar
 *
 * The logger's top bar as the approved frames draw it (LOC-863, piece 6 of
 * LOC-855; src/preview/screens2a/Logger.js), revised 19 Dec 2026 on the owner's phone review: a close control
 * on the left, the session clock in the middle and a labelled Finish on the right; under it the segment bar,
 * which is itself the position and the button that opens the list of exercises (no "Exercise n of m" words: the
 * bar shows it, and the spoken label says it). It replaces the five caption-less
 * glyphs (Cancel, Rest, Notes, History, Finish) that gave Finish and Close the
 * same weight as a timer (F-186, F-184).
 *
 * The segment bar is one button: it opens the list of exercises, which is how an
 * earlier exercise is revisited. The segment bar marks each exercise by its
 * real state (finished in ink, the current one in amber, the rest grey), so
 * jumping ahead never makes passed exercises read as done; the words beside it
 * carry the position, so the bar is never the only carrier. Close does not discard: it opens the
 * leave sheet (Skip, Minimise, Finish now, Discard).
 *
 * Presentation only: every action is a callback the screen owns, so the cancel
 * and finish contracts are untouched. Test ids: volyume-workout-close,
 * volyume-exercise-position, volyume-workout-finish. `finishBusy` swaps the
 * label for a spinner and disables the control while the finish is saved.
 *
 * Props
 *   index, count   the current exercise (0-based) and how many there are
 *   states         one state per exercise ('done', 'current', 'todo', 'skipped'): the
 *                  bar shows what is really done, not how far along the list you are
 *   fills          optional, one 0 to 1 share per exercise (sets logged over its target): a part-done
 *                  exercise that is not the current one fills that share of its segment
 *   startTime      epoch ms the session started, for the clock; none, no clock
 *   onClose, onExercises, onFinish
 *   finishBusy
 */
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import Type from '../../Type';
import Icon from '../../Icon';
import Press from '../../Press';
import { usePageSide } from '../../Page';
import { redesignTokens } from '../../../styles/theme';
import SessionClock from './SessionClock';

const pv = redesignTokens;

/**
 * The segment bar, drawn here because the shared one in WorkoutMarks has no part fill. A finished
 * exercise is the done colour in full, the current one is amber, and a part-done one fills in
 * proportion (sets logged over its target) in the done colour.
 */
export function ProgressSegments({ count, index = 0, states, fills }) {
  return (
    <View style={styles.segments} testID="volyume-segment-bar" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {Array.from({ length: count }, (_, i) => {
        // Without states the bar is a prefix: everything before the current one reads done.
        const state = states ? states[i] : (i < index ? 'done' : i === index ? 'current' : 'todo');
        if (state === 'done') return <View key={i} testID={`volyume-segment-${i}`} style={[styles.segment, { backgroundColor: pv.color.ink }]} />;
        if (state === 'current') return <View key={i} testID={`volyume-segment-${i}`} style={[styles.segment, { backgroundColor: pv.color.amber }]} />;
        const share = Math.max(0, Math.min(1, Number(fills?.[i]) || 0));
        return (
          <View key={i} testID={`volyume-segment-${i}`} style={[styles.segment, { backgroundColor: pv.color.ringTrack }]}>
            {share > 0 ? <View testID={`volyume-segment-fill-${i}`} style={[styles.segmentFill, { width: `${Math.round(share * 100)}%`, backgroundColor: pv.color.ink }]} /> : null}
          </View>
        );
      })}
    </View>
  );
}

export default function LoggerTopBar({ index, count, states, fills, startTime, onClose, onExercises, onFinish, finishBusy = false }) {
  const side = usePageSide();
  const busy = !!finishBusy;
  const shown = Math.min(index + 1, count);
  const position = `Exercise ${shown} of ${count}`;
  return (
    <View style={[styles.bar, { paddingHorizontal: side }]} testID="volyume-logger-top-bar">
      <View style={styles.row}>
        <Press
          testID="volyume-workout-close"
          label="Leave workout"
          accessibilityHint="Skip this exercise, minimise, finish now or discard"
          onPress={onClose}
          visual={24}
          style={styles.close}
        >
          <Icon name="close" role="control" />
        </Press>
        {/* The centre is the session clock alone (owner review on the phone, 19 Dec 2026: the "Exercise n of m"
            drop-down in the bar read as left over from the old logger). The position and the way to the list of
            exercises are the row under the segment bar. */}
        <View style={styles.mid}>
          {startTime ? <SessionClock startTime={startTime} /> : null}
        </View>
        <Press
          testID="volyume-workout-finish"
          label="Finish workout"
          onPress={onFinish}
          disabled={busy}
          accessibilityState={{ busy, disabled: busy }}
          visual={20}
          style={styles.finish}
        >
          {busy ? <ActivityIndicator color={pv.color.ink} /> : <Type role="action">Finish</Type>}
        </Press>
      </View>
      {/* Row two: the bar runs margin to margin, like every other block on the screen. */}
      {/* Row two: the bar runs margin to margin and IS the position (owner review on the phone, 19 Dec 2026: "you can
          visually see it's exercise 6 of 7 by the bars", so the words were dropped). Tapping it opens the list of
          exercises; its 48 dp target reaches above and below the 6 dp bar. The spoken label still says the position
          in words, so the bar is never the only carrier for a screen reader. */}
      <Press
        testID="volyume-exercise-position"
        label={`${position}. Show all exercises`}
        accessibilityHint="Opens the list of exercises"
        onPress={onExercises}
        style={styles.position}
      >
        <ProgressSegments count={count} index={index} states={states} fills={fills} />
      </Press>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { gap: pv.space.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: pv.space.sm, minHeight: 56 },
  // The close glyph's left edge sits on the page margin (the path starts 6 dp inside its 24 dp box); its 48 dp target reaches left of it.
  close: { width: 48, height: 48, alignItems: 'flex-start', justifyContent: 'center', marginLeft: -6 },
  mid: { flex: 1, minWidth: 0, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  // The bar's touch target: 48 dp tall around the 6 dp bar, pulled up so the bar keeps its place under the row.
  position: { minHeight: 48, justifyContent: 'center', marginVertical: -pv.space.md },
  // sweep-allow off-token-spacing: the approved segment bar's own 5 dp gap, as WorkoutMarks draws it
  segments: { flexDirection: 'row', gap: 5 },
  // sweep-allow off-token-radius: the approved segment's own 3 dp rounding, as WorkoutMarks draws it
  segment: { flex: 1, height: 6, borderRadius: 3, overflow: 'hidden' },
  segmentFill: { height: 6 },
  // Finish's text sits on the right page margin; its 48 dp target is the box.
  finish: { minHeight: 48, minWidth: 56, alignItems: 'flex-end', justifyContent: 'center' },
});
