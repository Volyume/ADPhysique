/**
 * The keyboard never covers what is being typed into (emulator pass on the founder's PC, 2026-12-23).
 *
 * Seen on an Android phone: on coaching setup the age, height and weight boxes and Continue sat behind the
 * keyboard, and the Community name boxes with them. Every typed-in screen wrapped itself in React Native's
 * KeyboardAvoidingView with `behavior` undefined on Android, which does nothing now the app draws edge to edge
 * (the window no longer shrinks for the keyboard). src/components/KeyboardAvoid.js is the one view for the job.
 *
 * This guard reads source, it does not render: it keeps a screen from going back to the view that does nothing.
 *   1. no shipped file takes KeyboardAvoidingView from react-native, except KeyboardAvoid itself and the screens
 *      listed below, each with the reason it has not been moved yet. The list may only shrink.
 *   2. coaching setup uses KeyboardAvoid on every step that has a field.
 *   3. KeyboardAvoid picks the keyboard library's view on Android and leaves iPhone exactly as it was.
 */
const fs = require('fs');
const path = require('path');

const SRC = path.join(__dirname, '..');
const rel = (f) => path.relative(SRC, f).split(path.sep).join('/');

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === '__tests__' || e.name === '__mocks__' || e.name === 'node_modules') continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (/\.(js|jsx|ts|tsx)$/.test(e.name) && !/\.test\.[jt]sx?$/.test(e.name)) out.push(p);
  }
  return out;
}

// True when the file imports KeyboardAvoidingView from react-native (single or multi-line import).
function takesNativeAvoidingView(source) {
  const imports = source.match(/import\s*(?:[\w$]+\s*,\s*)?\{[^}]*\}\s*from\s*['"]react-native['"]/g) || [];
  return imports.some((block) => /\bKeyboardAvoidingView\b/.test(block));
}

// Not moved yet. Each needs seeing on a phone before it changes, for the reason beside it. Remove a line when the
// screen moves to KeyboardAvoid; never add one.
const NOT_MOVED_YET = Object.freeze({
  'components/ProgressPhotoViewer.js': 'inside a Modal, which is its own window on Android; to be seen before it changes',
  'screens/ProUpgradeScreen.js': 'not reachable while the product is free (D137)',
});

describe('typed-in screens keep their fields above the keyboard', () => {
  const files = walk(SRC);
  const offenders = files.filter((f) => takesNativeAvoidingView(fs.readFileSync(f, 'utf8'))).map(rel);

  test('the scan sees the app (it is not passing on an empty list)', () => {
    expect(files.length).toBeGreaterThan(500);
    expect(offenders).toContain('components/KeyboardAvoid.js');
  });

  test('no screen takes the React Native avoiding view directly, beyond the listed ones', () => {
    const unexpected = offenders.filter((f) => f !== 'components/KeyboardAvoid.js' && !(f in NOT_MOVED_YET));
    expect(unexpected).toEqual([]);
  });

  test('the not-moved-yet list holds no screen that has already moved (it may only shrink)', () => {
    const stale = Object.keys(NOT_MOVED_YET).filter((f) => !offenders.includes(f));
    expect(stale).toEqual([]);
    expect(Object.keys(NOT_MOVED_YET).length).toBeLessThanOrEqual(2);
  });

  test('coaching setup wraps every step with a field in KeyboardAvoid', () => {
    const setup = fs.readFileSync(path.join(SRC, 'screens', 'ProOnboardingScreen.js'), 'utf8');
    expect(setup).toMatch(/import KeyboardAvoid from '\.\.\/components\/KeyboardAvoid'/);
    // RE-POINTED (founder ruling 25 Dec 2026, a shorter first run): 4, was 6. The body
    // fat field is on step 2, inside its KeyboardAvoid; the Community step left.
    expect((setup.match(/<KeyboardAvoid\b/g) || []).length).toBe(4);
    expect(setup).not.toMatch(/KeyboardAvoidingView/);
  });
});

describe('KeyboardAvoid picks the view that works on each platform', () => {
  const { Platform, KeyboardAvoidingView: NativeView } = require('react-native');
  const { KeyboardAvoidingView: ControllerView } = require('react-native-keyboard-controller');
  const KeyboardAvoid = require('../components/KeyboardAvoid').default;
  const original = Platform.OS;
  afterEach(() => { Platform.OS = original; });

  test('Android: the keyboard library view, padding by the keyboard height', () => {
    Platform.OS = 'android';
    const el = KeyboardAvoid({ style: { flex: 1 } });
    expect(el.type).toBe(ControllerView);
    expect(el.props.behavior).toBe('padding');
    expect(el.props.style).toEqual({ flex: 1 });
  });

  test('iPhone: React Native\'s own view with padding, as every screen had it', () => {
    Platform.OS = 'ios';
    const el = KeyboardAvoid({ style: { flex: 1 } });
    expect(el.type).toBe(NativeView);
    expect(el.props.behavior).toBe('padding');
  });
});

// Seen on an Android emulator, 2026-12-23: the comment box on a post sat wholly behind the keyboard.
describe('a post keeps its comment box above the keyboard', () => {
  test('the comments and the comment box both sit inside KeyboardAvoid', () => {
    const screen = fs.readFileSync(path.join(SRC, 'screens', 'CommunityPostScreen.js'), 'utf8');
    const open = screen.indexOf('<KeyboardAvoid style={styles.flex}>');
    const box = screen.indexOf('<CommentComposer');
    const close = screen.indexOf('</KeyboardAvoid>');
    expect(open).toBeGreaterThan(-1);
    expect(box).toBeGreaterThan(open);
    expect(close).toBeGreaterThan(box);
  });
});

// Seen on an Android emulator, 2026-12-23: "+" on a search result answered in the plate bar, behind the keyboard.
describe('food search keeps its plate bar above the keyboard', () => {
  test('the list and the plate bar both sit inside KeyboardAvoid', () => {
    const screen = fs.readFileSync(path.join(SRC, 'screens', 'FoodSearchScreen.js'), 'utf8');
    const open = screen.indexOf('<KeyboardAvoid style={{ flex: 1 }}>');
    const bar = screen.indexOf('styles.plateBar,');
    const close = screen.indexOf('</KeyboardAvoid>');
    expect(open).toBeGreaterThan(-1);
    expect(bar).toBeGreaterThan(open);
    expect(close).toBeGreaterThan(bar);
  });
});

// Same pass, 2026-12-23: the direct message box sat behind the keyboard.
describe('a direct message keeps its box above the keyboard', () => {
  test('the thread and the message box both sit inside KeyboardAvoid', () => {
    const screen = fs.readFileSync(path.join(SRC, 'screens', 'CommunityConversationScreen.js'), 'utf8');
    const open = screen.indexOf('<KeyboardAvoid style={styles.flex} keyboardVerticalOffset=');
    const box = screen.indexOf('<MessageComposer');
    const close = screen.indexOf('</KeyboardAvoid>');
    expect(open).toBeGreaterThan(-1);
    expect(box).toBeGreaterThan(open);
    expect(close).toBeGreaterThan(box);
  });
});
