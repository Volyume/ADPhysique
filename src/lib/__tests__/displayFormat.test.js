/**
 * The shared number and date formatter (LOC-742 Step 2; review items 5, 51, 60,
 * 61 and 63 of the design review at tag loc742-review). One table of every
 * pattern those items name, so a screen that formats through
 * src/lib/displayFormat.js cannot drift to "x", "Sept", " - ", "1625" or
 * "228g". Display only: stored values are untouched.
 */
import {
  SEP, DASH, MINUS, formatLoad, formatGrams, formatCount, formatSet, joinSep, formatRange,
  formatDateRange, formatSigned, formatNegative, formatDate, joinFigureUnit, breakAtDots,
  shapeInline, splitDisplayFigure, plural,
} from '../displayFormat';
import { NBSP } from '../format';

describe('displayFormat: the one writing style (items 5, 51, 63)', () => {
  test.each([
    ['a set uses the multiplication sign', formatSet(34, 8), '34 kg × 8'],
    ['a set in pounds', formatSet(34, 8, 'lbs'), '75 lb × 8'],
    ['a load', formatLoad(180), '180 kg'],
    ['a load drops a trailing zero', formatLoad(82.5), '82.5 kg'],
    ['a rep range uses the en dash', formatRange(8, 10), '8\u2060–\u206010'],
    ['a decimal range', formatRange('2.2', '3.0'), '2.2\u2060–\u20603.0'],
    ['a date range uses the en dash with spaces', formatDateRange('Mon 16 Nov', 'Sun 22 Nov'), 'Mon 16 Nov – Sun 22 Nov'],
    ['a line joins its parts with the middle dot', joinSep('Week 3 of 8', 'Upper body', null, false, ''), 'Week 3 of 8 · Upper body'],
    ['a positive change', formatSigned(0.2), '+0.2'],
    ['a negative change uses the true minus', formatSigned(-0.4), '−0.4'],
    ['zero has no sign', formatSigned(0), '0.0'],
    ['a negative that rounds to zero has no sign', formatSigned(-0.04), '0.0'],
    ['a negative whole number', formatNegative(-28), '−28'],
    ['thousands separators', formatCount(1625), '1,625'],
    ['thousands separators on a larger figure', formatCount(17192), '17,192'],
    ['a figure under a thousand', formatCount(228), '228'],
    ['a count rounds', formatCount(1991.6), '1,992'],
    ['grams are spaced', formatGrams(228), '228 g'],
    ['grams accept a signed figure', formatGrams(formatSigned(-28, 0)), '−28 g'],
  ])('%s', (_name, actual, expected) => {
    expect(actual).toBe(expected);
  });

  test('the separators are the named constants', () => {
    expect(SEP).toBe(' · ');
    expect(DASH).toBe('–');
    expect(MINUS).toBe('−');
  });

  test('missing values are empty text, never "NaN" or "undefined"', () => {
    expect(formatLoad(null)).toBe('');
    expect(formatGrams(undefined)).toBe('');
    expect(formatGrams(Number.NaN)).toBe('');
    expect(formatCount(null)).toBe('');
    expect(formatSigned(Number.NaN)).toBe('');
  });
});

describe('displayFormat: dates (item 5)', () => {
  // A phone's own day: a local date, as the app's local-day rule reads it.
  const d = new Date(2026, 8, 24, 12); // Thu 24 Sep 2026
  test.each([
    ['day', 'Thu 24 Sep'],
    ['header', 'Thu, 24 Sep'],
    ['short', '24 Sep'],
    ['weekday', 'Thursday'],
    ['long', '24 September 2026'],
    ['longDay', 'Thursday 24 Sep'],
    ['month', 'September'],
    ['short-year', '24 Sep 2026'],
  ])('style %s', (style, expected) => {
    expect(formatDate(d, style)).toBe(expected);
  });
  test('September is "Sep", never "Sept", in every short style', () => {
    for (const style of ['day', 'header', 'short', 'longDay', 'short-year']) {
      expect(formatDate(d, style)).not.toMatch(/Sept\b/);
    }
  });
  test('the default style is the day style', () => {
    expect(formatDate(d)).toBe('Thu 24 Sep');
  });
});

describe('displayFormat: a figure kept with its unit (items 60 and 61)', () => {
  test('inline text joins the pair with a no-break space', () => {
    expect(joinFigureUnit('92.4 kg')).toBe(`92.4${NBSP}kg`);
    expect(joinFigureUnit('1,992 kcal/day')).toBe(`1,992${NBSP}kcal/day`);
    expect(joinFigureUnit('Protein 62 / 228 g')).toBe(`Protein 62 / 228${NBSP}g`);
    expect(joinFigureUnit('8 reps · 3 sets')).toBe(`8${NBSP}reps · 3${NBSP}sets`);
    expect(joinFigureUnit('70 %')).toBe(`70${NBSP}%`);
  });
  test('a word that only starts like a unit is left alone', () => {
    expect(joinFigureUnit('30 grams')).toBe('30 grams');
    expect(joinFigureUnit('5 gentle days')).toBe('5 gentle days');
    expect(joinFigureUnit('3 gold stars')).toBe('3 gold stars');
  });
  test('non-text passes through', () => {
    expect(joinFigureUnit(42)).toBe(42);
    expect(joinFigureUnit(null)).toBe(null);
  });
  test('a web address gets break points beside its dots, nothing else is touched', () => {
    expect(breakAtDots('beatingeatingdisorders.org.uk')).toBe('beatingeatingdisorders.​org.​uk');
    expect(breakAtDots('Call on 1.5 times a week')).toBe('Call on 1.5 times a week');
  });
  test('shapeInline applies both rules', () => {
    expect(shapeInline('92.4 kg at volyume.app')).toBe(`92.4${NBSP}kg at volyume.​app`);
  });
  test('a display figure splits into figure, unit and what follows', () => {
    expect(splitDisplayFigure('1,992 kcal/day')).toEqual({ figure: '1,992', unit: 'kcal/day', rest: null });
    expect(splitDisplayFigure('34 kg × 8')).toEqual({ figure: '34', unit: 'kg', rest: '× 8' });
    expect(splitDisplayFigure('−28 g')).toEqual({ figure: '−28', unit: 'g', rest: null });
  });
  test('text that is not a figure with a unit does not split', () => {
    expect(splitDisplayFigure('Week 3 of 8')).toBeNull();
    expect(splitDisplayFigure('30 grams')).toBeNull();
    expect(splitDisplayFigure(null)).toBeNull();
  });
});

// LOC-872 (F-424): the one plural helper, so a count never reads "1 sets" or
// "2 person" and a screen never writes its own `n === 1 ? 'x' : 'xs'`.
describe('plural (F-424)', () => {
  test.each([
    [1, 'set', undefined, 'set'],
    [0, 'set', undefined, 'sets'],
    [2, 'set', undefined, 'sets'],
    [12, 'session', undefined, 'sessions'],
    [1.5, 'week', undefined, 'weeks'],
    [1, 'person', 'people', 'person'],
    [3, 'person', 'people', 'people'],
    [0, 'person', 'people', 'people'],
    [2, 'workout', undefined, 'workouts'],
  ])('plural(%p, %p, %p) is %p', (n, word, irregular, expected) => {
    expect(plural(n, word, irregular)).toBe(expected);
  });

  test('a count and its word read as the sentence does', () => {
    expect(`${1} ${plural(1, 'rep')}`).toBe('1 rep');
    expect(`${8} ${plural(8, 'rep')}`).toBe('8 reps');
  });

  test('a string count is read as a number', () => {
    expect(plural('1', 'rep')).toBe('rep');
    expect(plural('8', 'rep')).toBe('reps');
  });
});

describe('keepRangeTogether (LOC-1100, R68)', () => {
  const { keepRangeTogether } = require('../displayFormat');
  test('a rep range takes a word joiner after the dash and no-break spaces, so it cannot split', () => {
    expect(keepRangeTogether('3 × 6–10 reps')).toBe('3\u00a0×\u00a06–\u206010\u00a0reps');
  });
  test('leaves other spaces and a non-range dash alone', () => {
    expect(keepRangeTogether('Prioritises your 6–10 rep range')).toBe('Prioritises your 6–\u206010\u00a0rep range');
    expect(keepRangeTogether('Back · Barbell – note')).toBe('Back · Barbell – note');
    expect(keepRangeTogether(null)).toBe(null);
  });
});

// Audit 10 (Y10-003): an email address is one unit. It never parts at a dot ("support@volyume. / app"); when a line is too
// narrow for it, it parts once, after the "@".
describe('breakAtDots and an email address', () => {
  const { breakAtDots } = require('../displayFormat');
  const ZWSP = '\u200b';
  it('never adds a break at a dot inside an email address', () => {
    const out = breakAtDots('Write to support@volyume.app and we will read it.');
    expect(out).toContain('volyume.app');
    expect(out).not.toContain(`volyume.${ZWSP}app`);
  });
  it('lets the address part once, after the @', () => {
    expect(breakAtDots('support@volyume.app')).toBe(`support@${ZWSP}volyume.app`);
  });
  it('still gives a web address its break points', () => {
    expect(breakAtDots('See volyume.app/privacy')).toBe(`See volyume.${ZWSP}app/privacy`);
  });
});

describe('timesSign (the coach\'s sentences on screen)', () => {
  const { timesSign } = require('../displayFormat');
  test('a load by reps reads with the multiplication sign', () => {
    expect(timesSign('You did 248 lb x 4 (to failure).')).toBe('You did 248 lb \u00d7 4 (to failure).');
    expect(timesSign('12 kg each hand x 12, 11; 60 kg x 8')).toBe('12 kg each hand \u00d7 12, 11; 60 kg \u00d7 8');
  });
  test('words and non-strings are left alone', () => {
    expect(timesSign('a box x-ray')).toBe('a box x-ray');
    expect(timesSign(null)).toBeNull();
  });
});
