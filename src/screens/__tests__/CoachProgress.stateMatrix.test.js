// lead ruling 2026-12-23: text a person reads says "workout", not "session"; the wording pins below follow.
/**
 * D231 (app layout rework, batch 4) RE-POINTING: the Progress tab is gone and
 * AnalyticsScreen.js is retired. This suite now mounts components/coach/
 * CoachProgress.js, the component the Coach screen draws for "Your progress" and
 * "Looking back" (the same code, moved unchanged), with the same fixtures and the
 * same expectations. Pull-to-refresh is not part of Coach (the rows re-read on
 * every focus), so the two failed-load cases drive their second load by a focus
 * instead; the recap banner is now the Recaps row's own line, pinned at the end
 * together with the safety rules of the rows and the Body-row scroll target.
 *
 * (Original header follows.)
 *
 * AnalyticsScreen (Progress landing) — Campaign 23 Phase 2, Stage 3: the
 * state-matrix suite (PROGRESS-UX-SPEC.md §23, states A-P; §22 region
 * contract; §29 preservation contract; §31 test plan "state-matrix mounted
 * suite (A-P states, screen-mount conventions, as C22's stateMatrix suite)").
 *
 * MOCK SCAFFOLD: copied from src/screens/__tests__/
 * HomeScreen.stateMatrix.test.js, itself copied from src/__tests__/
 * screen-mount.test.js (the proven-working set for mounting a screen via
 * react-test-renderer; AnalyticsScreen is in that file's SCREENS_TO_SWEEP
 * and mounts there today). The one deliberate deviation from screen-mount.
 * test.js's OWN top-level mock is `useFocusEffect` actually running its
 * effect (HomeScreen's own convention) instead of screen-mount.test.js's
 * no-op `jest.fn()` — a state-matrix suite needs useProgressData/
 * useWeightTrend/useVisualPillar's loaders to genuinely run so per-state DB
 * fixtures reach the render.
 *
 * SECOND, NARROWER DEVIATION FROM HomeScreen's OWN COPY (reasoned, not
 * cosmetic): HomeScreen's mock runs the focus effect with
 * `useEffect(() => cb(), [])` — empty deps, so it fires exactly once, using
 * whichever `cb` closure existed at first render. That is safe for
 * HomeScreen because every one of its loaders' useFocusEffect callbacks
 * only ever depends on `user?.id`, which is fixed before mount. It is NOT
 * safe here: useVisualPillar's `load` depends on `suppressed`
 * (usePhotoSuppression's own fail-CLOSED contract starts `true` and only
 * resolves to `false` asynchronously, after mount), so a `[]`-deps mount
 * would call `load()` exactly once while still suppressed and never again
 * — under-testing the Visual pillar's real data path for every state. The
 * actual `@react-navigation/core` useFocusEffect
 * (node_modules/@react-navigation/core/src/useFocusEffect.tsx) depends on
 * `[effect, navigation]` and DOES re-invoke the callback whenever its
 * identity changes while focused — this file's mock is corrected to
 * `useEffect(() => cb(), [cb])` to match that real dependency array. Every
 * loader in this screen's tree memoises its focus-effect callback with
 * `useCallback` keyed on stable identifiers (`user?.id`, or `[userId, tier,
 * suppressed]` for useVisualPillar), so this fix only adds the extra
 * re-fire useVisualPillar genuinely needs; it changes no other hook's
 * observed call count.
 *
 * FIXTURE STRATEGY. `lib/database`'s real functions run against the
 * project's in-memory SQLite stub (__mocks__/expo-sqlite.js: every
 * getAllAsync/getFirstAsync call returns []/null regardless of the SQL
 * text), so a state that wants NO data needs no override at all — the real
 * production loaders naturally settle into their honest empty-state
 * outputs, wrapped in each loader's own try/catch exactly as it behaves on
 * a real device with no history. States that need populated evidence
 * monkey-patch the specific `database.<fn>` export the relevant hook calls
 * (the same live-binding pattern HomeScreen.stateMatrix.test.js documents:
 * Babel's CJS interop reads the module object at call time, so replacing
 * the exported reference reaches every caller, hook included). The Visual
 * pillar's scan data is injected the same way, one level up its producer
 * chain: `progressScanStore.getProgressScanCoachSummary` is monkey-patched
 * directly (not the raw DB rows underneath it), so `resolveProgressScanCoachNote
 * -> buildProgressScanCoachEvidence -> buildScanEvidencePacket` and finally
 * `pillars.buildVisualPillarCopy` all run for REAL on the injected scan
 * summary — only the raw-row producer at the very bottom of the chain is
 * substituted, matching useVisualPillar.js's own module header ("no new
 * scan derivation").
 *
 * WHAT EACH STATE ASSERTS (per §22/§23): the Answer Block renders with the
 * correct pillar rows and REAL copy (computed from the same fixture through
 * the actual pillars.js/deriveWeightTrend/buildVisualPillarCopy code paths,
 * never hand-invented strings unconnected to what the code would produce);
 * regions present/absent per §22's stated conditions; no retired idiom
 * renders (no "For you", no insight row, no SparkCard-shaped Sessions/New
 * PRs spark, no landing Training-load hero, no lifetime totals panel, no
 * second share CTA); the single-Moment rule (recap-only since the founder
 * device order of 2026-08-17 retired the tonnage-milestone Moment).
 * The third pillar's user-facing label is "Progress photos" (same order —
 * "Visual" was internal vocabulary); internal hook/module names keep the
 * visual-pillar terminology.
 *
 * D231 (app layout rework, batch 2): the plan-week card, the volume strip under
 * it, Recent sessions and the Volume heatmap / Full history rows left this
 * screen for Train. Their mounted tests moved with them to
 * PlansScreen.d231Train.test.js (same fixtures, same expectations); what remains
 * here asserts they are gone, and everything else on the screen is unchanged.
 *
 * STATES COVERED AT THE PURE-MODULE LEVEL, WITH REASONS (never silently
 * skipped, per the build brief):
 *  - J (recent programme adjustment): AnalyticsScreen has NO code path that
 *    reads a coach decision/adjustment for landing display at all (the only
 *    coach-output read left anywhere in this screen's tree is
 *    useWeightTrend's OWN stepTrendLine, which bodyPillarCopy never
 *    surfaces) — there is no "recent adjustment" branch to mount two
 *    different ways. Covered by the source guard in this file's own
 *    "state J" describe block (grep-proof of the absence) rather than a
 *    second full mount, since mounting a screen with and without a coach
 *    decision fixture would produce byte-identical renders by construction.
 *  - RE-ANCHORED D214 addendum 9 (plain-English census, founder order
 *    2026-10-02: "The app needs to be in plain British English that is
 *    understandable and makes sense to humans"): every Training and Progress
 *    photos label below moved to the common words ("Starting point", "a new
 *    personal best", "exercises done more than once", "No weighted exercises",
 *    "A change across your last 4 sets of photos (moderate confidence)."),
 *    the strip's middle tone to "Inside the range", and the no-plan count to
 *    "so far this week". Counts, thresholds and withholds are unchanged.
 *  - L (new user): shares F's exact render path (the zero-data EmptyState +
 *    immature pillar lines) — the one dimension the brief calls out
 *    (§23: "F's shape with welcome-free copy") is the EmptyState's
 *    TIER-SPECIFIC body copy, which already varies (pro vs free) inside
 *    the SAME conditional F exercises. L is therefore mounted as F's own
 *    free-tier variant (see "state F/L" describe block) rather than a
 *    separate state, and its material claim — no marketing/welcome voice
 *    on this evidence page — is pinned by asserting the exact same
 *    factual copy free-tier F already renders, with no extra "Welcome"
 *    string anywhere in the tree.
 */

// ─── Mock scaffold (verbatim from HomeScreen.stateMatrix.test.js) ─────────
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

jest.mock('../../components/Toast', () => {
  const React = require('react');
  return {
    useToast: () => ({ show: mockToastShow, hide: jest.fn() }),
    ToastProvider: ({ children }) => children,
    default: props => React.createElement('Toast', props),
  };
});
const mockToastShow = jest.fn();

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

async function mountAnalytics(props = {}) {
  const errors = [];
  const origErr = console.error;
  console.error = (msg) => {
    const text = typeof msg === 'string' ? msg : String(msg);
    if (/wrap.*act|environment has been torn down|Cannot log after tests|Each child in a list|Function components cannot be given refs|forwardRef|inside StrictMode|react-test-renderer is deprecated/i.test(text)) return;
    errors.push(text);
  };
  const CoachProgress = require('../../components/coach/CoachProgress').default;
  let tree = null;
  try {
    await TestRenderer.act(async () => {
      tree = TestRenderer.create(
        React.createElement(CoachProgress, { navigation: makeNav(), ...props }),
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

// ─── Tree helpers ───────────────────────────────────────────────────────────

function flattenText(tree) {
  const out = [];
  (function visit(node) {
    if (node == null) return;
    // D231: CoachProgress renders two sections as a fragment, so the JSON root is a list.
    if (Array.isArray(node)) { node.forEach(visit); return; }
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

function pillarRow(tree, label) {
  return findByLabel(tree, new RegExp(`^${label}\\.`));
}

// ─── Fixture builders ───────────────────────────────────────────────────────

const { addLocalCalendarDays } = require('../../lib/dayKey');

const NOW = Date.now();

// n UK calendar days back, same local time of day. A fixed n * 24h step is not
// a calendar day across a clock change (60 days back from mid-December crosses
// the October change) and slips a day near midnight UTC (LOC-1290).
function daysAgo(n, hourOffset = 0) { return addLocalCalendarDays(NOW, -n).getTime() + hourOffset * 3600000; }

function workout(id, { daysAgoN = 1, durationMinutes = 45, sessionDifficulty = null, isCompleted = true } = {}) {
  const at = daysAgo(daysAgoN);
  return {
    id, userId: 'u1', name: `Workout ${id}`, startedAt: at, endedAt: at + durationMinutes * 60000,
    isCompleted, durationMinutes, sessionDifficulty,
  };
}

function completedSet({ id, workoutId, exerciseId, weight = 100, reps = 5, setType = 'straight', daysAgoN = 1, hourOffset = 0 }) {
  return {
    id, workoutId, exerciseId, weight, actualReps: reps, setType,
    createdAt: daysAgo(daysAgoN, hourOffset),
  };
}

function exercise(id, { name, primaryMuscle = 'chest', type = 'weight_reps', equipment = 'Barbell' } = {}) {
  return { id, name, primaryMuscle, type, exerciseType: type, equipment };
}

// A 20-entry morning-weight history (daily, last 20 days), so
// deriveWeightTrend lands in state 3 (n>=14, <42): "full interpretation"
// (showRate: true). `startKg`/`endKg` control the direction the fixture
// tests distinguish (B: flat -> weeklyChange ~0; C: clearly moving).
function morningWeights(startKg, endKg) {
  const out = [];
  for (let i = 19; i >= 0; i--) {
    const frac = (19 - i) / 19;
    out.push({ weightKg: startKg + (endKg - startKg) * frac, loggedAt: daysAgo(i) });
  }
  return out;
}

function scanSummary({
  confidence = 'moderate', comparisonStatus = 'comparable', trendDirection = 'down',
  comparableCount = 4, capturedAt = daysAgo(2), trendMagnitudePctPoints = null,
} = {}) {
  return {
    source: 'photo_scan',
    capturedAt,
    confidence,
    leannessBand: 'lean',
    leannessBandLabel: 'Lean',
    progressSignal: null,
    trendDirection,
    trendMagnitudePctPoints,
    comparisonStatus,
    comparableCount,
    limitations: [],
  };
}

// ─── DB / lib fixture harness (HomeScreen.stateMatrix.test.js convention:
// monkey-patch the real module's exported functions, restore in afterEach)
// ─────────────────────────────────────────────────────────────────────────

const database = require('../../lib/database');
const progressScanStore = require('../../lib/progressScanStore');
const { buildExerciseLookup } = require('../../lib/exercise/lookup');

let dbOriginals = null;
let scanOriginal = null;

function applyFixture({ db = {}, scan = undefined } = {}) {
  dbOriginals = {};
  for (const key of Object.keys(db)) {
    dbOriginals[key] = database[key];
    database[key] = db[key];
  }
  // D218 (founder order 2026-10-03; audit F-3): useProgressData reads the
  // UNFILTERED exercise lookup (database.getExerciseLookup) instead of the
  // filtered getAllExercises, so each state's own `getAllExercises` fixture
  // stays the contract by bridging the lookup to it (the same bridge the
  // jest.mock'd screen suites carry).
  if (db.getAllExercises && !db.getExerciseLookup) {
    dbOriginals.getExerciseLookup = database.getExerciseLookup;
    database.getExerciseLookup = async () => buildExerciseLookup(await database.getAllExercises());
  }
  if (scan !== undefined) {
    scanOriginal = progressScanStore.getProgressScanCoachSummary;
    progressScanStore.getProgressScanCoachSummary = jest.fn(() => Promise.resolve(scan));
  }
}

function restoreFixture() {
  if (dbOriginals) { for (const k of Object.keys(dbOriginals)) database[k] = dbOriginals[k]; dbOriginals = null; }
  if (scanOriginal) { progressScanStore.getProgressScanCoachSummary = scanOriginal; scanOriginal = null; }
}

afterEach(async () => {
  restoreFixture();
  await AsyncStorage.clear();
});

const PRO_USER = {
  user: { id: 'u1', email: 't@e.com', isLocal: false },
  session: { user: { id: 'u1' } },
  tier: 'pro',
  firstRunComplete: true,
  userProfile: { firstName: 'Alex' },
  units: 'metric',
  bodyWeightUnits: 'kg',
};
const FREE_USER = { ...PRO_USER, tier: 'free' };

// A shared "rich" exercise map (three weight_reps lifts) reused by every
// state that needs Training pillar evidence.
const EXERCISES = () => Promise.resolve([
  exercise('e1', { name: 'Bench press', primaryMuscle: 'chest' }),
  exercise('e2', { name: 'Back squat', primaryMuscle: 'quads' }),
  exercise('e3', { name: 'Deadlift', primaryMuscle: 'hamstrings' }),
  exercise('e4', { name: 'Overhead press', primaryMuscle: 'front_delts' }),
]);

// Training pillar improving across three lifts within the trailing month,
// with the most recent best dated TODAY (daysAgoN: 0) so it is guaranteed to
// fall inside the CURRENT Monday-anchored week regardless of which weekday
// the suite runs on (localWeekStartMs(now) <= today by definition) -- R4's
// volume strip and R3's "this week" line are simultaneously exercised
// without depending on the day of the week the CI runs.
function improvingTrainingSets() {
  return Promise.resolve([
    // e1: baseline 25 days ago, improved today (most recent named best)
    completedSet({ id: 's1', workoutId: 'w1', exerciseId: 'e1', weight: 80, reps: 5, daysAgoN: 25 }),
    completedSet({ id: 's2', workoutId: 'w3', exerciseId: 'e1', weight: 85, reps: 5, daysAgoN: 0 }),
    // e2: baseline 20 days ago, improved 10 days ago
    completedSet({ id: 's3', workoutId: 'w2', exerciseId: 'e2', weight: 100, reps: 5, daysAgoN: 20 }),
    completedSet({ id: 's4', workoutId: 'w2', exerciseId: 'e2', weight: 110, reps: 5, daysAgoN: 10 }),
    // e3: trained, no improvement this window (holds the baseline)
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

// ─── State A — established Pro, all progressing, photos current ──────────
describe('State matrix — A: established Pro, all progressing, photos current', () => {
  test('all three pillars render positive real evidence; R3/R4/R6 all present; no retired idiom', async () => {
    useAppStore.setState(PRO_USER);
    applyFixture({
      db: {
        getAllWorkouts: threeWorkouts,
        getCompletedWorkoutSets: improvingTrainingSets,
        getAllExercises: EXERCISES,
        getMorningWeights: () => Promise.resolve(morningWeights(85, 80)), // clearly moving
      },
      scan: scanSummary({ trendDirection: 'down', confidence: 'moderate', comparableCount: 4 }),
    });
    const { tree, errors } = await mountAnalytics({});
    expect(errors).toEqual([]);

    // Training pillar: real computeTrainingPillarSummary output — 2 of 3
    // exercises improved in the last 30 days. (S6-4, progress-tab audit
    // 2026-09-24: re-pinned from "this month" -- the summary is a rolling
    // 30-day window, D200-3.) RE-ANCHORED under D214 lane 3: "exercises", never
    // "lifts" as shorthand (PR-8), and the evidence is the new best on the
    // person's HEAVIEST exercise in the window falling back to the most recent:
    // here the heaviest exercise (the deadlift, 140 kg x 3) has no new best, so
    // the fallback names the most recent new best, e1 @ 85 kg x 5.
    const training = pillarRow(tree, 'Training');
    expect(training.length).toBe(1);
    expect(training[0].props.accessibilityLabel).toBe('Training. Strength up on 2 of 3 exercises done more than once in the last 30 days. Bench press 85 kg for 5 reps, a new personal best.');

    // Body pillar: state 3 (20 entries), the real !hasComparison branch.
    const body = pillarRow(tree, 'Body');
    expect(body.length).toBe(1);
    // RE-ANCHORED D214 addendum 4 (BM-15): the headline is the two-week direction
    // with its window ("Trending down over the last 2 weeks."), no longer the
    // fallback "Your weight trend is updated."; it already ends in a full stop,
    // so the spoken label joins it with ONE (never "weeks.. 80.7 kg").
    expect(body[0].props.accessibilityLabel).toMatch(/^Body\. Trending down over the last 2 weeks\. \S/);
    expect(body[0].props.accessibilityLabel).not.toContain('..');
    expect(body[0].props.accessibilityLabel).toMatch(/kg/);

    // Visual pillar: eligible, real buildVisualPillarCopy string.
    const visual = pillarRow(tree, 'Progress photos');
    expect(visual.length).toBe(1);
    expect(visual[0].props.accessibilityLabel).toBe('Progress photos. Visible change. A change across your last 4 sets of photos (moderate confidence).');

    // D231 (batch 2): Recent sessions, the plan-week card, the volume strip and
    // the Full history door are on Train now; this screen draws none of them.
    expect(flattenText(tree)).not.toContain('Recent workouts');
    expect(flattenText(tree)).not.toContain('Recent sessions');
    expect(flattenText(tree)).not.toMatch(/sessions?\s+so far this week/);
    expect(findByLabel(tree, /^\d+ workouts? so far this week\./).length).toBe(0);
    expect(flattenText(tree)).not.toContain('This week so far');
    expect(flattenText(tree)).not.toContain("This week's volume");
    expect(flattenText(tree)).not.toContain('Full history');
    expect(flattenText(tree)).not.toContain('Volume heatmap');
    // R6 utilities. Body Metrics and Lifts were removed from this list as
    // duplicates of the Answer Block's pillar rows above (Body ->
    // BodyMetrics, Training -> LiftProgress), so Consistency now stands in
    // for "the doors list renders" (D214 lane 3: NavRows in one NavGroup).
    expect(flattenText(tree)).toContain('Consistency');
    // The Partners tile was REMOVED from this grid with no replacement
    // (social-discovery blueprint section 1, entry point 4: "Community is
    // not a stat").
    expect(flattenText(tree)).not.toContain('Partners');

    // Retired idioms never render on the landing.
    expect(flattenText(tree)).not.toMatch(/For you/i);
    expect(flattenText(tree)).not.toContain('New PRs');
    expect(flattenText(tree)).not.toContain('Training load');
    expect(flattenText(tree)).not.toContain('Lifetime total');
    // Founder device order 2026-08-17: the tonnage-milestone Moment (and
    // with it the landing's only share CTA) is retired — zero share CTAs.
    expect(findByLabel(tree, 'Create share image').length).toBe(0);
  });
});

// ─── State B — training up, weight stalled ────────────────────────────────
describe('State matrix — B: training up, weight stalled', () => {
  test('Training pillar positive; Body pillar states a near-zero rate, no instruction', async () => {
    useAppStore.setState(PRO_USER);
    applyFixture({
      db: {
        getAllWorkouts: threeWorkouts,
        getCompletedWorkoutSets: improvingTrainingSets,
        getAllExercises: EXERCISES,
        getMorningWeights: () => Promise.resolve(morningWeights(82, 82)), // flat
      },
      scan: null,
    });
    const { tree, errors } = await mountAnalytics({});
    expect(errors).toEqual([]);
    const training = pillarRow(tree, 'Training');
    // S6-4 (progress-tab audit 2026-09-24): re-pinned from "this month" --
    // computeTrainingPillarSummary is a rolling 30-day window (D200-3).
    // RE-ANCHORED under D214 lane 3: "exercises", never "lifts" (PR-8).
    expect(training[0].props.accessibilityLabel).toMatch(/^Training\. Strength up on \d of \d exercises done more than once in the last 30 days/);
    const body = pillarRow(tree, 'Body');
    // RE-ANCHORED D214 addendum 4 (BM-15): the flat 82-to-82 fixture reads the
    // two-week direction "Holding steady over the last 2 weeks." (no longer "Your
    // weight trend is updated."), joined with ONE full stop.
    expect(body[0].props.accessibilityLabel).toMatch(/^Body\. Holding steady over the last 2 weeks\. \S/);
    expect(body[0].props.accessibilityLabel).not.toContain('..');
    // No instruction/imperative anywhere in the Body pillar's copy.
    expect(body[0].props.accessibilityLabel).not.toMatch(/add|reduce|increase|decrease|deload/i);
  });
});

// ─── State C — weight moving, training stalled ────────────────────────────
describe('State matrix — C: weight moving, training stalled', () => {
  test('Training pillar states the baseline (one exercise, first day only: PR-3); Body pillar shows a real moving rate', async () => {
    useAppStore.setState(PRO_USER);
    applyFixture({
      db: {
        getAllWorkouts: () => Promise.resolve([workout('w1', { daysAgoN: 3 })]),
        // Only ever-baseline exposures inside the window: trained, never improved.
        getCompletedWorkoutSets: () => Promise.resolve([
          completedSet({ id: 's1', workoutId: 'w1', exerciseId: 'e1', weight: 80, reps: 5, daysAgoN: 3 }),
        ]),
        getAllExercises: EXERCISES,
        getMorningWeights: () => Promise.resolve(morningWeights(85, 78)),
      },
      scan: null,
    });
    const { tree, errors } = await mountAnalytics({});
    expect(errors).toEqual([]);
    const training = pillarRow(tree, 'Training');
    // S6-4 (progress-tab audit 2026-09-24): re-pinned from "this month" --
    // computeTrainingPillarSummary is a rolling 30-day window (D200-3).
    // RE-ANCHORED under D214 lane 3 (PR-3): this fixture is ONE exercise on its
    // FIRST day only ("Only ever-baseline exposures inside the window"), so there
    // is nothing to compare: it used to read "No new bests ..., holding steady"
    // with no second point behind it, and now reads the baseline sentence. The
    // old evidence "Keep training to build your training history." was an
    // instruction (D204) and is gone with the rung.
    expect(training[0].props.accessibilityLabel).toBe('Training. Starting point set on 1 exercise. Strength changes show once an exercise has been trained on two different days.');
    const body = pillarRow(tree, 'Body');
    expect(body[0].props.accessibilityLabel).toMatch(/kg a week/); // census P10
  });
});

// ─── State D — both progressing (as A, without photo recency) ────────────
describe('State matrix — D: both training and weight progressing; Visual pillar not yet eligible (no fresh comparison)', () => {
  test('Training + Body pillars both positive; Visual pillar shows the honest immature state, not a "new" claim', async () => {
    useAppStore.setState(PRO_USER);
    applyFixture({
      db: {
        getAllWorkouts: threeWorkouts,
        getCompletedWorkoutSets: improvingTrainingSets,
        getAllExercises: EXERCISES,
        getMorningWeights: () => Promise.resolve(morningWeights(85, 80)),
      },
      // A real scan exists (distinguishing D from G's "no photo history"),
      // but with fewer than 3 comparable points -- baseline/thin-window,
      // never eligible for a comparison claim (mirrors pillars.test.js's own
      // "not yet eligible" case, exercised here through the full producer
      // chain instead of calling buildVisualPillarCopy directly).
      scan: scanSummary({ comparisonStatus: 'comparable', comparableCount: 1, confidence: 'moderate' }),
    });
    const { tree, errors } = await mountAnalytics({});
    expect(errors).toEqual([]);
    const training = pillarRow(tree, 'Training');
    // S6-4 (progress-tab audit 2026-09-24): re-pinned from "this month" --
    // computeTrainingPillarSummary is a rolling 30-day window (D200-3).
    // RE-ANCHORED under D214 lane 3: "exercises", never "lifts" (PR-8).
    expect(training[0].props.accessibilityLabel).toMatch(/^Training\. Strength up on \d of \d exercises done more than once in the last 30 days/);
    const body = pillarRow(tree, 'Body');
    // RE-ANCHORED D214 addendum 4 (BM-15): the headline is the two-week direction
    // with its window ("Trending down over the last 2 weeks."), no longer the
    // fallback "Your weight trend is updated."; it already ends in a full stop,
    // so the spoken label joins it with ONE (never "weeks.. 80.7 kg").
    expect(body[0].props.accessibilityLabel).toMatch(/^Body\. Trending down over the last 2 weeks\. \S/);
    expect(body[0].props.accessibilityLabel).not.toContain('..');
    const visual = pillarRow(tree, 'Progress photos');
    expect(visual[0].props.accessibilityLabel).toBe('Progress photos. Building your photo comparison. 2 more sets of matching photos until your first comparison.');
    expect(visual[0].props.accessibilityLabel).not.toMatch(/visible change/i);
  });
});

// ─── State E — neither clearly progressing ────────────────────────────────
describe('State matrix — E: neither training nor weight moving clearly', () => {
  test('both pillars state neutral evidence honestly; no manufactured positivity, no advice', async () => {
    useAppStore.setState(PRO_USER);
    applyFixture({
      db: {
        getAllWorkouts: () => Promise.resolve([workout('w1', { daysAgoN: 2 })]),
        getCompletedWorkoutSets: () => Promise.resolve([
          completedSet({ id: 's1', workoutId: 'w1', exerciseId: 'e1', weight: 80, reps: 5, daysAgoN: 2 }),
        ]),
        getAllExercises: EXERCISES,
        // Fewer than 7 entries, all within the trailing 14 days (the most
        // RECENT 4 of the 20-entry helper, not the oldest) -> deriveWeightTrend
        // state 1, the honest "too little data to interpret" line (neutral,
        // not negative).
        getMorningWeights: () => Promise.resolve(morningWeights(80, 80).slice(-4)),
      },
      scan: null,
    });
    const { tree, errors } = await mountAnalytics({});
    expect(errors).toEqual([]);
    const training = pillarRow(tree, 'Training');
    // S6-4 (progress-tab audit 2026-09-24): re-pinned from "this month" --
    // computeTrainingPillarSummary is a rolling 30-day window (D200-3).
    // RE-ANCHORED under D214 lane 3 (PR-3): one exercise on its first day is a
    // baseline, not "holding steady"; no instruction (D204).
    expect(training[0].props.accessibilityLabel).toBe('Training. Starting point set on 1 exercise. Strength changes show once an exercise has been trained on two different days.');
    const body = pillarRow(tree, 'Body');
    // RE-ANCHORED D214 addendum 6 (lane 3 review N11): the row's headline is a
    // fragment like the other rows', so the derivation's full stop is dropped.
    expect(body[0].props.accessibilityLabel).toMatch(/Not enough weigh-ins yet to show which way your weight is going: \d of 7/);
    expect(flattenText(tree)).not.toMatch(/add (a |two )?(sets?|weight)/i);
  });
});

// ─── State F/L — insufficient data (Pro) / new user (Free) ───────────────
describe('State matrix — F/L: zero-data (lead ruling: immature pillar lines AND the page EmptyState coexist)', () => {
  test('F (Pro, zero data): Answer Block immature lines render TOGETHER WITH the page EmptyState', async () => {
    useAppStore.setState(PRO_USER);
    // No overrides at all: the real, unmodified production loaders run
    // against the empty in-memory SQLite stub and settle honestly.
    const { tree, errors } = await mountAnalytics({});
    expect(errors).toEqual([]);
    const training = pillarRow(tree, 'Training');
    // RE-ANCHORED 2026-09-26 (founder order: plain English, docs/rules/plain-english.md)
    expect(training[0].props.accessibilityLabel).toBe('Training. No workouts logged yet. Your training history starts with your first workout.');
    const body = pillarRow(tree, 'Body');
    expect(body[0].props.accessibilityLabel).toContain('No weigh-ins logged yet');
    const visual = pillarRow(tree, 'Progress photos');
    expect(visual[0].props.accessibilityLabel).toBe('Progress photos. No photos yet. Your photo comparison starts with your first set of progress photos.');
    // D231 lead review (supersedes the §23 state F "both render" ruling): on
    // Coach the Training row alone says there are no sessions yet.
    expect(flattenText(tree)).not.toContain('No training trends yet');
    expect(flattenText(tree)).not.toContain('Training charts appear here');
  });

  // FOUNDER DECISION (fully free, no tier split): the Free-tier EmptyState
  // copy fork is retired -- every account reads the same sentence (state F's
  // copy) now, whatever the store's `tier` field says.
  test('L (zero data / new user): same factual shape and copy as state F, no marketing/welcome voice', async () => {
    useAppStore.setState(FREE_USER);
    const { tree, errors } = await mountAnalytics({});
    expect(errors).toEqual([]);
    const training = pillarRow(tree, 'Training');
    // RE-ANCHORED 2026-09-26 (founder order: plain English, docs/rules/plain-english.md)
    expect(training[0].props.accessibilityLabel).toBe('Training. No workouts logged yet. Your training history starts with your first workout.');
    // D231 lead review: the page empty state left Coach; the row says it.
    expect(flattenText(tree)).not.toContain('Training charts appear here');
    expect(flattenText(tree)).not.toMatch(/welcome/i);
    expect(flattenText(tree)).not.toMatch(/get started/i);
  });
});

// ─── State G — no photo history ───────────────────────────────────────────
describe('State matrix — G: Pro, training/body evidence present, no photo history', () => {
  test('Visual pillar shows the honest empty state + one action, not "Part of Pro"', async () => {
    useAppStore.setState(PRO_USER);
    applyFixture({
      db: {
        getAllWorkouts: threeWorkouts,
        getCompletedWorkoutSets: improvingTrainingSets,
        getAllExercises: EXERCISES,
        getMorningWeights: () => Promise.resolve(morningWeights(85, 80)),
      },
      scan: null, // getProgressScanCoachSummary resolves null -> hasScan false
    });
    const { tree, errors } = await mountAnalytics({});
    expect(errors).toEqual([]);
    const visual = pillarRow(tree, 'Progress photos');
    expect(visual.length).toBe(1);
    expect(visual[0].props.accessibilityLabel).toBe('Progress photos. No photos yet. Your photo comparison starts with your first set of progress photos.');
    expect(visual[0].props.accessibilityLabel).not.toMatch(/Part of Pro/);
  });
});

// ─── State H — new scan / visible change available ────────────────────────
describe('State matrix — H: Visual pillar leads with a new comparison status', () => {
  test('eligible scan renders the real "Visible change" copy from the shared producer chain', async () => {
    useAppStore.setState(PRO_USER);
    applyFixture({
      db: {
        getAllWorkouts: () => Promise.resolve([]),
        getCompletedWorkoutSets: () => Promise.resolve([]),
        getAllExercises: EXERCISES,
      },
      scan: scanSummary({ trendDirection: 'up', confidence: 'high', comparableCount: 5 }),
    });
    const { tree, errors } = await mountAnalytics({});
    expect(errors).toEqual([]);
    const visual = pillarRow(tree, 'Progress photos');
    expect(visual[0].props.accessibilityLabel).toBe('Progress photos. Visible change. A change across your last 5 sets of photos (high confidence).');
  });
});

// ─── State I — recovery week (structural): NO deload/recovery advisory ────
describe('State matrix — I: recovery week active (isDeload true)', () => {
  // RE-POINTED (D231, batch 2): the strip that named the planned recovery week
  // ("Recovery week: sets are planned lower this week", no under count) is on
  // Train now, and its mounted test moved there. What this screen still pins:
  // it never renders a deload advisory or tells the athlete to train lighter
  // (D204), and it draws no strip.
  test('never a deload advisory or an instruction; no strip on this screen', async () => {
    useAppStore.setState(PRO_USER);
    applyFixture({
      db: {
        getAllWorkouts: threeWorkouts,
        getCompletedWorkoutSets: improvingTrainingSets,
        getAllExercises: EXERCISES,
        getCurrentMesocycleWeek: () => Promise.resolve({ id: 'mw1', weekIndex: 6, plannedWeeks: 6, isDeload: true }),
      },
      scan: null,
    });
    const { tree, errors } = await mountAnalytics({});
    expect(errors).toEqual([]);
    const txt = flattenText(tree);
    expect(txt).not.toContain('Recovery week: sets are planned lower this week');
    expect(txt).not.toContain('This week so far');
    expect(txt).not.toMatch(/under their range|below maintenance/i);
    expect(txt).not.toMatch(/deload/i);
    expect(txt).not.toMatch(/lighter week/i);
    expect(txt).not.toContain("This week's volume");
  });
});

// ─── State J — recent programme adjustment (pure/source-level; see header) ─
describe('State matrix — J: recent programme adjustment (source guard — see file header rationale)', () => {
  test('the Progress rows (CoachProgress.js) read no coach-decision/adjustment data for display', () => {
    const fs = require('fs');
    const path = require('path');
    const src = fs.readFileSync(path.resolve(__dirname, '../../components/coach/CoachProgress.js'), 'utf8');
    expect(src).not.toMatch(/getLatestCoachOutput/);
    expect(src).not.toMatch(/coachDecision/i);
    expect(src).not.toMatch(/adjustments\./);
    // RE-ANCHORED D214 addendum 6 (lane 4 review S2): the one read of
    // `currentMesoWeek.awaitingDecision` is the BLOCK's finished state (the
    // athlete's pending choice of the next block), passed to the plan-week
    // card so it claims no live week; it is not coach-decision or adjustment
    // data, which this screen still never reads.
    expect(src.replace(/finished: !!currentMesoWeek\?\.awaitingDecision/g, '')).not.toMatch(/awaitingDecision/);
  });
});

// ─── State K — retired: FOUNDER DECISION (fully free, no tier split) ─────
// The Body/Visual "Part of Pro" locked pillar affordance is retired --
// PillarRow no longer has a proGated variant at all, so there is no
// Free-locked state left to test. Every account now reads real Body/Visual
// evidence exactly like the Pro states (A-J) already cover.
describe('State matrix — K: no pillar is ever shown locked, whatever the store\'s tier field says', () => {
  test('Body and Progress photos never render "Part of Pro"', async () => {
    useAppStore.setState(FREE_USER);
    applyFixture({
      db: {
        getAllWorkouts: threeWorkouts,
        getCompletedWorkoutSets: improvingTrainingSets,
        getAllExercises: EXERCISES,
      },
      scan: scanSummary({}),
    });
    const { tree, errors } = await mountAnalytics({});
    expect(errors).toEqual([]);
    const training = pillarRow(tree, 'Training');
    // S6-4 (progress-tab audit 2026-09-24): re-pinned from "this month" --
    // computeTrainingPillarSummary is a rolling 30-day window (D200-3).
    // RE-ANCHORED under D214 lane 3: "exercises", never "lifts" (PR-8).
    expect(training[0].props.accessibilityLabel).toMatch(/^Training\. Strength up on \d of \d exercises done more than once in the last 30 days/);
    expect(flattenText(tree)).not.toMatch(/Part of Pro/);
    // D231 (batch 2): Recent sessions are on Train now.
    expect(flattenText(tree)).not.toContain('Recent workouts');
    expect(flattenText(tree)).not.toContain('Recent sessions');
    expect(flattenText(tree)).toContain('Consistency');
  });
});

// ─── State M — legacy accumulated insight rows in the DB ─────────────────
describe('State matrix — M: legacy user_insights backlog exists in the DB, landing renders none', () => {
  test('a populated user_insights read still produces zero insight rendering on the landing', async () => {
    // __mocks__/expo-sqlite.js is a shape-only stub (getAllAsync/getFirstAsync
    // always resolve []/null regardless of prior runAsync calls) -- it does
    // not implement real SQL persistence, so a genuine round-trip write via
    // database.persistInsights() cannot be observed back through
    // database.getActiveInsights() in this test environment (verified: it
    // resolves empty even immediately after a real persistInsights() call).
    // The state under test -- "the table may hold rows; the landing must
    // still render none" -- is instead proven by overriding
    // getActiveInsights() itself to return a populated legacy backlog (the
    // same shape database.js's own runInsightsEngine would have persisted),
    // and confirming AnalyticsScreen/useProgressData never call it at all:
    // no override on this screen's own data path can make retired content
    // appear, because nothing on the landing ever reads this function.
    useAppStore.setState(PRO_USER);
    const legacyBacklog = [
      { id: 'i1', type: 'stalled_lift', title: 'Bench press', body: 'Your bench press has stalled.', severity: 2 },
      { id: 'i2', type: 'peaked_lift', title: 'Squat', body: 'You reached the top of your rep range on Squat in your last two workouts.', severity: 1 },
    ];
    applyFixture({
      db: {
        getAllWorkouts: threeWorkouts,
        getCompletedWorkoutSets: improvingTrainingSets,
        getAllExercises: EXERCISES,
        getActiveInsights: jest.fn(() => Promise.resolve(legacyBacklog)),
      },
    });
    // The backlog is real and readable through the DB API...
    const rows = await database.getActiveInsights('u1', 3);
    expect(rows).toEqual(legacyBacklog);
    database.getActiveInsights.mockClear(); // isolate the mount's own calls
    // ...but the mounted landing never renders it, and never even asks.
    const { tree, errors } = await mountAnalytics({});
    expect(errors).toEqual([]);
    const txt = flattenText(tree);
    expect(txt).not.toContain('stalled');
    expect(txt).not.toContain('You reached the top of your rep range on Squat in your last two workouts.');
    expect(txt).not.toContain('You reached the top of your rep range on Squat in your last two sessions.');
    expect(txt).not.toMatch(/for you/i);
    expect(database.getActiveInsights).not.toHaveBeenCalled();
  });
});

// ─── State N — multiple PR/progression events in one window ──────────────
describe('State matrix — N: multiple PR events; only the best 2-3 are named, the rest live in LiftProgress', () => {
  test('improvedCount exceeds the named-best cap; the pillar row still shows exactly ONE evidence line', async () => {
    useAppStore.setState(PRO_USER);
    applyFixture({
      db: {
        getAllWorkouts: () => Promise.resolve([workout('w1', { daysAgoN: 1 })]),
        getCompletedWorkoutSets: () => Promise.resolve([
          completedSet({ id: 's1', workoutId: 'w0', exerciseId: 'e1', weight: 70, reps: 5, daysAgoN: 25 }),
          completedSet({ id: 's2', workoutId: 'w1', exerciseId: 'e1', weight: 80, reps: 5, daysAgoN: 8 }),
          completedSet({ id: 's3', workoutId: 'w0', exerciseId: 'e2', weight: 90, reps: 5, daysAgoN: 24 }),
          completedSet({ id: 's4', workoutId: 'w1', exerciseId: 'e2', weight: 100, reps: 5, daysAgoN: 6 }),
          completedSet({ id: 's5', workoutId: 'w0', exerciseId: 'e3', weight: 120, reps: 3, daysAgoN: 23 }),
          completedSet({ id: 's6', workoutId: 'w1', exerciseId: 'e3', weight: 130, reps: 3, daysAgoN: 4 }),
          completedSet({ id: 's7', workoutId: 'w0', exerciseId: 'e4', weight: 40, reps: 6, daysAgoN: 22 }),
          completedSet({ id: 's8', workoutId: 'w1', exerciseId: 'e4', weight: 45, reps: 6, daysAgoN: 1 }),
        ]),
        getAllExercises: EXERCISES,
      },
    });
    const { tree, errors } = await mountAnalytics({});
    expect(errors).toEqual([]);
    const training = pillarRow(tree, 'Training');
    // S6-4 (progress-tab audit 2026-09-24): re-pinned from "this month" --
    // computeTrainingPillarSummary is a rolling 30-day window (D200-3).
    expect(training[0].props.accessibilityLabel).toMatch(/^Training\. Strength up on 4 of 4 exercises done more than once in the last 30 days\./);
    // Exactly one named-best evidence line. RE-ANCHORED under D214 lane 3
    // (PR-8): it is the new best on the person's HEAVIEST exercise in the window
    // (the deadlift, 130 kg x 3: the highest estimated max of the four), no
    // longer simply the most recent one (the overhead press).
    // RE-ANCHORED again, 26 Dec 2026 (founder: an old best on a heavy exercise stood above newer ones): the newest best,
    // the overhead press from yesterday, not the deadlift from four days ago.
    expect(training[0].props.accessibilityLabel).toBe('Training. Strength up on 4 of 4 exercises done more than once in the last 30 days. Overhead press 45 kg for 6 reps, a new personal best.');
  });
});

// ─── State O — lb-unit user ────────────────────────────────────────────────
describe('State matrix — O: lb-unit user, unit strings correct throughout', () => {
  test('Training pillar shows lbs; Body pillar weight AND rate show lbs (single-system, §15)', async () => {
    // Gym weights are pounds only by explicit choice (profile gymUnits), separate from the body unit.
    useAppStore.setState({ ...PRO_USER, userProfile: { ...PRO_USER.userProfile, gymUnits: 'lbs' }, bodyWeightUnits: 'lbs' });
    applyFixture({
      db: {
        getAllWorkouts: threeWorkouts,
        getCompletedWorkoutSets: improvingTrainingSets,
        getAllExercises: EXERCISES,
        getMorningWeights: () => Promise.resolve(morningWeights(85, 80)),
      },
    });
    const { tree, errors } = await mountAnalytics({});
    expect(errors).toEqual([]);
    const training = pillarRow(tree, 'Training');
    expect(training[0].props.accessibilityLabel).toMatch(/187\.4 lb for 5 reps/); // F-174: 85 stored kg read in pounds
    expect(training[0].props.accessibilityLabel).not.toMatch(/\bkg\b/);
    const body = pillarRow(tree, 'Body');
    // The EWMA weight figure correctly follows bodyWeightUnits (formatBodyWeight).
    expect(body[0].props.accessibilityLabel).toMatch(/\blb\b/);
    // RE-PINNED at the Stage 3 lead review: the agent's matrix surfaced the
    // hard-coded 'kg/week' rate suffix as a §15 violation (an lbs-unit
    // user's Body row read "178 lbs, -1.8 kg/week" -- two unit systems on
    // one evidence row) and pinned the observed defect. FIXED hands-on the
    // same session: bodyPillarCopy now formats the rate through
    // formatBodyWeightRate (units.js) -- lbs for lbs AND stone users (the
    // stone system's own sub-unit for small changes), kg for kg users.
    // WeightTrendCard.js's sibling hard-coded literal (BodyMetrics detail
    // surface, off this landing) is on record in the campaign notes, not
    // fixed here (touch only what the task requires).
    expect(body[0].props.accessibilityLabel).toMatch(/lb a week/); // census P10; the approximate form keeps the figure's "lb"
    expect(body[0].props.accessibilityLabel).not.toMatch(/kg\/week/);
  });
});

// ─── State P — no recent sessions ─────────────────────────────────────────
describe('State matrix — P: no recent sessions, factual gap statement, no shame, no instruction', () => {
  test('Training pillar states the gap; R3 evidence trail collapses (no sessions to list)', async () => {
    useAppStore.setState(PRO_USER);
    applyFixture({
      db: {
        // A workout exists (so completedWorkoutCount > 0) but every set is
        // old enough that the trailing-30-day window contains nothing.
        getAllWorkouts: () => Promise.resolve([workout('w1', { daysAgoN: 60 })]),
        getCompletedWorkoutSets: () => Promise.resolve([
          completedSet({ id: 's1', workoutId: 'w1', exerciseId: 'e1', weight: 80, reps: 5, daysAgoN: 60 }),
        ]),
        getAllExercises: EXERCISES,
      },
    });
    const { tree, errors } = await mountAnalytics({});
    expect(errors).toEqual([]);
    const training = pillarRow(tree, 'Training');
    // S6-6 (progress-tab audit 2026-09-24): re-pinned from "Training. No
    // sessions in the last 60 days" -- the state is now the fixed 30-day
    // window statement, and the day count moved to the evidence line as an
    // honest "Last session ..." fact (see the new "S6-6" describe block
    // below for the 0/1/12-day evidence variants this rewrite covers).
    // RE-ANCHORED under D214 lane 3: "strength training", never "lifts" (PR-8).
    expect(training[0].props.accessibilityLabel).toBe('Training. No weighted exercises logged in the last 30 days. Last workout 60 days ago');
    expect(training[0].props.accessibilityLabel).not.toMatch(/shame|lazy|missed|should/i);
    // D231 (batch 2): Recent sessions are on Train now (they are conditioned on
    // the last 3 completed workouts regardless of window, and still list there);
    // this screen draws none, and the pillar's OWN 30-day gap statement is the
    // state under test here.
    expect(flattenText(tree)).not.toContain('Recent workouts');
    expect(flattenText(tree)).not.toContain('Recent sessions');
  });
});

// ─── FIX LANE S6 additions (progress-tab audit 2026-09-24) ────────────────
//
// The blocks below are NOT part of the original PROGRESS-UX-SPEC state
// matrix (A-P) above; they reuse this file's mount scaffold because
// AnalyticsScreen.js cannot be required at all without it (every other
// AnalyticsScreen*.test.js file avoids that cost by reading the source as
// plain text instead of executing the module -- not possible here, since
// these fixes must be proven against the REAL running function, not a
// regex on its text).

// Finds a node carrying BOTH the given accessibilityLabel and a function
// onPress prop on the SAME element (Card -> PressableCard -> AnimatedPressable
// all forward onPress/accessibilityLabel together, unmodified, so any match
// carries the original handler) and invokes it -- the established way to
// simulate a tap on a Card-class surface in this test-renderer harness
// (no existing AnalyticsScreen test simulates a press, so there is no
// prior convention to follow beyond the tree-search idiom findByLabel
// already uses above).
function pressByLabel(tree, label) {
  const nodes = tree.root.findAll(
    (n) => n.props && (label instanceof RegExp ? label.test(n.props.accessibilityLabel || '') : n.props.accessibilityLabel === label) && typeof n.props.onPress === 'function',
  );
  expect(nodes.length).toBeGreaterThan(0);
  TestRenderer.act(() => { nodes[0].props.onPress(); });
}

// ─── S6-6: trainedCount === 0 evidence, day-phrasing ──────────────────────
describe('S6-6: trainedCount === 0 evidence reads the honest "Last session ..." fact, never "N days"', () => {
  test('a session logged today reads "Last session today", never "0 days"', async () => {
    useAppStore.setState(PRO_USER);
    applyFixture({
      db: {
        getAllWorkouts: () => Promise.resolve([workout('w1', { daysAgoN: 0 })]),
        // A non-weight_reps exercise so trainedCount stays 0 despite a
        // session logged today -- the exact defect scenario: a lifts-only
        // pillar whose only evidence is a same-day non-lift session.
        getCompletedWorkoutSets: () => Promise.resolve([
          completedSet({ id: 's1', workoutId: 'w1', exerciseId: 'e5', weight: 2000, reps: 600, daysAgoN: 0 }),
        ]),
        getAllExercises: () => Promise.resolve([
          exercise('e5', { name: 'Row', primaryMuscle: 'back', type: 'distance' }),
        ]),
      },
    });
    const { tree, errors } = await mountAnalytics({});
    expect(errors).toEqual([]);
    const training = pillarRow(tree, 'Training');
    expect(training[0].props.accessibilityLabel).toBe('Training. No weighted exercises logged in the last 30 days. Last workout today');
    // \b0 days\b, not a bare /0 days/: the fixed window text itself
    // legitimately contains "...last 30 days", whose tail is the substring
    // "0 days" -- a plain /0 days/ regex is a false positive against that,
    // not a check on the evidence line this test actually targets.
    expect(training[0].props.accessibilityLabel).not.toMatch(/\b0 days\b/);
  });

  test('a session logged yesterday reads "Last session yesterday"', async () => {
    useAppStore.setState(PRO_USER);
    applyFixture({
      db: {
        getAllWorkouts: () => Promise.resolve([workout('w1', { daysAgoN: 1 })]),
        getCompletedWorkoutSets: () => Promise.resolve([
          completedSet({ id: 's1', workoutId: 'w1', exerciseId: 'e5', weight: 2000, reps: 600, daysAgoN: 1 }),
        ]),
        getAllExercises: () => Promise.resolve([
          exercise('e5', { name: 'Row', primaryMuscle: 'back', type: 'distance' }),
        ]),
      },
    });
    const { tree, errors } = await mountAnalytics({});
    expect(errors).toEqual([]);
    const training = pillarRow(tree, 'Training');
    expect(training[0].props.accessibilityLabel).toBe('Training. No weighted exercises logged in the last 30 days. Last workout yesterday');
  });

  test('a session logged 12 days ago reads "Last session 12 days ago"', async () => {
    useAppStore.setState(PRO_USER);
    applyFixture({
      db: {
        getAllWorkouts: () => Promise.resolve([workout('w1', { daysAgoN: 12 })]),
        getCompletedWorkoutSets: () => Promise.resolve([
          completedSet({ id: 's1', workoutId: 'w1', exerciseId: 'e5', weight: 2000, reps: 600, daysAgoN: 12 }),
        ]),
        getAllExercises: () => Promise.resolve([
          exercise('e5', { name: 'Row', primaryMuscle: 'back', type: 'distance' }),
        ]),
      },
    });
    const { tree, errors } = await mountAnalytics({});
    expect(errors).toEqual([]);
    const training = pillarRow(tree, 'Training');
    expect(training[0].props.accessibilityLabel).toBe('Training. No weighted exercises logged in the last 30 days. Last workout 12 days ago');
  });

  test('no "this month" string survives anywhere on the mounted landing', async () => {
    useAppStore.setState(PRO_USER);
    applyFixture({
      db: {
        getAllWorkouts: threeWorkouts,
        getCompletedWorkoutSets: improvingTrainingSets,
        getAllExercises: EXERCISES,
      },
    });
    const { tree, errors } = await mountAnalytics({});
    expect(errors).toEqual([]);
    expect(flattenText(tree)).not.toContain('this month');
  });
});

// ─── S6-2 and D218 F-2 (Recent sessions) ───────────────────────────────────
// RE-POINTED (D231, batch 2): the session cards (their tonnage, which excludes a
// distance exercise's metres, S6-2, and the shared session report's names and
// counts, D218 F-2) are Train's now; those two mounted tests moved to
// PlansScreen.d231Train.test.js. The Training row and the week strip's lookup
// pin stays, split between the two places it reads now.
describe('D218 F-2: the Training row reads the same lookup as the session entries (review of D218)', () => {
  test('the Training row reads the shared lookup here; the strip reads it in the Progress tab hook', () => {
    // The pillar resolves through the shared resolvers, which accept the lookup or
    // a plain map; given the plain map it could not name or credit a set whose id
    // this install does not hold by its own name snapshot, which the session
    // entries do.
    const fs = require('fs');
    const path = require('path');
    const src = fs.readFileSync(path.join(__dirname, '..', '..', 'components', 'coach', 'CoachProgress.js'), 'utf8');
    expect(src).toContain('const exercisesForSets = exerciseLookup ?? exerciseMap;');
    expect(src).toContain('computeTrainingPillarSummary(allSets, exercisesForSets, { windowDays: 30 })');
    expect(src).not.toContain('computeTrainingPillarSummary(allSets, exerciseMap');
    const hook = fs.readFileSync(path.join(__dirname, '..', '..', 'hooks', 'useProgressTab.js'), 'utf8');
    expect(hook).toContain('const exercisesForSets = exerciseLookup ?? exerciseMap;');
    expect(hook).toContain('exerciseMap: exercisesForSets,');
  });
});

// ─── S6-7: recap banner text agrees with the deck it opens ────────────────
//
// recapBannerText is a pure function, exported for exactly this reason
// (see its own comment in AnalyticsScreen.js): the real banner only renders
// in the first 7 days of a calendar month (recapCardHidden's own gate,
// `new Date().getDate() > 7`), which a mounted render cannot pin
// deterministically on every day this suite happens to run. Unit-testing
// the extracted pure copy rule sidesteps faking the system clock across
// the whole mount pipeline.
describe('S6-7: recap banner text agrees with the deck it opens', () => {
  test('a "so far" label renders "Your recap of <Month> so far is ready"', () => {
    const { recapBannerText } = require('../../components/coach/CoachProgress');
    expect(recapBannerText('September so far')).toBe('Your recap of September so far is ready · 45 seconds');
  });

  test('a completed-month label renders "Your <Month> recap is ready" (byte-identical to before the fix)', () => {
    const { recapBannerText } = require('../../components/coach/CoachProgress');
    expect(recapBannerText('August')).toBe('Your August recap is ready · 45 seconds');
  });
});

// ─── D214 LANE 3 (Progress root, plan 7.1, items 1 to 7) ──────────────────
//
// RE-POINTED (D231, batch 2): "Your plan week" (the shared PlanWeekCard), the
// strip under it (the pure volumeStrip model, its recovery-week sentence and
// legend) and the session rows (their titles, the person's own word for the
// difficulty) moved to Train with their code; their mounted tests are in
// PlansScreen.d231Train.test.js. What stays pinned here, against the REAL
// running screen: the doors (NavRows, Recaps counted like the sessions
// milestone) and a failed load (the Training row keeps its last copy and the ONE
// error state speaks, PR-2).

const programmePosition = require('../../lib/programmePosition');

// RE-POINTED (D231, batch 4): the Progress screen's pull-to-refresh is not part of
// Coach, whose rows re-read on every focus (useProgressData's useFocusEffect).
// The focus effect fires again when the account id it depends on changes, so a
// second load is driven by switching to another signed-in account in the store.
const reload = async () => {
  await TestRenderer.act(async () => { useAppStore.setState({ user: { ...PRO_USER.user, id: 'u2' } }); });
};

let moduleOriginals = [];
function patchModule(mod, key, fn) {
  moduleOriginals.push([mod, key, mod[key]]);
  mod[key] = fn;
}
afterEach(() => {
  for (const [mod, key, orig] of moduleOriginals.reverse()) mod[key] = orig;
  moduleOriginals = [];
});

const richDb = () => ({
  getAllWorkouts: threeWorkouts,
  getCompletedWorkoutSets: improvingTrainingSets,
  getAllExercises: EXERCISES,
});

const hostNodes = (tree, pred) => tree.root.findAll((n) => typeof n.type === 'string' && pred(n));

describe('D231: what left this screen for Train', () => {
  test('no plan-week card, no strip, no Recent sessions and no read of the programme position', async () => {
    useAppStore.setState(PRO_USER);
    applyFixture({ db: richDb(), scan: null });
    const read = jest.fn(() => Promise.resolve(null));
    patchModule(programmePosition, 'resolveProgrammePosition', read);
    const { tree, errors } = await mountAnalytics({});
    expect(errors).toEqual([]);
    const text = flattenText(tree);
    expect(hostNodes(tree, (n) => n.props.testID === 'plan-week-card')).toHaveLength(0);
    expect(hostNodes(tree, (n) => n.props.testID === 'volume-strip')).toHaveLength(0);
    expect(hostNodes(tree, (n) => n.props.testID === 'session-difficulty-chip')).toHaveLength(0);
    expect(text).not.toContain('Your plan week');
    expect(text).not.toContain('Recent workouts');
    expect(text).not.toContain('Recent sessions');
    expect(text).not.toContain('All workouts');
    expect(text).not.toContain('All sessions');
    expect(findByLabel(tree, /^View summary for /)).toHaveLength(0);
    // The first object is Your progress.
    expect(text.indexOf('Your progress')).toBeLessThan(text.indexOf('Strength up'));
  });
});

describe('D214 lane 3 — the doors (plan 7.1 item 6)', () => {
  // RE-POINTED (D231, batch 2): the persistent Volume heatmap door (PR-15) and the
  // Full history door are Train's (the strip opens the same Volume heatmap, All
  // sessions the same history); the list is Consistency, Recaps, Year of lifts.
  test('Consistency then Recaps, with no data at all; no Volume heatmap and no Full history door', async () => {
    useAppStore.setState(PRO_USER);
    const nav = makeNav();
    const { tree } = await mountAnalytics({ navigation: nav });
    const text = flattenText(tree);
    const order = ['Consistency', 'Recaps'].map((label) => text.lastIndexOf(label));
    for (const i of order) expect(i).toBeGreaterThan(-1);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    expect(text).not.toContain('Volume heatmap');
    expect(text).not.toContain('Full history');
    // RE-POINTED (LOC-868, F-240): Year of lifts used to be absent here (hidden for
    // the first year). Both doors are always visible now; with no workouts at all
    // the row says why it is not open yet.
    expect(text).toContain('Year of lifts');
    // Twice: the Recaps row and the Year row.
    expect(text.match(/10 workouts to go/g)).toHaveLength(2);
    pressByLabel(tree, 'Consistency');
    expect(nav.navigate).toHaveBeenCalledWith('Consistency');
    expect(nav.navigate).not.toHaveBeenCalledWith('VolumeHeatmap');
    expect(nav.navigate).not.toHaveBeenCalledWith('WorkoutHistory');
  });

  test('Year of lifts is the last door, and open once the first session is a year old (no "Opens on" line)', async () => {
    useAppStore.setState(PRO_USER);
    applyFixture({
      db: {
        ...richDb(),
        getAllWorkouts: () => Promise.resolve([workout('w0', { daysAgoN: 400 }), workout('w3', { daysAgoN: 0 })]),
      },
      scan: null,
    });
    const nav = makeNav();
    const { tree } = await mountAnalytics({ navigation: nav });
    const text = flattenText(tree);
    expect(text.lastIndexOf('Year of lifts')).toBeGreaterThan(text.lastIndexOf('Recaps'));
    expect(text).not.toContain('Opens on');
    pressByLabel(tree, 'Year of lifts');
    expect(nav.navigate).toHaveBeenCalledWith('YearOfLifts');
  });

  // F-240 (LOC-868): under a year the row is still there, says when it opens, and
  // a tap explains once in the toast instead of doing nothing.
  // RE-POINTED (lead ruling 2026-12-24): it waits for ten workouts, not a year.
  test('under ten workouts, Year of lifts says how many to go and a tap explains in a toast', async () => {
    useAppStore.setState(PRO_USER);
    mockToastShow.mockClear();
    applyFixture({
      db: {
        ...richDb(),
        getAllWorkouts: () => Promise.resolve([workout('w0', { daysAgoN: 100 }), workout('w3', { daysAgoN: 0 })]),
      },
      scan: null,
    });
    const nav = makeNav();
    const { tree } = await mountAnalytics({ navigation: nav });
    const text = flattenText(tree);
    expect(text.match(/workouts to go/g)).toHaveLength(2);
    expect(text.lastIndexOf('Year of lifts')).toBeGreaterThan(text.lastIndexOf('Recaps'));
    pressByLabel(tree, /^Year of lifts/);
    expect(nav.navigate).not.toHaveBeenCalledWith('YearOfLifts');
    expect(mockToastShow).toHaveBeenCalledTimes(1);
    expect(mockToastShow.mock.calls[0][0]).toMatch(/^Year of lifts opens after 10 finished workouts\. \d+ to go\.$/);
  });

  test('Recaps is counted like the sessions milestone: completed workouts with at least one set (PR-12)', async () => {
    useAppStore.setState(PRO_USER);
    // Twelve completed workouts, sets in only three of them: the milestone's count is 3.
    const twelve = Array.from({ length: 12 }, (_, i) => workout(`w${i + 1}`, { daysAgoN: i + 1 }));
    applyFixture({
      db: {
        getAllWorkouts: () => Promise.resolve(twelve),
        getCompletedWorkoutSets: () => Promise.resolve([
          completedSet({ id: 'a1', workoutId: 'w1', exerciseId: 'e1', daysAgoN: 1 }),
          completedSet({ id: 'a2', workoutId: 'w2', exerciseId: 'e1', daysAgoN: 2 }),
          completedSet({ id: 'a3', workoutId: 'w3', exerciseId: 'e1', daysAgoN: 3 }),
        ]),
        getAllExercises: EXERCISES,
      },
      scan: null,
    });
    const { tree } = await mountAnalytics({});
    // lead ruling 2026-12-23: the screens say "workout".
    expect(flattenText(tree)).toContain('7 workouts to go');
  });
});

describe('D214 lane 3 — a failed load: the Training row keeps its last copy and the ONE error state speaks (PR-2)', () => {
  test('a first load that fails prints no contradictory Training copy, and one error state', async () => {
    useAppStore.setState(PRO_USER);
    applyFixture({ db: { getAllWorkouts: () => Promise.reject(new Error('db down')) }, scan: null });
    const { tree } = await mountAnalytics({});
    const text = flattenText(tree);
    expect(text).toContain("Could not load your training trends");
    expect((text.match(/Could not load your training trends/g) || []).length).toBe(1);
    expect(text).not.toContain('No workouts logged yet');
    expect(text).not.toContain('No sessions logged yet');
    expect(text).not.toContain('No training trends yet');
    expect(findByLabel(tree, /^\d+ workouts? so far this week\./).length).toBe(0);
    expect(pillarRow(tree, 'Training').length).toBe(0); // the row's label alone has no sentence after "Training"
    expect(findByLabel(tree, 'Training').length).toBe(1);
  });

  test('a refresh that fails after a good load keeps the row\'s last copy', async () => {
    useAppStore.setState(PRO_USER);
    applyFixture({ db: richDb(), scan: null });
    const { tree } = await mountAnalytics({});
    const good = 'Training. Strength up on 2 of 3 exercises done more than once in the last 30 days. Bench press 85 kg for 5 reps, a new personal best.';
    expect(pillarRow(tree, 'Training')[0].props.accessibilityLabel).toBe(good);
    database.getCompletedWorkoutSets = () => Promise.reject(new Error('db down'));
    await reload();
    await TestRenderer.act(async () => {
      for (let i = 0; i < 25; i++) await Promise.resolve();
      await new Promise(r => setImmediate(r));
    });
    const text = flattenText(tree);
    expect(text).toContain("Could not load your training trends");
    expect(text).not.toContain('No workouts logged yet');
    expect(text).not.toContain('No sessions logged yet');
    expect(pillarRow(tree, 'Training')[0].props.accessibilityLabel).toBe(good);
  });
});

// ─── D214 addendum 4 (BM-15): the spoken label never doubles a full stop ────
//
// Lane 4's gate heard "Body. Trending down over the last 2 weeks.. 80.7 kg,
// -1.8 kg/week": every Body headline the shared derivation returns already ENDS
// in a full stop, and the label join added another. `spokenRowLabel` strips a
// trailing stop from a part that is followed by another; the last part keeps its
// own punctuation. Pinned directly and on the mounted rows (Training, Body,
// Progress photos, Recovery all go through the same join).
describe('D214 addendum 4 (BM-15): a pillar row\'s spoken label joins with a single full stop', () => {
  const { spokenRowLabel } = require('../../components/coach/CoachProgress');

  test('a headline that already ends in a full stop is not given a second', () => {
    expect(spokenRowLabel('Body', 'Trending down over the last 2 weeks.', '80.7 kg, -1.8 kg/week'))
      .toBe('Body. Trending down over the last 2 weeks. 80.7 kg, -1.8 kg/week');
    expect(spokenRowLabel('Body', 'Not enough weigh-ins in the last 2 weeks to show which way your weight is going: 5 of 7.', null))
      .toBe('Body. Not enough weigh-ins in the last 2 weeks to show which way your weight is going: 5 of 7.');
  });

  test('the last part keeps its own punctuation; a part with none gets none', () => {
    expect(spokenRowLabel('Progress photos', 'No photos yet', 'Your photo comparison starts with your first set of progress photos.'))
      .toBe('Progress photos. No photos yet. Your photo comparison starts with your first set of progress photos.');
    expect(spokenRowLabel('Training', 'Strength up on 9 of 9 exercises done more than once in the last 30 days', 'Bench press 85 kg for 5 reps, a new personal best.'))
      .toBe('Training. Strength up on 9 of 9 exercises done more than once in the last 30 days. Bench press 85 kg for 5 reps, a new personal best.');
  });

  test('a label alone, a missing headline and an ellipsis all read cleanly', () => {
    expect(spokenRowLabel('Training', null, null)).toBe('Training');
    expect(spokenRowLabel('Recovery', null, 'Estimated from your workouts.')).toBe('Recovery. Estimated from your workouts.');
    expect(spokenRowLabel('Body', 'Waiting for more weigh-ins... ', 'x')).toBe('Body. Waiting for more weigh-ins. x');
  });

  test('on the mounted screen no pillar row\'s spoken label has a doubled full stop', async () => {
    useAppStore.setState(PRO_USER);
    applyFixture({
      db: {
        getAllWorkouts: threeWorkouts,
        getCompletedWorkoutSets: improvingTrainingSets,
        getAllExercises: EXERCISES,
        getMorningWeights: () => Promise.resolve(morningWeights(85, 80)),
      },
      scan: scanSummary({ trendDirection: 'down', confidence: 'moderate', comparableCount: 4 }),
    });
    const { tree } = await mountAnalytics({});
    const labels = ['Training', 'Body', 'Progress photos', 'Recovery'].map((row) => {
      const found = pillarRow(tree, row);
      expect(found.length).toBe(1);
      return found[0].props.accessibilityLabel;
    });
    for (const label of labels) expect(label).not.toMatch(/\.\./);
    // The Body headline ends in a full stop of its own, and the label carries exactly one.
    expect(labels[1]).toMatch(/^Body\. Trending down over the last 2 weeks\. \S/);
  });
});

// ─── D214 addendum 9 (plain-English census), 6.11 and 6.13 ──────────────────
//
// 6.11: the Training row's gate, the Recaps door and the Consistency milestone
// count sessions through ONE rule (src/lib/progress/sessionCount.js: a completed
// workout with a cached set count above zero or with set rows). The old counts
// disagreed on three edge cases; each is mounted here with the count it gives
// now, where it used to give another.
// 6.13: the seven cells light on the days a completed workout STARTED (the
// twelve-week grid's own days), so "a day with a completed session" is one
// meaning on the card, the grid and the caption.
describe('D214 addendum 9: one session count and one trained day on the Progress root', () => {
  const EDGE_EXERCISES = () => Promise.resolve([exercise('e1', { name: 'Bench press', primaryMuscle: 'chest' })]);

  test('6.11 (b): a completed workout with no sets is not a session: the Training row reads day zero and Recaps counts nothing', async () => {
    useAppStore.setState(PRO_USER);
    applyFixture({
      db: {
        getAllWorkouts: () => Promise.resolve([workout('w1', { daysAgoN: 0 })]),
        getCompletedWorkoutSets: () => Promise.resolve([]),
        getAllExercises: EDGE_EXERCISES,
      },
    });
    const { tree, errors } = await mountAnalytics({});
    expect(errors).toEqual([]);
    // It used to read "No strength training logged in the last 30 days" here (the
    // Training gate counted every completed workout) while Recaps counted none.
    expect(pillarRow(tree, 'Training')[0].props.accessibilityLabel)
      .toBe('Training. No workouts logged yet. Your training history starts with your first workout.');
    expect(flattenText(tree)).toContain('10 workouts to go');
  });

  test('6.11 (a): a completed workout with a cached set count and no set rows is a session for the Recaps door too', async () => {
    useAppStore.setState(PRO_USER);
    applyFixture({
      db: {
        getAllWorkouts: () => Promise.resolve([{ ...workout('w1', { daysAgoN: 0 }), setCount: 4 }]),
        getCompletedWorkoutSets: () => Promise.resolve([]),
        getAllExercises: EDGE_EXERCISES,
      },
    });
    const { tree, errors } = await mountAnalytics({});
    expect(errors).toEqual([]);
    // The milestone counted it already; Recaps counted none (it read set rows only).
    expect(flattenText(tree)).toContain('9 workouts to go');
    expect(pillarRow(tree, 'Training')[0].props.accessibilityLabel)
      .toBe('Training. No weighted exercises logged in the last 30 days');
  });

  test('6.11 (c): set rows whose workout is not in the list are not a session (Recaps used to count their workout id)', async () => {
    useAppStore.setState(PRO_USER);
    applyFixture({
      db: {
        getAllWorkouts: () => Promise.resolve([]),
        getCompletedWorkoutSets: () => Promise.resolve([
          completedSet({ id: 's1', workoutId: 'ghost', exerciseId: 'e1', weight: 80, reps: 5, daysAgoN: 2 }),
        ]),
        getAllExercises: EDGE_EXERCISES,
      },
    });
    const { tree, errors } = await mountAnalytics({});
    expect(errors).toEqual([]);
    expect(flattenText(tree)).toContain('10 workouts to go');
  });

  // 0.26 (a recent session reads "Tue 16 Sep · 45 min") and 6.13 (the seven cells
  // light on the day a completed workout started) moved to Train with the cards
  // and the cells: PlansScreen.d231Train.test.js (D231, batch 2).
});

// ─── D231 (app layout rework, batch 4): the rows keep their safety rules on Coach ─
//
// "Every row keeps its own condition and safety gate when it moves": the
// Progress photos row stays HIDDEN while its pillar is suppressed (calm mode, an
// open ED flag, or a failed read of either: usePhotoSuppression fails closed),
// and the Body row keeps WITHHOLDING its figures (useWeightTrend's `pillarFigure`,
// the same three triggers) while its headline stays. These mount the component
// the Coach screen draws, against the real hooks, with a scan and a moving
// weight fixture that WOULD show a photo row and a figure if nothing suppressed.
describe('D231: Your progress keeps its safety rules on the Coach tab', () => {
  const fixture = (extraDb = {}) => applyFixture({
    db: {
      getAllWorkouts: threeWorkouts,
      getCompletedWorkoutSets: improvingTrainingSets,
      getAllExercises: EXERCISES,
      getMorningWeights: () => Promise.resolve(morningWeights(85, 80)),
      ...extraDb,
    },
    scan: scanSummary({ trendDirection: 'down', confidence: 'moderate', comparableCount: 4 }),
  });
  const figure = /\d+(\.\d+)?\s?kg/;

  test('control: nothing suppresses, so the photos row shows and the Body row carries its figures', async () => {
    useAppStore.setState(PRO_USER);
    fixture();
    const { tree } = await mountAnalytics({});
    expect(pillarRow(tree, 'Progress photos')).toHaveLength(1);
    expect(pillarRow(tree, 'Body')[0].props.accessibilityLabel).toMatch(figure);
  });

  const suppressions = [
    ['calm mode', async () => { await AsyncStorage.setItem('@volyume_wellbeing_mode', 'calm'); return {}; }],
    ['an open ED flag', async () => ({ getOpenEdPatternFlag: () => Promise.resolve({ id: 'f1', userId: 'u1' }) })],
    ['a failed read of the ED flag (fails closed)', async () => ({ getOpenEdPatternFlag: () => Promise.reject(new Error('db down')) })],
  ];

  test.each(suppressions)('under %s the Progress photos row is hidden entirely and the Body row withholds its figures', async (_name, arrange) => {
    useAppStore.setState(PRO_USER);
    const extraDb = await arrange();
    fixture(extraDb);
    const { tree, errors } = await mountAnalytics({});
    expect(errors).toEqual([]);
    // Hidden: no row, no label, no copy, no door to the screen.
    expect(pillarRow(tree, 'Progress photos')).toHaveLength(0);
    expect(findByLabel(tree, /Progress photos/)).toHaveLength(0);
    expect(flattenText(tree)).not.toContain('Progress photos');
    expect(flattenText(tree)).not.toContain('A change across');
    // Withheld: the row and its door stay, the figures go.
    const body = pillarRow(tree, 'Body');
    expect(body).toHaveLength(1);
    expect(body[0].props.accessibilityLabel).not.toMatch(figure);
    expect(body[0].props.accessibilityLabel).not.toMatch(/\d/);
    // The other rows are untouched by the suppression.
    expect(pillarRow(tree, 'Training')).toHaveLength(1);
    expect(pillarRow(tree, 'Recovery')).toHaveLength(1);
  });

  test('the four rows still open the same destinations', async () => {
    useAppStore.setState(PRO_USER);
    fixture();
    const nav = makeNav();
    const { tree } = await mountAnalytics({ navigation: nav });
    for (const [label, route] of [['Training', 'LiftProgress'], ['Body', 'BodyMetrics'], ['Progress photos', 'ProgressPhotos'], ['Recovery', 'Recovery']]) {
      pressByLabel(tree, pillarRow(tree, label)[0].props.accessibilityLabel);
      expect(nav.navigate).toHaveBeenLastCalledWith(route);
    }
  });
});

// ─── D231: the monthly recap invitation is the Recaps row's own line ───────
//
// "During the monthly recap window (first days of the month, enough sessions,
// not dismissed) the Recaps row's sub line carries the banner's invitation
// instead of a separate banner; there is no banner." The clock is fixed (only
// Date, so timers and microtasks run normally) because the window is the first
// seven days of a month.
describe('D231: the Recaps row carries the monthly recap invitation (no banner)', () => {
  const ONLY_DATE = [
    'hrtime', 'nextTick', 'performance', 'queueMicrotask', 'requestAnimationFrame', 'cancelAnimationFrame',
    'requestIdleCallback', 'cancelIdleCallback', 'setImmediate', 'clearImmediate', 'setInterval', 'clearInterval',
    'setTimeout', 'clearTimeout',
  ];
  const clockAt = (y, m, d) => jest.useFakeTimers({ now: new Date(y, m, d, 12).getTime(), doNotFake: ONLY_DATE });
  afterEach(() => { jest.useRealTimers(); });

  // Completed workouts that count as logged sessions (a cached set count above zero).
  const sessions = (n, firstStart) => Array.from({ length: n }, (_, i) => ({
    id: `r${i}`, userId: 'u1', name: `Workout ${i}`,
    startedAt: firstStart + i * 3600000, endedAt: firstStart + i * 3600000 + 2700000,
    isCompleted: true, setCount: 4, durationMinutes: 45,
  }));
  const fixture = (workouts) => applyFixture({
    db: {
      getAllWorkouts: () => Promise.resolve(workouts),
      getCompletedWorkoutSets: () => Promise.resolve([]),
      getAllExercises: EXERCISES,
    },
    scan: null,
  });
  const INVITE = 'Your September recap is ready · 45 seconds';

  test('in the first days of the month, with enough sessions: the sub line is the invitation, and there is no banner', async () => {
    clockAt(2026, 9, 3); // 3 October 2026; training began in August, so the recap is September's
    useAppStore.setState(PRO_USER);
    fixture(sessions(10, new Date(2026, 7, 1, 9).getTime()));
    const { tree } = await mountAnalytics({});
    expect(findByLabel(tree, `Recaps. ${INVITE}`)).toHaveLength(1);
    expect(flattenText(tree)).toContain(INVITE);
    // The banner and its dismiss control are gone.
    expect(findByLabel(tree, 'Open your monthly recap, about 45 seconds')).toHaveLength(0);
    expect(findByLabel(tree, 'Dismiss')).toHaveLength(0);
    expect(flattenText(tree)).not.toContain('workouts to go');
    expect(flattenText(tree)).not.toContain('workouts to go');
  });

  test('a first-month user is invited to the month so far, the same wording the deck carries', async () => {
    clockAt(2026, 9, 6);
    useAppStore.setState(PRO_USER);
    fixture(sessions(10, new Date(2026, 9, 1, 9).getTime()));
    const { tree } = await mountAnalytics({});
    expect(flattenText(tree)).toContain('Your recap of October so far is ready · 45 seconds');
  });

  test('opening the recap from the row opens it, and retires the invitation for the month', async () => {
    clockAt(2026, 9, 3);
    useAppStore.setState(PRO_USER);
    fixture(sessions(10, new Date(2026, 7, 1, 9).getTime()));
    const nav = makeNav();
    const { tree } = await mountAnalytics({ navigation: nav });
    pressByLabel(tree, `Recaps. ${INVITE}`);
    expect(nav.navigate).toHaveBeenCalledWith('RecapStory', expect.objectContaining({ variant: 'month', monthLabel: 'September' }));
    expect(await AsyncStorage.getItem('@volyume_recap_card_2026-10')).toBe('dismissed');
    // The row stays (Recaps is a door all year); only the invitation is spent.
    await TestRenderer.act(async () => { for (let i = 0; i < 10; i++) await Promise.resolve(); });
    expect(findByLabel(tree, 'Recaps')).toHaveLength(1);
    expect(flattenText(tree)).not.toContain(INVITE);
  });

  test('an invitation already opened this month does not come back', async () => {
    clockAt(2026, 9, 3);
    useAppStore.setState(PRO_USER);
    await AsyncStorage.setItem('@volyume_recap_card_2026-10', 'dismissed');
    fixture(sessions(10, new Date(2026, 7, 1, 9).getTime()));
    const { tree } = await mountAnalytics({});
    expect(findByLabel(tree, 'Recaps')).toHaveLength(1);
    expect(flattenText(tree)).not.toContain('recap is ready');
  });

  test('after the first seven days of the month there is no invitation', async () => {
    clockAt(2026, 9, 20);
    useAppStore.setState(PRO_USER);
    fixture(sessions(10, new Date(2026, 7, 1, 9).getTime()));
    const { tree } = await mountAnalytics({});
    expect(findByLabel(tree, 'Recaps')).toHaveLength(1);
    expect(flattenText(tree)).not.toContain('recap is ready');
  });

  test('before recaps unlock the row keeps its "N workouts to go" lock, in the window too', async () => {
    clockAt(2026, 9, 3);
    useAppStore.setState(PRO_USER);
    fixture(sessions(4, new Date(2026, 7, 1, 9).getTime()));
    const { tree } = await mountAnalytics({});
    expect(findByLabel(tree, 'Recaps. 6 workouts to go')).toHaveLength(1);
    expect(flattenText(tree)).not.toContain('recap is ready');
  });
});

// ─── D231: the Body row is the scroll target of the focusWeightTrend arrival ─
describe('D231: arriving with focusBody scrolls the Coach screen to the Body row', () => {
  const wait = (ms) => TestRenderer.act(async () => { await new Promise((r) => setTimeout(r, ms)); });

  async function mountFocused({ focusBody, scrollRef }) {
    useAppStore.setState(PRO_USER);
    applyFixture({ db: { getAllWorkouts: threeWorkouts, getCompletedWorkoutSets: improvingTrainingSets, getAllExercises: EXERCISES }, scan: null });
    const measured = jest.fn((_inner, ok) => ok(0, 640));
    const done = jest.fn();
    const CoachProgress = require('../../components/coach/CoachProgress').default;
    let tree = null;
    await TestRenderer.act(async () => {
      tree = TestRenderer.create(
        React.createElement(CoachProgress, { navigation: makeNav(), scrollRef, focusBody, onFocusBodyDone: done }),
        { createNodeMock: () => ({ measureLayout: measured }) },
      );
    });
    currentTree = tree;
    return { tree, measured, done };
  }

  test('the Body row is measured against the scroll content, the screen scrolls to just above it, and the arrival is spent', async () => {
    const scrollTo = jest.fn();
    const inner = { inner: true };
    const scrollRef = { current: { getInnerViewRef: jest.fn(() => inner), scrollTo } };
    const { measured, done } = await mountFocused({ focusBody: true, scrollRef });
    expect(scrollTo).not.toHaveBeenCalled(); // waits for the rows to lay out
    await wait(500);
    expect(measured).toHaveBeenCalledTimes(1);
    expect(measured.mock.calls[0][0]).toBe(inner);
    expect(scrollTo).toHaveBeenCalledWith({ y: 628, animated: true });
    expect(done).toHaveBeenCalledTimes(1);
  });

  test('without the arrival nothing scrolls', async () => {
    const scrollTo = jest.fn();
    const scrollRef = { current: { getInnerViewRef: () => ({}), scrollTo } };
    const { done } = await mountFocused({ focusBody: false, scrollRef });
    await wait(500);
    expect(scrollTo).not.toHaveBeenCalled();
    expect(done).not.toHaveBeenCalled();
  });

  test('a scroll view that cannot be measured leaves the screen where it is and still spends the arrival', async () => {
    const { done } = await mountFocused({ focusBody: true, scrollRef: { current: null } });
    await wait(500);
    expect(done).toHaveBeenCalledTimes(1);
  });
});

// "Hide numbers" (D321 item 6): the figures go, what the person logs with stays.
test('Hide numbers: the Body row keeps its words and loses its figures; the gym weight stays', async () => {
  const label = async (hideNumbers) => {
    useAppStore.setState({ ...PRO_USER, userProfile: { ...PRO_USER.userProfile, hideNumbers } });
    applyFixture({ db: {
      getAllWorkouts: threeWorkouts, getCompletedWorkoutSets: improvingTrainingSets, getAllExercises: EXERCISES,
      getMorningWeights: () => Promise.resolve(morningWeights(85, 80)),
    } });
    const { tree } = await mountAnalytics({});
    return ['Body', 'Training'].map((row) => pillarRow(tree, row)[0].props.accessibilityLabel);
  };
  expect((await label(false))[0]).toMatch(/Trend \d/);
  const [body, training] = await label(true);
  expect(body).not.toMatch(/\d(?:\.\d+)?\s?(?:kg|st|lb)/);
  expect(training).toContain('85');
  restoreFixture();
  useAppStore.setState(PRO_USER);
});
