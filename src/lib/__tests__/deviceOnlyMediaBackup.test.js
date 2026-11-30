/**
 * P0-1 (F-5 option a): "Back up first" saves this account's device-only
 * photos, videos and app data to a folder the lifter picks, and only a
 * backup proven complete counts as done (the caller deletes only after one).
 *
 * Pinned:
 *   - an Android-style content:// folder: every file is written whole into a
 *     new "Volyume backup <date time>" folder (Progress photos/, Workout
 *     videos/, Volyume app data.json);
 *   - an iOS-style file:// folder: the native copy is used;
 *   - a written file whose size does not match its source is a FAILURE, never
 *     a success;
 *   - a cancelled pick is 'cancelled'; no picker, or a picker error, is
 *     'unavailable'; nothing is written in either case;
 *   - a file that vanished since the count is reported as missing, not saved;
 *   - nothing is written to the app cache (no plaintext copy left behind).
 * The file system here is a double of the expo-file-system (~19) File and
 * Directory API already in package.json; no package is added.
 */
jest.mock('../errorLog', () => ({ logError: jest.fn(), logWarn: jest.fn(), logInfo: jest.fn() }));
jest.mock('../deviceOnlyMedia', () => ({ listDeviceOnlyPhotoFiles: jest.fn(), listDeviceOnlyAvatarFiles: jest.fn() }));

const { listDeviceOnlyPhotoFiles, listDeviceOnlyAvatarFiles } = require('../deviceOnlyMedia');
const { backUpDeviceOnlyMedia, backupFolderName } = require('../deviceOnlyMediaBackup');

function makeFs({ pickedUri = 'content://tree/picked/', sources = {}, pick = 'ok' } = {}) {
  const written = new Map();
  const ops = [];
  const join = (a, b) => (a.endsWith('/') ? `${a}${b}` : `${a}/${b}`);
  const toUri = (parts) => parts.reduce((acc, p) => {
    const s = typeof p === 'string' ? p : p.uri;
    return acc ? join(acc, s) : s;
  }, '');
  class File {
    constructor(...parts) { this.uri = toUri(parts); }
    get exists() { return this.uri in sources || written.has(this.uri); }
    get size() { return sources[this.uri] ?? written.get(this.uri) ?? 0; }
    async bytes() { ops.push(['bytes', this.uri]); return new Uint8Array(this.size); }
    write(content) {
      ops.push(['write', this.uri]);
      written.set(this.uri, typeof content === 'string' ? new TextEncoder().encode(content).length : content.length);
    }
    copy(dir) {
      ops.push(['copy', this.uri, dir.uri]);
      written.set(join(dir.uri, this.uri.slice(this.uri.lastIndexOf('/') + 1)), this.size);
    }
  }
  class Directory {
    constructor(...parts) { this.uri = toUri(parts); }
    createDirectory(name) { ops.push(['mkdir', name]); return new Directory(`${join(this.uri, name)}/`); }
    createFile(name) { const f = new File(join(this.uri, name)); written.set(f.uri, 0); return f; }
  }
  Directory.pickDirectoryAsync = jest.fn(async () => {
    if (pick === 'cancel') { const e = new Error('File picking was cancelled by the user'); e.code = 'ERR_FILE_PICKING_CANCELLED'; throw e; }
    if (pick === 'error') throw new Error('No activity found to handle intent');
    return new Directory(pickedUri);
  });
  return { fsApi: { File, Directory }, written, ops };
}

const PHOTO = '/doc/progress_photos/users/u-1/';
const NOW = new Date(2026, 10, 16, 14, 5, 9).getTime();
const photos = [
  { name: '1700000000001.jpg', uri: `${PHOTO}1700000000001.jpg` },
  { name: '1700000000002.jpg', uri: `${PHOTO}1700000000002.jpg` },
];
const videos = ['/doc/clips/c1.mp4', '/doc/clips/c2.mov'];
const sources = {
  [photos[0].uri]: 2000, [photos[1].uri]: 3000, [videos[0]]: 90000, [videos[1]]: 50000,
};
const opts = (fs, extra = {}) => ({
  fsApi: fs.fsApi,
  nowMs: NOW,
  listVideos: async () => videos,
  buildAppData: async () => '{"format":"volyume-backup"}',
  ...extra,
});

beforeEach(() => {
  listDeviceOnlyPhotoFiles.mockReset().mockResolvedValue(photos);
  listDeviceOnlyAvatarFiles.mockReset().mockResolvedValue([]);
});

test('the folder name is dated in local time with no characters a file system refuses', () => {
  expect(backupFolderName(NOW)).toBe('Volyume backup 2026-11-16 14-05-09');
  expect(backupFolderName(NOW)).not.toMatch(/[:/\\]/);
});

test('Android-style folder: every file is written whole and verified', async () => {
  const fs = makeFs({ sources });
  const r = await backUpDeviceOnlyMedia('u-1', opts(fs));
  expect(r).toEqual({ ok: true, photos: 2, videos: 2, avatars: 0, missing: 0 });
  const root = 'content://tree/picked/Volyume backup 2026-11-16 14-05-09/';
  expect(fs.written.get(`${root}Progress photos/1700000000001.jpg`)).toBe(2000);
  expect(fs.written.get(`${root}Progress photos/1700000000002.jpg`)).toBe(3000);
  expect(fs.written.get(`${root}Workout videos/c1.mp4`)).toBe(90000);
  expect(fs.written.get(`${root}Workout videos/c2.mov`)).toBe(50000);
  expect(fs.written.get(`${root}Volyume app data.json`)).toBeGreaterThan(0);
  // The native copy cannot write into a content:// tree, so it is not used.
  expect(fs.ops.some(([op]) => op === 'copy')).toBe(false);
});

test('iOS-style folder: the native copy is used', async () => {
  const fs = makeFs({ sources, pickedUri: 'file:///private/var/mobile/Picked/' });
  const r = await backUpDeviceOnlyMedia('u-1', opts(fs));
  expect(r.ok).toBe(true);
  expect(fs.ops.filter(([op]) => op === 'copy')).toHaveLength(4);
  expect(fs.ops.some(([op]) => op === 'bytes')).toBe(false);
});

test('a file that does not land whole is a failure, never a success', async () => {
  const fs = makeFs({ sources });
  const { File } = fs.fsApi;
  const write = File.prototype.write;
  File.prototype.write = function short(content) {
    write.call(this, this.uri.endsWith('c2.mov') ? new Uint8Array(10) : content);
  };
  const r = await backUpDeviceOnlyMedia('u-1', opts(fs));
  expect(r).toEqual({ ok: false, reason: 'failed', photos: 2, videos: 1, avatars: 0 });
});

test('an app data file that cannot be written is a failure', async () => {
  const fs = makeFs({ sources });
  const r = await backUpDeviceOnlyMedia('u-1', opts(fs, {
    buildAppData: async () => { throw new Error('backup read failed'); },
  }));
  expect(r.ok).toBe(false);
  expect(r.reason).toBe('failed');
});

test('a cancelled pick writes nothing', async () => {
  const fs = makeFs({ sources, pick: 'cancel' });
  expect(await backUpDeviceOnlyMedia('u-1', opts(fs))).toEqual({ ok: false, reason: 'cancelled' });
  expect(fs.written.size).toBe(0);
});

test('a picker that cannot open, or no picker at all, is unavailable', async () => {
  const fs = makeFs({ sources, pick: 'error' });
  expect(await backUpDeviceOnlyMedia('u-1', opts(fs))).toEqual({ ok: false, reason: 'unavailable' });
  expect(await backUpDeviceOnlyMedia('u-1', opts(fs, { fsApi: { File: fs.fsApi.File, Directory: {} } })))
    .toEqual({ ok: false, reason: 'unavailable' });
  expect(fs.written.size).toBe(0);
});

test('a file gone since the count is reported missing, not saved', async () => {
  const trimmed = { ...sources };
  delete trimmed[videos[1]];
  const fs = makeFs({ sources: trimmed });
  const r = await backUpDeviceOnlyMedia('u-1', opts(fs));
  expect(r).toEqual({ ok: true, photos: 2, videos: 1, avatars: 0, missing: 1 });
});

test('nothing is written to the app cache', async () => {
  const fs = makeFs({ sources });
  await backUpDeviceOnlyMedia('u-1', opts(fs));
  for (const uri of fs.written.keys()) expect(uri).toMatch(/^content:\/\/tree\/picked\//);
});

test('no signed-in user backs up nothing', async () => {
  const fs = makeFs({ sources });
  expect((await backUpDeviceOnlyMedia(null, opts(fs))).ok).toBe(false);
  expect(fs.fsApi.Directory.pickDirectoryAsync).not.toHaveBeenCalled();
});

test('the profile picture is saved into "Profile picture/" and verified', async () => {
  const avatar = { name: 'u-1_1700000000003.jpg', uri: '/doc/profile_avatars/u-1_1700000000003.jpg' };
  listDeviceOnlyAvatarFiles.mockResolvedValue([avatar]);
  const fs = makeFs({ sources: { ...sources, [avatar.uri]: 1500 } });
  const r = await backUpDeviceOnlyMedia('u-1', opts(fs));
  expect(r).toEqual({ ok: true, photos: 2, videos: 2, avatars: 1, missing: 0 });
  const root = 'content://tree/picked/Volyume backup 2026-11-16 14-05-09/';
  expect(fs.written.get(`${root}Profile picture/u-1_1700000000003.jpg`)).toBe(1500);
});

test('a profile picture that does not land whole is a failure', async () => {
  const avatar = { name: 'u-1_1700000000003.jpg', uri: '/doc/profile_avatars/u-1_1700000000003.jpg' };
  listDeviceOnlyAvatarFiles.mockResolvedValue([avatar]);
  const fs = makeFs({ sources: { ...sources, [avatar.uri]: 1500 } });
  const { File } = fs.fsApi;
  const write = File.prototype.write;
  File.prototype.write = function short(content) {
    write.call(this, this.uri.endsWith('u-1_1700000000003.jpg') ? new Uint8Array(3) : content);
  };
  const r = await backUpDeviceOnlyMedia('u-1', opts(fs));
  expect(r.ok).toBe(false);
  expect(r.reason).toBe('failed');
});

test('a picture-only account backs up its picture and the app data', async () => {
  listDeviceOnlyPhotoFiles.mockResolvedValue([]);
  const avatar = { name: 'u-1_1700000000003.jpg', uri: '/doc/profile_avatars/u-1_1700000000003.jpg' };
  listDeviceOnlyAvatarFiles.mockResolvedValue([avatar]);
  const fs = makeFs({ sources: { [avatar.uri]: 1500 } });
  const r = await backUpDeviceOnlyMedia('u-1', opts(fs, { listVideos: async () => [] }));
  expect(r).toEqual({ ok: true, photos: 0, videos: 0, avatars: 1, missing: 0 });
});
