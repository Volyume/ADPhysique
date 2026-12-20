/**
 * Diet-break wording is one thing everywhere (lane E4, L4, copy only).
 * The protective suggestion is "one to two weeks at maintenance calories":
 * the engine message, every coach note and the screen say the same. No
 * trigger week, threshold or branch is touched here.
 */
const fs = require('fs');
const path = require('path');
const { shouldSuggestDietBreak, DIET_BREAK_THRESHOLD_WEEKS } = require('../nutritionEngine');

const PHRASE = /one to two weeks at maintenance calories/i;

test('the engine message says one to two weeks at maintenance calories', () => {
  const now = new Date('2026-12-20T12:00:00Z');
  const start = new Date(now.getTime() - DIET_BREAK_THRESHOLD_WEEKS * 7 * 86400000);
  const r = shouldSuggestDietBreak(start, now);
  expect(r.suggest).toBe(true);
  expect(r.message).toMatch(PHRASE);
  expect(r.message).not.toMatch(/2-week/i);
});

test('the threshold is unchanged', () => {
  expect(DIET_BREAK_THRESHOLD_WEEKS).toBe(8);
});

test('every coach diet-break note uses the same wording', () => {
  const src = fs.readFileSync(path.resolve(__dirname, '../weeklyCoach.js'), 'utf8');
  const start = src.indexOf('// ── DIET BREAK SUGGESTION');
  const end = src.indexOf('// ── ONE DAILY TRUTH');
  expect(start).toBeGreaterThan(-1);
  expect(end).toBeGreaterThan(start);
  const block = src.slice(start, end);
  // Six notes: cut set N weeks / eating below maintenance N weeks / 8 to 11 weeks,
  // each on the dated path and on the older-profile fallback path.
  expect((block.match(/one to two weeks at maintenance calories/gi) || []).length).toBe(6);
  expect(block).not.toMatch(/full week at maintenance|full calorie need/i);
});
