/**
 * LOC-1024 (LOC-855 piece 20b, p5; register F-405): the one repeat path.
 *
 * Before, Train's Recent sessions asked the readiness question, started the workout and logged the session's
 * adjustments, while History's "Repeat as-is" started at once with neither. Both now call useRepeatSession.repeat.
 * Pins the shared behaviour: the readiness ask unless the person turned it off, createWorkout with the intent and the
 * routine, startWorkout with the performed exercises, the cross-tab navigation with starterSession false, the
 * adjustments in the background, a calm toast when something was left out or the start fails, and one start at a time.
 */
import { create, act } from 'react-test-renderer';

const mockToast = jest.fn();
// The alert dialog draws the kit's Button, which reaches the haptics module; the native module is absent under Jest.
jest.mock('expo-haptics', () => ({ selectionAsync: jest.fn(), impactAsync: jest.fn(), notificationAsync: jest.fn(), ImpactFeedbackStyle: {}, NotificationFeedbackType: {} }));
jest.mock('../../components/Toast', () => ({ useToast: () => ({ show: (...a) => mockToast(...a) }) }));
let mockSheetProps = null;
jest.mock('../../components/SessionIntentSheet', () => (props) => { mockSheetProps = props; return null; });
const mockStart = jest.fn();
const mockSetAdjust = jest.fn();
jest.mock('../../store/useAppStore', () => ({
  __esModule: true,
  default: Object.assign(
    jest.fn((selector) => selector({ user: { id: 'u1' }, startWorkout: mockStart, setSessionAdjustments: mockSetAdjust })),
    { getState: () => ({ activeWorkout: null }) },
  ),
}));
jest.mock('zustand/react/shallow', () => ({ useShallow: (fn) => fn }));
const mockCreate = jest.fn();
jest.mock('../../lib/database', () => ({ createWorkout: (...a) => mockCreate(...a) }));
const mockPrepare = jest.fn();
jest.mock('../../lib/repeatSession', () => ({ prepareRepeatSession: (...a) => mockPrepare(...a) }));
const mockAdjust = jest.fn(() => Promise.resolve(['adj']));
jest.mock('../../lib/sessionAdjustments', () => ({ computeAndLogSessionAdjustments: (...a) => mockAdjust(...a) }));
jest.mock('../../lib/errorLog', () => ({ logError: jest.fn() }));
const mockGetItem = jest.fn();
jest.mock('@react-native-async-storage/async-storage', () => ({ getItem: (...a) => mockGetItem(...a) }));

import useRepeatSession from '../useRepeatSession';

let api;
function Probe({ navigation }) { api = useRepeatSession({ navigation }); return api.sheet; }
const flush = () => act(async () => { await Promise.resolve(); await Promise.resolve(); await Promise.resolve(); });
const EXERCISES = [{ exercise: { id: 'e1' }, routineExercise: { id: 'r1' }, sets: [] }];
const SESSION = { id: 'w1', routineId: 'rt1' };

async function mount() {
  const navigation = { navigate: jest.fn() };
  await act(async () => { create(<Probe navigation={navigation} />); });
  return navigation;
}

beforeEach(() => {
  jest.clearAllMocks();
  mockSheetProps = null;
  mockGetItem.mockResolvedValue(null);
  mockPrepare.mockResolvedValue({ routineId: 'rt1', initialExercises: EXERCISES, leftOutNote: null });
  mockCreate.mockResolvedValue({ id: 'new-w' });
});

describe('F-405: one repeat path', () => {
  test('it asks the readiness question first and starts nothing until it is answered', async () => {
    await mount();
    await act(async () => { await api.repeat(SESSION); });
    await flush();
    expect(mockSheetProps.visible).toBe(true);
    expect(mockCreate).not.toHaveBeenCalled();
    expect(mockStart).not.toHaveBeenCalled();
  });

  test('an answered ask starts the workout with the intent, the routine and the performed exercises, then logs the adjustments', async () => {
    const navigation = await mount();
    await act(async () => { await api.repeat(SESSION); });
    await act(async () => { await mockSheetProps.onConfirm('strength', { energyScore: 4, sleepQuality: 3, soreness24hBefore: 2 }); });
    await flush();
    expect(mockCreate).toHaveBeenCalledWith('u1', 'rt1', { intent: 'strength', energyScore: 4, sleepQuality: 3, soreness24hBefore: 2 });
    expect(mockStart).toHaveBeenCalledWith({ id: 'new-w' }, EXERCISES);
    // RE-POINTED (LOC-1095 combine): the repeat runs LOC-1025's one start path (lib/sessionStart.js, F-295/F-296),
    // which opens the logger in the stack the person is in, still never as a starter session.
    expect(navigation.navigate).toHaveBeenCalledWith('ActiveWorkout', expect.objectContaining({ starterSession: false }));
    expect(mockAdjust).toHaveBeenCalledWith({ userId: 'u1', workout: { id: 'new-w' }, exercises: EXERCISES });
    expect(mockSetAdjust).toHaveBeenCalledWith(['adj']);
  });

  test('a person who turned the readiness ask off starts at once, with no readiness signal', async () => {
    mockGetItem.mockResolvedValue('true');
    const navigation = await mount();
    await act(async () => { await api.repeat(SESSION); });
    await flush();
    expect(mockCreate).toHaveBeenCalledWith('u1', 'rt1', { intent: null, soreness24hBefore: null, sleepQuality: null, energyScore: null });
    expect(mockStart).toHaveBeenCalledTimes(1);
    expect(navigation.navigate).toHaveBeenCalledTimes(1);
  });

  test('readiness already answered today starts at once and carries the answer', async () => {
    const { todayLocalKey } = require('../../lib/dayKey');
    const saved = { day: todayLocalKey(), intent: 'strength', readiness: { energyScore: 4, sleepQuality: 3, soreness24hBefore: 2 } };
    mockGetItem.mockImplementation(async (key) => (key.startsWith('@volyume_readiness_today_') ? JSON.stringify(saved) : null));
    await mount();
    await act(async () => { await api.repeat(SESSION); });
    await flush();
    expect(mockSheetProps?.visible).not.toBe(true);
    expect(mockCreate).toHaveBeenCalledWith('u1', 'rt1', { intent: 'strength', energyScore: 4, sleepQuality: 3, soreness24hBefore: 2 });
    expect(mockStart).toHaveBeenCalledTimes(1);
  });

  test('anything left out is said calmly and the repeat goes on', async () => {
    mockPrepare.mockResolvedValue({ routineId: null, initialExercises: EXERCISES, leftOutNote: 'One exercise from that session is not on this device, so it was left out.' });
    await mount();
    await act(async () => { await api.repeat(SESSION); });
    expect(mockToast).toHaveBeenCalledWith('One exercise from that session is not on this device, so it was left out.', { variant: 'info', duration: 5000 });
    expect(mockSheetProps.visible).toBe(true);
  });

  test('a session that cannot be read says so and starts nothing', async () => {
    mockPrepare.mockRejectedValue(new Error('unreadable'));
    await mount();
    await act(async () => { await api.repeat(SESSION); });
    expect(mockToast).toHaveBeenCalledWith('Could not repeat that workout. Please try again.', { variant: 'error' });
    expect(mockCreate).not.toHaveBeenCalled();
  });

  test('a start that fails says so', async () => {
    mockCreate.mockRejectedValue(new Error('db'));
    await mount();
    await act(async () => { await api.repeat(SESSION); });
    await act(async () => { await mockSheetProps.onConfirm(null, {}); });
    expect(mockToast).toHaveBeenCalledWith('Could not start that workout. Please try again.', { variant: 'error' });
    expect(mockStart).not.toHaveBeenCalled();
  });

  test('closing the ask drops the repeat: a later confirm starts nothing', async () => {
    await mount();
    await act(async () => { await api.repeat(SESSION); });
    await act(async () => { mockSheetProps.onClose(); });
    await act(async () => { await mockSheetProps.onConfirm(null, {}); });
    expect(mockCreate).not.toHaveBeenCalled();
  });

  test('both screens read this one hook and neither rebuilds a repeat itself', () => {
    const fs = require('fs');
    const path = require('path');
    const read = (...p) => fs.readFileSync(path.join(__dirname, '..', '..', ...p), 'utf8');
    expect(read('screens', 'PlansScreen.js')).toMatch(/useRepeatSession\(\{ navigation \}\)/);
    expect(read('screens', 'PlansScreen.js')).not.toMatch(/prepareRepeatSession|confirmRepeatStart/);
    expect(read('hooks', 'useSessionOptions.js')).toMatch(/useRepeatSession\(\{ navigation \}\)/);
    expect(read('hooks', 'useSessionOptions.js')).not.toMatch(/async function repeatAsIs|createWorkout\(|label: 'View in Plans'/);
    expect(read('screens', 'WorkoutSummaryScreen.js')).toMatch(/sessionOptions\.repeat\(/);
  });
});
