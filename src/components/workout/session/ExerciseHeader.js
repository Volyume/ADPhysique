/**
 * ExerciseHeader
 *
 * The focused exercise's heading as the owner's design draws it (LOC-960 piece 2,
 * plan D4, PDF page 02; it replaces the LOC-863 header of piece 6 of LOC-855):
 * the exercise name as a page title that wraps (never fit-scaled, F-198), the
 * prescription under it ("Back · Barbell · 3 × 6–10 reps"), then
 *
 *   - ONE toolbar: a filled panel holding exactly four equal cells, Guide, History,
 *     Records and More, each an icon over a short label. Owner review on
 *     the phone, 19 Dec 2026: "all the buttons are off screen" (the old sideways
 *     scrolling bar hid half its buttons past the right edge) and "you got rid of
 *     history and records" (they were dropped whenever the strip had a figure). So the
 *     row never scrolls, every cell is on screen at 360 dp, and History and Records are
 *     always there. At the app's large-text switch for a pair
 *     (useStackAtLargeText, 1.3) the four cells are two rows of two, equal widths; below it they are one row.
 *     The rarer exercise actions (warm-ups, Film a set, Why this target), Swap exercise and the session note are rows of the More sheet (SessionSheets);
 *   - a two-cell strip under it, two equal halves: "Best" (the all-time best set by estimated max, with
 *     the estimate as a quiet second line) and, until a working set is logged today,
 *     "Last session" (that session's best set, with its estimate when it has one); once one is, "Today" (the best working set so far this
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
 *   onMore       the exercise's More sheet
 *   guideExercise  the exercise row, to mark the Guide cell until that exercise's Guide is first opened (D246)
 *   note         the person's kept note for this exercise, or null: one quiet line (cut with an ellipsis) under the
 *                name, drawn every time the exercise comes up; onNote opens it in full, to read, edit or remove
 *   thumb        draws the exercise's still beside the name. Off: at 360 dp it takes the name's width, so 321 of the
 *                923 names take a second line instead of 136 and push the sets down, and the Guide cell already shows it
 *   compact      the exercise name alone, while the keyboard is up (the sets need the room)
 *   skipped      a time-crunch skip: "Left out for time" under the name
 */
import { StyleSheet, View } from 'react-native';
import Type from '../../Type';
import AmberDot from '../../AmberDot';
import Icon from '../../Icon';
import Press from '../../Press';
import ClampedName from '../../ClampedName';
import ExerciseThumb from '../../ExerciseThumb';
import useTheme from '../../../hooks/useTheme';
import useStackAtLargeText from '../../../hooks/useStackAtLargeText';
import { redesignTokens } from '../../../styles/theme';
import { useGuideMarker } from '../../../lib/exerciseLoops';
import { useThumbUrl } from '../../../lib/exerciseThumbs';

const pv = redesignTokens;

/** The toolbar's four cells, in order (owner, 19 Dec 2026: "I don't think we need notes there" and "Why do we need swap there when there is more also"; the session
 * note and Swap exercise are rows of More). Exported so the tests pin the order and the ids. */
export const TOOLBAR_CELLS = Object.freeze([
  Object.freeze({ key: 'guide', title: 'Guide', icon: 'information-circle-outline', prop: 'onGuide', testID: 'volyume-tool-guide', a11y: 'Guide for this exercise' }),
  Object.freeze({ key: 'history', title: 'History', icon: 'time-outline', prop: 'onHistory', testID: 'volyume-tool-history', a11y: 'History of this exercise' }),
  Object.freeze({ key: 'records', title: 'Records', icon: 'medal-outline', prop: 'onRecords', testID: 'volyume-tool-records', a11y: 'Records for this exercise' }),
  Object.freeze({ key: 'more', title: 'More', icon: 'more', prop: 'onMore', testID: 'volyume-section-more', a11y: 'More actions for this exercise', hint: 'Swap exercise, warm-ups, filming a set, per side, superset, workout note, remove exercise and more' }),
]);

const TOOLS_PER_STACKED_ROW = 2;
// The drawn height of the one-line note row; Press grows its touch area to 48 from it.
const NOTE_LINE_HEIGHT = 28;
// A no-break space: an empty detail line that still takes one line of the detail role's height.
const EMPTY_LINE = '\u00A0';

// The Guide cell shows the exercise's own still in place of the "i", so the picture is on screen with no surface of its
// own; an exercise with no still (a custom one) keeps the glyph. The cell is the same size either way.
function GuideFace({ exercise, marked, testID, surface }) {
  const t = useTheme();
  const still = useThumbUrl(exercise, t.resolvedTheme === 'light' ? 'light' : 'dark');
  return (
    <View>
      {still
        ? <ExerciseThumb exercise={exercise} style={styles.guideStill} />
        : <Icon name={TOOLBAR_CELLS[0].icon} role="row" />}
      {marked ? <GuideMark testID={testID} surface={surface} onStill={!!still} /> : null}
    </View>
  );
}

// The not-opened-yet mark (D246; founder verdict 26 Dec 2026: a dot, not an outline): the app's one amber dot
// (AmberDot, also SetRow's PB mark) on the face's top-right corner, ringed in the panel's colour so it reads on the still.
// It is laid over the face, so nothing moves when it goes.
function GuideMark({ testID, surface, onStill }) {
  return (
    <View testID={testID} pointerEvents="none" style={[styles.markRing, onStill ? styles.markOnStill : null, { backgroundColor: surface }]}>
      <AmberDot />
    </View>
  );
}

function ToolCell({ cell, onPress, marked, surface, exercise }) {
  return (
    <Press
      testID={cell.testID}
      label={marked ? `${cell.a11y}. Not opened yet` : cell.a11y}
      accessibilityHint={cell.hint}
      onPress={onPress}
      disabled={!onPress}
      style={styles.tool}
    >
      {cell.key === 'guide'
        ? <GuideFace exercise={exercise} marked={marked} testID={`${cell.testID}-marker`} surface={surface} />
        : <Icon name={cell.icon} role="row" />}
      <Type role="detailSmall" numberOfLines={1} style={styles.toolLabel}>{cell.title}</Type>
    </Press>
  );
}

// A read-out, not a button: the toolbar's History and Records are the doors (one door each). Three lines, label, value
// and detail. Beside another cell (`paired`) a cell with no detail keeps the line empty at the same height, so the two
// cells' labels, values and details sit on three shared lines whichever cell has an estimate.
function StripCell({ label, value, detail, testID, accessibilityLabel, stacked, paired }) {
  return (
    <View
      accessible
      accessibilityLabel={accessibilityLabel}
      testID={testID}
      style={[styles.cell, stacked ? null : styles.cellHalf]}
    >
      <Type role="detailSmall" tone="muted" numberOfLines={1}>{label}</Type>
      <Type role="value" numberOfLines={2}>{value}</Type>
      {detail ? <Type role="detailSmall" tone="muted" testID={testID ? `${testID}-detail` : undefined}>{detail}</Type> : null}
      {!detail && paired ? <Type role="detailSmall" tone="muted" testID={testID ? `${testID}-detail-empty` : undefined}>{EMPTY_LINE}</Type> : null}
    </View>
  );
}

export default function ExerciseHeader({
  name, groupLabel = null, prescription = null, strip = null, skipped = false,
  onGuide, onHistory, onRecords, onMore, guideExercise = null, compact = false, note = null, onNote, thumb = false,
}) {
  const t = useTheme();
  const guideUnopened = useGuideMarker(guideExercise, false);
  // The strip and the toolbar both switch at the app's one large-text rule for a pair (1.3): four cells at 360 wide are
  // about 78 dp each, which holds "Records" in the small role until then; from there the toolbar is two rows of two,
  // each cell half the width, nothing clipped.
  const stacked = useStackAtLargeText();
  const toolsStacked = stacked;
  const best = strip?.best?.value ? strip.best : null;
  const recent = strip?.recent?.value ? strip.recent : null;
  const today = recent?.kind === 'today';
  // Side by side (not stacked, both cells there): the empty detail line holds the two cells to one height and one grid.
  const paired = !!(best && recent) && !stacked;
  const handlers = { onGuide, onHistory, onRecords, onMore };
  const rows = toolsStacked ? [TOOLBAR_CELLS.slice(0, TOOLS_PER_STACKED_ROW), TOOLBAR_CELLS.slice(TOOLS_PER_STACKED_ROW)] : [TOOLBAR_CELLS];

  return (
    <View testID="volyume-exercise-header">
      <View style={styles.nameLine}>
      {thumb && !compact ? <ExerciseThumb exercise={guideExercise} /> : null}
      <View style={styles.name} testID="volyume-section-name">
        <ClampedName name={name} role="pageTitle" lines={2} />
      </View>
      </View>
      {compact ? null : (<>
      {groupLabel ? <Type role="detail" tone="muted" style={styles.sub}>{groupLabel}</Type> : null}
      {skipped ? <Type role="detail" tone="muted" style={styles.sub}>Left out for time</Type> : null}
      {prescription ? <Type role="eyebrow" tone="muted" style={styles.sub} testID="volyume-prescription">{prescription}</Type> : null}
      {note ? (
        <Press
          label={`Exercise note: ${note}`}
          accessibilityHint="Opens the note to read, edit or remove"
          onPress={onNote}
          visual={NOTE_LINE_HEIGHT}
          style={styles.note}
          testID="volyume-exercise-note"
        >
          <Icon name="create-outline" role="inline" color={t.colors.textMuted} />
          <Type role="sub" tone="muted" numberOfLines={1} style={styles.noteText}>{note.replace(/\s+/g, ' ')}</Type>
        </Press>
      ) : null}

      <View style={[styles.toolbar, { backgroundColor: t.colors.surface }]} testID="volyume-action-bar">
        {rows.map((row, i) => (
          <View key={row[0].key} style={[styles.toolRow, i > 0 ? styles.toolRowNext : null]}>
            {row.map((cell) => (
              <ToolCell key={cell.key} cell={cell} onPress={handlers[cell.prop]} marked={guideUnopened && cell.key === 'guide'} surface={t.colors.surface} exercise={cell.key === 'guide' ? guideExercise : null} />
            ))}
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
              paired={paired}
            />
          ) : null}
          {best && recent ? <View style={stacked ? styles.dividerAcross : styles.dividerDown} /> : null}
          {recent ? (
            <StripCell
              label={today ? (recent.newBest ? 'Today · new best' : 'Today') : 'Last workout'}
              value={recent.value}
              detail={recent.detail}
              testID={today ? 'volyume-strip-today' : 'volyume-strip-best'}
              accessibilityLabel={today
                ? `Today, best set ${recent.value}${recent.detail ? `. ${recent.detail}` : ''}${recent.newBest ? '. New best' : ''}`
                : `Last workout, best set ${recent.value}${recent.detail ? `. ${recent.detail}` : ''}`}
              stacked={stacked}
              paired={paired}
            />
          ) : null}
        </View>
      ) : null}
      </>)}
    </View>
  );
}

const styles = StyleSheet.create({
  nameLine: { flexDirection: 'row', alignItems: 'center', columnGap: pv.space.md },
  name: { flex: 1, minWidth: 0 },
  sub: { marginTop: pv.space.xs },
  note: { flexDirection: 'row', alignItems: 'center', columnGap: pv.space.xs, minHeight: NOTE_LINE_HEIGHT, marginTop: pv.space.xs },
  noteText: { flex: 1, minWidth: 0 },
  // The toolbar is the same filled panel as the Best / Today strip under it: one width (the page's), one corner, one
  // fill, so the two panels and the set table share their left and right edges.
  toolbar: { marginTop: pv.space.md, borderRadius: pv.round.panel, paddingVertical: pv.space.xs, paddingHorizontal: pv.space.xs },
  toolRow: { flexDirection: 'row' },
  toolRowNext: { marginTop: pv.space.xs },
  // Four (or two) equal cells: flex 1 on a zero basis, so no label's length moves a neighbour.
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
  // A little larger than the glyph it stands for; the margin gives that back, so its label lines up with the others.
  guideStill: { width: 30, height: 30, marginVertical: -pv.space.xs },
  toolLabel: { textAlign: 'center' },
  // 8 dp of amber inside a 2 dp ring, centred just inside the face's top-right corner.
  markRing: { position: 'absolute', top: -pv.space.xs, right: -pv.space.xs, width: 12, height: 12, borderRadius: 6, alignItems: 'center', justifyContent: 'center' },
  // The still is drawn 4 dp above its box (guideStill's margin), so its corner is that much higher.
  markOnStill: { top: -(pv.space.xs * 2) },
  // Owner review on the phone, 19 Dec 2026 ("Alignment of best and last session is wrong"): two EXACTLY equal halves,
  // the divider on the panel's centre line on every exercise, and each cell three lines (label, value, detail), so the
  // labels, the values and the details share three lines and the panel agrees with the equal toolbar above it.
  strip: {
    flexDirection: 'row',
    alignItems: 'stretch',
    marginTop: pv.space.md,
    paddingVertical: pv.space.sm,
    // The app's one inner inset, 16 (design pass 2026-12-19, item 5), shared with the set table and the rest panel.
    paddingHorizontal: pv.space.lg,
    borderRadius: pv.round.panel,
  },
  stripStacked: { flexDirection: 'column', alignItems: 'stretch' },
  cell: { minHeight: 56, justifyContent: 'flex-start' },
  // Equal halves: flex 1 on a zero basis, so no label or value moves the divider. "Last session" (not "Last session · best
  // set", which wrapped at half width, LOC-1100) fits half of 360 with room; the full meaning is in the spoken label.
  // A single cell takes the whole width, its words on the left edge.
  cellHalf: { flex: 1, flexBasis: 0, minWidth: 0 },
  dividerDown: { width: 1, alignSelf: 'stretch', backgroundColor: pv.color.lineInPanel, marginHorizontal: pv.space.md },
  dividerAcross: { height: 1, backgroundColor: pv.color.lineInPanel, marginVertical: pv.space.xs },
});
