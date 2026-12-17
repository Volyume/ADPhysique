/**
 * Guard (LOC-1212, F-332, review 3f126fde): under native-stack on iOS
 * (react-native-screens RNSScreenStack.mm), every `push` screen goes into the
 * navigation controller UNDER any presented modal. So a modal screen must never
 * navigate or push to an ordinary card of its own stack: that card would open
 * out of sight. Returning to the stack's root (it pops) and `replace` (it drops
 * the modal first) are allowed. This reads every stack in RootNavigator, finds
 * its `presentation: 'modal'` screens and checks each one's screen file.
 */
const fs = require('fs');
const path = require('path');

const NAV = path.join(__dirname, '..', 'RootNavigator.js');
const SCREENS = path.join(__dirname, '..', '..', 'screens');

function stacks(src) {
  const out = [];
  const re = /function (\w+Stack)\s*\(/g;
  let m;
  const starts = [];
  while ((m = re.exec(src))) starts.push({ name: m[1], at: m.index });
  starts.forEach((s, i) => {
    const body = src.slice(s.at, i + 1 < starts.length ? starts[i + 1].at : src.length);
    const screens = [];
    const sre = /<Stack\.Screen\s+([\s\S]*?)\/>/g;
    let sm;
    while ((sm = sre.exec(body))) {
      const attrs = sm[1];
      const name = /name="(\w+)"/.exec(attrs)?.[1];
      const component = /component=\{(\w+)\}/.exec(attrs)?.[1];
      if (!name) continue;
      screens.push({ name, component, modal: /presentation:\s*'(modal|transparentModal|fullScreenModal|formSheet)'/.test(attrs) });
    }
    if (screens.length) out.push({ name: s.name, screens });
  });
  return out;
}

function targets(code) {
  const found = new Set();
  const re = /\.(?:navigate|push)\(\s*(?:\{\s*name:\s*)?'(\w+)'/g;
  let m;
  while ((m = re.exec(code))) found.add(m[1]);
  return found;
}

describe('a modal screen never pushes a card of its own stack', () => {
  const all = stacks(fs.readFileSync(NAV, 'utf8'));

  it('finds the Diary stack modals', () => {
    const diary = all.find((s) => s.name === 'DiaryStack');
    expect(diary.screens.filter((s) => s.modal).map((s) => s.name)).toEqual(
      expect.arrayContaining(['FoodSearch', 'AddCustomFood', 'MyMeals', 'RecipeBuilder']),
    );
  });

  it('has no modal-to-card push in any stack', () => {
    const breaches = [];
    all.forEach((stack) => {
      const root = stack.screens[0].name;
      const cards = new Set(stack.screens.filter((s) => !s.modal && s.name !== root).map((s) => s.name));
      stack.screens.filter((s) => s.modal).forEach((s) => {
        const file = path.join(SCREENS, `${s.component}.js`);
        if (!fs.existsSync(file)) return;
        targets(fs.readFileSync(file, 'utf8')).forEach((t) => {
          if (cards.has(t)) breaches.push(`${stack.name}: ${s.name} -> ${t}`);
        });
      });
    });
    expect(breaches).toEqual([]);
  });
});
