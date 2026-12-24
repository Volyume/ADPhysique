/**
 * Tape measurements follow the person's body unit: inches for stone and pounds,
 * centimetres for kg. Stored in centimetres either way.
 */
import { lengthUnitFor, cmToLength, lengthToCm } from '../units';
import { validateBodyMetricForm, keepStoredLengths } from '../bodyMetricValidate';
import { historyRowDetail, readingChangeLine } from '../bodyMetricsDisplay';
import { recompLines } from '../recompReframe';

describe('unit and conversion', () => {
  test('stone and pounds read inches, kg reads centimetres', () => {
    expect(lengthUnitFor('st')).toBe('in');
    expect(lengthUnitFor('lbs')).toBe('in');
    expect(lengthUnitFor('kg')).toBe('cm');
  });
  test('every tenth of an inch survives the round trip through centimetres', () => {
    for (let tenths = 10; tenths <= 1000; tenths += 1) {
      const inches = tenths / 10;
      expect(cmToLength(lengthToCm(inches, 'in'), 'in')).toBe(inches);
    }
  });
});

describe('the form', () => {
  test('typed inches are checked and kept as centimetres', () => {
    const out = validateBodyMetricForm({ waist: '32.5' }, { bwu: 'st', lengthUnit: 'in' });
    expect(out.ok).toBe(true);
    expect(out.data.waistCm).toBe(82.55);
  });
  test('a comma decimal reads the same', () => {
    expect(validateBodyMetricForm({ waist: '32,5' }, { bwu: 'st', lengthUnit: 'in' }).data.waistCm).toBe(82.55);
  });
  test('the range is judged in centimetres and the refusal names inches', () => {
    const out = validateBodyMetricForm({ waist: '130' }, { bwu: 'st', lengthUnit: 'in' });
    expect(out).toEqual({ ok: false, message: 'That waist measurement looks off. Enter a realistic figure in inches.' });
  });
  test('an edit that leaves a box as shown keeps the stored centimetres', () => {
    const entry = { waist: 80, chest: 101 };
    const typed = { waistCm: lengthToCm(cmToLength(80, 'in'), 'in'), chestCm: lengthToCm(41, 'in') };
    expect(keepStoredLengths(typed, entry, 'in')).toEqual({ waistCm: 80, chestCm: 104.14 });
    expect(keepStoredLengths(typed, null, 'in')).toBe(typed);
  });
});

describe('what is shown', () => {
  test('history row, change line and recomposition line follow the unit', () => {
    expect(historyRowDetail({ waist: 82.55 }, { waist: 'Waist' }, 3, 'in')).toBe('Waist 32.5 in');
    expect(readingChangeLine(
      { value: 81.28 }, { value: 82.55, metric_date: '2026-08-03' }, 'in',
    )).toMatch(/^Down 0\.5 in from 32\.5 in on /);
    const vm = { render: true, weeks: 6, measurement: { label: 'Waist', deltaCm: -2.54, fromKey: '2026-08-03' } };
    expect(recompLines(vm, 'kg', 'in')[0]).toMatch(/^Waist down 1 in since /);
    expect(recompLines(vm)[0]).toMatch(/^Waist down 2\.5 cm since /);
  });
});
