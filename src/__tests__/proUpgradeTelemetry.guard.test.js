/**
 * C2 (2026-07-11) upgrade-funnel telemetry. The upgrade screen, ProGate and
 * the store billing code are all deleted (the app is completely free); what
 * remains pins the telemetry allow-list and that no live surface navigates to
 * the removed route.
 */
const fs = require('fs');
const path = require('path');

const read = (rel) => fs.readFileSync(path.resolve(__dirname, '..', rel), 'utf8');

describe('C2: ProUpgrade funnel telemetry', () => {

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
