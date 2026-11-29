/**
 * LOC-768 round 3 (LOC-785): four defects the round 2 design review found in the 2a lane and the shared kit.
 * Each test fails on the round 2 candidate 45abd8932 and passes once the producer is fixed.
 *
 *   42  the logger's "Last" figure keeps one line at 2.0x text (the one set-row producer, not per frame)
 *   43  "Show full name" shows only under a name that is actually cut (the one ClampedName producer)
 *   44  the unit is written "lb", lower case like "kg", everywhere the preview writes it
 *   45  the Body metrics chart keeps its width at 2.0x (replaced by round 3b item 57: the labels sit in a gutter, never inside the plot)
 */
jest.mock('react-native-svg', () => require('./svgMock'));

import fs from 'fs';
import path from 'path';
import { Dimensions } from 'react-native';
import { create, act } from 'react-test-renderer';
import { FRAMES } from '../screens2a/frames';
import { Units } from '../b/settings/Display';
import { LineChart } from '../screens2a/ProgressScreens';
import { ClampedName, formatLoad, formatSet, nameIsCut, estimateNameLines } from '../kit';
import * as W from '../sampleWorld';
import { plain } from './plainText';

const render = (el) => { let r; act(() => { r = create(el); }); return r; };
/** Run `fn` with the phone's window at `width` and the system text size at `fontScale`. */
const withWindow = (width, fontScale, fn) => {
  const orig = Dimensions.get;
  Dimensions.get = (k) => ({ ...orig(k), width, fontScale });
  try { return fn(); } finally { Dimensions.get = orig; }
};
const deepFlat = (st) => (Array.isArray(st) ? st.reduce((a, x) => ({ ...a, ...deepFlat(x) }), {}) : st && typeof st === 'object' ? st : {});
const flat = (n) => deepFlat(n.props.style);
const hosts = (r) => r.root.findAll((n) => typeof n.type === 'string');
const texts = (r) => hosts(r).filter((n) => n.type === 'Text').map((n) => plain([].concat(n.props.children).flat(3).join('')));
const joined = (r) => texts(r).join(' | ');
const byTestId = (r, id) => hosts(r).filter((n) => n.props.testID === id);
const frame = (id) => FRAMES.find((f) => f.id === id);
const hostParent = (n) => { let p = n.parent; while (p && typeof p.type !== 'string') p = p.parent; return p; };
const hostChildren = (n) => n.findAll((c) => typeof c.type === 'string' && hostParent(c) === n);

describe('item 42: the logger "Last" figure stays on one line at 2.0x text', () => {
  const LOGGER_FRAMES = ['logger-mid', 'logger-pr', 'logger-keyboard', 'logger-rest'];
  const LAST = formatSet(...W.INCLINE_HISTORY[0].sets[0]);
  test.each(LOGGER_FRAMES)('%s at 2.0x: the figure is not a cell in the row beside the kg and reps fields', (id) => {
    const r = withWindow(360, 2, () => render(frame(id).make()));
    const lasts = byTestId(r, 'set-last');
    expect(lasts).toHaveLength(W.INCLINE_HISTORY[0].sets.length);
    for (const last of lasts) {
      const line = hostParent(last);
      // The figure's own line holds no editable field: it cannot be squeezed to a third of a row.
      expect(hostChildren(line).filter((c) => c.props.testID === 'field' || c.props.testID === 'field-focused')).toHaveLength(0);
      expect([].concat(last.props.children).join('')).toMatch(/^\d+(\.\d+)? kg × \d+$/);
      expect(flat(last).flex).toBeUndefined();
    }
    expect(texts(r)).toContain(LAST);
  });
  test('the column header drops "Last" when the figure moves under the set number', () => {
    const r = withWindow(360, 2, () => render(frame('logger-mid').make()));
    expect(texts(r).filter((t) => t === 'Last')).toHaveLength(W.INCLINE_HISTORY[0].sets.length);
    expect(texts(r)).toContain('Set');
  });
  test('at normal text the figure keeps its column in the row (unchanged)', () => {
    const r = withWindow(360, 1, () => render(frame('logger-mid').make()));
    const first = byTestId(r, 'set-last')[0];
    expect(hostChildren(hostParent(first)).filter((c) => c.props.testID === 'field' || c.props.testID === 'field-focused').length).toBeGreaterThan(0);
  });
});

describe('item 42, normal text: the figure keeps one line on a 360 phone too', () => {
  test('the Last cell has a fixed width the header shares, not a flex share of what is left', () => {
    const r = withWindow(360, 1, () => render(frame('logger-mid').make()));
    const cells = byTestId(r, 'set-last');
    expect(cells.length).toBeGreaterThan(0);
    for (const c of cells) {
      expect(flat(c).flex).toBeUndefined();
      expect(flat(c).width).toBeGreaterThanOrEqual(76);
      expect(flat(c).flexShrink).toBe(0);
    }
    const header = hosts(r).find((n) => n.type === 'Text' && [].concat(n.props.children).join('') === 'Last' && flat(n).width);
    expect(flat(header).width).toBe(flat(cells[0]).width);
  });
});

describe('item 43: "Show full name" shows only under a name that is cut', () => {
  const link = (r) => byTestId(r, 'full-name-control');
  test('a name that fits at 412 shows no link', () => {
    expect(nameIsCut(W.PROGRAMME, { fontSize: 26, width: 412 - 48, allowed: 2 })).toBe(false);
    expect(link(withWindow(412, 1, () => render(<ClampedName name={W.PROGRAMME} />)))).toHaveLength(0);
  });
  test.each(['train-default', 'mini-bar'])('%s at 412 shows the programme name with no link', (id) => {
    const r = withWindow(412, 1, () => render(frame(id).make()));
    expect(joined(r)).toContain(W.PROGRAMME);
    expect(joined(r)).not.toContain('Show full name');
  });
  test('a name the clamp cuts shows the link, and it folds the name again', () => {
    const r = withWindow(360, 1, () => render(<ClampedName name={W.PROGRAMME_LONG_A} siblings={W.PROGRAMMES} />));
    expect(link(r)).toHaveLength(1);
    act(() => link(r)[0].props.onPress());
    expect(joined(r)).toContain('Show fewer lines');
  });
  test('the same long name shows no link on a wide window at normal text, where two lines hold it', () => {
    expect(nameIsCut(W.PROGRAMME_LONG_A, { fontSize: 26, width: 700, allowed: 2 })).toBe(false);
  });
  test('the estimate counts a longer name as more lines', () => {
    expect(estimateNameLines('Men’s Physique', 26, 328)).toBe(1);
    expect(estimateNameLines(W.PROGRAMME_LONG_A, 26, 328)).toBeGreaterThan(2);
  });
});

describe('item 44: the unit is "lb", lower case like "kg"', () => {
  test('Settings, Units offers Stone, kg and lb', () => {
    const r = withWindow(412, 1, () => render(<Units />));
    const t = texts(r);
    expect(t).toEqual(expect.arrayContaining(['Stone', 'kg', 'lb']));
    expect(t).not.toContain('Lbs');
  });
  test('a load in pounds is written "lb"', () => {
    expect(formatLoad(82.5, 'lbs')).toBe('182 lb');
    expect(formatSet(82.5, 8, 'lbs')).toBe('182 lb × 8');
  });
  test('no preview source writes "Lbs" or "N lbs" as a label', () => {
    const files = [];
    const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).forEach((e) => {
      if (e.name === '__tests__') return;
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p); else if (p.endsWith('.js')) files.push(p);
    });
    walk(path.join(__dirname, '..'));
    const hits = files.filter((p) => /\bLbs\b|\d\s?lbs\b|\blbs`/.test(fs.readFileSync(p, 'utf8')));
    expect(hits).toEqual([]);
  });
});

// Item 45 (round 3) put the labels INSIDE the plot at 2.0x so the line kept its width. Round 3b item 57 (LOC-793, the CEO's
// ruling on LOC-792) replaced that: a label never sits where the line can cross it, so the scale is a gutter of its own at
// every size, as the live chart's is (BodyMetricsScreen.js:1316-1319). Item 45's own aim, a plot that keeps its width, is
// held below: the gutter is only as wide as the longest label needs, so the plot keeps most of the chart at 2.0x.
describe('item 45 (as replaced by item 57): Body metrics keeps the chart width at 2.0x text, with the labels in a gutter', () => {
  const chart = (scale) => withWindow(360, scale, () => render(<LineChart points={W.TREND_SERIES} xLabels={['a', 'b']} unit="kg" />));
  test('at 2.0x the scale is a column of its own beside the plot, not an overlay on it', () => {
    const r = chart(2);
    const scales = byTestId(r, 'chart-y-scale');
    expect(scales).toHaveLength(1);
    expect(flat(scales[0]).position).not.toBe('absolute');
    expect(flat(scales[0]).width).toBeGreaterThan(0);
    expect(byTestId(r, 'chart-plot')).toHaveLength(1);
    expect(hostParent(scales[0])).toBe(hostParent(byTestId(r, 'chart-plot')[0]));
  });
  test('at 2.0x the plot keeps more than half the chart width, and every tick of 1.0x is still labelled', () => {
    const label = (r) => byTestId(r, 'chart-y-scale')[0].findAll((n) => typeof n.type === 'string' && n.type === 'Text').map((n) => [].concat(n.props.children).join(''));
    expect(label(chart(2))).toEqual(label(chart(1)));
    const chartWidth = 360 - 2 * 16 - 16; // page sides at 360, the chart's own padding
    expect(flat(byTestId(chart(2), 'chart-y-scale')[0]).width).toBeLessThan(chartWidth / 2);
  });
  test('at 1.0x the scale keeps its own column (unchanged)', () => {
    const scale = byTestId(chart(1), 'chart-y-scale')[0];
    expect(flat(scale).width).toBeGreaterThan(0);
  });
});
