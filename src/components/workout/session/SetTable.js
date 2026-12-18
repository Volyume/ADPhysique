/**
 * SetTable
 *
 * The active exercise's sets as the approved compact table (LOC-863, piece 6 of
 * LOC-855): a small muted column-label row (Set, Last, the weight unit, Reps),
 * then one SetRow per entry of `rows`. Presentation and wiring only: it logs,
 * saves and validates nothing.
 *
 * Props
 *   rows            the SetRow props of each row, in display order, plus an
 *                   `id` (any stable value) used as the React key and handed back
 *                   to the table-level callbacks. Anything else on a row (for
 *                   example onPressLast, or per-row callbacks) flows to SetRow
 *   onPressWell     (id, field) with field 'weight' or 'reps'
 *   onCheck         (id)
 *                   A table-level callback, when given, wins over the row's own
 *                   onPressWell and onCheck; with none, the row's own are used
 *   onLogRemaining  called with no arguments by the "Log remaining sets" row
 *                   under the table; without it the row is not drawn. It
 *                   replaces the bare "ALL" column label, whose meaning was not
 *                   clear and whose target was 36 dp (F-193)
 *   remainingCount  how many sets the row would log, named in the row
 *   columnsLabel    { weight }: the weight unit, shown over the weight field
 *   kind            'weight_reps' (default), 'reps_only', 'duration' or
 *                   'distance': the field labels read "{weight}" and "Reps",
 *                   "Reps", "Time" or "{m|yd}" and "Time". It is also each
 *                   row's kind unless the row names its own
 *   units           'kg' (default) or 'lb': metres or yards in the distance
 *                   label, and handed to every row for its spoken unit
 *   onRowLayout     (id, y) with each row's y inside the table, so the screen
 *                   can scroll the row being typed into above the keypad
 *                   A row may carry `swipe` ({ enabled, onAdd, onDelete, deleteLabel }): it is then drawn inside
 *                   SwipeableSetRow (swipe left for Add and Delete) and the measure is the wrapper's
 *
 * At a text size of 1.3x and over the Last column label goes (each row carries
 * its own "Last" line under it), the same rule as SetRow.
 *
 * Every row stays visible (LOC-1016, L2): the approved frame keeps each logged
 * set on the page and marks a record only with the row's own "Personal best"
 * marker, so no fold hides logged rows behind a count line.
 */
import React from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Type from '../../Type';
import Icon from '../../Icon';
import Press from '../../Press';
import { redesignTokens } from '../../../styles/theme';
import SetRow, { SET_COLUMNS, LARGE_TEXT } from './SetRow';
import SwipeableSetRow from './SwipeableSetRow';

const pv = redesignTokens;

// Rows that are highlighted (the set you are on, finished sets) and sit next to each other read as ONE block:
// only the block's outer corners are rounded, with a hairline between its rows.
const isMarked = (row) => row && (row.check === 'logged' || row.check === 'next');
function blockEdgeOf(list, i) {
  if (!isMarked(list[i])) return undefined;
  const up = isMarked(list[i - 1]);
  const down = isMarked(list[i + 1]);
  if (up && down) return 'middle';
  if (up) return 'last';
  if (down) return 'first';
  return 'single';
}

export default function SetTable({
  rows,
  onLogRemaining,
  remainingCount = 0,
  onPressWell,
  onCheck,
  columnsLabel,
  kind = 'weight_reps',
  units = 'kg',
  onRowLayout,
}) {
  const { fontScale } = useWindowDimensions();
  const stacked = fontScale >= LARGE_TEXT;
  const list = Array.isArray(rows) ? rows : [];

  // One label over each field, on the row's own grid.
  const weightLabel = (columnsLabel && columnsLabel.weight) || 'kg';
  let wellLabels;
  if (kind === 'reps_only') wellLabels = ['Reps'];
  else if (kind === 'duration') wellLabels = ['Time'];
  else if (kind === 'distance') wellLabels = [units === 'kg' ? 'm' : 'yd', 'Time'];
  else wellLabels = [weightLabel, 'Reps'];

  return (
    <View>
      <View style={styles.columns} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Type role="detailSmall" tone="muted" style={styles.colMarker} numberOfLines={1}>Set</Type>
        {stacked ? null : <Type role="detailSmall" tone="muted" style={styles.colLast} numberOfLines={1}>Last</Type>}
        <View style={styles.colWells}>
          {wellLabels.map((label) => (
            <Type key={label} role="detailSmall" tone="muted" style={styles.colWell}>{label}</Type>
          ))}
        </View>
        <View style={styles.colCheck}><Type role="detailSmall" tone="muted" style={styles.colDone} numberOfLines={1}>Done</Type></View>
      </View>

      {list.map((row, i) => {
        const edge = blockEdgeOf(list, i);
        const measure = onRowLayout ? (e) => onRowLayout(row.id, e?.nativeEvent?.layout?.y ?? 0) : row.onLayout;
        const { swipe, ...rowProps } = row;
        const line = (
          <SetRow
            {...rowProps}
            blockEdge={edge}
            kind={row.kind ?? kind}
            units={row.units ?? units}
            opaque={!!swipe}
            onLayout={swipe ? undefined : measure}
            onPressWell={onPressWell ? (field) => onPressWell(row.id, field) : row.onPressWell}
            onCheck={onCheck ? () => onCheck(row.id) : row.onCheck}
          />
        );
        // A row with swipe actions sits in the wrapper that clips and slides it; the wrapper takes the row's measure.
        return swipe ? (
          <SwipeableSetRow key={row.id ?? `row-${i}`} swipe={swipe} blockEdge={edge} onLayout={measure}>{line}</SwipeableSetRow>
        ) : React.cloneElement(line, { key: row.id ?? `row-${i}` });
      })}

      {onLogRemaining ? (
        <View style={styles.remaining}>
          <Press
            testID="volyume-btn-log-remaining"
            style={styles.remainingPress}
            onPress={() => onLogRemaining()}
            visual={32}
            label={remainingCount > 1 ? `Log the remaining ${remainingCount} sets as shown` : 'Log the remaining sets as shown'}
          >
            <Icon name="check" role="inline" />
            <Type role="action">{remainingCount > 1 ? `Log remaining ${remainingCount} sets` : 'Log remaining sets'}</Type>
          </Press>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  columns: {
    minHeight: 32,
    flexDirection: 'row',
    alignItems: 'center',
    gap: pv.space.sm,
    paddingHorizontal: pv.space.xs,
    paddingBottom: pv.space.xs,
  },
  colMarker: { width: SET_COLUMNS.marker },
  colLast: { width: SET_COLUMNS.last },
  colWells: { flex: 1, minWidth: 0, flexDirection: 'row', gap: pv.space.sm },
  // The label starts where the figure inside the box starts: one border and the box's own padding in. The two columns are
  // the same flex as the row's boxes, so each label sits exactly over its box.
  colWell: { flex: 1, minWidth: 0, paddingLeft: pv.space.sm + 1 },
  colCheck: { width: SET_COLUMNS.check, alignItems: 'center' },
  colDone: { textAlign: 'center' },
  remaining: { borderTopWidth: 1, borderTopColor: pv.color.line, paddingTop: pv.space.xs },
  remainingPress: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: pv.space.sm,
    paddingHorizontal: pv.space.xs,
  },
});
