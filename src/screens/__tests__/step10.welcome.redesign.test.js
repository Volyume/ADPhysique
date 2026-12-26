/**
 * LOC-742 Step 10, review round 1 (reviewer-opus-1, item 2). The approved
 * Welcome frame (`screens2a/specs.js` Welcome) has no hero: the wordmark once,
 * the headline, the support line, the three facts, "Get started". The old
 * screen draws three captures of the retired dark design (amber, coloured macro
 * bars). The design is light only (D1). F-024 (LOC-870 removed the hero; LOC-877, owner card p3, 11 Dec 2026, shows Today, Train and Progress):
 * the legacy layout (three captures, `SHOTS`) is deleted, because REDESIGN_ENABLED
 * is always on; the sign-in link is a tertiary Button, not a TouchableOpacity.
 */
import fs from 'fs';
import path from 'path';
import { create, act } from 'react-test-renderer';
import { Text as RNText } from 'react-native';

let mockRedesign = true;
let mockReduceMotion = true;
const mockStage = jest.fn(() => null);
jest.mock('../../hooks/useTheme', () => ({
  __esModule: true,
  default: () => require('../../styles/theme').resolveTheme({ redesign: mockRedesign, theme: 'dark' }),
}));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: ({ children }) => children,
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('expo-linear-gradient', () => ({ LinearGradient: () => null }));
jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(), notificationAsync: jest.fn(), selectionAsync: jest.fn(),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
}));
jest.mock('../../components/welcome/TurningMark', () => (props) => mockStage(props));
jest.mock('../../components/auth/AuthSheet', () => () => null);
const mockSetState = jest.fn();
jest.mock('../../store/useAppStore', () => {
  const state = { user: null, accessibility: { appearance: 'light', get reduceMotion() { return mockReduceMotion; } } };
  const useAppStore = (sel) => (sel ? sel(state) : state);
  useAppStore.getState = () => state;
  useAppStore.setState = (patch) => mockSetState(patch);
  return { __esModule: true, default: useAppStore };
});
const mockReload = jest.fn(() => Promise.resolve());
jest.mock('expo-updates', () => ({ reloadAsync: () => mockReload() }));
jest.mock('../../lib/restSound', () => ({ unloadRestBeeps: () => Promise.resolve() }));

const WelcomeScreen = require('../WelcomeScreen').default;

const mount = () => {
  let r;
  act(() => { r = create(<WelcomeScreen navigation={{ navigate: jest.fn(), canGoBack: () => false }} route={{ params: {} }} />); });
  return r;
};
const texts = (r) => r.root.findAllByType(RNText).map((n) => [].concat(n.props.children).join(''));
const hero = (r) => r.root.findAll((n) => n.props?.accessibilityLabel && /Three screens from the app/.test(n.props.accessibilityLabel));

describe('Welcome', () => {
  test('the V once, headline, the four squares, the free line, Get started and Sign in', () => {
    mockRedesign = true;
    const r = mount();
    expect(r.root.findAllByProps({ accessibilityLabel: 'Volyume' }).filter((n) => typeof n.type !== 'string')).toHaveLength(1);
    const all = texts(r).join(' | ');
    expect(all).toContain('Build your physique.');
    // Owner order, 23 Dec 2026: the support line became the four squares, and is what they say to a screen reader.
    expect(all).toMatch(/Training \| Nutrition \| Progress \| Coaching/);
    expect(r.root.findAllByProps({ accessibilityLabel: 'Training, nutrition, progress and coaching, connected in one app.' }).length).toBeGreaterThan(0);
    expect(all).toContain('Completely free · No ads');
    expect(r.root.findAllByProps({ accessibilityLabel: 'Get started' }).length).toBeGreaterThan(0);
    expect(r.root.findAllByProps({ accessibilityLabel: 'Already have an account? Sign in' }).length).toBeGreaterThan(0);
  });

  // Owner order, 18 Dec 2026: no captures of the app and no list of facts on
  // the first screen ("we don't need to say any of that text"). This overturns
  // F-024's three captures (11 Dec) and the D145 / item 30 fact lines.
  // Seen on the Android emulator, 23 Dec 2026: on a 360-wide screen at the largest text "Coaching" was a hair
  // wider than its square and was cut to "Coachin..". A word that does not fit shrinks a little instead.
  test('a square\'s word shrinks to fit its square rather than losing its last letter', () => {
    const r = mount();
    const words = r.root.findAll((n) => typeof n.type === 'string' && n.props.numberOfLines === 1
      && ['Training', 'Nutrition', 'Progress', 'Coaching'].includes([].concat(n.props.children).join('')));
    expect(words).toHaveLength(4);
    for (const w of words) expect(w.props).toMatchObject({ adjustsFontSizeToFit: true, minimumFontScale: 0.85 });
  });

  test('owner order 18 Dec 2026: no captures and no fact lines on the first screen', () => {
    mockRedesign = true;
    const r = mount();
    expect(hero(r)).toHaveLength(0);
    expect(r.root.findAllByType(require('react-native').Image)).toHaveLength(0);
    const all = texts(r).join(' | ');
    expect(all).not.toMatch(/fixed rules|AI chatbot|stay on this phone/);
    const src = fs.readFileSync(path.join(__dirname, '..', 'WelcomeScreen.js'), 'utf8');
    expect(src).not.toMatch(/SHOTS|SCREENS|Animated|LinearGradient|assets\/welcome/);
    expect(fs.existsSync(path.join(__dirname, '..', '..', '..', 'assets', 'welcome'))).toBe(false);
  });

  test('F-024: "Sign in" is a quiet tertiary button, so Get started is the one main action', () => {
    mockRedesign = true;
    const src = fs.readFileSync(path.join(__dirname, '..', 'WelcomeScreen.js'), 'utf8');
    expect(src).not.toMatch(/TouchableOpacity|signInLink/);
    expect(src).toMatch(/variant="tertiary"[\s\S]{0,160}Already have an account\? Sign in/);
    expect((src.match(/variant="emphatic"/g) || [])).toHaveLength(1);
    // Seen on the emulator, 23 Dec 2026: while the sheet is open the link is hidden in place, never unmounted
    // (unmounting re-measured the stage, blanked the screen and restarted the V).
    expect(src).not.toMatch(/sheet == null \? \(/);
    expect(src).toMatch(/pointerEvents=\{sheet != null \? 'none' : 'auto'\}/);
    expect(src).toMatch(/importantForAccessibility=\{sheet != null \? 'no-hide-descendants' : 'auto'\}/);
  });
});

// Founder ruling 26 Dec 2026: a new install opens in Light, and Dark is one tap away on the first screen.
describe('the Light / Dark switch on the first screen', () => {
  const chip = (r, label) => r.root.find((n) => n.props?.accessibilityLabel === label && n.props.accessibilityRole === 'radio' && typeof n.props.onPress === 'function');

  test('both choices are there with their state, one group named Appearance', () => {
    const r = mount();
    expect(chip(r, 'Light appearance')).toBeTruthy();
    expect(chip(r, 'Dark appearance')).toBeTruthy();
    expect(r.root.findAll((n) => typeof n.type === 'string' && n.props.accessibilityRole === 'radiogroup' && n.props.accessibilityLabel === 'Appearance')).toHaveLength(1);
    expect(r.root.findAll((n) => typeof n.type === 'string' && n.props.accessibilityLabel === 'Light appearance')[0].props.accessibilityState).toMatchObject({ checked: true });
  });

  test('one tap on Dark saves it on this phone, restarts with no question, and does not create the synced blob', async () => {
    const AsyncStorage = require('@react-native-async-storage/async-storage').default;
    const { Alert } = require('react-native');
    const alert = jest.spyOn(Alert, 'alert');
    const r = mount();
    await act(async () => { await chip(r, 'Dark appearance').props.onPress(); });
    expect(await AsyncStorage.getItem('@volyume_appearance_device')).toBe('dark');
    expect(await AsyncStorage.getItem('@volyume_a11y_prefs')).toBeNull();
    expect(await AsyncStorage.getItem('@volyume_return_to_settings')).toBeNull();
    expect(mockReload).toHaveBeenCalledTimes(1);
    expect(alert).not.toHaveBeenCalled();
    alert.mockRestore();
  });

  test('tapping the palette already showing does nothing', async () => {
    mockReload.mockClear();
    const r = mount();
    await act(async () => { await chip(r, 'Light appearance').props.onPress(); });
    expect(mockReload).not.toHaveBeenCalled();
  });
});

describe('Welcome copy is written once (round 2)', () => {
  // One FIRST_SCREEN definition, so the owner-approved coach line stays a
  // single occurrence (campaign5.firstUse C5-P34-01 exempts it once).
  const src = fs.readFileSync(path.join(__dirname, '..', 'WelcomeScreen.js'), 'utf8');
  const count = (needle) => src.split(needle).length - 1;
  test.each([
    'Build your physique.',
    'Training, nutrition, progress and coaching, connected in one app.',
    'Completely free · No ads',
  ])('"%s" appears once in the source', (sentence) => {
    expect(count(sentence)).toBe(1);
  });
});

// F-023: Welcome makes no claim about where photos stay; the consent screen carries it.
test('F-023: Welcome never says "photos stay on this phone"; the consent screen keeps its wording about files', () => {
  const welcome = fs.readFileSync(path.join(__dirname, '..', 'WelcomeScreen.js'), 'utf8');
  const consent = fs.readFileSync(path.join(__dirname, '..', 'Article9ConsentScreen.js'), 'utf8');
  expect(welcome).not.toMatch(/stay on this phone/);
  expect(consent).toMatch(/Progress photo image files stay on this device unless you choose to share or export them/);
});

// Owner order, 23 Dec 2026: one moving piece, the V turning above the words, with no wordmark over it
// (components/welcome). The clock is pinned in lib/__tests__/welcomeOpening.test.js.
describe('the opening', () => {
  const WelcomeOpening = require('../../components/welcome/WelcomeOpening').default;
  const mountAt = (height, props) => {
    let r;
    act(() => { r = create(<WelcomeOpening {...props} />); });
    const stage = r.root.find((n) => typeof n.type === 'string' && n.props.onLayout);
    act(() => { stage.props.onLayout({ nativeEvent: { layout: { width: 363, height } } }); });
    return { r, stage };
  };
  const drawn = () => mockStage.mock.calls.at(-1)?.[0];
  beforeEach(() => { mockReduceMotion = false; mockStage.mockClear(); });
  afterAll(() => { mockReduceMotion = true; });

  test('the V fits the space it is given, and is told when the account sheet is open', () => {
    mountAt(200);
    expect(drawn()).toMatchObject({ size: 184, still: false, paused: false });
    mountAt(900, { paused: true });
    expect(drawn()).toMatchObject({ size: 312, paused: true });
  });

  test('under Reduce Motion everything is in place at once, and still', () => {
    mockReduceMotion = true;
    mountAt(380);
    expect(drawn().still).toBe(true);
    expect(drawn().clock.value).toBe(require('../../lib/welcomeOpening').CLOCK.done);
  });

  test('the V steps aside when there is no room, leaving the words', () => {
    mountAt(90);
    expect(mockStage).not.toHaveBeenCalled();
  });

  test('a screen reader hears it as Volyume, and it takes no touches', () => {
    expect(mountAt(380).stage.props).toMatchObject({
      pointerEvents: 'none', accessible: true, accessibilityRole: 'image', accessibilityLabel: 'Volyume',
    });
  });
});
