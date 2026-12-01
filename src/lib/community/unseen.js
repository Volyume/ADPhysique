/**
 * The Community tab's unseen dot (D221, build spec 2.5).
 *
 * One boolean, `community.unseen` in the store, so VolyumeTabBar reads it with
 * a single selector. It is derived from the signed-in person's own `me`
 * payload by the SAME predicate the Today header dot uses (`hasUnseen`, via `unseenCount`: unseen
 * activity, a follow or connection request, or an unread message), published
 * by `useCommunityMe` whenever a load settles. Activity and Conversations
 * already refresh `me` when opened, which republishes and so clears it; the
 * Activity screen also clears it optimistically through the setter below.
 *
 * It never reads the ED flag or the tier: the dot is a presence marker with no
 * weight, food or body content, and the tab itself is tier-blind.
 */
import { unseenCount } from './unseenCount';

/** Set or clear the tab dot. Safe to call from anywhere (no hooks). */
export function setCommunityUnseen(value) {
  try {
    // Lazy require: lib modules avoid a static store import (import cycles).
    require('../../store/useAppStore').default.getState().setCommunityUnseen(!!value);
  } catch (_) { /* best-effort: a dot must never break the screen it is on */ }
}

/**
 * Publish the dot AND the count from a `me` payload (the single derivation:
 * the dot is `unseenCount(me) > 0`, which is exactly `hasUnseen(me)`), so
 * Today's count badge and the dot are one state and clear together.
 */
export function publishCommunityUnseenFromMe(me) {
  try {
    // Lazy require: lib modules avoid a static store import (import cycles).
    require('../../store/useAppStore').default.getState().setCommunityUnseenCount(unseenCount(me));
  } catch (_) { /* best-effort: a dot must never break the screen it is on */ }
}

/** @returns {number} how many new things Community has, for the count badge. */
export function useCommunityUnseenCount() {
  const useAppStore = require('../../store/useAppStore').default;
  return useAppStore((s) => s.community?.count ?? 0);
}

/** @returns {boolean} whether the Community tab should show its dot. */
export function useCommunityUnseen() {
  const useAppStore = require('../../store/useAppStore').default;
  return useAppStore((s) => !!s.community?.unseen);
}
