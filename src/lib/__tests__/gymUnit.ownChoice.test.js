/**
 * Owner's ruling, 18 Dec 2026: gym weights are kilograms for everyone; pounds
 * are an explicit, separate "Gym weights" choice on Settings > Units. The
 * body-weight unit never decides the gym unit, and the reverse. Storage stays
 * kilograms; pounds exist only at the logger's edges.
 */
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('../database', () => ({
  wipeAllUserData: jest.fn().mockResolvedValue(undefined),
  wipeAllUserDataWithRetry: jest.fn().mockResolvedValue({ ok: true }),
}));

const fs = require('fs');
const path = require('path');
const useAppStore = require('../../store/useAppStore').default;
const { gymUnitOfProfile, entryTextToKg, kgToEntryText, showLoad } = require('../gymLoad');

const read = (rel) => fs.readFileSync(path.resolve(__dirname, '../../', rel), 'utf8');
const reset = () => useAppStore.setState({ bodyWeightUnits: 'st', userProfile: null, gymUnits: 'kg', units: 'kg', user: null });

describe('the default gym unit is kilograms whatever the body-weight unit', () => {
  beforeEach(reset);
  afterAll(reset);
  test.each(['lbs', 'st', 'kg'])('body weight in %s, no gym choice: logger decides kg', (body) => {
    useAppStore.setState({ bodyWeightUnits: body, userProfile: { bodyWeightUnits: body } });
    expect(useAppStore.getState().units).toBe('kg');
    expect(gymUnitOfProfile(useAppStore.getState().userProfile)).toBe('kg');
    expect(showLoad(111, useAppStore.getState().units)).toMatch(/^111.kg$/);
  });
});

describe('choosing Pounds', () => {
  beforeEach(reset);
  afterAll(reset);
  test('the logger decision shows pounds and accepts pounds, stored as kilograms', async () => {
    await useAppStore.getState().setGymUnits('lbs');
    const unit = useAppStore.getState().units;
    expect(unit).toBe('lbs');
    expect(showLoad(111, unit)).toMatch(/^244\.7.lb$/);
    expect(kgToEntryText(111, unit)).toBe('244.7');
    expect(entryTextToKg('225', unit)).toBeCloseTo(102.058, 3);
  });
  test('a body-weight change afterwards leaves it on pounds, and a kg gym leaves body weight alone', async () => {
    await useAppStore.getState().setGymUnits('lbs');
    await useAppStore.getState().setBodyWeightUnits('kg');
    expect(useAppStore.getState().units).toBe('lbs');
    await useAppStore.getState().setGymUnits('kg');
    expect(useAppStore.getState().bodyWeightUnits).toBe('kg');
  });
});

describe('Settings > Units', () => {
  const src = read('screens/SettingsUnitsScreen.js');
  test('has a Gym weights choice with Kilograms and Pounds and the separate-from-body-weight line, wired to setGymUnits', () => {
    expect(src).toMatch(/Gym weights/);
    // RE-PINNED 19 Dec 2026 (design audit r13 V-108, layout/copy only): the chips read "kg" and "lb" like the body-weight
    // choice; the full words stay as the spoken names. The stored values ('kg', 'lbs') are untouched.
    expect(src).toMatch(/label: 'kg', accessibilityLabel: 'Kilograms'/);
    expect(src).toMatch(/label: 'lb', accessibilityLabel: 'Pounds'/);
    expect(src).toMatch(/This is separate from body weight\./);
    // RE-PINNED (design audit 2026-12-19, #98): the choice is the shared ChipRow, whose onChange hands over the
    // chosen value as `v`; still the same store setter with the chosen option's value.
    expect(src).toMatch(/setGymUnits\(v\)/);
    expect(src).not.toMatch(/gym weights follow/);
  });
  test('no caller decides a gym unit from the body-weight unit', () => {
    const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => {
      const f = path.join(d, e.name);
      if (e.isDirectory()) return e.name === '__tests__' ? [] : walk(f);
      return f.endsWith('.js') ? [f] : [];
    });
    const SRC = path.resolve(__dirname, '../../');
    const hits = walk(SRC).filter((f) => /gymUnitFor\(\s*(bodyWeightUnits|localBWUnits|bwu|hydratedBodyUnits)\b/.test(fs.readFileSync(f, 'utf8')));
    expect(hits.map((f) => path.relative(SRC, f))).toEqual([]);
  });
});
