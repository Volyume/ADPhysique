/**
 * Progress photos (gap #9) — DEVICE-LOCAL only.
 *
 * Physique tracking wants progress photos, but body images are sensitive
 * (special-category data + body-image ED-sensitivity). So they live ONLY in the
 * app's private document directory: never synced to Supabase, never uploaded,
 * never shared automatically, never gamified. A photo is a file named
 * `<epochMs>.jpg`; the timestamp is the only metadata, parsed back from the name
 * for display + ordering. The screen layers a calm-mode note on top.
 *
 * The pure half (filename <-> timestamp, the sort) is unit-tested; the
 * FileSystem wrappers are thin.
 *
 * Privacy hardening (safety-privacy-blueprint.md §6.2/§6.3, wave 5):
 *  - EXIF/GPS strip: every saved photo (camera capture via ProgressGhostCapture
 *    and library import, both of which funnel through `saveProgressPhoto`) is
 *    copied through `stripJpegExifBytes` instead of a byte-for-byte copy, so a
 *    picked photo's embedded GPS/maker EXIF never lands in the device-local
 *    store. Pure segment-level strip: lossless, no re-encode, no quality
 *    change (see the function's own header for the exact scope).
 *  - iOS backup exclusion: `ensurePhotoDir` best-effort marks the per-user
 *    photo directory excluded from iCloud/iTunes device backups via the
 *    native `progress-scan-image` module. Called on every directory
 *    creation AND every existing-install pass (list/save both call
 *    `ensurePhotoDir` first), which doubles as the "heal existing installs"
 *    requirement. Android has no equivalent attribute; `allowBackup=false`
 *    already covers Android app-wide, and the native module no-ops there.
 *
 * Encryption at rest (F-057, owner card e8cd6940 p1, 11 Dec 2026):
 *  - the file at `progress_photos/users/<id>/<ms>.jpg` holds an AES-256-GCM
 *    envelope (photoCrypto.js; native module `progress-scan-image`). The name
 *    does not change, so everything keyed on the name (the timestamp, counts,
 *    the wipes, photo meta, the backup lists, the scan assets' `photo_name`)
 *    works as before;
 *  - THIS module is the only place that writes or reads those files. Anything
 *    that needs to SEE a photo (an Image, the scan vision, a share card, the
 *    compare sheet) gets a `uri` from here that points at a plain "view copy"
 *    in the app CACHE (`<cache>/progress_photo_view/<account>/<ms>.jpg`),
 *    never the documents folder. The row also carries `storedUri`, the
 *    encrypted file. The view copies are swept at app start (App.js) and
 *    before the first one is made in a process, and removed with their photo.
 *    They stay for the life of the process because a mounted Image needs the
 *    file; deleting each one the moment it is used needs a screen change;
 *  - no plain file is ever written at the stored path when encryption works.
 *    A device whose native module cannot encrypt keeps today's behaviour (the
 *    plain file at the stored path, logged once) and is migrated later.
 */
import * as FileSystem from 'expo-file-system/legacy';
import { logError, logInfo } from './errorLog';
import * as photoCrypto from './photoCrypto';

const BASE_DIR = `${FileSystem.documentDirectory}progress_photos/`;
const LEGACY_OWNER_FILE = `${BASE_DIR}owner.txt`;
const CACHE_ROOT = FileSystem.cacheDirectory || '';
const LEGACY_VIEW_DIR_NAME = '.view';
const VIEW_ROOT = `${CACHE_ROOT}progress_photo_view/`;
const TEMP_ROOT = `${CACHE_ROOT}progress_photo_tmp/`;

// ── Pure-JS base64 <-> bytes (no Buffer in RN; house pattern from restSound.js) ──

const BASE64_TABLE = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

export function bytesToBase64(bytes) {
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let bin = '';
  const chunkSize = 0x2000; // avoid a call-stack blowup from String.fromCharCode(...bigArray)
  for (let i = 0; i < arr.length; i += chunkSize) {
    bin += String.fromCharCode.apply(null, arr.subarray(i, i + chunkSize));
  }
  if (typeof btoa === 'function') return btoa(bin);
  let out = '';
  for (let i = 0; i < bin.length; i += 3) {
    const a = bin.charCodeAt(i);
    const b = i + 1 < bin.length ? bin.charCodeAt(i + 1) : 0;
    const c = i + 2 < bin.length ? bin.charCodeAt(i + 2) : 0;
    const tri = (a << 16) | (b << 8) | c;
    out += BASE64_TABLE[(tri >> 18) & 63] + BASE64_TABLE[(tri >> 12) & 63]
      + (i + 1 < bin.length ? BASE64_TABLE[(tri >> 6) & 63] : '=')
      + (i + 2 < bin.length ? BASE64_TABLE[tri & 63] : '=');
  }
  return out;
}

export function base64ToBytes(base64) {
  const clean = String(base64 || '').replace(/[\r\n]/g, '');
  let bin;
  if (typeof atob === 'function') {
    bin = atob(clean);
  } else {
    const lookup = new Map();
    for (let i = 0; i < BASE64_TABLE.length; i++) lookup.set(BASE64_TABLE[i], i);
    let bits = 0;
    let value = 0;
    const chars = [];
    for (const ch of clean) {
      if (ch === '=') break;
      const v = lookup.get(ch);
      if (v === undefined) continue;
      value = (value << 6) | v;
      bits += 6;
      if (bits >= 8) {
        bits -= 8;
        chars.push((value >> bits) & 0xff);
      }
    }
    bin = String.fromCharCode(...chars);
  }
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

// ── EXIF/GPS strip (safety-privacy-blueprint.md §6.2) ───────────────────────
//
// A pure JPEG-segment-level strip: no dependency, no re-encode, no quality
// change. Walks the marker stream from SOI and drops APP1 (Exif — this is
// where GPS and MakerNote IFDs live per the Exif spec) and standalone COM
// (free-text comment) segments. Every other segment, including SOF/DHT/DQT
// and the entropy-coded scan data itself, is copied byte-for-byte, so the
// decoded image is pixel-identical. APP0 (JFIF), APP2 (commonly an ICC
// colour profile) and APP14 (Adobe colour-transform marker) are deliberately
// LEFT ALONE: those affect how a decoder renders colour, not privacy, and
// touching them risks a visible quality/colour regression, which is
// out of scope here. Anything that doesn't parse as a well-formed marker
// stream (truncated length, missing SOI) is returned UNCHANGED rather than
// risk corrupting the user's photo — this is a strip, never a repair tool.
export function stripJpegExifBytes(bytes) {
  const buf = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  if (buf.length < 4 || buf[0] !== 0xFF || buf[1] !== 0xD8) return buf;

  const out = new Uint8Array(buf.length);
  out[0] = 0xFF;
  out[1] = 0xD8;
  let outPos = 2;
  let offset = 2;
  let safe = true;

  while (safe && offset < buf.length) {
    if (buf[offset] !== 0xFF) { safe = false; break; }
    const marker = buf[offset + 1];
    if (marker === undefined) { safe = false; break; }

    // Standalone markers carry no length field: SOI (already consumed),
    // TEM (0x01), RSTn (0xD0-0xD7) and EOI (0xD9).
    if (marker === 0xD8 || marker === 0x01 || (marker >= 0xD0 && marker <= 0xD9)) {
      out[outPos] = 0xFF;
      out[outPos + 1] = marker;
      outPos += 2;
      offset += 2;
      if (marker === 0xD9) offset = buf.length; // EOI: nothing follows
      continue;
    }

    if (offset + 4 > buf.length) { safe = false; break; }
    const length = (buf[offset + 2] << 8) | buf[offset + 3]; // includes these 2 length bytes
    const segmentEnd = offset + 2 + length;
    if (length < 2 || segmentEnd > buf.length) { safe = false; break; }

    const isApp1Exif = marker === 0xE1;
    const isComment = marker === 0xFE;
    if (!isApp1Exif && !isComment) {
      out.set(buf.subarray(offset, segmentEnd), outPos);
      outPos += segmentEnd - offset;
    }

    if (marker === 0xDA) {
      // Start Of Scan: its own header is handled above; everything from here
      // to end-of-file is entropy-coded image data (may itself contain 0xFF
      // bytes, always stuffed with a following 0x00) plus the trailing EOI.
      // Copy verbatim rather than attempt to parse it.
      out.set(buf.subarray(segmentEnd), outPos);
      outPos += buf.length - segmentEnd;
      offset = buf.length;
      break;
    }
    offset = segmentEnd;
  }

  if (!safe) return buf; // malformed mid-parse: never risk corrupting the photo
  return out.subarray(0, outPos);
}


// Reads the EXIF orientation tag (0x0112, values 1..8) out of a JPEG byte
// buffer, or null when absent/unparseable. Pure and defensive: anything
// malformed returns null (callers treat null as "already upright"). Walks
// the same marker stream as stripJpegExifBytes above, then the TIFF
// structure inside APP1: byte-order (II/MM), magic 42, IFD0 entries.
export function jpegExifOrientation(bytes) {
  const buf = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  if (buf.length < 4 || buf[0] !== 0xFF || buf[1] !== 0xD8) return null;
  let offset = 2;
  while (offset + 4 <= buf.length) {
    if (buf[offset] !== 0xFF) return null;
    const marker = buf[offset + 1];
    if (marker === 0xD8 || marker === 0x01 || (marker >= 0xD0 && marker <= 0xD9)) {
      offset += 2;
      continue;
    }
    const length = (buf[offset + 2] << 8) | buf[offset + 3];
    if (length < 2 || offset + 2 + length > buf.length) return null;
    if (marker === 0xDA) return null; // image data: no EXIF beyond here
    if (marker === 0xE1) {
      const seg = buf.subarray(offset + 4, offset + 2 + length);
      // "Exif\0\0" preamble then TIFF header. APP1 also carries XMP, and
      // real iPhone JPEGs frequently put the XMP APP1 BEFORE the Exif one;
      // the old early-return below treated "first APP1 isn't Exif" as "no
      // orientation", so the upright bake was skipped while the strip still
      // deleted every APP1 -- leaving the photo permanently sideways and the
      // scanner measuring a lying-down body (founder's native-camera photo
      // scored 33/100; proven byte-for-byte in the orientation tests). A
      // non-Exif APP1 now just advances to the next segment.
      if (seg.length > 14
        && seg[0] === 0x45 && seg[1] === 0x78 && seg[2] === 0x69 && seg[3] === 0x66
        && seg[4] === 0x00 && seg[5] === 0x00) {
        const tiff = seg.subarray(6);
        const little = tiff[0] === 0x49 && tiff[1] === 0x49;
        const big = tiff[0] === 0x4D && tiff[1] === 0x4D;
        if (!little && !big) return null;
        const u16 = (at) => (at + 2 <= tiff.length
          ? (little ? tiff[at] | (tiff[at + 1] << 8) : (tiff[at] << 8) | tiff[at + 1])
          : null);
        const u32 = (at) => (at + 4 <= tiff.length
          ? (little
            ? (tiff[at] | (tiff[at + 1] << 8) | (tiff[at + 2] << 16)) + tiff[at + 3] * 0x1000000
            : tiff[at] * 0x1000000 + ((tiff[at + 1] << 16) | (tiff[at + 2] << 8) | tiff[at + 3]))
          : null);
        if (u16(2) !== 42) return null;
        const ifd0 = u32(4);
        if (ifd0 == null || ifd0 + 2 > tiff.length) return null;
        const entryCount = u16(ifd0);
        if (entryCount == null) return null;
        for (let i = 0; i < entryCount; i += 1) {
          const at = ifd0 + 2 + i * 12;
          if (at + 12 > tiff.length) return null;
          if (u16(at) === 0x0112) {
            const value = u16(at + 8);
            return value != null && value >= 1 && value <= 8 ? value : null;
          }
        }
      }
      // Not the Exif APP1 (e.g. XMP), or Exif without a usable orientation
      // in IFD0: keep scanning the remaining segments.
    }
    offset += 2 + length;
  }
  return null;
}

// Decode and re-encode every private photo, then strip any remaining APP1/COM
// metadata before it reaches app storage. This is deliberately fail closed:
// persisting attacker-controlled or GPS-bearing source bytes is worse than
// asking the user to retry a failed save.
export async function copyPhotoStrippingExif(from, to) {
  let bakedUri = null;
  try {
    // eslint-disable-next-line global-require, import/no-unresolved
    const { manipulateAsync, SaveFormat } = require('expo-image-manipulator');
    const baked = await manipulateAsync(from, [], { compress: 0.92, format: SaveFormat.JPEG });
    if (!baked?.uri) throw new Error('Image sanitiser returned no output');
    bakedUri = baked.uri;
    const base64 = await FileSystem.readAsStringAsync(bakedUri, { encoding: FileSystem.EncodingType.Base64 });
    const bytes = base64ToBytes(base64);
    if (bytes.length < 4 || bytes[0] !== 0xFF || bytes[1] !== 0xD8) {
      throw new Error('Image sanitiser output was not JPEG');
    }
    const stripped = stripJpegExifBytes(bytes);
    await FileSystem.writeAsStringAsync(to, bytesToBase64(stripped), { encoding: FileSystem.EncodingType.Base64 });
  } catch (e) {
    logError('progressPhotos.copyStrippingExif', e, {});
    await FileSystem.deleteAsync(to, { idempotent: true }).catch(() => {});
    throw e;
  } finally {
    if (bakedUri && bakedUri !== from && bakedUri !== to) {
      await FileSystem.deleteAsync(bakedUri, { idempotent: true }).catch(() => {});
    }
  }
}

function safeUserSegment(userId) {
  if (!userId) return null;
  const raw = String(userId);
  // Account directory segments are identifiers, not paths. Refuse dots,
  // separators, controls and truncation/collision-prone sanitisation.
  return /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,127}$/.test(raw) ? raw : null;
}

export function photoDir(userId) {
  const safe = safeUserSegment(userId);
  if (userId != null && !safe) throw new Error('Invalid progress-photo owner id');
  return safe ? `${BASE_DIR}users/${safe}/` : BASE_DIR;
}

// Parse the epoch-ms timestamp from a `<ms>.jpg` filename, or null if it isn't
// one of ours (so stray files never crash the gallery).
export function timestampFromName(name) {
  const m = /^(\d+)\.jpg$/.exec(name || '');
  return m ? Number(m[1]) : null;
}

// Newest-first ordering of a raw filename list into display rows. Pure.
export function orderPhotos(names) {
  return (names || [])
    .map((name) => ({ name, uri: BASE_DIR + name, ts: timestampFromName(name) }))
    .filter((p) => p.ts != null)
    .sort((a, b) => b.ts - a.ts);
}

function orderPhotosInDir(names, dir) {
  return (names || [])
    .map((name) => ({ name, uri: dir + name, ts: timestampFromName(name) }))
    .filter((p) => p.ts != null)
    .sort((a, b) => b.ts - a.ts);
}

export async function ensurePhotoDir(userId) {
  const dir = photoDir(userId);
  try {
    const info = await FileSystem.getInfoAsync(dir);
    if (!info.exists) await FileSystem.makeDirectoryAsync(dir, { intermediates: true });
  } catch (_) { /* tolerate */ }
  // iOS backup exclusion (safety-privacy-blueprint.md §6.3): re-applied every
  // time this runs, both right after creation and as a healing pass for
  // existing installs whose directory predates this. Android has no
  // equivalent attribute (allowBackup=false already covers Android
  // app-wide); the native module no-ops there. Best-effort: this must never
  // block a photo save or the gallery listing that calls this first.
  try {
    // eslint-disable-next-line global-require
    const nativeImage = require('progress-scan-image');
    await nativeImage.setExcludedFromBackup?.(dir);
  } catch (_) { /* best-effort */ }
}

// ── View copies (the only plain copy of an encrypted photo) ─────────────────

// The view copies live in the app CACHE (never the documents folder), one
// folder per account. Nothing else reads that folder, the dot-free name never
// matches timestampFromName, and the OS may evict it at any time (a missing
// copy is simply decrypted again). They are swept at app start (App.js calls
// sweepProgressPhotoViewCopies at module scope) and before any view copy is
// made in a process, so a killed app leaves plaintext on disk only until the
// next launch.
function viewDir(userId) {
  const seg = photoDir(userId).replace(BASE_DIR, '').replace(/\/$/, '').replace(/^users\//, '') || 'shared';
  return `${VIEW_ROOT}${seg}/`;
}

let sweepPromise = null;
/**
 * Delete every view copy and temp file an earlier process left. One promise
 * per process: every path that makes a view copy awaits it, so a copy can
 * never be made and then deleted by a sweep that was still running. Never
 * throws.
 */
export function sweepProgressPhotoViewCopies() {
  if (sweepPromise) return sweepPromise;
  sweepPromise = (async () => {
    try {
      await FileSystem.deleteAsync(VIEW_ROOT, { idempotent: true });
      await FileSystem.deleteAsync(TEMP_ROOT, { idempotent: true });
      // Early candidates kept the copies in the documents folder; remove any.
      const roots = [BASE_DIR];
      const usersRoot = `${BASE_DIR}users/`;
      const info = await FileSystem.getInfoAsync(usersRoot);
      if (info?.exists) {
        for (const n of await FileSystem.readDirectoryAsync(usersRoot)) roots.push(`${usersRoot}${n}/`);
      }
      for (const root of roots) {
        // eslint-disable-next-line no-await-in-loop
        await FileSystem.deleteAsync(`${root}${LEGACY_VIEW_DIR_NAME}/`, { idempotent: true });
      }
    } catch (_) { /* best-effort */ }
  })();
  return sweepPromise;
}
const sweepViewCacheOnce = sweepProgressPhotoViewCopies;

async function ensureDir(dir) {
  try {
    const info = await FileSystem.getInfoAsync(dir);
    if (!info?.exists) await FileSystem.makeDirectoryAsync(dir, { intermediates: true });
  } catch (_) { /* a real failure surfaces on the write */ }
}

function nameOfUri(uri) {
  const clean = String(uri ?? '').split('?')[0];
  return clean.slice(clean.lastIndexOf('/') + 1);
}

/**
 * The stored (encrypted) path of a photo given either its stored path or its
 * view copy, for this owner. Null when the uri is neither.
 */
export function canonicalPhotoUri(userId, uri) {
  if (typeof uri !== 'string' || !userId) return null;
  let dir = null;
  try { dir = photoDir(userId); } catch (_) { return null; }
  const name = nameOfUri(uri);
  if (!/^\d+\.jpg$/.test(name)) return null;
  if (uri.startsWith(dir) && uri.length === dir.length + name.length) return uri;
  const view = viewDir(userId);
  if (uri.startsWith(view) && uri.length === view.length + name.length) return `${dir}${name}`;
  return null;
}

/**
 * A uri a viewer or a native reader can open for the stored photo `storedUri`.
 * An encrypted photo is decrypted into the view cache once; a photo that is
 * still plain (not migrated yet, or no native crypto) is returned as it is.
 * A photo that cannot be decrypted (key unreadable) falls back to the stored
 * uri: never hidden, never deleted.
 */
export async function viewUriForStored(userId, storedUri) {
  await sweepViewCacheOnce();
  const name = nameOfUri(storedUri);
  if (!(await photoCrypto.isEncryptedFile(storedUri))) return storedUri;
  const dir = viewDir(userId);
  const view = `${dir}${name}`;
  try {
    const info = await FileSystem.getInfoAsync(view);
    if (info?.exists) return view;
    await ensureDir(dir);
    if (await photoCrypto.decryptFileTo(storedUri, view)) return view;
  } catch (e) {
    logError('progressPhotos.view', e, { name });
  }
  logError('progressPhotos.viewUnavailable', new Error('could not decrypt a progress photo for viewing'), { name });
  return storedUri;
}

/**
 * A private plain copy of one stored photo for ONE use (the backup copy). It
 * is a unique cache file the caller deletes straight after (`discardTempCopy`),
 * and it is never shared with a viewer. A photo that is still plain is
 * returned as it is. Returns the stored uri when it cannot be decrypted.
 */
export async function plainTempCopyForStored(userId, storedUri) {
  await sweepViewCacheOnce();
  if (!(await photoCrypto.isEncryptedFile(storedUri))) return storedUri;
  const name = nameOfUri(storedUri);
  const temp = `${TEMP_ROOT}export-${userId}-${name}`;
  try {
    await ensureDir(TEMP_ROOT);
    if (await photoCrypto.decryptFileTo(storedUri, temp)) return temp;
  } catch (e) {
    logError('progressPhotos.exportCopy', e, { name });
  }
  return storedUri;
}

/** Delete a plainTempCopyForStored result. Never touches a stored photo. */
export async function discardTempCopy(uri) {
  if (typeof uri !== 'string' || !uri.startsWith(TEMP_ROOT)) return;
  await FileSystem.deleteAsync(uri, { idempotent: true }).catch(() => {});
}

async function mapLimit(items, limit, fn) {
  const out = new Array(items.length);
  let next = 0;
  async function worker() {
    while (next < items.length) {
      const i = next; next += 1;
      // eslint-disable-next-line no-await-in-loop
      out[i] = await fn(items[i]);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return out;
}

// ── Migration of plain photos to the encrypted form ─────────────────────────
//
// For each plain `<ms>.jpg`: encrypt to `<ms>.jpg.vpe.tmp`, decrypt that to a
// verify file, compare it to the plain file byte for byte, and only when equal
// rename to `<ms>.jpg.vpe`. A `.vpe` therefore always means "verified". Then
// the plain file is deleted and the `.vpe` moved over its name. Every failure
// leaves the plain file in place and is retried on a later pass. A crash
// between the delete and the move leaves a verified `.vpe` with no `.jpg`,
// which the recovery step at the top of the next pass moves into place.

const migratedUsers = new Set();
const migrating = new Map();

async function bytesEqual(a, b) {
  const enc = { encoding: FileSystem.EncodingType.Base64 };
  const [x, y] = await Promise.all([
    FileSystem.readAsStringAsync(a, enc),
    FileSystem.readAsStringAsync(b, enc),
  ]);
  return typeof x === 'string' && x.length > 0 && x === y;
}

// Encrypt `plainUri` into `destUri` and prove it decrypts back to the same
// bytes. False (with the destination removed) on any failure.
async function encryptAndVerify(plainUri, destUri, verifyUri) {
  try {
    if (!(await photoCrypto.encryptFileTo(plainUri, destUri))) return false;
    if (!(await photoCrypto.decryptFileTo(destUri, verifyUri))) return false;
    return await bytesEqual(plainUri, verifyUri);
  } catch (e) {
    logError('progressPhotos.encryptVerify', e);
    return false;
  } finally {
    await FileSystem.deleteAsync(verifyUri, { idempotent: true }).catch(() => {});
  }
}

async function migrateOne(dir, name) {
  const stored = `${dir}${name}`;
  const ready = `${stored}.vpe`;
  const part = `${stored}.vpe.tmp`;
  if (await photoCrypto.isEncryptedFile(stored)) {
    await FileSystem.deleteAsync(ready, { idempotent: true }).catch(() => {});
    await FileSystem.deleteAsync(part, { idempotent: true }).catch(() => {});
    return true;
  }
  const readyInfo = await FileSystem.getInfoAsync(ready);
  if (!readyInfo?.exists) {
    await ensureDir(TEMP_ROOT);
    const verify = `${TEMP_ROOT}verify-${name}`;
    const ok = await encryptAndVerify(stored, part, verify);
    if (!ok) {
      await FileSystem.deleteAsync(part, { idempotent: true }).catch(() => {});
      return false;
    }
    await FileSystem.moveAsync({ from: part, to: ready });
  }
  // Verified. Only now does the plain file go.
  await FileSystem.deleteAsync(stored, { idempotent: true });
  await FileSystem.moveAsync({ from: ready, to: stored });
  return true;
}

/**
 * Encrypt every plain photo of this account. Returns { migrated, failed }.
 * Runs at most once at a time per account and, when every photo succeeded,
 * once per process. Never throws.
 */
export async function migrateProgressPhotos(userId) {
  const result = { migrated: 0, failed: 0, skipped: false };
  if (!userId || migratedUsers.has(userId)) return { ...result, skipped: true };
  if (!photoCrypto.isAvailable()) {
    logInfo('progressPhotos.migrate', 'native photo encryption is not available on this build; photos are left as they are');
    return { ...result, skipped: true };
  }
  if (migrating.has(userId)) return migrating.get(userId);
  const run = (async () => {
    try {
      if (!(await photoCrypto.getKey({ create: true }))) return { ...result, skipped: true };
      const dir = photoDir(userId);
      const info = await FileSystem.getInfoAsync(dir);
      if (!info?.exists) { migratedUsers.add(userId); return result; }
      const names = await FileSystem.readDirectoryAsync(dir);
      // Recovery: a verified `.vpe` whose plain file is already gone.
      for (const n of names) {
        const m = /^(\d+\.jpg)\.vpe$/.exec(n);
        if (m && !names.includes(m[1])) {
          try {
            // eslint-disable-next-line no-await-in-loop
            await FileSystem.moveAsync({ from: `${dir}${n}`, to: `${dir}${m[1]}` });
            result.migrated += 1;
          } catch (e) { logError('progressPhotos.migrateRecover', e, { name: m[1] }); result.failed += 1; }
        }
      }
      for (const n of names) {
        if (timestampFromName(n) == null) continue;
        try {
          // eslint-disable-next-line no-await-in-loop
          if (await migrateOne(dir, n)) result.migrated += 1; else result.failed += 1;
        } catch (e) {
          logError('progressPhotos.migrateOne', e, { name: n });
          result.failed += 1;
        }
      }
      if (result.failed === 0) migratedUsers.add(userId);
      return result;
    } catch (e) {
      logError('progressPhotos.migrate', e);
      return { ...result, failed: result.failed + 1 };
    } finally {
      migrating.delete(userId);
    }
  })();
  migrating.set(userId, run);
  return run;
}

/** Test seam. */
export function resetProgressPhotoStateForTests() {
  sweepPromise = null;
  migratedUsers.clear();
  migrating.clear();
}

// The stored rows (names, stored paths, timestamps) with no decryption.
async function listStoredPhotos(userId) {
  const dir = photoDir(userId);
  await ensurePhotoDir(userId);
  try {
    return orderPhotosInDir(await FileSystem.readDirectoryAsync(dir), dir);
  } catch (_) { return []; }
}

/** How many photos this account has saved on this phone. Reads names only, decrypts nothing. */
export async function countProgressPhotos(userId) {
  return (await listStoredPhotos(userId)).length;
}

/**
 * This account's photos, newest first. `uri` is what a viewer or native reader
 * opens (the plain view copy of an encrypted photo; the file itself for one
 * that is still plain); `storedUri` is the encrypted file. Plain photos are
 * encrypted on the way (migrateProgressPhotos), never lost.
 */
export async function listProgressPhotos(userId) {
  await sweepViewCacheOnce();
  const stored = await listStoredPhotos(userId);
  if (stored.length === 0) return [];
  if (photoCrypto.isAvailable()) {
    await migrateProgressPhotos(userId).catch(() => {});
  }
  return mapLimit(stored, 4, async (row) => ({
    ...row,
    storedUri: row.uri,
    uri: await viewUriForStored(userId, row.uri),
  }));
}

async function freeTimestamp(dir, ts) {
  let t = ts;
  try {
    // eslint-disable-next-line no-await-in-loop
    while ((await FileSystem.getInfoAsync(`${dir}${t}.jpg`)).exists) t += 1;
  } catch (_) { /* can't probe; fall through under the current ts */ }
  return t;
}

// Copy a picked/captured image into the private dir under a timestamp name.
// `nowMs` is injectable for tests/determinism.
export async function saveProgressPhoto(srcUri, nowMs, userId) {
  if (!srcUri) return null;
  await sweepViewCacheOnce();
  await ensurePhotoDir(userId);
  const dir = photoDir(userId);
  // Collision guard (gap #11): the filename IS the photo id, so two saves in
  // the same millisecond would copy to an identical path and silently
  // overwrite the earlier photo. Walk `ts` forward until the path is free; the
  // `<ms>.jpg` scheme and the timestampFromName regex are preserved, the id
  // just lands on the next free millisecond. Best-effort: if existence can't be
  // probed we fall through to the copy (matching the old behaviour).
  const ts = await freeTimestamp(dir, Number.isFinite(nowMs) ? nowMs : Date.now());
  const name = `${ts}.jpg`;
  const uri = `${dir}${name}`;

  if (photoCrypto.isAvailable() && userId && (await photoCrypto.getKey({ create: true }))) {
    // Sanitise to a cache temp, encrypt into the stored path; the temp then
    // becomes the view copy. No plain file is written at the stored path.
    await ensureDir(TEMP_ROOT);
    const temp = `${TEMP_ROOT}save-${name}`;
    const verify = `${TEMP_ROOT}verify-save-${name}`;
    try {
      await copyPhotoStrippingExif(srcUri, temp);
      if (await encryptAndVerify(temp, uri, verify)) {
        const vdir = viewDir(userId);
        await ensureDir(vdir);
        const view = `${vdir}${name}`;
        await FileSystem.moveAsync({ from: temp, to: view });
        return { name, uri: view, storedUri: uri, ts };
      }
      // Encryption or its check failed: keep the photo the way it was kept
      // before (plain at the stored path, migrated on a later pass).
      logError('progressPhotos.saveEncrypt', new Error('encryption check failed; photo kept unencrypted for now'), { name });
      await FileSystem.deleteAsync(uri, { idempotent: true }).catch(() => {});
      await FileSystem.moveAsync({ from: temp, to: uri });
      return { name, uri, ts };
    } catch (e) {
      await FileSystem.deleteAsync(temp, { idempotent: true }).catch(() => {});
      throw e;
    }
  }

  logInfo('progressPhotos.saveUnencrypted', 'native photo encryption is not available; photo saved as before');
  await copyPhotoStrippingExif(srcUri, uri);
  return { name, uri, ts };
}

/**
 * Restore one photo from plain JPEG bytes (the media restore). Never
 * overwrites a photo that is already on the device.
 * @returns {Promise<'added'|'kept'|'failed'>}
 */
export async function importProgressPhotoBytes(userId, name, base64) {
  if (!userId || !/^\d+\.jpg$/.test(String(name || '')) || !base64) return 'failed';
  const bytes = base64ToBytes(base64);
  if (bytes.length < 4 || bytes[0] !== 0xFF || bytes[1] !== 0xD8) return 'failed';
  await sweepViewCacheOnce();
  await ensurePhotoDir(userId);
  const dir = photoDir(userId);
  const uri = `${dir}${name}`;
  try {
    if ((await FileSystem.getInfoAsync(uri)).exists) return 'kept';
    await ensureDir(TEMP_ROOT);
    const temp = `${TEMP_ROOT}restore-${name}`;
    await FileSystem.writeAsStringAsync(temp, base64, { encoding: FileSystem.EncodingType.Base64 });
    try {
      if (photoCrypto.isAvailable() && (await photoCrypto.getKey({ create: true }))) {
        const verify = `${TEMP_ROOT}verify-restore-${name}`;
        if (await encryptAndVerify(temp, uri, verify)) return 'added';
        await FileSystem.deleteAsync(uri, { idempotent: true }).catch(() => {});
      }
      await FileSystem.moveAsync({ from: temp, to: uri });
      return 'added';
    } finally {
      await FileSystem.deleteAsync(temp, { idempotent: true }).catch(() => {});
    }
  } catch (e) {
    logError('progressPhotos.importBytes', e, { name });
    return 'failed';
  }
}

export function isProgressPhotoUriForUser(userId, uri) {
  return canonicalPhotoUri(userId, uri) != null;
}

export async function deleteProgressPhoto(userIdOrUri, maybeUri) {
  const hasUser = maybeUri !== undefined;
  const userId = hasUser ? userIdOrUri : null;
  const uri = hasUser ? maybeUri : userIdOrUri;
  // A legacy one-argument call has no owner evidence. It may not delete a
  // shared top-level photo merely because its filename looks familiar.
  if (!hasUser || !userId) return false;
  const stored = canonicalPhotoUri(userId, uri);
  if (!stored) return false;
  try {
    await FileSystem.deleteAsync(stored, { idempotent: true });
    // A half-finished migration may have left its files; a leftover verified
    // `.vpe` would otherwise be moved back into place and the photo return.
    for (const left of [`${stored}.vpe`, `${stored}.vpe.tmp`]) {
      // eslint-disable-next-line no-await-in-loop
      if ((await FileSystem.getInfoAsync(left))?.exists) await FileSystem.deleteAsync(left, { idempotent: true });
    }
    // The plain view copy goes with the photo, when there is one.
    const view = `${viewDir(userId)}${nameOfUri(stored)}`;
    try {
      if ((await FileSystem.getInfoAsync(view))?.exists) await FileSystem.deleteAsync(view, { idempotent: true });
    } catch (_) { /* swept at the next app start */ }
    return true;
  } catch (_) { return false; }
}

// ── Owner marker (E10 read-only lapse views, hostile review #2) ─────────────
//
// The photo directory is shared per-DEVICE, not per-account. The Pro screen
// has always shown whatever the directory holds, but the read-only lapse view
// is granted by a route guard, and that guard must not hand account B a
// gallery of account A's body photos on a shared device. A tiny sidecar file
// records which signed-in user the photos belong to; the guard only opens the
// view-only gallery for that user. The marker is (re)stamped whenever a Pro
// user uses the screen, so existing installs pick it up on their next visit;
// with no marker the check fails CLOSED (ProLocked, never the gallery).

export async function markPhotosOwner(userId) {
  if (!userId) return;
  try {
    await ensurePhotoDir();
    await FileSystem.writeAsStringAsync(LEGACY_OWNER_FILE, String(userId));
  } catch (_) { /* best-effort; the guard fails closed without it */ }
}

/**
 * Whether this device's photos may be shown READ-ONLY to `userId`: there is
 * at least one photo AND the owner marker matches. Unset marker, mismatch or
 * any read failure all answer false (fail closed).
 */
export async function photosViewableBy(userId) {
  if (!userId) return false;
  try {
    const scoped = await listStoredPhotos(userId);
    if (scoped.length > 0) return true;
    const legacy = await listStoredPhotos();
    if (legacy.length === 0) return false;
    const owner = await FileSystem.readAsStringAsync(LEGACY_OWNER_FILE);
    return String(owner).trim() === String(userId);
  } catch (_) { return false; }
}

// Whole-tree wipe (ALL users' photo subfolders). Kept for a distinct future
// full-local-reset path (factory-reset-style, not account-scoped); as of this
// wave `wipeAllUserData` no longer calls this (see
// `wipeProgressPhotoDirectoryForUser` below) — no such distinct full-reset
// caller exists in the app today, so this is currently unused in production
// but preserved as the documented whole-directory primitive per the founder's
// scope-to-account decision (2026-07-09).
export async function wipeProgressPhotoDirectory() {
  await FileSystem.deleteAsync(BASE_DIR, { idempotent: true });
  return true;
}

// Per-user wipe scope (founder decision 2026-07-09, evidence-gaps §7 Q5):
// account removal/sign-out wipes ONLY that account's photo subfolder
// (`progress_photos/users/<safeUserId>/`), never the whole `progress_photos/`
// tree, so a second account's photos on a shared device survive the first
// account's wipe. Requires a real userId — refuses to fall back to the
// shared top-level directory (`photoDir(null)` resolves to `BASE_DIR`, which
// would silently regress to the old whole-tree blast radius this wave fixes).
export async function wipeProgressPhotoDirectoryForUser(userId) {
  if (!userId) {
    throw new Error('wipeProgressPhotoDirectoryForUser requires a userId; refusing to wipe the shared photo directory');
  }
  await FileSystem.deleteAsync(photoDir(userId), { idempotent: true });
  return true;
}
