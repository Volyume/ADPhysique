/**
 * Guard: the preview is not part of the app. No production file imports
 * `src/preview` or `index.preview.js`, the navigator registers no preview
 * route, and the preview imports no production navigator, store, database or
 * sync module (it draws sample data only). Also: no em dash in preview copy
 * (voice rule), and no hard-coded colour outside tokens.js.
 */
import fs from 'fs';
import path from 'path';

const ROOT = path.resolve(__dirname, '../../..');
const SRC = path.join(ROOT, 'src');
const PREVIEW = path.join(SRC, 'preview');

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === 'node_modules') continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (e.name.endsWith('.js')) out.push(p);
  }
  return out;
}

describe('preview isolation', () => {
  test('no file outside src/preview imports it', () => {
    const offenders = walk(SRC)
      .filter((f) => !f.startsWith(PREVIEW) && !f.includes(`${path.sep}__tests__${path.sep}`))
      .filter((f) => /from\s+['"][^'"]*\/preview(\/|['"])|require\(['"][^'"]*\/preview(\/|['"])/.test(fs.readFileSync(f, 'utf8')))
      .map((f) => path.relative(ROOT, f));
    expect(offenders).toEqual([]);
    for (const f of ['App.js', 'index.js']) {
      expect(fs.readFileSync(path.join(ROOT, f), 'utf8')).not.toMatch(/preview/i);
    }
  });

  test('the production navigator knows nothing about the preview', () => {
    expect(fs.readFileSync(path.join(SRC, 'navigation/RootNavigator.js'), 'utf8')).not.toMatch(/src\/preview|\.\.\/preview|PreviewApp/);
  });

  test('the preview imports no navigator, store, database, sync, engine or payments module', () => {
    const banned = /from\s+['"][^'"]*(RootNavigator|useAppStore|\/database|\/sync|syncQueue|planEngine|nutritionEngine|weeklyCoach|coachApply|payments|edPatternDetector|wellbeing|safetyState|supabase)[^'"]*['"]/;
    const offenders = walk(PREVIEW).filter((f) => !f.includes('__tests__')).filter((f) => banned.test(fs.readFileSync(f, 'utf8'))).map((f) => path.relative(ROOT, f));
    expect(offenders).toEqual([]);
  });

  test('hex and rgba colours live only in kit/tokens.js', () => {
    const offenders = walk(PREVIEW)
      .filter((f) => !f.includes('__tests__') && !f.endsWith(`${path.sep}tokens.js`))
      .filter((f) => /['"]#[0-9a-fA-F]{3,8}['"]|['"]rgba?\(/.test(fs.readFileSync(f, 'utf8')))
      .map((f) => path.relative(ROOT, f));
    expect(offenders).toEqual([]);
  });

  test('no em dash in preview source copy', () => {
    const offenders = walk(PREVIEW)
      .filter((f) => !f.includes('__tests__'))
      .filter((f) => /—/.test(fs.readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '')))
      .map((f) => path.relative(ROOT, f));
    expect(offenders).toEqual([]);
  });
});
