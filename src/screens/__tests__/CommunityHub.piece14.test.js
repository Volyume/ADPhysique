// lead ruling 2026-12-23: text a person reads says "workout", not "session"; the wording pins below follow.
/**
 * CommunityHubScreen on the approved layout (LOC-871, LOC-855 piece 14). One
 * suite per register row, each written to FAIL on the Hub as it was before this
 * piece and pass on the new one:
 *
 *   - F-341, one join door and one place for the notices: a reader without a
 *     profile has the hero as the ONE join door (the second door, the "Join to
 *     like and comment" row, is not drawn while the hero shows, only after
 *     "Browse first") with the privacy receipt after it; a member's three
 *     account notices (moderation status, rules changed, the one-time join
 *     receipt) are kit attention lines in one block, their actions text
 *     actions, never stacked cards or two filled buttons;
 *   - F-344, one switch and hairline rows: one back control and the one title,
 *     the four-way underline switch, links as hairline rows with a chevron
 *     (Find people, the scope row, Browse open groups), "My profile" a row with
 *     a chevron, the approved "Train with others" Groups tab, and the back
 *     control working from every entry (back when it can, else Today);
 *   - F-353 (Hub part): exactly one filled (primary) button per state, and the
 *     empty-feed action the outlined secondary.
 *
 * The client library is mocked as in the other Hub suites: this is about what
 * the screen composes, not the RPC.
 */

import fs from 'fs';
import path from 'path';
import { create, act } from 'react-test-renderer';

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
  metricLabel: (window, n) => `${Number(n) || 0} sessions`,
  daysLabel: (keys) => (Array.isArray(keys) ? keys.join(', ') : ''),
  TP_AGE_BANDS: { '18_24': '18 to 24' },
  consistencyGateState: jest.fn(() => Promise.resolve({ allowed: true, gated: false, isMinor: false })),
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
  readShareSettings: jest.fn(() => Promise.resolve({ share_sessions: true, sessions_audience: 'everyone' })),
  sessionShareGateState: jest.fn(async (uid, on) => ({ allowed: !!on, gated: false })),
  sessionsSharingSentence: () => 'Your sessions are shared with everyone on Community unless you change it.',
}));

import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  loadHub, loadHubSummary, listMyGroups, myStatus,
} from '../../lib/community';
import useCommunityMe from '../../hooks/useCommunityMe';
import Button from '../../components/Button';
import BackHeader from '../../components/BackHeader';
import EntryRow from '../../components/community/EntryRow';
import PersonRow from '../../components/community/PersonRow';
import JoinToInteractRow from '../../components/community/JoinToInteractRow';
import PrivacyReceipt from '../../components/community/PrivacyReceipt';
import CommunityHubScreen, { HUB_SEGMENT_KEY } from '../CommunityHubScreen';

const ME = {
  profile: { user_id: 'u1', handle: 'rowan_lifts', display_name: 'Rowan M', visibility: 'public' },
  pending_requests: 0,
  unseen_activity: 0,
  is_moderator: false,
  is_minor: false,
};

function asMember(over = {}) {
  useCommunityMe.mockReturnValue({
    me: { ...ME, ...over }, loading: false, error: null, refresh: jest.fn(),
  });
}
function asReader() {
  useCommunityMe.mockReturnValue({ me: { profile: null }, loading: false, error: null, refresh: jest.fn() });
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

// The Feed is a FlashList (mapped to the FlatList passthrough in Jest): its header and empty
// elements stay unrendered in props, so each is rendered for real here.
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
  return trees;
}

async function render({ segment = null, navigation: nav } = {}) {
  if (segment) await AsyncStorage.setItem(HUB_SEGMENT_KEY, segment);
  const navigation = nav || { navigate: jest.fn(), push: jest.fn(), setParams: jest.fn() };
  let tree;
  await act(async () => {
    tree = create(<CommunityHubScreen navigation={navigation} route={{ params: {} }} />);
  });
  await flush();
  const view = { tree, navigation };
  view.refresh = () => {
    view.parts = renderParts(tree);
    view.all = [tree, ...view.parts];
    view.text = view.all.map((tr) => flattenText(tr.toJSON())).join(' ');
  };
  view.refresh();
  view.find = (type, pred = () => true) => view.all.flatMap((tr) => tr.root.findAllByType(type).filter(pred));
  return view;
}

async function pressLabel(view, label) {
  const node = view.all
    .flatMap((tr) => tr.root.findAll((n) => n.props?.accessibilityLabel === label && typeof n.props.onPress === 'function'))[0];
  expect(node).toBeTruthy();
  await act(async () => { node.props.onPress(); });
  await flush();
  view.refresh();
}

const primaries = (view) => view.find(Button, (b) => (b.props.variant ?? 'primary') === 'primary' || b.props.variant === 'emphatic');

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
  loadHub.mockResolvedValue({
    segment: 'following', posts: [], people: [], dimensions: [], cursor: null, fromCache: false, error: null,
  });
  loadHubSummary.mockResolvedValue({ cohorts: [], groups: [] });
  listMyGroups.mockResolvedValue([]);
  myStatus.mockResolvedValue({ status: null, reason_class: null, since: null });
  asReader();
});

describe('F-341: one join door, notices in one place', () => {
  test('a reader without a profile: the hero is the one join door, the receipt follows it, the second door is not drawn', async () => {
    const view = await render();
    // One primary, and it is the hero's "Join Community".
    const main = primaries(view);
    expect(main).toHaveLength(1);
    expect(main[0].props.title).toBe('Join Community');
    expect(view.text).toContain('See what people are training');
    expect(view.text).toContain('Browse first');
    // The privacy receipt is there, after the hero.
    expect(view.find(PrivacyReceipt)).toHaveLength(1);
    expect(view.text.indexOf('See what people are training')).toBeLessThan(view.text.indexOf('Nothing about your body, food or coaching is ever shared.'));
    // No second door while the hero is showing.
    expect(view.find(JoinToInteractRow)).toHaveLength(0);
    expect(view.text).not.toContain('Create your Community profile to react and comment');
  });

  test('after "Browse first" the hero goes and the one hairline row appears, beside a text action to join', async () => {
    const view = await render();
    await pressLabel(view, 'Browse Community first');
    expect(view.text).not.toContain('See what people are training');
    expect(view.text).toContain('Not joined yet');
    expect(view.find(JoinToInteractRow)).toHaveLength(1);
    // The way in is a quiet text action, not a filled button.
    expect(primaries(view)).toHaveLength(0);
    await pressLabel(view, 'Join Community');
    expect(view.navigation.navigate).toHaveBeenCalledWith('CommunityJoin');
  });

  test('a member\'s three notices are attention lines in one block above the feed controls, with text actions', async () => {
    // The receipt is about automatic posts, so this phone has confirmed them.
    await AsyncStorage.setItem('@volyume_community_first_post_confirmed_u1', '1');
    asMember({ rules_version: 3, accepted_rules_version: 2 });
    myStatus.mockResolvedValue({ status: 'restricted', reason_class: null, since: null });
    const view = await render();
    const lines = view.all.flatMap((tr) => tr.root.findAll((n) => typeof n.type === 'string' && n.props?.testID === 'attention-line'));
    expect(lines).toHaveLength(3);
    for (const words of ['Some of your Community access is restricted.', 'The Community rules have changed.', 'Your workouts post to Community']) {
      expect(view.text).toContain(words);
    }
    // Every action stays, as a text action (a hairline row's own action, or a tertiary button).
    // RE-POINTED (LOC-1024, F-359): the restriction notice's action is now "Ask us to look again" (the appeal route, which links on to the rules).
    for (const action of ['Ask us to look again', 'Read the rules', 'Change who sees this', 'Dismiss']) {
      expect(view.text).toContain(action);
    }
    expect(primaries(view)).toHaveLength(0);
    // One block, above the scope row.
    expect(view.text.indexOf('Change who sees this')).toBeLessThan(view.text.indexOf('Following'));
    expect(view.text.indexOf('Read the rules')).toBeLessThan(view.text.indexOf('Following'));
    // Their navigation is unchanged.
    await pressLabel(view, 'The Community rules have changed. Your training at your gym stops updating until you read and accept them. Read the rules');
    expect(view.navigation.navigate).toHaveBeenCalledWith('CommunityRules', { mustAccept: true });
    await pressLabel(view, 'Some of your Community access is restricted. Ask us to look again');
    expect(view.navigation.navigate).toHaveBeenCalledWith('CommunityAppeal');
  });
});

describe('F-344: one switch, hairline link rows, the approved Groups tab', () => {
  test('one back control and the title once, with the four-way switch under it', async () => {
    asMember();
    const view = await render();
    const headers = view.find(BackHeader);
    expect(headers).toHaveLength(1);
    expect(headers[0].props.title).toBe('Community');
    const radios = view.tree.root.findAll((n) => n.props?.accessibilityRole === 'radio' && typeof n.props.accessibilityLabel === 'string');
    expect([...new Set(radios.map((n) => n.props.accessibilityLabel))]).toEqual(['Feed', 'People', 'Groups', 'You']);
  });

  test('back goes back when it can, and to the Today tab when it cannot', async () => {
    asMember();
    const withBack = { navigate: jest.fn(), setParams: jest.fn(), canGoBack: () => true, goBack: jest.fn() };
    const v1 = await render({ navigation: withBack });
    act(() => { v1.find(BackHeader)[0].props.onBack(); });
    expect(withBack.goBack).toHaveBeenCalledTimes(1);

    const parentNavigate = jest.fn();
    const noBack = {
      navigate: jest.fn(), setParams: jest.fn(), canGoBack: () => false, goBack: jest.fn(), getParent: () => ({ navigate: parentNavigate }),
    };
    const v2 = await render({ navigation: noBack });
    act(() => { v2.find(BackHeader)[0].props.onBack(); });
    expect(noBack.goBack).not.toHaveBeenCalled();
    expect(parentNavigate).toHaveBeenCalledWith('HomeTab');
  });

  test('Find people, the scope row and Browse open groups are hairline rows with a chevron, not bold text', async () => {
    asMember();
    const feed = await render();
    const scopeRow = feed.find(EntryRow, (r) => r.props.title === 'Following')[0];
    expect(scopeRow).toBeTruthy();
    expect(scopeRow.props.icon).toBeTruthy(); // the leading icon
    expect(scopeRow.props.trailing).toBeUndefined(); // the chevron EntryRow draws itself
    await act(async () => { scopeRow.props.onPress(); });

    const people = await render({ segment: 'people' });
    expect(people.find(EntryRow, (r) => r.props.title === 'Find people')).toHaveLength(1);

    const groups = await render({ segment: 'groups' });
    const browse = groups.find(EntryRow, (r) => r.props.title === 'Browse open groups');
    expect(browse).toHaveLength(1);
    expect(browse[0].props.trailing).toBeUndefined();
  });

  test('the Groups tab with no group is "Train with others", one New group button and the Browse row', async () => {
    asMember();
    const view = await render({ segment: 'groups' });
    expect(view.text).toContain('Train with others');
    const newGroup = view.find(Button, (b) => b.props.title === 'New group');
    expect(newGroup).toHaveLength(1);
    expect(newGroup[0].props.variant).toBe('primary');
    // New group is the button, not a second row.
    expect(view.find(EntryRow, (r) => r.props.title === 'New group')).toHaveLength(0);
    expect(view.find(EntryRow, (r) => r.props.title === 'Browse open groups')).toHaveLength(1);
  });

  test('My profile is a row with a chevron', async () => {
    asMember();
    const view = await render({ segment: 'you' });
    const mine = view.find(PersonRow, (r) => r.props.title === 'My profile');
    expect(mine).toHaveLength(1);
    // The chevron is drawn by PersonRow inside the row's one accessible element, not passed as a trailing node.
    expect(mine[0].props.chevron).toBe(true);
    expect(mine[0].props.trailing).toBeUndefined();
    expect(mine[0].props.avatarSize).toBe(48);
    expect(mine[0].props.subtitle).toBe('@rowan_lifts');
  });

  test('the legacy switch, the header glyphs and the old compose well are gone from the source', () => {
    const src = fs.readFileSync(path.join(__dirname, '..', 'CommunityHubScreen.js'), 'utf8')
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/(^|[^:])\/\/[^\n]*/g, '$1');
    expect(src).not.toMatch(/SegmentedControl/);
    expect(src).not.toMatch(/HeaderGlyph|function Well\b|<Well\b/);
    expect(src).not.toMatch(/ScreenHeader/);
  });
});

describe('F-353 (Hub part): one filled button per state, the empty-feed action outlined', () => {
  test('a member\'s tapped empty scope: no filled button, and the action is the outlined secondary', async () => {
    asMember();
    const view = await render();
    // The feed they did not ask for says what lands in it, with the same outlined action (ruling 25 Dec 2026).
    expect(primaries(view)).toHaveLength(0);
    expect(view.find(Button, (b) => b.props.title === 'Find people').map((b) => b.props.variant)).toEqual(['secondary']);
    const sheet = view.tree.root.findAll((n) => n.props?.title === 'What you see' && Array.isArray(n.props.rows))[0];
    await act(async () => { sheet.props.rows.find((r) => r.label === 'My groups').onPress(); });
    await act(async () => { sheet.props.rows.find((r) => r.label === 'Following').onPress(); });
    await flush();
    view.refresh?.();
    expect(primaries(view)).toHaveLength(0);
    const find = view.find(Button, (b) => b.props.title === 'Find people');
    expect(find).toHaveLength(1);
    expect(find[0].props.variant).toBe('secondary');
  });

  test('the empty Everyone feed for a reader draws no empty state; Join Community is the only primary', async () => {
    const view = await render();
    expect(view.find(Button, (b) => b.props.title === 'Write a post')).toHaveLength(0);
    expect(primaries(view).map((b) => b.props.title)).toEqual(['Join Community']);
  });

  test('the Groups tab with no group has exactly one primary, New group', async () => {
    asMember();
    const view = await render({ segment: 'groups' });
    expect(primaries(view).map((b) => b.props.title)).toEqual(['New group']);
  });

  test('a group invite offers Accept as the outlined secondary beside a text Decline, never two filled buttons', async () => {
    asMember();
    listMyGroups.mockResolvedValue([
      { group: { id: 'g9', name: 'Iron Collective', access: 'open' }, role: 'member', state: 'invited', unread: 0 },
    ]);
    const view = await render({ segment: 'groups' });
    const accept = view.find(Button, (b) => b.props.title === 'Accept');
    const decline = view.find(Button, (b) => b.props.title === 'Decline');
    expect(accept[0].props.variant).toBe('secondary');
    expect(decline[0].props.variant).toBe('tertiary');
  });
});

// LOC-871 review round 3: a Decline text action beside Follow or Join sits at the smallest sibling gap the scale
// allows (spacing.sm); at spacing.xs the text action's touch slop (half of spacing.sm) reached the next button.
describe('a group invite row keeps a touch-safe gap between Decline and its neighbour', () => {
  test('inviteActions uses spacing.sm, not xs', () => {
    const src = fs.readFileSync(path.join(__dirname, '..', 'CommunityHubScreen.js'), 'utf8');
    expect(src).toMatch(/inviteActions: \{[^}]*gap: spacing\.sm/);
    expect(src).not.toMatch(/inviteActions: \{[^}]*gap: spacing\.xs/);
  });
});
