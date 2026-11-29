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
 */
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { T, pv, Icon, Eyebrow, PrimaryButton, SecondaryButton, TextAction, SegmentBar, formatSet, formatSigned, joinSep } from '../kit';
import { Screen, SheetRows } from './parts';
import * as D from './data';
import * as W from '../sampleWorld';

const COLS = { set: 44, check: 48 };

function SetRow({ n, last, kg, reps, done, active, onCheck, clip }) {
  return (
    <View style={[styles.setRow, active && styles.setActive]}>
      <T role="valueSmall" style={{ width: COLS.set }}>{n}</T>
      <T role="detail" tone="muted" style={styles.last}>{last}</T>
      <View style={styles.field}><T role="valueSmall">{kg}</T></View>
      <View style={styles.field}><T role="valueSmall">{reps}</T></View>
      {clip ? <View style={styles.clipDot}><Icon name="camera" size={16} color={pv.color.muted} /></View> : null}
      <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: !!done }} accessibilityLabel={`Log set ${n}`} onPress={onCheck} hitSlop={pv.hit.slop(40)} style={[styles.check, done && styles.checkDone]}>
        {done ? <Icon name="check" size={20} color={pv.color.onInk} /> : null}
      </Pressable>
    </View>
  );
}

/** @param {{ step?: string, navigation?: any }} props */
export default function Logger({ step: initial = 'mid', navigation }) {
  const go = navigation ? (to) => navigation.navigate(to) : undefined;
  const [step, setStep] = useState(initial);
  const [done, setDone] = useState(initial === 'mid' || initial === 'keyboard' || initial === 'rest' || initial === 'pr' ? 1 : 0);
  const ex = D.EXERCISES[0];
  // Each set starts from the last session's set; the record moment lifts the third to the best set.
  const lastSets = W.INCLINE_HISTORY[0].sets;
  const sets = lastSets.map(([lastKg, lastReps], i) => {
    const record = step === 'pr' && i === lastSets.length - 1;
    const [kg, reps] = record ? W.INCLINE.best : [lastKg, lastReps];
    return { n: i + 1, last: formatSet(lastKg, lastReps), kg: String(kg), reps: String(reps) };
  });
  const doneCount = step === 'pr' ? 3 : (step === 'history' || step === 'skip' || step === 'finish' || step === 'clip' ? 2 : done);

  const log = (i) => {
    if (i + 1 > done) setDone(i + 1);
    setStep(i === 2 ? 'pr' : 'rest');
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
    dialog = { title: 'Finish workout?', text: `You have logged ${doneCount} sets across 1 exercise.`, actions: [{ label: 'Keep going', onPress: () => setStep('mid') }, { label: 'Finish workout', primary: true, onPress: () => finishNow() }] };
  } else if (step === 'nothing') {
    dialog = { title: 'Nothing logged yet', text: 'This workout has no sets logged, so there is nothing to save. You can keep going, or discard it.', actions: [{ label: 'Keep going', onPress: () => setStep('mid') }, { label: 'Discard workout', primary: true, onPress: () => setStep('mid') }] };
  }
  if (sheet) sheet.onClose = () => setStep('mid');
  const finishNow = () => { if (go) go('WorkoutSummary'); else setStep('mid'); };

  return (
    <Screen
      title={ex.name}
      scroll
      sheet={sheet}
      dialog={dialog}
      toast={step === 'pr' ? `New personal best: ${W.INCLINE.bestText}` : undefined}
      testID="logger"
    >
      <View style={styles.headerSlot}>{header}</View>
      {step === 'rest' ? (
        <View style={styles.rest} testID="rest-strip">
          <View><T role="detail" tone="onInk">Rest</T><T role="big" tone="onInk">1:32</T></View>
          <View style={styles.restActions}>
            <Pressable accessibilityRole="button" accessibilityLabel="Add 15 seconds" style={styles.restBtn}><T role="action" tone="onInk">+15 s</T></Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel="Skip rest" onPress={() => setStep('mid')} style={styles.restBtn}><T role="action" tone="onInk">Skip</T></Pressable>
          </View>
        </View>
      ) : null}
      <Eyebrow>{joinSep(`${ex.sets} sets`, `${ex.target} reps`)}</Eyebrow>
      <View style={styles.record}>
        <T role="detail" tone="muted">Best set</T>
        <T role="label">{ex.best}</T>
        <TextAction label="History" icon={null} onPress={() => setStep('history')} />
      </View>
      <View style={styles.head}>
        <T role="detailSmall" tone="muted" style={{ width: COLS.set }}>Set</T>
        <T role="detailSmall" tone="muted" style={styles.last}>Last</T>
        <T role="detailSmall" tone="muted" style={styles.field}>kg</T>
        <T role="detailSmall" tone="muted" style={styles.field}>Reps</T>
        <View style={{ width: COLS.check }} />
      </View>
      {sets.map((s, i) => (
        <SetRow key={s.n} {...s} done={i < doneCount} active={i === doneCount} onCheck={() => log(i)} clip={step === 'clip' && i === 0} />
      ))}
      <View style={styles.notesRow}>
        <T role="detail" tone="muted">Note</T>
        <T role="sub">Elbows slightly tucked. Slow on the way down.</T>
      </View>
      {step === 'keyboard' ? (
        <View style={styles.keyBar} testID="keyboard-bar">
          {[formatSigned(-2.5), formatSigned(2.5), 'Same as last', 'Next'].map((k) => <View key={k} style={styles.key}><T role="action">{k}</T></View>)}
        </View>
      ) : null}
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
  rest: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, backgroundColor: pv.color.ink, borderRadius: pv.round.button, paddingVertical: 12, paddingHorizontal: 16, marginBottom: 12 },
  restActions: { flexDirection: 'row', gap: 8 },
  restBtn: { minHeight: 44, minWidth: 64, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: pv.color.onInk, borderRadius: pv.round.button, paddingHorizontal: 12 },
  record: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginTop: 6, marginBottom: 10 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 4, paddingBottom: 4 },
  last: { flex: 1.2, minWidth: 0 },
  field: { flex: 1, minWidth: 0 },
  setRow: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 56, paddingHorizontal: 4, borderTopWidth: 1, borderTopColor: pv.color.line },
  setActive: { backgroundColor: pv.color.surface, borderRadius: pv.round.secondary },
  check: { width: COLS.check, height: 40, borderRadius: pv.round.button, borderWidth: 1.5, borderColor: pv.color.outline, alignItems: 'center', justifyContent: 'center' },
  checkDone: { backgroundColor: pv.color.ink, borderColor: pv.color.ink },
  clipDot: { position: 'absolute', right: COLS.check + 12, top: 4 },
  notesRow: { marginTop: 14, backgroundColor: pv.color.surface, borderRadius: pv.round.panel, padding: 12 },
  keyBar: { flexDirection: 'row', gap: 6, marginTop: 12 },
  key: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: pv.color.outline, borderRadius: pv.round.secondary, paddingHorizontal: 4 },
});
