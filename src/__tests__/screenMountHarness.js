/**
 * Screen mount harness, for every Pro screen the user can reach from
 * the Hub, this test mounts the component via react-test-renderer with
 * realistic prop and store state, then flushes microtasks so useEffects
 * (data loads, prefills) run. Any synchronous render throw or unhandled
 * effect rejection that React surfaces shows up as a failed assertion
 * with the screen name in the message.
 *
 * What this catches:
 * - Import-time errors (typos in named exports, missing files)
 * - Synchronous render throws (undefined property access in JSX)
 * - State-update race that leaves a screen in an unreachable render shape
 *
 * What it does NOT catch:
 * - Native layout crashes (NaN dimensions, ViewManager bugs)
 * - Crashes during user interaction (button taps), separate harness
 * - Real DB / network paths (everything is stubbed)
 *
 * LOC-397 (roadmap P0-2): this was one 604-test file,
 * src/__tests__/screen-mount.test.js. It is now this shared harness plus one
 * file per group, src/__tests__/screen-mount.<group>.test.js, each requiring
 * this module first. Every group runs in its own Jest module registry, so a
 * failure in one cannot leave React's act() scope open for the next, and the
 * groups run in parallel. Each group file loads its screens at module scope
 * with preloadScreens, and mountScreen refuses a screen that was not loaded
 * that way; installActScopeGuard fails a test, with the cause named, when an
 * earlier test left an act() scope open. src/__tests__/mountGuards.js has the
 * evidence for both.
 */

// Bump the per-test timeout for this suite. screen-mount runs ~400
// mount/interaction cases that share a single worker under
// --runInBand; the very last tests in the file accumulate enough
// JS heap + scheduled timers from earlier renders that the
// NutritionTargetsScreen mount can take >5s on a CI runner even
// though it takes ~4s in isolation. Codex audit 2026-05-26 follow-
// up: NutritionTargetsScreen timed out on Main CI run #N.
// 15s gives 3x headroom over the default 5s without masking a
// genuine hang (test still fails if a real infinite-loop / never-
// resolving promise lands).
//
// LOC-397: the budget is unchanged. The timeouts that still hit it
// (NutritionTargetsScreen 21 s, the D219 logger tests 80 s) were the first
// require() of each screen's import graph counted inside the test, not the
// mount: screens now load at module scope (preloadScreens below,
// src/__tests__/mountGuards.js).
//
// LOC-426 (the lead's ruling on card 26b8f79d): the 15 s budget is now
// processor time, checked when each test ends (installProcessorBudget
// below); on the shared server wall time ran up to 5.3 times processor
// time, so a 15 s wall limit failed tests that used 2 to 6 s. The Jest
// timer is only a hang backstop: 15 s times the worst measured ratio.
const { hangBackstopMs, SCREEN_MOUNT_CPU_BUDGET_MS } = require('./mountGuards');
jest.setTimeout(hangBackstopMs(SCREEN_MOUNT_CPU_BUDGET_MS));

// NO { virtual: true } on any mock of an installed module in this file.
// A virtual mock on a RESOLVABLE module poisons Jest's worker-level
// resolver cache: every suite that runs AFTER this one in the same
// process then fails to intercept that module with its own jest.mock —
// the module resolves through the stale virtual marker and comes back
// undefined. Under the release gate's --runInBand the whole suite is one
// process, so this file (which mounts every screen and mocks the widest
// module surface in the repo) deterministically broke the ShareCard
// press tests on CI while parallel local runs mostly dodged it (Wave 4,
// 2026-07-02). virtual is only for modules that do NOT resolve, and this
// file mocks none of those.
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
    DAILY: 'daily',
    WEEKLY: 'weekly',
    YEARLY: 'yearly',
    DATE: 'date',
    TIME_INTERVAL: 'timeInterval',
    CALENDAR: 'calendar',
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
    // __esModule matters: without it Babel's interop hands `import Svg
    // from 'react-native-svg'` the whole mock object (an invalid element
    // type), not the default component below.
    __esModule: true,
    Svg: mk('Svg'), Path: mk('Path'), G: mk('G'), Circle: mk('Circle'),
    Rect: mk('Rect'), Line: mk('Line'), Text: mk('Text'), Defs: mk('Defs'),
    LinearGradient: mk('LinearGradient'), Stop: mk('Stop'), ClipPath: mk('ClipPath'),
    default: mk('Svg'),
  };
});

// react-native-reanimated is mocked globally via __mocks__/react-native-
// reanimated.js (auto-applied by Jest), so no per-file mock is needed here.

jest.mock('react-native-webview', () => {
  const React = require('react');
  return { WebView: props => React.createElement('WebView', props), default: props => React.createElement('WebView', props) };
});

jest.mock('react-native-gesture-handler', () => {
  const React = require('react');
  const passthrough = name => props => React.createElement(name, props, props.children);
  // Gesture builder: every method is chainable and returns the same stub, so
  // VolyumeChart's Gesture.Pan().activateAfterLongPress(300).onBegin(...)... chain
  // resolves to a harmless object under test.
  const gestureStub = new Proxy({}, { get: () => () => gestureStub });
  return {
    GestureHandlerRootView: passthrough('GHRoot'),
    GestureDetector: passthrough('GestureDetector'),
    // Native: the share screen hands its page scroll to the gesture system
    // (2026-09-26) so a drag on the photo never scrolls the page.
    Gesture: {
      Pan: () => gestureStub, Tap: () => gestureStub, LongPress: () => gestureStub,
      Pinch: () => gestureStub, Native: () => gestureStub, Simultaneous: () => gestureStub,
    },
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
  useFocusEffect: jest.fn(),
  useIsFocused: () => true,
  useScrollToTop: jest.fn(),
  NavigationContainer: ({ children }) => children,
  StackActions: { popToTop: jest.fn(), replace: jest.fn(), push: jest.fn() },
  CommonActions: { navigate: jest.fn(), reset: jest.fn() },
}));

// Toast hook used by some screens. Returns a no-op show fn.
jest.mock('../components/Toast', () => {
  const React = require('react');
  return {
    useToast: () => ({ show: jest.fn(), hide: jest.fn() }),
    ToastProvider: ({ children }) => children,
    default: props => React.createElement('Toast', props),
  };
});

// Feedback hook surfaces a feedback sheet. Stubbed so screens that
// open it on render don't crash.
jest.mock('../components/FeedbackSheet', () => {
  const React = require('react');
  return {
    useFeedback: () => ({ open: jest.fn(), close: jest.fn() }),
    FeedbackProvider: ({ children }) => children,
    default: props => React.createElement('FeedbackSheet', props),
  };
});

// Components that wrap react-native-svg or Skia: stubbed so we don't
// need every drawing primitive to be mocked deeply. __esModule:true is
// required so babel's default-export interop returns the function, not
// the whole module wrapper.
jest.mock('../components/BodyDiagramHeatmap', () => {
  const React = require('react');
  return { __esModule: true, default: props => React.createElement('BodyDiagramHeatmap', props) };
});

jest.mock('../components/GradientCard', () => {
  const React = require('react');
  return { __esModule: true, default: props => React.createElement('GradientCard', props, props.children) };
});

// Local native modules, referenced by package.json file: deps.
jest.mock('rest-timer-live', () => ({ start: jest.fn(), stop: jest.fn(), update: jest.fn() }));
jest.mock('live-activity', () => ({ start: jest.fn(), stop: jest.fn(), update: jest.fn() }));

// __DEV__ is a Metro-injected global in real RN bundles; jest's node
// env doesn't have it. Set it before screens load so any code that
// reads __DEV__ in module scope doesn't blow up.
global.__DEV__ = false;

// rAF is browser-native but Node doesn't have it. RN provides it via
// the runtime polyfill. Match RN's behavior: fire on next macrotask.
if (typeof global.requestAnimationFrame === 'undefined') {
  global.requestAnimationFrame = (cb) => setTimeout(() => cb(Date.now()), 0);
  global.cancelAnimationFrame = (id) => clearTimeout(id);
}

const path = require('path');
const React = require('react');
const TestRenderer = require('react-test-renderer');
const {
  preloadModuleGraph,
  assertPreloaded,
  installActScopeGuard,
  installProcessorBudget,
  createCommitCounter,
} = require('./mountGuards');

// LOC-397: a test that outlives its budget keeps running inside act(); with
// React 19 that can pin the act() depth above 0 for the rest of the file, and
// then every mount renders nothing. Fail each later test with that cause
// named rather than let it read an empty tree (mountGuards.js).
installActScopeGuard(React, TestRenderer);

// LOC-426: every test in the screen-mount suites has a 15 s processor
// budget, except the seven that carry a measured budget of their own
// (mountGuards.js, sections 3 and 4).
installProcessorBudget(SCREEN_MOUNT_CPU_BUDGET_MS);

// Load each named screen (src/screens/<name>.js) and the modules it requires
// lazily, at module scope, so the first test to mount it does not pay for the
// import graph inside its 15 s budget. Called by each group file before its
// tests; mountScreen refuses a screen that did not come through here.
function preloadScreens(names) {
  for (const name of names) preloadModuleGraph(path.join(__dirname, '../screens', name));
}

// Hydrate the store with a realistic logged-in Pro user shape so screens
// that read user/tier/userProfile don't bail early. Using getState/setState
// because hooks aren't available outside React's render cycle.
const useAppStore = require('../store/useAppStore').default;

// Silence console.error globally so act warnings don't dominate the
// jest output. We still capture errors per-mount via mountScreen.
const origConsoleError = console.error;
beforeAll(() => {
  console.error = (msg, ...rest) => {
    const text = typeof msg === 'string' ? msg : String(msg);
    if (/wrap.*act|environment has been torn down|Cannot log after tests|Each child in a list|react-test-renderer is deprecated/i.test(text)) return;
    origConsoleError(msg, ...rest);
  };
});
afterAll(() => { console.error = origConsoleError; });

beforeEach(() => {
  // We call setState outside React; the act warning gets emitted by
  // any subscribers. We suppress those warnings via the global
  // console.error filter above.
  useAppStore.setState({
    user: { id: '901aeb17-b8f5-43b7-b0e7-b5375aaa68c4', email: 'test@example.com', isLocal: false },
    session: { user: { id: '901aeb17-b8f5-43b7-b0e7-b5375aaa68c4' } },
    tier: 'pro',
    firstRunComplete: true,
    userProfile: { firstName: 'Test', goal: 'lean_gain', trainingFocus: 'hypertrophy', units: 'metric' },
    activeWorkout: null,
    workoutExercises: [],
    accessibility: { reduceMotion: false, higherContrast: false, largerText: false },
    accessibilityLoaded: true,
  });
});

// Build a complete navigation prop. Some screens call methods we'd
// otherwise miss (getParent, addListener returning a cleanup, etc.)
// so we provide the whole surface.
function makeNav() {
  const nav = {
    navigate: jest.fn(),
    goBack: jest.fn(),
    replace: jest.fn(),
    push: jest.fn(),
    pop: jest.fn(),
    popToTop: jest.fn(),
    reset: jest.fn(),
    setOptions: jest.fn(),
    setParams: jest.fn(),
    dispatch: jest.fn(),
    addListener: jest.fn(() => () => {}),
    removeListener: jest.fn(),
    canGoBack: jest.fn(() => true),
    isFocused: jest.fn(() => true),
    getId: jest.fn(() => 'test-route'),
    getState: jest.fn(() => ({ routes: [], index: 0 })),
  };
  nav.getParent = jest.fn(() => nav);
  return nav;
}

// Every tree that mountScreen creates is registered here. The top-
// level afterEach unmounts the whole batch so dangling setTimeout /
// setInterval / subscription cleanup runs even when the per-test
// caller forgets to call unmountTree explicitly. Closes the open-
// handle leak that forced --forceExit on the Jest CLI (HomeScreen
// queues two setTimeout()s in a useEffect with a clearTimeout
// cleanup; the cleanup only runs on unmount).
const _trackedTrees = new Set();

// LOC-397 and LOC-426 (the lead's rulings of 16 and 17 Nov 2026): the few
// tests whose real work needs more than the 15 s budget carry a measured
// processor-time budget of their own, and count the commits of the screen
// under test so that a budget cannot hide a loop. Given a counter (createCommitCounter, src/__tests__/
// mountGuards.js), mountScreen wraps the screen in a React.Profiler and the
// tap helpers below tell the counter after every tap.
async function mountScreen(Screen, props = {}, { commitCounter, allowBlank = false } = {}) {
  assertPreloaded(Screen, `Screen ${Screen?.displayName || Screen?.name || '(anonymous)'}`);
  const errors = [];
  const origErr = console.error;
  console.error = (msg, ..._rest) => {
    const text = typeof msg === 'string' ? msg : String(msg);
    // Filter out React's act() advisory, it's noise during mount
    // tests, not a real failure signal. Likewise filter out the
    // "test environment torn down" warnings that fire when an
    // unawaited useEffect lands after a test completes.
    if (/wrap.*act|environment has been torn down|Cannot log after tests|Each child in a list|Function components cannot be given refs|forwardRef|inside StrictMode|react-test-renderer is deprecated/i.test(text)) return;
    errors.push(text);
  };
  let tree = null;
  try {
    await TestRenderer.act(async () => {
      const element = React.createElement(Screen, {
        navigation: makeNav(),
        route: { params: {}, name: 'Test' },
        ...props,
      });
      tree = TestRenderer.create(
        commitCounter
          ? React.createElement(React.Profiler, { id: commitCounter.label, onRender: commitCounter.onRender }, element)
          : element,
      );
    });
    if (tree) _trackedTrees.add(tree);
    // Flush microtasks + one macrotask so async useEffects run.
    // Chained loadFoo() patterns mostly settle in 10-15 microtasks
    // plus the macrotask boundary that AsyncStorage/DB mocks
    // resolve on.
    await TestRenderer.act(async () => {
      for (let i = 0; i < 15; i++) await Promise.resolve();
      await new Promise(r => setImmediate(r));
      for (let i = 0; i < 10; i++) await Promise.resolve();
    });
    // F-378 (LOC-873): a screen that renders nothing has no controls to bash and no
    // text to read, so every tap, fuzz and form pass over it finds zero failures and
    // "passes" without having checked anything: a blank screen looked green. The
    // harness refuses to hand such a tree to a test. A test that really means to mount
    // a blank state says so with { allowBlank: true } and asserts the blank itself.
    if (!allowBlank) assertRenderedSomething(tree, Screen);
  } finally {
    console.error = origErr;
  }
  return { tree, errors };
}

/**
 * Throws when a mounted screen's tree is empty (no tree, or `toJSON()` is null).
 * @param {object|null} tree what TestRenderer.create returned
 * @param {Function} Screen the screen, for the message
 */
function assertRenderedSomething(tree, Screen) {
  const name = Screen?.displayName || Screen?.name || '(anonymous screen)';
  const json = tree ? tree.toJSON() : null;
  if (json === null || json === undefined || (Array.isArray(json) && json.length === 0)) {
    throw new Error(
      `${name} rendered nothing (an empty tree). A tap, fuzz or form pass over a blank screen finds ` +
      'no failures because there is nothing to press, so it would pass without checking anything (F-378). ' +
      'Fix the screen or its seed state; a test that means to mount a blank state passes { allowBlank: true }.',
    );
  }
}

/**
 * Loads a screen module for a screen-mount test, and throws when it cannot be
 * loaded or has no default export. These tests used to `catch (_) { return; }`
 * on a failed require, so a screen that stopped loading passed silently.
 * @param {string} screenName file name under src/screens, without the extension
 */
function requireScreen(screenName) {
  let mod;
  try {
    mod = require(`../screens/${screenName}`);
  } catch (e) {
    throw new Error(`Import failed for ${screenName}: ${e && e.message}`);
  }
  if (!mod || !mod.default) throw new Error(`No default export from ${screenName}`);
  return mod.default;
}

// Tear down the rendered tree so dangling effects don't bleed into the
// next test's assertions. Call this in afterEach when you've stashed
// the tree at the test scope. Safe to call twice; the second call is
// a no-op once the tree leaves _trackedTrees.
function unmountTree(tree) {
  if (!tree) return;
  try { TestRenderer.act(() => { tree.unmount(); }); } catch (_) {}
  _trackedTrees.delete(tree);
}

afterEach(() => {
  for (const tree of _trackedTrees) {
    try { TestRenderer.act(() => { tree.unmount(); }); } catch (_) {}
  }
  _trackedTrees.clear();
});

// ─── Button-bashing helpers ──────────────────────────────────────────────

// Walk the test-renderer tree and collect every node that looks
// tappable. We rely on the type names from the RN mock (TouchableOpacity,
// Pressable, etc.), not on instanceof, so this works against the mocked
// renderer output.
function collectTappables(tree) {
  const out = [];
  function visit(node) {
    if (!node) return;
    if (typeof node === 'string' || typeof node === 'number') return;
    const t = node.type;
    if (typeof t === 'string' && /Touchable|Pressable|Switch/i.test(t) && node.props?.onPress) {
      out.push(node);
    }
    const children = node.children;
    if (Array.isArray(children)) children.forEach(visit);
    else if (children && typeof children === 'object') visit(children);
  }
  const root = tree.toJSON();
  if (Array.isArray(root)) root.forEach(visit); else visit(root);
  return out;
}

// Bash every tappable on the screen and report any callback that throws.
// We swallow per-tap errors so one bad button doesn't stop the sweep.
async function bashTappables(tree) {
  const failures = [];
  const tappables = collectTappables(tree);
  for (let i = 0; i < tappables.length; i++) {
    const node = tappables[i];
    try {
      await TestRenderer.act(async () => {
        node.props.onPress?.();
        await Promise.resolve();
      });
    } catch (e) {
      failures.push({
        index: i,
        label: node.props.accessibilityLabel ?? node.props.testID ?? node.props.children?.toString?.()?.slice(0, 40) ?? '(no label)',
        error: e.message,
        stack: (e.stack || '').split('\n').slice(1, 4).join(' | '),
      });
    }
  }
  return { count: tappables.length, failures };
}

// Collect every TextInput node so we can pump text into it.
function collectTextInputs(tree) {
  const out = [];
  function visit(node) {
    if (!node || typeof node === 'string' || typeof node === 'number') return;
    if (typeof node.type === 'string' && /TextInput/i.test(node.type) && node.props?.onChangeText) {
      out.push(node);
    }
    const c = node.children;
    if (Array.isArray(c)) c.forEach(visit); else if (c && typeof c === 'object') visit(c);
  }
  const root = tree.toJSON();
  if (Array.isArray(root)) root.forEach(visit); else visit(root);
  return out;
}

// Pump a sequence of values through each TextInput. The values are
// designed to hit common input edge cases: empty, zero, very large,
// negative, decimal, non-numeric.
async function bashTextInputs(tree) {
  const failures = [];
  const inputs = collectTextInputs(tree);
  const stress = ['', '0', '999999', '-5', '1.5', 'abc', '   ', '0.000001'];
  for (const node of inputs) {
    for (const v of stress) {
      try {
        await TestRenderer.act(async () => {
          node.props.onChangeText?.(v);
          await Promise.resolve();
        });
      } catch (e) {
        failures.push({
          input: node.props.placeholder ?? node.props.accessibilityLabel ?? '(no label)',
          value: v,
          error: e.message,
        });
      }
    }
  }
  return { count: inputs.length, failures };
}

// ─── Shared by more than one group (moved from between the groups; the tests
// themselves are in src/__tests__/screen-mount.<group>.test.js) ─────────────

// ─── Mass screen sweep ─────────────────────────────────────────────────────
//
// Mount every Pro-reachable screen and click every touchable. Catches
// crashes that would only surface when a user actually drives the app.
// Skipped screens are ones that need props we can't easily mock (e.g.
// WorkoutSummaryScreen reads route.params populated by the finish flow).

// D231 (app layout rework, batch 4): AnalyticsScreen is retired. Its rows live in
// components/coach/CoachProgress.js, which YouScreen (swept below) draws, so the
// Coach screen's sweep entries and the targeted Progress tests further down cover
// them.
const SCREENS_TO_SWEEP = [
  'BlockReflectionScreen',
  'BodyMetricsScreen',
  'BuildWorkoutScreen',
  'CoachHeldHistoryScreen',
  'CoachOutputScreen',
  'CoachReviewScreen',
  'CoachingRemindersScreen',
  'ConsistencyScreen',
  'DebugLogScreen',
  // FirstRunScreen and FreeStarterScreen were deleted (founder decision:
  // Volyume is fully free, no Free/Pro split; ProOnboardingScreen's
  // six-step wizard is now the ONE setup path for every user).
  'GoalChangeSummaryScreen',
  'HomeScreen',
  'ImportScreen',
  'LiftProgressScreen',
  'MealPlanScreen',
  'LoginScreen',
  'ManualBuilderScreen',
  'MesocycleBuilderScreen',
  'MethodologyScreen',
  'NotificationSettingsScreen',
  'NutritionEducationScreen',
  'NutritionTargetsScreen',
  'PlanLibraryScreen',
  'PlansScreen',
  'PlanUpdateScreen',
  'PrivacyPolicyScreen',
  'ProGoalSetupScreen',
  'ProOnboardingScreen',
  'ProSetupCompleteScreen',
  'ProUpgradeScreen',
  'SettingsScreen',
  'SettingsAccountScreen',
  'SettingsSignInMethodsScreen',
  'SetNewPasswordScreen',
  'SettingsProfileScreen',
  'SettingsCoachingScreen',
  'SettingsDisplayScreen',
  'SettingsDataScreen',
  'SettingsPrivacyScreen',
  'SettingsAboutScreen',
  'SnapshotsScreen',
  'SubscriptionPolicyScreen',
  'VolumeHeatmapScreen',
  'WeeklyCheckInScreen',
  'WelcomeScreen',
  'WellbeingCheckScreen',
  'YouScreen',
  'WorkoutHistoryScreen',
  'YearOfLiftsScreen',
];

// Four state shapes worth running each screen against. Real users
// arrive in one of these and the screen has to render something sane
// in each one rather than crash.
const STATE_VARIANTS = [
  {
    name: 'pro+loaded',
    state: {
      user: { id: 'u-pro', email: 't@e.com', isLocal: false },
      session: { user: { id: 'u-pro' } },
      tier: 'pro',
      firstRunComplete: true,
      userProfile: { firstName: 'Test', goal: 'lean_gain', trainingFocus: 'hypertrophy', units: 'metric' },
    },
  },
  {
    name: 'pro+empty-profile',
    state: {
      user: { id: 'u-pro', email: 't@e.com', isLocal: false },
      session: { user: { id: 'u-pro' } },
      tier: 'pro',
      firstRunComplete: true,
      userProfile: {},
    },
  },
  {
    name: 'free+no-profile',
    state: {
      user: { id: 'u-free', email: 't@e.com', isLocal: false },
      session: { user: { id: 'u-free' } },
      tier: 'free',
      firstRunComplete: true,
      userProfile: null,
    },
  },
  {
    name: 'local-only',
    state: {
      user: { id: 'u-local', isLocal: true },
      session: null,
      tier: 'free',
      firstRunComplete: true,
      userProfile: { firstName: 'Local' },
    },
  },
];

// ─── Fuzz: random tap chains ─────────────────────────────────────────────
//
// Pick N random touchables on a screen and fire them in sequence. Repeats
// across multiple seeds to surface ordering-sensitive bugs (e.g. tapping
// A then B leaves state where B's onPress crashes).

function seedRand(seed) {
  // Mulberry32, deterministic, good enough for jest.
  return function () {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

async function fuzzTapChain(tree, depth, rand, commitCounter = null) {
  const failures = [];
  for (let i = 0; i < depth; i++) {
    const tappables = collectTappables(tree);
    if (!tappables.length) return failures;
    const node = tappables[Math.floor(rand() * tappables.length)];
    try {
      await TestRenderer.act(async () => {
        node.props.onPress?.();
        await Promise.resolve();
      });
    } catch (e) {
      failures.push({
        step: i,
        label: node.props.accessibilityLabel ?? '(no label)',
        error: e.message,
      });
    }
    if (commitCounter) commitCounter.afterTap();
  }
  return failures;
}

// ─── Form-driven screens: interleaved text input + tap ─────────────────
//
// Many bugs only surface when a user fills inputs then taps a button.
// This is more aggressive than the original input-stress: for each
// screen that has inputs, pump values into every input then tap every
// button, then re-pump, re-tap, repeat 3 cycles.

async function interleavedFormBash(tree, cycles = 3) {
  const failures = [];
  const inputValues = ['10', '50', '25', '100', ''];
  for (let cycle = 0; cycle < cycles; cycle++) {
    const inputs = collectTextInputs(tree);
    for (let i = 0; i < inputs.length; i++) {
      try {
        await TestRenderer.act(async () => {
          inputs[i].props.onChangeText?.(inputValues[(i + cycle) % inputValues.length]);
          await Promise.resolve();
        });
      } catch (e) {
        failures.push({ cycle, kind: 'input', index: i, error: e.message });
      }
    }
    const taps = collectTappables(tree);
    for (let i = 0; i < taps.length; i++) {
      try {
        await TestRenderer.act(async () => {
          taps[i].props.onPress?.();
          await Promise.resolve();
        });
      } catch (e) {
        failures.push({ cycle, kind: 'tap', index: i, label: taps[i].props.accessibilityLabel ?? '(no label)', error: e.message });
      }
    }
  }
  return failures;
}

// ─── Tap-then-re-render: catches crashes that surface on re-mount ────────
//
// Many bugs only fire on the SECOND render after a tap mutated state.
// This pass: tap every touchable, then re-collect the tree's tappables
// (catches new buttons that appeared after the tap) and bash those too.

async function bashTwoLevels(tree, commitCounter = null) {
  const failures = [];
  const firstPass = collectTappables(tree);
  for (let i = 0; i < firstPass.length; i++) {
    const node = firstPass[i];
    try {
      await TestRenderer.act(async () => {
        node.props.onPress?.();
        await Promise.resolve();
        await Promise.resolve();
      });
    } catch (e) {
      failures.push({
        depth: 1, index: i,
        label: node.props.accessibilityLabel ?? '(no label)',
        error: e.message,
      });
    }
    if (commitCounter) commitCounter.afterTap();
    // After the tap, re-collect and bash any newly-visible touchables.
    const secondPass = collectTappables(tree);
    for (let j = 0; j < secondPass.length; j++) {
      try {
        await TestRenderer.act(async () => {
          secondPass[j].props.onPress?.();
          await Promise.resolve();
        });
      } catch (e) {
        failures.push({
          depth: 2, primary: i, follow: j,
          label: secondPass[j].props.accessibilityLabel ?? '(no label)',
          error: e.message,
        });
      }
      if (commitCounter) commitCounter.afterTap();
    }
  }
  return { firstCount: firstPass.length, failures };
}

// ─── Accessibility mode variants ────────────────────────────────────────
//
// Reduce Motion + Higher Contrast + Larger Text are all user-toggleable.
// Each rebakes StyleSheets and changes some component branches. Mount
// every screen against each combination to catch crashes that only fire
// under accessibility overrides.

const A11Y_VARIANTS = [
  { name: 'rm-on', accessibility: { reduceMotion: true, higherContrast: false, largerText: false } },
  { name: 'hc-on', accessibility: { reduceMotion: false, higherContrast: true, largerText: false } },
  { name: 'lt-on', accessibility: { reduceMotion: false, higherContrast: false, largerText: true } },
  { name: 'all-on', accessibility: { reduceMotion: true, higherContrast: true, largerText: true } },
];

// ─── Rapid double-tap stress on critical buttons ─────────────────────────
//
// Beta testers WILL mash buttons. We simulate that by tapping every
// touchable five times in rapid succession with no state flush. Should
// catch any onPress handler that doesn't guard against re-entrance.

async function bashTappablesRapid(tree, repeats = 5) {
  const failures = [];
  const tappables = collectTappables(tree);
  for (let i = 0; i < tappables.length; i++) {
    const node = tappables[i];
    try {
      await TestRenderer.act(async () => {
        for (let r = 0; r < repeats; r++) node.props.onPress?.();
        await Promise.resolve();
      });
    } catch (e) {
      failures.push({
        index: i,
        label: node.props.accessibilityLabel ?? '(no label)',
        error: e.message,
      });
    }
  }
  return { count: tappables.length, failures };
}

module.exports = {
  React,
  TestRenderer,
  useAppStore,
  preloadScreens,
  createCommitCounter,
  hangBackstopMs,
  makeNav,
  mountScreen,
  requireScreen,
  assertRenderedSomething,
  unmountTree,
  collectTappables,
  bashTappables,
  collectTextInputs,
  bashTextInputs,
  SCREENS_TO_SWEEP,
  STATE_VARIANTS,
  seedRand,
  fuzzTapChain,
  interleavedFormBash,
  bashTwoLevels,
  A11Y_VARIANTS,
  bashTappablesRapid,
};
