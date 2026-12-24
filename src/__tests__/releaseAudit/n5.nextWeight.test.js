/**
 * RELEASE AUDIT N5: the next-weight suggestion.
 *
 * Observed on a real phone: last session 111 kg for 24 reps on an exercise prescribed 12 to 15 reps, and the next
 * suggestion was 94.5 kg (lower). Is that the approved rule working, or a fault?
 *
 * Approved rules cited (docs/live-prescription-campaign-20-2026-08-16/CAMPAIGN-20-PHASE-1-DESIGN.md, implemented in
 * src/lib/livePrescription.js):
 *  - section 10.1 ADVANCE: a topped range with nothing missed advances only when the effort rating (1 to 3) or, for an
 *    unrated lifter, two topped sessions at the same load support it; otherwise the load HOLDS (HOLD_EFFORT_UNKNOWN /
 *    HOLD_EFFORT_VERY_HARD). The load never falls on a topped range.
 *  - section 10.3 DROP: only when even the best set at the top load missed repsMin in TWO consecutive comparable sessions.
 *  - section 13 / Law E STABLE_BACKOFF_PATTERN: when at least 2 of the last 3 comparable sessions show the same lighter
 *    set at a position (ratio <= 0.95, within 0.05 of each other), that position is prescribed round(top x median ratio).
 *    One session can never create a back-off (design scenario 13).
 *  - section 8: sessions over 45 days old, or whose rep band overlaps today's by less than half, are reference only.
 *  - section 10.5 layoff (more than 14 days): a flat 0.9 trim, rounded DOWN to 0.25.
 *
 * Findings of this suite: set 1 can NEVER be lower than 111 kg after a topped 111 x 24 (it holds, or advances). A 94.5
 * suggestion is exactly what the approved back-off rule gives for SET 2 when the lifter's last two sessions both had a
 * lighter second set (94.5 / 111 = 0.85135). So the number on the phone is the approved rule working, if it was shown
 * against set 2 or later. If it was shown against set 1, none of the approved paths reproduces it (see the last test).
 */
import { assembleEvidencePacket, resolveSetPrescription } from '../../lib/livePrescription';

const NOW = Date.UTC(2026, 11, 18, 12);
const DAY = 86400000;
const EX = { id: 'lp', category: 'compound', exerciseType: 'weight_reps' };

// One session: [[weight, reps], ...] in set order, `daysAgo` before NOW, band 12 to 15.
const session = (daysAgo, sets, extra = {}, band = [12, 15]) => ({
  at: NOW - daysAgo * DAY,
  ...extra,
  sets: sets.map(([weight, reps], i) => ({
    exerciseId: 'lp', weight, actualReps: reps, setType: 'straight', setNumber: i + 1,
    targetRepsMin: band[0], targetRepsMax: band[1], createdAt: NOW - daysAgo * DAY + i * 1000,
  })),
});
const suggest = (rawHistory, index = 1, input = {}) => {
  const packet = assembleEvidencePacket({
    exercise: EX, prescription: { repsMin: 12, repsMax: 15, targetSets: 3 }, rawHistory, now: NOW, ...input,
  });
  return resolveSetPrescription(packet, { index });
};

describe('N5 the observed case: last session 111 kg x 24 on a 12 to 15 prescription', () => {
  const last = session(3, [[111, 24], [94.5, 15]]);
  const before = session(10, [[111, 13], [94.5, 13]]);

  test('SET 1 never goes lower: an unrated topped range HOLDS at 111 (HOLD_EFFORT_UNKNOWN)', () => {
    // Hand: R_top 24 >= band max 15 -> topped; nothing at 111 missed; no effort rating; the rep fallback needs the prior
    // session ALSO topped at 111 on every set (it did 13, below 15) -> hold. Weight 111, never below.
    const r = suggest([last, before], 1);
    expect(r.weight).toBe(111);
    expect(r.provenance).toBe('HOLD_EFFORT_UNKNOWN');
  });

  test('SET 2 is 94.5 by the approved back-off rule (STABLE_BACKOFF_PATTERN): this is the number seen on the phone', () => {
    // Hand: ratios at set 2 = 94.5 / 111 = 0.851351 in BOTH sessions (<= 0.95, agree within 0.05, 2 of 2).
    // Median ratio 0.851351. Set 2 = round(111 x 0.851351) = round(94.5) = 94.5 (quarter grid).
    const r = suggest([last, before], 2);
    expect(r.weight).toBe(94.5);
    expect(r.provenance).toBe('STABLE_BACKOFF_PATTERN');
  });

  test('a rated-easy topped range advances set 1 to 113.5 (111 + 2.5, under the 5 per cent cap of 5.55)', () => {
    const r = suggest([{ ...last, difficulty: 2 }, before], 1);
    expect(r.weight).toBe(113.5);
    expect(r.provenance).toBe('LOAD_ADVANCE_RANGE_TOPPED');
  });

  test('a very-hard rating holds at 111 (never an advance, never a drop)', () => {
    const r = suggest([{ ...last, difficulty: 4 }, before], 1);
    expect(r.weight).toBe(111);
    expect(r.provenance).toBe('HOLD_EFFORT_VERY_HARD');
  });

  test('one session alone cannot create a back-off: set 2 stays 111, not 94.5 (design scenario 13)', () => {
    const r = suggest([last], 2);
    expect(r.weight).toBe(111);
    expect(r.provenance).not.toBe('STABLE_BACKOFF_PATTERN');
  });

  test('every other path that lowers a load, and what it gives for this history', () => {
    // Layoff (more than 14 days): 111 x 0.9 = 99.9, rounded DOWN to a loadable 97.5 (99.75 until 2026-12-24).
    expect(suggest([session(20, [[111, 24]])], 1, { senior: { layoffDays: 20 } }).weight).toBe(97.5);
    // Two consecutive sessions whose best set missed 12: drop one increment. 111 - 2.5 = 108.5.
    const missed = suggest([session(3, [[111, 8]]), session(10, [[111, 9]])], 1);
    expect(missed.weight).toBe(108.5);
    expect(missed.provenance).toBe('LOAD_DROP_CONSECUTIVE_MISS');
    // None of these gives 94.5 for set 1 from this history: that is the RULE-UNCLEAR remainder if the phone showed it on
    // set 1. Needed from the owner: which set row displayed 94.5, and the last three sessions' sets for that exercise.
    expect(suggest([last, before], 1).weight).not.toBe(94.5);
  });
});

describe('N5 too little history, an edited past session, a changed set count', () => {
  test('no history: no number is invented (FIRST_TIME_BAND, null weight)', () => {
    const r = suggest([], 1);
    expect(r.weight).toBeNull();
    expect(r.provenance).toBe('FIRST_TIME_BAND');
    expect(r.confidence).toBe('low');
  });

  test('one session, in band: matches last time (94.5 stays 94.5), medium confidence only', () => {
    const r = suggest([session(3, [[94.5, 13]])], 1);
    expect(r.weight).toBe(94.5);
    expect(r.provenance).toBe('MATCH_LOAD_ADD_REP');
    expect(r.confidence).toBe('medium');
  });

  test('history older than 45 days is reference only: low confidence, the factual last weight 111', () => {
    const r = suggest([session(60, [[111, 24]])], 1);
    expect(r.provenance).toBe('INSUFFICIENT_EVIDENCE');
    expect(r.confidence).toBe('low');
    expect(r.weight).toBe(111);
  });

  test('a session logged under a different rep band (20 to 25) is reference only, not progression evidence', () => {
    const r = suggest([session(3, [[111, 24]], {}, [20, 25])], 1);
    expect(r.provenance).toBe('INSUFFICIENT_EVIDENCE');
  });

  test('the user edits a past session: the suggestion follows the stored rows, recomputed every time', () => {
    const original = [session(3, [[111, 24]]), session(10, [[111, 13]])];
    expect(suggest(original, 1).weight).toBe(111);
    // Edit the newest session's weight 111 -> 105 (a typing slip corrected): top load is now 105; 24 reps still topped,
    // unrated, the prior session is at 111 not 105 so no fallback -> hold at 105.
    const editedWeight = [session(3, [[105, 24]]), session(10, [[111, 13]])];
    expect(suggest(editedWeight, 1).weight).toBe(105);
    // Edit both sessions' reps to 8 and 9 (below 12): two consecutive misses -> drop one increment: 111 - 2.5 = 108.5.
    const editedReps = [session(3, [[111, 8]]), session(10, [[111, 9]])];
    expect(suggest(editedReps, 1).weight).toBe(108.5);
  });

  test('a changed set count: a new set 4 with no history never claims a back-off; it takes the top load', () => {
    const hist = [session(3, [[111, 13], [94.5, 13], [94.5, 12]]), session(10, [[111, 13], [94.5, 13], [94.5, 12]])];
    // Hand: set 3 ratios 94.5 / 111 = 0.8514 twice -> back-off 94.5.
    expect(suggest(hist, 3).weight).toBe(94.5);
    // Set 4 never existed: no ratio observations at pos 4, so no back-off; weight = the top load 111 (design scenario 22).
    const four = suggest(hist, 4);
    expect(four.weight).toBe(111);
    expect(four.provenance).not.toBe('STABLE_BACKOFF_PATTERN');
  });

  test('removing a set in a past session renumbers the rest; a back-off that no longer has two observations is dropped', () => {
    // Session A had 3 sets (111, 94.5, 94.5); the user deleted its set 3, leaving 111, 94.5. Session B unchanged.
    // Position 3 now has only ONE observation (B), so no stable back-off: set 3 falls to the top load 111.
    const hist = [session(3, [[111, 13], [94.5, 13]]), session(10, [[111, 13], [94.5, 13], [94.5, 12]])];
    expect(suggest(hist, 3).weight).toBe(111);
    expect(suggest(hist, 2).weight).toBe(94.5);
  });
});
