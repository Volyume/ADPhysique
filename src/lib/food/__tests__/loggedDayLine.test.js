/**
 * Food Insights lines: the end labels sit on the first and last LOGGED days
 * (they were lost when the window's own end day was unlogged), and every point
 * carries its date so a gap of days reads as a gap.
 */
import { loggedDayLine, targetRuleFor } from '../loggedDayLine';

const days = ['2026-06-01', '2026-06-02', '2026-06-03', '2026-06-04', '2026-06-05'];
const rollups = new Map([
  ['2026-06-01', { entries_count: 0, kcal_total: 0 }],
  ['2026-06-02', { entries_count: 3, kcal_total: 2000.4 }],
  ['2026-06-03', { entries_count: 1, kcal_total: 1800 }],
  ['2026-06-05', { entries_count: 0 }],
  ['2026-06-04', { entries_count: 2, kcal_total: null }],
]);
const line = loggedDayLine(days, rollups, (r) => r.kcal_total, (iso) => `L${iso.slice(-2)}`);

test('unlogged days drop out and both ends of the line are labelled', () => {
  expect(line.map((p) => [p.iso, p.value, p.label])).toEqual([
    ['2026-06-02', 2000, 'L02'], ['2026-06-03', 1800, ''], ['2026-06-04', 0, 'L04'],
  ]);
});

test('points and their target rule are spaced by date', () => {
  const gap = loggedDayLine(['2026-06-01', '2026-06-02', '2026-06-09'], new Map(
    ['2026-06-01', '2026-06-02', '2026-06-09'].map((d) => [d, { entries_count: 1, kcal_total: 1 }]),
  ), (r) => r.kcal_total, String);
  expect(gap[2].t - gap[1].t).toBe(7 * (gap[1].t - gap[0].t));
  expect(targetRuleFor(gap, 2200)).toEqual(gap.map((p) => ({ value: 2200, t: p.t })));
});
