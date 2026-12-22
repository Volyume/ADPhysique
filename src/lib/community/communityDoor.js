/**
 * Where the Community entry on Today and Coach lands (founder ruling 22 Dec
 * 2026). With nothing unread it opens Community as before. When the entry is
 * lit by something unread it opens straight onto it: the one unread thread,
 * otherwise Messages; with no unread message, Notifications.
 *
 * No new store state and no new entry: the light is the existing
 * `community.unseen` mark, and the target is read from the cached `me`.
 */
import { listConversations } from './messages';
import { readCachedMe, currentUserId } from './profile';
import { navigateCrossTab } from '../../navigation/navigateCrossTab';

/** A tap never waits longer than this on the thread lookup. */
export const THREAD_LOOKUP_MS = 1500;

const above = (v) => Number(v ?? 0) > 0;

async function unreadThreadId() {
  let timer;
  const late = new Promise((resolve) => { timer = setTimeout(() => resolve(null), THREAD_LOOKUP_MS); });
  try {
    const page = await Promise.race([listConversations(), late]);
    const unread = (page?.conversations ?? []).filter((c) => above(c?.unread));
    return unread.length === 1 ? unread[0].id : null;
  } catch (_e) {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** @returns {Promise<{screen: string, params: (object|undefined)}>} */
export async function communityDoorTarget(me) {
  if (above(me?.unseen_messages)) {
    const id = await unreadThreadId();
    return id
      ? { screen: 'CommunityConversation', params: { id } }
      : { screen: 'CommunityConversations' };
  }
  if (above(me?.unseen_activity) || above(me?.pending_requests) || above(me?.pending_connect_requests)) {
    return { screen: 'CommunityActivity' };
  }
  return { screen: 'Community' };
}

let opening = false;

/**
 * Open Community from its entry. `lit` is whether the entry is showing the
 * unread mark; without it the hub opens at once, with nothing read first.
 */
export async function openCommunityDoor(navigation, lit) {
  if (!lit) {
    navigateCrossTab(navigation, 'CommunityTab', 'Community');
    return;
  }
  if (opening) return;
  opening = true;
  try {
    let target = { screen: 'Community' };
    try {
      const uid = currentUserId();
      if (uid) target = await communityDoorTarget(await readCachedMe(uid));
    } catch (_e) { /* the hub is always a safe place to land */ }
    navigateCrossTab(navigation, 'CommunityTab', target.screen, target.params);
  } finally {
    opening = false;
  }
}
