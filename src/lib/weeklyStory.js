/**
 * weeklyStory.js — Audit §15 item 1: connected weekly story surface.
 *
 * Composes the FOUR strands the app already computes every week into one
 * ordered, calm narrative: train -> eat -> weigh -> decision. This is the
 * fragmentation fix from the 2026-07-08 launch audit (00-full-audit.md §2,
 * "the connected narrative... is real in the data layer... but fragmented
 * across Home banners, Analytics cards, Profile tiles and Check-in"). No new
 * data source, no new engine, no AI, no randomness — this only reads fields
 * the callers already fetch elsewhere:
 *
 *   - training  -> getWeeklySessionStats(userId, weekStart) + getWeeklyPRCount
 *                  (already read together on CoachOutputScreen)
 *   - eating    -> getRecentIntakeSummary(userId) + getNutritionTargets(userId)
 *                  (already read together on CoachOutputScreen)
 *   - body      -> the weekly coach output's own `trend` field (ewma7, delta,
 *                  onTarget, deltaLabel, rateLabel) — the same EWMA-derived
 *                  weight trend runWeeklyCoach already produces, not a fresh
 *                  computation
 *   - decision  -> getLatestCoachOutput(userId): whyThisWeek + heldDecisions,
 *                  the engine's own already-written explanation
 *
 * Pure, deterministic, no I/O. A missing or thin strand degrades to one
 * honest, calm sentence — never a fabricated number, never a crash.
 *
 * ED-safety: `suppress` (open ED-pattern flag OR calm mode OR a failed safety
 * read — fail CLOSED) strips the body strand to direction-only language with
 * no numbers, mirroring the existing suppression contract in
 * `weightTrend.js` (`deriveWeightTrend`'s `edFlagOpen` branch) and
 * `shareCard/greatWeek.js` (`suppress`). Training and eating stay unaffected:
 * neither carries weight/rate numbers, so nothing to strip there.
 */

// Campaign 18: the ONE definition of how many logged days it takes before an
// intake reading may be compared to a target.
import { trendInBand } from './trendInBand';
import { MIN_INTAKE_DAYS, MIN_FULL_INTAKE_DAYS } from './coachContext';
// Wave C item 2 (whole-app coherence campaign 24, 2026-08-17,
// WAVE-C-FINDINGS.md DUPLICATION finding): the ONE adherence-band constant,
// shared with WeeklyCheckInScreen's pre-fill (via deriveCalsAdherence). This
// chapter used to carry its own independent 5% "close" band, so a week could
// read as "Hit it" on the check-in (inside 10%) and "above target" here
// (outside 5%) -- two verdicts about the same seven days. Reusing the same
// constant means the two consumers can no longer disagree about "close".
import { CALS_ADHERENCE_BAND } from './checkinDerive';
// LOC-872 (F-426): figures and dates in the app's one writing style
// (displayFormat.js): "1,625 kcal", "Mon 14 Sep – Sun 20 Sep".
import { formatCount, formatDate, formatDateRange } from './displayFormat';

/**
 * The week the story covers, as a plain range: "Mon 14 Sep – Sun 20 Sep".
 * `weekStartMs` is the local Monday (localWeekStartMs); the Sunday is read in
 * the phone's own days, so a clock change inside the week cannot shift it.
 * Null when there is no usable start.
 * @param {number|string|null} weekStartMs
 * @returns {?string}
 */
export function weekRangeText(weekStartMs) {
  if (weekStartMs == null) return null;
  const startMs = Number(weekStartMs);
  if (!Number.isFinite(startMs)) return null;
  const start = new Date(startMs);
  const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6);
  return formatDateRange(formatDate(start, 'day'), formatDate(end, 'day'));
}

function chapter(key, icon, heading, body, empty = false) {
  return { key, icon, heading, body, empty };
}

function buildTrainingChapter({ sessionStats, prsThisWeek }) {
  const completed = sessionStats?.finished ?? sessionStats?.completed;
  const planned = sessionStats?.planned;
  if (!Number.isFinite(completed) || !Number.isFinite(planned) || planned <= 0) {
    return chapter('training', 'train', 'Training', 'No workouts logged this week yet.', true);
  }
  let body = `You trained ${completed} of ${planned} planned workout${planned === 1 ? '' : 's'} this week.`;
  const prs = Number.isFinite(prsThisWeek) ? prsThisWeek : 0;
  if (prs > 0) {
    body += ` You set ${prs} new PR${prs === 1 ? '' : 's'}.`;
  }
  return chapter('training', 'train', 'Training', body, false);
}

function buildEatingChapter({ intake, targetKcal }) {
  const daysLogged = intake?.daysLogged;
  const avgKcal = intake?.avgKcal;
  if (!Number.isFinite(daysLogged) || daysLogged <= 0 || !Number.isFinite(avgKcal)) {
    return chapter('eating', 'nutrition', 'Eating', intake?.countsFullDays ? 'No full day of food logged in the last 7 days.' : 'No meals logged in the last 7 days.', true);
  }
  let body = `You logged food${intake.countsFullDays ? ' in full' : ''} on ${daysLogged} of the last 7 days, averaging ${formatCount(avgKcal)} kcal a day.`;
  // CAMPAIGN 18 JOB 20 (question 7: "is another consumer capable of saying the
  // opposite?"). It was. On two logged days this chapter said "that's below
  // your 3000 kcal target" while the coaching screen, reading the same week,
  // said there was not enough logging to judge intake at all. Both sentences
  // were about the same seven days and they contradicted each other.
  //
  // The average itself stays - it is an honest statement about the days that
  // WERE logged. What needs the coverage is the CONCLUSION drawn from it, so
  // the above/below verdict now uses the same MIN_INTAKE_DAYS the coaching
  // context uses. One idea of "enough", shared, rather than two.
  const enoughToJudge = daysLogged >= (intake.countsFullDays ? MIN_FULL_INTAKE_DAYS : MIN_INTAKE_DAYS);
  if (!enoughToJudge) {
    body += ' That is not enough days to compare against your target yet.';
  } else if (Number.isFinite(targetKcal) && targetKcal > 0) {
    const diff = avgKcal - targetKcal;
    // Within CALS_ADHERENCE_BAND of target reads as "close to" rather than a
    // hair-splitting over/under, matching the adherence-neutral voice used
    // elsewhere (weeklyCoach's calsAdherence bands, no pass/fail framing).
    // Wave C item 2: this used to be an independent 0.05 (5%), the
    // unreconciled second threshold WAVE-C-FINDINGS.md flagged.
    const closeBand = targetKcal * CALS_ADHERENCE_BAND;
    if (Math.abs(diff) <= closeBand) {
      body += ` That's close to your ${formatCount(targetKcal)} kcal target.`;
    } else if (diff > 0) {
      body += ` That's above your ${formatCount(targetKcal)} kcal target.`;
    } else {
      body += ` That's below your ${formatCount(targetKcal)} kcal target.`;
    }
  }
  return chapter('eating', 'nutrition', 'Eating', body, false);
}

function buildBodyChapter({ trend, hasEnoughWeightData, suppress }) {
  // Body metrics' and Progress' words (lead ruling 2026-12-23). No "N of 7" here: this gate is the coach
  // output's own data check, not their seven-weigh-in count.
  if (!trend || !hasEnoughWeightData) {
    return chapter('body', 'trendUp', 'Weighing in', 'Not enough weigh-ins yet to show which way your weight is going.', true);
  }
  if (suppress) {
    // Direction-only, no numbers, no rate label — same contract as
    // deriveWeightTrend's edFlagOpen branch (weightTrend.js).
    const delta = trend.delta;
    let body;
    if (!Number.isFinite(delta) || Math.abs(delta) < 0.05) {
      body = 'Your weight has stayed broadly stable.';
    } else if (delta > 0) {
      body = 'Your weight trend has been drifting up.';
    } else {
      body = 'Your weight trend has been drifting down.';
    }
    return chapter('body', 'trendUp', 'Weighing in', body, false);
  }
  // Best coach P19: a label is not a sentence. With no change to report, say what is missing and what it buys.
  if (!Number.isFinite(trend.delta)) {
    return chapter('body', 'trendUp', 'Weighing in', 'There are not enough morning weigh-ins this week to show which way your weight is going. Weighing in on 4 or more mornings shows it.', false);
  }
  const label = trend.deltaLabel;
  const body = trendInBand(trend) ? `${label}, on target for your goal.` : `${label}.`;
  return chapter('body', 'trendUp', 'Weighing in', body, false);
}

function buildDecisionChapter({ coachOutput, isCurrentWeek }) {
  if (!coachOutput) {
    return chapter(
      'decision',
      'compass-outline',
      "This week's decision",
      'No coaching decision yet. Complete your first weekly check-in to see one here.',
      true,
    );
  }
  const sentences = [];
  if (coachOutput.whyThisWeek) sentences.push(coachOutput.whyThisWeek);
  const held = Array.isArray(coachOutput.heldDecisions) ? coachOutput.heldDecisions : [];
  for (const h of held) {
    if (h?.reason) sentences.push(h.reason);
  }
  const body = sentences.length ? sentences.join(' ') : 'Your coach kept everything the same this week.';
  // LOC-872 (F-426): the decision is said once, in the engine's own words. A
  // decision from an earlier week used to be pasted behind "From your last
  // coaching decision:"; the heading now says it is the last one instead.
  const heading = isCurrentWeek ? "This week's decision" : 'Your last decision';
  return chapter('decision', 'compass-outline', heading, body, false);
}

/**
 * @param {object} input
 * @param {?string} input.weekLabel - e.g. "Mon 14 Sep – Sun 20 Sep" (weekRangeText output), for the screen header.
 * @param {?{completed:number, planned:number}} input.sessionStats - getWeeklySessionStats result.
 * @param {?number} input.prsThisWeek - getWeeklyPRCount result.
 * @param {?{avgKcal:?number, daysLogged:number}} input.intake - getRecentIntakeSummary result.
 * @param {?number} input.targetKcal - getNutritionTargets(...).targetKcal.
 * @param {?object} input.coachOutput - getLatestCoachOutput result (the full weekly coach output shape).
 * @param {boolean} [input.isCurrentWeek] - true when coachOutput.weekStart matches this calendar week.
 * @param {boolean} [input.suppress] - open ED-pattern flag OR calm mode OR a failed safety read (fail CLOSED).
 * @returns {{weekLabel: ?string, chapters: Array<{key:string, icon:string, heading:string, body:string, empty:boolean}>}}
 */
export function buildWeeklyStory({
  weekLabel = null,
  sessionStats = null,
  prsThisWeek = null,
  intake = null,
  targetKcal = null,
  coachOutput = null,
  isCurrentWeek = false,
  suppress = false,
} = {}) {
  const trend = coachOutput?.trend ?? null;
  const hasEnoughWeightData = !!coachOutput?.hasEnoughData;
  const chapters = [
    buildTrainingChapter({ sessionStats, prsThisWeek }),
    buildEatingChapter({ intake, targetKcal }),
    buildBodyChapter({ trend, hasEnoughWeightData, suppress: !!suppress }),
    buildDecisionChapter({ coachOutput, isCurrentWeek: !!isCurrentWeek }),
  ];
  return { weekLabel: weekLabel ?? null, chapters };
}
