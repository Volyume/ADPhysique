/**
 * LOC-1035 (piece 20g), F-056: one backup, data and media together.
 *
 * Owner card e8cd6940 p1, 11 Dec 2026: "photos, scan scores and clips join the
 * backup." The Settings Back up action (dataBackup.exportBackup) now writes the
 * data file, the photos, the workout videos and a small index into one folder
 * the person picks; Restore (dataBackup.importBackup) picks the data file as
 * before, asks for that folder when the backup has media, puts the media back
 * first (photos re-encrypted as they are written) and then the data.
 *
 * Doubles: the same as loc1035.photoEncryption.test.js (Node AES-256-GCM for
 * the native module, in-memory file systems and SecureStore), plus an
 * in-memory expo-file-system (~19) File/Directory API over the same store, with
 * a content:// tree like Android's picker returns. The clip table is a double
 * (its real SQL is pinned in clips/__tests__/store.test.js). What only a device
 * proves: the system folder picker, listing a picked content:// tree, and the
 * Kotlin/Swift crypto itself.
 */
/* global Buffer */
const nodeCrypto = require('crypto');

const mockStore = { files: new Map(), dirs: new Set() };
const mockLogs = [];
const mockSecure = { value: null, failRead: false };
const mockPickState = { mode: 'ok', uri: 'content://tree/picked/' };
const mockRestored = { tables: null, calls: 0 };
const mockClips = { rows: [] };

function mockListChildren(dir) {
  const prefix = dir.endsWith('/') ? dir : `${dir}/`;
  const names = new Set();
  for (const f of mockStore.files.keys()) {
    if (f.startsWith(prefix)) names.add(f.slice(prefix.length).split('/')[0]);
  }
  return [...names].filter(Boolean);
}

jest.mock('expo-file-system/legacy', () => ({
  documentDirectory: 'file:///doc/',
  cacheDirectory: 'file:///cache/',
  EncodingType: { UTF8: 'utf8', Base64: 'base64' },
  getInfoAsync: jest.fn(async (p) => {
    const prefix = p.endsWith('/') ? p : `${p}/`;
    const buf = mockStore.files.get(p);
    const isDir = !buf && [...mockStore.files.keys()].some((f) => f.startsWith(prefix));
    return { exists: !!buf || isDir, isDirectory: isDir, size: buf ? buf.length : 0 };
  }),
  makeDirectoryAsync: jest.fn(async () => {}),
  readDirectoryAsync: jest.fn(async (dir) => mockListChildren(dir)),
  readAsStringAsync: jest.fn(async (p, opts = {}) => {
    const buf = mockStore.files.get(p);
    if (!buf) throw new Error(`ENOENT ${p}`);
    if (opts.encoding === 'base64') {
      const start = opts.position ?? 0;
      return buf.subarray(start, opts.length != null ? start + opts.length : buf.length).toString('base64');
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
  }),
}));

jest.mock('expo-file-system', () => {
  const join = (a, b) => (a.endsWith('/') ? `${a}${b}` : `${a}/${b}`);
  const partsToUri = (parts) => parts.map((p) => (typeof p === 'string' ? p : p.uri)).reduce((a, b) => join(a, b));
  class File {
    constructor(...parts) { this.uri = partsToUri(parts); }
    get name() { return this.uri.slice(this.uri.lastIndexOf('/') + 1); }
    get exists() { return mockStore.files.has(this.uri); }
    get size() { return mockStore.files.get(this.uri)?.length ?? 0; }
    async bytes() { return new Uint8Array(mockStore.files.get(this.uri)); }
    write(content) { mockStore.files.set(this.uri, Buffer.from(content)); }
    copy(dest) {
      const to = dest instanceof File ? dest.uri : join(dest.uri, this.name);
      mockStore.files.set(to, Buffer.from(mockStore.files.get(this.uri)));
    }
  }
  class Directory {
    constructor(...parts) {
      const u = partsToUri(parts);
      this.uri = u.endsWith('/') ? u : `${u}/`;
    }
    get name() { return this.uri.replace(/\/$/, '').split('/').pop(); }
    createDirectory(name) { return new Directory(join(this.uri, name)); }
    createFile(name) { const f = new File(join(this.uri, name)); mockStore.files.set(f.uri, Buffer.alloc(0)); return f; }
    list() {
      return mockListChildren(this.uri).map((n) => (mockStore.files.has(join(this.uri, n))
        ? new File(join(this.uri, n))
        : new Directory(join(this.uri, n))));
    }
  }
  Directory.pickDirectoryAsync = jest.fn(async () => {
    if (mockPickState.mode === 'cancel') { const e = new Error('File picking was cancelled by the user'); e.code = 'ERR_FILE_PICKING_CANCELLED'; throw e; }
    return new Directory(mockPickState.uri);
  });
  return { File, Directory };
});

jest.mock('../errorLog', () => ({
  logError: jest.fn((scope, e) => { mockLogs.push(`${scope} ${String(e?.message ?? e)}`); }),
  logWarn: jest.fn(),
  logInfo: jest.fn((...a) => { mockLogs.push(a.join(' ')); }),
}));
jest.mock('expo-secure-store', () => ({
  AFTER_FIRST_UNLOCK: 'after-first-unlock',
  getItemAsync: jest.fn(async () => {
    if (mockSecure.failRead) throw new Error('User interaction is not allowed');
    return mockSecure.value;
  }),
  setItemAsync: jest.fn(async (_k, v) => { mockSecure.value = v; }),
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
jest.mock('progress-scan-image', () => {
  const crypto = require('crypto');
  return {
    setExcludedFromBackup: async () => true,
    isEncryptionAvailable: () => true,
    encryptFile: async (src, dest, keyB64) => {
      const plain = mockStore.files.get(src);
      const key = Buffer.from(keyB64, 'base64');
      if (!plain || key.length !== 32) return false;
      const nonce = crypto.randomBytes(12);
      const c = crypto.createCipheriv('aes-256-gcm', key, nonce);
      const ct = Buffer.concat([c.update(plain), c.final()]);
      mockStore.files.set(dest, Buffer.concat([Buffer.from('VPE1'), nonce, ct, c.getAuthTag()]));
      return true;
    },
    decryptFile: async (src, dest, keyB64) => {
      const all = mockStore.files.get(src);
      const key = Buffer.from(keyB64, 'base64');
      if (!all || key.length !== 32 || all.subarray(0, 4).toString() !== 'VPE1') return false;
      try {
        const d = crypto.createDecipheriv('aes-256-gcm', key, all.subarray(4, 16));
        d.setAuthTag(all.subarray(all.length - 16));
        mockStore.files.set(dest, Buffer.concat([d.update(all.subarray(16, all.length - 16)), d.final()]));
        return true;
      } catch (_) { return false; }
    },
  };
});
jest.mock('expo-document-picker', () => ({ getDocumentAsync: jest.fn() }));
jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getAllKeys: jest.fn(async () => []),
    multiGet: jest.fn(async () => []),
    multiSet: jest.fn(async () => {}),
    multiRemove: jest.fn(async () => {}),
  },
}));

const mockTables = ['progress_photo_meta', 'progress_scan_sessions', 'progress_scan_assets'];
jest.mock('../database', () => ({
  get BACKUP_TABLES() { return mockTables; },
  dumpAllTables: jest.fn(async (userId) => ({
    schemaVersion: 1,
    tables: {
      progress_photo_meta: [
        { user_id: userId, name: '1000.jpg', pose: 'front' },
        { user_id: userId, name: '2000.jpg', pose: 'side' },
      ],
      progress_scan_sessions: [{ id: 's-1', user_id: userId, captured_at: 1, volyume_score: 71 }],
      progress_scan_assets: [
        { id: 'a-1', scan_id: 's-1', user_id: userId, pose: 'front', photo_name: '1000.jpg', uri: 'x', taken_at: 1 },
        { id: 'a-2', scan_id: 's-1', user_id: userId, pose: 'side', photo_name: '2000.jpg', uri: 'x', taken_at: 1 },
      ],
    },
  })),
  restoreAllTables: jest.fn(async (dump) => { mockRestored.tables = dump.tables; mockRestored.calls += 1; }),
}));
jest.mock('../deviceOnlyMedia', () => ({
  listDeviceOnlyPhotoFiles: jest.fn(async (userId) => {
    const dir = `file:///doc/progress_photos/users/${userId}/`;
    return mockListChildren(dir).filter((n) => /^\d+\.jpg$/.test(n)).sort().map((name) => ({ name, uri: `${dir}${name}` }));
  }),
  listDeviceOnlyAvatarFiles: jest.fn(async () => []),
}));
jest.mock('../clips/store', () => {
  const SAFE = /^[A-Za-z0-9_-]+\.(mp4|mov)$/;
  return {
    CLIPS_DIR: 'file:///doc/clips/',
    listClipRowsForUser: jest.fn(async () => mockClips.rows.map((r) => ({ ...r }))),
    listClipFilesForUser: jest.fn(async () => mockClips.rows.map((r) => `file:///doc/clips/${r.file}`)),
    clipDestinationFor: (name) => (typeof name === 'string' && SAFE.test(name) ? `file:///doc/clips/${name}` : null),
    clipRowExists: jest.fn(async (_u, id) => mockClips.rows.some((r) => r.id === id)),
    insertRestoredClip: jest.fn(async (_u, entry) => { mockClips.rows.push({ ...entry }); return true; }),
    ensureClipsDirectory: jest.fn(async () => {}),
  };
});

const DocumentPicker = require('expo-document-picker');
const photos = require('../progressPhotos');
const photoCrypto = require('../photoCrypto');
const { exportBackup, importBackup, MAX_BACKUP_BYTES } = require('../dataBackup');

const USER = 'user-a';
const DIR = `file:///doc/progress_photos/users/${USER}/`;

function makeJpeg(seed) {
  const exif = Buffer.concat([Buffer.from('Exif\0\0'), Buffer.from('GPS-SECRET-51.5074N')]);
  const app1 = Buffer.concat([Buffer.from([0xFF, 0xE1, 0, exif.length + 2]), exif]);
  const sos = Buffer.from([0xFF, 0xDA, 0x00, 0x08, 0x01, 0x01, 0x00, 0x00, 0x3F, 0x00]);
  return Buffer.concat([Buffer.from([0xFF, 0xD8]), app1, sos, Buffer.alloc(700, seed), Buffer.from([0xFF, 0xD9])]);
}
const strippedBytes = (j) => Buffer.from(photos.stripJpegExifBytes(j));
const JPEG_1 = makeJpeg(1);
const JPEG_2 = makeJpeg(2);
const VIDEO = nodeCrypto.randomBytes(3000);

async function plainPhotoBytes(name) {
  const [row] = (await photos.listProgressPhotos(USER)).filter((r) => r.name === name);
  return row ? mockStore.files.get(row.uri) : null;
}

async function setUpUserWithMedia() {
  mockStore.files.set('file:///cache/p1.jpg', JPEG_1);
  mockStore.files.set('file:///cache/p2.jpg', JPEG_2);
  await photos.saveProgressPhoto('file:///cache/p1.jpg', 1000, USER);
  await photos.saveProgressPhoto('file:///cache/p2.jpg', 2000, USER);
  mockStore.files.set('file:///doc/clips/clip-a.mp4', VIDEO);
  mockClips.rows = [{
    id: 'c-1', workout_id: 'w-1', exercise_id: null, exercise_name: 'Back squat', set_number: 2,
    file: 'clip-a.mp4', duration_ms: 12000, width: null, height: null, created_at: 1700000000000,
    source: 'workout', kept_at: null, kept_reason: null,
  }];
}

function dataFileUri() {
  return [...mockStore.files.keys()].find((k) => k.startsWith('content://') && k.endsWith('Volyume app data.json'));
}

function stageRestorePick() {
  DocumentPicker.getDocumentAsync.mockResolvedValue({
    canceled: false, assets: [{ uri: dataFileUri(), size: mockStore.files.get(dataFileUri()).length }],
  });
}

// "The phone was lost or wiped": the account's photos and clips are gone. The
// SecureStore key is still there (a restore onto the same device).
async function wipeLocalMedia() {
  await photos.wipeProgressPhotoDirectoryForUser(USER);
  await require('expo-file-system/legacy').deleteAsync('file:///doc/clips/');
  mockClips.rows = [];
  photos.resetProgressPhotoStateForTests();
}

beforeEach(() => {
  mockStore.files.clear();
  mockLogs.length = 0;
  mockSecure.value = null;
  mockSecure.failRead = false;
  mockPickState.mode = 'ok';
  mockPickState.uri = 'content://tree/picked/';
  mockRestored.tables = null;
  mockRestored.calls = 0;
  mockClips.rows = [];
  mockManipSeq = 0;
  photoCrypto.resetKeyCacheForTests();
  photos.resetProgressPhotoStateForTests();
  jest.clearAllMocks();
});

describe('Back up: one action writes the data file and the media', () => {
  test('the folder holds the data file, decrypted photos, the video and an index; the 25 MB cap is unchanged', async () => {
    await setUpUserWithMedia();
    const res = await exportBackup(USER);
    expect(res.photos).toBe(2);
    expect(res.videos).toBe(1);
    expect(res.bytes).toBeGreaterThan(0);
    expect(MAX_BACKUP_BYTES).toBe(25 * 1024 * 1024);

    const root = dataFileUri().replace('Volyume app data.json', '');
    // photos are readable JPEGs in the backup (the user's own export)
    expect(mockStore.files.get(`${root}Progress photos/1000.jpg`).equals(strippedBytes(JPEG_1))).toBe(true);
    expect(mockStore.files.get(`${root}Progress photos/2000.jpg`).equals(strippedBytes(JPEG_2))).toBe(true);
    expect(mockStore.files.get(`${root}Workout videos/clip-a.mp4`).equals(VIDEO)).toBe(true);
    const index = JSON.parse(mockStore.files.get(`${root}Volyume media index.json`).toString());
    expect(index.photos.map((p) => p.name)).toEqual(['1000.jpg', '2000.jpg']);
    expect(index.clips.map((c) => c.id)).toEqual(['c-1']);
    // scan scores travel in the data file
    const data = JSON.parse(mockStore.files.get(dataFileUri()).toString());
    expect(data.sqlite.progress_scan_sessions[0].volyume_score).toBe(71);
    expect(data.media).toMatchObject({ photos: 2, videos: 1 });
    // no plain copy was left in the app cache
    // the export left no private plain copy of its own in the cache (the gallery's view copies are separate)
    expect([...mockStore.files.keys()].filter((k) => k.startsWith('file:///cache/') && !/\/(p1|p2)\.jpg$|manip-|progress_photo_view\//.test(k))).toEqual([]);
  });

  test('the key is in nothing the backup wrote, and no log line', async () => {
    await setUpUserWithMedia();
    await exportBackup(USER);
    const key = mockSecure.value;
    expect(key).toBeTruthy();
    const raw = Buffer.from(key, 'base64');
    for (const [uri, bytes] of mockStore.files.entries()) {
      if (!uri.startsWith('content://')) continue;
      expect({ uri, hit: bytes.includes(raw) || bytes.includes(Buffer.from(key)) }).toEqual({ uri, hit: false });
      expect({ uri, envelope: bytes.subarray(0, 4).toString() === 'VPE1' }).toEqual({ uri, envelope: false });
    }
    expect(mockLogs.filter((l) => l.includes(key))).toEqual([]);
  });

  test('a photo that cannot be decrypted fails the backup, never ends up in it as an unreadable file', async () => {
    await setUpUserWithMedia();
    photoCrypto.resetKeyCacheForTests();
    photos.resetProgressPhotoStateForTests();
    // the next process: the sweep takes the view copies, the key cannot be read
    await require('expo-file-system/legacy').deleteAsync(`file:///cache/progress_photo_view/`);
    mockSecure.failRead = true;
    await expect(exportBackup(USER)).rejects.toThrow(/could not be completed/i);
    await expect(exportBackup(USER)).rejects.not.toHaveProperty('code', 'cancelled');
  });

  test('cancelling the folder pick saves nothing and says so', async () => {
    await setUpUserWithMedia();
    mockPickState.mode = 'cancel';
    await expect(exportBackup(USER)).rejects.toThrow(/cancelled/i);
    // The screen tells a chosen cancel from a fault by this code (LOC-1035).
    await expect(exportBackup(USER)).rejects.toMatchObject({ code: 'cancelled' });
    expect([...mockStore.files.keys()].some((k) => k.startsWith('content://'))).toBe(false);
  });
});

describe('Restore: the matching restore brings the data and the media back', () => {
  test('after a wipe, photos, scan scores and clips come back byte-identical, photos re-encrypted', async () => {
    await setUpUserWithMedia();
    await exportBackup(USER);
    await wipeLocalMedia();
    expect([...mockStore.files.keys()].some((k) => k.startsWith(DIR))).toBe(false);
    stageRestorePick();

    const res = await importBackup(USER);

    expect(res.restored).toBe(true);
    expect(res.media).toEqual({
      photos: { added: 2, kept: 0, failed: 0 },
      videos: { added: 1, kept: 0, failed: 0 },
    });
    // photos: stored encrypted, and decrypt to exactly the backed-up bytes
    for (const [name, original] of [['1000.jpg', JPEG_1], ['2000.jpg', JPEG_2]]) {
      const stored = mockStore.files.get(`${DIR}${name}`);
      expect(stored.subarray(0, 4).toString()).toBe('VPE1');
      expect((await plainPhotoBytes(name)).equals(strippedBytes(original))).toBe(true);
    }
    // the clip file and its row
    expect(mockStore.files.get('file:///doc/clips/clip-a.mp4').equals(VIDEO)).toBe(true);
    expect(mockClips.rows.map((r) => r.id)).toEqual(['c-1']);
    // scan scores: the sessions AND the asset rows that name the photos survive
    // (without the media restore the file check would have dropped them)
    expect(mockRestored.tables.progress_scan_sessions[0].volyume_score).toBe(71);
    expect(mockRestored.tables.progress_scan_assets.map((a) => a.photo_name).sort()).toEqual(['1000.jpg', '2000.jpg']);
    expect(mockRestored.tables.progress_photo_meta).toHaveLength(2);
  });

  test('picking the parent of the backup folder works too', async () => {
    await setUpUserWithMedia();
    await exportBackup(USER);
    await wipeLocalMedia();
    stageRestorePick();
    mockPickState.uri = 'content://tree/picked/'; // the parent holds "Volyume backup <date>/"
    const res = await importBackup(USER);
    expect(res.media.photos.added).toBe(2);
  });

  test('media already on the phone is never overwritten, and the result says so', async () => {
    await setUpUserWithMedia();
    await exportBackup(USER);
    await wipeLocalMedia();
    // a newer local photo with the same name and different bytes, and a clip row that exists
    const NEWER = makeJpeg(9);
    mockStore.files.set('file:///cache/n.jpg', NEWER);
    await photos.saveProgressPhoto('file:///cache/n.jpg', 1000, USER);
    mockClips.rows = [{ id: 'c-1', workout_id: 'w-1', file: 'clip-a.mp4', source: 'workout', created_at: 1 }];
    stageRestorePick();

    const res = await importBackup(USER);

    expect(res.media.photos).toEqual({ added: 1, kept: 1, failed: 0 });
    expect(res.media.videos).toEqual({ added: 0, kept: 1, failed: 0 });
    expect((await plainPhotoBytes('1000.jpg')).equals(strippedBytes(NEWER))).toBe(true); // local one untouched
    expect((await plainPhotoBytes('2000.jpg')).equals(strippedBytes(JPEG_2))).toBe(true);
  });

  test('cancelling the folder step cancels the whole restore: nothing is written', async () => {
    await setUpUserWithMedia();
    await exportBackup(USER);
    await wipeLocalMedia();
    stageRestorePick();
    mockPickState.mode = 'cancel';
    expect(await importBackup(USER)).toEqual({ cancelled: true });
    expect(mockRestored.calls).toBe(0);
    expect([...mockStore.files.keys()].some((k) => k.startsWith(DIR))).toBe(false);
  });

  test('a folder that is not the one this backup was saved with is refused before anything is written', async () => {
    await setUpUserWithMedia();
    await exportBackup(USER);
    await wipeLocalMedia();
    stageRestorePick();
    mockPickState.uri = 'content://tree/somewhere-else/';
    await expect(importBackup(USER)).rejects.toThrow(/not the one this backup was saved with/i);
    await expect(importBackup(USER)).rejects.toMatchObject({ code: 'wrong_folder' });
    expect(mockRestored.calls).toBe(0);
  });

  test('a photo whose size no longer matches the index is not restored (and is counted as failed)', async () => {
    await setUpUserWithMedia();
    await exportBackup(USER);
    const root = dataFileUri().replace('Volyume app data.json', '');
    mockStore.files.set(`${root}Progress photos/2000.jpg`, Buffer.concat([JPEG_2, Buffer.from([1])]));
    await wipeLocalMedia();
    stageRestorePick();
    const res = await importBackup(USER);
    expect(res.media.photos).toEqual({ added: 1, kept: 0, failed: 1 });
    expect(mockStore.files.has(`${DIR}2000.jpg`)).toBe(false);
  });

  test('a path-like clip name in a hostile index is refused, not written outside the clips folder', async () => {
    await setUpUserWithMedia();
    await exportBackup(USER);
    const root = dataFileUri().replace('Volyume app data.json', '');
    const idxUri = `${root}Volyume media index.json`;
    const idx = JSON.parse(mockStore.files.get(idxUri).toString());
    idx.clips = [{ ...idx.clips[0], file: '../../SQLite/volyume.db' }];
    mockStore.files.set(idxUri, Buffer.from(JSON.stringify(idx)));
    await wipeLocalMedia();
    stageRestorePick();
    const res = await importBackup(USER);
    expect(res.media.videos).toEqual({ added: 0, kept: 0, failed: 1 });
    expect([...mockStore.files.keys()].filter((k) => k.includes('SQLite'))).toEqual([]);
  });

  test('a data-only backup (no media field) still restores and never asks for a folder', async () => {
    await setUpUserWithMedia();
    await exportBackup(USER);
    const data = JSON.parse(mockStore.files.get(dataFileUri()).toString());
    delete data.media;
    mockStore.files.set(dataFileUri(), Buffer.from(JSON.stringify(data)));
    const { Directory } = require('expo-file-system');
    Directory.pickDirectoryAsync.mockClear();
    stageRestorePick();
    const res = await importBackup(USER);
    expect(res.restored).toBe(true);
    expect(res.media).toBeNull();
    expect(Directory.pickDirectoryAsync).not.toHaveBeenCalled();
  });
});
