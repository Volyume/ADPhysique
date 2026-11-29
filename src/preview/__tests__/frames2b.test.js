/**
 * Pins piece 2b (LOC-767): every 2b row of the stage 2 coverage checklist is
 * drawn by a frame (and every state the row asks for), every frame mounts,
 * no frame draws the words "Sample data" itself (the render harness draws the one
 * strip outside the phone screen, LOC-768 item 4), the voice rules hold on the
 * drawn text (no em dash, no price or upgrade wording: the product is fully
 * free), and the four journeys are real step sequences whose taps lead to the
 * next step. Navigators are not mounted (see previewShell.test.js); a stub
 * navigation records what each tap asks for.
 */
jest.mock('react-native-svg', () => require('./svgMock'));

import { create, act } from 'react-test-renderer';
import { frames, journeys, routes } from '../b';
import { ROWS_2B, JOURNEYS_2B } from '../b/coverage';
import { FrameShell, stubNavigation } from '../b/frameKit';
import { plain } from './plainText';

const render = (el) => { let r; act(() => { r = create(el); }); return r; };
const textOf = (r) => r.root.findAll((n) => typeof n.type === 'string' && n.type === 'Text').map((n) => plain([].concat(n.props.children).join(''))).join(' | ');
const byLabel = (r, label) => r.root.findAll((n) => n.props && n.props.accessibilityLabel === label && typeof n.props.onPress === 'function');
const rowIds = ROWS_2B.map((r) => r.id);

describe('frames', () => {
  test('ids are unique and every frame has what the harness and the trace need', () => {
    const ids = frames.map((f) => f.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const f of frames) {
      expect(f.id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
      expect(typeof f.title).toBe('string');
      expect(typeof f.Component).toBe('function');
      expect(f.covers.length).toBeGreaterThan(0);
      for (const c of f.covers) expect(rowIds).toContain(c);
      expect(Array.isArray(f.states)).toBe(true);
      expect(f.states.length).toBeGreaterThan(0);
      for (const fl of f.flags || []) expect(['S', 'G', 'E']).toContain(fl);
      expect([undefined, null, 'Nutrition', 'Coach']).toContain(f.tab);
      expect(f.source === null || typeof f.source === 'string').toBe(true);
    }
  });

  test('every 2b checklist row is covered, with every state it asks for', () => {
    const gaps = [];
    for (const row of ROWS_2B) {
      const mine = frames.filter((f) => f.covers.includes(row.id));
      if (!mine.length) { gaps.push(`${row.id}: no frame`); continue; }
      for (const s of row.must) if (!mine.some((f) => f.states.includes(s))) gaps.push(`${row.id}: no frame shows "${s}"`);
    }
    expect(gaps).toEqual([]);
  });

  test.each(frames.map((f) => [f.id, f]))('%s mounts, draws no "Sample data" label inside the screen and keeps the voice rules', (id, f) => {
    const r = render(<FrameShell frame={f} />);
    const t = textOf(r);
    expect(t.length).toBeGreaterThan(20);
    expect(t).not.toMatch(/Sample data/i);
    expect(typeof !!f.sampleFree).toBe('boolean');
    expect(t).not.toMatch(/—/);
    expect(t).not.toMatch(/\b(upgrade|subscribe|subscription|free trial|per month|per year|paywall)\b|£\s?\d|\$\s?\d/i);
    if (f.tab) expect(r.root.findAll((n) => n.props && n.props.testID === 'tab-bar').length).toBeGreaterThan(0);
  });
});

describe('routes', () => {
  test('lane routes merge without a clash and the Nutrition and Coach tab roots are drawn', () => {
    expect(Object.keys(routes).sort()).toEqual(['full', 'stack', 'tabs']);
    expect(Object.keys(routes.tabs).sort()).toEqual(['Coach', 'Nutrition']);
    expect(typeof routes.full.Community).toBe('function');
  });
  test('every frame with a route points at a registered screen', () => {
    const names = new Set([...Object.keys(routes.tabs), ...Object.keys(routes.stack), ...Object.keys(routes.full)]);
    for (const f of frames.filter((x) => x.route)) expect(names).toContain(f.route);
  });
});

describe('journeys', () => {
  test('the four journeys the brief names exist', () => {
    expect(journeys.map((j) => j.id).sort()).toEqual([...JOURNEYS_2B].sort());
  });
  test.each(journeys.map((j) => [j.id, j]))('%s is an ordered step sequence whose taps lead to the next step', (id, j) => {
    expect(j.steps.length).toBeGreaterThanOrEqual(3);
    j.steps.forEach((st, i) => {
      const f = frames.find((x) => x.id === st.frame);
      expect(f).toBeTruthy();
      expect(typeof st.caption).toBe('string');
      if (i === j.steps.length - 1) return;
      const nextFrame = frames.find((x) => x.id === j.steps[i + 1].frame);
      const nav = stubNavigation();
      const r = render(<FrameShell frame={f} navigation={nav} />);
      const hits = byLabel(r, st.tap.label);
      expect(hits.length).toBeGreaterThan(0);
      act(() => { hits[0].props.onPress(); });
      if (!st.tap.local) {
        const went = nav.calls.filter(([k]) => k === 'navigate' || k === 'push').map(([, name]) => name);
        expect(went).toContain(nextFrame.route);
      }
    });
  });
});
