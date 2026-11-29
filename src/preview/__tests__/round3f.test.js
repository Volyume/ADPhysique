/**
 * LOC-768 round 3e check, fixes (LOC-802): the two defects of design items 63 and 64, each fixed at its producer.
 * Each test fails on the LOC-800 candidate 506985f96 and passes once the producer is fixed.
 *
 *   63  a figure and its unit are written one way in every sample: a space between them ("228 g", never "228g"); `T` then
 *       joins the pair so it never splits (items 60 and 61). The producers are the sample data and screens that typed
 *       `${grams}g`; they now go through the shared formatter (`formatGrams`, kit/format.js). A guard over every drawn
 *       frame fails when a figure is written straight against a unit.
 *   64  the coach review's stat cells each take their minimum width from their OWN label and figure, not from the widest
 *       of the set, so three stats that fit one row at 412 sit on one row; a cell that cannot fit moves whole.
 */
jest.mock('react-native-svg', () => require('./svgMock'));

import fs from 'fs';
import path from 'path';
import { Dimensions, StyleSheet } from 'react-native';
import { create, act } from 'react-test-renderer';
import { FRAMES } from '../screens2a/frames';
import { frames as FRAMES_2B } from '../b';
import { FrameShell } from '../b/frameKit';
import { titleCardWidth, formatGrams, formatSigned } from '../kit';
import { REVIEW } from '../b/coach/data';
import { plain } from './plainText';

const render = (el) => { let r; act(() => { r = create(el); }); return r; };
const withWindow = (width, fontScale, fn) => {
  const orig = Dimensions.get;
  Dimensions.get = (k) => ({ ...orig(k), width, fontScale });
  try { return fn(); } finally { Dimensions.get = orig; }
};
const hosts = (r) => r.root.findAll((n) => typeof n.type === 'string');
const frame = (id) => FRAMES.find((f) => f.id === id);
const frame2b = (id) => FRAMES_2B.find((f) => f.id === id);
const draw = (id) => render(frame(id) ? frame(id).make() : <FrameShell frame={frame2b(id)} />);
const ALL = [...FRAMES.map((f) => f.id), ...FRAMES_2B.map((f) => f.id)];
const textOf = (n) => [].concat(n.props.children).flat(3).join('');
const flat = (n) => StyleSheet.flatten(n.props.style) || {};
const drawnTexts = (r) => hosts(r).filter((n) => n.type === 'Text').map(textOf);
const labelsOf = (r) => hosts(r).map((n) => n.props.accessibilityLabel).filter((l) => typeof l === 'string');

// A figure written straight against a unit: a digit, then the unit with no space ("228g", "92kg", "30ml"). A percentage and a time
// ("45%", "6:30") are not units for this rule, and a unit that is a longer word ("5th", "3 grams") is not matched.
const UNIT_AGAINST_FIGURE = /\d(?:kg|g|mg|lbs?|oz|kcal|cal|kJ|ml|cm|mm|km|mi|mins?|sec|hrs?|reps?|sets?)(?![A-Za-z0-9])/;
const offences = (strings) => strings.filter((s) => UNIT_AGAINST_FIGURE.test(s));

describe('item 63: a figure and its unit are written with a space, from the shared formatter', () => {
  test('the guard reads a figure written against a unit, and nothing else', () => {
    for (const bad of ['228g', '57g · 2.47 g/kg', '(−28g)', '92kg', '1,992kcal', '250ml', '180cm', 'roughly 25 to 30g protein']) expect(UNIT_AGAINST_FIGURE.test(bad)).toBe(true);
    for (const ok of ['228 g', '57 g', '2.47 g/kg', '45%', '~24% of kcal', '6:30', '1,992 kcal', '92.4 kg', '3 sets', '5th', '30 grams', '5-minute guide', '0 g P', 'Version 3.2.0', 'Sep 2026']) expect(UNIT_AGAINST_FIGURE.test(ok)).toBe(false);
  });
  test('formatGrams writes "228 g" for a number and for an already signed figure, and nothing for a missing one', () => {
    expect(formatGrams(228)).toBe('228 g');
    expect(formatGrams(formatSigned(-28, 0))).toBe('−28 g');
    expect(formatGrams(null)).toBe('');
    expect(formatGrams(NaN)).toBe('');
  });
  test.each(['nutrition-targets', 'nutrition-targets-calm'])('%s writes its gram figures "228 g", "547 g", "78 g", "57 g" (what the rest of the samples write)', (id) => {
    const texts = drawnTexts(draw(id)).map(plain);
    expect(texts).toContain('228 g · 2.47 g/kg · ~24% of kcal');
    expect(texts).toContain('547 g · ~58% of kcal');
    expect(texts).toContain('78 g · ~18% of kcal');
    // the per-meal figure is a display text: the figure and its unit are two whole pieces in one row (item 61), "57" then "g"
    const row = hosts(draw(id)).find((n) => n.props.testID === 'display-figure' && /^57/.test(textOf(n.children[0])));
    expect(row.children.map((c) => textOf(c))).toEqual(['57', 'g']);
    expect(offences(texts)).toEqual([]);
  });
  test('the other gram figures the sweep found: the goal change summary and the education copy', () => {
    const summary = drawnTexts(draw('coach-goal-change-summary')).map(plain);
    for (const t of ['228 g', '547 g', '519 g', '(−28 g)', '78 g', '73 g', '(−5 g)']) expect(summary).toContain(t);
    const education = drawnTexts(draw('nutrition-education')).map(plain).join(' ');
    expect(education).toContain('25 to 30 g protein');
    expect(education).toContain('40 g carbs');
    expect(education).toContain('10 g fat');
  });
  test('a figure and its unit still never split: the space the sample writes is joined by T', () => {
    const texts = drawnTexts(draw('nutrition-targets'));
    expect(texts).toContain('228 g · 2.47 g/kg · ~24% of kcal'.replace('2.47 g/kg', '2.47 g/kg'));
  });
  test('guard: in no frame, at 1x or at 2.0x text, is any drawn text or screen-reader label a figure written against a unit', () => {
    const hits = [];
    for (const scale of [1, 2]) {
      for (const id of ALL) {
        const r = withWindow(360, scale, () => draw(id));
        for (const s of [...drawnTexts(r), ...labelsOf(r)]) if (UNIT_AGAINST_FIGURE.test(s)) hits.push(`${id} @${scale}x: ${s}`);
      }
    }
    expect([...new Set(hits)]).toEqual([]);
  });
  test('guard (producers): no preview source builds a figure and its unit with no space between them', () => {
    const offenders = [];
    const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).forEach((e) => {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) { if (e.name !== '__tests__') walk(p); return; }
      if (!/\.js$/.test(e.name)) return;
      fs.readFileSync(p, 'utf8').split('\n').forEach((line, i) => {
        // `${n}g` or `${n}kg` in a template, or a figure and unit typed together inside a string ("25 to 30g")
        if (/\$\{[^}]*\}(?:kg|g|mg|lbs?|oz|kcal|ml|cm|mm|km)(?![A-Za-z0-9])/.test(line) || /['"`][^'"`]*\d(?:kg|g|kcal|ml|cm)(?![A-Za-z0-9])[^'"`]*['"`]/.test(line)) offenders.push(`${path.relative(path.resolve(__dirname, '..'), p)}:${i + 1}`);
      });
    });
    walk(path.resolve(__dirname, '..'));
    expect(offenders).toEqual([]);
  });
});

describe('item 64: each coach review stat cell takes its minimum width from its own content', () => {
  const stats = REVIEW.stats;
  const own = (scale) => stats.map(([v, l]) => Math.max(titleCardWidth([l], 'detail', scale, 0), titleCardWidth([v], 'big', scale, 0)));
  const cells = (r) => {
    const labels = stats.map(([, l]) => l);
    const found = hosts(r).filter((n) => n.props.accessibilityLabel && labels.some((l) => n.props.accessibilityLabel.endsWith(` ${l}`)));
    expect(found).toHaveLength(stats.length);
    return found;
  };
  test('at 412 with 1x text: each cell\'s minimum width and basis equal its own content width, not the widest of the set', () => {
    const w = own(1);
    expect(new Set(w).size).toBeGreaterThan(1); // the three are unequal content: the old shared width would differ for at least two
    const c = cells(withWindow(412, 1, () => draw('coach-review')));
    c.forEach((cell, i) => {
      expect(flat(cell).minWidth).toBe(w[i]);
      expect(flat(cell).flexBasis).toBe(w[i]);
      expect(flat(cell).flexGrow).toBe(1);
    });
    expect(Math.min(...c.map((x) => flat(x).minWidth))).toBeLessThan(Math.max(...w));
  });
  test('the three drawn cells fit one row at 412 (page side 24, panel padding 14, gap 14), as they did before LOC-800', () => {
    const room = 412 - 2 * 24 - 2 * 14;
    const drawn = cells(withWindow(412, 1, () => draw('coach-review'))).map((c) => flat(c).minWidth);
    expect(drawn.reduce((a, b) => a + b, 0) + 2 * 14).toBeLessThanOrEqual(room);
    // the shared widest width, which LOC-800 gave to every cell, would not fit: that is the uneven two-plus-one
    expect(3 * Math.max(...own(1)) + 2 * 14).toBeGreaterThan(room);
  });
  test.each([[360, 1], [360, 2], [412, 1]])('at %i wide with %ix text: no cell is narrower than its own label or figure', (width, scale) => {
    const w = own(scale);
    const c = cells(withWindow(width, scale, () => draw('coach-review')));
    c.forEach((cell, i) => {
      expect(flat(cell).minWidth).toBeGreaterThanOrEqual(w[i]);
      expect(flat(cell).flexGrow).toBe(1);
    });
  });
  test('at 2.0x on 360 a cell that cannot fit beside the others needs a row of its own whole: the widest cell alone fills the room it is given', () => {
    const w = own(2);
    const room = 360 - 2 * 16 - 2 * 14;
    expect(w.reduce((a, b) => a + b, 0) + 2 * 14).toBeGreaterThan(room);
    expect(Math.max(...w)).toBeLessThanOrEqual(room); // wrapped whole, never clipped
  });
  test('the labels and figures are the live ones: none shortened, none shrunk', () => {
    expect(stats.map(([, l]) => l)).toEqual(['sessions', 'total sets', 'most trained']);
    const texts = drawnTexts(withWindow(412, 1, () => draw('coach-review')));
    for (const [v, l] of stats) { expect(texts).toContain(v); expect(texts).toContain(l); }
  });
});
