/**
 * D148 (founder, 2026-09-04): there is no brand splash inside the app. The
 * native splash covers the boot and hides when the boot gate lifts; every
 * later gate (consent resolver, sign-out re-gate, app lock) holds on a bare
 * background so Welcome or Today simply appears. This replaces the UI-14
 * guard on the old animated wordmark's width, which no longer exists.
 */
const fs = require('fs');
const path = require('path');

const NAV = fs.readFileSync(path.join(__dirname, '..', 'RootNavigator.js'), 'utf8');

describe('RootNavigator SplashScreen is a bare hold, not a second brand moment', () => {
  // F-020 (LOC-870) changed what the hold may show: a bare background for the
  // first two seconds, then the words "Setting things up..." with a system
  // spinner (rootNavigatorSplashWait.test.js proves the timing). It is still
  // not a brand moment: no image, no animation, no wordmark. The old pin
  // matched the one-line body `return <View style={splashStyles.container} />;`,
  // which is now the first-two-seconds render; the no-Image/Animated rule stays.
  test('the in-app splash renders the background, and after the wait only words and a spinner', () => {
    const fnStart = NAV.indexOf('function SplashScreen()');
    const fnEnd = NAV.indexOf('// SigningInSplash removed', fnStart);
    expect(fnStart).toBeGreaterThan(-1);
    const fnBody = NAV.slice(fnStart, fnEnd);
    expect(fnBody).toMatch(/<View style=\{splashStyles\.container\}>/);
    expect(fnBody).toMatch(/const timer = setTimeout\(\(\) => setWaiting\(true\), BOOT_NOTICE_MS\);\s*return \(\) => clearTimeout\(timer\);/);
    expect(NAV).toMatch(/const BOOT_NOTICE_MS = 2000;/);
    expect(fnBody).toContain('Setting things up...');
    expect(fnBody).toContain('<ActivityIndicator');
    expect(fnBody).not.toMatch(/Image|Animated|wordmark|TAGLINE|accent/);
  });

  test('no frozen window-width constant and no wordmark asset remain', () => {
    expect(NAV).not.toMatch(/Dimensions\.get\('window'\)/);
    expect(NAV).not.toMatch(/^const SPLASH_W/m);
    expect(NAV).not.toMatch(/SPLASH_HERO/);
  });

  test('the native splash still hides exactly when the boot gate lifts', () => {
    expect(NAV).toMatch(/const bootGateResolved = splashReady && firstRunChecked && tierChecked && initialAuthResolved;/);
    expect(NAV).toMatch(/require\('expo-splash-screen'\)\.hideAsync\(\)/);
  });
});
