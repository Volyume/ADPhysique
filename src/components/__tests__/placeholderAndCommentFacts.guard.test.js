/**
 * B-A5 and B-A14 (Stage-0 quick fixes).
 *
 * B-A5: the body-fat field in onboarding overrode the placeholder colour with
 * textDisabled (2.99:1). The shared TextField default is textMuted, which
 * passes, so no caller may pass textDisabled as a placeholder colour.
 *
 * B-A14: two comments contradicted live code. Chip.js said the label scales
 * with "no default now" while the prop defaults to fontScaleCaps.chrome;
 * haptics.js said the haptics follow reduce motion "pending a founder call"
 * while the live code reads only accessibility.hapticsEnabled. These pin the
 * facts the comments must keep agreeing with.
 */
const fs = require('fs');
const path = require('path');

const SRC_ROOT = path.join(__dirname, '..', '..');
const read = (...p) => fs.readFileSync(path.join(SRC_ROOT, ...p), 'utf8');

function sourceFiles(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name !== '__tests__') sourceFiles(full, out);
    } else if (/\.js$/.test(entry.name)) out.push(full);
  }
  return out;
}

describe('B-A5: no placeholder uses textDisabled', () => {
  test('the onboarding body-fat field takes the shared TextField default', () => {
    const src = read('screens', 'ProOnboardingScreen.js');
    const at = src.indexOf('placeholder="e.g. 15"');
    expect(at).toBeGreaterThan(-1);
    const field = src.slice(at, src.indexOf('/>', at));
    expect(field).not.toMatch(/placeholderTextColor/);
  });

  test('no source file passes textDisabled as a placeholder colour', () => {
    const offenders = sourceFiles(SRC_ROOT).filter((f) => /placeholderTextColor=\{[^}]*textDisabled/.test(fs.readFileSync(f, 'utf8')));
    expect(offenders.map((f) => path.relative(SRC_ROOT, f))).toEqual([]);
  });

  test('the shared default stays textMuted', () => {
    expect(read('components', 'TextField.js')).toMatch(/placeholderTextColor \?\? t\.colors\.textMuted/);
  });
});

describe('B-A14: the comments agree with the code', () => {
  test('Chip: the cap default is the chrome value, and the comment says so', () => {
    const chip = read('components', 'Chip.js');
    expect(chip).toMatch(/maxFontSizeMultiplier = fontScaleCaps\.chrome,/);
    expect(chip).not.toMatch(/No\s+\/\/ default now/);
    expect(chip).not.toMatch(/none currently do/);
    expect(chip).toMatch(/defaults\s+\/\/ to the table's chrome value \(fontScaleCaps\.chrome, 1\.3\)/);
  });

  test('haptics: only hapticsEnabled is read, and the comment no longer calls it open', () => {
    const h = read('lib', 'haptics.js');
    expect(h).toMatch(/accessibility\?\.hapticsEnabled === false/);
    expect(h).not.toMatch(/deliberately\s+\*\s+left untouched/);
    expect(h).not.toMatch(/open founder\/lead/);
  });

  test('theme: the onSuccess comment names the test that really pins it', () => {
    const theme = read('styles', 'theme.js');
    expect(theme).toMatch(/Pinned for every\s+\/\/ palette in continueCardContrast\.test\.js\./);
    expect(fs.existsSync(path.join(SRC_ROOT, 'styles', '__tests__', 'continueCardContrast.test.js'))).toBe(true);
    expect(read('styles', '__tests__', 'continueCardContrast.test.js')).toMatch(/onSuccess/);
  });
});
