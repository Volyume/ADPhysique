/**
 * coachOutputApplyAll.test.js
 *
 * LOC-876 s5 (F-071, F-072, F-121; owner answer 11 Dec 2026: "One combined
 * weekly decision with one Apply, always a tap"). Pins the pure order behind
 * the combined Apply (src/lib/coachOutput/applyAll.js). Written to FAIL if:
 *  - an open safety hold (output.autoApplyHoldActive) ever yields a combined
 *    Apply: under a hold each change waits for its own confirm (D16);
 *  - Manual mode yields one;
 *  - an older decision is walked into today's block (C6 Phases 16 and 26);
 *  - the order drifts from the old walk's: deload alone and first; the
 *    training push never behind a deload row; calories only when they change;
 *    then a diet break; nothing already applied is applied again.
 * The screen side (nothing applies without the tap) is pinned in
 * CoachOutputScreen.d16Autonomy.guard.test.js.
 */
import { pendingApplyKeys } from '../coachOutput/applyAll';

const LIVE = Date.UTC(2026, 11, 7);
const base = (over = {}) => ({
  weekStart: LIVE,
  volumeSignal: 1,
  adjustments: { calories: { change: -150 } },
  dietBreakSuggested: false,
  deloadSuggested: false,
  autoApplyHoldActive: false,
  ...over,
});
const ctx = (over = {}) => ({ autonomy: 'collaborative', nextTrainingWeekId: 'w2', nextWeekIsDeload: false, liveWeekStartMs: LIVE, ...over });

describe('pendingApplyKeys: what one Apply tap applies', () => {
  test('training then calories, in the old walk order', () => {
    expect(pendingApplyKeys(base(), ctx())).toEqual(['training', 'calories']);
  });

  test('Coached and Collaborative give the same list (Coached no longer means without a tap)', () => {
    expect(pendingApplyKeys(base(), ctx({ autonomy: 'coached' }))).toEqual(pendingApplyKeys(base(), ctx()));
  });

  test('an open safety hold gives no combined Apply at all (D16 confirm-first)', () => {
    expect(pendingApplyKeys(base({ autoApplyHoldActive: true }), ctx())).toEqual([]);
    expect(pendingApplyKeys(base({ autoApplyHoldActive: true, dietBreakSuggested: true }), ctx({ autonomy: 'coached' }))).toEqual([]);
  });

  test('Manual mode gives none', () => {
    expect(pendingApplyKeys(base(), ctx({ autonomy: 'manual' }))).toEqual([]);
  });

  test('an older decision is never walked into today', () => {
    expect(pendingApplyKeys(base({ weekStart: LIVE - 8 * 86400000 }), ctx())).toEqual([]);
    expect(pendingApplyKeys(base({ weekStart: LIVE - 7 * 86400000 }), ctx())).toEqual(['training', 'calories']);
  });

  test('a deload is alone and first', () => {
    expect(pendingApplyKeys(base({ deloadSuggested: true, dietBreakSuggested: true }), ctx())).toEqual(['deload']);
    expect(pendingApplyKeys(base({ deloadSuggested: true }), ctx({ nextTrainingWeekId: null }))).toEqual([]);
  });

  test('the training push never runs behind a deload row; a reduction still can', () => {
    expect(pendingApplyKeys(base(), ctx({ nextWeekIsDeload: true }))).toEqual(['calories']);
    expect(pendingApplyKeys(base({ volumeSignal: -1 }), ctx({ nextWeekIsDeload: true }))).toEqual(['training', 'calories']);
  });

  test('no change, no row; applied rows are not applied again; a diet break comes last', () => {
    expect(pendingApplyKeys(base({ volumeSignal: 0, adjustments: { calories: { change: 0 } } }), ctx())).toEqual([]);
    expect(pendingApplyKeys(base({ appliedAdjustments: { training: {} }, dietBreakSuggested: true }), ctx()))
      .toEqual(['calories', 'dietBreak']);
    expect(pendingApplyKeys(base({ adjustments: { calories: { change: -150, applied: true } } }), ctx())).toEqual(['training']);
  });

  test('nothing without an output', () => {
    expect(pendingApplyKeys(null, ctx())).toEqual([]);
  });
});
