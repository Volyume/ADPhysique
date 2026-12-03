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
 *
 * At a text size of 1.3x and over the Last column label goes (each row carries
 * its own "Last" line under it), the same rule as SetRow.
 *
 * The fold (3 or more logged rows fold behind one line inside the table): with
 * three or more logged rows only the most recent logged row stays visible,
 * behind a one-line toggle reading "{n} earlier sets logged" and, once opened,
 * "Hide earlier sets". Rows that are not logged are never folded, and a row
 * being edited is never hidden. The open or closed state lives here.
 */
import { useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Type from '../../Type';
import Icon from '../../Icon';
import Press from '../../Press';
import { redesignTokens } from '../../../styles/theme';
import SetRow, { SET_COLUMNS, LARGE_TEXT } from './SetRow';

const pv = redesignTokens;
// Three logged rows are the point at which the fold appears.
const FOLD_AT = 3;

function plural(count, one, many) {
  return count === 1 ? one : many;
}

function FoldLine({ collapsed, hiddenCount, onPress }) {
  const label = collapsed
    ? `${hiddenCount} earlier ${plural(hiddenCount, 'set', 'sets')} logged`
    : 'Hide earlier sets';
  const spoken = collapsed
    ? `Show ${hiddenCount} earlier logged ${plural(hiddenCount, 'set', 'sets')}`
    : 'Hide earlier logged sets';
  return (
    <Press
      style={styles.fold}
      onPress={onPress}
      visual={32}
      label={spoken}
      accessibilityState={{ expanded: !collapsed }}
    >
      <Icon name="chevron" role="inline" color={pv.color.muted} />
      <Type role="detail" tone="muted">{label}</Type>
    </Press>
  );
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
  const [expanded, setExpanded] = useState(false);

  const list = Array.isArray(rows) ? rows : [];
  const loggedAt = [];
  list.forEach((row, i) => {
    if (row && row.check === 'logged') loggedAt.push(i);
  });
  const foldable = loggedAt.length >= FOLD_AT;
  const collapsed = foldable && !expanded;
  const lastLogged = loggedAt[loggedAt.length - 1];
  const visible = [];
  list.forEach((row, i) => {
    const hidden = collapsed
      && row && row.check === 'logged'
      && i !== lastLogged
      && !(row.wells && row.wells.state === 'editing');
    if (!hidden) visible.push({ row, i });
  });
  const hiddenCount = list.length - visible.length;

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
            <Type key={label} role="detailSmall" tone="muted" style={[styles.colWell, stacked ? styles.colWellTight : null]}>{label}</Type>
          ))}
        </View>
        <View style={styles.colCheck} />
      </View>

      {foldable ? (
        <FoldLine collapsed={collapsed} hiddenCount={hiddenCount} onPress={() => setExpanded((open) => !open)} />
      ) : null}

      {visible.map(({ row, i }) => (
        <SetRow
          key={row.id ?? `row-${i}`}
          {...row}
          kind={row.kind ?? kind}
          units={row.units ?? units}
          onLayout={onRowLayout ? (e) => onRowLayout(row.id, e?.nativeEvent?.layout?.y ?? 0) : row.onLayout}
          onPressWell={onPressWell ? (field) => onPressWell(row.id, field) : row.onPressWell}
          onCheck={onCheck ? () => onCheck(row.id) : row.onCheck}
        />
      ))}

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
  colWell: { flex: 1, minWidth: 0, paddingHorizontal: pv.space.md },
  colWellTight: { paddingHorizontal: pv.space.sm },
  colCheck: { width: SET_COLUMNS.check },
  fold: {
    minHeight: 32,
    flexDirection: 'row',
    alignItems: 'center',
    gap: pv.space.xs,
    paddingHorizontal: pv.space.xs,
  },
  remaining: { borderTopWidth: 1, borderTopColor: pv.color.line, paddingTop: pv.space.xs },
  remainingPress: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: pv.space.sm,
    paddingHorizontal: pv.space.xs,
  },
});
