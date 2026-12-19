// LOC-1117 made the hairline search field opt-in (Plan library, All sessions). The design audit 2026-12-19 (#47, one
// search field) retired it under the redesign: every SearchBar draws the one outlined box. The prop is still accepted
// by the two old callers and changes nothing; this pins that no styling branch reads it any more.
const fs = require('fs');
const path = require('path');

const read = (p) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');

describe('SearchBar hairline is opt-in', () => {
  test('the component draws one boxed field: no hairline branch is left', () => {
    const src = read('components/SearchBar.js');
    expect(src).toMatch(/hairline = false/);
    expect(src).not.toMatch(/hairlineField|borderBottomWidth/);
    expect(src).toMatch(/const paper = t\.redesign \|\| outlined;/);
  });

  test('only Plan library and All sessions opt in', () => {
    const dirs = ['screens', 'components'];
    const users = [];
    const walk = (d) => {
      for (const f of fs.readdirSync(path.join(__dirname, '..', d), { withFileTypes: true })) {
        const rel = `${d}/${f.name}`;
        if (f.isDirectory()) { if (f.name !== '__tests__') walk(rel); continue; }
        if (!/\.js$/.test(f.name) || f.name === 'SearchBar.js') continue;
        const m = read(rel).match(/<SearchBar[\s\S]*?\/>/g);
        if (m && m.some((b) => /\bhairline\b/.test(b))) users.push(f.name);
      }
    };
    dirs.forEach(walk);
    expect(users.sort()).toEqual(['PlanLibraryScreen.js', 'WorkoutHistoryScreen.js']);
  });
});
