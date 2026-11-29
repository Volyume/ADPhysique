/**
 * LOC-768 round 3 (LOC-785): four defects the round 2 design review found in the 2a lane and the shared kit.
 * Each test fails on the round 2 candidate 45abd8932 and passes once the producer is fixed.
 *
 *   42  the logger's "Last" figure keeps one line at 2.0x text (the one set-row producer, not per frame)
 *   43  "Show full name" shows only under a name that is actually cut (the one ClampedName producer)
 *   44  the unit is written "lb", lower case like "kg", everywhere the preview writes it
 *   45  the Body metrics chart keeps its width at 2.0x: no label gutter, the labels sit inside the plot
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
const texts = (r) => hosts(r).filter((n) => n.type === 'Text').map((n) => [].concat(n.props.children).flat(3).join(''));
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
      expect([].concat(last.props.children).join('')).toMatch(/^\d+(\.\d+)? kg × \d+$/);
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

describe('item 45: Body metrics keeps the chart width at 2.0x text', () => {
  const chart = (scale) => withWindow(360, scale, () => render(<LineChart points={W.TREND_SERIES} xLabels={['a', 'b']} unit="kg" />));
  test('at 2.0x there is no label gutter beside the plot, and the labels sit inside it', () => {
    const r = chart(2);
    const scales = byTestId(r, 'chart-y-scale');
    expect(scales).toHaveLength(1);
    const outer = hostParent(scales[0]);
    // The scale is a child of the plot's own box (the one the line is drawn in), not a column of its own.
    expect(hostChildren(outer).some((c) => c.props.testID !== 'chart-y-scale')).toBe(true);
    expect(flat(scales[0]).position).toBe('absolute');
    expect(flat(scales[0]).width).toBeUndefined();
    // The overlay spans the plot, so a label is never squeezed to an ellipsis ("92...").
    expect([flat(scales[0]).left, flat(scales[0]).right]).toEqual([0, 0]);
  });
  test('at 2.0x fewer labels are drawn than at 1.0x, and every one is a tick of the same scale', () => {
    const label = (r) => byTestId(r, 'chart-y-scale')[0].findAll((n) => typeof n.type === 'string' && n.type === 'Text').map((n) => [].concat(n.props.children).join(''));
    const at1 = label(chart(1));
    const at2 = label(chart(2));
    expect(at2.length).toBeLessThan(at1.length);
    expect(at2.length).toBeGreaterThan(0);
    for (const t of at2) expect(at1).toContain(t);
  });
  test('at 1.0x the scale keeps its own column (unchanged)', () => {
    const scale = byTestId(chart(1), 'chart-y-scale')[0];
    expect(flat(scale).width).toBeGreaterThan(0);
  });
});
