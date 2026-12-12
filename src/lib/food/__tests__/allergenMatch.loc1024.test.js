/**
 * LOC-1024 (F-260): the allergen match. Pins what counts as a match (curated tags, then the name and
 * brand), that a food with no mention is NOT called safe, the wording of the row line and the ask,
 * and that the order of rows is kept.
 */
import {
  allergenHits, allergenHitLabels, allergenRowLine, allergenConfirmCopy, splitByAllergen,
} from '../allergenMatch';
import { ALLERGEN_TAGS } from '../foodRoles';

describe('allergenHits', () => {
  test('a curated food is judged on its tags', () => {
    expect(allergenHits({ food_ref: 'curated:oats', name: 'Oats' }, ['cereals_gluten', 'milk'])).toEqual(['cereals_gluten']);
  });

  test('a barcode or custom food is judged on its name and brand', () => {
    expect(allergenHits({ food_ref: 'off:1', name: 'Mature Cheddar Cheese' }, ['milk'])).toEqual(['milk']);
    expect(allergenHits({ food_ref: 'custom:1', name: 'Protein bar', brand: 'Peanut Co' }, ['peanuts'])).toEqual(['peanuts']);
    expect(allergenHits({ food_ref: 'off:2', name: 'Houmous' }, ['sesame'])).toEqual(['sesame']);
  });

  test('matches whole words, so a coconut is not a tree nut and a goat is not an oat', () => {
    expect(allergenHits({ food_ref: 'off:3', name: 'Coconut water' }, ['nuts'])).toEqual([]);
    expect(allergenHits({ food_ref: 'off:4', name: 'Goat joint' }, ['cereals_gluten'])).toEqual([]);
    expect(allergenHits({ food_ref: 'off:5', name: 'Mixed nuts' }, ['nuts'])).toEqual(['nuts']);
    expect(allergenHits({ food_ref: 'off:6', name: 'Free-range eggs' }, ['eggs'])).toEqual(['eggs']);
  });

  test('no match means only that the name does not mention it: no tag is invented', () => {
    expect(allergenHits({ food_ref: 'off:7', name: 'Chicken breast' }, ALLERGEN_TAGS)).toEqual([]);
  });

  test('nothing set, nothing found', () => {
    expect(allergenHits({ food_ref: 'off:1', name: 'Cheese' }, [])).toEqual([]);
    expect(allergenHits({ food_ref: 'off:1', name: 'Cheese' }, undefined)).toEqual([]);
    expect(allergenHits(null, ['milk'])).toEqual([]);
  });

  test('every FSA tag has a keyword pattern (none is silently unchecked by name)', () => {
    const names = {
      celery: 'Celery sticks', cereals_gluten: 'Wheat flour', crustaceans: 'King prawns', eggs: 'Egg mayo', fish: 'Smoked salmon',
      lupin: 'Lupin flour', milk: 'Whole milk', molluscs: 'Mussels', mustard: 'English mustard', nuts: 'Almonds',
      peanuts: 'Peanut butter', sesame: 'Tahini', soya: 'Soya milk', sulphites: 'Sulphite wine',
    };
    for (const tag of ALLERGEN_TAGS) {
      expect([tag, allergenHits({ food_ref: 'off:x', name: names[tag] }, [tag])]).toEqual([tag, [tag]]);
    }
  });
});

describe('wording', () => {
  test('the row line says the name suggests it, never that the food is safe or unsafe', () => {
    expect(allergenRowLine(['milk'])).toBe('Name suggests milk, which you set as an allergen');
    expect(allergenRowLine(['milk', 'nuts', 'eggs'])).toBe('Name suggests milk, tree nuts and eggs, which you set as an allergen');
    expect(allergenRowLine([])).toBeNull();
  });

  test('the ask names the food, the allergen and the basis, and sends the person to the label', () => {
    const copy = allergenConfirmCopy({ name: 'Milk chocolate bar' }, ['milk']);
    expect(copy.title).toBe('Check the label first');
    expect(copy.message).toBe('Milk chocolate bar may contain milk, which you set under Dietary needs. This is based on the food\'s name, so read the label before you eat it.');
    expect(copy.cancel).toBe('Do not add');
    expect(copy.confirm).toBe('Add anyway');
    expect(allergenHitLabels(['cereals_gluten'])).toEqual(['cereals containing gluten']);
  });
});

describe('splitByAllergen', () => {
  test('keeps the order and separates the matches', () => {
    const rows = [{ food_ref: 'off:a', name: 'Cheese' }, { food_ref: 'off:b', name: 'Apple' }, { food_ref: 'off:c', name: 'Whole milk' }];
    const { shown, hidden } = splitByAllergen(rows, ['milk']);
    expect(shown.map((r) => r.name)).toEqual(['Apple']);
    expect(hidden.map((r) => r.name)).toEqual(['Cheese', 'Whole milk']);
  });
});
