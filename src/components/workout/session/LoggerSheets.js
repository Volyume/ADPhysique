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
 *   ExercisesSheet "Exercise n of m": the workout's hub. Every exercise is a row with a plain
 *                  status (Now, Done, "1 of 3 sets", Not started), a tap jumps to it, and Add
 *                  exercise and Reorder sit under the list
 *
 * (The exercise's own secondary actions are the rows of the ONE overflow sheet, SessionSheets: LOC-1100 retired the
 * second menu that fronted it.)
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
export function RowsSheet({ visible, onClose, title, subtitle, rows, footerRows = [], testID, closeControl = false }) {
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
        {footerRows.length > 0 ? (
          <View style={styles.footer}>
            {footerRows.map((row) => <Row key={row.key} row={row} onClose={onClose} />)}
          </View>
        ) : null}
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
export function ExercisesSheet({ visible, onClose, sessionName, items, onJump, onAddExercise, onReorder }) {
  const rows = items.map((it) => {
    // A plain status for every row: Now, Done, "1 of 3 sets", "Not started" (a left-out one says so).
    let status;
    if (it.current) status = 'Now';
    else if (it.skipped) status = 'Left out for time';
    else if (it.complete) status = 'Done';
    else if (it.done > 0) status = `${it.done} of ${it.total} sets`;
    else status = 'Not started';
    // The detail line keeps what the row has always said about its size.
    let detail;
    if (it.skipped) detail = 'Left out for time';
    else if (it.complete) detail = `${it.done} ${plural(it.done, 'set')} done`;
    else if (it.done > 0) detail = `${it.done} of ${it.total} sets`;
    else detail = `${it.total} ${plural(it.total, 'set')}`;
    if (it.groupLabel) detail = `${it.groupLabel} · ${detail}`;
    const shown = it.current ? detail : (it.groupLabel ? it.groupLabel : null);
    const state = it.current ? 'current' : it.complete ? 'done' : it.skipped ? 'left out' : 'to do';
    return {
      key: it.key,
      label: `${it.index + 1}. ${it.name}`,
      detail: shown,
      a11y: `Exercise ${it.index + 1}, ${it.name}, ${state}, ${status}`,
      testID: `volyume-exercise-row-${it.index}`,
      trailing: (
        <View style={styles.status}>
          <Type role="detail" tone="muted">{status}</Type>
          {it.complete && !it.current ? <StatusMark state="done" size={20} /> : null}
        </View>
      ),
      onPress: it.current ? undefined : () => onJump(it.index),
    };
  });
  const actions = [];
  if (onAddExercise) actions.push({ key: 'add', label: 'Add exercise', icon: 'add', testID: 'volyume-exercises-add', onPress: onAddExercise });
  if (onReorder && items.length > 1) actions.push({ key: 'reorder', label: 'Reorder', icon: 'reorder-three-outline', testID: 'volyume-exercises-reorder', onPress: onReorder });
  return <RowsSheet visible={visible} onClose={onClose} title="Exercises" subtitle={sessionName} rows={rows} footerRows={actions} testID="volyume-exercises-sheet" />;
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
  status: { flexDirection: 'row', alignItems: 'center', gap: pv.space.sm, flexShrink: 1 },
  footer: { marginTop: pv.space.xs },
  text: { flex: 1, minWidth: 0, gap: pv.space.hair },
});
