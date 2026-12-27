/**
 * fq6.billing.test.js: what is left of the FQ-6 billing test plan (D96).
 *
 * The app is completely free: no trial, no paywall, nothing to buy. The store
 * and trial modules are deleted, so what is pinned here is that everyone keeps
 * full access, no surface brings the trial back, and an offline failure is
 * still told apart from a server refusal (the sync queue relies on it).
 */
import fs from 'fs';
import path from 'path';
import { isNetworkShapedError } from '../payments/pendingCascade';

const read = (p) => fs.readFileSync(path.join(__dirname, '..', '..', p), 'utf8');
const stripComments = (src) => src
  .replace(/\/\*[\s\S]*?\*\//g, '')
  .replace(/^\s*\/\/.*$/gm, '');

describe('FQ-6.2: no surface does trial maths', () => {
  test('no surface invents its own trial maths (there is no trial)', () => {
    // RELAXED 2026-09-03 (fully-free product). This used to REQUIRE the trial
    // banner on SettingsAccountScreen and YouScreen. There is no trial and no
    // banner to require any more, and those surfaces are being unwound. The
    // invariant that still matters, and the only one this test ever really
    // protected, is the negative: no screen derives a trial end date itself.
    for (const f of ['screens/SettingsAccountScreen.js', 'screens/YouScreen.js', 'screens/HomeScreen.js']) {
      let src;
      try { src = read(f); } catch (_) { continue; } // screen may be gone
      const stripped = stripComments(src);
      expect(stripped).not.toMatch(/proTrialEndsAt[\s\S]{0,80}Date\.now\(\)/);
    }
  });
});

describe('FQ-6.1: nothing starts or retries a trial', () => {
  test('network-shaped failures are retryable; definitive answers are not', () => {
    expect(isNetworkShapedError(new Error('Network request failed'))).toBe(true);
    expect(isNetworkShapedError(new Error('ETIMEDOUT'))).toBe(true);
    expect(isNetworkShapedError(new Error('profile not found'))).toBe(false);
    expect(isNetworkShapedError(new Error('trial already used'))).toBe(false);
  });

  test('consent never starts a trial, and sync retries none', () => {
    const consent = read('screens/Article9ConsentScreen.js');
    expect(consent).not.toMatch(/startCascade/);
    expect(consent).not.toMatch(/queuePendingCascade/);
    expect(read('lib/sync/runner.js')).not.toMatch(/PendingCascade/);
  });

  test('the retry never invents a local entitlement', () => {
    const src = stripComments(read('lib/payments/pendingCascade.js'));
    expect(src).not.toMatch(/setTier|tier\s*[:=]/);
  });
});

describe('FQ-6.4: truthful subscription management', () => {
  test('no surface forges a local Free tier any more', () => {
    for (const f of ['screens/SettingsAccountScreen.js']) {
      let src;
      try { src = stripComments(read(f)); } catch (_) { continue; } // screen may be gone
      expect(src).not.toMatch(/setTier\('free'/);
      expect(src).not.toMatch(/Switch to Free/);
    }
  });
});

describe('fully-free product: everyone has full access', () => {
  test('the override is on', () => {
    const gate = read('lib/proGate.js');
    expect(gate).toMatch(/export const FULL_ACCESS_FOR_ALL = true;/);
    expect(gate).toMatch(/export const PRO_BETA_ACTIVE = FULL_ACCESS_FOR_ALL;/);
  });
});
