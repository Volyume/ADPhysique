/**
 * LOC-768 round 3f check, fix (LOC-804): design item 65, fixed at its producer.
 * The suite fails on the LOC-802 candidate c9cb44b58 and passes once the producer is fixed.
 *
 *   65  "4. How to actually track" (nutrition-education): in the live screen each tip is ONE paragraph whose lead-in is bold and
 *       runs straight on into the rest of the sentence (NutritionEducationScreen.js:122-136,
 *       `<Body><Strong>lead</Strong> rest</Body>`). The sample drew every row of the screen in one shape, a strong name with a
 *       small muted tag beside it and a body below (right for the macro and phase lines of sections 2 and 3), so a tip's bold
 *       lead-in became the faintest text on the screen and tip B was split mid-sentence. Section 4 now has its own row kind:
 *       the tip letter, then one body paragraph with a nested strong run (Info.js `Tip`).
 *
 * The same guard reads the one other run-in paragraph the sweep found with a counterpart in the samples ("Season to taste"
 * lines of the meal plan, MealPlanScreen.js:1622), which was already right and is now pinned.
 */
jest.mock('react-native-svg', () => require('./svgMock'));

import { StyleSheet } from 'react-native';
import { create, act } from 'react-test-renderer';
import { FRAMES } from '../screens2a/frames';
import { frames as FRAMES_2B } from '../b';
import { FrameShell } from '../b/frameKit';
import { pv } from '../kit';
import { plain } from './plainText';

const render = (el) => { let r; act(() => { r = create(el); }); return r; };
const hosts = (r) => r.root.findAll((n) => typeof n.type === 'string');
const frame2b = (id) => FRAMES_2B.find((f) => f.id === id);
const frame2a = (id) => FRAMES.find((f) => f.id === id);
const draw = (id) => render(frame2a(id) ? frame2a(id).make() : <FrameShell frame={frame2b(id)} />);
const ALL = [...FRAMES.map((f) => f.id), ...FRAMES_2B.map((f) => f.id)];
const flat = (n) => StyleSheet.flatten(n.props.style) || {};
// The host children of a node: the test renderer lists composites (T, Text) between hosts, so read through them.
const kids = (n) => n.children.flatMap((c) => (typeof c === 'string' || typeof c.type === 'string' ? [c] : kids(c)));
/** Everything a host Text draws, nested Text included, in order. */
const textOf = (n) => kids(n).map((c) => (typeof c === 'string' ? c : c.type === 'Text' ? textOf(c) : '')).join('');
const texts = (r) => hosts(r).filter((n) => n.type === 'Text');
/** The Text hosts that sit inside another Text: a nested run, part of its paragraph, not a line of its own. */
const nestedIn = (all) => new Set(all.flatMap((t) => kids(t).filter((c) => typeof c !== 'string' && c.type === 'Text')));
const lines = (all) => { const nested = nestedIn(all); return all.filter((n) => !nested.has(n)); };
const shown = (nodes) => nodes.map((n) => plain(textOf(n)));

// The live wording of section 4, NutritionEducationScreen.js:120-140, with the spaced figures of item 63 ("25 to 30 g").
const TIPS = [
  ['A', 'Log it in the app.', 'Open your food diary, scan a barcode, snap a label, or pick a saved meal. The first week is the slowest; after that most meals are repeats.'],
  ['B', 'Weigh the protein source dry/raw,', 'eyeball the rest. A palm of chicken is roughly 25 to 30 g protein. A cupped hand of rice ≈ 40 g carbs. A thumb of oil/butter ≈ 10 g fat.'],
  ['C', 'Or repeat meals.', "The simplest plan is 3 to 5 meals you already know the totals for, eaten in the same proportions every day. No tracking needed once you've measured them once."],
];

describe('item 65: each tip of "4. How to actually track" is one paragraph with a bold lead-in', () => {
  const r = draw('nutrition-education');
  const all = texts(r);

  test.each(TIPS)('tip %s is one body paragraph: the bold lead-in first, then the rest of the sentence, in the live wording', (letter, lead, rest) => {
    const paragraph = shown(all).filter((t) => t === `${lead} ${rest}`);
    expect(paragraph).toHaveLength(1);
    const p = all.find((n) => plain(textOf(n)) === `${lead} ${rest}`);
    // the paragraph is drawn in the body role: Inter regular at the body size
    expect(flat(p).fontFamily).toBe(pv.text.body.fontFamily);
    expect(flat(p).fontSize).toBe(pv.text.body.fontSize);
    // its FIRST child is the lead-in as a nested strong run, and the rest of the sentence runs on after it in the same node
    const [first, ...after] = kids(p);
    expect(typeof first !== 'string' && first.type).toBe('Text');
    expect(plain(textOf(first)).trim()).toBe(lead);
    expect(flat(first).fontFamily).toBe(pv.text.labelStrong.fontFamily);
    expect(flat(first).fontFamily).not.toBe(flat(p).fontFamily);
    expect(plain(after.map((c) => (typeof c === 'string' ? c : textOf(c))).join('')).trim()).toBe(rest);
  });

  test('tip B is not split: "Weigh the protein source dry/raw, eyeball the rest." is one unbroken sentence in one node', () => {
    const b = all.find((n) => plain(textOf(n)).startsWith('Weigh the protein source dry/raw, eyeball the rest. A palm of chicken'));
    expect(b === undefined).toBe(false);
    // no node anywhere draws the half-sentences the base drew on their own lines
    for (const half of ['Weigh the protein source dry/raw,', 'eyeball the rest. A palm of chicken is roughly 25 to 30 g protein. A cupped hand of rice ≈ 40 g carbs. A thumb of oil/butter ≈ 10 g fat.']) {
      expect(shown(lines(all)).filter((t) => t.trim() === half)).toEqual([]);
    }
  });

  test('no lead-in is drawn alone, and none in the muted detail role', () => {
    for (const [, lead] of TIPS) {
      expect(shown(lines(all)).filter((t) => t.trim() === lead)).toEqual([]);
      expect(shown(all.filter((n) => plain(textOf(n)).includes(lead) && flat(n).fontSize === pv.text.detail.fontSize && flat(n).color === pv.color.muted))).toEqual([]);
    }
  });

  test('the tip letter is the marker: one mark per tip, before its paragraph, and the paragraph carries no letter', () => {
    for (const [letter, lead] of TIPS) {
      const row = hosts(r).find((n) => n.type === 'View' && kids(n).length === 2 && kids(n).every((c) => typeof c !== 'string')
        && plain(textOf(kids(n)[1])).startsWith(lead));
      expect(row === undefined).toBe(false);
      expect(plain(textOf(kids(row)[0]))).toBe(letter);
      expect(plain(textOf(kids(row)[1])).startsWith(letter)).toBe(false);
    }
  });

  test('sections 2 and 3 keep their name, muted tag and body shape (the live MacroLine and PhaseLine)', () => {
    for (const [name, tag] of [['Protein', '4 kcal/g'], ['Fat', '9 kcal/g'], ['Carbs', '4 kcal/g'], ['Cut', 'lose 0.5 to 0.8% bodyweight per week'], ['Bulk', 'gain 0.5 to 1% per week']]) {
      const head = hosts(r).find((x) => x.type === 'View' && kids(x).length === 2 && plain(textOf(kids(x)[0])) === name && plain(textOf(kids(x)[1])) === tag);
      expect(head === undefined).toBe(false);
      const n = kids(head)[1];
      expect(flat(n).fontSize).toBe(pv.text.detail.fontSize);
      expect(flat(n).color).toBe(pv.color.muted);
    }
  });

  test('holds at 2.0x text: the same one paragraph per tip, and the marker circle is as tall as it is wide', () => {
    const { Dimensions } = require('react-native');
    const orig = Dimensions.get;
    Dimensions.get = (k) => ({ ...orig(k), width: 360, fontScale: 2 });
    try {
      const big = draw('nutrition-education');
      for (const [, lead, rest] of TIPS) expect(shown(texts(big)).filter((t) => t === `${lead} ${rest}`)).toHaveLength(1);
      const marks = hosts(big).filter((n) => n.type === 'View' && flat(n).borderRadius && flat(n).width === flat(n).height && flat(n).borderRadius === flat(n).width / 2);
      expect(marks.length).toBe(3);
      for (const m of marks) expect(flat(m).width).toBeGreaterThanOrEqual(Math.ceil(pv.text.detailSmall.lineHeight * 2));
    } finally { Dimensions.get = orig; }
  });
});

describe('sweep: the other sample that draws a live run-in bold paragraph keeps it run in', () => {
  test('"Season to taste" lines: the bold name runs on into its sentence in one node, never a caption over a body', () => {
    const SEASON = [['Cinnamon.', 'Natural sweetness, no sugar.'], ['Vanilla extract.', 'Rounds out the flavour.'], ['Cocoa powder.', 'A chocolate version.'], ['Lemon zest.', 'A fresh, bright twist.']];
    const found = [];
    for (const id of ALL) {
      const t = texts(draw(id));
      for (const [a, b] of SEASON) {
        for (const n of t.filter((x) => plain(textOf(x)) === `${a} ${b}`)) found.push([id, a, n]);
        expect(shown(lines(t)).filter((x) => x.trim() === a)).toEqual([]);
      }
    }
    expect(found.length).toBeGreaterThanOrEqual(SEASON.length);
    for (const [, a, n] of found) {
      expect(typeof kids(n)[0] !== 'string' && kids(n)[0].type).toBe('Text');
      expect(plain(textOf(kids(n)[0])).trim()).toBe(a);
    }
  });
});
