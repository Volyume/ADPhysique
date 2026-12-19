/**
 * useExercisePlateau: the exercise's plateau line, moved here, behaviour unchanged, from the old Exercise detail
 * screen when the two exercise screens became one. Reads the deterministic engine's `detectPlateau` over the
 * exercise's completed sessions (newest first); an exercise of an AUTHORED plan is judged by the plan's own stall rule
 * instead (Register D227 lane B, spec E2). Returns the one sentence the History tab shows, or ''.
 * The engine is read, never changed.
 */
import { useEffect, useState } from 'react';
import { detectPlateau } from '../../lib/algorithms';
import { plateauTitle } from './detailFormat';

/** Group newest-first sets into per-workout arrays (newest first), the shape detectPlateau reads. */
export function sessionsOf(sets) {
  const byWorkout = new Map();
  for (const s of sets || []) {
    const key = s.workoutId ?? s.workout_id ?? '__none__';
    if (!byWorkout.has(key)) byWorkout.set(key, []);
    byWorkout.get(key).push(s);
  }
  return [...byWorkout.values()];
}

export default function useExercisePlateau({ exercise, exerciseId, userId, sets }) {
  const [text, setText] = useState('');
  const loadSemantics = exercise?.loadSemantics ?? exercise?.load_semantics ?? 'total';
  const ready = !!exercise && Array.isArray(sets);
  useEffect(() => {
    if (!ready) { setText(''); return undefined; }
    let cancelled = false;
    (async () => {
      let found = null;
      try {
        const result = detectPlateau(sessionsOf(sets), exercise.defaultRepMin ?? 6, exercise.defaultRepMax ?? 12, { loadSemantics });
        found = result.plateau ? result : null;
        // eslint-disable-next-line global-require
        const authoredStall = await require('../../lib/library/authoredCoachIO')
          .loadAuthoredStallForExercise(userId, exerciseId).catch(() => undefined);
        if (authoredStall !== undefined) found = authoredStall ? { message: authoredStall.message } : null;
      } catch (_) { /* a plateau line is a courtesy: a failed read shows none */ }
      if (cancelled) return;
      setText(found ? (found.message ? `${plateauTitle(found)}. ${found.message}` : plateauTitle(found)) : '');
    })();
    return () => { cancelled = true; };
  }, [ready, sets, exercise, exerciseId, userId, loadSemantics]);
  return text;
}
