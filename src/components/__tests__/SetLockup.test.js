/**
 * P1-07 (L7): the drawn half of the numeral lockup. A set is written by one
 * helper (kgByReps, via setParts) and drawn by one component (SetLockup):
 * the figure tabular SemiBold, the unit smaller in textSecondary, the x with
 * thin breaking spaces (U+2009; weight and unit stay glued with U+00A0). This
 * suite pins that the drawn text is character for character the string, that
 * the unit is its own run, smaller than the figure it sits beside, in the
 * secondary colour, that the figure carries the tabular face, and that the
 * logger's banners and the set sites go through the helper and the component.
 */
import fs from 'fs';
import path from 'path';
import { Text } from 'react-native';
import { create, act } from 'react-test-renderer';

import SetLockup from '../SetLockup';
import { kgByReps, setParts } from '../../lib/format';
import useTheme from '../../hooks/useTheme';

const flat = (node) => {
  if (node == null || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(flat).join('');
  return flat(node.props?.children);
};

const read = (p) => fs.readFileSync(path.join(__dirname, '..', '..', p), 'utf8');

const render = (props) => {
  let tree;
  act(() => { tree = create(<SetLockup {...props} />); });
  return tree;
};

// LOC-1115: unmount every tree when its test ends, so a mounted tree cannot slow the tests after it.
require('../../__tests__/helpers/autoUnmount').installAutoUnmount();

describe('SetLockup draws exactly what kgByReps writes', () => {
  const cases = [
    [72.5, 8, {}],
    [100, 5, { units: 'lbs' }],
    [1625, 1, {}],
    [0, 12, {}],
    [40, 8, { assisted: true }],
    [72.5, null, {}],
    [137.5, 15, { showUnit: false }],
    [137.5, 15, { showUnit: false, compact: true }],
  ];
  test.each(cases)('weight %p reps %p %j', (weight, reps, opts) => {
    const tree = render({ weight, reps, ...opts });
    const outer = tree.root.findAllByType(Text)[0];
    expect(flat(outer.props.children)).toBe(kgByReps(weight, reps, opts));
    expect(setParts(weight, reps, opts).text).toBe(kgByReps(weight, reps, opts));
  });

  test('a set with nothing to show draws nothing', () => {
    const tree = render({ weight: null, reps: null });
    expect(tree.toJSON()).toBeNull();
  });

  test('the unit is its own smaller run in textSecondary and the figure is tabular SemiBold', () => {
    let seen;
    function Probe() { seen = useTheme(); return null; }
    act(() => { create(<Probe />); });
    const tree = render({ weight: 72.5, reps: 8 });
    const texts = tree.root.findAllByType(Text);
    const outer = texts[0];
    const unit = texts.find((n) => flat(n.props.children) === ' kg');
    expect(unit).toBeTruthy();
    const flatten = (s) => Object.assign({}, ...[].concat(s).flat(3).filter(Boolean));
    expect(flatten(unit.props.style).color).toBe(seen.colors.textSecondary);
    // no style passed: only the fallback size applies
    expect(flatten(unit.props.style).fontSize).toBe(seen.type.unit.fontSize);
    const figure = flatten(outer.props.style);
    expect(figure.fontVariant).toEqual(['tabular-nums']);
    expect(figure.fontWeight).toBe('600');
  });

  // L7 "unit smaller": the unit is sized from the figure it sits beside, so it
  // is smaller than that figure at EVERY size a call site draws, not only
  // against one numeral role. Finding of the review of 96a9507d3: the summary
  // chip draws its figure at 11 px while the unit was a fixed 13 px.
  test.each([9, 10, 11, 12, 13, 14, 16, 18, 20, 22, 24, 28, 32, 40])(
    'a figure of %ipx gets a smaller unit',
    (size) => {
      const tree = render({ weight: 72.5, reps: 8, style: { fontSize: size } });
      const texts = tree.root.findAllByType(Text);
      const unit = texts.find((n) => flat(n.props.children) === '\u00a0kg');
      const flatten = (st) => Object.assign({}, ...[].concat(st).flat(3).filter(Boolean));
      const unitSize = flatten(unit.props.style).fontSize;
      expect(unitSize).toBeLessThan(size);
      expect(unitSize).toBeGreaterThanOrEqual(Math.min(10, size - 1));
    },
  );

  test('the sizes the sets are really drawn at all get a smaller unit (summary chip 11, history set 13, PR tile, list value, headline)', () => {
    const { unitFontSize, type, fontSize } = require('../../styles/theme');
    const drawn = {
      'summary chip': type.num('caption').fontSize,
      'history set': fontSize.sm,
      'warm-up option': type.label.fontSize,
      'PR tile': type.num('title').fontSize,
      'records list value': type.num('bodyStrong').fontSize,
      'Lifts headline': type.numLg.fontSize,
    };
    for (const [site, size] of Object.entries(drawn)) {
      expect({ site, smaller: unitFontSize(size) < size }).toEqual({ site, smaller: true });
    }
    expect(unitFontSize(11)).toBe(10);
    expect(unitFontSize(16)).toBe(14);
    expect(unitFontSize(24)).toBe(20);
  });

  test('every site that draws a SetLockup passes the style its figure is drawn in', () => {
    // RE-POINTED (LOC-868, F-236): ExerciseDetailScreen draws its sets through the kit's numeral lockup
    // (Numeral, DisplayFigure: the figure, its smaller unit, the rest), pinned in
    // ExerciseDetailScreen.loc868.test.js, no longer through SetLockup.
    const files = [
      // RE-POINTED (LOC-868, piece 11): the summary's exercise rows moved to SummaryExerciseRows.
      'components/workout/summary/SummaryExerciseRows.js', 'screens/LiftProgressScreen.js',
      // RE-POINTED (LOC-970): HistorySheet is retired; the exercise detail's History tab draws its sets through the
      // kit's numeral lockup (SetCell in exerciseDetail/parts.js: the figure at display size, the unit smaller beside it).
      // RE-POINTED (slice W, 2026-12-18): SessionSheets left this list; its only SetLockup was the warm-up ramp sheet, now gone.
    ];
    for (const f of files) {
      const src = read(f);
      const tags = src.match(/<SetLockup\b[^>]*?(?:\/>)/g) || [];
      expect(tags.length).toBeGreaterThan(0);
      for (const tag of tags) expect({ f, tag, hasStyle: /\bstyle=/.test(tag) }).toEqual({ f, tag, hasStyle: true });
    }
  });

  // A caller that caps text size (the theme steers large numerals to
  // fontScaleCaps.numeral) caps the whole lockup: the unit is a nested house
  // Text, which would otherwise set its own reading cap (2.0) and scale past
  // the figure it sits beside. Review of e830ac4f3, finding 2.
  test('the unit carries the same text-size cap as the figure', () => {
    const tree = render({ weight: 72.5, reps: 8, style: { fontSize: 24 }, maxFontSizeMultiplier: 1.15 });
    const texts = tree.root.findAllByType(Text);
    const outer = texts[0];
    const unit = texts.find((n) => flat(n.props.children) === '\u00a0kg');
    expect(outer.props.maxFontSizeMultiplier).toBe(1.15);
    expect(unit.props.maxFontSizeMultiplier).toBe(1.15);
  });

  // AC-0.4: the unit is drawn in colors.textSecondary of whichever theme is
  // live (the component reads it from useTheme, pinned above). That token is
  // what must pass in the light theme too, on every surface a set sits on, so
  // the smaller unit stays legible and carries no meaning by colour alone (the
  // text "kg" is the cue). Same relative-luminance formula as theme.test.js.
  test('the unit colour passes 4.5:1 on every light and dark surface', () => {
    const { resolveTheme } = require('../../styles/theme');
    const lum = (hex) => {
      const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
        .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
      return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
    };
    const ratio = (a, b) => {
      const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
      return (hi + 0.05) / (lo + 0.05);
    };
    for (const theme of ['light', 'dark']) {
      const { colors } = resolveTheme({ theme });
      for (const s of ['background', 'surface', 'surfaceElevated', 'surface2', 'surface3']) {
        expect({ theme, s, ok: ratio(colors.textSecondary, colors[s]) >= 4.5 }).toEqual({ theme, s, ok: true });
      }
    }
  });

  // L13 / R-22 stacking rule: the weight and its unit never part (no-break
  // space); the only places a set may break are the thin spaces round the ×,
  // so in a narrow tile or at the largest text size the reps drop to the next
  // line ("82.5 kg ×" then "6", or "82.5 kg" then "× 6" if even that does not
  // fit) instead of the set running out of its box, as the baseline's plain
  // "kg x 6" wrapped.
  test('a set breaks only round the ×, never between the weight and its unit', () => {
    const set = kgByReps(72.5, 8);
    expect(set).toBe('72.5\u00a0kg\u2009\u00d7\u20098');
    expect(set.match(/[ \t\u2009]/g)).toEqual(['\u2009', '\u2009']);
    expect(set.indexOf('\u2009')).toBe(set.indexOf('\u00d7') - 1);
    // an assisted set keeps its word with the unit, so it still breaks only round the ×
    expect(kgByReps(40, 8, { assisted: true }).match(/[ \t\u2009]/g)).toEqual([' ', '\u2009', '\u2009']);
  });
});

describe('the sites that write or draw a set use the one helper and the one component', () => {
  const read = (p) => fs.readFileSync(path.join(__dirname, '..', '..', p), 'utf8');

  test('the logger banners no longer hand-build "reps @ 20kg"', () => {
    const src = read('screens/ActiveWorkoutScreen.js');
    expect(src).not.toMatch(/reps @|\} reps\$\{[^}]*@/);
    // RE-POINTED (LOC-1090, F-174): the banners write the stored kilograms through showSet (lib/gymLoad), which
    // converts for a pound user and calls kgByReps for the writing, so the set is still written by the one producer.
    // RE-POINTED (24 Dec 2026): the per-side banner words its set by the exercise's kind (perSideText), so a timed set is no
    // longer written as reps; a weight and reps set still comes from showSet.
    expect(src).toContain('${perSideText(perSide)}. Same on your other side');
    expect(src).toMatch(/function perSideText\(\{ weight, reps \}\) \{[\s\S]{0,260}setTableKind === 'weight_reps' && showSet\(weight, reps, loadUnit\)/);
    expect(src).toContain('showSet(cluster.weight');
  });

  test('weight-only strings in History, the exercise page, block review, Year of Lifts and the logger go through kg()', () => {
    // RE-POINTED (LOC-970): HistorySheet is retired. The exercise detail (History and Records tabs) writes every
    // weight and set through its one local producer, which is lib/format's kg and kgByReps.
    // RE-POINTED (LOC-1090, F-174): the producer converts stored kilograms for a pound user (gymLoad showLoad and
    // showSet), and those call kg and kgByReps for the writing; a kilogram user gets the same text as before.
    expect(read('components/workout/exerciseDetail/parts.js')).toContain('return showLoad(weight, units);');
    expect(read('components/workout/exerciseDetail/parts.js')).toContain('return showSet(weight, reps, units);');
    // RE-POINTED (exercise detail merge): the old trend tooltip is gone; the chart's own tooltip and the History and
    // Records bodies write every weight through parts.js weightText (pinned just above), so no hand-joined figure remains.
    expect(read('components/workout/exerciseDetail/HistoryBody.js')).toContain('weightText(');
    // RE-POINTED (LOC-868, F-245): the narrative's own `kg(tonnage, { units })` sentence is gone (it
    // restated the stat); the "Total weight lifted" stat is the one tonnage figure.
    expect(read('screens/BlockReflectionScreen.js')).toContain('loadTotal(data.tonnage, units)');
    expect(read('screens/LiftProgressScreen.js')).toContain('kg(Math.max(0, level.nextTarget - Number(bestE1rm)), { units, maxDp: 1 })');
    expect(read('screens/YearOfLiftsScreen.js')).toContain('loadTotal(lifetime.tonnage, u)');
    // RE-POINTED (LOC-1090, F-174): the warm-up words go through showLoad (gymLoad), which writes with kg().
    // (Slice W: the ramp sheet in SessionSheets is gone; the screen's own line is the one that remains.)
    // RE-POINTED (Smart warm-up, 2026-12-24): the screen's own warm-up line is gone; the warm-up's target weight is
    // written in lib/smartWarmup.js, still through showLoad.
    expect(read('lib/smartWarmup.js')).toContain('showLoad(target, unit)');
  });

  test('no screen or component writes a lifted weight as "<figure> <units>" by hand (plain space, no grouping)', () => {
    const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => {
      const f = path.join(d, e.name);
      if (e.isDirectory()) return e.name === '__tests__' ? [] : walk(f);
      return e.name.endsWith('.js') ? [f] : [];
    });
    const root = path.join(__dirname, '..', '..');
    // Left on purpose, with the reason in the candidate report: body weight and
    // body measurements on the gated body-metrics and photo surfaces (their own
    // one-decimal rule and stone display), and non-weight units ("ml", "g").
    const LEFT = new Set(['screens/BodyMetricsScreen.js', 'components/food/FoodRow.js']);
    const hits = [...walk(path.join(root, 'screens')), ...walk(path.join(root, 'components'))]
      .map((f) => path.relative(root, f))
      .filter((rel) => !LEFT.has(rel))
      // a template ("${x} ${units}") and JSX text ("{x} {units}", "{x}{units}")
      .filter((rel) => /\}\s\$\{(units|u)\}|\}\s?\{units\}/.test(fs.readFileSync(path.join(root, rel), 'utf8')));
    expect(hits).toEqual([]);
  });

  test('the lifted-weight strings in lib (chart takeaway, coach report, recomp lines) go through kg()', () => {
    expect(read('lib/chartWindows.js')).toContain("kg(n, { units: unit, maxDp: 1 })");
    expect(read('lib/chartWindows.js')).not.toMatch(/\$\{num1\(/);
    expect(read('lib/coachReport.js')).toContain('kg(recap.tonnage, { maxDp: 0, units: gu })');
    expect(read('lib/coachReport.js')).not.toContain('${p.value} kg');
    expect(read('lib/recompReframe.js')).toContain("kg(vm.lift.deltaKg)");
    expect(read('lib/recompReframe.js')).not.toMatch(/deltaKg\} kg|deltaLb\} lbs/);
  });

  // Round 4 (sweep by producer): the block lift gains, the session share
  // highlight, the routine's starting weight and the recomp hero figure were
  // the last lifted-weight displays that joined a number and a unit by hand.
  test('block lift gains, the share highlight and the routine start weight go through kg()', () => {
    expect(read('components/community/PostCard.js')).toContain('+${kg(w(l?.deltaKg ?? 0, l?.units)');
    expect(read('components/community/PostRow.js')).toContain('+${kg(viewerUnits ?');
    expect(read('lib/sessionShareData.js')).toContain('Lifted ${kg(more,');
    expect(read('screens/RoutineDetailScreen.js')).toContain('Start: {kg(routineExercise.startingWeight, { units })}');
    expect(read('screens/RoutineDetailScreen.js')).not.toContain('startingWeight} kg');
    expect(read('lib/recompReframe.js')).toContain('heroValue: weightFigure(');
  });

  test('weight-only strings in Community and History go through kg()', () => {
    expect(read('components/community/PostCard.js')).toContain('kg(w(p.previousBest)');
    expect(read('components/community/PostRow.js')).toContain('kg(w(p.previousBest)');
    // RE-POINTED (LOC-1090, F-174): the exercise detail's one producer is showLoad (gymLoad), which writes with kg().
    expect(read('components/workout/exerciseDetail/parts.js')).toContain('showLoad(weight, units)');
  });

  test('no screen or component glues the units label straight onto a figure ("33.3kg")', () => {
    const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => {
      const f = path.join(d, e.name);
      if (e.isDirectory()) return e.name === '__tests__' ? [] : walk(f);
      return e.name.endsWith('.js') ? [f] : [];
    });
    const root = path.join(__dirname, '..', '..');
    const hits = [...walk(path.join(root, 'screens')), ...walk(path.join(root, 'components'))]
      .filter((f) => /\}\$\{units\}/.test(fs.readFileSync(f, 'utf8')))
      .map((f) => path.relative(root, f));
    expect(hits).toEqual([]);
  });

  test.each([
    'components/workout/summary/SummaryExerciseRows.js',
    // RE-POINTED (LOC-868, F-236): ExerciseDetailScreen left this list, see the note above.
    // RE-POINTED (slice W): SessionSheets left this list with the warm-up ramp sheet, its only SetLockup.
    // RE-POINTED (LOC-970): HistorySheet left this list (retired); the detail's sets are drawn by SetCell.
  ])('%s draws a set with SetLockup', (file) => {
    expect(read(file)).toMatch(/<SetLockup\b/);
  });
});
