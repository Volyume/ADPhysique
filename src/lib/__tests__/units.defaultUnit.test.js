/**
 * F-044 (LOC-870 piece 13): the body-weight unit is honoured wherever a weight
 * string is built.
 *
 * The register's defect: kg selected in Settings > Units, yet "12st 13.5lb" on
 * another screen. The producer of that string is lib/units.js: every helper
 * defaulted a missing unit to 'st' on its own, so a caller that read the unit
 * from a profile copy that had not caught up (or not at all) printed stone for
 * someone who chose kg. There is one default now, the store's own
 * bodyWeightUnits (the value Settings > Units writes), and 'st' only when the
 * store has no valid value (its initial state).
 *
 * Numbers and precision are untouched; only WHICH unit is chosen when none is
 * passed. An explicit unit always wins.
 */
const mockStore = { bodyWeightUnits: 'kg' };
jest.mock('../../store/useAppStore', () => ({
  __esModule: true,
  default: { getState: () => mockStore },
}));

const {
  formatBodyWeight, formatBodyWeightShort, formatBodyWeightRate, bodyWeightUnitLabel,
  parseBodyWeightToKg, resolveBodyWeightUnit,
} = require('../units');

const KG = 82.55; // 12 st 13.5 lb in stone

describe('an undefined unit follows the unit the person chose in Settings', () => {
  beforeEach(() => { mockStore.bodyWeightUnits = 'kg'; });

  test('kg chosen: no helper prints stone or pounds when the caller passes nothing', () => {
    expect(formatBodyWeight(KG)).toBe('82.5 kg');
    expect(formatBodyWeightShort(KG)).toBe('82.5 kg');
    expect(formatBodyWeightRate(-0.4)).toBe('-0.4 kg a week');
    expect(bodyWeightUnitLabel()).toBe('kg');
  });

  test('null and an unknown string follow the setting too, not a silent kg', () => {
    mockStore.bodyWeightUnits = 'lbs';
    expect(formatBodyWeight(KG, null)).toBe('182 lb');
    expect(formatBodyWeight(KG, 'banana')).toBe('182 lb');
    expect(formatBodyWeightShort(KG, undefined)).toBe('182 lb');
  });

  test('stone chosen: the stone form, as before', () => {
    mockStore.bodyWeightUnits = 'st';
    expect(formatBodyWeight(KG)).toBe('13 st');
    expect(resolveBodyWeightUnit(undefined)).toBe('st');
  });

  test('an explicit unit always wins over the setting', () => {
    expect(formatBodyWeight(KG, 'st')).toBe('13 st');
    expect(formatBodyWeight(KG, 'lbs')).toBe('182 lb');
    expect(formatBodyWeight(KG, 'kg')).toBe('82.5 kg');
  });

  test('typed input is read in the chosen unit when none is passed', () => {
    mockStore.bodyWeightUnits = 'lbs';
    expect(parseBodyWeightToKg('100')).toBeCloseTo(45.3592, 3);
    mockStore.bodyWeightUnits = 'kg';
    expect(parseBodyWeightToKg('100')).toBe(100);
  });
});

describe('with no valid setting the default is the store\'s initial unit, stone', () => {
  test.each([undefined, null, 'xx'])('store value %p', (value) => {
    mockStore.bodyWeightUnits = value;
    expect(resolveBodyWeightUnit(undefined)).toBe('st');
    expect(formatBodyWeight(KG)).toBe('13 st');
  });

  test('a store that cannot be read falls back to stone rather than throwing', () => {
    mockStore.bodyWeightUnits = undefined;
    jest.isolateModules(() => {
      jest.doMock('../../store/useAppStore', () => { throw new Error('store unavailable'); });
      const fresh = require('../units');
      expect(fresh.resolveBodyWeightUnit(undefined)).toBe('st');
    });
  });
});

describe('one spelling of a stone weight', () => {
  test('the Today strip and check-in formatter reads exactly as the rest of the app', () => {
    for (const kg of [80, 80.3, 82.5, 88.9]) {
      expect(formatBodyWeightShort(kg, 'st')).toBe(formatBodyWeight(kg, 'st'));
      expect(formatBodyWeightShort(kg, 'st')).toMatch(/^\d+ st( \d+(\.5)? lb)?$/);
    }
  });
});
