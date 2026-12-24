/**
 * P0-1 acceptance criterion 5: every entry point that leads to the account
 * wipe tells the truth from ONE shared helper (src/lib/deviceOnlyMedia.js).
 *
 * The class this guards against: a confirmation that runs the wipe while
 * saying, or implying, that everything is safe in the cloud. Progress photos,
 * scans and workout videos are never synced, so every path to
 * wipeAllUserData deletes them.
 *
 * Pinned:
 *   1. The only non-test files that call the wipe or the sign-out pipeline
 *      are the four known ones. A NEW caller fails here until it reads the
 *      helper and is added below with its reason.
 *   2. The sign-out pipeline (clearAuthStateForSignOut) is reached only from
 *      useAccountActions, whose three confirmations each read the count
 *      BEFORE their first confirmation is shown.
 *   3. "Your data is safe in the cloud" appears once, in the branch reached
 *      only when the helper found nothing device-only.
 *   4. The account switch (RootNavigator) reads the helper before its prompt.
 *   5. The Account screen's Sign out row reads the helper.
 *   6. Every caller of deleteAllClipsForUser (which deletes the videos kept
 *      only on this phone) is either inside the wipe, the explicit "Delete
 *      all videos" button whose own confirmation says so, or the Clear
 *      workout history confirmation, which reads the helper first.
 *   7. The profile picture (device-only, wiped at sign-out) is counted by the
 *      helper with the same owner test the wipe uses, and wipeProfileAvatarsForUser
 *      has no caller outside the account wipe.
 *   8. No other file words device-only media on its own ("only on this
 *      phone"), so the counts and plurals cannot drift between surfaces.
 */
const fs = require('fs');
const path = require('path');

const SRC = path.resolve(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(SRC, rel), 'utf8');

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === '__tests__' || entry.name === 'node_modules') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (/\.js$/.test(entry.name)) out.push(full);
  }
  return out;
}

const FILES = walk(SRC).map((f) => ({ rel: path.relative(SRC, f).split(path.sep).join('/'), text: fs.readFileSync(f, 'utf8') }));

// Source lines that are code, not comments.
function codeLines(text) {
  return text.split('\n').map((line) => line.trim())
    .filter((t) => !(t.startsWith('//') || t.startsWith('*') || t.startsWith('/*')));
}

// Calls, not mentions: an identifier followed by "(" outside a comment line.
function calls(text, name) {
  return codeLines(text).some((t) => {
    return new RegExp(`\\b${name}\\(`).test(t)
      && !new RegExp(`function ${name}\\(`).test(t)
      && !new RegExp(`${name}: async \\(`).test(t);
  });
}

const KNOWN_WIPE_CALLERS = {
  // The definitions (wipeAllUserDataWithRetry calls wipeAllUserData).
  'lib/database.js': 'definition',
  // The sign-out pipeline; reached only from useAccountActions (pinned below).
  'store/useAppStore.js': 'pipeline',
  // Sign-out, delete account, consent withdrawal: read the helper (pinned below).
  'hooks/useAccountActions.js': 'reads the helper',
  // The account switch: reads the helper (pinned below).
  'navigation/RootNavigator.js': 'reads the helper',
};

test('only the known files call the wipe or the sign-out pipeline', () => {
  const callers = FILES
    .filter(({ text }) => calls(text, 'wipeAllUserDataWithRetry')
      || calls(text, 'wipeAllUserData')
      || calls(text, 'clearAuthStateForSignOut'))
    .map(({ rel }) => rel)
    .sort();
  expect(callers).toEqual(Object.keys(KNOWN_WIPE_CALLERS).sort());
});

test('the sign-out pipeline is reached only from useAccountActions', () => {
  const callers = FILES
    .filter(({ text }) => calls(text, 'clearAuthStateForSignOut'))
    .map(({ rel }) => rel);
  // useAppStore only DEFINES it (the definition line is not a call).
  expect(callers).toEqual(['hooks/useAccountActions.js']);
});

describe('useAccountActions: each confirmation reads the helper first', () => {
  const HOOK = read('hooks/useAccountActions.js');
  const body = (sig, endSig) => {
    const start = HOOK.indexOf(sig);
    const end = HOOK.indexOf(endSig, start + sig.length);
    expect(start).toBeGreaterThan(-1);
    expect(end).toBeGreaterThan(start);
    return HOOK.slice(start, end);
  };

  test('imports the shared helper', () => {
    // RE-ANCHORED (LOC-870, F-003): delete account and withdrawal read the
    // shared accountRemovalNote (the media warning, or the standing backup note
    // when there is none) so both always offer "Back up first".
    expect(HOOK).toMatch(/import \{ countDeviceOnlyMedia, deviceOnlyMediaWarning, accountRemovalNote \} from '\.\.\/lib\/deviceOnlyMedia';/);
  });

  test.each([
    ['sign-out', 'async function handleSignOut()', 'async function performSignOut()', "'signOut'", "'Sign out?'"],
    ['delete account', 'async function handleDeleteAccount()', 'function confirmDeleteAccount()', "'deleteAccount'", "'Delete account?'"],
    ['consent withdrawal', 'async function handleWithdrawConsent()', '\n  return {', "'withdrawConsent'", "'Withdraw health-data consent?'"],
  ])('%s', (_name, sig, endSig, action, title) => {
    const b = body(sig, endSig);
    const reader = action === "'signOut'" ? 'deviceOnlyMediaWarning' : 'accountRemovalNote';
    const countAt = b.indexOf(`${reader}(await countDeviceOnlyMedia(user?.id), ${action})`);
    const confirmAt = b.indexOf(title);
    expect(countAt).toBeGreaterThan(-1);
    expect(confirmAt).toBeGreaterThan(countAt);
    expect(b).toMatch(/text: 'Back up first', onPress: \(\) => backUpFirst\(/);
  });

  test('"safe in the cloud" is said once, only after the helper found nothing', () => {
    const all = FILES.filter(({ text }) => /safe in the cloud/i.test(codeLines(text).join('\n')));
    expect(all.map(({ rel }) => rel)).toEqual(['hooks/useAccountActions.js']);
    const b = body('async function handleSignOut()', 'async function performSignOut()');
    const guardAt = b.indexOf('if (mediaWarning) {');
    const returnAt = b.indexOf('return;', guardAt);
    const claimAt = b.indexOf("'Your data is safe in the cloud.");
    expect(guardAt).toBeGreaterThan(-1);
    expect(returnAt).toBeGreaterThan(guardAt);
    expect(claimAt).toBeGreaterThan(returnAt);
  });
});

test('the account switch reads the helper before its prompt', () => {
  const NAV = read('navigation/RootNavigator.js');
  const start = NAV.indexOf('chooseAccountSwitch: async (previousUid) => {');
  expect(start).toBeGreaterThan(-1);
  const block = NAV.slice(start, NAV.indexOf('beginAccountEpoch:', start));
  const countAt = block.indexOf('accountSwitchMediaWarning(await countDeviceOnlyMedia(previousUid))');
  const promptAt = block.indexOf("'You\\'re signing in to a different account'");
  expect(countAt).toBeGreaterThan(-1);
  expect(promptAt).toBeGreaterThan(countAt);
  expect(block).toMatch(/\+ \(mediaWarning \? `\\n\\n\$\{mediaWarning\}` : ''\)/);
});

test('the Account screen Sign out row reads the helper', () => {
  const SCREEN = read('screens/SettingsAccountScreen.js');
  expect(SCREEN).toMatch(/import \{ countDeviceOnlyMedia, signOutRowNote \} from '\.\.\/lib\/deviceOnlyMedia';/);
  // Re-pointed (QA return on 43d2a9d91): the standing line is still reached
  // only when the read came back with nothing device-only (null). Before the
  // count has been read (undefined) the row says only "Ends this session.", so
  // no claim that the data is safe is ever shown while the answer is unknown.
  expect(SCREEN).toMatch(/useState\(undefined\)/);
  expect(SCREEN).toMatch(
    /sub=\{signOutNote === undefined \? 'Ends this session\.' : \(signOutNote \?\? 'Ends this session after your local data is safe\.'\)\}/,
  );
  expect(SCREEN.match(/local data is safe/g)).toHaveLength(1); // the one string
});

const KNOWN_CLIP_DELETERS = {
  // (lib/clips/store.js only DEFINES it; a definition is not a call.)
  // wipeAllUserData step clip_files and clearWorkoutHistory (below).
  'lib/database.js': 'wipe + clear history',
  // "Delete all videos": its confirmation says "Every workout video on this
  // phone will be deleted" (CLIP_STRINGS.deleteAllConfirmBody).
  'screens/SettingsDataScreen.js': 'explicit delete-all-videos button',
};

describe('every caller of deleteAllClipsForUser tells the truth about videos', () => {
  test('only the known files call it', () => {
    const callers = FILES.filter(({ text }) => calls(text, 'deleteAllClipsForUser')).map(({ rel }) => rel).sort();
    expect(callers).toEqual(Object.keys(KNOWN_CLIP_DELETERS).sort());
  });

  test('"Delete all videos" confirms with words that say every video is deleted', () => {
    const RULES = read('lib/clips/rules.js');
    expect(RULES).toMatch(/deleteAllConfirmBody: 'Every workout video on this phone will be deleted\./);
    expect(read('screens/SettingsDataScreen.js')).toMatch(/appAlert\(CLIP_STRINGS\.deleteAllConfirmTitle, CLIP_STRINGS\.deleteAllConfirmBody/);
  });

  test('Clear workout history reads the helper before its confirmation', () => {
    const SCREEN = read('screens/SettingsDataScreen.js');
    expect(SCREEN).toMatch(/import \{ countDeviceOnlyVideos, clearHistoryVideoNote \} from '\.\.\/lib\/deviceOnlyMedia';/);
    const start = SCREEN.indexOf('async function handleClearHistory()');
    expect(start).toBeGreaterThan(-1);
    const block = SCREEN.slice(start, SCREEN.indexOf('async function', start + 10));
    const countAt = block.indexOf('const counted = await countDeviceOnlyVideos(user?.id);');
    const noteAt = block.indexOf('videoNote = clearHistoryVideoNote(counted);');
    const confirmAt = block.indexOf("'Clear workout history?'");
    expect(countAt).toBeGreaterThan(-1);
    expect(noteAt).toBeGreaterThan(countAt);
    expect(confirmAt).toBeGreaterThan(noteAt);
  });
});

describe('the profile picture is device-only and counted', () => {
  test('only the account wipe calls wipeProfileAvatarsForUser', () => {
    const callers = FILES.filter(({ text }) => calls(text, 'wipeProfileAvatarsForUser')).map(({ rel }) => rel).sort();
    expect(callers).toEqual(['lib/database.js']);
  });

  test('the helper lists avatar files with the same owner test the wipe uses', () => {
    const HELPER = read('lib/deviceOnlyMedia.js');
    const AVATAR = read('lib/profileAvatar.js');
    expect(HELPER).toMatch(/isProfileAvatarUriForUser\(userId, `\$\{dir\}\$\{name\}`\)/);
    expect(AVATAR).toMatch(/const owned = names\.filter\(\(name\) => isProfileAvatarUriForUser\(userId, `\$\{BASE_DIR\}\$\{name\}`\)\)/);
    expect(HELPER).toMatch(/avatars: async \(\) => \(await listDeviceOnlyAvatarFiles\(userId\)\)\.length/);
  });

  test('nothing uploads a profile picture file (it is never in the cloud)', () => {
    const uploaders = FILES
      .filter(({ rel }) => rel.startsWith('lib/sync') || rel === 'lib/supabase.js')
      .filter(({ text }) => /profile_avatars|profileAvatarDir|saveAvatarPhoto/.test(text))
      .map(({ rel }) => rel);
    expect(uploaders).toEqual([]);
  });
});

test('no other file words device-only media on its own', () => {
  const wording = FILES
    .filter(({ rel, text }) => rel !== 'lib/deviceOnlyMedia.js'
      && /only on this phone/.test(codeLines(text).join('\n')))
    .map(({ rel }) => rel);
  expect(wording).toEqual([]);
});
