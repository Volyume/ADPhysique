/**
 * A member's Community profile photo (owner ruling 2026-12-25; migrate_217).
 *
 * One small square JPEG in the private `community-avatars` bucket, at
 * `<user id>/<random id>.jpg`. A new photo is always a new path, so a phone never
 * shows an old one from its cache and the server never lets a file be changed.
 * Nobody but the member can read a file until their profile points at it.
 */
import { generateUUID } from '../uuid';
import { CommunityError, callCommunity, deleteOwnPhotos, uploadPhoto } from './transport';
import { cacheProfileCard, currentUserId } from './profile';
import { squareAvatarBytes } from '../profileAvatar';

/** Can this person add a photo? Not under 18, and not before the server knows what a photo is. */
export function canHavePhoto(me) {
  return me?.is_minor === false && !!me?.profile && 'avatar_photo' in me.profile;
}

async function pointProfileAt(path) {
  const card = await callCommunity('community_set_avatar_photo', { _path: path });
  await cacheProfileCard(card);
  return card;
}

/**
 * Crop, shrink and share a picked picture as the member's photo.
 * @param {string} uri a picture on the phone
 * @returns {Promise<object>} the profile card
 */
export async function setProfilePhoto(uri, currentPath = null) {
  const userId = currentUserId();
  if (!userId) throw new CommunityError('not_signed_in');
  const bytes = await squareAvatarBytes(uri);
  const path = `${userId}/${generateUUID()}.jpg`;
  // Anything a failed attempt left behind goes first: the server allows few files.
  await deleteOwnPhotos(userId, currentPath);
  await uploadPhoto(path, bytes);
  let card;
  try {
    card = await pointProfileAt(path);
  } catch (e) {
    await deleteOwnPhotos(userId, currentPath);
    throw e;
  }
  await deleteOwnPhotos(userId, path);
  return card;
}

/** Take the photo off the profile, then delete its file. @returns {Promise<object>} the profile card */
export async function removeProfilePhoto() {
  const card = await pointProfileAt(null);
  await deleteOwnPhotos(currentUserId());
  return card;
}
