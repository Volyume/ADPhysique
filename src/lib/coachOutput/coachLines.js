/**
 * coachLines.js: what the weekly review says in the person's own numbers.
 * (Best coach build, 24 December 2026: engine review sections 2.2, 2.5, 2.6, 2.11 and 6.)
 *
 * The engine emits facts; the sentences are written here, at render, for one
 * reason: every line below carries a body-weight rate or a calorie figure, and
 * whether those may be shown depends on the safety state at the moment of
 * reading, not on the day the review was saved. A saved string cannot be taken
 * back; a line built here can. So the saved review keeps its number-free
 * sentences, and they are what a person reads whenever `figuresWithheld` is true.
 *
 * Pure. No I/O, no clock of its own (`nowMs` is always passed), no randomness.
 */
import { withholdsFiguresWiderChain } from '../safetyState';
import { deficitHoldReason } from '../nutritionEngine';
import { formatApproxBodyWeightRate, formatBodyWeightRate } from '../units';
import { formatEnergy } from '../format';
import { trendInBand } from '../trendInBand';

const DAY_MS = 86400000;
const WEEK_MS = 7 * DAY_MS;
const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const kcal = (v, energyUnit) => formatEnergy(v, energyUnit, { withUnit: true });

/**
 * The one gate for every line here that speaks of body weight, calories or
 * rates. It composes the gates that already exist and adds nothing of its own:
 * calm mode, a positive screener, an open flag, a failed or unsettled read
 * (withholdsFiguresWiderChain), this week's own held decision, and under 18,
 * under a BMI of 18.5, or pregnant or postnatal (deficitHoldReason). Fails closed on no safety state.
 */
export function coachFiguresWithheld({
  safety = null, edPatternOpen = false, calmMode = false, scoffPositive = false,
  ageYears = null, heightCm = null, weightKg = null, pregnancy = null,
} = {}) {
  return withholdsFiguresWiderChain(safety) || !!edPatternOpen || !!calmMode || !!scoffPositive
    || deficitHoldReason({ ageYears, heightCm, weightKg, pregnancy }) !== null;
}

/** A review the safety system has spoken on: its own words lead, untouched. */
export function safetySpeaks(output) {
  if (output?.rapidWeightLossFlag || output?.rapidLossCorrectionApplied || output?.ffmFloorHeld) return true;
  return (output?.heldDecisions ?? []).some((d) => (
    ['ed_pattern_lockout', 'ed_pattern_cleared', 'rapid_loss_corrected', 'ffm_floor', 'intake_read_failed'].includes(d?.type)
  ));
}

/** "down 0.4 kg a week", "up 0.9 lb a week", "steady". */
export function rateWords(ratePct, weightKg, bodyWeightUnits) {
  const r = num(ratePct);
  const w = num(weightKg);
  if (r == null || w == null || w <= 0) return null;
  const perWeek = (r / 100) * w;
  const text = formatBodyWeightRate(Math.abs(perWeek), bodyWeightUnits).replace(/^\+/, '');
  if (!text || /^0 /.test(text)) return 'steady';
  return `${perWeek < 0 ? 'down' : 'up'} ${text}`;
}

function aimSentence(goalPct, ratePct, weightKg, bodyWeightUnits) {
  const g = num(goalPct);
  const w = num(weightKg);
  if (g == null || w == null) return null;
  if (g === 0) return 'Your plan aims to hold your weight steady.';
  const about = formatApproxBodyWeightRate(Math.abs((g / 100) * w), bodyWeightUnits, { signed: false });
  if (Math.sign(num(ratePct) ?? 0) === Math.sign(g)) return `Your plan aims for ${about}.`;
  return `Your plan aims for a ${g < 0 ? 'loss' : 'gain'} of ${about}.`;
}

/** "Your weight trend is down 0.2 kg a week. Your plan aims for about 0.4 kg a week." or null. */
export function measuredAndPlanned(output, { bodyWeightUnits = 'st' } = {}) {
  const t = output?.trend;
  const rate = rateWords(t?.coachingRatePct, t?.ewma7, bodyWeightUnits);
  const aim = aimSentence(t?.goalRatePct, t?.coachingRatePct, t?.ewma7, bodyWeightUnits);
  if (!rate || !aim) return null;
  return `Your weight trend is ${rate}. ${aim}`;
}

/** 2.1: the same two rates, read over the last three weeks, for a decision that was made on their average. */
function trailingAndPlanned(output, units) {
  const t = output?.trend;
  if (num(t?.trailingRatePct) == null) return null;
  const rate = rateWords(t.trailingRatePct, t.ewma7, units);
  const aim = aimSentence(t.goalRatePct, t.trailingRatePct, t.ewma7, units);
  if (!rate || !aim) return null;
  return `Over the last three weeks your weight trend has averaged ${rate}. ${aim}`;
}

/** What the engine added to a calorie note after its opening reason (the step trend, the larger second step). */
function calorieNoteExtras(note) {
  if (typeof note !== 'string') return null;
  const at = note.search(/ Your (?:step trend backed|last (?:increase|reduction) was)/);
  return at >= 0 ? note.slice(at + 1) : null;
}

/** P4: one line for a calorie change. Null when any figure is missing. */
export function calorieChangeLine(output, { bodyWeightUnits = 'st', energyUnit = 'kcal', newKcal = null, clamped = false } = {}) {
  const change = num(output?.adjustments?.calories?.change);
  if (!change) return null;
  const lead = trailingAndPlanned(output, bodyWeightUnits) ?? measuredAndPlanned(output, { bodyWeightUnits });
  if (!lead) return null;
  const by = clamped ? '' : ` by ${kcal(Math.abs(change), energyUnit)}`;
  const to = num(newKcal) != null ? `${by ? ',' : ''} to ${kcal(newKcal, energyUnit)} a day,` : '';
  return `${lead} Your calorie target ${change < 0 ? 'comes down' : 'goes up'}${by}${to} to close that gap. Your coach checks how your weight responds at your next two check-ins before changing it again.`;
}

const weeksWord = (n) => `${n} week${n === 1 ? '' : 's'}`;

/** P5, P6 and 2.6: why the calorie target stays, with the measured rate, the planned rate and what would move it. */
export function calorieHoldLine(output, { bodyWeightUnits = 'st', energyUnit = 'kcal', checkinDayName = null, streak = 0 } = {}) {
  if (output?.adjustments?.calories) return null;
  const facts = output?.holdFacts;
  const target = num(facts?.calorieTargetKcal);
  const lead = measuredAndPlanned(output, { bodyWeightUnits });
  if (!facts || !lead) return null;
  const at = target != null ? ` at ${kcal(target, energyUnit)}` : ' the same';
  const trend = output.trend;
  if (trendInBand(trend)) {
    const rate = rateWords(trend.coachingRatePct, trend.ewma7, bodyWeightUnits);
    const run = streak >= 2 ? ` That is ${streak} weeks in a row.` : '';
    return `Your weight trend is ${rate}, right where your plan aims.${run} Your calorie target stays${at}. Same again this week.`;
  }
  const code = (output.heldDecisions ?? []).find((d) => d?.type === 'calories')?.code ?? null;
  if (code === 'last_change_settling') {
    const ago = num(facts.lastCalAdjustmentWeeksAgo);
    const when = ago != null && ago >= 1 ? `${weeksWord(Math.round(ago))} ago` : 'this week';
    return `${lead} Your calorie target changed ${when}. A change takes about 2 weeks to show in your weight trend, so it stays${at} until your next check-in.`;
  }
  if (code === 'waiting_for_weeks') {
    const left = Math.max(1, (num(facts.offTargetWeeksRequired) ?? 1) - (num(output.consecutiveOffTargetWeeks) ?? 0));
    const verb = num(trend?.offTargetDirection) > 0 ? 'lowers' : 'raises';
    const when = checkinDayName ? `at your ${checkinDayName} check-in` : 'at your check-in';
    const until = left === 1
      ? `If next week looks the same, your coach ${verb} it ${when}.`
      : `If the next ${left} weeks look the same, your coach ${verb} it.`;
    return `${lead} One week like this is normal, so your calorie target stays${at}. ${until}`;
  }
  if (code === 'three_weeks_close') {
    const three = trailingAndPlanned(output, bodyWeightUnits);
    const week = rateWords(trend.coachingRatePct, trend.ewma7, bodyWeightUnits);
    return three ? `Your weight trend this week is ${week}. ${three} That is close enough, so your calorie target stays${at}. Your coach looks at it again at your next check-in.` : null;
  }
  if (code === 'step_too_small') {
    return `${lead} The change that calls for is under ${kcal(50, energyUnit)}, too small to matter from one day to the next, so your calorie target stays${at}.`;
  }
  if (code === 'food_not_tracked') {
    return `${lead} Food was not tracked this week, so any change would be a guess. Your calorie target stays${at}.`;
  }
  return null;
}

const ON_TARGET_REASON = 'Calorie target stays the same. Your weight trend is on target.';

/**
 * "What would change that", under a week where nothing changes. Keyed by the engine's own reason and hold codes, and
 * said only in the terms those already use. Null where the lines above already say it (a week being waited out, a
 * change still settling, recovery or strength holds), where figures are withheld, or where a safety line speaks.
 */
export function whatWouldChangeLine(output, { figuresWithheld = true } = {}) {
  if (!output || figuresWithheld || safetySpeaks(output)) return null;
  if (output.adjustments?.calories?.change || output.volumeSignal || output.deloadSuggested || output.dietBreakSuggested) return null;
  const reason = output.primary?.reasonKey ?? null;
  const code = (output.heldDecisions ?? []).find((d) => d?.type === 'calories')?.code ?? null;
  const said = (words) => `What would change that: ${words}`;
  if (reason === 'stabilise_sessions') return said('completing your planned workouts, so there is a week to judge the plan on.');
  if (reason === 'holding_no_trend') return said('enough morning weigh-ins for your coach to read your weight trend.');
  if (code === 'food_not_tracked') return said('food logged next week, so a change would not be a guess.');
  if (code === 'step_too_small') return said('a bigger gap between your weight trend and the rate your plan aims for.');
  if (code === 'three_weeks_close') return said('your weight trend moving further from the rate your plan aims for.');
  // Only a plain on-target week: any other held row (wellbeing, cycle and the rest) has its own reason.
  if ((output.heldDecisions ?? []).every((d) => d?.reason === ON_TARGET_REASON) && trendInBand(output.trend)) return said('your weight trend moving away from the rate your plan aims for.');
  return null;
}

/** On-target weeks in a row, this one included, over calendar-adjacent saved reviews (newest first). */
export function onTargetWeeks(output, history = [], weekStart = null) {
  if (!trendInBand(output?.trend)) return 0;
  return 1 + adjacentRun(history, weekStart, (h) => trendInBand(h?.trend));
}

function adjacentRun(history, weekStart, isHit) {
  let expected = num(weekStart);
  let n = 0;
  for (const h of Array.isArray(history) ? history : []) {
    const ws = num(Number(h?.weekStart));
    if (expected == null || ws == null) break;
    if (ws >= expected) continue; // this week's own row, or a later one
    if (Math.abs(expected - WEEK_MS - ws) > DAY_MS || !isHit(h)) break;
    n += 1;
    expected = ws;
  }
  return n;
}

/**
 * The review's words for calories: the lead line for the decision's foot, the
 * note on the calorie card, and which saved held rows those now cover, so a
 * fact is said once (D206). Everything null means: draw the saved sentences.
 */
export function buildCalorieWords(output, {
  figuresWithheld = true, bodyWeightUnits = 'st', energyUnit = 'kcal', checkinDayName = null,
  newKcal = null, clamped = false, floorHeld = false, history = [], weekStart = null,
} = {}) {
  const none = { lead: null, changeNote: undefined, holdNote: null, covers: [] };
  if (!output || figuresWithheld || safetySpeaks(output)) return none;
  const reason = output.primary?.reasonKey ?? null;
  const cal = output.adjustments?.calories ?? null;
  const leadsWithCalories = ['off_target_cal_up', 'off_target_cal_down'].includes(reason);
  if (cal?.change) {
    const line = floorHeld ? null : calorieChangeLine(output, { bodyWeightUnits, energyUnit, newKcal, clamped });
    if (!line) return none;
    const extras = calorieNoteExtras(cal.note);
    return leadsWithCalories
      ? { lead: line, changeNote: extras, holdNote: null, covers: [] }
      : { lead: null, changeNote: [line, extras].filter(Boolean).join(' '), holdNote: null, covers: [] };
  }
  const streak = onTargetWeeks(output, history, weekStart);
  const line = calorieHoldLine(output, { bodyWeightUnits, energyUnit, checkinDayName, streak });
  if (!line) return none;
  if (['on_target_holding', 'holding_off_target'].includes(reason)) {
    const target = num(output.holdFacts?.calorieTargetKcal);
    return {
      lead: line, changeNote: undefined, covers: ['calories'],
      holdNote: target != null ? `${kcal(target, energyUnit)} a day until your next check-in.` : null,
    };
  }
  return { lead: null, changeNote: undefined, holdNote: line, covers: ['calories'] };
}

/**
 * The calorie card's sentence when no figure may be drawn. "Nothing in your week
 * calls for a change" sat under "Your weight trend is not at the rate your plan
 * aims for yet", so a week that is being waited out only says how long it holds.
 */
export function calorieStaysNote(output) {
  const waiting = output?.primary?.reasonKey === 'holding_off_target'
    || (output?.heldDecisions ?? []).some((d) => d?.type === 'calories');
  return waiting ? 'It stays the same until your next check-in.' : null;
}

/** The calorie line above already says the last change is still settling, so the follow-up does not say it again. */
export function saysChangeIsSettling(words) {
  return [words?.lead, words?.holdNote].some((l) => typeof l === 'string' && l.includes('A change takes about 2 weeks to show'));
}

/** The held rows still to draw once the lines above have covered the coded calorie holds. Safety and uncoded holds always stay. */
export function heldRowsLeft(decisions, covers = []) {
  const list = Array.isArray(decisions) ? decisions : [];
  return list.filter((d) => !(d?.code && covers.includes(d.type)));
}

/**
 * A training hold adds nothing on top of the plan; the plan's own climb still
 * happens. "Training sets stay the same" beside "The planned climb adds 31 sets
 * next week" said both, so in a week the plan climbs the hold names what it holds.
 */
export function heldRowsBesideClimb(decisions, { thisWeekSets = null, nextWeekSets = null } = {}) {
  const now = num(thisWeekSets);
  const next = num(nextWeekSets);
  if (now == null || next == null || !(next > now)) return decisions;
  return decisions.map((d) => (typeof d?.reason === 'string' && d.reason.startsWith('Training sets stay the same.')
    ? { ...d, reason: d.reason.replace('Training sets stay the same.', 'No sets are added on top of your plan.') } : d));
}

/**
 * The training card on a plan that already climbs by itself. A light step up is
 * that climb, so the card's heading is "Next week stays as your plan has it" with
 * nothing to apply, and "there is room for a small step up in sets" under it
 * offered a step the card then did not make. `saidInNote` is the card's line the
 * note has just said, so the card leaves it out. A recovery week, next or now,
 * takes no step up either.
 */
export function plannedWeekWords(note, card, signal, { recoveryWeek = false } = {}) {
  if (!recoveryWeek && (card?.kind !== 'hold' || card.showApply)) return { note, saidInNote: null };
  if (typeof note !== 'string') return { note, saidInNote: null };
  const words = signal > 0 ? note.replace(/, so there is room for a (small|bigger) step up in sets[^.]*\./, ', and your training carries on as planned.') : note;
  return { note: words, saidInNote: words.includes('carries on as planned') ? 'Your plan carries on as planned.' : null };
}

/**
 * 2.2: what came of the last calorie change, in numbers. Null when the outcome
 * is not one a number can speak to; the caller then uses outcomeCopy.
 */
export function calorieFollowUpLine({
  record = null, outcome = null, output = null, nowMs = null,
  figuresWithheld = true, bodyWeightUnits = 'st', energyUnit = 'kcal',
} = {}) {
  if (figuresWithheld || !record || record.kind !== 'calorie_target' || safetySpeaks(output)) return null;
  if (!['improved', 'unchanged', 'worsened'].includes(outcome)) return null;
  const t = output?.trend;
  const before = rateWords(num(record.baseline?.value), num(t?.ewma7), bodyWeightUnits);
  const now = rateWords(t?.coachingRatePct, t?.ewma7, bodyWeightUnits);
  const size = num(record.magnitude);
  const at = num(record.appliedAt);
  if (!before || !now || !size || at == null || num(nowMs) == null) return null;
  const weeks = Math.max(1, Math.round((nowMs - at) / WEEK_MS));
  // An old change stops being news; past eight weeks the plain line is enough.
  if (weeks > 8) return null;
  const verdict = outcome === 'improved'
    ? (trendInBand(t) ? 'That is right where your plan aims.' : 'That is closer to where your plan aims.')
    : outcome === 'worsened' ? 'That is further from where your plan aims.' : 'That is not where your plan aims yet.';
  const moved = before === now ? `is still ${now}` : `has gone from ${before} to ${now}`;
  return `${weeksWord(weeks)} ago your calorie target ${record.direction < 0 ? 'came down' : 'went up'} by ${kcal(size, energyUnit)}. Since then your weight trend ${moved}. ${verdict}`;
}

/** 2.2: a hold that said "we look again" is answered by name the week after. */
export function holdFollowUpLine({ output = null, history = [], weekStart = null, figuresWithheld = true } = {}) {
  if (figuresWithheld || !output || safetySpeaks(output)) return null;
  const prev = (Array.isArray(history) ? history : []).find((h) => num(Number(h?.weekStart)) != null && Number(h.weekStart) < Number(weekStart));
  if (!prev || Math.abs(Number(weekStart) - WEEK_MS - Number(prev.weekStart)) > DAY_MS) return null;
  const waited = prev.trend?.onTarget === false && !prev.adjustments?.calories?.change;
  if (!waited || !trendInBand(output.trend)) return null;
  return 'Last week your weight trend was off the rate your plan aims for, and your coach waited rather than change your calories. This week it is back where your plan aims.';
}

/** The day the next check-in falls on, as "Sunday 3 January": the check-in day of the week after the one reviewed. */
export function nextCheckinDateLabel({ weekStart = null, checkinDay = null, nowMs = null } = {}) {
  const ws = num(weekStart);
  const day = num(checkinDay);
  if (ws == null || day == null || num(nowMs) == null) return null;
  const d = new Date(ws);
  d.setDate(d.getDate() + 7 + ((day + 6) % 7));
  if (d.getTime() + DAY_MS <= nowMs) return null; // an old review promises no date
  return d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }).replace(',', '');
}

/**
 * 2.5: what is coming, before it arrives. At most two, the nearest first. The
 * holiday and the diet break speak of weight and food, so both are withheld.
 */
export function buildEarlyWarnings({
  output = null, nowMs = null, nextWeekIsDeload = false, figuresWithheld = true, recoveryLine = null,
} = {}) {
  const out = [];
  // 2.10: what next week looks like after an illness.
  if (output?.noteFlags?.illness) {
    out.push({ key: 'unwell', text: 'You mentioned feeling unwell. Nothing is added to your training next week, and any exercise you have not done for more than two weeks starts about 10% lighter.' });
  }
  // 2.9: six check-ins read together (bestCoach/sixCheckins.js). Training only, no weight or food.
  if (recoveryLine) out.push({ key: 'recovery_link', text: recoveryLine });
  if (nextWeekIsDeload && !output?.deloadSuggested) {
    out.push({ key: 'recovery_week', text: 'Next week is your recovery week. Expect fewer sets, with the same exercises and the same weights.' });
  }
  if (!figuresWithheld && num(nowMs) != null) {
    const holiday = holidayNear(nowMs);
    if (holiday) {
      out.push({ key: 'holiday', text: `Scale weight is usually up for a few days after ${holiday}. Your coach will not change your calorie target on that week alone.` });
    }
    const weeks = num(output?.holdFacts?.weeksInDeficit);
    if (output?.holdFacts?.phaseIsCut && !output?.dietBreakSuggested && (weeks === 6 || weeks === 7)) {
      out.push({ key: 'diet_break', text: `${weeks === 6 ? 'Two more weeks' : 'One more week'} of this cut and your coach will suggest a short break at maintenance calories, the amount that holds your weight steady.` });
    }
  }
  return out.slice(0, 2);
}

/** Christmas or New Year, when it falls in the next seven days or fell in the last four. */
function holidayNear(nowMs) {
  const day = (offset) => { const d = new Date(nowMs); d.setDate(d.getDate() + offset); return d; };
  for (let i = -4; i <= 7; i += 1) {
    const d = day(i);
    if (d.getMonth() === 11 && d.getDate() === 25) return 'Christmas';
  }
  for (let i = -4; i <= 7; i += 1) {
    const d = day(i);
    if (d.getMonth() === 0 && d.getDate() === 1) return 'New Year';
  }
  return null;
}

/** A new best has to beat the old one by this much, in estimated max, to be worth a line of its own. */
export const RECORD_LINE_MIN_GAIN = 0.02;
export const RUN_LINE_WEEKS = 4;
export const CUT_MILESTONE_PCT = 5;

/**
 * 2.11: one line, with a number, for the few things worth one. Never the size
 * or the speed of a loss: the cut milestone needs the trend inside its planned
 * band, and says the share of the way, never an amount.
 *
 * @param {boolean} trainingSuppressed the plain safety verdict (`suppressed`): then nothing is celebrated at all
 */
export function buildCelebration({
  output = null, history = [], weekStart = null, bestLift = null, cutStartKg = null,
  figuresWithheld = true, trainingSuppressed = true, weightText = (v) => String(v),
} = {}) {
  if (!output || trainingSuppressed || safetySpeaks(output)) return null;
  const t = output.trend;
  if (!figuresWithheld) {
    const start = num(cutStartKg);
    const now = num(t?.ewma7);
    const delta = num(t?.delta);
    if (output.holdFacts?.phaseIsCut && trendInBand(t) && start > 0 && now != null && delta != null) {
      const share = (kg) => ((start - kg) / start) * 100;
      if (share(now) >= CUT_MILESTONE_PCT && share(now - delta) < CUT_MILESTONE_PCT) {
        return { key: 'cut_5pct', text: `Your weight trend is now ${CUT_MILESTONE_PCT}% below where this cut started, and you are still at the rate your plan aims for.` };
      }
    }
    const streak = onTargetWeeks(output, history, weekStart);
    if (streak > 0 && streak % RUN_LINE_WEEKS === 0) {
      return { key: 'on_target_run', text: `${streak} weeks in a row at the rate your plan aims for.` };
    }
  }
  const did = (o) => num(o?.sessionsPlanned) > 0 && num(o?.sessionsCompleted) >= o.sessionsPlanned;
  if (did(output)) {
    const run = 1 + adjacentRun(history, weekStart, did);
    if (run % RUN_LINE_WEEKS === 0) {
      return { key: 'sessions_run', text: `Every planned workout done, ${run} weeks in a row.` };
    }
  }
  const gain = num(bestLift?.gainShare);
  if (bestLift?.isNewBest && gain != null && gain >= RECORD_LINE_MIN_GAIN && num(bestLift.weight) > 0 && num(bestLift.reps) > 0) {
    return { key: 'record', text: `${bestLift.exerciseName}: ${weightText(bestLift.weight)} for ${bestLift.reps}, your best yet.` };
  }
  return null;
}

/** The average of the first week's weigh-ins of a cut, or null when that week is not in the rows held. */
export function cutStartWeight(weights, goalStartDate) {
  const at = goalStartDate == null ? NaN : new Date(goalStartDate).getTime();
  if (!Number.isFinite(at)) return null;
  const first = (Array.isArray(weights) ? weights : [])
    .filter((w) => num(Number(w?.weightKg)) > 0 && Number(w.loggedAt) >= at && Number(w.loggedAt) < at + WEEK_MS)
    .map((w) => Number(w.weightKg));
  return first.length >= 3 ? first.reduce((a, b) => a + b, 0) / first.length : null;
}

/** P18: the diet break, saying what it is and the calories it would be. */
export function dietBreakLine({ weeksInDeficit = null, continuityEvidenced = true, previewKcal = null, energyUnit = 'kcal' } = {}) {
  const weeks = num(weeksInDeficit);
  const since = !continuityEvidenced
    ? `This cut has been set for ${weeks} weeks.`
    : weeks != null && weeks >= 8
      ? `You have been eating below maintenance calories for ${weeks} weeks.`
      : 'You have been eating below maintenance calories for over eight weeks.';
  const amount = num(previewKcal) != null
    ? `One to two weeks at about ${kcal(previewKcal, energyUnit)}, the amount that holds your weight steady,`
    : 'One to two weeks at maintenance calories, the amount that holds your weight steady,';
  return `${since} ${amount} gives you a rest from dieting and makes the next stretch easier to stick to. It is a suggestion, and your target only changes if you tap the button.`;
}

/** Section 7.8: what weeks one and two can already give back. */
export function startingLineText({ weighIns = null, sessions = null, averageText = null, figuresWithheld = true } = {}) {
  if (figuresWithheld || !(num(weighIns) >= 2) || !averageText) return null;
  const trained = num(sessions) > 0 ? ` and trained ${sessions === 1 ? 'once' : `${sessions} times`}` : '';
  return `You weighed in on ${weighIns} mornings${trained}. Your average is ${averageText}. That is your starting line.`;
}
