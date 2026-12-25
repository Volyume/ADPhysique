/**
 * bodyAnswersRead.js: the pregnancy answer (bodyAnswers.js) for a caller with no profile in its hands: a reminder, a report,
 * a safety read. The store's profile answers; when it holds none for this person, the copy saved on this phone is read.
 *
 * 'unknown', which holds, comes only from a read: one that failed or could not be understood, or one the launch has begun
 * and not finished (store `profileReadPending`). A phone with nothing saved and no read under way has no answer: null.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { pregnancyIn, pregnancyOf, PREGNANCY_UNKNOWN } from './bodyAnswers';

export async function readPregnancy(userId) {
  let st = null;
  // eslint-disable-next-line global-require
  try { st = require('../store/useAppStore').default.getState(); } catch (_) { /* the saved copy answers */ }
  const theirs = !!st && st.user?.id === userId;
  if (theirs && st.userProfile) return pregnancyIn(st);
  try {
    const raw = await AsyncStorage.getItem(`@volyume_user_profile_${userId}`);
    if (!raw) return theirs ? pregnancyIn(st) : null;
    const saved = JSON.parse(raw);
    return saved && typeof saved === 'object' && !Array.isArray(saved) ? pregnancyOf(saved) : PREGNANCY_UNKNOWN;
  } catch (_) { return PREGNANCY_UNKNOWN; }
}
