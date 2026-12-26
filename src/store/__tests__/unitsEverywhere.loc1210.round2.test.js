/**
 * LOC-1210 round 2 (reviewer findings 1-3, F-174). Pins:
 *  1. a lined-up warm-up row is built from STORED kilograms (a pound figure
 *     there was converted twice: 100 kg read "486.1 lb");
 *  2. the weekly recap's best-lift feature block is converted for a pound
 *     reader (the card draws a figure with its label and never converts);
 *  3. the store writes the gym unit from its own explicit choice at every
 *     writer (18 Dec 2026: never from the body unit), so the subscription at the
 *     foot of the file is only a guard.
 * Plus a source guard: no converting formatter is ever handed the output of
 * another converter.
 */
const fs = require('fs');
const path = require('path');
const { setParts } = require('../../lib/format');
const { loadFigure, showLoad, kgToEntryText } = require('../../lib/gymLoad');
const { buildWeeklyRecapParams } = require('../../lib/shareCard/greatWeek');

const SRC = path.join(__dirname, '..', '..');
const read = (rel) => fs.readFileSync(path.join(SRC, rel), 'utf8');

describe('warm-up rows are converted once', () => {
  test('stored 100 kg reads 220.5 lb, and a pre-converted figure would be wrong', () => {
    expect(showLoad(100, 'lbs')).toMatch(/220\.5/);
    expect(setParts(100, 5, { units: 'lb' }).text).toMatch(/^220\.5/);
    expect(setParts(loadFigure(100, 'lbs'), 5, { units: 'lb' }).text).toMatch(/^486\.1/);
  });
  // RE-POINTED (18 Dec 2026): the warm-up ramp sheet and its SetLockup are gone; lined-up warm-ups are rows of the
  // set table now. The pin moves with them: each queued row's weight well is built from the STORED kilograms with
  // exactly one conversion, and SessionSheets no longer draws a warm-up weight at all.
  test('a lined-up warm-up row shows the stored weight, converted once', () => {
    const screen = read('screens/ActiveWorkoutScreen.js');
    expect(screen).toMatch(/weight: row\.weight === '' \? '' : weightWellText\(row\.weight\)/);
    expect(screen).toContain("return setTableKind === 'weight_reps' ? kgToBoxText(kgText, loadUnit) : String(kgText ?? '');");
    expect(kgToEntryText(100, 'lbs')).toMatch(/^220\.5/);
    expect(read('components/workout/session/SessionSheets.js')).not.toMatch(/SetLockup/);
  });
});

describe('weekly recap best-lift block', () => {
  const output = { trend: { onTarget: true, delta: -0.7 }, goalPhase: 'cut', sessionsPlanned: 3, sessionsCompleted: 3, prsThisWeek: 0, recoveryFlag: 'normal' };
  const bestLift = { exerciseName: 'Bench Press', weight: 100, reps: 5, isNewBest: false };
  test('a pound reader gets pounds with a pound label on the feature block', () => {
    const p = buildWeeklyRecapParams(output, { includeProgress: true, units: 'lbs', bodyWeightUnits: 'lbs', bestLift });
    expect(p.hero.heading).toBe('weight lost this week');
    expect(p.bestLift.weight).toBe(220.5);
    expect(p.bestLift.units).toBe('lb');
  });
  test('a kilogram reader is unchanged', () => {
    const p = buildWeeklyRecapParams(output, { includeProgress: true, units: 'kg', bodyWeightUnits: 'kg', bestLift });
    expect(p.bestLift.weight).toBe(100);
  });
});

describe('the store writes the gym unit at every writer', () => {
  const store = read('store/useAppStore.js');
  test('setGymUnits sets the copy, the alias and the profile in one set; setBodyWeightUnits touches none of them', () => {
    expect(store).toMatch(/set\(\{ gymUnits: gymUnit, units: gymUnit, \.\.\.\(updated \? \{ userProfile: updated \} : \{\}\) \}\)/);
    expect(store).toMatch(/const updated = userProfile \? \{ \.\.\.userProfile, gymUnits: gymUnit, units: gymUnit \}/);
    const body = store.slice(store.indexOf('setBodyWeightUnits: async'), store.indexOf('// Diet preference for curated meal'));
    expect(body).not.toMatch(/gymUnit|units:/);
  });
  test('no writer puts a literal kg or a stale profile unit into units', () => {
    expect(store).not.toMatch(/units: 'kg', \/\/ overwritten/);
    expect(store).not.toMatch(/units: profile\.units/);
  });
});

describe('guard: never feed a converter the output of a converter', () => {
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => {
    const f = path.join(d, e.name);
    if (e.isDirectory()) return e.name === '__tests__' ? [] : walk(f);
    return f.endsWith('.js') ? [f] : [];
  });
  test('no setParts / kg / kgByReps / SetLockup call receives loadFigure, kgToUnit, kgToLb or loadIn output', () => {
    const bad = /(setParts|kgByReps|\bkg|SetLockup[^>]*weight=\{?)\(?\s*(loadFigure|kgToUnit|kgToLb|loadIn)\(/;
    const hits = walk(SRC).filter((f) => !/format\.js$|gymLoad\.js$/.test(f))
      .filter((f) => bad.test(fs.readFileSync(f, 'utf8')) || /<SetLockup[^>]*weight=\{(loadFigure|kgToUnit|kgToLb|loadIn)\(/.test(fs.readFileSync(f, 'utf8')));
    expect(hits.map((f) => path.relative(SRC, f))).toEqual([]);
  });
});
