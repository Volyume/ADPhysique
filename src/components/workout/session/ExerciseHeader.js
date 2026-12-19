/**
 * ExerciseHeader
 *
 * The focused exercise's heading as the owner's design draws it (LOC-960 piece 2,
 * plan D4, PDF page 02; it replaces the LOC-863 header of piece 6 of LOC-855):
 * the exercise name as a page title that wraps (never fit-scaled, F-198), the
 * prescription under it ("Back · Barbell · 3 × 6–10 reps"), then
 *
 *   - ONE toolbar: a filled panel holding exactly six equal cells, Guide, History,
 *     Records, Notes, Swap and More, each an icon over a short label. Owner review on
 *     the phone, 19 Dec 2026: "all the buttons are off screen" (the old sideways
 *     scrolling bar hid half its buttons past the right edge) and "you got rid of
 *     history and records" (they were dropped whenever the strip had a figure). So the
 *     row never scrolls, every cell is on screen at 360 dp, and History and Records are
 *     always there. At the app's large-text switch for compact cells
 *     (useStackAtLargeText('pointScale'), 1.15) the six cells are two rows of
 *     three. The rarer exercise actions (warm-ups, Film a set, Why this target)
 *     are rows of the More sheet (SessionSheets);
 *   - a two-cell strip under it: "Best" (the all-time best set by estimated max, with
 *     the estimate as a quiet second line) and, until a working set is logged today,
 *     "Last session · best set"; once one is, "Today" (the best working set so far this
 *     session, with its estimate against the Best figure in words: "new best" only when
 *     beaten). Owner review, 19 Dec 2026: an estimated 1RM on its own told the lifter
 *     nothing, because nothing on the page gave it a reference. Each cell is left out
 *     when there is nothing true to show. The cells are read-outs, not buttons: History
 *     and Records are the toolbar's doors, one door each ("stop repeating things and
 *     duplication", owner, 19 Dec 2026).
 *
 * The exercise name is plain text: the Guide cell is the one door to the Guide. There is
 * no menu control on the name line: a bare "..." was not self-explanatory (owner, 2026-12-18).
 *
 * This reverses two earlier rulings, by the owner's design, recorded in the
 * LOC-960 plan (D4, D5): the 8 Oct 2026 toolbar ruling (the History shortcut
 * leaves the card) and the rule that no estimate appears beside the logging
 * table. The estimate comes from the records function (exerciseHistory) and is
 * labelled "Est. max" wherever it shows. It is display only.
 *
 * The toolbar has no gesture wrapper of its own: it does not scroll, so a sideways drag
 * on it is the page's exercise swipe like anywhere else, and each cell is a plain Press.
 *
 * Presentation only: every action is a callback the screen owns.
 *
 * Props
 *   name         the exercise name
 *   groupLabel   "Superset", "Giant set" or "Circuit", a caption under the name
 *   prescription the eyebrow text, already joined ("3 sets · 8-10 reps"), or null
 *   strip        { best, recent } or null for no strip. best: { value, detail };
 *                recent: { kind: 'today' | 'last', value, detail }. Either may be null
 *   onGuide, onHistory, onRecords  open the exercise detail on that tab
 *   onNotes      the session note
 *   onSwap       the swap sheet
 *   onMore       the exercise's More sheet
 *   skipped      a time-crunch skip: "Left out for time" under the name
 */
import { StyleSheet, View } from 'react-native';
import Type from '../../Type';
import Icon from '../../Icon';
import Press from '../../Press';
import ClampedName from '../../ClampedName';
import useTheme from '../../../hooks/useTheme';
import useStackAtLargeText from '../../../hooks/useStackAtLargeText';
import { redesignTokens } from '../../../styles/theme';

const pv = redesignTokens;

/** The toolbar's six cells, in order. Exported so the tests pin the order and the ids. */
export const TOOLBAR_CELLS = Object.freeze([
  Object.freeze({ key: 'guide', title: 'Guide', icon: 'information-circle-outline', prop: 'onGuide', testID: 'volyume-tool-guide', a11y: 'Guide for this exercise' }),
  Object.freeze({ key: 'history', title: 'History', icon: 'time-outline', prop: 'onHistory', testID: 'volyume-tool-history', a11y: 'History of this exercise' }),
  Object.freeze({ key: 'records', title: 'Records', icon: 'medal-outline', prop: 'onRecords', testID: 'volyume-tool-records', a11y: 'Records for this exercise' }),
  Object.freeze({ key: 'notes', title: 'Notes', icon: 'create-outline', prop: 'onNotes', testID: 'volyume-tool-notes', a11y: 'Session note' }),
  Object.freeze({ key: 'swap', title: 'Swap', icon: 'swap-horizontal-outline', prop: 'onSwap', testID: 'volyume-menu-swap', a11y: 'Swap exercise' }),
  Object.freeze({ key: 'more', title: 'More', icon: 'more', prop: 'onMore', testID: 'volyume-section-more', a11y: 'More actions for this exercise', hint: 'Warm-ups, filming a set, per side, superset, remove exercise and more' }),
]);

function ToolCell({ cell, onPress }) {
  return (
    <Press
      testID={cell.testID}
      label={cell.a11y}
      accessibilityHint={cell.hint}
      onPress={onPress}
      disabled={!onPress}
      style={styles.tool}
    >
      <Icon name={cell.icon} role="row" />
      <Type role="detailSmall" numberOfLines={1} style={styles.toolLabel}>{cell.title}</Type>
    </Press>
  );
}

// A read-out, not a button: the toolbar's History and Records are the doors (one door each).
function StripCell({ label, value, detail, testID, accessibilityLabel, stacked }) {
  return (
    <View
      accessible
      accessibilityLabel={accessibilityLabel}
      testID={testID}
      style={[styles.cell, stacked ? null : styles.cellGrow]}
    >
      <Type role="detailSmall" tone="muted">{label}</Type>
      <Type role="value" numberOfLines={2}>{value}</Type>
      {detail ? <Type role="detailSmall" tone="muted" testID={testID ? `${testID}-detail` : undefined}>{detail}</Type> : null}
    </View>
  );
}

export default function ExerciseHeader({
  name, groupLabel = null, prescription = null, strip = null, skipped = false,
  onGuide, onHistory, onRecords, onNotes, onSwap, onMore,
}) {
  const t = useTheme();
  // The strip stacks at the app's one large-text switch for a pair (1.3). The toolbar becomes two rows of three at the
  // switch for a row of compact cells (1.15, the same as the five-cell point scale): six cells at 360 wide are about
  // 53 dp each, and "Records" in the small role no longer fits one from there.
  const stacked = useStackAtLargeText();
  const toolsStacked = useStackAtLargeText('pointScale');
  const best = strip?.best?.value ? strip.best : null;
  const recent = strip?.recent?.value ? strip.recent : null;
  const today = recent?.kind === 'today';
  const handlers = { onGuide, onHistory, onRecords, onNotes, onSwap, onMore };
  const rows = toolsStacked ? [TOOLBAR_CELLS.slice(0, 3), TOOLBAR_CELLS.slice(3)] : [TOOLBAR_CELLS];

  return (
    <View testID="volyume-exercise-header">
      <View style={styles.name} testID="volyume-section-name">
        <ClampedName name={name} role="pageTitle" lines={2} />
      </View>
      {groupLabel ? <Type role="detail" tone="muted" style={styles.sub}>{groupLabel}</Type> : null}
      {skipped ? <Type role="detail" tone="muted" style={styles.sub}>Left out for time</Type> : null}
      {prescription ? <Type role="eyebrow" tone="muted" style={styles.sub} testID="volyume-prescription">{prescription}</Type> : null}

      <View style={[styles.toolbar, { backgroundColor: t.colors.surface }]} testID="volyume-action-bar">
        {rows.map((row, i) => (
          <View key={row[0].key} style={[styles.toolRow, i > 0 ? styles.toolRowNext : null]}>
            {row.map((cell) => <ToolCell key={cell.key} cell={cell} onPress={handlers[cell.prop]} />)}
          </View>
        ))}
      </View>

      {best || recent ? (
        <View style={[styles.strip, { backgroundColor: t.colors.surface }, stacked ? styles.stripStacked : null]} testID="volyume-record-strip">
          {best ? (
            <StripCell
              label="Best"
              value={best.value}
              detail={best.detail}
              testID="volyume-strip-estimate"
              accessibilityLabel={`Best set, ${best.value}${best.detail ? `. ${best.detail}` : ''}`}
              stacked={stacked}
            />
          ) : null}
          {best && recent ? <View style={stacked ? styles.dividerAcross : styles.dividerDown} /> : null}
          {recent ? (
            <StripCell
              label={today ? 'Today' : 'Last session · best set'}
              value={recent.value}
              detail={recent.detail}
              testID={today ? 'volyume-strip-today' : 'volyume-strip-best'}
              accessibilityLabel={today
                ? `Today, best set ${recent.value}${recent.detail ? `. ${recent.detail}` : ''}`
                : `Last session, best set ${recent.value}`}
              stacked={stacked}
            />
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  name: { minWidth: 0 },
  sub: { marginTop: pv.space.xs },
  // The toolbar is the same filled panel as the Best / Today strip under it: one width (the page's), one corner, one
  // fill, so the two panels and the set table share their left and right edges.
  toolbar: { marginTop: pv.space.md, borderRadius: pv.round.panel, paddingVertical: pv.space.xs, paddingHorizontal: pv.space.xs },
  toolRow: { flexDirection: 'row' },
  toolRowNext: { marginTop: pv.space.xs },
  // Six (or three) equal cells: flex 1 on a zero basis, so no label's length moves a neighbour.
  tool: {
    flex: 1,
    flexBasis: 0,
    minWidth: 0,
    minHeight: 56,
    alignItems: 'center',
    justifyContent: 'center',
    gap: pv.space.xs,
    paddingVertical: pv.space.xs,
    borderRadius: pv.round.secondary,
  },
  toolLabel: { textAlign: 'center' },
  // Owner review on the phone, 19 Dec 2026: the cells stretch to one height and their words start at the top, so the
  // two labels ("Best", "Last session · best set") sit on one line whatever each cell holds below it.
  strip: {
    flexDirection: 'row',
    alignItems: 'stretch',
    marginTop: pv.space.md,
    paddingVertical: pv.space.sm,
    paddingHorizontal: pv.space.md,
    borderRadius: pv.round.panel,
  },
  stripStacked: { flexDirection: 'column', alignItems: 'stretch' },
  cell: { minHeight: 56, justifyContent: 'flex-start' },
  // Each cell takes the width its label needs and shares what is left (flexBasis auto), so "Last session · best set"
  // stays on one line at 360 as PDF p02 draws it, where equal halves wrapped it (LOC-1100).
  cellGrow: { flexGrow: 1, flexShrink: 1, flexBasis: 'auto', minWidth: 0 },
  dividerDown: { width: 1, alignSelf: 'stretch', backgroundColor: pv.color.lineInPanel, marginHorizontal: pv.space.md },
  dividerAcross: { height: 1, backgroundColor: pv.color.lineInPanel, marginVertical: pv.space.xs },
});
