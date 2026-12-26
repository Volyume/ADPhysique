// lead ruling 2026-12-23: text a person reads says "workout", not "session"; the wording pins below follow.
/**
 * LOC-1100: bring the shipped logger up to the owner's written review and PDF. Source guards for what the screen
 * must keep doing (each was the other way before this change):
 *
 *   - the overflow is ONE level: More (the action bar's last button since the owner review on the phone, 19 Dec
 *     2026) opens the overflow sheet itself; there is no second menu, no "More options" row, and Previous exercise
 *     and Add warm-up sets are not rows of it (defect 2);
 *   - Previous exercise is a visible button beside Next exercise (defect 3);
 *   - every LAST cell opens the exact session it came from and the set it shows (defect 14);
 *   - the plan note and the muscle and equipment reach the card (defects 4, 5);
 *   - one record signal after a set: the toast only carries the Share action (defect 12);
 *   - the Workout settings copy is the approved short copy (defect 7).
 */
const fs = require('fs');
const path = require('path');

const SRC = path.join(__dirname, '..', '..');
const read = (rel) => fs.readFileSync(path.join(SRC, rel), 'utf8');
const ACTIVE = read('screens/ActiveWorkoutScreen.js');
const SHEETS = read('components/workout/session/SessionSheets.js');
const SETTINGS = read('screens/SettingsWorkoutScreen.js');
// RE-PINNED (owner review on the phone, 19 Dec 2026, "all the buttons are off screen"): the header is a four-cell toolbar
// and the screen's rarer exercise actions are the first rows of the ONE overflow sheet (`moreExerciseRows`).
const rows = ACTIVE.slice(ACTIVE.indexOf('const moreExerciseRows = ['), ACTIVE.indexOf('].filter(Boolean);', ACTIVE.indexOf('const moreExerciseRows = [')));
const overflow = SHEETS.slice(SHEETS.indexOf('visible={showOverflow}'), SHEETS.indexOf('</WorkoutBottomSheet>', SHEETS.indexOf('visible={showOverflow}')));

describe('the overflow is one level (defect 2)', () => {
  test('the icon opens the overflow sheet; no second menu, no More options row', () => {
    // RE-PINNED (slice 1, 2026-12-18): the bare "..." beside the title is gone (owner: not self-explanatory). "More" is one of
    // four labelled actions under the set table and opens the same overflow sheet.
    // RE-PINNED (owner review on the phone, 19 Dec 2026): More is the toolbar's last cell, the same handler, and the
    // screen's rows are drawn inside the one overflow sheet (still one level: no sheet opens a second menu).
    expect(rows.length).toBeGreaterThan(0);
    expect(ACTIVE).toContain('onMore={handleOpenOverflow}');
    expect(ACTIVE).toContain('exerciseRows={moreExerciseRows}');
    expect(overflow).toContain('{(exerciseRows || []).map((row) => (');
    expect(ACTIVE).not.toContain('onMenu=');
    expect(ACTIVE).not.toMatch(/showExerciseMenu|handleOpenExerciseMenu|<ExerciseMenu/);
    expect(rows).not.toContain("'More options'");
    expect(ACTIVE).not.toContain('menuRows');
    expect(SHEETS).not.toContain('menuRows');
    expect(overflow).not.toContain("'More options'");
  });

  test('Previous exercise and the duplicate Add warm-up sets are not overflow rows', () => {
    // RE-PINNED (owner review on the phone, 19 Dec 2026): the one warm-up action is the screen's More row (one
    // 'Smart warm-up' in the screen, none written into the sheet itself), and Previous exercise is the button beside
    // Next, in neither.
    expect(overflow.length).toBeGreaterThan(0);
    expect(overflow).not.toContain('Previous exercise');
    expect(overflow).not.toMatch(/label=\{?["'`][^"'`]*[Ww]arm-up/);
    expect(rows).not.toContain("key: 'previous'");
    expect(rows).not.toContain('Previous exercise');
    expect((ACTIVE.match(/'Smart warm-up'/g) || []).length).toBe(1);
  });
});

describe('Previous exercise is a visible button beside Next (defect 3)', () => {
  test('a secondary button with its own testID that jumps to the exercise before, left out on the first', () => {
    expect(ACTIVE).toContain('testID="volyume-btn-previous-exercise"');
    expect(ACTIVE).toContain('onPress={() => handleJumpToExercise(currentExerciseIndex - 1)}');
    expect(ACTIVE).toContain("const previousExerciseName = currentExerciseIndex > 0 ?");
    expect(ACTIVE).toContain('<SecondaryButton');
  });
});

describe('every LAST cell opens its exact session (defect 14)', () => {
  test('no LAST press passes a null set index; each hands the cell itself to openLast', () => {
    expect(ACTIVE).not.toMatch(/openLast\((warm|isWarmupEntry)\s*\?/);
    expect(ACTIVE).not.toMatch(/openLast\(n - 1\)|openLast\(progressNum - 1\)|openLast\(workingLogged\)/);
    expect(ACTIVE).toContain('onPressLast: lc ? () => openLast(lc) : undefined,');
    // RE-PINNED (competitor list row 9, 24 Dec 2026): on the set being entered the tap fills both boxes.
    expect(ACTIVE).toContain('onPressLast: nextLast && !perSide ? applyLastSetForNext : undefined,');
    expect(ACTIVE).toContain("session: lc?.sessionKey ?? 'latest',");
  });

  test('the cell carries the workout it came from and its own index (no cell is carried from another set)', () => {
    expect(ACTIVE).toContain('sessionKey: sessionKeyOf(exact)');
    expect(ACTIVE).not.toContain('sessionKeyOf(carried)');
    expect(ACTIVE).toContain('lastWorkingSetAt(prevWorkingSets, workingIndex)');
    expect(ACTIVE).toContain('warmup: true, sessionKey: sessionKeyOf(w)');
  });
});

describe('the card carries the plan note and the muscle and equipment (defects 4 and 5)', () => {
  test('the screen passes the routine exercise note and leads the prescription with the shared meta label', () => {
    // Owner review on the phone, 19 Dec 2026: the plan note is NOT on the logger (it showed on some exercises and not
    // others and repeated Guide). Guide is its one home: GuideBody draws the routine's note above the instructions.
    expect(ACTIVE).not.toContain('testID="volyume-plan-note"');
    expect(ACTIVE).not.toMatch(/>Plan note</);
    expect(require('fs').readFileSync(require('path').join(__dirname, '..', '..', 'components', 'workout', 'exerciseDetail', 'GuideBody.js'), 'utf8'))
      .toMatch(/const routineNotes = routineExercise\?\.notes \|\| null;/);
    expect(ACTIVE).not.toContain('note={routineExercise?.notes || null}');
    expect(ACTIVE).toMatch(/const prescriptionText = joinSep\(\s*exerciseMetaLine\(exercise\),/);
  });
});

describe('one record signal, no rest caption, one short settings copy (defects 7 and 12)', () => {
  test('the toast is raised only when it carries the Share action', () => {
    expect(ACTIVE).toContain('if (share) toastRecord(record,');
  });

  test('the Personal best row is the card\'s signal and it is still drawn', () => {
    expect(ACTIVE).toContain("record: detectedPRs.some((pr) => pr.setId === s.id),");
  });

  test('the approved short Workout settings copy, none of the long sentences', () => {
    expect(SETTINGS).toContain('Your preferred workout duration. Plans and suggestions adapt to this.');
    // Re-pinned 2026-12-20 (design round 6, V6-009): shortened so the stepper stays on the row's line at 360 as at 412.
    expect(SETTINGS).toContain('When an exercise sets no rest.');
    expect(SETTINGS).toContain('Starts after a set is logged.');
    expect(SETTINGS).toContain('Show the large countdown automatically.');
    expect(SETTINGS).toContain('Sound and vibration when rest ends.');
    expect(SETTINGS).toContain('Play countdown and end-of-rest sounds.');
    expect(SETTINGS).not.toMatch(/even with the phone locked|any set with no per-exercise rest|keep working either way|actually fits/);
  });
});

describe('the docked column at large text (LOC-1100, reviewer finding 2; RE-POINTED round 2, 2026-12-18)', () => {
  // RE-POINTED: was "Previous exercise leaves the dock and sits at the foot of the sets". The owner's review wants one order at
  // large text: rest timer, Up next, Next exercise, then Previous exercise directly under it (it used to be drawn above the
  // rest timer while Next was below it, on main too).
  test('at large text the dock reads rest timer, Up next, Next exercise, Previous exercise; one Previous button', () => {
    // The dock holds Previous beside Next only when the text is not stacked.
    expect(ACTIVE).toContain('{previousExerciseName && !stackAdvance ? (');
    // At large text the same button follows Next exercise inside the advance column.
    expect(ACTIVE).toContain('{previousExerciseName && stackAdvance ? <View>{previousButton}</View> : null}');
    expect(ACTIVE).not.toContain('{stackAdvance && previousButton && !inputOpen ? <View style={styles.advance}>');
    // RE-PINNED (owner review on the phone, 19 Dec 2026): Up next is the rest card's footer, so it is written inside the
    // RestTimer element; the order of the drawn column is unchanged.
    const rest = ACTIVE.indexOf('<RestTimer\n          controlsHidden={inputOpen}\n          footer={');
    const upNext = ACTIVE.indexOf('testID="volyume-up-next"');
    const next = ACTIVE.indexOf('testID="volyume-btn-next-exercise"');
    const prev = ACTIVE.indexOf('{previousExerciseName && stackAdvance ? <View>{previousButton}</View> : null}');
    expect(rest).toBeGreaterThan(0);
    expect(rest).toBeLessThan(upNext);
    expect(upNext).toBeLessThan(next);
    expect(next).toBeLessThan(prev);
    expect((ACTIVE.match(/testID="volyume-btn-previous-exercise"/g) || []).length).toBe(1);
  });
});

describe('R76: the card matches PDF p02 (LOC-1100, CEO ruling 13 Dec)', () => {
  test('Previous exercise keeps the width its one-line label needs below 400 dp (equal halves above), with no leading icon', () => {
    const start = ACTIVE.indexOf('const previousButton = previousExerciseName');
    const button = ACTIVE.slice(start, ACTIVE.indexOf(') : null;', start));
    expect(button).toContain('label="Previous exercise"');
    expect(button).not.toContain('icon=');
    // RE-PINNED (owner review on the phone, 19 Dec 2026): on the last exercise there is no Next, so Previous takes the full
    // width (advanceCell); beside Next it keeps the width its label needs.
    // Re-pinned 2026-12-20: usability round one (X10-014): from 400 dp the pair are equal halves (equalAdvance).
    expect(ACTIVE).toContain('<View style={isLastExercise || equalAdvance ? styles.advanceCell : styles.advancePrevious}>{previousButton}</View>');
    expect(ACTIVE).toMatch(/advancePrevious: \{ flexShrink: 0 \}/);
  });

  test('the prescription is "N × a–b reps" (multiplication sign, en dash), never "N sets · a-b reps"', () => {
    // Re-cut onto the round 4 producer (LOC-1083, X1): formatSetsByReps writes "N × range", formatRange the en dash.
    expect(ACTIVE).toContain('formatSetsByReps(setsShown, prescribedReps)} reps`');
    // The sets it names are the rows on show: one added past the target counts from the moment its row is there.
    expect(ACTIVE).toContain('const setsShown = targetSets && Math.max(targetSets, workingLogged + (armedExtraRow ? 1 : 0));');
    expect(ACTIVE).toContain('formatRange(prescribedBand.min, prescribedBand.max)');
    expect(ACTIVE).not.toContain(".replace('-', '–')");
  });

  test('the rep range cannot split at large text: no break after the en dash or at its spaces (R68)', () => {
    expect(ACTIVE).toContain('keepRangeTogether(setsShown && repsPrescribed ?');
    expect(ACTIVE).toContain('keepRangeTogether(!setsShown && repsPrescribed ?');
    expect(ACTIVE).toMatch(/import \{[^}]*\bkeepRangeTogether\b[^}]*\} from '..\/lib\/displayFormat'/);
  });

  // RE-PINNED (owner review, 19 Dec 2026, "Alignment of best and last session is wrong"): label-sized cells put the
  // divider off the panel's centre (190 on one exercise, 203 on another, never 206 at 412). The cells are now EXACTLY
  // equal halves, and the label that needed the room is "Last session", which fits half the panel at 360 on one line.
  test('the strip cells are equal halves and the right label is "Last workout", so the divider is on the centre line', () => {
    const HEADER = read('components/workout/session/ExerciseHeader.js');
    expect(HEADER).toMatch(/cellHalf: \{ flex: 1, flexBasis: 0, minWidth: 0 \}/);
    expect(HEADER).not.toMatch(/flexBasis: 'auto'/);
    expect(HEADER).toContain("label={today ? (recent.newBest ? 'Today · new best' : 'Today') : 'Last workout'}");
    expect(HEADER).not.toContain('Last workout · best set');
    expect(HEADER).not.toContain('Last session · best set');
  });

  test('the strip reads the same best estimated 1RM Records reads, under the label "Estimated 1RM"', () => {
    expect(ACTIVE).toContain('.records.lifetime.bestEstimatedMax');
    expect(ACTIVE).toContain('recordsBest?.value');
    expect(ACTIVE).not.toContain('last.bestEstimatedMax');
    expect(read('components/workout/session/ExerciseHeader.js')).not.toMatch(/Estimated 1RM · last session/);
  });
});
