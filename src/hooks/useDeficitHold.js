/**
 * useDeficitHold: 'under_18', 'low_bmi', 'pregnancy' (also while the profile is not read) or null for the signed-in person (src/lib/deficitHold.js), for the screens
 * that list goals. The profile in memory answers the first render; the saved records then decide, read again on focus
 * and whenever the age, height or a weigh-in is saved. A read that fails keeps the last answer.
 */
import { useEffect, useState } from 'react';
import useAppStore from '../store/useAppStore';
import { profileHoldReason, readDeficitHold } from '../lib/deficitHold';
import { pregnancyIn } from '../lib/bodyAnswers';
import { subscribeTargetInputsChanged } from '../lib/targetInputsSignal';

export default function useDeficitHold(navigation) {
  const userId = useAppStore((s) => s.user?.id);
  const userProfile = useAppStore((s) => s.userProfile);
  const [reason, setReason] = useState(() => profileHoldReason(userProfile));
  const pregnancy = useAppStore(pregnancyIn);

  useEffect(() => {
    if (!userId) return undefined;
    let alive = true;
    const read = () => {
      readDeficitHold(userId, { userProfile })
        .then((held) => { if (alive) setReason(held.reason); })
        .catch(() => { /* the last answer stands */ });
    };
    read();
    const unsubscribe = subscribeTargetInputsChanged(read);
    const unfocus = typeof navigation?.addListener === 'function' ? navigation.addListener('focus', read) : null;
    return () => {
      alive = false;
      unsubscribe();
      if (typeof unfocus === 'function') unfocus();
    };
  }, [userId, userProfile, pregnancy, navigation]);

  // An answer just given, or a profile that is not read, holds on this render.
  return pregnancy ? 'pregnancy' : reason;
}
