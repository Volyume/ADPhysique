/**
 * F-063 (owner "Yes" 11 Dec 2026, register s7, LOC-1216): the rep-based
 * fallback for a lifter who never rates a session.
 *
 * A topped rep range with no Difficulty answer used to return
 * HOLD_EFFORT_UNKNOWN for ever, so the weight never advanced. The REAL
 * engine now advances one capped increment when two consecutive comparable
 * sessions both topped the range at the same load on every set, nothing
 * missed, the newer one unrated and the older one not rated very hard.
 * Pinned conservatism: one unrated topped session still holds; a very-hard
 * rating is never overridden; a different load, a missed set or an
 * untopped prior session holds. Both the house rule and the authored
 * (D227) growth path are covered.
 */
import { nextSessionOpeningLoad, PROVENANCE } from '../livePrescription';

const NOW = 1_700_000_000_000;
const DAY = 24 * 60 * 60 * 1000;
const BAND = { min: 8, max: 12 };

function s({ daysAgo, difficulty = null, sets, band = BAND }) {
  return {
    at: NOW - daysAgo * DAY, difficulty, band, comparable: true,
    working: sets.map(([weight, reps], i) => ({ pos: i + 1, weight, reps, setType: 'straight' })),
  };
}
const topped = (w) => [[w, 12], [w, 12], [w, 12]];
const opts = { units: 'kg', category: 'compound' };

describe('F-063: house rule rep fallback', () => {
  test('two consecutive unrated sessions topped at the same load advance one increment', () => {
    const out = nextSessionOpeningLoad([s({ daysAgo: 3, sets: topped(80) }), s({ daysAgo: 10, sets: topped(80) })], BAND, opts);
    expect(out.provenance).toBe(PROVENANCE.LOAD_ADVANCE_RANGE_TOPPED);
    expect(out.weight).toBe(82.5);
  });

  test('a supportive-rated prior session also counts as corroboration', () => {
    const out = nextSessionOpeningLoad([s({ daysAgo: 3, sets: topped(80) }), s({ daysAgo: 10, difficulty: 2, sets: topped(80) })], BAND, opts);
    expect(out.provenance).toBe(PROVENANCE.LOAD_ADVANCE_RANGE_TOPPED);
  });

  test('one unrated topped session alone still holds', () => {
    const out = nextSessionOpeningLoad([s({ daysAgo: 3, sets: topped(80) })], BAND, opts);
    expect(out.provenance).toBe(PROVENANCE.HOLD_EFFORT_UNKNOWN);
    expect(out.weight).toBe(80);
  });

  test.each([
    ['prior rated very hard', s({ daysAgo: 10, difficulty: 4, sets: topped(80) })],
    ['prior at a lower load', s({ daysAgo: 10, sets: topped(77.5) })],
    ['prior not topped', s({ daysAgo: 10, sets: [[80, 12], [80, 11], [80, 10]] })],
  ])('holds when %s', (_name, prior) => {
    const out = nextSessionOpeningLoad([s({ daysAgo: 3, sets: topped(80) }), prior], BAND, opts);
    expect(out.provenance).toBe(PROVENANCE.HOLD_EFFORT_UNKNOWN);
    expect(out.weight).toBe(80);
  });

  test('a very-hard rating on the newest session is never overridden by reps', () => {
    const out = nextSessionOpeningLoad([s({ daysAgo: 3, difficulty: 5, sets: topped(80) }), s({ daysAgo: 10, sets: topped(80) })], BAND, opts);
    expect(out.provenance).toBe(PROVENANCE.HOLD_EFFORT_VERY_HARD);
    expect(out.weight).toBe(80);
  });

  test('never advances an unloaded (bodyweight) top set', () => {
    const out = nextSessionOpeningLoad([s({ daysAgo: 3, sets: topped(0) }), s({ daysAgo: 10, sets: topped(0) })], BAND, opts);
    expect(out.weight).toBe(0);
    expect(out.provenance).not.toBe(PROVENANCE.LOAD_ADVANCE_RANGE_TOPPED);
  });

  test('deterministic: identical inputs give identical outputs', () => {
    const h = () => [s({ daysAgo: 3, sets: topped(80) }), s({ daysAgo: 10, sets: topped(80) })];
    expect(nextSessionOpeningLoad(h(), BAND, opts)).toEqual(nextSessionOpeningLoad(h(), BAND, opts));
  });
});

describe('F-063: authored plan (D227) growth path, same fallback', () => {
  const authored = { phase: 'growth' };
  test('two unrated topped sessions advance', () => {
    const out = nextSessionOpeningLoad([s({ daysAgo: 3, sets: topped(80) }), s({ daysAgo: 10, sets: topped(80) })], BAND, { ...opts, authored });
    expect(out.provenance).toBe(PROVENANCE.LOAD_ADVANCE_RANGE_TOPPED);
    expect(out.weight).toBeGreaterThan(80);
  });
  test('one unrated topped session holds', () => {
    const out = nextSessionOpeningLoad([s({ daysAgo: 3, sets: topped(80) })], BAND, { ...opts, authored });
    expect(out.provenance).toBe(PROVENANCE.HOLD_EFFORT_UNKNOWN);
  });
});
