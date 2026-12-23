/**
 * CommunityJoinScreen (blueprint sections 2, 6; SD-04).
 *
 * Two things this screen must get right, both pinned here:
 *
 *   1. The handle line tells the truth at every step. A handle of the
 *      wrong shape never reaches the server (nothing is asked of it until
 *      the shape is right), a taken handle says "Taken", a free one says
 *      "Available", and "Create profile" is only reachable from the last
 *      of those.
 *   2. Creating the profile IS the consent record. The call carries
 *      `accept_rules_version`, because a profile created without the
 *      accepted version is a Community row with no consent behind it.
 *
 *   3. A new adult's sessions audience is Followers when nothing is stored
 *      on the device; an audience the person did store is kept (D254).
 *   4. Creating with "Share what I did" showing on records the person's own
 *      confirmation, only after the create succeeds. Sharing stored on but
 *      never confirmed shows off (D254).
 *
 * The client library is mocked: this is about what the screen sends and
 * shows, not about the RPC.
 */

import { useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { create, act } from 'react-test-renderer';
import { tpShareKey } from '../../lib/community/trainingProfile';
import { firstPostConfirmedKey, readFirstPostConfirmed } from '../../lib/community/firstPost';

// GymDetailSheet's BottomSheet reads insets unconditionally on mount (not
// only once visible), so this needs a stub even though this suite never
// looks at the value itself.
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: ({ children }) => children,
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@expo/vector-icons/Ionicons', () => () => null);
jest.mock('../../components/BackHeader', () => () => null);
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
  clearOnboardingChoice: jest.fn(() => Promise.resolve()),
}));

import {
  checkHandle, upsertProfile, COMMUNITY_RULES_VERSION, syncTrainingProfile, publishSharingSettings,
  listMyGroups, suggestHandle, readOnboardingChoice, readPendingJoin, clearPendingJoin,
  ensureBodyProfilePushed,
} from '../../lib/community';
import { search as searchGyms, setGyms, get as getGym } from '../../lib/gyms';
import useCommunityMe from '../../hooks/useCommunityMe';
import CommunityJoinScreen, {
  joinAgeState, AGE_WAIT_MS, AGE_LOADING_LINE, AGE_UNKNOWN_LINE,
} from '../CommunityJoinScreen';

function flattenText(node) {
  if (node == null) return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node).replace(/\u2011/g, '-'); // 2026-12-20 (round 3, N-005): titles are drawn with the non-breaking hyphen (U+2011); the test reads the plain hyphen.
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

function button(tree, label) {
  return tree.root.findAll(
    (n) => typeof n.type === 'function' && n.props?.accessibilityLabel === label && 'onPress' in n.props,
  )[0];
}

const mounted = [];

async function mount() {
  const navigation = {
    navigate: jest.fn(), replace: jest.fn(), goBack: jest.fn(), addListener: jest.fn(() => jest.fn()),
  };
  let tree;
  await act(async () => {
    tree = create(<CommunityJoinScreen navigation={navigation} route={{ params: {} }} />);
  });
  mounted.push(tree);
  await flush();
  return { tree, navigation };
}

async function type(tree, label, value) {
  await act(async () => { field(tree, label).props.onChangeText(value); });
  await flush();
}

beforeEach(async () => {
  await AsyncStorage.removeItem(firstPostConfirmedKey('u1'));
  jest.useFakeTimers();
  jest.clearAllMocks();
  checkHandle.mockResolvedValue(true);
  upsertProfile.mockResolvedValue({ user_id: 'u1', handle: 'rowan_lifts' });
  searchGyms.mockResolvedValue({ venues: [], recognisedPostcode: null, centroid: null });
  setGyms.mockResolvedValue({});
  getGym.mockResolvedValue(null);
  // Communities revamp 2026-09-10 (spec section 4.4). Defaults preserve
  // every pre-existing test's behaviour above (a rejected suggestion and
  // nothing pending/remembered): the mount effect below does nothing
  // observable unless a test overrides one of these.
  suggestHandle.mockRejectedValue(Object.assign(new Error('unavailable'), { code: 'unavailable' }));
  readOnboardingChoice.mockResolvedValue(null);
  readPendingJoin.mockResolvedValue(null);
  clearPendingJoin.mockResolvedValue(undefined);
  ensureBodyProfilePushed.mockResolvedValue(true);
  useCommunityMe.mockReturnValue({
    me: { profile: null, is_minor: false }, loading: false, error: null, refresh: jest.fn(),
  });
});

afterEach(async () => {
  await act(async () => { mounted.splice(0).forEach((tree) => tree.unmount()); });
  jest.useRealTimers();
});

describe('the handle line', () => {
  test('starts as the shape rule, and asks the server nothing', async () => {
    const { tree } = await mount();

    expect(flattenText(tree.toJSON()))
      .toContain('Use 3 to 20 letters, numbers or underscores.');
    expect(checkHandle).not.toHaveBeenCalled();
  });

  test('a handle of the wrong shape never reaches the server', async () => {
    const { tree } = await mount();
    await type(tree, 'Username', 'ro');

    expect(checkHandle).not.toHaveBeenCalled();
    expect(flattenText(tree.toJSON()))
      .toContain('Use 3 to 20 letters, numbers or underscores.');
  });

  test('a free handle reads Available', async () => {
    const { tree } = await mount();
    await type(tree, 'Username', 'rowan_lifts');

    expect(checkHandle).toHaveBeenCalledWith('rowan_lifts');
    expect(flattenText(tree.toJSON())).toContain('Available');
  });

  test('a used handle reads Taken', async () => {
    checkHandle.mockResolvedValue(false);
    const { tree } = await mount();
    await type(tree, 'Username', 'rowan_lifts');

    expect(flattenText(tree.toJSON())).toContain('Taken');
  });

  test('whitespace and case are normalised before the check', async () => {
    const { tree } = await mount();
    await type(tree, 'Username', 'Rowan Lifts');

    expect(checkHandle).toHaveBeenCalledWith('rowanlifts');
  });
});

describe('creating the profile', () => {
  test('is unreachable until the handle is available and a name is typed', async () => {
    const { tree } = await mount();
    expect(button(tree, 'Create my Community profile').props.disabled).toBe(true);

    await type(tree, 'Username', 'rowan_lifts');
    expect(button(tree, 'Create my Community profile').props.disabled).toBe(true);

    await type(tree, 'Display name', 'Rowan M');
    expect(button(tree, 'Create my Community profile').props.disabled).toBe(false);
  });

  test('sends the accepted rules version with the profile', async () => {
    const { tree } = await mount();
    await type(tree, 'Username', 'rowan_lifts');
    await type(tree, 'Display name', 'Rowan M');

    await act(async () => { button(tree, 'Create my Community profile').props.onPress(); });
    await flush();

    expect(upsertProfile).toHaveBeenCalledTimes(1);
    expect(upsertProfile).toHaveBeenCalledWith(expect.objectContaining({
      handle: 'rowan_lifts',
      display_name: 'Rowan M',
      visibility: 'public',
      accept_rules_version: COMMUNITY_RULES_VERSION,
    }));
  });

  test('the training profile syncs, forced, once the profile exists (SD-22)', async () => {
    const { tree } = await mount();
    await type(tree, 'Username', 'rowan_lifts');
    await type(tree, 'Display name', 'Rowan M');

    await act(async () => { button(tree, 'Create my Community profile').props.onPress(); });
    await flush();

    expect(syncTrainingProfile).toHaveBeenCalledWith('u1', { force: true });
  });

  test('a refusal is spoken calmly and nothing is claimed to have happened', async () => {
    const err = new Error('handle_taken');
    err.code = 'handle_taken';
    upsertProfile.mockRejectedValueOnce(err);

    const { tree, navigation } = await mount();
    await type(tree, 'Username', 'rowan_lifts');
    await type(tree, 'Display name', 'Rowan M');
    await act(async () => { button(tree, 'Create my Community profile').props.onPress(); });
    await flush();

    // RE-ANCHORED 2026-09-23 (founder order 2026-09-22 item 8): "Handle"
    // -> "Username" in user-facing copy (audit A-14); the handle field,
    // codes and RPCs are unchanged.
    expect(mockToastShow).toHaveBeenCalledWith(
      'That username is taken. Try another.',
      expect.objectContaining({ variant: 'error' }),
    );
    expect(navigation.goBack).not.toHaveBeenCalled();
  });
});

describe('creating with the switch on is the confirmation (D254)', () => {
  const sharing = (tree) => tree.root.findAll(
    (n) => n.props?.accessibilityLabel === 'Share share what i did' && typeof n.props?.onValueChange === 'function',
  )[0];
  const createProfile = async (tree) => {
    await type(tree, 'Username', 'rowan_lifts');
    await type(tree, 'Display name', 'Rowan M');
    await act(async () => { button(tree, 'Create my Community profile').props.onPress(); });
    await flush();
  };

  test('the switch says what creating will do, and a create records it', async () => {
    const { tree } = await mount();
    expect(flattenText(tree.toJSON()))
      .toContain('Finished workouts are posted when you finish them, to people who follow you.');
    expect(await readFirstPostConfirmed('u1')).toBe(false);
    await createProfile(tree);
    expect(await readFirstPostConfirmed('u1')).toBe(true);
  });

  test('a failed create records nothing', async () => {
    upsertProfile.mockRejectedValueOnce(Object.assign(new Error('offline'), { code: 'offline' }));
    const { tree } = await mount();
    await createProfile(tree);
    expect(upsertProfile).toHaveBeenCalled();
    expect(await readFirstPostConfirmed('u1')).toBe(false);
  });

  test('switched off before Create records nothing', async () => {
    const { tree } = await mount();
    await act(async () => { sharing(tree).props.onValueChange(false); });
    await flush();
    await createProfile(tree);
    expect(await readFirstPostConfirmed('u1')).toBe(false);
  });

  test('stored on but never confirmed shows off, and creates with off', async () => {
    const key = tpShareKey('u1');
    await AsyncStorage.setItem(key, JSON.stringify({ share_sessions: true }));
    try {
      const { tree } = await mount();
      expect(sharing(tree).props.value).toBe(false);
      await createProfile(tree);
      expect(upsertProfile).toHaveBeenCalledWith(expect.objectContaining({ share_sessions: false }));
      expect(await readFirstPostConfirmed('u1')).toBe(false);
    } finally {
      await AsyncStorage.removeItem(key);
    }
  });

  test('a confirmation that cannot be written is said calmly and nothing is confirmed', async () => {
    const { tree } = await mount();
    AsyncStorage.setItem.mockRejectedValueOnce(new Error('disk'));
    await createProfile(tree);
    expect(await readFirstPostConfirmed('u1')).toBe(false);
    expect(mockToastShow).toHaveBeenCalledWith('Could not change that just now.', { variant: 'error' });
  });
});

describe('the training profile step (SD-22)', () => {
  test('shows the toggles and a preview line before Create profile', async () => {
    const { tree } = await mount();
    const text = flattenText(tree.toJSON());

    expect(text).toContain('Your training profile');
    expect(text).toContain('Nothing from your training is shared just now.');
  });

  // Phase 3 (spec section 1): "Share what I did" is offered here too,
  // beside the other bands, and its choice takes on Create.
  test('"Share what I did" is offered alongside the other bands', async () => {
    const { tree } = await mount();
    expect(flattenText(tree.toJSON())).toContain('Share what I did');
  });

  test('switching it on and choosing Everyone publishes that on Create', async () => {
    const { tree } = await mount();
    const shareSwitch = tree.root.findAll(
      (n) => n.props?.accessibilityLabel === 'Share share what i did' && typeof n.props?.onValueChange === 'function',
    )[0];
    await act(async () => { shareSwitch.props.onValueChange(true); });
    await flush();

    const everyone = tree.root.findAll((n) => n.props?.label === 'Everyone' && n.props?.onPress)[0];
    await act(async () => { everyone.props.onPress(); });
    await flush();

    await type(tree, 'Username', 'rowan_lifts');
    await type(tree, 'Display name', 'Rowan M');
    await act(async () => { button(tree, 'Create my Community profile').props.onPress(); });
    await flush();

    expect(publishSharingSettings).toHaveBeenCalledWith(
      'u1', expect.objectContaining({ share_sessions: true, sessions_audience: 'everyone' }),
    );
  });

  // RE-ANCHORED 2026-09-22 (founder order: "Share what I did" is on by
  // default, to everyone): Create publishes the default without a tap, and
  // only a person who switches it off before Create publishes nothing.
  // RE-PINNED (D254): a new member's audience is Followers, not Everyone.
  // The mocked `readShareSettings` answers 'everyone' as the real one does
  // with nothing stored; the screen must not take that for a choice.
  test('D228: the audience travels in the create call itself (followers for a new adult by default)', async () => {
    const { tree } = await mount();
    await type(tree, 'Username', 'rowan_lifts');
    await type(tree, 'Display name', 'Rowan M');
    await act(async () => { button(tree, 'Create my Community profile').props.onPress(); });
    await flush();

    expect(upsertProfile).toHaveBeenCalledWith(expect.objectContaining({ sessions_audience: 'followers' }));
  });

  test('a stored "everyone" is the person\'s own choice and is kept', async () => {
    const key = tpShareKey('u1');
    await AsyncStorage.setItem(key, JSON.stringify({ share_sessions: true, sessions_audience: 'everyone' }));
    try {
      const { tree } = await mount();
      await type(tree, 'Username', 'rowan_lifts');
      await type(tree, 'Display name', 'Rowan M');
      await act(async () => { button(tree, 'Create my Community profile').props.onPress(); });
      await flush();
      expect(upsertProfile).toHaveBeenCalledWith(expect.objectContaining({ sessions_audience: 'everyone' }));
    } finally {
      await AsyncStorage.removeItem(key);
    }
  });

  test('D228: a minor never sends everyone in the create call, followers only', async () => {
    useCommunityMe.mockReturnValue({
      me: { profile: null, is_minor: true }, loading: false, error: null, refresh: jest.fn(),
    });
    const { tree } = await mount();
    await type(tree, 'Username', 'rowan_lifts');
    await type(tree, 'Display name', 'Rowan M');
    await act(async () => { button(tree, 'Create my Community profile').props.onPress(); });
    await flush();

    expect(upsertProfile).toHaveBeenCalledWith(expect.objectContaining({ sessions_audience: 'followers' }));
  });

  test('on by default, Create publishes sharing to followers without a tap', async () => {
    const { tree } = await mount();
    await type(tree, 'Username', 'rowan_lifts');
    await type(tree, 'Display name', 'Rowan M');
    await act(async () => { button(tree, 'Create my Community profile').props.onPress(); });
    await flush();

    expect(publishSharingSettings).toHaveBeenCalledWith(
      'u1', expect.objectContaining({ share_sessions: true, sessions_audience: 'followers' }),
    );
    // D212: the choice travels with the create itself.
    expect(upsertProfile).toHaveBeenCalledWith(expect.objectContaining({ share_sessions: true }));
  });

  // D212: since migration 184 an omitted share_sessions on a NEW profile is
  // stored as on, so "nothing published" no longer means off. The create
  // itself must carry the person's off.
  test('switched off before Create, the create says off and nothing else is published for it', async () => {
    const { tree } = await mount();
    const shareSwitch = tree.root.findAll(
      (n) => n.props?.accessibilityLabel === 'Share share what i did' && typeof n.props?.onValueChange === 'function',
    )[0];
    await act(async () => { shareSwitch.props.onValueChange(false); });
    await flush();
    await type(tree, 'Username', 'rowan_lifts');
    await type(tree, 'Display name', 'Rowan M');
    await act(async () => { button(tree, 'Create my Community profile').props.onPress(); });
    await flush();

    expect(publishSharingSettings).not.toHaveBeenCalled();
    expect(upsertProfile).toHaveBeenCalledWith(expect.objectContaining({ share_sessions: false }));
  });

  // D212 (ICO Children's Code standard 7: high privacy by default): for a
  // person under 18, "Share what I did" starts off and is only ever on
  // when they switch it on themselves.
  test('under 18: the switch starts off, and Create says off', async () => {
    useCommunityMe.mockReturnValue({
      me: { profile: null, is_minor: true }, loading: false, error: null, refresh: jest.fn(),
    });
    const { tree } = await mount();
    const shareSwitch = tree.root.findAll(
      (n) => n.props?.accessibilityLabel === 'Share share what i did' && typeof n.props?.onValueChange === 'function',
    )[0];
    expect(shareSwitch.props.value).toBe(false);
    await type(tree, 'Username', 'rowan_lifts');
    await type(tree, 'Display name', 'Rowan M');
    await act(async () => { button(tree, 'Create my Community profile').props.onPress(); });
    await flush();

    expect(upsertProfile).toHaveBeenCalledWith(expect.objectContaining({ share_sessions: false }));
    expect(publishSharingSettings).not.toHaveBeenCalled();
  });

  test('under 18: switched on by the person, it is on, to followers only', async () => {
    useCommunityMe.mockReturnValue({
      me: { profile: null, is_minor: true }, loading: false, error: null, refresh: jest.fn(),
    });
    const { tree } = await mount();
    const shareSwitch = tree.root.findAll(
      (n) => n.props?.accessibilityLabel === 'Share share what i did' && typeof n.props?.onValueChange === 'function',
    )[0];
    await act(async () => { shareSwitch.props.onValueChange(true); });
    await flush();
    await type(tree, 'Username', 'rowan_lifts');
    await type(tree, 'Display name', 'Rowan M');
    await act(async () => { button(tree, 'Create my Community profile').props.onPress(); });
    await flush();

    expect(upsertProfile).toHaveBeenCalledWith(expect.objectContaining({ share_sessions: true }));
    expect(publishSharingSettings).toHaveBeenCalledWith(
      'u1', expect.objectContaining({ share_sessions: true, sessions_audience: 'followers' }),
    );
  });

  // D228 addendum Q3-A re-pointed this pin to the same truth. It used to press
  // Create while `me` was still loading; Create now WAITS while the age loads
  // (pinned in the Q3-A block below), so the state in which an age that is not
  // known yet is created from is the one after the wait: the body profile
  // could not be confirmed on the cloud, so the server's under-18 answer may
  // be its fail-closed default for an absent date. That fails closed too:
  // Create says off unless the person chose on, and followers only.
  test('an age not known yet reads as under 18 (fail closed): Create says off unless the person chose on', async () => {
    ensureBodyProfilePushed.mockResolvedValue(false);
    useCommunityMe.mockReturnValue({
      me: { profile: null, is_minor: true }, loading: false, error: null, refresh: jest.fn(),
    });
    const { tree } = await mount();
    await type(tree, 'Username', 'rowan_lifts');
    await type(tree, 'Display name', 'Rowan M');
    await act(async () => { button(tree, 'Create my Community profile').props.onPress(); });
    await flush();

    expect(upsertProfile).toHaveBeenCalledWith(expect.objectContaining({ share_sessions: false }));
  });

  // F5 (fresh-eyes review): "My groups" with nobody to post to is a
  // doomed, silent choice (`ambient.js` skips with skipped:'no_groups').
  async function openAudienceChips(tree) {
    const shareSwitch = tree.root.findAll(
      (n) => n.props?.accessibilityLabel === 'Share share what i did' && typeof n.props?.onValueChange === 'function',
    )[0];
    await act(async () => { shareSwitch.props.onValueChange(true); });
    await flush();
  }

  test('with no groups (the default for a fresh joiner), "My groups" is disabled and says why', async () => {
    const { tree } = await mount();
    await openAudienceChips(tree);

    const myGroups = tree.root.findAll((n) => n.props?.label === 'My groups' && n.props?.onPress)[0];
    expect(myGroups.props.disabled).toBe(true);
    expect(flattenText(tree.toJSON())).toContain('You are not in any groups yet.');
  });

  // Sentry VOLYUME-36: the groups read is a member-only RPC. A visitor with
  // no profile (the ordinary case here) can only be answered no_profile,
  // and the truthful answer is already known, so the question is not asked.
  test('with no profile yet, the groups read is never attempted', async () => {
    await mount();
    expect(listMyGroups).not.toHaveBeenCalled();
  });

  // A member editing the profile is the one case the read applies to.
  function asMember() {
    useCommunityMe.mockReturnValue({
      me: { profile: { handle: 'rowan_lifts', display_name: 'Rowan M' }, is_minor: false },
      loading: false, error: null, refresh: jest.fn(),
    });
  }

  test('with a profile and a group, "My groups" is enabled and the line is absent', async () => {
    asMember();
    listMyGroups.mockResolvedValueOnce([{ group: { id: 'g1' }, role: 'member', state: 'member' }]);
    const { tree } = await mount();
    await openAudienceChips(tree);

    expect(listMyGroups).toHaveBeenCalledTimes(1);
    const myGroups = tree.root.findAll((n) => n.props?.label === 'My groups' && n.props?.onPress)[0];
    expect(myGroups.props.disabled).toBe(false);
    expect(flattenText(tree.toJSON())).not.toContain('You are not in any groups yet.');
  });

  test('a read failure fails open: never blocks the choice on a network error', async () => {
    asMember();
    listMyGroups.mockRejectedValueOnce(new Error('offline'));
    const { tree } = await mount();
    await openAudienceChips(tree);

    const myGroups = tree.root.findAll((n) => n.props?.label === 'My groups' && n.props?.onPress)[0];
    expect(myGroups.props.disabled).toBe(false);
  });
});

describe('the rules and the under-18 rule', () => {
  test('the four rules are on the screen before the action', async () => {
    const { tree } = await mount();
    const text = flattenText(tree.toJSON());

    expect(text).toContain('Training talk only.');
    expect(text).toContain('Be decent to people.');
    expect(text).toContain('No body-shaming, no diet or calorie talk.');
    expect(text).toContain('Report what breaks this.');
  });

  test('an under-18 account is told its profile is followers-only', async () => {
    useCommunityMe.mockReturnValue({
      me: { profile: null, is_minor: true }, loading: false, error: null, refresh: jest.fn(),
    });
    const { tree } = await mount();

    expect(flattenText(tree.toJSON()))
      .toContain('Under 18: your profile is followers-only and does not appear in search.');
  });

  // F12 (fresh-eyes review): `emptyMe()` now defaults `is_minor` to true
  // (unknown means minor), so `useCommunityMe`'s own `loading` must gate
  // this copy -- an adult's identity still loading must never flash it.
  test('F12: while the identity is still loading, the under-18 line never shows, even though is_minor defaults true', async () => {
    useCommunityMe.mockReturnValue({
      me: { profile: null, is_minor: true }, loading: true, error: null, refresh: jest.fn(),
    });
    const { tree } = await mount();

    expect(flattenText(tree.toJSON()))
      .not.toContain('Under 18: your profile is followers-only and does not appear in search.');
  });
});

// ─── Product review 2026-09-06, item 20 ─────────────────────────────────
//
// A handle check that could not RUN used to fall back to 'idle', which
// reads as the shape hint and leaves Create disabled forever: joining
// offline was a silent dead end with `REFUSALS.offline` unreachable.
describe('when the handle check cannot run', () => {
  function offline() {
    const e = new Error('offline');
    e.code = 'offline';
    return e;
  }

  // RE-ANCHORED 2026-09-23 (founder order 2026-09-22 item 8): "Handle" ->
  // "Username" in user-facing copy (audit A-14) through this whole
  // describe block; the handle field and its offline/unavailable codes
  // are unchanged.
  test('offline says so, and Create stays available', async () => {
    checkHandle.mockRejectedValue(offline());
    const { tree } = await mount();
    await type(tree, 'Username', 'rowan_lifts');
    await type(tree, 'Display name', 'Rowan M');

    expect(flattenText(tree.toJSON())).toContain('Could not check that username. You are offline.');
    expect(button(tree, 'Create my Community profile').props.disabled).toBe(false);
  });

  test('any other failure says try again, and Create stays available', async () => {
    checkHandle.mockRejectedValue(new Error('boom'));
    const { tree } = await mount();
    await type(tree, 'Username', 'rowan_lifts');
    await type(tree, 'Display name', 'Rowan M');

    expect(flattenText(tree.toJSON())).toContain('Could not check that username just now. Try again.');
    expect(button(tree, 'Create my Community profile').props.disabled).toBe(false);
  });

  test('tapping Create then surfaces the real refusal', async () => {
    checkHandle.mockRejectedValue(offline());
    upsertProfile.mockRejectedValueOnce(offline());

    const { tree } = await mount();
    await type(tree, 'Username', 'rowan_lifts');
    await type(tree, 'Display name', 'Rowan M');
    await act(async () => { button(tree, 'Create my Community profile').props.onPress(); });
    await flush();

    expect(upsertProfile).toHaveBeenCalledTimes(1);
    expect(mockToastShow).toHaveBeenCalledWith(
      'You are offline. Try again when you have a connection.',
      expect.objectContaining({ variant: 'error' }),
    );
  });

  test('a check that answers again clears the line', async () => {
    checkHandle.mockRejectedValueOnce(offline());
    const { tree } = await mount();
    await type(tree, 'Username', 'rowan_lifts');
    expect(flattenText(tree.toJSON())).toContain('Could not check that username. You are offline.');

    checkHandle.mockResolvedValue(true);
    await type(tree, 'Username', 'rowan_lift');

    expect(flattenText(tree.toJSON())).toContain('Available');
    expect(flattenText(tree.toJSON())).not.toContain('Could not check that username');
  });
});

// ─── 30-IMPLEMENTATION.md 1.2: the gym step (after identity, before
// privacy) - main gym via the finder, up to three others, "Not now"
// skips with no penalty. ─────────────────────────────────────────────
describe('the gym step', () => {
  const MAIN = {
    id: 'g1', display_name: 'PureGym Motherwell', name: 'PureGym Motherwell',
    brand: 'PureGym', town: 'Motherwell', outward: 'ML1', distance_m: null,
    status: 'open', verification_status: 'verified',
  };
  const OTHER = {
    id: 'g2', display_name: 'The Gym Leeds', name: 'The Gym Leeds',
    brand: 'The Gym Group', town: 'Leeds', outward: 'LS1', distance_m: null,
    status: 'open', verification_status: 'verified',
  };

  function flatLists(tree) {
    return tree.root.findAll((n) => n.type === 'FlatList');
  }

  function selectFromList(list, venue) {
    let row = null;
    act(() => { row = create(list.props.renderItem({ item: venue })); });
    const card = row.root.findAll(
      (n) => n.props?.accessibilityLabel === venue.display_name && typeof n.props.onPress === 'function',
    )[0];
    act(() => { card.props.onPress(); });
    act(() => { row.unmount(); });
  }

  async function typeGymQuery(tree, value) {
    const input = tree.root.findByProps({ accessibilityLabel: 'Gym, town or postcode' });
    await act(async () => { input.props.onChangeText(value); });
    await flush();
  }

  // Community product audit 2026-09-07 (gym finder brief): tapping a row
  // (selectFromList) only opens GymDetailSheet now; this presses the
  // sheet's own "Select this gym" to actually commit the choice.
  async function confirmGym(tree, venue) {
    await flush(); // the sheet's own get(id) fetch
    const btn = button(tree, `Select ${venue.display_name}`);
    await act(async () => { btn.props.onPress(); });
    await flush();
  }

  test('"Not now" skips with no penalty: Create still works and setGyms is never called', async () => {
    const { tree } = await mount();

    await act(async () => { button(tree, 'Skip choosing a gym for now').props.onPress(); });
    expect(flattenText(tree.toJSON()))
      .toContain('Not chosen yet. You can add this any time from Edit profile.');

    await type(tree, 'Username', 'rowan_lifts');
    await type(tree, 'Display name', 'Rowan M');
    await act(async () => { button(tree, 'Create my Community profile').props.onPress(); });
    await flush();

    expect(upsertProfile).toHaveBeenCalledTimes(1);
    expect(setGyms).not.toHaveBeenCalled();
  });

  test('a main gym plus one other gym both send on Create', async () => {
    searchGyms.mockResolvedValue({ venues: [MAIN], recognisedPostcode: null, centroid: null });
    const { tree } = await mount();

    await typeGymQuery(tree, 'PureGym');
    selectFromList(flatLists(tree)[0], MAIN);
    await confirmGym(tree, MAIN);
    expect(flattenText(tree.toJSON())).toContain('PureGym Motherwell');

    await act(async () => { button(tree, 'Add another gym you train at').props.onPress(); });
    searchGyms.mockResolvedValue({ venues: [OTHER], recognisedPostcode: null, centroid: null });
    await typeGymQuery(tree, 'The Gym');
    selectFromList(flatLists(tree)[0], OTHER);
    await confirmGym(tree, OTHER);
    expect(flattenText(tree.toJSON())).toContain('The Gym Leeds');

    await type(tree, 'Username', 'rowan_lifts');
    await type(tree, 'Display name', 'Rowan M');
    await act(async () => { button(tree, 'Create my Community profile').props.onPress(); });
    await flush();

    expect(setGyms).toHaveBeenCalledWith('g1', ['g2']);
  });

  test('a minor sees the identical gym step (no special-casing)', async () => {
    useCommunityMe.mockReturnValue({
      me: { profile: null, is_minor: true }, loading: false, error: null, refresh: jest.fn(),
    });
    const { tree } = await mount();

    expect(button(tree, 'Skip choosing a gym for now')).toBeDefined();
    expect(tree.root.findByProps({ accessibilityLabel: 'Gym, town or postcode' })).toBeDefined();
  });
});

// ─── Communities revamp 2026-09-10 (task 2): the discipline picker, after
// the gym step, optional, up to three, saved through upsertProfile. ─────
describe('the discipline picker', () => {
  function chipGroup(tree, groupLabel) {
    return tree.root.findAll((n) => n.props?.accessibilityLabel === groupLabel)[0];
  }
  function chip(tree, chipLabel) {
    return chipGroup(tree, 'What do you train for?').findAll(
      (n) => typeof n.type === 'function' && n.props?.label === chipLabel && n.props?.accessibilityRole === 'checkbox',
    )[0];
  }

  test('is optional: Create works with none chosen', async () => {
    const { tree } = await mount();
    await type(tree, 'Username', 'rowan_lifts');
    await type(tree, 'Display name', 'Rowan M');

    await act(async () => { button(tree, 'Create my Community profile').props.onPress(); });
    await flush();

    expect(upsertProfile).toHaveBeenCalledWith(expect.objectContaining({ discipline_keys: [] }));
  });

  test('the helper line says what it is for', async () => {
    const { tree } = await mount();
    expect(flattenText(tree.toJSON())).toContain('Optional. Helps people like you find you.');
  });

  test('choosing disciplines sends exactly those keys, in the order tapped', async () => {
    const { tree } = await mount();
    await act(async () => { chip(tree, 'Bodybuilding').props.onPress(); });
    await act(async () => { chip(tree, 'Wellness').props.onPress(); });
    await type(tree, 'Username', 'rowan_lifts');
    await type(tree, 'Display name', 'Rowan M');

    await act(async () => { button(tree, 'Create my Community profile').props.onPress(); });
    await flush();

    expect(upsertProfile).toHaveBeenCalledWith(
      expect.objectContaining({ discipline_keys: ['bodybuilding', 'wellness'] }),
    );
  });

  test('a fourth pick is refused: at most three travel', async () => {
    const { tree } = await mount();
    await act(async () => { chip(tree, 'Bodybuilding').props.onPress(); });
    await act(async () => { chip(tree, 'Powerlifting').props.onPress(); });
    await act(async () => { chip(tree, 'Wellness').props.onPress(); });
    await act(async () => { chip(tree, 'Hybrid').props.onPress(); });
    await type(tree, 'Username', 'rowan_lifts');
    await type(tree, 'Display name', 'Rowan M');

    await act(async () => { button(tree, 'Create my Community profile').props.onPress(); });
    await flush();

    expect(upsertProfile).toHaveBeenCalledWith(expect.objectContaining({
      discipline_keys: ['bodybuilding', 'powerlifting', 'wellness'],
    }));
    expect(chip(tree, 'Hybrid').props.selected).toBe(false);
  });

  test('tapping a chosen chip again removes it', async () => {
    const { tree } = await mount();
    await act(async () => { chip(tree, 'Bodybuilding').props.onPress(); });
    expect(chip(tree, 'Bodybuilding').props.selected).toBe(true);

    await act(async () => { chip(tree, 'Bodybuilding').props.onPress(); });
    expect(chip(tree, 'Bodybuilding').props.selected).toBe(false);
  });
});

// ─── Communities revamp 2026-09-10 (onboarding join, spec section 4.4):
// the server suggestion, the "Not now" onboarding choice, and pending-
// join precedence, all on mount. ───────────────────────────────────────
describe('the handle suggestion on mount', () => {
  test('a resolved suggestion fills the handle and runs the SAME live check a typed one gets', async () => {
    suggestHandle.mockResolvedValueOnce({ handle: 'suggested_one', source: 'email' });
    const { tree } = await mount();
    await flush(); // the cascaded live-check debounce, on top of mount()'s own flush

    expect(field(tree, 'Username').props.value).toBe('suggested_one');
    expect(checkHandle).toHaveBeenCalledWith('suggested_one');
    expect(flattenText(tree.toJSON())).toContain('Available');
  });

  test('a failure leaves the field empty with the shape hint, exactly as before this order', async () => {
    // The beforeEach default already rejects; named explicitly so the
    // "unchanged behaviour" half of spec 4.4 has its own test.
    const { tree } = await mount();

    expect(field(tree, 'Username').props.value).toBe('');
    expect(checkHandle).not.toHaveBeenCalled();
    expect(flattenText(tree.toJSON())).toContain('Use 3 to 20 letters, numbers or underscores.');
  });

  test('a handle already typed before the suggestion resolves is never overwritten', async () => {
    let resolveSuggestion;
    suggestHandle.mockReturnValueOnce(new Promise((resolve) => { resolveSuggestion = resolve; }));
    const { tree } = await mount();

    await type(tree, 'Username', 'my_own_handle');
    resolveSuggestion({ handle: 'suggested_one', source: 'email' });
    await flush();

    expect(field(tree, 'Username').props.value).toBe('my_own_handle');
  });
});

describe('the "Not now" onboarding choice pre-fill', () => {
  test('pre-selects the gym (picked state) and the name, when both were remembered', async () => {
    readOnboardingChoice.mockResolvedValueOnce({
      gym: { id: 'g1', display_name: 'PureGym Motherwell', name: 'PureGym Motherwell', town: 'Motherwell', outward: 'ML1' },
      displayName: 'Rowan',
    });
    const { tree } = await mount();

    expect(flattenText(tree.toJSON())).toContain('Your main gym');
    expect(flattenText(tree.toJSON())).toContain('PureGym Motherwell');
    expect(field(tree, 'Display name').props.value).toBe('Rowan');
  });

  test('a null gym (chose "I don\'t train at a gym") never forces the picked state', async () => {
    readOnboardingChoice.mockResolvedValueOnce({ gym: null, displayName: 'Rowan' });
    const { tree } = await mount();

    expect(flattenText(tree.toJSON())).not.toContain('Your main gym');
    expect(field(tree, 'Display name').props.value).toBe('Rowan');
  });

  test('no remembered choice leaves the gym step at its default', async () => {
    const { tree } = await mount();
    expect(flattenText(tree.toJSON())).not.toContain('Your main gym');
  });
});

describe('a pending join pre-fills instead, and supersedes the queue', () => {
  test('pre-fills handle, name and gym from the pending join, and never asks for a suggestion or the onboarding choice', async () => {
    readPendingJoin.mockResolvedValueOnce({
      handle: 'queued_handle',
      displayName: 'Queued Name',
      gymId: 'g9',
      gym: { id: 'g9', display_name: 'Iron Works', town: 'Leith', outward: 'EH6', brand: null },
      decidedAt: Date.now(),
    });
    const { tree } = await mount();
    await flush(); // the cascaded live-check debounce for the pre-filled handle

    expect(field(tree, 'Username').props.value).toBe('queued_handle');
    expect(field(tree, 'Display name').props.value).toBe('Queued Name');
    const text = flattenText(tree.toJSON());
    expect(text).toContain('Your main gym');
    // The venue's own name, never a nameless row (fresh-eyes review N3).
    expect(text).toContain('Iron Works');
    expect(suggestHandle).not.toHaveBeenCalled();
    expect(readOnboardingChoice).not.toHaveBeenCalled();
  });

  test('a pending join carrying only a gym id leaves the finder open rather than rendering a nameless gym row', async () => {
    readPendingJoin.mockResolvedValueOnce({
      handle: 'queued_handle', displayName: 'Queued Name', gymId: 'g9', gym: null, decidedAt: Date.now(),
    });
    const { tree } = await mount();
    await flush();

    expect(field(tree, 'Username').props.value).toBe('queued_handle');
    expect(flattenText(tree.toJSON())).not.toContain('Your main gym');
  });

  test('a successful create clears the pending join: this screen supersedes it', async () => {
    readPendingJoin.mockResolvedValueOnce({
      handle: 'queued_handle', displayName: 'Queued Name', gymId: null, decidedAt: Date.now(),
    });
    const { tree } = await mount();
    await flush(); // let the pre-filled handle's live check settle to 'available'

    await act(async () => { button(tree, 'Create my Community profile').props.onPress(); });
    await flush();

    expect(upsertProfile).toHaveBeenCalledTimes(1);
    expect(clearPendingJoin).toHaveBeenCalledWith('u1');
  });
});
// ─── D228 addendum Q3-A (2026-10-15): the age is awaited, never assumed ───
//
// `emptyMe()` fails CLOSED (an unknown age is a minor), which is right and
// stays. What this block pins is that the unknown is no longer SILENT: while
// the age loads the screen says so and waits, and when it cannot be read it
// says that too, and keeps the safe defaults.
//
// The screen reads no date of birth (the Community privacy guard forbids
// it). The server computes `is_minor` from the CLOUD copy of the body
// profile and answers under 18 for an absent date, so the screen sends that
// row (ensureBodyProfilePushed, forced) and asks `me` again. The three states:
//
//   known    the server answered adult, or answered under 18 after the row
//            was confirmed on the cloud and the read back did not fail
//            (nothing new is shown);
//   loading  `me` has not answered, or the push-then-read has not finished;
//   unknown  the server says under 18 but the row could not be confirmed on
//            the cloud, or the read back failed, or the wait ran out.
describe('D228 addendum Q3-A: Community Join waits for the age', () => {
  const meHook = (me, extra = {}) => ({
    me: { profile: null, ...me }, loading: false, error: null, refresh: jest.fn(), ...extra,
  });
  const text = (tree) => flattenText(tree.toJSON());
  const shareSwitch = (tree) => tree.root.findAll(
    (n) => n.props?.accessibilityLabel === 'Share share what i did' && typeof n.props?.onValueChange === 'function',
  )[0];
  const createButton = (tree) => button(tree, 'Create my Community profile');
  async function fillAndCreate(tree) {
    await type(tree, 'Username', 'rowan_lifts');
    await type(tree, 'Display name', 'Rowan M');
    await act(async () => { createButton(tree).props.onPress(); });
    await flush();
  }

  test('the words are the ruled ones', () => {
    expect(AGE_LOADING_LINE).toBe('Loading your details');
    expect(AGE_UNKNOWN_LINE).toBe(
      'Your age has not reached Community yet, so sharing starts off and your profile is followers only. You can change both once it has.',
    );
    expect(AGE_WAIT_MS).toBe(8000);
    expect(`${AGE_LOADING_LINE}${AGE_UNKNOWN_LINE}`).not.toMatch(/—/);
  });

  describe('the derivation (pure)', () => {
    const adultMe = { is_minor: false };
    const minorMe = { is_minor: true };
    test.each([
      // [name, input, expected]
      ['the server read a real adult date of birth', { me: adultMe, meLoading: false, meError: null, settle: null }, 'known'],
      ['adult from a cached answer, even while a re-read is in flight', { me: adultMe, meLoading: true, meError: null, settle: null }, 'known'],
      ['me not loaded yet', { me: minorMe, meLoading: true, meError: null, settle: null }, 'loading'],
      ['loaded, the body profile push-then-read has not finished', { me: minorMe, meLoading: false, meError: null, settle: null }, 'loading'],
      ['under 18 from a date the server holds: the push landed and the read back worked', { me: minorMe, meLoading: false, meError: null, settle: { pushed: true } }, 'known'],
      ['the push could not be confirmed: the server may only be failing closed on an absent date', { me: minorMe, meLoading: false, meError: null, settle: { pushed: false } }, 'unknown'],
      ['the push landed but the read back failed: the answer is not the server\'s', { me: minorMe, meLoading: false, meError: 'offline', settle: { pushed: true } }, 'unknown'],
      ['nothing could be reached at all', { me: minorMe, meLoading: false, meError: 'offline', settle: { pushed: false } }, 'unknown'],
    ])('%s -> %s', (_name, input, expected) => {
      expect(joinAgeState({ expired: false, ...input })).toBe(expected);
    });

    test('the wait runs out: still loading falls to unknown', () => {
      expect(joinAgeState({
        me: minorMe, meLoading: true, meError: null, settle: null, expired: true,
      })).toBe('unknown');
      expect(joinAgeState({
        me: minorMe, meLoading: false, meError: null, settle: null, expired: true,
      })).toBe('unknown');
    });

    test('the wait running out never invents an adult, and does not undo a confirmed under-18 answer', () => {
      expect(joinAgeState({
        me: minorMe, meLoading: true, meError: null, settle: null, expired: true,
      })).not.toBe('known');
      expect(joinAgeState({
        me: minorMe, meLoading: false, meError: null, settle: { pushed: true }, expired: true,
      })).toBe('known');
    });
  });

  test('an adult whose age the server knows: the layout is unchanged, no new line, nothing re-sent', async () => {
    useCommunityMe.mockReturnValue(meHook({ is_minor: false }));
    const { tree } = await mount();

    const out = text(tree);
    expect(out).not.toContain(AGE_LOADING_LINE);
    expect(out).not.toContain(AGE_UNKNOWN_LINE);
    expect(out).not.toContain('Under 18');
    expect(out).toContain('Anyone');
    expect(out).toContain('People I approve');
    expect(out).toContain('Anyone signed in can follow you and see what you post.');
    expect(shareSwitch(tree).props.value).toBe(true);
    expect(ensureBodyProfilePushed).not.toHaveBeenCalled();

    await fillAndCreate(tree);
    expect(upsertProfile).toHaveBeenCalledWith(expect.objectContaining({
      visibility: 'public', share_sessions: true, sessions_audience: 'followers',
    }));
  });

  test('while the details load: the line is shown, the chips and the sharing rows are not, Create is disabled and nothing is sent', async () => {
    useCommunityMe.mockReturnValue(meHook({ is_minor: true }, { loading: true }));
    const { tree } = await mount();

    const out = text(tree);
    expect(out).toContain(AGE_LOADING_LINE);
    expect(out).not.toContain('Anyone');
    expect(out).not.toContain('People I approve');
    expect(out).not.toContain(AGE_UNKNOWN_LINE);
    expect(out).not.toContain('Under 18');
    expect(shareSwitch(tree)).toBeUndefined();
    // Nothing is written on the person's behalf while the age is unread.
    expect(ensureBodyProfilePushed).not.toHaveBeenCalled();
    expect(upsertProfile).not.toHaveBeenCalled();
    expect(syncTrainingProfile).not.toHaveBeenCalled();
    expect(publishSharingSettings).not.toHaveBeenCalled();

    await type(tree, 'Username', 'rowan_lifts');
    await type(tree, 'Display name', 'Rowan M');
    expect(createButton(tree).props.disabled).toBe(true);
    await act(async () => { createButton(tree).props.onPress(); });
    await flush();
    expect(upsertProfile).not.toHaveBeenCalled();
  });

  test('a load that never resolves falls to unknown after the wait, says so, and keeps the safe defaults', async () => {
    useCommunityMe.mockReturnValue(meHook({ is_minor: true }, { loading: true }));
    const { tree } = await mount();
    expect(text(tree)).toContain(AGE_LOADING_LINE);

    await act(async () => { jest.advanceTimersByTime(AGE_WAIT_MS); });
    await flush();

    const out = text(tree);
    expect(out).toContain(AGE_UNKNOWN_LINE);
    expect(out).not.toContain(AGE_LOADING_LINE);
    expect(out).not.toContain('Under 18');
    await fillAndCreate(tree);
    expect(upsertProfile).toHaveBeenCalledWith(expect.objectContaining({
      share_sessions: false, sessions_audience: 'followers', visibility: 'followers',
    }));
  });

  test('the layout arrives when the age does: loading becomes the adult layout with no line left behind', async () => {
    useCommunityMe.mockReturnValue(meHook({ is_minor: true }, { loading: true }));
    const { tree, navigation } = await mount();
    expect(text(tree)).toContain(AGE_LOADING_LINE);

    useCommunityMe.mockReturnValue(meHook({ is_minor: false }));
    await act(async () => {
      tree.update(<CommunityJoinScreen navigation={navigation} route={{ params: {} }} />);
    });
    await flush();

    const out = text(tree);
    expect(out).not.toContain(AGE_LOADING_LINE);
    expect(out).not.toContain(AGE_UNKNOWN_LINE);
    expect(out).toContain('Anyone');
    expect(shareSwitch(tree).props.value).toBe(true);
  });

  test('loaded with a stale under-18 answer: the body profile is pushed (forced), then me is re-read from the server', async () => {
    let release;
    ensureBodyProfilePushed.mockReturnValue(new Promise((resolve) => { release = resolve; }));
    const refresh = jest.fn(async () => {
      // The server now has the date: the next read answers adult.
      useCommunityMe.mockReturnValue(meHook({ is_minor: false }, { refresh }));
    });
    useCommunityMe.mockReturnValue(meHook({ is_minor: true }, { refresh }));
    const { tree } = await mount();

    // The push is in flight: still loading, Create waits, the re-read has not happened.
    expect(ensureBodyProfilePushed).toHaveBeenCalledWith('u1', { force: true });
    expect(text(tree)).toContain(AGE_LOADING_LINE);
    expect(refresh).not.toHaveBeenCalled();

    await type(tree, 'Username', 'rowan_lifts');
    await type(tree, 'Display name', 'Rowan M');
    expect(createButton(tree).props.disabled).toBe(true);

    await act(async () => { release(true); });
    await flush();

    expect(refresh).toHaveBeenCalledWith(true);
    const out = text(tree);
    expect(out).not.toContain(AGE_LOADING_LINE);
    expect(out).not.toContain(AGE_UNKNOWN_LINE);
    expect(out).toContain('Anyone');
    expect(createButton(tree).props.disabled).toBe(false);
  });

  test('unknown (the body profile could not be confirmed): the line, the safe defaults, and a create that never says everyone', async () => {
    ensureBodyProfilePushed.mockResolvedValue(false);
    const refresh = jest.fn();
    useCommunityMe.mockReturnValue(meHook({ is_minor: true }, { refresh }));
    const { tree } = await mount();

    const out = text(tree);
    expect(out).toContain(AGE_UNKNOWN_LINE);
    expect(out).not.toContain(AGE_LOADING_LINE);
    // It does not tell the person they are under 18; it says the age has not arrived.
    expect(out).not.toContain('Under 18');
    expect(out).not.toContain('People I approve');
    expect(out).toContain('You approve every follower before they see what you post.');
    expect(shareSwitch(tree).props.value).toBe(false);
    expect(refresh).toHaveBeenCalledWith(true);

    await fillAndCreate(tree);
    expect(upsertProfile).toHaveBeenCalledTimes(1);
    const sent = upsertProfile.mock.calls[0][0];
    expect(sent).toEqual(expect.objectContaining({
      share_sessions: false, sessions_audience: 'followers', visibility: 'followers',
    }));
    expect(JSON.stringify(sent)).not.toContain('everyone');
    expect(JSON.stringify(sent)).not.toContain('public');
    expect(publishSharingSettings).not.toHaveBeenCalled();
  });

  test('unknown: the push landed but the read back failed, which is not the server\'s answer either', async () => {
    ensureBodyProfilePushed.mockResolvedValue(true);
    useCommunityMe.mockReturnValue(meHook({ is_minor: true }, { error: 'unavailable' }));
    const { tree } = await mount();

    expect(text(tree)).toContain(AGE_UNKNOWN_LINE);
    expect(text(tree)).not.toContain('Under 18');
  });

  test('unknown: switched on by the person, sharing is on but still to followers only', async () => {
    ensureBodyProfilePushed.mockResolvedValue(false);
    useCommunityMe.mockReturnValue(meHook({ is_minor: true }));
    const { tree } = await mount();
    await act(async () => { shareSwitch(tree).props.onValueChange(true); });
    await flush();
    await fillAndCreate(tree);

    expect(upsertProfile).toHaveBeenCalledWith(expect.objectContaining({
      share_sessions: true, sessions_audience: 'followers', visibility: 'followers',
    }));
    expect(publishSharingSettings).toHaveBeenCalledWith(
      'u1', expect.objectContaining({ share_sessions: true, sessions_audience: 'followers' }),
    );
  });

  test('a real minor, online: the server reads under 18 from the row just confirmed, so the screen is exactly what it was, with no new line', async () => {
    ensureBodyProfilePushed.mockResolvedValue(true);
    useCommunityMe.mockReturnValue(meHook({ is_minor: true }));
    const { tree } = await mount();

    const out = text(tree);
    expect(out).toContain('Under 18: your profile is followers-only and does not appear in search.');
    expect(out).not.toContain(AGE_UNKNOWN_LINE);
    expect(out).not.toContain(AGE_LOADING_LINE);
    expect(out).not.toContain('People I approve');
    expect(shareSwitch(tree).props.value).toBe(false);

    await fillAndCreate(tree);
    expect(upsertProfile).toHaveBeenCalledWith(expect.objectContaining({
      share_sessions: false, sessions_audience: 'followers', visibility: 'followers',
    }));
  });

  // Not a promise about what a minor should see: a statement of what the
  // screen can honestly say. Offline, "under 18" and "no date on the server"
  // cannot be told apart without reading the date of birth, which Community
  // files never do, so both get the same true line and the same safe defaults.
  test('offline, a minor and a missing age read alike: one true line, the same safe defaults', async () => {
    ensureBodyProfilePushed.mockResolvedValue(false);
    useCommunityMe.mockReturnValue(meHook({ is_minor: true }, { error: 'offline' }));
    const { tree } = await mount();

    expect(text(tree)).toContain(AGE_UNKNOWN_LINE);
    expect(text(tree)).not.toContain('Under 18');
    expect(shareSwitch(tree).props.value).toBe(false);
  });

  test('coming back to the screen re-reads the age, and an age that has since arrived replaces the line', async () => {
    ensureBodyProfilePushed.mockResolvedValue(false);
    // A hook double with real state, so a re-read re-renders the screen the
    // way the real hook's setMe does.
    let serverAge = null;
    const refresh = jest.fn();
    useCommunityMe.mockImplementation(() => {
      const [me, setMe] = useState({ profile: null, is_minor: true });
      refresh.mockImplementation(async () => {
        if (serverAge === 'adult') setMe({ profile: null, is_minor: false });
      });
      return { me, loading: false, error: null, refresh };
    });
    const { tree, navigation } = await mount();
    expect(text(tree)).toContain(AGE_UNKNOWN_LINE);

    const focusCall = navigation.addListener.mock.calls.find(([event]) => event === 'focus');
    expect(focusCall).toBeTruthy();
    const onFocus = focusCall[1];

    ensureBodyProfilePushed.mockClear();
    refresh.mockClear();
    ensureBodyProfilePushed.mockResolvedValue(true);
    serverAge = 'adult';
    await act(async () => { onFocus(); });
    await flush();

    expect(ensureBodyProfilePushed).toHaveBeenCalledWith('u1', { force: true });
    expect(refresh).toHaveBeenCalledWith(true);
    const out = text(tree);
    expect(out).not.toContain(AGE_UNKNOWN_LINE);
    expect(out).not.toContain(AGE_LOADING_LINE);
    expect(out).toContain('Anyone');
  });

  test('a re-read on focus never puts a settled screen back into loading, even while the hook reports loading', async () => {
    ensureBodyProfilePushed.mockResolvedValue(false);
    // The real hook sets `loading` true for the whole of a refresh.
    let finishRefresh;
    const refresh = jest.fn();
    useCommunityMe.mockImplementation(() => {
      const [loading, setLoading] = useState(false);
      refresh.mockImplementation(async () => {
        setLoading(true);
        await new Promise((resolve) => { finishRefresh = resolve; });
        setLoading(false);
      });
      return { me: { profile: null, is_minor: true }, loading, error: null, refresh };
    });
    const { tree, navigation } = await mount();
    // The first settle's own refresh is waiting; let it finish.
    await act(async () => { finishRefresh(); });
    await flush();
    expect(text(tree)).toContain(AGE_UNKNOWN_LINE);

    const onFocus = navigation.addListener.mock.calls.find(([event]) => event === 'focus')[1];
    await act(async () => { onFocus(); });
    await flush();
    // The re-read is in flight and the hook says loading: the screen holds still.
    expect(text(tree)).toContain(AGE_UNKNOWN_LINE);
    expect(text(tree)).not.toContain(AGE_LOADING_LINE);
    expect(createButton(tree)).toBeTruthy();
    await act(async () => { finishRefresh(); });
    await flush();
  });
});

const stripped = (f) => require('fs').readFileSync(require('path').join(__dirname, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/[^\n]*/g, '$1');

function headerTitles(tree) {
  return tree.root
    .findAll((n) => typeof n.type === 'string' && n.props?.accessibilityRole === 'header')
    .map((n) => n.props.children);
}

describe('D221 lane 2B: the form is bands of wells', () => {
  test('sections carry header roles; the username and name are wells', async () => {
    const { tree } = await mount();
    expect(headerTitles(tree)).toEqual(expect.arrayContaining([
      'About you', 'Avatar', 'What do you train for?', 'Who can follow you', 'Your training profile', 'Four rules',
    ]));
    for (const label of ['Username', 'Display name']) expect(field(tree, label).props.well).toBe(true);
  });

  test('the avatar picker is 56 dp marks in 48 dp targets', async () => {
    const { tree } = await mount();
    const radios = tree.root.findAll((n) => typeof n.type === 'string' && n.props?.accessibilityRole === 'radio' && n.props?.accessibilityState);
    const targets = radios.filter((r) => {
      const style = [].concat(r.props.style).flat().filter(Boolean).reduce((a, st) => ({ ...a, ...st }), {});
      return style.minHeight === 48 && style.minWidth === 48;
    });
    expect(targets.length).toBeGreaterThanOrEqual(6);
  });

  test('the switches are SwitchRows in a band and "Create profile" sits in its own band after the rules', async () => {
    const src = stripped('../CommunityJoinScreen.js');
    expect(src).not.toMatch(/SectionLabel|<Card|<Switch[\s>]/);
    // RE-PINNED (design audit r8 V-131): Create profile is the pinned footer (declared first, drawn last).
    expect(src.indexOf('footer={')).toBeLessThan(src.indexOf('title="Create profile"'));
    expect(src.indexOf('title="Create profile"')).toBeLessThan(src.indexOf('<ScrollView'));
    expect(src).toContain('<PrivacyReceipt inBand />');
  });
});
