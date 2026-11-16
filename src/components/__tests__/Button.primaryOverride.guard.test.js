/**
 * P1-03 (LOC-398): a call site can re-colour a shared Button through its
 * `style` / `textStyle` props, which are applied AFTER the variant. Before the
 * primary became the solid amber fill, many call sites pinned
 * `backgroundColor: surface2` and a `textPrimary` label onto a `primary` Button
 * to match the old grey pill. Left in place, those overrides hide the new fill
 * (grey stays grey) or put a near-white label on amber (about 2:1).
 *
 * This reads every <Button> in src/screens and src/components whose variant
 * resolves to primary (no variant, or variant="primary") and fails if a style
 * it references sets backgroundColor, borderColor, borderWidth or a label
 * `color`, except for the reviewed cases below. A primary button takes its
 * colours from the shared variant and nowhere else.
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..', '..');

// Reviewed: the override equals what primary already draws, or applies only
// while the button is disabled. Key is `file:styleName`.
const ALLOWED = new Set([
  // calcBtn is backgroundColor primaryFill and calcBtnText is onPrimary: the
  // same fill and ink as the primary variant. The *Disabled keys swap to a
  // flat grey surface only while the form is incomplete (a deliberate
  // disabled look on this screen's calculate action).
  'screens/NutritionTargetsScreen.js:calcBtn',
  'screens/NutritionTargetsScreen.js:calcBtnText',
  'screens/NutritionTargetsScreen.js:calcBtnDisabled',
  'screens/NutritionTargetsScreen.js:calcBtnTextDisabled',
  // onPrimary is the primary variant's own ink.
  'screens/RoutineDetailScreen.js:editSaveBtnText',
]);

function walk(dir, out = []) {
  for (const name of fs.readdirSync(dir)) {
    if (name === '__tests__' || name === 'node_modules') continue;
    const p = path.join(dir, name);
    if (fs.statSync(p).isDirectory()) walk(p, out);
    else if (name.endsWith('.js')) out.push(p);
  }
  return out;
}

// The text of every <Button ...> opening tag in a source file.
function buttonTags(src) {
  const tags = [];
  const re = /<Button(?![A-Za-z0-9_])/g;
  let m;
  while ((m = re.exec(src))) {
    let depth = 0; let q = null; let j = m.index + 7;
    for (; j < src.length; j++) {
      const c = src[j];
      if (q) { if (c === q && src[j - 1] !== '\\') q = null; continue; }
      if (c === '"' || c === "'" || c === '`') q = c;
      else if (c === '{') depth++;
      else if (c === '}') depth--;
      else if (c === '>' && depth === 0 && src[j - 1] !== '=') break;
    }
    tags.push(src.slice(m.index, j));
  }
  return tags;
}

function variantOf(tag) {
  const m = tag.match(/\bvariant=(?:"([^"]*)"|\{([^}]*)\})/);
  if (!m) return 'primary';
  return m[1] != null ? m[1] : '(expression)';
}

function styleBody(src, name) {
  const re = new RegExp(`^\\s*${name}:\\s*\\{([^{}]*(?:\\{[^{}]*\\}[^{}]*)*)\\}`, 'gm');
  const bodies = [];
  let m;
  while ((m = re.exec(src))) bodies.push(m[1]);
  return bodies;
}

describe('a primary Button takes its colours from the shared variant', () => {
  const offenders = [];
  let primaryTagsSeen = 0;
  for (const file of [...walk(path.join(ROOT, 'screens')), ...walk(path.join(ROOT, 'components'))]) {
    const rel = path.relative(ROOT, file);
    const src = fs.readFileSync(file, 'utf8');
    for (const tag of buttonTags(src)) {
      if (variantOf(tag) !== 'primary') continue;
      primaryTagsSeen += 1;
      const names = new Set((tag.match(/(?:styles|live|[A-Za-z]+Styles)\.(\w+)/g) || []).map((s) => s.split('.')[1]));
      for (const name of names) {
        if (ALLOWED.has(`${rel}:${name}`)) continue;
        for (const body of styleBody(src, name)) {
          if (/(?<![A-Za-z])(backgroundColor|borderColor|borderWidth|color)\s*:/.test(body)) {
            offenders.push(`${rel}: style "${name}" re-colours a primary Button`);
          }
        }
      }
      if (/(?:style|textStyle)=\{?\[?[^>]*?\b(?:backgroundColor|color)\s*:/s.test(tag)) {
        offenders.push(`${rel}: an inline style re-colours a primary Button`);
      }
    }
  }

  test('the scan reads a realistic number of primary Buttons', () => {
    expect(primaryTagsSeen).toBeGreaterThan(80);
  });

  test('no primary Button is re-coloured by its call site', () => {
    expect([...new Set(offenders)]).toEqual([]);
  });
});
