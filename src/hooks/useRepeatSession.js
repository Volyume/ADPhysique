/**
 * useRepeatSession: the ONE way to repeat a past session (LOC-1024, register F-405).
 *
 * Before this there were two Repeat paths that behaved differently. Train's Recent sessions (PlansScreen) loaded
 * the readiness ask, started the workout and logged the session's adjustments; History's and the summary's "Repeat
 * as-is" (useSessionOptions) started at once with no readiness ask and no adjustments, and rebuilt the routine's
 * CURRENT exercises rather than what was performed. Both now call `repeat(session)` here:
 *
 *   prepareRepeatSession (the exercises that were PERFORMED, each with its routine settings when the routine still
 *   has the exercise) -> the app's one start path (useSessionStart / lib/sessionStart.js, F-296): the readiness ask
 *   (SessionIntentSheet) unless the person turned it off, refused while a workout is live, createWorkout with the
 *   intent and readiness, startWorkout, ActiveWorkout in the person's own stack, computeAndLogSessionAdjustments in
 *   the background.
 *
 * Returns `repeat(session)` and `sheet`, the readiness sheet element the screen mounts once (it renders nothing
 * until a repeat asks).
 */
import { useRef } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useToast } from '../components/Toast';
import SessionIntentSheet from '../components/SessionIntentSheet';
import useAppStore from '../store/useAppStore';
import useSessionStart from './useSessionStart';
import { prepareRepeatSession } from '../lib/repeatSession';
import { logError } from '../lib/errorLog';

export { INTENT_PROMPT_OFF_KEY } from '../lib/sessionStart';

export default function useRepeatSession({ navigation }) {
  const { user, startWorkout, setSessionAdjustments } = useAppStore(useShallow((s) => ({
    user: s.user, startWorkout: s.startWorkout, setSessionAdjustments: s.setSessionAdjustments,
  })));
  const toast = useToast();
  const sessionStart = useSessionStart({ navigation, userId: user?.id, startWorkout, setSessionAdjustments, toast });
  // R2-1: one repeat at a time while its exercises are read; the start path guards the rest.
  const flowRef = useRef(false);

  async function repeat(session) {
    if (!session || !user?.id) return;
    if (flowRef.current || sessionStart.showSheet || sessionStart.starting) return;
    flowRef.current = true;
    try {
      const { routineId, initialExercises, leftOutNote } = await prepareRepeatSession(session);
      // D218 (F-2, P7): anything left out is said, calmly and exactly; the repeat proceeds either way.
      if (leftOutNote) toast.show(leftOutNote, { variant: 'info', duration: 5000 });
      await sessionStart.begin({ routineId, initialExercises });
    } catch (e) {
      logError('useRepeatSession.repeat', e, { userId: user?.id, lastSessionId: session?.id });
      toast.show('Could not repeat that workout. Please try again.', { variant: 'error' });
    } finally {
      flowRef.current = false;
    }
  }

  const sheet = <SessionIntentSheet {...sessionStart.sheetProps} />;

  return { repeat, sheet };
}
