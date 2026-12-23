// lead ruling 2026-12-23: text a person reads says "workout", not "session"; the wording pins below follow.
/**
 * U-B-6 regression: the free CoachReview screen must tell a genuine read failure
 * apart from a genuinely-empty week. A read throw renders the retryable error
 * state; a clean empty result renders the no-data card. (The first build added
 * this behaviour but left no test — recorded follow-up "add an error-state
 * regression test", _AUDIT-STATUS-AND-RESUME.md.)
 */
const fs = require('fs');
const path = require('path');

import { create, act } from 'react-test-renderer';

const mockNavigation = { getParent: jest.fn(), navigate: jest.fn() };
const mockNavigateCrossTab = jest.fn();

jest.mock('../../lib/database', () => ({
  getAllWorkouts: jest.fn(),
  getCompletedWorkoutSets: jest.fn(() => Promise.resolve([])),
  getAllExercises: jest.fn(() => Promise.resolve([])),
  // D218 bridge: the reporting read (unfiltered lookup) is built from this
  // suite's own getAllExercises fixture, so each test's fixture stays the contract.
  getExerciseLookup: jest.fn(async () => {
    const db = jest.requireMock('../../lib/database');
    const { buildExerciseLookup } = jest.requireActual('../../lib/exercise/lookup');
    return buildExerciseLookup(await db.getAllExercises());
  }),
  getRecentCheckins: jest.fn(() => Promise.resolve([])),
  getCurrentMesocycleWeek: jest.fn(() => Promise.resolve(null)),
  getWeeklySessionStats: jest.fn(() => Promise.resolve({ completed: 1 })),
}));

// expo-haptics can't construct its native EventEmitter in the bare test env;
// mock it as the mount suites do (screen-mount.test.js). The screen reaches
// it through Button -> lib/haptics (audit 03b M1).
jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
  selectionAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
}));
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => mockNavigation,
}));
jest.mock('../../navigation/navigateCrossTab', () => ({
  navigateCrossTab: (...args) => mockNavigateCrossTab(...args),
  navigateInStackOrCrossTab: (...args) => mockNavigateCrossTab(...args),
}));

import CoachReviewScreen from '../CoachReviewScreen';
import useAppStore from '../../store/useAppStore';
import { getAllWorkouts } from '../../lib/database';

const source = fs.readFileSync(path.join(__dirname, '..', 'CoachReviewScreen.js'), 'utf8');
const flush = () => act(async () => { await Promise.resolve(); await Promise.resolve(); });

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
}

async function mount() {
  let tree;
  await act(async () => { tree = create(<CoachReviewScreen />); });
  await flush();
  return JSON.stringify(tree.toJSON());
}

// LOC-1002: load CoachReviewScreen and the modules it requires lazily here, while Jest
// collects the file, not inside a test's budget. Measured cold in its own process:
// 3.4 s in its second test, against the 5 s default. After every mock and fixture above, so
// the screen sees the same modules a test would (src/__tests__/mountGuards.js).
const { preloadModuleGraph } = require('../../__tests__/mountGuards');
preloadModuleGraph(require.resolve('../CoachReviewScreen'));
// Three modules the second test's mount reaches two levels down, which the
// one-level preload above does not load (the same three
// CoachReviewScreen.week.test.js loads by hand). Without them that test took
// 2.3 to 2.8 s cold.
require('../../lib/exercise/lookup');
require('../../lib/effectiveLandmarks');
require('../../lib/library/authoredCoachIO');

describe('CoachReviewScreen — U-B-6 read-error vs no-data', () => {
  beforeEach(() => {
    useAppStore.setState({ user: { id: 'u1' } });
    jest.clearAllMocks();
  });

  test('read failure uses the shared EmptyState treatment', () => {
    expect(source).toMatch(/import EmptyState from '\.\.\/components\/EmptyState';/);
    expect(source).toMatch(/const loadRequestRef = useRef\(0\);/);
    expect(source).toMatch(/if \(!isCurrentRequest\(\)\) return;[\s\S]*setLoadError\(true\);/);
    expect(source).toMatch(
      /<EmptyState[\s\S]*icon="alert"[\s\S]*title="Could not load your review"[\s\S]*text="Your workouts are safe\. This is a loading problem, not lost data\."[\s\S]*actionLabel="Try again"[\s\S]*onAction=\{retryLoad\}/,
    );
  });

  test('a read failure shows the retryable error state, not a false "no sessions"', async () => {
    getAllWorkouts.mockImplementation(() => Promise.reject(new Error('read fault')));
    const json = await mount();
    expect(json).toContain('Try again');
    expect(json).toContain('not lost data');
    expect(json).not.toContain('No workouts logged this week');
    expect(json).not.toContain('No sessions logged this week');
  });

  test('a genuinely-empty week shows the no-data card, not the error state', async () => {
    getAllWorkouts.mockImplementation(() => Promise.resolve([]));
    let tree;
    await act(async () => { tree = create(<CoachReviewScreen />); });
    await flush();
    const json = JSON.stringify(tree.toJSON());
    expect(json).toContain('No workouts logged this week');
    expect(json).toContain('Build a workout');
    const start = tree.root.findByProps({ accessibilityLabel: 'Build a workout' });
    await act(async () => { start.props.onPress(); });
    expect(mockNavigateCrossTab).toHaveBeenCalledWith(mockNavigation, 'HomeTab', 'BuildWorkout');
    expect(json).not.toContain('Try again');
    expect(json).not.toContain('not lost data');
  });

  test('an older failed load cannot overwrite a newer successful review', async () => {
    const older = deferred();
    const newer = deferred();
    getAllWorkouts.mockImplementation((userId) => (
      userId === 'u1' ? older.promise : newer.promise
    ));

    let tree;
    await act(async () => { tree = create(<CoachReviewScreen />); });
    await flush();
    await act(async () => { useAppStore.setState({ user: { id: 'u2' } }); });
    await flush();
    expect(getAllWorkouts).toHaveBeenCalledWith('u1');
    expect(getAllWorkouts).toHaveBeenCalledWith('u2');

    await act(async () => { newer.resolve([]); });
    await flush();
    let json = JSON.stringify(tree.toJSON());
    expect(json).toContain('No workouts logged this week');
    expect(json).not.toContain('not lost data');

    await act(async () => { older.reject(new Error('late old failure')); });
    await flush();
    json = JSON.stringify(tree.toJSON());
    expect(json).toContain('No workouts logged this week');
    expect(json).not.toContain('not lost data');
  });
});

describe('CoachReviewScreen reads again on the way back', () => {
  test('a focus after a blur reloads; the mount focus does not', () => {
    const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'CoachReviewScreen.js'), 'utf8');
    expect(src).toMatch(/addListener\?\.\('blur', \(\) => \{ left = true; \}\)/);
    expect(src).toMatch(/addListener\?\.\('focus', \(\) => \{ if \(left\) \{ left = false; reloadRef\.current\(\); \} \}\)/);
  });
});
