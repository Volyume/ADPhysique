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
jest.mock('../../store/useAppStore', () => ({ __esModule: true, default: jest.fn((sel) => sel({ activeWorkout: null })) }));
jest.mock('../../navigation/navigateCrossTab', () => ({
  openLiveWorkout: jest.fn(),
  navigateInStackOrCrossTab: (nav, tab, screen, params) => nav.navigate(screen, params),
}));

import { create, act } from 'react-test-renderer';
import AsyncStorage from '@react-native-async-storage/async-storage';
import useSessionStart from '../useSessionStart';
import { INTENT_PROMPT_OFF_KEY } from '../../lib/sessionStart';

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
