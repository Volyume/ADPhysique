/**
 * CommunityHubScreen with the redesign on (LOC-742 Step 9, plan section 3;
 * review items 32 to 35). The old Hub's own state matrix is
 * `CommunityHub.states.test.js` and runs with the flag off; this file renders
 * the SAME screen with the redesign palette and pins what the approved design
 * asks of it:
 *
 *   - item 32: no header glyphs; Messages and Notifications are two labelled
 *     rows under every segment, with the S14 count and dot only when something
 *     is new, and nothing at zero; the Groups segment carries a dot when a
 *     group chat has unread messages;
 *   - item 32: the empty Groups state is "Train with others", its purpose line
 *     and a dark New group button (not a list row); a minor sees no New group;
 *   - item 33: the empty Feed's action is an outlined button, a real control
 *     (the old screen has a bare text action);
 *   - item 34: no zero count on a People or Groups row;
 *   - the reader without a profile sees no inbox rows (there is nothing to read).
 *
 * The client library is mocked as in the old suite: this is about what the
 * screen composes, not the RPC.
 */

import fs from 'fs';
import path from 'path';
import { create, act } from 'react-test-renderer';
import { StyleSheet } from 'react-native';


// The redesign palette for every component that reads the live theme.
jest.mock('../../hooks/useTheme', () => ({
  __esModule: true,
  default: () => require('../../styles/theme').resolveTheme({ redesign: true, theme: 'dark' }),
}));
jest.mock('react-native-svg', () => {
  const React = require('react');
  const mk = (name) => (props) => React.createElement(name, props, props.children);
  return { __esModule: true, Svg: mk('Svg'), Path: mk('Path'), G: mk('G'), Circle: mk('Circle'), Rect: mk('Rect'), Line: mk('Line'), default: mk('Svg') };
});
jest.mock('react-native-safe-area-context', () => ({ SafeAreaView: ({ children }) => children }));
jest.mock('@expo/vector-icons/Ionicons', () => () => null);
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
  metricLabel: (window, n) => (Number(n) === 1 ? '1 session' : `${Number(n) || 0} sessions`),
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
import {
  loadHub, loadHubSummary, consistencyGateState, loadConsistency, readHostDismissed, listMyGroups,
} from '../../lib/community';
import useCommunityMe from '../../hooks/useCommunityMe';
import CommunityHubScreen, { _resetHostCacheForTests, HUB_SEGMENT_KEY } from '../CommunityHubScreen';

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

const withMarks = ({ unseen = 0, activity = 0 } = {}) => {
  // `hasUnseen` and `hasUnreadMessages` are fixed mocks in the shared mock block; the screen reads them
  // through the barrel, so set what they answer for this test.
  const community = require('../../lib/community');
  community.hasUnseen = () => activity > 0;
  community.hasUnreadMessages = () => unseen > 0;
  asMember({ unseen_messages: unseen, unseen_activity: activity });
};

// PressableCard hands its style on as an array or an index-keyed object; merge later over earlier.
const mergeStyle = (st) => {
  if (!st) return {};
  if (Array.isArray(st)) return st.reduce((acc, x) => ({ ...acc, ...mergeStyle(x) }), {});
  const keys = Object.keys(st);
  if (keys.length && keys.every((k) => /^\d+$/.test(k))) return keys.reduce((acc, k) => ({ ...acc, ...mergeStyle(st[k]) }), {});
  return StyleSheet.flatten(st) || {};
};
const countBadges = (view) => view.all.flatMap((tr) => tr.root.findAll((n) => typeof n.type === 'string' && n.props?.testID === 'count-badge')).length;
// The segment row measures itself on the phone; give it the width a 360 dp phone reports.
async function layOut(view) {
  const rows = view.tree.root.findAll((n) => typeof n.props?.onLayout === 'function' && n.type === 'View');
  await act(async () => { rows.forEach((n) => n.props.onLayout({ nativeEvent: { layout: { width: 360, height: 48 } } })); });
}

const labelsOf = (view) => view.all
  .flatMap((tr) => tr.root.findAll((n) => typeof n.props?.accessibilityLabel === 'string' && typeof n.props.onPress === 'function'))
  .map((n) => n.props.accessibilityLabel);

describe('the header and the inbox rows (item 32)', () => {
  test('a member has no header glyphs: nothing named Search Community, Activity or the old Messages glyph', async () => {
    withMarks();
    const view = await render();
    const labels = labelsOf(view);
    expect(labels).not.toContain('Search Community');
    expect(labels).not.toContain('Activity');
    expect(flattenText(view.tree.toJSON())).toContain('Community');
  });

  // Design audit 2026-12-19 (#3): the inbox rows were repeated at the foot of all four segments (4 copies of the
  // same two rows). A member now has them once, on You; the other segments no longer repeat them.
  test('Messages and Notifications are labelled rows with one home, on You', async () => {
    for (const segment of ['feed', 'people', 'groups', 'you']) {
      withMarks();
      const view = await render({ segment });
      const labels = labelsOf(view);
      if (segment === 'you') {
        expect(labels).toContain('Messages');
        expect(labels).toContain('Notifications');
      } else {
        expect(labels).not.toContain('Messages');
        expect(labels).not.toContain('Notifications');
      }
    }
  });

  test('nothing new: no count and no dot anywhere, and the spoken labels are the plain names', async () => {
    withMarks();
    const view = await render({ segment: 'you' });
    expect(countBadges(view)).toBe(0);
    expect(labelsOf(view)).toEqual(expect.arrayContaining(['Messages', 'Notifications']));
    expect(labelsOf(view).some((l) => /unread|new activity/.test(l))).toBe(false);
  });

  test('unread messages and new activity: a count on Messages, a dot on Notifications, both spoken', async () => {
    withMarks({ unseen: 4, activity: 2 });
    const view = await render({ segment: 'you' });
    const labels = labelsOf(view);
    expect(labels).toContain('Messages, 4 unread');
    expect(labels).toContain('Notifications, new activity');
    expect(countBadges(view)).toBe(1);
  });

  test('the rows open Messages and Notifications', async () => {
    withMarks();
    const view = await render({ segment: 'you' });
    await press(view, 'Messages');
    expect(view.navigation.navigate).toHaveBeenCalledWith('CommunityConversations');
    await press(view, 'Notifications');
    expect(view.navigation.navigate).toHaveBeenCalledWith('CommunityActivity');
  });

  test('a reader without a profile has no inbox rows', async () => {
    useCommunityMe.mockReturnValue({ me: { profile: null }, loading: false, error: null, refresh: jest.fn() });
    const view = await render();
    const labels = labelsOf(view);
    expect(labels).not.toContain('Messages');
    expect(labels).not.toContain('Notifications');
  });

  test('a reader without a profile can still open Search, by a labelled row (the header glyph is gone)', async () => {
    useCommunityMe.mockReturnValue({ me: { profile: null }, loading: false, error: null, refresh: jest.fn() });
    const view = await render();
    const labels = labelsOf(view);
    expect(labels).not.toContain('Search Community, glyph');
    expect(labels).toContain('Search Community');
    await press(view, 'Search Community');
    expect(view.navigation.navigate).toHaveBeenCalledWith('CommunitySearch');
    // The same holds on every segment the reader can see.
    for (const segment of ['feed', 'people']) {
      useCommunityMe.mockReturnValue({ me: { profile: null }, loading: false, error: null, refresh: jest.fn() });
      const v = await render({ segment });
      expect(labelsOf(v)).toContain('Search Community');
    }
  });

  test('a member has no Search row (Find people carries the search field)', async () => {
    withMarks();
    const view = await render();
    expect(labelsOf(view)).not.toContain('Search Community');
  });

  test('the Groups dot is read on entry and on focus, and switching to People does not read again', async () => {
    withMarks();
    listMyGroups.mockResolvedValue([]);
    const view = await render({ segment: 'feed' });
    expect(listMyGroups).toHaveBeenCalledTimes(1);
    const people = view.tree.root.findAll((n) => n.props?.accessibilityRole === 'radio' && n.props.accessibilityLabel === 'People' && typeof n.props.onPress === 'function')[0];
    await act(async () => { people.props.onPress(); });
    await flush();
    expect(listMyGroups).toHaveBeenCalledTimes(1);
  });

  test('the Groups segment carries a dot only when a group chat has unread messages (S14)', async () => {
    withMarks();
    listMyGroups.mockResolvedValue([
      { group: { id: 'g1', name: 'Iron Collective', access: 'open' }, role: 'member', state: 'member', unread: 3 },
    ]);
    const unread = await render();
    await layOut(unread);
    const dotted = unread.tree.root.findAll((n) => n.props?.pointerEvents === 'none');
    expect(dotted.length).toBeGreaterThan(0);

    listMyGroups.mockResolvedValue([
      { group: { id: 'g1', name: 'Iron Collective', access: 'open' }, role: 'member', state: 'member', unread: 0 },
    ]);
    const quiet = await render();
    await layOut(quiet);
    expect(quiet.tree.root.findAll((n) => n.props?.pointerEvents === 'none')).toHaveLength(0);
  });
});

describe('the empty Groups state (item 32)', () => {
  test('"Train with others", the purpose line and a dark New group button, not a list row', async () => {
    withMarks();
    const view = await render({ segment: 'groups' });
    expect(view.text).toContain('Train with others');
    expect(view.text).toContain('Make a group with friends');
    // One New group, and it is a button (the old screen draws it as an entry row beside Browse).
    const button = view.tree.root.findAll((n) => n.props?.accessibilityLabel === 'New group' && typeof n.props.onPress === 'function');
    expect(button.length).toBeGreaterThan(0);
    expect(view.text.split('New group').length - 1).toBe(1);
    expect(labelsOf(view)).not.toContain('New group. Train together and see each other\'s weeks');
    await press(view, 'New group');
    expect(view.navigation.navigate).toHaveBeenCalledWith('CommunityGroupCreate');
    // The button is the screen's one charcoal fill (the redesign's primary).
    const fill = mergeStyle(view.tree.root.findAll((n) => typeof n.type === 'string' && n.props?.accessibilityLabel === 'New group' && n.props.style)[0].props.style).backgroundColor;
    expect(fill).toBe(require('../../styles/theme').resolveTheme({ redesign: true, theme: 'dark' }).colors.primaryFill);
    // Browse open groups stays.
    expect(view.text).toContain('Browse open groups');
  });

  test('a member with a group sees My groups and the New group row, not the empty block', async () => {
    withMarks();
    loadHubSummary.mockResolvedValue({ cohorts: [], groups: [group()] });
    const view = await render({ segment: 'groups' });
    expect(view.text).not.toContain('Train with others');
    expect(view.text).toContain('My groups');
    expect(view.text).toContain('Iron Collective');
    expect(view.text).toContain('New group');
  });

  test('a minor with no groups sees no New group and no empty block', async () => {
    asMember({ is_minor: true });
    const view = await render({ segment: 'groups' });
    expect(view.text).not.toContain('New group');
    expect(view.text).not.toContain('Train with others');
  });
});

// Founder ruling 22 Dec 2026: the two inbox rows come to the top of every
// segment while something is unread, and stay on You otherwise.
describe('unread messages or activity bring the inbox rows to every segment', () => {
  test.each(['feed', 'people', 'groups', 'you'])('%s shows each row exactly once', async (segment) => {
    withMarks({ unseen: 1 });
    const view = await render({ segment });
    expect(labelsOf(view)).toContain('Messages, 1 unread');
    const HubInboxRows = require('../../components/community/HubInboxRows').default;
    expect(view.all.flatMap((tr) => tr.root.findAllByType(HubInboxRows))).toHaveLength(1);
  });
});

describe('the empty Feed action is a control (item 33)', () => {
  test('Find people is an outlined button the old screen draws as bare text', async () => {
    withMarks();
    const view = await render();
    // The action belongs to a scope the member tapped (quiet when empty).
    for (const label of ['My groups', 'Following']) {
      const sheet = view.tree.root.findAll((n) => n.props?.title === 'What you see' && Array.isArray(n.props.rows))[0];
      await act(async () => { sheet.props.rows.find((r) => r.label === label).onPress(); });
      await flush();
    }
    view.refresh();
    const action = view.all.flatMap((tr) => tr.root.findAll((n) => typeof n.type === 'string' && n.props?.accessibilityLabel === 'Find people' && typeof n.props.onPress === 'function'))[0];
    expect(action).toBeTruthy();
    const flat = mergeStyle(action.props.style);
    // The secondary variant: a visible border, a minimum 44 dp hit area (not the compact text action).
    expect(flat.borderWidth).toBeGreaterThan(0);
    expect(flat.borderColor).not.toBe('transparent');
    expect(flat.minHeight).toBeGreaterThanOrEqual(44);
    await act(async () => { action.props.onPress(); });
    expect(view.navigation.navigate).toHaveBeenCalledWith('CommunityFindPeople');
  });
});

describe('no zero counts (item 34)', () => {
  test('a group nobody trained in today says its members only', async () => {
    withMarks();
    loadHubSummary.mockResolvedValue({ cohorts: [], groups: [group({ member_count: 1, trained_today_count: 0 })] });
    const view = await render({ segment: 'groups' });
    expect(view.text).toContain('1 member');
    expect(view.text).not.toMatch(/0 trained today/);
  });

  test('a cohort with nobody trained today drops the zero; one with some keeps the count', async () => {
    withMarks();
    loadHubSummary.mockResolvedValue({
      cohorts: [cohort({ member_count: 23, trained_today_count: 0 }), cohort({ kind: 'discipline', key: 'bb', label: 'Bodybuilding', member_count: 9, trained_today_count: 2 })],
      groups: [],
    });
    const view = await render({ segment: 'people' });
    expect(view.text).toContain('23 members');
    expect(view.text).toContain('2 trained today · 9 members');
    expect(view.text).not.toMatch(/0 trained today/);
  });

  test('the whole screen never prints "0 trained today", whatever the counts', async () => {
    withMarks();
    loadHubSummary.mockResolvedValue({ cohorts: [cohort({ trained_today_count: 0 })], groups: [group({ trained_today_count: 0 })] });
    for (const segment of ['people', 'groups']) {
      const view = await render({ segment });
      expect(view.text).not.toMatch(/(^|\D)0 trained today/);
    }
  });
});

describe('source guard: the dead legacy branches are gone (LOC-871)', () => {
  test('the Hub has no redesign conditional and never reads the flag itself', () => {
    const src = fs.readFileSync(path.join(__dirname, '..', 'CommunityHubScreen.js'), 'utf8');
    // The flag is on for good: the Hub draws the approved layout only, with no `redesign ? A : B`.
    expect(src).not.toMatch(/\bt\.redesign\b/);
    expect(src).not.toMatch(/\bredesign\s*\?/);
    expect(src).not.toMatch(/REDESIGN_ENABLED/);
    expect(src).not.toMatch(/from\s+['"][^'"]*\/preview\//);
  });
});
