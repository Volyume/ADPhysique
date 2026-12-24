/**
 * LoggerSheets
 *
 * The three sheets that hold what the approved logger takes off the main table
 * (LOC-863, piece 6 of LOC-855). Each is a list of hairline rows on the shared
 * BottomSheet, so a secondary action is one organised place away and never a
 * verb under the sets:
 *
 *   LeaveSheet     the close control, "Leave workout": Minimise, Finish workout
 *                  now, Discard workout. Skipping an exercise is Next exercise's
 *                  job, so it is not here (owner review on the phone, 19 Dec
 *                  2026: no second door to the same action)
 *   ExercisesSheet the workout's one home for its structure: every exercise is a draggable row with a
 *                  plain status (Now, Done, "1 of 3 sets", Not started); a tap jumps to it, a drag or the
 *                  move controls reorder it, and Add exercise sits under the list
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
import { StyleSheet, View, useWindowDimensions } from 'react-native';
// The list inside the sheet is gesture-handler's: react-native's own lost every
// drag to the sheet's pan gesture and could not be scrolled (2026-12-24).
import { ScrollView } from 'react-native-gesture-handler';
import useStackAtLargeText from '../../../hooks/useStackAtLargeText';
import BottomSheet from '../../BottomSheet';
import Button from '../../Button';
import DragReorderList from '../../DragReorderList';
import { swapAdjacentBlocks } from '../../../lib/reorder';
import Type from '../../Type';
import ExerciseThumb from '../../ExerciseThumb';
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
          {/* The leave sheet has a close X in its header, as the approved frame draws it. */}
          {closeControl ? (
            <Press testID="volyume-sheet-close" label="Close" onPress={onClose} visual={24} style={styles.close}>
              <Icon name="close" role="control" />
            </Press>
          ) : null}
        </View>
        {subtitle ? <Type role="detail" tone="muted" style={styles.subtitle}>{subtitle}</Type> : null}
        <View style={styles.actionRows}>
          {rows.map((row) => <Row key={row.key} row={row} onClose={onClose} />)}
        </View>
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
 * @param {{ visible: boolean, onClose: Function, onMinimise: Function, onFinish: Function, onDiscard: Function }} props
 */
export function LeaveSheet({ visible, onClose, onMinimise, onFinish, onDiscard }) {
  const rows = [];
  rows.push({ key: 'minimise', label: 'Minimise', detail: 'Keep the workout running and come back to it from the bar above the tabs.', onPress: onMinimise, testID: 'volyume-leave-minimise' });
  rows.push({ key: 'finish', label: 'Finish workout now', detail: 'Save what you have logged.', onPress: onFinish, testID: 'volyume-leave-finish' });
  rows.push({ key: 'discard', label: 'Discard workout', detail: 'Delete this workout. Your plan will not move on.', onPress: onDiscard, testID: 'volyume-leave-discard' });
  return <RowsSheet visible={visible} onClose={onClose} title="Leave workout" rows={rows} testID="volyume-leave-sheet" closeControl />;
}

/**
 * The Exercises sheet: the one home for the whole workout's structure (owner review on the phone, 19 Dec 2026: "Add
 * exercise only on the last one is bad", "we've lost reordering exercises"). Every exercise is a draggable row: tap it to
 * open it, hold and drag its handle to reorder, or use its move up / move down controls (the accessible path, since the
 * drag handle is hidden from screen readers). Add exercise sits under the list. A superset, giant set or circuit moves as
 * one block (src/lib/reorder.js, through DragReorderList and the screen's move handler).
 *
 * `items` is the screen's per-exercise summary and `entries` the workout's own exercise entries, in the same order: the
 * summary draws, the entries are what DragReorderList reorders and hands back to `onReorder`.
 * @param {{ visible: boolean, onClose: Function, sessionName?: string, items: { key: string, index: number, name: string, done: number, total: number, skipped: boolean, groupLabel: string | null, current: boolean, complete: boolean }[], entries: any[], keyForEntry: (e: any) => string, onJump: (i: number) => void, onAddExercise?: Function, onReorder?: (next: any[]) => void, onMove?: (index: number, direction: 'up' | 'down') => void, scroll?: { scrollRef: any, scrollOffset: any, onScroll: Function, onContentSizeChange: Function } }} props
 */
export function ExercisesSheet({ visible, onClose, sessionName, items, entries = [], keyForEntry, onJump, onAddExercise, onReorder, onMove, scroll = {} }) {
  const infoFor = new Map(entries.map((e, i) => [e, items[i]]));
  const groupOf = (e) => e?.supersetGroupId ?? null;
  // Two lines at normal text; at large text a name takes two more (as ClampedName does), so "Barbell Row (Bent Over)"
  // is read whole at 2.0x instead of being cut to "Barbell Row (Bent..." beside the move controls.
  const stackControls = useStackAtLargeText();
  const nameLines = stackControls ? 4 : 2;
  // The sheet is capped to what the BottomSheet itself allows (92% of the window less its handle and bottom padding), the
  // list is the one part that gives way (flexShrink) and scrolls, and Add exercise is a footer that never shrinks, so
  // at any text size the button sits below the last visible row and never over one.
  const { height: windowHeight, width: windowWidth } = useWindowDimensions();
  // Below 390 wide the picture would cut many names (75 of 923 at 360); at large text the move controls sit under, so there is room.
  const showThumbs = stackControls || windowWidth >= 390;
  const sheetMaxHeight = Math.max(280, Math.round((Number(windowHeight) || 760) * 0.92) - 96);
  return (
    <BottomSheet visible={visible} onClose={onClose} accessibilityLabel="Exercises">
      <View testID="volyume-exercises-sheet" style={[styles.sheet, { maxHeight: sheetMaxHeight }]}>
        <Type role="sheetTitle" accessibilityRole="header">Exercises</Type>
        {sessionName ? <Type role="detail" tone="muted" style={styles.subtitle}>{sessionName}</Type> : null}
        <Type role="sub" tone="muted" style={styles.explainer}>Tap an exercise to open it. Hold and drag the handle to reorder.</Type>
        <ScrollView
          ref={scroll.scrollRef}
          onScroll={scroll.onScroll}
          onContentSizeChange={scroll.onContentSizeChange}
          scrollEventThrottle={scroll.onScroll ? 16 : undefined}
          style={styles.rows}
          testID="volyume-exercises-list"
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {visible ? (
            <DragReorderList
              rowStyle={styles.dragRow}
              items={entries}
              keyExtractor={keyForEntry}
              getGroupId={groupOf}
              onReorder={onReorder}
              handleAccessibilityLabel={(e) => `Drag to reorder ${e?.exercise?.name ?? 'exercise'}`}
              gap={0}
              scrollRef={scroll.scrollRef}
              scrollOffset={scroll.scrollOffset}
              renderRow={({ item, index }) => {
                const it = infoFor.get(item);
                if (!it) return null;
                // A plain status for every row: Now, Done, "1 of 3 sets", "Not started" (a left-out one says so).
                let status;
                if (it.current) status = 'Now';
                else if (it.skipped) status = 'Left out for time';
                else if (it.complete) status = 'Done';
                else if (it.done > 0) status = `${it.done} of ${it.total} ${plural(it.total, 'set')}`;
                else status = 'Not started';
                const state = it.current ? 'current' : it.complete ? 'done' : it.skipped ? 'left out' : 'to do';
                const name = it.name || 'exercise';
                const canUp = !!onMove && swapAdjacentBlocks(entries, index, 'up', groupOf) !== entries;
                const canDown = !!onMove && swapAdjacentBlocks(entries, index, 'down', groupOf) !== entries;
                const moveControls = onMove ? (
                  <View style={stackControls ? styles.chevronsStacked : styles.chevrons}>
                    <Press
                      testID={`volyume-exercise-up-${it.index}`}
                      onPress={() => onMove(index, 'up')}
                      disabled={!canUp}
                      style={[styles.moveControl, !canUp && styles.chevronOff]}
                      accessibilityState={{ disabled: !canUp }}
                      label={`Move ${name} up`}
                    >
                      <Icon name="chevron-up" role="inline" />
                    </Press>
                    <Press
                      testID={`volyume-exercise-down-${it.index}`}
                      onPress={() => onMove(index, 'down')}
                      disabled={!canDown}
                      style={[styles.moveControl, !canDown && styles.chevronOff]}
                      accessibilityState={{ disabled: !canDown }}
                      label={`Move ${name} down`}
                    >
                      <Icon name="chevron-down" role="inline" />
                    </Press>
                  </View>
                ) : null;
                return (
                  <View style={stackControls ? styles.dragContentStacked : styles.dragContent}>
                    <Press
                      testID={`volyume-exercise-row-${it.index}`}
                      style={stackControls ? styles.dragMainStacked : styles.dragMain}
                      onPress={() => {
                        onClose();
                        // After the close, so jumping starts clean.
                        if (!it.current) setTimeout(() => onJump(it.index), 0);
                      }}
                      visual={56}
                      label={`Exercise ${index + 1}, ${name}, ${state}, ${status}`}
                    >
                      {showThumbs ? <ExerciseThumb exercise={item.exercise} size="small" /> : null}
                      <View style={styles.text}>
                        {/* Two lines: at 360 wide one line cut most names to "Barbell Bench..." beside the move controls. */}
                        <Type role="label" tone="ink" numberOfLines={nameLines}>{`${index + 1}. ${name}`}</Type>
                        <View style={styles.statusLine}>
                          {it.complete && !it.current ? <StatusMark state="done" size={20} /> : null}
                          <Type role="detail" tone="muted" style={styles.statusText}>{it.groupLabel ? `${it.groupLabel} · ${status}` : status}</Type>
                        </View>
                      </View>
                    </Press>
                    {/* Large text: the move controls take their own line under the title, so a title is never squeezed. */}
                    {moveControls}
                  </View>
                );
              }}
            />
          ) : null}
        </ScrollView>
        {onAddExercise ? (
          <Button
            testID="volyume-exercises-add"
            variant="secondary"
            icon="add"
            title="Add exercise"
            onPress={() => {
              onClose();
              // After the close, so the picker opens clean.
              setTimeout(() => onAddExercise(), 0);
            }}
            style={styles.add}
          />
        ) : null}
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  sheet: { paddingHorizontal: pv.space.lg, paddingBottom: pv.space.lg },
  titleLine: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', columnGap: pv.space.sm },
  titleText: { flex: 1, minWidth: 0 },
  close: { minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center', marginRight: -12 },
  subtitle: { marginTop: pv.space.xs },
  actionRows: { marginTop: pv.space.sm },
  rows: { marginTop: pv.space.sm, maxHeight: 480, flexGrow: 0, flexShrink: 1 },
  row: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: pv.space.md,
    borderTopWidth: 1,
    borderTopColor: pv.color.rule,
    paddingVertical: pv.space.sm,
  },
  icon: { width: 24, alignItems: 'center' },
  status: { flexDirection: 'row', alignItems: 'center', gap: pv.space.sm, flexShrink: 1 },
  footer: { marginTop: pv.space.xs },
  explainer: { marginTop: pv.space.xs },
  // The divider is drawn by DragReorderList's row (rowStyle), so it runs the full width, drag handle included.
  dragRow: { minHeight: 56, borderTopWidth: 1, borderTopColor: pv.color.rule },
  dragContent: { flexDirection: 'row', alignItems: 'center' },
  dragContentStacked: { flexDirection: 'column', alignItems: 'stretch' },
  dragMain: { flex: 1, minWidth: 0, minHeight: 56, flexDirection: 'row', alignItems: 'center', columnGap: pv.space.sm, paddingVertical: pv.space.sm },
  dragMainStacked: { minHeight: 56, flexDirection: 'row', alignItems: 'center', columnGap: pv.space.sm, paddingVertical: pv.space.sm },
  statusLine: { flexDirection: 'row', alignItems: 'center', gap: pv.space.sm },
  statusText: { flexShrink: 1 },
  chevrons: { flexDirection: 'row' },
  chevronsStacked: { flexDirection: 'row', alignSelf: 'flex-start' },
  moveControl: { minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  chevronOff: { opacity: 0.3 },
  add: { marginTop: pv.space.md, flexShrink: 0 },
  text: { flex: 1, minWidth: 0, gap: pv.space.hair },
});
