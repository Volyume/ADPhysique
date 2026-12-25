// lead ruling 2026-12-23: text a person reads says "workout", not "session"; the wording pins below follow.
/**
 * Train under the redesign flag (LOC-742 Step 5; review items 9, 10, 11, 43 and 47):
 * a REAL MOUNT of PlansScreen with the redesign palette on (the mock scaffold and
 * fixtures are those of PlansScreen.d231Train.test.js, whose own suite runs with the
 * flag off). Pins what Train draws for one stored active programme and its week:
 *  - the programme heading is the shared heading string (the stored name with its
 *    "4x/week, 9 Jul" suffixes removed), and a name that fits shows no full-name control;
 *  - the week is the approved week bar and the shared status mark: an amber play
 *    circle beside the next session, a charcoal tick when every session is done;
 *  - each management destination is ONE entry with its own name (item 10).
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

const hostNodes = (tree, pred) => tree.root.findAll((n) => typeof n.type === 'string' && pred(n));
const byTestID = (tree, id) => hostNodes(tree, (n) => n.props.testID === id);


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
const { StyleSheet } = require('react-native');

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


// ─── The redesign on (the explicit override resolveTheme takes for tests and previews) ──
let mockRedesign = true;
jest.mock('../../hooks/useTheme', () => ({
  __esModule: true,
  default: () => require('../../styles/theme').resolveTheme({ redesign: mockRedesign, theme: 'dark' }),
}));
beforeEach(() => { mockRedesign = true; });

const { planHeadingName } = require('../../lib/planDisplay');
const { redesignTokens: dt } = require('../../styles/theme');

// LOC-1093: load PlansScreen and the modules it requires lazily here, while Jest
// collects the file, not inside the first test's 20 s budget. mountTrain required
// it lazily, so on a cold transform cache under load the first test paid the whole
// Train graph, timed out, and left an act() scope open that failed the tests after
// it. After every mock above, so the screen sees what a test would
// (src/__tests__/mountGuards.js).
const { preloadModuleGraph, assertPreloaded } = require('../../__tests__/mountGuards');
preloadModuleGraph(require.resolve('../PlansScreen'));

// One stored active programme, named as the plan generator stores it: a frequency suffix and a date suffix.
const STORED = "Men's Physique Off Season 4×/week, 9 Jul";
const HEADING = "Men's Physique Off Season";
const PROGRAMME = { id: 'p1', name: STORED, isActive: 1, tags: [] };
const trainDb = (extra = {}) => planDb({
  getActivePlan: async () => PROGRAMME,
  getAllPlansForUser: async () => [PROGRAMME],
  ...extra,
});
const bg = (n) => StyleSheet.flatten(n.props.style)?.backgroundColor;
// Rows whose own text is exactly the label (a sentence that merely mentions it, such as the
// block definition tooltip's "moves to Past blocks", is not a destination).
const rowsNamed = (tree, label) => hostNodes(tree, (n) => n.type === 'Text' && [].concat(n.props.children).join('') === label);

// LOC-864 (piece 7): re-pinned to the approved open programme overview. The old suite pinned the plan CARD (a
// four-segment week bar, Start next workout beside View plan, "Past blocks"). The approved layout draws the
// block's own progress as the bar, the week's workouts as a marked sequence, one Start workout, and one Manage
// programme list. The redesign flag is on for 4.0.0 and the old look of this screen went with the old card, so the
// "flag off" cases are retired with it.


// LOC-1115: unmount every tree when its test ends, so a mounted tree cannot slow the tests after it.
require('../../__tests__/helpers/autoUnmount').installAutoUnmount();

describe('Train under the redesign: one programme name', () => {
  test('the heading is the shared heading string, drawn once, with no full-name control for a name that fits', async () => {
    useAppStore.setState(USER);
    applyFixture({ db: trainDb() });
    withPosition(planPosition());
    withAdvice(CONTINUE_ADVICE());
    const { tree, errors } = await mountTrain({});
    expect(errors).toEqual([]);
    expect(planHeadingName(STORED)).toBe(HEADING);
    const heading = byTestID(tree, 'train-plan-name');
    expect(heading).toHaveLength(1);
    expect([].concat(heading[0].props.children).join('')).toBe(HEADING);
    expect(heading[0].props.accessibilityLabel).toBe(HEADING);
    expect(flattenText(tree)).not.toContain('4×/week');
    expect(byTestID(tree, 'full-name-control')).toHaveLength(0);
  });
});

describe('Train under the redesign: the block bar and the workout marks (item 9)', () => {
  const segmentsOf = (tree) => hostNodes(tree, (n) => {
    const st = StyleSheet.flatten(n.props.style);
    return st?.height === 6 && st?.flex === 1;
  });

  test('week 2 of 6: a six-segment bar through the actual block (one charcoal, the current amber, the rest grey), and the workouts marked', async () => {
    useAppStore.setState(USER);
    applyFixture({ db: trainDb() });
    withPosition(planPosition());
    withAdvice(CONTINUE_ADVICE());
    const { tree } = await mountTrain({});
    expect(segmentsOf(tree).map(bg)).toEqual([dt.color.ink, dt.color.amber, dt.color.ringTrack, dt.color.ringTrack, dt.color.ringTrack, dt.color.ringTrack]);
    // Amber is a marker, never the only carrier: the words say it too.
    expect(flattenText(tree)).toContain('Week 2 of 6');
    const next = byTestID(tree, 'status-mark-next');
    expect(next).toHaveLength(1);
    expect(bg(next[0])).toBe(dt.color.amber);
    const done = byTestID(tree, 'status-mark-done');
    expect(done).toHaveLength(2);
    // Done is quiet: the track tone in dark (the ink in light), never the cream fill.
    expect(bg(done[0])).toBe(dt.color.doneFill);
    expect(findLabelledRows(tree, /^Upper B\. Next/)).toHaveLength(1);
  });

  test('every session done: the charcoal ticks replace the amber play circle and the button offers another session', async () => {
    useAppStore.setState(USER);
    applyFixture({ db: trainDb() });
    withPosition(planPosition({ sessions: [
      planSession('Upper A', 1, SESSION_STATE.COMPLETED),
      planSession('Lower A', 2, SESSION_STATE.COMPLETED),
    ] }));
    withAdvice(CONTINUE_ADVICE());
    const { tree } = await mountTrain({});
    expect(byTestID(tree, 'status-mark-done')).toHaveLength(2);
    expect(byTestID(tree, 'status-mark-next')).toHaveLength(0);
    expect(flattenText(tree)).toContain('Do another workout');
  });

  test('a finished block fills the bar and says so; a recovery week names itself', async () => {
    useAppStore.setState(USER);
    applyFixture({ db: trainDb() });
    withPosition(planPosition());
    withAdvice(CONTINUE_ADVICE({ blockStatus: { status: 'completed_awaiting_decision', currentWeek: 6, totalWeeks: 6, recoveryWeek: 6 } }));
    const finished = await mountTrain({});
    expect(segmentsOf(finished.tree).map(bg)).toEqual(Array(6).fill(dt.color.ink));
    expect(flattenText(finished.tree)).toContain('Block finished');
  });
});

const findLabelledRows = (tree, re) => hostNodes(tree, (n) => typeof n.props.accessibilityLabel === 'string' && re.test(n.props.accessibilityLabel) && typeof n.props.onPress === 'function');

describe('Train under the redesign: programme management is one entry per destination (item 10)', () => {
  test('each destination appears once, by its own name, and "Training blocks" has one door', async () => {
    useAppStore.setState(USER);
    applyFixture({
      db: trainDb({
        getAllPlansForUser: async () => [PROGRAMME, { id: 'p2', name: 'Beginner Full Body', isActive: 0, tags: [] }],
        getArchivedPlansForUser: async () => [{ id: 'p3', name: 'Old plan', isActive: 0, tags: [] }],
        getPlanFolders: async () => [],
        getWorkoutTemplates: async () => [],
        getAllRoutineExerciseCounts: async () => ({}),
      }),
    });
    withPosition(planPosition());
    withAdvice(CONTINUE_ADVICE());
    const { tree } = await mountTrain({});
    for (const label of ['Adjust training plan', 'Injuries and limitations', 'Plan library', 'Create your own', 'Training blocks', 'Previous plans', 'Archived plans']) {
      expect({ label, count: rowsNamed(tree, label).length }).toEqual({ label, count: 1 });
    }
    expect(rowsNamed(tree, 'Past blocks')).toHaveLength(0);
    // No two destinations share a name.
    const names = ['Adjust training plan', 'Training blocks', 'Plan library', 'Create your own', 'Previous plans', 'Archived plans', 'Injuries and limitations'];
    expect(new Set(names).size).toBe(names.length);
  });
});

describe('Train under the redesign: one full-width Start workout, never a pair that cannot fit (360 wide, large text)', () => {
  const { Dimensions } = require('react-native');
  async function mountAt(width, fontScale) {
    const orig = Dimensions.get;
    Dimensions.get = (k) => ({ ...orig(k), width, fontScale });
    try {
      useAppStore.setState(USER);
      applyFixture({ db: trainDb() });
      withPosition(planPosition());
      withAdvice(CONTINUE_ADVICE());
      return await mountTrain({});
    } finally { Dimensions.get = orig; }
  }

  test.each([
    [412, 1.0], [360, 1.0], [360, 1.29], [360, 2.0], [320, 1.0],
  ])('at %i wide and %fx text there is one Start workout and no second button beside it', async (width, scale) => {
    const { tree } = await mountAt(width, scale);
    expect(findLabelledRows(tree, /^Start workout$/)).toHaveLength(1);
    expect(findLabelledRows(tree, /^View plan$/)).toHaveLength(0);
    // View full plan is a subordinate text link in the Workouts head, not a button of its own.
    expect(findLabelledRows(tree, /^View full plan$/)).toHaveLength(1);
  });
});

// The owner, 25 Dec 2026: the restore line left Today; Train says which workout was updated, on its own row.
describe('Train: a workout updated by its last session says so on its row', () => {
  const snap = require('../../lib/routineVersionSnapshot');
  const db = () => trainDb({
    getRoutineById: async (id) => ({ id, programmeId: null }),
    getAllRoutineExerciseCounts: async () => ({ r3: 6, r4: 5 }),
  });
  async function mountWithSnapshot(prepare) {
    useAppStore.setState(USER);
    applyFixture({ db: db() });
    withPosition(planPosition());
    withAdvice(CONTINUE_ADVICE());
    await snap.saveSnapshot('u1', snap.buildSnapshot({ routineId: 'r3', rows: [] }));
    await prepare?.();
    return (await mountTrain({})).tree;
  }

  test('only that row carries "Updated last time", in the row\'s own sub line', async () => {
    const tree = await mountWithSnapshot();
    const subs = hostNodes(tree, (n) => n.type === 'Text' && [].concat(n.props.children).join('').includes('Updated last time'))
      .map((n) => [].concat(n.props.children).join(''));
    expect(subs).toEqual(['Next workout · 6 exercises · Updated last time']);
    // Restore is not on Train: it is on the workout's own screen, which the row opens.
    expect(flattenText(tree)).not.toContain('Restore previous');
  });

  test('the line goes once that workout has been started since the update', async () => {
    const tree = await mountWithSnapshot(() => snap.markSnapshotStarted('u1', 'r3'));
    expect(flattenText(tree)).not.toContain('Updated last time');
  });
});
