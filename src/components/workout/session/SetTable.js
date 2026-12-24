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
 *   onAddSet        "+ Add set", the first button of the row that closes the table
 *                   (owner review on the phone, 19 Dec 2026: Add set ends the set
 *                   list as a button, as Hevy and Fitbod draw it, not a bare text
 *                   link under it). Without it, and without onLogRemaining, no row
 *   onLogRemaining  called with no arguments by "Log remaining N", the second
 *                   button of that row; without it the button is not drawn. It
 *                   replaces the bare "ALL" column label, whose meaning was not
 *                   clear and whose target was 36 dp (F-193). The two share the
 *                   row in equal halves; Add set alone takes the whole width; at
 *                   large text they stack
 *   remainingCount  how many sets the button would log, named on it
 *   columnsLabel    { weight }: the weight unit, shown over the weight field
 *   columnsPinned   the screen draws SetColumns itself (held still above the rows)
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
 * set on the page and marks a record only with the row's own personal best
 * marker, so no fold hides logged rows behind a count line.
 */
import { memo, useEffect, useRef } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Type from '../../Type';
import Button from '../../Button';
import useStackAtLargeText from '../../../hooks/useStackAtLargeText';
import { redesignTokens } from '../../../styles/theme';
import { MemoSetRow, SET_COLUMNS, LARGE_TEXT, ROW_INSET, MARKER_STACKED } from './SetRow';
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


// B5 (best-practice audit): typing in one well re-rendered every row, because the screen hands each row fresh closures and
// objects on every render. SetTable turns each function a row carries (and each function inside its plain-object props:
// wells, inputField, swipe, rowActions, testIDs) into a proxy that is stable per row id and always calls the LATEST
// function from the latest render, so behaviour is exactly as before; the row shell then re-renders only when a value it
// shows changed.
function isPlainObject(v) {
  return v != null && typeof v === 'object' && !Array.isArray(v) && Object.getPrototypeOf(v) === Object.prototype;
}
function shallowEqual(a, b) {
  if (a === b) return true;
  if (!a || !b) return false;
  const ka = Object.keys(a);
  if (ka.length !== Object.keys(b).length) return false;
  for (let i = 0; i < ka.length; i += 1) {
    const k = ka[i];
    if (a[k] !== b[k]) return false;
  }
  return true;
}
// One level deep: a plain-object prop is equal when its own entries are (functions are stable proxies, so they match).
function rowPropsEqual(a, b) {
  if (a === b) return true;
  const ka = Object.keys(a);
  if (ka.length !== Object.keys(b).length) return false;
  for (let i = 0; i < ka.length; i += 1) {
    const k = ka[i];
    const x = a[k];
    const y = b[k];
    if (x === y) continue;
    if (isPlainObject(x) && isPlainObject(y) && shallowEqual(x, y)) continue;
    return false;
  }
  return true;
}

const TableRow = memo(function TableRow({ row, blockEdge, kind, units, animateIn }) {
  const { swipe, onLayout, ...rowProps } = row;
  const line = (
    <MemoSetRow
      {...rowProps}
      blockEdge={blockEdge}
      kind={kind}
      units={units}
      opaque={!!swipe}
      onLayout={swipe ? undefined : onLayout}
    />
  );
  // A row with swipe actions sits in the wrapper that clips and slides it; the wrapper takes the row's measure and, with
  // it, the row's motion (B4: its siblings glide into the space a logged, added or removed set leaves).
  return swipe ? (
    <SwipeableSetRow swipe={swipe} blockEdge={blockEdge} onLayout={onLayout} animateIn={animateIn}>{line}</SwipeableSetRow>
  ) : line;
}, (prev, next) => (
  prev.blockEdge === next.blockEdge && prev.kind === next.kind && prev.units === next.units
  && rowPropsEqual(prev.row, next.row)
)); // animateIn is read only when a row mounts, so a change to it never re-renders a row

// One label over each field, on the row's own grid. Its own component since 24 Dec 2026, so the screen can hold the labels
// still while the rows scroll under them (SetTable then takes `columnsPinned`); opaque, because rows pass beneath it.
export function SetColumns({ kind = 'weight_reps', units = 'kg', columnsLabel }) {
  const { fontScale } = useWindowDimensions();
  const stacked = fontScale >= LARGE_TEXT;
  const weightLabel = (columnsLabel && columnsLabel.weight) || 'kg';
  let wellLabels;
  if (kind === 'reps_only') wellLabels = ['Reps'];
  else if (kind === 'duration') wellLabels = ['Time'];
  else if (kind === 'distance') wellLabels = [units === 'kg' ? 'm' : 'yd', 'Time'];
  else wellLabels = [weightLabel, 'Reps'];
  return (
      <View style={styles.columns} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Type role="detailSmall" tone="muted" style={[styles.colMarker, stacked ? styles.colMarkerStacked : null]} numberOfLines={1}>Set</Type>
        {stacked ? null : <Type role="detailSmall" tone="muted" style={styles.colLast} numberOfLines={1}>Last</Type>}
        <View style={styles.colWells}>
          {wellLabels.map((label) => (
            <Type key={label} role="detailSmall" tone="muted" style={styles.colWell}>{label}</Type>
          ))}
        </View>
        <View style={styles.colCheck}><Type role="detailSmall" tone="muted" style={styles.colDone} numberOfLines={1}>Done</Type></View>
      </View>
  );
}

export default function SetTable({
  columnsPinned = false,
  rows,
  onAddSet,
  onLogRemaining,
  remainingCount = 0,
  caption,
  captionTestID,
  onPressWell,
  onCheck,
  columnsLabel,
  kind = 'weight_reps',
  units = 'kg',
  onRowLayout,
}) {
  const stackFooter = useStackAtLargeText();
  const list = Array.isArray(rows) ? rows : [];

  // Latest rows and table callbacks, read by the stable proxies below at call time.
  const latest = useRef({});
  const byId = new Map();
  list.forEach((row, i) => byId.set(row.id ?? `row-${i}`, row));
  latest.current = { byId, onPressWell, onCheck, onRowLayout };
  const proxies = useRef(new Map());
  const shownRef = useRef(false);
  useEffect(() => { shownRef.current = true; }, []);

  const proxy = (id, path, resolve) => {
    const k = `${id}|${path}`;
    let fn = proxies.current.get(k);
    if (!fn) {
      fn = (...args) => {
        const target = resolve(latest.current, id);
        return typeof target === 'function' ? target(...args) : undefined;
      };
      proxies.current.set(k, fn);
    }
    return fn;
  };
  // The row as the memoised shell sees it: every function a stable proxy, the table-level wiring applied as before.
  const stableRow = (row, id) => {
    const out = {};
    Object.keys(row).forEach((name) => {
      const v = row[name];
      if (name === 'id' || name === 'kind' || name === 'units') return;
      if (typeof v === 'function') {
        out[name] = proxy(id, name, (l) => l.byId.get(id)?.[name]);
      } else if (isPlainObject(v)) {
        const copy = {};
        Object.keys(v).forEach((sub) => {
          copy[sub] = typeof v[sub] === 'function'
            ? proxy(id, `${name}.${sub}`, (l) => l.byId.get(id)?.[name]?.[sub])
            : v[sub];
        });
        out[name] = copy;
      } else {
        out[name] = v;
      }
    });
    if (onPressWell || typeof row.onPressWell === 'function') {
      out.onPressWell = proxy(id, '@well', (l) => (l.onPressWell
        ? (field) => l.onPressWell(id, field)
        : l.byId.get(id)?.onPressWell));
    } else delete out.onPressWell;
    if (onCheck || typeof row.onCheck === 'function') {
      out.onCheck = proxy(id, '@check', (l) => (l.onCheck
        ? () => l.onCheck(id)
        : l.byId.get(id)?.onCheck));
    } else delete out.onCheck;
    if (onRowLayout || typeof row.onLayout === 'function') {
      out.onLayout = proxy(id, '@layout', (l) => (l.onRowLayout
        ? (e) => l.onRowLayout(id, e?.nativeEvent?.layout?.y ?? 0)
        : l.byId.get(id)?.onLayout));
    } else delete out.onLayout;
    return out;
  };

  return (
    <View>
      {columnsPinned ? null : <SetColumns kind={kind} units={units} columnsLabel={columnsLabel} />}

      {list.map((row, i) => {
        const key = row.id ?? `row-${i}`;
        const edge = blockEdgeOf(list, i);
        return (
          <TableRow
            key={key}
            row={stableRow(row, key)}
            blockEdge={edge}
            kind={row.kind ?? kind}
            units={row.units ?? units}
            animateIn={shownRef.current}
          />
        );
      })}

      {/* A read-only line about the row being entered (the screen writes it). It belongs to the table,
          so it sits inside the panel under the rows, on the rows' left edge, never bare on the page below it. */}
      {caption ? (
        <Type role="detailSmall" tone="muted" style={styles.caption} testID={captionTestID}>{caption}</Type>
      ) : null}

      {onAddSet || onLogRemaining ? (
        <View style={[styles.footer, stackFooter ? styles.footerStacked : null]} testID="volyume-set-table-footer">
          {onAddSet ? (
            <View style={stackFooter ? null : styles.footerCell}>
              <Button variant="secondary" size="sm" icon="add" title="Add set" onPress={() => onAddSet()} testID="volyume-btn-extra-set" accessibilityLabel="Add set" />
            </View>
          ) : null}
          {onLogRemaining ? (
            <View style={stackFooter ? null : styles.footerCell}>
              <Button
                variant="secondary"
                size="sm"
                icon="checkmark"
                title={remainingCount > 1 ? `Log remaining ${remainingCount}` : 'Log remaining sets'}
                onPress={() => onLogRemaining()}
                testID="volyume-btn-log-remaining"
                accessibilityLabel={remainingCount > 1 ? `Log the remaining ${remainingCount} sets as shown` : 'Log the remaining sets as shown'}
              />
            </View>
          ) : null}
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
    // The rows' own inset (ROW_INSET, the panels' 12 dp), so each label sits over its column.
    paddingHorizontal: ROW_INSET,
    paddingBottom: pv.space.xs,
    backgroundColor: pv.color.paper,
  },
  colMarker: { width: SET_COLUMNS.marker },
  colMarkerStacked: { width: MARKER_STACKED },
  colLast: { width: SET_COLUMNS.last },
  colWells: { flex: 1, minWidth: 0, flexDirection: 'row', gap: pv.space.sm },
  // The label starts where the figure inside the box starts: one border and the box's own padding in. The two columns are
  // the same flex as the row's boxes, so each label sits exactly over its box.
  colWell: { flex: 1, minWidth: 0, paddingLeft: pv.space.sm + 1 },
  colCheck: { width: SET_COLUMNS.check, alignItems: 'center' },
  colDone: { textAlign: 'center' },
  caption: { marginTop: pv.space.sm, paddingHorizontal: ROW_INSET },
  footer: { flexDirection: 'row', gap: pv.space.sm, marginTop: pv.space.sm },
  footerStacked: { flexDirection: 'column' },
  footerCell: { flex: 1, minWidth: 0 },
});
