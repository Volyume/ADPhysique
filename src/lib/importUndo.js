/**
 * importUndo.js -- take back a history import: exactly the workouts that import added, and the
 * exercises it created that nothing else uses. The record of what it added is kept on this phone.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { db, deleteExercise, deleteWorkoutAndSets } from './database';

const KEEP = 5;
const historyKey = (userId) => `@volyume_import_history_${userId}`;

async function readHistory(userId) {
  try {
    const rows = JSON.parse(await AsyncStorage.getItem(historyKey(userId)));
    return Array.isArray(rows) ? rows : [];
  } catch (_) {
    return [];
  }
}

/** Remember what an import added. Returns the record, or null when it added nothing. */
export async function rememberImport(userId, { source, result, at = Date.now() }) {
  if (!userId || !result?.workoutIds?.length) return null;
  const record = { at, source, workoutIds: result.workoutIds, exerciseIds: result.exerciseIds ?? [] };
  await AsyncStorage.setItem(historyKey(userId), JSON.stringify([record, ...await readHistory(userId)].slice(0, KEEP)));
  return record;
}

/** The newest import that can still be taken back, or null. */
export async function lastImport(userId) {
  return userId ? (await readHistory(userId))[0] ?? null : null;
}

async function isExerciseUsed(exerciseId) {
  const d = await db();
  const row = await d.getFirstAsync(
    `SELECT EXISTS (SELECT 1 FROM workout_sets WHERE exercise_id = ?)
         OR EXISTS (SELECT 1 FROM routine_exercises WHERE exercise_id = ? AND deleted_at IS NULL) AS used`,
    [exerciseId, exerciseId],
  );
  return !!row?.used;
}

/**
 * Remove what `record` added, here and in the cloud. A cloud delete goes through the same queue as a
 * deleted workout, so one made offline is sent later. Safe to run again after an interruption.
 */
export async function undoImport(userId, record) {
  // eslint-disable-next-line global-require
  const { enqueueSyncOp } = require('./syncQueue');
  let workouts = 0;
  for (const id of record.workoutIds) {
    // eslint-disable-next-line no-await-in-loop
    if (!(await deleteWorkoutAndSets(userId, id))) continue;
    // eslint-disable-next-line no-await-in-loop
    await enqueueSyncOp('workout_delete', id, userId);
    workouts += 1;
  }
  for (const id of record.exerciseIds) {
    // eslint-disable-next-line no-await-in-loop
    if (!(await isExerciseUsed(id))) await deleteExercise(id);
  }
  const rest = (await readHistory(userId)).filter((r) => r.at !== record.at);
  await AsyncStorage.setItem(historyKey(userId), JSON.stringify(rest));
  return { workouts };
}
