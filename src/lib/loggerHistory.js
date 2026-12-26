/**
 * loggerHistory: what the workout screen reads about one exercise before its weights, "Last" and "Best" can show.
 *
 * It lived inside the screen, so it could not begin until the logger was drawn, and then each of its answers waited
 * behind another draw: measured on the emulator on 26 Dec 2026, reads of under 0.2 seconds took over 3. The start path
 * (sessionStart.js) now calls `primeLoggerHistory` for the first exercise at the tap, while nothing is being drawn,
 * and the screen takes that answer. Every later exercise, and any other way into the logger, reads as it always did.
 */
import {
  getAllCompletedSetsForExercise, getCurrentMesocycleWeek, getLastNWorkoutSets, getMesocycleWeekById, getWorkoutById,
  stampCapabilityConstrainedSessions, stampShortenedSessions,
} from './database';

/**
 * `workoutId` is the live workout, whose own sets are not history (they come from the store).
 * Throws when the history cannot be read, exactly as its reads do.
 */
export async function readLoggerHistory({ userId, exerciseId, workoutId, routineId }) {
  // Campaign 20 Phase 2, Stage 3 (design section 9.1/19, 2 - one bounded
  // evidence pass): getLastNWorkoutSets moves from N=2 to N=3, the one
  // data change the design requires, and getAllCompletedSetsForExercise
  // stays exactly as it was (PR detection, allTimeSets state).
  // Engine review 2026-12-24 (3.1): six are read so that recovery-week
  // sessions, which never count as evidence, cannot use up the three.
  // Nothing here needs another's answer, so they are asked for together: one after the other, on a busy screen, the
  // weights stood empty for seconds. Nothing on this path asks the network unless a restore is still owed (historyHold).
  const [lastN, allTime, localAuthored, currentWeek] = await Promise.all([
    getLastNWorkoutSets(exerciseId, workoutId, 6),
    getAllCompletedSetsForExercise(exerciseId, workoutId),
    // Register D227 lane B (spec E1, H4): an exercise of an AUTHORED plan
    // progresses by the plan's own double progression, and its reduction
    // week holds the load at normal reps and the plan's own effort, never
    // the house deload's halved reps at RIR 4. Null for every other plan.
    (async () => {
      try {
        // eslint-disable-next-line global-require
        const { loadAuthoredProgression } = require('./library/authoredCoachIO');
        return await loadAuthoredProgression(userId, { exerciseId, routineId });
      } catch (_e) { return null; }
    })(),
    getCurrentMesocycleWeek(userId).catch(() => null),
  ]);

  // The packet's raw history: up to 3 comparable sessions, each with its
  // own workout row fetched once for its difficulty rating - mirrors
  // livePrescription.js's own buildEvidencePacket loop byte-for-byte
  // (same two-call IO shape per session), but reuses the lastN already
  // fetched above instead of a second getLastNWorkoutSets round trip.
  const rawHistory = [];
  const sessionRows = await Promise.all(lastN.map(async (sessionSets) => {
    const pastId = sessionSets?.[0]?.workoutId ?? sessionSets?.[0]?.workout_id ?? null;
    let workout = null;
    if (pastId != null) workout = await getWorkoutById(pastId).catch(() => null);
    // The session's own block week (engine review 3.1, 3.3): was it a
    // recovery week, and how hard did the plan ask for.
    const weekRow = await getMesocycleWeekById(workout?.mesocycleWeekId ?? workout?.mesocycle_week_id ?? null).catch(() => null);
    return { sessionSets, workout, weekRow };
  }));
  let evidenceSessions = 0;
  for (const { sessionSets, workout, weekRow } of sessionRows) {
    if (evidenceSessions === 3) break;
    const isRecoverySession = !!(weekRow?.is_deload ?? weekRow?.isDeload);
    // A workout started on a below-par answer was eased on purpose, so the engine sets it aside and it takes none of
    // the three places. Choosing the planned targets clears that answer, so such a workout counts as usual.
    const isEased = (workout?.preWorkoutIntent ?? workout?.pre_workout_intent) === 'below_par';
    if (!isRecoverySession && !isEased) evidenceSessions += 1;
    rawHistory.push({
      at: workout?.startedAt ?? workout?.started_at ?? null,
      difficulty: workout?.sessionDifficulty ?? workout?.session_difficulty ?? null,
      jointDiscomfort: workout?.jointDiscomfort ?? workout?.joint_discomfort ?? null,
      isDeload: isRecoverySession,
      eased: isEased,
      weekRir: weekRow?.rir_target ?? weekRow?.rirTarget ?? null,
      // G2 / item 17: which block week the session belonged to, so the
      // recovery week can skip sessions already done inside it. Ignored
      // by assembleEvidencePacket.
      mesocycleWeekId: workout?.mesocycleWeekId ?? workout?.mesocycle_week_id ?? null,
      sets: sessionSets,
    });
  }
  // CC30 (section 7 matrix): sessions trained under a capability
  // episode stay visible history but never comparable evidence - the
  // storage layer stamps them, the pure resolver reads the stamp.
  let stampedHistory = rawHistory;
  try {
    stampedHistory = await stampCapabilityConstrainedSessions(userId, exerciseId, rawHistory);
  } catch (_e) { stampedHistory = rawHistory; }
  try {
    // D320: a day this lift did fewer sets by choice raises nothing.
    stampedHistory = await stampShortenedSessions(exerciseId, stampedHistory) ?? stampedHistory;
  } catch (_e) { /* best effort: no stamp */ }

  return { lastN, allTime, localAuthored, currentWeek, rawHistory, stampedHistory };
}

// The one answer in hand: { key, at, reading, result }, `result` once the reads are done.
let primed = null;
// Between the tap and the logger, seconds at the very most; anything older is read again.
const PRIMED_FOR_MS = 15_000;
const keyOf = ({ userId, exerciseId, routineId }) => [userId, exerciseId, routineId ?? ''].join('|');

/**
 * Starts the reads for the exercise a workout is about to open on. No live workout exists yet, so there is none to leave
 * out (an unfinished one never counts as history anyway). Resolves when they are done, and never rejects.
 */
export function primeLoggerHistory({ userId, exerciseId, routineId }) {
  const reading = readLoggerHistory({ userId, exerciseId, routineId: routineId ?? null, workoutId: '' });
  const held = { key: keyOf({ userId, exerciseId, routineId }), at: Date.now(), reading, result: null };
  primed = held;
  return reading.then((result) => { held.result = result; }, () => { /* the screen reads it again, and says so if it fails there too */ });
}

/**
 * The primed answer when it is for this exercise of this routine, used once; otherwise a fresh read. An answer already
 * in is returned as it stands, not as a promise, so that the screen's first redraw is the one with the weights in it.
 */
export function takeLoggerHistory(args) {
  const held = primed;
  primed = null;
  if (!held || held.key !== keyOf(args) || Date.now() - held.at >= PRIMED_FOR_MS) return readLoggerHistory(args);
  return held.result ?? held.reading.catch(() => readLoggerHistory(args));
}
