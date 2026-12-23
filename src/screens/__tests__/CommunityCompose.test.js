/**
 * CommunityComposeScreen: posting and "Add a note" (communities revamp
 * 2026-09-10, `docs/communities-revamp-2026-09-10/23-PHASE3-SPEC.md`
 * sections 2 and 3).
 *
 * What this suite pins:
 *  - a manual post's audience chooser offers Followers / Everyone (radio)
 *    plus the caller's own groups (checkboxes); picking a group sets
 *    `visibility: 'groups'` and sends exactly that group's id, clearing
 *    the radio; picking Followers/Everyone clears any chosen group;
 *  - only groups the caller is a member of are offered or preset: an
 *    invite or a pending request cannot be posted to (D254);
 *  - "Add a note" (`route.params.postId` present) shows no audience
 *    chooser at all, previews the item's own payload without a network
 *    read, and Save calls `setPostNote`, never `createPost`.
 */

import { create, act } from 'react-test-renderer';

jest.mock('react-native-safe-area-context', () => ({ SafeAreaView: ({ children }) => children }));
jest.mock('@expo/vector-icons/Ionicons', () => () => null);
jest.mock('../../components/BackHeader', () => (props) => props?.title ?? null);
jest.mock('../../components/community/PostRow', () => () => null);
jest.mock('../../components/Toast', () => ({ useToast: () => ({ show: jest.fn() }) }));
jest.mock('../../lib/haptics', () => ({ selection: jest.fn(), commit: jest.fn() }));
jest.mock('../../lib/errorLog', () => ({ logError: jest.fn(), logWarn: jest.fn(), logInfo: jest.fn() }));
jest.mock('../../store/useAppStore', () => ({
  __esModule: true,
  default: (sel) => sel({ user: { id: 'u1' }, units: 'metric' }),
}));

jest.mock('../../lib/community', () => ({
  loadMe: jest.fn(),
  hasProfile: (me) => !!me?.profile?.handle,
  createPost: jest.fn(),
  setPostNote: jest.fn(),
  listMyGroups: jest.fn(),
  buildPrPayload: jest.fn(() => ({ exerciseName: 'Squat' })),
  buildSessionPayload: jest.fn(() => ({ sessionName: 'Upper A' })),
  buildBlockPayload: jest.fn(() => ({ weeks: 4 })),
  buildMilestonePayload: jest.fn(() => ({ kind: 'streak' })),
  CAPTION_MAX: 280,
  sessionShareGateState: jest.fn(async () => ({ allowed: true, gated: false })),
}));

const {
  loadMe, createPost, setPostNote, listMyGroups,
} = require('../../lib/community');
import CommunityComposeScreen from '../CommunityComposeScreen';

async function flush() {
  await act(async () => {
    for (let i = 0; i < 10; i += 1) await Promise.resolve();
  });
}

const mounted = [];
afterEach(async () => {
  await act(async () => { mounted.splice(0).forEach((tree) => tree.unmount()); });
});

async function mount(params) {
  const navigation = { navigate: jest.fn(), replace: jest.fn(), goBack: jest.fn() };
  let tree = null;
  await act(async () => {
    tree = create(<CommunityComposeScreen navigation={navigation} route={{ params }} />);
  });
  mounted.push(tree);
  await flush();
  return { tree, navigation };
}

function chip(tree, label) {
  return tree.root.findAll((n) => typeof n.type === 'function' && n.props?.label === label && n.props?.onPress)[0];
}

beforeEach(() => {
  jest.clearAllMocks();
  loadMe.mockResolvedValue({ me: { profile: { user_id: 'u1', handle: 'rowan_lifts' } } });
  listMyGroups.mockResolvedValue([]);
});

const { preloadModuleGraph } = require('../../__tests__/mountGuards');
preloadModuleGraph(require.resolve('../CommunityComposeScreen'));

describe('manual post: the audience chooser', () => {
  test('offers Followers and Everyone with no groups when the caller is in none', async () => {
    const { tree } = await mount({ kind: 'session', workoutId: 'w1' });
    expect(chip(tree, 'Followers')).toBeTruthy();
    expect(chip(tree, 'Everyone')).toBeTruthy();
    expect(chip(tree, 'Followers').props.selected).toBe(true);
  });

  // F13 (fresh-eyes review): a minor never gets "Everyone" as a post
  // audience, same posture as the Training profile audience row.
  test('F13: a minor sees Followers but never Everyone', async () => {
    loadMe.mockResolvedValue({ me: { profile: { user_id: 'u1', handle: 'rowan_lifts' }, is_minor: true } });
    const { tree } = await mount({ kind: 'session', workoutId: 'w1' });
    expect(chip(tree, 'Followers')).toBeTruthy();
    expect(chip(tree, 'Everyone')).toBeFalsy();
  });

  test('F13: an adult still sees Everyone', async () => {
    loadMe.mockResolvedValue({ me: { profile: { user_id: 'u1', handle: 'rowan_lifts' }, is_minor: false } });
    const { tree } = await mount({ kind: 'session', workoutId: 'w1' });
    expect(chip(tree, 'Everyone')).toBeTruthy();
  });

  test('the caller\'s own groups render as additional chips', async () => {
    listMyGroups.mockResolvedValue([
      { group: { id: 'g1', name: 'Iron Collective' }, state: 'member' },
      { group: { id: 'g2', name: 'Leeds crew' }, state: 'member' },
    ]);
    const { tree } = await mount({ kind: 'session', workoutId: 'w1' });
    expect(chip(tree, 'Iron Collective')).toBeTruthy();
    expect(chip(tree, 'Leeds crew')).toBeTruthy();
  });

  // Phase 3, lead ruling: CommunityGroupScreen's "Share a workout with
  // the group" hands over presetGroupId.
  test('presetGroupId preselects that group when the caller is still a member of it', async () => {
    listMyGroups.mockResolvedValue([
      { group: { id: 'g1', name: 'Iron Collective' }, state: 'member' },
      { group: { id: 'g2', name: 'Leeds crew' }, state: 'member' },
    ]);
    const { tree } = await mount({ kind: 'session', workoutId: 'w1', presetGroupId: 'g2' });
    expect(chip(tree, 'Leeds crew').props.selected).toBe(true);
    expect(chip(tree, 'Iron Collective').props.selected).toBe(false);
    expect(chip(tree, 'Followers').props.selected).toBe(false);
  });

  test('invited and requested groups are neither offered nor preset', async () => {
    listMyGroups.mockResolvedValue([
      { group: { id: 'g1', name: 'Iron Collective' }, state: 'member' },
      { group: { id: 'g2', name: 'Leeds crew' }, state: 'invited' },
      { group: { id: 'g3', name: 'York lifters' }, state: 'requested' },
    ]);
    const { tree } = await mount({ kind: 'session', workoutId: 'w1', presetGroupId: 'g2' });
    expect(chip(tree, 'Iron Collective')).toBeTruthy();
    expect(chip(tree, 'Leeds crew')).toBeFalsy();
    expect(chip(tree, 'York lifters')).toBeFalsy();
    expect(chip(tree, 'Followers').props.selected).toBe(true);
  });

  test('a presetGroupId the caller is no longer a member of is ignored, never taken on faith', async () => {
    listMyGroups.mockResolvedValue([{ group: { id: 'g1', name: 'Iron Collective' }, state: 'member' }]);
    const { tree } = await mount({ kind: 'session', workoutId: 'w1', presetGroupId: 'stale-group' });
    expect(chip(tree, 'Followers').props.selected).toBe(true);
  });

  test('picking a group sets visibility to groups and clears the radio; posting sends that group id', async () => {
    listMyGroups.mockResolvedValue([{ group: { id: 'g1', name: 'Iron Collective' }, state: 'member' }]);
    createPost.mockResolvedValue({ id: 'p1' });
    const { tree } = await mount({ kind: 'session', workoutId: 'w1' });

    await act(async () => { chip(tree, 'Iron Collective').props.onPress(); });
    await flush();
    expect(chip(tree, 'Iron Collective').props.selected).toBe(true);
    expect(chip(tree, 'Followers').props.selected).toBe(false);

    const post = tree.root.findAll((n) => n.props?.title === 'Post' && n.props?.onPress)[0];
    await act(async () => { post.props.onPress(); });
    await flush();

    expect(createPost).toHaveBeenCalledWith(expect.objectContaining({
      visibility: 'groups', groupIds: ['g1'],
    }));
  });

  test('picking Everyone after a group clears the group selection', async () => {
    listMyGroups.mockResolvedValue([{ group: { id: 'g1', name: 'Iron Collective' }, state: 'member' }]);
    createPost.mockResolvedValue({ id: 'p1' });
    const { tree } = await mount({ kind: 'session', workoutId: 'w1' });

    await act(async () => { chip(tree, 'Iron Collective').props.onPress(); });
    await act(async () => { chip(tree, 'Everyone').props.onPress(); });
    await flush();

    const post = tree.root.findAll((n) => n.props?.title === 'Post' && n.props?.onPress)[0];
    await act(async () => { post.props.onPress(); });
    await flush();

    expect(createPost).toHaveBeenCalledWith(expect.objectContaining({
      visibility: 'public', groupIds: null,
    }));
  });
});

describe('note: a first post without a workout (founder order 2026-09-22 item 5, audit A-05)', () => {
  test('needs no workout or payload: the preview renders immediately, never "Nothing to post yet"', async () => {
    const { tree } = await mount({ kind: 'note' });
    // Finding the Post button at all proves the screen took the main
    // branch, not the "Nothing to post yet" EmptyState one (mutually
    // exclusive branches of the same ternary).
    expect(tree.root.findAll((n) => n.props?.title === 'Post' && n.props?.onPress)).toHaveLength(1);
    expect(tree.root.findAll((n) => n.props?.title === 'Go back')).toHaveLength(0);
  });

  test('Post is disabled until the caption has text', async () => {
    const { tree } = await mount({ kind: 'note' });
    const post = () => tree.root.findAll((n) => n.props?.title === 'Post' && n.props?.onPress)[0];
    expect(post().props.disabled).toBe(true);

    // F11: a note's field carries "Your note", not "Caption".
    const field = tree.root.findAll((n) => n.props?.accessibilityLabel === 'Your note' && n.props?.onChangeText)[0];
    await act(async () => { field.props.onChangeText('Hello everyone'); });
    expect(post().props.disabled).toBe(false);
  });

  test('a whitespace-only caption still leaves Post disabled', async () => {
    const { tree } = await mount({ kind: 'note' });
    const field = tree.root.findAll((n) => n.props?.accessibilityLabel === 'Your note' && n.props?.onChangeText)[0];
    await act(async () => { field.props.onChangeText('   '); });
    const post = tree.root.findAll((n) => n.props?.title === 'Post' && n.props?.onPress)[0];
    expect(post.props.disabled).toBe(true);
  });

  test('posting sends kind note with an empty payload and the typed caption', async () => {
    createPost.mockResolvedValue({ id: 'p1' });
    const { tree, navigation } = await mount({ kind: 'note' });
    const field = tree.root.findAll((n) => n.props?.accessibilityLabel === 'Your note' && n.props?.onChangeText)[0];
    await act(async () => { field.props.onChangeText('Hello everyone'); });

    const post = tree.root.findAll((n) => n.props?.title === 'Post' && n.props?.onPress)[0];
    await act(async () => { post.props.onPress(); });
    await flush();

    expect(createPost).toHaveBeenCalledWith(expect.objectContaining({
      kind: 'note', payload: {}, caption: 'Hello everyone',
    }));
    expect(navigation.replace).toHaveBeenCalledWith('CommunityPost', { id: 'p1' });
  });
});

describe('F7 (lead ruling, Opus adversarial review): a note\'s visibility default', () => {
  // L12 (D221) replaced the note-only rule with the one profile-default
  // rule: the audience is the person's own default, for every kind.
  test('an adult whose profile default is everyone composing a note defaults to Everyone', async () => {
    loadMe.mockResolvedValue({ me: { profile: { user_id: 'u1', handle: 'rowan_lifts' }, is_minor: false, sessions_audience: 'everyone' } });
    const { tree } = await mount({ kind: 'note' });
    expect(chip(tree, 'Everyone').props.selected).toBe(true);
    expect(chip(tree, 'Followers').props.selected).toBe(false);
  });

  test('a minor composing a note stays on Followers, exactly as every other kind already forces', async () => {
    loadMe.mockResolvedValue({ me: { profile: { user_id: 'u1', handle: 'rowan_lifts' }, is_minor: true } });
    const { tree } = await mount({ kind: 'note' });
    expect(chip(tree, 'Followers').props.selected).toBe(true);
    expect(chip(tree, 'Everyone')).toBeFalsy();
  });

  test('a session keeps its existing Followers default, adult or not', async () => {
    loadMe.mockResolvedValue({ me: { profile: { user_id: 'u1', handle: 'rowan_lifts' }, is_minor: false } });
    const { tree } = await mount({ kind: 'session', workoutId: 'w1' });
    expect(chip(tree, 'Followers').props.selected).toBe(true);
    expect(chip(tree, 'Everyone').props.selected).toBe(false);
  });
});

describe('"Add a note" (postId present)', () => {
  test('no audience chooser, and the payload comes from params without a fresh read', async () => {
    const { tree } = await mount({
      postId: 'p1', kind: 'session', payload: { sessionName: 'Upper A' },
    });
    expect(chip(tree, 'Followers')).toBeFalsy();
    expect(chip(tree, 'Everyone')).toBeFalsy();
    expect(tree.root.findAll((n) => n.props?.title === 'Save')).toHaveLength(1);
  });

  test('Save calls setPostNote, never createPost', async () => {
    setPostNote.mockResolvedValue({ id: 'p1', caption: 'Great session' });
    const { tree, navigation } = await mount({
      postId: 'p1', kind: 'session', payload: { sessionName: 'Upper A' },
    });
    const field = tree.root.findAll((n) => n.props?.accessibilityLabel === 'Caption' && n.props?.onChangeText)[0];
    await act(async () => { field.props.onChangeText('Great session'); });

    const save = tree.root.findAll((n) => n.props?.title === 'Save' && n.props?.onPress)[0];
    await act(async () => { save.props.onPress(); });
    await flush();

    expect(setPostNote).toHaveBeenCalledWith('p1', 'Great session');
    expect(createPost).not.toHaveBeenCalled();
    expect(navigation.replace).toHaveBeenCalledWith('CommunityPost', { id: 'p1' });
  });

  test('an empty note is sent as null, clearing it', async () => {
    setPostNote.mockResolvedValue({ id: 'p1', caption: null });
    const { tree } = await mount({ postId: 'p1', kind: 'session', payload: { sessionName: 'Upper A' } });
    const save = tree.root.findAll((n) => n.props?.title === 'Save' && n.props?.onPress)[0];
    await act(async () => { save.props.onPress(); });
    await flush();
    expect(setPostNote).toHaveBeenCalledWith('p1', null);
  });
});

describe('L12 (D221): one default audience rule, said out loud', () => {
  const { composeDefaultVisibility, composeAudienceLine } = require('../CommunityComposeScreen');

  test('the rule is pure: profile default, minors and unknowns fail closed to Followers', () => {
    expect(composeDefaultVisibility({ isMinor: false, sessionsAudience: 'everyone' })).toBe('public');
    expect(composeDefaultVisibility({ isMinor: false, sessionsAudience: 'followers' })).toBe('followers');
    expect(composeDefaultVisibility({ isMinor: false, sessionsAudience: 'groups' })).toBe('followers');
    expect(composeDefaultVisibility({ isMinor: false, sessionsAudience: null })).toBe('followers');
    expect(composeDefaultVisibility({ isMinor: true, sessionsAudience: 'everyone' })).toBe('followers');
  });

  test('a session and a note open on the same default for the same person', async () => {
    loadMe.mockResolvedValue({ me: { profile: { user_id: 'u1', handle: 'rowan_lifts' }, is_minor: false, sessions_audience: 'everyone' } });
    const note = await mount({ kind: 'note' });
    expect(chip(note.tree, 'Everyone').props.selected).toBe(true);
    const session = await mount({ kind: 'session', workoutId: 'w1' });
    expect(chip(session.tree, 'Everyone').props.selected).toBe(true);
  });

  test('the audience line states the real audience', () => {
    expect(composeAudienceLine('public')).toMatch(/Everyone on Community/);
    expect(composeAudienceLine('followers')).toMatch(/people who follow you/);
    expect(composeAudienceLine('groups', 1)).toMatch(/group you chose/);
    expect(composeAudienceLine('groups', 2)).toMatch(/groups you chose/);
  });

  test('Followers is explained when the person has none', async () => {
    loadMe.mockResolvedValue({ me: { profile: { user_id: 'u1', handle: 'rowan_lifts', follower_count: 0 }, is_minor: false } });
    const { tree } = await mount({ kind: 'note' });
    const text = JSON.stringify(tree.toJSON());
    // LOC-871 F-346: the two stacked lines are one sentence now, so the
    // information is the same but it no longer starts a line of its own.
    expect(text).toContain('Until someone follows you, it is visible to you alone');
  });

  test('group chips sit in their own labelled row, below the audience radios', () => {
    const src = require('fs').readFileSync(require('path').join(__dirname, '../CommunityComposeScreen.js'), 'utf8');
    const radios = src.indexOf('accessibilityLabel="Who can see it"');
    const groupLabel = src.indexOf('Or share with a group');
    const groupRow = src.indexOf('accessibilityLabel="Share with a group"');
    expect(radios).toBeGreaterThan(-1);
    expect(groupLabel).toBeGreaterThan(radios);
    expect(groupRow).toBeGreaterThan(groupLabel);
    // The group chips are no longer mapped inside the radio row.
    expect(src.slice(radios, groupLabel)).not.toContain('myGroups.map');
    // D221 lane 2B: the receipt is a band of plain text on this screen.
    expect(src).toContain('<PrivacyReceipt inBand />');
  });

  test('D221 lane 2B: bands with section headers, the caption is a well, the preview is a PostRow', () => {
    const src = require('fs').readFileSync(require('path').join(__dirname, '../CommunityComposeScreen.js'), 'utf8');
    expect(src).not.toMatch(/SectionLabel|ActivityIndicator|PostCard/);
    expect(src).toMatch(/<SectionHeader title="Preview"/);
    expect(src).toMatch(/<SectionHeader title="Who can see it"/);
    expect(src).toMatch(/<ComposerInput\s+well/);
    expect(src).toMatch(/<PostRow item=/);
    // The first load is the screen's true shape, not a spinner.
    expect(src).toMatch(/<SkeletonPostRow \/>/);
  });
});
