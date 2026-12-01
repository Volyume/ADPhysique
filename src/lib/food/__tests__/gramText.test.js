/**
 * gramText (LOC-742 Step 7, review item 63): a gram figure is "228 g", never
 * "228g", on the redesigned path, and the text is untouched with the flag off.
 * Display text only: no number changes.
 */
import { spaceGrams, gramText } from '../gramText';

const NBSP = '\u00a0';

describe('spaceGrams', () => {
  test.each([
    ['228g', `228${NBSP}g`],
    ['Your 228g target', `Your 228${NBSP}g target`],
    ['Protein: 78g', `Protein: 78${NBSP}g`],
    ['5.5g', `5.5${NBSP}g`],
    ['1,200g', `1,200${NBSP}g`],
    ['At 2.2 g/kg bodyweight (180g), it is', `At 2.2 g/kg bodyweight (180${NBSP}g), it is`],
    ['The hard floor is 40g.', `The hard floor is 40${NBSP}g.`],
  ])('%s', (input, expected) => {
    expect(spaceGrams(input)).toBe(expected);
  });

  test('leaves already spaced figures, other units and words that start with g alone', () => {
    for (const s of ['228 g', '90 kg', '2 grams', '3 gain', '12 g/kg', 'gram 5', '200 kcal', 'a 5gb file']) {
      expect(spaceGrams(s)).toBe(s);
    }
  });

  test('not text: returned as it is', () => {
    expect(spaceGrams(null)).toBeNull();
    expect(spaceGrams(undefined)).toBeUndefined();
    expect(spaceGrams(42)).toBe(42);
  });

  test('changes only the space: removing it gives back the original digits and letters', () => {
    const original = 'Protein 228g, carbs 547g, fat 78g, fibre 30g.';
    expect(spaceGrams(original).replace(new RegExp(NBSP, 'g'), '')).toBe(original);
  });
});

describe('gramText', () => {
  test('flag off: exactly the text the screen built', () => {
    expect(gramText('228g', false)).toBe('228g');
  });
  test('flag on: spaced', () => {
    expect(gramText('228g', true)).toBe(`228${NBSP}g`);
  });
});
