/**
 * LOC-1210 (F-174, "20c-3"): a pound user reads pounds everywhere.
 *
 * What this suite pins, and why it fails on the code before this change:
 *  - the store's gym unit `units` is the person's explicit gym choice (profile
 *    gymUnits, 18 Dec 2026 ruling; it no longer follows the body-weight unit)
 *    after EVERY state change, including a profile hydrate that writes
 *    `units: 'kg'` over a chosen Pounds;
 *  - lib/format.js is the producer that converts: kg(), kgByReps(), loadTotal()
 *    take STORED kilograms and write pounds for 'lbs'/'lb' (kg output unchanged);
 *  - the surfaces that read `s.units` hand kilograms to that producer, so none of
 *    them prints kilograms under a pound label (Summary tonnage, Today's last
 *    workout, All records, the Community post, the coach delta);
 *  - the logger keeps its own storage unit and its spoken log-remaining line is
 *    written in the entry unit (ActiveWorkoutScreen.js, the old line printed a
 *    pound figure under "kg").
 */
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('../../lib/database', () => ({
  wipeAllUserData: jest.fn().mockResolvedValue(undefined),
  wipeAllUserDataWithRetry: jest.fn().mockResolvedValue({ ok: true }),
}));

const fs = require('fs');
const path = require('path');

const useAppStore = require('../useAppStore').default;
const { kg, kgByReps, loadTotal, loadIn, toStoredKg, NBSP } = require('../../lib/format');
const { buildAllRecordsList } = require('../../lib/allRecords');
const { lastWorkoutRow } = require('../../lib/home/lastWorkoutRow');
const { postRowLines } = require('../../components/community/PostRow');

const read = (rel) => fs.readFileSync(path.join(__dirname, '..', '..', rel), 'utf8');

describe('F-174 (ruling 18 Dec 2026): the store gym unit is its own choice, kilograms by default', () => {
  const reset = () => useAppStore.setState({ bodyWeightUnits: 'st', userProfile: null, gymUnits: 'kg', units: 'kg', user: null });
  beforeEach(reset);
  afterEach(reset);

  test.each(['lbs', 'kg', 'st'])('body weight in %s leaves the gym unit at kilograms', async (body) => {
    await useAppStore.getState().setBodyWeightUnits(body);
    expect(useAppStore.getState().units).toBe('kg');
    expect(useAppStore.getState().gymUnits).toBe('kg');
  });

  test('choosing Pounds makes the gym unit pounds, and back to Kilograms makes it kilograms', async () => {
    await useAppStore.getState().setGymUnits('lbs');
    expect(useAppStore.getState().units).toBe('lbs');
    expect(useAppStore.getState().gymUnits).toBe('lbs');
    await useAppStore.getState().setGymUnits('kg');
    expect(useAppStore.getState().units).toBe('kg');
  });

  test('changing the body-weight unit never changes the gym unit, and the reverse', async () => {
    await useAppStore.getState().setGymUnits('lbs');
    for (const body of ['kg', 'st', 'lbs']) {
      await useAppStore.getState().setBodyWeightUnits(body);
      expect(useAppStore.getState().units).toBe('lbs');
    }
    await useAppStore.getState().setBodyWeightUnits('st');
    await useAppStore.getState().setGymUnits('kg');
    expect(useAppStore.getState().bodyWeightUnits).toBe('st');
    await useAppStore.getState().setGymUnits('lbs');
    expect(useAppStore.getState().bodyWeightUnits).toBe('st');
  });

  test('a profile hydrate that writes units "kg" over a chosen Pounds cannot leave it stale', () => {
    useAppStore.setState({ userProfile: { gymUnits: 'lbs' } });
    expect(useAppStore.getState().units).toBe('lbs');
    useAppStore.setState({ units: 'kg' });
    expect(useAppStore.getState().units).toBe('lbs');
  });

  test('a saved profile whose old units is lbs but has no explicit gym choice loads as kg', () => {
    useAppStore.setState({ bodyWeightUnits: 'lbs', userProfile: { bodyWeightUnits: 'lbs', units: 'lbs' } });
    expect(useAppStore.getState().units).toBe('kg');
    expect(useAppStore.getState().gymUnits).toBe('kg');
  });

  test('the choice is saved in the profile and its stamp, and survives a reload of that profile', async () => {
    useAppStore.setState({ user: { id: 'u-gym' }, userProfile: { firstName: 'A', units: 'lbs' } });
    await useAppStore.getState().setGymUnits('lbs');
    const saved = JSON.parse(await require('@react-native-async-storage/async-storage').getItem('@volyume_user_profile_u-gym'));
    expect(saved.gymUnits).toBe('lbs');
    expect(useAppStore.getState().userProfileFieldUpdatedAt.gymUnits).toBeGreaterThan(0);
    reset();
    useAppStore.setState({ userProfile: saved });
    expect(useAppStore.getState().units).toBe('lbs');
  });

  test('the old pin is gone', () => {
    const store = read('store/useAppStore.js');
    expect(store).not.toMatch(/setUnits: async \(_units\) => \{\s*const units = 'kg';/);
    expect(store).toMatch(/gymUnitFor\(state\.userProfile\.gymUnits\)/);
    expect(store).not.toMatch(/gymUnitFor\([^)]*bodyWeightUnits/);
  });
});

describe('F-174: format.js converts at the producer', () => {
  test('pounds are converted from stored kilograms; kilograms are untouched', () => {
    expect(kg(61.235, { units: 'lbs' })).toBe(`135${NBSP}lb`);
    expect(kg(100, { units: 'lb' })).toBe(`220.5${NBSP}lb`);
    expect(kg(61.2)).toBe(`61.2${NBSP}kg`);
    expect(kgByReps(61.235, 8, { units: 'lbs' })).toBe(`135${NBSP}lb${' '}×${' '}8`);
    expect(kgByReps(0, 12, { units: 'lbs' })).toBe(`BW${' '}×${' '}12`);
  });
  test('a total is a whole number of pounds; a kg total is written as before', () => {
    expect(loadTotal(10000, 'lbs')).toBe(`22,046${NBSP}lb`);
    expect(loadTotal(10000, 'kg')).toBe(`10,000${NBSP}kg`);
    expect(loadTotal(null, 'lbs')).toBe('');
  });
  test('loadIn and toStoredKg are inverses to the stored three decimals', () => {
    expect(loadIn(61.235, 'lbs')).toBe(135);
    expect(loadIn(61.235, 'kg')).toBe(61.235);
    expect(toStoredKg(135, 'lbs')).toBeCloseTo(61.235, 3);
    expect(toStoredKg(61.2, 'kg')).toBe(61.2);
  });
});

describe('F-174: the readers hand kilograms to the producer', () => {
  test('All records lists a pound reader’s lift in pounds (and distance stays in metres)', () => {
    const NOW = new Date('2026-12-10T12:00:00Z').getTime();
    const entries = [{
      exerciseId: 'sq', name: 'Squat',
      sets: [{ id: 's1', weight: 100, actualReps: 5, createdAt: NOW - 86400000, workoutId: 'w1', setType: 'straight' }],
    }];
    const rows = buildAllRecordsList({ entries, units: 'lb', now: NOW });
    expect(JSON.stringify(rows)).toContain('220.5');
    expect(JSON.stringify(rows)).not.toContain('100 kg');
  });

  test("Today's last workout writes the total lifted in the reader's unit", () => {
    const row = lastWorkoutRow({ id: 'w', startedAt: Date.now() - 1000, name: 'Push' }, Date.now(), { tonnage: 1000, setCount: 9, units: 'lbs' });
    expect(JSON.stringify(row)).toContain(`2,205${NBSP}lb lifted`);
    const kgRow = lastWorkoutRow({ id: 'w', startedAt: Date.now() - 1000, name: 'Push' }, Date.now(), { tonnage: 1000, setCount: 9, units: 'kg' });
    expect(JSON.stringify(kgRow)).toContain(`1,000${NBSP}kg lifted`);
  });

  test('a Community post of kilograms reads in pounds for a pound reader and is unchanged for a kg reader', () => {
    const post = { kind: 'pr', payload: { exerciseName: 'Bench', weight: 100, reps: 5, units: 'kg', previousBest: 90 } };
    const lb = postRowLines(post, { viewerUnits: 'lbs' });
    expect(lb.achievement).toContain(`220.5${NBSP}lb`);
    expect(lb.stats).toContain(`198.4${NBSP}lb`);
    const kgReader = postRowLines(post, { viewerUnits: 'kg' });
    expect(kgReader.achievement).toContain(`100${NBSP}kg`);
  });

  test('post payloads always carry stored kilograms, whatever unit the sender reads in', () => {
    const { buildPrPayload } = require('../../lib/community/posts');
    expect(buildPrPayload({ exerciseName: 'Bench', weight: 100, reps: 5, units: 'lbs' }).units).toBe('kg');
  });

  test('the coach weight delta is converted for a pound reader instead of printing kilograms under "lb"', () => {
    const { buildCoachResponse } = require('../../lib/coachResponse');
    expect(typeof buildCoachResponse).toBe('function');
    const src = read('lib/coachResponse.js');
    expect(src).toMatch(/units === 'lbs' \? kgToLb\(Math\.abs\(delta\)\)/);
    expect(read('lib/coachRegister.js')).toMatch(/units === 'lbs' \? kgToLb\(Math\.abs\(delta\)\)/);
  });
});

describe('F-174: the typed boxes convert, and the logger keeps its storage unit', () => {
  test('session edit, routine edit, build workout and the target weight convert at the box', () => {
    expect(read('screens/SessionEditScreen.js')).toMatch(/draftSetsToStored\(sets, lookup, entryUnit, openedKgRef\.current\)/);
    expect(read('screens/SessionEditScreen.js')).toMatch(/draftSetsToEntry\(opened, lk, entryUnit\)/);
    expect(read('screens/RoutineDetailScreen.js')).toMatch(/startWeightKg\(editStartWeight\)/);
    expect(read('screens/BuildWorkoutScreen.js')).toMatch(/lbToKg\(startingWeight\)/);
    // RE-POINTED (exercise detail merge): the target box moved to TargetSection with its unchanged conversion.
    expect(read('components/exercise/TargetSection.js')).toMatch(/entryTextToStoredKg\(weightInput, unit, goal\?\.targetWeight\)/);
  });
  test('distance is metres whatever the gym unit', () => {
    expect(read('lib/workoutHelpers.js')).toMatch(/const distUnit = 'm';/);
    expect(read('lib/allRecords.js')).toMatch(/const metres = 'm';/);
  });
  test('the logger spoken line is written in the entry unit (ActiveWorkoutScreen.js:1694 class)', () => {
    const logger = read('screens/ActiveWorkoutScreen.js');
    expect(logger).toMatch(/const units = 'kg';/);
    expect(logger).not.toMatch(/showLoad\(parseDecimalInput\(e\.weight\), units\)/);
    // The entry holds kilograms (see the logger's own note above entryUnit), so the line converts into the
    // gym unit. It used to print the kilogram figure with the gym unit's word: 100 kg read as "100 lb".
    expect(logger).toMatch(/showLoad\(parseDecimalInput\(e\.weight\), entryUnit\)\} for \$\{repsWord\}/);
  });
  test('the strength ratio is kilograms over kilograms (bodyweight is not converted against kg lifts)', () => {
    expect(read('lib/athleteProfileSummary.js')).not.toMatch(/kgToLbs/);
    expect(read('screens/LiftProgressScreen.js')).toMatch(/const bwValue = Math\.round\(bw\.weightKg \* 10\) \/ 10;/);
  });
});
