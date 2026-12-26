/**
 * coachResponse.js
 * The five-part coach response layer (deep audit 2026-06-12, Theme A:
 * OPP-C01 specific acknowledgement, OPP-C06 plain-language trend
 * interpretation, OPP-C02 one cue + forward pull).
 *
 * Pure functions only. No side effects, no DB calls, no I/O, no
 * randomness. Takes the weekly coach output CoachOutputScreen already
 * receives and renders the five-part response elite coaches use:
 *   1. Specific, data-referenced acknowledgement (never generic praise)
 *   2. Plain-language trend interpretation
 *   3. The decision plus the reason (reuses the existing decision data)
 *   4. One tactical cue for the week ahead (deterministic priority)
 *   5. A forward-pull line that anchors the next check-in
 *
 * Voice rules: docs/COACHING_VOICE_SYNTHESIS_LOCKED.md.
 *   - Honesty test on every line: "would this still be true if the user
 *     did nothing but kept logging?"
 *   - Mirror data, never infer state. Numbers before narrative.
 *   - No motivational filler without a data referent. No em dashes.
 *   - British English throughout.
 *
 * ED / calm-mode suppression mirrors the existing surfaces (COMP-004
 * weightTrend.js and the COMP-023 trial banner): under an open
 * ED/wellbeing flag or calm mode, weight-change RATE language is
 * dropped (direction-only copy), weigh-in counts are not surfaced, and
 * no cue asks for daily weighing or tighter food control.
 */

import { trendInBand } from './trendInBand';
import { kgToLb, unitLabel } from './format';
import { checkJargon } from './whyThisTemplates';
import { getLatestEwma, getEwmaSevenDaysAgo } from './weeklyCoach';
import { pairAppliedWithOutcome } from './coachOutcome';

// ---------------------------------------------------------------------------
// Guards
// ---------------------------------------------------------------------------

// Dev-time guard, same pattern as whyThisTemplates.clean(): every exported
// string runs through the shared jargon blocklist, plus a hard block on em
// and en dashes which are banned in all user-facing copy.
function clean(str) {
  if (typeof __DEV__ !== 'undefined' && __DEV__) {
    const { clean: ok, violations } = checkJargon(str);
    if (!ok) {
      throw new Error(`Jargon detected in coach response: "${violations.join(', ')}" in: "${str}"`);
    }
    if (/[–—]/.test(str)) {
      throw new Error(`Em or en dash detected in coach response: "${str}"`);
    }
  }
  return str.trim();
}

function plural(n, word) {
  return `${n} ${word}${n === 1 ? '' : 's'}`;
}

// Ordinal words for the on-target streak sentence. Streaks longer than
// six weeks fall back to the numeric form in buildInterpretation.
const ORDINAL_WORDS = { 2: 'second', 3: 'third', 4: 'fourth', 5: 'fifth', 6: 'sixth' };

// ---------------------------------------------------------------------------
// Part 1: specific, data-referenced acknowledgement
// ---------------------------------------------------------------------------

/**
 * Names something real from THIS week: sessions trained, PRs set,
 * weigh-ins logged, or an answered check-in detail. Never generic
 * praise; every clause is a mirror of logged data, so it stays true
 * whatever the user does next. Returns null when there is genuinely
 * nothing to name (never fabricates).
 *
 * Under suppression (open ED flag or calm mode) weigh-in counts are not
 * surfaced, matching the COMP-023 trial banner rule.
 */
function buildAcknowledgement({ sessionsCompleted, sessionsPlanned, prsThisWeek, weighInsThisWeek, checkin, suppress }) {
  const completed = Number.isFinite(sessionsCompleted) ? sessionsCompleted : 0;
  const planned = Number.isFinite(sessionsPlanned) ? sessionsPlanned : 0;
  const prs = Number.isFinite(prsThisWeek) ? prsThisWeek : 0;
  const weighIns = Number.isFinite(weighInsThisWeek) ? weighInsThisWeek : null;

  const prClause = prs > 0 ? `, with ${prs} new PR${prs === 1 ? '' : 's'}` : '';

  let sessionSentence = null;
  if (planned > 0 && completed >= planned) {
    sessionSentence = planned === 1
      ? `Your workout for the week is in${prClause}.`
      : `All ${planned} workouts in this week${prClause}.`;
  } else if (completed >= 1 && planned > 0) {
    sessionSentence = `${completed} of your ${planned} workouts in this week${prClause}.`;
  } else if (completed >= 1) {
    sessionSentence = `${plural(completed, 'workout')} in the log this week${prClause}.`;
  }

  // Weigh-ins ride along when the logging week was strong, or carry the
  // acknowledgement alone when there was no training. Never under
  // suppression: no weigh-in counts on top of an open flag.
  if (sessionSentence) {
    if (!suppress && weighIns != null && weighIns >= 5) {
      return clean(`${sessionSentence} And ${weighIns} weigh-ins, which is plenty to see how your weight is moving.`);
    }
    return clean(sessionSentence);
  }

  if (!suppress && weighIns != null && weighIns >= 3) {
    return clean(`${plural(weighIns, 'weigh-in')} logged this week. Enough to see how your weight is moving.`);
  }

  if (checkin) {
    const e = checkin.energyScore;
    if (e != null) {
      return clean(`Check-in logged. Energy came in at ${e} of 5.`);
    }
    return clean('Check-in logged.');
  }

  // T8: a fully quiet week is acknowledged calmly, never as a failure
  // (band-not-chain). This is training encouragement, so it suppresses under
  // an open flag or calm mode the same way the activation nudge does.
  if (!suppress && completed === 0) {
    return clean('A quieter week. Your plan is ready whenever you are.');
  }

  return null;
}

// ---------------------------------------------------------------------------
// Part 2: plain-language trend interpretation
// ---------------------------------------------------------------------------

/**
 * Counts how many weeks running the trend has been on target: this week
 * plus consecutive prior outputs (most recent first) whose saved trend
 * was on target.
 */
function onTargetStreak(currentOnTarget, history) {
  if (!currentOnTarget) return 0;
  let streak = 1;
  for (const entry of Array.isArray(history) ? history : []) {
    if (trendInBand(entry?.trend)) streak += 1;
    else break;
  }
  return streak;
}

/**
 * Translates the trend numbers into meaning. Under suppression the rate
 * is dropped entirely and the copy goes direction-only, mirroring the
 * COMP-004 "Your trend" card's flagged branch.
 */
// C2 opt-in science layer (moved here from coachRegister.js, see the
// re-export there): render a plain term with its technical term bracketed
// after it, only on an explicit science opt-in. The plain term always
// leads; the technical term never appears alone. Preference off (the
// default) passes the plain term through untouched.
//
// withScience('weekly target range', 'MEV to MRV', true)
//   -> 'weekly target range (MEV to MRV)'
export function withScience(plainTerm, technicalTerm, showScience = false) {
  const plain = String(plainTerm ?? '').trim();
  // No plain term means no output at all: the technical term may never
  // appear alone, even on an opted-in surface.
  if (!plain || !showScience) return plain;
  const tech = String(technicalTerm ?? '').trim();
  if (!tech) return plain;
  return `${plain} (${tech})`;
}

function buildInterpretation({ output, history, units, suppress, showScience = false }) {
  const trend = output?.trend ?? null;
  const delta = Number.isFinite(trend?.delta) ? trend.delta : null;

  if (suppress) {
    if (delta == null) return null;
    if (delta > 0.01) return clean('Your weight trend has been rising slightly.');
    if (delta < -0.01) return clean('Your weight trend has been drifting down.');
    return clean('Your weight has stayed broadly stable over the past few weeks.');
  }

  if (delta == null) {
    return clean('Not enough weigh-ins yet to see a clear trend in your weight. A few more mornings on the scales will make the trend clearer.');
  }

  const u = unitLabel(units === 'lbs' ? 'lbs' : 'kg');
  // The delta is kilograms; a pound user (the gym unit is 'lbs' only when chosen, F-174) reads it in pounds.
  const abs = units === 'lbs' ? kgToLb(Math.abs(delta)) : Math.abs(delta);
  // T15: the "Show the science" opt-in brackets the technical name after the
  // plain one, exactly as the Settings toggle promises. Off by default.
  const avgTerm = withScience('7-day average', 'EWMA', showScience);
  const lead = abs <= 0.01
    ? `Your ${avgTerm} is level with last week.`
    : `Your ${avgTerm} is ${delta > 0 ? 'up' : 'down'} ${abs} ${u} on last week.`;

  let verdict;
  if (trendInBand(trend)) {
    const streak = onTargetStreak(true, history);
    if (streak >= 2 && streak <= 6) {
      verdict = `That's the ${ORDINAL_WORDS[streak]} week running at the right rate.`;
    } else if (streak > 6) {
      verdict = `That's ${streak} weeks running at the right rate now.`;
    } else {
      verdict = "That's spot on for this phase.";
    }
  } else {
    verdict = "That's off the pace this phase is set for.";
  }

  return clean(`${lead} ${verdict}`);
}

// ---------------------------------------------------------------------------
// Part 3: the decision plus the reason (reuses existing decision data)
// ---------------------------------------------------------------------------

function buildDecision({ output }) {
  if (!output) return null;
  const heldDecisions = Array.isArray(output.heldDecisions) ? output.heldDecisions : [];

  // Safety holds lead and their locked reason strings are reused
  // verbatim; the rich held-decision card carries the full copy.
  const lockout = heldDecisions.find(d => d.type === 'ed_pattern_lockout');
  if (lockout?.reason) return clean(lockout.reason);

  const calories = output.adjustments?.calories ?? null;
  if (calories && Number.isFinite(calories.change) && calories.change !== 0) {
    const dir = calories.change > 0 ? 'up' : 'down';
    const call = `The call this week: calorie target ${dir} ${Math.abs(calories.change)} kcal.`;
    return clean(calories.note ? `${call} ${calories.note}` : call);
  }

  const heldCalories = heldDecisions.find(d => d.type === 'calories' || d.type === 'ffm_floor');
  if (heldCalories?.reason) return clean(heldCalories.reason);

  return output.whyThisWeek ? clean(output.whyThisWeek) : null;
}

// ---------------------------------------------------------------------------
// Part 4: one tactical cue for the week ahead
// ---------------------------------------------------------------------------

/**
 * Exactly one cue, picked by a deterministic priority order (highest
 * leverage first, mirroring the existing buildFocus ladder):
 *
 *   1. Thin weigh-in data       (skipped under suppression: no weight ask)
 *   2. Sleep flagged            (< 6.5 hours)
 *   3. Missed sessions
 *   4. Joint pain flagged
 *   5. Calories untracked       (skipped under suppression: the target is
 *                                not being tuned while a hold is open)
 *   6. Calorie adherence off    ('under' allowed under suppression because
 *                                it matches the safety copy "eat to the
 *                                target, not under it"; 'over' skipped:
 *                                no restraint push on top of an open flag)
 *   7. Default consistency line (safety-worded under suppression)
 */
function buildCue({ output, checkin, weighInsThisWeek, suppress, weightOff = false }) {
  const trend = output?.trend ?? null;
  const delta = Number.isFinite(trend?.delta) ? trend.delta : null;
  const weighIns = Number.isFinite(weighInsThisWeek) ? weighInsThisWeek : null;
  const sessionsCompleted = Number.isFinite(output?.sessionsCompleted) ? output.sessionsCompleted : 0;
  const sessionsPlanned = Number.isFinite(output?.sessionsPlanned) ? output.sessionsPlanned : 0;
  const sleepHours = checkin?.sleepHours ?? null;
  const cals = checkin?.calsAdherence ?? null;

  // 1. Thin weigh-in data: without it nothing else can be read.
  if (!suppress && !weightOff && (delta == null || (weighIns != null && weighIns < 4))) {
    return clean('Log your morning weight each day this week. Every weigh-in makes the next check-in more accurate.');
  }

  // 2. Sleep: the biggest single recovery lever.
  if (sleepHours != null && sleepHours < 6.5) {
    return clean('Sleep will make the biggest difference this week. Aim for 7 hours or more a night.');
  }

  // 3. Sessions.
  if (sessionsPlanned > 0 && sessionsCompleted < sessionsPlanned) {
    return clean(`Get all ${sessionsPlanned} workouts in this week. Doing your workouts week after week makes more difference than any single change to the plan.`);
  }

  // 4. Joint pain.
  if (checkin?.jointPain) {
    // D204 addendum 2 ruling: pain guidance via the app's tools, never lighter loads.
    return clean('If a movement hurts the sore joint, swap it for a pain-free option, or add it under Injuries and limitations so your plan works around it.');
  }

  // 5. Untracked calories.
  if (!suppress && cals === 'untracked') {
    return clean('Log your food this week. Your calorie target can only be adjusted using what you actually eat.');
  }

  // 6. Calorie adherence off target.
  if (cals === 'under') {
    return clean('Eat to the target this week, not under it. The plan is built on the target being hit.');
  }
  if (!suppress && cals === 'over') {
    return clean('Stay inside the calorie target this week. One steady week tells your coach more than a week that goes up and down.');
  }

  // 7. Default.
  // A week with a recovery week in it or ahead of it is not the same week again (founder ruling, 26 Dec 2026).
  if (output?.recoveryWeek && !suppress) return clean(weightOff ? 'Log, train, eat to the target.' : 'Log, train, eat to the target, weigh in.');
  if (weightOff) return clean('Keep the week the same: log, train, eat to the target.');
  if (suppress) {
    return clean('Your work this week: keep logging, keep training, eat to the target, weigh in as normal.');
  }
  return clean('Keep the week the same: log, train, eat to the target, weigh in.');
}

// ---------------------------------------------------------------------------
// Part 5: forward pull
// ---------------------------------------------------------------------------

function buildForward({ output, weighInsThisWeek, checkinDayName, suppress, weightOff = false }) {
  const opener = checkinDayName ? `See you ${checkinDayName}.` : 'See you at the next check-in.';

  if (suppress) {
    return clean(`${opener} The plan is reviewed again at your next weekly review.`);
  }

  const sessionsCompleted = Number.isFinite(output?.sessionsCompleted) ? output.sessionsCompleted : 0;
  const sessionsPlanned = Number.isFinite(output?.sessionsPlanned) ? output.sessionsPlanned : 0;
  const calorieChange = output?.adjustments?.calories?.change ?? 0;
  const delta = Number.isFinite(output?.trend?.delta) ? output.trend.delta : null;
  const weighIns = Number.isFinite(weighInsThisWeek) ? weighInsThisWeek : null;

  let tail;
  if (calorieChange !== 0 && !weightOff) {
    tail = 'The check-in will show how your weight responds to the new target.';
  } else if (sessionsPlanned > 0 && sessionsCompleted < sessionsPlanned) {
    tail = 'Get your workouts in, and the check-in will show how they went.';
  } else if (!weightOff && (delta == null || (weighIns != null && weighIns < 4))) {
    tail = 'Weighing yourself each morning until then makes the check-in more accurate.';
  } else {
    tail = 'Your coach will look at the week and decide what comes next.';
  }

  return clean(`${opener} ${tail}`);
}

// ---------------------------------------------------------------------------
// Part 6: the pre-commitment line + its next-week answer (S1c, "give the coach
// a memory"). The coach names, in advance, the specific thing the next read
// will check; the following week visibly answers it. Presentation only over
// data already persisted; deterministic. Both suppress under an open
// ED/wellbeing flag or calm mode (trend-response language is rate-adjacent).
// ---------------------------------------------------------------------------

/**
 * This week's calorie call as { amount, direction, clamped }, or null when
 * none. `clamped` is true when the ED calorie floor caught the applied change
 * below the proposed one: the proposed figure would overstate the real cut, so
 * callers must drop the number and speak of "the calorie change" instead. The
 * floor only ever clamps cuts (Math.max(floor, current + change)).
 */
export function preCommitmentFacts(output) {
  const cal = output?.adjustments?.calories;
  const change = cal?.change;
  if (!Number.isFinite(change) || change === 0) return null;
  return { amount: Math.abs(change), direction: change < 0 ? 'cut' : 'increase', clamped: !!cal?.clampedToFloor };
}

/**
 * Whether LAST week's applied calorie call has been answered by THIS week's
 * trend, as { amount, direction, onTarget }, or null. Reuses the coachOutcome
 * pairing so this prose and the coaching-history outcome chip can never
 * disagree: null unless last week's calorie call was APPLIED, the two weeks are
 * calendar-consecutive (the pairing's own ~7-day window), and this week carries
 * a boolean trend verdict. Fails safe (null) when weekStartMs is unknown, so it
 * never mislabels a gap in history as "last week".
 */
export function commitmentOutcomeFacts({ output, history = [], weekStartMs } = {}) {
  if (!output || !Number.isFinite(weekStartMs)) return null;
  const prior = Array.isArray(history) ? history[0] : null;
  const cal = prior?.adjustments?.calories;
  const priorChange = cal?.change;
  if (!Number.isFinite(priorChange) || priorChange === 0) return null;
  // Most-recent-first, with the current week stamped so the pairing can verdict
  // the prior week's applied call against this week's trend.
  const desc = [{ ...output, weekStart: weekStartMs }, ...(Array.isArray(history) ? history : [])];
  const pair = pairAppliedWithOutcome(desc).find(
    (p) => p.domain === 'calories' && p.verdictWeekStart === weekStartMs,
  );
  if (!pair) return null;
  // clamped: last week's cut was floor-limited, so its proposed figure would
  // overstate what actually landed. Drop the number in the answer (see facts).
  return {
    amount: Math.abs(priorChange), direction: priorChange < 0 ? 'cut' : 'increase',
    onTarget: pair.onTarget, clamped: !!cal?.clampedToFloor,
  };
}

function buildPreCommitment({ output, checkinDayName, suppress }) {
  if (suppress) return null;
  const facts = preCommitmentFacts(output);
  if (!facts) return null;
  const what = facts.clamped ? "this week's calorie change" : `this ${facts.amount} kcal ${facts.direction}`;
  const when = checkinDayName ? `Next ${checkinDayName}'s check-in` : 'The next check-in';
  return clean(`${when} will show whether your weight responds to ${what}.`);
}

function buildCommitmentAnswer({ output, history, weekStartMs, suppress }) {
  if (suppress) return null;
  const facts = commitmentOutcomeFacts({ output, history, weekStartMs });
  if (!facts) return null;
  const what = facts.clamped ? "Last week's calorie change" : `Last week's ${facts.amount} kcal ${facts.direction}`;
  const verdict = facts.onTarget
    ? 'Your weight has responded, and it is moving at the planned rate again.'
    : 'Your weight has not responded yet, and it is still not moving at the planned rate.';
  return clean(`${what} was the one to watch. ${verdict}`);
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Renders the five-part coach response from the weekly engine output.
 * Deterministic: the same inputs always produce the same strings.
 *
 * @param {object} args
 * @param {object|null} args.output            runWeeklyCoach result (or a persisted coach output row)
 * @param {object|null} args.checkin           weekly_checkins row (camelCase), or null
 * @param {Array}       args.history           previous coach outputs, most recent first, current week excluded
 * @param {number|null} args.weighInsThisWeek  morning weigh-ins logged in the displayed week
 * @param {string}      args.units             'kg' | 'lbs' (labelling only, mirrors weeklyCoach)
 * @param {boolean}     args.edFlagOpen        open ED/wellbeing pattern flag
 * @param {boolean}     args.calmMode          user asked for a calmer experience
 * @param {string|null} args.checkinDayName    'Sunday' etc, for the forward line
 * @returns {{ acknowledgement:?string, interpretation:?string, decision:?string,
 *             cue:?string, forward:?string, suppressed:boolean }}
 */
export function buildCoachResponse({
  output = null,
  checkin = null,
  history = [],
  weighInsThisWeek: _weighInsThisWeek = null,
  units = 'kg',
  edFlagOpen = false,
  calmMode = false,
  checkinDayName = null,
  weekStartMs = null,
  // T15 (comprehension-trust audit 2026-08-06): the Settings "Show the
  // science" opt-in. Notation only: same facts, same decisions, the plain
  // term always leads and the technical term appears bracketed after it.
  showScience = false,
} = {}) {
  const suppress = !!edFlagOpen || !!calmMode;
  // The review did not read the weight (weeklyCoach.js): no weigh-in is counted or asked for, and no weight is spoken of.
  const weightOff = output?.weightReadOff === true;
  const weighInsThisWeek = weightOff ? null : _weighInsThisWeek;

  if (!output) {
    return {
      acknowledgement: null,
      interpretation: null,
      decision: null,
      cue: null,
      forward: null,
      preCommitment: null,
      commitmentAnswer: null,
      suppressed: suppress,
    };
  }

  const acknowledgement = buildAcknowledgement({
    sessionsCompleted: output.sessionsCompleted,
    sessionsPlanned: output.sessionsPlanned,
    prsThisWeek: output.prsThisWeek,
    weighInsThisWeek,
    checkin,
    suppress,
  });

  // Cold start: with not enough data the engine holds everything, so
  // the response shrinks rather than fabricating a trend or a decision.
  // The acknowledgement still names what was really logged, the cue
  // still points at the highest-leverage behaviour, and the forward
  // line still anchors the next check-in.
  if (output.hasEnoughData === false) {
    // Cold start: no calorie call and no trend verdict yet, so both S1c parts
    // are null rather than fabricated.
    return {
      acknowledgement,
      interpretation: null,
      decision: null,
      cue: buildCue({ output, checkin, weighInsThisWeek, suppress, weightOff }),
      forward: buildForward({ output, weighInsThisWeek, checkinDayName, suppress, weightOff }),
      preCommitment: null,
      commitmentAnswer: null,
      suppressed: suppress,
    };
  }

  return {
    acknowledgement,
    interpretation: weightOff ? null : buildInterpretation({ output, history, units, suppress, showScience }),
    decision: buildDecision({ output }),
    cue: buildCue({ output, checkin, weighInsThisWeek, suppress, weightOff }),
    forward: buildForward({ output, weighInsThisWeek, checkinDayName, suppress, weightOff }),
    preCommitment: weightOff ? null : buildPreCommitment({ output, checkinDayName, suppress }),
    commitmentAnswer: weightOff ? null : buildCommitmentAnswer({ output, history, weekStartMs, suppress }),
    suppressed: suppress,
  };
}

// ---------------------------------------------------------------------------
// Free-tier weekly one-liner (founder decision 4c, 2026-06-12)
// ---------------------------------------------------------------------------

/**
 * The single-sentence free version of the weekly read. Uses ONLY data a
 * free user has: completed training sessions plus any logged morning
 * weights. No calorie targets, no macros, no food data, no coaching
 * decision, and no Pro functionality. Direction-only on weight (no
 * rate, no figure, no units), so it can never conflict with the body
 * weight display unit and never surfaces a rate on top of an open flag.
 *
 * Returns null when there is nothing real to say (never fabricates).
 *
 * @param {object} args
 * @param {number}  args.sessionsThisWeek  completed sessions this week
 * @param {Array}   args.morningWeights    [{ weightKg, loggedAt }] recent window (e.g. last 14 days)
 * @param {boolean} args.edFlagOpen        open ED/wellbeing pattern flag
 * @param {boolean} args.calmMode          user asked for a calmer experience
 * @returns {?string}
 */
export function buildFreeCoachLine({
  sessionsThisWeek = 0,
  morningWeights = [],
  edFlagOpen = false,
  calmMode = false,
} = {}) {
  const suppress = !!edFlagOpen || !!calmMode;
  const sessions = Number.isFinite(sessionsThisWeek) ? Math.max(0, Math.round(sessionsThisWeek)) : 0;

  // Direction-only weight trend, suppressed entirely under a flag or
  // calm mode (training-only line instead), matching the COMP-023
  // trial banner's "no weight ask, no counts" rule.
  let weightSentence = null;
  if (!suppress && Array.isArray(morningWeights) && morningWeights.length >= 4) {
    const now = getLatestEwma(morningWeights);
    const prior = getEwmaSevenDaysAgo(morningWeights);
    if (now != null && prior != null) {
      const delta = now - prior;
      weightSentence = delta > 0.01
        ? 'Weight trend is up this week.'
        : delta < -0.01
          ? 'Weight trend is down this week.'
          : 'Weight trend is steady this week.';
    }
  }

  const sessionSentence = sessions > 0
    ? `${plural(sessions, 'workout')} done.`
    : null;

  if (weightSentence && sessionSentence) {
    return clean(`${weightSentence} ${sessionSentence}`);
  }
  if (weightSentence) return clean(weightSentence);
  if (sessionSentence) {
    return clean(`${plural(sessions, 'workout')} in the log this week.`);
  }
  return null;
}
