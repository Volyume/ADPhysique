/**
 * CP-10 batch G, lane 1 (docs/ux-world-class-audit-2026-07-09/
 * CP-10-restart-free-theming-plan.md; docs/TASKBOARD.md "ACTIVE - CP-10
 * theming batch G"): pins the "restart-free -- flips live on the SAME
 * mounted instance, no remount" contract for the lane's 16 converted
 * screens, following the exact pattern of cp10BatchGLane2LiveTheme.test.js.
 *
 * Not exhaustive over all 16 screens (mounting every billing/ED-safety
 * surface with its full native-module and IAP mock surface would dwarf this
 * file for no extra signal); this mounts five representative screens in
 * their synchronous state -- CascadeGateScreen, SubscriptionScreen,
 * NutritionEducationScreen, CoachHeldHistoryScreen and
 * CoachingRemindersScreen -- and asserts the root chrome's flattened
 * backgroundColor tracks an accessibility.theme flip through the REAL
 * store, with the tree never unmounted between reads (the restart-free
 * contract). The remaining converted screens (FreeStarterScreen,
 * ProGoalSetupScreen, ProOnboardingScreen, ProSetupCompleteScreen,
 * ProUpgradeScreen, Article9ConsentScreen, NotificationSettingsScreen,
 * SettingsDietaryScreen, BodyMetricsScreen, ProgressPhotosScreen) are
 * source-guarded: every converted screen must import useTheme, call it,
 * and define a matching buildLiveStyles(t) (or, for SettingsDietaryScreen,
 * be confirmed as a no-op wrapper around the already-live SettingsPage).
 * C3 (D71), 2026-07-11: PaywallScreen was dropped from this list when the
 * orphaned screen was deleted; its live-theme wiring intent is retired with
 * the file, ProUpgradeScreen (which absorbed its excerpt card) stays guarded.
 *
 * Mock surface: the same subset of src/__tests__/screen-mount.test.js's
 * established mocks the five mounted screens' import graphs need, plus the
 * billing modules (lib/payments/cascade, catalogue, restore) left REAL --
 * they are pure/idempotent read helpers here (stageOf/daysRemaining/skuFor
 * are synchronous, no network at mount) -- so this test never re-implements
 * or forks billing behaviour, only stubs the native IAP bridge
 * (playBilling) and the store price hook.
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

// EngineLog (CoachHeldHistoryScreen's child) hits lib/database for its own
// adaptation-event read; its data shape is irrelevant to this batch's
// colour-only contract, so it is stubbed to a bare node, matching the
// existing CoachHeldHistoryScreen.failClosed.test.js precedent.
jest.mock('../../components/EngineLog', () => () => null);

// CascadeGateScreen / SubscriptionScreen: usePlayPrices resolves the store
// price hook; PLAY-002 (no hardcoded fallback) means null is the correct
// "not loaded yet" stub, same as cp10BatchGLane2LiveTheme.test.js's
// WelcomeScreen mock.
jest.mock('../../lib/payments/usePlayPrices', () => ({
  usePlayPrices: () => () => null,
}));

// The native IAP bridge itself (never invoked by a mount, only by a button
// press this test never fires) is stubbed so importing it can't reach the
// real react-native-iap native module in the test env.
jest.mock('../../lib/payments/playBilling', () => ({
  purchasePackage: jest.fn(async () => ({ transactionId: 'txn_test' })),
}));

import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { StyleSheet } from 'react-native';
import fs from 'fs';
import path from 'path';
import useAppStore from '../../store/useAppStore';
import * as theme from '../../styles/theme';

const readScreen = (name) => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');

function setTheme(themeName) {
  act(() => {
    useAppStore.setState({
      accessibility: {
        ...useAppStore.getState().accessibility,
        theme: themeName,
        higherContrast: false,
        colorBlindSafe: false,
        largerText: false,
      },
    });
  });
}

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

async function mount(Screen, props = {}) {
  let tree;
  await act(async () => {
    tree = TestRenderer.create(
      React.createElement(Screen, {
        navigation: makeNav(),
        route: { params: {}, name: 'Test' },
        ...props,
      }),
    );
    // Flush microtasks + one macrotask so mount-time async effects settle.
    for (let i = 0; i < 15; i++) await Promise.resolve();
    await new Promise(r => setImmediate(r));
    for (let i = 0; i < 10; i++) await Promise.resolve();
  });
  return tree;
}

// The screen's root chrome: the outermost node whose flattened style
// resolves a backgroundColor (styles.safe + live.safe, in every one of
// these five screens). Matched on the style rather than a specific tag so
// the same helper works for every screen in the sample.
function findSafe(tree) {
  const nodes = tree.root.findAll(
    (n) => n.props.style
      && StyleSheet.flatten(n.props.style).backgroundColor !== undefined,
  );
  expect(nodes.length).toBeGreaterThan(0);
  return nodes[0];
}

function bg(node) {
  return StyleSheet.flatten(node.props.style).backgroundColor;
}

const DARK_BG = theme.resolveTheme({ theme: 'dark' }).colors.background;
const LIGHT_BG = theme.resolveTheme({ theme: 'light' }).colors.background;

const PRO_STATE = {
  user: { id: 'u-pro', email: 't@e.com', isLocal: false },
  session: { user: { id: 'u-pro' } },
  tier: 'pro',
  billingPeriod: 'monthly',
  firstRunComplete: true,
  userProfile: {
    firstName: 'Test', goal: 'lean_gain', trainingFocus: 'hypertrophy', units: 'metric',
    trialState: 'complete_trial_active',
  },
};

// Flag on (owner ruling D1): the redesign resolves ONE light palette, so a
// theme choice no longer changes the chrome. The same-instance, no-remount
// contract still holds: flipping the saved choice with the tree mounted leaves
// the safe-area background on the light value (it neither flips nor breaks).
async function expectSafeAreaFlips(Screen, props = {}) {
  expect(DARK_BG).toBe(LIGHT_BG);
  setTheme('dark');
  useAppStore.setState(PRO_STATE);
  const tree = await mount(Screen, props);
  const darkChoiceBg = bg(findSafe(tree));
  expect(darkChoiceBg).toBe(LIGHT_BG);

  // Flip the SAME store with the tree still mounted -- restart-free.
  setTheme('light');
  const lightChoiceBg = bg(findSafe(tree));
  expect(lightChoiceBg).toBe(darkChoiceBg);
  expect(lightChoiceBg).toBe(LIGHT_BG);
  await act(async () => { tree.unmount(); });
}

const { preloadModuleGraph } = require('../../__tests__/mountGuards');
preloadModuleGraph(require.resolve('../CascadeGateScreen'));
preloadModuleGraph(require.resolve('../SubscriptionScreen'));
preloadModuleGraph(require.resolve('../NutritionEducationScreen'));
preloadModuleGraph(require.resolve('../CoachHeldHistoryScreen'));
preloadModuleGraph(require.resolve('../NotificationSettingsScreen')); // RE-POINTED (LOC-1095 combine): LOC-1027 retired CoachingRemindersScreen; this suite mounts NotificationSettingsScreen

describe('CP-10 batch G lane 1: flag on, one light palette, a theme choice does not change the chrome (same instance, no remount)', () => {
  test('CascadeGateScreen: safe-area background stays the one light palette when the theme choice flips on the same instance', async () => {
    const Screen = require('../CascadeGateScreen').default;
    await expectSafeAreaFlips(Screen, {
      route: { params: { variant: 'day14' }, name: 'CascadeGate' },
    });
  });

  test('SubscriptionScreen: safe-area background stays the one light palette when the theme choice flips on the same instance', async () => {
    const Screen = require('../SubscriptionScreen').default;
    await expectSafeAreaFlips(Screen);
  });

  test('NutritionEducationScreen: safe-area background stays the one light palette when the theme choice flips on the same instance', async () => {
    const Screen = require('../NutritionEducationScreen').default;
    await expectSafeAreaFlips(Screen);
  });

  test('CoachHeldHistoryScreen: safe-area background stays the one light palette when the theme choice flips on the same instance', async () => {
    const Screen = require('../CoachHeldHistoryScreen').default;
    await expectSafeAreaFlips(Screen);
  });

  test('NotificationSettingsScreen (the Reminders screen): safe-area background stays the one light palette when the theme choice flips on the same instance', async () => {
    const Screen = require('../NotificationSettingsScreen').default;
    await expectSafeAreaFlips(Screen);
  });
});

// Source-guard convention (matching cp10BatchGLane2LiveTheme.test.js's own
// generalising-sample rationale): the remaining 11 lane-1 screens are not
// mounted here (billing/IAP + native-module mock surface for
// ProOnboardingScreen/ProgressPhotosScreen/BodyMetricsScreen would dwarf
// this file for no extra signal over the five above, which already pin the
// mechanism). Each must still carry the live-theme wiring: the useTheme
// import, at least one useTheme() call, and a matching buildLiveStyles(t)
// definition.
describe('CP-10 batch G lane 1: remaining screens carry the live-theme wiring', () => {
  test.each([
    // FreeStarterScreen.js deleted (D137, fully free product): the
    // free-onboarding quiz no longer exists, so it is removed from this
    // enumeration rather than asserted against a missing file.
    'ProGoalSetupScreen.js',
    'ProOnboardingScreen.js',
    'ProSetupCompleteScreen.js',
    'ProUpgradeScreen.js',
    'Article9ConsentScreen.js',
    'BodyMetricsScreen.js',
    'ProgressPhotosScreen.js',
  ])('%s imports useTheme, calls it, and defines the one buildStyles(t)', (file) => {
    const source = readScreen(file);
    expect(source).toMatch(/import useTheme from '\.\.\/hooks\/useTheme';/);
    expect(source).toMatch(/const t = useTheme\(\);/);
    expect(source).toMatch(/function buildStyles\(t[,)]/);
    expect(source).not.toMatch(/buildLiveStyles/);
  });

  // LOC-870 F-041: NotificationSettingsScreen left the list above. It is now
  // built on the shared Settings page, rows and panel, which read the live theme
  // themselves, so it has no frozen style block to mirror and no buildLiveStyles
  // (the same reason SettingsDietaryScreen below carries none). The wiring this
  // list pinned is pinned here in the form that now applies: it hosts a
  // SettingsPage, takes its panel from useSettingsStyles(), and draws no static
  // colour from the theme module.
  test('NotificationSettingsScreen.js is a live-themed SettingsPage with no static colour island', () => {
    const source = readScreen('NotificationSettingsScreen.js');
    expect(source).toMatch(/import \{[^}]*SettingsPage[^}]*useSettingsStyles[^}]*\} from '\.\.\/components\/SettingsPrimitives';/);
    expect(source).toMatch(/const live = useSettingsStyles\(\);/);
    // LOC-865 (F-282): the page also takes the `scrollRef` the Diary's "Set up reminders" door scrolls with.
    expect(source).toMatch(/<SettingsPage title="Reminders"[^>]*>/);
    expect(source).toMatch(/import useTheme from '\.\.\/hooks\/useTheme';/);
    expect(source).toMatch(/const t = useTheme\(\);/);
    expect(source).not.toMatch(/import \{[^}]*\b(colors|fontSize|type)\b[^}]*\} from '\.\.\/styles\/theme';/);
  });

  test('SettingsDietaryScreen.js stays a no-op wrapper around the already-live SettingsPage', () => {
    // CP-10 batch G lane 1: this screen carries no styles of its own -- it
    // delegates entirely to SettingsPage (already live-themed in an earlier
    // stage) and DietaryPreferencesEditor (out of this batch's scope), so
    // there is nothing here to unfreeze.
    const source = readScreen('SettingsDietaryScreen.js');
    expect(source).toMatch(/import \{ SettingsPage \} from '\.\.\/components\/SettingsPrimitives';/);
    expect(source).toMatch(/<SettingsPage title="Dietary needs">/);
    expect(source).not.toMatch(/StyleSheet\.create/);
  });
});

// Usability round one (R1-6): the five "Show more" bare text links on Nutrition basics are one chevron NavRow each, the
// pattern Recovery's "Show all muscles" uses. Closed shows the first note only and the row's spoken state is collapsed; a
// tap opens the rest of that section (every word kept) and the state reads expanded.
describe('NutritionEducationScreen disclosure rows (R1-6)', () => {
  const { Text: RNText } = require('react-native');
  const rows = (tree) => tree.root.findAll((n) => typeof n.type === 'string' && typeof n.props.onPress === 'function'
    && typeof n.props.accessibilityLabel === 'string' && /^Show (more|less) of /.test(n.props.accessibilityLabel) && n.props.accessibilityState);
  const allText = (tree) => tree.root.findAllByType(RNText).map((n) => [].concat(n.props.children).join('')).join('\n');

  test('every section has one chevron row, collapsed at first, and no bare "Show more" link remains', async () => {
    const Screen = require('../NutritionEducationScreen').default;
    const tree = await mount(Screen);
    const r = rows(tree);
    expect(r).toHaveLength(6);
    r.forEach((n) => expect(n.props.accessibilityState).toEqual(expect.objectContaining({ expanded: false })));
    const src = fs.readFileSync(path.join(__dirname, '..', 'NutritionEducationScreen.js'), 'utf8');
    expect(src).not.toMatch(/<DisclosedText/);
    expect(src).toMatch(/<NavRow/);
    await act(async () => { tree.unmount(); });
  });

  test('a tap opens that section only, keeps every word, and the state reads expanded then collapsed again', async () => {
    const Screen = require('../NutritionEducationScreen').default;
    const tree = await mount(Screen);
    expect(allText(tree)).not.toContain('Hormones, vitamins, joint health.');
    const second = rows(tree)[1];
    expect(second.props.accessibilityLabel).toMatch(/The three macros/);
    await act(async () => { second.props.onPress(); });
    expect(allText(tree)).toContain("Hormones, vitamins, joint health. Keep above a minimum. Don't go ultra-low.");
    const opened = rows(tree)[1];
    expect(opened.props.accessibilityLabel).toMatch(/^Show less of The three macros/);
    expect(opened.props.accessibilityState).toEqual(expect.objectContaining({ expanded: true }));
    expect(rows(tree)[0].props.accessibilityState).toEqual(expect.objectContaining({ expanded: false }));
    await act(async () => { opened.props.onPress(); });
    expect(allText(tree)).not.toContain('Hormones, vitamins, joint health.');
    await act(async () => { tree.unmount(); });
  });

  // Usability round two (X10-004): the closed teaser is whole sentences, never an ellipsis cut.
  test('the closed teaser of every section ends at the end of a sentence (or the lead-in colon), with no ellipsis', async () => {
    const Screen = require('../NutritionEducationScreen').default;
    const tree = await mount(Screen);
    const text = allText(tree);
    expect(text).not.toContain('\u2026');
    expect(text).not.toContain('...');
    expect(text).toContain('Your body burns energy every day just existing, plus more on top for training and movement.');
    expect(text).not.toContain('That total');
    const { leadingSentences } = require('../NutritionEducationScreen');
    expect(leadingSentences('One long first sentence that is far over the limit. Two.', 10)).toBe('One long first sentence that is far over the limit.');
    expect(leadingSentences('Short one. Short two. Short three.', 24)).toBe('Short one. Short two.');
    await act(async () => { tree.unmount(); });
  });
});
