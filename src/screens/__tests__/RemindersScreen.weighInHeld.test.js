/**
 * LOC-1027 review: while weigh-in reminders are held back (calmer coaching, an open flag, a positive screening
 * score, or the verdict cannot be read) the Reminders screen states NO weigh-in time, F-143's pin "no time stated
 * that the app will not send". The row stays, so the choice can still be made and is kept; only its value goes.
 * The hold itself is piece 19's and is not decided here: this mocks the shared verdict (safetyState) both ways.
 */
let mockAllowed = false;
jest.mock('../../lib/safetyState', () => ({
  ...jest.requireActual('../../lib/safetyState'),
  weightRemindersAllowedNow: jest.fn(async () => mockAllowed),
}));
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

import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import AsyncStorage from '@react-native-async-storage/async-storage';
import useAppStore from '../../store/useAppStore';

// Loaded once here, not inside the first test: the cold first load of this screen's module graph is the slow part and
// is not what the test measures (the house preload rule, src/__tests__/screenMountHarness.js).
const RemindersScreen = require('../NotificationSettingsScreen').default;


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


const rowOf = (tree, label) => tree.root.findAll((n) => n.props && n.props.accessibilityLabel === label && typeof n.props.onPress === 'function')[0];
const textOf = (tree) => JSON.stringify(tree.toJSON());

describe('the weigh-in time while reminders are held', () => {
  beforeEach(() => {
    useAppStore.setState({ user: { id: 'u-1', email: 't@e.com', isLocal: false }, session: { user: { id: 'u-1' } }, tier: 'pro', firstRunComplete: true });
  });

  test('held: the paused note shows and no weigh-in time is stated; the row is still there to set it', async () => {
    mockAllowed = false;
    await AsyncStorage.setItem('@volyume_notification_prefs', JSON.stringify({ morningEnabled: true, morningHour: 7, morningMinute: 30 }));
    const tree = await mount(RemindersScreen);
    expect(textOf(tree)).toContain('Weigh-in reminders are paused for now');
    const row = rowOf(tree, 'Set morning weight reminder time');
    expect(row).toBeDefined();
    expect(textOf(tree)).not.toMatch(/7\.30 am/);
    await act(async () => { tree.unmount(); });
  });

  test('not held: the same row states the time', async () => {
    mockAllowed = true;
    await AsyncStorage.setItem('@volyume_notification_prefs', JSON.stringify({ morningEnabled: true, morningHour: 7, morningMinute: 30 }));
    const tree = await mount(RemindersScreen);
    expect(textOf(tree)).not.toContain('Weigh-in reminders are paused for now');
    expect(textOf(tree)).toMatch(/7\.30 am/);
    await act(async () => { tree.unmount(); });
  });
});
