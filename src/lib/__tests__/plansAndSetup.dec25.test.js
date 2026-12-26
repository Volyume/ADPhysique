/**
 * Rival shortfalls closed on 25 December 2026 in the plan builder, library, picker, sign-in messages, diet break
 * and set-up screens: the pure rules behind each, with the real engine for the diet break.
 */
import { runWeeklyCoach } from '../weeklyCoach';
import {
  dietBreakRecord, dietBreakReceipt, computeDietBreakReturnTargets, DIET_BREAK_RETURN_QUESTION, DIET_BREAK_UNREAD,
} from '../dietBreak';
import { ownKitCategories, fitsOwnKit } from '../exercisePickerSections';
import { NO_FILTERS, matchesPlanFilters, filterToDrop, planSuitsParts, dayOptions } from '../planLibraryFilters';
import { buildBuilderDraft, parseBuilderDraft } from '../planBuilderDraft';
import { knownSetupAnswers, RECENT_WEIGHT_MS } from '../knownSetupAnswers';
import { missingAfterRestore, withRestoreDetail, DEVICE_ONLY_LINE } from '../restoreMessages';

jest.mock('@react-native-async-storage/async-storage', () => {
  const held = {};
  return {
    getItem: jest.fn(async (k) => held[k] ?? null),
    setItem: jest.fn(async (k, v) => { held[k] = v; }),
    removeItem: jest.fn(async (k) => { delete held[k]; }),
  };
});

const DAY = 86400000;
const NOW = Date.parse('2026-12-25T12:00:00Z');

describe('diet break with a length', () => {
  const output = (receipt, extra = {}) => ({ appliedAdjustments: { dietBreak: receipt }, ...extra });
  const receipt = (daysAgo, weeks = 1) => ({ appliedAt: NOW - daysAgo * DAY, newKcal: 2700, ...dietBreakReceipt(weeks, 2400, 2700) });

  test('the length and the raise are recorded; an unknown length is one week', () => {
    expect(dietBreakReceipt(2, 2400, 2700)).toEqual({ weeks: 2, raiseKcal: 300 });
    expect(dietBreakReceipt(9, 2400, 2700).weeks).toBe(1);
  });

  test('a break without a length is not read, and behaves as it did', () => {
    expect(dietBreakRecord([output({ appliedAt: NOW - 30 * DAY, newKcal: 2700 })])).toBeNull();
  });

  const breakAt = (daysAgo) => NOW - daysAgo * DAY;
  const yes = (daysAgo, ofDaysAgo) => ({ appliedAdjustments: { dietBreakReturn: { appliedAt: NOW - daysAgo * DAY, breakAt: breakAt(ofDaysAgo) } } });
  const no = (daysAgo, ofDaysAgo, extra = {}) => ({ declinedAdjustments: { dietBreakReturn: { declinedAt: NOW - daysAgo * DAY, breakAt: breakAt(ofDaysAgo), ...extra } } });

  test('only a target below the break level ends it unanswered; a newer cut at another target does too', () => {
    const list = [output(receipt(8))];
    expect(dietBreakRecord(list, { currentCalTarget: 2700 })).toMatchObject({ weeks: 1, raiseKcal: 300, resolvedAtMs: null, canReturn: true });
    expect(dietBreakRecord(list, { currentCalTarget: 2500 })).toBeNull();
    expect(dietBreakRecord(list, { currentCalTarget: 2600, goalStartDate: new Date(NOW - DAY).toISOString() })).toBeNull();
    // Set higher by hand: the break stands, but there is nothing of ours to take back off.
    expect(dietBreakRecord(list, { currentCalTarget: 2900 })).toMatchObject({ canReturn: false, resolvedAtMs: null });
  });

  test('an increase accepted mid-break keeps the break, and going back keeps that increase', () => {
    const list = [output(receipt(3)), { appliedAdjustments: { calories: { appliedAt: NOW - DAY, newKcal: 2825 } } }];
    const record = dietBreakRecord(list, { currentCalTarget: 2825 });
    expect(record).toMatchObject({ levelKcal: 2825, canReturn: true });
    expect(cut(run({ currentCalTarget: 2825, dietBreak: record }))).toBe(false);
    const back = computeDietBreakReturnTargets({ targetKcal: 2825, proteinG: 170, carbsG: 330, fatG: 80 }, record.raiseKcal, 'male', 85);
    expect(back.newKcal).toBe(2525); // the 2400 before the break, plus the 125 accepted since
  });

  test('an answer names its break, so a clock moved back cannot unanswer it', () => {
    // The answer is dated before the break itself began.
    const record = dietBreakRecord([output(receipt(10)), yes(20, 10)], { currentCalTarget: 2400 });
    expect(record.resolvedAtMs).toBe(NOW - 20 * DAY);
    expect(dietBreakRecord([output(receipt(10)), yes(1, 99)], { currentCalTarget: 2700 }).resolvedAtMs).toBeNull();
  });

  function trend(kg = 85) {
    return Array.from({ length: 35 }, (_, i) => ({ loggedAt: NOW - (34 - i) * DAY, weightKg: kg }));
  }
  const run = (over = {}) => runWeeklyCoach({
    checkin: {
      weekStart: NOW - 7 * DAY, energyScore: 3, sorenessScore: 3, stressScore: 3, sleepHours: 7, calsAdherence: 'hit',
      stepsAdherence: 'hit', trainingPerformance: 'hit', jointPain: false, soreMuscles: null, notes: null,
    },
    morningWeights: trend(), sessionsCompleted: 4, sessionsPlanned: 4, prsThisWeek: 0, goalPhase: 'mild_cut',
    trainingGoal: 'build_muscle', weeksInPhase: 6, consecutiveOffTargetWeeks: 3, consecutivePoorRecoveryWeeks: 0,
    lastCalAdjustmentDirection: null, lastCalAdjustmentWeeksAgo: 99, currentCalTarget: 2700, currentStepsTarget: 8000,
    bodyweightKg: 85, units: 'kg', nowMs: NOW,
    userProfile: { sex: 'male', age: 30, heightCm: 180, weightKg: 85 }, ageYears: 30, heightCm: 180, sex: 'male',
    ...over,
  });
  const at = (daysAgo, weeks = 1) => dietBreakRecord([output(receipt(daysAgo, weeks))], { currentCalTarget: 2700 });
  const cut = (o) => o.adjustments?.calories?.change < 0;

  test('the fixture would cut without a break, so holding it means something', () => {
    expect(cut(run())).toBe(true);
    expect(run().dietBreakReturn).toBeUndefined();
  });

  test('running: no reduction and no question; finished: the question, and still no change until yes', () => {
    const running = run({ dietBreak: at(2) });
    expect(cut(running)).toBe(false);
    expect(running.dietBreakReturn).toBeUndefined();
    expect(running.heldDecisions.some((d) => d.code === 'diet_break')).toBe(true);

    const due = run({ dietBreak: at(7) });
    expect(due.dietBreakReturn).toMatchObject({ weeks: 1, raiseKcal: 300 });
    expect(due.adjustments?.calories?.change ?? 0).toBe(0);
    expect(run({ dietBreak: at(7, 2) }).dietBreakReturn).toBeUndefined();
    expect(DIET_BREAK_RETURN_QUESTION).toBe('Your break has finished. Go back to your plan?');
  });

  test('a safety hold offers no return and no cut', () => {
    for (const hold of [{ calmMode: true }, { scoffPositive: true }, { ageYears: 16 }]) {
      const o = run({ dietBreak: at(10), ...hold });
      expect(o.dietBreakReturn).toBeUndefined();
      expect(cut(o)).toBe(false);
    }
  });

  test('no return while intake is at the energy floor, after illness, or in pregnancy', () => {
    const due = { dietBreak: at(10) };
    expect(run(due).dietBreakReturn).toBeDefined();
    expect(run({ ...due, recentIntakeAvgKcal: 900, recentIntakeDaysLogged: 7 }).dietBreakReturn).toBeUndefined();
    const ill = run(due.dietBreak && { ...due, checkin: { weekStart: NOW - 7 * DAY, energyScore: 3, sorenessScore: 3, stressScore: 3, sleepHours: 7, calsAdherence: 'hit', stepsAdherence: 'hit', trainingPerformance: 'hit', notes: 'I have been ill with flu' } });
    expect(ill.dietBreakReturn).toBeUndefined();
    expect(run({ ...due, pregnancy: 'pregnant' }).dietBreakReturn).toBeUndefined();
  });

  test('the first "stay" settles a week and is asked once more; the second ends it, with its own settle week', () => {
    const first = (daysAgo) => dietBreakRecord([output(receipt(30)), no(daysAgo, 30)], { currentCalTarget: 2700 });
    for (const daysAgo of [0, 7]) {
      const o = run({ dietBreak: first(daysAgo) });
      expect(cut(o)).toBe(false);
      expect(o.dietBreakReturn).toBeUndefined();
    }
    const asked = run({ dietBreak: first(8) });
    expect(asked.dietBreakReturn).toBeDefined();
    expect(cut(asked)).toBe(false);
    const twice = (daysAgo) => dietBreakRecord([output(receipt(30)), no(daysAgo + 8, 30), no(daysAgo, 30)], { currentCalTarget: 2700 });
    expect(cut(run({ dietBreak: twice(1) }))).toBe(false);
    const after = run({ dietBreak: twice(8) });
    expect(after.dietBreakReturn).toBeUndefined();
    expect(cut(after)).toBe(true);
    expect(dietBreakRecord([output(receipt(30)), no(1, 30, { ended: true })]).resolvedAtMs).toBe(NOW - DAY);
  });

  test('no return with joint pain, poor recovery, or weight already falling faster than the goal rate', () => {
    const due = { dietBreak: at(10) };
    const base = run(due);
    expect(base.dietBreakReturn).toBeDefined();
    const checkin = (over) => ({
      weekStart: NOW - 7 * DAY, energyScore: 3, sorenessScore: 3, stressScore: 3, sleepHours: 7, calsAdherence: 'hit',
      stepsAdherence: 'hit', trainingPerformance: 'hit', jointPain: false, notes: null, ...over,
    });
    for (const over of [{ jointPain: true }, { energyScore: 1 }, { sorenessScore: 5 }]) {
      const o = run({ ...due, checkin: checkin(over) });
      expect(o.dietBreakReturn).toBeUndefined();
      expect(cut(o)).toBe(false);
    }
    // 0.05 kg a day is about 0.4% a week against a goal of 0.375% and its band; 0.2 kg a day is far past it.
    const falling = (kgPerDay) => Array.from({ length: 35 }, (_, i) => ({ loggedAt: NOW - (34 - i) * DAY, weightKg: 85 + (34 - i) * kgPerDay }));
    expect(run({ ...due, morningWeights: falling(0.2), consecutiveOffTargetWeeks: 0 }).dietBreakReturn).toBeUndefined();
    const recent = Array.from({ length: 35 }, (_, i) => ({ loggedAt: NOW - (34 - i) * DAY, weightKg: i < 28 ? 85 : 85 - (i - 27) * 0.2 }));
    expect(run({ ...due, morningWeights: recent, consecutiveOffTargetWeeks: 0 }).dietBreakReturn).toBeUndefined();
  });

  test('a history that could not be read holds cuts', () => {
    const o = run({ dietBreak: DIET_BREAK_UNREAD });
    expect(cut(o)).toBe(false);
    expect(o.dietBreakReturn).toBeUndefined();
    expect(o.heldDecisions.some((d) => d.code === 'diet_break_unread')).toBe(true);
  });

  // This runs today's engine with no break and with a pre-length break: it proves the two agree, not that today's engine
  // matches the one before the change. That was checked once by hand on 25 Dec 2026 (12,000 cases against the committed
  // engine, 0 differences).
  test('no break and a break started before breaks had a length give the same output as each other', () => {
    const old = dietBreakRecord([output({ appliedAt: NOW - 5 * DAY, newKcal: 2700 })], { currentCalTarget: 2700 });
    expect(old).toBeNull();
    const strip = (o) => JSON.stringify({ ...o, generatedAt: null });
    expect(strip(run({ dietBreak: old }))).toBe(strip(run()));
  });

  test('once answered the coach runs as normal and does not suggest another break for eight weeks', () => {
    const answered = dietBreakRecord([output(receipt(10)), yes(9, 10)]);
    const o = run({ dietBreak: answered, goalStartDate: new Date(NOW - 100 * DAY).toISOString() });
    expect(o.dietBreakReturn).toBeUndefined();
    expect(o.dietBreakSuggested).toBeFalsy();
  });

  test('the week after going back settles: no cut to day 7, raises pass, day 8 is normal', () => {
    const back = (daysAgo) => dietBreakRecord([output(receipt(daysAgo + 10)), yes(daysAgo, daysAgo + 10)]);
    const at2400 = (daysAgo, over = {}) => run({ currentCalTarget: 2400, dietBreak: back(daysAgo), ...over });
    for (const daysAgo of [0, 7]) {
      const o = at2400(daysAgo);
      expect(cut(o)).toBe(false);
      expect(o.heldDecisions.some((d) => d.code === 'diet_break_return')).toBe(true);
    }
    expect(cut(at2400(8))).toBe(true);
    // Losing far too fast: the increase is offered on the day of the return as on any other.
    const fast = { morningWeights: Array.from({ length: 35 }, (_, i) => ({ loggedAt: NOW - (34 - i) * DAY, weightKg: 90 - i * 0.2 })) };
    expect(at2400(0, fast).adjustments.calories.change).toBeGreaterThan(0);
  });

  test('going back takes the break calories off again', () => {
    const r = computeDietBreakReturnTargets({ targetKcal: 2700, proteinG: 170, carbsG: 300, fatG: 80 }, 300, 'male', 85);
    expect(r.newKcal).toBe(2400);
    expect(computeDietBreakReturnTargets({ targetKcal: 2700 }, 0, 'male')).toBeNull();
  });
});

describe('the picker and the person\'s own equipment', () => {
  test('nothing saved, or a full gym, filters nothing', () => {
    expect(ownKitCategories(null)).toBeNull();
    expect(ownKitCategories({})).toBeNull();
    expect(ownKitCategories({ equipment: 'full_gym' })).toBeNull();
  });
  test('ticked items decide; bodyweight and own exercises always fit', () => {
    const kit = ownKitCategories({ equipment: 'dumbbells_only', equipmentItems: ['dumbbells'] });
    expect(fitsOwnKit({ equipmentCategory: 'dumbbell' }, kit)).toBe(true);
    expect(fitsOwnKit({ equipmentCategory: 'bodyweight' }, kit)).toBe(true);
    expect(fitsOwnKit({ equipmentCategory: 'barbell' }, kit)).toBe(false);
    expect(fitsOwnKit({ equipmentCategory: 'barbell', isCustom: true }, kit)).toBe(true);
    expect([...ownKitCategories({ equipment: 'bodyweight' })]).toEqual(['bodyweight']);
    // Every item ticked hides nothing; kit the question never asks about is never hidden.
    expect(ownKitCategories({ equipmentItems: ['barbell', 'dumbbells', 'cables', 'machines', 'kettlebells', 'bands'] })).toBeNull();
    for (const category of ['other', 'sled', 'medicine_ball', 'sandbag', 'suspension']) {
      expect(fitsOwnKit({ equipmentCategory: category }, kit)).toBe(true);
    }
    expect(fitsOwnKit({ equipmentCategory: 'machine' }, ownKitCategories({ equipmentItems: ['machines'] }))).toBe(true);
    expect(fitsOwnKit({ equipmentCategory: 'machine' }, kit)).toBe(false);
  });
});

describe('plan library filters', () => {
  const plan = (difficulty, days, extra = []) => ({ difficulty, tags: JSON.stringify([`days:${days}`, ...extra]) });
  const plans = [plan(0, 3), plan(2, 5)];
  test('days and level narrow, and the one filter to drop is named', () => {
    expect(plans.filter((p) => matchesPlanFilters(p, { ...NO_FILTERS, days: '3' }))).toEqual([plans[0]]);
    expect(dayOptions(plans).map((o) => o.key)).toEqual(['3', '5']);
    const filters = { ...NO_FILTERS, days: '3', level: '2' };
    expect(filterToDrop(plans, filters)).toMatchObject({ key: 'days', count: 1 });
    expect(filterToDrop(plans, NO_FILTERS)).toBeNull();
  });
  test('who it suits is level and days', () => {
    expect(planSuitsParts(plan(0, 3), { minutes: 45 }).slice(0, 3)).toEqual(['For beginners', '3 days a week', '45 min']);
  });
});

describe('the plan builder draft', () => {
  const days = [{ localId: 'd1', name: 'Day 1', routineId: 'r1', exercises: [{ id: 'e', localId: 'x', sets: 3 }] }];
  test('round trips without routine ids, and nothing empty or broken is offered', () => {
    const draft = parseBuilderDraft(JSON.stringify(buildBuilderDraft({ name: 'Mine', goal: 'g', days })));
    expect(draft).toMatchObject({ name: 'Mine', goal: 'g', exerciseCount: 1 });
    expect(draft.days[0].routineId).toBeNull();
    expect(buildBuilderDraft({ name: 'Mine', days: [{ exercises: [] }] })).toBeNull();
    expect(parseBuilderDraft('not json')).toBeNull();
    expect(parseBuilderDraft(JSON.stringify({ v: 1, days: [{ exercises: [{}] }] }))).toBeNull();
  });
});

describe('set-up never re-asks a known fact', () => {
  test('saved answers fill their fields; an old weigh-in and missing facts do not', () => {
    const known = knownSetupAnswers({
      profile: { sex: 'female', daysPerWeek: 3, equipment: 'full_gym', bodyWeightUnits: 'kg' },
      bodyProfile: { dateOfBirth: '1990-01-01', heightCm: 165 },
      lastWeighIn: { loggedAt: NOW - DAY, weightKg: 62.34 },
      now: NOW,
    });
    expect(known).toMatchObject({ sex: 'female', age: '36', heightUnits: 'metric', heightCm: '165', daysPerWeek: 3, bodyWeight: '62.3', equipment: 'full_gym' });
    expect(knownSetupAnswers({ profile: { bodyWeightUnits: 'kg' }, lastWeighIn: { loggedAt: NOW - RECENT_WEIGHT_MS - DAY, weightKg: 62 }, now: NOW })).toEqual({});
    expect(knownSetupAnswers({})).toEqual({});
  });
});

describe('restore messages', () => {
  test('a failed restore says what is missing; a finished one names what stays on the old phone', () => {
    expect(missingAfterRestore({ plans: 0, planKnown: false })).toMatch(/your plan, past workouts/);
    expect(missingAfterRestore({ plans: 1, historyHeld: true })).toBe('Still missing: some past workouts.');
    expect(withRestoreDetail('Your data is back.', 'done', {})).toBe(`Your data is back. ${DEVICE_ONLY_LINE}`);
    expect(withRestoreDetail(null, 'done', {})).toBeNull();
    expect(withRestoreDetail('x', 'running', {})).toBe('x');
  });
  test('an account is only called empty when it could be asked', async () => {
    const { accountHasNothingSaved } = require('../signInIntent');
    const supabase = require('../supabase');
    const answer = (count, error = null) => supabase._setClientForTests({
      auth: { getSession: async () => ({ data: { session: { access_token: 't', expires_at: 9999999999 } }, error: null }) },
      from: () => ({ select: () => ({ eq: async () => ({ count, error }) }) }),
    });
    answer(0);
    expect(await accountHasNothingSaved('u')).toBe(true);
    answer(3);
    expect(await accountHasNothingSaved('u')).toBe(false);
    answer(null, new Error('offline'));
    expect(await accountHasNothingSaved('u')).toBe(false);
    supabase._setClientForTests(null);
  });

  test('a sign-in just after making the account is not an empty-account case', async () => {
    const { noteSignInIntent, askedToSignIn } = require('../signInIntent');
    await noteSignInIntent('signin', NOW);
    expect(await askedToSignIn()).toBe(true);
    await noteSignInIntent('signup', NOW);
    await noteSignInIntent('signin', NOW + DAY);
    expect(await askedToSignIn()).toBe(false);
  });
});
