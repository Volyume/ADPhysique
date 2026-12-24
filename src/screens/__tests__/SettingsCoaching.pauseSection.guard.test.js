/**
 * Train's "Ill or on holiday" (lib/weekIsDifferent.js) opens Coaching settings on its "Pause coaching" row, and Back
 * returns to Train. Seen on the emulator 2026-12-24: it used to land at the top, two scrolls from the switch, with
 * "Calmer coaching" in view instead, and Back went to Coach. Opened any other way the screen is as it was.
 */
const fs = require('fs');
const path = require('path');

const read = (name) => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');
const SETTINGS = read('SettingsCoachingScreen.js');
const PLANS = read('PlansScreen.js');

describe('Coaching settings opened on the pause row', () => {
  test('Train hands over the whole target, its params included', () => {
    expect(PLANS).toContain('navigateCrossTab(navigation, target.tab, target.screen, target.params)');
  });

  test('the screen scrolls only when asked for the row, once both places are known', () => {
    expect(SETTINGS).toMatch(/const wantedSection = route\?\.params\?\.section;/);
    expect(SETTINGS).toMatch(/if \(wantedSection !== 'pause' \|\| placeY\.panel == null \|\| placeY\.pause == null\) return undefined;/);
    expect(SETTINGS).toContain('setTimeout(go, 300)');
    expect(SETTINGS).toContain('<SettingsPage title="Coaching" scrollRef={scrollRef}>');
    expect(SETTINGS).toMatch(/onLayout=\{markPlace\('panel'\)\}/);
    expect(SETTINGS).toMatch(/<View onLayout=\{markPlace\('pause'\)\}>\s*<SettingRow\s*icon="pause"/);
  });

  test('Back goes to the tab it was opened from', () => {
    expect(SETTINGS).toContain('useReturnToTab(navigation, route);');
  });
});
