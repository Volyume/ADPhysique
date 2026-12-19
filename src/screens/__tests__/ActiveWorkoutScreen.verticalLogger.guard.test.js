/**
 * Source-level regression guard — the vertical workout list + continuous
 * set sequence (logger redesign phase 2, founder-accepted architecture).
 *
 * What this suite pins and why:
 *
 *   1. JUMPING != REORDERING != SKIPPING (permanent law). Tapping a
 *      workout-list row routes through handleJumpToExercise, which does
 *      nothing but audit + setCurrentExerciseIndex - it never writes
 *      _timeCrunchSkipped, never mutates workoutExercises order, never
 *      touches programme state. Reordering has its own distinct entry
 *      points (row long-press and the overflow row, both opening the
 *      existing block-aware reorder sheet), and skipping remains exclusive
 *      to the time-crunch machinery.
 *   2. Every exercise stays reachable from the ONE focused exercise page.
 *      RE-PINNED (LOC-863, piece 6): the collapsed section headers above and
 *      below the active exercise are retired; the position control in the top
 *      bar ("Exercise n of m") opens the Exercises sheet, whose rows jump
 *      through handleJumpToExercise. The horizontal ExerciseNav strip stays
 *      retired.
 *   3. The continuous set sequence: completed sets (LoggedSetRow) render
 *      ABOVE the active entry (NowCard), upcoming prescribed sets render
 *      below it, all inside the expanded exercise - no detached "This
 *      workout" history heading, no second mental model.
 *   4. The reorder engine itself is untouched: DragReorderList +
 *      swapAdjacentBlocks (block-aware supersets), same
 *      setWorkoutExercises persistence, currentExerciseIndex re-pointed.
 */
const fs = require('fs');
const path = require('path');

const SRC = fs.readFileSync(
  path.join(__dirname, '..', 'ActiveWorkoutScreen.js'),
  'utf8',
);
// D228 item 9 (monolith first cut): the sheets' JSX moved to SessionSheets.js;
// pins on that JSX read it from there, the screen keeps every handler.
const SHEETS = fs.readFileSync(
  path.join(__dirname, '..', '..', 'components', 'workout', 'session', 'SessionSheets.js'),
  'utf8',
);
const LOGGER_SHEETS = fs.readFileSync(
  path.join(__dirname, '..', '..', 'components', 'workout', 'session', 'LoggerSheets.js'),
  'utf8',
);
const TOP_BAR = fs.readFileSync(
  path.join(__dirname, '..', '..', 'components', 'workout', 'session', 'LoggerTopBar.js'),
  'utf8',
);

describe('jump is jump: tapping another exercise never skips, reorders or advances programme state', () => {
  test('handleJumpToExercise only audits and moves focus', () => {
    const fn = SRC.match(/function handleJumpToExercise\(i\) \{[\s\S]*?\n  \}/)?.[0] ?? '';
    expect(fn).toContain('setCurrentExerciseIndex(i);');
    expect(fn).toContain("audit('workout.exercise.jump'");
    // Nothing else: no skip flag, no order mutation, no set writes.
    // D220 addendum 34 (2026-10-09, founder delegation): the ONE exception
    // to "a jump never writes _timeCrunchSkipped" is a tap on a slot Time
    // Crunch left out, which brings that slot back (an explicit choice to
    // train it). Nothing else is reordered or skipped.
    expect(fn).toContain("audit('workout.exercise.unskip'");
    expect(fn).toMatch(/idx === i && e\?\._timeCrunchSkipped \? \{ \.\.\.e, _timeCrunchSkipped: false \} : e/);
    expect(fn).not.toMatch(/_timeCrunchSkipped: true/);
    expect(fn).not.toContain('handleCompleteSet');
    expect(fn).not.toContain('handleNextExercise');
  });

  test('the Exercises sheet rows tap into handleJumpToExercise; the same sheet is the one place to reorder and add', () => {
    // RE-PINNED (LOC-863, piece 6): the navigator is now the Exercises sheet
    // (opened from the position control in the top bar); its row tap is the
    // jump handler. The one order-changing path is still the overflow sheet's
    // Reorder exercises row, now reached through the exercise menu's "More
    // options" row (handleOpenOverflow).
    expect(SRC).toContain('onJump={handleJumpToExercise}');
    expect(SRC).toContain('onExercises={() => { Keyboard.dismiss(); setShowExercisesSheet(true); }}');
    // RE-PINNED (19 Dec 2026): the Reorder sheet merged into the Exercises sheet; a row's tap closes the sheet, then jumps.
    expect(LOGGER_SHEETS).toContain('if (!it.current) setTimeout(() => onJump(it.index), 0);');
    // RE-PINNED (LOC-1100): the overflow is ONE level. The icon opens the overflow sheet itself (handleOpenOverflow);
    // there is no second menu with a "More options" row in front of it.
    // RE-PINNED (slice 1, 2026-12-18): "More" under the table opens it; the header's bare icon is gone.
    // RE-PINNED (owner review on the phone, 19 Dec 2026): More is the sixth cell of the header's toolbar.
    expect(SRC).toContain('onMore={handleOpenOverflow}');
    expect(SRC).not.toContain("label: 'More options'");
    // The More sheet no longer carries a Reorder exercises row: the Exercises sheet is the one place.
    expect(SHEETS).not.toContain('setShowReorderSheet');
    // The sheet never writes the workout itself: reordering goes through the screen's handlers, a tap only jumps.
    expect(LOGGER_SHEETS).not.toMatch(/setWorkoutExercises|handleReorder|_timeCrunchSkipped/);
    expect(SRC).not.toContain('<WorkoutOutline');
  });

  // RE-PINNED (F-183): the auto-advance and its index-change backstop are gone, so
  // a jump has no pending countdown to outlive.
  test('a jump has no pending auto-advance to outlive: there is no timer and no backstop', () => {
    expect(SRC).not.toMatch(/cancelAutoAdvance|autoAdvanceRef/);
  });

  test('_timeCrunchSkipped is written ONLY by the time-crunch/starter machinery, never by navigation', () => {
    const writes = SRC.match(/_timeCrunchSkipped: true/g) ?? [];
    // Exactly the two existing write sites: applyStarterSession and
    // handleTimeCrunch. A third write means navigation grew a skip
    // side-effect - the exact defect the law forbids.
    expect(writes.length).toBe(2);
  });
});

describe('one workout surface: the outline navigator keeps every exercise reachable (phase 2B)', () => {
  test('every exercise is a row of the Exercises sheet, one tap from the top bar', () => {
    // RE-PINNED (LOC-863, piece 6): the collapsed ExerciseSection headers
    // above and below the active exercise are retired (the page is one
    // focused exercise). Every exercise stays reachable: the top bar's
    // "Exercise n of m" control opens the Exercises sheet, which lists every
    // exercise built from outlineItems, and a tap jumps to it.
    expect(SRC).toContain("import { LeaveSheet, ExercisesSheet } from '../components/workout/session/LoggerSheets';");
    expect(SRC).not.toContain("import WorkoutOutline from");
    expect(SRC).not.toContain('ExerciseSection');
    expect(SRC).not.toContain('collapsedSectionsBefore');
    expect(SRC).not.toContain('collapsedSectionsAfter');
    expect(SRC).toContain('const exerciseSheetItems = outlineItemsShown.map((item, i) => ({');
    expect(SRC).toMatch(/<ExercisesSheet[\s\S]*?items=\{exerciseSheetItems\}\s*onJump=\{handleJumpToExercise\}/);
    expect(LOGGER_SHEETS).toContain('const infoFor = new Map(entries.map((e, i) => [e, items[i]]));');
    // The top bar's position bar and its list control (the end of the bar, on every exercise) are the ways in.
    expect(TOP_BAR).toContain('testID="volyume-exercise-position"');
    expect(TOP_BAR).toContain('testID="volyume-top-exercises"');
    expect(TOP_BAR.match(/onPress=\{onExercises\}/g)).toHaveLength(2);
    // The horizontal pill strip stays retired, and so does the phase-2
    // card-per-exercise list.
    expect(SRC).not.toContain('<ExerciseNav');
    expect(SRC).not.toContain('WorkoutExerciseRow');
  });

  test('outline totals use the same derivation the pill strip used (adjusted current, freeform fallback)', () => {
    const fn = SRC.match(/const outlineItems = workoutExercises\.map\(\(entry, i\) => \{[\s\S]*?\n  \}\);/)?.[0] ?? '';
    expect(fn).toContain('done: countProgressSets(entry.sets ?? [])');
    expect(fn).toContain('? adjustedSetCount');
    expect(fn).toContain(': entry.routineExercise?.recommendedSets) || DEFAULT_FREEFORM_TARGET_SETS');
    expect(fn).toContain('skipped: !!entry._timeCrunchSkipped');
    // Superset members carry the same 2-vs-3+ naming. F-13
    // (docs/final-certification-2026-09-05/07-FINDINGS.md, evidence A5): a
    // CIRCUIT station is named by its stored group kind instead, since the
    // 2-vs-3+ split describes supersets and giant sets, not circuits.
    expect(fn).toContain("(groupSize > 2 ? 'Giant set' : 'Superset')");
    expect(fn).toContain("? (entry.routineExercise?.groupKind === 'circuit'");
    expect(fn).toContain("? 'Circuit'");
  });
});

describe('the continuous set sequence: completed above, active entry, upcoming below - one list', () => {
  test('logged rows render ABOVE the NowCard entry, inside the expanded exercise, with no separate history heading', () => {
    // RE-PINNED for the logger rebuild stage B (D220): one SetTable; its rows
    // are built logged first, then the next row, then the pending rows.
    const loggedIdx = SRC.indexOf('loggedSets.forEach((s, i) => {');
    const nextIdx = SRC.indexOf("id: 'next',");
    const upcomingIdx = SRC.indexOf('id: `pending-${n}`,');
    expect(loggedIdx).toBeGreaterThan(-1);
    expect(nextIdx).toBeGreaterThan(loggedIdx);
    expect(upcomingIdx).toBeGreaterThan(nextIdx);
    expect(SRC).toContain('rows={setTableRows}');
    // The old two-mental-models heading is gone.
    expect(SRC).not.toContain('>This workout</Text>');
  });

  test('in-place edit, long-press delete and PR re-evaluation survive the move verbatim', () => {
    // Stage B (D220): a logged row's well opens the same editingSet state
    // (openEditSet inside openWell), Done saves through handleSaveEditedSet,
    // and the row sheet's Delete set drives openDeleteFromMenu.
    expect(SRC).toContain('onPressWell: (field) => openWell(field, s),');
    // D220 addendum 28 (3b): openWell asks first when an edit holds an unsaved
    // change, then hands to openWellNow, which opens the edit as before.
    expect(SRC).toMatch(/function openWell\(field, set = null\) \{[\s\S]{0,700}?openWellNow\(field, set\);/);
    expect(SRC).toMatch(/function openWellNow\(field, set = null\) \{[\s\S]{0,700}?openEditSet\(set\);/);
    expect(SRC).toContain('if (changed) handleSaveEditedSet(); else closeEditSet();');
    expect(SRC).toContain('openDeleteFromMenu(rowSheet.set)');
  });

  test('upcoming rows are read-only previews of the remaining prescribed working sets', () => {
    expect(SRC).toContain('for (let n = (isWarmupEntry ? workingLogged + 1 : workingLogged + 2); n <= targetSets; n += 1) {');
    // Campaign 20 Phase 2 (live set prescription resolver): the readiness-
    // trimmed computeSetTargets snapshot (displaySetTargets) is retired.
    // Upcoming previews now read the SAME reactive resolver-derived
    // `prescriptions` array the NowCard range uses - position n renders
    // prescriptions[n - 1].repsBand, which already carries the readiness
    // trim (applied INSIDE resolveSetPrescription, never re-applied by the
    // screen - the double-trim guard in livePrescription.js's own tests).
    expect(SRC).toContain('const p = prescriptions[n - 1] ?? null;');
    // No handlers: pending rows cannot log, edit or navigate.
    const upcoming = SRC.match(/for \(let n = \(isWarmupEntry[\s\S]*?check: 'pending',/)?.[0] ?? '';
    expect(upcoming).not.toContain('onPress');
    expect(upcoming).not.toContain('onCheck');
  });
});

describe('the reorder engine is the untouched block-aware sheet', () => {
  test('DragReorderList + swapAdjacentBlocks + index re-pointing all remain', () => {
    // RE-PINNED (19 Dec 2026): the list lives in the Exercises sheet (LoggerSheets.js), handed the same handlers.
    expect(LOGGER_SHEETS).toContain('<DragReorderList');
    expect(LOGGER_SHEETS).toContain('onReorder={onReorder}');
    expect(LOGGER_SHEETS).toContain('getGroupId={groupOf}');
    expect(LOGGER_SHEETS).toContain("const groupOf = (e) => e?.supersetGroupId ?? null;");
    expect(SRC).toMatch(/<ExercisesSheet[\s\S]*?onReorder=\{handleReorderWorkoutExercises\}/);
    const fn = SRC.match(/function handleReorderWorkoutExercises\(nextExercises\) \{[\s\S]*?\n  \}/)?.[0] ?? '';
    expect(fn).toContain('const movedEntry = workoutExercises[currentExerciseIndex];');
    expect(fn).toContain('const newIndex = nextExercises.indexOf(movedEntry);');
  });
});
