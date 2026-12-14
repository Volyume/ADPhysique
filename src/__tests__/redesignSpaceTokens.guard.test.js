/**
 * Every `redesignTokens.space.<key>` read in src/ must name a key that exists on the scale (LOC-1117 review: `space.xxs`
 * was read twice while only the legacy `spacing` had it, so both reads were `undefined` and the field gap silently collapsed).
 */
const fs = require('fs');
const path = require('path');
const { redesignTokens } = require('../styles/theme');

function walk(dir, out) {
  for (const name of fs.readdirSync(dir)) {
    const full = path.join(dir, name);
    const st = fs.statSync(full);
    if (st.isDirectory()) { if (name !== '__tests__' && name !== 'node_modules') walk(full, out); }
    else if (/\.(js|jsx|ts|tsx)$/.test(name) && !/\.test\./.test(name)) out.push(full);
  }
  return out;
}

describe('redesignTokens.space reads', () => {
  const files = walk(path.join(__dirname, '..'), []);
  const reads = [];
  for (const f of files) {
    const text = fs.readFileSync(f, 'utf8');
    const re = /redesignTokens\.space\.([A-Za-z_$][\w$]*)/g;
    let m;
    while ((m = re.exec(text))) reads.push({ file: path.relative(path.join(__dirname, '..'), f), key: m[1] });
  }

  it('finds the reads it is meant to guard', () => {
    expect(reads.length).toBeGreaterThan(20);
  });

  it('names only keys that exist on the redesign space scale', () => {
    const missing = reads.filter((r) => !(r.key in redesignTokens.space));
    expect(missing).toEqual([]);
  });

  it('keeps xxs as the field label gap', () => {
    expect(redesignTokens.space.xxs).toBe(2);
  });
});
