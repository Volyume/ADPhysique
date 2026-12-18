/**
 * For a test file that pins the LIGHT palette (owner order 18 Dec 2026: the redesign has two palettes,
 * Graphite dark by default and light on choice). Use as
 *   jest.mock('../theme', () => require('../../__tests__/helpers/lightThemeMock')(jest.requireActual('../theme')));
 * `resolveTheme` and `applyAccessibility` then take `appearance: 'light'` unless the call gives its own, so
 * every existing light pin keeps pinning the same light table. The dark pins are in graphiteDark.test.js.
 */
module.exports = function lightThemeMock(actual) {
  // The static design colours (`redesignTokens.color`) follow the palette applied at boot: light here.
  actual.applyAccessibility({ appearance: 'light' });
  const withLight = (prefs) => ({ appearance: 'light', ...(prefs || {}) });
  const overrides = {
    resolveTheme: (prefs) => actual.resolveTheme(withLight(prefs)),
    applyAccessibility: (prefs) => actual.applyAccessibility(withLight(prefs)),
  };
  return new Proxy(actual, {
    get(target, key) {
      if (Object.prototype.hasOwnProperty.call(overrides, key)) return overrides[key];
      return target[key];
    },
    has(target, key) { return key in target; },
    ownKeys(target) { return Reflect.ownKeys(target); },
    getOwnPropertyDescriptor(target, key) {
      const d = Reflect.getOwnPropertyDescriptor(target, key);
      return d ? { ...d, configurable: true } : d;
    },
  });
};
