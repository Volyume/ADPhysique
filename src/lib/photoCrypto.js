/**
 * photoCrypto.js - the key and the native calls behind "progress photos are
 * encrypted at rest" (F-057, owner card e8cd6940 p1, 11 Dec 2026).
 *
 * WHAT IT DOES. A progress photo file at `progress_photos/users/<id>/<ms>.jpg`
 * holds an envelope: "VPE1" | 12-byte nonce | AES-256-GCM ciphertext | 16-byte
 * tag. The cipher is the platform's own (javax.crypto on Android, CryptoKit on
 * iOS) inside the in-repo `progress-scan-image` module. No npm or third-party
 * crypto library is involved.
 *
 * THE KEY. 32 random bytes generated on this device and held in
 * expo-secure-store, AFTER_FIRST_UNLOCK, exactly as the database key is held
 * (dbCrypto.js; on Android that store is Keystore-backed). It is never logged
 * (no log call in this file passes it or anything derived from it), never sent
 * anywhere, never written to a file, and never part of a backup (the backup
 * carries the photos decrypted, see deviceOnlyMediaBackup.js). It is handed to
 * the native module as an argument, per call.
 *
 * FAIL-SAFE. A photo is never lost for want of crypto:
 *  - a build whose native module has no encryptFile/decryptFile, or a key that
 *    cannot be read or created, makes `isAvailable()` / `getKey()` say so, and
 *    the caller keeps today's behaviour (the plain file stays, and is migrated
 *    on a later run). Nothing is deleted or hidden because of it;
 *  - a key is only CREATED after a read that succeeded and found nothing. A
 *    read that threw (a locked keychain on a background launch) never makes a
 *    new key, because a new key would orphan every photo already encrypted.
 */
import * as FileSystem from 'expo-file-system/legacy';
import { logError, logInfo } from './errorLog';

const KEY_ID = 'volyume_photo_key_v1';
const MAGIC_BASE64 = 'VlBFMQ=='; // "VPE1"

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

function base64OfBytes(bytes) {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i];
    const b = i + 1 < bytes.length ? bytes[i + 1] : 0;
    const c = i + 2 < bytes.length ? bytes[i + 2] : 0;
    const tri = (a << 16) | (b << 8) | c;
    out += B64[(tri >> 18) & 63] + B64[(tri >> 12) & 63]
      + (i + 1 < bytes.length ? B64[(tri >> 6) & 63] : '=')
      + (i + 2 < bytes.length ? B64[tri & 63] : '=');
  }
  return out;
}

function native() {
  try {
    // eslint-disable-next-line global-require
    return require('progress-scan-image');
  } catch (_) {
    return null;
  }
}

/** True when this build's native module can encrypt and decrypt photo files. */
export function isAvailable() {
  const mod = native();
  return !!(mod && typeof mod.encryptFile === 'function' && typeof mod.decryptFile === 'function'
    && (typeof mod.isEncryptionAvailable !== 'function' || mod.isEncryptionAvailable()));
}

let cachedKey = null;

/** Test seam: forget the in-memory key. */
export function resetKeyCacheForTests() {
  cachedKey = null;
}

/**
 * The photo key as base64, or null. `create` lets a first save or migration
 * make one; a decrypt never does. Null means "do not encrypt or decrypt now",
 * never "make a new key".
 */
export async function getKey({ create = false } = {}) {
  if (cachedKey) return cachedKey;
  let SecureStore;
  let Crypto;
  try {
    // eslint-disable-next-line global-require
    SecureStore = require('expo-secure-store');
    // eslint-disable-next-line global-require
    Crypto = require('expo-crypto');
  } catch (e) {
    logError('photoCrypto.modules', e);
    return null;
  }
  const opts = { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK };
  let existing;
  try {
    existing = await SecureStore.getItemAsync(KEY_ID, opts);
  } catch (e) {
    // A read that threw says nothing about whether a key exists.
    logError('photoCrypto.readKey', e);
    return null;
  }
  if (existing) {
    cachedKey = existing;
    return cachedKey;
  }
  if (!create) return null;
  try {
    const fresh = base64OfBytes(await Crypto.getRandomBytesAsync(32));
    await SecureStore.setItemAsync(KEY_ID, fresh, opts);
    // Read it back: a key that was not really stored would orphan the photos
    // it encrypts the moment the app restarts.
    const back = await SecureStore.getItemAsync(KEY_ID, opts);
    if (back !== fresh) throw new Error('photo key could not be verified after writing');
    cachedKey = fresh;
    logInfo('photoCrypto.keyCreated', 'created the progress photo key');
    return cachedKey;
  } catch (e) {
    logError('photoCrypto.createKey', e);
    return null;
  }
}

/** Does the file at `uri` start with the encrypted envelope? Unreadable = false. */
export async function isEncryptedFile(uri) {
  try {
    const head = await FileSystem.readAsStringAsync(uri, {
      encoding: FileSystem.EncodingType.Base64, position: 0, length: 4,
    });
    return String(head || '').trim() === MAGIC_BASE64;
  } catch (_) {
    return false;
  }
}

/** Encrypt `src` (a plain file) into `dest`. True only when `dest` is complete. */
export async function encryptFileTo(src, dest, { create = true } = {}) {
  if (!isAvailable()) return false;
  const key = await getKey({ create });
  if (!key) return false;
  return (await native().encryptFile(src, dest, key)) === true;
}

/** Decrypt `src` into the plain file `dest`. True only when `dest` is complete. */
export async function decryptFileTo(src, dest) {
  if (!isAvailable()) return false;
  const key = await getKey({ create: false });
  if (!key) return false;
  return (await native().decryptFile(src, dest, key)) === true;
}
