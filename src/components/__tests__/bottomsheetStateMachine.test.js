/**
 * BottomSheet against a faithful model of @gorhom/bottom-sheet 5.2.14's
 * BottomSheetModal state machine (the "..." menu on Today would not open a
 * second time; owner report on the 4.2.0 build).
 *
 * The suites beside this one use mocks that fire onDismiss synchronously or
 * on a hand-pulled trigger. This one ports the real library's moving parts
 * so the matrix of ways to leave a sheet, crossed with when the next press
 * lands, can be driven end to end:
 *
 *   - present() is deferred a frame (requestAnimationFrame) and reads the
 *     `mount` it closed over (BottomSheetModal.tsx handlePresent);
 *   - dismiss() sets DISMISSING and forceClose()s the inner sheet; with no
 *     inner sheet mounted it only strands the status at DISMISSING; when
 *     the status is already closed it unmounts at once (handleDismiss);
 *   - the portal does not render while DISMISSING (handlePortalRender);
 *   - the inner sheet ignores snapToIndex/close/forceClose while a force
 *     close is running or the target is already the next position
 *     (BottomSheet.tsx handleSnapToIndex/handleClose/handleForceClose);
 *   - an animation that is cancelled by a newer one reports nothing
 *     (animateToPositionCompleted returns when !isFinished);
 *   - a finished close reports onChange(-1) (only when the index really
 *     changed) and then onClose, and with enableDismissOnClose (the
 *     default) every close ends in unmount(): reset, setState(INITIAL),
 *     then onDismiss;
 *   - the backdrop press runs the caller's onPress and then the sheet's own
 *     close() (BottomSheetBackdrop.tsx pressBehavior "close");
 *   - the modal provider keeps a stack: presenting a second modal minimises
 *     the first unless it is DISMISSING ("switch" stack behaviour).
 *
 * `visible` below is the consumer's state, as in HomeScreen's
 * showChangeWorkout: a press on "..." is `setVisible(true)`, which does
 * nothing when it is already true. A sheet is "dead" when a press cannot
 * bring it on screen.
 */
jest.mock('@gorhom/bottom-sheet', () => require('../../__tests__/gorhomModalModel'));

const { useState } = require('react');
const { Text } = require('react-native');
const { create, act } = require('react-test-renderer');
const lib = require('@gorhom/bottom-sheet');

const storeState = { accessibility: { reduceMotion: false } };
jest.mock('../../store/useAppStore', () => {
  const fn = (selector) => selector(storeState);
  return { __esModule: true, default: fn };
});

const BottomSheet = require('../BottomSheet').default;

const controls = {};
// mode: 'sync' (the usual), 'noOnClose' (no handler at all), 'defer' (sets visible false after `delayMs`),
// 'refuse' (reports the close and keeps the sheet open).
function Consumer({ id, mode = 'sync', delayMs = 0 }) {
  const [visible, setVisible] = useState(false);
  controls[id] = Object.assign(controls[id] || { closes: 0 }, { open: () => setVisible(true), close: () => setVisible(false), visible });
  return (
    <BottomSheet
      visible={visible}
      onClose={mode === 'noOnClose' ? undefined : () => {
        controls[id].closes += 1;
        if (mode === 'refuse') return;
        if (mode === 'defer') { setTimeout(() => setVisible(false), delayMs); return; }
        setVisible(false);
      }}
    >
      <Text>{`body ${id}`}</Text>
    </BottomSheet>
  );
}

let tree;
beforeEach(() => {
  lib.__reset();
  Object.keys(controls).forEach((k) => delete controls[k]);
  act(() => { tree = create(<><Consumer id="A" /><Consumer id="B" /></>); });
});
afterEach(() => { act(() => { tree.unmount(); }); });

const settle = () => lib.__settle(act);
const press = (id) => act(() => { controls[id].open(); });
const consumerClose = (id) => act(() => { controls[id].close(); });

// "Press ... , and it must come up", from whatever state the last exit left.
function expectOpensOnPress(id, n) {
  press(id);
  settle();
  expect(controls[id].visible).toBe(true);
  expect(lib.__onScreen(n)).toBe(true);
}

function openFirst() {
  press('A');
  settle();
  expect(lib.__onScreen(0)).toBe(true);
}

describe('the model itself', () => {
  test('a sheet opens and closes by the consumer', () => {
    openFirst();
    consumerClose('A');
    settle();
    expect(lib.__onScreen(0)).toBe(false);
    expect(lib.__status(0)).toBe(lib.__S.INITIAL);
  });
});

describe('every way out, then press again once things have settled', () => {
  test('an option that closes the sheet and navigates away (consumer onClose)', () => {
    openFirst();
    consumerClose('A');
    settle();
    expectOpensOnPress('A', 0);
  });

  test('swipe down', () => {
    openFirst();
    lib.__pan(act);
    settle();
    expect(controls.A.visible).toBe(false);
    expectOpensOnPress('A', 0);
  });

  test('backdrop tap', () => {
    openFirst();
    lib.__pressBackdrop(act);
    settle();
    expect(controls.A.visible).toBe(false);
    expectOpensOnPress('A', 0);
  });

  test('backdrop tap, three times in a row', () => {
    for (let i = 0; i < 3; i += 1) {
      press('A');
      settle();
      lib.__pressBackdrop(act);
      settle();
    }
    expectOpensOnPress('A', 0);
  });
});

describe('onClose is reported once per user close', () => {
  test('swipe down reports once, at the start of the swipe', () => {
    openFirst();
    lib.__pan(act);
    expect(controls.A.visible).toBe(false); // known before the animation ends
    expect(controls.A.closes).toBe(1);
    settle();
    expect(controls.A.closes).toBe(1);
  });

  test('backdrop tap reports once', () => {
    openFirst();
    lib.__pressBackdrop(act);
    settle();
    expect(controls.A.closes).toBe(1);
  });
});

describe('the press lands while the sheet is still closing', () => {
  test('consumer close, then press again before the close animation ends', () => {
    openFirst();
    consumerClose('A');
    press('A'); // the animation has not finished
    settle();
    expect(controls.A.visible).toBe(true);
    expect(lib.__onScreen(0)).toBe(true);
    // and it must still close normally afterwards
    lib.__pan(act);
    settle();
    expect(controls.A.visible).toBe(false);
    expectOpensOnPress('A', 0);
  });

  test('swipe down, then press again before the close animation ends', () => {
    openFirst();
    lib.__pan(act);
    press('A');
    settle();
    expect(lib.__onScreen(0)).toBe(true);
    lib.__pan(act);
    settle();
    expect(controls.A.visible).toBe(false);
    expectOpensOnPress('A', 0);
  });

  test('backdrop tap, then press again before the close animation ends', () => {
    openFirst();
    lib.__pressBackdrop(act);
    press('A');
    settle();
    expect(controls.A.visible).toBe(true);
    expect(lib.__onScreen(0)).toBe(true);
    // The reopened sheet must still be closable by the user, and then openable.
    lib.__pan(act);
    settle();
    expect(controls.A.visible).toBe(false);
    expectOpensOnPress('A', 0);
  });
});

describe('the close lands before the sheet has mounted', () => {
  test('press then close inside the same frame, then press again', () => {
    press('A');
    consumerClose('A'); // present()'s frame has not run
    settle();
    expect(controls.A.visible).toBe(false);
    expectOpensOnPress('A', 0);
  });

  test('press, mounted but the open animation still running, close, press again', () => {
    press('A');
    lib.__runFrames(act); // mounted, animating
    consumerClose('A');
    settle();
    expectOpensOnPress('A', 0);
  });
});

describe('another sheet takes the stage while this one is open or closing', () => {
  test('a second sheet presents the moment the first is closed by an option', () => {
    openFirst();
    consumerClose('A');
    press('B'); // the screen the option navigated to presents its own sheet
    settle();
    expect(lib.__onScreen(1)).toBe(true);
    consumerClose('B');
    settle();
    expectOpensOnPress('A', 0);
  });

  test('a second sheet presents over an open first one; both closed; first pressed again', () => {
    openFirst();
    press('B');
    settle();
    consumerClose('B');
    settle();
    // A was minimised by B. Whatever the library did with it, the consumer's
    // state and the screen must agree, so a press must work.
    if (controls.A.visible && !lib.__onScreen(0)) {
      throw new Error('A is open in the consumer but nothing is on screen');
    }
    if (!controls.A.visible) expectOpensOnPress('A', 0);
  });
});

// ---- what the sheet does when the consumer does not act on a reported close at once ----
describe('a consumer that is slow, missing or refusing on a swipe close', () => {
  function remount(props) {
    act(() => { tree.unmount(); });
    Object.keys(controls).forEach((k) => delete controls[k]);
    lib.__reset();
    act(() => { tree = create(<Consumer id="A" {...props} />); });
  }
  const advance = (ms) => act(() => { jest.advanceTimersByTime(ms); });
  beforeEach(() => { jest.useFakeTimers(); });
  afterEach(() => { jest.useRealTimers(); });

  test('(i) the animation ends before the consumer has rendered its close: the sheet does not flash back', () => {
    remount({ mode: 'defer', delayMs: 10 }); // renders after onDismiss, inside the grace period
    openFirst();
    lib.__pan(act);
    settle(); // onDismiss arrives with visible still true
    expect(lib.__onScreen(0)).toBe(false);
    advance(10);
    expect(controls.A.visible).toBe(false);
    advance(500);
    expect(lib.__onScreen(0)).toBe(false);
    expectOpensOnPress('A', 0);
  });

  test('a consumer slower than the grace period sees the sheet return, then close again, and ends closed and usable', () => {
    remount({ mode: 'defer', delayMs: 400 });
    openFirst();
    lib.__pan(act);
    settle();
    advance(150); // grace over, still visible: the sheet comes back
    settle();
    advance(300); // the consumer finally closes
    settle();
    expect(controls.A.visible).toBe(false);
    expect(lib.__onScreen(0)).toBe(false);
    expectOpensOnPress('A', 0);
  });

  test('(ii) no onClose at all: the swipe closes, the sheet comes back because its state still says open, and it is never stuck', () => {
    remount({ mode: 'noOnClose' });
    openFirst();
    lib.__pan(act);
    settle();
    advance(150);
    settle();
    expect(controls.A.visible).toBe(true);
    expect(lib.__onScreen(0)).toBe(true); // state and screen agree
  });

  test('(iii) a consumer that refuses the close keeps its sheet: state and screen agree, and one report per swipe', () => {
    remount({ mode: 'refuse' });
    openFirst();
    lib.__pan(act);
    settle();
    advance(150);
    settle();
    expect(controls.A.closes).toBe(1);
    expect(controls.A.visible).toBe(true);
    expect(lib.__onScreen(0)).toBe(true);
  });
});

// ---- the owner's sequence at the screen level lives in HomeScreen.changeSheetReopen.test.js ----

// ---- the library reports toIndex -1 for any target that is not a snap point, not only for a close ----
describe('a keyboard move that reports index -1 is not a close', () => {
  // Positions are y from the top of an 800 tall container: the open detent is 500, the keyboard raises the
  // sheet to 300, the closed position is 800.
  const emit = (e) => lib.__emitAnimate(act, e);
  beforeEach(() => { openFirst(); });

  test('(a) the keyboard opens: an upward move reporting -1 closes nothing', () => {
    emit({ fromIndex: 0, toIndex: -1, fromPosition: 500, toPosition: 300 });
    expect(controls.A.closes).toBe(0);
    expect(controls.A.visible).toBe(true);
    expect(lib.__onScreen(0)).toBe(true);
  });

  test('(b) the keyboard hides: the move back down to the detent reports index 0 and closes nothing', () => {
    emit({ fromIndex: 0, toIndex: -1, fromPosition: 500, toPosition: 300, settle: true });
    emit({ fromIndex: 0, toIndex: 0, fromPosition: 300, toPosition: 500, settle: true });
    expect(controls.A.closes).toBe(0);
    expect(controls.A.visible).toBe(true);
  });

  test('(c) a -1 move to a position between the raised one and the detent is not a close', () => {
    emit({ fromIndex: 0, toIndex: -1, fromPosition: 300, toPosition: 450 });
    expect(controls.A.closes).toBe(0);
    expect(controls.A.visible).toBe(true);
  });

  test('(d) a real swipe close from the keyboard-raised position reports once, at its start', () => {
    emit({ fromIndex: 0, toIndex: -1, fromPosition: 500, toPosition: 300, settle: true });
    lib.__pan(act); // 300 -> 800
    expect(controls.A.closes).toBe(1);
    expect(controls.A.visible).toBe(false);
    settle();
    expect(controls.A.closes).toBe(1);
    expectOpensOnPress('A', 0);
  });
});
