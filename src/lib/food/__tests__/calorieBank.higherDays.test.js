/**
 * calorieBank.higherDays.test.js, the several-days planner behind "Training
 * days" (D252, 2026-12-23).
 *
 * What this pins, and why: training days are the SAME redistribution as the
 * single bigger day, for a set of days the person names. So every promise the
 * single-day plan makes must hold for every week this can produce:
 *   - the deltas sum to exactly zero (the weekly total is unchanged);
 *   - no day falls below the floor, and an already-unsafe week is refused;
 *   - no named day rises above the band max or by more than the hard ceiling;
 *   - no giving day drops by more than a named day may rise;
 *   - one named day gives exactly what planCalorieBank gives.
 * These run against the real functions over a sweep of weeks, floors and
 * requests, written to fail if any bound is loosened.
 */
import {
  planCalorieBank, planHigherDays, maxApplicableHigherDaysBumpKcal, deltaSum,
  MAX_BANK_DELTA_KCAL, MIN_BANK_DELTA_KCAL, bankPurpose, bankHigherDays,
  trainingHeadline, listDayLabels, TRAINING_RULES, withEarlierDaysKept, bankedDeltaForDay,
} from '../calorieBank';
import { dayTypeLabel } from '../effectiveTargets';
import { bankedDayLine } from '../planDayBank';

const week = (n, kcal) => {
  const m = {};
  for (let i = 0; i < n; i += 1) m[`2026-12-${String(21 + i).padStart(2, '0')}`] = kcal;
  return m;
};
const keysOf = (m) => Object.keys(m);

describe('planHigherDays', () => {
  it('raises each named day by the same amount and holds the weekly total', () => {
    const base = week(7, 2500);
    const k = keysOf(base);
    const r = planHigherDays({
      perDayBaseKcal: base, bigDayKeys: [k[0], k[2], k[4]], requestedBumpKcal: 150, floorKcal: 1500, bandMaxKcal: 2750,
    });
    expect(r.ok).toBe(true);
    expect(r.appliedBumpKcal).toBe(150);
    expect([k[0], k[2], k[4]].map((d) => r.perDayDeltaKcal[d])).toEqual([150, 150, 150]);
    expect(deltaSum(r.perDayDeltaKcal)).toBe(0);
    // 450 across four rest days: 113, 113, 112, 112.
    expect([k[1], k[3], k[5], k[6]].map((d) => r.perDayDeltaKcal[d])).toEqual([-113, -113, -112, -112]);
  });

  it('with one named day gives exactly the single-day plan', () => {
    for (const n of [2, 3, 5, 7]) {
      for (const kcal of [1600, 2000, 2500, 3400]) {
        for (const req of [50, 150, 300, 500, 900]) {
          for (const floor of [1200, 1500, 1900]) {
            const base = week(n, kcal);
            const k = keysOf(base);
            const args = { perDayBaseKcal: base, requestedBumpKcal: req, floorKcal: floor, bandMaxKcal: Math.round(kcal * 1.1) };
            const one = planCalorieBank({ ...args, bigDayKey: k[0] });
            const many = planHigherDays({ ...args, bigDayKeys: [k[0]] });
            expect(many.ok).toBe(one.ok);
            expect(many.appliedBumpKcal).toBe(one.appliedBumpKcal);
            expect(many.perDayDeltaKcal).toEqual(one.perDayDeltaKcal);
          }
        }
      }
    }
  });

  it('never breaks a bound, across a sweep of weeks', () => {
    let planned = 0;
    for (let n = 2; n <= 7; n += 1) {
      for (const kcal of [1250, 1550, 1700, 2100, 2500, 3100, 4000]) {
        for (const floor of [1200, 1500, 1850]) {
          for (const req of [50, 100, 150, 250, 500, 2000]) {
            for (let picked = 1; picked <= n; picked += 1) {
              const base = week(n, kcal);
              const k = keysOf(base);
              const big = k.filter((_, i) => i % Math.ceil(n / picked) === 0).slice(0, picked);
              const bandMax = Math.round(kcal * 1.1);
              const r = planHigherDays({
                perDayBaseKcal: base, bigDayKeys: big, requestedBumpKcal: req, floorKcal: floor, bandMaxKcal: bandMax,
              });
              const cap = maxApplicableHigherDaysBumpKcal({
                perDayBaseKcal: base, bigDayKeys: big, floorKcal: floor, bandMaxKcal: bandMax,
              });
              if (!r.ok) {
                expect(r.perDayDeltaKcal).toEqual({});
                expect(r.appliedBumpKcal).toBe(0);
                if (kcal < floor) expect(['floor', 'no_rest_day']).toContain(r.reason);
                continue;
              }
              planned += 1;
              expect(kcal).toBeGreaterThanOrEqual(floor);
              expect(big.length).toBeLessThan(n);
              expect(deltaSum(r.perDayDeltaKcal)).toBe(0);
              expect(r.appliedBumpKcal).toBeGreaterThanOrEqual(MIN_BANK_DELTA_KCAL);
              expect(r.appliedBumpKcal).toBeLessThanOrEqual(Math.min(req, MAX_BANK_DELTA_KCAL, cap));
              for (const d of k) {
                const day = kcal + r.perDayDeltaKcal[d];
                expect(day).toBeGreaterThanOrEqual(floor);
                expect(day).toBeLessThanOrEqual(bandMax);
                if (big.includes(d)) expect(r.perDayDeltaKcal[d]).toBe(r.appliedBumpKcal);
                else {
                  expect(r.perDayDeltaKcal[d]).toBeLessThan(0);
                  // A giving day never drops further than a named day may rise.
                  expect(-r.perDayDeltaKcal[d]).toBeLessThanOrEqual(bandMax - kcal);
                }
              }
            }
          }
        }
      }
    }
    expect(planned).toBeGreaterThan(200);
  });

  it('refuses a week with no day left to give', () => {
    const base = week(3, 2500);
    const r = planHigherDays({
      perDayBaseKcal: base, bigDayKeys: keysOf(base), requestedBumpKcal: 150, floorKcal: 1500, bandMaxKcal: 2750,
    });
    expect(r).toEqual({ ok: false, reason: 'no_rest_day', appliedBumpKcal: 0, perDayDeltaKcal: {} });
  });

  it('refuses when the rest days sit too close to the floor', () => {
    const base = week(4, 1520);
    const k = keysOf(base);
    const r = planHigherDays({
      perDayBaseKcal: base, bigDayKeys: [k[0], k[1]], requestedBumpKcal: 150, floorKcal: 1500, bandMaxKcal: 1672,
    });
    expect(r.ok).toBe(false);
    expect(r.reason).toBe('floor');
  });

  it('lowers the amount when many training days lean on few rest days', () => {
    const base = week(7, 2000);
    const k = keysOf(base);
    // Six training days, one rest day. The rest day may give 200 (the band,
    // mirrored), so each training day can rise by 33: under the minimum.
    const six = planHigherDays({
      perDayBaseKcal: base, bigDayKeys: k.slice(0, 6), requestedBumpKcal: 150, floorKcal: 1500, bandMaxKcal: 2200,
    });
    expect(six.ok).toBe(false);
    expect(six.reason).toBe('too_small');
    // Four training days, three rest days: 600 to give, 150 each.
    const four = planHigherDays({
      perDayBaseKcal: base, bigDayKeys: k.slice(0, 4), requestedBumpKcal: 400, floorKcal: 1500, bandMaxKcal: 2200,
    });
    expect(four.ok).toBe(true);
    expect(four.appliedBumpKcal).toBe(150);
    expect(Math.min(...Object.values(four.perDayDeltaKcal))).toBe(-200);
  });

  it('refuses bad input and writes nothing', () => {
    const base = week(3, 2500);
    const k = keysOf(base);
    const ok = { perDayBaseKcal: base, bigDayKeys: [k[0]], requestedBumpKcal: 150, floorKcal: 1500, bandMaxKcal: 2750 };
    expect(planHigherDays({ ...ok, bigDayKeys: [] }).reason).toBe('invalid_input');
    expect(planHigherDays({ ...ok, bigDayKeys: ['2027-01-01'] }).reason).toBe('invalid_input');
    expect(planHigherDays({ ...ok, floorKcal: undefined }).reason).toBe('invalid_input');
    expect(planHigherDays({ ...ok, requestedBumpKcal: 0 }).reason).toBe('too_small');
    expect(planHigherDays({ ...ok, requestedBumpKcal: 20 }).reason).toBe('too_small');
    expect(planHigherDays().ok).toBe(false);
    // A day named twice counts once.
    expect(planHigherDays({ ...ok, bigDayKeys: [k[0], k[0]] }).perDayDeltaKcal[k[0]]).toBe(150);
  });
});

describe('what a stored plan is for', () => {
  it('reads an older single-day plan as a bigger day', () => {
    const old = { bigDayKey: '2026-12-26', perDayDeltaKcal: { '2026-12-26': 300, '2026-12-27': -300 } };
    expect(bankPurpose(old)).toBe('bigger');
    expect(bankHigherDays(old)).toEqual(['2026-12-26']);
    expect(bankPurpose(null)).toBe('bigger');
    expect(bankHigherDays(null)).toEqual([]);
  });

  it('reads a training plan and its days, earliest first', () => {
    const plan = {
      purpose: 'training', bigDayKey: '2026-12-23', bigDayKeys: ['2026-12-25', '2026-12-23'],
      perDayDeltaKcal: { '2026-12-23': 150, '2026-12-24': -150, '2026-12-25': 150, '2026-12-26': -150 },
    };
    expect(bankPurpose(plan)).toBe('training');
    expect(bankHigherDays(plan)).toEqual(['2026-12-23', '2026-12-25']);
  });
});

describe('planning again part-way through a week', () => {
  const monday = {
    weekStartKey: '2026-12-21', purpose: 'training', bigDayKey: '2026-12-21', bigDayKeys: ['2026-12-21', '2026-12-23', '2026-12-25'],
    perDayDeltaKcal: {
      '2026-12-21': 150, '2026-12-22': -113, '2026-12-23': 150, '2026-12-24': -113, '2026-12-25': 150, '2026-12-26': -112, '2026-12-27': -112,
    },
  };
  const thursday = {
    weekStartKey: '2026-12-21', purpose: 'training', bigDayKey: '2026-12-26', bigDayKeys: ['2026-12-26'],
    perDayDeltaKcal: { '2026-12-24': -50, '2026-12-25': -50, '2026-12-26': 150, '2026-12-27': -50 },
  };

  it('keeps the days already gone and leaves today onwards exactly as planned', () => {
    const stored = withEarlierDaysKept(thursday, monday, '2026-12-24');
    expect(bankedDeltaForDay(stored, '2026-12-21')).toBe(150);
    expect(bankedDeltaForDay(stored, '2026-12-22')).toBe(-113);
    expect(bankedDeltaForDay(stored, '2026-12-23')).toBe(150);
    ['2026-12-24', '2026-12-25', '2026-12-26', '2026-12-27'].forEach((d) => {
      expect(bankedDeltaForDay(stored, d)).toBe(thursday.perDayDeltaKcal[d]);
    });
    // The training days gone still read as training days; Friday no longer is one.
    expect(bankHigherDays(stored)).toEqual(['2026-12-21', '2026-12-23', '2026-12-26']);
    // The new plan itself is not changed.
    expect(Object.keys(thursday.perDayDeltaKcal)).toHaveLength(4);
  });

  it('keeps nothing from another week, and nothing when there was no plan', () => {
    expect(withEarlierDaysKept(thursday, { ...monday, weekStartKey: '2026-12-14' }, '2026-12-24')).toBe(thursday);
    expect(withEarlierDaysKept(thursday, null, '2026-12-24')).toBe(thursday);
    expect(withEarlierDaysKept(thursday, monday, '2026-12-21')).toBe(thursday);
  });

  it('keeps a bigger day already eaten when the rest of the week becomes training days', () => {
    const bigger = { weekStartKey: '2026-12-21', bigDayKey: '2026-12-22', perDayDeltaKcal: { '2026-12-21': -50, '2026-12-22': 300, '2026-12-23': -50 } };
    const stored = withEarlierDaysKept(thursday, bigger, '2026-12-24');
    expect(bankedDeltaForDay(stored, '2026-12-22')).toBe(300);
    expect(bankedDeltaForDay(stored, '2026-12-23')).toBe(-50);
    expect(bankedDeltaForDay(stored, '2026-12-26')).toBe(150);
  });
});

describe('the words', () => {
  it('names a training day and a rest day only for a training plan', () => {
    expect(dayTypeLabel({ bankedDelta: 150, purpose: 'training' })).toBe('Higher-calorie day');
    expect(dayTypeLabel({ bankedDelta: -113, purpose: 'training' })).toBe('Lower-calorie day');
    expect(dayTypeLabel({ bankedDelta: 150 })).toBe('Higher-calorie day');
    expect(dayTypeLabel({ bankedDelta: -113, purpose: 'bigger' })).toBe('Lower-calorie day');
    expect(dayTypeLabel({ bankedDelta: 0, purpose: 'training' })).toBeNull();
    expect(bankedDayLine({ bankedDelta: -113, purpose: 'training', change: { adjustmentKcalApplied: -113 } }))
      .toBe('Lower-calorie day. These portions are sized for it.');
  });

  it('gives the receipt in actual values', () => {
    expect(listDayLabels(['Monday'])).toBe('Monday');
    expect(listDayLabels(['Monday', 'Friday'])).toBe('Monday and Friday');
    expect(trainingHeadline({ deltaKcal: 150, dayLabels: ['Monday', 'Wednesday', 'Friday'], restDays: 4 }))
      .toBe('You have added 150 calories to Monday, Wednesday and Friday. Your weekly total has not changed. It comes from your 4 other days.');
    expect(trainingHeadline({ deltaKcal: 150, dayLabels: ['Saturday'], restDays: 1 }))
      .toBe('You have added 150 calories to Saturday. Your weekly total has not changed. It comes from your other day.');
    expect(trainingHeadline({ deltaKcal: 0, dayLabels: ['Monday'] })).toBeNull();
  });

  it('keeps the safe minimum first and uses no em dash', () => {
    expect(TRAINING_RULES[0]).toBe('Your safe minimum still applies on every day.');
    TRAINING_RULES.forEach((l) => expect(l).not.toMatch(/\u2014/));
  });
});
