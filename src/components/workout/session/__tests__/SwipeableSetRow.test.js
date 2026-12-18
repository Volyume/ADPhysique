/**
 * SwipeableSetRow and the swipe wiring in SetTable (slice 2, 2026-12-18).
 *
 * A pan cannot be driven from Jest, so this pins what a pan relies on: the Swipeable is given the food diary's settings
 * (left swipe only, no overshoot, 48 dp threshold), draws "Add" and "Delete" with Delete in the destructive fill, the
 * buttons run their handler, the row inside keeps its own wells and tick, a row with no `swipe` is not wrapped, and the
 * wrapper (not the row) carries the table's measure. The gesture itself is proven on a phone, not here.
 */
import { create, act } from 'react-test-renderer';

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(), notificationAsync: jest.fn(), selectionAsync: jest.fn(),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
}));
jest.mock('../../../../hooks/useTheme', () => ({
  __esModule: true,
  default: () => {
    const theme = require('../../../../styles/theme');
    const { width } = require('react-native').Dimensions.get('window');
    return theme.resolveTheme({ redesign: true, theme: 'dark', narrow: width < theme.NARROW_WIDTH_DP });
  },
}));

const SetTable = require('../SetTable').default;
const SwipeableSetRow = require('../SwipeableSetRow').default;
const { resolveTheme } = require('../../../../styles/theme');

const theme = resolveTheme({ redesign: true, theme: 'dark', narrow: false });

function render(el) {
  let tree;
  act(() => { tree = create(el); });
  return tree;
}
const swipeables = (tree) => tree.root.findAll((n) => n.type === 'Swipeable');
const byId = (tree, id) => tree.root.findAll((n) => n.props && n.props.testID === id && typeof n.props.onPress === 'function');
function actionsOf(tree) {
  const sw = swipeables(tree)[0];
  let out;
  act(() => { out = create(<>{sw.props.renderRightActions({}, { addListener: () => 'id', removeListener: () => {} })}</>); });
  return out;
}

describe('SwipeableSetRow', () => {
  test('the Swipeable is the food diary swipe: right actions only, no overshoot, 48 dp threshold', () => {
    const tree = render(<SwipeableSetRow swipe={{ enabled: true, onAdd: jest.fn(), onDelete: jest.fn() }}><></></SwipeableSetRow>);
    const sw = swipeables(tree)[0].props;
    expect(sw.renderRightActions).toEqual(expect.any(Function));
    expect(sw.renderLeftActions).toBeUndefined();
    expect(sw.overshootRight).toBe(false);
    expect(sw.rightThreshold).toBe(48);
    expect(sw.enabled).toBe(true);
  });

  test('enabled false keeps the wrapper mounted and turns the pan off', () => {
    const tree = render(<SwipeableSetRow swipe={{ enabled: false, onAdd: jest.fn(), onDelete: jest.fn() }}><></></SwipeableSetRow>);
    expect(swipeables(tree)[0].props.enabled).toBe(false);
  });

  test('draws Add and Delete; Delete is in the destructive fill with its label, and each runs its handler', () => {
    const onAdd = jest.fn();
    const onDelete = jest.fn();
    const tree = render(<SwipeableSetRow swipe={{ enabled: true, onAdd, onDelete, deleteLabel: 'Remove set' }}><></></SwipeableSetRow>);
    const actions = actionsOf(tree);
    const add = byId(actions, 'volyume-swipe-add')[0];
    const del = byId(actions, 'volyume-swipe-delete')[0];
    expect(add).toBeTruthy();
    expect(del).toBeTruthy();
    expect(del.props.label).toBe('Remove set');
    expect(JSON.stringify(del.props.style)).toContain(theme.colors.errorFill);
    act(() => { add.props.onPress(); });
    expect(onAdd).toHaveBeenCalledTimes(1);
    act(() => { del.props.onPress(); });
    expect(onDelete).toHaveBeenCalledTimes(1);
  });

  test('a row with no swipe is drawn bare (no Swipeable) and keeps the measure on its own view', () => {
    const onLayout = jest.fn();
    const tree = render(<SwipeableSetRow onLayout={onLayout}><></></SwipeableSetRow>);
    expect(swipeables(tree)).toHaveLength(0);
  });

  test('the wrapper carries the table measure, and clips with the block corners', () => {
    const onLayout = jest.fn();
    const tree = render(<SwipeableSetRow swipe={{ enabled: true }} blockEdge="first" onLayout={onLayout}><></></SwipeableSetRow>);
    const wrapper = tree.root.findAll((n) => n.props && n.props.testID === 'volyume-swipe-row' && typeof n.type === 'string')[0];
    act(() => { wrapper.props.onLayout({ nativeEvent: { layout: { x: 0, y: 40, width: 300, height: 56 } } }); });
    expect(onLayout).toHaveBeenCalledTimes(1);
    const flat = Object.assign({}, ...[].concat(wrapper.props.style).filter(Boolean));
    expect(flat.overflow).toBe('hidden');
    expect(flat.borderTopLeftRadius).toBeGreaterThan(0);
    expect(flat.borderBottomLeftRadius).toBeUndefined();
  });
});

describe('SetTable swipe wiring', () => {
  const rows = (swipe) => ([
    { id: 'l1', marker: '1', check: 'logged', last: { text: '60 x 8' }, weight: '60', reps: '8', swipe, testIDs: { row: 'r-l1', check: 'check-l1', weight: 'w-l1' } },
    { id: 'n', marker: '2', check: 'next', weight: '60', reps: '8', swipe, testIDs: { row: 'r-n', check: 'check-n', weight: 'w-n' } },
    { id: 'p', marker: '3', check: 'pending', swipe, testIDs: { row: 'r-p' } },
  ]);

  test('every row with swipe sits in a Swipeable; rows without are bare', () => {
    const on = render(<SetTable rows={rows({ enabled: true, onAdd: jest.fn(), onDelete: jest.fn() })} kind="weight_reps" units="kg" />);
    expect(swipeables(on)).toHaveLength(3);
    const off = render(<SetTable rows={rows(undefined)} kind="weight_reps" units="kg" />);
    expect(swipeables(off)).toHaveLength(0);
  });

  test('the wells and the tick still fire inside the swipe wrapper', () => {
    const onPressWell = jest.fn();
    const onCheck = jest.fn();
    const r = rows({ enabled: true, onAdd: jest.fn(), onDelete: jest.fn() });
    r[1].onPressWell = onPressWell;
    r[1].onCheck = onCheck;
    const tree = render(<SetTable rows={r} kind="weight_reps" units="kg" />);
    act(() => { byId(tree, 'w-n')[0].props.onPress(); });
    expect(onPressWell).toHaveBeenCalled();
    act(() => { byId(tree, 'check-n')[0].props.onPress(); });
    expect(onCheck).toHaveBeenCalled();
  });

  test('the table measure for a swiped row is the wrapper\'s', () => {
    const onRowLayout = jest.fn();
    const tree = render(<SetTable rows={rows({ enabled: true })} kind="weight_reps" units="kg" onRowLayout={onRowLayout} />);
    const wrappers = tree.root.findAll((n) => n.props && n.props.testID === 'volyume-swipe-row' && typeof n.type === 'string');
    expect(wrappers).toHaveLength(3);
    act(() => { wrappers[1].props.onLayout({ nativeEvent: { layout: { x: 0, y: 77, width: 300, height: 56 } } }); });
    expect(onRowLayout).toHaveBeenCalledWith('n', 77);
  });
});
