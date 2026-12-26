// RE-POINTED (lead ruling 2026-12-24): coach text says "workout", not "session"; the wording pins below follow.
/**
 * Best coach build, stage A (2026-12-24): the review speaks in the person's own
 * numbers, and never where the safety system withholds them.
 */
import {
  coachFiguresWithheld, measuredAndPlanned, calorieChangeLine, calorieHoldLine, buildCalorieWords, heldRowsLeft, heldRowsBesideClimb, plannedWeekWords, saysChangeIsSettling, calorieStaysNote,
  calorieFollowUpLine, holdFollowUpLine, nextCheckinDateLabel, buildEarlyWarnings, buildCelebration, cutStartWeight,
  dietBreakLine, startingLineText, onTargetWeeks,
} from '../coachOutput/coachLines';
import { buildConfidenceLine, buildTimingLine } from '../coachOutput/viewCopy';
import { buildHoldReceipt } from '../coachLedger';
import { buildReadinessSummary, NEUTRAL_BLOCK_LINE } from '../readinessSummary';
import { runWeeklyCoach } from '../weeklyCoach';
import { deriveSafetyState, SAFETY_STATE_UNKNOWN } from '../safetyState';

const DAY = 86400000;
const MON = new Date(2026, 11, 7).getTime(); // Monday 7 December 2026
const CLEAR = deriveSafetyState({ mode: 'normal', edFlag: null, scoffScore: 0 });
const ADULT = { ageYears: 30, heightCm: 180, weightKg: 80 };
const KG = { bodyWeightUnits: 'kg', energyUnit: 'kcal' };

const cut = (over = {}) => ({
  weekStart: MON,
  trend: { ewma7: 80, delta: -0.1, onTarget: false, inBand: false, coachingRatePct: -0.125, goalRatePct: -0.5, offTargetDirection: 1 },
  adjustments: { calories: null, training: null },
  holdFacts: { offTargetWeeksRequired: 2, lastCalAdjustmentWeeksAgo: 4, calorieTargetKcal: 2150, phaseIsCut: true, weeksInDeficit: 5 },
  consecutiveOffTargetWeeks: 1, heldDecisions: [], primary: { reasonKey: 'holding_off_target' }, sessionsPlanned: 4, sessionsCompleted: 3, ...over,
});
const onTarget = (over = {}) => cut({
  trend: { ewma7: 80, delta: -0.4, onTarget: true, inBand: true, coachingRatePct: -0.5, goalRatePct: -0.5, offTargetDirection: null },
  primary: { reasonKey: 'on_target_holding' }, ...over,
});
const weekBefore = (n, o) => ({ ...o, weekStart: new Date(2026, 11, 7 - 7 * n).getTime() });

describe('the one gate', () => {
  test('open only with a clear, settled state and an adult of ordinary weight', () => {
    expect(coachFiguresWithheld({ safety: CLEAR, ...ADULT })).toBe(false);
  });
  test.each([
    ['no safety state at all', { safety: null }],
    ['calm mode', { safety: deriveSafetyState({ mode: 'calm', edFlag: null }) }],
    ['calm mode from the store', { calmMode: true }],
    ['an open wellbeing flag', { safety: deriveSafetyState({ mode: 'normal', edFlag: { id: 'f' } }) }],
    ['a held safety decision this week', { edPatternOpen: true }],
    ['a positive screener', { scoffPositive: true }],
    ['a failed read', { safety: deriveSafetyState({ mode: 'normal', edFlag: 'read_failed' }) }],
    ['a read not finished', { safety: SAFETY_STATE_UNKNOWN }],
    ['under 18', { ageYears: 17 }],
    ['BMI under 18.5', { weightKg: 55 }],
  ])('withheld: %s', (_name, over) => {
    const figuresWithheld = coachFiguresWithheld({ safety: CLEAR, ...ADULT, ...over });
    expect(figuresWithheld).toBe(true);
    const o = onTarget({ holdFacts: { ...cut().holdFacts, weeksInDeficit: 7 } });
    const ctx = { ...KG, figuresWithheld, weekStart: MON, history: [1, 2, 3].map((n) => weekBefore(n, o)), nowMs: new Date(2026, 11, 24).getTime() };
    expect(buildCalorieWords(o, ctx)).toEqual({ lead: null, changeNote: undefined, holdNote: null, covers: [] });
    expect(buildCalorieWords(cut({ adjustments: { calories: { change: -100, note: 'x' } } }), ctx).lead).toBeNull();
    expect(buildEarlyWarnings({ output: o, ...ctx })).toEqual([]);
    expect(buildCelebration({ output: o, ...ctx, trainingSuppressed: false, cutStartKg: 84.3 })).toBeNull();
    expect(holdFollowUpLine({ output: o, ...ctx, history: [weekBefore(1, cut())] })).toBeNull();
    expect(calorieFollowUpLine({ record: RECORD, outcome: 'improved', output: o, ...ctx })).toBeNull();
    expect(startingLineText({ weighIns: 5, sessions: 3, averageText: '82.4 kg', figuresWithheld })).toBeNull();
    expect(dietBreakLine({ weeksInDeficit: 9, previewKcal: null })).not.toMatch(/kcal/);
  });
  test('every line defaults to withheld when the caller says nothing', () => {
    expect(buildCalorieWords(onTarget()).lead).toBeNull();
    expect(buildEarlyWarnings({ output: onTarget(), nowMs: new Date(2026, 11, 24).getTime() })).toEqual([]);
    expect(buildCelebration({ output: onTarget() })).toBeNull();
  });
  test.each([{ rapidWeightLossFlag: true }, { rapidLossCorrectionApplied: true }, { ffmFloorHeld: true },
    { heldDecisions: [{ type: 'ed_pattern_cleared' }] }, { heldDecisions: [{ type: 'intake_read_failed' }] }])('a week the safety system spoke on keeps its own words: %j', (over) => {
    expect(buildCalorieWords(onTarget(over), { ...KG, figuresWithheld: false }).lead).toBeNull();
    expect(buildCelebration({ output: onTarget({ ...over, sessionsCompleted: 4 }), history: [], weekStart: MON, figuresWithheld: false, trainingSuppressed: false })).toBeNull();
  });
});

const RECORD = { kind: 'calorie_target', direction: -1, magnitude: 100, appliedAt: MON - 7 * DAY, baseline: { value: -0.125 } };

describe('2.6: every hold and change carries the measured rate, the planned rate, why, and when it is next looked at', () => {
  test('measured and planned', () => {
    expect(measuredAndPlanned(cut(), KG)).toBe('Your weight trend is down 0.1 kg a week. Your plan aims for about 0.4 kg a week.');
    expect(measuredAndPlanned(cut({ trend: { ...cut().trend, coachingRatePct: 0.25 } }), KG)).toBe('Your weight trend is up 0.2 kg a week. Your plan aims for a loss of about 0.4 kg a week.');
    expect(measuredAndPlanned(cut({ trend: { ...cut().trend, goalRatePct: 0, coachingRatePct: 0 } }), KG)).toBe('Your weight trend is steady. Your plan aims to hold your weight steady.');
  });
  test('waiting', () => {
    const o = cut({ heldDecisions: [{ type: 'calories', code: 'waiting_for_weeks', reason: 'r' }] });
    expect(calorieHoldLine(o, { ...KG, checkinDayName: 'Sunday' })).toBe('Your weight trend is down 0.1 kg a week. Your plan aims for about 0.4 kg a week. One week like this is normal, so your calorie target stays at 2,150 kcal. If next week looks the same, your coach lowers it at your Sunday check-in.');
  });
  test('a recent change settling', () => {
    const o = cut({ holdFacts: { ...cut().holdFacts, lastCalAdjustmentWeeksAgo: 1 }, heldDecisions: [{ type: 'calories', code: 'last_change_settling' }] });
    expect(calorieHoldLine(o, KG)).toContain('Your calorie target changed 1 week ago. A change takes about 2 weeks to show in your weight trend, so it stays at 2,150 kcal until your next check-in.');
  });
  test('on target', () => {
    expect(calorieHoldLine(onTarget(), { ...KG, streak: 3 })).toBe('Your weight trend is down 0.4 kg a week, right where your plan aims. That is 3 weeks in a row. Your calorie target stays at 2,150 kcal. Same again this week.');
  });
  test('a change says the amount, the new target and the next look; a clamped one leaves the amount out', () => {
    const o = cut({ adjustments: { calories: { change: -100, note: 'Old reason. Your last reduction was not enough, so this step is larger.' } }, primary: { reasonKey: 'off_target_cal_down' } });
    const line = 'Your weight trend is down 0.1 kg a week. Your plan aims for about 0.4 kg a week. Your calorie target comes down by 100 kcal, to 2,050 kcal a day, to close that gap. Your coach checks how your weight responds at your next two check-ins before changing it again.';
    expect(calorieChangeLine(o, { ...KG, newKcal: 2050 })).toBe(line);
    const words = buildCalorieWords(o, { ...KG, figuresWithheld: false, newKcal: 2050 });
    expect(words.lead).toBe(line);
    expect(words.changeNote).toBe('Your last reduction was not enough, so this step is larger.');
    expect(calorieChangeLine(o, { ...KG, newKcal: 2100, clamped: true })).not.toMatch(/by 100/);
    expect(buildCalorieWords(o, { ...KG, figuresWithheld: false, floorHeld: true }).lead).toBeNull();
  });
  test('the covered held row is not said twice, and a safety or uncoded hold always stays', () => {
    const rows = [{ type: 'calories', code: 'waiting_for_weeks' }, { type: 'calories', reason: 'SAFE' }, { type: 'ed_pattern_lockout' }];
    expect(heldRowsLeft(rows, ['calories'])).toEqual(rows.slice(1));
    expect(heldRowsLeft(rows, [])).toEqual(rows);
  });
  test('a week that stays as planned does not offer a step up, and says so once', () => {
    const card = { kind: 'hold', showApply: false, lines: ['Your plan carries on as planned.'] };
    const up = 'Your recovery is solid, so there is room for a small step up in sets across each muscle group, shoulders and back included.';
    expect(plannedWeekWords(`${up} One more thing.`, card, 1)).toEqual({ note: 'Your recovery is solid, and your training carries on as planned. One more thing.', saidInNote: card.lines[0] });
    expect(plannedWeekWords(up, null, 1, { recoveryWeek: true }).note).toBe('Your recovery is solid, and your training carries on as planned.');
    // A real step, a plan with no such card, and a note that says something else are left alone.
    expect(plannedWeekWords(up, { kind: 'raise', showApply: true, lines: ['Chest, 1 more set a week.'] }, 2)).toEqual({ note: up, saidInNote: null });
    expect(plannedWeekWords(up, null, 1)).toEqual({ note: up, saidInNote: null });
    expect(plannedWeekWords('Your sets stay the same this week.', card, 0).saidInNote).toBeNull();
  });
  test('the settling line is recognised so the follow-up does not repeat it', () => {
    const settling = { ...cut(), heldDecisions: [{ type: 'calories', code: 'last_change_settling' }], holdFacts: { ...cut().holdFacts, lastCalAdjustmentWeeksAgo: 1 } };
    expect(saysChangeIsSettling({ lead: calorieHoldLine(settling, KG) })).toBe(true);
    expect(saysChangeIsSettling({ lead: null, holdNote: null })).toBe(false);
  });
  test('a training hold does not say sets stay the same in a week the plan climbs', () => {
    const rows = [{ type: 'one_change_at_a_time', reason: 'Training sets stay the same. Your calorie target is changing this week.' }, { type: 'calories', reason: 'Calorie target stays the same. It changed recently.' }, { type: 'ed_pattern_lockout' }];
    expect(heldRowsBesideClimb(rows, { thisWeekSets: 45, nextWeekSets: 76 }).map((r) => r.reason)).toEqual(['No sets are added on top of your plan. Your calorie target is changing this week.', rows[1].reason, undefined]);
    for (const w of [{ thisWeekSets: 45, nextWeekSets: 45 }, { thisWeekSets: 45, nextWeekSets: 30 }, { nextWeekSets: 30 }, {}]) expect(heldRowsBesideClimb(rows, w)).toEqual(rows);
  });
  test('an old saved review without the facts keeps its saved sentences', () => {
    expect(buildCalorieWords({ ...cut(), holdFacts: undefined }, { ...KG, figuresWithheld: false }).lead).toBeNull();
  });
  test('the real engine feeds it: a waiting week on a cut', () => {
    const now = MON + 7 * DAY;
    const out = runWeeklyCoach({
      nowMs: now, checkin: { energyScore: 4, sorenessScore: 2, calsAdherence: 'hit', trainingPerformance: 'hit' },
      morningWeights: Array.from({ length: 21 }, (_, i) => ({ weightKg: 80, loggedAt: now - (20 - i) * DAY })), sessionsCompleted: 4, sessionsPlanned: 4,
      currentCalTarget: 2200, goalPhase: 'mild_cut', weeksInPhase: 6, bodyweightKg: 80, sex: 'male', consecutiveOffTargetWeeks: 0, lastCalAdjustmentWeeksAgo: 4,
    });
    expect(out.heldDecisions.find((d) => d.type === 'calories').code).toBe('waiting_for_weeks');
    expect(buildCalorieWords(out, { ...KG, figuresWithheld: false }).lead ?? buildCalorieWords(out, { ...KG, figuresWithheld: false }).holdNote).toMatch(/2,200 kcal/);
    // Nothing the engine SAVES carries a weight or a calorie figure outside its own numeric fields.
    expect(out.whyThisWeek).not.toMatch(/\d+(\.\d+)? ?(kg|kcal|lb)/);
  });
});

describe('2.2: last week\'s call, followed up', () => {
  const now = MON + 7 * DAY;
  test('a change that worked, in numbers', () => {
    expect(calorieFollowUpLine({ record: RECORD, outcome: 'improved', output: onTarget(), nowMs: now, figuresWithheld: false, ...KG }))
      .toBe('2 weeks ago your calorie target came down by 100 kcal. Since then your weight trend has gone from down 0.1 kg a week to down 0.4 kg a week. That is right where your plan aims.');
  });
  test('one that helped but is not there yet does not claim to be', () => {
    expect(calorieFollowUpLine({ record: RECORD, outcome: 'improved', output: cut(), nowMs: now, figuresWithheld: false, ...KG })).toMatch(/That is closer to where your plan aims\.$/);
  });
  test('one that did not, without blame', () => {
    expect(calorieFollowUpLine({ record: RECORD, outcome: 'unchanged', output: cut(), nowMs: now, figuresWithheld: false, ...KG })).toMatch(/is still down 0\.1 kg a week\. That is not where your plan aims yet\.$/);
  });
  test('anything a number cannot settle falls back to the plain line', () => {
    for (const outcome of ['confounded', 'too_early', null]) expect(calorieFollowUpLine({ record: RECORD, outcome, output: cut(), nowMs: now, figuresWithheld: false })).toBeNull();
  });
  test('a hold is followed up only from the week right before, and only when it came good', () => {
    const args = { weekStart: MON, figuresWithheld: false };
    expect(holdFollowUpLine({ output: onTarget(), history: [weekBefore(1, cut())], ...args })).toMatch(/^Last week your weight trend was off/);
    expect(holdFollowUpLine({ output: onTarget(), history: [weekBefore(2, cut())], ...args })).toBeNull();
    expect(holdFollowUpLine({ output: cut(), history: [weekBefore(1, cut())], ...args })).toBeNull();
  });
});

describe('2.5: warnings before the event', () => {
  const at = (y, m, d) => new Date(y, m, d, 9).getTime();
  const warn = (nowMs, over = {}, o = cut()) => buildEarlyWarnings({ output: o, nowMs, figuresWithheld: false, ...over }).map((w) => w.key);
  test('Christmas and New Year, and no other time', () => {
    expect(warn(at(2026, 11, 20))).toEqual(['holiday']);
    expect(warn(at(2026, 11, 28))).toEqual(['holiday']);
    expect(warn(at(2027, 0, 3))).toEqual(['holiday']);
    expect(warn(at(2026, 11, 10))).toEqual([]);
    expect(buildEarlyWarnings({ output: cut(), nowMs: at(2027, 0, 3), figuresWithheld: false })[0].text).toMatch(/after New Year/);
  });
  // RE-POINTED (founder ruling, 26 Dec 2026): the decision's training card says the recovery week, once
  // (CoachOutputScreen.decisionFrame.test.js); a second line here repeated it.
  test('a recovery week is never announced a second time here', () => {
    expect(buildEarlyWarnings({ output: cut(), nextWeekIsDeload: true, figuresWithheld: true })).toEqual([]);
  });
  test('the diet break is announced one and two weeks out', () => {
    const weeks = (n) => cut({ holdFacts: { ...cut().holdFacts, weeksInDeficit: n } });
    expect([5, 6, 7, 8].map((n) => warn(at(2026, 10, 1), {}, weeks(n)).length)).toEqual([0, 1, 1, 0]);
  });
});

describe('2.11: the right things, at the right size', () => {
  const ctx = { weekStart: MON, figuresWithheld: false, trainingSuppressed: false, weightText: (v) => `${v} kg` };
  const run = (n, o) => Array.from({ length: n }, (_, i) => weekBefore(i + 1, o));
  test('5 per cent of a cut, once, and only inside the planned band', () => {
    const o = onTarget({ trend: { ...onTarget().trend, ewma7: 79.8, delta: -0.4 } });
    const text = buildCelebration({ output: o, ...ctx, cutStartKg: 84.1 }).text;
    expect(text).toBe('Your weight trend is now 5% below where this cut started, and you are still at the rate your plan aims for.');
    expect(text).not.toMatch(/kg|lost|fast/);
    expect(buildCelebration({ output: { ...o, trend: { ...o.trend, delta: 0 } }, ...ctx, cutStartKg: 84.1 })).toBeNull();
    expect(buildCelebration({ output: { ...o, trend: { ...o.trend, onTarget: false, inBand: false, coachingRatePct: -1.4 } }, ...ctx, cutStartKg: 84.1 })).toBeNull();
  });
  test('4 weeks in a row, not 3 or 5, and a missed calendar week breaks the run', () => {
    const at = (n, hist) => buildCelebration({ output: onTarget(), ...ctx, history: hist ?? run(n - 1, onTarget()) })?.key ?? null;
    expect([3, 4, 5, 8].map((n) => at(n))).toEqual([null, 'on_target_run', null, 'on_target_run']);
    expect(at(0, [1, 2, 4].map((n) => weekBefore(n, onTarget())))).toBeNull();
    expect(onTargetWeeks(cut(), run(3, onTarget()), MON)).toBe(0);
  });
  test('all sessions, 4 weeks running, needs no weight and is still said when figures are withheld', () => {
    const o = cut({ sessionsCompleted: 4 });
    expect(buildCelebration({ output: o, ...ctx, figuresWithheld: true, history: run(3, o) }).text).toBe('Every planned workout done, 4 weeks in a row.');
    expect(buildCelebration({ output: o, ...ctx, trainingSuppressed: true, history: run(3, o) })).toBeNull();
  });
  test('a record worth the line, not a rounding one', () => {
    const lift = { isNewBest: true, exerciseName: 'Bench press', weight: 82.5, reps: 6, gainShare: 0.03 };
    expect(buildCelebration({ output: cut(), ...ctx, bestLift: lift }).text).toBe('Bench press: 82.5 kg for 6, your best yet.');
    expect(buildCelebration({ output: cut(), ...ctx, bestLift: { ...lift, gainShare: 0.01 } })).toBeNull();
  });
  test('the cut start is the first week\'s own average, or nothing', () => {
    const w = (d, kg) => ({ loggedAt: MON + d * DAY, weightKg: kg });
    expect(cutStartWeight([w(0, 84), w(1, 85), w(3, 86), w(9, 70)], MON)).toBe(85);
    expect(cutStartWeight([w(0, 84), w(1, 85)], MON)).toBeNull();
    expect(cutStartWeight([w(0, 84)], null)).toBeNull();
  });
});

describe('the rest of the page', () => {
  test('2.12: the evidence, and what would raise it, in place of a label', () => {
    expect(buildConfidenceLine('medium', 3, { askForMore: true })).toBe('Based on 3 morning weigh-ins and your check-in. With 5 or more, your coach can act a week sooner.');
    expect(buildConfidenceLine('medium', 3)).not.toMatch(/5 or more/);
    // A week that changes calories, or that may not speak of them, says only what it was based on.
    for (const l of ['high', 'medium', 'low']) expect(buildConfidenceLine(l, 3, { askForMore: true, basisOnly: true })).toBe('Based on 3 morning weigh-ins and your check-in.');
    expect(buildConfidenceLine('data_hold', 3, { basisOnly: true })).toBeNull();
    for (const l of ['high', 'medium', 'low']) expect(buildConfidenceLine(l, 4, { askForMore: true })).not.toMatch(/[Cc]onfidence/);
  });
  test('the next look has a date, and an old review promises none', () => {
    expect(nextCheckinDateLabel({ weekStart: MON, checkinDay: 0, nowMs: MON + 6 * DAY })).toBe('Sunday 20 December');
    expect(nextCheckinDateLabel({ weekStart: MON, checkinDay: 1, nowMs: MON + DAY })).toBe('Monday 14 December');
    expect(nextCheckinDateLabel({ weekStart: MON, checkinDay: 0, nowMs: MON + 60 * DAY })).toBeNull();
    expect(buildTimingLine({ nextCheckinDate: 'Sunday 20 December' })).toMatch(/at your check-in on Sunday 20 December\.$/);
  });
  test('P10: a person who has had reviews is waiting on a counted number of weigh-ins', () => {
    const r = buildHoldReceipt({ weighIns7d: 2, hasEarlierReview: true, nextCheckinDate: 'Sunday 20 December', now: new Date(MON) });
    expect(r.title).toBe('Waiting on a few more weigh-ins');
    expect(r.unlockLine).toBe('Your next review is on Sunday 20 December. 1 more morning weigh-in before then and your coach can read your weight trend.');
    const neutral = buildHoldReceipt({ weighIns7d: 2, hasEarlierReview: true, edFlagOpen: true, now: new Date(MON) });
    expect(neutral.title).toBeNull();
    expect(neutral.unlockLine).not.toMatch(/weigh/);
  });
  test('P18 and 7.8', () => {
    expect(dietBreakLine({ weeksInDeficit: 9, previewKcal: 2500 })).toMatch(/^You have been eating below maintenance calories for 9 weeks\. One to two weeks at about 2,500 kcal, the amount that holds your weight steady,/);
    expect(startingLineText({ weighIns: 5, sessions: 3, averageText: '82.4 kg', figuresWithheld: false })).toBe('You weighed in on 5 mornings and trained 3 times. Your average is 82.4 kg. That is your starting line.');
  });
  test('P31: Today says what the link opens, never a verdict', () => {
    expect(buildReadinessSummary({ currentMesoWeek: { weekIndex: 3, plannedWeeks: 6 }, lastSession: { startedAt: 1 } }).line).toBe('See how this block works');
    expect(buildReadinessSummary({ currentMesoWeek: {}, lastSession: { startedAt: 1 }, neutral: true }).line).toBe(NEUTRAL_BLOCK_LINE);
  });
});

describe('the Coach tab and the apply row', () => {
  const { trainingVerdict, buildCoachHomeCopy } = require('../coachHomeCopy');
  const { classifyCalorieApply, macroLine } = require('../coachApplyView');
  test('P2: a missed-sessions week is not "on track", and stays neutral when suppressed', () => {
    const d = { primary: { reasonKey: 'stabilise_sessions' }, adjustments: { training: { signal: 'hold' } } };
    expect(trainingVerdict(d)).toBe('plan_kept');
    expect(buildCoachHomeCopy(d, { suppressed: false }).title).toBe('Plan kept as it is');
    expect(buildCoachHomeCopy(d, { suppressed: true }).title).not.toBe('Plan kept as it is');
  });
  test('7.9: the grams the tap sets are the grams the apply writes', () => {
    const row = classifyCalorieApply({ targetKcal: 2150, proteinG: 160, fatG: 62, carbsG: 238 }, -100, 'male', 80);
    expect(row.kind).toBe('ok');
    const { proteinG, fatG, carbsG } = row.macros;
    expect(Math.abs(proteinG * 4 + fatG * 9 + carbsG * 4 - row.newKcal)).toBeLessThanOrEqual(4);
    expect(macroLine(row.macros)).toBe(`Protein ${proteinG} g, fat ${fatG} g, carbs ${carbsG} g.`);
    expect(macroLine({ proteinG: 160, fatG: null, carbsG: 1 })).toBeNull();
  });
});

describe('Coach home after a first check-in, before the first review', () => {
  const { buildCoachHomeCopy, STATUS_NONE_SUB } = require('../coachHomeCopy');
  const now = new Date(2026, 11, 24, 9).getTime();
  const firstReviewDate = new Date(2026, 11, 28);
  test('says what happened and what comes next, on the real date', () => {
    expect(buildCoachHomeCopy(null, { suppressed: false, checkedIn: true, firstReviewDate, now })).toMatchObject({
      title: 'You have checked in this week',
      sub: 'Your first review is due on Monday 28 December, once your coach has enough to go on.',
    });
  });
  test('promises no date once the day has come', () => {
    expect(buildCoachHomeCopy(null, { suppressed: false, checkedIn: true, firstReviewDate, now: now + 5 * DAY }).sub).toBe('Your first review needs a few more morning weigh-ins.');
  });
  test('before a check-in, and in every withheld state, the words are as they were', () => {
    for (const o of [{ suppressed: false }, { suppressed: true, checkedIn: true, firstReviewDate, now }]) {
      expect(buildCoachHomeCopy(null, o)).toMatchObject({ title: 'No weekly review yet', sub: STATUS_NONE_SUB });
    }
  });
});

describe('the calorie card with its figures withheld', () => {
  test('a week being waited out is not called a week with nothing in it', () => {
    expect(calorieStaysNote(cut())).toBe('It stays the same until your next check-in.');
    expect(calorieStaysNote(cut({ primary: { reasonKey: 'holding_low_data' }, heldDecisions: [{ type: 'calories', code: 'x' }] }))).toBe('It stays the same until your next check-in.');
  });
  test('an on-plan week keeps the card its own sentence', () => {
    expect(calorieStaysNote(onTarget({ primary: { reasonKey: 'on_target_holding' } }))).toBeNull();
    expect(calorieStaysNote(null)).toBeNull();
  });
});

describe('what would change that', () => {
  const { whatWouldChangeLine } = require('../coachOutput/coachLines');
  const held = { primary: { reasonKey: 'stabilise_sessions' }, heldDecisions: [] };
  test('one line from the engine reason, only where nothing changes', () => {
    expect(whatWouldChangeLine(held, { figuresWithheld: false })).toBe('What would change that: completing your planned workouts, so there is a week to judge the plan on.');
    expect(whatWouldChangeLine({ ...held, volumeSignal: 2 }, { figuresWithheld: false })).toBeNull();
  });
  test('the on-target line never sits beside another hold', () => {
    const onTarget = { primary: {}, trend: { onTarget: true, inBand: true }, heldDecisions: [] };
    const said = whatWouldChangeLine(onTarget, { figuresWithheld: false });
    for (const reason of ['Calories held. Wellbeing screen flagged restriction concerns.', 'Your calories stay the same this week. You noted your cycle this week, so the scale is not a reliable guide.']) {
      const line = whatWouldChangeLine({ ...onTarget, heldDecisions: [{ type: 'calories', reason }] }, { figuresWithheld: false });
      expect(line).toBeNull();
    }
    expect(said).toBe('What would change that: your weight trend moving away from the rate your plan aims for.');
  });
  test('silent where figures are withheld or a safety line speaks', () => {
    expect(whatWouldChangeLine(held)).toBeNull();
    expect(whatWouldChangeLine({ ...held, heldDecisions: [{ type: 'ffm_floor' }] }, { figuresWithheld: false })).toBeNull();
  });
});

