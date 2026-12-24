import { appAlert } from '../../AppAlert';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Modal, View, ScrollView, StyleSheet, Platform } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import * as hapticsVocab from '../../../lib/haptics';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { redesignTokens } from '../../../styles/theme';
import useTheme from '../../../hooks/useTheme';
import useStackAtLargeText from '../../../hooks/useStackAtLargeText';
import BottomSheet from '../../BottomSheet';
import Button, { TextAction } from '../../Button';
import TextBesideAction from '../../TextBesideAction';
import Type from '../../Type';
import ExerciseThumb from '../../ExerciseThumb';
import Icon from '../../Icon';
import Press from '../../Press';
import SearchBar from '../../SearchBar';
import { styleLabelFor } from '../../../lib/exercise/stylePools';
import { GLOSSARY } from '../../../lib/coachGlossary';
import { joinSep, plural } from '../../../lib/displayFormat';
import { exerciseMetaLine } from '../../../lib/exerciseDisplay';
import { fuzzySearch } from '../../../lib/exerciseFuzzySearch';
import { fitsEquipment, ruledOutLine } from '../../../lib/exercise/swapSheet';

// LOC-1120 (D2, rows R89, R90, R216, R228, R233, R287, R289): the logger's
// secondary surfaces on the approved kit. Every sheet here is a bottom sheet of
// hairline rows (the same shape as LoggerSheets): `Type` roles for text, the
// shared `Icon` roles for glyphs, `Press` for taps, the shared Button for the
// one primary action. No bordered grey card, no raw icon size, no local type.
//
// The screen keeps every handler and every piece of state and passes them in
// under the same names; this component only renders.

const pv = redesignTokens;

// The shared sheet's own scroll body (`scroll`), never a list of our own inside
// it: a nested ScrollView lost every drag to the sheet's pan gesture, so the rows
// below the fold could not be reached (seen on the emulator, 2026-12-24). The one
// View keeps the body's gap from opening between the head and the rows.
function WorkoutBottomSheet({
  visible, onClose, accessibilityLabel, keyboardAvoiding = false, children,
}) {
  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      keyboardAvoiding={keyboardAvoiding}
      accessibilityLabel={accessibilityLabel}
      scroll
    >
      <View>{children}</View>
    </BottomSheet>
  );
}

/** One hairline row: icon, label, optional detail, optional trailing mark. */
function OptionRow({ icon, label, detail, onPress, a11y, testID, selected, accessibilityRole = 'button', trailing, lockup, disabled = false }) {
  return (
    <Press
      testID={testID}
      style={[styles.row, disabled && styles.rowOff]}
      onPress={onPress}
      disabled={disabled}
      visual={56}
      label={a11y || label}
      accessibilityHint={detail || undefined}
      accessibilityRole={accessibilityRole}
      accessibilityState={disabled ? { disabled: true, ...(selected != null ? { selected } : null) } : (selected != null ? { selected } : undefined)}
    >
      {icon ? <View style={styles.rowIcon}><Icon name={icon} role="row" /></View> : null}
      <View style={styles.rowText}>
        {lockup || <Type role="label">{label}</Type>}
        {detail ? <Type role="detail" tone="muted">{detail}</Type> : null}
      </View>
      {trailing || (selected ? <Icon name="check" role="row" /> : null)}
    </Press>
  );
}

function SheetHead({ title, explainer }) {
  return (
    <>
      <Type role="sheetTitle" accessibilityRole="header">{title}</Type>
      {explainer ? <Type role="sub" tone="muted" style={styles.explainer}>{explainer}</Type> : null}
    </>
  );
}

/**
 * The shared "heads-up" sheet: a title with a glyph, one plain sentence, an
 * optional list (the members of a group), numbered steps, a tip, the one
 * primary action and quiet text actions. The superset, circuit and per-side
 * walkthroughs and the stale-workout prompt all draw through it.
 *
 * D36a (item 17 modal tails, ruled 2026-07-10): it stays a raw Modal (an
 * education moment with its own scroll behaviour, not a BottomSheet candidate),
 * and its bottom padding is widened by the safe-area inset, so the actions
 * never sit under the gesture bar.
 */
function InfoSheet({
  visible, onClose, a11y, icon, title, subtitle, members, steps, tip, insets, reduceMotion,
  primaryLabel, primaryA11y, onPrimary, secondaryLabel, onSecondary, actions,
}) {
  const t = useTheme();
  // Large text: the sibling actions stack, one to a line, centred (the kit's pairing rule).
  const stackActions = useStackAtLargeText();
  return (
    <Modal
      visible={visible}
      transparent
      animationType={reduceMotion ? 'none' : 'fade'}
      onRequestClose={onClose}
    >
      {visible ? (
        <View style={[styles.supOverlay, { backgroundColor: t.colors.scrim }]}>
          <View style={[styles.supSheet, { backgroundColor: t.colors.background }]} accessibilityLabel={a11y || title}>
            <ScrollView
              style={styles.supSheetScroll}
              contentContainerStyle={[styles.supSheetContent, { paddingBottom: Math.max(pv.space.xl, insets.bottom + pv.space.lg) }]}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              <View style={styles.infoTitle}>
                {icon ? <Icon name={icon} role="control" /> : null}
                <View style={styles.rowText}><Type role="sheetTitle" accessibilityRole="header">{title}</Type></View>
              </View>
              {subtitle ? <Type role="body" tone="muted" paragraph style={styles.explainer}>{subtitle}</Type> : null}
              {members && members.length ? (
                <View style={styles.list}>
                  {members.map((name, i) => (
                    <View key={`${i}-${name}`} style={styles.listRow}>
                      <Type role="valueSmall" tone="muted" style={styles.listNum}>{i + 1}</Type>
                      <View style={styles.rowText}><Type role="label" numberOfLines={2}>{name}</Type></View>
                    </View>
                  ))}
                </View>
              ) : null}
              {steps && steps.length ? (
                <View style={styles.list}>
                  {steps.map((text, i) => (
                    <View key={text} style={styles.listRow}>
                      <Type role="valueSmall" tone="muted" style={styles.listNum}>{i + 1}</Type>
                      <View style={styles.rowText}><Type role="body" paragraph>{text}</Type></View>
                    </View>
                  ))}
                </View>
              ) : null}
              {tip ? <Type role="sub" tone="muted" paragraph style={styles.explainer}>{tip}</Type> : null}
              <Button
                variant="primary"
                title={primaryLabel}
                accessibilityLabel={primaryA11y || primaryLabel}
                onPress={onPrimary}
                style={styles.primary}
              />
              {secondaryLabel ? (
                <Button
                  variant="secondary"
                  title={secondaryLabel}
                  onPress={onSecondary}
                  style={styles.secondary}
                />
              ) : null}
              {actions && actions.length ? (
                <View style={stackActions ? styles.actionsStacked : styles.actions}>
                  {actions.map((a) => (
                    // Lane T (2026-12-20): `kind` says what the action is: 'action' (in place, compact outlined)
                    // or 'door' (goes somewhere, chevron); absent keeps the quiet text (Discard stays text).
                    a.kind === 'action'
                      ? <Button key={a.label} title={a.label} variant="secondary" size="sm" fullWidth={false} onPress={a.onPress} accessibilityLabel={a.a11y || a.label} />
                      : a.kind === 'door'
                        ? <Button key={a.label} title={a.label} variant="secondary" size="sm" fullWidth={false} trailingIcon="chevron-forward" onPress={a.onPress} accessibilityLabel={a.a11y || a.label} />
                        : <TextAction key={a.label} label={a.label} icon={a.icon} onPress={a.onPress} accessibilityLabel={a.a11y || a.label} />
                  ))}
                </View>
              ) : null}
            </ScrollView>
          </View>
        </View>
      ) : null}
    </Modal>
  );
}

function SessionSheets({
  supersetHeadsUp,
  insets,
  setSupersetHeadsUp,
  headsUpIsCircuit,
  headsUpStations,
  headsUpCircuitBody,
  headsUpRestWords,
  handleTogglePair,
  handleOpenSwap,
  unilateralSuggest,
  setUnilateralSuggest,
  exercise,
  unilateralWalkthroughSeenRef,
  handleUnilateralAnswer,
  showStaleModal,
  setShowStaleModal,
  updateLastActivity,
  handleFinishWorkout,
  confirmDiscard,
  showSetTypePicker,
  setShowSetTypePicker,
  setCurrentSet,
  currentSet,
  showOverflow,
  setShowOverflow,
  setShowNotesSheet,
  workAroundSwapRef,
  navigation,
  workAroundPreselect,
  // The More sheet's first rows (warm-ups, Film a set, Why this target), built by the screen: [{ key, label, detail, icon, onPress, testID, a11y }].
  exerciseRows = [],
  currentExerciseIndex,
  workoutExercises,
  unilateralExercises,
  canUseLastSession,
  handleUseLastSession,
  isLastExercise,
  isPairedWithNext,
  timeCrunchActive,
  handleTimeCrunch,
  handleRevertTimeCrunch,
  timeCrunchMsg,
  handleRemoveExercise,
  // D229 addendum 14: the door to the videos this workout holds, shown only
  // when there are any. It is NEVER withheld by calm mode or an open ED flag
  // (the logger hands it the count and the opener always): viewing, keeping
  // and deleting your own videos is never withheld; only Film is gated.
  clipCount = 0,
  onOpenClips = null,
  showSwapModal,
  setSwapStylePoolKey,
  setSwapStyleShowAll,
  setShowSwapModal,
  swapNarrowedCount,
  swapStylePoolKey,
  swapStyleShowAll,
  swapClosedList,
  swapCandidates,
  swapLibrary = null,
  handleConfirmSwap,
  swapUnavailable,
  setPickerMode,
  setShowExercisePicker,
  UNILATERAL_WALKTHROUGH_SEEN_KEY,
  SET_TYPE_OPTIONS,
  reduceMotion,
}) {
  const closeSwap = () => {
    workAroundSwapRef.current = false;
    setSwapStylePoolKey(null);
    setSwapStyleShowAll(false);
    setShowSwapModal(false);
  };
  // iOS refuses to present the picker while the swap sheet is still going away (two stacked native modals), so there it
  // opens from the sheet's onDismiss, as RoutineDetailScreen does. The timer covers a dismissal that is never reported.
  const pickerPendingRef = useRef(null);
  const openPendingPicker = () => {
    if (!pickerPendingRef.current) return;
    clearTimeout(pickerPendingRef.current);
    pickerPendingRef.current = null;
    setShowExercisePicker(true);
  };
  const openSwapPicker = () => {
    setShowSwapModal(false);
    if (Platform.OS !== 'ios') { setShowExercisePicker(true); return; }
    pickerPendingRef.current = setTimeout(openPendingPicker, 900);
  };
  useEffect(() => () => clearTimeout(pickerPendingRef.current), []);
  // The swap sheet is one list: the suggestions, then every other exercise, with one search over all of them.
  const [swapQuery, setSwapQuery] = useState('');
  const [swapShowOut, setSwapShowOut] = useState(false);
  const [swapPick, setSwapPick] = useState(null);
  useEffect(() => { setSwapQuery(''); setSwapShowOut(false); setSwapPick(null); }, [showSwapModal]);
  // A pick from outside a style plan's pool is the person's own choice, so the pool is lifted first and the pick follows
  // on the next render (handleConfirmSwap records the reason from that flag).
  function pickSwap(ex, fromLibrary) {
    if (fromLibrary && swapStylePoolKey && !swapStyleShowAll) { setSwapStyleShowAll(true); setSwapPick(ex); return; }
    handleConfirmSwap(ex);
  }
  useEffect(() => {
    if (!swapPick || !swapStyleShowAll) return;
    setSwapPick(null);
    handleConfirmSwap(swapPick);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [swapPick, swapStyleShowAll]);
  const swapRows = useMemo(() => {
    if (!showSwapModal) return [];
    const q = swapQuery.trim();
    const rows = [];
    const suggested = new Set(swapCandidates.map((c) => c.exercise.id));
    if (!q) {
      if (swapCandidates.length) {
        rows.push({ kind: 'head', key: 'h-suggested', title: 'Suggested' });
        swapCandidates.forEach((c) => rows.push({
          kind: 'suggested', key: `s-${c.exercise.id}`, exercise: c.exercise, line: c.line || c.reason, figure: c.figure,
          tag: c.line ? (c.line.startsWith(c.personal?.tag) ? null : c.personal?.tag) : c.personal?.tag,
        }));
      } else if (!swapClosedList || swapUnavailable) rows.push({ kind: 'none', key: 'none' });
    }
    const all = swapLibrary?.exercises ?? [];
    if (!swapUnavailable && (all.length || swapClosedList)) {
      const found = q ? fuzzySearch(all, q, (e) => e.name, { getAliases: (e) => e.aliases }) : all.filter((e) => !suggested.has(e.id));
      // What cannot be picked, or needs other equipment, is counted under the heading with one tap to see it, never
      // dropped in silence. A search shows what the plan rules out too, with the reason, since it was asked for.
      const outOfKit = (e) => !fitsEquipment(e, swapLibrary?.equipment);
      const held = (e) => !q && !!swapLibrary?.held?.has(e.id);
      const open = found.filter((e) => !outOfKit(e) && !held(e));
      const kit = found.filter(outOfKit);
      const plan = found.filter((e) => !outOfKit(e) && held(e));
      const outNote = [
        kit.length ? `${kit.length.toLocaleString('en-GB')} not in your equipment` : null,
        plan.length ? `${plan.length.toLocaleString('en-GB')} more, most ruled out by your plan's checks` : null,
      ].filter(Boolean).join(', ');
      rows.push({
        kind: 'head',
        key: 'h-all',
        title: swapClosedList ? 'A different exercise for today' : 'All exercises',
        note: q && !found.length ? 'Nothing matches that search.'
          : swapClosedList ? "This plan sets the swaps for this exercise so your block stays balanced." : null,
      });
      if (outNote) rows.push({ kind: 'out', key: 'out', note: outNote });
      (swapShowOut ? [...open, ...kit, ...plan] : open).forEach((e) => rows.push({ kind: 'any', key: `a-${e.id}`, exercise: e }));
    }
    return rows;
  }, [showSwapModal, swapQuery, swapShowOut, swapCandidates, swapLibrary, swapClosedList, swapUnavailable]);
  const isUnilateral = exercise?.id != null && unilateralExercises.has(exercise.id);
  return (
    <>
        {/* Superset / giant-set heads-up modal, appears once per group when the
            user lands on a grouped exercise. Educational for first-timers,
            and gives a clear out (unlink or swap) if they're not set up
            for it today. Lists one numbered row per member, so a pair shows
            two and a giant set 3+. F-13 (docs/final-certification-2026-09-05/
            07-FINDINGS.md, evidence A4): a CIRCUIT forks on the group's
            stored kind, never its size - own title, own body, no Unlink. */}
        <InfoSheet
          insets={insets}
          reduceMotion={reduceMotion}
          visible={!!supersetHeadsUp}
          onClose={() => setSupersetHeadsUp(null)}
          icon={headsUpIsCircuit ? 'repeat' : 'link'}
          title={headsUpIsCircuit
            ? 'Circuit coming up'
            : (headsUpStations > 2 ? 'Giant set coming up' : 'Superset coming up')}
          subtitle={supersetHeadsUp ? (headsUpIsCircuit
            ? headsUpCircuitBody
            : (headsUpStations > 2
              ? `${supersetHeadsUp.memberNames.length} exercises done back-to-back with no rest between them.`
              : 'Two exercises done back-to-back with no rest between them.')) : null}
          members={supersetHeadsUp?.memberNames ?? []}
          steps={supersetHeadsUp ? [
            'Set up every station now if you can.',
            headsUpIsCircuit ? 'Do all reps at the first station.' : 'Do all reps of the first exercise.',
            headsUpIsCircuit ? 'Move straight to the next station. No rest between stations.' : 'Move straight to the next. No rest between.',
            headsUpIsCircuit
              ? `After the last station, rest${headsUpRestWords ? ` ${headsUpRestWords}` : ''}, then start the next round.`
              : 'After the last one, rest the full rest period, then repeat.',
          ] : []}
          tip={headsUpIsCircuit
            ? 'Tip: if a station is taken, carry on with the next one and come back to it. To change the circuit, edit it in your plan.'
            : 'Tip: if you cannot grab every station right now, unlink and do them as normal sets.'}
          primaryLabel="Got it, start"
          onPrimary={() => setSupersetHeadsUp(null)}
          actions={[
            // F-13 (evidence A4): NO Unlink on a circuit. Unlinking a circuit
            // mid-session would leave the athlete doing straight sets against
            // a plan that still says circuit; a circuit is changed in the
            // plan, not broken apart here. A superset or giant set keeps it.
            ...(headsUpIsCircuit ? [] : [{
              label: 'Unlink',
              kind: 'action',
              a11y: 'Unlink the superset',
              onPress: () => {
                handleTogglePair(); // unpair
                setSupersetHeadsUp(null);
              },
            }]),
            {
              label: 'Swap exercise',
              kind: 'door',
              onPress: () => {
                setSupersetHeadsUp(null);
                handleOpenSwap();
              },
            },
          ]}
        />

        {/* D9 unilateral (per-side) FULL walkthrough - shown only the very
            first time the suggestion ever fires for this user
            (unilateralWalkthroughSeenRef / UNILATERAL_WALKTHROUGH_SEEN_KEY);
            every later unilateral exercise gets a quick appAlert confirm
            only (see the suggestion effect in the screen). "No, log as
            normal" still counts as answered: the choice sticks per exercise
            either way, so the suggestion never repeats for THIS exercise
            regardless of which button is tapped. */}
        {(() => {
          const isCompound = exercise?.compoundIsolation === 'compound';
          const answerAndClose = (turnOn) => {
            const id = unilateralSuggest.exerciseId;
            setUnilateralSuggest(null);
            unilateralWalkthroughSeenRef.current = true;
            AsyncStorage.setItem(UNILATERAL_WALKTHROUGH_SEEN_KEY, 'true').catch(() => {});
            handleUnilateralAnswer(id, turnOn);
          };
          return (
            <InfoSheet
              insets={insets}
              reduceMotion={reduceMotion}
              visible={!!unilateralSuggest}
              onClose={() => setUnilateralSuggest(null)}
              icon="repeat"
              title="Log this one side at a time?"
              subtitle={unilateralSuggest ? `${unilateralSuggest.exerciseName} is usually trained one side at a time.` : null}
              members={['First side', 'Other side']}
              steps={[
                'Do your first side, then tap the check.',
                isCompound
                  ? 'Half your normal rest, then do the same reps on your other side.'
                  : 'Switch sides when you are ready, with no forced timer, then do the same reps.',
                'Tap the check again to log the other side: one more tap on the same control.',
                isCompound
                  ? 'It logs as one set. Rest as normal, then your next set.'
                  : 'It logs as one set. Rest as normal once both sides are done.',
              ]}
              tip="Tip: change your mind any time from this exercise's options menu."
              primaryLabel="Yes, log per side"
              onPrimary={() => answerAndClose(true)}
              secondaryLabel="No, log as normal"
              onSecondary={() => answerAndClose(false)}
            />
          );
        })()}

        {/* Stale workout recovery */}
        <InfoSheet
          insets={insets}
          reduceMotion={reduceMotion}
          visible={!!showStaleModal}
          onClose={() => setShowStaleModal(false)}
          icon="time-outline"
          title="Resume workout?"
          subtitle="This workout has been inactive for a while. What would you like to do?"
          primaryLabel="Resume"
          primaryA11y="Resume workout"
          onPrimary={() => { updateLastActivity(); setShowStaleModal(false); }}
          secondaryLabel="Finish workout"
          onSecondary={() => { setShowStaleModal(false); handleFinishWorkout(); }}
          actions={[{
            label: 'Discard',
            a11y: 'Discard workout',
            onPress: () => { confirmDiscard('ActiveWorkoutScreen.discardStale'); },
          }]}
        />

        {/* R4 (D64): the per-side confirm sheet is RETIRED. Side one is
            captured by the "Log set" tap itself (startPerSide), and side two
            commits from the same permanent bar primary, relabelled "Log
            other side". What renders here is only the compact BETWEEN-SIDES
            banner (in the screen), never a sheet over the inputs. */}

        {/* Set Type Picker Bottom Sheet */}
        <WorkoutBottomSheet
          visible={showSetTypePicker}
          onClose={() => setShowSetTypePicker(false)}
          accessibilityLabel="Set type"
        >
          {showSetTypePicker ? (
            <>
              <SheetHead
                title="Set type"
                explainer="Pick how this set was done. Working sets and intensity techniques count towards your training; warm-ups do not. This helps Volyume read the workout correctly."
              />
              {/* P9: the radios group so TalkBack announces position context
                  ("2 of 5") while each row keeps its own label and state. */}
              <View accessibilityRole="radiogroup" style={styles.rows}>
                {SET_TYPE_OPTIONS.map((opt) => (
                  <OptionRow
                    key={opt.value}
                    label={opt.label}
                    detail={opt.description}
                    selected={currentSet.setType === opt.value}
                    accessibilityRole="radio"
                    a11y={`${opt.label}. ${opt.description}`}
                    onPress={() => {
                      hapticsVocab.selection();
                      setCurrentSet((s) => ({ ...s, setType: opt.value }));
                      setShowSetTypePicker(false);
                    }}
                  />
                ))}
              </View>
            </>
          ) : null}
        </WorkoutBottomSheet>

        {/* The warm-up ramp sheet that used to sit here is gone (slice W, 2026-12-18): "Add warm-up sets" (the first row of the More sheet
            since 19 Dec 2026) lines the ramp up in one tap, with no second sheet in between. Warm-ups are still pull, never push, and
            nothing is logged for the user. */}

        {/* Exercise overflow sheet (COMP-001): secondary and destructive
            exercise actions, off the permanent surface. Remove keeps its
            own confirm alert inside handleRemoveExercise. */}
        <WorkoutBottomSheet
          visible={showOverflow}
          onClose={() => setShowOverflow(false)}
          accessibilityLabel="Exercise options"
        >
          {showOverflow ? (
            <>
              <SheetHead title={exercise?.name} />
              <View style={styles.rows}>
                {/* Slice 4 (2026-12-18): the rows are grouped under three plain headings so a lifter can find a row by what it
                    acts on. Wording, handlers and the order inside each group are as they were. */}
                <Type role="detailSmall" tone="muted" accessibilityRole="header" style={styles.groupHead}>This exercise</Type>
                {/* Owner review on the phone, 19 Dec 2026 ("all the buttons are off screen"): the header's toolbar is four fixed
                    cells (Guide, History, Records, More), and what no longer fits there opens here, first: Swap exercise (it left
                    the toolbar, owner: "Why do we need swap there when there is more also"), then, in the
                    screen's order, Add warm-up sets (or Add another warm-up), Skip warm-ups, Film a set, Why this target. Each
                    row is present only when the screen passes it. Rest length is not here: the rest panel is rest's one home
                    ("Why have we got rest under more when the same function is on the rest bar"). */}
                <OptionRow
                  icon="swap-horizontal-outline"
                  label="Swap exercise"
                  testID="volyume-menu-swap"
                  a11y="Swap exercise"
                  onPress={() => { setShowOverflow(false); handleOpenSwap(); }}
                />
                {(exerciseRows || []).map((row) => (
                  <OptionRow
                    key={row.key}
                    icon={row.icon}
                    label={row.label}
                    detail={row.detail || undefined}
                    a11y={row.a11y}
                    testID={row.testID}
                    onPress={() => { setShowOverflow(false); row.onPress(); }}
                  />
                ))}
                {/* CC29 (section 17): "this movement is a problem today" -
                    substitute now via the ordinary swap sheet, and the option
                    to note a temporary change through the standard How you
                    train flow. No pain scales, no per-set questions.
                    CC33 close-out: the words a person actually uses; "I can't
                    do this" is a first-class answer. */}
                <OptionRow
                  icon="body-outline"
                  label="I cannot do this"
                  onPress={() => {
                    setShowOverflow(false);
                    appAlert(
                      exercise?.name ? `Cannot do ${exercise.name}?` : 'Cannot do this exercise?',
                      'Volyume will swap it for another exercise that works the same muscle group. Choose whether that is just for today, or from now on.',
                      [
                        { text: 'Cancel', style: 'cancel' },
                        { text: 'Just for today', onPress: () => { workAroundSwapRef.current = true; handleOpenSwap(); } },
                        {
                          text: 'From now on',
                          onPress: () => {
                            // T2-11: navigates only, pre-filled from this
                            // exercise's own driving conflict
                            // (workAroundPreselect); "Just for today" above
                            // opens the sheet with workAroundSwapRef set, so
                            // the swap records cause 'constraint'.
                            try {
                              navigation.navigate('HowYouTrain', workAroundPreselect ? { preselect: workAroundPreselect } : undefined);
                            } catch (_e) { /* best effort */ }
                          },
                        },
                      ],
                    );
                  }}
                  a11y={exercise?.name ? `I cannot do ${exercise.name} today` : 'I cannot do this exercise today'}
                />
                {/* D9: per-exercise "log per side" preference. Shown only for
                    metadata-flagged unilateral exercises - the manual override
                    alongside the one-time suggestion prompt; flipping it here
                    never re-shows that prompt. */}
                {exercise?.laterality === 'unilateral' ? (
                  <OptionRow
                    icon={isUnilateral ? 'repeat' : 'repeat-outline'}
                    label={isUnilateral ? 'Logging per side' : 'Log per side'}
                    detail="One side, then the other. Still counts as one set."
                    a11y={isUnilateral ? 'Stop logging this exercise per side' : 'Log this exercise per side'}
                    onPress={() => {
                      setShowOverflow(false);
                      handleUnilateralAnswer(exercise.id, !isUnilateral);
                    }}
                  />
                ) : null}
                {canUseLastSession ? (
                  <OptionRow
                    icon="time-outline"
                    label="Use last workout"
                    detail="Fill the pending sets from last time"
                    onPress={() => { setShowOverflow(false); handleUseLastSession(); }}
                  />
                ) : null}
                {!isLastExercise ? (
                  <OptionRow
                    icon={isPairedWithNext ? 'link' : 'link-outline'}
                    label={isPairedWithNext ? 'Unpair superset' : 'Pair as superset'}
                    a11y={isPairedWithNext ? 'Unpair from next exercise' : 'Pair as superset with next exercise'}
                    onPress={() => { setShowOverflow(false); handleTogglePair(); }}
                  />
                ) : null}
                <OptionRow
                  icon="trash-outline"
                  label="Remove exercise"
                  a11y="Remove exercise from workout"
                  onPress={() => { setShowOverflow(false); handleRemoveExercise(); }}
                />
                {/* The heading is always drawn: the Session note row is always present under it. */}
                <Type role="detailSmall" tone="muted" accessibilityRole="header" style={styles.groupHead}>This workout</Type>
                {/* The session note left the header's toolbar (owner, 19 Dec 2026) and opens from here: it belongs to the
                    workout, not to one exercise. */}
                <OptionRow
                  icon="create-outline"
                  label="Workout note"
                  testID="volyume-tool-notes"
                  onPress={() => { setShowOverflow(false); setShowNotesSheet(true); }}
                />
                {!timeCrunchActive && workoutExercises.length > currentExerciseIndex + 1 ? (
                  <OptionRow
                    icon="timer-outline"
                    label="Shorten workout"
                    detail="Shortens the rest of today's workout to fit the time you have left. Undo any time."
                    onPress={() => { setShowOverflow(false); handleTimeCrunch(); }}
                  />
                ) : null}
                {timeCrunchActive ? (
                  <OptionRow
                    icon="refresh-outline"
                    label="Undo shortening"
                    detail={timeCrunchMsg || undefined}
                    onPress={() => { setShowOverflow(false); handleRevertTimeCrunch(); }}
                  />
                ) : null}
                {/* D229 addendum 14 (founder: "where they can find it
                    after"): the videos this workout holds, as a door in the
                    exercise's options, present only once there is one. */}
                {clipCount > 0 && onOpenClips ? (
                  <OptionRow
                    icon="videocam-outline"
                    label={`Your videos · ${clipCount}`}
                    a11y={`Your videos, ${clipCount}`}
                    testID="volyume-row-your-videos"
                    onPress={() => { setShowOverflow(false); onOpenClips(); }}
                  />
                ) : null}
                <Type role="detailSmall" tone="muted" accessibilityRole="header" style={styles.groupHead}>Help</Type>
                {/* R3 rebuild (founder ruling 2026-07-12): beginner education
                    left the set card for this named row - the card carries the
                    set, never a lesson. Same glossary copy, on demand. */}
                <OptionRow
                  icon="help-circle-outline"
                  label="How logging works"
                  onPress={() => {
                    setShowOverflow(false);
                    appAlert(
                      'How logging works',
                      `${GLOSSARY.rep} ${GLOSSARY.set} Enter weight and reps, then tap the check when done. The buttons under the name open the guide and your history and records, and More, where swapping the exercise, warm-ups, the workout note and the other options are. Rest is adjusted on the rest panel.`,
                    );
                  }}
                />
              </View>
            </>
          ) : null}
        </WorkoutBottomSheet>

        {/* The exercise info sheet (the Guide) is retired from the logger: Guide, History and Records are the full-screen
            exercise detail (LOC-960 piece 2, plan D1; src/screens/WorkoutExerciseDetailScreen.js, with the Guide content in
            components/workout/exerciseDetail/GuideBody.js). */}

        {/* Exercise Swap Modal */}
        <Modal visible={showSwapModal} animationType={reduceMotion ? 'none' : 'slide'} presentationStyle={Platform.OS === 'ios' ? 'pageSheet' : undefined} onRequestClose={closeSwap} onDismiss={openPendingPicker}>
          {showSwapModal ? (
            <>
          {/* Nested provider: a core RN <Modal> presents in its own window on
              iOS and would otherwise read top:0, jamming the swap list against
              the status bar / Dynamic Island. */}
          <SafeAreaProvider>
          <SafeAreaView style={styles.swapSafe} edges={['top', 'bottom']}>
            <View style={styles.swapHeader}>
              <View style={styles.rowText}>
                <Type role="sheetTitle" accessibilityRole="header">Swap exercise</Type>
                <Type role="sub" tone="muted" numberOfLines={2}>{exercise?.name}</Type>
              </View>
              <Press style={styles.swapClose} onPress={closeSwap} label="Close swap" visual={24}>
                <Icon name="close" role="control" />
              </Press>
            </View>
            <View style={styles.swapNotes}>
              {/* Brief section 6 / decision 2: a swap in a workout is for this workout only.
                  Whether it becomes part of the routine is asked once, at finish. The note keeps
                  the founder's NA-wr-3 clause (logged sets count towards the new exercise's own
                  muscle). */}
              <Type role="sub" tone="muted" paragraph>Choose a close match for today. Your plan is not changed, and sets you log count towards the new exercise's own muscle in your weekly volume.</Type>
              {/* T2-08 (D112 R5, closes audit T2-08): the ranked list narrows
                  silently against the user's capability rules (rankPersonalised
                  -> isEligibleExercise); this says so instead, visibility only -
                  ranking and filtering are unchanged. */}
              {swapNarrowedCount > 0 ? (
                <Type role="sub" tone="muted" paragraph>
                  {swapNarrowedCount} {plural(swapNarrowedCount, 'movement')} left out for your limitations.
                </Type>
              ) : null}
              {/* EL-11: user intent outranks inference - the pool is a default,
                  never a hidden restriction, so "Show all exercises" is always
                  one tap away while it applies. */}
              {swapStylePoolKey && !swapStyleShowAll && !swapClosedList ? (
                <TextBesideAction
                  action={(
                  <Button title="Show all exercises" variant="tertiary" size="sm" fullWidth={false} trailingIcon="chevron-down" onPress={() => handleOpenSwap({ relaxStyle: true })} accessibilityLabel="Show all exercises" />
                  )}
                >
                  <Type role="sub" tone="muted">Showing {styleLabelFor(swapStylePoolKey)} exercises</Type>
                </TextBesideAction>
              ) : null}
            </View>
            <SearchBar
              value={swapQuery}
              onChangeText={setSwapQuery}
              placeholder="Search all exercises"
              style={styles.swapSearch}
              testID="volyume-swap-search"
            />
            <FlashList
              data={swapRows}
              keyExtractor={(row) => row.key}
              getItemType={(row) => row.kind}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="on-drag"
              // A new search opens at its best match, not part-way down (FlashList 2 keeps the old top row in view otherwise).
              maintainVisibleContentPosition={{ disabled: true }}
              contentContainerStyle={styles.swapListContent}
              renderItem={({ item: row }) => {
                if (row.kind === 'head') {
                  return (
                    <View style={styles.swapHead}>
                      <Type role="labelStrong" accessibilityRole="header">{row.title}</Type>
                      {row.note ? <Type role="detail" tone="muted">{row.note}</Type> : null}
                    </View>
                  );
                }
                if (row.kind === 'out') {
                  return (
                    <View style={styles.swapItem}>
                      <Type role="detail" tone="muted" style={styles.rowText}>{row.note}</Type>
                      <TextAction label={swapShowOut ? 'Hide' : 'Show'} onPress={() => setSwapShowOut((on) => !on)} accessibilityLabel={`${swapShowOut ? 'Hide' : 'Show'} ${row.note}`} />
                    </View>
                  );
                }
                if (row.kind === 'none') {
                  return (
                    <View style={styles.swapEmpty}>
                      {swapUnavailable || swapClosedList ? null : (
                        <Type role="label">
                          {swapNarrowedCount > 0 ? 'No close matches within your limitations.' : 'No close matches yet'}
                        </Type>
                      )}
                      <Type role="sub" tone="muted" paragraph>
                        {swapUnavailable
                          ? 'Swaps are not available right now. Try again in a moment.'
                          : 'Search the full library instead.'}
                      </Type>
                    </View>
                  );
                }
                const ex = row.exercise;
                const why = row.kind === 'any' ? swapLibrary?.why?.(ex) : null;
                const outside = row.kind === 'any' && !fitsEquipment(ex, swapLibrary?.equipment);
                // Said beside the exercise, so a pick is never refused after the tap.
                const line = why ? ruledOutLine(why)
                  : row.kind === 'any' ? joinSep(exerciseMetaLine(ex), outside ? 'Not in your equipment' : null) : row.line;
                return (
                  <Press
                    style={styles.swapItem}
                    onPress={() => pickSwap(ex, row.kind === 'any')}
                    disabled={!!why}
                    accessibilityState={{ disabled: !!why }}
                    label={`Swap in ${[ex.name, row.figure, line].filter(Boolean).join('. ')}`}
                  >
                    <ExerciseThumb exercise={ex} />
                    <View style={styles.rowText}>
                      <Type role="label" tone={why ? 'muted' : 'ink'}>{ex.name}</Type>
                      {row.tag ? <Type role="detail" tone="muted">{row.tag}</Type> : null}
                      {line ? <Type role="detail" tone="muted">{line}</Type> : null}
                      {row.figure ? <Type role="detail">{row.figure}</Type> : null}
                    </View>
                  </Press>
                );
              }}
              ListFooterComponent={swapUnavailable ? null : (
                // Not in the list at all: the picker, in swap mode, creates an exercise and shows the ones set aside.
                <View style={styles.swapFooter}>
                  <TextAction
                    label="Add your own exercise"
                    icon="add"
                    onPress={() => {
                      // F-13 / A15: a pick from the FULL library is a deliberate choice from outside the style pool, so
                      // the pool no longer applies to what comes back, or it would be filed causeOverride 'style' and
                      // dropped from preference learning.
                      setSwapStyleShowAll(true);
                      setPickerMode('swap');
                      openSwapPicker();
                    }}
                    accessibilityLabel="Add your own exercise"
                  />
                </View>
              )}
            />
          </SafeAreaView>
          </SafeAreaProvider>
            </>
          ) : null}
        </Modal>
    </>
  );
}

export default SessionSheets;

// Layout only. Colour and type come from the shared parts above; every number
// is on the spacing scale.
const styles = StyleSheet.create({
  explainer: { marginTop: pv.space.xs },
  rows: { marginTop: pv.space.sm },
  groupHead: { marginTop: pv.space.md, marginBottom: pv.space.xs },
  row: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: pv.space.md,
    borderTopWidth: 1,
    borderTopColor: pv.color.rule,
    paddingVertical: pv.space.sm,
  },
  rowIcon: { width: 24, alignItems: 'center' },
  rowText: { flex: 1, minWidth: 0, gap: pv.space.hair },
  supOverlay: { flex: 1, justifyContent: 'flex-end' },
  supSheet: { borderTopLeftRadius: pv.round.sheet, borderTopRightRadius: pv.round.sheet, maxHeight: '88%', overflow: 'hidden' },
  supSheetScroll: { flexShrink: 1, minHeight: 0 },
  supSheetContent: { padding: pv.space.lg, paddingHorizontal: pv.space.xl, gap: pv.space.sm },
  infoTitle: { flexDirection: 'row', alignItems: 'center', gap: pv.space.sm },
  list: { marginTop: pv.space.md },
  listRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: pv.space.md,
    borderTopWidth: 1,
    borderTopColor: pv.color.rule,
    paddingVertical: pv.space.sm,
  },
  listNum: { width: 24 },
  primary: { marginTop: pv.space.lg },
  secondary: { marginTop: pv.space.sm },
  actions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', columnGap: pv.space.md, rowGap: pv.space.sm, marginTop: pv.space.sm },
  actionsStacked: { flexDirection: 'column', alignItems: 'center', rowGap: pv.space.sm, marginTop: pv.space.sm },
  rowOff: { opacity: 0.5 },
  swapSafe: { flex: 1, backgroundColor: pv.color.paper },
  swapHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: pv.space.sm,
    paddingHorizontal: pv.space.xl,
    paddingTop: pv.space.md,
    paddingBottom: pv.space.sm,
  },
  swapClose: { minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center', marginRight: -12 },
  swapNotes: { paddingHorizontal: pv.space.xl, gap: pv.space.sm, paddingBottom: pv.space.sm },
  swapListContent: { paddingHorizontal: pv.space.xl, paddingBottom: pv.space.xl },
  swapItem: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: pv.space.md,
    borderTopWidth: 1,
    borderTopColor: pv.color.rule,
    paddingVertical: pv.space.sm,
  },
  swapSearch: { marginHorizontal: pv.space.xl, marginBottom: pv.space.sm },
  swapHead: { paddingTop: pv.space.md, paddingBottom: pv.space.sm, gap: pv.space.hair },
  swapEmpty: { paddingVertical: pv.space.xl, gap: pv.space.sm },
  swapFooter: { paddingTop: pv.space.md },
});
