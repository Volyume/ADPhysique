/**
 * The one "Restore previous version" action: asks once, runs the restore and
 * says what happened. Shared by the plan notice on the workout's detail screen
 * and the logger's one-off notice.
 */
import { useState } from 'react';
import { appAlert } from '../components/AppAlert';
import { useToast } from '../components/Toast';
import { loadSnapshot, updatedOnLabel } from '../lib/routineVersionSnapshot';
import { restorePreviousVersion } from '../lib/routineStructureSave';
import { logError } from '../lib/errorLog';

/**
 * `inSession` is for a restore asked from a started workout: only the saved
 * workout goes back, the running session is not touched, and both the question
 * and the toast say so. `canRestore` is checked again when Restore is pressed.
 */
export default function useRestorePreviousVersion({ userId, routineId, routineName = '', inSession = false, canRestore, onDone }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);

  // A session running this workout must not be offered back over what was just restored (also after a failure,
  // which may have written part of it).
  function markOpenSession() {
    try {
      // eslint-disable-next-line global-require
      require('../store/useAppStore').default.getState().markPreviousVersionRestored(routineId);
    } catch (e) {
      logError('useRestorePreviousVersion.markOpenSession', e, { routineId });
    }
  }

  async function restore() {
    if (busy || (canRestore && !canRestore())) return;
    setBusy(true);
    try {
      const res = await restorePreviousVersion({ userId, routineId });
      if (res.restored || res.partial) markOpenSession();
      if (res.restored) toast.show(inSession ? 'Previous version restored for next time. This workout stays as it is.' : 'Previous version restored.');
      else if (res.partial) {
        toast.show(`Previous version only partly restored. Not restored: ${res.notRestored.join(', ')}. The saved version is kept, so you can try again.`, { variant: 'warning', duration: 8000 });
      } else toast.show('There was no previous version to restore.');
    } catch (e) {
      markOpenSession();
      logError('useRestorePreviousVersion.restore', e, { routineId });
      toast.show('Could not restore the previous version just now. Please try again.', { variant: 'warning' });
    }
    setBusy(false);
    await onDone?.();
  }

  async function askRestore() {
    const when = updatedOnLabel(await loadSnapshot(userId, routineId));
    const name = routineName || 'This workout';
    const back = `${name} goes back to how it was before that workout${when ? ` on ${when}` : ''}. Anything changed in it since is undone too.`;
    appAlert(
      'Restore the previous version?',
      inSession
        ? `${back} The workout you have open stays as it is; the previous version is used from next time.`
        : `${back} Your completed workouts are not affected.`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Restore', onPress: restore },
      ],
    );
  }

  return { askRestore, busy };
}
