/**
 * LOC-872 (LOC-855 piece 15), lane 1: numbers and formatters. Pins, against the
 * real modules and the real source, what the sweep fixed so it cannot drift back:
 *
 *   F-294  a count times a length is written with the shared multiplication
 *          sign ("4 × 60 min"), never the letter x (planFit, custom food)
 *   F-424  one plural helper; the files of this lane hand-write no
 *          `n === 1 ? 'x' : 'xs'` and the count never rises
 *   F-250  the unit is drawn smaller than its figure at every real SetLockup
 *          call site's resolved style
 *   F-249  a right-hand column of figures (the diary entry macro line) is tabular
 *   F-207  no hand-built "kg x", "Nkg", " - " join or "Sept" in this lane's files
 */
import fs from 'fs';
import path from 'path';
import { StyleSheet, Text } from 'react-native';
import { create, act } from 'react-test-renderer';

import { alternativeCopy, keepChoiceCopy } from '../lib/planFit';
import { TIMES } from '../lib/format';
import SetLockup from '../components/SetLockup';

const ROOT = path.join(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

describe('F-294: "N × label" uses the shared multiplication sign', () => {
  test.each(['longer_sessions', 'fewer_sessions', 'more_sessions'])('%s label', (kind) => {
    const { label } = alternativeCopy({ kind, daysPerWeek: 4, sessionLengthMinutes: 60 });
    expect(label).toBe(`4${TIMES}60 min`);
    expect(label).not.toMatch(/\dx\d| x /);
  });

  test('the keep-my-choice label', () => {
    expect(keepChoiceCopy({ daysPerWeek: 3, sessionLengthMinutes: 45 }).label).toBe(`3${TIMES}45 min`);
  });

  test('the custom-food serving multiple reads "(2 × slice)" through the constant', () => {
    const src = read('screens/AddCustomFoodScreen.js');
    expect(src).not.toMatch(/\} x \$\{label\}/);
    expect(src).toContain('${TIMES}${label}');
  });
});

// The same pattern the lane guard counts: a noun made plural by hand.
const HAND_PLURAL = /[=!]==? ?1\)? \? ['"`][^'"`$]*['"`] : ['"`][^'"`$]*['"`]/g;
const LANE_FILES = [
  'lib/displayFormat.js', 'lib/sessionSetFormat.js', 'lib/planFit.js',
  'screens/AddCustomFoodScreen.js', 'screens/WorkoutHistoryScreen.js',
  // RE-POINTED (LOC-1095 combine): main (LOC-970) retired HistorySheet.js; its successor is exerciseDetail/HistoryBody.js.
  'components/workout/exerciseDetail/HistoryBody.js', 'screens/ExerciseDetailScreen.js',
  'screens/BlockReflectionScreen.js', 'screens/LiftProgressScreen.js',
];

describe('F-424: hand-written plurals do not return in this lane', () => {
  test('no lane file writes a noun plural ternary', () => {
    const found = {};
    for (const f of LANE_FILES) {
      const hits = read(f).match(HAND_PLURAL) || [];
      if (hits.length) found[f] = hits;
    }
    // The ceiling is zero: every noun plural in these files goes through plural().
    expect(found).toEqual({});
  });

  test('the sites that had one now call the shared helper', () => {
    for (const f of ['lib/sessionSetFormat.js', 'screens/LiftProgressScreen.js', 'components/workout/exerciseDetail/HistoryBody.js', 'lib/planFit.js']) {
      expect(read(f)).toMatch(/\bplural\(/);
    }
  });

  test('LiftProgress axis never reads "1 weeks ago"', () => {
    expect(read('screens/LiftProgressScreen.js')).toContain("plural(series.length - 1, 'week')");
  });
});

describe('F-250: the unit is smaller than its figure at every real call site', () => {
  const { resolveTheme, redesignTokens, type } = require('../styles/theme');
  const { designRole } = require('../styles/designRole');
  const flatten = (s) => Object.assign({}, ...[].concat(s).flat(4).filter(Boolean));
  const t = resolveTheme({ theme: 'dark' });

  // The style each call site passes, resolved the way the site resolves it.
  const SITES = {
    'summary exercise rows (SummaryExerciseRows setStyle)': () => designRole('valueSmall', t.colors.textPrimary).style,
    'Lifts last-set line (LiftProgressScreen detailStyle)': () => StyleSheet.flatten(designRole('detail', t.colors.textSecondary).style),
    'Lifts headline (LiftProgressScreen valueStyle)': () => StyleSheet.flatten(designRole('value', t.colors.textPrimary).style),
    'records list value (HistorySheet rowValue)': () => [{ ...t.type.num('bodyStrong'), color: t.colors.textPrimary }],
    'records table cell (HistorySheet cellStrong)': () => ({ ...t.type.num('bodyStrong') }),
    'warm-up and bar options (SessionSheets sheetOptionLabel)': () => [{ ...t.type.bodyStrong, color: t.colors.textPrimary }],
  };

  test.each(Object.keys(SITES))('%s', (site) => {
    const style = SITES[site]();
    const figureSize = Number(flatten(style).fontSize);
    // the call site really passes a size (else the lockup falls back to its fixed 13 px)
    expect(Number.isFinite(figureSize) && figureSize > 0).toBe(true);
    let tree;
    act(() => { tree = create(<SetLockup weight={72.5} reps={8} units="kg" style={style} />); });
    const texts = tree.root.findAllByType(Text);
    const unit = texts.find((n) => /^ ?\s?kg$|^ kg$|^ kg$/.test(String(n.props.children).replace(/,/g, '')) || (Array.isArray(n.props.children) && n.props.children.join('').trim() === 'kg'));
    expect(unit).toBeTruthy();
    const unitSize = Number(flatten(unit.props.style).fontSize);
    expect(unitSize).toBeLessThan(figureSize);
    expect(flatten(texts[0].props.style).fontVariant).toEqual(['tabular-nums']);
  });

  test('the exercise history row draws its unit through the numeral lockup, not a bare string', () => {
    // ExerciseDetailScreen history rows describe sets as text (summariseExerciseSets), so there is
    // no separate unit to size; the page's own figures use Numeral/DisplayFigure (pinned in
    // ExerciseDetailScreen.loc868.test.js). This guard keeps the old inline "{weight}{units} x {reps}" gone.
    expect(read('screens/ExerciseDetailScreen.js')).not.toMatch(/\{s\.weight\}\{units\} x /);
  });
  void redesignTokens; void type;
});

describe('F-249: the diary entry figure column is tabular', () => {
  // RE-POINTED (LOC-872 rebase on LOC-865): the Diary row no longer prints the
  // "9 P · 47 C · 5 F" line (the macros moved into the entry sheet), so the
  // column that must line up is the right-aligned kcal figure.
  test('the entry figure is drawn with tabular numerals and right-aligned', () => {
    expect(read('components/food/EntryRow.js')).toMatch(/figure: \{[^}]*textAlign: 'right'[^}]*fontVariant: \['tabular-nums'\]/);
  });
});

describe('F-207: no hand-built set or weight strings in this lane', () => {
  test.each(LANE_FILES.filter((f) => f !== 'lib/displayFormat.js'))('%s', (f) => {
    const code = read(f)
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .split('\n')
      .filter((l) => !/^\s*(\/\/|\*|\/\*)/.test(l))
      .join('\n');
    expect(code).not.toMatch(/kg x |\bkg x\b|[0-9]kg\b|\$\{[^}]*\}kg\b/);
    expect(code).not.toMatch(/\bSept\b/);
    expect(code).not.toMatch(/\} - \$\{/);
  });
});
