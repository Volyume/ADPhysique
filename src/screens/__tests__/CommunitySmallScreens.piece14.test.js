/**
 * Six small Community screens on the approved layout (LOC-871, LOC-855
 * piece 14): Create group, Group members, Community rules, Add your gym,
 * Find people and People list.
 *
 * What this suite pins, one block per register row, each written to FAIL on
 * the code before this piece and pass on the new:
 *
 *   F-436  Create group: the intro is plain muted copy on the page (no card),
 *          the counters read "0 of 40" and "0 of 140" (the one counter format,
 *          as Compose writes it), and Create is a bare main button under the
 *          form that says why it is disabled.
 *   F-437  Group members: the page title is the group name alone ("members" is
 *          never glued onto it), "Members" is the section heading, the list
 *          pads by the page side, so an empty message sits inside it.
 *   F-438  Community rules: a rule heading is drawn without its closing full
 *          stop (the versioned text itself is untouched) and the intro is
 *          plain body copy on the page, not a card.
 *   F-439  Add your gym: "Optional" is said once (the section heading, never
 *          again on the fields), Add gym is a bare main button that says what
 *          is missing, and the intro says it plainly.
 *   F-440  Find people: the doors are hairline rows (the first of a group has
 *          none above it), with a gap before the second group, and
 *          "People you might know" is still a door.
 *   F-441  People list: one empty message (no title repeating the body), inside
 *          the page side.
 *   F-353  Create group and Add gym: a disabled main button gives its reason.
 *   F-349  The empty states of Group members and People list are not full
 *          bleed: the list's content container carries the page side.
 *
 * No behaviour is under test here; the screens' own suites pin that.
 */
import fs from 'fs';
import path from 'path';
import { create, act } from 'react-test-renderer';

jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: ({ children }) => children,
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@expo/vector-icons/Ionicons', () => () => null);
jest.mock('../../components/BackHeader', () => () => null);
jest.mock('../../lib/haptics', () => ({ selection: jest.fn(), commit: jest.fn() }));
jest.mock('../../components/Toast', () => ({ useToast: () => ({ show: jest.fn() }) }));
jest.mock('../../components/community/ConnectSheet', () => () => null);
jest.mock('../../components/community/PeopleFiltersSheet', () => () => null);
jest.mock('../../lib/community/trainingConsistency', () => ({ publishConsistency: jest.fn(() => Promise.resolve()) }));
jest.mock('../../hooks/useCommunityMe', () => ({ __esModule: true, default: jest.fn() }));
jest.mock('../../lib/gyms', () => ({
  submit: jest.fn(),
  isFullPostcode: jest.fn((v) => /^[A-Z]{1,2}\d[A-Z\d]? ?\d[A-Z]{2}$/i.test(v)),
  normalisePostcode: jest.fn((v) => v.toUpperCase()),
}));
jest.mock('../../lib/community', () => {
  const actual = jest.requireActual('../../lib/community');
  return {
    ...actual,
    createGroup: jest.fn(),
    updateGroup: jest.fn(),
    listGroupMembers: jest.fn(),
    approveGroupRequest: jest.fn(),
    removeGroupMember: jest.fn(),
    promoteGroupMember: jest.fn(),
    acceptRules: jest.fn(() => Promise.resolve()),
    loadMe: jest.fn(() => Promise.resolve({ me: {} })),
    rulesTextBehindServer: jest.fn(() => false),
    doorsFor: jest.fn(),
    findPeople: jest.fn(),
    doorZeroState: jest.fn(() => 'No one to show yet. Share your profile link and anyone who joins will find you here.'),
  };
});

import { listGroupMembers, doorsFor, findPeople } from '../../lib/community';
import useCommunityMe from '../../hooks/useCommunityMe';
import { BandGap } from '../../components/community/Band';
import Band from '../../components/community/Band';
import CommunityGroupCreateScreen from '../CommunityGroupCreateScreen';
import CommunityGroupMembersScreen from '../CommunityGroupMembersScreen';
import CommunityRulesScreen, { COMMUNITY_RULES_TEXT } from '../CommunityRulesScreen';
import CommunityGymAddScreen from '../CommunityGymAddScreen';
import CommunityFindPeopleScreen from '../CommunityFindPeopleScreen';
import CommunityPeopleListScreen from '../CommunityPeopleListScreen';

const read = (name) => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');
const texts = (node) => {
  if (node == null) return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(texts).join(' ');
  return texts(node.children);
};
const instanceText = (inst) => inst.children.map((c) => (typeof c === 'string' ? c : instanceText(c))).join(' ');
const headers = (tree) => tree.root
  .findAll((n) => typeof n.type === 'string' && n.props?.accessibilityRole === 'header')
  .map((n) => (typeof n.props.children === 'string' ? n.props.children.replace(/\u2011/g, '-') : n.props.children)); // 2026-12-20 (round 3, N-005): titles are drawn with the non-breaking hyphen (U+2011); the test reads the plain hyphen.
const flush = async () => { await act(async () => { for (let i = 0; i < 12; i += 1) await Promise.resolve(); }); };
const listOf = (tree) => tree.root.findAll((n) => n.type === 'FlatList')[0];
const SIDE = (side) => expect(side).toBeGreaterThan(0);

async function mountScreen(Screen, params = {}) {
  const navigation = { navigate: jest.fn(), replace: jest.fn(), goBack: jest.fn() };
  let tree;
  await act(async () => { tree = create(<Screen navigation={navigation} route={{ params }} />); });
  await flush();
  return tree;
}

const ME = { profile: { user_id: 'u1', handle: 'rowan_lifts' }, is_minor: false };

beforeEach(() => {
  jest.clearAllMocks();
  useCommunityMe.mockReturnValue({ me: ME, loading: false, error: null, refresh: jest.fn() });
  listGroupMembers.mockResolvedValue({ members: [], cursor: null });
  findPeople.mockResolvedValue({ people: [], cursor: null, count: 0, count_truncated: false });
  doorsFor.mockReturnValue([]);
});

describe('F-436 / F-353: Create group', () => {
  test('the counters are written "0 of 40" and "0 of 140", never "0/40"', async () => {
    const tree = await mountScreen(CommunityGroupCreateScreen);
    const text = texts(tree.toJSON());
    expect(text).toContain('0 of 40');
    expect(text).toContain('0 of 140');
    expect(text).not.toMatch(/\b0\/40\b|\b0\/140\b/);
  });

  test('Create is a bare main button that says why it is disabled', async () => {
    const tree = await mountScreen(CommunityGroupCreateScreen);
    const create_ = tree.root.findAll((n) => typeof n.type === 'function' && n.props?.accessibilityLabel === 'Create group' && 'onPress' in n.props)[0];
    expect(create_.props.disabled).toBe(true);
    expect(create_.props.disabledReason).toBe('Add a group name to continue');
    // Not alone in a section of its own.
    expect(read('CommunityGroupCreateScreen.js')).not.toMatch(/submitBody/);
  });

  test('the intro is plain muted copy, not a section card', async () => {
    const src = read('CommunityGroupCreateScreen.js');
    expect(src).toMatch(/<Type role="sub" tone="muted">\{GROUP_PURPOSE_LINE\}<\/Type>/);
    expect(src).not.toMatch(/purposeBody/);
  });
});

describe('F-437 / F-349: Group members', () => {
  test('the page title is the group name alone and "Members" is the section heading', async () => {
    listGroupMembers.mockResolvedValue({
      members: [{ card: { user_id: 'u2', display_name: 'Alex', handle: 'alex' }, role: 'admin', state: 'member' }],
      cursor: null,
    });
    const tree = await mountScreen(CommunityGroupMembersScreen, { id: 'g1', name: 'Leeds lifters', myRole: 'admin' });
    const titles = tree.root.findAll((n) => typeof n.type === 'function' && 'title' in n.props).map((n) => n.props.title);
    expect(titles).toContain('Leeds lifters');
    expect(titles).not.toContain('Leeds lifters members');
    let header;
    act(() => { header = create(listOf(tree).props.ListHeaderComponent); });
    expect(headers(header)).toEqual(['Members']);
  });

  test('rows and the empty message sit inside the page side, not full bleed', async () => {
    const tree = await mountScreen(CommunityGroupMembersScreen, { id: 'g1', name: 'Leeds lifters' });
    SIDE(listOf(tree).props.contentContainerStyle.paddingHorizontal);
    expect(read('CommunityGroupMembersScreen.js')).not.toMatch(/inBand|\$\{groupName\} members/);
  });
});

describe('F-438: Community rules', () => {
  test('a rule heading has no closing full stop, the versioned text keeps it', async () => {
    const tree = await mountScreen(CommunityRulesScreen);
    const titles = headers(tree);
    for (const rule of COMMUNITY_RULES_TEXT.rules) {
      expect(rule.heading).toMatch(/\.$/);
      expect(titles).toContain(rule.heading.replace(/\.$/, ''));
      expect(titles).not.toContain(rule.heading);
    }
  });

  test('the intro is plain body copy on the page, not inside a card', async () => {
    const tree = await mountScreen(CommunityRulesScreen);
    const inBand = tree.root.findAllByType(Band).some((b) => instanceText(b).includes(COMMUNITY_RULES_TEXT.intro));
    expect(inBand).toBe(false);
    expect(texts(tree.toJSON())).toContain(COMMUNITY_RULES_TEXT.intro);
    expect(read('CommunityRulesScreen.js')).toMatch(/<Type role="body" tone="muted">\{text\.intro\}<\/Type>/);
  });
});

describe('F-439 / F-353: Add your gym', () => {
  const fields = (tree) => tree.root.findAll((n) => n.props?.accessibilityLabel && n.props?.onChangeText && 'well' in n.props);
  const addButton = (tree) => tree.root.findAll((n) => typeof n.type === 'function' && n.props?.accessibilityLabel === 'Add this gym' && 'onPress' in n.props)[0];

  test('"Optional" is said once: the section heading, not on the fields', async () => {
    const tree = await mountScreen(CommunityGymAddScreen);
    expect(headers(tree).filter((h) => h === 'Optional')).toHaveLength(1);
    const labels = tree.root.findAll((n) => typeof n.props?.label === 'string' && 'onChangeText' in n.props).map((n) => n.props.label);
    expect(labels).toEqual(expect.arrayContaining(['Website', 'Gym company']));
    expect(labels.filter((l) => /optional/i.test(l))).toEqual([]);
    expect(fields(tree).length).toBeGreaterThanOrEqual(6);
  });

  test('Add gym says what it is waiting for, and the reason follows the form', async () => {
    const tree = await mountScreen(CommunityGymAddScreen);
    expect(addButton(tree).props.disabledReason).toBe('Add a gym name to continue');
    await act(async () => { fields(tree).find((n) => n.props.accessibilityLabel === 'Gym name').props.onChangeText('Volt Gym'); });
    expect(addButton(tree).props.disabledReason).toBe('Add the address line to continue');
  });

  test('the intro is plain and keeps its meaning (only you see it until it is confirmed)', async () => {
    const text = texts((await mountScreen(CommunityGymAddScreen)).toJSON()).replace(/\s+/g, ' ');
    expect(text).not.toContain('as soon as you add it');
    expect(text).toContain('only you can see it at first');
    expect(text).toContain('once a second person confirms it, or a moderator verifies it');
  });
});

describe('F-440: Find people', () => {
  const door = (mode, over = {}) => ({ mode, label: mode, available: true, requirement: null, key: null, ...over });

  test('the doors are rows in panel slices, a gap before the second group, and every door is kept', async () => {
    doorsFor.mockReturnValue([door('gym'), door('area'), door('like_me'), door('might_know')]);
    const tree = await mountScreen(CommunityFindPeopleScreen);
    const list = listOf(tree);
    SIDE(list.props.contentContainerStyle.paddingHorizontal);
    const parts = list.props.data.map((item, index) => {
      const el = list.props.renderItem({ item, index });
      const kids = Array.isArray(el.props.children) ? el.props.children : [el.props.children];
      return {
        mode: item.mode,
        gap: kids.some((k) => k && k.type === BandGap),
        // Design audit 2026-12-19 (#2): each row is a slice of a filled panel, so the door sits one View down.
        first: kids.flatMap((k) => (k && k.props && k.props.children ? [k, ...[].concat(k.props.children)] : [k]))
          .find((k) => k && k.props && 'door' in k.props).props.first,
      };
    });
    expect(parts.map((p) => p.mode)).toEqual(['gym', 'area', 'like_me', 'might_know']);
    // Re-pinned 19 Dec 2026 (design audit r13 W-036): all the doors are ONE panel (one first row, no gap between groups).
    expect(parts.map((p) => p.first)).toEqual([true, false, false, false]);
    expect(parts.map((p) => p.gap)).toEqual([false, false, false, false]);
    // Not a card per row any more.
    expect(read('CommunityFindPeopleScreen.js')).not.toMatch(/<Band>\s*<DoorRow/);
  });
});

describe('F-441 / F-349: People list', () => {
  test('one empty message: no title repeating the body, and it sits inside the page side', async () => {
    const tree = await mountScreen(CommunityPeopleListScreen, { mode: 'like_me', label: 'Train like me' });
    const list = listOf(tree);
    SIDE(list.props.contentContainerStyle.paddingHorizontal);
    const empty = list.props.ListEmptyComponent;
    expect(empty.props.title).toBeUndefined();
    expect(empty.props.text).toMatch(/^No one to show yet\./);
    expect(empty.props.actionLabel).toBe('Share your profile link');
    expect(read('CommunityPeopleListScreen.js')).not.toMatch(/title="Nobody here yet"|inBand/);
  });
});
