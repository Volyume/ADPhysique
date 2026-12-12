/**
 * Source-level regression guard — the single primary CTA state machine.
 *
 * Founder ruling (2026-07-10, verbatim): "After set number of sets it should
 * give a button for next exercise not just show you to do many more sets."
 *
 * RE-PINNED (LOC-863, piece 6 of LOC-855, the logger rebuilt to the approved
 * layout). The contract is now:
 *
 *   1. The page is one focused exercise. The logging action is the next row's
 *      check (SetRow, volyume-btn-complete-set); the advance is a PrimaryButton
 *      "Next exercise" (volyume-btn-next-exercise) under the table, present on
 *      every exercise EXCEPT the last (`!isLastExercise`). It calls
 *      handleNextExercise, whose first act is cancelAutoAdvance(), so one press
 *      moves on at once: the countdown is a ceiling, not a mandatory delay.
 *   2. On the last exercise there is nothing to move on to and no second finish
 *      control is drawn: the top bar's Finish (LoggerTopBar, onFinish) is the
 *      one finish control (the R3 law). The old per-section jump header, the
 *      bottom bar and the "Finish workout" primary stay gone.
 *   3. The 1.8 s auto-advance countdown is <CountdownLine> drawn on top of the
 *      Next exercise button, only while autoAdvanceArmed && targetComplete &&
 *      !extraSetArmed. It is decorative (hidden from assistive tech), static
 *      under reduce motion, and never a second control.
 *   4. Extra sets stay reachable as the explicit SECONDARY action: "Add set"
 *      (a TextAction under the table, volyume-btn-extra-set) arms extraSetArmed
 *      (CL-6.1 prepare-not-commit) and cancels the countdown (D8 junk-volume:
 *      extra sets are the user's call, never a wall, never a second primary).
 *   5. Auto-advance timing and trigger are UNCHANGED: 1800ms, armed only on
 *      the justHitTarget edge, cancelled by every pre-existing trigger
 *      (logging another set, exercise removal, any index change, unmount,
 *      superset pre-emption) through the single cancelAutoAdvance choke
 *      point.
 *
 * ActiveWorkoutScreen.js is a huge screen with a live dependency surface
 * (store, SQLite, notifications, haptics); mounting it is impractical, so -
 * matching this file's existing convention - these are byte-level checks
 * against the source.
 */
const fs = require('fs');
const path = require('path');

const SRC = fs.readFileSync(
  path.join(__dirname, '..', 'ActiveWorkoutScreen.js'),
  'utf8',
);
// RE-PINNED (LOC-863, piece 6): ExerciseSection.js is deleted. The countdown
// track now lives in CountdownLine.js; the Next exercise button and Add set are
// drawn by the screen itself.
const COUNTDOWN = fs.readFileSync(
  path.join(__dirname, '..', '..', 'components', 'workout', 'session', 'CountdownLine.js'),
  'utf8',
);
const SET_ROW = fs.readFileSync(
  path.join(__dirname, '..', '..', 'components', 'workout', 'session', 'SetRow.js'),
  'utf8',
);

describe('RE-PINNED (LOC-863, piece 6): the check logs; Next exercise is the one advance (never on the last exercise); Finish is the top bar\'s alone', () => {
  test('the advance gate is targetComplete && !extraSetArmed && !perSide, unchanged', () => {
    // D220 addendum 28 (2a): Add set before the target adds to this session's
    // target (extraTargetSets, reset on an exercise change); the fallback
    // chain inside the brackets is unchanged.
    expect(SRC).toContain('const targetSets = (adjustedSetCount || routineExercise?.recommendedSets || DEFAULT_FREEFORM_TARGET_SETS) + extraTargetSets;');
    expect(SRC).toContain('const workingLogged = countProgressSets(loggedSets);');
    expect(SRC).toContain('const targetComplete = targetSets && workingLogged >= targetSets;');
    // RE-PINNED (LOC-863, piece 6): the same gate, now the condition that mounts <CountdownLine>.
    expect(SRC).toContain('autoAdvanceArmed && targetComplete && !extraSetArmed ? (\n              <CountdownLine ms={1800} reduceMotion={!!reduceMotion} />');
  });

  test('Next exercise is a PrimaryButton on every exercise but the last, calling handleNextExercise; the check is still the one logging control', () => {
    // RE-PINNED (LOC-863, piece 6): the old contract said the bar had no
    // separate Next button. The approved layout has one: a PrimaryButton under
    // the table, always present except on the last exercise. Same pinned
    // testID, same handler as the auto-advance runs.
    // RE-PINNED (LOC-1100): Previous exercise is now a visible button BESIDE Next (PDF p02), in the same block;
    // Next stays a PrimaryButton, left out on the last exercise, with the same testID and handler.
    // RE-PINNED (LOC-1100, owner "Build to the PDF", p02): the block is docked under the rest card, OUTSIDE the
    // workspace scroll, so Previous and Next exercise are on screen at 360 and at large text, not below the fold.
    expect(SRC).toContain('{!inputOpen && (!isLastExercise || (previousExerciseName && !stackAdvance)) ? (\n          <View style={[styles.advance, { paddingHorizontal: pageSide }]}>');
    expect(SRC.indexOf('<View style={[styles.advance, { paddingHorizontal: pageSide }]}>')).toBeGreaterThan(SRC.indexOf('<RestTimer controlsHidden={inputOpen} />'));
    const advIdx = SRC.indexOf('<View style={[styles.advance, { paddingHorizontal: pageSide }]}>');
    const advance = SRC.slice(advIdx, SRC.indexOf('</View>\n        ) : null}', advIdx));
    expect(advance).toContain('<PrimaryButton');
    expect(advance).toContain('label="Next exercise"');
    expect(advance).toContain('onPress={handleNextExercise}');
    expect(advance).toContain('testID="volyume-btn-next-exercise"');
    expect(advance).toContain('{!isLastExercise ? (');
    // RE-PINNED (LOC-1100, large text): the Previous button is one element (previousButton); it is docked here
    // beside Next at normal text and drawn at the foot of the sets at large text.
    expect(advance).toContain('{previousButton}');
    expect(SRC).toContain('testID="volyume-btn-previous-exercise"');
    // No second finish control is drawn with it (R3 law): the advance block
    // never offers Finish, and the bottom bar and the finish primary stay gone.
    expect(advance).not.toContain('handleFinishWorkout');
    expect(advance).not.toMatch(/Finish workout/);
    expect(SRC).not.toContain('<WorkoutBottomBar');
    expect(SRC).not.toContain("testID: 'volyume-btn-finish-primary'");
    expect(SRC).not.toContain('<ExerciseSection');
    // The one finish control on the page is the top bar's.
    expect(SRC).toMatch(/<LoggerTopBar[\s\S]*?onFinish=\{handleFinishWorkout\}\s*finishBusy=\{finishing\}\s*\/>/);
    // The logging control is unchanged: the next row's check.
    expect(SRC).toContain('onCheck: cluster ? finishCluster : handleCompleteSetPress,');
    expect(SET_ROW).toContain("const COMPLETE_SET_TEST_ID = 'volyume-btn-complete-set';");
    expect(SET_ROW).toContain("testID={ids.check ?? (check === 'next' ? COMPLETE_SET_TEST_ID : undefined)}");
    // Jumps to other exercises go through the Exercises sheet.
    expect(SRC).toContain('onJump={handleJumpToExercise}');
    expect(SRC).not.toContain('onPressHeader={() => handleJumpToExercise(i)}');
  });

  test('handleNextExercise cancels the countdown first, so one press moves on at once', () => {
    expect(SRC).toMatch(/function handleNextExercise\(\) \{\s*cancelAutoAdvance\(\);/);
    // The auto-advance runs the very same handler after 1800 ms.
    expect(SRC).toMatch(/autoAdvanceRef\.current = setTimeout\(\(\) => \{\s*handleNextExercise\(\);\s*\}, 1800\);/);
  });

  test('the 1.8s countdown renders ON the Next exercise button (CountdownLine), never as a separate floating row', () => {
    // The old contradictory state is gone: no "Stay here" control, no
    // floating countdown row anywhere in the screen's render.
    expect(SRC).not.toContain('accessibilityLabel="Stay on this exercise"');
    expect(SRC).not.toContain('styles.autoAdvanceRow}');
    // RE-PINNED (LOC-863, piece 6): the countdown is <CountdownLine> mounted
    // inside the advance block, before the button, armed by the same gate and
    // 1.8 s; decorative (hidden from assistive tech), static under reduce motion.
    const advIdx = SRC.indexOf('<View style={[styles.advance, { paddingHorizontal: pageSide }]}>');
    const advance = SRC.slice(advIdx, SRC.indexOf('</View>\n        ) : null}', advIdx));
    expect(advance.indexOf('<CountdownLine ms={1800} reduceMotion={!!reduceMotion} />')).toBeGreaterThan(-1);
    expect(advance.indexOf('<CountdownLine')).toBeLessThan(advance.indexOf('<PrimaryButton'));
    expect(COUNTDOWN).toContain('Animated.timing(progress, { toValue: 1, duration: ms, useNativeDriver: false }).start();');
    expect(COUNTDOWN).toContain('if (reduceMotion) return undefined;');
    expect(COUNTDOWN).toContain('accessibilityElementsHidden');
    expect(COUNTDOWN).toContain('testID="volyume-countdown-line"');
    // Screen readers hear the arm exactly once, at the arm site.
    expect(SRC).toMatch(/setAutoAdvanceArmed\(true\);\s*try \{\s*AccessibilityInfo\.announceForAccessibility\('Next exercise in a moment'\);/);
  });

  test('auto-advance timing and trigger are unchanged: 1800ms on the justHitTarget edge, cancelAutoAdvance is the single clearing point', () => {
    expect(SRC).toContain('const justHitTarget = targetSets && newWorkingCount >= targetSets && workingLogged < targetSets;');
    expect(SRC).toContain('}, 1800);');
    expect(SRC).toContain('function cancelAutoAdvance() {');
    // The pre-existing cancellation triggers all still route through it:
    // logging another set, removal, next-exercise itself, and the index-
    // change/unmount backstop effect.
    expect(SRC).toMatch(/async function handleCompleteSet\(overrides = \{\}\) \{[\s\S]{0,400}?cancelAutoAdvance\(\);/);
    expect(SRC).toMatch(/function handleNextExercise\(\) \{\s*cancelAutoAdvance\(\);/);
    expect(SRC).toMatch(/return \(\) => cancelAutoAdvance\(\);/);
  });
});

describe('extra sets beyond the plan stay loggable as an explicit SECONDARY action (D8: never a wall, never a second primary)', () => {
  test('"Add set" is a TextAction under the table, wired to armExtraSet', () => {
    // RE-PINNED (LOC-863, piece 6): the footer action of the old section is
    // now a TextAction under the table (a quiet text action, never a boxed
    // button), so it can never read as a second primary.
    const i = SRC.indexOf('testID="volyume-btn-extra-set"');
    expect(i).toBeGreaterThan(-1);
    const open = SRC.lastIndexOf('<TextAction', i);
    expect(open).toBeGreaterThan(SRC.lastIndexOf('<View style={styles.underTable}>', i));
    const el = SRC.slice(open, SRC.indexOf('/>', i));
    expect(el).toContain('label="Add set"');
    expect(el).toContain('icon="add"');
    expect(el).toContain('onPress={armExtraSet}');
    expect(SRC.slice(SRC.lastIndexOf('<View style={styles.underTable}>', i), i)).not.toContain('<PrimaryButton');
    // RE-POINTED (LOC-970, plan D4): Add set lives only on this row now; the exercise menu no longer holds it.
    expect(SRC).not.toContain("onPress: armExtraSet, testID: 'volyume-menu-add-set'");
  });

  test('arming cancels the countdown (prepare-not-commit, CL-6.1)', () => {
    const fn = SRC.match(/function armExtraSet\(\) \{[\s\S]*?\n  \}/)?.[0] ?? '';
    expect(fn).toContain('cancelAutoAdvance();');
    expect(fn).toContain('setExtraSetArmed(true);');
    // extraSetArmed still gates the SAME countdown condition; once true the
    // countdown line is gone, and it disarms on the next logged set or any
    // exercise change (the reset effect).
    // RE-PINNED (LOC-863, piece 6): the same gate, now the condition that mounts <CountdownLine>.
    expect(SRC).toContain('autoAdvanceArmed && targetComplete && !extraSetArmed ? (\n              <CountdownLine ms={1800} reduceMotion={!!reduceMotion} />');
    expect(SRC).toContain('const [extraSetArmed, setExtraSetArmed] = useState(false);');
    expect(SRC).toMatch(/setExtraSetArmed\(false\);[\s\S]{0,120}?\}, \[currentExerciseIndex, loggedSets\.length\]\);/);
  });

  test('an implicit past-target log (keyboard Done) still arms on SUCCESS only, never on the tap', () => {
    // L1 review fix carried forward: handleCompleteSetPress never arms;
    // handleCompleteSet's success path does, so an invalid/aborted entry
    // cannot flip the bar's mode.
    const pressFn = SRC.match(/function handleCompleteSetPress\(\) \{[\s\S]*?\n  \}/)?.[0] ?? '';
    expect(pressFn).not.toContain('setExtraSetArmed(true)');
    expect(SRC).toContain("if (currentSet.setType !== 'warmup' && targetSets && workingLogged >= targetSets && !extraSetArmed) {");
  });
});

describe('the advance state never shows mid-exercise, and never mid a per-side pair', () => {
  test('targetComplete requires the logged working-set count to reach the target, so pre-target never satisfies the gate', () => {
    expect(SRC).toContain('const targetComplete = targetSets && workingLogged >= targetSets;');
  });

  test('R4 (D64): mid per-side pair the check STAYS, relabelled to commit side two', () => {
    // Stage B (D220): the check stays through a per-side pair, relabelled to
    // commit side two; mid-cluster the check finishes the cluster.
    expect(SRC).toContain("const nextCheckLabel = cluster ? 'Finish cluster'");
    expect(SRC).toContain('if (perSide) return finishPerSide();');
    expect(SRC).toContain("perSide ? 'Log other side'");
  });

  test('a trailing time-crunch-skipped exercise cannot leave the finish offer unreachable', () => {
    expect(SRC).toContain('const isLastExercise = !workoutExercises.some(');
    expect(SRC).toContain('(entry, i) => i > currentExerciseIndex && !entry?._timeCrunchSkipped,');
    expect(SRC).not.toContain('const isLastExercise = currentExerciseIndex === workoutExercises.length - 1;');
  });

  test('superset pre-emption stays senior: the forward jump returns before the auto-advance arm', () => {
    // In handleCompleteSet the group forward-jump `return`s before the
    // justHitTarget branch, so a superset transition consumes the moment and
    // the single-exercise countdown never arms for it.
    const fn = SRC.match(/async function handleCompleteSet\(overrides = \{\}\) \{[\s\S]*?\n  \}/)?.[0] ?? '';
    const jumpIdx = fn.indexOf('announceGroupFocusChange(pairIdx, sgi);');
    const returnIdx = fn.indexOf('return;', jumpIdx);
    const armIdx = fn.indexOf('if (justHitTarget && !isLastExercise) {');
    expect(jumpIdx).toBeGreaterThan(-1);
    expect(returnIdx).toBeGreaterThan(jumpIdx);
    expect(armIdx).toBeGreaterThan(returnIdx);
  });
});

describe('target-set fallback matrix: targetSets always resolves to a real number', () => {
  test('root cause is pinned: addExerciseToWorkout still defaults routineExercise to null', () => {
    const STORE = fs.readFileSync(
      path.join(__dirname, '..', '..', 'store', 'useAppStore.js'),
      'utf8',
    );
    expect(STORE).toContain('addExerciseToWorkout: (exercise, routineExercise = null) => {');
    expect(SRC).toContain('addExerciseToWorkout(ex);');
  });

  test('auto-generated / manual-builder / swapped-in slots (routineExercise present) resolve via adjustedSetCount, unaffected by the fallback', () => {
    expect(SRC).toContain('const comp015SetCount = (sessionAdjustment && sessionAdjustment.setDelta !== 0)');
    expect(SRC).toContain('(weeklyAllocation?.[exercise?.id] ?? routineExercise?.recommendedSets);');
    const swapWindow = SRC.match(/function handleConfirmSwap\(newExercise\) \{[\s\S]*?\n  \}/)?.[0] ?? '';
    // CC33 W1 (D112 R2): the rebuild moved into the module-level helper
    // shared with the capability effective view. The pinned semantics are
    // unchanged - a swapped-in slot gets a REBUILT routineExercise that
    // keeps the slot's planned set count (`...prevRoutineEx`) - the pin
    // just follows the code into the helper.
    expect(swapWindow).toContain('const rebuiltRoutineEx = rebuildRoutineExerciseFor(newExercise, prevRoutineEx);');
    const helper = SRC.match(/function rebuildRoutineExerciseFor\(newExercise, prevRoutineEx\) \{[\s\S]*?\n\}/)?.[0] ?? '';
    expect(helper).toContain('...prevRoutineEx,');
    expect(helper).toContain('startingWeight: null,');
  });

  test('a slot with no routineExercise at all falls back to DEFAULT_FREEFORM_TARGET_SETS, never to undefined', () => {
    expect(SRC).toContain('const DEFAULT_FREEFORM_TARGET_SETS = 3;');
    // D220 addendum 28 (2a): Add set before the target adds to this session's
    // target (extraTargetSets, reset on an exercise change); the fallback
    // chain inside the brackets is unchanged.
    expect(SRC).toContain('const targetSets = (adjustedSetCount || routineExercise?.recommendedSets || DEFAULT_FREEFORM_TARGET_SETS) + extraTargetSets;');
    expect(SRC).toContain('const pos = targetSets ? `Set ${workingLogged + 1} of ${targetSets}` : `Set ${workingLogged + 1}`;');
  });

  test('per-side pairs still count as ONE set toward whatever target resolves', () => {
    const fn = SRC.match(/async function finishPerSide\(\) \{[\s\S]*?\n  \}/)?.[0] ?? '';
    const calls = fn.match(/handleCompleteSet\(/g) ?? [];
    expect(calls.length).toBe(1);
  });
});
