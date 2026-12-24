/**
 * What each workout design prints: the main number the person chose, the
 * Muscles and All PRs cards, and the sticker. The draw runs for real on a
 * recording canvas (sessionCardLayout.test.js's approach).
 */
import { drawShareCard, drawSticker } from '../drawShareCard';
import { BODY_FIGURE } from '../../../components/BodyDiagramHeatmap';

const stubFont = (px) => ({
  getSize: () => px,
  getGlyphIDs: (str) => new Array(String(str).length).fill(1),
  getGlyphWidths: (ids) => ids.map(() => px * 0.55),
});
const Skia = {
  Paint: () => ({ setAntiAlias() {}, setColor(c) { this.c = c; }, setStyle() {}, setStrokeWidth() {}, setShader() {}, setAlphaf() {} }),
  Color: (c) => c,
  XYWHRect: (x, y, w, h) => ({ x, y, w, h }),
  RRectXY: (rect) => ({ rect }),
  Font: (_tf, px) => stubFont(px),
  Shader: { MakeLinearGradient: () => ({}), MakeRadialGradient: () => ({}) },
  Path: { MakeFromSVGString: (d) => d },
};
function record(draw, params) {
  const out = { texts: [], paths: [], panels: 0, errors: [] };
  const canvas = new Proxy({}, {
    get: (_t, key) => {
      if (key === 'drawText') return (str, x, y, p, f) => out.texts.push({ str, x, y, size: f.getSize(), color: p.c });
      if (key === 'drawPath') return (d, p) => out.paths.push({ d, color: p.c });
      if (key === 'drawRRect') return () => { out.panels += 1; };
      return () => undefined;
    },
  });
  draw(canvas, { Skia, width: 1080, params: { ...params, onDrawError: (e) => out.errors.push(e) }, typefaces: { regular: {}, bold: {} }, wordmark: null });
  expect(out.errors).toEqual([]);
  out.strings = out.texts.map((t) => t.str);
  out.biggest = out.texts.reduce((a, b) => (b.size > a.size ? b : a)).str;
  return out;
}
const SESSION = {
  cardType: 'session', sessionName: 'Push', showVolume: true, tonnage: 9340, workingSets: 18, duration: 52,
  exerciseCount: 6, prCount: 3, units: 'kg', aspect: 'square', topLifts: [],
};
const card = (over) => record(drawShareCard, { ...SESSION, ...over });
const sticker = (over) => record(drawSticker, { ...SESSION, ...over });

describe('the main number', () => {
  test.each([['total', '9,340'], ['bests', '3'], ['sets', '18']])('%s leads the card, and is not said again', (mainNumber, value) => {
    const r = card({ mainNumber });
    expect(r.biggest).toBe(value);
    expect(r.strings.filter((s) => s === value)).toHaveLength(1);
    ['9,340', '3', '18', '52'].forEach((v) => expect(r.strings).toContain(v));
  });
  test('a choice this workout has no number for falls back, never to an empty or zero hero', () => {
    expect(card({ mainNumber: 'total', showVolume: false }).biggest).toBe('3');
    expect(card({ mainNumber: 'bests', prCount: 0 }).biggest).toBe('9,340');
  });
  test('the total switched off is printed nowhere, on the card or the sticker', () => {
    [card, sticker].forEach((draw) => expect(draw({ mainNumber: 'total', showVolume: false }).strings).not.toContain('9,340'));
  });
});

describe('Muscles', () => {
  const muscles = [{ key: 'chest', name: 'Chest', sets: 9, share: 1 }, { key: 'triceps', name: 'Triceps', sets: 4, share: 0.44 }];
  test('names the muscles with their sets, and only those are amber', () => {
    const r = card({ cardType: 'muscles', muscles, figure: BODY_FIGURE });
    expect(r.strings).toEqual(expect.arrayContaining(['Chest', '9', 'Triceps', '4']));
    const amber = new Set(r.paths.filter((p) => /245,166,35/.test(p.color)).map((p) => p.d));
    const chosen = [...BODY_FIGURE.front.muscles, ...BODY_FIGURE.back.muscles].filter(([k]) => k === 'chest' || k === 'triceps').map(([, d]) => d);
    expect(amber).toEqual(new Set(chosen));
  });
});

describe('All PRs', () => {
  const records = Array.from({ length: 24 }, (_, i) => ({ exerciseName: `Lift ${i + 1}`, weight: 50 + i, reps: 8 }));
  test('three records all show', () => {
    expect(card({ cardType: 'records', records: records.slice(0, 3) }).strings).toEqual(expect.arrayContaining(['Lift 1', 'Lift 2', 'Lift 3']));
  });
  test('more than fit are counted, never dropped in silence', () => {
    const { strings } = card({ cardType: 'records', prCount: 24, records });
    const shown = strings.filter((s) => /^Lift \d/.test(s)).length;
    expect(shown).toBeLessThan(24);
    expect(strings).toContain(`and ${24 - shown} more`);
  });
});

describe('the sticker', () => {
  test('light and dark text have nothing behind them; a panel, or no choice, has the panel', () => {
    expect(sticker({ stickerStyle: 'light' }).panels).toBe(0);
    expect(sticker({ stickerStyle: 'dark' }).panels).toBe(0);
    expect(sticker({ stickerStyle: 'panel' }).panels).toBe(2);
    expect(sticker({}).panels).toBe(2);
  });
  test('a PR carries its reps, and the previous best only when it is on', () => {
    const pr = { cardType: 'pr', exerciseName: 'Bench', weight: 25, reps: 10, units: 'kg', showPRWeight: true, previousBest: 22.5 };
    expect(sticker({ ...pr, showPrevBest: true }).strings.join('')).toMatch(/×\u200910.*Previous best/);
    expect(sticker({ ...pr, showPrevBest: false }).strings.join('')).not.toMatch(/Previous best/);
  });
});

// The lead's notes on the cards, 2026-12-24.
describe('long lists and tall formats', () => {
  const many = Array.from({ length: 12 }, (_, i) => ({ key: `m${i}`, name: `Muscle ${i + 1}`, sets: 12 - i, share: (12 - i) / 12 }));
  test.each(['square', 'portrait', 'story', 'sticker'])('twelve muscles on %s: at most six rows, most sets first, the rest counted', (aspect) => {
    const r = (aspect === 'sticker' ? sticker : card)({ cardType: 'muscles', muscles: many, figure: BODY_FIGURE, aspect });
    const names = r.strings.filter((s) => /^Muscle \d/.test(s));
    expect(names.length).toBeLessThanOrEqual(6);
    expect(names).toEqual(many.slice(0, names.length).map((m) => m.name));
    expect(r.strings).toContain(`and ${12 - names.length} more`);
  });
  test('a list of new bests keeps six rows, and a long name ends in an ellipsis before its weight', () => {
    const name = 'Chest-Supported Single-Arm Dumbbell Row With A Long Pause At The Top';
    const records = Array.from({ length: 9 }, () => ({ exerciseName: name, weight: 50, reps: 8 }));
    const r = card({ cardType: 'records', records, prCount: 9 });
    const names = r.texts.filter((t) => /^Chest-Supported/.test(t.str));
    expect(names).toHaveLength(6);
    expect(r.strings).toContain('and 3 more');
    names.forEach((n) => {
      expect(n.str).toMatch(/…$/);
      const value = r.texts.find((t) => t.y === n.y && /kg/.test(t.str));
      expect(n.x + n.str.length * n.size * 0.55).toBeLessThan(value.x);
    });
  });
  const nine = Array.from({ length: 9 }, () => ({ exerciseName: 'Bench Press', weight: 50, reps: 8 }));
  const designs = {
    session: { mainNumber: 'total' },
    muscles: { cardType: 'muscles', muscles: many, figure: BODY_FIGURE },
    records: { cardType: 'records', records: nine, prCount: 9 },
    pr: { cardType: 'pr', exerciseName: 'Bench Press', weight: 50, reps: 8 },
  };
  const tallCases = Object.keys(designs).flatMap((d) => [['story', d], ['full', d]]);
  test.each(tallCases)('%s, %s: every word clear of the top 14%% and bottom 20%%, using the height between', (aspect, design) => {
    const H = 1920;
    const r = card({ aspect, fullAspect: 16 / 9, safeTopRatio: 0.05, safeBottomRatio: 0.02, ...designs[design] });
    const ys = r.texts.map((t) => t.y);
    expect(Math.min(...ys)).toBeGreaterThan(H * 0.14);
    expect(Math.max(...ys)).toBeLessThan(H * 0.8);
    expect(Math.max(...ys) - Math.min(...ys)).toBeGreaterThan(H * 0.55);
  });
});
