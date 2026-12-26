/**
 * weekShare.js: the weekly share (founder 24-25 Dec 2026: "weekly summary share", and for a human coach "a weekly summary
 * / weekly digest", "in a format that might be good for a coach").
 *
 * One read of the week, two forms built from it:
 *   weekCardData   the facts of the image card (ShareCardScreen, card type 'week')
 *   buildWeekDigest  plain text for a human coach, sent through the phone's own share sheet
 *
 * PRIVACY. Neither form can hold a food or body figure, whatever is picked (lead ruling, 25 Dec 2026): the card is given
 * none, and the digest offers no food answer, no weight, no calorie decision and not the typed check-in note. The digest is
 * handed to another person, so it follows the coach report's disclosure rule (coachReport.js): the engine's reason goes in
 * sentence by sentence and never one that names screening, a safety hold, the cycle, the body, food or an answer the
 * person has not chosen to share. Nothing in the text says that anything was left out. Workout and set notes are never read.
 *
 * SAFETY. `withheld` is calm mode, an open flag, a positive screening score, under 18, a low BMI, pregnancy, or any of those
 * that could not be read. It takes the coach's reasons away as well; the training facts and decisions stay.
 *
 * The builders are pure: no I/O, no clock, no store. Only loadWeekShare and readWeekShareWithheld read, and nothing writes.
 */
import { calculate1RM, isEstimatedMaxRow, withoutMistypedLoads } from './algorithms';
import { groupSessionExercises } from './sessionReport';
import { musclesTrained, shareSetRows } from './shareCard/musclesTrained';
import { plain, setsText } from './askForFeedback/buildFeedbackPrompt';
import { DISCLOSURE_PROSE } from './coachReport';
import { isApplied, isDeclined } from './coachApply';
import { moreSetsWords } from './coachOutput/trainingAsDrawn';
import { ENERGY_LABELS, SORENESS_LABELS } from './coachOutput/viewCopy';
import { stripAutoNotes } from './checkinDerive';
import { parseNoteFlags } from './weeklyCoach';
import { formatDate } from './displayFormat';
import { NBSP, workoutMinutes } from './format';
import { localWeekEndMs } from './dayKey';
import { weekRangeText } from './weeklyStory';
import { readSafetyState, withholdsFiguresWiderChain } from './safetyState';
import { storeProfileFor } from './deficitHold';

const CARD_LIFTS = 3;
const MOVED_MARGIN = 1.001; // the weekly record count's own margin (getPRCountInWindow)

const num = (v) => (v != null && v !== '' && Number.isFinite(Number(v)) ? Number(v) : null);
const repsOf = (s) => num(s?.actualReps ?? s?.actual_reps ?? s?.reps);
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const live = (rows) => (Array.isArray(rows) ? rows : []).filter((r) => r && !(r.deletedAt ?? r.deleted_at));

// ── Pure: the week's facts ──────────────────────────────────────────────────

/** The set with the highest estimated max among those that can give one, or null. */
function bestSet(rows, lift) {
  let best = null;
  for (const s of rows) {
    if (!isEstimatedMaxRow(s, lift.exerciseType, lift.loadSemantics)) continue;
    const e1rm = calculate1RM(num(s.weight), repsOf(s));
    if (!best || e1rm > best.e1rm) best = { weight: num(s.weight), reps: repsOf(s), e1rm };
  }
  return best;
}

/**
 * Each lift of the week with its best set, and the best set before the week when there is one. `moved` is the weekly
 * record count's rule: a higher estimated max than a real earlier best. The biggest gains first, then the heaviest.
 * @param {Array<object>} groups  groupSessionExercises' result over the whole week
 * @param {Map<string, object[]>} priorRows  exerciseId -> the sets done before the week
 */
export function weekLifts(groups, priorRows) {
  return groups.map((g) => {
    const lift = { name: g.name, exerciseType: g.exerciseType, loadSemantics: g.loadSemantics };
    const best = bestSet(g.rows, lift);
    if (!best) return null;
    const before = bestSet(withoutMistypedLoads(live(priorRows.get(g.exerciseId)), lift), lift);
    const moved = !!before && best.e1rm > before.e1rm * MOVED_MARGIN;
    return { ...lift, best, before, moved, gain: moved ? best.e1rm / before.e1rm - 1 : 0 };
  }).filter(Boolean).sort((a, b) => b.gain - a.gain || b.best.e1rm - a.best.e1rm);
}

/**
 * The image card's facts, or null for a week with no workouts (there is nothing to show). Weights stay in stored kilograms.
 * @param {object|null} week  loadWeekShare's result
 */
export function weekCardData(week) {
  if (!week || !week.sessions.length) return null;
  const moved = week.lifts.filter((l) => l.moved);
  const lifts = (moved.length ? moved : week.lifts).slice(0, CARD_LIFTS);
  const done = week.sessions.length;
  return {
    range: weekRangeText(week.weekStart) ?? '',
    done,
    doneLabel: week.planned > 0 && done === week.planned && done > 1 ? `All ${done} planned workouts done` : done === 1 ? 'Workout done' : 'Workouts done',
    sets: week.workingSets,
    newBests: moved.length,
    lifts: lifts.map((l) => ({ exerciseName: l.name, weight: l.best.weight, reps: l.best.reps })),
    muscles: week.muscles,
  };
}

// ── Pure: the digest ────────────────────────────────────────────────────────

const STRESS_LABELS = Object.freeze({ 1: 'Low', 2: 'Mild', 3: 'Moderate', 4: 'High', 5: 'Severe' });
const PERFORMANCE_LABELS = Object.freeze({
  exceeded: 'Beat my targets', hit: 'Hit targets as planned', struggled: 'Struggled to hit targets', dropped: 'Performance dropped',
});

/**
 * What the person may choose to add, each one off until they switch it on. Only an answer they gave is offered. The cycle
 * answer, the calorie answer and the typed note are never offered: a note can hold a weight or a food, and the person can
 * add words in the app they share to.
 * @returns {Array<{ key: string, label: string, line: string }>}
 */
export function digestChoices(week) {
  const c = week?.checkin ?? {};
  const out = [];
  const add = (key, label, value) => { if (value) out.push({ key, label, line: `${label}: ${value}` }); };
  add('energy', 'Energy', ENERGY_LABELS[c.energyScore]);
  const sleep = num(c.sleepHours);
  add('sleep', 'Sleep', sleep > 0 ? `${Math.round(sleep * 10) / 10} h a night` : null);
  add('soreness', 'Soreness', SORENESS_LABELS[c.sorenessScore]);
  add('stress', 'Stress', STRESS_LABELS[c.stressScore]);
  add('joints', 'Joint pain', c.jointPain == null ? null : (Number(c.jointPain) ? 'Yes' : 'No'));
  add('performance', 'How training went', PERFORMANCE_LABELS[c.trainingPerformance]);
  return out;
}

// An answer the person gave, their body, or food: said only by the person's own choice, never by a quoted reason.
const PRIVATE_PROSE = /\byou (said|flagged|reported|mentioned|noted|told)\b|because you|check-in|\bpain|hurt|injur|limitation|unwell|\bill(ness)?\b|stress|(working|worked) around|temporary change|unaffected|weigh(?!ts\b)|bod(y|ies)\b|scale|calorie|kcal|protein|carb|macro|intake|food|\bmeals?\b|\b(eat|ate\b)|diet|deficit|\bcut\b|bulk|sleep|pregnan|birth|medic/i;

// And only a sentence about the training itself is quoted, so one this file has never met is left out, not let through.
const ABOUT_TRAINING = /\b(sets?|workouts?|training|plan|block|recovery week)\b/i;

// The engine's sentences that repeat one answer, and the answer each repeats: handed on only beside that answer.
const REPEATS_AN_ANSWER = [
  [/^You flagged joint pain, so /, 'joints'],
  [/^Kept training steady because you reported high stress/, 'stress'],
];
// The one training reason made from the workout count alone (weeklyCoach: _buildAdherenceOutput).
const FROM_WORKOUTS_ALONE = /^Your plan is exactly where you left it\./;

/**
 * May the reason stand in the digest? The engine weighs every answer digestChoices offers (weeklyCoach: getRecoveryScore,
 * getPerformanceScore, safetyHold), so it was made from the week's check-in answers, so only when each of those the person
 * gave is in the digest as well, and never when the words of the typed note held training back: the note is not shared
 * (lead rulings, 25 Dec 2026).
 */
function reasonIsOpen(week, note, shared) {
  if (FROM_WORKOUTS_ALONE.test(note ?? '')) return true;
  const flags = parseNoteFlags(stripAutoNotes(week.checkin?.notes));
  if (flags.injury || flags.illness) return false;
  return digestChoices(week).every((c) => shared.includes(c.key));
}

/**
 * The engine's reason with every sentence that may not be handed on taken out, or null when nothing is left.
 * @param {string} note
 * @param {string[]} [shared]  the digestChoices keys that are in the digest
 */
export function shareableReason(note, shared = []) {
  if (typeof note !== 'string') return null;
  const kept = plain(note, 2000).replace(/([.!?])\s+/g, '$1\n').split('\n')
    .filter((s) => {
      if (!s || DISCLOSURE_PROSE.test(s)) return false;
      const repeats = REPEATS_AN_ANSWER.find(([sentence]) => sentence.test(s));
      return repeats ? shared.includes(repeats[1]) : ABOUT_TRAINING.test(s) && !PRIVATE_PROSE.test(s);
    });
  return kept.length ? kept.join(' ') : null;
}

/** What became of a suggestion, in the sender's own voice. */
function standing(output, key) {
  if (isApplied(output, key)) return 'applied';
  return isDeclined(output, key) ? 'suggested, and I kept my plan as it was' : 'suggested, not applied';
}

/** What Volyume's coach decided about training, always; its reason when neither withheld nor made from an unshared answer. */
function coachLines(week, withheld, shared) {
  const o = week.output;
  if (!o?.hasEnoughData) return [];
  const lines = [];
  let reason = null;
  if (o.deloadSuggested) {
    lines.push(`A recovery week next, with fewer sets (${standing(o, 'deload')}).`);
    reason = o.deloadNote;
  } else {
    const step = num(o.volumeSignal) ?? 0;
    const receipt = o.appliedAdjustments?.training;
    const saved = receipt?.checkinHeading ?? null;
    const none = receipt?.musclesChanged === 0 || week.training?.nothingToDo || week.training?.recoveryWeek;
    if (week.training?.recoveryWeek) lines.push('No sets added, because a recovery week is here or next.');
    else if (step === 0 && !saved) lines.push('Sets stay the same.');
    else if (none) lines.push('Sets stay the same.');
    else {
      const words = plain(saved ?? week.training?.line ?? (step > 0 ? moreSetsWords(step) : 'Fewer sets for each muscle'), 200).replace(/[.\s]+$/, '');
      lines.push(`${words} (${standing(o, 'training')}).`);
    }
    // A reason for a step that was not taken would explain something that did not happen.
    if (!none) reason = o.adjustments?.training?.note;
  }
  const why = withheld || !reasonIsOpen(week, reason, shared) ? null : shareableReason(reason, shared);
  if (why) lines.push(`Its reason: "${why}"`);
  return lines;
}

function doneLine(week) {
  const done = week.sessions.length;
  const { planned } = week;
  const sets = done ? ` ${plural(week.workingSets, 'working set')}.` : '';
  const far = week.finished ? '' : ' so far';
  if (!done) return `No workouts logged${week.finished ? ' this week' : ' yet this week'}${planned > 0 ? ` (${planned} planned)` : ''}.`;
  if (planned > 0 && done <= planned) return `${done} of ${planned} planned workouts done${far}.${sets}`;
  return `${plural(done, 'workout')} done${far}${planned > 0 ? ` (${planned} planned)` : ''}.${sets}`;
}

// A workout's name is the person's own words: one that names food, a diet or a weight is not repeated.
const FOOD_OR_WEIGHT = /weigh(?!ts|ted)|calorie|kcal|\bkj\b|protein|carb|macro|food|diet|deficit|\bcut(ting)?\b|bulk|\d\s*(kg|kilos?|lbs?|stone|st)\b/i;
const workoutName = (name) => (FOOD_OR_WEIGHT.test(name ?? '') ? '' : plain(name, 80)) || 'Workout';

// A set with no load reads "bodyweight" in the AI message; here it is said without naming the body.
const setsLine = (rows, lift, units) => setsText(rows, lift, units).replace(/\bbodyweight x /g, 'no added weight x ');

/**
 * The digest. Built only from what the phone holds; a section with nothing to say is not there.
 * @param {object} week  loadWeekShare's result
 * @param {{ units?: string, withheld?: boolean, include?: string[] }} opts  `include`: digestChoices keys
 * @returns {string}
 */
export function buildWeekDigest(week, { units = 'kg', withheld = true, include = [] } = {}) {
  const range = (weekRangeText(week.weekStart) ?? '').replace(/\s*\u2013\s*/g, ' to ');
  const year = new Date(localWeekEndMs(week.weekStart) - 1).getFullYear();
  const parts = [[
    `My training week: ${range} ${year}`,
    doneLine(week),
    week.recoveryWeek ? 'This was a recovery week, so it was lighter on purpose.' : null,
  ].filter(Boolean).join('\n')];

  for (const s of week.sessions) {
    const time = workoutMinutes(s.durationMinutes);
    const head = `${formatDate(new Date(s.startedAt), 'day')}: ${workoutName(s.name)}${time ? `, ${time.split(NBSP).join(' ')}` : ''}`;
    parts.push([head, ...s.lifts.map((l) => `- ${plain(l.name, 60)}: ${setsLine(l.sets, l, units)}`)].join('\n'));
  }

  const moved = week.lifts.filter((l) => l.moved);
  if (moved.length) {
    parts.push(['Lifts that moved (by estimated one-rep max)', ...moved.map((l) => `- ${plain(l.name, 60)}: ${setsLine([l.best], l, units)} (best before this week: ${setsLine([l.before], l, units)})`)].join('\n'));
  } else if (week.finished && !week.recoveryWeek && !week.records && week.lifts.some((l) => l.before)) {
    parts.push('No lift went past its earlier best this week.');
  }
  if (week.muscles.length) parts.push(`Sets by muscle\n${week.muscles.map((m) => `${m.name} ${m.sets}`).join(', ')}`);

  const chosen = digestChoices(week).filter((c) => include.includes(c.key));
  const coach = coachLines(week, withheld, chosen.map((c) => c.key));
  if (coach.length) parts.push(['What Volyume\'s coach decided', ...coach.map((l) => `- ${l}`)].join('\n'));
  if (chosen.length) parts.push(['My weekly check-in', ...chosen.map((c) => `- ${c.line}`)].join('\n'));

  parts.push('From my Volyume training log.');
  return parts.join('\n\n');
}

// ── Reads (this phone only) ─────────────────────────────────────────────────

/** Pure. Does this verdict withhold the coach's reasons from the share? Unknown withholds. */
export function weekShareWithheld(safety, holdReason) {
  return withholdsFiguresWiderChain(safety) || !!holdReason;
}

/**
 * Why no deficit may be set for this person, read strictly: deficitHold.readDeficitHold falls back on a failed read, which
 * suits a goal list; here a read that fails throws, and so does an age, height or weight that is not known, because the
 * rule cannot then be answered.
 */
async function readHoldStrictly(userId) {
  /* eslint-disable global-require */
  const db = require('./database');
  const { buildMaintenanceInputs, latestWeighIn } = require('./maintenanceInputs');
  const { normaliseMaintenanceInputs } = require('./effectiveMaintenanceService');
  const { deficitHoldReason } = require('./nutritionEngine');
  /* eslint-enable global-require */
  const userProfile = storeProfileFor(userId);
  if (!userProfile) throw new Error('weekShare: no profile to read');
  const [profile, weights] = await Promise.all([db.getUserBodyProfile(userId), db.getMorningWeights(userId, 90)]);
  const inputs = normaliseMaintenanceInputs(buildMaintenanceInputs({ profile, userProfile, latestWeight: latestWeighIn(weights) }));
  const reason = deficitHoldReason(inputs);
  if (!reason && ![inputs.ageYears, inputs.heightCm, inputs.weightKg].every((v) => v > 0)) throw new Error('weekShare: age, height or weight not known');
  return reason;
}

/** The same verdict from a fresh, strict read: when the sheet opens, and when the text leaves. Anything unread withholds. */
export async function readWeekShareWithheld(userId, scoffScore) {
  try {
    const [safety, reason] = await Promise.all([readSafetyState(userId, { scoffScore }), readHoldStrictly(userId)]);
    return weekShareWithheld(safety, reason);
  } catch (_) {
    return true;
  }
}

/**
 * Everything both forms are built from.
 * @param {object} p
 * @param {string} p.userId
 * @param {number} p.weekStart  the reviewed week's local Monday
 * @param {object} p.output  the review as it is shown (deficitHold.reviewShown)
 * @param {object|null} [p.profile]
 * @param {number} [p.now]
 */
export async function loadWeekShare({ userId, weekStart, output, profile = null, now = Date.now() }) {
  /* eslint-disable global-require */
  const db = require('./database');
  const { readTrainingAsDrawn } = require('./coachOutput/readTrainingAsDrawn');
  /* eslint-enable global-require */
  const weekEnd = localWeekEndMs(weekStart);
  const [all, lookup, checkin, records, training] = await Promise.all([
    db.getAllWorkouts(userId),
    db.getExerciseLookup(),
    db.getLatestCheckin(userId, weekStart),
    db.getWeeklyPRCount(userId, weekStart),
    readTrainingAsDrawn(output, { userId, profile, autonomy: profile?.coachAutonomy ?? 'collaborative' }),
  ]);
  // By when each workout started, with at least one set: the review's own count of the week (getWeeklySessionStats).
  const inWeek = live(all).filter((w) => w.isCompleted && num(w.startedAt) >= weekStart && num(w.startedAt) < weekEnd)
    .sort((a, b) => a.startedAt - b.startedAt);
  const sets = live(await db.getWorkoutSetsForWorkoutIds(inWeek.map((w) => w.id)));
  const workouts = inWeek.filter((w) => sets.some((s) => s.workoutId === w.id));
  const working = sets.filter((s) => (s.setType ?? 'straight') !== 'warmup');

  const groups = groupSessionExercises(working, lookup);
  const startedAt = new Map(all.map((w) => [w.id, num(w.startedAt)]));
  const priorRows = new Map(await Promise.all(groups.map(async (g) => [
    g.exerciseId,
    (await db.getAllCompletedSetsForExercise(g.exerciseId, '', userId)).filter((s) => startedAt.get(s.workoutId) < weekStart),
  ])));

  const weekIds = [...new Set(workouts.map((w) => w.mesocycleWeekId).filter(Boolean))];
  const blockWeeks = await Promise.all(weekIds.map((id) => db.getMesocycleWeekById(id)));
  const isRecovery = (w) => Number(w?.is_deload ?? w?.isDeload) === 1;

  return {
    weekStart,
    finished: now >= weekEnd,
    planned: num(output?.sessionsPlanned) ?? 0,
    recoveryWeek: blockWeeks.length > 0 && blockWeeks.every(isRecovery),
    workingSets: working.length,
    records: num(records) ?? 0,
    sessions: workouts.map((w) => ({
      startedAt: num(w.startedAt),
      name: w.routineName || w.name || '',
      durationMinutes: num(w.durationMinutes),
      lifts: groupSessionExercises(working.filter((s) => s.workoutId === w.id), lookup)
        .map((g) => ({ name: g.name, exerciseType: g.exerciseType, loadSemantics: g.loadSemantics, sets: g.rows })),
    })),
    lifts: weekLifts(groups, priorRows),
    muscles: musclesTrained(shareSetRows(groups), lookup).map(({ key, name, sets: n, share }) => ({ key, name, sets: n, share })),
    training,
    checkin,
    output,
  };
}
