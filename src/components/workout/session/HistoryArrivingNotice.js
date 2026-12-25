/**
 * On a new phone, for the few exercises whose past sets could not all be brought back (sync/historyHold.js): says why no
 * weight is suggested, in the words and with the retry Today uses for the same thing. Sets are logged as usual under it.
 * Draws nothing for every other exercise, and while a restore is running.
 */
import { useEffect, useState } from 'react';
import useAppStore from '../../../store/useAppStore';
import PromptCard from '../../PromptCard';
import { runSignInRestore } from '../../../lib/deviceRestore';
import { isExerciseHeld, onHistoryArrival } from '../../../lib/sync/historyHold';

export default function HistoryArrivingNotice({ exerciseId, userId }) {
  const status = useAppStore((s) => s.deviceRestore);
  const [heldId, setHeldId] = useState(null);
  useEffect(() => {
    if (!exerciseId || !userId) return undefined;
    let alive = true;
    isExerciseHeld(userId, exerciseId).then((held) => { if (alive) setHeldId(held ? exerciseId : null); }).catch(() => {});
    const stop = onHistoryArrival(exerciseId, () => setHeldId(null));
    return () => { alive = false; stop(); };
  }, [exerciseId, userId, status]);
  if (!heldId || heldId !== exerciseId || status === 'running') return null;
  return (
    <PromptCard
      line="Some of your data has not arrived yet."
      actionLabel="Try again"
      onPress={() => { runSignInRestore({ userId, triggeredBy: 'manual' }).catch(() => {}); }}
      testID="history-arriving"
    />
  );
}
