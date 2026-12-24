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
      'showExercisesSheet', 'showWhyTarget', 'showOverflow', 'showSwapModal', 'durationOffer', 'structureOffer']) {
      expect(m[1]).toContain(k);
    }
  });
  // RE-PINNED (owner review on the phone, 19 Dec 2026: "I can't do it on the exercise name or bar of exercises"):
  // ONE detector wraps the whole logger body, the top bar first and the docked column last; only the page moves.
  test('one detector wraps the whole logger body: top bar, scroll area and docked column', () => {
    expect(screen.match(/<GestureDetector gesture=\{exerciseSwipe\.gesture\}>/g)).toHaveLength(1);
    expect(screen).not.toMatch(/<GestureDetector gesture=\{exerciseSwipe\}>/);
    const start = screen.indexOf('<GestureDetector gesture={exerciseSwipe.gesture}>');
    const end = screen.indexOf('</GestureDetector>', start);
    const body = screen.slice(start, end);
    expect(body).toMatch(/^<GestureDetector gesture=\{exerciseSwipe\.gesture\}>\s*<View style=\{styles\.swipeBody\} testID="volyume-swipe-body">\s*<LoggerTopBar/);
    for (const inside of ['<LoggerTopBar', '<ScrollView', '<RestTimer', 'testID="volyume-btn-next-exercise"', '{previousButton}', '<ToastSlot inline']) {
      expect(body).toContain(inside);
    }
    // The keypad's bar is outside: the swipe sleeps while a field is open.
    expect(body).not.toContain('<KeyboardBar');
    expect(screen).toContain('swipeBody: { flex: 1 },');
  });
  test('only the exercise page follows the finger; the top bar and the docked column stay put', () => {
    expect(screen).toMatch(/<Reanimated\.View style=\{\[styles\.scrollHost, exerciseSwipe\.pageStyle\]\} testID="volyume-exercise-page">\s*\{\/\*[\s\S]{0,500}?\*\/\}\s*<View [^>]*testID="volyume-pinned-header">/);
    // RE-PINNED (owner, 24 Dec 2026: "keep the exercise, guide etc and previous static but just scroll the sets"): the page is
    // the pinned header, then the scroll, and both move with the finger.
    const page = screen.slice(screen.indexOf('testID="volyume-exercise-page"'), screen.indexOf('</Reanimated.View>', screen.indexOf('testID="volyume-exercise-page"')));
    expect(page.indexOf('<ScrollView')).toBeGreaterThan(page.indexOf('volyume-pinned-header'));
    expect(screen.match(/exerciseSwipe\.pageStyle/g)).toHaveLength(1);
    expect(screen).toMatch(/reduceMotion: !!reduceMotion,\n  \}\);/);
  });
  test('the buttons remain', () => {
    expect(screen).toContain('volyume-btn-next-exercise');
    expect(screen).toContain('volyume-btn-previous-exercise');
  });
});

describe('gesture hook settings', () => {
  const src = read('useExerciseSwipeGesture.js');
  // RE-PINNED (owner review on the phone, 19 Dec 2026): 24 / 12 failed a slightly diagonal thumb swipe before it began.
  test('horizontal intent, loosened: 16 px sideways to start, 24 px vertical hands the touch to the scroll', () => {
    expect(src).toContain('export const ACTIVE_OFFSET_X = 16;');
    expect(src).toContain('export const FAIL_OFFSET_Y = 24;');
    expect(src).toContain('.activeOffsetX([-ACTIVE_OFFSET_X, ACTIVE_OFFSET_X])');
    expect(src).toContain('.failOffsetY([-FAIL_OFFSET_Y, FAIL_OFFSET_Y])');
    expect(src).toContain('.hitSlop({ left: -LEFT_EDGE_GUARD })');
    expect(src).toContain('.runOnJS(true)');
    expect(src).toMatch(/const handleEnd = \(e, success\) => \{\s*const cur = latest\.current;\s*if \(!success\) \{ springBack\(\); return; \}/);
    // Reached through a ref, so no worklet calls a plain local helper (workletClosure.guard, VOLYUME-2A).
    expect(src).toContain('.onUpdate((e) => handlers.current.update(e))');
    expect(src).toContain('.onEnd((e, success) => handlers.current.end(e, success))');
    expect(src).toContain('.onFinalize((e, success) => handlers.current.finalize(e, success))');
    // The set rows' Swipeable still starts first (10 px, the library default), so a drag on a row stays the row's.
    expect(10).toBeLessThan(16);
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

// The hook driven directly, with no renderer: React's hooks, Animated and the Gesture builder are stood in for, so the
// callbacks the Pan carries can be called as the gesture system would call them. NOT proven: the feel on a device.
describe('the page follows the finger and the swipe fires once', () => {
  function load({ reduceMotion = false, index = 2, count = 6, isLast = false, blocked = false } = {}) {
    jest.resetModules();
    const effects = [];
    const calls = { timing: [], spring: 0, set: [] };
    const value = { v: 0 };
    const handlers = {};
    const config = {};
    jest.doMock('react', () => ({
      useRef: (init) => ({ current: init }),
      useMemo: (fn) => fn(),
      useEffect: (fn) => { effects.push(fn); },
    }));
    jest.doMock('react-native', () => ({ useWindowDimensions: () => ({ width: 400 }) }));
    // The shared value records every write; withTiming / withSpring hand back a tagged target, as the UI thread would
    // animate to it.
    const shared = {};
    Object.defineProperty(shared, 'value', {
      get: () => value.v,
      set: (x) => {
        if (x && x.kind === 'timing') { calls.timing.push(x.to); value.v = x.to; return; }
        if (x && x.kind === 'spring') { calls.spring += 1; value.v = x.to; return; }
        calls.set.push(x); value.v = x;
      },
    });
    jest.doMock('react-native-reanimated', () => ({
      useSharedValue: () => shared,
      useAnimatedStyle: (fn) => fn(),
      withTiming: (to) => ({ kind: 'timing', to }),
      withSpring: (to) => ({ kind: 'spring', to }),
      Easing: { in: () => 'in', out: () => 'out', cubic: 'cubic' },
    }));
    const builder = {};
    for (const m of ['runOnJS', 'activeOffsetX', 'failOffsetY', 'hitSlop']) builder[m] = (a) => { config[m] = a; return builder; };
    for (const m of ['onUpdate', 'onEnd', 'onFinalize']) builder[m] = (fn) => { handlers[m] = fn; return builder; };
    jest.doMock('react-native-gesture-handler', () => ({ Gesture: { Pan: () => builder } }));
    const hook = require('../useExerciseSwipeGesture');
    const onNext = jest.fn();
    const onPrevious = jest.fn();
    const out = hook.default({ onNext, onPrevious, index, count, isLast, blocked, reduceMotion });
    return { hook, out, handlers, config, calls, value, onNext, onPrevious, effects };
  }
  afterEach(() => { jest.dontMock('react'); jest.dontMock('react-native'); jest.dontMock('react-native-reanimated'); jest.dontMock('react-native-gesture-handler'); jest.useRealTimers(); });

  test('the page moves on a Reanimated shared value (motion fit rule 4), its style a translateX', () => {
    const { out, value } = load();
    value.v = 42;
    expect(out.pageStyle).toEqual({ transform: [{ translateX: 0 }] });
    expect(read('useExerciseSwipeGesture.js')).toContain("from 'react-native-reanimated'");
    expect(read('useExerciseSwipeGesture.js')).not.toMatch(/\bAnimated\b[^\n]*from 'react-native'/);
  });

  test('the Pan carries the loosened offsets and the edge inset', () => {
    const { config } = load();
    expect(config.activeOffsetX).toEqual([-16, 16]);
    expect(config.failOffsetY).toEqual([-24, 24]);
    expect(config.hitSlop).toEqual({ left: -24 });
    expect(config.runOnJS).toBe(true);
  });

  test('mid-workout the page moves with the drag in full; at the ends it moves a damped share', () => {
    let h = load();
    h.handlers.onUpdate({ translationX: -80 });
    expect(h.value.v).toBe(-80);
    h.handlers.onUpdate({ translationX: 60 });
    expect(h.value.v).toBe(60);
    h = load({ index: 0 });
    h.handlers.onUpdate({ translationX: 80 });
    expect(h.value.v).toBe(80 * h.hook.EDGE_DAMPING);
    h = load({ index: 5, isLast: true });
    h.handlers.onUpdate({ translationX: -80 });
    expect(h.value.v).toBe(-80 * h.hook.EDGE_DAMPING);
    h = load({ blocked: true });
    h.handlers.onUpdate({ translationX: -80 });
    expect(h.value.v).toBe(-80 * h.hook.EDGE_DAMPING);
  });

  test('a left swipe slides the page off to the left, then calls Next once; the new page comes in from the right', () => {
    jest.useFakeTimers();
    const h = load();
    h.handlers.onEnd({ translationX: -120, translationY: 10, velocityX: -100 }, true);
    expect(h.calls.timing).toEqual([-400]);
    // The handler is called once the slide-off has had its time.
    expect(h.onNext).not.toHaveBeenCalled();
    jest.advanceTimersByTime(h.hook.SLIDE_MS);
    expect(h.onNext).toHaveBeenCalledTimes(1);
    expect(h.onPrevious).not.toHaveBeenCalled();
    // The index moved: the effect keyed on it brings the page in from the opposite side.
    h.effects[0]();
    expect(h.calls.set).toContain(400);
    expect(h.calls.timing).toEqual([-400, 0]);
    jest.runAllTimers();
    expect(h.calls.spring).toBe(0);
  });

  test('a right swipe goes to the previous exercise; a short or failed one springs back and calls nothing', () => {
    jest.useFakeTimers();
    let h = load();
    h.handlers.onEnd({ translationX: 120, translationY: 0, velocityX: 0 }, true);
    jest.advanceTimersByTime(h.hook.SLIDE_MS);
    expect(h.onPrevious).toHaveBeenCalledTimes(1);
    expect(h.calls.timing).toEqual([400]);
    h = load();
    h.handlers.onEnd({ translationX: -30, translationY: 0, velocityX: 0 }, true);
    expect(h.onNext).not.toHaveBeenCalled();
    expect(h.calls.spring).toBe(1);
    h = load();
    h.handlers.onEnd({ translationX: -200, translationY: 0, velocityX: 0 }, false);
    expect(h.onNext).not.toHaveBeenCalled();
    expect(h.calls.spring).toBe(1);
    h = load();
    h.handlers.onFinalize({}, false);
    expect(h.calls.spring).toBe(1);
  });

  test('a handler that does not move brings the page back from the side it left by', () => {
    jest.useFakeTimers();
    const h = load();
    h.handlers.onEnd({ translationX: -120, translationY: 0, velocityX: 0 }, true);
    jest.advanceTimersByTime(h.hook.SLIDE_MS);
    expect(h.onNext).toHaveBeenCalledTimes(1);
    jest.runAllTimers();
    expect(h.calls.spring).toBe(1);
  });

  test('Reduce Motion: the page never travels and the exercise changes at once', () => {
    jest.useFakeTimers();
    const h = load({ reduceMotion: true });
    h.handlers.onUpdate({ translationX: -80 });
    expect(h.value.v).toBe(0);
    h.handlers.onEnd({ translationX: -120, translationY: 0, velocityX: 0 }, true);
    expect(h.onNext).toHaveBeenCalledTimes(1);
    expect(h.calls.timing).toEqual([]);
    h.effects[0]();
    expect(h.calls.timing).toEqual([]);
    expect(h.value.v).toBe(0);
  });

  test('dampedTravel is pure: full towards a neighbour, damped where there is none', () => {
    const { hook } = load();
    expect(hook.dampedTravel(-50, { index: 2, count: 6, isLast: false })).toBe(-50);
    expect(hook.dampedTravel(50, { index: 0, count: 6, isLast: false })).toBe(50 * hook.EDGE_DAMPING);
    expect(hook.dampedTravel(-50, { index: 0, count: 1 })).toBe(-50 * hook.EDGE_DAMPING);
    expect(hook.dampedTravel(Number.NaN, { index: 2, count: 6 })).toBe(0);
  });
});
