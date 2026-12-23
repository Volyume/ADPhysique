// lead ruling 2026-12-23: text a person reads says "workout", not "session"; the wording pins below follow.
/**
 * What this suite pins (community product audit `docs/community-product-
 * audit-2026-09-07/60-DESIGN-PROGRESS-COMMUNITY.md` section 3; server
 * contract `supabase/migrate_165_community_boards_groups.sql` Part 6-10):
 *
 *  - every wrapper calls the exact RPC name with the exact parameter
 *    names the server function takes, positional args mapped to the
 *    server's own leading-underscore keys;
 *  - `createGroup`/`updateGroup`/`closeGroup`/`acceptGroupInvite` reduce
 *    the group card to the same normalised shape;
 *  - `listMyGroups` drops any row whose group came back falsy rather
 *    than crashing the Hub's chip row;
 *  - `listGroupMembers` reduces to `{card, role, state}` per row and
 *    drops a cardless row;
 *  - `searchGroups` never calls the RPC for a query under 2 characters
 *    (matching `findPeople`'s own floor) and answers `{groups: []}`;
 *  - `loadGroupFeed` reads the RPC's `posts` key (not `rows`) into
 *    `{rows, cursor}`, matching `community_group_feed`'s actual
 *    `jsonb_build_object('posts', ..., 'cursor', ...)` return shape.
 */

jest.mock('../transport', () => {
  class CommunityError extends Error {
    constructor(code) { super(code); this.name = 'CommunityError'; this.code = code; }
  }
  return { callCommunity: jest.fn(async () => ({})), CommunityError };
});
// Founder order 2026-09-22 (item 1, "wire the pushes"): approveGroupRequest
// and inviteToGroup now call notifyCommunityEvent, so it must be mocked
// here too -- the real notify.js reaches for invokeCommunityFunction,
// which the transport mock above does not export.
jest.mock('../notify', () => ({ notifyCommunityEvent: jest.fn() }));

const { callCommunity } = require('../transport');
const { notifyCommunityEvent } = require('../notify');
const {
  createGroup, updateGroup, closeGroup, leaveGroup, joinGroup,
  approveGroupRequest, removeGroupMember, promoteGroupMember,
  inviteToGroup, createGroupInviteLink, acceptGroupInvite, declineGroupInvite,
  listMyGroups, getGroup, listGroupMembers, searchGroups, loadGroupFeed,
  togetherLine, memberGroups,
} = require('../groups');

const CARD = {
  id: 'g1', name: 'Iron Collective', blurb: 'Monday leg day crew', access: 'open',
  created_by: 'u1', member_count: 4, status: 'active', created_at: '2026-09-01T00:00:00Z',
};

beforeEach(() => {
  jest.clearAllMocks();
  callCommunity.mockResolvedValue(CARD);
});

test('createGroup calls community_group_create with _name/_blurb/_access and normalises the card', async () => {
  const out = await createGroup({ name: 'Iron Collective', blurb: 'Monday leg day crew', access: 'open' });
  expect(callCommunity).toHaveBeenCalledWith('community_group_create', {
    _name: 'Iron Collective', _blurb: 'Monday leg day crew', _access: 'open',
  });
  expect(out).toEqual({
    id: 'g1', name: 'Iron Collective', blurb: 'Monday leg day crew', access: 'open',
    createdBy: 'u1', memberCount: 4, status: 'active', createdAt: '2026-09-01T00:00:00Z',
    // Phase 3: only community_group_get ever returns these three; every
    // other RPC this file wraps (this one included) simply omits them,
    // which normaliseGroup reads as null.
    togetherSessionsWeek: null, togetherPlannedWeek: null, sharingMembers: null,
  });
});

test('createGroup sends null for an empty blurb, never an empty string', async () => {
  await createGroup({ name: 'Solo', blurb: '' });
  expect(callCommunity).toHaveBeenCalledWith('community_group_create', {
    _name: 'Solo', _blurb: null, _access: 'open',
  });
});

test('updateGroup calls community_group_update with _group_id/_name/_blurb/_access', async () => {
  await updateGroup('g1', { name: 'New name', blurb: null, access: 'invite' });
  expect(callCommunity).toHaveBeenCalledWith('community_group_update', {
    _group_id: 'g1', _name: 'New name', _blurb: null, _access: 'invite',
  });
});

test('closeGroup calls community_group_close with _group_id', async () => {
  await closeGroup('g1');
  expect(callCommunity).toHaveBeenCalledWith('community_group_close', { _group_id: 'g1' });
});

test('leaveGroup reduces the response to {left}', async () => {
  callCommunity.mockResolvedValueOnce({ left: true });
  const out = await leaveGroup('g1');
  expect(callCommunity).toHaveBeenCalledWith('community_group_leave', { _group_id: 'g1' });
  expect(out).toEqual({ left: true });
});

test('joinGroup reduces the response to {state}', async () => {
  callCommunity.mockResolvedValueOnce({ state: 'requested' });
  const out = await joinGroup('g1');
  expect(callCommunity).toHaveBeenCalledWith('community_group_join', { _group_id: 'g1' });
  expect(out).toEqual({ state: 'requested' });
});

test('approveGroupRequest calls community_group_approve with group and user ids', async () => {
  callCommunity.mockResolvedValueOnce({ approved: true });
  const out = await approveGroupRequest('g1', 'u2');
  expect(callCommunity).toHaveBeenCalledWith('community_group_approve', { _group_id: 'g1', _user_id: 'u2' });
  expect(out).toEqual({ approved: true });
});

test('removeGroupMember calls community_group_remove with group and user ids', async () => {
  callCommunity.mockResolvedValueOnce({ removed: true });
  const out = await removeGroupMember('g1', 'u2');
  expect(callCommunity).toHaveBeenCalledWith('community_group_remove', { _group_id: 'g1', _user_id: 'u2' });
  expect(out).toEqual({ removed: true });
});

test('promoteGroupMember calls community_group_promote with group and user ids', async () => {
  callCommunity.mockResolvedValueOnce({ promoted: true });
  const out = await promoteGroupMember('g1', 'u2');
  expect(callCommunity).toHaveBeenCalledWith('community_group_promote', { _group_id: 'g1', _user_id: 'u2' });
  expect(out).toEqual({ promoted: true });
});

test('inviteToGroup lower-cases and trims the handle', async () => {
  callCommunity.mockResolvedValueOnce({ invited: 'u3' });
  const out = await inviteToGroup('g1', '  Rowan  ');
  expect(callCommunity).toHaveBeenCalledWith('community_group_invite', { _group_id: 'g1', _handle: 'rowan' });
  expect(out).toEqual({ invited: 'u3' });
});

// Founder order 2026-09-22 (item 1, "wire the pushes"; audit A-01/Q5,
// B-01, B-09): approveGroupRequest and inviteToGroup are two of the
// eleven provable actions that never reached notifyCommunityEvent at
// all; group_request/group_accepted/group_invited were also missing
// from COMMUNITY_NOTIFY_KINDS (B-09), so even a wired call would have
// been dropped client-side before this order.
describe('notifying (founder order 2026-09-22, item 1)', () => {
  test('approving notifies group_accepted, target = the requester, ref = the group id', async () => {
    callCommunity.mockResolvedValueOnce({ approved: true });
    await approveGroupRequest('g1', 'u2');
    expect(notifyCommunityEvent).toHaveBeenCalledTimes(1);
    expect(notifyCommunityEvent).toHaveBeenCalledWith('group_accepted', 'u2', 'g1');
  });

  test('an unapproved response never notifies', async () => {
    callCommunity.mockResolvedValueOnce({ approved: false });
    await approveGroupRequest('g1', 'u2');
    expect(notifyCommunityEvent).not.toHaveBeenCalled();
  });

  test('a refused approve never notifies', async () => {
    callCommunity.mockRejectedValueOnce(Object.assign(new Error('not_found'), { code: 'not_found' }));
    await expect(approveGroupRequest('g1', 'u2')).rejects.toMatchObject({ code: 'not_found' });
    expect(notifyCommunityEvent).not.toHaveBeenCalled();
  });

  test('inviting notifies group_invited, target = the invitee id the RPC resolved, ref = the group id', async () => {
    callCommunity.mockResolvedValueOnce({ invited: 'u3' });
    await inviteToGroup('g1', 'rowan');
    expect(notifyCommunityEvent).toHaveBeenCalledTimes(1);
    expect(notifyCommunityEvent).toHaveBeenCalledWith('group_invited', 'u3', 'g1');
  });

  test('no resolved invitee id never notifies', async () => {
    callCommunity.mockResolvedValueOnce({ invited: null });
    await inviteToGroup('g1', 'rowan');
    expect(notifyCommunityEvent).not.toHaveBeenCalled();
  });

  test('a refused invite never notifies', async () => {
    callCommunity.mockRejectedValueOnce(Object.assign(new Error('not_found'), { code: 'not_found' }));
    await expect(inviteToGroup('g1', 'rowan')).rejects.toMatchObject({ code: 'not_found' });
    expect(notifyCommunityEvent).not.toHaveBeenCalled();
  });

  // migrate_177 supplies admin_ids on a 'requested' response (founder
  // order 2026-09-22, item 1, "wire the pushes"): this replaces the
  // former STOP, which was pinned so a casual "just add the notify call"
  // could never slip past review without also answering the admin-list
  // gap. That gap is now closed server-side.
  test('joinGroup requested: notifies group_request once per admin id, target = admin, ref = the group id', async () => {
    callCommunity.mockResolvedValueOnce({ state: 'requested', admin_ids: ['a1', 'a2'] });
    const out = await joinGroup('g1');
    expect(out).toEqual({ state: 'requested' });
    expect(notifyCommunityEvent).toHaveBeenCalledTimes(2);
    expect(notifyCommunityEvent).toHaveBeenNthCalledWith(1, 'group_request', 'a1', 'g1');
    expect(notifyCommunityEvent).toHaveBeenNthCalledWith(2, 'group_request', 'a2', 'g1');
  });

  test('joinGroup member (open group): never notifies, even if admin_ids were somehow present', async () => {
    callCommunity.mockResolvedValueOnce({ state: 'member', admin_ids: ['a1'] });
    const out = await joinGroup('g1');
    expect(out).toEqual({ state: 'member' });
    expect(notifyCommunityEvent).not.toHaveBeenCalled();
  });

  test('joinGroup requested: an older server with no admin_ids notifies nothing', async () => {
    callCommunity.mockResolvedValueOnce({ state: 'requested' });
    await joinGroup('g1');
    expect(notifyCommunityEvent).not.toHaveBeenCalled();
  });

  test('joinGroup requested: an empty admin_ids array notifies nothing', async () => {
    callCommunity.mockResolvedValueOnce({ state: 'requested', admin_ids: [] });
    await joinGroup('g1');
    expect(notifyCommunityEvent).not.toHaveBeenCalled();
  });

  test('a refused join never notifies', async () => {
    callCommunity.mockRejectedValueOnce(Object.assign(new Error('group_closed'), { code: 'group_closed' }));
    await expect(joinGroup('g1')).rejects.toMatchObject({ code: 'group_closed' });
    expect(notifyCommunityEvent).not.toHaveBeenCalled();
  });
});

test('createGroupInviteLink reduces to {token, expiresAt}', async () => {
  callCommunity.mockResolvedValueOnce({ token: 'tok1', expires_at: '2026-09-21T00:00:00Z' });
  const out = await createGroupInviteLink('g1');
  expect(callCommunity).toHaveBeenCalledWith('community_group_invite_link', { _group_id: 'g1' });
  expect(out).toEqual({ token: 'tok1', expiresAt: '2026-09-21T00:00:00Z' });
});

test('acceptGroupInvite sends both token and group_id through, either may be null', async () => {
  await acceptGroupInvite({ token: 'tok1' });
  expect(callCommunity).toHaveBeenCalledWith('community_group_accept_invite', {
    _token: 'tok1', _group_id: null,
  });
  await acceptGroupInvite({ groupId: 'g1' });
  expect(callCommunity).toHaveBeenCalledWith('community_group_accept_invite', {
    _token: null, _group_id: 'g1',
  });
});

test('listMyGroups maps {group, role, state} rows and drops one with no group', async () => {
  callCommunity.mockResolvedValueOnce({
    groups: [
      { group: CARD, role: 'admin', state: 'member' },
      { group: null, role: 'member', state: 'member' },
    ],
  });
  const out = await listMyGroups();
  expect(callCommunity).toHaveBeenCalledWith('community_group_list_mine', {});
  expect(out).toHaveLength(1);
  expect(out[0]).toEqual({
    group: expect.objectContaining({ id: 'g1' }), role: 'admin', state: 'member', unread: 0, activeChallengeId: null, activeChallenge: null,
  });
});

test('listMyGroups answers an empty array when the server sends nothing', async () => {
  callCommunity.mockResolvedValueOnce({});
  const out = await listMyGroups();
  expect(out).toEqual([]);
});

// D254: only a member can post to a group.
test('memberGroups keeps member rows only', () => {
  const rows = [{ state: 'member' }, { state: 'invited' }, { state: 'requested' }, { state: null }];
  expect(memberGroups(rows)).toEqual([{ state: 'member' }]);
  expect(memberGroups(undefined)).toEqual([]);
});

test('getGroup carries myRole/myState alongside the card, null for null', async () => {
  callCommunity.mockResolvedValueOnce({ ...CARD, my_role: null, my_state: null });
  const out = await getGroup('g1');
  expect(callCommunity).toHaveBeenCalledWith('community_group_get', { _group_id: 'g1' });
  expect(out.myRole).toBeNull();
  expect(out.myState).toBeNull();
  expect(out.id).toBe('g1');
});

test('getGroup answers null when the server sends no id', async () => {
  callCommunity.mockResolvedValueOnce({});
  expect(await getGroup('g1')).toBeNull();
});

test('listGroupMembers reduces to {card, role, state} rows and drops a cardless one', async () => {
  callCommunity.mockResolvedValueOnce({
    members: [
      { card: { user_id: 'u2', handle: 'rowan' }, role: 'admin', state: 'member' },
      { card: null, role: 'member', state: 'requested' },
    ],
    cursor: 'next',
  });
  const out = await listGroupMembers('g1', { cursor: 'c0', limit: 10 });
  expect(callCommunity).toHaveBeenCalledWith('community_group_members', {
    _group_id: 'g1', _cursor: 'c0', _limit: 10,
  });
  expect(out.members).toHaveLength(1);
  expect(out.members[0]).toEqual({ card: { user_id: 'u2', handle: 'rowan' }, role: 'admin', state: 'member' });
  expect(out.cursor).toBe('next');
});

test('searchGroups never calls the RPC below 2 characters', async () => {
  const out = await searchGroups('a');
  expect(callCommunity).not.toHaveBeenCalled();
  expect(out).toEqual({ groups: [] });
});

test('searchGroups calls community_group_search with _q/_limit and normalises rows', async () => {
  callCommunity.mockResolvedValueOnce({ groups: [CARD] });
  const out = await searchGroups('  iron  ', { limit: 10 });
  expect(callCommunity).toHaveBeenCalledWith('community_group_search', { _q: 'iron', _limit: 10 });
  expect(out.groups).toHaveLength(1);
  expect(out.groups[0].id).toBe('g1');
});

test('loadGroupFeed reads the RPC posts key into {rows, cursor}', async () => {
  callCommunity.mockResolvedValueOnce({
    posts: [{ post: { id: 'p1' }, author: { user_id: 'u2' }, my_reaction: true }],
    cursor: 'next',
  });
  const out = await loadGroupFeed('g1', { cursor: 'c0', limit: 10 });
  expect(callCommunity).toHaveBeenCalledWith('community_group_feed', {
    _group_id: 'g1', _cursor: 'c0', _limit: 10,
  });
  expect(out.rows).toEqual([{ post: { id: 'p1' }, author: { user_id: 'u2' }, myReaction: true }]);
  expect(out.cursor).toBe('next');
});

test('loadGroupFeed drops a row with no post', async () => {
  callCommunity.mockResolvedValueOnce({ posts: [{ post: null }, { post: { id: 'p2' } }] });
  const out = await loadGroupFeed('g1');
  expect(out.rows).toHaveLength(1);
  expect(out.rows[0].post.id).toBe('p2');
});

// ─── Phase 3 ("Together this week": `22-MIGRATION-170A-CONTRACT.md`
// Part B, `community_group_get`) ────────────────────────────────────────
describe('getGroup: Together this week fields', () => {
  test('a member sees the three computed figures', async () => {
    callCommunity.mockResolvedValueOnce({
      ...CARD, my_role: 'member', my_state: 'member',
      together_sessions_week: 11, together_planned_week: 16, sharing_members: 6,
    });
    const out = await getGroup('g1');
    expect(out.togetherSessionsWeek).toBe(11);
    expect(out.togetherPlannedWeek).toBe(16);
    expect(out.sharingMembers).toBe(6);
  });

  test('a genuine zero is kept as 0, never confused with "absent"', async () => {
    callCommunity.mockResolvedValueOnce({
      ...CARD, together_sessions_week: 0, together_planned_week: 0, sharing_members: 0,
    });
    const out = await getGroup('g1');
    expect(out.togetherSessionsWeek).toBe(0);
    expect(out.togetherPlannedWeek).toBe(0);
    expect(out.sharingMembers).toBe(0);
  });

  test('a non-member of an invite-only group (the fields simply absent) answers null, not 0', async () => {
    callCommunity.mockResolvedValueOnce({ id: 'g1', name: 'Iron Collective', access: 'invite' });
    const out = await getGroup('g1');
    expect(out.togetherSessionsWeek).toBeNull();
    expect(out.togetherPlannedWeek).toBeNull();
    expect(out.sharingMembers).toBeNull();
  });
});

describe('togetherLine', () => {
  test('null when any of the three fields is missing (a non-member)', () => {
    expect(togetherLine({ togetherSessionsWeek: 11, togetherPlannedWeek: 16, sharingMembers: null })).toBeNull();
    expect(togetherLine({})).toBeNull();
  });

  test('nothing shared, or nothing trained, writes no line', () => {
    expect(togetherLine({
      togetherSessionsWeek: 0, togetherPlannedWeek: 0, sharingMembers: 0, memberCount: 8,
    })).toBeNull();
    expect(togetherLine({
      togetherSessionsWeek: 0, togetherPlannedWeek: 16, sharingMembers: 6, memberCount: 8,
    })).toBeNull();
  });

  test('the planned figure when at least one sharer has a plan', () => {
    expect(togetherLine({
      togetherSessionsWeek: 11, togetherPlannedWeek: 16, sharingMembers: 6, memberCount: 8,
    })).toBe('Together: 11 of 16 planned workouts this week · 6 of 8 sharing');
  });

  test('the planned figure is OMITTED, never "0 of 0", when nobody who shares has a plan', () => {
    expect(togetherLine({
      togetherSessionsWeek: 11, togetherPlannedWeek: 0, sharingMembers: 6, memberCount: 8,
    })).toBe('Together: 11 workouts this week · 6 of 8 sharing');
  });

  test('singular session/plan wording', () => {
    expect(togetherLine({
      togetherSessionsWeek: 1, togetherPlannedWeek: 1, sharingMembers: 1, memberCount: 2,
    })).toBe('Together: 1 of 1 planned workout this week · 1 of 2 sharing');
    expect(togetherLine({
      togetherSessionsWeek: 1, togetherPlannedWeek: 0, sharingMembers: 1, memberCount: 2,
    })).toBe('Together: 1 workout this week · 1 of 2 sharing');
  });
});

test('listMyGroups carries the chat unread count from the server (migrate_191)', async () => {
  callCommunity.mockResolvedValueOnce({
    groups: [{ group: CARD, role: 'member', state: 'member', unread: 3 }],
  });
  expect((await listMyGroups())[0].unread).toBe(3);
});

test('getGroup reduces training_now and reads a withheld one as null (migrate_191)', async () => {
  callCommunity.mockResolvedValueOnce({ ...CARD, my_role: 'member', my_state: 'member', training_now: { count: 2, names: ['A', 'B'] } });
  expect((await getGroup('g1')).trainingNow).toEqual({ count: 2, names: ['A', 'B'], trainedToday: null });
  callCommunity.mockResolvedValueOnce({ ...CARD, my_role: 'member', my_state: 'member', training_now: null });
  expect((await getGroup('g1')).trainingNow).toBeNull();
});

test('declineGroupInvite calls community_group_decline_invite with _group_id', async () => {
  callCommunity.mockResolvedValueOnce({ declined: true });
  expect(await declineGroupInvite('g1')).toEqual({ declined: true });
  expect(callCommunity).toHaveBeenCalledWith('community_group_decline_invite', { _group_id: 'g1' });
});

test('listMyGroups and getGroup read the server active_challenge (round 3R, S1)', async () => {
  const ac = { id: 'c1', name: 'October', starts_on: '2026-10-01', ends_on: '2026-10-28', target_sessions: 12 };
  callCommunity.mockResolvedValueOnce({ groups: [{ group: CARD, role: 'member', state: 'member', unread: 0, active_challenge: ac }] });
  const rows = await listMyGroups();
  expect(rows[0].activeChallengeId).toBe('c1');
  expect(rows[0].activeChallenge).toEqual({ id: 'c1', name: 'October', startsOn: '2026-10-01', endsOn: '2026-10-28', targetSessions: 12 });
  callCommunity.mockResolvedValueOnce({ ...CARD, my_role: 'member', my_state: 'member', active_challenge: ac });
  expect((await getGroup('g1')).activeChallengeId).toBe('c1');
  callCommunity.mockResolvedValueOnce({ ...CARD, my_role: null, my_state: null, active_challenge: null });
  expect((await getGroup('g1')).activeChallenge).toBeNull();
});
