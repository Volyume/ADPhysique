/**
 * LoggerSheets
 *
 * The three sheets that hold what the approved logger takes off the main table
 * (LOC-863, piece 6 of LOC-855). Each is a list of hairline rows on the shared
 * BottomSheet, so a secondary action is one organised place away and never a
 * verb under the sets:
 *
 *   LeaveSheet     the close control: Skip this exercise, Minimise, Finish
 *                  workout now, Discard workout (the approved "Skip or end
 *                  early" frame, with the two capabilities the old X carried)
 *   ExercisesSheet "Exercise n of m": every exercise as a row with its state,
 *                  a tap jumps to it (how an earlier exercise is revisited)
 *   ExerciseMenu   the exercise's secondary actions: Swap, Film a set, Add set,
 *                  Remove set, Add warm-up sets, Exercise info, Rest timer,
 *                  Session note, Previous exercise, More options
 *
 * They draw rows and call back; the screen owns every handler. A row closes the
 * sheet first, then runs its action, so an action that opens another sheet or
 * a dialog never fights this one.
 *
 * Row: { key, label, detail, trailing, onPress, testID, a11y, icon }
 */
import { ScrollView, StyleSheet, View } from 'react-native';
import BottomSheet from '../../BottomSheet';
import Type from '../../Type';
import Icon from '../../Icon';
import Press from '../../Press';
import { StatusMark } from '../../WorkoutMarks';
import { redesignTokens } from '../../../styles/theme';
import { plural } from '../../../lib/displayFormat';

const pv = redesignTokens;

function Row({ row, onClose }) {
  const press = () => {
    onClose();
    // After the close, so an action that opens another surface starts clean.
    if (row.onPress) setTimeout(() => row.onPress(), 0);
  };
  return (
    <Press
      testID={row.testID}
      style={styles.row}
      onPress={press}
      visual={56}
      label={row.a11y || (row.detail ? `${row.label}. ${row.detail}` : row.label)}
    >
      {row.icon ? <View style={styles.icon}><Icon name={row.icon} role="row" /></View> : null}
      <View style={styles.text}>
        <Type role="label" tone="ink">{row.label}</Type>
        {row.detail ? <Type role="detail" tone="muted">{row.detail}</Type> : null}
      </View>
      {row.trailing ? row.trailing : null}
    </Press>
  );
}

/**
 * @param {{ visible: boolean, onClose: Function, title: string, subtitle?: string, rows: any[], testID?: string }} props
 */
export function RowsSheet({ visible, onClose, title, subtitle, rows, testID, closeControl = false }) {
  return (
    <BottomSheet visible={visible} onClose={onClose} scroll accessibilityLabel={title}>
      <View testID={testID} style={styles.sheet}>
        <View style={styles.titleLine}>
          <View style={styles.titleText}><Type role="sheetTitle" accessibilityRole="header">{title}</Type></View>
          {/* The approved "Skip or end early" frame has a close X in its header. */}
          {closeControl ? (
            <Press testID="volyume-sheet-close" label="Close" onPress={onClose} visual={24} style={styles.close}>
              <Icon name="close" role="control" />
            </Press>
          ) : null}
        </View>
        {subtitle ? <Type role="detail" tone="muted" style={styles.subtitle}>{subtitle}</Type> : null}
        <ScrollView style={styles.rows} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          {rows.map((row) => <Row key={row.key} row={row} onClose={onClose} />)}
        </ScrollView>
      </View>
    </BottomSheet>
  );
}

/**
 * The close control's sheet.
 * @param {{ visible: boolean, onClose: Function, nextName?: string | null, onSkip?: Function, onMinimise: Function, onFinish: Function, onDiscard: Function }} props
 */
export function LeaveSheet({ visible, onClose, nextName = null, onSkip, onMinimise, onFinish, onDiscard }) {
  const rows = [];
  if (nextName && onSkip) rows.push({ key: 'skip', label: 'Skip this exercise', detail: `Move on to ${nextName}.`, onPress: onSkip, testID: 'volyume-leave-skip' });
  rows.push({ key: 'minimise', label: 'Minimise', detail: 'Keep the workout running and come back to it from the bar above the tabs.', onPress: onMinimise, testID: 'volyume-leave-minimise' });
  rows.push({ key: 'finish', label: 'Finish workout now', detail: 'Save what you have logged.', onPress: onFinish, testID: 'volyume-leave-finish' });
  rows.push({ key: 'discard', label: 'Discard workout', detail: 'Delete this workout. Your plan will not move on.', onPress: onDiscard, testID: 'volyume-leave-discard' });
  return <RowsSheet visible={visible} onClose={onClose} title="Skip or end early" rows={rows} testID="volyume-leave-sheet" closeControl />;
}

/**
 * The exercise list.
 * @param {{ visible: boolean, onClose: Function, sessionName?: string, items: { key: string, index: number, name: string, done: number, total: number, skipped: boolean, groupLabel: string | null, current: boolean, complete: boolean }[], onJump: (i: number) => void }} props
 */
export function ExercisesSheet({ visible, onClose, sessionName, items, onJump }) {
  const rows = items.map((it) => {
    let detail;
    if (it.skipped) detail = 'Left out for time';
    else if (it.complete) detail = `${it.done} ${plural(it.done, 'set')} done`;
    else if (it.done > 0) detail = `${it.done} of ${it.total} sets`;
    else detail = `${it.total} ${plural(it.total, 'set')}`;
    if (it.groupLabel) detail = `${it.groupLabel} · ${detail}`;
    const state = it.current ? 'current' : it.complete ? 'done' : it.skipped ? 'left out' : 'to do';
    return {
      key: it.key,
      label: `${it.index + 1}. ${it.name}`,
      detail,
      a11y: `Exercise ${it.index + 1}, ${it.name}, ${state}, ${detail}`,
      testID: `volyume-exercise-row-${it.index}`,
      trailing: it.current
        ? <Type role="detail" tone="muted">Now</Type>
        : it.complete ? <StatusMark state="done" size={20} /> : null,
      onPress: it.current ? undefined : () => onJump(it.index),
    };
  });
  return <RowsSheet visible={visible} onClose={onClose} title="Exercises" subtitle={sessionName} rows={rows} testID="volyume-exercises-sheet" />;
}

/**
 * The exercise's secondary actions. `rows` is built by the screen from what is
 * offered for this exercise right now, so a row never shows that cannot act.
 * @param {{ visible: boolean, onClose: Function, name: string, rows: any[] }} props
 */
export function ExerciseMenu({ visible, onClose, name, rows }) {
  return <RowsSheet visible={visible} onClose={onClose} title="Exercise options" subtitle={name} rows={rows} testID="volyume-exercise-menu" />;
}

const styles = StyleSheet.create({
  sheet: { paddingHorizontal: pv.space.lg, paddingBottom: pv.space.lg },
  titleLine: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', columnGap: pv.space.sm },
  titleText: { flex: 1, minWidth: 0 },
  close: { minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center', marginRight: -12 },
  subtitle: { marginTop: pv.space.xs },
  rows: { marginTop: pv.space.sm, maxHeight: 480 },
  row: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: pv.space.md,
    borderTopWidth: 1,
    borderTopColor: pv.color.line,
    paddingVertical: pv.space.sm,
  },
  icon: { width: 24, alignItems: 'center' },
  text: { flex: 1, minWidth: 0, gap: pv.space.hair },
});
