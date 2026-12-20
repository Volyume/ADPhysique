/**
 * Elite coaching standards round one, T2 (2026-12-20): a recovery week is half
 * the sets at the SAME load with reps = max(base - 3, ceil(base x 0.6)), never
 * above the base and never below one. Previously reps were halved on top of
 * the halved sets (about six reps in reserve while the app says four).
 * Real engine, no mocks.
 */
const { generateDeloadPrescription, deloadRepsFor } = require('../algorithms');

const peak = (n, reps, weight = 80) =>
  Array.from({ length: n }, () => ({ weight, actualReps: reps, setType: 'straight' }));

describe('T2 deload reps', () => {
  test.each([
    [3, 2], [5, 3], [8, 5], [10, 7], [12, 9], [15, 12], [20, 17],
  ])('base %i reps -> %i reps at the same load, RIR 4', (base, expected) => {
    const out = generateDeloadPrescription(peak(2, base, 72.5), true);
    for (const s of out) {
      expect(s.reps).toBe(expected);
      expect(s.weight).toBe(72.5);
      expect(s.rir).toBe(4);
      expect(s.isDeload).toBe(true);
    }
  });

  test('INVARIANT: reps never exceed the base, never below 1, and volume-load of a half-set week is always below the peak week', () => {
    for (let base = 1; base <= 40; base += 1) {
      const reps = deloadRepsFor(base);
      expect(reps).toBeLessThanOrEqual(base);
      expect(reps).toBeGreaterThanOrEqual(1);
      expect(reps).toBeGreaterThanOrEqual(Math.min(base, Math.ceil(base * 0.6)));
      for (let sets = 2; sets <= 8; sets += 1) {
        const half = Math.ceil(sets / 2);
        const peakLoad = sets * base * 80;
        const deloadLoad = half * reps * 80;
        expect(deloadLoad).toBeLessThan(peakLoad);
      }
    }
  });

  test('a set of one rep stays one rep, and junk input is safe', () => {
    expect(deloadRepsFor(1)).toBe(1);
    expect(deloadRepsFor(2)).toBe(2);
    expect(deloadRepsFor(0)).toBe(1);
    expect(deloadRepsFor(undefined)).toBe(1);
  });

  test('deterministic', () => {
    expect(generateDeloadPrescription(peak(3, 10), true)).toEqual(generateDeloadPrescription(peak(3, 10), true));
  });
});
