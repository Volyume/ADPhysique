/**
 * LOC-768 round 2, task A (items 1, 3, 4 and 5). Pins, over every frame of
 * both halves (2a `screens2a/frames.js`, 2b `b/`):
 *
 *   1  one sample person on one date: the figures two frames both show are the
 *      same figure (Today and Nutrition remaining kcal, Progress and Coach
 *      trend, the programme week, strength counts, sessions), every date that
 *      is written falls on the right weekday and near the sample date, and the
 *      world's own sums add up (targets, meal plan, workouts, weeks);
 *   3  a figure is never smaller than its own label at 2.0x text: every figure
 *      role honours the same text-size cap as the labels beside it, and no
 *      figure in any frame is capped below that;
 *   4  no frame draws "Sample data" inside its screen; the render harness draws
 *      the one strip, outside the phone screen, for every frame that shows
 *      sample figures;
 *   5  the one formatter: "×" never "x" between a weight and reps, one " · "
 *      separator (never " - "), "–" in ranges (never "-" between numbers),
 *      "Sep" never "Sept", and a true minus "−" for a negative.
 */
jest.mock('react-native-svg', () => require('./svgMock'));

import fs from 'fs';
import path from 'path';
import { create, act } from 'react-test-renderer';
import { FRAMES } from '../screens2a/frames';
import { frames as frames2b } from '../b';
import { FrameShell as FrameShellB } from '../b/frameKit';
import pv from '../kit/tokens';
import * as W from '../sampleWorld';
import { plain } from './plainText';
import {
  formatSet, formatSigned, formatDate, formatDateRange, formatRange, joinSep, formatNegative, SEP, DASH, MINUS,
} from '../kit/format';

const render = (el) => { let r; act(() => { r = create(el); }); return r; };

/** The visible text of a rendered tree, one string per Text, plus every accessibility label and hint. */
function collect(node, out = []) {
  if (node == null || typeof node === 'string') return out;
  if (Array.isArray(node)) { node.forEach((n) => collect(n, out)); return out; }
  const { props = {} } = node;
  if (typeof props.accessibilityLabel === 'string') out.push(props.accessibilityLabel);
  if (typeof props.accessibilityHint === 'string') out.push(props.accessibilityHint);
  if (node.type === 'Text') {
    const flat = (n) => (n == null ? '' : typeof n === 'string' ? n : Array.isArray(n) ? n.map(flat).join('') : (n.children || []).map(flat).join(''));
    out.push(plain(flat(node.children)));
    return out;
  }
  collect(node.children, out);
  return out;
}

const ALL = [
  ...FRAMES.map((f) => ({ id: `2a:${f.id}`, half: '2a', frame: f, el: () => f.make() })),
  ...frames2b.map((f) => ({ id: `2b:${f.id}`, half: '2b', frame: f, el: () => <FrameShellB frame={f} /> })),
];
const TEXT = new Map();
const textOf = (entry) => {
  if (!TEXT.has(entry.id)) {
    const r = render(entry.el());
    TEXT.set(entry.id, collect(r.toJSON()));
    act(() => r.unmount());
  }
  return TEXT.get(entry.id);
};
const frameText = (id) => textOf(ALL.find((e) => e.id === id)).join(' | ');

// Legal and rules documents carry their own fixed publication dates, which are not part of the persona's timeline.
const DOCUMENT_DATES = /published 10 September 2026|last updated 17 October 2026|17 October 2026/;

describe('item 1: one persona and one date', () => {
  test('the world is Alex on Tuesday 24 November 2026, and its sums add up', () => {
    expect(formatDate(W.TODAY, 'day')).toBe('Tue 24 Nov');
    expect(W.DATE).toBe('Tue, 24 Nov');
    expect(W.AGE).toBe(31);
    expect(W.TARGETS.kcal).toBe(W.TARGETS.p * 4 + W.TARGETS.c * 4 + W.TARGETS.f * 9);
    expect(W.MEAL_PLAN_TOTAL).toEqual({ kcal: W.TARGETS.kcal, p: W.TARGETS.p, c: W.TARGETS.c, f: W.TARGETS.f });
    expect(W.DAY_EMPTY.remainingKcal).toBe(W.TARGETS.kcal);
    expect(W.DAY_FULL.remainingKcal).toBe(W.TARGETS.kcal - W.LOGGED_MEALS.reduce((a, m) => a + m.items.reduce((b, i) => b + i[2], 0), 0));
    for (const w of W.WORKOUTS) expect(Object.values(w.muscles).reduce((a, b) => a + b, 0)).toBe(w.sets);
    expect(W.THIS_WEEK_TRAINING.sessions).toBe(1);
    expect(W.LAST_WEEK_TRAINING.sessions).toBe(3);
    expect(W.LAST_WEEK_TEXT).toBe('Mon 16 Nov – Sun 22 Nov');
    expect(W.CHECKIN.weekday).toBe('Sunday');
    expect(W.TREND_KG).toBe(92.5);
    expect(W.TREND_WEEK_CHANGE).toBe(0.2);
  });

  test('Today kcal remaining equals Nutrition kcal remaining, and both are read from the persona\'s one food log', () => {
    const today = frameText('2a:today-default');
    const nutrition = frameText('2b:nutrition-diary-full');
    const remaining = (t) => /([\d,]+)\s*(?:kcal remaining)/.exec(t.replace(/\s*\|\s*/g, ' '));
    expect(remaining(today)[1]).toBe(W.DAY_FULL.hero);
    expect(remaining(nutrition)[1]).toBe(W.DAY_FULL.hero);
    expect(remaining(today)[1]).toBe(remaining(nutrition)[1]);
    expect(W.DAY_FULL.hero).toBe('2,177');
    expect(W.DAY_EMPTY.hero).toBe('3,802');
  });

  test('Progress bodyweight equals the Coach trend, and no frame shows another trend weight', () => {
    const progress = frameText('2a:progress-default');
    expect(progress).toContain(W.TREND_TEXT);
    // Coach links to Progress and repeats none of its figures (item 26), so the trend now reads on the check-in's Weight row.
    expect(frameText('2b:coach-home-default')).not.toMatch(/[Tt]rend \d/);
    const trend = /trend (\d+(?:\.\d+)?) kg/.exec(frameText('2b:coach-check-in-form'));
    expect(trend).not.toBeNull();
    expect(`${trend[1]} kg`).toBe(W.TREND_TEXT);
    for (const e of ALL) {
      for (const m of textOf(e).join(' | ').matchAll(/[Tt]rend (\d{2,3}(?:\.\d)?) ?kg/g)) {
        expect([e.id, `${m[1]} kg`]).toEqual([e.id, W.TREND_TEXT]);
      }
    }
  });

  test('the programme week, the strength count and this week\'s workouts read the same wherever they are written', () => {
    for (const e of ALL) {
      const t = textOf(e).join(' | ');
      for (const m of t.matchAll(/Week (\d+) of (\d+)(?![\d])/g)) {
        expect([e.id, `Week ${m[1]} of ${m[2]}`]).toEqual([e.id, W.WEEK_LABEL]);
      }
      for (const m of t.matchAll(/Strength up on (\d+ of \d+)/g)) expect([e.id, m[1]]).toEqual([e.id, W.STRENGTH_TEXT]);
    }
    expect(frameText('2a:progress-default')).toContain(W.STRENGTH_TEXT);
    expect(frameText('2a:lifts')).toContain(W.STRENGTH_TEXT);
    expect(frameText('2b:coach-home-default')).not.toContain('Strength up on'); // Coach repeats none of Progress's figures (item 26)
    const sessions = `${W.THIS_WEEK_TRAINING.sessions} of ${W.WEEK.perWeek}`;
    // Train no longer repeats the week's figures (round 2, item 10: "This week" repeated Today and Progress).
    for (const id of ['2a:today-default', '2a:progress-default']) expect(frameText(id)).toContain(sessions);
    expect(frameText('2a:progress-default')).toContain(`Sets across ${W.MUSCLES_TRAINED_THIS_WEEK} muscles`);
    expect(frameText('2a:train-default')).not.toContain(sessions);
  });

  test('the date is the same in every frame that shows one', () => {
    const wrong = [];
    for (const e of ALL) {
      const t = textOf(e).join(' | ');
      for (const m of t.matchAll(/Today, (\w+ \d{1,2} \w{3}|\d{1,2} \w{3}|Tue,? \d{1,2} \w{3})/g)) {
        if (![W.DATE_DAY, W.DATE_SHORT, W.DATE].includes(m[1])) wrong.push(`${e.id}: ${m[0]}`);
      }
    }
    expect(wrong).toEqual([]);
    for (const e of ALL.filter((x) => x.id.startsWith('2a:today-') || x.id.startsWith('2a:needs-you-'))) {
      if (!/loading/.test(e.id)) expect([e.id, textOf(e).join(' | ').includes(W.DATE)]).toEqual([e.id, true]);
    }
    for (const id of ['nutrition-diary-empty', 'nutrition-diary-full', 'nutrition-diary-calm', 'nutrition-diary-flag']) {
      expect([id, frameText(`2b:${id}`).includes(W.DATE_TODAY)]).toEqual([id, true]); // the approved date row, "Today, 24 Nov" (item 21)
    }
  });

  test('the last coaching review, the next check-in and the check-in week come from the world', () => {
    expect(frameText('2a:today-default')).toContain(W.LAST_REVIEW_TEXT);
    expect(frameText('2a:today-default')).toContain(W.CHECKIN.inDays);
    expect(frameText('2b:coach-home-default')).toContain(W.LAST_REVIEW_TEXT);
    expect(frameText('2b:coach-check-in-form')).toContain(W.LAST_WEEK_TEXT);
  });

  test('every date written in a frame is a real date on the right weekday, near the sample date', () => {
    const bad = [];
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    for (const e of ALL) {
      const t = textOf(e).join(' | ').replace(DOCUMENT_DATES, '');
      for (const m of t.matchAll(/\b(?:(Mon|Tue|Wed|Thu|Fri|Sat|Sun),? )?(\d{1,2}) (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\b(?: (\d{4}))?/g)) {
        const d = new Date(Date.UTC(Number(m[4] || W.YEAR), months.indexOf(m[3]), Number(m[2])));
        const at = W.daysFrom(d);
        if (m[1] && days[d.getUTCDay()] !== m[1]) bad.push(`${e.id}: "${m[0]}" is a ${days[d.getUTCDay()]}`);
        if (at < -120 || at > 45) bad.push(`${e.id}: "${m[0]}" is ${at} days from the sample date`);
      }
    }
    expect(bad).toEqual([]);
  });

  test('no frame still carries the old figures of either half', () => {
    const old = [/Thu 17 Sept?/, /\b82\.[34] ?kg/, /\b2,650\b/, /\b1,025\b/, /\b2,641\b/, /\b170 ?g\b/, /\b313 ?g\b/, /Sept\b/, /14 Sep/, /Conventional Deadlift/, /Strength up on 8 of 8/];
    const hits = [];
    for (const e of ALL) {
      const t = textOf(e).join(' | ');
      old.forEach((re) => { if (re.test(t)) hits.push(`${e.id}: ${re}`); });
    }
    expect(hits).toEqual([]);
  });

  test('the per-half figure files read the world instead of typing figures', () => {
    const root = path.resolve(__dirname, '..');
    const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
    expect(read('screens2a/data.js')).toMatch(/from '\.\.\/sampleWorld'/);
    for (const f of ['b/nutrition/data.js', 'b/coach/data.js', 'b/community/data.js']) expect(read(f)).toMatch(/from '\.\.\/\.\.\/sampleWorld'/);
    expect(read('screens2a/data.js')).not.toMatch(/Tue, 24 Nov|3,802|92\.5/);
    expect(read('b/nutrition/data.js')).not.toMatch(/2,650|1,025|Sept/);
    expect(read('b/coach/data.js')).not.toMatch(/82\.\d|Sep 2026|Thursday check-in/);
  });
});

describe('item 3: figures grow with text size', () => {
  const FIGURE_ROLES = ['big', 'bigCompact', 'stat', 'value', 'valueSmall'];
  const LABEL_ROLES = ['label', 'labelStrong', 'body', 'eyebrow', 'sub', 'detail', 'detailSmall', 'action', 'link', 'button'];
  const effective = (role, scale) => pv.text[role].fontSize * Math.min(scale, pv.text[role].cap);

  test('at font scale 2.0 no figure role is smaller than any label role it can sit beside', () => {
    for (const f of FIGURE_ROLES) {
      for (const l of LABEL_ROLES.filter((r) => pv.text[r].fontSize <= pv.text[f].fontSize)) {
        expect([f, l, effective(f, 2) >= effective(l, 2)]).toEqual([f, l, true]);
      }
    }
  });

  test('a figure honours the same text-size cap as the labels (reading, 2.0)', () => {
    for (const f of FIGURE_ROLES) expect(pv.text[f].cap).toBe(pv.cap.reading);
  });

  test('in every frame, every tabular figure honours the reading cap, so none is capped below its label', () => {
    const offenders = [];
    const exempt = [];
    for (const e of ALL) {
      const r = render(e.el());
      r.root.findAll((n) => typeof n.type === 'string' && n.type === 'Text').forEach((n) => {
        const style = [].concat(n.props.style).flat(3).filter(Boolean).reduce((a, s) => ({ ...a, ...s }), {});
        const tabular = [].concat(style.fontVariant || []).includes('tabular-nums');
        if (!tabular || n.props.maxFontSizeMultiplier === pv.cap.reading) return;
        // The one named exemption: the count badge's digit (kit/Indicators.js CountBadge, testID "count-badge").
        let up = n.parent;
        while (up && !(up.props && up.props.testID === 'count-badge')) up = up.parent;
        if (up) exempt.push(e.id);
        else offenders.push(`${e.id}: ${[].concat(n.props.children).join('').slice(0, 30)} (cap ${n.props.maxFontSizeMultiplier})`);
      });
      act(() => r.unmount());
    }
    expect(offenders).toEqual([]);
    // The exemption is real (badges are drawn on Today and the Community hub) and nothing but badges use it.
    expect(exempt.length).toBeGreaterThan(0);
  });
});

describe('item 4: one "Sample data" marker, outside the phone screen', () => {
  test('no frame of either half draws the words inside its screen', () => {
    const inside = ALL.filter((e) => /Sample data/i.test(textOf(e).join(' | '))).map((e) => e.id);
    expect(inside).toEqual([]);
  });

  test('every frame says whether it shows sample figures (sampleFree), and the harness draws one strip for the others', () => {
    for (const f of frames2b) expect(['boolean', 'undefined']).toContain(typeof f.sampleFree);
    for (const f of FRAMES) expect(['boolean', 'undefined']).toContain(typeof f.sampleFree);
    expect(FRAMES.filter((f) => f.sampleFree).map((f) => f.id).sort()).toEqual(['article9', 'login', 'start-choice', 'welcome']);
    const harness = fs.readFileSync(path.resolve(__dirname, '../../../scripts/paper-render/paper-render.test.js'), 'utf8');
    expect(harness).toMatch(/sampleMarker: !frame\.sampleFree/);
    expect(harness).toMatch(/sampleMarker: !f\.sampleFree/);
    expect(harness).toMatch(/sampleMarker: !!variant\.sampleMarker/);
  });

  test('treeToHtml puts the strip after the phone screen, outside it, and only when asked', () => {
    // eslint-disable-next-line global-require
    const { treeToHtml } = require('../../../scripts/paper-render/treeToHtml');
    const tree = { type: 'View', props: { style: { flex: 1 } }, children: [{ type: 'Text', props: {}, children: ['Hello'] }] };
    const withStrip = treeToHtml(tree, { theme: 'light', sampleMarker: true }).html;
    const without = treeToHtml(tree, { theme: 'light' }).html;
    const page = withStrip.indexOf('<div id="pr-page">');
    const strip = withStrip.indexOf('<div id="pr-sample">Sample data</div>');
    expect(strip).toBeGreaterThan(page);
    // The strip is a sibling after the page's closing tag, not a child of it.
    const pageEnd = withStrip.indexOf('</div>\n<div id="pr-sample">');
    expect(pageEnd).toBeGreaterThan(page);
    expect(pageEnd).toBeLessThan(strip);
    expect(without).not.toContain('Sample data</div>');
  });
});

describe('item 5: one formatter', () => {
  test('the formatter writes ×, ·, –, Sep and −', () => {
    expect(formatSet(34, 8)).toBe('34 kg × 8');
    expect(formatSet(17.5, 12)).toBe('17.5 kg × 12');
    expect(SEP).toBe(' · ');
    expect(DASH).toBe('–');
    expect(MINUS).toBe('−');
    expect(joinSep('7 days logged', null, 'trend 92.5 kg')).toBe('7 days logged · trend 92.5 kg');
    expect(formatRange(8, 10)).toBe('8–10');
    expect(formatDateRange('16 Nov', '22 Nov')).toBe('16 Nov – 22 Nov');
    expect(formatDate(new Date(Date.UTC(2026, 8, 17)), 'day')).toBe('Thu 17 Sep');
    expect(formatSigned(-0.2)).toBe('−0.2');
    expect(formatSigned(0.2)).toBe('+0.2');
    expect(formatSigned(0)).toBe('0.0');
    expect(formatNegative(-28)).toBe('−28');
  });

  const BAD = [
    ['the letter x between a weight and reps', /(?:\d|kg|lbs?)\s+x\s+\d/],
    ['a spaced hyphen used as a separator', / - /],
    ['"Sept"', /\bSept\b/],
    ['a hyphen between two numbers (a range)', /\d-\d/],
    ['a hyphen used as a minus sign', /(?:^|[\s(])-\d/],
  ];
  test.each(BAD)('no frame of either half writes %s', (_name, re) => {
    const hits = [];
    for (const e of ALL) {
      textOf(e).forEach((t) => { if (re.test(t)) hits.push(`${e.id}: ${t.slice(0, 90)}`); });
    }
    expect(hits).toEqual([]);
  });

  test('no source file of the preview builds these spellings by hand', () => {
    const root = path.resolve(__dirname, '..');
    const files = [];
    const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).forEach((en) => {
      const p = path.join(d, en.name);
      if (en.isDirectory()) { if (en.name !== '__tests__') walk(p); } else if (en.name.endsWith('.js')) files.push(p);
    });
    walk(root);
    const offenders = [];
    for (const f of files) {
      const rel = path.relative(root, f);
      if (rel === path.join('kit', 'format.js')) continue;
      const src = fs.readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, '');
      if (/['"`][^'"`\n]*\d\s?kg x \d/.test(src)) offenders.push(`${rel}: "kg x"`);
      if (/['"`][^'"`\n]*\bSept\b/.test(src)) offenders.push(`${rel}: "Sept"`);
    }
    expect(offenders).toEqual([]);
  });
});
