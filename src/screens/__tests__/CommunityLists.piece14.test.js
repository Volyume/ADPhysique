/**
 * Seven Community list and thread screens on the approved layout (LOC-871,
 * LOC-855 piece 14): Notifications (the Activity route), Messages, Followers,
 * Connections, one Conversation, the Dimension page and the Board.
 *
 * What this suite pins, one block per register row, each written to FAIL on
 * the code before this piece and pass on the new:
 *
 *   F-349  An empty state is never full bleed: the list's content container
 *          carries the page side on every list screen (Notifications,
 *          Messages, Followers, Connections, the Dimension page, the Board).
 *   F-350  Dimension page: the page title is printed once (the gym summary
 *          draws its lines without the gym's name), a count of zero is never
 *          written ("0 lifters", "0 members") and any count above zero still
 *          is, the empty copy names the kind of page ("this gym", never a
 *          bare "this"), and "This month and consistency" is the row after
 *          the empty section as well as in the roster.
 *   F-351  Board: the name is printed once (no heading repeating the
 *          header), the scope chips ("Who") and the window chips ("When") are
 *          two labelled groups that wrap, all three windows kept.
 *   F-353  Notifications: the header says "Notifications", and the empty
 *          state carries exactly one action. A disabled "Send report" on the
 *          Dimension page says why.
 *   F-442  Conversation: "This conversation has ended." is printed once, and
 *          the header is the other person's name (a neutral word, never
 *          "Messages", until they have loaded).
 *
 * The screens' own suites pin behaviour; nothing here changes it.
 */
import fs from 'fs';
import path from 'path';
import { create, act } from 'react-test-renderer';

const mockRefreshMe = jest.fn(() => Promise.resolve());

jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: ({ children }) => children,
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@react-navigation/native', () => ({
  useFocusEffect: (cb) => { const React = require('react'); React.useEffect(() => cb(), [cb]); },
  useNavigation: () => ({ goBack: jest.fn(), navigate: jest.fn() }),
}));
jest.mock('@expo/vector-icons/Ionicons', () => () => null);
// The header: a host node carrying the title, so a test reads what the page prints once.
jest.mock('../../components/BackHeader', () => {
  const React = require('react');
  return function BackHeader({ title }) { return React.createElement('Text', { testID: 'screen-title' }, title ?? null); };
});
jest.mock('../../lib/haptics', () => ({ selection: jest.fn(), commit: jest.fn() }));
jest.mock('../../components/Toast', () => ({ useToast: () => ({ show: jest.fn() }) }));
jest.mock('../../components/AppAlert', () => ({ appAlert: jest.fn() }));
jest.mock('../../components/community/ReportSheet', () => () => null);
jest.mock('../../components/community/RespectAllRow', () => () => null);
jest.mock('../../hooks/usePhotoSuppression', () => ({ readEdOrCalmSuppressed: jest.fn(() => Promise.resolve(false)) }));
jest.mock('../../lib/community/unseen', () => ({ setCommunityUnseen: jest.fn() }));
jest.mock('../../hooks/useCommunityMe', () => ({ __esModule: true, default: jest.fn() }));
jest.mock('../../lib/gyms', () => ({
  report: jest.fn(),
  get: jest.fn(() => Promise.resolve(null)),
  confirmSubmission: jest.fn(),
  isPendingVenue: jest.fn(() => false),
  REPORT_KINDS: { closed: 'This gym has closed' },
}));
jest.mock('../../lib/community', () => {
  const actual = jest.requireActual('../../lib/community');
  return {
    ...actual,
    loadActivity: jest.fn(),
    markActivitySeen: jest.fn(),
    pendingFollowRequests: jest.fn(),
    respondToFollow: jest.fn(),
    respondToConnect: jest.fn(),
    callCommunity: jest.fn(),
    listConversations: jest.fn(),
    listMessages: jest.fn(),
    markRead: jest.fn(),
    getProfile: jest.fn(),
    listFollowers: jest.fn(),
    listConnections: jest.fn(),
    loadDimension: jest.fn(),
    loadDimensionRecent: jest.fn(),
    gymSummary: jest.fn(),
    loadBoard: jest.fn(),
    readShareSettings: jest.fn(),
    reactToPost: jest.fn(),
  };
});

import {
  loadActivity, markActivitySeen, pendingFollowRequests, callCommunity,
  listConversations, listMessages, markRead, getProfile, listFollowers, listConnections,
  loadDimension, loadDimensionRecent, gymSummary, loadBoard, readShareSettings,
} from '../../lib/community';
import useCommunityMe from '../../hooks/useCommunityMe';
import GymSummary from '../../components/community/GymSummary';
import CommunityActivityScreen from '../CommunityActivityScreen';
import CommunityConversationsScreen from '../CommunityConversationsScreen';
import CommunityFollowersScreen from '../CommunityFollowersScreen';
import CommunityConnectionsScreen from '../CommunityConnectionsScreen';
import CommunityConversationScreen, { CONVERSATION_CLOSED_LINE } from '../CommunityConversationScreen';
import CommunityDimensionScreen, { dimensionEmptyLine } from '../CommunityDimensionScreen';
import CommunityBoardScreen from '../CommunityBoardScreen';

const read = (name) => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');
const texts = (node) => {
  if (node == null) return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(texts).join(' | ');
  return texts(node.children);
};
const count = (haystack, needle) => haystack.split(needle).length - 1;
const flush = async () => {
  await act(async () => {
    for (let i = 0; i < 15; i += 1) await Promise.resolve();
    await new Promise((r) => setImmediate(r));
    for (let i = 0; i < 10; i += 1) await Promise.resolve();
  });
};
const listOf = (tree) => tree.root.findAll((n) => n.type === 'FlatList')[0];
const titleOf = (tree) => tree.root
  .findAll((n) => typeof n.type === 'string' && n.props?.testID === 'screen-title')[0]?.props.children;
const headingsOf = (tree) => tree.root
  .findAll((n) => typeof n.type === 'string' && n.props?.accessibilityRole === 'header')
  .map((n) => n.props.children);

/** An element a list holds in a prop (header, empty), rendered as its own tree. */
function renderPart(element) {
  let part = null;
  act(() => { part = create(element); });
  mountedTrees.push(part);
  return part;
}

const ME = { profile: { user_id: 'u1', handle: 'rowan_lifts', gym_label: null }, is_minor: false };

// Every tree is unmounted after each test so the poll timers are cleared and Jest can exit.
const mountedTrees = [];
afterEach(() => {
  act(() => { mountedTrees.splice(0).forEach((t) => { try { t.unmount(); } catch (_e) { /* already unmounted */ } }); });
});

async function mountScreen(Screen, params = {}) {
  const navigation = {
    navigate: jest.fn(), replace: jest.fn(), goBack: jest.fn(), setParams: jest.fn(),
  };
  let tree;
  await act(async () => {
    tree = create(<Screen navigation={navigation} route={{ params, name: 'Screen' }} />);
  });
  mountedTrees.push(tree);
  await flush();
  return { tree, navigation };
}

beforeEach(() => {
  jest.clearAllMocks();
  useCommunityMe.mockReturnValue({ me: ME, loading: false, error: null, refresh: mockRefreshMe });
  loadActivity.mockResolvedValue({ activity: [], cursor: null });
  markActivitySeen.mockResolvedValue({});
  pendingFollowRequests.mockResolvedValue({ people: [] });
  callCommunity.mockRejectedValue(new Error('none'));
  listConversations.mockResolvedValue({ conversations: [], cursor: null });
  listMessages.mockResolvedValue({ messages: [], cursor: null });
  markRead.mockResolvedValue({});
  getProfile.mockResolvedValue({ card: null });
  listFollowers.mockResolvedValue({ people: [], cursor: null });
  listConnections.mockResolvedValue({ people: [], cursor: null });
  loadDimension.mockResolvedValue({ label: 'Ironworks Gym, Leeds', people: [], programmes: [], count: 0 });
  loadDimensionRecent.mockResolvedValue({ posts: [], cursor: null });
  gymSummary.mockRejectedValue(new Error('no summary'));
  loadBoard.mockRejectedValue(new Error('no board'));
  readShareSettings.mockResolvedValue({ consistency: true });
});

describe('F-349: an empty state is inside the page side, never full bleed', () => {
  test.each([
    ['Notifications', CommunityActivityScreen, {}, false],
    ['Messages', CommunityConversationsScreen, {}, false],
    ['Followers', CommunityFollowersScreen, {}, false],
    ['Connections', CommunityConnectionsScreen, {}, false],
    ['the Dimension page', CommunityDimensionScreen, { kind: 'area', key: 'leeds', label: 'Leeds' }, false],
    ['the Board', CommunityBoardScreen, { scope: 'following' }, true],
  ])('%s: the list pads by the page side and its empty block is not a bare child of the screen', async (_name, Screen, params, board) => {
    // The Dimension page with a roster has no empty block; its board read fails here, so it has one.
    if (board) loadBoard.mockResolvedValue({ rows: [], you: null, count: 0, thresholdMet: true, cursor: null });
    const { tree } = await mountScreen(Screen, params);
    const list = listOf(tree);
    expect(list.props.contentContainerStyle.paddingHorizontal).toBeGreaterThan(0);
    expect(list.props.ListEmptyComponent).toBeTruthy();
  });

  test('no screen carries a band gutter prop or its own sideways padding on the list', () => {
    for (const name of [
      'CommunityActivityScreen.js', 'CommunityConversationsScreen.js', 'CommunityFollowersScreen.js',
      'CommunityConnectionsScreen.js', 'CommunityDimensionScreen.js', 'CommunityBoardScreen.js',
    ]) {
      const src = read(name);
      expect({ name, inBand: /\binBand\b/.test(src) }).toEqual({ name, inBand: false });
      expect({ name, listStyle: /contentContainerStyle=\{styles\./.test(src) }).toEqual({ name, listStyle: false });
    }
  });
});

describe('F-353: Notifications', () => {
  test('the header says Notifications, and the empty state has one action', async () => {
    const { tree, navigation } = await mountScreen(CommunityActivityScreen);
    expect(titleOf(tree)).toBe('Notifications');
    expect(texts(tree.toJSON())).not.toContain('Activity');
    const empty = renderPart(listOf(tree).props.ListEmptyComponent);
    const actions = empty.root.findAll((n) => typeof n.type === 'function' && n.props?.onPress && n.props?.title);
    expect(actions.map((n) => n.props.title)).toEqual(['Find people']);
    act(() => { actions[0].props.onPress(); });
    expect(navigation.navigate).toHaveBeenCalledWith('CommunityFindPeople');
  });

  test('a disabled "Send report" on the Dimension page says why', () => {
    expect(read('CommunityDimensionScreen.js')).toMatch(/disabled=\{!kind\}\s+disabledReason="[^"]+"/);
  });
});

describe('F-442: Conversation', () => {
  test('a closed, empty thread says "This conversation has ended." once', async () => {
    // Not listed any more (a connection removed or a block): the thread is closed.
    const { tree } = await mountScreen(CommunityConversationScreen, { id: 'conv-1' });
    const emptyElement = listOf(tree).props.ListEmptyComponent;
    const whole = `${texts(tree.toJSON())} | ${emptyElement ? texts(renderPart(emptyElement).toJSON()) : ''}`;
    expect(count(whole, CONVERSATION_CLOSED_LINE)).toBe(1);
  });

  test('the header is the other person\'s name, and never "Messages" before they load', async () => {
    // No card could be read: a neutral word, not the list's name.
    const waiting = await mountScreen(CommunityConversationScreen, { id: 'conv-1' });
    expect(titleOf(waiting.tree)).not.toBe('Messages');
    expect(titleOf(waiting.tree)).toBeTruthy();

    getProfile.mockResolvedValue({ card: { user_id: 'u2', handle: 'priya_kb', display_name: 'Priya K' } });
    const named = await mountScreen(CommunityConversationScreen, { userId: 'u2' });
    expect(titleOf(named.tree)).toBe('Priya K');
    getProfile.mockResolvedValue({ card: { user_id: 'u3', handle: 'iron_mara' } });
    const handleOnly = await mountScreen(CommunityConversationScreen, { userId: 'u3' });
    expect(titleOf(handleOnly.tree)).toBe('iron_mara');
    expect(read('CommunityConversationScreen.js')).not.toMatch(/\|\| 'Messages'/);
  });
});

describe('F-350: the Dimension page', () => {
  const GYM = { kind: 'gym', key: 'gym:venue-1', label: 'Ironworks Gym, Leeds' };
  const summary = (over = {}) => ({
    label: 'Ironworks Gym, Leeds', count: 4, following_count: 0, by_time_band: [], by_style: [], open_to_partner_count: 0, ...over,
  });

  test('the gym name is printed once: in the header, not again in the summary', async () => {
    gymSummary.mockResolvedValue(summary());
    loadDimension.mockResolvedValue({ label: 'Ironworks Gym, Leeds', people: [], count: 4 });
    const { tree } = await mountScreen(CommunityDimensionScreen, GYM);
    expect(titleOf(tree)).toBe('Ironworks Gym, Leeds');
    const header = renderPart(listOf(tree).props.ListHeaderComponent);
    expect(texts(header.toJSON())).not.toContain('Ironworks Gym, Leeds');
    expect(texts(header.toJSON())).toContain('4 lifters');
  });

  test('GymSummary still draws its title unless a page that prints it already asks it not to', () => {
    const plain = create(<GymSummary summary={summary()} />);
    expect(texts(plain.toJSON())).toContain('Ironworks Gym, Leeds');
    const quiet = create(<GymSummary summary={summary()} hideTitle />);
    expect(texts(quiet.toJSON())).not.toContain('Ironworks Gym, Leeds');
  });

  test('a count of zero is never written, a count above zero is', async () => {
    gymSummary.mockResolvedValue(summary({ count: 0 }));
    const gym = await mountScreen(CommunityDimensionScreen, GYM);
    const gymHeader = texts(renderPart(listOf(gym.tree).props.ListHeaderComponent).toJSON());
    expect(gymHeader).not.toMatch(/\b0 (lifters|members)\b/);

    const area = await mountScreen(CommunityDimensionScreen, { kind: 'area', key: 'leeds', label: 'Leeds' });
    expect(texts(renderPart(listOf(area.tree).props.ListHeaderComponent).toJSON())).not.toMatch(/\b0 (lifters|members)\b/);

    loadDimension.mockResolvedValue({ label: 'Leeds', people: [], count: 3 });
    const busy = await mountScreen(CommunityDimensionScreen, { kind: 'area', key: 'leeds', label: 'Leeds' });
    expect(texts(renderPart(listOf(busy.tree).props.ListHeaderComponent).toJSON())).toContain('3 members');
  });

  test('"People" is the heading directly above its own empty block, in the kind\'s own words', async () => {
    const { tree } = await mountScreen(CommunityDimensionScreen, GYM);
    const list = listOf(tree);
    expect(headingsOf(renderPart(list.props.ListHeaderComponent))).toEqual(['People']);
    const empty = texts(renderPart(list.props.ListEmptyComponent).toJSON());
    expect(empty).toContain('Nobody here yet');
    expect(empty).toContain('When other people choose this gym, they appear here.');
    expect(empty).not.toContain('choose this,');
    for (const [kind, noun] of [['discipline', 'discipline'], ['area', 'area'], ['style', 'style'], ['age_band', 'age group']]) {
      expect(dimensionEmptyLine(kind)).toBe(`When other people choose this ${noun}, they appear here.`);
    }
  });

  test('"This month and consistency" is the row after the empty section', async () => {
    const { tree, navigation } = await mountScreen(CommunityDimensionScreen, GYM);
    const empty = renderPart(listOf(tree).props.ListEmptyComponent);
    const row = empty.root.findAll((n) => n.props?.accessibilityLabel === 'This month and consistency' && n.props?.onPress)[0];
    expect(row).toBeTruthy();
    act(() => { row.props.onPress(); });
    expect(navigation.navigate).toHaveBeenCalledWith('CommunityBoard', {
      scope: 'gym', scopeKey: 'venue-1', window: 'month', label: 'Ironworks Gym, Leeds',
    });
  });
});

describe('F-351: the Board', () => {
  const OPEN = { scope: 'gym', scopeKey: null, label: 'Ironworks Gym, Leeds' };

  test('the name is printed once, in the header', async () => {
    loadBoard.mockResolvedValue({ rows: [], you: null, count: 0, thresholdMet: true, cursor: null });
    const { tree } = await mountScreen(CommunityBoardScreen, OPEN);
    expect(titleOf(tree)).toBe('Ironworks Gym, Leeds');
    const header = renderPart(listOf(tree).props.ListHeaderComponent);
    expect(texts(header.toJSON())).not.toContain('Ironworks Gym, Leeds');
    expect(headingsOf(header)).toEqual([]);
    expect(read('CommunityBoardScreen.js')).not.toMatch(/SectionHeader/);
  });

  test('"Who" and "When" are two labelled groups of equal chips (ChipRow) with all three windows', async () => {
    loadBoard.mockResolvedValue({ rows: [], you: null, count: 0, thresholdMet: true, cursor: null });
    const { tree } = await mountScreen(CommunityBoardScreen, OPEN);
    const header = renderPart(listOf(tree).props.ListHeaderComponent);
    const text = texts(header.toJSON());
    expect(text.indexOf('Who')).toBeGreaterThanOrEqual(0);
    expect(text.indexOf('When')).toBeGreaterThan(text.indexOf('Who'));
    const rows = ['Scope', 'Window'].map((label) => header.root
      .findAll((n) => typeof n.type === 'string' && n.props?.accessibilityLabel === label)[0]);
    // Re-pinned (design pass 2026-12-19, item 2): each group is the kit ChipRow (equal chips on lines that break
    // whole), not a content-sized wrapping row; both rows are labelled and neither scrolls sideways.
    for (const row of rows) expect(row).toBeTruthy();
    expect(header.root.findAll((n) => n.props?.horizontal === true)).toHaveLength(0);
    const windows = rows[1].findAll((n) => typeof n.type === 'function' && 'label' in n.props).map((n) => n.props.label);
    expect(windows).toEqual(['This week', 'This month', 'Consistency']);
  });

  test('a group board keeps no scope group, only "When"', async () => {
    loadBoard.mockResolvedValue({ rows: [], you: null, count: 0, thresholdMet: true, cursor: null });
    const { tree } = await mountScreen(CommunityBoardScreen, { scope: 'group', scopeKey: 'g1', label: 'Iron Collective' });
    const text = texts(renderPart(listOf(tree).props.ListHeaderComponent).toJSON());
    expect(text).toContain('When');
    expect(text).not.toContain('Who');
  });
});

// Clip check at 360 wide and 2.0x text (LOC-871): the empty state's actions sat in a wrapping ROW, so a
// long label ("Share my consistency", "Share your profile link") held its one-line width and ran 8 to
// 14 px past the page edge. Pinned at the producer: the actions are a column that lets a label wrap.
describe('EmptyState actions never run past the page (clip check, 2.0x text)', () => {
  test('designActions is a column, not a wrapping row', () => {
    const src = fs.readFileSync(path.resolve(__dirname, '../../components/EmptyState.js'), 'utf8');
    const rule = /designActions: \{[^}]*\}/.exec(src);
    expect(rule).not.toBeNull();
    expect(rule[0]).not.toMatch(/flexDirection: 'row'|flexWrap/);
  });
});

// A post row inside the kit page took its own 16 dp gutter on top of the page side, so feed and Recent
// posts sat 16 dp inside every other row (LOC-871). Pinned at the producer.
// Design audit 2026-12-19 (#83): a post's body keeps one inset everywhere, the same as its header row, instead of
// going flush inside a page (which put it against the preview panel's edge).
describe('PostRow keeps one body inset', () => {
  test('the body has no page-dependent flush variant', () => {
    const src = fs.readFileSync(path.resolve(__dirname, '../../components/community/PostRow.js'), 'utf8');
    expect(src).not.toMatch(/bodyFlush/);
    expect(src).toMatch(/styles\.body\b/);
  });
});

// Review of LOC-871, pair 09 (the gym page): a gym summary that would draw nothing under the page's own title
// (zero count, no lines, no styles) left an empty section and a gap above "People"; and the approved empty block's
// one main action spans the page. Written to FAIL on the old screen.
describe('F-350: the gym page leaves no empty section, and the empty action spans the page', () => {
  test('gymSummaryHasContent is false for a zero-count summary with nothing else, true once there is a line', () => {
    const { gymSummaryHasContent } = require('../../components/community/GymSummary');
    expect(gymSummaryHasContent(null)).toBe(false);
    expect(gymSummaryHasContent({ count: 0 })).toBe(false);
    expect(gymSummaryHasContent({ count: 3 })).toBe(true);
    expect(gymSummaryHasContent({ count: 0, following_count: 2 })).toBe(true);
    expect(gymSummaryHasContent({ count: 0 }, 'Just you so far')).toBe(true);
  });

  test('a gym page whose summary is empty draws no summary section and no gap above People', async () => {
    gymSummary.mockResolvedValue({ label: 'Ironworks Gym, Leeds', count: 0 });
    const { tree } = await mountScreen(CommunityDimensionScreen, { kind: 'gym', key: 'ironworks-leeds', label: 'Ironworks Gym, Leeds' });
    const list = listOf(tree);
    const header = texts(renderPart(list.props.ListHeaderComponent).toJSON());
    expect(header).toContain('People');
    expect(header).not.toContain('Ironworks Gym, Leeds'); // the title is printed once, in the header
    const parts = renderPart(list.props.ListHeaderComponent);
    // the header is only the People heading: no Band holding an empty summary, no BandGap before it
    expect(parts.root.findAll((n) => n.props?.style && [].concat(n.props.style).flat().some((s) => s && s.height === 16))).toHaveLength(0);
  });

  test('the Dimension and Board empty actions are stretched', () => {
    expect(read('CommunityDimensionScreen.js')).toMatch(/stretch\n\s+actionLabel="Find people"/);
    expect(read('CommunityBoardScreen.js')).toMatch(/stretch\n\s+actionLabel=\{sharing/);
    const empty = fs.readFileSync(path.resolve(__dirname, '../../components/EmptyState.js'), 'utf8');
    expect(empty).toMatch(/designActionsStretch: \{ alignSelf: 'stretch', alignItems: 'stretch' \}/);
  });
});

// LOC-871 review round 2, finding 4: the gym page drew a "Recent" heading with nothing under it. A heading is
// drawn only over posts. Written to FAIL on the old screen (the break item always drew its heading).
describe('the gym page draws "Recent" only over recent posts', () => {
  const GYM = { kind: 'gym', key: 'gym:venue-1', label: 'Ironworks Gym, Leeds' };
  const BOARD = {
    rows: [{
      card: { user_id: 'u2', handle: 'priya_kb', display_name: 'Priya K' }, metric: 3, rank: 1, isYou: false, trainedDays: [], trainedToday: false,
    }],
    you: null, count: 1, thresholdMet: true, cursor: null,
  };
  const breakText = (tree) => {
    const list = listOf(tree);
    const item = list.props.data.find((i) => i.type === 'sectionBreak');
    return { item, text: texts(renderPart(list.props.renderItem({ item })).toJSON()) };
  };

  test('with no recent posts the break item draws no "Recent" heading', async () => {
    loadBoard.mockResolvedValue(BOARD);
    const { tree } = await mountScreen(CommunityDimensionScreen, GYM);
    const { item, text } = breakText(tree);
    expect(item.hasRecent).toBe(false);
    expect(text).not.toContain('Recent');
  });

  test('with a recent post it draws the heading', async () => {
    loadBoard.mockResolvedValue(BOARD);
    loadDimensionRecent.mockResolvedValue({
      posts: [{ post: { id: 'p1', kind: 'note', body: 'Heavy day', created_at: Date.now() }, author: BOARD.rows[0].card }], cursor: null,
    });
    const { tree } = await mountScreen(CommunityDimensionScreen, GYM);
    const { item, text } = breakText(tree);
    expect(item.hasRecent).toBe(true);
    expect(text).toContain('Recent');
  });
});

// LOC-871 review round 2, finding 3: "Suggest a session" was put on the page side by a local negative margin
// at its call site. The producer is the Button: a tertiary text action that hugs its label has no box to pad.
describe('"Suggest a session" sits on the page side without a local style', () => {
  test('the call site has no negative margin and no style on the button', () => {
    const src = read('CommunityConversationScreen.js');
    expect(src).not.toMatch(/sessionAction/);
    expect(src).not.toMatch(/marginLeft: -spacing/);
  });
});
