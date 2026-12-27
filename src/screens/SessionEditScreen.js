/**
 * SessionEditScreen: correct a finished session (F-228) and log a workout after
 * the fact (F-172), one screen in two modes.
 *
 * `edit` opens a stored session from its id: the date, the note, every set's
 * weight, reps (or time) and type, a set added to an exercise, a set removed,
 * an exercise added or removed, and the workout length in minutes. `log` starts empty on a day the person picks and takes
 * the same rows, so a session done away from the phone joins history, volume and
 * records on its own date. Both save through lib/sessionCorrection.js, which
 * writes with the logger's own set writers, recomputes the stored totals from
 * the stored rows and pushes through the existing sync paths. Nothing is
 * calculated here.
 *
 * The screen is built from the approved kit's parts (header, hairline rows, the
 * three text faces through Type, the one button hierarchy, the shared Icon) and
 * sits beside History and Summary, which it opens from. No approved frame exists
 * for it (register F-172, F-228: "not shown in approved PNGs").
 */
import { SET_TYPE_OPTIONS } from '../lib/setTypes';
import { isToFailure, toFailureFields, TO_FAILURE_LABEL } from '../lib/toFailure';
import { useState, useEffect, useMemo, useRef } from 'react';
import { View, StyleSheet } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CommonActions } from '@react-navigation/native';
import { useShallow } from 'zustand/react/shallow';
import { format } from 'date-fns/format';
import { redesignTokens } from '../styles/theme';
import { touchTarget, FORM_ACTION_GAP } from '../styles/layout';
import useTheme from '../hooks/useTheme';
import ScreenHeader from '../components/ScreenHeader';
import { PageSideContext, usePageSide } from '../components/Page';
import Press from '../components/Press';
import Type from '../components/Type';
import { ValueLinkRow } from '../components/LabelValueRow';
import Icon from '../components/Icon';
import Button from '../components/Button';
import TextField from '../components/TextField';
import SectionHeader from '../components/SectionHeader';
import Card from '../components/Card';
import { SkeletonCard } from '../components/Skeleton';
import SectionLabel from '../components/SectionLabel';
import PeekMenu from '../components/PeekMenu';
import PhotoDatePicker from '../components/PhotoDatePicker';
import ExercisePickerModal from '../components/ExercisePickerModal';
import { appAlert } from '../components/AppAlert';
import { useToast } from '../components/Toast';
import useAppStore from '../store/useAppStore';
import { getWorkoutById, getWorkoutSetsForWorkout, getExerciseLookup, uid } from '../lib/database';
import { exerciseTypeOf } from '../lib/exercise/lookup';
import { gymUnitFor, kgToEntryText, entryTextToStoredKg } from '../lib/gymLoad';
import {
  draftFromRows, validateSessionDraft, removeExerciseFromDraft, applySessionCorrection, logPastWorkout, SESSION_SET_TYPES,
} from '../lib/sessionCorrection';
import { logError } from '../lib/errorLog';
import { parseDecimalInput } from '../lib/parseDecimalInput';
import useGlyphScale from '../hooks/useGlyphScale';
import useUnsavedChangesGuard from '../hooks/useUnsavedChangesGuard';

const S = redesignTokens.space;

const TYPE_LABELS = Object.fromEntries(SET_TYPE_OPTIONS.map((o) => [o.value, o.label]));
const typeLabelOf = (s) => (isToFailure(s) ? TO_FAILURE_LABEL : TYPE_LABELS[s.setType]);

// Which boxes a set of this exercise type has, and what each is called.
function fieldsFor(exerciseType, units) {
  switch (exerciseType) {
    case 'reps_only': return { weight: null, reps: 'Reps' };
    case 'duration': return { weight: null, reps: 'Seconds' };
    case 'distance': return { weight: 'Distance (m)', reps: 'Seconds' };
    default: return { weight: `Weight (${units === 'lbs' ? 'lb' : 'kg'})`, reps: 'Reps' };
  }
}

// F-174: the weight boxes are typed and shown in the gym unit (pounds for a pound user) while every row stays
// kilograms. Only a load-carrying exercise converts; distance (metres), time and reps-only boxes are not loads.
const isLoadType = (exerciseType) => !['reps_only', 'duration', 'distance'].includes(exerciseType || 'weight_reps');
function setTypeIn(s, lookup) {
  const ex = lookup?.resolve?.({ exerciseId: s.exerciseId, exerciseName: s.exerciseName });
  return ex ? exerciseTypeOf(ex) : (s.exerciseType || 'weight_reps');
}
function draftSetsToEntry(sets, lookup, unit) {
  return sets.map((s) => (isLoadType(setTypeIn(s, lookup)) ? { ...s, weight: kgToEntryText(s.weight, unit) } : s));
}
export function draftSetsToStored(sets, lookup, unit, openedKg = new Map()) {
  return sets.map((typed) => {
    // A comma is a decimal point, as in the logger: the checks and the save read the text up to it ("62,5" as 62).
    const s = String(typed.weight ?? '').includes(',') && Number.isFinite(parseDecimalInput(typed.weight))
      ? { ...typed, weight: String(parseDecimalInput(typed.weight)) } : typed;
    if (!isLoadType(setTypeIn(s, lookup)) || unit !== 'lbs' || String(s.weight ?? '').trim() === '') return s;
    const kgValue = entryTextToStoredKg(s.weight, unit, openedKg.get(s.key));
    return Number.isFinite(kgValue) ? { ...s, weight: String(kgValue) } : s;
  });
}

// The picked day at the session's own time of day (so editing the date never moves the clock time), or midday for a
// workout logged from scratch. The midday default is never later than now: midday today is still ahead before noon,
// and the save check refuses a start in the future, so today is held at the present moment instead. An explicit time
// of day is left as it is, so the save check still refuses it when it is ahead.
export function withTimeOfDay(dayMs, timeMs, now = Date.now()) {
  const day = new Date(dayMs);
  const time = timeMs ? new Date(timeMs) : null;
  day.setHours(time ? time.getHours() : 12, time ? time.getMinutes() : 0, 0, 0);
  return time ? day.getTime() : Math.min(day.getTime(), now);
}

export default function SessionEditScreen({ navigation, route }) {
  const { workoutId = null, mode: modeParam = null } = route?.params || {};
  const mode = modeParam === 'log' || !workoutId ? 'log' : 'edit';
  const { user, session, units = 'kg' } = useAppStore(useShallow(s => ({ user: s.user, session: s.session, units: s.units })));
  const entryUnit = gymUnitFor(units);
  // The stored kilograms each opened row showed, so a box nobody touched saves back as exactly what it held.
  const openedKgRef = useRef(new Map());
  // Each set's reps box, so the weight box's Next moves to it.
  const repsRefs = useRef(new Map());
  const t = useTheme();
  const glyph = useGlyphScale();
  const side = usePageSide();
  const toast = useToast();
  const menuRef = useRef(null);

  const [loadState, setLoadState] = useState(mode === 'edit' ? 'loading' : 'ready'); // loading | ready | missing | failed
  const [workout, setWorkout] = useState(null);
  const [originalRows, setOriginalRows] = useState([]);
  const [lookup, setLookup] = useState(null);
  const [startedAt, setStartedAt] = useState(() => withTimeOfDay(Date.now(), null));
  const [notes, setNotes] = useState('');
  const [durationText, setDurationText] = useState('');
  const [sets, setSets] = useState([]);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [dateOpen, setDateOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false); // set before the first await: two quick taps logged the workout twice
  const [retryTick, setRetryTick] = useState(0);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const lk = await getExerciseLookup().catch(() => null);
        if (cancelled) return;
        setLookup(lk);
        if (mode !== 'edit') return;
        setLoadState('loading');
        const w = await getWorkoutById(workoutId);
        if (cancelled) return;
        if (!w) { setLoadState('missing'); return; }
        const rows = (await getWorkoutSetsForWorkout(workoutId))
          .sort((a, b) => (Number(a.createdAt) - Number(b.createdAt)) || (Number(a.setNumber) - Number(b.setNumber)));
        if (cancelled) return;
        setWorkout(w);
        setOriginalRows(rows);
        setStartedAt(Number(w.startedAt) || Date.now());
        setNotes(typeof w.notes === 'string' ? w.notes : '');
        setDurationText(Number(w.durationMinutes) > 0 ? String(Math.round(Number(w.durationMinutes))) : '');
        const opened = draftFromRows(rows);
        openedKgRef.current = new Map(opened.map((s) => [s.key, s.weight]));
        setSets(draftSetsToEntry(opened, lk, entryUnit));
        setLoadState('ready');
      } catch (e) {
        logError('SessionEdit.load', e, { workoutId });
        if (!cancelled) setLoadState('failed');
      }
    })();
    return () => { cancelled = true; };
  }, [mode, workoutId, retryTick, entryUnit]);

  // B4: leaving with real changes asks first. The baseline is what the screen held once it was ready (the stored session
  // in edit mode, an empty form in log mode), so opening and leaving untouched never asks.
  const signature = useMemo(() => JSON.stringify([startedAt, notes, durationText, sets]), [startedAt, notes, durationText, sets]);
  const baselineRef = useRef(null);
  useEffect(() => {
    if (loadState === 'ready' && baselineRef.current === null) baselineRef.current = signature;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadState]);
  const dirty = loadState === 'ready' && baselineRef.current !== null && signature !== baselineRef.current;
  const { allowLeave } = useUnsavedChangesGuard(navigation, dirty, {
    title: mode === 'edit' ? 'Discard your changes?' : 'Discard this workout?',
    message: mode === 'edit' ? 'The changes you made to this workout will not be saved.' : 'The workout you entered will not be saved.',
  });

  // The exercises in the order the person did them, each with its sets in order.
  const groups = useMemo(() => {
    const order = [];
    const byEx = new Map();
    for (const s of sets) {
      if (!byEx.has(s.exerciseId)) { byEx.set(s.exerciseId, { exerciseId: s.exerciseId, name: s.exerciseName, rows: [] }); order.push(s.exerciseId); }
      byEx.get(s.exerciseId).rows.push(s);
    }
    return order.map((id) => {
      const g = byEx.get(id);
      const ex = lookup?.resolve?.({ exerciseId: id, exerciseName: g.name });
      return { ...g, name: ex?.name || g.name || 'Exercise', exerciseType: ex ? exerciseTypeOf(ex) : (g.rows[0]?.exerciseType || 'weight_reps') };
    });
  }, [sets, lookup]);

  function patchSet(key, patch) {
    setSets((prev) => prev.map((s) => (s.key === key ? { ...s, ...patch } : s)));
  }

  function addSet(group) {
    const last = group.rows[group.rows.length - 1];
    setSets((prev) => {
      const at = prev.map((s) => s.exerciseId).lastIndexOf(group.exerciseId);
      const next = {
        id: null, key: uid(), exerciseId: group.exerciseId, exerciseName: group.name,
        exerciseType: group.exerciseType, setType: 'straight', weight: last?.weight ?? '', actualReps: last?.actualReps ?? '',
      };
      return [...prev.slice(0, at + 1), next, ...prev.slice(at + 1)];
    });
  }

  function addExercise(exercise) {
    if (!exercise?.id) return;
    setSets((prev) => [...prev, {
      id: null, key: uid(), exerciseId: exercise.id, exerciseName: exercise.name ?? null,
      exerciseType: exerciseTypeOf(exercise), setType: 'straight', weight: '', actualReps: '',
    }]);
  }

  // Lane P-1: several exercises from one picker visit, appended in the order ticked in one update.
  function addExercises(list) {
    const rows = (list || []).filter((ex) => ex?.id).map((exercise) => ({
      id: null, key: uid(), exerciseId: exercise.id, exerciseName: exercise.name ?? null,
      exerciseType: exerciseTypeOf(exercise), setType: 'straight', weight: '', actualReps: '',
    }));
    if (rows.length) setSets((prev) => [...prev, ...rows]);
  }

  function openTypeMenu(s, position, exName) {
    menuRef.current?.open({
      title: `${exName}, set ${position}`,
      items: [
        ...SESSION_SET_TYPES.map((type) => ({
          icon: s.setType === type ? 'checkmark' : 'ellipse-outline',
          label: TYPE_LABELS[type],
          onPress: () => patchSet(s.key, { setType: type, ...(type === s.setType ? {} : toFailureFields(false)) }),
        })),
        // A mark on a working set, not a type of its own: the same row puts it on and takes it off.
        ...(s.setType === 'straight' ? [{
          icon: isToFailure(s) ? 'checkbox' : 'square-outline',
          // The menu speaks an item's label and nothing else, so the label says which way the tap goes.
          label: isToFailure(s) ? 'Remove the to failure mark' : 'Mark to failure',
          onPress: () => patchSet(s.key, toFailureFields(!isToFailure(s))),
        }] : []),
      ],
    });
  }

  function removeSet(s) {
    setSets((prev) => prev.filter((x) => x.key !== s.key));
  }

  // B18: Undo only, no confirm (as food and plan deletes). The exercise's sets leave the draft now; Undo puts them back in
  // their place. Nothing is written until Save either way.
  function removeExercise(g) {
    const removedRows = sets.filter((x) => x.exerciseId === g.exerciseId);
    const at = sets.findIndex((x) => x.exerciseId === g.exerciseId);
    setSets((prev) => removeExerciseFromDraft(prev, g.exerciseId));
    toast.show(`${g.name} removed.`, {
      variant: 'undo',
      action: {
        label: 'Undo',
        onPress: () => setSets((prev) => {
          if (prev.some((x) => x.exerciseId === g.exerciseId)) return prev;
          const next = prev.slice();
          next.splice(Math.min(Math.max(at, 0), next.length), 0, ...removedRows);
          return next;
        }),
      },
    });
  }

  async function save() {
    if (saving || savingRef.current) return;
    const draft = { startedAt, notes, sets: draftSetsToStored(sets, lookup, entryUnit, openedKgRef.current), durationMinutes: durationText };
    const check = validateSessionDraft(draft, { lookup, units: 'kg', entryUnit, originalRows });
    if (!check.ok) { appAlert(check.title, check.message); return; }
    savingRef.current = true;
    setSaving(true);
    try {
      const supabaseUserId = session?.user?.id ?? null;
      let id = workoutId;
      if (mode === 'edit') {
        await applySessionCorrection({ userId: user.id, supabaseUserId, workout, originalRows, draft });
      } else {
        id = (await logPastWorkout({ userId: user.id, supabaseUserId, draft })).id;
      }
      toast.show(mode === 'edit' ? 'Workout saved.' : 'Workout logged.', { variant: 'success' });
      allowLeave();
      leave(id);
    } catch (e) {
      logError('SessionEdit.save', e, { workoutId, mode });
      appAlert('Could not save', 'Your changes were not saved. Try Save again. If it keeps happening, tell us from Settings, under Help and about.');
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  // Leave the screen. Opened from a past session's summary, that summary is shown again from the stored rows (its
  // numbers, sets and records were read when it opened, before the correction).
  function leave(id) {
    navigation.dispatch((state) => {
      const routes = state.routes.slice(0, -1);
      const last = routes[routes.length - 1];
      if (mode === 'edit' && last?.name === 'WorkoutSummary') {
        routes[routes.length - 1] = { name: 'WorkoutSummary', params: { workoutId: id, readOnly: true } };
      }
      return CommonActions.reset({ ...state, routes, index: routes.length - 1 });
    });
  }

  const title = mode === 'edit' ? 'Edit workout' : 'Log a past workout';
  const line = { borderBottomColor: t.colors.borderSubtle };

  let body;
  if (loadState === 'loading') {
    body = (
      <View style={styles.stack} accessible accessibilityRole="progressbar" accessibilityLabel="Loading the workout">
        <SkeletonCard height={132} />
        <SkeletonCard height={92} />
        <SkeletonCard height={180} />
      </View>
    );
  } else if (loadState === 'missing' || loadState === 'failed') {
    body = (
      <View style={styles.stack}>
        <Type role="body">{loadState === 'missing' ? 'That workout is not on this phone any more.' : 'Could not open that workout.'}</Type>
        {loadState === 'failed' ? <Button title="Try again" variant="secondary" onPress={() => setRetryTick((n) => n + 1)} /> : null}
      </View>
    );
  } else {
    body = (
      <View style={styles.stack}>
        {/* Design round 6 (V6-001, 2026-12-20): the date and the length are one heading over ONE filled panel, and the note the same. */}
        <View style={styles.formGroup}>
        <SectionHeader title="Workout" />
        <Card style={styles.formPanel}>
        <ValueLinkRow
          label="Date"
          value={format(startedAt, 'EEE d MMM yyyy')}
          accessibilityLabel={`Date, ${format(startedAt, 'EEEE d MMMM yyyy')}. Change`}
          onPress={() => setDateOpen(true)}
          style={line}
        />

        {/* Owner order 19 Dec 2026: the one field, label above, the same width and height as every set field. */}
        <TextField
          label="Length (minutes)"
          value={durationText}
          onChangeText={setDurationText}
          keyboardType="number-pad"
          placeholder="Minutes"
          accessibilityLabel="Workout length in minutes"
        />
        </Card>
        </View>

        {groups.map((g) => {
          const f = fieldsFor(g.exerciseType, units);
          let working = 0;
          let warm = 0;
          return (
            <View key={g.exerciseId} style={styles.group}>
              {/* Design pass round 2 (2026-12-19): each exercise is a section, named in the app's one heading face. */}
              {/* Design round 5 (V5-004, 2026-12-20): removing the exercise is an item in its overflow menu, not red text in the panel. */}
              <View style={styles.groupHead}>
                <View style={styles.groupTitle}><SectionLabel variant="title" heading>{g.name}</SectionLabel></View>
                <Press
                  label={`More actions for ${g.name}`}
                  onPress={() => menuRef.current?.open({
                    title: g.name,
                    items: [{ icon: 'trash-outline', label: 'Remove exercise', destructive: true, onPress: () => removeExercise(g) }],
                  })}
                  style={styles.iconTarget}
                >
                  <Icon name="more" role="control" color={t.colors.textSecondary} />
                </Press>
              </View>
              {/* Design round 2 (2026-12-19, W-008): the exercise's sets and actions are one panel under their heading. */}
              <View style={[styles.groupPanel, { backgroundColor: t.colors.surface }]}>
              {g.rows.map((s) => {
                const isWarm = s.setType === 'warmup';
                const position = isWarm ? (warm += 1) : (working += 1);
                const label = `${isWarm ? 'Warm-up ' : 'Set '}${position}`;
                return (
                  <View key={s.key} style={[styles.setRow, line]}>
                    <View style={styles.setHead}>
                      <Press label={`${label} type, ${typeLabelOf(s)}. Change`} onPress={() => openTypeMenu(s, position, g.name)} style={styles.typeTarget}>
                        <Type role="labelStrong">{label}</Type>
                        {/* Design round 4 (2026-12-20, X-008): a tag only when the set is not a working set; the type is still one tap away. */}
                        {s.setType !== 'straight' || isToFailure(s) ? <Type role="detail" tone="muted">{typeLabelOf(s)}</Type> : null}
                      </Press>
                      <Press label={`Remove ${label} of ${g.name}`} onPress={() => removeSet(s)} style={styles.iconTarget}>
                        <Icon name="close" role={glyph > 1 ? 'inline' : 'control'} scale={glyph} tight={glyph > 1} color={t.colors.textSecondary} />
                      </Press>
                    </View>
                    <View style={styles.fields}>
                      {f.weight ? (
                        <View style={styles.field}>
                          <TextField
                            label={f.weight}
                            value={String(s.weight ?? '')}
                            onChangeText={(v) => patchSet(s.key, { weight: v })}
                            keyboardType="decimal-pad"
                            selectTextOnFocus
                            onAccessoryNext={() => repsRefs.current.get(s.key)?.focus()}
                            labelNumberOfLines={1}
                            accessibilityLabel={`${label} of ${g.name}, ${f.weight}`}
                          />
                        </View>
                      ) : null}
                      <View style={styles.field}>
                        <TextField
                          ref={(node) => { if (node) repsRefs.current.set(s.key, node); else repsRefs.current.delete(s.key); }}
                          selectTextOnFocus
                          label={f.reps}
                          value={String(s.actualReps ?? '')}
                          onChangeText={(v) => patchSet(s.key, { actualReps: v })}
                          keyboardType="number-pad"
                          labelNumberOfLines={1}
                          accessibilityLabel={`${label} of ${g.name}, ${f.reps}`}
                        />
                      </View>
                    </View>
                  </View>
                );
              })}
              <View style={styles.exerciseActions}>
                <Button title="Add a set" variant="secondary" icon="add" onPress={() => addSet(g)} accessibilityLabel={`Add a set to ${g.name}`} />
              </View>
              </View>
            </View>
          );
        })}

        {/* Round 8 (V8-004): 24 under the last panel (the stack's 16 plus this), as between sections. */}
        <Button title="Add an exercise" variant="secondary" style={styles.addExercise} onPress={() => setPickerOpen(true)} />

        <View style={styles.formGroup}>
          <SectionHeader title="Workout note" />
          <Card style={styles.formPanel}>
            <TextField
              value={notes}
              onChangeText={setNotes}
              multiline
              placeholder="How it went"
              accessibilityLabel="Workout note"
            />
          </Card>
        </View>
      </View>
    );
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: t.colors.background }]} edges={['top', 'bottom']}>
      <PageSideContext.Provider value={side}>
        <ScreenHeader variant="stack" title={title} onBack={() => navigation?.goBack?.()} />
        <KeyboardAwareScrollView
          contentContainerStyle={[styles.content, { paddingHorizontal: side }]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {body}
        </KeyboardAwareScrollView>
        {loadState === 'ready' ? (
          <View style={[styles.footer, { paddingHorizontal: side }]}>
            <Button
              title={mode === 'edit' ? 'Save changes' : 'Save workout'}
              onPress={save}
              loading={saving}
            />
          </View>
        ) : null}
      </PageSideContext.Provider>
      <PeekMenu ref={menuRef} />
      <PhotoDatePicker
        visible={dateOpen}
        valueMs={startedAt}
        onChange={(ms) => { setStartedAt(withTimeOfDay(ms, mode === 'edit' ? startedAt : null)); setDateOpen(false); }}
        onClose={() => setDateOpen(false)}
      />
      <ExercisePickerModal
        visible={pickerOpen}
        onClose={() => setPickerOpen(false)}
        onSelect={addExercise}
        onSelectMany={addExercises}
        saveLabel="Add to workout"
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  exerciseActions: { gap: S.xs, marginTop: S.sm },
  groupPanel: { borderRadius: redesignTokens.round.panel, borderWidth: redesignTokens.color.panelEdgeWidth, borderColor: redesignTokens.color.panelEdge, paddingHorizontal: S.lg, paddingVertical: S.md, gap: S.sm },
  safe: { flex: 1 },
  // Round 8 (V8-003): the Session note panel to the pinned Save is the form action gap: this end padding plus the footer's own top (8).
  content: { paddingTop: S.md, paddingBottom: FORM_ACTION_GAP - S.sm },
  stack: { gap: S.lg },
  addExercise: { marginTop: FORM_ACTION_GAP - S.lg },
  formGroup: { gap: S.sm },
  formPanel: { gap: S.md },
  row: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    minHeight: touchTarget.minimum, borderBottomWidth: StyleSheet.hairlineWidth,
  },
  rowEnd: { flexDirection: 'row', alignItems: 'center', gap: S.sm },
  group: { gap: S.sm },
  groupHead: { flexDirection: 'row', alignItems: 'center', gap: S.sm },
  groupTitle: { flex: 1, minWidth: 0 },
  setRow: { gap: S.sm, paddingBottom: S.md, borderBottomWidth: StyleSheet.hairlineWidth },
  setHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  typeTarget: { minHeight: touchTarget.minimum, justifyContent: 'center', flexShrink: 1 },
  iconTarget: { minWidth: touchTarget.minimum, minHeight: touchTarget.minimum, alignItems: 'center', justifyContent: 'center' },
  fields: { flexDirection: 'row', gap: S.md },
  field: { flex: 1 },
  footer: { paddingTop: S.sm, paddingBottom: S.md },
});
