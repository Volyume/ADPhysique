/**
 * blockReviewSections.js: the facts the Block review adds to its existing sections (competitor audit D2, section 4).
 *
 * - what each lift did across the block (first week to last working week), with the lifts that did not move named;
 * - what the coach changed in the block, from decisions that were APPLIED and set changes that really happened;
 * - workouts done against planned;
 * - what continuing with adjustments would do, for the block that is waiting for that choice.
 *
 * Everything here reads stored records and writes them out. It decides nothing, changes no stored value and holds no
 * new coaching rule: the judging gates are blockMetrics.js's own (sessions, weeks, both halves), the set gate is the
 * trend rule (isTrendEligibleRow), the planned count is blockProgression.js's, and the wording is the wording the
 * decision had when it was made (coachDecisionLabels.js, the saved notes, the coaching log's row).
 */
import { calculate1RM, isEstimatedMaxRow, isTrendEligibleRow, withoutMistypedLoads, muscleDisplayName } from './algorithms';
import { exerciseNameFor, exerciseTypeOf, loadSemanticsOf, resolveExerciseFor } from './exercise/lookup';
import { formatWithUnit, loadIn, weightFigure } from './format';
import { plural } from './displayFormat';
import { parseBlockStartMs, localDaysElapsed } from './mesocycle';
import { localDayKey, localWeekStartMs } from './dayKey';
import { isApplied } from './coachApply';
import { trainingLabel, calorieLabel, RECOVERY_WEEK_SET_LABEL } from './coachDecisionLabels';
import { resolveWeekSessions, executionSummary, SESSION_STATE } from './blockProgression';
import { SESSION_SHOWN_CODES } from './whyThisTemplates';
import { explainReason } from './planRationale';
import { adjustPreviewLines } from './nextBlockPreview';

const DAY_MS = 86400000;
// blockMetrics.js: a lift is judged on three sessions, over three weeks, in both halves of the block.
const MIN_SESSIONS = 3;
const MIN_WEEKS = 3;
// blockMetrics.js LATE_BEAT_EARLY (1.01): under one per cent either way is no movement.
const MOVED = 0.01;
const TOP_LIFTS = 5;
const MAX_CHANGES = 5;
const MAX_NEXT_CHANGES = 5;

const MINUS = '\u2212';
const field = (row, camel, snake) => row?.[camel] ?? row?.[snake] ?? null;
const finite = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const words = (n, one, many) => `${n} ${plural(n, one, many)}`;
const round1 = (n) => Math.round(n * 10) / 10;

/** "A", "A and B", "A, B and C". */
export function nameList(names) {
  if (names.length < 2) return names[0] ?? '';
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

/** The block's first day, number of weeks, recovery weeks (planned, and any the coach brought forward), and its end. */
export function blockShape(meso, weekRows = []) {
  const start = parseBlockStartMs(field(meso, 'startDate', 'start_date'));
  const weeks = Number(field(meso, 'plannedWeeks', 'planned_weeks') ?? field(meso, 'durationWeeks', 'duration_weeks'));
  if (!Number.isFinite(start) || !(weeks > 0)) return null;
  const recovery = new Set([Number(field(meso, 'deloadWeek', 'deload_week')) || weeks]);
  const weekIndexById = new Map();
  for (const w of weekRows ?? []) {
    const index = Number(field(w, 'weekIndex', 'week_index'));
    weekIndexById.set(w.id, index);
    if (Number(field(w, 'isDeload', 'is_deload')) === 1) recovery.add(index);
  }
  const d = new Date(start);
  const plannedEnd = new Date(d.getFullYear(), d.getMonth(), d.getDate() + weeks * 7).getTime();
  const lastDay = parseBlockStartMs(field(meso, 'endDate', 'end_date'));
  // A block left early ends on the day it was left (its end date), never at its planned end.
  const end = Number.isFinite(lastDay) ? Math.min(plannedEnd, lastDay + DAY_MS) : plannedEnd;
  return { start, weeks, end, recovery, weekIndexById };
}

/** The block week a workout belongs to: the plan week it was logged for, else the calendar week it fell in. */
function weekOfWorkout(shape, workout) {
  const known = shape.weekIndexById.get(field(workout, 'mesocycleWeekId', 'mesocycle_week_id'));
  if (Number.isFinite(known)) return known;
  const at = field(workout, 'startedAt', 'started_at');
  if (!Number.isFinite(at) || at < shape.start) return null;
  return Math.floor(localDaysElapsed(shape.start, at) / 7) + 1;
}

/**
 * What each lift did, first week to last working week. A lift needs enough sessions to be judged (above), a recovery
 * week is never read, and warm-ups, myo-reps, rest-pause, explosive and circuit sets are left out. A loaded lift is
 * compared by estimated max; one always done with no load is compared by its best reps. Timed, distance and
 * assistance-machine work has no figure to compare here and is left out.
 *
 * @returns {{ stronger: Array<object>, same: string[], lower: Array<object>, notJudged: number }|null}
 */
export function liftChanges({ shape, workouts = [], sets = [], lookup }) {
  if (!shape) return null;
  const working = [];
  for (let w = 1; w <= shape.weeks; w += 1) if (!shape.recovery.has(w)) working.push(w);
  const splitAt = Math.ceil(working.length / 2);
  const early = new Set(working.slice(0, splitAt));
  const late = new Set(working.slice(splitAt));
  const weekByWorkout = new Map(workouts.map((w) => [w.id, weekOfWorkout(shape, w)]));

  const byLift = new Map();
  for (const set of sets) {
    const week = weekByWorkout.get(field(set, 'workoutId', 'workout_id'));
    if (!early.has(week) && !late.has(week)) continue;
    if (!isTrendEligibleRow(set) || !((Number(field(set, 'actualReps', 'actual_reps')) || 0) > 0)) continue;
    const exercise = resolveExerciseFor(lookup, set);
    const type = exerciseTypeOf(exercise);
    if (type === 'distance' || type === 'duration' || loadSemanticsOf(exercise) === 'assisted') continue;
    const id = exercise?.id ?? field(set, 'exerciseId', 'exercise_id');
    if (!id) continue;
    if (!byLift.has(id)) byLift.set(id, { name: exerciseNameFor(lookup, set), exercise, type, rows: [] });
    byLift.get(id).rows.push({ set, week });
  }

  const out = { stronger: [], same: [], lower: [], notJudged: 0 };
  for (const lift of byLift.values()) {
    const kept = new Set(withoutMistypedLoads(lift.rows.map((r) => r.set), lift.exercise));
    const rows = lift.rows.filter((r) => kept.has(r.set));
    const loaded = rows.filter((r) => isEstimatedMaxRow(r.set, lift.type, loadSemanticsOf(lift.exercise)));
    const byReps = loaded.length === 0;
    const used = byReps ? rows : loaded;
    const seen = [...new Set(used.map((r) => r.week))].sort((a, b) => a - b);
    const sessions = new Set(used.map((r) => field(r.set, 'workoutId', 'workout_id'))).size;
    if (sessions < MIN_SESSIONS || seen.length < MIN_WEEKS || !seen.some((w) => early.has(w)) || !seen.some((w) => late.has(w))) {
      out.notJudged += 1;
      continue;
    }
    const best = (week) => Math.max(...used.filter((r) => r.week === week).map(({ set }) => {
      const reps = Number(field(set, 'actualReps', 'actual_reps')) || 0;
      return byReps ? reps : calculate1RM(Number(set.weight) || 0, reps);
    }));
    const from = best(seen[0]);
    const to = best(seen[seen.length - 1]);
    const ratio = from > 0 ? (to - from) / from : 0;
    const row = { name: lift.name, unit: byReps ? 'reps' : 'load', from, to, ratio };
    if (ratio > MOVED) out.stronger.push(row);
    else if (ratio < -MOVED) out.lower.push(row);
    else out.same.push(lift.name);
  }
  out.stronger.sort((a, b) => b.ratio - a.ratio);
  out.lower.sort((a, b) => a.ratio - b.ratio);
  out.same.sort((a, b) => a.localeCompare(b));
  return out;
}

/** One lift's change in the gym unit: { range: "100 to 106.5 kg", change: "+6.5 kg" }. Stored loads are kilograms. */
export function liftChangeText(row, units = 'kg') {
  const reps = row.unit === 'reps';
  const from = reps ? row.from : round1(Number(loadIn(row.from, units)));
  const to = reps ? row.to : round1(Number(loadIn(row.to, units)));
  const diff = round1(to - from);
  const sign = diff > 0 ? '+' : diff < 0 ? MINUS : '';
  const unit = reps ? 'reps' : units || 'kg';
  const changeUnit = reps && Math.abs(diff) === 1 ? 'rep' : unit;
  return {
    range: `${weightFigure(from, 1)} to ${formatWithUnit(weightFigure(to, 1), unit)}`,
    change: `${sign}${formatWithUnit(weightFigure(Math.abs(diff), 1), changeUnit)}`,
  };
}

/** The strongest rows, and the plain lines under them. Null when no lift had enough sessions to judge. */
export function strengthSection(changes, units = 'kg') {
  if (!changes || (!changes.stronger.length && !changes.same.length && !changes.lower.length)) return null;
  const lines = [];
  const more = changes.stronger.slice(TOP_LIFTS).map((r) => r.name);
  if (!changes.stronger.length) lines.push('No lift went up across this block.');
  if (more.length) lines.push(`Also up: ${nameList(more)}.`);
  if (changes.same.length) lines.push(`Did not move: ${nameList(changes.same)}.`);
  if (changes.lower.length) {
    lines.push(`Ended lower than they started: ${nameList(changes.lower.map((r) => `${r.name} (${liftChangeText(r, units).range})`))}.`);
  }
  if (changes.notJudged > 0) {
    lines.push(`${words(changes.notJudged, 'other lift was', 'other lifts were')} not trained often enough in this block to judge.`);
  }
  return {
    rows: changes.stronger.slice(0, TOP_LIFTS).map((r) => ({ name: r.name, ...liftChangeText(r, units) })),
    lines,
  };
}

// A saved note that speaks of food or body weight. While figures are withheld it goes with the calorie line.
const BODY_OR_FOOD = /calori|kcal|\bkj\b|weight trend|body ?weight|weigh-in|\bweighed\b|deficit|\bcut\b|maintenance|protein|\beat/i;

/**
 * What the coach changed in the block: the weekly decisions the person applied, and the set changes made on the day.
 *
 * Only what happened is listed. A weekly decision counts once it was applied; one that moved no muscle is not a change.
 * Of the logged set events only the on-the-day ones changed any sets (the workout summary's add and drop rows are
 * signals that no longer touch the plan), on a day a workout of the block was finished, and one the person put back is
 * left out. The day's sums can run twice for one workout, so an exercise counts once a day.
 *
 * @param {{ shape: object, weekIds: string[], history: Array<object>, events: Array<object>, workouts: Array<object>,
 *   figuresWithheld: boolean, energyUnit?: string }} p  `figuresWithheld` fails closed: anything but false withholds
 * @returns {{ rows: Array<{ key: string, label: string, detail: string|null, at: number }>, more: number }}
 */
export function coachChanges({ shape, weekIds = [], history = [], events = [], workouts = [], figuresWithheld = true, energyUnit = 'kcal' }) {
  if (!shape) return { rows: [], more: 0 };
  const withheld = figuresWithheld !== false;
  const note = (text) => {
    const s = typeof text === 'string' ? text.trim() : '';
    return !s || (withheld && BODY_OR_FOOD.test(s)) ? null : s;
  };
  const rows = [];
  const firstMonday = localWeekStartMs(shape.start);
  for (const week of history) {
    const add = (key, rank, label, detail) => {
      const at = finite(week.appliedAdjustments?.[key]?.appliedAt);
      const inBlock = at != null
        ? at >= shape.start && at < shape.end
        : week.weekStart >= firstMonday && week.weekStart < shape.end;
      if (inBlock) rows.push({ key: `${key}-${week.weekStart}`, rank, label, detail: note(detail), at: at ?? week.weekStart });
    };
    if (isApplied(week, 'deload')) add('deload', 0, RECOVERY_WEEK_SET_LABEL, week.deloadNote);
    if (!withheld && isApplied(week, 'calories') && week.adjustments?.calories?.change) {
      add('calories', 1, calorieLabel(week, energyUnit), week.adjustments.calories.note);
    }
    const signal = week.adjustments?.training?.signal;
    const applied = week.appliedAdjustments?.training;
    if (isApplied(week, 'training') && signal && signal !== 'hold' && applied?.musclesChanged !== 0) {
      add('training', 2, applied?.checkinHeading || trainingLabel(week), week.adjustments.training.note);
    }
  }

  const inBlock = new Set(weekIds);
  const trainedDays = new Set(workouts.map((w) => localDayKey(field(w, 'startedAt', 'started_at'))));
  const live = new Map();
  for (const e of [...events].sort((a, b) => (a.createdAt ?? 0) - (b.createdAt ?? 0))) {
    const day = localDayKey(e.createdAt);
    if (!inBlock.has(e.mesocycleWeekId) || !trainedDays.has(day)) continue;
    const code = e.reasonCode ?? e.decision;
    if (code === 'session_adjustment_reverted') live.delete(`${day}:${e.exerciseId}`);
    else if (SESSION_SHOWN_CODES.has(code) && Number(e.delta)) live.set(`${day}:${e.exerciseId}`, e);
  }
  const grouped = new Map();
  for (const e of live.values()) {
    const key = `${e.muscle}:${e.reasonCode ?? e.decision}:${e.delta}`;
    if (!grouped.has(key)) grouped.set(key, []);
    grouped.get(key).push(e);
  }
  for (const [key, list] of grouped) {
    const last = list[list.length - 1];
    const delta = Number(last.delta);
    const muscle = muscleDisplayName(last.muscle);
    const change = `${muscle} ${delta > 0 ? '+' : ''}${delta} ${plural(Math.abs(delta), 'set')}`;
    rows.push({
      key, rank: 3, detail: note(last.reasonText), at: last.createdAt,
      label: list.length > 1 ? `${change}, in ${list.length} workouts` : change,
    });
  }

  const kept = [...rows].sort((a, b) => a.rank - b.rank || b.at - a.at).slice(0, MAX_CHANGES);
  return {
    rows: kept.sort((a, b) => a.at - b.at).map(({ rank, ...row }) => row),
    more: rows.length - kept.length,
  };
}

const camelWorkout = (w) => ({
  id: w.id,
  mesocycleWeekId: field(w, 'mesocycleWeekId', 'mesocycle_week_id'),
  routineId: field(w, 'routineId', 'routine_id'),
  isCompleted: field(w, 'isCompleted', 'is_completed'),
  deletedAt: field(w, 'deletedAt', 'deleted_at'),
});

/**
 * One line for workouts done against planned. No planned count is stored per week, so it is only said where it can be
 * known: `routines` are the plan's workouts, handed in for the block on the current plan alone, and every one of the
 * block's workouts must belong to them and none may have been added after the block began. Otherwise the line says only
 * what was recorded (workouts skipped, workouts ended early), or nothing.
 */
export function workoutsLine({ shape, meso, weekIds = [], workouts = [], resolutions = [], routines = null }) {
  // No workouts read: the block is empty, or the read failed. Neither is "you did 0".
  if (!shape || !workouts.length) return null;
  const rows = workouts.map(camelWorkout);
  const inBlock = new Set(weekIds);
  const mine = resolutions.filter((r) => inBlock.has(r.mesocycleWeekId));
  const planIds = new Set((routines ?? []).map((r) => r.id));
  const planKnown = planIds.size > 0 && weekIds.length === shape.weeks
    // Null on a block from before week progress was recorded: which week each workout counted for is not certain.
    && Number(field(meso, 'progressionAnchorWeek', 'progression_anchor_week')) === 1
    && rows.every((w) => !w.routineId || planIds.has(w.routineId))
    && routines.every((r) => !(Number(r.createdAt) >= shape.start + DAY_MS));

  if (planKnown) {
    const sum = { required: 0, finished: 0, skipped: 0, endedEarly: 0 };
    for (const weekId of weekIds) {
      const s = executionSummary(resolveWeekSessions({ weekId, routines, workouts: rows, resolutions: mine }));
      for (const k of Object.keys(sum)) sum[k] += s[k];
    }
    const extra = rows.length - sum.finished;
    const parts = [`You did ${sum.finished} of the ${words(sum.required, 'workout', 'workouts')} planned in this block${extra > 0 ? `, and ${extra} more` : ''}.`];
    if (sum.skipped) parts.push(`You skipped ${sum.skipped}.`);
    if (sum.endedEarly) parts.push(`You ended ${sum.endedEarly} early.`);
    return parts.join(' ');
  }
  const count = (state) => mine.filter((r) => r.resolution === state).length;
  const trained = new Set(rows.map((w) => `${w.mesocycleWeekId}:${w.routineId}`));
  const skipped = mine.filter((r) => r.resolution === SESSION_STATE.SKIPPED_BY_USER && !trained.has(`${r.mesocycleWeekId}:${r.routineId}`)).length;
  const endedEarly = count(SESSION_STATE.ENDED_EARLY);
  if (skipped && endedEarly) return `You skipped ${words(skipped, 'workout', 'workouts')} in this block and ended ${endedEarly} early.`;
  if (skipped) return `You skipped ${words(skipped, 'workout', 'workouts')} in this block.`;
  if (endedEarly) return `You ended ${words(endedEarly, 'workout', 'workouts')} early in this block.`;
  return null;
}

/**
 * What continuing with adjustments would do, in the words Train's "See why" already uses: the programme verdict, each
 * exercise it would change with its reason, and the set targets that would move.
 * @returns {{ title: string|null, lines: string[] }|null}
 */
export function nextBlockSection({ programmeReview = null, preview = null } = {}) {
  const copy = programmeReview?.copy ?? null;
  const targets = adjustPreviewLines(preview);
  if (!copy && !targets.length) return null;
  // One line per exercise and reason: the same exercise can sit in two workouts.
  const changes = (programmeReview?.changes ?? []).filter((c, i, all) => c?.exerciseName
    && all.findIndex((x) => x?.exerciseName === c.exerciseName && x?.reason === c.reason) === i);
  const lines = [];
  // With nothing to change anywhere, the verdict's "Your set targets still change" would contradict the preview line.
  if (copy && !(preview && !preview.meaningful && !changes.length)) lines.push(copy.body);
  for (const c of changes.slice(0, MAX_NEXT_CHANGES)) {
    const why = explainReason(c.reason);
    lines.push(why ? `${c.exerciseName}: ${why}` : `${c.exerciseName}.`);
  }
  if (changes.length > MAX_NEXT_CHANGES) lines.push(`Plus ${words(changes.length - MAX_NEXT_CHANGES, 'more exercise', 'more exercises')}.`);
  return { title: copy?.title ?? null, lines: [...lines, ...targets] };
}

/**
 * The records behind the first three. Reads only, through database.js. Null when the block cannot be read.
 */
export async function loadBlockReviewFacts(userId, mesocycleId) {
  /* eslint-disable global-require */
  const db = require('./database');
  const { readDeficitHold } = require('./deficitHold');
  /* eslint-enable global-require */
  const meso = (await db.getAllMesocyclesForUser(userId)).find((m) => m.id === mesocycleId);
  if (!meso) return null;
  const [training, weekRows, lookup, history, events, resolutions, active, hold] = await Promise.all([
    db.getBlockTrainingData(userId, mesocycleId),
    db.getMesocycleWeeks(mesocycleId),
    db.getExerciseLookup(),
    db.getCoachOutputHistory(userId, 520),
    db.getAllAdaptationEventsForUser(userId),
    db.getLiveSessionResolutions(userId),
    db.getActiveBlock(userId),
    // The records behind "no deficit for this person" could not be read: withheld, as a failed safety read is.
    readDeficitHold(userId).then((h) => h.reason).catch(() => 'read_failed'),
  ]);
  let routines = null;
  if (active?.id === mesocycleId) {
    const plan = await db.getActivePlan(userId);
    routines = plan ? await db.getRoutinesForPlan(plan.id) : null;
  }
  const shape = blockShape(meso, weekRows);
  const weekIds = weekRows.map((w) => w.id);
  return {
    lifts: liftChanges({ shape, workouts: training.workouts, sets: training.sets, lookup }),
    workouts: workoutsLine({ shape, meso, weekIds, workouts: training.workouts, resolutions, routines }),
    coach: { shape, weekIds, history, events, workouts: training.workouts },
    deficitHeld: hold != null,
    // False only for a past block while another is the active one: its next block has already been chosen.
    current: !active || active.id === mesocycleId,
  };
}

/** The next-block proposal, only for the block that is finished and waiting for that choice. Null otherwise. */
export async function loadNextBlock(userId, mesocycleId, { userProfile = null, tier = 'free', ledger = null } = {}) {
  /* eslint-disable global-require */
  const { getActiveBlock } = require('./database');
  const { getBlockAdvice } = require('./blockAdvisor');
  const { buildSeedRangesForNextBlock } = require('./blockLedgerRunner');
  const { buildAdjustPreview } = require('./nextBlockPreview');
  /* eslint-enable global-require */
  const active = await getActiveBlock(userId);
  if (active?.id !== mesocycleId) return null;
  const advice = await getBlockAdvice(userId, active, userProfile, { isPro: true });
  if (advice?.action !== 'post_recovery') return null;
  const seeded = await buildSeedRangesForNextBlock(userId, { intent: 'adjust', userProfile, tier }).catch(() => null);
  const preview = buildAdjustPreview({ ranges: seeded?.ranges ?? null, ledger });
  return nextBlockSection({ programmeReview: advice.programmeReview, preview });
}
