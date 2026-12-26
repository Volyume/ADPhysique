/**
 * format.js — en-GB number + energy-unit display helpers.
 *
 * The energy block locks the kcal⇄kJ DISPLAY contract: the conversion is
 * display-only (stored values + nutrition targets + the coaching engine stay in
 * kcal), 1 kcal = 4.184 kJ, output is whole-number en-GB-grouped, and a
 * non-finite input never prints NaN.
 *
 * The `formatWithUnit`/`NBSP` block locks the P-15 fix (ux-copy-polish audit
 * 2026-07-12): a non-breaking space between a number and its unit so the
 * pair can never line-wrap apart, for kg/lb/kcal/cm display strings.
 */
import {
  formatNumber, formatDecimal,
  toEnergy, energyUnitLabel, formatEnergy, KJ_PER_KCAL,
  formatWithUnit, NBSP,
} from '../format';

describe('formatNumber / formatDecimal (en-GB)', () => {
  test('groups thousands and tolerates non-finite', () => {
    expect(formatNumber(3400)).toBe('3,400');
    expect(formatNumber(NaN)).toBe('0');
    expect(formatNumber(undefined, { fallback: '—' })).toBe('—');
    expect(formatDecimal(2.5, 1)).toBe('2.5');
  });
});

test('figures are written digit for digit as the platform writes en-GB, without asking it each time', () => {
  // eslint-disable-next-line global-require
  const { weightFigure } = require('../format');
  const same = (v) => {
    expect(formatNumber(v)).toBe(v.toLocaleString('en-GB'));
    for (const dp of [0, 1, 2]) expect(formatDecimal(v, dp)).toBe(v.toLocaleString('en-GB', { minimumFractionDigits: dp, maximumFractionDigits: dp }));
    for (const dp of [1, 2]) expect(weightFigure(v, dp)).toBe(v.toLocaleString('en-GB', { maximumFractionDigits: dp }));
  };
  [0, -0, 0.5, 1.005, 2.675, 9.995, 99.95, 999.995, 1000, 1234567.891, -0.4, -12.345, 40.823, 1e21, 1e-7].forEach(same);
  for (let i = 0; i < 4000; i += 1) { same((i * 7919 % 100003) / 8); same(-(i * 104729 % 1000003) / 1000); }
});

describe('toEnergy — kcal ⇄ kJ conversion (display only)', () => {
  test('kcal is the identity (rounded to whole)', () => {
    expect(toEnergy(1680, 'kcal')).toBe(1680);
    expect(toEnergy(1680.4)).toBe(1680); // default unit is kcal
    expect(toEnergy(99.6, 'kcal')).toBe(100);
  });
  test('kj multiplies by 4.184 and rounds', () => {
    expect(KJ_PER_KCAL).toBe(4.184);
    expect(toEnergy(1000, 'kj')).toBe(4184);
    expect(toEnergy(100, 'kj')).toBe(418);   // 418.4 -> 418
    expect(toEnergy(250, 'kj')).toBe(1046);  // 1046.0
  });
  test('non-finite input is 0, never NaN', () => {
    expect(toEnergy(NaN, 'kj')).toBe(0);
    expect(toEnergy(undefined, 'kcal')).toBe(0);
    expect(toEnergy(null, 'kj')).toBe(0);
    expect(Number.isNaN(toEnergy('x', 'kj'))).toBe(false);
  });
});

describe('energyUnitLabel', () => {
  test('maps the pref value to its label, defaulting to kcal', () => {
    expect(energyUnitLabel('kcal')).toBe('kcal');
    expect(energyUnitLabel('kj')).toBe('kJ');
    expect(energyUnitLabel()).toBe('kcal');
    expect(energyUnitLabel('garbage')).toBe('kcal');
  });
});

describe('formatEnergy — grouped display in the chosen unit', () => {
  test('number only by default, with en-GB grouping', () => {
    expect(formatEnergy(7029, 'kcal')).toBe('7,029');
    expect(formatEnergy(1680, 'kj')).toBe('7,029'); // 1680 * 4.184 = 7029.12 -> 7,029
  });
  test('appends the unit label when asked', () => {
    expect(formatEnergy(1680, 'kcal', { withUnit: true })).toBe('1,680 kcal');
    expect(formatEnergy(1680, 'kj', { withUnit: true })).toBe('7,029 kJ');
  });
  test('non-finite falls back without NaN', () => {
    expect(formatEnergy(NaN, 'kj', { withUnit: true })).toBe('0 kJ');
  });
});

describe('formatWithUnit / NBSP (P-15)', () => {
  test('NBSP is the actual non-breaking space character, not a plain space', () => {
    expect(NBSP).toBe(' ');
    expect(NBSP).not.toBe(' ');
    expect(NBSP.charCodeAt(0)).toBe(160);
  });

  test('joins a formatted number and unit with NBSP for kg/lb/kcal/cm', () => {
    expect(formatWithUnit(formatNumber(100), 'kg')).toBe('100 kg');
    expect(formatWithUnit(formatNumber(3400), 'kg')).toBe('3,400 kg');
    expect(formatWithUnit('168', 'lb')).toBe('168 lb');
    expect(formatWithUnit(formatNumber(2450), 'kcal')).toBe('2,450 kcal');
    expect(formatWithUnit('180', 'cm')).toBe('180 cm');
  });

  test('never uses a plain breakable space between value and unit', () => {
    expect(formatWithUnit('100', 'kg')).not.toMatch(/100 kg/);
    expect(formatWithUnit('100', 'kg').split(' ')).toEqual(['100', 'kg']);
  });
});

// Food audit follow-up 2026-10-16, item 4: the energy as a screen reader says it.
describe('spokenEnergy', () => {
  const { spokenEnergy } = require('../format');
  test('says calories (singular at one) and kilojoules, never the unit letters', () => {
    expect(spokenEnergy(265, 'kcal')).toBe('265 calories');
    expect(spokenEnergy(1, 'kcal')).toBe('1 calorie');
    expect(spokenEnergy(1500, 'kcal')).toBe('1,500 calories');
    expect(spokenEnergy(265, 'kj')).toBe('1,109 kilojoules');
    expect(spokenEnergy(0.25, 'kj')).toBe('1 kilojoule');
    expect(spokenEnergy(NaN)).toBe('0 calories');
  });
});

describe('workoutMinutes: one wording for how long a workout took', () => {
  const { workoutMinutes } = require('../format');
  test('whole minutes, "Under 1 min" for less than one, and nothing for a length never recorded', () => {
    expect([55, 1, 1.4, 0, 0.4].map(workoutMinutes)).toEqual(['55 min', '1 min', '1 min', 'Under 1 min', 'Under 1 min']);
    expect([null, undefined, '', NaN, -3].map(workoutMinutes)).toEqual([null, null, null, null, null]);
  });
});
