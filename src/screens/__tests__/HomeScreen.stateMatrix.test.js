// lead ruling 2026-12-23: text a person reads says "workout", not "session"; the wording pins below follow.
/**
 * HomeScreen — Campaign 22 Phase 2, Stage 3: the 18-state matrix suite
 * (HOME-TODAY-UX-SPEC.md §23 "State-matrix suite"; states enumerated in
 * docs/home-today-ux-campaign-22-2026-08-16/STATE-MATRIX-AND-DENSITY.md
 * §1.1-1.2, S1-S18 — S0 is explicitly transient/non-counted in that doc's
 * own words: "Materially different from steady-state only for the frame(s)
 * before resolution... collapses into whichever of S1-S6 the plan state
 * below it would otherwise be").
 *
 * WHY A REAL MOUNT IS POSSIBLE HERE (unlike this screen's other suites).
 * `firstReviewLine.test.js` and every HomeScreen.*.guard.test.js note that
 * "HomeScreen cannot be mounted in this Jest environment" — true only
 * without the mock scaffold those files don't carry. `src/__tests__/
 * screen-mount.test.js` proves the opposite: it mounts HomeScreen (it is in
 * SCREENS_TO_SWEEP) successfully across four store shapes, using a specific
 * mock set for every native/heavy dependency HomeScreen's import graph
 * touches. This file copies that exact mock set (verbatim, same convention)
 * and drives HomeScreen's per-state facts the same way that file's own
 * "Edge: empty arrays" tests do — monkey-patching the real `lib/database`
 * module's exported functions (and a handful of other pure-logic lib
 * modules HomeScreen calls directly: programmePosition, algorithms,
 * activationNudge, reEntryCheck, coachDecision, payments/cascade,
 * plateauSurfacing, coachResponse, differentialPaywall) rather than
 * reverse-engineering realistic SQLite row shapes for every one of
 * loadData()'s dozen-plus chained loaders. Every override is restored in
 * afterEach so state never leaks between tests.
 *
 * WHAT EACH STATE ASSERTS. Per §23: which Today-line occupant (if any)
 * renders (via testID="today-line" and/or its exact text), whether the
 * hero / TodayStrip / first-review-line / footer regions are present (via
 * stable accessibility labels/text each region's real components render —
 * see REGION MARKERS below), and that no retired banner idiom renders (the
 * old bottom check-in nudge sentence, the old everyday trial line, the old
 * "Coach - this week's decision" title).
 *
 * TWO OF THE 18 ARE DELIBERATELY NOT MOUNTED, WITH REASONS RECORDED HERE
 * (never silently skipped, per the build brief):
 *  - S1 (cold-launch skeleton): a single-frame transient render that exists
 *    only until loadData()'s Promise.all resolves; this file's mount helper
 *    (matching screen-mount.test.js's own mountScreen) deliberately flushes
 *    that Promise.all before asserting, so the skeleton frame is never the
 *    thing under test anywhere in this codebase's mount conventions. Its
 *    material claim (skeleton renders BEFORE any content, never after) is a
 *    static JSX fact, not a state permutation, and is pinned by source guard
 *    below instead.
 *  - S15 (early-trial zero-history variant): pre-repair, this was a Home-
 *    rendered content variant (a different trial-card CTA and tap target).
 *    Post FOUNDER-RULINGS-PHASE2 R3, the everyday trial card left Home
 *    entirely — Home shows NOTHING for early trial regardless of the S3/
 *    zero-history distinction (only trial-ENDING, rank 8, ever reaches the
 *    Today line). S15's Home-side distinctness is retired by design; its
 *    surviving distinctness (the S3 tap-target rule, D98-3) lives on
 *    YouScreen, out of this screen's scope. Covered here by the SAME "no
 *    trial content at all" mount used for S14 (see that test) plus the
 *    trialEnding-window source guard.
 */

// ─── Mock scaffold: copied from src/__tests__/screen-mount.test.js (the
// proven-working set for mounting HomeScreen via react-test-renderer). See
// that file's own header for why each of these exists and why none uses
// { virtual: true }. Kept verbatim/same-shape so this file inherits that
// suite's own maintenance, not a second parallel one. ──────────────────────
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
      signInWithPassword: jest.fn(() => Promise.resolve({ data: null, error: null })),
      signUp: jest.fn(() => Promise.resolve({ data: null, error: null })),
      signOut: jest.fn(() => Promise.resolve({ error: null })),
      signInWithOAuth: jest.fn(() => Promise.resolve({ data: null, error: null })),
      exchangeCodeForSession: jest.fn(() => Promise.resolve({ data: null, error: null })),
      setSession: jest.fn(() => Promise.resolve({ data: null, error: null })),
    },
    from: jest.fn(() => ({
      select: jest.fn().mockReturnThis(),
      insert: jest.fn().mockReturnThis(),
      update: jest.fn().mockReturnThis(),
      upsert: jest.fn().mockReturnThis(),
      delete: jest.fn().mockReturnThis(),
      eq: jest.fn().mockReturnThis(),
      gte: jest.fn().mockReturnThis(),
      lte: jest.fn().mockReturnThis(),
      gt: jest.fn().mockReturnThis(),
      lt: jest.fn().mockReturnThis(),
      order: jest.fn().mockReturnThis(),
      limit: jest.fn().mockReturnThis(),
      single: jest.fn(() => Promise.resolve({ data: null, error: null })),
      maybeSingle: jest.fn(() => Promise.resolve({ data: null, error: null })),
      then: (res) => Promise.resolve({ data: [], error: null }).then(res),
    })),
    channel: jest.fn(() => ({ on: jest.fn().mockReturnThis(), subscribe: jest.fn() })),
    rpc: jest.fn(() => Promise.resolve({ data: null, error: null })),
  })),
}));

jest.mock('expo-updates', () => ({
  reloadAsync: jest.fn(() => Promise.resolve()),
  checkForUpdateAsync: jest.fn(() => Promise.resolve({ isAvailable: false })),
  fetchUpdateAsync: jest.fn(() => Promise.resolve({ isNew: false })),
  updateId: null,
  runtimeVersion: '1.0.0',
  channel: null,
  releaseChannel: 'default',
  isEnabled: false,
  isEmbeddedLaunch: true,
  manifest: null,
}));

jest.mock('expo-file-system', () => ({
  documentDirectory: '/tmp/',
  cacheDirectory: '/tmp/',
  bundleDirectory: '/tmp/',
  writeAsStringAsync: jest.fn(() => Promise.resolve()),
  readAsStringAsync: jest.fn(() => Promise.resolve('')),
  deleteAsync: jest.fn(() => Promise.resolve()),
  getInfoAsync: jest.fn(() => Promise.resolve({ exists: false })),
  makeDirectoryAsync: jest.fn(() => Promise.resolve()),
  copyAsync: jest.fn(() => Promise.resolve()),
  EncodingType: { UTF8: 'utf8', Base64: 'base64' },
}));

jest.mock('expo-sharing', () => ({
  isAvailableAsync: jest.fn(() => Promise.resolve(true)),
  shareAsync: jest.fn(() => Promise.resolve()),
}));

jest.mock('expo-document-picker', () => ({
  getDocumentAsync: jest.fn(() => Promise.resolve({ type: 'cancel' })),
}));

jest.mock('expo-image-picker', () => ({
  launchCameraAsync: jest.fn(() => Promise.resolve({ canceled: true })),
  requestCameraPermissionsAsync: jest.fn(() => Promise.resolve({ granted: true })),
  MediaTypeOptions: { Images: 'Images' },
}));

jest.mock('expo-print', () => ({
  printToFileAsync: jest.fn(() => Promise.resolve({ uri: '' })),
}));

jest.mock('expo-av', () => ({
  Audio: { Sound: { createAsync: jest.fn(() => Promise.resolve({ sound: { unloadAsync: jest.fn() } })) } },
}));

jest.mock('expo-store-review', () => ({
  isAvailableAsync: jest.fn(() => Promise.resolve(true)),
  requestReview: jest.fn(() => Promise.resolve()),
}));

jest.mock('expo-task-manager', () => ({
  defineTask: jest.fn(),
  isTaskRegisteredAsync: jest.fn(() => Promise.resolve(false)),
  unregisterTaskAsync: jest.fn(() => Promise.resolve()),
}));

jest.mock('expo-background-fetch', () => ({
  registerTaskAsync: jest.fn(() => Promise.resolve()),
  unregisterTaskAsync: jest.fn(() => Promise.resolve()),
  setMinimumIntervalAsync: jest.fn(() => Promise.resolve()),
  BackgroundFetchResult: { NewData: 1, NoData: 2, Failed: 3 },
  BackgroundFetchStatus: { Available: 3 },
  getStatusAsync: jest.fn(() => Promise.resolve(3)),
}));

jest.mock('expo-sensors', () => ({
  Pedometer: { isAvailableAsync: jest.fn(() => Promise.resolve(false)), watchStepCount: jest.fn(() => ({ remove: () => {} })) },
}));

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
  selectionAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
}));

jest.mock('expo-image', () => {
  const React = require('react');
  return { Image: props => React.createElement('Image', props) };
});

jest.mock('expo-linear-gradient', () => {
  const React = require('react');
  return { LinearGradient: props => React.createElement('LinearGradient', props, props.children) };
});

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

jest.mock('@sentry/react-native', () => ({
  init: jest.fn(),
  captureException: jest.fn(),
  captureMessage: jest.fn(),
  addBreadcrumb: jest.fn(),
  setUser: jest.fn(),
  setTag: jest.fn(),
  withScope: jest.fn(cb => cb({ setTag: () => {}, setContext: () => {}, setUser: () => {} })),
}));

jest.mock('@shopify/react-native-skia', () => ({
  Canvas: 'Canvas', Path: 'Path', Skia: { Path: { Make: () => ({ moveTo: () => {}, lineTo: () => {}, close: () => {} }) } },
  useFont: () => null, useImage: () => null,
}));

jest.mock('react-native-svg', () => {
  const React = require('react');
  const mk = name => props => React.createElement(name, props, props.children);
  return {
    __esModule: true,
    Svg: mk('Svg'), Path: mk('Path'), G: mk('G'), Circle: mk('Circle'),
    Rect: mk('Rect'), Line: mk('Line'), Text: mk('Text'), Defs: mk('Defs'),
    LinearGradient: mk('LinearGradient'), Stop: mk('Stop'), ClipPath: mk('ClipPath'),
    default: mk('Svg'),
  };
});

jest.mock('react-native-webview', () => {
  const React = require('react');
  return { WebView: props => React.createElement('WebView', props), default: props => React.createElement('WebView', props) };
});

jest.mock('react-native-gesture-handler', () => {
  const React = require('react');
  const passthrough = name => props => React.createElement(name, props, props.children);
  const gestureStub = new Proxy({}, { get: () => () => gestureStub });
  return {
    GestureHandlerRootView: passthrough('GHRoot'),
    GestureDetector: passthrough('GestureDetector'),
    ScrollView: passthrough('GHScrollView'),
    Gesture: { Pan: () => gestureStub, Tap: () => gestureStub, LongPress: () => gestureStub },
    PanGestureHandler: passthrough('PanGH'),
    TapGestureHandler: passthrough('TapGH'),
    State: {},
    Directions: {},
    gestureHandlerRootHOC: c => c,
  };
});

jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ navigate: jest.fn(), goBack: jest.fn(), replace: jest.fn(), addListener: () => () => {}, setOptions: jest.fn(), dispatch: jest.fn(), getParent: () => ({ addListener: () => () => {} }) }),
  useRoute: () => ({ params: {} }),
  useFocusEffect: (cb) => { require('react').useEffect(() => cb(), []); },
  useIsFocused: () => true,
  useScrollToTop: jest.fn(),
  NavigationContainer: ({ children }) => children,
  StackActions: { popToTop: jest.fn(), replace: jest.fn(), push: jest.fn() },
  CommonActions: { navigate: jest.fn(), reset: jest.fn() },
}));

jest.mock('../../components/Toast', () => {
  const React = require('react');
  return {
    useToast: () => ({ show: jest.fn(), hide: jest.fn() }),
    ToastProvider: ({ children }) => children,
    default: props => React.createElement('Toast', props),
  };
});

jest.mock('../../components/FeedbackSheet', () => {
  const React = require('react');
  return {
    useFeedback: () => ({ open: jest.fn(), close: jest.fn() }),
    FeedbackProvider: ({ children }) => children,
    default: props => React.createElement('FeedbackSheet', props),
  };
});

jest.mock('../../components/BodyDiagramHeatmap', () => {
  const React = require('react');
  return { __esModule: true, default: props => React.createElement('BodyDiagramHeatmap', props) };
});

jest.mock('rest-timer-live', () => ({ start: jest.fn(), stop: jest.fn(), update: jest.fn() }));
jest.mock('live-activity', () => ({ start: jest.fn(), stop: jest.fn(), update: jest.fn() }));

global.__DEV__ = false;
if (typeof global.requestAnimationFrame === 'undefined') {
  global.requestAnimationFrame = (cb) => setTimeout(() => cb(Date.now()), 0);
  global.cancelAnimationFrame = (id) => clearTimeout(id);
}

jest.setTimeout(20_000);

// LOC-948: two things that used to differ from run to run.
// 1. The clock. The fixtures read Date.now() and new Date(), so every run saw
//    its own day and week. It is pinned to one fixed instant (override with
//    TEST_CLOCK_NOW to sweep the weekdays; see helpers/pinClock.js).
// 2. The screen's first load. The first mount used to require HomeScreen inside
//    the test, so a cold transform cache spent that test's 20 s on loading the
//    module graph; the timed-out act() then overlapped the next test's and 65 of
//    86 failed. It is now loaded at module scope with preloadModuleGraph
//    (src/__tests__/mountGuards.js), outside every test's budget.
const { pinClock } = require('../../__tests__/helpers/pinClock');
const restoreClock = pinClock();
afterAll(restoreClock);
// (The module-scope preload sits below, after every mock; the LOC-1095 combine kept that one, not a second.)

const React = require('react');
const TestRenderer = require('react-test-renderer');
const useAppStore = require('../../store/useAppStore').default;

const origConsoleError = console.error;
beforeAll(() => {
  console.error = (msg, ...rest) => {
    const text = typeof msg === 'string' ? msg : String(msg);
    if (/wrap.*act|environment has been torn down|Cannot log after tests|Each child in a list|react-test-renderer is deprecated/i.test(text)) return;
    origConsoleError(msg, ...rest);
  };
});
afterAll(() => { console.error = origConsoleError; });

function makeNav() {
  const nav = {
    navigate: jest.fn(), goBack: jest.fn(), replace: jest.fn(), push: jest.fn(), pop: jest.fn(),
    popToTop: jest.fn(), reset: jest.fn(), setOptions: jest.fn(), setParams: jest.fn(), dispatch: jest.fn(),
    addListener: jest.fn(() => () => {}), removeListener: jest.fn(), canGoBack: jest.fn(() => true),
    isFocused: jest.fn(() => true), getId: jest.fn(() => 'test-route'), getState: jest.fn(() => ({ routes: [], index: 0 })),
  };
  nav.getParent = jest.fn(() => nav);
  return nav;
}

let currentTree = null;

async function mountHome(props = {}) {
  const errors = [];
  const origErr = console.error;
  console.error = (msg) => {
    const text = typeof msg === 'string' ? msg : String(msg);
    if (/wrap.*act|environment has been torn down|Cannot log after tests|Each child in a list|Function components cannot be given refs|forwardRef|inside StrictMode|react-test-renderer is deprecated/i.test(text)) return;
    errors.push(text);
  };
  const HomeScreen = require('../HomeScreen').default;
  let tree = null;
  try {
    await TestRenderer.act(async () => {
      tree = TestRenderer.create(
        React.createElement(HomeScreen, { navigation: makeNav(), route: { params: {}, name: 'Test' }, ...props }),
      );
    });
    await TestRenderer.act(async () => {
      for (let i = 0; i < 20; i++) await Promise.resolve();
      await new Promise(r => setImmediate(r));
      for (let i = 0; i < 15; i++) await Promise.resolve();
    });
  } finally {
    console.error = origErr;
  }
  currentTree = tree;
  return { tree, errors };
}

afterEach(() => {
  if (currentTree) {
    try { TestRenderer.act(() => { currentTree.unmount(); }); } catch (_) {}
    currentTree = null;
  }
});

// ─── Tree helpers ───────────────────────────────────────────────────────────

function flattenText(tree) {
  const out = [];
  (function visit(node) {
    if (node == null) return;
    if (typeof node === 'string' || typeof node === 'number') { out.push(String(node)); return; }
    const c = node.children;
    if (Array.isArray(c)) c.forEach(visit); else if (c) visit(c);
  })(tree.toJSON());
  return out.join(' ');
}

// Host-component nodes only (n.type is a string like 'TouchableOpacity'):
// react-test-renderer's findAll also walks the COMPOSITE instance for a
// given host node (e.g. the memoised TodayLine component itself, which
// forwards testID straight through), so counting every match double/triple
// counts one rendered element. Host-only gives a true "how many actually
// rendered" count.
function findByTestID(tree, testID) {
  return tree.root.findAll((n) => typeof n.type === 'string' && n.props?.testID === testID);
}

function findByLabel(tree, matcher) {
  const test = matcher instanceof RegExp ? (l) => matcher.test(l)
    : typeof matcher === 'function' ? matcher
    : (l) => l === matcher;
  return tree.root.findAll((n) => typeof n.type === 'string' && typeof n.props?.accessibilityLabel === 'string' && test(n.props.accessibilityLabel));
}

// Region markers: each is a stable accessibilityLabel/text the real
// component renders regardless of which content variant is showing, so
// "is this region present" never depends on copy.
// The RENDERED text inside a host node (not its accessibilityLabel, which
// for a couple of occupants — coach_decision, check_in — is a fixed generic
// phrase distinct from the actual one-sentence copy the spec pins).
function textOf(node) {
  if (!node) return null;
  const texts = node.findAll((n) => typeof n.type === 'string' && n.type === 'Text');
  return texts.map((t) => (Array.isArray(t.props.children) ? t.props.children.join('') : t.props.children)).join('');
}

// Flag on (the redesign ships on in 4.0.0): the Today line is the "needs you"
// row, which draws its action word (ATTENTION_ACTION, e.g. "See why", "Check
// in") after the sentence in the same row. The sentence is still pinned in
// full; the action word is read from the live table for the occupant's key.
const { ATTENTION_ACTION } = require('../../components/home/TodayDesign');
const withAction = (sentence, key) => {
  expect(ATTENTION_ACTION[key]).toBeTruthy();
  return `${sentence}${ATTENTION_ACTION[key]}`;
};

const REGION = {
  todayLine: (tree) => findByTestID(tree, 'today-line').length > 0,
  // Flag on, a figure and its unit are joined by U+00A0 ("2350\u00a0kcal"); the
  // sentences below pin the figures, so the line is read with plain spaces.
  todayLineText: (tree) => textOf(findByTestID(tree, 'today-line')[0])?.replace(/\u00a0/g, ' ') ?? null,
  firstReviewLine: (tree) => findByTestID(tree, 'first-review-line').length > 0,
  heroActive: (tree) => findByLabel(tree, 'Continue active workout').length > 0,
  heroPlanned: (tree) => findByLabel(tree, /^Change workout$/).length > 0,
  // LOC-869: the approved empty frame says "Choose your plan" (it said "No active plan yet").
  heroNoPlan: (tree) => flattenText(tree).includes('Choose your plan'),
  // F-18 (evidence B-1/B-2/B-3): the three hero states added by the final
  // certification repair. Matched on their own copy, as heroNoPlan already
  // is, because none of them carries the training hero's options button.
  heroWeekComplete: (tree) => flattenText(tree).includes('Week complete'),
  heroBlockComplete: (tree) => flattenText(tree).includes('Block complete'),
  heroPlanNoSessions: (tree) => flattenText(tree).includes('Your plan has no workouts yet'),
  welcomeCard: (tree) => findByLabel(tree, 'Dismiss the welcome guide').length > 0,
  todayStrip: (tree) => flattenText(tree).includes('Morning weight'),
  footerLastSession: (tree) => findByLabel(tree, 'Open workout history').length > 0,
  teaser: (tree) => findByLabel(tree, 'Learn about Pro coaching').length > 0,
};

// ─── Lib module handles + default (safe/empty) fixtures ───────────────────
// Every function HomeScreen calls directly from these modules is overridden
// per test and restored in afterEach, exactly like screen-mount.test.js's
// own "Edge: empty arrays" pattern (monkey-patching the real module object,
// which HomeScreen's Babel-compiled CJS interop reads live at call time).

const database = require('../../lib/database');
const programmePositionMod = require('../../lib/programmePosition');
const algorithmsMod = require('../../lib/algorithms');
const activationNudgeMod = require('../../lib/activationNudge');
const reEntryCheckMod = require('../../lib/reEntryCheck');
const coachDecisionMod = require('../../lib/coachDecision');
const plateauSurfacingMod = require('../../lib/plateauSurfacing');
const AsyncStorage = require('@react-native-async-storage/async-storage').default;

// FOUNDER DECISION (fully free, no tier split, no trial): HomeScreen no
// longer imports lib/payments/cascade, lib/coachResponse or
// lib/differentialPaywall at all (the trial-ending fact, the free-tier
// weekly line and the differential paywall badge are retired), so their
// module handles and DEFAULT_LIB/LIB_MODULES entries (stageOf,
// canStillTrial, trialEndsAtMs, daysRemaining, buildFreeCoachLine,
// detectDifferentialTrigger) are retired with them.
const DEFAULT_DB = {
  getActivePlan: async () => null,
  getRoutinesForPlan: async () => [],
  getCurrentMesocycleWeek: async () => null,
  getLatestCoachOutput: async () => null,
  getLatestCheckin: async () => null,
  getAllWorkouts: async () => [],
  getWorkoutSetsSince: async () => [],
  getWorkoutSetsForWorkout: async () => [],
  getMorningWeightToday: async () => null,
  getMorningWeights: async () => [],
  getMorningWeightsLast14Days: async () => [],
  getOpenEdPatternFlag: async () => false,
  getAllRoutineExerciseCounts: async () => ({}),
  getRecentWorkoutFeedback: async () => [],
  getPlannedMuscleVolume: async () => [],
  getAllExercises: async () => [],
  getPlannedMuscleVolumeForBlock: async () => [],
  getAllMesocyclesForUser: async () => [],
  getRoutineExercisesWithDetails: async () => [],
  getExerciseById: async () => null,
};
const DEFAULT_LIB = {
  resolveProgrammePosition: async () => null,
  shouldDeload: () => ({ deload: false }),
  resolveActivationNudge: () => null,
  reEntryCheckDue: () => null,
  isCompletedCoachDecision: () => false,
  selectPlateauForBanner: () => null,
};

const LIB_MODULES = {
  resolveProgrammePosition: programmePositionMod,
  shouldDeload: algorithmsMod,
  resolveActivationNudge: activationNudgeMod,
  reEntryCheckDue: reEntryCheckMod,
  isCompletedCoachDecision: coachDecisionMod,
  selectPlateauForBanner: plateauSurfacingMod,
};

let dbOriginals = null;
let libOriginals = null;

function applyFixture({ db = {}, lib = {} } = {}) {
  dbOriginals = {};
  for (const key of Object.keys(DEFAULT_DB)) {
    dbOriginals[key] = database[key];
    database[key] = db[key] ?? DEFAULT_DB[key];
  }
  libOriginals = {};
  for (const key of Object.keys(DEFAULT_LIB)) {
    const mod = LIB_MODULES[key];
    libOriginals[key] = mod[key];
    mod[key] = lib[key] ?? DEFAULT_LIB[key];
  }
}

function restoreFixture() {
  if (dbOriginals) { for (const k of Object.keys(dbOriginals)) database[k] = dbOriginals[k]; dbOriginals = null; }
  if (libOriginals) { for (const k of Object.keys(libOriginals)) { LIB_MODULES[k][k] = libOriginals[k]; } libOriginals = null; }
}

afterEach(async () => {
  restoreFixture();
  await AsyncStorage.clear();
});

const PRO_USER = {
  user: { id: 'u-state-matrix', email: 't@e.com', isLocal: false },
  session: { user: { id: 'u-state-matrix', created_at: '2020-01-01T00:00:00.000Z' } },
  tier: 'pro',
  firstRunComplete: true,
  userProfile: { firstName: 'Alex', goal: 'lean_gain', trainingFocus: 'hypertrophy', units: 'metric' },
  activeWorkout: null,
  bodyWeightUnits: 'kg',
};
const FREE_USER = { ...PRO_USER, tier: 'free' };

const ROUTINE = { id: 'r1', name: 'Push Day' };
const NEXT_SESSION = { routineId: 'r1', name: 'Push Day' };
function withPlan() {
  return {
    getActivePlan: async () => ({ id: 'p1', name: 'My Plan' }),
    getRoutinesForPlan: async () => [ROUTINE],
  };
}
function programmePosition(recoveryState = null) {
  return async () => ({
    nextSession: NEXT_SESSION,
    sessions: [{ routineId: 'r1', state: 'outstanding' }],
    activeWeekId: 'w1',
    blockId: 'b1',
    recoveryState,
    weekResolved: false,
  });
}
// F-18 (B-1): the position with every required session resolved. This is what
// `resolveProgrammePosition` really returns once the week's work is done -
// `nextSession: null` with `weekResolved: true` - and the real isWeekComplete
// (deliberately NOT stubbed by applyFixture) reads it.
function resolvedWeekPosition(recoveryState = null) {
  return async () => ({
    nextSession: null,
    sessions: [{ routineId: 'r1', state: 'completed' }],
    activeWeekId: 'w1',
    blockId: 'b1',
    recoveryState,
    weekResolved: true,
  });
}
function completedWorkout(id, daysAgo = 1) {
  return { id, isCompleted: true, startedAt: Date.now() - daysAgo * 86400000, endedAt: Date.now() - daysAgo * 86400000 };
}

// LOC-1002: load HomeScreen and the modules it requires lazily here, while Jest
// collects the file, not inside the first test's budget. mountHome required it
// lazily, so on a cold transform cache the first test compiled the whole Home
// graph inside its own 20 s limit (41 s measured, then 17 of 23 failed in
// sequence); it only passed in a full run because HomeScreen.redesign had
// warmed the cache first.
// After every mock and fixture above, so the screen sees the same modules a
// test would (src/__tests__/mountGuards.js).
const { preloadModuleGraph } = require('../../__tests__/mountGuards');
preloadModuleGraph(require.resolve('../HomeScreen'));

// ─── S2 — active workout in progress: resume outranks every P1 occupant ───
describe('State matrix — S2: active workout in progress', () => {
  test('Continue card renders; Today line is silent even with block-complete AND coach-decision eligible', async () => {
    applyFixture({
      db: {
        ...withPlan(),
        getCurrentMesocycleWeek: async () => ({ awaitingDecision: true, mesocycleId: 'm1' }),
        getLatestCoachOutput: async () => ({ weekStart: Date.now(), adjustments: { calories: { applied: true, newKcal: 2200 } }, hasEnoughData: true }),
      },
      lib: { resolveProgrammePosition: programmePosition(null), isCompletedCoachDecision: () => true },
    });
    const { errors } = await mountHome({});
    expect(errors).toEqual([]);
    useAppStore.setState({ ...PRO_USER, activeWorkout: { id: 'aw1', startedAt: Date.now() } });
    // Re-mount with activeWorkout set (store must be set before mount so the
    // hasActiveWorkout branch is live on first render).
    if (currentTree) { TestRenderer.act(() => currentTree.unmount()); currentTree = null; }
    const second = await mountHome({});
    expect(second.errors).toEqual([]);
    expect(REGION.heroActive(second.tree)).toBe(true);
    expect(REGION.heroPlanned(second.tree)).toBe(false);
    expect(REGION.todayLine(second.tree)).toBe(false);
  });
});

// ─── S3 — established Pro, normal day, nothing eligible ───────────────────
describe('State matrix — S3: established Pro, normal day, no banner eligible', () => {
  test('hero + TodayStrip + footer render; Today line is silent', async () => {
    useAppStore.setState(PRO_USER);
    applyFixture({
      db: {
        ...withPlan(),
        getAllWorkouts: async () => [completedWorkout('w1', 1)],
        getCurrentMesocycleWeek: async () => ({ weekIndex: 2, plannedWeeks: 6, mesocycleId: 'm1', recoveryState: null }),
        // Logged so the first-review conflict-day fact (rank 4.5) does not
        // itself become an unintended Today-line occupant in this "nothing
        // eligible" baseline.
        getMorningWeightToday: async () => ({ weightKg: 82 }),
      },
      lib: { resolveProgrammePosition: programmePosition(null) },
    });
    const { tree, errors } = await mountHome({});
    expect(errors).toEqual([]);
    expect(REGION.heroPlanned(tree)).toBe(true);
    expect(REGION.todayStrip(tree)).toBe(true);
    // RE-POINTED (D231, app layout rework batch 2): the last-session row left
    // Today for Train's Recent sessions.
    expect(REGION.footerLastSession(tree)).toBe(false);
    expect(REGION.todayLine(tree)).toBe(false);
  });
});

// ─── S4 — fresh coach review, meaningful calorie change ───────────────────
describe('State matrix — S4: established Pro, fresh coach review', () => {
  test('Today line carries the calorie-change sentence (copy contract item 2)', async () => {
    useAppStore.setState(PRO_USER);
    applyFixture({
      db: {
        ...withPlan(),
        getAllWorkouts: async () => [completedWorkout('w1', 1)],
        getLatestCoachOutput: async () => ({ weekStart: Date.now(), adjustments: { calories: { applied: true, newKcal: 2350 } }, hasEnoughData: true }),
      },
      lib: { resolveProgrammePosition: programmePosition(null), isCompletedCoachDecision: () => true },
    });
    const { tree, errors } = await mountHome({});
    expect(errors).toEqual([]);
    expect(REGION.todayLine(tree)).toBe(true);
    expect(REGION.todayLineText(tree)).toBe(withAction('Calories adjusted to 2350 kcal. See why.', 'coach_decision'));
    expect(flattenText(tree)).not.toMatch(/Coach - this week/);
  });
});

// ─── S5 — coach output exists but decision NOT complete ───────────────────
describe('State matrix — S5: coach output exists, decision not complete', () => {
  test('no coaching signal reaches the Today line', async () => {
    useAppStore.setState(PRO_USER);
    applyFixture({
      db: {
        ...withPlan(),
        getAllWorkouts: async () => [completedWorkout('w1', 1)],
        getLatestCoachOutput: async () => ({ weekStart: Date.now(), hasEnoughData: false }),
        getMorningWeightToday: async () => ({ weightKg: 82 }),
      },
      lib: { resolveProgrammePosition: programmePosition(null), isCompletedCoachDecision: () => false },
    });
    const { tree, errors } = await mountHome({});
    expect(errors).toEqual([]);
    expect(REGION.todayLine(tree)).toBe(false);
    expect(flattenText(tree)).not.toMatch(/kcal\. See why/);
  });
});

// ─── S6 — planned recovery week (structural) ───────────────────────────────
describe('State matrix — S6: recovery week SCHEDULED', () => {
  test('Today line carries the ONE recovery voice; no separate always-on recovery card', async () => {
    useAppStore.setState(PRO_USER);
    const RECOVERY = { state: 'planned_block_recovery', weekIndex: 6, plannedWeeks: 6, recoveryWeek: 6, weeksToRecovery: 0 };
    applyFixture({
      db: {
        ...withPlan(),
        getAllWorkouts: async () => [completedWorkout('w1', 1)],
        getCurrentMesocycleWeek: async () => ({ weekIndex: 6, plannedWeeks: 6, mesocycleId: 'm1', isDeload: true, recoveryState: RECOVERY }),
        getMorningWeightToday: async () => ({ weightKg: 82 }),
      },
      lib: { resolveProgrammePosition: programmePosition(RECOVERY) },
    });
    const { tree, errors } = await mountHome({});
    expect(errors).toEqual([]);
    expect(REGION.todayLineText(tree)).toBe(withAction('Recovery week. Training is deliberately lighter. What that means.', 'recovery_state'));
    // RecoveryStateCard's OWN heading text must not ALSO appear unprompted
    // (it now only renders inside the tap-through detail sheet, closed by
    // default) — the structural recovery fact has exactly one voice here.
    expect(flattenText(tree)).not.toMatch(/You have finished the hard-training part/);
  });
});

// ─── S7 — adaptive recovery adjustment (mid-block) ─────────────────────────
describe('State matrix — S7: recovery ADAPTIVE ADJUSTMENT', () => {
  test('Today says nothing about an unscheduled reduction (D224)', async () => {
    useAppStore.setState(PRO_USER);
    const RECOVERY = { state: 'adaptive_recovery_adjustment', weekIndex: 3, plannedWeeks: 6, recoveryWeek: 6, weeksToRecovery: 3 };
    applyFixture({
      db: {
        ...withPlan(),
        getAllWorkouts: async () => [completedWorkout('w1', 1)],
        getCurrentMesocycleWeek: async () => ({ weekIndex: 3, plannedWeeks: 6, mesocycleId: 'm1', isDeload: true, recoveryState: RECOVERY }),
        getMorningWeightToday: async () => ({ weightKg: 82 }),
      },
      lib: { resolveProgrammePosition: programmePosition(RECOVERY) },
    });
    const { tree, errors } = await mountHome({});
    expect(errors).toEqual([]);
    // RE-ANCHORED D224 (founder order 2026-10-11, on Today: "Remove the
    // recovery data from today. I don't want it there full stop."): the
    // adaptive adjustment is a recovery reading and is not on Today (the
    // workout screen explains it when the session opens).
    expect(REGION.todayLineText(tree)).toBeNull();
    expect(flattenText(tree)).not.toMatch(/Recovery week|lighter for now|Recovery-adjusted/);
  });
});

// ─── S8 — data-driven deload SUGGESTED (no structural state) ───────────────
describe('State matrix — S8: deload suggested, data-driven only', () => {
  test('Today does not carry the fatigue suggestion (D224)', async () => {
    useAppStore.setState(PRO_USER);
    applyFixture({
      db: {
        ...withPlan(),
        getAllWorkouts: async () => [completedWorkout('w1', 1)],
        getCurrentMesocycleWeek: async () => ({ weekIndex: 2, plannedWeeks: 6, mesocycleId: 'm1', isDeload: false, recoveryState: null }),
        getMorningWeightToday: async () => ({ weightKg: 82 }),
      },
      lib: {
        resolveProgrammePosition: programmePosition(null),
        shouldDeload: () => ({ deload: true, reasons: ['Rep performance has been trending down.'] }),
      },
    });
    const { tree, errors } = await mountHome({});
    expect(errors).toEqual([]);
    // RE-ANCHORED D224: the fatigue-based suggestion is a recovery reading;
    // it is not on Today (Progress keeps its own deload alert).
    expect(REGION.todayLineText(tree)).toBeNull();
    expect(flattenText(tree)).not.toMatch(/fatigue/i);
  });
});

// ─── S9 — block finished, awaiting decision ────────────────────────────────
describe('State matrix — S9: block finished, awaiting decision', () => {
  test('the main card IS the decision, so the Today line does not say "Block finished" again (D231 dedupe)', async () => {
    useAppStore.setState(PRO_USER);
    applyFixture({
      db: {
        ...withPlan(),
        getAllWorkouts: async () => [completedWorkout('w1', 1)],
        getCurrentMesocycleWeek: async () => ({ awaitingDecision: true, mesocycleId: 'm1', weekIndex: 6, plannedWeeks: 6 }),
        getLatestCoachOutput: async () => ({ weekStart: Date.now(), adjustments: { calories: { applied: true, newKcal: 2100 } }, hasEnoughData: true }),
      },
      lib: { resolveProgrammePosition: programmePosition(null), isCompletedCoachDecision: () => true },
    });
    const { tree, errors } = await mountHome({});
    expect(errors).toEqual([]);
    // RE-POINTED (D231, app layout rework batch 1): this state used to put
    // "Block finished. Choose what comes next." on the Today line directly
    // above the "Block complete" main card saying the same thing. While the
    // main card shows "Block complete" the line does not repeat it, so the
    // next eligible occupant (here the coach decision) takes the line.
    expect(REGION.todayLineText(tree)).toBe(withAction('Calories adjusted to 2100 kcal. See why.', 'coach_decision'));
    expect(flattenText(tree)).not.toContain('Block finished. Choose what comes next.');
    // RE-PINNED (F-18 / B-3): this state used to render the training hero
    // ("Start workout", eyebrow "Day 1 of N") directly beneath a Today line
    // saying the block was complete. The hero IS the decision now.
    expect(REGION.heroBlockComplete(tree)).toBe(true);
    expect(REGION.heroPlanned(tree)).toBe(false);
    expect(flattenText(tree)).not.toContain('Day 1 of');
  });
});

// ─── F-18 hero states (evidence B-1, B-2, B-3) ─────────────────────────────
describe('Hero precedence — week complete (B-1)', () => {
  test('a resolved week states the week is done and never re-offers session 1', async () => {
    useAppStore.setState(PRO_USER);
    applyFixture({
      db: { ...withPlan(), getAllWorkouts: async () => [completedWorkout('w1', 0)] },
      lib: { resolveProgrammePosition: resolvedWeekPosition(null) },
    });
    const { tree, errors } = await mountHome({});
    expect(errors).toEqual([]);
    const txt = flattenText(tree);
    expect(REGION.heroWeekComplete(tree)).toBe(true);
    expect(txt).toContain('Week complete');
    expect(txt).toContain('Your new week starts on Monday');
    // The defect: routines[0] handed back as "Day 1 of N" with a Start
    // action and an "On track for this block." chip, as if work were due.
    expect(txt).not.toContain('Day 1 of');
    expect(txt).not.toContain('Start workout');
    expect(txt).not.toContain('On track for this block.');
    expect(REGION.heroPlanned(tree)).toBe(false);
    // An extra session stays available, as a deliberate choice.
    expect(findByLabel(tree, 'Do another workout from your plan').length).toBeGreaterThan(0);
  });
});

// Founder device report 2026-10-17 (2.20.0, authored plan): on a complete
// week, "Do another session" -> pick a day left Home on "No active plan yet",
// with no way to start. loadNextWorkout sets nextWorkout to null on a resolved
// week (the B-1 guard), and the training hero was gated on `nextWorkout`
// rather than on the session the hero actually shows (displayWorkout = the
// sheet's pick, else nextWorkout), so the pick fell through every hero state
// to the no-plan empty state. Mounted, the full tap path, both announcement
// states.
async function pressByLabel(tree, label) {
  const node = findByLabel(tree, label)[0];
  expect(node).toBeTruthy();
  await TestRenderer.act(async () => {
    node.props.onPress();
    for (let i = 0; i < 10; i++) await Promise.resolve();
  });
}

describe('Hero precedence — choosing a workout after the announcement states', () => {
  test('week complete: picking a day from the sheet shows that session with Start, never "No active plan yet"', async () => {
    useAppStore.setState(PRO_USER);
    applyFixture({
      db: { ...withPlan(), getAllWorkouts: async () => [completedWorkout('w1', 0)] },
      lib: { resolveProgrammePosition: resolvedWeekPosition(null) },
    });
    const { tree, errors } = await mountHome({});
    expect(errors).toEqual([]);
    expect(REGION.heroWeekComplete(tree)).toBe(true);
    await pressByLabel(tree, 'Do another workout from your plan');
    await pressByLabel(tree, 'Day 1, Push Day');
    expect(REGION.heroNoPlan(tree)).toBe(false);
    expect(REGION.heroWeekComplete(tree)).toBe(false);
    expect(REGION.heroPlanned(tree)).toBe(true);
    expect(findByLabel(tree, 'Start Push Day').length).toBeGreaterThan(0);
  });

  test('block awaiting a decision on a resolved week: picking a day shows that session with Start', async () => {
    useAppStore.setState(PRO_USER);
    applyFixture({
      db: {
        ...withPlan(),
        getAllWorkouts: async () => [completedWorkout('w1', 0)],
        getCurrentMesocycleWeek: async () => ({ awaitingDecision: true, mesocycleId: 'm1', weekIndex: 6, plannedWeeks: 6 }),
      },
      lib: { resolveProgrammePosition: resolvedWeekPosition(null) },
    });
    const { tree, errors } = await mountHome({});
    expect(errors).toEqual([]);
    expect(REGION.heroBlockComplete(tree)).toBe(true);
    await pressByLabel(tree, 'Do another workout from your plan');
    await pressByLabel(tree, 'Day 1, Push Day');
    expect(REGION.heroNoPlan(tree)).toBe(false);
    expect(REGION.heroBlockComplete(tree)).toBe(false);
    expect(REGION.heroPlanned(tree)).toBe(true);
    expect(findByLabel(tree, 'Start Push Day').length).toBeGreaterThan(0);
  });
});

describe('Hero precedence — active plan with no sessions (B-2)', () => {
  test('renders its own empty state, never "No active plan yet"', async () => {
    useAppStore.setState(PRO_USER);
    applyFixture({
      db: {
        getActivePlan: async () => ({ id: 'p1', name: 'My Plan' }),
        getRoutinesForPlan: async () => [],
      },
    });
    const { tree, errors } = await mountHome({});
    expect(errors).toEqual([]);
    expect(REGION.heroPlanNoSessions(tree)).toBe(true);
    expect(REGION.heroNoPlan(tree)).toBe(false);
    expect(findByLabel(tree, 'Open your plan to add a workout').length).toBeGreaterThan(0);
  });
});

describe('Hero precedence — an active workout still outranks every new state', () => {
  test('block awaiting a decision AND a resolved week: the resume card wins', async () => {
    useAppStore.setState({ ...PRO_USER, activeWorkout: { id: 'w-live', routineId: 'r1' } });
    applyFixture({
      db: {
        ...withPlan(),
        getCurrentMesocycleWeek: async () => ({ awaitingDecision: true, mesocycleId: 'm1' }),
      },
      lib: { resolveProgrammePosition: resolvedWeekPosition(null) },
    });
    const { tree, errors } = await mountHome({});
    expect(errors).toEqual([]);
    expect(REGION.heroActive(tree)).toBe(true);
    expect(REGION.heroBlockComplete(tree)).toBe(false);
    expect(REGION.heroWeekComplete(tree)).toBe(false);
  });
});

// ─── S10 — established user, normal day ────────────────────────────────────
// FOUNDER DECISION (fully free, no tier split): TodayStrip is no longer
// Free-excluded -- it renders for every account, exactly as the Pro branch
// always did (S3, above).
describe('State matrix — S10: established user, normal day, no plan gaps', () => {
  test('hero + TodayStrip + footer render; Today line silent', async () => {
    useAppStore.setState(PRO_USER);
    applyFixture({
      db: {
        ...withPlan(),
        getAllWorkouts: async () => [completedWorkout('w1', 1)],
      },
      lib: { resolveProgrammePosition: programmePosition(null) },
    });
    const { tree, errors } = await mountHome({});
    expect(errors).toEqual([]);
    expect(REGION.heroPlanned(tree)).toBe(true);
    expect(REGION.todayStrip(tree)).toBe(true);
    // RE-POINTED (D231, app layout rework batch 2): the last-session row left
    // Today for Train's Recent sessions.
    expect(REGION.footerLastSession(tree)).toBe(false);
    expect(REGION.todayLine(tree)).toBe(false);
  });
});

// ─── S11 — Free, no plan, has session history (3+ sessions) ───────────────
describe('State matrix — S11: Free, no plan, session history', () => {
  test('no-plan EmptyState and no last-session row (D231, batch 2: it is on Train); the retired 3-way glance-card duplication never renders', async () => {
    useAppStore.setState(FREE_USER);
    applyFixture({
      db: {
        getActivePlan: async () => null,
        getAllWorkouts: async () => [completedWorkout('w1', 1), completedWorkout('w2', 8), completedWorkout('w3', 15)],
      },
    });
    const { tree, errors } = await mountHome({});
    expect(errors).toEqual([]);
    expect(REGION.heroNoPlan(tree)).toBe(true);
    expect(REGION.footerLastSession(tree)).toBe(false);
    expect(flattenText(tree)).not.toMatch(/Progress at a glance/);
  });
});

// ─── S12/S13 — retired: FOUNDER DECISION (fully free, no tier split) ──────
// The free-coach-line weekly one-liner and the differential paywall badge
// (their shared P3 "attention" slot) are retired entirely along with the
// tier split -- there is no upsell content left to show, so these states no
// longer exist to test. Covered by
// HomeScreen.bannerPriorityCap.test.js's "attention" retirement pins.
describe('State matrix — S12/S13: the free-coach-line and differential-badge attention slot is gone', () => {
  test('neither ever renders, whatever the fixtures say', async () => {
    useAppStore.setState(PRO_USER);
    applyFixture({
      db: {
        ...withPlan(),
        getAllWorkouts: async () => [completedWorkout('w1', 1)],
        getRecentCheckins: async () => [{ weekStart: Date.now() - 86400000, calsAdherence: 'no' }],
        getNutritionTargets: async () => ({ targetKcal: 2200 }),
      },
      lib: { resolveProgrammePosition: programmePosition(null) },
    });
    const { tree, errors } = await mountHome({});
    expect(errors).toEqual([]);
    expect(flattenText(tree)).not.toContain('You trained once this week.');
    expect(flattenText(tree)).not.toContain('Your training is pointing to a lighter week.');
  });
});

// ─── S14/S15 — retired: FOUNDER DECISION (fully free, no trial, no expiry) ─
// The trial (and its rank-8 "trial ending" Today-line occupant) is gone
// entirely, not merely rehomed -- there is no trial state left to isolate.
describe('State matrix — S14/S15: the trial is fully retired', () => {
  test('Home shows no trial content whatsoever, whatever the fixtures say', async () => {
    useAppStore.setState(PRO_USER);
    applyFixture({
      db: { ...withPlan(), getAllWorkouts: async () => [completedWorkout('w1', 1)] },
      lib: { resolveProgrammePosition: programmePosition(null) },
    });
    const { tree, errors } = await mountHome({});
    expect(errors).toEqual([]);
    // The line legitimately present here is the first-review conflict-day
    // occupant (rank 4.5, unrelated to trial state) since today's weigh-in
    // is not logged in this fixture -- the point of this state is that NO
    // trial-flavoured content ever reaches Home, checked directly.
    expect(flattenText(tree).toLowerCase()).not.toMatch(/trial/);
  });
});

// ─── S16 — check-in day ────────────────────────────────────────────────────
describe('State matrix — S16: check-in due on the scheduled day', () => {
  test('the weekly check-in occupies the Today line', async () => {
    useAppStore.setState(PRO_USER);
    const today = new Date().getDay();
    await AsyncStorage.setItem('@volyume_notification_prefs', JSON.stringify({ checkinDay: today }));
    // 4 mornings spanning 6 days: >= MIN_WEIGH_INS (3) in the trailing 7
    // days AND >= FIRST_CHECKIN_MIN_DAYS (5) days of data, so the nudge's
    // own gate (which mirrors the WeeklyCheckIn screen's gate exactly) is
    // genuinely satisfied, not just the day-of-week check.
    const weights = [0, 1, 2, 6].map((d) => ({ loggedAt: Date.now() - d * 86400000, weightKg: 80 }));
    applyFixture({
      db: {
        ...withPlan(),
        getAllWorkouts: async () => [completedWorkout('w1', 1), completedWorkout('w2', 8), completedWorkout('w3', 15)],
        getMorningWeightsLast14Days: async () => weights,
        getMorningWeightToday: async () => ({ weightKg: 80 }),
      },
      lib: { resolveProgrammePosition: programmePosition(null) },
    });
    const { tree, errors } = await mountHome({});
    expect(errors).toEqual([]);
    expect(REGION.todayLineText(tree)).toBe(withAction("Your weekly check\u2011in is ready. It shapes this week's coaching decision.", 'check_in'));
    // The old bottom-of-screen nudge idiom is gone; this is the only mention.
    expect(flattenText(tree)).not.toMatch(/It's your check-in day/);
  });

  test.each([['answered: the line goes, as the Coach home says Done this week', { energyScore: 3 }, false], ['a row holding sleep alone is not a check-in: the line stays', { energyScore: null, sleepHours: 7 }, true]])('this week\'s check-in %s', async (_l, row, shown) => {
    useAppStore.setState(PRO_USER);
    const today = new Date().getDay();
    await AsyncStorage.setItem('@volyume_notification_prefs', JSON.stringify({ checkinDay: today }));
    // 4 mornings spanning 6 days: >= MIN_WEIGH_INS (3) in the trailing 7
    // days AND >= FIRST_CHECKIN_MIN_DAYS (5) days of data, so the nudge's
    // own gate (which mirrors the WeeklyCheckIn screen's gate exactly) is
    // genuinely satisfied, not just the day-of-week check.
    const weights = [0, 1, 2, 6].map((d) => ({ loggedAt: Date.now() - d * 86400000, weightKg: 80 }));
    applyFixture({
      db: {
        ...withPlan(),
        getAllWorkouts: async () => [completedWorkout('w1', 1), completedWorkout('w2', 8), completedWorkout('w3', 15)],
        getMorningWeightsLast14Days: async () => weights,
        getLatestCheckin: async () => row,
        getMorningWeightToday: async () => ({ weightKg: 80 }),
      },
      lib: { resolveProgrammePosition: programmePosition(null) },
    });
    const { tree, errors } = await mountHome({});
    expect(errors).toEqual([]);
    expect(flattenText(tree).includes("Your weekly check\u2011in is ready.")).toBe(shown);
  });
});

// ─── S17 — brand-new user, plan not yet generated ──────────────────────────
describe('State matrix — S17: brand-new user, plan not yet generated', () => {
  test('the no-plan EmptyState renders, and the weigh-in strip with it (F-127 supersedes LOC-975 D11 for the log rows)', async () => {
    useAppStore.setState(PRO_USER);
    applyFixture({ db: { getActivePlan: async () => null } });
    const { tree, errors } = await mountHome({});
    expect(errors).toEqual([]);
    expect(REGION.heroNoPlan(tree)).toBe(true);
    // LOC-975 D11 hid the strip with no plan; the CEO ruling on LOC-1025 (12 Dec, F-127) puts the one
    // persistent log entry back in every Today state.
    expect(REGION.todayStrip(tree)).toBe(true);
  });
});

// ─── S18 — brand-new user, plan active, 0 sessions (welcome card) ─────────
describe('State matrix — S18: brand-new, plan active, 0 sessions', () => {
  test('no welcome card (D231); the hero starts the first workout; footer is absent (no session history)', async () => {
    useAppStore.setState(PRO_USER);
    applyFixture({
      db: { ...withPlan(), getAllWorkouts: async () => [] },
      lib: { resolveProgrammePosition: programmePosition(null) },
    });
    const { tree, errors } = await mountHome({});
    expect(errors).toEqual([]);
    // RE-POINTED (D231, app layout rework batch 1): the Welcome card left
    // Today; the main card already says "Start workout".
    expect(REGION.welcomeCard(tree)).toBe(false);
    expect(flattenText(tree)).not.toContain('Welcome to Volyume');
    expect(REGION.heroPlanned(tree)).toBe(true);
    expect(flattenText(tree)).toContain('Start workout');
    expect(REGION.footerLastSession(tree)).toBe(false);
  });
});

// ─── S1 (not mounted — see header): the skeleton is a static JSX fact ─────
describe('State matrix — S1: cold-launch skeleton (source guard, see header rationale)', () => {
  test('the skeleton block is gated on initialLoading and renders unconditionally within that gate, before any banner/hero content', () => {
    const fs = require('fs');
    const path = require('path');
    const src = fs.readFileSync(path.resolve(__dirname, '../HomeScreen.js'), 'utf8');
    expect(src).toMatch(/\{initialLoading && \(/);
    const skeletonBlock = src.slice(src.indexOf('{initialLoading && ('), src.indexOf('{initialLoading && (') + 400);
    expect(skeletonBlock).toMatch(/<SkeletonCard height=\{160\} \/>/);
    expect(skeletonBlock).toMatch(/<SkeletonCard height=\{64\} \/>/);
  });
});

// ─── Presentation guard: the weigh-in strip's place (real render-order proof) ─
// RE-ANCHORED 2026-09-26 (founder device order: "Can we have the logging of
// weight box ... just under the community 'nobody you follow....' box? ...
// Keep the other things where they are"): the strip rendered ABOVE the hero.
// RE-PINNED (LOC-852, redesign on in 4.0.0): Today is drawn by TodayRedesign
// (HomeScreen.js, TodayRedesignBody.js), whose approved order is the "needs
// you" line, the main card (the hero), then the weigh-in panel. So the hero
// now comes BEFORE the strip.
describe('Presentation guard — flag on: the hero renders above the weigh-in strip, no footer (real DOM order)', () => {
  // RE-POINTED (D231, app layout rework batch 2): the last-session row (and its
  // "Repeat") left Today, so there is no footer; flag on, the order is the hero, then the strip.
  test('hero text precedes TodayStrip text, and no last-session footer follows it', async () => {
    useAppStore.setState(PRO_USER);
    applyFixture({
      db: { ...withPlan(), getAllWorkouts: async () => [completedWorkout('w1', 1)] },
      lib: { resolveProgrammePosition: programmePosition(null) },
    });
    const { tree, errors } = await mountHome({});
    expect(errors).toEqual([]);
    const txt = flattenText(tree);
    const heroIdx = txt.indexOf('Push Day');
    const stripIdx = txt.indexOf('Morning weight');
    expect(heroIdx).toBeGreaterThan(-1);
    expect(stripIdx).toBeGreaterThan(heroIdx);
    expect(txt).not.toContain('Repeat');
    expect(txt).not.toMatch(/Last session/);
  });
});

// ─── Presentation guard: R2 single-occupancy, HomeScreen fact-feeding level
// (real DB state, not synthetic facts — extends todayLineArbiter.test.js's
// already-thorough pure-function adversarial case up to this screen's own
// loaders) ──────────────────────────────────────────────────────────────
describe('Presentation guard — R2 single occupancy at the HomeScreen fact-feeding level', () => {
  test('block-complete, coach-decision and check-in all genuinely eligible at once: the main card says "Block complete", so only the coach decision renders on the line', async () => {
    useAppStore.setState(PRO_USER);
    const today = new Date().getDay();
    await AsyncStorage.setItem('@volyume_notification_prefs', JSON.stringify({ checkinDay: today }));
    const weights = [0, 1, 2, 6].map((d) => ({ loggedAt: Date.now() - d * 86400000, weightKg: 80 }));
    applyFixture({
      db: {
        ...withPlan(),
        getAllWorkouts: async () => [completedWorkout('w1', 1), completedWorkout('w2', 8), completedWorkout('w3', 15)],
        getCurrentMesocycleWeek: async () => ({ awaitingDecision: true, mesocycleId: 'm1' }),
        getLatestCoachOutput: async () => ({ weekStart: Date.now(), adjustments: { calories: { applied: true, newKcal: 1999 } }, hasEnoughData: true }),
        getMorningWeightsLast14Days: async () => weights,
        getMorningWeightToday: async () => ({ weightKg: 80 }),
      },
      lib: { resolveProgrammePosition: programmePosition(null), isCompletedCoachDecision: () => true },
    });
    const { tree, errors } = await mountHome({});
    expect(errors).toEqual([]);
    expect(findByTestID(tree, 'today-line').length).toBe(1);
    // RE-POINTED (D231, app layout rework batch 1): the "Block complete" main
    // card is showing, so the line does not repeat "Block finished"; the next
    // rank (the coaching decision) is the one occupant, the check-in waits.
    expect(REGION.todayLineText(tree)).toBe(withAction('Calories adjusted to 1999 kcal. See why.', 'coach_decision'));
    expect(flattenText(tree)).not.toContain('Block finished. Choose what comes next.');
    expect(flattenText(tree)).not.toContain("Your weekly check-in is ready. It shapes this week's coaching decision.");
  });
});
