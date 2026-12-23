// lead ruling 2026-12-23: text a person reads says "workout", not "session"; the wording pins below follow.
/**
 * ReadinessCards.recoveryByMuscle.test.js
 *
 * D201 (per-muscle recovery, spec docs/recovery-programme-2026-09-25/
 * 00-SPEC.md section 6). Pins the "Recovery by muscle" section: row order
 * (recovering, nearly, recovered, by name), each row's visible text and
 * accessibility label, the caption, the Training-recency chip fold, the
 * next-workout sentence (the named programmeNextLine fallback, and
 * absence without a block), the sessions still to do, the loader-
 * failure fallback (section hidden, gauges untouched), and the "estimated"
 * source guard.
 *
 * RE-PINNED under D219 lane A6 (founder 2026-10-04: "Next workout should be
 * planned as the plan builds it we shouldn't be having users to view the plan
 * and see a recommendation and change order"; design 00-AUDIT-AND-PLAN.md
 * section 5.2): the screen no longer prints a swap reason ("Legs is next in
 * your plan. Quads are estimated 64% recovered, ready by Thursday. Push is
 * ready now.") and the "Still to do this plan week" rows no longer carry a
 * readiness. The swap case is now the proof that a result still carrying the
 * old recommended/reason fields prints only the plan's own next session; the
 * rows case is now the proof that the rows are the plan's list, names only,
 * in plan order, whatever each session's readiness. The plan's own next
 * session is still described by the existing non-swap sentence ("Upper A is
 * next: Back is the least recovered ... "), which stays until the "Next in
 * your plan" card replaces it.
 *
 * RE-PINNED under D219 lane B4 (design 5.1 and 5.2): the "Next in your plan" card
 * replaced the next-workout sentence ("Upper A is next: Back is the least recovered
 * ..."), so buildNextWorkoutSentence and its cases are gone. The card is the plan's
 * own next session (position.nextSession, the authority Home reads), each muscle's
 * estimated readiness by a part of the day, and when every muscle in it is
 * estimated recovered (the latest muscle's ready time); with the plan week complete
 * it names next week's first session. The muscle rows and the card's muscle detail
 * also carry the plan's role for a muscle and this week's sets against the evidence
 * bands. The card's own pure model is pinned in lib/recovery/__tests__/
 * nextInPlan.test.js and muscleDetail.test.js; this suite pins that the screen
 * feeds them and shows what they return.
 *
 * Mocking follows ReadinessCards.rateLastSession.test.js's own pattern
 * (react-navigation/useFocusEffect, Ionicons, zustand shallow, the store,
 * AnimatedEntrance/InfoTooltip/SectionLabel/Button stand-ins, and
 * ../../lib/database), plus the recovery domain's own modules:
 * BodyDiagramHeatmap is stubbed (native react-native-svg, same reason as
 * that file's own new stub); load.js and programmePosition.js are mocked
 * wholesale so this suite controls the exact map/position fixtures rather
 * than re-deriving them through real SQLite reads (those reads are R-C's
 * and R-A's own modules, already covered by their own test suites);
 * nextWorkoutRecommendation.js is mocked ONLY on recommendNextWorkout,
 * keeping readyClause real (pure, no I/O) so this suite's expected
 * "ready by" strings are computed the exact same way the component does.
 */
import { create, act } from 'react-test-renderer';
import { Text } from 'react-native';
import fs from 'fs';
import path from 'path';

jest.mock('@react-navigation/native', () => ({
  useFocusEffect: jest.fn((callback) => {
    const React = require('react');
    React.useEffect(callback, [callback]);
  }),
}));
jest.mock('@expo/vector-icons/Ionicons', () => () => null);
// load.js's real loadMuscleRecovery pulls in trainingHabitSchedule.js ->
// trainingReminders.js -> expo-notifications -> expo-modules-core, which
// throws at require time in this suite's node env even though load.js
// itself is mocked below -- the mock factory only replaces load.js's own
// exports, not what its *sibling* real import (nextWorkoutRecommendation's
// requireActual chain does not touch this, but ReadinessCards.js's own
// static import of '../lib/recovery/load' is still the REAL module unless
// load.js itself is mocked, which it is below; this mock is kept anyway as
// the same defensive precedent HomeScreen.recoveryRecommendation.test.js
// and the other ReadinessCards suites use, in case any mock here is ever
// loosened to a partial (requireActual) mock in the future.
// 2026-12-20: NavRow (design round 4) pulls lib/haptics, which imports expo-haptics (native EventEmitter, absent under jest).
jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(), notificationAsync: jest.fn(), selectionAsync: jest.fn(),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
}));
jest.mock('expo-notifications', () => ({
  setNotificationHandler: jest.fn(),
  scheduleNotificationAsync: jest.fn(() => Promise.resolve('id')),
  cancelScheduledNotificationAsync: jest.fn(() => Promise.resolve()),
  cancelAllScheduledNotificationsAsync: jest.fn(() => Promise.resolve()),
  getAllScheduledNotificationsAsync: jest.fn(() => Promise.resolve([])),
  getPermissionsAsync: jest.fn(() => Promise.resolve({ status: 'granted' })),
  requestPermissionsAsync: jest.fn(() => Promise.resolve({ status: 'granted' })),
  setNotificationChannelAsync: jest.fn(() => Promise.resolve()),
  addNotificationResponseReceivedListener: jest.fn(() => ({ remove: () => {} })),
  addNotificationReceivedListener: jest.fn(() => ({ remove: () => {} })),
  SchedulableTriggerInputTypes: {
    DAILY: 'daily', WEEKLY: 'weekly', YEARLY: 'yearly', DATE: 'date', TIME_INTERVAL: 'timeInterval', CALENDAR: 'calendar',
  },
  AndroidImportance: { MAX: 5, HIGH: 4, DEFAULT: 3, LOW: 2, MIN: 1, NONE: 0 },
  AndroidNotificationPriority: { MAX: 'max', HIGH: 'high', DEFAULT: 'default' },
}));
jest.mock('zustand/react/shallow', () => ({ useShallow: (fn) => fn }));
jest.mock('../../store/useAppStore', () => ({
  __esModule: true,
  default: jest.fn((selector) => selector({ accessibility: { reduceMotion: true } })),
}));
jest.mock('../AnimatedEntrance', () => ({ children }) => children);
jest.mock('../InfoTooltip', () => () => null);
jest.mock('../SectionLabel', () => {
  const { Text: RNText } = require('react-native');
  // The heading prop reaches the drawn text as the header role (SectionHeader sets it since the 2026-12-19 design pass).
  return ({ children, heading }) => <RNText accessibilityRole={heading ? 'header' : undefined}>{children}</RNText>;
});
jest.mock('../Button', () => {
  const { TouchableOpacity, Text: RNText } = require('react-native');
  const Btn = ({ title, onPress, accessibilityLabel }) => (
    <TouchableOpacity accessibilityLabel={accessibilityLabel} onPress={onPress}>
      <RNText>{title}</RNText>
    </TouchableOpacity>
  );
  // RE-PINNED (LOC-866, F-432): MuscleRecoveryList's "Show details" is the shared tertiary text action
  // (Button's named export TextAction), so the stand-in carries it, keeping the row's role and state.
  Btn.TextAction = ({ label, onPress, accessibilityLabel, accessibilityState }) => (
    <TouchableOpacity accessibilityRole="button" accessibilityState={accessibilityState} accessibilityLabel={accessibilityLabel} onPress={onPress}>
      <RNText>{label}</RNText>
    </TouchableOpacity>
  );
  return Btn;
});
// Native (react-native-svg); see BodyDiagramHeatmap.recovery.test.js for
// the figure's own palette suite. jest.fn() so tests can inspect exactly
// what prop it was given without rendering real SVG.
jest.mock('../BodyDiagramHeatmap', () => {
  const mockFn = jest.fn(() => null);
  return { __esModule: true, default: mockFn };
});
// D214 (lane 2): the fatigue-trend bars moved into ReadinessCards; the card
// draws react-native-svg, so it is stubbed like the figure.
jest.mock('../FatigueTrendCard', () => () => null);
jest.mock('../../lib/database', () => ({
  getAllWorkouts: jest.fn(),
  getCompletedWorkoutSets: jest.fn(),
  getLastTrainedPerMuscle: jest.fn(),
  getRecentCheckins: jest.fn(),
  getRecentCompletedWorkouts: jest.fn(),
  getWorkoutSetsForWorkout: jest.fn(),
  getAllExercises: jest.fn(),
  // D218 (founder order 2026-10-03, audit F-2): ReadinessCards reads the
  // unfiltered exercise lookup; each test's own getAllExercises fixture stays
  // the contract by bridging the lookup to it.
  getExerciseLookup: jest.fn(async () => {
    const db = jest.requireMock('../../lib/database');
    const { buildExerciseLookup } = jest.requireActual('../../lib/exercise/lookup');
    return buildExerciseLookup(await db.getAllExercises());
  }),
}));
jest.mock('../../lib/errorLog', () => ({ logError: jest.fn(), logWarn: jest.fn(), logInfo: jest.fn() }));
jest.mock('../../lib/programmePosition', () => ({ resolveProgrammePosition: jest.fn() }));
// D219: the active plan's muscle roles (focus, raised, standard, maintenance), read from the plan's facts.
jest.mock('../../lib/effectiveLandmarks', () => ({ getPlanRoles: jest.fn() }));
jest.mock('../../lib/recovery/load', () => ({
  loadMuscleRecovery: jest.fn(),
  loadPlannedSetsByRoutine: jest.fn(),
}));
jest.mock('../../lib/recovery/nextWorkoutRecommendation', () => ({
  ...jest.requireActual('../../lib/recovery/nextWorkoutRecommendation'),
  recommendNextWorkout: jest.fn(),
}));

import ReadinessCards, {
  recoveryByMuscleCaption, recoveryCounts, recoveryAnswerLine, buildStillToDoRows,
  scrollToNode, RECOVERY_PERCENT_NOTE,
} from '../ReadinessCards';
import BodyDiagramHeatmap from '../BodyDiagramHeatmap';
import * as database from '../../lib/database';
import { logError } from '../../lib/errorLog';
import { resolveProgrammePosition } from '../../lib/programmePosition';
import { loadMuscleRecovery, loadPlannedSetsByRoutine } from '../../lib/recovery/load';
import { getPlanRoles } from '../../lib/effectiveLandmarks';
import { recoveredPhrase } from '../../lib/recovery/nextInPlan';
import { clockLine } from '../../lib/recovery/muscleDetail';
import { recommendNextWorkout } from '../../lib/recovery/nextWorkoutRecommendation';
// RE-ANCHORED D224: the list row words its ready instant through the card's own clause.
import { readyByClause } from '../../lib/recovery/nextInPlan';
const readyClause = (at, now) => `ready ${readyByClause(at, now)}`;
import { RECOVERY_ESTIMATE_LABEL } from '../../lib/recovery/constants';

const NOW = Date.now();
const DAY_MS = 24 * 60 * 60 * 1000;

// 2026-12-19 re-pin (design round 2, W-014/V-078): a rating row is its name over its reading (two Text nodes, no middle
// dot on screen). The tests still say each row as one sentence, so the pair is joined here with the old separator.
const RATING_NAMES = ['Soreness before workouts', 'Fatigue after workouts', 'Joint discomfort after workouts'];
function texts(tree) {
  const raw = tree.root.findAllByType(Text).map((n) => [].concat(n.props.children).join(''));
  const out = [];
  for (let i = 0; i < raw.length; i++) {
    if (RATING_NAMES.includes(raw[i]) && i + 1 < raw.length) { out.push(`${raw[i]} · ${raw[i + 1]}`); i += 1; } else out.push(raw[i]);
  }
  return out;
}
// Flag on: the redesign joins a figure to its unit with a no-break space
// (U+00A0, displayFormat keepFigureWithUnit). Where a test's point is the
// figures and words, not the spacing character, read the text with a plain space.
function plainTexts(tree) {
  return texts(tree).map((t) => t.replace(/\u00a0/g, ' '));
}
async function flush() {
  await act(async () => {
    for (let i = 0; i < 20; i++) await Promise.resolve();
  });
}
// Design round 4 (2026-12-20, X-013): the speed card, ratings, body map and fatigue trend are collapsed rows of the
// "More about your recovery" panel, and the next-in-plan muscle rows sit behind a collapsed "Muscle by muscle" row.
// A test that reads their content opens the row by its title first (same approach as RecoveryScreen.f432.test.js).
async function openRow(tree, title) {
  const row = tree.root.findAll((n) => n.props?.accessibilityLabel === title
    && n.props?.accessibilityState?.expanded === false && typeof n.props?.onPress === 'function')[0];
  if (!row) throw new Error(`no collapsed row titled "${title}"`);
  await act(async () => { row.props.onPress(); });
  await flush();
}
async function render(props = {}, options = undefined) {
  let tree;
  await act(async () => {
    tree = create(<ReadinessCards userId="u1" {...props} />, options);
  });
  await flush();
  return tree;
}

// Four muscles covering all four statuses: quads (recovering), chest
// (nearly), biceps (recovered), triceps (no_recent_session, so it is NOT a
// row -- the line under the list names it, D214).
const QUADS_READY_AT = NOW + 2 * DAY_MS;
const CHEST_READY_AT = NOW + 1 * DAY_MS;
const MAP_FIXTURE = {
  quads: {
    muscle: 'quads', recoveredPercent: 64, status: 'recovering', readyAtMs: QUADS_READY_AT,
    lastSessionEndMs: NOW - 2 * DAY_MS, lastSessionSets: 6, basis: 'time_and_volume', contributingSessions: [],
  },
  chest: {
    muscle: 'chest', recoveredPercent: 80, status: 'nearly', readyAtMs: CHEST_READY_AT,
    lastSessionEndMs: NOW - 1 * DAY_MS, lastSessionSets: 6, basis: 'time_and_volume', contributingSessions: [],
  },
  biceps: {
    muscle: 'biceps', recoveredPercent: 96, status: 'recovered', readyAtMs: null,
    lastSessionEndMs: NOW - 3 * DAY_MS, lastSessionSets: 6, basis: 'time_and_volume', contributingSessions: [],
  },
  triceps: {
    muscle: 'triceps', recoveredPercent: 100, status: 'no_recent_session', readyAtMs: null,
    lastSessionEndMs: null, lastSessionSets: null, basis: 'time_and_volume', contributingSessions: [],
  },
};
const RECOVERY_RESULT = {
  map: MAP_FIXTURE, nowMs: NOW, recoveryRating: 'average', habitualWeekdays: null, typicalStartMinute: 1080,
};

beforeEach(() => {
  jest.clearAllMocks();
  database.getAllWorkouts.mockResolvedValue([]);
  database.getCompletedWorkoutSets.mockResolvedValue([]);
  database.getLastTrainedPerMuscle.mockResolvedValue({});
  database.getRecentCheckins.mockResolvedValue([]);
  database.getRecentCompletedWorkouts.mockResolvedValue([]);
  database.getAllExercises.mockResolvedValue([]);
  resolveProgrammePosition.mockResolvedValue(null);
  loadMuscleRecovery.mockResolvedValue(RECOVERY_RESULT);
  loadPlannedSetsByRoutine.mockResolvedValue({});
  getPlanRoles.mockResolvedValue({});
  recommendNextWorkout.mockReturnValue({
    programmeNext: null, programmeNextLine: null, perSession: [],
  });
});

describe('the answer line (D214 Q7 = A)', () => {
  // RE-PINNED 2026-12-20 (third-round design X-013): the answer sentence panel is gone; each group header carries its count ("Still recovering · 1").
  test('counts from the map now live in the group headers, no sentence panel', async () => {
    const tree = await render();
    const all = texts(tree);
    expect(all).not.toContain('1 muscle still recovering, 1 nearly recovered, 1 recovered.');
    expect(all).toContain('Still recovering · 1');
    expect(all).toContain('Nearly recovered · 1');
    expect(all).toContain('Recovered · 1');
  });

  test('recoveryCounts and recoveryAnswerLine: every wording', () => {
    expect(recoveryCounts(MAP_FIXTURE)).toEqual({ recovering: 1, nearly: 1, recovered: 1 });
    expect(recoveryCounts(null)).toEqual({ recovering: 0, nearly: 0, recovered: 0 });
    expect(recoveryAnswerLine({ recovering: 4, nearly: 0, recovered: 8 })).toBe('4 muscles still recovering, 8 recovered.');
    expect(recoveryAnswerLine({ recovering: 4, nearly: 2, recovered: 8 })).toBe('4 muscles still recovering, 2 nearly recovered, 8 recovered.');
    expect(recoveryAnswerLine({ recovering: 1, nearly: 0, recovered: 0 })).toBe('1 muscle still recovering.');
    expect(recoveryAnswerLine({ recovering: 0, nearly: 2, recovered: 3 })).toBe('2 nearly recovered, 3 recovered.');
    expect(recoveryAnswerLine({ recovering: 0, nearly: 0, recovered: 8 })).toBe('All 8 muscles recovered.');
    expect(recoveryAnswerLine({ recovering: 0, nearly: 0, recovered: 1 })).toBe('1 muscle recovered.');
    expect(recoveryAnswerLine({ recovering: 0, nearly: 0, recovered: 0 })).toBeNull();
  });
});

describe('rows: order, text and accessibility labels (spec section 6)', () => {
  test('lists only muscles with a session in the last 14 days, recovering first then nearly then recovered', async () => {
    const tree = await render();
    const all = texts(tree);
    const quadsIdx = all.indexOf('Quads');
    const chestIdx = all.indexOf('Chest');
    const bicepsIdx = all.indexOf('Biceps');
    expect(quadsIdx).toBeGreaterThan(-1);
    expect(chestIdx).toBeGreaterThan(-1);
    expect(bicepsIdx).toBeGreaterThan(-1);
    expect(quadsIdx).toBeLessThan(chestIdx);
    expect(chestIdx).toBeLessThan(bicepsIdx);
    // triceps (no_recent_session) never gets its own row.
    expect(all).not.toContain('Triceps');
  });

  // Founder, 2026-09-26: the sentence per muscle read as a wall of text,
  // then "Investigate how JeFit does this". The rows are MuscleRecoveryList
  // (its own suite pins the anatomy); this suite pins that the section
  // feeds it: the card's sub-line carries "Estimated" for every percent
  // below it, each row's percent and meta line render, and the figure's
  // muscle tap opens that row's breakdown.
  test('a recovering row: name, "64% recovered" and the ready-by plus trained-ago meta line', async () => {
    const tree = await render();
    const all = texts(tree);
    // D214 plan 7.2: the sub-line says what the percents are estimated from.
    expect(all).toContain('Estimated from your workouts · last 14 days');
    // D214 RC-7 / plan 7.0 rule 4: a status word rides with every percent.
    expect(all).toContain('64% recovered');
    const ready = readyClause(QUADS_READY_AT, NOW);
    // RE-PINNED 2026-12-20 (design round 4, X-013): the meta row is two texts, the ready-by clause and "2 days ago".
    expect(all).toContain(`${ready.charAt(0).toUpperCase()}${ready.slice(1)}`);
    expect(all).toContain('2 days ago');
  });

  test('a nearly row: percent and meta line', async () => {
    const tree = await render();
    const all = texts(tree);
    expect(all).toContain('80% recovered');
    const ready = readyClause(CHEST_READY_AT, NOW);
    // RE-PINNED 2026-12-20 (design round 4, X-013): two texts, the ready-by clause and "1 day ago".
    expect(all).toContain(`${ready.charAt(0).toUpperCase()}${ready.slice(1)}`);
    expect(all).toContain('1 day ago');
  });

  test('D214 RC-19: the recovered muscles are one line of names until "Show details"; then a row reads "Ready now"', async () => {
    const tree = await render();
    const all = texts(tree);
    // RE-PINNED (LOC-866, F-432): the header is the label alone; the count lives in the answer line above.
    expect(all).toContain('Recovered · 1');
    // RE-PINNED 2026-12-20 (design round 4, X-013): the disclosure is a NavRow reading "Show all muscles"; its accessibility label is unchanged.
    expect(all).toContain('Show all muscles');
    expect(all).not.toContain('96% recovered');
    const link = tree.root.findAll((n) => n.props.accessibilityLabel === 'Show details for the recovered muscles' && typeof n.props.onPress === 'function')[0];
    await act(async () => { link.props.onPress(); });
    const open = texts(tree);
    expect(open).toContain('96% recovered');
    expect(open).toContain('Ready now');
    expect(open).toContain('3 days ago');
  });

  test('accessibility label carries the muscle, "estimated N percent recovered", the ready-by phrase and the trained-ago fact', async () => {
    const tree = await render();
    const expected = `Quads, ${RECOVERY_ESTIMATE_LABEL} 64 percent recovered, ${readyClause(QUADS_READY_AT, NOW)}, Trained 2 days ago`;
    const node = tree.root.findByProps({ accessibilityLabel: expected });
    expect(node).toBeTruthy();
    expect(node.props.accessibilityRole).toBe('button');
  });

  test('the section heading carries accessibilityRole="header"', async () => {
    const tree = await render();
    const header = tree.root.findByProps({ accessibilityRole: 'header', children: 'Recovery by muscle' });
    expect(header).toBeTruthy();
  });

  test('the body figure receives the recovery map, not the volume map, and the selected muscle', async () => {
    await render();
    expect(BodyDiagramHeatmap).toHaveBeenCalled();
    const props = BodyDiagramHeatmap.mock.calls[0][0];
    expect(props.recoveryByMuscle).toBe(MAP_FIXTURE);
    expect(props.selectedMuscle).toBeNull();
  });

  test('the caption is exact, and its (i) carries the percent\'s referent and thresholds (RC-7, RC-22)', async () => {
    const tree = await render();
    // RE-ANCHORED 2026-09-26 (founder order: plain English, docs/rules/plain-english.md)
    expect(texts(tree)).toContain(
      'Estimated from how long ago each muscle was last trained and how many sets it had, adjusted for your answer to ‘How’s your recovery?’ and your ratings. Not a measurement.',
    );
    expect(RECOVERY_PERCENT_NOTE).toBe(
      "The percent is how much of the tiredness from a muscle's last workout is estimated to have worn off. 90% counts as recovered and 75% as nearly there. A workout you rate as exhausting, or that leaves you sore or with joint discomfort, is estimated to take longer to recover.",
    );
  });
});

describe('the figure: a tap selects, opens the row and scrolls to it (D214 RC-12)', () => {
  const lastFigureProps = () => BodyDiagramHeatmap.mock.calls[BodyDiagramHeatmap.mock.calls.length - 1][0];

  test('a tap selects the muscle on the figure and opens its breakdown; a second tap closes it', async () => {
    const tree = await render();
    expect(texts(tree)).not.toContain('Based on');
    expect(typeof lastFigureProps().onMuscleTap).toBe('function');
    await act(async () => { lastFigureProps().onMuscleTap('quads'); });
    const open = texts(tree);
    expect(open).toContain('Based on');
    expect(open.filter((t) => t === 'Based on')).toHaveLength(1);
    expect(lastFigureProps().selectedMuscle).toBe('quads');
    await act(async () => { lastFigureProps().onMuscleTap('quads'); });
    expect(texts(tree)).not.toContain('Based on');
    expect(lastFigureProps().selectedMuscle).toBeNull();
  });

  test('a muscle with no row is SELECTED too (no more silence), and opens nothing', async () => {
    const tree = await render();
    await act(async () => { lastFigureProps().onMuscleTap('quads'); });
    await act(async () => { lastFigureProps().onMuscleTap('triceps'); });
    expect(lastFigureProps().selectedMuscle).toBe('triceps');
    expect(texts(tree)).not.toContain('Based on');
  });

  test('a recovered muscle chosen on the figure opens the Recovered group by itself', async () => {
    const tree = await render();
    expect(texts(tree)).not.toContain('96% recovered');
    await act(async () => { lastFigureProps().onMuscleTap('biceps'); });
    const open = texts(tree);
    expect(open).toContain('96% recovered');
    expect(open).toContain('Based on');
  });

  test('the tap scrolls the screen\'s ScrollView to the muscle\'s row, with headroom', async () => {
    const scrollTo = jest.fn();
    const scrollRef = { current: { getInnerViewRef: () => 'inner', scrollTo } };
    // Every host node with a ref reports a measured y of 480 inside the scroll content.
    const createNodeMock = () => ({ measureLayout: (inner, onSuccess) => { onSuccess(0, 480); } });
    const tree = await render({ scrollRef }, { createNodeMock });
    expect(scrollTo).not.toHaveBeenCalled();
    await act(async () => { lastFigureProps().onMuscleTap('quads'); });
    expect(scrollTo).toHaveBeenCalledTimes(1);
    expect(scrollTo).toHaveBeenCalledWith({ y: 480 - 16, animated: true });
    // A muscle with no row scrolls to the line that names it.
    await act(async () => { lastFigureProps().onMuscleTap('triceps'); });
    expect(scrollTo).toHaveBeenCalledTimes(2);
    expect(tree).toBeTruthy();
  });

  test('no ScrollView ref (Home\'s other uses) means no scroll and no error', async () => {
    await render();
    await act(async () => { lastFigureProps().onMuscleTap('quads'); });
  });

  test('scrollToNode: measures against the ScrollView\'s inner view and never goes above the top', () => {
    const scrollTo = jest.fn();
    const sv = { getInnerViewRef: () => 'inner', scrollTo };
    const node = { measureLayout: jest.fn((inner, ok) => ok(0, 5)) };
    expect(scrollToNode(sv, node, 16)).toBe(true);
    expect(node.measureLayout.mock.calls[0][0]).toBe('inner');
    expect(scrollTo).toHaveBeenCalledWith({ y: 0, animated: true });
    expect(scrollToNode(null, node)).toBe(false);
    expect(scrollToNode(sv, null)).toBe(false);
    expect(scrollToNode(sv, {})).toBe(false);
    expect(scrollToNode({ scrollTo }, node)).toBe(false);
  });
});

describe('the personal recovery learning (register D210)', () => {
  const ADJUSTED = {
    factor: 1.2, prior: 1, pairs: 24, reason: 'adjusted', pairsByMuscle: { quads: 24 },
  };

  test('the learning card shows whenever the loader returned a reading, including "still learning"', async () => {
    loadMuscleRecovery.mockResolvedValue({
      ...RECOVERY_RESULT,
      personal: {
        factor: 1, prior: 1, pairs: 3, reason: 'too_few', pairsByMuscle: {},
      },
    });
    const tree = await render({ sections: 'recovery' });
    await openRow(tree, 'Your recovery speed');
    expect(texts(tree)).toEqual(expect.arrayContaining(['Your recovery speed', 'Still learning']));
  });

  test('no reading (the learner was skipped or failed): no card, and the caption names the recovery answer', async () => {
    const tree = await render({ sections: 'recovery' });
    expect(texts(tree)).not.toContain('Your recovery speed');
    expect(texts(tree)).toContain(recoveryByMuscleCaption(null));
  });

  test('once the learned speed is in use, the caption and each breakdown name it', async () => {
    loadMuscleRecovery.mockResolvedValue({ ...RECOVERY_RESULT, personal: ADJUSTED });
    const tree = await render({ sections: 'recovery' });
    await openRow(tree, 'Your recovery speed');
    expect(texts(tree)).toContain(
      'Estimated from how long ago each muscle was last trained and how many sets it had, adjusted for your recovery speed (learned from your workouts) and your ratings. Not a measurement.',
    );
    // RE-ANCHORED D214 addendum 9 (census 0.7): "your first estimate", the
    // phrase the scale's own tick already uses ("First estimate").
    expect(texts(tree)).toContain('Slower than your first estimate');
    const quadsRow = tree.root.findAll((n) => typeof n.props.accessibilityLabel === 'string'
      && n.props.accessibilityLabel.startsWith('Quads,') && typeof n.props.onPress === 'function')[0];
    await act(async () => { quadsRow.props.onPress(); });
    expect(texts(tree)).toContain('Time, sets and your recovery speed');
  });

  test('recoveryByMuscleCaption: the answer until the learning has moved', () => {
    expect(recoveryByMuscleCaption({ ...ADJUSTED, reason: 'not_clear' })).toBe(recoveryByMuscleCaption(null));
    expect(recoveryByMuscleCaption(ADJUSTED)).toMatch(/your recovery speed \(learned from your workouts\) and your ratings/);
  });
});

describe('the line under the list names EVERY muscle with no row (replaces the Training-recency chips, D214 RC-17)', () => {
  test('muscles with no row are named, the dated ones with how long ago, the rest with the true 90-day window; no chips remain', async () => {
    // quads/chest/biceps are rows (MAP_FIXTURE); triceps IS in the map but as
    // 'no_recent_session'; hamstrings/calves are absent from the map entirely.
    database.getLastTrainedPerMuscle.mockResolvedValue({
      quads: NOW - 2 * DAY_MS,
      chest: NOW - 1 * DAY_MS,
      biceps: NOW - 3 * DAY_MS,
      triceps: NOW - 20 * DAY_MS,
      hamstrings: NOW - 25 * DAY_MS,
      calves: NOW - 40 * DAY_MS,
    });
    const tree = await render();
    const all = texts(tree);
    const line = all.find((t) => t.startsWith('No workout in the last 14 days:'));
    expect(line).toBeTruthy();
    expect(line).toContain('Triceps (20 days ago), Hamstrings (25 days ago), Calves (40 days ago)');
    expect(line).toMatch(/\(none in the last 90 days\)\.$/);
    // Muscles with a row are not named here.
    for (const name of ['Quads', 'Chest', 'Biceps']) expect(line).not.toContain(name);
    // The old chips and their heading are gone, and so is their icon.
    expect(all).not.toContain('Training recency');
    expect(all).not.toContain('How recently each muscle was trained.');
    expect(all).not.toContain('Trained 20 days ago');
  });

  test('every muscle has a row: no line', async () => {
    const full = {};
    for (const key of ['chest', 'back', 'front_delts', 'side_delts', 'rear_delts', 'biceps', 'triceps', 'forearms', 'quads', 'hamstrings', 'glutes', 'adductors', 'calves', 'abs', 'traps', 'neck', 'tibialis']) {
      full[key] = { muscle: key, recoveredPercent: 100, status: 'recovered', readyAtMs: null, lastSessionEndMs: NOW - DAY_MS, lastSessionSets: 4, basis: 'time_and_volume', contributingSessions: [] };
    }
    loadMuscleRecovery.mockResolvedValue({ ...RECOVERY_RESULT, map: full });
    const tree = await render();
    expect(texts(tree).some((t) => t.startsWith('No workout in the last 14 days:'))).toBe(false);
    expect(texts(tree)).toContain('Recovered · 17');
  });
});

describe('the "Next in your plan" card and the sessions still to do (D219 lane B4; D214 7.2 b)', () => {
  const SESSIONS = [
    { routineId: 'r-legs', name: 'Legs', state: 'outstanding', order: 0 },
    { routineId: 'r-push', name: 'Push', state: 'outstanding', order: 1 },
  ];
  // The names come from the programme position's own sessions (the card
  // looks them up itself), so these two sessions carry the spec's own names.
  const SESSIONS_AB = [
    { routineId: 'r-legs', name: 'Upper A', state: 'outstanding', order: 0 },
    { routineId: 'r-push', name: 'Lower B', state: 'outstanding', order: 1 },
  ];
  const NEXT = (over = {}) => ({
    programmeNext: { routineId: 'r-legs' },
    programmeNextLine: null,
    perSession: [],
    ...over,
  });
  const limitingEntry = (routineId, over = {}) => ({
    routineId,
    readinessNow: {
      verdict: 'not_yet', minPercent: 60, limitingMuscle: 'back', limitingReadyAtMs: NOW + DAY_MS, evidence: true,
      muscles: [{ muscle: 'back', plannedSets: 8, recoveredPercent: 60, status: 'recovering' }],
      ...over,
    },
  });
  // The card's own session reads its planned sets: chest, quads and biceps have a session behind them, triceps does not.
  const UPPER_A_SETS = { chest: 6, quads: 8, biceps: 4, triceps: 4 };

  // Design 5.2 and the lane A6 re-pin: nothing recommends another session or ranks sessions by
  // readiness; the card replaced the next-workout sentence, so that sentence is gone for good.
  test('the next-workout sentence is gone (the card replaced it): no export, and no " is next" sentence is ever printed', async () => {
    const mod = require('../ReadinessCards');
    expect(mod.buildNextWorkoutSentence).toBeUndefined();
    resolveProgrammePosition.mockResolvedValue({ nextSession: { routineId: 'r-legs' }, sessions: SESSIONS_AB });
    loadPlannedSetsByRoutine.mockResolvedValue({ 'r-legs': UPPER_A_SETS });
    recommendNextWorkout.mockReturnValue(NEXT({
      programmeNextLine: 'Back is estimated 60% recovered, ready by tomorrow.',
      perSession: [limitingEntry('r-legs')],
    }));
    const all = texts(await render());
    expect(all.some((t) => / is next[:.]/.test(t))).toBe(false);
    expect(all.some((t) => /the least recovered of the muscles it trains/.test(t))).toBe(false);
  });

  test('is absent when there is no active block (and no "Next workout" block exists any more)', async () => {
    resolveProgrammePosition.mockResolvedValue(null);
    const tree = await render();
    const all = texts(tree);
    expect(all).not.toContain('Next workout');
    expect(all.some((t) => /^Next in your plan/.test(t))).toBe(false);
    expect(all).not.toContain('Still to do this plan week');
  });

  test('is absent when the block has no outstanding session and the week is not resolved', async () => {
    resolveProgrammePosition.mockResolvedValue({ nextSession: null, sessions: SESSIONS });
    const tree = await render();
    expect(texts(tree)).not.toContain('Still to do this plan week');
    expect(texts(tree).some((t) => /^Next in your plan/.test(t))).toBe(false);
    expect(recommendNextWorkout).not.toHaveBeenCalled();
  });

  test('is absent for a finished block awaiting the athlete\'s decision (Home says "choose what comes after this block")', async () => {
    resolveProgrammePosition.mockResolvedValue({
      nextSession: { routineId: 'r-legs' }, sessions: SESSIONS, recoveryState: { awaitingDecision: true },
    });
    const tree = await render();
    expect(texts(tree).some((t) => /^Next in your plan/.test(t))).toBe(false);
  });

  test('never prints a swap reason (D219): a result still carrying the old recommended/reason fields shows only the plan\'s own next session', async () => {
    resolveProgrammePosition.mockResolvedValue({ nextSession: { routineId: 'r-legs' }, sessions: SESSIONS });
    const SWAP_REASON = 'Legs is next in your plan. Quads are estimated 64% recovered, ready by Thursday. Push is ready now.';
    recommendNextWorkout.mockReturnValue({
      programmeNext: { routineId: 'r-legs' },
      // The pre-D219 module's swap answer. Whatever a caller hands the
      // screen, it names the plan's next session and nothing else.
      recommended: { routineId: 'r-push' },
      reason: SWAP_REASON,
      programmeNextLine: 'Quads are estimated 64% recovered, ready by Thursday.',
      perSession: [],
    });
    const tree = await render();
    const all = texts(tree);
    expect(all).not.toContain(SWAP_REASON);
    expect(all.some((t) => /is next in your plan|Push is ready now/.test(t))).toBe(false);
    // What it prints instead: the plan's own next session, as the card's title.
    expect(all).toContain('Next in your plan: Legs');
    expect(all.some((t) => /Next in your plan: Push/.test(t))).toBe(false);
  });

  // The one authority (founder R8): the card names position.nextSession, whatever
  // the readiness says and whatever the recommendation module returns.
  test('the card names the plan\'s own next session, even when another session is more recovered (one number everywhere with Home)', async () => {
    resolveProgrammePosition.mockResolvedValue({ nextSession: { routineId: 'r-legs' }, sessions: SESSIONS_AB });
    loadPlannedSetsByRoutine.mockResolvedValue({ 'r-legs': UPPER_A_SETS, 'r-push': { biceps: 8 } });
    recommendNextWorkout.mockReturnValue(NEXT({ programmeNext: { routineId: 'r-push' } }));
    const tree = await render();
    const all = texts(tree);
    expect(all).toContain('Next in your plan: Upper A');
    expect(all.some((t) => /Next in your plan: Lower B/.test(t))).toBe(false);
  });

  test('the card: the session\'s muscles, each one\'s own estimate, and when every muscle with a session behind it is estimated recovered', async () => {
    resolveProgrammePosition.mockResolvedValue({ nextSession: { routineId: 'r-legs' }, sessions: SESSIONS_AB });
    loadPlannedSetsByRoutine.mockResolvedValue({ 'r-legs': UPPER_A_SETS });
    recommendNextWorkout.mockReturnValue(NEXT());
    const tree = await render();
    await openRow(tree, 'Muscle by muscle');
    const all = texts(tree);
    expect(all).toContain('Next in your plan: Upper A');
    expect(all).toContain('Chest, quads, biceps and triceps.');
    // Each muscle's own readiness, by a part of the day, from the map's own ready times.
    // RE-PINNED (LOC-866, F-432): "estimated recovered" is said once, as the heading over the rows; each row
    // shows only its own figure ("by tomorrow morning", "now"). The whole sentence is the row's spoken name.
    expect(all).toContain('Estimated recovered');
    expect(all.filter((t) => /^estimated recovered/.test(t))).toEqual([]);
    expect(all).toContain(readyByClause(CHEST_READY_AT, NOW));
    expect(all).toContain(readyByClause(QUADS_READY_AT, NOW));
    expect(all).toContain('now'); // biceps: recovered
    const spoken = tree.root.findAll((n) => typeof n.type === 'string' && typeof n.props?.accessibilityLabel === 'string').map((n) => n.props.accessibilityLabel);
    expect(spoken).toContain(`Chest, ${recoveredPhrase(CHEST_READY_AT, NOW)}`);
    expect(all).toContain('No recent workout on triceps.'); // RC-5: never called recovered
    // The session line reads the LATEST muscle (quads, two days out), and says what has no session behind it.
    // RE-ANCHORED D224: the card's one clause (by a weekday and part of the day).
    const clause = readyByClause(QUADS_READY_AT, NOW);
    expect(all).toContain(`Chest, Quads and Biceps: estimated recovered ${clause}. No recent workout on Triceps.`);
    // It comes first in the block: before the heading, the answer line and the rows.
    expect(all.indexOf('Next in your plan: Upper A')).toBeLessThan(all.indexOf('Recovery by muscle'));
  });

  test('D214 RC-5: no recent session on any muscle it trains says exactly that, never "every muscle ... recovered"', async () => {
    resolveProgrammePosition.mockResolvedValue({ nextSession: { routineId: 'r-legs' }, sessions: SESSIONS_AB });
    loadPlannedSetsByRoutine.mockResolvedValue({ 'r-legs': { triceps: 8 } });
    recommendNextWorkout.mockReturnValue(NEXT());
    const tree = await render();
    const all = texts(tree);
    expect(all).toContain('No recent workout on the muscles Upper A trains.');
    expect(all.some((t) => /Every muscle in it/.test(t))).toBe(false);
  });

  test('the plan week is complete: next week\'s first session, labelled as such, with its own planned sets read', async () => {
    resolveProgrammePosition.mockResolvedValue({
      nextSession: null, weekResolved: true,
      sessions: [
        { routineId: 'r-push', name: 'Lower B', state: 'completed', order: 1 },
        { routineId: 'r-legs', name: 'Upper A', state: 'completed', order: 0 },
      ],
    });
    loadPlannedSetsByRoutine.mockResolvedValue({ 'r-legs': UPPER_A_SETS });
    const tree = await render();
    expect(texts(tree)).toContain('Next in your plan, when the plan week turns on Monday: Upper A');
    expect(loadPlannedSetsByRoutine).toHaveBeenCalledWith(['r-legs'], expect.any(Function));
    // Nothing is still to do, so no "Still to do" list, and no recommendation was asked for.
    expect(texts(tree)).not.toContain('Still to do this plan week');
    expect(recommendNextWorkout).not.toHaveBeenCalled();
  });

  test('is quiet about a session whose planned sets could not be read: its name, and no estimate to state', async () => {
    resolveProgrammePosition.mockResolvedValue({ nextSession: { routineId: 'r-legs' }, sessions: SESSIONS });
    loadPlannedSetsByRoutine.mockResolvedValue({ 'r-legs': null });
    recommendNextWorkout.mockReturnValue(NEXT());
    const tree = await render();
    const all = texts(tree);
    expect(all).toContain('Next in your plan: Legs');
    expect(all.some((t) => /^Every muscle in it|^No recent workout on the muscles/.test(t))).toBe(false);
  });

  test('a muscle line opens its detail: the muscle\'s own clock, which differs from back\'s, as an estimate', async () => {
    resolveProgrammePosition.mockResolvedValue({ nextSession: { routineId: 'r-legs' }, sessions: SESSIONS_AB });
    loadPlannedSetsByRoutine.mockResolvedValue({ 'r-legs': UPPER_A_SETS });
    recommendNextWorkout.mockReturnValue(NEXT());
    // RE-ANCHORED 2026-10-11 (founder: "FOLLOW THE STYLE IN THE APP!!!! ... No pills or anything
    // else!"): the usual times are two label and value rows, the muscle's own and back's.
    const clockNode = (tree) => tree.root.findAll((n) => typeof n.type === 'string' && /^Usually takes, /.test(n.props.accessibilityLabel || ''));
    const tree = await render();
    await openRow(tree, 'Muscle by muscle');
    expect(clockNode(tree)).toHaveLength(0);
    const line = tree.root.findAll((n) => typeof n.type === 'string' && /^Biceps, estimated recovered now/.test(n.props.accessibilityLabel || ''))[0];
    expect(line.props.accessibilityRole).toBe('button');
    await act(async () => { line.props.onPress(); });
    const all = plainTexts(tree);
    expect(clockNode(tree).length).toBeGreaterThan(0);
    // RE-ANCHORED D224: the usual time to read as ready, in hours.
    expect(all).toContain('About 43 hours after 6 sets');
    expect(all).toContain('Back usually takes');
    expect(all).toContain('About 54 hours');
    expect(clockLine('biceps')).toMatch(/^Biceps are usually estimated ready about 43 hours \(range 32 to 54 hours\)/);
    expect(clockLine('biceps')).toMatch(/Muscles differ: back is usually estimated ready about 54 hours/);
    // Tapping again closes it.
    await act(async () => { line.props.onPress(); });
    expect(clockNode(tree)).toHaveLength(0);
  });

  test('a muscle the plan raised carries its role on the card, and the founder\'s case reads inside the focus range on its row and detail', async () => {
    getPlanRoles.mockResolvedValue({ biceps: 'focus' });
    resolveProgrammePosition.mockResolvedValue({ nextSession: { routineId: 'r-legs' }, sessions: SESSIONS_AB });
    loadPlannedSetsByRoutine.mockResolvedValue({ 'r-legs': UPPER_A_SETS });
    recommendNextWorkout.mockReturnValue(NEXT());
    // 27 weekly biceps sets this week: 20 curls and 14 rows at half credit.
    database.getAllExercises.mockResolvedValue([
      { id: 'curl', name: 'Curl', primaryMuscle: 'biceps', secondaryMuscles: [] },
      { id: 'row', name: 'Row', primaryMuscle: 'back', secondaryMuscles: ['biceps'] },
    ]);
    const setRow = (exerciseId, i) => ({ id: `${exerciseId}${i}`, workoutId: 'w1', exerciseId, createdAt: NOW, setType: 'straight' });
    database.getCompletedWorkoutSets.mockResolvedValue([
      ...Array.from({ length: 20 }, (_, i) => setRow('curl', i)),
      ...Array.from({ length: 14 }, (_, i) => setRow('row', i)),
    ]);
    const tree = await render();
    await openRow(tree, 'Muscle by muscle');
    // The card's own line for the muscle says why it matters.
    expect(texts(tree)).toContain('Focus: you picked biceps to bring up.');
    // The row's own muted line carries the reason with this week's sets (the recovered group opens on a figure tap).
    await act(async () => { BodyDiagramHeatmap.mock.calls[BodyDiagramHeatmap.mock.calls.length - 1][0].onMuscleTap('biceps'); });
    await flush();
    const all = plainTexts(tree);
    expect(all).toContain('Biceps are your focus this block. 27 sets a week is the higher range for a focus (20 to 30).');
    // RE-ANCHORED 2026-10-11: the week as label and value rows, in plain words.
    expect(all).toContain('27');
    expect(all).toContain('20 as the main muscle, 14 from other exercises that help it (each counted as half)');
    expect(all).toContain('Higher range for a focus');
    expect(all).toContain('20 to 30 sets a week');
    expect(all.join(' | ')).not.toMatch(/too much|overtrain|near the limit/i);
  });

  // RE-ANCHORED D214 addendum 9 (V3): "Still to do this plan week". The rows are
  // the PLAN week's outstanding sessions (position.sessions), which can lag the
  // calendar, and the card above names the same week "in week 2 of your plan".
  //
  // RE-PINNED D219 lane A6 (design 00-AUDIT-AND-PLAN.md section 5.2: "the
  // rows stay as the plan's list with no readiness and no ranking"). The rows
  // used to print each session's readiness ("Upper A · estimated ready by
  // tomorrow", then "(Back 60% recovered)"), which is the information a
  // person would use to pick a different session. They are now the plan's
  // list, the session's name only, in the plan's order.
  test('"Still to do this plan week": one row per outstanding session, the session\'s name only, in plan order, no readiness (D219)', async () => {
    resolveProgrammePosition.mockResolvedValue({ nextSession: { routineId: 'r-legs' }, sessions: SESSIONS_AB });
    recommendNextWorkout.mockReturnValue(NEXT({
      programmeNextLine: 'Back is estimated 60% recovered, ready by tomorrow.',
      perSession: [
        limitingEntry('r-legs'),
        limitingEntry('r-push', { minPercent: 37, limitingMuscle: 'glutes', limitingReadyAtMs: NOW + 3 * DAY_MS, muscles: [{ muscle: 'glutes', plannedSets: 6, recoveredPercent: 37, status: 'recovering' }] }),
      ],
    }));
    const tree = await render();
    const all = texts(tree);
    expect(all).toContain('Still to do this plan week');
    // Each row is its session's name and nothing else.
    expect(all).toContain('Upper A');
    expect(all).toContain('Lower B');
    // No row carries a readiness clause or a limiting-muscle clause.
    expect(all.some((t) => /^(Upper A|Lower B) ·/.test(t))).toBe(false);
    expect(all).not.toContain('(Back 60% recovered)');
    expect(all).not.toContain('(Glutes 37% recovered)');
    expect(all.some((t) => /^Lower B/.test(t) && /ready|recovered|estimated/.test(t))).toBe(false);
    // The whole row is the spoken label, and it is just the name.
    const spoken = tree.root.findAll((n) => typeof n.type === 'string' && n.props?.accessibilityLabel === 'Upper A');
    expect(spoken).toHaveLength(1);
    // The plan's order (Upper A before Lower B), after the answer block and
    // before the figure's list.
    expect(all.indexOf('Upper A')).toBeLessThan(all.indexOf('Lower B'));
    expect(all.indexOf('Still to do this plan week')).toBeLessThan(all.indexOf('Upper A'));
    expect(all.indexOf('Lower B')).toBeLessThan(all.findIndex((x) => x.startsWith('Still recovering')));
  });

  test('buildStillToDoRows: the plan\'s list, names only, whatever each session\'s readiness (ready, not ready, no evidence, unknown)', () => {
    const rec = {
      routineNamesById: { a: 'Upper A', b: 'Lower B', c: 'Push', d: 'Pull', e: 'Legs' },
      perSession: [
        { routineId: 'a', readinessNow: { verdict: 'ready', minPercent: 100, limitingMuscle: null, evidence: false, muscles: [{ muscle: 'quads', status: 'no_recent_session', recoveredPercent: 100 }] } },
        { routineId: 'b', readinessNow: null },
        { routineId: 'c', readinessNow: { verdict: 'ready', minPercent: 100, limitingMuscle: null, evidence: true, muscles: [{ muscle: 'chest', status: 'recovered', recoveredPercent: 94 }, { muscle: 'triceps', status: 'no_recent_session', recoveredPercent: 100 }] } },
        { routineId: 'd', readinessNow: { verdict: 'ready', minPercent: 100, limitingMuscle: null, evidence: false, muscles: [] } },
        { routineId: 'e', readinessNow: { verdict: 'not_yet', minPercent: 20, limitingMuscle: 'quads', limitingReadyAtMs: NOW + 3 * DAY_MS, evidence: true, muscles: [{ muscle: 'quads', status: 'recovering', recoveredPercent: 20 }] } },
      ],
    };
    const rows = buildStillToDoRows(rec, NOW);
    expect(rows.map((r) => r.text)).toEqual(['Upper A', 'Lower B', 'Push', 'Pull', 'Legs']);
    expect(rows.map((r) => r.routineId)).toEqual(['a', 'b', 'c', 'd', 'e']);
    // No readiness, no figure and no ranking word on any row.
    for (const row of rows) expect(row.text).not.toMatch(/ready|recover|estimate|%|\u00b7|\(/i);
    expect(buildStillToDoRows(null, NOW)).toEqual([]);
  });

  test('buildStillToDoRows: rows keep the order they are given (plan order), never re-sorted by how recovered a session is', () => {
    const readyEntry = { verdict: 'ready', minPercent: 100, limitingMuscle: null, evidence: true, muscles: [{ muscle: 'chest', status: 'recovered', recoveredPercent: 100 }] };
    const notYetEntry = { verdict: 'not_yet', minPercent: 20, limitingMuscle: 'quads', limitingReadyAtMs: NOW + 3 * DAY_MS, evidence: true, muscles: [{ muscle: 'quads', status: 'recovering', recoveredPercent: 20 }] };
    const names = { a: 'Upper A', b: 'Lower B' };
    // The least recovered session first, the most recovered second.
    expect(buildStillToDoRows({ routineNamesById: names, perSession: [{ routineId: 'a', readinessNow: notYetEntry }, { routineId: 'b', readinessNow: readyEntry }] }, NOW).map((r) => r.text))
      .toEqual(['Upper A', 'Lower B']);
    // And the other way round.
    expect(buildStillToDoRows({ routineNamesById: names, perSession: [{ routineId: 'a', readinessNow: readyEntry }, { routineId: 'b', readinessNow: notYetEntry }] }, NOW).map((r) => r.text))
      .toEqual(['Upper A', 'Lower B']);
  });

  test('buildStillToDoRows: a session with no name reads "Session"', () => {
    const rows = buildStillToDoRows({ routineNamesById: {}, perSession: [{ routineId: 'x', readinessNow: null }] }, NOW);
    expect(rows.map((r) => r.text)).toEqual(['Workout']);
  });

  test('calls loadPlannedSetsByRoutine with only the outstanding routine ids, and recommendNextWorkout with the loaded map', async () => {
    resolveProgrammePosition.mockResolvedValue({ nextSession: { routineId: 'r-legs' }, sessions: SESSIONS });
    await render();
    expect(loadPlannedSetsByRoutine).toHaveBeenCalledWith(['r-legs', 'r-push'], expect.any(Function));
    const call = recommendNextWorkout.mock.calls[0][0];
    expect(call.sessions).toBe(SESSIONS);
    expect(call.recoveryMap).toBe(MAP_FIXTURE);
    expect(call.routineNamesById).toEqual({ 'r-legs': 'Legs', 'r-push': 'Push' });
  });
});

describe('states: first load, day zero, and a failed read (D214 RC-24, RC-25, RC-33)', () => {
  test('first load: skeletons fill the card slots until the reads have landed, and no section is claimed yet', async () => {
    let release;
    loadMuscleRecovery.mockImplementation(() => new Promise((resolve) => { release = () => resolve(RECOVERY_RESULT); }));
    let tree;
    await act(async () => { tree = create(<ReadinessCards userId="u1" sections="recovery" />); });
    await act(async () => { for (let i = 0; i < 20; i++) await Promise.resolve(); });
    const loading = tree.root.findAll((n) => n.props?.accessibilityRole === 'progressbar' && n.props?.accessibilityLabel === 'Loading');
    expect(loading.length).toBeGreaterThan(0);
    expect(texts(tree)).not.toContain('Recovery by muscle');
    expect(texts(tree).some((t) => /to go: First workout/.test(t))).toBe(false);
    await act(async () => { release(); });
    await flush();
    expect(texts(tree)).toContain('Recovery by muscle');
    expect(tree.root.findAll((n) => n.props?.accessibilityRole === 'progressbar' && n.props?.accessibilityLabel === 'Loading')).toHaveLength(0);
  });

  test("day zero: the figure and \"Each muscle's recovery shows here after your first session.\"", async () => {
    const empty = {};
    for (const key of ['chest', 'back', 'quads']) {
      empty[key] = { muscle: key, recoveredPercent: 100, status: 'no_recent_session', readyAtMs: null, lastSessionEndMs: null, lastSessionSets: null, basis: 'time_and_volume', contributingSessions: [] };
    }
    loadMuscleRecovery.mockResolvedValue({ ...RECOVERY_RESULT, map: empty });
    const tree = await render();
    const all = texts(tree);
    expect(all).toContain("Each muscle's recovery shows here after your first workout.");
    expect(BodyDiagramHeatmap).toHaveBeenCalled();
    // No answer line to print, and no list of 17 names at day zero.
    expect(all.some((t) => /still recovering|nearly recovered|^\d+ recovered/.test(t))).toBe(false);
    expect(all.some((t) => t.startsWith('No workout in the last 14 days:'))).toBe(false);
  });

  test('trained before, nothing in the window: says so plainly instead of "after your first session"', async () => {
    const empty = { chest: { muscle: 'chest', recoveredPercent: 100, status: 'no_recent_session', readyAtMs: null, lastSessionEndMs: null, lastSessionSets: null, basis: 'time_and_volume', contributingSessions: [] } };
    loadMuscleRecovery.mockResolvedValue({ ...RECOVERY_RESULT, map: empty });
    database.getLastTrainedPerMuscle.mockResolvedValue({ chest: NOW - 40 * DAY_MS });
    const tree = await render();
    const all = texts(tree);
    expect(all).toContain('No workout in the last 14 days, so there is no estimate to show.');
    expect(all).not.toContain("Each muscle's recovery shows here after your first workout.");
    expect(all).not.toContain("Each muscle's recovery shows here after your first session.");
  });

  test("a rejected read prints \"Couldn't load the estimate just now.\" under the heading and LOGS it (no silent catch)", async () => {
    loadMuscleRecovery.mockRejectedValue(new Error('boom'));
    const tree = await render();
    const all = texts(tree);
    expect(all).toContain('Recovery by muscle');
    expect(all).toContain("Couldn't load the estimate just now.");
    expect(BodyDiagramHeatmap).not.toHaveBeenCalled();
    expect(logError).toHaveBeenCalledWith('ReadinessCards.loadMuscleRecovery', expect.any(Error), { userId: 'u1' });
  });

  test('a degraded loader (a core read failed) says the same and logs, never an all-clear', async () => {
    loadMuscleRecovery.mockResolvedValue({ ...RECOVERY_RESULT, degraded: true });
    const tree = await render();
    expect(texts(tree)).toContain("Couldn't load the estimate just now.");
    expect(texts(tree).some((t) => /still recovering|recovered\./.test(t))).toBe(false);
    expect(logError).toHaveBeenCalledWith('ReadinessCards.loadMuscleRecovery', expect.any(Error), { userId: 'u1' });
  });
});

describe('loader failure: the estimate says so, the ratings stay intact', () => {
  test('loadMuscleRecovery rejecting leaves the ratings rows readable and logs, without crashing', async () => {
    loadMuscleRecovery.mockRejectedValue(new Error('boom'));
    database.getAllWorkouts.mockResolvedValue([
      { id: 'w1', isCompleted: true, setCount: 1, startedAt: NOW, endedAt: NOW, soreness24hBefore: 2, fatigueLevel: 2, jointDiscomfort: 1 },
      { id: 'w2', isCompleted: true, setCount: 1, startedAt: NOW - 60000, endedAt: NOW - 60000, soreness24hBefore: 2, fatigueLevel: 2, jointDiscomfort: 1 },
    ]);
    const tree = await render();
    const all = texts(tree);
    // The ratings (an unrelated reader in the same load()) are unaffected:
    // two rated sessions is enough for a real averaged value.
    expect(all.some((t) => /not rated yet/.test(t))).toBe(false);
    expect(all).toContain('Fatigue after workouts · mild (2.0 of 5)');
    expect(logError).toHaveBeenCalledWith('ReadinessCards.loadMuscleRecovery', expect.any(Error), { userId: 'u1' });
  });

  test('resolveProgrammePosition rejecting drops only the next-workout parts, keeping the rows and figure', async () => {
    resolveProgrammePosition.mockRejectedValue(new Error('boom'));
    const tree = await render();
    const all = texts(tree);
    expect(all).toContain('Recovery by muscle');
    expect(all).toContain('Quads');
    expect(all.some((t) => / is next/.test(t))).toBe(false);
    expect(all).not.toContain('Still to do this plan week');
    expect(logError).toHaveBeenCalledWith('ReadinessCards.loadRecoveryRecommendation', expect.any(Error), { userId: 'u1' });
  });
});

describe('source guards (D214)', () => {
  const read = (file) => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
  const strip = (src) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  // D219 lane B4: the card, its model and the muscle detail are Recovery copy too.
  const FILES = [
    'ReadinessCards.js', 'MuscleRecoveryList.js', 'RecoveryLearningCard.js', 'FatigueTrendCard.js',
    'NextInPlanCard.js', '../lib/recovery/nextInPlan.js', '../lib/recovery/muscleDetail.js',
  ];

  test('every ${percent} template line in the section\'s files also names RECOVERY_ESTIMATE_LABEL or "estimated"', () => {
    // The rows moved to MuscleRecoveryList.js (D201 addendum 9); the law
    // covers both files, and the rows file must still carry the percent.
    let total = 0;
    for (const file of ['ReadinessCards.js', 'MuscleRecoveryList.js']) {
      const src = read(file);
      const percentLines = src.split('\n').filter((l) => l.includes('${percent}'));
      total += percentLines.length;
      for (const line of percentLines) expect(line).toMatch(/RECOVERY_ESTIMATE_LABEL|estimated/i);
    }
    expect(total).toBeGreaterThan(0);
    const rows = read('MuscleRecoveryList.js');
    expect(rows.includes('${percent}')).toBe(true);
    expect(rows).toMatch(/Estimated|estimated/);
  });

  test('"estimated" is on every recovery percent the screen prints: each sentence template with "% recovered" says estimated, and the rows sit under the "Estimated from your sessions" sub-line', () => {
    // D219: the card's own sentence templates live in nextInPlan.js now.
    const cards = strip(read('ReadinessCards.js'));
    const printed = [cards, strip(read('../lib/recovery/nextInPlan.js'))].join('\n').split('\n')
      .filter((l) => /% recovered/.test(l) && /`/.test(l));
    expect(printed.length).toBeGreaterThan(0);
    for (const line of printed) expect(line).toMatch(/estimated/i);
    expect(cards).toContain('Estimated from your workouts · last 14 days');
  });

  // D219 lane B4 (founder R8, "one number everywhere with Home"): the card is built from the
  // programme position, the one next-session authority Home reads, and never from the
  // recommendation module's pick or from how recovered each session is.
  test('D219 B4: the card reads position.nextSession like Home does, and is handed no recommendation', () => {
    const cards = strip(read('ReadinessCards.js'));
    const home = strip(read('../screens/HomeScreen.js'));
    expect(cards).toContain('const position = await resolveProgrammePosition(userId);');
    expect(cards).toMatch(/buildNextInPlanCard\(\{\s*position,\s*plannedSetsByRoutine,\s*recoveryMap: recoveryLoad\.map,/);
    expect(cards).not.toMatch(/buildNextInPlanCard\(\{[^}]*(result|recommendation|programmeNext)/);
    expect(home).toContain('const next = position?.nextSession ?? null;');
    const model = strip(read('../lib/recovery/nextInPlan.js'));
    expect(model).toContain('position.nextSession');
    expect(model).not.toMatch(/recommendNextWorkout|readinessAtProjected|limitingMuscle/);
  });

  test('no amber on the screen: none of the Recovery files reads the accent family or the warning token (D214 plan 7.0 rule 3)', () => {
    for (const file of FILES) {
      const code = strip(read(file));
      expect(code).not.toMatch(/colors\.(primary|primaryBg|primaryFill|primaryDim|onPrimary|warning|warningBg)\b/);
    }
    const screen = strip(fs.readFileSync(path.join(__dirname, '..', '..', 'screens', 'RecoveryScreen.js'), 'utf8'));
    expect(screen).not.toMatch(/colors\.(primary|primaryBg|primaryFill|primaryDim|onPrimary|warning|warningBg)\b/);
  });

  test('D204: nothing on the screen tells the athlete to train, rest, push, hold, lighten or monitor themselves', () => {
    // Word-bounded (the plain words contain "shoulder"). The 'keep' verb is
    // excluded from the pattern because "Keep" is Home's own control, not here.
    const INSTRUCTS = /\b(you should|should|consider|try to|make sure|take it easy|go lighter|lighter (day|week)|rest (more|up|day)|push (your|the|through)|hold your|pay attention|worth paying|needs? more attention|keep an eye|watch (your|for)|monitor|be careful|avoid|focus on|ease (in|off|back)|train (more|less|harder|lighter)|deload)\b/i;
    const screen = fs.readFileSync(path.join(__dirname, '..', '..', 'screens', 'RecoveryScreen.js'), 'utf8');
    for (const src of [...FILES.map(read), screen]) {
      const code = strip(src);
      // Strings only: the copy a person reads.
      const strings = (code.match(/'(?:[^'\\\n]|\\.)*'|`(?:[^`\\]|\\.)*`/g) || []).join('\n');
      expect(strings).not.toMatch(INSTRUCTS);
    }
  });

  test('no em dash anywhere in the Recovery copy', () => {
    for (const file of FILES) expect(strip(read(file))).not.toMatch(/—/);
  });

  test('no silent catch: every catch in ReadinessCards logs through logError', () => {
    const code = strip(read('ReadinessCards.js'));
    expect(code).not.toMatch(/catch \(_\) \{\s*\}/);
    const catches = code.match(/catch \((\w+)\) \{[\s\S]*?\n\s{6,}\}/g) || [];
    expect(catches.length).toBeGreaterThan(5);
    for (const c of catches) expect(c).toMatch(/logError\(/);
  });

  test('the figure is rendered directly in the section, never inside a second Card (it is its own card)', () => {
    const code = strip(read('ReadinessCards.js'));
    expect(code).not.toMatch(/<Card[\s>][\s\S]{0,400}<BodyDiagramHeatmap/);
    expect(code).toMatch(/<BodyDiagramHeatmap/);
  });
});
