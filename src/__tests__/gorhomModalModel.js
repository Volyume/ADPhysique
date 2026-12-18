/**
 * A faithful model of @gorhom/bottom-sheet 5.2.14's BottomSheetModal state machine, for jest.mock factories:
 *   jest.mock('@gorhom/bottom-sheet', () => require('<path>/gorhomModalModel'));
 * See src/components/__tests__/bottomsheetStateMachine.test.js for what it ports and why. Not a test file.
 */
module.exports = (function build() {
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
  // Positions, as the library reports them (y from the top of a 800 tall container): the open detent sits at 500,
  // the closed position is the container height, the largest there is.
  const OPEN_POS = 500;
  const CLOSED_POS = 800;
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
    if (a.target !== (inner.index === 0 ? 'open' : 'closed')) me.latest.current.onAnimate?.(inner.index, inner.next, inner.pos, target === 'open' ? OPEN_POS : CLOSED_POS);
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
    if (nextIndex !== inner.index) onChange(me, nextIndex, a.target === 'open' ? OPEN_POS : CLOSED_POS);
    if (nextIndex === -1) onInnerClose(me);
    if (me.inner) { me.inner.index = nextIndex; me.inner.pos = a.target === 'open' ? OPEN_POS : CLOSED_POS; }
  }
  function onChange(me, index, position) {
    me.status = index === -1 ? S.MINIMIZED : S.PRESENTED;
    me.latest.current.onChange?.(index, position);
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
        me.inner = { index: -1, next: -1, forced: false, anim: null, pos: CLOSED_POS };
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
    // Report an animation the library starts that is not one of the model's own (a keyboard move): only the
    // callback and the resulting position, which is all the wrapper sees of it.
    __emitAnimate(act, { fromIndex, toIndex, fromPosition, toPosition, settle = false }) {
      const m = world.modals.find((x) => x.inner) || world.modals[0];
      act(() => {
        m.latest.current.onAnimate?.(fromIndex, toIndex, fromPosition, toPosition);
        if (settle) { m.inner.pos = toPosition; if (toIndex >= 0) m.latest.current.onChange?.(toIndex, toPosition); }
      });
    },
    __setPosition(n) { const m = world.modals.find((x) => x.inner); m.inner.pos = n; },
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
}());
