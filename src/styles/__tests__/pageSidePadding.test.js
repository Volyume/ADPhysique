/**
 * pageSidePadding.test.js: the page side padding has ONE producer (LOC-975, D12).
 *
 * The render check found two: `t.screenPadding` (16, from the D104-2 bucket) read by 56 files, Settings
 * among them, and `usePageSide()` (24) read by 10. The approved frames and every landed screen use 24, so
 * Settings drew at 16. With the redesign on, `screenPadding` is now the page token
 * (`redesignTokens.space.pageSide`: 24, or 16 at 360 wide and under, the token's own narrow rule and not a
 * second one), so a screen reading either number sits on the same edge. With the redesign off it is the old
 * bucket, untouched.
 *
 * Fails before the fix: `resolveTheme({ redesign: true, width: 412 }).screenPadding` was 16.
 */
import fs from 'fs';
import path from 'path';
import { toPosix, relPosix } from '../../__tests__/helpers/posixPath';
import { resolveTheme, redesignTokens, spacing } from '../theme';

const SRC = path.resolve(__dirname, '../..');
const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
  const p = path.join(dir, e.name);
  if (e.isDirectory()) return e.name === '__tests__' || e.name === 'node_modules' ? [] : walk(p);
  return /\.js$/.test(e.name) ? [p] : [];
});
const files = walk(SRC);
const text = (p) => fs.readFileSync(p, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/[^\n]*/g, '$1');

describe('screenPadding is the page token (redesign on)', () => {
  test.each([[412, 24], [414, 24], [390, 24], [375, 24], [361, 24], [360, 16], [320, 16]])('at %i wide it is %i, the token\'s number', (width, side) => {
    const t = resolveTheme({ theme: 'light', redesign: true, narrow: width < 390, width });
    expect(t.screenPadding).toBe(side);
    expect(t.screenPadding).toBe(redesignTokens.space.pageSide(width));
  });

  test('with the redesign off it is the old bucket, lg and md when narrow', () => {
    expect(resolveTheme({ theme: 'dark', redesign: false, width: 412 }).screenPadding).toBe(spacing.lg);
    expect(resolveTheme({ theme: 'dark', redesign: false, narrow: true, width: 375 }).screenPadding).toBe(spacing.md);
  });

  test('a caller with no width (the boot path) gets the token for its bucket, never the old 16', () => {
    expect(resolveTheme({ theme: 'light', redesign: true }).screenPadding).toBe(24);
    expect(resolveTheme({ theme: 'light', redesign: true, narrow: true }).screenPadding).toBe(16);
  });
});

describe('no second page-padding producer', () => {
  test('the token is defined once, and the width rule (360 and under) is written nowhere else', () => {
    const defs = files.filter((f) => /pageSide:\s*\(/.test(text(f)));
    expect(defs.map((f) => relPosix(SRC, f))).toEqual(['styles/theme.js']);
    const rule = files.filter((f) => /<=?\s*360\b/.test(text(f))).map((f) => relPosix(SRC, f));
    expect(rule).toEqual(['styles/theme.js']);
  });

  test('theme.js gives screenPadding from the token, not from a number of its own', () => {
    const theme = text(path.join(SRC, 'styles/theme.js'));
    expect(theme).toMatch(/screenPadding: redesign \? redesignTokens\.space\.pageSide\(/);
  });

  test('usePageSide() reads the token and nothing else', () => {
    const page = text(path.join(SRC, 'components/Page.js'));
    expect(page).toMatch(/export function usePageSide\(\) \{\s*const \{ width \} = useWindowDimensions\(\);\s*return redesignTokens\.space\.pageSide\(width\);\s*\}/);
  });

  test('no screen or component computes a page side of its own from the window width', () => {
    // A screen reads `t.screenPadding` or `usePageSide()`. Nothing else turns a width into a side padding.
    const offenders = files
      .filter((f) => !/styles\/theme\.js$|components\/Page\.js$/.test(toPosix(f)))
      .filter((f) => /paddingHorizontal:\s*(?:width|windowWidth|screenWidth)\s*[<>]/.test(text(f)) || /(?:width|windowWidth)\s*(?:<|<=)\s*3[0-9]{2}\s*\?\s*(?:12|16|spacing\.(?:md|lg))\s*:\s*(?:16|20|24)/.test(text(f)))
      .map((f) => relPosix(SRC, f));
    expect(offenders).toEqual([]);
  });
});
