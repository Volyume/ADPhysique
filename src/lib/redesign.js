/**
 * redesign.js
 *
 * The one redesign flag (LOC-742, owner ruling D2, 2026-11-30).
 *
 * The approved Volyume design (light only, charcoal and amber marker, Inter
 * at three weights, five tabs) is built in steps, and every step merges
 * behind this one constant. While it is false nothing a user sees changes:
 * every old palette (dark, light, match phone, higher contrast, colour-blind
 * safe), every old screen and every old code path stays exactly as it is.
 * It is switched on in one commit when the whole set is done, by editing this
 * line, as `FULL_ACCESS_FOR_ALL` in proGate.js is edited. Switched on for
 * 4.0.0 (LOC-852).
 *
 * When it is true (owner ruling D1): the app resolves ONE light palette and
 * the dark, match-phone, higher-contrast and colour-blind palettes are
 * retired (src/styles/theme.js `resolveTheme`). The old tables stay on disk
 * until the flag is on for good, so a revert is a one-line change.
 *
 * Later steps read this flag and nothing else: never a second flag, never a
 * per-screen copy of it. Dependency-free on purpose: theme.js imports it and
 * so must it never import anything back.
 */
export const REDESIGN_ENABLED = true;
