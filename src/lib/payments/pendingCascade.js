/**
 * What is left of the old trial-grant retry queue. The app is completely
 * free: nothing queues or retries a grant any more. Two pieces are still
 * live: isNetworkShapedError (syncQueue uses it so an offline failure never
 * spends the retry budget) and clearPendingCascade (freeConversion drops a
 * flag an older build may have left on the phone).
 */

import AsyncStorage from '@react-native-async-storage/async-storage';

const PENDING_KEY_PFX = '@volyume_pending_cascade_';

// Connection-shaped failures, the same family authErrorCopy names (E-5).
const NETWORK_RE = /network request failed|network error|networkerror|failed to fetch|fetch failed|timed? ?out|offline|no internet|econnreset|econnrefused|econnaborted|enotfound|etimedout|unable to (connect|resolve)|connection (was |is )?(failed|refused|error|lost|unavailable)/i;

export function isNetworkShapedError(error) {
  const raw = String((error && typeof error === 'object' ? error.message : error) || '');
  return NETWORK_RE.test(raw);
}

export async function clearPendingCascade(userId) {
  if (!userId) return;
  try { await AsyncStorage.removeItem(PENDING_KEY_PFX + userId); } catch (_) {}
}
