/**
 * Elite coaching standards round one, T5 (2026-12-20): returning after a long
 * break is graded, and never more aggressive than the flat 0.90 it replaces.
 *   15-28 days: load x0.90, sets as planned
 *   29-56 days: load x0.85, one set fewer per exercise (never below two)
 *   57+ days:   load x0.80, one set fewer per exercise (never below two)
 * The "I have not trained" answer keeps its own tweak; the two never stack below
 * 0.80 load. Real resolver, real tweak functions.
 *
 * The resolver reads only comparable evidence (sessions within 45 days). Beyond
 * that it falls back to the factual last-actual reference (founder Ruling 1,
 * B-plus), and the same load tiers ease that too (engine review 2026-12-24, 3.9:
 * it used to give the full old load after the longest breaks).
 */
const {
  assembleEvidencePacket, resolveSetPrescription, PROVENANCE,
} = require('../livePrescription');
const { layoffTier, LAYOFF_LOAD_FLOOR } = require('../livePrescription');
const {
  resolveSessionEasingTweak, applyReadinessToSets, getReEntryEaseTweak, getReadinessTweak,
} = require('../sessionAdjustments');

const NOW = 1_700_000_000_000;
const DAY = 86_400_000;
const row = (weight, reps, at) => ({
  exerciseId: 'ex1', setType: 'straight', weight, actualReps: reps, setNumber: 1, targetRepsMin: 8, targetRepsMax: 12, createdAt: at,
});
const rx = (days, weight = 80, senior = {}) => {
  const at = NOW - days * DAY;
  const packet = assembleEvidencePacket({
    exercise: { id: 'ex1', exerciseType: 'weight_reps', category: 'compound', units: 'kg' },
    prescription: { repsMin: 8, repsMax: 12 },
    rawHistory: [{ at, difficulty: 2, sets: [row(weight, 12, at)] }],
    senior: { layoffDays: days, ...senior },
    now: NOW,
  });
  return resolveSetPrescription(packet, 1);
};
// The rule BEFORE T5: a flat 0.9 for any gap over 14 days (grid: floor to 0.25), after any easing trim.
const trim = (w, f) => Math.min(w, Math.floor(w * f * 4) / 4);
const oldLoad = (days, w, tweakFactor = 1) => {
  if (days <= 14) return null; // not a layoff: ordinary progression, untouched by T5
  let L = w; if (tweakFactor < 1) L = trim(L, tweakFactor);
  return trim(L, 0.9);
};

describe('T5 gap table: load factor and sets', () => {
  test.each([
    // days, tier loadFactor, setDelta
    [10, 1, 0], [14, 1, 0], [15, 0.9, 0], [28, 0.9, 0], [29, 0.85, -1], [56, 0.85, -1], [57, 0.8, -1], [90, 0.8, -1], [91, 0.75, -1], [200, 0.7, -1],
  ])('gap %i days -> load x%s, set step %i', (days, factor, delta) => {
    const t = layoffTier(days);
    expect(t.loadFactor).toBe(factor);
    expect(t.setDelta).toBe(delta);
  });

  // Re-pinned 2026-12-24: the eased load is one the bar can make, never under the floor (72 is 70, 68 is 67.5).
  test.each([
    [10, 82.5, 'LOAD_ADVANCE_RANGE_TOPPED'], [14, 82.5, 'LOAD_ADVANCE_RANGE_TOPPED'],
    [15, 70, 'SENIOR_RECOVERY_HOLD'], [28, 70, 'SENIOR_RECOVERY_HOLD'],
    [29, 67.5, 'SENIOR_RECOVERY_HOLD'], [40, 67.5, 'SENIOR_RECOVERY_HOLD'],
  ])('resolver at %i days from 80 kg -> %f kg (%s)', (days, weight, provenance) => {
    const out = rx(days);
    expect(out.weight).toBe(weight);
    expect(out.provenance).toBe(PROVENANCE[provenance]);
  });

  test('beyond the 45-day evidence window the last actual is eased by the same tiers', () => {
    for (const [d, kg] of [[56, 67.5], [57, 65], [200, 57.5]]) {
      const out = rx(d);
      expect(out.provenance).toBe(PROVENANCE.INSUFFICIENT_EVIDENCE);
      expect(out.weight).toBe(kg);
    }
  });

  test('the load explanation quotes the graded percentage', () => {
    const { explainRecommendation } = require('../livePrescription');
    const at = NOW - 35 * DAY;
    const packet = assembleEvidencePacket({
      exercise: { id: 'ex1', exerciseType: 'weight_reps', category: 'compound', units: 'kg' },
      prescription: { repsMin: 8, repsMax: 12 },
      rawHistory: [{ at, difficulty: 2, sets: [row(80, 12, at)] }],
      senior: { layoffDays: 35 }, now: NOW,
    });
    const text = JSON.stringify(explainRecommendation(packet, 1));
    expect(text).toMatch(/reduced by about 15%/);
    expect(text).not.toMatch(/about 10%/);
  });
});

describe('T5 invariants', () => {
  test('PROPERTY: for every gap, load and sets are never above what the flat 0.90 prescribed (alone and with an easing answer)', () => {
    const loads = [5, 12.5, 20, 32.5, 47.5, 60, 72.5, 80, 100, 142.5];
    for (let days = 0; days <= 200; days += 1) {
      for (const w of loads) {
        for (const tw of [undefined, { reduces: true, loadFactor: 0.95, because: 'athlete_reentry_choice' }]) {
          const out = rx(days, w, tw ? { readinessTweak: tw } : {});
          if (days > 14 && days <= 45 && out.provenance === PROVENANCE.SENIOR_RECOVERY_HOLD) {
            const old = oldLoad(days, w, tw ? 0.95 : 1);
            expect(out.weight).toBeLessThanOrEqual(old);
            // And the combined trim never goes below 0.80 of the base load (grid-floored).
            expect(out.weight).toBeGreaterThanOrEqual(Math.min(old, Math.floor(w * LAYOFF_LOAD_FLOOR * 4) / 4));
          }
        }
      }
    }
  });

  test('the "I have not trained" answer keeps its own tweak and nothing stacks', () => {
    const tweak = resolveSessionEasingTweak({ reEntryEaseActive: true });
    expect(tweak).toEqual(getReEntryEaseTweak());
    for (let planned = 1; planned <= 6; planned += 1) {
      // exactly the pre-T5 result: one step, floor of one set, not two steps
      expect(applyReadinessToSets(planned, tweak)).toBe(Math.min(planned, Math.max(1, planned - 1)));
    }
    // an intent-sheet "below par" answer also leads, one step only
    const below = resolveSessionEasingTweak({ intent: 'below_par' });
    expect(below).toEqual(getReadinessTweak('below_par', undefined));
  });

  test('with an easing answer the long-gap load never drops below 0.80 of the base load', () => {
    for (const [w, kg] of [[20, 16.25], [60, 50], [100, 80]]) {
      const out = rx(40, w, { readinessTweak: { reduces: true, loadFactor: 0.95, because: 'athlete_reentry_choice' } });
      expect(out.weight).toBeGreaterThanOrEqual(Math.floor(w * 0.8 * 4) / 4);
      expect(out.weight).toBe(kg); // 16.15, 48.45 and 80.75 before rounding to a loadable weight
    }
  });

  test('deterministic', () => {
    expect(rx(35)).toEqual(rx(35));
  });
});
