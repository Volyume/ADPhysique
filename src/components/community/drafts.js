/**
 * Unsent comment, message and group chat lines (D255): kept per thread while the app is open, restored when the
 * thread is opened again, cleared on send. Memory only, nothing is persisted; keyed by account too, so another
 * person signing in on the same phone never sees them.
 */
import { useCallback, useState } from 'react';
import useAppStore from '../../store/useAppStore';

const drafts = new Map();

export default function useThreadDraft(threadKey) {
  const key = threadKey ? `${useAppStore.getState?.()?.user?.id ?? ''}:${threadKey}` : null;
  const [body, setBody] = useState(() => (key ? drafts.get(key) ?? '' : ''));
  const change = useCallback((next) => {
    setBody(next);
    if (!key) return;
    if (next) drafts.set(key, next);
    else drafts.delete(key);
  }, [key]);
  // After a send: clears only what was sent, so words typed while it was in flight stay. Works after unmount too.
  const sent = useCallback((value) => {
    setBody((current) => (current.trim() === value ? '' : current));
    if (key && drafts.get(key)?.trim() === value) drafts.delete(key);
  }, [key]);
  return [body, change, sent];
}
