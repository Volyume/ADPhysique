/**
 * routineStructureSave.js - runs the writes workoutStructure.js plans, for the
 * finish prompt (brief section 6) and for restoring the previous version. The
 * completed workout is already saved before anything here runs, and history is
 * never touched: only routine rows are written.
 *
 * Update, for every routine the lifter owns, coached or not. Each change goes
 * through the function the plan screen (RoutineDetailScreen) uses for that
 * edit, so a programme routine's facts and planned volume follow:
 *   remove   confirmStructureChange + removeExerciseFromRoutine + saveStructureRemove
 *   add      confirmStructureChange + addExerciseToRoutine + saveStructureAdd
 *   sets     confirmStructureChange + updateRoutineExercise + recordTypedSetCount
 *            (+ keepTypedStructureCount), a circuit's rounds written to every station
 *   swap     applyExerciseSwap, programme scope
 *   order    updateRoutineExerciseOrder
 * The lifter's choice at finish is the consent those screens ask for one
 * change at a time, so a "confirm" verdict from the gate proceeds without a
 * further question. Structure only: achieved weights and reps are never written.
 *
 * Before an update is applied the routine's previous version is stored
 * (routineVersionSnapshot.js). restorePreviousVersion runs the reverse
 * operations through the same functions (a swap back uses the plan's own
 * updateRoutineExerciseExercise, as the swap undo does, so no preference is
 * logged) and then puts the saved prescription fields back. Save as new:
 * one new routine, not linked to the original.
 */
import {
  addExerciseToRoutine, removeExerciseFromRoutine, updateRoutineExercise, updateRoutineExerciseOrder,
  updateRoutineExerciseExercise, recordTypedSetCount, getRoutineById, getRoutineExercisesWithDetails, getAllExercises,
  getProgrammePlanFacts, createRoutine, runInTransaction, db, uid,
} from './database';
import { applyExerciseSwap } from './exercise/swapApply';
import { SWAP_SCOPE } from './exercise/swapScope';
import {
  confirmStructureChange, judgeStructureChange, saveStructureAdd, saveStructureRemove, keepTypedStructureCount, restorePlanFacts,
} from './structurePlanChange';
import { structureExerciseFromRow } from './structure/patterns';
import { buildRoutineUpdate, buildNewRoutine, routineBaseline } from './workoutStructure';
import {
  buildSnapshot, saveSnapshot, loadSnapshot, clearSnapshot, readPlanIdentity, snapshotMatchesPlan,
} from './routineVersionSnapshot';
import { logError, logWarn } from './errorLog';

const CONSENTED = { consented: true };
const DEFAULT_SETS = 3;

/**
 * Run planned ops against a routine. `restore` swaps the swap path for the
 * plan's own row swap and re-adds a removed row from its saved copy. An op the
 * plan's rules block, or that fails, is left out and named in `notApplied`
 * (plain words, as the finish sheet lists changes); the others still run.
 * @returns {Promise<{swapped: number, skipped: number, applied: number, notApplied: string[], idByKey: Map}>}
 */
async function applyStructureOps({ ops, userId, routineId, programmeId, exercises, restore = false }) {
  const rows = await getRoutineExercisesWithDetails(routineId);
  const rowById = new Map(rows.map((r) => [r.routineExercise.id, r.routineExercise]));
  const idByKey = new Map();
  const notApplied = [];
  let swapped = 0;
  let skipped = 0;
  let applied = 0;
  const nm = (exerciseId) => exercises[exerciseId]?.name || 'an exercise';
  const leftOut = (label) => { skipped += 1; notApplied.push(label); };

  async function setSets(rowId, sets, label) {
    const gate = programmeId
      ? await confirmStructureChange(programmeId, { kind: 'setSets', ref: { routineExerciseId: rowId }, count: sets }, CONSENTED)
      : { proceed: true, structure: null };
    if (!gate.proceed) { leftOut(label); return; }
    const typedConfirmed = gate.structure?.verdict === 'confirm';
    const own = rowById.get(rowId);
    // A circuit keeps equal rounds: written to every station, as the plan screen does.
    const members = own?.groupKind === 'circuit' && own.supersetGroupId
      ? rows.map((r) => r.routineExercise).filter((re) => re.supersetGroupId === own.supersetGroupId)
      : [];
    await updateRoutineExercise(rowId, { recommendedSets: sets });
    for (const m of members) {
      if (m.id !== rowId) await updateRoutineExercise(m.id, { recommendedSets: sets });
    }
    applied += 1;
    try {
      await recordTypedSetCount(programmeId, rowId, sets);
      if (typedConfirmed) await keepTypedStructureCount(programmeId, rowId, sets);
    } catch (e) {
      logError('routineStructureSave.recordTypedSetCount', e, { routineId });
    }
  }

  async function runOp(op, label) {
    if (op.op === 'remove') {
      const gate = await confirmStructureChange(programmeId, { kind: 'removeExercise', ref: { routineExerciseId: op.rowId } }, CONSENTED);
      if (!gate.proceed) { leftOut(label); return; }
      await removeExerciseFromRoutine(op.rowId);
      applied += 1;
      if (gate.structure) {
        await saveStructureRemove(programmeId, op.rowId).catch((e) => logError('routineStructureSave.structureRemove', e, { routineId }));
      }
    } else if (op.op === 'swap') {
      if (restore) {
        await updateRoutineExerciseExercise(op.rowId, op.toExerciseId);
      } else {
        await applyExerciseSwap({
          userId,
          scope: SWAP_SCOPE.PROGRAMME,
          routineId,
          routineExerciseId: op.rowId,
          fromExercise: exercises[op.fromExerciseId] ?? { id: op.fromExerciseId },
          toExercise: exercises[op.toExerciseId] ?? { id: op.toExerciseId },
        });
      }
      swapped += 1;
      applied += 1;
    } else if (op.op === 'sets') {
      await setSets(op.rowId, op.sets, label);
    } else if (op.op === 'add') {
      const asStructure = structureExerciseFromRow(exercises[op.exerciseId]);
      const sets = op.row ? Math.max(1, Number(op.row.recommendedSets) || DEFAULT_SETS) : op.sets;
      const gate = await confirmStructureChange(programmeId, {
        kind: 'addExercise', routineId, exercise: asStructure, sets: op.row ? sets : DEFAULT_SETS,
      }, CONSENTED);
      if (!gate.proceed) { leftOut(label); return; }
      const re = op.row;
      const created = re
        ? await addExerciseToRoutine(
          routineId, op.exerciseId, 9999, re.recommendedRepsMin ?? op.repsMin, re.recommendedRepsMax ?? op.repsMax,
          re.notes ?? null, sets, re.startingWeight ?? null, re.restSeconds ?? null, re.supersetGroupId ?? null,
          true, null, re.groupKind ?? null, re.roundRestSeconds ?? null,
        )
        : await addExerciseToRoutine(routineId, op.exerciseId, 9999, op.repsMin, op.repsMax);
      applied += 1;
      idByKey.set(op.key, created.id);
      if (gate.structure && asStructure && created?.id) {
        await saveStructureAdd(programmeId, { routineId, exercise: asStructure, sets: re ? sets : DEFAULT_SETS, routineExerciseId: created.id })
          .catch((e) => logError('routineStructureSave.structureAdd', e, { routineId }));
      }
      // A new row takes the plan's default count first, as the plan screen's add does; the count the lifter did is then set as a typed count.
      // The plan's engine shares a week's sets among the rows whose count nobody typed, so a row it has no ladder for is
      // recorded at any count: three sets done and saved were otherwise served as two.
      const onLadder = !!gate.structure && !!asStructure;
      if (!re && (op.sets !== DEFAULT_SETS || (programmeId && !onLadder))) await setSets(created.id, op.sets, `${nm(op.exerciseId)}: sets to ${op.sets}`);
    } else if (op.op === 'order') {
      // An order written around a change that was left out would not match the rows: it waits with it.
      if (skipped > 0) { leftOut(label); return; }
      for (let i = 0; i < op.sequence.length; i += 1) {
        const item = op.sequence[i];
        const id = item.rowId ?? idByKey.get(item.addKey);
        if (id) await updateRoutineExerciseOrder(id, i);
      }
    }
  }

  function labelOf(op) {
    if (op.op === 'remove') return `Removed ${nm(rowById.get(op.rowId)?.exerciseId)}`;
    if (op.op === 'add') return `Added ${nm(op.exerciseId)}`;
    if (op.op === 'swap') return `Swapped ${nm(op.fromExerciseId)} for ${nm(op.toExerciseId)}`;
    if (op.op === 'sets') return `${nm(rowById.get(op.rowId)?.exerciseId)}: sets to ${op.sets}`;
    return 'New exercise order';
  }

  for (const op of ops) {
    const label = labelOf(op);
    try {
      await runOp(op, label);
    } catch (e) {
      logError('routineStructureSave.op', e, { routineId, op: op.op });
      leftOut(label);
    }
  }
  return { swapped, skipped, applied, notApplied, idByKey };
}

const REASON_FALLBACK = "the plan's rules do not allow it";

/**
 * Check each proposed change against the same gate the update runs
 * (structurePlanChange.judgeStructureChange), before the finish sheet shows
 * it. A 'blocked' change is not applicable and is left out of the update; a
 * 'confirm' change carries the plan's own reason, for the sheet to show. A
 * routine with no structure plan, a swap and a reorder have nothing to check.
 * @param {object} args
 * @param {?object} args.routine
 * @param {Array<{line: string, change: object}>} args.items describeStructureChangeItems output
 * @param {Record<string, object>} args.exercises exercise objects by id
 * @returns {Promise<Array<{line: string, change: object, verdict: 'ok'|'confirm'|'blocked', reason: ?string}>>}
 */
export async function precheckStructureChanges({ routine, items, exercises = {} }) {
  const programmeId = routine?.programmeId ?? null;
  const out = [];
  for (const item of items) {
    const c = item.change;
    let change = null;
    if (c.kind === 'removed') change = { kind: 'removeExercise', ref: { routineExerciseId: c.rowId } };
    else if (c.kind === 'setCount') change = { kind: 'setSets', ref: { routineExerciseId: c.rowId }, count: c.to };
    else if (c.kind === 'added') {
      change = {
        kind: 'addExercise', routineId: routine?.id, exercise: structureExerciseFromRow(exercises[c.exerciseId]), sets: DEFAULT_SETS,
      };
    }
    let preview = null;
    if (programmeId && change) {
      try { preview = await judgeStructureChange(programmeId, change); } catch (e) { logError('routineStructureSave.precheck', e, { routineId: routine?.id }); }
    }
    const verdict = preview?.verdict === 'blocked' || preview?.verdict === 'confirm' ? preview.verdict : 'ok';
    out.push({ ...item, verdict, reason: verdict === 'ok' ? null : (preview.reason || REASON_FALLBACK) });
  }
  return out;
}

/** The plain-words list for a toast: "A, B and C". */
const joinWords = (list) => (list.length <= 1 ? list.join('') : `${list.slice(0, -1).join(', ')} and ${list[list.length - 1]}`);

/**
 * Update the routine to the finished workout's structure, storing its previous
 * version first. If that version cannot be stored the routine is not changed
 * at all: a restore that does not exist is never promised.
 * @param {object} args
 * @param {string} args.userId
 * @param {string} args.routineId
 * @param {Array} args.original routineBaseline output
 * @param {Array} args.finished finishedStructure output
 * @param {Record<string, object>} args.exercises exercise objects by id (names and defaults)
 * @param {?string} [args.workoutId] the workout the update came from
 * @param {string[]} [args.changes] plain-words list of the changes, kept with the snapshot
 * @returns {Promise<{applied: boolean, snapshotSaved: boolean, swapped: number, skipped: number, notApplied: string[]}>}
 *   `applied` is false when the routine was not changed (no snapshot, or nothing could be applied)
 */
export async function updateRoutineStructure({ userId, routineId, original, finished, exercises = {}, workoutId = null, changes = [] }) {
  const ops = buildRoutineUpdate(original, finished, { exerciseDefaults: exercises });
  const none = { applied: false, snapshotSaved: false, swapped: 0, skipped: 0, notApplied: [] };
  let routine;
  let before;
  let identity = null;
  try {
    routine = await getRoutineById(routineId);
    before = await getRoutineExercisesWithDetails(routineId);
    identity = await readPlanIdentity(userId, routineId);
  } catch (e) {
    logError('routineStructureSave.readBefore', e, { routineId });
    return none;
  }
  const programmeId = routine?.programmeId ?? null;
  const planFacts = programmeId ? await getProgrammePlanFacts(programmeId) : null;
  // The previous version, stored immediately before the first write. One per
  // routine: this replaces any earlier one. Without it nothing is written.
  const snapshotSaved = await saveSnapshot(userId, buildSnapshot({
    routineId, rows: before, workoutId, changes, identity, planFacts,
  }));
  if (!snapshotSaved) return none;
  const { swapped, skipped, applied, notApplied } = await applyStructureOps({
    ops, userId, routineId, programmeId, exercises,
  });
  // Nothing went in: there is no new version, so there is nothing to restore.
  if (skipped > 0 && applied === 0) {
    await clearSnapshot(userId, routineId);
    return { applied: false, snapshotSaved: true, swapped, skipped, notApplied };
  }
  return { applied: true, snapshotSaved: true, swapped, skipped, notApplied };
}

/**
 * What the finish toast says after an update.
 * @param {Awaited<ReturnType<typeof updateRoutineStructure>>} res
 */
export function updateOutcomeMessage(res) {
  if (!res.snapshotSaved) {
    return { text: 'Your workout is saved. Your routine was not changed, because its previous version could not be kept to restore.', caution: true };
  }
  if (!res.applied) {
    return { text: `Your workout is saved. Your routine was not changed. Not applied: ${joinWords(res.notApplied)}.`, caution: true };
  }
  if (res.notApplied.length > 0) {
    return {
      text: `Routine partly updated. Not applied: ${joinWords(res.notApplied)}. You can restore the previous version from the plan.`,
      caution: true,
    };
  }
  return { text: 'Routine updated. You can restore the previous version from the plan.', caution: false };
}

/**
 * Put the saved previous version back, through the reverse operations. Anything
 * done to the routine since the update is undone with it. Rows the update
 * removed come back with the plan's facts as they were (ladder, typed counts),
 * mapped onto their new rows. Clears the snapshot only when everything went
 * back; if anything was skipped or failed the snapshot is kept, with what was
 * not restored, and the result says so. A snapshot whose plan has changed is
 * cleared and not restored. Never touches completed workouts.
 * @returns {Promise<{restored: boolean, partial?: boolean, stale?: boolean, notRestored?: string[]}>}
 */
export async function restorePreviousVersion({ userId, routineId }) {
  const snapshot = await loadSnapshot(userId, routineId);
  const routine = snapshot ? await getRoutineById(routineId) : null;
  if (!snapshot || !routine) {
    await clearSnapshot(userId, routineId);
    return { restored: false };
  }
  try {
    const identity = await readPlanIdentity(userId, routineId);
    if (!snapshotMatchesPlan(snapshot, identity)) {
      await clearSnapshot(userId, routineId);
      return { restored: false, stale: true };
    }
  } catch (e) {
    logWarn('routineStructureSave.identity', e?.message);
  }
  const programmeId = routine.programmeId ?? null;
  const current = routineBaseline(await getRoutineExercisesWithDetails(routineId));
  const saved = snapshot.rows.map((row) => ({ routineExercise: row }));
  const target = routineBaseline(saved).map((b, i) => ({ ...b, row: snapshot.rows[i] }));
  const all = await getAllExercises();
  const exercises = Object.fromEntries((all ?? []).map((e) => [e.id, e]));
  const ops = buildRoutineUpdate(current, target, { exerciseDefaults: exercises });
  const { idByKey, notApplied } = await applyStructureOps({
    ops, userId, routineId, programmeId, exercises, restore: true,
  });
  const notRestored = [...notApplied];
  // Put the prescription fields of every saved row back (a swap clears the load; the plan screen's edits may have moved the rest).
  const live = new Map((await getRoutineExercisesWithDetails(routineId)).map((r) => [r.routineExercise.id, r.routineExercise]));
  for (let i = 0; i < target.length; i += 1) {
    const id = target[i].rowId != null && live.has(target[i].rowId) ? target[i].rowId : idByKey.get(i);
    const now = id ? live.get(id) : null;
    const row = snapshot.rows[i];
    if (!now) continue;
    const patch = {};
    [['recommendedRepsMin'], ['recommendedRepsMax'], ['notes'], ['startingWeight'], ['restSeconds'], ['groupKind'], ['roundRestSeconds']]
      .forEach(([k]) => { if ((now[k] ?? null) !== (row[k] ?? null)) patch[k] = row[k] ?? null; });
    if (Object.keys(patch).length) await updateRoutineExercise(id, patch);
  }
  // The plan's facts as they were: the ladder, typed counts and progression of
  // every exercise, a re-added one included, on its new row. Written only when
  // every row went back, so the facts and the rows agree.
  if (programmeId && snapshot.planFacts) {
    if (notRestored.length === 0) {
      const idMap = new Map();
      idByKey.forEach((newId, i) => { const old = snapshot.rows[i]?.id; if (old != null && newId) idMap.set(old, newId); });
      try {
        await restorePlanFacts(programmeId, snapshot.planFacts, idMap);
      } catch (e) {
        logError('routineStructureSave.restorePlanFacts', e, { routineId });
        notRestored.push("The plan's progression for the restored exercises");
      }
    } else {
      notRestored.push("The plan's progression for the restored exercises");
    }
  }
  if (notRestored.length > 0) {
    await saveSnapshot(userId, { ...snapshot, partialRestore: notRestored });
    return { restored: false, partial: true, notRestored };
  }
  await clearSnapshot(userId, routineId);
  return { restored: true };
}

/**
 * @param {object} args
 * @param {string} args.userId
 * @param {string} args.name
 * @param {Array} args.originalRows getRoutineExercisesWithDetails rows, or [] for a blank workout
 * @param {Array} args.finished finishedStructure output
 * @param {Record<string, object>} args.exercises exercise objects by id
 * @returns {Promise<{id: string, name: string}>}
 */
export async function saveAsNewRoutine({ userId, name, originalRows = [], finished, exercises = {} }) {
  const plan = buildNewRoutine(originalRows, finished, { name, exerciseDefaults: exercises, newGroupId: uid });
  if (!plan.name || plan.entries.length === 0) throw new Error('A new routine needs a name and an exercise');
  const routine = await createRoutine(userId, plan.name);
  const d = await db();
  await runInTransaction(d, async () => {
    for (let i = 0; i < plan.entries.length; i += 1) {
      const e = plan.entries[i];
      await addExerciseToRoutine(
        routine.id, e.exerciseId, i, e.repsMin, e.repsMax, e.notes, e.sets, e.startingWeight, e.restSeconds,
        e.supersetGroupId, true, null, e.groupKind, e.roundRestSeconds,
      );
    }
  });
  return { id: routine.id, name: plan.name };
}
