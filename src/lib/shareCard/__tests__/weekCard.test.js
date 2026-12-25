/**
 * The weekly share's card (card type 'week'): what it prints in every format, and that ShareCardScreen takes the lifts
 * off it while the safety gate is closed. The draw runs for real on a recording canvas (workoutDesigns.test.js's way).
 */
import fs from 'fs';
import path from 'path';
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
function strings(draw, params) {
  const out = [];
  const errors = [];
  let paths = 0;
  const canvas = new Proxy({}, {
    get: (_t, key) => {
      if (key === 'drawText') return (str) => out.push(str);
      if (key === 'drawPath') return () => { paths += 1; };
      return () => undefined;
    },
  });
  draw(canvas, { Skia, width: 1080, params: { ...params, onDrawError: (e) => errors.push(e) }, typefaces: { regular: {}, bold: {} }, wordmark: null });
  expect(errors).toEqual([]);
  return { out, paths };
}
const WEEK = {
  cardType: 'week', title: 'My week', range: 'Mon 14 Dec \u2013 Sun 20 Dec', showDate: true, done: 4, doneLabel: 'All 4 planned workouts done', sets: 62, newBests: 2, units: 'kg',
  topLifts: [{ exerciseName: 'Bench Press', weight: 82.5, reps: 8 }, { exerciseName: 'Row', weight: 65, reps: 11 }],
  muscles: [{ key: 'chest', name: 'Chest', sets: 14, share: 1 }, { key: 'back', name: 'Back', sets: 12, share: 0.86 }], muscleCount: 2, figure: BODY_FIGURE,
};

test.each(['full', 'story', 'portrait', 'square'])('%s: the workouts, sets, lifts and muscles', (aspect) => {
  const { out, paths } = strings(drawShareCard, { ...WEEK, aspect, fullAspect: 16 / 9 });
  const all = out.join('|');
  for (const s of ['My week', '4', 'All 4 planned workouts done', '62', 'Bench Press', 'Chest 14, Back 12']) expect(all).toContain(s);
  expect(all.replace(/\s/g, '')).toContain('82.5kg');
  expect(paths).toBeGreaterThan(0);
});

test('with no lifts it draws none and claims none', () => {
  const all = strings(drawShareCard, { ...WEEK, aspect: 'square', topLifts: [], newBests: 0 }).out.join('|');
  expect(all).not.toMatch(/lift/i);
});

test('the sticker leads with the workouts', () => {
  expect(strings(drawSticker, WEEK).out).toEqual(expect.arrayContaining(['My week', '4', '62']));
});

test('the share screen hands it no body or food figure, and no lifts while the gate is closed', () => {
  const src = fs.readFileSync(path.join(__dirname, '../../../screens/ShareCardScreen.js'), 'utf8').replace(/\r\n/g, '\n');
  const block = src.slice(src.indexOf("if (forType === 'week') {"), src.indexOf('if (isMilestone) {'));
  expect(block).toContain('const lifts = showWeekLifts && !suppress ? (w.lifts || []) : [];');
  expect(block).not.toMatch(/weeklyRecapData|trend|bodyWeight|calor|delta|goalPhase/);
});
