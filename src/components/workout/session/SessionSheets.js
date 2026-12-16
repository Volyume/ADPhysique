import { appAlert } from '../../AppAlert';
import { Modal, View, ScrollView, StyleSheet } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import * as hapticsVocab from '../../../lib/haptics';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { redesignTokens } from '../../../styles/theme';
import useTheme from '../../../hooks/useTheme';
import BottomSheet from '../../BottomSheet';
import DragReorderList from '../../DragReorderList';
import Button, { TextAction } from '../../Button';
import Type from '../../Type';
import Icon from '../../Icon';
import Press from '../../Press';
import { SWAP_SCOPE } from '../../../lib/exercise/swapScope';
import { SWAP_SCOPE_OPTIONS, swapScopeHint, slotMuscleChange, swapMuscleNote } from '../../../lib/exercise/swapCarry';
import SegmentedControl from '../../SegmentedControl';
import { styleLabelFor } from '../../../lib/exercise/stylePools';
import { swapAdjacentBlocks } from '../../../lib/reorder';
import { GLOSSARY } from '../../../lib/coachGlossary';
import { warmupRamp, barKgFor } from '../../../lib/warmupRamp';
import { parseDecimalInput } from '../../../lib/parseDecimalInput';
import { plural } from '../../../lib/displayFormat';
import SetLockup from '../../SetLockup';
import { showLoad, loadFigure, unitWord, isPounds } from '../../../lib/gymLoad';

// LOC-1120 (D2, rows R89, R90, R216, R228, R233, R287, R289): the logger's
// secondary surfaces on the approved kit. Every sheet here is a bottom sheet of
// hairline rows (the same shape as LoggerSheets): `Type` roles for text, the
// shared `Icon` roles for glyphs, `Press` for taps, the shared Button for the
// one primary action. No bordered grey card, no raw icon size, no local type.
//
// The screen keeps every handler and every piece of state and passes them in
// under the same names; this component only renders.

const pv = redesignTokens;
const BARBELL_EQUIPMENT = /barbell/i;

// D35: scrollRef/onScroll/onContentSizeChange are optional and undefined
// for every sheet except the reorder sheet below -- they come straight
// from that sheet's useDragAutoScrollBridge() call and are otherwise a
// no-op (RN ignores undefined ref/onScroll/onContentSizeChange props).
function WorkoutSheetScroll({ children, scrollRef, onScroll, onContentSizeChange }) {
  return (
    <ScrollView
      ref={scrollRef}
      onScroll={onScroll}
      onContentSizeChange={onContentSizeChange}
      scrollEventThrottle={onScroll ? 16 : undefined}
      style={styles.sheetScroll}
      contentContainerStyle={styles.sheetScrollBody}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
      {children}
    </ScrollView>
  );
}

function WorkoutBottomSheet({
  visible, onClose, accessibilityLabel, keyboardAvoiding = false, children,
  scrollRef, onScroll, onContentSizeChange,
}) {
  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      keyboardAvoiding={keyboardAvoiding}
      accessibilityLabel={accessibilityLabel}
    >
      <WorkoutSheetScroll scrollRef={scrollRef} onScroll={onScroll} onContentSizeChange={onContentSizeChange}>
        {children}
      </WorkoutSheetScroll>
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
                <View style={styles.actions}>
                  {actions.map((a) => (
                    <TextAction key={a.label} label={a.label} icon={a.icon} onPress={a.onPress} accessibilityLabel={a.a11y || a.label} />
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
  showWarmupRamp,
  setShowWarmupRamp,
  loadWarmupRows,
  rampAnchorRef,
  barWeight,
  units,
  showOverflow,
  setShowOverflow,
  menuRows = [],
  workAroundSwapRef,
  navigation,
  workAroundPreselect,
  openAddExercisePicker,
  currentSGI,
  setShowRestLengthFor,
  currentExerciseIndex,
  workoutExercises,
  setShowReorderSheet,
  unilateralExercises,
  cluster,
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
  showReorderSheet,
  reorderSheetScroll,
  keyForWorkoutExercise,
  handleReorderWorkoutExercises,
  handleSheetMoveExercise,
  showSwapModal,
  setSwapStylePoolKey,
  setSwapStyleShowAll,
  setShowSwapModal,
  swapScopeOffered,
  swapScope,
  chooseSwapScope,
  swapNarrowedCount,
  swapStylePoolKey,
  swapStyleShowAll,
  swapClosedList,
  swapCandidates,
  swapPlanFactsRef,
  activeWorkout,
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
              a11y: 'Unlink the superset',
              onPress: () => {
                handleTogglePair(); // unpair
                setSupersetHeadsUp(null);
              },
            }]),
            {
              label: 'Swap exercise',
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
                explainer="Pick how this set was done. Working sets and intensity techniques count towards your training; warm-ups do not. This helps Volyume read the session correctly."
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

        {/* B8: warm-up set helper. Opens ONLY from the overflow menu (the
            recorded no-auto-suggest decision stands, pull, never push).
            Choosing one suggested set loads it into the set entry as a
            Warm-up via the same setType machinery as the manual picker, and
            lines up the rows after it. Nothing is logged for the user. */}
        <WorkoutBottomSheet
          visible={showWarmupRamp}
          onClose={() => setShowWarmupRamp(false)}
          accessibilityLabel="Warm-up sets"
        >
          {showWarmupRamp ? (() => {
            // Working weight: the entry while it holds a working set;
            // the anchor while the entry holds a ramp row (so reopening
            // mid-ramp shows the SAME ramp, not one computed from the
            // warm-up weight).
            const entryWeight = parseDecimalInput(currentSet.weight);
            const entryIsWorking = (currentSet.setType ?? 'straight') !== 'warmup';
            const working = (entryIsWorking && Number.isFinite(entryWeight) && entryWeight > 0)
              ? entryWeight
              : rampAnchorRef.current;
            const isBarbellLift = BARBELL_EQUIPMENT.test(exercise?.equipment || '');
            const rampUnit = isPounds(units) ? 'lbs' : 'kg';
            const barKg = barKgFor(barWeight, rampUnit);
            const rampRow = (row, onPick) => (
              <OptionRow
                key={`${row.weight}-${row.reps}`}
                icon="flame-outline"
                label="Warm-up"
                a11y={`${row.isBar ? 'Empty bar' : showLoad(row.weight, units)}, ${row.reps} reps. Load as a warm-up set.`}
                onPress={() => { hapticsVocab.selection(); onPick(); setShowWarmupRamp(false); }}
                trailing={row.isBar ? <Type role="detail" tone="muted">Empty bar</Type> : null}
                lockup={<SetLockup weight={loadFigure(row.weight, units)} reps={row.reps} units={unitWord(units)} style={pv.text.valueSmall} />}
              />
            );
            if (!Number.isFinite(working) || working <= 0) {
              // C5-P13-04 (D96): this branch used to be a dead end aimed at
              // the one user who most needs a warm-up: the first-timer, whose
              // weight IS blank. B8 stands (warm-ups are still never suggested
              // automatically); this is the pulled sheet answering honestly.
              // For a barbell lift the empty bar needs no working weight, and
              // it is the same first row warmupRamp itself produces.
              return (
                <>
                  <SheetHead
                    title="Warm-up sets"
                    explainer={isBarbellLift
                      ? 'No working weight yet. Start with the empty bar, then set your working weight and come back for the rest of the ramp. Warm-ups are saved but not counted in your working-set target.'
                      : 'Set your working weight on the set card and your warm-up sets appear here. Warm-ups are saved but not counted in your working-set target.'}
                  />
                  {isBarbellLift ? (
                    <View style={styles.rows}>
                      {rampRow({ weight: barKg, reps: 10, isBar: true }, () => loadWarmupRows([{ weight: barKg, reps: 10, isBar: true }], 0))}
                    </View>
                  ) : null}
                </>
              );
            }
            const rows = warmupRamp(working, { isBarbell: isBarbellLift, barKg, unit: rampUnit });
            if (rows.length === 0) {
              return (
                <SheetHead
                  title="Warm-up sets"
                  explainer={`This is light enough to start at ${showLoad(working, units)}. You can begin with your working set today.`}
                />
              );
            }
            return (
              <>
                <SheetHead
                  title="Warm-up sets"
                  explainer={`Working up to ${showLoad(working, units)}. Choose a warm-up set to load it, then tap Log warm-up. Warm-ups are saved but not counted in your working-set target.`}
                />
                <View style={styles.rows}>
                  {/* The picked row loads and the rows after it are lined up
                      behind it (LOC-860), as the card does. */}
                  {rows.map((row, rowIndex) => rampRow(row, () => loadWarmupRows(rows, rowIndex)))}
                </View>
              </>
            );
          })() : null}
        </WorkoutBottomSheet>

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
                {/* LOC-1100 (owner: reserve overflow menus for genuinely secondary actions): ONE level. The
                    actions the old second menu held (film, remove a set, the rest timer) are rows of this list,
                    built by the screen from what can act now; Previous exercise is a button on the card. */}
                {menuRows.map((row) => (
                  <OptionRow
                    key={row.key}
                    icon={row.icon}
                    label={row.label}
                    detail={row.detail}
                    a11y={row.a11y}
                    testID={row.testID}
                    disabled={!!row.disabled}
                    onPress={() => { setShowOverflow(false); row.onPress(); }}
                  />
                ))}
                <OptionRow
                  icon="swap-horizontal"
                  label="Swap exercise"
                  onPress={() => { setShowOverflow(false); handleOpenSwap(); }}
                />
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
                <OptionRow
                  icon="add-circle-outline"
                  label="Add exercise"
                  a11y="Add exercise to workout"
                  onPress={() => { setShowOverflow(false); openAddExercisePicker(); }}
                />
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
                      `${GLOSSARY.rep} ${GLOSSARY.set} Enter weight and reps, then tap the check when done. Tap the exercise name to see its info and form tips. Use exercise options for warm-ups, swaps and session settings.`,
                    );
                  }}
                />
                {/* D220 addendum 10: the exercise's rest length lives here,
                    off the card (a grouped station rests by the group). */}
                {currentSGI == null ? (
                  <OptionRow
                    icon="timer-outline"
                    label="Rest length"
                    a11y={`Rest length for ${exercise?.name ?? 'this exercise'}`}
                    onPress={() => { setShowOverflow(false); setShowRestLengthFor(currentExerciseIndex); }}
                  />
                ) : null}
                {workoutExercises.length > 1 ? (
                  <OptionRow
                    icon="reorder-three-outline"
                    label="Reorder exercises"
                    onPress={() => { setShowOverflow(false); setShowReorderSheet(true); }}
                  />
                ) : null}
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
                {/* B8 gym basics, strictly pull: the warm-up helper never
                    auto-appears. Hidden mid-cluster: a ramp-row tap rewrites
                    the entry's weight AND set type, and finishCluster commits
                    from the live entry, so the one-tap path would mislog the
                    whole cluster as a light warm-up. */}
                {!cluster && (!exercise?.exerciseType || exercise.exerciseType === 'weight_reps' || exercise.exerciseType === 'weighted_bodyweight') ? (
                  <OptionRow
                    icon="flame-outline"
                    label="Warm-up sets"
                    detail="Suggested light sets up to today's working weight."
                    onPress={() => {
                      setShowOverflow(false);
                      const w = parseDecimalInput(currentSet.weight);
                      if ((currentSet.setType ?? 'straight') !== 'warmup' && Number.isFinite(w) && w > 0) {
                        rampAnchorRef.current = w;
                      }
                      setShowWarmupRamp(true);
                    }}
                  />
                ) : null}
                {canUseLastSession ? (
                  <OptionRow
                    icon="time-outline"
                    label="Use last session"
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
                {!timeCrunchActive && workoutExercises.length > currentExerciseIndex + 1 ? (
                  <OptionRow
                    icon="timer-outline"
                    label="Shorten session"
                    detail="Shortens the rest of today's session to fit the time you have left. Undo any time."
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
                <OptionRow
                  icon="trash-outline"
                  label="Remove exercise"
                  a11y="Remove exercise from workout"
                  onPress={() => { setShowOverflow(false); handleRemoveExercise(); }}
                />
              </View>
            </>
          ) : null}
        </WorkoutBottomSheet>

        {/* Reorder sheet (D32, 2026-07-10, campaign item 20): the whole
            workout as a draggable list, opened from the overflow menu above.
            Block-aware: a superset/giant-set group moves and lands whole
            (src/lib/reorder.js). Every row also carries its own up/down
            chevrons as the accessible move path (drag's handle is hidden from
            screen readers, see DragReorderList's own header comment). Both
            persist through the same setWorkoutExercises ->
            _persistActiveWorkout flow every other order-affecting action
            uses; completed/in-progress sets are untouched (order metadata
            only), and currentExerciseIndex is re-pointed at the same
            exercise after either path. */}
        <WorkoutBottomSheet
          visible={showReorderSheet}
          onClose={() => setShowReorderSheet(false)}
          accessibilityLabel="Reorder exercises"
          scrollRef={reorderSheetScroll.scrollRef}
          onScroll={reorderSheetScroll.onScroll}
          onContentSizeChange={reorderSheetScroll.onContentSizeChange}
        >
          {showReorderSheet ? (
            <>
              <SheetHead
                title="Reorder exercises"
                explainer="Hold and drag the handle, or use the arrows. Exercises in a superset or giant set move together."
              />
              <DragReorderList
                items={workoutExercises}
                keyExtractor={keyForWorkoutExercise}
                getGroupId={(e) => e.supersetGroupId ?? null}
                onReorder={handleReorderWorkoutExercises}
                handleAccessibilityLabel={(e) => `Drag to reorder ${e.exercise?.name ?? 'exercise'}`}
                gap={0}
                scrollRef={reorderSheetScroll.scrollRef}
                scrollOffset={reorderSheetScroll.scrollOffset}
                renderRow={({ item, index }) => {
                  const gid = item.supersetGroupId ?? null;
                  // Same 2-vs-3+ naming the heads-up uses (item 21):
                  // "Superset" for a pair, "Giant set" for three or more.
                  const groupSize = gid != null
                    ? workoutExercises.filter((e) => (e.supersetGroupId ?? null) === gid).length
                    : 0;
                  const rowIsCircuit = item.routineExercise?.groupKind === 'circuit';
                  const canUp = swapAdjacentBlocks(workoutExercises, index, 'up', (e) => e.supersetGroupId ?? null) !== workoutExercises;
                  const canDown = swapAdjacentBlocks(workoutExercises, index, 'down', (e) => e.supersetGroupId ?? null) !== workoutExercises;
                  const setsLogged = item.sets?.length ?? 0;
                  const itemName = item.exercise?.name ?? 'exercise';
                  return (
                    <View style={styles.reorderRow}>
                      <View style={styles.rowText}>
                        <Type role="label" numberOfLines={1}>{item.exercise?.name ?? 'Exercise'}</Type>
                        <Type role="detail" tone="muted">
                          {gid != null
                            ? `${setsLogged} ${plural(setsLogged, 'set')} logged · ${rowIsCircuit ? 'Circuit' : (groupSize > 2 ? 'Giant set' : 'Superset')}`
                            : `${setsLogged} ${plural(setsLogged, 'set')} logged`}
                        </Type>
                      </View>
                      <View style={styles.chevrons}>
                        <Press
                          onPress={() => handleSheetMoveExercise(index, 'up')}
                          disabled={!canUp}
                          style={[styles.moveControl, !canUp && styles.chevronOff]}
                          accessibilityState={{ disabled: !canUp }}
                          label={`Move ${itemName} up`}
                        >
                          <Icon name="chevron-up" role="inline" />
                        </Press>
                        <Press
                          onPress={() => handleSheetMoveExercise(index, 'down')}
                          disabled={!canDown}
                          style={[styles.moveControl, !canDown && styles.chevronOff]}
                          accessibilityState={{ disabled: !canDown }}
                          label={`Move ${itemName} down`}
                        >
                          <Icon name="chevron-down" role="inline" />
                        </Press>
                      </View>
                    </View>
                  );
                }}
              />
            </>
          ) : null}
        </WorkoutBottomSheet>

        {/* The exercise info sheet (the Guide) is retired from the logger: Guide, History and Records are the full-screen
            exercise detail (LOC-960 piece 2, plan D1; src/screens/WorkoutExerciseDetailScreen.js, with the Guide content in
            components/workout/exerciseDetail/GuideBody.js). */}

        {/* Exercise Swap Modal */}
        <Modal visible={showSwapModal} animationType={reduceMotion ? 'none' : 'slide'} onRequestClose={closeSwap}>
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
                <Type role="sub" tone="muted" numberOfLines={1}>{exercise?.name}</Type>
              </View>
              <Press style={styles.swapClose} onPress={closeSwap} label="Close swap" visual={24}>
                <Icon name="close" role="control" />
              </Press>
            </View>
            <View style={styles.swapNotes}>
              {/* D219 lane A4 (design 4.12): where a permanent swap is possible the sheet asks
                  once, "Just this session" or "From now on"; the note keeps the
                  founder's NA-wr-3 clause (logged sets count towards the new
                  exercise's own muscle) in both forms, and says the plan is
                  unchanged only where it cannot change. */}
              <Type role="sub" tone="muted" paragraph>{swapScopeOffered
                ? "Choose a close match. It keeps this slot's sets and reps, and sets you log count towards the new exercise's own muscle in your weekly volume."
                : "Choose a close match for today. Your plan is not changed, and sets you log count towards the new exercise's own muscle in your weekly volume."}</Type>
              {swapScopeOffered ? (
                <>
                  <SegmentedControl
                    options={SWAP_SCOPE_OPTIONS}
                    value={swapScope}
                    onChange={chooseSwapScope}
                    accessibilityLabel="Swap just for this session, or from now on"
                  />
                  <Type role="sub" tone="muted" paragraph>
                    {swapScopeHint(swapScope, { fromName: exercise?.name, surface: 'workout' })}
                  </Type>
                </>
              ) : null}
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
                <View style={styles.poolLine}>
                  <View style={styles.rowText}>
                    <Type role="sub" tone="muted">Showing {styleLabelFor(swapStylePoolKey)} exercises</Type>
                  </View>
                  <TextAction label="Show all exercises" onPress={() => handleOpenSwap({ relaxStyle: true })} accessibilityLabel="Show all exercises" />
                </View>
              ) : null}
            </View>
            <FlashList
              data={swapCandidates}
              extraData={swapScope}
              keyExtractor={(item) => item.exercise.id}
              contentContainerStyle={styles.swapListContent}
              renderItem={({ item }) => {
                // D219 lane A4 (design 4.12): choosing "From now on" for an exercise that
                // trains another primary muscle says what moves, before it is confirmed.
                const muscleMove = swapScope === SWAP_SCOPE.PROGRAMME && swapScopeOffered
                  ? slotMuscleChange({ facts: swapPlanFactsRef.current, routineId: activeWorkout?.routineId, oldExercise: exercise, newExercise: item.exercise })
                  : null;
                return (
                  <Press
                    style={styles.swapItem}
                    onPress={() => handleConfirmSwap(item.exercise)}
                    label={`Swap in ${item.exercise.name}`}
                  >
                    <View style={styles.rowText}>
                      <Type role="label">{item.exercise.name}</Type>
                      {/* C9 Work 5: why this one sits here, in one short line,
                          and only when it is genuinely true of this user. */}
                      {item.personal?.tag ? <Type role="detail" tone="muted">{item.personal.tag}</Type> : null}
                      <Type role="detail" tone="muted">{item.reason}</Type>
                      {muscleMove ? <Type role="detail" tone="muted">{swapMuscleNote(muscleMove)}</Type> : null}
                    </View>
                    <Icon name="chevron" role="inline" />
                  </Press>
                );
              }}
              ListEmptyComponent={
                <View style={styles.swapEmpty}>
                  {swapUnavailable ? null : (
                    <Type role="label">
                      {swapNarrowedCount > 0 ? 'No close matches within your limitations.' : 'No close matches yet'}
                    </Type>
                  )}
                  <Type role="sub" tone="muted" paragraph>
                    {swapUnavailable
                      ? 'Swaps are not available right now. Try again in a moment.'
                      : (swapClosedList ? 'This plan lists no other exercise for this one here.' : 'Search the full library instead.')}
                  </Type>
                </View>
              }
              ListFooterComponent={swapClosedList ? (
                // D227 F1: an authored plan's list is closed, so there is no
                // way out to the full library from here.
                swapUnavailable ? null
                  : <Type role="sub" tone="muted" paragraph style={styles.swapFooter}>This plan offers only the alternatives it lists for this exercise.</Type>
              ) : (
                // Escape hatch from the ranked suggestions: search the whole
                // library or add your own. Always present, so it works whether
                // or not there were candidates.
                <View style={styles.swapFooter}>
                  <TextAction
                    label="Search exercise library"
                    icon="search"
                    onPress={() => {
                      // F-13 / A15: leaving the ranked slate for the FULL
                      // library is a deliberate choice from outside the style
                      // pool, so the pool no longer applies to what comes
                      // back. Without this the swap was still filed
                      // causeOverride 'style' ("staying inside the pool is
                      // not preference") and dropped from preference
                      // learning, which is the opposite of what the user did.
                      setSwapStyleShowAll(true);
                      setShowSwapModal(false);
                      setPickerMode('swap');
                      setShowExercisePicker(true);
                    }}
                    accessibilityLabel="Search exercise library"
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
  sheetScroll: { maxHeight: 560 },
  sheetScrollBody: { paddingHorizontal: pv.space.lg, paddingBottom: pv.space.lg },
  explainer: { marginTop: pv.space.xs },
  rows: { marginTop: pv.space.sm },
  row: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: pv.space.md,
    borderTopWidth: 1,
    borderTopColor: pv.color.line,
    paddingVertical: pv.space.sm,
  },
  rowIcon: { width: 24, alignItems: 'center' },
  rowText: { flex: 1, minWidth: 0, gap: pv.space.hair },
  supOverlay: { flex: 1, justifyContent: 'flex-end' },
  supSheet: { borderTopLeftRadius: pv.round.sheet, borderTopRightRadius: pv.round.sheet, maxHeight: '88%', overflow: 'hidden' },
  supSheetScroll: { flexShrink: 1, minHeight: 0 },
  supSheetContent: { padding: pv.space.lg, gap: pv.space.sm },
  infoTitle: { flexDirection: 'row', alignItems: 'center', gap: pv.space.sm },
  list: { marginTop: pv.space.md },
  listRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: pv.space.md,
    borderTopWidth: 1,
    borderTopColor: pv.color.line,
    paddingVertical: pv.space.sm,
  },
  listNum: { width: 24 },
  primary: { marginTop: pv.space.lg },
  secondary: { marginTop: pv.space.sm },
  actions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: pv.space.lg, marginTop: pv.space.sm },
  reorderRow: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: pv.space.md,
    borderTopWidth: 1,
    borderTopColor: pv.color.line,
    paddingVertical: pv.space.sm,
  },
  chevrons: { flexDirection: 'row' },
  moveControl: { minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  chevronOff: { opacity: 0.3 },
  rowOff: { opacity: 0.5 },
  swapSafe: { flex: 1, backgroundColor: pv.color.paper },
  swapHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: pv.space.sm,
    paddingHorizontal: pv.space.lg,
    paddingTop: pv.space.md,
    paddingBottom: pv.space.sm,
  },
  swapClose: { minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center', marginRight: -12 },
  swapNotes: { paddingHorizontal: pv.space.lg, gap: pv.space.sm, paddingBottom: pv.space.sm },
  poolLine: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: pv.space.sm },
  swapListContent: { paddingHorizontal: pv.space.lg, paddingBottom: pv.space.xl },
  swapItem: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: pv.space.md,
    borderTopWidth: 1,
    borderTopColor: pv.color.line,
    paddingVertical: pv.space.sm,
  },
  swapEmpty: { paddingVertical: pv.space.xl, gap: pv.space.sm },
  swapFooter: { paddingTop: pv.space.md },
});
