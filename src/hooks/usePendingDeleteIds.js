/**
 * usePendingDeleteIds: the ids hidden while their Undo window is open (lib/pendingSessionDelete).
 * A list that reads the database filters on this set, so a row leaves at once and comes back on Undo,
 * and reloads when the set changes (the window closed, so the write has happened).
 */
import { useEffect, useState } from 'react';
import { pendingDeleteIds, subscribePendingDeletes } from '../lib/pendingSessionDelete';

export default function usePendingDeleteIds() {
  const [ids, setIds] = useState(() => pendingDeleteIds());
  useEffect(() => {
    // The same Set is kept while its contents are unchanged, so a list reloads only when a window opens or closes.
    const sync = () => setIds((prev) => {
      const next = pendingDeleteIds();
      if (next.size === prev.size && [...next].every((id) => prev.has(id))) return prev;
      return next;
    });
    sync();
    return subscribePendingDeletes(sync);
  }, []);
  return ids;
}
