/**
 * The second logger bug audit (D220 addendum 37, founder order 2026-10-09:
 * "Search the entire logger for bugs"). Source-level pins for the fixes the
 * lead verified from the Opus read-only audit, written to FAIL if any is
 * undone:
 *   - the hardware back listener lives inside useFocusEffect (blocker 1);
 *   - the set draft saves typed work only, once the load has restored (D1);
 *   - the other well of the row being edited keeps the typed values (D2);
 *   - delete from the sheet on the row already being edited confirms
 *     directly (D3);
 *   - the entry reset is keyed on the exercise id and closes the row sheet,
 *     and a hold cancels the auto-advance (D4, D15);
 *   - the logged row carries its note and a saved note stays in the row (D5);
 *   - Finish folds a typed mini-set (D6);
 *   - the bar steps by the loadable step, down to the previous bell (D7);
 *   - the time well's keyboard is a number pad on Android (D8);
 *   - no "Set 4 of 3" past the target (D10);
 *   - Time Crunch's rest cut reaches the timer (D13);
 *   - Use past the target arms the extra set (D14);
 *   - amber is off the quiet-line buttons and glyphs (P2), at the label role (P3)
 *     (RE-PINNED, LOC-863 piece 6: they are the shared TextAction and Icon,
 *     ink in the approved palette, the action role at the small size);
 *   - a delete is spoken (P5); the re-seed carries the last reps (P6);
 *   - a refused set keeps the keyboard (P10); tick-all never counts drop sets (P12);
 *   - the lock-screen Log finishes a cluster (unsure 2).
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const SRC = read('screens/ActiveWorkoutScreen.js');
const WARMUP_SRC = read('lib/warmupRamp.js');
const ROW = read('components/workout/session/SetRow.js');
const TABLE = read('components/workout/session/SetTable.js');
const BUTTON = read('components/Button.js');
const STRIP = read('components/workout/StatusStrip.js');

describe('the second logger audit stays fixed', () => {
  test('blocker 1: the hardware back listener is focus-scoped', () => {
    expect(SRC).toMatch(/useFocusEffect\(\s*useCallback\(\(\) => \{\s*const sub = BackHandler\.addEventListener\('hardwareBackPress'/);
    expect(SRC).not.toMatch(/useEffect\(\(\) => \{\s*const sub = BackHandler\.addEventListener/);
  });

  // Lead ruling 2026-12-23: Android Back never offers to discard the workout.
  test('hardware Back closes what is open, then minimises; it never reaches the discard', () => {
    const fn = SRC.slice(SRC.indexOf('const handleHardwareBack = () => {'), SRC.indexOf('const hardwareBackRef = useRef(null);'));
    expect(fn).toMatch(/if \(inputOpen \|\| editingSet\) \{\s*handleInputOk\(\);/);
    expect(fn).toContain('handleMinimise();');
    expect(fn).not.toMatch(/discard|handleCancelWorkout|endWorkout/i);
    expect(SRC).toContain('hardwareBackRef.current?.();');
  });

  test('D1: the draft saves typed work only, after the load', () => {
    expect(SRC).toContain('if (!draftArmedRef.current) return undefined;');
    // LOC-860: "typed" is no longer the ghost flag alone (a seed written with
    // the flag false was saved and came back as typed); it is the seed-based
    // entryIsLifterInput, the same question the confirming tap asks.
    expect(SRC).toContain('const hasValue = lifterInput && (noWeight');
    expect(SRC).toMatch(/entryIsLifterInput\(\{\s*entry: currentSet,\s*seed: seededEntryRef\.current,/);
    expect(SRC).toContain('if (!cancelled) draftArmedRef.current = true;');
    expect(SRC).toContain('draftArmedRef.current = false;\n    loadHistory();');
  });

  test('D2: the row being edited only moves its field', () => {
    expect(SRC).toMatch(/if \(set && editingSet && set\.id === editingSet\.id\) \{[\s\S]{0,400}?setEditField\(field\);\s*setEntryField\(null\);\s*\} else if \(set\) \{\s*openEditSet\(set\);/);
  });

  // Re-pinned 2026-10-17: Delete set no longer opens an edit state and then a
  // confirm (the armed-effect path D3 guarded). It removes the row at once with
  // an Undo toast, so it does not depend on whether that row is being edited.
  test('D3: delete from the sheet acts on the row itself, open or not (deferred delete with Undo)', () => {
    expect(SRC).toMatch(/function openDeleteFromMenu\(set\) \{\s*handleDeleteSetWithUndo\(set\);\s*\}/);
    expect(SRC).not.toContain('menuDeleteTargetIdRef');
    expect(SRC).toContain('if (editingSet?.id === target.id) closeEditSet();');
  });

  // The hold that opened a logged set's sheet is gone (founder, 2026-10-11:
  // notes popped up unasked); the set's tick opens it, and still cancels a
  // pending auto-advance.
  test('D4, D15: the reset is keyed on the exercise and closes the sheet; opening a set\'s sheet dismisses the keyboard (no auto-advance exists, F-183)', () => {
    // Re-pinned 2026-10-17: the reset no longer zeroes a single extra-set count
    // (Add set / Remove set are kept per exercise in a map and survive a
    // change); it still closes the sheet on every exercise change.
    expect(SRC).toMatch(/setEditValue\(null\);\s*setRowSheet\(null\);\s*\/\/ eslint-disable-next-line react-hooks\/exhaustive-deps\s*\}, \[currentExerciseIndex, exercise\?\.id\]\);/);
    // RE-PINNED (LOC-863, piece 6): the opener is one named function,
    // openLoggedRowSheet, which dismisses the keyboard, cancels the pending
    // auto-advance and opens the logged row's sheet. The tick is still the
    // button for the set's sheet (onCheck), and the set number is now a second
    // button for the same sheet (onPressMarker, F-181); both use that function.
    expect(SRC).toContain("const openLoggedRowSheet = () => { Keyboard.dismiss(); setRowSheet({ kind: 'logged'");
    expect(SRC).toContain('onCheck: openLoggedRowSheet,');
    expect(SRC).toContain('onPressMarker: openLoggedRowSheet,');
    // RE-PINNED (slice 2, 2026-12-18; was: no row carries a hold): a hold on any set row now opens that row's options sheet
    // (owner: every swipe action must be reachable without the gesture). The hold is off while a well is open (holdOff), so the
    // 2026-10-11 rule that notes never pop up while typing still holds.
    expect(SRC).toContain('onLongPressRow: openLoggedRowSheet,');
    expect(SRC).toContain('onLongPressRow: openNextRowSheet,');
    expect(SRC.match(/holdOff: inputOpen,/g)).toHaveLength(4); // logged, next, pending, queued warm-up
  });

  test('D5: the logged row carries its note and a saved note stays in the row', () => {
    // LOC-860 (F-171): the sides now come from loggedSetFields, not a hard null.
    expect(SRC).toMatch(/rightReps: performed\.rightReps,[\s\S]{0,300}?notes: effectiveNotes \?\? null,/);
    expect(SRC).toContain('setLoggedSets((prev) => prev.map((row) => (row.id === id ? { ...row, notes } : row)));');
  });

  test('D6: Finish folds a typed mini-set', () => {
    expect(SRC).toMatch(/async function finishCluster\(\) \{[\s\S]{0,500}?const pending = parseInt\(clusterReps, 10\);[\s\S]{0,200}?summariseCluster\(cluster\.setType, reps\)/);
  });

  test('D7: the bar steps by the loadable step, down to the previous bell', () => {
    expect(SRC).toContain("const weightStepKg = resolveBarLoadStep(barLoadBase, barLoadOpts, 'up');");
    expect(SRC).toContain("const weightStepDownKg = resolveBarLoadStep(barLoadBase, barLoadOpts, 'down');");
    expect(SRC).toContain("if (delta < 0 && setTableKind !== 'distance') delta = -weightStepDownKg;");
    expect((SRC.match(/stepDown=\{activeField === 'weight' && setTableKind !== 'distance' \? weightStepDownKg : undefined\}/g) || []).length).toBe(2);
  });

  test('D8: the time well is a number pad on Android', () => {
    expect(SRC).toContain("? (Platform.OS === 'ios' ? 'numbers-and-punctuation' : 'numeric')");
  });

  test('D10: past the target the position line says the target is met', () => {
    expect(SRC).toContain("return Number(targetSets) === 1 ? '1 set done' : `All ${targetSets} sets done`;");
    expect(SRC).toContain('if (targetSets && workingLogged >= targetSets && !extraSetArmed) return orientationLabel;');
  });

  test('D13: the Time Crunch rest cut is written as the session rest choice, and Undo restores it', () => {
    expect(SRC).toMatch(/setRestOverrides\(\(prev\) => \{[\s\S]{0,500}?restSecondsForEntry\(entry\) \* \(1 - restReduction\)/);
    expect(SRC).toMatch(/setPreCrunchRestOverrides\(restOverrides\);\s*setRestOverrides\(\(prev\) => \{/);
    expect(SRC).toMatch(/function handleRevertTimeCrunch\(\) \{[\s\S]{0,300}?if \(preCrunchRestOverrides\) setRestOverrides\(preCrunchRestOverrides\);/);
  });

  test('the record feedback fires at the log, whichever exercise is on screen after it', () => {
    // A superset's log jumps to the partner in the same batch; the haptic
    // and the announcement must not wait for the return (pre-build review).
    // LOC-1016 (L2): there is no line to animate or to correct on an edit any more.
    expect(SRC).toMatch(/const noteRecord = useCallback\(\(record\) => \{\s*if \(!record\) return;\s*celebrateRecord\(record, \{ reduceMotion: !!reduceMotion \}\);/);
    expect(SRC).not.toMatch(/celebrateRef|setExerciseRecords/);
  });

  test('D14, P8: Use arms the extra set past the target and never invents a weight', () => {
    expect(SRC).toMatch(/function handleUseHistorySet\(\{ weight, reps \}\) \{[\s\S]{0,600}?if \(targetComplete && !extraSetArmed\) \{ setExtraSetArmed\(true\); \}/);
    // D228 item 9: the Last cell's tap and "Use last session" share one writer;
    // the no-weight rule moved with it, unchanged.
    // LOC-1197: the writer is the shared lastSessionEntry; the rule itself is unchanged.
    expect(SRC).toContain('const next = { ...cs, ...lastSessionEntry(lc, lastNoWeight, cs.reps) };');
    expect(WARMUP_SRC).toContain("weight: noWeight ? '' : String(lc.set.weight ?? 0)");
    expect(SRC).toContain('applyLastSetToEntry(nextLast);');
  });

  test('P2, P3: the quiet-line buttons are the shared text action at the action role; the glyphs are ink, never amber', () => {
    // RE-PINNED (LOC-863, piece 6): inlineActionPill and its text style are
    // deleted, and the screen no longer draws raw Ionicons. The quiet-line
    // buttons (Add set, Cancel, Mini-set, Full session, Got it) are the
    // shared TextAction; in the approved palette it is transparent with ink
    // label and ink glyph (no amber tint), at the small action role. The
    // glyphs on the chips and notices are the shared Icon, whose colour is
    // ink unless a caller passes one, and none of these callers does.
    expect(SRC).not.toMatch(/inlineActionPill/);
    expect(SRC).not.toMatch(/withAlpha\(t\.colors\.primary/);
    expect(SRC).not.toContain("from '@expo/vector-icons'");
    expect(BUTTON).toContain("tertiary: { bg: 'transparent', fg: c.textPrimary, border: 'transparent', iconFg: c.textPrimary },");
    expect(BUTTON).toContain("designRole(size === 'sm' ? 'action' : 'button', v.fg)");
    expect(BUTTON).toContain('export function TextAction({ label, ...rest }) { return <Button variant="tertiary" size="sm"');
    // RE-PINNED (owner review on the phone, 19 Dec 2026): Add set left the quiet line; it is the compact secondary Button
    // that closes the set table, whose redesign face is outlined with ink label and ink glyph (never amber). The quiet
    // line keeps the shared TextAction (Mini-set).
    expect(TABLE).toContain('<Button variant="secondary" size="sm" icon="add" title="Add set"');
    expect(BUTTON).toContain('const outlined = { bg: c.background, fg: c.textPrimary, border: c.border, iconFg: c.textPrimary };');
    expect(BUTTON).toMatch(/secondary: outlined,/);
    expect(SRC).toContain('<TextAction label="Mini-set" icon="add" onPress={addMiniSet} accessibilityLabel="Add mini-set" />');
    expect(SRC).toMatch(/<Notice\s+key="starter"\s+icon="flash-outline"/);
    expect(SRC).toMatch(/<Notice\s+key=\{`note-\$\{note\.id\}`\}\s+icon="bulb-outline"/);
    expect(STRIP).toContain('<Icon name={icon} role="row" />');
    expect(STRIP).not.toMatch(/<Icon[^>]*color=\{pv\.color\.(marker|amber|primary)/);
  });

  test('P4, P5, P6, P10, P12, unsure 2', () => {
    // RE-PINNED (LOC-863, piece 6): the cluster's Cancel is a Notice action
    // (a TextAction, so its button role is the shared Button's), named for the
    // screen reader.
    // Re-pinned 2026-12-20: no bare text controls (lane T): the action carries kind: 'action'.
    expect(SRC).toContain("actions={[{ label: 'Cancel', kind: 'action', onPress: cancelCluster, accessibilityLabel: 'Cancel cluster' }]}");
    expect(SRC).toContain('AccessibilityInfo.announceForAccessibility(`${what} ${done}`)');
    // RE-PINNED (logger enhancements, e73be72af): the live-set reseed goes through
    // nextEntrySeed, which keeps the engine's reps where it prefills and otherwise
    // inherits the preceding working set's reps (src/lib/workoutHelpers.js).
    expect(SRC).toContain('const seed = nextEntrySeed({ live, lastWorking, swapCarriedWeight: swapCarried, defaultReps: DEFAULT_SET.reps });');
    expect(SRC).toContain('const r = seed.reps;');
    expect(SRC).toMatch(/function handleInputLog\(e\) \{\s*if \(refuseCheck\(touchOf\(e\)\)\) return;\s*\/\/[^\n]*\n\s*\/\/[^\n]*\n\s*if \(!cluster && !perSide && !validateSetEntryValue\(\{ value: currentSet, exercise, units \}\)\.ok\) \{/);
    expect(SRC).toContain('&& countProgressSets([{ setType: currentSet.setType }]) > 0');
    expect(SRC).toContain('handleCompleteSetPressRef.current = cluster ? finishCluster : handleCompleteSetPress;');
  });

  // RE-PINNED (LOC-863, piece 6): the old `fontScaleCaps.numeral` (1.15) cap is
  // gone from the logger BY DESIGN (F-191): the numerals use the type roles
  // (valueSmall, detailSmall), whose cap is the reading cap (2.0), so a
  // large-text user can read what they typed. What D9 protected still holds and
  // is pinned against the new code: the OPEN well's input and the column labels
  // are both capped by their role (never uncapped, never free-sizing), the
  // column labels take the role's cap through Type rather than a local number,
  // and the capped sizes stay within the fixed row geometry.
  test('D9, unsure 4: the open well and the column labels keep a cap (the roles\' own, 2.0, not an uncapped size)', () => {
    const { redesignTokens } = require('../../styles/theme');
    expect(ROW).toContain("const INPUT_ROLE = designRole('valueSmall', pv.color.ink);");
    expect(ROW).toMatch(/submitBehavior="submit"[\s\S]{0,400}?maxFontSizeMultiplier=\{INPUT_ROLE\.maxFontSizeMultiplier\}\s*\/>/);
    expect(redesignTokens.text.valueSmall.cap).toBe(2.0);
    expect(redesignTokens.text.detailSmall.cap).toBe(2.0);
    const columns = TABLE.slice(TABLE.indexOf('<View style={[styles.columns,'), TABLE.indexOf('<View style={styles.colCheck}>'));
    expect(columns.length).toBeGreaterThan(100);
    // Three label slots (Set, Last, and the field labels), all through Type's role cap; the "Done" label over the tick column (slice T2) is the same role, just after this slice.
    expect(TABLE).toMatch(/colCheck}>\s*<Type role="detailSmall"[^>]*>Done<\/Type>/);
    expect((columns.match(/<Type [^>]*role="detailSmall"/g) || []).length).toBe(3);
    expect(columns).not.toContain('fontScaleCaps');
    expect(columns).not.toContain('allowFontScaling={false}');
    expect(ROW).not.toContain('allowFontScaling={false}');
  });
});
