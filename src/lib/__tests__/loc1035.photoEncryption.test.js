/**
 * LOC-1035 (piece 20g), F-057: progress photos are encrypted at rest.
 *
 * Owner card e8cd6940 p1, 11 Dec 2026: "progress photos are encrypted at rest".
 *
 * WHAT THE DOUBLES ARE (and so what this suite does and does not prove).
 *  - `progress-scan-image` is a Node double of the native module. Its
 *    encryptFile / decryptFile are REAL AES-256-GCM (node:crypto) with the same
 *    envelope the Kotlin and Swift code write ("VPE1" | 12-byte nonce | ct |
 *    16-byte tag), so a tampered byte, a wrong key and a round trip behave as
 *    they would on a phone. What it cannot show: that the Kotlin and Swift
 *    sources compile and behave the same. Only an EAS build on a device proves
 *    that.
 *  - expo-secure-store, expo-crypto, expo-image-manipulator and the file
 *    system are in-memory doubles. SecureStore's Keystore/Keychain protection
 *    is not observable here.
 *
 * PINNED: a new photo is not readable as a plain JPEG on disk; the migration
 * keeps the plain file when the round-trip check fails and deletes it only
 * when it passes; a key that cannot be read never makes a new key; a build
 * without the native functions keeps today's behaviour and loses nothing;
 * delete and the account wipe remove the stored file and the view copy;
 * every reader goes through the producer (source guard); the key never
 * appears in a file or a log.
 */
/* global Buffer */
const nodeCrypto = require('crypto');
const nodeFs = require('fs');
const nodePath = require('path');
const { toPosix } = require('../../__tests__/helpers/posixPath');

const mockStore = { files: new Map(), dirs: new Set() };
const mockLogs = [];
const mockSecure = { value: null, failRead: false, sets: 0 };
const mockNative = { mode: 'real' };

function mockListChildren(dir) {
  const prefix = dir.endsWith('/') ? dir : `${dir}/`;
  const names = new Set();
  for (const f of mockStore.files.keys()) {
    if (f.startsWith(prefix)) names.add(f.slice(prefix.length).split('/')[0]);
  }
  for (const d of mockStore.dirs) {
    if (d.startsWith(prefix) && d !== prefix) names.add(d.slice(prefix.length).split('/')[0]);
  }
  return [...names].filter(Boolean);
}

jest.mock('expo-file-system/legacy', () => ({
  documentDirectory: 'file:///doc/',
  cacheDirectory: 'file:///cache/',
  EncodingType: { UTF8: 'utf8', Base64: 'base64' },
  getInfoAsync: jest.fn(async (p) => {
    const prefix = p.endsWith('/') ? p : `${p}/`;
    const isDir = mockStore.dirs.has(prefix)
      || [...mockStore.files.keys()].some((f) => f.startsWith(prefix));
    const buf = mockStore.files.get(p);
    return { exists: !!buf || isDir, isDirectory: !buf && isDir, size: buf ? buf.length : 0 };
  }),
  makeDirectoryAsync: jest.fn(async (p) => { mockStore.dirs.add(p.endsWith('/') ? p : `${p}/`); }),
  readDirectoryAsync: jest.fn(async (dir) => mockListChildren(dir)),
  readAsStringAsync: jest.fn(async (p, opts = {}) => {
    const buf = mockStore.files.get(p);
    if (!buf) throw new Error(`ENOENT ${p}`);
    if (opts.encoding === 'base64') {
      const start = opts.position ?? 0;
      const end = opts.length != null ? start + opts.length : buf.length;
      return buf.subarray(start, end).toString('base64');
    }
    return buf.toString('utf8');
  }),
  writeAsStringAsync: jest.fn(async (p, str, opts = {}) => {
    mockStore.files.set(p, Buffer.from(str, opts.encoding === 'base64' ? 'base64' : 'utf8'));
  }),
  moveAsync: jest.fn(async ({ from, to }) => {
    if (!mockStore.files.has(from)) throw new Error(`ENOENT ${from}`);
    if (mockStore.files.has(to)) throw new Error(`EEXIST ${to}`);
    mockStore.files.set(to, mockStore.files.get(from));
    mockStore.files.delete(from);
  }),
  copyAsync: jest.fn(async ({ from, to }) => { mockStore.files.set(to, Buffer.from(mockStore.files.get(from))); }),
  deleteAsync: jest.fn(async (p) => {
    const prefix = p.endsWith('/') ? p : `${p}/`;
    for (const f of [...mockStore.files.keys()]) {
      if (f === p || f.startsWith(prefix)) mockStore.files.delete(f);
    }
    for (const d of [...mockStore.dirs]) if (d === prefix || d.startsWith(prefix)) mockStore.dirs.delete(d);
  }),
}));

jest.mock('../errorLog', () => ({
  logError: jest.fn((scope, e, ctx) => { mockLogs.push(JSON.stringify([scope, String(e?.message ?? e), ctx ?? null])); }),
  logWarn: jest.fn((...a) => { mockLogs.push(JSON.stringify(a)); }),
  logInfo: jest.fn((...a) => { mockLogs.push(JSON.stringify(a)); }),
}));

jest.mock('expo-secure-store', () => ({
  AFTER_FIRST_UNLOCK: 'after-first-unlock',
  getItemAsync: jest.fn(async () => {
    if (mockSecure.failRead) throw new Error('User interaction is not allowed');
    return mockSecure.value;
  }),
  setItemAsync: jest.fn(async (_k, v) => { mockSecure.sets += 1; mockSecure.value = v; }),
}));
jest.mock('expo-crypto', () => ({
  getRandomBytesAsync: jest.fn(async (n) => new Uint8Array(require('crypto').randomBytes(n))),
}));

let mockManipSeq = 0;
jest.mock('expo-image-manipulator', () => ({
  manipulateAsync: jest.fn(async (from) => {
    mockManipSeq += 1;
    const out = `file:///cache/manip-${mockManipSeq}.jpg`;
    mockStore.files.set(out, Buffer.from(mockStore.files.get(from)));
    return { uri: out };
  }),
  SaveFormat: { JPEG: 'jpeg' },
}));

// Node double of the native module: real AES-256-GCM, the same envelope.
function mockSeal(plain, keyB64) {
  const key = Buffer.from(keyB64, 'base64');
  if (key.length !== 32) return null;
  const nonce = nodeCrypto.randomBytes(12);
  const c = nodeCrypto.createCipheriv('aes-256-gcm', key, nonce);
  const ct = Buffer.concat([c.update(plain), c.final()]);
  return Buffer.concat([Buffer.from('VPE1'), nonce, ct, c.getAuthTag()]);
}
function mockOpen(all, keyB64) {
  const key = Buffer.from(keyB64, 'base64');
  if (key.length !== 32 || all.length < 32 || all.subarray(0, 4).toString() !== 'VPE1') return null;
  try {
    const d = nodeCrypto.createDecipheriv('aes-256-gcm', key, all.subarray(4, 16));
    d.setAuthTag(all.subarray(all.length - 16));
    return Buffer.concat([d.update(all.subarray(16, all.length - 16)), d.final()]);
  } catch (_) { return null; }
}
const mockNativeImpl = {
  setExcludedFromBackup: jest.fn(async () => true),
  isEncryptionAvailable: () => mockNative.mode !== 'absent',
  encryptFile: jest.fn(async (src, dest, key) => {
    if (mockNative.mode === 'encryptFails') return false;
    const plain = mockStore.files.get(src);
    const sealed = plain && mockSeal(plain, key);
    if (!sealed) return false;
    mockStore.files.set(dest, sealed);
    return true;
  }),
  decryptFile: jest.fn(async (src, dest, key) => {
    const all = mockStore.files.get(src);
    const plain = all && mockOpen(all, key);
    if (!plain) return false;
    // 'corruptDecrypt' models a bad native round trip: a complete file that is
    // NOT the original bytes. Only the byte-for-byte check can catch this.
    mockStore.files.set(dest, mockNative.mode === 'corruptDecrypt' ? Buffer.concat([plain, Buffer.from([0])]) : plain);
    return true;
  }),
};
jest.mock('progress-scan-image', () => new Proxy({}, {
  get: (_t, prop) => {
    if (mockNative.mode === 'absent' && (prop === 'encryptFile' || prop === 'decryptFile' || prop === 'isEncryptionAvailable')) {
      return undefined;
    }
    return mockNativeImpl[prop];
  },
}));

const photos = require('../progressPhotos');
const photoCrypto = require('../photoCrypto');

const USER = 'user-a';
const OTHER = 'user-b';
const DIR = 'file:///doc/progress_photos/users/user-a/';
const VIEWDIR = 'file:///cache/progress_photo_view/user-a/';

// A minimal valid JPEG with an Exif APP1 carrying a GPS marker string, so the
// strip and the encryption can both be observed on real bytes.
function makeJpeg(seed = 1) {
  const exif = Buffer.concat([Buffer.from('Exif\0\0'), Buffer.from('GPS-SECRET-51.5074N')]);
  const app1 = Buffer.concat([Buffer.from([0xFF, 0xE1, 0, exif.length + 2]), exif]);
  const sos = Buffer.from([0xFF, 0xDA, 0x00, 0x08, 0x01, 0x01, 0x00, 0x00, 0x3F, 0x00]);
  const data = Buffer.alloc(600, seed);
  return Buffer.concat([Buffer.from([0xFF, 0xD8]), app1, sos, data, Buffer.from([0xFF, 0xD9])]);
}
const stripped = (jpeg) => Buffer.from(photos.stripJpegExifBytes(jpeg));

function putPlainPhoto(name, bytes, user = USER) {
  mockStore.files.set(`file:///doc/progress_photos/users/${user}/${name}`, Buffer.from(bytes));
}
function put(uri, bytes) { mockStore.files.set(uri, Buffer.from(bytes)); }
const allFiles = () => [...mockStore.files.entries()];

beforeEach(() => {
  mockStore.files.clear();
  mockStore.dirs.clear();
  mockLogs.length = 0;
  mockSecure.value = null;
  mockSecure.failRead = false;
  mockSecure.sets = 0;
  mockNative.mode = 'real';
  mockManipSeq = 0;
  photoCrypto.resetKeyCacheForTests();
  photos.resetProgressPhotoStateForTests();
  jest.clearAllMocks();
});

describe('a new photo is encrypted on disk', () => {
  test('the stored file is the AES-GCM envelope, not a JPEG, and holds no readable pixels or GPS text', async () => {
    const src = makeJpeg(7);
    put('file:///cache/pick.jpg', src);
    const saved = await photos.saveProgressPhoto('file:///cache/pick.jpg', 1000, USER);

    const stored = mockStore.files.get(`${DIR}1000.jpg`);
    expect(saved.storedUri).toBe(`${DIR}1000.jpg`);
    expect(stored.subarray(0, 4).toString()).toBe('VPE1');
    expect(stored[0] === 0xFF && stored[1] === 0xD8).toBe(false); // not a JPEG
    expect(stored.includes(Buffer.alloc(32, 7))).toBe(false);     // no pixel run survives
    expect(stored.includes(Buffer.from('GPS-SECRET'))).toBe(false);
    // The strip still happened: what decrypts is the stripped JPEG.
    const key = mockSecure.value;
    expect(mockOpen(stored, key).equals(stripped(src))).toBe(true);
    expect(mockOpen(stored, key).includes(Buffer.from('GPS-SECRET'))).toBe(false);
  });

  test('no plain JPEG is left at the stored path, in the cache temp, or anywhere outside the view copy', async () => {
    put('file:///cache/pick.jpg', makeJpeg(3));
    await photos.saveProgressPhoto('file:///cache/pick.jpg', 1000, USER);
    const plainHits = allFiles()
      .filter(([, b]) => b[0] === 0xFF && b[1] === 0xD8)
      .map(([uri]) => uri)
      // the source the user picked is theirs, outside this app's store
      .filter((uri) => uri !== 'file:///cache/pick.jpg');
    expect(plainHits).toEqual([`${VIEWDIR}1000.jpg`]);
  });

  test('the row a viewer gets opens a plain view copy; the stored path is the encrypted file', async () => {
    const src = makeJpeg(5);
    put('file:///cache/pick.jpg', src);
    await photos.saveProgressPhoto('file:///cache/pick.jpg', 1000, USER);
    photos.resetProgressPhotoStateForTests(); // a later screen visit
    const [row] = await photos.listProgressPhotos(USER);
    expect(row.name).toBe('1000.jpg');
    expect(row.storedUri).toBe(`${DIR}1000.jpg`);
    expect(row.uri).toBe(`${VIEWDIR}1000.jpg`);
    expect(mockStore.files.get(row.uri).equals(stripped(src))).toBe(true);
  });

  test('the view copies of an earlier run are swept on first use in a process', async () => {
    put('file:///cache/pick.jpg', makeJpeg(5));
    await photos.saveProgressPhoto('file:///cache/pick.jpg', 1000, USER);
    expect(mockStore.files.has(`${VIEWDIR}1000.jpg`)).toBe(true);
    photos.resetProgressPhotoStateForTests(); // "the app was restarted"
    await photos.saveProgressPhoto('file:///cache/pick.jpg', 2000, USER);
    // the first photo's old view copy is gone, the new one is there
    expect(mockStore.files.has(`${VIEWDIR}1000.jpg`)).toBe(false);
    expect(mockStore.files.has(`${VIEWDIR}2000.jpg`)).toBe(true);
  });
});

describe('migration of existing plain photos', () => {
  test('encrypts, proves the round trip byte for byte, and only then removes the plain file', async () => {
    const a = makeJpeg(11);
    const b = makeJpeg(12);
    putPlainPhoto('1000.jpg', a);
    putPlainPhoto('2000.jpg', b);
    const rows = await photos.listProgressPhotos(USER);
    expect(rows.map((r) => r.name)).toEqual(['2000.jpg', '1000.jpg']);
    for (const [name, original] of [['1000.jpg', a], ['2000.jpg', b]]) {
      const stored = mockStore.files.get(`${DIR}${name}`);
      expect(stored.subarray(0, 4).toString()).toBe('VPE1');
      expect(mockOpen(stored, mockSecure.value).equals(original)).toBe(true);
      expect(mockStore.files.has(`${DIR}${name}.vpe`)).toBe(false);
      expect(mockStore.files.has(`${DIR}${name}.vpe.tmp`)).toBe(false);
    }
    // the viewer still gets the original bytes
    expect(mockStore.files.get(rows[1].uri).equals(a)).toBe(true);
  });

  test('a failed round-trip check keeps the plain file (and removes the half-made copies)', async () => {
    const a = makeJpeg(21);
    putPlainPhoto('1000.jpg', a);
    mockNative.mode = 'corruptDecrypt';
    const res = await photos.migrateProgressPhotos(USER);
    expect(res.failed).toBe(1);
    expect(mockStore.files.get(`${DIR}1000.jpg`).equals(a)).toBe(true);
    expect(mockStore.files.has(`${DIR}1000.jpg.vpe`)).toBe(false);
    expect(mockStore.files.has(`${DIR}1000.jpg.vpe.tmp`)).toBe(false);
    // and the photo is still listed and viewable
    const [row] = await photos.listProgressPhotos(USER);
    expect(row.uri).toBe(`${DIR}1000.jpg`);
  });

  test('an encrypt that fails keeps the plain file; the next pass retries and succeeds', async () => {
    const a = makeJpeg(22);
    putPlainPhoto('1000.jpg', a);
    mockNative.mode = 'encryptFails';
    expect((await photos.migrateProgressPhotos(USER)).failed).toBe(1);
    expect(mockStore.files.get(`${DIR}1000.jpg`).equals(a)).toBe(true);
    mockNative.mode = 'real';
    expect((await photos.migrateProgressPhotos(USER)).migrated).toBe(1);
    expect(mockStore.files.get(`${DIR}1000.jpg`).subarray(0, 4).toString()).toBe('VPE1');
  });

  test('a crash after the plain file was deleted is recovered from the verified copy', async () => {
    const a = makeJpeg(23);
    const sealed = mockSeal(a, Buffer.alloc(32, 9).toString('base64'));
    mockSecure.value = Buffer.alloc(32, 9).toString('base64');
    mockStore.files.set(`${DIR}1000.jpg.vpe`, sealed); // verified, plain already gone
    const res = await photos.migrateProgressPhotos(USER);
    expect(res.migrated).toBe(1);
    expect(mockOpen(mockStore.files.get(`${DIR}1000.jpg`), mockSecure.value).equals(a)).toBe(true);
    expect(mockStore.files.has(`${DIR}1000.jpg.vpe`)).toBe(false);
  });

  test('a key that cannot be read never makes a new key; encrypted photos stay and stay listed', async () => {
    put('file:///cache/pick.jpg', makeJpeg(5));
    await photos.saveProgressPhoto('file:///cache/pick.jpg', 1000, USER);
    const keyBefore = mockSecure.value;
    const setsBefore = mockSecure.sets;
    // a background launch while the device is locked
    photoCrypto.resetKeyCacheForTests();
    photos.resetProgressPhotoStateForTests();
    mockSecure.failRead = true;
    const rows = await photos.listProgressPhotos(USER);
    expect(rows).toHaveLength(1);
    expect(rows[0].uri).toBe(`${DIR}1000.jpg`); // never hidden, never deleted
    expect(mockSecure.sets).toBe(setsBefore);   // no new key
    mockSecure.failRead = false;
    expect(mockSecure.value).toBe(keyBefore);
  });
});

describe('a build whose native module cannot encrypt keeps today\'s behaviour', () => {
  test('save writes the plain stripped photo at the stored path, logs it, and nothing is deleted or hidden', async () => {
    mockNative.mode = 'absent';
    const src = makeJpeg(31);
    put('file:///cache/pick.jpg', src);
    const saved = await photos.saveProgressPhoto('file:///cache/pick.jpg', 1000, USER);
    expect(saved).toEqual({ name: '1000.jpg', uri: `${DIR}1000.jpg`, ts: 1000 });
    expect(mockStore.files.get(`${DIR}1000.jpg`).equals(stripped(src))).toBe(true);
    expect(mockLogs.some((l) => l.includes('saveUnencrypted'))).toBe(true);
    const rows = await photos.listProgressPhotos(USER);
    expect(rows.map((r) => r.uri)).toEqual([`${DIR}1000.jpg`]);
    expect(mockStore.files.has(`${DIR}1000.jpg`)).toBe(true);
    expect(mockSecure.sets).toBe(0); // no key was made for nothing
  });

  test('plain photos are left exactly as they are, and the skip is logged', async () => {
    mockNative.mode = 'absent';
    const a = makeJpeg(32);
    putPlainPhoto('1000.jpg', a);
    const res = await photos.migrateProgressPhotos(USER);
    expect(res.skipped).toBe(true);
    expect(mockStore.files.get(`${DIR}1000.jpg`).equals(a)).toBe(true);
    expect(mockLogs.some((l) => l.includes('not available'))).toBe(true);
  });
});

describe('delete, owner checks and wipe', () => {
  test('delete takes the stored path or the view copy, removes both, and refuses another account', async () => {
    put('file:///cache/pick.jpg', makeJpeg(5));
    const saved = await photos.saveProgressPhoto('file:///cache/pick.jpg', 1000, USER);
    expect(await photos.deleteProgressPhoto(OTHER, saved.uri)).toBe(false);
    expect(await photos.deleteProgressPhoto(USER, 'file:///doc/elsewhere/1000.jpg')).toBe(false);
    expect(await photos.deleteProgressPhoto(USER, saved.uri)).toBe(true); // the view copy
    expect(mockStore.files.has(`${DIR}1000.jpg`)).toBe(false);
    expect(mockStore.files.has(`${VIEWDIR}1000.jpg`)).toBe(false);
    expect(photos.isProgressPhotoUriForUser(USER, saved.storedUri)).toBe(true);
    expect(photos.isProgressPhotoUriForUser(USER, saved.uri)).toBe(true);
    expect(photos.isProgressPhotoUriForUser(OTHER, saved.uri)).toBe(false);
  });

  test('the account wipe removes the encrypted files; view copies are in the cache and the next start sweeps them', async () => {
    put('file:///cache/pick.jpg', makeJpeg(5));
    await photos.saveProgressPhoto('file:///cache/pick.jpg', 1000, USER);
    await photos.saveProgressPhoto('file:///cache/pick.jpg', 2000, USER);
    await photos.wipeProgressPhotoDirectoryForUser(USER);
    expect(allFiles().filter(([uri]) => uri.startsWith(DIR))).toEqual([]);
    photos.resetProgressPhotoStateForTests(); // the next app start
    await photos.sweepProgressPhotoViewCopies();
    expect(allFiles().filter(([uri]) => uri.startsWith('file:///cache/progress_photo_view/'))).toEqual([]);
  });

  test('no decrypted copy is ever written under the documents folder', async () => {
    put('file:///cache/pick.jpg', makeJpeg(5));
    await photos.saveProgressPhoto('file:///cache/pick.jpg', 1000, USER);
    photos.resetProgressPhotoStateForTests();
    await photos.listProgressPhotos(USER);
    const plainInDocs = allFiles()
      .filter(([uri, b]) => uri.startsWith('file:///doc/') && b[0] === 0xFF && b[1] === 0xD8);
    expect(plainInDocs).toEqual([]);
  });

  test('delete also removes migration leftovers, so a deleted photo cannot be recovered back', async () => {
    const a = makeJpeg(5);
    putPlainPhoto('1000.jpg', a);
    mockStore.files.set(`${DIR}1000.jpg.vpe`, mockSeal(a, Buffer.alloc(32, 9).toString('base64')));
    mockStore.files.set(`${DIR}1000.jpg.vpe.tmp`, Buffer.from('partial'));
    expect(await photos.deleteProgressPhoto(USER, `${DIR}1000.jpg`)).toBe(true);
    expect(allFiles().filter(([uri]) => uri.startsWith(DIR))).toEqual([]);
    mockSecure.value = Buffer.alloc(32, 9).toString('base64');
    expect((await photos.migrateProgressPhotos(USER)).migrated).toBe(0);
    expect(mockStore.files.has(`${DIR}1000.jpg`)).toBe(false);
  });

  test('the first sweep of a process cannot delete a copy made while it runs (scan read and list together)', async () => {
    put('file:///cache/pick.jpg', makeJpeg(5));
    await photos.saveProgressPhoto('file:///cache/pick.jpg', 1000, USER);
    photos.resetProgressPhotoStateForTests(); // "the app was restarted"
    // the screen runs the gallery list and a scan-asset read at the same time;
    // the scan side calls viewUriForStored directly
    const [rows, direct] = await Promise.all([
      photos.listProgressPhotos(USER),
      photos.viewUriForStored(USER, `${DIR}1000.jpg`),
    ]);
    expect(mockStore.files.has(rows[0].uri)).toBe(true);
    expect(mockStore.files.has(direct)).toBe(true);
  });

  test('a view copy lives in the cache only and its file name is just the photo time (CEO ruling 11 Dec)', async () => {
    put('file:///cache/pick.jpg', makeJpeg(5));
    await photos.saveProgressPhoto('file:///cache/pick.jpg', 1000, USER);
    const [row] = await photos.listProgressPhotos(USER);
    const leaf = row.uri.split('/').pop();
    expect(row.uri.startsWith('file:///cache/progress_photo_view/')).toBe(true);
    expect(leaf).toMatch(/^\d+\.jpg$/); // no name, no email, no pose label
    expect(row.uri).not.toMatch(/\/doc\//);
  });

  test('App.js sweeps the view copies at app start', () => {
    const app = nodeFs.readFileSync(nodePath.resolve(__dirname, '../../../App.js'), 'utf8');
    expect(app).toMatch(/progressPhotos'\)\.sweepProgressPhotoViewCopies\(\)/);
  });

  test('the view folder and any ".vpe" working file are never counted as photos', async () => {
    put('file:///cache/pick.jpg', makeJpeg(5));
    await photos.saveProgressPhoto('file:///cache/pick.jpg', 1000, USER);
    putPlainPhoto('2000.jpg.vpe', Buffer.from('x'));
    expect(photos.timestampFromName('.view')).toBeNull();
    expect(photos.timestampFromName('2000.jpg.vpe')).toBeNull();
    expect(photos.timestampFromName('2000.jpg.vpe.tmp')).toBeNull();
  });
});

describe('the key', () => {
  test('is 32 bytes, made on the device, kept in SecureStore AFTER_FIRST_UNLOCK', async () => {
    const SecureStore = require('expo-secure-store');
    put('file:///cache/pick.jpg', makeJpeg(5));
    await photos.saveProgressPhoto('file:///cache/pick.jpg', 1000, USER);
    expect(Buffer.from(mockSecure.value, 'base64')).toHaveLength(32);
    expect(SecureStore.setItemAsync).toHaveBeenCalledWith(
      'volyume_photo_key_v1', mockSecure.value, { keychainAccessible: 'after-first-unlock' },
    );
  });

  test('never appears in any file on disk or in any log line', async () => {
    put('file:///cache/pick.jpg', makeJpeg(5));
    await photos.saveProgressPhoto('file:///cache/pick.jpg', 1000, USER);
    putPlainPhoto('2000.jpg', makeJpeg(6));
    photos.resetProgressPhotoStateForTests();
    mockNative.mode = 'corruptDecrypt';
    await photos.listProgressPhotos(USER); // exercises an error path too
    const keyB64 = mockSecure.value;
    const keyRaw = Buffer.from(keyB64, 'base64');
    for (const [uri, bytes] of allFiles()) {
      expect({ uri, hit: bytes.includes(keyRaw) || bytes.includes(Buffer.from(keyB64)) }).toEqual({ uri, hit: false });
    }
    expect(mockLogs.filter((l) => l.includes(keyB64))).toEqual([]);
  });
});

describe('source guards: every reader goes through the producer', () => {
  const root = nodePath.resolve(__dirname, '../../..');
  function walk(dir, out = []) {
    for (const e of nodeFs.readdirSync(dir, { withFileTypes: true })) {
      if (e.name === '__tests__' || e.name === 'node_modules') continue;
      const p = nodePath.join(dir, e.name);
      if (e.isDirectory()) walk(p, out); else if (/\.js$/.test(e.name)) out.push(p);
    }
    return out;
  }
  const rel = (p) => toPosix(nodePath.relative(root, p));
  const sources = walk(nodePath.join(root, 'src')).map((p) => [rel(p), nodeFs.readFileSync(p, 'utf8')]);

  test('only the producer builds a stored photo path (photoDir) besides the known name-only and existence readers', () => {
    const allowed = new Set([
      'src/lib/progressPhotos.js',     // the producer
      'src/lib/deviceOnlyMedia.js',    // names and counts only, no bytes
      'src/lib/dataBackup.js',         // existence probe on restore, no bytes
      'src/lib/database.js',           // directory-name check at sign-in, no bytes
    ]);
    const users = sources.filter(([f, s]) => /\bphotoDir\b/.test(s) && !f.includes('/__tests__/')).map(([f]) => f);
    expect(users.filter((f) => !allowed.has(f))).toEqual([]);
  });

  test('only the producer and photoCrypto name the photo folder or the envelope', () => {
    const allowed = new Set([
      'src/lib/progressPhotos.js', 'src/lib/photoCrypto.js',
      'src/lib/database.js', // the sign-in foreign-file check
      'src/lib/deviceOnlyMedia.js', // names the folder in a comment; reads names only
      'src/lib/observability/sentryScrub.js', // scrubs the path out of reports
    ]);
    const hits = sources.filter(([, s]) => /progress_photos\/|VPE1|volyume_photo_key/.test(s)).map(([f]) => f);
    expect(hits.filter((f) => !allowed.has(f))).toEqual([]);
  });

  test('nothing but the producer and the avatar module calls the plain-copy primitive', () => {
    const hits = sources.filter(([, s]) => /copyPhotoStrippingExif/.test(s)).map(([f]) => f);
    expect(hits.sort()).toEqual(['src/lib/profileAvatar.js', 'src/lib/progressPhotos.js']);
  });

  test('the backup copy and the scan store read photos through the producer, never from the stored path', () => {
    const backup = nodeFs.readFileSync(nodePath.join(root, 'src/lib/deviceOnlyMediaBackup.js'), 'utf8');
    expect(backup).toMatch(/plainTempCopyForStored/);
    expect(backup).toMatch(/importProgressPhotoBytes/);
    const scan = nodeFs.readFileSync(nodePath.join(root, 'src/lib/progressScanStore.js'), 'utf8');
    expect(scan).toMatch(/viewUriForStored/);
    expect(scan).toMatch(/canonicalPhotoUri\(userId, asset\.uri\) \?\? asset\.uri/);
  });

  test('no screen or component reads a photo file by hand (they receive uris from the producer)', () => {
    const offenders = sources
      .filter(([f]) => f.startsWith('src/screens/') || f.startsWith('src/components/'))
      .filter(([, s]) => /progress_photos|photoDir\(|\.view\//.test(s))
      .map(([f]) => f);
    expect(offenders).toEqual([]);
  });
});

describe('the native module surface', () => {
  const dir = nodePath.resolve(__dirname, '../../../modules/progress-scan-image');
  test('Kotlin and Swift implement encryptFile and decryptFile with the platform AES-256-GCM and the same envelope', () => {
    const kt = nodeFs.readFileSync(nodePath.join(dir, 'android/src/main/java/expo/modules/progressscanimage/ProgressScanImageModule.kt'), 'utf8');
    const sw = nodeFs.readFileSync(nodePath.join(dir, 'ios/ProgressScanImageModule.swift'), 'utf8');
    expect(kt).toMatch(/AsyncFunction\("encryptFile"\)/);
    expect(kt).toMatch(/AsyncFunction\("decryptFile"\)/);
    expect(kt).toMatch(/AES\/GCM\/NoPadding/);
    expect(kt).toMatch(/GCMParameterSpec\(128/);
    expect(sw).toMatch(/AsyncFunction\("encryptFile"\)/);
    expect(sw).toMatch(/AsyncFunction\("decryptFile"\)/);
    expect(sw).toMatch(/import CryptoKit/);
    expect(sw).toMatch(/AES\.GCM\.seal/);
    expect(kt).toMatch(/0x56, 0x50, 0x45, 0x31/);
    expect(sw).toMatch(/Data\("VPE1"\.utf8\)/);
  });
  test('no third-party crypto dependency was added', () => {
    const pkg = JSON.parse(nodeFs.readFileSync(nodePath.join(root(), 'package.json'), 'utf8'));
    const deps = Object.keys({ ...pkg.dependencies, ...pkg.devDependencies });
    expect(deps.filter((d) => /crypto-js|aes|forge|sjcl|tweetnacl|libsodium|react-native-quick-crypto|react-native-aes/i.test(d))).toEqual([]);
  });
  function root() { return nodePath.resolve(__dirname, '../../..'); }
});
