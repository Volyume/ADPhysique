/**
 * Where the lit Community entry lands (founder ruling 22 Dec 2026): straight
 * onto the unread thing, and the root exactly as before when nothing is lit.
 */
jest.mock('../messages', () => ({ listConversations: jest.fn() }));
jest.mock('../profile', () => ({ readCachedMe: jest.fn(), currentUserId: jest.fn(() => 'u1') }));
jest.mock('../../../navigation/navigateCrossTab', () => ({ navigateCrossTab: jest.fn() }));

const { listConversations } = require('../messages');
const { readCachedMe } = require('../profile');
const { navigateCrossTab } = require('../../../navigation/navigateCrossTab');
const { communityDoorTarget, openCommunityDoor } = require('../communityDoor');

const nav = {};
beforeEach(() => { jest.clearAllMocks(); });

test('one unread thread opens the thread', async () => {
  listConversations.mockResolvedValue({ conversations: [{ id: 'c1', unread: 2 }, { id: 'c2', unread: 0 }] });
  await expect(communityDoorTarget({ unseen_messages: 2 }))
    .resolves.toEqual({ screen: 'CommunityConversation', params: { id: 'c1' } });
});

test('more than one unread thread, or a failed read, opens Messages', async () => {
  listConversations.mockResolvedValue({ conversations: [{ id: 'c1', unread: 1 }, { id: 'c2', unread: 1 }] });
  await expect(communityDoorTarget({ unseen_messages: 2 })).resolves.toEqual({ screen: 'CommunityConversations' });
  listConversations.mockRejectedValue(new Error('offline'));
  await expect(communityDoorTarget({ unseen_messages: 1 })).resolves.toEqual({ screen: 'CommunityConversations' });
});

test('no unread message: activity or a request opens Notifications, nothing opens the root', async () => {
  for (const me of [{ unseen_activity: 1 }, { pending_requests: 1 }, { pending_connect_requests: 1 }]) {
    // eslint-disable-next-line no-await-in-loop
    await expect(communityDoorTarget(me)).resolves.toEqual({ screen: 'CommunityActivity' });
  }
  await expect(communityDoorTarget({})).resolves.toEqual({ screen: 'Community' });
  expect(listConversations).not.toHaveBeenCalled();
});

test('unlit: the Community root at once, with nothing read', async () => {
  await openCommunityDoor(nav, false);
  expect(navigateCrossTab).toHaveBeenCalledWith(nav, 'CommunityTab', 'Community');
  expect(readCachedMe).not.toHaveBeenCalled();
});

test('lit: the unread thing, read from the cached me', async () => {
  readCachedMe.mockResolvedValue({ unseen_activity: 1 });
  await openCommunityDoor(nav, true);
  expect(navigateCrossTab).toHaveBeenCalledWith(nav, 'CommunityTab', 'CommunityActivity', undefined);
});
