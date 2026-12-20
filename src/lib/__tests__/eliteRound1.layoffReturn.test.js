/**
 * Elite coaching standards round one, T5 (2026-12-20): returning after a long
 * break is graded, and never more aggressive than the flat 0.90 it replaces.
 *   15-28 days: load x0.90, sets as planned
 *   29-56 days: load x0.85, one set fewer per exercise (never below two)
 *   57+ days:   load x0.80, one set fewer per exercise (never below two)
 * The "I have not trained" answer keeps its own tweak; the two never stack below
 * 0.80 load. Real resolver, real tweak functions.
 *
 * Known limit pinned here on purpose: the resolver reads only comparable
 * evidence (sessions within 45 days). Beyond that it falls back to the factual
 * last-actual reference (founder Ruling 1, B-plus), which this change leaves
 * alone, so the load tiers act inside that window and the set step acts on the
 * day count itself.
 */
const {
  assembleEvidencePacket, resolveSetPrescription, PROVENANCE,
} = require('../livePrescription');
const { layoffTier, LAYOFF_LOAD_FLOOR } = require('../livePrescription');
const {
  resolveSessionEasingTweak, applyReadinessToSets, getLayoffSetTweak, getReEntryEaseTweak, getReadinessTweak,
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
    [10, 1, 0], [14, 1, 0], [15, 0.9, 0], [28, 0.9, 0], [29, 0.85, -1], [56, 0.85, -1], [57, 0.8, -1], [200, 0.8, -1],
  ])('gap %i days -> load x%s, set step %i', (days, factor, delta) => {
    const t = layoffTier(days);
    expect(t.loadFactor).toBe(factor);
    expect(t.setDelta).toBe(delta);
  });

  test.each([
    [10, 82.5, 'LOAD_ADVANCE_RANGE_TOPPED'], [14, 82.5, 'LOAD_ADVANCE_RANGE_TOPPED'],
    [15, 72, 'SENIOR_RECOVERY_HOLD'], [28, 72, 'SENIOR_RECOVERY_HOLD'],
    [29, 68, 'SENIOR_RECOVERY_HOLD'], [40, 68, 'SENIOR_RECOVERY_HOLD'],
  ])('resolver at %i days from 80 kg -> %f kg (%s)', (days, weight, provenance) => {
    const out = rx(days);
    expect(out.weight).toBe(weight);
    expect(out.provenance).toBe(PROVENANCE[provenance]);
  });

  test('beyond the 45-day evidence window the founder B-plus fallback (last actual) is untouched', () => {
    for (const d of [56, 57, 200]) {
      const out = rx(d);
      expect(out.provenance).toBe(PROVENANCE.INSUFFICIENT_EVIDENCE);
      expect(out.weight).toBe(80);
    }
  });

  test.each([
    [10, 4, 4], [14, 4, 4], [15, 4, 4], [28, 4, 4], [29, 4, 3], [56, 4, 3], [57, 4, 3], [200, 4, 3],
    [29, 3, 2], [29, 2, 2], [57, 1, 1], [200, 5, 4],
  ])('gap %i days, plan of %i sets -> %i sets', (days, planned, expected) => {
    const tweak = resolveSessionEasingTweak({ layoffDays: days });
    expect(applyReadinessToSets(planned, tweak)).toBe(expected);
  });

  test('the explanation says what was done, in one plain sentence', () => {
    const t = getLayoffSetTweak(42);
    expect(t.whySets).toBe('You have been away for about six weeks, so today starts lighter with one set fewer. Weights come back up as the sets feel right.');
    expect(t.whySets).not.toMatch(/—|programme/i);
    expect(getLayoffSetTweak(20)).toBeNull();
    expect(getLayoffSetTweak(null)).toBeNull();
    expect(getLayoffSetTweak(400).whySets).toMatch(/a year/);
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
      for (let planned = 1; planned <= 8; planned += 1) {
        const sets = applyReadinessToSets(planned, resolveSessionEasingTweak({ layoffDays: days }));
        expect(sets).toBeLessThanOrEqual(planned); // before T5 a layoff never touched sets: planned
        if (layoffTier(days).setDelta < 0) expect(sets).toBeGreaterThanOrEqual(Math.min(planned, 2));
        else expect(sets).toBe(planned);
      }
    }
  });

  test('the "I have not trained" answer keeps its own tweak and nothing stacks', () => {
    for (const days of [20, 35, 90]) {
      const tweak = resolveSessionEasingTweak({ reEntryEaseActive: true, layoffDays: days });
      expect(tweak).toEqual(getReEntryEaseTweak());
      for (let planned = 1; planned <= 6; planned += 1) {
        // exactly the pre-T5 result: one step, floor of one set, not two steps
        expect(applyReadinessToSets(planned, tweak)).toBe(Math.min(planned, Math.max(1, planned - 1)));
      }
    }
    // an intent-sheet "below par" answer also leads, one step only
    const below = resolveSessionEasingTweak({ intent: 'below_par', layoffDays: 90 });
    expect(below).toEqual(getReadinessTweak('below_par', undefined));
  });

  test('with an easing answer the long-gap load never drops below 0.80 of the base load', () => {
    for (const w of [20, 60, 100]) {
      const out = rx(40, w, { readinessTweak: { reduces: true, loadFactor: 0.95, because: 'athlete_reentry_choice' } });
      expect(out.weight).toBeGreaterThanOrEqual(Math.floor(w * 0.8 * 4) / 4);
    }
  });

  test('deterministic', () => {
    expect(rx(35)).toEqual(rx(35));
  });
});
