/**
 * AppAlert actions (19 Dec 2026, owner report: "alignment off on these buttons
 * and they aren't the same style as elsewhere"). Pins: the kit Button is used,
 * exactly one primary, secondaries outlined, cancel quiet, destructive kept;
 * two short buttons share a row, three or more (or large text) stack with the
 * primary first and cancel last; and the card and actions region are bounded
 * by numbers from the window height, so no button is ever cut by the card edge.
 */
import { create, act } from 'react-test-renderer';
import { appAlert, AppAlertHost } from '../AppAlert';

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(), notificationAsync: jest.fn(), selectionAsync: jest.fn(),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
}));
import Button from '../Button';

require('../../__tests__/helpers/autoUnmount').installAutoUnmount();

const RN = require('react-native');
const { Modal, Platform } = RN;
const Reanimated = require('react-native-reanimated');
const { spacing } = require('../../styles/theme');

const HEIGHT = 800;
function setWindow(fontScale, height = HEIGHT) {
  jest.spyOn(RN, 'useWindowDimensions').mockReturnValue({ width: 400, height, scale: 2, fontScale });
}

async function show(title, message, buttons) {
  let tree;
  await act(async () => { tree = create(<AppAlertHost />); });
  act(() => { appAlert(title, message, buttons); });
  await act(async () => { await Promise.resolve(); await Promise.resolve(); });
  return tree;
}

const kitButtons = (tree) => tree.root.findAllByType(Button);
const flat = (style) => Object.assign({}, ...[].concat(style).flat(9).filter(Boolean));
function actionsScroll(tree) {
  return tree.root.find((n) => typeof n.type === 'string' || typeof n.type === 'function'
    ? Array.isArray(n.props.contentContainerStyle) && n.props.style && flat(n.props.style).maxHeight !== undefined
    : false);
}
function cardNode(tree) {
  return tree.root.findAll((n) => n.props.accessibilityViewIsModal === true)[0];
}

const three = [
  { text: 'Keep going', style: 'cancel' },
  { text: 'Go back' },
  { text: 'Finish anyway' },
];

afterAll(() => { jest.restoreAllMocks(); });

describe('AppAlert actions', () => {
  beforeEach(() => setWindow(1));

  test('exactly one primary: the first non-cancel, non-destructive button', async () => {
    const tree = await show('Something left', 'You have not done Squat yet.', [
      { text: 'Go back' }, { text: 'Finish anyway' }, { text: 'Keep going', style: 'cancel' },
    ]);
    const variants = kitButtons(tree).map((b) => [b.props.title, b.props.variant]);
    expect(variants.filter(([, v]) => v === 'primary')).toEqual([['Go back', 'primary']]);
    expect(variants.find(([t]) => t === 'Finish anyway')[1]).toBe('secondary');
    expect(variants.find(([t]) => t === 'Keep going')[1]).toBe('tertiary');
  });

  test('destructive uses the kit destructive variant and is never the primary', async () => {
    const tree = await show('Delete?', 'Gone for good.', [
      { text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive' },
    ]);
    const v = Object.fromEntries(kitButtons(tree).map((b) => [b.props.title, b.props.variant]));
    expect(v).toEqual({ Cancel: 'tertiary', Delete: 'destructive' });
  });

  test('three buttons stack: primary first, cancel last, whatever order the caller gave', async () => {
    const tree = await show('Something left', 'x', three);
    expect(kitButtons(tree).map((b) => b.props.title)).toEqual(['Go back', 'Finish anyway', 'Keep going']);
    const scroll = actionsScroll(tree);
    expect(flat(scroll.props.contentContainerStyle).flexDirection).toBe('column');
    kitButtons(tree).forEach((b) => expect(flat(b.props.style).flex).toBeUndefined());
  });

  test('two short buttons share one row at equal widths, in the caller order', async () => {
    const tree = await show('Delete?', 'x', [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive' }]);
    expect(kitButtons(tree).map((b) => b.props.title)).toEqual(['Cancel', 'Delete']);
    expect(flat(actionsScroll(tree).props.contentContainerStyle).flexDirection).toBe('row');
    kitButtons(tree).forEach((b) => expect(flat(b.props.style).flex).toBe(1));
  });

  test('two buttons stack at large text (font scale 2) and when the labels are long', async () => {
    setWindow(2);
    let tree = await show('Delete?', 'x', [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive' }]);
    expect(flat(actionsScroll(tree).props.contentContainerStyle).flexDirection).toBe('column');
    tree.unmount();
    setWindow(1);
    tree = await show('Hmm', 'x', [{ text: 'Leave it as it is' }, { text: 'Stop working around it' }]);
    expect(flat(actionsScroll(tree).props.contentContainerStyle).flexDirection).toBe('column');
  });

  test.each([
    [2, 1, 'short'], [3, 1, 'short'], [5, 1, 'short'],
    [2, 2, 'long'], [3, 2, 'long'], [5, 2, 'long'],
    [5, 1, 'long'], [3, 2, 'short'],
  ])('%i buttons at font scale %i, %s message: card and actions are bounded by window-height numbers', async (n, scale, len) => {
    setWindow(scale);
    const buttons = Array.from({ length: n }, (_, i) => ({ text: `Option ${i + 1}` }));
    buttons[n - 1] = { text: 'Close', style: 'cancel' };
    const message = len === 'long' ? 'A very long message. '.repeat(80) : 'Short.';
    const tree = await show('Title', message, buttons);
    const cardMax = Math.min(HEIGHT * 0.88, HEIGHT - spacing.xl * 2);
    const card = flat(cardNode(tree).props.style);
    expect(typeof card.maxHeight).toBe('number');
    expect(card.maxHeight).toBeLessThanOrEqual(HEIGHT);
    expect(card.maxHeight).toBe(cardMax);
    const region = flat(actionsScroll(tree).props.style);
    expect(typeof region.maxHeight).toBe('number');
    // The actions region fits inside the card's inner height with room left for the body.
    expect(region.maxHeight).toBeLessThan(cardMax - spacing.xl * 2);
    expect(region.maxHeight).toBeGreaterThan(0);
    // Every button is still rendered (none dropped), cancel last once stacked.
    expect(kitButtons(tree)).toHaveLength(n);
    if (n > 2 || scale >= 1.3) expect(kitButtons(tree).pop().props.title).toBe('Close');
  });

  test('the actions region never uses a percentage maxHeight', async () => {
    const tree = await show('Title', 'x', three);
    expect(typeof flat(actionsScroll(tree).props.style).maxHeight).toBe('number');
  });
});

// 25 Dec 2026: on Android the words went before the buttons, so the whole dialog now fades together before the Modal
// is unmounted, and takes no second press while it leaves.
const os = Platform.OS;
afterEach(() => { Platform.OS = os; jest.useRealTimers(); });

test('on Android the whole dialog stays until its one fade ends, and takes one press', () => {
  Platform.OS = 'android';
  jest.useFakeTimers();
  let done = null;
  const timing = jest.spyOn(Reanimated, 'withTiming').mockImplementation((to, cfg, cb) => { done = () => cb(true); return 1; });
  let tree;
  act(() => { tree = create(<AppAlertHost />); });
  const onPress = jest.fn();
  act(() => { appAlert('Finish workout?', '3 sets.', [{ text: 'Keep going', style: 'cancel' }, { text: 'Finish', onPress }]); });
  const finish = () => tree.root.findAllByType(Button).find((b) => b.props.title === 'Finish');
  act(() => { finish().props.onPress(); });
  act(() => { finish().props.onPress(); });
  act(() => { jest.runOnlyPendingTimers(); });
  expect(onPress).toHaveBeenCalledTimes(1);
  expect(tree.root.findAll((n) => n.props.children === '3 sets.').length).toBeGreaterThan(0);
  act(() => { done(); });
  expect(tree.root.findAllByType(Modal)).toHaveLength(0);
  // A second alert queued behind one that is leaving shows afterwards and takes a press.
  const next = jest.fn();
  act(() => { appAlert('First', 'a', [{ text: 'OK' }]); appAlert('Second', 'b', [{ text: 'Go', onPress: next }]); });
  act(() => { tree.root.findAllByType(Button)[0].props.onPress(); });
  act(() => { done(); });
  act(() => { tree.root.findAllByType(Button)[0].props.onPress(); });
  act(() => { jest.runOnlyPendingTimers(); });
  expect(next).toHaveBeenCalledTimes(1);
  act(() => { done(); });
  timing.mockRestore();
});
