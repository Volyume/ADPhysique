/**
 * Piece 2b, lane "community" (LOC-767): Community drawn in the stage 2 kit.
 * Community sits on the root stack above the tabs (the owner's five tabs keep
 * it off the bar), so no frame carries a tab bar and every route is registered
 * under `full` with the production route name. Every string and figure is the
 * current screen's own (./community/data.js names each source); privacy and
 * safety copy is drawn exactly as today's code and renders state it.
 */
import Hub from './community/Hub';
import { Join, Rules, Privacy, TrainingProfile, EditProfile } from './community/Setup';
import { Profile, Search, FindPeople, PeopleList, Followers, Connections } from './community/People';
import { Activity, Conversations, Conversation, GroupChat } from './community/Messages';
import { Compose, Post } from './community/Posts';
import { GroupCreate, Group, GroupMembers } from './community/Groups';
import { Dimension, Board, GymAdd } from './community/Places';
import Moderation from './community/Moderation';
import { ChallengeJoin, Challenge } from './community/Challenge';

const frame = (id, title, covers, states, source, route, Component, params, more = {}) => ({
  id, title, covers, states, source, route, Component, params, tab: null, ...more,
});
const G = ['G'];

export const frames = [
  frame('community-hub-feed', 'Community hub, Feed: Feed / People / Groups / You switch, the gym challenge row, the scope row, the share well, then the Messages and Notifications rows', ['F1'], ['feed'], 'CommunityHubScreen-feed', 'Community', Hub, { segment: 'feed' }, { flags: G }),
  frame('community-hub-people', 'Community hub, People: Find people and Set your gym', ['F1'], ['people'], 'CommunityHubScreen-people', 'Community', Hub, { segment: 'people' }, { flags: G }),
  frame('community-hub-groups', 'Community hub, Groups: Train with others, the dark New group button, Browse open groups, then the Messages and Notifications rows', ['F1'], ['groups'], 'CommunityHubScreen-groups', 'Community', Hub, { segment: 'groups' }, { flags: G }),
  frame('community-hub-you', 'Community hub, You: My profile, Followers and connections, Privacy and sharing, Training profile, Community rules', ['F1'], ['you'], 'CommunityHubScreen-you', 'Community', Hub, { segment: 'you' }, { flags: G }),
  frame('community-hub-new-count', 'Community hub with something new: a count on the Messages row, a dot on the Notifications row and on Groups (S14, nothing at zero)', ['F1'], ['new-count'], 'CommunityHubScreen-feed', 'Community', Hub, { segment: 'feed', newCount: true, groups: true }, { flags: G }),
  frame('community-hub-empty', 'Community hub before joining: the hero, the privacy receipt and an Everyone feed with nothing posted', ['F1'], ['empty'], 'CommunityHubScreen-feed', 'Community', Hub, { segment: 'feed', joined: false, scope: 'everyone' }, { flags: G }),
  frame('community-presence', 'Community hub with the presence line: "2 people you follow trained today"', ['F10'], ['default'], 'CommunityHubScreen-feed', 'Community', Hub, { segment: 'feed', presence: true }, { flags: G }),
];

frames.push(
  frame('community-join', 'Join Community: privacy receipt, About you, Avatar, gym, disciplines, who can follow, training profile sharing defaults, Four rules, Create profile', ['F2'], ['default'], 'CommunityJoinScreen', 'CommunityJoin', Join, {}, { flags: G }),
  frame('community-rules', 'Community rules: the six rules, what stays private, reporting and blocking, what moderators can do, contact', ['F2'], ['default'], 'CommunityRulesScreen', 'CommunityRules', Rules, {}, { flags: G, sampleFree: true }),
  frame('community-privacy', 'Community privacy and sharing: who can follow, who can connect, gym and place, what is shared of your sessions, blocked and muted', ['F2'], ['default'], 'CommunityPrivacyScreen', 'CommunityPrivacy', Privacy, {}, { flags: G }),
  frame('community-training-profile', 'Training profile: the bands you choose to share, Recalculate, Open to training together', ['F2'], ['default'], 'CommunityTrainingProfileScreen', 'CommunityTrainingProfile', TrainingProfile, {}, { flags: G }),
  frame('community-edit-profile', 'Edit profile: avatar, about you, goal, where you train, place, gyms, disciplines, who can follow, Save, Leave Community', ['F2'], ['default'], 'CommunityEditProfileScreen', 'CommunityEditProfile', EditProfile, {}, { flags: G }),
);

frames.push(
  frame('community-profile', "Another person's profile (not followed): avatar, handle, Follow, Connect, Activity and the line that says to follow to see their posts", ['F3'], ['default'], 'CommunityProfileScreen', 'CommunityProfile', Profile, {}, { flags: G }),
  frame('community-profile-me', 'Your own profile: Edit profile and Share link in place of Follow and Connect', ['F3'], ['default'], 'CommunityProfileScreen', 'CommunityProfile', Profile, { me: true }, { flags: G }),
  frame('community-search', 'Search, People: the field, the People and Groups choice and the prompt', ['F3'], ['default'], 'CommunitySearchScreen', 'CommunitySearch', Search, {}, { flags: G }),
  frame('community-search-groups', 'Search, Groups (from Browse open groups): the same page in Groups mode', ['F3', 'F6'], ['default'], 'CommunitySearchScreen', 'CommunitySearch', Search, { mode: 'groups' }, { flags: G }),
  frame('community-find-people', 'Find people: the five doors, People you might know and the follow and connect hint', ['F3'], ['default'], 'CommunityFindPeopleScreen', 'CommunityFindPeople', FindPeople, {}, { flags: G }),
  frame('community-people-list', 'People like you: the list with its empty state and the Share your profile link action', ['F3'], ['default'], 'CommunityPeopleListScreen', 'CommunityPeopleList', PeopleList, {}, { flags: G }),
  frame('community-followers', 'Followers: nobody yet', ['F3'], ['default'], 'CommunityFollowersScreen', 'CommunityFollowers', Followers, {}, { flags: G }),
  frame('community-connections', 'Connections: nobody yet', ['F3'], ['default'], 'CommunityConnectionsScreen', 'CommunityConnections', Connections, {}, { flags: G }),
  frame('community-activity', 'Notifications: quiet for now, with Find people', ['F4'], ['default'], 'CommunityActivityScreen', 'CommunityActivity', Activity, {}, { flags: G }),
  frame('community-conversations', 'Messages: no messages yet, and why (connections only)', ['F4'], ['default'], 'CommunityConversationsScreen', 'CommunityConversations', Conversations, {}, { flags: G }),
  frame('community-conversation', 'A conversation: the empty thread, Suggest a session and the message field', ['F4'], ['default'], 'CommunityConversationScreen', 'CommunityConversation', Conversation, {}, { flags: G, pinned: true }),
  frame('community-compose', 'Post to Community: preview of your session, caption, who can see it (Followers by default), the privacy receipt, Post', ['F5'], ['default'], 'CommunityComposeScreen', 'CommunityCompose', Compose, {}, { flags: G }),
  frame('community-post', 'A post and its thread: the session, Respect, Comments (none yet) and the comment field', ['F5'], ['default'], 'CommunityPostScreen', 'CommunityPost', Post, {}, { flags: G, pinned: true }),
  frame('community-group-create', 'New group: name, about, who can join (Open or Invite only), Create', ['F6'], ['default'], 'CommunityGroupCreateScreen', 'CommunityGroupCreate', GroupCreate, {}, { flags: G }),
  frame('community-group', 'A group you run: Chat, Start a challenge, Members, Invite people, Activity', ['F6'], ['default'], 'CommunityGroupScreen', 'CommunityGroup', Group, {}, { flags: G }),
  frame('community-group-members', 'Group members: you as Admin', ['F6'], ['default'], 'CommunityGroupMembersScreen', 'CommunityGroupMembers', GroupMembers, {}, { flags: G }),
  frame('community-group-chat', 'Group chat: no messages yet, and the field to write to the group', ['F6'], ['default'], 'CommunityGroupChatScreen', 'CommunityGroupChat', GroupChat, {}, { flags: G, pinned: true }),
  frame('community-hub-groups-mine', 'Community hub, Groups, with a group of yours in My groups', ['F1', 'F6'], ['groups'], 'CommunityHubScreen-groups', 'Community', Hub, { segment: 'groups', groups: true }, { flags: G }),
  frame('community-dimension', 'A gym page: People (nobody yet) and the board entry; no lifter count while it is zero', ['F7'], ['default'], 'CommunityDimensionScreen', 'CommunityDimension', Dimension, {}, { flags: G }),
  frame('community-dimension-calm', 'A physique-division page under calm mode or an open ED flag: the Beat signpost and one calm line, nothing else', ['F7'], ['calm', 'flag'], 'CommunityDimensionScreen', 'CommunityDimension', Dimension, { state: 'calm' }, { flags: ['S', 'G'] }),
  frame('community-board', 'Consistency board: My gym, Following, Everyone, This week and This month, nobody sharing yet', ['F7'], ['default'], 'CommunityBoardScreen', 'CommunityBoard', Board, {}, { flags: G }),
  frame('community-gym-add', 'Add your gym: the form and what happens after it is added', ['F7'], ['default'], 'CommunityGymAddScreen', 'CommunityGymAdd', GymAdd, {}, { flags: G }),
  frame('community-moderation', 'Moderation queue as a person who is not a moderator sees it', ['F8'], ['default'], 'CommunityModerationScreen', 'CommunityModeration', Moderation, {}, { flags: ['S', 'G'], sampleFree: true }),
  frame('community-moderation-queue', "Moderation queue for a moderator: Open, Actioned (audit log) and Gyms, each with the screen's own empty copy", ['F8'], ['default'], 'CommunityModerationScreen', 'CommunityModeration', Moderation, { state: 'queue' }, { flags: ['S', 'G'], sampleFree: true }),
  frame('community-challenge-join', 'Gym challenge, join: how you score, how you appear on the board, age confirmation, consent text, Join the challenge', ['F9'], ['default'], 'ChallengeJoinScreen', 'ChallengeJoin', ChallengeJoin, {}, { flags: G }),
  frame('community-challenge-join-calm', 'Gym challenge, join, under calm mode or an open ED flag: the scoring table leaves out food logging and weigh-in', ['F9'], ['calm', 'flag'], 'ChallengeJoinScreen', 'ChallengeJoin', ChallengeJoin, { state: 'calm' }, { flags: ['S', 'G'] }),
  frame('community-challenge', 'Gym challenge, your score: 64 of 100, the draws, your points, With coaching, the Top 8 board', ['F9'], ['default'], 'ChallengeScreen', 'Challenge', Challenge, {}, { flags: G }),
  frame('community-challenge-calm', 'Gym challenge, your score, under calm mode or an open ED flag: check-in only under With coaching, no board', ['F9'], ['calm', 'flag'], 'ChallengeScreen', 'Challenge', Challenge, { state: 'calm' }, { flags: ['S', 'G'] }),
);

export const routes = {
  tabs: {},
  stack: {},
  full: {
    Community: Hub,
    CommunityJoin: Join, ChallengeJoin, Challenge, CommunityEditProfile: EditProfile, CommunityProfile: Profile, CommunitySearch: Search,
    CommunityActivity: Activity, CommunityDimension: Dimension, CommunityBoard: Board, CommunityGroup: Group, CommunityGroupCreate: GroupCreate,
    CommunityGroupMembers: GroupMembers, CommunityRules: Rules, CommunityPrivacy: Privacy, CommunityModeration: Moderation,
    CommunityCompose: Compose, CommunityPost: Post, CommunityGymAdd: GymAdd, CommunityFindPeople: FindPeople, CommunityPeopleList: PeopleList,
    CommunityTrainingProfile: TrainingProfile, CommunityConversations: Conversations, CommunityConversation: Conversation,
    CommunityGroupChat: GroupChat, CommunityFollowers: Followers, CommunityConnections: Connections,
  },
};

export const journeys = [
  {
    id: 'community-navigation',
    title: 'Community navigation',
    steps: [
      { frame: 'coach-home-default', caption: 'Community opens from the Community row on Coach (and from the people icon on Today). Tap the row.', tap: { label: 'Community' } },
      { frame: 'community-hub-feed', caption: 'The Community hub opens on Feed. The Feed, People, Groups and You switch sits under the title. Tap People.', tap: { label: 'People', local: true } },
      { frame: 'community-hub-people', caption: 'People: Find people and Set your gym. Tap Find people.', tap: { label: 'Find people' } },
      { frame: 'community-find-people', caption: 'Find people lists the doors and, under People you might know, a person. Tap them.', tap: { label: '@iron_mara' } },
      { frame: 'community-profile', caption: "A person's profile: Follow and Connect, and what they share once you follow. Back returns to the hub.", tap: { label: 'Back' } },
      { frame: 'community-hub-groups-mine', caption: 'Back on the hub, on Groups: My groups lists your group. Tap it.', tap: { label: 'Leeds lifters' } },
      { frame: 'community-group', caption: 'The group page: Chat first, then Members. Tap Open chat.', tap: { label: 'Open chat' } },
      { frame: 'community-group-chat', caption: 'The group chat, with the field to write to the group.' },
    ],
  },
];
