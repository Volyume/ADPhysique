/**
 * buildFeedbackPrompt.js: the text a person sends to ChatGPT or Claude from a finished workout ("Ask for feedback",
 * founder 24 Dec 2026). Volyume calls no model: this returns text, and the person shares it themselves.
 *
 * A general model that sees only numbers calls a recovery week too light and an eased return a regression. So the text
 * carries what the plan asked for and why, what was done, the sessions the coach worked from and what it does next, then
 * a fenced question and ground rules. It never asks for praise, and a poor session is stated plainly.
 *
 * Privacy: only the fields named below are read. Workout and set notes, the workout's name, sleep, energy, soreness, joint
 * ratings, injuries, food and photos are never read into the text, whatever a caller passes. Body weight goes in only with
 * `includeBodyWeight`. Safety: closed while the wellbeing safety state withholds figures, and when it is unknown.
 *
 * Pure: no I/O, no clock, no store.
 */
import { withholdsFiguresWiderChain } from '../safetyState';
import { deficitHoldReason } from '../nutritionEngine';
import { formatBodyWeight } from '../units';
import { formatLoggedSet } from '../workoutHelpers';
import { isToFailure, TO_FAILURE_LABEL } from '../toFailure';
import { recordDetailText } from '../pastSessionSummary';
import { PROVENANCE } from '../livePrescription';
import {
  decisionFromPacket, decisionContradicted, nextDecisionFromPacket, reasonSentence, reasonTag, nextSentence,
  TODAY, ANOTHER_DAY, loadText, isJudgedSet, setTypeOf, repsOf, effortWord,
} from './reasons';

export const MAX_CHARS = 3000; // was 2,500: at that length a three-lift poor session lost its history and its next lines
const DAY_MS = 86400000;
const HISTORY_PER_LIFT = 3;
const EXPERIENCE = { beginner: 'beginner', intermediate: 'intermediate', advanced: 'advanced' };
const SET_LABEL = { dropset: 'drop set', myo_reps: 'myo-reps', rest_pause: 'rest-pause' };

const num = (v) => (v != null && v !== '' && Number.isFinite(Number(v)) ? Number(v) : null);
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const listOf = (items) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`);

/** One line, plain characters: a name a person typed can never start a new line or carry a dash we do not use. */
export function plain(text, max = 200) {
  return String(text ?? '')
    .replace(/\s*\u2014\s*/g, ', ')
    .replace(/\u2013/g, '-')
    .replace(/\s*\u00d7\s*/g, ' x ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}

function setLoad(set, lift, units) {
  const w = num(set.weight);
  if (!(w > 0)) return 'bodyweight';
  const load = loadText(w, units);
  if (lift.loadSemantics === 'assisted') return `${load} of help`;
  if (lift.loadSemantics === 'per_hand') return `${load} each hand`;
  if (lift.loadSemantics === 'added_bodyweight' || lift.exerciseType === 'weighted_bodyweight') return `${load} added`;
  return load;
}

/** "60 kg x 10, 10, 9; 55 kg x 8": sets in the order done, one load named once. */
export function setsText(sets, lift, units) {
  const type = lift.exerciseType || 'weight_reps';
  if (type === 'duration' || type === 'distance') {
    return sets.map((s) => plain(formatLoggedSet(s, units, type).text).replace(' · ', ' in ')).join(', ');
  }
  const groups = [];
  for (const s of sets) {
    const load = type === 'reps_only' ? null : setLoad(s, lift, units);
    const label = isToFailure(s) ? TO_FAILURE_LABEL.toLowerCase() : SET_LABEL[setTypeOf(s)] ?? null;
    const last = groups[groups.length - 1];
    if (last && last.load === load && last.label === label) last.reps.push(repsOf(s) ?? 0);
    else groups.push({ load, label, reps: [repsOf(s) ?? 0] });
  }
  return groups.map((g) => {
    const reps = g.load ? `${g.load} x ${g.reps.join(', ')}` : `${g.reps.join(', ')} reps`;
    return g.label ? `${reps} (${g.label})` : reps;
  }).join('; ');
}

const workingSets = (rows) => (Array.isArray(rows) ? rows : []).filter((s) => s && setTypeOf(s) !== 'warmup');

/** What the plan asked for on one lift, and how what was done compares with it. Facts only; the words come later. */
function readLift(lift, { startedAt, planned, recovery, opening }) {
  const sets = workingSets(lift.sets);
  const judged = sets.filter(isJudgedSet);
  const timed = lift.exerciseType === 'duration' || lift.exerciseType === 'distance';
  let decision = lift.decision ?? opening ?? decisionFromPacket(lift.packet ?? null, { before: startedAt });
  const contradicted = decisionContradicted(decision, judged[0]);
  // A circuit station, an explosive lift or drop sets alone get no target from the engine, so there is none to explain.
  if (contradicted || !judged.length) decision = null;
  // The latest session on the phone may be one the coach leaves out, such as a recovery week.
  const latest = (Array.isArray(lift.history) ? lift.history : []).reduce((m, h) => (num(h?.at) < startedAt ? Math.max(m, num(h.at)) : m), 0);
  if (decision?.basisAt != null && latest > decision.basisAt) decision = { ...decision, lastSkipped: true };

  const rx = planned ? lift.prescription ?? null : null;
  // In a recovery week with no target on hand, the lift's usual range is not what was asked for: it is neither shown nor judged.
  const unknownTarget = recovery && !decision?.recoverySets?.length && decision?.authoredPhase !== 'reduction';
  const repsMin = unknownTarget ? null : num(rx?.repsMin ?? decision?.repsMin);
  const repsMax = num(rx?.repsMax ?? decision?.repsMax) ?? repsMin;
  const setCount = num(rx?.sets);
  // A recovery week asks for fewer reps than the lift's usual range, so its sets are judged against that week's own target.
  const floorAt = (i) => {
    const target = decision?.recoverySets?.length
      ? decision.recoverySets[Math.min(i, decision.recoverySets.length - 1)].reps : null;
    return target != null ? Math.min(target, repsMin) : repsMin;
  };
  const measured = !!rx && !timed && repsMin != null;
  const below = measured ? judged.filter((s, i) => (repsOf(s) ?? 0) < floorAt(i)).length : 0;
  const missing = rx && setCount != null
    ? Math.max(0, setCount - sets.filter((s) => setTypeOf(s) !== 'dropset').length) : 0;

  // Only a weight the person chose counts as departing from the plan: until they type one, later sets are the coach's too.
  const asked = decision?.recoverySets?.[0]?.weightKg ?? decision?.weightKg ?? null;
  const first = judged[0];
  const typed = first?.entryTyped ?? first?.entry_typed; // unknown on older sets: then nothing is claimed
  let weight = null;
  if (rx && !timed && asked > 0 && first && (typed === 1 || typed === true) && num(first.weight) != null) {
    const gap = num(first.weight) - asked;
    if (Math.abs(gap) > 0.01) weight = (gap < 0) === (decision.assisted !== true) ? 'easier' : 'harder';
  }
  const kept = judged.length > 1 && judged.every((s) => (s.entryTyped ?? s.entry_typed) === 0);
  const coachChanged = !!rx && !decision?.recoverySets && kept && judged.some((s) => num(s.weight) !== num(first.weight));

  return {
    lift, name: plain(lift.name, 60) || 'Exercise', sets, rx, decision, contradicted, unknownTarget, repsMin, repsMax, setCount, asked,
    judgedCount: measured ? judged.length : 0, below, missing, weight, coachChanged,
    met: !!rx && below === 0 && missing === 0 && weight !== 'easier',
    history: (Array.isArray(lift.history) ? lift.history : [])
      .map((h) => ({ at: num(h?.at), recoveryWeek: !!h?.recoveryWeek, sets: workingSets(h?.sets) }))
      .filter((h) => h.at != null && h.at < startedAt && h.sets.length)
      .sort((a, b) => b.at - a.at)
      .slice(0, HISTORY_PER_LIFT),
  };
}

function planLine(r, units) {
  if (!r.rx) return null;
  const { decision: d, lift } = r;
  const count = r.setCount != null ? plural(r.setCount, 'set') : 'working sets';
  if (lift.exerciseType === 'duration' || lift.exerciseType === 'distance') return `Plan: ${count}.`;
  const at = r.asked > 0 ? ` at ${setLoad({ weight: r.asked }, lift, units)}` : '';
  if (d?.recoverySets?.length) {
    const reps = d.recoverySets.slice(0, r.setCount ?? undefined).map((s) => s.reps).filter((n) => n != null);
    if (reps.length) return `Plan: ${count}${at} for ${[...new Set(reps)].length === 1 ? reps[0] : reps.join(', ')} reps.`;
  }
  if (r.repsMin == null) return `Plan: ${count}${at}.`;
  const range = r.repsMin === r.repsMax ? `${r.repsMin}` : `${r.repsMin} to ${r.repsMax}`;
  // The engine's own target for the first set, so repeating last time's reps is not mistaken for all it asked for.
  const aim = d?.repsTarget > r.repsMin ? `, aiming for ${d.repsTarget} on the first set` : '';
  return `Plan: ${count} of ${range}${at}${aim}.`;
}

function resultNote(r) {
  const notes = [];
  if (r.below) notes.push(`${r.below} of ${plural(r.judgedCount, 'set')} below the planned reps`);
  if (r.missing) notes.push(`${plural(r.missing, 'planned set')} not done`);
  if (r.weight === 'easier') notes.push('easier weight than planned, my choice');
  if (r.weight === 'harder') notes.push('harder weight than planned, my choice');
  if (r.coachChanged) notes.push('the coach changed the weight between sets, from how the sets were going');
  return notes.length ? ` (${notes.join('; ')})` : '';
}

/** How long before this workout: "7 days ago" on the day itself, "7 days before" on any later one. */
const daysAgo = (at, startedAt, day) => {
  const days = Math.max(0, Math.round((startedAt - at) / DAY_MS));
  if (day === TODAY) return days === 0 ? 'earlier today' : `${plural(days, 'day')} ago`;
  return days === 0 ? 'earlier that day' : `${plural(days, 'day')} before`;
};

// askCoach/facts.js reads the labels below ("Purpose of today:" or "Purpose of this workout:", "Why:", "Did:", " | " and
// the rest) and the section keys: change both together.
function liftText(r, i, { units, startedAt, historyKept, next, short, day }) {
  const did = setsText(r.sets, r.lift, units);
  if (short) {
    const tag = reasonTag(r.decision);
    return `${i + 1}. ${r.name}: ${did}. Met the plan${tag ? ` (${tag})` : ''}.`;
  }
  const lines = [`${i + 1}. ${r.name}`];
  const plan = planLine(r, units);
  if (plan) lines.push(plan);
  if (r.rx) {
    const why = r.unknownTarget ? 'Recovery week: less work on purpose.' : reasonSentence(r.decision, units, day);
    if (why) lines.push(`Why: ${why}`);
    if (num(r.lift.setDelta)) lines.push(`The coach ${r.lift.setDelta < 0 ? 'took off' : 'added'} ${plural(Math.abs(r.lift.setDelta), 'set')} for ${day.it}.`);
  } else if (r.lift.added) {
    lines.push('Not in the plan: I added it.');
  }
  lines.push(`Did: ${did}${resultNote(r)}.`);
  const past = r.history.slice(0, historyKept);
  if (past.length) {
    lines.push(`Before: ${past.map((h) => `${setsText(h.sets, r.lift, units)} (${daysAgo(h.at, startedAt, day)}${h.recoveryWeek ? ', recovery week' : ''})`).join(' | ')}`);
  }
  if (next) lines.push(`Next normal session: ${next}`);
  return lines.join('\n');
}

/** "Short on time" is said with the purpose, or a workout cut down on purpose reads as a poor one. */
function purposeText(plan, reads, day) {
  const text = purposeOf(plan, reads, day);
  return plan.shortened ? `${text} I had less time, so I chose a shorter version. What I left out was my choice, not missed.` : text;
}

function purposeOf(plan, reads, day) {
  const label = `Purpose of ${day.it}:`;
  const week = num(plan.week);
  const weeks = num(plan.weeks);
  const place = week != null ? `, week ${week}${weeks != null ? ` of ${weeks}` : ''} of my training block` : '';
  if (plan.recovery === 'planned') {
    return `${label} planned recovery week${place}. It is lighter on purpose, so I recover from the hard weeks before it. It is not meant to be hard.`;
  }
  if (plan.recovery === 'adaptive') {
    return `${label} a lighter session${place}. The coach eased training on purpose.`;
  }
  const returning = reads.filter((r) => r.rx && r.decision && (r.decision.layoffDays != null || r.decision.eased === 'reentry'));
  if (returning.length && returning.length * 2 >= reads.length) {
    return `${label} ease back in after a break${place}. Lighter than before on purpose. Each session that goes well then closes about half the gap to my old weight, never more than a tenth of that weight at a time. These steps are bigger than a normal increase because they are weights I have already lifted.`;
  }
  if (reads.every((r) => r.decision?.code === PROVENANCE.FIRST_TIME_BAND)) {
    return `${label} first time on these lifts${place}. The aim is to find starting weights, so there is no history to compare with.`;
  }
  // A readiness answer lowered most lifts a little. Said here, or "normal training" at lighter weights reads as a bad
  // day. The answer itself is never named: only that it eased the weights.
  const lowered = reads.filter((r) => r.rx && r.decision && r.decision.eased === 'readiness' && !r.decision.recoverySets);
  if (lowered.length && lowered.length * 2 >= reads.length) {
    return `${label} normal training${place}, a little lighter on purpose, after my answer about how I felt before starting.`;
  }
  return `${label} normal training${place}.`;
}

function resultText(reads, skipped, shortened) {
  const planned = reads.filter((r) => r.rx);
  const judged = planned.reduce((n, r) => n + r.judgedCount, 0);
  const below = planned.reduce((n, r) => n + r.below, 0);
  const missing = planned.reduce((n, r) => n + r.missing, 0);
  const easier = planned.filter((r) => r.weight === 'easier').length;
  const facts = [];
  if (below) facts.push(`${below} of ${plural(judged, 'set')} finished below the planned reps, on ${planned.filter((r) => r.below).length} of ${plural(planned.length, 'lift')}`);
  if (missing) facts.push(`${plural(missing, 'planned set')} not done`);
  if (skipped.length) facts.push(`planned but not done at all: ${listOf(skipped)}`);
  if (easier) facts.push(`I used an easier weight than planned on ${plural(easier, 'lift')}`);
  if (!facts.length && planned.some((r) => r.unknownTarget || r.setCount == null)) return null; // not enough on hand to say it was met
  if (!facts.length) return planned.length ? `Result: all ${shortened ? 'the sets of the shorter version' : 'planned sets'} done, inside the planned reps.` : null;
  return judged > 0 && below * 2 >= judged
    ? `Result: a poor session against the plan. ${capital(facts.join('; '))}.`
    : `Result: ${facts.join('; ')}.`;
}

const capital = (s) => s[0].toUpperCase() + s.slice(1);
const lowerFirst = (s) => s.slice(0, 1).toLowerCase() + s.slice(1);

const INTRO_PLANNED = 'Please give me honest feedback on a workout. My plan comes from Volyume, a training app whose coach follows fixed rules (not an AI) and uses my full training history. You see only what is below. Under "Why", "it" is that coach.';
const INTRO_BLANK = 'Please give me honest feedback on a workout. This was not a planned workout: I chose the exercises and sets myself.';

/** The logger fills in a weight from the person's last time even with no plan, so the weights are not all their own choice. */
function blankIntro(reads) {
  const loaded = reads.filter((r) => num(r.sets[0].weight) > 0);
  const suggested = loaded.filter((r) => r.lift.suggestedWeight).length;
  if (!suggested) return INTRO_BLANK;
  return `${INTRO_BLANK} ${suggested === loaded.length
    ? 'The app suggested each starting weight from my last time.'
    : 'The app suggested the starting weight from my last time on some lifts.'}`;
}

// What livePrescription.js requires (nextSessionOpeningLoad; authoredOpeningLoad for an authored plan), in at most three
// short sentences a person can read in the preview. "Can", because an unrated session needs more: the lift's own "Why" or
// "Next" line says so where it held the weight. Keep them in step.
function ruleText(reads) {
  const plans = reads.filter((r) => r.rx).map((r) => r.lift.packet?.authored ?? (r.decision?.authoredPhase ? {} : null));
  if (!plans.length) return null;
  const house = plans.some((a) => !a);
  const own = plans.some(Boolean);
  const top = `the top of the range${plans.some((a) => a?.repsFirst) ? ' (20 reps first on some small lifts)' : ''}`;
  let raises = `In normal weeks the coach can raise the weight once my best set at my top weight reaches ${top}.`;
  if (own) raises = `In growth weeks the coach can raise the weight once every set at my top weight reaches ${top}.`;
  if (own && house) raises = `The coach can raise the weight once my best set at my top weight reaches ${top}; on the plan's own lifts, every set must.`;
  const stops = house ? 'It will not if another set at that weight is below the range, or if I rate the effort too hard.' : 'It will not if I rate the effort too hard.';
  return `${raises} ${stops} It lowers the weight only to ease me on purpose, or when my best set is below the range two sessions running.`;
}

const SINCE = 'I have trained since this workout, so what came next has already happened.';

/** What would help next time is asked only while there is still a next time. */
function questionText(planned, day, since) {
  const ask = planned ? `given what ${day.it} was meant to do, how well did I carry it out` : 'what is your general read of this workout';
  return `My question: ${ask}${since ? '' : ', and what would help next time'}?`;
}

function rulesText(planned, day, since) {
  const rules = [
    planned
      ? `Judge it against what ${day.it} was for, not as an all-out workout.`
      : 'There was no plan, so do not assume a goal I have not given.',
    ...(planned ? ['The reasons come from a coach that has my full history. If you disagree with a decision, say so plainly and why, naming the numbers that make you disagree.'] : []),
    planned ? 'Be honest. Do not flatter me or the plan.' : 'Be honest. If something looks wrong, say so plainly and why. Do not flatter me.',
    'Use only what is shown. If something is missing, say so. Do not guess.',
    'No medical advice or diagnosis, no calorie targets and no weight-loss advice.',
    since ? 'Stay under 200 words.' : 'Stay under 200 words and end with one or two things to try next time.',
  ];
  return `Please follow these rules:\n${rules.map((r) => `* ${r}`).join('\n')}`;
}

/**
 * Build the text. Weights in are stored kilograms.
 *
 * @param {object} input
 * @param {object} input.safety  the settled safety state (safetyState.readSafetyState with the screening score passed, or
 *   useSafetyState with the live raise added). Missing or unknown closes the feature.
 * @param {{ startedAt: number, durationMinutes?: number }} input.session  plus `difficulty`, the effort rating
 *   (null when not given, never the form's default), and `jointDiscomfort`, read for the next-time line and never printed; and
 *   feedbackWorkout.whenDone's answer: `when` ('today', 'earlier' or 'since'; 'today' when absent), `daysAgo` and `asOf`
 * @param {object|null} [input.plan]  null for a workout with no plan. { week, weeks, weekRir,
 *   recovery: 'planned'|'adaptive'|null, nextIsRecovery: true when the next session falls in the recovery week,
 *   nextUnsure: true when the block has moved on, so the next weights cannot be worked out, shortened: true when the person chose a shorter version of the workout, skipped: string[] (planned lifts with no set logged; never a lift the app
 *   left out for an injury or limitation) }
 * @param {Array<object>} input.lifts  in the order done: { exerciseId, name, exerciseType, loadSemantics, sets: set rows,
 *   prescription: { sets, repsMin, repsMax } | null, packet: the engine's evidence packet | null,
 *   decision: a recorded decision | null (wins over the packet), setDelta: sets the coach changed for today,
 *   added: true when the person added the lift, suggestedWeight: true when the logger filled in its starting weight (read only with no plan), history: [{ at, sets, recoveryWeek }] }
 * @param {Array<object>} [input.records]  this session's personal bests ({ exerciseName, type, weight, reps })
 * @param {{ experience?: string, bodyWeightKg?: number, bodyWeightUnits?: string, ageYears?: number, heightCm?: number }} [input.profile]
 *   age and height are read only to withhold body weight; they are never printed
 * @param {Object<string, object>|null} [input.openingDecisions]  the logger's hand-over by exercise id
 *   (reasons.rememberOpeningDecision). Exact, so it wins over a packet; a lift it does not hold is rebuilt
 * @param {'kg'|'lbs'} [input.units]  the gym unit (gymLoad.gymUnitFor)
 * @param {boolean} [input.includeBodyWeight]
 * @param {number} [input.maxChars]
 * @returns {{ blocked: true, reason: 'safety'|'safety_unknown'|'no_sets' }
 *   | { text: string, preview: { sections: Array<{ key: string, title: string, text: string }> },
 *       omitted: Array<{ key: string, detail: string }>, overLength: boolean }}
 */
export function buildFeedbackPrompt({
  safety = null, session, plan = null, lifts = [], records = [], profile = null,
  openingDecisions = null, units = 'kg', includeBodyWeight = false, maxChars = MAX_CHARS,
} = {}) {
  if (withholdsFiguresWiderChain(safety)) {
    return { blocked: true, reason: !safety?.known || safety.readFailed ? 'safety_unknown' : 'safety' };
  }
  const startedAt = num(session?.startedAt);
  const reads = (Array.isArray(lifts) ? lifts : [])
    .map((lift) => readLift(lift ?? {}, { startedAt: startedAt ?? 0, planned: !!plan, recovery: !!plan?.recovery, opening: openingDecisions?.[lift?.exerciseId] }))
    .filter((r) => r.sets.length);
  if (!reads.length) return { blocked: true, reason: 'no_sets' };

  const omitted = [];
  const planned = !!plan;
  const recovery = planned && !!plan.recovery;
  const since = session?.when === 'since'; // a later workout has been done
  const day = since || session?.when === 'earlier' ? ANOTHER_DAY : TODAY;
  const recoveryNext = planned && !recovery && !!plan.nextIsRecovery;
  const nextFor = (r) => (r.rx && !since && !recovery && !recoveryNext && !plan.nextUnsure && !r.contradicted && startedAt != null
    ? nextSentence(nextDecisionFromPacket(r.lift.packet ?? null, {
      sets: r.sets, at: startedAt, difficulty: num(session.difficulty), weekRir: num(plan.weekRir), jointDiscomfort: num(session.jointDiscomfort), shortened: !!r.lift.shortened, asOf: num(session.asOf),
    }), units, { plannedKg: r.weight ? r.asked : null, day }) : null);
  const nexts = reads.map(nextFor);
  const unsaid = recovery || recoveryNext || since ? [] : reads.filter((r, i) => r.rx && r.lift.packet && !nexts[i]).map((r) => r.name);
  if (unsaid.length) omitted.push({ key: 'next_unknown', detail: `What comes next for ${listOf(unsaid)} could not be worked out, so it is not shown.` });
  let nextText = '';
  if (recovery) nextText = 'What comes next: full training returns after this lighter spell. This session does not lower my targets.';
  if (recoveryNext) nextText = 'What comes next: my planned recovery week, with less work on purpose.';
  // Another day, a plan, and not one lift whose next weight is known: say so once.
  if (!nextText && day === ANOTHER_DAY && !nexts.some(Boolean) && reads.some((r) => r.rx)) {
    nextText = `It has been ${plural(num(session.daysAgo), 'day')} since this workout. The coach will set the next weights when I next train.`;
  }
  if (since) nextText = SINCE;

  const about = [];
  const minutes = num(session?.durationMinutes);
  if (minutes > 0) about.push(`Length: ${plural(Math.round(minutes), 'minute')}.`);
  const effort = effortWord(session?.difficulty);
  if (effort) about.push(`Effort: I rated the whole session ${effort} (${num(session.difficulty)} out of 5).`);
  if (EXPERIENCE[profile?.experience]) about.push(`Training experience: ${EXPERIENCE[profile.experience]}.`);
  if (includeBodyWeight && num(profile?.bodyWeightKg) > 0) {
    // Under 18 or under a healthy weight, the figure stays on the phone even when it is asked for.
    if (deficitHoldReason({ ageYears: profile.ageYears, heightCm: profile.heightCm, weightKg: profile.bodyWeightKg })) {
      omitted.push({ key: 'body_weight', detail: 'Body weight is not included.' });
    } else {
      about.push(`Body weight: ${plain(formatBodyWeight(num(profile.bodyWeightKg), profile.bodyWeightUnits))}.`);
    }
  }
  const skipped = (Array.isArray(plan?.skipped) ? plan.skipped : []).map((n) => plain(n, 60)).filter(Boolean);
  const bests = (Array.isArray(records) ? records : []).filter(Boolean)
    .map((pr) => plain(`${pr.exerciseName || pr.exercise || 'Exercise'}, ${lowerFirst(recordDetailText(pr, units))}`));
  const noReason = reads.filter((r) => r.rx && !r.unknownTarget && !reasonSentence(r.decision, units)).map((r) => r.name);
  if (noReason.length) omitted.push({ key: 'reason', detail: `No recorded reason for ${listOf(noReason)}, so only what the plan asked for is shown.` });

  const compose = ({ history, showNext, short }) => {
    const sections = [
      {
        key: 'intro',
        title: 'Introduction',
        text: `${planned ? INTRO_PLANNED : blankIntro(reads)}${day === TODAY ? '' : `\nThis workout was ${plural(num(session.daysAgo), 'day')} ago.`}`,
      },
      {
        key: 'purpose',
        title: `What ${day.it} was for`,
        text: [
          planned ? purposeText(plan, reads, day) : null,
          planned && !recovery ? ruleText(reads) : null,
          planned && about.length ? '' : null, // a blank line, so the rule does not run into the facts
          ...about,
        ].filter((line) => line != null).join('\n'),
      },
      { key: 'result', title: 'How it went', text: [planned ? resultText(reads, skipped, !!plan.shortened) : null, bests.length ? `Personal bests ${day.during}: ${bests.join('; ')}.` : null].filter(Boolean).join('\n') },
      ...reads.map((r, i) => ({
        key: `lift_${i + 1}`,
        title: r.name,
        text: liftText(r, i, {
          units, startedAt, historyKept: history[i], next: showNext ? nexts[i] : null, short: short.has(i), day,
        }),
      })),
      { key: 'next', title: 'What comes next', text: nextText },
      { key: 'question', title: 'Your question', text: questionText(planned, day, since) },
      { key: 'rules', title: 'Rules for the answer', text: rulesText(planned, day, since) },
    ].filter((s) => s.text);
    return { sections, text: sections.map((s) => s.text).join('\n\n') };
  };

  // Too long: earlier sessions go first, oldest first, keeping each lift's latest; then the next-session lines; then those
  // latest sessions; then lifts that met the plan shrink to one line. What was done, what was missed, and the reason on
  // every lift that fell short are never cut.
  const state = { history: reads.map((r) => r.history.length), showNext: true, short: new Set() };
  let out = compose(state);
  let droppedSessions = 0;
  const dropHistory = (keep) => {
    while (out.text.length > maxChars && state.history.some((n) => n > keep)) {
      const oldest = reads.reduce((best, r, i) => {
        if (state.history[i] <= keep) return best;
        const { at } = r.history[state.history[i] - 1];
        return !best || at < best.at ? { i, at } : best;
      }, null);
      state.history[oldest.i] -= 1;
      droppedSessions += 1;
      out = compose(state);
    }
  };
  dropHistory(1);
  if (out.text.length > maxChars && nexts.some(Boolean)) {
    state.showNext = false;
    omitted.push({ key: 'next', detail: 'What the coach plans for each lift next is left out to keep it short.' });
    out = compose(state);
  }
  dropHistory(0);
  if (droppedSessions) omitted.push({ key: 'history', detail: `${plural(droppedSessions, 'earlier session')} left out to keep it short.` });
  for (let i = reads.length - 1; i >= 0 && out.text.length > maxChars; i -= 1) {
    if (reads[i].met) { state.short.add(i); out = compose(state); }
  }
  if (state.short.size) omitted.push({ key: 'lift_detail', detail: `${plural(state.short.size, 'lift')} that met the plan shown on one line.` });

  return { text: out.text, preview: { sections: out.sections }, omitted, overLength: out.text.length > maxChars };
}
