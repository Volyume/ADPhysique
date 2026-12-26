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
 *   refuseCheck     (touch) asked before any Done box acts, a logged row's included; true means the touch is ignored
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
 *   onCaptionLayout, onFooterLayout  ({ y, height }) of the caption and of the Add set row, so the screen can keep
 *                   either from being cut by the bottom edge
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
import { memo, useEffect, useRef, useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Type from '../../Type';
import Button, { TextAction } from '../../Button';
import useStackAtLargeText from '../../../hooks/useStackAtLargeText';
import { redesignTokens } from '../../../styles/theme';
import { isRepeatTouch } from '../../../lib/setTickGuard';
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

// A set keeps its row on screen from "still to come" to "the one you are on" to "logged", so a tick changes the rows in
// place: nothing mounts, slides or fades between one set and the next. The screen's ids change with the state ("pending-2",
// then "next", then the stored set's id), so the React key is handed down here when exactly one set was logged.
function nextKeys(prev, ids, logged) {
  const keys = new Map();
  const fresh = ids.filter((id) => logged.has(id) && !prev.keys.has(id));
  const handOver = fresh.length === 1 && prev.keys.has('next') ? fresh[0] : null;
  const gone = handOver ? [...prev.keys.keys()].find((id) => String(id).startsWith('pending-') && !ids.includes(id)) : undefined;
  let seq = prev.seq;
  ids.forEach((id) => {
    let key;
    if (id === handOver) key = prev.keys.get('next');
    else if (id === 'next' && handOver) key = gone !== undefined ? prev.keys.get(gone) : undefined;
    else key = prev.keys.get(id);
    if (key === undefined) { seq += 1; key = `row-${seq}`; }
    keys.set(id, key);
  });
  return { keys, seq };
}

// True when the row now being entered still says what the lifter tapped: the same weight, and the same reps or a rep count
// inside the range that was drawn. A tick is never spent on numbers that changed under it.
export function saysTheSame(tapped, now) {
  const text = (v) => (v == null ? '' : String(v));
  const same = (a, b) => text(a) === text(b) || (text(a) !== '' && text(b) !== '' && Number(a) === Number(b));
  if (!same(tapped?.weight, now?.weight)) return false;
  if (same(tapped?.reps, now?.reps)) return true;
  const range = /^(\d+)\D+(\d+)$/.exec(text(tapped?.reps));
  const reps = text(now?.reps) === '' ? NaN : Number(now.reps);
  return !!range && reps >= Number(range[1]) && reps <= Number(range[2]);
}

const TableRow = memo(function TableRow({ row, blockEdge, kind, units }) {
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
  // A row with swipe actions sits in the wrapper that clips and slides it; the wrapper takes the row's measure.
  return swipe ? (
    <SwipeableSetRow swipe={swipe} blockEdge={blockEdge} onLayout={onLayout}>{line}</SwipeableSetRow>
  ) : line;
}, (prev, next) => (
  prev.blockEdge === next.blockEdge && prev.kind === next.kind && prev.units === next.units
  && rowPropsEqual(prev.row, next.row)
));

// One label over each field, on the row's own grid. Its own component since 24 Dec 2026, so the screen can hold the labels
// still while the rows scroll under them (SetTable then takes `columnsPinned`); opaque, because rows pass beneath it.
// `note`: one quiet line saying what the weight counts ("Weight of one dumbbell"), under the weight label it explains.
export function SetColumns({ kind = 'weight_reps', units = 'kg', columnsLabel, note = null }) {
  const { fontScale } = useWindowDimensions();
  const stacked = fontScale >= LARGE_TEXT;
  const weightLabel = (columnsLabel && columnsLabel.weight) || 'kg';
  let wellLabels;
  if (kind === 'reps_only') wellLabels = ['Reps'];
  else if (kind === 'duration') wellLabels = ['Time'];
  else if (kind === 'distance') wellLabels = [units === 'kg' ? 'm' : 'yd', 'Time'];
  else wellLabels = [weightLabel, 'Reps'];
  const labels = (
      <View style={[styles.columns, note ? styles.columnsOverNote : null]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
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
  if (!note) return labels;
  return (
    <View style={styles.columnsBlock}>
      {labels}
      <View style={styles.noteRow}>
        <View style={stacked ? styles.colMarkerStacked : styles.colMarker} />
        {stacked ? null : <View style={styles.colLast} />}
        <Type role="detailSmall" tone="muted" style={styles.note} testID="volyume-load-note">{note}</Type>
      </View>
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
  captionAction = null, // { label, onPress, testID }: the one tap that does what the caption says
  onCaptionLayout,
  onFooterLayout,
  onPressWell,
  onCheck,
  refuseCheck,
  columnsLabel,
  kind = 'weight_reps',
  units = 'kg',
  onRowLayout,
}) {
  const stackFooter = useStackAtLargeText();
  const list = Array.isArray(rows) ? rows : [];

  const loggedIds = new Set(list.filter((row) => row.check === 'logged').map((row) => row.id));
  // Latest rows and table callbacks, read by the stable proxies below at call time.
  const latest = useRef({});
  const byId = new Map();
  list.forEach((row, i) => byId.set(row.id ?? `row-${i}`, row));
  latest.current = { byId, onPressWell, onCheck, refuseCheck, onRowLayout, loggedCount: loggedIds.size };
  const proxies = useRef(new Map());
  // The tick answers here first: the row reads logged and the next one takes the amber box in this table's own small
  // render, while the screen saves the set (its render is a much larger one). `tickAhead` is the screen saying the tick
  // will log this row as it stands. It ends when the save does, saved or not, so a failed save puts the row back.
  const [ticked, setTicked] = useState(null);
  // A tick made on the row after it, while that save is still running: drawn as logged at once, logged when it can be.
  const [queued, setQueued] = useState(null);
  const ahead = ticked != null && ticked.logged === loggedIds.size ? list.findIndex((row) => row.check === 'next') : -1;
  const follower = ahead < 0 ? -1 : list.findIndex((row, i) => i > ahead && row.check === 'pending');
  // The kept tick's row: the follower until the save before it lands, then the row being entered, while its numbers
  // still say what was tapped. It stays drawn as logged until the tick is handed on or dropped.
  let queuedAt = -1;
  if (queued && queued.save === ticked && ahead >= 0) queuedAt = follower;
  else if (queued && queued.save.logged + 1 === loggedIds.size) {
    queuedAt = list.findIndex((row) => row.check === 'next' && row.tickAhead && saysTheSame(queued.wells, row.wells));
  }
  const asLogged = (row) => ({ ...row, check: 'logged', record: !!row.recordAhead, wells: { ...row.wells, state: 'logged', ghost: false } });
  const shown = ahead < 0 && queuedAt < 0 ? list : list.map((row, i) => {
    if (i === ahead || i === queuedAt) return asLogged(row);
    return i === follower && queuedAt < 0 ? { ...row, check: 'next' } : row;
  });
  // The row that took the amber box is live from that same moment, though the set before it is still being saved: a tap on
  // its tick or a box is kept, and handed on once that save has ended and the row really is the set being entered. A
  // failed save, or numbers the save changed, drops the tap: the row then waits for a fresh one.
  const saveRef = useRef(null);
  const keptRef = useRef(null);
  const handOn = () => {
    const tap = keptRef.current;
    if (!tap || !tap.save?.ended) return;
    keptRef.current = null;
    // Cleared in the same batch as the tick below is marked, so the row never flickers back to "still to do".
    setQueued(null);
    const l = latest.current;
    const [id, live] = [...l.byId].find(([, row]) => row.check === 'next') ?? [];
    if (!live || l.loggedCount !== tap.save.logged + 1) return;
    if (tap.field) {
      if (l.onPressWell) l.onPressWell(id, tap.field); else live.onPressWell?.(tap.field);
    } else if (saysTheSame(tap.wells, live.wells) && !l.refuseCheck?.(tap.touch)) {
      pressRef.current = tap.touch;
      check(id);
    }
  };
  const keep = (tap) => {
    keptRef.current = { ...tap, save: saveRef.current };
    // A box tap replaces a kept tick, so the row it had drawn as logged goes back to still to do.
    setQueued(tap.field || saveRef.current?.ended ? null : { save: saveRef.current, wells: tap.wells });
    handOn();
  };
  const touchRef = useRef(null);
  const pressRef = useRef(null); // the touch of the last tick the screen let through
  useEffect(handOn);
  const keysRef = useRef({ keys: new Map(), seq: 0 });
  keysRef.current = nextKeys(keysRef.current, list.map((row, i) => row.id ?? `row-${i}`), loggedIds);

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
  const check = (id, ...args) => {
    const l = latest.current;
    const live = l.byId.get(id);
    const run = l.onCheck ? () => l.onCheck(id) : live?.onCheck;
    if (typeof run !== 'function') return undefined;
    if (live?.check !== 'next' || !live.tickAhead) return run(...args);
    const mark = { logged: l.loggedCount, ended: false, touch: pressRef.current };
    saveRef.current = mark;
    setTicked(mark);
    const done = () => { mark.ended = true; setTicked((now) => (now === mark ? null : now)); };
    // The save starts a microtask later, once React has committed the rows above, so none of its work is in the way.
    const result = Promise.resolve().then(() => run(...args));
    result.then(done, done);
    return result;
  };
  // The row as the memoised shell sees it: every function a stable proxy, the table-level wiring applied as before.
  const stableRow = (row, id, early) => {
    const out = {};
    Object.keys(row).forEach((name) => {
      const v = row[name];
      if (name === 'id' || name === 'kind' || name === 'units' || name === 'tickAhead' || name === 'recordAhead') return;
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
      out.onCheck = proxy(id, '@check', () => (...args) => check(id, ...args));
    } else delete out.onCheck;
    if (refuseCheck) {
      out.refuseCheck = proxy('table', '@refuse', (l) => (touch) => {
        const refused = l.refuseCheck?.(touch);
        if (!refused) pressRef.current = touch;
        return refused;
      });
    }
    if (onRowLayout || typeof row.onLayout === 'function') {
      out.onLayout = proxy(id, '@layout', (l) => (l.onRowLayout
        ? (e) => l.onRowLayout(id, e?.nativeEvent?.layout?.y ?? 0)
        : l.byId.get(id)?.onLayout));
    } else delete out.onLayout;
    if (early) {
      out.onCheck = proxy(id, '@early', (l) => () => {
        const wells = l.byId.get(id)?.wells;
        // A bounce of the finger that started this save (setTickGuard) is never drawn as a second tick.
        if (wells && !isRepeatTouch(saveRef.current?.touch, touchRef.current)) keep({ touch: touchRef.current, wells });
      });
      out.refuseCheck = proxy(id, '@earlyTouch', () => (touch) => { touchRef.current = touch; return false; });
      out.onPressWell = proxy(id, '@earlyWell', () => (field) => keep({ field }));
    }
    return out;
  };

  return (
    <View>
      {columnsPinned ? null : <SetColumns kind={kind} units={units} columnsLabel={columnsLabel} />}

      {shown.map((row, i) => {
        const id = row.id ?? `row-${i}`;
        const edge = blockEdgeOf(shown, i);
        return (
          <TableRow
            key={keysRef.current.keys.get(id)}
            row={stableRow(row, id, i === follower)}
            blockEdge={edge}
            kind={row.kind ?? kind}
            units={row.units ?? units}
          />
        );
      })}

      {/* A read-only line about the row being entered (the screen writes it). It belongs to the table,
          so it sits inside the panel under the rows, on the rows' left edge, never bare on the page below it. */}
      {caption ? (
        <View style={captionAction ? styles.captionRow : null} onLayout={onCaptionLayout ? (e) => onCaptionLayout({ y: e.nativeEvent.layout.y, height: e.nativeEvent.layout.height }) : undefined}>
          <Type role="detailSmall" tone="muted" style={[styles.caption, captionAction ? styles.captionBeside : null]} testID={captionTestID}>{caption}</Type>
          {captionAction ? <TextAction label={captionAction.label} onPress={captionAction.onPress} testID={captionAction.testID} /> : null}
        </View>
      ) : null}

      {onAddSet || onLogRemaining ? (
        <View style={[styles.footer, stackFooter ? styles.footerStacked : null]} testID="volyume-set-table-footer" onLayout={onFooterLayout ? (e) => onFooterLayout({ y: e.nativeEvent.layout.y, height: e.nativeEvent.layout.height }) : undefined}>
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
  // With the load note under them the labels give up their spare height, so the Add set row still fits on the screen.
  columnsOverNote: { minHeight: 0 },
  colMarker: { width: SET_COLUMNS.marker },
  colMarkerStacked: { width: MARKER_STACKED },
  colLast: { width: SET_COLUMNS.last },
  colWells: { flex: 1, minWidth: 0, flexDirection: 'row', gap: pv.space.sm },
  // The label starts where the figure inside the box starts: one border and the box's own padding in. The two columns are
  // the same flex as the row's boxes, so each label sits exactly over its box.
  colWell: { flex: 1, minWidth: 0, paddingLeft: pv.space.sm + 1 },
  colCheck: { width: SET_COLUMNS.check, alignItems: 'center' },
  colDone: { textAlign: 'center' },
  columnsBlock: { backgroundColor: pv.color.paper },
  noteRow: { flexDirection: 'row', gap: pv.space.sm, paddingHorizontal: ROW_INSET, paddingBottom: pv.space.xs },
  note: { flex: 1, minWidth: 0, paddingLeft: pv.space.sm + 1 },
  caption: { marginTop: pv.space.sm, paddingHorizontal: ROW_INSET },
  captionRow: { flexDirection: 'row', alignItems: 'center', gap: pv.space.sm, paddingRight: ROW_INSET },
  captionBeside: { flex: 1, minWidth: 0, paddingRight: 0 },
  footer: { flexDirection: 'row', gap: pv.space.sm, marginTop: pv.space.sm },
  footerStacked: { flexDirection: 'column' },
  footerCell: { flex: 1, minWidth: 0 },
});
