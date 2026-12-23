/**
 * CommunityPrivacyScreen -- granular privacy (community product audit
 * `docs/community-product-audit-2026-09-07/40-GAP-CLOSURE.md` §1
 * "Granular privacy"; server contract `community_set_show_gym`,
 * `community_set_show_place` in `supabase/migrate_164_community_gap_
 * closure.sql` Part 8).
 *
 * What this suite pins:
 *  1. "Show my gym" and "Show my place" start ON by default and reflect
 *     `profile.show_gym`/`show_place` once `me` carries them.
 *  2. Toggling either calls the matching RPC wrapper and refreshes `me`;
 *     a failure reverts the switch and shows a calm toast.
 *  3. A `rules_outdated` refusal sends the person to CommunityRules
 *     instead of a generic error, and the switch still reverts.
 *  4. "Followers" and "Connections" rows navigate to their screens.
 *  5. "Share what I did" shows stored on AND turned on by the person on this
 *     phone (D254); turning it on records that, a failed record leaves it off.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { create, act } from 'react-test-renderer';
import { firstPostConfirmedKey, readFirstPostConfirmed } from '../../lib/community/firstPost';

jest.mock('react-native-safe-area-context', () => ({ SafeAreaView: ({ children }) => children }));
jest.mock('@expo/vector-icons/Ionicons', () => () => null);
jest.mock('../../components/BackHeader', () => () => null);
jest.mock('../../components/community/ProfileCard', () => () => null);
jest.mock('../../components/community/PrivacyReceipt', () => () => null);
jest.mock('../../components/AppAlert', () => ({ appAlert: jest.fn() }));
jest.mock('../../lib/haptics', () => ({ selection: jest.fn(), commit: jest.fn() }));

const mockToastShow = jest.fn();
jest.mock('../../components/Toast', () => ({ useToast: () => ({ show: mockToastShow }) }));

const mockRefresh = jest.fn();
jest.mock('../../hooks/useCommunityMe', () => ({ __esModule: true, default: jest.fn() }));

jest.mock('../../lib/community', () => ({
  relationships: jest.fn().mockResolvedValue({ blocked: [], muted: [] }),
  unblockUser: jest.fn(),
  unmuteUser: jest.fn(),
  upsertProfile: jest.fn(),
  leaveCommunity: jest.fn(),
  hasProfile: (me) => !!me?.profile?.handle,
  setConnectFrom: jest.fn(),
  CONNECT_FROM_VALUES: { anyone: 'Anyone', followers: 'People who follow me', nobody: 'Nobody' },
  setShowGym: jest.fn(),
  setShowPlace: jest.fn(),
  SESSIONS_AUDIENCE_VALUES: ['followers', 'groups', 'everyone'],
  SESSIONS_AUDIENCE_LABELS: { followers: 'Followers', groups: 'My groups', everyone: 'Everyone' },
  listMyGroups: jest.fn(() => Promise.resolve([])),
  readShareSettings: jest.fn(() => Promise.resolve(null)),
  writeShareSettings: jest.fn(() => Promise.resolve()),
  publishSharingSettings: jest.fn(() => Promise.resolve({ sent: true, reason: null })),
  setSharingPublishPending: jest.fn(() => Promise.resolve()),
  readShowTrainingNow: jest.fn(() => Promise.resolve(false)),
}));

import {
  setShowGym, setShowPlace, readShareSettings, writeShareSettings,
} from '../../lib/community';
import useCommunityMe from '../../hooks/useCommunityMe';
import CommunityPrivacyScreen from '../CommunityPrivacyScreen';

function byLabel(tree, label) {
  return tree.root.findAll((n) => n.props?.accessibilityLabel === label
    && (n.props?.onPress || n.props?.onValueChange))[0];
}

const PROFILE = {
  handle: 'lifter1', visibility: 'public', show_gym: true, show_place: true,
};

function mockMe(overrides = {}) {
  useCommunityMe.mockReturnValue({
    me: { profile: { ...PROFILE, ...overrides }, connect_from: 'anyone', is_moderator: false },
    refresh: mockRefresh,
  });
}

const mounted = [];
afterEach(async () => {
  await act(async () => { mounted.splice(0).forEach((tree) => tree.unmount()); });
});

async function mount() {
  const navigation = { navigate: jest.fn(), goBack: jest.fn() };
  let tree;
  await act(async () => {
    tree = create(<CommunityPrivacyScreen navigation={navigation} />);
  });
  mounted.push(tree);
  await act(async () => { for (let i = 0; i < 8; i += 1) await Promise.resolve(); });
  return { tree, navigation };
}

beforeEach(() => {
  jest.clearAllMocks();
  mockMe();
  setShowGym.mockResolvedValue({});
  setShowPlace.mockResolvedValue({});
});

test('Show my gym and Show my place start ON', async () => {
  const { tree } = await mount();
  expect(byLabel(tree, 'Show my gym').props.value).toBe(true);
  expect(byLabel(tree, 'Show my place').props.value).toBe(true);
});

test('reflects show_gym/show_place false from the profile', async () => {
  mockMe({ show_gym: false, show_place: false });
  const { tree } = await mount();
  expect(byLabel(tree, 'Show my gym').props.value).toBe(false);
  expect(byLabel(tree, 'Show my place').props.value).toBe(false);
});

test('toggling Show my gym off calls setShowGym and refreshes me', async () => {
  const { tree } = await mount();
  await act(async () => { byLabel(tree, 'Show my gym').props.onValueChange(false); });
  expect(setShowGym).toHaveBeenCalledWith(false);
  expect(mockRefresh).toHaveBeenCalledWith(true);
});

test('toggling Show my place off calls setShowPlace and refreshes me', async () => {
  const { tree } = await mount();
  await act(async () => { byLabel(tree, 'Show my place').props.onValueChange(false); });
  expect(setShowPlace).toHaveBeenCalledWith(false);
  expect(mockRefresh).toHaveBeenCalledWith(true);
});

test('a failed toggle reverts the switch and shows a calm toast', async () => {
  setShowGym.mockRejectedValueOnce({ code: 'unavailable' });
  const { tree } = await mount();
  await act(async () => { byLabel(tree, 'Show my gym').props.onValueChange(false); });
  expect(byLabel(tree, 'Show my gym').props.value).toBe(true);
  expect(mockToastShow).toHaveBeenCalledWith('Could not change that just now.', { variant: 'error' });
});

test('rules_outdated sends the person to CommunityRules and reverts the switch', async () => {
  setShowPlace.mockRejectedValueOnce({ code: 'rules_outdated' });
  const { tree, navigation } = await mount();
  await act(async () => { byLabel(tree, 'Show my place').props.onValueChange(false); });
  expect(navigation.navigate).toHaveBeenCalledWith('CommunityRules', { mustAccept: true });
  expect(byLabel(tree, 'Show my place').props.value).toBe(true);
});

// B12 (2026-12-19): the Followers and Connections rows are on You (the one home), so this screen no longer carries them.
test('Followers and Connections rows are not repeated here', async () => {
  const { tree } = await mount();
  expect(byLabel(tree, 'See and manage your followers')).toBeUndefined();
  expect(byLabel(tree, 'See and manage your connections')).toBeUndefined();
});
const stripped = (f) => require('fs').readFileSync(require('path').join(__dirname, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/[^\n]*/g, '$1');

function headerTitles(tree) {
  return tree.root
    .findAll((n) => typeof n.type === 'string' && n.props?.accessibilityRole === 'header')
    .map((n) => n.props.children);
}

test('D221 lane 2B: sections carry header roles, rows are 48 dp targets, the screen is bands', async () => {
  const { tree } = await mount();
  expect(headerTitles(tree)).toEqual(expect.arrayContaining([
    'Who can follow you', 'Connection requests', 'Blocked', 'Muted',
  ]));
  const src = stripped('../CommunityPrivacyScreen.js');
  expect(src).not.toMatch(/SectionLabel|SettingRow|SkeletonRow|<Switch[\s>]/);
  expect(src).toContain('<PrivacyReceipt inBand />');
  // A section with nothing in it is one quiet line.
  const text = JSON.stringify(tree.toJSON());
  expect(text).toContain('You have not blocked anyone.');
  expect(text).toContain('You have not muted anyone.');
});

// LOC-870 F-054: the privacy page is named for what it is, the connection
// request group has a short heading, and the line under it never strands a word.
describe('F-054 Community privacy headings and wording', () => {
  test('the screen header is "Community privacy" (not the tab name)', async () => {
    const { tree } = await mount();
    const titles = tree.root.findAll((n) => n.props?.title === 'Community privacy');
    expect(titles.length).toBeGreaterThan(0);
    expect(tree.root.findAll((n) => n.props?.title === 'Community')).toHaveLength(0);
  });

  test('the connection-request group is "Connection requests", heading and accessibility name', async () => {
    const { tree } = await mount();
    expect(headerTitles(tree)).toContain('Connection requests');
    expect(headerTitles(tree)).not.toContain('Who can send you connection requests');
    expect(tree.root.findAll((n) => n.props?.accessibilityLabel === 'Connection requests' && n.props?.style).length).toBeGreaterThan(0);
  });

  test('"nobody" reads as a short sentence and all three sentences live in one map', async () => {
    mockMe();
    useCommunityMe.mockReturnValue({
      me: { profile: PROFILE, connect_from: 'nobody', is_moderator: false },
      refresh: mockRefresh,
    });
    const { tree } = await mount();
    expect(JSON.stringify(tree.toJSON())).toContain('No one can ask to connect with you.');
    const src = stripped('../CommunityPrivacyScreen.js');
    expect(src).toMatch(/const CONNECT_FROM_LINES = \{[^}]*anyone:[^}]*followers:[^}]*nobody:[^}]*\}/);
    expect(src).not.toMatch(/Nobody can send/);
  });

  // B12 (2026-12-19): the profile, followers, connections, rules and training profile rows were duplicates of You's rows and are gone from this screen.
  test('the one receipt stays, and every row is still there', async () => {
    const { tree } = await mount();
    const src = stripped('../CommunityPrivacyScreen.js');
    expect(src.match(/<PrivacyReceipt/g)).toHaveLength(1);
    expect(src).toContain('<PrivacyReceipt inBand />');
    for (const label of ['Show my gym', 'Show my place', 'Leave Community']) {
      expect(byLabel(tree, label)).toBeTruthy();
    }
  });
});

describe('"Share what I did" shows what actually happens (D254)', () => {
  const sharing = (tree) => tree.root.findAll(
    (n) => n.props?.title === 'Share what I did' && typeof n.props?.onValueChange === 'function',
  )[0];
  const turnOn = async (tree) => {
    await act(async () => { sharing(tree).props.onValueChange(true); });
    await act(async () => { for (let i = 0; i < 12; i += 1) await Promise.resolve(); });
  };
  beforeEach(async () => {
    await AsyncStorage.removeItem(firstPostConfirmedKey('u1'));
    mockMe({ user_id: 'u1' });
    readShareSettings.mockResolvedValue({ share_sessions: true, sessions_audience: 'followers' });
  });

  test('stored on but never turned on here shows off and says nothing posts on its own', async () => {
    const { tree } = await mount();
    expect(sharing(tree).props.value).toBe(false);
    expect(sharing(tree).props.subtitle).toMatch(/not posted on their own/);
  });

  test('turning it on saves, records the confirmation and names the audience', async () => {
    const { tree } = await mount();
    await turnOn(tree);
    expect(writeShareSettings).toHaveBeenCalledWith('u1', expect.objectContaining({ share_sessions: true }));
    expect(await readFirstPostConfirmed('u1')).toBe(true);
    expect(sharing(tree).props.value).toBe(true);
    expect(sharing(tree).props.subtitle)
      .toBe('Finished workouts are posted when you finish them, to people who follow you.');
  });

  test('a confirmation that cannot be written leaves it off, with the calm toast', async () => {
    const { tree } = await mount();
    AsyncStorage.setItem.mockRejectedValueOnce(new Error('disk'));
    await turnOn(tree);
    expect(sharing(tree).props.value).toBe(false);
    expect(await readFirstPostConfirmed('u1')).toBe(false);
    expect(mockToastShow).toHaveBeenCalledWith('Could not change that just now.', { variant: 'error' });
  });
});

// D255: "You are not in Community yet" is a claim, drawn only once membership has been read.
const textOf = (tree) => JSON.stringify(tree.toJSON());

test('while membership is pending, neither "not in Community yet" nor Open Community is drawn', async () => {
  useCommunityMe.mockReturnValue({ me: { profile: null }, loading: true, error: null, refresh: mockRefresh });
  const { tree } = await mount();
  expect(textOf(tree)).not.toContain('You are not in Community yet');
  expect(textOf(tree)).not.toContain('Open Community');
  expect(textOf(tree)).toContain('"accessibilityLabel":"Loading"');
});

test('a failed membership read offers Try again, never "not in Community yet"', async () => {
  useCommunityMe.mockReturnValue({ me: { profile: null }, loading: false, error: 'unavailable', refresh: mockRefresh });
  const { tree } = await mount();
  expect(textOf(tree)).not.toContain('You are not in Community yet');
  expect(textOf(tree)).toContain('Could not load your Community settings');
});

test('a read that found no profile says so', async () => {
  useCommunityMe.mockReturnValue({ me: { profile: null }, loading: false, error: null, refresh: mockRefresh });
  const { tree } = await mount();
  expect(textOf(tree)).toContain('You are not in Community yet');
});
