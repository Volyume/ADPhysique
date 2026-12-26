/**
 * feedbackWorkout.js: the facts of one finished workout, in the shape the "Ask for feedback" text builder takes
 * (askForFeedback/buildFeedbackPrompt.js, founder 24 Dec 2026).
 *
 * The first half is pure. The second reads this phone's own records and is the only part with I/O; it writes nothing and
 * sends nothing.
 *
 * The rule throughout: a fact this phone did not keep is left out, never guessed. The evidence is rebuilt as the logger
 * had it at the START of the workout (ActiveWorkoutScreen's history load), so a workout opened months later never
 * explains itself with sessions that came after it.
 */
import { buildFeedbackPrompt } from './askForFeedback/buildFeedbackPrompt';
import { decisionFromPacket } from './askForFeedback/reasons';
import { assembleEvidencePacket } from './livePrescription';
import { generateDeloadPrescription } from './algorithms';
import { resolveSessionEasingTweak } from './sessionAdjustments';
import { resolveRecoveryState, RECOVERY_STATE } from './recoveryState';
import { getBlockStatus } from './mesocycle';
import { localDayKey } from './dayKey';
import { gymUnitFor } from './gymLoad';
import { withholdsWeightFigures } from './safetyState';
import { leftOutByWorkout, SHORT_ON_TIME, trimmedByChoice } from './shortOnTime';
import { countProgressSets } from './workoutHelpers';
import { barKgFor } from './warmupRamp';

const DAY_MS = 86400000;
const SESSIONS_READ = 6; // the logger reads six, so recovery weeks cannot use up the three it learns from
const EVIDENCE_SESSIONS = 3;

const num = (v) => (v != null && v !== '' && Number.isFinite(Number(v)) ? Number(v) : null);
const setTypeOf = (s) => s?.setType ?? s?.set_type ?? 'straight';

// ── Pure ────────────────────────────────────────────────────────────────────

/**
 * May the action be shown for this workout? The builder itself answers, from the same safety state it is given for the
 * text, so the action and the text can never disagree.
 * @param {object|null} safety  a safety state (useSafetyState)
 * @param {Array<{ loggedSets?: object[] }>} exercises  the summary's own exercises
 */
export function feedbackAvailable(safety, exercises) {
  const lifts = (Array.isArray(exercises) ? exercises : []).map((e) => ({ name: e?.name, sets: e?.loggedSets }));
  return !buildFeedbackPrompt({ safety, session: { startedAt: 0 }, lifts }).blocked;
}

/** May "Include body weight" be offered? Never while weight figures are withheld, or with no weight on record. */
export function bodyWeightOffered({ safety, holdReason, bodyWeightKg }) {
  return !holdReason && !withholdsWeightFigures(safety) && num(bodyWeightKg) > 0;
}

/**
 * When the workout was, decided once here for every sentence about it: 'today' (finished on this calendar day),
 * 'earlier' (another day, and nothing finished since) or 'since' (a later workout has been finished). `daysAgo` counts
 * calendar days, and `asOf` is now, for what the coach would ask for next.
 */
export function whenDone({ endedAt, trainedLater, now }) {
  const midday = (ms) => new Date(ms).setHours(12, 0, 0, 0);
  const daysAgo = localDayKey(endedAt) === localDayKey(now) ? 0 : Math.max(0, Math.round((midday(now) - midday(endedAt)) / DAY_MS));
  if (daysAgo === 0) return { when: 'today', daysAgo, asOf: now };
  return { when: trainedLater ? 'since' : 'earlier', daysAgo, asOf: now };
}

const CUT = {
  history: (d) => d.replace(/ left out to keep it short\.$/, ''),
  next: () => 'what your coach plans for each lift next',
  lift_detail: (d) => d.replace(/^(\d+ lifts?) .*$/, 'the detail of $1 that met the plan'),
};

/** "Left out to keep it short: 2 earlier sessions." from the builder's notes, or null when nothing was cut for length. */
export function cutNote(omitted) {
  const parts = (Array.isArray(omitted) ? omitted : []).filter((o) => CUT[o?.key]).map((o) => CUT[o.key](String(o.detail ?? '')));
  return parts.length ? `Left out to keep it short: ${parts.join('; ')}.` : null;
}

/**
 * Which logged lifts were in the plan, and which planned lifts were not done.
 *
 * A one-off swap is not recorded, so a planned lift with no sets beside a lift that is not in the plan may be one swap
 * rather than one missed and one added. Then neither is said. A lift the app itself swapped or left out for an injury or
 * limitation is recorded: the swap counts as planned, and neither is ever called missed.
 *
 * @param {object} p
 * @param {string[]} p.loggedIds
 * @param {Array<{ exerciseId: string, name: string, slotId: string, changedAt: number }>} p.planRows  the routine's rows now
 * @param {Array<object>} p.effects  the workout's constraint record
 * @param {string[]} [p.leftOut]  exercise ids left out by choice ("Short on time"): never missed, and never half of a swap
 * @param {number} p.startedAt
 * @param {boolean} p.fresh  true straight after the finish: the plan has not had time to change since
 * @returns {{ rowFor: Map<string, object>, skipped: string[], added: Set<string> }}
 */
export function matchPlan({ loggedIds, planRows, effects = [], leftOut = [], startedAt, fresh }) {
  const rowFor = new Map();
  const excused = new Set(leftOut);
  const swappedTo = new Map();
  for (const e of effects) {
    if (e?.effect === 'substituted' && e.exerciseTo) swappedTo.set(e.exerciseTo, e.exerciseFrom);
    if (['substituted', 'omitted', 'declined_today'].includes(e?.effect)) excused.add(e.exerciseFrom);
  }
  for (const id of loggedIds) {
    const row = planRows.find((r) => r.exerciseId === id) ?? planRows.find((r) => r.exerciseId === swappedTo.get(id));
    if (row) rowFor.set(id, row);
  }
  const unplanned = loggedIds.filter((id) => !rowFor.has(id) && !swappedTo.has(id));
  const notDone = planRows.filter((r) => !loggedIds.includes(r.exerciseId) && !excused.has(r.exerciseId)
    && num(r.changedAt) != null && r.changedAt <= startedAt);
  const clear = !(unplanned.length && notDone.length);
  const changed = planRows.some((r) => !(num(r.changedAt) <= startedAt));
  return {
    rowFor,
    skipped: clear && !unplanned.length ? [...new Set(notDone.map((r) => r.name))] : [],
    added: new Set(clear && fresh && !changed && planRows.length ? unplanned : []),
  };
}

/** The recovery week's own targets for a lift, sized from its last session outside that week, as the logger sizes them. */
export function recoveryTargets(sessions, recoveryWeekId, fallbackSets = []) {
  const sizes = (r) => !['warmup', 'myo_reps', 'rest_pause'].includes(setTypeOf(r));
  const last = sessions.find((h) => !(h.mesocycleWeekId && h.mesocycleWeekId === recoveryWeekId));
  const own = (last?.sets ?? []).filter((r) => sizes(r) && Number(r?.weight) > 0).map((r) => ({
    weight: r.weight, actualReps: r.actualReps ?? r.actual_reps ?? r.reps, setType: setTypeOf(r), rir: r.rir,
  }));
  const base = own.length ? own : fallbackSets.filter(sizes);
  const targets = base.length ? generateDeloadPrescription(base, true) : [];
  return targets.length ? targets.map((t) => ({ weight: t.weight, reps: t.reps })) : null;
}

/**
 * The sessions the logger's packet reads: the latest six, stopping once three that count as evidence are held. A recovery
 * week and a day eased on purpose (the readiness answer) do not use up one of the three, so two eased days in a row
 * cannot push the session that decides the next weight out of view.
 */
export function evidenceSessions(sessions) {
  const out = [];
  let counted = 0;
  for (const s of sessions.slice(0, SESSIONS_READ)) {
    if (counted === EVIDENCE_SESSIONS) break;
    if (!s.isDeload && !s.eased) counted += 1;
    out.push(s);
  }
  return out;
}

/**
 * How many sets the lift was served that day, or null when this phone cannot say. A readiness or "I haven't trained"
 * easing takes a set off and can be turned down in the workout, and neither answer is kept, so an eased day has no count.
 */
export function servedSets({ row, allocated, delta = 0, eased = false }) {
  if (!row || eased) return null;
  const base = num(allocated) ?? num(row.sets);
  return base != null && base > 0 ? Math.max(1, base + (num(delta) ?? 0)) : null;
}

/** The served count held to what the person kept when they shortened the workout. A lift left out and done anyway has no count. */
export function keptSets(leftOut, row, served) {
  const line = row ? leftOut.find((l) => l.exerciseId === row.exerciseId) : null;
  if (!line) return served;
  return line.kept > 0 ? Math.min(served ?? line.kept, line.kept) : null;
}

/**
 * Did the logger fill in this lift's starting weight from an earlier session? The logger's record says so for a workout
 * just finished. Later, only a first set kept as it was filled in proves it; a typed one is not counted.
 */
export function weightSuggested({ recorded, first, hasHistory }) {
  if (!hasHistory || !(num(first?.weight) > 0)) return false;
  return recorded ? num(recorded.weightKg) > 0 : (first.entryTyped ?? first.entry_typed) === 0;
}

/**
 * One lift as the builder takes it.
 *
 * `recorded` is what the logger handed over (exact). Without it the decision is worked out again, and a readiness easing
 * is then trusted only when the first set was kept as the screen filled it in, because the easing can be turned down.
 * `trainedSince` drops the "next session" line: that session has already happened.
 */
export function feedbackLift({
  group, row, packet = null, recorded = null, sets = null, delta = 0, added = false, shortened = false, history = [], trainedSince = false, startedAt,
}) {
  const rows = group.rows;
  const asked = rows.find((s) => num(s.targetRepsMin ?? s.target_reps_min) != null);
  const first = rows.find((s) => setTypeOf(s) !== 'warmup');
  let decision = recorded;
  let evidence = packet;
  if (!decision && packet) {
    decision = decisionFromPacket(packet, { before: startedAt });
    if (decision?.eased && (first?.entryTyped ?? first?.entry_typed) !== 0) decision = null;
    // Said here, so the builder does not work the same one out again.
    if (!decision) evidence = { authored: packet.authored ?? null };
  }
  if (trainedSince && evidence) evidence = decision ? null : { authored: evidence.authored ?? null };
  return {
    exerciseId: group.exerciseId,
    name: group.name,
    exerciseType: group.exerciseType,
    loadSemantics: group.loadSemantics,
    sets: rows,
    prescription: row ? {
      sets,
      repsMin: num(asked?.targetRepsMin ?? asked?.target_reps_min) ?? num(row.repsMin),
      repsMax: num(asked?.targetRepsMax ?? asked?.target_reps_max) ?? num(row.repsMax),
    } : null,
    packet: row ? evidence : null,
    decision: row ? decision : null,
    setDelta: row && sets != null ? delta : 0,
    added,
    shortened, // fewer sets than planned by choice: the engine raises nothing from it
    suggestedWeight: weightSuggested({ recorded, first, hasHistory: history.length > 0 }),
    history: history.map((h) => ({ at: h.at, sets: h.sets, recoveryWeek: !!h.isDeload })),
  };
}

// ── Reads (this phone only) ─────────────────────────────────────────────────

/** The block week the workout was served in, and the week the logger read its easing from (the calendar's). */
function blockContext({ workout, block, weeks, startedAt }) {
  const none = { senior: null, isDeload: false, finished: false, plan: { week: null, weeks: null, weekRir: null, recovery: null } };
  if (!block?.startDate || !weeks.length) return none;
  const total = num(block.plannedWeeks) || num(block.durationWeeks) || 5;
  const status = getBlockStatus(block.startDate, total, startedAt);
  const indexOf = (w) => num(w?.week_index ?? w?.weekIndex);
  const at = Math.min(Math.max(1, status.currentWeek), total);
  const senior = weeks.find((w) => indexOf(w) === at) ?? null;
  const own = weeks.find((w) => w.id === workout.mesocycleWeekId) ?? senior;
  const isDeload = Number(senior?.is_deload ?? senior?.isDeload) === 1;
  const state = isDeload ? resolveRecoveryState({ weekIndex: at, plannedWeeks: total, deloadWeek: block.deloadWeek ?? null, isDeload })?.state : null;
  const shown = isDeload ? senior : own;
  return {
    senior,
    isDeload,
    finished: !!status.awaitingDecision,
    plan: {
      // A finished block has no live week to name.
      week: status.awaitingDecision ? null : indexOf(shown),
      weeks: status.awaitingDecision ? null : total,
      weekRir: num(own?.rir_target ?? own?.rirTarget),
      recovery: !isDeload ? null : state === RECOVERY_STATE.ADAPTIVE_RECOVERY_ADJUSTMENT ? 'adaptive' : 'planned',
    },
  };
}

/** Does the plan now ask for another rep range than the one saved with these sets? */
function rangeChanged(rows, row) {
  const asked = rows.find((s) => num(s.targetRepsMin) != null);
  return !!asked && !!row && (num(row.repsMin) !== num(asked.targetRepsMin) || num(row.repsMax) !== num(asked.targetRepsMax));
}

/** Whether the next session of this plan falls in a recovery week. False when it cannot be told. */
async function nextFallsInRecovery(userId, programmeId, weeks) {
  // eslint-disable-next-line global-require
  const pos = await require('./programmePosition').resolveProgrammePosition(userId).catch(() => null);
  if (!pos || !programmeId || pos.planId !== programmeId || pos.activeWeekIndex == null) return false;
  if (!pos.nextSession && !pos.weekResolved) return false;
  const next = pos.nextSession ? pos.activeWeekIndex : pos.activeWeekIndex + 1;
  const row = weeks.find((w) => num(w.week_index ?? w.weekIndex) === next);
  return Number(row?.is_deload ?? row?.isDeload) === 1;
}

/**
 * Read everything the builder needs for one finished workout.
 *
 * @param {object} p
 * @param {string} p.userId
 * @param {string} p.workoutId
 * @param {'kg'|'lbs'} p.units  the gym unit
 * @param {object|null} p.userProfile  the store's profile
 * @param {string} [p.bodyWeightUnits]
 * @param {Object<string, object>|null} [p.openingDecisions]  the logger's hand-over; present only straight after a finish
 * @param {{ difficulty?: number|null, jointDiscomfort?: number|null }} [p.ratings]  answers given on the screen, not saved yet
 * @param {object[]} [p.records]
 * @param {number} [p.now]
 * @returns {Promise<{ input: object, bodyWeightKg: number|null, holdReason: string|null }>} input: buildFeedbackPrompt's
 *   argument without `safety` and `includeBodyWeight`, which the sheet adds
 */
export async function loadFeedbackWorkout({
  userId, workoutId, units, userProfile = null, bodyWeightUnits, openingDecisions = null, ratings = {}, records = [], now = Date.now(),
}) {
  /* eslint-disable global-require */
  const db = require('./database');
  const { groupSessionExercises } = require('./sessionReport');
  const { readDeficitHold } = require('./deficitHold');
  const { normaliseMaintenanceInputs } = require('./effectiveMaintenanceService');
  const { getSessionWeeklyAllocation } = require('./sessionAdjustments');
  const { loadAuthoredContext, loadAuthoredProgression } = require('./library/authoredCoachIO');
  const { isAuthoredFacts } = require('./library/authored');
  const { RE_ENTRY_GAP_DAYS } = require('./reEntryCheck');
  // The bar in Settings, as the logger reads it.
  const { barWeight } = require('../store/useAppStore').default.getState();
  /* eslint-enable global-require */

  const [workout, allRows, lookup, allWorkouts, hold] = await Promise.all([
    db.getWorkoutById(workoutId),
    db.getWorkoutSetsForWorkout(workoutId),
    db.getExerciseLookup(),
    db.getAllWorkouts(userId),
    readDeficitHold(userId, { userProfile }),
  ]);
  if (!workout) throw new Error('This workout is not on this phone');
  const startedAt = num(workout.startedAt);
  const endedAt = num(workout.endedAt) ?? startedAt;
  const groups = groupSessionExercises(allRows.filter((r) => !(r.deletedAt ?? r.deleted_at)), lookup);
  const done = allWorkouts.filter((w) => w.isCompleted && !w.deletedAt && w.id !== workoutId);
  const byId = new Map(done.map((w) => [w.id, w]));
  const later = done.some((w) => num(w.startedAt) > startedAt);
  const timing = whenDone({ endedAt, trainedLater: later, now });
  const lastBefore = done.reduce((m, w) => (num(w.startedAt) < startedAt ? Math.max(m, num(w.startedAt)) : m), 0);
  const fresh = !!openingDecisions;

  const weekRows = new Map();
  const weekOf = async (id) => {
    if (!id) return null;
    if (!weekRows.has(id)) weekRows.set(id, await db.getMesocycleWeekById(id).catch(() => null));
    return weekRows.get(id);
  };

  const planned = !!workout.routineId;
  let block = null;
  let weeks = [];
  let routine = null;
  let planRows = [];
  let effects = [];
  if (planned) {
    const [mesos, rows, record, routineRow] = await Promise.all([
      workout.mesocycleId ? db.getAllMesocyclesForUser(userId) : [],
      db.getRoutineExercisesWithDetails(workout.routineId),
      db.getSessionConstraintEffect(userId, workoutId),
      db.getRoutineById(workout.routineId),
    ]);
    block = mesos.find((m) => m.id === workout.mesocycleId) ?? null;
    weeks = block ? await db.getMesocycleWeeks(block.id) : [];
    routine = routineRow;
    effects = Array.isArray(record?.effects) ? record.effects : [];
    planRows = rows.map(({ routineExercise: re, exercise }) => ({
      slotId: re.id,
      exerciseId: exercise.id,
      name: exercise.name,
      exercise,
      routineExercise: re,
      sets: re.recommendedSets,
      repsMin: re.recommendedRepsMin,
      repsMax: re.recommendedRepsMax,
      changedAt: Math.max(num(re.createdAt) ?? 0, num(re.updatedAt) ?? 0),
    }));
  }
  const ctx = blockContext({ workout, block, weeks, startedAt });
  const nextIsRecovery = !later && !ctx.isDeload && weeks.length > 0 && await nextFallsInRecovery(userId, routine?.programmeId, weeks);
  // Opened on another day, the block may have finished or reached a recovery week by now. The logger would then not ask
  // for the lift's normal next weight, so none is named.
  const liveWeek = timing.when === 'earlier' && planned ? await db.getCurrentMesocycleWeek(userId) : null;
  const nextUnsure = !!liveWeek && (!!liveWeek.awaitingDecision || (!!liveWeek.isDeload && !nextIsRecovery));
  // "Short on time": what the person left out by choice was not asked for, so none of it is missed.
  const allEvents = planned && workout.mesocycleWeekId ? await db.getAllAdaptationEventsForUser(userId) : [];
  const leftOut = leftOutByWorkout(allEvents).get(workoutId) ?? [];
  const { rowFor, skipped, added } = matchPlan({
    loggedIds: groups.map((g) => g.exerciseId), planRows, effects, startedAt, fresh,
    leftOut: leftOut.filter((l) => l.kept === 0).map((l) => l.exerciseId),
  });

  // The logger's one set-count resolver, on the lifts as they were served.
  const loggerExercise = (g, row) => (row?.exerciseId === g.exerciseId ? row.exercise : lookup.get(g.exerciseId) ?? { id: g.exerciseId });
  const { allocation } = planned ? await getSessionWeeklyAllocation({
    workout,
    exercises: planRows.map((row) => {
      const g = groups.find((x) => rowFor.get(x.exerciseId) === row);
      return { exercise: g ? loggerExercise(g, row) : row.exercise, routineExercise: row.routineExercise };
    }),
  }) : { allocation: null };
  // The set the coach added or took off for this workout is saved with the lift at its start; turning it down is saved too.
  const events = allEvents
    .filter((e) => e.exerciseId && e.reasonCode !== SHORT_ON_TIME && e.mesocycleWeekId === workout.mesocycleWeekId && e.createdAt >= startedAt && e.createdAt <= endedAt + 60000);
  const deltaFor = (id) => {
    const own = events.filter((e) => e.exerciseId === id);
    if (own.some((e) => e.reasonCode === 'session_adjustment_reverted')) return 0;
    return num(own.find((e) => num(e.delta))?.delta) ?? 0;
  };

  const facts = routine?.programmeId ? await db.getProgrammePlanFacts(routine.programmeId) : null;
  const authoredPlan = isAuthoredFacts(facts);
  const authoredNow = authoredPlan ? await loadAuthoredContext(userId).catch(() => null) : null;
  const authoredKnown = !!authoredNow?.phase && !!ctx.senior && authoredNow.programmeId === routine.programmeId && authoredNow.week?.id === ctx.senior.id;

  const tweak = ctx.isDeload ? null : resolveSessionEasingTweak({
    intent: workout.preWorkoutIntent ?? null, chips: { sleepQuality: workout.sleepQuality, energyScore: workout.energyScore },
  });

  const lifts = [];
  for (const g of groups) {
    const row = rowFor.get(g.exerciseId) ?? null;
    // eslint-disable-next-line no-await-in-loop
    const setsBySession = await db.getLastNWorkoutSets(g.exerciseId, workoutId, Infinity, userId);
    const at = (sets) => num(byId.get(sets[0]?.workoutId)?.startedAt);
    const before = setsBySession.filter((sets) => at(sets) < startedAt && at(sets) != null).slice(0, SESSIONS_READ);
    const sessions = [];
    for (const sets of before) {
      const w = byId.get(sets[0].workoutId);
      // eslint-disable-next-line no-await-in-loop
      const week = await weekOf(w.mesocycleWeekId);
      sessions.push({
        at: num(w.startedAt),
        difficulty: w.sessionDifficulty ?? null,
        jointDiscomfort: w.jointDiscomfort ?? null,
        isDeload: Number(week?.is_deload ?? week?.isDeload) === 1,
        // A workout started on a below-par answer was eased on purpose: the engine sets it aside (livePrescription, `eased`).
        eased: w.preWorkoutIntent === 'below_par',
        weekRir: week?.rir_target ?? week?.rirTarget ?? null,
        mesocycleWeekId: w.mesocycleWeekId ?? null,
        sets,
      });
    }
    const rawId = g.rows[0]?.exerciseId;
    const recorded = openingDecisions?.[g.exerciseId] ?? openingDecisions?.[rawId] ?? null;
    let packet = null;
    if (row && authoredPlan && !authoredKnown) {
      packet = { authored: { phase: 'unknown' } }; // that week's rule is not on hand, so no reason and no next step
    } else if (row) {
      const ex = loggerExercise(g, row);
      // eslint-disable-next-line no-await-in-loop
      const stamped = await db.stampCapabilityConstrainedSessions(userId, g.exerciseId, evidenceSessions(sessions));
      // eslint-disable-next-line no-await-in-loop
      const rawHistory = await db.stampShortenedSessions(g.exerciseId, stamped) ?? stamped;
      // eslint-disable-next-line no-await-in-loop
      const authored = authoredPlan ? await loadAuthoredProgression(userId, { exerciseId: g.exerciseId, routineId: workout.routineId }) : null;
      let deloadTargets = null;
      if (ctx.isDeload && !authored) {
        // eslint-disable-next-line no-await-in-loop
        deloadTargets = recoveryTargets(sessions, ctx.senior.id, sessions.length ? [] : await db.getWeek1SetsForExercise(block.id, g.exerciseId));
      }
      const lastSet = (sessions[0]?.sets ?? []).reduce((m, s) => Math.max(m, num(s.createdAt) ?? 0), 0);
      const asked = g.rows.find((s) => num(s.targetRepsMin) != null);
      packet = assembleEvidencePacket({
        exercise: {
          id: g.exerciseId,
          exerciseType: ex.exerciseType || 'weight_reps',
          category: ex.exerciseCategory || 'compound',
          incrementKg: ex.incrementKg ?? null,
          equipmentCategory: ex.equipmentCategory ?? ex.equipment ?? null,
          loadSemantics: ex.loadSemantics ?? null,
          units: 'kg', // what is stored, whatever the person reads in, as the logger passes it (ActiveWorkoutScreen)
          loadUnits: gymUnitFor(units),
          barKg: barKgFor(barWeight, 'kg'),
        },
        prescription: {
          repsMin: asked?.targetRepsMin ?? row.repsMin,
          repsMax: asked?.targetRepsMax ?? row.repsMax,
          targetSets: row.sets ?? null,
          startingWeight: row.exerciseId === g.exerciseId ? row.routineExercise.startingWeight ?? null : null,
        },
        rawHistory,
        senior: {
          isDeload: ctx.isDeload,
          deloadTargets,
          blockFinished: ctx.finished,
          layoffDays: lastSet > 0 ? Math.floor((startedAt - lastSet) / DAY_MS) : null,
          readinessTweak: tweak,
        },
        now: startedAt,
        authored,
      });
    }
    const delta = deltaFor(g.exerciseId);
    const twice = planRows.filter((r) => r.exerciseId === row?.exerciseId).length > 1;
    // Without the logger's record, a workout after a long gap may have been eased by "I haven't trained".
    const mayBeEased = !!tweak?.reduces || recorded?.eased === 'reentry'
      || (!fresh && !ctx.isDeload && lastBefore > 0 && startedAt - lastBefore >= RE_ENTRY_GAP_DAYS * DAY_MS);
    lifts.push(feedbackLift({
      group: g,
      row,
      packet,
      recorded,
      delta,
      sets: keptSets(leftOut, row, servedSets({ row: row && !twice && row.changedAt <= startedAt ? row : null, allocated: allocation?.[g.exerciseId], delta, eased: mayBeEased })),
      added: added.has(g.exerciseId),
      shortened: trimmedByChoice(leftOut, [g.exerciseId, rawId], countProgressSets(g.rows)),
      history: sessions,
      // A rep range changed in the plan since asks for a different next weight, so that one is not named either.
      trainedSince: setsBySession.some((sets) => at(sets) > startedAt) || (timing.when === 'earlier' && rangeChanged(g.rows, row)),
      startedAt,
    }));
  }

  const body = normaliseMaintenanceInputs(hold.inputs);
  return {
    holdReason: hold.reason,
    bodyWeightKg: body.weightKg,
    input: {
      session: {
        startedAt,
        durationMinutes: num(workout.durationMinutes),
        difficulty: ratings.difficulty ?? workout.sessionDifficulty ?? null,
        jointDiscomfort: ratings.jointDiscomfort ?? workout.jointDiscomfort ?? null,
        ...timing,
      },
      plan: planned ? {
        ...ctx.plan,
        skipped,
        shortened: leftOut.length > 0,
        nextIsRecovery: nextIsRecovery && !nextUnsure,
        nextUnsure,
      } : null,
      lifts,
      records,
      profile: {
        experience: userProfile?.experience ?? null,
        bodyWeightKg: body.weightKg,
        bodyWeightUnits,
        ageYears: body.ageYears,
        heightCm: body.heightCm,
      },
      units,
    },
  };
}
