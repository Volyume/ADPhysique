/**
 * CommunityDimensionScreen: the discipline and age_band kinds, the board
 * roster for every kind, RECENT (paged), the age-band reciprocal lock and
 * the physique-division Beat signpost / calm-mode resting state
 * (communities revamp 2026-09-10, task 6; `docs/communities-revamp-
 * 2026-09-10/22-MIGRATION-170A-CONTRACT.md`).
 *
 * What this suite pins:
 *   1. discipline and age_band both reach `loadBoard` with their own
 *      scope, age_band with NO scope key (always the caller's own band).
 *   2. age_band's raw-key label is mapped through TP_AGE_BANDS (the
 *      shipped labels, not a second copy: lead ruling, one wording).
 *   3. RECENT loads via `loadDimensionRecent`, pages on `onEndReached`,
 *      and a Respect tap on a RECENT row calls `reactToPost`.
 *   4. The age-band page is locked (one line, a tertiary row to Training
 *      profile, no reads at all) unless the caller shares a matching
 *      band.
 *   5. Every physique-division discipline page carries the Beat row;
 *      under calm mode or an open ED flag it is the ONLY content besides
 *      the header and the resting line -- and the underlying reads still
 *      ran in the background (a client-only render decision).
 *
 * FlashList is the react-native manual mock's FlatList passthrough host:
 * ListHeaderComponent is rendered as its own tree (`renderHeader`, the
 * same convention `CommunityHub.states.test.js` and
 * `CommunityDimension.gymConfirm.test.js` use), and list CONTENT is read
 * off `list.props.data` / invoking `list.props.renderItem` directly,
 * since the mock never calls it itself.
 */

import { create, act } from 'react-test-renderer';

jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: ({ children }) => children,
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@expo/vector-icons/Ionicons', () => () => null);
jest.mock('../../components/BackHeader', () => ({ title }) => title ?? null);
jest.mock('../../lib/haptics', () => ({ selection: jest.fn(), commit: jest.fn() }));

const mockToastShow = jest.fn();
jest.mock('../../components/Toast', () => ({ useToast: () => ({ show: mockToastShow }) }));

jest.mock('../../hooks/useCommunityMe', () => ({
  __esModule: true,
  default: jest.fn(),
}));

jest.mock('../../hooks/usePhotoSuppression', () => ({
  readEdOrCalmSuppressed: jest.fn(() => Promise.resolve(false)),
}));

// Phase 3's RespectAllRow has its own async device-flag lifecycle
// (AsyncStorage read on mount); stubbed here so this suite's own
// assertions never race it -- `RespectAllRow.test.js` owns that
// component's behaviour.
jest.mock('../../components/community/RespectAllRow', () => () => null);

jest.mock('../../lib/community', () => ({
  // Early days (26-EARLY-DAYS-SPEC.md 1.3, 1.4): the real pure helpers.
  ...jest.requireActual('../../lib/community/earlyDays'),
  loadDimension: jest.fn(),
  loadDimensionRecent: jest.fn(() => Promise.resolve({ posts: [], cursor: null })),
  gymSummary: jest.fn(() => Promise.reject(new Error('no summary in this suite'))),
  loadBoard: jest.fn(() => Promise.resolve({
    rows: [], you: null, count: 0, thresholdMet: true, cursor: null,
  })),
  metricLabel: (window, n) => (Number(n) === 1 ? '1 session' : `${Number(n) || 0} sessions`),
  reactToPost: jest.fn(() => Promise.resolve()),
  COMMUNITY_STYLE_KEYS: { strength: 'Strength' },
  PHYSIQUE_DISCIPLINE_KEYS: [
    'bodybuilding', 'mens_physique', 'classic_physique', 'womens_physique', 'figure', 'bikini', 'wellness',
  ],
  // Lead ruling: one wording across the app -- mirrors the shipped
  // TP_AGE_BANDS labels exactly (trainingProfile.js), not a second copy.
  TP_AGE_BANDS: {
    '18_24': '18 to 24', '25_34': '25 to 34', '35_44': '35 to 44', '45_54': '45 to 54', '55_plus': '55 or over',
  },
}));

jest.mock('../../lib/gyms', () => {
  const actual = jest.requireActual('../../lib/gyms');
  return {
    ...actual, get: jest.fn(), confirmSubmission: jest.fn(), report: jest.fn(),
  };
});

const {
  loadDimension, loadDimensionRecent, loadBoard, reactToPost,
} = require('../../lib/community');
const { readEdOrCalmSuppressed } = require('../../hooks/usePhotoSuppression');
const useCommunityMe = require('../../hooks/useCommunityMe').default;
const CommunityDimensionScreen = require('../CommunityDimensionScreen').default;

function texts(node) {
  if (node == null) return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(texts).join(' ');
  return texts(node.children);
}

async function flush() {
  await act(async () => {
    for (let i = 0; i < 12; i += 1) await Promise.resolve();
    await new Promise((r) => setImmediate(r));
    for (let i = 0; i < 6; i += 1) await Promise.resolve();
  });
}

function renderHeader(tree) {
  const list = tree.root.findAll((n) => n.type === 'FlatList')[0];
  let part = null;
  act(() => { part = create(list.props.ListHeaderComponent); });
  return part;
}

async function mount(params) {
  const navigation = { navigate: jest.fn() };
  let tree;
  await act(async () => {
    tree = create(<CommunityDimensionScreen navigation={navigation} route={{ params }} />);
  });
  await flush();
  return { tree, navigation };
}

const EMPTY_DIMENSION = { label: 'Bodybuilding', people: [], programmes: [], count: 0 };

beforeEach(() => {
  jest.clearAllMocks();
  loadDimension.mockResolvedValue({ ...EMPTY_DIMENSION });
  loadBoard.mockResolvedValue({ rows: [], you: null, count: 0, thresholdMet: true, cursor: null });
  loadDimensionRecent.mockResolvedValue({ posts: [], cursor: null });
  readEdOrCalmSuppressed.mockResolvedValue(false);
  useCommunityMe.mockReturnValue({ me: { profile: { user_id: 'u1' }, tp_age_band: '25_34' } });
});

describe('the board roster reaches every kind now (task 6)', () => {
  test('discipline: loadBoard is called with scope discipline and the dimension key', async () => {
    loadDimension.mockResolvedValue({ label: 'Powerlifting', people: [], programmes: [], count: 6 });
    await mount({ kind: 'discipline', key: 'powerlifting', label: 'Powerlifting' });

    expect(loadBoard).toHaveBeenCalledWith(expect.objectContaining({
      scope: 'discipline', scopeKey: 'powerlifting', window: 'week',
    }));
  });

  test('age_band (shared): loadBoard is called with scope age_band and NO scope key', async () => {
    await mount({ kind: 'age_band', key: '25_34', label: '25 to 34' });

    expect(loadBoard).toHaveBeenCalledWith(expect.objectContaining({
      scope: 'age_band', scopeKey: undefined, window: 'week',
    }));
  });

  test('style and area reach the board too', async () => {
    await mount({ kind: 'style', key: 'strength', label: 'Strength' });
    expect(loadBoard).toHaveBeenCalledWith(expect.objectContaining({ scope: 'style', scopeKey: 'strength' }));

    jest.clearAllMocks();
    loadDimension.mockResolvedValue({ ...EMPTY_DIMENSION });
    loadBoard.mockResolvedValue({ rows: [], you: null, count: 0, thresholdMet: true, cursor: null });
    await mount({ kind: 'area', key: 'leeds', label: 'Leeds' });
    expect(loadBoard).toHaveBeenCalledWith(expect.objectContaining({ scope: 'area', scopeKey: 'leeds' }));
  });

  test('"This month and consistency" opens CommunityBoard with the same scope and key', async () => {
    loadDimension.mockResolvedValue({ label: 'Powerlifting', people: [], programmes: [], count: 6 });
    const { tree, navigation } = await mount({ kind: 'discipline', key: 'powerlifting', label: 'Powerlifting' });
    const list = tree.root.findAll((n) => n.type === 'FlatList')[0];
    const item = list.props.data.find((i) => i.type === 'sectionBreak');
    let itemTree = null;
    act(() => { itemTree = create(list.props.renderItem({ item })); });
    const row = itemTree.root.findAll(
      (n) => n.props?.accessibilityLabel === 'This month and consistency' && typeof n.props.onPress === 'function',
    )[0];
    act(() => { row.props.onPress(); });
    expect(navigation.navigate).toHaveBeenCalledWith('CommunityBoard', {
      scope: 'discipline', scopeKey: 'powerlifting', window: 'month', label: 'Powerlifting',
    });
  });
});

describe('age_band: the raw key is mapped through TP_AGE_BANDS', () => {
  test('the page title reads the mapped label, not the raw key', async () => {
    loadDimension.mockResolvedValue({ label: '25_34', people: [], programmes: [], count: 5 });
    const { tree } = await mount({ kind: 'age_band', key: '25_34', label: '25 to 34' });
    const title = tree.root.findAll((n) => n.props?.title !== undefined)[0]?.props.title
      ?? texts(tree.toJSON());
    expect(String(title)).toContain('25 to 34');
    expect(String(title)).not.toContain('25_34');
  });
});

describe('age_band: reciprocal, reachable only while the caller shares a matching band', () => {
  test('no band shared at all: the locked state, and NOTHING is read', async () => {
    useCommunityMe.mockReturnValue({ me: { profile: { user_id: 'u1' }, tp_age_band: null } });
    const { tree } = await mount({ kind: 'age_band', key: '25_34', label: '25 to 34' });

    expect(texts(tree.toJSON())).toContain('Share your age group in your training profile to see people your age.');
    expect(loadDimension).not.toHaveBeenCalled();
    expect(loadBoard).not.toHaveBeenCalled();
    expect(loadDimensionRecent).not.toHaveBeenCalled();
  });

  test('a mismatched band: also locked, never another band\'s roster', async () => {
    useCommunityMe.mockReturnValue({ me: { profile: { user_id: 'u1' }, tp_age_band: '35_44' } });
    const { tree } = await mount({ kind: 'age_band', key: '25_34', label: '25 to 34' });
    expect(texts(tree.toJSON())).toContain('Share your age group in your training profile to see people your age.');
  });

  test('the locked state\'s tertiary row opens Training profile', async () => {
    useCommunityMe.mockReturnValue({ me: { profile: { user_id: 'u1' }, tp_age_band: null } });
    const { tree, navigation } = await mount({ kind: 'age_band', key: '25_34', label: '25 to 34' });
    const row = tree.root.findAll(
      (n) => n.props?.accessibilityLabel === 'Open Training profile' && typeof n.props.onPress === 'function',
    )[0];
    act(() => { row.props.onPress(); });
    expect(navigation.navigate).toHaveBeenCalledWith('CommunityTrainingProfile');
  });

  test('a matching band opens normally', async () => {
    useCommunityMe.mockReturnValue({ me: { profile: { user_id: 'u1' }, tp_age_band: '25_34' } });
    const { tree } = await mount({ kind: 'age_band', key: '25_34', label: '25 to 34' });
    expect(texts(tree.toJSON())).not.toContain('Share your age group');
    expect(loadDimension).toHaveBeenCalled();
  });
});

describe('RECENT (task 6, closing the phase 1 gap)', () => {
  const POST_ROW = {
    post: {
      id: 'p1', kind: 'session', payload: { sessionName: 'Upper A', duration: 40, workingSets: 10 },
      caption: null, created_at: Date.now(), comment_count: 0,
    },
    author: { user_id: 'u2', handle: 'sam', display_name: 'Sam Rees' },
    my_reaction: false,
  };

  test('loads via loadDimensionRecent and renders as ActivityItemRow', async () => {
    loadDimensionRecent.mockResolvedValue({ posts: [POST_ROW], cursor: 'c1' });
    const { tree } = await mount({ kind: 'discipline', key: 'powerlifting', label: 'Powerlifting' });

    expect(loadDimensionRecent).toHaveBeenCalledWith('discipline', 'powerlifting', expect.objectContaining({ limit: 20 }));
    const list = tree.root.findAll((n) => n.type === 'FlatList')[0];
    const item = list.props.data.find((i) => i.type === 'recent');
    expect(item).toBeTruthy();
    let itemTree = null;
    act(() => { itemTree = create(list.props.renderItem({ item })); });
    expect(texts(itemTree.toJSON())).toContain('Upper A');
  });

  test('onEndReached pages RECENT with the server cursor', async () => {
    loadDimensionRecent.mockResolvedValueOnce({ posts: [POST_ROW], cursor: 'c1' });
    const { tree } = await mount({ kind: 'discipline', key: 'powerlifting', label: 'Powerlifting' });
    let list = tree.root.findAll((n) => n.type === 'FlatList')[0];

    loadDimensionRecent.mockResolvedValueOnce({ posts: [{ ...POST_ROW, post: { ...POST_ROW.post, id: 'p2' } }], cursor: null });
    await act(async () => { await list.props.onEndReached(); });
    await flush();

    expect(loadDimensionRecent).toHaveBeenLastCalledWith('discipline', 'powerlifting', { cursor: 'c1', limit: 20 });
    list = tree.root.findAll((n) => n.type === 'FlatList')[0];
    expect(list.props.data.filter((i) => i.type === 'recent')).toHaveLength(2);
  });

  test('a Respect tap on a RECENT row calls reactToPost', async () => {
    loadDimensionRecent.mockResolvedValue({ posts: [POST_ROW], cursor: null });
    const { tree } = await mount({ kind: 'discipline', key: 'powerlifting', label: 'Powerlifting' });
    const list = tree.root.findAll((n) => n.type === 'FlatList')[0];
    const item = list.props.data.find((i) => i.type === 'recent');
    let itemTree = null;
    act(() => { itemTree = create(list.props.renderItem({ item })); });
    const respectBtn = itemTree.root.findAll(
      (n) => n.props?.accessibilityLabel === 'Give this post Respect' && typeof n.props.onPress === 'function',
    )[0];
    await act(async () => { respectBtn.props.onPress(); });
    // RE-ANCHORED 2026-09-22 (founder order item 1, "wire the pushes"):
    // reactToPost now takes the author id as a third argument so it can
    // notify them (feed.js centralises the notify call there); this row's
    // author is POST_ROW.author.user_id ('u2').
    expect(reactToPost).toHaveBeenCalledWith('p1', true, 'u2');
  });
});

describe('the seven physique-division pages: the Beat row and the calm-mode resting state', () => {
  test('a physique page carries the Beat signpost row', async () => {
    loadDimension.mockResolvedValue({ label: 'Bodybuilding', people: [], programmes: [], count: 4 });
    const { tree } = await mount({ kind: 'discipline', key: 'bodybuilding', label: 'Bodybuilding' });
    expect(texts(renderHeader(tree).toJSON())).toContain('Support with eating and body image: Beat');
  });

  test('a non-physique discipline page carries no Beat row', async () => {
    loadDimension.mockResolvedValue({ label: 'Powerlifting', people: [], programmes: [], count: 4 });
    const { tree } = await mount({ kind: 'discipline', key: 'powerlifting', label: 'Powerlifting' });
    expect(texts(renderHeader(tree).toJSON())).not.toContain('Support with eating and body image');
  });

  test('a non-discipline kind (gym, area, style, age_band) never carries the Beat row', async () => {
    const { tree } = await mount({ kind: 'gym', key: 'gym:v1', label: 'PureGym Leeds' });
    expect(texts(renderHeader(tree).toJSON())).not.toContain('Support with eating and body image');
  });

  test('suppressed (calm mode or an open ED flag): only the header, the Beat row and the resting line', async () => {
    readEdOrCalmSuppressed.mockResolvedValue(true);

    const { tree } = await mount({ kind: 'discipline', key: 'bodybuilding', label: 'Bodybuilding' });
    const text = texts(tree.toJSON());

    expect(text).toContain('Support with eating and body image: Beat');
    expect(text).toContain('This page is resting just now.');
    expect(text).not.toContain('Trained this week');
    expect(text).not.toContain('Recent');
    expect(text).not.toContain('This month and consistency');
  });

  // Lead ruling 2: the gate check runs BEFORE the loads, not only before
  // the render -- a suppressed physique page makes no dimension, board
  // or RECENT read at all.
  test('suppressed: readEdOrCalmSuppressed is checked for the viewer\'s own id, and NO cohort read runs', async () => {
    readEdOrCalmSuppressed.mockResolvedValue(true);
    await mount({ kind: 'discipline', key: 'bodybuilding', label: 'Bodybuilding' });

    expect(readEdOrCalmSuppressed).toHaveBeenCalledWith('u1');
    expect(loadDimension).not.toHaveBeenCalled();
    expect(loadBoard).not.toHaveBeenCalled();
    expect(loadDimensionRecent).not.toHaveBeenCalled();
  });

  test('a non-physique kind is never gated by the ED check, even when it would answer true', async () => {
    readEdOrCalmSuppressed.mockResolvedValue(true);
    loadDimension.mockResolvedValue({ label: 'Powerlifting', people: [], programmes: [], count: 4 });
    await mount({ kind: 'discipline', key: 'powerlifting', label: 'Powerlifting' });

    expect(loadDimension).toHaveBeenCalledWith('discipline', 'powerlifting', expect.any(Object));
  });

  test('not suppressed: the loads run, and the Beat row sits alongside the normal roster content', async () => {
    readEdOrCalmSuppressed.mockResolvedValue(false);
    loadDimension.mockResolvedValue({ label: 'Bodybuilding', people: [], programmes: [], count: 4 });
    const { tree } = await mount({ kind: 'discipline', key: 'bodybuilding', label: 'Bodybuilding' });
    const text = texts(renderHeader(tree).toJSON());
    expect(text).toContain('Support with eating and body image: Beat');
    // Quiet when empty: no heading over a roster with no one in it.
    expect(text).not.toContain('Trained this week');
    expect(loadDimension).toHaveBeenCalledWith('discipline', 'bodybuilding', expect.any(Object));
    expect(loadBoard).toHaveBeenCalled();
    expect(loadDimensionRecent).toHaveBeenCalled();
  });
});

// ─── Early days (26-EARLY-DAYS-SPEC.md 1.3, 1.4) ───────────────────────

describe('early days: the honest count line and the one action', () => {
  const ownGym = () => useCommunityMe.mockReturnValue({
    me: { profile: { user_id: 'u1', handle: 'rowan', gym_id: 'v1', gym_label: 'PureGym Leeds' }, tp_age_band: '25_34' },
  });

  /**
   * The page's list is a FlashList, mapped in Jest to the manual-mock
   * FlatList, which renders neither its header element nor its rows; both
   * are rendered here for real (the Hub suite's own pattern) so the label
   * line and the section break can be read and pressed.
   */
  function readList(tree) {
    const list = tree.root.findAll((n) => n.type === 'FlatList')[0];
    const parts = [];
    const trees = [];
    const header = list.props.ListHeaderComponent;
    if (header) {
      let part = null;
      act(() => { part = create(header); });
      trees.push(part);
      parts.push(texts(part.toJSON()));
    }
    for (const item of (list.props.data ?? [])) {
      let part = null;
      act(() => { part = create(list.props.renderItem({ item })); });
      trees.push(part);
      parts.push(texts(part.toJSON()));
    }
    const find = (label) => trees.flatMap((p) => p.root.findAll((n) => n.props?.accessibilityLabel === label && n.props?.onPress))[0];
    return { text: parts.join(' '), find };
  }

  test('the reader\'s own gym with nobody else: no line about being alone, only the invite', async () => {
    ownGym();
    loadDimension.mockResolvedValue({ label: 'PureGym Leeds', people: [], programmes: [], count: 0 });
    const { tree } = await mount({ kind: 'gym', key: 'gym:v1', label: 'PureGym Leeds' });
    const { text } = readList(tree);
    expect(text).not.toMatch(/Just you|No one else|0 members/);
    expect(text).toContain('Invite someone from PureGym Leeds');
  });

  test('the reader\'s own gym with others: "You and N others"', async () => {
    ownGym();
    loadDimension.mockResolvedValue({ label: 'PureGym Leeds', people: [], programmes: [], count: 2 });
    const { tree } = await mount({ kind: 'gym', key: 'gym:v1', label: 'PureGym Leeds' });
    expect(readList(tree).text).toContain('You and 2 others');
  });

  test('another gym: the line is unchanged and there is no invite', async () => {
    useCommunityMe.mockReturnValue({
      me: { profile: { user_id: 'u1', handle: 'rowan', gym_id: 'v9', gym_label: 'Other Gym' }, tp_age_band: '25_34' },
    });
    loadDimension.mockResolvedValue({ label: 'PureGym Leeds', people: [], programmes: [], count: 2 });
    const { tree } = await mount({ kind: 'gym', key: 'gym:v1', label: 'PureGym Leeds' });
    const { text } = readList(tree);
    expect(text).toContain('2 members');
    expect(text).not.toContain('You and');
    expect(text).not.toContain('Invite');
  });

  test('an own discipline page offers a training partner, not a gym mate', async () => {
    useCommunityMe.mockReturnValue({
      me: { profile: { user_id: 'u1', handle: 'rowan', discipline_keys: ['powerlifting'] }, tp_age_band: '25_34' },
    });
    loadDimension.mockResolvedValue({ label: 'Powerlifting', people: [], programmes: [], count: 0 });
    const { tree } = await mount({ kind: 'discipline', key: 'powerlifting', label: 'Powerlifting' });
    const { text } = readList(tree);
    expect(text).not.toContain('Just you');
    expect(text).toContain('Invite a training partner');
  });

  test('an own area page, matched by label (the card carries labels, not keys)', async () => {
    useCommunityMe.mockReturnValue({
      me: { profile: { user_id: 'u1', handle: 'rowan', area_label: 'Leeds', gym_label: 'PureGym Leeds' }, tp_age_band: '25_34' },
    });
    loadDimension.mockResolvedValue({ label: 'Leeds', people: [], programmes: [], count: 3 });
    const { tree } = await mount({ kind: 'area', key: 'leeds', label: 'Leeds' });
    expect(readList(tree).text).toContain('You and 3 others');
  });

  test('the invite shares the member\'s own link and gym', async () => {
    const { Share } = require('react-native');
    const share = jest.spyOn(Share, 'share').mockResolvedValue({ action: 'sharedAction' });
    ownGym();
    loadDimension.mockResolvedValue({ label: 'PureGym Leeds', people: [], programmes: [], count: 0 });
    const { tree } = await mount({ kind: 'gym', key: 'gym:v1', label: 'PureGym Leeds' });
    const invite = readList(tree).find('Invite someone to Volyume');
    expect(invite).toBeTruthy();
    await act(async () => { invite.props.onPress(); });
    await flush();
    expect(share).toHaveBeenCalledWith({ message: 'Join me on Volyume. I train at PureGym Leeds. https://volyume.app/u/?h=rowan' });
    share.mockRestore();
  });
});

// D221 visual law (lane 2A): the render is bands, the section header is the
// shared one, the first load is the true-shape skeleton, and the header
// carries no more than two bare glyphs. Source-level, comments stripped.
describe('D221 visual law: CommunityDimensionScreen', () => {
  const stripped = require('fs')
    .readFileSync(require('path').join(__dirname, '..', 'CommunityDimensionScreen.js'), 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:])\/\/[^\n]*/g, '$1');

  test('is built from bands, never the square skeleton, SectionLabel or Eyebrow', () => {
    expect(stripped).toContain("components/community/Band'");
    expect(stripped).not.toMatch(/\bSkeletonRow\b|\bSectionLabel\b|\bEyebrow\b/);
    expect(stripped).toMatch(/Skeleton(Person|Post)Row/);
  });

  test('has at most two header glyphs, with no circular container', () => {
    expect((stripped.match(/<HeaderGlyph\b/g) || []).length).toBeLessThanOrEqual(2);
    expect(stripped).not.toMatch(/headerBtn/);
  });
});

// Calm mode or an open ED flag on a NON-physique page: plain names, no
// ranking, counters, presence or door to a board.
describe('a quiet viewer on a non-physique page', () => {
  const rosterRow = (id, name, rank) => ({
    card: { user_id: id, handle: name.toLowerCase(), display_name: name },
    metric: 4 - rank, trainedDays: ['mon'], trainedToday: true, isYou: false, rank,
  });
  async function open() {
    loadDimension.mockResolvedValue({ label: 'Powerlifting', people: [], programmes: [], count: 6 });
    loadBoard.mockResolvedValue({
      rows: [rosterRow('u2', 'Zed', 1), rosterRow('u3', 'Amy', 2)], you: null, count: 9, thresholdMet: true, cursor: null,
    });
    return mount({ kind: 'discipline', key: 'powerlifting', label: 'Powerlifting' });
  }

  test('roster is names A to Z with nothing else; no Respect-all, no board door, no trained today', async () => {
    readEdOrCalmSuppressed.mockResolvedValue(true);
    const { tree } = await open();
    const list = tree.root.findAll((n) => n.type === 'FlatList')[0];
    const people = list.props.data.filter((i) => i.type === 'person');
    expect(people.map((i) => i.row.card.display_name)).toEqual(['Amy', 'Zed']);
    for (const item of people) {
      let row;
      act(() => { row = create(list.props.renderItem({ item })); });
      const person = row.root.findAll((n) => n.props?.person)[0].props;
      expect([person.rank, person.metric, person.days, person.trainedToday]).toEqual([undefined, undefined, undefined, undefined]);
    }
    let brk;
    act(() => { brk = create(list.props.renderItem({ item: list.props.data.find((i) => i.type === 'sectionBreak') })); });
    expect(brk.root.findAll((n) => n.props?.accessibilityLabel === 'This month and consistency')).toHaveLength(0);
    expect(brk.root.findAll((n) => n.props?.scopeKey !== undefined)).toHaveLength(0);
    const head = texts(renderHeader(tree).toJSON());
    expect(head).not.toContain('trained today');
    expect(head).not.toContain('Trained this week');
    expect(head).toContain('People');
  });

  test('an open viewer still sees the ranked roster', async () => {
    readEdOrCalmSuppressed.mockResolvedValue(false);
    const { tree } = await open();
    const list = tree.root.findAll((n) => n.type === 'FlatList')[0];
    expect(list.props.data.filter((i) => i.type === 'person').map((i) => i.row.card.display_name)).toEqual(['Zed', 'Amy']);
    expect(texts(renderHeader(tree).toJSON())).toContain('Trained this week');
  });
});
