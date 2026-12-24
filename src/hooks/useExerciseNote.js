/**
 * useExerciseNote: the person's kept note for one exercise ("seat 4, pin 7"),
 * the same in every plan and workout (the exercise_user_notes table).
 *
 * Returns `note` (null when there is none, and while another exercise's is still
 * loading, so a swap never flashes the last one) and `save(exerciseId, text)`,
 * which takes the id so an open editor saves to the exercise it was opened on;
 * empty text removes the note. `save` resolves false when the write failed.
 */
import { useCallback, useEffect, useState } from 'react';
import { deleteExerciseUserNote, getExerciseUserNote, saveExerciseUserNote } from '../lib/database';
import { survivorExerciseId } from '../lib/exercise/retiredIds';
import { logError } from '../lib/errorLog';

export default function useExerciseNote(userId, exerciseId) {
  const id = exerciseId ? survivorExerciseId(exerciseId) : null;
  const [loaded, setLoaded] = useState({ id: null, note: null });

  useEffect(() => {
    if (!userId || !id) return undefined;
    let cancelled = false;
    (async () => {
      try {
        const note = await getExerciseUserNote(userId, id);
        if (!cancelled) setLoaded({ id, note: note || null });
      } catch (e) {
        logError('useExerciseNote.load', e, { exerciseId: id });
      }
    })();
    return () => { cancelled = true; };
  }, [userId, id]);

  const save = useCallback(async (forExerciseId, text) => {
    const target = survivorExerciseId(forExerciseId);
    const note = (text || '').trim() || null;
    if (!userId || !target) return false;
    try {
      if (note) await saveExerciseUserNote(userId, target, note);
      else await deleteExerciseUserNote(userId, target);
      setLoaded((prev) => (prev.id === target || prev.id == null ? { id: target, note } : prev));
      return true;
    } catch (e) {
      logError('useExerciseNote.save', e, { exerciseId: target });
      return false;
    }
  }, [userId]);

  return { note: loaded.id === id ? loaded.note : null, save };
}
