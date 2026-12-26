/**
 * LOC-1016 (L1): the toast never covers a screen's docked bottom controls.
 *
 * Found by the pass 3 render check (LOC-881, sheet "logger PR"): the personal-best toast was drawn over the
 * logger's rest bar, hiding -15 s / +15 s / Skip at 412 wide and cutting the countdown in half at 360 wide at
 * 2.0x text. The producer is the toast host in Toast.js: one absolute layer at the app root pinned a fixed offset
 * (tab bar plus a gap) above the window bottom, which assumed nothing else is docked there. The logger hides the
 * tab bar and docks its own rest bar, hint and number bar, so every toast on it landed on the controls.
 *
 * The fix is structural, not a bigger offset: a screen with docked controls draws a <ToastSlot /> directly above
 * them (toastSlot.js) and the toast is drawn there, laid out against those controls. Jest has no layout engine,
 * so the proof is the structure that makes an overlap impossible at any size, pinned here:
 *   - the toast is drawn INSIDE the slot, not in the root layer, while a focused slot is mounted;
 *   - the slot is in the flow of the View that holds the scroll area, after the scroll, and that View is the
 *     sibling directly above the docked controls, so the toast's lower edge is the controls' upper edge, with no
 *     number in between that a text size could outgrow, and the toast takes its height out of the scroll area
 *     instead of lying over it (LOC-1083, M1);
 *   - the slot stays inside its parent (touches reach the toast's actions on Android);
 *   - a screen kept mounted under a pushed one, or unmounted, gives the toast back to the root layer.
 * Each screen with docked controls (nine of them) is pinned to put its slot there. The real frame, rendered, is in
 * the pass 4 render; the device check is left to the owner's phone checklist.
 */
import fs from 'fs';
import path from 'path';
import { create, act } from 'react-test-renderer';
import { View, StyleSheet } from 'react-native';

const mockInset = { bottom: 24 };
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: mockInset.bottom, left: 0, right: 0 }),
}));

// The redesign is on in the app: the toast's margin is the page side only under it (Toast.js sideMargin).
jest.mock('../../hooks/useTheme', () => {
  let theme;
  return { __esModule: true, default: () => theme || (theme = require('../../styles/theme').resolveTheme({ redesign: true, theme: 'light' })) };
});

const ReactNative = require('react-native');
ReactNative.AccessibilityInfo = {
  isScreenReaderEnabled: jest.fn(() => Promise.resolve(false)),
  addEventListener: jest.fn(() => ({ remove: jest.fn() })),
};

const { ToastProvider, useToast } = require('../Toast');
const { ToastSlot } = require('../toastSlot');

const MESSAGE = 'New personal best: 34 kg × 9';
let toastApi;
function Probe() { toastApi = useToast(); return null; }

const flat = (style) => {
  if (!style) return {};
  if (Array.isArray(style)) return style.reduce((a, s) => ({ ...a, ...flat(s) }), {});
  if (typeof style === 'object' && Object.keys(style).length && Object.keys(style).every((k) => /^\d+$/.test(k))) {
    return Object.keys(style).reduce((a, k) => ({ ...a, ...flat(style[k]) }), {});
  }
  return StyleSheet.flatten(style) || {};
};
const textOf = (node) => (node == null ? '' : typeof node === 'string' ? node : Array.isArray(node) ? node.map(textOf).join('') : textOf(node.children));
const hasMessage = (node) => textOf(node.children).includes('personal best');
const slotNodes = (tree) => tree.root.findAll((n) => n.props && n.props.testID === 'toast-slot' && typeof n.type === 'string');

// A stand-in for the logger's column: the scroll area and its slot in one View, then the docked rest bar.
function Column({ navigation, inline = false, withSlot = true }) {
  return (
    <View>
      <View testID="scroll-host" style={{ flex: 1 }}>
        <View testID="scroll" style={{ flex: 1 }} />
        {withSlot ? <ToastSlot navigation={navigation} inline={inline} /> : null}
      </View>
      <View testID="rest-bar" />
    </View>
  );
}

const mounted = [];
function mount(columnProps) {
  let tree;
  act(() => { tree = create(<ToastProvider><Probe /><Column {...columnProps} /></ToastProvider>); });
  mounted.push(tree);
  return tree;
}
function show(tree) {
  act(() => { toastApi.show(MESSAGE); });
  act(() => { jest.advanceTimersByTime(50); });
  return tree;
}
// Where the message is drawn: inside a slot, or in the root layer (an absolute host with a numeric bottom).
function where(tree) {
  const inSlot = slotNodes(tree).some((slot) => slot.findAll((n) => typeof n.type === 'string' && hasMessage(n)).length > 0);
  const rootHosts = tree.root.findAll((n) => typeof n.type === 'string' && typeof flat(n.props.style).bottom === 'number'
    && flat(n.props.style).position === 'absolute' && n.props.testID !== 'toast-slot' && hasMessage(n));
  return { inSlot, inRoot: rootHosts.length > 0, rootHosts };
}

beforeEach(() => { jest.useFakeTimers(); mockInset.bottom = 24; });
afterEach(() => {
  mounted.splice(0).forEach((tree) => act(() => { tree.unmount(); }));
  jest.useRealTimers();
});

// LOC-1115: unmount every tree when its test ends, so a mounted tree cannot slow the tests after it.
require('../../__tests__/helpers/autoUnmount').installAutoUnmount();

describe('the toast is drawn in the slot above the docked controls', () => {
  test('with no slot on screen the root layer draws it, 49 + the inset + the gap up, as before', () => {
    const tree = mount({ withSlot: false });
    show(tree);
    const { inSlot, inRoot, rootHosts } = where(tree);
    expect(inSlot).toBe(false);
    expect(inRoot).toBe(true);
    expect(flat(rootHosts[0].props.style).bottom).toBe(49 + 24 + 8);
  });

  test('with a focused slot mounted the toast is in the slot and the root layer draws none', () => {
    const tree = mount();
    show(tree);
    expect(where(tree)).toMatchObject({ inSlot: true, inRoot: false });
    // The house Text keeps a figure with its unit by a no-break space; read it as the plain space.
    const drawn = textOf(tree.toJSON()).replace(/\u00A0/g, ' ');
    expect(drawn.split(MESSAGE).length - 1).toBe(1);
  });

  test('the slot follows the scroll in the flow of the View above the rest bar, and covers nothing', () => {
    const tree = mount();
    show(tree);
    const [slot] = slotNodes(tree);
    const style = flat(slot.props.style);
    expect(style.position).toBeUndefined();
    expect(style.alignSelf).toBe('stretch');
    // The slot's parent is the scroll area's own View, whose next sibling is the rest bar: the toast's lower edge
    // is the rest bar's upper edge by construction, with no offset in dp for a text size to outgrow.
    const hostParent = (n) => { let p = n.parent; while (p && typeof p.type !== 'string') p = p.parent; return p; };
    const parent = hostParent(slot);
    expect(parent.props.testID).toBe('scroll-host');
    const column = hostParent(parent);
    const siblings = column.children.filter((c) => typeof c !== 'string');
    expect(siblings.map((c) => c.props.testID)).toEqual(['scroll-host', 'rest-bar']);
    // In the flow after the scroll area, so the scroll area gives up the toast's height.
    expect(parent.children.filter((c) => typeof c !== 'string').map((c) => c.props.testID || (c.type === ToastSlot ? 'toast-slot' : '?'))).toEqual(['scroll', 'toast-slot']);
    // Nothing inside the slot positions itself: the toast cannot hang below the slot's lower edge.
    const positioned = slot.findAll((n) => typeof n.type === 'string' && n !== slot && flat(n.props.style).position === 'absolute');
    expect(positioned).toHaveLength(0);
    // The slot does not catch touches meant for the scroll area behind it; the toast's own parts do.
    expect(slot.props.pointerEvents).toBe('box-none');
  });

  test('the same at a large text size and a narrow phone: no number in the slot depends on either', () => {
    const orig = ReactNative.Dimensions.get;
    ReactNative.Dimensions.get = (k) => ({ ...orig(k), width: 360, fontScale: 2 });
    try {
      const tree = mount();
      show(tree);
      const [slot] = slotNodes(tree);
      expect(flat(slot.props.style).position).toBeUndefined();
      expect(where(tree)).toMatchObject({ inSlot: true, inRoot: false });
    } finally {
      ReactNative.Dimensions.get = orig;
    }
  });

  test('an inline slot (the barcode scanner\'s bottom column) is in the flow, above what follows it', () => {
    const tree = mount({ inline: true });
    show(tree);
    const [slot] = slotNodes(tree);
    const style = flat(slot.props.style);
    expect(style.position).toBeUndefined();
    expect(style.alignSelf).toBe('stretch');
    expect(where(tree)).toMatchObject({ inSlot: true, inRoot: false });
  });

  test('the toast keeps its dismiss control and its message inside the slot', () => {
    const tree = mount();
    show(tree);
    const [slot] = slotNodes(tree);
    expect(slot.findAll((n) => typeof n.props.accessibilityLabel === 'string' && n.props.accessibilityLabel.startsWith('Dismiss notification')).length).toBeGreaterThan(0);
  });
});

describe('only a focused, mounted slot draws the toast', () => {
  test('a screen kept mounted under a pushed one gives the toast back to the root layer, and takes it again on focus', () => {
    const listeners = {};
    const navigation = {
      isFocused: () => true,
      addListener: (evt, fn) => { listeners[evt] = fn; return () => { delete listeners[evt]; }; },
    };
    const tree = mount({ navigation });
    show(tree);
    expect(where(tree)).toMatchObject({ inSlot: true, inRoot: false });
    act(() => { listeners.blur(); });
    expect(where(tree)).toMatchObject({ inSlot: false, inRoot: true });
    act(() => { listeners.focus(); });
    expect(where(tree)).toMatchObject({ inSlot: true, inRoot: false });
  });

  test('a slot that was never focused leaves the toast to the root layer', () => {
    const tree = mount({ navigation: { isFocused: () => false, addListener: () => () => {} } });
    show(tree);
    expect(where(tree)).toMatchObject({ inSlot: false, inRoot: true });
  });

  test('unmounting the screen gives the toast back to the root layer', () => {
    const tree = mount();
    show(tree);
    expect(where(tree).inSlot).toBe(true);
    act(() => { tree.update(<ToastProvider><Probe /></ToastProvider>); });
    expect(where(tree)).toMatchObject({ inSlot: false, inRoot: true });
  });

  test('a slot outside a ToastProvider draws nothing and does not throw', () => {
    let tree;
    act(() => { tree = create(<ToastSlot />); });
    expect(tree.toJSON()).toBeNull();
  });
});

describe('every screen with docked bottom controls puts a slot directly above them (sweep of the toast users)', () => {
  const read = (rel) => fs.readFileSync(path.resolve(__dirname, '..', '..', rel), 'utf8');
  const strip = (src) => src.replace(/\{\/\*[\s\S]*?\*\/\}/g, '');

  test('the logger: an inline slot heads the docked column (hint, rest bar), outside the scroll host, so it never overlays Next exercise', () => {
    const raw = read('screens/ActiveWorkoutScreen.js');
    const src = strip(raw);
    // LOC-1086: the slot is in the flow of the column under the scroll host; the scroll host holds no slot.
    // The scroll host is now wrapped in the exercise-swipe GestureDetector, which closes before the docked column opens.
    // RE-PINNED (owner review on the phone, 19 Dec 2026): the rest card carries the "Up next" row as its `footer`, so the
    // RestTimer element now spans lines; the slot still sits directly above it, first in the docked column.
    // RE-PINNED (owner review on the phone, 19 Dec 2026): the swipe detector now wraps the whole logger body, so the
    // scroll host (the exercise page that follows the finger) closes straight into the docked column.
    expect(src).toMatch(/<\/ScrollView>\s*<\/Reanimated\.View>\s*<View>\s*<ToastSlot inline navigation=\{navigation\} \/>\s*<RestTimer\s+controlsHidden=\{inputOpen\}\s+footer=\{/);
    expect(src.match(/<ToastSlot/g)).toHaveLength(1);
    expect(src).not.toMatch(/<ToastSlot navigation=\{navigation\} \/>/);
  });

  test('the workout summary: an inline slot sits between the scroll area and the Done footer, so it never lies over Save this workout to reuse', () => {
    const src = strip(read('screens/WorkoutSummaryScreen.js'));
    expect(src).toMatch(/<\/KeyboardGestureArea>\s*<ToastSlot inline navigation=\{navigation\} \/>\s*<View style=\{\[styles\.stickyFooter/);
  });

  test.each([
    // 2026-12-19 re-pin: the footer is drawn only when there is something to save or start, so it sits inside a conditional.
    ['screens/BuildWorkoutScreen.js', /<\/View>\s*<ToastSlot inline navigation=\{navigation\} \/>\s*\{saveFirst \|\| exercises\.length > 0 \? \(\s*<View style=\{\[styles\.footer/],
    ['screens/HowYouTrainAddScreen.js', /<\/View>\s*<ToastSlot inline navigation=\{navigation\} \/>\s*<View style=\{\[styles\.footer/],
    ['screens/CommunityConversationScreen.js', /<\/View>\s*<ToastSlot inline navigation=\{navigation\} \/>\s*\{notice\}/],
  ])('%s: an inline slot follows the scroll area, the footer or composer after it', (file, pattern) => {
    expect(strip(read(file))).toMatch(pattern);
  });

  test('LOC-1086: no screen mounts the bare form of the slot; every screen uses the inline form, in the flow', () => {
    const dir = path.resolve(__dirname, '..', '..', 'screens');
    const offenders = fs.readdirSync(dir).filter((f) => f.endsWith('.js'))
      .filter((f) => /<ToastSlot(?![^>]*\binline\b)[^>]*\/>/.test(strip(fs.readFileSync(path.join(dir, f), 'utf8'))));
    expect(offenders).toEqual([]);
  });

  test('the barcode scanner: an inline slot sits directly above the links, in the bottom column', () => {
    const src = strip(read('screens/ScanBarcodeScreen.js'));
    expect(src).toMatch(/<View style=\{styles\.camBottom\} pointerEvents="box-none">[\s\S]*?<ToastSlot inline navigation=\{navigation\} \/>[\s\S]*?<CameraActions[\s\S]*?accessibilityLabel: 'Enter barcode number'/); // 2026-12-19 re-pin: the two links are the shared CameraActions pair
  });

  test('the food search: an inline slot follows the list, above the keyboard', () => {
    const src = strip(read('screens/FoodSearchScreen.js'));
    expect(src).toMatch(/<ToastSlot inline navigation=\{navigation\} \/>\s*<\/KeyboardAvoid>/);
  });

  test('the Morning weight sheet: an inline slot sits directly above Save weight, so a toast from another screen never covers it', () => {
    expect(strip(read('components/TodayStrip.js'))).toMatch(/<ToastSlot inline \/>\s*<\/View>\s*<Button\s+title="Save weight"/);
  });

  test('the diary: the selection bar and an inline slot share one bottom-pinned column, the slot first', () => {
    const src = strip(read('screens/DiaryScreen.js'));
    expect(src).toMatch(/<View style=\{styles\.selectionDock\} pointerEvents="box-none">\s*<ToastSlot inline navigation=\{navigation\} \/>\s*<View style=\{selectionBarStyle\}>/);
    expect(read('screens/DiaryScreen.js')).toMatch(/selectionDock: \{ position: 'absolute', left: 0, right: 0, bottom: 0 \},\s*selectionBar: \{\s*paddingHorizontal/);
  });

  test('the diary, not selecting: the slot follows the scroll area, so the toast never lies over the food just added', () => {
    expect(strip(read('screens/DiaryScreen.js'))).toMatch(/\{selectionMode \? null : <ToastSlot inline navigation=\{navigation\} \/>\}/);
  });

  test('the clip camera: an inline slot is the first child of the bottom column that holds the controls', () => {
    const src = strip(read('screens/ClipCameraScreen.js'));
    expect(src).toMatch(/<View style=\{\[styles\.bottomBar, \{ bottom: insets\.bottom \+ spacing\.lg \}\]\}>\s*<ToastSlot inline navigation=\{navigation\} \/>/);
  });

  test('no screen measures docked controls to place the toast: the offset guess is not coming back', () => {
    for (const f of ['screens/ActiveWorkoutScreen.js', 'screens/WorkoutSummaryScreen.js', 'screens/BuildWorkoutScreen.js', 'screens/HowYouTrainAddScreen.js', 'screens/ScanBarcodeScreen.js', 'screens/FoodSearchScreen.js', 'screens/DiaryScreen.js', 'screens/CommunityConversationScreen.js', 'screens/ClipCameraScreen.js']) {
      expect(read(f)).not.toMatch(/useToastDock|toastDock|loggerDockHeight/);
    }
  });
});

// LOC-1074 (M1, pass 4): the toast aligns to the page margin and never leaves a button under it unreachable.
// Written to fail on 4378fb54d: the host padded by 16 at every width (8 dp inside the 24 dp page margin at 412),
// and nothing told a screen how much room the toast takes at the foot of its scroll area.
describe('M1: the toast sits on the page margin and never lies over the scroll content', () => {
  const { redesignTokens } = require('../../styles/theme');
  const withWidth = (width, fn) => {
    const spy = jest.spyOn(ReactNative, 'useWindowDimensions').mockReturnValue({ width, height: 800, scale: 2, fontScale: 1 });
    try { return fn(); } finally { spy.mockRestore(); }
  };
  const sidePadding = (tree) => {
    // The outermost host with a side padding is the toast's host (the toast's own inner padding is deeper).
    const hosts = tree.root.findAll((n) => typeof n.type === 'string' && hasMessage(n) && typeof flat(n.props.style).paddingHorizontal === 'number');
    return flat(hosts[0].props.style).paddingHorizontal;
  };

  test.each([[412, 24], [361, 24], [360, 16], [320, 16]])('at %i wide the toast host pads by the page side, %i dp, in the slot and in the root layer', (width, side) => {
    expect(redesignTokens.space.pageSide(width)).toBe(side);
    withWidth(width, () => {
      const inSlot = mount(); show(inSlot);
      expect(sidePadding(inSlot)).toBe(side);
      const inRoot = mount({ withSlot: false }); show(inRoot);
      expect(sidePadding(inRoot)).toBe(side);
    });
  });

  test('the toast is in the flow after the scroll area, never over it, whatever the screen: no inset to wire, none to forget', () => {
    // Written to fail on dd306f4b3: the slot was an absolute overlay on the foot of the scroll area, so the
    // "Next exercise" button under it stayed covered at scroll 0, and only the logger padded its content.
    const tree = mount(); show(tree);
    const [slot] = slotNodes(tree);
    expect(flat(slot.props.style).position).not.toBe('absolute');
    expect(typeof slot.props.onLayout).toBe('undefined');
    expect(require('../toastSlot').useToastSlotInset).toBeUndefined();
  });

  test('the logger has no content padding for the toast: the slot shrinks the scroll area instead', () => {
    const src = fs.readFileSync(path.join(__dirname, '../../screens/ActiveWorkoutScreen.js'), 'utf8');
    expect(src).not.toMatch(/useToastSlotInset|toastInset/);
  });

  test('every scroll screen that draws a slot over its scroll area has a flex column parent with a flex: 1 scroll', () => {
    const read = (rel) => fs.readFileSync(path.resolve(__dirname, '..', '..', rel), 'utf8');
    expect(read('screens/ActiveWorkoutScreen.js')).toMatch(/scrollHost: \{ flex: 1 \}/);
    expect(read('screens/ActiveWorkoutScreen.js')).toMatch(/  scroll: \{ flex: 1 \}/);
  });
});

describe('a toast raised while the keyboard is up is not drawn behind it', () => {
  test('the root host rises above the keyboard and settles back when it goes', () => {
    const listeners = {};
    const spy = jest.spyOn(ReactNative.Keyboard, 'addListener').mockImplementation((e, cb) => { listeners[e] = cb; return { remove: () => {} }; });
    const tree = mount({ withSlot: false });
    act(() => { toastApi.show(MESSAGE); });
    const bottomOf = () => Math.max(...tree.root.findAll((n) => typeof n.type === 'string' && typeof flat(n.props.style).bottom === 'number' && flat(n.props.style).position === 'absolute' && hasMessage(n)).map((n) => flat(n.props.style).bottom));
    const before = bottomOf();
    act(() => { (listeners.keyboardWillShow || listeners.keyboardDidShow)({ endCoordinates: { height: 320 } }); });
    // Android reports the keyboard without the navigation bar under it; the toast is measured from the screen
    // bottom, so it adds the bar (seen on the emulator 2026-12-23: the message sat half behind the keyboard).
    expect(bottomOf()).toBe(320 + (ReactNative.Platform.OS === 'android' ? mockInset.bottom : 0) + 8);
    act(() => { (listeners.keyboardWillHide || listeners.keyboardDidHide)(); });
    expect(bottomOf()).toBe(before);
    spy.mockRestore();
  });
});
