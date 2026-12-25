/**
 * useAskCoachOpen: may "Ask your coach" be offered here, and what the sheet can start with (founder 25 Dec 2026).
 *
 * `open` is the sheet's own strict check (lib/askCoach/client.js), so a row never shows for somebody the sheet would close
 * on. False until the check has run and passed, and with the feature turned off (lib/askCoach/config.js) nothing is read. Read again on focus, and
 * whenever the profile or a weigh-in is saved.
 *
 * `prepared` is the facts, read once the screen has settled, so the sheet opens with its questions there. The sheet still
 * makes its own fresh check and read, which replace these.
 *
 * `about` is what openAskCoach takes, or null while the screen has its own reason to show no row.
 */
import { useEffect, useRef, useState } from 'react';
import { InteractionManager } from 'react-native';
import useAppStore from '../store/useAppStore';
import { mayAskCoach, openAskCoach } from '../lib/askCoach/client';
import { ASK_COACH_ENABLED } from '../lib/askCoach/config';
import { readCoachWords, subscribeCoachWords } from '../lib/askCoach/consent';
import { subscribeTargetInputsChanged } from '../lib/targetInputsSignal';

export default function useAskCoachOpen(navigation, about) {
  const userProfile = useAppStore((s) => s.userProfile);
  const latest = useRef(about);
  latest.current = about;
  const userId = about?.userId ?? null;
  const workoutId = about?.request?.workoutId ?? null;
  // Which person and workout or decision an answer is for, so it is never read as the answer for another.
  const key = userId ? [userId, workoutId ?? about.decision?.weekStart].join('|') : null;
  const [passedFor, setPassedFor] = useState(null);
  const [prepared, setPrepared] = useState(null);

  useEffect(() => {
    if (!ASK_COACH_ENABLED || !key) return undefined;
    let alive = true;
    let last = 0;
    const read = async () => {
      last += 1;
      const mine = last;
      // Shown while the notice is unanswered (a question then asks it); not once it is turned off.
      const passed = !(await readCoachWords()).off && await mayAskCoach(userId, { workoutId }).catch(() => false);
      if (alive && mine === last) setPassedFor(passed ? key : null);
    };
    read();
    const unsubscribe = subscribeTargetInputsChanged(read);
    const unswitch = subscribeCoachWords(read);
    const unfocus = typeof navigation?.addListener === 'function' ? navigation.addListener('focus', read) : null;
    return () => {
      alive = false;
      unsubscribe();
      unswitch();
      if (typeof unfocus === 'function') unfocus();
    };
  }, [key, userId, workoutId, userProfile, navigation]);

  const open = ASK_COACH_ENABLED && !!key && passedFor === key;

  useEffect(() => {
    if (!open) return undefined;
    let alive = true;
    const task = InteractionManager.runAfterInteractions(async () => {
      if (!alive || !latest.current) return;
      const { candidates } = await openAskCoach(latest.current);
      if (alive && candidates) setPrepared({ key, candidates });
    });
    return () => { alive = false; task.cancel(); setPrepared(null); };
  }, [open, key]);

  return { open, prepared: open && prepared?.key === key ? prepared.candidates : null };
}
