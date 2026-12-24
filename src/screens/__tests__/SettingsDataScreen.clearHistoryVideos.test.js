// lead ruling 2026-12-23: text a person reads says "workout", not "session"; the wording pins below follow.
/**
 * P0-1 sweep (A-10, F-5): Settings > Your data > "Clear workout history"
 * deletes every workout video kept on the phone (clearWorkoutHistory runs
 * deleteAllClipsForUser), and videos are never in the cloud. The confirmation
 * used to say only "sessions and sets ... personal records" and so deleted
 * device-only media without saying so.
 *
 * Pins, on the real screen and the real shared helper (the database is a
 * double that answers the video count):
 *   - with videos on the phone the confirmation names them with the count and
 *     the right plural ("1 workout video is", "3 workout videos are");
 *   - with none, and a clean read, the confirmation is word for word as before;
 *   - a read that fails is never "none": it says videos MAY be deleted too;
 *   - the count is read BEFORE the confirmation shows, and Cancel deletes
 *     nothing (clearWorkoutHistory is called only by "Clear everything").
 */
import { create, act } from 'react-test-renderer';

jest.mock('../../store/useAppStore', () => ({ __esModule: true, default: jest.fn() }));
jest.mock('zustand/react/shallow', () => ({ useShallow: (fn) => fn }));
jest.mock('@react-navigation/native', () => ({
  useFocusEffect: (cb) => { const React = require('react'); React.useEffect(() => cb(), [cb]); },
}));
const mockAlerts = [];
jest.mock('../../components/AppAlert', () => ({
  appAlert: (title, message, buttons) => { mockAlerts.push({ title, message, buttons }); },
}));
jest.mock('../../components/Toast', () => ({ useToast: () => ({ show: jest.fn() }) }));
jest.mock('../../lib/haptics', () => ({ selection: jest.fn() }));
jest.mock('../../lib/errorLog', () => ({ logError: jest.fn() }));
jest.mock('../../lib/supabase', () => ({ getSupabaseClient: jest.fn() }));
const mockClearWorkoutHistory = jest.fn(async () => {});
const mockGetFirst = jest.fn();
const mockGetWorkout = jest.fn();
jest.mock('../../lib/database', () => ({
  clearWorkoutHistory: (...a) => mockClearWorkoutHistory(...a),
  getWorkoutById: (...a) => mockGetWorkout(...a),
  buildWorkoutCSV: jest.fn(),
  db: jest.fn(async () => ({ getFirstAsync: (...a) => mockGetFirst(...a) })),
}));
jest.mock('expo-file-system/legacy', () => ({
  documentDirectory: '/doc/',
  getInfoAsync: jest.fn(async () => ({ exists: false })),
  readDirectoryAsync: jest.fn(async () => []),
}));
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
    SettingsPage: ({ title, children }) => (<View><Text>{title}</Text>{children}</View>),
    SettingRow: ({ label, sub, onPress }) => (
      <View testID={`row-${label}`} accessibilityLabel={label} onPress={onPress}>
        <Text>{label}</Text>
        {sub ? <Text>{sub}</Text> : null}
      </View>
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
jest.mock('../../lib/clips/store', () => ({
  getClipsStorage: jest.fn(async () => ({ count: 0, bytes: 0 })),
  getKeepDays: jest.fn(async () => 30),
  setKeepDays: jest.fn(),
  sweepExpiredClips: jest.fn(async () => 0),
  countExpiredClips: jest.fn(async () => 0),
  countClipsForWorkout: jest.fn(async () => 1),
  deleteAllClipsForUser: jest.fn(async () => 0),
}));

import useAppStore from '../../store/useAppStore';
import SettingsDataScreen from '../SettingsDataScreen';

const BASE = 'This permanently deletes all your logged workouts and sets. Your personal records will also be cleared as they are calculated from your history.';
const TAIL = 'This cannot be undone.';

const endWorkout = jest.fn();
function setActive(activeWorkout) { useAppStore.getState = () => ({ activeWorkout, endWorkout }); }

async function flush() {
  await act(async () => { await Promise.resolve(); await Promise.resolve(); await Promise.resolve(); });
}
async function mount() {
  let tree;
  await act(async () => { tree = create(<SettingsDataScreen navigation={{}} />); });
  await flush();
  return tree;
}
async function tapClearHistory(tree) {
  const row = tree.root.findAll((n) => n.props.testID === 'row-Clear workout history')[0];
  await act(async () => { await row.props.onPress(); });
  await flush();
}

beforeEach(() => {
  jest.clearAllMocks();
  mockAlerts.length = 0;
  useAppStore.mockImplementation((selector) => selector({ user: { id: 'u1' }, tier: 'free' }));
  setActive(null);
});

describe('Clear workout history confirmation', () => {
  test('with videos on the phone it names them with the count', async () => {
    mockGetFirst.mockResolvedValue({ n: 3 });
    await tapClearHistory(await mount());
    expect(mockAlerts).toHaveLength(1);
    expect(mockAlerts[0].title).toBe('Clear workout history?');
    expect(mockAlerts[0].message).toBe(
      `${BASE} The 3 workout videos kept only on this phone are deleted too. ${TAIL}`,
    );
  });

  test('one video reads "is", not "are"', async () => {
    mockGetFirst.mockResolvedValue({ n: 1 });
    await tapClearHistory(await mount());
    expect(mockAlerts[0].message).toBe(
      `${BASE} The 1 workout video kept only on this phone is deleted too. ${TAIL}`,
    );
  });

  test('with none on the phone the confirmation is word for word as before', async () => {
    mockGetFirst.mockResolvedValue({ n: 0 });
    await tapClearHistory(await mount());
    expect(mockAlerts[0].message).toBe(`${BASE} ${TAIL}`);
  });

  test('a failed count is never read as none', async () => {
    mockGetFirst.mockRejectedValue(new Error('disk I/O error'));
    await tapClearHistory(await mount());
    expect(mockAlerts[0].message).toBe(
      `${BASE} Any workout videos kept only on this phone are deleted too. ${TAIL}`,
    );
  });

  test('the count is for this account, and Cancel deletes nothing; only "Clear everything" clears', async () => {
    mockGetFirst.mockResolvedValue({ n: 2 });
    await tapClearHistory(await mount());
    expect(mockGetFirst).toHaveBeenCalledWith(expect.stringContaining('workout_clips'), ['u1']);
    expect(mockAlerts[0].buttons.map((b) => b.text)).toEqual(['Cancel', 'Clear everything']);
    expect(mockClearWorkoutHistory).not.toHaveBeenCalled();
    await act(async () => { await mockAlerts[0].buttons[1].onPress(); });
    expect(mockClearWorkoutHistory).toHaveBeenCalledWith('u1');
  });
});

describe('Clear workout history with a workout open', () => {
  const clear = async () => {
    await tapClearHistory(await mount());
    await act(async () => { await mockAlerts[0].buttons[1].onPress(); });
  };
  beforeEach(() => { mockGetFirst.mockResolvedValue({ n: 0 }); });

  test('a workout in progress is named in the confirmation and kept', async () => {
    setActive({ id: 'w-open' });
    mockGetWorkout.mockResolvedValue({ id: 'w-open', isCompleted: 0 });
    await clear();
    expect(mockAlerts[0].message).toBe(`${BASE} Your workout in progress is kept. ${TAIL}`);
    expect(mockClearWorkoutHistory).toHaveBeenCalledWith('u1', { keepWorkoutId: 'w-open' });
    expect(endWorkout).not.toHaveBeenCalled();
  });

  test('the videos of the workout that stays are not counted as deleted', async () => {
    setActive({ id: 'w-open' });
    mockGetWorkout.mockResolvedValue({ id: 'w-open', isCompleted: 0 });
    mockGetFirst.mockResolvedValue({ n: 3 });
    await clear();
    expect(mockAlerts[0].message).toContain('The 2 workout videos kept only on this phone are deleted too.');
  });

  test('a workout that cannot be read counts as in progress', async () => {
    setActive({ id: 'w-open' });
    mockGetWorkout.mockRejectedValue(new Error('disk I/O error'));
    await clear();
    expect(mockClearWorkoutHistory).toHaveBeenCalledWith('u1', { keepWorkoutId: 'w-open' });
    expect(endWorkout).not.toHaveBeenCalled();
  });

  test('a bar left by a workout that no longer exists is closed', async () => {
    setActive({ id: 'w-gone' });
    mockGetWorkout.mockResolvedValue(null);
    await clear();
    expect(mockAlerts[0].message).toBe(`${BASE} ${TAIL}`);
    expect(mockClearWorkoutHistory).toHaveBeenCalledWith('u1');
    expect(endWorkout).toHaveBeenCalledTimes(1);
  });
});
