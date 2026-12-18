/**
 * VR-09 (docs audit 2026-07-09/2026-07-12): the native expo-splash-screen
 * plugin used #000000 while the Expo app background and the pre-theme React
 * placeholder in App.js used #0D0D0D, despite a comment there claiming they
 * matched. On OLED screens and slow cold starts this produced a visible
 * black-to-charcoal flash at splash dismissal.
 *
 * Fix: all three now share the single #0D0D0D value. This guard pins
 * app.json's root/adaptive-icon/splash backgroundColor keys and App.js's
 * placeholder so a future edit can't silently reintroduce a mismatch.
 * Only the colour values are pinned here -- not the splash image asset or
 * imageWidth, which are out of this task's scope.
 */
import fs from 'fs';
import path from 'path';

const APP_JSON = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'app.json'), 'utf8'));
const APP_JS = fs.readFileSync(path.join(__dirname, '..', '..', 'App.js'), 'utf8');

// Owner order 18 Dec 2026: Graphite dark is the default, so the splash, the app background and the
// pre-theme placeholder are Graphite's background. The adaptive icon's own backing is the icon art
// and stays the old charcoal.
const CHARCOAL = '#1B1B19';
const ICON_BACKING = '#0D0D0D';

describe('Splash and app background colours all match (#1B1B19, no black flash)', () => {
  test('app.json root backgroundColor is the charcoal value', () => {
    expect(APP_JSON.expo.backgroundColor).toBe(CHARCOAL);
  });

  test('app.json android adaptiveIcon backgroundColor keeps the icon backing', () => {
    expect(APP_JSON.expo.android.adaptiveIcon.backgroundColor).toBe(ICON_BACKING);
  });

  test('the expo-splash-screen plugin config (light and dark) uses the charcoal value, not black', () => {
    const splashPlugin = APP_JSON.expo.plugins.find(
      p => Array.isArray(p) && p[0] === 'expo-splash-screen',
    );
    expect(splashPlugin).toBeTruthy();
    const [, config] = splashPlugin;
    expect(config.backgroundColor).toBe(CHARCOAL);
    expect(config.dark.backgroundColor).toBe(CHARCOAL);
    // The old mismatched value must not remain anywhere in the plugin config.
    expect(JSON.stringify(config)).not.toMatch(/#000000/i);
  });

  test('App.js pre-theme placeholder background uses the same charcoal value', () => {
    expect(APP_JS).toMatch(/backgroundColor: '#1B1B19' \}\} \/>/);
  });
});
