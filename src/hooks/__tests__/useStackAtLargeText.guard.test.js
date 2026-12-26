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
 * STACK_AT* or LARGE_TEXT* given a number, or a `fontScale` (however wrapped) compared with a number or an UPPER_CASE constant. A file that has
 * a reason for its own value is listed below WITH the reason; a listing that no longer matches anything fails too,
 * so the list cannot go stale.
 */
const fs = require('fs');
const path = require('path');
const { relPosix } = require('../../__tests__/helpers/posixPath');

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

// What counts as a threshold of its own (widened after review, LOC-1017):
//  - a constant whose name says it is a text-size or stacking switch (FONT_SCALE, LARGE_TEXT, STACK_AT, ONE_COLUMN)
//    given a number, whatever the rest of the name is (`ONE_COLUMN_FONT_SCALE`, `STACK_AT`, `LARGE_TEXT`). A constant
//    BUILT from a table (`KCAL_MAX_FONT_SCALE = fontScaleCaps.chrome`, a text cap) has no number and is not one;
//    `STACK_SIZE` and `STACK_MAX` (an avatar stack's size) do not name a text-size switch and are not matched;
//  - any line that compares an expression containing `fontScale` with a number or an UPPER_CASE_NAME constant, in either
//    order and through any wrapper: `fontScale >= 1.3`, `(Number(fontScale) || 1) >= 1.3`, `(fontScale || 1) >= LIMIT`,
//    `1.5 <= fontScale`. Arrow functions (`=>`) are not comparisons.
// An UPPER_CASE_WITH_UNDERSCORES name (a bare `REC` in JSX text is not a constant).
const CONST = '[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)+\\b';
const COMPARE = '(?<![=\\-<>])(?:>=|<=|>|<)(?![=>])';
const DECLARES = [
  { name: 'constant', re: /\b\w*(?:FONT_SCALE|LARGE_TEXT|STACK_AT|ONE_COLUMN)\w*\s*=\s*\d/ },
  { name: 'fontScale comparison', re: new RegExp(`fontScale[^;\\n]*?${COMPARE}\\s*(?:\\d|${CONST})`) },
  { name: 'fontScale comparison (number first)', re: new RegExp(`(?:\\d|\\b${CONST})\\s*${COMPARE}[^;\\n]*?fontScale`) },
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
  const rel = relPosix(SRC, file);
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
    // HintCaption left the list in design pass round 3: its 24 dp cross stays beside the words at every size.
    'components/NextInPlanCard.js', 'components/NavRow.js',
    'components/ScalePicker.js', 'components/TextBesideAction.js', 'components/SettingsPrimitives.js',
    // RE-POINTED (founder ruling, 26 Dec 2026): NutritionSummary left the list; its side-by-side macro cells are gone.
    'components/home/TodayDesign.js', 'components/progress/PageParts.js',
    'components/workout/summary/SummaryRow.js', 'screens/BlockReflectionScreen.js', 'components/ArchetypePicker.js', 'screens/ShareCardScreen.js',
    'components/workout/exerciseDetail/parts.js', 'components/workout/session/ExerciseHeader.js', 'screens/SettingsWorkoutScreen.js',
  ]) {
    expect(fs.readFileSync(path.join(SRC, rel), 'utf8')).toMatch(/useStackAtLargeText/);
  }
});

// RE-POINTED (founder ruling, 26 Dec 2026): the day card has no cells to stack; its macros are one row each.
test('the Nutrition day card draws no side-by-side cells that would need the switch', () => {
  const src = fs.readFileSync(path.join(SRC, 'components/food/NutritionSummary.js'), 'utf8');
  expect(src).not.toMatch(/summary-macros-cells|summary-macros-stacked|useStackAtLargeText\(/);
});

describe('the patterns see the forms the first version missed, and not the look-alikes', () => {
  const caught = (code) => DECLARES.some((d) => d.re.test(code));
  test.each([
    'const ONE_COLUMN_FONT_SCALE = 1.3;',
    'const STACK_AT = 1.3;',
    'export const LARGE_TEXT = 1.3;',
    'const stacked = fontScale >= 1.3;',
    'const bgStacked = (Number(fontScale) || 1) >= 1.3;',
    'const oneColumn = (fontScale || 1) >= ONE_COLUMN_FONT_SCALE || titleCut;',
    'const big = 1.5 <= fontScale;',
    'if (fontScale > 1.05) {',
  ])('flags: %s', (code) => expect(caught(code)).toBe(true));
  test.each([
    'const KCAL_MAX_FONT_SCALE = fontScaleCaps.chrome;',
    'maxFontSizeMultiplier={fontScaleCaps.chrome} testID="x">REC</Text>',
    'const f = (fontScale) => fontScale * 2;',
    'const STACK_SIZE = 24;',
    'const size = titleSize * Math.max(1, fontScale || 1);',
  ])('does not flag: %s', (code) => expect(caught(code)).toBe(false));
});
