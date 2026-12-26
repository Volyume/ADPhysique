/**
 * LOC-1090 (LOC-855 piece 20c-2): F-173 (plate caption beside the weight) and
 * F-175 (a bar-weight setting).
 *
 * Written to fail on main: there was no plateCaption module, no setBarWeight
 * (its setter was deleted under D95, so nothing could write bar_weight and it
 * was fixed at 20 kg), and no Settings row. Pins that:
 *  - the caption is exact or absent, never a wrong sum;
 *  - the bar is bounded so a bad synced value cannot reach the ramp or caption;
 *  - the store writes the bar through the profile + per-field timestamp path
 *    that the existing push and merge carry;
 *  - Settings > Workout offers the row and the logger shows the caption only on
 *    barbell weight-by-reps work, as a caption (no plate picker or calculator).
 */
import fs from 'fs';
import path from 'path';
import { plateCaption, plateGap, nearestLoad, loadableKg, loadablePrescription } from '../plateCaption';
import { normaliseBarWeightKg, warmupRamp } from '../warmupRamp';

const read = (rel) => fs.readFileSync(path.resolve(__dirname, '../../', rel), 'utf8');

describe('plateCaption (F-173)', () => {
  test('the example from the register', () => {
    expect(plateCaption(120, 20)).toBe('20 kg bar + 2 × 25 kg each side');
    expect(plateCaption(70, 20)).toBe('20 kg bar + 25 kg each side');
  });
  test('mixed plates, heaviest first, single plates written once', () => {
    expect(plateCaption(100, 20)).toBe('20 kg bar + 25 + 15 kg each side');
    expect(plateCaption(52.5, 20)).toBe('20 kg bar + 15 + 1.25 kg each side');
    expect(plateCaption('62.5', 20)).toBe('20 kg bar + 20 + 1.25 kg each side');
  });
  test('uses the lifter\'s own bar', () => {
    expect(plateCaption(55, 15)).toBe('15 kg bar + 20 kg each side');
    expect(plateCaption(60, 25)).toBe('25 kg bar + 15 + 2.5 kg each side');
  });
  test('pounds use the pound plates', () => {
    expect(plateCaption(135, 45, 'lbs')).toBe('45 lb bar + 45 lb each side');
    expect(plateCaption(225, 45, 'lbs')).toBe('45 lb bar + 2 × 45 lb each side');
  });
  test('no caption rather than a wrong one', () => {
    expect(plateCaption(20, 20)).toBeNull();
    expect(plateCaption(15, 20)).toBeNull();
    expect(plateCaption(21, 20)).toBeNull(); // 0.5 kg a side: no such plate
    expect(plateCaption('', 20)).toBeNull();
    expect(plateCaption(NaN, 20)).toBeNull();
    expect(plateCaption(null, 20)).toBeNull();
    expect(plateCaption(70, 0)).toBeNull();
  });
  test('a weight the plates cannot make names the two either side that they can', () => {
    expect(plateGap(61, 20)).toBe('Load 60 kg: standard plates make 60 or 62.5 kg, not 61');
    expect(plateGap(21, 20)).toBe('Load 20 kg: standard plates make 20 or 22.5 kg, not 21');
    expect(plateGap(137, 45, 'lbs')).toBe('Load 135 lb: standard plates make 135 or 140 lb, not 137');
    [60, 20, 15, '', null, NaN].forEach((w) => expect(plateGap(w, 20)).toBeNull());
    // Entered in the other unit: nobody asked for 40.82 kg or 132.3 lb, so the line does not say "not 40.82".
    expect(plateGap(40.82, 20, 'kg', { converted: true })).toBe('Load 40 kg: standard plates make 40 or 42.5 kg');
    expect(plateGap(132.3, 45, 'lbs', { converted: true })).toBe('Load 130 lb: standard plates make 130 or 135 lb');
  });
  test('every caption adds back to the weight', () => {
    for (let w = 22.5; w <= 300; w += 2.5) {
      const c = plateCaption(w, 20);
      if (!c) continue;
      const sides = c.replace(/^.* bar \+ /, '').replace(/ kg each side$/, '').split(' + ');
      const perSide = sides.reduce((a, p) => {
        const m = p.match(/^(?:(\d+) × )?([\d.]+)$/);
        return a + (m[1] ? Number(m[1]) : 1) * Number(m[2]);
      }, 0);
      expect(20 + 2 * perSide).toBeCloseTo(w, 6);
    }
  });
});

test('nearestLoad is the weight the line names, as a number, and null wherever the line is', () => {
  expect(nearestLoad(61, 20).load).toBe(60);
  expect(nearestLoad(62, 20).load).toBe(62.5);
  expect(nearestLoad(62, 20, 'kg', { atMost: true }).load).toBe(60);
  expect(nearestLoad(137, 45, 'lbs').load).toBe(135);
  expect(nearestLoad(60, 20)).toBeNull();
});

describe('plateGap in a recovery week (25 Dec 2026)', () => {
  const first = (line) => Number(line.match(/^Load ([\d.]+)/)[1]);
  test('names the weight at or under the one asked for; any other week the nearer one', () => {
    expect(first(plateGap(62, 20))).toBe(62.5);
    expect(first(plateGap(62, 20, 'kg', { atMost: true }))).toBe(60);
    expect(first(plateGap(134, 45, 'lbs'))).toBe(135);
    expect(first(plateGap(134, 45, 'lbs', { atMost: true }))).toBe(130);
  });
  test('over every quarter kilo: never above, never a step short, and the two weights it lists are unchanged', () => {
    for (let w = 20.25; w <= 200; w += 0.25) {
      const line = plateGap(w, 20, 'kg', { atMost: true });
      const usual = plateGap(w, 20);
      expect(line === null).toBe(usual === null);
      if (line === null) continue;
      expect(first(line)).toBeLessThan(w);
      expect(w - first(line)).toBeLessThan(2.5);
      expect(Math.abs(first(usual) - w)).toBeLessThanOrEqual(1.25);
      expect(line.split(':')[1]).toBe(usual.split(':')[1]);
    }
  });
  test('the logger asks for it from the same recovery flag the target is made from, in both units', () => {
    const SCREEN = read('screens/ActiveWorkoutScreen.js');
    expect(SCREEN).toMatch(/plateGapOpts = \{ atMost: !!packetBase\?\.senior\?\.isDeload \}/);
    // One call for both units: the weight and the bar are handed over in the gym unit, with it.
    expect(SCREEN).toContain('plateGap(plateLoad, plateBar, entryUnit, plateGapOpts)');
    // A load kept from the other unit is a sum, whatever it rounds to: 112.5 kg reads 248 lb, and nobody asked for 248.
    expect(SCREEN).toContain('if (!typedHere && enteredInOtherUnit(currentSet.weight, entryUnit)) plateGapOpts.converted = true;');
  });
});

describe('normaliseBarWeightKg (F-175)', () => {
  test('keeps a valid bar, brings anything else to the nearest valid half kilo or the default', () => {
    expect(normaliseBarWeightKg(15)).toBe(15);
    expect(normaliseBarWeightKg('25')).toBe(25);
    expect(normaliseBarWeightKg(20.3)).toBe(20.5);
    expect(normaliseBarWeightKg(2)).toBe(5);
    expect(normaliseBarWeightKg(400)).toBe(30);
    expect(normaliseBarWeightKg(undefined)).toBe(20);
    expect(normaliseBarWeightKg('')).toBe(20);
    expect(normaliseBarWeightKg('abc')).toBe(20);
  });
  test('the warm-up ramp starts from the chosen bar', () => {
    const ramp = warmupRamp(100, { isBarbell: true, barKg: 15 });
    expect(ramp[0]).toEqual({ weight: 15, reps: 10, isBar: true });
  });
});

describe('store, Settings and logger wiring', () => {
  const STORE = read('store/useAppStore.js');
  const SETTINGS = read('screens/SettingsWorkoutScreen.js');
  const SCREEN = read('screens/ActiveWorkoutScreen.js');

  test('setBarWeight writes the profile and its field timestamp, then pushes', () => {
    const at = STORE.indexOf('setBarWeight: async');
    expect(at).toBeGreaterThan(0);
    const body = STORE.slice(at, STORE.indexOf('\n  },\n', at));
    expect(body).toMatch(/clampBarKg\(value\)/);
    expect(body).toMatch(/\{ \.\.\.\(userProfile \|\| \{\}\), barWeight \}/);
    expect(body).toMatch(/_stampProfileFields\(\['barWeight'\]\)/);
    expect(body).toMatch(/_persistProfileTimestamps/);
    expect(body).toMatch(/pushPrefSoon/);
  });
  test('Settings > Workout has the Bar weight row on the bar bounds', () => {
    expect(SETTINGS).toMatch(/label="Bar weight"/);
    expect(SETTINGS).toMatch(/onChange=\{setBarWeight\}/);
    expect(SETTINGS).toMatch(/min=\{BAR_KG_MIN\}/);
    expect(SETTINGS).toMatch(/max=\{BAR_KG_MAX\}/);
  });
  test('the logger shows the caption on barbell weight-by-reps work only, as text', () => {
    expect(SCREEN).toMatch(/const platesLine = warmupBarbell && setTableKind === 'weight_reps'/);
    expect(SCREEN).toMatch(/plateCaption\(/);
    // The line is drawn by the set table, inside its panel (design pass, 19 Dec 2026): the screen hands it over.
    expect(SCREEN).toMatch(/caption=\{platesLine\}/);
    expect(SCREEN).toMatch(/captionTestID="volyume-plate-caption"/);
    expect(SCREEN).not.toMatch(/calculatePlates|showPlates|Plate calculator/);
  });
});

// Founder, 26 Dec 2026: the app never prefills, suggests or targets a weight the person cannot load.
describe('loadableKg', () => {
  const bar = { equipment: 'barbell', barKg: 20 };
  test('a bar: the nearest plate weight, the lower on a tie, untouched when it can be made', () => {
    expect([40.823, 41.25, 42, 42.5, 20].map((w) => loadableKg(w, bar))).toEqual([40, 40, 42.5, 42.5, 20]);
    expect(loadableKg(44, { ...bar, atMost: true })).toBe(42.5);
    expect(loadableKg(41, { ...bar, above: 40 })).toBe(42.5);
    expect(['', null, 0].map((w) => loadableKg(w, bar))).toEqual(['', null, 0]);
  });
  test('dumbbells and kettlebells take their rack', () => {
    expect(loadableKg(22.68, { equipment: 'Dumbbell' })).toBe(22.5);
    expect(loadableKg(15.876, { equipment: 'kettlebell' })).toBe(16);
  });
  test('kit with no known step keeps what was lifted, and rounds only a sum from the other unit', () => {
    for (const equipment of ['machine', 'cable', 'body weight', 'band', null]) {
      expect([21, 52, 11.25, 40.823].map((w) => loadableKg(w, { equipment }))).toEqual([21, 52, 11.25, 41]);
    }
    expect(loadableKg(40.823, { equipment: 'machine', assisted: true })).toBe(41);
  });
  test('pounds', () => {
    const lb = (kg, o) => Math.round((loadableKg(kg, { unit: 'lbs', barKg: 20.412, ...o }) / 0.45359237) * 10) / 10;
    expect(lb(40, { equipment: 'barbell' })).toBe(90);
    expect(lb(100, { equipment: 'barbell' })).toBe(220);
    expect(lb(30, { equipment: 'dumbbell' })).toBe(65);
    expect(lb(16, { equipment: 'kettlebell' })).toBe(35);
    expect(loadableKg(40.823, { unit: 'lbs', barKg: 20.412, equipment: 'barbell' })).toBe(40.823);
  });
  test('the coach\'s answer: rounded for the box; a step up stays one, a recovery target never rises, a choice stands', () => {
    const at = (rx, today) => loadablePrescription(rx, bar, today).weight;
    expect(at({ weight: 45.823, provenance: 'LOAD_ADVANCE_RANGE_TOPPED', reference: { weight: 40.823 } })).toBe(45);
    expect(at({ weight: 41, provenance: 'LOAD_ADVANCE_RANGE_TOPPED', reference: { weight: 40 } })).toBe(42.5);
    expect(at({ weight: 44, provenance: 'SENIOR_RECOVERY_HOLD' })).toBe(42.5);
    expect(at({ weight: 41, provenance: 'USER_CHOICE_RESPECTED' })).toBe(41);
    expect(at({ weight: 41, provenance: 'MATCH_LOAD_ADD_REP' }, [{ weight: 41 }])).toBe(41);
  });
});
