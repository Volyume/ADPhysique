/**
 * useSessionOptions: the things a past session offers (Repeat as-is, View in Plans, Edit session, Delete), in one place.
 *
 * LOC-976 (D9). The All sessions row is the approved two lines and a chevron, so the "..." control that opened these
 * actions is gone from it. The actions are reachable from two doors that read this one producer: a hold on the row
 * (and the screen reader's Options action) in History, and the visible "Options" action on the past-session summary
 * the row opens. Their logic is unchanged from where it lived in WorkoutHistoryScreen (LOC-868 D2): repeat rebuilds
 * the exercise list from the routine or from the logged sets, delete confirms, removes the local rows, the cloud copy
 * (queued for retry on failure) and refreshes the widget.
 *
 * Returns `openOptions(workout)` and `menu`, an element the screen mounts once. `workout` needs `id`,
 * `routineId`, and a name (`routineName` or `name`) for the menu title. `onDeleted(workout)` runs when a delete is confirmed
 * (the session is already hidden and five seconds of Undo remain). `pendingDeletes` is the set of hidden ids.
 */
import { useRef, useEffect, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { appAlert } from '../components/AppAlert';
import { useToast } from '../components/Toast';
import PeekMenu from '../components/PeekMenu';
import useAppStore from '../store/useAppStore';
import { createWorkout, getWorkoutSetsForWorkout, getRoutineExercisesWithDetails, getExerciseLookup, deleteWorkoutAndSets, uid } from '../lib/database';
import { enqueueSyncOp } from '../lib/syncQueue';
import { logError } from '../lib/errorLog';
import { groupSessionExercises } from '../lib/sessionReport';
import { navigateCrossTab } from '../navigation/navigateCrossTab';
import { scheduleSessionDelete, cancelSessionDelete, pendingDeleteIds, subscribePendingDeletes, SESSION_DELETE_UNDO_MS } from '../lib/pendingSessionDelete';

export default function useSessionOptions({ navigation, onDeleted }) {
  const { user, startWorkout, session } = useAppStore(useShallow(s => ({ user: s.user, startWorkout: s.startWorkout, session: s.session })));
  const toast = useToast();
  const peekRef = useRef(null);
  // F-228: sessions deleted whose five-second Undo window is still open. A list that reads the database
  // filters these out, so a deleted session leaves at once and comes back on Undo.
  const [pendingDeletes, setPendingDeletes] = useState(() => pendingDeleteIds());
  useEffect(() => {
    const sync = () => setPendingDeletes(pendingDeleteIds());
    sync();
    return subscribePendingDeletes(sync);
  }, []);

  async function repeatAsIs(workout) {
    try {
      const newWorkout = await createWorkout(user.id, workout.routineId || null);
      // Repeat-as-is should open with the same exercises as the original
      // session, not a blank workout. Pull them from the routine if linked;
      // otherwise pull from the session's logged sets so the user still
      // sees the exercises they actually did.
      let initialExercises = [];
      if (workout.routineId) {
        const withExercises = await getRoutineExercisesWithDetails(workout.routineId);
        initialExercises = withExercises.map(({ exercise, routineExercise }) => ({
          exercise, routineExercise, sets: [],
          supersetGroupId: routineExercise?.supersetGroupId ?? null,
          // EL-9 (docs/exercise-library-expansion-2026-09-05/05-DECISIONS.md):
          // hydrate the circuit stamp + round rest alongside the superset id.
          groupKind: routineExercise?.groupKind ?? null,
          roundRestSeconds: routineExercise?.roundRestSeconds ?? null,
        }));
      } else {
        // T3 (comprehension-trust-audit-2026-08-06): no routine to read a
        // plan from, so rebuild the exercise list from the ORIGINAL
        // session's logged sets instead. Each entry matches the shape
        // startWorkout/withSetsArrays consumes
        // ({ exercise, routineExercise, sets: [] }, the same contract the
        // routine branch above produces and mid-workout "Add exercise"
        // already uses with routineExercise: null elsewhere) - here
        // routineExercise carries a synthetic recommendedSets so
        // ActiveWorkoutScreen's "Target: N sets" line still reflects what
        // was actually done last time, per routineExercise.recommendedSets
        // (ActiveWorkoutScreen.js targetSets chain).
        //
        // D218 (founder order 2026-10-03, audit F-2): each exercise is
        // resolved through the shared lookup (unfiltered and survivor-aware,
        // with the set's own name snapshot as the fallback), the same one
        // the row and the summary read, so a soft-deleted custom exercise,
        // a retired id and a snapshot match all repeat, and sets on a
        // retired id and on its survivor are one exercise. This path used
        // to read the filtered library and drop all three without a word.
        const [originalSets, lookup] = await Promise.all([
          getWorkoutSetsForWorkout(workout.id),
          getExerciseLookup(),
        ]);
        // A lookup that could not be read is a failed repeat (the catch
        // below says so), never "every exercise is missing".
        if (!lookup) throw new Error('exercise lookup unavailable');
        let leftOut = 0;
        initialExercises = groupSessionExercises(originalSets, lookup)
          .map((g) => {
            const exercise = lookup.resolve(g.rows[0]);
            // Nothing resolves it (an id this device has no row for and no
            // name snapshot to match): a set-logging row needs an exercise
            // row to open against, so it cannot be repeated. It is counted
            // and said below instead of being dropped without a word.
            if (!exercise) { leftOut += 1; return null; }
            return {
              exercise,
              // Round 11 (R11-2): id minted at construction - the effects
              // record keys per slot, and this repeat-as-is literal
              // carried none, so duplicate slots collapsed in the record.
              routineExercise: { id: uid(), recommendedSets: g.workingSetCount || g.rows.length || 3 },
              sets: [],
            };
          })
          .filter(Boolean);
        if (leftOut > 0) {
          toast.show(
            leftOut === 1
              ? 'One exercise from that session is not on this device, so it was left out.'
              : `${leftOut} exercises from that session are not on this device, so they were left out.`,
            { variant: 'info' },
          );
        }
      }
      startWorkout(newWorkout, initialExercises);
      navigateCrossTab(navigation, 'HomeTab', 'ActiveWorkout');
    } catch (e) {
      logError('useSessionOptions.repeatAsIs', e, {
        userId: user?.id, workoutId: workout?.id, routineId: workout?.routineId,
      });
      toast.show('Could not repeat that workout. Please try again.', { variant: 'error' });
    }
  }

  // Founder request 2026-06-12: delete a workout from history (a half-logged
  // session restarted, or a fresh start). F-228: the session leaves the History list at
  // once (Today and Progress show it until the toast closes) and an Undo toast holds the real delete for five seconds; when the toast
  // closes without Undo the local rows go, then the cloud copy is removed too so a
  // restore cannot resurrect it (failure path: queued 'workout_delete' op, retried
  // with backoff on app foreground). Every derived stat recomputes from local data.
  async function commitDelete(workout) {
    try {
      const ok = await deleteWorkoutAndSets(user.id, workout.id);
      if (!ok) { toast.show('Could not delete that workout. Please try again.', { variant: 'error' }); return; }
      const supabaseUserId = session?.user?.id;
      if (supabaseUserId) {
        // eslint-disable-next-line global-require
        const { deleteWorkoutFromCloud } = require('../lib/sync');
        deleteWorkoutFromCloud(supabaseUserId, workout.id)
          .then((cloudOk) => { if (!cloudOk) return enqueueSyncOp('workout_delete', workout.id, supabaseUserId); })
          .catch(() => enqueueSyncOp('workout_delete', workout.id, supabaseUserId));
      }
      // X7/X13 (cross-surface consistency audit 2026-07-30): the
      // home-screen widget was only ever refreshed on workout FINISH
      // (ActiveWorkoutScreen), never on delete, so deleting a
      // duplicate left it reading a stale, too-high count. Same
      // fire-and-forget, best-effort pattern as the finish path: it
      // can never break a delete.
      try {
        // eslint-disable-next-line global-require
        require('../lib/widgets/writer').writeWidgetSnapshot(user.id).catch(() => {});
      } catch (_) { /* best-effort, never blocks the delete */ }
    } catch (e) {
      logError('useSessionOptions.delete', e, { workoutId: workout.id });
      toast.show('Could not delete that workout. Please try again.', { variant: 'error' });
    }
  }

  function deleteSession(workout) {
    appAlert(
      'Delete this workout?',
      'The workout and all its sets are removed from your history, and your stats recalculate. You can undo for a few seconds.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            scheduleSessionDelete(workout.id, () => commitDelete(workout));
            toast.show('Workout deleted.', {
              variant: 'undo',
              duration: SESSION_DELETE_UNDO_MS,
              action: { label: 'Undo', onPress: () => cancelSessionDelete(workout.id) },
            });
            // The caller refreshes what it shows. History drops the row (its list reads `pendingDeletes` and reloads when
            // the window closes); the summary leaves the screen the session no longer has.
            onDeleted?.(workout);
          },
        },
      ],
    );
  }

  // R9 (D70): a native alert as a choose-an-action menu diverged from the
  // house options idiom - PlansScreen answers the identical "choose an
  // action" moment on this same tab with PeekMenu, so this does too.
  // Swipe/backdrop/back dismiss replaces the Cancel row.
  // LOC-868 (D2): the row carries no buttons; this menu, opened by the row's one
  // named options control, holds all three actions. Their logic is unchanged.
  function openOptions(workout) {
    peekRef.current?.open({
      title: workout.routineName || workout.name || 'Session',
      items: [
        { icon: 'repeat-outline', label: 'Repeat as-is', onPress: () => repeatAsIs(workout) },
        { icon: 'albums-outline', label: 'View in Plans', onPress: () => navigateCrossTab(navigation, 'PlansTab') },
        { icon: 'create-outline', label: 'Edit session', onPress: () => navigation.navigate('SessionEdit', { workoutId: workout.id }) },
        { icon: 'trash-outline', label: 'Delete', destructive: true, onPress: () => deleteSession(workout) },
      ],
    });
  }

  return { openOptions, menu: <PeekMenu ref={peekRef} />, pendingDeletes };
}
