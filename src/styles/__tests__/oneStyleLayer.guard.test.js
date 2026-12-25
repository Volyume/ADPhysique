/**
 * oneStyleLayer.guard.test.js (F-009, LOC-1213)
 *
 * What it pins: a file has ONE style layer. Before F-009, 114 files carried a
 * frozen module-level `StyleSheet.create` read at import time AND a
 * `buildLiveStyles(t)` overlay the live theme laid on top, so every restyle was
 * a double edit and a missed twin silently showed the old style (the live layer
 * won at runtime). The one layer is `buildStyles(t)`, read through
 * `themedStyles(buildStyles, t)` / `useThemedStyles(buildStyles)`
 * (src/hooks/useThemedStyles.js).
 *
 * Why source-level: the defect is a shape of the source (two layers in one
 * file), so the guard reads every non-test file under src.
 *
 *   1. No `buildLiveStyles` (or any `build...LiveStyles`) builder, and no
 *      `live` overlay read from one, anywhere under src.
 *   2. No file mixes the themed layer with a module-level
 *      `const x = StyleSheet.create(...)`: that is the frozen twin.
 *   3. Every file that reads the themed layer defines the builder it reads and
 *      builds its sheet with `StyleSheet.create` inside it, from the live
 *      theme `t` (never from the static `colors`/`fontSize`/`type` exports).
 *
 * Files that carry only a frozen StyleSheet and no themed layer are the older,
 * single-layer form and are not what this guard is about.
 */
const fs = require('fs');
const path = require('path');

const SRC = path.resolve(__dirname, '../..');

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === '__tests__' || entry.name === '__mocks__') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (/\.js$/.test(entry.name) && !/\.test\.js$/.test(entry.name)) out.push(full);
  }
  return out;
}

const FILES = walk(SRC).map((f) => ({ rel: path.relative(SRC, f), src: fs.readFileSync(f, 'utf8') }));

// Strip comments so a sentence that mentions a retired name is not a use of it.
const code = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/[^\n]*/g, '$1');

const MODULE_SHEET = /^(?:export\s+)?const\s+\w+\s*=\s*StyleSheet\.create\(/m;
const READS_THEMED = /\b(?:themedStyles|useThemedStyles)\(/;

describe('F-009: one style layer', () => {
  test('the scan sees the app (a path change cannot make the guard vacuous)', () => {
    expect(FILES.length).toBeGreaterThan(500);
    expect(FILES.some((f) => f.rel === path.join('hooks', 'useThemedStyles.js'))).toBe(true);
  });

  test('no buildLiveStyles builder and no live overlay is left under src', () => {
    const offenders = FILES.filter((f) => /\bbuild\w*LiveStyles\b/.test(code(f.src))).map((f) => f.rel);
    expect(offenders).toEqual([]);
    const overlays = FILES.filter((f) => /\bconst live = (?:useMemo\(|build)/.test(code(f.src))).map((f) => f.rel);
    expect(overlays).toEqual([]);
  });

  test('no file keeps a frozen module-level StyleSheet beside the themed layer', () => {
    const twins = FILES.filter((f) => READS_THEMED.test(code(f.src)) && MODULE_SHEET.test(code(f.src))).map((f) => f.rel);
    expect(twins).toEqual([]);
  });

  test('every file that reads the themed layer defines the builder it reads', () => {
    const missing = FILES.filter((f) => f.rel !== path.join('hooks', 'useThemedStyles.js') && READS_THEMED.test(code(f.src))
      && !/^function build\w*Styles\(t[,)]/m.test(code(f.src))).map((f) => f.rel);
    expect(missing).toEqual([]);
  });

  test('a builder returns its sheet from the live theme, not from the static colour exports', () => {
    const offenders = [];
    for (const f of FILES) {
      const c = code(f.src);
      if (!READS_THEMED.test(c) || f.rel === path.join('hooks', 'useThemedStyles.js')) continue;
      const re = /^function build\w*Styles\(t[^)]*\) \{\n([\s\S]*?)^\}/gm;
      let m;
      while ((m = re.exec(c))) {
        // A static `colors.x`, `fontSize.x` or `type.x` read inside a builder is a frozen island: it would not follow
        // the theme. (`t.colors.x`, `t.type.x` and `t.fontSize.x` are preceded by a dot and do not match.)
        if (/(?<![\w.])(?:colors|fontSize|type|shadow)\.[a-zA-Z]/.test(m[1])) offenders.push(f.rel);
      }
    }
    expect([...new Set(offenders)]).toEqual([]);
  });
});
