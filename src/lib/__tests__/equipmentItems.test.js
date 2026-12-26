/**
 * F-061 (LOC-1206, owner decision 11 Dec 2026): the equipment question is a checklist.
 *
 * What this suite pins: the checklist's answer is always a value of the closed list the engines
 * accept (equipmentOptions), never a profile that needs an item the person did not tick where
 * the vocabulary has such a profile, never a default when nothing was answered, and a profile
 * saved before the checklist existed seeds the ticks that give the same answer back.
 */
import { EQUIPMENT_OPTIONS } from '../equipmentOptions';
import {
  EQUIPMENT_ITEMS, answerFromItems, itemsFromAnswer, equipmentItemsNote, normaliseItems,
} from '../equipmentItems';

const VALUES = EQUIPMENT_OPTIONS.map((o) => o.value);
const KEYS = EQUIPMENT_ITEMS.map((i) => i.key);

describe('answerFromItems', () => {
  test('no tick and no "No equipment" is no answer: nothing is defaulted', () => {
    expect(answerFromItems([])).toBeNull();
    expect(answerFromItems(null)).toBeNull();
    expect(answerFromItems(undefined)).toBeNull();
  });

  test('"No equipment" is the explicit bodyweight answer', () => {
    expect(answerFromItems([], { none: true })).toBe('bodyweight');
  });

  test.each([
    [['barbell', 'dumbbells', 'cables', 'machines'], 'full_gym'],
    [['cables', 'machines'], 'machines_cables'],
    [['cables', 'machines', 'dumbbells'], 'machines_cables'],
    [['barbell', 'dumbbells'], 'home_gym'],
    [['dumbbells'], 'dumbbells_only'],
    [['dumbbells', 'kettlebells'], 'dumbbells_only'],
    [['dumbbells', 'bands'], 'dumbbells_only'],
    [['barbell'], 'barbell_plates'],
    [['cables'], 'machines_cables'],
    [['machines'], 'machines_cables'],
    [['kettlebells'], 'kettlebells'],
    [['bands'], 'bands'],
    [['kettlebells', 'bands'], 'kettlebells'],
  ])('%j gives %s', (items, answer) => {
    expect(answerFromItems(items)).toBe(answer);
  });

  test('every possible set of ticks gives an answer from the shared closed list, or none for the empty set', () => {
    for (let mask = 0; mask < (1 << KEYS.length); mask += 1) {
      const items = KEYS.filter((_, i) => mask & (1 << i));
      const a = answerFromItems(items);
      if (items.length === 0) expect(a).toBeNull();
      else expect(VALUES).toContain(a);
    }
  });

  test('a profile that needs barbells is never given to a person who ticked no barbell', () => {
    for (let mask = 0; mask < (1 << KEYS.length); mask += 1) {
      const items = KEYS.filter((_, i) => mask & (1 << i));
      const a = answerFromItems(items);
      if (!items.includes('barbell')) expect(['barbell_plates', 'full_gym', 'home_gym']).not.toContain(a);
      if (!items.includes('dumbbells') && !items.includes('barbell')) expect(a).not.toBe('home_gym');
    }
  });

  test('the order the ticks were made in does not change the answer', () => {
    expect(answerFromItems(['machines', 'cables', 'dumbbells', 'barbell'])).toBe('full_gym');
    expect(answerFromItems(['dumbbells', 'barbell'])).toBe(answerFromItems(['barbell', 'dumbbells']));
  });
});

describe('itemsFromAnswer', () => {
  test.each(VALUES)('the ticks seeded from %s give the same answer back', (answer) => {
    const { items, none } = itemsFromAnswer(answer);
    expect(answerFromItems(items, { none })).toBe(answer);
  });

  test('an unknown or missing answer seeds nothing', () => {
    expect(itemsFromAnswer(null)).toEqual({ items: [], none: false });
    expect(itemsFromAnswer('nonsense')).toEqual({ items: [], none: false });
  });
});

describe('normaliseItems and the note', () => {
  test('unknown keys and repeats are dropped, order is the checklist order', () => {
    expect(normaliseItems(['bands', 'x', 'barbell', 'barbell'])).toEqual(['barbell', 'bands']);
    expect(normaliseItems('nope')).toEqual([]);
  });

  test('a tick that cannot change the plan says so; a kit-only answer leaves the library line to speak', () => {
    expect(equipmentItemsNote(['dumbbells', 'bands'])).toMatch(/Bands are not used/);
    expect(equipmentItemsNote(['bands'])).toBeNull();
    expect(equipmentItemsNote(['cables'])).toMatch(/both cables and machines/);
    expect(equipmentItemsNote(['barbell'])).toBeNull();
  });

  test('British English, no em dash', () => {
    const copy = JSON.stringify([EQUIPMENT_ITEMS, equipmentItemsNote(['dumbbells', 'bands']), equipmentItemsNote(['cables'])]);
    expect(copy).not.toMatch(/—/);
  });
});

test('"Full gym" is one tap for its four items, off again with one, and leaves extras alone', () => {
  const { toggleFullGym, answerFromItems } = require('../equipmentItems');
  expect(answerFromItems(toggleFullGym([]))).toBe('full_gym');
  expect(toggleFullGym(['bands', 'barbell'])).toEqual(['barbell', 'dumbbells', 'cables', 'machines', 'bands']);
  expect(toggleFullGym(['barbell', 'dumbbells', 'cables', 'machines', 'bands'])).toEqual(['bands']);
});

describe('seedEquipment (the one seed for Adjust training plan)', () => {
  const { seedEquipment } = require('../equipmentItems');

  test('saved ticks win over the stored profile: kettlebells stored as home_gym stay kettlebells', () => {
    expect(seedEquipment({ equipment: 'home_gym', equipmentItems: ['kettlebells'] }))
      .toEqual({ items: ['kettlebells'], answer: 'kettlebells' });
  });

  test('bands stored as bodyweight stay bands', () => {
    expect(seedEquipment({ equipment: 'bodyweight', equipmentItems: ['bands'] }))
      .toEqual({ items: ['bands'], answer: 'bands' });
  });

  test('a profile saved before the checklist seeds the ticks that give its answer back', () => {
    expect(seedEquipment({ equipment: 'home_gym' })).toEqual({ items: ['barbell', 'dumbbells'], answer: 'home_gym' });
    expect(seedEquipment({})).toEqual({ items: ['barbell', 'dumbbells', 'cables', 'machines'], answer: 'full_gym' });
    expect(seedEquipment(null).answer).toBe('full_gym');
  });

  test('"No equipment" (no ticks, bodyweight) stays bodyweight', () => {
    expect(seedEquipment({ equipment: 'bodyweight', equipmentItems: [] })).toEqual({ items: [], answer: 'bodyweight' });
  });
});

// Device walk 2026-12-26: Dumbbells was drawn with the heart-rate glyph.
test('dumbbells are drawn with the kit dumbbell glyph', () => {
  const { EQUIPMENT_ITEMS: items } = require('../equipmentItems');
  expect(items.find((i) => i.key === 'dumbbells').icon).toBe('train');
});
