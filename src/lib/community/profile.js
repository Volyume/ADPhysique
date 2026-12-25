/**
 * The signed-in user's own Community state (blueprint section 5.7;
 * SD-13).
 *
 * Community is online-first with a small per-user cache: the last `me`
 * payload lives in AsyncStorage under `@volyume_community_me_<uid>` so
 * the header dot, the entry points and an offline "last seen" state can
 * render without a round trip. No SQLite table is added, so there is no
 * wipe-list to extend and no foreign row can survive an account switch;
 * the key is per user id, and reading it for a different id returns
 * nothing.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { logError } from '../errorLog';
import { callCommunity, CommunityError, deleteOwnPhotos } from './transport';
import { COMMUNITY_RULES_VERSION } from './limits';
import { notifyCommunityEvent } from './notify';
// F4 fix (fresh-eyes review, founder order 2026-09-22 item 2): a static
// import is safe here -- homeFriendsRow.js imports only AsyncStorage, so
// this creates no cycle back into this module (unlike feed.js,
// trainingProfile.js, ambient.js, respect.js and onboardingJoin.js below,
// which all import FROM profile.js and so are required lazily).
import { homeFriendsRowCacheKey } from './homeFriendsRow';

export const ME_CACHE_PREFIX = '@volyume_community_me_';

export function meCacheKey(uid) {
  return `${ME_CACHE_PREFIX}${uid ?? 'unknown'}`;
}

/** The current local user id, read lazily so this module has no import
 * cycle with the store. */
export function currentUserId() {
  try {
    // eslint-disable-next-line global-require
    const state = require('../../store/useAppStore').default.getState();
    return state.user?.id ?? state.session?.user?.id ?? null;
  } catch (_e) {
    return null;
  }
}

/** An empty `me`: no profile, nothing pending. The shape every caller
 * can render against, so a first run and an offline run look the same. */
export function emptyMe() {
  return {
    profile: null,
    pending_requests: 0,
    unseen_activity: 0,
    is_moderator: false,
    // F12 fix (fresh-eyes review): unknown means minor until the server
    // says otherwise -- failing open here would let every minor-gated
    // surface (an "everyone" audience, the Training profile age band and
    // partner section, physique cohorts) show adult behaviour for
    // however long `me` takes to load, or whenever it cannot be read at
    // all. Every consumer that can render before `me` has loaded was
    // audited for the reverse risk (minor-specific copy shown to an
    // adult mid-load) -- see the review notes on each.
    is_minor: true,
    rules_version: COMMUNITY_RULES_VERSION,
    // Discovery campaign (blueprint section 11). The counts and the
    // training profile bands start EMPTY: an unreadable `me` must never
    // render as "3 people want to connect" or claim a band the person
    // has not shared. `connect_from` mirrors the column default in
    // migrate_161 instead, so a cold render matches what the server
    // would say about a profile that has just been made.
    pending_connect_requests: 0,
    unseen_messages: 0,
    connect_from: 'anyone',
    open_to_partner: false,
    partner_prefs: null,
    tp_days: null,
    tp_time_bands: null,
    tp_sessions_band: null,
    tp_staple_lifts: null,
    tp_experience_band: null,
    tp_age_band: null,
  };
}

/**
 * Read the cached `me` payload for one user.
 *
 * @param {string} uid
 * @returns {Promise<object|null>}
 */
export async function readCachedMe(uid) {
  if (!uid) return null;
  try {
    const raw = await AsyncStorage.getItem(meCacheKey(uid));
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch (_e) {
    return null; // a cache miss is never an error the user hears about
  }
}

async function writeCachedMe(uid, me) {
  if (!uid) return;
  try {
    await AsyncStorage.setItem(meCacheKey(uid), JSON.stringify(me));
  } catch (_e) { /* best effort: the cache is a convenience, never truth */ }
}

/** Drop the cached payload, on leaving Community or signing out. */
export async function clearCachedMe(uid) {
  if (!uid) return;
  try {
    await AsyncStorage.removeItem(meCacheKey(uid));
  } catch (_e) { /* best effort */ }
}

/**
 * Load `me`, cache first then the RPC.
 *
 * @param {{force?: boolean, userId?: string}} [opts] `force` skips the
 *   cached answer and waits for the server.
 * @returns {Promise<{me: object, fromCache: boolean, error: (string|null)}>}
 *   never throws: Community is a place the user visits, and a failure
 *   there must not break the screen it was reached from.
 */
export async function loadMe({ force = false, userId = null } = {}) {
  const uid = userId ?? currentUserId();
  if (!force) {
    const cached = await readCachedMe(uid);
    if (cached) {
      // Refresh in the background so the next open is current.
      refreshMe(uid).catch(() => { /* best effort */ });
      return { me: cached, fromCache: true, error: null };
    }
  }
  try {
    const me = await refreshMe(uid);
    return { me, fromCache: false, error: null };
  } catch (e) {
    const cached = await readCachedMe(uid);
    return { me: cached ?? emptyMe(), fromCache: !!cached, error: e?.code ?? 'unavailable' };
  }
}

/** Fetch and cache. Throws a CommunityError on failure. */
export async function refreshMe(userId = null) {
  const uid = userId ?? currentUserId();
  const fetchStartedAtMs = Date.now();
  const data = await callCommunity('community_get_me', {});
  const me = data && typeof data === 'object' ? data : emptyMe();
  await writeCachedMe(uid, me);
  // D194 addendum 2: the row's own sharing setting is mirrored onto this
  // device, unless a change made here is newer or still owed. Lazy require:
  // trainingConsistency imports this file.
  try {
    // eslint-disable-next-line global-require
    await require('./trainingConsistency').mirrorSharingFromServer(uid, me, { fetchStartedAtMs });
  } catch (e) {
    logError('Community.refreshMe.mirrorSharing', e);
  }
  return me;
}

/** Does this user have a Community profile? Nothing is visible and
 * nothing can be posted until they do (SD-04). */
export function hasProfile(me) {
  return !!me?.profile?.handle;
}

/**
 * Is the rules text this build carries OLDER than the version the server
 * now requires? `community_get_me` reports the server's current version as
 * `rules_version` (and what this profile accepted as
 * `accepted_rules_version`). When the server is ahead of
 * COMMUNITY_RULES_VERSION, accepting the text on this build cannot satisfy
 * it (migrate_175 records the version actually accepted, and the acts that
 * need the current text stay gated), so the rules screen asks for an app
 * update instead of offering an accept button that would loop (D160).
 * Pure; an absent or malformed value reads as "not behind".
 *
 * @param {object|null} me the `me` payload
 * @returns {boolean}
 */
export function rulesTextBehindServer(me) {
  const required = Number(me?.rules_version);
  return Number.isInteger(required) && required > COMMUNITY_RULES_VERSION;
}

/**
 * The unseen dot on the Today header: activity, a follow request, a
 * connection request or an unread message. One dot for all four, because
 * the header action is one destination and the dot only means "there is
 * something in there".
 */
export function hasUnseen(me) {
  return Number(me?.unseen_activity ?? 0) > 0
    || Number(me?.pending_requests ?? 0) > 0
    || Number(me?.pending_connect_requests ?? 0) > 0
    || Number(me?.unseen_messages ?? 0) > 0;
}

/** The messages glyph in the Community header carries its own dot: the
 * hub sends people to two different places, so one dot cannot serve both
 * (blueprint section 10). */
export function hasUnreadMessages(me) {
  return Number(me?.unseen_messages ?? 0) > 0;
}

/**
 * Create or update the profile. The server applies the handle policy,
 * the minor rule and the consent write; this only carries the fields.
 *
 * @param {object} fields
 * @returns {Promise<object>} the profile card
 */
export async function upsertProfile(fields = {}) {
  const uid = currentUserId();
  // D159: the under-18 check on the server fails closed; the row it reads
  // goes first. A CREATE never runs without it (hostile review
  // OJ-REV-SQL-2, F3): a profile created with the row absent is stored
  // followers-only, and the server's merge re-supplies that stored value
  // on every later write, so the person's chosen visibility would not
  // survive. An EDIT still runs on a failed push: the row is already on
  // the cloud and every hub open recomputes the check. "Create" is read
  // from the cached `me` (a member normally has one; a missing cache
  // reads as no profile, and offline the write would fail the same way).
  const pushed = await ensureBodyProfilePushed(uid);
  if (!pushed && !hasProfile(await readCachedMe(uid))) {
    throw new CommunityError('unavailable', 'body profile row not on the cloud yet');
  }
  const card = await callCommunity('community_upsert_profile', {
    _p: { ...fields, accept_rules_version: COMMUNITY_RULES_VERSION },
  });
  const cached = (await readCachedMe(uid)) ?? emptyMe();
  await writeCachedMe(uid, { ...cached, profile: card ?? null });
  return card;
}

/**
 * Re-accept the Community rules at the CURRENT version, and nothing else.
 *
 * The rules text moved to version 2 with this campaign (messages, meeting
 * a training partner in person, and what the training profile does and
 * does not share). The server raises `rules_outdated` on the first
 * connect, message send or training profile update from a profile that
 * accepted version 1, and the screen answers by showing the rules again
 * and calling this.
 *
 * It sends `accept_rules_version` ALONE. `community_upsert_profile` is a
 * partial update, so a payload carrying only the version cannot
 * accidentally rewrite a handle, a display name or a visibility setting
 * on the way past: re-consent is a consent act, not a profile edit.
 *
 * @returns {Promise<object>} the profile card
 */
export async function acceptRules() {
  const uid = currentUserId();
  // D159: a re-consent is a profile write too, and recomputes the under-18
  // check on the server; the row it reads goes first (best effort).
  await ensureBodyProfilePushed(uid);
  const card = await callCommunity('community_upsert_profile', {
    _p: { accept_rules_version: COMMUNITY_RULES_VERSION },
  });
  const cached = (await readCachedMe(uid)) ?? emptyMe();
  await writeCachedMe(uid, { ...cached, profile: card ?? cached.profile ?? null });
  return card;
}

/** Keep the cached `me` in step with a profile card the server has just answered with. */
export async function cacheProfileCard(card) {
  const uid = currentUserId();
  const cached = await readCachedMe(uid);
  if (cached && card) await writeCachedMe(uid, { ...cached, profile: card });
}

/** Is this handle free? Used for the live "Available" / "Taken" line. */
export async function checkHandle(handle) {
  return callCommunity('community_check_handle', { _h: String(handle ?? '').trim().toLowerCase() });
}

/**
 * A server-suggested handle (migrate_173, `docs/communities-revamp-
 * 2026-09-10/25-ONBOARDING-COMMUNITY-SPEC.md` section 4.1; D159 Q2): the
 * person's own name first (the `hint`, which is the name typed at
 * onboarding step 2 and is passed by the onboarding step alone; then the
 * name on the account's profile; then the sign-in provider's given name),
 * the leading letters of the sign-in address only as a last resort, then
 * a neutral base. All of it derived on the server; this client never
 * reads the address. Used to pre-fill the onboarding "Your gym" step and
 * the Join screen so a handle is never a blank field to think about.
 *
 * @param {string|null} [hint] a name to derive from, sent as the RPC's one
 *   declared parameter; trimmed and capped, never stored by the server.
 * @returns {Promise<{handle: string, source: string}>} `source` is
 *   'name', 'email', 'fallback' or 'existing' (the caller already has a
 *   profile and got their own handle back). The onboarding step branches
 *   on 'existing' alone (it then creates nothing); no screen ever shows
 *   or stores the source. A refusal arrives as the CommunityError the
 *   transport maps, for the caller to handle.
 */
export async function suggestHandle(hint = null) {
  const cleanHint = typeof hint === 'string' && hint.trim() ? hint.trim().slice(0, 60) : null;
  return callCommunity('community_handle_suggestion', { _hint: cleanHint });
}

// D159 (migrate_174): the server's under-18 check reads the cloud copy of
// the body profile row and fails CLOSED, so every profile write below
// pushes that row first. Once per account per app session is enough for
// an edit (the bulk sync carries it too); the onboarding join forces it.
const bodyProfilePushedFor = new Set();

/**
 * Push the account's body profile row to the cloud before a Community
 * profile write, so the server's under-18 check sees the date it needs.
 * Reports the push's own truth and never throws; what a failed push means
 * is the caller's call (a CREATE refuses, an edit or a re-consent still
 * runs: the row is already on the cloud and every hub open recomputes).
 *
 * @param {string} uid
 * @param {{force?: boolean}} [opts] `force` pushes even when this session
 *   already did.
 * @returns {Promise<boolean>} true when the row is known to be on the cloud
 */
export async function ensureBodyProfilePushed(uid, { force = false } = {}) {
  if (!uid) return false;
  if (!force && bodyProfilePushedFor.has(uid)) return true;
  try {
    // Lazy require: the legacy sync module is heavy and reaches the store.
    // eslint-disable-next-line global-require
    const ok = await require('../sync').pushUserBodyProfileNow(uid, uid);
    if (ok) bodyProfilePushedFor.add(uid);
    return !!ok;
  } catch (_e) {
    return false; // never throws: the caller decides what a failed push means
  }
}

/** Leave Community: withdraws consent and deletes everything the user
 * authored. The cache goes with it. */
export async function leaveCommunity() {
  try {
    const out = await callCommunity('community_leave', {});
    const uid = currentUserId();
    // The profile photo's file goes too. With the profile gone nobody else can
    // read it, so a file that would not delete never undoes the leaving.
    if (!(await deleteOwnPhotos(uid))) await deleteOwnPhotos(uid);
    await clearCachedMe(uid);
    // CR-14, review 2026-09-11 finding 5: the home-screen widget's friends
    // count goes too, and the snapshot is rewritten at once (no network
    // stage), so a home screen never keeps publishing a count on behalf
    // of someone who has just left. Lazy requires: friends.js imports this
    // module. Best-effort: leaving has already succeeded above.
    try {
      // eslint-disable-next-line global-require
      await require('../widgets/friends').clearCachedFriends(uid);
      // eslint-disable-next-line global-require
      await require('../widgets/writer').writeWidgetSnapshot(uid, { refreshFriends: false });
      // F4 fix (fresh-eyes review, founder order 2026-09-22 item 2): the
      // Today row's own same-day friends-count cache
      // (src/lib/community/homeFriendsRow.js) goes too, beside the
      // widget's friends cache above, so a home screen never keeps
      // showing a same-day count on behalf of someone who has just left.
      await AsyncStorage.removeItem(homeFriendsRowCacheKey(uid));
    } catch (_e) { /* best-effort */ }
    // F11 fix (fresh-eyes review): the rest of Community's device caches
    // go too, so nothing left behind after leaving still reads as this
    // account's state (a cached Hub, a stale training-profile throttle,
    // a queued ambient item that would otherwise flush under the NEXT
    // account to sign in, or an "already given Respect today" flag).
    // Lazy requires throughout: feed.js, trainingProfile.js, ambient.js
    // and respect.js all import `currentUserId`/`readCachedMe` from this
    // module, so a static import back into any of them would cycle.
    // Best-effort: leaving has already succeeded above.
    try {
      // eslint-disable-next-line global-require
      await require('./feed').clearCachedHub(uid);
      // eslint-disable-next-line global-require
      await require('./trainingProfile').clearTrainingProfileState(uid);
      // eslint-disable-next-line global-require
      await require('./ambient').clearPendingAmbientItems();
      // eslint-disable-next-line global-require
      await require('./respect').clearRespectGivenState(uid);
    } catch (_e) { /* best-effort */ }
    // Onboarding join (communities revamp 2026-09-10, spec section 4.2):
    // a person who leaves must never be re-joined by a stale queue -- the
    // pending join and the "Not now" onboarding choice both go too. Lazy
    // require: onboardingJoin.js imports `upsertProfile`/`loadMe`/
    // `hasProfile`/`suggestHandle` from this module, so a static import
    // back into it would cycle. Its own try/catch, distinct from the F11
    // block above: one failed clear here must not skip the others, or the
    // other way round.
    try {
      // eslint-disable-next-line global-require
      await require('./onboardingJoin').clearPendingJoin(uid);
      // eslint-disable-next-line global-require
      await require('./onboardingJoin').clearOnboardingChoice(uid);
    } catch (_e) { /* best-effort */ }
    return out;
  } catch (e) {
    logError('Community.leaveCommunity', e, { code: e?.code ?? null });
    throw e;
  }
}

/** One person's profile, by handle or by user id. */
export async function getProfile({ handle = null, userId = null } = {}) {
  return callCommunity('community_get_profile', { _handle: handle, _uid: userId });
}

/**
 * A profile's posts older than `beforeId`, 20 at a time (migrate_209
 * `community_profile_posts`; `community_get_profile` carries the first 20).
 */
export async function loadProfilePosts(userId, beforeId) {
  const data = await callCommunity('community_profile_posts', { _uid: userId, _before_id: beforeId });
  return Array.isArray(data?.posts) ? data.posts : [];
}

/**
 * Follow, or ask to: a followers-only profile answers with a request
 * instead of an immediate follow (SD-05). `community_follow` reports
 * which one happened in its own `state` ('accepted'/'requested'), so the
 * push kind is read from the server's own answer rather than guessed
 * here (founder order 2026-09-22, item 1: "wire the pushes").
 *
 * `ref_id` plays no part in this kind's proof or replay guard (the
 * server derives its own activity target from the CALLER's id, not from
 * this field: `community-notify`'s `follow`/`follow_request` branch sets
 * `activityTargetId = actorId`) and no route built from it reads
 * `ref_id` either (`notificationRoute.js`: `community_follow` always
 * opens the Activity inbox) -- the caller's own id is sent because it is
 * guaranteed to be a real UUID and matches what the server itself
 * treats as "the row this is about" (`_community_add_activity`'s own
 * `target_id`, migrate_160).
 */
export async function follow(targetUserId) {
  const out = await callCommunity('community_follow', { _target: targetUserId });
  notifyCommunityEvent(
    out?.state === 'requested' ? 'follow_request' : 'follow',
    targetUserId,
    currentUserId(),
  );
  return out;
}

export async function unfollow(targetUserId) {
  return callCommunity('community_unfollow', { _target: targetUserId });
}

/**
 * Accept or decline a follow request. Only accepting notifies the
 * requester (target = requesterId, the person who asked); a decline is
 * silent, the same posture as every other decline in Community.
 */
export async function respondToFollow(requesterId, accept) {
  const out = await callCommunity('community_respond_follow', { _requester: requesterId, _accept: !!accept });
  if (accept && out?.state === 'accepted') {
    notifyCommunityEvent('follow_accepted', requesterId, currentUserId());
  }
  return out;
}

export async function removeFollower(followerId) {
  return callCommunity('community_remove_follower', { _follower: followerId });
}

/**
 * One page of followers or following. `community_list_follows` answers
 * `{people, cursor}` (migrate_160:1921); the cursor is the server's own
 * opaque string and is never rebuilt here.
 *
 * @returns {Promise<{people: Array, cursor: (string|null)}>}
 */
export async function listFollows(userId, kind, { cursor = null, limit = 30 } = {}) {
  const data = await callCommunity('community_list_follows', {
    _uid: userId, _kind: kind, _cursor: cursor, _limit: limit,
  });
  const rows = data?.people;
  return {
    people: Array.isArray(rows) ? rows : [],
    cursor: typeof data?.cursor === 'string' ? data.cursor : null,
  };
}

/**
 * One page of the caller's OWN followers (migrate_164 Part 7:
 * `community_list_followers`, self-only). Distinct from `listFollows`
 * (which reads a chosen user's followers/following and is used for
 * viewing someone else's counts): this is the `CommunityFollowersScreen`
 * source, so it can never be pointed at another person's list.
 *
 * @returns {Promise<{people: Array, cursor: (string|null)}>}
 */
export async function listFollowers({ cursor = null, limit = 20 } = {}) {
  const data = await callCommunity('community_list_followers', { _cursor: cursor, _limit: limit });
  const rows = data?.people;
  return {
    people: Array.isArray(rows) ? rows : [],
    cursor: typeof data?.cursor === 'string' ? data.cursor : null,
  };
}

/** "Show my gym" (migrate_164 Part 8, default on). Returns the caller's
 * own profile card. */
export async function setShowGym(on) {
  return callCommunity('community_set_show_gym', { _on: !!on });
}

/** "Show my place" (migrate_164 Part 8, default on). Returns the
 * caller's own profile card. */
export async function setShowPlace(on) {
  return callCommunity('community_set_show_place', { _on: !!on });
}

/**
 * The caller's own moderation status (migrate_164 Part 13, "E - moderated-
 * person notice"): `{status, reason_class, since}`. `status` is null for
 * someone with no profile yet, `'active'` for an untouched profile, or
 * `'restricted'`/`'suspended'`, in which case `reason_class` names the
 * most recent report reason against them from `REPORT_REASONS` (or null
 * when no report is on record). Never throws by default: the Hub notice is
 * best effort, same posture as the rest of `me`. A caller that says something
 * about an unrestricted account passes `throwOnError`, so a failed read is
 * never taken for one.
 *
 * @returns {Promise<{status: (string|null), reason_class: (string|null), since: (string|null)}>}
 */
export async function myStatus({ throwOnError = false } = {}) {
  try {
    const data = await callCommunity('community_my_status', {});
    return {
      status: data?.status ?? null,
      reason_class: data?.reason_class ?? null,
      since: data?.since ?? null,
    };
  } catch (e) {
    if (throwOnError) throw e;
    return { status: null, reason_class: null, since: null };
  }
}

/** Is this status one the Hub should show a notice for? */
export function isModeratedStatus(status) {
  return status === 'restricted' || status === 'suspended';
}

/**
 * Community quiet hours (migrate_164 Part 13, "G - quiet hours on social
 * pushes"): a projection onto `notification_preferences` the server reads
 * before sending a Community push (SD-15a: a device-local window is
 * invisible to an Edge Function). `startMinutes`/`endMinutes` are
 * minutes-from-midnight (0 to 1439, 30-minute steps in the UI); pass both
 * null to clear the window. `tz` is the device's own IANA zone name.
 *
 * @returns {Promise<{quiet_start: (number|null), quiet_end: (number|null), tz: (string|null)}>}
 */
export async function setCommunityQuietHours(startMinutes, endMinutes, tz) {
  return callCommunity('community_set_quiet_hours', {
    _start: startMinutes, _end: endMinutes, _tz: tz,
  });
}

/**
 * After a block or mute the server stops returning that person's posts, but
 * the device keeps a cached Hub (feed.js) that would still show them on the
 * next offline or slow open. Clearing it here covers every caller (profile
 * menu, conversation menu, post screen). Lazy require: feed.js imports from
 * this module. Best-effort: the block or mute has already succeeded.
 */
async function clearHubCacheAfterHide() {
  try {
    const uid = currentUserId();
    // eslint-disable-next-line global-require
    await require('./feed').clearCachedHub(uid);
  } catch (_e) { /* best-effort */ }
}

export async function blockUser(targetUserId) {
  const out = await callCommunity('community_block', { _target: targetUserId });
  await clearHubCacheAfterHide();
  return out;
}

export async function unblockUser(targetUserId) {
  return callCommunity('community_unblock', { _target: targetUserId });
}

export async function muteUser(targetUserId) {
  const out = await callCommunity('community_mute', { _target: targetUserId });
  await clearHubCacheAfterHide();
  return out;
}

export async function unmuteUser(targetUserId) {
  return callCommunity('community_unmute', { _target: targetUserId });
}

/** The Blocked and Muted lists for the Community privacy screen. */
export async function relationships() {
  return callCommunity('community_relationships', {});
}

/**
 * Set (or clear, with an empty string) the caller's own Community place -
 * a chosen town or postcode district, never a device coordinate
 * (community product audit 2026-09-07, `30-IMPLEMENTATION.md` section 1.1
 * B; `20-JUDGEMENT.md` section 7, LJ-01). Its own RPC, the same shape as
 * `setGyms` (`src/lib/gyms`) rather than a field on `upsertProfile`:
 * resolution happens server-side, from the typed text only, and the
 * server also mirrors the result onto `area_label`/`area_key` so every
 * existing display of "area" keeps working.
 *
 * This does not touch the cached `me` payload itself: the caller
 * (`CommunityEditProfileScreen`) already calls `refresh(true)` after
 * every profile-shaped save, the same pattern `setGyms` follows.
 *
 * @param {string} q a town, postcode or postcode district; '' clears it
 * @returns {Promise<{kind: ('postcode'|'town'|'none'), label: (string|null),
 *   lat: (number|null), lng: (number|null)}>} the resolved place
 */
export async function setPlace(q) {
  return callCommunity('community_set_place', { _q: String(q ?? '').trim() });
}
