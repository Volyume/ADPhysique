import { useState, useEffect, useMemo, useRef } from 'react';
import {
  View, StyleSheet, ScrollView,
} from 'react-native';
import KeyboardAvoid from '../components/KeyboardAvoid';
import Text from '../components/Text';
import Type from '../components/Type';
import ExerciseThumb from '../components/ExerciseThumb';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from '../components/Icon';
import Press from '../components/Press';
import { designRole } from '../styles/designRole';

import { colors, fontSize, spacing, radius, type, circle } from '../styles/theme';
import useTheme from '../hooks/useTheme';
import BackHeader from '../components/BackHeader';
import { PageHeader } from '../components/Page';
import Button from '../components/Button';
import ExercisePickerModal from '../components/ExercisePickerModal';
import Stepper from '../components/Stepper';
import TextField from '../components/TextField';
import BottomSheet from '../components/BottomSheet';
import { NavRow, NavGroup } from '../components/NavRow';
import Chip from '../components/Chip';
import { getAllExercises, createWorkout, getActiveBlock, uid, createWorkoutTemplateFromWorkout } from '../lib/database';
import SaveWorkoutSheet from '../components/workout/summary/SaveWorkoutSheet';
import { builderTemplateRows, builderTemplateName } from '../lib/builderWorkout';
import { loadExerciseIntentState } from '../lib/exercise/intent';
import { filterLibraryForGeneration } from '../lib/exercise/generation';
import { muscleDisplayName } from '../lib/algorithms';
import { suggestRestSeconds } from '../lib/restSuggest';
import { parseDecimalInput, parseIntegerInput } from '../lib/parseDecimalInput';
import {
  buildQuickSession, explainQuickSessionDrops, QUICK_KIT_KINDS, KIT_PRESETS,
} from '../lib/quickSession';
import { readQuickKit, writeQuickKit } from '../lib/quickSessionKit';
import useAppStore from '../store/useAppStore';
import { refuseStartWhileLive } from '../lib/sessionStart';
import { appAlert } from '../components/AppAlert';
import { openLiveWorkout } from '../navigation/navigateCrossTab';
import { useShallow } from 'zustand/react/shallow';
import { useToast } from '../components/Toast';
import { ToastSlot } from '../components/toastSlot';
import { logError } from '../lib/errorLog';
import useUnsavedChangesGuard from '../hooks/useUnsavedChangesGuard';
import useStackAtLargeText from '../hooks/useStackAtLargeText';
import * as haptics from '../lib/haptics';
import { DOT_JOIN, unitLabel } from '../lib/format';
import { plural } from '../lib/displayFormat';
import { gymUnitFor, lbToKg } from '../lib/gymLoad';

const DEFAULT_SETS = 3;
// The shipped global default rest (defaultRestSeconds starts at 90, Hevy
// teardown R1). While the user has never changed it, newly added exercises
// pre-fill from the B9 fixed suggestion table instead (restSuggest.js);
// once they set their own default it is honoured verbatim.
const DEFAULT_REST = 90;

export default function BuildWorkoutScreen({ navigation, route }) {
  // B10: Train's "New saved workout" opens this builder with `saveFirst`, so Save is the primary action there and Start
  // is the second choice. From every other door (Build a workout) Start stays primary, as before.
  const saveFirst = route?.params?.saveFirst === true;
  const toast = useToast();
  // F7: subscribe to just these fields (a bare useAppStore() re-renders on every store mutation).
  const { user, activeWorkout, startWorkout, units, defaultRestSeconds, workoutPrefsLoaded, loadWorkoutPrefs } = useAppStore(useShallow(s => ({
    user: s.user,
    activeWorkout: s.activeWorkout,
    startWorkout: s.startWorkout,
    units: s.units,
    defaultRestSeconds: s.defaultRestSeconds,
    workoutPrefsLoaded: s.workoutPrefsLoaded,
    loadWorkoutPrefs: s.loadWorkoutPrefs,
  })));
  // Hydrate the device-local workout prefs so a cold build started before
  // visiting Settings/ActiveWorkout still picks up the user's saved default rest.
  useEffect(() => {
    if (!workoutPrefsLoaded) loadWorkoutPrefs();
  }, [workoutPrefsLoaded, loadWorkoutPrefs]);
  const [exercises, setExercises] = useState([]);
  const [showPicker, setShowPicker] = useState(false);
  const [allExercises, setAllExercises] = useState([]);
  const [starting, setStarting] = useState(false);
  // LOC-1024 (F-400): the builder itself can save the workout it is building as a saved workout, so reuse no
  // longer depends on noticing "Save this workout to reuse" at the foot of the summary.
  const [saveSheetOpen, setSaveSheetOpen] = useState(false);
  const [saveName, setSaveName] = useState('');
  // Train's "This week is different" lands here with the quick workout sheet already open (openTravel).
  const [showTravelModal, setShowTravelModal] = useState(route?.params?.openTravel === true);
  // D156: an equipment INVENTORY (which kinds the person has to hand
  // today), not a single-select profile - replaces travelEquipment.
  const [quickKit, setQuickKit] = useState([]);
  // Fresh-eyes review, 2026-09-11: the remembered-kit read must not
  // overwrite a tap that happened while it was still in flight. Reset to
  // false whenever the sheet opens; every chip/preset press sets it true;
  // the read only applies its result while it is still false.
  const quickKitTouchedRef = useRef(false);
  // Ruling 8: read the remembered kit on sheet open (not on screen mount),
  // shape-checked and never throwing - first use resolves to the empty
  // kit (bodyweight only).
  useEffect(() => {
    if (!showTravelModal || !user?.id) return;
    quickKitTouchedRef.current = false;
    readQuickKit(user.id).then((stored) => {
      if (!quickKitTouchedRef.current) setQuickKit(stored);
    }).catch(() => {});
  }, [showTravelModal, user?.id]);
  // CP-10 batch G (2026-07-11): live theme (src/hooks/useTheme.js). Memoised
  // to keep the exercise-row map below cheap to re-render.
  const t = useTheme();
  // Round 5 (LQ-010): at large text the two stacked buttons keep one line each, so the second takes its short label (its spoken name is unchanged).
  const largeText = useStackAtLargeText();
  const live = useMemo(() => buildLiveStyles(t), [t]);
  // The numeric entry boxes read in the role face for figures (the bold weight they carried is the role's own).
  const inputFace = useMemo(() => designRole('valueSmall', t.colors.textPrimary).style, [t]);

  function openPicker() {
    setShowPicker(true);
  }

  function addExercises(list) {
    // B9 deterministic rest suggestion: when the user's global default rest
    // is still the shipped 90s, pre-fill with the fixed-table suggestion for
    // this exercise (compound 180s, isolation 90s) and label it "suggested".
    // A user-set default (anything other than 90) always wins, so nobody who
    // chose their own rest sees it change. Editable via the stepper as before.
    // D1 sweep (DD4): the shared ExercisePickerModal already fires the
    // selection haptic itself before calling onSelect, so the haptics.selection()
    // call that used to live here was dropped to match ManualBuilderScreen's
    // onSelect handler (no double-buzz on the same tap).
    const hasCustomDefault =
      Number.isFinite(defaultRestSeconds) && defaultRestSeconds !== DEFAULT_REST;
    // Lane P-1: every ticked exercise joins in one update, in the order ticked.
    const stamp = Date.now();
    setExercises(prev => [...prev, ...list.map((exercise, i) => ({
      key: `${exercise.id}-${stamp}-${i}`,
      exercise,
      sets: DEFAULT_SETS,
      repsMin: exercise.defaultRepMin || 8,
      repsMax: exercise.defaultRepMax || 12,
      restSeconds: hasCustomDefault ? defaultRestSeconds : suggestRestSeconds({ exercise }),
      restSuggested: !hasCustomDefault,
      startingWeight: 0,
    }))]);
    setShowPicker(false);
  }

  function addExercise(exercise) {
    addExercises([exercise]);
  }

  function removeExercise(key) {
    haptics.commit();
    setExercises(prev => prev.filter(e => e.key !== key));
  }

  function updateField(key, field, value) {
    setExercises(prev => prev.map(e => e.key === key ? { ...e, [field]: value } : e));
  }

  // Raw in-progress text for the numeric fields, keyed `${exerciseKey}:${field}`
  // (pre-release sweep 2026-07-27, B2). These inputs are controlled off the
  // NUMBER, so parsing on every keystroke made them unusable: clearing the box
  // ran `parseInt('') || previous`, which restored the old value instantly, and
  // typing "2." collapsed to "2" before the next digit landed -- so a value
  // could be neither cleared and retyped nor given a decimal. Hold the raw
  // string while the user is typing and commit only what parses, exactly as
  // SetEntry.js does.
  const [numDrafts, setNumDrafts] = useState({});

  function numValue(key, field, modelValue) {
    const draft = numDrafts[`${key}:${field}`];
    return draft !== undefined ? draft : modelValue;
  }

  function onNumChange(key, field, raw, { integer = false, min = null } = {}) {
    setNumDrafts(prev => ({ ...prev, [`${key}:${field}`]: raw }));
    const parsed = integer ? parseIntegerInput(raw) : parseDecimalInput(raw);
    if (Number.isFinite(parsed) && (min === null || parsed >= min)) {
      updateField(key, field, parsed);
    }
  }

  // Drop the draft on blur so the field re-renders from the committed model
  // (and an abandoned, unparseable entry reverts rather than sticking).
  function onNumBlur(key, field) {
    setNumDrafts(prev => {
      if (!(`${key}:${field}` in prev)) return prev;
      const next = { ...prev };
      delete next[`${key}:${field}`];
      return next;
    });
  }

  function setExerciseSets(key, value) {
    setExercises(prev => prev.map(e => {
      if (e.key !== key) return e;
      const next = Math.max(1, Math.min(20, value));
      return { ...e, sets: next };
    }));
  }

  function setExerciseRest(key, value) {
    setExercises(prev => prev.map(e => {
      if (e.key !== key) return e;
      const next = Math.max(30, Math.min(600, value));
      // Once the user touches the stepper it is their number, not a suggestion.
      return { ...e, restSeconds: next, restSuggested: false };
    }));
  }

  // F-006 (release audit): one live logger at a time. startWorkout replaces the live workout in the store, which
  // orphans it, so every start from here asks the same question the other doors ask (sessionStart.refuseStartWhileLive).
  function refuseIfWorkoutLive() {
    return refuseStartWhileLive({ activeWorkout, alert: appAlert, openLive: () => openLiveWorkout(navigation) });
  }

  // B3: leaving with exercises added asks first (the same confirm Create your own uses). Starting a workout or saving
  // the saved workout is a deliberate leave and is not asked about.
  const { allowLeave } = useUnsavedChangesGuard(navigation, exercises.length > 0, {
    title: 'Discard this workout?',
    message: 'The exercises you added here will not be saved.',
  });

  async function handleStartTraining() {
    if (refuseIfWorkoutLive()) return;
    if (exercises.length === 0) {
      toast.show('Add at least one exercise, or start a blank workout from the footer.', { variant: 'warning' });
      return;
    }
    setStarting(true);
    try {
      const workout = await createWorkout(user.id);
      const initialExercises = exercises.map(({ exercise, sets, repsMin, repsMax, restSeconds, startingWeight }) => ({
        exercise,
        routineExercise: {
          // Round 11 (R11-2): a stable slot id, minted at construction.
          // The session effects record keys per slot (rowId =
          // routineExercise.id), and this ad-hoc literal carried no id -
          // so a doubled exercise's second slot collapsed out of the
          // record exactly as round 10 closed for planned sessions.
          id: uid(),
          recommendedSets: sets,
          recommendedRepsMin: repsMin,
          recommendedRepsMax: repsMax,
          restSeconds,
          // The box is typed in the gym unit; the routine slot holds kilograms (F-174).
          startingWeight: gymUnitFor(units) === 'lbs' && Number(startingWeight) > 0 ? lbToKg(startingWeight) : startingWeight,
          notes: null,
        },
        sets: [],
      }));
      startWorkout(workout, initialExercises);
      allowLeave();
      navigation.replace('ActiveWorkout');
    } catch (e) {
      logError('BuildWorkoutScreen.handleStartTraining', e, { userId: user?.id, exerciseCount: exercises.length });
      toast.show('Could not start workout. Please try again.', { variant: 'error' });
    } finally {
      setStarting(false);
    }
  }

  function openSaveAsWorkout() {
    if (exercises.length === 0) return;
    setSaveName(builderTemplateName(exercises));
    setSaveSheetOpen(true);
  }

  async function confirmSaveAsWorkout() {
    const name = saveName.trim();
    if (!name) return;
    setSaveSheetOpen(false);
    try {
      // The same write the summary's "Save this workout to reuse" makes: a saved workout (a template routine) that
      // appears under Plans, Saved workouts. Planned sets and rep range only; nothing about weights is saved.
      await createWorkoutTemplateFromWorkout(user.id, name, builderTemplateRows(exercises));
      toast.show(`"${name}" saved to Saved workouts`, { variant: 'success' });
      // B10: from Train's "New saved workout" the job is done once it is saved, so the person returns to Train.
      if (saveFirst) { allowLeave(); navigation.goBack(); }
    } catch (e) {
      logError('BuildWorkoutScreen.saveAsWorkout', e, { userId: user?.id, exerciseCount: exercises.length });
      toast.show('Could not save this workout. Try again.', { variant: 'error' });
    }
  }

  async function handleSkip() {
    if (refuseIfWorkoutLive()) return;
    setStarting(true);
    try {
      const workout = await createWorkout(user.id);
      startWorkout(workout, []);
      allowLeave();
      navigation.replace('ActiveWorkout');
    } catch (e) {
      logError('BuildWorkoutScreen.handleSkip', e, { userId: user?.id });
      toast.show('Could not start workout. Please try again.', { variant: 'error' });
    } finally {
      setStarting(false);
    }
  }

  async function applyQuickSession() {
    setShowTravelModal(false);
    // Ruling 8: written on "Fill workout"/"Replace with session", keyed to
    // the button press itself (best-effort, never blocks the build below).
    if (user?.id) writeQuickKit(user.id, quickKit).catch(() => {});
    // CC27 (section 9.6) / D112 R3 (closes audit T1-21): the quick session
    // BUILDS a session, so it takes the same capability pre-flight as every
    // other generator - an unreadable capability state is the user's
    // explicit call, never a silent fail-open into movements they cannot
    // do.
    if (user?.id) {
      // eslint-disable-next-line global-require
      const { capabilityPreflight, offerCapabilityPreflightChoice } = require('../lib/capability/preflight');
      const preflight = await capabilityPreflight(user.id);
      if (!preflight.proceed) {
        const goAhead = await new Promise((resolve) => {
          offerCapabilityPreflightChoice({
            onHold: () => resolve(false),
            onContinue: () => resolve(true),
          });
        });
        if (!goAhead) return;
      }
    }
    const all = allExercises.length > 0 ? allExercises : await getAllExercises();
    if (allExercises.length === 0) setAllExercises(all);
    // D156 ruling 3: the quick session BUILDS a session, so it is
    // generation and must respect exercise intent like every other
    // generator. The generator reads real library rows directly (never a
    // name to be matched later), so the intent filter is applied to the
    // library BEFORE generation - a set-aside exercise then simply is not a
    // candidate, and its slot falls to the next candidate or is reported
    // unfilled, never silently reinstated.
    let library = all;
    // D112 R5 (closes audit T1-23): carried out of the try block so the
    // drop-classification pass below can read it too - the exact same
    // capability state the library filter itself just used.
    let capabilityState = null;
    try {
      const block = user?.id ? await getActiveBlock(user.id) : null;
      const state = await loadExerciseIntentState(user?.id, { activeMesocycleId: block?.id ?? null });
      capabilityState = state?.capability ?? null;
      library = filterLibraryForGeneration(all, state).library;
    } catch (_) { /* additive: an intent read failure leaves the library whole */ }
    const { items, unfilled } = buildQuickSession({ library, kit: quickKit });
    const newItems = items.map(({ exercise, sets, repsMin, repsMax, restSeconds, restSuggested }) => ({
      key: `${exercise.id}-${Date.now()}-${Math.random()}`,
      exercise,
      sets,
      repsMin,
      repsMax,
      restSeconds,
      restSuggested,
      startingWeight: 0,
    }));
    setExercises(newItems);
    // D112 R5 (closes audit T1-23): named, not silent. One line per
    // non-zero class, via the screen's toast - classification itself now
    // lives in explainQuickSessionDrops (D156 ruling 6), which runs the
    // generator over `all` and `library` and reports exactly what the
    // filter removed.
    const { capabilityDrops, preferenceDrops } = explainQuickSessionDrops({
      all, filtered: library, kit: quickKit, capabilityState,
    });
    const dropLines = [];
    if (capabilityDrops > 0) {
      dropLines.push(`${capabilityDrops === 1 ? '1 movement' : `${capabilityDrops} movements`} left out for your limitations.`);
    }
    if (preferenceDrops > 0) {
      dropLines.push(`${preferenceDrops === 1 ? '1 movement' : `${preferenceDrops} movements`} left out for your avoided movements.`);
    }
    // Fresh-eyes review, 2026-09-11: name an unfilled slot too, not just a
    // dropped one - the group slot reads as "shoulders", every other slot
    // by its own display name.
    if (unfilled.length) {
      const unfilledLabels = unfilled.map((slotKey) => (
        slotKey === 'shoulders' ? 'shoulders' : (muscleDisplayName(slotKey))
      ));
      dropLines.push(`Nothing fitted your kit for ${unfilledLabels.join(', ')}.`);
    }
    if (dropLines.length) {
      toast.show(dropLines.join(' '), { variant: 'info', duration: 5000 });
    }
  }

  function formatRest(secs) {
    if (secs < 60) return `${secs}s`;
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return s === 0 ? `${m}m` : `${m}m ${s}s`;
  }

  return (
    <SafeAreaView style={[styles.safe, live.safe]} edges={['top', 'bottom']}>
      <PageHeader><BackHeader title={saveFirst ? 'New saved workout' : 'New workout'} /></PageHeader>

      {/* L03-C5 (2026-07-09 design audit): the rep/weight TextFields sit in
          a ScrollView with the "Start training" footer below it in normal
          flex flow (not absolutely positioned). Wrapping both in the app's
          standard KeyboardAvoidingView (same behavior prop as PlansScreen /
          ManualBuilderScreen) keeps the footer above the keyboard. */}
      <KeyboardAvoid style={styles.keyboardAvoid}>
      {/* LOC-1016 (L1): a toast lies over the foot of the scroll, directly above the footer below, never on it. */}
      <View style={styles.scroll}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.content, { paddingHorizontal: t.screenPadding }]}
        keyboardShouldPersistTaps="handled"
      >
        {exercises.length === 0 ? (
          // F-427: an empty workout used to be a subtitle and a long empty middle. It says what to do next, once.
          <View style={styles.emptyGuide} testID="build-workout-empty">
            <Type role="section">Nothing added yet</Type>
            <Type role="sub" tone="muted">Add the exercises you want today, or start blank and add them as you go.</Type>
            {/* Design round 2 (2026-12-19, W-004/R4): the one primary is the step that makes sense now, adding an
                exercise; starting blank is the quieter choice under it (the same handler, the same test id). */}
            <View style={styles.emptyActions}>
              <Button
                testID="volyume-btn-add-exercise"
                title="Add exercise"
                icon="add"
                onPress={openPicker}
                accessibilityLabel="Add exercise"
              />
              {!saveFirst ? (
                <Button
                  testID="volyume-btn-start-empty"
                  title={largeText ? 'Start blank' : 'Start blank workout'}
                  icon="play"
                  variant="secondary"
                  loading={starting}
                  onPress={handleSkip}
                  accessibilityLabel="Start a blank workout and add exercises as you go"
                />
              ) : null}
            </View>
          </View>
        ) : (
          <Text style={[styles.subtitle, live.subtitle]}>Adjust sets, reps, rest and starting weight before you train.</Text>
        )}

        {exercises.map((item, index) => (
          <View key={item.key} style={[styles.exerciseCard, live.exerciseCard]}>
            <View style={styles.exerciseCardHeader}>
              <View style={[styles.indexBadge, live.indexBadge]}>
                <Type role="valueSmall" tone="muted">{index + 1}</Type>
              </View>
              <ExerciseThumb exercise={item.exercise} />
              <View style={styles.exerciseInfo}>
                <Text style={[styles.exerciseName, live.exerciseName]}>{item.exercise.name}</Text>
                <Type role="detail" tone="muted" style={styles.exerciseMuscle}>
                  {item.exercise.primaryMuscle ? muscleDisplayName(item.exercise.primaryMuscle) : ''}
                  {item.exercise.equipment ? `${DOT_JOIN}${item.exercise.equipment}` : ''}
                </Type>
              </View>
              <Press
                onPress={() => removeExercise(item.key)}
                hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                label={`Remove ${item.exercise.name}`}
              >
                <Icon name="close-circle-outline" role="row" color={t.colors.error} />
              </Press>
            </View>

            <View style={styles.controls}>
              {/* Sets */}
              <View style={styles.controlGroup}>
                <Type role="detail" tone="muted" style={styles.controlLabel} numberOfLines={1}>Sets</Type>
                <Stepper
                  value={item.sets}
                  min={1}
                  max={20}
                  onChange={(next) => setExerciseSets(item.key, next)}
                  size="compact"
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  label="sets"
                  valueLabel={`${item.sets} ${plural(item.sets, 'set')}`}
                  decreaseLabel="Decrease sets"
                  increaseLabel="Increase sets"
                />
              </View>

              {/* Rep Range */}
              <View style={styles.controlGroup}>
                <Type role="detail" tone="muted" style={styles.controlLabel} numberOfLines={1}>Reps</Type>
                <View style={styles.repRow}>
                  <TextField
                    containerStyle={styles.repFieldContainer}
                    fieldStyle={styles.repField}
                    inputStyle={[styles.repInput, inputFace]}
                    value={numValue(item.key, 'repsMin', String(item.repsMin))}
                    onChangeText={v => onNumChange(item.key, 'repsMin', v, { integer: true, min: 1 })}
                    onBlur={() => onNumBlur(item.key, 'repsMin')}
                    keyboardType="number-pad"
                    maxLength={3}
                    selectTextOnFocus
                    accessibilityLabel="Minimum reps"
                  />
                  <Text style={[styles.repSep, live.repSep]}>-</Text>
                  <TextField
                    containerStyle={styles.repFieldContainer}
                    fieldStyle={styles.repField}
                    inputStyle={[styles.repInput, inputFace]}
                    value={numValue(item.key, 'repsMax', String(item.repsMax))}
                    onChangeText={v => onNumChange(item.key, 'repsMax', v, { integer: true, min: 1 })}
                    onBlur={() => onNumBlur(item.key, 'repsMax')}
                    keyboardType="number-pad"
                    maxLength={3}
                    selectTextOnFocus
                    accessibilityLabel="Maximum reps"
                  />
                </View>
              </View>

              {/* Rest */}
              <View style={styles.controlGroup}>
                <Type role="detail" tone="muted" style={styles.controlLabel} numberOfLines={1}>{item.restSuggested ? 'Rest (suggested)' : 'Rest'}</Type>
                <Stepper
                  value={item.restSeconds}
                  min={30}
                  max={600}
                  step={15}
                  onChange={(next) => setExerciseRest(item.key, next)}
                  size="compact"
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  label="rest"
                  formatValue={formatRest}
                  valueLabel={`Rest ${formatRest(item.restSeconds)}`}
                  decreaseLabel="Decrease rest"
                  increaseLabel="Increase rest"
                />
              </View>

              {/* Starting Weight */}
              <View style={styles.controlGroup}>
                <Type role="detail" tone="muted" style={styles.controlLabel} numberOfLines={1}>Weight ({unitLabel(units)})</Type>
                <TextField
                  containerStyle={styles.weightFieldContainer}
                  fieldStyle={styles.weightField}
                  inputStyle={[styles.weightInput, inputFace]}
                  value={numValue(item.key, 'startingWeight', item.startingWeight > 0 ? String(item.startingWeight) : '')}
                  onChangeText={v => onNumChange(item.key, 'startingWeight', v, { min: 0 })}
                  onBlur={() => onNumBlur(item.key, 'startingWeight')}
                  placeholder="0"
                  placeholderTextColor={t.colors.textMuted}
                  accessibilityLabel={`Starting weight in ${unitLabel(units)}`}
                  keyboardType="decimal-pad"
                  maxLength={6}
                  selectTextOnFocus
                />
              </View>
            </View>
          </View>
        ))}

        {exercises.length > 0 ? (
          <Button
            testID="volyume-btn-add-exercise"
            title="Add exercise"
            icon="add"
            variant="secondary"
            onPress={openPicker}
            accessibilityLabel="Add exercise"
          />
        ) : null}

        {/* Founder 2026-09-11: a blank workout is a blank workout. The
            limited-equipment quick-fill used to sit first, framed as a
            travel-gym chooser with three equipment choices and a button
            called "Create workout", so it read as the way to create one.
            It is an optional shortcut, so it sits below the blank path as
            a plain row (no box), says what it does, and its sheet says
            plainly that closing it and adding your own exercises is fine.
            Design pass 2026-12-19 (item 4): it sits in a filled kit panel like every other row on the page
            (supersedes "a plain row, no box"); the row inside stays borderless and unfilled. */}
        <NavGroup>
          <NavRow
            first
            icon="airplane-outline"
            label="Away from your gym?"
            sub="Fill this with a quick full-body workout"
            onPress={() => setShowTravelModal(true)}
            accessibilityLabel="Fill this workout with a quick full-body workout for limited equipment"
          />
        </NavGroup>

        <View style={{ height: spacing.xxl }} />
      </ScrollView>
      </View>
      {/* LOC-1086: in the flow above the footer, so it never lies over the last row. */}
      <ToastSlot inline navigation={navigation} />

      {saveFirst || exercises.length > 0 ? (
      <View style={[styles.footer, live.footer, { paddingHorizontal: t.screenPadding }]}>
        {saveFirst ? (
          <>
            {/* sweep-allow competing-primary: it is primary only once there is an exercise to save, and the saveFirst footer shows no start button beside it. */}
            <Button
              testID="volyume-btn-save-workout"
              title="Save workout"
              icon="bookmark-outline"
              variant={exercises.length === 0 ? 'secondary' : 'primary'}
              onPress={() => (exercises.length === 0
                ? toast.show('Add at least one exercise to save a workout.', { variant: 'warning' })
                : openSaveAsWorkout())}
              accessibilityLabel="Save this workout to reuse"
            />
            {exercises.length > 0 ? (
              <Button
                testID="volyume-btn-start-training"
                title={`Start workout (${exercises.length})`}
                variant="secondary"
                icon="play"
                loading={starting}
                onPress={handleStartTraining}
              />
            ) : null}
          </>
        ) : (
          <>
        {exercises.length === 0 ? null : (
          // sweep-allow competing-primary: the two start buttons are the arms of one ternary (empty workout or not), never on screen together; each arm's button is the screen's one main action.
          <Button
            testID="volyume-btn-start-training"
            title={`Start workout (${exercises.length})`}
            icon="play"
            loading={starting}
            onPress={handleStartTraining}
          />
        )}
        {/* F-400: a quiet text action under the one main button, never a second filled button. */}
        {exercises.length > 0 ? (
          <Button
            testID="volyume-btn-save-workout"
            title="Save as a workout to reuse"
            variant="secondary"
            icon="bookmark-outline"
            onPress={openSaveAsWorkout}
            accessibilityLabel="Save this workout to reuse"
          />
        ) : null}
          </>
        )}
      </View>
      ) : null}
      <SaveWorkoutSheet
        visible={saveSheetOpen}
        name={saveName}
        onChangeName={setSaveName}
        onClose={() => setSaveSheetOpen(false)}
        onConfirm={confirmSaveAsWorkout}
      />
      </KeyboardAvoid>

      {/* Quick full-body session equipment picker (D156: an inventory over
          the corpus's real equipment kinds, replacing the three
          hand-authored travel presets). */}
      <BottomSheet
        visible={showTravelModal}
        onClose={() => setShowTravelModal(false)}
        accessibilityLabel="Quick workout equipment picker"
      >
        <Text style={[styles.travelTitle, live.travelTitle]}>Quick full-body workout</Text>
        <Text style={[styles.travelSub, live.travelSub]}>
          {'Pick what you have to hand and Volyume fills this workout with a full-body workout for it, without changing your plan. Bodyweight moves are always included. Change anything before you start, or close this and add your own exercises.'}
          {exercises.length > 0
            ? ` This replaces the ${exercises.length === 1 ? 'exercise' : `${exercises.length} exercises`} you have added.`
            : ''}
        </Text>
        <View style={styles.kitPresetRow}>
          {KIT_PRESETS.map(preset => {
            // Fresh-eyes review, 2026-09-11: a derived selected state - set
            // equality against the CURRENT kit, so it always reflects
            // reality (never a separate "which preset was last tapped"
            // flag that could drift from manual chip toggles).
            const presetSelected = preset.kit.length === quickKit.length
              && preset.kit.every(id => quickKit.includes(id));
            return (
              <Chip
                key={preset.id}
                label={preset.label}
                selected={presetSelected}
                accessibilityRole="radio"
                accessibilityLabel={preset.label}
                onPress={() => {
                  haptics.selection();
                  quickKitTouchedRef.current = true;
                  setQuickKit(preset.kit);
                }}
              />
            );
          })}
        </View>
        <View style={styles.travelOptions} accessibilityLabel="Available equipment">
          {QUICK_KIT_KINDS.map(kind => {
            const checked = quickKit.includes(kind.id);
            return (
              <Chip
                key={kind.id}
                label={kind.label}
                icon={kind.icon}
                selected={checked}
                accessibilityRole="checkbox"
                onPress={() => {
                  haptics.selection();
                  quickKitTouchedRef.current = true;
                  setQuickKit(prev => (prev.includes(kind.id)
                    ? prev.filter(id => id !== kind.id)
                    : [...prev, kind.id]));
                }}
                style={styles.travelOptionChip}
              />
            );
          })}
        </View>
        <View style={styles.travelActions}>
          <Button
            title="Cancel"
            variant="secondary"
            style={styles.travelAction}
            onPress={() => setShowTravelModal(false)}
            accessibilityLabel="Cancel"
          />
          <Button
            variant="emphatic"
            title={exercises.length > 0 ? 'Replace with workout' : 'Fill workout'}
            style={styles.travelAction}
            onPress={applyQuickSession}
            accessibilityLabel={exercises.length > 0 ? 'Replace the added exercises with a quick workout' : 'Fill this workout with a quick workout'}
          />
        </View>
      </BottomSheet>

      {/* D1 sweep (DD4): the shared ExercisePickerModal replaces the local
          hand-rolled Modal/SearchBar/close-button/FlashList clone -- same
          component RoutineDetailScreen.js and ManualBuilderScreen.js already
          use, bringing equipment/muscle filter chips and inline
          custom-exercise creation this local clone lacked. */}
      <ExercisePickerModal
        visible={showPicker}
        onClose={() => setShowPicker(false)}
        onSelect={addExercise}
        onSelectMany={addExercises}
        saveLabel="Add to workout"
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  emptyGuide: { gap: spacing.xs, paddingVertical: spacing.lg },
  emptyActions: { gap: spacing.sm, marginTop: spacing.md },
  safe: { flex: 1, backgroundColor: colors.background },
  keyboardAvoid: { flex: 1 },
  scroll: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.md },
  subtitle: {
    ...type.bodySm,
    color: colors.textMuted,
    lineHeight: 20,
  },
  exerciseCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.lg,
  },
  exerciseCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  indexBadge: {
    width: 32,
    height: 32,
    borderRadius: circle(32),
    backgroundColor: colors.surface2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  exerciseInfo: { flex: 1 },
  exerciseName: {
    ...type.bodyStrong,
    color: colors.textPrimary,
  },
  exerciseMuscle: {
    marginTop: spacing.xxs,
  },
  controls: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
  },
  controlGroup: {
    gap: spacing.xs,
    alignItems: 'center',
    minWidth: 70,
  },
  controlLabel: {
    textAlign: 'center',
  },
  repRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  repFieldContainer: {
    width: 40,
    gap: 0,
  },
  repField: {
    borderRadius: radius.sm,
    minHeight: 34,
  },
  repInput: {
    paddingHorizontal: spacing.xs,
    paddingVertical: 0,
    textAlign: 'center',
  },
  repSep: {
    fontSize: fontSize.sm,
    color: colors.textMuted,
  },
  weightFieldContainer: {
    width: 64,
    gap: 0,
  },
  weightField: {
    borderRadius: radius.sm,
    minHeight: 34,
  },
  weightInput: {
    paddingHorizontal: spacing.xs,
    paddingVertical: 0,
    textAlign: 'center',
  },
  footer: {
    padding: spacing.lg,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    gap: spacing.sm,
  },

  // Travel mode chip + modal
  travelTitle: { ...type.title, color: colors.textPrimary },
  travelSub: { ...type.bodySm, color: colors.textSecondary },
  // D156 ruling 7: the two presets sit in their own row above the six kind
  // chips, side by side rather than stretched full-width like the kind
  // list below.
  kitPresetRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  travelOptions: { gap: spacing.sm },
  travelOptionChip: { alignSelf: 'stretch', borderRadius: radius.md },
  travelActions: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.xs },
  travelAction: { flex: 1 },
});

// CP-10 batch G (2026-07-11): the frozen `styles` block above stays byte-
// identical. This mirrors ONLY the colour/fontSize/type-bearing sub-
// properties of the matching frozen style, at identical rest values, so the
// screen carries no static island under a live theme toggle. Pure layout
// keys (flex/gap/padding/borderWidth/borderRadius/borderStyle, no token) and
// fontWeight/lineHeight (not part of the live theme table) are correctly
// omitted -- there is nothing to unfreeze for them. Same pattern as
// DebugLogScreen.js's buildLiveStyles (batch F).
function buildLiveStyles(t) {
  return {
    safe: { backgroundColor: t.colors.background },
    subtitle: { ...t.type.bodySm, color: t.colors.textMuted },
    exerciseCard: { backgroundColor: t.colors.surface },
    indexBadge: { backgroundColor: t.colors.surface2 },
    exerciseName: { ...t.type.bodyStrong, color: t.colors.textPrimary },
    repSep: { fontSize: t.fontSize.sm, color: t.colors.textMuted },
    footer: { borderTopColor: t.colors.border },
    travelTitle: { ...t.type.title, color: t.colors.textPrimary },
    travelSub: { ...t.type.bodySm, color: t.colors.textSecondary },
  };
}
