/**
 * F-296 (LOC-855 piece 20c-1): Today and every Train door run ONE start path.
 *
 * Before this, Today's Start asked the readiness question and computed the
 * session adjustments, while Train's Start (the plan's next workout, a saved
 * workout, a plan day, a routine) created the workout and went straight in with
 * neither, so the coaching input depended on the door. This pins the shared
 * module's sequence (readiness written to the workout, startWorkout, the logger
 * opened in the stack the person started from, adjustments computed and handed to
 * the store) and, at source level, that no door builds its own start any more.
 */
const fs = require('fs');
const path = require('path');

const mockCreateWorkout = jest.fn(async () => ({ id: 'w-new', startedAt: 1 }));
const mockCompute = jest.fn(async () => ({ setDelta: 0, notes: ['n'] }));
jest.mock('../database', () => ({ createWorkout: (...a) => mockCreateWorkout(...a) }));
const mockPrime = jest.fn(async () => {});
jest.mock('../loggerHistory', () => ({ primeLoggerHistory: (...a) => mockPrime(...a) }));
jest.mock('../sessionAdjustments', () => ({ computeAndLogSessionAdjustments: (...a) => mockCompute(...a) }));

const {
  commitSessionStart, isReadinessAskOff, NO_READINESS, refuseStartWhileLive,
  rememberTodaysReadiness, todaysReadiness, TODAYS_READINESS_KEY_FOR,
} = require('../sessionStart');
const AsyncStorage = require('@react-native-async-storage/async-storage');
const store = AsyncStorage.default ?? AsyncStorage;

const SRC = (rel) => fs.readFileSync(path.join(__dirname, '..', '..', rel), 'utf8');

beforeEach(() => { jest.clearAllMocks(); });

describe('commitSessionStart: one sequence for every door', () => {
  test('creates the workout with the readiness, starts it, opens the logger in-stack, computes adjustments', async () => {
    const startWorkout = jest.fn();
    const setSessionAdjustments = jest.fn();
    const navigation = { navigate: jest.fn() };
    const exercises = [{ exercise: { id: 'e1' }, sets: [] }];
    const readiness = { soreness24hBefore: 2, sleepQuality: 3, energyScore: 4 };
    await commitSessionStart({
      userId: 'u1',
      pending: { routineId: 'r1', initialExercises: exercises, mesocycleWeekId: 'wk', routineName: 'Upper A' },
      intent: 'hard', readiness, startWorkout, setSessionAdjustments, navigation,
    });
    expect(mockCreateWorkout).toHaveBeenCalledWith('u1', 'r1', { intent: 'hard', ...readiness, mesocycleWeekId: 'wk' });
    expect(startWorkout).toHaveBeenCalledWith({ id: 'w-new', startedAt: 1 }, exercises);
    // In the stack the person started from: never the Today tab (F-295).
    expect(navigation.navigate).toHaveBeenCalledWith('ActiveWorkout', { starterSession: false, starterRoutineName: 'Upper A' });
    expect(mockCompute).toHaveBeenCalledWith({ userId: 'u1', workout: { id: 'w-new', startedAt: 1 }, exercises });
    await Promise.resolve(); await Promise.resolve();
    expect(setSessionAdjustments).toHaveBeenCalledWith({ setDelta: 0, notes: ['n'] });
  });

  test('the first exercise\'s past sets are read before the logger opens, and a read that hangs does not hold it', async () => {
    const navigation = { navigate: jest.fn() };
    const go = () => commitSessionStart({
      userId: 'u1', pending: { routineId: 'r1', initialExercises: [{ exercise: { id: 'e1' }, sets: [] }] },
      intent: null, readiness: NO_READINESS, startWorkout: jest.fn(), setSessionAdjustments: jest.fn(), navigation,
    });
    mockPrime.mockImplementationOnce(async () => { expect(navigation.navigate).not.toHaveBeenCalled(); });
    await go();
    expect(mockPrime).toHaveBeenCalledWith({ userId: 'u1', exerciseId: 'e1', routineId: 'r1' });
    mockPrime.mockReturnValueOnce(new Promise(() => {}));
    await go();
    expect(navigation.navigate).toHaveBeenCalledTimes(2);
  });

  test('a failed adjustment never fails the start, and afterStart runs once', async () => {
    mockCompute.mockRejectedValueOnce(new Error('boom'));
    const afterStart = jest.fn();
    const navigation = { navigate: jest.fn() };
    await expect(commitSessionStart({
      userId: 'u1', pending: { routineId: 'r1', initialExercises: [], afterStart },
      intent: null, readiness: NO_READINESS, startWorkout: jest.fn(), setSessionAdjustments: jest.fn(), navigation,
    })).resolves.toEqual({ id: 'w-new', startedAt: 1 });
    expect(afterStart).toHaveBeenCalledTimes(1);
  });

  test('NO_READINESS is all null (the Skip answers, never fabricated input)', () => {
    expect(NO_READINESS).toEqual({ soreness24hBefore: null, sleepQuality: null, energyScore: null });
  });

  test('the readiness ask is off only for the stored "true"', async () => {
    await store.removeItem('@volyume_intent_prompt_off');
    expect(await isReadinessAskOff()).toBe(false);
    await store.setItem('@volyume_intent_prompt_off', 'true');
    expect(await isReadinessAskOff()).toBe(true);
    await store.removeItem('@volyume_intent_prompt_off');
  });
});

describe('the readiness question is asked once a day', () => {
  test('a later start today carries the answer; a new day or another account asks again', async () => {
    expect(await todaysReadiness('u1')).toBeNull();
    const readiness = { soreness24hBefore: 2, sleepQuality: 3, energyScore: 4 };
    await rememberTodaysReadiness('u1', 'below_par', readiness);
    expect(await todaysReadiness('u1')).toEqual({ intent: 'below_par', readiness });
    expect(await todaysReadiness('u2')).toBeNull();
    await store.setItem(TODAYS_READINESS_KEY_FOR('u1'), JSON.stringify({ day: '2000-01-01', intent: 'sharp', readiness }));
    expect(await todaysReadiness('u1')).toBeNull();
  });

  test('a passed-over question is not asked again and carries nothing', async () => {
    await rememberTodaysReadiness('u3', null, NO_READINESS);
    expect(await todaysReadiness('u3')).toEqual({ intent: null, readiness: NO_READINESS });
  });
});

describe('F-296 / F-295 source guard: no door builds its own start', () => {
  const DOORS = ['screens/HomeScreen.js', 'screens/PlansScreen.js', 'screens/PlanDetailScreen.js', 'screens/RoutineDetailScreen.js'];

  test.each(DOORS)('%s starts through useSessionStart and mounts the shared readiness sheet', (rel) => {
    const src = SRC(rel);
    expect(src).toContain('useSessionStart({');
    expect(src).toContain('sessionStart.begin(');
    expect(src).toContain('<SessionIntentSheet {...sessionStart.sheetProps} />');
  });

  test.each(DOORS)('%s never creates a routine workout itself or opens ActiveWorkout through the Today tab', (rel) => {
    const src = SRC(rel);
    expect(src).not.toMatch(/createWorkout\(user\.id,\s*(routine\.id|routineId|pending\.routineId)/);
    expect(src).not.toMatch(/screen: 'ActiveWorkout'/);
  });

  test('no screen switches to the Today tab to open the logger', () => {
    const dir = path.join(__dirname, '..', '..', 'screens');
    const offenders = fs.readdirSync(dir)
      .filter((f) => f.endsWith('.js'))
      .filter((f) => /navigate\('HomeTab',\s*\{\s*screen:\s*'ActiveWorkout'/.test(fs.readFileSync(path.join(dir, f), 'utf8')));
    expect(offenders).toEqual([]);
  });

  test('Train\'s stack registers ActiveWorkout, so a Train start stays in Train', () => {
    // LOC-1026: shared routes are mounted by name, so read the expanded source.
    const nav = require('../../navigation/expandSharedScreens').expandSharedScreens(SRC('navigation/RootNavigator.js'));
    const plans = nav.slice(nav.indexOf('function PlansStack'), nav.indexOf('function ProgressStack'));
    expect(plans).toContain('<Stack.Screen name="ActiveWorkout" component={ActiveWorkoutScreen}');
  });

  test('the ways back to a running session open the live copy', () => {
    expect(SRC('components/ActiveSessionMiniBar.js')).toContain('openLiveWorkout(navigation)');
    expect(SRC('components/home/TodayRedesign.js')).toContain('openLiveWorkout(navigation)');
    expect(SRC('screens/HomeScreen.js')).toContain('onPress={() => openLiveWorkout(navigation)}');
  });
});

describe('one live logger at a time (LOC-1025 review)', () => {
  test('a start while a session runs is refused and offers to return to it', () => {
    const alert = jest.fn();
    const openLive = jest.fn();
    expect(refuseStartWhileLive({ activeWorkout: { id: 'w1' }, alert, openLive })).toBe(true);
    const buttons = alert.mock.calls[0][2];
    buttons.find((b) => b.text === 'Return to workout').onPress();
    expect(openLive).toHaveBeenCalledTimes(1);
  });

  test('with no session running nothing is refused', () => {
    const alert = jest.fn();
    expect(refuseStartWhileLive({ activeWorkout: null, alert, openLive: jest.fn() })).toBe(false);
    expect(alert).not.toHaveBeenCalled();
  });

  test('every door goes through begin(), which asks first', () => {
    const hook = SRC('hooks/useSessionStart.js');
    expect(hook).toMatch(/refuseStartWhileLive\(/);
    expect(hook.indexOf('refuseStartWhileLive(')).toBeLessThan(hook.indexOf('pendingRef.current = pending'));
  });
});

describe('Repeat as-is takes the shared start path (F-295/F-296)', () => {
  test('useSessionOptions no longer creates or starts a workout itself', () => {
    // RE-POINTED (LOC-1095 combine): LOC-1024 (F-405) moved History's Repeat to the one repeat path
    // (hooks/useRepeatSession.js), and that hook hands every start to this start path.
    const src = SRC('hooks/useSessionOptions.js');
    expect(src).toMatch(/useRepeatSession\(/);
    expect(src).not.toMatch(/createWorkout\(/);
    expect(src).not.toMatch(/startWorkout\(/);
    const repeat = SRC('hooks/useRepeatSession.js');
    expect(repeat).toMatch(/sessionStart\.begin\(/);
    expect(repeat).not.toMatch(/createWorkout\(/);
    expect(repeat).not.toMatch(/startWorkout\(/);
  });
});
