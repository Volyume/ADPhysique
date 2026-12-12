/**
 * useSessionOptions: the two things a past session's menu offers (Repeat, Delete), in one place.
 *
 * LOC-976 (D9). The All sessions row is the approved two lines and a chevron, so the "..." control that opened these
 * actions is gone from it. The actions are reachable from two doors that read this one producer: a hold on the row
 * (and the screen reader's Options action) in History, and the visible "Options" action on the past-session summary
 * the row opens. Delete is unchanged from where it lived in WorkoutHistoryScreen (LOC-868 D2): it confirms, removes the
 * local rows, the cloud copy (queued for retry on failure) and refreshes the widget. LOC-1024 (F-405): Repeat is the
 * app's one repeat path (useRepeatSession, shared with Train's Recent sessions), and "View in Plans", which was not a
 * repeat, is gone from the menu.
 *
 * Returns `openOptions(workout)`, `repeat(workout)` (the summary's own Repeat button) and `menu`, an element the
 * screen mounts once (the options menu and the readiness sheet the repeat asks with). `workout` needs `id`,
 * `routineId`, and a name (`routineName` or `name`) for the menu title. `onDeleted(workout)` runs after a delete.
 */
import { useRef } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { appAlert } from '../components/AppAlert';
import { useToast } from '../components/Toast';
import PeekMenu from '../components/PeekMenu';
import useAppStore from '../store/useAppStore';
import { deleteWorkoutAndSets } from '../lib/database';
import useRepeatSession from './useRepeatSession';
import { enqueueSyncOp } from '../lib/syncQueue';
import { logError } from '../lib/errorLog';

export default function useSessionOptions({ navigation, onDeleted }) {
  const { user, session } = useAppStore(useShallow(s => ({ user: s.user, session: s.session })));
  const toast = useToast();
  const peekRef = useRef(null);
  // LOC-1024 (F-405): Repeat is the app's one repeat path (useRepeatSession), the same one Train's Recent sessions use.
  const { repeat, sheet: repeatSheet } = useRepeatSession({ navigation });

  // Founder request 2026-06-12: delete a workout from history (a half-logged
  // session restarted, or a fresh start). Local rows go immediately and every
  // derived stat recomputes from local data; the cloud copy is removed too so
  // a restore cannot resurrect it (failure path: queued 'workout_delete' op,
  // retried with backoff on app foreground).
  function deleteSession(workout) {
    appAlert(
      'Delete this workout?',
      'The workout and all its sets are removed from your history, and your stats recalculate. This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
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
              toast.show('Workout deleted.', { variant: 'success' });
              // The caller refreshes what it shows. History reloads its list and its open calendar month (A3(c):
              // the month's own deps do not change on a delete, so without this a month would keep the deleted
              // session's dot and row); the summary leaves the screen the session no longer has.
              onDeleted?.(workout);
            } catch (e) {
              logError('useSessionOptions.delete', e, { workoutId: workout.id });
              toast.show('Could not delete that workout. Please try again.', { variant: 'error' });
            }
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
        { icon: 'repeat-outline', label: 'Repeat', onPress: () => repeat(workout) },
        { icon: 'trash-outline', label: 'Delete', destructive: true, onPress: () => deleteSession(workout) },
      ],
    });
  }

  return {
    openOptions,
    repeat,
    menu: (
      <>
        <PeekMenu ref={peekRef} />
        {repeatSheet}
      </>
    ),
  };
}
