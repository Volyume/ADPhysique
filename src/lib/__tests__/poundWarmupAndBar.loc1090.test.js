/**
 * LOC-1090 review round 1 (F-174, F-175): a pound lifter's bar and warm-up
 * ramp must be worked out in pounds, not in kilograms with a pound label.
 * Fails on f694c12ae: a 45 lb bar was stored as 20.5 kg (45.2 lb), the
 * default bar read 44.1 lb, and the ramp rounded to 2.5 kg (55.1, 82.7,
 * 110.2 lb) with no plate caption.
 */
import { warmupRamp, barKgFor, clampBarKg } from '../warmupRamp';
import { lbToKg, kgToLb } from '../gymLoad';
import { plateCaption } from '../plateCaption';

describe('pound user: bar and warm-up ramp', () => {
  const bar = barKgFor(clampBarKg(lbToKg(45)), 'lbs');
  const working = lbToKg(135);

  test('a 45 lb bar stays 45 lb, and the default bar reads 45 lb', () => {
    expect(kgToLb(bar)).toBe(45);
    expect(kgToLb(barKgFor(20, 'lbs'))).toBe(45);
  });

  test('empty bar 45 lb, every row a multiple of 5 lb, each with a plate caption and a round trip', () => {
    const rows = warmupRamp(working, { isBarbell: true, barKg: bar, unit: 'lbs' });
    expect(rows.length).toBeGreaterThan(1);
    expect(kgToLb(rows[0].weight)).toBe(45);
    expect(rows[0].isBar).toBe(true);
    for (const r of rows) {
      const lb = kgToLb(r.weight);
      expect(lb % 5).toBe(0);
      expect(lbToKg(lb)).toBe(r.weight);
      if (!r.isBar) expect(plateCaption(lb, kgToLb(bar), 'lbs')).not.toBeNull();
    }
  });

  test('kilogram users are unchanged', () => {
    const rows = warmupRamp(100, { isBarbell: true, barKg: barKgFor(20, 'kg') });
    expect(rows.map((r) => r.weight)).toEqual([20, 40, 60, 80]);
    expect(barKgFor(20.3, 'kg')).toBe(20.5);
  });
});
