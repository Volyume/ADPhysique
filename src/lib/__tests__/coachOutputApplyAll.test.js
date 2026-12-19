/**
 * Owner order 19 Dec 2026: re-pointed, the Apply and Keep as is buttons are drawn by AdjustmentActions under the panel (same handlers, states and labels).
 *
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
import { pendingApplyKeys, combinedApplyRow, trainingOffersApply, caloriesOfferApply, dietBreakOffersApply } from '../coachOutput/applyAll';
import { selectCoachOutputZones } from '../coachOutputZones';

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

// Review of e7a764e71 (reviewer-opus-1, 11 Dec): a declined change was
// applied by the combined Apply, and a pending change could be left with no
// Apply anywhere when the hero card's own change was not pending.
describe('the combined Apply never applies a refused change', () => {
  test('calories declined ("Keep as is") leave only training', () => {
    const out = base({ declinedAdjustments: { calories: { declinedAtMs: 1 } } });
    expect(pendingApplyKeys(out, ctx())).toEqual(['training']);
  });
  test('the only pending change declined gives no combined Apply', () => {
    const out = base({ volumeSignal: 0, declinedAdjustments: { calories: { declinedAtMs: 1 } } });
    expect(pendingApplyKeys(out, ctx())).toEqual([]);
  });
});

describe('combinedApplyRow: a pending change always has an Apply', () => {
  const rowFor = (out, c) => combinedApplyRow(pendingApplyKeys(out, c), selectCoachOutputZones(out).heroKind);
  test('case A: no hero change (hold domain), calories pending: the calorie row carries it', () => {
    const out = base({ volumeSignal: 0, primary: { domain: 'hold' } });
    expect(rowFor(out, ctx())).toBe('calories');
  });
  test('case B: training hero with no next week, calories pending: the calorie row carries it', () => {
    const out = base({ primary: { domain: 'training' } });
    expect(rowFor(out, ctx({ nextTrainingWeekId: null }))).toBe('calories');
  });
  test('nutrition hero with no calorie change, training pending: the training card carries it', () => {
    const out = base({ primary: { domain: 'calories' }, adjustments: { calories: { change: 0 } } });
    expect(rowFor(out, ctx())).toBe('training');
  });
  test('the hero carries it when its own change is pending', () => {
    expect(combinedApplyRow(['training', 'calories'], 'nutrition')).toBe('calories');
    expect(combinedApplyRow(['deload'], 'training')).toBe('training');
  });
  test('nothing pending: no row', () => {
    expect(combinedApplyRow([], 'training')).toBe(null);
  });
});

// Second review of 44156d0ed (reviewer-opus-1, 11 Dec): the combined keys and
// each card's button were decided by different rules, so the row chosen for
// the combined Apply could draw no button while every other row was stripped.
// The keys now read the cards' own offer functions.
describe('the combined Apply only carries what a card offers, and every offer', () => {
  const rowFor = (out, c) => combinedApplyRow(pendingApplyKeys(out, c), selectCoachOutputZones(out).heroKind);
  test('new-planner +1 climb (card shows no Apply) beside a calorie change: the calorie row carries it', () => {
    const out = base({ primary: { domain: 'training' } });
    const offers = {
      training: trainingOffersApply({ checkin: { showApply: false }, canApply: true, signal: 1 }),
      calories: caloriesOfferApply({ calories: out.adjustments.calories }),
    };
    expect(pendingApplyKeys(out, ctx({ offers }))).toEqual(['calories']);
    expect(rowFor(out, ctx({ offers }))).toBe('calories');
  });
  test('calories held at the floor, training pending: the training card carries it', () => {
    const out = base({ primary: { domain: 'calories' } });
    const offers = {
      training: trainingOffersApply({ canApply: true, signal: 1 }),
      calories: caloriesOfferApply({ calories: out.adjustments.calories, hold: true }),
    };
    expect(pendingApplyKeys(out, ctx({ offers }))).toEqual(['training']);
    expect(rowFor(out, ctx({ offers }))).toBe('training');
  });
  test('a new-planner hold the card offers (signal 0, showApply) is in the combined Apply', () => {
    const out = base({ volumeSignal: 0 });
    const offers = {
      training: trainingOffersApply({ checkin: { showApply: true }, canApply: true, signal: 0 }),
      calories: true,
    };
    expect(pendingApplyKeys(out, ctx({ offers }))).toEqual(['training', 'calories']);
  });
  test('a diet break notice without the changed-preview allowance takes it out', () => {
    const out = base({ volumeSignal: 0, adjustments: { calories: { change: 0 } }, dietBreakSuggested: true });
    const offers = { dietBreak: dietBreakOffersApply({ notice: 'Already at maintenance' }) };
    expect(pendingApplyKeys(out, ctx({ offers }))).toEqual([]);
    expect(pendingApplyKeys(out, ctx({ offers: { dietBreak: dietBreakOffersApply({ notice: 'x', allowApplyWithNotice: true }) } }))).toEqual(['dietBreak']);
  });
  test('calorie offer: declined, applied and zero change draw no Apply', () => {
    expect(caloriesOfferApply({ calories: { change: -150 }, declined: true })).toBe(false);
    expect(caloriesOfferApply({ calories: { change: -150, applied: true } })).toBe(false);
    expect(caloriesOfferApply({ calories: { change: 0 } })).toBe(false);
  });
});

// LOC-1218 review (F-071): every change the screen calls waiting can be
// turned down, and "waiting" is the screen's own offer (offeredChangeKeys).
describe('F-071: what the screen offers is what is waiting, and every offer can be turned down', () => {
  const { offeredChangeKeys, decisionChangeState } = require('../coachOutput/applyAll');
  test('under a safety hold the rows still offer their own Apply, so those changes are waiting', () => {
    const out = base({ autoApplyHoldActive: true });
    const offers = { training: true, calories: true };
    expect(pendingApplyKeys(out, ctx({ offers }))).toEqual([]);
    expect(offeredChangeKeys(out, ctx({ offers }))).toEqual(['training', 'calories']);
  });
  test('a declined training change or diet break draws no Apply and is not offered', () => {
    expect(trainingOffersApply({ canApply: true, signal: 1, declined: true })).toBe(false);
    expect(trainingOffersApply({ checkin: { showApply: true }, canApply: true, declined: true })).toBe(false);
    expect(dietBreakOffersApply({ declined: true })).toBe(false);
    const out = base({ declinedAdjustments: { training: {} } });
    expect(offeredChangeKeys(out, ctx({ offers: { training: true, calories: true } }))).toEqual(['calories']);
    expect(decisionChangeState(out, { liveWeekStartMs: LIVE, offered: ['calories'] }).declined).toEqual(['training']);
  });
  test('the screen draws "Keep as is" beside the training, recovery week and diet break Apply', () => {
    const SCREEN = require('fs').readFileSync(require('path').resolve(__dirname, '../../screens/CoachOutputScreen.js'), 'utf8');
    expect(SCREEN).toMatch(/onDecline: applyable \? onDecline : undefined,/);
    expect(SCREEN).toMatch(/onDecline: canApply && !deloadApplied && !deloadDeclined \? onDeclineDeload : undefined,/);
    expect(SCREEN).toMatch(/accessibilityLabel="Keep as is, do not set maintenance calories"/);
    expect(SCREEN).toMatch(/onDecline=\{rowDecline\('training', 'training'\)\}/);
    expect(SCREEN).toMatch(/onDeclineDeload=\{rowDecline\('deload', 'training'\)\}/);
    expect(SCREEN).toMatch(/onDecline=\{rowDecline\('dietBreak', 'dietBreak'\)\}/);
    // Beside the combined Apply, "Keep as is" turns down everything it would apply.
    expect(SCREEN).toMatch(/kind === heroApplyKind \? \(\) => handleDecline\(applyAllKeys\) : undefined/);
    // The screen saves its offer record for the home line and the badge.
    expect(SCREEN).toMatch(/AsyncStorage\.setItem\(COACH_OFFERED_APPLY_KEY_FOR\(user\.id\), record\)/);
  });
});
