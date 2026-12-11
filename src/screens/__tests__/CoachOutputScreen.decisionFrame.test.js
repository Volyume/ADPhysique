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
}));
jest.mock('../../components/Toast', () => ({ useToast: () => ({ show: jest.fn(), hide: jest.fn() }), ToastProvider: ({ children }) => children }));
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
const CHANGE = 'Add 2 sets to each muscle group';
const NOTE = 'Your recovery is excellent and your lifts are going up, so there is room for a bigger step up in volume.';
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
      expect(o.whyThisWeek).toBe('Recovery is good and your lifts are going up, so there is a bit more work in the plan this week.');
    }
  });

  test('the coach note is a small muted line with a bulb glyph above the decision, never a lead paragraph', async () => {
    await arrange();
    const { tree } = await mount();
    const note = tree.root.findByProps({ testID: 'coach-note' });
    expect(note.props.accessibilityLabel).toMatch(/^Your coach learns most from consistency\./);
    // The note's text is the small "detail" role (13), not a body paragraph.
    const line = note.findAllByType(Text)[0];
    expect(styleOf(line).fontSize).toBeLessThanOrEqual(13);
    // And it sits before the decision, not after it.
    const all = textsOf(tree);
    const at = (needle) => all.findIndex((t) => t.includes(needle));
    expect(at('Your coach learns most from consistency')).toBeGreaterThan(-1);
    expect(at('Your coach learns most from consistency')).toBeLessThan(at('Training next week'));
  });

  test('the week line is the check-in\'s own, sentence case, with no year', async () => {
    await arrange();
    const { tree } = await mount();
    const range = formatWeekRange(new Date(THIS_WEEK));
    const line = textsOf(tree).find((t) => t.includes(range));
    expect(line).toBeDefined();
    expect(line).toMatch(/^Week \d+ · .+ · /);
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
    const WHY = 'Recovery is good and your lifts are going up, so there is a bit more work in the plan this week.';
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

  // LOC-1018 (DC1): the approved frame has no "What stays the same" panel; the Nutrition panel carries the message.
  // The held-decisions card is mounted directly with the persona's own hold ("Calorie target stays the same. Your
  // weight trend is on target.") and draws nothing; with a safety block beside it, the block alone.
  test('a plain hold draws no "What stays the same" rows; a safety block beside it is drawn, the hold is not', () => {
    const { HeldDecisionsCard } = require('../CoachOutputScreen');
    const hold = { type: 'calorie_hold', reason: 'Calorie target stays the same. Your weight trend is on target.' };
    let tree;
    TestRenderer.act(() => { tree = TestRenderer.create(React.createElement(HeldDecisionsCard, { decisions: [hold], energyUnit: 'kcal' })); });
    expect(tree.toJSON()).toBeNull();
    TestRenderer.act(() => { tree.unmount(); });
    TestRenderer.act(() => {
      tree = TestRenderer.create(React.createElement(HeldDecisionsCard, { decisions: [hold, { type: 'ed_pattern_cleared' }], energyUnit: 'kcal' }));
    });
    const text = flat(tree);
    const { ED_PATTERN_CLEARED_COPY } = require('../../lib/whyThisTemplates');
    expect(text).toContain(ED_PATTERN_CLEARED_COPY.title);
    expect(text).not.toContain('Calorie target stays the same');
    expect(text).not.toContain('Your weight trend is on target');
    TestRenderer.act(() => { tree.unmount(); });
  });

  test('(LOC-1018, DC1) hasSafetyDecision is true for each safety decision and false for a plain hold', () => {
    const { hasSafetyDecision } = require('../CoachOutputScreen');
    expect(hasSafetyDecision([{ type: 'ed_pattern_lockout' }])).toBe(true);
    expect(hasSafetyDecision([{ type: 'ed_pattern_cleared' }])).toBe(true);
    expect(hasSafetyDecision([{ type: 'rapid_loss_corrected' }, { type: 'calorie_hold' }])).toBe(true);
    expect(hasSafetyDecision([{ type: 'calorie_hold' }, { type: 'volume_hold' }])).toBe(false);
    expect(hasSafetyDecision([])).toBe(false);
    expect(hasSafetyDecision(null)).toBe(false);
    expect(hasSafetyDecision(undefined)).toBe(false);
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
    const trend = tree.root.find((n) => n.props?.testID === 'week-row-coaching-trend');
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
