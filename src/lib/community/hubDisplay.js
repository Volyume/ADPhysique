/**
 * hubDisplay: the small pure rules the redesigned Community screens share
 * (LOC-742 Step 9; review items 32, 34 and 36). No I/O, no store, no theme.
 *
 *  - `countLine` (item 34): "3 trained today · 8 members", but a count of zero
 *    is never shown. "0 trained today · 1 member" advertises inactivity, so a
 *    zero drops out of the line and a line with nothing left to say is null.
 *  - `groupAccessLine` (item 34): the group page's "8 members · open"; a group
 *    with no members shown says only how it is joined.
 *  - `profileIdentity` (item 36): the person's name and handle, each written
 *    once. A person with a name shows the name over "@handle"; one with only a
 *    handle shows "@handle" on its own, never the bare handle and then the
 *    "@handle" again.
 *  - `inboxMarks` (S14): what rides on the Messages and Notifications rows and
 *    on the Groups segment. Nothing at zero.
 *
 * The old screens keep their own wording while the redesign flag is off; each
 * caller picks the old or the new line, so these functions never read the flag.
 */
import { joinSep } from '../displayFormat';

const members = (n) => `${n} ${n === 1 ? 'member' : 'members'}`;

/**
 * @param {number|string|null|undefined} memberCount
 * @param {number|string|null|undefined} trainedTodayCount
 * @returns {string|null}
 */
export function countLine(memberCount, trainedTodayCount) {
  const n = Number(memberCount) || 0;
  const td = Number(trainedTodayCount) || 0;
  const parts = [];
  if (td > 0) parts.push(`${td} trained today`);
  if (n > 0) parts.push(members(n));
  return parts.length ? joinSep(...parts) : null;
}

/**
 * @param {{ memberCount?: number, access?: string }} group
 * @returns {string}
 */
export function groupAccessLine(group) {
  const n = Number(group?.memberCount ?? 0);
  const access = group?.access === 'invite' ? 'invite only' : 'open';
  return n > 0 ? joinSep(members(n), access) : access.charAt(0).toUpperCase() + access.slice(1);
}

/**
 * @param {{ display_name?: string|null, handle?: string|null }} card
 * @returns {{ name: string|null, handle: string }}
 */
export function profileIdentity(card) {
  const handle = String(card?.handle ?? '');
  const name = String(card?.display_name ?? '').trim();
  // A display name that is only the handle again is not a name.
  const named = name && name.toLowerCase() !== handle.toLowerCase() ? name : null;
  return { name: named, handle };
}

/**
 * @param {{ messagesUnread?: number, activityNew?: boolean, groupsUnread?: number }} state
 * @returns {{ messages: number, notifications: boolean, groups: boolean }}
 */
export function inboxMarks({ messagesUnread = 0, activityNew = false, groupsUnread = 0 } = {}) {
  return {
    messages: Number(messagesUnread) > 0 ? Number(messagesUnread) : 0,
    notifications: !!activityNew,
    groups: Number(groupsUnread) > 0,
  };
}
