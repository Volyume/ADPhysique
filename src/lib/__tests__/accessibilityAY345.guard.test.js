/**
 * accessibilityAY345.guard.test.js — source guards for the coverage-audit
 * findings AY-3/AY-4/AY-5 (docs/design-usability-audit-2026-07-09/
 * coverage-04-accessibility.md). Pins the mechanical fixes so they cannot
 * silently regress:
 *  - AY-3: the five hand-rolled modal backdrops each carry (or, once
 *    migrated onto <BottomSheet>, inherit by construction)
 *    accessibilityLabel="Close", matching BottomSheet.js:112-117's
 *    established convention (a labelled, roled backdrop, not a bare
 *    unlabelled "button"). D36b (2026-07-10): FeedbackSheet.js and
 *    PeekMenu.js join RoutineDetailScreen.js/PlanLibraryScreen.js on the
 *    "rides BottomSheet" side of this list; PlansScreen.js's folder-rename
 *    prompt is the one hand-rolled backdrop left.
 *  - AY-4: RoutineDetailScreen's edit-exercise sheet's inner capture-layer
 *    TouchableOpacity (the phantom node right before the Sets field) is
 *    accessible={false} so TalkBack/VoiceOver skips it, and both raw
 *    `Modal`s in that file mark their content accessibilityViewIsModal
 *    (matching AppAlert.js/BottomSheet.js/FeedbackSheet.js/PeekMenu.js).
 *  - AY-5: EngineLog's collapsible header announces accessibilityState=
 *    {{ expanded }}, matching CollapsibleSection.js's convention.
 */
const fs = require('fs');
const path = require('path');

const SRC = path.resolve(__dirname, '..', '..');

function read(relPath) {
  return fs.readFileSync(path.join(SRC, relPath), 'utf8');
}

describe('AY-3: modal backdrops label themselves "Close"', () => {
  // 2026-07-10 (D36a, item 17 modal tails): RoutineDetailScreen's
  // edit-exercise sheet and PlanLibraryScreen's quiz sheet migrated off
  // hand-rolled Modals onto the shared <BottomSheet>, whose own labelled,
  // roled backdrop (BottomSheet.js:112-117) IS the convention this suite
  // was pinning those hand-rolled copies against — so their backdrop pins
  // are superseded by construction. What this suite still guards: the two
  // screens must actually use BottomSheet (no hand-rolled backdrop can
  // silently return), plus the remaining hand-rolled backdrops below.
  test('RoutineDetailScreen.js edit sheet rides BottomSheet (labelled backdrop by construction)', () => {
    const source = read('screens/RoutineDetailScreen.js');
    expect(source).toMatch(/<BottomSheet[\s\S]*?keyboardAvoiding/);
    expect(source).not.toMatch(/styles\.editOverlay/);
  });

  test('PlanLibraryScreen.js quiz sheet rides BottomSheet (labelled backdrop by construction)', () => {
    const source = read('screens/PlanLibraryScreen.js');
    expect(source).toMatch(/<BottomSheet/);
    expect(source).not.toMatch(/onPress=\{dismissQuiz\}[\s\S]{0,80}styles\.backdrop/);
  });

  test('PlansScreen.js folder prompt rides BottomSheet (labelled backdrop by construction)', () => {
    // R9 (D70, 2026-07-11): the hand-rolled folder Modal (whose backdrop
    // this test used to pin directly) migrated onto the shared BottomSheet,
    // which owns the labelled backdrop - the same re-anchor shape as the
    // PlanLibraryScreen case above.
    const source = read('screens/PlansScreen.js');
    expect(source).toMatch(/<BottomSheet/);
    expect(source).not.toMatch(/styles\.backdrop/);
  });

  // D36b (2026-07-10): FeedbackSheet.js and PeekMenu.js migrated off their
  // hand-rolled Modal + Pressable backdrop onto the shared <BottomSheet>,
  // same treatment as the RoutineDetailScreen/PlanLibraryScreen pins above --
  // BottomSheet's own labelled, roled backdrop (BottomSheet.js:112-117) IS
  // the convention this suite was pinning those hand-rolled copies against,
  // so their backdrop pins are superseded by construction. What these two
  // tests still guard: the components must actually use BottomSheet (no
  // hand-rolled backdrop can silently return).
  test('FeedbackSheet.js rides BottomSheet (labelled backdrop by construction)', () => {
    const source = read('components/FeedbackSheet.js');
    expect(source).toMatch(/<BottomSheet/);
    expect(source).not.toMatch(
      /<Pressable accessibilityRole="button" accessibilityLabel="Close" style=\{StyleSheet\.absoluteFillObject\}/,
    );
  });

  test('PeekMenu.js rides BottomSheet (labelled backdrop by construction)', () => {
    const source = read('components/PeekMenu.js');
    expect(source).toMatch(/<BottomSheet/);
    expect(source).not.toMatch(
      /<Pressable accessibilityRole="button" accessibilityLabel="Close" style=\{StyleSheet\.absoluteFillObject\}/,
    );
  });
});

describe('AY-4: RoutineDetailScreen modal isolation', () => {
  const source = read('screens/RoutineDetailScreen.js');

  // 2026-07-10 (D36a): the edit-exercise sheet's phantom capture-layer
  // TouchableOpacity existed only to stop backdrop-press falling through
  // the hand-rolled Modal — the BottomSheet migration removed the whole
  // construction, so the node this pinned no longer exists (the a11y
  // problem it patched is gone by design, not unguarded).
  test('the phantom capture-layer construction has not returned', () => {
    expect(source).not.toMatch(/styles\.editSheet/);
    expect(source).not.toMatch(/styles\.editOverlay/);
  });

  test('the remaining raw Modal (swap sheet) marks its content accessibilityViewIsModal', () => {
    // CP-10 batch G: swapSafe gained its live-theme override; the pinned
    // a11y contract (accessibilityViewIsModal on the sheet content) is
    // unchanged, so the pattern accepts either spelling.
    expect(source).toMatch(
      /<SafeAreaView style=\{(?:styles\.swapSafe|\[styles\.swapSafe, live\.swapSafe\])\} edges=\{\['top', 'bottom'\]\} accessibilityViewIsModal>/,
    );
  });
});

describe('AY-5: EngineLog announces expanded/collapsed state', () => {
  test('the collapsible header carries accessibilityState={{ expanded }}', () => {
    const source = read('components/EngineLog.js');
    // The header's opening tag, whatever order its attributes are written in.
    const header = source.match(/<TouchableOpacity\b[^>]*style=\{styles\.header\}[^>]*>/);
    expect(header).not.toBeNull();
    expect(header[0]).toMatch(/accessibilityRole="button"/);
    expect(header[0]).toMatch(/accessibilityState=\{\{ expanded: open \}\}/);
  });

  test('the header label speaks the count the header shows (LOC-873)', () => {
    const source = read('components/EngineLog.js');
    const header = source.match(/<TouchableOpacity\b[^>]*style=\{styles\.header\}[^>]*>/);
    expect(header[0]).toMatch(/accessibilityLabel=\{`Coaching log\. \$\{[^}]+\} recent coaching decisions`\}/);
  });
});
