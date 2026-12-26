/**
 * Device walk 2026-12-26: two archived plans with one name could not be told apart. Each row says when it was
 * trained from, or when it was made, and never claims an archive date (none is stored).
 */
const fs = require('fs');
const path = require('path');
const { archivedPlanMeta } = require('../archivedPlanMeta');

const now = new Date(2026, 11, 26, 12).getTime();
const at = (y, m, d) => new Date(y, m, d, 12).getTime();

test('trained plans say the days they ran', () => {
  expect(archivedPlanMeta({}, '3 workouts', { firstAt: at(2026, 10, 3), lastAt: at(2026, 11, 25) }, now))
    .toBe('3 workouts \u00B7 trained 3 Nov to 25 Dec');
  expect(archivedPlanMeta({}, '3 workouts', { firstAt: at(2025, 11, 1), lastAt: at(2025, 11, 1) }, now))
    .toBe('3 workouts \u00B7 trained 1 Dec 2025');
});

test('a plan never trained from says when it was made, and nothing when that is unknown', () => {
  expect(archivedPlanMeta({ createdAt: at(2026, 11, 26) }, '3 workouts', null, now)).toBe('3 workouts \u00B7 created 26 Dec');
  expect(archivedPlanMeta({}, null, null, now)).toBeNull();
});

test('the archived rows on Train draw it', () => {
  const screen = fs.readFileSync(path.join(__dirname, '..', '..', 'screens', 'PlansScreen.js'), 'utf8');
  expect(screen).toContain('meta={archived ? archivedPlanMeta(plan, planMeta(plan), archivedSpans[plan.id]) : planMeta(plan)}');
});
