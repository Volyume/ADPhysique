/**
 * CP-10 stage 2 (docs/ux-world-class-audit-2026-07-09/
 * CP-10-restart-free-theming-plan.md, "Stage 2 -- Root chrome"): pins that
 * buildNavTheme / useNavTheme / useStackOptions derive EXACTLY from
 * resolveTheme() -- the same pure function the legacy boot-time
 * applyAccessibility() and the live useTheme() hook already share
 * (src/styles/theme.js, src/hooks/useTheme.js) -- across every
 * accessibility-preference combination, so the NavigationContainer chrome
 * and every Stack.Navigator's header/card colours can never drift from the
 * rest of the app's resolved palette.
 *
 * WHY THIS FILE TESTS src/navigation/navTheme.js DIRECTLY, NOT
 * RootNavigator.js: importing anything from RootNavigator.js pulls in
 * @react-navigation/bottom-tabs and @react-navigation/stack at module
 * scope, which touch native modules this jest config does not mock --
 * confirmed directly (`require('../RootNavigator')` throws "Cannot read
 * properties of undefined (reading 'getConstants')" from
 * @react-navigation/elements' HeaderBackButton). This is the same
 * constraint src/__tests__/appLockGateRouting.guard.test.js's header
 * comment documents ("RootNavigator is not importable under this jest
 * config"), which is exactly why the CP-10 stage 2 nav-theme derivation was
 * pulled into its own module with no such import (see navTheme.js's header
 * comment) -- it is the one piece of root-chrome theming this suite can
 * exercise with real hook execution instead of a source-text guard.
 */
import { create, act } from 'react-test-renderer';
import useAppStore from '../../store/useAppStore';
import { resolveTheme } from '../../styles/theme';
import { buildNavTheme, useNavTheme, useStackOptions } from '../navTheme';

function setTheme(themeName, extra = {}) {
  act(() => {
    useAppStore.setState({
      accessibility: {
        ...useAppStore.getState().accessibility,
        theme: themeName,
        appearance: undefined,
        higherContrast: false,
        colorBlindSafe: false,
        largerText: false,
        ...extra,
      },
    });
  });
}

// Every accessibility-preference combination that can change resolveTheme's
// output, mirroring the CP-10 plan's Stage 2 verification requirement
// ("nav-theme derivation parity with resolveTheme across prefs").
const PREF_COMBOS = [
  { theme: 'dark' },
  { theme: 'light' },
  { theme: 'system' },
  { theme: 'dark', higherContrast: true },
  { theme: 'light', higherContrast: true },
  { theme: 'dark', colorBlindSafe: true },
  { theme: 'light', colorBlindSafe: true },
  { theme: 'dark', largerText: true },
  { theme: 'dark', higherContrast: true, colorBlindSafe: true, largerText: true },
  { theme: 'light', higherContrast: true, colorBlindSafe: true, largerText: true },
];

describe('buildNavTheme: pure parity with resolveTheme across every preference combination', () => {
  test.each(PREF_COMBOS)('%j', (prefs) => {
    const resolved = resolveTheme(prefs);
    const navTheme = buildNavTheme(resolved);
    // Exact field-for-field mapping the CP-10 plan's Stage 2 section
    // documents (section "Stage 2 -- Root chrome" / section 2.2 "Navigation
    // theme"): primary/background/border pass through, card comes from
    // surface, text comes from textPrimary, notification reuses primary.
    expect(navTheme).toEqual({
      dark: resolved.resolvedTheme !== 'light',
      colors: {
        primary: resolved.colors.primary,
        background: resolved.colors.background,
        card: resolved.colors.surface,
        text: resolved.colors.textPrimary,
        border: resolved.colors.border,
        notification: resolved.colors.primary,
      },
    });
  });

  test('flag on: the dark flag follows the appearance only: true by default, false for light, whatever the saved theme, HC, CVD or larger text', () => {
    // Owner order 18 Dec 2026 (supersedes D1): two palettes, dark by default. The old saved theme
    // choice and the accessibility palettes are not read.
    for (const prefs of PREF_COMBOS) {
      expect(buildNavTheme(resolveTheme(prefs)).dark).toBe(true);
      expect(buildNavTheme(resolveTheme({ ...prefs, appearance: 'light' })).dark).toBe(false);
    }
  });

  test('flag off (explicit override): dark flag flips exactly on the light/dark boundary, independent of HC/CVD/largerText', () => {
    const off = (prefs) => resolveTheme({ ...prefs, redesign: false });
    expect(buildNavTheme(off({ theme: 'dark' })).dark).toBe(true);
    expect(buildNavTheme(off({ theme: 'light' })).dark).toBe(false);
    expect(
      buildNavTheme(off({ theme: 'light', higherContrast: true, colorBlindSafe: true })).dark,
    ).toBe(false);
  });
});

describe('useNavTheme: live hook, no remount, matches resolveTheme at every flip', () => {
  test('flips light<->dark on the same mounted instance', () => {
    setTheme('dark');
    let captured;
    function Probe() {
      captured = useNavTheme();
      return null;
    }
    let tree;
    act(() => { tree = create(<Probe />); });
    expect(captured).toEqual(buildNavTheme(resolveTheme({ theme: 'dark' })));

    setTheme('light');
    act(() => { tree.update(<Probe />); });
    expect(captured).toEqual(buildNavTheme(resolveTheme({ theme: 'light' })));
  });

  test('object identity is stable across an UNRELATED store write (CP-10 plan risk register #8)', () => {
    setTheme('dark');
    let captured;
    function Probe() {
      captured = useNavTheme();
      return null;
    }
    let tree;
    act(() => { tree = create(<Probe />); });
    const first = captured;
    // showFibre is not one of the four prefs resolveTheme reads -- a new
    // `theme` object reference here would make react-navigation re-render
    // every screen under NavigationContainer for no reason.
    act(() => {
      useAppStore.setState({
        accessibility: { ...useAppStore.getState().accessibility, showFibre: false },
      });
    });
    act(() => { tree.update(<Probe />); });
    expect(captured).toBe(first);
  });
});

describe('useStackOptions: live header/card colours, matches resolveTheme at every flip', () => {
  test('flag on: one light palette, so a theme change on the same mounted instance does not change the colours', () => {
    setTheme('dark', { appearance: 'light' });
    let captured;
    function Probe() {
      captured = useStackOptions();
      return null;
    }
    let tree;
    act(() => { tree = create(<Probe />); });
    const resolved = resolveTheme({ appearance: 'light', theme: 'dark' });
    expect(resolved.resolvedTheme).toBe('light');
    expect(captured.headerStyle.backgroundColor).toBe(resolved.colors.surface);
    expect(captured.headerStyle.borderBottomColor).toBe(resolved.colors.border);
    expect(captured.headerTintColor).toBe(resolved.colors.textPrimary);
    expect(captured.contentStyle.backgroundColor).toBe(resolved.colors.background);
    const before = JSON.stringify(captured);

    setTheme('light', { appearance: 'light' });
    act(() => { tree.update(<Probe />); });
    const lightResolved = resolveTheme({ appearance: 'light', theme: 'light' });
    expect(captured.headerStyle.backgroundColor).toBe(lightResolved.colors.surface);
    expect(captured.contentStyle.backgroundColor).toBe(lightResolved.colors.background);
    expect(captured.headerStyle.backgroundColor).toBe(resolved.colors.surface);
    expect(JSON.stringify(captured)).toBe(before);
  });

  test('flag on: higher contrast does not change the border colour (accessibility palettes retired, D1)', () => {
    setTheme('dark', { higherContrast: false });
    let captured;
    function Probe() {
      captured = useStackOptions();
      return null;
    }
    let tree;
    act(() => { tree = create(<Probe />); });
    const baseBorder = captured.headerStyle.borderBottomColor;

    setTheme('dark', { higherContrast: true });
    act(() => { tree.update(<Probe />); });
    const hcResolved = resolveTheme({ theme: 'dark', higherContrast: true });
    expect(captured.headerStyle.borderBottomColor).toBe(hcResolved.colors.border);
    expect(captured.headerStyle.borderBottomColor).toBe(baseBorder);
  });
});
