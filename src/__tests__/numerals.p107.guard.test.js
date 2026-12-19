/**
 * P1-07 guards: the number roles, the named value columns and the tab titles.
 *
 * Pins three contracts the build item names, at source level and against the
 * real theme and lint config, so a later change cannot quietly undo them:
 *
 *   AC-1  no spaced hyphen (" - ") used as a separator in user-facing copy:
 *         the lint rule that enforces it fires on a string, a template and JSX
 *         text, in a screen and in a lib module, and the exempt lib paths stay
 *         the short, reasoned list (SQL, corpus, rulebook text);
 *   AC-3  the numeral roles (numHero to numSm) are tabular and step with the
 *         size table, `unit` is not tabular, `type.num()` still works, and the
 *         value columns the item names (Diary, leaderboard, Coach "Your week",
 *         summary tiles, check-in) draw their figures with a tabular role;
 *   AC-5  every tab root draws its title through ScreenHeader at the `h1`
 *         role (32 at the default width), never `display` or `hero` (L12).
 *
 * Display only: no engine, sync or schema file is read for behaviour here.
 */
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..', '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');

describe('AC-1: " - " is not allowed as a separator in user-facing copy', () => {
  // ESLint cannot load its flat config inside Jest's module sandbox, so the
  // real rule is run in a child process over stdin with a stand-in file name.
  const { spawnSync } = require('child_process');
  function messages(code, file) {
    const r = spawnSync(
      process.execPath,
      [path.join(root, 'node_modules/eslint/bin/eslint.js'), '--stdin', '--stdin-filename', file, '--format', 'json'],
      { cwd: root, input: code, encoding: 'utf8' },
    );
    const out = JSON.parse(r.stdout || '[]');
    return (out[0]?.messages || []).filter((m) => m.ruleId === 'no-restricted-syntax').map((m) => m.message);
  }

  test('a literal, a template and JSX text are each refused in a screen', () => {
    const lit = messages("const a = 'Push - 6 exercises';\n", 'src/screens/Zz.js');
    const tpl = messages('const a = `${x} - ${y}`;\n', 'src/screens/Zz.js');
    const jsx = messages('const A = () => <Text>Push - Pull</Text>;\n', 'src/screens/Zz.js');
    for (const m of [lit, tpl, jsx]) expect(m.some((x) => /joinDot/.test(x))).toBe(true);
  }, 120000);

  test('a lib module that builds copy is covered too, and a middle dot is fine', () => {
    const bad = messages("export const a = 'A - B';\n", 'src/lib/zz.js');
    const ok = messages("export const a = 'A \\u00B7 B';\n", 'src/lib/zz.js');
    expect(bad.some((x) => /joinDot/.test(x))).toBe(true);
    expect(ok.some((x) => /joinDot/.test(x))).toBe(false);
  }, 120000);

  // Every folder that can produce a string a person reads is guarded, not
  // only screens, components and lib: a screen title built in navigation, a
  // hook's label, a widget line, a store-built message, a style-token string
  // and App.js. Each is refused by the real rule.
  test.each([
    'src/hooks/zz.js',
    'src/navigation/zz.js',
    'src/widgets/zz.js',
    'src/store/zz.js',
    'src/styles/zz.js',
    'App.js',
  ])('%s refuses a spaced hyphen', (file) => {
    const bad = messages("export const a = 'A - B';\n", file);
    const tpl = messages('export const a = `${x} - ${y}`;\n', file);
    const ok = messages("export const a = 'A \\u00B7 B';\n", file);
    expect(bad.some((x) => /joinDot/.test(x))).toBe(true);
    expect(tpl.some((x) => /joinDot/.test(x))).toBe(true);
    expect(ok.some((x) => /joinDot/.test(x))).toBe(false);
  }, 120000);

  test('the lib exemptions stay the short reasoned list', () => {
    const cfg = read('eslint.config.js');
    const block = cfg.slice(cfg.indexOf("'src/lib/**/*.js',"));
    const ignoresText = block.slice(block.indexOf('ignores: ['), block.indexOf('rules:'));
    const ignores = [...ignoresText.matchAll(/'([^']+)',/g)].map((m) => m[1]);
    expect(ignores).toEqual([
      '**/__tests__/**', '**/*.test.js', 'src/lib/database.js', 'src/lib/database/**',
      'src/lib/exerciseCorpus/**', 'src/lib/division/**', 'src/lib/library/**', 'src/lib/plan/science.js',
    ]);
  });
});

describe('AC-3: the numeral roles', () => {
  const { type, fontScaleCaps } = require('../styles/theme');
  const ROLES = ['numHero', 'numLg', 'numMd', 'numBody', 'numSm'];

  test.each(ROLES)('%s is tabular and carries a size and a line height', (r) => {
    expect(type[r].fontVariant).toEqual(['tabular-nums']);
    expect(type[r].fontSize).toBeGreaterThan(0);
    expect(type[r].lineHeight).toBeGreaterThanOrEqual(type[r].fontSize);
  });

  test('the sizes step down from hero to small, and the unit sits beside the small numeral', () => {
    const sizes = ROLES.map((r) => type[r].fontSize);
    expect([...sizes].sort((a, b) => b - a)).toEqual(sizes);
    expect(type.unit.fontSize).toBeLessThanOrEqual(type.numBody.fontSize);
    expect(type.unit.fontVariant).toBeUndefined();
  });

  test('type.num() is kept for the callers that still use it', () => {
    expect(typeof type.num).toBe('function');
    expect(type.num('h3').fontVariant).toEqual(['tabular-nums']);
  });

  test('the large numerals are capped at the numeral scale where a screen draws them', () => {
    expect(fontScaleCaps.numeral).toBeDefined();
    // RE-POINTED (LOC-868, piece 11): the summary's four stats are the `stat` role with the role's own
    // 2.0 cap (they stack, full width, from 1.5x text, so a large figure is never cut), not the numeral
    // cap; ChallengeScreen keeps the numeral cap.
    expect(read('src/screens/ChallengeScreen.js')).toMatch(/fontScaleCaps\.numeral/);
    expect(read('src/screens/WorkoutSummaryScreen.js')).toMatch(/const stackStats = !!t\.redesign && fontScale >= 1\.5;/);
  });

  // Each named value column: the file, and the pattern that proves its figure
  // is drawn with a tabular role (a numeral role, type.num(), or fontVariant).
  const TABULAR = /numHero|numLg|numMd|numBody|numSm|type\.num\(|fontVariant: \['tabular-nums'\]|designRole\('stat'|<Numeral|<DisplayFigure/;
  test.each([
    ['Diary entry kcal', 'src/components/food/EntryRow.js'],
    ['Diary meal totals', 'src/components/food/MealSection.js'],
    ['Diary macro rings', 'src/components/food/MacroRings.js'],
    ['Leaderboard score and rank', 'src/components/community/PersonRow.js'],
    // RE-POINTED (LOC-866, F-135): the Coach "Your week" rows are LabelValueRow now; their proof is the test below.
    // RE-POINTED (LOC-868): the summary's stats are drawn in designRole('stat') (tabular by construction).
    ['Summary tiles', 'src/screens/WorkoutSummaryScreen.js'],
    ['Challenge score', 'src/screens/ChallengeScreen.js'],
  ])('%s draws its figures with a tabular role (%s)', (_name, file) => {
    expect(read(file)).toMatch(TABULAR);
  });

  // RE-POINTED (LOC-866, F-135): the Coach "Your week" rows are LabelValueRow now (the Numeral lockup:
  // tabular `valueSmall` figure, smaller unit), so the proof moves from a local value style to the shared row.
  // RE-POINTED AGAIN (LOC-1018, DC2): the approved Decision frame draws "Your week" values as plain words in one size
  // (no smaller unit), so these rows ask LabelValueRow for its `plain` value, which keeps tabular digits; the Numeral
  // lockup stays the shared row's default for every other reader.
  test('the Coach "Your week" rows draw their figures as plain tabular values through the shared row', () => {
    expect(read('src/components/coachOutput/CoachOutputCards.js')).toMatch(/<LabelValueRow label=\{label\} value=\{value\} plain /);
    expect(read('src/components/LabelValueRow.js')).toMatch(/plainValue: \{[^}]*fontVariant: \['tabular-nums'\]/);
    expect(read('src/components/LabelValueRow.js')).toMatch(/<Numeral compact/);
    expect(read('src/components/Numeral.js')).toMatch(/'valueSmall'/);
  });

  test('the check-in summary value and the Coach row value use the live numeral roles', () => {
    // RE-POINTED (LOC-866, F-075): the check-in summary rows are LabelValueRow now,
    // whose value is the Numeral lockup (tabular `valueSmall`, the figure in its own
    // role, the unit smaller), so the screen no longer carries its own value style.
    // RE-POINTED AGAIN (LOC-978, render pass 2, K2): the approved check-in draws each summary value as one muted detail
    // line (src/preview/b/coach/CheckIn.js), so the screen's own SummaryLine carries it, and its figures stay tabular.
    expect(read('src/screens/WeeklyCheckInScreen.js')).toMatch(/<SummaryLine key=\{row\.key\} label=\{row\.label\} value=\{row\.value\}/);
    expect(read('src/screens/WeeklyCheckInScreen.js')).toMatch(/summaryValue: \{[^}]*fontVariant: \['tabular-nums'\]/);
    expect(read('src/components/LabelValueRow.js')).toMatch(/<Numeral compact/);
    expect(read('src/components/Numeral.js')).toMatch(/'valueSmall'/);
    expect(read('src/screens/ChallengeScreen.js')).toMatch(/t\.type\.numHero/);
  });
});

describe('AC-5 (L12): tab-root titles stay h1', () => {
  const { type } = require('../styles/theme');

  test('h1 is 32 at the default width', () => {
    expect(type.h1.fontSize).toBe(32);
  });

  test('ScreenHeader draws the title at h1, not display or hero', () => {
    const src = read('src/components/ScreenHeader.js');
    expect(src).toMatch(/\.\.\.t\.type\.h1/);
    expect(src).not.toMatch(/t\.type\.(display|hero)|type\.num\('(display|hero)'\)/);
  });

  test.each([
    ['Today', 'src/screens/HomeScreen.js'],
    ['Train', 'src/screens/PlansScreen.js'],
    ['Nutrition', 'src/screens/DiaryScreen.js'],
    ['Coach', 'src/screens/YouScreen.js'],
    // LOC-871: Community is a pushed screen on the approved stack header, no longer a tab root.
  ])('%s root draws its title through ScreenHeader', (_tab, file) => {
    expect(read(file)).toMatch(/<ScreenHeader/);
  });
});

describe('AC-0.3 (L13 stacking rule): a set never runs out of its box', () => {
  // The lockup writes "72.5 kg × 8" with a no-break space before the unit, so
  // the one figure-and-unit token is wider than the old "72.5kg" at large
  // text. The exercise page's records list put it in a narrow column beside
  // the date (120 dp at 360 dp wide and 2.0x text: "82.5 kg" is 124 dp), so
  // from 1.3x text the row stacks, with the same threshold the share screen
  // and the archetype picker use.
  test('the exercise records-list row stacks from 1.3x text', () => {
    // RE-POINTED (LOC-868, F-236): the records list is hairline FactRow rows now, not cards. The rule is
    // the same (the same 1.3x threshold the share screen and the archetype picker use): from 1.3x text a
    // row's value drops under its label so the set has the full width, and the screen draws its record
    // rows through that one row.
    const parts = read('src/components/exercise/DetailParts.js');
    expect(parts).toMatch(/const STACK_AT = 1\.3;/);
    expect(parts).toMatch(/const stacked = \(Number\(fontScale\) \|\| 1\) >= STACK_AT;/);
    expect(parts).toMatch(/factStacked: \{ flexDirection: 'column'/);
    // RE-POINTED (exercise detail merge): the record rows of the one exercise detail are the Records tab's cards and
    // rep-count rows, and the target card keeps the FactRow, so the stacking rule still reaches them.
    expect(read('src/components/exercise/TargetSection.js')).toMatch(/<FactRow\s/);
  });
});
