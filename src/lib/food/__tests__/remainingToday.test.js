/**
 * Pins Today's remaining calories (LOC-869, F-127): the figure is the Diary
 * day card's own (stored target, moved only by the person's own bank, less the
 * same rollup row), it reads "no figure" rather than zero when a read fails,
 * it never raises or lowers a target, and an open flag or a failed flag read
 * never lets a bank move it. Also guards that the Diary still builds its day
 * target through the same two helpers this uses.
 */
import fs from 'fs';
import path from 'path';

const mockRollup = jest.fn();
const mockTargets = jest.fn();
const mockFlag = jest.fn();
const mockWeight = jest.fn();
const mockComp = jest.fn();
jest.mock('../db', () => ({ getRollupForDay: (...a) => mockRollup(...a) }));
jest.mock('../../database', () => ({
  getNutritionTargets: (...a) => mockTargets(...a),
  getOpenEdPatternFlag: (...a) => mockFlag(...a),
  getLatestBodyWeight: (...a) => mockWeight(...a),
  getLatestBodyComposition: (...a) => mockComp(...a),
}));
const mockCalm = jest.fn();
jest.mock('@react-native-async-storage/async-storage', () => ({ getItem: (...a) => mockCalm(...a) }));
jest.mock('../../errorLog', () => ({ logWarn: jest.fn(), logError: jest.fn() }));

const { readRemainingToday, readDayBankContext, effectiveTargetsForDay } = require('../remainingToday');

const TARGET = { targetKcal: 2400, proteinG: 180, carbsG: 250, fatG: 70 };
// F-203 (LOC-1218): the stored target the figure starts from, for Today's on-demand reason.
const STORED = { phase: null, targetKcal: 2400, floored: false };
const DAY = '2026-12-04';
const BANK = { bigDayKey: DAY, appliedAt: 1, perDayDeltaKcal: { [DAY]: 300 } };

beforeEach(() => {
  jest.clearAllMocks();
  mockRollup.mockResolvedValue({ kcal_total: 1200 });
  mockTargets.mockResolvedValue(TARGET);
  mockFlag.mockResolvedValue(null);
  mockWeight.mockResolvedValue(null);
  mockComp.mockResolvedValue(null);
  mockCalm.mockResolvedValue(null);
});

// Re-pinned 2026-12-20: usability round one (F3-12). The result also carries remainingProteinG (null under every withhold).
// Re-pinned 2026-12-22: it also carries `effective`, the day's banked macros (null when withheld or with no target).
describe('remaining calories on Today', () => {
  test('the stored target less today\'s rollup', async () => {
    expect(await readRemainingToday({ userId: 'u', dayKey: DAY, sex: 'male' })).toEqual({ withheld: false, eatenKcal: 1200, targetKcal: 2400, remainingKcal: 1200, remainingProteinG: 180, target: STORED, effective: { kcal: 2400, protein: 180, carbs: 250, fat: 70 } });
  });

  test('past the target the figure is negative (the row words it as over)', async () => {
    mockRollup.mockResolvedValue({ kcal_total: 2500 });
    expect((await readRemainingToday({ userId: 'u', dayKey: DAY, sex: 'male' })).remainingKcal).toBe(-100);
  });

  test('nothing logged is zero eaten, not a missing figure', async () => {
    mockRollup.mockResolvedValue(undefined);
    expect(await readRemainingToday({ userId: 'u', dayKey: DAY })).toEqual({ withheld: false, eatenKcal: 0, targetKcal: 2400, remainingKcal: 2400, remainingProteinG: 180, target: STORED, effective: { kcal: 2400, protein: 180, carbs: 250, fat: 70 } });
  });

  test('no stored target: eaten only, no remaining figure', async () => {
    mockTargets.mockResolvedValue(null);
    expect(await readRemainingToday({ userId: 'u', dayKey: DAY })).toEqual({ withheld: false, eatenKcal: 1200, targetKcal: null, remainingKcal: null, remainingProteinG: null, target: null, effective: null });
  });

  test('a failed rollup read is no figure, never zero eaten', async () => {
    mockRollup.mockRejectedValue(new Error('db'));
    expect(await readRemainingToday({ userId: 'u', dayKey: DAY })).toBeNull();
  });

  test('the person\'s own bank moves the day exactly as the Diary shows it', async () => {
    expect((await readRemainingToday({ userId: 'u', dayKey: DAY, sex: 'male', calorieBank: BANK })).targetKcal).toBe(2700);
  });

  test('an open flag, or a flag read that failed, shows no bank (fail closed)', async () => {
    // The bank closes on its own gate (effectiveTargetsForDay), whatever Today then draws.
    expect(effectiveTargetsForDay(TARGET, { calorieBank: BANK, edFlagOpen: true, floorKcal: 1500, dayKey: DAY }).targetKcal).toBe(2400);
    mockFlag.mockRejectedValue(new Error('read'));
    expect((await readRemainingToday({ userId: 'u', dayKey: DAY, sex: 'male', calorieBank: BANK })).withheld).toBe(true);
  });

  // R23 (LOC-1201): Today follows the Diary's gate (DiaryScreen bankingAvailable).
  test('normal state: the bank moves Today\'s figure, as in the Diary', async () => {
    expect(await readRemainingToday({ userId: 'u', dayKey: DAY, sex: 'male', calorieBank: BANK }))
      .toEqual({ withheld: false, eatenKcal: 1200, targetKcal: 2700, remainingKcal: 1500, remainingProteinG: 180, target: STORED, effective: { kcal: 2700, protein: 180, carbs: 325, fat: 70 } });
  });

  test('calm mode on: Today withholds the figure, as the Diary does (s2)', async () => {
    mockCalm.mockResolvedValue('calm');
    expect(await readRemainingToday({ userId: 'u', dayKey: DAY, sex: 'male', calorieBank: BANK }))
      .toEqual({ withheld: true, eatenKcal: null, targetKcal: null, remainingKcal: null, remainingProteinG: null, target: STORED, effective: null });
  });

  test('a failed calm-mode read reads as calm (fail closed)', async () => {
    mockCalm.mockRejectedValue(new Error('read'));
    expect((await readRemainingToday({ userId: 'u', dayKey: DAY, sex: 'male', calorieBank: BANK })).withheld).toBe(true);
    expect(effectiveTargetsForDay(TARGET, { calorieBank: BANK, calmOn: true, floorKcal: 1500, dayKey: DAY }).targetKcal).toBe(2400);
  });

  test('open ED flag: Today withholds the figure, as the Diary does (s2)', async () => {
    mockFlag.mockResolvedValue({ id: 'f' });
    expect(await readRemainingToday({ userId: 'u', dayKey: DAY, sex: 'male', calorieBank: BANK }))
      .toEqual({ withheld: true, eatenKcal: null, targetKcal: null, remainingKcal: null, remainingProteinG: null, target: STORED, effective: null });
  });

  test('a positive screening score (2 or more) withholds the figure (s2 wider chain)', async () => {
    expect(await readRemainingToday({ userId: 'u', dayKey: DAY, sex: 'male', calorieBank: BANK, scoffScore: 2 })).toEqual({ withheld: true, eatenKcal: null, targetKcal: null, remainingKcal: null, remainingProteinG: null, target: STORED, effective: null });
    expect((await readRemainingToday({ userId: 'u', dayKey: DAY, sex: 'male', scoffScore: 1 })).withheld).toBe(false);
  });

  test('a failed flag read withholds the figure, and so does a failed calm-mode read', async () => {
    mockFlag.mockRejectedValue(new Error('read'));
    expect((await readRemainingToday({ userId: 'u', dayKey: DAY, sex: 'male' })).withheld).toBe(true);
    mockFlag.mockResolvedValue(null);
    mockCalm.mockRejectedValue(new Error('read'));
    const r = await readRemainingToday({ userId: 'u', dayKey: DAY, sex: 'male' });
    expect(r).toMatchObject({ withheld: true, eatenKcal: null, targetKcal: null, remainingKcal: null });
  });

  test('a withheld day carries no calorie figure of any kind', async () => {
    mockCalm.mockResolvedValue('calm');
    const r = await readRemainingToday({ userId: 'u', dayKey: DAY, sex: 'male' });
    expect([r.eatenKcal, r.targetKcal, r.remainingKcal]).toEqual([null, null, null]);
  });

  test('the bank gate closes under the wider chain, the one gate the Diary and Today share', () => {
    const { bankingAvailableFor } = require('../remainingToday');
    expect(bankingAvailableFor(TARGET, {})).toBe(true);
    expect(bankingAvailableFor(TARGET, { figuresWithheld: true })).toBe(false);
  });

  test('a bank that would put a day under the safe floor is not shown', async () => {
    const low = { ...TARGET, targetKcal: 1450 };
    mockTargets.mockResolvedValue(low);
    const deep = { bigDayKey: DAY, appliedAt: 1, perDayDeltaKcal: { [DAY]: 500, '2026-12-05': -300 } };
    expect((await readRemainingToday({ userId: 'u', dayKey: DAY, sex: 'male', calorieBank: deep })).targetKcal).toBe(1450);
  });

  test('a floored target never takes a bank, and is never lowered or raised here', () => {
    const floored = { ...TARGET, floorApplied: true };
    expect(effectiveTargetsForDay(floored, { calorieBank: BANK, edFlagOpen: false, floorKcal: 1500, dayKey: DAY })).toBe(floored);
  });
});

describe('the one chain (source guard)', () => {
  const read = (rel) => fs.readFileSync(path.join(__dirname, '..', '..', '..', rel), 'utf8');
  test('the Diary and Today both build the day target through displayBankedDelta then resolveEffectiveTargets', () => {
    const diary = read('screens/DiaryScreen.js');
    const mine = read('lib/food/remainingToday.js');
    for (const src of [diary, mine]) {
      expect(src).toMatch(/displayBankedDelta\(/);
      expect(src).toMatch(/resolveEffectiveTargets\(/);
    }
    expect(mine).toMatch(/targetWasFloored\(/);
  });
  test('R23: both decide banking through the one shared gate, which includes calm mode and the flag', () => {
    const diary = read('screens/DiaryScreen.js');
    const mine = read('lib/food/remainingToday.js');
    // Re-pinned 2026-12-20: usability round one (F4-1c): the bank also stays closed until coaching is set up, so an own-targets row never banks.
    expect(diary).toMatch(/const bankingAvailable = coachingSetUp && bankingAvailableFor\(targets, \{ edFlagOpen, calmOn, figuresWithheld, deficitHeld \}\)/);
    expect(mine).toMatch(/bankingAvailable = bankingAvailableFor\(targets, \{ edFlagOpen, calmOn, figuresWithheld, deficitHeld \}\)/);
    expect(mine).toMatch(/!edFlagOpen && !calmOn/);
  });
  test('it derives no target and writes nothing', () => {
    const mine = read('lib/food/remainingToday.js');
    expect(mine).not.toMatch(/Math\.max\([^)]*floor/i);
    expect(mine).not.toMatch(/\b(insert|update|set[A-Z]\w*|save\w*)\(/);
  });
});

describe('F3-12: protein still to eat, on the same rollup and the same withhold', () => {
  test('target less the day\'s protein, and it never shows under a withhold', async () => {
    mockRollup.mockResolvedValue({ kcal_total: 1200, protein_g: 137 });
    expect((await readRemainingToday({ userId: 'u', dayKey: DAY, sex: 'male' })).remainingProteinG).toBe(43);
    mockFlag.mockResolvedValue({ id: 'f' });
    expect((await readRemainingToday({ userId: 'u', dayKey: DAY, sex: 'male' })).remainingProteinG).toBeNull();
  });
  test('no protein target is no figure', async () => {
    mockTargets.mockResolvedValue({ targetKcal: 2400 });
    expect((await readRemainingToday({ userId: 'u', dayKey: DAY })).remainingProteinG).toBeNull();
  });
});

// Lane F4-1c / F4-4c (2026-12-20): a person without coaching has targets only when the row is their own typed one.
describe('Today for a person who has not set coaching up', () => {
  const OWN = { targetKcal: 2200, proteinG: 150, carbsG: null, fatG: null, bmrMethod: 'own', phase: null };
  test('an own row reads like the coached row: remaining calories and protein left; the bank and the reason stay closed', async () => {
    mockTargets.mockResolvedValue(OWN);
    expect(await readRemainingToday({ userId: 'u', dayKey: DAY, sex: 'male', calorieBank: BANK, coachingSetUp: false }))
      .toEqual({ withheld: false, eatenKcal: 1200, targetKcal: 2200, remainingKcal: 1000, remainingProteinG: 150, target: null, effective: { kcal: 2200, protein: 150, carbs: null, fat: null } });
  });
  test('a non-own stored row without coaching is no target (the wording stays today\'s)', async () => {
    expect(await readRemainingToday({ userId: 'u', dayKey: DAY, sex: 'male', coachingSetUp: false }))
      .toEqual({ withheld: false, eatenKcal: 1200, targetKcal: null, remainingKcal: null, remainingProteinG: null, target: null, effective: null });
  });
  test('under calm mode an own row shows no figure at all', async () => {
    mockTargets.mockResolvedValue(OWN);
    mockCalm.mockResolvedValue('calm');
    expect(await readRemainingToday({ userId: 'u', dayKey: DAY, coachingSetUp: false }))
      .toEqual(expect.objectContaining({ withheld: true, targetKcal: null, remainingKcal: null, remainingProteinG: null }));
  });
});

// The one shared reader for every screen that must see the banked day (food search sizing, the meal builder).
describe('readDayBankContext', () => {
  const OTHER = '2026-12-05';
  const WEEK_BANK = { bigDayKey: DAY, appliedAt: 1, perDayDeltaKcal: { [DAY]: 300, [OTHER]: -300 } };
  const read = (over = {}) => readDayBankContext({ userId: 'u', sex: 'male', calorieBank: WEEK_BANK, ...over });

  test('one read serves every day: the banked delta and targets for each date', async () => {
    const ctx = await read();
    expect([ctx.withheld, ctx.bankingAvailable, ctx.floorKcal]).toEqual([false, true, 1500]);
    expect([ctx.deltaFor(DAY), ctx.deltaFor(OTHER), ctx.deltaFor('2026-12-06')]).toEqual([300, -300, 0]);
    expect(ctx.effectiveFor(DAY)).toEqual(expect.objectContaining({ targetKcal: 2700, carbsG: 325, proteinG: 180 }));
    expect(ctx.effectiveFor('2026-12-06')).toBe(ctx.targets);
    // The saved profile is another key: read once for the pregnancy answer when the store holds none (deficitHold.js).
    const calmReads = mockCalm.mock.calls.filter(([k]) => !k.startsWith('@volyume_user_profile_'));
    expect([mockTargets.mock.calls, mockFlag.mock.calls, calmReads].map((c) => c.length)).toEqual([1, 1, 1]);
    expect(mockRollup).not.toHaveBeenCalled();
  });

  test.each([
    ['calm mode', () => mockCalm.mockResolvedValue('calm'), {}],
    ['a failed calm read', () => mockCalm.mockRejectedValue(new Error('x')), {}],
    ['an open flag', () => mockFlag.mockResolvedValue({ id: 1 }), {}],
    ['a failed flag read', () => mockFlag.mockRejectedValue(new Error('x')), {}],
    ['a positive screening score', () => {}, { scoffScore: 2 }],
    ['coaching not set up', () => mockTargets.mockResolvedValue({ ...TARGET, source: 'own' }), { coachingSetUp: false }],
    ['a bank that would breach the floor', () => mockTargets.mockResolvedValue({ ...TARGET, targetKcal: 1700 }), {}],
    ['a floored target', () => mockTargets.mockResolvedValue({ ...TARGET, warnings: ['Raising to floor.'] }), {}],
  ])('%s: the delta is 0 everywhere', async (_n, arrange, args) => {
    arrange();
    const ctx = await read(args);
    expect([ctx.deltaFor(DAY), ctx.deltaFor(OTHER)]).toEqual([0, 0]);
  });

  test('readRemainingToday also returns the banked macros, and none when withheld or with no target', async () => {
    const r = await readRemainingToday({ userId: 'u', dayKey: DAY, sex: 'male', calorieBank: BANK });
    expect(r.effective).toEqual({ kcal: 2700, protein: 180, carbs: 325, fat: 70 });
    mockCalm.mockResolvedValue('calm');
    expect((await readRemainingToday({ userId: 'u', dayKey: DAY, calorieBank: BANK })).effective).toBeNull();
    mockCalm.mockResolvedValue(null);
    mockTargets.mockResolvedValue(null);
    expect((await readRemainingToday({ userId: 'u', dayKey: DAY })).effective).toBeNull();
  });
});
