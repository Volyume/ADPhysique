/**
 * F-041 (LOC-870, piece 13): Notification settings and Coaching reminders are
 * built on the shared Settings rows, like their siblings.
 *
 * What this pins, and why:
 *  - every Switch on both screens has a thumb colour that depends on its value:
 *    the primary colour when ON, the muted ink when OFF. The register found the
 *    amber (primary) thumb drawn on an OFF switch, so the switch read as ON.
 *    Checked on the rendered tree, and on the source (no unconditional
 *    `thumbColor={...primary}`),
 *  - no hairline is drawn above a helper line (`borderTopWidth`): a helper line
 *    belongs to the row above it, so it is the row's own `sub`, or a plain note
 *    under the panel,
 *  - no TouchableOpacity, no icon tile, no warning-coloured text: the denied
 *    permission banner is the shared AttentionLine (the words carry the
 *    meaning), and it still opens the system settings,
 *  - the marketing wording agrees with Privacy (email is separate, set there)
 *    and no longer claims "no server involved", which is false for Community
 *    alerts; the weekly-cap and Android-channel sentences stay.
 *
 * Mock surface: the subset of cp10BatchGLane1LiveTheme.test.js that these two
 * screens' import graphs need.
 */
jest.mock('expo-sqlite');
jest.mock('expo-secure-store');
jest.mock('expo-crypto');
jest.mock('expo-application');
jest.mock('expo-constants');
jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
  selectionAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
}));
jest.mock('@supabase/supabase-js', () => ({
  createClient: jest.fn(() => ({
    auth: {
      getSession: jest.fn(() => Promise.resolve({ data: { session: null }, error: null })),
      onAuthStateChange: jest.fn(() => ({ data: { subscription: { unsubscribe: () => {} } } })),
    },
    from: jest.fn(() => ({
      select: jest.fn().mockReturnThis(),
      eq: jest.fn().mockReturnThis(),
      order: jest.fn().mockReturnThis(),
      then: (res) => Promise.resolve({ data: [], error: null }).then(res),
    })),
    channel: jest.fn(() => ({ on: jest.fn().mockReturnThis(), subscribe: jest.fn() })),
    rpc: jest.fn(() => Promise.resolve({ data: null, error: null })),
  })),
}));
jest.mock('expo-notifications', () => ({
  setNotificationHandler: jest.fn(),
  scheduleNotificationAsync: jest.fn(() => Promise.resolve('id')),
  cancelScheduledNotificationAsync: jest.fn(() => Promise.resolve()),
  getAllScheduledNotificationsAsync: jest.fn(() => Promise.resolve([])),
  getPermissionsAsync: jest.fn(() => Promise.resolve({ status: 'granted' })),
  requestPermissionsAsync: jest.fn(() => Promise.resolve({ status: 'granted' })),
  addNotificationResponseReceivedListener: jest.fn(() => ({ remove: () => {} })),
  addNotificationReceivedListener: jest.fn(() => ({ remove: () => {} })),
  AndroidImportance: { MAX: 5, HIGH: 4, DEFAULT: 3, LOW: 2, MIN: 1, NONE: 0 },
}));
jest.mock('@sentry/react-native', () => ({
  init: jest.fn(),
  captureException: jest.fn(),
  captureMessage: jest.fn(),
  addBreadcrumb: jest.fn(),
  setUser: jest.fn(),
  setTag: jest.fn(),
  withScope: jest.fn(cb => cb({ setTag: () => {}, setContext: () => {}, setUser: () => {} })),
}));
jest.mock('react-native-svg', () => {
  const React = require('react');
  const mk = (name) => (props) => React.createElement(name, props, props.children);
  return {
    __esModule: true,
    default: mk('Svg'),
    Svg: mk('Svg'),
    Rect: mk('Rect'),
    Path: mk('Path'),
    Line: mk('Line'),
    Circle: mk('Circle'),
    G: mk('G'),
    Text: mk('SvgText'),
    Defs: mk('Defs'),
    LinearGradient: mk('LinearGradient'),
    Stop: mk('Stop'),
  };
});
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({
    navigate: jest.fn(), goBack: jest.fn(), replace: jest.fn(),
    addListener: () => () => {}, setOptions: jest.fn(), dispatch: jest.fn(),
    getParent: () => ({ addListener: () => () => {} }),
  }),
  useRoute: () => ({ params: {} }),
  useFocusEffect: (cb) => { require('react').useEffect(() => cb(), []); },
  useIsFocused: () => true,
  useScrollToTop: jest.fn(),
  NavigationContainer: ({ children }) => children,
  StackActions: { popToTop: jest.fn(), replace: jest.fn(), push: jest.fn() },
  CommonActions: { navigate: jest.fn(), reset: jest.fn() },
}));
jest.mock('../../components/Toast', () => {
  const React = require('react');
  return {
    useToast: () => ({ show: jest.fn(), hide: jest.fn() }),
    ToastProvider: ({ children }) => children,
    default: props => React.createElement('Toast', props),
  };
});

import '../../__tests__/helpers/lightAppearance';
import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { Switch } from 'react-native';
import fs from 'fs';
import path from 'path';
import AsyncStorage from '@react-native-async-storage/async-storage';
import useAppStore from '../../store/useAppStore';
import { resolveTheme } from '../../styles/theme';
import { preloadModuleGraph, assertPreloaded } from '../../__tests__/mountGuards';

// LOC-1093: load the Reminders screen and the modules they require lazily here, while
// Jest collects the file, not inside the first mounting test's 5 s budget (17.9 s
// measured on a cold transform cache). After every mock above
// (src/__tests__/mountGuards.js).
preloadModuleGraph(require.resolve('../NotificationSettingsScreen'));

// Loaded once here, not inside the first test: the cold first load of this screen's module graph is the slow part and
// is not what the test measures (the house preload rule, src/__tests__/screenMountHarness.js).
const RemindersScreen = require('../NotificationSettingsScreen').default;

const read = (name) => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');
// LOC-1027 (F-039): one Reminders screen; the Coaching reminders screen it used to be read beside is part of it.
const SCREENS = ['NotificationSettingsScreen.js'];

function makeNav() {
  const nav = {
    navigate: jest.fn(), goBack: jest.fn(), replace: jest.fn(), push: jest.fn(),
    pop: jest.fn(), popToTop: jest.fn(), reset: jest.fn(), setOptions: jest.fn(),
    setParams: jest.fn(), dispatch: jest.fn(),
    addListener: jest.fn(() => () => {}), removeListener: jest.fn(),
    canGoBack: jest.fn(() => true), isFocused: jest.fn(() => true),
    getState: jest.fn(() => ({ routes: [], index: 0 })),
  };
  nav.getParent = jest.fn(() => nav);
  return nav;
}

async function mount(Screen) {
  let tree;
  await act(async () => {
    tree = TestRenderer.create(React.createElement(Screen, { navigation: makeNav(), route: { params: {}, name: 'Test' } }));
    for (let i = 0; i < 15; i++) await Promise.resolve();
    await new Promise((r) => setImmediate(r));
    for (let i = 0; i < 10; i++) await Promise.resolve();
  });
  return tree;
}

describe.each(SCREENS)('F-041 %s: shared settings rows', (file) => {
  const src = read(file);

  test('every Switch has a thumb that depends on its value (source)', () => {
    const switches = src.match(/<Switch[\s\S]*?\/>/g) || [];
    expect(switches.length).toBeGreaterThan(0);
    for (const s of switches) {
      expect(s).toMatch(/thumbColor=\{value \? t\.colors\.primary : t\.colors\.textMuted\}/);
    }
    // Nothing hands a Switch an unconditional primary thumb.
    expect(src).not.toMatch(/thumbColor=\{t\.colors\.primary\}/);
  });

  test('no divider above a helper line, no TouchableOpacity, no icon tile, no warning text', () => {
    expect(src).not.toMatch(/borderTopWidth/);
    expect(src).not.toMatch(/helperRow|helperBlock/);
    expect(src).not.toMatch(/TouchableOpacity/);
    expect(src).not.toMatch(/toggleIconWrap|iconWrap/);
    expect(src).not.toMatch(/colors\.warning/);
  });

  test('the denied-permission banner is the shared attention line and still opens Settings', () => {
    // RE-PINNED (spacing pass, lead ruling 2026-12-23): the line is drawn as a panel on this page.
    expect(src).toMatch(/<AttentionLine panel actionLabel="Open Settings" onAction=\{\(\) => Linking\.openSettings\(\)\}>/);
  });

  test('the page is the shared Settings page', () => {
    expect(src).toMatch(/<SettingsPage title="Reminders"/);
  });
});

// LOC-1115: unmount every tree when its test ends, so a mounted tree cannot slow the tests after it.
require('../../__tests__/helpers/autoUnmount').installAutoUnmount();

describe('F-041 rendered switches: ON is primary, OFF is the muted ink, never amber', () => {
  const colors = resolveTheme({ appearance: 'light' }).colors;

  test.each([
    ['NotificationSettingsScreen', '../NotificationSettingsScreen'],
  ])('%s', async (_name) => {
    useAppStore.setState({
      user: { id: 'u-1', email: 't@e.com', isLocal: false },
      session: { user: { id: 'u-1' } },
      tier: 'pro',
      firstRunComplete: true,
    });
    // Some reminders saved off, so both thumb branches are drawn on both screens.
    await AsyncStorage.setItem('@volyume_notification_prefs', JSON.stringify({
      morningEnabled: false,
      checkinEnabled: false,
      missedCheckinEnabled: false,
      activationNudgeEnabled: false,
    }));
    assertPreloaded(RemindersScreen, _name);
    const tree = await mount(RemindersScreen);
    const switches = tree.root.findAllByType(Switch);
    expect(switches.length).toBeGreaterThan(2);
    const seen = new Set();
    for (const sw of switches) {
      const { value, thumbColor } = sw.props;
      seen.add(!!value);
      // RE-PINNED 19 Dec 2026 (light audit round 2, U-004): the kit Switch draws the OFF knob white on the darker OFF track (the muted ink knob was lost on it); ON stays primary.
      expect(thumbColor).toBe(value ? colors.primary : colors.onPrimary);
    }
    // The saved state has switches on and off, so both branches were checked.
    expect(seen.has(true)).toBe(true);
    expect(seen.has(false)).toBe(true);
    await act(async () => { tree.unmount(); });
  });
});

describe('F-041 marketing wording agrees with Privacy', () => {
  const src = read('NotificationSettingsScreen.js');

  test('the header line says what is true and where email lives', () => {
    expect(src).toMatch(/Volyume never sends marketing notifications\. Email is separate and set under Privacy and legal\./);
    expect(src).not.toMatch(/local notifications only/);
  });

  test('the bottom note no longer claims no server is involved, and keeps the cap and channel sentences', () => {
    expect(src).not.toMatch(/no server involved/);
    expect(src).toMatch(/Community alerts are sent when something happens\./);
    expect(src).toMatch(/Volyume also caps how many nudges it sends in a week, so an expected one can occasionally be skipped\./);
    expect(src).toMatch(/Your device groups these into notification channels you can tune in system settings\./);
  });

  test('no em dash in the screen copy', () => {
    expect(src).not.toMatch(/—/);
  });
});
