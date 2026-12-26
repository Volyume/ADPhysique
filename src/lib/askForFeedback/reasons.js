/**
 * reasons.js: one plain sentence for why the coach set a lift the way it did ("Ask for feedback", founder 24 Dec 2026).
 *
 * The engine decides; this only reads. `decisionFromPacket` asks the engine's own resolver again with the evidence as it
 * stood at the START of the lift, because the decision itself is not stored after a session: only the rep range asked
 * for is saved on each set. `reasonSentence` turns a decision into words. With no decision there is no sentence, and the
 * caller says only what the plan asked for. Nothing here invents a reason.
 *
 * Why not explainRecommendation (livePrescription.js), which already explains a target? Its text is for the lifter in the
 * middle of a set: it is always in kilograms, says "you" and "today", and can name joint pain, which must never leave
 * the phone. So the DECISION is reused and the words are written here, shorter and in the first person.
 *
 * Pure: no I/O, no clock, no store.
 */
import {
  PROVENANCE, LAYOFF_DAYS, assembleEvidencePacket, resolveSetPrescription, discountOutliers, preBreakLoad, decisionEvidence,
} from '../livePrescription';
import { kg, NBSP } from '../format';

const DAY_MS = 86400000;
const EVIDENCE_WINDOW_MS = 45 * DAY_MS; // the engine's own window (assembleEvidencePacket)

const num = (v) => (v != null && v !== '' && Number.isFinite(Number(v)) ? Number(v) : null);
const same = (a, b) => a != null && b != null && Math.abs(a - b) < 0.001;

/** The person's own effort rating in the words the rating control shows, never the engine's name for it. Null when unrated. */
const EFFORT_WORDS = { 1: 'very easy', 2: 'easy', 3: 'moderate', 4: 'hard', 5: 'brutal' };
export const effortWord = (rating) => EFFORT_WORDS[num(rating)] ?? null;

/** How the text names the workout: on the day it was done it is "today", on any other day "this workout". */
export const TODAY = { it: 'today', its: "today's", during: 'today', rating: 'today' };
export const ANOTHER_DAY = { it: 'this workout', its: "this workout's", during: 'in this workout', rating: 'for this workout' };

/** Set types the engine never sets a target for: they are shown, never judged. */
const NOT_JUDGED = new Set(['warmup', 'dropset', 'myo_reps', 'rest_pause']);
export const setTypeOf = (s) => s?.setType ?? s?.set_type ?? 'straight';
export const repsOf = (s) => num(s?.actualReps ?? s?.actual_reps ?? s?.reps);
export const isJudgedSet = (s) => !NOT_JUDGED.has(setTypeOf(s)) && (s?.evidenceClass ?? s?.evidence_class ?? null) == null;

/** A stored kilogram load in the person's gym unit, with an ordinary space so it pastes cleanly. */
export function loadText(kgValue, units) {
  return kg(kgValue, { units }).split(NBSP).join(' ');
}

function topOf(session, assisted) {
  const rows = session?.working || [];
  if (!rows.length) return null;
  const weights = rows.map((w) => w.weight);
  const weight = assisted ? Math.min(...weights) : Math.max(...weights);
  return { weight, reps: Math.max(...rows.filter((w) => w.weight === weight).map((w) => w.reps)) };
}

const atStart = (packet) => ({ ...packet, today: { working: [], overrideLoad: null, overrideReps: null } });
const withoutShortened = (packet) => ({ ...packet, history: packet.history.map((s) => ({ ...s, shortened: false })) });
const withoutJointFlag = (packet) => ({ ...packet, soreRecovery: null, history: packet.history.map((s) => ({ ...s, jointFlag: false })) });

/**
 * What the engine decided for the first working set of a lift, worked out again from its evidence packet.
 *
 * `before` is the session's start. If the packet holds a session from that moment or later (a past workout opened from
 * History, where the newer ones took its places) the evidence is not what the coach saw, so there is no decision.
 *
 * @param {object|null} packet  an assembleEvidencePacket result, built with `now` at the session's start
 * @param {{ before?: number|null }} [opts]
 * @returns {object|null} { code, weightKg, repsTarget, repsMin, repsMax, fromWeightKg, topReps, previousMatched,
 *   basisAt, lastSkipped, rated, layoffDays, eased, privateHold, recoverySets, authoredPhase, assisted, source: 'rebuilt' }, plus `firstBack` (the first normal
 *   session after a break that already has another session since) and `towardsKg` (the weight from before the break)
 *   `rated` is the person's own effort rating (1 to 5) of the session it worked from, or null;
 *   `easedAside` counts the sessions since that one which were eased on purpose; `easedApart` says an off day, another rep
 *   range ('other') or a recovery week ('recovery') came since too, so it was not simply the session before;
 *   `easedBetween` says one lies between the last two sessions it counted, or after them;
 *   `basisAt` is the session it worked from; `lastSkipped` says that was not the latest one (an off day it leaves out).
 */
export function decisionFromPacket(packet, { before = null } = {}) {
  if (!packet || !Array.isArray(packet.history)) return null;
  if (before != null && packet.history.some((s) => s.at >= before)) return null;
  if (['duration', 'distance'].includes(packet.exercise?.exerciseType)) return null; // the engine sets no target for these
  const p = decisionEvidence(atStart(packet)); // without a session eased on purpose, when the engine looks past one
  const rx = resolveSetPrescription(p, 1);
  const assisted = p.exercise?.loadSemantics === 'assisted';
  const usable = discountOutliers(p.history.filter((s) => s.comparable));
  const top = topOf(usable[0], assisted);
  const prior = topOf(usable[1], assisted);
  // Past the 45-day evidence window nothing is comparable, but the eased return still starts from the last set.
  const last = top ?? topOf(p.history[0], assisted);
  const basisAt = (top ? usable[0] : p.history[0])?.at ?? null;
  const asideSince = (p.easedAside ?? []).filter((s) => basisAt != null && s.at > basisAt);
  const aside = asideSince.length;
  const adjacent = basisAt === (p.history[0]?.at ?? null);
  const layoffDays = num(p.senior?.layoffDays);
  const tweak = p.senior?.readinessTweak;
  const eases = !!tweak?.reduces && Number.isFinite(tweak.loadFactor) && tweak.loadFactor < 1;
  const targets = p.senior?.isDeload && Array.isArray(p.senior.deloadTargets) && p.senior.deloadTargets.length
    ? p.senior.deloadTargets : null;
  // Another answer without that fact: another rule, or the wait before a big step in place of this hold.
  const heldApart = (other) => other.provenance !== rx.provenance || (!!other.nextStepKg && !rx.nextStepKg);
  return {
    code: rx.provenance,
    weightKg: rx.weight,
    repsTarget: rx.repsTarget,
    repsMin: rx.repsBand.min,
    repsMax: rx.repsBand.max,
    fromWeightKg: last?.weight ?? null,
    topReps: last?.reps ?? null,
    previousMatched: !!top && !!prior && same(top.weight, prior.weight) && top.reps === prior.reps,
    basisAt,
    rated: num(top ? usable[0]?.difficulty : null),
    lastSkipped: basisAt != null && (!adjacent || aside > 0),
    ...(aside ? { easedAside: aside } : {}),
    ...(aside && !adjacent ? { easedApart: 'other' } : {}),
    ...(aside && adjacent && asideSince.some((s) => s.besideRecovery) ? { easedApart: 'recovery' } : {}),
    ...(prior && (p.easedAside ?? []).some((s) => s.at > usable[1].at) ? { easedBetween: true } : {}),
    layoffDays: layoffDays != null && layoffDays > LAYOFF_DAYS ? layoffDays : null,
    ...(p.senior?.firstBack ? { firstBack: true } : {}),
    ...(rx.provenance === PROVENANCE.LOAD_ADVANCE_AFTER_BREAK ? { towardsKg: preBreakLoad(p) } : {}),
    eased: eases ? (tweak.because === 'athlete_reentry_choice' ? 'reentry' : 'readiness') : null,
    // A hold that exists only because joint pain was reported: held is said, why is not.
    privateHold: !!(p.history[0]?.jointFlag || p.soreRecovery)
      && heldApart(resolveSetPrescription(withoutJointFlag(p), 1)),
    // A hold that exists only because fewer sets were done last time by choice (D320).
    ...(rx.provenance === PROVENANCE.HOLD_BUILDING_RANGE && p.history.some((s) => s.shortened)
      && heldApart(resolveSetPrescription(withoutShortened(p), 1)) ? { shortHeld: true } : {}),
    // Held because the kit's next weight is more than a tenth heavier: which one that is.
    ...(rx.nextStepKg ? { nextStepKg: rx.nextStepKg } : {}),
    // The weight as the logger shows it: a kilogram load from last time is a loadable pound one to a person in pounds.
    recoverySets: targets ? targets.map((t, i) => ({ weightKg: resolveSetPrescription(p, i + 1).weight ?? num(t.weight), reps: num(t.reps) })) : null,
    authoredPhase: p.authored?.phase ?? null,
    assisted,
    source: 'rebuilt',
  };
}

/**
 * The hand-over from the logger to the summary: what the coach asked for when each lift was opened, kept by exercise id.
 * Plain data, so it can travel as a route parameter. Each value is a decisionFromPacket shape with source 'recorded'
 * (code, weightKg, repsTarget and the facts the sentence needs). The logger calls this as each working set is logged, with
 * the packet as it stood before that set: only the first set of a lift is an opening, so later calls change nothing.
 *
 * @param {Object<string, object>} openings  what is held so far
 * @param {string} exerciseId
 * @param {object|null} packet  the live packet, before the set being logged
 * @returns {Object<string, object>} the same object when there is nothing to add
 */
export function rememberOpeningDecision(openings, exerciseId, packet) {
  const held = openings ?? {};
  if (!exerciseId || held[exerciseId] || !packet || packet.today?.working?.length) return held;
  const decision = decisionFromPacket(packet);
  return decision ? { ...held, [exerciseId]: { ...decision, source: 'recorded' } } : held;
}

/**
 * A rebuilt decision is dropped when the phone recorded something else: a first set kept exactly as the screen filled it
 * in (entry_typed 0) at a different weight means the coach showed that weight, not this one.
 */
export function decisionContradicted(decision, firstSet) {
  if (decision?.source !== 'rebuilt' || decision.weightKg == null || !firstSet) return false;
  const typed = firstSet.entryTyped ?? firstSet.entry_typed;
  const kept = typed === 0 || typed === false;
  return kept && num(firstSet.weight) != null && !same(num(firstSet.weight), decision.weightKg);
}

/**
 * What the engine would open this lift with next time, from the same evidence plus today's sets.
 *
 * Next time is a week on, or `asOf` (now) when that is later: a workout opened a month afterwards is answered with the
 * break since, eased as the logger would ease it if the person trained now.
 *
 * @param {object|null} packet  today's packet (as for decisionFromPacket)
 * @param {{ exerciseId?: string, sets: object[], at: number, difficulty?: number|null, weekRir?: number|null, jointDiscomfort?: number|null, shortened?: boolean, asOf?: number|null }} today
 * @returns {object|null} a decision, or null when there is nothing to work from
 */
export function nextDecisionFromPacket(packet, { sets, at, difficulty = null, weekRir = null, jointDiscomfort = null, shortened = false, asOf = null }) {
  // A recovery week is never evidence for the next target, and after a finished block the person chooses what is next.
  if (!packet || !Array.isArray(packet.history) || packet.senior?.isDeload || packet.senior?.blockFinished || num(at) == null) return null;
  // An authored plan's build-up weeks hold the weight; the week after may not, so nothing is promised from one.
  if (packet.authored && packet.authored.phase !== 'growth') return null;
  const now = Math.max(num(at) + 7 * DAY_MS, num(asOf) ?? 0); // a week on is the usual gap
  // Counted from the last set, as the logger counts it (ActiveWorkoutScreen's history load).
  const lastSet = sets.reduce((m, s) => Math.max(m, num(s?.createdAt ?? s?.created_at) ?? 0), 0) || num(at);
  const gap = Math.floor((now - lastSet) / DAY_MS);
  const { history } = assembleEvidencePacket({
    exercise: packet.exercise,
    prescription: packet.prescription,
    rawHistory: [{ at, difficulty, weekRir, jointDiscomfort, shortened, sets }],
    now,
  });
  if (!history.length || !history[0].working.length) return null;
  // Today was the return after a break, so the next session steps on from it, as it will when the phone reads it back.
  if (packet.senior?.layoffDays > LAYOFF_DAYS) history[0].afterBreak = true;
  // Lowered by today's readiness answer: the next session looks past it, as it will from the answer stored with the
  // workout. (The "ease back in" choice is not stored, so the phone cannot do the same for it.)
  const tweak = packet.senior?.readinessTweak;
  if (tweak?.reduces && tweak.loadFactor < 1 && tweak.because !== 'athlete_reentry_choice') history[0].eased = true;
  const read = [history[0], ...[...packet.history, ...(packet.older ?? [])].map((s) => (now - s.at > EVIDENCE_WINDOW_MS ? { ...s, comparable: false, pastWindow: !!(s.comparable || s.pastWindow), stale: true } : s))];
  const next = decisionFromPacket({
    ...packet,
    senior: { isDeload: false, deloadTargets: null, blockFinished: false, readinessTweak: null, layoffDays: gap > LAYOFF_DAYS ? gap : null },
    history: read.slice(0, 3),
    older: read.slice(3),
  });
  // Where the engine would look past today's session (a light day beside heavier ones), nothing is said about next time.
  return next && next.weightKg > 0 && (!next.lastSkipped || (next.easedAside && next.easedApart !== 'other')) ? next : null;
}

/**
 * One plain sentence, in the first person, for a decision. Null when the decision carries nothing true to say.
 * @param {object|null} d
 * @param {string} [units]
 * @param {object} [day]  TODAY or ANOTHER_DAY
 */
export function reasonSentence(d, units = 'kg', day = TODAY) {
  if (!d) return null;
  const wt = (n) => loadText(n, units);
  const reason = mainReason(d, wt);
  const aside = d.easedAside && d.fromWeightKg != null && !d.privateHold && !d.recoverySets && (reason || d.eased) ? asideSentence(d, wt) : null;
  const main = [aside, reason].filter(Boolean).join(' ') || null;
  if (!d.eased || d.recoverySets) return main;
  const eased = d.eased === 'reentry'
    ? `I asked to ease back in, so it made ${day.it} a little lighter on purpose.`
    : 'My answer about how I felt before the session lowered the weight a little, on purpose.';
  return main ? `${main} ${eased}` : eased;
}

function asideSentence(d, wt) {
  const load = d.assisted ? `${wt(d.fromWeightKg)} of help` : wt(d.fromWeightKg);
  if (d.easedApart) return `${d.easedAside === 1 ? 'A recent session was' : 'Recent sessions were'} eased on purpose, so it worked from an earlier one: ${load}.`;
  return d.easedAside === 1
    ? `My last session was eased on purpose, so it worked from the one before it: ${load}.`
    : `My last ${['two', 'three', 'four', 'five'][d.easedAside - 2] ?? d.easedAside} sessions were eased on purpose, so it worked from the one before them: ${load}.`;
}

function mainReason(d, wt) {
  const range = d.repsMin === d.repsMax ? `${d.repsMin}` : `${d.repsMin} to ${d.repsMax}`;
  const when = d.lastSkipped ? 'in the last session it counted' : 'last time';
  const best = d.topReps != null && d.fromWeightKg != null ? `my best set ${when} was ${d.topReps} reps` : null;
  const up = d.weightKg != null && d.fromWeightKg != null && !same(d.weightKg, d.fromWeightKg)
    ? { from: wt(d.fromWeightKg), to: wt(d.weightKg) } : null;
  const harder = !!up && (d.assisted ? d.weightKg < d.fromWeightKg : d.weightKg > d.fromWeightKg);
  const loaded = d.weightKg > 0;
  const topped = d.authoredPhase ? 'Every set at my top weight reached' : 'My best set reached';

  if (d.privateHold) return 'Weight held on purpose, for a reason I have kept private.';
  if (d.recoverySets) {
    const first = d.recoverySets[0];
    return same(first?.weightKg, d.fromWeightKg)
      ? `Recovery week: the same weight as ${d.easedAside ? 'the last session it counted' : 'last time'} for less work, on purpose.`
      : 'Recovery week: less work on purpose.';
  }
  if (d.layoffDays != null && up && d.code !== PROVENANCE.USER_CHOICE_RESPECTED) {
    const gone = d.firstBack
      ? `A ${d.layoffDays}-day break from this lift, and this was my first normal session back in this rep range`
      : `${d.layoffDays} days since I last did this lift`;
    return d.assisted
      ? `${gone}, so it gave more help on purpose (${up.to}, was ${up.from}).`
      : `${gone}, so it eased the weight on purpose (${up.to}, was ${up.from}).`;
  }

  switch (d.code) {
    case PROVENANCE.FIRST_TIME_BAND:
      return d.weightKg != null
        ? 'First time logging this lift, so there was no history and the plan gave a starting weight.'
        : 'First time logging this lift, so there was no history to set a weight from and I chose my own.';
    case PROVENANCE.MATCH_LOAD_ADD_REP:
      if (d.authoredPhase && d.authoredPhase !== 'growth') return 'An early build-up week in the plan, so the weight is held while reps build.';
      if (!loaded) return best ? `${capital(best)}, inside the range, so it is building reps.` : null;
      if (best && d.topReps >= d.repsMax) {
        return d.authoredPhase
          ? `${capital(best)}, but not every set got there, so it kept the weight.`
          : `${capital(best)}, but another set at that weight fell below ${range}, so it kept the weight.`;
      }
      if (d.previousMatched) {
        return `${d.lastSkipped || d.easedBetween ? 'My best set was the same in the last two sessions it counted' : 'My best set has been the same for two sessions or more'}. The weight is held on purpose until ${d.authoredPhase ? 'every set reaches' : 'my best set reaches'} the top of the range.`;
      }
      return best ? `${capital(best)}, inside the range, so it kept the weight and is building reps first.` : null;
    case PROVENANCE.HOLD_BUILDING_RANGE:
      if (!loaded) return best && d.topReps < d.repsMin ? `${capital(best)}, below ${range}, so it is rebuilding reps.` : null;
      if (d.authoredPhase === 'reduction') return 'Recovery week: weight held and reps restarted low, on purpose.';
      if (d.nextStepKg) return `${topped} the top of the range ${when}, but the next weight this kit loads is ${wt(d.nextStepKg)}, so more reps come first.`;
      if (d.shortHeld) return `${topped} the top of the range ${when}, but I chose to do fewer sets that day, so it held the weight on purpose.`;
      if (best && d.topReps < d.repsMin) {
        return `${capital(best)}, below ${range}, so it held the weight on purpose to rebuild. It lowers it only after two such sessions.`;
      }
      return 'Weight held on purpose while reps build.';
    case PROVENANCE.LOAD_ADVANCE_RANGE_TOPPED:
      if (!harder) return null; // an easing took the step back off: the easing is what is said
      return d.assisted
        ? `${topped} the top of the range ${when}, so it took some help away (${up.to}, was ${up.from}) and reps restart from ${d.repsMin}.`
        : `${topped} the top of the range ${when}, so it raised the weight (${up.to}, was ${up.from}) and reps restart from ${d.repsMin}.`;
    case PROVENANCE.LOAD_ADVANCE_AFTER_BREAK:
      if (!harder) return null;
      return `Stepping back up after my break: ${up.to}${d.assisted ? ' of help' : ''}, was ${up.from}${towards(d, wt)}. ${topped} the top of the range ${when}.`;
    case PROVENANCE.HOLD_EFFORT_UNKNOWN:
      return `${topped} the top of the range ${when} but I did not rate the effort, so it held the weight.`;
    case PROVENANCE.HOLD_EFFORT_VERY_HARD:
      return `${topped} the top of the range ${when} but ${effortWord(d.rated) ? `I rated that session ${effortWord(d.rated)}` : 'my effort rating was high'}, so it held the weight on purpose.`;
    case PROVENANCE.LOAD_DROP_CONSECUTIVE_MISS:
      if (!up) return null;
      return d.assisted
        ? `${missedTwice(d)} fell below the range, so it gave more help (${up.to}, was ${up.from}) to rebuild reps.`
        : `${missedTwice(d)} fell below the range, so it lowered the weight (${up.to}, was ${up.from}) to rebuild reps.`;
    case PROVENANCE.SENIOR_RECOVERY_HOLD:
      return d.layoffDays != null
        ? `${d.layoffDays} days since I last did this lift, so it did not raise the weight.`
        : `My training block has finished, so it asked for no more than ${d.easedAside ? 'I did in that session' : 'last time'}.`;
    case PROVENANCE.INSUFFICIENT_EVIDENCE:
      return 'There was no recent session in this rep range to set a target from.';
    default:
      return null;
  }
}

const missedTwice = (d) => (d.easedBetween ? 'The last two sessions it counted' : 'Two sessions in a row');

/** ", towards the 100 kg I lifted before it", or that the step is back to it. */
function towards(d, wt) {
  if (d.towardsKg == null) return '';
  if (same(d.towardsKg, d.weightKg)) return ', the same as before it';
  return `, towards the ${wt(d.towardsKg)} I ${d.assisted ? 'used' : 'lifted'} before it`;
}

const capital = (s) => s[0].toUpperCase() + s.slice(1);

/** The same reason in a few words, for a lift shortened to one line. Null when there is nothing deliberate to flag. */
export function reasonTag(d) {
  if (!d) return null;
  if (d.privateHold) return 'weight held on purpose';
  if (d.recoverySets) return 'recovery week';
  if (d.layoffDays != null) return 'eased after a break';
  if (d.eased) return 'eased on purpose';
  switch (d.code) {
    case PROVENANCE.FIRST_TIME_BAND: return 'first time on this lift';
    case PROVENANCE.LOAD_ADVANCE_RANGE_TOPPED: return 'harder than last time';
    case PROVENANCE.LOAD_ADVANCE_AFTER_BREAK: return 'stepping back up after a break';
    case PROVENANCE.LOAD_DROP_CONSECUTIVE_MISS: return 'eased to rebuild reps';
    case PROVENANCE.MATCH_LOAD_ADD_REP:
    case PROVENANCE.HOLD_BUILDING_RANGE:
    case PROVENANCE.HOLD_EFFORT_UNKNOWN:
    case PROVENANCE.HOLD_EFFORT_VERY_HARD:
    case PROVENANCE.SENIOR_RECOVERY_HOLD: return 'weight held on purpose';
    default: return null;
  }
}

/**
 * What the coach will ask for next time, in a few words. Null when it cannot be said. The engine works from the weight
 * lifted today, whoever chose it, so `plannedKg` (passed when the person chose another weight) is named beside it.
 */
export function nextSentence(d, units = 'kg', { plannedKg = null, day = TODAY } = {}) {
  const ask = nextAsk(d, units, day);
  if (!ask || d.easedAside || plannedKg == null || same(plannedKg, d.fromWeightKg)) return ask;
  return `the coach works from the ${loadText(d.fromWeightKg, units)} I used ${day.during}, not the planned ${loadText(plannedKg, units)}, so ${ask}`;
}

function nextAsk(d, units, day) {
  if (!d || d.weightKg == null) return null;
  const to = loadText(d.weightKg, units);
  const load = d.assisted ? `${to} of help` : to;
  if (d.easedAside) return d.privateHold ? `ask for ${load}.` : `ask for ${load}, worked out from an earlier session because ${day.it} was eased on purpose.`;
  if (d.layoffDays != null) return `${same(d.weightKg, d.fromWeightKg) ? 'keep' : 'ease to'} ${load}, because of the break since I last did this lift.`;
  if (d.privateHold) return `keep ${load}.`;
  switch (d.code) {
    case PROVENANCE.LOAD_ADVANCE_RANGE_TOPPED: return `move to ${load}, the normal step on from ${day.its} ${loadText(d.fromWeightKg, units)}, starting at ${d.repsMin} reps.`;
    case PROVENANCE.LOAD_ADVANCE_AFTER_BREAK: return `move to ${load}, stepping back up after my break${towards(d, (n) => loadText(n, units))}, starting at ${d.repsMin} reps.`;
    case PROVENANCE.LOAD_DROP_CONSECUTIVE_MISS: return `ease to ${load} and rebuild reps.`;
    case PROVENANCE.HOLD_BUILDING_RANGE:
      if (d.nextStepKg) return `keep ${load} and add reps first, because the next weight this kit loads is ${loadText(d.nextStepKg, units)}.`;
      return d.shortHeld ? `keep ${load}, because I chose to do fewer sets ${day.during}.` : `keep ${load} and rebuild reps.`;
    case PROVENANCE.HOLD_EFFORT_UNKNOWN: return `keep ${load}, or a step harder if I rate ${day.it} moderate or easier.`;
    case PROVENANCE.HOLD_EFFORT_VERY_HARD: return `keep ${load}, because ${effortWord(d.rated) ? `I rated ${day.it} ${effortWord(d.rated)}` : `of my effort rating ${day.rating}`}.`;
    case PROVENANCE.MATCH_LOAD_ADD_REP: return `keep ${load} and add reps.`;
    default: return null;
  }
}
