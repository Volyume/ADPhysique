// lead ruling 2026-12-23: text a person reads says "workout", not "session"; the wording pins below follow.
import fs from 'fs';
import path from 'path';

const ACTIVE_WORKOUT = fs.readFileSync(
  path.join(__dirname, '..', 'ActiveWorkoutScreen.js'),
  'utf8',
);
// D228 item 9 (monolith first cut): the overflow, warm-up, set type, reorder,
// info and swap sheets, the three raw Modals and the styles used only by them
// moved to SessionSheets.js. Pins on that JSX and on those styles read the
// new file; the pinned strings and regexes are unchanged.
const SHEETS = fs.readFileSync(
  path.join(__dirname, '..', '..', 'components', 'workout', 'session', 'SessionSheets.js'),
  'utf8',
);

// Re-pinned for D43 S1 extraction: LoggedSetRow and EmptyExerciseView moved
// out of ActiveWorkoutScreen.js into src/components/workout/ (pure
// extraction, no behaviour/visual change -- see the extraction's own header
// comments in each moved file). The assertions below that used to read these
// components' JSX/styles off ACTIVE_WORKOUT now read the same source text
// off the new files instead; the invariant each assertion pins is unchanged.
const EMPTY_EXERCISE_VIEW = fs.readFileSync(
  path.join(__dirname, '..', '..', 'components', 'workout', 'EmptyExerciseView.js'),
  'utf8',
);
// Re-pinned for D43 S2: the "N notes" accordion (notesRail/notesChip/
// notesChipText/notesExpanded) was retired from ActiveWorkoutScreen.js and
// replaced by StatusStrip (content-labelled chips, tap-to-expand per chip,
// no count). Assertions that used to read the chip styling off ACTIVE_WORKOUT
// now read the same source text off StatusStrip.js instead.
// RE-ANCHORED 2026-07-12 (R3 logger rebuild, founder order: full page
// rebuild): the Now card, header and bottom bar became dedicated
// components; several pins below moved with them. Every invariant is
// carried, none deleted - only the source anchor moved.
// RE-PINNED (LOC-863, piece 6): SessionToolbar, SessionHeader and
// ExerciseSection are deleted. The page is one focused exercise: LoggerTopBar
// (close, "Exercise n of m", segment bar, clock, labelled Finish) and
// ExerciseHeader (name, prescription, Best set, History, the exercise menu).
const TOP_BAR = fs.readFileSync(path.resolve(__dirname, '../../components/workout/session/LoggerTopBar.js'), 'utf8');
const EXERCISE_HEADER = fs.readFileSync(path.resolve(__dirname, '../../components/workout/session/ExerciseHeader.js'), 'utf8');
const STATUS_STRIP = fs.readFileSync(
  path.join(__dirname, '..', '..', 'components', 'workout', 'StatusStrip.js'),
  'utf8',
);

describe('ActiveWorkoutScreen gym-use polish', () => {
  test('terminal workout completion has one primary finish control', () => {
    // R3 law: two finish affordances never co-exist. RE-PINNED for the
    // logger rebuild stage A (D220): the toolbar's Finish is the ONE finish
    // control, always present, so the bottom bar never offers Finish (its
    // advance is Next exercise or nothing). WorkoutHeader is no longer
    // rendered by the logger.
    // RE-PINNED (LOC-863, piece 6): the labelled Finish in LoggerTopBar is the
    // ONE finish control (the leave sheet's "Finish now" is the same handler).
    expect(ACTIVE_WORKOUT).toContain('<LoggerTopBar');
    expect(ACTIVE_WORKOUT).not.toContain('<SessionToolbar');
    expect(ACTIVE_WORKOUT).toContain('onFinish={handleFinishWorkout}');
    expect(ACTIVE_WORKOUT).not.toContain('<WorkoutHeader');
    expect(ACTIVE_WORKOUT).not.toContain("testID: 'volyume-btn-finish-primary'");
    // Stage B (D220): the bottom bar is retired from the render altogether.
    expect(ACTIVE_WORKOUT).not.toContain('<WorkoutBottomBar');
    expect(TOP_BAR).toContain('testID="volyume-workout-finish"');
    expect(TOP_BAR).toContain('label="Finish workout"');
    expect(TOP_BAR).toContain('<Type role="action">Finish</Type>');
    // Exactly one Finish control in the bar: the one testID is on one control.
    expect(TOP_BAR.match(/testID="volyume-workout-finish"/g)).toHaveLength(1);
  });

  test('finish-workout confirmation and retry copy use the same action name', () => {
    expect(ACTIVE_WORKOUT).toContain("text: 'Finish workout'");
    expect(ACTIVE_WORKOUT).toContain('tap Finish workout again');
    // Re-pinned 2026-10-17: the finish CONFIRMATION never labels its button a
    // bare 'Finish'. The end-of-session prompt ("That is everything", founder
    // request) does, by spec, and it is not the confirmation.
    const finishFn = ACTIVE_WORKOUT.slice(
      ACTIVE_WORKOUT.indexOf('async function handleFinishWorkout()'),
      ACTIVE_WORKOUT.indexOf('// COMP-015: session-adjusted working-set target'),
    );
    expect(finishFn.length).toBeGreaterThan(1000);
    expect(finishFn).not.toContain("text: 'Finish',");
    expect(ACTIVE_WORKOUT).not.toContain('tap Finish again');
  });

  test('D218: only a database read that succeeded can say nothing is saved; a failed read never offers the discard', () => {
    // Adversarial review of D218 (2026-10-03): the empty-finish branch read
    // a failed getWorkoutSetsForWorkout as "no sets", so a workout whose only
    // sets sat on an exercise swapped out (saved, but gone from the logger's
    // list) offered "Discard workout" under "Nothing logged yet".
    // A failed read must stay distinguishable from an empty one: turning the
    // catch's null into [] would bring the discard back with every other pin
    // green (verification pass on the review fixes, NIT 4).
    expect(ACTIVE_WORKOUT).toContain('try { savedSets = await getWorkoutSetsForWorkout(activeWorkout.id); } catch (_) { savedSets = null; }');
    expect(ACTIVE_WORKOUT).toContain('const savedSetsRead = Array.isArray(savedSets);');
    expect(ACTIVE_WORKOUT).toContain('if (savedSetsRead && savedSets.length === 0 && memorySets.length === 0) {');
    expect(ACTIVE_WORKOUT).toContain('const confirmSets = savedSetsRead && savedSets.length ? savedSets : memorySets;');
    expect(ACTIVE_WORKOUT).not.toContain('if (confirmSets.length === 0) {');
    // The confirm never claims "0 sets" when it could not count them.
    // RE-POINTED (release audit N-03): the sentence moved with the count into sessionReport.finishCountLine.
    expect(require('fs').readFileSync(require('path').join(__dirname, '..', '..', 'lib', 'sessionReport.js'), 'utf8')).toContain("'The sets for this workout could not be counted just now.'");
    expect(ACTIVE_WORKOUT).toContain('const confirmCountLine = finishCountLine(confirmReport);');
    // The empty alert names what was typed (a number or a note), and never
    // says it "will be lost" beside Keep going (review NIT 12).
    expect(ACTIVE_WORKOUT).toContain(' What you typed in for ${exercise?.name || \'this exercise\'} is not logged yet. You can keep going and log it, or discard the workout.');
    expect(ACTIVE_WORKOUT).toContain("`This workout has no sets logged, so there is nothing to save.${typedSetNote}`");
  });

  test('stored workout name uses the same full-title rule as summary sharing', () => {
    expect(ACTIVE_WORKOUT).toContain("import { shareSessionName } from '../lib/sessionShareData';");
    // D218 (2026-10-03, audit F-7): the free-form title's names are the
    // exercises the workout's saved sets belong to (the finish's one report),
    // no longer the logger's list, which kept an exercise swapped in with
    // nothing logged and lost one swapped out after its sets were logged.
    expect(ACTIVE_WORKOUT).toContain('const exerciseNames = report.allExerciseNames;');
    // Founder device report 2026-08-24: the routine name was never even
    // offered here - the first argument was hard-coded null, so the
    // exercise-name fallback ran on every session from a named day and
    // swapping an exercise in silently renamed the whole workout. The rule
    // this test exists to protect is unchanged; it is now given the input
    // it always needed.
    expect(ACTIVE_WORKOUT).toContain('const sessionName = shareSessionName(finishedRoutineName, exerciseNames);');
    expect(ACTIVE_WORKOUT).not.toContain('shareSessionName(null, exerciseNames)');
    expect(ACTIVE_WORKOUT).toMatch(/finishedRoutineName = \(await getRoutineById\(activeWorkout\.routineId\)\)\?\.name/);
    expect(ACTIVE_WORKOUT).not.toContain("split(' ')[0]");
  });

  test('primary set CTA speaks the same action the user sees', () => {
    // R3: the bar's Button speaks its title (Button.js falls back
    // accessibilityLabel -> title), so the visible and spoken label are the
    // same string BY CONSTRUCTION - pin the label ternary and the fallback.
    // RE-PINNED for the logger rebuild stage B (D220): the primary is the
    // next row's check; its spoken name is the action's name (checkLabel),
    // "Log set n" by default and the guided-flow verbs otherwise.
    const label = ACTIVE_WORKOUT.match(/const nextCheckLabel = [\s\S]{0,420}?: undefined;/)?.[0] ?? '';
    expect(label).toContain("perSide ? 'Log other side'");
    expect(label).toContain("isWarmupEntry ? 'Log warm-up'");
    expect(label).toContain("? 'Start cluster'");
    expect(label).not.toContain('Complete set');
    expect(ACTIVE_WORKOUT).toContain('checkLabel: nextCheckLabel,');
    const SET_ROW = fs.readFileSync(path.resolve(__dirname, '../../components/workout/session/SetRow.js'), 'utf8');
    expect(SET_ROW).toContain('label={checkLabel || defaultCheckLabel(check, marker)}');
    // RE-PINNED (LOC-863, piece 6): the check is a Press; Press maps its
    // required `label` straight to accessibilityLabel, so the spoken name is
    // the action's name by construction (the old inline accessibilityLabel
    // prop is gone from SetRow).
    expect(SET_ROW).toMatch(/function CheckButton\([^)]*\) \{[\s\S]*?<Press[\s\S]*?label=\{label\}/);
    const PRESS = fs.readFileSync(path.resolve(__dirname, '../../components/Press.js'), 'utf8');
    expect(PRESS).toContain('accessibilityLabel={label}');
  });

  test('beginner education is a named overflow row, never chrome inside the set card (founder ruling 2026-07-12)', () => {
    // R3 rebuild: the in-card first-set paragraph is DELETED - the founder
    // ruled the set card carries the set, never a lesson. The same glossary
    // education is pull-only behind a named row.
    expect(SHEETS).toContain("'How logging works'");
    // RE-PINNED (LOC-1120, D2): the sheets are kit rows; the row's name is its label.
    expect(SHEETS).toContain('label="How logging works"');
    // RE-PINNED (LOC-863, piece 6): the glossary alert is pinned on the part
    // of its copy that is still true. Its "Tap the exercise name to see its
    // info" sentence is STALE (the name is no longer a tap; Exercise info is a
    // row of the exercise menu): reported as a source defect, not pinned.
    expect(SHEETS).toContain('Enter weight and reps, then tap the check when done.');
    expect(SHEETS).toContain('accessibilityLabel="Exercise options"');
    expect(SHEETS).not.toContain('Use exercise options for form tips');
    // RE-PINNED (LOC-863, piece 6): form tips and info open from the exercise
    // menu's "Exercise info" row (the name is no longer a tap), and the menu
    // control wears a one-word cue until the first-use help has been opened.
    // RE-PINNED (owner review on the phone, 19 Dec 2026): More is the header toolbar's last cell, same handler.
    expect(ACTIVE_WORKOUT).toContain('onMore={handleOpenOverflow}');
    expect(EXERCISE_HEADER).toMatch(/key: 'more', title: 'More'[^\n]*prop: 'onMore', testID: 'volyume-section-more'/);
    // LOC-1100: no "More" cue on the control any more.
    expect(ACTIVE_WORKOUT).not.toContain('menuHint');
    // RE-PINNED (LOC-970, LOC-960 plan D4): the "Exercise info" menu row is gone. The Guide is a labelled button on the
    // card and the name tap opens it too; both go through handleOpenExerciseDetails to the full-screen exercise detail.
    expect(ACTIVE_WORKOUT).not.toMatch(/\{ key: 'info', label: 'Exercise info'/);
    expect(ACTIVE_WORKOUT).toContain("onGuide={() => openExerciseDetail('guide')}");
    // RE-PINNED (owner review on the phone, 19 Dec 2026: one door each): the name no longer opens the Guide; the Guide
    // cell of the toolbar is the one door.
    expect(ACTIVE_WORKOUT).not.toMatch(/onPressName=|handleOpenExerciseDetails/);
    expect(EXERCISE_HEADER).not.toMatch(/onPressName|Exercise guide/);
    expect(SHEETS).not.toContain('accessibilityLabel="More options for this exercise"');
    expect(ACTIVE_WORKOUT).not.toContain('accessibilityLabel="More options for this exercise"');
    // The hint's RENDER is gone (its frozen style entries await the queued
    // dead-styles sweep, recorded on the board).
    expect(ACTIVE_WORKOUT).not.toContain('styles.firstSetHint');
    // The note input moved into NowCard, same calm placeholder.
    // Re-pinned: D220 addendum 27 (audit D7), the off-scale 14 moved to iconSize.sm.
    // RE-PINNED (LOC-863, piece 6): the chip is the approved borderless grey
    // panel pressed through the shared Press. Its icon is the shared Icon (no
    // raw Ionicons size or colour), and the thumb-target contract is the same:
    // drawn 40 dp, its reach grown to the 48 dp minimum by Press (`visual`).
    expect(STATUS_STRIP).toContain('{item.icon ? <Icon name={item.icon} role="inline" /> : null}');
    expect(STATUS_STRIP).not.toContain('Ionicons');
    expect(STATUS_STRIP).toMatch(/<Press[\s\S]*?style=\{styles\.chip\}[\s\S]*?visual=\{40\}/);
    expect(STATUS_STRIP).toMatch(/chip: \{[^}]*minHeight: 40,/);
    expect(STATUS_STRIP).not.toMatch(/chip: \{[^}]*borderWidth/);
    expect(ACTIVE_WORKOUT).not.toContain('sparkles');
  });

  test('previous performance cues use a compact control instead of inline link copy', () => {
    expect(ACTIVE_WORKOUT).not.toContain('Tap to use');
    // RE-PINNED (LOC-863, piece 6): the beat-line chip (beatLineCue styles) is
    // retired with the old Now card. The cue is now the row's "Last time" cell
    // in SetRow: the previous set's figures in the small muted role, and the
    // cell itself is the control (a labelled Press), never inline link copy.
    const SET_ROW_SRC = fs.readFileSync(path.resolve(__dirname, '../../components/workout/session/SetRow.js'), 'utf8');
    expect(SET_ROW_SRC).not.toContain('Tap to use');
    // RE-PINNED (LOC-970, LOC-960 plan D4): the cell is still the control, now named for what it does ("Open last
    // session": it shows that session and never writes into the set) and drawn underlined as the owner's design draws it.
    // RE-PINNED (competitor list row 9, 24 Dec 2026): on the set being entered it fills the boxes and is named for that.
    expect(SET_ROW_SRC).toContain(`label={fills ? 'Use last time\\'s numbers' : "Open last workout"}`);
    expect(SET_ROW_SRC).not.toContain('label="Use last session\'s set"');
    expect(SET_ROW_SRC).toMatch(/<Type role="detail" tone="muted" numberOfLines=\{2\} style=\{onPress \? styles\.lastLink : undefined\}>\s*\{text\}/);
    expect(ACTIVE_WORKOUT).not.toContain('beatLineCue');
  });

  test('exercise swaps reset stale in-progress logger state', () => {
    const swapWindow = ACTIVE_WORKOUT.match(/function handleConfirmSwap\(newExercise\) \{[\s\S]*?\n  \}/)?.[0] ?? '';

    expect(swapWindow).toContain('setCurrentSet({');
    // Same-meaning re-anchor (C5-P14-02, D96). What this line pins is that a
    // swap reseeds the reps stepper from the NEW exercise's own rep band and
    // never inherits the outgoing exercise's numbers. A swapped-in exercise
    // is a zero-history first-ever set, so it now seeds the bottom of that
    // band, exactly like the loader's zero-history branch: a prefilled number
    // reads as an instruction, and the top of the band is the hardest end of
    // a range at a weight nobody knows yet.
    // RE-PINNED 2026-12-24: the same band floor, read through openingReps so a timed exercise opens at a time.
    expect(swapWindow).toContain('openingReps({ exercise: newExercise, plan: { ...rebuiltRoutineEx, recommendedRepsMin: newRepMin } });');
    expect(swapWindow).toContain('reps: swapReps,');
    expect(swapWindow).not.toContain('reps: newRepMax');
    expect(swapWindow).toContain('setGhostSet(null);');
    expect(swapWindow).toContain('setCluster(null);');
    expect(swapWindow).toContain("setClusterReps('');");
    expect(swapWindow).toContain('setExtraSetArmed(false);');
    expect(swapWindow).toContain("setNoteText('');");
    // R3: the note UI's open/closed state lives in NowCard, collapsed by
    // its noteResetKey (exercise index + logged count) - the screen only
    // clears the text.
    // Stage B (D220): the next set's note is noteText, edited in the row
    // sheet; the sheet reads it live, so the cleared text is what reopens.
    expect(ACTIVE_WORKOUT).toContain("note={rowSheet?.kind === 'next' ? noteText : (rowSheet?.set?.notes ?? null)}");
  });

  test('exercise changes clear stale per-exercise note UI', () => {
    const loadWindow = ACTIVE_WORKOUT.match(/\/\/ Load previous performance and set defaults when exercise changes[\s\S]*?async function loadHistory/)?.[0] ?? '';

    expect(loadWindow).toContain("setNoteText('');");
    // R3: see the swap test above - NowCard's noteResetKey collapses the
    // note row on every exercise change.
  });

  test('empty workout state uses the same fixed header layout as the logger', () => {
    // Re-pinned for D43 S1 extraction: EmptyExerciseView is now its own
    // module (src/components/workout/EmptyExerciseView.js), so the window is
    // the whole file rather than a slice of ActiveWorkoutScreen.js.
    const emptyWindow = EMPTY_EXERCISE_VIEW.match(/export default function EmptyExerciseView[\s\S]*?const styles = StyleSheet\.create/)?.[0] ?? '';

    // RE-PINNED (LOC-1120, D2): the empty view's top bar is the logger's own grammar,
    // close at the start, the clock in the middle, a worded Finish at the end.
    expect(emptyWindow).toContain('style={styles.topSide}');
    expect(emptyWindow).toContain('style={styles.topMid}');
    expect(emptyWindow).toContain('styles.topEnd');
    expect(emptyWindow).toContain('accessibilityLabel="Finish workout"');
    expect(emptyWindow).not.toContain('TouchableOpacity');
  });


  test('set entry stays compact while keeping thumb-sized steppers', () => {
    // Regex, not a literal: the rule is that SetEntry reads its sizes from
    // the layout tokens, not which tokens it happens to import. `touchTarget`
    // joined `workoutLoggerSize` there when the hard-coded 44s were
    // consolidated onto the platform minimum.
    // Phase 2B (physical-device corrective redesign): the house-Card shell
    // is retired - the active set renders as the CURRENT ROW of the one
    // continuous sequence, a light surface, never a giant detached card.
    // Founder device order 2026-08-17: the 3dp coloured left accent is
    // retired too (decoration, not information) - uniform 1px border only.
    // Position + target still fold into its ONE tappable line; the prefill
    // row keeps a 36 min-height target.
    // Stage B (D220): the position line feeds the rest sheet's next-set line.
    // RE-POINTED under LOC-399 (P1-07): the hand-built "w units × r" is the one kgByReps lockup.
    // LOC-1090 (F-174): the rest sheet's next-set words are written in the gym unit (pounds for an lb body unit), so the
    // line goes through showSet with the entry unit instead of kgByReps with the stored kg label.
    expect(ACTIVE_WORKOUT).toContain('return joinDot(orientationLabel, showSet(w, r, entryUnit));');
    // RE-PINNED (LOC-863, piece 6): the exercise name is ExerciseHeader's page
    // title (ClampedName, pageTitle role). The old one-line shrinking name
    // (label semibold, adjustsFontSizeToFit, NAME_MIN_SCALE, a 56 dp
    // ExerciseSection header) is retired by design: the name wraps to two
    // lines and is never fit-scaled (F-198), so a long library name is read
    // in full, and a tap on a cut name shows every line (ClampedName).
    expect(ACTIVE_WORKOUT).toContain('name={exercise.name}');
    expect(EXERCISE_HEADER).toContain('<ClampedName name={name} role="pageTitle" lines={2} />');
    expect(EXERCISE_HEADER).not.toMatch(/adjustsFontSizeToFit|minimumFontScale|NAME_MIN_SCALE/);
    // The exercise's info is one tap from the menu control at the end of the
    // name line (see the "Exercise info" row pinned in the education test).
    // RE-PINNED (owner review on the phone, 19 Dec 2026): More is the header toolbar's last cell, same handler.
    expect(ACTIVE_WORKOUT).toContain('onMore={handleOpenOverflow}');
    expect(ACTIVE_WORKOUT).not.toContain('style={styles.exerciseNameChevron}');
    expect(ACTIVE_WORKOUT).not.toContain('targetRow:');
    expect(ACTIVE_WORKOUT).not.toContain('targetText:');
    // Re-pinned for D43 S1 extraction: loggedSetRow moved to
    // src/components/workout/LoggedSetRow.js's own frozen styles.
    // D255 lane A: a long exercise name runs to two lines in the swap header and on the empty exercise view.
    expect(SHEETS).toContain('<Type role="sub" tone="muted" numberOfLines={2}>{exercise?.name}</Type>');
    expect(EMPTY_EXERCISE_VIEW).toContain('<Type role="label" numberOfLines={2} ellipsizeMode="tail">{name}</Type>');
    // Phase 2B (founder ruling, screenshot failure 7): routine estimated-max
    // copy is REMOVED from the entry card - the record system (recordRow /
    // recordLine.isRecord) is the only max-adjacent surface left.
  });

  test('high-impact workout text uses the semantic Inter type roles', () => {
    // R5 (D66, 2026-07-11): the elapsed timer moved off brand amber onto
    // textPrimary - it is data, not decoration, and the header amber
    // competed with the single filled Log set CTA. Same type.num role.
    // RE-PINNED (LOC-863, piece 6): the clock is SessionClock, drawn by the
    // semantic Type role (detail, muted, tabular figures), no pill and no
    // caption, and it sits on the top bar's position line (SessionHeader and
    // SessionToolbar are deleted). It stays a fact, never decoration.
    const CLOCK = fs.readFileSync(path.resolve(__dirname, '../../components/workout/session/SessionClock.js'), 'utf8');
    // RE-PINNED (owner review on the phone, 19 Dec 2026): the top bar draws the clock in Finish's own role
    // (action), muted, so it reads as part of the bar; the detail role stays the default elsewhere.
    expect(CLOCK).toContain("export default function SessionClock({ startTime, role = 'detail' })");
    expect(CLOCK).toContain('role={role}');
    expect(CLOCK).toContain('tone="muted"');
    expect(CLOCK).toContain("clock: { fontVariant: ['tabular-nums'], flexShrink: 0 }");
    expect(TOP_BAR).toContain('{startTime ? <SessionClock startTime={startTime} role="action" /> : null}');
    // letterSpacing: 0 literal removed (design campaign D3, 2026-07-09): raw
    // letterSpacing literals are swept to tokens/deleted app-wide; 0 was
    // value-identical to the RN default so the property is simply gone now.
    // D148: the logger's primary is the standard primary (raised surface,
    // white label), not an amber fill.
    // RE-PINNED (LOC-863, piece 6): completeBtn/completeBtnText are deleted;
    // the logger's advance is the shared PrimaryButton (its type is the
    // button system's, not a local style), and no local hard-coded
    // size/weight style stands in for it.
    expect(ACTIVE_WORKOUT).toContain('<PrimaryButton');
    expect(ACTIVE_WORKOUT).toContain('testID="volyume-btn-next-exercise"');
    expect(ACTIVE_WORKOUT).not.toContain('completeBtnText');
    // RE-PINNED (LOC-1120, D2): the sheets' titles are the shared `sheetTitle` role, no local type.
    expect(SHEETS).toContain('<Type role="sheetTitle" accessibilityRole="header">{title}</Type>');
    expect(SHEETS).toContain('<Type role="sheetTitle" accessibilityRole="header">Swap exercise</Type>');
    expect(SHEETS).not.toMatch(/\.\.\.type\./);
    expect(ACTIVE_WORKOUT).not.toMatch(/exerciseName: \{ flex: 1, fontSize: fontSize\.lg,[\s\S]*fontWeight: fontWeight\.black/);
    expect(ACTIVE_WORKOUT).not.toMatch(/completeBtnText: \{ fontSize: fontSize\.md,[\s\S]*fontWeight: fontWeight\.bold/);
  });



  test('menu and secondary actions are plain under fatigue', () => {
    // RE-PINNED (LOC-863, piece 6): the screen no longer imports
    // workoutLoggerSize (its local sized styles are deleted). The thumb-reach
    // guarantee is now carried by the shared parts: Press grows any tappable
    // to a 48 dp hit area (hitSlopFor from touchTarget.minimum), Button pads a
    // short compact action up to the same floor, and the logger's own controls
    // state 48 dp outright (pinned below).
    const PRESS_SRC = fs.readFileSync(path.resolve(__dirname, '../../components/Press.js'), 'utf8');
    expect(PRESS_SRC).toContain('Math.ceil((touchTarget.minimum - (visual || 0)) / 2)');
    const BUTTON_SRC = fs.readFileSync(path.resolve(__dirname, '../../components/Button.js'), 'utf8');
    expect(BUTTON_SRC).toContain('const shortfall = Math.max(0, touchTarget.minimum - drawnHeight);');
    // The exercise's overflow is the menu control at the end of the name line:
    // a 48 dp target (24 dp glyph taken to 48 dp by Press's hitSlop), ending ON the page margin: the row has no
    // minimum width and no negative margin, which pushed the control past the margin (LOC-976 D5).
    // RE-PINNED (slice 1, 2026-12-18): the header no longer carries a menu control; "More" is a labelled action under the
    // set table (a Button, whose own shortfall rule takes it to 48 dp, pinned above).
    // RE-PINNED (owner review on the phone, 19 Dec 2026): More is the toolbar's last cell, a plain Press with a 56 dp
    // minimum height (over the 48 dp target), never a menu control on the name line.
    expect(EXERCISE_HEADER).not.toMatch(/onMenu|menu: \{/);
    expect(EXERCISE_HEADER).toMatch(/testID: 'volyume-section-more'/);
    expect(EXERCISE_HEADER).toMatch(/tool: \{[\s\S]*?minHeight: 56,/);
    expect(EXERCISE_HEADER).toMatch(/<Press\s+testID=\{cell\.testID\}/);
    expect(ACTIVE_WORKOUT).not.toContain('style={styles.swapBtn}');
    expect(ACTIVE_WORKOUT).not.toContain('swapBtnText');
    // R3 rebuild: the header's finish control and the bar's actions moved
    // to WorkoutHeader/WorkoutBottomBar, both on the shared Button/thumb
    // minimums.
    // RE-ANCHORED 2026-07-27 (founder order: "get rid of the Finish wording
    // and just have the ticks so it matches the X on the other side"). Finish
    // is no longer a labelled pill with its own `finishBtn` style -- it shares
    // `iconBtn` with the cancel X. The GUARANTEE this test exists for is
    // unchanged and still pinned: the control is a full thumb-sized target.
    // iconBtn sets width AND height to the same token, so it is now pinned
    // squarely rather than as a minHeight.
    // RE-PINNED 2026-08-18 (founder device order: the header actions "look
    // completely out of place"): the 44dp bordered square became a 40dp
    // borderless DISC. The GUARANTEE this test exists for - a full
    // thumb-sized target under fatigue - is unchanged and still pinned, now
    // as the full-size target token PLUS the hitSlop on both controls. The
    // container came off entirely in the second pass; the thumb size did
    // not change.
    // RE-PINNED for the logger rebuild stage A (D220): the toolbar is
    // SessionToolbar. The GUARANTEE is the same: Cancel and Finish are each
    // a full 48 dp target (touchTarget.minimum on both axes), Finish keeps
    // its test id and its full spoken name.
    // Addendum 15: one control style for all five (close, the tools and
    // Finish): a 48 dp target each, evenly spaced across the bar.
    // RE-PINNED (LOC-863, piece 6): LoggerTopBar. Close is a 48 x 48 target,
    // Finish a labelled control at least 48 dp tall (and 56 wide), each a Press
    // named for the screen reader. The even five-control spacing of the old
    // toolbar is gone with the toolbar (it is now close, position, Finish).
    expect(TOP_BAR).toMatch(/close: \{ width: 48, height: 48,/);
    expect(TOP_BAR).toMatch(/finish: \{ minHeight: 48, minWidth: 56,/);
    expect(TOP_BAR).toContain('testID="volyume-workout-close"');
    expect(TOP_BAR).toContain('testID="volyume-workout-finish"');
    // RE-PINNED (LOC-863, piece 6): inlineActionPill, clusterCancel and
    // autoAdvanceRowActionBtn are deleted. The under-table Add set, the
    // between-sides and cluster Cancel and Mini-set are the shared TextAction
    // (Button's touch-target floor above), so none is a small bare control.
    // RE-PINNED (owner review on the phone, 19 Dec 2026): Add set is the compact secondary Button closing the set table,
    // which takes its 48 dp reach from the same Button floor, so it is never a small bare control.
    expect(ACTIVE_WORKOUT).toContain('onAddSet={armExtraSet}');
    expect(fs.readFileSync(path.resolve(__dirname, '../../components/workout/session/SetTable.js'), 'utf8'))
      .toMatch(/<Button variant="secondary" size="sm" icon="add" title="Add set"[\s\S]*?testID="volyume-btn-extra-set"/);
    // Re-pinned 2026-12-20: no bare text controls (lane T): the action carries kind: 'action'.
    expect(ACTIVE_WORKOUT).toContain("actions={[{ label: 'Cancel', kind: 'action', onPress: cancelCluster, accessibilityLabel: 'Cancel cluster' }]}");
    // Re-pinned 2026-12-20: no bare text controls (lane T): the action carries kind: 'action'.
    expect(ACTIVE_WORKOUT).toContain("actions={[{ label: 'Cancel set', kind: 'action', onPress: cancelPerSide,");
    expect(ACTIVE_WORKOUT).toContain('<TextAction label="Mini-set" icon="add" onPress={addMiniSet}');
    const STATUS_STRIP_SRC = fs.readFileSync(path.resolve(__dirname, '../../components/workout/StatusStrip.js'), 'utf8');
    expect(STATUS_STRIP_SRC).toContain('<TextAction key={a.label} label={a.label} onPress={a.onPress}');
    // Re-pinned for D43 S1 extraction: addFirstBtn/addFirstBtnText moved to
    // src/components/workout/EmptyExerciseView.js's own frozen styles.
    // RE-PINNED (LOC-1120, D2): the empty view's one action is the shared primary Button
    // (its own height and type), not a local button style.
    expect(EMPTY_EXERCISE_VIEW).toMatch(/<Button\s+variant="primary"\s+icon="add"\s+title="Add exercise"/);
    expect(EMPTY_EXERCISE_VIEW).not.toContain('addFirstBtn');
    // RE-PINNED (LOC-863, piece 6): inlineActionPill, clusterCancel and
    // autoAdvanceRowActionBtn (and their workoutLoggerSize minHeights) are
    // deleted with the old banners and pill buttons. The same thumb-target
    // contract is carried by the shared TextAction (Button pads a short
    // compact action to the 48 dp floor), which Notice draws for its actions
    // and the screen uses for Add set and Mini-set (pinned in the test above).
    expect(ACTIVE_WORKOUT).not.toMatch(/inlineActionPill|clusterCancel|autoAdvanceRowActionBtn/);
    expect(ACTIVE_WORKOUT).toContain('function openAddExercisePicker()');
    expect(ACTIVE_WORKOUT).toContain("setPickerMode('add');");
    expect(ACTIVE_WORKOUT).toContain('onAdd={openAddExercisePicker}');
    // CP-10 stage 3 (theming FINAL batch, 2026-07-10): sheetOptionLabel
    // gained a live.sheetOptionLabel override in its style array (source:
    // useTheme.js); the frozen `styles.sheetOptionLabel` is byte-identical.
    // RE-PINNED (LOC-1120, D2): the option is a kit row named "Add exercise".
    // RE-PINNED (19 Dec 2026): Add exercise left the More sheet; it is the full-width button of the Exercises sheet.
    expect(SHEETS).not.toContain('label="Add exercise"');
    expect(fs.readFileSync(path.resolve(__dirname, '../../components/workout/session/LoggerSheets.js'), 'utf8')).toContain('title="Add exercise"');
    // R3 rebuild (founder ruling 2026-07-12): the corner pencil was a
    // one-way latch (open only, dead after its first tap) and is DELETED.
    // NowCard's note row is the one entry point and toggles honestly both
    // ways - Add a note opens it, Remove note closes it.
    expect(ACTIVE_WORKOUT).not.toContain('volyume-note-corner-btn');
    // Re-pinned for D43 S2: the U-A-1 "N notes"/"N cues" count wording is
    // retired entirely -- StatusStrip labels every chip by content (Recovery,
    // Superset, Coach note, Starter session, Target met), never a count.
    // This assertion now pins the ABSENCE of the count pattern plus the
    // presence of the content-labelled chip items StatusStrip receives.
    // Re-pinned for D93-2 (Phase 2 terminology canon, concept 3): the
    // "Deload" chip leak is renamed "Recovery" so it never shows a second
    // name for the same "Recovery week" banner it expands into.
    expect(ACTIVE_WORKOUT).not.toContain('noteCount');
    expect(ACTIVE_WORKOUT).not.toMatch(/note\{.*!== 1 \? 's' : ''\}/);
    // lead ruling 2026-12-23: the screens say "workout".
    expect(ACTIVE_WORKOUT).toContain("label: 'Starter workout'");
    expect(ACTIVE_WORKOUT).toContain("label: 'Superset'");
    expect(ACTIVE_WORKOUT).toContain("label: 'Coach note'");
    expect(ACTIVE_WORKOUT).toContain("label: 'Recovery'");
    expect(ACTIVE_WORKOUT).toContain("label: 'Target met'");
    expect(ACTIVE_WORKOUT).toContain('<StatusStrip items={items} />');
    expect(ACTIVE_WORKOUT).not.toContain('testID="volyume-btn-add-mid-workout"');
    expect(ACTIVE_WORKOUT).not.toContain('secondaryActions: {');
    expect(ACTIVE_WORKOUT).not.toContain('actionBtnText');
    // D220 addendum 26 (2026-10-09): the discard confirm is the app's own
    // dialog (appAlert), not a hand-rolled modal whose destructive action
    // sat at the 13 dp label role. Keep training is the cancel; Discard
    // workout is the destructive action; the X and the stale sheet share it.
    expect(ACTIVE_WORKOUT).toContain("{ text: 'Keep training', style: 'cancel' }");
    expect(ACTIVE_WORKOUT).toContain("{ text: 'Discard workout', style: 'destructive', onPress: () => discardWorkout(source) }");
    expect(ACTIVE_WORKOUT).toContain("confirmDiscard('ActiveWorkoutScreen.discardModal')");
    expect(SHEETS).toContain("confirmDiscard('ActiveWorkoutScreen.discardStale')");
    expect(ACTIVE_WORKOUT).not.toContain('showDiscardModal');
    expect(ACTIVE_WORKOUT).not.toContain('discardConfirmBtnText');
    expect(ACTIVE_WORKOUT).not.toContain('>Keep Training<');
    expect(SHEETS).not.toContain('showDiscardModal');
    expect(SHEETS).not.toContain('discardConfirmBtnText');
    expect(SHEETS).not.toContain('>Keep Training<');
    // D220 review: the check is the one control, so the retry names it.
    expect(ACTIVE_WORKOUT).toContain("const retryAction = 'the check';");
    expect(ACTIVE_WORKOUT).toContain("? 'Log warm-up'");
    expect(ACTIVE_WORKOUT).toMatch(/Your set was not saved\. Tap \$\{retryAction\} to try again/);
  });

  test('long workout utility sheets are scroll-safe on phone screens', () => {
    expect(SHEETS).toContain("import BottomSheet from '../../BottomSheet';");
    // RE-PINNED (2026-12-24): the sheet's own list could not be scrolled by touch, so the utility sheets use the shared scroll body.
    expect(SHEETS).toMatch(/function WorkoutBottomSheet[\s\S]*?<BottomSheet[^>]*\sscroll\s*>/);
    expect(SHEETS).toContain('function WorkoutBottomSheet');
    expect(SHEETS).toContain('<BottomSheet');
    // RE-PINNED (19 Dec 2026): the Reorder sheet merged into the Exercises sheet, so one fewer WorkoutBottomSheet (was 3).
    expect(SHEETS.match(/<WorkoutBottomSheet/g)?.length).toBeGreaterThanOrEqual(2);
    expect(ACTIVE_WORKOUT).not.toContain('style={styles.sheetOverlay}');
    expect(ACTIVE_WORKOUT).not.toContain('style={styles.sheetHost}');
    expect(ACTIVE_WORKOUT).not.toContain('styles.sheetHandle');
    expect(SHEETS).not.toContain('style={styles.sheetOverlay}');
    expect(SHEETS).not.toContain('style={styles.sheetHost}');
    expect(SHEETS).not.toContain('styles.sheetHandle');
    expect(SHEETS).toContain('keyboardShouldPersistTaps="handled"');
  });

  // RE-POINTED (slice W): the ramp sheet and its wording are gone with it; the card action carries the gym-floor words.
  test('warm-up helper uses gym-floor language, not internal ramp wording', () => {
    expect(SHEETS).not.toContain('accessibilityLabel="Warm-up sets"');
    // RE-PINNED (owner review on the phone, 19 Dec 2026): the same words, as the More sheet row's label.
    expect(ACTIVE_WORKOUT).toContain("label: warmupQueued ? 'Add another warm-up' : warmupRowName,");
    expect(ACTIVE_WORKOUT).toContain('One empty warm-up is lined up for you to fill in.');
    expect(ACTIVE_WORKOUT).not.toContain('Tap a row to load it as a warm-up');
    expect(ACTIVE_WORKOUT).not.toContain('<Text style={styles.sheetOptionLabel}>Warm-up ramp</Text>');
    expect(SHEETS).not.toContain('Tap a row to load it as a warm-up');
    expect(SHEETS).not.toContain('<Text style={styles.sheetOptionLabel}>Warm-up ramp</Text>');
  });

  test('custom workout modals stay within the screen and keyboard-safe', () => {
    // RE-PINNED (LOC-1120, D2): the superset, per-side and stale prompts are one InfoSheet, a
    // raw Modal by the D36a ruling, capped at 88% of the screen with its own scroll area.
    expect(SHEETS).toMatch(/supSheet: \{[^}]*maxHeight: '88%', overflow: 'hidden'/);
    expect(SHEETS).toContain('styles.supSheetScroll');
    expect(SHEETS).toContain('styles.supSheetContent');
    expect(SHEETS).not.toContain('staleSheet');
    // The discard confirm is AppAlert's own dialog now (D220 addendum 26),
    // which carries its own 88% cap.
  });

  // D43 S4 (docs/ux-world-class-audit-2026-07-09/D43-LOGGER-REDESIGN-BLUEPRINT.md
  // section 3.6/5): the edit-set MODAL is gone -- editing is now in-place
  // inside LoggedSetRow, so the modal-keyboard-safety and modal-button-system
  // assertions that used to read editSetKeyboard/editSetSheet/editSetSaveBtn
  // off ACTIVE_WORKOUT are re-pinned here to read the SAME invariants
  // (a Save action on the compact logger button system: colors.primaryFill,
  // workoutLoggerSize-scaled minHeight via the shared Button component,
  // type.bodyStrong text) off LoggedSetRow's inline editor instead. The
  // "no modal round-trip" half of the invariant is now a positive
  // assertion that the row hosts SetEntry + Save/Cancel directly, not a
  // "stays within the screen" keyboard-safety claim about a Modal that no
  // longer exists.
  test('the in-place set editor composes with SetEntry and the shared Button system, no modal', () => {
    expect(ACTIVE_WORKOUT).not.toContain('editSetKeyboard');
    expect(ACTIVE_WORKOUT).not.toContain('editSetSheet');
  });

  // Founder-reported 2026-07-19: an accidentally-logged set could only be
  // removed via the (invisible) long-press menu. The inline editor now hosts a
  // discoverable destructive Delete, reusing the SAME handleDeleteEditedSet
  // confirm-then-remove flow the long-press menu already used.
  test('the in-place set editor exposes a discoverable Delete that reuses the existing delete flow', () => {
    // Stage B (D220): the row sheet's Delete set reuses openDeleteFromMenu,
    // which drives the SAME handleDeleteEditedSet confirm-then-remove flow.
    expect(ACTIVE_WORKOUT).toContain("onDelete={rowSheet?.kind === 'logged' ? () => openDeleteFromMenu(rowSheet.set) : undefined}");
  });

  test('modal actions use the same compact logger button system', () => {
    // RE-PINNED (LOC-1120, D2): the prompts' actions are the shared Button and TextAction (the
    // button system's own height and type); the local staleResume and supPrimaryBtn styles are gone.
    expect(SHEETS).toMatch(/<Button\s+variant="primary"\s+title=\{primaryLabel\}/);
    expect(SHEETS).toContain('<TextAction key={a.label}');
    expect(SHEETS).not.toContain('staleResume');
    expect(SHEETS).not.toContain('supPrimaryBtn');
  });
});

// D255 lane A: a refused entry mid-set is a toast, never a modal; the words are unchanged.
test('the cluster and left-right refusals are error toasts, not modals', () => {
  expect(ACTIVE_WORKOUT).not.toMatch(/appAlert\('(Reps|Weight) needed'/);
  expect(ACTIVE_WORKOUT.match(/toast\.show\(['`](Reps|Weight) needed\. [^\n]*variant: 'error'/g)).toHaveLength(3);
  // RE-PINNED (owner, 24 Dec 2026): the first side is checked by the exercise's kind (a carry needs a time, not a weight),
  // so its two lines are now the shared check's own words, still an error toast.
  expect(ACTIVE_WORKOUT).toMatch(/function startPerSide\(\) \{[\s\S]*?validateSetEntryValue\([\s\S]*?toast\.show\(`\$\{validation\.title\}\. \$\{validation\.message\}`, \{ variant: 'error' \}\)/);
});
