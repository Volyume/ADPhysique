/**
 * useThemedStyles.test.js (F-009, LOC-1213)
 *
 * What it pins: the one style layer's cache. A builder runs once per theme
 * object (so a list of rows reads one sheet), a new theme object rebuilds it,
 * two builders never share a result, and the hook feeds the live theme in.
 */
import { themedStyles, useThemedStyles } from '../useThemedStyles';

jest.mock('../useTheme', () => ({ __esModule: true, default: jest.fn(), useTheme: jest.fn() }));
const useTheme = require('../useTheme').default;

describe('themedStyles', () => {
  test('builds once per builder and theme object, and returns the same sheet', () => {
    const build = jest.fn((t) => ({ a: { color: t.colors.primary } }));
    const t1 = { colors: { primary: 'red' } };
    const first = themedStyles(build, t1);
    const second = themedStyles(build, t1);
    expect(first).toBe(second);
    expect(build).toHaveBeenCalledTimes(1);
    expect(first.a.color).toBe('red');
  });

  test('a new theme object rebuilds, so a theme change restyles every reader', () => {
    const build = jest.fn((t) => ({ a: { color: t.colors.primary } }));
    const light = themedStyles(build, { colors: { primary: 'blue' } });
    const dark = themedStyles(build, { colors: { primary: 'amber' } });
    expect(light.a.color).toBe('blue');
    expect(dark.a.color).toBe('amber');
    expect(build).toHaveBeenCalledTimes(2);
  });

  test('two builders on one theme keep their own sheets', () => {
    const t = { colors: { primary: 'red' } };
    const a = themedStyles(() => ({ x: 1 }), t);
    const b = themedStyles(() => ({ x: 2 }), t);
    expect(a.x).toBe(1);
    expect(b.x).toBe(2);
  });
});

describe('useThemedStyles', () => {
  test('reads the live theme and caches on it', () => {
    const t = { colors: { primary: 'green' } };
    useTheme.mockReturnValue(t);
    const build = jest.fn((theme) => ({ a: { color: theme.colors.primary } }));
    expect(useThemedStyles(build).a.color).toBe('green');
    expect(useThemedStyles(build)).toBe(useThemedStyles(build));
    expect(build).toHaveBeenCalledTimes(1);
  });
});
