/**
 * LOC-1035 (F-056, CEO ruling 11 Dec 2026): the Back up action now carries
 * photos, scan scores and videos, so the Settings copy must say so, Restore
 * must explain its second folder picker before it opens, and a backup the
 * person cancelled must read "Backup cancelled", never "Backup failed" (and
 * must not be logged as an error). A real fault still reads "Backup failed".
 */
import { create, act } from 'react-test-renderer';

jest.mock('../../store/useAppStore', () => ({ __esModule: true, default: jest.fn() }));
jest.mock('zustand/react/shallow', () => ({ useShallow: (fn) => fn }));
jest.mock('@react-navigation/native', () => ({
  useFocusEffect: (cb) => { const React = require('react'); React.useEffect(() => cb(), [cb]); },
}));
jest.mock('../../components/AppAlert', () => ({ appAlert: jest.fn() }));
jest.mock('../../components/Toast', () => ({ useToast: () => ({ show: jest.fn() }) }));
jest.mock('../../lib/haptics', () => ({ selection: jest.fn() }));
jest.mock('../../lib/errorLog', () => ({ logError: jest.fn() }));
jest.mock('../../lib/supabase', () => ({ getSupabaseClient: jest.fn() }));
jest.mock('../../lib/database', () => ({ clearWorkoutHistory: jest.fn(), buildWorkoutCSV: jest.fn() }));
jest.mock('../../lib/coachReport', () => ({ exportCoachReportPdf: jest.fn() }));
jest.mock('../../lib/dataBackup', () => ({ exportBackup: jest.fn(), importBackup: jest.fn() }));
jest.mock('../../lib/sync', () => ({
  getStatus: jest.fn(() => Promise.resolve(null)),
  syncAll: jest.fn(),
  deleteUserPref: jest.fn(() => Promise.resolve()),
  setUserPref: jest.fn(() => Promise.resolve()),
}));
jest.mock('../../lib/syncStatusLabel', () => ({ formatLastSynced: jest.fn(() => 'Last synced a moment ago') }));
jest.mock('../../components/SettingsPrimitives', () => {
  const { View, Text } = require('react-native');
  return {
    SettingsPage: ({ children }) => <View>{children}</View>,
    SettingRow: ({ label, sub, onPress }) => (
      <View><Text>{label}</Text>{sub ? <Text>{sub}</Text> : null}<View testID={label} onPress={onPress} /></View>
    ),
    SectionHeader: ({ title }) => <Text>{title}</Text>,
    settingsStyles: { section: {}, dataPrivacyNote: {} },
    useSettingsStyles: () => ({}),
  };
});
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(() => Promise.resolve(null)),
  setItem: jest.fn(() => Promise.resolve()),
  removeItem: jest.fn(() => Promise.resolve()),
}));

import { appAlert } from '../../components/AppAlert';
import { logError } from '../../lib/errorLog';
import { exportBackup, importBackup } from '../../lib/dataBackup';
import useAppStore from '../../store/useAppStore';
import SettingsDataScreen from '../SettingsDataScreen';

async function mount() {
  let tree;
  await act(async () => { tree = create(<SettingsDataScreen navigation={{}} />); });
  return tree;
}
const press = async (tree, label) => {
  const node = tree.root.findAll((n) => n.props.testID === label && typeof n.props.onPress === 'function')[0];
  await act(async () => { await node.props.onPress(); });
};
const texts = (tree) => tree.root.findAllByType('Text').map((n) => n.children.join(''));

// LOC-1115: unmount every tree when its test ends, so a mounted tree cannot slow the tests after it.
require('../../__tests__/helpers/autoUnmount').installAutoUnmount();

describe('SettingsDataScreen backup with media (LOC-1035)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useAppStore.mockImplementation((selector) => selector({ user: { id: 'u1' }, tier: 'pro' }));
  });

  test('the row and footer say photos, scan scores and videos are backed up', async () => {
    const tree = await mount();
    const all = texts(tree).join('\n');
    expect(all).toMatch(/progress photos, scan scores and workout videos, saved to a folder you choose/);
  });

  test('a finished backup says photos, scan scores and videos are in it', async () => {
    exportBackup.mockResolvedValue({ bytes: 2048 });
    await press(await mount(), 'Back up your data to a file');
    const [title, body] = appAlert.mock.calls[0];
    expect(title).toBe('Backup created');
    expect(body).toMatch(/progress photos and scan scores/);
    expect(body).toMatch(/workout videos/);
    expect(body).not.toMatch(/not included/i);
  });

  test('a cancelled backup reads "Backup cancelled" and is not logged as an error', async () => {
    exportBackup.mockRejectedValue(Object.assign(new Error('The backup was cancelled before anything was saved.'), { code: 'cancelled' }));
    await press(await mount(), 'Back up your data to a file');
    expect(appAlert).toHaveBeenCalledWith('Backup cancelled', 'Nothing was saved.');
    expect(appAlert).not.toHaveBeenCalledWith('Backup failed', expect.anything());
    expect(logError.mock.calls.some((c) => c[0] === 'SettingsScreen.handleFullBackup')).toBe(false);
  });

  test('a real fault still reads "Backup failed" and is logged', async () => {
    exportBackup.mockRejectedValue(new Error('The backup could not be completed.'));
    await press(await mount(), 'Back up your data to a file');
    expect(appAlert).toHaveBeenCalledWith('Backup failed', 'Could not create a backup. Please try again.');
    expect(logError.mock.calls.some((c) => c[0] === 'SettingsScreen.handleFullBackup')).toBe(true);
  });

  test('Restore explains the second folder picker before it opens, and no longer says photos are not restored', async () => {
    importBackup.mockResolvedValue({ cancelled: true });
    await press(await mount(), 'Restore from backup');
    const [title, body, buttons] = appAlert.mock.calls[0];
    expect(title).toBe('Restore from backup?');
    expect(body).toMatch(/you then choose the backup folder/i);
    expect(body).toMatch(/never overwritten/i);
    expect(body).not.toMatch(/not restored/i);
    expect(buttons.map((b) => b.text)).toEqual(['Cancel', 'Choose backup']);
  });
  const restoreWith = async (err) => {
    importBackup.mockRejectedValue(err);
    await press(await mount(), 'Restore from backup');
    const buttons = appAlert.mock.calls[0][2];
    appAlert.mockClear();
    await act(async () => { await buttons.find((b) => b.text === 'Choose backup').onPress(); });
    return appAlert.mock.calls[0];
  };

  test('a wrong backup folder says so plainly and does not call the file unreadable', async () => {
    const [title, body] = await restoreWith(Object.assign(new Error('That folder is not the one this backup was saved with.'), { code: 'wrong_folder' }));
    expect(title).toBe('Wrong folder');
    expect(body).toMatch(/not the folder this backup was saved in/i);
    expect(body).toMatch(/Nothing was changed/);
    expect(body).not.toMatch(/Could not read that backup file/);
  });

  test('a failed media restore says photos and videos failed, not the data file', async () => {
    const [title, body] = await restoreWith(Object.assign(new Error('x'), { code: 'media_failed' }));
    expect(title).toBe('Restore failed');
    expect(body).toMatch(/photos and videos/);
    expect(body).toMatch(/already added to this phone was kept/);
    expect(body).not.toMatch(/Could not read that backup file/);
  });

  const restoreResolved = async (res) => {
    importBackup.mockResolvedValue(res);
    await press(await mount(), 'Restore from backup');
    const buttons = appAlert.mock.calls[0][2];
    appAlert.mockClear();
    await act(async () => { await buttons.find((b) => b.text === 'Choose backup').onPress(); });
    return appAlert.mock.calls[0];
  };

  test('a partial media restore says how many could not be restored and to keep the folder', async () => {
    const [title, body] = await restoreResolved({
      restored: true, counts: { a: 5 },
      media: { photos: { added: 2, kept: 0, failed: 3 }, videos: { added: 0, kept: 0, failed: 1 } },
      missingFiles: { progress_scan_assets: 2 },
    });
    expect(title).toBe('Restore complete');
    expect(body).toMatch(/3 photos and 1 video in the backup could not be restored\. Keep your backup folder\./);
    expect(body).toMatch(/2 scan scores that belonged to missing photos/);
    expect(body).not.toMatch(/\u2014/);
  });

  test('a full media restore keeps the plain completion copy', async () => {
    const [title, body] = await restoreResolved({
      restored: true, counts: { a: 5 },
      media: { photos: { added: 2, kept: 1, failed: 0 }, videos: { added: 1, kept: 0, failed: 0 } },
      missingFiles: {},
    });
    expect(title).toBe('Restore complete');
    expect(body).toBe('5 records restored. Please fully close and reopen Volyume so every screen reloads from the restored data.');
  });

  test('a wrong folder is a person\'s mistake and is not logged as an error', async () => {
    await restoreWith(Object.assign(new Error('x'), { code: 'wrong_folder' }));
    expect(logError.mock.calls.filter((c) => c[0] === 'SettingsScreen.handleRestoreBackup')).toEqual([]);
  });

  test('any other restore fault still says the file could not be read', async () => {
    const [title, body] = await restoreWith(new Error('bad json'));
    expect([title, body]).toEqual(['Restore failed', 'Could not read that backup file.']);
  });
});
