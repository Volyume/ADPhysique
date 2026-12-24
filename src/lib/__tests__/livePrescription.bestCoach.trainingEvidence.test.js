/** Best coach 5.2 items 1, 3, 4, 5, 6, 7 and 10 (D276 to D281). */
import { assembleEvidencePacket, resolveSetPrescription, explainRecommendation, layoffTier } from '../livePrescription';
import { shouldDeload, computeAdaptiveLandmarks, VOLUME_LANDMARKS } from '../algorithms';
import { withoutHeavySingle, loadForHigherRange, lighterWeekLine, weightCarriesAcross } from '../bestCoach/trainingEvidence';
import { swapCarryWeight } from '../workoutHelpers';

const DAY = 86400000;
const NOW = 1_700_000_000_000;
const packet = (history, { band = [8, 12], exercise = {} } = {}) => assembleEvidencePacket({
  exercise: { id: 'ex1', exerciseType: 'weight_reps', category: 'compound', units: 'kg', ...exercise },
  prescription: { repsMin: band[0], repsMax: band[1] },
  rawHistory: history.map(({ days, sets, was = [null, null], ...rest }) => ({
    at: NOW - days * DAY, difficulty: 3, ...rest,
    sets: sets.map(([weight, actualReps], i) => ({ exerciseId: 'ex1', setType: 'straight', weight, actualReps, targetRepsMin: was[0], targetRepsMax: was[1], setNumber: i + 1, createdAt: NOW - days * DAY + i })),
  })),
  rawToday: [], senior: { layoffDays: history[0]?.days ?? null }, now: NOW,
});
const rx = (...a) => resolveSetPrescription(packet(...a), 1);

describe('item 1 a long break eases more', () => {
  test('25% past three months, 30% past six, and the shorter tiers as ruled', () => {
    expect([20, 40, 70, 90, 91, 180, 181, 400].map((d) => layoffTier(d).loadFactor)).toEqual([0.9, 0.85, 0.8, 0.8, 0.75, 0.75, 0.7, 0.7]);
  });
  test('the load itself follows, and never rises with a longer break', () => {
    const at = (days) => rx([{ days, sets: [[100, 10], [100, 10]] }]).weight;
    expect(at(70)).toBe(80);
    expect(at(100)).toBe(75);
    expect(at(200)).toBe(70);
  });
});

describe('item 3 a heavy single before the real sets', () => {
  test('the next session follows the working sets', () => {
    expect(rx([{ days: 3, sets: [[120, 1], [100, 12], [100, 12]] }]).weight).toBe(102.5);
  });
  test('a top set with back-offs is still the top set', () => {
    const working = [{ weight: 100, reps: 7 }, { weight: 90, reps: 10 }, { weight: 90, reps: 9 }];
    expect(withoutHeavySingle(working, { min: 8 })).toBe(working);
    expect(withoutHeavySingle([{ weight: 120, reps: 1 }, { weight: 100, reps: 12 }], { min: 8 })).toHaveLength(2);
  });
});

describe('item 4 the plan moves to a higher rep range', () => {
  test('100 kg for 5 becomes a weight that can be lifted for 12, and says why', () => {
    const p = packet([{ days: 3, sets: [[100, 5], [100, 5]], was: [4, 6] }], { band: [12, 15] });
    const out = resolveSetPrescription(p, 1);
    expect(out.weight).toBeLessThanOrEqual(84);
    expect(out.weight).toBeGreaterThan(75);
    const why = explainRecommendation(p, 1);
    expect(why.title).toMatch(/^Drop to /);
    expect(JSON.stringify(why)).toMatch(/Your plan has moved this exercise to 12/);
  });
  test('a lower range, an overlapping range or reps already there change nothing', () => {
    expect(loadForHigherRange({ weight: 60, reps: 15, fromBand: { min: 12, max: 15 }, toBand: { min: 4, max: 6 } })).toBeNull();
    expect(loadForHigherRange({ weight: 100, reps: 8, fromBand: { min: 6, max: 8 }, toBand: { min: 8, max: 12 } })).toBeNull();
    expect(loadForHigherRange({ weight: 100, reps: 13, fromBand: { min: 4, max: 6 }, toBand: { min: 12, max: 15 } })).toBeNull();
  });
});

test('item 5 a weight carries across a swap only on the same kind of equipment', () => {
  const kit = (equipmentCategory, loadSemantics) => ({ equipmentCategory, loadSemantics });
  const swap = (from, to) => swapCarryWeight({ loggedSets: [{ weight: 100 }], from, to });
  expect(swap(kit('barbell'), kit('dumbbell', 'per_hand'))).toBeNull();
  expect(swap(kit('barbell'), kit('barbell'))).toBe(100);
  expect(weightCarriesAcross(kit('machine'), kit('machine', 'assisted'))).toBe(false);
});

describe('item 6 pain and soreness on their own', () => {
  const week = (over) => ({ avgReps: 10, avgSoreness: 3, avgJointDiscomfort: 3, weeksSinceLastDeload: 5, ...over });
  test('three weeks at the top of both scales suggest a recovery week', () => {
    expect(shouldDeload([week(), week(), week(), week()]).deload).toBe(true);
    expect(shouldDeload([week({ avgSoreness: null }), week(), week(), week()]).deload).toBe(true);
  });
  test('two weeks, soreness alone, or a recent recovery week do not', () => {
    expect(shouldDeload([week({ avgSoreness: 1 }), week({ avgJointDiscomfort: 0 }), week(), week()]).deload).toBe(false);
    expect(shouldDeload(Array(4).fill(week({ avgJointDiscomfort: 0 }))).deload).toBe(false);
    expect(shouldDeload(Array(4).fill(week({ weeksSinceLastDeload: 2 }))).deload).toBe(false);
  });
});

test('item 7 a low-volume lifter is not always freshly rested', () => {
  expect(12 < lighterWeekLine([12, 12, 12, 12])).toBe(false);
  expect(6 < lighterWeekLine([12, 6, 12, 12])).toBe(true);
  expect(lighterWeekLine([60, 60, 20, 60])).toBe(15); // unchanged for everyone who trains more
});

test('item 10 recovering well never raises the minimum', () => {
  const entry = (over) => ({ muscle: 'chest', pumpScore: 5, sorenessScore: 1, jointDiscomfort: 0, performanceTrend: 1, prFrequency: 2, missedReps: 0, weeklyVolume: 14, ...over });
  const base = VOLUME_LANDMARKS.chest;
  const good = computeAdaptiveLandmarks([entry(), entry(), entry()]).chest;
  expect(good.mev).toBe(base.mev);
  expect(good.mrv).toBeGreaterThanOrEqual(base.mrv);
  const poor = computeAdaptiveLandmarks(Array(3).fill(entry({ sorenessScore: 5, performanceTrend: -1, missedReps: 2, jointDiscomfort: 2, prFrequency: 0 }))).chest;
  expect(poor.mev).toBeLessThanOrEqual(base.mev);
});
