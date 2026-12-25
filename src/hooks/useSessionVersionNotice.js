/**
 * The logger's one-off notice for a saved workout that an earlier session
 * updated: "This is the version you updated last time." It goes for good, for
 * that saved version, once dismissed, once a set is logged or once restored.
 * The mark lives on the stored previous version (routineVersionSnapshot.js),
 * so a later update brings a fresh notice.
 */
import { useCallback, useEffect, useState } from 'react';
import useRestorePreviousVersion from './useRestorePreviousVersion';
import { loadCurrentSnapshot, sessionNoticeDue, markSessionNoticeDone } from '../lib/routineVersionSnapshot';

/**
 * @param {{ userId: ?string, routineId: ?string, routineName?: ?string, hasLoggedSet: boolean,
 *   canRestore: () => boolean }} args canRestore reads the live session: no set logged yet.
 * @returns {{ visible: boolean, busy: boolean, askRestore: Function, dismiss: Function }}
 */
export default function useSessionVersionNotice({ userId, routineId, routineName, hasLoggedSet, canRestore }) {
  // The routine the loaded notice belongs to, so one session's notice is never drawn over the next.
  const [dueFor, setDueFor] = useState(null);

  const load = useCallback(async () => {
    const snapshot = routineId ? await loadCurrentSnapshot(userId, routineId) : null;
    setDueFor(sessionNoticeDue(snapshot) ? routineId : null);
  }, [userId, routineId]);
  useEffect(() => { load(); }, [load]);

  const due = !!routineId && dueFor === routineId;

  const dismiss = useCallback(async () => {
    setDueFor(null);
    await markSessionNoticeDone(userId, routineId);
  }, [userId, routineId]);

  useEffect(() => {
    if (due && hasLoggedSet) dismiss();
  }, [due, hasLoggedSet, dismiss]);

  const { askRestore, busy } = useRestorePreviousVersion({
    userId, routineId, routineName: routineName ?? '', inSession: true, canRestore, onDone: load,
  });

  return { visible: due && !hasLoggedSet, busy, askRestore, dismiss };
}
