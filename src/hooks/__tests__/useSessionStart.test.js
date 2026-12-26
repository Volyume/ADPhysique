/**
 * useSessionStart: the hook must not leave a start latched after it succeeds.
 *
 * LOC-1025 review: `starting` was set on confirm and cleared only on error, and only
 * HomeScreen reset it on focus, so on Train (whose tab root stays mounted) every start
 * after the first returned false: no sheet, no toast, no workout. Two `begin` calls in
 * a row on one mounted instance must both start a workout.
 */
const mockCreateWorkout = jest.fn(async () => ({ id: `w-${Math.random()}`, startedAt: 1 }));
jest.mock('../../lib/database', () => ({ createWorkout: (...a) => mockCreateWorkout(...a) }));
jest.mock('../../lib/sessionAdjustments', () => ({ computeAndLogSessionAdjustments: jest.fn(async () => null) }));
jest.mock('../../lib/errorLog', () => ({ logError: jest.fn() }));
jest.mock('../../components/AppAlert', () => ({ appAlert: jest.fn() }));
const mockStore = { activeWorkout: null };
jest.mock('../../store/useAppStore', () => ({
  __esModule: true,
  default: Object.assign(jest.fn((sel) => sel(mockStore)), { getState: () => mockStore }),
}));
jest.mock('../../navigation/navigateCrossTab', () => ({
  openLiveWorkout: jest.fn(),
  navigateInStackOrCrossTab: (nav, tab, screen, params) => nav.navigate(screen, params),
}));

import { create, act } from 'react-test-renderer';
import AsyncStorage from '@react-native-async-storage/async-storage';
import useSessionStart from '../useSessionStart';
import { INTENT_PROMPT_OFF_KEY, TODAYS_READINESS_KEY_FOR } from '../../lib/sessionStart';
import { appAlert } from '../../components/AppAlert';

test('a door that does not draw `starting` is not redrawn before the workout is made, and a second tap is refused', async () => {
  await AsyncStorage.setItem(INTENT_PROMPT_OFF_KEY, 'true');
  let draws = 0; let api; let made;
  mockCreateWorkout.mockImplementationOnce(() => new Promise((r) => { made = r; }));
  const startWorkout = jest.fn();
  const navigation = { navigate: jest.fn() };
  const toast = { show: jest.fn() };
  function Door() {
    draws += 1;
    api = useSessionStart({ navigation, userId: 'u1', startWorkout, setSessionAdjustments: jest.fn(), toast });
    return null;
  }
  await act(async () => { create(<Door />); });
  const before = draws;
  let first; let second;
  await act(async () => {
    first = api.begin({ routineId: 'r1', initialExercises: [] });
    await new Promise((r) => { setTimeout(r, 20); });
    second = await api.begin({ routineId: 'r1', initialExercises: [] });
  });
  expect(second).toBe(false);
  expect(draws).toBe(before);
  await act(async () => { made({ id: 'w1', startedAt: 1 }); await first; });
  expect(startWorkout).toHaveBeenCalledTimes(1);
  mockCreateWorkout.mockClear();
});

test('two starts in a row on one mounted instance both start a workout', async () => {
  await AsyncStorage.setItem(INTENT_PROMPT_OFF_KEY, 'true'); // the readiness ask is off: commit at once
  const navigation = { navigate: jest.fn() };
  const startWorkout = jest.fn();
  let api;
  function Probe() {
    api = useSessionStart({ navigation, userId: 'u1', startWorkout, setSessionAdjustments: jest.fn(), toast: { show: jest.fn() } });
    return null;
  }
  await act(async () => { create(<Probe />); });
  let first; let second;
  await act(async () => { first = await api.begin({ routineId: 'r1', initialExercises: [] }); });
  await act(async () => { second = await api.begin({ routineId: 'r2', initialExercises: [] }); });
  expect({ first, second }).toEqual({ first: true, second: true });
  expect(mockCreateWorkout).toHaveBeenCalledTimes(2);
  expect(startWorkout).toHaveBeenCalledTimes(2);
  expect(api.starting).toBe(false);
});

describe('a workout started from another door while this one is opening', () => {
  async function mountDoor() {
    await AsyncStorage.removeItem(INTENT_PROMPT_OFF_KEY);
    await AsyncStorage.removeItem(TODAYS_READINESS_KEY_FOR('u1'));
    const door = { startWorkout: jest.fn() };
    function Door() {
      door.api = useSessionStart({ navigation: { navigate: jest.fn() }, userId: 'u1', startWorkout: door.startWorkout, setSessionAdjustments: jest.fn(), toast: { show: jest.fn() } });
      return null;
    }
    let tree;
    await act(async () => { tree = create(<Door />); });
    door.redraw = () => act(async () => { tree.update(<Door />); });
    return door;
  }
  beforeEach(() => { mockCreateWorkout.mockClear(); appAlert.mockClear(); });
  afterEach(() => { mockStore.activeWorkout = null; mockCreateWorkout.mockClear(); appAlert.mockClear(); });

  test('during the wait for the sheet: the sheet does not open and the start is dropped', async () => {
    const door = await mountDoor();
    let taken;
    await act(async () => {
      const going = door.api.begin({ routineId: 'r1', initialExercises: [] });
      mockStore.activeWorkout = { id: 'blank' };
      taken = await going;
    });
    expect(taken).toBe(false);
    expect(door.api.showSheet).toBe(false);
    await act(async () => { await door.api.sheetProps.onConfirm(null, {}); });
    expect(mockCreateWorkout).not.toHaveBeenCalled();
  });

  test('with the sheet open: the answer is refused as a second start is, and the live workout stays', async () => {
    const door = await mountDoor();
    await act(async () => { await door.api.begin({ routineId: 'r1', initialExercises: [] }); });
    expect(door.api.showSheet).toBe(true);
    mockStore.activeWorkout = { id: 'blank' };
    await act(async () => { await door.api.sheetProps.onConfirm(null, {}); });
    expect(appAlert).toHaveBeenCalledTimes(1);
    expect(mockCreateWorkout).not.toHaveBeenCalled();
    expect(door.startWorkout).not.toHaveBeenCalled();
    // Nothing is left latched: once that workout is gone this door starts again.
    mockStore.activeWorkout = null;
    await door.redraw(); // the mocked store does not redraw its subscribers itself
    let again;
    await act(async () => { again = await door.api.begin({ routineId: 'r1', initialExercises: [] }); });
    expect(again).toBe(true);
  });
});
