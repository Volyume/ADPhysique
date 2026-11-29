/**
 * Sample copy and figures for the Community lane (LOC-767). Nothing here is
 * computed or invented: each block is the current app's own text, copied word
 * for word, with its source named. The seeded persona "Alex" (@alexlifts) and
 * the paper-render harness's own Community mocks (scripts/paper-render:
 * screenPlan.js params, paper-render.test.js challenge mock) are the only
 * people, places and groups. Privacy and safety copy is drawn exactly as
 * today's screens state it; no default is changed. Since LOC-768 round 2 (item 1) the persona,
 * its session and the challenge dates are read from the one sample world (`../../sampleWorld.js`).
 */
import * as W from '../../sampleWorld';
import { joinSep } from '../../kit/format';

// ---------------------------------------------------------------------------
// People, places, groups. Handles: the harness's challenge board mock
// (paper-render.test.js) and screenPlan.js (CommunityProfileScreen handle
// 'iron_mara', CommunityGroupScreen 'Leeds lifters', gym 'Ironworks Gym, Leeds').
// The persona: seedPersona.js seedClientState (handle alexlifts, display_name
// Alex, following_count 2, follower_count 1).
// ---------------------------------------------------------------------------
export const ME = { handle: W.PERSON.handle, name: W.PERSON.name };
export const OTHER = { handle: 'iron_mara' };
export const GYM = 'Ironworks Gym, Leeds';
export const GROUP = 'Leeds lifters';

// ---------------------------------------------------------------------------
// Hub (CommunityHubScreen.js and the 053-CommunityHubScreen-* renders)
// ---------------------------------------------------------------------------
export const HUB = {
  title: 'Community',
  segments: ['Feed', 'People', 'Groups', 'You'],
  challengeHeader: 'Challenge',
  // Render text: "Summer Strength Challenge / Your score: 64 of 100 · 40 days left".
  challengeTitle: 'Summer Strength Challenge',
  challengeLine: joinSep('Your score: 64 of 100', `${W.CHALLENGE.daysLeft} days left`),
  scope: 'Following',
  scopeEveryone: 'Everyone',
  sort: 'Newest first',
  well: 'Share something from your training',
  // Not joined (CommunityHubScreen hero band, JoinToInteractRow).
  heroTitle: 'See what people are training',
  heroBody: 'See who is training around you, keep up with friends, give respect.',
  joinCta: 'Join Community',
  browseFirst: 'Browse first',
  notJoined: 'Not joined yet',
  joinToInteract: 'Create your Community profile to react and comment',
  feedEmptyFollowing: 'Follow a few people to fill this feed',
  feedEmptyFollowingAction: 'Find people',
  feedEmptyEveryone: 'Nothing posted yet. Yours could be first.',
  feedEmptyEveryoneAction: 'Write a post',
  peopleFind: 'Find people',
  peopleFindSub: 'People who train like you, at your gym, near you or in your discipline',
  peopleGymHeader: 'Your gym',
  peopleSetGym: 'Set your gym',
  peopleSetGymSub: 'See who trains there',
  groupsHeader: 'My groups',
  // The approved empty Groups state (Approved-Community.png): this heading over the purpose line, then the dark New group button.
  groupsTrain: 'Train with others',
  // The approved Community screen's two labelled rows (Messages and Notifications). Notifications opens the Activity screen,
  // titled the same (ACTIVITY.title), so the row and the screen carry one name.
  messagesRow: 'Messages',
  notificationsRow: 'Notifications',
  // GROUP_PURPOSE_LINE
  groupsPurpose: "Make a group with friends to see each other's training weeks.",
  groupNew: 'New group',
  groupNewSub: "Train together and see each other's weeks",
  groupBrowse: 'Browse open groups',
  groupBrowseSub: 'Find a group to join',
  youProfile: 'My profile',
  youRows: ['Followers and connections', 'Privacy and sharing', 'Training profile', 'Community rules'],
};

// Messages and Notifications are labelled rows, not header icons (LOC-768 round 2, item 32). S14: a count on Messages and a
// dot on Notifications and on Groups when something is new, nothing at zero. The count in the new-count frame is the
// approved kit number (KitGallery CountBadge count 3), the persona's `SOCIAL.unread`.
export const GLYPHS = {
  activity: 'Notifications',
  activityNew: 'Notifications, new activity',
  messages: 'Messages',
  messagesNew: (n) => `Messages, ${n} unread`,
  unread: W.SOCIAL.unread,
};

// Today's "people you follow trained today" row (homeFriendsRow.js
// friendsTrainedTodayLine). N = 2: the persona follows two people.
export const PRESENCE = { line: `${W.SOCIAL.trainedToday} people you follow trained today` };

// ---------------------------------------------------------------------------
// Privacy receipt (components/community/PrivacyReceipt.js)
// ---------------------------------------------------------------------------
export const RECEIPT = {
  line: 'Nothing about your body, food or coaching is ever shared.',
  open: 'What is shared',
  shownTitle: 'Others can see',
  shown: [
    'Your username and name',
    'Styles, goal, gym and area you type',
    'Your sessions, shared with everyone on Community unless you change it',
    'Posts you write',
    'Training profile: only the bands you choose',
  ],
  neverTitle: 'Never shared',
  never: [
    'Bodyweight or body data',
    'Food and nutrition',
    'Progress Scan and photos',
    'Injuries, coaching, check-ins',
    'Where you are now, or exact times',
  ],
};

// Disciplines (the Join and Edit profile renders), in the screen's order.
export const DISCIPLINES = [
  'Bodybuilding', "Men's physique", 'Classic physique', "Women's physique", 'Figure', 'Bikini', 'Wellness',
  'Powerlifting', 'Olympic weightlifting', 'Strongman and strongwoman', 'CrossFit and functional fitness',
  'Calisthenics', 'Hybrid (lifting and endurance)', 'Sport strength and conditioning', 'General strength and fitness',
];

// profileAvatarPresets.js labels; the Join render selects the first.
export const AVATARS = ['Strength', 'Physique', 'Consistency', 'Progress', 'Power', 'Conditioning'];

// ---------------------------------------------------------------------------
// Join (CommunityJoinScreen.js, 054 render). Sharing defaults exactly as the
// render shows them: sessions, lifts and experience on; days, time, age and
// consistency off; "Share what I did" on, audience Everyone (the stored
// default the screen reads, readShareSettings).
// ---------------------------------------------------------------------------
export const JOIN = {
  title: 'Join Community',
  aboutHeader: 'About you',
  username: 'Username',
  usernameHint: 'Use 3 to 20 letters, numbers or underscores.',
  name: 'Name',
  avatar: 'Avatar',
  whereHeader: 'Where do you train?',
  whereBody: 'Choose your main gym so you can find people who train there and discover relevant local connections.',
  useLocation: 'Use my location',
  gymField: 'Gym, town or postcode',
  notNow: 'Not now',
  trainForHeader: 'What do you train for?',
  trainForBody: 'Optional. Helps people like you find you.',
  followHeader: 'Who can follow you',
  followOptions: ['Anyone', 'People I approve'],
  followAnyone: 'Anyone signed in can follow you and see what you post.',
  tpHeader: 'Your training profile',
  tpBody: 'Worked out on your phone from your last twelve weeks of finished sessions. Only the ones you switch on are shared, and never anything more detailed than a band.',
  tpPreviewLabel: 'What other people would see',
  tpPreview: '4 to 5 sessions a week',
  audienceLabels: ['Followers', 'My groups', 'Everyone'],
  noGroups: 'You are not in any groups yet.',
  rulesHeader: 'Four rules',
  rules: ['Training talk only.', 'Be decent to people.', 'No body-shaming, no diet or calorie talk.', 'Report what breaks this.'],
  rulesLink: 'Community rules and contact',
  create: 'Create profile',
};

// bandRows (CommunityTrainingProfileScreen) as the Join render prints them.
export const BANDS = [
  { key: 'days', label: 'Days you usually train', sub: 'Not enough sessions yet', on: false },
  { key: 'time', label: 'When you usually train', sub: 'evenings', on: false },
  { key: 'sessions', label: 'Sessions a week', sub: '4 to 5', on: true },
  { key: 'lifts', label: 'Lifts you train most', sub: '5 lifts', on: true },
  { key: 'experience', label: 'Experience', sub: 'Not enough sessions yet', on: true },
  { key: 'age', label: 'Age group', sub: 'Worked out from your date of birth when this is on', on: false },
  { key: 'consistency', label: 'Share my consistency', sub: 'Your sessions this week, this month and your weeks in a row. Never your weight or food.', on: false },
  {
    key: 'share', label: 'Share what I did', on: true,
    sub: "Turns each finished workout into a post for the audience you choose, automatically, with nothing to post yourself. Turn it off any time and remove what you've already shared.",
  },
];

// ---------------------------------------------------------------------------
// Training profile (CommunityTrainingProfileScreen.js)
// ---------------------------------------------------------------------------
export const TRAINING = {
  title: 'Training profile',
  intro: 'These are worked out on your phone from the last twelve weeks of finished sessions. Only the ones you switch on are shared, and never anything more detailed than a band.',
  togetherHeader: 'Training together',
  together: 'Open to training together',
  togetherSub: 'Your profile shows this, and you appear to people looking for someone to train with.',
  togetherNote: 'If you arrange to train with someone, meet at the gym and tell someone.',
};

// ---------------------------------------------------------------------------
// Privacy and sharing (CommunityPrivacyScreen.js, 079 render)
// ---------------------------------------------------------------------------
export const PRIVACY = {
  title: 'Community',
  followHeader: 'Who can follow you',
  followOptions: ['Anyone', 'People I approve'],
  followAnyone: 'Anyone signed in can follow you and see what you post.',
  connectHeader: 'Who can send you connection requests',
  connectOptions: ['Anyone', 'People who follow me', 'Nobody'],
  connectAnyone: 'Anyone can send you a request to connect.',
  gym: 'Show my gym',
  gymSub: 'Others can see the gym you train at. You always see it yourself.',
  place: 'Show my place',
  placeSub: 'Others can see your town or postcode district. You always see it yourself.',
  training: 'Training profile',
  trainingSub: 'The bands worked out from your training, and what you share of them.',
  blockedHeader: 'Blocked',
  blocked: 'You have not blocked anyone.',
  mutedHeader: 'Muted',
  muted: 'You have not muted anyone.',
  rows: ['Edit profile', 'Followers', 'Connections', 'Community rules', 'Leave Community'],
};

// ---------------------------------------------------------------------------
// Edit profile (CommunityEditProfileScreen.js, 057 render)
// ---------------------------------------------------------------------------
export const EDIT = {
  title: 'Edit profile',
  aboutHeader: 'About you',
  usernameHint: 'Letters, numbers and underscores. You can change your username once every 30 days.',
  bio: 'Bio',
  goalHeader: 'Goal',
  goals: ['Build muscle', 'Get stronger', 'General fitness', 'Returning to training'],
  whereHeader: 'Where you train',
  settings: ['Commercial gym', 'Home gym', 'Minimal kit'],
  placeHeader: 'Place',
  placeField: 'Town or postcode district',
  placeHint: "Shown as 'In Motherwell'. Used to find people near you. Never your exact location.",
  trainsAt: 'Trains at',
  gymHint: 'Only the gym you choose. Never your location.',
  otherHeader: 'Other gyms',
  otherBody: 'Up to 3 more gyms you train at.',
  addOther: 'Add another gym',
  trainForHeader: 'What you train for',
  trainForBody: 'Optional. Pick what fits, and people who train like you can find you.',
  save: 'Save',
  leave: 'Leave Community',
};

// ---------------------------------------------------------------------------
// People screens (render text: 058, 059, 069, 070, 075, 076)
// ---------------------------------------------------------------------------
export const PROFILE = {
  title: 'Profile',
  // CommunityProfileScreen own-profile actions and activity line, and the other-person activity line.
  edit: 'Edit profile',
  editLabel: 'Edit my Community profile',
  share: 'Share link',
  shareLabel: 'Share my profile link',
  mineActivity: 'Your sessions, personal bests and notes show up here.',
  follow: 'Follow',
  connect: 'Connect',
  activityHeader: 'Activity',
  line: 'Follow to see their training posts.',
};
export const SEARCH = {
  title: 'Search',
  placeholder: 'Search people',
  placeholderGroups: 'Search groups',
  chips: ['People', 'Groups'],
  promptTitle: 'Search by @username or name',
  promptSub: 'Find someone you train with.',
  promptTitleGroups: 'Search groups by name',
  promptSubGroups: 'Find an open group to join.',
};
export const FIND = {
  title: 'Find people',
  placeholder: 'Search by name or username',
  doors: [
    ['At my gym', 'Add your gym to see who trains there'],
    ['Near me', 'Add your area to see who trains near you'],
    ['Train like me', 'Similar days, times and level'],
    ['Same discipline', 'Add a discipline to your profile to see people who train for the same thing'],
    ['Open to training together', 'Lifters open to a training partner'],
  ],
  suggestHeader: 'People you might know',
  suggestSub: 'From your connections and follows',
  hint: 'Follow to see their training. Connect to message each other.',
};
export const PEOPLE_LIST = {
  title: 'People like you',
  emptyTitle: 'Nobody here yet',
  emptySub: 'No one to show yet. Share your profile link and anyone who joins will find you here.',
  action: 'Share your profile link',
};
export const FOLLOWERS = { title: 'Followers', emptyTitle: 'No followers yet', emptySub: 'When someone follows you, they will show up here.' };
export const CONNECTIONS = { title: 'Connections', emptyTitle: 'No connections yet', emptySub: 'Connect with someone to plan a session together.' };

// ---------------------------------------------------------------------------
// Messages and activity (060, 072, 073, 074 renders; Conversation and GroupChat source)
// ---------------------------------------------------------------------------
export const ACTIVITY = {
  title: 'Notifications',
  emptyTitle: 'Quiet for now',
  emptySub: 'Follows, reactions and comments on your posts appear here.',
  action: 'Find people',
};
export const CONVERSATIONS = {
  title: 'Messages',
  emptyTitle: 'No messages yet',
  emptySub: 'Messages are between people you are connected with. Connect with someone from Find people first.',
  action: 'Find people',
};
export const CONVERSATION = {
  empty: 'No messages yet. Say hello, or ask about their training.',
  placeholder: 'Write a message',
  suggest: 'Suggest a session',
  send: 'Send',
};
export const CHAT = {
  empty: 'No messages yet. Say hello to the group.',
  placeholder: 'Write to the group',
  send: 'Send',
};

// ---------------------------------------------------------------------------
// Compose and post (013 render; CommunityPostScreen.js)
// ---------------------------------------------------------------------------
export const COMPOSE = {
  title: 'Post to Community',
  previewHeader: 'Preview',
  // PostRow preview of the persona's last session (013 render shape: name, tag, minutes, sets, load, PRs).
  session: W.LAST_WORKOUT.name,
  sessionTag: 'PR',
  sessionLine: { minutes: W.LAST_WORKOUT.min, sets: W.LAST_WORKOUT.sets, loadKg: W.LAST_WORKOUT.loadKg, prs: W.LAST_WORKOUT.prs },
  when: 'Today',
  captionHeader: 'Caption',
  captionPlaceholder: 'Say something about the training, if you want to.',
  counter: '0 of 280',
  whoHeader: 'Who can see it',
  audiences: ['Followers', 'Everyone'],
  audienceLine: 'Only people who follow you can see this.',
  nobody: 'Nobody follows you yet, so only you will see this until someone does.',
  post: 'Post',
};
export const POST = {
  title: 'Post',
  commentsHeader: 'Comments',
  noComments: 'No comments yet.',
  firstReply: 'Be the first to reply.',
  composerPlaceholder: 'Write a comment',
};

// ---------------------------------------------------------------------------
// Groups (064, 063, 065, 074 renders; CommunityGroupScreen.js)
// ---------------------------------------------------------------------------
export const GROUP_CREATE = {
  title: 'New group',
  intro: "Make a group with friends to see each other's training weeks.",
  header: 'The group',
  nameLabel: 'Group name',
  namePlaceholder: 'e.g. Monday leg day crew',
  nameCount: '0/40',
  aboutLabel: 'About this group (optional)',
  aboutPlaceholder: 'What is this group about?',
  aboutCount: '0/140',
  whoHeader: 'Who can join',
  options: ['Open', 'Invite only'],
  openLine: 'Anyone can join straight away.',
  inviteLine: 'People request to join and an admin approves them.',
  create: 'Create',
};
/** "2 trained today · 5 members", or "1 member" when no one has trained today (no zero counts are written). */
export function groupRowLine(members, trainedToday) {
  const m = `${members} ${members === 1 ? 'member' : 'members'}`;
  return trainedToday > 0 ? joinSep(`${trainedToday} trained today`, m) : m;
}
export const GROUP_PAGE = {
  // groupLine: "N members · open". One member: the persona, the admin in the harness mock.
  line: '1 member · open',
  // GroupRow line (CommunityHubScreen trainedTodayLine): "N trained today · M members". One member:
  // the persona, admin of the harness group (screenPlan.js CommunityGroupMembersScreen myRole 'admin').
  // A zero is not drawn (item 34): "0 trained today" advertises inactivity, so the line says only the members.
  rowLine: groupRowLine(1, 0),
  chatHeader: 'Chat',
  chatEmpty: 'No messages yet. Say hello to the group.',
  openChat: 'Open chat',
  challengeHeader: 'Challenge',
  startChallenge: 'Start a challenge',
  startChallengeSub: "Count the group's sessions over a few weeks",
  membersHeader: 'Members',
  seeAll: 'See all',
  invite: 'Invite people',
  respectAll: 'Respect everyone who trained today',
  activityHeader: 'Activity',
  shareLatest: 'Share your latest workout with the group',
};
// CommunityGroupMembersScreen: ROLE_LABEL, the admin's per-row action, "<group name> members".
export const GROUP_MEMBERS = { suffix: 'members', header: 'Members', role: 'Admin', you: 'You' };

// ---------------------------------------------------------------------------
// Dimension, board, add a gym (061, 062, 068 renders)
// ---------------------------------------------------------------------------
/** "12 lifters", "1 lifter", or null for none: no zero count is written anywhere on Community (item 34). */
export const countLine = (n, one, many) => (n > 0 ? `${n} ${n === 1 ? one : many}` : null);
export const DIMENSION = {
  // CommunityDimensionScreen's lifter count; the harness's gym has nobody on it yet, so the line is not drawn.
  count: countLine(0, 'lifter', 'lifters'),
  boardRow: 'This month and consistency',
  peopleHeader: 'People',
  emptyTitle: 'Nobody here yet',
  emptySub: 'When other people choose this, they appear here.',
  action: 'Find people',
};
// CommunityDimensionScreen task 6(b): a physique-division page under calm mode or an open ED flag draws
// the Beat signpost row and one calm line, nothing else. The page title is a discipline label (DISCIPLINES).
export const DIMENSION_CALM = {
  title: 'Bodybuilding',
  beat: 'Support with eating and body image: Beat',
  line: 'This page is resting just now.',
};
export const BOARD = {
  scopes: ['My gym', 'Following', 'Everyone'],
  windows: ['This week', 'This month'],
  metric: 'Consistency',
  emptyTitle: 'Nobody here yet',
  emptySub: 'Share your consistency to appear here.',
  action: 'Share my consistency',
};
export const GYM_ADD = {
  title: 'Add your gym',
  intro: 'Only you can see it as soon as you add it. It shows for everyone once a second person confirms it, or a moderator verifies it.',
  header: 'The gym',
  fields: ['Gym name', 'Address line', 'Town', 'Postcode'],
  optionalHeader: 'Optional',
  optional: ['Website (optional)', 'Gym company (optional)'],
  add: 'Add gym',
};

// ---------------------------------------------------------------------------
// Moderation (067 render; CommunityModerationScreen.js)
// ---------------------------------------------------------------------------
export const MODERATION = {
  title: 'Moderation',
  refusedTitle: 'This is not available right now',
  refusedSub: 'The moderator queue is only open to moderators.',
  chips: ['Open', 'Actioned (audit log)', 'Gyms'],
  openHeader: 'Open reports',
  actionedHeader: 'Actioned reports',
  actionedTitle: 'Nothing actioned yet',
  actionedSub: 'Reports you have acted on appear here with what was done.',
  gymsHeader: 'Gym submissions',
  gymsTitle: 'No gym submissions waiting.',
  emptyTitle: 'Nothing waiting',
  emptySub: 'Reports appear here as soon as they are filed.',
};

// ---------------------------------------------------------------------------
// Rules (CommunityRulesScreen.js, 066 render). Fixed copy.
// ---------------------------------------------------------------------------
export const RULES = {
  title: 'Community rules',
  intro: "Community is where you connect with people at your gym and your friends, see each other's training weeks and progress, and give respect. It works best when it stays about training. Here is what that means in practice.",
  items: [
    ['Training talk only.', 'Posts and comments are about training: what you did, how it went, what you built. Keep it there.'],
    ['Be decent to people.', 'Disagree if you like, but no harassment, threats, hate or targeting anyone.'],
    ['No body-shaming, no diet or calorie talk.', 'Nothing about anyone’s body, weight or appearance, and nothing about calories, restriction or dieting. This applies to your own body too, not just other people’s.'],
    ['Report what breaks this.', 'If you see something that shouldn’t be here, report it. That is how we keep Community working for everyone.'],
    ['Messages.', 'Messages are between people who both said yes. Keep them about training. Report anything that is not.'],
    ['Meeting people.', 'If you arrange to train with someone you met here, meet at the gym, tell someone, and keep the first sessions public.'],
  ],
  privateHeader: 'What stays private',
  privateIntro: 'Community only ever shows what you choose to put there: a username, a display name, a bio, up to three training styles, a goal, a training setting, and (if you want) an area or gym label. Posts show what you post and nothing more.',
  privateList: [
    'Your bodyweight and body composition',
    'Your Progress Scan',
    'Your nutrition and food diary',
    'Your injuries and limitations',
    'Anything your coach or plan adjustments have said',
    'Your check-ins',
    'Your progress photos',
    'Your first name, date of birth, email, height or age',
  ],
  privateNote1: 'If you share a personal best, the weight and reps on that specific lift are shown because you chose to share that result. Your training weeks show days and session counts, never a weight on the scale, food or photos.',
  privateNote2: 'Your training profile works the same way. If you choose to share it, only the bands you have switched on are ever shown, and never anything more detailed: never a time of day more precise than morning, midday, afternoon, evening or late, and never where you are right now.',
  reportHeader: 'Reporting and blocking',
  report1: 'Every profile, post, comment and group has a Report option with a short list of reasons to choose from, including a dedicated reason for harmful body or eating content. Reports go straight to a moderator queue.',
  report2: 'You can also block anyone. Blocking is two-way: once you block someone, neither of you can see the other’s profile, posts, groups or comments, and any follow between you is removed. You can unblock at any time. Muting is quieter: you stop seeing someone’s posts, and they are never told.',
  report3: 'If a post or comment gets reported by three different people, it is hidden automatically while a moderator looks at it.',
  modHeader: 'What moderators can do',
  mod: 'A moderator can dismiss a report, hide or delete content, or restrict or suspend an account. Every action a moderator takes is recorded, including who did it and why, so it can always be checked.',
  contactHeader: 'Contact',
  contactBody: 'Questions about these rules, or anything Community-related you would rather raise directly:',
  email: 'support@volyume.app',
  version: 'Community rules version 3, published 10 September 2026.',
  change: 'Any future change to these rules is a new version, and you will be asked to accept it before you can keep using Community.',
};

// ---------------------------------------------------------------------------
// Gym challenge (ChallengeJoinScreen.js, ChallengeScreen.js, lib/challenges/copy.js
// and display.js; figures: the harness challenge mock, paper-render.test.js)
// ---------------------------------------------------------------------------
export const CHALLENGE = {
  title: 'Summer Strength Challenge',
  where: joinSep('Ironworks Gym, Leeds', W.CHALLENGE.range),
  scoreHeader: 'How you score',
  core: [['Train to your plan', 40], ['Hit your week', 15], ['Get stronger', 15], ['Be part of it', 10]],
  coaching: [['Weekly check-in (with coaching)', 10], ['Food logging (with coaching)', 6], ['Weekly weigh-in (with coaching)', 4]],
  note: 'Coaching adds up to 20 more points. Without it you can still reach 80.',
  // joinScoring(true): the device's own gate (calm mode or an open ED flag) leaves out food and weigh-in.
  noteCalm: 'Weekly check-ins with coaching add up to 10 more points.',
  terms: 'Read the full terms',
  appearHeader: 'How you appear on the board',
  modes: ['My name', 'My handle'],
  nameValue: W.PERSON.name,
  adult: 'I am 18 or over',
  consent: 'To score you, the challenge reads your training, your check-ins and Community posts, whether you logged food, whether you weighed in, and whether calm mode is on, so it never asks you to log food or weigh in at those times. It never reads what you ate or what you weigh. If you are in the top 10, your name and score are shown to other entrants. If you win, your name and county are published, and you can object. You can leave the challenge at any time.',
  freeForLife: 'Completing a challenge with a final score of 50 or more earns free for life.',
  join: 'Join the challenge',
  notNow: 'Not now',
  // ChallengeScreen
  screenTitle: 'Challenge',
  daysLeft: `${W.CHALLENGE.daysLeft} days left`,
  total: '64',
  outOf: 'out of 100',
  draw: ['You are in the second draw.', '16 more points for the main draw.'],
  thresholds: 'The main draw is for 80 points and above, the second draw for 50 and above.',
  pointsHeader: 'Your points',
  pointRows: [
    ['Train to your plan', '22 of 29 training days', '30 of 40'],
    ['Hit your week', '5 of 8 weeks hit', '11 of 15'],
    ['Get stronger', '3 of 5 exercises beaten', '9 of 15'],
    ['Be part of it', '4 of 8 weeks with a post', '6 of 10'],
  ],
  coachingHeader: 'With coaching',
  coachingRows: [
    ['Weekly check-in', '4 of 8 check-ins', '5 of 10'],
    ['Food logging', '12 of 36 days logged', '2 of 6'],
    ['Weekly weigh-in', '2 of 8 weeks weighed in', '1 of 4'],
  ],
  boardHeader: 'Top 8',
  board: [['iron_mara', 91], ['liftwithsam', 86], ['dev_squats', 79], [W.PERSON.handle, 64], ['hannah_h', 61], ['bigtom88', 57], ['pushpull_pri', 52], ['gymrat_jo', 48]],
  counts: '3 members have reached 80 points, and 9 have reached 50.',
  termsRow: 'Terms and prizes',
  leave: 'Leave the challenge',
};

// Privacy screen rows shown once the share settings have loaded (CommunityPrivacyScreen.js, the code the
// render could not show because its share read did not answer). Defaults as the code states them:
// sessions on, audience Everyone (DEFAULT_SESSIONS_AUDIENCE sentence), consistency off, age group off,
// "Show when I am training" off (useState(false)).
export const PRIVACY_SHARE = {
  sessions: { label: 'Share what I did', sub: 'Your sessions are shared with everyone on Community unless you change it.' },
  consistency: { label: 'Share my consistency', sub: 'Your sessions this week, this month and your weeks in a row. Never your weight or food.' },
  age: { label: 'Share my age group', sub: 'Worked out from your date of birth when this is on.' },
  training: { label: 'Show when I am training', sub: 'People who follow you, and your groups, see that you are training while a session is open. It clears when you finish.' },
};
// CommunityTrainingProfileScreen: "Your bands", Recalculate, the partner switch (off), the safety line.
export const TRAINING_BANDS = { header: 'Your bands', recalc: 'Recalculate' };
