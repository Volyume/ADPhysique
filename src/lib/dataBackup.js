// Local backup safety valve.
//
// Cloud sync covers the per-table push/pull, but a full local export is still
// the cleanest way for a user to move everything at once or recover from a
// critical bug. exportBackup() writes the entire local database plus all
// Volyume preferences into one JSON file, together with the progress photos,
// scan scores and workout videos, into a folder the person picks (F-056, see
// exportBackup below). importBackup() reads the data file back, asks for the
// media folder when the backup has one, and fully restores the app state.

import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system/legacy';
import * as DocumentPicker from 'expo-document-picker';

import { BACKUP_TABLES, dumpAllTables, restoreAllTables } from './database';
import { photoDir } from './progressPhotos';
import { isProfileAvatarUriForUser } from './profileAvatar';
import { logInfo } from './errorLog';

const BACKUP_FORMAT = 'volyume-backup';
export const BACKUP_FORMAT_VERSION = 3;
export const MAX_BACKUP_BYTES = 25 * 1024 * 1024;
export const MAX_BACKUP_ROWS = 250000;
const MAX_ROWS_PER_TABLE = 100000;
const MAX_PREF_VALUE_CHARS = 1024 * 1024;
const MAX_PREF_TOTAL_CHARS = 5 * 1024 * 1024;
const MAX_PREF_KEYS = 4096;
const MAX_ROW_COLUMNS = 256;
const MAX_ROW_VALUE_CHARS = 1024 * 1024;
const FORBIDDEN_OBJECT_KEYS = new Set(['__proto__', 'prototype', 'constructor']);

// Every Volyume preference key is namespaced "@volyume_". The crash log is
// transient diagnostics and is deliberately excluded from backups.
const PREF_PREFIX = '@volyume_';
const PREF_EXCLUDE = new Set(['@volyume_crash_log']);
// Entitlement / trial / payment state is authoritative from the cloud ONLY.
// It must never travel in a backup or be written by a restore: a crafted backup
// could otherwise flip the local tier to 'pro' and unlock Pro UI before cloud
// reconciliation (audit F-002). Matched against the @volyume_ key name.
const SENSITIVE_PREF = /(tier|trial|paid|entitle|subscrip|purchase|billing|verified_at|last_supabase_user_id|auth|token|deletion|consent|sync)/i;
function isRestorablePref(k) {
  return k.startsWith(PREF_PREFIX) && !PREF_EXCLUDE.has(k) && !SENSITIVE_PREF.test(k);
}

function isProfilePrefForUser(key, userId) {
  return key === `${PROFILE_PREF_PREFIX}${userId}`;
}

async function dumpPrefs(userId) {
  const allKeys = await AsyncStorage.getAllKeys();
  const keys = allKeys.filter((key) => isRestorablePref(key)
    && (!key.startsWith(PROFILE_PREF_PREFIX) || isProfilePrefForUser(key, userId)));
  const pairs = await AsyncStorage.multiGet(keys);
  const prefs = {};
  for (const [k, v] of pairs) prefs[k] = v;
  return prefs;
}

function restorablePrefEntries(prefs, userId) {
  if (!prefs || typeof prefs !== 'object') return [];
  const entries = Object.entries(prefs)
    .filter(([k]) => isRestorablePref(k)
      && (!k.startsWith(PROFILE_PREF_PREFIX) || isProfilePrefForUser(k, userId)))
    .map(([k, v]) => [k, v == null ? '' : String(v)]);
  return entries;
}

async function preparePreferenceRestore(prefs, userId) {
  const entries = restorablePrefEntries(prefs, userId);
  const keys = entries.map(([key]) => key);
  const before = keys.length ? await AsyncStorage.multiGet(keys) : [];
  let applied = false;

  return {
    async apply() {
      if (!entries.length) return;
      try {
        await AsyncStorage.multiSet(entries);
        const readBack = await AsyncStorage.multiGet(keys);
        if (readBack.length !== entries.length
          || readBack.some(([key, value], index) => key !== entries[index][0] || value !== entries[index][1])) {
          throw new Error('preference restore write did not persist');
        }
        applied = true;
      } catch (error) {
        await this.rollback();
        throw error;
      }
    },
    async rollback() {
      if (!entries.length) return;
      const restore = before.filter(([, value]) => value != null);
      const remove = before.filter(([, value]) => value == null).map(([key]) => key);
      if (restore.length) await AsyncStorage.multiSet(restore);
      if (remove.length) await AsyncStorage.multiRemove(remove);
      const readBack = await AsyncStorage.multiGet(keys);
      const restored = readBack.length === before.length
        && readBack.every(([key, value], index) => key === before[index][0] && value === before[index][1]);
      if (!restored) throw new Error('preference rollback could not be verified');
      applied = false;
    },
    get applied() { return applied; },
  };
}

function utf8ByteLength(value) {
  let bytes = 0;
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code < 0x80) bytes += 1;
    else if (code < 0x800) bytes += 2;
    else if (code >= 0xD800 && code <= 0xDBFF && i + 1 < value.length
      && value.charCodeAt(i + 1) >= 0xDC00 && value.charCodeAt(i + 1) <= 0xDFFF) {
      bytes += 4;
      i += 1;
    } else bytes += 3;
    if (bytes > MAX_BACKUP_BYTES) return bytes;
  }
  return bytes;
}

// ─── Local-file integrity on restore (T-17) ─────────────────────────────────
//
// A backup is JSON. It carries SQLite rows and preferences, never the private
// image files: progress photos and profile pictures live in the app's own
// document directory and deliberately never travel (progressPhotos.js header,
// device-local by design). A backup restored onto a clean install therefore
// lands rows whose file references point at nothing.
//
// PRODUCT LAW: a restore must never create a reference to a file that does not
// exist. No dead image URI, no broken thumbnail, no tap-to-open of a missing
// file. So every persisted file reference this restore can write is checked
// against the real filesystem BEFORE the write. A reference that resolves is
// kept exactly as it was. One that does not is either cleared (where the rest
// of the row stands on its own) or its row is left out (where the row exists
// only to point at that file). Nothing here creates a placeholder file, and
// nothing tells the user an image came back: an image file that was not in the
// backup is simply not on the device, which is the documented outcome.
//
// The restore-time verdict per reference, and why:
//  - progress_scan_assets.uri / .photo_name  ROW NOT RESTORED when the file is
//    absent. Both columns are NOT NULL and the row exists only to point at one
//    photo; every consumer of an asset row renders it (a photo in the
//    timeline, a compare cell in ProgressScanCompare), so there is no image-free remainder worth keeping.
//    Its per-photo quality numbers are already summarised into the session's
//    signals_json.
//  - progress_photo_meta.name  ROW NOT RESTORED when the file is absent. The
//    filename IS the key, and takenAt/pose/the weigh-in snapshot/the note all
//    describe that one image. Every consumer looks the row up by a name it has
//    just read off the filesystem (getPhotoMetaMap over listProgressPhotos), so
//    a row for a missing file is a reference to a file that does not exist and
//    unreachable data at the same time.
//  - custom_foods.photo_url  CLEARED when it names a local file that is absent.
//    The column is nullable and the food row (name, serving, macros) is
//    complete without it, so the food is kept and only the dead reference goes.
//    Remote values are left alone: they are not files on this device.
//  - '@volyume_user_profile_*' avatarUri (a preference blob, same restore path)
//    CLEARED when the local file is absent. ProfileAvatarMark falls back to the
//    chosen Volyume avatar or the initial, so no broken image is shown.
//  - progress_scan_sessions  RESTORED UNCHANGED. The row holds no file
//    reference at all: captured-at, consent version, the estimates, quality,
//    trend and signals are numbers that stand on their own, and every
//    production read of a session already runs without assets (rowToScan
//    builds the whole view model from columns; listProgressScans,
//    getProgressScanCoachSummary and getPreviousAnalysedProgressScans never
//    join assets). The UI guards its photo strip on `scan.assets.length > 0`
//    and shows "Not taken" for an absent pose, so the numeric scan history the
//    backup deliberately preserves survives with no image affordance behind it.

// Profile blobs are the one preference that carries a local file path
// (avatarUri, written by saveLocalProfile in the store).
const PROFILE_PREF_PREFIX = '@volyume_user_profile_';

// Existence probe with a per-restore cache (one backup can reference the same
// file from several rows). A probe that throws counts as ABSENT: unreadable and
// missing look identical to every consumer, so this fails closed.
function makeFileProbe() {
  const cache = new Map();
  return async function fileExists(uri) {
    if (typeof uri !== 'string' || !uri) return false;
    if (cache.has(uri)) return cache.get(uri);
    let exists = false;
    try {
      const info = await FileSystem.getInfoAsync(uri);
      exists = info?.exists === true;
    } catch (_) {
      // Treated as absent on purpose, see above.
      exists = false;
    }
    cache.set(uri, exists);
    return exists;
  };
}

// Where a progress photo file lives for its owner. photoDir() falls back to the
// shared legacy directory for a null user id, which is exactly where a
// pre-per-user row's photo sits.
function photoPathFor(userId, name) {
  if (!userId || !/^\d+\.jpg$/.test(String(name || ''))) return null;
  return `${photoDir(userId ?? null)}${name}`;
}

// A composite key for the (owner, filename) pair. JSON rather than a
// delimiter: a filename cannot collide with another owner's through a
// separator that happens to appear in it, and the source file stays
// plain text (a raw NUL would make git treat this module as binary and
// stop showing its diff in review).
function photoKey(userId, name) {
  return JSON.stringify([userId ?? null, name ?? null]);
}

// Returns { tables, dropped } where `tables` is safe to write: no row in it
// references a file that is not on this device.
async function verifyTableFileReferences(tables, fileExists, currentUserId) {
  const out = { ...(tables || {}) };
  const dropped = {};

  const keptPhotos = new Set();
  if (Array.isArray(out.progress_scan_assets)) {
    const kept = [];
    for (const row of out.progress_scan_assets) {
      // Never trust an absolute URI carried by JSON, even when it happens to
      // exist. Rebuild the only allowed location from the authenticated owner
      // and a canonical Volyume filename; this closes path traversal and
      // arbitrary app-private file deletion through a later gallery action.
      const byName = photoPathFor(currentUserId, row?.photo_name);
      let resolved = null;
      // eslint-disable-next-line no-await-in-loop
      if (byName && await fileExists(byName)) resolved = byName;
      if (!resolved) continue;
      kept.push({ ...row, user_id: currentUserId, uri: resolved });
      keptPhotos.add(photoKey(currentUserId, row?.photo_name));
    }
    dropped.progress_scan_assets = out.progress_scan_assets.length - kept.length;
    out.progress_scan_assets = kept;
  }

  if (Array.isArray(out.progress_photo_meta)) {
    const kept = [];
    for (const row of out.progress_photo_meta) {
      const path = photoPathFor(currentUserId, row?.name);
      // A kept scan asset has already proved that same file exists.
      if (keptPhotos.has(photoKey(currentUserId, row?.name))) {
        kept.push(row);
        continue;
      }
      // eslint-disable-next-line no-await-in-loop
      if (path && await fileExists(path)) kept.push(row);
    }
    dropped.progress_photo_meta = out.progress_photo_meta.length - kept.length;
    out.progress_photo_meta = kept;
  }

  if (Array.isArray(out.custom_foods)) {
    let cleared = 0;
    const rows = [];
    for (const row of out.custom_foods) {
      if (typeof row?.photo_url === 'string' && /^https:\/\//i.test(row.photo_url)
        && row.photo_url.length <= 2048) {
        rows.push(row);
        continue;
      }
      if (row?.photo_url == null || row.photo_url === '') {
        rows.push(row);
        continue;
      }
      cleared += 1;
      rows.push({ ...row, photo_url: null });
    }
    dropped.custom_foods_photo_url = cleared;
    out.custom_foods = rows;
  }

  return { tables: out, dropped };
}

// The same law over the preference half of a backup: the profile blob's
// avatarUri is a path into the app's private avatar directory.
async function verifyPrefFileReferences(prefs, fileExists, currentUserId) {
  if (!prefs || typeof prefs !== 'object') return { prefs, cleared: 0 };
  const out = { ...prefs };
  let cleared = 0;
  for (const [key, value] of Object.entries(out)) {
    if (!isProfilePrefForUser(key, currentUserId) || typeof value !== 'string') continue;
    let profile = null;
    try { profile = JSON.parse(value); } catch (_) { continue; } // not a blob we can read; leave as-is
    if (!profile || typeof profile !== 'object' || Array.isArray(profile)) continue;
    if (!profile.avatarUri) continue;
    if (!isProfileAvatarUriForUser(currentUserId, profile.avatarUri)) {
      out[key] = JSON.stringify({ ...profile, avatarUri: null });
      cleared += 1;
      continue;
    }
    // eslint-disable-next-line no-await-in-loop
    if (await fileExists(profile.avatarUri)) continue;
    out[key] = JSON.stringify({ ...profile, avatarUri: null });
    cleared += 1;
  }
  return { prefs: out, cleared };
}

// Builds the backup object, writes it to a JSON file in the cache directory
// and opens the native share sheet. Returns { fileUri, bytes }.
export async function removeTemporaryBackupFile(fileUri) {
  await FileSystem.deleteAsync(fileUri, { idempotent: true });
  const residue = await FileSystem.getInfoAsync(fileUri);
  if (residue?.exists !== false) {
    throw new Error('Could not verify removal of the temporary plaintext backup.');
  }
  return true;
}

// The backup JSON itself, without writing or sharing it. exportBackup hands it
// to the share sheet; the "Back up first" copy before sign-out
// (deviceOnlyMediaBackup.js) writes it straight into the folder the lifter
// chose, so no plaintext copy is left in the app cache.
export async function buildBackupJson(userId, media = null) {
  if (!userId) throw new Error('Sign in before exporting a backup.');
  const { schemaVersion, tables } = await dumpAllTables(userId);
  const prefs = await dumpPrefs(userId);

  const payload = {
    format: BACKUP_FORMAT,
    formatVersion: BACKUP_FORMAT_VERSION,
    schemaVersion,
    exportedAt: new Date().toISOString(),
    app: 'Volyume',
    ownerUserId: userId,
    tableManifest: BACKUP_TABLES.map((name) => ({ name, rows: tables[name].length })),
    sqlite: tables,
    prefs,
  };
  // F-056: a backup made together with its photos and videos says so, and
  // names the media folder's index by its stamp, so the restore knows to ask
  // for the folder and can tell it is the right one. Counts only; no file
  // names, no paths.
  if (media && typeof media === 'object') {
    payload.media = {
      photos: Number(media.photos) || 0,
      videos: Number(media.videos) || 0,
      stamp: typeof media.stamp === 'string' ? media.stamp : null,
    };
  }

  return JSON.stringify(payload);
}

// ONE BACKUP, DATA AND MEDIA TOGETHER (F-056, owner card e8cd6940 p1, 11 Dec
// 2026). The Settings "Back up" action runs this. The lifter picks a folder; it
// receives "Volyume backup <date time>/" holding the data file (the same JSON
// as before, still read under the 25 MB cap on restore), the progress photos
// (decrypted: the lifter's own export, like the data file), the workout videos
// and a small index. Scan scores travel in the data file. Nothing is uploaded
// by the app, and no plaintext copy is left in the app cache. A backup that
// could not be proven complete throws, so nobody is told it worked.
export async function exportBackup(userId) {
  if (!userId) throw new Error('Sign in before exporting a backup.');
  // eslint-disable-next-line global-require
  const { backUpDeviceOnlyMedia } = require('./deviceOnlyMediaBackup');
  let bytes = 0;
  const result = await backUpDeviceOnlyMedia(userId, {
    buildAppData: async (uid, media) => {
      const json = await buildBackupJson(uid, media);
      bytes = utf8ByteLength(json);
      return json;
    },
  });
  if (!result.ok) {
    const failure = new Error(result.reason === 'cancelled'
      ? 'The backup was cancelled before anything was saved.'
      : 'The backup could not be completed.');
    // The screen tells a chosen cancel from a fault by this code, not by text.
    if (result.reason === 'cancelled') failure.code = 'cancelled';
    throw failure;
  }
  return {
    fileUri: null,
    bytes,
    temporaryFileRemoved: true,
    photos: result.photos,
    videos: result.videos,
    missing: result.missing,
  };
}

export function assertBackupShape(parsed, currentUserId) {
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)
    || !parsed.sqlite || typeof parsed.sqlite !== 'object' || Array.isArray(parsed.sqlite)) {
    throw new Error('That file is not a Volyume backup.');
  }
  if (parsed.formatVersion >= 2 && parsed.ownerUserId !== currentUserId) {
    throw new Error('That backup belongs to a different account.');
  }
  const allowedTables = new Set(BACKUP_TABLES);
  const tableNames = Object.keys(parsed.sqlite);
  if (tableNames.some((table) => !allowedTables.has(table))) {
    throw new Error('That backup has an unsupported table shape.');
  }
  if (tableNames.length !== BACKUP_TABLES.length
    || BACKUP_TABLES.some((table) => !Object.prototype.hasOwnProperty.call(parsed.sqlite, table))) {
    throw new Error('That backup is incomplete and cannot safely replace current data.');
  }
  if (!Array.isArray(parsed.tableManifest)
    || parsed.tableManifest.length !== BACKUP_TABLES.length) {
    throw new Error('That backup is missing its integrity manifest.');
  }
  for (let i = 0; i < BACKUP_TABLES.length; i += 1) {
    const expected = BACKUP_TABLES[i];
    const entry = parsed.tableManifest[i];
    if (entry?.name !== expected || !Number.isInteger(entry?.rows) || entry.rows < 0
      || entry.rows !== parsed.sqlite[expected]?.length) {
      throw new Error('That backup failed its integrity manifest check.');
    }
  }
  let totalRows = 0;
  for (const [table, rows] of Object.entries(parsed.sqlite)) {
    if (!allowedTables.has(table) || !Array.isArray(rows) || rows.length > MAX_ROWS_PER_TABLE) {
      throw new Error('That backup has an unsupported table shape.');
    }
    totalRows += rows.length;
    if (totalRows > MAX_BACKUP_ROWS) throw new Error('That backup contains too many records.');
    const ids = new Set();
    for (const row of rows) {
      if (!row || typeof row !== 'object' || Array.isArray(row) || row.user_id !== currentUserId) {
        throw new Error('That backup contains records for a different account.');
      }
      const columns = Object.entries(row);
      if (columns.length > MAX_ROW_COLUMNS) {
        throw new Error('That backup has an unsupported record shape.');
      }
      for (const [key, value] of columns) {
        if (!key || key.length > 128 || FORBIDDEN_OBJECT_KEYS.has(key)
          || (value !== null && !['string', 'number'].includes(typeof value))
          || (typeof value === 'number' && !Number.isFinite(value))
          || (typeof value === 'string' && value.length > MAX_ROW_VALUE_CHARS)) {
          throw new Error('That backup has an unsupported record shape.');
        }
      }
      if (Object.prototype.hasOwnProperty.call(row, 'id')) {
        if (typeof row.id !== 'string' || !row.id || ids.has(row.id)) {
          throw new Error('That backup contains duplicate or invalid record identifiers.');
        }
        ids.add(row.id);
      }
    }
  }
  if (parsed.prefs != null && (typeof parsed.prefs !== 'object' || Array.isArray(parsed.prefs))) {
    throw new Error('That backup has invalid preferences.');
  }
  let prefChars = 0;
  let prefCount = 0;
  for (const [key, value] of Object.entries(parsed.prefs || {})) {
    prefCount += 1;
    if (prefCount > MAX_PREF_KEYS || typeof key !== 'string' || FORBIDDEN_OBJECT_KEYS.has(key)
      || !isRestorablePref(key) || typeof value !== 'string' || value.length > MAX_PREF_VALUE_CHARS) {
      throw new Error('That backup has invalid preferences.');
    }
    if (key.startsWith(PROFILE_PREF_PREFIX) && !isProfilePrefForUser(key, currentUserId)) {
      throw new Error('That backup contains a profile for a different account.');
    }
    if (isProfilePrefForUser(key, currentUserId)) {
      let profile = null;
      try { profile = JSON.parse(value); } catch (_) {
        throw new Error('That backup contains a malformed profile.');
      }
      if (!profile || typeof profile !== 'object' || Array.isArray(profile)) {
        throw new Error('That backup contains a malformed profile.');
      }
    }
    prefChars += value.length;
    if (prefChars > MAX_PREF_TOTAL_CHARS) throw new Error('That backup contains too many preferences.');
  }
}

// Lets the user pick a .json backup, validates it, and restores everything.
// Returns { restored: true, counts } or { cancelled: true }.
export async function importBackup(currentUserId) {
  if (!currentUserId) throw new Error('Sign in before restoring a backup.');
  const picked = await DocumentPicker.getDocumentAsync({
    type: ['application/json', 'text/plain', '*/*'],
    copyToCacheDirectory: true,
  });

  // expo-document-picker v12 returns { canceled, assets: [...] }
  if (picked?.canceled || picked?.type === 'cancel') {
    return { cancelled: true };
  }
  const asset = picked?.assets?.[0];
  const uri = asset?.uri || picked?.uri;
  if (!uri) throw new Error('No file was selected.');
  const declaredSize = Number(asset?.size ?? picked?.size);
  if (Number.isFinite(declaredSize) && (declaredSize < 0 || declaredSize > MAX_BACKUP_BYTES)) {
    throw new Error('That backup is too large to restore safely.');
  }

  // DocumentPicker size is attacker-controlled metadata on some providers.
  // Probe the copied cache file itself before allocating the whole JSON string.
  let actualInfo = null;
  try { actualInfo = await FileSystem.getInfoAsync(uri, { size: true }); } catch (_) {
    throw new Error('Could not verify the selected backup size safely.');
  }
  const actualSize = Number(actualInfo?.size);
  if (Number.isFinite(actualSize) && actualSize > MAX_BACKUP_BYTES) {
    throw new Error('That backup is too large to restore safely.');
  }

  const raw = await FileSystem.readAsStringAsync(uri, {
    encoding: FileSystem.EncodingType.UTF8,
  });
  if (raw.length > MAX_BACKUP_BYTES || utf8ByteLength(raw) > MAX_BACKUP_BYTES) {
    throw new Error('That backup is too large to restore safely.');
  }

  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch (_) {
    throw new Error('That file is not a valid Volyume backup (not JSON).');
  }

  if (parsed?.format !== BACKUP_FORMAT || !parsed?.sqlite) {
    throw new Error('That file is not a Volyume backup.');
  }
  // formatVersion must be present AND in the supported range. Missing or
  // undefined fails the previous `>` check silently (undefined > 1 is
  // false), so v0 / pre-version backups would be applied to current tables
  // with potentially incompatible row shapes.
  const fv = parsed.formatVersion;
  if (typeof fv !== 'number' || fv < BACKUP_FORMAT_VERSION) {
    throw new Error(
      'This backup predates complete owner-bound exports. Export a fresh backup from the latest Volyume before restoring.',
    );
  }
  if (fv > BACKUP_FORMAT_VERSION) {
    throw new Error(
      'This backup was made by a newer version of Volyume. Update the app, then import again.',
    );
  }
  assertBackupShape(parsed, currentUserId);

  // F-056: a backup made with its photos and videos asks for its folder, and
  // puts the media back FIRST, so the scan rows that name those photos pass the
  // file check below instead of being dropped. Nothing is written before the
  // folder is chosen, and cancelling the folder cancels the whole restore.
  let media = null;
  if (parsed.media && ((Number(parsed.media.photos) || 0) > 0 || (Number(parsed.media.videos) || 0) > 0)) {
    // eslint-disable-next-line global-require
    const { restoreDeviceOnlyMedia } = require('./deviceOnlyMediaBackup');
    const restoredMedia = await restoreDeviceOnlyMedia(currentUserId, {
      expectedStamp: typeof parsed.media.stamp === 'string' ? parsed.media.stamp : undefined,
    });
    if (!restoredMedia.ok) {
      if (restoredMedia.reason === 'cancelled') return { cancelled: true };
      const wrongFolder = restoredMedia.reason === 'notfound';
      const failure = new Error(wrongFolder
        ? 'That folder is not the one this backup was saved with.'
        : 'The photos and videos in that backup could not be restored.');
      failure.code = wrongFolder ? 'wrong_folder' : 'media_failed';
      throw failure;
    }
    media = { photos: restoredMedia.photos, videos: restoredMedia.videos };
  }

  // T-17: nothing that names a missing file reaches the database or the
  // preferences. This runs BEFORE the write, not as a clean-up afterwards,
  // so there is no window in which a dead reference exists at all.
  const fileExists = makeFileProbe();
  const { tables: safeTables, dropped } = await verifyTableFileReferences(
    parsed.sqlite, fileExists, currentUserId,
  );
  const { prefs: safePrefs, cleared: avatarsCleared } = await verifyPrefFileReferences(
    parsed.prefs, fileExists, currentUserId,
  );

  // Preferences are staged and verified before SQLite's all-or-nothing
  // transaction. If the database transaction fails, preferences are restored
  // to their exact prior state; a preference write failure never starts the
  // destructive database phase at all.
  // eslint-disable-next-line global-require
  const { protectIncomingProfile, noteProfileWriteStarting } = require('./scoffScoreRaise');
  const profileKey = `${PROFILE_PREF_PREFIX}${currentUserId}`;
  // An older backup never takes away the Wellbeing check answer this phone holds.
  if (safePrefs?.[profileKey]) safePrefs[profileKey] = await protectIncomingProfile(currentUserId, safePrefs[profileKey]);
  const preferenceRestore = await preparePreferenceRestore(safePrefs, currentUserId);
  noteProfileWriteStarting();
  await preferenceRestore.apply();
  try {
    await restoreAllTables({ tables: safeTables }, currentUserId);
  } catch (error) {
    try { await preferenceRestore.rollback(); } catch (rollbackError) {
      logInfo('dataBackup.importBackup.rollbackFailed', 'restore rollback could not be verified', {
        message: rollbackError?.message ?? 'unknown',
      });
      throw new Error('Restore failed and the previous preferences could not be verified. Restart the app before continuing.');
    }
    throw error;
  }

  // The push cursors describe the rows just replaced. Left in place, a restored
  // row older than its cursor is never sent, and is lost at the next sign-out.
  try {
    // eslint-disable-next-line global-require
    await require('./sync/watermark').clearPushWatermarksForUser(currentUserId);
  } catch (e) {
    logInfo('dataBackup.importBackup.pushCursors', 'could not clear the push cursors', { message: e?.message });
  }

  // Counts report what was actually RESTORED, not what the file contained,
  // so nothing downstream can tell the user an image came back when it did
  // not. `dropped` states the difference plainly for the same reason.
  const counts = {};
  for (const [t, rows] of Object.entries(safeTables)) {
    counts[t] = Array.isArray(rows) ? rows.length : 0;
  }
  const missingFiles = { ...dropped, profile_avatar_uri: avatarsCleared };
  logInfo('dataBackup.importBackup.done', 'restore complete', { missingFiles });
  // `media` says what the media half did, including what was already on the
  // phone and so was kept, never overwritten (null for a data-only backup).
  return { restored: true, counts, missingFiles, exportedAt: parsed.exportedAt, media };
}
