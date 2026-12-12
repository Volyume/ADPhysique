/**
 * The Community hub's remembered segment (build spec 2.3), and the one way to reset it.
 *
 * LOC-1024 (F-342): a Community notification tap must land the person on Feed, not on whichever segment the device
 * last remembered. The tap is handled in ONE place (RootNavigator's onTap), and most Community notifications open a
 * screen pushed OVER the hub (a post, a group, a chat), so the hub underneath never receives a route param. The reset
 * therefore lives here: it writes Feed to the device and tells a hub that is already mounted, so going back from the
 * notification's screen shows Feed too.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

export const HUB_SEGMENT_KEY = 'community.hub.segment';

const listeners = new Set();

/** A mounted hub subscribes to be told when the remembered segment was reset. Returns the unsubscribe. */
export function subscribeHubSegmentReset(listener) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

/** Reset the remembered segment to Feed. Best effort: a failed write still resets a hub that is on screen. */
export async function resetHubSegmentToFeed() {
  try {
    await AsyncStorage.setItem(HUB_SEGMENT_KEY, 'feed');
  } catch (_) { /* a remembered tab is a convenience: Feed it is */ }
  for (const listener of [...listeners]) {
    try { listener('feed'); } catch (_) { /* one listener must not stop the others */ }
  }
}
