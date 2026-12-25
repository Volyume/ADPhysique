/**
 * useThemedStyles — the ONE style layer (F-009, LOC-1213).
 *
 * Before this, a file carried two parallel layers: a frozen module-level
 * `StyleSheet.create` read at import time and a `buildLiveStyles(t)` overlay
 * that the live theme laid on top of it, so every restyle was a double edit and
 * a missed twin silently showed the old style (the live layer won at runtime).
 *
 * Now a file has exactly one builder, `buildStyles(t)`, that returns the whole
 * `StyleSheet.create({...})` from the live theme `t` (src/hooks/useTheme.js).
 * Read it with `themedStyles(buildStyles, t)` where `t` is already in scope, or
 * `useThemedStyles(buildStyles)` where it is not.
 *
 * The result is cached per builder and per theme object. `useTheme()` returns
 * the same `t` until an accessibility preference or the window size changes, so
 * a list of a hundred rows builds the sheet once per theme, not once per row,
 * and a theme change rebuilds it once for every reader.
 *
 * `themedStyles` is not a hook (no state, no context), so it is safe after an
 * early return; `useThemedStyles` is a hook and follows the rules of hooks.
 * A builder that takes more than the theme is not cached here: call it from
 * `useMemo` with its own extra arguments in the dependency list.
 */
import useTheme from './useTheme';

const cache = new WeakMap();

export function themedStyles(build, t) {
  let perTheme = cache.get(build);
  if (!perTheme) {
    perTheme = new WeakMap();
    cache.set(build, perTheme);
  }
  let sheet = perTheme.get(t);
  if (!sheet) {
    sheet = build(t);
    perTheme.set(t, sheet);
  }
  return sheet;
}

export function useThemedStyles(build) {
  return themedStyles(build, useTheme());
}

export default useThemedStyles;
