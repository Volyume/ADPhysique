/**
 * Elite coaching standards round one, G1 (2026-12-20): the two rule books must
 * not drift. plan/science.js and structure/rulebook.js each carry the same
 * per-session caps and the same block RIR ladder, and live code reads both
 * (science.js still feeds prescribe, sessionAdjustments, checkinPlan and
 * volumeJudgement; rulebook.js feeds the structure engine). This asserts the
 * duplicated values are equal. It changes no code: if you change one, change
 * the other (or retire one) in the same commit.
 */
import { PER_SESSION as SCIENCE_PER_SESSION, BLOCK } from '../plan/science';
import { PER_SESSION as RULEBOOK_PER_SESSION, PROGRESSION } from '../structure/rulebook';

describe('G1 science.js and rulebook.js agree on what they duplicate', () => {
  test('per-session caps: direct and fractional', () => {
    expect(SCIENCE_PER_SESSION.directCap).toBe(RULEBOOK_PER_SESSION.directCap);
    expect(SCIENCE_PER_SESSION.fractionalCap).toBe(RULEBOOK_PER_SESSION.fractionalCap);
  });

  test('the block RIR ladder, week for week', () => {
    expect([...BLOCK.rirLadder]).toEqual([...PROGRESSION.rirLadder]);
  });

  test('the ladder is one entry per planned week in both books', () => {
    expect(BLOCK.rirLadder).toHaveLength(BLOCK.weeks);
    expect(PROGRESSION.rirLadder).toHaveLength(PROGRESSION.weeks);
    expect(BLOCK.weeks).toBe(PROGRESSION.weeks);
    expect(BLOCK.peakWeek).toBe(PROGRESSION.peakWeek);
  });
});
