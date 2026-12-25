/**
 * LOC-866 (LOC-855 piece 9), register rows F-139 and F-122 (the history half).
 *
 * Pins, against the REAL screen (only the data reads, the native haptics and the
 * header title are mocked):
 *  - F-139, RE-PINNED (LOC-978, render pass 2): the screen is called "Coaching history", as the approved
 *    decision frame names the row that opens it (HELD.title); the Coach home row stays "Past decisions";
 *  - F-139: a decision line reads as the Coaching decision screen reads the same
 *    event ("2 more sets for each muscle that can take them", "Pull back 1 set per muscle group",
 *    "Take a recovery week", the signed calorie figure), not "More work added this
 *    week" / "Volume pulled back this week" / "A lighter week this week"; a week saved
 *    with no usable set count says only the training card's own title (RE-PINNED 25 Dec 2026: it said "More sets for
 *    each muscle that can take them", a change the decision screen may never have drawn);
 *  - F-139: the week header opens that week's decision (CoachOutput with { weekStart }),
 *    so the Coach home's old direct door to a past decision is kept;
 *  - F-122: a "How your coach decides" row ends the screen and opens Methodology with
 *    source "held_decisions";
 *  - the footer count stays grammatical ("1 decision across 1 week").
 * The fail-closed read behaviour is pinned in CoachHeldHistoryScreen.failClosed.test.js.
 * Each test is written to fail against the screen it replaces.
 */
import { create, act } from 'react-test-renderer';

jest.mock('../../store/useAppStore', () => ({ __esModule: true, default: jest.fn() }));
jest.mock('zustand/react/shallow', () => ({ useShallow: (fn) => fn }));
jest.mock('react-native-safe-area-context', () => ({ SafeAreaView: ({ children }) => children }));
jest.mock('expo-haptics', () => ({ selectionAsync: jest.fn(), impactAsync: jest.fn(), notificationAsync: jest.fn(), ImpactFeedbackStyle: {}, NotificationFeedbackType: {} }));
jest.mock('../../components/BackHeader', () => ({ title }) => {
  const React = require('react');
  const { Text } = require('react-native');
  return React.createElement(Text, { accessibilityRole: 'header' }, `HEADER:${title}`);
});
jest.mock('../../components/EngineLog', () => () => null);
jest.mock('../../components/Skeleton', () => ({ SkeletonCard: () => null }));
jest.mock('../../lib/errorLog', () => ({ logError: jest.fn() }));
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(() => Promise.resolve('unspecified')),
}));
jest.mock('../../lib/database', () => ({
  getCoachOutputHistory: jest.fn(),
  getOpenEdPatternFlag: jest.fn(),
  getCurrentMesocycleWeek: jest.fn(async () => null),
  getNextMesocycleWeek: jest.fn(async () => null),
  getUserBodyProfile: jest.fn(async () => null),
}));
jest.mock('../../lib/checkinPlan', () => ({ resolveCheckinPlan: jest.fn(async () => null), checkinWithheld: () => false }));

jest.mock('../../lib/coachSetStepFacts', () => ({ readSetStepFacts: jest.fn(async () => new Map()) }));
jest.mock('../../lib/maintenanceInputs', () => ({ readMaintenanceInputs: jest.fn(async () => ({})) }));
jest.mock('../../lib/effectiveMaintenanceService', () => ({ normaliseMaintenanceInputs: (x) => x }));

import useAppStore from '../../store/useAppStore';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getCoachOutputHistory, getOpenEdPatternFlag, getCurrentMesocycleWeek, getNextMesocycleWeek } from '../../lib/database';
import { resolveCheckinPlan } from '../../lib/checkinPlan';
import { runWeeklyCoach } from '../../lib/weeklyCoach';
import { markApplied } from '../../lib/coachApply';
import { localWeekStartMs } from '../../lib/dayKey';
import { readSetStepFacts } from '../../lib/coachSetStepFacts';
import { readMaintenanceInputs } from '../../lib/maintenanceInputs';
import CoachHeldHistoryScreen from '../CoachHeldHistoryScreen';

const WEEK_A = new Date(2026, 8, 7).getTime();
const WEEK_B = new Date(2026, 8, 14).getTime();
const WEEK_C = new Date(2026, 8, 21).getTime();

function week(weekStart, over) {
  return { weekStart, adjustments: { calories: null, training: { signal: 'hold', note: '' } }, heldDecisions: [], ...over };
}

async function flush() {
  await act(async () => { await Promise.resolve(); await Promise.resolve(); await Promise.resolve(); });
}

function flattenText(node) {
  if (node == null) return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(flattenText).join(' ');
  return flattenText(node.children);
}

// Text keeps a figure and its unit together with a no-break space: compare as plain spaces.
const plain = (s) => s.replace(/\u00a0/g, ' ');

async function mount(history, navigation = { navigate: jest.fn() }) {
  getCoachOutputHistory.mockResolvedValue(history);
  let tree;
  await act(async () => { tree = create(<CoachHeldHistoryScreen navigation={navigation} />); });
  await flush();
  return { tree, navigation, text: plain(flattenText(tree.toJSON())) };
}

function pressByLabel(tree, startsWith) {
  const hit = tree.root.findAll((n) => typeof n.type !== 'string'
    && typeof n.props.accessibilityLabel === 'string'
    && n.props.accessibilityLabel.startsWith(startsWith)
    && typeof n.props.onPress === 'function')[0];
  if (!hit) throw new Error(`no pressable labelled "${startsWith}"`);
  act(() => { hit.props.onPress(); });
}

beforeEach(() => {
  jest.clearAllMocks();
  useAppStore.mockImplementation((selector) => selector({ user: { id: 'u1' } }));
  getOpenEdPatternFlag.mockResolvedValue(false);
});

describe('Coaching history (F-139, render pass 2)', () => {
  test('the screen is titled "Coaching history", the name of the decision\'s Plan ahead row that opens it', async () => {
    const { text } = await mount([]);
    expect(text).toContain('HEADER:Coaching history');
    expect(text).not.toContain('HEADER:Past decisions');
  });

  test('a decision line reads as the Coaching decision screen reads the same event', async () => {
    const { text } = await mount([
      // RE-ANCHORED 25 Dec 2026: a set count is said of a change that was applied; a recovery week takes the training card's place.
      week(WEEK_A, { volumeSignal: 2, appliedAdjustments: { training: { volumeDelta: 2, musclesChanged: 4 } }, adjustments: { calories: { change: 150, note: 'Intake has run under target.' }, training: { signal: 'push', note: 'Recovery is good.' } } }),
      week(WEEK_B, { volumeSignal: -1, appliedAdjustments: { training: { volumeDelta: -1, musclesChanged: 4 } }, adjustments: { calories: null, training: { signal: 'reduce', note: 'Recovery is low.' } } }),
      week(WEEK_C, { volumeSignal: -1, adjustments: { calories: null, training: { signal: 'reduce', note: 'Hidden by the recovery week.' } }, deloadSuggested: true, deloadNote: 'Fatigue is building.' }),
    ]);
    expect(text).toContain('2 more sets for each muscle that can take them');
    expect(text).toContain('Pull back 1 set per muscle group');
    expect(text).toContain('Take a recovery week');
    expect(text).not.toContain('Hidden by the recovery week.');
    expect(text).toContain('Calorie target +150 kcal');
    expect(text).not.toMatch(/More work added this week|Volume pulled back this week|A lighter week this week/);
  });

  test('a week saved without a usable set count claims no added sets and invents no number', async () => {
    const { text } = await mount([
      week(WEEK_A, { adjustments: { calories: null, training: { signal: 'push', note: 'Recovery is good.' } } }),
    ]);
    expect(text).toContain('Training next week');
    expect(text).not.toMatch(/more sets? for each muscle/i);
    expect(text).not.toMatch(/\d+ more sets?/);
  });

  test('a recovery week that was applied reads as set, as the decision screen words it', async () => {
    const { text } = await mount([
      week(WEEK_A, { deloadSuggested: true, deloadNote: 'Fatigue is building.', appliedAdjustments: { deload: { sharePct: 60 } } }),
    ]);
    expect(text).toContain('Recovery week set for next week');
  });

  test('the week header opens that week\'s decision', async () => {
    const { tree, navigation } = await mount([
      week(WEEK_A, { volumeSignal: 1, adjustments: { calories: null, training: { signal: 'push', note: 'Recovery is good.' } } }),
    ]);
    pressByLabel(tree, 'Week of 7 Sep');
    expect(navigation.navigate).toHaveBeenCalledWith('CoachOutput', { weekStart: WEEK_A });
  });

  test('the footer count stays grammatical for one decision in one week', async () => {
    const { text } = await mount([
      week(WEEK_A, { volumeSignal: 1, adjustments: { calories: null, training: { signal: 'push', note: 'Recovery is good.' } } }),
    ]);
    expect(text).toContain('1 decision across 1 week');
  });
});

describe('a past decision never says more than its own screen did (25 Dec 2026)', () => {
  const DAY = 86_400_000;
  const push = (over) => ({ volumeSignal: 1, adjustments: { calories: null, training: { signal: 'push', note: ROOM } }, ...over });
  const ROOM = 'Your recovery is solid, so there is room for a small step up in sets.';
  // One check-in from the real engine: a calorie change it can read, and gym progress it cannot (coachCoordination, case B).
  function heldStep() {
    const now = Date.UTC(2026, 4, 18, 9);
    return runWeeklyCoach({
      nowMs: now,
      checkin: { weekStart: now - 7 * DAY, energyScore: 4, sorenessScore: 2, stressScore: 1, calsAdherence: 'hit', notes: '', trainingPerformance: 'exceeded' },
      morningWeights: Array.from({ length: 35 }, (_, i) => ({ loggedAt: now - (34 - i) * DAY, weightKg: 80 })),
      sessionsCompleted: 4, sessionsPlanned: 4, prsThisWeek: null, blockE1rmSlopePct: null,
      goalPhase: 'bulk', weeksInPhase: 8, consecutiveOffTargetWeeks: 3, lastCalAdjustmentWeeksAgo: 8,
      currentCalTarget: 3000, currentMaintenanceKcal: 2900, recentIntakeAvgKcal: 3010, recentIntakeDaysLogged: 7,
      lastCheckinAt: now - DAY, bodyweightKg: 80, sex: 'male', stepsEnabled: false,
    });
  }

  test('the 14 Dec card: one check-in made all three rows, and the held step is not listed as more sets', async () => {
    const out = heldStep();
    // The cause: the step was held back to 0 while the signal stayed "push", with the note for a week that adds nothing.
    expect([out.volumeSignal, out.adjustments.training.signal]).toEqual([0, 'push']);
    expect(out.adjustments.training.note).toContain('carries on as planned');
    const { text } = await mount([{ ...out, weekStart: WEEK_A }]);
    expect(text).toMatch(/Calorie target \+\d+ kcal/);
    expect(text).toContain('Training sets stay the same. Your calorie target is changing this week');
    expect(text).not.toMatch(/more sets? for each muscle/i);
    expect(text).not.toContain(out.adjustments.training.note);
    expect(text).toContain(`${1 + out.heldDecisions.length} decisions across 1 week`);
  });

  test('a week whose only line was a step that was held back draws no empty card', async () => {
    const { text } = await mount([week(WEEK_A, push({ volumeSignal: 0 }))]);
    expect(text).not.toContain('Week of');
  });

  test('two check-ins in one week: what was applied keeps its own numbers, and the later decision is not put under it', async () => {
    const { preserveAppliedAdjustments } = jest.requireActual('../../lib/database');
    let first = week(WEEK_A, push({ adjustments: { calories: { change: -100, note: 'First calorie reason.' }, training: { signal: 'push', note: ROOM } } }));
    first = markApplied(first, 'training', { volumeDelta: 1, musclesChanged: 5 });
    first = markApplied(first, 'calories', { newKcal: 2400, intervention: { direction: -1, magnitude: 100 } });
    const second = week(WEEK_A, { volumeSignal: -1, adjustments: { calories: { change: -200, note: 'Second calorie reason.' }, training: { signal: 'reduce', note: 'Second training reason.' } } });
    const { text } = await mount([preserveAppliedAdjustments(JSON.stringify(first), second)]);
    expect(text).toContain('1 more set for each muscle that can take it');
    expect(text).toContain('Calorie target -100 kcal');
    expect(text.match(/You applied this earlier that week\./g)).toHaveLength(2);
    expect(text).not.toMatch(/-200|Pull back|Second (calorie|training) reason/);
  });

  test('two check-ins with nothing applied: only the latest one is listed', async () => {
    const { preserveAppliedAdjustments } = jest.requireActual('../../lib/database');
    const second = week(WEEK_A, { heldDecisions: [{ type: 'x', reason: 'Training sets stay the same.' }] });
    const { text } = await mount([preserveAppliedAdjustments(JSON.stringify(week(WEEK_A, push())), second)]);
    expect(text).toContain('Training sets stay the same.');
    expect(text).toContain('1 decision across 1 week');
    expect(text).not.toMatch(/more set|small step up/);
  });

  test('an old decision with no saved record says only what is certain', async () => {
    const { text } = await mount([week(WEEK_A, push())]);
    expect(text).toContain('Training next week');
    expect(text).toContain('Your recovery is solid.');
    expect(text).not.toMatch(/more sets?|small step up/);
  });

  test('an old decision whose saved record offered the step carries its number and its reason', async () => {
    AsyncStorage.getItem.mockImplementation(async (key) => (key.includes('offered_apply') ? JSON.stringify({ weekStart: WEEK_A, keys: ['training'] }) : 'unspecified'));
    const { text } = await mount([week(WEEK_A, push()), week(WEEK_B, push())]);
    AsyncStorage.getItem.mockImplementation(async () => 'unspecified');
    expect(text.match(/1 more set for each muscle that can take it/g)).toHaveLength(1);
    expect(text).toContain(ROOM);
    expect(text).toContain('Training next week');
  });

  test('this week is drawn as the decision screen draws it: the plan\'s own climb is not added sets', async () => {
    const thisWeek = week(localWeekStartMs(), push({ hasEnoughData: true }));
    getCurrentMesocycleWeek.mockResolvedValue({ id: 'w2' });
    getNextMesocycleWeek.mockResolvedValue({ id: 'w3', is_deload: 0 });
    resolveCheckinPlan.mockResolvedValue({ card: { kind: 'hold', showApply: false, heading: 'Next week stays as your plan has it' } });
    expect((await mount([thisWeek])).text).not.toMatch(/more sets?|small step up/);
    resolveCheckinPlan.mockResolvedValue({ card: { kind: 'increase', showApply: true, heading: 'Next week: 1 more set for each muscle that can take it' } });
    const { text } = await mount([thisWeek]);
    expect(text).toContain('Next week: 1 more set for each muscle that can take it');
    expect(text).toContain(ROOM);
  });
});

describe('Methodology door (F-122)', () => {
  test('a "How your coach decides" row opens Methodology from the held-decisions source', async () => {
    const { tree, navigation } = await mount([]);
    pressByLabel(tree, 'How your coach decides');
    expect(navigation.navigate).toHaveBeenCalledWith('Methodology', { source: 'held_decisions' });
  });
});

describe('a calorie change applied before a later check-in that proposes none', () => {
  test('is still listed, though the week has nothing else to show', async () => {
    const { text } = await mount([
      week(WEEK_A, { appliedAdjustments: { calories: { appliedAt: 1, intervention: { direction: -1, magnitude: 100 } } } }),
    ]);
    expect(text).toContain('Calorie target -100 kcal');
    expect(text).toContain('You applied this earlier that week.');
  });
});

// Register D319. The sentence is under its decision and in its spoken label, and weight and food go silent for calm mode,
// a positive Wellbeing check, an age under 18, a failed read and a missing profile, while a change of sets does not.
describe("what came of the coach's own calls (D319)", () => {
  const MON = (n) => new Date(2026, 8, 7 + 7 * n).getTime();
  const HISTORY = [
    { weekStart: MON(1), goalPhase: 'mild_cut', trend: { onTarget: true }, adjustments: { training: { signal: 'hold' } }, heldDecisions: [] },
    {
      weekStart: MON(0), goalPhase: 'mild_cut', trend: { onTarget: false }, volumeSignal: 1,
      adjustments: { calories: null, training: { signal: 'push', note: 'Recovery is good.' } },
      appliedAdjustments: { training: { volumeDelta: 1, musclesChanged: 4, appliedAt: MON(0) } },
      heldDecisions: [{ type: 'calories', code: 'waiting_for_weeks', reason: 'Calorie target stays the same.' }],
    },
  ];
  const WEIGHT = 'The week after, your weight trend was moving at the planned rate.';
  const SETS = 'Applied. The added sets were all done the week after.';
  const ADULT = { ageYears: 30, heightCm: 180, weightKg: 80 };
  const PROFILE = { ...ADULT, scoffScore: 0 };

  async function open({ profile = PROFILE, mode = 'normal', inputs = ADULT, flag = null } = {}) {
    const store = { user: { id: 'u1' }, userProfile: profile };
    useAppStore.mockImplementation((selector) => selector(store));
    AsyncStorage.getItem.mockImplementation(async (key) => (key.includes('wellbeing') ? mode : null));
    getOpenEdPatternFlag.mockImplementation(flag instanceof Error ? async () => { throw flag; } : async () => flag);
    readMaintenanceInputs.mockImplementation(inputs instanceof Error ? async () => { throw inputs; } : async () => inputs);
    readSetStepFacts.mockResolvedValue(new Map([[MON(0), { setsDone: true, planUntil: MON(5) }]]));
    const { tree } = await mount(HISTORY);
    await flush();
    await flush();
    return { tree, json: JSON.stringify(tree.toJSON()) };
  }

  test('the sentence sits under its decision and is spoken with it', async () => {
    const { tree, json } = await open();
    expect(json).toContain(SETS);
    expect(json).toContain(WEIGHT);
    const labels = tree.root.findAll((n) => typeof n.type === 'string' && n.props.accessible === true).map((n) => n.props.accessibilityLabel);
    expect(labels).toContain(`Stayed the same. Calorie target stays the same. ${WEIGHT}`);
    expect(labels.some((l) => l?.endsWith(`Recovery is good. ${SETS}`))).toBe(true);
  });

  test.each([
    ['a positive Wellbeing check', { profile: { ...PROFILE, scoffScore: 2 } }],
    ['an age under 18 in the saved records', { inputs: { ...ADULT, ageYears: 16 } }],
    ['a failed read of those records', { inputs: new Error('locked') }],
  ])('%s: nothing about weight, the change of sets still speaks', async (_n, state) => {
    const { json } = await open(state);
    expect(json).toContain(SETS);
    expect(json).not.toContain('weight trend');
  });

  test('no profile: nothing about weight', async () => {
    expect((await open({ profile: null })).json).not.toContain('weight trend');
  });

  test.each([['calm mode', { mode: 'calm' }], ['an open flag', { flag: { id: 1 } }], ['a failed flag read', { flag: new Error('x') }]])('%s: no outcome at all, and the decisions stay listed', async (_n, state) => {
    const { json } = await open(state);
    expect(json).toContain('Recovery is good.');
    expect(json).not.toContain('Applied.');
    expect(json).not.toContain('weight trend');
  });

  afterAll(() => { AsyncStorage.getItem.mockImplementation(async () => 'unspecified'); });
});

// "Hide numbers" (D321 item 6): the figures go, what the person logs with stays.
test('Hide numbers: a past decision keeps its words and loses its figures; the stored reason is unchanged', async () => {
  const { expectNumbersHidden } = require('../../__tests__/helpers/hiddenNumbers');
  const reason = 'Calorie target stays the same. You logged about 1,900 kcal a day against a 2,400 kcal target.';
  const history = [week(new Date(2026, 8, 7).getTime(), { heldDecisions: [{ type: 'calories', reason }] })];
  await expectNumbersHidden({
    mount: async (hidden) => {
      const state = { user: { id: 'u1' }, userProfile: { hideNumbers: hidden } }; // one object: a new user each read reloads for ever
      useAppStore.mockImplementation((selector) => selector(state));
      return (await mount(history)).tree;
    },
    keeps: ['You logged your food against your target.'],
  });
  expect(history[0].heldDecisions[0].reason).toBe(reason);
});
