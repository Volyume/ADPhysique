/**
 * P0-1 (A-10, F-5 option a): the one shared helper that counts what exists
 * only on this phone and words it. Every sign-out, delete-account,
 * consent-withdrawal and account-switch confirmation reads it, so its copy
 * rules are pinned here once:
 *   - plurals read correctly ("1 scan", "2 scans") and a kind with none is
 *     not mentioned;
 *   - the list joins "A", "A and B", "A, B and C" (the F-5 wording);
 *   - one item takes "is / it", several take "are / them";
 *   - nothing device-only (and a clean read) gives null, so the caller keeps
 *     its standing copy;
 *   - a read that fails is never "none": the caution copy names what MAY be
 *     lost and never claims the cloud holds it;
 *   - the account-switch sentence never shows the other account's figures.
 * The counting itself runs against real SQLite in
 * src/hooks/__tests__/useAccountActions.deviceOnlyMedia.test.js; here the
 * database is a double so each read failure can be forced.
 */
jest.mock('../database', () => ({ db: jest.fn() }));
jest.mock('../errorLog', () => ({ logError: jest.fn(), logWarn: jest.fn(), logInfo: jest.fn() }));
jest.mock('expo-file-system/legacy', () => ({
  documentDirectory: '/doc/',
  getInfoAsync: jest.fn(async () => ({ exists: false })),
  readDirectoryAsync: jest.fn(async () => []),
}));

const FileSystem = require('expo-file-system/legacy');
const { db } = require('../database');
const {
  countDeviceOnlyMedia, hasDeviceOnlyMedia, deviceOnlyMediaList, deviceOnlyMediaWarning,
  accountSwitchMediaWarning, signOutRowNote, listDeviceOnlyPhotoFiles,
  countDeviceOnlyVideos, clearHistoryVideoNote, listDeviceOnlyAvatarFiles,
} = require('../deviceOnlyMedia');

const c = (photos, scans, videos, unknown = false, avatars = 0) => ({ photos, scans, videos, avatars, unknown });

describe('the list', () => {
  test.each([
    [c(14, 3, 2), '14 progress photos, 3 scans and 2 workout videos'],
    [c(1, 1, 1), '1 progress photo, 1 scan and 1 workout video'],
    [c(2, 0, 1), '2 progress photos and 1 workout video'],
    [c(0, 1, 0), '1 scan'],
    [c(0, 0, 3), '3 workout videos'],
    [c(0, 0, 0), ''],
    [c(0, 0, 0, false, 1), '1 profile picture'],
    [c(14, 3, 2, false, 1), '14 progress photos, 3 scans, 2 workout videos and 1 profile picture'],
    [c(0, 1, 0, false, 2), '1 scan and 2 profile pictures'],
  ])('%j -> "%s"', (counts, expected) => {
    expect(deviceOnlyMediaList(counts)).toBe(expected);
  });
});

describe('the warning (F-5 wording)', () => {
  test('the founder\'s example reads exactly as proposed', () => {
    expect(deviceOnlyMediaWarning(c(14, 3, 2), 'signOut')).toBe(
      'Your 14 progress photos, 3 scans and 2 workout videos are only on this phone. Signing out deletes them. Back them up first.',
    );
  });
  test('one item takes "is" and "it"', () => {
    expect(deviceOnlyMediaWarning(c(0, 1, 0), 'signOut')).toBe(
      'Your 1 scan is only on this phone. Signing out deletes it. Back it up first.',
    );
  });
  test('the verb follows the action', () => {
    expect(deviceOnlyMediaWarning(c(2, 0, 0), 'deleteAccount')).toBe(
      'Your 2 progress photos are only on this phone. Deleting your account deletes them. Back them up first.',
    );
    expect(deviceOnlyMediaWarning(c(0, 0, 1), 'withdrawConsent')).toBe(
      'Your 1 workout video is only on this phone. Withdrawing consent deletes it. Back it up first.',
    );
  });
  test('nothing device-only gives null, so the standing copy stays', () => {
    expect(deviceOnlyMediaWarning(c(0, 0, 0), 'signOut')).toBeNull();
    expect(hasDeviceOnlyMedia(c(0, 0, 0))).toBe(false);
  });
  test('a profile picture alone is device-only: the warning is taken, not null', () => {
    expect(hasDeviceOnlyMedia(c(0, 0, 0, false, 1))).toBe(true);
    expect(deviceOnlyMediaWarning(c(0, 0, 0, false, 1), 'signOut')).toBe(
      'Your 1 profile picture is only on this phone. Signing out deletes it. Back it up first.',
    );
    expect(deviceOnlyMediaWarning(c(2, 0, 0, false, 1), 'deleteAccount')).toBe(
      'Your 2 progress photos and 1 profile picture are only on this phone. Deleting your account deletes them. Back them up first.',
    );
  });
  test('a counts object from before the profile picture was counted still reads as before', () => {
    expect(hasDeviceOnlyMedia({ photos: 0, scans: 0, videos: 0, unknown: false })).toBe(false);
    expect(deviceOnlyMediaWarning({ photos: 1, scans: 0, videos: 0, unknown: false }, 'signOut'))
      .toBe('Your 1 progress photo is only on this phone. Signing out deletes it. Back it up first.');
  });
  test('an unknown count is never "none" and never claims the cloud holds it', () => {
    const text = deviceOnlyMediaWarning(c(0, 0, 0, true), 'signOut');
    expect(text).toBe(
      'Any progress photos, scans, workout videos and profile pictures you have are only on this phone. Signing out deletes them. Back them up first.',
    );
    expect(deviceOnlyMediaWarning(null, 'signOut')).toBe(text);
    expect(text).not.toMatch(/cloud/i);
  });
  test('no copy uses an em dash (CLAUDE.md user-facing rule)', () => {
    for (const s of [
      deviceOnlyMediaWarning(c(3, 2, 1), 'signOut'),
      deviceOnlyMediaWarning(null, 'deleteAccount'),
      accountSwitchMediaWarning(c(1, 0, 1)),
      signOutRowNote(c(1, 1, 1)),
    ]) expect(s).not.toMatch(/—/);
  });
});

describe('the Account screen row note', () => {
  test('counts when known, caution when unknown, null when none', () => {
    expect(signOutRowNote(c(2, 1, 0))).toBe(
      'Ends this session and deletes the 2 progress photos and 1 scan kept only on this phone.',
    );
    expect(signOutRowNote(c(0, 0, 0, true))).toBe(
      'Ends this session and deletes any progress photos, scans, workout videos and profile pictures kept only on this phone.',
    );
    expect(signOutRowNote(c(0, 0, 0, false, 1))).toBe(
      'Ends this session and deletes the 1 profile picture kept only on this phone.',
    );
    expect(signOutRowNote(c(0, 0, 0))).toBeNull();
  });
});

describe('the account-switch sentence', () => {
  test('names only the kinds present and never shows the other account\'s figures', () => {
    const text = accountSwitchMediaWarning(c(14, 0, 2));
    expect(text).toBe(
      "The other account's progress photos and workout videos are only on this phone and were never in the cloud. Switching deletes them. To keep them, keep this device's data, sign in to that account and back them up first.",
    );
    expect(text).not.toMatch(/\d/);
  });
  test('unknown names every kind as a possibility; none gives null', () => {
    expect(accountSwitchMediaWarning(c(0, 0, 0, true))).toMatch(/^Any progress photos, scans, workout videos and profile pictures the other account has are only on this phone/);
    expect(accountSwitchMediaWarning(c(0, 0, 0, false, 1))).toMatch(/^The other account's profile pictures are only on this phone/);
    expect(accountSwitchMediaWarning(c(0, 0, 0))).toBeNull();
  });
});

describe('countDeviceOnlyMedia', () => {
  const PHOTO_DIR = '/doc/progress_photos/users/u-1/';
  function fakeDb(answer) {
    db.mockResolvedValue({ getFirstAsync: jest.fn(async (sql) => answer(sql)) });
  }
  beforeEach(() => {
    FileSystem.getInfoAsync.mockReset().mockResolvedValue({ exists: false });
    FileSystem.readDirectoryAsync.mockReset().mockResolvedValue([]);
  });

  test('counts photo files, visible scans and videos', async () => {
    FileSystem.getInfoAsync.mockResolvedValue({ exists: true });
    FileSystem.readDirectoryAsync.mockResolvedValue(['1700000000001.jpg', '1700000000002.jpg', 'owner.txt']);
    fakeDb((sql) => (/progress_scan_sessions/.test(sql) ? { n: 3 } : { n: 2 }));
    expect(await countDeviceOnlyMedia('u-1')).toEqual(c(2, 3, 2));
    expect(FileSystem.readDirectoryAsync).toHaveBeenCalledWith(PHOTO_DIR);
  });

  test('the scan count uses the visible-scan rule (not a draft, every pose taken)', async () => {
    const seen = [];
    fakeDb((sql) => { seen.push(sql); return { n: 0 }; });
    await countDeviceOnlyMedia('u-1');
    const scanSql = seen.find((s) => /progress_scan_sessions/.test(s));
    expect(scanSql).toMatch(/status != 'draft'/);
    expect(scanSql).toMatch(/required_poses_complete = 1/);
  });

  test('a missing table (older schema) is zero, not unknown', async () => {
    fakeDb(() => { throw new Error('no such table: workout_clips'); });
    expect(await countDeviceOnlyMedia('u-1')).toEqual(c(0, 0, 0));
  });

  test('any other failure is unknown', async () => {
    fakeDb(() => { throw new Error('database is locked'); });
    expect((await countDeviceOnlyMedia('u-1')).unknown).toBe(true);
  });

  test('a photo folder that cannot be read is unknown', async () => {
    FileSystem.getInfoAsync.mockResolvedValue({ exists: true });
    FileSystem.readDirectoryAsync.mockRejectedValue(new Error('EIO'));
    fakeDb(() => ({ n: 0 }));
    expect((await countDeviceOnlyMedia('u-1')).unknown).toBe(true);
  });

  test('counts this account\'s profile picture files and no one else\'s', async () => {
    FileSystem.getInfoAsync.mockImplementation(async (p) => ({ exists: p === '/doc/profile_avatars/' }));
    FileSystem.readDirectoryAsync.mockImplementation(async (p) => (
      p === '/doc/profile_avatars/' ? ['u-1_1700000000001.jpg', 'u-2_1700000000002.jpg', 'u-1.txt'] : []
    ));
    fakeDb(() => ({ n: 0 }));
    expect(await countDeviceOnlyMedia('u-1')).toEqual(c(0, 0, 0, false, 1));
    expect(await listDeviceOnlyAvatarFiles('u-1')).toEqual([
      { name: 'u-1_1700000000001.jpg', uri: '/doc/profile_avatars/u-1_1700000000001.jpg' },
    ]);
  });

  test('a profile picture folder that cannot be read is unknown, never none', async () => {
    FileSystem.getInfoAsync.mockImplementation(async (p) => ({ exists: p === '/doc/profile_avatars/' }));
    FileSystem.readDirectoryAsync.mockImplementation(async (p) => {
      if (p === '/doc/profile_avatars/') throw new Error('EIO');
      return [];
    });
    fakeDb(() => ({ n: 0 }));
    expect((await countDeviceOnlyMedia('u-1')).unknown).toBe(true);
  });

  test('no signed-in user counts nothing', async () => {
    expect(await countDeviceOnlyMedia(null)).toEqual(c(0, 0, 0));
    expect(db).not.toHaveBeenCalledWith(expect.anything());
  });

  test('photo files are listed oldest first with their full uri', async () => {
    FileSystem.getInfoAsync.mockResolvedValue({ exists: true });
    FileSystem.readDirectoryAsync.mockResolvedValue(['1700000000009.jpg', 'x.jpg', '1700000000001.jpg']);
    expect(await listDeviceOnlyPhotoFiles('u-1')).toEqual([
      { name: '1700000000001.jpg', uri: `${PHOTO_DIR}1700000000001.jpg` },
      { name: '1700000000009.jpg', uri: `${PHOTO_DIR}1700000000009.jpg` },
    ]);
  });
});

describe('Clear workout history video sentence', () => {
  test('names the count with the right plural and verb', () => {
    expect(clearHistoryVideoNote({ videos: 3, unknown: false }))
      .toBe('The 3 workout videos kept only on this phone are deleted too.');
    expect(clearHistoryVideoNote({ videos: 1, unknown: false }))
      .toBe('The 1 workout video kept only on this phone is deleted too.');
  });
  test('none with a clean read gives null; a failed read is never none', () => {
    expect(clearHistoryVideoNote({ videos: 0, unknown: false })).toBeNull();
    expect(clearHistoryVideoNote({ videos: 0, unknown: true }))
      .toBe('Any workout videos kept only on this phone are deleted too.');
    expect(clearHistoryVideoNote(undefined)).toMatch(/^Any workout videos/);
  });
  test('countDeviceOnlyVideos reads this account only, and a failure is unknown', async () => {
    const getFirstAsync = jest.fn(async () => ({ n: 4 }));
    db.mockResolvedValue({ getFirstAsync });
    await expect(countDeviceOnlyVideos('u-1')).resolves.toEqual({ videos: 4, unknown: false });
    expect(getFirstAsync).toHaveBeenCalledWith(expect.stringContaining('workout_clips'), ['u-1']);
    db.mockResolvedValue({ getFirstAsync: jest.fn(async () => { throw new Error('locked'); }) });
    await expect(countDeviceOnlyVideos('u-1')).resolves.toEqual({ videos: 0, unknown: true });
    db.mockResolvedValue({ getFirstAsync: jest.fn(async () => { throw new Error('no such table: workout_clips'); }) });
    await expect(countDeviceOnlyVideos('u-1')).resolves.toEqual({ videos: 0, unknown: false });
    await expect(countDeviceOnlyVideos(null)).resolves.toEqual({ videos: 0, unknown: false });
  });
  test('no em dash', () => {
    expect(clearHistoryVideoNote({ videos: 2, unknown: false })).not.toMatch(/\u2014/);
  });
});
