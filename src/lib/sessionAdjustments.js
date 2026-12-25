// COMP-015 — session autoregulation orchestrator.
//
// The IO seam between the pure engine (algorithms.js) and the app: it gathers
// the local signals at session start, runs computeSessionAdjustments, and logs
// each decision as a session_* adaptation_event with exerciseId populated. It
// never mutates the plan, routines, or weekly volume — only this session's set
// counts (carried in the store) and the adaptation_events audit trail.
//
// v1 scope boundary: adjustments only run inside an active mesocycle
// (workout.mesocycleWeekId present). adaptation_events.mesocycle_week_id is NOT
// NULL, so logging — and the add-frequency / revert-memory caps that depend on
// persisted events — only work within a mesocycle. Gating here guarantees every
// shown adjustment is also logged and correctly capped. Non-meso sessions stay
// silent (consistent with "silence is the default"). There is no tier gate any more
// (fully free since D137); the caller decides whether the reading applies.

import {
  getSessionAdjustmentSignals,
  getLatestCoachOutput,
  getCurrentMesocycleWeek,
  getAdaptiveLandmarkHistory,
  getWeeklyVolumeByMuscle,
  getRecentAdaptationEvents,
  createAdaptationEvent,
  getPlannedMuscleVolumeForBlock,
  getMesocycleWeekById,
  getRoutineById,
  getRoutinesForPlan,
  getRoutineExercisesWithDetails,
  getProgrammeById,
  getProgrammePlanFacts,
  getActivePlan,
  getMesocycleWeeks,
} from './database';
import {
  buildSessionAdjustmentInput,
  computeSessionAdjustments,
  computeAdaptiveLandmarks,
  allocateExerciseVolume,
} from './algorithms';
import { computeWeeklySessionAllocation } from './coachApply';
import { deriveParamKey } from './poolGenerator';
import { logWarn } from './errorLog';
import { isShortened } from './shortOnTime';
import { prescribeWeek } from './plan/prescribe';
import { PER_SESSION, exerciseCap } from './plan/science';
import { roleTop } from './plan/checkinPlacement';
import { structureServedWeek, isStructureFacts } from './structure/serve';
import { authoredServedWeek, authoredPlanLimits, isAuthoredFacts } from './library/authored';

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * D219 (design 4.9 and 9): the plan's sessions in the shape prescribeWeek reads,
 * built from the programme's routines in rotation order. Pure.
 *
 * Each slot is { id, muscle, kind, baseSets, credits, thinEquipment, focus,
 * typedSets? }:
 *  - id: the routine exercise row id. It is unique across the whole plan, so
 *    the same exercise in two sessions (a manual or library plan) never
 *    collides; today's session maps its exercises back through `slotId`
 *    (computeWeeklySessionAllocation).
 *  - muscle, kind, credits: the PLANNER'S own model of the slot when the
 *    plan's facts carry it (facts.slots[routineId][exerciseId], written when
 *    the plan was built; D219 lane B7): the muscle its catalogue role trains
 *    (the Walking Lunge is a quads row in the corpus and a glutes exercise in
 *    the plan, so its sets are served out of the glutes' weekly sets), its
 *    pool kind, and the fractional credit one set gives other muscles. An
 *    exercise with no entry (one the person swapped in) is derived as before,
 *    field by field: the primary muscle normalised as the volume counter does
 *    (allocateExerciseVolume), the generator's prescription key
 *    (poolGenerator.deriveParamKey; prescribeWeek only needs to know isolation
 *    from compound) and the corpus's secondary credits.
 *  - baseSets: the stored week-1 sets (recommended_sets), the slot's weight.
 *  - thinEquipment: facts.thin[routineId] lists the exercise ids the plan gave
 *    the thin-equipment bonus.
 *  - focus: the slot's muscle has the 'focus' role in facts.roles, so
 *    prescribe lets its isolation exercise take 4 sets (founder answer
 *    2026-10-04, D219); every other muscle's isolation exercise stays at 3.
 *  - typedSets: facts.typed[routineExerciseId], the set count the person typed
 *    for this exercise (design 4.3; recordTypedSetCount). prescribe serves it
 *    as typed in every week, never climbing on top of it. Absent unless the
 *    person typed one.
 * A circuit member is left out: its stored count is the circuit's rounds, not
 * a set count, so it is served as stored (no allocation entry).
 *
 * @param {Array<{routine: {id: string}, rows: Array<{routineExercise: object, exercise: object}>}>} routinesWithRows
 * @param {object} facts  the v2 plan facts
 */
export function buildPlanSessions(routinesWithRows, facts) {
  const isObject = (v) => v != null && typeof v === 'object' && !Array.isArray(v);
  return (Array.isArray(routinesWithRows) ? routinesWithRows : []).map(({ routine, rows }) => {
    const thin = Array.isArray(facts?.thin?.[routine?.id]) ? facts.thin[routine.id] : [];
    const plannedSlots = isObject(facts?.slots?.[routine?.id]) ? facts.slots[routine.id] : {};
    const typedSets = isObject(facts?.typed) ? facts.typed : {};
    const slots = [];
    for (const row of Array.isArray(rows) ? rows : []) {
      const re = row?.routineExercise ?? {};
      const ex = row?.exercise ?? {};
      if (re.groupKind === 'circuit') continue;
      const alloc = allocateExerciseVolume(ex);
      const primary = alloc.find((a) => a.role === 'primary') ?? null;
      const credits = {};
      for (const a of alloc) {
        if (a.role !== 'secondary' || !a.muscle || a.muscle === primary?.muscle) continue;
        credits[a.muscle] = (credits[a.muscle] || 0) + a.sets;
      }
      const base = re.recommendedSets == null ? NaN : Number(re.recommendedSets);
      // The planner's own model of this slot, where the plan carries it.
      const planned = isObject(plannedSlots[ex.id]) ? plannedSlots[ex.id] : null;
      const muscle = (typeof planned?.muscle === 'string' && planned.muscle) || (primary?.muscle ?? null);
      const typedRaw = typedSets[re.id];
      slots.push({
        id: re.id ?? `${routine?.id}:${ex.id}`,
        muscle,
        kind: (typeof planned?.kind === 'string' && planned.kind) || deriveParamKey(ex.equipmentCategory, ex.compoundIsolation),
        baseSets: Number.isFinite(base) ? base : undefined,
        credits: isObject(planned?.credits) ? planned.credits : credits,
        thinEquipment: thin.includes(ex.id),
        focus: muscle != null && facts?.roles?.[muscle] === 'focus',
        ...(typeof typedRaw === 'number' && Number.isFinite(typedRaw) && typedRaw >= 1 ? { typedSets: typedRaw } : {}),
      });
    }
    return { id: routine?.id, slots };
  });
}

/**
 * D219 review fix 1: the exercise each plan slot was PLANNED with, { routine
 * exercise id: exercise id }, from the plan's own rows. buildPlanSessions keeps
 * its slots exactly as prescribe reads them, so this rides beside them in the
 * serve context: an exercise a person puts in a slot for one session is not the
 * slot's planned exercise, and the slot's thin-equipment bonus is not its to
 * inherit (servedSetsCap). Pure.
 */
function plannedExerciseBySlot(routinesWithRows) {
  const out = {};
  for (const { rows } of Array.isArray(routinesWithRows) ? routinesWithRows : []) {
    for (const row of Array.isArray(rows) ? rows : []) {
      if (row?.routineExercise?.id != null && row?.exercise?.id != null) out[row.routineExercise.id] = row.exercise.id;
    }
  }
  return out;
}

/**
 * D219: the v2 serve context ({ programmeId, facts, sessions }) of a
 * programme, or null when its plan facts do not carry `version: 2` (every plan
 * the new planner did not build) or the plan has no routines. Reads the facts
 * first (unless the caller already has them), so a legacy plan costs one
 * query. Throws on a read failure: callers wrap it.
 */
async function loadPlanServeContext(programmeId, knownFacts) {
  const facts = knownFacts !== undefined ? knownFacts : await getProgrammePlanFacts(programmeId);
  if (facts?.version !== 2) return null;
  const routines = await getRoutinesForPlan(programmeId);
  if (!Array.isArray(routines) || routines.length === 0) return null;
  const routinesWithRows = [];
  for (const routine of routines) {
    // eslint-disable-next-line no-await-in-loop
    routinesWithRows.push({ routine, rows: await getRoutineExercisesWithDetails(routine.id) });
  }
  return {
    programmeId, facts, sessions: buildPlanSessions(routinesWithRows, facts), planned: plannedExerciseBySlot(routinesWithRows),
  };
}

/**
 * D219: the v2 serve context of the ACTIVE programme that owns `routineId`,
 * or null: a routine outside a programme, a programme that is not active, a
 * plan the new planner did not build, or ANY failure (a null context serves the
 * plan exactly as before, the FQ-4 multiplier). Never throws.
 */
export async function getPlanServeContextForRoutine(routineId) {
  try {
    if (!routineId) return null;
    const routine = await getRoutineById(routineId);
    const programmeId = routine?.programmeId ?? null;
    if (!programmeId) return null;
    const facts = await getProgrammePlanFacts(programmeId);
    if (facts?.version !== 2) return null;
    const programme = await getProgrammeById(programmeId);
    if (!programme?.isActive) return null;
    return await loadPlanServeContext(programmeId, facts);
  } catch (e) {
    logWarn('sessionAdjustments.planServeContext', e?.message);
    return null;
  }
}

/**
 * D219 lane C1b (register D219 build ruling 5): a MANUAL plan's every set count
 * is the person's own, served as typed in weeks 1 to 5 and at half in the
 * recovery week, never climbed on top. prescribe() serves a typed count as
 * typed in every week (the recovery week included), which is right for the one
 * count a person types on a plan the planner built (design 4.3) but would leave
 * a manual plan, where EVERY count is typed, with no recovery week at all. So,
 * for a plan whose facts say kind 'manual' and a week the block marks as its
 * recovery week (mesocycle_weeks.is_deload), each typed count is served as
 * round(half), never below 1. Every other plan, and every other week, comes
 * back exactly as it was given. This is the one resolver the logger, the mini
 * bar and the plan screens share (getSessionWeeklyAllocation), so they cannot
 * disagree. Pure.
 *
 * @param {object} args
 * @param {?object} args.facts  the plan's facts (the serve context's)
 * @param {?object} args.week   the mesocycle_weeks row of the week served
 * @param {Array<{exerciseId: ?string, slotId: ?string}>} args.exercises  today's rows
 * @param {Object<string, number>} args.allocation  exerciseId -> sets, as prescribe served it
 */
export function manualRecoveryWeekSets({ facts, week, exercises, allocation }) {
  if (facts?.version !== 2 || facts?.kind !== 'manual') return allocation;
  if (Number(week?.is_deload ?? week?.isDeload) !== 1) return allocation;
  const typed = facts.typed != null && typeof facts.typed === 'object' && !Array.isArray(facts.typed) ? facts.typed : {};
  const out = { ...allocation };
  for (const ex of Array.isArray(exercises) ? exercises : []) {
    const n = ex?.slotId != null ? typed[ex.slotId] : undefined;
    if (!ex?.exerciseId || typeof n !== 'number' || !Number.isFinite(n) || n < 1) continue;
    out[ex.exerciseId] = Math.max(1, Math.round(n / 2));
  }
  return out;
}

/**
 * D219 review fix 1 (design 4.12: "The swapped-in exercise is checked against the
 * caps like any other"): the most sets the exercise in one of today's rows may be
 * served. The week's sets come from the SLOT (the plan never hears of a one-off
 * swap), so an isolation exercise swapped into a slot that serves a compound's 4
 * sets would be served 4, past its cap of 3, on every read but the first (a
 * remount, a crash restore, the refetch after a swap). Each exercise carries its
 * own cap into the resolver instead:
 *  - the slot's own planned exercise: the cap the planner served the slot under
 *    (its kind, the thin-equipment bonus where the plan gave it, and a focus
 *    muscle's isolation exercise taking 4), so serving it is unchanged;
 *  - any other exercise in the slot (a one-off swap, a serve-time substitute):
 *    exerciseCap of ITS OWN kind, no thin bonus (that was the planned
 *    exercise's), and 4 for a focus muscle's isolation exercise per facts.roles,
 *    the muscle being the plan's own fact for the exercise else its primary;
 *  - undefined (no cap) for a plan the new planner did not build, a row with no
 *    slot, and a slot whose count the person typed: that count is served as typed
 *    over any cap (design 4.3: the caps bind the planner, never the person).
 * Pure.
 *
 * @param {{exercise: object, routineExercise: object}} row  one of today's rows
 * @param {?{facts: object, sessions: Array, planned?: Object<string, string>}} planContext
 * @returns {number|undefined}
 */
export function servedSetsCap(row, planContext) {
  const facts = planContext?.facts;
  if (facts?.version !== 2 || !Array.isArray(planContext?.sessions)) return undefined;
  const slotId = row?.routineExercise?.id;
  const exercise = row?.exercise;
  if (slotId == null || exercise?.id == null) return undefined;
  let slot = null;
  let sessionId = null;
  for (const session of planContext.sessions) {
    const hit = (Array.isArray(session?.slots) ? session.slots : []).find((x) => x?.id === slotId);
    if (hit) { slot = hit; sessionId = session.id; break; }
  }
  if (!slot) return undefined;
  if (typeof slot.typedSets === 'number' && Number.isFinite(slot.typedSets)) return undefined;
  if (planContext.planned?.[slotId] === exercise.id) {
    return exerciseCap(slot.kind, slot.thinEquipment === true, { focus: slot.focus === true });
  }
  const own = facts.slots?.[sessionId]?.[exercise.id];
  const muscle = (typeof own?.muscle === 'string' && own.muscle)
    || allocateExerciseVolume(exercise).find((a) => a.role === 'primary')?.muscle
    || null;
  const kind = deriveParamKey(
    exercise.equipmentCategory ?? exercise.equipment_category,
    exercise.compoundIsolation ?? exercise.compound_isolation,
  );
  return exerciseCap(kind, false, { focus: muscle != null && facts.roles?.[muscle] === 'focus' });
}

/**
 * FQ-4 (D96): resolve this session's per-exercise WORKING-SET base from the
 * week's persisted volume allocation. Reads the block's planned_muscle_volume
 * rows, splits them into this week's and the block's first week (the
 * baseline the routines were generated against), and scales through the pure
 * allocator. Returns { allocation, weekRows, v2 } - allocation is null when the
 * session has no mesocycle week or the rows are absent/unreadable, in which
 * case every caller falls back to the routine's static counts (identity).
 * Never throws.
 *
 * D219: for a plan the new planner built (the active programme's plan facts
 * carry version 2) the week's sets come from prescribe() through the same
 * allocator (computeWeeklySessionAllocation, planContext) and `v2` is true;
 * every other plan is served exactly as before. This is the ONE resolver every
 * reader of a week's set count goes through: the logger, the mini bar and the
 * plan screens (getCurrentWeekPlanSets below), so the person sees one number.
 * `planContext` is for a caller that already resolved the plan's context (the
 * plan screen resolves it once for all of a plan's routines); left undefined
 * the context is resolved from `workout.routineId`.
 */
/**
 * Register D227 lane B (lead ruling on the capability lane): the muscles a
 * week's planned rows show the reintroduction ramp bringing back (source
 * 'reintroduction', capability/reintroduction.js), each with the ramp's
 * level. Null when there are none.
 */
export function reintroductionCaps(weekRows) {
  const out = {};
  for (const r of Array.isArray(weekRows) ? weekRows : []) {
    const n = Number(r?.planned_sets ?? r?.plannedSets);
    if (r?.source === 'reintroduction' && r?.muscle && Number.isFinite(n)) out[r.muscle] = n;
  }
  return Object.keys(out).length ? out : null;
}

export async function getSessionWeeklyAllocation({ workout, exercises, planContext: given }) {
  const none = { allocation: null, weekRows: [], v2: false };
  try {
    if (!workout?.mesocycleWeekId) return none;
    const week = await getMesocycleWeekById(workout.mesocycleWeekId).catch(() => null);
    const mesocycleId = week?.mesocycle_id ?? week?.mesocycleId ?? null;
    if (!mesocycleId) return none;
    const rows = await getPlannedMuscleVolumeForBlock(mesocycleId).catch(() => []);
    if (!rows?.length) return none;
    const weekRows = rows.filter(r => r.mesocycle_week_id === workout.mesocycleWeekId);
    if (!weekRows.length) return none;
    const firstIndex = Math.min(...rows.map(r => Number(r.week_index)).filter(Number.isFinite));
    const baselineRows = rows.filter(r => Number(r.week_index) === firstIndex);
    const toMap = (list) => Object.fromEntries(list.map(r => [r.muscle, r.planned_sets]));
    const planContext = given !== undefined ? given : await getPlanServeContextForRoutine(workout.routineId);
    const todays = (exercises || []).map(e => ({
      exerciseId: e?.exercise?.id ?? e?.exerciseId ?? null,
      primaryMuscle: e?.exercise?.primaryMuscle ?? e?.primaryMuscle ?? null,
      recommendedSets: e?.routineExercise?.recommendedSets ?? e?.recommendedSets ?? null,
      slotId: e?.routineExercise?.id ?? null,
      // D219 review fix 1: the exercise in the slot today is held to its own cap.
      cap: servedSetsCap(e, planContext),
    }));
    const served = manualRecoveryWeekSets({
      facts: planContext?.facts,
      week,
      exercises: todays,
      allocation: computeWeeklySessionAllocation(todays, toMap(weekRows), toMap(baselineRows), planContext),
    });
    // D222 phase 6 (R62): a plan the structure engine built (facts.structure
    // version 3) serves each of its exercises the engine's own ladder for the
    // block week, typed counts still winning, and the ladder's effort where it
    // is above the week's (the next-day exception). An exercise the engine
    // did not build (added by hand later) keeps what it was served above.
    // Every other plan comes back exactly as it was.
    const ladder = structureServedWeek({
      facts: planContext?.facts,
      routineId: workout.routineId,
      weekIndex: Number(week?.week_index ?? week?.weekIndex),
      // A missing target stays missing (null), never 0: serve.js reads a
      // non-finite weekRir as "no block RIR".
      weekRir: blockWeekRir(week),
      isDeload: Number(week?.is_deload ?? week?.isDeload) === 1,
      exercises: todays,
      // D222 phase 7 (R74): the injury ramp's rows lower the ladder, never raise it.
      ramp: Object.fromEntries(weekRows.filter((r) => r.source === 'reintroduction')
        .map((r) => [r.muscle, Number(r.planned_sets)]).filter(([, v]) => Number.isFinite(v))),
    });
    // Register D227 (spec C1): an AUTHORED plan serves each of its exercises
    // the author's own sets for the block week's phase (the recovery week the
    // Reduction column), typed counts still winning; an exercise added by hand
    // keeps what it was served above. Every other plan comes back as it was.
    const weekIndex = Number(week?.week_index ?? week?.weekIndex);
    const isDeload = Number(week?.is_deload ?? week?.isDeload) === 1;
    // Lane B (lead ruling): a muscle the capability lane's reintroduction ramp
    // is bringing back (its row stamped 'reintroduction') is capped at the
    // ramp's level this week, on top of the authored ladder.
    const rampCaps = reintroductionCaps(weekRows);
    const authored = authoredServedWeek({
      facts: planContext?.facts,
      routineId: workout.routineId,
      mesocycleId,
      weekIndex,
      isDeload,
      exercises: todays,
      caps: rampCaps,
    });
    const allocation = (Object.keys(ladder.sets).length || Object.keys(authored.sets).length)
      ? { ...served, ...ladder.sets, ...authored.sets } : served;
    const rir = { ...ladder.rir, ...authored.rir };
    // planContext rides along (D219 lane R3) so the session's own +1 reads the
    // same plan facts the week was served from; callers read the fields they
    // need, and the `none` shape above is unchanged.
    return {
      allocation: Object.keys(allocation).length ? allocation : null, weekRows, v2: planContext != null, planContext,
      ...(Object.keys(rir).length ? { rir } : {}),
      ...(authored.phase ? { authoredWeek: { mesocycleId, weekIndex, isDeload, phase: authored.phase, caps: rampCaps } } : {}),
      // D222 phase 7 (R73): the block week, for the session's own plus one on
      // a structure plan (structurePlanLimits). Absent on every other plan.
      ...(isStructureFacts(planContext?.facts) ? { weekIndex: Number(week?.week_index ?? week?.weekIndex) } : {}),
    };
  } catch (e) {
    logWarn('sessionAdjustments.weeklyAllocation', e?.message);
    return none;
  }
}

/** The block week's RIR target, or null when it has none (null never becomes 0). */
function blockWeekRir(week) {
  const raw = week?.rir_target ?? week?.rirTarget;
  if (raw == null || raw === '') return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
}

// The limits of an exercise whose plan limits cannot be read: no room anywhere,
// so the session's own +1 never places a set on it (it fails closed).
const CLOSED_PLAN_LIMITS = Object.freeze({
  cap: 0, sessionDirect: 0, sessionDirectCap: 0, sessionFractional: 0, sessionFractionalCap: 0, weekFractional: 0, weekTop: 0,
});

/**
 * D219 (design 4.11): the limits the session's own +1 must stay inside, for
 * each exercise of today's session, on a plan the new planner built. Pure.
 *
 * Read from the plan's own facts and the week served for it, so the +1 and the
 * plan can never disagree about a cap:
 *  - cap: the exercise's own cap (science.exerciseCap: 4 for a compound, 3 for
 *    an isolation exercise, 4 for a focus muscle's isolation exercise, plus the
 *    thin-equipment bonus where the plan gave it);
 *  - sessionDirect and sessionFractional: the muscle's sets in today's session
 *    as the week is served, and sessionDirectCap and sessionFractionalCap the
 *    plan's session caps for it (the facts' own, else 8 direct and 11
 *    fractional);
 *  - weekFractional: the muscle's planned week across every session, and
 *    weekTop the role's top (checkinPlacement.roleTop: 20 for a standard
 *    muscle, design 4.11), the week the session's own +1 keeps it under.
 * Keyed by exercise id, in the shape computeSessionAdjustments reads as `plan`.
 * Returns null when the plan is not one the new planner built, or today's
 * routine is not one of its sessions: the caller then runs the +1 as it always
 * has (no plan), or closes every exercise's limits (a plan whose limits cannot
 * be read), so a plan the new planner built never gets an uncapped set.
 *
 * @param {object} args
 * @param {?object} args.planContext  { facts, sessions } (getPlanServeContextForRoutine)
 * @param {string} args.routineId     today's routine
 * @param {Object<string, number>} args.weekTargets  this week's direct-set target per muscle
 * @param {Array<{routineExercise: object, exercise: object}>} args.exercises  today's rows
 */
export function buildPlanLimits({ planContext, routineId, weekTargets, exercises, weekIndex = null, allocation = null }) {
  const facts = planContext?.facts;
  const sessions = planContext?.sessions;
  if (facts?.version !== 2 || !Array.isArray(sessions) || !routineId) return null;
  // D222 phase 7 (R73): a structure plan's plus one is its own gate.
  if (isStructureFacts(facts)) return structurePlanLimits({ facts, routineId, weekIndex, exercises, allocation });
  const served = prescribeWeek({
    sessions,
    weekTargets: weekTargets || {},
    facts: { exposureShares: facts.exposureShares, sessionCaps: facts.sessionCaps },
  });
  const here = sessions.find((s) => s?.id === routineId);
  const per = served.perSession?.[routineId];
  if (!here || !per) return null;

  const weekFractional = {};
  for (const total of Object.values(served.perSession || {})) {
    for (const [muscle, sets] of Object.entries(total?.fractional || {})) {
      weekFractional[muscle] = (weekFractional[muscle] || 0) + sets;
    }
  }
  const capOf = (muscle, which, fallback) => {
    const v = facts?.sessionCaps?.[muscle]?.[which];
    return Number.isFinite(v) && v > 0 ? v : fallback;
  };
  const slotById = new Map((here.slots || []).map((slot) => [slot?.id, slot]));
  const out = {};
  for (const row of Array.isArray(exercises) ? exercises : []) {
    const exerciseId = row?.exercise?.id;
    const slot = slotById.get(row?.routineExercise?.id);
    const muscle = slot?.muscle;
    if (exerciseId == null || !slot || !muscle) continue;
    out[exerciseId] = {
      cap: exerciseCap(slot.kind, slot.thinEquipment === true, { focus: slot.focus === true }),
      sessionDirect: per.direct?.[muscle] || 0,
      sessionDirectCap: capOf(muscle, 'direct', PER_SESSION.directCap),
      sessionFractional: per.fractional?.[muscle] || 0,
      sessionFractionalCap: capOf(muscle, 'fractional', PER_SESSION.fractionalCap),
      weekFractional: weekFractional[muscle] || 0,
      weekTop: roleTop(facts?.roles?.[muscle]),
    };
  }
  return out;
}

// What a structure plan's plus one leaves open: the gate has already judged
// the session and the week, so only the exercise's own room is read.
const OPEN = Number.MAX_SAFE_INTEGER;

/**
 * D222 phase 7 (R73): the session's own plus one on a structure plan. Minus
 * one is always allowed (less work). Plus one on an exercise is offered only
 * where the one gate (structure/stored.applyChange, this week only, an
 * automatic change) finds no new hard fault with one more set; otherwise the
 * exercise has no room (cap = the sets served), the safe direction. An
 * exercise the engine did not build has no limits here, so the caller closes
 * it (no plus one). Pure.
 * @param {object} args
 * @param {object} args.facts  the plan's facts (a structure plan)
 * @param {string} args.routineId
 * @param {number} args.weekIndex  the block week served today
 * @param {Array<{routineExercise: object, exercise: object}>} args.exercises  today's rows
 * @param {?Object<string, number>} args.allocation  exerciseId -> the sets served today
 */
export function structurePlanLimits({ facts, routineId, weekIndex, exercises, allocation }) {
  if (!Number.isInteger(weekIndex) || weekIndex < 1) return {};
  // eslint-disable-next-line global-require
  const { planFromFacts, findExercise, applyChange } = require('./structure/stored');
  const plan = planFromFacts(facts);
  if (!plan) return {};
  const out = {};
  for (const row of Array.isArray(exercises) ? exercises : []) {
    const exerciseId = row?.exercise?.id;
    if (exerciseId == null) continue;
    const ref = row?.routineExercise?.id != null && findExercise(plan, { routineExerciseId: row.routineExercise.id })
      ? { routineExerciseId: row.routineExercise.id }
      : { routineId, exerciseId };
    const at = findExercise(plan, ref);
    if (!at) continue;
    const ex = plan.sessions[at.si].exercises[at.ei];
    const served = Number.isFinite(allocation?.[exerciseId]) ? allocation[exerciseId]
      : (ex.weeks[weekIndex - 1] ? ex.weeks[weekIndex - 1].sets : null);
    if (!Number.isFinite(served)) continue;
    const r = applyChange(plan, { kind: 'setSets', ref: { sessionIndex: at.si, exerciseIndex: at.ei }, fromWeek: weekIndex, count: served + 1, onlyWeek: true }, { auto: true });
    out[exerciseId] = {
      cap: r.verdict === 'ok' ? served + 1 : served,
      sessionDirect: 0, sessionDirectCap: OPEN, sessionFractional: 0, sessionFractionalCap: OPEN, weekFractional: 0, weekTop: OPEN,
    };
  }
  return out;
}

/**
 * D219 (design 4.9: "the plan screens show stored rows the logger never serves"):
 * the sets a session of `routineId` serves in the plan's CURRENT week, for the
 * screens that show a plan session outside a workout (plan detail, routine
 * detail). It is the logger's own resolver run on the routine's stored rows
 * (getSessionWeeklyAllocation), so a screen and the logger cannot disagree.
 *
 * Returns { [routineExerciseId]: sets }, or null when the routine's plan is
 * not one the new planner built (the screen then shows its stored counts, as
 * today), there is no current week, or anything fails. Never throws.
 *
 * @param {object} args
 * @param {string} args.userId
 * @param {string} args.routineId
 * @param {Array<{routineExercise: object, exercise: object}>} args.rows  the routine's rows
 *        (getRoutineExercisesWithDetails)
 * @param {?object} [args.planContext]  the plan's context when the caller
 *        already resolved it (getPlanServeContextForRoutine); omit to resolve it
 */
export async function getCurrentWeekPlanSets({ userId, routineId, rows, planContext }) {
  try {
    if (!userId || !routineId || !Array.isArray(rows) || rows.length === 0) return null;
    const week = await getCurrentMesocycleWeek(userId);
    if (!week?.id) return null;
    const { allocation, v2 } = await getSessionWeeklyAllocation({
      workout: { mesocycleWeekId: week.id, routineId },
      exercises: rows,
      planContext,
    });
    if (!v2 || !allocation) return null;
    const bySlot = {};
    for (const row of rows) {
      const served = allocation[row?.exercise?.id];
      if (Number.isFinite(served) && row?.routineExercise?.id) bySlot[row.routineExercise.id] = served;
    }
    return Object.keys(bySlot).length ? bySlot : null;
  } catch (e) {
    logWarn('sessionAdjustments.currentWeekPlanSets', e?.message);
    return null;
  }
}

/**
 * The working sets the plan's workouts serve in one block week and in the
 * next, every session added up: the number the weekly review gives for the
 * planned climb. It is the logger's own resolver run on each routine's stored
 * rows, so the review and the workouts cannot disagree (the weekly rows'
 * per-muscle targets are not sets in a workout and must not be summed for it).
 * A row the resolver has no figure for, and a circuit's rounds, count as
 * stored. Any session that cannot be resolved in either week gives null: no
 * number rather than a partial one. Never throws.
 *
 * @param {{ userId: string, mesocycleId: string, weekIndex: number }} args
 * @returns {Promise<{ thisWeekSets: number, nextWeekSets: number } | null>}
 */
export async function getPlanWeekSetTotals({ userId, mesocycleId, weekIndex }) {
  try {
    if (!userId || !mesocycleId) return null;
    const plan = await getActivePlan(userId);
    const routines = plan?.id ? await getRoutinesForPlan(plan.id) : [];
    const weeks = await getMesocycleWeeks(mesocycleId);
    const ids = [weekIndex, weekIndex + 1]
      .map((n) => (weeks || []).find((w) => Number(w.week_index ?? w.weekIndex) === n)?.id);
    if (!routines?.length || !ids[0] || !ids[1]) return null;
    const totals = [0, 0];
    for (const routine of routines) {
      // eslint-disable-next-line no-await-in-loop
      const rows = await getRoutineExercisesWithDetails(routine.id);
      if (!rows?.length) continue;
      // eslint-disable-next-line no-await-in-loop
      const planContext = await getPlanServeContextForRoutine(routine.id);
      for (let i = 0; i < 2; i += 1) {
        // eslint-disable-next-line no-await-in-loop
        const { allocation } = await getSessionWeeklyAllocation({
          workout: { mesocycleWeekId: ids[i], routineId: routine.id }, exercises: rows, planContext,
        });
        if (!allocation) return null;
        for (const { routineExercise, exercise } of rows) {
          const served = routineExercise?.groupKind === 'circuit' ? null : allocation[exercise?.id];
          totals[i] += Number(served ?? routineExercise?.recommendedSets) || 0;
        }
      }
    }
    return totals[0] > 0 && totals[1] > 0 ? { thisWeekSets: totals[0], nextWeekSets: totals[1] } : null;
  } catch (e) {
    logWarn('sessionAdjustments.planWeekSetTotals', e?.message);
    return null;
  }
}

/**
 * D219 (design 4.14, lane R3 item 4): the served sets for the recovery forecast.
 * Returns the resolver recovery/load.loadPlannedSetsByRoutine takes,
 * (routineId, rows) => { [routineExerciseId]: sets } | null: the sets
 * getCurrentWeekPlanSets gives the plan screens (the logger's own resolver run
 * on the routine's rows), so a forecast, a screen and the logger read one
 * number. The plan's context is resolved once for all of a plan's routines.
 * Null for a plan the new planner did not build (the forecast then reads the
 * stored sets, as before) and on ANY failure: it never throws, so a failed read
 * can only leave the forecast where it was.
 *
 * The recovery loader imports none of this: the numbers are passed in from the
 * caller (Home, the Recovery cards), so the recovery domain stays free of this
 * module's route into coachApply.
 *
 * @param {string} userId
 */
export function servedSetsResolver(userId) {
  let context = null;
  return async (routineId, rows) => {
    try {
      if (!userId || !routineId) return null;
      if (!(context?.sessions || []).some((s) => s?.id === routineId)) {
        context = await getPlanServeContextForRoutine(routineId);
      }
      if (!context) return null;
      return await getCurrentWeekPlanSets({ userId, routineId, rows, planContext: context });
    } catch (e) {
      logWarn('sessionAdjustments.servedSets', e?.message);
      return null;
    }
  };
}

/**
 * Compute this session's adjustments and log them. Returns the decision list
 * for the store (drives the UI in Stage 4). Always resolves to an array; never
 * throws, so a failure here can never block or break starting a workout.
 *
 * @param {object} args
 * @param {string} args.userId
 * @param {object} args.workout    the just-created workout row (camelCase)
 * @param {Array}  args.exercises  the session's exercises ({ exercise, routineExercise })
 * @param {number} [args.now]
 */
export async function computeAndLogSessionAdjustments({ userId, workout, exercises, now = Date.now() }) {
  try {
    if (!userId || !workout?.id) return [];
    // v1: require an active mesocycle week (see header).
    if (!workout.mesocycleWeekId) return [];

    // FQ-4 (D96): this week's persisted volume allocation is the session's
    // per-exercise BASE - the routine's static count scaled to the week's
    // planned_muscle_volume for its muscle. Identity when no rows exist.
    // The session-layer ±1 tweaks below then apply on top of the allocated
    // base, so an applied coach change (or the recovery week's per-muscle
    // reductions) and the readiness tweaks compose instead of competing.
    const { allocation, weekRows, planContext, authoredWeek, weekIndex } = await getSessionWeeklyAllocation({ workout, exercises });

    // D219 (design 4.11): on a plan the new planner built, the +1 stays inside
    // that plan's caps (the exercise's, the session's and the role's top).
    // Register D227 (spec C1): an AUTHORED plan's caps replace the house caps.
    let planLimits = null;
    if (planContext) {
      try {
        planLimits = isAuthoredFacts(planContext.facts)
          ? authoredPlanLimits({
            facts: planContext.facts,
            routineId: workout.routineId,
            mesocycleId: authoredWeek?.mesocycleId ?? null,
            weekIndex: authoredWeek?.weekIndex,
            isDeload: authoredWeek?.isDeload === true,
            exercises,
            houseCaps: { directCap: PER_SESSION.directCap, fractionalCap: PER_SESSION.fractionalCap },
            caps: authoredWeek?.caps ?? null,
          })
          : buildPlanLimits({
            planContext,
            routineId: workout.routineId,
            weekTargets: Object.fromEntries((weekRows || []).map((r) => [r.muscle, r.planned_sets])),
            exercises,
            weekIndex,
            allocation,
          });
      } catch (e) {
        logWarn('sessionAdjustments.planLimits', e?.message);
      }
    }

    const todaysExercises = (exercises || [])
      .map(e => ({
        exerciseId: e?.exercise?.id ?? null,
        primaryMuscle: e?.exercise?.primaryMuscle ?? null,
        plannedSets: allocation?.[e?.exercise?.id]
          ?? e?.routineExercise?.recommendedSets ?? null,
        // A plan the new planner built fails CLOSED: an exercise whose limits
        // cannot be read takes no extra set (the easing and the holds still run).
        ...(planContext ? { plan: planLimits?.[e?.exercise?.id] ?? CLOSED_PLAN_LIMITS } : {}),
      }))
      .filter(e => e.exerciseId && e.primaryMuscle && Number.isFinite(e.plannedSets) && e.plannedSets >= 1);
    if (todaysExercises.length === 0) return []; // ad-hoc / empty session → silent

    // Campaign 1 P0-7 D13: a FAILED coach-output or mesocycle read must not
    // proceed with neutral defaults - that turned a deload week's silence
    // into a normal week, dropped the joint-pain/illness safety hold, and
    // re-opened the +1 path. Silence is this module's documented default,
    // so a read failure returns [] (no adjustments) rather than guessing.
    const READ_FAILED = Symbol('read_failed');
    const [signals, coachOutput, mesoWeek, landmarkHistory, weekly, recentEvents] = await Promise.all([
      getSessionAdjustmentSignals(userId),
      getLatestCoachOutput(userId).catch(() => READ_FAILED),
      getCurrentMesocycleWeek(userId).catch(() => READ_FAILED),
      getAdaptiveLandmarkHistory(userId).catch(() => []),
      // weeksBack 1, anchored at now → the trailing-7-day done-by-muscle volume.
      // The in-progress session isn't counted (is_completed = 1 filter).
      getWeeklyVolumeByMuscle(userId, 1, now).catch(() => []),
      // ~mesocycle window for the add-frequency cap (this week) and revert
      // memory (this meso). session_* events are namespaced so deload
      // evaluation (decision === 'deload_trigger') ignores them.
      getRecentAdaptationEvents(userId, 6).catch(() => []),
    ]);
    if (coachOutput === READ_FAILED || mesoWeek === READ_FAILED) return [];

    const landmarks = computeAdaptiveLandmarks(landmarkHistory ?? []);
    const lastWeek = (weekly && weekly.length) ? weekly[weekly.length - 1] : null;
    const doneThisWeekByMuscle = lastWeek?.volumeByMuscle ?? {};
    const weekStartMs = lastWeek?.weekStart ?? (now - WEEK_MS);
    const sessionEvents = (recentEvents || []).filter(e => String(e.decision ?? '').startsWith('session_'));

    // FQ-4 (D96): confirm-then-apply, end to end. The raw volumeSignal on
    // the LATEST STORED coach output used to reach the session engine
    // whether or not the user ever tapped Apply - so an unapplied "pull
    // back" proposal silently suppressed the session +1 path (the inverted
    // half of PM-02). An ordinary proposal now only influences a session
    // once it is a PERSISTED APPLIED TARGET: this week's rows carrying
    // source 'coach'. safetyHold is NOT gated - it is hard safety behaviour
    // explicitly defined as automatic, exactly the exception the founder
    // ruling names.
    const appliedGovernsWeek = (weekRows || []).some(r => r.source === 'coach');
    const gatedCoachOutput = coachOutput
      ? { ...coachOutput, volumeSignal: appliedGovernsWeek ? coachOutput.volumeSignal : 0 }
      : coachOutput;

    const input = buildSessionAdjustmentInput({
      todaysExercises,
      perMuscle: signals.perMuscle,
      checkin: signals.checkin,
      presessionSoreness: workout.soreness24hBefore ?? null,
      presessionIntent: workout.preWorkoutIntent ?? null,
      coachOutput: gatedCoachOutput,
      isDeload: !!mesoWeek?.isDeload,
      weeklyVolumeByMuscle: doneThisWeekByMuscle,
      landmarks,
      recentSessionEvents: sessionEvents,
      weekStartMs,
      now,
    });

    // "Short on time" (lib/shortOnTime.js): in a workout the person shortened, the coach adds no set, and none is logged,
    // so a set never given does not use up this week's one addition. A set the coach takes off still stands: the logger
    // uses the lower of the two counts, and it is there if the full workout is put back.
    const shortened = isShortened(exercises);
    // Nor while a new phone is still bringing the history back (sync/historyHold.js): what was trained, and the limits
    // learned from it, are only partly here. Easing a session and the safety holds stand.
    // eslint-disable-next-line global-require
    const hold = require('./sync/historyHold');
    // The last six weeks are what the volume counts and signals above are read from.
    const noAdding = shortened || await hold.isHistoryMissing(userId, now - 6 * WEEK_MS, Infinity);
    const whole = await hold.historyIsWhole(userId);
    const decisions = computeSessionAdjustments(input).filter((d) => !(d.setDelta > 0 && (noAdding || !whole(d.exerciseId))));

    // Log every decision (adjustments AND interesting holds) with exerciseId.
    // Best-effort: a failed write still leaves the in-memory decision driving
    // the UI for this session.
    for (const d of decisions) {
      try {
        await createAdaptationEvent({
          mesocycleWeekId: workout.mesocycleWeekId,
          muscle: d.muscle,
          exerciseId: d.exerciseId,
          decision: d.reasonCode,
          delta: d.setDelta,
          reasonCode: d.reasonCode,
          reasonText: d.reasonText,
          signals: d.signals,
        });
      } catch (_e) { /* best-effort logging */ }
    }

    return decisions;
  } catch (e) {
    logWarn('sessionAdjustments.compute', e?.message);
    return [];
  }
}

// ── B2: readiness-informed session tweaks (downward-only rule table) ─────────
//
// Expands COMP-015's line with visible, deterministic tweaks driven by the
// pre-session intent-sheet answer ('sharp' | 'average' | 'below_par'). A fixed
// rule table, no learning, and strictly downward-only: a tweak may lower this
// session's TARGET sets or suggested load, never raise them, and good
// readiness never pushes beyond the plan (at most a written acknowledgement).
//
// Everything below is pure: no I/O, no clock reads, no randomness, so the
// same inputs always give the same output. The tweaks are presented suggestions
// applied to the session's targets display only; the stored plan, routines and
// logged sets are never touched, and the user can dismiss them at any time
// ("Use planned targets instead" in the exercise info sheet).
//
// HARD INVARIANT (fuzz-enforced in __tests__/sessionAdjustments.test.js): for
// EVERY readiness input and plan shape, adjusted sets <= planned sets and
// adjusted load <= planned load.

export const READINESS_RULES = Object.freeze({
  below_par: Object.freeze({
    setDelta: -1,     // one set fewer per exercise, floored at 1 working set
    loadFactor: 0.95, // suggested load trimmed 5%, rounded DOWN to 0.25
    whySets: Object.freeze({
      sleep: 'Rough night: one set fewer on each lift today keeps quality up.',
      energy: 'Low energy today: one set fewer on each lift keeps quality up.',
      default: 'Feeling below par: one set fewer on each lift today keeps quality up.',
    }),
    whyLoad: 'Suggested loads are a little lighter so every rep stays controlled.',
  }),
  average: Object.freeze({ setDelta: 0, loadFactor: 1 }),
  sharp: Object.freeze({
    setDelta: 0, // good readiness NEVER pushes beyond the plan
    loadFactor: 1,
    acknowledgement: "Feeling sharp. Today's plan fits as written, so nothing changes.",
  }),
});

/**
 * Resolve the intent-sheet answer (plus the optional readiness chips, used
 * only to pick the why wording) into this session's tweak. Pure table lookup.
 *
 * @param {string|null} intent  'sharp' | 'average' | 'below_par' | null
 * @param {object} [chips]      { sleepQuality, energyScore } from the intent
 *                              sheet's optional rows (2 = Poor/Low)
 * @returns {object|null} { intent, reduces, setDelta, loadFactor, whySets,
 *                          whyLoad, acknowledgement } or null when the answer
 *                          is missing/unknown
 */
export function getReadinessTweak(intent, { sleepQuality = null, energyScore = null } = {}) {
  const rule = READINESS_RULES[intent];
  if (!rule) return null;
  const reduces = rule.setDelta < 0 || rule.loadFactor < 1;
  let whySets = null;
  if (reduces && rule.whySets) {
    // Deterministic tie-break: poor sleep outranks low energy.
    whySets = sleepQuality === 2
      ? rule.whySets.sleep
      : energyScore === 2
        ? rule.whySets.energy
        : rule.whySets.default;
  }
  return {
    intent,
    reduces,
    setDelta: rule.setDelta,
    loadFactor: rule.loadFactor,
    whySets,
    whyLoad: reduces ? (rule.whyLoad ?? null) : null,
    acknowledgement: rule.acknowledgement ?? null,
  };
}

/**
 * Downward-only set-target adjustment. Never returns more than plannedSets,
 * never below 1 working set; degenerate plan shapes pass through unchanged.
 */
export function applyReadinessToSets(plannedSets, tweak) {
  if (!Number.isFinite(plannedSets)) return plannedSets;
  if (!tweak || !(tweak.setDelta < 0)) return plannedSets;
  // T5: the graded return carries its own floor of two sets (`minSets`); every
  // other tweak keeps the floor of one. Never above the plan either way.
  const floor = Number.isFinite(tweak.minSets) ? tweak.minSets : 1;
  return Math.min(plannedSets, Math.max(floor, plannedSets + tweak.setDelta));
}

/**
 * Downward-only suggested-load adjustment. Rounds DOWN to the nearest 0.25 so
 * rounding can never lift the suggestion back above plan; a load too small to
 * trim on that grid (or non-positive) stays as planned.
 */
export function applyReadinessToLoad(plannedLoad, tweak) {
  if (!Number.isFinite(plannedLoad) || plannedLoad <= 0) return plannedLoad;
  if (!tweak || !(tweak.loadFactor < 1)) return plannedLoad;
  const trimmed = Math.floor(plannedLoad * tweak.loadFactor * 4) / 4;
  if (trimmed <= 0) return plannedLoad;
  return Math.min(plannedLoad, trimmed);
}

// applyReadinessToTargets (the readiness load trim over a computeSetTargets
// targets array) was RETIRED in Campaign 20 Phase 2 Stage 12
// (docs/live-prescription-campaign-20-2026-08-16/
// CAMPAIGN-20-PHASE-1-DESIGN.md §3, authority #9: KEEP applies to
// applyReadinessToLoad/Sets only, both untouched above). It had zero
// production callers once ActiveWorkoutScreen.js was wired through the
// resolver; the resolver mirrors applyReadinessToLoad internally as a senior
// override applied AFTER resolution, exactly as before.

// ── C18 re-entry amendment: reuse B2, don't reinvent it ─────────────────────
//
// The athlete's explicit "I haven't trained" answer (reEntryCheck.js,
// reEntryEaseState.js) earns the SAME downward-only step as a below-par
// readiness answer - one fewer working set where possible, suggested load
// trimmed 5%, both floored/rounded by the exact guards above. It is NOT
// built by calling getReadinessTweak('below_par', ...): that would fabricate
// a below-par reading the athlete never gave for THIS session, and the
// below_par why-text (sleep/energy) would misattribute a stated fact about a
// training gap to how they slept last night. The magnitude is read from
// READINESS_RULES.below_par so the two mechanisms can never silently
// diverge; only the provenance and copy are distinct and honest about their
// own cause.

/**
 * The re-entry tweak, same shape and magnitude as a below-par readiness
 * tweak, distinct provenance. `because: 'athlete_reentry_choice'` - never
 * 'below_par' - so nothing downstream (telemetry, adaptation_events, a
 * future audit) can read this as fabricated readiness evidence.
 */
export function getReEntryEaseTweak() {
  const rule = READINESS_RULES.below_par;
  return {
    intent: 'reentry',
    reduces: true,
    setDelta: rule.setDelta,
    loadFactor: rule.loadFactor,
    whySets: 'Welcome back: one set fewer on each lift today keeps quality up.',
    whyLoad: rule.whyLoad,
    acknowledgement: null,
    because: 'athlete_reentry_choice',
  };
}

/**
 * Resolve the SINGLE tweak a session actually shows, composing the
 * intent-sheet reading with an active re-entry-ease decision WITHOUT ever
 * stacking two downward steps. Both mechanisms cap at the identical
 * below-par magnitude, so applying both in sequence would silently double
 * the reduction (-2 sets, load trimmed twice) - forbidden by the re-entry
 * amendment. Composing by choosing ONE tweak object (never summing two)
 * makes that structurally impossible rather than merely avoided by
 * convention.
 *
 * When the intent sheet already reduces for a real reason given THIS
 * session (poor sleep, low energy), that reason leads - it is the more
 * specific, same-day signal. Re-entry easing then only fills in when the
 * intent sheet itself did not call for a reduction.
 *
 * NOT tier-gated here: the caller decides whether the intent-sheet reading
 * applies, but re-entry easing is the athlete's own explicit answer to a
 * question every user is asked, and must never be withheld merely because it
 * happens to reuse this machinery.
 */
export function resolveSessionEasingTweak({ intent, chips, reEntryEaseActive } = {}) {
  const intentTweak = getReadinessTweak(intent, chips);
  if (intentTweak?.reduces) return intentTweak;
  if (reEntryEaseActive) return getReEntryEaseTweak();
  return intentTweak;
}
