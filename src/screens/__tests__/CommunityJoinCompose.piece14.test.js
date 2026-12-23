// lead ruling 2026-12-23: text a person reads says "workout", not "session"; the wording pins below follow.
/**
 * Community Join and Compose on the approved layout (LOC-871, LOC-855 piece 14).
 *
 * One block per register row, each written to FAIL on the code before this
 * piece and pass on the new. What it pins and why:
 *
 *   F-345  Join: the disabled "Create profile" says on a line under it what is
 *          missing, the first missing field in the form's order (username,
 *          then name, then the age read); "Where do you train?" is a section
 *          heading like the rest (the finder no longer draws its own sentence
 *          title); "Not now" is a text action; the gym line says what it does
 *          ("see people who train like you") and no longer says "discover
 *          relevant local connections"; "What is shared" is a hairline row.
 *          The sharing defaults and the consent and age copy are NOT changed
 *          by this piece, and a source check pins that.
 *   F-346  Compose: sentence-case section labels, Post is the page's one main
 *          button (not inside a Band), with a reason when disabled; "What is
 *          shared" is a hairline row; ONE explanation line under the audience
 *          chips; the counter keeps "0 of 280".
 *   F-353  Join and Compose: a disabled main button gives its reason.
 *
 * Behaviour (consent write, minor handling, the calm gate, the offline queue)
 * is pinned by the screens' own suites.
 */
import fs from 'fs';
import path from 'path';
import { create, act } from 'react-test-renderer';

// GymDetailSheet's BottomSheet reads insets unconditionally on mount (not
// only once visible), so this needs a stub even though this suite never
// looks at the value itself.
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: ({ children }) => children,
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@expo/vector-icons/Ionicons', () => () => null);
jest.mock('../../components/BackHeader', () => () => null);
jest.mock('../../components/community/PostRow', () => () => null);
jest.mock('../../lib/errorLog', () => ({ logError: jest.fn(), logWarn: jest.fn(), logInfo: jest.fn() }));
jest.mock('../../store/useAppStore', () => ({
  __esModule: true,
  default: (sel) => sel({ user: { id: 'u1' }, units: 'metric' }),
}));
jest.mock('../../lib/haptics', () => ({ selection: jest.fn(), commit: jest.fn() }));

// 30-IMPLEMENTATION.md 1.2: GymPicker (rebuilt as the finder) needs a
// controllable `search` to exercise the main + other gyms flow below;
// everything else (rankVenues, milesToMetres, isPostcodeLike,
// recognisePostcode, setGyms) stays real/faked exactly as it already
// was for the rest of this suite's unmocked gym field.
// GymDetailSheet (community product audit 2026-09-07: every tapped row
// opens the confirmation sheet before it is selected) calls `get(id)` to
// enrich the row; faked here the same way search/near/setGyms already
// are, resolving with whichever of the two fixtures below was tapped.
jest.mock('../../lib/gyms', () => {
  const actual = jest.requireActual('../../lib/gyms');
  return {
    ...actual,
    search: jest.fn(),
    near: jest.fn(() => Promise.resolve({ venues: [], truncated: false })),
    setGyms: jest.fn(() => Promise.resolve({})),
    get: jest.fn(),
  };
});
jest.mock('../../lib/deviceLocation', () => ({
  isAvailable: jest.fn(() => false),
  getApproximatePosition: jest.fn(),
}));

const mockToastShow = jest.fn();
jest.mock('../../components/Toast', () => ({ useToast: () => ({ show: mockToastShow }) }));

jest.mock('../../hooks/useCommunityMe', () => ({
  __esModule: true,
  default: jest.fn(() => ({ me: { profile: null, is_minor: false }, loading: false, error: null, refresh: jest.fn() })),
}));

// The discovery training profile step (`docs/social-discovery-2026-09-06/
// 70-DISCOVERY-BLUEPRINT.md` section 3) imports `bandRows` from the
// Training profile screen, which imports the closed-set band labels and
// the pure preview functions alongside the I/O ones this mock replaces.
// Everything below the handle/profile mocks is that closed set, hand-held
// rather than `requireActual` so this suite never has to boot the real
// transport module.
jest.mock('../../lib/community', () => ({
  // The real shape rule, not a stand-in: 3 to 20 lowercase letters,
  // digits or underscores, no leading or trailing underscore.
  isValidHandle: (h) => /^[a-z0-9_]{3,20}$/.test(h) && !h.startsWith('_') && !h.endsWith('_'),
  checkHandle: jest.fn(),
  upsertProfile: jest.fn(),
  DISPLAY_NAME_MAX: 40,
  COMMUNITY_RULES_VERSION: 1,
  currentUserId: () => 'u1',
  // Communities revamp 2026-09-10: the discipline picker (task 2). Four
  // keys (one more than the cap) so the "at most three" behaviour has
  // something to refuse.
  COMMUNITY_DISCIPLINE_KEYS: ['bodybuilding', 'powerlifting', 'wellness', 'hybrid'],
  COMMUNITY_DISCIPLINE_LABELS: {
    bodybuilding: 'Bodybuilding', powerlifting: 'Powerlifting', wellness: 'Wellness', hybrid: 'Hybrid',
  },
  MAX_DISCIPLINES_PER_PROFILE: 3,
  TP_DAYS: { mon: 'Mon', tue: 'Tue', wed: 'Wed', thu: 'Thu', fri: 'Fri', sat: 'Sat', sun: 'Sun' },
  TP_TIME_BANDS: {
    morning: 'mornings', midday: 'at midday', afternoon: 'in the afternoon', evening: 'evenings', late: 'late',
  },
  TP_SESSIONS_BANDS: {
    '1_2': '1 to 2', 3: '3', '4_5': '4 to 5', '6_plus': '6 or more',
  },
  TP_EXPERIENCE_BANDS: { new: 'New', intermediate: 'Intermediate', experienced: 'Experienced' },
  TP_AGE_BANDS: {
    '18_24': '18 to 24', '25_34': '25 to 34', '35_44': '35 to 44', '45_54': '45 to 54', '55_plus': '55 or over',
  },
  // RE-ANCHORED 2026-09-22 (founder order): `share_sessions` defaults ON,
  // audience 'everyone', mirroring the real module's defaults.
  TP_DEFAULT_SHARE: {
    days: false, time_bands: false, sessions: true, staple_lifts: true, experience: true, age_band: false,
    consistency: false, share_sessions: true,
  },
  SESSIONS_AUDIENCE_VALUES: ['followers', 'groups', 'everyone'],
  SESSIONS_AUDIENCE_LABELS: { followers: 'Followers', groups: 'My groups', everyone: 'Everyone' },
  dayListLabel: () => '',
  timeBandsLabel: () => '',
  previewLine: () => '',
  shareablePayload: () => ({}),
  loadTrainingProfile: jest.fn(() => Promise.resolve({})),
  readShareSettings: jest.fn(() => Promise.resolve({
    days: false, time_bands: false, sessions: true, staple_lifts: true, experience: true, age_band: false,
    consistency: false, share_sessions: true, sessions_audience: 'everyone',
  })),
  writeShareSettings: jest.fn(() => Promise.resolve()),
  syncTrainingProfile: jest.fn(() => Promise.resolve({ sent: true, reason: null, payload: null })),
  publishConsistency: jest.fn(() => Promise.resolve({ sent: true, reason: null, payload: null })),
  publishSharingSettings: jest.fn(() => Promise.resolve({ sent: true, reason: null })),
  setPartner: jest.fn(() => Promise.resolve()),
  listMyGroups: jest.fn(() => Promise.resolve([])),
  hasProfile: (me) => !!me?.profile?.handle,
  // Communities revamp 2026-09-10 (onboarding join, spec section 4.4).
  COMMUNITY_RULES_SUMMARY: [
    'Training talk only.',
    'Be decent to people.',
    'No body-shaming, no diet or calorie talk.',
    'Report what breaks this.',
  ],
  suggestHandle: jest.fn(),
  ensureBodyProfilePushed: jest.fn(),
  readOnboardingChoice: jest.fn(),
  readPendingJoin: jest.fn(),
  clearPendingJoin: jest.fn(),
  // Compose (same file, same module mock).
  loadMe: jest.fn(),
  createPost: jest.fn(),
  setPostNote: jest.fn(),
  buildPrPayload: jest.fn(() => ({ exerciseName: 'Squat' })),
  buildSessionPayload: jest.fn(() => ({ sessionName: 'Upper A' })),
  buildBlockPayload: jest.fn(() => ({ weeks: 4 })),
  buildMilestonePayload: jest.fn(() => ({ kind: 'streak' })),
  CAPTION_MAX: 280,
  sessionShareGateState: jest.fn(async () => ({ allowed: true, gated: false })),
}));

import { checkHandle, listMyGroups, loadMe, suggestHandle, readOnboardingChoice, readPendingJoin, clearPendingJoin, ensureBodyProfilePushed } from '../../lib/community';
import { search as searchGyms, get as getGym } from '../../lib/gyms';
import useCommunityMe from '../../hooks/useCommunityMe';
import CommunityJoinScreen from '../CommunityJoinScreen';
import CommunityComposeScreen, { composeAudienceLine, composeDefaultVisibility } from '../CommunityComposeScreen';
import Button from '../../components/Button';
import Chip from '../../components/Chip';
import { PageSideContext } from '../../components/Page';
import PrivacyReceipt from '../../components/community/PrivacyReceipt';

const read = (rel) => fs.readFileSync(path.join(__dirname, '..', rel), 'utf8');

function flattenText(node) {
  if (node == null) return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(flattenText).join(' ');
  return flattenText(node.children);
}

async function flush() {
  await act(async () => {
    jest.advanceTimersByTime(400);
    for (let i = 0; i < 12; i += 1) await Promise.resolve();
  });
}

function field(tree, label) {
  return tree.root.findAll((n) => n.props?.accessibilityLabel === label && n.props?.onChangeText)[0];
}
const createButton = (tree) => tree.root.findAll(
  (n) => n.type === Button && n.props.accessibilityLabel === 'Create my Community profile',
)[0];
const reasonText = (tree) => tree.root.findAll((n) => typeof n.type === 'string' && n.props?.testID === 'button-disabled-reason').map((n) => flattenText(n)).join('');

async function mountJoin() {
  const navigation = { navigate: jest.fn(), replace: jest.fn(), goBack: jest.fn(), addListener: jest.fn(() => jest.fn()) };
  let tree;
  await act(async () => { tree = create(<CommunityJoinScreen navigation={navigation} route={{ params: {} }} />); });
  await flush();
  return { tree, navigation };
}
async function typeInto(tree, label, value) {
  await act(async () => { field(tree, label).props.onChangeText(value); });
  await flush();
}

async function mountCompose(params) {
  const navigation = { navigate: jest.fn(), replace: jest.fn(), goBack: jest.fn() };
  let tree;
  await act(async () => { tree = create(<CommunityComposeScreen navigation={navigation} route={{ params }} />); });
  await act(async () => { for (let i = 0; i < 12; i += 1) await Promise.resolve(); });
  return { tree, navigation };
}

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  checkHandle.mockResolvedValue(true);
  searchGyms.mockResolvedValue({ venues: [], recognisedPostcode: null, centroid: null });
  getGym.mockResolvedValue(null);
  suggestHandle.mockRejectedValue(Object.assign(new Error('unavailable'), { code: 'unavailable' }));
  readOnboardingChoice.mockResolvedValue(null);
  readPendingJoin.mockResolvedValue(null);
  clearPendingJoin.mockResolvedValue(undefined);
  ensureBodyProfilePushed.mockResolvedValue(true);
  useCommunityMe.mockReturnValue({ me: { profile: null, is_minor: false }, loading: false, error: null, refresh: jest.fn() });
  loadMe.mockResolvedValue({ me: { profile: { user_id: 'u1', handle: 'rowan_lifts', follower_count: 0 }, is_minor: false } });
  listMyGroups.mockResolvedValue([]);
});
afterEach(() => { jest.useRealTimers(); });

describe('F-345 / F-353: Join', () => {
  test('the disabled Create profile names the first missing field, in the form order', async () => {
    const { tree } = await mountJoin();
    expect(createButton(tree).props.disabled).toBe(true);
    expect(createButton(tree).props.disabledReason).toBe('Choose a username to continue');
    expect(reasonText(tree)).toBe('Choose a username to continue');

    await typeInto(tree, 'Username', 'ro');
    expect(createButton(tree).props.disabledReason).toMatch(/3 to 20 letters, numbers or underscores/);

    checkHandle.mockResolvedValue(false);
    await typeInto(tree, 'Username', 'rowan_lifts');
    expect(createButton(tree).props.disabledReason).toBe('That username is taken. Choose another to continue');

    checkHandle.mockResolvedValue(true);
    await typeInto(tree, 'Username', 'rowan_free');
    expect(createButton(tree).props.disabledReason).toBe('Add your name to continue');

    await typeInto(tree, 'Display name', 'Rowan');
    expect(createButton(tree).props.disabled).toBe(false);
    expect(reasonText(tree)).toBe('');
  });

  test('while the age is being read the reason says so, after the form fields', async () => {
    useCommunityMe.mockReturnValue({ me: { profile: null, is_minor: true }, loading: true, error: null, refresh: jest.fn() });
    const { tree } = await mountJoin();
    await typeInto(tree, 'Username', 'rowan_free');
    await typeInto(tree, 'Display name', 'Rowan');
    expect(createButton(tree).props.disabled).toBe(true);
    expect(createButton(tree).props.disabledReason).toBe('Your details are still loading');
  });

  test('the page has one main button, "Create profile", and it is not inside its own band', () => {
    const src = read('CommunityJoinScreen.js');
    expect(src).toMatch(/<Button\s+variant="primary"\s+title="Create profile"/);
    expect(src).not.toMatch(/variant="emphatic"/);
    expect(src).not.toMatch(/<Band>\s*<BandBody[^>]*>\s*<Button\s+variant="primary"\s+title="Create profile"/);
  });

  test('"Where do you train?" is a section heading like the rest, not a sentence title', async () => {
    const src = read('CommunityJoinScreen.js');
    expect(src).not.toMatch(/<GymPicker[^>]*\bheader\b/);
    expect(src.match(/<SectionHeader title="Where do you train\?" \/>/g)).toHaveLength(2);
    const { tree } = await mountJoin();
    const headings = tree.root.findAll((n) => typeof n.type === 'string' && n.props?.accessibilityRole === 'header').map((n) => flattenText(n));
    expect(headings.filter((h) => h === 'Where do you train?')).toHaveLength(1);
    expect(headings).toEqual(expect.arrayContaining(['About you', 'Avatar', 'What do you train for?', 'Who can follow you', 'Your training profile', 'Four rules']));
  });

  test('the gym line says what it does and the AI-sounding wording is gone', async () => {
    const { tree } = await mountJoin();
    const text = flattenText(tree.toJSON());
    expect(text).toContain('see people who train like you');
    expect(text).not.toMatch(/discover relevant local connections/i);
  });

  // Design audit 2026-12-19 (#81): "Not now" was a bare word under a 48 px search field; it is now the kit's
  // full-width secondary, matching "Use my location" above it.
  test('"Not now" is the kit secondary, matching the other gym controls', async () => {
    const { tree } = await mountJoin();
    const notNow = tree.root.findAll((n) => n.type === Button && n.props.title === 'Not now')[0];
    // RE-PINNED (design audit r8 V-131, lead ruling: "Not now"-type declines are tertiary).
    expect(notNow.props.variant).toBe('tertiary');
    expect(notNow.props.accessibilityLabel).toBe('Skip choosing a gym for now');
    expect(read('CommunityJoinScreen.js')).not.toMatch(/<Band>\s*<BandBody style=\{styles\.pickBody\}>/);
  });

  test('the discipline and goal chips are one wrapping group of the shared Chip, shown selected by it', async () => {
    const { tree } = await mountJoin();
    const group = tree.root.findAll((n) => typeof n.type === 'string' && n.props?.accessibilityLabel === 'What do you train for?')[0];
    // RE-PINNED (design audit r8 V-131): the group is the kit ChipRow, an equal-width grid, not a ragged flow wrap.
    expect(group.props.accessibilityLabel).toBe('What do you train for?');
    const chips = group.findAll((n) => n.type === Chip);
    expect(chips.map((c) => c.props.label)).toEqual(['Bodybuilding', 'Powerlifting', 'Wellness', 'Hybrid']);
    await act(async () => { chips[0].props.onPress(); });
    expect(group.findAll((n) => n.type === Chip)[0].props.selected).toBe(true);
  });

  test('"What is shared" is a hairline row on the page, and still expands the full list', () => {
    let tree;
    act(() => {
      tree = create(
        <PageSideContext.Provider value={24}><PrivacyReceipt inBand /></PageSideContext.Provider>,
      );
    });
    const row = tree.root.findAll((n) => n.props?.accessibilityLabel === 'What is shared. Expands the full list.' && n.props?.onPress)[0];
    expect(row).toBeTruthy();
    expect(tree.root.findAll((n) => n.type === Button)).toHaveLength(0);
    act(() => { row.props.onPress(); });
    const headers = tree.root.findAll((n) => typeof n.type === 'string' && n.props?.accessibilityRole === 'header').map((n) => flattenText(n));
    expect(headers).toEqual(['Others can see', 'Never shared']);
  });

  test('restyle only: the consent, age and sharing copy and defaults are untouched', () => {
    const src = read('CommunityJoinScreen.js');
    expect(src).toContain('accept_rules_version: COMMUNITY_RULES_VERSION');
    expect(src).toContain("visibility: isMinor ? 'followers' : visibility");
    expect(src).toContain("sessions_audience: isMinor ? 'followers' : effectiveShare.sessions_audience");
    expect(src).toContain('Under 18: your profile is followers-only and does not appear in search.');
    expect(src).toContain('Worked out on your phone from your last twelve weeks of finished workouts. Only the ones you switch on are shared, and never anything more detailed than a band.');
    expect(src).toContain("const [visibility, setVisibility] = useState('public');");
  });
});

describe('F-346 / F-353: Compose', () => {
  test('the section labels are sentence case, the counter keeps "0 of 280"', async () => {
    const { tree } = await mountCompose({ kind: 'session', workoutId: 'w1' });
    const headings = tree.root.findAll((n) => typeof n.type === 'string' && n.props?.accessibilityRole === 'header').map((n) => flattenText(n));
    expect(headings).toEqual(expect.arrayContaining(['Preview', 'Caption', 'Who can see it']));
    headings.forEach((h) => expect(h).not.toBe(h.toUpperCase()));
    expect(flattenText(tree.toJSON())).toContain('0 of 280');
    expect(read('CommunityComposeScreen.js')).not.toMatch(/toUpperCase|textTransform|SectionLabel/);
  });

  test('Post is the one main button, on the page and not in a card of its own', () => {
    const src = read('CommunityComposeScreen.js');
    expect(src).toMatch(/<Button\s+variant="primary"\s+title=\{noteMode \? 'Save' : 'Post'\}/);
    expect(src).not.toMatch(/emphatic/);
    expect(src).not.toMatch(/postBody/);
    expect(src).not.toMatch(/<BandBody[^>]*>\s*<Button/);
  });

  test('a note that is still empty says what Post is waiting for', async () => {
    const { tree } = await mountCompose({ kind: 'note' });
    const post = tree.root.findAll((n) => n.type === Button && n.props.title === 'Post')[0];
    expect(post.props.disabled).toBe(true);
    expect(post.props.disabledReason).toBe('Write your note to continue');
    expect(reasonText(tree)).toBe('Write your note to continue');
    await act(async () => { tree.root.findAll((n) => n.props?.accessibilityLabel === 'Your note' && n.props?.onChangeText)[0].props.onChangeText('Hello'); });
    const after = tree.root.findAll((n) => n.type === Button && n.props.title === 'Post')[0];
    expect(after.props.disabled).toBe(false);
    expect(reasonText(tree)).toBe('');
  });

  test('ONE explanation line under the audience chips, with the zero-followers fact merged in', async () => {
    const { tree } = await mountCompose({ kind: 'session', workoutId: 'w1' });
    const text = flattenText(tree.toJSON());
    expect(text).toContain('Only people who follow you can see this. Until someone follows you, it is visible to you alone.');
    // The two old stacked lines are gone.
    expect(text).not.toContain('Nobody follows you yet, so only you will see this until someone does.');
    expect((text.match(/Only people who follow you can see this/g) || [])).toHaveLength(1);
  });

  test('a person with followers, and Everyone, still get one line from the exported helper', async () => {
    loadMe.mockResolvedValue({ me: { profile: { user_id: 'u1', handle: 'rowan_lifts', follower_count: 3 }, is_minor: false, sessions_audience: 'everyone' } });
    const { tree } = await mountCompose({ kind: 'session', workoutId: 'w1' });
    expect(flattenText(tree.toJSON())).toContain(composeAudienceLine('public'));
    expect(composeAudienceLine('followers')).toBe('Only people who follow you can see this.');
    expect(composeDefaultVisibility({ isMinor: false, sessionsAudience: 'everyone' })).toBe('public');
    expect(composeDefaultVisibility({ isMinor: true, sessionsAudience: 'everyone' })).toBe('followers');
    expect(tree.root.findAll((n) => n.type === Chip && n.props.label === 'Everyone')[0].props.selected).toBe(true);
  });

  test('a minor still gets Followers only', async () => {
    loadMe.mockResolvedValue({ me: { profile: { user_id: 'u1', handle: 'rowan_lifts' }, is_minor: true } });
    const { tree } = await mountCompose({ kind: 'session', workoutId: 'w1' });
    expect(tree.root.findAll((n) => n.type === Chip && n.props.label === 'Everyone')).toHaveLength(0);
    expect(tree.root.findAll((n) => n.type === Chip && n.props.label === 'Followers')[0].props.selected).toBe(true);
  });

  test('"What is shared" is a hairline row on the Compose page', async () => {
    const { tree } = await mountCompose({ kind: 'session', workoutId: 'w1' });
    const row = tree.root.findAll((n) => n.props?.accessibilityLabel === 'What is shared. Expands the full list.' && n.props?.onPress)[0];
    expect(row).toBeTruthy();
    expect(tree.root.findAll((n) => n.type === Button && n.props.title === 'What is shared')).toHaveLength(0);
  });
});
