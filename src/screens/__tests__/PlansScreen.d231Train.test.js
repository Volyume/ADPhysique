// lead ruling 2026-12-23: text a person reads says "workout", not "session"; the wording pins below follow.
/**
 * PlansScreen (Train) - D231, app layout rework, batch 2.
 * docs/app-rework-2026-10/SPEC.md, "Rules applied everywhere" and "Batch 2:
 * Train"; fact base docs/app-rework-2026-10/TAB-INVENTORY.md sections 1, 2, 4, 8.
 *
 * A REAL MOUNT of PlansScreen (the mock scaffold below is copied from
 * AnalyticsScreen.stateMatrix.test.js, itself from HomeScreen.stateMatrix.test.js,
 * the proven set for mounting a screen with react-test-renderer; the real
 * lib/database module's exports are monkey-patched per test and restored after),
 * so every claim here is about what renders, not what the source contains. Each
 * test is written to FAIL against the Train before this batch:
 *
 *  1. The order, top to bottom: the plan card (name, "Training style" as a plain
 *     line, "Week N of M" with its info button, this week's days with the seven
 *     cells, Start next workout, View plan), the volume strip, the block card,
 *     Recent sessions, Your setup, Plans, Saved workouts. The cut text is gone
 *     ("Your coach reviews this plan each week...", "Week complete. Your next
 *     session is on Monday.") and so are the separate Training style and
 *     Avoided movements rows.
 *  2. The days and the strip are Progress's, moved: the same PlanWeekCard and
 *     pure models (planWeek.js, volumeStrip.js), the same count, the same cells,
 *     the same tap (the one-week Volume heatmap); with no plan, the count shows
 *     as it did on Progress. (The mounted tests that used to pin them on
 *     Progress, AnalyticsScreen.stateMatrix.test.js, moved here with the code.)
 *  3. Recent sessions are Progress's cards, with the same tap to WorkoutSummary
 *     and the All sessions door; the newest card alone carries Repeat, which
 *     asks the same readiness question Today's "Start workout" asks and then
 *     starts the same workout the last-session row's Repeat did.
 *  4. The always-on Injuries and limitations lines moved here from Today, under
 *     the Injuries and limitations row, with their conditions: the works-around
 *     line needs an applied, un-held episode rule AND an active plan; the
 *     reintroduction line needs the week's rows to carry the ramp's stamp; the
 *     could-not-check line is the resolver's no-known-state signature. None is
 *     a second door to Injuries and limitations.
 */

// ─── Mock scaffold (copied from AnalyticsScreen.stateMatrix.test.js, itself from HomeScreen.stateMatrix.test.js) ─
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
  useFocusEffect: (cb) => { require('react').useEffect(() => cb(), [cb]); },
  useIsFocused: () => true,
  useScrollToTop: jest.fn(),
  NavigationContainer: ({ children }) => children,
  StackActions: { popToTop: jest.fn(), replace: jest.fn(), push: jest.fn() },
  CommonActions: { navigate: jest.fn(), reset: jest.fn() },
}));

// One stable `show` the tests can read.
const mockToastShow = jest.fn();
jest.mock('../../components/Toast', () => {
  const React = require('react');
  return {
    useToast: () => ({ show: mockToastShow, hide: jest.fn() }),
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

const React = require('react');
const TestRenderer = require('react-test-renderer');
const useAppStore = require('../../store/useAppStore').default;
const AsyncStorage = require('@react-native-async-storage/async-storage').default;
const { preloadModuleGraph, assertPreloaded, installActScopeGuard } = require('../../__tests__/mountGuards');

// LOC-397: this suite failed only under full-suite load. Its first test
// required PlansScreen inside its 20 s budget; with an empty transform cache
// that require alone took 81.2 s, the test timed out, its body carried on into
// act() while the next test ran, and the overlapping act() scopes left every
// later mount in the file empty (52 failures in 7 to 62 ms each). PlansScreen
// now loads at module scope (bottom of the scaffold, before the first
// describe), and this guard fails a test with that cause named if an act()
// scope is ever left open again (src/__tests__/mountGuards.js).
installActScopeGuard(React, TestRenderer);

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

async function mountTrain(props = {}) {
  const errors = [];
  const origErr = console.error;
  console.error = (msg) => {
    const text = typeof msg === 'string' ? msg : String(msg);
    if (/wrap.*act|environment has been torn down|Cannot log after tests|Each child in a list|Function components cannot be given refs|forwardRef|inside StrictMode|react-test-renderer is deprecated/i.test(text)) return;
    errors.push(text);
  };
  const PlansScreen = require('../PlansScreen').default;
  assertPreloaded(PlansScreen, 'PlansScreen');
  let tree = null;
  try {
    await TestRenderer.act(async () => {
      tree = TestRenderer.create(
        React.createElement(PlansScreen, { navigation: makeNav(), route: { params: {}, name: 'Test' }, ...props }),
      );
    });
    await TestRenderer.act(async () => {
      for (let i = 0; i < 25; i++) await Promise.resolve();
      await new Promise(r => setImmediate(r));
      for (let i = 0; i < 20; i++) await Promise.resolve();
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


// ─── D231 additions to the scaffold ────────────────────────────────────────
// The plan-rebuild pass is a no-op here (a plan the new planner did not build
// would otherwise be rebuilt on first open).
jest.mock('../../lib/planRebuild', () => ({
  ...jest.requireActual('../../lib/planRebuild'),
  ensureActivePlanRebuilt: jest.fn(async () => ({ ok: true })),
}));

// The capability lane, driven per test: the resolver's rows and its failure signature.
let mockCapRestrictions = [];
let mockCapUnavailable = false;
let mockCapStale = false;
let mockCapThrows = false;
jest.mock('../../lib/capability/resolve', () => ({
  ...jest.requireActual('../../lib/capability/resolve'),
  loadCapabilityResolveState: jest.fn(async () => {
    if (mockCapThrows) throw new Error('capability read failed');
    return { restrictions: mockCapRestrictions, unavailable: mockCapUnavailable, stale: mockCapStale };
  }),
}));
jest.mock('../../lib/capability/store', () => ({
  ...jest.requireActual('../../lib/capability/store'),
  loadCapabilityState: jest.fn(async () => ({ unavailable: false, baseline: [], episodes: [], history: [] })),
}));
jest.mock('../../lib/capability/phrase', () => ({
  ...jest.requireActual('../../lib/capability/phrase'),
  subjectPhrase: (rows) => rows?.[0]?.__subject ?? null,
}));

// The readiness ask's opt-out write and the background adjustment log are not under test.
jest.mock('../../lib/sessionAdjustments', () => ({
  ...jest.requireActual('../../lib/sessionAdjustments'),
  computeAndLogSessionAdjustments: jest.fn(async () => null),
}));


// ─── Tree helpers ───────────────────────────────────────────────────────────

// Flag on: the redesign joins a figure to its unit with a no-break space
// (U+00A0, "2\u00a0sets"). Where a test pins the figures and words, not the
// spacing character, it reads the text with plain spaces.
const plainText = (tree) => flattenText(tree).replace(/\u00a0/g, ' ');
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

function findByLabel(tree, matcher) {
  const test = matcher instanceof RegExp ? (l) => matcher.test(l)
    : typeof matcher === 'function' ? matcher
    : (l) => l === matcher;
  return tree.root.findAll((n) => typeof n.type === 'string' && typeof n.props?.accessibilityLabel === 'string' && test(n.props.accessibilityLabel));
}
const hostNodes = (tree, pred) => tree.root.findAll((n) => typeof n.type === 'string' && pred(n));
const byTestID = (tree, id) => hostNodes(tree, (n) => n.props.testID === id);

// Finds a node carrying BOTH the given accessibilityLabel and a function onPress
// prop on the SAME element and invokes it (Card -> PressableCard -> AnimatedPressable
// forward both together).
function pressByLabel(tree, label) {
  const nodes = tree.root.findAll(
    (n) => n.props && n.props.accessibilityLabel === label && typeof n.props.onPress === 'function',
  );
  expect(nodes.length).toBeGreaterThan(0);
  TestRenderer.act(() => { nodes[0].props.onPress({ stopPropagation: () => {} }); });
}
async function pressAsync(tree, label) {
  const nodes = tree.root.findAll(
    (n) => n.props && n.props.accessibilityLabel === label && typeof n.props.onPress === 'function',
  );
  expect(nodes.length).toBeGreaterThan(0);
  await TestRenderer.act(async () => {
    nodes[0].props.onPress({ stopPropagation: () => {} });
    for (let i = 0; i < 20; i++) await Promise.resolve();
    await new Promise(r => setImmediate(r));
    for (let i = 0; i < 10; i++) await Promise.resolve();
  });
}
// A row's spoken label is "Name. detail" (NavRow), so a recent session is found by its name.
function pressByLabelMatch(tree, re) {
  const nodes = findByLabel(tree, re).filter((n) => typeof n.props.onPress === 'function');
  expect(nodes.length).toBeGreaterThan(0);
  TestRenderer.act(() => { nodes[0].props.onPress({ stopPropagation: () => {} }); });
}
async function settle() {
  await TestRenderer.act(async () => {
    for (let i = 0; i < 25; i++) await Promise.resolve();
    await new Promise(r => setImmediate(r));
    for (let i = 0; i < 20; i++) await Promise.resolve();
  });
}

// ─── Fixture builders ───────────────────────────────────────────────────────

const DAY_MS = 24 * 60 * 60 * 1000;
const NOW = Date.now();
function daysAgo(n, hourOffset = 0) { return NOW - n * DAY_MS + hourOffset * 3600000; }

function workout(id, { daysAgoN = 1, durationMinutes = 45, sessionDifficulty = null, isCompleted = true } = {}) {
  const at = daysAgo(daysAgoN);
  return {
    id, userId: 'u1', name: `Workout ${id}`, startedAt: at, endedAt: at + durationMinutes * 60000,
    isCompleted, durationMinutes, sessionDifficulty,
  };
}
function completedSet({ id, workoutId, exerciseId, weight = 100, reps = 5, setType = 'straight', daysAgoN = 1, hourOffset = 0 }) {
  return { id, workoutId, exerciseId, weight, actualReps: reps, setType, createdAt: daysAgo(daysAgoN, hourOffset) };
}
function exercise(id, { name, primaryMuscle = 'chest', type = 'weight_reps', equipment = 'Barbell' } = {}) {
  return { id, name, primaryMuscle, type, exerciseType: type, equipment };
}

const database = require('../../lib/database');
const { buildExerciseLookup } = require('../../lib/exercise/lookup');
const programmePosition = require('../../lib/programmePosition');
const blockAdvisor = require('../../lib/blockAdvisor');
const { SESSION_STATE } = require('../../lib/blockProgression');
const { RECOVERY_STATE } = require('../../lib/recoveryState');
const { StyleSheet, ScrollView } = require('react-native');

let dbOriginals = null;
function applyFixture({ db = {} } = {}) {
  dbOriginals = {};
  for (const key of Object.keys(db)) {
    dbOriginals[key] = database[key];
    database[key] = db[key];
  }
  // useProgressData reads the UNFILTERED exercise lookup (D218), so each state's
  // own `getAllExercises` fixture stays the contract by bridging the lookup to it.
  if (db.getAllExercises && !db.getExerciseLookup) {
    dbOriginals.getExerciseLookup = database.getExerciseLookup;
    database.getExerciseLookup = async () => buildExerciseLookup(await database.getAllExercises());
  }
}
let moduleOriginals = [];
function patchModule(mod, key, fn) {
  moduleOriginals.push([mod, key, mod[key]]);
  mod[key] = fn;
}
afterEach(async () => {
  if (dbOriginals) { for (const k of Object.keys(dbOriginals)) database[k] = dbOriginals[k]; dbOriginals = null; }
  for (const [mod, key, orig] of moduleOriginals.reverse()) mod[key] = orig;
  moduleOriginals = [];
  await AsyncStorage.clear();
});
beforeEach(() => {
  mockCapRestrictions = [];
  mockCapUnavailable = false;
  mockCapStale = false;
  mockCapThrows = false;
  mockToastShow.mockClear();
  mockStartWorkout.mockClear();
});

const mockStartWorkout = jest.fn();
const USER = {
  user: { id: 'u1', email: 't@e.com', isLocal: false },
  session: { user: { id: 'u1' } },
  tier: 'pro',
  firstRunComplete: true,
  userProfile: { firstName: 'Alex' },
  units: 'metric',
  bodyWeightUnits: 'kg',
  startWorkout: mockStartWorkout,
};

const EXERCISES = () => Promise.resolve([
  exercise('e1', { name: 'Bench press', primaryMuscle: 'chest' }),
  exercise('e2', { name: 'Back squat', primaryMuscle: 'quads' }),
  exercise('e3', { name: 'Deadlift', primaryMuscle: 'hamstrings' }),
  exercise('e4', { name: 'Overhead press', primaryMuscle: 'front_delts' }),
]);
// Sets across three lifts; the latest dated TODAY so it falls inside the current
// Monday-anchored week whichever weekday the suite runs on.
function improvingTrainingSets() {
  return Promise.resolve([
    completedSet({ id: 's1', workoutId: 'w1', exerciseId: 'e1', weight: 80, reps: 5, daysAgoN: 25 }),
    completedSet({ id: 's2', workoutId: 'w3', exerciseId: 'e1', weight: 85, reps: 5, daysAgoN: 0 }),
    completedSet({ id: 's3', workoutId: 'w2', exerciseId: 'e2', weight: 100, reps: 5, daysAgoN: 20 }),
    completedSet({ id: 's4', workoutId: 'w2', exerciseId: 'e2', weight: 110, reps: 5, daysAgoN: 10 }),
    completedSet({ id: 's5', workoutId: 'w1', exerciseId: 'e3', weight: 140, reps: 3, daysAgoN: 25 }),
    completedSet({ id: 's6', workoutId: 'w3', exerciseId: 'e3', weight: 130, reps: 3, daysAgoN: 0 }),
  ]);
}
function threeWorkouts() {
  return Promise.resolve([
    workout('w1', { daysAgoN: 25 }),
    workout('w2', { daysAgoN: 10 }),
    workout('w3', { daysAgoN: 0, sessionDifficulty: 6 }),
  ]);
}
const richDb = () => ({
  getAllWorkouts: threeWorkouts,
  getCompletedWorkoutSets: improvingTrainingSets,
  getAllExercises: EXERCISES,
  // LOC-1163: the no-plan count is the shared calendar reader's (one finished workout this week in this fixture).
  getWeeklySessionStats: async () => ({ completed: 1, finished: 1 }),
});

// The active plan and its facts (the Train screen's own reads).
const PLAN = { id: 'p1', name: 'Upper Lower Split', isActive: 1, tags: [] };
const planDb = (extra = {}) => ({
  ...richDb(),
  getActivePlan: async () => PLAN,
  getAllPlansForUser: async () => [PLAN],
  getPlanWorkoutCounts: async () => ({ p1: 4 }),
  getProgrammePlanFacts: async () => null,
  getRoutinesForPlan: async () => [{ id: 'r1', name: 'Upper A' }],
  getActiveBlock: async () => ({ id: 'b1' }),
  ...extra,
});

const planSession = (name, order, state) => ({ routineId: `r${order}`, name, order, state });
function planPosition(overrides = {}) {
  const sessions = overrides.sessions ?? [
    planSession('Upper A', 1, SESSION_STATE.COMPLETED),
    planSession('Lower A', 2, SESSION_STATE.COMPLETED),
    planSession('Upper B', 3, SESSION_STATE.OUTSTANDING),
    planSession('Lower B', 4, SESSION_STATE.OUTSTANDING),
  ];
  const next = sessions.find((s) => s.state === SESSION_STATE.OUTSTANDING) ?? null;
  return {
    activeWeekIndex: 2,
    plannedWeeks: 6,
    sessions,
    nextSession: next,
    weekResolved: next == null,
    recoveryState: { state: RECOVERY_STATE.NORMAL_ACCUMULATION },
    ...overrides,
  };
}
function withPosition(position) {
  patchModule(programmePosition, 'resolveProgrammePosition', jest.fn(() => Promise.resolve(position)));
}
// The block advisor's read, for the week line and the block card.
function withAdvice(advice) {
  patchModule(blockAdvisor, 'getBlockAdvice', jest.fn(() => Promise.resolve(advice)));
}
const CONTINUE_ADVICE = (over = {}) => ({
  action: 'continue',
  headline: 'On track',
  body: 'Training is going well. Stay on plan.',
  blockStatus: { status: 'accumulation', currentWeek: 2, totalWeeks: 6, recoveryWeek: 6 },
  ...over,
});

const STRIP_LABEL = /^This week so far: /;
const swatchFills = (tree) => hostNodes(tree, (n) => n.props.testID === 'legend-swatch')
  .map((n) => StyleSheet.flatten(n.props.style)?.backgroundColor)
  .filter(Boolean);
const pullToRefresh = (tree) => tree.root.findByType(ScrollView).props.refreshControl.props.onRefresh();

// LOC-397: load PlansScreen and the modules it requires lazily here, while
// Jest collects the file, not inside the first test's 20 s budget. After every
// mock and fixture above is in place, so the screen sees the same modules a
// test would.
preloadModuleGraph(require.resolve('../PlansScreen'));


// ═══ 1. The order, top to bottom ═══════════════════════════════════════════
// LOC-864 (piece 7): the Train tab is the approved open programme overview. These suites were written against the
// plan CARD (an Active badge, the seven weekday cells, a Start next workout / View plan pair, a multicoloured
// volume strip and the long advisor card); the owner's brief (section 3) replaced that layout, so each test below
// is the same claim about what the person sees, re-pinned to the new layout. Behaviour (the programme position,
// the block advisor's decision, the retry state, the Repeat flow, every destination) is unchanged and still pinned.
describe('D231 Train: the order and the cut text', () => {
  test('active programme, name, week, workouts, Start workout, block card, Volume, Recent sessions, Saved workouts, Manage plan', async () => {
    useAppStore.setState(USER);
    applyFixture({
      db: planDb({
        getProgrammePlanFacts: async () => ({ engine: 'structure', archetype: 'upper_lower' }),
        getWorkoutTemplates: async () => [{ id: 't1', name: 'My pull day' }],
        getAllRoutineExerciseCounts: async () => ({ t1: 6 }),
      }),
    });
    withPosition(planPosition());
    withAdvice({
      action: 'heads_up',
      headline: 'Heads up for next week',
      body: 'Your recovery signs are mixed.',
      blockStatus: { status: 'accumulation', currentWeek: 2, totalWeeks: 6, recoveryWeek: 6 },
      signals: [],
      nextBlock: null,
    });
    const { tree, errors } = await mountTrain({});
    expect(errors).toEqual([]);
    const text = flattenText(tree);
    // Each label is found after the one before it (the search moves forward only).
    const labels = [
      'Active plan',
      'Upper Lower Split',          // plan name
      'Week 2 of 6',                // block position
      '4 workouts per week',
      // 2026-12-19 re-pin: Start workout now sits inside the programme panel (V-010), before the Workouts heading.
      'Start workout',
      'Workouts',
      'View full plan',
      'Upper A',                    // the sequence
      'Heads up for next week',     // the block advisor, compact
      'Volume',
      'Weekly sets per muscle',
      'Recent workouts',
      'Saved workouts',
      'My pull day',
      'Plan',
      'Adjust training plan',
      'Training blocks',
      'Library and setup',
      'Plan library',
      'Create your own',
      'Injuries and limitations',
    ];
    let cursor = 0;
    for (const label of labels) {
      const at = text.indexOf(label, cursor);
      expect({ label, found: at > -1 }).toEqual({ label, found: true });
      cursor = at;
    }
  });

  test('with nothing done today, Start workout is the one filled primary and nothing reads as done', async () => {
    useAppStore.setState(USER);
    applyFixture({ db: planDb({ getAllWorkouts: async () => [workout('w2', { daysAgoN: 2 })] }) });
    withPosition(planPosition());
    withAdvice(CONTINUE_ADVICE());
    const { tree } = await mountTrain({});
    const Button = require('../../components/Button').default;
    const filled = tree.root.findAll((n) => n.type === Button && (n.props.variant === 'primary' || n.props.variant === undefined) && n.props.title);
    expect(filled.map((n) => n.props.title)).toEqual(['Start workout']);
    expect(flattenText(tree)).not.toContain('Done today');
  });

  test('the cut text and the cut rows are gone: no Active badge, no weekday cells, no competing second button', async () => {
    useAppStore.setState(USER);
    applyFixture({ db: planDb() });
    withPosition(planPosition({ sessions: [
      planSession('Upper A', 1, SESSION_STATE.COMPLETED),
      planSession('Lower A', 2, SESSION_STATE.COMPLETED),
    ] }));
    withAdvice(CONTINUE_ADVICE());
    const { tree } = await mountTrain({});
    const text = flattenText(tree);
    // Week complete: the button becomes the choice, as Today's hero does.
    expect(text).toContain('Do another workout');
    expect(text).not.toContain('Week complete. Your next workout is on Monday.');
    expect(text).not.toContain('Week complete. Your next session is on Monday.');
    expect(text).not.toContain('Your coach reviews this plan each week');
    expect(text).not.toContain('Plan tools');
    expect(findByLabel(tree, /^Past blocks/)).toHaveLength(0);
    expect(findByLabel(tree, /^Pick from the plan library/)).toHaveLength(0);
    expect(text).not.toContain('Start next workout');
    expect(text).not.toContain('M T W T F S S');
    // The only "Active" on the page is the eyebrow "Active plan": no badge.
    expect(text.match(/Active/g)).toHaveLength(1);
    expect(findByLabel(tree, 'View plan')).toHaveLength(0);
    expect(findByLabel(tree, /^Avoided movements/)).toHaveLength(0);
    expect(findByLabel(tree, /^Training style/)).toHaveLength(0);
  });

  test('"Training style: X" is a plain line, not a tappable row, and keeps its rules', async () => {
    useAppStore.setState(USER);
    applyFixture({ db: planDb({ getProgrammePlanFacts: async () => ({ engine: 'structure', archetype: 'upper_lower' }) }) });
    withPosition(planPosition());
    withAdvice(CONTINUE_ADVICE());
    const nav = makeNav();
    const { tree } = await mountTrain({ navigation: nav });
    const line = byTestID(tree, 'active-plan-style');
    // A plain line shows only when the plan's own facts name a style.
    if (line.length) {
      expect(line[0].props.onPress).toBeUndefined();
      expect(line[0].props.accessibilityRole).toBeUndefined();
      expect(flattenText(tree)).toMatch(/Training style: \S/);
    }
    // Hidden for a plan with no style facts (library, authored, style-locked, competing categories).
    restoreAll();
    applyFixture({ db: planDb({ getProgrammePlanFacts: async () => null }) });
    withPosition(planPosition());
    withAdvice(CONTINUE_ADVICE());
    const second = await mountTrain({});
    expect(byTestID(second.tree, 'active-plan-style')).toHaveLength(0);
    expect(flattenText(second.tree)).not.toContain('Training style');
  });

  test('"Week N of M" keeps its info button and a segment bar; the peak-week note stays', async () => {
    useAppStore.setState(USER);
    applyFixture({ db: planDb() });
    withPosition(planPosition());
    withAdvice(CONTINUE_ADVICE({
      blockStatus: { status: 'accumulation', currentWeek: 5, totalWeeks: 6, recoveryWeek: 6 },
      body: "One more week before your recovery week. Push hard this week. It's your peak.",
    }));
    const { tree } = await mountTrain({});
    const text = flattenText(tree);
    expect(text).toContain('Week 5 of 6');
    expect(text).toContain("One more week before your recovery week. Push hard this week. It's your peak.");
    expect(findByLabel(tree, /block|what is a block/i).length).toBeGreaterThan(0);
  });

  test('View full plan and Start workout keep their destinations; Manage plan opens the plan menu', async () => {
    useAppStore.setState(USER);
    applyFixture({ db: planDb() });
    withPosition(planPosition());
    withAdvice(CONTINUE_ADVICE());
    const nav = makeNav();
    const { tree } = await mountTrain({ navigation: nav });
    pressByLabel(tree, 'View full plan');
    expect(nav.navigate).toHaveBeenCalledWith('PlanDetail', { planId: 'p1', isLibrary: false });
    expect(findByLabel(tree, 'Start workout').length).toBeGreaterThan(0);
    // Re-pinned 2026-12-19: the header "Manage" link and its menu are gone (they duplicated the Manage plan
    // list below, and "Switch plan", "Move to folder" and "Start this plan again" were menu-only). The list is the
    // one place, with those three as visible rows, so there is no control named "Manage plan" any more.
    expect(findByLabel(tree, 'Manage plan')).toHaveLength(0);
    const text = flattenText(tree);
    // Design audit r8 V-012: two panels, "Programme" and "Library and setup", replace the one "Manage plan" list.
    expect(text).toContain('Plan Adjust training plan');
    expect(text).toContain('Library and setup');
    expect(text).toContain('Switch plan');
    expect(text).toContain('Move to folder');
    expect(text).toContain('Start this plan again');
  });
});

// helper used above: leave the previous fixture before applying another in one test
function restoreAll() {
  if (dbOriginals) { for (const k of Object.keys(dbOriginals)) database[k] = dbOriginals[k]; dbOriginals = null; }
  for (const [mod, key, orig] of moduleOriginals.reverse()) mod[key] = orig;
  moduleOriginals = [];
}

// ═══ 2. This week's workouts in order, and Volume as one row ════════════════
describe('D231 Train: this week\'s workouts, in programme order (the sequence)', () => {
  test('each required workout in order, done and next marked by a mark and by words, from the programme position', async () => {
    useAppStore.setState(USER);
    applyFixture({ db: planDb({ getAllRoutineExerciseCounts: async () => ({ r1: 5, r3: 6 }) }) });
    withPosition(planPosition());
    withAdvice(CONTINUE_ADVICE());
    const { tree, errors } = await mountTrain({});
    expect(errors).toEqual([]);
    expect(byTestID(tree, 'train-workout-sequence')).toHaveLength(1);
    expect(byTestID(tree, 'status-mark-done')).toHaveLength(2);
    expect(byTestID(tree, 'status-mark-next')).toHaveLength(1);
    expect(byTestID(tree, 'status-mark-todo')).toHaveLength(1);
    const text = flattenText(tree);
    ['Upper A', 'Lower A', 'Upper B', 'Lower B'].reduce((from, name) => {
      const at = text.indexOf(name, from);
      expect({ name, found: at > -1 }).toEqual({ name, found: true });
      return at;
    }, 0);
    // The state is in words too: amber is never the only carrier.
    expect(findByLabel(tree, 'Upper A. Completed · 5 exercises')).toHaveLength(1);
    expect(findByLabel(tree, 'Upper B. Next workout · 6 exercises')).toHaveLength(1);
    // Flexible and sequence-based: no weekday cells and no fixed days.
    expect(text).not.toContain('M T W T F S S');
    expect(findByLabel(tree, /^Trained so far this week/)).toHaveLength(0);
  });

  test('a workout opens its own routine', async () => {
    useAppStore.setState(USER);
    applyFixture({ db: planDb() });
    withPosition(planPosition());
    withAdvice(CONTINUE_ADVICE());
    const nav = makeNav();
    const { tree } = await mountTrain({ navigation: nav });
    pressByLabel(tree, 'Upper B. Next workout');
    expect(nav.navigate).toHaveBeenCalledWith('RoutineDetail', { routineId: 'r3' });
  });

  test('a skipped workout is resolved but never reads as done', async () => {
    useAppStore.setState(USER);
    applyFixture({ db: planDb() });
    withPosition(planPosition({ sessions: [
      planSession('Upper A', 1, SESSION_STATE.SKIPPED_BY_USER),
      planSession('Lower A', 2, SESSION_STATE.COMPLETED),
      planSession('Upper B', 3, SESSION_STATE.OUTSTANDING),
    ] }));
    withAdvice(CONTINUE_ADVICE());
    const { tree } = await mountTrain({});
    expect(byTestID(tree, 'status-mark-done')).toHaveLength(1);
    expect(findByLabel(tree, 'Upper A. Skipped')).toHaveLength(1);
  });

  test('a resolved week: every mark done and the button is "Do another session"', async () => {
    useAppStore.setState(USER);
    applyFixture({ db: planDb() });
    withPosition(planPosition({ sessions: [
      planSession('Upper A', 1, SESSION_STATE.COMPLETED),
      planSession('Lower A', 2, SESSION_STATE.COMPLETED),
    ] }));
    withAdvice(CONTINUE_ADVICE());
    const { tree } = await mountTrain({});
    expect(byTestID(tree, 'status-mark-done')).toHaveLength(2);
    expect(byTestID(tree, 'status-mark-next')).toHaveLength(0);
    expect(flattenText(tree)).toContain('Do another workout');
    expect(flattenText(tree)).not.toContain('Start workout');
  });

  test('while a new phone is still bringing the data back, a missing plan is never called no plan', async () => {
    useAppStore.setState({ ...USER, deviceRestore: 'running' });
    applyFixture({ db: { ...richDb(), getActivePlan: async () => null, getAllPlansForUser: async () => [] } });
    const { tree } = await mountTrain({});
    expect(flattenText(tree)).not.toContain('Choose your plan');
    expect(byTestID(tree, 'train-choose-programme')).toHaveLength(0);
    expect(findByLabel(tree, 'Start a blank workout').length).toBeGreaterThan(0);
    useAppStore.setState({ deviceRestore: 'idle' });
    restoreAll();
  });

  test('with no active plan: one empty block, and the count only above zero (no "0 sessions")', async () => {
    useAppStore.setState(USER);
    applyFixture({ db: { ...richDb(), getActivePlan: async () => null, getAllPlansForUser: async () => [] } });
    const { tree, errors } = await mountTrain({});
    expect(errors).toEqual([]);
    expect(flattenText(tree)).toContain('Choose your plan');
    expect(flattenText(tree)).not.toContain('No active plan yet');
    // LOC-1117 Q1 (owner ruling): the one main button is "Choose plan".
    expect(findByLabel(tree, 'Choose plan').length).toBeGreaterThan(0);
    expect(byTestID(tree, 'train-plan-week')).toHaveLength(1);
    expect(flattenText(tree)).toMatch(/1 workout so far this week/);
    restoreAll();
    applyFixture({ db: { ...richDb(), getWeeklySessionStats: async () => ({ completed: 0, finished: 0 }), getAllWorkouts: async () => [], getCompletedWorkoutSets: async () => [], getActivePlan: async () => null, getAllPlansForUser: async () => [] } });
    const empty = await mountTrain({});
    expect(byTestID(empty.tree, 'train-plan-week')).toHaveLength(0);
    expect(flattenText(empty.tree)).not.toMatch(/so far this week/);
  });

  test('a position that cannot be read draws no sequence and no false claim, never a crash', async () => {
    useAppStore.setState(USER);
    applyFixture({ db: planDb() });
    withAdvice(CONTINUE_ADVICE());
    patchModule(programmePosition, 'resolveProgrammePosition', jest.fn(() => Promise.reject(new Error('read failed'))));
    const { tree, errors } = await mountTrain({});
    expect(errors).toEqual([]);
    expect(byTestID(tree, 'train-workout-sequence')).toHaveLength(0);
    expect(flattenText(tree)).toContain('Start workout');
  });

  test('the position is read on focus and again on pull-to-refresh', async () => {
    useAppStore.setState(USER);
    applyFixture({ db: planDb() });
    withAdvice(CONTINUE_ADVICE());
    const read = jest.fn(() => Promise.resolve(planPosition()));
    patchModule(programmePosition, 'resolveProgrammePosition', read);
    const { tree } = await mountTrain({});
    const afterFocus = read.mock.calls.length;
    expect(afterFocus).toBeGreaterThanOrEqual(1);
    await TestRenderer.act(async () => { pullToRefresh(tree); });
    await settle();
    expect(read.mock.calls.length).toBeGreaterThan(afterFocus);
  });

  test('a failed progress load shows no count line (a line built from nothing would claim 0 sessions)', async () => {
    useAppStore.setState(USER);
    applyFixture({ db: planDb({ getAllWorkouts: () => Promise.reject(new Error('db down')) }) });
    withPosition(planPosition());
    withAdvice(CONTINUE_ADVICE());
    const { tree } = await mountTrain({});
    expect(byTestID(tree, 'train-plan-week')).toHaveLength(0);
    expect(flattenText(tree)).not.toMatch(/so far this week/);
    // The rest of Train is still there.
    expect(flattenText(tree)).toContain('Start workout');
  });

  test('plans that could not be read (and no plan on screen): the retry speaks and the week items wait', async () => {
    useAppStore.setState(USER);
    applyFixture({ db: { ...richDb(), getActivePlan: () => Promise.reject(new Error('plans unreadable')) } });
    const { tree } = await mountTrain({});
    expect(flattenText(tree)).toContain('Could not load your plans');
    expect(byTestID(tree, 'train-plan-week')).toHaveLength(0);
    expect(findByLabel(tree, 'Volume. Weekly sets per muscle')).toHaveLength(0);
  });
});

describe('D231 Train: Volume is one navigation row (the strip and its legend moved to the Volume screen)', () => {
  test('one row opens the one-week volume view; the strip, its legend and its verdict line are not on Train', async () => {
    useAppStore.setState(USER);
    applyFixture({ db: planDb() });
    withPosition(planPosition());
    withAdvice(CONTINUE_ADVICE());
    const nav = makeNav();
    const { tree, errors } = await mountTrain({ navigation: nav });
    expect(errors).toEqual([]);
    pressByLabel(tree, 'Volume. Weekly sets per muscle');
    expect(nav.navigate).toHaveBeenCalledWith('VolumeHeatmap', { windowWeeks: 1 });
    const text = plainText(tree);
    expect(findByLabel(tree, STRIP_LABEL)).toHaveLength(0);
    expect(byTestID(tree, 'train-volume-strip')).toHaveLength(0);
    expect(byTestID(tree, 'volume-strip-bar')).toHaveLength(0);
    expect(swatchFills(tree)).toEqual([]);
    expect(text).not.toMatch(/\b(Low|Steady|Growing|Very high)\b/);
    expect(text).not.toMatch(/muscles? with too few sets|This week so far/);
  });

  test('with no plan and nothing logged there is no Volume row', async () => {
    useAppStore.setState(USER);
    applyFixture({ db: { ...richDb(), getWeeklySessionStats: async () => ({ completed: 0, finished: 0 }), getAllWorkouts: async () => [], getCompletedWorkoutSets: async () => [], getActivePlan: async () => null, getAllPlansForUser: async () => [] } });
    const { tree } = await mountTrain({});
    expect(findByLabel(tree, 'Volume. Weekly sets per muscle')).toHaveLength(0);
  });
});

// ═══ 3. Recent sessions, All sessions, Repeat ══════════════════════════════
describe('D231 Train: Recent sessions (moved from Progress)', () => {
  const sessionsDb = (rows, extra = {}) => planDb({
    getAllWorkouts: () => Promise.resolve(rows),
    getCompletedWorkoutSets: improvingTrainingSets,
    getAllExercises: EXERCISES,
    ...extra,
  });

  test('the title is the routine name, else the session\'s own name, else "Session"; All sessions opens the history', async () => {
    useAppStore.setState(USER);
    applyFixture({
      db: sessionsDb([
        { ...workout('w1', { daysAgoN: 1 }), routineName: 'Upper A', name: 'Chest & Triceps' },
        { ...workout('w2', { daysAgoN: 2 }), routineName: null, name: 'Chest & Triceps' },
        { ...workout('w3', { daysAgoN: 3 }), routineName: null, name: '' },
      ]),
    });
    withPosition(planPosition());
    withAdvice(CONTINUE_ADVICE());
    const nav = makeNav();
    const { tree } = await mountTrain({ navigation: nav });
    expect(flattenText(tree)).toContain('Recent workouts');
    const names = findByLabel(tree, (l) => /· \d+ min/.test(l)).map((n) => n.props.accessibilityLabel.split('. ')[0]);
    expect(names).toEqual(['Upper A', 'Chest & Triceps', 'Workout']);
    pressByLabel(tree, 'See all workouts');
    expect(nav.navigate).toHaveBeenCalledWith('WorkoutHistory');
  });

  test('the compact row carries date, minutes and sets and no effort chip (the summary carries the rating)', async () => {
    useAppStore.setState(USER);
    applyFixture({
      db: sessionsDb([
        { ...workout('w1', { daysAgoN: 1, sessionDifficulty: 4 }), routineName: 'Upper A' },
        { ...workout('w2', { daysAgoN: 2, sessionDifficulty: 2 }), routineName: 'Lower A' },
        { ...workout('w3', { daysAgoN: 3 }), routineName: 'Upper B' },
      ]),
    });
    withPosition(planPosition());
    withAdvice(CONTINUE_ADVICE());
    const { tree } = await mountTrain({});
    const text = flattenText(tree);
    expect(text).not.toMatch(/\bHard\b|\bEasy\b|\/10/);
    expect(byTestID(tree, 'session-difficulty-chip')).toHaveLength(0);
    expect(findByLabel(tree, /^Upper A\. .* · 45 min · 2 sets$/)).toHaveLength(1);
  });

  test('a recent session reads "Tue 16 Sep · 45 min · 2 sets", the unit in words and a middle dot', async () => {
    useAppStore.setState(USER);
    applyFixture({ db: planDb() });
    withPosition(planPosition());
    withAdvice(CONTINUE_ADVICE());
    const { tree, errors } = await mountTrain({});
    expect(errors).toEqual([]);
    // The shared Text joins a figure to its unit with U+00A0 ("45\u00a0min"); the words and figures are what is pinned.
    const joined = (n) => [].concat(n.props.children).flat(Infinity).filter((c) => typeof c === 'string').join('').replace(/\u00a0/g, ' ');
    const metas = tree.root.findAll((n) => n.type === 'Text' && /· 45 min/.test(joined(n)));
    expect(metas.length).toBeGreaterThan(0);
    for (const m of metas) expect(joined(m)).toMatch(/^(Today|Yesterday|[A-Z][a-z]{2} \d{1,2} [A-Z][a-z]{2}) · 45 min · \d+ sets?$/);
  });

  test('a card opens WorkoutSummary with tonnage that excludes a distance exercise\'s metres (S6-2)', async () => {
    useAppStore.setState(USER);
    applyFixture({
      db: planDb({
        getAllWorkouts: () => Promise.resolve([workout('w1', { daysAgoN: 1 })]),
        getCompletedWorkoutSets: () => Promise.resolve([
          completedSet({ id: 's1', workoutId: 'w1', exerciseId: 'e1', weight: 100, reps: 10, daysAgoN: 1 }),
          completedSet({ id: 's2', workoutId: 'w1', exerciseId: 'e5', weight: 2000, reps: 600, daysAgoN: 1 }),
        ]),
        getAllExercises: () => Promise.resolve([
          exercise('e1', { name: 'Bench press', primaryMuscle: 'chest', type: 'weight_reps' }),
          exercise('e5', { name: 'Row', primaryMuscle: 'back', type: 'distance' }),
        ]),
      }),
    });
    withPosition(planPosition());
    withAdvice(CONTINUE_ADVICE());
    const nav = makeNav();
    const { tree, errors } = await mountTrain({ navigation: nav });
    expect(errors).toEqual([]);
    pressByLabelMatch(tree, /^Workout w1\. /);
    expect(nav.navigate).toHaveBeenCalledWith('WorkoutSummary', expect.objectContaining({ tonnage: 1000 }));
  });

  test('names and counts come from the shared lookup, the very object History carries (D218 F-2)', async () => {
    const { canonicalExerciseId } = require('../../lib/exercise/canonicalId');
    const { sessionSummaryParams } = require('../../lib/sessionReport');
    const RETIRED_ID = canonicalExerciseId('Lateral Raise Machine');
    const SURVIVOR_ID = canonicalExerciseId('Machine Lateral Raise');
    useAppStore.setState(USER);
    const bench = exercise('e1', { name: 'Bench press', primaryMuscle: 'chest' });
    const survivor = exercise(SURVIVOR_ID, { name: 'Machine Lateral Raise', primaryMuscle: 'side_delts' });
    const deletedCustom = {
      ...exercise('ex-custom-gone', { name: 'Cable Crunch Pro', primaryMuscle: 'quads' }),
      isCustom: 1, deletedAt: 1700000000000,
    };
    const lookup = buildExerciseLookup([bench, survivor, deletedCustom]);
    const logged = [
      completedSet({ id: 's1', workoutId: 'w1', exerciseId: 'ex-ghost', hourOffset: 0 }),
      completedSet({ id: 's2', workoutId: 'w1', exerciseId: 'ex-unknown', hourOffset: 0.1 }),
      completedSet({ id: 's3', workoutId: 'w1', exerciseId: RETIRED_ID, hourOffset: 0.2 }),
      completedSet({ id: 's4', workoutId: 'w1', exerciseId: SURVIVOR_ID, hourOffset: 0.3 }),
      completedSet({ id: 's5', workoutId: 'w1', exerciseId: 'ex-custom-gone', hourOffset: 0.4 }),
      completedSet({ id: 's6', workoutId: 'w1', exerciseId: 'e1', hourOffset: 0.5, setType: 'warmup' }),
      completedSet({ id: 's7', workoutId: 'w1', exerciseId: 'e1', hourOffset: 0.6 }),
    ];
    logged[1] = { ...logged[1], exerciseName: 'Landmine Press' };
    const dbOrder = [...logged].reverse();
    const w1 = workout('w1', { daysAgoN: 1 });
    applyFixture({
      db: planDb({
        getAllWorkouts: () => Promise.resolve([w1]),
        getCompletedWorkoutSets: () => Promise.resolve(dbOrder),
        getAllExercises: () => Promise.resolve([bench, survivor]),
        getExerciseLookup: () => Promise.resolve(lookup),
      }),
    });
    withPosition(planPosition());
    withAdvice(CONTINUE_ADVICE());
    const nav = makeNav();
    const { tree, errors } = await mountTrain({ navigation: nav });
    expect(errors).toEqual([]);
    pressByLabelMatch(tree, /^Workout w1\. /);
    const expected = sessionSummaryParams(w1, dbOrder, lookup);
    expect(expected.exerciseCount).toBe(5);
    expect(expected.exerciseNames).toEqual(['Exercise', 'Landmine Press', 'Machine Lateral Raise', 'Cable Crunch Pro']);
    expect(nav.navigate).toHaveBeenCalledWith('WorkoutSummary', expected);
    expect(expected).toEqual(expect.objectContaining({ routineId: null, routineName: null, readOnly: true }));
  });

  test('no sessions at all: the section is absent', async () => {
    useAppStore.setState(USER);
    applyFixture({ db: planDb({ getAllWorkouts: async () => [], getCompletedWorkoutSets: async () => [] }) });
    withPosition(planPosition());
    withAdvice(CONTINUE_ADVICE());
    const { tree } = await mountTrain({});
    expect(flattenText(tree)).not.toContain('Recent workouts');
    expect(flattenText(tree)).not.toContain('Recent sessions');
    expect(flattenText(tree)).not.toContain('All workouts');
    expect(flattenText(tree)).not.toContain('All sessions');
  });
});

describe('D231 Train: Repeat on the newest recent session (moved from Today\'s last-session row)', () => {
  const NEWEST_ROUTINE = { exercise: { id: 'e1', name: 'Bench press' }, routineExercise: { id: 're1', supersetGroupId: null, groupKind: null, roundRestSeconds: null } };
  function repeatDb(extra = {}) {
    return planDb({
      getAllWorkouts: () => Promise.resolve([
        { ...workout('w1', { daysAgoN: 1 }), routineId: 'r-upper', routineName: 'Upper A' },
        { ...workout('w2', { daysAgoN: 2 }), routineId: 'r-lower', routineName: 'Lower A' },
        { ...workout('w3', { daysAgoN: 3 }), routineId: null, routineName: null },
      ]),
      getRoutineExercisesWithDetails: async () => [NEWEST_ROUTINE],
      createWorkout: jest.fn(async () => ({ id: 'new-workout', startedAt: Date.now() })),
      ...extra,
    });
  }

  test('only the newest row carries Repeat, a subdued text action', async () => {
    useAppStore.setState(USER);
    applyFixture({ db: repeatDb() });
    withPosition(planPosition());
    withAdvice(CONTINUE_ADVICE());
    const { tree } = await mountTrain({});
    expect(findByLabel(tree, /^Repeat /).filter((n) => typeof n.props.onPress === 'function')).toHaveLength(1);
    expect(findByLabel(tree, 'Repeat Upper A').filter((n) => typeof n.props.onPress === 'function')).toHaveLength(1);
    const names = findByLabel(tree, (l) => /· \d+ min/.test(l)).map((n) => n.props.accessibilityLabel.split('. ')[0]);
    expect(names[0]).toBe('Upper A');
    expect((flattenText(tree).match(/Repeat/g) || []).length).toBe(1);
  });

  test('Repeat is a sibling of the row\'s tap, never nested inside it, and the target is at least 48 dp tall', async () => {
    useAppStore.setState(USER);
    applyFixture({ db: repeatDb() });
    withPosition(planPosition());
    withAdvice(CONTINUE_ADVICE());
    const { tree } = await mountTrain({});
    const summary = findByLabel(tree, /^Upper A\. /).find((n) => typeof n.props.onPress === 'function');
    expect(summary).toBeTruthy();
    expect(summary.findAll((n) => n.props?.accessibilityLabel === 'Repeat Upper A')).toHaveLength(0);
    const { touchTarget } = require('../../styles/layout');
    const repeat = findByLabel(tree, 'Repeat Upper A').find((n) => typeof n.props.onPress === 'function');
    // RE-POINTED (kit pass on the tab roots): "Repeat" is the compact outlined button, drawn at the kit's small size (was a 20 dp word); the rest of the 48 dp is its hit slop.
    const slop = repeat.props.hitSlop;
    const extra = typeof slop === 'number' ? slop * 2 : ((slop?.top ?? 0) + (slop?.bottom ?? 0));
    const { buttonDrawnHeight } = require('../../components/Button');
    const { fontSize } = require('../../styles/theme');
    expect(buttonDrawnHeight('sm', fontSize) + extra).toBeGreaterThanOrEqual(touchTarget.minimum);
  });

  test('Repeat asks the same readiness question as Today\'s Start workout; Skip then starts the routine\'s full exercises', async () => {
    useAppStore.setState(USER);
    const createWorkout = jest.fn(async () => ({ id: 'new-workout', startedAt: Date.now() }));
    applyFixture({ db: repeatDb({ createWorkout }) });
    withPosition(planPosition());
    withAdvice(CONTINUE_ADVICE());
    const nav = makeNav();
    const { tree, errors } = await mountTrain({ navigation: nav });
    expect(errors).toEqual([]);
    expect(flattenText(tree)).not.toContain('How are you feeling today?');
    await pressAsync(tree, 'Repeat Upper A');
    const text = flattenText(tree);
    expect(text).toContain('How are you feeling today?');
    // Founder, 2026-12-23: the optional rows are opened from one line, not shown at once.
    expect(text).toContain('Add soreness, sleep and energy');
    expect(text).toContain('Sharp');
    expect(text).toContain('Average');
    expect(text).toContain('Below par');
    // lead ruling 2026-12-23: the screens say "workout".
    expect(text).toContain('Do not ask before each workout');
    expect(mockStartWorkout).not.toHaveBeenCalled();
    // Re-pinned 2026-12-20: usability round one (A6): Skip became "Start without answering".
    await pressAsync(tree, 'Start without answering');
    // The workout row is made for the repeated routine with no intent and no readiness.
    expect(createWorkout).toHaveBeenCalledWith('u1', 'r-upper', expect.objectContaining({
      intent: null, soreness24hBefore: null, sleepQuality: null, energyScore: null,
    }));
    expect(mockStartWorkout).toHaveBeenCalledTimes(1);
    expect(mockStartWorkout.mock.calls[0][0]).toEqual(expect.objectContaining({ id: 'new-workout' }));
    expect(mockStartWorkout.mock.calls[0][1].map((e) => e.exercise.id)).toEqual(['e1']);
    // F-295: Train opens the logger in its own stack, never the Today tab.
    expect(nav.navigate).toHaveBeenCalledWith('ActiveWorkout', expect.objectContaining({ starterSession: false }));
    expect(nav.navigate).not.toHaveBeenCalledWith('HomeTab', expect.anything());
  });

  test('with the readiness ask turned off, Repeat starts at once with no readiness, as Today\'s Start does', async () => {
    useAppStore.setState(USER);
    await AsyncStorage.setItem('@volyume_intent_prompt_off', 'true');
    const createWorkout = jest.fn(async () => ({ id: 'new-workout', startedAt: Date.now() }));
    applyFixture({ db: repeatDb({ createWorkout }) });
    withPosition(planPosition());
    withAdvice(CONTINUE_ADVICE());
    const nav = makeNav();
    const { tree } = await mountTrain({ navigation: nav });
    await pressAsync(tree, 'Repeat Upper A');
    expect(flattenText(tree)).not.toContain('How are you feeling today?');
    expect(createWorkout).toHaveBeenCalledWith('u1', 'r-upper', expect.objectContaining({
      intent: null, soreness24hBefore: null, sleepQuality: null, energyScore: null,
    }));
    expect(mockStartWorkout).toHaveBeenCalledTimes(1);
    expect(nav.navigate).toHaveBeenCalledWith('ActiveWorkout', expect.anything());
  });

  test('a tap on an answer carries the intent and the readiness chips that were set', async () => {
    useAppStore.setState(USER);
    const createWorkout = jest.fn(async () => ({ id: 'new-workout', startedAt: Date.now() }));
    applyFixture({ db: repeatDb({ createWorkout }) });
    withPosition(planPosition());
    withAdvice(CONTINUE_ADVICE());
    const { tree } = await mountTrain({});
    await pressAsync(tree, 'Repeat Upper A');
    await pressAsync(tree, 'Add soreness, sleep and energy. Optional.');
    await pressAsync(tree, 'Sleep last night: Poor');
    await pressAsync(tree, 'Sharp. Energised and ready. Starts the workout.');
    expect(createWorkout).toHaveBeenCalledWith('u1', 'r-upper', expect.objectContaining({
      intent: 'sharp', sleepQuality: 2, soreness24hBefore: null, energyScore: null,
    }));
  });

  test('a session with no routine repeats the exercises of its own sets and says what could not be repeated', async () => {
    useAppStore.setState(USER);
    const createWorkout = jest.fn(async () => ({ id: 'new-workout', startedAt: Date.now() }));
    applyFixture({
      db: planDb({
        getAllWorkouts: () => Promise.resolve([{ ...workout('w9', { daysAgoN: 1 }), routineId: null, routineName: null }]),
        getWorkoutSetsForWorkout: async () => [
          completedSet({ id: 'a1', workoutId: 'w9', exerciseId: 'e1' }),
          completedSet({ id: 'a2', workoutId: 'w9', exerciseId: 'id-gone' }),
        ],
        getExerciseById: async (id) => (id === 'e1' ? exercise('e1', { name: 'Bench press' }) : null),
        createWorkout,
      }),
    });
    withPosition(planPosition());
    withAdvice(CONTINUE_ADVICE());
    const { tree } = await mountTrain({});
    await pressAsync(tree, 'Repeat Workout w9');
    expect(mockToastShow).toHaveBeenCalledWith(
      'One exercise from that workout is not on this device, so it was left out.',
      expect.objectContaining({ variant: 'info' }),
    );
    await pressAsync(tree, 'Start without answering');
    expect(mockStartWorkout.mock.calls[0][1].map((e) => e.exercise.id)).toEqual(['e1']);
  });

  test('a session that cannot be loaded says so calmly and starts nothing', async () => {
    useAppStore.setState(USER);
    applyFixture({ db: repeatDb({ getWorkoutSetsForWorkout: async () => { throw new Error('unreadable'); } }) });
    withPosition(planPosition());
    withAdvice(CONTINUE_ADVICE());
    const { tree } = await mountTrain({});
    await pressAsync(tree, 'Repeat Upper A');
    expect(mockToastShow).toHaveBeenCalledWith('Could not repeat that workout. Please try again.', expect.objectContaining({ variant: 'error' }));
    expect(flattenText(tree)).not.toContain('How are you feeling today?');
    expect(mockStartWorkout).not.toHaveBeenCalled();
  });

  test('closing the sheet starts nothing', async () => {
    useAppStore.setState(USER);
    applyFixture({ db: repeatDb() });
    withPosition(planPosition());
    withAdvice(CONTINUE_ADVICE());
    const { tree } = await mountTrain({});
    await pressAsync(tree, 'Repeat Upper A');
    const SessionIntentSheet = require('../../components/SessionIntentSheet').default;
    // LOC-1024 + LOC-1025: Train mounts the start sheet and the repeat path's sheet; close the open one.
    const sheet = tree.root.findAllByType(SessionIntentSheet).find((n) => n.props.visible);
    await TestRenderer.act(async () => { sheet.props.onClose(); });
    await settle();
    expect(mockStartWorkout).not.toHaveBeenCalled();
  });
});

// ═══ 4. Your setup: the lines from Today ═══════════════════════════════════
describe('D231 Train: Your setup and the Injuries and limitations lines moved from Today', () => {
  const APPLIED = (over = {}) => ({
    role: 'episode', effectiveChoice: 'applied', adaptationMode: 'apply', episodeGroupId: 'g1', __subject: 'your shoulder', ...over,
  });
  const WORKS_AROUND = 'Training leaves your shoulder out at the moment.';
  const RAMP = 'Training for your quads builds back up to your plan from here.';
  const CHECK = 'Volyume could not check Injuries and limitations just now.';
  const rampDb = (extra = {}) => planDb({
    getCurrentMesocycleWeek: async () => ({ id: 'mw1', weekIndex: 2, plannedWeeks: 6, isDeload: false }),
    getPlannedMuscleVolume: async () => [{ muscle: 'quads', source: 'reintroduction' }],
    ...extra,
  });

  test('Adjust training plan and Injuries and limitations are the two doors, each with one sub line and one destination', async () => {
    useAppStore.setState(USER);
    applyFixture({ db: planDb() });
    withPosition(planPosition());
    withAdvice(CONTINUE_ADVICE());
    const nav = makeNav();
    const { tree } = await mountTrain({ navigation: nav });
    pressByLabel(tree, 'Adjust training plan. Change goal, days or equipment'); // 2026-12-19: the row now carries a sub line
    expect(nav.navigate).toHaveBeenCalledWith('PlanUpdate');
    // The generic offer line is not drawn when nothing is set (the row is self-explanatory); a live summary is.
    const hyt = findByLabel(tree, /^Injuries and limitations$/).filter((n) => typeof n.props.onPress === 'function');
    expect(hyt).toHaveLength(1);
    TestRenderer.act(() => { hyt[0].props.onPress(); });
    expect(nav.navigate).toHaveBeenCalledWith('HowYouTrain');
    // One door per place: nothing else on the screen opens Injuries and limitations.
    const doors = tree.root.findAll((n) => typeof n.type === 'string' && typeof n.props?.onPress === 'function'
      && /Injuries and limitations/.test(n.props.accessibilityLabel ?? ''));
    expect(doors).toHaveLength(1);
  });

  test('with no active plan there is no Adjust training plan door', async () => {
    useAppStore.setState(USER);
    applyFixture({ db: { ...richDb(), getActivePlan: async () => null, getAllPlansForUser: async () => [] } });
    const { tree } = await mountTrain({});
    expect(flattenText(tree)).not.toContain('Adjust training plan');
    expect(flattenText(tree)).toContain('Injuries and limitations');
  });

  test('Avoided movements is reached inside Injuries and limitations: no row here, however many movements are set aside', async () => {
    useAppStore.setState(USER);
    applyFixture({ db: planDb() });
    withPosition(planPosition());
    withAdvice(CONTINUE_ADVICE());
    const { tree } = await mountTrain({});
    expect(flattenText(tree)).not.toContain('Avoided movements');
    // HowYouTrain offers it unconditionally (source pin: the row is not gated on a count).
    const hyt = require('fs').readFileSync(require('path').join(__dirname, '..', 'HowYouTrainScreen.js'), 'utf8');
    expect(hyt).toMatch(/label="Movements you would rather not do"[\s\S]{0,700}navigation\.navigate\('AvoidedMovements'\)/);
  });

  test('the works-around line: an applied rule and an active plan, plain text under the row, not a second door', async () => {
    useAppStore.setState(USER);
    mockCapRestrictions = [APPLIED()];
    applyFixture({ db: planDb() });
    withPosition(planPosition());
    withAdvice(CONTINUE_ADVICE());
    const nav = makeNav();
    const { tree } = await mountTrain({ navigation: nav });
    const line = byTestID(tree, 'injury-line-works-around');
    expect(line).toHaveLength(1);
    expect(flattenText(tree)).toContain(WORKS_AROUND);
    expect(line[0].props.onPress).toBeUndefined();
    const text = flattenText(tree);
    expect(text.indexOf('Injuries and limitations')).toBeLessThan(text.indexOf(WORKS_AROUND));
    expect(text.indexOf(WORKS_AROUND)).toBeGreaterThan(text.indexOf('Library and setup'));
  });

  test('the works-around line names nothing when the rule has no nameable subject', async () => {
    useAppStore.setState(USER);
    mockCapRestrictions = [APPLIED({ __subject: null })];
    applyFixture({ db: planDb() });
    withPosition(planPosition());
    withAdvice(CONTINUE_ADVICE());
    const { tree } = await mountTrain({});
    expect(flattenText(tree)).toContain('Training works around your temporary change.');
  });

  test('the works-around line needs an active plan', async () => {
    useAppStore.setState(USER);
    mockCapRestrictions = [APPLIED()];
    applyFixture({ db: { ...richDb(), getActivePlan: async () => null, getAllPlansForUser: async () => [] } });
    const { tree } = await mountTrain({});
    expect(flattenText(tree)).not.toContain(WORKS_AROUND);
  });

  test('a HELD episode and a rule not yet applied do not drive the works-around line', async () => {
    useAppStore.setState(USER);
    mockCapRestrictions = [APPLIED({ adaptationMode: 'hold' }), APPLIED({ effectiveChoice: null }), APPLIED({ role: 'baseline' })];
    applyFixture({ db: planDb() });
    withPosition(planPosition());
    withAdvice(CONTINUE_ADVICE());
    const { tree } = await mountTrain({});
    expect(byTestID(tree, 'injury-line-works-around')).toHaveLength(0);
  });

  test('the reintroduction line: while the current block week\'s rows carry the ramp\'s stamp; plain text', async () => {
    useAppStore.setState(USER);
    applyFixture({ db: rampDb() });
    withPosition(planPosition());
    withAdvice(CONTINUE_ADVICE());
    const { tree } = await mountTrain({});
    const line = byTestID(tree, 'injury-line-ramp');
    expect(line).toHaveLength(1);
    expect(flattenText(tree)).toContain(RAMP);
    expect(line[0].props.onPress).toBeUndefined();
  });

  test('no ramp stamp on the week\'s rows, or no current block week: no reintroduction line', async () => {
    useAppStore.setState(USER);
    applyFixture({ db: rampDb({ getPlannedMuscleVolume: async () => [{ muscle: 'quads', source: 'profile' }] }) });
    withPosition(planPosition());
    withAdvice(CONTINUE_ADVICE());
    const first = await mountTrain({});
    expect(flattenText(first.tree)).not.toContain('builds back up to your plan');
    restoreAll();
    applyFixture({ db: rampDb({ getCurrentMesocycleWeek: async () => null }) });
    withPosition(planPosition());
    withAdvice(CONTINUE_ADVICE());
    const second = await mountTrain({});
    expect(flattenText(second.tree)).not.toContain('builds back up to your plan');
  });

  test('the could-not-check line: the resolver\'s no-known-state signature (unavailable and not stale), plain text', async () => {
    useAppStore.setState(USER);
    mockCapUnavailable = true;
    applyFixture({ db: planDb() });
    withPosition(planPosition());
    withAdvice(CONTINUE_ADVICE());
    const { tree } = await mountTrain({});
    const line = byTestID(tree, 'injury-line-check-failed');
    expect(line).toHaveLength(1);
    expect(flattenText(tree)).toContain(CHECK);
    expect(line[0].props.onPress).toBeUndefined();
  });

  test('stale-but-known state keeps serving and does not say it could not check', async () => {
    useAppStore.setState(USER);
    mockCapUnavailable = true;
    mockCapStale = true;
    applyFixture({ db: planDb() });
    withPosition(planPosition());
    withAdvice(CONTINUE_ADVICE());
    const { tree } = await mountTrain({});
    expect(flattenText(tree)).not.toContain(CHECK);
  });

  test('a capability read that throws is a failed check, not an empty one', async () => {
    useAppStore.setState(USER);
    mockCapThrows = true;
    applyFixture({ db: planDb() });
    withPosition(planPosition());
    withAdvice(CONTINUE_ADVICE());
    const { tree } = await mountTrain({});
    expect(flattenText(tree)).toContain(CHECK);
  });

  test('nothing to say: no lines at all, and the group is just the two rows', async () => {
    useAppStore.setState(USER);
    applyFixture({ db: planDb() });
    withPosition(planPosition());
    withAdvice(CONTINUE_ADVICE());
    const { tree } = await mountTrain({});
    expect(byTestID(tree, 'injury-lines')).toHaveLength(0);
  });

  test('the lines are the same wording as before, and none of the three has an em dash', () => {
    for (const s of [WORKS_AROUND, RAMP, CHECK, 'Training works around your temporary change.']) expect(s).not.toMatch(/—/);
  });
});

// ═══ 5. Plans ═════════════════════════════════════════════════════════════
describe('D231 Train: Manage plan (the approved list: one entry per destination, a name of its own each)', () => {
  test('Plan library, Create your own and Training blocks keep their destinations, each with one short line', async () => {
    useAppStore.setState(USER);
    applyFixture({ db: planDb() });
    withPosition(planPosition());
    withAdvice(CONTINUE_ADVICE());
    const nav = makeNav();
    const { tree } = await mountTrain({ navigation: nav });
    pressByLabel(tree, 'Plan library');
    expect(nav.navigate).toHaveBeenLastCalledWith('PlanLibrary');
    pressByLabel(tree, 'Create your own');
    expect(nav.navigate).toHaveBeenLastCalledWith('ManualBuilder');
    pressByLabel(tree, 'Training blocks');
    expect(nav.navigate).toHaveBeenLastCalledWith('MesocycleBuilder');
    // F-152: the row carries the name of the screen it opens, and the old name is gone.
    expect(findByLabel(tree, /^Past blocks/)).toHaveLength(0);
  });

  // RE-PINNED (B8): the empty Train state carried "Plan library" and "Create your own" as rows under the Choose plan
  // menu that already offers them. The menu (plan built from your answers, Plan library, Create your own) is the one door.
  test('with no active plan: the Choose plan menu is the one door to the library, so no Plan library or Create your own rows', async () => {
    useAppStore.setState(USER);
    applyFixture({ db: { ...richDb(), getActivePlan: async () => null, getAllPlansForUser: async () => [] } });
    const nav = makeNav();
    const { tree } = await mountTrain({ navigation: nav });
    const text = flattenText(tree);
    expect(text).not.toContain('Plan library');
    expect(text).not.toContain('Create your own');
    const chooser = require('fs').readFileSync(require('path').join(__dirname, '..', 'PlansScreen.js'), 'utf8');
    const menu = chooser.slice(chooser.indexOf('function handleChooseProgramme()'), chooser.indexOf('async function handleChoosePlanOption'));
    expect(menu).toContain("label: 'Plan library'");
    expect(menu).toContain("label: 'Create your own'");
    // LOC-1117 Q1: Training blocks is not in the empty state; it stays under Manage plan with a plan.
    expect(text).not.toContain('Training blocks');
    expect(text).not.toContain('Browse plans');
    expect(text).not.toContain('Adjust training plan');
  });

  test('the empty state is the approved block: one full-width action, then Your setup apart (B8: no Plans rows between)', async () => {
    useAppStore.setState(USER);
    applyFixture({ db: { ...richDb(), getActivePlan: async () => null, getAllPlansForUser: async () => [] } });
    const { tree } = await mountTrain({});
    const action = findByLabel(tree, 'Choose plan').find((n) => typeof n.props.onPress === 'function');
    expect(action).toBeTruthy();
    const Button = require('../../components/Button').default;
    const btn = tree.root.findAll((n) => n.type === Button && n.props.title === 'Choose plan')[0];
    // Re-pinned 2026-12-19: Choose plan is the screen's one primary (EmptyState could only draw it outline).
    expect(btn.props.variant).toBe('primary');
    expect(btn.props.fullWidth).toBe(true);
    const text = flattenText(tree);
    expect(text).not.toContain('Plan library');
    expect(text.indexOf('Your setup')).toBeLessThan(text.indexOf('Injuries and limitations'));
  });

  test('LOC-975 D11: with no plan Train offers a blank workout (the empty Today does not), and with a plan it offers it under Start workout', async () => {
    useAppStore.setState(USER);
    applyFixture({ db: { ...richDb(), getActivePlan: async () => null, getAllPlansForUser: async () => [] } });
    const nav = makeNav();
    const { tree } = await mountTrain({ navigation: nav });
    expect(flattenText(tree)).toContain('Start a blank workout');
    // RE-PINNED (A2): the no-plan button used to open the builder in the Today tab. "Start a blank workout" now does
    // one thing everywhere, start a blank session, and never navigates to another tab.
    pressByLabel(tree, 'Start a blank workout');
    expect(nav.navigate).not.toHaveBeenCalledWith('HomeTab', expect.anything());
    useAppStore.setState(USER);
    applyFixture({ db: planDb() });
    withPosition(planPosition());
    withAdvice(CONTINUE_ADVICE());
    const withPlan = await mountTrain({});
    // Owner, 4.2.0: "no clear way to start an ad hoc workout". With a plan the link is always there, once.
    expect(flattenText(withPlan.tree)).toContain('Start a blank workout');
    expect(findByLabel(withPlan.tree, 'Start a blank workout').filter((n) => typeof n.props.onPress === 'function')).toHaveLength(1);
  });

  test("with a plan, 'Start a blank workout' sits under Start workout, is the kit outline button, and starts the blank session Today starts", async () => {
    useAppStore.setState(USER);
    const createWorkout = jest.fn(async () => ({ id: 'new-workout', startedAt: Date.now() }));
    applyFixture({ db: planDb({ createWorkout }) });
    withPosition(planPosition());
    withAdvice(CONTINUE_ADVICE());
    const nav = makeNav();
    const { tree } = await mountTrain({ navigation: nav });
    const text = flattenText(tree);
    expect(text.indexOf('Start workout')).toBeLessThan(text.indexOf('Start a blank workout'));
    const Button = require('../../components/Button').default;
    const link = tree.root.findAll((n) => n.type === Button && n.props.title === 'Start a blank workout')[0];
    expect(link.props.variant).toBe('secondary');
    // The fixture's newest workout is today's: Train says so, and Start is no longer the filled main call.
    const filled = (root) => root.findAll((n) => n.type === Button && (n.props.variant === 'primary' || n.props.variant === undefined) && n.props.title);
    expect(text).toContain('Done today');
    expect(filled(tree.root)).toHaveLength(0);
    await pressAsync(tree, 'Start a blank workout');
    // Today's startBlankSession: no routine, no intent, no exercises, no readiness ask.
    expect(createWorkout).toHaveBeenCalledWith('u1', null, { intent: null });
    expect(mockStartWorkout).toHaveBeenCalledTimes(1);
    expect(mockStartWorkout.mock.calls[0][0]).toEqual(expect.objectContaining({ id: 'new-workout' }));
    expect(mockStartWorkout.mock.calls[0][1]).toEqual([]);
    // RE-PINNED 24 Dec 2026: the blank workout opens on the exercise picker, the one thing there is to do in it.
    expect(nav.navigate).toHaveBeenCalledWith('ActiveWorkout', { pickFirst: true });
    expect(flattenText(tree)).not.toContain('How are you feeling today?');
  });

  test('with a workout already running, "Start a blank workout" refuses and offers the way back, as every Train start does', async () => {
    useAppStore.setState({ ...USER, activeWorkout: { id: 'live', startedAt: Date.now() } });
    const createWorkout = jest.fn(async () => ({ id: 'new-workout', startedAt: Date.now() }));
    applyFixture({ db: planDb({ createWorkout }) });
    withPosition(planPosition());
    withAdvice(CONTINUE_ADVICE());
    const alertSpy = jest.fn();
    patchModule(require('../../components/AppAlert'), 'appAlert', alertSpy);
    const { tree } = await mountTrain({});
    await pressAsync(tree, 'Start a blank workout');
    // Re-pinned 2026-12-20: usability round one (B1e): the message names the open workout.
    expect(alertSpy).toHaveBeenCalledWith('Your workout is still open', expect.any(String), expect.any(Array));
    expect(createWorkout).not.toHaveBeenCalled();
    expect(mockStartWorkout).not.toHaveBeenCalled();
    useAppStore.setState({ activeWorkout: null });
  });

  test('Previous plans and Archived plans are rows with their counts; their lists open in place and stay collapsed until asked', async () => {
    useAppStore.setState(USER);
    const other = { id: 'p2', name: 'Push Pull Legs', isActive: 0, tags: [] };
    const old = { id: 'p3', name: 'Old plan', isActive: 0, tags: [] };
    applyFixture({
      db: planDb({
        getAllPlansForUser: async () => [PLAN, other],
        getArchivedPlansForUser: async () => [old],
      }),
    });
    withPosition(planPosition());
    withAdvice(CONTINUE_ADVICE());
    const { tree } = await mountTrain({});
    const text = flattenText(tree);
    expect(findByLabel(tree, 'Previous plans')).toHaveLength(1);
    expect(findByLabel(tree, 'Archived plans')).toHaveLength(1);
    expect(text.indexOf('Training blocks')).toBeLessThan(text.indexOf('Previous plans'));
    expect(text.indexOf('Previous plans')).toBeLessThan(text.indexOf('Archived plans'));
    // Collapsed: their rows are not listed.
    expect(text).not.toContain('Push Pull Legs');
    expect(text).not.toContain('Old plan');
    pressByLabel(tree, 'Previous plans');
    expect(flattenText(tree)).toContain('Push Pull Legs');
    expect(findByLabel(tree, 'Set Push Pull Legs as active plan')).toHaveLength(1);
    pressByLabel(tree, 'Archived plans');
    expect(flattenText(tree)).toContain('Old plan');
    // An archived plan never carries an inline Set active.
    expect(findByLabel(tree, 'Set Old plan as active plan')).toHaveLength(0);
  });

  test('no previous or archived plans: no row for either (no empty shell)', async () => {
    useAppStore.setState(USER);
    applyFixture({ db: planDb() });
    withPosition(planPosition());
    withAdvice(CONTINUE_ADVICE());
    const { tree } = await mountTrain({});
    expect(flattenText(tree)).not.toContain('Previous plans');
    expect(flattenText(tree)).not.toContain('Archived plans');
  });

  test('Saved workouts: the row opens the workout; Options is the one quiet action; with none, one row makes one (LOC-1117)', async () => {
    useAppStore.setState(USER);
    applyFixture({
      db: planDb({
        getWorkoutTemplates: async () => [{ id: 't1', name: 'My pull day' }],
        getAllRoutineExerciseCounts: async () => ({ t1: 6 }),
      }),
    });
    withPosition(planPosition());
    withAdvice(CONTINUE_ADVICE());
    const { tree } = await mountTrain({});
    const text = flattenText(tree);
    expect(text).toContain('Saved workouts');
    expect(text).not.toContain('Saved workouts you can start directly.');
    expect(text).toContain('My pull day');
    expect(text).toMatch(/6\s+exercises/);
    expect(findByLabel(tree, 'My pull day. 6 exercises')).toHaveLength(1);
    // RE-PINNED 2026-12-20 (third-round X-015): Options is the row's long-press, no trailing "Options" control.
    expect(findByLabel(tree, 'Options My pull day')).toHaveLength(0);
    expect(findByLabel(tree, 'Start My pull day')).toHaveLength(0);
  });

  test('Saved workouts with none: the section stays, with one row to make one', async () => {
    useAppStore.setState(USER);
    applyFixture({ db: planDb({ getWorkoutTemplates: async () => [] }) });
    withPosition(planPosition());
    withAdvice(CONTINUE_ADVICE());
    const { tree } = await mountTrain({});
    expect(flattenText(tree)).toContain('Saved workouts');
    expect(findByLabel(tree, 'New saved workout')).toHaveLength(1);
  });
});
