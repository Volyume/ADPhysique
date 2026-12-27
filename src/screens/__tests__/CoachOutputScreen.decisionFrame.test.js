/**
 * CoachOutputScreen.decisionFrame.test.js (LOC-866, LOC-855 piece 9, register row F-135).
 *
 * The REAL Coaching decision screen is mounted with the REAL weekly engine for a person whose
 * recovery is excellent, so the engine's top decision is the training step-up ("push_volume")
 * and the hero panel is the training panel. What F-135 found on the old screen, and what this
 * suite fails on there and passes on now:
 *
 *   1. a tip paragraph above the decision: the once-ever coach note is one small muted line with
 *      a bulb glyph (testID "coach-note"), above the decision, not a lead paragraph;
 *   2. the overline is shouty and carries a year ("WEEK 1 . MAINTENANCE . 7 SEP TO 13 SEP 2026"):
 *      the week line is the check-in's own "Mon 7 Sep – Sun 13 Sep", no year, no capitals;
 *   3. a title crushed by the Apply pill: the Apply is a full-width button UNDER the change and its
 *      reason, and it is the screen's one solid button; Keep as is is quiet, Done is outlined;
 *   4. the same reason said twice ("Your recovery is solid..." then
 *      "Recovery is good and your lifts are going up ... this week"). LOC-866 drew one of the two;
 *      LOC-1018 (DC4) draws both, as the approved Decision frame does: the change's own note under
 *      the change and the engine's reason, in the foot of the panel;
 *   5. "Training next week" against "this week": the training panel says next week and nothing
 *      under it says this week for the same change;
 *   6. "PLAN AHEAD" rows on amber tiles: hairline rows, the history row named "Past decisions".
 *
 * The engine runs as shipped; only the store reads around it are stood in for, the way
 * CoachOutputScreen.goalLabel.test.js does.
 */

jest.mock('react-native-url-polyfill/auto', () => ({}));
jest.mock('expo/virtual/env', () => ({ env: process.env }));
jest.mock('expo-application');
jest.mock('expo-constants');
jest.mock('expo-crypto');
jest.mock('expo-secure-store');
jest.mock('expo-sqlite');
jest.mock('@supabase/supabase-js', () => ({
  createClient: jest.fn(() => ({
    auth: {
      getSession: jest.fn(() => Promise.resolve({ data: { session: null }, error: null })),
      getUser: jest.fn(() => Promise.resolve({ data: { user: null }, error: null })),
      onAuthStateChange: jest.fn(() => ({ data: { subscription: { unsubscribe: () => {} } } })),
      signOut: jest.fn(() => Promise.resolve({ error: null })),
    },
    from: jest.fn(() => ({
      select: jest.fn().mockReturnThis(), insert: jest.fn().mockReturnThis(), update: jest.fn().mockReturnThis(),
      upsert: jest.fn().mockReturnThis(), delete: jest.fn().mockReturnThis(), eq: jest.fn().mockReturnThis(),
      gte: jest.fn().mockReturnThis(), lte: jest.fn().mockReturnThis(), order: jest.fn().mockReturnThis(),
      limit: jest.fn().mockReturnThis(),
      single: jest.fn(() => Promise.resolve({ data: null, error: null })),
      maybeSingle: jest.fn(() => Promise.resolve({ data: null, error: null })),
      then: (res) => Promise.resolve({ data: [], error: null }).then(res),
    })),
    channel: jest.fn(() => ({ on: jest.fn().mockReturnThis(), subscribe: jest.fn() })),
    rpc: jest.fn(() => Promise.resolve({ data: null, error: null })),
  })),
}));
jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
  selectionAsync: jest.fn(() => Promise.resolve()),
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
  SchedulableTriggerInputTypes: { DAILY: 'daily', WEEKLY: 'weekly', YEARLY: 'yearly', DATE: 'date', TIME_INTERVAL: 'timeInterval', CALENDAR: 'calendar' },
  AndroidImportance: { MAX: 5, HIGH: 4, DEFAULT: 3, LOW: 2, MIN: 1, NONE: 0 },
  AndroidNotificationPriority: { MAX: 'max', HIGH: 'high', DEFAULT: 'default' },
}));
jest.mock('@sentry/react-native', () => ({
  init: jest.fn(), captureException: jest.fn(), captureMessage: jest.fn(), addBreadcrumb: jest.fn(),
  setUser: jest.fn(), setTag: jest.fn(), withScope: jest.fn((cb) => cb({ setTag: () => {}, setContext: () => {}, setUser: () => {} })),
}));
jest.mock('@shopify/react-native-skia', () => ({
  Canvas: 'Canvas', Path: 'Path', Skia: { Path: { Make: () => ({ moveTo: () => {}, lineTo: () => {}, close: () => {} }) } },
  useFont: () => null, useImage: () => null,
}));
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ navigate: jest.fn(), goBack: jest.fn(), addListener: () => () => {}, getParent: () => ({ addListener: () => () => {} }) }),
  useRoute: () => ({ params: {} }),
  useFocusEffect: (cb) => { require('react').useEffect(() => cb(), [cb]); },
  useIsFocused: () => true,
  useScrollToTop: jest.fn(),
}));
const mockToastShow = jest.fn();
jest.mock('../../components/Toast', () => ({ useToast: () => ({ show: mockToastShow, hide: jest.fn() }), ToastProvider: ({ children }) => children }));
jest.mock('../../hooks/useTheme', () => ({
  __esModule: true,
  default: () => require('../../styles/theme').resolveTheme({ redesign: true, theme: 'dark' }),
}));

global.__DEV__ = false;
if (typeof global.requestAnimationFrame === 'undefined') {
  global.requestAnimationFrame = (cb) => setTimeout(() => cb(Date.now()), 0);
  global.cancelAnimationFrame = (id) => clearTimeout(id);
}
jest.setTimeout(90_000);

const React = require('react');
const fs = require('fs');
const path = require('path');
const TestRenderer = require('react-test-renderer');
const { Text } = require('react-native');
const useAppStore = require('../../store/useAppStore').default;
const AsyncStorage = require('@react-native-async-storage/async-storage').default;
const database = require('../../lib/database');
const { localWeekStartMs } = require('../../lib/dayKey');
const { formatWeekRange } = require('../../lib/checkinDerive');

const DAY_MS = 24 * 60 * 60 * 1000;
const THIS_WEEK = localWeekStartMs();
const SOURCE = fs.readFileSync(path.join(__dirname, '..', 'CoachOutputScreen.js'), 'utf8');

const origConsoleError = console.error;
beforeAll(() => {
  console.error = (msg, ...rest) => {
    const text = typeof msg === 'string' ? msg : String(msg);
    if (/wrap.*act|environment has been torn down|Cannot log after tests|Each child in a list|react-test-renderer is deprecated|overlapping act|containing a "key" prop is being spread|not configured to support act/i.test(text)) return;
    origConsoleError(msg, ...rest);
  };
});
afterAll(() => { console.error = origConsoleError; });

let currentTree = null;
let patched = [];
function patch(mod, key, fn) { patched.push([mod, key, mod[key]]); mod[key] = fn; }

async function settle() {
  await TestRenderer.act(async () => {
    for (let i = 0; i < 25; i++) await Promise.resolve();
    await new Promise((r) => setImmediate(r));
    for (let i = 0; i < 20; i++) await Promise.resolve();
  });
}

function makeNav() {
  const nav = {
    navigate: jest.fn(), goBack: jest.fn(), popToTop: jest.fn(), setOptions: jest.fn(),
    addListener: jest.fn(() => () => {}), isFocused: jest.fn(() => true),
  };
  nav.getParent = jest.fn(() => nav);
  return nav;
}

// Excellent recovery, a full week of sessions, steady weight: the engine's top decision is "push_volume".
async function arrange({ withNextWeek = true } = {}) {
  useAppStore.setState({
    user: { id: 'u1', email: 't@e.com', isLocal: false },
    session: { user: { id: 'u1' } },
    tier: 'pro',
    firstRunComplete: true,
    userProfile: { firstName: 'Alex', sex: 'male', weightKg: 80, heightCm: 180, age: 30, trainingPhase: 'maintenance', goalPhase: 'maint', daysPerWeek: 4, phaseStartedAt: Date.now() - 20 * DAY_MS },
    units: 'metric',
    bodyWeightUnits: 'kg',
  });
  patch(database, 'getAllWorkouts', async () => []);
  patch(database, 'getLatestCheckin', async (_u, weekStart) => ({
    weekStart, energyScore: 5, sorenessScore: 1, stressScore: 2, sleepHours: 7.5, calsAdherence: 'yes', trainingPerformance: 'hit', jointPain: false, notes: null,
  }));
  const weighIns = async () => Array.from({ length: 14 }, (_, i) => ({ weightKg: 80, loggedAt: Date.now() - (13 - i) * DAY_MS }));
  patch(database, 'getMorningWeightsLast14Days', weighIns);
  patch(database, 'getMorningWeights', weighIns);
  patch(database, 'getWeeklySessionStats', async () => ({ completed: 4, planned: 4, prevWeekCounts: [4, 4, 4, 4] }));
  patch(database, 'getOpenEdPatternFlag', async () => null);
  patch(database, 'getCoachOutputWeekStartsSince', async () => [THIS_WEEK - 14 * DAY_MS, THIS_WEEK - 7 * DAY_MS]);
  patch(database, 'saveCoachOutput', jest.fn(async () => {}));
  patch(database, 'getCurrentMesocycleWeek', async () => ({ id: 'mw-cur', isDeload: false, awaitingDecision: false, weekIndex: 2, plannedWeeks: 6 }));
  patch(database, 'getNextMesocycleWeek', async () => (withNextWeek ? { id: 'mw-next', is_deload: 0 } : null));
  patch(database, 'getPlannedMuscleVolume', async () => [{ muscle: 'chest', planned_sets: 10, mev: 6, mav: 14, mrv: 22 }]);
}

async function mount() {
  const CoachOutputScreen = require('../CoachOutputScreen').default;
  const nav = makeNav();
  let tree = null;
  await TestRenderer.act(async () => {
    tree = TestRenderer.create(React.createElement(CoachOutputScreen, { navigation: nav, route: { params: { weekStart: THIS_WEEK }, name: 'CoachOutput' } }));
  });
  await settle();
  currentTree = tree;
  return { tree, nav };
}

// What the engine decides for this person (Excellent recovery, a full week): the training step-up.
const CHANGE = 'Next week: 2 more sets for each muscle that can take them';
const NOTE = 'Neither your training nor your recovery points to holding back, so there is room for a bigger step up in sets.';
const APPLY = `Apply: ${CHANGE}`;
// The drawn button: the node that carries its name AND its box (Button hands both to PressableCard).
const drawnButton = (tree, label) => tree.root.findAll((n) => n.props?.accessibilityLabel === label && typeof n.props.onPress === 'function' && styleOf(n).minHeight != null)[0];
const savedOutputs = () => database.saveCoachOutput.mock.calls.map((c) => c[1]);

const textsOf = (tree) => tree.root.findAllByType(Text).map((n) => [].concat(n.props.children).join('').replace(/[\u00a0\u202f]/g, ' '));
const flat = (tree) => textsOf(tree).join('\n').replace(/[  ]/g, ' ');
const styleOf = (n) => Object.assign({}, ...[].concat(n.props.style).flat(3).filter(Boolean));

afterEach(async () => {
  if (currentTree) {
    try { TestRenderer.act(() => { currentTree.unmount(); }); } catch (_) { /* already gone */ }
    currentTree = null;
  }
  for (const [mod, key, orig] of patched.reverse()) mod[key] = orig;
  patched = [];
  await AsyncStorage.clear();
});

// LOC-948's load guard (mountGuards.test.js): the screen is loaded at module scope, after every mock, so no test pays
// for its module graph inside its own limit (added by the LOC-1095 combine; this suite landed on main after LOC-948).
const { preloadModuleGraph } = require('../../__tests__/mountGuards');
preloadModuleGraph(require.resolve('../CoachOutputScreen'));
preloadModuleGraph(require.resolve('../YouScreen'));

describe('F-135: the Coaching decision matches the approved Decision frame', () => {
  test('the engine really chose the training step-up here (the fixture is the case the register describes)', async () => {
    await arrange();
    const { tree } = await mount();
    const text = flat(tree);
    expect(text).toContain(CHANGE);
    expect(text).toContain(NOTE);
    const saved = savedOutputs();
    expect(saved.length).toBeGreaterThan(0);
    for (const o of saved) {
      expect(o.primary).toEqual({ domain: 'training', reasonKey: 'push_volume' });
      expect(o.adjustments.training.note).toBe(NOTE);
      // The engine's reason, which the screen draws in the foot of the panel (LOC-1018, DC4).
      expect(o.whyThisWeek).toBe('Your recovery is good and your training does not point to holding back, so there is room for more sets.');
    }
  });

  test('the coach note is a small muted line with a bulb glyph above the decision, never a lead paragraph', async () => {
    await arrange();
    const { tree } = await mount();
    const note = tree.root.findByProps({ testID: 'coach-note' });
    expect(note.props.accessibilityLabel).toMatch(/^The more workouts and weigh-ins you log,/);
    // The note's text is the small "detail" role (13), not a body paragraph.
    const line = note.findAllByType(Text)[0];
    expect(styleOf(line).fontSize).toBeLessThanOrEqual(13);
    // And it sits before the decision, not after it.
    const all = textsOf(tree);
    const at = (needle) => all.findIndex((t) => t.includes(needle));
    expect(at('The more workouts and weigh-ins you log')).toBeGreaterThan(-1);
    expect(at('The more workouts and weigh-ins you log')).toBeLessThan(at('Training next week'));
  });

  test('the week line is the check-in\'s own, sentence case, with no year', async () => {
    await arrange();
    const { tree } = await mount();
    const range = formatWeekRange(new Date(THIS_WEEK));
    const line = textsOf(tree).find((t) => t.includes(range));
    expect(line).toBeDefined();
    // RE-POINTED (founder ruling, 26 Dec 2026): the week named is the block's, as Train names it. There is no block here, so the
    // count of weeks in the nutrition goal must not stand in for it.
    expect(line).not.toMatch(/Week \d/);
    expect(line).toMatch(/^.+ · /);
    expect(line).not.toMatch(/\b20\d\d\b/);
    expect(line).not.toBe(line.toUpperCase());
    expect(flat(tree)).not.toMatch(/\d{1,2} \w{3} to \d{1,2} \w{3} \d{4}/);
  });

  test('the Apply is a full-width button under the change and its reason, and the only solid one', async () => {
    await arrange();
    const { tree } = await mount();
    const all = textsOf(tree);
    const change = all.indexOf(CHANGE);
    const reason = all.indexOf(NOTE);
    const apply = all.indexOf('Apply');
    expect(change).toBeGreaterThan(-1);
    expect(reason).toBe(change + 1);
    expect(apply).toBeGreaterThan(reason);
    const button = drawnButton(tree, APPLY);
    expect(button).toBeDefined();
    // Full width (stretch), the approved 52 high solid button.
    const s = styleOf(button);
    expect(s.alignSelf).toBe('stretch');
    expect(s.minHeight).toBe(52);
    // Exactly one solid (filled, no border) button on the page: Done is outlined.
    const solid = tree.root.findAll((n) => typeof n.props?.onPress === 'function' && n.props.accessibilityRole === 'button'
      && n.props.accessibilityLabel && !/^More information$/.test(n.props.accessibilityLabel)
      && styleOf(n).minHeight === 52 && styleOf(n).borderWidth === 0);
    expect([...new Set(solid.map((n) => n.props.accessibilityLabel))]).toEqual([APPLY]);
    expect(styleOf(drawnButton(tree, 'Done')).borderWidth).toBe(1);
  });

  // LOC-1018 (DC4): the approved Decision frame draws the engine's reason (the bold line under the notes of
  // the panel) as well as the change's own note. LOC-866 had left it out on a training step-up.
  test('the engine\'s reason is drawn on a training step-up, after the change\'s own note, in the panel', async () => {
    await arrange();
    const { tree } = await mount();
    const text = flat(tree);
    const WHY = 'Your recovery is good and your training does not point to holding back, so there is room for more sets.';
    expect(text).toContain(NOTE);
    expect(text).toContain(WHY);
    const all = textsOf(tree);
    expect(all.indexOf(WHY)).toBeGreaterThan(all.indexOf(NOTE));
    expect(all.indexOf(WHY)).toBeLessThan(all.indexOf('How this decision was made'));
    expect(text).toContain('Training next week');
    expect(text).toContain("These are next week's planned sets.");
    // The line is the body role, like the panel's other statements.
    const line = tree.root.findAllByType(Text).find((n) => [].concat(n.props.children).join('') === WHY);
    expect(styleOf(line).fontSize).toBeGreaterThanOrEqual(15);
  });

  // LOC-1018 (DC1): the approved frame has no panel repeating "Calorie target stays the same", because the
  // Nutrition panel says it. Only the ON-TARGET hold is that sentence and nothing else; every other hold the engine
  // writes (weeklyCoach.js, "HELD DECISIONS") says something the Nutrition panel's fixed line does not, and a safety
  // hold must always stay on screen. These are the engine's real hold types and reasons.
  const REAL_HOLDS = [
    { type: 'ffm_floor', reason: 'Calorie target held. We estimate your lean mass needs about 1938 kcal a day, and you have averaged 1470 kcal. Your target is already at or below that estimate, so your coach will not take it lower.' },
    { type: 'intake_read_failed', reason: 'Calorie target held. Your food diary could not be read this run, so the energy check could not confirm a reduction is safe. Nothing changes until the next successful check.' },
    { type: 'calories', reason: 'Calories held. Wellbeing screen flagged restriction concerns.' },
    { type: 'calories', reason: 'Your calories stay the same this week. You noted your cycle this week, so the scale is not a reliable guide.' },
    { type: 'calories', reason: 'Calorie target stays the same. Early in a building phase, fast gain is mostly water and stored carbohydrate, so your coach waits for it to settle.' },
    { type: 'calories', reason: 'Calorie target stays the same. Your gain is above the usual rate but still inside the range your coach allows for this phase.' },
    { type: 'calories', reason: 'Calorie target stays the same. It changed recently, and a change takes about two weeks to show in your weight trend.' },
    { type: 'calories', reason: 'Your calories stay where they are. Food was not tracked this week, so any change would be a guess.' },
    { type: 'target_not_tested', reason: "Calorie target stays the same. Your check-in says this week's eating was off the target, so the target has not had a fair run yet. Your coach gives it one before changing the number." },
    { type: 'awaiting_last_change', reason: 'Calorie target stays the same. It was raised recently and it has not had long enough to show in your weight trend. Changing it back now would tell your coach nothing.' },
    { type: 'volume_outcome_memory', reason: 'Training sets stay the same. The last time sets were added, your recovery and your lifts went the other way, so your coach is not adding more this week.' },
    { type: 'one_change_at_a_time', reason: 'Calorie target stays the same. Your training sets are changing this week, and changing both at once would make it impossible to tell which change made the difference.' },
  ];
  const ON_TARGET = { type: 'calories', reason: 'Calorie target stays the same. Your weight trend is on target.' };

  test('the reasons used here are the engine\'s own, and the on-target one is the engine\'s sentence', () => {
    const engine = require('fs').readFileSync(require('path').resolve(__dirname, '../../lib/weeklyCoach.js'), 'utf8');
    const { ON_TARGET_HOLD_REASON } = require('../CoachOutputScreen');
    expect(ON_TARGET_HOLD_REASON).toBe(ON_TARGET.reason);
    expect(engine).toContain(`"${ON_TARGET.reason}"`);
    for (const h of REAL_HOLDS) {
      // each reason is written in the engine (the numbers and the raised/lowered word are its template slots)
      // (the lean-mass hold's sentence is built by leanMassWords.js, so only its opening is in the engine: 27 Dec 2026)
      if (h.type === 'ffm_floor') { expect(engine).toContain('Calorie target held. ${leanMassHoldWords({'); continue; }
      const lead = h.reason.replace(/'/g, "\\'").split(/\d+|raised/)[0].slice(0, 60);
      expect(engine).toContain(lead);
    }
  });

  test('only the on-target hold is left out; every real engine hold, safety holds included, is still drawn', () => {
    const { HeldDecisionsCard, visibleHeldDecisions } = require('../CoachOutputScreen');
    expect(visibleHeldDecisions([ON_TARGET])).toEqual([]);
    expect(visibleHeldDecisions([ON_TARGET, ...REAL_HOLDS])).toEqual(REAL_HOLDS);
    for (const hold of REAL_HOLDS) {
      const shown = visibleHeldDecisions([ON_TARGET, hold]);
      expect(shown).toEqual([hold]);
      let tree;
      TestRenderer.act(() => { tree = TestRenderer.create(React.createElement(HeldDecisionsCard, { decisions: shown, energyUnit: 'kcal' })); });
      const text = flat(tree);
      // the card splits the reason at its first full stop, so each sentence is on screen
      for (const sentence of hold.reason.split(/(?<=\.) /)) expect(text).toContain(sentence.replace(/\.$/, '').replace(/([Cc]heck)-(ins?)/g, '$1\u2011$2')); // 2026-12-20 (round 4, Q-001): non-breaking hyphen
      TestRenderer.act(() => { tree.unmount(); });
    }
  });

  test('a safety block beside the on-target hold draws the block and not the repeated sentence', () => {
    const { HeldDecisionsCard, visibleHeldDecisions, heldSectionLabel } = require('../CoachOutputScreen');
    const shown = visibleHeldDecisions([ON_TARGET, { type: 'ed_pattern_cleared' }]);
    expect(heldSectionLabel(shown)).toBe('Safety checks');
    let tree;
    TestRenderer.act(() => { tree = TestRenderer.create(React.createElement(HeldDecisionsCard, { decisions: shown, energyUnit: 'kcal' })); });
    const text = flat(tree);
    const { ED_PATTERN_CLEARED_COPY } = require('../../lib/whyThisTemplates');
    expect(text).toContain(ED_PATTERN_CLEARED_COPY.title);
    expect(text).not.toContain('Your weight trend is on target');
    TestRenderer.act(() => { tree.unmount(); });
  });

  test('the section is drawn only when a hold other than the on-target one is on file', () => {
    const SRC = require('fs').readFileSync(require('path').resolve(__dirname, '../CoachOutputScreen.js'), 'utf8');
    // RE-PINNED (founder ruling 24 Dec 2026): the holds of the review as shown (deficitHold.js reviewShown: safety lines always kept).
    expect(SRC).toContain('const shown = reviewShown(output, deficitHeld);');
    expect(SRC).toContain('const shownHeldDecisions = heldRowsLeft(visibleHeldDecisions(shown.heldDecisions), calorieWords.covers);');
    expect(SRC).toContain('{shownHeldDecisions.length > 0 ? (');
  });

  // LOC-1018 (DC2): plain values, no glyph after them, no smaller unit.
  test('"Your week" values are plain: no tick, no (i) after them, "kg" in the same run as the figure', async () => {
    await arrange();
    const { tree } = await mount();
    const week = tree.root.findAll((n) => typeof n.props?.testID === 'string' && n.props.testID.startsWith('week-row-'));
    expect(week.length).toBeGreaterThan(0);
    for (const row of week) {
      expect(row.findAll((n) => n.props?.accessibilityLabel === 'More information')).toHaveLength(0);
      expect(row.findAll((n) => /^(on plan|worth a look)$/.test(n.props?.accessibilityLabel || ''))).toHaveLength(0);
    }
    const trend = tree.root.find((n) => n.props?.testID === 'week-row-weight-trend');
    const runs = trend.findAllByType(Text).map((n) => [].concat(n.props.children).join('').replace(/\s/g, ' '));
    expect(runs.filter((r) => /kg a week$/.test(r) || /lbs? a week$/.test(r)).length).toBeLessThanOrEqual(1);
    expect(runs).not.toContain('kg');
  });

  test('"Your week" reads as the approved frame does, and no label or value is cut', async () => {
    await arrange();
    const { tree } = await mount();
    const text = flat(tree);
    expect(text).toContain('Sleep');
    // LOC-1018 (DC4): the approved frame's "7.5 h a night".
    expect(text).toContain('7.5 h a night');
    expect(text).not.toContain('hours a night');
    expect(text).toMatch(/Sessions\n4 of 4/);
    // No text node anywhere on the screen clamps its lines, so nothing can end in an ellipsis.
    const clamped = tree.root.findAllByType(Text).filter((n) => n.props.numberOfLines != null);
    expect(clamped.map((n) => [].concat(n.props.children).join(''))).toEqual([]);
  });

  test('every info glyph sits beside its own title or row, one each, and is a 48 dp target', async () => {
    await arrange();
    const { tree } = await mount();
    const glyphs = tree.root.findAll((n) => n.props?.accessibilityLabel === 'More information' && typeof n.props.onPress === 'function');
    expect(glyphs.length).toBeGreaterThanOrEqual(1);
    for (const g of glyphs) {
      const slop = g.props.hitSlop;
      // drawn at the 16 role, grown to 48 by its slop.
      expect(16 + (slop?.left ?? 0) + (slop?.right ?? 0)).toBeGreaterThanOrEqual(48);
    }
    // No two glyphs share one row: the nearest View above each glyph holds that one glyph only.
    const InfoTooltip = require('../../components/InfoTooltip').default;
    const tooltips = tree.root.findAllByType(InfoTooltip);
    expect(tooltips.length).toBeGreaterThanOrEqual(1); // the volume title (the rows draw none since LOC-1018, DC2)
    for (const t of tooltips) {
      let up = t.parent;
      while (up && up.type !== 'View') up = up.parent;
      expect(up.findAllByType(InfoTooltip).length).toBe(1);
    }
  });

  // RE-PINNED (LOC-978, render pass 2): the approved decision frame names the history row "Coaching history".
  test('Plan ahead is hairline rows with no amber tile, and the history row is "Coaching history"', async () => {
    await arrange();
    const { tree, nav } = await mount();
    const text = flat(tree);
    expect(text).toContain('Plan next week\'s meals');
    expect(text).toContain('Coaching history');
    expect(text).not.toContain('Past decisions');
    const row = tree.root.find((n) => n.props?.accessibilityLabel === 'Coaching history' && typeof n.props.onPress === 'function');
    await TestRenderer.act(async () => { row.props.onPress(); });
    expect(nav.navigate).toHaveBeenCalledWith('CoachHeldHistory');
    // Done leaves the way it always did.
    const done = tree.root.find((n) => n.props?.accessibilityLabel === 'Done' && typeof n.props.onPress === 'function');
    await TestRenderer.act(async () => { done.props.onPress(); });
    expect(nav.popToTop).toHaveBeenCalledTimes(1);
  });

  test('the method link is a hairline row at the foot of the decision panel', async () => {
    await arrange();
    const { tree, nav } = await mount();
    const row = tree.root.find((n) => n.props?.accessibilityLabel === 'How this decision was made' && typeof n.props.onPress === 'function');
    await TestRenderer.act(async () => { row.props.onPress(); });
    expect(nav.navigate).toHaveBeenCalledWith('Methodology', { source: 'why_block' });
    const all = textsOf(tree);
    expect(all.indexOf('How this decision was made')).toBeGreaterThan(all.indexOf(CHANGE));
    expect(all.indexOf('How this decision was made')).toBeLessThan(all.indexOf('Nutrition'));
  });

  test('Apply still writes the training change through the atomic apply', async () => {
    await arrange();
    const applied = jest.fn(async () => 'receipt-id');
    patch(database, 'applyCoachTrainingAdjustmentAtomically', applied);
    const { tree } = await mount();
    const button = tree.root.find((n) => n.props?.accessibilityLabel === APPLY && typeof n.props.onPress === 'function');
    await TestRenderer.act(async () => { button.props.onPress(); for (let i = 0; i < 10; i++) await Promise.resolve(); });
    expect(applied).toHaveBeenCalledTimes(1);
    expect(applied.mock.calls[0][0]).toEqual(expect.objectContaining({ mesocycleWeekId: 'mw-next' }));
  });
});

describe('F-135: source pins for what a mount cannot reach', () => {
  const code = SOURCE.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  test('the screen draws no raw icon, no touchable opacity and no local button or type style', () => {
    expect(code).not.toMatch(/<Ionicons\b|TouchableOpacity|doneBtn|doneBtnText|applyPill/);
    expect(code).not.toMatch(/fontSize|fontWeight|fontFamily|textTransform|numberOfLines/);
  });
  test('the ED lockout block keeps every sentence, the support link, the toggle and the announcement', () => {
    const block = code.slice(code.indexOf('function EdPatternLockoutBlock('), code.indexOf('function EdPatternClearedBlock('));
    for (const part of [
      'AccessibilityInfo.announceForAccessibility(',
      'ED_PATTERN_LOCKOUT_COPY.header', 'ED_PATTERN_LOCKOUT_COPY.title', 'ED_PATTERN_LOCKOUT_COPY.body',
      'ED_PATTERN_LOCKOUT_COPY.bodyGoalLockExtension', 'ED_PATTERN_LOCKOUT_COPY.readMoreBody', 'ED_PATTERN_LOCKOUT_COPY.bottomNote',
      'ED_PATTERN_LOCKOUT_COPY.ctaSupport', 'supportLink.name', "showReadMore ? 'Hide' : ED_PATTERN_LOCKOUT_COPY.ctaReadMore",
      'Linking.openURL(supportLink.url)',
    ]) expect(block).toContain(part);
    // The two controls are named Buttons, silent (no haptic at an ED lockout) and neither is a solid primary.
    expect((block.match(/<Button\b/g) || []).length).toBe(2);
    expect((block.match(/tick=\{false\}/g) || []).length).toBe(2);
    expect(block).toMatch(/variant="secondary"/);
    expect(block).toMatch(/variant="tertiary"/);
    expect(block).not.toMatch(/variant="(primary|emphatic)"|<MainAction/);
  });
  test('the safety blocks are plain ink on the held panel: no warning colour, no capitals, no box edge', () => {
    const blocks = code.slice(code.indexOf('function EdPatternLockoutBlock('), code.indexOf('function LoadingView('));
    expect(blocks).not.toMatch(/warning|success|textTransform|uppercase|borderWidth|borderColor|backgroundColor/);
  });
});

// F3-4 (N-023), usability round: the way back is said under the Apply / Keep choice, and only where it is true.
describe('F3-4: Apply says how to change your mind', () => {
  test('the sentence sits under the calorie choice only while that choice is on offer, and nothing else claims an undo', () => {
    expect(SOURCE).toMatch(/\{rowProps\.onApply && !rowProps\.applied && !rowProps\.holdNote \? \(\s*<Type[^>]*testID="apply-reversal-note"[^>]*>\s*You can adjust your calories at any time in Nutrition targets\.\s*<\/Type>/);
    // An accepted calorie change now has a real Undo: the only one on this screen is that toast's action.
    expect(SOURCE.match(/label: 'Undo'/g)).toHaveLength(1);
    expect(SOURCE).toMatch(/function offerUndo\([\s\S]*?applyCoachCalorieAdjustmentAtomically\([\s\S]*?action: \{ label: 'Undo'/);
    expect(SOURCE).not.toMatch(/You can undo/i);
  });
  test('a screen with no calorie change on offer draws no reversal sentence', async () => {
    await arrange();
    const { tree } = await mount();
    expect(flat(tree)).not.toContain('You can adjust your calories at any time in Nutrition targets.');
  });
});

/**
 * The Coach tab's one line and this screen say the same about training, from the first moment (25 Dec 2026).
 *
 * The fault: until this screen had been opened and had saved what it offers, and always in Manual mode, the tab read
 * "Add N sets to each muscle group" from the saved count alone, on plans where this screen makes no such change (a
 * recovery week next, a plan that climbs by itself) or a different one (2 becomes 3, muscles at their limit get none).
 * Both REAL screens are mounted over the same reads, with the REAL engine's decision (2 sets) and the REAL
 * describeCheckin's words. The tab is read with no saved record, then with the one this screen has just saved.
 */
describe('the Coach tab says what this screen says', () => {
  const checkinPlan = require('../../lib/checkinPlan');
  const { describeCheckin, CHECKIN_KIND } = require('../../lib/plan/checkinPlacement');
  const { COACH_OFFERED_APPLY_KEY_FOR } = require('../../lib/home/unseenCoachChange');
  function unmount() {
    TestRenderer.act(() => { currentTree.unmount(); });
    currentTree = null;
  }
  async function tabLine() {
    const YouScreen = require('../YouScreen').default;
    await TestRenderer.act(async () => {
      currentTree = TestRenderer.create(React.createElement(YouScreen, { navigation: makeNav(), route: { params: {} } }));
    });
    await settle();
    const [node] = currentTree.root.findAll((n) => n.props?.testID === 'coach-decision-line' && n.type === Text);
    const line = node ? [].concat(node.props.children).join('').replace(/[\u00a0\u202f]/g, ' ') : null;
    unmount();
    return line;
  }

  const NORMAL = { id: 'mw-next', is_deload: 0 };
  const RECOVERY = { id: 'mw-next', is_deload: 1 };
  const placed = describeCheckin({
    kind: CHECKIN_KIND.INCREASE, step: 3, applies: true, plannedClimb: 2, notRaised: [{ muscle: 'back', why: 'top' }],
    muscles: [{ muscle: 'chest', added: 3, moves: [], opened: [], unplaced: 0 }],
  });
  const climb = describeCheckin({ kind: CHECKIN_KIND.PLANNED_CLIMB, plannedClimb: 2 });

  // [what, the plan, the decision screen's training row, the training half of the tab's line (null: none)]
  const CASES = [
    ['2 sets placed as 3, one muscle at its limit', { nextWeek: NORMAL, card: placed }, 'Next week: 3 more sets for each muscle that can take them', 'Next week: 3 more sets for each muscle that can take them'],
    ['a plan that climbs by itself', { nextWeek: NORMAL, card: climb }, "Your plan's planned climb goes ahead.", null],
    // RE-POINTED (founder ruling, 26 Dec 2026): both screens say the recovery week once, in the same words.
    ['next week is the recovery week', { nextWeek: RECOVERY }, 'Next week is your recovery week', 'Next week is your recovery week'],
    ['this week is the recovery week that ends the block', { nextWeek: null, currentIsDeload: true }, 'This is your recovery week', 'This is your recovery week'],
    ['a plan the new planner did not build', { nextWeek: NORMAL }, CHANGE, CHANGE],
  ];

  describe.each(['collaborative', 'coached', 'manual'])('%s mode', (autonomy) => {
    test.each(CASES)('%s: the tab says it before the decision is opened, and the same after', async (_what, plan, row, training) => {
      await arrange();
      useAppStore.setState({ userProfile: { ...useAppStore.getState().userProfile, coachAutonomy: autonomy } });
      const { nextWeek, currentIsDeload = false, card = null } = plan;
      patch(database, 'getCurrentMesocycleWeek', async () => ({ id: 'mw-cur', isDeload: currentIsDeload, awaitingDecision: false, weekIndex: 2, plannedWeeks: 6 }));
      patch(database, 'getNextMesocycleWeek', async () => nextWeek);
      patch(checkinPlan, 'resolveCheckinPlan', async () => (card ? { card } : null));
      const { tree } = await mount();
      expect(textsOf(tree)).toContain(row);
      unmount();
      const [saved] = savedOutputs();
      expect(saved.volumeSignal).toBe(2);
      const record = await AsyncStorage.getItem(COACH_OFFERED_APPLY_KEY_FOR('u1'));
      expect(JSON.parse(record).weekStart).toBe(THIS_WEEK);

      patch(database, 'getCoachOutputHistory', async () => [saved]);
      await AsyncStorage.removeItem(COACH_OFFERED_APPLY_KEY_FOR('u1'));
      const before = await tabLine();
      await AsyncStorage.setItem(COACH_OFFERED_APPLY_KEY_FOR('u1'), record);
      const after = await tabLine();

      expect(before).toBe(training ? `Calorie target unchanged \u00B7 ${training}` : 'Targets unchanged');
      expect(after).toBe(before);
      expect(before).not.toMatch(/each muscle group/);
    });
  });
});

// Founder ruling, 26 Dec 2026: one decision, one story. The owner's own case: week 7 of 8, all sessions done, top recovery.
describe('the week before a recovery week, read from a real block', () => {
  const { localDayKey } = require('../../lib/dayKey');
  const block = (total) => ({ id: 'b1', isActive: 1, startDate: localDayKey(THIS_WEEK - 6 * 7 * DAY_MS + DAY_MS / 2), plannedWeeks: total, durationWeeks: total });
  const weekRows = (total, notes = null) => Array.from({ length: total }, (_, i) => ({
    id: `w${i + 1}`, week_index: i + 1, is_deload: i + 1 === total ? 1 : 0, rir_target: 1, notes: i + 1 === total ? notes : null,
  }));
  async function show(total, notes) {
    await arrange();
    patch(database, 'getActiveBlock', async () => block(total));
    patch(database, 'getMesocycleWeeks', async () => weekRows(total, notes));
    patch(database, 'getCurrentMesocycleWeek', async () => ({ id: 'w7', isDeload: false, awaitingDecision: false, weekIndex: 7, plannedWeeks: total }));
    patch(database, 'getNextMesocycleWeek', async () => weekRows(total, notes)[7]);
    return mount();
  }

  test('it names the block week, says the recovery week once, and never asks for more', async () => {
    const { tree } = await show(8);
    const text = flat(tree);
    expect(textsOf(tree).find((t) => t.includes(formatWeekRange(new Date(THIS_WEEK))))).toMatch(/^Week 7 of 8 · /);
    expect(text.match(/Next week is your recovery week/g)).toHaveLength(1);
    expect(text).toContain('Fewer sets and easier effort, with the same exercises and the same weights.');
    expect(text).toContain('You trained well this week, so your plan carries on as it is.');
    expect(text).not.toMatch(/more sets?\b|step up|more work in the plan|will not add|keep the week the same|sets stay the same/i);
    expect(tree.root.findAllByProps({ testID: 'recovery-choice-keep' }).length).toBeGreaterThan(0);
    expect(tree.root.findAll((n) => /^Apply: /.test(n.props?.accessibilityLabel ?? ''))).toHaveLength(0);
    const saved = savedOutputs().at(-1);
    expect(saved.volumeSignal).toBe(0);
    expect(saved.blockWeek).toEqual({ week: 7, total: 8, recovery: 'next' });
  });

  test('once they keep building it is a build week again, and no recovery week is claimed for next week', async () => {
    const { tree } = await show(9, '{"keepBuilding":true,"from":7,"seen":0}');
    const text = flat(tree);
    expect(textsOf(tree).find((t) => t.includes(formatWeekRange(new Date(THIS_WEEK))))).toMatch(/^Week 7 of 9 · /);
    expect(text).not.toContain('Next week is your recovery week');
    expect(text).toContain('Building on until you take a recovery week.');
    expect(savedOutputs().at(-1).blockWeek).toEqual({ week: 7, total: 9, recovery: null });
  });
});

describe('a proposed calorie change: old beside new, then Undo', () => {
  const TARGETS = { targetKcal: 2500, proteinG: 160, fatG: 80, carbsG: 285, bmr: 1800, tdee: 2500, phase: 'maint' };
  // The engine's decision with a calorie step on it, so the screen's own preview, Apply and Undo run over it.
  async function applyStep(change, extra = {}) {
    mockToastShow.mockClear();
    await arrange();
    let live = TARGETS;
    patch(database, 'getNutritionTargets', async () => live);
    const engine = require('../../lib/weeklyCoach');
    const run = engine.runWeeklyCoach;
    patch(engine, 'runWeeklyCoach', (inputs) => {
      const out = run(inputs);
      return { ...out, ...extra, adjustments: { ...out.adjustments, calories: { change, note: 'A step.' } } };
    });
    patch(database, 'applyCoachCalorieAdjustmentAtomically', jest.fn(async ({ targets }) => { live = targets; }));
    const { tree } = await mount();
    const before = flat(tree);
    const apply = tree.root.findAll((n) => /^Apply/.test(n.props?.accessibilityLabel ?? '') && typeof n.props.onPress === 'function')[0];
    await TestRenderer.act(async () => { apply.props.onPress(); });
    await settle();
    await settle();
    expect(live.targetKcal).toBe(2500 + change);
    const offered = () => mockToastShow.mock.calls.find(([, o]) => o?.action?.label === 'Undo');
    return { before, offered, live: () => live };
  }

  test('an accepted cut: old figure and size before Apply, and Undo saves the earlier targets and decision back', async () => {
    const { before, offered, live } = await applyStep(-100);
    expect(before).toMatch(/2,500 → 2,400 kcal\/day \(-100 kcal\), stays until your next check.in\./);
    expect(before).toContain('Planned sets next week: 10 now, 12 after this change (+2).');
    expect(offered()[0]).toBe('Calorie target updated.');
    await TestRenderer.act(async () => { offered()[1].action.onPress(); });
    await settle();
    expect(live()).toEqual(TARGETS);
    const back = database.applyCoachCalorieAdjustmentAtomically.mock.calls.at(-1)[0].coachOutput;
    expect(back.appliedAdjustments).toEqual({});
    expect(back.adjustments.calories.applied).toBeUndefined();
  });

  test('a raise never offers Undo, so no tap can take the calories away again', async () => {
    const { offered } = await applyStep(100);
    expect(offered()).toBeUndefined();
  });

  test.each([
    ['a safety line speaks', { ffmFloorHeld: true }],
    ['a rapid-loss correction', { rapidLossCorrectionApplied: true }],
  ])('no Undo when %s', async (_name, extra) => {
    const { offered } = await applyStep(-100, extra);
    expect(offered()).toBeUndefined();
  });

  test('the diet break, a raise, has no Undo path at all', () => {
    expect(SOURCE.match(/offerUndo\(\{/g)).toHaveLength(2);
  });
});

// "Hide numbers" (D321 item 6): the figures go, what the person logs with stays.
test('Hide numbers: the decision, its week and its reason draw no body-weight or calorie figure, and Apply stays', async () => {
  const { expectNumbersHidden } = require('../../__tests__/helpers/hiddenNumbers');
  const saved = {};
  await expectNumbersHidden({
    mount: async (hideNumbers) => {
      await arrange();
      const falling = async () => Array.from({ length: 28 }, (_, i) => ({ weightKg: 83 - i * 0.1, loggedAt: Date.now() - (27 - i) * DAY_MS }));
      patch(database, 'getMorningWeightsLast14Days', falling);
      patch(database, 'getMorningWeights', falling);
      useAppStore.setState({ userProfile: { ...useAppStore.getState().userProfile, hideNumbers } });
      const { tree } = await mount();
      saved[hideNumbers] = JSON.stringify(savedOutputs().map(({ generatedAt, createdAt, ...rest }) => rest));
      return tree;
    },
    keeps: [CHANGE, NOTE, APPLY],
  });
  expect(saved.false).toContain('heldDecisions');
  expect(saved.true).not.toMatch(/a hidden amount|is hidden/); // the stored words are never rewritten
  expect(saved.true.replace(/\d{13}/g, 'T')).toBe(saved.false.replace(/\d{13}/g, 'T'));
});

// A diet break with a length (25 Dec 2026): once it has finished the review asks, and nothing moves until "yes".
describe('the finished diet break', () => {
  const targets = (kcal) => ({ targetKcal: kcal, proteinG: 170, carbsG: 300, fatG: 80 });
  const BREAK_AT = Date.now() - 10 * DAY_MS;
  const BROKE = { weekStart: THIS_WEEK - 14 * DAY_MS, appliedAdjustments: { dietBreak: { appliedAt: BREAK_AT, newKcal: 2700, weeks: 1, raiseKcal: 300 } } };
  let live;
  let history;
  async function open({ autonomy, readFails = false } = {}) {
    await arrange();
    const profile = useAppStore.getState().userProfile;
    useAppStore.setState({ userProfile: { ...profile, trainingPhase: 'mild_cut', goalPhase: 'mild_cut', ...(autonomy ? { coachAutonomy: autonomy } : {}) } });
    live = targets(2700);
    history = [BROKE];
    patch(database, 'getNutritionTargets', async () => live);
    patch(database, 'getCoachOutputHistory', async () => { if (readFails) throw new Error('read'); return history; });
    patch(database, 'applyCoachCalorieAdjustmentAtomically', jest.fn(async () => {}));
    return mount();
  }
  const button = (tree, title) => tree.root.findAll((n) => n.props?.title === title && typeof n.props.onPress === 'function')[0];
  const drawn = (tree) => JSON.stringify(tree.toJSON());
  const tap = async (tree, title) => {
    await TestRenderer.act(async () => { button(tree, title).props.onPress(); });
    await settle();
  };

  test('asks, shows the old figure, the new one and the size, and writes nothing until answered', async () => {
    const { tree } = await open();
    expect(drawn(tree)).toContain('Your break has finished. Go back to your plan?');
    const figures = tree.root.findAll((n) => n.props?.testID === 'diet-break-return-figures')[0];
    expect(JSON.stringify(figures.props.children)).toMatch(/2,?700.*2,?400.*-300/);
    expect(database.applyCoachCalorieAdjustmentAtomically).not.toHaveBeenCalled();
  });

  test('"Go back to my plan" takes the break calories off and records which break it answered', async () => {
    const { tree } = await open();
    await tap(tree, 'Go back to my plan');
    const [{ targets: written, coachOutput }] = database.applyCoachCalorieAdjustmentAtomically.mock.calls.at(-1);
    expect(written.targetKcal).toBe(2400);
    expect(coachOutput.appliedAdjustments.dietBreakReturn).toMatchObject({ newKcal: 2400, breakAt: BREAK_AT });
  });

  test.each([
    ['answered already on another week or phone', () => { history = [BROKE, { appliedAdjustments: { dietBreakReturn: { appliedAt: Date.now(), breakAt: BREAK_AT } } }]; }],
    ['the target changed by hand', () => { live = targets(2550); }],
    ['the target raised by hand', () => { live = targets(2900); }],
  ])('a second or stale "yes" does nothing: %s', async (_name, change) => {
    const { tree } = await open();
    change();
    await tap(tree, 'Go back to my plan');
    expect(database.applyCoachCalorieAdjustmentAtomically).not.toHaveBeenCalled();
    expect(drawn(tree)).toContain('This break is already finished, so nothing has changed.');
  });

  test('if the target moved by an accepted increase, the new figures are shown and a second tap is needed', async () => {
    const { tree } = await open();
    history = [BROKE, { appliedAdjustments: { calories: { appliedAt: Date.now(), newKcal: 2825 } } }];
    live = targets(2825);
    await tap(tree, 'Go back to my plan');
    expect(database.applyCoachCalorieAdjustmentAtomically).not.toHaveBeenCalled();
    await tap(tree, 'Go back to my plan');
    expect(database.applyCoachCalorieAdjustmentAtomically.mock.calls.at(-1)[0].targets.targetKcal).toBe(2525);
  });

  test('"Stay at this target" records the answer and writes no target', async () => {
    const { tree } = await open();
    await tap(tree, 'Stay at this target');
    expect(database.applyCoachCalorieAdjustmentAtomically).not.toHaveBeenCalled();
    expect(database.saveCoachOutput.mock.calls.at(-1)[1].declinedAdjustments.dietBreakReturn.breakAt).toBe(BREAK_AT);
  });

  test('Manual mode can end the break, and changes no target', async () => {
    const { tree } = await open({ autonomy: 'manual' });
    expect(button(tree, 'Go back to my plan')).toBeUndefined();
    await tap(tree, 'End the break');
    expect(database.saveCoachOutput.mock.calls.at(-1)[1].declinedAdjustments.dietBreakReturn).toMatchObject({ breakAt: BREAK_AT, ended: true });
    expect(database.applyCoachCalorieAdjustmentAtomically).not.toHaveBeenCalled();
  });

  test('a history that cannot be read holds cuts and asks nothing', async () => {
    await open({ readFails: true });
    const saved = database.saveCoachOutput.mock.calls.at(-1)[1];
    expect(saved.adjustments?.calories?.change ?? 0).toBeGreaterThanOrEqual(0);
    expect(saved.heldDecisions.some((d) => d.code === 'diet_break_unread')).toBe(true);
    expect(saved.dietBreakReturn).toBeUndefined();
  });

  test('a past week never offers live buttons', () => {
    expect(SOURCE).toContain('output?.dietBreakReturn && weekStart === localWeekStartMs() &&');
  });
});
