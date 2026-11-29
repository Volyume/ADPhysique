/**
 * LOC-768 round 3c check, fixes (LOC-798): the two defects of design items 59 and 60, each fixed at its producer.
 * Each test fails on the LOC-793 candidate 61e554811 and passes once the producer is fixed.
 *
 *   59  a trend chart draws a dot on every point when its series has six or fewer, as the live charts do
 *       (FoodInsightsScreen.js:501 and :622, `showDots={...Line.length <= 6}`), and marks no "latest" point (the live chart has none)
 *   60  a figure and its unit are one unbreakable unit: the text primitive joins them with a no-break space, so a line that
 *       runs out of room breaks beside the figure, never between it and "kg"
 */
jest.mock('react-native-svg', () => require('./svgMock'));

import fs from 'fs';
import path from 'path';
import { Dimensions } from 'react-native';
import { create, act } from 'react-test-renderer';
import { FRAMES } from '../screens2a/frames';
import { frames as FRAMES_2B } from '../b';
import { FrameShell } from '../b/frameKit';
import { LineChart } from '../screens2a/ProgressScreens';
import T, { joinFigureUnit } from '../kit/Type';
import * as W from '../sampleWorld';

const render = (el) => { let r; act(() => { r = create(el); }); return r; };
const withWindow = (width, fontScale, fn) => {
  const orig = Dimensions.get;
  Dimensions.get = (k) => ({ ...orig(k), width, fontScale });
  try { return fn(); } finally { Dimensions.get = orig; }
};
const hosts = (r) => r.root.findAll((n) => typeof n.type === 'string');
const byTestId = (r, id) => hosts(r).filter((n) => n.props.testID === id);
const frame = (id) => FRAMES.find((f) => f.id === id);
const frame2b = (id) => FRAMES_2B.find((f) => f.id === id);
const draw = (id) => render(frame(id) ? frame(id).make() : <FrameShell frame={frame2b(id)} />);
const ALL = [...FRAMES.map((f) => f.id), ...FRAMES_2B.map((f) => f.id)];
// The words on a frame as drawn, the no-break space left in: these tests are about that space.
const rawTexts = (r) => hosts(r).filter((n) => n.type === 'Text').map((n) => [].concat(n.props.children).flat(3).join(''));
const pointCount = (chart) => hosts({ root: chart }).find((n) => n.type === 'Polyline').props.points.split(' ').length;

describe('item 59: a trend chart draws a dot on every point when it has six or fewer', () => {
  test.each([[2], [3], [5], [6]])('a series of %i points draws %i dots, one per point, left to right', (n) => {
    const r = render(<LineChart points={Array.from({ length: n }, (_, i) => 90 + i)} unit="kg" />);
    const dots = byTestId(r, 'chart-dot');
    expect(dots).toHaveLength(n);
    const lefts = dots.map((d) => parseFloat(d.props.style.left));
    expect([...lefts].sort((a, b) => a - b)).toEqual(lefts);
    expect(new Set(lefts).size).toBe(n);
  });
  test('a series of seven or more draws no dots, and no point is singled out as the latest', () => {
    const r = render(<LineChart points={[1, 2, 3, 4, 5, 6, 7]} unit="kg" />);
    expect(byTestId(r, 'chart-dot')).toHaveLength(0);
    expect(hosts(r).filter((n) => n.type === 'Circle')).toHaveLength(0);
  });
  test.each(['nutrition-food-insights', 'nutrition-food-insights-calm'])('%s: the calorie and the protein chart each mark every logged day', (id) => {
    const r = draw(id);
    const charts = byTestId(r, 'trend-chart');
    expect(charts).toHaveLength(2);
    const logged = W.foodDaysIn(W.TRAILING_WEEK).length;
    expect(logged).toBeGreaterThanOrEqual(2);
    expect(logged).toBeLessThanOrEqual(6);
    for (const c of charts) {
      expect(pointCount(c)).toBe(logged);
      expect(c.findAll((n) => typeof n.type === 'string' && n.props.testID === 'chart-dot')).toHaveLength(logged);
    }
  });
  test('sweep: in every frame, every trend chart has a dot per point when it has six or fewer, none otherwise, and never a circle in the plot', () => {
    let charts = 0;
    for (const id of ALL) {
      const r = draw(id);
      for (const c of byTestId(r, 'trend-chart')) {
        charts += 1;
        const n = pointCount(c);
        expect([id, c.findAll((x) => typeof x.type === 'string' && x.props.testID === 'chart-dot').length]).toEqual([id, n <= 6 ? n : 0]);
        expect([id, c.findAll((x) => x.type === 'Circle').length]).toEqual([id, 0]);
      }
    }
    expect(charts).toBeGreaterThanOrEqual(4);
  });
  test('sweep guard: LineChart is the one preview chart producer, and it follows the live rule by name', () => {
    const src = fs.readFileSync(path.resolve(__dirname, '../screens2a/ProgressScreens.js'), 'utf8');
    expect(src).toMatch(/CHART_DOT_MAX_POINTS = 6/);
    expect(src).toMatch(/points\.length <= CHART_DOT_MAX_POINTS/);
    expect(src).not.toMatch(/<Circle/);
  });
});

describe('item 60: a figure and its unit never split across lines', () => {
  const PAIR = /\d (?:kg|lbs?|kcal|g|cm|mins?|reps?|sets?|%)(?![A-Za-z0-9])/;
  test('the History rows on Body metrics write the weight as one unbreakable figure and unit', () => {
    for (const id of ['body-metrics', 'body-metrics-calm', 'body-metrics-flag']) {
      const rows = rawTexts(draw(id)).filter((t) => /^[A-Z][a-z]{2} \d{1,2} [A-Z][a-z]{2} · /.test(t));
      expect(rows.length).toBeGreaterThanOrEqual(3);
      for (const t of rows) expect([id, t]).toEqual([id, expect.stringMatching(/ · \d+(\.\d+)? kg$/)]);
    }
  });
  test.each([['92.4 kg', '92.4 kg'], ['2,177 kcal remaining', '2,177 kcal remaining'], ['30 g or more', '30 g or more'], ['84 cm', '84 cm'], ['5 reps', '5 reps'], ['2,000 kcal/day', '2,000 kcal/day'], ['34 kg × 8', '34 kg × 8']])('"%s" is joined as one unit', (from, to) => {
    expect(joinFigureUnit(from)).toBe(to);
  });
  test('JSX pieces such as {n} kg are read as the one string they draw', () => {
    const r = render(<T>{92.4} kg</T>);
    expect(rawTexts(r)).toEqual(['92.4\u00A0kg']);
  });
  test.each(['30 grams', '5 gentle days', '4 of 5', 'Week 3 goal', 'Meal 2 added'])('"%s" is left alone: a word that only starts like a unit is not one', (s) => {
    expect(joinFigureUnit(s)).toBe(s);
  });
  test('sweep: no frame, at any text size, prints a figure and its unit with a space a line can break at', () => {
    const hits = [];
    let figures = 0;
    for (const scale of [1, 2]) {
      for (const id of ALL) {
        const r = withWindow(360, scale, () => draw(id));
        for (const t of rawTexts(r)) {
          figures += (t.match(/\d (?:kg|lbs?|kcal|g|cm|mins?|reps?|sets?|%)/g) || []).length;
          if (PAIR.test(t.replace(/ /g, '~'))) hits.push(`${id}@${scale}x: ${t.slice(0, 80)}`);
        }
      }
    }
    expect(hits).toEqual([]);
    expect(figures).toBeGreaterThan(200);
  });
});
