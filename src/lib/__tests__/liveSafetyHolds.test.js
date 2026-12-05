/**
 * LOC-866: liveSafetyHolds names the holds the live weekly-coach run carries, so a past week's decision screen
 * shows the live run (the lockout, no downward calorie change) instead of an older week's record whenever any
 * safety hold exists today. Pure; the screen-level behaviour is pinned in CoachReviewToDecision.chain.test.js.
 */
import { liveSafetyHolds } from '../coachOutput/liveSafetyHolds';

describe('liveSafetyHolds', () => {
  test('nothing held: no holds', () => {
    expect(liveSafetyHolds({ heldDecisions: [{ type: 'calories', reason: 'Calorie target stays the same.' }] })).toEqual([]);
    expect(liveSafetyHolds({})).toEqual([]);
    expect(liveSafetyHolds(null)).toEqual([]);
  });
  test.each([
    [{ heldDecisions: [{ type: 'ed_pattern_lockout' }] }, 'ed_pattern_lockout'],
    [{ edPatternFired: true }, 'ed_pattern_lockout'],
    [{ heldDecisions: [{ type: 'ed_pattern_cleared' }] }, 'ed_pattern_cleared'],
    [{ edPatternClearedThisWeek: true }, 'ed_pattern_cleared'],
    [{ ffmFloorHeld: true }, 'ffm_floor'],
    [{ heldDecisions: [{ type: 'ffm_floor' }] }, 'ffm_floor'],
    [{ rapidLossCorrectionApplied: true }, 'rapid_loss'],
    [{ heldDecisions: [{ type: 'rapid_loss_corrected' }] }, 'rapid_loss'],
    [{ heldDecisions: [{ type: 'intake_read_failed' }] }, 'intake_read_failed'],
  ])('%j names %s', (live, name) => {
    expect(liveSafetyHolds(live)).toContain(name);
  });
  test('calmer coaching (or a failed wellbeing read, passed as calm) is a hold', () => {
    expect(liveSafetyHolds({}, { calm: true })).toEqual(['calm_mode']);
  });
  test('several at once are all named', () => {
    expect(liveSafetyHolds({ ffmFloorHeld: true, edPatternFired: true }, { calm: true }))
      .toEqual(['ed_pattern_lockout', 'ffm_floor', 'calm_mode']);
  });
});
