/**
 * P0-1 (A-10): the Account screen's Sign out row said "Ends this session after
 * your local data is safe." while sign-out deletes the photos, scans and
 * workout videos that exist only on this phone.
 *
 * Seeded at the storage level (real SQLite through the real database init,
 * a fake file system for the photo files), so this runs unchanged against the
 * baseline and fails there. Pinned:
 *   - media present: the row says what sign-out deletes, with the counts;
 *   - nothing device-only: the standing line is unchanged;
 *   - the count is read again when the page comes back into focus.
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
jest.mock('@react-navigation/native', () => ({ useNavigation: () => ({ goBack: jest.fn() }) }));
jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
  selectionAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
}));
jest.mock('../../hooks/useAccountActions', () => () => ({
  signingOut: false, deletingAccount: false, backingUp: false, handleSignOut: jest.fn(), handleDeleteAccount: jest.fn(),
}));

const mockFiles = new Set();
jest.mock('expo-file-system/legacy', () => ({
  documentDirectory: '/doc/',
  cacheDirectory: '/cache/',
  EncodingType: { UTF8: 'utf8', Base64: 'base64' },
  getInfoAsync: jest.fn(async (p) => ({
    exists: mockFiles.has(p) || Array.from(mockFiles).some((f) => f.startsWith(p.endsWith('/') ? p : `${p}/`)),
  })),
  makeDirectoryAsync: jest.fn(async () => {}),
  readDirectoryAsync: jest.fn(async (dir) => Array.from(mockFiles)
    .filter((f) => f.startsWith(dir))
    .map((f) => f.slice(dir.length))
    .filter((rest) => rest && !rest.includes('/'))),
  deleteAsync: jest.fn(async () => {}),
  readAsStringAsync: jest.fn(async () => ''),
  writeAsStringAsync: jest.fn(async () => {}),
}));

const { Text } = require('react-native');
const useAppStore = require('../../store/useAppStore').default;
const { db } = require('../../lib/database');
const SettingsAccountScreen = require('../SettingsAccountScreen').default;

const U = 'user-account-1';
const STANDING = 'Ends this session after your local data is safe.';
let conn;

function texts(tree) {
  return tree.root.findAllByType(Text).map((n) => [].concat(n.props.children).join(''));
}

async function render() {
  const listeners = {};
  const navigation = {
    navigate: jest.fn(),
    addListener: jest.fn((name, fn) => { listeners[name] = fn; return () => { delete listeners[name]; }; }),
  };
  let tree;
  await act(async () => { tree = create(<SettingsAccountScreen navigation={navigation} />); });
  await act(async () => { await new Promise((r) => setTimeout(r, 0)); });
  return { tree, listeners };
}

beforeAll(async () => {
  conn = await db();
});

beforeEach(async () => {
  mockFiles.clear();
  await conn.runAsync('DELETE FROM workout_clips');
  await conn.runAsync('DELETE FROM progress_scan_sessions');
  useAppStore.setState({ user: { id: U, email: 'lifter@example.test' } });
});

test('with device-only media, the Sign out row says what sign-out deletes, with the counts', async () => {
  mockFiles.add(`/doc/progress_photos/users/${U}/1700000000001.jpg`);
  mockFiles.add(`/doc/progress_photos/users/${U}/1700000000002.jpg`);
  mockFiles.add(`/doc/progress_photos/users/${U}/1700000000003.jpg`);
  await conn.runAsync(
    `INSERT INTO workout_clips (id, user_id, workout_id, uri, duration_ms, created_at, source)
     VALUES ('c1', ?, 'w-1', '/doc/clips/c1.mp4', 9000, 1700000000000, 'workout')`,
    [U],
  );
  const { tree } = await render();
  const all = texts(tree);
  expect(all).not.toContain(STANDING);
  expect(all).toContain(
    'Ends this session and deletes the 3 progress photos and 1 workout video kept only on this phone.',
  );
});

test('with nothing device-only, the standing line is unchanged', async () => {
  const { tree } = await render();
  expect(texts(tree)).toContain(STANDING);
});

test('the count is read again when the page comes back into focus', async () => {
  const { tree, listeners } = await render();
  expect(texts(tree)).toContain(STANDING);
  mockFiles.add(`/doc/progress_photos/users/${U}/1700000000009.jpg`);
  await act(async () => { listeners.focus(); await new Promise((r) => setTimeout(r, 0)); });
  expect(texts(tree)).toContain('Ends this session and deletes the 1 progress photo kept only on this phone.');
});

test('with only a profile picture, the row names it and never says the data is safe', async () => {
  mockFiles.add(`/doc/profile_avatars/${U}_1700000000001.jpg`);
  const { tree } = await render();
  const all = texts(tree);
  expect(all).not.toContain(STANDING);
  expect(all).toContain('Ends this session and deletes the 1 profile picture kept only on this phone.');
});

test('another account\'s profile picture does not change the standing line', async () => {
  mockFiles.add('/doc/profile_avatars/someone-else_1700000000001.jpg');
  const { tree } = await render();
  expect(texts(tree)).toContain(STANDING);
});

test('before the count has been read the row makes no claim that the data is safe', async () => {
  mockFiles.add(`/doc/profile_avatars/${U}_1700000000001.jpg`);
  const navigation = { navigate: jest.fn(), addListener: jest.fn(() => () => {}) };
  let tree;
  act(() => { tree = create(<SettingsAccountScreen navigation={navigation} />); });
  // Synchronous act: the count's promises have not settled yet.
  expect(texts(tree)).not.toContain(STANDING);
  expect(texts(tree)).toContain('Ends this session.');
  await act(async () => { await new Promise((r) => setTimeout(r, 0)); });
});
