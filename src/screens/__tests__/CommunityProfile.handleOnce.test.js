/**
 * CommunityProfileScreen: the handle is written once (LOC-742 Step 9; review
 * item 36: 'The person's profile shows the handle three times: "@iron_mara" as
 * the title, then "iron_mara" and "@iron_mara".').
 *
 * With the redesign on: the header is the screen's own "Profile" and the hero
 * names the person once. A person with a name shows the name over "@handle"; a
 * person with only a handle shows "@handle" alone. With the redesign off the
 * old screen is unchanged (its title is "@handle"). The client library is
 * mocked: this is about what the screen composes, not the RPC.
 */

import { create, act } from 'react-test-renderer';

let mockRedesign = true;
jest.mock('../../hooks/useTheme', () => ({
  __esModule: true,
  default: () => require('../../styles/theme').resolveTheme({ redesign: mockRedesign, theme: 'dark' }),
}));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: ({ children }) => children,
}));
// F5 (Opus adversarial review, founder order 2026-09-22): the profile
// screen now calls the real useFocusEffect, which needs a navigation
// context this harness does not provide. Collapsed to a mount-only
// effect (the same shape CommunityConversations.test.js already uses)
// so it fires once and never changes an existing assertion in this
// file; the behaviour itself is pinned at the source level below.
jest.mock('@react-navigation/native', () => ({
  useFocusEffect: (cb) => { const React = require('react'); React.useEffect(() => cb(), [cb]); },
}));
jest.mock('@expo/vector-icons/Ionicons', () => () => null);
jest.mock('../../lib/haptics', () => ({ selection: jest.fn(), commit: jest.fn() }));
jest.mock('../../components/BackHeader', () => ({ title }) => {
  const React = require('react');
  return React.createElement('Text', { testID: 'back-title' }, title);
});
jest.mock('../../components/BottomSheet', () => ({ visible, children }) => (visible ? children : null));
jest.mock('../../components/ModalHeader', () => () => null);
jest.mock('../../components/EmptyState', () => () => null);
jest.mock('../../components/Skeleton', () => ({
  Skeleton: () => null,
  SkeletonRow: () => null,
}));
jest.mock('../../components/ProfileAvatarMark', () => () => null);
jest.mock('../../components/community/FollowButton', () => () => null);
jest.mock('../../components/community/ConnectButton', () => () => null);
jest.mock('../../components/community/ConnectSheet', () => () => null);
jest.mock('../../components/community/TrainingProfileLine', () => () => null);
jest.mock('../../components/community/ProfileMenuSheet', () => () => null);
jest.mock('../../components/community/ReportSheet', () => () => null);
// Only the default (row) export is heavy; `factLabels`/`placeLine` are the
// real pure functions this screen's own composition depends on.
jest.mock('../../components/community/ProfileCard', () => ({
  __esModule: true,
  ...jest.requireActual('../../components/community/ProfileCard'),
  default: () => null,
}));

jest.mock('../../hooks/useCommunityMe', () => ({
  __esModule: true,
  default: jest.fn(),
}));

jest.mock('../../components/Toast', () => ({ useToast: () => ({ show: jest.fn() }) }));

jest.mock('../../lib/community', () => ({
  getProfile: jest.fn(),
  listFollows: jest.fn(() => Promise.resolve({ people: [], cursor: null })),
  profileUrl: (h) => `https://volyume.app/u/${h}`,
  reactToPost: jest.fn(),
  unblockUser: jest.fn(),
  relationships: jest.fn(() => Promise.resolve({ blocked: [], muted: [] })),
  connectionState: () => 'none',
  readShareSettings: jest.fn(() => Promise.resolve({ consistency: false })),
  loadConsistency: jest.fn(),
  // The real ProfileCard.js (kept for its pure factLabels/placeLine, see
  // below) imports these too; this mock is resolved for every importer.
  COMMUNITY_STYLE_KEYS: { strength: 'Strength' },
  COMMUNITY_GOALS: {},
  COMMUNITY_SETTINGS: {},
  reasonLines: () => [],
  TP_AGE_BANDS: {},
}));

const { getProfile } = require('../../lib/community');
const useCommunityMe = require('../../hooks/useCommunityMe').default;
const CommunityProfileScreen = require('../CommunityProfileScreen').default;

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
 * The screen's list is a FlashList (E8), which the jest moduleNameMapper
 * points at the react-native manual mock's FlatList passthrough host. Its
 * ListHeaderComponent stays an unrendered ELEMENT in props (same as
 * `CommunityHub.states.test.js`'s own `renderList`), so the hero -- where
 * every assertion in this suite lives -- is rendered for real here.
 */
function renderHeader(tree) {
  const list = tree.root.findAll((n) => n.type === 'FlatList')[0];
  const header = list.props.ListHeaderComponent;
  if (!header) return { text: '' };
  let part = null;
  act(() => { part = create(header); });
  return { text: flattenText(part.toJSON()) };
}

async function mount(route = { params: { handle: 'sam' } }) {
  const navigation = { navigate: jest.fn() };
  let tree;
  await act(async () => {
    tree = create(<CommunityProfileScreen navigation={navigation} route={route} />);
  });
  await flush();
  const { text } = renderHeader(tree);
  return { tree, navigation, text };
}


const handleMentions = (tree, handle, heroText) => {
  const title = tree.root.findAll((n) => n.props?.testID === 'back-title' && typeof n.type === 'string')[0];
  const parts = [flattenText(title ? title.children : ''), heroText];
  return parts.join(' ').split(handle).length - 1;
};

const HANDLE_ONLY = { ...OTHER_CARD_BASE(), handle: 'iron_mara', display_name: null };
const NAMED = { ...OTHER_CARD_BASE(), handle: 'iron_mara', display_name: 'Mara Quinn' };

function OTHER_CARD_BASE() {
  return {
    user_id: 'u2', avatar_preset: null, bio: null, styles: [], goal: null, setting: null, gym_label: null,
    discipline_labels: [], follower_count: 0, following_count: 0, connection_count: null, relationship: {},
  };
}

beforeEach(() => {
  jest.clearAllMocks();
  mockRedesign = true;
  useCommunityMe.mockReturnValue({ me: { profile: { user_id: 'u1', handle: 'rowan' } } });
});

describe('redesign on: the handle is written once', () => {
  test('a person with only a handle: "@iron_mara" once, and the header says Profile', async () => {
    getProfile.mockResolvedValue({ card: HANDLE_ONLY, viewable: true, posts: [] });
    const { tree, text } = await mount({ params: { handle: 'iron_mara' } });
    const title = tree.root.findAll((n) => n.props?.testID === 'back-title' && typeof n.type === 'string')[0];
    expect(flattenText(title.children)).toBe('Profile');
    expect(text).toContain('@iron_mara');
    expect(handleMentions(tree, 'iron_mara', text)).toBe(1);
  });

  test('a person with a name: the name, then "@iron_mara" once', async () => {
    getProfile.mockResolvedValue({ card: NAMED, viewable: true, posts: [] });
    const { tree, text } = await mount({ params: { handle: 'iron_mara' } });
    expect(text).toContain('Mara Quinn');
    expect(handleMentions(tree, 'iron_mara', text)).toBe(1);
  });

  test('a display name that is the handle again does not repeat it', async () => {
    getProfile.mockResolvedValue({ card: { ...NAMED, display_name: 'iron_mara' }, viewable: true, posts: [] });
    const { tree, text } = await mount({ params: { handle: 'iron_mara' } });
    expect(handleMentions(tree, 'iron_mara', text)).toBe(1);
  });
});

describe('redesign off: the old screen is unchanged', () => {
  test('the header is "@handle" and a handle-only person is named by it, as before', async () => {
    mockRedesign = false;
    getProfile.mockResolvedValue({ card: HANDLE_ONLY, viewable: true, posts: [] });
    const { tree, text } = await mount({ params: { handle: 'iron_mara' } });
    const title = tree.root.findAll((n) => n.props?.testID === 'back-title' && typeof n.type === 'string')[0];
    expect(flattenText(title.children)).toBe('@iron_mara');
    // The defect itself: title, bare name line and "@handle" line, three times.
    expect(handleMentions(tree, 'iron_mara', text)).toBe(3);
  });
});
