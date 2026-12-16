/**
 * routineStructureSave.js - runs the writes workoutStructure.js plans, for the
 * finish prompt (brief section 6). The completed workout is already saved
 * before anything here runs, and history is never touched: only routine rows
 * are written.
 *
 * Update: removals, adds, set counts and order go through the routine
 * functions the routine screen uses; a swap goes through applyExerciseSwap
 * with programme scope (the existing programme swap pathway: sets and reps
 * carry, the load clears, a plan's facts follow). Save as new: one new
 * routine, not linked to the original.
 */
import {
  addExerciseToRoutine, removeExerciseFromRoutine, updateRoutineExercise, updateRoutineExerciseOrder,
  createRoutine, runInTransaction, db, uid,
} from './database';
import { applyExerciseSwap } from './exercise/swapApply';
import { SWAP_SCOPE } from './exercise/swapScope';
import { buildRoutineUpdate, buildNewRoutine } from './workoutStructure';

/**
 * @param {object} args
 * @param {string} args.userId
 * @param {string} args.routineId
 * @param {Array} args.original routineBaseline output
 * @param {Array} args.finished finishedStructure output
 * @param {Record<string, object>} args.exercises exercise objects by id (names and defaults)
 * @returns {Promise<{swapped: number}>}
 */
export async function updateRoutineStructure({ userId, routineId, original, finished, exercises = {} }) {
  const ops = buildRoutineUpdate(original, finished, { exerciseDefaults: exercises });
  const added = new Map();
  let swapped = 0;
  for (const op of ops) {
    if (op.op === 'remove') {
      await removeExerciseFromRoutine(op.rowId);
    } else if (op.op === 'swap') {
      await applyExerciseSwap({
        userId,
        scope: SWAP_SCOPE.PROGRAMME,
        routineId,
        routineExerciseId: op.rowId,
        fromExercise: exercises[op.fromExerciseId] ?? { id: op.fromExerciseId },
        toExercise: exercises[op.toExerciseId] ?? { id: op.toExerciseId },
      });
      swapped += 1;
    } else if (op.op === 'sets') {
      await updateRoutineExercise(op.rowId, { recommendedSets: op.sets });
    } else if (op.op === 'add') {
      const row = await addExerciseToRoutine(routineId, op.exerciseId, 9999, op.repsMin, op.repsMax, null, op.sets);
      added.set(op.key, row.id);
    } else if (op.op === 'order') {
      for (let i = 0; i < op.sequence.length; i += 1) {
        const item = op.sequence[i];
        const id = item.rowId ?? added.get(item.addKey);
        if (id) await updateRoutineExerciseOrder(id, i);
      }
    }
  }
  return { swapped };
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
