/**
 * Pins the preview design tokens to the rules the design system states
 * (LOC-742 stage 2 piece 1): contrast, the one typeface and three weights,
 * amber never a text colour, touch targets, the five tabs. Source-level
 * checks use fs + regex like the repo's other guards.
 */
import fs from 'fs';
import path from 'path';
jest.mock('react-native-svg', () => require('./svgMock'));

import { pv } from '../kit';
import { TABS } from '../kit/TabBar';

const KIT = path.resolve(__dirname, '../kit');

function luminance(hex) {
  const n = parseInt(hex.slice(1), 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
}
const ratio = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

describe('contrast (WCAG 2.2)', () => {
  test('ink and muted text clear 4.5:1 on white and on the grey panel', () => {
    expect(ratio(pv.color.ink, pv.color.paper)).toBeGreaterThanOrEqual(4.5);
    expect(ratio(pv.color.ink, pv.color.surface)).toBeGreaterThanOrEqual(4.5);
    expect(ratio(pv.color.muted, pv.color.paper)).toBeGreaterThanOrEqual(4.5);
    expect(ratio(pv.color.muted, pv.color.surface)).toBeGreaterThanOrEqual(4.5);
  });
  test('white on the charcoal button clears 4.5:1 and the amber icon on it clears 3:1', () => {
    expect(ratio(pv.color.onInk, pv.color.ink)).toBeGreaterThanOrEqual(4.5);
    expect(ratio(pv.color.amber, pv.color.ink)).toBeGreaterThanOrEqual(3);
  });
  test('S9: the Scan outline clears 3:1 against white (the hairline does not, and is decoration only)', () => {
    expect(ratio(pv.color.outline, pv.color.paper)).toBeGreaterThanOrEqual(3);
    expect(ratio(pv.color.line, pv.color.paper)).toBeLessThan(3);
  });
  test('amber on white is below 3:1, so it can only ever be a marker beside words', () => {
    expect(ratio(pv.color.amber, pv.color.paper)).toBeLessThan(3);
  });
});

describe('type', () => {
  test('one typeface (Inter), three faces: regular, medium, semibold', () => {
    const families = new Set(Object.values(pv.text).map((r) => r.fontFamily));
    expect([...families].sort()).toEqual(['Inter-Medium', 'Inter-Regular', 'Inter-SemiBold']);
  });
  test('reading roles and figures honour text size up to 2x, titles up to 1.3x, fixed-column chrome up to 1.15x', () => {
    expect(new Set(Object.values(pv.text).map((r) => r.cap))).toEqual(new Set([pv.cap.chrome, pv.cap.reading, pv.cap.numeral]));
    expect(pv.cap).toEqual({ reading: 2, chrome: 1.3, numeral: 1.15 });
    expect(pv.text.tab.cap).toBe(1.15);
    expect(pv.text.switchLabel.cap).toBe(1.15);
    expect(pv.text.body.cap).toBe(2);
    // LOC-768 item 3: a figure scales as far as the labels beside it, so it is never smaller than its label.
    for (const role of ['big', 'bigCompact', 'stat', 'value', 'valueSmall']) expect(pv.text[role].cap).toBe(pv.cap.reading);
  });
  test('numeric roles use tabular figures', () => {
    for (const r of ['big', 'bigCompact', 'stat', 'value', 'valueSmall']) expect(pv.text[r].tabular).toBe(true);
  });
  test('the text primitive can only be ink, muted or white: amber is never a text colour', () => {
    const src = fs.readFileSync(path.join(KIT, 'Type.js'), 'utf8');
    const block = src.match(/const COLOURS = \{([^}]*)\}/)[1];
    expect(block).toMatch(/ink/);
    expect(block).not.toMatch(/amber/);
    for (const f of fs.readdirSync(KIT).filter((n) => n.endsWith('.js'))) {
      const s = fs.readFileSync(path.join(KIT, f), 'utf8');
      // No Text style may set `color: pv.color.amber`; amber is only used for fills, strokes and the ring/segment markers.
      expect(s).not.toMatch(/color:\s*pv\.color\.amber/);
    }
  });
});

describe('touch targets and tabs', () => {
  test('S3: the minimum hit area is 48 on Android and 44 on iOS, and slop closes the gap without resizing', () => {
    expect([44, 48]).toContain(pv.hit.min);
    const slop = pv.hit.slop(44);
    expect(44 + slop.top + slop.bottom).toBeGreaterThanOrEqual(pv.hit.min);
    expect(pv.hit.slop(60)).toEqual({ top: 0, bottom: 0, left: 0, right: 0 });
  });
  test('five tabs in the owner-chosen order, Community not on the bar', () => {
    expect(TABS.map((t) => t.key)).toEqual(['Today', 'Train', 'Nutrition', 'Progress', 'Coach']);
  });
  test('page side padding is 24 on a 412 phone and 16 at 360 or less', () => {
    expect(pv.space.pageSide(412)).toBe(24);
    expect(pv.space.pageSide(360)).toBe(16);
  });
});
