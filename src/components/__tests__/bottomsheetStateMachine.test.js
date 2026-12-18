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
jest.mock('@gorhom/bottom-sheet', () => {
  const React = require('react');
  const S = {
    INITIAL: 0, PRESENTED: 1, CLOSED: 2, MINIMIZED: 3, MINIMIZING: 4, ANIMATING: 5, DISMISSING: 6, DISMISSED: 7,
  };
  const world = {
    raf: [], anims: [], modals: [], queue: [], backdrops: new Map(), dismissCalls: 0,
  };

  function reset() {
    world.raf = []; world.anims = []; world.modals = []; world.queue = []; world.backdrops = new Map(); world.dismissCalls = 0;
  }

  // ---- provider queue (BottomSheetModalProvider.tsx) ----
  function mountSheet(me) {
    const q = world.queue.slice();
    const idx = q.findIndex((m) => m === me);
    if (idx !== -1 && idx === q.length - 1) return;
    const top = q[q.length - 1];
    if (top && top.status !== S.DISMISSING) minimize(top);
    if (idx !== -1) { q.splice(idx, 1); restore(me); }
    q.push(me);
    world.queue = q;
  }
  function unmountSheet(me) {
    const q = world.queue.slice();
    const idx = q.findIndex((m) => m === me);
    const onTop = idx === q.length - 1;
    if (idx !== -1) { q.splice(idx, 1); world.queue = q; }
    const next = world.queue[world.queue.length - 1];
    if (onTop && next && next.status !== S.DISMISSING) restore(next);
  }
  function willUnmountSheet(me) {
    const q = world.queue;
    const idx = q.findIndex((m) => m === me);
    if (idx === q.length - 1 && q.length > 1) restore(q[q.length - 2]);
  }

  // ---- inner sheet (BottomSheet.tsx) ----
  function startAnim(me, target, forced) {
    const inner = me.inner;
    if (!inner) return;
    if (inner.anim) inner.anim.cancelled = true;
    const a = { me, target, forced, cancelled: false };
    inner.anim = a;
    inner.next = target === 'open' ? 0 : -1;
    world.anims.push(a);
    // handleBottomSheetOnAnimate
    const keep = (me.status === S.DISMISSING || me.status === S.MINIMIZING) && target === 'closed';
    if (!keep) me.status = S.ANIMATING;
    if (a.target !== (inner.index === 0 ? 'open' : 'closed')) me.latest.current.onAnimate?.(inner.index, inner.next);
  }
  const innerApi = (me) => ({
    snapToIndex(i) {
      const inner = me.inner;
      if (!inner) return;
      if (inner.forced || inner.next === i) return;
      startAnim(me, 'open', false);
    },
    close() {
      const inner = me.inner;
      if (!inner) return;
      if (inner.forced || inner.next === -1) return;
      startAnim(me, 'closed', false);
    },
    forceClose() {
      const inner = me.inner;
      if (!inner) return;
      if (inner.forced || inner.next === -1) return;
      inner.forced = true;
      startAnim(me, 'closed', true);
    },
  });
  function finish(a) {
    const { me } = a;
    const inner = me.inner;
    if (a.cancelled || !inner) return;
    inner.anim = null;
    inner.forced = false;
    const nextIndex = a.target === 'open' ? 0 : -1;
    if (nextIndex !== inner.index) onChange(me, nextIndex);
    if (nextIndex === -1) onInnerClose(me);
    if (me.inner) me.inner.index = nextIndex;
  }
  function onChange(me, index) {
    me.status = index === -1 ? S.MINIMIZED : S.PRESENTED;
    me.latest.current.onChange?.(index);
  }
  function onInnerClose(me) {
    if (me.status === S.DISMISSING) me.status = S.DISMISSED;
    else if (me.status === S.MINIMIZING) me.status = S.MINIMIZED;
    else me.status = S.DISMISSED; // enableDismissOnClose default
    if (me.status !== S.DISMISSED) return;
    unmount(me);
  }
  function unmount(me) {
    const hadMount = me.mountRef.current;
    me.status = S.INITIAL;
    unmountSheet(me);
    me.inner = null;
    if (hadMount) me.latest.current.setMount(false);
    me.latest.current.onDismiss?.();
  }
  function minimize(me) {
    if (me.status === S.MINIMIZED || me.status === S.MINIMIZING) return;
    me.status = S.MINIMIZING;
    innerApi(me).close();
  }
  function restore(me) {
    if (me.status !== S.MINIMIZING && me.status !== S.MINIMIZED) return;
    innerApi(me).snapToIndex(0);
  }

  const BottomSheetModal = React.forwardRef(function BottomSheetModal(props, ref) {
    const { children, backdropComponent } = props;
    const [mount, setMount] = React.useState(false);
    const mountRef = React.useRef(mount);
    mountRef.current = mount;
    const holder = React.useRef(null);
    if (!holder.current) {
      holder.current = { status: S.INITIAL, inner: null, latest: { current: null }, mountRef, id: world.modals.length };
      world.modals.push(holder.current);
    }
    const me = holder.current;
    me.latest.current = { onChange: props.onChange, onDismiss: props.onDismiss, onAnimate: props.onAnimate, setMount };
    me.statusRef = me.statusRef || { get current() { return me.status; } };

    React.useImperativeHandle(ref, () => ({
      status: me.statusRef,
      present() {
        world.raf.push(() => {
          if (mount && me.inner) {
            me.status = S.ANIMATING;
            innerApi(me).snapToIndex(0);
          }
          setMount(true);
          mountSheet(me);
        });
      },
      dismiss() {
        world.dismissCalls += 1;
        const curIndex = me.inner ? me.inner.index : -1;
        if (
          [S.CLOSED, S.MINIMIZED].includes(me.status)
          || (me.status === S.DISMISSING && curIndex === -1)
        ) {
          me.status = S.DISMISSED;
          unmount(me);
          return;
        }
        me.status = S.DISMISSING;
        willUnmountSheet(me);
        innerApi(me).forceClose();
      },
    }));

    // handlePortalRender: nothing renders while DISMISSING.
    const renderable = mount && (me.inner || me.status !== S.DISMISSING);
    React.useEffect(() => {
      if (renderable && !me.inner) {
        me.inner = { index: -1, next: -1, forced: false, anim: null };
        startAnim(me, 'open', false); // animateOnMount
      }
    });
    if (!renderable) return null;
    return React.createElement(
      'BottomSheetModal',
      { testID: `sheet-${me.id}` },
      backdropComponent ? backdropComponent({}) : null,
      children,
    );
  });
  BottomSheetModal.displayName = 'BottomSheetModal';

  function BottomSheetBackdrop(props) {
    world.backdrops.set('last', props);
    return React.createElement('BottomSheetBackdrop', null);
  }
  const passthrough = (name) => React.forwardRef(({ children, ...p }, ref) => React.createElement(name, { ...p, ref }, children));
  const { TextInput } = require('react-native');

  const api = {
    __esModule: true,
    BottomSheetModal,
    BottomSheetModalProvider: ({ children }) => React.createElement(React.Fragment, null, children),
    BottomSheetView: passthrough('BottomSheetView'),
    BottomSheetScrollView: passthrough('BottomSheetScrollView'),
    BottomSheetTextInput: TextInput,
    BottomSheetBackdrop,
    __world: world,
    __reset: reset,
    // Run every pending frame and animation to completion, as time would.
    __settle(act) {
      for (let guard = 0; guard < 50; guard += 1) {
        if (!world.raf.length && !world.anims.length) return;
        const raf = world.raf; world.raf = [];
        const anims = world.anims; world.anims = [];
        act(() => { raf.forEach((f) => f()); anims.forEach(finish); });
      }
      throw new Error('settle did not converge');
    },
    __runFrames(act) {
      const raf = world.raf; world.raf = [];
      act(() => { raf.forEach((f) => f()); });
    },
    __pan(act) { // the user drags the open sheet down
      const m = world.modals.find((x) => x.inner && x.inner.index === 0) || world.modals[0];
      act(() => { startAnim(m, 'closed', false); });
    },
    __pressBackdrop(act) {
      const props = world.backdrops.get('last');
      const m = world.modals.find((x) => x.inner) || world.modals[0];
      act(() => { props.onPress?.(); innerApi(m).close(); });
    },
    // What the user would see for modal n: mounted, rendered, and heading
    // to or sitting at the open index.
    __onScreen(n) {
      const m = world.modals[n];
      return !!(m && m.inner && m.inner.next === 0);
    },
    __status(n) { return world.modals[n]?.status; },
    __S: S,
  };
  return api;
});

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
