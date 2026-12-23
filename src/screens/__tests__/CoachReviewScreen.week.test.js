// lead ruling 2026-12-23: text a person reads says "workout", not "session"; the wording pins below follow.
/**
 * CoachReviewScreen opens the week it was asked for (LOC-858, owner brief
 * section 8). The Coach home advertises "Latest weekly review, 23 Nov to 29 Nov"
 * and its button used to open this screen with no week, so the screen read the
 * CURRENT incomplete week (30 Nov to 6 Dec) and had no way on to the coaching
 * decision. This suite pins, against the REAL screen with two seeded weeks:
 *
 *   1. a week passed in `route.params.weekStart` is the week shown: its date
 *      range, its sessions, its sets, and nothing from the current week;
 *   2. no week (Recovery's "Weekly volume review") still reads the current week;
 *   3. a review opened for a week has a row to that week's coaching decision,
 *      through the Coach stack (CoachOutput is registered there only),
 *      carrying the same weekStart; with no week there is no such row;
 *   4. the "building fatigue" line, a statement about now, never appears on a
 *      completed week's review;
 *   5. a completed week with no sessions still offers the decision and no
 *      "Start a workout" button.
 * It fails on main 541118a9e (the screen ignores the param) and passes with the fix.
 */
import { create, act } from 'react-test-renderer';
import { Text } from 'react-native';
import { startOfWeek } from 'date-fns/startOfWeek';

const mockNavigation = { getParent: jest.fn(), navigate: jest.fn() };
const DAY = 24 * 60 * 60 * 1000;
const THIS_MONDAY = startOfWeek(new Date(), { weekStartsOn: 1 }).getTime();
const LAST_MONDAY = startOfWeek(new Date(THIS_MONDAY - 3 * DAY), { weekStartsOn: 1 }).getTime();

jest.mock('../../lib/database', () => {
  const sets = (workoutId, at, n) => Array.from({ length: n }, (_, i) => ({
    id: `${workoutId}-s${i}`, workoutId, exerciseId: 'ex-bench', weight: 60, actualReps: 8, setType: 'straight', createdAt: at + i,
  }));
  return {
    getAllWorkouts: jest.fn(() => Promise.resolve(global.__reviewWorkouts())),
    getCompletedWorkoutSets: jest.fn(() => Promise.resolve(global.__reviewSets(sets))),
    getAllExercises: jest.fn(() => Promise.resolve([{ id: 'ex-bench', name: 'Bench Press', primaryMuscle: 'chest', secondaryMuscles: [] }])),
    getExerciseLookup: jest.fn(async () => {
      const db = jest.requireMock('../../lib/database');
      const { buildExerciseLookup } = jest.requireActual('../../lib/exercise/lookup');
      return buildExerciseLookup(await db.getAllExercises());
    }),
    getRecentCheckins: jest.fn(() => Promise.resolve([])),
    getCurrentMesocycleWeek: jest.fn(() => Promise.resolve(null)),
  getWeeklySessionStats: jest.fn((_u, ws) => Promise.resolve({ completed: global.__reviewWorkouts().filter((w) => w.isCompleted && w.startedAt >= ws && w.startedAt < ws + 604800000).length })),
  };
});
jest.mock('../../hooks/useTheme', () => ({
  __esModule: true,
  default: () => require('../../styles/theme').resolveTheme({ redesign: true, theme: 'dark' }),
}));
jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
  selectionAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
}));
jest.mock('@react-navigation/native', () => ({ useNavigation: () => mockNavigation }));
jest.mock('../../navigation/navigateCrossTab', () => ({ navigateCrossTab: jest.fn(), navigateInStackOrCrossTab: jest.fn() }));

import CoachReviewScreen from '../CoachReviewScreen';
import useAppStore from '../../store/useAppStore';
// Preload what the first mount would otherwise load lazily inside the first
// test's own time (a cold Jest cache made that test time out). Loaded here, at
// file scope, they cost the test nothing.
require('../../lib/exercise/lookup');
require('../../styles/theme');
require('../../lib/effectiveLandmarks');
require('../../lib/library/authoredCoachIO');
import { navigateInStackOrCrossTab } from '../../navigation/navigateCrossTab';

// Seeded data: LAST week (the completed one the Coach home advertises) has two
// sessions and 6 sets; the CURRENT week has one session and 3 sets.
function seed({ lastWeekSessions = 2 } = {}) {
  global.__reviewWorkouts = () => [
    ...Array.from({ length: lastWeekSessions }, (_, i) => ({
      id: `last-${i}`, isCompleted: true, startedAt: LAST_MONDAY + (i + 1) * DAY, jointDiscomfort: 0,
    })),
    { id: 'now-0', isCompleted: true, startedAt: THIS_MONDAY + 1000, jointDiscomfort: 0 },
  ];
  global.__reviewSets = (sets) => [
    ...Array.from({ length: lastWeekSessions }, (_, i) => sets(`last-${i}`, LAST_MONDAY + (i + 1) * DAY, 3)),
    sets('now-0', THIS_MONDAY + 1000, 3),
  ].flat();
}

const flush = () => act(async () => { await Promise.resolve(); await Promise.resolve(); await Promise.resolve(); });
const mounted = [];
async function mount(props) {
  let tree;
  await act(async () => { tree = create(<CoachReviewScreen {...props} />); });
  mounted.push(tree);
  await flush();
  return tree;
}
afterEach(async () => {
  while (mounted.length) {
    const tree = mounted.pop();
    try { await act(async () => { tree.unmount(); }); } catch (_) { /* already unmounted */ }
  }
  await flush();
});

const texts = (tree) => tree.root.findAllByType(Text).map((n) => {
  const c = n.props.children;
  return Array.isArray(c) ? c.join('') : String(c);
});
// RE-PINNED (LOC-866, F-136): the review writes its week as the weekly check-in does ("Mon 23 Nov – Sun 29 Nov").
const rangeFor = (mondayMs) => require('../../lib/checkinDerive').formatWeekRange(new Date(mondayMs));
const decisionRow = (tree) => tree.root.findAll((n) => typeof n.props?.onPress === 'function'
  && /decision/i.test(String(n.props.accessibilityLabel || '')))[0];

describe('CoachReviewScreen: the week it is opened for', () => {
  beforeEach(() => {
    useAppStore.setState({ user: { id: 'u1' } });
    jest.clearAllMocks();
    seed();
  });

  // RE-PINNED (LOC-978, render pass 2): the approved review ends on the one decision row (src/preview/b/coach/Review.js),
  // so "Your week" is not repeated here; the Coach home carries the way into the weekly story (F-122).
  test('the review ends on the one coaching decision row and does not repeat Your week', async () => {
    const tree = await mount({ route: { params: { weekStart: LAST_MONDAY } } });
    const rows = (re) => tree.root.findAll((n) => typeof n.props?.onPress === 'function' && re.test(String(n.props.accessibilityLabel || '')));
    expect(rows(/^Your week/)).toHaveLength(0);
    expect(rows(/See why/).length).toBeGreaterThan(0);
    expect(texts(tree)).not.toContain('Your week');
  });

  test('a completed week opens as itself: its range, its sessions, its sets, none of this week', async () => {
    const tree = await mount({ route: { params: { weekStart: LAST_MONDAY } } });
    const t = texts(tree);
    expect(t).toContain(rangeFor(LAST_MONDAY));
    expect(t).not.toContain(rangeFor(THIS_MONDAY));
    // two sessions and six sets belong to last week; the current week's one session and 3 sets are not counted
    expect(t).toContain('2');
    expect(t).toContain('6');
    expect(t).toContain('workouts');
    expect(t).not.toContain('workout');
    expect(t).not.toContain('session');
    // a completed week never calls itself "this week"
    expect(t).toContain('That week');
    expect(t).toContain('Volume that week');
    expect(t.some((x) => /this week/i.test(x))).toBe(false);
  });

  test('LOC-1118 (R203): the session figure is the decision\'s own count, not every completed row', async () => {
    // Two completed rows were stored for last week, but the shared reader (completed, has a set, not ended
    // early) counts one: the review says one, as the coaching decision for the same week does.
    const db = require('../../lib/database');
    db.getWeeklySessionStats.mockImplementationOnce(() => Promise.resolve({ completed: 1 }));
    const tree = await mount({ route: { params: { weekStart: LAST_MONDAY } } });
    const t = texts(tree);
    expect(db.getWeeklySessionStats).toHaveBeenCalledWith(expect.anything(), LAST_MONDAY);
    expect(t).toContain('workout');
    expect(t).not.toContain('workouts');
    expect(t).not.toContain('sessions');
  });

  test('LOC-1118 (R203): a failed session read leaves the figure out rather than showing a looser count', async () => {
    const db = require('../../lib/database');
    db.getWeeklySessionStats.mockImplementationOnce(() => Promise.reject(new Error('read fault')));
    const tree = await mount({ route: { params: { weekStart: LAST_MONDAY } } });
    const t = texts(tree);
    expect(t).not.toContain('workouts');
    expect(t).not.toContain('sessions');
    expect(t).not.toContain('workout');
    expect(t).not.toContain('session');
    expect(t).toContain('total sets');
  });

  test('with no week (Recovery) the review is the current week, as before, and has no decision row', async () => {
    const tree = await mount({});
    const t = texts(tree);
    expect(t).toContain(rangeFor(THIS_MONDAY));
    expect(t).toContain('workout');
    expect(t).toContain('3');
    expect(t).toContain('Week so far');
    expect(t).toContain('Weekly volume review');
    expect(t.some((x) => /that week/i.test(x))).toBe(false);
    expect(decisionRow(tree)).toBeUndefined();
  });

  test('a review opened for a week has a row to that week\'s coaching decision, through the Coach tab', async () => {
    const tree = await mount({ route: { params: { weekStart: LAST_MONDAY } } });
    expect(texts(tree)).toContain('Coaching decision · See why');
    const row = decisionRow(tree);
    expect(row).toBeDefined();
    await act(async () => { row.props.onPress(); });
    expect(navigateInStackOrCrossTab).toHaveBeenCalledWith(mockNavigation, 'ProfileTab', 'CoachOutput', { weekStart: LAST_MONDAY });
  });

  test('the current week\'s review names the row as this week\'s decision', async () => {
    const tree = await mount({ route: { params: { weekStart: THIS_MONDAY } } });
    expect(texts(tree)).toContain("This week's decision · See why");
  });

  test('a completed week with no sessions still offers the decision and no Start a workout button', async () => {
    seed({ lastWeekSessions: 0 });
    const tree = await mount({ route: { params: { weekStart: LAST_MONDAY } } });
    const t = texts(tree);
    expect(t).toContain('No workouts logged that week');
    expect(t).not.toContain('Start a workout');
    expect(decisionRow(tree)).toBeDefined();
  });

  test('a weekStart that is not a usable number falls back to the current week', async () => {
    const tree = await mount({ route: { params: { weekStart: 'nope' } } });
    expect(texts(tree)).toContain(rangeFor(THIS_MONDAY));
    expect(decisionRow(tree)).toBeUndefined();
  });
});

// Source guards: the class of fault, not just the instance. A screen that
// advertises a week must hand that week to the screen it opens, and the review
// must read it and lead on to the decision.
describe('CoachReview week guards (source)', () => {
  const fs = require('fs');
  const path = require('path');
  const read = (rel) => fs.readFileSync(path.join(__dirname, '..', '..', rel), 'utf8');

  test('the review reads route.params.weekStart and links CoachOutput for that week', () => {
    const src = read('screens/CoachReviewScreen.js');
    expect(src).toMatch(/route\?\.params\?\.weekStart/);
    expect(src).toMatch(/navigateInStackOrCrossTab\(navigation, 'ProfileTab', 'CoachOutput', \{ weekStart:/);
    // the current week must not be hard-wired as the only window
    expect(src).not.toMatch(/const weekStart = startOfWeek\(now,/);
  });

  test('the Coach home button that advertises a week passes it to CoachReview', () => {
    const src = read('screens/YouScreen.js');
    expect(src).not.toMatch(/navigate\('CoachReview'\)/);
    expect(src).toMatch(/navigate\('CoachReview', reviewWeekParams\)/);
  });

  test('every other CoachReview caller is a deliberate current-week entry (Recovery only)', () => {
    const { execSync } = require('child_process');
    const root = path.join(__dirname, '..', '..');
    const hits = execSync(`grep -rn "navigate('CoachReview'" . --include=*.js | grep -v __tests__ || true`, { encoding: 'utf8', cwd: root })
      .split('\n').filter(Boolean).map((l) => path.posix.normalize(l.split(':')[0]));
    expect(hits.sort()).toEqual(['screens/RecoveryScreen.js', 'screens/YouScreen.js']);
  });
});
