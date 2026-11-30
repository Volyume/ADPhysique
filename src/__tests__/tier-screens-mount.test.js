/**
 * Mount-safety smoke tests for the Move #5 tier screens:
 *   CascadeGateScreen, SubscriptionScreen, TierComparisonStrip.
 *
 * Asserts each can be imported and instantiated via React's renderer
 * without throwing. Deeper interaction tests live alongside the
 * cascade logic in payments.cascade.test.js; this file just guards
 * against import-time / render-time regressions.
 */

import React from 'react';
import { create, act } from 'react-test-renderer';

jest.mock('@expo/vector-icons', () => ({
  Ionicons: 'Ionicons',
}));

// SubscriptionScreen → CancelReasonSheet → lib/haptics → expo-haptics, which
// can't construct its native EventEmitter in the bare test env. Mock it as the
// other mount suites do (screen-mount.test.js).
jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
  selectionAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
}));

jest.mock('expo-application', () => ({
  nativeApplicationVersion: '1.2.0',
}));

jest.mock('react-native-safe-area-context', () => {
  const React = require('react');
  return {
    SafeAreaView: ({ children, ...p }) => React.createElement('SafeAreaView', p, children),
    useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  };
});

jest.mock('../lib/payments/cascade', () => ({
  startCascade: jest.fn(async () => ({ ok: true })),
  payAt: jest.fn(async () => ({ ok: true })),
  skipToFree: jest.fn(async () => ({ ok: true })),
  skipToPro: jest.fn(async () => ({ ok: true })),
  stageOf: () => 'complete_trial',
  canStillTrial: () => true,
  daysRemaining: () => 7,
}));

jest.mock('../lib/payments/playBilling', () => ({
  purchasePackage: jest.fn(async () => ({ transactionId: 'txn_test', sku: 'pro_monthly' })),
  // usePlayPrices reads these; return empty so the screens render their
  // price-free loading state (PLAY-002: no hardcoded fallback).
  ensureDisplayPrices: jest.fn(async () => ({})),
  getDisplayPrices: jest.fn(() => ({})),
}));

jest.mock('../lib/payments/restore', () => ({
  restorePurchases: jest.fn(async () => ({ ok: true, tier: null, alreadyCurrent: false })),
}));

jest.mock('../lib/engineTelemetry', () => ({
  track: jest.fn(async () => null),
}));

jest.mock('../lib/errorLog', () => ({
  logError: jest.fn(),
  logWarn: jest.fn(),
  logInfo: jest.fn(),
}));

jest.mock('../store/useAppStore', () => {
  const fn = (selector) => selector({
    userProfile: {
      trialState: 'complete_trial_active',
      lockedInPriceTier: 'open_beta',
      completeTrialEndsAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
    },
  });
  fn.getState = () => ({
    userProfile: {
      trialState: 'complete_trial_active',
      lockedInPriceTier: 'open_beta',
    },
  });
  return { __esModule: true, default: fn };
});

const noopNav = {
  navigate: jest.fn(),
  goBack: jest.fn(),
  canGoBack: () => true,
  replace: jest.fn(),
};

async function mount(Component, props = {}) {
  let renderer;
  await act(async () => {
    renderer = create(React.createElement(Component, props));
  });
  return renderer;
}

// Every screen mounted below is loaded here, once, at file scope, after the
// hoisted jest.mock calls, not by the test that mounts it: a screen's first
// require transforms and evaluates its whole import graph, which on a cold Jest
// cache (7.8 s for CascadeGateScreen) is charged to that test's limit and then
// cascades into the tests after it (LOC-837).
const CascadeGateScreen = require('../screens/CascadeGateScreen').default;
const SubscriptionScreen = require('../screens/SubscriptionScreen').default;

describe('TierComparisonStrip', () => {
  test('renders with default props', async () => {
    const Strip = require('../components/TierComparisonStrip').default;
    const r = await mount(Strip);
    expect(r.toJSON()).toBeTruthy();
  });

  test('renders with founders pricing window', async () => {
    const Strip = require('../components/TierComparisonStrip').default;
    const r = await mount(Strip, { pricingWindow: 'founders', highlighted: 'pro' });
    expect(r.toJSON()).toBeTruthy();
  });
});

describe('CascadeGateScreen mount', () => {
  test('day21 variant (2-tier gate) renders without throwing', async () => {
    const Screen = CascadeGateScreen;
    const r = await mount(Screen, {
      navigation: noopNav,
      route: { params: { variant: 'day21', pricingWindow: 'open_beta' } },
    });
    expect(r.toJSON()).toBeTruthy();
  });

  test('legacy day14 variant still renders (mapped to day21 surface)', async () => {
    const Screen = CascadeGateScreen;
    const r = await mount(Screen, {
      navigation: noopNav,
      route: { params: { variant: 'day14', pricingWindow: 'founders' } },
    });
    expect(r.toJSON()).toBeTruthy();
  });

  test('upgrade variant (go-Pro from free) renders go-Pro copy, not winddown', async () => {
    const Screen = CascadeGateScreen;
    const r = await mount(Screen, {
      navigation: noopNav,
      route: { params: { variant: 'upgrade' } },
    });
    const tree = JSON.stringify(r.toJSON());
    expect(tree).toContain('Go Pro');
    expect(tree).not.toContain('winding down');
  });

  test('payment_failure variant renders without throwing', async () => {
    const Screen = CascadeGateScreen;
    const r = await mount(Screen, {
      navigation: noopNav,
      route: { params: { variant: 'payment_failure' } },
    });
    expect(r.toJSON()).toBeTruthy();
  });

  test('unknown variant renders the error fallback without throwing', async () => {
    const Screen = CascadeGateScreen;
    const r = await mount(Screen, {
      navigation: noopNav,
      route: { params: { variant: 'made_up' } },
    });
    expect(r.toJSON()).toBeTruthy();
  });
});

describe('SubscriptionScreen mount', () => {
  test('renders for a complete_trial_active user', async () => {
    const Screen = SubscriptionScreen;
    const r = await mount(Screen, { navigation: noopNav });
    expect(r.toJSON()).toBeTruthy();
  });
});

// DifferentialBadge mount cases removed: src/components/DifferentialBadge.js
// was deleted (founder decision, fully-free product -- the component pitched
// Pro's food-data differential against a free reader, which no longer
// exists as a distinct tier).

// C3 (D71), 2026-07-11: the three PaywallScreen mount cases were removed with
// the screen itself. PaywallScreen was an orphaned duplicate upgrade surface
// (zero navigation call sites); its two unique capabilities (the Play-review
// excerpt card and inline restore) were ported onto ProUpgradeScreen and the
// file deleted. ProUpgrade's own render/telemetry contract is source-guarded
// by proUpgradeTelemetry.guard.test.js.
