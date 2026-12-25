// lead ruling 2026-12-23: text a person reads says "workout", not "session"; the wording pins below follow.
/**
 * HomeScreen with the redesign on (LOC-742 plan section 3, Step 4: Today).
 *
 * Mounts the REAL HomeScreen (the mock scaffold and fixtures are copied from
 * HomeScreen.stateMatrix.test.js, the proven set) with the one redesign flag
 * switched on through `useTheme` (the same `resolveTheme` the app uses, with
 * the explicit `redesign` override). Every other Home suite runs with the flag
 * off and is untouched; this file pins what the approved design asks of Today,
 * end to end through the real screen, so a field missing from the view-model
 * HomeScreen hands the redesigned Today fails here:
 *  - the header (date, the Community icon), the main card in each state, the
 *    weigh-in panel with its one "+" action and no chevron (item 7);
 *  - Start workout is the ONLY dark button on Today (item 50), in every hero
 *    state, with an offer on the page;
 *  - the "needs you" line is a plain row: no fill, no underlined action (46);
 *  - the S15 rows for Today: the weigh-in prompt line and the weekly weigh-in
 *    count are silent under an open flag, and shown when nothing is withheld;
 *  - the redesign leaves no trace of the legacy chrome (the "Options" button
 *    beside Start workout, the Card hero, the tinted line).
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

const mockToastShow = jest.fn();
const mockToastHide = jest.fn();
jest.mock('../../components/Toast', () => {
  const React = require('react');
  return {
    useToast: () => ({ show: mockToastShow, hide: mockToastHide }),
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

// Pins the LIGHT palette's values (owner order 18 Dec 2026): applied before the screen graph is built.
require('../../__tests__/helpers/lightAppearance');
const React = require('react');
const TestRenderer = require('react-test-renderer');
const useAppStore = require('../../store/useAppStore').default;
const { preloadModuleGraph } = require('../../__tests__/mountGuards');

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

const rowText = (node) => node.findAll((n) => typeof n.type === 'string' && n.type === 'Text').map((n) => [].concat(n.props.children).join('')).join('|').replace(/\u00A0/g, ' ');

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
// The real completed-decision predicate (the fixtures below stub it by default).
const realIsCompletedCoachDecision = coachDecisionMod.isCompletedCoachDecision;
const REVIEW_WEEK = Date.now() - 86400000;
const coachOutput = (over = {}) => ({ weekStart: REVIEW_WEEK, adjustments: { calories: { applied: true, newKcal: 2350 } }, hasEnoughData: true, ...over });
const checkinFor = (weekStart = REVIEW_WEEK) => ({ weekStart, energyScore: 3 });
const plateauSurfacingMod = require('../../lib/plateauSurfacing');
const foodDbMod = require('../../lib/food/db');
let foodRollupOriginal = null;
const AsyncStorage = require('@react-native-async-storage/async-storage').default;

// FOUNDER DECISION (fully free, no tier split, no trial): HomeScreen no
// longer imports lib/payments/cascade, lib/coachResponse or
// lib/differentialPaywall at all (the trial-ending fact, the free-tier
// weekly line and the differential paywall badge are retired), so their
// module handles and DEFAULT_LIB/LIB_MODULES entries (stageOf,
// canStillTrial, trialEndsAtMs, daysRemaining, buildFreeCoachLine,
// detectDifferentialTrigger) are retired with them.
const DEFAULT_DB = {
  getUserBodyProfile: async () => null,
  getActivePlan: async () => null,
  getRoutinesForPlan: async () => [],
  getCurrentMesocycleWeek: async () => null,
  getLatestCoachOutput: async () => null,
  getLatestCheckin: async () => null,
  getAllWorkouts: async () => [],
  getWorkoutSetsSince: async () => [],
  getWorkoutSetsForWorkout: async () => [],
  getMorningWeightToday: async () => null,
  logMorningWeight: async () => ({}),
  getAllWeeklyCheckinsForUser: async () => [],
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
  // LOC-869: the Nutrition row's remaining calories read these (lib/food/remainingToday.js).
  getNutritionTargets: async () => null,
  getLatestBodyWeight: async () => null,
  getLatestBodyComposition: async () => null,
  getWorkoutSetsForWorkoutIds: async () => [],
  getExerciseLookup: async () => require('../../lib/exercise/lookup').buildExerciseLookup([]),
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
  foodRollupOriginal = foodDbMod.getRollupForDay;
  foodDbMod.getRollupForDay = db.getRollupForDay ?? (async () => null);
  libOriginals = {};
  for (const key of Object.keys(DEFAULT_LIB)) {
    const mod = LIB_MODULES[key];
    libOriginals[key] = mod[key];
    mod[key] = lib[key] ?? DEFAULT_LIB[key];
  }
}

function restoreFixture() {
  if (foodRollupOriginal) { foodDbMod.getRollupForDay = foodRollupOriginal; foodRollupOriginal = null; }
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

const ROUTINE = { id: 'r1', name: 'Push Day' };
const NEXT_SESSION = { routineId: 'r1', name: 'Push Day' };
function withPlan() {
  return {
    getActivePlan: async () => ({ id: 'p1', name: 'My Plan' }),
    getRoutinesForPlan: async () => [ROUTINE],
  };
}
// A resolved position carries `execution` (programmePosition.js:194, executionSummary): Today reads the
// week's counts from it, so fixtures build it with the same producer rather than writing the counts by hand.
const { executionSummary } = require('../../lib/blockProgression');
const withExecution = (position) => ({ ...position, execution: executionSummary(position.sessions) });
function programmePosition(recoveryState = null) {
  return async () => withExecution({
    nextSession: NEXT_SESSION,
    sessions: [{ routineId: 'r1', state: 'outstanding' }],
    activeWeekId: 'w1',
    blockId: 'b1',
    recoveryState,
    weekResolved: false,
  });
}
function completedWorkout(id, daysAgo = 1) {
  return { id, isCompleted: true, startedAt: Date.now() - daysAgo * 86400000, endedAt: Date.now() - daysAgo * 86400000 };
}

// NetInfo needs its native module, which Jest does not have; the offline line
// has its own suite (TodayRedesign.test.js), so here the network is just online.
jest.mock('@react-native-community/netinfo', () => ({
  __esModule: true,
  default: { addEventListener: jest.fn(() => () => {}) },
}));

// The redesign look through the live theme, as the Step 2 component suites do.
let mockRedesign = true;
jest.mock('../../hooks/useTheme', () => ({
  __esModule: true,
  default: () => require('../../styles/theme').resolveTheme({ appearance: 'light', redesign: mockRedesign, theme: 'dark' }),
}));

// ─── Tree helpers (flattenText comes from the scaffold above) ──────────────
const { StyleSheet } = require('react-native');
const { redesignTokens: dt } = require('../../styles/theme');
const hosts = (tree, pred) => tree.root.findAll((n) => typeof n.type === 'string' && pred(n));
const byLabel = (tree, matcher) => hosts(tree, (n) => typeof n.props?.accessibilityLabel === 'string'
  && (matcher instanceof RegExp ? matcher.test(n.props.accessibilityLabel) : n.props.accessibilityLabel === matcher));
const byTestID = (tree, id) => hosts(tree, (n) => n.props?.testID === id);
// PressableCard hands its style on as an array or an index-keyed object.
const mergeStyle = (s) => {
  if (!s) return {};
  if (Array.isArray(s)) return s.reduce((acc, x) => ({ ...acc, ...mergeStyle(x) }), {});
  const keys = Object.keys(s);
  if (keys.length && keys.every((k) => /^\d+$/.test(k))) return keys.reduce((acc, k) => ({ ...acc, ...mergeStyle(s[k]) }), {});
  return StyleSheet.flatten(s) || {};
};
/** Pressable hosts that are filled with the ink colour: the dark buttons on the page. */
const darkButtons = (tree) => hosts(tree, (n) => n.props?.accessibilityRole === 'button' && mergeStyle(n.props.style).backgroundColor === dt.color.cream);
const NOT_LOGGED = /Not logged today/;
const nodeText = (node) => node.findAll((n) => typeof n.type === 'string' && n.type === 'Text').map((n) => [].concat(n.props.children).join('')).join('|').replace(/\u00A0/g, ' ');

beforeEach(() => { mockRedesign = true; });

// LOC-1002: load HomeScreen and the modules it requires lazily here, while Jest
// collects the file, not inside the first test's 20 s budget. mountHome
// required it lazily, so on a cold transform cache (every integration
// checkout, every fresh worktree: the cache key includes the absolute path)
// the first test compiled the whole Home graph inside its own limit, timed
// out, and 33 more failed after it. After every mock above, so the screen sees
// the same modules a test would.
preloadModuleGraph(require.resolve('../HomeScreen'));

describe('Today, redesigned: the main card in each state', () => {
  test('a training day: header, one Start workout, the Change word, the weigh-in row, no legacy chrome', async () => {
    useAppStore.setState(PRO_USER);
    applyFixture({
      db: { ...withPlan(), getAllWorkouts: async () => [completedWorkout('w1', 1)] },
      lib: { resolveProgrammePosition: programmePosition(null) },
    });
    const { tree, errors } = await mountHome({});
    expect(errors).toEqual([]);
    const text = flattenText(tree);
    expect(byTestID(tree, 'today-redesign').length).toBeGreaterThan(0);
    expect(text).toContain('Today');
    expect(byLabel(tree, 'Community').length).toBeGreaterThan(0); // the people icon, no count at zero
    expect(byTestID(tree, 'count-badge')).toHaveLength(0);
    expect(text).toContain('Push Day');
    expect(byLabel(tree, 'Start Push Day').length).toBeGreaterThan(0);
    expect(byLabel(tree, 'Change workout').length).toBeGreaterThan(0);
    expect(text).toContain('Morning weight');
    // The legacy secondary "Options" button beside Start workout is gone: the control is the quiet word "Change".
    expect(hosts(tree, (n) => n.props?.accessibilityLabel === 'Change workout' && n.props?.accessibilityRole === 'button')).toHaveLength(1);
    expect(text).toContain('Change');
    // Item 50: Start workout is the only dark button on Today.
    expect(darkButtons(tree)).toHaveLength(1);
    expect(mergeStyle(darkButtons(tree)[0].props.style).backgroundColor).toBe(dt.color.ink);
  });

  test('the weigh-in row carries ONE action and no chevron (item 7)', async () => {
    useAppStore.setState(PRO_USER);
    applyFixture({ db: withPlan(), lib: { resolveProgrammePosition: programmePosition(null) } });
    const { tree } = await mountHome({});
    const panel = byTestID(tree, 'today-weigh-in')[0];
    expect(panel).toBeTruthy();
    const logActions = panel.findAll((n) => typeof n.type === 'string' && n.props?.accessibilityLabel === 'Log morning weight');
    expect(logActions).toHaveLength(1);
    const chevrons = panel.findAll((n) => n.props?.name === 'chevron-forward');
    expect(chevrons).toHaveLength(0);
  });

  test('a workout in progress: Return to workout is the one dark button', async () => {
    useAppStore.setState({ ...PRO_USER, activeWorkout: { id: 'aw1', startedAt: Date.now() } });
    applyFixture({ db: withPlan(), lib: { resolveProgrammePosition: programmePosition(null) } });
    const { tree, errors } = await mountHome({});
    expect(errors).toEqual([]);
    expect(byLabel(tree, 'Continue active workout').length).toBeGreaterThan(0);
    // Re-pinned 2026-12-20: usability round one (B1b): the hero names the workout and says when it started and how many sets are in it.
    expect(flattenText(tree)).toContain('Started ');
    expect(flattenText(tree)).toMatch(/No sets logged yet/);
    expect(darkButtons(tree)).toHaveLength(1);
  });

  test('no plan: the empty state, the first-workout row and ONE dark button', async () => {
    useAppStore.setState(PRO_USER);
    applyFixture({ db: { getActivePlan: async () => null } });
    const { tree, errors } = await mountHome({});
    expect(errors).toEqual([]);
    const text = flattenText(tree);
    // LOC-869 (F-088): the approved empty frame, one main action. "Start your first
    // workout" is no longer a second row: a blank workout is a quiet text action.
    expect(text).toContain('Choose your plan');
    expect(text).not.toContain('No active plan yet');
    // LOC-975 (D11, CEO ruling): the empty Today is the approved frame, so a blank workout is no longer offered here.
    expect(byLabel(tree, 'Start a blank workout. You do not need a plan to start.')).toHaveLength(0);
    expect(byLabel(tree, 'Start your first workout')).toHaveLength(0);
    expect(darkButtons(tree)).toHaveLength(1);
  });

  // LOC-975 (D11): the CEO ruled the empty Today matches the approved frame, which shows "Choose your plan"
  // and nothing else. The render check found four blocks production added to it; this fails if any comes back.
  test('D11: the empty Today draws "Choose your plan" only: no "Build a plan for me", no "Start a blank workout", no "Your week" (the weight and nutrition panel is drawn: F-127)', async () => {
    useAppStore.setState(PRO_USER);
    applyFixture({ db: { getActivePlan: async () => null } });
    const { tree, errors } = await mountHome({});
    expect(errors).toEqual([]);
    const text = flattenText(tree);
    expect(text).toContain('Choose your plan');
    // 1 and 2: "Build a plan for me" stays out. Re-pinned 2026-12-20: usability round one (F4-4a), the lead re-ruled
    // LOC-975 / D11: the hero gains ONE tertiary "Start a blank workout" under the primary (not a dark button).
    expect(text).not.toContain('Build a plan for me');
    expect(text).toContain('Start a blank workout');
    expect(byTestID(tree, 'today-start-with-plan')).toHaveLength(0);
    expect(byTestID(tree, 'today-start-blank')).toHaveLength(1);
    // 3: F-127 (CEO ruling on LOC-1025, 12 Dec) supersedes D11 for the panel only: the weigh-in row and the
    // Nutrition row are the one persistent log entry on Today, so they are drawn here too.
    expect(byTestID(tree, 'today-panel')).toHaveLength(1);
    expect(byTestID(tree, 'today-log-food')).toHaveLength(1);
    // 4: "Your week", and the Coaching and last-workout blocks that sit under it in the approved non-empty frame.
    expect(byTestID(tree, 'today-week')).toHaveLength(0);
    expect(text).not.toContain('Your week');
    expect(byTestID(tree, 'today-last-workout')).toHaveLength(0);
    // The one thing it does draw: the primary that opens the library.
    expect(byTestID(tree, 'today-choose-programme')).toHaveLength(1);
    expect(darkButtons(tree)).toHaveLength(1);
  });

  test('no plan (the approved B01 empty frame, TodayScreens.js:131-132): the title, the one sentence and ONE primary, "Choose plan", that opens the library, and nothing else (D11)', async () => {
    useAppStore.setState(PRO_USER);
    applyFixture({ db: { getActivePlan: async () => null } });
    const nav = makeNav();
    const { tree, errors } = await mountHome({ navigation: nav });
    expect(errors).toEqual([]);
    const block = byTestID(tree, 'today-empty-block')[0];
    const words = nodeText(block);
    expect(words).toContain('Choose your plan');
    expect(words).toContain('Build a plan or pick one from the library, and your next workout appears here.');
    // The old second button and the six-week sentence are not in the block.
    expect(words).not.toContain('Browse plans');
    expect(words).not.toContain('six-week');
    // ONE primary: the dark button is "Choose plan" and it goes to the library.
    expect(darkButtons(tree)).toHaveLength(1);
    const primary = byTestID(tree, 'today-choose-programme')[0];
    expect(nodeText(primary)).toBe('Choose plan');
    await TestRenderer.act(async () => { primary.props.onPress(); });
    // RE-PINNED (A3/B8): Choose plan opens Train's own menu (plan built from your answers, library, create your own)
    // instead of going straight to the library, so Today and Train have one door with the same choices.
    expect(nav.navigate).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ screen: 'Plans', params: expect.objectContaining({ chooseProgramme: expect.any(Number) }) }));
    // LOC-975 (D11): "Start with a plan" is gone. Re-pinned 2026-12-20 (F4-4a): the one tertiary "Start a blank workout" is drawn.
    expect(byTestID(tree, 'today-start-with-plan')).toHaveLength(0);
    expect(byTestID(tree, 'today-start-blank')).toHaveLength(1);
  });

  // F4-4b (2026-12-20): a person who chose "Just track food and weight" and has no plan is not shown a hero asking
  // them to choose one; Today leads with the weight and nutrition panel and one quiet "Add a training plan" row.
  test('track-only start with no plan: no hero, the panel leads, one "Add a training plan" row opens the library', async () => {
    useAppStore.setState({ ...PRO_USER, userProfile: { ...PRO_USER.userProfile, startChoice: 'track', coachingDeferred: true } });
    applyFixture({ db: { getActivePlan: async () => null } });
    const nav = makeNav();
    const { tree, errors } = await mountHome({ navigation: nav });
    expect(errors).toEqual([]);
    const text = flattenText(tree);
    expect(text).not.toContain('Choose your plan');
    expect(byTestID(tree, 'today-empty-block')).toHaveLength(0);
    expect(byTestID(tree, 'today-start-blank')).toHaveLength(0);
    expect(byTestID(tree, 'today-panel')).toHaveLength(1);
    expect(byTestID(tree, 'today-log-food')).toHaveLength(1);
    expect(text).toContain('Add a training plan');
    expect(text).toContain('Pick one or build your own');
  });

  test('a person who did not choose track-only still gets the hero (startChoice is the only switch)', async () => {
    useAppStore.setState({ ...PRO_USER, userProfile: { ...PRO_USER.userProfile, startChoice: 'builder', coachingDeferred: true } });
    applyFixture({ db: { getActivePlan: async () => null } });
    const { tree } = await mountHome({});
    expect(flattenText(tree)).toContain('Choose your plan');
    expect(flattenText(tree)).not.toContain('Add a training plan');
  });

  // LOC-1018 (render pass 3): the empty Today's heading sat about 12 px closer to the page title than the approved
  // frame, whose empty block opens with a 13 inset (EmptyBlock paddingTop, tag loc742-samples). The inset belongs to
  // the empty block, so the populated blocks (name 2 under its eyebrow) are not moved.
  test('LOC-1018: the no-programme heading has the approved empty block\'s 13 inset; the populated block\'s name keeps its own', async () => {
    useAppStore.setState(PRO_USER);
    applyFixture({ db: { getActivePlan: async () => null } });
    const { tree, errors } = await mountHome({});
    expect(errors).toEqual([]);
    const block = byTestID(tree, 'today-empty-block')[0];
    const flatStyle = (n) => Object.assign({}, ...[].concat(n.props.style).flat(Infinity).filter(Boolean));
    const heading = block.findAll((n) => typeof n.type === 'string' && n.type === 'Text' && nodeText(n) === 'Choose your plan')[0];
    expect(heading).toBeTruthy();
    expect(flatStyle(heading).marginTop).toBe(13);
    // The producer's own constant, and the populated name is left at 2.
    const { EMPTY_NAME_TOP } = require('../../components/home/TodayHero');
    expect(EMPTY_NAME_TOP).toBe(13);
    const src = require('fs').readFileSync(require('path').join(__dirname, '..', '..', 'components', 'home', 'TodayHero.js'), 'utf8');
    expect(src).toMatch(/name: \{ marginTop: pv\.space\.hair \* 2 \}/);
    const redesign = require('fs').readFileSync(require('path').join(__dirname, '..', '..', 'components', 'home', 'TodayRedesign.js'), 'utf8');
    // Only the no-programme hero asks for the empty inset.
    expect((redesign.match(/^\s+empty$/gm) || [])).toHaveLength(1);
  });

  test('a finished block: Choose what comes next is the one dark button, with the other choices as text', async () => {
    useAppStore.setState(PRO_USER);
    applyFixture({
      db: {
        ...withPlan(),
        getAllWorkouts: async () => [completedWorkout('w1', 1)],
        getCurrentMesocycleWeek: async () => ({ awaitingDecision: true, mesocycleId: 'm1', weekIndex: 6, plannedWeeks: 6 }),
      },
      lib: { resolveProgrammePosition: programmePosition(null) },
    });
    const { tree, errors } = await mountHome({});
    expect(errors).toEqual([]);
    // The approved B03 block-complete frame (LOC-869): eyebrow, name, "N weeks done. Choose what comes next." and the button.
    const txt = flattenText(tree);
    expect(txt).toContain('Training block');
    expect(txt).toContain('Block complete');
    expect(txt).toContain('6 weeks done. Choose what comes next.');
    expect(txt).toContain('Choose next block');
    expect(byLabel(tree, 'Choose what comes after this block').length).toBeGreaterThan(0);
    expect(byLabel(tree, 'Do another workout from your plan').length).toBeGreaterThan(0);
    expect(byLabel(tree, 'Post this finished block to Community').length).toBeGreaterThan(0);
    expect(darkButtons(tree)).toHaveLength(1);
  });

  test('a complete week (the approved B03 frame): "This week", "Week complete", the count, one dark Start a blank workout and a text action for another session', async () => {
    useAppStore.setState(PRO_USER);
    applyFixture({
      db: { ...withPlan(), getAllWorkouts: async () => [completedWorkout('w1', 1)] },
      lib: { resolveProgrammePosition: async () => withExecution({
        nextSession: null, sessions: [{ routineId: 'r1', state: 'completed' }], activeWeekId: 'w1', blockId: 'b1', recoveryState: null, weekResolved: true,
      }) },
    });
    const { tree, errors } = await mountHome({});
    expect(errors).toEqual([]);
    const txt = flattenText(tree);
    expect(txt).toContain('This week');
    expect(txt).toContain('Week complete');
    expect(txt).toContain('1 of 1 workout done.');
    expect(txt).toContain('Start a blank workout');
    expect(byLabel(tree, 'Do another workout from your plan').length).toBeGreaterThan(0);
    expect(darkButtons(tree)).toHaveLength(1);
    expect(byTestID(tree, 'today-log-food')).toHaveLength(1); // F-127: the log entry in this state too
  });
});

describe('Today, redesigned: the "needs you" line (items 46 and 50)', () => {
  test('a coach decision is a plain row: the words, the action and a chevron, no fill, no underline', async () => {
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
    const line = byTestID(tree, 'today-line')[0];
    expect(line).toBeTruthy();
    const everything = line.parent.findAll(() => true);
    const styles = everything.map((n) => mergeStyle(n.props?.style));
    expect(styles.some((s) => s.backgroundColor)).toBe(false); // no tinted fill
    expect(styles.some((s) => s.textDecorationLine === 'underline')).toBe(false); // no underlined link
    const words = line.findAll((n) => typeof n.type === 'string' && n.type === 'Text').map((n) => [].concat(n.props.children).join(''));
    // Flag on: Text shaping puts a no-break space between the figure and its unit.
    expect(words).toContain('Calories adjusted to 2350\u00A0kcal. See why.');
    expect(words).toContain('See why'); // the action word
    expect(line.findAll((n) => n.props?.name === 'chevron').length).toBeGreaterThan(0);
    expect(darkButtons(tree)).toHaveLength(1);
  });

  // "Hide numbers" (D321 item 6): the figures go, what the person logs with stays.
  test("Hide numbers: Today names the coach's decision and the diary with no calorie figure", async () => {
    const { expectNumbersHidden } = require('../../__tests__/helpers/hiddenNumbers');
    await expectNumbersHidden({
      mount: async (hideNumbers) => {
        useAppStore.setState({ ...PRO_USER, userProfile: { ...PRO_USER.userProfile, hideNumbers } });
        applyFixture({
          db: {
            ...withPlan(),
            getAllWorkouts: async () => [completedWorkout('w1', 1)],
            getLatestCoachOutput: async () => ({ weekStart: Date.now(), adjustments: { calories: { applied: true, newKcal: 2350 } }, hasEnoughData: true }),
          },
          lib: { resolveProgrammePosition: programmePosition(null), isCompletedCoachDecision: () => true },
        });
        return (await mountHome({})).tree;
      },
      allow: /lifted|weight by/, // the last workout's gym weight, and the stepper's own step
      keeps: ["This week's coaching decision. See why."],
    });
  });
});

describe('Today, redesigned: the safety states (S15, Today rows 1 and 2)', () => {
  const WELLBEING_KEY = '@volyume_wellbeing_mode';
  const CHECKED_IN = [{ energyScore: 3, createdAt: Date.now() - 3 * 86400000, weekStart: Date.now() - 3 * 86400000 }];
  const fixture = (db = {}) => applyFixture({
    db: {
      ...withPlan(),
      getAllWorkouts: async () => [completedWorkout('w1', 1)],
      getAllWeeklyCheckinsForUser: async () => CHECKED_IN,
      getMorningWeightsLast14Days: async () => [{ weightKg: 82, loggedAt: Date.now() - 1000 }],
      getLatestCoachOutput: async () => coachOutput(),
      getLatestCheckin: async () => checkinFor(),
      ...db,
    },
    lib: { resolveProgrammePosition: programmePosition(null), isCompletedCoachDecision: realIsCompletedCoachDecision },
  });

  test('nothing withheld: the weigh-in row says it is not logged and the weekly pane counts weigh-ins', async () => {
    useAppStore.setState(PRO_USER);
    fixture();
    const { tree, errors } = await mountHome({});
    expect(errors).toEqual([]);
    const text = flattenText(tree);
    expect(text).toMatch(NOT_LOGGED);
    // LOC-869 (F-300): the "Since your check-in" pane is not drawn; its weigh-in line rides the Next check-in row.
    expect(byTestID(tree, 'evidence-panel')).toHaveLength(0);
    expect(text).not.toContain('Since your check-in');
    // The check-in row is the countdown alone (R27): the weigh-in count is stated once, in "Your week".
    expect(rowText(byTestID(tree, 'today-next-checkin')[0])).not.toMatch(/weigh-ins? this week/);
    // The week rings (CEO ruling C2): both, with the weigh-ins ring drawn.
    expect(byTestID(tree, 'today-week-sessions').length).toBeGreaterThan(0);
    expect(byTestID(tree, 'today-week-weighIns').length).toBeGreaterThan(0);
    expect(text).toMatch(/Days weighed/);
    // The coaching rows (D2): the latest review is a date, with no figure.
    expect(byTestID(tree, 'today-latest-review').length).toBeGreaterThan(0);
    expect(byTestID(tree, 'today-next-checkin').length).toBeGreaterThan(0);
    expect(nodeText(byTestID(tree, 'today-latest-review')[0])).not.toMatch(/2350/); // the row is a date, never a figure
  });

  // Row 1 (the weigh-in readiness line) and row 2 (the weekly pane) in every state Home's own derivation
  // withholds: calm mode, an open flag, a failed read, a positive screening score. Logging itself stays available.
  const STATES = [
    ['calm mode', { store: {}, storage: { [WELLBEING_KEY]: 'calm' }, db: {} }],
    ['an open ED flag', { store: {}, storage: {}, db: { getOpenEdPatternFlag: async () => true } }],
    ['a failed flag read', { store: {}, storage: {}, db: { getOpenEdPatternFlag: async () => { throw new Error('read failed'); } } }],
    ['a positive screening score', { store: { userProfile: { ...PRO_USER.userProfile, scoffScore: 2 } }, storage: {}, db: {} }],
  ];
  test.each(STATES)('%s: the weigh-in prompt line is silent and the weekly pane is neutral', async (_, { store, storage, db }) => {
    useAppStore.setState({ ...PRO_USER, ...store });
    for (const [k, v] of Object.entries(storage)) await AsyncStorage.setItem(k, v);
    fixture(db);
    const { tree, errors } = await mountHome({});
    expect(errors).toEqual([]);
    const text = flattenText(tree);
    expect(text).toContain('Morning weight'); // logging stays available
    expect(byLabel(tree, 'Log morning weight').length).toBeGreaterThan(0);
    expect(text).not.toMatch(NOT_LOGGED); // row 1: no prompt line
    // Row 2: the weekly facts. No weigh-in count anywhere, no weigh-ins ring, no weekly pane rows; the date-only
    // "Next check-in" and the date-only "Latest review" stay (CEO ruling D2), with no figure from the review.
    expect(byTestID(tree, 'today-week-weighIns')).toHaveLength(0);
    expect(text).not.toMatch(/Weigh-ins/);
    expect(byTestID(tree, 'evidence-panel')).toHaveLength(0);
    expect(byTestID(tree, 'today-next-checkin').length).toBeGreaterThan(0);
    expect(byTestID(tree, 'today-latest-review').length).toBeGreaterThan(0);
    expect(text).not.toMatch(/morning weigh-ins? this week/);
    expect(nodeText(byTestID(tree, 'today-latest-review')[0])).not.toMatch(/2350/); // a date only, no figure from the review
    expect(text).not.toMatch(/Morning weight \d/);
  });

  // Pregnant or after birth (bodyAnswers.js): Today asks for no weigh-in at all, and an answer not read yet holds too.
  // With no answer the first test above stands unchanged.
  test.each([
    ['the pregnancy answer', { pregnancyAnswer: 'pregnant' }],
    ['the after-birth answer', { pregnancyAnswer: 'postnatal' }],
    ['an answer not read yet', { bodyAnswersUnread: true }],
  ])('%s: no weigh-in row, button or prompt', async (_, answer) => {
    useAppStore.setState({ ...PRO_USER, userProfile: { ...PRO_USER.userProfile, ...answer } });
    fixture();
    const { tree, errors } = await mountHome({});
    expect(errors).toEqual([]);
    expect(byTestID(tree, 'today-weigh-in')).toHaveLength(0);
    expect(byLabel(tree, 'Log morning weight')).toHaveLength(0);
    expect(flattenText(tree)).not.toContain('Morning weight');
    expect(byTestID(tree, 'today-week-weighIns')).toHaveLength(0);
  });
});

describe('Today, redesigned: the CEO ruling on LOC-825 (A1 B2 C2 D2 E1)', () => {
  const trainingFixture = (db = {}) => applyFixture({
    db: {
      ...withPlan(),
      getAllWorkouts: async () => [completedWorkout('w1', 1)],
      getMorningWeightsLast14Days: async () => [{ weightKg: 82, loggedAt: Date.now() - 1000 }],
      getLatestCoachOutput: async () => coachOutput(),
      getLatestCheckin: async () => checkinFor(),
      ...db,
    },
    lib: { resolveProgrammePosition: programmePosition(null), isCompletedCoachDecision: realIsCompletedCoachDecision },
  });
  const foodRow = (tree) => byTestID(tree, 'today-log-food')[0];

  // LOC-869 supersedes ruling B2 (LOC-825, "no figures, opens the diary") on the CEO's
  // ruling for LOC-894 (2 Dec, item 8): the shortcut opens FOOD SEARCH and shows the
  // figure the Nutrition tab shows, or it is not a shortcut.
  const TARGETS = { targetKcal: 2400, proteinG: 180, carbsG: 250, fatG: 70 };
  test('a "Log food" row shows in every Today state (F-127: no plan, a plan, a workout in progress, an open flag) and opens food search for today, not the diary', async () => {
    const cases = [
      ['a training day', () => { useAppStore.setState(PRO_USER); trainingFixture(); }],
      ['a workout in progress', () => { useAppStore.setState({ ...PRO_USER, activeWorkout: { id: 'aw1', startedAt: Date.now() } }); trainingFixture(); }],
      ['today\'s weight already logged (the weigh-in row stays, with Edit)', () => { useAppStore.setState(PRO_USER); trainingFixture({ getMorningWeightToday: async () => ({ weightKg: 82 }) }); }],
      ['an open ED flag', () => { useAppStore.setState(PRO_USER); trainingFixture({ getOpenEdPatternFlag: async () => true }); }],
      // F-127: the log entry is in EVERY Today state, so no plan and a complete week draw it too.
      ['no plan', () => { useAppStore.setState(PRO_USER); trainingFixture({ getActivePlan: async () => null }); }],
      // A rest day: the plan has no session left to start this week, so Today shows "Week complete".
      ['a rest day (no workout left to start)', () => {
        useAppStore.setState(PRO_USER);
        applyFixture({
          db: { ...withPlan(), getAllWorkouts: async () => [completedWorkout('w1', 1)] },
          lib: { resolveProgrammePosition: async () => withExecution({
            nextSession: null, sessions: [{ routineId: 'r1', state: 'completed' }], activeWeekId: 'w1', blockId: 'b1', recoveryState: null, weekResolved: true,
          }) },
        });
      }],
    ];
    for (const [name, arrange] of cases) {
      arrange();
      const nav = makeNav();
      const { tree, errors } = await mountHome({ navigation: nav });
      expect({ name, errors }).toEqual({ name, errors: [] });
      const row = foodRow(tree);
      expect({ name, shown: !!row }).toEqual({ name, shown: true });
      // no stored target and nothing logged: a plain line, no figure (R23); an open flag withholds the line's figures (s2 / F-257).
      expect(rowText(row)).toBe(name === 'an open ED flag' ? 'Nutrition|Open your food diary|Log food' : 'Nutrition|No food logged today|Log food');
      await TestRenderer.act(async () => { row.findAll((n) => typeof n.type === 'string' && n.props.accessibilityLabel === 'Log food')[0].props.onPress(); });
      const calls = [...nav.navigate.mock.calls, ...nav.getParent().navigate.mock.calls];
      const food = calls.find((c) => c[0] === 'DiaryTab');
      expect({ name, screen: food?.[1]?.screen }).toEqual({ name, screen: 'FoodSearch' });
      expect(food[1].params.entryDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      TestRenderer.act(() => { tree.unmount(); });
      currentTree = null;
      restoreFixture();
    }
  });

  // Founder ruling 2026-12-25: calories-only tracker food has unknown protein, not none.
  test('the Nutrition row says when the tracker sent no protein', async () => {
    useAppStore.setState(PRO_USER);
    trainingFixture({ getNutritionTargets: async () => TARGETS, getRollupForDay: async () => ({ kcal_total: 1250, calories_only_ref: 'quick:sync:cronometer' }) });
    const { tree } = await mountHome({});
    expect(rowText(foodRow(tree))).toBe('Nutrition|1,150 kcal left. Protein not sent by Cronometer|Log food');
    TestRenderer.act(() => { tree.unmount(); });
    currentTree = null;
    restoreFixture();
  });

  test('the Nutrition row shows the calories remaining, the Nutrition tab\'s own figure (and withholds it under an open flag, as the Diary does: s2 / F-257)', async () => {
    for (const flag of [false, true]) {
      useAppStore.setState(PRO_USER);
      trainingFixture({ getNutritionTargets: async () => TARGETS, getRollupForDay: async () => ({ kcal_total: 1250 }), getOpenEdPatternFlag: async () => flag });
      const { tree } = await mountHome({});
      // Re-pinned 2026-12-20: usability round two (F3-12). The line names the protein still to eat as well.
      expect({ flag, row: rowText(foodRow(tree)) }).toEqual({ flag, row: flag ? 'Nutrition|Open your food diary|Log food' : 'Nutrition|1,150 kcal and 180 g protein left|Log food' });
      TestRenderer.act(() => { tree.unmount(); });
      currentTree = null;
      restoreFixture();
    }
  });

  // Owner, 25 Dec 2026: Today and Nutrition showed different figures. A tracker sync writes food while Today is on
  // screen; the Diary listens to the food lane's change feed, and so must this row, with no focus and no reload.
  test('food written while Today is on screen reaches the Nutrition row', async () => {
    useAppStore.setState(PRO_USER);
    let logged = 1250;
    trainingFixture({ getNutritionTargets: async () => TARGETS, getRollupForDay: async () => ({ kcal_total: logged }) });
    const { tree } = await mountHome({});
    expect(rowText(foodRow(tree))).toContain('1,150 kcal');
    logged = 2000;
    const { notifyDiaryChanges } = require('../../lib/food/db');
    const { todayLocalKey } = require('../../lib/dayKey');
    await TestRenderer.act(async () => {
      notifyDiaryChanges(PRO_USER.user.id, [todayLocalKey()]);
      await new Promise((r) => setTimeout(r, 300));
    });
    expect(rowText(foodRow(tree))).toContain('400 kcal');
  });

  // ux-review item 42 (founder 24 Dec 2026): the loaders run in the render the focus effect was made in, so a Wellbeing
  // check answered while Today was mounted was not seen until the app restarted. No focus or reload here.
  const saveCheck = (score) => TestRenderer.act(async () => {
    const s = useAppStore.getState();
    await s.saveLocalProfile(s.user.id, { ...s.userProfile, scoffScore: score });
  });
  const FIGURES = { getNutritionTargets: async () => TARGETS, getRollupForDay: async () => ({ kcal_total: 1250 }), getMorningWeightToday: async () => ({ weightKg: 82.4 }) };

  test('a Wellbeing check answered now withholds weight and calories on a mounted Today, and still does after it reloads', async () => {
    useAppStore.setState({ ...PRO_USER, userProfile: { ...PRO_USER.userProfile, scoffScore: 0 } });
    trainingFixture(FIGURES);
    const { tree } = await mountHome({});
    expect(rowText(foodRow(tree))).toContain('1,150 kcal');
    expect(flattenText(tree)).toContain('82.4');
    await saveCheck(3);
    expect(rowText(foodRow(tree))).toBe('Nutrition|Open your food diary|Log food');
    expect(flattenText(tree)).not.toContain('82.4');
    await TestRenderer.act(async () => { useAppStore.setState({ cloudSyncVersion: (useAppStore.getState().cloudSyncVersion || 0) + 1 }); });
    await TestRenderer.act(async () => { for (let i = 0; i < 30; i++) await Promise.resolve(); await new Promise((r) => setImmediate(r)); });
    expect(rowText(foodRow(tree))).toBe('Nutrition|Open your food diary|Log food');
    expect(flattenText(tree)).not.toContain('82.4');
  });

  test('a flag opened on this phone withholds on a mounted Today too', async () => {
    useAppStore.setState({ ...PRO_USER, userProfile: { ...PRO_USER.userProfile, scoffScore: 0 } });
    trainingFixture(FIGURES);
    const { tree } = await mountHome({});
    const { markEdFlagOpened, markEdFlagClosed } = require('../../lib/safetyRaised');
    TestRenderer.act(() => { markEdFlagOpened(PRO_USER.user.id); });
    expect(rowText(foodRow(tree))).toBe('Nutrition|Open your food diary|Log food');
    expect(flattenText(tree)).not.toContain('82.4');
    TestRenderer.act(() => { markEdFlagClosed(PRO_USER.user.id); });
  });

  test('a lowered score is no quicker than before: a Today that loaded withheld stays withheld', async () => {
    useAppStore.setState({ ...PRO_USER, userProfile: { ...PRO_USER.userProfile, scoffScore: 3 } });
    trainingFixture(FIGURES);
    const { tree } = await mountHome({});
    await saveCheck(0);
    expect(rowText(foodRow(tree))).toBe('Nutrition|Open your food diary|Log food');
    expect(flattenText(tree)).not.toContain('82.4');
  });

  test('a failed plan read draws the load notice and never "Choose your plan" (D255 rule 5)', async () => {
    useAppStore.setState(PRO_USER);
    trainingFixture({ getActivePlan: async () => { throw new Error('db'); } });
    const { tree } = await mountHome({ navigation: makeNav() });
    const text = tree.root.findAll((n) => n.type === 'Text').map((n) => [].concat(n.props.children).join('')).join('|');
    expect(text).not.toContain('Choose your plan');
    expect(text).toContain('Try again');
  });
  test('a failed food read draws the Nutrition row with no line, never "No food logged today" (D255 rule 5)', async () => {
    useAppStore.setState(PRO_USER);
    trainingFixture({ getRollupForDay: async () => { throw new Error('db'); } });
    const { tree } = await mountHome({ navigation: makeNav() });
    expect(rowText(foodRow(tree))).toBe('Nutrition|Log food');
  });

  test('past the target the row says over, and with no target it says what was logged', async () => {
    useAppStore.setState(PRO_USER);
    trainingFixture({ getNutritionTargets: async () => TARGETS, getRollupForDay: async () => ({ kcal_total: 2500 }) });
    let mounted = await mountHome({});
    expect(rowText(foodRow(mounted.tree))).toBe('Nutrition|100 kcal over|Log food');
    TestRenderer.act(() => { mounted.tree.unmount(); });
    currentTree = null;
    restoreFixture();
    trainingFixture({ getRollupForDay: async () => ({ kcal_total: 800 }) });
    mounted = await mountHome({});
    expect(rowText(foodRow(mounted.tree))).toBe('Nutrition|800 kcal logged|Log food');
  });

  test('A1: the Morning weight sheet carries the frame look: last weight in the box, one "Save weight" action', async () => {
    useAppStore.setState({ ...PRO_USER, userProfile: { ...PRO_USER.userProfile, weightKg: 82 } });
    trainingFixture();
    const { tree } = await mountHome({});
    await TestRenderer.act(async () => { byLabel(tree, 'Log morning weight')[0].props.onPress(); });
    const text = flattenText(tree);
    expect(text).toContain("Log today's weight.");
    expect(text).toContain("Last weigh-in. Change it to today's reading.");
    expect(byLabel(tree, 'Save weight').length).toBeGreaterThan(0);
    // The sheet's own "Save weight" is its one main button; Today underneath still has only Start workout.
    expect(darkButtons(tree)).toHaveLength(2);
  });

  test('A1: under an open flag the box opens empty and says so', async () => {
    useAppStore.setState(PRO_USER);
    trainingFixture({ getOpenEdPatternFlag: async () => true });
    const { tree } = await mountHome({});
    await TestRenderer.act(async () => { byLabel(tree, 'Log morning weight')[0].props.onPress(); });
    const text = flattenText(tree);
    expect(text).toContain("Enter today's weight.");
    expect(text).not.toContain('Last weigh-in');
    const field = hosts(tree, (n) => n.props?.accessibilityLabel === 'Morning weight in kg' && 'value' in n.props)[0];
    expect(field.props.value).toBe('');
  });

  test('C2: the sessions ring counts this week\'s completed sessions out of the programme week', async () => {
    useAppStore.setState(PRO_USER);
    trainingFixture({ getRoutinesForPlan: async () => [ROUTINE] });
    applyFixture({
      db: { ...withPlan(), getAllWorkouts: async () => [completedWorkout('w1', 1)] },
      lib: { resolveProgrammePosition: async () => withExecution({
        nextSession: NEXT_SESSION,
        sessions: [{ routineId: 'r1', state: 'completed' }, { routineId: 'r2', state: 'completed' }, { routineId: 'r3', state: 'outstanding' }, { routineId: 'r4', state: 'outstanding' }],
        activeWeekId: 'w1', blockId: 'b1', recoveryState: null, weekResolved: false,
      }) },
    });
    const { tree } = await mountHome({});
    const stat = byTestID(tree, 'today-week-sessions')[0];
    expect(stat.props.accessibilityLabel).toBe('2 of 4. Workouts'); // 2026-12-19 re-pin: the Today figure label is 'Workouts' so it holds one line at 360
  });

  test('D2: "Latest review" is only a COMPLETED decision (the Coach tab and the Today line agree)', async () => {
    const cases = [
      ['a baseline week (not enough data)', { out: coachOutput({ hasEnoughData: false }), checkin: checkinFor(), row: false }],
      ['an output with no check-in for its week', { out: coachOutput(), checkin: null, row: false }],
      ['a check-in for another week', { out: coachOutput(), checkin: checkinFor(REVIEW_WEEK - 7 * 86400000), row: false }],
      ['a check-in with no energy score', { out: coachOutput(), checkin: { weekStart: REVIEW_WEEK, energyScore: null }, row: false }],
      ['a completed decision', { out: coachOutput(), checkin: checkinFor(), row: true }],
    ];
    for (const [name, { out, checkin, row }] of cases) {
      useAppStore.setState(PRO_USER);
      trainingFixture({ getLatestCoachOutput: async () => out, getLatestCheckin: async () => checkin });
      const { tree, errors } = await mountHome({});
      expect({ name, errors }).toEqual({ name, errors: [] });
      expect({ name, shown: byTestID(tree, 'today-latest-review').length > 0 }).toEqual({ name, shown: row });
      if (row) {
        // Title and date only: no figure and no coach text, though the output carries a calorie change.
        expect(rowText(byTestID(tree, 'today-latest-review')[0])).toMatch(/^Latest review\|[A-Z][a-z]{2} \d{1,2} [A-Z][a-z]{2}$/);
      }
      TestRenderer.act(() => { tree.unmount(); });
      currentTree = null;
      restoreFixture();
    }
  });

  test('D2: "Latest review" is a title and a date, "Next check-in" the countdown (the check-in words), and the last workout is back (LOC-869)', async () => {
    useAppStore.setState(PRO_USER);
    trainingFixture({ getAllWeeklyCheckinsForUser: async () => [{ energyScore: 3, createdAt: Date.now() - 3 * 86400000, weekStart: Date.now() - 3 * 86400000 }] });
    const nav = makeNav();
    const { tree } = await mountHome({ navigation: nav });
    const review = rowText(byTestID(tree, 'today-latest-review')[0]);
    expect(review).toMatch(/^Latest review\|[A-Z][a-z]{2} \d{1,2} [A-Z][a-z]{2}$/);
    expect(rowText(byTestID(tree, 'today-next-checkin')[0])).toMatch(/^Next check\u2011in\|(In \d+ days|Tomorrow|Check\u2011in is open)/);
    // E1 (no Last workout row) is superseded: the approved frame draws it and the brief asks for it to be reachable.
    const last = byTestID(tree, 'today-last-workout-row')[0];
    expect(rowText(last)).toBe('Workout|Yesterday'); // 2026-12-19 re-pin: the day is folded into the row detail (no separate meta). The fixture row has no minutes or sets, so no facts line
    expect(flattenText(tree)).toMatch(/Last workout.*Yesterday/); // 2026-12-19 re-pin: the day sits in the row detail, not the heading meta
    await TestRenderer.act(async () => { last.props.onPress(); });
    expect(nav.navigate).toHaveBeenCalledWith('WorkoutSummary', expect.objectContaining({ workoutId: 'w1', readOnly: true }));
  });
});

describe('Today, redesigned: the last workout opens the same summary as Train (D218, LOC-869 review)', () => {
  // Train (PlansScreen), History and "Rate your last session" all build the summary params
  // with the shared exercise lookup. Today's door once passed null, so a dumbbell (per hand)
  // exercise was counted as a total load: a different tonnage from the same workout.
  test('the row says the summary\'s own total lifted, and its door opens the params built with the lookup', async () => {
    const { buildExerciseLookup } = require('../../lib/exercise/lookup');
    const { sessionSummaryParams } = require('../../lib/sessionReport');
    const lookup = buildExerciseLookup([
      { id: 'db-press', name: 'Dumbbell Shoulder Press', primaryMuscle: 'front_delts', exerciseType: 'weight_reps', loadSemantics: 'per_hand' },
    ]);
    const sets = [{ id: 's1', workoutId: 'w1', exerciseId: 'db-press', weight: 20, actualReps: 10, setType: 'straight', createdAt: 1, setNumber: 1 }];
    const w = { ...completedWorkout('w1', 1), durationMinutes: 50 };
    const withLookup = sessionSummaryParams(w, sets, lookup);
    const withNull = sessionSummaryParams(w, sets, null);
    expect(withLookup.tonnage).not.toBe(withNull.tonnage); // the lookup matters for this session
    useAppStore.setState(PRO_USER);
    applyFixture({
      db: {
        ...withPlan(),
        getAllWorkouts: async () => [w],
        getWorkoutSetsForWorkoutIds: async () => sets,
        getExerciseLookup: async () => lookup,
      },
      lib: {},
    });
    const nav = makeNav();
    const { tree } = await mountHome({ navigation: nav });
    const last = byTestID(tree, 'today-last-workout-row')[0];
    expect(rowText(last)).toContain(`${Math.round(withLookup.tonnage).toLocaleString('en-GB')}`);
    expect(rowText(last)).toContain('lifted');
    await TestRenderer.act(async () => { last.props.onPress(); });
    const params = nav.navigate.mock.calls.find((c) => c[0] === 'WorkoutSummary')[1];
    expect(params.tonnage).toBe(withLookup.tonnage);
    expect(params.exerciseCount).toBe(withLookup.exerciseCount);
    expect(params.readOnly).toBe(true);
  });
});

describe('Today, redesigned: a failed save (S11)', () => {
  test('a save that rejects reverts the weight and shows the error toast', async () => {
    mockToastShow.mockClear();
    useAppStore.setState(PRO_USER);
    applyFixture({
      db: { ...withPlan(), logMorningWeight: async () => { throw new Error('disk full'); } },
      lib: { resolveProgrammePosition: programmePosition(null) },
    });
    const { tree } = await mountHome({});
    await TestRenderer.act(async () => { byLabel(tree, 'Log morning weight')[0].props.onPress(); });
    const field = hosts(tree, (n) => n.props?.accessibilityLabel === 'Morning weight in kg' && 'value' in n.props)[0];
    await TestRenderer.act(async () => { field.props.onChangeText('82.5'); });
    await TestRenderer.act(async () => { byLabel(tree, 'Save weight').filter((n) => typeof n.props.onPress === 'function')[0].props.onPress(); });
    await TestRenderer.act(async () => { await new Promise((r) => setImmediate(r)); });
    expect(mockToastShow).toHaveBeenCalledWith('Could not save your weight. Please try again.', { variant: 'error' });
    expect(mockToastShow).not.toHaveBeenCalledWith('Weight saved.', expect.anything());
    expect(flattenText(tree)).toContain('Morning weight'); // the row is back, not a logged weight
  });
});

describe('Today, redesigned: the weight jump line on a saved weigh-in', () => {
  const at = (ago) => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate() - ago, 7, 5).getTime(); };
  const rows = (kg) => [...Array.from({ length: 10 }, (_, i) => ({ id: `w${i}`, weightKg: 82, loggedAt: at(10 - i) })), { id: 'now', weightKg: kg, loggedAt: at(0) }];
  async function save({ kg = 82.9, profile = {}, db = {}, calm = false } = {}) {
    mockToastShow.mockClear();
    mockToastHide.mockClear();
    require('../../lib/weightJumpFacts').forgetJumpsSaid();
    if (calm) await AsyncStorage.setItem('@volyume_wellbeing_mode', 'calm');
    useAppStore.setState({ ...PRO_USER, userProfile: { ...PRO_USER.userProfile, goal: 'mild_cut', trainingPhase: 'cut', ...profile } });
    applyFixture({
      db: { ...withPlan(), logMorningWeight: async () => 'now', getMorningWeights: async () => rows(kg), getLatestCoachOutput: async () => ({ weekStart: at(10), heldDecisions: [] }), getUserBodyProfile: async () => ({ dateOfBirth: '1990-05-01', heightCm: 178 }), ...db },
      lib: { resolveProgrammePosition: programmePosition(null) },
    });
    const { tree } = await mountHome({});
    await TestRenderer.act(async () => { byLabel(tree, 'Log morning weight')[0].props.onPress(); });
    const field = hosts(tree, (n) => n.props?.accessibilityLabel === 'Morning weight in kg' && 'value' in n.props)[0];
    await TestRenderer.act(async () => { field.props.onChangeText(String(kg)); });
    await TestRenderer.act(async () => { byLabel(tree, 'Save weight').filter((n) => typeof n.props.onPress === 'function')[0].props.onPress(); });
    for (let i = 0; i < 8; i += 1) await TestRenderer.act(async () => { await new Promise((r) => setImmediate(r)); }); // eslint-disable-line no-await-in-loop
    return mockToastShow.mock.calls.map((c) => String(c[0]).replace(/[\u00a0\u202f]/g, ' '));
  }
  test('a jump is explained in the saved message, which stays long enough to read', async () => {
    const said = await save();
    expect(said).toHaveLength(1);
    expect(said[0]).toMatch(/^Weight saved\. Up 0\.9 kg on yesterday\. /);
    expect(mockToastShow.mock.calls[0][1]).toEqual({ variant: 'success', duration: 8000, key: 'weight-jump', announce: true });
  });
  test('it goes the moment a safety state comes on', async () => {
    await save();
    mockToastHide.mockClear();
    await TestRenderer.act(async () => { useAppStore.setState({ userProfile: { ...useAppStore.getState().userProfile, scoffScore: 2 } }); });
    expect(mockToastHide).toHaveBeenCalledWith('weight-jump');
  });
  test.each([
    ['an ordinary weigh-in', { kg: 82.2 }],
    ['calmer coaching', { calm: true }],
    ['a positive Wellbeing check score', { profile: { scoffScore: 2 } }],
    ['a goal to gain weight', { profile: { goal: 'lean_gain', trainingPhase: 'lean_gain' } }],
    ['no height saved', { db: { getUserBodyProfile: async () => ({ dateOfBirth: '1990-05-01', heightCm: null }) } }],
    ['a review with rapid loss', { db: { getLatestCoachOutput: async () => ({ weekStart: at(10), heldDecisions: [], rapidWeightLossFlag: true }) } }],
    ['an open flag', { db: { getOpenEdPatternFlag: async () => ({ id: 'f' }) } }],
    ['a failed flag read', { db: { getOpenEdPatternFlag: async () => { throw new Error('x'); } } }],
    ['Today\'s own facts not loading, so its row holds the figure back', { db: { getMorningWeightsLast14Days: async () => null } }],
  ])('%s: the plain message only', async (name, over) => {
    expect(await save(over)).toEqual(['Weight saved.']);
  });
});

describe('Today, redesigned: nothing changes with the flag off', () => {
  test('the legacy render is what draws, with its secondary Options button', async () => {
    mockRedesign = false;
    useAppStore.setState(PRO_USER);
    applyFixture({ db: withPlan(), lib: { resolveProgrammePosition: programmePosition(null) } });
    const { tree, errors } = await mountHome({});
    expect(errors).toEqual([]);
    expect(byTestID(tree, 'today-redesign')).toHaveLength(0);
    expect(byTestID(tree, 'today-options')).toHaveLength(0);
    expect(byLabel(tree, 'Workout options').length).toBeGreaterThan(0);
  });
});

// Last on purpose: its first load never settles, and the screen keeps a load in flight that later mounts would wait on.
// ─── LOC-869 (piece 12): Today set back to the approved frame ───────────────
// Each test names the register row or owner-brief bullet it pins and was run
// against origin/main 1883e6c4e, where it fails (the row is the producer's
// output, not a stored example).
describe('Today, redesigned: the approved frame (LOC-869)', () => {
  const planned = (db = {}) => applyFixture({
    db: {
      ...withPlan(),
      getAllWorkouts: async () => [{ ...completedWorkout('w1', 1), routineName: 'Pull Day', durationMinutes: 52, setCount: 20 }],
      ...db,
    },
    lib: { resolveProgrammePosition: programmePosition(null) },
  });
  const DEFERRED = { ...PRO_USER, userProfile: { ...PRO_USER.userProfile, coachingDeferred: true } };

  test('owner brief: the card says "Next workout" and the programme name is not the eyebrow (programme and workout are distinct)', async () => {
    useAppStore.setState(PRO_USER);
    planned({ getActivePlan: async () => ({ id: 'p1', name: 'Mens Physique Off Season' }) });
    const { tree } = await mountHome({});
    const text = flattenText(tree);
    expect(text).toContain('Next workout');
    expect(text).not.toContain('Mens Physique Off Season');
    expect(byTestID(tree, 'today-start').length).toBeGreaterThan(0);
  });

  test('owner brief: the workout-options button has a purpose, said to a screen reader, and opens the sheet', async () => {
    useAppStore.setState(PRO_USER);
    planned();
    const { tree } = await mountHome({});
    const btn = byTestID(tree, 'today-options')[0];
    expect(btn.props.accessibilityLabel).toBe('Change workout');
    expect(btn.props.accessibilityHint).toMatch(/view the workout.*skip.*different workout/i);
  });

  test('B3: the link is spoken as "Change workout" (the word stays "Change": the long form wraps the eyebrow at font scale 2.0), and picking another day says so in a toast', async () => {
    useAppStore.setState(PRO_USER);
    planned();
    mockToastShow.mockClear();
    const { tree } = await mountHome({});
    expect(byTestID(tree, 'today-options')[0].props.accessibilityLabel).toBe('Change workout');
    const sheet = tree.root.find((n) => typeof n.type === 'function' && n.props.onSelectOverride && n.props.planAllWorkouts);
    await TestRenderer.act(async () => { sheet.props.onSelectOverride({ routine: { id: 'r2', name: 'Pull B' }, total: 2, idx: 1 }); });
    expect(mockToastShow).toHaveBeenCalledWith("Today's workout is now Pull B.", { variant: 'success' });
    expect(flattenText(tree)).toContain('Pull B');
  });

  test('owner brief: "On track" is the Coaching link in the approved place, never a chip above Start', async () => {
    useAppStore.setState(PRO_USER);
    planned({ getCurrentMesocycleWeek: async () => ({ weekIndex: 2, plannedWeeks: 6, mesocycleId: 'm1', recoveryState: null }) });
    const { tree } = await mountHome({});
    const text = flattenText(tree);
    expect(text).not.toContain('On track for this block');
    expect(text.indexOf('Coaching')).toBeGreaterThan(text.indexOf('Start workout'));
    expect(byLabel(tree, 'See how this block works')).toHaveLength(1);
    expect(byTestID(tree, 'readiness-chip')).toHaveLength(0);
  });

  test('F-092: a quick-start person (coaching deferred) has the weigh-in row, in the panel under the card', async () => {
    useAppStore.setState(DEFERRED);
    planned();
    const { tree } = await mountHome({});
    const panel = byTestID(tree, 'today-panel')[0];
    expect(nodeText(panel)).toContain('Morning weight');
    expect(byLabel(tree, 'Log morning weight').length).toBeGreaterThan(0);
    expect(flattenText(tree).indexOf('Morning weight')).toBeGreaterThan(flattenText(tree).indexOf('Start workout'));
  });

  test('F-093: once the weight is in, the row stays with its figure and an Edit that opens the entry', async () => {
    useAppStore.setState(PRO_USER);
    planned({ getMorningWeightToday: async () => ({ weightKg: 182 }), getMorningWeightsLast14Days: async () => [{ weightKg: 182, loggedAt: Date.now() - 1000 }] });
    const { tree } = await mountHome({});
    const row = byTestID(tree, 'today-weight-logged')[0];
    expect(row).toBeTruthy();
    expect(nodeText(row)).toMatch(/Morning weight\|182 kg\|Edit/);
    await TestRenderer.act(async () => { byTestID(tree, 'today-weight-edit')[0].props.onPress(); });
    expect(byLabel(tree, 'Save weight').length).toBeGreaterThan(0);
  });

  test('F-093 safety: under an open flag the logged row says it is logged and carries no figure', async () => {
    useAppStore.setState(PRO_USER);
    planned({ getMorningWeightToday: async () => ({ weightKg: 82.4 }), getOpenEdPatternFlag: async () => true });
    const { tree } = await mountHome({});
    const row = byTestID(tree, 'today-weight-logged')[0];
    expect(nodeText(row)).toBe('Morning weight|Logged today|Edit');
    expect(flattenText(tree)).not.toContain('82.4');
  });

  test('F-300: no "Since your check-in" container, and the check-in is one row in Coaching with the check-in words', async () => {
    useAppStore.setState(PRO_USER);
    applyFixture({
      db: {
        ...withPlan(),
        getAllWorkouts: async () => [completedWorkout('w1', 1)],
        getAllWeeklyCheckinsForUser: async () => [{ energyScore: 3, createdAt: Date.now() - 3 * 86400000, weekStart: Date.now() - 3 * 86400000 }],
        getMorningWeightsLast14Days: async () => [{ weightKg: 82, loggedAt: Date.now() - 1000 }],
        getLatestCoachOutput: async () => coachOutput(),
        getLatestCheckin: async () => checkinFor(),
      },
      lib: { resolveProgrammePosition: programmePosition(null), isCompletedCoachDecision: realIsCompletedCoachDecision },
    });
    const { tree } = await mountHome({});
    const text = flattenText(tree);
    expect(text).not.toContain('Since your check-in');
    expect(byTestID(tree, 'evidence-panel')).toHaveLength(0);
    expect(text).not.toMatch(/to your next check-in|Check-in is today/);
    expect(nodeText(byTestID(tree, 'today-next-checkin')[0])).toMatch(/^Next check\u2011in\|(In \d+ days|Tomorrow|Check\u2011in is open)/);
  });

  test('F-300: a withheld state (open flag) draws no block link in the Coaching head, as the approved frame', async () => {
    useAppStore.setState(PRO_USER);
    planned({ getOpenEdPatternFlag: async () => true });
    const { tree } = await mountHome({});
    expect(flattenText(tree)).not.toContain('How this block works');
    expect(flattenText(tree)).not.toContain('Training block on track');
  });

  test('F-070: a person who has not set up coaching sees no check-in countdown on Today', async () => {
    useAppStore.setState(DEFERRED);
    planned();
    const { tree } = await mountHome({});
    expect(byTestID(tree, 'today-next-checkin')).toHaveLength(0);
    expect(flattenText(tree)).not.toMatch(/check-in/i);
  });

  test('F-088: with no plan, "Set up coaching" is not said again beside the empty block', async () => {
    useAppStore.setState(DEFERRED);
    applyFixture({ db: { getActivePlan: async () => null } });
    const { tree } = await mountHome({});
    const text = flattenText(tree);
    expect(text).toContain('Choose your plan');
    expect(byTestID(tree, 'coaching-setup-card')).toHaveLength(0);
    expect(byTestID(tree, 'coaching-setup-row')).toHaveLength(0);
    expect(text).not.toMatch(/Your current plan stays in place/);
  });

  test('last workout: the approved row is there with its day and facts, and absent with no finished session', async () => {
    useAppStore.setState(PRO_USER);
    planned();
    let mounted = await mountHome({});
    expect(rowText(byTestID(mounted.tree, 'today-last-workout-row')[0])).toBe('Pull Day|Yesterday · 52 min · 20 sets'); // 2026-12-19 re-pin: the day joins the facts line
    expect(flattenText(mounted.tree)).toMatch(/Last workout.*Yesterday/); // 2026-12-19 re-pin: the day sits in the row detail, not the heading meta
    TestRenderer.act(() => { mounted.tree.unmount(); });
    currentTree = null;
    restoreFixture();
    applyFixture({ db: { ...withPlan(), getAllWorkouts: async () => [] }, lib: { resolveProgrammePosition: programmePosition(null) } });
    mounted = await mountHome({});
    expect(byTestID(mounted.tree, 'today-last-workout')).toHaveLength(0);
  });

  test('F-301: a loader that fails says so in one calm row, and Try again reloads', async () => {
    useAppStore.setState(PRO_USER);
    let calls = 0;
    planned({ getAllRoutineExerciseCounts: async () => { calls += 1; if (calls === 1) throw new Error('db gone'); return {}; } });
    const { tree } = await mountHome({});
    const row = byTestID(tree, 'today-load-error')[0];
    expect(row).toBeTruthy();
    expect(nodeText(row)).toBe('Some of Today did not load.|Try again');
    await TestRenderer.act(async () => {
      row.props.onPress();
      for (let i = 0; i < 25; i++) await Promise.resolve();
      await new Promise((r) => setImmediate(r));
    });
    expect(calls).toBeGreaterThan(1);
    expect(byTestID(tree, 'today-load-error')).toHaveLength(0);
  });

  test('F-301: a clean load draws no error row', async () => {
    useAppStore.setState(PRO_USER);
    planned();
    const { tree } = await mountHome({});
    expect(byTestID(tree, 'today-load-error')).toHaveLength(0);
  });

  test('owner brief: the page edge is the Page token, the same number the other screens use', async () => {
    useAppStore.setState(PRO_USER);
    planned();
    const { tree } = await mountHome({});
    const scroll = tree.root.findAll((n) => n.props?.contentContainerStyle && n.props?.keyboardShouldPersistTaps === 'handled')[0];
    expect(mergeStyle(scroll.props.contentContainerStyle).paddingHorizontal).toBe(dt.space.pageSide(412));
    const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'HomeScreen.js'), 'utf8');
    // LOC-975 (D12): the page edge has one producer; Today reads it through the theme like every other screen.
    expect(src).toMatch(/paddingHorizontal: t\.screenPadding/);
    expect(src).not.toMatch(/usePageSide|space\.pageSide\(/);
  });
});

describe('Today, redesigned: the first load pending (S11)', () => {
  test('while the first load is pending the skeleton stands in and no main card is drawn', async () => {
    useAppStore.setState(PRO_USER);
    applyFixture({
      db: { getActivePlan: () => new Promise(() => {}) }, // never settles: the first load stays pending
      lib: { resolveProgrammePosition: programmePosition(null) },
    });
    const { tree } = await mountHome({});
    expect(hosts(tree, (n) => n.props?.accessibilityLabel === 'Loading').length).toBeGreaterThan(0);
    const text = flattenText(tree);
    expect(text).not.toContain('Start workout');
    expect(text).not.toContain('No active plan yet');
    expect(darkButtons(tree)).toHaveLength(0);
  });
});
