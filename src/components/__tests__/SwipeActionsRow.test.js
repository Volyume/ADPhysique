/**
 * SwipeActionsRow: the one swipe-to-act row (src/components/SwipeActionsRow.js).
 *
 * A pan cannot be driven from Jest, so this pins what a pan relies on: the Swipeable gets the food diary's settings (left
 * swipe only, no overshoot, 48 dp threshold), draws the given actions with the destructive one in the destructive fill,
 * each button runs its handler (and the light haptic), a full swipe runs ONLY the named action, every action is also an
 * accessibility action, and opening one row closes the one that was open. The gesture itself is unproven until it is
 * run on a device.
 */
import { create, act } from 'react-test-renderer';

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(), notificationAsync: jest.fn(), selectionAsync: jest.fn(),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
}));
jest.mock('../../hooks/useTheme', () => ({
  __esModule: true,
  default: () => require('../../styles/theme').resolveTheme({ redesign: true, theme: 'dark', narrow: false }),
}));

// Own Swipeable stand-in: the same host element as jest.setup's, but its close() records which row closed.
const mockClosed = [];
jest.mock('react-native-gesture-handler/Swipeable', () => {
  const React = require('react');
  const Swipeable = React.forwardRef((props, ref) => {
    React.useImperativeHandle(ref, () => ({ close: () => { mockClosed.push(props.children?.props?.children); }, openRight: () => {}, reset: () => {} }));
    return React.createElement('Swipeable', props, props.children);
  });
  return { __esModule: true, default: Swipeable };
});

const { Text } = require('react-native');
const SwipeActionsRow = require('../SwipeActionsRow').default;
const { swipeAccessibilityProps, closeOpenSwipeRow, FULL_SWIPE_SHARE } = require('../SwipeActionsRow');
const Haptics = require('expo-haptics');
const { resolveTheme } = require('../../styles/theme');

const theme = resolveTheme({ redesign: true, theme: 'dark', narrow: false });
const render = (el) => { let tree; act(() => { tree = create(el); }); return tree; };
const swipeables = (tree) => tree.root.findAll((n) => n.type === 'Swipeable');
const dragStub = (value = 0) => {
  const listeners = [];
  return { addListener: (fn) => { listeners.push(fn); return listeners.length; }, removeListener: () => {}, emit: (v) => listeners.forEach((fn) => fn({ value: v })), initial: value };
};
function actionsOf(tree, drag = dragStub()) {
  const sw = swipeables(tree)[0];
  let out;
  act(() => { out = create(<>{sw.props.renderRightActions({}, drag)}</>); });
  return out;
}
const byId = (tree, id) => tree.root.findAll((n) => n.props && n.props.testID === id && typeof n.props.onPress === 'function')[0];

const make = () => ({ edit: jest.fn(), del: jest.fn() });
const actionList = (h) => [
  { key: 'edit', label: 'Edit thing', shortLabel: 'Edit', icon: 'create-outline', onPress: h.edit },
  { key: 'delete', label: 'Delete thing', shortLabel: 'Delete', icon: 'trash-outline', destructive: true, onPress: h.del },
];

beforeEach(() => { jest.clearAllMocks(); closeOpenSwipeRow(); mockClosed.length = 0; });

describe('SwipeActionsRow', () => {
  test('the Swipeable is the diary swipe: right actions only, no overshoot, 48 dp threshold', () => {
    const tree = render(<SwipeActionsRow actions={actionList(make())}><Text>row</Text></SwipeActionsRow>);
    const sw = swipeables(tree)[0].props;
    expect(sw.renderRightActions).toEqual(expect.any(Function));
    expect(sw.renderLeftActions).toBeUndefined();
    expect(sw.overshootRight).toBe(false);
    expect(sw.rightThreshold).toBe(48);
    expect(sw.enabled).toBe(true);
  });

  test('enabled false keeps the wrapper and turns the pan off; no actions draws the row bare', () => {
    const off = render(<SwipeActionsRow enabled={false} actions={actionList(make())}><Text>row</Text></SwipeActionsRow>);
    expect(swipeables(off)[0].props.enabled).toBe(false);
    const bare = render(<SwipeActionsRow actions={[]}><Text>row</Text></SwipeActionsRow>);
    expect(swipeables(bare)).toHaveLength(0);
  });

  test('draws each action; the destructive one is in the destructive fill; each runs its handler with the light haptic', () => {
    const h = make();
    const tree = render(<SwipeActionsRow actions={actionList(h)}><Text>row</Text></SwipeActionsRow>);
    const actions = actionsOf(tree);
    const edit = byId(actions, 'volyume-swipe-edit');
    const del = byId(actions, 'volyume-swipe-delete');
    expect(edit.props.label).toBe('Edit thing');
    expect(del.props.label).toBe('Delete thing');
    expect(JSON.stringify(del.props.style)).toContain(theme.colors.errorFill);
    expect(JSON.stringify(edit.props.style)).not.toContain(theme.colors.errorFill);
    act(() => { edit.props.onPress(); });
    expect(h.edit).toHaveBeenCalledTimes(1);
    expect(Haptics.impactAsync).toHaveBeenCalled();
    act(() => { del.props.onPress(); });
    expect(h.del).toHaveBeenCalledTimes(1);
  });

  test('at most three actions are drawn', () => {
    const many = ['a', 'b', 'c', 'd'].map((key) => ({ key, label: key, onPress: jest.fn() }));
    const tree = render(<SwipeActionsRow actions={many}><Text>row</Text></SwipeActionsRow>);
    const actions = actionsOf(tree);
    const ids = new Set(actions.root.findAll((n) => typeof n.props?.testID === 'string' && n.props.testID.startsWith('volyume-swipe-') && typeof n.props.onPress === 'function').map((n) => n.props.testID));
    expect([...ids]).toEqual(['volyume-swipe-a', 'volyume-swipe-b', 'volyume-swipe-c']);
  });

  test('every action is an accessibility action on the row, and running one calls its handler', () => {
    const h = make();
    const a11y = swipeAccessibilityProps(actionList(h));
    expect(a11y.accessibilityActions).toEqual([{ name: 'edit', label: 'Edit thing' }, { name: 'delete', label: 'Delete thing' }]);
    a11y.onAccessibilityAction({ nativeEvent: { actionName: 'delete' } });
    expect(h.del).toHaveBeenCalledTimes(1);
    expect(h.edit).not.toHaveBeenCalled();
    a11y.onAccessibilityAction({ nativeEvent: { actionName: 'nope' } });
    expect(h.del).toHaveBeenCalledTimes(1);
    // A function child receives the same pair.
    let seen;
    render(<SwipeActionsRow actions={actionList(h)}>{(p) => { seen = p; return <Text>row</Text>; }}</SwipeActionsRow>);
    expect(seen.accessibilityActions).toHaveLength(2);
    expect(seen.onAccessibilityAction).toEqual(expect.any(Function));
  });

  test('a full swipe runs only the named action; without a name, or on a short swipe, nothing runs', () => {
    const h = make();
    const layout = { nativeEvent: { layout: { x: 0, y: 0, width: 300, height: 52 } } };
    const tree = render(<SwipeActionsRow actions={actionList(h)} fullSwipeKey="delete"><Text>row</Text></SwipeActionsRow>);
    act(() => { tree.root.findAll((n) => n.props?.testID === 'volyume-swipe-actions-row' && typeof n.type === 'string')[0].props.onLayout(layout); });
    const drag = dragStub();
    actionsOf(tree, drag);
    const sw = swipeables(tree)[0].props;
    act(() => { drag.emit(-300 * FULL_SWIPE_SHARE + 10); });
    act(() => { sw.onSwipeableWillOpen(); });
    expect(h.del).not.toHaveBeenCalled();
    act(() => { drag.emit(-300 * FULL_SWIPE_SHARE - 1); });
    act(() => { sw.onSwipeableWillOpen(); });
    expect(h.del).toHaveBeenCalledTimes(1);
    expect(h.edit).not.toHaveBeenCalled();

    const noFull = render(<SwipeActionsRow actions={actionList(h)}><Text>row</Text></SwipeActionsRow>);
    act(() => { noFull.root.findAll((n) => n.props?.testID === 'volyume-swipe-actions-row' && typeof n.type === 'string')[0].props.onLayout(layout); });
    const drag2 = dragStub();
    actionsOf(noFull, drag2);
    act(() => { drag2.emit(-290); });
    act(() => { swipeables(noFull)[0].props.onSwipeableWillOpen(); });
    expect(h.del).toHaveBeenCalledTimes(1);
  });

  test('opening one row closes the one that was open', () => {
    const a = render(<SwipeActionsRow actions={actionList(make())}><Text>a</Text></SwipeActionsRow>);
    const b = render(<SwipeActionsRow actions={actionList(make())}><Text>b</Text></SwipeActionsRow>);
    act(() => { swipeables(a)[0].props.onSwipeableWillOpen(); });
    expect(mockClosed).toEqual([]);
    act(() => { swipeables(b)[0].props.onSwipeableWillOpen(); });
    expect(mockClosed).toEqual(['a']);
  });

  test('haptic false (the weight screen) runs the action with no haptic', () => {
    const h = make();
    const tree = render(<SwipeActionsRow haptic={false} actions={actionList(h)}><Text>row</Text></SwipeActionsRow>);
    const actions = actionsOf(tree);
    act(() => { byId(actions, 'volyume-swipe-delete').props.onPress(); });
    expect(h.del).toHaveBeenCalledTimes(1);
    expect(Haptics.impactAsync).not.toHaveBeenCalled();
  });
});

test('keepContent holds the row\'s own content still while the panel slides in, so the name stays readable', () => {
  const tree = render(<SwipeActionsRow keepContent actions={[{ key: 'delete', label: 'Delete food', destructive: true, onPress: () => {} }]}><Text>row</Text></SwipeActionsRow>);
  const interpolate = jest.fn(() => 'held');
  act(() => { create(swipeables(tree)[0].props.renderRightActions({}, { interpolate, addListener: () => 1, removeListener: () => {} })); });
  expect(interpolate).toHaveBeenCalledWith({ inputRange: [-80, 0], outputRange: [80, 0], extrapolate: 'clamp' });
  expect(tree.root.findAll((n) => JSON.stringify(n.props?.style ?? null)?.includes('"translateX":"held"')).length).toBeGreaterThan(0);
});
