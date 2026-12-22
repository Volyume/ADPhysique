/**
 * P0-1 acceptance criterion 3: the wipe is a deliberate privacy control, and
 * telling the truth about it must not change it. The wipe step list and every
 * step it calls are pinned BYTE-IDENTICAL to the baseline the work started
 * from (942a44e0d3b282c3f25a9073a95e56c95f956e08), as SHA-256 of their
 * source text:
 *   - wipeAllUserData (the step list), wipeAllUserDataWithRetry and
 *     verifyUserWipeClean (the fail-closed retry and its verify pass);
 *   - the table lists the wipe walks (WIPE_DIRECT_TABLES,
 *     FATAL_LOCAL_WIPE_TABLES, PARTNER_LOCAL_WIPE_TABLES);
 *   - the file steps it calls (deleteAllClipsForUser,
 *     wipeProgressPhotoDirectoryForUser, purgeSnapshots);
 *   - the sign-out pipeline (clearAuthStateForSignOut), signOutGuard.js
 *     (which must still stop a wipe that would lose unsynced rows) and
 *     deviceWipe.js, unchanged as whole files or functions.
 * A failure here means a change reached the wipe. That is a founder-level
 * change to a privacy control and needs its own decision; it is never fixed
 * by updating a hash in this file.
 *
 * Decision D247 (2026-12-22, under the founder's standing delegation): two
 * hashes moved, and both changes only widen the wipe. WIPE_DIRECT_TABLES
 * gained the three tracker sync tables (tracker_samples, tracker_links,
 * tracker_state), so a wipe also removes what was read from the health store.
 * clearAuthStateForSignOut now lets a tracker sync run finish and switches off
 * the health store's wake-ups before the wipe. Nothing was removed from either.
 */
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const read = (rel) => fs.readFileSync(path.resolve(__dirname, '..', '..', rel), 'utf8');
const sha = (s) => crypto.createHash('sha256').update(s, 'utf8').digest('hex');

function fnSource(src, signature) {
  const start = src.indexOf(signature);
  if (start === -1) throw new Error(`missing: ${signature}`);
  const end = src.indexOf('\n}\n', start);
  return src.slice(start, end + 3);
}

function listSource(src, signature) {
  const start = src.indexOf(signature);
  if (start === -1) throw new Error(`missing: ${signature}`);
  const end = src.indexOf('\n]', start);
  return src.slice(start, end + 2);
}

function storeActionSource(src, signature) {
  const start = src.indexOf(signature);
  if (start === -1) throw new Error(`missing: ${signature}`);
  const end = src.indexOf('\n  },\n', start);
  return src.slice(start, end + 5);
}

const DB = read('lib/database.js');

test.each([
  ['wipeAllUserData', () => fnSource(DB, 'export async function wipeAllUserData(userId) {'),
    '3a8ad294eb32d18b3882cce759fca3c624690e8a8a000a193cb99b1adafddefe'],
  ['wipeAllUserDataWithRetry', () => fnSource(DB, 'export async function wipeAllUserDataWithRetry('),
    'c6fbf9ad32bcc402368b021c951ab988d59dc2ab376dd90b6fed18a444c1cc2c'],
  ['verifyUserWipeClean', () => fnSource(DB, 'export async function verifyUserWipeClean(userId) {'),
    '919e8e839df3bde2b871939661494c3e2bc8a74b920815be3e35096512e0a11f'],
  ['WIPE_DIRECT_TABLES', () => listSource(DB, 'export const WIPE_DIRECT_TABLES = ['),
    '4318140d0682b9e5c0266d0fb29523dc5e328c2083ad233b4ec50c9c8ebc9336'],
  ['FATAL_LOCAL_WIPE_TABLES', () => listSource(DB, 'export const FATAL_LOCAL_WIPE_TABLES = new Set(['),
    'b44b850cd100bd45e0d40e6ae13d59906c42c6700986ecdff787b79506bcd426'],
  ['PARTNER_LOCAL_WIPE_TABLES', () => listSource(DB, 'const PARTNER_LOCAL_WIPE_TABLES = ['),
    '853035f2e48d6dc1cadc9982459438afb6a02d6766ba3b08d0f21b12b4ca0b29'],
  ['deleteAllClipsForUser', () => fnSource(read('lib/clips/store.js'), 'export async function deleteAllClipsForUser(userId) {'),
    '384e0709c04d1352196e023a34621c965143fd2bb01d6f0cca593b3afd187cec'],
  ['wipeProgressPhotoDirectoryForUser', () => fnSource(read('lib/progressPhotos.js'), 'export async function wipeProgressPhotoDirectoryForUser(userId) {'),
    '0ffe0b67a1e052e797849d5d5342c5df0551addeef4ca38d661a61896e385c7d'],
  ['purgeSnapshots', () => fnSource(read('lib/dbSnapshot.js'), 'export async function purgeSnapshots('),
    'fdbb38dd84cb42fe3652fb4f499b3843f6b299f3a5d1cb57e5d5d2b6e94e90ca'],
  // Re-recorded 2026-12-01 (LOC-809 / LOC-847, CEO ruling LOC-848): sign-out also clears community.count, the Community badge count Step 4 added. Nothing else in the function changed.
  ['clearAuthStateForSignOut', () => storeActionSource(read('store/useAppStore.js'), '  clearAuthStateForSignOut: async ('),
    'f4fd231f55e77e8af8585efb30d1b8bc9ca842606c07b6f418868be21980b774'],
  ['signOutGuard.js', () => read('lib/sync/signOutGuard.js'),
    '37a8c668957c4a1ead308a60bc03ded13fb18826b5a59cb8afb7269bab211914'],
  ['deviceWipe.js', () => read('lib/deviceWipe.js'),
    'b74388ea76e5481c2b31e5c130a89a77b0d1933bb1a980eb2db58db6f85a6e63'],
])('%s is byte-identical to the baseline', (_name, source, expected) => {
  expect(sha(source())).toBe(expected);
});

test('the wipe still deletes the clip files, the photo folder and the snapshots, each fail-closed', () => {
  const wipe = fnSource(DB, 'export async function wipeAllUserData(userId) {');
  expect(wipe).toMatch(/deleteAllClipsForUser\(userId\)[\s\S]*?e\.wipeStep = 'clip_files';\s*\n\s*throw e;/);
  expect(wipe).toMatch(/wipeProgressPhotoDirectoryForUser\(userId\)[\s\S]*?e\.wipeStep = 'photo_files';\s*\n\s*throw e;/);
  expect(wipe).toMatch(/purgeSnapshots\(\)[\s\S]*?e\.wipeStep = 'snapshots';\s*\n\s*throw e;/);
});
