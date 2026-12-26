/**
 * C2 (2026-07-11) upgrade-funnel telemetry. The upgrade screen and ProGate
 * were deleted on the founder's instruction, 26 Dec 2026; what remains pins the live playBilling
 * restore event, the telemetry allow-list and that no live surface navigates
 * to the removed route.
 */
const fs = require('fs');
const path = require('path');

const read = (rel) => fs.readFileSync(path.resolve(__dirname, '..', rel), 'utf8');
const BILLING = read('lib/payments/playBilling.js');

describe('C2: ProUpgrade funnel telemetry', () => {

  test('restore result is carried on both store variants, one event per attempt', () => {
    const hits = BILLING.match(/restore_purchases_attempted', \{\s*\n\s*restored: \(purchases\?\.length \?\? 0\) > 0,\s*\n\s*entitlement_count: purchases\?\.length \?\? 0,/g) ?? [];
    expect(hits.length).toBe(2);
    const errHits = BILLING.match(/restore_purchases_attempted', \{ error_code: e\?\.code \?\? 'unknown' \}/g) ?? [];
    expect(errHits.length).toBe(2);
    // The old empty-payload fire-before-fetch shape is gone.
    expect(BILLING).not.toMatch(/restore_purchases_attempted', \{\}\)/);
  });

  test('C2 adds no new event names (allow-list reuse, no server migration)', () => {
    const EVENTS = read('lib/telemetry/events.js');
    for (const name of ['pro_upgrade_viewed', 'pro_upgrade_tapped', 'upgrade_screen_shown']) {
      expect(EVENTS).not.toContain(name);
    }
  });

  test('no LIVE surface navigates to ProUpgrade any more', () => {
    const liveFiles = [
      'screens/BodyMetricsScreen.js',
      'screens/SettingsAccountScreen.js',
      'screens/HomeScreen.js',
      'screens/DiaryScreen.js',
      'screens/YouScreen.js',
    ];
    for (const rel of liveFiles) {
      const src = read(rel);
      expect({ file: rel, hasProUpgradeNav: /navigate\('ProUpgrade'/.test(src) }).toEqual({
        file: rel,
        hasProUpgradeNav: false,
      });
    }
  });

});
