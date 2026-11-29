/**
 * The active workout logger (LOC-766): the core product action. One stateful
 * component draws every logger state and is also the tappable journey in the
 * preview: log a set -> rest timer -> a personal best -> finish -> the
 * summary. `step` seeds the state for a render; tapping moves it on.
 *
 * Steps: mid (logging, one set done), keyboard (the number bar above the
 * keyboard), rest (rest strip), pr (record moment), history (this exercise's
 * history), clip (a clip on a set), skip (skip or end early), finish (the
 * finish dialog, wording copied from ActiveWorkoutScreen.js), nothing (the
 * "Nothing logged yet" dialog, same file). Sample data only.
 *
 * The journey is one state machine over `W.JOURNEY` (LOC-768 round 2): the sets ticked here are
 * the sets the finish dialog counts, the summary shows and the share card is for. The top bar
 * (close, "Exercise 1 of 7", Finish) comes first and the exercise name sits under it. The rest
 * timer is pinned under the scrolling sets, so nothing above it moves when rest starts. A set
 * is a personal best only when it beats the best set; a tie is not one.
 */
import { useState } from 'react';
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { T, pv, Icon, Eyebrow, PrimaryButton, SecondaryButton, TextAction, SegmentBar, ClampedName, formatSet, formatSigned, joinSep } from '../kit';
import { Screen, SheetRows } from './parts';
import * as D from './data';
import * as W from '../sampleWorld';

/** The Last column is fixed, so "32 kg × 9" keeps one line on a 360 phone at normal text too (item 42); the two fields share what is left. */
const COLS = { set: 44, last: 80, check: 48 };
/** From this text scale up the set rows stack (the kit's 1.3 rule). */
const LARGE_TEXT = 1.3;

/**
 * An editable cell: an outlined field (the approved controls are clearly identifiable), a heavier ink
 * outline and a caret while it has focus (the keyboard is up for it).
 */
function Field({ value, label, focused }) {
  return (
    <View
      testID={focused ? 'field-focused' : 'field'}
      accessible
      accessibilityLabel={`${label}, ${value}`}
      accessibilityHint="Double tap to edit"
      style={[styles.field, styles.fieldBox, focused && styles.fieldFocused]}
    >
      <T role="valueSmall">{value}</T>
      {focused ? <View style={styles.caret} /> : null}
    </View>
  );
}

function SetRow({ n, last, kg, reps, done, active, focusKg, onCheck, clip, pb }) {
  const { fontScale } = useWindowDimensions();
  // At large text the reference figure ("32 kg × 9") cannot share the row with two fields and the tick: it
  // would break over three lines. It moves to its own line under the set number and keeps one line (item 42).
  const stacked = fontScale >= LARGE_TEXT;
  const lastCell = <T role="detail" tone="muted" testID="set-last" style={stacked ? styles.lastStacked : styles.last}>{last}</T>;
  return (
    <View>
      <View style={[styles.setRow, stacked && styles.setRowStacked, active && styles.setActive]}>
        <View style={styles.setLine}>
          <T role="valueSmall" style={{ width: COLS.set }}>{n}</T>
          {stacked ? null : lastCell}
          <Field value={kg} label={`Set ${n} kilograms`} focused={focusKg} />
          <Field value={reps} label={`Set ${n} reps`} />
          {clip ? <View style={styles.clipDot}><Icon name="camera" size={16} color={pv.color.muted} /></View> : null}
          <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: !!done }} accessibilityLabel={`Log set ${n}`} onPress={onCheck} hitSlop={pv.hit.slop(40)} style={[styles.check, done && styles.checkDone]}>
            {done ? <Icon name="check" size={20} color={pv.color.onInk} /> : null}
          </Pressable>
        </View>
        {stacked ? <View style={styles.lastLine}><T role="detail" tone="muted">Last</T>{lastCell}</View> : null}
      </View>
      {pb ? (
        <View style={styles.pbRow} testID="pr-indicator" accessible accessibilityLabel={`Set ${n} is a personal best`}>
          <View style={styles.pbDot} />
          <T role="detail">Personal best</T>
        </View>
      ) : null}
    </View>
  );
}

/** A stand-in for the phone's number keypad, drawn for the keyboard frame only (the real one is the system's). */
function KeypadSketch() {
  const rows = [['1', '2', '3'], ['4', '5', '6'], ['7', '8', '9'], ['.', '0', 'Delete']];
  return (
    <View style={styles.keypad} testID="keyboard-sketch" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {rows.map((r) => (
        <View key={r.join('')} style={styles.keypadRow}>
          {r.map((k) => <View key={k} style={styles.keypadKey}>{k === 'Delete' ? <Icon name="close" size={20} /> : <T role="value">{k}</T>}</View>)}
        </View>
      ))}
    </View>
  );
}

/** Sets ticked when a render starts at each step: the journey leaves 1 set after set 1, 3 after set 3 (and at Finish). */
const SETS_DONE_AT = { mid: 1, keyboard: 1, rest: 1, history: 1, skip: 1, clip: 1, pr: 3, finish: 3, nothing: 0 };

/** @param {{ step?: string, navigation?: any }} props */
export default function Logger({ step: initial = 'mid', navigation }) {
  const go = navigation ? (to) => navigation.navigate(to) : undefined;
  const { width, fontScale } = useWindowDimensions();
  const stackedRows = fontScale >= LARGE_TEXT;
  const side = pv.space.pageSide(width);
  const [step, setStep] = useState(initial);
  const [done, setDone] = useState(SETS_DONE_AT[initial] ?? 0);
  const ex = D.EXERCISES[0];
  // A set that is ticked shows what was logged; one still to do starts from the last session's set.
  const lastSets = W.INCLINE_HISTORY[0].sets;
  const sets = lastSets.map(([lastKg, lastReps], i) => {
    const logged = i < done ? W.JOURNEY.sets[i] : null;
    return { n: i + 1, last: formatSet(lastKg, lastReps), kg: String(logged ? logged.kg : lastKg), reps: String(logged ? logged.reps : lastReps), pb: !!logged && logged.personalBest };
  });
  const prLogged = sets.some((x) => x.pb);

  const log = (i) => {
    if (i + 1 > done) setDone(i + 1);
    setStep(W.JOURNEY.sets[i].personalBest ? 'pr' : 'rest');
  };

  const header = (
    <View style={styles.top}>
      <Pressable accessibilityRole="button" accessibilityLabel="Skip or end early" hitSlop={pv.hit.slop(44)} onPress={() => setStep('skip')} style={styles.topBtn}><Icon name="close" size={22} /></Pressable>
      <View style={styles.topMid}>
        <T role="detail" tone="muted">{`Exercise 1 of ${W.EXERCISE_COUNT}`}</T>
        <SegmentBar total={W.EXERCISE_COUNT} done={0} />
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel="Finish workout" onPress={() => setStep('finish')} style={styles.finish}><T role="action">Finish</T></Pressable>
    </View>
  );

  let sheet = null;
  let dialog = null;
  if (step === 'skip') {
    sheet = { title: 'Skip or end early', children: <SheetRows rows={[{ label: 'Skip this exercise', detail: `Move on to ${W.EXERCISES[1].name}.` }, { label: 'Finish workout now', detail: 'Save what you have logged.', onPress: () => setStep('finish') }]} /> };
  } else if (step === 'history') {
    sheet = { title: ex.name, children: <SheetRows rows={W.INCLINE_HISTORY.map((h) => ({ label: h.label, detail: h.detail }))} /> };
  } else if (step === 'finish') {
    // ActiveWorkoutScreen.js:5291, "You have logged N sets across M exercises."
    const exercises = done > 0 ? 1 : 0;
    dialog = { title: 'Finish workout?', text: `You have logged ${done} ${done === 1 ? 'set' : 'sets'} across ${exercises} ${exercises === 1 ? 'exercise' : 'exercises'}.`, actions: [{ label: 'Keep going', onPress: () => setStep('mid') }, { label: 'Finish workout', primary: true, onPress: () => finishNow() }] };
  } else if (step === 'nothing') {
    dialog = { title: 'Nothing logged yet', text: 'This workout has no sets logged, so there is nothing to save. You can keep going, or discard it.', actions: [{ label: 'Keep going', onPress: () => setStep('mid') }, { label: 'Discard workout', primary: true, onPress: () => setStep('mid') }] };
  }
  if (sheet) sheet.onClose = () => setStep('mid');
  const finishNow = () => { if (go) go('WorkoutSummary'); else setStep('mid'); };

  // Pinned under the sets: the rest timer, or the number bar and keypad while a field is being edited.
  let footer = null;
  if (step === 'rest') {
    footer = (
      <View style={[styles.rest, { marginHorizontal: side }]} testID="rest-strip">
        <View><T role="detail" tone="onInk">Rest</T><T role="big" tone="onInk">1:32</T></View>
        <View style={styles.restActions}>
          <Pressable accessibilityRole="button" accessibilityLabel="Add 15 seconds" style={styles.restBtn}><T role="action" tone="onInk">+15 s</T></Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Skip rest" onPress={() => setStep('mid')} style={styles.restBtn}><T role="action" tone="onInk">Skip</T></Pressable>
        </View>
      </View>
    );
  } else if (step === 'keyboard') {
    footer = (
      <View>
        <View style={[styles.keyBar, { paddingHorizontal: side }]} testID="keyboard-bar">
          {[formatSigned(-2.5), formatSigned(2.5), 'Same as last', 'Next'].map((k) => <View key={k} style={styles.key}><T role="action" style={styles.keyText}>{k}</T></View>)}
        </View>
        <KeypadSketch />
      </View>
    );
  }

  return (
    <Screen
      scroll
      sheet={sheet}
      dialog={dialog}
      footer={footer}
      toast={step === 'pr' ? `New personal best: ${W.JOURNEY.best.text}` : undefined}
      testID="logger"
    >
      <View style={styles.headerSlot}>{header}</View>
      <View testID="exercise-name"><ClampedName name={ex.name} role="pageTitle" lines={2} /></View>
      <View style={{ marginTop: 6 }}><Eyebrow>{joinSep(`${ex.sets} sets`, `${ex.target} reps`)}</Eyebrow></View>
      <View style={styles.record}>
        <T role="detail" tone="muted">Best set</T>
        <T role="label">{prLogged ? W.JOURNEY.best.text : ex.best}</T>
        <TextAction label="History" icon={null} onPress={() => setStep('history')} />
      </View>
      <View style={styles.head}>
        <T role="detailSmall" tone="muted" style={{ width: COLS.set }}>Set</T>
        {stackedRows ? null : <T role="detailSmall" tone="muted" style={styles.last}>Last</T>}
        <T role="detailSmall" tone="muted" style={[styles.field, styles.fieldHead]}>kg</T>
        <T role="detailSmall" tone="muted" style={[styles.field, styles.fieldHead]}>Reps</T>
        <View style={{ width: COLS.check }} />
      </View>
      {sets.map((x, i) => (
        <SetRow key={x.n} {...x} done={i < done} active={i === done} focusKg={step === 'keyboard' && i === done} onCheck={() => log(i)} clip={step === 'clip' && i === 0} />
      ))}
      <View style={styles.notesRow}>
        <T role="detail" tone="muted">Note</T>
        <T role="sub">Elbows slightly tucked. Slow on the way down.</T>
      </View>
      {step === 'clip' ? <View style={{ marginTop: 10 }}><SecondaryButton label="Record a clip for set 1" icon="camera" style={{ alignSelf: 'stretch' }} /></View> : null}
      <View style={{ marginTop: 16 }}>
        <PrimaryButton label="Next exercise" />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  headerSlot: { marginBottom: 8 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  topBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginLeft: -10 },
  topMid: { flex: 1 },
  finish: { minHeight: 44, minWidth: 56, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  rest: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, backgroundColor: pv.color.ink, borderRadius: pv.round.button, paddingVertical: 12, paddingHorizontal: 16, marginTop: 8, marginBottom: 12 },
  restActions: { flexDirection: 'row', gap: 8 },
  restBtn: { minHeight: 44, minWidth: 64, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: pv.color.onInk, borderRadius: pv.round.button, paddingHorizontal: 12 },
  record: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginTop: 6, marginBottom: 10 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 4, paddingBottom: 4 },
  last: { width: COLS.last, flexShrink: 0 },
  lastStacked: { flexShrink: 0 },
  field: { flex: 1, minWidth: 0 },
  fieldBox: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 2, borderWidth: 1, borderColor: pv.color.outline, borderRadius: pv.round.secondary, paddingHorizontal: 10, backgroundColor: pv.color.paper },
  fieldHead: { paddingHorizontal: 11 },
  fieldFocused: { borderWidth: 2, borderColor: pv.color.ink },
  caret: { width: 2, height: 20, backgroundColor: pv.color.ink },
  pbRow: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingLeft: COLS.set + 12, paddingBottom: 6 },
  pbDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: pv.color.amber },
  setRow: { minHeight: 56, paddingHorizontal: 4, borderTopWidth: 1, borderTopColor: pv.color.line },
  setRowStacked: { paddingBottom: 8 },
  setLine: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 56 },
  lastLine: { flexDirection: 'row', alignItems: 'baseline', gap: 6, paddingLeft: 0, flexWrap: 'wrap' },
  setActive: { backgroundColor: pv.color.surface, borderRadius: pv.round.secondary },
  check: { width: COLS.check, height: 40, borderRadius: pv.round.button, borderWidth: 1.5, borderColor: pv.color.outline, alignItems: 'center', justifyContent: 'center' },
  checkDone: { backgroundColor: pv.color.ink, borderColor: pv.color.ink },
  clipDot: { position: 'absolute', right: COLS.check + 12, top: 4 },
  notesRow: { marginTop: 14, backgroundColor: pv.color.surface, borderRadius: pv.round.panel, padding: 12 },
  // The number bar's keys size to their words and wrap to a second row only when the row is full, so a label such as "Same as last" never breaks inside its button (item 16).
  keyBar: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, paddingVertical: 8, backgroundColor: pv.color.paper },
  key: { flexGrow: 1, flexShrink: 0, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: pv.color.outline, borderRadius: pv.round.secondary, paddingHorizontal: 12 },
  keyText: { flexShrink: 0 },
  keypad: { backgroundColor: pv.color.surface, paddingHorizontal: 6, paddingTop: 6, paddingBottom: 14, gap: 6 },
  keypadRow: { flexDirection: 'row', gap: 6 },
  keypadKey: { flex: 1, minHeight: 48, alignItems: 'center', justifyContent: 'center', backgroundColor: pv.color.paper, borderRadius: pv.round.secondary },
});
