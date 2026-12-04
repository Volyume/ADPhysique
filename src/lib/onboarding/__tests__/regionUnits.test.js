/**
 * regionUnits.test.js (LOC-870, F-403): the starting body weight and height
 * units follow the phone's region. UK stone, US pounds, anywhere else (or a
 * phone that does not say) kilograms; UK and US feet and inches, anywhere else
 * centimetres. It is a starting choice only: the pure functions return a value
 * the screen seeds its state with, and nothing here reads or writes a saved
 * weight or height.
 */
import {
  regionFromLocale, defaultBodyWeightUnit, defaultHeightUnit, deviceLocale,
} from '../regionUnits';

describe('regionFromLocale', () => {
  test.each([
    ['en-GB', 'GB'], ['en_US', 'US'], ['en-Latn-US', 'US'], ['de-DE', 'DE'], ['es-419', '419'],
    ['en', null], ['', null], [null, null], [undefined, null], [42, null],
  ])('%p -> %p', (tag, region) => {
    expect(regionFromLocale(tag)).toBe(region);
  });
});

describe('the starting units', () => {
  test.each([
    ['en-GB', 'st', 'imperial'],
    ['en-US', 'lbs', 'imperial'],
    ['en-IE', 'kg', 'metric'],
    ['en-AU', 'kg', 'metric'],
    ['de-DE', 'kg', 'metric'],
    ['fr', 'kg', 'metric'],
    [null, 'kg', 'metric'],
  ])('%p -> weight %s, height %s', (locale, weight, height) => {
    expect(defaultBodyWeightUnit(locale)).toBe(weight);
    expect(defaultHeightUnit(locale)).toBe(height);
  });

  test('the phone locale is read through Intl and a failure means "does not say"', () => {
    expect(typeof deviceLocale()).toMatch(/string|object/);
    const real = Intl.DateTimeFormat;
    Intl.DateTimeFormat = () => { throw new Error('no intl'); };
    try {
      expect(deviceLocale()).toBeNull();
      expect(defaultBodyWeightUnit()).toBe('kg');
      expect(defaultHeightUnit()).toBe('metric');
    } finally {
      Intl.DateTimeFormat = real;
    }
  });
});
