/**
 * The onboarding "Your gym" step's join path (communities revamp
 * 2026-09-10, `docs/communities-revamp-2026-09-10/
 * 25-ONBOARDING-COMMUNITY-SPEC.md` section 4.2; founder order
 * 2026-09-11, rulings CR-15 / D158).
 *
 * `performCommunityJoin` is the ONE path both the onboarding step's
 * completion (spec section 4.3) and every retry use. A join that
 * cannot run there and then (offline, a transient refusal, a rate
 * limit) is never lost: it is queued on device, per account, and
 * drained on the reconnect edge, on app start, and when Community is
 * opened (`retryPendingJoin`, wired from App.js and
 * CommunityHubScreen). `rememberOnboardingChoice`/`readOnboardingChoice`
 * hold the separate "Not now" choice (a gym and a name, no join ever
 * attempted) that the Join screen pre-fills from later.
 *
 * A Community lib file, so it obeys the privacy guard
 * (`src/__tests__/community.privacy.guard.test.js`): no `firstName`,
 * `first_name`, `email`, `dateOfBirth` or `date_of_birth` is read here.
 * The handle is suggested SERVER-SIDE from the account's sign-in email
 * (`community_handle_suggestion`, `profile.js#suggestHandle`); this
 * module only ever sees the resulting handle string, never the address
 * it came from. The display name and the chosen gym arrive as plain
 * strings and ids the caller already resolved; nothing about the
 * person's age or identity is read here beyond the account id used to
 * key the per-account storage below.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { logError } from '../errorLog';
import {
  upsertProfile, loadMe, hasProfile, suggestHandle, ensureBodyProfilePushed,
} from './profile';
import { setGyms } from '../gyms';
import { JOIN_DEFAULT_SESSIONS_AUDIENCE } from './trainingProfile';

export const ONBOARDING_CHOICE_PREFIX = '@volyume_community_onboarding_choice_';
export const PENDING_JOIN_PREFIX = '@volyume_community_pending_join_';

/** A pending join older than this is dropped unsent rather than retried
 * (ruling h): the person's wish may have moved on, and the Join screen
 * is one tap away. */
export const PENDING_JOIN_MAX_AGE_MS = 14 * 24 * 60 * 60 * 1000;

export function onboardingChoiceKey(uid) {
  return `${ONBOARDING_CHOICE_PREFIX}${uid ?? 'unknown'}`;
}

export function pendingJoinKey(uid) {
  return `${PENDING_JOIN_PREFIX}${uid ?? 'unknown'}`;
}

/** The venue fields a pre-fill needs and nothing else; null unless it
 * carries a string id. */
function minimalVenue(gym) {
  if (!gym || typeof gym !== 'object' || typeof gym.id !== 'string') return null;
  return {
    id: gym.id,
    display_name: typeof gym.display_name === 'string' ? gym.display_name : '',
    town: typeof gym.town === 'string' ? gym.town : null,
    outward: typeof gym.outward === 'string' ? gym.outward : null,
    brand: typeof gym.brand === 'string' ? gym.brand : null,
  };
}

// One join per account at a time (lead review 2026-09-11): the reconnect
// edge, the daily sync and opening Community can all drain the queue in
// the same minute, and two creates racing each other is pointless work.
const inFlight = new Map();

/**
 * Remember the gym and name from a "Not now" answer on the onboarding
 * step, for the Join screen to pre-select later (section 4.2).
 *
 * @param {string} uid
 * @param {{gym: (object|null), displayName: (string|null)}} [choice]
 *   `gym` is the minimal venue `{id, display_name, town, outward}`, or
 *   null when the person chose "I don't train at a gym".
 */
export async function rememberOnboardingChoice(uid, { gym = null, displayName = null } = {}) {
  if (!uid) return;
  try {
    await AsyncStorage.setItem(onboardingChoiceKey(uid), JSON.stringify({
      gym: gym ?? null,
      displayName: displayName ?? null,
    }));
  } catch (_e) { /* best effort: worst case the Join screen starts blank */ }
}

/**
 * @param {string} uid
 * @returns {Promise<{gym: (object|null), displayName: (string|null)}|null>}
 *   null when nothing was remembered, or the stored value is malformed.
 */
export async function readOnboardingChoice(uid) {
  if (!uid) return null;
  try {
    const raw = await AsyncStorage.getItem(onboardingChoiceKey(uid));
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    return { gym: parsed.gym ?? null, displayName: parsed.displayName ?? null };
  } catch (_e) {
    return null;
  }
}

/** Drop the remembered "Not now" choice, once it has been used (a
 * successful join) or is no longer wanted (leaving Community). */
export async function clearOnboardingChoice(uid) {
  if (!uid) return;
  try {
    await AsyncStorage.removeItem(onboardingChoiceKey(uid));
  } catch (_e) { /* best effort */ }
}

/**
 * Queue a join that could not run, exactly as it was decided, for
 * `retryPendingJoin` to pick up later (section 4.2).
 *
 * @param {string} uid
 * @param {{handle: (string|null), displayName: (string|null),
 *   gymId: (string|null), decidedAt?: number}} [pending] `decidedAt`
 *   defaults to now; a test may inject an older one to exercise the
 *   14-day expiry.
 */
export async function writePendingJoin(uid, {
  handle = null, displayName = null, gymId = null, gym = null, decidedAt = Date.now(),
} = {}) {
  if (!uid) return;
  try {
    await AsyncStorage.setItem(pendingJoinKey(uid), JSON.stringify({
      handle: handle ?? null,
      displayName: displayName ?? null,
      gymId: gymId ?? null,
      // The minimal venue, for the Join screen's pre-fill only (lead
      // review 2026-09-11): an id alone would render a nameless gym row.
      gym: minimalVenue(gym),
      decidedAt,
    }));
  } catch (_e) { /* best effort: worst case the choice is lost, and the Join screen is one tap away */ }
}

/**
 * @param {string} uid
 * @param {{nowMs?: number}} [opts] `nowMs` injected for tests.
 * @returns {Promise<{handle: (string|null), displayName: (string|null),
 *   gymId: (string|null), decidedAt: number}|null>} null when nothing is
 *   stored, the stored value is malformed, or it is older than
 *   PENDING_JOIN_MAX_AGE_MS (dropped unsent, ruling h: the storage entry
 *   is cleared too, so a stale join is asked about only once).
 */
export async function readPendingJoin(uid, { nowMs = Date.now() } = {}) {
  if (!uid) return null;
  try {
    const raw = await AsyncStorage.getItem(pendingJoinKey(uid));
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    const decidedAt = Number(parsed.decidedAt);
    if (!Number.isFinite(decidedAt)) return null; // malformed
    if (nowMs - decidedAt > PENDING_JOIN_MAX_AGE_MS) {
      await clearPendingJoin(uid); // dropped unsent: nothing left to retry
      return null;
    }
    return {
      handle: typeof parsed.handle === 'string' ? parsed.handle : null,
      displayName: typeof parsed.displayName === 'string' ? parsed.displayName : null,
      gymId: typeof parsed.gymId === 'string' ? parsed.gymId : null,
      gym: minimalVenue(parsed.gym),
      decidedAt,
    };
  } catch (_e) {
    return null;
  }
}

/** The Join screen supersedes any pending join once its own create
 * succeeds, and a successful `performCommunityJoin` clears it too. */
export async function clearPendingJoin(uid) {
  if (!uid) return;
  try {
    await AsyncStorage.removeItem(pendingJoinKey(uid));
  } catch (_e) { /* best effort */ }
}

// Refusals that mean "try again later, nothing about this attempt was
// wrong" (ruling h, spec section 4.2): stored unchanged.
const UNCHANGED_CODES = new Set([
  'offline', 'unavailable', 'rate_limited', 'health_consent_unresolved',
  'not_signed_in', 'sign_out_wiping',
]);

/**
 * One attempt: resolve a handle if none was given, create or update the
 * profile, then set the gym, best effort (as Join). Never called with a
 * handle a `handle_taken` refusal already rejected -- the one retry
 * below passes null so a fresh one is suggested.
 */
async function attemptJoin(handle, displayName, gymId) {
  let resolvedHandle = handle;
  if (!resolvedHandle) {
    const suggestion = await suggestHandle();
    resolvedHandle = suggestion?.handle ?? null;
  }
  // Avatar preset stays the client (server) default, as Join. CR-13 had
  // the sharing toggles stay OFF here; founder order 2026-09-22 turns
  // "Share what I did" on by default, to followers (item 31), so the create
  // carries it (the server clamps a minor to followers, and the wizard never
  // shows the step to one). Since the no-pop-up order of 2026-10-17 the
  // wizard's step says finished workouts are NOT posted on their own, so this
  // join does not confirm automatic posting (D254): the stored value is on,
  // the switch shows off, and nothing posts until the person turns it on. A missing name falls back to the handle
  // (lead review 2026-09-11): the server refuses an empty name as
  // invalid_input, and a retry with the same empty name would refuse
  // forever.
  const name = (typeof displayName === 'string' && displayName.trim()) || resolvedHandle;
  await upsertProfile({
    handle: resolvedHandle, display_name: name, visibility: 'public',
    share_sessions: true, sessions_audience: JOIN_DEFAULT_SESSIONS_AUDIENCE,
  });
  if (gymId) {
    try {
      await setGyms(gymId, []);
    } catch (_e) { /* best effort, as Join: the profile already exists either way */ }
  }
}

/**
 * What to do with a join that failed outright (ruling h). Checked in
 * this order: a settled terminal state first (suspended, or -- a lost
 * response from an earlier attempt, or the Join screen winning a race
 * while this ran in the background -- already joined), then the two
 * retry shapes.
 */
async function classifyRefusal(uid, error, pending) {
  const code = error?.code ?? 'unavailable';

  if (code === 'profile_suspended') {
    await clearPendingJoin(uid);
    return { ok: false, queued: false, error: code };
  }

  const { me } = await loadMe({ force: true, userId: uid });
  if (hasProfile(me)) {
    await clearPendingJoin(uid);
    await clearOnboardingChoice(uid);
    return { ok: true, queued: false, error: null };
  }

  if (UNCHANGED_CODES.has(code)) {
    await writePendingJoin(uid, pending);
    return { ok: false, queued: true, error: code };
  }

  // handle_taken (its one re-suggest-and-retry, below, already spent),
  // handle_invalid, or invalid_input (a server-side rule the client did
  // not know): clear the handle so the next retry asks for a fresh one
  // rather than repeating a doomed value.
  await writePendingJoin(uid, { ...pending, handle: null });
  return { ok: false, queued: true, error: code };
}

/**
 * The one join path (spec section 4.2), used by the onboarding step's
 * completion and by every retry of a join that could not run at the
 * time. Never throws.
 *
 * @param {string} uid
 * @param {{handle: (string|null), displayName: (string|null),
 *   gymId: (string|null)}} [fields]
 * @returns {Promise<{ok: boolean, queued: boolean, error: (string|null)}>}
 */
export async function performCommunityJoin(uid, {
  handle = null, displayName = null, gymId = null, gym = null, decidedAt = null,
} = {}) {
  if (!uid) return { ok: false, queued: false, error: 'not_signed_in' };
  if (inFlight.has(uid)) return inFlight.get(uid);
  const run = performCommunityJoinOnce(uid, { handle, displayName, gymId, gym, decidedAt })
    .finally(() => { inFlight.delete(uid); });
  inFlight.set(uid, run);
  return run;
}

async function performCommunityJoinOnce(uid, { handle, displayName, gymId, gym, decidedAt }) {
  // Never write over a profile that already exists (lead review
  // 2026-09-11). The onboarding step skips an existing member, but a
  // retry from the queue, a race with the Join screen, or a re-run
  // onboarding must not rewrite their handle, name or visibility. Cache
  // first: an existing member normally has `me` cached; offline with no
  // cache reads as no profile and the attempt below queues itself.
  const { me: existing } = await loadMe({ userId: uid });
  if (hasProfile(existing)) {
    await clearPendingJoin(uid);
    await clearOnboardingChoice(uid);
    return { ok: true, queued: false, error: null };
  }

  // D159 (migrate_174): the server's under-18 check fails closed on a
  // missing body profile row, and a profile CREATED without that row is
  // stored followers-only, a value the server's merge re-supplies on every
  // later write (hostile review OJ-REV-SQL-2, F3). So the row is pushed,
  // forced, and the profile is never created until the push is known to
  // have landed: a failed push queues the join instead, with the original
  // decision time, and the retry pushes again first.
  const pushed = await ensureBodyProfilePushed(uid, { force: true });
  if (!pushed) {
    await writePendingJoin(uid, {
      handle, displayName, gymId, gym, ...(Number.isFinite(decidedAt) ? { decidedAt } : {}),
    });
    return { ok: false, queued: true, error: 'unavailable' };
  }

  let error = null;
  try {
    await attemptJoin(handle, displayName, gymId);
  } catch (e) {
    error = e;
    if (e?.code === 'handle_taken') {
      try {
        await attemptJoin(null, displayName, gymId); // the one re-suggest-and-retry
        error = null;
      } catch (e2) {
        error = e2;
      }
    }
  }

  if (!error) {
    await loadMe({ force: true, userId: uid }); // so the cached `me` is current; never throws
    await clearPendingJoin(uid);
    await clearOnboardingChoice(uid);
    return { ok: true, queued: false, error: null };
  }

  // The ORIGINAL decision time rides every re-queue (fresh-eyes review
  // 2026-09-11, B1): a failed retry that re-stamped it would make the
  // 14-day expiry unreachable, and the daily sync's headless drain fails
  // closed on an unresolved consent read every single day.
  return classifyRefusal(uid, error, {
    handle, displayName, gymId, gym, ...(Number.isFinite(decidedAt) ? { decidedAt } : {}),
  });
}

/**
 * Founder order 2026-09-22, item 3 (audit `docs/audit/
 * community-audit-2026-09-22/A-adoption-visibility-look-copy.md` A-06/Q2):
 * create the profile the MOMENT "Join Community" is tapped on the
 * onboarding step, not only at wizard completion -- someone who taps Join
 * and then abandons a later step must still have joined. The wizard's own
 * completion step (spec section 4.3) keeps calling `performCommunityJoin`
 * unchanged as the fallback: that path already skips an existing profile
 * and drains anything this call had to queue, so running both is safe.
 *
 * Saves `body` first, best effort: a failed save still lets the join
 * attempt below run (D159's own forced push inside
 * `performCommunityJoinOnce` queues the join if the row is not yet on the
 * cloud, exactly as an offline attempt already queues). `body` is handed
 * to `saveUserBodyProfile` untouched -- this module never names a single
 * one of its fields, the same opaque pass-through treatment `displayName`
 * and `gym` already get here, so it keeps obeying the Community privacy
 * guard (`community.privacy.guard.test.js`) that bans reading a body field
 * by name from any file under this folder. Never throws.
 *
 * @param {string} uid
 * @param {{handle: (string|null), displayName: (string|null),
 *   gymId: (string|null), gym: (object|null), body: (object|null)}}
 *   [fields] `body`, when given, is passed to `saveUserBodyProfile` as-is.
 * @returns {Promise<{ok: boolean, queued: boolean, error: (string|null)}>}
 */
export async function performEarlyCommunityJoin(uid, {
  handle = null, displayName = null, gymId = null, gym = null, body = null,
} = {}) {
  if (!uid) return { ok: false, queued: false, error: 'not_signed_in' };
  if (body) {
    // Lazy require (as the rest of this file does for cross-cutting
    // calls): keeps the device layer out of every OTHER consumer of the
    // Community barrel that never needs it, the same reason
    // CommunityGroupScreen's own database.js exception is lazy.
    //
    // Lead review 2026-09-22: `saveUserBodyProfile` REPLACES every column
    // of an existing row (database.js, the UPDATE branch writes all eight
    // from the object it is given), so a bare save of the three fields
    // known at step 5 would null a re-running person's wellbeing score,
    // experience and consent flag. This merges over the existing row the
    // way SettingsProfileScreen already does, and lets only a value that
    // is actually known (not null) replace what is stored. A failed read
    // of the existing row still saves the known fields (a brand-new
    // account has no row to read), unlike WellbeingCheckScreen, which has
    // nothing to save without the row.
    try {
      // eslint-disable-next-line global-require
      const database = require('../database');
      const existing = await database.getUserBodyProfile(uid).catch(() => null);
      const known = Object.fromEntries(Object.entries(body).filter(([, v]) => v != null));
      await database.saveUserBodyProfile(uid, { ...(existing || {}), ...known });
    } catch (e) {
      logError('Community.performEarlyCommunityJoin.body', e, { uid });
    }
  }
  try {
    return await performCommunityJoin(uid, { handle, displayName, gymId, gym });
  } catch (e) {
    // performCommunityJoin never throws by its own contract; this is
    // belt and braces so a future change to it can never make THIS
    // function throw either.
    logError('Community.performEarlyCommunityJoin.join', e, { uid });
    return { ok: false, queued: false, error: 'unavailable' };
  }
}

/**
 * An EXISTING member who answered the onboarding gym question (a re-run
 * wizard on a new device): apply the gym while keeping every other gym
 * they already listed (lead ruling under D33, fresh-eyes review
 * 2026-09-11, F2). The plain `setGyms(gymId, [])` a new profile uses
 * would wipe them. Never throws; nothing is written for a caller with
 * no profile or no gym.
 *
 * @param {string} uid
 * @param {string|null} gymId
 * @returns {Promise<boolean>} true when the gym was applied
 */
export async function applyOnboardingGym(uid, gymId) {
  if (!uid || !gymId) return false;
  try {
    const { me } = await loadMe({ force: true, userId: uid });
    if (!hasProfile(me)) return false;
    const current = me?.profile?.other_gym_ids;
    const others = (Array.isArray(current) ? current : [])
      .filter((id) => typeof id === 'string' && id !== gymId);
    await setGyms(gymId, others);
    await loadMe({ force: true, userId: uid });
    return true;
  } catch (_e) {
    return false; // best effort: the gym can be set from Edit profile
  }
}

/**
 * Retry a queued join: the reconnect edge, app start, or opening
 * Community (ruling h). A no-op when nothing is pending.
 *
 * @param {string} uid
 * @returns {Promise<{ok: boolean, queued: boolean, error?: (string|null)}>}
 */
export async function retryPendingJoin(uid) {
  if (!uid) return { ok: false, queued: false };
  const pending = await readPendingJoin(uid);
  if (!pending) return { ok: false, queued: false };
  return performCommunityJoin(uid, {
    handle: pending.handle,
    displayName: pending.displayName,
    gymId: pending.gymId,
    gym: pending.gym,
    decidedAt: pending.decidedAt,
  });
}
