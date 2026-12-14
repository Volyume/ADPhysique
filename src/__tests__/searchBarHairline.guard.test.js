// LOC-1117: the hairline search field is opt-in. Only the screens whose approved frame draws the kit's hairline Field
// (Plan library, All sessions) pass `hairline`; every other SearchBar keeps the boxed field (the Food search frame
// draws a boxed one). A change to the default would restyle FoodSearch, the exercise picker and six more screens.
const fs = require('fs');
const path = require('path');

const read = (p) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');

describe('SearchBar hairline is opt-in', () => {
  test('the component defaults to the boxed field', () => {
    const src = read('components/SearchBar.js');
    expect(src).toMatch(/hairline = false/);
    expect(src).toMatch(/t\.redesign && hairlineField/);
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
