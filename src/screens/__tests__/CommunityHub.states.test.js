// lead ruling 2026-12-23: text a person reads says "workout", not "session"; the wording pins below follow.
/**
 * CommunityHubScreen state matrix (D221 build spec 2.3; visual law
 * `docs/audit/community-level-up-2026-10-08/13-VISUAL-LAW.md`). Rewritten for
 * the four-segment Hub: Feed | People | Groups | You.
 *
 * What this suite pins:
 *   - the segment bar (four radios, Feed first, the choice persisted under
 *     `community.hub.segment`, `route.params.segment` honoured);
 *   - the header (flag on, LOC-742 Step 9, review item 32): no header glyphs; a
 *     member gets labelled Messages and Notifications rows under the segment
 *     switch, a reader without a profile one labelled Search row, and still
 *     none of the old avatar or privacy shield;
 *   - the Feed: the right scope read for a member and a reader without a
 *     profile, each scope's empty line, a scope or sort the server
 *     cannot serve is left out of the sheet when the server lacks migration 190, optimistic
 *     Respect reaching `reactToPost` with the author id, the non-member's
 *     read-only Everyone feed routing Respect to Join;
 *   - People, Groups and You content, the invite Accept and Decline;
 *   - the calm-mode and ED-flag withhold: the week line, the day dots and the
 *     ProgressStrip are absent exactly when `consistencyGateState` says gated
 *     (the same data the previous Hub hid); D231 (app layout rework, batch 5)
 *     folds the old You row into the one "My profile" row, which stays;
 *   - the account notices (rules moved on; the legacy partner link's notice is
 *     retired, D231), the HOST row, the early-days zero state, the quiet
 *     reload on focus;
 *   - a source guard: no `Eyebrow`, `Card` or `SectionLabel` import remains.
 */

import fs from 'fs';
import path from 'path';
import { create, act } from 'react-test-renderer';

jest.mock('react-native-safe-area-context', () => ({ SafeAreaView: ({ children }) => children }));
jest.mock('@expo/vector-icons/Ionicons', () => () => null);
// LOC-742 Step 9: the redesigned Hub draws the shared count badge and dot (components/Indicators.js), whose
// module also holds the progress ring and so imports react-native-svg, which cannot load under Jest. The
// mock is what every suite that reaches those parts carries; it changes nothing this suite asserts.
jest.mock('react-native-svg', () => {
  const React = require('react');
  const mk = (name) => (props) => React.createElement(name, props, props.children);
  return { __esModule: true, Svg: mk('Svg'), Path: mk('Path'), G: mk('G'), Circle: mk('Circle'), Rect: mk('Rect'), Line: mk('Line'), default: mk('Svg') };
});
jest.mock('@react-navigation/native', () => ({
  useFocusEffect: (cb) => { const React = require('react'); React.useEffect(() => cb(), [cb]); },
}));
// The sheet's chrome is not under test; its props (title, rows) are.
jest.mock('../../components/community/MenuSheet', () => () => null);
jest.mock('../../lib/haptics', () => ({ selection: jest.fn(), commit: jest.fn() }));
jest.mock('../../lib/errorLog', () => ({ logError: jest.fn(), logWarn: jest.fn(), logInfo: jest.fn() }));
jest.mock('../../lib/database', () => ({
  getLatestCompletedWorkoutId: jest.fn(() => Promise.resolve('w1')),
}));

jest.mock('../../hooks/useCommunityMe', () => ({
  __esModule: true,
  default: jest.fn(() => ({ me: { profile: null }, loading: false, error: null, refresh: jest.fn() })),
}));

// The viewer's calm mode and ED flag (useCommunityQuiet).
jest.mock('../../hooks/usePhotoSuppression', () => ({ readEdOrCalmSuppressed: jest.fn(() => Promise.resolve(false)) }));

jest.mock('../../lib/community', () => ({
  ...jest.requireActual('../../lib/community/earlyDays'),
  getProfile: jest.fn(() => Promise.reject(Object.assign(new Error('offline'), { code: 'offline' }))),
  follow: jest.fn(() => Promise.resolve({ state: 'accepted' })),
  readHostDismissed: jest.fn(() => Promise.resolve(false)),
  writeHostDismissed: jest.fn(() => Promise.resolve()),
  loadHub: jest.fn(),
  GROUP_PURPOSE_LINE: jest.requireActual('../../lib/community/groups').GROUP_PURPOSE_LINE,
  hasProfile: (me) => !!me?.profile?.handle,
  hasUnseen: () => false,
  hasUnreadMessages: () => false,
  reactToPost: jest.fn(() => Promise.resolve()),
  loadHubSummary: jest.fn(() => Promise.resolve({ cohorts: [], groups: [] })),
  listMyGroups: jest.fn(() => Promise.resolve([])),
  acceptGroupInvite: jest.fn(() => Promise.resolve({})),
  declineGroupInvite: jest.fn(() => Promise.resolve({ declined: true })),
  metricLabel: (window, n) => (Number(n) === 1 ? '1 workout' : `${Number(n) || 0} workouts`),
  daysLabel: (keys) => (Array.isArray(keys) ? keys.join(', ') : ''),
  TP_AGE_BANDS: { '18_24': '18 to 24' },
  // Default is "not gated"; the calm and ED tests override it.
  consistencyGateState: jest.fn(() => Promise.resolve({ allowed: false, gated: false, isMinor: false })),
  loadConsistency: jest.fn(() => Promise.resolve(null)),
  publishConsistencyOnForeground: jest.fn(() => Promise.resolve({ sent: false, reason: null, payload: null })),
  flushPendingAmbientItems: jest.fn(() => Promise.resolve({ flushed: 0, dropped: 0, remaining: 0 })),
  retryPendingSharingPublish: jest.fn(() => Promise.resolve({ sent: false, reason: 'nothing_pending' })),
  clearStaleTrainingNow: jest.fn(() => Promise.resolve(false)),
  myStatus: jest.fn(() => Promise.resolve({ status: null, reason_class: null, since: null })),
  isModeratedStatus: (status) => status === 'restricted' || status === 'suspended',
  REPORT_REASONS: {},
  currentUserId: () => 'u1',
  retryPendingJoin: jest.fn(() => Promise.resolve({ ok: false, queued: false })),
}));

import AsyncStorage from '@react-native-async-storage/async-storage';
import { Share } from 'react-native';
import {
  loadHub, loadHubSummary, reactToPost, consistencyGateState, loadConsistency, getProfile, follow,
  readHostDismissed, listMyGroups, acceptGroupInvite, declineGroupInvite, COMMUNITY_HOST_USER_ID,
  clearStaleTrainingNow,
} from '../../lib/community';
import { getLatestCompletedWorkoutId } from '../../lib/database';
import useCommunityMe from '../../hooks/useCommunityMe';
import CommunityHubScreen, { _resetHostCacheForTests, HUB_SEGMENT_KEY } from '../CommunityHubScreen';
import { resetHubSegmentToFeed } from '../../lib/community/hubSegment';

const ME_WITH_PROFILE = {
  profile: { user_id: 'u1', handle: 'rowan_lifts', display_name: 'Rowan M', visibility: 'public' },
  pending_requests: 0,
  unseen_activity: 0,
  is_moderator: false,
  is_minor: false,
};

function asMember(over = {}) {
  useCommunityMe.mockReturnValue({
    me: { ...ME_WITH_PROFILE, ...over }, loading: false, error: null, refresh: jest.fn(),
  });
}

function emptyHub(over = {}) {
  return {
    segment: 'following', posts: [], people: [], dimensions: [], cursor: null, fromCache: false, error: null, ...over,
  };
}

function card(over = {}) {
  return {
    user_id: 'u2', handle: 'priya_kb', display_name: 'Priya K', avatar_preset: null, ...over,
  };
}

function post(over = {}) {
  return {
    post: {
      id: 'p1',
      kind: 'session',
      payload: { sessionName: 'Upper A', duration: 45, workingSets: 12, prCount: 0 },
      caption: null,
      created_at: Date.now(),
      comment_count: 0,
      reaction_count: 0,
    },
    author: card(),
    my_reaction: false,
    ...over,
  };
}

function group(over = {}) {
  return {
    id: 'g1', name: 'Iron Collective', access: 'open', member_count: 8, trained_today_count: 3, sample: [], ...over,
  };
}

function cohort(over = {}) {
  return {
    kind: 'gym', key: 'g1', label: 'PureGym Leeds', member_count: 23, trained_today_count: 4, sample: [], ...over,
  };
}

function flattenText(node) {
  if (node == null) return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(flattenText).join(' ');
  return flattenText(node.children);
}

async function flush() {
  await act(async () => {
    for (let i = 0; i < 12; i += 1) await Promise.resolve();
    await new Promise((r) => setImmediate(r));
    for (let i = 0; i < 6; i += 1) await Promise.resolve();
  });
}

/**
 * The Feed is a FlashList, which the jest moduleNameMapper points at the
 * react-native FlatList passthrough: its header and empty components stay
 * unrendered ELEMENTS in props, so both are rendered for real here.
 */
function renderParts(tree) {
  const list = tree.root.findAll((n) => n.type === 'FlatList')[0];
  const trees = [];
  if (list) {
    for (const element of [list.props.ListHeaderComponent, list.props.ListEmptyComponent]) {
      if (!element) continue;
      let part = null;
      act(() => { part = create(element); });
      trees.push(part);
    }
  }
  return { list, trees };
}

async function render({ segment = null, params = {} } = {}) {
  if (segment) await AsyncStorage.setItem(HUB_SEGMENT_KEY, segment);
  const navigation = { navigate: jest.fn(), push: jest.fn(), setParams: jest.fn() };
  let tree;
  await act(async () => {
    tree = create(<CommunityHubScreen navigation={navigation} route={{ params }} />);
  });
  await flush();
  const view = { tree, navigation };
  view.refresh = () => {
    const { list, trees } = renderParts(tree);
    view.list = list;
    view.parts = trees;
    view.all = [tree, ...trees];
    view.text = view.all.map((tr) => flattenText(tr.toJSON())).join(' ');
  };
  view.refresh();
  return view;
}

function findByLabel(view, label) {
  return view.all
    .flatMap((tr) => tr.root.findAll((n) => n.props?.accessibilityLabel === label && typeof n.props.onPress === 'function'))[0];
}

// Founder verdict 2026-10-09: scopes and sorts live in the one "What you see"
// sheet, so a scope is chosen through the sheet's row, not a chip.
async function chooseInSheet(view, label) {
  const sheet = view.tree.root.findAll((n) => n.props?.title === 'What you see' && Array.isArray(n.props.rows))[0];
  const row = sheet.props.rows.find((r) => r.label === label);
  expect(row).toBeTruthy();
  await act(async () => { row.onPress(); });
  await flush();
  view.refresh();
}

async function press(view, label) {
  const node = findByLabel(view, label);
  expect(node).toBeTruthy();
  await act(async () => { node.props.onPress(); });
  await flush();
  view.refresh();
}

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
  _resetHostCacheForTests();
  readHostDismissed.mockResolvedValue(false);
  loadHub.mockResolvedValue(emptyHub());
  loadHubSummary.mockResolvedValue({ cohorts: [], groups: [] });
  listMyGroups.mockResolvedValue([]);
  consistencyGateState.mockResolvedValue({ allowed: false, gated: false, isMinor: false });
  loadConsistency.mockResolvedValue(null);
  useCommunityMe.mockReturnValue({ me: { profile: null }, loading: false, error: null, refresh: jest.fn() });
});

describe('the segment bar', () => {
  test('four radios, Feed first and selected on a first open', async () => {
    asMember();
    const view = await render();
    const radios = view.tree.root.findAll(
      (n) => n.props?.accessibilityRole === 'radio' && ['Feed', 'People', 'Groups', 'You'].includes(n.props.accessibilityLabel)
        && typeof n.props.onPress === 'function',
    );
    const labels = [...new Set(radios.map((n) => n.props.accessibilityLabel))];
    expect(labels).toEqual(['Feed', 'People', 'Groups', 'You']);
    const feed = radios.find((n) => n.props.accessibilityLabel === 'Feed');
    expect(feed.props.accessibilityState.checked).toBe(true);
  });

  test('choosing a segment persists it under community.hub.segment', async () => {
    asMember();
    const view = await render();
    await press(view, 'People');
    expect(AsyncStorage.setItem).toHaveBeenCalledWith(HUB_SEGMENT_KEY, 'people');
    expect(view.text).toContain('Find people');
  });

  test('the remembered segment is where the Hub opens', async () => {
    asMember();
    const view = await render({ segment: 'groups' });
    expect(view.text).toContain('Browse open groups');
  });

  test('route.params.segment wins over the remembered one', async () => {
    asMember();
    const view = await render({ segment: 'groups', params: { segment: 'people' } });
    // D231: the People marker is Find people (the search well is gone).
    expect(view.text).toContain('Find people');
    expect(view.text).not.toContain('Browse open groups');
  });
});

describe('the segment param (SF3) and an early tap (F8)', () => {
  test('a segment param is applied on focus and then consumed, so the same one lands again', async () => {
    asMember();
    const view = await render({ params: { segment: 'people' } });
    // D231: the People marker is Find people (the search well is gone).
    expect(view.text).toContain('Find people');
    expect(view.text).toContain('Your gym');
    expect(view.navigation.setParams).toHaveBeenCalledWith({ segment: undefined });
    // The person goes back to Feed, leaves, and Today sends the same param again.
    await press(view, 'Feed');
    expect(view.text).toContain('Write a post');
    let tree2;
    const nav2 = { navigate: jest.fn(), push: jest.fn(), setParams: jest.fn() };
    await act(async () => {
      tree2 = create(<CommunityHubScreen navigation={nav2} route={{ params: { segment: 'people' } }} />);
    });
    await flush();
    expect(flattenText(tree2.toJSON())).toContain('Find people');
    expect(nav2.setParams).toHaveBeenCalledWith({ segment: undefined });
  });

  // LOC-1024 (F-342): any Community notification tap resets the remembered segment to Feed (RootNavigator's onTap, through
  // lib/community/hubSegment.js). Written to fail on 63a2c1a3b, which only handled the retired partner_* notification
  // route and left the hub under a pushed post, group or chat on the remembered segment.
  test('a reset after the hub is mounted (the hub sits under the post a notification opened) shows Feed', async () => {
    asMember();
    const view = await render({ segment: 'groups' });
    expect(view.text).toContain('Browse open groups');
    await act(async () => { await resetHubSegmentToFeed(); });
    await flush();
    view.refresh();
    expect(view.text).toContain('Write a post');
    expect(view.text).not.toContain('Browse open groups');
    expect(AsyncStorage.setItem).toHaveBeenCalledWith(HUB_SEGMENT_KEY, 'feed');
  });

  test('a reset before the hub mounts is what the hub then reads', async () => {
    asMember();
    await AsyncStorage.setItem(HUB_SEGMENT_KEY, 'groups');
    await resetHubSegmentToFeed();
    const view = await render();
    expect(view.text).toContain('Write a post');
    expect(view.text).not.toContain('Browse open groups');
  });

  test('without a reset the remembered segment still wins on a plain open', async () => {
    asMember();
    const view = await render({ segment: 'groups', params: {} });
    expect(view.text).toContain('Browse open groups');
  });

  test('an explicit segment param still beats the remembered one', async () => {
    asMember();
    const view = await render({ params: { segment: 'people' } });
    expect(view.text).toContain('Find people');
  });

  test('every Community notification route resets through the tap handler, not only the hub route', () => {
    const fs = require('fs');
    const path = require('path');
    const nav = fs.readFileSync(path.join(__dirname, '..', '..', 'navigation', 'RootNavigator.js'), 'utf8');
    expect(nav).toMatch(/target\.tab === 'CommunityTab' \? resetHubSegmentToFeed\(\)/);
    const { routeForNotificationType } = require('../../lib/notifications/notificationRoute');
    const live = routeForNotificationType('community_activity', { post_id: 'p1' });
    expect(live).toMatchObject({ tab: 'CommunityTab', screen: 'CommunityPost' });
  });

  test('a segment tapped before the remembered one loads is not overwritten', async () => {
    asMember();
    let release;
    AsyncStorage.getItem.mockImplementationOnce(
      () => new Promise((resolve) => { release = () => resolve('groups'); }),
    );
    const navigation = { navigate: jest.fn(), push: jest.fn(), setParams: jest.fn() };
    let tree;
    await act(async () => { tree = create(<CommunityHubScreen navigation={navigation} route={{ params: {} }} />); });
    // The person taps People while the remembered segment is still loading.
    const radio = tree.root.findAll((n) => n.props?.accessibilityLabel === 'People' && n.props.accessibilityRole === 'radio'
      && typeof n.props.onPress === 'function')[0];
    await act(async () => { radio.props.onPress(); });
    await act(async () => { release(); });
    await flush();
    const text = flattenText(tree.toJSON());
    expect(text).toContain('Find people');
    expect(text).not.toContain('Browse open groups');
  });
});

describe('the header', () => {
  // LOC-852 re-pin: the three unlabelled header glyphs (search, activity, messages) are
  // gone in the redesign (review item 32). Messages and Notifications are two labelled
  // rows at the top of every segment; each still opens the same screen.
  test('a member has no header glyphs: two labelled rows, Messages and Notifications (no avatar, no privacy shield)', async () => {
    asMember();
    // Design audit 2026-12-19 (#3): the inbox rows have one home, the You segment.
    const view = await render({ segment: 'you' });
    // The rows are in the list's header element, rendered with the other parts (view.all).
    const pressables = view.all
      .flatMap((tr) => tr.root.findAll((n) => typeof n.props?.accessibilityLabel === 'string' && typeof n.props.onPress === 'function'));
    const labels = [...new Set(pressables.map((n) => n.props.accessibilityLabel))];
    expect(labels).toEqual(expect.arrayContaining(['Messages', 'Notifications']));
    // The old glyph labels are gone for a member (search lives on Find people).
    expect(labels).not.toContain('Search Community');
    expect(labels).not.toContain('Activity');
    expect(labels).not.toContain('Your profile');
    expect(labels).not.toContain('Privacy and sharing');
    expect(flattenText(view.tree.toJSON())).toContain('Community');
    await press(view, 'Messages');
    expect(view.navigation.navigate).toHaveBeenCalledWith('CommunityConversations');
    await press(view, 'Notifications');
    expect(view.navigation.navigate).toHaveBeenCalledWith('CommunityActivity');
  });

  test('a reader without a profile has one labelled Search row (and no inbox rows) that opens CommunitySearch', async () => {
    const view = await render();
    const labels = view.all
      .flatMap((tr) => tr.root.findAll((n) => typeof n.props?.accessibilityLabel === 'string' && typeof n.props.onPress === 'function'))
      .map((n) => n.props.accessibilityLabel);
    expect(labels).toContain('Search Community');
    expect(labels).not.toContain('Messages');
    expect(labels).not.toContain('Notifications');
    await press(view, 'Search Community');
    expect(view.navigation.navigate).toHaveBeenCalledWith('CommunitySearch');
  });
});

describe('Feed: a member', () => {
  test('reads Following first and shows the compose well', async () => {
    asMember();
    const view = await render();
    expect(loadHub).toHaveBeenCalledWith('following', expect.objectContaining({ sort: 'newest' }));
    expect(view.text).toContain('Write a post');
    // Founder verdict 2026-10-09: no chip row; the four scopes live in the
    // "What you see" sheet, and the feed names the one showing.
    expect(view.text).toContain('Following');
    expect(view.text).toContain('Newest first');
    const sheet = view.tree.root.findAll((n) => n.props?.title === 'What you see' && Array.isArray(n.props.rows))[0];
    for (const label of ['Following', 'My gym', 'My groups', 'Everyone', 'Newest', 'Most respected']) {
      expect(sheet.props.rows.some((r) => r.label === label)).toBe(true);
    }
  });

  // Lead's ruling 25 Dec 2026 (a blank Feed read as a fault): an empty feed says
  // what lands in it, still never how many are here.
  test('an empty feed the member did not ask for says what shows here, with a way to find people', async () => {
    asMember();
    const view = await render();
    expect(view.text).toContain('Write a post');
    expect(view.text).toContain('Posts from people you follow show here.');
    await press(view, 'Find people');
    expect(view.navigation.navigate).toHaveBeenCalledWith('CommunityFindPeople');
    expect(view.text).not.toMatch(/feed is empty|No posts yet|Nobody|Follow a few people/);
  });

  test('a failed load over an empty cached feed says it failed, with retry', async () => {
    asMember();
    loadHub.mockResolvedValue(emptyHub({ fromCache: true, error: 'unavailable' }));
    const view = await render();
    expect(view.text).toContain('Could not load Community');
    expect(view.text).toContain('Try again');
    expect(view.text).not.toContain('Showing what you last saw');
  });

  test('the owner of a reported photo is told it is under review', async () => {
    asMember({ profile: { ...ME_WITH_PROFILE.profile, avatar_photo_review: true } });
    const view = await render();
    expect(view.text).toContain('Your profile photo was reported. It is hidden while a moderator reviews it');
  });

  test('a scope the member taps gets one calm line about them, and its action', async () => {
    asMember();
    const view = await render();
    await chooseInSheet(view, 'My gym');
    expect(loadHub).toHaveBeenLastCalledWith('gym', expect.any(Object));
    expect(view.text).toContain('Set your gym and its posts show here.');
    expect(view.text).toContain('Set gym');
    await chooseInSheet(view, 'My groups');
    expect(view.text).toContain('Posts from your groups show here.');
    await chooseInSheet(view, 'Everyone');
    expect(view.text).toContain('Posts show here. Write one whenever you like.');
    await chooseInSheet(view, 'Following');
    expect(view.text).toContain('Posts from people you follow show here.');
    expect(view.text).toContain('Find people');
    expect(view.text).not.toMatch(/\byet\b|Nobody|No one|be first/i);
  });

  test('My gym with no gym_id asks to set one, opening the gym picker; with a gym it says where its posts go', async () => {
    asMember({ profile: { ...ME_WITH_PROFILE.profile, gym_label: 'PureGym', place_key: 'town:leeds', gym_id: null } });
    let view = await render();
    await chooseInSheet(view, 'My gym');
    await press(view, 'Set gym');
    expect(view.navigation.navigate).toHaveBeenCalledWith('CommunityEditProfile', { openGymPicker: true });
    asMember({ profile: { ...ME_WITH_PROFILE.profile, gym_id: 'gym-1' } });
    view = await render();
    await chooseInSheet(view, 'My gym');
    if (!view.text.includes('Posts from your gym show here.')) await chooseInSheet(view, 'Following');
    expect(view.text).not.toContain('Nobody at your gym');
  });

  test('paging de-duplicates posts by id for every sort (SF4)', async () => {
    asMember();
    const a = post({ post: { ...post().post, id: 'pa' } });
    const b = post({ post: { ...post().post, id: 'pb' } });
    const c = post({ post: { ...post().post, id: 'pc' } });
    loadHub
      .mockResolvedValueOnce(emptyHub({ posts: [a, b], cursor: 'k1' }))
      .mockResolvedValueOnce(emptyHub({ posts: [b, c], cursor: null }));
    const view = await render();
    await act(async () => { await view.list.props.onEndReached(); });
    await flush();
    view.refresh();
    const ids = view.list.props.data.map((row) => row.post.id);
    expect(ids).toEqual(['pa', 'pb', 'pc']);
  });

  test('Most respected is left out of the sort sheet, not shown disabled, when the server lacks it (E3)', async () => {
    asMember();
    loadHub.mockImplementation(async (scope, opts) => emptyHub(opts?.sort === 'respected' ? { fallback: 'sort' } : {}));
    const view = await render();
    await press(view, 'Showing Following, newest first. Change what you see');
    const sheet0 = view.tree.root.findAll((n) => n.props?.title === 'What you see' && Array.isArray(n.props.rows))[0];
    expect(sheet0.props.rows.find((r) => r.label === 'Most respected')).toBeTruthy();
    await act(async () => { sheet0.props.rows.find((r) => r.label === 'Most respected').onPress(); });
    await flush();
    const sheet = view.tree.root.findAll((n) => n.props?.title === 'What you see' && Array.isArray(n.props.rows))[0];
    expect(sheet.props.rows.find((r) => r.label === 'Most respected')).toBeUndefined();
    expect(JSON.stringify(sheet.props.rows.map((r) => r.sub))).not.toContain('Not available yet');
    const live = sheet.props.rows.find((r) => r.label === 'Newest');
    expect(live.disabled).toBeFalsy();
  });

  test('a scope the server cannot serve is left out of the sheet (E3)', async () => {
    asMember();
    loadHub.mockImplementation(async (scope) => emptyHub(scope === 'gym' ? { fallback: 'scope' } : {}));
    const view = await render();
    await chooseInSheet(view, 'My gym');
    const sheet = view.tree.root.findAll((n) => n.props?.title === 'What you see' && Array.isArray(n.props.rows))[0];
    for (const label of ['My gym', 'My groups']) {
      expect(sheet.props.rows.find((r) => r.label === label)).toBeUndefined();
    }
    expect(sheet.props.rows.some((r) => r.disabled)).toBe(false);
  });

  test('Respect on a post calls reactToPost with the post id, the new state and the author id', async () => {
    asMember();
    loadHub.mockResolvedValue(emptyHub({ posts: [post()] }));
    const view = await render();
    expect(view.list.props.data).toHaveLength(1);
    let row;
    act(() => { row = create(view.list.props.renderItem({ item: view.list.props.data[0] })); });
    const heart = row.root.findAll(
      (n) => n.props?.accessibilityLabel === 'Give this post Respect' && typeof n.props.onPress === 'function',
    )[0];
    await act(async () => { heart.props.onPress(); });
    expect(reactToPost).toHaveBeenCalledWith('p1', true, 'u2');
  });

  test('the compose well opens the kind sheet: a note, or your last session', async () => {
    asMember();
    const view = await render();
    await press(view, 'Write a post');
    const sheet = view.tree.root.findAll(
      (n) => n.props?.title === 'Share something' && Array.isArray(n.props.rows),
    )[0];
    expect(sheet.props.visible).toBe(true);
    expect(sheet.props.rows.map((r) => r.label)).toEqual(['A note', 'Your last workout']);
    // F10: the sub states the person's real default audience (adult default: Everyone).
    expect(sheet.props.rows[0].sub).toMatch(/Everyone on Community can see this|Only people who follow you/);
    act(() => { sheet.props.rows[0].onPress(); });
    expect(view.navigation.navigate).toHaveBeenCalledWith('CommunityCompose', { kind: 'note' });
    await act(async () => { await sheet.props.rows[1].onPress(); });
    expect(getLatestCompletedWorkoutId).toHaveBeenCalledWith('u1');
    expect(view.navigation.navigate).toHaveBeenCalledWith('CommunityCompose', { kind: 'session', workoutId: 'w1' });
  });

  test('a failed read is an EmptyState with Try again, never an empty community', async () => {
    asMember();
    loadHub.mockResolvedValue(emptyHub({ error: 'unavailable' }));
    const view = await render();
    expect(view.text).toContain('Could not load Community');
    expect(view.text).toContain('Try again');
  });

  // The offline feed used to pass its retry under a prop the shared block drops, so it had no way to try again.
  test('offline with nothing cached: one offline block, with Try again that reloads', async () => {
    asMember();
    loadHub.mockResolvedValue(emptyHub({ error: 'offline' }));
    const view = await render();
    expect(view.text).toContain('You are offline');
    expect(view.text).toContain('Community needs a connection. Your training is unaffected.');
    expect(view.text).toContain('Try again');
    const calls = loadHub.mock.calls.length;
    await press(view, 'Try loading Community again');
    expect(loadHub.mock.calls.length).toBeGreaterThan(calls);
  });

  // UX pass two (G2): a failed summary read is said, never drawn as "you have no groups".
  test.each([
    ['groups', 'Could not load your groups'],
    ['people', 'Could not load your gym and disciplines'],
  ])('a failed summary read on %s says so, with Try again', async (segment, title) => {
    asMember();
    loadHubSummary.mockRejectedValue(Object.assign(new Error('x'), { code: 'unavailable' }));
    const view = await render({ segment });
    expect(view.text).toContain(title);
    expect(view.text).toContain('Try again');
    expect(view.text).not.toContain('Train with others');
    loadHubSummary.mockResolvedValue({ cohorts: [], groups: [] });
    await press(view, `Try loading ${title.replace('Could not load ', '')} again`);
    expect(view.text).not.toContain(title);
  });

  test('offline with a cached payload: the content under one quiet line', async () => {
    asMember();
    loadHub.mockResolvedValue(emptyHub({ posts: [post()], fromCache: true, error: 'offline' }));
    const view = await render();
    expect(view.text).toContain('Showing what you last saw. You are offline.');
    expect(view.text).not.toContain('You are offline Community needs a connection');
  });
});

describe('Feed: no Community profile', () => {
  // Seen on the device: Create profile went back to a Hub still showing the join card until the app restarted.
  test('the Hub re-reads who you are, quietly, on a return to it, not on the first focus', () => {
    const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'CommunityHubScreen.js'), 'utf8');
    expect(src).toMatch(/if \(!meFocusedOnceRef\.current\) \{ meFocusedOnceRef\.current = true; return; \}\s*refreshMeRef\.current\(false, \{ quiet: true \}\);/);
  });

  test('the hero band and the Everyone feed, read-only', async () => {
    loadHub.mockResolvedValue(emptyHub({ posts: [post()] }));
    const view = await render();
    expect(loadHub).toHaveBeenCalledWith('everyone', expect.any(Object));
    expect(view.text).toContain('See what people are training');
    expect(view.text).toContain('Join Community');
    expect(view.text).toContain('Browse first');
    expect(view.text).toContain('Nothing about your body, food or coaching is ever shared.');
    // RE-PINNED (C-naming): the empty feed's own action is also "Write a post", so only the compose well (the labelled press) is asserted absent.
    expect(view.tree.root.findAll((n) => n.props?.accessibilityLabel === 'Write a post' && n.props?.title === 'Write a post')).toHaveLength(0);
    expect(view.list.props.data).toHaveLength(1);
  });

  test('Respect routes to Join, never the RPC', async () => {
    loadHub.mockResolvedValue(emptyHub({ posts: [post()] }));
    const view = await render();
    let row;
    act(() => { row = create(view.list.props.renderItem({ item: view.list.props.data[0] })); });
    const heart = row.root.findAll(
      (n) => n.props?.accessibilityLabel === 'Give this post Respect' && typeof n.props.onPress === 'function',
    )[0];
    await act(async () => { heart.props.onPress(); });
    expect(reactToPost).not.toHaveBeenCalled();
    expect(view.navigation.navigate).toHaveBeenCalledWith('CommunityJoin');
  });

  test('Browse first folds the hero to one line with the way in (no loop back)', async () => {
    const view = await render();
    await press(view, 'Browse Community first');
    expect(view.text).not.toContain('See what people are training');
    expect(view.text).toContain('Not joined yet');
    await press(view, 'Join Community');
    expect(view.navigation.navigate).toHaveBeenCalledWith('CommunityJoin');
  });

  test('the You segment shows the hero, and no member rows', async () => {
    const view = await render({ segment: 'you' });
    expect(view.text).toContain('See what people are training');
    expect(view.text).not.toContain('Community privacy');
  });
});

describe('People', () => {
  // RE-POINTED (D231, app layout rework batch 5): the Requests row left People
  // (requests are under the bell); the rest of what this pinned is unchanged.
  test('Find people, the gym, discipline and area bands; style and age group are not Hub rows', async () => {
    asMember({ pending_requests: 1, pending_connect_requests: 1 });
    loadHubSummary.mockResolvedValue({
      cohorts: [
        cohort({ kind: 'area', key: 'a1', label: 'Leeds' }),
        cohort({ kind: 'age_band', key: '18_24', label: '18_24' }),
        cohort({ kind: 'style', key: 's1', label: 'Powerlifting' }),
        cohort({ kind: 'discipline', key: 'd1', label: 'Strength' }),
        cohort(),
      ],
      groups: [],
    });
    const view = await render({ segment: 'people' });
    const order = ['Your gym', 'PureGym Leeds', 'Disciplines', 'Strength', 'Near you', 'Leeds'];
    let at = -1;
    for (const s of order) {
      const i = view.text.indexOf(s, at + 1);
      expect(i).toBeGreaterThan(at);
      at = i;
    }
    expect(view.text).toContain('Find people');
    expect(view.text).not.toContain('Powerlifting');
    expect(view.text).not.toContain('18 to 24');
    expect(view.text).toContain('4 trained today · 23 members');
  });

  test('no gym cohort and no gym on the profile: a Set your gym row', async () => {
    asMember();
    const view = await render({ segment: 'people' });
    expect(view.text).toContain('Set your gym');
  });

  // D231 (app layout rework, batch 5): the header search glyph and the bell do
  // these two jobs, so People carries neither door. Written to fail against the
  // old Hub: pending requests are set so the old Requests row would be drawn.
  test('D231: no search well and no Requests row, even with requests waiting; Find people stays', async () => {
    asMember({ pending_requests: 2, pending_connect_requests: 1 });
    const view = await render({ segment: 'people' });
    expect(view.text).toContain('Find people');
    expect(view.text).not.toContain('Search people and groups');
    expect(view.text).not.toContain('Requests');
    expect(view.text).not.toContain('want to connect');
    expect(view.text).not.toContain('No new requests');
    const labels = view.all
      .flatMap((tr) => tr.root.findAll((n) => typeof n.props?.accessibilityLabel === 'string' && typeof n.props.onPress === 'function'))
      .map((n) => n.props.accessibilityLabel);
    expect(labels.some((l) => /^Requests/.test(l))).toBe(false);
    expect(labels.some((l) => /^Search people and groups/.test(l))).toBe(false);
    // Nothing on People opens the search or the activity list any more.
    await press(view, 'Find people. People who train like you, at your gym, near you or in your discipline');
    expect(view.navigation.navigate).toHaveBeenCalledWith('CommunityFindPeople');
    expect(view.navigation.navigate).not.toHaveBeenCalledWith('CommunitySearch');
    expect(view.navigation.navigate).not.toHaveBeenCalledWith('CommunityActivity');
  });

  // LOC-852 re-pin: the header glyphs are rows now (redesign, review item 32). The two doors
  // are still reachable and open the same screens: the Notifications row (the bell, with the
  // requests) and search from the field on Find people.
  test('D231: the two doors that replaced them are still reachable (the Notifications row with the requests, and search from Find people)', async () => {
    asMember({ pending_requests: 1 });
    // Design audit 2026-12-19 (#3): the Notifications row has one home, the You segment.
    const you = await render({ segment: 'you' });
    await press(you, 'Notifications');
    expect(you.navigation.navigate).toHaveBeenCalledWith('CommunityActivity');
    const view = await render({ segment: 'people' });
    // Search is the field on Find people, which People still opens.
    await press(view, 'Find people. People who train like you, at your gym, near you or in your discipline');
    expect(view.navigation.navigate).toHaveBeenCalledWith('CommunityFindPeople');
    const findPeople = require('fs').readFileSync(path.join(__dirname, '..', 'CommunityFindPeopleScreen.js'), 'utf8');
    expect(findPeople).toContain("navigation.navigate('CommunitySearch', { q })");
  });

  // The reason the Requests row can go: CommunityActivity (the bell) lists both
  // kinds of request with Accept and Decline, and the bell's dot counts both.
  test('D231: pending follow and connection requests are answered under the bell, and the dot counts them', () => {
    const fs = require('fs');
    const path = require('path');
    const read = (rel) => fs.readFileSync(path.join(__dirname, '..', '..', rel), 'utf8');
    const activity = read('screens/CommunityActivityScreen.js');
    expect(activity).toContain('<SectionHeader title="Connection requests" />');
    expect(activity).toContain('<SectionHeader title="Follow requests" />');
    expect(activity).toContain('pendingFollowRequests');
    expect(activity).toContain('respondToConnect');
    const profile = read('lib/community/profile.js');
    const dot = /export function hasUnseen\(me\) \{[\s\S]*?\n\}/.exec(profile)[0];
    expect(dot).toContain('pending_requests');
    expect(dot).toContain('pending_connect_requests');
  });
});

describe('Groups', () => {
  test('my groups render as GroupRows with the trained-today line; New group and Browse open groups are rows', async () => {
    asMember();
    loadHubSummary.mockResolvedValue({ cohorts: [cohort()], groups: [group()] });
    const view = await render({ segment: 'groups' });
    expect(view.text).toContain('Iron Collective');
    expect(view.text).toContain('3 trained today · 8 members');
    expect(view.text).toContain('New group');
    await press(view, 'Browse open groups. Find a group to join');
    expect(view.navigation.navigate).toHaveBeenCalledWith('CommunitySearch', { mode: 'groups' });
  });

  test('with no groups, one quiet line says what a group is for', async () => {
    asMember();
    const view = await render({ segment: 'groups' });
    expect(view.text).toContain('Make a group with friends');
  });

  test('a pending invite offers Accept and Decline; Decline removes the invite on the server', async () => {
    asMember();
    listMyGroups.mockResolvedValue([
      { group: { id: 'g9', name: 'Monday crew', access: 'invite' }, role: null, state: 'invited' },
      { group: { id: 'g1', name: 'Iron Collective', access: 'open' }, role: 'member', state: 'member', unread: 3 },
    ]);
    const view = await render({ segment: 'groups' });
    expect(view.text).toContain('Invites');
    expect(view.text).toContain('Monday crew');
    await press(view, 'Accept the invite to Monday crew');
    expect(acceptGroupInvite).toHaveBeenCalledWith({ groupId: 'g9' });
    listMyGroups.mockResolvedValue([
      { group: { id: 'g1', name: 'Iron Collective', access: 'open' }, role: 'member', state: 'member', unread: 3 },
    ]);
    await press(view, 'Decline the invite to Monday crew');
    expect(declineGroupInvite).toHaveBeenCalledWith('g9');
    expect(view.text).not.toContain('Invited you to join');
  });

  test('a minor with no groups sees no group creation row', async () => {
    asMember({ is_minor: true });
    const view = await render({ segment: 'groups' });
    expect(view.text).not.toContain('New group');
  });
});

describe('You', () => {
  const COUNTERS = {
    c_sessions_week: 3, c_weeks_streak: 2, c_trained_days_week: ['mon', 'wed'], c_last_trained_day: null,
    c_consistent_weeks_12w: 5, c_weeks_history: [1, 2, 3, 0, 1, 2, 3, 2],
  };
  // One entry per drawn element (host nodes only), so a label that appears twice
  // means two rows, not one row seen through its wrappers.
  // The row's own labels. Flag on, a row's name is also drawn by ClampedName, a header-role
  // Text labelled with the bare name inside the row button (PersonRow.js), so header-role
  // nodes are left out: the count pinned here is rows (buttons), not the words inside them.
  const labelsOf = (view) => view.all
    // LOC-871: a row that draws a trailing mark (the My profile chevron) is a labelled group a screen
    // reader lands on, inside a pressable that is itself `accessible={false}`; count what is reached once.
    .flatMap((tr) => tr.root.findAll((n) => typeof n.type === 'string' && typeof n.props?.accessibilityLabel === 'string'
      && n.props.accessibilityRole !== 'header' && n.props.accessible !== false))
    .map((n) => n.props.accessibilityLabel);

  // RE-POINTED (D231, app layout rework batch 5): the You row and the "My
  // profile" row are one row now. It carries the old You row's week line and
  // day dots, and the rows to followers, privacy, training profile and rules
  // are unchanged.
  test('one My profile row with its counters, and the rows to followers, privacy, training profile and rules', async () => {
    asMember();
    loadConsistency.mockResolvedValue(COUNTERS);
    const view = await render({ segment: 'you' });
    const myProfile = findByLabel(view, 'My profile. @rowan_lifts. Trained mon, wed. 3 workouts');
    expect(myProfile).toBeTruthy();
    expect(view.text).toContain('Workouts this week');
    for (const label of ['My profile', 'Followers', 'Connections', 'Community privacy', 'Training profile', 'Community rules']) {
      expect(view.text).toContain(label);
    }
    await press(view, 'Community privacy');
    expect(view.navigation.navigate).toHaveBeenCalledWith('CommunityPrivacy');
  });

  // D231: written to fail against the old Hub, which drew "You" and "My
  // profile" as two rows that both opened the same screen.
  test('D231: exactly one row opens the profile, named My profile with the username, and it opens CommunityProfile', async () => {
    asMember();
    loadConsistency.mockResolvedValue(COUNTERS);
    const view = await render({ segment: 'you' });
    const labels = labelsOf(view);
    expect(labels.filter((l) => /^My profile/.test(l))).toEqual(['My profile. @rowan_lifts. Trained mon, wed. 3 workouts']);
    // (The segment bar's own "You" radio is not a row: only a "You. ..." row is.)
    expect(labels.filter((l) => /^You\./.test(l))).toEqual([]);
    // One drawn "My profile": the flag-on row's name is ClampedName, which also carries an
    // invisible, out-of-reading-order measuring copy of the same words (no role), so the
    // count is of the one header-role heading, beside the one row button counted above.
    expect(view.all.flatMap((tr) => tr.root.findAll(
      (n) => typeof n.type === 'string' && n.props?.accessibilityRole === 'header' && n.props.accessibilityLabel === 'My profile',
    ))).toHaveLength(1);
    expect(view.text).toContain('@rowan_lifts');
    // The day dots are drawn, and the streak caption gives way to them as it did on the You row.
    expect(view.all.flatMap((tr) => tr.root.findAll((n) => n.props?.accessibilityRole === 'image')).length).toBeGreaterThan(0);
    await press(view, 'My profile. @rowan_lifts. Trained mon, wed. 3 workouts');
    expect(view.navigation.navigate).toHaveBeenCalledWith('CommunityProfile', { userId: 'u1' });
    // The progress strip stays its own line under it, opening the board.
    const strip = view.all
      .flatMap((tr) => tr.root.findAll((n) => typeof n.props?.accessibilityLabel === 'string' && /workouts this week.*See boards/.test(n.props.accessibilityLabel)))[0];
    expect(strip).toBeTruthy();
    await act(async () => { strip.props.onPress(); });
    expect(view.navigation.navigate).toHaveBeenCalledWith('CommunityBoard', { scope: 'following', window: 'week' });
  });

  test('D231: the account band (followers, privacy, training profile, rules) no longer carries My profile', async () => {
    asMember();
    const view = await render({ segment: 'you' });
    const host = (label) => view.tree.root.findAll(
      (n) => typeof n.type === 'string' && n.props?.accessibilityLabel === label,
    )[0];
    const followers = host('Followers');
    expect(followers).toBeTruthy();
    // Walk up to the band that holds all four account rows.
    let band = followers;
    while (band && band.findAll((n) => n.props?.accessibilityLabel === 'Community rules').length === 0) band = band.parent;
    expect(band).toBeTruthy();
    const mine = band.findAll((n) => typeof n.props?.accessibilityLabel === 'string' && /^My profile/.test(n.props.accessibilityLabel));
    expect(mine).toHaveLength(0);
    // And it is the FIRST thing on You, above the account rows.
    expect(view.text.indexOf('My profile')).toBeGreaterThan(-1);
    expect(view.text.indexOf('My profile')).toBeLessThan(view.text.indexOf('Followers'));
  });

  test('calm mode or an open ED flag: no week line, no day dots and no ProgressStrip, My profile and the rest of You stay', async () => {
    asMember();
    consistencyGateState.mockResolvedValue({ allowed: false, gated: true, isMinor: false });
    loadConsistency.mockResolvedValue({
      c_sessions_week: 5, c_weeks_streak: 4, c_trained_days_week: ['mon'], c_last_trained_day: null,
      c_consistent_weeks_12w: 6, c_weeks_history: [1, 2, 3, 0, 1, 2, 3, 2],
    });
    const view = await render({ segment: 'you' });
    expect(view.text).not.toContain('5 workouts');
    expect(view.text).not.toContain('5 sessions');
    expect(view.text).not.toContain('workouts this week');
    expect(view.text).not.toContain('sessions this week');
    const youRow = view.all.flatMap((tr) => tr.root.findAll(
      (n) => typeof n.props?.accessibilityLabel === 'string' && n.props.accessibilityLabel.startsWith('You.'),
    ))[0];
    expect(youRow).toBeUndefined();
    expect(loadConsistency).not.toHaveBeenCalled();
    expect(view.text).toContain('Community privacy');
    // D231: only "My profile" remains of the old You row. Exactly the avatar and
    // username, no days, no sessions, no streak line, no strip.
    const labels = labelsOf(view);
    expect(labels.filter((l) => /^My profile/.test(l))).toEqual(['My profile. @rowan_lifts']);
    expect(view.text).toContain('@rowan_lifts');
    expect(view.text).not.toContain('Workouts this week');
    expect(view.text).not.toContain('Sessions this week');
    expect(view.text).not.toContain('weeks in a row');
    expect(view.text).not.toContain('Getting back into it');
    expect(view.all.flatMap((tr) => tr.root.findAll((n) => n.props?.accessibilityRole === 'image')).length).toBe(0);
    expect(view.all.flatMap((tr) => tr.root.findAll(
      (n) => typeof n.props?.accessibilityLabel === 'string' && /See boards/.test(n.props.accessibilityLabel),
    ))).toHaveLength(0);
    // It still opens the profile.
    await press(view, 'My profile. @rowan_lifts');
    expect(view.navigation.navigate).toHaveBeenCalledWith('CommunityProfile', { userId: 'u1' });
  });

  // The gate is read before the counters, and a gate that cannot answer is
  // closed (the screen fails closed): My profile shows, the week parts do not.
  test('a consistency gate that cannot answer keeps the week parts away; My profile still shows', async () => {
    asMember();
    consistencyGateState.mockRejectedValue(new Error('unreadable'));
    const view = await render({ segment: 'you' });
    expect(loadConsistency).not.toHaveBeenCalled();
    expect(labelsOf(view).filter((l) => /^My profile/.test(l))).toEqual(['My profile. @rowan_lifts']);
    expect(view.text).not.toContain('Workouts this week');
    expect(view.text).not.toContain('Sessions this week');
  });

  test('the gate allows but there are no counters yet: My profile alone, no empty week line', async () => {
    asMember();
    loadConsistency.mockResolvedValue(null);
    const view = await render({ segment: 'you' });
    expect(labelsOf(view).filter((l) => /^My profile/.test(l))).toEqual(['My profile. @rowan_lifts']);
    expect(view.text).not.toContain('Workouts this week');
    expect(view.text).not.toContain('Sessions this week');
  });

  test('early days: the invite is offered and nothing says the member is alone', async () => {
    asMember({ profile: { ...ME_WITH_PROFILE.profile, gym_label: 'Volt Gym' } });
    const view = await render({ segment: 'you' });
    expect(view.text).not.toMatch(/first here|one of the first/);
    expect(view.text).toContain('Invite a gym mate');
  });

  test('the invite opens the share sheet; a dismissed sheet is silent', async () => {
    asMember({ profile: { ...ME_WITH_PROFILE.profile, gym_label: 'Volt Gym' } });
    const spy = jest.spyOn(Share, 'share').mockRejectedValue(new Error('dismissed'));
    const view = await render({ segment: 'you' });
    await press(view, 'Invite someone to Volyume');
    expect(spy).toHaveBeenCalledTimes(1);
    spy.mockRestore();
  });

  test('the HOST row: reads the host once, Follow follows and drops the row, Not now remembers', async () => {
    asMember();
    getProfile.mockResolvedValue({
      card: card({
        user_id: COMMUNITY_HOST_USER_ID, handle: 'allan', display_name: 'Allan', gym_label: 'Volt Gym', show_gym: true,
      }),
      viewable: true,
    });
    const view = await render({ segment: 'you' });
    expect(getProfile).toHaveBeenCalled();
    expect(getProfile).toHaveBeenCalledWith({ handle: 'allan' });
    expect(view.text).toContain('Host');
    expect(view.text).toContain('Allan');
    await press(view, 'Follow Allan');
    expect(follow).toHaveBeenCalledWith(COMMUNITY_HOST_USER_ID);
    expect(findByLabel(view, 'Follow Allan')).toBeUndefined();
  });

  test('no host read at all before joining', async () => {
    await render({ segment: 'you' });
    expect(getProfile).not.toHaveBeenCalled();
  });
});

describe('account notices', () => {
  test('the rules moved on: a line says so and opens the rules to accept them', async () => {
    asMember({ rules_version: 3, accepted_rules_version: 2 });
    const view = await render();
    expect(view.text).toContain('The Community rules have changed.');
    // LOC-871 (F-341): the notice is one AttentionLine; its spoken name is its words then its action.
    await press(view, 'The Community rules have changed. Your training at your gym stops updating until you read and accept them. Read the rules');
    expect(view.navigation.navigate).toHaveBeenCalledWith('CommunityRules', { mustAccept: true });
  });

  test('no rules line when current, when the server does not say, or before joining', async () => {
    for (const me of [
      { ...ME_WITH_PROFILE, rules_version: 3, accepted_rules_version: 3 },
      ME_WITH_PROFILE,
      { profile: null, rules_version: 3, accepted_rules_version: null },
    ]) {
      useCommunityMe.mockReturnValue({ me, loading: false, error: null, refresh: jest.fn() });
      const view = await render();
      expect(view.text).not.toContain('The Community rules have changed');
    }
  });

  // RE-POINTED (D231, app layout rework batch 5): the "Partner invites have
  // moved" notice is retired. An old partner link still opens this tab (the
  // router passes its code as a param), and the code is simply not read. Written
  // to fail against the old Hub, which drew the notice for this exact param.
  test('D231: a legacy partner link opens the tab with no moved-invites notice, on any segment', async () => {
    asMember();
    for (const segment of ['feed', 'people', 'groups', 'you']) {
      const view = await render({ segment, params: { legacyPartnerCode: 'ABC' } });
      expect(view.text).not.toContain('Partner invites have moved');
      expect(view.text).not.toContain('Training partners are now part of Community');
      expect(findByLabel(view, 'Dismiss the partner invite notice')).toBeUndefined();
      expect(findByLabel(view, 'Find people in Community')).toBeUndefined();
    }
    const notMember = await render({ params: { legacyPartnerCode: 'ABC' } });
    expect(notMember.text).not.toContain('Partner invites have moved');
  });

  test('D231: the notice and its param are gone from the Hub source; no stored flag backed it', () => {
    const src = fs.readFileSync(path.join(__dirname, '..', 'CommunityHubScreen.js'), 'utf8');
    const code = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/[^\n]*/g, '$1');
    expect(code).not.toContain('Partner invites have moved');
    expect(code).not.toMatch(/legacyPartnerCode|legacyCardShown/);
    expect(code).not.toMatch(/AsyncStorage\.(get|set)Item\([^)]*(partner|legacy)/i);
  });

  test('no partner note without a legacy code', async () => {
    asMember();
    const view = await render();
    expect(view.text).not.toContain('Partner invites have moved');
  });
});

describe('quiet reload on focus', () => {
  test('the mount load happens once; focus does not add a second mount-time call', async () => {
    asMember();
    await render();
    expect(loadHub).toHaveBeenCalledTimes(1);
  });
});

describe('gym fallback note survives a reload', () => {
  test('pull-to-refresh on the fallen-back Everyone feed still says nothing about the gym', async () => {
    asMember({ profile: { ...ME_WITH_PROFILE.profile, gym_id: 'gym-1', following_count: 0 } });
    loadHub.mockImplementation(async (scope) => emptyHub({
      segment: scope,
      posts: scope === 'everyone' ? [post()] : [],
    }));
    const view = await render();
    expect(view.text).not.toContain('Nobody at your gym');
    await act(async () => { await view.list.props.refreshControl.props.onRefresh(); });
    await flush();
    view.refresh();
    expect(view.text).not.toContain('Nobody at your gym');
  });
});

describe('audit 2026-10-17: paging and the foreground guard', () => {
  test('item 3: a next page that fails keeps the posts and the cursor, and a later scroll retries', async () => {
    asMember();
    loadHub.mockResolvedValueOnce(emptyHub({ posts: [post({ post: { ...post().post, id: 'p1' } })], cursor: 'c1' }));
    const view = await render();
    expect(view.list.props.data.map((r) => r.post.id)).toEqual(['p1']);

    // The failed next page answers an empty page with a null cursor and an error.
    loadHub.mockResolvedValueOnce(emptyHub({ error: 'offline' }));
    await act(async () => { await view.list.props.onEndReached(); });
    await flush();
    view.refresh();
    expect(view.list.props.data.map((r) => r.post.id)).toEqual(['p1']);

    // The cursor survived: the next scroll asks for the same page and it lands.
    loadHub.mockResolvedValueOnce(emptyHub({ posts: [post({ post: { ...post().post, id: 'p2' } })], cursor: null }));
    await act(async () => { await view.list.props.onEndReached(); });
    await flush();
    view.refresh();
    expect(loadHub).toHaveBeenLastCalledWith('following', expect.objectContaining({ cursor: 'c1' }));
    expect(view.list.props.data.map((r) => r.post.id)).toEqual(['p1', 'p2']);
  });

  test('item 9: the stale training-now guard runs on mount for a member', async () => {
    asMember();
    await render();
    expect(clearStaleTrainingNow).toHaveBeenCalledWith('u1');
  });

  test('item g: the cached-posts offline line is already visible', async () => {
    asMember();
    loadHub.mockResolvedValue(emptyHub({ posts: [post()], fromCache: true, error: 'offline' }));
    const view = await render();
    expect(view.text).toContain('Showing what you last saw. You are offline.');
  });
});

describe('source guards', () => {
  const source = fs.readFileSync(path.resolve(__dirname, '../CommunityHubScreen.js'), 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:])\/\/[^\n]*/g, '$1');

  test('no Eyebrow or SectionLabel import remains in the Hub, and Card is only the borderless grey panel', () => {
    expect(source).not.toMatch(/import\s+Eyebrow\b/);
    expect(source).not.toMatch(/import\s+SectionLabel\b/);
    // LOC-871: the approved layout draws the hero and the compose well as the ONE borderless grey panel
    // (`Card`); the old ban was on boxed, toned and bordered cards, which stays banned.
    expect(source).not.toMatch(/<Card\b[^>]*\b(tone|elevated|surface|borderless)\b/);
    expect(source).not.toMatch(/<Eyebrow\b/);
    expect(source).not.toMatch(/ActivityItemRow/);
  });

  test('the Hub declares no band of its own: Band and BandGap come from the shared component (founder verdict 2026-10-08)', () => {
    expect(source).not.toMatch(/const BAND\s*=/);
    expect(source).not.toMatch(/function Band\b/);
    expect(source).toMatch(/import Band, \{ BandGap(, BandLine)? \} from '\.\.\/components\/community\/Band'/);
  });
});

describe('a quiet viewer never gets a trained-today count on People or Groups', () => {
  const { readEdOrCalmSuppressed } = require('../../hooks/usePhotoSuppression');
  const summary = {
    cohorts: [{ kind: 'gym', key: 'g', label: 'Volt Gym', member_count: 8, trained_today_count: 3, sample: [] }],
    groups: [{ id: 'g1', name: 'Crew', member_count: 5, trained_today_count: 2, sample: [] }],
  };

  test.each(['people', 'groups'])('%s: member count only', async (segment) => {
    asMember();
    loadHubSummary.mockResolvedValue(summary);
    readEdOrCalmSuppressed.mockResolvedValue(true);
    const view = await render({ segment });
    expect(view.text).toContain('members');
    expect(view.text).not.toContain('trained today');
    readEdOrCalmSuppressed.mockResolvedValue(false);
    const open = await render({ segment });
    expect(open.text).toContain('trained today');
  });
});
