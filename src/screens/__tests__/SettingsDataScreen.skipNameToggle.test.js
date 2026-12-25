/**
 * L05-SL1 (design audit 2026-07-09): ScanLabelScreen's "Skip name" choice
 * writes '@volyume_scan_skip_name' = 'true' to AsyncStorage with no in-app
 * way to clear it globally (only a per-scan "Add a name" link, which never
 * touches the flag - see ScanLabelScreen.test.js). This pins the fix: a
 * Pro-only Settings toggle on SettingsDataScreen that reads the same key on
 * focus and, when switched off, clears it with removeItem (not setItem
 * 'false' - ScanLabelScreen.getInitialStep only treats the literal 'true' as
 * "skip"), so the next label scan asks for a name again. Switching it on
 * sets the flag the same way "Skip name" does, so it is a genuine two-way
 * toggle, not a one-shot reset button.
 */
import { create, act } from 'react-test-renderer';

jest.mock('../../store/useAppStore', () => ({ __esModule: true, default: jest.fn() }));
jest.mock('zustand/react/shallow', () => ({ useShallow: (fn) => fn }));
jest.mock('@react-navigation/native', () => ({
  useFocusEffect: (cb) => { const React = require('react'); React.useEffect(() => cb(), [cb]); },
}));
// The settled safety state; `mockSafety` is what the body weight switch is shown against.
let mockSafety = { known: true };
jest.mock('../../hooks/useSafetyState', () => ({ __esModule: true, default: () => mockSafety }));
jest.mock('../../components/AppAlert', () => ({ appAlert: jest.fn() }));
jest.mock('../../components/Toast', () => ({ useToast: () => ({ show: jest.fn() }) }));
jest.mock('../../lib/haptics', () => ({ selection: jest.fn() }));
jest.mock('../../lib/errorLog', () => ({ logError: jest.fn() }));
jest.mock('../../lib/supabase', () => ({ getSupabaseClient: jest.fn() }));
jest.mock('../../lib/database', () => ({
  clearWorkoutHistory: jest.fn(),
  buildWorkoutCSV: jest.fn(),
}));
jest.mock('../../lib/coachReport', () => ({ exportCoachReportPdf: jest.fn() }));
jest.mock('../../lib/dataBackup', () => ({ exportBackup: jest.fn(), importBackup: jest.fn() }));
// C14 job 2 re-anchor: the toggle no longer reaches AsyncStorage itself.
// Clearing a synced preference locally was undone by the next pull (the
// cloud still held 'true'), so the switch turned itself back on. Both
// branches now go through the one delete/set pair, which removes or writes
// locally AND tombstones or pushes the cloud copy. The original intent of
// this suite is unchanged: off must CLEAR the key (not write a falsy
// value, which ScanLabelScreen.getInitialStep would still not treat as
// "skip"), and on must set it the same way "Skip name" does.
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
    SettingsPage: ({ title, children }) => (<View><Text>{title}</Text>{children}</View>),
    SettingRow: ({ label, sub, rightElement }) => (
      <View>
        <Text>{label}</Text>
        {sub ? <Text>{sub}</Text> : null}
        {rightElement || null}
      </View>
    ),
    SectionHeader: ({ title }) => <Text>{title}</Text>,
    settingsStyles: { section: {}, dataPrivacyNote: {} },
    // CP-10 stage 3: SettingsDataScreen now calls useSettingsStyles() for its
    // live theme override; stand in for it the same way the other exports
    // here stand in for the real primitives.
    useSettingsStyles: () => ({}),
  };
});
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(() => Promise.resolve(null)),
  setItem: jest.fn(() => Promise.resolve()),
  removeItem: jest.fn(() => Promise.resolve()),
}));

import AsyncStorage from '@react-native-async-storage/async-storage';
import { deleteUserPref, setUserPref } from '../../lib/sync';
import useAppStore from '../../store/useAppStore';
import SettingsDataScreen from '../SettingsDataScreen';

const SCAN_SKIP_NAME_KEY = '@volyume_scan_skip_name';

async function flush() {
  await act(async () => { await Promise.resolve(); await Promise.resolve(); });
}

function findSwitch(tree) {
  return tree.root.findAll((n) => typeof n.props.onValueChange === 'function')[0];
}

describe('SettingsDataScreen "Skip name on label scans" toggle (L05-SL1)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    AsyncStorage.getItem.mockResolvedValue(null);
    useAppStore.mockImplementation((selector) => selector({ user: { id: 'u1' }, tier: 'pro' }));
  });

  test('free tier never sees the Pro-gated row', async () => {
    useAppStore.mockImplementation((selector) => selector({ user: { id: 'u1' }, tier: 'free' }));
    let tree;
    await act(async () => { tree = create(<SettingsDataScreen navigation={{}} />); });
    await flush();
    expect(tree.root.findAllByType('Text').some(n => n.children.join('') === 'Skip name on label scans')).toBe(false);
  });

  test('reads the persisted flag on focus and reflects it as on', async () => {
    AsyncStorage.getItem.mockImplementation((key) => (
      key === SCAN_SKIP_NAME_KEY ? Promise.resolve('true') : Promise.resolve(null)
    ));
    let tree;
    await act(async () => { tree = create(<SettingsDataScreen navigation={{}} />); });
    await flush();
    const sw = findSwitch(tree);
    expect(sw.props.value).toBe(true);
  });

  test('switching off clears the flag with removeItem, not a falsy setItem', async () => {
    AsyncStorage.getItem.mockImplementation((key) => (
      key === SCAN_SKIP_NAME_KEY ? Promise.resolve('true') : Promise.resolve(null)
    ));
    let tree;
    await act(async () => { tree = create(<SettingsDataScreen navigation={{}} />); });
    await flush();

    const sw = findSwitch(tree);
    await act(async () => { sw.props.onValueChange(false); });
    await flush();

    // deleteUserPref removes the key locally and tombstones the cloud row,
    // so the clear survives the next pull instead of being reverted by it.
    expect(deleteUserPref).toHaveBeenCalledWith('u1', SCAN_SKIP_NAME_KEY);
    expect(setUserPref).not.toHaveBeenCalled();
    expect(AsyncStorage.setItem).not.toHaveBeenCalledWith(SCAN_SKIP_NAME_KEY, expect.anything());
  });

  test('switching on sets the flag the same way "Skip name" does', async () => {
    let tree;
    await act(async () => { tree = create(<SettingsDataScreen navigation={{}} />); });
    await flush();

    const sw = findSwitch(tree);
    expect(sw.props.value).toBe(false);
    await act(async () => { sw.props.onValueChange(true); });
    await flush();

    expect(setUserPref).toHaveBeenCalledWith('u1', SCAN_SKIP_NAME_KEY, 'true');
    expect(deleteUserPref).not.toHaveBeenCalled();
  });
});

// D255: the sync line states a fact, so it waits for the status to be read.
describe('SettingsDataScreen Cloud sync row while the status is pending', () => {
  test('shows "Checking..." and no sync sentence', async () => {
    const { getStatus } = require('../../lib/sync');
    const { formatLastSynced } = require('../../lib/syncStatusLabel');
    jest.clearAllMocks();
    AsyncStorage.getItem.mockResolvedValue(null);
    useAppStore.mockImplementation((selector) => selector({ user: { id: 'u1' }, tier: 'pro' }));
    getStatus.mockImplementationOnce(() => new Promise(() => {}));
    let tree;
    await act(async () => { tree = create(<SettingsDataScreen navigation={{}} />); });
    await flush();
    const rows = tree.root.findAllByType('Text').map((n) => n.children.join(''));
    expect(rows).toContain('Checking...');
    expect(formatLastSynced).not.toHaveBeenCalled();
    await act(async () => { tree.unmount(); });
  });
});

// "Send to AI" (founder 25 Dec 2026): body weight goes in the message only when turned on here, on this phone.
describe('SettingsDataScreen "Include body weight in Send to AI" switch', () => {
  const KEY = '@volyume_send_to_ai_body_weight';
  // The free tier draws no label-scan switch, so the one switch found is this one.
  test.each([
    ['not yet read', { known: false }],
    ['calm mode or an open flag', { known: true, suppressed: true }],
    ['a failed read', { known: true, suppressed: true, readFailed: true }],
    ['a positive screening score', { known: true, scoffPositive: true }],
  ])('not drawn while figures are withheld: %s', async (_name, safety) => {
    jest.clearAllMocks();
    mockSafety = safety;
    AsyncStorage.getItem.mockResolvedValue(null);
    useAppStore.mockImplementation((selector) => selector({ user: { id: 'u1' }, tier: 'free' }));
    let tree;
    await act(async () => { tree = create(<SettingsDataScreen navigation={{}} />); });
    await flush();
    expect(tree.root.findAllByType('Text').map((n) => n.children.join(''))).not.toContain('Include body weight in Send to AI');
    expect(findSwitch(tree)).toBeUndefined();
    await act(async () => { tree.unmount(); });
    mockSafety = { known: true };
  });

  test('off by default; turning it on and off writes the device key and nothing to the cloud', async () => {
    jest.clearAllMocks();
    AsyncStorage.getItem.mockResolvedValue(null);
    useAppStore.mockImplementation((selector) => selector({ user: { id: 'u1' }, tier: 'free' }));
    let tree;
    await act(async () => { tree = create(<SettingsDataScreen navigation={{}} />); });
    await flush();
    expect(tree.root.findAllByType('Text').map((n) => n.children.join(''))).toContain('Include body weight in Send to AI');
    expect(findSwitch(tree).props.value).toBe(false);
    await act(async () => { findSwitch(tree).props.onValueChange(true); });
    await flush();
    expect(findSwitch(tree).props.value).toBe(true);
    expect(AsyncStorage.setItem).toHaveBeenLastCalledWith(KEY, 'true');
    await act(async () => { findSwitch(tree).props.onValueChange(false); });
    await flush();
    expect(AsyncStorage.setItem).toHaveBeenLastCalledWith(KEY, 'false');
    expect(setUserPref).not.toHaveBeenCalled();
    expect(deleteUserPref).not.toHaveBeenCalled();
    await act(async () => { tree.unmount(); });
  });
});
