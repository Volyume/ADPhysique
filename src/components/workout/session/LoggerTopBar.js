/**
 * LoggerTopBar
 *
 * The logger's top bar as the approved frames draw it (LOC-863, piece 6 of
 * LOC-855; src/preview/screens2a/Logger.js): a close control on the left, the
 * position "Exercise n of m" with the clock and a compact segment bar in the
 * middle, and a labelled Finish on the right. It replaces the five caption-less
 * glyphs (Cancel, Rest, Notes, History, Finish) that gave Finish and Close the
 * same weight as a timer (F-186, F-184).
 *
 * The middle is one button: it opens the list of exercises, which is how an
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
 *   startTime      epoch ms the session started, for the clock; none, no clock
 *   onClose, onExercises, onFinish
 *   finishBusy
 */
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import Type from '../../Type';
import Icon from '../../Icon';
import Press from '../../Press';
import { SegmentBar } from '../../WorkoutMarks';
import { usePageSide } from '../../Page';
import { redesignTokens } from '../../../styles/theme';
import SessionClock from './SessionClock';

const pv = redesignTokens;

export default function LoggerTopBar({ index, count, states, startTime, onClose, onExercises, onFinish, finishBusy = false }) {
  const side = usePageSide();
  const busy = !!finishBusy;
  const position = `Exercise ${Math.min(index + 1, count)} of ${count}`;
  return (
    <View style={[styles.bar, { paddingHorizontal: side }]} testID="volyume-logger-top-bar">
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
      <View style={styles.mid}>
        <View style={styles.positionLine}>
          <Press
            testID="volyume-exercise-position"
            label={`${position}. Show all exercises`}
            accessibilityHint="Opens the list of exercises"
            onPress={onExercises}
            visual={20}
            style={styles.positionPress}
          >
            <Type role="detail" tone="muted" testID="volyume-position-text">{position}</Type>
          </Press>
          {startTime ? <SessionClock startTime={startTime} /> : null}
        </View>
        <SegmentBar total={count} done={index} states={states} />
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
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', gap: pv.space.sm, minHeight: 56 },
  // The close glyph sits on the page margin: its 48 dp target reaches left of it.
  close: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center', marginLeft: -12 },
  mid: { flex: 1, minWidth: 0, gap: pv.space.xs },
  // Wraps at large text: the clock drops under the position rather than being cut.
  positionLine: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: pv.space.sm },
  positionPress: { flexShrink: 1, minHeight: 32, justifyContent: 'center' },
  finish: { minHeight: 48, minWidth: 56, alignItems: 'center', justifyContent: 'center', paddingHorizontal: pv.space.sm, marginRight: -8 },
});
