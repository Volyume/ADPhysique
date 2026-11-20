/**
 * deviceOnlyMediaBackup.js - "Back up first" before sign-out or deletion
 * (roadmap P0-1, founder decision F-5 option a).
 *
 * The lifter picks a folder (the system Files picker: on Android any folder
 * the storage picker offers, on iOS a Files location). Into a new
 * "Volyume backup <date time>" folder there we write:
 *   - Progress photos/  every `<ms>.jpg` the photo gallery holds for this
 *                       account (scan pose photos included);
 *   - Workout videos/   every clip file of this account;
 *   - Profile picture/  this account's profile picture (device-only: the
 *                       cloud holds only the preset key);
 *   - Volyume app data.json  the same backup "Back up app data (JSON)" makes
 *                       (dataBackup.buildBackupJson), which carries the scan
 *                       records and photo details the cloud never holds.
 *
 * DATA MOVEMENT (Article 9, EU residency). Nothing is uploaded by the app.
 * The files go only to the folder the lifter chose; if that folder belongs to
 * a cloud provider, that is the lifter's own choice, exactly as with the
 * existing JSON export. No plaintext copy is left in the app cache: the JSON
 * is written straight into the chosen folder.
 *
 * NO NEW PACKAGE. Uses the `expo-file-system` (~19) already in package.json:
 * Directory.pickDirectoryAsync (Android Storage Access Framework, iOS
 * document picker). A picked Android folder is a `content://` tree that the
 * native copy cannot write into, so on that path each file is read and
 * written whole; a `file://` folder (iOS) uses the native copy. Every copied
 * photo and video is checked (it exists and its size matches the source), and
 * the app data file is checked to exist and be non-empty, before the backup
 * reports success. Anything short of that is reported as a failure, so the
 * caller never goes on to delete after a backup it cannot prove. A photo or
 * video that has vanished since the count is reported as missing: there is
 * nothing left of it for the wipe to delete.
 */
import { listDeviceOnlyPhotoFiles, listDeviceOnlyAvatarFiles } from './deviceOnlyMedia';
import { logError, logInfo } from './errorLog';

const PHOTOS_FOLDER = 'Progress photos';
const VIDEOS_FOLDER = 'Workout videos';
const AVATARS_FOLDER = 'Profile picture';
const APP_DATA_FILE = 'Volyume app data.json';

function pad(n) {
  return String(n).padStart(2, '0');
}

/** "Volyume backup 2026-11-16 14-05-09" (local time; no characters a file
 *  system refuses). */
export function backupFolderName(nowMs = Date.now()) {
  const t = new Date(nowMs);
  return `Volyume backup ${t.getFullYear()}-${pad(t.getMonth() + 1)}-${pad(t.getDate())} `
    + `${pad(t.getHours())}-${pad(t.getMinutes())}-${pad(t.getSeconds())}`;
}

function fileNameOf(uri) {
  const clean = String(uri ?? '').split('?')[0];
  return clean.slice(clean.lastIndexOf('/') + 1);
}

function videoMime(name) {
  return /\.mov$/i.test(name) ? 'video/quicktime' : 'video/mp4';
}

function isCancel(e) {
  return /cancel/i.test(`${e?.code ?? ''} ${e?.message ?? ''}`);
}

function isContentFolder(dir) {
  return String(dir?.uri ?? '').startsWith('content:');
}

// Copy one file into `dir` and prove it landed whole.
async function copyInto(fsApi, dir, srcUri, name, mime) {
  const { File } = fsApi;
  const src = new File(srcUri);
  if (!src.exists) return 'missing';
  const expected = src.size;
  let dest;
  if (isContentFolder(dir)) {
    dest = dir.createFile(name, mime);
    dest.write(await src.bytes());
  } else {
    src.copy(dir);
    dest = new File(dir, name);
  }
  if (!dest.exists || dest.size !== expected) {
    throw new Error('backup copy could not be verified');
  }
  return 'saved';
}

/**
 * Save this account's device-only photos, videos and app data to a folder the
 * lifter picks.
 *
 * @param {string} userId
 * @param {{ nowMs?: number, fsApi?: object, buildAppData?: (uid: string) => Promise<string>,
 *           listVideos?: (uid: string) => Promise<string[]>,
 *           listAvatars?: (uid: string) => Promise<{name: string, uri: string}[]> }} [opts] seams for tests
 * @returns {Promise<
 *   {ok: true, photos: number, videos: number, avatars: number, missing: number}
 *   | {ok: false, reason: 'cancelled'|'unavailable'|'failed', photos?: number, videos?: number, avatars?: number}
 * >}
 */
export async function backUpDeviceOnlyMedia(userId, opts = {}) {
  if (!userId) return { ok: false, reason: 'failed', photos: 0, videos: 0 };
  let fsApi = opts.fsApi;
  try {
    // eslint-disable-next-line global-require
    if (!fsApi) fsApi = require('expo-file-system');
  } catch (e) {
    logError('deviceOnlyMediaBackup.module', e);
    return { ok: false, reason: 'unavailable' };
  }
  if (typeof fsApi?.Directory?.pickDirectoryAsync !== 'function') {
    return { ok: false, reason: 'unavailable' };
  }

  let picked;
  try {
    picked = await fsApi.Directory.pickDirectoryAsync();
  } catch (e) {
    if (isCancel(e)) return { ok: false, reason: 'cancelled' };
    logError('deviceOnlyMediaBackup.pick', e);
    return { ok: false, reason: 'unavailable' };
  }
  if (!picked) return { ok: false, reason: 'cancelled' };

  let photos = 0;
  let videos = 0;
  let avatars = 0;
  let missing = 0;
  try {
    const listVideos = opts.listVideos
      // eslint-disable-next-line global-require
      ?? ((uid) => require('./clips/store').listClipFilesForUser(uid));
    const buildAppData = opts.buildAppData
      // eslint-disable-next-line global-require
      ?? ((uid) => require('./dataBackup').buildBackupJson(uid));

    const photoFiles = await listDeviceOnlyPhotoFiles(userId);
    const avatarFiles = await (opts.listAvatars ?? listDeviceOnlyAvatarFiles)(userId);
    const videoUris = await listVideos(userId);
    const root = picked.createDirectory(backupFolderName(opts.nowMs));

    if (photoFiles.length > 0) {
      const dir = root.createDirectory(PHOTOS_FOLDER);
      for (const p of photoFiles) {
        // eslint-disable-next-line no-await-in-loop
        const r = await copyInto(fsApi, dir, p.uri, p.name, 'image/jpeg');
        if (r === 'saved') photos += 1; else missing += 1;
      }
    }
    if (videoUris.length > 0) {
      const dir = root.createDirectory(VIDEOS_FOLDER);
      for (const uri of videoUris) {
        const name = fileNameOf(uri);
        // eslint-disable-next-line no-await-in-loop
        const r = await copyInto(fsApi, dir, uri, name, videoMime(name));
        if (r === 'saved') videos += 1; else missing += 1;
      }
    }

    if (avatarFiles.length > 0) {
      const dir = root.createDirectory(AVATARS_FOLDER);
      for (const a of avatarFiles) {
        // eslint-disable-next-line no-await-in-loop
        const r = await copyInto(fsApi, dir, a.uri, a.name, 'image/jpeg');
        if (r === 'saved') avatars += 1; else missing += 1;
      }
    }

    const json = await buildAppData(userId);
    const appData = root.createFile(APP_DATA_FILE, 'application/json');
    appData.write(json);
    if (!appData.exists || !(appData.size > 0)) {
      throw new Error('app data backup could not be verified');
    }
  } catch (e) {
    logError('deviceOnlyMediaBackup.copy', e, { photos, videos, avatars });
    return { ok: false, reason: 'failed', photos, videos, avatars };
  }
  logInfo('deviceOnlyMediaBackup.ok', `saved ${photos} photos, ${videos} videos, ${avatars} profile pictures (${missing} missing)`);
  return { ok: true, photos, videos, avatars, missing };
}
