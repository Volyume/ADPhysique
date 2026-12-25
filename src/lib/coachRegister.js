/**
 * coachRegister.js — persona-adaptive coaching register + opt-in science
 * layer (deep audit 2026-06-12, Theme C: C1 + C2; founder decision #2).
 *
 * Contract: docs/COACHING_VOICE_SYNTHESIS_LOCKED.md, Addendum 2026-06-12.
 * This is a RENDERING layer over coachResponse.js, never a second engine:
 * both registers render the SAME facts and the SAME decision from the same
 * deterministic weekly output. Only the prose shape differs.
 *
 *  - Supportive (default, beginner-safe): the existing coachResponse.js
 *    strings, unchanged. Warmer connective prose, plainer terms.
 *  - Precise: denser, figure-led, terser. Labels and numbers lead
 *    ("Sessions: 4 of 4."); connective prose drops away. No new jargon
 *    enters via this register; every string passes the same blocklist.
 *
 * Selection: an explicit user preference (coachTone: 'supportive' |
 * 'precise' | 'automatic', default automatic) always wins. Automatic keys
 * off the profile's experience signals (experienceLevel, trainingAgeYears)
 * and defaults beginner-safe whenever the signal is missing or ambiguous.
 *
 * SAFETY CARVE-OUT (register-blind): under suppression (open ED/wellbeing
 * flag or calm mode) the supportive rendering is returned UNTOUCHED whatever
 * the register or preference. Safety holds, lockout copy and every
 * suppression branch render identically in all registers. Part 3 (the
 * decision) is also register-blind always: its reason strings are locked
 * copy (safety holds reuse them verbatim) and the calorie call is already
 * figure-led.
 *
 * The opt-in science layer (C2) lives here too: `withScience` renders the
 * technical term in brackets AFTER the plain term ("weekly target range
 * (MEV to MRV)") only when the explicit preference is on; the plain term
 * always leads and the technical term never appears alone.
 * `checkJargonScienceOn` is the parallel allowance path: copy OUTSIDE
 * brackets must still pass the full blocklist, so the science-OFF
 * `checkJargon` path is never weakened.
 *
 * Pure functions only. No side effects, no DB, no I/O, no randomness.
 */

import { trendInBand } from './trendInBand';
import { kgToLb, unitLabel } from './format';
import { checkJargon } from './whyThisTemplates';
import { buildCoachResponse, preCommitmentFacts, commitmentOutcomeFacts, withScience } from './coachResponse';

// ---------------------------------------------------------------------------
// Guards (same pattern as coachResponse.clean)
// ---------------------------------------------------------------------------

function clean(str) {
  if (typeof __DEV__ !== 'undefined' && __DEV__) {
    const { clean: ok, violations } = checkJargon(str);
    if (!ok) {
      throw new Error(`Jargon detected in coach register: "${violations.join(', ')}" in: "${str}"`);
    }
    if (/[–—]/.test(str)) {
      throw new Error(`Em or en dash detected in coach register: "${str}"`);
    }
  }
  return str.trim();
}

// ---------------------------------------------------------------------------
// Register selection
// ---------------------------------------------------------------------------

export const TONE_PREFERENCES = Object.freeze(['automatic', 'supportive', 'precise']);

/**
 * Resolve the rendering register from the explicit preference + the
 * profile's experience signals. Beginner-safe by construction: only an
 * explicit 'precise' preference or an unambiguous experienced-lifter
 * signal selects precise; everything else (missing, junk, mixed signals)
 * lands supportive.
 *
 * Automatic rules:
 *  - experienceLevel 'advanced' or 'competitive'  -> precise
 *  - experienceLevel 'beginner' or 'intermediate' -> supportive (the
 *    user's own self-identification outranks training age)
 *  - experienceLevel missing: trainingAgeYears >= 5 -> precise, else
 *    supportive
 */
export function resolveRegister({ coachTone = 'automatic', experienceLevel = null, trainingAgeYears = null } = {}) {
  if (coachTone === 'supportive') return 'supportive';
  if (coachTone === 'precise') return 'precise';
  // Automatic (and any unknown preference value falls through to here).
  if (experienceLevel === 'advanced' || experienceLevel === 'competitive') return 'precise';
  if (experienceLevel === 'beginner' || experienceLevel === 'intermediate') return 'supportive';
  if (experienceLevel == null && Number.isFinite(trainingAgeYears) && trainingAgeYears >= 5) return 'precise';
  return 'supportive';
}

// ---------------------------------------------------------------------------
// Precise renderers — figure-led counterparts of the coachResponse parts.
//
// Each mirrors its supportive builder's branch ladder EXACTLY (the parity
// invariant tests in coachRegister.test.js fail if the ladders drift).
// They are only ever reached when output exists and suppression is off:
// buildRegisteredCoachResponse returns the supportive base untouched in
// every suppressed path, so no `suppress` parameter exists here at all.
// ---------------------------------------------------------------------------

function preciseAcknowledgement({ sessionsCompleted, sessionsPlanned, prsThisWeek, weighInsThisWeek, checkin }) {
  const completed = Number.isFinite(sessionsCompleted) ? sessionsCompleted : 0;
  const planned = Number.isFinite(sessionsPlanned) ? sessionsPlanned : 0;
  const prs = Number.isFinite(prsThisWeek) ? prsThisWeek : 0;
  const weighIns = Number.isFinite(weighInsThisWeek) ? weighInsThisWeek : null;

  const prClause = prs > 0 ? ` PRs: ${prs}.` : '';

  let sessionSentence = null;
  if (planned > 0 && completed >= planned) {
    sessionSentence = `Workouts: ${planned} of ${planned}.${prClause}`;
  } else if (completed >= 1 && planned > 0) {
    sessionSentence = `Workouts: ${completed} of ${planned}.${prClause}`;
  } else if (completed >= 1) {
    sessionSentence = `Workouts: ${completed}.${prClause}`;
  }

  if (sessionSentence) {
    if (weighIns != null && weighIns >= 5) {
      return clean(`${sessionSentence} Weigh-ins: ${weighIns}.`);
    }
    return clean(sessionSentence);
  }

  if (weighIns != null && weighIns >= 3) {
    return clean(`Weigh-ins: ${weighIns}. Enough to see how your weight is moving.`);
  }

  if (checkin) {
    const e = checkin.energyScore;
    if (e != null) return clean(`Check-in logged. Energy: ${e} of 5.`);
    return clean('Check-in logged.');
  }

  // T8: a fully quiet week is acknowledged calmly, never as a failure. This
  // path is reached only with suppression off (see the register-blind path in
  // the resolver), so no flag gate is needed here.
  if (completed === 0) {
    return clean('A quieter week. Your plan is ready when you are.');
  }

  return null;
}

function onTargetStreak(currentOnTarget, history) {
  if (!currentOnTarget) return 0;
  let streak = 1;
  for (const entry of Array.isArray(history) ? history : []) {
    if (trendInBand(entry?.trend)) streak += 1;
    else break;
  }
  return streak;
}

function preciseInterpretation({ output, history, units, showScience = false }) {
  const trend = output?.trend ?? null;
  const delta = Number.isFinite(trend?.delta) ? trend.delta : null;

  if (delta == null) {
    return clean('Weigh-ins: too few to see a clear trend in your weight. Daily weigh-ins make the trend clearer.');
  }

  const u = unitLabel(units === 'lbs' ? 'lbs' : 'kg');
  // The delta is kilograms; a pound user (the gym unit is 'lbs' only when chosen, F-174) reads it in pounds.
  const abs = units === 'lbs' ? kgToLb(Math.abs(delta)) : Math.abs(delta);
  // T15: same science opt-in as the supportive register's interpretation.
  const avgTerm = withScience('7-day average', 'EWMA', showScience);
  const lead = abs <= 0.01
    ? `${avgTerm}: level with last week.`
    : `${avgTerm}: ${delta > 0 ? 'up' : 'down'} ${abs} ${u} on last week.`;

  let verdict;
  if (trendInBand(trend)) {
    const streak = onTargetStreak(true, history);
    verdict = streak >= 2
      ? `Your weight has moved at the planned rate for ${streak} weeks in a row.`
      : 'Your weight is moving at the planned rate for this phase.';
  } else {
    verdict = 'Your weight is not moving at the planned rate for this phase.';
  }

  return clean(`${lead} ${verdict}`);
}

function preciseCue({ output, checkin, weighInsThisWeek }) {
  const trend = output?.trend ?? null;
  const delta = Number.isFinite(trend?.delta) ? trend.delta : null;
  const weighIns = Number.isFinite(weighInsThisWeek) ? weighInsThisWeek : null;
  const sessionsCompleted = Number.isFinite(output?.sessionsCompleted) ? output.sessionsCompleted : 0;
  const sessionsPlanned = Number.isFinite(output?.sessionsPlanned) ? output.sessionsPlanned : 0;
  const sleepHours = checkin?.sleepHours ?? null;
  const cals = checkin?.calsAdherence ?? null;

  // 1. Thin weigh-in data.
  if (delta == null || (weighIns != null && weighIns < 4)) {
    return clean('Log morning weight daily. Each weigh-in makes the next check-in more accurate.');
  }
  // 2. Sleep.
  if (sleepHours != null && sleepHours < 6.5) {
    return clean('Sleep: under target. Aim for 7 hours or more a night.');
  }
  // 3. Sessions.
  if (sessionsPlanned > 0 && sessionsCompleted < sessionsPlanned) {
    return clean(`Workouts: ${sessionsCompleted} of ${sessionsPlanned}. Get all ${sessionsPlanned} in this week.`);
  }
  // 4. Joint pain.
  if (checkin?.jointPain) {
    return clean('Joint flagged. Swap any movement that hurts it for a pain-free option.');
  }
  // 5. Untracked calories.
  if (cals === 'untracked') {
    return clean('Food logs: missing. Your calorie target can only be adjusted using what you actually eat.');
  }
  // 6. Calorie adherence off target.
  if (cals === 'under') {
    return clean('Intake: under target. Eat to the target, not under it.');
  }
  if (cals === 'over') {
    return clean('Intake: over target. Stay inside it this week.');
  }
  // 7. Default.
  return clean('Hold the week steady: log, train, eat to the target, weigh in.');
}

function preciseForward({ output, weighInsThisWeek, checkinDayName }) {
  const opener = checkinDayName ? `Next check-in: ${checkinDayName}.` : 'Next check-in: as scheduled.';

  const sessionsCompleted = Number.isFinite(output?.sessionsCompleted) ? output.sessionsCompleted : 0;
  const sessionsPlanned = Number.isFinite(output?.sessionsPlanned) ? output.sessionsPlanned : 0;
  const calorieChange = output?.adjustments?.calories?.change ?? 0;
  const delta = Number.isFinite(output?.trend?.delta) ? output.trend.delta : null;
  const weighIns = Number.isFinite(weighInsThisWeek) ? weighInsThisWeek : null;

  let tail;
  if (calorieChange !== 0) {
    tail = "Next week's check-in will show how your weight responds to the new target.";
  } else if (sessionsPlanned > 0 && sessionsCompleted < sessionsPlanned) {
    tail = "That check-in will show how this week's workouts went.";
  } else if (delta == null || (weighIns != null && weighIns < 4)) {
    tail = 'Weighing yourself each morning makes the next check-in more accurate.';
  } else {
    tail = 'Your coach looks at the week then and decides what comes next.';
  }

  return clean(`${opener} ${tail}`);
}

// S1c precise renderers. Same facts (shared preCommitmentFacts /
// commitmentOutcomeFacts), figure-led prose; they self-null on the same facts
// as the supportive builders, so structural parity holds.
function precisePreCommitment({ output, checkinDayName }) {
  const facts = preCommitmentFacts(output);
  if (!facts) return null;
  const what = facts.clamped ? "this week's calorie change" : `the ${facts.amount} kcal ${facts.direction}`;
  const when = checkinDayName ? `Next ${checkinDayName}` : 'Next week';
  return clean(`${when}: the check-in shows whether your weight responds to ${what}.`);
}

function preciseCommitmentAnswer({ output, history, weekStartMs }) {
  const facts = commitmentOutcomeFacts({ output, history, weekStartMs });
  if (!facts) return null;
  const label = facts.clamped ? 'Last calorie change' : `Last change, ${facts.amount} kcal ${facts.direction === 'increase' ? 'more' : 'less'} a day`;
  const verdict = facts.onTarget
    ? 'your weight is now moving at the planned rate.'
    : 'your weight has not responded yet and is not moving at the planned rate.';
  return clean(`${label}: ${verdict}`);
}

// ---------------------------------------------------------------------------
// Public API — the registered five-part response
// ---------------------------------------------------------------------------

/**
 * buildCoachResponse, rendered in the resolved register.
 *
 * Takes the exact buildCoachResponse args plus the register inputs
 * ({ coachTone, experienceLevel, trainingAgeYears }). Returns the same
 * shape plus `register`, the register actually RENDERED (under suppression
 * this is always 'supportive', whatever was resolved: the safety carve-out
 * is register-blind).
 *
 * Structural parity is guaranteed by construction: a precise part renders
 * only where the supportive part rendered (same nullness, same cold-start
 * shrink), and part 3 (the decision) is carried over byte-identical.
 */
export function buildRegisteredCoachResponse({
  coachTone = 'automatic',
  experienceLevel = null,
  trainingAgeYears = null,
  ...args
} = {}) {
  const base = buildCoachResponse(args);
  const register = resolveRegister({ coachTone, experienceLevel, trainingAgeYears });

  // Register-blind paths: suppression, no output, a review that did not read the weight, or supportive resolved.
  if (base.suppressed || !args.output || args.output.weightReadOff === true || register !== 'precise') {
    return { ...base, register: 'supportive' };
  }

  const { output, checkin = null, history = [], weighInsThisWeek = null, units = 'kg', checkinDayName = null, weekStartMs = null, showScience = false } = args;

  return {
    acknowledgement: base.acknowledgement != null
      ? preciseAcknowledgement({
        sessionsCompleted: output.sessionsCompleted,
        sessionsPlanned: output.sessionsPlanned,
        prsThisWeek: output.prsThisWeek,
        weighInsThisWeek,
        checkin,
      })
      : null,
    interpretation: base.interpretation != null
      ? preciseInterpretation({ output, history, units, showScience })
      : null,
    decision: base.decision, // register-blind always (locked reason strings)
    cue: base.cue != null
      ? preciseCue({ output, checkin, weighInsThisWeek })
      : null,
    forward: base.forward != null
      ? preciseForward({ output, weighInsThisWeek, checkinDayName })
      : null,
    preCommitment: base.preCommitment != null
      ? precisePreCommitment({ output, checkinDayName })
      : null,
    commitmentAnswer: base.commitmentAnswer != null
      ? preciseCommitmentAnswer({ output, history, weekStartMs })
      : null,
    suppressed: base.suppressed,
    register: 'precise',
  };
}

// ---------------------------------------------------------------------------
// C2 — opt-in science layer
// ---------------------------------------------------------------------------

/**
 * withScience moved to coachResponse.js (T15, comprehension-trust audit
 * 2026-08-06): the interpretation composers there are its first real call
 * sites, and coachRegister already imports coachResponse, so defining it
 * here would have forced an import cycle. Re-exported so every existing
 * import path (and coachRegister.test.js) keeps working.
 */
export { withScience };

/**
 * The parallel allowance path for science-ON copy: every character OUTSIDE
 * round brackets must still pass the full jargon blocklist (and the em/en
 * dash ban applies everywhere, brackets included). The science-OFF
 * `checkJargon` is untouched and never weakened; this is a separate check
 * used only on explicit opt-in surfaces.
 *
 * @returns {{ clean: boolean, violations: string[] }}
 */
export function checkJargonScienceOn(str) {
  const s = String(str ?? '');
  if (/[–—]/.test(s)) {
    return { clean: false, violations: ['em or en dash'] };
  }
  // Strip bracketed segments (non-nested, the only form withScience emits),
  // then run the full blocklist over what remains.
  const outside = s.replace(/\([^()]*\)/g, ' ');
  return checkJargon(outside);
}
