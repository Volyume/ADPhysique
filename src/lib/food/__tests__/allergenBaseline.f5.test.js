/**
 * F5 baseline (N-032): the allergen functions' behaviour for foods WITHOUT pack tags, captured from the code
 * as it was before pack data was read. Every value below was recorded from the old implementation; the
 * suite proves the new one gives byte-identical answers for such foods (rule one: only ever ADD warnings).
 */
import {
  allergenHits, allergenHitLabels, allergenRowLine, allergenConfirmCopy, splitByAllergen,
  allergenMatchesIn, allergenGroupConfirmCopy, ALLERGEN_SEARCH_NOTE_PLAIN,
} from '../allergenMatch';
import { ALLERGEN_TAGS } from '../foodRoles';

const FOODS = [
  { food_ref: 'curated:oats', name: 'Oats' },
  { food_ref: 'curated:cod', name: 'Cod' },
  { food_ref: 'off:1', name: 'Mature Cheddar Cheese', brand: 'Cathedral City' },
  { food_ref: 'custom:1', name: 'Protein bar', brand: 'Peanut Co' },
  { food_ref: 'off:2', name: 'Houmous' },
  { food_ref: 'off:3', name: 'Coconut water' },
  { food_ref: 'off:4', name: 'Chocolate bar' },
  { food_ref: 'off:5', name: 'Chicken breast' },
  { food_ref: 'off:6', name: 'Egg mayo sandwich', brand: 'Tesco' },
  { food_ref: 'off:7', name: 'Prawn and mussel pasta' },
  { food_ref: 'global:9', name: 'Soya milk', barcode_ean: '5000000000009' },
  { name: 'Nameless ref' },
];

describe('F5 baseline: foods with no pack tags behave as before', () => {
  test('allergenHits for every food against every single tag and the full set', () => {
    const out = {};
    for (const f of FOODS) {
      out[f.name] = {};
      for (const t of ALLERGEN_TAGS) out[f.name][t] = allergenHits(f, [t]).length ? 1 : 0;
      out[f.name].ALL = allergenHits(f, ALLERGEN_TAGS);
    }
    expect(out).toMatchSnapshot();
  });

  test('order follows the person\'s tags, not the food', () => {
    expect(allergenHits({ food_ref: 'off:6', name: 'Egg mayo wrap' }, ['eggs', 'milk', 'cereals_gluten'])).toEqual(['eggs', 'cereals_gluten']);
  });

  test('labels, row line, confirm copy, group copy, split and notes', () => {
    const hits = ['milk', 'nuts', 'eggs'];
    expect(allergenHitLabels(hits)).toEqual(['milk', 'tree nuts', 'eggs']);
    expect(allergenRowLine(hits)).toBe('Name suggests milk, tree nuts and eggs, which you set as an allergen');
    expect(allergenConfirmCopy({ name: 'Cheddar' }, ['milk'])).toMatchSnapshot();
    const m = allergenMatchesIn(FOODS, ['milk', 'eggs', 'fish']);
    expect(m.map((x) => [x.food.name, x.hits])).toMatchSnapshot();
    expect(allergenGroupConfirmCopy(m, 'Lunch')).toMatchSnapshot();
    expect(allergenGroupConfirmCopy(m.slice(0, 1), null)).toMatchSnapshot();
    const { shown, hidden } = splitByAllergen(FOODS, ['milk', 'peanuts']);
    expect([shown.map((f) => f.name), hidden.map((f) => f.name)]).toMatchSnapshot();
    expect(ALLERGEN_SEARCH_NOTE_PLAIN).toMatchSnapshot();
  });
});
