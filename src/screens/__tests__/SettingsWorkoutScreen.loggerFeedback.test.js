/**
 * Logger enhancements stage 1: the Workout Settings switches for keep screen awake, haptics, rest timer vibration and
 * the set-logged sound. Real screen, mocked store: the rows are there with the owner's wording, the haptics row reads
 * and writes the ONE stored preference (accessibility.hapticsEnabled, the Display switch's), and each other switch
 * calls its own setter.
 */
import { create, act } from 'react-test-renderer';

jest.mock('../../store/useAppStore', () => ({ __esModule: true, default: jest.fn() }));
jest.mock('../../lib/haptics', () => ({ selection: jest.fn(), press: jest.fn(), commit: jest.fn() }));
jest.mock('../../lib/errorLog', () => ({ logError: jest.fn(), logWarn: jest.fn(), logInfo: jest.fn() }));
// Added 2026-12-20 (usability round one, A3): the screen reads the phone's notification permission, never prompting.
jest.mock('../../lib/notifications/permissions', () => ({ getNotificationPermissionStatus: jest.fn(async () => 'granted') }));
jest.mock('../../lib/notifications/restForeground', () => ({
  canScheduleExactAlarms: jest.fn(async () => true),
  requestExactAlarmAccess: jest.fn(async () => {}),
}));
jest.mock('@react-navigation/native', () => ({
  useFocusEffect: (cb) => { const { useEffect } = require('react'); useEffect(() => cb(), [cb]); },
  useNavigation: () => ({ navigate: jest.fn(), goBack: jest.fn() }),
}));

const RN = require('react-native');
const useAppStore = require('../../store/useAppStore').default;
import SettingsWorkoutScreen from '../SettingsWorkoutScreen';

const setters = {};
async function mount(over = {}) {
  jest.spyOn(RN, 'useWindowDimensions').mockReturnValue({ width: 360, height: 800, scale: 2, fontScale: 1 });
  ['setKeepScreenAwake', 'setRestVibrationEnabled', 'setSetCompleteSoundEnabled', 'setAccessibilityPref'].forEach((k) => { setters[k] = jest.fn(); });
  useAppStore.mockImplementation((sel) => sel({
    user: { id: 'u' }, userProfile: { sessionLengthMinutes: 60 }, saveLocalProfile: jest.fn(),
    defaultRestSeconds: 90, setDefaultRestSeconds: jest.fn(), autoStartRestTimer: true, setAutoStartRestTimer: jest.fn(),
    openRestViewAfterLog: false, setOpenRestViewAfterLog: jest.fn(), restEndAlertEnabled: true, setRestEndAlertEnabled: jest.fn(),
    restSoundsEnabled: true, setRestSoundsEnabled: jest.fn(), workoutPrefsLoaded: true, loadWorkoutPrefs: jest.fn(),
    keepScreenAwake: true, restVibrationEnabled: true, setCompleteSoundEnabled: false, accessibility: {},
    ...setters, ...over,
  }));
  let tree;
  await act(async () => { tree = create(<SettingsWorkoutScreen />); });
  return tree;
}

const texts = (tree) => tree.root.findAll((n) => typeof n.type === 'string' && n.type === 'Text').map((n) => [].concat(n.props.children).join(''));
const switches = (tree) => tree.root.findAll((n) => n.type === RN.Switch);
// The switch sitting in the same row as a label.
const switchFor = (tree, label) => {
  const row = tree.root.findAll((n) => typeof n.type !== 'string' && n.props && n.props.label === label && n.props.rightElement)[0];
  return row.props.rightElement;
};

afterEach(() => { jest.restoreAllMocks(); });

test('the four rows are there with plain wording', async () => {
  const tree = await mount();
  const all = texts(tree).join('|');
  expect(all).toContain('Keep screen awake');
  expect(all).toContain('Prevent your screen from locking during an active workout.');
  expect(all).toContain('Haptics');
  expect(all).toContain('Rest timer vibration');
  expect(all).toContain('Set logged sound');
  expect(all).not.toMatch(/—/);
});

test('defaults: keep awake on, haptics on, vibration on, set sound off', async () => {
  const tree = await mount();
  expect(switchFor(tree, 'Keep screen awake').props.value).toBe(true);
  expect(switchFor(tree, 'Haptics').props.value).toBe(true);
  expect(switchFor(tree, 'Rest timer vibration').props.value).toBe(true);
  expect(switchFor(tree, 'Set logged sound').props.value).toBe(false);
});

test('each switch writes through its own setter; haptics uses the one stored preference', async () => {
  const tree = await mount();
  act(() => switchFor(tree, 'Keep screen awake').props.onValueChange(false));
  expect(setters.setKeepScreenAwake).toHaveBeenCalledWith(false);
  act(() => switchFor(tree, 'Rest timer vibration').props.onValueChange(false));
  expect(setters.setRestVibrationEnabled).toHaveBeenCalledWith(false);
  act(() => switchFor(tree, 'Set logged sound').props.onValueChange(true));
  expect(setters.setSetCompleteSoundEnabled).toHaveBeenCalledWith(true);
  act(() => switchFor(tree, 'Haptics').props.onValueChange(false));
  expect(setters.setAccessibilityPref).toHaveBeenCalledWith('hapticsEnabled', false);
});

test('the haptics row reflects an off stored preference', async () => {
  const tree = await mount({ accessibility: { hapticsEnabled: false } });
  expect(switchFor(tree, 'Haptics').props.value).toBe(false);
  expect(switches(tree).length).toBeGreaterThan(0);
});
