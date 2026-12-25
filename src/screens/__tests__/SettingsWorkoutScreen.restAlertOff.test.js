/**
 * Usability round one (2026-12-20), A3 (U-009): when the phone's own notification permission is denied, Settings >
 * Workout shows the rest alert row as "Off in your phone's settings" and the row opens the phone's settings
 * (Linking.openSettings) instead of a dead switch. When the permission is not denied the switch is as before.
 */
import { create, act } from 'react-test-renderer';

jest.mock('../../store/useAppStore', () => ({ __esModule: true, default: jest.fn() }));
jest.mock('../../lib/haptics', () => ({ selection: jest.fn(), press: jest.fn(), commit: jest.fn() }));
jest.mock('../../lib/errorLog', () => ({ logError: jest.fn(), logWarn: jest.fn(), logInfo: jest.fn() }));
jest.mock('../../lib/notifications/restForeground', () => ({
  canScheduleExactAlarms: jest.fn(async () => true),
  requestExactAlarmAccess: jest.fn(async () => {}),
}));
jest.mock('../../lib/notifications/permissions', () => ({
  getNotificationPermissionStatus: jest.fn(),
}));
jest.mock('@react-navigation/native', () => ({
  useFocusEffect: (cb) => { const { useEffect } = require('react'); useEffect(() => cb(), [cb]); },
  useNavigation: () => ({ navigate: jest.fn(), goBack: jest.fn() }),
}));

const RN = require('react-native');
const useAppStore = require('../../store/useAppStore').default;
const { getNotificationPermissionStatus } = require('../../lib/notifications/permissions');
import SettingsWorkoutScreen from '../SettingsWorkoutScreen';

async function mount(status, store = {}) {
  getNotificationPermissionStatus.mockResolvedValue(status);
  jest.spyOn(RN, 'useWindowDimensions').mockReturnValue({ width: 360, height: 800, scale: 2, fontScale: 1 });
  useAppStore.mockImplementation((sel) => sel({
    user: { id: 'u' }, userProfile: { sessionLengthMinutes: 60 }, saveLocalProfile: jest.fn(),
    defaultRestSeconds: 90, setDefaultRestSeconds: jest.fn(), autoStartRestTimer: true, setAutoStartRestTimer: jest.fn(),
    openRestViewAfterLog: false, setOpenRestViewAfterLog: jest.fn(), restEndAlertEnabled: true, setRestEndAlertEnabled: jest.fn(),
    restSoundsEnabled: true, setRestSoundsEnabled: jest.fn(), workoutPrefsLoaded: true, loadWorkoutPrefs: jest.fn(),
    keepScreenAwake: true, restVibrationEnabled: true, setCompleteSoundEnabled: false, accessibility: {}, ...store,
  }));
  let tree;
  await act(async () => { tree = create(<SettingsWorkoutScreen />); });
  return tree;
}
const rowFor = (tree, label) => tree.root.findAll((n) => typeof n.type !== 'string' && n.props && n.props.label === label && ('rightElement' in n.props || 'onPress' in n.props))[0];
afterEach(() => { jest.restoreAllMocks(); });

test('denied: the row reads "Off in your phone\'s settings", has no switch, and opens the phone\'s settings', async () => {
  const open = jest.fn().mockResolvedValue();
  RN.Linking.openSettings = open;
  const tree = await mount('denied');
  const row = rowFor(tree, 'Rest finished alert');
  expect(row.props.sub).toBe("Off in your phone's settings, so you get no alert when rest ends");
  expect(row.props.rightElement).toBeUndefined();
  expect(typeof row.props.onPress).toBe('function');
  await act(async () => { row.props.onPress(); });
  expect(open).toHaveBeenCalledTimes(1);
});

test('granted or not yet asked: the switch is there as before and nothing opens the phone\'s settings', async () => {
  for (const status of ['granted', 'undetermined']) {
    const tree = await mount(status);
    const row = rowFor(tree, 'Rest finished alert');
    expect(row.props.sub).toBe('Sound and vibration when rest ends.');
    expect(row.props.rightElement).toBeTruthy();
    expect(row.props.onPress).toBeUndefined();
  }
});

test('switched off in the app: the row says what that costs', async () => {
  const tree = await mount('granted', { restEndAlertEnabled: false });
  expect(rowFor(tree, 'Rest finished alert').props.sub).toBe('Off: you get no alert when rest ends.');
});
