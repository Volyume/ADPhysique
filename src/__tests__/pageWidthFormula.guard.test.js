/**
 * pageWidthFormula.guard.test.js: a width laid out inside the page gutter reads the gutter (LOC-975, D12, round 3).
 *
 * `t.screenPadding` became the page token (24, or 16 at 360 wide and under), but the share video trim bar was sized
 * `windowWidth - 2 * spacing.lg`, the old 16, inside a column that now pads 24: at 412 the bar was 380 wide in a
 * 364 column and ran 16 dp past the content edge. A file whose page or sheet gutter reads the token must not work
 * out a width from `spacing.lg`; it takes `2 * t.screenPadding`, `2 * side` or `2 * usePageSide()`.
 *
 * Fails before the fix on ShareCardScreen.js (two sites) and BeforeAfterShareSheet.js (one site).
 */
import fs from 'fs';
import path from 'path';

const SRC = path.resolve(__dirname, '..');
const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
  const p = path.join(dir, e.name);
  if (e.isDirectory()) return e.name === '__tests__' || e.name === 'node_modules' ? [] : walk(p);
  return /\.js$/.test(e.name) ? [p] : [];
});
const text = (p) => fs.readFileSync(p, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/[^\n]*/g, '$1');

// The gutter is read from the token in this file.
const READS_TOKEN = /\bt\.screenPadding\b|\busePageSide\(\)|\buseBodySide\(\)|\buseStackHeaderSide\(\)/;
// A window or container width minus two typed page gutters: `windowWidth - 2 * spacing.lg`, `width - spacing.lg * 2`.
const TYPED_GUTTER_WIDTH = /\b(?:windowWidth|screenWidth|containerWidth|width)\s*-\s*(?:2\s*\*\s*spacing\.lg|spacing\.lg\s*\*\s*2)\b/g;

describe('no width is computed from the old fixed 16 in a file whose gutter is the page token', () => {
  const offenders = walk(SRC).flatMap((f) => {
    const src = text(f);
    if (!READS_TOKEN.test(src)) return [];
    return (src.match(TYPED_GUTTER_WIDTH) || []).map((m) => `${path.relative(SRC, f)}: ${m}`);
  });
  test('none found', () => {
    expect(offenders).toEqual([]);
  });

  test('the pattern is live: it matches the formulas it exists to catch', () => {
    for (const s of ['windowWidth - 2 * spacing.lg', 'width - spacing.lg * 2', 'windowWidth - 2 * spacing.lg)']) {
      expect(s.match(TYPED_GUTTER_WIDTH)).toBeTruthy();
    }
    // An inner card padding after the page side is not a page gutter and is not caught.
    expect('windowWidth - pageSide * 2 - spacing.lg * 2'.match(TYPED_GUTTER_WIDTH)).toBeNull();
  });
});

describe('the share screens size their widths from the gutter they pad with', () => {
  test('ShareCardScreen: the preview and the trim bar take t.screenPadding', () => {
    const src = text(path.join(SRC, 'screens/ShareCardScreen.js'));
    expect(src).toMatch(/windowWidth - 2 \* t\.screenPadding\)/);
    expect(src).toMatch(/width=\{windowWidth - 2 \* t\.screenPadding\}/);
  });
  test('BeforeAfterShareSheet: the preview takes the gutter its content pads with', () => {
    const src = text(path.join(SRC, 'components/BeforeAfterShareSheet.js'));
    expect(src).toMatch(/windowWidth - 2 \* side\)/);
  });
});
