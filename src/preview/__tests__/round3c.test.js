/**
 * LOC-768 round 3b check, fixes (LOC-793): the five defects of design items 54 to 58, each fixed at its producer.
 * Each test fails on the LOC-789 candidate 50468f1d5 and passes once the producer is fixed.
 *
 *   54  the Volume screen carries the words that explain its range bar: one legend, band headings with counts, a band word in each row's spoken label
 *   55  the strength headline and the list under it are counted from the same lifts
 *   56  the persona's food log is one dated list, and every food figure in every frame is read from it
 *   57  no chart's value label sits over its plot: the labels sit in a gutter of their own, at every text size
 *   58  a bar chart's day labels and figures have cells of their own that grow with the text, and the track gives way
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
import { barCellWidth } from '../kit';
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
const textOf = (n) => plain([].concat(n.props.children).flat(3).join(''));
const texts = (r) => hosts(r).filter((n) => n.type === 'Text').map(textOf);
const joined = (r) => texts(r).join(' | ');
const byTestId = (r, id) => hosts(r).filter((n) => n.props.testID === id);
const hostParent = (n) => { let p = n.parent; while (p && typeof p.type !== 'string') p = p.parent; return p; };
const inside = (node, id) => node.findAll((n) => typeof n.type === 'string' && n.props.testID === id);
const within = (node, ancestor) => { for (let p = node.parent; p; p = p.parent) if (p === ancestor) return true; return false; };
const frame = (id) => FRAMES.find((f) => f.id === id);
const frame2b = (id) => FRAMES_2B.find((f) => f.id === id);
const draw = (id) => render(frame(id) ? frame(id).make() : <FrameShell frame={frame2b(id)} />);
const read = (p) => fs.readFileSync(path.resolve(__dirname, '../../..', p), 'utf8');
const ALL = [...FRAMES.map((f) => f.id), ...FRAMES_2B.map((f) => f.id)];
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

describe('item 54: the Volume screen carries the words that explain its range bar', () => {
  const { VOLUME_BAND_LABELS, VOLUME_TONE_LABELS } = require('../../lib/volumeBandLabels');
  const { judgeWeek, toneForGroup, GROUP_ORDER } = require('../../lib/volumeJudgement');

  test('the band and tone words are the live ones, not invented', () => {
    expect(W.VOLUME_BAND_WORDS).toEqual(VOLUME_BAND_LABELS);
    expect(W.VOLUME_TONE_WORDS).toEqual(VOLUME_TONE_LABELS);
    expect(W.VOLUME_GROUP_ORDER).toEqual(GROUP_ORDER);
  });
  test('the preview puts a muscle in the group the live judgement does, for every whole number of sets and both roles', () => {
    for (let sets = 0; sets <= 46; sets += 1) {
      expect([sets, W.volumeGroupFor('Quads', sets)]).toEqual([sets, judgeWeek({ muscle: 'quads', sets, role: 'standard' }).group]);
      expect([sets, W.volumeGroupFor('Chest', sets)]).toEqual([sets, judgeWeek({ muscle: 'chest', sets, role: 'focus' }).group]);
      expect(W.volumeToneForGroup(W.volumeGroupFor('Quads', sets))).toBe(toneForGroup(judgeWeek({ muscle: 'quads', sets, role: 'standard' }).group));
    }
  });
  test('ONE legend, with the four tone words and "No sets"', () => {
    const r = draw('volume-heatmap');
    const legend = byTestId(r, 'volume-legend');
    expect(legend).toHaveLength(1);
    expect(legend[0].props.accessibilityLabel).toBe(`Key: ${Object.values(VOLUME_TONE_LABELS).join(', ')}, No sets`);
    const words = legend[0].findAll((n) => n.type === 'Text').map(textOf);
    expect(words).toEqual([...Object.values(VOLUME_TONE_LABELS), 'No sets']);
  });
  test('the rows sit under band headings with counts, in the live order, and the counts add up to the rows', () => {
    const r = draw('volume-heatmap');
    const heads = byTestId(r, 'volume-group-head');
    expect(heads.map((h) => h.props.accessibilityRole)).toEqual(heads.map(() => 'header'));
    expect(heads.map((h) => h.props.accessibilityLabel)).toEqual(W.VOLUME_GROUPS.map((g) => `${VOLUME_BAND_LABELS[g.group]}, ${plural(g.muscles.length, 'muscle', 'muscles')}`));
    expect(texts(r)).toEqual(expect.arrayContaining(W.VOLUME_GROUPS.map((g) => `${VOLUME_BAND_LABELS[g.group]} · ${g.muscles.length}`)));
    expect(W.VOLUME_GROUPS.reduce((a, g) => a + g.muscles.length, 0)).toBe(W.MUSCLES.length);
    // Each row is inside its own group, so a heading really groups the rows under it.
    const groups = byTestId(r, 'volume-group');
    expect(groups).toHaveLength(W.VOLUME_GROUPS.length);
    groups.forEach((g, i) => expect(inside(g, 'volume-row')).toHaveLength(W.VOLUME_GROUPS[i].muscles.length));
  });
  test('each row says its band in its spoken label, and its range bar is hidden from screen readers', () => {
    const r = draw('volume-heatmap');
    const rows = byTestId(r, 'volume-row');
    expect(rows).toHaveLength(W.MUSCLES.length);
    for (const g of W.VOLUME_GROUPS) {
      for (const m of g.muscles) {
        const row = rows.find((x) => x.props.accessibilityLabel.startsWith(`${m.name}:`));
        expect(row.props.accessibilityLabel).toBe(`${m.name}: ${plural(m.sets, 'set', 'sets')} so far this week, ${VOLUME_BAND_LABELS[g.group]}`);
        const bar = inside(row, 'range-bar')[0];
        expect(bar.props.accessibilityElementsHidden).toBe(true);
        expect(bar.props.importantForAccessibility).toBe('no-hide-descendants');
      }
    }
  });
});

describe('item 55: the strength headline and the list under it are counted from the same lifts', () => {
  test('the headline is the length of the improved list, of the lifts tracked', () => {
    expect(W.STRENGTH).toEqual({ improved: W.LIFTS_IMPROVED.length, tracked: W.LIFTS.length });
    expect(W.STRENGTH_TEXT).toBe(`${W.LIFTS_IMPROVED.length} of ${W.LIFTS.length}`);
  });
  test('Lifts: the headline count is the number of lifts listed under "Getting stronger"', () => {
    const r = draw('lifts');
    const t = texts(r);
    const headline = t.find((x) => /^\d+ of \d+$/.test(x));
    const listed = t.filter((x) => W.LIFTS.some((l) => l.name === x));
    expect(Number(headline.split(' of ')[0])).toBe(listed.length);
    expect(Number(headline.split(' of ')[1])).toBe(W.LIFTS.length);
  });
  test('sweep: every frame that prints a strength count prints the same one', () => {
    const hits = [];
    for (const id of ALL) {
      const t = texts(draw(id)).join(' | ');
      for (const m of t.matchAll(/(\d+ of \d+)(?= \| (Exercises getting stronger|Getting stronger))|Strength up on (\d+ of \d+)/g)) hits.push([id, m[1] || m[3]]);
    }
    expect(hits.length).toBeGreaterThanOrEqual(2);
    for (const [id, h] of hits) expect([id, h]).toEqual([id, W.STRENGTH_TEXT]);
  });
});

describe('item 56: the persona\'s food log is one dated list and every food figure is read from it', () => {
  const todayKcal = W.LOGGED_DAY.kcal; // the diary day: today, Tue 24 Nov, three meals
  const trends = (id) => draw(id);
  const barByLabel = (r, label) => hosts(r).filter((n) => n.props.accessibilityLabel && n.props.accessibilityLabel.startsWith(`${label}, `) && n.props.accessible)[0].props.accessibilityLabel;

  test('Trends draws the diary day on the day the diary shows it: Tue 24 Nov, not Monday, and not 0 today', () => {
    expect(W.DATE_DAY).toMatch(/24 Nov/);
    for (const id of ['nutrition-food-insights', 'nutrition-food-insights-calm']) {
      const r = trends(id);
      expect([id, barByLabel(r, 'Tue')]).toEqual([id, `Tue, ${todayKcal.toLocaleString('en-GB')} kcal`]);
      expect([id, barByLabel(r, 'Mon')]).toEqual([id, 'Mon, 0 kcal']);
    }
    expect(W.KCAL_WEEK[W.KCAL_WEEK.length - 1]).toMatchObject({ at: 0, day: 'Tue', kcal: todayKcal });
  });
  test('the diary\'s full day is the log\'s entry for today', () => {
    expect(W.FOOD_LOG.filter((d) => d.at === 0)).toHaveLength(1);
    expect(W.TODAY_FOOD.kcal).toBe(todayKcal);
    expect(joined(draw('nutrition-diary-full'))).toContain((W.TARGETS.kcal - W.TODAY_FOOD.kcal).toLocaleString('en-GB'));
    expect(W.DAY_FULL.remainingKcal).toBe(W.TARGETS.kcal - W.TODAY_FOOD.kcal);
  });
  test('the log is dated: a day is listed once, only if food was logged on it, and none is in the future', () => {
    const ats = W.FOOD_LOG.map((d) => d.at);
    expect(new Set(ats).size).toBe(ats.length);
    for (const d of W.FOOD_LOG) { expect(d.at).toBeLessThanOrEqual(0); expect(d.kcal).toBeGreaterThan(0); }
  });
  test('the weekly story and the check-in count only the log\'s days in Mon 16 to Sun 22 Nov', () => {
    const iso = (at) => W.dayAt(at).toISOString().slice(0, 10);
    const inRange = W.FOOD_LOG.filter((d) => iso(d.at) >= '2026-11-16' && iso(d.at) <= '2026-11-22');
    const mean = Math.round(inRange.reduce((a, d) => a + d.kcal, 0) / inRange.length);
    expect(inRange.length).toBeGreaterThanOrEqual(1);
    const story = joined(draw('coach-weekly-story'));
    expect(story).toContain(`You logged food on ${inRange.length} of the last 7 days, averaging ${mean.toLocaleString('en-GB')} kcal a day.`);
    expect(joined(draw('coach-weekly-story'))).not.toContain('averaging 1,625');
    expect(W.REVIEW_FOOD).toMatchObject({ days: inRange.length, avgKcal: mean });
  });
  test('sweep: every frame that prints a count of logged food days or an average reads the same list', () => {
    const review = W.REVIEW_FOOD;
    const trailing = W.TRAILING_FOOD;
    const seen = {};
    const note = (k) => { seen[k] = (seen[k] || 0) + 1; };
    for (const id of ALL) {
      const t = texts(draw(id)).join(' | ');
      for (const m of t.matchAll(/You logged food on (\d+) of the last 7 days, averaging ([\d,]+) kcal a day/g)) { note('story'); expect([id, +m[1], m[2]]).toEqual([id, review.days, review.avgKcal.toLocaleString('en-GB')]); }
      for (const m of t.matchAll(/from your diary: (\d+) of 7 days logged/g)) { note('form'); expect([id, +m[1]]).toEqual([id, review.days]); }
      for (const m of t.matchAll(/Your diary has (\d+) of the last 7 days/g)) { note('hint'); expect([id, +m[1]]).toEqual([id, review.days]); }
      for (const m of t.matchAll(/Food logged \| (\d+) of 7 days/g)) { note('decision'); expect([id, +m[1]]).toEqual([id, review.days]); }
      for (const m of t.matchAll(/You have logged (\d+) of the last 7 days/g)) { note('trends'); expect([id, +m[1]]).toEqual([id, trailing.days]); }
      for (const m of t.matchAll(/Average over (\d+) days? logged/g)) { note('average'); expect([id, +m[1]]).toEqual([id, trailing.days]); }
      // LOC-800 (item 61): the display figure is two pieces, "1,992" then "kcal/day", so the joined texts read "1,992 | kcal/day | Average over".
      for (const m of t.matchAll(/([\d,]+) \| kcal\/day \| Average over/g)) { note('trendavg'); expect([id, m[1]]).toEqual([id, trailing.avgKcal.toLocaleString('en-GB')]); }
      for (const m of t.matchAll(/Out of (\d+) days? logged/g)) { note('adherence'); expect([id, +m[1]]).toEqual([id, trailing.days]); }
    }
    for (const k of ['story', 'form', 'hint', 'decision', 'trends', 'average', 'trendavg', 'adherence']) expect([k, seen[k] > 0]).toEqual([k, true]);
  });
  // CEO ruling, LOC-796: the first-food journey's two frames are today's log at two earlier points in the day, not an exception.
  // Every figure on them is derived below from the log (TODAY_FOOD, LOGGED_MEALS) and from what the other frames print, so a
  // second, unlinked source (a food that is not in today's log, or a target changed only in the journey) fails these tests.
  const remainingOf = (id) => { const m = /([\d,]+)(?: \| | )kcal remaining/.exec(texts(draw(id)).join(' | ')); return m && m[1]; };
  const num = (str) => Number(String(str).replace(/,/g, ''));
  const mealsKcal = W.LOGGED_MEALS.reduce((a, m) => a + m.items.reduce((b, i) => b + i[2], 0), 0);
  test('LOC-796 (i): today\'s log before its first entry: the empty frame\'s remaining is today\'s target, which is today\'s eaten plus the full day\'s remaining', () => {
    const fullRemaining = num(remainingOf('nutrition-diary-full')); // what the full-day frame prints
    const emptyRemaining = num(remainingOf('nutrition-diary-empty')); // what the empty frame prints
    expect(W.TODAY_FOOD.kcal + fullRemaining).toBe(emptyRemaining);
    expect(emptyRemaining).toBe(W.TARGETS.kcal);
    expect(joined(draw('nutrition-diary-empty'))).toContain('Nothing logged yet');
    expect(joined(draw('nutrition-diary-empty'))).toContain(`0 of ${W.TARGETS.p} g`); // the same day's protein target
    expect(W.DAY_EMPTY.remainingKcal).toBe(W.TODAY_FOOD.kcal + W.DAY_FULL.remainingKcal);
  });
  test('LOC-796 (ii): the food the journey adds is one of today\'s logged meals\' foods, and those meals are today\'s log', () => {
    expect(W.TODAY_FOOD.kcal).toBe(mealsKcal);
    const logged = W.LOGGED_MEALS.flatMap((m) => m.items.map(([name, grams, kcal]) => ({ meal: m.title, name, grams, kcal })));
    expect(logged).toContainEqual({ meal: W.FIRST_FOOD.meal, name: W.FIRST_FOOD.name, grams: W.FIRST_FOOD.grams, kcal: W.FIRST_FOOD.kcal });
    // The food search that adds it offers that same food, in that meal (the journey's own steps).
    expect(joined(draw('nutrition-search-portion'))).toContain(W.FIRST_FOOD.name);
    expect(joined(draw('nutrition-search-portion'))).toContain(`Add to ${W.FIRST_FOOD.meal}`);
  });
  test('LOC-796 (iii): after the first entry the remaining is today\'s target less that logged food', () => {
    const food = W.LOGGED_MEALS.flatMap((m) => m.items).find(([name]) => name === W.FIRST_FOOD.name);
    const target = W.TODAY_FOOD.kcal + num(remainingOf('nutrition-diary-full'));
    expect(num(remainingOf('nutrition-diary-added'))).toBe(target - food[2]);
    expect(joined(draw('nutrition-diary-added'))).toContain(W.FIRST_FOOD.name);
  });
  test('sweep: every frame that prints "N kcal remaining" prints today\'s figure, except the two prefixes of today\'s log; every "Nothing logged yet" is that prefix or a workout dialog', () => {
    const PREFIX = ['nutrition-diary-empty', 'nutrition-diary-added'];
    const seen = [];
    const nothing = [];
    for (const id of ALL) {
      const bare = id.replace(/^(2a|2b):/, '');
      const t = texts(draw(id)).join(' | ');
      for (const m of t.matchAll(/([\d,]+)(?: \| | )kcal remaining/g)) {
        seen.push(bare);
        expect([bare, m[1]]).toEqual([bare, PREFIX.includes(bare) ? (bare === PREFIX[0] ? W.DAY_EMPTY.hero : W.DAY_AFTER_FIRST_FOOD.hero) : W.DAY_FULL.hero]);
      }
      if (/Nothing logged yet/.test(t)) nothing.push(bare);
    }
    expect(seen.filter((x) => PREFIX.includes(x))).toEqual(PREFIX.slice(0, 1).concat(PREFIX.slice(1)));
    expect(seen.filter((x) => /^today-default$|^needs-you-|^weighin-/.test(x)).length).toBeGreaterThan(5);
    expect(seen.length).toBeGreaterThan(30);
    // The "Nothing logged yet" dialog on the workout logger is about sets, not food.
    expect(nothing.filter((x) => x !== 'logger-nothing').sort()).toEqual(['nutrition-diary-empty']);
    // The kit gallery's own sample day (src/preview/KitGallery.js:76, 3,802 and "0 kcal logged") is a component sheet with its own
    // pinned arithmetic (previewShell.test.js), not a persona frame: it is in no frame list.
    expect(ALL.filter((id) => /gallery/i.test(id))).toEqual([]);
    expect(read('src/preview/KitGallery.js')).toContain('sub="0 kcal logged"');
  });
  test('the meal-reminder offer counts the log\'s days in the seven ending today (today only once it is logged)', () => {
    const { daysLoggedWith } = require('../b/nutrition/data');
    expect(daysLoggedWith(false)).toBe(W.foodDaysIn({ from: -6, to: -1 }).length);
    expect(daysLoggedWith(true)).toBe(W.foodDaysIn({ from: -6, to: 0 }).length);
  });
  test('the calorie trend and the bars draw the same logged days (no bar where nothing was logged)', () => {
    const r = trends('nutrition-food-insights');
    const bars = inside(byTestId(r, 'bar-rows')[0], 'bar-label-cell').map((c) => hostParent(c));
    expect(bars.filter((b) => !/, 0 kcal$/.test(b.props.accessibilityLabel))).toHaveLength(W.TRAILING_FOOD.days);
    expect(bars).toHaveLength(7);
    expect(r.root.findAll((n) => n.props && n.props.accessibilityLabel === 'Daily calories trend').length).toBeGreaterThan(0);
  });
});

describe('item 57: no chart label sits over its plot', () => {
  const charts = (r) => byTestId(r, 'trend-chart');
  test.each([['exercise-progress'], ['body-metrics'], ['nutrition-food-insights'], ['nutrition-food-insights-calm']])('%s: at 1.0x and 2.0x every value label is in a gutter beside the plot, never over it', (id) => {
    for (const scale of [1, 2]) {
      const r = withWindow(360, scale, () => draw(id));
      const cs = charts(r);
      expect(cs.length).toBeGreaterThan(0);
      for (const c of cs) {
        const scales = inside(c, 'chart-y-scale');
        const plots = inside(c, 'chart-plot');
        expect(scales).toHaveLength(1);
        expect(plots).toHaveLength(1);
        // A gutter of its own: a sibling of the plot, with a width, and not laid over anything.
        expect(hostParent(scales[0])).toBe(hostParent(plots[0]));
        expect(flat(scales[0]).position).not.toBe('absolute');
        expect(flat(scales[0]).width).toBeGreaterThan(0);
        // No text is drawn inside the plot at all, so a line cannot cross a label.
        expect(plots[0].findAll((n) => typeof n.type === 'string' && n.type === 'Text')).toEqual([]);
        // The gutter is wide enough for its longest label at that text size.
        const labels = scales[0].findAll((n) => n.type === 'Text').map(textOf);
        expect(flat(scales[0]).width).toBeGreaterThanOrEqual(barCellWidth(labels, 'detailSmall', scale));
      }
    }
  });
  test('sweep: at 2.0x on 360, in every 2a and 2b frame, no tick label is a descendant of any plot', () => {
    let seen = 0;
    for (const id of ALL) {
      const r = withWindow(360, 2, () => draw(id));
      for (const c of charts(r)) {
        seen += 1;
        const plot = inside(c, 'chart-plot')[0];
        expect([id, plot.findAll((n) => n.type === 'Text').length]).toEqual([id, 0]);
      }
    }
    expect(seen).toBeGreaterThanOrEqual(3);
  });
  test('sweep guard: the one chart producer is LineChart, and no other preview source draws a polyline over text', () => {
    const files = [];
    const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).forEach((e) => {
      const p = path.join(d, e.name);
      if (e.isDirectory()) { if (e.name !== '__tests__') walk(p); } else if (e.name.endsWith('.js')) files.push(p);
    });
    walk(path.resolve(__dirname, '..'));
    const drawsLines = files.filter((f) => /<Polyline/.test(fs.readFileSync(f, 'utf8'))).map((f) => path.relative(path.resolve(__dirname, '..'), f));
    expect(drawsLines).toEqual(['screens2a/ProgressScreens.js']);
  });
});

describe('item 58: a bar chart\'s day labels sit in their own space and never overlap a bar track', () => {
  const insights = (scale) => withWindow(360, scale, () => draw('nutrition-food-insights'));
  const cells = (r, id) => byTestId(r, id);
  test.each([[1], [1.3], [2]])('at %sx every label and figure cell is at least as wide as its text needs, and the track takes what is left', (scale) => {
    const r = insights(scale);
    const labels = cells(r, 'bar-label-cell');
    const values = cells(r, 'bar-value-cell');
    expect(labels).toHaveLength(W.KCAL_WEEK.length);
    expect(values).toHaveLength(W.KCAL_WEEK.length);
    const dayWidth = barCellWidth(W.KCAL_WEEK.map((d) => d.day), 'detail', scale);
    const figureWidth = barCellWidth(W.KCAL_WEEK.map((d) => d.kcal.toLocaleString('en-GB')), 'detail', scale);
    for (const c of labels) expect(flat(c).width).toBeGreaterThanOrEqual(dayWidth);
    for (const c of values) expect(flat(c).width).toBeGreaterThanOrEqual(figureWidth);
    // The tracks flex into the rest of the row; they are siblings of the cells, not under the words.
    cells(r, 'bar-track').forEach((t, i) => {
      expect(flat(t).flex).toBe(1);
      expect(hostParent(t)).toBe(hostParent(labels[i])); // the label cell, the track and the figure cell are one row
      expect(labels.some((l) => within(t, l))).toBe(false);
    });
  });
  test('the label space grows with the text size', () => {
    const w = (s) => flat(cells(insights(s), 'bar-label-cell')[0]).width;
    expect(w(2)).toBeGreaterThan(w(1));
    expect(w(1.3)).toBeGreaterThan(w(1));
  });
  test('a day name drawn at 2.0x fits its cell by the harness\'s own glyph estimate (the 34 px column it replaced did not)', () => {
    const drawn = 13 * 2; // the detail role's size at 2.0x
    const widest = Math.max(...W.KCAL_WEEK.map((d) => d.day.length)) * drawn * 0.56;
    expect(flat(cells(insights(2), 'bar-label-cell')[0]).width).toBeGreaterThan(widest);
    expect(widest).toBeGreaterThan(34);
  });
  test('sweep guard: no preview source gives a day label a fixed-width column beside a track; BarRows is the one producer', () => {
    const files = [];
    const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).forEach((e) => {
      const p = path.join(d, e.name);
      if (e.isDirectory()) { if (e.name !== '__tests__') walk(p); } else if (e.name.endsWith('.js')) files.push(p);
    });
    walk(path.resolve(__dirname, '..'));
    const hits = files.filter((f) => /\bbarDay\b|\bbarVal\b/.test(fs.readFileSync(f, 'utf8'))).map((f) => path.relative(path.resolve(__dirname, '..'), f));
    expect(hits).toEqual([]);
    expect(read('src/preview/kit/Indicators.js')).toContain('export function BarRows');
  });
});
