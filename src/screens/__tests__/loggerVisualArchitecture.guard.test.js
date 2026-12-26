/**
 * Logger architecture, pinned as law.
 *
 * Phase 2B (the founder's real-Android screenshots) fixed the logger's
 * information architecture: the active set must not drift down the page as
 * sets are logged, rest must stay a compact strip, completed work must not be
 * louder than current work, and forward navigation must not be buried.
 *
 * RE-PINNED for the logger rebuild (register D220, 12-BUILD-SPEC.md section
 * 6, stages A to C): the session sheet hosts every exercise as a section and
 * only the active section mounts rows; the row's check is the ONE control
 * that logs a set (the bottom bar is gone); the fold of three or more logged
 * rows lives inside the set table; the keypad replaces the steppers and the
 * system keyboard; no plate readout and no RPE or RIR input in any session
 * component. Kept as they were: the rest strip docked outside the scroll,
 * compact, one render site; no routine est-max copy; PR detection and the
 * record line present; the celebration present; no trophy on a log control
 * (D150); Android keyboardDismissMode none; one Finish (now the labelled "Finish" in LoggerTopBar, LOC-863).
 *
 * RE-PINNED (LOC-863, piece 6 of LOC-855): the logger is rebuilt to the
 * approved layout. The session sheet of collapsed exercise sections
 * (SessionHeader, SessionToolbar, ExerciseSection) is gone: the page is ONE
 * focused exercise (ExerciseHeader, the SetTable, the actions under it, Next
 * exercise), the position in LoggerTopBar opens the Exercises sheet for every
 * other exercise, and the rest strip is the approved ink panel. What the laws
 * below protect is unchanged (one table, only the active exercise mounts rows,
 * the strip outside the scroll, one control that logs a set, one Finish);
 * only the source anchors moved.
 *
 * Behaviour is pinned by the logger's behaviour suites; this one pins
 * STRUCTURE, byte-level against the real source (the file's convention).
 */
const fs = require('fs');
const path = require('path');

const SRC = fs.readFileSync(path.join(__dirname, '..', 'ActiveWorkoutScreen.js'), 'utf8');
const REST = fs.readFileSync(path.join(__dirname, '..', '..', 'components', 'RestTimer.js'), 'utf8');
const SESSION_DIR = path.join(__dirname, '..', '..', 'components', 'workout', 'session');
const SET_TABLE = fs.readFileSync(path.join(SESSION_DIR, 'SetTable.js'), 'utf8');
const SET_ROW = fs.readFileSync(path.join(SESSION_DIR, 'SetRow.js'), 'utf8');
const EXERCISE_HEADER = fs.readFileSync(path.join(SESSION_DIR, 'ExerciseHeader.js'), 'utf8');
const TOP_BAR = fs.readFileSync(path.join(SESSION_DIR, 'LoggerTopBar.js'), 'utf8');
// Absence laws are about RENDERED copy and code; components' own comments
// naming what they left out are history, not surface. Strip before asserting.
const strip = (src) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

describe('the focused exercise: one table, and only the active exercise mounts rows', () => {
  test('the exercise header is pinned under the top bar; one ScrollView hosts the one table, its column labels sticking', () => {
    // RE-PINNED (LOC-863, piece 6): the collapsed headers above and below the
    // active section are retired; the scroll holds one focus block.
    const topBarIdx = SRC.indexOf('<LoggerTopBar');
    const scrollIdx = SRC.indexOf('<ScrollView\n          ref={scrollRef}');
    const focusIdx = SRC.indexOf('style={styles.focus}');
    const headerIdx = SRC.indexOf('<ExerciseHeader');
    const tableIdx = SRC.indexOf('<SetTable');
    expect(topBarIdx).toBeGreaterThan(-1);
    // RE-PINNED (owner, 24 Dec 2026: "keep the exercise, guide etc and previous static but just scroll the sets").
    expect(headerIdx).toBeGreaterThan(topBarIdx);
    expect(scrollIdx).toBeGreaterThan(headerIdx);
    expect(focusIdx).toBeGreaterThan(scrollIdx);
    expect(tableIdx).toBeGreaterThan(focusIdx);
    expect(SRC).toContain('const STICKY_COLUMNS = [1];');
    expect(SRC).toContain('stickyHeaderIndices={STICKY_COLUMNS}');
    expect(SRC.indexOf('<SetColumns')).toBeGreaterThan(focusIdx);
    expect(SRC.indexOf('<SetColumns')).toBeLessThan(tableIdx);
    expect(SRC).toContain('const headerCompact = keyboardUp && (inputOpen || !!cluster);');
    // Exactly one table and one header: the active exercise's.
    expect(SRC.match(/<SetTable/g)?.length).toBe(1);
    expect(SRC.match(/<ExerciseHeader/g)?.length).toBe(1);
    // No other exercise draws rows or a card: the sections are retired. The
    // focus block is keyed on the slot and the exercise, so a jump or a swap
    // remounts the table (a long session's fold never greets the next
    // exercise pre-expanded).
    expect(SRC).not.toContain('ExerciseSection');
    expect(SRC).not.toContain('collapsedSectionsBefore');
    expect(SRC).not.toContain('collapsedSectionsAfter');
    expect(SRC).not.toContain('<SessionHeader');
    expect(SRC).toMatch(/<View key=\{`\$\{currentEntry\?\.routineExercise\?\.id \?\? currentExerciseIndex\}-\$\{exercise\?\.id \?\? 'none'\}`\}[^>]*style=\{styles\.focus\}>/);
  });

  test('the old navigators stay retired', () => {
    expect(SRC).not.toContain('<WorkoutOutline');
    expect(SRC).not.toContain('renderWorkoutListRow');
    expect(SRC).not.toContain('expandedExercise');
    expect(SRC).not.toContain('<ExerciseNav');
    expect(SRC).not.toContain('WorkoutExerciseRow');
  });
});

describe('active-set stability: completing work never pushes the input away (hard law)', () => {
  test('every logged row stays in the table: no fold (LOC-1016, L2, the approved frame keeps each set on the page)', () => {
    expect(SET_TABLE).not.toMatch(/FOLD_AT|foldable|FoldLine|earlier logged sets/);
    // The screen keeps no fold state of its own either.
    expect(SRC).not.toContain('historyExpanded');
  });

  test('the next row keeps its place: logged rows above it, pending rows below it, in one table', () => {
    const loggedIdx = SRC.indexOf('loggedSets.forEach((s, i) => {');
    const nextIdx = SRC.indexOf("id: 'next',");
    const pendingIdx = SRC.indexOf('id: `pending-${n}`,');
    expect(loggedIdx).toBeGreaterThan(-1);
    expect(nextIdx).toBeGreaterThan(loggedIdx);
    expect(pendingIdx).toBeGreaterThan(nextIdx);
    expect(SRC).toContain('rows={setTableRows}');
  });
});

describe('rest is a compact strip docked outside the workspace scroll (failure 2)', () => {
  test('the strip renders after the ScrollView, before the keyboard step bar, never inside the scroll', () => {
    const scrollClose = SRC.indexOf('</ScrollView>');
    // RE-PINNED (owner review on the phone, 19 Dec 2026): the strip carries the "Up next" row as its footer, so the
    // element spans lines; it is still the one render site, after the ScrollView.
    const restIdx = SRC.indexOf('<RestTimer\n          controlsHidden={inputOpen}\n          footer={');
    const keypadIdx = SRC.indexOf('<KeyboardBar');
    expect(scrollClose).toBeGreaterThan(-1);
    expect(restIdx).toBeGreaterThan(scrollClose);
    expect(keypadIdx).toBeGreaterThan(restIdx);
    // Exactly one render site.
    // D220 addendum 30 (audit D5): the strip hides its controls while a well is open.
    expect(SRC.match(/<RestTimer\b/g)?.length).toBe(1);
    expect(SRC).toMatch(/<RestTimer\s+controlsHidden=\{inputOpen\}/);
  });

  // RE-PINNED (LOC-863, piece 6): the strip is now the approved ink panel (a
  // rounded dark container, white readout, outlined 48 dp controls), so "no card
  // chrome" and "one 44 dp row" are retired. What still holds: it stays compact
  // (no tall card, no oversized readout literal), the controls are 48 dp, the
  // drain line is the 2 dp line along the top, and the controls keep their
  // spoken names and the held-repeat and clamp behaviour.
  test('the strip is the one compact variant: ink panel, no tall card, 48 dp controls, a 2 dp drain line', () => {
    // RE-PINNED (LOC-1100, PDF p02): the rest timer is a paper card with a hairline and Adjust, not the ink strip.
    // RE-PINNED (owner review on the phone, 19 Dec 2026): the card is the same FILLED surface panel as the lift summary,
    // with no outline (the outlined card read as left over from the old design). Still never the ink strip.
    expect(REST).toMatch(/container: \{\s*backgroundColor: pv\.color\.surface,\s*borderRadius: pv\.round\.panel,/);
    expect(REST).not.toMatch(/container: \{\s*backgroundColor: pv\.color\.ink,/);
    const container = REST.match(/\n  container: \{[^}]*\}/)?.[0] ?? '';
    expect(container).not.toMatch(/border(Width|Color)/);
    // Re-pinned 2026-12-20: usability round one (A1): no Adjust link; the readout face is "volyume-rest-face".
    expect(REST).toContain('testID="volyume-rest-face"');
    expect(REST).not.toContain('SectionLinkFace label="Adjust"');
    expect(REST).not.toMatch(/minHeight: 64/);
    expect(REST).not.toMatch(/fontSize: 2\d/);
    expect(REST).toMatch(/adjust: \{\s*minHeight: 48,/);
    expect(REST).toMatch(/drainTrack: \{\s*height: 2,/);
    // The drain line is drawn only while a rest runs: on an idle card the empty track read as a stray line.
    expect(REST).toMatch(/\{restTimerActive \? \(\s*<View\s+style=\{styles\.drainTrack\}/);
    for (const label of ['Remove 15 seconds', 'Add 15 seconds', 'Skip rest timer']) {
      expect(REST).toContain(label);
    }
    expect(REST).toContain('startRepeat(delta)');
    expect(REST).toContain('clampRestDelta');
  });
});

describe('the check is the one control that logs a set; the bar is gone', () => {
  test('the next row\'s check calls the existing press handler; mid-cluster it finishes the cluster', () => {
    expect(SRC).toContain('onCheck: cluster ? finishCluster : handleCompleteSetPress,');
    expect(SRC).not.toContain('<WorkoutBottomBar');
    expect(SRC).not.toContain("from '../components/workout/WorkoutBottomBar'");
    // The logging primary keeps its test id through the row.
    expect(SET_ROW).toContain("const COMPLETE_SET_TEST_ID = 'volyume-btn-complete-set';");
  });

  test('the retired bar\'s other jobs have homes: Add set under the table, Finish in the top bar, the Next exercise button with no countdown', () => {
    // RE-PINNED (LOC-863, piece 6): Add set is a TextAction under the table
    // (the card footer is gone), Finish is the labelled control in
    // LoggerTopBar, and there is no auto-advance (F-183): the lifter presses
    // the Next exercise button.
    // RE-PINNED (owner review on the phone, 19 Dec 2026): Add set is the first button of the row that closes the set
    // table (SetTable's footer), the same handler and testID.
    expect(SRC).toContain('onAddSet={armExtraSet}');
    expect(SET_TABLE).toMatch(/<Button variant="secondary" size="sm" icon="add" title="Add set" onPress=\{\(\) => onAddSet\(\)\} testID="volyume-btn-extra-set"/);
    expect(SRC).toContain('onFinish={handleFinishWorkout}');
    expect(TOP_BAR).toContain('testID="volyume-workout-finish"');
    expect(SRC).not.toContain('CountdownLine');
    expect(SRC).toMatch(/<PrimaryButton\s+label="Next exercise"\s+onPress=\{handleNextExercise\}\s+testID="volyume-btn-next-exercise"/);
  });

  test('a quiet row: no per-row card chrome', () => {
    const rowBlock = SET_ROW.match(/\n  row: \{[^}]*\}/s)?.[0] ?? '';
    expect(rowBlock).toBeTruthy();
    expect(rowBlock).not.toContain('borderWidth');
    expect(rowBlock).not.toContain('borderRadius');
    expect(rowBlock).not.toContain('backgroundColor');
  });
});

describe('the phone\'s keyboard is the input, with the step bar above it (D220 addendum 18)', () => {
  test('the entry and the in-place edit write through the existing handlers', () => {
    // Re-pinned 2026-12-20: usability round one (A2): the write first notes which row was changed (the idle clock's hold).
    expect(SRC).toMatch(/function writeActiveField\(field, next\) \{\s*changedEntryKeyRef\.current = entryChangeKey;\s*if \(editingSet\) setEditValue/);
    expect(SRC).toContain('else handleCurrentSetChange({ ...currentSet, [field]: next, isGhost: false });');
    expect(SRC).toContain('if (changed) handleSaveEditedSet(); else closeEditSet();');
    // The open well is a TextInput on the phone's keyboard, the one path.
    expect(SRC).toContain('const inputOpen = activeField != null;');
    expect(SRC).toContain('const activeInputField = activeField ? {');
    expect(SRC).not.toContain('systemKeyboard');
    expect(SRC).not.toContain('<Keypad');
    expect(SET_ROW).toContain('<TextInput');
    // The return key and the accessory id pass through unchanged (D220
    // addendum 23): an iOS number pad gets no return key type, so the system
    // draws no return-key capsule, and the keyboard bar is its accessory.
    expect(SET_ROW).toContain('returnKeyType={input.returnKeyType}');
    expect(SET_ROW).toContain('inputAccessoryViewID={input.inputAccessoryViewID}');
    expect(SRC).toContain("const LOGGER_BAR_ACCESSORY_ID = 'volyume-logger-keyboard-bar';");
    expect(SRC).toContain('returnKeyType: iosPad ? undefined :');
    // One accessory per input, named by field and row and keyed by that name
    // (2026-10-09 audit B1 and B2): React Native attaches an accessory to the
    // input it finds once, so a shared bar stayed on the first input.
    expect(SRC).toContain("inputAccessoryViewID: Platform.OS === 'ios' ? barAccessoryId : undefined,");
    expect(SRC).toContain('<InputAccessoryView key={barAccessoryId} nativeID={barAccessoryId}>');
    // Mid-cluster the bar's action is Finish cluster, as the row's check is (audit B3).
    expect(SRC).toContain('if (cluster) finishCluster(); else handleCompleteSetPress();');
    // tick-all reads nextRowShown, so it is declared first (audit C1).
    expect(SRC.indexOf('const nextRowShown =')).toBeLessThan(SRC.indexOf('const tickAllCount ='));
    expect(SRC.indexOf('const activeExerciseType =')).toBeLessThan(SRC.indexOf('const restSheetNextLabel ='));
    // The keyboard going away closes the well (audit C6); no safe inset under
    // a bar that sits on the keyboard (audit C5).
    expect(SRC).toContain("Keyboard.addListener('keyboardDidHide'");
    expect(SRC).not.toContain('safeBottom={safeBottom}');
    // D220 addendum 28: the row's marker names the set type (4a); Add set
    // before the target adds a pending row (2a). 3b amended (founder report
    // 2026-10-11): leaving an edit saves it, nothing asks.
    expect(SRC).toContain("const SET_TYPE_MARKERS = Object.freeze({ warmup: 'W', dropset: 'D', myo_reps: 'M', rest_pause: 'R', amrap: 'A' });");
    // Founder decision 2026-10-19 (Add warm-up sets): the lined-up warm-up
    // rows take the same marker, a third use.
    expect((SRC.match(/marker: markerForSet\(/g) || []).length).toBe(3);
    // Re-pinned 2026-10-17: Add set adjusts the per-exercise target map
    // (Remove set's partner), kept for the session.
    expect(SRC).toContain('if (!targetComplete) { adjustTargetSets(+1); return; }');
    expect(SRC).not.toContain('Discard changes?');
    expect(SRC).toContain('handleSaveEditedSet().then((saved) => { if (saved) openWellNow(field, set); });');
    expect(SRC).toContain('if (editIsDirty()) handleSaveEditedSet(); else closeEditSet();');
  });

  test('the step bar can never produce a number the typed fields refused', () => {
    expect(SRC).toContain("from '../lib/keypadEntry'");
    expect(SRC).toContain("writeActiveField('weight', String(stepValue(weightWellText(activeSource?.weight), delta, activeRules, 0)));");
    expect(SRC).toContain("writeActiveField('reps', stepValue(activeSource?.reps, delta, REPS_RULES, 1));");
  });
});

describe('estimated-max/PR split (failure 7): record system intact, routine copy gone', () => {
  test('no logger surface renders routine est-max copy', () => {
    for (const src of [SET_ROW, SET_TABLE, EXERCISE_HEADER]) {
      expect(strip(src)).not.toContain('Est. max');
      expect(src).not.toContain('calculate1RM');
    }
  });

  test('PR detection survives; a record marks its row and nothing else about records sits on the table; no trophy on a log control (D150)', () => {
    expect(SRC).toContain('detectPR');
    // D220 addendum 9 (founder render verdict): no record threshold line,
    // no Target cell, no coach sentence on the logger. A record is the small
    // mark under the set number; the records sheet carries the bests.
    expect(SRC).not.toContain('prTarget');
    expect(SRC).not.toContain('const coachLine');
    expect(SRC).not.toContain('volyume-coach-line');
    expect(SRC).not.toContain("from '../lib/workoutRecordLine'");
    expect(SRC).not.toContain('target:');
    expect(SRC).toContain("record: detectedPRs.some((pr) => pr.setId === s.id),");
    expect(SRC).not.toMatch(/primaryIcon=\{[^}]*trophy/);
    expect(strip(SET_ROW)).not.toMatch(/trophy/);
    // LOC-1016 (L2): the record EARNED is feedback (the row's own "Personal best" marker, the toast, the
    // announcement and the haptic through noteRecord), never a line under the table; the threshold line above
    // stays banned.
    expect(SRC).toContain('noteRecord({');
    expect(SRC).not.toMatch(/<RecordLine\b/);
    expect(SRC).not.toContain('showPRCelebration');
    expect(SRC).not.toContain('loggerNoticeTop');
    expect(SRC).not.toContain('loggerBottomInset');
  });
});

describe('the bans hold in every session component (source guard)', () => {
  test('no plate readout, no RPE or RIR input, no hex colour, no fontSize literal', () => {
    const files = fs.readdirSync(SESSION_DIR).filter((f) => f.endsWith('.js'));
    expect(files.length).toBeGreaterThan(5);
    for (const f of files) {
      const code = strip(fs.readFileSync(path.join(SESSION_DIR, f), 'utf8'));
      expect(code).not.toMatch(/\bplates?\b/i);
      expect(code).not.toMatch(/\bRPE\b|\bRIR\b/);
      expect(code).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
      expect(code).not.toMatch(/fontSize:\s*\d/);
    }
  });
});

describe('Android input-focus fix survives the restructure', () => {
  test('the workspace ScrollView keeps keyboardDismissMode none (both platforms since VOLYUME-3J)', () => {
    expect(SRC).toContain('keyboardDismissMode="none"');
    expect(SRC).not.toContain("'on-drag'}");
  });
});
