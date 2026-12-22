/**
 * scripts/paper-render/communityFixtures.js
 *
 * The "filled Community" data set: what the mocked Supabase `rpc` answers
 * when PAPER_RENDER_COMMUNITY=filled (mockPreamble.js). Unset, nothing here
 * is read and every Community RPC answers null as before.
 *
 * `answerCommunityRpc(name, args)` returns the data for one RPC name, or
 * undefined for a name it does not know. Every shape follows the lib
 * function (and normaliser) that calls the RPC. Everyone in it is invented.
 * Timestamps derive from Date.now() at call time (the harness's fake clock).
 *
 * The viewer's user id is global.__PAPER_RENDER_VIEWER_ID__ (the seeded
 * account, set by paper-render.test.js); the screen being mounted is
 * global.__PAPER_RENDER_COMMUNITY_SCREEN__, so that only the Moderation
 * screen sees a moderator account.
 */
'use strict';

const GYM = 'Ironworks Gym, Leeds';
const GYM_KEY = 'ironworks-leeds';
const GYM_ID = 'paper-render-gym-ironworks';
const RULES_VERSION = 3; // COMMUNITY_RULES_VERSION, src/lib/community/limits.js

const MIN = 60 * 1000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

function dayKey(ms) {
  const d = new Date(ms);
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** `daysAgo` local days back, at hh:mm; never later than five minutes ago. */
function at(daysAgo, hh, mm = 0) {
  const d = new Date(Date.now());
  d.setDate(d.getDate() - daysAgo);
  d.setHours(hh, mm, 0, 0);
  return new Date(Math.min(d.getTime(), Date.now() - 5 * MIN)).toISOString();
}
const ago = (ms) => new Date(Date.now() - ms).toISOString();

const viewerId = () => global.__PAPER_RENDER_VIEWER_ID__ || 'paper-render-uid';

// ── People ────────────────────────────────────────────────────────────
// key: [user_id, handle, display_name, extra card fields]
const PEOPLE = {
  mara: ['cf-mara', 'iron_mara', 'Mara Okafor', { gym: true, disc: ['powerlifting'], bio: 'Powerlifter. Chasing a double bodyweight squat, one small plate at a time.', following: 'accepted', followed_by: true, followers: 41, followingCount: 23, connections: 6, partner: true, streak: 9 }],
  priya: ['paper-render-user', 'priya_presses', 'Priya Nair', { gym: true, disc: ['general_strength'], bio: 'Early sessions before work.', following: 'accepted', followed_by: true, connection: 'connected', followers: 18, followingCount: 20, connections: 4, partner: true, streak: 6 }],
  tom: ['cf-tom', 'tom_hale', 'Tom Hale', { gym: true, disc: ['bodybuilding'], following: 'accepted', followed_by: true, connection: 'connected', followers: 12, streak: 4 }],
  long: ['cf-bart', 'bart_lifts', 'Bartholomew Oyelaran-Whitfield', { gym: true, disc: ['strongman'], following: 'accepted', followed_by: true, connection: 'connected', followers: 9, streak: 3 }],
  dev: ['cf-dev', 'dev_squats', 'Dev Sharma', { disc: ['powerlifting'], following: 'accepted', followers: 27, streak: 12 }],
  sam: ['cf-sam', 'sam_whitaker', 'Sam Whitaker', { gym: true, disc: ['general_strength'], following: 'accepted', followed_by: true, followers: 7 }],
  hannah: ['cf-hannah', 'hannah_h', 'Hannah Hughes', { gym: true, disc: ['olympic_weightlifting'], following: 'accepted', followers: 33, streak: 5 }],
  longhandle: ['cf-quiet', 'the_patient_lifter_x', 'Niamh Gallagher', { disc: ['hybrid'], partner: true, followers: 4 }],
  jo: ['cf-jo', 'gymrat_jo', 'Jo Bailey', { gym: true, disc: ['bodybuilding'], followers: 15 }],
  omar: ['cf-omar', 'omar_pulls', 'Omar Haddad', { gym: true, disc: ['calisthenics'], partner: true, followers: 6 }],
  beth: ['cf-beth', 'beth_moves', 'Beth Lowry', { gym: true, disc: ['hybrid'], followers: 11 }],
  kieran: ['cf-kieran', 'kieran_m', 'Kieran Moss', { gym: true, disc: ['strongman'], followers: 8 }],
};

function consistency(streak) {
  if (!streak) return {};
  return {
    c_sessions_week: 3, c_sessions_month: 13, c_weeks_streak: streak, c_planned_pct_4w: 85,
    c_consistent_weeks_12w: Math.min(12, streak + 1), c_trained_days_week: ['mon', 'tue', 'thu'],
    c_last_trained_day: dayKey(Date.now()), c_updated_at: ago(2 * HOUR), c_prs_4w: 3,
  };
}

const DISCIPLINE_LABELS = {
  powerlifting: 'Powerlifting', general_strength: 'General strength', bodybuilding: 'Bodybuilding',
  strongman: 'Strongman', olympic_weightlifting: 'Olympic weightlifting', hybrid: 'Hybrid',
  calisthenics: 'Calisthenics',
};

/** `_community_profile_card`. */
function card(key) {
  if (key === 'me') return myCard();
  const [userId, handle, name, x] = PEOPLE[key];
  const disc = x.disc || [];
  return {
    user_id: userId,
    handle,
    display_name: name,
    avatar_preset: null,
    bio: x.bio || null,
    styles: [],
    discipline_keys: disc,
    discipline_labels: disc.map((k) => DISCIPLINE_LABELS[k]),
    goal: 'get_stronger',
    setting: 'commercial_gym',
    area_label: 'Leeds',
    place_label: 'Leeds',
    gym_id: x.gym ? GYM_ID : null,
    gym_label: x.gym ? GYM : null,
    visibility: 'public',
    follower_count: x.followers || 0,
    following_count: x.followingCount || 5,
    connection: x.connection || 'none',
    connection_count: x.connections || 2,
    open_to_partner: !!x.partner,
    tp_days: ['mon', 'tue', 'thu', 'sat'],
    tp_time_bands: ['evening'],
    tp_sessions_band: '4_5',
    tp_staple_lifts: ['Barbell Back Squat', 'Barbell Bench Press'],
    tp_experience_band: 'intermediate',
    tp_age_band: '25_34',
    age_band: '25_34',
    can_connect: true,
    ...consistency(x.streak),
    relationship: {
      following: x.following || 'none', followed_by: !!x.followed_by, muted: false, blocked: false,
    },
  };
}

function myCard() {
  return {
    user_id: viewerId(),
    handle: 'alex_lifts',
    display_name: 'Alex',
    avatar_preset: null,
    bio: 'Upper/lower four days a week. Slow progress is still progress.',
    styles: [],
    discipline_keys: ['general_strength'],
    discipline_labels: ['General strength'],
    goal: 'build_muscle',
    setting: 'commercial_gym',
    area_label: 'Leeds',
    place_label: 'Leeds',
    gym_id: GYM_ID,
    gym_label: GYM,
    other_gym_ids: [],
    show_gym: true,
    show_place: true,
    visibility: 'public',
    follower_count: 5,
    following_count: 7,
    connection: 'none',
    connection_count: 3,
    open_to_partner: true,
    tp_days: ['mon', 'tue', 'thu', 'fri'],
    tp_time_bands: ['evening'],
    tp_sessions_band: '4_5',
    tp_staple_lifts: ['Barbell Bench Press', 'Romanian Deadlift'],
    tp_experience_band: 'intermediate',
    tp_age_band: '25_34',
    age_band: '25_34',
    can_connect: false,
    ...consistency(8),
    relationship: {
      following: 'none', followed_by: false, muted: false, blocked: false,
    },
  };
}

function moderator() {
  return global.__PAPER_RENDER_COMMUNITY_SCREEN__ === 'CommunityModerationScreen';
}

/** `community_get_me`. */
function me() {
  const profile = myCard();
  return {
    profile,
    pending_requests: 1,
    unseen_activity: 3,
    is_moderator: moderator(),
    is_minor: false,
    rules_version: RULES_VERSION,
    accepted_rules_version: RULES_VERSION,
    pending_connect_requests: 1,
    unseen_messages: 1,
    connect_from: 'anyone',
    open_to_partner: true,
    partner_prefs: { days: ['tue', 'thu'], time_bands: ['evening'], same_gym_only: true },
    tp_days: profile.tp_days,
    tp_time_bands: profile.tp_time_bands,
    tp_sessions_band: profile.tp_sessions_band,
    tp_staple_lifts: profile.tp_staple_lifts,
    tp_experience_band: profile.tp_experience_band,
    tp_age_band: profile.tp_age_band,
    share_sessions: true,
    sessions_audience: 'followers',
    show_training_now: true,
  };
}

// ── Posts ─────────────────────────────────────────────────────────────
const session = (sessionName, planName, prCount, tonnage, sets, duration, exercises) => ({
  sessionName, planName, prCount, tonnage, workingSets: sets, duration,
  exerciseCount: exercises.length, exercises,
  topSet: { exerciseName: exercises[0], weight: 120, reps: 5 }, intensityTier: 'hard', units: 'kg', date: Date.now(),
});

// id: [author, kind, payload, caption, respect, comments, mine, [daysAgo, hh, mm]]
function postSpecs() {
  return {
    'paper-render-post': ['mara', 'session', session('Heavy lower', 'Powerlifting block 2', 2, 11840, 18, 74, ['Barbell Back Squat', 'Romanian Deadlift', 'Leg Press', 'Standing Calf Raise']), 'Two bests in one evening. The squat finally moved.', 14, 4, false, [0, 19, 10]],
    'cf-p-note': ['tom', 'note', {}, 'Rack 3 has the good collars again.\nBring your own chalk though.', 0, 0, false, [0, 12, 30]],
    'cf-p-pr': ['priya', 'pr', { exerciseName: 'Barbell Overhead Press', weight: 47.5, reps: 5, units: 'kg', previousBest: 45, date: Date.now() }, 'Been stuck on 45 since October.', 6, 2, true, [0, 7, 45]],
    'cf-p-milestone': ['long', 'milestone', { eyebrow: 'Milestone', title: '50 sessions', heroValue: '50', heroUnit: 'sessions', caption: 'Since the spring', stats: [{ label: 'Weeks', value: '17' }] }, 'Fifty. Did not think I would get past ten.', 11, 6, false, [1, 20, 15]],
    'cf-p-block': ['dev', 'block', { planName: 'Winter strength', weeks: 8, sessions: 31, sessionsPerWeek: 3.9, completedAt: Date.now(), lifts: [{ exerciseName: 'Barbell Back Squat', deltaKg: 10, units: 'kg' }, { exerciseName: 'Barbell Bench Press', deltaKg: 5, units: 'kg' }] }, 'Block done. Deload week, then again.', 9, 1, false, [1, 18, 0]],
    'cf-p-sam': ['sam', 'session', session('Upper A', 'Upper/lower', 0, 6420, 16, 58, ['Barbell Bench Press', 'Pendlay Row', 'Incline Dumbbell Press']), null, 3, 0, false, [1, 7, 20]],
    'cf-p-mine': ['me', 'session', session('Lower B', 'Upper/lower', 1, 9310, 17, 66, ['Romanian Deadlift', 'Hack Squat', 'Lying Leg Curl']), 'Legs will complain tomorrow.', 5, 1, false, [3, 18, 40]],
    'cf-p-quiet': ['longhandle', 'note', {}, 'First week back after a month off. Keeping it light and turning up.', 1, 3, false, [3, 9, 5]],
    // Older posts, on a profile only (not in the feed).
    'cf-p-mara-2': ['mara', 'pr', { exerciseName: 'Barbell Bench Press', weight: 72.5, reps: 3, units: 'kg', previousBest: 70, date: Date.now() }, null, 8, 1, false, [5, 19, 0]],
    'cf-p-mara-3': ['mara', 'session', session('Volume upper', 'Powerlifting block 2', 0, 7280, 20, 63, ['Barbell Bench Press', 'Chin Up', 'Dumbbell Shoulder Press']), null, 4, 0, false, [8, 18, 30]],
    'cf-p-mine-2': ['me', 'milestone', { eyebrow: 'Milestone', title: '100 sessions', heroValue: '100', heroUnit: 'sessions', caption: 'Logged in Volyume', stats: [] }, null, 12, 2, false, [6, 17, 0]],
  };
}
const FEED_IDS = ['paper-render-post', 'cf-p-note', 'cf-p-pr', 'cf-p-milestone', 'cf-p-block', 'cf-p-sam', 'cf-p-mine', 'cf-p-quiet'];

/** `_community_post_json` plus the `{post, author, my_reaction}` wrapper. */
function postRow(id) {
  const specs = postSpecs();
  const key = specs[id] ? id : 'paper-render-post';
  const [author, kind, payload, caption, respect, comments, mine, when] = specs[key];
  const a = card(author);
  return {
    post: {
      id: key, author_id: a.user_id, kind, payload, caption, programme_id: null,
      visibility: author === 'me' ? 'followers' : 'public', status: 'visible',
      reaction_count: respect, comment_count: comments, created_at: at(...when),
    },
    author: a,
    my_reaction: mine,
  };
}
const posts = (ids) => ids.map(postRow);

function comments(targetId) {
  if (targetId !== 'paper-render-post') return [];
  return [
    ['cf-c-4', 'sam', 'Were those the new calibrated plates?', ago(20 * MIN)],
    ['cf-c-3', 'me', 'Saw the second single from across the gym. Very clean.', ago(45 * MIN)],
    ['cf-c-2', 'long', 'Depth looked spot on. What did you change in the warm up?', ago(70 * MIN)],
    ['cf-c-1', 'priya', 'Told you it would go.', ago(95 * MIN)],
  ].map(([id, who, body, created]) => ({
    id, body, created_at: created, author: card(who), mine: who === 'me',
  }));
}

// ── Groups ────────────────────────────────────────────────────────────
const G_LEEDS = 'paper-render-group';
const G_5AM = 'cf-group-5am';
const G_COMP = 'cf-group-comp';
const LEEDS_MEMBERS = ['me', 'priya', 'mara', 'tom', 'long', 'sam'];

function groupCard(id) {
  const g = {
    [G_LEEDS]: ['Leeds lifters', 'Ironworks regulars. Train, log, turn up.', 'invite', 6, viewerId(), 120],
    [G_5AM]: ['5am crew', 'Before work, before excuses.', 'open', 4, 'paper-render-user', 75],
    [G_COMP]: ['Ironworks comp prep', 'For the spring meet.', 'invite', 8, 'cf-mara', 14],
  }[id];
  return {
    id, name: g[0], blurb: g[1], access: g[2], member_count: g[3], created_by: g[4], status: 'active',
    created_at: ago(g[5] * DAY),
  };
}

const challengeDates = () => ({
  starts_on: dayKey(Date.now() - 8 * DAY), ends_on: dayKey(Date.now() + 5 * DAY),
});
const activeChallenge = () => ({
  id: 'cf-challenge-1', name: 'Fortnight of showing up', target_sessions: 40, ...challengeDates(),
});

function myGroups() {
  return [
    { group: groupCard(G_LEEDS), role: 'admin', state: 'member', unread: 2, active_challenge: activeChallenge() },
    { group: groupCard(G_5AM), role: 'member', state: 'member', unread: 0, active_challenge: null },
    { group: groupCard(G_COMP), role: null, state: 'invited', unread: 0, active_challenge: null },
  ];
}

function groupGet(id) {
  const gid = [G_LEEDS, G_5AM, G_COMP].includes(id) ? id : G_LEEDS;
  const leeds = gid === G_LEEDS;
  const member = gid !== G_COMP;
  return {
    ...groupCard(gid),
    together_sessions_week: member ? 14 : null,
    together_planned_week: member ? 22 : null,
    sharing_members: member ? (leeds ? 5 : 3) : null,
    training_now: leeds ? { count: 1, names: ['Priya Nair'] } : null,
    active_challenge: leeds ? activeChallenge() : null,
    my_role: leeds ? 'admin' : (member ? 'member' : null),
    my_state: member ? 'member' : 'invited',
  };
}

function groupMembers() {
  const rows = LEEDS_MEMBERS.map((k) => ({ card: card(k), role: k === 'me' ? 'admin' : 'member', state: 'member' }));
  return [{ card: card('omar'), role: 'member', state: 'requested' }, ...rows];
}

/** Newest first, as the server answers. */
function groupMessages() {
  return [
    ['cf-gm-8', 'mara', 'I will be on the platforms from half six if anyone wants to share.', ago(12 * MIN)],
    ['cf-gm-7', 'me', 'In. Squats for me.', ago(30 * MIN)],
    ['cf-gm-6', 'priya', 'Starting now, rack 2 is free.', ago(48 * MIN)],
    ['cf-gm-5', 'mara', 'Who is about tonight?', at(0, 9, 15)],
    ['cf-gm-4', 'me', 'Three more sessions this week and we are ahead of target.', at(1, 21, 5)],
    ['cf-gm-3', 'priya', 'Challenge board looks healthy.', at(1, 20, 50)],
    ['cf-gm-2', 'mara', 'Nice. Bring the knee sleeves next time.', at(1, 19, 2)],
    ['cf-gm-1', 'priya', 'Logged my session. Press day done.', at(1, 18, 40)],
  ].map(([id, who, body, created]) => {
    const c = card(who);
    return {
      id, group_id: G_LEEDS, body, created_at: created, mine: who === 'me',
      author: { user_id: c.user_id, handle: c.handle, display_name: c.display_name, avatar_preset: null },
    };
  });
}

function challengeBoard() {
  const rows = [['me', 6], ['mara', 8], ['priya', 7], ['long', 4], ['tom', 3], ['sam', 2]];
  return {
    challenge: {
      id: 'cf-challenge-1', group_id: G_LEEDS, name: 'Fortnight of showing up', status: 'active',
      target_sessions: 40, created_by: viewerId(), created_at: ago(8 * DAY), ...challengeDates(),
    },
    group_total: 30,
    days_remaining: 5,
    members: rows.map(([k, sessions]) => {
      const c = card(k);
      return {
        user_id: c.user_id, handle: c.handle, display_name: c.display_name, avatar_preset: null,
        sessions, me: k === 'me',
      };
    }),
  };
}

// ── Boards, cohorts, find people ──────────────────────────────────────
function board(scope, window) {
  const keys = scope === 'group'
    ? ['mara', 'priya', 'me', 'long', 'tom', 'sam']
    : ['mara', 'dev', 'priya', 'me', 'hannah', 'long', 'tom', 'sam', 'jo'];
  const metrics = window === 'consistency' ? [14, 12, 9, 8, 7, 5, 4, 3, 2]
    : window === 'month' ? [19, 17, 15, 14, 12, 11, 9, 7, 5] : [5, 5, 4, 4, 3, 3, 2, 2, 1];
  const ranked = keys.length >= 8;
  return {
    rows: keys.map((k, i) => ({
      card: card(k), metric: metrics[i], trained_days: ['mon', 'tue', 'thu', 'fri', 'sat'].slice(0, Math.max(1, 5 - Math.floor(i / 2))),
      trained_today: i < 4, is_you: k === 'me', rank: ranked ? i + 1 : null,
    })),
    you: { rank: keys.indexOf('me') + 1, metric: metrics[keys.indexOf('me')] },
    count: keys.length,
    threshold_met: ranked,
    cursor: null,
  };
}

const sample = (keys) => keys.map((k) => {
  const c = card(k);
  return { user_id: c.user_id, handle: c.handle, display_name: c.display_name, avatar_preset: null };
});

function hubSummary() {
  return {
    cohorts: [
      { kind: 'gym', key: GYM_KEY, label: GYM, member_count: 11, trained_today_count: 4, sample: sample(['mara', 'priya', 'long']) },
      { kind: 'discipline', key: 'general_strength', label: 'General strength', member_count: 26, trained_today_count: 7, sample: sample(['priya', 'sam', 'hannah']) },
      { kind: 'area', key: 'leeds', label: 'Leeds', member_count: 48, trained_today_count: 12, sample: sample(['dev', 'jo', 'omar']) },
    ],
    groups: [
      { id: G_5AM, name: '5am crew', access: 'open', member_count: 4, trained_today_count: 2, sample: sample(['priya', 'dev', 'hannah']) },
      { id: G_LEEDS, name: 'Leeds lifters', access: 'invite', member_count: 6, trained_today_count: 3, sample: sample(['mara', 'priya', 'long']) },
    ],
    training_now: { count: 1, names: ['Priya Nair'], trained_today: 4 },
  };
}

const GYM_PEOPLE = ['mara', 'priya', 'tom', 'long', 'sam', 'hannah', 'jo', 'omar', 'beth', 'kieran', 'longhandle'];

function gymSummary() {
  return {
    key: GYM_KEY, label: GYM, venue: null, count: 11, following_count: 6, open_to_partner_count: 3,
    by_style: [{ key: 'strength', label: 'Strength', count: 7 }, { key: 'bodybuilding', label: 'Bodybuilding', count: 4 }],
    by_time_band: [{ band: 'evening', label: 'usually train evenings', count: 6 }, { band: 'morning', label: 'usually train mornings', count: 4 }],
  };
}

const FIND = [
  ['mara', ['Trains at Ironworks Gym, Leeds', 'Also trains powerlifting']],
  ['priya', ['Trains at Ironworks Gym, Leeds', 'Both usually train evenings']],
  ['long', ['Trains at Ironworks Gym, Leeds']],
  ['longhandle', ['same_place', 'Both usually train evenings']],
  ['dev', ['Also trains powerlifting', 'same_age_band']],
  ['hannah', ['Trains at Ironworks Gym, Leeds']],
  ['jo', ['near_place']],
  ['omar', ['Both usually train evenings', 'same_age_band']],
  ['beth', ['Trains at Ironworks Gym, Leeds']],
];

function findPeople(mode) {
  const label = { gym: GYM, area: 'Leeds', partners: 'at your gym' }[mode] || null;
  return {
    mode, label, count: FIND.length, count_truncated: false, cursor: null,
    people: FIND.map(([k, reasons], i) => ({ card: card(k), reasons, score: 20 - i, fallback: false })),
  };
}

// ── Activity, messages ────────────────────────────────────────────────
function activity() {
  return [
    ['cf-a-1', 'reaction', 'priya', 'post', 'cf-p-mine', 'Legs will complain tomorrow.', ago(15 * MIN), false],
    ['cf-a-2', 'comment', 'tom', 'post', 'cf-p-mine', 'Legs will complain tomorrow.', ago(2 * HOUR), false],
    ['cf-a-3', 'group_invited', 'mara', 'group', G_COMP, null, ago(5 * HOUR), false],
    ['cf-a-4', 'group_accepted', 'priya', 'group', G_5AM, null, at(1, 17, 0), true],
    ['cf-a-5', 'follow', 'long', 'profile', 'cf-bart', null, at(2, 12, 0), true],
    ['cf-a-6', 'connect_accepted', 'tom', 'profile', 'cf-tom', null, at(3, 8, 0), true],
  ].map(([id, kind, who, targetKind, targetId, preview, created, seen]) => ({
    id, kind, actor: card(who), target_kind: targetKind, target_id: targetId, preview, created_at: created, seen,
  }));
}

const followRequests = () => [{ ...card('jo'), relationship: { following: 'none', followed_by: false, muted: false, blocked: false } }];
const connectRequests = () => [{
  requester: card('longhandle'),
  reasons: ['same_gym', 'train_together'],
  note: 'I think we overlap on Tuesday evenings. Fancy sharing a rack?',
  created_at: ago(3 * HOUR),
}];

function conversations() {
  return [
    ['paper-render-conversation', 'priya', 1, 'Thursday works. Shall we say evening?', ago(8 * MIN)],
    ['cf-conv-long', 'long', 0, 'Those straps you mentioned, what were they?', at(1, 19, 30)],
    ['cf-conv-tom', 'tom', 0, 'See you at the weekend.', at(3, 11, 0)],
  ].map(([id, who, unread, preview, last]) => ({
    id, other: card(who), created_at: ago(30 * DAY), last_message_at: last, read_at: ago(DAY), unread, preview,
  }));
}

/** Newest first, as the server answers. */
function messages(conversationId) {
  const rows = [
    ['cf-m-9', false, 'Thursday works. Shall we say evening?', ago(8 * MIN), 'session', { day: 'thu', time_band: 'evening', gym_id: GYM_ID, gym_name: GYM, accepted: null, responded_at: null }],
    ['cf-m-8', true, 'Ha, it was the warm up. Fancy training together this week?', ago(25 * MIN)],
    ['cf-m-7', false, 'You made that look easy.', ago(40 * MIN)],
    ['cf-m-6', true, 'Here is the one I meant.', ago(55 * MIN), 'post'],
    ['cf-m-5', false, 'Which session was it you hit the deadlift in?', at(0, 9, 0)],
    ['cf-m-4', true, 'Good plan. I will bring the chalk.', at(1, 21, 10)],
    ['cf-m-3', false, 'I am going to try pausing my presses for a few weeks.', at(1, 21, 2)],
    ['cf-m-2', true, 'Not bad. Shoulders feel better for the lighter week.', at(1, 20, 45)],
    ['cf-m-1', false, 'How did the press day go?', at(1, 20, 30)],
  ];
  return rows.map(([id, mine, body, created, refKind = null, refPayload = null]) => {
    let ref = refPayload;
    if (refKind === 'post') {
      const row = postRow('cf-p-mine');
      ref = { ...row.post, author: row.author };
    }
    return {
      id, conversation_id: conversationId, sender_id: mine ? viewerId() : 'paper-render-user', mine,
      body, ref_kind: refKind, ref_id: refKind === 'post' ? 'cf-p-mine' : null, ref, created_at: created,
    };
  });
}

// ── Moderation ────────────────────────────────────────────────────────
function moderationQueue(status) {
  const base = { target_owner_id: 'cf-jo', priority: false, resolution: null, resolved_at: null, note: null, moderator_handle: null };
  const open = [
    { ...base, id: 'cf-r-1', target_kind: 'post', target_id: 'cf-p-x', reason: 'harmful_body_or_eating_content', detail: 'The caption pushes skipping meals.', status: 'open', priority: true, created_at: ago(HOUR), report_count: 2, content: { kind: 'note', caption: 'Skip dinner and you will see the difference by Friday.', status: 'visible' } },
    { ...base, id: 'cf-r-2', target_kind: 'group_message', target_id: 'cf-gm-x', reason: 'harassment', detail: null, status: 'open', created_at: ago(20 * HOUR), report_count: 1, content: null },
  ];
  const actioned = [
    { ...base, id: 'cf-r-3', target_kind: 'comment', target_id: 'cf-c-x', reason: 'spam', detail: 'Selling supplements.', status: 'actioned', created_at: at(3, 10, 0), resolved_at: at(2, 9, 0), resolution: 'hide_content', note: 'Advertising. Hidden.', moderator_handle: 'alex_lifts', report_count: 3, content: { body: 'Cheap powder, message me for the link.', status: 'hidden' } },
  ];
  return status === 'actioned' ? actioned : status === 'open' ? open : [];
}

const gymVenue = () => ({
  id: GYM_ID, display_name: GYM, name: GYM, brand: null, venue_type: 'gym', address_line: '14 Foundry Street',
  town: 'Leeds', outward: 'LS11', postcode: 'LS11 5QS', lat: 53.79, lng: -1.55, status: 'active',
  verification_status: 'verified', source_names: [],
});

const page = (key, rows) => ({ [key]: rows, cursor: null });

const ANSWERS = {
  community_get_me: me,
  community_is_moderator: () => moderator(),
  community_handle_suggestion: () => ({ handle: 'alex_lifts', source: 'existing' }),
  community_check_handle: () => true,
  community_my_status: () => ({ status: 'active', reason_class: null, since: null }),
  community_friends_trained_today: () => 4,

  community_feed: () => page('posts', posts(FEED_IDS)),
  community_discover_posts: () => page('posts', posts(FEED_IDS)),
  community_get_post: (a) => postRow(a._id),
  community_list_comments: (a) => page('comments', comments(a._target_id)),
  community_profile_posts: () => ({ posts: [] }),
  community_get_profile: (a) => {
    const uid = a._uid;
    const handle = a._handle;
    const key = uid === viewerId() || handle === 'alex_lifts' ? 'me'
      : Object.keys(PEOPLE).find((k) => PEOPLE[k][0] === uid || PEOPLE[k][1] === handle);
    if (!key) return undefined;
    const own = { me: ['cf-p-mine', 'cf-p-mine-2'], mara: ['paper-render-post', 'cf-p-mara-2', 'cf-p-mara-3'] }[key]
      || FEED_IDS.filter((id) => postSpecs()[id][0] === key);
    return { card: card(key), viewable: true, posts: posts(own), programmes: [] };
  },

  community_hub_summary: hubSummary,
  community_board: (a) => board(a._scope, a._window),
  community_dimension: () => ({
    label: GYM, count: GYM_PEOPLE.length, people: GYM_PEOPLE.map(card), programmes: [], cursor: null,
  }),
  // The lib reads `posts` (feed.js loadDimensionRecent); the SQL answers `rows`.
  community_dimension_recent: () => page('posts', posts(['paper-render-post', 'cf-p-note', 'cf-p-pr', 'cf-p-milestone', 'cf-p-sam'])),
  community_gym_summary: gymSummary,
  gyms_get: gymVenue,
  community_find_people: (a) => findPeople(a._mode),
  community_search_people: () => ({ people: ['priya', 'longhandle', 'mara', 'long'].map(card) }),
  community_group_search: () => ({ groups: [groupCard(G_LEEDS), groupCard(G_COMP)] }),

  community_group_list_mine: () => ({ groups: myGroups() }),
  community_group_get: (a) => groupGet(a._group_id),
  community_group_members: () => page('members', groupMembers()),
  community_group_messages: (a) => page('messages', a._group_id === G_LEEDS ? groupMessages().slice(0, a._limit || 30) : []),
  community_group_feed: () => page('posts', posts(['paper-render-post', 'cf-p-pr', 'cf-p-milestone'])),
  community_group_active_challenges: () => ({ challenges: [{ id: 'cf-challenge-1', group_id: G_LEEDS, ...challengeDates() }] }),
  community_challenge_board: challengeBoard,

  community_list_followers: () => page('people', ['mara', 'priya', 'tom', 'long', 'sam'].map(card)),
  community_list_follows: (a) => {
    if (a._kind === 'requests') return page('people', followRequests());
    const keys = a._kind === 'following'
      ? ['mara', 'priya', 'tom', 'long', 'dev', 'sam', 'hannah']
      : ['mara', 'priya', 'tom', 'long', 'sam'];
    return page('people', keys.map(card));
  },
  community_list_connections: () => ({
    people: ['priya', 'tom', 'long'].map(card), requests: connectRequests(), count: 3, cursor: null,
  }),
  community_relationships: () => ({ blocked: [card('kieran')], muted: [] }),

  community_activity: () => page('activity', activity()),
  community_conversations: () => page('conversations', conversations()),
  community_messages: (a) => ({ ...page('messages', messages(a._conversation_id)) }),

  community_moderation_queue: (a) => page('reports', moderationQueue(a._status)),
  gyms_pending_submissions: () => page('submissions', [{
    id: 'cf-gym-sub-1', name: 'Canal Side Barbell Club', address_line: '3 Wharf Road', town: 'Leeds',
    postcode: 'LS10 1AB', website: 'https://example.invalid', operator: null, confirmation_count: 1,
    created_at: at(2, 14, 0),
  }]),
  gyms_pending_reports: () => page('reports', []),
};

function answerCommunityRpc(name, args) {
  if (!Object.prototype.hasOwnProperty.call(ANSWERS, name)) return undefined;
  return ANSWERS[name](args || {});
}

module.exports = { answerCommunityRpc };
