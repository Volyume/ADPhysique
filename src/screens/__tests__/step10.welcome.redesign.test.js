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
jest.mock('../../components/auth/AuthSheet', () => () => null);
jest.mock('../../store/useAppStore', () => {
  const state = { accessibility: { reduceMotion: true } };
  const useAppStore = (sel) => (sel ? sel(state) : state);
  useAppStore.getState = () => state;
  return { __esModule: true, default: useAppStore };
});

const WelcomeScreen = require('../WelcomeScreen').default;

const mount = () => {
  let r;
  act(() => { r = create(<WelcomeScreen navigation={{ navigate: jest.fn(), canGoBack: () => false }} route={{ params: {} }} />); });
  return r;
};
const texts = (r) => r.root.findAllByType(RNText).map((n) => [].concat(n.props.children).join(''));
const hero = (r) => r.root.findAll((n) => n.props?.accessibilityLabel && /Three screens from the app/.test(n.props.accessibilityLabel));

describe('Welcome', () => {
  test('redesign on: the wordmark once, headline, support, the three new screens, three facts, Get started and Sign in', () => {
    mockRedesign = true;
    const r = mount();
    // F-024 (LOC-877, owner card p3, 11 Dec 2026): Welcome shows the new screens.
    expect(hero(r).filter((n) => typeof n.type === 'string' || n.props.accessibilityRole === 'image').length).toBeGreaterThan(0);
    expect(r.root.findAllByType(require('react-native').Image)).toHaveLength(3);
    expect(r.root.findAllByProps({ accessibilityLabel: 'Volyume' }).filter((n) => typeof n.type !== 'string')).toHaveLength(1);
    const all = texts(r).join(' | ');
    expect(all).toContain('Everything you need to build your physique.');
    expect(all).toContain('Training, nutrition, progress and coaching, connected in one app.');
    expect(all).toContain('Completely free · No ads');
    // F-023 (LOC-877, owner decision 11 Dec 2026): the Welcome line now uses the
    // consent screen's own wording about FILES, so it cannot be read as covering
    // the anonymous measurement numbers the consent says leave the phone.
    expect(all).toContain('Your progress photo and workout video files stay on this phone unless you choose to share or export them.');
    expect(all).toContain("Your coach isn't an AI chatbot. It follows fixed rules.");
    expect(r.root.findAllByProps({ accessibilityLabel: 'Get started' }).length).toBeGreaterThan(0);
    expect(r.root.findAllByProps({ accessibilityLabel: 'Already have an account? Sign in' }).length).toBeGreaterThan(0);
  });

  test('F-024: the retired dark captures and the legacy hero are gone; only Today, Train and Progress show', () => {
    mockRedesign = false;
    const src = fs.readFileSync(path.join(__dirname, '..', 'WelcomeScreen.js'), 'utf8');
    expect(src).not.toMatch(/SHOTS|Animated|LinearGradient|nutrition\.jpg|workout\.jpg/);
    expect(src).toMatch(/assets\/welcome\/today\.jpg/);
    expect(src).toMatch(/assets\/welcome\/train\.jpg/);
    expect(src).toMatch(/assets\/welcome\/progress\.jpg/);
    for (const f of ['today', 'train', 'progress']) expect(fs.existsSync(path.join(__dirname, '..', '..', '..', 'assets', 'welcome', `${f}.jpg`))).toBe(true);
    for (const f of ['nutrition', 'workout']) expect(fs.existsSync(path.join(__dirname, '..', '..', '..', 'assets', 'welcome', `${f}.jpg`))).toBe(false);
  });

  test('F-024: "Sign in" is a quiet tertiary button, so Get started is the one main action', () => {
    mockRedesign = true;
    const src = fs.readFileSync(path.join(__dirname, '..', 'WelcomeScreen.js'), 'utf8');
    expect(src).not.toMatch(/TouchableOpacity|signInLink/);
    expect(src).toMatch(/variant="tertiary"[\s\S]{0,160}Already have an account\? Sign in/);
    expect((src.match(/variant="emphatic"/g) || [])).toHaveLength(1);
  });
});

describe('Welcome copy is written once (round 2)', () => {
  // One FIRST_SCREEN definition, so the owner-approved coach line stays a
  // single occurrence (campaign5.firstUse C5-P34-01 exempts it once).
  const src = fs.readFileSync(path.join(__dirname, '..', 'WelcomeScreen.js'), 'utf8');
  const count = (needle) => src.split(needle).length - 1;
  test.each([
    'Everything you need to build your physique.',
    'Training, nutrition, progress and coaching, connected in one app.',
    'Completely free · No ads',
    'Your progress photo and workout video files stay on this phone unless you choose to share or export them.',
    "Your coach isn't an AI chatbot. It follows fixed rules.",
  ])('"%s" appears once in the source', (sentence) => {
    expect(count(sentence)).toBe(1);
  });
});

// F-023: the Welcome line and the consent screen say the same thing about files.
test('F-023: Welcome never says "photos stay on this phone" without the consent wording about files', () => {
  const welcome = fs.readFileSync(path.join(__dirname, '..', 'WelcomeScreen.js'), 'utf8');
  const consent = fs.readFileSync(path.join(__dirname, '..', 'Article9ConsentScreen.js'), 'utf8');
  expect(welcome).not.toMatch(/progress photos and workout videos stay on this phone/);
  expect(welcome).toMatch(/files stay on this phone unless you choose to share or export them/);
  expect(consent).toMatch(/Progress photo image files stay on this device unless you choose to share or export them/);
});
