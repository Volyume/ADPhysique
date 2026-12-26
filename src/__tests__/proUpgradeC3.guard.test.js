/**
 * C3 / D71 (2026-07-11): the orphaned PaywallScreen was deleted. The other
 * upgrade screen it was folded into (ProUpgradeScreen) was itself deleted on the founder's instruction, 26 Dec 2026.
 * This guard keeps PaywallScreen from returning.
 */
const fs = require('fs');
const path = require('path');

const NAV = fs.readFileSync(path.resolve(__dirname, '..', 'navigation/RootNavigator.js'), 'utf8');

describe('C3: the orphaned PaywallScreen stays deleted', () => {
  test('PaywallScreen no longer exists: no file, no registration, no lazy import', () => {
    const file = path.resolve(__dirname, '..', 'screens/PaywallScreen.js');
    expect(fs.existsSync(file)).toBe(false);
    expect(NAV).not.toMatch(/require\('\.\.\/screens\/PaywallScreen'\)/);
    expect(NAV).not.toMatch(/name="Paywall"/);
    expect(NAV).not.toMatch(/component=\{PaywallScreen\}/);
  });
});
