import * as FileSystem from 'expo-file-system/legacy';
import { base64ToBytes, copyPhotoStrippingExif, stripJpegExifBytes } from './progressPhotos';

const BASE_DIR = `${FileSystem.documentDirectory}profile_avatars/`;

function safeUserPart(userId) {
  const raw = String(userId || '');
  return /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,127}$/.test(raw) ? raw : null;
}

export function profileAvatarDir() {
  return BASE_DIR;
}

export function isProfileAvatarUriForUser(userId, uri) {
  if (!userId || typeof uri !== 'string') return false;
  if (!uri.startsWith(BASE_DIR)) return false;
  const filename = uri.slice(BASE_DIR.length);
  const safe = safeUserPart(userId);
  if (!safe) return false;
  const owner = safe.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`^${owner}_\\d+\\.jpg$`, 'i').test(filename);
}

export async function saveAvatarPhoto(userId, srcUri, previousUri = null) {
  if (!userId || !srcUri) return null;
  const owner = safeUserPart(userId);
  if (!owner) throw new Error('Invalid profile-avatar owner id');
  await FileSystem.makeDirectoryAsync(BASE_DIR, { intermediates: true }).catch(() => {});
  const dest = `${BASE_DIR}${owner}_${Date.now()}.jpg`;
  await copyPhotoStrippingExif(srcUri, dest);
  if (previousUri && previousUri !== dest && isProfileAvatarUriForUser(userId, previousUri)) {
    await FileSystem.deleteAsync(previousUri, { idempotent: true }).catch(() => {});
  }
  return dest;
}

export async function deleteAvatarPhoto(userId, uri) {
  if (!uri) return true;
  if (!isProfileAvatarUriForUser(userId, uri)) return false;
  try {
    await FileSystem.deleteAsync(uri, { idempotent: true });
    return true;
  } catch (_) {
    return false;
  }
}

export async function wipeProfileAvatarsForUser(userId) {
  const owner = safeUserPart(userId);
  if (!owner) throw new Error('wipeProfileAvatarsForUser requires a valid user id');
  const info = await FileSystem.getInfoAsync(BASE_DIR);
  if (!info?.exists) return true;
  const names = await FileSystem.readDirectoryAsync(BASE_DIR);
  const owned = names.filter((name) => isProfileAvatarUriForUser(userId, `${BASE_DIR}${name}`));
  for (const name of owned) {
    // eslint-disable-next-line no-await-in-loop
    await FileSystem.deleteAsync(`${BASE_DIR}${name}`, { idempotent: true });
  }
  const residue = await FileSystem.readDirectoryAsync(BASE_DIR);
  if (residue.some((name) => isProfileAvatarUriForUser(userId, `${BASE_DIR}${name}`))) {
    throw new Error('Profile avatar residue remains after wipe');
  }
  return true;
}

/** The side of a photo sent to Community, in pixels: sharp at the largest size it is drawn. */
export const SHARED_AVATAR_SIDE = 256;

/**
 * Let the person pick a picture and crop it to a square.
 * @returns {Promise<string|null>} its uri, or null when they changed their mind
 * @throws when this phone has no picker
 */
export async function pickSquarePhoto() {
  // eslint-disable-next-line global-require
  const ImagePicker = require('expo-image-picker');
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ImagePicker.MediaTypeOptions?.Images ?? 'Images',
    allowsEditing: true,
    aspect: [1, 1],
    quality: 0.8,
  });
  return result.canceled ? null : (result.assets?.[0]?.uri ?? null);
}

/**
 * A picture made ready to leave the phone: cut to its centre square whatever the
 * cropper gave back, 256 pixels a side, JPEG, with every EXIF field (place and
 * camera included) taken out.
 * @returns {Promise<Uint8Array>}
 */
export async function squareAvatarBytes(uri) {
  // eslint-disable-next-line global-require
  const { manipulateAsync, SaveFormat } = require('expo-image-manipulator');
  const made = [];
  try {
    // The first pass turns the picture upright, so its width and height are the ones to cut from.
    const upright = await manipulateAsync(uri, [], { compress: 1, format: SaveFormat.JPEG });
    made.push(upright.uri);
    const side = Math.min(upright.width, upright.height);
    if (!(side > 0)) throw new Error('The picture has no size');
    const small = await manipulateAsync(upright.uri, [
      { crop: { originX: Math.floor((upright.width - side) / 2), originY: Math.floor((upright.height - side) / 2), width: side, height: side } },
      { resize: { width: SHARED_AVATAR_SIDE, height: SHARED_AVATAR_SIDE } },
    ], { compress: 0.8, format: SaveFormat.JPEG });
    made.push(small.uri);
    const bytes = base64ToBytes(await FileSystem.readAsStringAsync(small.uri, { encoding: FileSystem.EncodingType.Base64 }));
    if (bytes.length < 4 || bytes[0] !== 0xFF || bytes[1] !== 0xD8) throw new Error('The picture did not become a JPEG');
    // A copy of exactly these bytes, so its buffer holds nothing else when it is sent.
    return Uint8Array.from(stripJpegExifBytes(bytes));
  } finally {
    await Promise.all(made.filter((f) => f && f !== uri)
      .map((f) => FileSystem.deleteAsync(f, { idempotent: true }).catch(() => {})));
  }
}
