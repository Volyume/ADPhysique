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
  createRoutine, runInTransaction, db, uid,
} from './database';
import { applyExerciseSwap } from './exercise/swapApply';
import { SWAP_SCOPE } from './exercise/swapScope';
import {
  confirmStructureChange, saveStructureAdd, saveStructureRemove, keepTypedStructureCount,
} from './structurePlanChange';
import { structureExerciseFromRow } from './structure/patterns';
import { buildRoutineUpdate, buildNewRoutine, routineBaseline } from './workoutStructure';
import { buildSnapshot, saveSnapshot, loadSnapshot, clearSnapshot } from './routineVersionSnapshot';
import { logError } from './errorLog';

const CONSENTED = { consented: true };
const DEFAULT_SETS = 3;

/**
 * Run planned ops against a routine. `restore` swaps the swap path for the
 * plan's own row swap and re-adds a removed row from its saved copy.
 * @returns {Promise<{swapped: number, skipped: number, idByKey: Map}>}
 */
async function applyStructureOps({ ops, userId, routineId, programmeId, exercises, restore = false }) {
  const rows = await getRoutineExercisesWithDetails(routineId);
  const rowById = new Map(rows.map((r) => [r.routineExercise.id, r.routineExercise]));
  const idByKey = new Map();
  let swapped = 0;
  let skipped = 0;

  async function setSets(rowId, sets) {
    const gate = programmeId
      ? await confirmStructureChange(programmeId, { kind: 'setSets', ref: { routineExerciseId: rowId }, count: sets }, CONSENTED)
      : { proceed: true, structure: null };
    if (!gate.proceed) { skipped += 1; return; }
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
    try {
      await recordTypedSetCount(programmeId, rowId, sets);
      if (typedConfirmed) await keepTypedStructureCount(programmeId, rowId, sets);
    } catch (e) {
      logError('routineStructureSave.recordTypedSetCount', e, { routineId });
    }
  }

  for (const op of ops) {
    if (op.op === 'remove') {
      const gate = await confirmStructureChange(programmeId, { kind: 'removeExercise', ref: { routineExerciseId: op.rowId } }, CONSENTED);
      if (!gate.proceed) { skipped += 1; continue; }
      await removeExerciseFromRoutine(op.rowId);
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
    } else if (op.op === 'sets') {
      await setSets(op.rowId, op.sets);
    } else if (op.op === 'add') {
      const asStructure = structureExerciseFromRow(exercises[op.exerciseId]);
      const sets = op.row ? Math.max(1, Number(op.row.recommendedSets) || DEFAULT_SETS) : op.sets;
      const gate = await confirmStructureChange(programmeId, {
        kind: 'addExercise', routineId, exercise: asStructure, sets: op.row ? sets : DEFAULT_SETS,
      }, CONSENTED);
      if (!gate.proceed) { skipped += 1; continue; }
      const re = op.row;
      const created = re
        ? await addExerciseToRoutine(
          routineId, op.exerciseId, 9999, re.recommendedRepsMin ?? op.repsMin, re.recommendedRepsMax ?? op.repsMax,
          re.notes ?? null, sets, re.startingWeight ?? null, re.restSeconds ?? null, re.supersetGroupId ?? null,
          true, null, re.groupKind ?? null, re.roundRestSeconds ?? null,
        )
        : await addExerciseToRoutine(routineId, op.exerciseId, 9999, op.repsMin, op.repsMax);
      if (gate.structure && asStructure && created?.id) {
        await saveStructureAdd(programmeId, { routineId, exercise: asStructure, sets: re ? sets : DEFAULT_SETS, routineExerciseId: created.id })
          .catch((e) => logError('routineStructureSave.structureAdd', e, { routineId }));
      }
      idByKey.set(op.key, created.id);
      // A new row takes the plan's default count first, as the plan screen's add does; the count the lifter did is then set as a typed count.
      if (!re && op.sets !== DEFAULT_SETS) await setSets(created.id, op.sets);
    } else if (op.op === 'order') {
      for (let i = 0; i < op.sequence.length; i += 1) {
        const item = op.sequence[i];
        const id = item.rowId ?? idByKey.get(item.addKey);
        if (id) await updateRoutineExerciseOrder(id, i);
      }
    }
  }
  return { swapped, skipped, idByKey };
}

/**
 * Update the routine to the finished workout's structure, storing its previous
 * version first.
 * @param {object} args
 * @param {string} args.userId
 * @param {string} args.routineId
 * @param {Array} args.original routineBaseline output
 * @param {Array} args.finished finishedStructure output
 * @param {Record<string, object>} args.exercises exercise objects by id (names and defaults)
 * @param {?string} [args.workoutId] the workout the update came from
 * @param {string[]} [args.changes] plain-words list of the changes, kept with the snapshot
 * @returns {Promise<{swapped: number, skipped: number, snapshotSaved: boolean}>}
 */
export async function updateRoutineStructure({ userId, routineId, original, finished, exercises = {}, workoutId = null, changes = [] }) {
  const ops = buildRoutineUpdate(original, finished, { exerciseDefaults: exercises });
  const routine = await getRoutineById(routineId);
  const before = await getRoutineExercisesWithDetails(routineId);
  // The previous version, stored immediately before the first write. One per
  // routine: this replaces any earlier one.
  const snapshotSaved = await saveSnapshot(userId, buildSnapshot({ routineId, rows: before, workoutId, changes }));
  const { swapped, skipped } = await applyStructureOps({
    ops, userId, routineId, programmeId: routine?.programmeId ?? null, exercises,
  });
  return { swapped, skipped, snapshotSaved };
}

/**
 * Put the saved previous version back, through the reverse operations, then
 * clear the snapshot. Anything done to the routine since the update is undone
 * with it. Never touches completed workouts.
 * @returns {Promise<{restored: boolean}>}
 */
export async function restorePreviousVersion({ userId, routineId }) {
  const snapshot = await loadSnapshot(userId, routineId);
  const routine = snapshot ? await getRoutineById(routineId) : null;
  if (!snapshot || !routine) {
    await clearSnapshot(userId, routineId);
    return { restored: false };
  }
  const current = routineBaseline(await getRoutineExercisesWithDetails(routineId));
  const saved = snapshot.rows.map((row) => ({ routineExercise: row }));
  const target = routineBaseline(saved).map((b, i) => ({ ...b, row: snapshot.rows[i] }));
  const all = await getAllExercises();
  const exercises = Object.fromEntries((all ?? []).map((e) => [e.id, e]));
  const ops = buildRoutineUpdate(current, target, { exerciseDefaults: exercises });
  const { idByKey } = await applyStructureOps({
    ops, userId, routineId, programmeId: routine.programmeId ?? null, exercises, restore: true,
  });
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
