/**
 * LOC-1214 (s2, rows F-257 and F-104; owner answer 11 Dec 2026, superseding
 * D75 for these states): the wider chain. Pins, written to fail:
 *  - withholdsFiguresWiderChain withholds under calm, a positive SCOFF score
 *    (2 or more), an open flag, a failed read of either input, the unknown
 *    state and no state at all, and only then;
 *  - the Diary composes its figure withhold from this one helper over
 *    deriveSafetyState (with the store's SCOFF score), starts withheld, passes
 *    it to the day panel and every meal, and closes banking with it;
 *  - useWeightTrend (the Progress Bodyweight block) routes a positive SCOFF
 *    score into the calm branch, so the figure is withheld.
 */
import fs from 'fs';
import path from 'path';
import { deriveSafetyState, withholdsFiguresWiderChain, SAFETY_STATE_UNKNOWN } from '../safetyState';

describe('withholdsFiguresWiderChain', () => {
  const v = (args) => withholdsFiguresWiderChain(deriveSafetyState(args));

  test('normal mode, no flag, no or a negative SCOFF score: figures show', () => {
    expect(v({ mode: 'unspecified', edFlag: null })).toBe(false);
    expect(v({ mode: 'normal', edFlag: null, scoffScore: 1 })).toBe(false);
    expect(v({ mode: null, edFlag: null, scoffScore: 0 })).toBe(false);
  });

  test.each([
    ['calm mode', { mode: 'calm', edFlag: null }],
    ['a positive SCOFF score of 2', { mode: 'unspecified', edFlag: null, scoffScore: 2 }],
    ['a positive SCOFF score of 5', { mode: 'normal', edFlag: null, scoffScore: 5 }],
    ['an open flag', { mode: 'unspecified', edFlag: { id: 'f1' } }],
    ['a failed wellbeing read', { mode: 'read_failed', edFlag: null }],
    ['a failed flag read', { mode: 'unspecified', edFlag: 'read_failed' }],
  ])('%s withholds', (_label, args) => {
    expect(v(args)).toBe(true);
  });

  test('fails closed: no state and the unknown state withhold', () => {
    expect(withholdsFiguresWiderChain(null)).toBe(true);
    expect(withholdsFiguresWiderChain(undefined)).toBe(true);
    expect(withholdsFiguresWiderChain(SAFETY_STATE_UNKNOWN)).toBe(true);
  });
});

describe('wiring (source guards)', () => {
  const read = (rel) => fs.readFileSync(path.join(__dirname, '..', '..', rel), 'utf8');

  test('the Diary withholds from the one helper, starts withheld, and passes it on', () => {
    const src = read('screens/DiaryScreen.js');
    expect(src).toMatch(/const \[loadedWithheld, setFiguresWithheld\] = useState\(true\);\n\s+const figuresWithheld = loadedWithheld \|\| raised\.scoff \|\| raised\.edFlag;/);
    expect(src).toMatch(/setFiguresWithheld\(withholdsFiguresWiderChain\(deriveSafetyState\(\{ mode: calmRaw, edFlag, scoffScore \}\)\)\);/);
    expect(src).toMatch(/scoffScore: s\.userProfile\?\.scoffScore,/);
    expect(src).toMatch(/<NutritionSummary[\s\S]*?withheld=\{figuresWithheld\}[\s\S]*?\/>/);
    expect(src).toMatch(/<MealSection[\s\S]*?figuresWithheld=\{figuresWithheld\}[\s\S]*?\/>/);
    expect(src).toMatch(/bankingAvailableFor\(targets, \{ edFlagOpen, calmOn, figuresWithheld, deficitHeld \}\);/);
  });

  test('useWeightTrend sends a positive SCOFF score into the calm (withheld) branch', () => {
    const src = read('hooks/useWeightTrend.js');
    expect(src).toMatch(/deriveSafetyState\(\{/);
    expect(src).toMatch(/\|\| \(safety\.scoffPositive && !edFlag\)/);
  });
});
