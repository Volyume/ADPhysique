/**
 * SetRow
 *
 * One set of the active exercise, drawn as the approved logger draws it
 * (LOC-863, piece 6 of LOC-855; src/preview/screens2a/Logger.js, tag
 * loc742-samples): the set number, the Last figure, two outlined fields and a
 * check box. The row is display plus callbacks: every number arrives formatted
 * or raw from the screen, and nothing here validates, logs or stores.
 *
 * Three states are told apart at a glance, by shape as well as colour, so none
 * of them depends on hue (F-188, F-189, F-422):
 *   logged       the whole row filled (F-202), a filled ink box with a white
 *                tick, values in ink
 *   next         the set you are on: the row sits on the surface tint inside an
 *                amber outline, its check is a box with a heavy amber outline
 *                and a muted tick
 *   pending      an empty box with the quiet outline (3:1 on white), not
 *                pressable, and fields with only a faint outline: nothing in
 *                the row looks ready to type into
 * A value the coach prescribed and the person has not touched (a rep range
 * such as "12-15", or a ghost number) is drawn in the muted ink; only a value
 * the person entered, or a logged one, is in ink. A prescribed range is never a
 * logged number: the check is the only thing that logs (piece 3's data rule).
 *
 * Props
 *   marker     'W' (warm-up), 'F' (a working set marked to failure), a drop, myo-reps, rest-pause
 *              or AMRAP letter, or the set number. Plain text like the numbers
 *              (F-209), never a badge
 *   last       { text, stale } | null. Last session's set at this position.
 *              `stale` marks one carried from an earlier session: a leading
 *              dot. Spoken in words (F-199)
 *   wells      { weight, reps, state, editingField, ghost }. state is 'logged',
 *              'next', 'pending' or 'editing' (the heavy ink outline). ghost
 *              true draws the values as prescribed
 *   kind       'weight_reps' (default), 'reps_only', 'duration' or 'distance'
 *   units      'kg' (default) or 'lb': the spoken unit of a weight (F-197) and
 *              of a distance (metres or yards)
 *   inputField { field, value, onChangeText, keyboardType, returnKeyType,
 *              inputAccessoryViewID, testID, onSubmitEditing } | null. While
 *              wells.state is 'editing', the well named by field is a
 *              TextInput on the phone's keyboard
 *   onLongPressRow  the whole row answers a 300 ms hold (a second route to the
 *              row's options, never the only one)
 *   holdOff    true while the keyboard is up: the row's hold is off
 *   checkLabel a string that replaces the check's spoken name
 *   busy       true while the screen is saving
 *   onLayout   passed to the row's root view
 *   check      'logged' | 'next' | 'pending'
 *   record     true marks the row a personal best. Owner review on the phone, 19 Dec
 *              2026 ("Personal best ... looks out of place and takes things out of
 *              alignment"): the marker sits IN the Last column, in place of last
 *              session's figure, as an amber dot and "PB", so the row keeps the height
 *              and the columns of every other row. In the stacked large-text layout
 *              (where the Last figure has left the row) it is the line under the row
 *              with the full words "Personal best"
 *   onPressRecord  makes the marker a 48 dp button, with a chevron, that opens Records
 *              at the record this row earned (LOC-960 D4, ruled onto the row in
 *              LOC-1070). Only a marked row takes it; other rows get no affordance
 *   clip       true marks a set with a filmed clip: a camera glyph on the row
 *   markerLabel a string that replaces the marker button's spoken name
 *   onPressLast    makes the Last cell a 48 dp button, "Open last session" (it shows that session; it never writes into the set)
 *   onPressMarker  makes the set number a button (every row's options sheet: the set type, add, remove or delete)
 *   rowActions     { onAdd, onDelete, deleteLabel } | undefined. The swipe's two actions as accessibility actions on the
 *                  set number ("Delete set", "Add set"), for a reader that cannot swipe
 *   opaque     true draws a pending row on the page colour: a row inside a swipe wrapper must hide the actions behind it
 *   onPressWell    called with 'weight' or 'reps'
 *   onCheck        called with no arguments
 *   testIDs        { row, marker, last, weight, reps, check }. The check of the
 *                  next row defaults to "volyume-btn-complete-set"
 *
 * At a text size of 1.3x and over the Last figure leaves the row and sits on its
 * own line under the set number (the kit's large-text rule), so no column is
 * cut at 360 wide and 2.0x text (F-192). Nothing on the row fit-scales.
 */
import { memo, useEffect, useRef, useState } from 'react';
import { Keyboard, Platform, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import TextInput from '../../TextInput';
import Type from '../../Type';
import Icon from '../../Icon';
import Press from '../../Press';
import { redesignTokens } from '../../../styles/theme';
import { designRole } from '../../../styles/designRole';
import { formatSeconds } from '../../../lib/workoutHelpers';
import { touchOf } from '../../../lib/setTickGuard';
import { getWellbeingMode, isCalm } from '../../../lib/wellbeing';
import useTheme from '../../../hooks/useTheme';
import { samePropValues } from './memoLatest';
import TickSettle from './TickSettle';

const pv = redesignTokens;
const INPUT_ROLE = designRole('valueSmall', pv.color.ink);

// The grid: set 32, Last 68, check 48, the two fields share what is left with
// an 8 dp gap between every column. SetTable lays its column labels on the same
// widths. Owner review, 19 Dec 2026 (one inner edge), moved from 12 to the app's 16 in the design pass
// of the same day (item 5): the row is inset by the panels' own 16 dp (ROW_INSET), so the set numbers start where the Best label and the rest
// panel's clock start and the check box ends where the panels' words end. The set and
// Last columns give up room for the inset: at 360 wide the inner row is 296, less 32 + 68 + 48 and
// three 8 dp gaps, is 124 for two fields and their 8 dp gap, so each field is 58 dp, the minimum. "· 102.5 × 15" is 62 dp in the detail role, the PB
// marker (dot, "PB", chevron) 49, "W" and "10" 15 in the set number's role.
export const SET_COLUMNS = Object.freeze({ marker: 32, last: 68, check: 48 });
/** The row's (and the column labels') side inset: the panels' inner inset. */
export const ROW_INSET = pv.space.lg;
/** From 1.3x text the Last column has left the row, and the set column takes 48 of the room it gave back, so the
 *  "Set" label (39 dp at 2.0x) and a two-digit set number at 2.0x are never cut. */
export const MARKER_STACKED = 48;
/** From this text scale up the rows stack (the kit's 1.3 rule). */
export const LARGE_TEXT = 1.3;

const FIELD_HEIGHT = 44;
// The check box beside the two fields is their height and their corner (whole-screen review, 19 Dec 2026: a 40 dp box
// with a 10 dp corner beside 44 dp fields with an 8 dp corner sat 2 dp in from their top and bottom edges).
const CHECK_HEIGHT = FIELD_HEIGHT;
const FIELD_HIT_SLOP = { top: 2, bottom: 2, left: 4, right: 4 };
const LONG_PRESS_MS = 300;
// How long a new record names what it beat before it is only the mark.
const BEATS_HOLD_MS = 5000;
const LONG_PRESS_HINT = 'Hold for more options';
const MIDDLE_DOT = '·';
const COMPLETE_SET_TEST_ID = 'volyume-btn-complete-set';

// The marker letters: the screen stamps a letter for every set type but a
// working set, which carries its number.
const MARKER_NAMES = Object.freeze({
  W: 'warm-up', F: 'set to failure', D: 'drop set', M: 'myo-reps set', R: 'rest-pause set', A: 'AMRAP set',
});
function markerName(marker) {
  return MARKER_NAMES[marker] ?? `set ${marker}`;
}

function capitalise(text) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function wellText(value) {
  return value == null || value === '' ? '' : String(value);
}

function isEmpty(value) {
  return value == null || value === '';
}

function defaultCheckLabel(check, marker) {
  const name = markerName(marker);
  if (check === 'next') return `Log ${name}`;
  if (check === 'logged') return `${capitalise(name)} logged`;
  return `${capitalise(name)} not logged yet`;
}

// Seconds as m:ss; an empty or non-positive value is an empty well, never 0:00.
function timeText(value) {
  if (isEmpty(value)) return '';
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return '';
  return formatSeconds(n);
}

function countWord(n, one, many) {
  return `${n} ${Number(n) === 1 ? one : many}`;
}

// "1 minute 30 seconds", "2 minutes", "45 seconds".
function spokenTime(value) {
  if (timeText(value) === '') return '';
  const whole = Math.floor(Number(value));
  const mm = Math.floor(whole / 60);
  const ss = whole % 60;
  const parts = [];
  if (mm > 0) parts.push(countWord(mm, 'minute', 'minutes'));
  if (ss > 0) parts.push(countWord(ss, 'second', 'seconds'));
  return parts.join(' ');
}

function isPounds(units) {
  return units === 'lb' || units === 'lbs';
}

/** "72.5 kilograms", "1 pound": a weight as a screen reader should say it (F-197). */
export function spokenWeight(value, units) {
  if (isEmpty(value)) return '';
  const n = Number(value);
  const [one, many] = isPounds(units) ? ['pound', 'pounds'] : ['kilogram', 'kilograms'];
  return `${value} ${n === 1 ? one : many}`;
}

function spokenDistance(value, units) {
  if (isEmpty(value)) return '';
  const n = Number(value);
  const word = units === 'kg' ? ['metre', 'metres'] : ['yard', 'yards'];
  return `${value} ${n === 1 ? word[0] : word[1]}`;
}

/**
 * The Last figure in words (F-199): "72.5 × 8" is read as "72.5 kilograms for 8
 * reps", never as a multiplication sign. Any other shape keeps its words and
 * loses the sign.
 */
export function spokenLast(text, kind = 'weight_reps', units = 'kg') {
  const m = /^\s*(.*?)\s*[x×]\s*(.*?)\s*$/.exec(String(text));
  if (!m) return String(text);
  const [, left, right] = m;
  if (kind === 'weight_reps' || kind === 'weighted_bodyweight') {
    const bare = left.replace(/\s*(kg|lb|lbs)$/i, '');
    return `${spokenWeight(bare, units)} for ${countWord(right, 'rep', 'reps')}`;
  }
  return `${left} by ${right}`;
}

// The wells each kind renders, in order: the field key (what onPressWell and
// the store call it), the spoken name, and how the value reads on screen and
// aloud. weight_reps is the default, and weighted_bodyweight shares it.
function wellsFor(kind, units) {
  if (kind === 'reps_only') {
    return [{ field: 'reps', word: 'reps', text: wellText, spoken: wellText }];
  }
  if (kind === 'duration') {
    return [{ field: 'reps', word: 'time', text: timeText, spoken: spokenTime }];
  }
  if (kind === 'distance') {
    return [
      { field: 'weight', word: 'distance', text: wellText, spoken: (v) => spokenDistance(v, units) },
      { field: 'reps', word: 'time', text: timeText, spoken: spokenTime },
    ];
  }
  return [
    { field: 'weight', word: 'weight', text: wellText, spoken: (v) => spokenWeight(v, units) },
    { field: 'reps', word: 'reps', text: wellText, spoken: wellText },
  ];
}

function MarkerCell({ marker, onPress, testID, hint, label, rowActions, stacked }) {
  const text = <Type role="valueSmall" numberOfLines={1}>{String(marker)}</Type>;
  const col = [styles.markerCol, stacked ? styles.markerColStacked : null];
  if (!onPress) {
    if (hint) {
      // Not a button, but it still has to say the row answers a hold.
      return (
        <View style={col} testID={testID} accessible accessibilityLabel={capitalise(markerName(marker))} accessibilityHint={hint}>
          {text}
        </View>
      );
    }
    return <View style={col} testID={testID}>{text}</View>;
  }
  return (
    <Press
      testID={testID}
      style={[...col, styles.markerPress]}
      onPress={onPress}
      visual={24}
      label={label || `Set type for ${markerName(marker)}`}
      accessibilityHint={hint}
      accessibilityActions={rowActions ? [{ name: 'delete', label: rowActions.deleteLabel || 'Delete set' }, { name: 'add', label: 'Add set' }] : undefined}
      onAccessibilityAction={rowActions ? (e) => {
        const action = e?.nativeEvent?.actionName;
        if (action === 'delete') rowActions.onDelete?.();
        else if (action === 'add') rowActions.onAdd?.();
      } : undefined}
    >
      {text}
    </Press>
  );
}

function LastCell({ last, onPress, fills, testID, kind, units, stacked }) {
  if (!last || !last.text) {
    return stacked ? null : <View style={styles.lastCol} testID={testID} />;
  }
  // Not a figure from last time but what this row is waiting for ("Other side"): plain words, in ink.
  if (last.note) {
    return (
      <View style={stacked ? styles.lastLine : styles.lastCol} testID={testID}>
        <Type role="detail" numberOfLines={2}>{last.text}</Type>
      </View>
    );
  }
  const text = last.stale ? `${MIDDLE_DOT} ${last.text}` : last.text;
  const spoken = spokenLast(last.text, kind, units);
  // A pressable value is drawn underlined (the owner's design, page 02): the underline is the only mark that says it
  // can be tapped. On the set you are on it fills both boxes with those numbers (`fills`, 24 Dec 2026); on every other row
  // it opens that session and never writes into the set (LOC-960, D4).
  const content = (
    <Type role="detail" tone="muted" numberOfLines={2} style={onPress ? styles.lastLink : undefined}>
      {text}
    </Type>
  );
  const box = stacked ? styles.lastLine : styles.lastCol;
  if (!onPress) {
    return <View style={box} testID={testID} accessible accessibilityLabel={`Last time, ${spoken}${last.stale ? ', from an earlier workout' : ''}`}>{content}</View>;
  }
  return (
    <Press
      testID={testID}
      style={[box, styles.lastPress]}
      onPress={onPress}
      label={fills ? 'Use last time\'s numbers' : "Open last workout"}
      accessibilityHint={fills ? 'Fills this set. It does not log it.' : 'Shows that workout. It does not change this set.'}
      accessibilityValue={{ text: last.stale ? `${spoken}, from an earlier workout` : spoken }}
    >
      {content}
    </Press>
  );
}

// The personal best marker in the Last column: an amber dot and "PB" (and the chevron when it opens Records), in the
// column's own width and height, so the record row lines up with every other row. For the first few seconds the same cell
// adds what the set beat ("PB, was" over "60 kg"), then goes back to the mark by itself: nothing moves or is covered.
function RecordCell({ name, onPress, beats, earnedAt, ahead = false }) {
  const [telling, setTelling] = useState(false);
  useEffect(() => {
    if (!beats || !earnedAt) return undefined;
    const left = earnedAt + BEATS_HOLD_MS - Date.now();
    if (left <= 0) return undefined;
    let live = true;
    let timer = null;
    // Calm mode fails closed: a failed read keeps the plain mark.
    getWellbeingMode().then((m) => {
      if (!live || isCalm(m)) return;
      setTelling(true);
      timer = setTimeout(() => setTelling(false), left);
    }).catch(() => {});
    return () => { live = false; clearTimeout(timer); setTelling(false); };
  }, [beats, earnedAt]);
  const face = telling ? (
    <View style={styles.pbBeats} testID="volyume-record-beats">
      <View style={styles.pbCell}>
        <View style={styles.pbDot} />
        <Type role="detail" numberOfLines={1}>PB, was</Type>
      </View>
      <Type role="detail" numberOfLines={1}>{beats}</Type>
    </View>
  ) : (
    <>
      <View style={styles.pbDot} />
      <Type role="detail" numberOfLines={1}>PB</Type>
      {onPress ? <Icon name="chevron" role="inline" /> : null}
    </>
  );
  if (!onPress) {
    return (
      <View style={[styles.lastCol, styles.pbCell]} testID={ahead ? 'volyume-record-ahead' : 'volyume-record-flag'} accessible accessibilityLabel={ahead ? `${name} would be a personal best` : `${name} is a personal best`}>
        {face}
      </View>
    );
  }
  return (
    <Press
      testID="volyume-record-flag"
      style={[styles.lastCol, styles.pbCell, styles.lastPress]}
      onPress={onPress}
      label={`${name}, personal best, open records`}
    >
      {face}
    </Press>
  );
}

// When a newly opened field checks that its keyboard really came up (Android).
const KEYBOARD_RETRY_MS = [150, 400, 700];

function WellCell({ field, word, text, spoken, isEditingThis, prescribed, input, onPressWell, testID, name, unitWord, unlikely, quiet }) {
  const t = useTheme();
  const onPress = onPressWell ? () => onPressWell(field) : undefined;
  // Focus through the input's own focus method, not autoFocus: on the new
  // architecture autoFocus makes the field first responder directly and never
  // applies selectTextOnFocus (2026-10-09 audit E1).
  const inputRef = useRef(null);
  const hasInput = !!input;
  useEffect(() => {
    if (!hasInput) return;
    const el = inputRef.current;
    if (!el || typeof el.focus !== 'function') return undefined;
    el.focus();
    if (Platform.OS !== 'android') return undefined;
    // Android can leave the new field focused with no keyboard: the box that
    // held the keyboard unmounts as this one mounts (Next), or a dialog is
    // still closing over the screen (its OK). focus() on a focused field does
    // nothing, so ask again with a blur first while no keyboard is up.
    const retries = KEYBOARD_RETRY_MS.map((ms) => setTimeout(() => {
      if (Keyboard.isVisible?.()) return;
      el.blur?.();
      el.focus();
    }, ms));
    return () => retries.forEach(clearTimeout);
  }, [hasInput]);
  const label = `${name} ${word}`;
  // Slice T (2026-12-18): every box of every row is the SAME box. Both columns share the row equally (flex 1, basis 0), the
  // padding is one value, and no state, range or text length changes a box's width: "8-12" and "102.5" are drawn in it
  // on one line, never by growing it. The focused box keeps its outer size (the heavier border takes 1 dp of padding back).
  // A number far outside what the person has done on this lift: the box's own outline in the warning colour, at the focused
  // box's weight, so it is said by weight as well as by colour and nothing moves.
  const box = [styles.field, quiet ? styles.fieldQuiet : null, isEditingThis || unlikely ? styles.fieldFocused : null, unlikely ? { borderColor: t.colors.warning } : null];
  const unlikelyWords = unlikely ? ', much more than usual' : '';
  if (input) {
    // The well itself is the field: a plain View, not a button, so the field is
    // its own element for a screen reader. The field fills the whole box and
    // keeps the box's reach (a touch at its edge must not rest 300 ms on the row).
    return (
      <View style={box}>
        <TextInput
          ref={inputRef}
          idleDismiss={false /* the logger runs its own 5 second clock, which also counts the steppers */}
          testID={input.testID}
          hitSlop={FIELD_HIT_SLOP}
          style={[INPUT_ROLE.style, styles.fieldInput]}
          value={input.value == null ? '' : String(input.value)}
          onChangeText={input.onChangeText}
          keyboardType={input.keyboardType}
          returnKeyType={input.returnKeyType}
          inputAccessoryViewID={input.inputAccessoryViewID}
          onSubmitEditing={input.onSubmitEditing}
          selectTextOnFocus
          submitBehavior="submit"
          accessibilityLabel={`${field === 'weight' && word !== 'distance' ? `${label}, in ${unitWord}` : label}${unlikelyWords}`}
          maxFontSizeMultiplier={INPUT_ROLE.maxFontSizeMultiplier}
        />
      </View>
    );
  }
  return (
    <Press
      testID={testID}
      style={box}
      onPress={onPress}
      disabled={!onPress}
      visual={FIELD_HEIGHT}
      label={label}
      accessibilityValue={{ text: text === '' ? 'empty' : `${spoken}${unlikelyWords}${prescribed ? ', prescribed, not logged' : ''}` }}
      accessibilityState={{ selected: isEditingThis, disabled: !onPress }}
    >
      {/* Slice T4: a planned number is the muted colour at the regular weight; one the lifter entered or logged is full ink at
          the stronger weight. Two differences, so they are never a shade apart. */}
      <Type role={prescribed ? 'body' : 'valueSmall'} tone={prescribed ? 'muted' : 'ink'} numberOfLines={1} style={prescribed ? styles.plannedFigure : undefined}>{text}</Type>
    </Press>
  );
}

// Only a tick logged on this screen is wrapped: a row drawn already logged carries no animation at all.
const settling = (fresh, glyph) => (fresh ? <TickSettle>{glyph}</TickSettle> : glyph);

function CheckButton({ check, onCheck, refuseCheck, testID, label, busy, onMore }) {
  const onPress = onCheck ? (e) => { if (!refuseCheck?.(touchOf(e))) onCheck(); } : undefined;
  const logged = check === 'logged';
  const next = check === 'next';
  // The tick settles only when this box turns logged while it is on screen, never when a logged row is first drawn.
  const seen = useRef({ check, fresh: false });
  if (seen.current.check !== check) seen.current = { check, fresh: logged };
  const disabled = !onPress || !!busy;
  // A screen reader cannot hold a row, so the row's overflow is also an
  // accessibility action on the check (the one control every row has).
  const actions = onMore ? [{ name: 'longpress', label: 'More options' }] : undefined;
  return (
    <Press
      testID={testID}
      style={styles.checkCol}
      onPress={disabled ? undefined : onPress}
      disabled={disabled && !onMore}
      visual={CHECK_HEIGHT}
      label={label}
      accessibilityHint={onMore ? LONG_PRESS_HINT : undefined}
      accessibilityState={{ disabled, busy: !!busy }}
      accessibilityActions={actions}
      onAccessibilityAction={onMore ? (e) => { if (e?.nativeEvent?.actionName === 'longpress') onMore(); } : undefined}
    >
      {/* The check box: a filled ink box with a tick once logged, a heavy amber
          outline while it is the set you are on, the quiet outline while it is
          still to come. Shape and weight differ, so greyscale still tells them
          apart (F-188, F-189). */}
      {/* Slice T2: the box always holds a tick, so it says what it is for. Not yet done: a thin muted tick (a touch stronger
          on the set you are on); done: the box filled, with a bold tick. Fill plus weight, never a shade. */}
      <View style={[styles.check, logged ? styles.checkDone : next ? styles.checkNext : styles.checkPending]}>
        {logged
          ? settling(seen.current.fresh, <Ionicons name="checkmark" size={pv.iconRole.control} color={pv.color.onDone} />)
          : <Icon name="check" role="control" color={next ? pv.color.muted : pv.color.outline} />}
      </View>
    </Press>
  );
}

// A tick changes two rows' check boxes and little else, so each cell draws again only when what it shows has changed.
const Marker = memo(MarkerCell, samePropValues);
const Last = memo(LastCell, samePropValues);
const Well = memo(WellCell, samePropValues);
const Check = memo(CheckButton, samePropValues);

export default function SetRow({
  marker,
  last,
  wells,
  check = 'pending',
  blockEdge,
  record = false,
  wouldRecord = false, // the numbers in this row, put in by the person, would be a record once ticked
  onPressRecord,
  recordBeats = null, // what the record beat ("8 reps"), shown in the record cell for its first seconds
  recordAt = null,
  clip = false,
  onPressLast,
  lastFills = false, // a tap on Last fills this set's boxes (the set you are on)
  onPressMarker,
  rowActions,
  opaque = false,
  onPressWell,
  onCheck,
  refuseCheck, // (touch) => true when this touch must not act (a repeat of the one that logged)
  onLongPressRow,
  checkLabel,
  markerLabel,
  busy = false,
  onLayout,
  kind = 'weight_reps',
  units = 'kg',
  inputField = null,
  holdOff = false,
  testIDs,
  weightWord = 'weight', // 'assistance' on an assisted machine, where the figure is the help
}) {
  const { fontScale } = useWindowDimensions();
  const stacked = fontScale >= LARGE_TEXT;
  const ids = testIDs || {};
  const w = wells || {};
  const wellState = w.state || 'pending';
  const name = capitalise(markerName(marker));
  const unitWord = isPounds(units) ? 'pounds' : 'kilograms';
  const ahead = wouldRecord && !record && check === 'next';

  const specs = wellsFor(kind, units);
  const editingInput = wellState === 'editing' && inputField ? inputField : null;
  const body = (
    <>
      <View style={styles.line}>
        <Marker
          marker={marker}
          onPress={onPressMarker}
          testID={ids.marker}
          label={markerLabel}
          rowActions={rowActions}
          hint={onLongPressRow && !onPressMarker ? LONG_PRESS_HINT : undefined}
          stacked={stacked}
        />
        {stacked ? null : ahead
          ? <RecordCell name={name} ahead />
          : record
          ? <RecordCell name={name} onPress={onPressRecord} beats={recordBeats} earnedAt={recordAt} />
          : <Last last={last} onPress={onPressLast} fills={lastFills} testID={ids.last} kind={kind} units={units} stacked={false} />}
        <View style={styles.wells}>
          {specs.map((spec) => {
            const value = w[spec.field];
            return (
              <Well
                quiet={wellState === 'pending'}
                key={spec.field}
                field={spec.field}
                word={spec.word === 'weight' ? weightWord : spec.word}
                text={spec.text(value)}
                spoken={spec.spoken(value)}
                isEditingThis={wellState === 'editing' && w.editingField === spec.field}
                prescribed={wellState === 'pending' || (!!w.ghost && wellState !== 'editing')}
                input={editingInput && editingInput.field === spec.field ? editingInput : null}
                onPressWell={onPressWell}
                testID={spec.field === 'weight' ? ids.weight : ids.reps}
                name={name}
                unitWord={unitWord}
                unlikely={spec.field === 'weight' ? !!w.unlikelyWeight : !!w.unlikelyReps}
              />
            );
          })}
        </View>
        {clip ? (
          <View style={styles.clipDot} testID="volyume-set-clip" accessible accessibilityLabel="Filmed">
            <Icon name="camera" role="inline" color={pv.color.muted} />
          </View>
        ) : null}
        <Check
          check={check}
          onCheck={onCheck}
          refuseCheck={refuseCheck}
          testID={ids.check ?? (check === 'next' ? COMPLETE_SET_TEST_ID : undefined)}
          label={checkLabel || defaultCheckLabel(check, marker)}
          busy={busy}
          onMore={onLongPressRow}
        />
      </View>
      {stacked && last && last.text ? (
        <View style={styles.lastLineWrap}>
          <Type role="detail" tone="muted">Last</Type>
          <Last last={last} onPress={onPressLast} fills={lastFills} testID={ids.last} kind={kind} units={units} stacked />
        </View>
      ) : null}
      {/* Stacked (large text) only: the Last figure has left the row, so the marker is the line under it, in full words. */}
      {stacked && record && onPressRecord ? (
        <Press
          testID="volyume-record-flag"
          style={[styles.pbRow, styles.pbPress]}
          onPress={onPressRecord}
          visual={44}
          label={`${name}, personal best, open records`}
        >
          <View style={styles.pbDot} />
          <Type role="detail">Personal best</Type>
          {/* The row opens Records, so it says so: the chevron every tappable row uses (LOC-1100, owner: a clear
              distinction between interactive and non-interactive). The plain row below has none. */}
          <Icon name="chevron" role="inline" />
        </Press>
      ) : stacked && (record || ahead) ? (
        <View style={styles.pbRow} testID={ahead ? 'volyume-record-ahead' : 'volyume-record-flag'} accessible accessibilityLabel={ahead ? `${name} would be a personal best` : `${name} is a personal best`}>
          <View style={styles.pbDot} />
          <Type role="detail">Personal best</Type>
        </View>
      ) : null}
      {check === 'next' ? <View pointerEvents="none" style={[styles.liveOutline, styles[`live_${blockEdge || 'single'}`]]} testID="volyume-live-outline" /> : null}
    </>
  );

  const rowStyle = [
    styles.row,
    check === 'next' ? styles.rowActive : null,
    check === 'logged' ? styles.rowDone : null,
    opaque && check === 'pending' ? styles.rowOpaque : null,
    // One block: the outer corners only, a hairline between the rows inside it.
    blockEdge ? styles[`edge_${blockEdge}`] : null,
  ];
  if (onLongPressRow) {
    // The hold lives on the container with no onPress of its own, so the
    // children keep their plain presses. A Pressable claims every touch on it,
    // so while the keyboard is up it is disabled (holdOff): a tap on the row's
    // blank space then puts the keyboard away. It stays mounted either way, so
    // the field being typed into is never remounted.
    return (
      <Pressable
        testID={ids.row}
        style={rowStyle}
        onLayout={onLayout}
        onLongPress={() => onLongPressRow()}
        delayLongPress={LONG_PRESS_MS}
        disabled={!!holdOff}
        accessible={false}
      >
        {body}
      </Pressable>
    );
  }
  return (
    <View testID={ids.row} style={rowStyle} onLayout={onLayout}>
      {body}
    </View>
  );
}

// B5: the table hands every row stable props, so a row re-renders only when a value it shows changes. (The default export
// stays the plain function; SetTable draws this memoised one.)
export const MemoSetRow = memo(SetRow);

const styles = StyleSheet.create({
  // A row of the table: a hairline above it, the active one on the surface tint.
  row: {
    minHeight: 56,
    justifyContent: 'center',
    borderTopWidth: 1,
    borderTopColor: pv.color.rule,
    paddingHorizontal: ROW_INSET,
  },
  // A pending row inside a swipe wrapper: the page colour, so the actions behind it stay hidden until it slides.
  rowOpaque: { backgroundColor: pv.color.paper },
  rowActive: { backgroundColor: pv.color.surface, borderTopColor: pv.color.surface },
  // F-202: a finished set colours the whole row, so completion reads at arm's
  // length and not only from the tick. The hairline tone is the fill (darker
  // than the next row's surface tint, so the two never read alike); ink and the
  // muted ink both clear 4.5:1 on it, and the tick and the spoken state stay.
  rowDone: { backgroundColor: pv.color.line, borderTopColor: pv.color.line },
  // The block's corners: a single row rounds all four, the first its top, the last its bottom, a middle none. A row
  // below another marked row keeps a quiet hairline on top instead of the fill colour.
  edge_single: { borderRadius: pv.round.secondary },
  edge_first: { borderTopLeftRadius: pv.round.secondary, borderTopRightRadius: pv.round.secondary },
  edge_middle: { borderTopColor: pv.color.lineInPanel },
  edge_last: { borderBottomLeftRadius: pv.round.secondary, borderBottomRightRadius: pv.round.secondary, borderTopColor: pv.color.lineInPanel },
  line: { flexDirection: 'row', alignItems: 'center', gap: pv.space.sm, minHeight: 56 },
  markerCol: { width: SET_COLUMNS.marker, alignItems: 'flex-start', justifyContent: 'center' },
  markerColStacked: { width: MARKER_STACKED },
  markerPress: { minHeight: 48 },
  lastCol: { width: SET_COLUMNS.last, justifyContent: 'center' },
  lastLineWrap: { flexDirection: 'row', alignItems: 'baseline', gap: pv.space.sm, flexWrap: 'wrap', paddingBottom: pv.space.sm },
  lastLine: { flexShrink: 1 },
  lastPress: { minHeight: 48 },
  lastLink: { textDecorationLine: 'underline', textDecorationColor: redesignTokens.color.amber },
  wells: { flex: 1, minWidth: 0, flexDirection: 'row', gap: pv.space.sm },
  // An editable cell: an outlined field, the control outline that clears 3:1.
  // sweep-allow container-border: a number field's outline is the control outline (3:1), design system rule 9
  field: {
    flex: 1,
    minWidth: 0,
    minHeight: FIELD_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
    paddingHorizontal: pv.space.sm,
    borderWidth: 1,
    borderColor: pv.color.outline,
    borderRadius: pv.round.secondary,
    backgroundColor: pv.color.paper,
  },
  // A set still to come: no lit field, so only the live set reads as the one to type into. The box keeps its size.
  fieldQuiet: { borderColor: pv.color.outlineQuiet, backgroundColor: 'transparent' },
  // The live set's outline, over the whole row and out of its layout, so nothing moves when it goes to the next set.
  // sweep-allow container-border: the one lit row of the logger, the tick box's own accent (3:1 in both themes)
  liveOutline: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderWidth: 2, borderColor: pv.color.amberGraphic },
  live_single: { borderRadius: pv.round.secondary },
  live_first: { borderTopLeftRadius: pv.round.secondary, borderTopRightRadius: pv.round.secondary },
  live_middle: {},
  live_last: { borderBottomLeftRadius: pv.round.secondary, borderBottomRightRadius: pv.round.secondary },
  // The field being typed into: a heavier ink outline (the keypad is up for it).
  fieldFocused: {
    paddingHorizontal: pv.space.sm - 1,
    // The focus outline of the field, heavier than the quiet one (design system rule 9).
    borderWidth: 2,
    borderColor: pv.color.ink,
  },
  fieldInput: { flex: 1, alignSelf: 'stretch', minWidth: 0, padding: 0, textAlign: 'left', textAlignVertical: 'center' },
  check: {
    width: SET_COLUMNS.check,
    height: CHECK_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: pv.round.secondary,
    backgroundColor: pv.color.paper,
  },
  // Owner order 19 Dec 2026 (one tick system): the three boxes share one size, one corner and one glyph size, and differ
  // only in fill, stroke and ink. The done box carries the same 2 dp stroke as the active one, in its own fill, so no
  // state moves the tick by a pixel.
  checkDone: { backgroundColor: pv.color.doneFill, borderWidth: 2, borderColor: pv.color.doneFill },
  // The outstanding set's check box outline clears 3:1 (F-188).
  checkPending: { borderWidth: 1.5, borderColor: pv.color.outline },
  // The active set's check box outline: heavier than the pending one (F-189) and, by the owner's order of 24 Dec 2026, in
  // the accent, so the set you are on is the one lit box. `amberGraphic` is the amber of the progress bar on dark and
  // its 3:1 shade on light, where the bright amber is 1.9:1.
  checkNext: { borderWidth: 2, borderColor: pv.color.amberGraphic },
  checkCol: { width: SET_COLUMNS.check, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  // Out of the row's flow, so a filmed set's row keeps the same columns as every other row.
  clipDot: { position: 'absolute', top: 2, right: SET_COLUMNS.check, alignItems: 'center', justifyContent: 'center' },
  plannedFigure: { fontVariant: ['tabular-nums'] },
  // On the row's inner edge, as the "Last" line above it is, so the two lines under a row start at one x.
  pbRow: { flexDirection: 'row', alignItems: 'center', gap: pv.space.sm, paddingBottom: pv.space.sm },
  pbPress: { minHeight: 44 },
  pbDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: pv.color.amber },
  pbBeats: { justifyContent: 'center' },
  pbCell: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-start', gap: pv.space.xs },
});
