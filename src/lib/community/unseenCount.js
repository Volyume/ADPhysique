/**
 * unseenCount: how many new Community things the signed-in person has, for
 * the count badge on Today's Community icon (LOC-742 Step 4, suggestion S14:
 * a count only when there is something new, nothing at zero).
 *
 * It is the SAME four facts `hasUnseen` (profile.js) tests for the tab dot:
 * unseen activity, follow requests, connection requests and unread messages,
 * read from the cached `me` payload. `hasUnseen(me)` is true exactly when this
 * is above zero, so the badge and the dot can never disagree. Pure; reads no
 * weight, food or body data and never consults the ED flag or the tier.
 *
 * @param {object|null|undefined} me the cached Community `me` payload
 * @returns {number}
 */
export function unseenCount(me) {
  const n = (v) => {
    const x = Number(v ?? 0);
    return Number.isFinite(x) && x > 0 ? Math.floor(x) : 0;
  };
  return n(me?.unseen_activity) + n(me?.pending_requests)
    + n(me?.pending_connect_requests) + n(me?.unseen_messages);
}

export default unseenCount;
