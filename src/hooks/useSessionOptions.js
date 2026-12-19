/**
 * useSessionOptions: the things a past session offers (Repeat, Edit session, Delete), in one place.
 *
 * LOC-976 (D9). The All sessions row is the approved two lines and a chevron, so the "..." control that opened these
 * actions is gone from it. The actions are reachable from two doors that read this one producer: a hold on the row
 * (and the screen reader's Options action) in History, and the visible "Options" action on the past-session summary
 * the row opens. Delete is unchanged from where it lived in WorkoutHistoryScreen (LOC-868 D2): it confirms, removes the
 * local rows, the cloud copy (queued for retry on failure) and refreshes the widget. LOC-1024 (F-405): Repeat is the
 * app's one repeat path (useRepeatSession, shared with Train's Recent sessions), and "View in Plans", which was not a
 * repeat, is gone from the menu.
 *
 * Returns `openOptions(workout)`, `repeat(workout)` (the summary's own Repeat button) and `menu`, an element the screen
 * mounts once (the options menu and the readiness sheet the repeat asks with). `workout` needs `id`,
 * `routineId`, and a name (`routineName` or `name`) for the menu title. `onDeleted(workout)` runs when a delete is confirmed
 * (the session is already hidden and five seconds of Undo remain). `pendingDeletes` is the set of hidden ids.
 */
import { useRef, useEffect, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { appAlert } from '../components/AppAlert';
import { useToast } from '../components/Toast';
import PeekMenu from '../components/PeekMenu';
import useAppStore from '../store/useAppStore';
import { deleteWorkoutAndSets } from '../lib/database';
import useRepeatSession from './useRepeatSession';
import { enqueueSyncOp } from '../lib/syncQueue';
import { logError } from '../lib/errorLog';
import { scheduleSessionDelete, cancelSessionDelete, pendingDeleteIds, subscribePendingDeletes, SESSION_DELETE_UNDO_MS } from '../lib/pendingSessionDelete';

export default function useSessionOptions({ navigation, onDeleted }) {
  const { user, session } = useAppStore(useShallow(s => ({ user: s.user, session: s.session })));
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

  // LOC-1024 (F-405): Repeat is the app's one repeat path (useRepeatSession), the same one Train's Recent sessions use.
  const { repeat, sheet: repeatSheet } = useRepeatSession({ navigation });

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
  // The one Edit route, shared by the menu and the row's swipe (a faster way to the same screen).
  function editSession(workout) {
    navigation.navigate('SessionEdit', { workoutId: workout.id });
  }

  function openOptions(workout) {
    peekRef.current?.open({
      title: workout.routineName || workout.name || 'Session',
      items: [
        { icon: 'repeat-outline', label: 'Repeat', onPress: () => repeat(workout) },
        { icon: 'create-outline', label: 'Edit session', onPress: () => editSession(workout) },
        { icon: 'trash-outline', label: 'Delete', destructive: true, onPress: () => deleteSession(workout) },
      ],
    });
  }

  return {
    openOptions,
    repeat,
    // The same Edit and Delete the menu runs, for a row's swipe actions (Delete keeps its confirmation and its Undo).
    editSession,
    deleteSession,
    menu: (
      <>
        <PeekMenu ref={peekRef} />
        {repeatSheet}
      </>
    ),
    pendingDeletes,
  };
}
