/**
 * "Great week" detection + weekly-recap share-card params.
 * Blueprint: docs/blueprint-great-week-share-card-2026-06-22.md
 *
 * Pure functions, no side effects. Maps a Precision Coaching weekly output to
 * (a) whether the week warrants an opt-in "share your week" prompt, and (b) the
 * ED-safe params for the recap card.
 *
 * Founder decisions 2026-06-22:
 *  - warm "Textbook Week" coach voice;
 *  - Pro-gated (enforced at the screen, not here).
 *
 * Founder correction 2026-06-22 (SUPERSEDES the earlier "qualitative-only
 * weight" call): the card MUST celebrate the real achievement — the actual
 * weight lost/gained and the PRs — because that is what the user is proud of and
 * what makes the card worth sharing. A tick celebrates nothing. The real number
 * is shown because the card only ever fires on a verified-SAFE, on-target week
 * (isGreatWeek already gates rapid-loss / FFM-floor / ED-flag), so we only put a
 * number on the card when the progress has been confirmed safe and on target.
 *
 * SAFETY (unchanged): a week is never "great"/shareable while any ED-safety
 * signal is open, and when `suppress` is set (ED-pattern flag OR calm mode) the
 * card carries no weight/progress language at all — only the controllable,
 * self-referential wins (sessions, PRs, recovery). Never a comparison to others;
 * never reward overshoot (off-target weeks don't qualify in the first place).
 */

import { trendInBand } from '../trendInBand';
import { kgByReps, loadIn, isPoundUnit } from '../format';

const HEADLINE = 'Textbook Week';

// A week is never celebratable while a safety signal is open, regardless of the
// positives (mirrors the engine's own hard gates).
function safetyClear(o) {
  return !o?.edPatternFired && !o?.ffmFloorHeld && !o?.rapidWeightLossFlag;
}

/**
 * Should we offer the opt-in "share your week" prompt?
 * @returns {{ great: boolean, reasons: string[] }}
 */
export function isGreatWeek(output) {
  const o = output || {};
  if (!o.hasEnoughData) return { great: false, reasons: [] };
  if (!safetyClear(o)) return { great: false, reasons: [] };

  const onTarget = trendInBand(o.trend);
  const planned = Number(o.sessionsPlanned) || 0;
  const completed = Number(o.sessionsCompleted) || 0;
  const hitSessions = planned > 0 && completed >= Math.ceil(planned * 0.75);
  const prs = Number(o.prsThisWeek) || 0;
  const recoveryGood = o.recoveryFlag === 'normal';
  const noDeload = o.deloadSuggested !== true;

  // Core: on-target + showed up + no deload needed, plus at least one standout
  // (a PR or clean recovery). All self-referential and within the user's control.
  const great = onTarget && hitSessions && noDeload && (prs > 0 || recoveryGood);

  const reasons = [];
  if (great) {
    if (prs > 0) reasons.push('pr');
    if (hitSessions) reasons.push('sessions');
    if (onTarget) reasons.push('onTarget');
    if (recoveryGood) reasons.push('recovery');
  }
  return { great, reasons };
}

/**
 * Build the params the weekly-recap card renderer consumes.
 *
 * The hero is the user's real goal achievement — the actual weight lost/gained
 * this week — shown because the card only fires on a safe, on-target week. Under
 * `suppress` every number/progress surface is dropped to the bare wins.
 *
 * @param {object} output  the coach output
 * @param {object} opts
 * @param {boolean} opts.suppress   ED-pattern flag OR calm mode active. Drops the
 *   weight progress hero, the best-lift hero AND all weight/progress language.
 * @param {boolean} opts.includeProgress  user toggle (default true). When false,
 *   the weight progress hero + progress coach-line are dropped — the best-lift
 *   hero is NOT (independent surfaces).
 * @param {string}  opts.units      'kg' | 'lbs' (gym unit, labels the best lift)
 * @param {string}  opts.bodyWeightUnits 'st' | 'kg' | 'lbs' (the scale figure's unit; st prints as lbs)
 * @param {boolean} opts.isSquare   1:1 (true) vs 9:16 story (false)
 * @param {string}  opts.weekLabel  e.g. "Week 4 · Moderate cut"
 * @param {string}  opts.dateFormatted
 * @param {object}  opts.bestLift   { exerciseName, weight, reps, isNewBest } or null.
 */
export function buildWeeklyRecapParams(output, { suppress = false, includeProgress = false, units = 'kg', bodyWeightUnits = 'kg', isSquare = true, weekLabel = '', dateFormatted = '', bestLift = null } = {}) {
  const o = output || {};
  const planned = Number(o.sessionsPlanned) || 0;
  const completed = Number(o.sessionsCompleted) || 0;
  const prs = Number(o.prsThisWeek) || 0;
  const recoveryGood = o.recoveryFlag === 'normal';
  const onTarget = trendInBand(o.trend);
  const delta = Number(o.trend?.delta);
  const hasWeight = o.trend?.delta != null && Number.isFinite(delta);
  // D228 item 3 (founder, 2026-10-15): the weight change prints in the
  // person's own body-weight unit. `units` is the gym unit (kg or lbs) and
  // labels the best lift; the scale figure follows bodyWeightUnits: kg as
  // kg, stones and lbs both as lbs to one decimal (a week's change is too
  // small to read in stones), the same reading the coach screen's chip gives.
  const weightInLbs = bodyWeightUnits !== 'kg';
  // The unit word: "1 lb", "1.5 lb", "0.7 kg" (pounds are "lb" singular and plural).
  const unitWord = () => (weightInLbs ? 'lb' : 'kg');
  const magnitude = (kg) => (weightInLbs
    ? Math.round(Math.abs(kg) * 2.2046226218 * 10) / 10
    : Math.round(Math.abs(kg) * 10) / 10);

  // The real weight achievement is the hero — shown when on target, not
  // safety-suppressed, and not toggled off. (The card only fires on-target, so
  // this never celebrates overshoot.) Progress language follows the same gate.
  // Weight is celebrated ONLY when the goal is a cut and the week actually lost
  // weight on target (founder 2026-06-22): a number with no heading is
  // meaningless, and a cut is the only goal where the scale moving down IS the
  // win. So the hero gets an explicit heading ("weight lost this week") + the
  // magnitude ("0.7 kg") + the goal status ("right on target"). Bulk/recomp/
  // maintenance never put a scale number on the card.
  const isCut = /cut/i.test(String(o.goalPhase || ''));
  const lostWeight = delta < -0.01;
  const showProgress = hasWeight && onTarget && isCut && lostWeight && !suppress && includeProgress;
  const abs = magnitude(delta);

  // The hero is the single biggest win, always with an explicit heading so the
  // number is never bare. Priority: the cut weight loss (the goal) → otherwise
  // the best lift → otherwise the PRs. The best lift is force-stripped under
  // suppress (a lift weight is a number).
  let bestLiftBlock = suppress ? null : (bestLift || null);
  let hero = null;
  if (showProgress) {
    hero = { heading: 'weight lost this week', value: `${abs} ${unitWord(abs)}`, context: 'right on target' };
  } else if (bestLiftBlock && bestLiftBlock.weight) {
    // Promote the best lift to the hero on non-cut weeks; don't also render it as
    // the feature block below.
    hero = {
      heading: String(bestLiftBlock.exerciseName || 'best lift'),
      value: kgByReps(bestLiftBlock.weight, bestLiftBlock.reps, { units: bestLiftBlock.units || units, noLoad: null }),
      context: bestLiftBlock.isNewBest ? 'new personal record' : 'your best set this week',
    };
    bestLiftBlock = null;
  } else if (prs > 0) {
    hero = { heading: prs === 1 ? 'personal record' : 'personal records', value: String(prs), context: 'set this week' };
  }

  // The feature block keeps its weight in STORED kilograms (bestLift.js); the
  // card draws a figure with its label and never converts, so a pound reader's
  // block is converted here, like the hero above (F-174).
  if (bestLiftBlock && bestLiftBlock.weight && isPoundUnit(units)) {
    bestLiftBlock = { ...bestLiftBlock, weight: loadIn(bestLiftBlock.weight, units), units: 'lb' };
  }

  const stats = [];
  if (prs > 0) stats.push({ label: prs === 1 ? 'PR' : 'PRs', value: String(prs) });
  if (planned > 0) stats.push({ label: 'Workouts', value: `${completed}/${planned}` });
  if (recoveryGood) stats.push({ label: 'Recovery', value: 'Strong' });

  return {
    cardType: 'weekly',
    isSquare,
    tierLabel: HEADLINE,
    weekLabel,
    dateFormatted,
    // The headline achievement: cut weight loss, else best lift, else PRs.
    hero,
    // The best lift as a secondary feature block — only when it isn't the hero.
    bestLift: bestLiftBlock,
    stats: stats.slice(0, 4),
    // Name the weight only when the hero shows it (on target, safe, not toggled
    // off) — never on an off-target week.
    coachLine: buildCoachLine({ completed, planned, prs, recoveryGood, delta, unitWord, magnitude, showWeight: showProgress }),
  };
}

// The coach voice: plain second-person British declaratives, numbers before
// narrative, no jargon — matching weeklyCoach.js's "what's working" lines
// ("You hit all 4 of your sessions", "You set 2 new PRs this week"). Names the
// real weight change. The tier headline already says "Textbook Week", so the
// line doesn't repeat it.
function buildCoachLine({ completed, planned, prs, recoveryGood, delta, unitWord, magnitude, showWeight }) {
  const clauses = [];
  clauses.push(
    planned > 0 && completed >= planned
      ? `You hit all ${planned} workouts`
      : `You hit ${completed} of your ${planned} workouts`,
  );
  if (prs > 0) clauses.push(`set ${prs} new PR${prs === 1 ? '' : 's'}`);
  // The real weight change — only when the hero shows it (on target, safe, not
  // suppressed); never on an off-target week or under calm mode / an ED flag.
  if (showWeight) {
    const a = magnitude(delta);
    clauses.push(delta < -0.01 ? `lost ${a} ${unitWord(a)}` : delta > 0.01 ? `gained ${a} ${unitWord(a)}` : 'held steady');
  }
  if (recoveryGood) clauses.push('recovery was strong');

  // Join British-style: "a, b, c and d." (no Oxford comma).
  const rest = clauses.slice(1);
  let line = clauses[0];
  if (rest.length === 1) line += ` and ${rest[0]}`;
  else if (rest.length > 1) line += `, ${rest.slice(0, -1).join(', ')} and ${rest[rest.length - 1]}`;
  return `${line}.`;
}

export const GREAT_WEEK_HEADLINE = HEADLINE;

/**
 * The weekly recap data the share card is built from (release audit N-01): the stored engine output with its
 * completed count replaced by the lifter-facing finished count (LOC-1118, an ended-early session counts), the same
 * figure the week rows print. Without a finished count the output is used as it stands.
 */
export function weeklyRecapDataFor(output, sessionsFinished) {
  return sessionsFinished != null ? { ...output, sessionsCompleted: sessionsFinished } : output;
}
