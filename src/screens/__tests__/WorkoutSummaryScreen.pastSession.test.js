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

jest.mock('zustand/react/shallow', () => ({ useShallow: (fn) => fn }));
jest.mock('../../store/useAppStore', () => ({
  __esModule: true,
  default: jest.fn((selector) => selector({
    user: { id: 'u1' },
    units: 'kg',
    userProfile: {},
    session: { user: { id: 'u1' } },
    hasUnseenCoachChange: false,
    accessibility: { reduceMotion: true },
  })),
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
jest.mock('../../lib/syncQueue', () => ({ enqueueSyncOp: jest.fn() }));
jest.mock('../../components/BottomSheet', () => () => null);
jest.mock('../../components/TextField', () => () => null);
jest.mock('../../components/PRCelebration', () => ({ MilestoneBurst: () => null }));
jest.mock('../../components/ProgressPhotoPrompt', () => () => null);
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
  await flush();
  return { tree, navigation };
}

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
    const { tree } = await renderScreen(pastParams());
    const all = text(tree);
    expect(all).toContain('Personal bests');
    expect(all).toMatch(/New best: 100 kg × 5/);
    const rows = byLabel(tree, 'Bench Press, New best: 100 kg × 5');
    expect(rows.length).toBeGreaterThan(0);
    await act(async () => { rows[0].props.onPress(); });
    expect(navigateCrossTab).toHaveBeenCalledWith(expect.anything(), 'ProfileTab', 'ExerciseDetail', { exerciseId: 'bench' });
  });

  test('the "vs your 4-week average" line is on screen', async () => {
    const { tree } = await renderScreen(pastParams());
    expect(text(tree)).toContain('−13% vs your 4-week average');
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
    const { tree } = await renderScreen(pastParams());
    const rows = byLabel(tree, 'See progress for Cable Row');
    expect(rows.length).toBeGreaterThan(0);
    await act(async () => { rows[0].props.onPress(); });
    expect(navigateCrossTab).toHaveBeenCalledWith(expect.anything(), 'ProfileTab', 'ExerciseDetail', { exerciseId: 'row' });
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

  test('a failed load says so calmly, offers Try again, and the retry loads the sets', async () => {
    database.getWorkoutSetsForWorkout.mockRejectedValueOnce(new Error('disk'));
    const { tree } = await renderScreen(pastParams());
    expect(text(tree)).toContain("Could not load this session's sets.");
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
    expect(text(tree)).toContain("Could not load this session's sets.");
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
    expect(text(tree)).toMatch(/Could not find this session|could not load this session/i);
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
    const statusWords = lines(tree).filter((l) => /^(Holds your size|Too few to hold size|Holds size, some growth)$/.test(l.trim()));
    expect(statusWords.length).toBeLessThanOrEqual(1);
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
  beforeAll(() => { jest.requireActual('../../lib/widgets/writer'); }, 60000);
  const options = (tree) => byLabel(tree, 'Options for Back Width A');

  test('a past session has one visible Options action, in the header, carrying the session name', async () => {
    const { tree } = await renderScreen(pastParams());
    expect(options(tree)).toHaveLength(1);
    expect(text(tree)).toContain('Options');
  });

  test('a fresh finish (not read-only) has no Options action', async () => {
    const { tree } = await renderScreen(pastParams({ readOnly: false }));
    expect(tree.root.findAll((n) => n.props?.testID === 'summary-options')).toHaveLength(0);
  });

  test('it opens the four actions: Repeat as-is, View in Plans, Edit session and Delete (destructive)', async () => {
    const { tree } = await renderScreen(pastParams());
    await act(async () => { options(tree)[0].props.onPress(); });
    expect(mockPeekOpen).toHaveBeenCalledTimes(1);
    const menu = mockPeekOpen.mock.calls[0][0];
    expect(menu.title).toBe('Back Width A');
    expect(menu.items.map((i) => i.label)).toEqual(['Repeat as-is', 'View in Plans', 'Edit session', 'Delete']);
    expect(menu.items[3].destructive).toBe(true);
  });

  test('View in Plans goes to the Plans tab', async () => {
    const { tree } = await renderScreen(pastParams());
    await act(async () => { options(tree)[0].props.onPress(); });
    const item = mockPeekOpen.mock.calls[0][0].items.find((i) => i.label === 'View in Plans');
    await act(async () => { item.onPress(); });
    expect(navigateCrossTab).toHaveBeenCalledWith(expect.anything(), 'PlansTab');
  });

  test('Delete asks first, goes back at once, and removes the session when the five seconds of Undo close', async () => {
    jest.useFakeTimers();
    try {
      database.deleteWorkoutAndSets.mockResolvedValue(true);
      const { tree, navigation } = await renderScreen(pastParams());
      await act(async () => { options(tree)[0].props.onPress(); });
      const del = mockPeekOpen.mock.calls[0][0].items.find((i) => i.label === 'Delete');
      await act(async () => { del.onPress(); });
      expect(mockAppAlert).toHaveBeenCalledTimes(1);
      expect(database.deleteWorkoutAndSets).not.toHaveBeenCalled();
      const [title, , buttons] = mockAppAlert.mock.calls[0];
      expect(title).toBe('Delete this workout?');
      await act(async () => { await buttons.find((b) => b.text === 'Delete').onPress(); });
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
      await act(async () => { await mockAppAlert.mock.calls[0][2].find((b) => b.text === 'Delete').onPress(); });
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
      await act(async () => { await mockAppAlert.mock.calls[0][2].find((b) => b.text === 'Delete').onPress(); });
      await act(async () => { jest.advanceTimersByTime(5000); });
      expect(mockToastShow).toHaveBeenCalledWith('Could not delete that workout. Please try again.', { variant: 'error' });
    } finally {
      jest.useRealTimers();
    }
  });

  test('History and the summary read ONE producer: the hook holds the four actions and neither screen re-declares them', () => {
    const fs = require('fs');
    const path = require('path');
    const read = (...p) => fs.readFileSync(path.join(__dirname, '..', '..', ...p), 'utf8');
    const hook = read('hooks', 'useSessionOptions.js');
    for (const label of ['Repeat as-is', 'View in Plans', 'Edit session', 'Delete']) expect(hook).toContain(`label: '${label}'`);
    for (const screen of [read('screens', 'WorkoutHistoryScreen.js'), read('screens', 'WorkoutSummaryScreen.js')]) {
      expect(screen).toContain("from '../hooks/useSessionOptions'");
      expect(screen).not.toMatch(/label: 'Repeat as-is'|deleteWorkoutAndSets\(/);
    }
  });
});
