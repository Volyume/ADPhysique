/**
 * deviceOnlyMedia.js - what this phone holds that the cloud never will, and
 * the plain words for it (roadmap P0-1, audit finding A-10, founder decision
 * F-5 option a).
 *
 * WHY THIS EXISTS. Progress photos, scans and workout videos are never synced:
 * the photo files and `workout_clips` are device-only by design, and the scan
 * rows are not in the sync registry (progressPhotoMetaNoSync.guard.test.js,
 * clips.neverSynced.guard.test.js). Sign-out, account deletion, consent
 * withdrawal and an account switch all run wipeAllUserData, which deletes them
 * (steps clip_files, photo_files, snapshots). The sign-out confirmation still
 * said "Your data is safe in the cloud", so a lifter who signed out lost the
 * whole physique record after being told the opposite.
 *
 * The wipe is a deliberate privacy control and is not touched here. What this
 * module produces is the TRUTH every destructive confirmation must tell: how
 * many of each kind exist for this account on this phone, and the sentence
 * that says so. Every sign-out, delete-account, consent-withdrawal and
 * account-switch confirmation reads countDeviceOnlyMedia and the copy builders
 * below; none of them counts on its own (deviceOnlyMedia.entryPoints.guard).
 *
 * What is counted is exactly what the wipe deletes and the lifter can see:
 *   - photos: `<ms>.jpg` files in this account's photo folder
 *     (progress_photos/users/<id>/), the folder wipeProgressPhotoDirectoryForUser
 *     removes. Scan pose photos live there too and appear in the same gallery,
 *     so they count as photos as the gallery shows them.
 *   - scans: scan sessions the lifter can see, the visibleCompletedScans rule
 *     (not a draft, all poses taken). Drafts are deleted too but were never
 *     shown as a scan.
 *   - videos: this account's `workout_clips` rows.
 *   - avatars: this account's profile picture files (`<id>_<ms>.jpg` in
 *     profile_avatars/), which wipeProfileAvatarsForUser removes. It is never
 *     sent anywhere, so it exists only on this phone. (A Community profile
 *     photo is picked separately and lives on the server, community/photo.js.)
 *
 * FAIL CLOSED. A read that throws tells us nothing, so it is never reported as
 * "none": the result carries `unknown: true` and the copy says what MAY be on
 * the phone instead of claiming the cloud holds everything.
 */
import * as FileSystem from 'expo-file-system/legacy';
import { db } from './database';
import { photoDir, timestampFromName } from './progressPhotos';
import { profileAvatarDir, isProfileAvatarUriForUser } from './profileAvatar';
import { logError } from './errorLog';

// "no such table" on an older schema means the table holds nothing.
function isMissingTableError(e) {
  return /no such table/i.test(e?.message ?? '');
}

/**
 * This account's progress-photo files (`<ms>.jpg`), as `{ name, uri }`, oldest
 * first. Shared by the count and by the "Back up first" copy so the two can
 * never disagree about what a photo is. A read failure throws.
 */
export async function listDeviceOnlyPhotoFiles(userId) {
  if (!userId) return [];
  const dir = photoDir(userId);
  // Read the folder raw: listProgressPhotos would create it as a side effect.
  const info = await FileSystem.getInfoAsync(dir);
  if (!info?.exists) return [];
  const names = await FileSystem.readDirectoryAsync(dir);
  return (Array.isArray(names) ? names : [])
    .filter((name) => timestampFromName(name) != null)
    .sort((a, b) => timestampFromName(a) - timestampFromName(b))
    .map((name) => ({ name, uri: `${dir}${name}` }));
}

/**
 * This account's profile-picture files as `{ name, uri }`, the same files
 * wipeProfileAvatarsForUser deletes (owner match by isProfileAvatarUriForUser).
 * Shared by the count and by "Back up first". A read failure throws.
 */
export async function listDeviceOnlyAvatarFiles(userId) {
  if (!userId) return [];
  const dir = profileAvatarDir();
  const info = await FileSystem.getInfoAsync(dir);
  if (!info?.exists) return [];
  const names = await FileSystem.readDirectoryAsync(dir);
  return (Array.isArray(names) ? names : [])
    .filter((name) => isProfileAvatarUriForUser(userId, `${dir}${name}`))
    .map((name) => ({ name, uri: `${dir}${name}` }));
}

async function countPhotos(userId) {
  return (await listDeviceOnlyPhotoFiles(userId)).length;
}

async function countRows(sql, params) {
  try {
    const d = await db();
    const row = await d.getFirstAsync(sql, params);
    return Number(row?.n) || 0;
  } catch (e) {
    if (isMissingTableError(e)) return 0;
    throw e;
  }
}

const VIDEO_COUNT_SQL = 'SELECT COUNT(*) AS n FROM workout_clips WHERE user_id = ?';

/**
 * How many workout videos this account holds only on this phone. For the one
 * confirmation that deletes videos and nothing else (Clear workout history,
 * which runs deleteAllClipsForUser): it must not fail closed on a photo read
 * it does not depend on.
 *
 * @returns {Promise<{videos: number, unknown: boolean}>}
 */
export async function countDeviceOnlyVideos(userId) {
  if (!userId) return { videos: 0, unknown: false };
  try {
    return { videos: await countRows(VIDEO_COUNT_SQL, [userId]), unknown: false };
  } catch (e) {
    logError('deviceOnlyMedia.countVideos', e);
    return { videos: 0, unknown: true };
  }
}

/**
 * How many progress photos, scans, workout videos and profile pictures this
 * account holds only on this phone.
 *
 * @param {string} userId
 * @returns {Promise<{photos: number, scans: number, videos: number, avatars: number, unknown: boolean}>}
 *   `unknown` is true when any count could not be read; the counts that could
 *   not be read are 0 and must not be shown as figures.
 */
export async function countDeviceOnlyMedia(userId) {
  const out = { photos: 0, scans: 0, videos: 0, avatars: 0, unknown: false };
  if (!userId) return out;
  const reads = {
    photos: () => countPhotos(userId),
    scans: () => countRows(
      `SELECT COUNT(*) AS n FROM progress_scan_sessions
        WHERE user_id = ? AND status != 'draft' AND required_poses_complete = 1`,
      [userId],
    ),
    videos: () => countRows(VIDEO_COUNT_SQL, [userId]),
    avatars: async () => (await listDeviceOnlyAvatarFiles(userId)).length,
  };
  for (const kind of Object.keys(reads)) {
    try {
      // eslint-disable-next-line no-await-in-loop
      out[kind] = await reads[kind]();
    } catch (e) {
      out.unknown = true;
      logError('deviceOnlyMedia.count', e, { kind });
    }
  }
  return out;
}

/** True when the confirmation must warn: media exist, or we could not tell. */
export function hasDeviceOnlyMedia(counts) {
  if (!counts || counts.unknown) return true;
  return (counts.photos + counts.scans + counts.videos + (counts.avatars || 0)) > 0;
}

function plural(n, one, many) {
  return `${n} ${n === 1 ? one : many}`;
}

// "A", "A and B", "A, B and C" (no serial comma, as the F-5 wording).
function joinList(parts) {
  if (parts.length <= 1) return parts.join('');
  return `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`;
}

/** "14 progress photos, 3 scans, 2 workout videos and 1 profile picture"; a kind with none is left out. */
export function deviceOnlyMediaList(counts) {
  const parts = [];
  if (counts?.photos > 0) parts.push(plural(counts.photos, 'progress photo', 'progress photos'));
  if (counts?.scans > 0) parts.push(plural(counts.scans, 'scan', 'scans'));
  if (counts?.videos > 0) parts.push(plural(counts.videos, 'workout video', 'workout videos'));
  if (counts?.avatars > 0) parts.push(plural(counts.avatars, 'profile picture', 'profile pictures'));
  return joinList(parts);
}

const ACTION_VERB = {
  signOut: 'Signing out',
  deleteAccount: 'Deleting your account',
  withdrawConsent: 'Withdrawing consent',
};

/**
 * The warning for a confirmation on this lifter's own account (F-5 wording):
 * "Your 14 progress photos, 3 scans and 2 workout videos are only on this
 * phone. Signing out deletes them. Back them up first."
 *
 * @param {{photos:number, scans:number, videos:number, unknown:boolean}} counts
 * @param {'signOut'|'deleteAccount'|'withdrawConsent'} action
 * @returns {string|null} null when nothing device-only exists (and the read succeeded)
 */
export function deviceOnlyMediaWarning(counts, action) {
  if (!hasDeviceOnlyMedia(counts)) return null;
  const verb = ACTION_VERB[action] ?? ACTION_VERB.signOut;
  if (!counts || counts.unknown) {
    return `Any progress photos, scans, workout videos and profile pictures you have are only on this phone. ${verb} deletes them. Back them up first.`;
  }
  const total = counts.photos + counts.scans + counts.videos + (counts.avatars || 0);
  const one = total === 1;
  return `Your ${deviceOnlyMediaList(counts)} ${one ? 'is' : 'are'} only on this phone. ${verb} deletes ${one ? 'it' : 'them'}. Back ${one ? 'it' : 'them'} up first.`;
}

/**
 * What "Back up first" does when nothing is device-only (F-003, LOC-870). The
 * backup still writes the whole app data file (deviceOnlyMediaBackup.js), so
 * "export my data first" is true and offered on every delete and withdrawal.
 */
export const ACCOUNT_REMOVAL_BACKUP_NOTE = 'Back up first saves a copy of your data to a folder you choose, so you keep it.';

/**
 * The one consequence paragraph under Delete account and Withdraw consent
 * (both run the same wipe): the media warning when device-only files exist or
 * could not be counted, otherwise the standing backup note. Both flows read
 * this, so the two can never describe the loss differently.
 *
 * @param {{photos:number, scans:number, videos:number, unknown:boolean}} counts
 * @param {'deleteAccount'|'withdrawConsent'} action
 * @returns {string}
 */
export function accountRemovalNote(counts, action) {
  return deviceOnlyMediaWarning(counts, action) ?? ACCOUNT_REMOVAL_BACKUP_NOTE;
}

/**
 * The Account screen's Sign out row note. Its standing line ("Ends this
 * session after your local data is safe.") is only true when nothing
 * device-only exists; otherwise it says what sign-out deletes.
 *
 * @returns {string|null} null to keep the standing line
 */
export function signOutRowNote(counts) {
  if (!hasDeviceOnlyMedia(counts)) return null;
  if (!counts || counts.unknown) {
    return 'Ends this session and deletes any progress photos, scans, workout videos and profile pictures kept only on this phone.';
  }
  return `Ends this session and deletes the ${deviceOnlyMediaList(counts)} kept only on this phone.`;
}

/**
 * The sentence Clear workout history adds to its confirmation. Clearing the
 * history also deletes every workout video on the phone (clearWorkoutHistory
 * runs deleteAllClipsForUser); photos and scans are not touched, so only
 * videos are named.
 *
 * @param {{videos:number, unknown:boolean}} counts from countDeviceOnlyVideos
 * @returns {string|null} null when there are none and the read succeeded
 */
export function clearHistoryVideoNote(counts) {
  if (!counts || counts.unknown) {
    return 'Any workout videos kept only on this phone are deleted too.';
  }
  if (!(counts.videos > 0)) return null;
  const n = counts.videos;
  return `The ${plural(n, 'workout video', 'workout videos')} kept only on this phone ${n === 1 ? 'is' : 'are'} deleted too.`;
}

/**
 * The account-switch sentence. The person at the phone is signing in to a
 * DIFFERENT account, so the other account's figures are not shown and no
 * backup is offered here: handing one person's body photos to whoever signs
 * in next is a disclosure, not a backup. Only the kinds present are named.
 *
 * @returns {string|null}
 */
export function accountSwitchMediaWarning(counts) {
  if (!hasDeviceOnlyMedia(counts)) return null;
  const unknown = !counts || counts.unknown;
  const kinds = [];
  if (unknown || counts.photos > 0) kinds.push('progress photos');
  if (unknown || counts.scans > 0) kinds.push('scans');
  if (unknown || counts.videos > 0) kinds.push('workout videos');
  if (unknown || counts.avatars > 0) kinds.push('profile pictures');
  const lead = unknown
    ? `Any ${joinList(kinds)} the other account has are`
    : `The other account's ${joinList(kinds)} are`;
  return `${lead} only on this phone and were never in the cloud. Switching deletes them. To keep them, keep this device's data, sign in to that account and back them up first.`;
}
