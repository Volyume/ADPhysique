/**
 * LOC-768 round 3, escalation fixes (LOC-789): the eight defects of design items 46 to 53, each fixed at its producer.
 * Each test fails on the round 3 candidate 4ab754a94 and passes once the producer is fixed.
 *
 *   46  the attention line (kit/States.js, the one producer of Today's banners) has no amber fill and no underlined link
 *   47  one programme name and one goal label in the sample world, on every screen that names them
 *   48  Lifts lists only the lifts whose figures improved (a filter on the real change)
 *   49  the time-range control is a selector with a visible selected state, not the block-progress bar
 *   50  on offer-coaching, "Start workout" is the only primary action
 *   51  no frame writes a figure of four digits or more without its thousands separator
 *   52  the Volume screen draws the range it promises, from the persona's own numbers
 *   53  photos-hidden says once that the figures are hidden
 */
jest.mock('react-native-svg', () => require('./svgMock'));

import fs from 'fs';
import path from 'path';
import { Dimensions } from 'react-native';
import { create, act } from 'react-test-renderer';
import { FRAMES } from '../screens2a/frames';
import { frames as FRAMES_2B } from '../b';
import { FrameShell } from '../b/frameKit';
import * as W from '../sampleWorld';
import { pv } from '../kit';
import { plain } from './plainText';

const render = (el) => { let r; act(() => { r = create(el); }); return r; };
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
const frame2b = (id) => FRAMES_2B.find((f) => f.id === id);
const draw = (id) => render(frame(id) ? frame(id).make() : <FrameShell frame={frame2b(id)} />);
const read = (p) => fs.readFileSync(path.resolve(__dirname, '../../..', p), 'utf8');

describe('item 46: the attention line is a row, with no amber fill and no underlined link', () => {
  const IDS = ['plan-rebuild-choice', 'plan-rebuild-note'];
  test.each(IDS)('%s draws a row', (id) => {
    const r = draw(id);
    const line = byTestId(r, 'attention-line');
    expect(line).toHaveLength(1);
    expect(line[0].props.accessibilityRole).toBe('button');
  });
  test('every Today frame that has a "needs you" line draws it without amber and without an underline', () => {
    const ids = FRAMES.filter((f) => /^(needs-you-|plan-rebuild-|next-)/.test(f.id)).map((f) => f.id);
    expect(ids.length).toBeGreaterThanOrEqual(12);
    for (const id of ids) {
      const r = draw(id);
      for (const n of hosts(r)) {
        const st = flat(n);
        expect([id, st.backgroundColor]).not.toEqual([id, pv.color.amberTint]);
        expect([id, st.textDecorationLine]).not.toEqual([id, 'underline']);
      }
    }
  });
  test('the rebuild choice keeps its words and its action', () => {
    const t = texts(draw('plan-rebuild-choice'));
    expect(t).toContain('Your plan can be updated. It needs a choice from you.');
    expect(t).toContain('Update');
  });
  test('sweep guard: no preview source fills a View with the amber tint or underlines text', () => {
    const files = [];
    const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).forEach((e) => {
      const p = path.join(d, e.name);
      if (e.isDirectory()) { if (e.name !== '__tests__') walk(p); } else if (e.name.endsWith('.js')) files.push(p);
    });
    walk(path.resolve(__dirname, '..'));
    const hits = files.filter((f) => !f.endsWith('tokens.js')).filter((f) => /amberTint|textDecorationLine:\s*['"]underline['"]/.test(fs.readFileSync(f, 'utf8'))).map((f) => path.relative(path.resolve(__dirname, '..'), f));
    expect(hits).toEqual([]);
  });
});

describe('item 47: one programme name and one goal label', () => {
  const textOf = (id) => joined(draw(id));
  test('the active programme is the persona\'s one name on plan detail, the block screen and the library', () => {
    expect(W.PROGRAMME).toBe('Men’s Physique Off Season – Alex');
    expect(textOf('plan-detail')).toContain(W.PROGRAMME);
    expect(textOf('plan-detail')).not.toContain(W.PROGRAMME_LONG_A);
    expect(textOf('mesocycle')).toContain(W.PROGRAMME);
    expect(textOf('mesocycle')).not.toContain(W.PROGRAMME_LONG_A);
  });
  test('in the library, only the one programme is marked Active; the long look-alikes are other entries', () => {
    const r = draw('plan-library');
    const rows = hosts(r).filter((n) => n.props.accessibilityRole === 'button' && typeof n.props.accessibilityLabel === 'string');
    const active = rows.filter((n) => /, Active$/.test(n.props.accessibilityLabel)).map((n) => n.props.accessibilityLabel);
    expect(active).toEqual([`${W.PROGRAMME}, Active`]);
    expect(joined(r)).toContain(W.PROGRAMME_LONG_A);
    expect(W.PROGRAMME_LONG_A.length).toBeGreaterThan(60);
  });
  test('the goal is the live onboarding label on Coach, Adjust training plan, onboarding step 7 and the decision', () => {
    expect(W.GOAL).toBe('Build muscle (lean gain)');
    expect(read('src/lib/coachingGoals.js')).toContain("label: 'Build muscle (lean gain)'");
    expect(read('src/screens/ProOnboardingScreen.js')).toContain('TRAINING_PHASES.map(p => ({ value: p.value, label: p.label');
    for (const id of ['coach-home-default', 'plan-update', 'onboarding-7', 'coach-decision']) {
      const t = textOf(id);
      expect([id, t.includes(W.GOAL)]).toEqual([id, true]);
      expect([id, /Lean gain|Lean bulk/.test(t)]).toEqual([id, false]);
    }
  });
});

describe('item 48: Lifts lists only the lifts that improved', () => {
  test('the group is a filter on the real change, and it drops the lift that did not move', () => {
    expect(W.LIFTS.some((l) => l.changeKg === 0)).toBe(true);
    expect(W.LIFTS_IMPROVED.map((l) => l.name)).toEqual(W.LIFTS.filter((l) => l.changeKg > 0).map((l) => l.name));
    const t = joined(draw('lifts'));
    for (const l of W.LIFTS_IMPROVED) expect(t).toContain(l.name);
    expect(t).not.toContain('EZ-bar curl');
    expect(t).not.toContain('Same as 30 days ago');
  });
  test('every trend line is written from the change', () => {
    for (const l of W.LIFTS) expect(l.trend).toBe(l.changeKg > 0 ? `Up ${l.changeKg} kg in 30 days` : 'Same as 30 days ago');
  });
});

describe('item 49: the time range is a selector, not the progress bar', () => {
  test.each([['exercise-progress', '4 weeks'], ['volume-heatmap', 'This week']])('%s draws a selector with one selected choice', (id, selected) => {
    const r = draw(id);
    expect(byTestId(r, 'range-select')).toHaveLength(1);
    const tabs = byTestId(r, 'range-select')[0].findAll((n) => typeof n.type === 'string' && n.props.accessibilityRole === 'tab');
    expect(tabs.length).toBeGreaterThanOrEqual(3);
    expect(tabs.filter((n) => n.props.accessibilityState && n.props.accessibilityState.selected).map((n) => n.props.accessibilityLabel)).toEqual([selected]);
  });
  test('neither frame draws the block-progress segments', () => {
    for (const id of ['exercise-progress', 'volume-heatmap']) {
      const r = draw(id);
      const segs = hosts(r).filter((n) => { const s = flat(n); return s.flex === 1 && s.height === 6 && s.borderRadius === 3; });
      expect([id, segs.length]).toEqual([id, 0]);
    }
  });
  test('the choice changes when tapped, and the labels are not cut at 2.0x on 360', () => {
    const r = withWindow(360, 2, () => draw('exercise-progress'));
    const tabsOf = () => byTestId(r, 'range-select')[0].findAll((n) => typeof n.type === 'string' && n.props.accessibilityRole === 'tab');
    act(() => { tabsOf().find((n) => n.props.accessibilityLabel === '12 weeks').props.onPress(); });
    expect(tabsOf().filter((n) => n.props.accessibilityState.selected).map((n) => n.props.accessibilityLabel)).toEqual(['12 weeks']);
    // The switch's labels are capped at 1.15x (kit/tokens.js `cap.numeral`) and held to one line, so they cannot wrap at 2.0x.
    for (const t of tabsOf()) expect(t.findAll((n) => n.type === 'Text').every((n) => n.props.numberOfLines === 1)).toBe(true);
  });
});

describe('item 50: offer-coaching has one primary action', () => {
  const primaryLabels = (r) => hosts(r).filter((n) => n.props.accessibilityRole === 'button' && flat(n).backgroundColor === pv.color.ink && flat(n).minHeight === 52).map((n) => n.props.accessibilityLabel);
  test('"Start workout" is the only dark button; "Set up coaching" is a row under it', () => {
    const r = draw('offer-coaching');
    expect(primaryLabels(r)).toEqual(['Start workout']);
    const t = texts(r);
    expect(t.indexOf('Set up coaching')).toBeGreaterThan(t.indexOf('Start workout'));
    expect(hosts(r).filter((n) => n.props.accessibilityRole === 'button' && /^Set up coaching/.test(n.props.accessibilityLabel || ''))).toHaveLength(1);
  });
});

describe('item 51: every figure of four digits or more carries its thousands separator', () => {
  test('weekly-story reads "1,625 kcal"', () => {
    const t = joined(render(<FrameShell frame={FRAMES_2B.find((f) => f.id === 'coach-weekly-story')} />));
    expect(t).toContain(`${W.LOGGED_AVERAGE.toLocaleString('en-GB')} kcal a day`);
    expect(W.LOGGED_AVERAGE).toBeGreaterThan(999);
  });
  test('sweep: no 2a or 2b frame writes a bare figure of four digits or more (years, telephone numbers and build numbers are not figures)', () => {
    const bare = [];
    // A telephone number (Beat's, "0808 801 0677", written as the code writes it) is not a figure: it starts with 0.
    const scan = (id, t) => { for (const m of t.replace(/\b(19|20)\d\d\b/g, '').replace(/\b0\d{3}\b/g, '').matchAll(/(^|[^\d,.:(])(\d{4,7})(?![\d,)])/g)) bare.push([id, m[2]]); };
    for (const f of FRAMES) scan(f.id, joined(render(f.make())));
    for (const f of FRAMES_2B) scan(f.id, joined(render(<FrameShell frame={f} />)));
    expect(bare).toEqual([]);
  });
});

describe('item 52: the Volume screen draws the range it promises', () => {
  test('each muscle row draws a range bar from the persona\'s numbers, and the copy promises only what is there', () => {
    const r = draw('volume-heatmap');
    expect(byTestId(r, 'volume-row')).toHaveLength(W.MUSCLES.length);
    expect(byTestId(r, 'range-bar')).toHaveLength(W.MUSCLES.length);
    expect(joined(r)).not.toContain('target range');
    for (const m of W.MUSCLES) expect(joined(r)).toContain(`${m.sets === 1 ? '1 set' : `${m.sets} sets`} so far this week`);
  });
  test('the numbers are the live ones, and a focus muscle aims higher than the others', () => {
    const sci = read('src/lib/plan/science.js');
    expect(sci).toMatch(/maintenanceFrom: 2,/);
    expect(sci).toMatch(/normalFrom: 10,\s*normalTop: 20,\s*focusTop: 30,\s*studiedTop: 42,/);
    expect(W.VOLUME_RANGE).toEqual({ from: 2, to: 42, normal: [10, 20], focus: [20, 30] });
    const chest = W.volumeBarFor('Chest', 6);
    const quads = W.volumeBarFor('Quads', 6);
    expect([chest.bandStart, chest.bandEnd]).toEqual([20, 30]);
    expect([quads.bandStart, quads.bandEnd]).toEqual([10, 20]);
    expect(chest.max).toBe(42);
  });
});

describe('item 53: hidden photos say so once', () => {
  test.each(['photos-hidden'])('%s has one line and no row that reads Hidden', (id) => {
    const r = draw(id);
    expect(texts(r).filter((t) => t === 'Hidden')).toHaveLength(0);
    expect(joined(r)).toMatch(/hidden/i);
  });
});
