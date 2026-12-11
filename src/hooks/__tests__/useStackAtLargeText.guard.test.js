/**
 * One large-text stacking threshold (LOC-855 corrective, LOC-1017, render pass 3).
 *
 * The render check found one defect class on five screens, a text block left beside its action at 2.0x, and the
 * cause was several producers of one rule: `STACK_AT_FONT_SCALE` typed in LabelValueRow, SettingsPrimitives and
 * BlockReflectionScreen, `LARGE_TEXT` in ClampedName and LiftProgressScreen, and a bare `fontScale >= 1.3` in
 * NutritionSummary, TodayDesign, TodayWeek and SummaryRow. Each could drift from the approved frame on its own.
 * The one switch is `hooks/useStackAtLargeText.js` (and the layout primitive `components/TextBesideAction.js`).
 *
 * This guard fails when a source file outside that module declares its own stacking threshold: a constant named
 * STACK_AT* or LARGE_TEXT* given a number, or a `fontScale` compared with `>=`, `>`, `<=` or `<`. A file that has
 * a reason for its own value is listed below WITH the reason; a listing that no longer matches anything fails too,
 * so the list cannot go stale.
 */
const fs = require('fs');
const path = require('path');

const SRC = path.join(__dirname, '../..');
const OWNER = 'hooks/useStackAtLargeText.js';

// File (under src/) -> why it keeps its own value.
const OWN_VALUE = {
  'components/workout/session/SetRow.js': 'the logger set table has its own task (the sibling logger corrective); it declares LARGE_TEXT 1.3',
  'components/workout/session/SetTable.js': 'reads SetRow\'s LARGE_TEXT; moves with SetRow in the sibling logger task',
  'components/exercise/DetailParts.js': 'the in-workout exercise detail is one of the four LOC-960 parts, judged against the PDF later',
  'screens/WorkoutSummaryScreen.js': 'the four-stat grid stacks from 1.5x (LOC-742 Step 11, S2, commented there): half-width cells, not a text-and-action pair',
  'styles/theme.js': 'a colour switch for text-scaled users (`fontScale > 1.05`), not a layout stacking rule',
};

const DECLARES = [
  { name: 'constant', re: /\b(STACK_AT\w*|LARGE_TEXT\w*)\s*=\s*\d/ },
  { name: 'fontScale comparison', re: /\bfontScale\)?\s*(>=|>|<=|<)(?!=)/ },
];

function sources(dir, out = []) {
  for (const name of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, name.name);
    if (name.isDirectory()) {
      if (name.name === '__tests__' || name.name === 'preview') continue;
      sources(full, out);
    } else if (/\.js$/.test(name.name) && !/\.test\.js$/.test(name.name)) out.push(full);
  }
  return out;
}
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');

const hits = {};
for (const file of sources(SRC)) {
  const rel = path.relative(SRC, file);
  if (rel === OWNER) continue;
  const code = strip(fs.readFileSync(file, 'utf8'));
  const found = DECLARES.filter((d) => d.re.test(code)).map((d) => d.name);
  if (found.length) hits[rel] = found;
}

test('no component or screen declares its own stacking threshold', () => {
  const unlisted = Object.keys(hits).filter((f) => !(f in OWN_VALUE));
  expect(unlisted).toEqual([]);
});

test('every file listed with its own value still has one (the list cannot go stale)', () => {
  const stale = Object.keys(OWN_VALUE).filter((f) => !(f in hits));
  expect(stale).toEqual([]);
});

test('the one module declares the switch and the producers read it', () => {
  const owner = fs.readFileSync(path.join(SRC, OWNER), 'utf8');
  expect(owner).toMatch(/export const STACK_AT_FONT_SCALE = 1\.3;/);
  for (const rel of [
    'components/LabelValueRow.js', 'components/NextInPlanCard.js', 'components/HintCaption.js', 'components/NavRow.js',
    'components/SearchBar.js', 'components/ScalePicker.js', 'components/TextBesideAction.js', 'components/SettingsPrimitives.js',
    'components/food/NutritionSummary.js', 'components/home/TodayDesign.js', 'components/home/TodayWeek.js',
    'components/workout/summary/SummaryRow.js', 'screens/BlockReflectionScreen.js', 'screens/DiaryScreen.js',
  ]) {
    expect(fs.readFileSync(path.join(SRC, rel), 'utf8')).toMatch(/useStackAtLargeText/);
  }
});
