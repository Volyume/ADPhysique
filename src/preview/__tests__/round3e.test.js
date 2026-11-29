/**
 * LOC-768 round 3d check, fixes (LOC-800): the two defects of design items 61 and 62, each fixed at its producer.
 * Each test fails on the LOC-798 candidate a13a16dd7 and passes once the producer is fixed.
 *
 *   61  a display figure and its unit are two separate unbreakable pieces in a wrapping row (the unit drops whole below the
 *       figure when the line is too narrow); a display text never holds a no-break run, which is the one thing that can be
 *       wider than its line. Inline roles keep the item 60 no-break join.
 *   62  the style cards of Coach setup (and every card column swept with them) are never narrower than their widest word, so a
 *       title is never cut off or pushed past its card: the grid wraps to fewer cards per row instead
 */
jest.mock('react-native-svg', () => require('./svgMock'));

import fs from 'fs';
import path from 'path';
import { Dimensions, StyleSheet } from 'react-native';
import { create, act } from 'react-test-renderer';
import { FRAMES } from '../screens2a/frames';
import { frames as FRAMES_2B } from '../b';
import { FrameShell } from '../b/frameKit';
import T, { DISPLAY_ROLES, splitDisplayFigure, breakAtDots } from '../kit/Type';
import { textWidth } from '../kit/textWidth';
import { MacroBar } from '../kit';
import { titleCardWidth, barCellWidth } from '../kit';
import pv from '../kit/tokens';
import { SETUP, REVIEW } from '../b/coach/data';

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
const rows = (r) => hosts(r).filter((n) => n.props.testID === 'display-figure');
const sources = (visit) => {
  const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).forEach((e) => {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { if (e.name !== '__tests__') walk(p); } else if (/\.js$/.test(e.name)) visit(p, fs.readFileSync(p, 'utf8'));
  });
  walk(path.resolve(__dirname, '..'));
};

describe('item 61: a display figure and its unit are separate unbreakable pieces in a wrapping row', () => {
  test.each(DISPLAY_ROLES)('%s: "1,992 kcal/day" is a wrapping row of the figure and the unit, each whole', (role) => {
    const r = render(<T role={role}>1,992 kcal/day</T>);
    const [row] = rows(r);
    expect(row).toBeDefined();
    expect(flat(row)).toMatchObject({ flexDirection: 'row', flexWrap: 'wrap' });
    const pieces = row.children.map((c) => textOf(c));
    expect(pieces).toEqual(['1,992', 'kcal/day']);
    for (const p of pieces) expect(p).not.toMatch(/[  ]/); // nothing in a piece can break, and nothing joins the two
  });
  test('"34 kg × 8" is the figure, the unit and what follows; "92.4 kg" has nothing following', () => {
    expect(splitDisplayFigure('34 kg × 8')).toEqual({ figure: '34', unit: 'kg', rest: '× 8' });
    expect(splitDisplayFigure('92.4 kg')).toEqual({ figure: '92.4', unit: 'kg', rest: null });
    expect(splitDisplayFigure('3,802 kcal')).toEqual({ figure: '3,802', unit: 'kcal', rest: null });
  });
  test.each(['4 of 5', '16 workouts', '1:32', 'Triceps', '57g', '30 grams'])('"%s" has no figure and unit to separate: it stays one piece', (s) => {
    expect(splitDisplayFigure(s)).toBeNull();
    const r = render(<T role="big">{s}</T>);
    expect(rows(r)).toHaveLength(0);
    expect(hosts(r).filter((n) => n.type === 'Text').map(textOf)).toEqual([s]);
  });
  test('the pieces are drawn at the size of the role, and the gap between them follows the text scale', () => {
    const gapAt = (scale) => withWindow(360, scale, () => flat(rows(render(<T role="stat">1,992 kcal/day</T>))[0]).columnGap);
    expect(gapAt(2)).toBeGreaterThan(gapAt(1));
    const r = render(<T role="stat">1,992 kcal/day</T>);
    for (const t of hosts(r).filter((n) => n.type === 'Text')) expect(flat(t)).toMatchObject({ fontSize: pv.text.stat.fontSize });
  });
  test('the row reads as one label to a screen reader, and a layout style goes to the row', () => {
    const r = render(<T role="stat" style={{ marginVertical: 4, color: 'red' }}>1,992 kcal/day</T>);
    const [row] = rows(r);
    expect(row.props.accessibilityLabel).toBe('1,992 kcal/day');
    expect(flat(row)).toMatchObject({ marginVertical: 4 });
    expect(flat(row).color).toBeUndefined();
    expect(flat(row.children[0])).toMatchObject({ color: 'red' });
  });
  test('item 60 stands for inline roles: a figure and its unit in a row value are still joined by a no-break space', () => {
    expect(textOf(hosts(render(<T role="value">92.4 kg</T>)).find((n) => n.type === 'Text'))).toBe('92.4 kg');
    expect(textOf(hosts(render(<T role="body">2,000 kcal/day</T>)).find((n) => n.type === 'Text'))).toBe('2,000 kcal/day');
  });
  test('guard: every tabular role drawn at 22 px or more is a display role, so a new hero role cannot bring the no-break run back', () => {
    const hero = Object.entries(pv.text).filter(([, v]) => v.tabular && v.fontSize >= 22).map(([k]) => k).sort();
    expect([...DISPLAY_ROLES].sort()).toEqual(hero);
  });
  test('sweep: in no frame, at 360 and at 2.0x text, does a display-size text hold a no-break space; every display figure with a unit is a row', () => {
    const isDisplay = (st) => DISPLAY_ROLES.some((k) => st.fontSize === pv.text[k].fontSize && st.letterSpacing === pv.text[k].letterSpacing);
    const hits = [];
    let pieces = 0;
    for (const scale of [1, 2]) {
      for (const id of ALL) {
        const r = withWindow(360, scale, () => draw(id));
        const inRows = rows(r).flatMap((row) => row.findAll((x) => x.type === 'Text'));
        for (const t of hosts(r).filter((n) => n.type === 'Text')) {
          if (!isDisplay(flat(t))) continue;
          const s = textOf(t);
          if (/ /.test(s)) hits.push(`${id}@${scale}x: no-break run in "${s}"`);
          if (inRows.includes(t)) pieces += 1;
          else if (splitDisplayFigure(s)) hits.push(`${id}@${scale}x: "${s}" is a figure with a unit, not a row`);
        }
      }
    }
    expect(hits).toEqual([]);
    expect(pieces).toBeGreaterThan(10);
  });
  test('sweep guard: only T draws display type, so the one producer covers every call', () => {
    const offenders = [];
    sources((p, src) => {
      if (/kit\/(Type|tokens)\.js$/.test(p)) return;
      if (/pv\.text\.(big|bigCompact|stat)\b|text\.(big|bigCompact|stat)\b/.test(src)) offenders.push(p);
    });
    expect(offenders).toEqual([]);
  });
});

describe('item 62: a card column is never narrower than its widest word', () => {
  const titles = SETUP.styles.map(([n]) => n);
  // The card is a Press (a Pressable with a static style array): its own props carry the style, one node per card.
  const radios = (r) => r.root.findAll((n) => n.type && n.type.name === 'Press' && n.props.accessibilityRole === 'radio');
  test('titleCardWidth is the widest single word at the drawn size, plus the card\'s own padding and border', () => {
    const w1 = titleCardWidth(['Upper-body density', 'Powerbuilder'], 'labelStrong', 1, 26);
    expect(w1).toBe(barCellWidth(['Powerbuilder'], 'labelStrong', 1) + 26);
    expect(titleCardWidth(['Powerbuilder'], 'labelStrong', 2, 26)).toBeGreaterThan(w1);
    // A scale above the role's own cap draws no larger, so it asks for no more room.
    expect(titleCardWidth(['Powerbuilder'], 'labelStrong', 3, 26)).toBe(titleCardWidth(['Powerbuilder'], 'labelStrong', 2, 26));
  });
  test.each([[412, 1], [360, 1], [360, 2]])('coach-setup at %i wide, %ix text: every style card is at least as wide as its widest word, and its basis is not smaller', (width, scale) => {
    const r = withWindow(width, scale, () => draw('coach-setup'));
    const cards = radios(r);
    expect(cards).toHaveLength(titles.length);
    const need = titleCardWidth(titles, 'labelStrong', scale, 26);
    for (const c of cards) {
      const st = flat(c);
      expect(typeof st.minWidth).toBe('number');
      expect(st.minWidth).toBeGreaterThanOrEqual(need);
      expect(st.flexBasis).toBeGreaterThanOrEqual(need);
    }
  });
  test('at 2.0x text two cards no longer fit a row on a 360 wide phone, so the grid goes one to a row; at 1x it is unchanged', () => {
    const colsAt = (width, scale) => withWindow(width, scale, () => {
      const [card] = radios(draw('coach-setup'));
      const room = width - 2 * pv.space.pageSide(width) - 2 * 14; // the page's side space and the panel's own padding
      return Math.max(1, Math.floor((room + 10) / (flat(card).flexBasis + 10)));
    });
    expect(colsAt(360, 2)).toBe(1);
    expect(colsAt(412, 1)).toBeGreaterThanOrEqual(2);
    withWindow(412, 1, () => expect(flat(radios(draw('coach-setup'))[0]).flexBasis).toBe(140));
  });
  test('the titles are the live ones: none shortened, renamed or shrunk', () => {
    const r = withWindow(360, 2, () => draw('coach-setup'));
    const drawn = hosts(r).filter((n) => n.type === 'Text').map(textOf);
    for (const t of titles) expect(drawn).toContain(t);
    expect(titles).toEqual(['Balanced', 'V-taper', 'X-frame', 'Upper-body density', 'Powerbuilder', 'Minimalist']);
    const title = hosts(r).find((n) => n.type === 'Text' && textOf(n) === 'Powerbuilder');
    expect(flat(title)).toMatchObject({ fontSize: pv.text.labelStrong.fontSize });
  });
  test('sweep: the coach review figure cells, found by the same sweep, are never narrower than their label or figure', () => {
    const labels = REVIEW.stats.map(([, l]) => l);
    const values = REVIEW.stats.map(([v]) => v);
    // LOC-802 (item 64, CEO ruling A on LOC-801): each cell is sized from its OWN label and figure, no longer from the widest of the
    // set. It replaces the item 62 pin and is no weaker: every stat cell, at 1x and 2.0x, on 360 and on 412.
    for (const width of [360, 412]) {
      for (const scale of [1, 2]) {
        const r = withWindow(width, scale, () => draw('coach-review'));
        const cells = hosts(r).filter((n) => n.props.accessibilityLabel && labels.some((l) => n.props.accessibilityLabel.endsWith(` ${l}`)));
        expect(cells).toHaveLength(REVIEW.stats.length);
        cells.forEach((c, i) => {
          const need = Math.max(titleCardWidth([labels[i]], 'detail', scale, 0), titleCardWidth([values[i]], 'big', scale, 0));
          expect(flat(c).minWidth).toBeGreaterThanOrEqual(need);
        });
      }
    }
  });
  test('sweep guard: no card column in the preview is a fixed basis with minWidth 0 (the producer of item 62)', () => {
    const offenders = [];
    sources((p, src) => {
      src.split('\n').forEach((line, i) => {
        if (/flexBasis: *[0-9]+/.test(line) && /minWidth: *0\b/.test(line)) offenders.push(`${path.relative(path.resolve(__dirname, '..'), p)}:${i + 1}`);
      });
    });
    expect(offenders).toEqual([]);
  });
});

// The four classes the clip check found at 360 with 2.0x text besides 61 and 62; the ruling on LOC-800 was to fix them here.
describe('the other classes the clip check found: a chart label, a macro line, a web address and a bullet', () => {
  test('a word led by a wide capital gets the room it is drawn at: "Wed" at 2.0x needs 58 px, the old guess gave 50', () => {
    // Inter SemiBold at 1 em, measured in Chromium: W 1.02, e 0.59, d 0.62; "detail" is 13 px, drawn at 26 px at 2.0x.
    expect(barCellWidth(['Wed'], 'detail', 2)).toBeGreaterThanOrEqual(Math.ceil(2.23 * 26));
    expect(barCellWidth(['Mon'], 'detail', 2)).toBeGreaterThanOrEqual(Math.ceil((0.92 + 0.61 + 0.61) * 26));
    expect(textWidth('W', 100)).toBeGreaterThan(textWidth('i', 100) * 3);
    expect(textWidth('Wed', 100)).toBeGreaterThan(3 * 62); // above "0.62 em per glyph"
    expect(textWidth('\u2603', 100)).toBeGreaterThanOrEqual(textWidth('W', 100)); // an unknown glyph asks for the most room
  });
  test('MacroBar: the figures share the row with the label while they fit and wrap below it when they do not', () => {
    const r = render(<MacroBar label="Protein" figures="228g · 2.47 g/kg · ~24% of kcal" value={24} max={100} />);
    const row = hosts(r).find((n) => n.type === 'View' && flat(n).flexDirection === 'row');
    expect(flat(row).flexWrap).toBe('wrap');
    const figures = hosts(r).filter((n) => n.type === 'Text').find((n) => /228g/.test(textOf(n)));
    expect(flat(figures).flexShrink).toBeGreaterThan(0);
    expect(flat(figures).textAlign).toBe('right');
  });
  test('T gives a web address a break point after each dot, and touches nothing else', () => {
    expect(breakAtDots('world.openfoodfacts.org')).toBe('world.\u200Bopenfoodfacts.\u200Borg');
    expect(breakAtDots('support@volyume.app')).toBe('support@volyume.\u200Bapp');
    expect(breakAtDots('gov.uk · CoFID')).toBe('gov.\u200Buk · CoFID');
    for (const s of ['2.47 g/kg', 'Version 3.2.0', 'e.g. a note', 'Mon 23 Nov', '1,992 kcal/day', 'about 0.8% a week']) expect(breakAtDots(s)).toBe(s);
    expect(textOf(hosts(render(<T role="detail">world.openfoodfacts.org</T>)).find((n) => n.type === 'Text'))).toBe('world.\u200Bopenfoodfacts.\u200Borg');
  });
  test('sweep: in no frame is a web address drawn without break points, at 360 and at 2.0x', () => {
    const ADDRESS = /\b[A-Za-z][A-Za-z0-9-]*(?:\.[A-Za-z][A-Za-z0-9-]*)*\.(?:com|org|app|uk|net|io|gov|dev|eu)\b/g;
    const hits = [];
    let seen = 0;
    for (const id of ALL) {
      const r = withWindow(360, 2, () => draw(id));
      for (const t of hosts(r).filter((n) => n.type === 'Text')) {
        const raw = textOf(t);
        for (const m of raw.replace(/\u200B/g, '').matchAll(ADDRESS)) {
          seen += 1;
          if (!raw.includes(breakAtDots(m[0]))) hits.push(`${id}: ${m[0]}`);
        }
      }
    }
    expect(hits).toEqual([]);
    expect(seen).toBeGreaterThanOrEqual(3);
  });
  test('a bullet sits in a column as wide as the dot is drawn, at every text size, and the text takes the rest', () => {
    for (const scale of [1, 2]) {
      const r = withWindow(360, scale, () => draw('article9'));
      const dots = hosts(r).filter((n) => n.type === 'Text' && textOf(n) === '\u2022');
      expect(dots.length).toBeGreaterThanOrEqual(3);
      const drawn = pv.text.body.fontSize * Math.min(scale, pv.text.body.cap);
      for (const d of dots) expect(flat(d).width).toBeGreaterThanOrEqual(textWidth('\u2022', drawn));
    }
  });
  test('sweep guard: no fixed-width column in the preview holds a text glyph or word without being sized from its text', () => {
    const offenders = [];
    sources((p, src) => {
      src.split('\n').forEach((line, i) => {
        if (/bulletDot: *\{ *width: *[0-9]+/.test(line)) offenders.push(`${path.relative(path.resolve(__dirname, '..'), p)}:${i + 1}`);
      });
    });
    expect(offenders).toEqual([]);
  });
});
