// lead ruling 2026-12-23: text a person reads says "workout", not "session"; the wording pins below follow.
/**
 * VolumeHeatmapScreen.test.js
 *
 * What this suite pins and why (register D214, build lane 5 of the Progress
 * elevation; plan docs/audit/progress-recovery-consistency-audit-2026-10-01/
 * 00-AUDIT-AND-PLAN.md section 7.4):
 *  - the window control is above the figure; "This week" is the Monday-anchored
 *    week so far (amending D200 ruling 1's "1-week view unchanged") while the
 *    2- and 4-week windows stay the rolling weekly averages with the
 *    partial-history divisor;
 *  - the summary counts LOGGED working-set rows (a set that credits a helper
 *    muscle counts once; warm-ups and explosive sets never count);
 *  - the rows are grouped by band with counts (D219 lane A5: Too few to hold size up
 *    to More than needed, the focus range split by the muscle's role in the
 *    active plan, then No sets; "Too much" and "Near the limit" are retired), where
 *    the Too few to hold size group's population is the plan's (a plan-programmed
 *    muscle with no sets is Too few to hold size, an unprogrammed one is No sets,
 *    without a plan a muscle with no sets is No sets: lane 5 review S2), print "N
 *    sets so far this week" where N is the rounded number that is also the number
 *    judged (D214 addendum 9, census 0.4), a tap explains the band and the
 *    plan's reason for a focus muscle, and
 *    carry no instruction (D204 addendum 3: no "N more", no "add");
 *  - a recovery week is framed, not judged: no band word, one neutral shade;
 *  - NOTHING IS JUDGED UNTIL A SET IS LOGGED in the window shown (D214
 *    addendum 9, census 6.4): with no logged set the rows are the recovery
 *    week's flat list, no band header, no verdict colour, one line saying so;
 *    a window that HAS sets keeps lane 5's population rule; an adaptive
 *    adjustment is said in plain words and never called a recovery week (6.5);
 *  - the Volume targets editor and its door are REMOVED (D219, founder answer
 *    2026-10-05, "Remove the editor": one set of numbers everywhere): the screen
 *    reads no stored target of the person's own and no landmark table, writes
 *    nothing, and ends with the trend card;
 *  - ONE legend (the figure's own), the trend figure in ink, the route param.
 * Source-level guards (fs + regex, the CLAUDE.md convention) lock the founder
 * rules that a render cannot see.
 */
import { create, act } from 'react-test-renderer';
import { StyleSheet, Modal } from 'react-native';

jest.mock('../../store/useAppStore', () => ({ __esModule: true, default: jest.fn() }));
jest.mock('zustand/react/shallow', () => ({ useShallow: (fn) => fn }));
jest.mock('react-native-safe-area-context', () => ({ SafeAreaView: ({ children }) => children }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('@react-navigation/native', () => ({
  useFocusEffect: (cb) => { const React = require('react'); React.useEffect(() => cb(), [cb]); },
}));
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(() => Promise.resolve(null)),
  setItem: jest.fn(() => Promise.resolve()),
  removeItem: jest.fn(() => Promise.resolve()),
}));
jest.mock('../../components/BackHeader', () => () => null);
jest.mock('../../components/InfoTooltip', () => () => null);
// The figure's own suite lives in src/components/__tests__/BodyDiagramHeatmap.test.js;
// here it is a recorder, so the screen's input to it can be read.
jest.mock('../../components/BodyDiagramHeatmap', () => ({ __esModule: true, default: jest.fn(() => null) }));
jest.mock('../../components/VolyumeChart', () => 'VolyumeChart');
jest.mock('../../components/Skeleton', () => ({ SkeletonCard: () => null }));
jest.mock('../../components/Toast', () => ({ useToast: () => ({ show: jest.fn() }) }));
jest.mock('../../components/AppAlert', () => ({ appAlert: jest.fn() }));
jest.mock('../../lib/haptics', () => ({
  selection: jest.fn(),
  commit: jest.fn(),
  error: jest.fn(),
}));
jest.mock('../../lib/errorLog', () => ({ logError: jest.fn() }));
jest.mock('../../lib/engineTelemetry', () => ({ track: jest.fn() }));
// RE-PINNED 2026-10-05 (D219, founder answer "Remove the editor"): the screen no longer writes any
// preference, so these stand-ins exist only to prove it never calls them.
jest.mock('../../lib/sync', () => ({
  syncUserPref: jest.fn(() => Promise.resolve()),
  notePrefWrite: jest.fn(() => Promise.resolve()),
}));
jest.mock('../../lib/programmePosition', () => ({ resolveProgrammePosition: jest.fn() }));
jest.mock('../../lib/effectiveLandmarks', () => {
  const actual = jest.requireActual('../../lib/effectiveLandmarks');
  return {
    ...actual, getEffectiveLandmarks: jest.fn(), getPlanLandmarks: jest.fn(), getPlanRoles: jest.fn(),
  };
});

jest.mock('../../lib/database', () => ({
  getCompletedWorkoutSets: jest.fn(),
  getAllExercises: jest.fn(),
  // D218 bridge: the reporting read (unfiltered lookup) is built from this
  // suite's own getAllExercises fixture, so each test's fixture stays the contract.
  getExerciseLookup: jest.fn(async () => {
    const db = jest.requireMock('../../lib/database');
    const { buildExerciseLookup } = jest.requireActual('../../lib/exercise/lookup');
    return buildExerciseLookup(await db.getAllExercises());
  }),
  getWeeklyVolumeByMuscle: jest.fn(),
  getActivePlan: jest.fn(),
  getCurrentMesocycleWeek: jest.fn(),
}));

import AsyncStorage from '@react-native-async-storage/async-storage';
import useAppStore from '../../store/useAppStore';
import BodyDiagramHeatmap from '../../components/BodyDiagramHeatmap';
import {
  getCompletedWorkoutSets,
  getAllExercises,
  getExerciseLookup,
  getWeeklyVolumeByMuscle,
  getActivePlan,
  getCurrentMesocycleWeek,
} from '../../lib/database';
import { buildExerciseLookup } from '../../lib/exercise/lookup';
import { RETIRED_ID_TO_SURVIVOR_ID, survivorExerciseId } from '../../lib/exercise/retiredIds';
import { resolveProgrammePosition } from '../../lib/programmePosition';
import {
  getEffectiveLandmarks, getPlanLandmarks, getPlanRoles, mergeLandmarkPrecedence,
} from '../../lib/effectiveLandmarks';
import { logError } from '../../lib/errorLog';
import { syncUserPref } from '../../lib/sync';
import VolumeHeatmapScreen from '../VolumeHeatmapScreen';
import { VOLUME_LANDMARKS } from '../../lib/algorithms';
import { resolveTheme } from '../../styles/theme';

// Flag on (4.0.0): the screen reads the LIVE theme, which resolves ONE light palette
// (owner ruling D1), not the static dark-palette `colors` singleton the pins below
// were written against (band #4CAF50 is now #2E7D32, neutral #343431 is #DFE1E2,
// outline #6E6E6E is #858B91, muted inks are #5C6269).
const colors = resolveTheme({}).colors;

const read = (rel) => require('fs').readFileSync(require('path').resolve(__dirname, rel), 'utf8');
const VOLUME_HEATMAP_SOURCE = read('../VolumeHeatmapScreen.js');
// BodyDiagramHeatmap is a recorder above, so its division-legend copy cannot be
// asserted by rendering it from here: a source-level guard, same technique.
const BODY_DIAGRAM_SOURCE = read('../../components/BodyDiagramHeatmap.js');

const DAY = 24 * 60 * 60 * 1000;
// A plain Wednesday, 12:00 local: its Monday is 8 June 2026, so 7 June is last week.
const NOW = new Date(2026, 5, 10, 12, 0, 0).getTime();
const MONDAY_9AM = new Date(2026, 5, 8, 9, 0, 0).getTime();
const SUNDAY_8PM = new Date(2026, 5, 7, 20, 0, 0).getTime();

const store = {
  user: { id: 'u1' },
  userProfile: { trainingGoal: 'hypertrophy' },
};

const EXERCISES = [
  { id: 'bench', primary_muscle: 'chest', secondary_muscles: '[]' },
  // A compound lift: chest at 1.0, triceps and front delts at 0.5 each.
  { id: 'press', primary_muscle: 'chest', secondary_muscles: JSON.stringify(['triceps', 'front_delts']) },
  { id: 'row', primary_muscle: 'back', secondary_muscles: '[]' },
  { id: 'curl', primary_muscle: 'biceps', secondary_muscles: '[]' },
  { id: 'pushdown', primary_muscle: 'triceps', secondary_muscles: '[]' },
  { id: 'kbswing', primary_muscle: 'hamstrings', secondary_muscles: '[]' },
];

async function flush() {
  for (let i = 0; i < 6; i += 1) {
    // eslint-disable-next-line no-await-in-loop
    await act(async () => { await Promise.resolve(); await Promise.resolve(); await Promise.resolve(); });
  }
}

async function mount(props = {}) {
  let tree;
  await act(async () => { tree = create(<VolumeHeatmapScreen {...props} />); });
  await flush();
  return tree;
}

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
}

let seq = 0;
// `count` working-set rows of `exerciseId` logged at `at` (epoch ms).
function setsOf(exerciseId, count, at, extra = {}) {
  return Array.from({ length: count }, () => {
    seq += 1;
    return { id: `set-${seq}`, exerciseId, createdAt: at, set_type: 'straight', actualReps: 10, weight: 100, ...extra };
  });
}
const chestSets = (count) => setsOf('bench', count, Date.now());

// Flag on (4.0.0): Text shaping puts a no-break space (U+00A0) between a figure and
// its unit ("6\u00A0sets so far this week", displayFormat.js). These pins are about the
// figures and the words, not the spacing character, so the helpers read it as a plain
// space; the one test that pins the spacing itself reads rawText.
const plain = (str) => str.replace(/\u00A0/g, ' ');
function rawText(node) {
  if (node == null) return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(rawText).join('');
  return rawText(node.children);
}
const flattenText = (node) => plain(rawText(node));

// RE-PINNED (LOC-866, F-431): Type draws its style as nested arrays; read the colour through a recursive merge.
const flatStyle = (st) => (Array.isArray(st) ? st.reduce((acc, x) => ({ ...acc, ...flatStyle(x) }), {}) : (st || {}));

// A chip by its accessibility label ("volume window: 4 weeks"), the same
// find-by-label-and-onPress idiom the rest of this suite family uses.
function pressWindow(tree, label) {
  return tree.root.findAll(
    (n) => n.props.accessibilityLabel === `volume window: ${label}` && typeof n.props.onPress === 'function',
  )[0];
}

// A muscle row (one accessible button per muscle), by its spoken-label prefix.
function findMuscleRow(tree, prefix) {
  return tree.root.findAll(
    (n) => n.props.accessibilityRole === 'button'
      && typeof n.props.accessibilityLabel === 'string'
      && n.props.accessibilityLabel.startsWith(prefix)
      && typeof n.props.onPress === 'function',
  )[0];
}

function groupHeaders(tree) {
  return tree.root.findAll(
    (n) => n.props.accessibilityRole === 'header'
      && typeof n.props.accessibilityLabel === 'string'
      && /, \d+ muscles?$/.test(n.props.accessibilityLabel)
      && typeof n.type === 'string',
  ).map(n => n.props.accessibilityLabel);
}

function lastFigureInput() {
  const calls = BodyDiagramHeatmap.mock.calls;
  return calls[calls.length - 1][0];
}

beforeEach(() => {
  jest.clearAllMocks();
  seq = 0;
  store.user = { id: 'u1' };
  store.userProfile = { trainingGoal: 'hypertrophy' };
  useAppStore.mockImplementation((selector) => selector(store));
  AsyncStorage.getItem.mockImplementation(() => Promise.resolve(null));
  getCompletedWorkoutSets.mockResolvedValue([]);
  getAllExercises.mockResolvedValue(EXERCISES);
  getWeeklyVolumeByMuscle.mockResolvedValue([]);
  getActivePlan.mockResolvedValue(null);
  getCurrentMesocycleWeek.mockResolvedValue(null);
  resolveProgrammePosition.mockResolvedValue(null);
  getEffectiveLandmarks.mockImplementation(() => Promise.resolve(mergeLandmarkPrecedence({})));
  // No plan by default: the plan layer's own source map programmes no muscle.
  getPlanLandmarks.mockResolvedValue({ table: {}, source: {} });
  // D219 (design 5.3): no plan facts by default, so every muscle reads the standard bands.
  getPlanRoles.mockResolvedValue({});
});

afterEach(() => { jest.useRealTimers(); });

function atWednesday() {
  jest.useFakeTimers();
  jest.setSystemTime(NOW);
}

// The plan layer's own source map says 'plan' for each muscle the active plan
// programmes with planned sets above zero (effectiveLandmarks.getPlanLandmarks).
function planProgrammes(...muscles) {
  getPlanLandmarks.mockResolvedValue({
    table: {},
    source: Object.fromEntries(muscles.map((m) => [m, 'plan'])),
  });
}

describe('VolumeHeatmapScreen states', () => {
  // EP-20/UI-10 (Codex end-user-polish audit): getCompletedWorkoutSets and
  // the other loadData reads are LOCAL SQLite (src/lib/database.js), never a
  // network call, so a failure here must never claim a connection problem.
  test('shows a retry state when volume data fails to load', async () => {
    getCompletedWorkoutSets.mockRejectedValueOnce(new Error('offline'));
    const tree = await mount();

    const text = flattenText(tree.toJSON());
    expect(text).toContain("Could not load volume heatmap");
    expect(text).toContain('Your workouts are safe on this phone.');
    expect(text).not.toContain('Check your connection');
    expect(text).toContain('Try again');
    expect(text).not.toContain('Under the range');
  });

  test('shows first-workout guidance instead of an unexplained zero heatmap', async () => {
    const tree = await mount();

    const text = flattenText(tree.toJSON());
    expect(text).toContain('Volume appears after your first workout');
    // RE-ANCHORED D214 (VH-17): the screen shows no recovery (D208), so the
    // day-zero copy no longer promises "how recovered it is".
    // RE-ANCHORED 2026-10-02 (D214 addendum 9, census H2): the line describes and does not tell
    // ("Finish a workout and this screen will show ... its target range"), and "range" is the one word.
    expect(text).toContain('For each muscle, this screen shows your weekly sets and its range once you have finished a workout.');
    expect(text).not.toMatch(/Finish a workout|target range/);
    expect(text).not.toMatch(/recovered/i);
    // RE-ANCHORED D214 (lane 5 review S2, plan 7.4 item 5): the screen's own
    // legend card is gone, and with no plan and no sets every muscle is outside
    // the verdict population, so all of them sit under the one group "No sets"
    // rather than under a verdict ("Under the range").
    // RE-ANCHORED 2026-10-02 (D214 addendum 9, census 6.4 and H6, the lead's ruling): nothing is judged
    // until a set is logged, in ANY window, so day zero is the recovery week's flat unjudged list: no
    // group header at all (not even "No sets · 17"), and one line says why.
    expect(text).not.toContain('No sets · 17');
    expect(text).not.toContain('Under the range');
    expect(text).not.toContain('Below target');
    expect(groupHeaders(tree)).toEqual([]);
    expect(text).toContain('Nothing is judged until a set is logged.');
    // RE-PINNED (LOC-866, F-431): the row shows the figure alone; the window is said once, in the summary line.
    expect(text).toContain('Chest0 sets');
    expect(text).not.toContain('so far this week0 sets so far');
  });

  test('explains when saved training exists outside the selected volume window', async () => {
    atWednesday();
    getCompletedWorkoutSets.mockResolvedValueOnce(setsOf('bench', 1, NOW - 20 * DAY));
    const tree = await mount();

    const text = flattenText(tree.toJSON());
    // D214 (lane 5 landing): the chip says "This week", so the empty title names the window in the same words, never a "1-week view".
    expect(text).toContain('No sets since Monday');
    expect(text).not.toContain('1-week view');
    expect(text).toContain('Your training history is still saved.');
    // RE-ANCHORED 2026-10-02 (D214 addendum 9, census H1): the wider views are named, not told ("Switch to a
    // wider window if you want to see older volume" was an instruction on a surface).
    expect(text).toContain('Your training history is still saved. The 2 weeks and 4 weeks views reach further back.');
    expect(text).not.toContain('Switch to a wider window');
    expect(text).toContain('No sets logged so far this week');
    expect(text).toContain('Nothing is judged until a set is logged.');
  });

  test('starts a single initial load from the focus trigger, and a window chip never reloads', async () => {
    const tree = await mount();
    expect(getCompletedWorkoutSets).toHaveBeenCalledTimes(1);
    await act(async () => { pressWindow(tree, '4 weeks').props.onPress(); });
    await flush();
    // D214: a window chip re-reads the loaded history, never the database.
    expect(getCompletedWorkoutSets).toHaveBeenCalledTimes(1);
  });

  test('ignores stale volume results when a newer profile-triggered load starts', async () => {
    const oldSets = deferred();
    const newSets = deferred();
    getCompletedWorkoutSets
      .mockImplementationOnce(() => oldSets.promise)
      .mockImplementationOnce(() => newSets.promise);

    let tree;
    await act(async () => { tree = create(<VolumeHeatmapScreen />); });
    await flush();
    store.userProfile = { trainingGoal: 'strength' };
    await act(async () => { tree.update(<VolumeHeatmapScreen />); });
    await flush();
    expect(getCompletedWorkoutSets).toHaveBeenCalledTimes(2);

    await act(async () => { oldSets.resolve(chestSets(3)); });
    await flush();
    let text = flattenText(tree.toJSON());
    expect(text).not.toContain('3 sets so far this week');

    await act(async () => { newSets.resolve(chestSets(11)); });
    await flush();
    text = flattenText(tree.toJSON());
    expect(text).toContain('11 sets logged so far this week');
    expect(text).not.toContain('3 sets logged so far this week');
  });
});

describe('D214 (7.4 item 2, amending D200 ruling 1): the window control sits above the figure, and "This week" is the Monday-anchored week so far', () => {
  test('the chips read This week, 2 weeks, 4 weeks and come before the figure in the screen', () => {
    for (const label of ['This week', '2 weeks', '4 weeks']) {
      expect(VOLUME_HEATMAP_SOURCE).toContain(`label: '${label}'`);
    }
    // RE-PINNED (LOC-866, F-431): the picker is ScalePicker (it wraps instead of splitting "4 weeks").
    const chips = VOLUME_HEATMAP_SOURCE.indexOf('<SegmentedControl\n          options={WINDOW_OPTIONS.map');
    const figure = VOLUME_HEATMAP_SOURCE.indexOf('<BodyDiagramHeatmap');
    expect(chips).toBeGreaterThan(-1);
    expect(figure).toBeGreaterThan(chips);
  });

  test('"This week" counts from Monday, not a rolling seven days, and says so', async () => {
    atWednesday();
    getCompletedWorkoutSets.mockResolvedValue([
      ...setsOf('bench', 6, MONDAY_9AM),
      ...setsOf('bench', 2, SUNDAY_8PM), // inside a rolling 7 days (D200), before Monday
      ...setsOf('bench', 10, NOW - 20 * DAY),
      ...setsOf('bench', 1, NOW - 60 * DAY),
    ]);
    const tree = await mount();

    const text = flattenText(tree.toJSON());
    // RE-PINNED (LOC-866, F-431): "Sets logged since Monday" was the chip and the summary said a third time; the
    // summary line now carries it ("6 sets logged so far this week"), and the row's spoken label the full sentence.
    expect(text).not.toContain('Sets logged since Monday');
    expect(text).toContain('6 sets logged so far this week');
    expect(text).not.toContain('8 sets logged so far this week'); // the old rolling window would have read 8
    expect(findMuscleRow(tree, 'Chest:').props.accessibilityLabel).toContain('6 sets so far this week');
    // The new look pins the spacing itself once: a no-break space between the figure and its unit.
    expect(rawText(tree.toJSON())).toContain('6\u00A0sets logged so far this week');
  });

  // Lane 5 review S6: the 2- and 4-week wording must never leak into "This week".
  // RE-ANCHORED 2026-10-02 (D214 addendum 9, census 0.4 and H3): the sentence was "N of range sets this week".
  // RE-PINNED under D219 lane A5 (design 5.3): the sentence no longer carries the
  // landmark range ("range 6 to 22", "up to 14"); the band is the row's group and
  // its tap, so the sentence is exactly "N sets so far this week".
  test('at "This week" no row says "An average of", and every visible row figure is exactly "N sets" (the sentence is its spoken label)', async () => {
    atWednesday();
    getCompletedWorkoutSets.mockResolvedValue(setsOf('bench', 6, MONDAY_9AM));
    const tree = await mount();

    expect(flattenText(tree.toJSON())).not.toContain('An average of');
    const sentences = tree.root
      .findAll((n) => n.type === 'Text' && /^\d+ sets?$/.test(flattenText(n)))
      .map((n) => flattenText(n));
    expect(sentences).toHaveLength(17);
    for (const sentence of sentences) {
      expect(sentence).toMatch(/^\d+ sets?$/);
    }
    expect(flattenText(tree.toJSON())).not.toContain('so far this week0');
    expect(sentences).toContain('6 sets');
    expect(sentences).toContain('0 sets'); // front delts: nothing logged
    expect(findMuscleRow(tree, 'Chest:').props.accessibilityLabel).toContain('6 sets so far this week');
    // A singular set reads "1 set", never "1 sets".
    expect(sentences.join(' | ')).not.toMatch(/\b1 sets\b/);
  });

  test('every Monday the view starts empty, and the summary says so plainly', async () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date(2026, 5, 8, 0, 30, 0).getTime()); // Monday, half past midnight
    getCompletedWorkoutSets.mockResolvedValue(setsOf('bench', 12, new Date(2026, 5, 7, 18, 0, 0).getTime()));
    const tree = await mount();

    const text = flattenText(tree.toJSON());
    expect(text).toContain('No sets logged so far this week');
    // RE-ANCHORED 2026-10-02 (D214 addendum 9, census 6.4): with nothing logged this week the rows are
    // the flat unjudged list, and the figure on each row is still its own sentence.
    expect(text).toContain('Chest');
    expect(text).toContain('0 sets');
    expect(text).toContain('No sets logged so far this week');
    expect(text).toContain('Nothing is judged until a set is logged.');
    expect(groupHeaders(tree)).toEqual([]);
  });

  test('2 and 4 weeks stay the rolling weekly averages with the partial-history divisor (D200 ruling 1)', async () => {
    atWednesday();
    getCompletedWorkoutSets.mockResolvedValue([
      ...setsOf('bench', 6, MONDAY_9AM),
      ...setsOf('bench', 2, SUNDAY_8PM),
      ...setsOf('bench', 10, NOW - 20 * DAY),
      ...setsOf('bench', 1, NOW - 60 * DAY),
    ]);
    const tree = await mount();

    await act(async () => { pressWindow(tree, '2 weeks').props.onPress(); });
    // (6 + 2) over 2 weeks: the 20-day-old sets lie outside the rolling 14 days.
    // RE-PINNED (LOC-866, F-431): the figure alone on the row, the average once in the summary.
    expect(flattenText(tree.toJSON())).toContain('4 sets a week on average across 1 muscle');
    expect(findMuscleRow(tree, 'Chest:').props.accessibilityLabel).toContain('an average of 4 sets a week');
    expect(flattenText(tree.toJSON())).not.toContain('Average sets a week over the last 2 weeks');

    await act(async () => { pressWindow(tree, '4 weeks').props.onPress(); });
    // (6 + 2 + 10) over 4 weeks is 4.5, rounded once to 5.
    expect(flattenText(tree.toJSON())).toContain('5 sets a week on average across 1 muscle');
    expect(findMuscleRow(tree, 'Chest:').props.accessibilityLabel).toContain('an average of 5 sets a week');
  });

  test('a steady weekly rate reads the same band at 4 weeks as its weekly rate, never above it', async () => {
    atWednesday();
    getCompletedWorkoutSets.mockResolvedValue([
      ...setsOf('bench', 12, NOW - 3 * DAY),
      ...setsOf('bench', 12, NOW - 10 * DAY),
      ...setsOf('bench', 12, NOW - 17 * DAY),
      ...setsOf('bench', 12, NOW - 24 * DAY),
      ...setsOf('bench', 1, NOW - 60 * DAY),
    ]);
    const tree = await mount();
    await act(async () => { pressWindow(tree, '4 weeks').props.onPress(); });

    expect(flattenText(tree.toJSON())).toContain('12 sets a week on average across 1 muscle');
    const chest = findMuscleRow(tree, 'Chest:');
    expect(chest.props.accessibilityLabel).toContain('Usual range for growth');
    expect(chest.props.accessibilityLabel).not.toContain('Above the usual range');
    // The row's spoken label names the average and the window total (D200-1).
    // The spoken label says the row's own words, then names the window and the total.
    expect(chest.props.accessibilityLabel).toContain('an average of 12 sets a week, over the last 4 weeks, 48 in total');
  });

  test('a young account divides by the weeks it actually has, and the note says so', async () => {
    atWednesday();
    // Ten days old: ceil(10 / 7) = 2 weeks counted, not 4.
    getCompletedWorkoutSets.mockResolvedValue(setsOf('bench', 20, NOW - 10 * DAY));
    const tree = await mount();
    await act(async () => { pressWindow(tree, '4 weeks').props.onPress(); });

    const text = flattenText(tree.toJSON());
    expect(text).toContain('10 sets a week on average across 1 muscle');
    // RE-ANCHORED 2026-10-02 (D214 addendum 9, census 0.15): "(your log covers 2 of them)" said it as a
    // log's coverage; the lead's words say what the person did. RE-PINNED (LOC-866, F-431): it is the one
    // note left under the chips, and says only what the summary cannot (the average covers fewer weeks).
    expect(text).toContain('The average covers the 2 of the last 4 weeks you logged in.');
    expect(text).not.toContain('your log covers');
  });
});

describe('D214: the window note never claims a log that is not there', () => {
  test('an empty account at 2 weeks gets the plain note, not "covers 0 of them"', async () => {
    const tree = await mount({ route: { params: { windowWeeks: 2 } } });
    const text = flattenText(tree.toJSON());
    expect(text).toContain('No sets logged in the last 2 weeks');
    expect(text).not.toContain('The average covers');
    expect(text).not.toContain('your log covers');
    expect(text).not.toContain('you logged in');
  });
});

describe('D214 (7.4 item 1): the route param opens the screen on a window', () => {
  // RE-PINNED (LOC-866, F-431): the window the screen opened on is read from the summary line and the
  // row figures, since the note under the chips is gone.
  const noteFor = async (windowWeeks) => flattenText((await mount({ route: { params: { windowWeeks } } })).toJSON());

  test('1, 2 and 4 are honoured', async () => {
    expect(await noteFor(1)).toContain('No sets logged so far this week');
    expect(await noteFor(2)).toContain('No sets logged in the last 2 weeks');
    expect(await noteFor(4)).toContain('No sets logged in the last 4 weeks');
  });

  test('an absent or invalid param reads as 1', async () => {
    for (const bad of [undefined, null, 3, 0, -1, 8, 'x', NaN]) {
      // eslint-disable-next-line no-await-in-loop
      expect(await noteFor(bad)).toContain('No sets logged so far this week');
    }
    expect(flattenText((await mount()).toJSON())).toContain('No sets logged so far this week');
  });
});

describe('D214 (7.4 item 2): the summary counts logged sets, never credits', () => {
  test('a set that credits two helper muscles counts once; warm-ups and explosive sets never count', async () => {
    atWednesday();
    getCompletedWorkoutSets.mockResolvedValue([
      ...setsOf('press', 4, MONDAY_9AM),
      ...setsOf('press', 2, MONDAY_9AM, { set_type: 'warmup' }),
      ...setsOf('kbswing', 3, MONDAY_9AM, { evidence_class: 'ballistic' }),
    ]);
    const tree = await mount();

    const text = flattenText(tree.toJSON());
    // Four logged rows across chest, triceps and front delts. The credits would
    // sum to eight (4 + 2 + 2), which is exactly what the summary must not print.
    expect(text).toContain('4 sets logged so far this week across 3 muscles');
    expect(text).not.toContain('8 sets');
  });

  test('"N sessions left" comes from the programme position, and is omitted with no plan', async () => {
    atWednesday();
    getCompletedWorkoutSets.mockResolvedValue(setsOf('bench', 3, MONDAY_9AM));
    resolveProgrammePosition.mockResolvedValue({
      sessions: [{ state: 'completed' }, { state: 'outstanding' }, { state: 'outstanding' }, { state: 'skipped_by_user' }],
    });
    let tree = await mount();
    expect(flattenText(tree.toJSON())).toContain('3 sets logged so far this week across 1 muscle · 2 workouts left');

    resolveProgrammePosition.mockResolvedValue({ sessions: [{ state: 'completed' }, { state: 'outstanding' }] });
    tree = await mount();
    expect(flattenText(tree.toJSON())).toContain('· 1 workout left');

    resolveProgrammePosition.mockResolvedValue({ sessions: [{ state: 'completed' }] });
    tree = await mount();
    expect(flattenText(tree.toJSON())).toContain('· no workouts left');

    resolveProgrammePosition.mockResolvedValue(null);
    tree = await mount();
    expect(flattenText(tree.toJSON())).not.toMatch(/sessions? left/);
  });

  test('with nothing logged since Monday, the workouts left are said to be the plan week\'s', async () => {
    atWednesday();
    getCompletedWorkoutSets.mockResolvedValue(setsOf('bench', 3, MONDAY_9AM - 4 * DAY));
    resolveProgrammePosition.mockResolvedValue({ sessions: [{ state: 'completed' }, { state: 'completed' }, { state: 'outstanding' }] });
    const tree = await mount();
    expect(flattenText(tree.toJSON())).toContain('No sets logged so far this week · 1 workout left in this plan week');
  });

  test('a number is never drawn apart from its noun (no-break spaces in the summary)', async () => {
    getCompletedWorkoutSets.mockResolvedValue(chestSets(3));
    const tree = await mount();
    expect(rawText(tree.toJSON())).toContain('3\u00a0sets logged so far this week across 1\u00a0muscle');
  });

  test('a muscle count is not said when a worked muscle has no row (the lowest band has no group)', async () => {
    getCompletedWorkoutSets.mockResolvedValue(chestSets(1));
    const tree = await mount();
    const text = flattenText(tree.toJSON());
    expect(text).toContain('1 set logged so far this week');
    expect(text).not.toContain('logged so far this week across');
  });

  test('a finished block says no workouts left: it has no plan week', async () => {
    getCompletedWorkoutSets.mockResolvedValue(chestSets(3));
    resolveProgrammePosition.mockResolvedValue({
      calendarWeekIndex: 6, plannedWeeks: 6, sessions: [{ state: 'outstanding' }],
    });
    getCurrentMesocycleWeek.mockResolvedValue({ awaitingDecision: true, weekIndex: 6, plannedWeeks: 6 });
    const tree = await mount();
    expect(flattenText(tree.toJSON())).not.toContain('left in this plan week');
  });

  test('an unreadable programme position never blocks the screen', async () => {
    getCompletedWorkoutSets.mockResolvedValue(chestSets(3));
    resolveProgrammePosition.mockRejectedValue(new Error('no block'));
    getCurrentMesocycleWeek.mockRejectedValue(new Error('no block'));
    const tree = await mount();
    expect(flattenText(tree.toJSON())).toContain('3 sets logged so far this week across 1 muscle');
  });

  test('the (i) carries the one sum a reader could trip on', () => {
    // RE-POINTED (LOC-1117 Q20, owner ruling): the glyph by the summary line is removed; the one glyph is by the
    // legend (BodyDiagramHeatmap). The summary still counts logged sets only.
    expect(VOLUME_HEATMAP_SOURCE).not.toContain('SUMMARY_TOOLTIP');
    expect(VOLUME_HEATMAP_SOURCE).not.toContain('<InfoTooltip');
  });

  test('at 2 and 4 weeks the summary is a weekly average of logged sets', async () => {
    atWednesday();
    getCompletedWorkoutSets.mockResolvedValue([
      ...setsOf('press', 24, NOW - 3 * DAY),
      ...setsOf('bench', 1, NOW - 60 * DAY),
    ]);
    const tree = await mount();
    await act(async () => { pressWindow(tree, '2 weeks').props.onPress(); });
    // 24 logged rows over 2 weeks: 12 a week, across the three muscles the press credits.
    expect(flattenText(tree.toJSON())).toContain('12 sets a week on average across 3 muscles');
  });
});

describe('D214 (7.4 item 5): the rows are grouped with counts, in a fixed order', () => {
  // RE-ANCHORED D214 (lane 5 review S2): the plan is the authority on the order
  // (7.4 item 5: "Under the range . 9, Just enough . 1, In range . 5 ...", the
  // strip's count first) and adds the last group "No sets" for a muscle outside
  // the plan's population with no sets. The old order ran Too much first.
  // RE-PINNED under D219 lane A5 (design 5.3, register D219): the groups are the one
  // judgement's (volumeJudgement.js), from Too few to hold size up to Beyond the
  // studied range, then No sets. "Too much" and "Near the limit" are retired.
  test('the lowest listed band up to the top of the studied range, then No sets, each with its count; empty groups omitted', async () => {
    atWednesday();
    // The plan programmes quads and hamstrings (no sets yet this week) as well
    // as the four muscles trained below.
    planProgrammes('chest', 'back', 'biceps', 'triceps', 'quads', 'hamstrings');
    getCompletedWorkoutSets.mockResolvedValue([
      ...setsOf('bench', 25, MONDAY_9AM), // chest 25: above the normal growth range, not a focus
      ...setsOf('row', 35, MONDAY_9AM), // back 35: the top of the studied range (30 to 42)
      ...setsOf('curl', 10, MONDAY_9AM), // biceps 10: the normal growth range (10 to 20)
      ...setsOf('pushdown', 7, MONDAY_9AM), // triceps 7: between maintenance and growth (6 to 10)
    ]);
    const tree = await mount();

    expect(groupHeaders(tree)).toEqual([
      // quads and hamstrings (planned, no sets) have no group of their own: they sit under No sets
      'Holds your size, some growth, 1 muscle',
      'Usual range for growth, 1 muscle',
      'Above the usual range, 1 muscle',
      'Close to the upper limit, 1 muscle',
      'No sets, 13 muscles', // the rest, and the planned muscles with no sets yet
    ]);
    expect(findMuscleRow(tree, 'Chest:').props.accessibilityLabel).toContain('Above the usual range');
    expect(findMuscleRow(tree, 'Back:').props.accessibilityLabel).toContain('Close to the upper limit');
    expect(flattenText(tree.toJSON())).not.toMatch(/Too much|Near the limit/);
  });

  // The founder's case (register D219): "As I did 27 sets of biceps which is upper
  // tier but it shows I have overtrained or something". With biceps a focus in the
  // active plan's facts, 27 weekly sets read as the focus range, with the reason on a
  // tap; the same number on a muscle the plan did not raise is described as focus-level
  // volume. Neither reads "Too much", and no warning or error colour is drawn.
  test('27 biceps sets read as the Focus range when the plan raised biceps, with the reason on a tap', async () => {
    atWednesday();
    getPlanRoles.mockResolvedValue({ biceps: 'focus' });
    getCompletedWorkoutSets.mockResolvedValue(setsOf('curl', 27, MONDAY_9AM));
    const tree = await mount();

    expect(groupHeaders(tree)).toEqual(['Higher range for a focus, 1 muscle', 'No sets, 16 muscles']);
    const biceps = findMuscleRow(tree, 'Biceps:');
    expect(biceps.props.accessibilityLabel).toContain('27 sets so far this week, Higher range for a focus');
    expect(flattenText(tree.toJSON())).not.toMatch(/Too much|Near the limit|overtrain/i);
    await act(async () => { findMuscleRow(tree, 'Biceps:').props.onPress(); });
    const text = flattenText(tree.toJSON());
    expect(text).toContain('Biceps are your focus this block. 27 sets a week is the higher range for a focus (20 to 30).');
    expect(text).toContain('Sets above the usual range add a little more growth.');
    // The figure and the bar paint the tone of the growth range, never error or warning.
    expect(lastFigureInput().volumeByMuscle.biceps).toMatchObject({ workingSets: 27, status: 'focus_range', color: colors.marker });
    const bar = tree.root.findAll((n) => typeof n.type === 'function' && n.props.value === 27 && n.props.rangeStart !== undefined)[0];
    expect(bar.props).toMatchObject({ rangeStart: 2, rangeEnd: 42, bandStart: 20, bandEnd: 30, max: 42 });
    expect(bar.props.fillColor).toBeUndefined(); // 2026-12-19 re-pin (W-013): the bar is neutral; the colour is the row's dot
  });

  test('the same 27 sets on a muscle the plan did not raise read as Above the usual range, described and not blamed', async () => {
    atWednesday();
    getCompletedWorkoutSets.mockResolvedValue(setsOf('curl', 27, MONDAY_9AM));
    const tree = await mount();
    expect(groupHeaders(tree)).toEqual(['Above the usual range, 1 muscle', 'No sets, 16 muscles']);
    await act(async () => { findMuscleRow(tree, 'Biceps:').props.onPress(); });
    expect(flattenText(tree.toJSON())).toContain('This is the range a focus muscle gets, but this one is not a focus in your plan.');
    expect(flattenText(tree.toJSON())).not.toMatch(/Too much|Near the limit|overtrain/i);
  });

  test('a group with no rows is omitted', async () => {
    atWednesday();
    getCompletedWorkoutSets.mockResolvedValue(setsOf('curl', 10, MONDAY_9AM));
    const tree = await mount();
    // No plan: the sixteen muscles with no sets are outside the verdict population.
    expect(groupHeaders(tree)).toEqual(['Usual range for growth, 1 muscle', 'No sets, 16 muscles']);
  });

  // RE-PINNED under D219 lane A5: the sentence no longer carries the landmark
  // range, and the band is the one judgement's (below maintenance is under 2).
  test('the rounded number is the one judged (1.5 reads 2, Holds your size, not Too few to hold size)', async () => {
    atWednesday();
    // 3 chest sets over the last two weeks: an average of 1.5, which reads 2.
    getCompletedWorkoutSets.mockResolvedValue([
      ...setsOf('bench', 3, NOW - 3 * DAY),
      ...setsOf('bench', 1, NOW - 60 * DAY),
    ]);
    const tree = await mount();
    await act(async () => { pressWindow(tree, '2 weeks').props.onPress(); });

    expect(flattenText(tree.toJSON())).toContain('2 sets a week on average across 1 muscle');
    const chest = findMuscleRow(tree, 'Chest:');
    expect(chest.props.accessibilityLabel).toContain('Holds your size');
    expect(chest.props.accessibilityLabel).not.toContain('Too few to hold size');
    // The figure takes the same rounded number and the same group.
    expect(lastFigureInput().volumeByMuscle.chest).toMatchObject({ workingSets: 2, status: 'maintenance' });
  });

  test('no row prints a landmark range ("range 6 to 22", "up to 14"), at every window; the bar reads the studied range', async () => {
    atWednesday();
    // Twelve presses credit front delts half a set each: six sets.
    getCompletedWorkoutSets.mockResolvedValue(setsOf('press', 12, MONDAY_9AM));
    const tree = await mount();

    expect(flattenText(tree.toJSON())).toContain('6 sets');
    expect(flattenText(tree.toJSON())).not.toMatch(/range \d+ to \d+|up to \d+|\b0 to 14\b/);
    expect(findMuscleRow(tree, 'Front delts:').props.accessibilityLabel).toContain('6 sets so far this week');
    const bar = tree.root.findAll(
      (n) => typeof n.type === 'function' && n.props.value === 6 && n.props.rangeEnd === 42,
    )[0];
    expect(bar.props).toMatchObject({ rangeStart: 2, rangeEnd: 42, bandStart: 10, bandEnd: 20, max: 42 });

    await act(async () => { pressWindow(tree, '2 weeks').props.onPress(); });
    expect(flattenText(tree.toJSON())).toContain('6 sets a week');
    expect(flattenText(tree.toJSON())).not.toMatch(/range \d+ to \d+|up to \d+/);
  });

  test('every group header reads its label, a middle dot and its count in one line ("Usual range for growth · 1")', async () => {
    atWednesday();
    getCompletedWorkoutSets.mockResolvedValue([
      ...setsOf('bench', 25, MONDAY_9AM), // chest: Above the usual range
      ...setsOf('curl', 10, MONDAY_9AM), // biceps: Usual range for growth
    ]);
    const tree = await mount();
    const headers = tree.root.findAll(
      (n) => typeof n.type === 'string'
        && n.props.accessibilityRole === 'header'
        && /, \d+ muscles?$/.test(n.props.accessibilityLabel || ''),
    );
    // RE-ANCHORED D214 (lane 5 review S2): the plan's order, and "No sets" for the unplanned untrained.
    // RE-PINNED (LOC-866, F-431): the header is the legend's word, then the band word, with the count as
    // its own piece ("Growing: usual range for growth" and "1 muscle"); the spoken header is unchanged.
    expect(headers.map(h => flattenText(h))).toEqual([
      'Growing: usual range for growth1 muscle', 'Growing: above the usual range1 muscle', 'No sets15 muscles',
    ]);
  });

  // RE-PINNED under D219 lane A5: the bar draws the studied range (2 to 42 sets) with
  // the zone the plan aims at marked inside it (10 to 20; 20 to 30 for a focus muscle).
  test('the bar draws the studied range 2 to 42 with the normal growth range marked (the track runs to 42, or to the value past it)', async () => {
    atWednesday();
    getCompletedWorkoutSets.mockResolvedValue([...setsOf('bench', 5, MONDAY_9AM), ...setsOf('curl', 50, MONDAY_9AM)]);
    const tree = await mount();
    const bars = tree.root.findAll((n) => typeof n.type === 'function' && n.props.rangeStart !== undefined && n.props.rangeEnd !== undefined);
    const byValue = (value) => bars.find(b => b.props.value === value);
    expect(byValue(5).props).toMatchObject({ value: 5, max: 42, rangeStart: 2, rangeEnd: 42, bandStart: 10, bandEnd: 20 });
    // Biceps: 50 sets is past the 42 studied, so the track runs to the value.
    expect(byValue(50).props).toMatchObject({ value: 50, max: 50, rangeStart: 2, rangeEnd: 42, bandStart: 10, bandEnd: 20 });
  });

  test('the bar fill carries the tone colour, never the error token, and no row prints an instruction', async () => {
    atWednesday();
    getCompletedWorkoutSets.mockResolvedValue(setsOf('bench', 25, MONDAY_9AM));
    const tree = await mount();
    const text = flattenText(tree.toJSON());
    // D204 addendum 3: a surface describes. The gap to the range is visible from the figures.
    expect(text).not.toMatch(/more to reach|\bmore sets\b|\badd\b|consider|you should|try to/i);
    const bar = tree.root.findAll((n) => typeof n.type === 'function' && n.props.value === 25 && n.props.rangeStart !== undefined)[0];
    // 2026-12-19 re-pin (W-013): the bar is neutral ink; the tone colour is the small dot beside the muscle name.
    expect(bar.props.fillColor).toBeUndefined();
    const dots = tree.root.findAll((n) => n.type === 'View' && [].concat(n.props.style).flat(Infinity).some((x) => x && [colors.marker, colors.textPrimary, colors.textSecondary, colors.textMuted].includes(x.backgroundColor)));
    expect(dots.length).toBeGreaterThan(0);
  });

  test('a row\'s tap opens the band\'s explanation, in the one judgement\'s words (never a caption on every row)', async () => {
    atWednesday();
    getCompletedWorkoutSets.mockResolvedValue(setsOf('bench', 5, MONDAY_9AM));
    const tree = await mount();

    expect(flattenText(tree.toJSON())).not.toContain('Enough to hold the size you have.');
    await act(async () => { findMuscleRow(tree, 'Chest:').props.onPress(); });
    expect(flattenText(tree.toJSON())).toContain('Enough to hold the size you have.');
    expect(flattenText(tree.toJSON())).not.toContain('Source:');
    // One open at a time: tapping again closes it.
    await act(async () => { findMuscleRow(tree, 'Chest:').props.onPress(); });
    expect(flattenText(tree.toJSON())).not.toContain('Enough to hold the size you have.');
  });

  test('the landmark sources are gone from the rows: no "Source:" line, no source words in the screen', () => {
    for (const words of [
      "plan: 'your plan'",
      "research: 'research starting point'",
      "adapted: 'adjusted from your logged training'",
      "profile: 'matched to your profile'",
      "manual: 'your own targets'",
    ]) expect(VOLUME_HEATMAP_SOURCE).not.toContain(words);
    expect(VOLUME_HEATMAP_SOURCE).not.toContain('SOURCE_WORDS');
  });

  test('one fixed line under the list says where the bands come from, whoever once set their own targets', async () => {
    // RE-ANCHORED 2026-10-11 (founder: "No 'ai talk'"): no "studies" line.
    // RE-POINTED (LOC-1117 Q21, owner ruling: one line under the list): the focus sentence is the end of the one line.
    const note = 'a focus muscle is read against the higher range.';
    let tree = await mount();
    expect(flattenText(tree.toJSON())).toContain(note);
    expect(flattenText(tree.toJSON())).not.toContain('use your own targets');

    // RE-PINNED 2026-10-05 (D219, founder answer "Remove the editor"): a person who once saved their own
    // targets has the blob in storage still; the screen never reads it, so the line is the same for them.
    AsyncStorage.getItem.mockImplementation((k) => Promise.resolve(k === '@volyume_landmarks_u1'
      ? JSON.stringify({ chest: { mev: 7, mav: 14, mrv: 22, explicit: true }, back: { mev: 11, mav: 16, mrv: 25 } }) : null));
    tree = await mount();
    expect(flattenText(tree.toJSON())).toContain(note);
    expect(flattenText(tree.toJSON())).not.toMatch(/use your own targets|uses your own targets/);
    expect(AsyncStorage.getItem.mock.calls.map(([k]) => k)).not.toContain('@volyume_landmarks_u1');
  });

  // LOC-867 (F-401): the screen judges against the general weekly ranges and the plan generator keeps its own
  // per-muscle ceilings on purpose (planEngine.js GENERATOR_LANDMARK_OVERRIDES), so one plain line says they can differ.
  test('one plain line says the plan keeps its own ceiling, which can differ from the ranges shown (F-401)', async () => {
    const line = 'The ranges above are the general weekly ranges. Your plan keeps to its own ceiling for each muscle, and a focus muscle is read against the higher range.';
    const tree = await mount();
    const text = flattenText(tree.toJSON());
    expect(text).toContain(line);
    // it describes and never tells anyone what to do (D204), and says nothing about a limit being exceeded
    expect(line).not.toMatch(/\b(should|must|add|reduce|cut|too much|limit)\b/i);
    // the generator's ceilings really are separate, deliberate figures (the line is true because of this table)
    const { SPEC_LANDMARKS } = require('../../lib/planEngine');
    const { VOLUME_LANDMARKS } = require('../../lib/algorithms');
    expect(SPEC_LANDMARKS.glutes.MRV).not.toBe(VOLUME_LANDMARKS.glutes.mrv);
  });

  test('a tap on a region selects it on the figure and scrolls to its row', async () => {
    getCompletedWorkoutSets.mockResolvedValue(chestSets(5));
    await mount();
    const figure = lastFigureInput();
    expect(typeof figure.onMuscleTap).toBe('function');
    await act(async () => { figure.onMuscleTap('chest'); });
    expect(lastFigureInput().selectedMuscle).toBe('chest');
  });
});

// RE-PINNED under D219 lane A5: "the Under group" is the Too few to hold size group of the
// one judgement (the population rule is unchanged: the plan plus what was logged).
describe('D214 lane 5 review S2 (plan 7.4 item 5 and 7.1 item 2): the Too few to hold size group is the plan\'s population, and the rest with no sets is "No sets"', () => {
  const VERDICT_WORDS = /Too few to hold size|Holds your size|Holds your size, some growth|Usual range for growth|Higher range for a focus|Above the usual range|Close to the upper limit|More than needed/;

  test('a plan-programmed muscle with no sets and an unprogrammed one with no sets both list under No sets', async () => {
    atWednesday();
    planProgrammes('chest', 'quads');
    getCompletedWorkoutSets.mockResolvedValue(setsOf('bench', 10, MONDAY_9AM)); // chest 10: Usual range for growth
    const tree = await mount();

    expect(groupHeaders(tree)).toEqual(['Usual range for growth, 1 muscle', 'No sets, 16 muscles']);
    expect(findMuscleRow(tree, 'Quads:').props.accessibilityLabel).not.toMatch(/too few|hold/i); // planned, no sets: a No sets row, no verdict
    // The No sets row prints its figure and no verdict word, aloud or on screen.
    const forearms = findMuscleRow(tree, 'Forearms:').props.accessibilityLabel;
    expect(forearms).toContain('0 sets so far this week');
    expect(forearms).not.toMatch(VERDICT_WORDS);
    expect(forearms).not.toMatch(/source:/);
  });

  test('the plan layer is read once per load, for the signed-in person with their profile', async () => {
    atWednesday();
    planProgrammes('chest');
    getCompletedWorkoutSets.mockResolvedValue(setsOf('bench', 10, MONDAY_9AM));
    await mount();
    expect(getPlanLandmarks).toHaveBeenCalledTimes(1);
    expect(getPlanLandmarks).toHaveBeenCalledWith('u1', { userProfile: store.userProfile });
  });

  test('without a plan a muscle with no sets is No sets, and a trained muscle below maintenance is still Too few to hold size', async () => {
    atWednesday();
    getCompletedWorkoutSets.mockResolvedValue(setsOf('bench', 1, MONDAY_9AM)); // chest 1 < 2
    const tree = await mount();

    expect(groupHeaders(tree)).toEqual(['No sets, 16 muscles']);
    expect(findMuscleRow(tree, 'Chest:')).toBeUndefined();
    expect(findMuscleRow(tree, 'Quads:').props.accessibilityLabel).not.toMatch(VERDICT_WORDS);
  });

  test('a trained muscle the plan does not programme is still judged: the population is the plan plus what was logged', async () => {
    atWednesday();
    planProgrammes('quads');
    getCompletedWorkoutSets.mockResolvedValue(setsOf('bench', 1, MONDAY_9AM)); // chest is off the plan
    const tree = await mount();

    expect(groupHeaders(tree)).toEqual(['No sets, 16 muscles']);
    expect(findMuscleRow(tree, 'Chest:')).toBeUndefined();
  });

  test('the plan-trained set comes from the plan layer alone: a stored custom target of the person\'s changes no group, and the merged table is never read', async () => {
    atWednesday();
    planProgrammes('chest', 'quads');
    // RE-PINNED 2026-10-05 (D219, founder answer "Remove the editor"): a custom band on quads used to make
    // the MERGED source say 'manual', which is why the set is read from the plan layer. The layer is retired
    // and the screen reads neither the stored blob nor the merged table, so the groups are the plan's alone.
    AsyncStorage.getItem.mockImplementation((k) => Promise.resolve(k === '@volyume_landmarks_u1'
      ? JSON.stringify({ quads: { mev: 9, mav: 14, mrv: 20, explicit: true } }) : null));
    getCompletedWorkoutSets.mockResolvedValue(setsOf('bench', 10, MONDAY_9AM));
    const tree = await mount();
    expect(getEffectiveLandmarks).not.toHaveBeenCalled();
    expect(AsyncStorage.getItem.mock.calls.map(([k]) => k)).not.toContain('@volyume_landmarks_u1');

    expect(groupHeaders(tree)).toEqual(['Usual range for growth, 1 muscle', 'No sets, 16 muscles']);
    expect(findMuscleRow(tree, 'Quads:').props.accessibilityLabel).not.toMatch(/too few|hold/i); // planned, no sets: a No sets row, no verdict
    expect(findMuscleRow(tree, 'Chest:').props.accessibilityLabel).not.toContain('source:'); // D219: the landmark source is not a row's business any more
  });

  test('the figure draws a muscle with no sets hollow whichever group its row sits in', async () => {
    atWednesday();
    planProgrammes('quads');
    getCompletedWorkoutSets.mockResolvedValue(setsOf('curl', 10, MONDAY_9AM));
    await mount();
    const { volumeByMuscle } = lastFigureInput();
    expect(volumeByMuscle.quads).not.toHaveProperty('color'); // planned, no sets: an Under row, "No sets" on the figure
    expect(volumeByMuscle.forearms).not.toHaveProperty('color'); // unplanned, no sets: a No sets row
    expect(volumeByMuscle.biceps.color).toBe(colors.marker);
  });

  test('the "No sets" group dot is the legend\'s own hollow swatch: a border and no fill', async () => {
    // RE-ANCHORED 2026-10-02 (D214 addendum 9, census 6.4): day zero is the flat unjudged list now and
    // carries no group header, so the "No sets" group is read from a window that HAS a set.
    getCompletedWorkoutSets.mockResolvedValue(chestSets(3));
    const tree = await mount();
    const header = tree.root.findAll(
      (n) => typeof n.type === 'string' && n.props.accessibilityRole === 'header'
        && /^No sets, \d+ muscles?$/.test(n.props.accessibilityLabel || ''),
    )[0];
    const dot = header.findAll(
      (n) => typeof n.type === 'string' && n.props.style && flatStyle(n.props.style).borderWidth > 0,
    )[0];
    const style = flatStyle(dot.props.style);
    expect(style.backgroundColor).toBeUndefined();
    expect(style.borderColor).toBe(colors.border);
  });

  test('a failed plan read is logged and the screen groups as it does with no plan', async () => {
    atWednesday();
    getPlanLandmarks.mockRejectedValue(new Error('plan read failed'));
    getCompletedWorkoutSets.mockResolvedValue(setsOf('bench', 10, MONDAY_9AM));
    const tree = await mount();

    expect(logError).toHaveBeenCalledWith('VolumeHeatmapScreen.readPlanTrained', expect.any(Error), { userId: 'u1' });
    expect(groupHeaders(tree)).toEqual(['Usual range for growth, 1 muscle', 'No sets, 16 muscles']);
  });

  test('the plan-trained set comes from the plan layer through the one shared reader (source guard)', () => {
    expect(VOLUME_HEATMAP_SOURCE).toContain('planTrainedMuscles(await getPlanLandmarks(userId, { userProfile }))');
    expect(VOLUME_HEATMAP_SOURCE).not.toMatch(/resolvedSource\??\.?\[[^\]]*\]\s*===\s*'plan'/);
  });
});

// RE-PINNED 2026-10-05 (D219, founder answer "Remove the editor"): D214 lane 5 review N3 pinned that a failed
// read of the bands in force (the table the editor seeded from) was logged and never silent. The screen
// reads no landmark table any more, so there is no such read to fail, and a failing resolver is not the
// screen's business: the rows judge by the one role-aware band function (volumeJudgement.js) regardless.
describe('D219: the screen reads no landmark table, so a failing resolver cannot touch it', () => {
  test('the resolver is never called, and a rejecting one changes nothing on screen or in the log', async () => {
    atWednesday();
    getEffectiveLandmarks.mockRejectedValue(new Error('resolve failed'));
    getCompletedWorkoutSets.mockResolvedValue(setsOf('bench', 5, MONDAY_9AM));
    const tree = await mount();

    expect(getEffectiveLandmarks).not.toHaveBeenCalled();
    expect(logError).not.toHaveBeenCalledWith('VolumeHeatmapScreen.resolveLandmarks', expect.anything(), expect.anything());
    expect(flattenText(tree.toJSON())).toContain('5 sets logged so far this week');
    expect(findMuscleRow(tree, 'Chest:').props.accessibilityLabel).toContain('Holds your size');
  });

  test('no resolve step is left in the screen source (the post-save and post-reset re-reads went with the editor)', () => {
    expect(VOLUME_HEATMAP_SOURCE).not.toMatch(/resolveLandmarksNow|VolumeHeatmapScreen\.resolveLandmarks/);
  });
});

describe('D214 (7.4 item 5, VH-18 and VH-11): the recency read counts secondary credit and untyped sets, in ink', () => {
  test('a muscle only ever a helper reads "Trained N days ago", from an untyped set too', async () => {
    atWednesday();
    getCompletedWorkoutSets.mockResolvedValue([
      ...setsOf('press', 1, NOW - 3 * DAY, { set_type: null }), // untyped, credits triceps at 0.5
    ]);
    const tree = await mount();
    const triceps = findMuscleRow(tree, 'Triceps:');
    expect(triceps.props.accessibilityLabel).toContain('Trained 3 days ago');
  });

  test('the recency is textMuted with no status colour, even within a day', async () => {
    atWednesday();
    getCompletedWorkoutSets.mockResolvedValue(setsOf('bench', 3, NOW - 60 * 1000));
    const tree = await mount();
    // RE-ANCHORED 2026-10-02 (D214 addendum 9, census 0.18, trainingRecency.js): "Trained in the last 24 hours".
    const chip = tree.root.findAll((n) => n.type === 'Text' && flattenText(n.props.children) === 'Trained in the last 24 hours')[0];
    expect(flatStyle(chip.props.style).color).toBe(colors.textMuted);
    expect(flatStyle(chip.props.style).color).not.toBe(colors.warning);
  });

  test('a warm-up or explosive row never makes a muscle "trained"', async () => {
    atWednesday();
    getCompletedWorkoutSets.mockResolvedValue([
      ...setsOf('bench', 3, NOW - 2 * DAY, { set_type: 'warmup' }),
      ...setsOf('kbswing', 3, NOW - 2 * DAY, { evidence_class: 'ballistic' }),
    ]);
    const tree = await mount();
    expect(findMuscleRow(tree, 'Chest:').props.accessibilityLabel).not.toMatch(/Trained/);
    expect(findMuscleRow(tree, 'Hamstrings:').props.accessibilityLabel).not.toMatch(/Trained/);
  });
});

describe('AX-04 (launch accessibility audit): the muscle rows are the accessible + operable path', () => {
  // The figure above the rows is a single summary image for assistive tech
  // (BodyDiagramHeatmap.js, own AX-04 tests); these rows carry the real path:
  // one focusable node per muscle (never duplicated per left or right side),
  // each with a combined label, at a 44dp target. RE-ANCHORED D214: a row is a
  // button now (its tap opens the source line), so the role and the label's
  // wording change; the one-node-per-muscle contract and the target size stand.
  test('each muscle row is one accessibilityRole="button" node with a combined spoken label, >=44dp tall', async () => {
    atWednesday();
    getCompletedWorkoutSets.mockResolvedValue(setsOf('bench', 11, MONDAY_9AM));
    const tree = await mount();

    const rows = tree.root.findAll(
      (n) => n.props.accessibilityRole === 'button'
        && typeof n.props.accessibilityLabel === 'string'
        && / sets? so far this week/.test(n.props.accessibilityLabel)
        && typeof n.type === 'string',
    );
    expect(rows.length).toBe(Object.keys(VOLUME_LANDMARKS).length);
    const labels = rows.map((r) => r.props.accessibilityLabel);
    expect(new Set(labels).size).toBe(labels.length);

    const chestRow = rows.find((r) => r.props.accessibilityLabel.startsWith('Chest:'));
    expect(chestRow.props.accessibilityLabel)
      .toBe('Chest: 11 sets so far this week, Usual range for growth, Trained 2 days ago');
    expect(StyleSheet.flatten(chestRow.props.style).minHeight).toBeGreaterThanOrEqual(44);
  });

  test('the row is hidden from nothing and nests nothing accessible', async () => {
    atWednesday();
    getCompletedWorkoutSets.mockResolvedValue(setsOf('bench', 11, NOW - 60 * 1000));
    const tree = await mount();
    const chestRow = tree.root.findAll(
      (n) => n.props.accessibilityRole === 'button' && typeof n.type === 'string'
        && (n.props.accessibilityLabel || '').startsWith('Chest:'),
    )[0];
    expect(chestRow.props.accessibilityLabel).toContain('Trained in the last 24 hours');
    expect(chestRow.props.accessibilityLabel).not.toMatch(/Fresh|Recovering|Ready/);
    expect(chestRow.findAll((n) => n.props.accessibilityRole === 'image').length).toBe(0);
  });

  test('a future or malformed last-trained timestamp reads as unknown, never a guessed verdict', async () => {
    atWednesday();
    getCompletedWorkoutSets.mockResolvedValue(setsOf('bench', 3, NOW + 3 * DAY));
    const tree = await mount();
    expect(findMuscleRow(tree, 'Chest:').props.accessibilityLabel).not.toMatch(/Trained|Not logged/);
  });
});

describe('D214 (7.4 items 2 and 3, PR-14 and VH-10): a recovery week is framed, not judged', () => {
  async function recoveryWeekTree() {
    atWednesday();
    getCurrentMesocycleWeek.mockResolvedValue({ isDeload: true, weekIndex: 5, plannedWeeks: 5 });
    getCompletedWorkoutSets.mockResolvedValue([...setsOf('bench', 3, MONDAY_9AM), ...setsOf('curl', 2, MONDAY_9AM)]);
    return mount();
  }

  test('says it is a recovery week, and prints no band word on the rows', async () => {
    const tree = await recoveryWeekTree();
    const text = flattenText(tree.toJSON());
    expect(text).toContain('Recovery week: sets are planned lower this week');
    for (const word of ['Too few to hold size', 'Holds your size', 'Usual range for growth', 'Above the usual range', 'More than needed']) {
      expect(text).not.toContain(word);
    }
    expect(groupHeaders(tree)).toEqual([]);
    // The rows still print their figures.
    expect(text).toContain('Chest');
    expect(text).toContain('3 sets');
    // RE-ANCHORED 2026-10-02 (D214 addendum 9, census 0.16): the neutral figure's note says it in plain words.
    expect(text).toContain('No muscle is judged this week. Every muscle you trained is shown in one colour on the figure.');
    expect(text).not.toMatch(/share one shade|its legend says only/);
    // A recovery week already says nothing is judged, so the unjudged line is not said twice.
    expect(text).not.toContain('Nothing is judged until a set is logged.');
    expect(findMuscleRow(tree, 'Chest:').props.accessibilityLabel).not.toMatch(/Too few to hold size|Holds your size|Holds your size, some growth|Usual range for growth|Higher range for a focus|Above the usual range|Close to the upper limit|More than needed/);
  });

  // D214 addendum 2 (lane 5 landing): the recovery week is the programme
  // position's GATED state (programmePosition.js), the reading the plan-week
  // card and the Progress strip make, so the three surfaces cannot disagree;
  // the calendar row is only the fallback when the position cannot be read.
  test('the gated programme position decides: the planned recovery week frames the screen even when the calendar row does not', async () => {
    atWednesday();
    getCurrentMesocycleWeek.mockResolvedValue({ isDeload: false, weekIndex: 5, plannedWeeks: 5 });
    resolveProgrammePosition.mockResolvedValue({
      sessions: [{ state: 'outstanding' }],
      recoveryState: { state: 'planned_block_recovery', because: 'block_recovery_week' },
    });
    getCompletedWorkoutSets.mockResolvedValue(setsOf('bench', 3, MONDAY_9AM));
    const tree = await mount();
    expect(flattenText(tree.toJSON())).toContain('Recovery week: sets are planned lower this week');
    expect(groupHeaders(tree)).toEqual([]);
  });

  test('a recovery week the position holds back behind an outstanding accumulation session is judged as an ordinary week', async () => {
    atWednesday();
    getCurrentMesocycleWeek.mockResolvedValue({ isDeload: true, weekIndex: 5, plannedWeeks: 5 });
    resolveProgrammePosition.mockResolvedValue({
      sessions: [{ state: 'outstanding' }],
      recoveryState: { state: 'normal_accumulation', because: 'accumulation_work_outstanding' },
    });
    getCompletedWorkoutSets.mockResolvedValue(setsOf('bench', 3, MONDAY_9AM));
    const tree = await mount();
    expect(flattenText(tree.toJSON())).not.toContain('Recovery week');
    expect(groupHeaders(tree).length).toBeGreaterThan(0);
  });

  // Lane 5 review S1: the screen reads the planned-recovery state exactly as the
  // plan-week card does (progress/planWeek.js), because recoveryState.js's own
  // rule is that an adaptive recovery adjustment is never called a recovery week
  // (the calendar row's is_deload flag is true on both kinds of lighter week).
  test('an adaptive recovery adjustment is not a recovery week: no framing line and the band groups stay, though the calendar row is flagged', async () => {
    atWednesday();
    getCurrentMesocycleWeek.mockResolvedValue({ isDeload: true, weekIndex: 3, plannedWeeks: 5 });
    resolveProgrammePosition.mockResolvedValue({
      sessions: [{ state: 'outstanding' }],
      recoveryState: { state: 'adaptive_recovery_adjustment', because: 'recovery_evidence' },
    });
    getCompletedWorkoutSets.mockResolvedValue(setsOf('bench', 3, MONDAY_9AM));
    const tree = await mount();

    expect(flattenText(tree.toJSON())).not.toContain('Recovery week');
    expect(groupHeaders(tree)).toEqual(['Holds your size, 1 muscle', 'No sets, 16 muscles']);
    expect(findMuscleRow(tree, 'Chest:').props.accessibilityLabel).toContain('Holds your size');
    expect(lastFigureInput().neutralVolume).toBe(false);
    // The position was readable, so the calendar row is not consulted at all.
    expect(getCurrentMesocycleWeek).not.toHaveBeenCalled();
  });

  test('the screen reads the planned-recovery state itself, never isLighterTrainingState (source guard)', () => {
    expect(VOLUME_HEATMAP_SOURCE).toContain('position.recoveryState?.state === RECOVERY_STATE.PLANNED_BLOCK_RECOVERY');
    expect(VOLUME_HEATMAP_SOURCE).toMatch(/import \{ RECOVERY_STATE \} from '\.\.\/lib\/recoveryState';/);
    expect(VOLUME_HEATMAP_SOURCE).not.toMatch(/import \{[^}]*isLighterTrainingState[^}]*\} from/);
  });

  test('the figure is told to draw no verdict in a recovery week, and a verdict otherwise', async () => {
    const tree = await recoveryWeekTree();
    expect(tree).toBeTruthy();
    const last = BodyDiagramHeatmap.mock.calls[BodyDiagramHeatmap.mock.calls.length - 1][0];
    expect(last.neutralVolume).toBe(true);
    BodyDiagramHeatmap.mockClear();
    atWednesday();
    getCurrentMesocycleWeek.mockResolvedValue(null);
    getCompletedWorkoutSets.mockResolvedValue(setsOf('bench', 3, MONDAY_9AM));
    await mount();
    const ordinary = BodyDiagramHeatmap.mock.calls[BodyDiagramHeatmap.mock.calls.length - 1][0];
    expect(ordinary.neutralVolume).toBe(false);
  });

  test('a finished block awaiting its decision is no live recovery week', async () => {
    atWednesday();
    getCurrentMesocycleWeek.mockResolvedValue({ isDeload: true, awaitingDecision: true, weekIndex: 5, plannedWeeks: 5 });
    getCompletedWorkoutSets.mockResolvedValue(setsOf('bench', 3, MONDAY_9AM));
    const tree = await mount();
    const text = flattenText(tree.toJSON());
    expect(text).not.toContain('Recovery week');
    expect(groupHeaders(tree).length).toBeGreaterThan(0); // judged as an ordinary week
  });

  test('the figure takes one neutral shade for every trained muscle and nothing for the rest', async () => {
    await recoveryWeekTree();
    const { volumeByMuscle } = lastFigureInput();
    expect(volumeByMuscle.chest.color).toBe(colors.surface3);
    expect(volumeByMuscle.biceps.color).toBe(colors.surface3);
    expect(volumeByMuscle.back).not.toHaveProperty('color'); // no sets: drawn as "No sets"
  });

  test('an ordinary week judges, and a muscle with no sets carries no colour on the figure', async () => {
    atWednesday();
    getCompletedWorkoutSets.mockResolvedValue(setsOf('curl', 10, MONDAY_9AM));
    await mount();
    const { volumeByMuscle } = lastFigureInput();
    expect(volumeByMuscle.biceps.color).toBe(colors.marker); // In range
    expect(volumeByMuscle.chest).not.toHaveProperty('color'); // zero sets: "No sets", not "Under the range"
  });
});

describe('D214 (7.4 item 4): the one legend', () => {
  test('the screen carries no legend of its own, and no band word of the old legend', async () => {
    expect(VOLUME_HEATMAP_SOURCE).not.toMatch(/LegendItem|LegendRow|legendRow/);
    for (const old of ['Below target', 'Good range', 'Getting close', 'No data']) {
      expect(VOLUME_HEATMAP_SOURCE).not.toContain(old);
    }
    const tree = await mount();
    const text = flattenText(tree.toJSON());
    for (const old of ['Below target', 'Good range', 'Getting close']) expect(text).not.toContain(old);
  });

  // RE-PINNED under D219 lane A5: the legend names the four tones of the one judgement
  // (read from volumeBandLabels.js) and "No sets"; the five engine words are retired.
  test('the figure\'s own legend names all five colours the screen can draw', () => {
    const { VOLUME_TONE_LABELS } = require('../../lib/volumeBandLabels');
    expect(Object.values(VOLUME_TONE_LABELS)).toEqual([
      'Low', 'Steady', 'Growing', 'Very high',
    ]);
    for (const tone of ['BELOW', 'BUILDING', 'GROWTH', 'BEYOND']) {
      expect(BODY_DIAGRAM_SOURCE).toContain(`VOLUME_TONE_LABELS[TONE.${tone}]`);
    }
    expect(BODY_DIAGRAM_SOURCE).toContain("label: 'No sets'");
  });

  // RE-ANCHORED 2026-10-02 (D214 addendum 9, census W4): the five words are written ONCE, in
  // lib/volumeBandLabels.js, and this screen reads them from it (the Workout Summary reads the same map);
  // the figure's own legend names the same words and is held equal to the map here.
  test('the group headers read the one shared map, and the figure\'s legend reads its tone words', () => {
    // RE-PINNED (LOC-866, F-431): the headers also read volumeGroupHeading (legend word, then band word).
    expect(VOLUME_HEATMAP_SOURCE).toMatch(/import \{ VOLUME_BAND_LABELS, isListedGroup, volumeGroupHeading \} from '\.\.\/lib\/volumeBandLabels';/);
    expect(VOLUME_HEATMAP_SOURCE).toContain('...GROUP_ORDER.filter(isListedGroup).map((group) => ({ status: group, label: VOLUME_BAND_LABELS[group], heading: volumeGroupHeading(group) })),');
    expect(BODY_DIAGRAM_SOURCE).toMatch(/import \{ VOLUME_TONE_LABELS \} from '\.\.\/lib\/volumeBandLabels';/);
  });
});

describe('D214 (7.4 item 6): the trend card', () => {
  const thisMonday = (k) => new Date(2026, 5, 8 + 7 * k).getTime();
  const bucket = (k, volumeByMuscle) => ({
    weekLabel: `W${k + 4}`, weekStart: thisMonday(k), weekEnd: thisMonday(k + 1), volumeByMuscle,
  });

  async function trendTree() {
    atWednesday();
    getCompletedWorkoutSets.mockResolvedValue([
      ...setsOf('bench', 10, thisMonday(-3) + 3600000),
      ...setsOf('bench', 12, thisMonday(-2) + 3600000),
      ...setsOf('bench', 14, thisMonday(-1) + 3600000),
      ...setsOf('bench', 5, MONDAY_9AM),
    ]);
    getWeeklyVolumeByMuscle.mockResolvedValue([
      bucket(-3, { chest: 10 }), bucket(-2, { chest: 12 }), bucket(-1, { chest: 14 }), bucket(0, { chest: 5 }),
    ]);
    return mount();
  }

  test('titled in weeks, with the window chips, and the figure labelled and in ink, not a band colour', async () => {
    const tree = await trendTree();
    const text = flattenText(tree.toJSON());
    expect(text).toContain('Sets a week, last 4 weeks');
    // Re-pinned 2026-12-20 (design round 4, X-012): one bar per muscle, labelled by its average sets a week over the window.
    expect(text).toContain('about 12 sets a week');
    const figure = tree.root.findAll((n) => n.type === 'Text' && flattenText(n.props.children) === 'about 12 sets a week')[0];
    // RE-PINNED (LOC-866, F-431): the figure is Type detail in the muted ink (still no band colour).
    expect(flatStyle(figure.props.style).color).toBe(colors.textMuted);
  });

  test('each muscle is ONE bar (its average over the full weeks), not four bars a week', async () => {
    const tree = await trendTree();
    // Re-pinned 2026-12-20 (design round 4, X-012): the four-bar glyph (a VolyumeChart per muscle) is gone.
    expect(tree.root.findAll((n) => n.type === 'VolyumeChart')).toHaveLength(0);
    expect(flattenText(tree.toJSON())).toContain('about 12 sets a week');
  });

  test('the takeaway counts LOGGED sets per Monday week, never the credits', async () => {
    const tree = await trendTree();
    // RE-ANCHORED 2026-10-02 (D214 addendum 9, census 0.22): the average names its unit, "sets a week".
    expect(flattenText(tree.toJSON())).toContain('This week so far: 5 sets logged. Last 3 full weeks: about 12 sets a week.');
  });

  test('credits that exceed logged sets (a compound lift) do not inflate the takeaway', async () => {
    atWednesday();
    // Eight logged presses in a full week credit chest 8, triceps 4 and front delts 4: 16 credits.
    getCompletedWorkoutSets.mockResolvedValue([
      ...setsOf('press', 8, thisMonday(-2) + 3600000),
      ...setsOf('press', 8, thisMonday(-1) + 3600000),
      ...setsOf('press', 4, MONDAY_9AM),
    ]);
    getWeeklyVolumeByMuscle.mockResolvedValue([
      bucket(-2, { chest: 8, triceps: 4, front_delts: 4 }),
      bucket(-1, { chest: 8, triceps: 4, front_delts: 4 }),
      bucket(0, { chest: 4, triceps: 2, front_delts: 2 }),
    ]);
    const tree = await mount();
    const text = flattenText(tree.toJSON());
    expect(text).toContain('This week so far: 4 sets logged. Last 2 full weeks: about 8 sets a week.');
    expect(text).not.toContain('about 16');
    expect(text).not.toContain('8 sets logged');
  });

  // D214 addendum 9 (census H5): a full week with no logged set is left out of the average, so the label
  // says how many of the full weeks the average rests on rather than claiming every week in the window.
  test('a week away is named: "Last 3 full weeks (2 with sets logged): about 12 sets a week."', async () => {
    atWednesday();
    getCompletedWorkoutSets.mockResolvedValue([
      ...setsOf('bench', 10, thisMonday(-3) + 3600000),
      // nothing logged in the week of thisMonday(-2): a week away
      ...setsOf('bench', 14, thisMonday(-1) + 3600000),
      ...setsOf('bench', 5, MONDAY_9AM),
    ]);
    getWeeklyVolumeByMuscle.mockResolvedValue([
      bucket(-3, { chest: 10 }), bucket(-2, {}), bucket(-1, { chest: 14 }), bucket(0, { chest: 5 }),
    ]);
    const tree = await mount();
    const text = flattenText(tree.toJSON());
    expect(text).toContain('This week so far: 5 sets logged. Last 3 full weeks (2 with sets logged): about 12 sets a week.');
    expect(text).not.toContain('Last 3 full weeks: about');
  });

  test('every full week had sets: no parenthesis, the label is the plain one', async () => {
    const tree = await trendTree();
    const text = flattenText(tree.toJSON());
    expect(text).toContain('Last 3 full weeks: about 12 sets a week.');
    expect(text).not.toContain('with sets logged');
  });

  // Census H4, 6.2 and 6.3: the card's own window control reads in words and takes the ink variant.
  test('the trend chips read "4 weeks", "8 weeks", "3 months", "6 months", and the selected one is ink', async () => {
    const tree = await trendTree();
    const chip = (label) => tree.root.findAll(
      (n) => n.props.accessibilityLabel === `volume trend window: ${label}` && typeof n.props.onPress === 'function',
    )[0];
    for (const label of ['4 weeks', '8 weeks', '3 months', '6 months']) expect(chip(label)).toBeTruthy();
    const bare = tree.root.findAll((n) => n.type === 'Text' && ['4W', '8W', '3M', '6M'].includes(flattenText(n.props.children)));
    expect(bare).toHaveLength(0);
    // The screen hands the card's chips the ink variant (the top control is amber: pinned in WindowChips.inkSelected.test.js).
    // RE-PINNED (LOC-866, F-431): both pickers are the SegmentedControl, whose chosen option is always the one shared
    // selected grammar (ink, the amber underline, as the approved Volume frame draws it), so the "one amber chip" arrangement needs no special variant any more.
    const pickers = tree.root.findAll((n) => typeof n.type === 'function' && n.type.name === 'SegmentedControl');
    expect(pickers).toHaveLength(2);
    expect(pickers[1].props.accessibilityLabel).toBe('Volume trend window');
  });

  test('a trend chip reloads only the trend, never the whole screen', async () => {
    const tree = await trendTree();
    expect(getCompletedWorkoutSets).toHaveBeenCalledTimes(1);
    expect(getWeeklyVolumeByMuscle).toHaveBeenCalledTimes(1);
    const eightWeeks = tree.root.findAll(
      // RE-ANCHORED 2026-10-02 (D214 addendum 9, census H4): the trend chips read in words ("8 weeks").
      (n) => n.props.accessibilityLabel === 'volume trend window: 8 weeks' && typeof n.props.onPress === 'function',
    )[0];
    await act(async () => { eightWeeks.props.onPress(); });
    await flush();
    expect(getWeeklyVolumeByMuscle).toHaveBeenCalledTimes(2);
    expect(getWeeklyVolumeByMuscle.mock.calls[1][1]).toBe(8);
    expect(getCompletedWorkoutSets).toHaveBeenCalledTimes(1);
    expect(flattenText(tree.toJSON())).toContain('Sets a week, last 8 weeks');
  });

  test('a failed trend read hides the card and never fails the screen', async () => {
    atWednesday();
    getCompletedWorkoutSets.mockResolvedValue(setsOf('bench', 5, MONDAY_9AM));
    getWeeklyVolumeByMuscle.mockRejectedValue(new Error('read failed'));
    const tree = await mount();
    const text = flattenText(tree.toJSON());
    expect(text).not.toContain("Could not load volume heatmap");
    expect(text).not.toContain('Sets a week');
    expect(text).toContain('5 sets logged so far this week');
  });
});

// RE-PINNED 2026-10-05 (D219, founder answer "Remove the editor": "One set of numbers everywhere. People's
// existing custom targets stop being shown"). D214 plan 7.4 item 7 pinned "Volume targets, one door to a
// touched-only editor" in 16 tests (the door, the seeding, the touched-only save, the per-muscle and whole
// release, the failure notice inside the modal). Since D219 every screen judges by the plan's role bands, so
// the editor changed no verdict; it and its door are gone, and so are those tests. What is pinned now is the
// absence, in a render and in the source (the full source sweep is VolumeHeatmapScreen.editorRemoved.guard.test.js).
describe('D219 (founder answer 2026-10-05): the Volume targets editor and its door are removed', () => {
  const KEY = '@volyume_landmarks_u1';
  // A custom-target blob exactly as the retired editor saved it.
  const BLOB = JSON.stringify({ chest: { mev: 7, mav: 15, mrv: 23, explicit: true } });

  const byLabel = (tree, label) => tree.root.findAll(
    (n) => typeof n.props.accessibilityLabel === 'string'
      && (n.props.accessibilityLabel === label || n.props.accessibilityLabel.startsWith(`${label}. `)),
  );

  test('the screen renders no door, no modal and no number field, and says nothing about editing targets', async () => {
    const tree = await mount();
    const text = flattenText(tree.toJSON());
    expect(byLabel(tree, 'Volume targets')).toHaveLength(0);
    expect(text).not.toContain('How many sets each muscle gets each week.');
    expect(text).not.toMatch(/Volume targets|Back to Volyume's targets|Save volume targets/);
    expect(tree.root.findAllByType(Modal)).toHaveLength(0);
    expect(tree.root.findAll((n) => n.type === 'TextField')).toHaveLength(0);
  });

  test('a person with custom targets still stored sees the same rows as one without, and the blob is never read', async () => {
    atWednesday();
    getCompletedWorkoutSets.mockResolvedValue(setsOf('bench', 10, MONDAY_9AM));
    let tree = await mount();
    const without = { headers: groupHeaders(tree), chest: findMuscleRow(tree, 'Chest:').props.accessibilityLabel };

    AsyncStorage.getItem.mockImplementation((k) => Promise.resolve(k === KEY ? BLOB : null));
    tree = await mount();
    expect({ headers: groupHeaders(tree), chest: findMuscleRow(tree, 'Chest:').props.accessibilityLabel }).toEqual(without);
    expect(AsyncStorage.getItem.mock.calls.map(([k]) => k)).not.toContain(KEY);
    expect(getEffectiveLandmarks).not.toHaveBeenCalled();
  });

  test('the screen writes nothing: no preference, no removal, no cloud push', async () => {
    AsyncStorage.getItem.mockImplementation((k) => Promise.resolve(k === KEY ? BLOB : null));
    await mount();
    expect(AsyncStorage.setItem.mock.calls.filter(([k]) => k === KEY)).toEqual([]);
    expect(AsyncStorage.removeItem).not.toHaveBeenCalled();
    expect(syncUserPref).not.toHaveBeenCalled();
  });

  test('the source carries no editor: no door, no modal, no stored-target key, no editor styles', () => {
    expect(VOLUME_HEATMAP_SOURCE).not.toMatch(/label="Volume targets"|<Modal|ModalHeader|TextField|NavRow|NavGroup/);
    expect(VOLUME_HEATMAP_SOURCE).not.toMatch(/saveLandmarks|openEditor|resetToVolyumeTargets|clearMuscleOverride|touchedMusclesRef/);
    expect(VOLUME_HEATMAP_SOURCE).not.toContain('@volyume_landmarks_');
    expect(VOLUME_HEATMAP_SOURCE).not.toMatch(/\bedit[A-Z]\w*: /);
    expect(VOLUME_HEATMAP_SOURCE).not.toContain('Edit volume targets');
    expect(VOLUME_HEATMAP_SOURCE).not.toContain('Reset to defaults');
  });
});

describe('R2 (2026-07-11) design-cohesion census', () => {
  // RE-PINNED 2026-10-05 (D219, founder answer "Remove the editor"): the first test here pinned the target-edit
  // input's radius (editInputField, md not sm) and the second pinned the editor's numeric boxes (editInputText)
  // for tabular figures. Both boxes went with the editor, so the radius test is gone and only the figure
  // pins of the second remain.
  test('every pure set-count/target readout carries tabular figures', () => {
    // RE-ANCHORED D214: the old setsCount / "/22" pair and the bare trend
    // count are sentences now ("5 sets so far this week", "this week so
    // far: 5 sets"). The trend figure reads through type.num (tabular) in its
    // frozen style and its live-theme twin (D70 precedent).
    // RE-PINNED (LOC-866, F-431): the row figure is drawn through Type's `valueSmall` role, a numeric role
    // with tabular figures built in (designRole), instead of the local type.num style and its live twin.
    expect(VOLUME_HEATMAP_SOURCE).toContain('<Type role="valueSmall">{row.figureText}</Type>');
    expect(require('../../styles/theme').redesignTokens.text.valueSmall.tabular).toBe(true);
  });
});

describe('A7 (final certification 2026-09-05): the heatmap says what it does not count', () => {
  // Ruling A7: advice and readouts must not be built on evidence the engine
  // has deliberately excluded. calculateWeeklyVolume drops every ballistic
  // set (EL-7), so a swing-heavy week reads near-empty. The line below is
  // shown ONLY when the displayed window actually contains such work.
  const swingSets = (count) => setsOf('kbswing', count, Date.now(), { evidence_class: 'ballistic', actualReps: 15, weight: 24 });

  // RE-ANCHORED 2026-09-26 (founder order: plain English, docs/rules/plain-english.md)
  const NOTE = 'Explosive lifts like swings, cleans, snatches and jumps are not counted here '
    + 'or used to judge your weekly volume.';

  test('names the excluded work when the window contains ballistic sets', async () => {
    getCompletedWorkoutSets.mockResolvedValueOnce([...chestSets(11), ...swingSets(10)]);
    const tree = await mount();
    expect(flattenText(tree.toJSON())).toContain(NOTE);
  });

  test('stays silent on an ordinary week', async () => {
    getCompletedWorkoutSets.mockResolvedValueOnce(chestSets(11));
    const tree = await mount();
    expect(flattenText(tree.toJSON())).not.toContain('Explosive lifts');
  });

  test('a circuit set alone never triggers the line (EL-7: circuit sets DO count)', async () => {
    getCompletedWorkoutSets.mockResolvedValueOnce(
      chestSets(11).map((s) => ({ ...s, evidence_class: 'circuit' })),
    );
    const tree = await mount();
    expect(flattenText(tree.toJSON())).not.toContain('Explosive lifts');
  });

  test('the sentence claims nothing the volume read does not actually exclude', () => {
    // Source guard: circuit rounds are counted by calculateWeeklyVolume, so
    // the copy must never tell the user they are dropped. British English,
    // no em dash (CLAUDE.md section 3).
    const line = VOLUME_HEATMAP_SOURCE.match(/Explosive lifts like[^\n]*/)?.[0] ?? '';
    expect(line).toContain('swings, cleans, snatches and jumps are not counted here');
    expect(line).not.toMatch(/circuit/i);
    expect(line).not.toContain('—');
  });
});

describe('D204 addendum 3 (source guard): the screen describes and never instructs', () => {
  test('no instruction to the athlete appears anywhere in the screen source', () => {
    // Comments included: nothing here may say what to add, reach or consider.
    expect(VOLUME_HEATMAP_SOURCE).not.toMatch(/more to reach|\bN more\b|add a couple|\bconsider\b|you should|try adding|aim for|\bkeep going\b/i);
    expect(VOLUME_HEATMAP_SOURCE).not.toContain('—'); // no em dash anywhere (CLAUDE.md section 3)
  });
});

describe('F6 (progress-tab audit 2026-09-24): the division legend names the weekly target, not internal jargon', () => {
  // BodyDiagramHeatmap is a recorder above, so this is a source-level
  // regression guard on the exact copy (see BODY_DIAGRAM_SOURCE).
  test('the legend copy renders "weekly target raised for"/"it is capped", not "Elevated for"/"means capped"', () => {
    expect(BODY_DIAGRAM_SOURCE).toMatch(/weekly target raised for \$\{divisionLabel\}/);
    expect(BODY_DIAGRAM_SOURCE).toMatch(/Triangle up means the weekly target is raised for/);
    expect(BODY_DIAGRAM_SOURCE).toMatch(/triangle down means it is capped/);
    expect(BODY_DIAGRAM_SOURCE).not.toMatch(/Elevated for \$\{divisionLabel\}/);
    expect(BODY_DIAGRAM_SOURCE).not.toMatch(/triangle down means capped/);
  });
});

// ───────────────────────────────────────────────────────────────────────────
// D214 addendum 9 (census 6.4, H6, the lead's ruling). A plan that programmes
// every muscle read "Under the range · 17" over seventeen "0 of 6 to 22" rows on
// a Monday morning, while the Progress strip said "no sets logged" and judged
// nothing. Nothing is judged until a set is logged in the window shown. BOTH
// states are pinned: a window with no logged set is the recovery week's flat
// unjudged list; a window that HAS sets keeps lane 5's population rule.
// ───────────────────────────────────────────────────────────────────────────
describe('D214 addendum 9 (census 6.4): nothing is judged until a set is logged in the window shown', () => {
  const VERDICT = /Too few to hold size|Holds your size|Holds your size, some growth|Usual range for growth|Higher range for a focus|Above the usual range|Close to the upper limit|More than needed/;
  const NOTHING_JUDGED = 'Nothing is judged until a set is logged.';

  test('a plan that programmes muscles and nothing logged: one flat list, no band header, no verdict, and the one line', async () => {
    atWednesday();
    planProgrammes('chest', 'back', 'quads', 'hamstrings');
    const tree = await mount();
    const text = flattenText(tree.toJSON());

    expect(groupHeaders(tree)).toEqual([]);
    expect(text).not.toMatch(VERDICT);
    expect(text).not.toContain('No sets ·');
    expect(text).toContain(NOTHING_JUDGED);
    const rows = tree.root.findAll(
      (n) => n.props.accessibilityRole === 'button' && typeof n.type === 'string'
        && / sets? so far this week/.test(n.props.accessibilityLabel || ''),
    );
    expect(rows).toHaveLength(17);
    const quads = findMuscleRow(tree, 'Quads:').props.accessibilityLabel;
    expect(quads).toMatch(/^Quads: 0 sets so far this week(, |$)/);
    expect(quads).not.toMatch(VERDICT);
    // No verdict colour reaches the figure or a bar, and the figure is told nothing is judged by drawing none.
    for (const entry of Object.values(lastFigureInput().volumeByMuscle)) expect(entry).not.toHaveProperty('color');
    const bars = tree.root.findAll((n) => typeof n.type === 'function' && n.props.rangeStart !== undefined && n.props.rangeEnd !== undefined);
    expect(bars.length).toBe(17);
    for (const bar of bars) expect(bar.props.fillColor).toBeUndefined();
  });

  test('the same plan with a set logged judges again: the planned muscles with no sets list under No sets', async () => {
    atWednesday();
    planProgrammes('chest', 'back', 'quads', 'hamstrings');
    getCompletedWorkoutSets.mockResolvedValue(setsOf('bench', 10, MONDAY_9AM)); // chest 10: Usual range for growth
    const tree = await mount();

    expect(groupHeaders(tree)).toEqual(['Usual range for growth, 1 muscle', 'No sets, 16 muscles']);
    expect(flattenText(tree.toJSON())).not.toContain(NOTHING_JUDGED);
    expect(findMuscleRow(tree, 'Quads:').props.accessibilityLabel).not.toMatch(/too few|hold/i); // planned, no sets: a No sets row, no verdict
  });

  test('it is about the window shown: sets 20 days ago leave "This week" unjudged and the 4 weeks view judged', async () => {
    atWednesday();
    getCompletedWorkoutSets.mockResolvedValue(setsOf('bench', 8, NOW - 20 * DAY));
    const tree = await mount();
    expect(groupHeaders(tree)).toEqual([]);
    expect(flattenText(tree.toJSON())).toContain(NOTHING_JUDGED);

    await act(async () => { pressWindow(tree, '4 weeks').props.onPress(); });
    expect(groupHeaders(tree).length).toBeGreaterThan(0);
    expect(flattenText(tree.toJSON())).not.toContain(NOTHING_JUDGED);
    expect(findMuscleRow(tree, 'Chest:').props.accessibilityLabel).toMatch(/Too few to hold size|Holds your size|Between maintenance|Usual range for growth/);
  });

  test('any window: nothing logged in 2 weeks is unjudged at 2 weeks too, each row an average of nothing', async () => {
    atWednesday();
    getCompletedWorkoutSets.mockResolvedValue(setsOf('bench', 8, NOW - 20 * DAY));
    const tree = await mount({ route: { params: { windowWeeks: 2 } } });
    const text = flattenText(tree.toJSON());
    expect(groupHeaders(tree)).toEqual([]);
    expect(text).toContain(NOTHING_JUDGED);
    expect(text).toContain('No sets logged in the last 2 weeks');
    expect(text).toContain('0 sets a week');
    expect(text).not.toMatch(VERDICT);
  });

  test('a recovery week says it once, in its own words, and never adds this line', async () => {
    atWednesday();
    getCurrentMesocycleWeek.mockResolvedValue({ isDeload: true, weekIndex: 5, plannedWeeks: 5 });
    const tree = await mount();
    const text = flattenText(tree.toJSON());
    expect(text).toContain('Recovery week: sets are planned lower this week');
    expect(text).not.toContain(NOTHING_JUDGED);
    expect(groupHeaders(tree)).toEqual([]);
  });

  test('the rule lives in one flag that the rows, the groups and the figure all read (source guard)', () => {
    expect(VOLUME_HEATMAP_SOURCE).toContain('const unjudged = recoveryWeek || !view || view.loggedRows === 0;');
    expect(VOLUME_HEATMAP_SOURCE).toContain('const judged = !unjudged && group !== NO_SETS_GROUP && isListedGroup(group);');
    expect(VOLUME_HEATMAP_SOURCE).toContain('if (unjudged) return [{ key: \'flat\', label: null, status: null, rows: rowModels }];');
  });
});

// ───────────────────────────────────────────────────────────────────────────
// D214 addendum 9 (census 6.5). The adaptive adjustment (recovery evidence easing
// one accumulation week) is said on the heatmap in plain words, and never as a
// recovery week. VERIFIED FIRST, as the brief required: the bands the rows judge
// against do NOT drop with the adjustment, so the line says a muscle can read
// under its range. The source guard below pins that premise.
// ───────────────────────────────────────────────────────────────────────────
describe('D214 addendum 9 (census 6.5): an adaptive adjustment is said in plain words, never as a recovery week', () => {
  const LINE = 'Training is lighter for now: your coach is holding back some of your sets, so a muscle can read under its range.';

  async function withState(state, extra = {}) {
    atWednesday();
    resolveProgrammePosition.mockResolvedValue({
      sessions: [{ state: 'outstanding' }],
      recoveryState: { state, because: 'test' },
      ...extra,
    });
    getCompletedWorkoutSets.mockResolvedValue(setsOf('bench', 3, MONDAY_9AM));
    return mount();
  }

  test('adaptive: the line sits under the summary, the muscles are still judged, and "recovery week" is never said', async () => {
    const tree = await withState('adaptive_recovery_adjustment');
    const text = flattenText(tree.toJSON());
    expect(text).toContain(LINE);
    expect(text.indexOf(LINE)).toBeGreaterThan(text.indexOf('sets logged so far this week'));
    expect(text).not.toMatch(/recovery week/i);
    expect(text).not.toContain('No muscle is judged this week');
    expect(groupHeaders(tree)).toEqual(['Holds your size, 1 muscle', 'No sets, 16 muscles']);
    expect(lastFigureInput().neutralVolume).toBe(false);
  });

  test('a normal accumulation week and a planned recovery week do not say it', async () => {
    let tree = await withState('normal_accumulation');
    expect(flattenText(tree.toJSON())).not.toContain('Training is lighter for now');

    tree = await withState('planned_block_recovery');
    const text = flattenText(tree.toJSON());
    expect(text).toContain('Recovery week: sets are planned lower this week');
    expect(text).not.toContain('Training is lighter for now');
  });

  test('without a readable position nothing is claimed: the calendar flag cannot tell the two kinds of lighter week apart', async () => {
    atWednesday();
    resolveProgrammePosition.mockResolvedValue(null);
    getCurrentMesocycleWeek.mockResolvedValue({ isDeload: true, weekIndex: 3, plannedWeeks: 5 });
    getCompletedWorkoutSets.mockResolvedValue(setsOf('bench', 3, MONDAY_9AM));
    const tree = await mount();
    expect(flattenText(tree.toJSON())).not.toContain('Training is lighter for now');
  });

  test('the bands do not drop with the adjustment: the band resolver reads none of what the adjustment writes (source guard)', () => {
    // The adjustment flips the week's flag and cuts planned_muscle_volume (database.js
    // setMesocycleWeekDeload, applyCoachTrainingAdjustment). The bands come from the adapted,
    // plan-routine and profile layers (the manual layer is retired, D219); if one of them ever starts to follow the adjustment, the second
    // clause of the line ("so a muscle can read under its range") is untrue and must go.
    for (const rel of ['../../lib/effectiveLandmarks.js', '../../lib/planVolumeTargets.js']) {
      expect({ rel, hit: /planned_muscle_volume|PlannedMuscleVolume|is_deload|isDeload|recoveryState|MesocycleWeek/.test(read(rel)) })
        .toEqual({ rel, hit: false });
    }
  });

  test('the screen reads the adaptive state from the position only, beside the planned-recovery read (source guard)', () => {
    expect(VOLUME_HEATMAP_SOURCE).toContain('out.adaptiveAdjustment = position.recoveryState?.state === RECOVERY_STATE.ADAPTIVE_RECOVERY_ADJUSTMENT;');
    expect(VOLUME_HEATMAP_SOURCE).toContain(LINE);
  });
});

// Census H1: the empty-window line names only the views that really reach further back.
describe('D214 addendum 9 (census H1): the empty-window line names the wider views, and only those that exist', () => {
  test('This week names the 2 and 4 weeks views, 2 weeks names the 4 weeks view, and 4 weeks names none', async () => {
    atWednesday();
    getCompletedWorkoutSets.mockResolvedValue(setsOf('bench', 3, NOW - 40 * DAY)); // saved, but outside every window
    const tree = await mount();
    let text = flattenText(tree.toJSON());
    expect(text).toContain('Your training history is still saved. The 2 weeks and 4 weeks views reach further back.');

    await act(async () => { pressWindow(tree, '2 weeks').props.onPress(); });
    text = flattenText(tree.toJSON());
    expect(text).toContain('Your training history is still saved. The 4 weeks view reaches further back.');
    expect(text).not.toContain('The 2 weeks and 4 weeks views');

    await act(async () => { pressWindow(tree, '4 weeks').props.onPress(); });
    text = flattenText(tree.toJSON());
    expect(text).toContain('Your training history is still saved.');
    expect(text).not.toMatch(/reach(es)? further back/);
    expect(text).not.toContain('Switch to a wider window');
  });
});

// RE-PINNED 2026-10-05 (D219, founder answer "Remove the editor"): census H7 pinned that the editor named its
// three boxes "minimum, target and maximum" beside the fields Min, Target and Max. The editor is gone, so that
// describe is gone with it; the absence of any such copy is pinned above and in the editorRemoved guard.

// ───────────────────────────────────────────────────────────────────────────
// D218 (founder order 2026-10-03: "I need you to check across the board and
// ensure all exercises are logged and reported correct after the workout
// ends"; audit docs/audit/exercise-logging-reporting-audit-2026-10-03/
// 00-FINDINGS.md, F-3 and P14). The rows, "N sets logged", the per-week totals
// and "Trained N days ago" read the exercise library through ONE unfiltered,
// survivor-aware lookup (getExerciseLookup), not getAllExercises(), which hides
// a soft-deleted custom exercise (EL-18). Deleting an exercise definition never
// hides training that happened: before D218 this screen dropped those sets
// while the trend chart under it (an unfiltered SQL read) counted them, so one
// week had two totals on one screen. The plan-generation read below it (the
// division fingerprint) keeps getAllExercises, which the source guard pins.
// ───────────────────────────────────────────────────────────────────────────
describe('D218 (F-3, P14): the heatmap credits every logged set through the unfiltered lookup', () => {
  const DELETED_CUSTOM = {
    id: 'custom-curl', name: 'Zottman Curl X', primary_muscle: 'biceps', secondary_muscles: '[]',
    is_custom: 1, deleted_at: 1700000000000,
  };

  test('sets on a soft-deleted custom exercise count: the summary and the muscle row both include them', async () => {
    atWednesday();
    getCompletedWorkoutSets.mockResolvedValue([
      ...setsOf('bench', 2, MONDAY_9AM),
      ...setsOf('custom-curl', 3, MONDAY_9AM),
    ]);
    // getAllExercises FILTERS the deleted custom row (EL-18); the lookup keeps it.
    getExerciseLookup.mockImplementationOnce(async () => buildExerciseLookup([...EXERCISES, DELETED_CUSTOM]));
    const tree = await mount();

    expect(flattenText(tree.toJSON())).toContain('5 sets logged so far this week across 2 muscles');
    expect(findMuscleRow(tree, 'Biceps:').props.accessibilityLabel).toMatch(/^Biceps: 3 sets so far this week/);
  });

  test('the trend card\'s "This week so far: N sets logged" counts the deleted custom exercise too', async () => {
    atWednesday();
    const monday = (k) => new Date(2026, 5, 8 + 7 * k).getTime();
    getCompletedWorkoutSets.mockResolvedValue([
      ...setsOf('bench', 2, MONDAY_9AM),
      ...setsOf('custom-curl', 3, MONDAY_9AM),
    ]);
    getExerciseLookup.mockImplementationOnce(async () => buildExerciseLookup([...EXERCISES, DELETED_CUSTOM]));
    // The trend query is an unfiltered SQL read: it already credited the deleted exercise.
    getWeeklyVolumeByMuscle.mockResolvedValue([
      { weekLabel: 'W4', weekStart: monday(0), weekEnd: monday(1), volumeByMuscle: { chest: 2, biceps: 3 } },
    ]);
    const tree = await mount();

    expect(flattenText(tree.toJSON())).toMatch(/This week so far: 5 sets logged/);
  });

  test('a set whose id this device does not hold is credited through its own name snapshot', async () => {
    atWednesday();
    const LIB = [{ id: 'bench-lib', name: 'Barbell Bench Press', primary_muscle: 'chest', secondary_muscles: '[]' }];
    getCompletedWorkoutSets.mockResolvedValue(
      setsOf('id-from-another-device', 4, MONDAY_9AM, { exercise_name: 'Barbell Bench Press' }),
    );
    getExerciseLookup.mockImplementationOnce(async () => buildExerciseLookup(LIB));
    const tree = await mount();

    expect(flattenText(tree.toJSON())).toContain('4 sets logged so far this week across 1 muscle');
    expect(findMuscleRow(tree, 'Chest:').props.accessibilityLabel).toMatch(/^Chest: 4 sets so far this week/);
  });

  test('a retired exercise id credits its survivor row (D217) through the same lookup', async () => {
    atWednesday();
    const retiredId = [...RETIRED_ID_TO_SURVIVOR_ID.keys()][0];
    const survivorId = survivorExerciseId(retiredId); // the final survivor, whatever the chain
    const LIB = [{ id: survivorId, name: 'Survivor Raise', primary_muscle: 'side_delts', secondary_muscles: '[]' }];
    getCompletedWorkoutSets.mockResolvedValue(setsOf(retiredId, 3, MONDAY_9AM));
    getExerciseLookup.mockImplementationOnce(async () => buildExerciseLookup(LIB));
    const tree = await mount();

    expect(flattenText(tree.toJSON())).toContain('3 sets logged so far this week across 1 muscle');
  });

  test('a failed lookup read is the screen\'s own retry state, never a heatmap that silently credits nothing', async () => {
    getCompletedWorkoutSets.mockResolvedValue(chestSets(3));
    getExerciseLookup.mockImplementationOnce(async () => { throw new Error('exercises unreadable'); });
    const tree = await mount();
    const text = flattenText(tree.toJSON());
    expect(text).toContain("Could not load volume heatmap");
    expect(text).not.toContain('sets logged so far this week');
  });

  test('source guard: the dataset is built from the lookup; only the division fingerprint keeps getAllExercises', () => {
    expect(VOLUME_HEATMAP_SOURCE).toMatch(/getExerciseLookup/);
    expect(VOLUME_HEATMAP_SOURCE).toMatch(/buildDataset\(allSets, lookup, now\)/);
    expect(VOLUME_HEATMAP_SOURCE).not.toMatch(/buildDataset\(allSets, exerciseMap/);
    // Plan generation keeps the filtered library (a deleted custom exercise must not be generated into a plan).
    expect(VOLUME_HEATMAP_SOURCE).toMatch(/filterLibraryForGeneration\(allExercises, scoped\)/);
  });
});
