/**
 * Pins (release audit 4.3.0, F-014 part two): files written by "Export
 * everything (CSV)" sit in the cache folder; clearExportedFiles() deletes
 * them, only those, and never throws. RootNavigator calls it from the auth
 * listener when there is no session (sign-out, account switch, deletion), not
 * from the pinned device wipe.
 */
import fs from 'fs';
import path from 'path';

const mockRead = jest.fn();
const mockDelete = jest.fn();
jest.mock('expo-file-system/legacy', () => ({
  cacheDirectory: 'file:///cache/',
  EncodingType: { UTF8: 'utf8' },
  writeAsStringAsync: jest.fn(),
  readDirectoryAsync: (...a) => mockRead(...a),
  deleteAsync: (...a) => mockDelete(...a),
}));
jest.mock('expo-sharing', () => ({ isAvailableAsync: jest.fn(), shareAsync: jest.fn() }));
jest.mock('../errorLog', () => ({ logError: jest.fn(), logWarn: jest.fn(), logInfo: jest.fn() }));

const { clearExportedFiles } = require('../fullExport');

beforeEach(() => { jest.clearAllMocks(); mockDelete.mockResolvedValue(undefined); });

test('deletes every volyume_everything_*.csv and nothing else', async () => {
  mockRead.mockResolvedValue(['volyume_everything_20261201.csv', 'volyume_everything_20261218.csv', 'other.csv', 'ImagePicker']);
  await clearExportedFiles();
  expect(mockDelete.mock.calls.map(c => c[0]).sort()).toEqual([
    'file:///cache/volyume_everything_20261201.csv',
    'file:///cache/volyume_everything_20261218.csv',
  ]);
  expect(mockDelete.mock.calls[0][1]).toEqual({ idempotent: true });
});

test('also deletes the food diary export and the before/after progress image', async () => {
  mockRead.mockResolvedValue(['volyume_diary_20261201_20261218.csv', 'volyume-progress-4x5-1766000000000.png', 'volyume-other.png', 'diary.csv']);
  await clearExportedFiles();
  expect(mockDelete.mock.calls.map(c => c[0]).sort()).toEqual([
    'file:///cache/volyume-progress-4x5-1766000000000.png',
    'file:///cache/volyume_diary_20261201_20261218.csv',
  ]);
});

test('also deletes the coach report and what the printer left behind, and nothing else', async () => {
  mockRead.mockImplementation(async (dir) => (dir === 'file:///cache/Print/'
    ? ['3f2a.pdf', 'notes.txt'] : ['volyume_coach_report_2026-12-24.pdf', 'someone_elses.pdf', 'Print']));
  await clearExportedFiles();
  expect(mockDelete.mock.calls.map(c => c[0]).sort()).toEqual([
    'file:///cache/Print/3f2a.pdf',
    'file:///cache/volyume_coach_report_2026-12-24.pdf',
  ]);
});

test('an unreadable cache folder does not stop the printed files being cleared', async () => {
  mockRead.mockImplementation(async (dir) => { if (dir === 'file:///cache/Print/') return ['a.pdf']; throw new Error('no dir'); });
  await clearExportedFiles();
  expect(mockDelete.mock.calls.map(c => c[0])).toEqual(['file:///cache/Print/a.pdf']);
});

test('never throws when listing or deleting fails', async () => {
  mockRead.mockRejectedValue(new Error('no dir'));
  await expect(clearExportedFiles()).resolves.toBeUndefined();
  mockRead.mockResolvedValue(['volyume_everything_20261201.csv', 'volyume_everything_20261202.csv']);
  mockDelete.mockRejectedValue(new Error('locked'));
  await expect(clearExportedFiles()).resolves.toBeUndefined();
  expect(mockDelete).toHaveBeenCalledTimes(2);
});

test('RootNavigator calls it from the no-session branch of the auth listener, best effort', () => {
  const root = fs.readFileSync(path.join(__dirname, '..', '..', 'navigation', 'RootNavigator.js'), 'utf8');
  const listener = root.slice(root.indexOf('client.auth.onAuthStateChange'));
  const at = listener.indexOf('clearExportedFiles()');
  expect(at).toBeGreaterThan(listener.indexOf('setUser(session?.user ?? null);'));
  const block = listener.slice(at - 900, at + 150);
  expect(block).toMatch(/!session\?\.user\?\.id/);
  expect(block).toMatch(/event === 'SIGNED_OUT'/);
  expect(block).toMatch(/\.catch\(\(\) => \{\}\)/);
  expect(block).not.toMatch(/await clearExportedFiles/);
});
