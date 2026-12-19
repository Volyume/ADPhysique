/**
 * Source-level wiring guard for swiping between exercises. Pins that the screen's swipe calls the SAME handlers the
 * Next / Previous buttons call, that the swipe sleeps while input, sheets or the rest view are open, that the hook
 * keeps its scroll-safe and edge-safe settings, and that SwipeableSetRow's own left swipe is unchanged.
 * NOT proven: the gesture itself, nor how it coexists with the set rows' Swipeable. Run on a device.
 */
const fs = require('fs');
const path = require('path');

const read = (...p) => fs.readFileSync(path.join(__dirname, '..', ...p), 'utf8');
const screen = fs.readFileSync(path.join(__dirname, '..', '..', '..', '..', 'screens', 'ActiveWorkoutScreen.js'), 'utf8');

describe('screen wiring', () => {
  test('the swipe reuses the button handlers', () => {
    expect(screen).toMatch(/onNext: \(\) => \{ hapticsVocab\.selection\(\); handleNextExercise\(\); \}/);
    expect(screen).toMatch(/onPrevious: \(\) => \{ hapticsVocab\.selection\(\); handleJumpToExercise\(currentExerciseIndex - 1\); \}/);
    expect(screen).toMatch(/onPress=\{handleNextExercise\}/);
    expect(screen).toMatch(/onPress=\{\(\) => handleJumpToExercise\(currentExerciseIndex - 1\)\}/);
    expect(screen).toMatch(/isLast: isLastExercise,/);
  });
  test('the swipe is blocked while a field, sheet or the rest view is open', () => {
    const m = screen.match(/const exerciseSwipeBlocked =([\s\S]*?);\n/);
    expect(m).not.toBeNull();
    for (const k of ['inputOpen', 'showExercisePicker', 'rowSheet', 'showRestSheet', 'showNotesSheet', 'showLeaveSheet',
      'showExercisesSheet', 'showWhyTarget', 'showOverflow', 'showReorderSheet', 'showSwapModal', 'durationOffer', 'structureOffer']) {
      expect(m[1]).toContain(k);
    }
  });
  test('the detector wraps the scroll host', () => {
    expect(screen).toMatch(/<GestureDetector gesture=\{exerciseSwipe\}>\s*<View style=\{styles\.scrollHost\}>\s*<ScrollView/);
  });
  test('the buttons remain', () => {
    expect(screen).toContain('volyume-btn-next-exercise');
    expect(screen).toContain('volyume-btn-previous-exercise');
  });
});

describe('gesture hook settings', () => {
  const src = read('useExerciseSwipeGesture.js');
  test('horizontal intent only, edge inset, once on a successful end', () => {
    expect(src).toContain('.activeOffsetX([-24, 24])');
    expect(src).toContain('.failOffsetY([-12, 12])');
    expect(src).toContain('.hitSlop({ left: -LEFT_EDGE_GUARD })');
    expect(src).toContain('.runOnJS(true)');
    expect(src).toMatch(/\.onEnd\(\(e, success\) => \{\s*if \(!success\) return;/);
  });
});

describe('SwipeableSetRow is unchanged in behaviour', () => {
  const src = read('SwipeableSetRow.js');
  test('left-only Swipeable with the same props', () => {
    expect(src).toContain('renderRightActions={renderRightActions}');
    expect(src).toContain('overshootRight={false}');
    expect(src).toContain('rightThreshold={48}');
    expect(src).toContain('onSwipeableWillOpen={onWillOpen}');
    expect(src).toContain('enabled={swipe.enabled !== false}');
    expect(src).not.toMatch(/renderLeftActions/);
    expect(src).toContain('FULL_SWIPE_SHARE = 0.6');
    expect(src).toContain('SWIPE_ACTION_WIDTH = 80');
  });
  test('it knows nothing of the page swipe', () => {
    expect(src).not.toMatch(/exerciseSwipe|GestureDetector|simultaneousHandlers|waitFor/);
  });
});
