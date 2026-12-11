/**
 * Pins detectPR's reset floor (LOC-970, LOC-960 plan D11): after a personal-record
 * reset the PR check compares a new set only with sets logged since the
 * floor, so the next eligible set is judged on its own (an empty comparison is
 * the logger's honest first-lift case, not a record claim). Written to fail on the
 * code before the change: detectPR took no floor, so an old heavier set still
 * blocked every record. With no floor, or a floor of zero, behaviour is exactly
 * what it was, and nothing here reads or changes a stored set.
 */
import { detectPR, calculate1RM } from '../algorithms';
import { setsSince } from '../recordsResets';

const DAY = 24 * 60 * 60 * 1000;
const NOW = Date.UTC(2026, 11, 10, 12, 0, 0);
const row = (weight, reps, createdAt, extra = {}) => ({ weight, actualReps: reps, createdAt, setType: 'straight', ...extra });
const history = [row(100, 5, NOW - 60 * DAY), row(80, 8, NOW - 10 * DAY)];
const exercise = { loadSemantics: 'total' };

describe('detectPR with a reset floor', () => {
  test('without a floor an older, heavier set still stands in the way (unchanged behaviour)', () => {
    expect(detectPR(row(90, 5, NOW), history, exercise)).toEqual([]);
    expect(detectPR(row(90, 5, NOW), history, exercise, 'kg', { floorMs: 0 })).toEqual([]);
    expect(detectPR(row(90, 5, NOW), history, exercise, 'kg', null)).toEqual([]);
  });

  test('with a floor after the heavy set, the new set is compared only with what came after it', () => {
    const prs = detectPR(row(90, 5, NOW), history, exercise, 'kg', { floorMs: NOW - 30 * DAY });
    expect(prs.map((p) => p.type)).toContain('1rm_estimate');
    expect(prs.find((p) => p.type === '1rm_estimate').previousValue).toBeCloseTo(calculate1RM(80, 8), 5);
  });

  test('a floor after every earlier set leaves an empty comparison: the logger\'s own first-lift gate takes over', () => {
    // The logger calls detectPR only when the comparison is non-empty, and says "starting point" (never a record)
    // when it is empty, exactly as for an exercise met for the first time. After a reset that is what the next set gets.
    expect(setsSince(history, NOW - 1 * DAY)).toEqual([]);
    expect(detectPR(row(40, 5, NOW), history, exercise, 'kg', { floorMs: NOW - 1 * DAY }).every((p) => p.previousValue == null)).toBe(true);
  });

  test('the maths and the eligibility are untouched: a warm-up still never counts on either side', () => {
    const withWarmup = [...history, row(200, 5, NOW - 5 * DAY, { setType: 'warmup' })];
    const prs = detectPR(row(90, 5, NOW), withWarmup, exercise, 'kg', { floorMs: NOW - 30 * DAY });
    expect(prs.length).toBeGreaterThan(0);
  });

  test('an assistance machine reads the floor too (less help is stronger)', () => {
    const assisted = { loadSemantics: 'assisted' };
    const hist = [row(10, 8, NOW - 60 * DAY), row(30, 8, NOW - 5 * DAY)];
    expect(detectPR(row(20, 8, NOW), hist, assisted)).toEqual([]);
    const prs = detectPR(row(20, 8, NOW), hist, assisted, 'kg', { floorMs: NOW - 30 * DAY });
    expect(prs.map((p) => p.type)).toContain('least_assistance');
  });

  test('the history list passed in is not mutated', () => {
    const copy = history.map((h) => ({ ...h }));
    detectPR(row(90, 5, NOW), history, exercise, 'kg', { floorMs: NOW - 30 * DAY });
    expect(history).toEqual(copy);
  });
});

describe('setsSince', () => {
  test('keeps rows at or after the floor and rows with no usable time; returns the input with no floor', () => {
    const rows = [row(1, 1, NOW - 10 * DAY), row(2, 2, NOW), { weight: 3, actualReps: 3 }, row(4, 4, NOW - 1)];
    expect(setsSince(rows, NOW - 5 * DAY).map((r) => r.weight)).toEqual([2, 3, 4]);
    expect(setsSince(rows, 0)).toBe(rows);
    expect(setsSince(rows, NaN)).toBe(rows);
    expect(setsSince(null, NOW)).toEqual([]);
  });
});
