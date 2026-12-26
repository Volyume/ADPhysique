/**
 * LOC-1090 (LOC-855 piece 20c-2), F-174: pounds for gym weights when the body
 * unit is imperial, kilograms stored, ruling on LOC-1096.
 *
 * Pins, written to fail on main (no gymLoad module, the logger always typed
 * and showed kilograms, "Gym weights stay in kg"):
 *  - the unit rule for ALL THREE body units (st, kg, lbs): pounds only for lb;
 *  - the round trip: a pound figure typed, stored as kilograms and shown back
 *    is the figure typed, and saving it again never drifts;
 *  - kg users get exactly the text they got before (nothing changes for them);
 *  - the logger's words for a record, and the exercise-detail producer, convert
 *    only when asked, and the record's own units/numbers stay kilograms;
 *  - other surfaces are untouched: the store `units` stays 'kg' and format.js
 *    does not know about pounds conversion (20c-3 owns that).
 */
jest.mock('../haptics', () => ({ __esModule: true }));
import fs from 'fs';
import path from 'path';
import {
  enteredInOtherUnit, gymUnitFor, gymUnitOfProfile, kgToBoxText, kgToLb, lbToKg, kgToEntryText, entryTextToKg, showLoad, showSet, loadFigure,
} from '../gymLoad';
import { kg, kgByReps } from '../format';
import { weightText, setText } from '../../components/workout/exerciseDetail/parts';
import { recordText, recordSetText } from '../../components/workout/session/recordFeedback';

const read = (rel) => fs.readFileSync(path.resolve(__dirname, '../../', rel), 'utf8');

describe('the unit rule: kilograms unless Pounds is chosen for the gym (18 Dec 2026 ruling)', () => {
  test.each([['kg', 'kg'], ['lbs', 'lbs'], ['lb', 'lbs'], [undefined, 'kg'], [null, 'kg'], ['st', 'kg'], ['nonsense', 'kg']])('chosen gym unit %s gives %s', (chosen, gym) => {
    expect(gymUnitFor(chosen)).toBe(gym);
  });
  test('the gym unit of a profile is its gymUnits only: the body unit and the old units never count', () => {
    expect(gymUnitOfProfile({ gymUnits: 'lbs' })).toBe('lbs');
    expect(gymUnitOfProfile({ bodyWeightUnits: 'lbs' })).toBe('kg');
    expect(gymUnitOfProfile({ bodyWeightUnits: 'lbs', units: 'lbs' })).toBe('kg');
    expect(gymUnitOfProfile({ bodyWeightUnits: 'kg', gymUnits: 'lbs' })).toBe('lbs');
    expect(gymUnitOfProfile(null)).toBe('kg');
  });
});

describe('round trip: pounds typed, kilograms stored, pounds shown', () => {
  test('every 0.5 lb from 5 to 1000 lb comes back as typed', () => {
    for (let lb = 5; lb <= 1000; lb += 0.5) {
      const stored = String(entryTextToKg(String(lb), 'lbs'));
      expect(kgToEntryText(stored, 'lbs')).toBe(String(lb));
    }
  });
  test('every 0.1 lb from 5 to 400 lb comes back as typed', () => {
    for (let t = 50; t <= 4000; t += 1) {
      const lb = t / 10;
      const stored = entryTextToKg(String(lb), 'lbs');
      expect(kgToLb(stored)).toBe(lb);
    }
  });
  test('saving again does not drift: kg -> lb -> kg -> lb is stable for stored values', () => {
    for (let k = 1; k <= 400; k += 0.25) {
      const text = kgToEntryText(k, 'lbs');
      const back = entryTextToKg(text, 'lbs');
      const again = kgToEntryText(back, 'lbs');
      expect(again).toBe(text);
      // and a third pass changes nothing either
      expect(kgToEntryText(entryTextToKg(again, 'lbs'), 'lbs')).toBe(text);
    }
  });
  test('a comma is a decimal point; junk is NaN; blank is empty text', () => {
    expect(entryTextToKg('135,5', 'lbs')).toBe(lbToKg(135.5));
    expect(entryTextToKg('abc', 'lbs')).toBeNaN();
    expect(kgToEntryText('', 'lbs')).toBe('');
    expect(kgToEntryText(null, 'lbs')).toBe('');
  });
  test('135 lb is 61.235 kg', () => {
    expect(lbToKg(135)).toBe(61.235);
  });
});

describe('kilogram users are unchanged', () => {
  test('entry text and figures are exactly what they were', () => {
    expect(kgToEntryText('62.5', 'kg')).toBe('62.5');
    expect(kgToEntryText(0, 'kg')).toBe('0');
    expect(entryTextToKg('62.5', 'kg')).toBe(62.5);
    expect(showLoad(1.25, 'kg')).toBe(kg(1.25, { units: 'kg' }));
    expect(showLoad(72.5, 'kg')).toBe(kg(72.5, { units: 'kg' }));
    expect(showSet(72.5, 8, 'kg')).toBe(kgByReps(72.5, 8, { units: 'kg' }));
    expect(weightText(72.5, 'kg')).toBe(kg(72.5, { units: 'kg' }));
    expect(setText(72.5, 8, 'kg')).toBe(kgByReps(72.5, 8, { units: 'kg' }));
    expect(loadFigure(72.5, 'kg')).toBe(72.5);
  });
});

describe('what a pound user reads', () => {
  test('stored kilograms are written as pounds with the lb word', () => {
    expect(showLoad(61.235, 'lbs')).toMatch(/^135 lb$/);
    expect(showSet(61.235, 8, 'lbs')).toContain('135');
    expect(showSet(61.235, 8, 'lbs')).toContain('lb');
    expect(weightText(61.235, 'lbs')).toBe(showLoad(61.235, 'lbs'));
    expect(setText(61.235, 8, 'lb')).toBe(showSet(61.235, 8, 'lbs'));
  });
  test('a record is worded in pounds only when the logger asks; its own numbers and units stay kg', () => {
    const rec = { type: 'heaviest_weight', weight: 61.235, reps: 8, units: 'kg', label: 'x' };
    expect(recordText(rec)).toContain('kg');
    const shown = { ...rec, displayUnits: 'lbs' };
    expect(recordText(shown)).toContain('135');
    expect(recordText(shown)).toContain('lb');
    expect(recordText(shown)).not.toContain('kg');
    expect(recordSetText(shown)).toContain('135');
    expect(shown.weight).toBe(61.235);
    expect(shown.units).toBe('kg');
  });
});

describe('the weight box (26 Dec 2026)', () => {
  test('a load from the other unit reads to two decimals in kilograms and one in pounds, never "40.823"', () => {
    expect(kgToBoxText(lbToKg(90), 'kg')).toBe('40.82');
    expect(kgToBoxText('45.359', 'kg')).toBe('45.36');
    expect(kgToBoxText(60, 'lbs')).toBe('132.3');
    ['62.5', '1.25', '0.45', '41.05', '61.2', '100'].forEach((x) => expect(kgToBoxText(x, 'kg')).toBe(x));
    expect(kgToBoxText('', 'kg')).toBe('');
    expect(kgToBoxText(null, 'lbs')).toBe('');
    expect(kgToBoxText(lbToKg(2400), 'lbs')).toBe('2400'); // no grouping comma in a box
  });
  test('every 0.05 kg typed from 0.05 to 400 comes back as typed', () => {
    const wrong = [];
    for (let i = 1; i <= 8000; i += 1) {
      const typed = String(i / 20);
      if (kgToBoxText(String(entryTextToKg(typed, 'kg')), 'kg') !== typed) wrong.push(typed);
    }
    expect(wrong).toEqual([]);
  });
  test('every 0.1 lb typed from 0.1 to 900 comes back as typed', () => {
    const wrong = [];
    for (let i = 1; i <= 9000; i += 1) {
      const typed = String(i / 10);
      if (kgToBoxText(String(entryTextToKg(typed, 'lbs')), 'lbs') !== typed) wrong.push(typed);
    }
    expect(wrong).toEqual([]);
  });
  test('the box writes the figure every other line of the logger writes for the same stored weight', () => {
    const wrong = [];
    const figure = (line) => line.split(/\s/)[0].replace(/,/g, '');
    for (let i = 1; i <= 9000; i += 1) {
      const stored = lbToKg(i / 10);
      ['kg', 'lbs'].forEach((unit) => {
        const box = kgToBoxText(stored, unit);
        if (figure(showLoad(stored, unit)) !== box || figure(showSet(stored, 8, unit)) !== box) wrong.push(`${stored} ${unit}`);
      });
    }
    expect(wrong).toEqual([]);
  });
  test('a figure from the other unit is known for one, and a typed figure is not', () => {
    expect(enteredInOtherUnit(lbToKg(90), 'kg')).toBe(true); // 40.823 reads 40.82
    expect(enteredInOtherUnit(40.82, 'kg')).toBe(true); // the same after a sync that keeps two decimals
    expect(enteredInOtherUnit(22.68, 'kg')).toBe(true); // 50 lb
    // 41.05 is also 90.5 lb to two decimals: the stored figure cannot say which, so the logger asks what was typed.
    expect(enteredInOtherUnit(41.05, 'kg')).toBe(true);
    expect(enteredInOtherUnit(0.45, 'kg')).toBe(true); // 1 lb, likewise
    expect(enteredInOtherUnit(60, 'lbs')).toBe(true); // reads 132.3
    expect(enteredInOtherUnit(20, 'lbs')).toBe(true); // reads 44.1
    expect(enteredInOtherUnit(112.5, 'lbs')).toBe(true); // reads 248
    ['61', '61.2', '1.25', '22'].forEach((x) => expect(enteredInOtherUnit(x, 'kg')).toBe(false));
    for (let i = 1; i <= 9000; i += 1) expect(enteredInOtherUnit(lbToKg(i / 10), 'lbs')).toBe(false);
  });
});

describe('scope: the logger only', () => {
  const STORE = read('store/useAppStore.js');
  const FORMAT = read('lib/format.js');
  const SCREEN = read('screens/ActiveWorkoutScreen.js');

  // LOC-1210 (F-174, 20c-3) supersedes the "logger only" scope: the store gym unit is the profile's
  // own gymUnits choice (never the body unit) and format.js converts at the producer.
  test('the store gym unit is the explicit gymUnits choice and format.js owns the kg to lb conversion', () => {
    expect(STORE).toMatch(/gymUnitFor\(state\.userProfile\.gymUnits\)/);
    expect(STORE).not.toMatch(/gymUnitFor\([^)]*bodyWeightUnits/);
    expect(FORMAT).toMatch(/export const KG_PER_LB = 0\.45359237/);
  });
  test('the logger types and stores through the one helper: pounds typed become kilograms in the entry', () => {
    expect(SCREEN).toMatch(/const entryUnit = gymUnitFor\(gymUnits\)/);
    expect(SCREEN).toMatch(/const kgNum = entryTextToKg\(text, 'lbs'\)/);
    expect(SCREEN).toMatch(/writeActiveField\('weight', kgText\)/);
    expect(SCREEN).toMatch(/String\(lbToKg\(nextLb\)\)/);
  });
  test('only the words of a record change; the record, its units and the share and Community payloads stay kilograms', () => {
    expect(SCREEN).toMatch(/displayUnits: loadLb \? 'lbs' : null/);
    const share = SCREEN.slice(SCREEN.indexOf('const { displayUnits: _wording, records: _all, ...plainRecord } = record;'), SCREEN.indexOf('const prList ='));
    expect(share).toMatch(/const prData = \{ \.\.\.plainRecord,/);
    expect(share).not.toMatch(/\.\.\.record\b/);
  });
  test('a distance keeps its metres: only weight-by-reps work converts', () => {
    expect(SCREEN).toMatch(/const loadUnit = setTableKind === 'weight_reps' \? entryUnit : 'kg'/);
    expect(read('screens/WorkoutExerciseDetailScreen.js')).toMatch(/const unit = kind === 'weight_reps' \? gymUnitFor\(gymUnits\) : 'kg'/);
  });
});
