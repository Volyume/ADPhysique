/**
 * useUnsavedChangesGuard: ask before a screen with real unsaved changes is left.
 *
 * The same confirm ManualBuilder uses on its second page ("Keep editing" / "Discard"), in one place so each form
 * words it the same way. It watches `beforeRemove`, so the header back, the Android hardware back and the iOS
 * swipe-back all ask. Nothing is asked when `dirty` is false (nothing real to lose), nor after the screen has marked
 * its own save with `allowLeave()` (a completed save leaves in the same tick, and must not be asked about).
 *
 *   const { allowLeave } = useUnsavedChangesGuard(navigation, hasChanges, {
 *     title: 'Discard this workout?', message: 'The exercises you added will not be saved.',
 *   });
 *   // on a successful save, before navigating away:
 *   allowLeave();
 *
 * Tolerates a navigation object without `addListener` (an isolated render in a test). No I/O.
 */
import { useEffect, useRef, useCallback } from 'react';
import { appAlert } from '../components/AppAlert';

export default function useUnsavedChangesGuard(navigation, dirty, {
  title = 'Discard your changes?',
  message = 'What you changed here will not be saved.',
  keepLabel = 'Keep editing',
  discardLabel = 'Discard',
} = {}) {
  const allowedRef = useRef(false);
  const allowLeave = useCallback(() => { allowedRef.current = true; }, []);

  useEffect(() => {
    if (typeof navigation?.addListener !== 'function') return undefined;
    return navigation.addListener('beforeRemove', (e) => {
      if (!dirty || allowedRef.current) return;
      e.preventDefault();
      appAlert(title, message, [
        { text: keepLabel, style: 'cancel' },
        { text: discardLabel, style: 'destructive', onPress: () => navigation.dispatch(e.data.action) },
      ]);
    });
  }, [navigation, dirty, title, message, keepLabel, discardLabel]);

  return { allowLeave };
}
