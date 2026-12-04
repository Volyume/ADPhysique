/**
 * P0-1 (audit A-10, founder decision F-5 option a): sign-out, delete account
 * and consent withdrawal tell the truth about the photos, scans and workout
 * videos that exist only on this phone.
 *
 * The defect this pins: with device-only media on the phone, the sign-out
 * confirmation said "Your data is safe in the cloud. Sign in again on any
 * device to pick up where you left off." and the wipe behind it then deleted
 * every progress photo, scan and video, none of which the cloud ever held.
 *
 * BEHAVIOURAL, seeded at the storage level and through the real code below
 * it: real SQLite (node:sqlite) through the real database init path holds the
 * scan and video rows, and a stateful fake file system holds the photo
 * files. Nothing between the hook and storage is mocked, so this suite runs
 * unchanged against the baseline and fails there on the dialog text. The
 * store (the wipe pipeline, clearAuthStateForSignOut) is a spy: these tests
 * pin WHAT the lifter is told and WHICH step runs, while the wipe itself is
 * pinned byte-for-byte in deviceOnlyMedia.wipeUnchanged.guard.test.js.
 *
 * Pinned:
 *   1. Media seeded (2 photos, 1 scan, 1 video): "Sign out?" carries the F-5
 *      wording with the counts, never "safe in the cloud", and offers
 *      "Back up first", "Sign out and delete", "Cancel".
 *   2. Cancel deletes nothing: the wipe pipeline never runs, and the rows
 *      and files are all still there.
 *   3. "Sign out and delete" runs the same sign-out pipeline as before.
 *   4. No media: the confirmation is unchanged, word for word.
 *   5. A count that cannot be read is never treated as "none".
 *   6. "Back up first": a proven backup goes on to sign out; a cancelled or
 *      failed backup deletes nothing and brings the warning back.
 *   7. Delete account and consent withdrawal name the media with counts on
 *      their first step, offer "Back up first", and keep their second step.
 */
import { create, act } from 'react-test-renderer';

jest.mock('../../lib/dbCrypto', () => {
  const { DatabaseSync } = require('node:sqlite');
  const raw = new DatabaseSync(':memory:');
  const adapt = {
    execAsync: async (sql) => raw.exec(sql),
    getAllAsync: async (sql, params = []) => raw.prepare(sql).all(...params),
    getFirstAsync: async (sql, params = []) => raw.prepare(sql).get(...params) ?? null,
    runAsync: async (sql, params = []) => {
      const r = raw.prepare(sql).run(...params);
      return { changes: Number(r.changes ?? 0), lastInsertRowId: Number(r.lastInsertRowid ?? 0) };
    },
    withTransactionAsync: async (fn) => fn(),
    isInTransactionSync: () => false,
    closeAsync: async () => {},
  };
  return { openEncryptedDb: async () => ({ db: adapt, encrypted: true }), __raw: raw };
});
jest.mock('expo-sqlite');
jest.mock('../../lib/sync', () => ({ scheduleSync: () => {} }));
jest.mock('../../lib/errorLog', () => ({ logError: jest.fn(), logWarn: jest.fn(), logInfo: jest.fn() }));
jest.mock('progress-scan-image', () => ({ setExcludedFromBackup: jest.fn(async () => true) }));
jest.mock('expo-image-manipulator', () => ({
  manipulateAsync: jest.fn(async (uri) => ({ uri })),
  SaveFormat: { JPEG: 'jpeg' },
}));

// The phone's own private files: a flat set of paths with sizes.
const mockFiles = new Map();
let mockFailPhotoRead = false;
jest.mock('expo-file-system/legacy', () => ({
  documentDirectory: '/doc/',
  cacheDirectory: '/cache/',
  EncodingType: { UTF8: 'utf8', Base64: 'base64' },
  getInfoAsync: jest.fn(async (p) => ({
    exists: mockFiles.has(p) || Array.from(mockFiles.keys()).some((f) => f.startsWith(p.endsWith('/') ? p : `${p}/`)),
  })),
  makeDirectoryAsync: jest.fn(async () => {}),
  readDirectoryAsync: jest.fn(async (dir) => {
    if (mockFailPhotoRead && dir.includes('progress_photos')) throw new Error('EIO: read failed');
    return Array.from(mockFiles.keys())
      .filter((f) => f.startsWith(dir))
      .map((f) => f.slice(dir.length))
      .filter((rest) => rest && !rest.includes('/'));
  }),
  moveAsync: jest.fn(async () => {}),
  deleteAsync: jest.fn(async () => {}),
  readAsStringAsync: jest.fn(async () => ''),
  writeAsStringAsync: jest.fn(async () => {}),
  copyAsync: jest.fn(async () => {}),
}));

// The folder the lifter picks (Android Storage Access Framework shape: a
// content:// tree the native copy cannot write into).
const mockPicked = new Map();
let mockPickResult = 'pick';
jest.mock('expo-file-system', () => {
  const join = (a, b) => (a.endsWith('/') ? `${a}${b}` : `${a}/${b}`);
  const toUri = (parts) => parts.reduce((acc, p) => {
    const s = typeof p === 'string' ? p : p.uri;
    return acc ? join(acc, s) : s;
  }, '');
  class File {
    constructor(...parts) { this.uri = toUri(parts); }
    get exists() { return mockFiles.has(this.uri) || mockPicked.has(this.uri); }
    get size() { return mockFiles.get(this.uri) ?? mockPicked.get(this.uri) ?? 0; }
    async bytes() { return new Uint8Array(this.size); }
    write(content) {
      mockPicked.set(this.uri, typeof content === 'string' ? new TextEncoder().encode(content).length : content.length);
    }
    copy(dir) { mockPicked.set(join(dir.uri, this.uri.slice(this.uri.lastIndexOf('/') + 1)), this.size); }
  }
  class Directory {
    constructor(...parts) { this.uri = toUri(parts); }
    createDirectory(name) { return new Directory(`${join(this.uri, name)}/`); }
    createFile(name) { const f = new File(join(this.uri, name)); mockPicked.set(f.uri, 0); return f; }
  }
  Directory.pickDirectoryAsync = jest.fn(async () => {
    if (mockPickResult === 'cancel') {
      const e = new Error('The file picker was cancelled by the user');
      e.code = 'ERR_PICKER_CANCELLED';
      throw e;
    }
    return new Directory('content://picked/tree/');
  });
  return { File, Directory };
});

jest.mock('../../components/AppAlert', () => ({ appAlert: jest.fn() }));
jest.mock('../../lib/supabase', () => ({ getSupabaseClient: () => null, signOut: jest.fn(async () => {}) }));
jest.mock('../../lib/observability', () => ({ audit: jest.fn() }));
jest.mock('../../lib/trainingStatus', () => ({ clearTrainingStatus: jest.fn(async () => {}) }));
jest.mock('../../lib/deletionRetry', () => ({
  markAuthDeletionPending: jest.fn(),
  establishAuthDeletionBackstop: jest.fn(),
  clearDeletedAccountStorage: jest.fn(),
}));

const mockState = {
  user: { id: 'user-media-1', email: 'lifter@example.test' },
  activeWorkout: null,
  clearAuthStateForSignOut: jest.fn(async () => ({ ok: true })),
  setHealthConsent: jest.fn(),
};
jest.mock('../../store/useAppStore', () => {
  const hook = (selector) => selector(mockState);
  hook.getState = () => mockState;
  return { __esModule: true, default: hook };
});

const { appAlert } = require('../../components/AppAlert');
const { db } = require('../../lib/database');
const useAccountActions = require('../useAccountActions').default;

const U = mockState.user.id;
const PHOTO_DIR = `/doc/progress_photos/users/${U}/`;
const AVATAR_DIR = '/doc/profile_avatars/';
const SAFE_CLOUD = 'Your data is safe in the cloud. Sign in again on any device to pick up where you left off.';
let conn;

async function seedScan(id, { status = 'complete', posesComplete = 1 } = {}) {
  await conn.runAsync(
    `INSERT INTO progress_scan_sessions
      (id, user_id, captured_at, status, analysis_status, required_poses_complete, created_at, updated_at)
     VALUES (?, ?, ?, ?, 'complete', ?, ?, ?)`,
    [id, U, 1700000000000, status, posesComplete, 1700000000000, 1700000000000],
  );
}

async function seedClip(id) {
  const uri = `/doc/clips/${id}.mp4`;
  mockFiles.set(uri, 4096);
  await conn.runAsync(
    `INSERT INTO workout_clips (id, user_id, workout_id, uri, duration_ms, created_at, source)
     VALUES (?, ?, 'w-1', ?, 12000, 1700000000000, 'workout')`,
    [id, U, uri],
  );
}

function seedPhoto(ms) {
  mockFiles.set(`${PHOTO_DIR}${ms}.jpg`, 2048);
}

// The suite's seeded record: two photos, one scan, one video.
async function seedMedia() {
  seedPhoto(1700000000001);
  seedPhoto(1700000000002);
  await seedScan('scan-1');
  await seedClip('clip-1');
}

let api;
function Probe() {
  api = useAccountActions();
  return null;
}

function lastAlert() {
  const calls = appAlert.mock.calls;
  const [title, message, buttons] = calls[calls.length - 1];
  return { title, message, buttons: buttons ?? [], labels: (buttons ?? []).map((b) => b.text) };
}

async function press(label) {
  const { buttons } = lastAlert();
  const btn = buttons.find((b) => b.text === label);
  if (!btn) throw new Error(`no "${label}" button in ${JSON.stringify(lastAlert().labels)}`);
  await act(async () => { await btn.onPress?.(); });
}

async function tap(fn) {
  await act(async () => { await fn(); });
}

beforeAll(async () => {
  conn = await db();
});

beforeEach(async () => {
  mockFiles.clear();
  mockPicked.clear();
  mockFailPhotoRead = false;
  mockPickResult = 'pick';
  appAlert.mockClear();
  mockState.clearAuthStateForSignOut.mockClear();
  mockState.user = { id: U, email: 'lifter@example.test' };
  await conn.runAsync('DELETE FROM progress_scan_sessions');
  await conn.runAsync('DELETE FROM workout_clips');
  create(<Probe />);
});

describe('sign-out with device-only media (the A-10 regression)', () => {
  test('the confirmation states the counts and never claims the data is safe in the cloud', async () => {
    await seedMedia();
    await tap(() => api.handleSignOut());
    const a = lastAlert();
    expect(a.title).toBe('Sign out?');
    expect(a.message).not.toMatch(/safe in the cloud/i);
    expect(a.message).toBe(
      'Your 2 progress photos, 1 scan and 1 workout video are only on this phone. Signing out deletes them. Back them up first.',
    );
    expect(a.labels).toEqual(['Back up first', 'Sign out and delete', 'Cancel']);
  });

  test('Cancel deletes nothing: the wipe never runs and every row and file is still there', async () => {
    await seedMedia();
    await tap(() => api.handleSignOut());
    await press('Cancel');
    expect(mockState.clearAuthStateForSignOut).not.toHaveBeenCalled();
    expect(mockFiles.has(`${PHOTO_DIR}1700000000001.jpg`)).toBe(true);
    expect(mockFiles.has(`${PHOTO_DIR}1700000000002.jpg`)).toBe(true);
    expect(mockFiles.has('/doc/clips/clip-1.mp4')).toBe(true);
    expect((await conn.getFirstAsync('SELECT COUNT(*) AS n FROM progress_scan_sessions')).n).toBe(1);
    expect((await conn.getFirstAsync('SELECT COUNT(*) AS n FROM workout_clips')).n).toBe(1);
  });

  test('"Sign out and delete" runs the same sign-out pipeline as before', async () => {
    await seedMedia();
    await tap(() => api.handleSignOut());
    await press('Sign out and delete');
    expect(mockState.clearAuthStateForSignOut).toHaveBeenCalledTimes(1);
    expect(mockState.clearAuthStateForSignOut).toHaveBeenCalledWith();
  });

  test('a scan that is still a draft, or missing poses, is not called a scan', async () => {
    seedPhoto(1700000000001);
    await seedScan('scan-draft', { status: 'draft' });
    await seedScan('scan-partial', { posesComplete: 0 });
    await tap(() => api.handleSignOut());
    expect(lastAlert().message).toBe(
      'Your 1 progress photo is only on this phone. Signing out deletes it. Back it up first.',
    );
  });
});

describe('sign-out with nothing device-only', () => {
  test('the confirmation is unchanged, word for word', async () => {
    await tap(() => api.handleSignOut());
    const a = lastAlert();
    expect(a.title).toBe('Sign out?');
    expect(a.message).toBe(SAFE_CLOUD);
    expect(a.labels).toEqual(['Cancel', 'Sign out']);
    await press('Sign out');
    expect(mockState.clearAuthStateForSignOut).toHaveBeenCalledTimes(1);
  });

  test('a stray non-photo file in the photo folder is not a photo', async () => {
    mockFiles.set(`${PHOTO_DIR}notes.txt`, 10);
    await tap(() => api.handleSignOut());
    expect(lastAlert().message).toBe(SAFE_CLOUD);
  });
});

describe('a count that cannot be read is never "none"', () => {
  test('a failed photo-folder read gives the cautious warning, not the cloud claim', async () => {
    mockFailPhotoRead = true;
    mockFiles.set(`${PHOTO_DIR}1700000000001.jpg`, 2048);
    await tap(() => api.handleSignOut());
    const a = lastAlert();
    expect(a.message).not.toMatch(/safe in the cloud/i);
    expect(a.message).toBe(
      'Any progress photos, scans, workout videos and profile pictures you have are only on this phone. Signing out deletes them. Back them up first.',
    );
    expect(a.labels).toEqual(['Back up first', 'Sign out and delete', 'Cancel']);
  });
});

describe('"Back up first"', () => {
  test('a proven backup saves every file to the chosen folder, then signs out as before', async () => {
    await seedMedia();
    await tap(() => api.handleSignOut());
    await press('Back up first');
    const saved = Array.from(mockPicked.keys());
    expect(saved.filter((k) => /\/Progress photos\/\d+\.jpg$/.test(k))).toHaveLength(2);
    expect(saved.filter((k) => /\/Workout videos\/clip-1\.mp4$/.test(k))).toHaveLength(1);
    expect(saved.some((k) => k.endsWith('/Volyume app data.json'))).toBe(true);
    // The scan record travels in the app data file.
    const appData = saved.find((k) => k.endsWith('/Volyume app data.json'));
    expect(mockPicked.get(appData)).toBeGreaterThan(0);
    expect(mockState.clearAuthStateForSignOut).toHaveBeenCalledTimes(1);
  });

  test('a cancelled folder pick deletes nothing and brings the warning back', async () => {
    await seedMedia();
    mockPickResult = 'cancel';
    await tap(() => api.handleSignOut());
    const before = appAlert.mock.calls.length;
    await press('Back up first');
    expect(mockState.clearAuthStateForSignOut).not.toHaveBeenCalled();
    expect(appAlert.mock.calls.length).toBe(before + 1);
    expect(lastAlert().labels).toEqual(['Back up first', 'Sign out and delete', 'Cancel']);
  });

  test('a file that could not be saved whole deletes nothing and says so', async () => {
    await seedMedia();
    // The video reads back short from the chosen folder.
    const { File } = require('expo-file-system');
    const write = File.prototype.write;
    File.prototype.write = function shortWrite(content) {
      write.call(this, this.uri.endsWith('.mp4') ? new Uint8Array(1) : content);
    };
    try {
      await tap(() => api.handleSignOut());
      await press('Back up first');
    } finally {
      File.prototype.write = write;
    }
    expect(mockState.clearAuthStateForSignOut).not.toHaveBeenCalled();
    const a = lastAlert();
    expect(a.title).toBe("Backup didn't finish");
    expect(a.message).toMatch(/nothing has been deleted/);
    await press('OK');
    expect(lastAlert().title).toBe('Sign out?');
  });
});

describe('a profile picture is device-only too (QA return on 43d2a9d91)', () => {
  // saveAvatarPhoto writes it under profile_avatars/ and nothing uploads it;
  // wipeAllUserData deletes it (wipeProfileAvatarsForUser). So a lifter whose
  // only device-only item is a profile picture must not be told the data is
  // safe in the cloud.
  test('with only a profile picture, sign-out names it and never says safe in the cloud', async () => {
    mockFiles.set(`${AVATAR_DIR}${U}_1700000000001.jpg`, 1024);
    await tap(() => api.handleSignOut());
    const a = lastAlert();
    expect(a.message).not.toMatch(/safe in the cloud/i);
    expect(a.message).toBe(
      'Your 1 profile picture is only on this phone. Signing out deletes it. Back it up first.',
    );
    expect(a.labels).toEqual(['Back up first', 'Sign out and delete', 'Cancel']);
  });

  test('another account\'s profile picture on this phone is not counted', async () => {
    mockFiles.set(`${AVATAR_DIR}someone-else_1700000000001.jpg`, 1024);
    await tap(() => api.handleSignOut());
    expect(lastAlert().message).toBe(SAFE_CLOUD);
  });

  test('the picture is named beside photos, scans and videos', async () => {
    await seedMedia();
    mockFiles.set(`${AVATAR_DIR}${U}_1700000000001.jpg`, 1024);
    await tap(() => api.handleSignOut());
    expect(lastAlert().message).toBe(
      'Your 2 progress photos, 1 scan, 1 workout video and 1 profile picture are only on this phone. Signing out deletes them. Back them up first.',
    );
  });

  test('"Back up first" saves the picture too, so "back it up" is true', async () => {
    mockFiles.set(`${AVATAR_DIR}${U}_1700000000001.jpg`, 1024);
    await tap(() => api.handleSignOut());
    await press('Back up first');
    const saved = Array.from(mockPicked.keys());
    expect(saved.filter((k) => /\/Profile picture\/[^/]+_1700000000001\.jpg$/.test(k))).toHaveLength(1);
    expect(mockPicked.get(saved.find((k) => k.includes('/Profile picture/')))).toBe(1024);
    expect(mockState.clearAuthStateForSignOut).toHaveBeenCalledTimes(1);
  });

  test('delete account names a picture-only account\'s picture and offers "Back up first"', async () => {
    mockFiles.set(`${AVATAR_DIR}${U}_1700000000001.jpg`, 1024);
    await tap(() => api.handleDeleteAccount());
    const a = lastAlert();
    expect(a.message).toMatch(/Your 1 profile picture is only on this phone\. Deleting your account deletes it\./);
    expect(a.labels).toEqual(['Back up first', 'Continue', 'Cancel']);
  });
});

describe('delete account and consent withdrawal read the same helper', () => {
  test('delete account: the first step names the media and offers "Back up first"; the second step is unchanged', async () => {
    await seedMedia();
    await tap(() => api.handleDeleteAccount());
    const a = lastAlert();
    expect(a.title).toBe('Delete account?');
    expect(a.message).toContain('including your Community profile and posts. This cannot be undone.');
    expect(a.message).toContain(
      'Your 2 progress photos, 1 scan and 1 workout video are only on this phone. Deleting your account deletes them. Back them up first.',
    );
    expect(a.labels).toEqual(['Back up first', 'Continue', 'Cancel']);
    await press('Continue');
    expect(lastAlert().title).toBe('Are you sure?');
    expect(lastAlert().labels).toEqual(['Cancel', 'Delete forever']);
  });

  // RE-ANCHORED (LOC-870, F-003): with nothing device-only the first dialog used
  // to be Cancel / Continue only, so "export my data first" was offered only to
  // someone who happened to have photos, scans or videos. Both routes now offer
  // "Back up first" always (the backup writes the app data file even with no
  // media, deviceOnlyMediaBackup.js), and the consequence wording is the shared
  // helper's. The body, the second step and the wipe are unchanged.
  const DELETE_BODY = 'This permanently deletes your account and all your training data across every device, including your Community profile and posts. This cannot be undone.';
  const BACKUP_NOTE = 'Back up first saves a copy of your data to a folder you choose, so you keep it.';

  test('delete account with nothing device-only still offers "Back up first", with the shared note', async () => {
    await tap(() => api.handleDeleteAccount());
    const a = lastAlert();
    expect(a.message).toBe(`${DELETE_BODY}\n\n${BACKUP_NOTE}`);
    expect(a.labels).toEqual(['Back up first', 'Continue', 'Cancel']);
  });

  test('delete account with nothing device-only: "Back up first" saves the app data, then reaches the unchanged second step', async () => {
    await tap(() => api.handleDeleteAccount());
    await press('Back up first');
    const saved = Array.from(mockPicked.keys());
    expect(saved.some((k) => k.endsWith('/Volyume app data.json'))).toBe(true);
    expect(saved.some((k) => /Progress photos|Workout videos/.test(k))).toBe(false);
    expect(mockState.clearAuthStateForSignOut).not.toHaveBeenCalled();
    expect(lastAlert().title).toBe('Are you sure?');
    expect(lastAlert().labels).toEqual(['Cancel', 'Delete forever']);
  });

  test('delete account with nothing device-only: a cancelled folder pick deletes nothing and brings the first dialog back', async () => {
    mockPickResult = 'cancel';
    await tap(() => api.handleDeleteAccount());
    await press('Back up first');
    expect(lastAlert().title).toBe('Delete account?');
    expect(lastAlert().labels).toEqual(['Back up first', 'Continue', 'Cancel']);
    expect(mockState.clearAuthStateForSignOut).not.toHaveBeenCalled();
  });

  test('withdrawal: the first step names the media; "Continue" reaches the unchanged second step', async () => {
    await seedMedia();
    await tap(() => api.handleWithdrawConsent());
    const a = lastAlert();
    expect(a.title).toBe('Withdraw health-data consent?');
    expect(a.message).toContain(
      'Your 2 progress photos, 1 scan and 1 workout video are only on this phone. Withdrawing consent deletes them. Back them up first.',
    );
    expect(a.labels).toEqual(['Back up first', 'Continue', 'Cancel']);
    await press('Continue');
    expect(lastAlert().title).toBe('Are you sure?');
    expect(lastAlert().labels).toEqual(['Cancel', 'Withdraw and delete']);
  });

  test('withdrawal with nothing device-only still offers "Back up first", with the same shared note as delete', async () => {
    await tap(() => api.handleWithdrawConsent());
    const a = lastAlert();
    expect(a.title).toBe('Withdraw health-data consent?');
    expect(a.message).not.toMatch(/only on this phone/);
    expect(a.message.endsWith(`\n\n${BACKUP_NOTE}`)).toBe(true);
    expect(a.message).toContain('This cannot be undone.');
    expect(a.labels).toEqual(['Back up first', 'Continue', 'Cancel']);
    // Same two confirmations: "Continue" reaches the unchanged second step.
    await press('Continue');
    expect(lastAlert().title).toBe('Are you sure?');
    expect(lastAlert().labels).toEqual(['Cancel', 'Withdraw and delete']);
    expect(mockState.clearAuthStateForSignOut).not.toHaveBeenCalled();
  });

  test('withdrawal with nothing device-only: "Back up first" saves the app data, then reaches the second step', async () => {
    await tap(() => api.handleWithdrawConsent());
    await press('Back up first');
    expect(Array.from(mockPicked.keys()).some((k) => k.endsWith('/Volyume app data.json'))).toBe(true);
    expect(lastAlert().title).toBe('Are you sure?');
    expect(lastAlert().labels).toEqual(['Cancel', 'Withdraw and delete']);
  });

  test('the destructive steps run in the same order as before (source order of the withdraw path)', () => {
    const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'useAccountActions.js'), 'utf8');
    const at = (needle) => src.indexOf(needle);
    const order = [
      "AsyncStorage.removeItem(healthConsentCacheKey(user.id))",
      "sb.rpc('record_health_consent'",
      'setHealthConsent(false, true)',
      "track(user.id, 'article9_consent_withdrawn'",
      "await performDeleteAccount('consent_withdrawal')",
    ].map(at);
    expect(order.every((n) => n > 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    // and the delete pipeline: cloud wipe, then sign-out, then the local wipe.
    const from = at('async function performDeleteAccount(');
    const del = [
      "sb.functions.invoke('delete-account'",
      "sb.rpc('delete_user_data')",
      'try { await signOut(); }',
      'await wipeAllUserDataWithRetry(userId)',
      'await clearAuthStateForSignOut()',
    ].map((needle) => src.indexOf(needle, from));
    expect(del.every((n) => n > 0)).toBe(true);
    expect([...del].sort((a, b) => a - b)).toEqual(del);
  });
});

// AC-0.5, suppressed states first. These confirmations show counts only: no
// image, no weight, no comparison. usePhotoSuppression's own rule is that the
// lifter's own photos and their deletion stay available under suppression;
// only the comparative, weight and share layers are gated. Withholding the
// warning under calm mode, an open ED flag, a positive SCOFF or a failed
// safety read would delete the media silently, the very defect this fixes,
// so the warning reads the same in every one of those states. No safety gate
// is read, moved or weakened here.
describe('suppressed states: the warning is told the same way', () => {
  const AsyncStorage = require('@react-native-async-storage/async-storage').default;
  const { WELLBEING_KEY } = require('../../lib/wellbeing');
  const SIGN_OUT = 'Your 2 progress photos, 1 scan and 1 workout video are only on this phone. Signing out deletes them. Back them up first.';

  afterEach(async () => {
    await AsyncStorage.removeItem(WELLBEING_KEY);
    await conn.runAsync('DELETE FROM ed_pattern_flags');
    delete mockState.userProfile;
    AsyncStorage.getItem.mockImplementation((k) => Promise.resolve(require('@react-native-async-storage/async-storage').__store.get(k) ?? null));
  });

  const STATES = [
    ['calm mode', async () => { await AsyncStorage.setItem(WELLBEING_KEY, 'calm'); }],
    ['an open ED flag', async () => {
      await conn.runAsync(
        `INSERT INTO ed_pattern_flags (id, user_id, flag_state, raised_at, updated_at)
         VALUES ('flag-1', ?, 'open', 1700000000000, 1700000000000)`,
        [U],
      );
    }],
    ['a positive SCOFF', async () => { mockState.userProfile = { scoffScore: 3 }; }],
    ['a failed safety read', async () => {
      AsyncStorage.getItem.mockImplementation(() => Promise.reject(new Error('EIO: read failed')));
    }],
  ];

  test.each(STATES)('%s: sign-out, delete account and withdrawal still name the media', async (_name, arrange) => {
    await seedMedia();
    await arrange();
    await tap(() => api.handleSignOut());
    expect(lastAlert().message).toBe(SIGN_OUT);
    expect(lastAlert().labels).toEqual(['Back up first', 'Sign out and delete', 'Cancel']);
    await tap(() => api.handleDeleteAccount());
    expect(lastAlert().message).toContain(
      'Your 2 progress photos, 1 scan and 1 workout video are only on this phone. Deleting your account deletes them. Back them up first.',
    );
    await tap(() => api.handleWithdrawConsent());
    expect(lastAlert().message).toContain(
      'Your 2 progress photos, 1 scan and 1 workout video are only on this phone. Withdrawing consent deletes them. Back them up first.',
    );
  });
});
