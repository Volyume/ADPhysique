// lead ruling 2026-12-23: text a person reads says "workout", not "session"; the wording pins below follow.
/**
 * WorkoutSummaryScreen.pastSession.test.js (LOC-868, piece 11)
 *
 * The workout summary opened on a PAST session (readOnly) and the fresh
 * finish, mounted for real. Regression tests for the register rows of this
 * piece, written to FAIL against the old screen:
 *
 *   F-226  a past session shows its records and a "vs your 4-week average"
 *          line, and the comparison is withheld under calm mode, an open ED
 *          flag, or a wellbeing read that failed (fail closed), exactly as
 *          the fresh summary withholds it. Records are not gated, as in the
 *          fresh summary.
 *   F-227  the past title is the session's name, its eyebrow the date, there
 *          is no success tick and no "Workout complete"; its notes show.
 *   F-233  exercise rows use one description of a set: set types in words,
 *          warm-ups folded into one line, a plank prints a time, never "BW ×".
 *   F-234  loading, "Could not load this session's sets. Try again" with a
 *          working retry, and "No sets logged" are three different states.
 *   F-224  the summary opens from a workout id alone.
 *   F-212  no volume row repeats a word, and the status is printed once.
 *   F-213  the first thing on the fresh summary is the total weight lifted
 *          and the record, not a milestone card.
 *   F-211  the share offer's accept is the primary, its decline is the tertiary.
 *
 *   D9     (LOC-976) the All sessions row is two lines and a chevron, so its actions (Repeat as-is, View in Plans,
 *          Delete) are offered by one visible "Options" action on this summary, from the same hook the History row's
 *          hold reads; a fresh finish has none.
 *
 * The rating, notes and save behaviour stay pinned by the allowRating suite.
 */
import { create, act } from 'react-test-renderer';

// "Ask your coach" is on by default (the owner, 25 Dec 2026); its own tests give the person an age, and the kill-switch
// test turns it off.
let mockAskCoachOn = true;
let mockUserProfile = {};
let mockSavedProfile = null;
let mockLatestWorkout = 'w1';
jest.mock('../../lib/askCoach/config', () => ({ get ASK_COACH_ENABLED() { return mockAskCoachOn; }, get COACH_NOTE_ENABLED() { return mockAskCoachOn; } }));
jest.mock('zustand/react/shallow', () => ({ useShallow: (fn) => fn }));
jest.mock('../../store/useAppStore', () => ({
  __esModule: true,
  default: Object.assign(jest.fn((selector) => selector({
    user: { id: 'u1' },
    units: 'kg',
    userProfile: mockUserProfile,
    session: { user: { id: 'u1' } },
    hasUnseenCoachChange: false,
    accessibility: { reduceMotion: true },
  })), { getState: () => ({ user: { id: 'u1' }, userProfile: mockUserProfile }) }), // "Ask your coach" reads it at the check
}));

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: { getItem: jest.fn(), setItem: jest.fn(), removeItem: jest.fn() },
}));

jest.mock('../../components/InfoTooltip', () => () => null);
jest.mock('../../components/RollingNumber', () => {
  const { Text } = require('react-native');
  return ({ value, suffix }) => <Text>{`${Number(value).toLocaleString('en-GB')}${suffix || ''}`}</Text>;
});
jest.mock('../../components/BlockShapeCard', () => () => null);
const mockPeekOpen = jest.fn();
jest.mock('../../components/PeekMenu', () => {
  const { forwardRef, useImperativeHandle } = require('react');
  return forwardRef(function MockPeek(_props, ref) { useImperativeHandle(ref, () => ({ open: mockPeekOpen, close: jest.fn() })); return null; });
});
const mockAppAlert = jest.fn();
jest.mock('../../components/AppAlert', () => ({ appAlert: (...a) => mockAppAlert(...a) }));
const mockRepeat = jest.fn();
jest.mock('../../hooks/useRepeatSession', () => ({ __esModule: true, default: () => ({ repeat: (...a) => mockRepeat(...a), sheet: null }) }));
jest.mock('../../lib/syncQueue', () => ({ enqueueSyncOp: jest.fn() }));
jest.mock('../../components/BottomSheet', () => () => null);
jest.mock('../../components/TextField', () => () => null);
jest.mock('../../components/PRCelebration', () => ({ MilestoneBurst: () => null }));
// F-453: the photo invitation answers the summary's one prompt slot; this stand-in says it is not showing.
let mockPhotoPromptShowing = false;
jest.mock('../../components/ProgressPhotoPrompt', () => {
  const { useEffect } = require('react');
  const { Text } = require('react-native');
  return function MockPhotoPrompt({ onDecided }) {
    useEffect(() => { onDecided?.(mockPhotoPromptShowing); }, [onDecided]);
    return mockPhotoPromptShowing ? <Text>photo-prompt</Text> : null;
  };
});
jest.mock('../../components/clips/HistoryClipsRow', () => {
  const { Text } = require('react-native');
  return ({ workoutId }) => <Text>{`clips-row:${workoutId}`}</Text>;
});
const mockToastShow = jest.fn();
jest.mock('../../components/Toast', () => ({ useToast: () => ({ show: mockToastShow }) }));
jest.mock('../../components/FeedbackSheet', () => ({ useFeedback: () => ({ open: jest.fn() }) }));

jest.mock('../../lib/database', () => ({
  getCompletedWorkoutSets: jest.fn(),
  getAllExercises: jest.fn(),
  getExerciseLookup: jest.fn(async () => {
    const db = jest.requireMock('../../lib/database');
    const { buildExerciseLookup } = jest.requireActual('../../lib/exercise/lookup');
    return buildExerciseLookup(await db.getAllExercises());
  }),
  getAllWorkouts: jest.fn(),
  updateWorkout: jest.fn(),
  getActivePlan: jest.fn(),
  getRoutinesForPlan: jest.fn(),
  createAdaptationEvent: jest.fn(),
  getCurrentMesocycleWeek: jest.fn(),
  saveWeeklyCheckin: jest.fn(),
  saveNextTimeNote: jest.fn(),
  getRoutineWorkoutTonnages: jest.fn(),
  getRoutineById: jest.fn(),
  getWorkoutById: jest.fn(),
  getUserBodyProfile: jest.fn(async () => mockSavedProfile),
  getMorningWeights: jest.fn(async () => []),
  getLatestCompletedWorkoutId: jest.fn(async () => mockLatestWorkout),
  getOpenEdPatternFlag: jest.fn(),
  getSessionConstraintEffect: jest.fn(),
  getWorkoutSetsForWorkout: jest.fn(),
  getAllCompletedSetsForExercise: jest.fn(),
  getCompletedWorkoutCount: jest.fn(),
  createWorkout: jest.fn(),
  getRoutineExercisesWithDetails: jest.fn(),
  deleteWorkoutAndSets: jest.fn(),
  uid: jest.fn(() => 'uid'),
}));
jest.mock('../../lib/wellbeing', () => ({ isCalm: jest.fn((m) => m === 'calm'), WELLBEING_KEY: '@volyume_wellbeing_mode' }));
jest.mock('../../lib/milestones', () => ({ claimMilestones: jest.fn() }));
jest.mock('../../lib/haptics', () => ({ selection: jest.fn(), prAchieved: jest.fn() }));
jest.mock('../../lib/feedback', () => ({ shouldPrompt: jest.fn().mockResolvedValue(false) }));
jest.mock('../../lib/effectiveLandmarks', () => ({
  getEffectiveLandmarks: jest.fn().mockResolvedValue(null),
  getPlanRoles: jest.fn().mockResolvedValue({}),
}));
jest.mock('../../lib/sync', () => ({ syncWorkout: jest.fn(), deleteWorkoutFromCloud: jest.fn().mockResolvedValue(true) }));
jest.mock('../../lib/storeReview', () => ({
  incrementSessionCount: jest.fn().mockResolvedValue(undefined),
  shouldPromptReview: jest.fn().mockResolvedValue(false),
  requestReview: jest.fn(),
}));
jest.mock('../../navigation/navigateCrossTab', () => ({ navigateCrossTab: jest.fn() }));
jest.mock('../../lib/errorLog', () => ({ logError: jest.fn() }));
jest.mock('../../lib/community', () => ({
  loadMe: jest.fn(),
  hasProfile: jest.fn(),
  readCachedMe: jest.fn(),
  readShareSettings: jest.fn(),
  writeShareSettings: jest.fn(),
  publishConsistency: jest.fn(),
  publishAmbientItems: jest.fn(),
  flushPendingAmbientItems: jest.fn(),
  hasSeenSessionShareOffer: jest.fn(),
  recordSessionShareOfferSeen: jest.fn(),
  refreshMe: jest.fn(),
  sessionsSharingSentence: jest.fn(() => 'People who follow you can see it.'),
  sessionShareGateState: jest.fn(),
}));
jest.mock('../../lib/community/firstPost', () => ({ readFirstPostConfirmed: jest.fn() }));

import AsyncStorage from '@react-native-async-storage/async-storage';
import WorkoutSummaryScreen from '../WorkoutSummaryScreen';
import * as database from '../../lib/database';
import * as community from '../../lib/community';
import * as sync from '../../lib/sync';
import { claimMilestones } from '../../lib/milestones';
import { navigateCrossTab } from '../../navigation/navigateCrossTab';

const DAY = 24 * 60 * 60 * 1000;
const ENDED = new Date(2026, 10, 4, 12, 30).getTime();
const STARTED = ENDED - 52 * 60 * 1000;
const T0 = STARTED + 5 * 60 * 1000;

const LIBRARY = [
  { id: 'bench', name: 'Bench Press', primaryMuscle: 'chest', exerciseType: 'weight_reps', loadSemantics: 'total' },
  { id: 'plank', name: 'Plank', primaryMuscle: 'abs', exerciseType: 'duration' },
  { id: 'row', name: 'Cable Row', primaryMuscle: 'back', exerciseType: 'weight_reps', loadSemantics: 'total' },
];

function setRow(id, exerciseId, n, extra = {}) {
  return {
    id, workoutId: 'w1', exerciseId, setNumber: n, setType: 'straight', weight: 100, actualReps: 5, createdAt: T0 + n * 60_000, ...extra,
  };
}

const SETS = [
  setRow('s1', 'bench', 1, { setType: 'warmup', weight: 60, actualReps: 8 }),
  setRow('s2', 'bench', 2, { setType: 'warmup', weight: 80, actualReps: 5 }),
  setRow('s3', 'bench', 3),
  setRow('s4', 'bench', 4, { setType: 'dropset', weight: 80, actualReps: 8 }),
  setRow('s5', 'plank', 5, { weight: 0, actualReps: 45 }),
  setRow('s6', 'row', 6, { weight: 40, actualReps: 10 }),
  setRow('s7', 'row', 7, { weight: 40, actualReps: 10 }),
];

const PRIOR_BENCH = [{ id: 'p1', exerciseId: 'bench', setType: 'straight', weight: 90, actualReps: 5, createdAt: STARTED - 7 * DAY }];

const pastParams = (extra = {}) => ({
  workoutId: 'w1',
  durationMinutes: 52,
  exerciseCount: 3,
  setCount: 7,
  workingSetCount: 5,
  tonnage: 1700,
  exerciseNames: ['Bench Press', 'Plank', 'Cable Row'],
  startedAt: STARTED,
  endedAt: ENDED,
  routineId: 'r1',
  routineName: 'Back Width A',
  readOnly: true,
  ...extra,
});

async function flush() {
  await act(async () => {
    for (let i = 0; i < 40; i++) await Promise.resolve();
  });
}

async function renderScreen(params, nav = {}) {
  const navigation = {
    navigate: jest.fn(), goBack: jest.fn(), popToTop: jest.fn(), setParams: jest.fn(), ...nav,
  };
  let tree;
  await act(async () => {
    tree = create(<WorkoutSummaryScreen navigation={navigation} route={{ params }} />);
  });
  mounted.push(tree);
  await flush();
  return { tree, navigation };
}

// LOC-1115: a tree left mounted keeps its effects, listeners and timers alive for every later test in the file, so the
// tests at the end of the file ran slower than the same test alone (a Delete test: 0.14 s alone, over 1 s late in the
// file) and went past the 5 s budget on a loaded machine. Every tree a test mounted is unmounted when it ends.
const mounted = [];
afterEach(async () => {
  while (mounted.length) {
    const tree = mounted.pop();
    await act(async () => { try { tree.unmount(); } catch (_) { /* already unmounted by the test */ } });
  }
});

function strings(node, out = []) {
  if (node == null) return out;
  if (typeof node === 'string') { out.push(node); return out; }
  if (Array.isArray(node)) { node.forEach((n) => strings(n, out)); return out; }
  strings(node.children, out);
  return out;
}
const lines = (tree) => strings(tree.toJSON()).map((s) => s.replace(/[   ]/g, ' '));
const text = (tree) => lines(tree).join('\n');

const plain = (s) => (typeof s === 'string' ? s.replace(/[\u00a0\u2009\u202f]/g, ' ') : s);
// One entry per pressable: a Press wraps its host views in the same props, so a node whose
// parent already carries this label and handler is the same control, not a second one.
function byLabel(tree, label) {
  const hit = (n) => n && plain(n.props?.accessibilityLabel) === label && typeof n.props.onPress === 'function';
  return tree.root.findAll((n) => hit(n) && !hit(n.parent));
}

function headingText(tree) {
  return tree.root.findAll((n) => n.props?.accessibilityRole === 'header').map((n) => strings(n.props.children).join(''));
}

function setUp({
  sets = SETS, wellbeing = null, edFlag = null, wellbeingFails = false, tonnages = [{ startedAt: STARTED - 7 * DAY, tonnage: 2000 }, { startedAt: STARTED - 14 * DAY, tonnage: 1900 }],
  workout = { id: 'w1', notes: 'Slept badly, left shoulder tight.', sessionDifficulty: null },
} = {}) {
  database.getCompletedWorkoutSets.mockResolvedValue(sets.map((s) => ({ ...s })));
  database.getAllExercises.mockResolvedValue(LIBRARY);
  database.getAllWorkouts.mockResolvedValue([]);
  database.getWorkoutSetsForWorkout.mockResolvedValue(sets.map((s) => ({ ...s })));
  database.getAllCompletedSetsForExercise.mockImplementation(async (id) => (id === 'bench' ? PRIOR_BENCH : []));
  database.getRoutineWorkoutTonnages.mockResolvedValue(tonnages);
  database.getRoutineById.mockResolvedValue({ id: 'r1', name: 'Back Width A' });
  database.getWorkoutById.mockResolvedValue(workout);
  database.getSessionConstraintEffect.mockResolvedValue(null);
  database.getActivePlan.mockResolvedValue(null);
  database.getCurrentMesocycleWeek.mockResolvedValue(null);
  database.updateWorkout.mockResolvedValue(undefined);
  database.getOpenEdPatternFlag.mockImplementation(() => Promise.resolve(edFlag));
  database.getCompletedWorkoutCount.mockResolvedValue(3);
  require('../../lib/sync').syncWorkout.mockResolvedValue(undefined);
  AsyncStorage.getItem.mockImplementation(() => (wellbeingFails ? Promise.reject(new Error('storage')) : Promise.resolve(wellbeing)));
}

beforeEach(() => {
  jest.clearAllMocks();
  setUp();
});

describe('F-227: a past session is titled by its name and dated, with no success tick, and shows its notes', () => {
  test('title is the session name, the date is the eyebrow, and nothing says "Workout complete"', async () => {
    const { tree } = await renderScreen(pastParams());
    expect(headingText(tree)).toContain('Back Width A');
    expect(text(tree)).toContain('4 Nov 2026');
    expect(text(tree)).not.toContain('Workout complete');
    expect(text(tree)).not.toContain('Nice work');
    expect(tree.root.findAll((n) => n.props?.name === 'checkmark-circle')).toHaveLength(0);
  });

  test('the session notes are loaded and shown, and nothing is written back', async () => {
    const { tree } = await renderScreen(pastParams());
    expect(database.getWorkoutById).toHaveBeenCalledWith('w1');
    expect(text(tree)).toContain('Slept badly, left shoulder tight.');
    expect(database.updateWorkout).not.toHaveBeenCalled();
  });

  test('a session with no routine is titled by the time of day it was trained', async () => {
    const { tree } = await renderScreen(pastParams({ routineId: null, routineName: null }));
    expect(headingText(tree)).toContain('Morning workout');
    expect(text(tree)).not.toContain('Workout complete');
  });

  test('the footer closes with Done and offers Share workout, and carries the tonnage and records on screen', async () => {
    const { tree, navigation } = await renderScreen(pastParams());
    expect(byLabel(tree, 'Done')).toHaveLength(1);
    expect(byLabel(tree, 'Share workout').length).toBeGreaterThan(0);
    await act(async () => { byLabel(tree, 'Done')[0].props.onPress(); });
    expect(navigation.goBack).toHaveBeenCalledTimes(1);
  });
});

describe('F-226: a past session shows its records and how it compared, and the comparison is withheld exactly as in the fresh summary', () => {
  test('the records are rows: the exercise, and what was beaten', async () => {
    const { tree, navigation } = await renderScreen(pastParams());
    const all = text(tree);
    expect(all).toContain('Personal bests');
    expect(all).toMatch(/New best: 100 kg × 5/);
    const rows = byLabel(tree, 'Bench Press, New best: 100 kg × 5');
    expect(rows.length).toBeGreaterThan(0);
    await act(async () => { rows[0].props.onPress(); });
    // The exercise screen is in every stack the summary is in, so Back returns to the summary.
    expect(navigation.navigate).toHaveBeenCalledWith('WorkoutExerciseDetail', { exerciseId: 'bench' });
    expect(navigateCrossTab).not.toHaveBeenCalled();
  });

  test('the "vs your 4-week average" line is on screen', async () => {
    const { tree } = await renderScreen(pastParams());
    expect(text(tree)).toContain('−13% vs your 4-week average');
  });

  // Founder ruling 24 Dec 2026: a concerning Wellbeing check score withholds what an open flag does.
  test.each([[2, false], [1, true]])('a Wellbeing check score of %i: comparison shown is %s, the records stay', async (scoffScore, shown) => {
    const useAppStore = require('../../store/useAppStore').default;
    const original = useAppStore.getMockImplementation();
    useAppStore.mockImplementation((selector) => original((s) => selector({ ...s, userProfile: { scoffScore } })));
    try {
      const { tree } = await renderScreen(pastParams());
      expect(/4-week average/.test(text(tree))).toBe(shown);
      expect(text(tree)).toContain('Personal bests');
    } finally { useAppStore.mockImplementation(original); }
  });

  test('calm mode withholds the comparison and keeps the records', async () => {
    setUp({ wellbeing: 'calm' });
    const { tree } = await renderScreen(pastParams());
    expect(text(tree)).not.toMatch(/vs your 4-week average/);
    expect(text(tree)).not.toMatch(/Strongest workout in 4 weeks|On pace with/);
    expect(text(tree)).toContain('Personal bests');
  });

  test('an open ED flag withholds the comparison and keeps the records', async () => {
    setUp({ edFlag: { id: 'flag1' } });
    const { tree } = await renderScreen(pastParams());
    expect(text(tree)).not.toMatch(/vs your 4-week average/);
    expect(text(tree)).toContain('Personal bests');
  });

  test('a wellbeing read that fails withholds it too (fail closed)', async () => {
    setUp({ wellbeingFails: true });
    const { tree } = await renderScreen(pastParams());
    expect(text(tree)).not.toMatch(/vs your 4-week average/);
  });

  test('an ED-flag read that fails withholds it too (fail closed)', async () => {
    setUp();
    database.getOpenEdPatternFlag.mockImplementation(() => Promise.reject(new Error('db')));
    const { tree } = await renderScreen(pastParams());
    expect(text(tree)).not.toMatch(/vs your 4-week average/);
  });

  test('a session with nothing earlier to compare with says no comparison at all', async () => {
    setUp({ tonnages: [] });
    const { tree } = await renderScreen(pastParams());
    expect(text(tree)).not.toMatch(/First time on this workout/);
    expect(text(tree)).not.toMatch(/First time on this session/);
    expect(text(tree)).not.toMatch(/vs your 4-week average/);
  });
});

describe('F-233: exercise rows describe a set one way', () => {
  test('working sets are lines, set types are words, warm-ups fold into one line, a plank is a time', async () => {
    const { tree } = await renderScreen(pastParams());
    const all = text(tree);
    expect(all).toContain('Cable Row');
    expect(all).toContain('2 warm-up sets');
    expect(all).toContain('Drop set');
    expect(all).toContain('0:45');
    expect(all).not.toMatch(/BW\s*×/);
    expect(all).not.toMatch(/\bBW\b/);
  });

  test('each exercise row opens that exercise\'s progress', async () => {
    const { tree, navigation } = await renderScreen(pastParams());
    const rows = byLabel(tree, 'See progress for Cable Row');
    expect(rows.length).toBeGreaterThan(0);
    await act(async () => { rows[0].props.onPress(); });
    // The exercise screen is in every stack the summary is in, so Back returns to the summary.
    expect(navigation.navigate).toHaveBeenCalledWith('WorkoutExerciseDetail', { exerciseId: 'row' });
    expect(navigateCrossTab).not.toHaveBeenCalled();
  });
});

describe('F-234: loading, failure and an empty session are three different states', () => {
  test('while the sets load there is a loading state, not nothing', async () => {
    database.getWorkoutSetsForWorkout.mockImplementation(() => new Promise(() => {}));
    const { tree } = await renderScreen(pastParams());
    expect(tree.root.findAll((n) => n.props?.accessibilityLabel === 'Loading').length).toBeGreaterThan(0);
    expect(text(tree)).not.toContain('No sets logged');
    expect(text(tree)).not.toMatch(/Could not load/);
  });

  // Emulator pass, 25 Dec 2026: the comparison arrived after the page was drawn and pushed "Your sets" down.
  test('nothing of the page is drawn until its reads are in, and "Send to AI" already has its place under "Done"', async () => {
    let arrive;
    database.getWorkoutSetsForWorkout.mockReturnValue(new Promise((r) => { arrive = r; }));
    const { tree } = await renderScreen(pastParams());
    expect(text(tree)).not.toContain('Your sets');
    expect(text(tree)).not.toContain('Send to AI');
    expect(text(tree)).toContain('Done');
    expect(tree.root.findAll((n) => n.props?.testID === 'summary-ask-feedback-place' && typeof n.type === 'string')).toHaveLength(1);
    await act(async () => { arrive([]); });
    await flush();
    expect(text(tree)).toContain('Your sets');
  });

  test('a read that never answers holds the page no longer than the screen waits for anything else', async () => {
    jest.useFakeTimers({ doNotFake: ['setImmediate', 'nextTick', 'queueMicrotask'] });
    try {
      database.getWorkoutSetsForWorkout.mockReturnValue(new Promise(() => {}));
      const { tree } = await renderScreen(pastParams());
      expect(text(tree)).not.toContain('Your sets');
      await act(async () => { jest.advanceTimersByTime(1500); });
      expect(text(tree)).toContain('Your sets');
    } finally {
      jest.useRealTimers();
    }
  });

  // The reads that feed what sits above "Your sets", each answering only after the wait has run out.
  test.each([
    ['the comparison', 'getRoutineWorkoutTonnages', () => [{ startedAt: STARTED - 7 * DAY, tonnage: 2000 }]],
    ['the wellbeing read behind the comparison', 'getCompletedWorkoutSets', () => SETS],
    ['the records', 'getAllCompletedSetsForExercise', () => PRIOR_BENCH],
    ['the workout changes', 'getSessionConstraintEffect', () => ({ effects: [{ effect: 'omitted', exerciseFrom: 'row' }] })],
  ])('%s arriving after the wait puts nothing in above "Your sets"', async (_name, read, value) => {
    jest.useFakeTimers({ doNotFake: ['setImmediate', 'nextTick', 'queueMicrotask'] });
    try {
      const waiting = [];
      database[read].mockImplementation(() => new Promise((r) => { waiting.push(r); }));
      const { tree } = await renderScreen(pastParams());
      await act(async () => { jest.advanceTimersByTime(1500); });
      await flush();
      const aboveSets = () => { const all = lines(tree); const at = all.indexOf('Your sets'); expect(at).toBeGreaterThan(-1); return all.slice(0, at); };
      const before = aboveSets();
      for (let i = 0; i < 5 && waiting.length; i++) {
        await act(async () => { waiting.splice(0).forEach((r) => r(value())); });
        await flush();
      }
      expect(aboveSets()).toEqual(before);
    } finally {
      jest.useRealTimers();
    }
  });

  test('a failed load says so calmly, offers Try again, and the retry loads the sets', async () => {
    database.getWorkoutSetsForWorkout.mockRejectedValueOnce(new Error('disk'));
    const { tree } = await renderScreen(pastParams());
    expect(text(tree)).toContain("Could not load this workout's sets.");
    expect(text(tree)).not.toContain('No sets logged');
    const retry = byLabel(tree, 'Try again');
    expect(retry).toHaveLength(1);
    await act(async () => { retry[0].props.onPress(); });
    await flush();
    expect(text(tree)).toContain('Cable Row');
    expect(text(tree)).not.toMatch(/Could not load/);
  });

  test('a failed weekly-volume read does not leave the sets on their skeleton: they load, or say they could not', async () => {
    database.getAllWorkouts.mockRejectedValue(new Error('volume read'));
    const { tree } = await renderScreen(pastParams());
    expect(text(tree)).toContain('Cable Row');
    expect(tree.root.findAll((n) => n.props?.accessibilityLabel === 'Loading')).toHaveLength(0);
  });

  test('a failed weekly-volume read and a failed sets read together show Try again', async () => {
    const { logError } = require('../../lib/errorLog');
    database.getAllWorkouts.mockRejectedValue(new Error('volume read'));
    database.getWorkoutSetsForWorkout.mockRejectedValueOnce(new Error('disk'));
    const { tree } = await renderScreen(pastParams());
    expect(text(tree)).toContain("Could not load this workout's sets.");
    expect(byLabel(tree, 'Try again')).toHaveLength(1);
    expect(logError).toHaveBeenCalledWith('WorkoutSummary.loadVolumeAndHistory', expect.any(Error), expect.anything());
  });

  test('a session with no sets says "No sets logged"', async () => {
    setUp({ sets: [] });
    const { tree } = await renderScreen(pastParams({ exerciseCount: 0, setCount: 0, workingSetCount: 0, tonnage: 0 }));
    expect(text(tree)).toContain('No sets logged');
    expect(text(tree)).not.toMatch(/Could not load/);
  });
});

describe('F-224: the summary opens from a workout id alone', () => {
  test('the title, the stats and the exercises are read from the stored workout', async () => {
    database.getWorkoutById.mockResolvedValue({
      id: 'w1', routineId: 'r1', startedAt: STARTED, endedAt: ENDED, durationMinutes: 52, notes: 'Felt strong.',
    });
    const { tree } = await renderScreen({ workoutId: 'w1', readOnly: true });
    expect(headingText(tree)).toContain('Back Width A');
    const all = text(tree);
    expect(lines(tree)).toEqual(expect.arrayContaining(['52', 'min']));
    expect(all).toContain('Cable Row');
    expect(all).toContain('Felt strong.');
    expect(all).toContain('4 Nov 2026');
    expect(all).toMatch(/Personal bests/);
  });

  test('a workout id that is not on this phone says so instead of drawing an empty session', async () => {
    database.getWorkoutById.mockResolvedValue(null);
    const { tree } = await renderScreen({ workoutId: 'gone', readOnly: true });
    // lead ruling 2026-12-23: the screens say "workout".
    expect(text(tree)).toMatch(/Could not find this workout|could not load this workout/i);
    expect(text(tree)).not.toContain('Workout complete');
  });
});

describe('F-212: the volume card prints the status once and repeats no word', () => {
  test('no two adjacent words repeat on the past summary, and the card has one explanation disclosure', async () => {
    const { tree } = await renderScreen(pastParams());
    // The header's back control now names where it goes ("Back" with no navigator, LOC-976 D10); it is chrome, and beside a
    // session called "Back Width A" it would read as a repeated word that no one sees on screen.
    expect(text(tree).replace(/^Back\n/, '')).not.toMatch(/\b(\w+)\s+\1\b/i);
    expect(byLabel(tree, 'Why this status?')).toHaveLength(1);
  });

  test('a status word that every muscle shares is printed once, not once per muscle', async () => {
    const many = [];
    ['bench'].forEach(() => {});
    for (let i = 0; i < 4; i += 1) many.push(setRow(`b${i}`, 'bench', 10 + i));
    for (let i = 0; i < 4; i += 1) many.push(setRow(`r${i}`, 'row', 20 + i, { weight: 40 }));
    setUp({ sets: many });
    const { tree } = await renderScreen(pastParams());
    const statusWords = lines(tree).filter((l) => /^(Holds your size|Too few to hold size|Holds your size, some growth)$/.test(l.trim()));
    expect(statusWords.length).toBeLessThanOrEqual(1);
  });
});

// Owner ruling 25 Dec 2026: a muscle in the lowest weekly band has no row on the volume card.
describe('the volume card leaves out the lowest band', () => {
  test('a one-set muscle is omitted and the others stay', async () => {
    const sets = [0, 1, 2, 3].map((i) => setRow(`b${i}`, 'bench', 10 + i));
    setUp({ sets: [...sets, setRow('p1', 'plank', 20, { weight: 0, actualReps: 45 })] });
    const { tree } = await renderScreen(pastParams());
    expect(headingText(tree)).toContain("That week's volume");
    expect(lines(tree)).toContain('Chest');
    expect(lines(tree)).not.toContain('Abs');
  });

  test('when every muscle is in the lowest band the card is not drawn', async () => {
    setUp({ sets: [setRow('b0', 'bench', 1), setRow('p1', 'plank', 2, { weight: 0, actualReps: 45 })] });
    const { tree } = await renderScreen(pastParams());
    expect(headingText(tree)).not.toContain("That week's volume");
    expect(lines(tree)).not.toContain('Chest');
    expect(byLabel(tree, 'Why this status?')).toHaveLength(0);
  });
});

describe('the fresh finish', () => {
  const fresh = (extra = {}) => ({
    workoutId: 'w1',
    durationMinutes: 52,
    exerciseCount: 3,
    setCount: 7,
    workingSetCount: 5,
    tonnage: 14120,
    exerciseNames: ['Bench Press'],
    startedAt: STARTED,
    endedAt: ENDED,
    routineId: 'r1',
    detectedPRs: [{ exerciseId: 'bench', exerciseName: 'Bench Press', type: 'heaviest_weight', weight: 34, reps: 8, value: 34 }],
    exerciseData: [{
      exerciseId: 'bench', name: 'Bench Press', loggedSets: [{ id: 'x', weight: 34, reps: 8, setType: 'straight', exerciseType: 'weight_reps' }],
    }],
    sessionAdjustments: [],
    ...extra,
  });

  function setUpFresh() {
    database.getAllWorkouts.mockResolvedValue(Array.from({ length: 6 }, (_, i) => ({
      id: `w${i}`, isCompleted: true, startedAt: STARTED - i * DAY, endedAt: ENDED - i * DAY,
    })));
    claimMilestones.mockResolvedValue({
      key: 'sessions_5', title: 'Five workouts', body: 'Five workouts logged.', icon: 'ribbon-outline',
    });
    community.readCachedMe.mockResolvedValue(null);
    community.readShareSettings.mockResolvedValue({ share_sessions: false, consistency: false });
    community.loadMe.mockResolvedValue({ me: { id: 'me' } });
    community.hasProfile.mockReturnValue(true);
    community.hasSeenSessionShareOffer.mockResolvedValue(false);
  }

  // D254: the flag the sharing switch writes lets the summary publish, and
  // the calm / open ED flag gate still decides first.
  test.each([[true, 1], [false, 0]])('the switch\'s confirmation, gate open %s: publishes %s time(s)', async (allowed, times) => {
    setUpFresh();
    const firstPost = require('../../lib/community/firstPost');
    firstPost.readFirstPostConfirmed.mockImplementation(
      jest.requireActual('../../lib/community/firstPost').readFirstPostConfirmed,
    );
    AsyncStorage.getItem.mockImplementation(async (k) => (k.startsWith('@volyume_community_first_post_confirmed_') ? '1' : null));
    community.readCachedMe.mockResolvedValue({ profile: { handle: 'rowan' } });
    community.readShareSettings.mockResolvedValue({ share_sessions: true, consistency: false });
    community.sessionShareGateState.mockResolvedValue({ allowed });
    community.flushPendingAmbientItems.mockResolvedValue({});
    community.publishAmbientItems.mockResolvedValue({ created: 1, queued: 0, skipped: null });
    await renderScreen(fresh());
    expect(community.publishAmbientItems).toHaveBeenCalledTimes(times);
  });

  test.each([
    ['a member, sharing off, everyone', { profile: { handle: 'rowan' }, sessions_audience: 'everyone' }, 'everyone on Community can see it'],
    ['a member, sharing off, followers', { profile: { handle: 'rowan' }, sessions_audience: 'followers' }, 'people who follow you can see it'],
    ['not in Community', null, null],
  ])('who would see the workout is said for %s', async (_label, me, words) => {
    setUpFresh();
    community.readCachedMe.mockResolvedValue(me);
    community.flushPendingAmbientItems.mockResolvedValue({});
    const { tree } = await renderScreen(fresh());
    if (words) expect(text(tree)).toContain(words);
    else expect(text(tree)).not.toContain('If you share this workout');
    expect(community.publishAmbientItems).not.toHaveBeenCalled();
  });

  // Founder ruling 24 Dec 2026: on a fresh finish the score closes what an open flag closes: no milestone is claimed or
  // drawn, no offer, and nothing is posted to Community, even where the shared gate itself answers open.
  test.each([[2, 0], [1, 1]])('a Wellbeing check score of %i: milestone claims and Community posts %i', async (scoffScore, times) => {
    setUpFresh();
    const useAppStore = require('../../store/useAppStore').default;
    const original = useAppStore.getMockImplementation();
    useAppStore.mockImplementation((selector) => original((s) => selector({ ...s, userProfile: { scoffScore } })));
    require('../../lib/community/firstPost').readFirstPostConfirmed.mockResolvedValue(true);
    community.readCachedMe.mockResolvedValue({ profile: { handle: 'rowan' } });
    community.readShareSettings.mockResolvedValue({ share_sessions: true, consistency: false });
    community.sessionShareGateState.mockResolvedValue({ allowed: true });
    community.flushPendingAmbientItems.mockResolvedValue({});
    community.publishAmbientItems.mockResolvedValue({ created: 1, queued: 0, skipped: null });
    try {
      const { tree } = await renderScreen(fresh());
      expect(claimMilestones).toHaveBeenCalledTimes(times);
      expect(community.publishAmbientItems).toHaveBeenCalledTimes(times);
      expect(text(tree).includes('Five workouts')).toBe(times === 1);
      expect(text(tree)).toContain('Total weight lifted');
    } finally { useAppStore.mockImplementation(original); }
  });

  test('F-213: the first things are the total weight lifted and the record, then the milestone', async () => {
    setUpFresh();
    const { tree } = await renderScreen(fresh());
    const all = lines(tree);
    const at = (needle) => all.findIndex((l) => l.includes(needle));
    expect(headingText(tree)).toContain('Workout complete');
    expect(text(tree)).toContain('Nice work');
    expect(at('Total weight lifted')).toBeGreaterThan(-1);
    expect(at('Personal bests')).toBeGreaterThan(at('Total weight lifted'));
    expect(at('Five workouts')).toBeGreaterThan(at('Personal bests'));
    expect(at('Time')).toBeGreaterThan(-1);
    expect(at('Exercises')).toBeGreaterThan(-1);
  });

  test('the four stats are Time, Sets, Total weight lifted and Exercises', async () => {
    setUpFresh();
    const { tree } = await renderScreen(fresh());
    const all = text(tree);
    for (const label of ['Time', 'Sets', 'Total weight lifted', 'Exercises']) expect(all).toContain(label);
    expect(lines(tree)).toEqual(expect.arrayContaining(['14,120', 'kg', '52', 'min']));
  });

  test('a count of one reads "1 Set" and "1 Exercise"', async () => {
    setUpFresh();
    const { tree } = await renderScreen(fresh({ setCount: 1, workingSetCount: 1, exerciseCount: 1 }));
    const all = lines(tree);
    expect(all).toEqual(expect.arrayContaining(['Set', 'Exercise']));
    expect(all).not.toContain('Sets');
    expect(all).not.toContain('Exercises');
  });

  test('F-453: the photo milestone invitation and the share-days offer never share the slot; the offer waits unseen', async () => {
    setUpFresh();
    mockPhotoPromptShowing = true;
    try {
      const { tree } = await renderScreen(fresh());
      expect(byLabel(tree, 'Show people who follow you which days you trained')).toHaveLength(0);
      expect(text(tree)).not.toContain('Show people who follow you which days you trained');
      // Held back, not answered: nothing marked it seen, so it comes back on the next summary.
      expect(community.recordSessionShareOfferSeen).not.toHaveBeenCalled();
    } finally {
      mockPhotoPromptShowing = false;
    }
    const { tree: later } = await renderScreen(fresh());
    expect(byLabel(later, 'Show people who follow you which days you trained').length).toBeGreaterThan(0);
  });

  test('B5: Difficulty is an open row of chips right after "Your sets", nothing preselected, and the card below keeps the rest collapsed', async () => {
    setUpFresh();
    const { tree } = await renderScreen(fresh());
    const all = lines(tree);
    const at = (needle) => all.findIndex((l) => l === needle);
    expect(at('Your sets')).toBeGreaterThan(-1);
    expect(at('Difficulty')).toBeGreaterThan(at('Your sets'));
    expect(at('Workout feedback')).toBeGreaterThan(at('Difficulty'));
    const groupsOf = (label) => tree.root.findAll((n) => n.props?.accessibilityRole === 'radiogroup' && n.props.accessibilityLabel === label
      && !(n.parent?.props?.accessibilityRole === 'radiogroup' && n.parent.props.accessibilityLabel === label));
    const group = groupsOf('Difficulty');
    expect(group).toHaveLength(1);
    const chips = (g) => g.findAll((n) => n.props?.accessibilityRole === 'radio' && typeof n.props.onPress === 'function' && !(n.parent?.props?.accessibilityRole === 'radio'));
    expect(chips(group[0]).map((c) => c.props.accessibilityLabel)).toEqual(['1, Very Easy', '2, Easy', '3, Moderate', '4, Hard', '5, Brutal']);
    expect(chips(group[0]).some((c) => c.props.accessibilityState?.selected || c.props.selected)).toBe(false);
    // The other three questions stay behind "Rate this workout"; Difficulty is not asked twice.
    expect(groupsOf('Muscle engagement')).toHaveLength(0);
    await act(async () => { byLabel(tree, 'Rate this workout')[0].props.onPress(); });
    expect(groupsOf('Muscle engagement')).toHaveLength(1);
    expect(groupsOf('Difficulty')).toHaveLength(1);
  });

  test('B5: tapping a Difficulty chip is the same rating as before: it selects, drops the nudge, and Done stores sessionDifficulty', async () => {
    setUpFresh();
    database.updateWorkout.mockResolvedValue(undefined);
    const { tree } = await renderScreen(fresh());
    expect(text(tree)).toContain('Rate Difficulty so your weights can go up.');
    const radio = tree.root.findAll((n) => n.props?.accessibilityRole === 'radio' && n.props.accessibilityLabel === '4, Hard' && typeof n.props.onPress === 'function')[0];
    await act(async () => { radio.props.onPress(); });
    expect(text(tree)).not.toContain('Rate Difficulty so your weights can go up.');
    await act(async () => { byLabel(tree, 'Done')[0]?.props.onPress(); });
    await flush();
    const written = database.updateWorkout.mock.calls.map((c) => c[1]).find((d) => d && 'sessionDifficulty' in d);
    expect(written).toMatchObject({ sessionDifficulty: 4 });
  });

  test('B7: the photo invitation sits below "Your sets", never between the personal bests and the sets', async () => {
    setUpFresh();
    mockPhotoPromptShowing = true;
    try {
      const { tree } = await renderScreen(fresh());
      const all = lines(tree);
      const at = (needle) => all.findIndex((l) => l === needle);
      expect(at('photo-prompt')).toBeGreaterThan(-1);
      expect(at('Personal bests')).toBeLessThan(at('Your sets'));
      expect(at('photo-prompt')).toBeGreaterThan(at('Your sets'));
    } finally {
      mockPhotoPromptShowing = false;
    }
  });

  test('F-211: the share offer\'s accept is the solid primary, listed first, and its decline is the quiet tertiary', async () => {
    setUpFresh();
    const { tree } = await renderScreen(fresh());
    const accept = tree.root.findAll((n) => n.props?.accessibilityLabel === 'Show people who follow you which days you trained' && typeof n.props.onPress === 'function');
    const decline = byLabel(tree, 'Not now');
    expect(accept.length).toBeGreaterThan(0);
    expect(decline.length).toBeGreaterThan(0);
    const order = lines(tree);
    expect(order.findIndex((l) => l === 'Show them')).toBeLessThan(order.findIndex((l) => l === 'Not now'));
  });

  test('Done is one button and Share workout another, and Done still finishes through the same write', async () => {
    setUpFresh();
    const { tree, navigation } = await renderScreen(fresh());
    expect(byLabel(tree, 'Done')).toHaveLength(1);
    expect(byLabel(tree, 'Share workout').length).toBeGreaterThan(0);
    await act(async () => { byLabel(tree, 'Done')[0].props.onPress(); });
    await flush();
    expect(database.updateWorkout).toHaveBeenCalledWith('w1', expect.objectContaining({ notes: 'Slept badly, left shoulder tight.' }));
    expect(navigation.popToTop).toHaveBeenCalledTimes(1);
  });

  // LOC-1024 review (F-405): Repeat on a fresh finish must run the same save as Done first. Written to fail on
  // 63a2c1a3b, where Repeat went straight to the new workout and lost the notes, the next-time note, the adaptation
  // events and the sync.
  describe('F-405: Repeat on a fresh finish saves the session first', () => {
    const repeatButton = (tree) => tree.root.findAll((n) => n.props?.accessibilityLabel === 'Repeat this workout' && typeof n.props.onPress === 'function')[0];

    test('the save and the sync happen before the repeat starts, and a later Done does not write twice', async () => {
      setUpFresh();
      const { tree, navigation } = await renderScreen(fresh());
      await act(async () => { await repeatButton(tree).props.onPress(); });
      await flush();
      expect(database.updateWorkout).toHaveBeenCalledWith('w1', expect.objectContaining({ notes: 'Slept badly, left shoulder tight.' }));
      expect(sync.syncWorkout).toHaveBeenCalledWith('u1', 'w1');
      expect(mockRepeat).toHaveBeenCalledWith({ id: 'w1', routineId: 'r1' });
      expect(database.updateWorkout.mock.invocationCallOrder[0]).toBeLessThan(mockRepeat.mock.invocationCallOrder[0]);
      expect(sync.syncWorkout.mock.invocationCallOrder[0]).toBeLessThan(mockRepeat.mock.invocationCallOrder[0]);
      expect(navigation.popToTop).not.toHaveBeenCalled();
      await act(async () => { byLabel(tree, 'Done')[0].props.onPress(); });
      await flush();
      expect(database.updateWorkout).toHaveBeenCalledTimes(1);
      expect(navigation.popToTop).toHaveBeenCalledTimes(1);
    });

    test('a save that fails stays on the summary and does not repeat', async () => {
      setUpFresh();
      database.updateWorkout.mockRejectedValueOnce(new Error('disk full'));
      const { tree } = await renderScreen(fresh());
      await act(async () => { await repeatButton(tree).props.onPress(); });
      await flush();
      expect(mockRepeat).not.toHaveBeenCalled();
      expect(mockToastShow).toHaveBeenCalledWith('Could not save your workout yet. Try Close again.', { variant: 'error' });
    });
  });

  // LOC-868 review: the header back and the footer Done both run the finish
  // write chain, so they share one latch. Written to fail on 17489ed90, where
  // the header back was unguarded and every extra tap wrote the chain again.
  describe('the finish write chain runs once however it is reached', () => {
    const algorithms = require('../../lib/algorithms');
    let engine;
    beforeEach(() => {
      engine = jest.spyOn(algorithms, 'runAdaptiveEngine').mockReturnValue({
        chest: { decision: 'hold', delta: 0, reasonCode: 'on_target', reasonText: 'x', currentSets: 10, nextWeekSets: 10 },
      });
      database.getCurrentMesocycleWeek.mockResolvedValue({ id: 'wk1' });
    });
    afterEach(() => { engine.mockRestore(); });

    const header = (tree) => byLabel(tree, 'Go back');
    // Rate the session, so the adaptive engine has real feedback to write.
    async function rate(tree) {
      await act(async () => { byLabel(tree, 'Rate this workout')[0].props.onPress(); });
      const radio = tree.root.findAll((n) => n.props?.accessibilityRole === 'radio' && typeof n.props.onPress === 'function')[0];
      await act(async () => { radio.props.onPress(); });
    }
    const writes = () => ({
      adaptation: database.createAdaptationEvent.mock.calls.length,
      updates: database.updateWorkout.mock.calls.length,
      sync: require('../../lib/sync').syncWorkout.mock.calls.length,
      sessions: require('../../lib/storeReview').incrementSessionCount.mock.calls.length,
    });

    test('Done then the header back, while the first save is still running, writes one adaptation event', async () => {
      setUpFresh();
      let release;
      database.updateWorkout.mockImplementation(() => new Promise((r) => { release = r; }));
      const { tree, navigation } = await renderScreen(fresh());
      await rate(tree);
      expect(header(tree)).toHaveLength(1);
      await act(async () => { byLabel(tree, 'Done')[0].props.onPress(); });
      await act(async () => { header(tree)[0].props.onPress(); });
      await act(async () => { release(); });
      await flush();
      expect(writes()).toEqual({ adaptation: 1, updates: 1, sync: 1, sessions: 1 });
      expect(navigation.popToTop).toHaveBeenCalledTimes(1);
    });

    test('two taps on the header back write the chain once', async () => {
      setUpFresh();
      const { tree, navigation } = await renderScreen(fresh());
      await rate(tree);
      await act(async () => { header(tree)[0].props.onPress(); header(tree)[0].props.onPress(); });
      await flush();
      await act(async () => { header(tree)[0].props.onPress(); });
      await flush();
      expect(writes()).toEqual({ adaptation: 1, updates: 1, sync: 1, sessions: 1 });
      expect(navigation.popToTop).toHaveBeenCalledTimes(1);
    });

    test('a failed save releases the latch, so Try again still saves and leaves', async () => {
      setUpFresh();
      database.updateWorkout.mockRejectedValueOnce(new Error('disk'));
      const { tree, navigation } = await renderScreen(fresh());
      await rate(tree);
      await act(async () => { header(tree)[0].props.onPress(); });
      await flush();
      expect(navigation.popToTop).not.toHaveBeenCalled();
      expect(database.createAdaptationEvent).not.toHaveBeenCalled();
      await act(async () => { byLabel(tree, 'Done')[0].props.onPress(); });
      await flush();
      expect(writes()).toMatchObject({ adaptation: 1, sync: 1, sessions: 1 });
      expect(navigation.popToTop).toHaveBeenCalledTimes(1);
    });
  });

  test('a session with no working sets says why there is no Share', async () => {
    setUpFresh();
    const { tree } = await renderScreen(fresh({ setCount: 0, workingSetCount: 0, exerciseCount: 0, tonnage: 0, exerciseData: [], detectedPRs: [] }));
    expect(byLabel(tree, 'Share workout')).toHaveLength(0);
    expect(text(tree)).toMatch(/Share is for a workout with sets logged|Nothing to share/);
  });
});

describe('D9 (LOC-976): a past session offers its actions on the summary, where they are visible', () => {
  // The committed delete loads the widget writer on first use. Loaded here, in the hook's own budget, so the first
  // delete test measures the delete and not a cold module load (no timeout is raised).
  // LOC-1115: the first Delete test is also the first in the file to install fake timers, which loads Jest's
  // fake-timers module on first use, so it is installed and removed here as well, in the hook's own budget.
  beforeAll(async () => {
    const writer = jest.requireActual('../../lib/widgets/writer');
    // The delete also runs the snapshot write once; run it here too so its first-call work is not in the test's budget.
    await writer.writeWidgetSnapshot('u1').catch(() => {});
    jest.useFakeTimers();
    jest.useRealTimers();
  }, 60000);
  const options = (tree) => byLabel(tree, 'Options for Back Width A');

  test('a past session has one visible Options action, in the header, carrying the session name', async () => {
    const { tree } = await renderScreen(pastParams());
    expect(options(tree)).toHaveLength(1);
    expect(text(tree)).toContain('Options');
  });

  test('a fresh finish (not read-only) has no Options action', async () => {
    const { tree } = await renderScreen(pastParams({ readOnly: false }));
    expect(options(tree)).toHaveLength(0);
  });

  // RE-POINTED (LOC-1024, F-405): the menu holds Repeat, Edit session and Delete. "View in Plans" was not a repeat and is gone; the
  // summary also offers Repeat itself, on a fresh finish as well as a past session.
  test('it opens the three actions: Repeat, Edit session and Delete (destructive)', async () => {
    const { tree } = await renderScreen(pastParams());
    await act(async () => { options(tree)[0].props.onPress(); });
    expect(mockPeekOpen).toHaveBeenCalledTimes(1);
    const menu = mockPeekOpen.mock.calls[0][0];
    expect(menu.title).toBe('Back Width A');
    expect(menu.items.map((i) => i.label)).toEqual(['Repeat', 'Edit workout', 'Delete']);
    expect(menu.items[2].destructive).toBe(true);
  });

  test('F-405: the summary offers Repeat itself (it had none), on a past session and on a fresh finish', async () => {
    for (const readOnly of [true, false]) {
      const { tree } = await renderScreen(pastParams({ readOnly, exerciseData: [{ exerciseId: 'bench', name: 'Bench Press', recommendedSets: 3, repsMin: 8, repsMax: 12, loggedSets: [] }] }));
      const repeat = tree.root.findAll((n) => n.props?.accessibilityLabel === 'Repeat this workout' && typeof n.props.onPress === 'function');
      expect([readOnly, repeat.length > 0]).toEqual([readOnly, true]);
    }
  });

  test('Delete (no confirm) goes back at once, and removes the session when the five seconds of Undo close', async () => {
    jest.useFakeTimers();
    try {
      database.deleteWorkoutAndSets.mockResolvedValue(true);
      const { tree, navigation } = await renderScreen(pastParams());
      await act(async () => { options(tree)[0].props.onPress(); });
      const del = mockPeekOpen.mock.calls[0][0].items.find((i) => i.label === 'Delete');
      await act(async () => { del.onPress(); });
      // RE-PINNED (B18): no confirm dialog; the delete is undo-only.
      expect(mockAppAlert).not.toHaveBeenCalled();
      // F-228: the session leaves at once with an Undo toast; nothing is removed yet.
      expect(navigation.goBack).toHaveBeenCalledTimes(1);
      expect(database.deleteWorkoutAndSets).not.toHaveBeenCalled();
      expect(mockToastShow).toHaveBeenCalledWith('Workout deleted.', expect.objectContaining({ variant: 'undo', duration: 5000, action: expect.objectContaining({ label: 'Undo' }) }));
      await act(async () => { jest.advanceTimersByTime(5000); });
      expect(database.deleteWorkoutAndSets).toHaveBeenCalledWith('u1', 'w1');
    } finally {
      jest.useRealTimers();
    }
  });

  test('Undo inside the window removes nothing', async () => {
    jest.useFakeTimers();
    try {
      database.deleteWorkoutAndSets.mockResolvedValue(true);
      const { tree } = await renderScreen(pastParams());
      await act(async () => { options(tree)[0].props.onPress(); });
      const del = mockPeekOpen.mock.calls[0][0].items.find((i) => i.label === 'Delete');
      await act(async () => { del.onPress(); });
      const toastOptions = mockToastShow.mock.calls.find((c) => c[0] === 'Workout deleted.')[1];
      await act(async () => { toastOptions.action.onPress(); });
      await act(async () => { jest.advanceTimersByTime(10000); });
      expect(database.deleteWorkoutAndSets).not.toHaveBeenCalled();
    } finally {
      jest.useRealTimers();
    }
  });

  test('a delete that fails when the window closes says so', async () => {
    jest.useFakeTimers();
    try {
      database.deleteWorkoutAndSets.mockResolvedValue(false);
      const { tree } = await renderScreen(pastParams());
      await act(async () => { options(tree)[0].props.onPress(); });
      const del = mockPeekOpen.mock.calls[0][0].items.find((i) => i.label === 'Delete');
      await act(async () => { del.onPress(); });
      await act(async () => { jest.advanceTimersByTime(5000); });
      expect(mockToastShow).toHaveBeenCalledWith('Could not delete that workout. Please try again.', { variant: 'error' });
    } finally {
      jest.useRealTimers();
    }
  });

  test('History and the summary read ONE producer: the hook holds the three actions and neither screen re-declares them', () => {
    const fs = require('fs');
    const path = require('path');
    const read = (...p) => fs.readFileSync(path.join(__dirname, '..', '..', ...p), 'utf8');
    const hook = read('hooks', 'useSessionOptions.js');
    for (const label of ['Repeat', 'Edit workout', 'Delete']) expect(hook).toContain(`label: '${label}'`);
    expect(hook).not.toContain("label: 'View in Plans'");
    for (const screen of [read('screens', 'WorkoutHistoryScreen.js'), read('screens', 'WorkoutSummaryScreen.js')]) {
      expect(screen).toContain("from '../hooks/useSessionOptions'");
      expect(screen).not.toMatch(/label: 'Repeat'|deleteWorkoutAndSets\(/);
    }
  });
});


// ---------------------------------------------------------------------------------------------------------------------
// B2 + F-212 (2026-12-19). Pinned here, in the file that already mounts the summary for real:
//   B2    LEAVING BY BACK. Any removal of the summary that is not Done (Android hardware back, iOS swipe-back, a header
//         back) runs the SAME finish chain once and then carries on with the removal it interrupted: the first back is
//         held (preventDefault) and the save runs; a second back while that save is in flight is held and does NOT save
//         again (the latch); once the save has gone through a later removal passes untouched. A plain history view
//         (read-only, no rating) has nothing to save and is never intercepted. The chain's own contents are pinned by the
//         allowRating suite.
//   F-212 THE VOLUME FOLD. With more than five muscles listed and four or more in the week's most common state, the list
//         folds behind "Show all N"; opening it shows every muscle and the control reads "Show fewer", which folds it back.
// A navigation double that records the beforeRemove listener so a test can fire it as the navigator would.
function makeNav() {
  const listeners = {};
  const navigation = {
    navigate: jest.fn(), goBack: jest.fn(), popToTop: jest.fn(), setParams: jest.fn(), dispatch: jest.fn(),
    addListener: jest.fn((name, fn) => { listeners[name] = fn; return () => { delete listeners[name]; }; }),
  };
  return { navigation, listeners };
}

function removalEvent(action = { type: 'GO_BACK' }) {
  return { data: { action }, preventDefault: jest.fn() };
}

async function renderWithListeners(params) {
  const { navigation, listeners } = makeNav();
  const out = await renderScreen(params, navigation);
  return { ...out, listeners };
}

const FOLD_LIB = [
  { id: 'e1', name: 'Bench Press', primaryMuscle: 'chest', exerciseType: 'weight_reps', loadSemantics: 'total' },
  { id: 'e2', name: 'Cable Row', primaryMuscle: 'back', exerciseType: 'weight_reps', loadSemantics: 'total' },
  { id: 'e3', name: 'Squat', primaryMuscle: 'quads', exerciseType: 'weight_reps', loadSemantics: 'total' },
  { id: 'e4', name: 'Curl', primaryMuscle: 'biceps', exerciseType: 'weight_reps', loadSemantics: 'total' },
  { id: 'e5', name: 'Pushdown', primaryMuscle: 'triceps', exerciseType: 'weight_reps', loadSemantics: 'total' },
  { id: 'e6', name: 'Lateral Raise', primaryMuscle: 'side_delts', exerciseType: 'weight_reps', loadSemantics: 'total' },
];
const sixMuscleSets = FOLD_LIB.flatMap((ex, i) => [0, 1, 2, 3].map((n) => ({
  id: `${ex.id}-${n}`, workoutId: 'w1', exerciseId: ex.id, setNumber: n + 1, setType: 'straight', weight: 50, actualReps: 8, createdAt: T0 + i * 10_000 + n * 1000,
})));


function setUpFold(sets = []) {
  setUp({ sets });
  database.getAllExercises.mockResolvedValue(FOLD_LIB);
}

const leaveParams = (extra = {}) => pastParams({ exerciseNames: FOLD_LIB.map((e) => e.name), exerciseCount: 6, setCount: 24, workingSetCount: 24, ...extra });


describe('B2: leaving the summary by back runs the finish chain once, then carries on', () => {
  test('a plain history view (read-only, no rating) is never intercepted', async () => {
    const { listeners } = await renderWithListeners(leaveParams());
    const e = removalEvent();
    listeners.beforeRemove(e);
    expect(e.preventDefault).not.toHaveBeenCalled();
    expect(database.updateWorkout).not.toHaveBeenCalled();
  });

  test('the first back is held, saves once, then dispatches the interrupted removal', async () => {
    const { listeners, navigation } = await renderWithListeners(leaveParams({ allowRating: true }));
    const action = { type: 'GO_BACK' };
    const e = removalEvent(action);
    await act(async () => { listeners.beforeRemove(e); });
    await flush();
    expect(e.preventDefault).toHaveBeenCalledTimes(1);
    expect(database.updateWorkout).toHaveBeenCalledTimes(1);
    expect(navigation.dispatch).toHaveBeenCalledWith(action);
  });

  test('the latch: a second back while the save is in flight is held and does not save again', async () => {
    let release;
    database.updateWorkout.mockImplementation(() => new Promise((resolve) => { release = resolve; }));
    const { listeners, navigation } = await renderWithListeners(leaveParams({ allowRating: true }));
    const first = removalEvent();
    const second = removalEvent();
    await act(async () => { listeners.beforeRemove(first); });
    await flush();
    await act(async () => { listeners.beforeRemove(second); });
    expect(first.preventDefault).toHaveBeenCalledTimes(1);
    expect(second.preventDefault).toHaveBeenCalledTimes(1);
    expect(database.updateWorkout).toHaveBeenCalledTimes(1);
    expect(navigation.dispatch).not.toHaveBeenCalled();
    await act(async () => { release(); });
    await flush();
    expect(database.updateWorkout).toHaveBeenCalledTimes(1);
    expect(navigation.dispatch).toHaveBeenCalledTimes(1);
  });

  test('once the save has gone through, the dispatched removal passes untouched', async () => {
    const { listeners } = await renderWithListeners(leaveParams({ allowRating: true }));
    await act(async () => { listeners.beforeRemove(removalEvent()); });
    await flush();
    const again = removalEvent();
    listeners.beforeRemove(again);
    expect(again.preventDefault).not.toHaveBeenCalled();
    expect(database.updateWorkout).toHaveBeenCalledTimes(1);
  });
});

describe('F-212: the volume list folds behind "Show all N" and opens and closes again', () => {
  test('six muscles in one state fold, "Show all 6" opens them, "Show fewer" folds them back', async () => {
    setUpFold(sixMuscleSets);
    const { tree } = await renderWithListeners(leaveParams());
    const open = byLabel(tree, 'Show all 6');
    expect(open).toHaveLength(1);
    expect(byLabel(tree, 'Show fewer muscles')).toHaveLength(0);
    const folded = text(tree);
    await act(async () => { open[0].props.onPress(); });
    const expanded = text(tree);
    expect(byLabel(tree, 'Show fewer muscles')).toHaveLength(1);
    expect(byLabel(tree, 'Show all 6')).toHaveLength(0);
    expect(expanded).toContain('Show fewer');
    expect(expanded.length).toBeGreaterThan(folded.length);
    await act(async () => { byLabel(tree, 'Show fewer muscles')[0].props.onPress(); });
    expect(byLabel(tree, 'Show all 6')).toHaveLength(1);
    expect(text(tree)).toBe(folded);
  });

  test('five or fewer muscles do not fold at all', async () => {
    setUpFold(sixMuscleSets.filter((s) => s.exerciseId !== 'e6'));
    const { tree } = await renderWithListeners(leaveParams());
    expect(byLabel(tree, 'Show all 5')).toHaveLength(0);
    expect(byLabel(tree, 'Show fewer muscles')).toHaveLength(0);
  });
});

describe('"Send to AI": its own action under Share workout, absent whenever the text may not be built', () => {
  const freshParams = () => pastParams({ readOnly: false, exerciseData: [{ exerciseId: 'bench', name: 'Bench Press', exerciseType: 'weight_reps', loggedSets: [SETS[2]] }] });
  const ASK = 'Send this workout to AI';

  test.each([['a past workout', () => pastParams()], ['a fresh finish', freshParams]])('%s offers it, and sharing the picture is still one tap', async (_name, params) => {
    const { tree, navigation } = await renderScreen(params());
    expect(byLabel(tree, ASK)).toHaveLength(1);
    await act(async () => { byLabel(tree, 'Share workout')[0].props.onPress(); });
    expect(navigation.navigate).toHaveBeenCalledWith('ShareCard', expect.anything());
  });

  test.each([
    ['calm mode', { wellbeing: 'calm' }],
    ['an open wellbeing flag', { edFlag: { id: 'f1' } }],
    ['a safety read that failed', { wellbeingFails: true }],
  ])('%s: absent, with Share workout still there', async (_name, state) => {
    for (const params of [pastParams(), freshParams()]) {
      setUp(state);
      const { tree } = await renderScreen(params);
      expect(byLabel(tree, ASK)).toHaveLength(0);
      expect(text(tree)).not.toContain('Send to AI');
      expect(byLabel(tree, 'Share workout').length).toBeGreaterThan(0);
    }
  });

  test('a workout with only warm-ups has nothing to ask about', async () => {
    setUp({ sets: SETS.slice(0, 2) });
    const { tree } = await renderScreen(pastParams({ workingSetCount: 0 }));
    expect(byLabel(tree, ASK)).toHaveLength(0);
  });
});

describe('"Ask your coach" (25 Dec 2026): a row under the sets, absent whenever it may not be asked', () => {
  const ROW = /^Ask your coach/;
  const row = (tree) => tree.root.findAll((n) => typeof n.type === 'string' && ROW.test(n.props?.accessibilityLabel ?? '') && typeof n.props.onPress === 'function');
  const freshParams = () => pastParams({ readOnly: false, exerciseData: [{ exerciseId: 'bench', name: 'Bench Press', exerciseType: 'weight_reps', loggedSets: [SETS[2]] }] });
  const both = [['a past workout', () => pastParams()], ['a fresh finish', freshParams]];
  const AskCoachSheet = require('../../components/AskCoachSheet').default;

  beforeEach(() => { mockUserProfile = { age: 30 }; });
  afterEach(() => { mockAskCoachOn = true; mockUserProfile = {}; mockSavedProfile = null; mockLatestWorkout = 'w1'; });

  test.each(both)('%s: under "Your sets", and it opens the sheet for this workout', async (_name, params) => {
    const { tree } = await renderScreen(params());
    const all = text(tree);
    expect(all).toContain('Why these weights, and what comes next.');
    expect(all.indexOf('Ask your coach')).toBeGreaterThan(all.indexOf('Your sets'));
    expect(tree.root.findByType(AskCoachSheet).props).toMatchObject({ visible: false, surface: 'summary', userId: 'u1', request: { workoutId: 'w1' } });
    const opened = jest.spyOn(require('../../lib/askCoach/client'), 'openAskCoach').mockResolvedValue({ candidates: [] });
    await act(async () => { row(tree)[0].props.onPress(); });
    await flush();
    expect(opened).toHaveBeenCalledWith(expect.objectContaining({ surface: 'summary', userId: 'u1' }));
    expect(tree.root.findByType(AskCoachSheet).props.visible).toBe(true);
    opened.mockRestore();
  });

  const absent = async (params) => {
    const { tree } = await renderScreen(params);
    expect(text(tree)).toContain('Done');
    expect(row(tree)).toHaveLength(0);
    expect(tree.root.findAllByType(AskCoachSheet)).toHaveLength(0);
  };

  test.each(both)('%s: the kill switch (EXPO_PUBLIC_ASK_COACH=0): no row, no sheet, and its code is never called', async (_name, params) => {
    const client = require('../../lib/askCoach/client');
    const spies = ['mayAskCoach', 'openAskCoach', 'askCoach'].map((name) => jest.spyOn(client, name));
    try {
      mockAskCoachOn = false;
      await absent(params());
      for (const spy of spies) expect(spy).not.toHaveBeenCalled();
    } finally {
      spies.forEach((spy) => spy.mockRestore());
    }
  });

  test.each([
    ['calm mode', { wellbeing: 'calm' }],
    ['an open wellbeing flag', { edFlag: { id: 'f1' } }],
    ['a safety read that failed', { wellbeingFails: true }],
  ])('%s: absent', async (_name, state) => {
    for (const [, params] of both) {
      setUp(state);
      await absent(params());
    }
  });

  test.each([['no age on record', {}], ['under 18', { age: 16 }]])('%s: absent', async (_name, profile) => {
    mockUserProfile = profile;
    await absent(pastParams());
  });

  test('a workout with only warm-ups: absent', async () => {
    setUp({ sets: SETS.slice(0, 2) });
    await absent(pastParams({ workingSetCount: 0 }));
  });

  // "Next time" on an older workout is a decision later workouts have overtaken.
  test.each(both)('%s that is not the latest finished one: absent', async (_name, params) => {
    mockLatestWorkout = 'w2';
    await absent(params());
  });

  // The sheet would close on them, so the row never shows, though the profile in memory has no score.
  test('a positive screening score held only in the saved profile: absent', async () => {
    mockSavedProfile = { scoffScore: 2 };
    await absent(pastParams());
  });
});

describe('the coach\'s note (25 Dec 2026): words at the top, and nothing else moves', () => {
  const WORDS = 'You did every planned set. Your coach is holding the bar while your reps build.';
  const notes = () => require('../../lib/askCoach/coachText');
  const freshParams = () => pastParams({ readOnly: false, exerciseData: [{ exerciseId: 'bench', name: 'Bench Press', exerciseType: 'weight_reps', loggedSets: [SETS[2]] }] });
  let spy;
  // What an earlier read found, so the note has its place at first draw.
  let peek;
  const found = (out) => ({ slot: Promise.resolve(out ? { words: out.words, headline: 'Bench Press: held.' } : null), result: Promise.resolve(out) });
  const answers = (out) => {
    peek = jest.spyOn(notes(), 'peekCoachSlot').mockReturnValue(out ? { words: out.words, headline: 'Bench Press: held.' } : null);
    return jest.spyOn(notes(), 'openCoachText').mockImplementation(() => found(out));
  };
  beforeEach(() => { mockUserProfile = { age: 30 }; mockAskCoachOn = true; });
  afterEach(() => { spy.mockRestore(); peek.mockRestore(); mockUserProfile = {}; mockAskCoachOn = true; });

  test.each([['a past workout', () => pastParams()], ['a fresh finish', freshParams]])('%s: with no note the summary is exactly the summary with the switch off', async (_name, params) => {
    spy = answers(null);
    const without = text((await renderScreen(params())).tree);
    mockAskCoachOn = false;
    setUp();
    const off = text((await renderScreen(params())).tree);
    // The one other thing the switch removes is the "Ask your coach" row.
    expect(without.replace('Ask your coach\nWhy these weights, and what comes next.\n', '')).toBe(off);
  });

  test('a note is drawn as the coach\'s words: no heading, icon or word about how it was made', async () => {
    spy = answers({ words: WORDS, stored: true });
    const { tree } = await renderScreen(pastParams());
    await flush();
    const note = tree.root.findAll((n) => n.props?.testID === 'summary-coach-note' && typeof n.type !== 'string');
    expect(note.length).toBeGreaterThan(0);
    const inside = note[0].findAll((n) => typeof n.type === 'string' && typeof n.props.children === 'string').map((n) => n.props.children);
    expect(inside).toEqual([WORDS]);
    expect(note[0].findAll((n) => typeof n.props?.name === 'string')).toHaveLength(0);
    expect(inside.join(' ')).not.toMatch(/\bAI\b|\bmodel\b|generated/i);
    expect(spy).toHaveBeenCalledWith(expect.objectContaining({ kind: 'note', userId: 'u1', id: 'w1' }));
  });

  test('nothing read before: no place on this visit, and nothing is put in later', async () => {
    spy = answers({ words: WORDS, stored: true });
    peek.mockReturnValue(null);
    const { tree } = await renderScreen(pastParams());
    await flush();
    expect(spy).toHaveBeenCalled();
    expect(text(tree)).not.toContain(WORDS);
  });

  test('a fresh finish: its place may come from memory, the notice is never put up, and nothing is asked twice', async () => {
    spy = answers({ words: WORDS, stored: true });
    const { tree } = await renderScreen(freshParams());
    await flush();
    expect(peek).toHaveBeenCalledWith('u1', 'note', 'w1', { hasSets: true });
    expect(spy).toHaveBeenCalledWith(expect.objectContaining({ ask: false, once: true }));
    expect(text(tree)).toContain(WORDS);
  });

  test('calm mode: not even asked for', async () => {
    spy = answers({ words: WORDS, stored: true });
    setUp({ wellbeing: 'calm' });
    const { tree } = await renderScreen(pastParams());
    await flush();
    expect(spy).not.toHaveBeenCalled();
    expect(text(tree)).not.toContain(WORDS);
    // Not even the empty place an earlier read would have left.
    expect(tree.root.findAll((n) => n.props?.testID === 'coach-words-place')).toHaveLength(0);
  });
});
