/**
 * Community profile photos (owner ruling 2026-12-25; migrate_217): adding,
 * replacing and removing one, leaving, and what the picture is made into before
 * it leaves the phone. The storage rules are in migrate216and217.guard.test.js.
 */
jest.mock('../transport', () => ({
  callCommunity: jest.fn(),
  uploadPhoto: jest.fn(),
  deleteOwnPhotos: jest.fn(),
  deleteReportedPhoto: jest.fn(),
  CommunityError: class CommunityError extends Error {
    constructor(code) { super(code); this.code = code; }
  },
}));
const ME = '11111111-1111-4111-8111-111111111111';
const mockState = { user: { id: ME } };
jest.mock('../../../store/useAppStore', () => ({ __esModule: true, default: { getState: () => mockState } }));
jest.mock('../../errorLog', () => ({ logError: jest.fn(), logWarn: jest.fn(), logInfo: jest.fn() }));
jest.mock('expo-image-manipulator', () => ({ manipulateAsync: jest.fn(), SaveFormat: { JPEG: 'jpeg' } }));

import { Buffer } from 'buffer';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system/legacy';
import { manipulateAsync } from 'expo-image-manipulator';
import { callCommunity, deleteOwnPhotos, deleteReportedPhoto, uploadPhoto } from '../transport';
import { canHavePhoto, removeProfilePhoto, setProfilePhoto } from '../photo';
import { leaveCommunity, meCacheKey } from '../profile';
import { moderate } from '../moderation';
import { squareAvatarBytes } from '../../profileAvatar';

const segment = (marker, text) => {
  const data = Buffer.from(text, 'latin1');
  return Buffer.concat([Buffer.from([0xff, marker, 0, data.length + 2]), data]);
};
// A JPEG as a phone writes it: a place in the EXIF block, then the picture.
const JPEG = Buffer.concat([
  Buffer.from([0xff, 0xd8]), segment(0xe1, 'Exif\0\0GPS 51.5,-0.1'), segment(0xdb, 'table'), segment(0xda, 'scan'), Buffer.from([1, 2, 3, 0xff, 0xd9]),
]);

let calls;
beforeEach(() => {
  jest.clearAllMocks();
  calls = [];
  const log = (name, answer) => async (...args) => { calls.push([name, ...args]); return typeof answer === 'function' ? answer(...args) : answer; };
  callCommunity.mockReset().mockImplementation(log('rpc', (_n, p) => ({ user_id: ME, avatar_photo: p?._path ?? null })));
  uploadPhoto.mockReset().mockImplementation(log('upload'));
  deleteOwnPhotos.mockReset().mockImplementation(log('delete', true));
  deleteReportedPhoto.mockReset().mockImplementation(log('deleteReported', true));
  manipulateAsync.mockReset()
    .mockResolvedValueOnce({ uri: 'file:///tmp/upright.jpg', width: 3000, height: 4000 })
    .mockResolvedValueOnce({ uri: 'file:///tmp/small.jpg', width: 256, height: 256 });
  FileSystem.readAsStringAsync.mockResolvedValue(JPEG.toString('base64'));
});

describe('the picture that leaves the phone', () => {
  test('is the centre square at 256, compressed, with no EXIF, and its working files are deleted', async () => {
    const bytes = await squareAvatarBytes('file:///picked.jpg');
    expect(manipulateAsync.mock.calls[1]).toEqual(['file:///tmp/upright.jpg', [
      { crop: { originX: 0, originY: 500, width: 3000, height: 3000 } },
      { resize: { width: 256, height: 256 } },
    ], { compress: 0.8, format: 'jpeg' }]);
    const sent = Buffer.from(bytes).toString('latin1');
    expect(sent).not.toMatch(/Exif|GPS/);
    expect(sent).toMatch(/table[\s\S]*scan/);
    expect(bytes.buffer.byteLength).toBe(bytes.length);
    expect(FileSystem.deleteAsync.mock.calls.map((c) => c[0]).sort()).toEqual(['file:///tmp/small.jpg', 'file:///tmp/upright.jpg']);
  });

  test('anything that is not a JPEG is not sent', async () => {
    FileSystem.readAsStringAsync.mockResolvedValue(Buffer.from('PNG picture').toString('base64'));
    await expect(setProfilePhoto('file:///picked.png')).rejects.toThrow('JPEG');
    expect(uploadPhoto).not.toHaveBeenCalled();
  });
});

describe('adding, changing and removing', () => {
  test('upload to a new path in your own folder, point the profile at it, then delete the old file', async () => {
    await AsyncStorage.setItem(meCacheKey(ME), JSON.stringify({ profile: { handle: 'sam', avatar_photo: null } }));
    const old = `${ME}/old.jpg`;
    const card = await setProfilePhoto('file:///picked.jpg', old);
    const path = card.avatar_photo;
    expect(path).toMatch(new RegExp(`^${ME}/[0-9a-f-]{36}\\.jpg$`));
    expect(calls.map((c) => c.filter((x) => !(x instanceof Uint8Array)))).toEqual([
      ['delete', ME, old], ['upload', path], ['rpc', 'community_set_avatar_photo', { _path: path }], ['delete', ME, path],
    ]);
    expect(JSON.parse(await AsyncStorage.getItem(meCacheKey(ME))).profile.avatar_photo).toBe(path);
  });

  test('a refused change keeps the photo already there and deletes the new file', async () => {
    const refusal = Object.assign(new Error('rate_limited'), { code: 'rate_limited' });
    callCommunity.mockRejectedValue(refusal);
    await expect(setProfilePhoto('file:///picked.jpg', `${ME}/old.jpg`)).rejects.toBe(refusal);
    expect(calls[calls.length - 1]).toEqual(['delete', ME, `${ME}/old.jpg`]);
  });

  test('removing clears the profile before the file goes', async () => {
    await expect(removeProfilePhoto()).resolves.toMatchObject({ avatar_photo: null });
    expect(calls).toEqual([['rpc', 'community_set_avatar_photo', { _path: null }], ['delete', ME]]);
  });

  test('offered to adults only, and only once the server knows about photos', () => {
    expect(canHavePhoto({ is_minor: false, profile: { avatar_photo: null } })).toBe(true);
    expect(canHavePhoto({ is_minor: true, profile: { avatar_photo: null } })).toBe(false);
    expect(canHavePhoto({ profile: { avatar_photo: null } })).toBe(false);
    expect(canHavePhoto({ is_minor: false, profile: { handle: 'sam' } })).toBe(false);
    expect(canHavePhoto(null)).toBe(false);
  });
});

describe('when the photo has to go', () => {
  test('leaving Community deletes it, and a file that will not delete does not undo the leaving', async () => {
    await leaveCommunity();
    expect(calls).toEqual([['rpc', 'community_leave', {}], ['delete', ME]]);
    deleteOwnPhotos.mockResolvedValue(false);
    await expect(leaveCommunity()).resolves.toBeDefined();
  });

  test('a moderator clears it from the profile, then deletes the file; no other action touches it', async () => {
    await moderate('r1', 'remove_photo', null, 'u2/x.jpg');
    expect(calls.map((c) => c[0])).toEqual(['rpc', 'deleteReported']);
    deleteReportedPhoto.mockClear();
    await moderate('r1', 'hide_content', null, 'u2/x.jpg');
    expect(deleteReportedPhoto).not.toHaveBeenCalled();
    deleteReportedPhoto.mockRejectedValue(new Error('refused'));
    await expect(moderate('r1', 'remove_photo', null, 'u2/x.jpg')).resolves.toBeDefined();
  });
});
