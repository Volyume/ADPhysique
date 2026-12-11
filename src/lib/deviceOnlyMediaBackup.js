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
 *
 * ONE BACKUP, DATA AND MEDIA TOGETHER (F-056, owner card e8cd6940 p1). This is
 * what the Settings "Back up" action now runs (dataBackup.exportBackup), and
 * `restoreDeviceOnlyMedia` below is the media half of its matching restore.
 *   - Photos go into the backup DECRYPTED (the lifter's own export to a place
 *     they chose, like the data file); the progress photo producer
 *     (progressPhotos.plainTempCopyForStored) hands over the plain copy, and
 *     the photo key is never in the folder. On restore each photo is
 *     encrypted again as it is written (importProgressPhotoBytes).
 *   - `Volyume media index.json` lists the photos (name, size) and carries the
 *     lifter's clip rows (`workout_clips` is not a backup table, see
 *     database.js, so its rows travel here beside the files).
 *   - Scan scores are in the data file (progress_scan_* tables); a restore
 *     puts the photos back FIRST so those rows are not dropped for a missing
 *     file (dataBackup.verifyTableFileReferences).
 *   - A restore never overwrites media already on the phone: a photo or clip
 *     that is already there is kept and counted as `kept`.
 */
import { listDeviceOnlyPhotoFiles, listDeviceOnlyAvatarFiles } from './deviceOnlyMedia';
import { logError, logInfo } from './errorLog';

const PHOTOS_FOLDER = 'Progress photos';
const VIDEOS_FOLDER = 'Workout videos';
const AVATARS_FOLDER = 'Profile picture';
const APP_DATA_FILE = 'Volyume app data.json';
export const MEDIA_INDEX_FILE = 'Volyume media index.json';
const MEDIA_INDEX_FORMAT = 'volyume-media-index';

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
 * @param {{ nowMs?: number, fsApi?: object,
 *           buildAppData?: (uid: string, media: {photos: number, videos: number, stamp: string}) => Promise<string>,
 *           listVideos?: (uid: string) => Promise<string[]>,
 *           listClipRows?: (uid: string) => Promise<object[]>,
 *           readablePhotoUri?: (uid: string, storedUri: string) => Promise<string>,
 *           isEncrypted?: (uri: string) => Promise<boolean>,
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
    const listClipRows = opts.listClipRows
      // eslint-disable-next-line global-require
      ?? ((uid) => require('./clips/store').listClipRowsForUser(uid));
    const stillEncrypted = opts.isEncrypted
      // eslint-disable-next-line global-require
      ?? ((uri) => require('./photoCrypto').isEncryptedFile(uri));
    const readablePhotoUri = opts.readablePhotoUri
      // eslint-disable-next-line global-require
      ?? ((uid, storedUri) => require('./progressPhotos').plainTempCopyForStored(uid, storedUri));
    const discardReadable = opts.discardReadable
      // eslint-disable-next-line global-require
      ?? ((uri) => require('./progressPhotos').discardTempCopy(uri));

    const photoFiles = await listDeviceOnlyPhotoFiles(userId);
    const avatarFiles = await (opts.listAvatars ?? listDeviceOnlyAvatarFiles)(userId);
    const videoUris = await listVideos(userId);
    const clipRows = await listClipRows(userId);
    const photoIndex = [];
    const savedVideoFiles = new Set();
    const root = picked.createDirectory(backupFolderName(opts.nowMs));

    if (photoFiles.length > 0) {
      const dir = root.createDirectory(PHOTOS_FOLDER);
      for (const p of photoFiles) {
        // The stored file is encrypted; the backup carries the plain photo.
        // eslint-disable-next-line no-await-in-loop
        const readable = await readablePhotoUri(userId, p.uri);
        // A photo that could not be decrypted must fail the backup: the folder
        // would otherwise hold an unreadable file the lifter believes is a photo.
        // eslint-disable-next-line no-await-in-loop
        if (await stillEncrypted(readable)) throw new Error('a photo could not be decrypted for the backup');
        // eslint-disable-next-line no-await-in-loop
        const r = await copyInto(fsApi, dir, readable, p.name, 'image/jpeg');
        let size = 0;
        if (r === 'saved') size = new fsApi.File(readable).size;
        // The private plain copy lives only as long as the copy above.
        // eslint-disable-next-line no-await-in-loop
        await discardReadable(readable);
        if (r === 'saved') {
          photos += 1;
          photoIndex.push({ name: p.name, size });
        } else missing += 1;
      }
    }
    if (videoUris.length > 0) {
      const dir = root.createDirectory(VIDEOS_FOLDER);
      for (const uri of videoUris) {
        const name = fileNameOf(uri);
        // eslint-disable-next-line no-await-in-loop
        const r = await copyInto(fsApi, dir, uri, name, videoMime(name));
        if (r === 'saved') { videos += 1; savedVideoFiles.add(name); } else missing += 1;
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

    // The media index: what was copied, so a restore can prove it got it all
    // back, plus the clip rows whose files were saved.
    const stamp = new Date(opts.nowMs ?? Date.now()).toISOString();
    const index = root.createFile(MEDIA_INDEX_FILE, 'application/json');
    index.write(JSON.stringify({
      format: MEDIA_INDEX_FORMAT,
      version: 1,
      exportedAt: stamp,
      ownerUserId: userId,
      photos: photoIndex,
      clips: (Array.isArray(clipRows) ? clipRows : []).filter((c) => savedVideoFiles.has(c.file)),
    }));
    if (!index.exists || !(index.size > 0)) throw new Error('media index could not be verified');

    // `stamp` ties this data file to this folder's index on restore.
    const json = await buildAppData(userId, { photos, videos, stamp });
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

// ── Restore: the media half of "one backup, data and media together" ────────

function entryName(entry) {
  if (typeof entry?.name === 'string' && entry.name) return entry.name;
  return fileNameOf(String(entry?.uri ?? '').replace(/\/+$/, ''));
}

function isDirectoryEntry(entry) {
  return typeof entry?.list === 'function';
}

function listEntries(dir) {
  try {
    const out = dir.list();
    return Array.isArray(out) ? out : [];
  } catch (_) {
    return [];
  }
}

function childNamed(dir, name) {
  return listEntries(dir).find((e) => entryName(e) === name) ?? null;
}

async function readJsonFile(file) {
  try {
    return JSON.parse(new TextDecoder().decode(await file.bytes()));
  } catch (_) {
    return null;
  }
}

// The backup folder can be picked directly, or its parent can: look in the
// picked folder first, then one level down, for the media index whose stamp
// matches the data file being restored.
async function findBackupRoot(picked, expectedStamp) {
  const candidates = [picked, ...listEntries(picked).filter(isDirectoryEntry)];
  for (const dir of candidates) {
    const indexFile = childNamed(dir, MEDIA_INDEX_FILE);
    if (indexFile && !isDirectoryEntry(indexFile)) {
      // eslint-disable-next-line no-await-in-loop
      const index = await readJsonFile(indexFile);
      if (index?.format === MEDIA_INDEX_FORMAT && (!expectedStamp || index.exportedAt === expectedStamp)) {
        return { root: dir, index };
      }
    }
  }
  return null;
}

/**
 * Bring the photos and clips of a combined backup back onto this phone
 * (F-056). Photos are re-encrypted as they are written; nothing already on the
 * phone is overwritten (counted as `kept`). Run BEFORE the data restore so the
 * scan rows that name these photos are not dropped for a missing file.
 *
 * @param {string} userId
 * @param {{ expectedStamp?: string, fsApi?: object, legacyFs?: object,
 *           importPhoto?: Function, toBase64?: Function, clipStore?: object }} [opts] seams for tests
 * @returns {Promise<
 *   {ok: true, photos: {added: number, kept: number, failed: number},
 *    videos: {added: number, kept: number, failed: number}}
 *   | {ok: false, reason: 'cancelled'|'unavailable'|'notfound'|'failed'}
 * >}
 */
export async function restoreDeviceOnlyMedia(userId, opts = {}) {
  if (!userId) return { ok: false, reason: 'failed' };
  let fsApi = opts.fsApi;
  try {
    // eslint-disable-next-line global-require
    if (!fsApi) fsApi = require('expo-file-system');
  } catch (e) {
    logError('deviceOnlyMediaBackup.restoreModule', e);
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
    logError('deviceOnlyMediaBackup.restorePick', e);
    return { ok: false, reason: 'unavailable' };
  }
  if (!picked) return { ok: false, reason: 'cancelled' };

  const photos = { added: 0, kept: 0, failed: 0 };
  const videos = { added: 0, kept: 0, failed: 0 };
  try {
    /* eslint-disable global-require */
    const legacyFs = opts.legacyFs ?? require('expo-file-system/legacy');
    const photoApi = require('./progressPhotos');
    const importPhoto = opts.importPhoto ?? photoApi.importProgressPhotoBytes;
    const toBase64 = opts.toBase64 ?? photoApi.bytesToBase64;
    const clipStore = opts.clipStore ?? require('./clips/store');
    const { timestampFromName } = photoApi;
    /* eslint-enable global-require */

    const found = await findBackupRoot(picked, opts.expectedStamp);
    if (!found) return { ok: false, reason: 'notfound' };
    const { root, index } = found;
    if (index.ownerUserId !== userId) return { ok: false, reason: 'notfound' };

    const photosDir = childNamed(root, PHOTOS_FOLDER);
    for (const entry of Array.isArray(index.photos) ? index.photos : []) {
      const name = entry?.name;
      const file = photosDir && isDirectoryEntry(photosDir) ? childNamed(photosDir, name) : null;
      if (typeof name !== 'string' || timestampFromName(name) == null || !file) { photos.failed += 1; continue; }
      try {
        // eslint-disable-next-line no-await-in-loop
        const bytes = await file.bytes();
        if (Number.isInteger(entry.size) && bytes.length !== entry.size) { photos.failed += 1; continue; }
        // eslint-disable-next-line no-await-in-loop
        const r = await importPhoto(userId, name, toBase64(bytes));
        if (r === 'added') photos.added += 1; else if (r === 'kept') photos.kept += 1; else photos.failed += 1;
      } catch (e) {
        logError('deviceOnlyMediaBackup.restorePhoto', e, { name });
        photos.failed += 1;
      }
    }

    const videosDir = childNamed(root, VIDEOS_FOLDER);
    const content = isContentFolder(picked);
    for (const entry of Array.isArray(index.clips) ? index.clips : []) {
      const dest = clipStore.clipDestinationFor(entry?.file);
      if (!dest) { videos.failed += 1; continue; }
      try {
        // eslint-disable-next-line no-await-in-loop
        if (await clipStore.clipRowExists(userId, entry.id)) { videos.kept += 1; continue; }
        // eslint-disable-next-line no-await-in-loop
        const placed = await legacyFs.getInfoAsync(dest);
        if (!placed?.exists) {
          const src = videosDir && isDirectoryEntry(videosDir) ? childNamed(videosDir, entry.file) : null;
          if (!src) { videos.failed += 1; continue; }
          // eslint-disable-next-line no-await-in-loop
          await clipStore.ensureClipsDirectory();
          const target = new fsApi.File(dest);
          const expected = src.size;
          if (content) {
            // eslint-disable-next-line no-await-in-loop
            target.write(await src.bytes());
          } else {
            src.copy(target);
          }
          if (!target.exists || target.size !== expected) {
            // eslint-disable-next-line no-await-in-loop
            await legacyFs.deleteAsync(dest, { idempotent: true }).catch(() => {});
            videos.failed += 1;
            continue;
          }
        }
        // eslint-disable-next-line no-await-in-loop
        if (await clipStore.insertRestoredClip(userId, entry)) videos.added += 1; else videos.failed += 1;
      } catch (e) {
        logError('deviceOnlyMediaBackup.restoreClip', e, { clipId: entry?.id });
        videos.failed += 1;
      }
    }
  } catch (e) {
    logError('deviceOnlyMediaBackup.restore', e, { photos, videos });
    return { ok: false, reason: 'failed' };
  }
  logInfo('deviceOnlyMediaBackup.restoreOk', `restored photos ${photos.added} added ${photos.kept} kept ${photos.failed} failed; videos ${videos.added} added ${videos.kept} kept ${videos.failed} failed`);
  return { ok: true, photos, videos };
}
