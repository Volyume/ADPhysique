/**
 * CoachOutputScreen, the Done button (F-247, LOC-855 piece 17): the REAL
 * decision screen is mounted with the REAL weekly engine and the one
 * "Done" button is read in four states.
 *
 * What it pins: the button the review of the solid-button build asked about
 * is ONE unconditional, quiet (secondary) button that leaves the screen. It
 * does not depend on the apply state of any card (the old `heroApplyPending`
 * logic is gone, and since the Coach rebuild (LOC-866) the screen's one solid
 * action is the hero Apply, so Done never reads as the main action), and it
 * is neither hidden nor re-labelled under calm mode or an open ED flag, the
 * two states the safety rules treat specially. Under both it is still the
 * way out.
 *
 * Each case also asserts a thing the screen draws differently in that state
 * (calm mode drops the food-logging figure; an open ED flag adds the safety
 * block and drops the coaching trend), so the four states are four states.
 *
 * Not covered: the visual weight of the button (render pair sheets do that),
 * and the apply buttons inside the decision card (other suites).
 */

// ─── Mock scaffold (copied from CoachProgress.stateMatrix.test.js) ─────────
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


let mockRedesign = true;
jest.mock('../../hooks/useTheme', () => ({
  __esModule: true,
  default: () => require('../../styles/theme').resolveTheme({ redesign: mockRedesign, theme: 'dark' }),
}));

global.__DEV__ = false;
if (typeof global.requestAnimationFrame === 'undefined') {
  global.requestAnimationFrame = (cb) => setTimeout(() => cb(Date.now()), 0);
  global.cancelAnimationFrame = (id) => clearTimeout(id);
}

jest.setTimeout(90_000);

const React = require('react');
const TestRenderer = require('react-test-renderer');
const useAppStore = require('../../store/useAppStore').default;
const AsyncStorage = require('@react-native-async-storage/async-storage').default;
const database = require('../../lib/database');
const { localWeekStartMs } = require('../../lib/dayKey');

const origConsoleError = console.error;
beforeAll(() => {
  console.error = (msg, ...rest) => {
    const text = typeof msg === 'string' ? msg : String(msg);
    if (/wrap.*act|environment has been torn down|Cannot log after tests|Each child in a list|react-test-renderer is deprecated|overlapping act|containing a "key" prop is being spread/i.test(text)) return;
    origConsoleError(msg, ...rest);
  };
});
afterAll(() => { console.error = origConsoleError; });

const THIS_WEEK = localWeekStartMs();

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
let patched = [];
function patch(mod, key, fn) { patched.push([mod, key, mod[key]]); mod[key] = fn; }

async function settle() {
  await TestRenderer.act(async () => {
    for (let i = 0; i < 25; i++) await Promise.resolve();
    await new Promise((r) => setImmediate(r));
    for (let i = 0; i < 20; i++) await Promise.resolve();
  });
}


const DAY_MS = 24 * 60 * 60 * 1000;

let lastNav = null;

async function mountOutput({ redesign }) {
  mockRedesign = redesign;
  const CoachOutputScreen = require('../CoachOutputScreen').default;
  const nav = makeNav();
  lastNav = nav;
  let tree = null;
  await TestRenderer.act(async () => {
    tree = TestRenderer.create(React.createElement(CoachOutputScreen, { navigation: nav, route: { params: { weekStart: THIS_WEEK }, name: 'CoachOutput' } }));
  });
  await settle();
  currentTree = tree;
  return tree;
}

async function arrangeLeanGain() {
  useAppStore.setState({
    user: { id: 'u1', email: 't@e.com', isLocal: false },
    session: { user: { id: 'u1' } },
    tier: 'pro',
    firstRunComplete: true,
    userProfile: { firstName: 'Alex', sex: 'male', weightKg: 80, heightCm: 180, age: 30, trainingPhase: 'lean_gain', goalPhase: 'mild_bulk', daysPerWeek: 4, phaseStartedAt: Date.now() - 20 * DAY_MS },
    units: 'metric',
    bodyWeightUnits: 'kg',
  });
  patch(database, 'getAllWorkouts', async () => []);
  patch(database, 'getLatestCheckin', async (_u, weekStart) => ({ weekStart, energyScore: 3, sorenessScore: 2, calsAdherence: 'yes' }));
  const weighIns = async () => Array.from({ length: 14 }, (_, i) => ({ weightKg: 80, loggedAt: Date.now() - (13 - i) * DAY_MS }));
  patch(database, 'getMorningWeightsLast14Days', weighIns);
  patch(database, 'getMorningWeights', weighIns);
  patch(database, 'getWeeklySessionStats', async () => ({ completed: 3, planned: 4, prevWeekCounts: [3, 3, 3, 3] }));
  patch(database, 'getOpenEdPatternFlag', async () => null);
  patch(database, 'getCoachOutputWeekStartsSince', async () => [THIS_WEEK - 14 * DAY_MS, THIS_WEEK - 7 * DAY_MS]);
  patch(database, 'saveCoachOutput', jest.fn(async () => {}));
}

afterEach(async () => {
  if (currentTree) {
    try { TestRenderer.act(() => { currentTree.unmount(); }); } catch (_) { /* already gone */ }
    currentTree = null;
  }
  for (const [mod, key, orig] of patched.reverse()) mod[key] = orig;
  patched = [];
  await AsyncStorage.clear();
});


const { WELLBEING_KEY } = require('../../lib/wellbeing');

function doneButtons(tree) {
  return tree.root.findAll((n) => n.props && n.props.accessibilityLabel === 'Done' && typeof n.props.onPress === 'function');
}

// What the screen draws differently in each state. Done is one constant secondary
// Button, so without these the four cases below would be one state run four times.
function textsOf(tree) {
  return tree.root
    .findAll((n) => typeof n.type === 'string' && n.type === 'Text')
    .map((n) => [].concat(n.props.children).filter((c) => typeof c === 'string' || typeof c === 'number').join(''));
}
const has = (texts, s) => texts.some((t) => t.includes(s));

// calm mode withholds the food-logging figure; an open ED flag adds the safety
// block and withholds the coaching trend and the food-logging figure too.
const STATES = {
  ordinary: (t) => {
    expect(has(t, 'Coaching trend')).toBe(true);
    expect(has(t, 'Food logged')).toBe(true);
    expect(has(t, 'Safety checks')).toBe(false);
  },
  calm: (t) => {
    expect(has(t, 'Coaching trend')).toBe(true);
    expect(has(t, 'Food logged')).toBe(false);
    expect(has(t, 'Safety checks')).toBe(false);
  },
  ed: (t) => {
    expect(has(t, 'Safety checks')).toBe(true);
    expect(has(t, 'Coaching trend')).toBe(false);
    expect(has(t, 'Food logged')).toBe(false);
  },
};

// LOC-948's load guard (mountGuards.test.js): the screen is loaded at module scope, after every mock, so no test pays
// for its module graph inside its own limit (added by the LOC-1095 combine; this suite landed on main after LOC-948).
const { preloadModuleGraph } = require('../../__tests__/mountGuards');
preloadModuleGraph(require.resolve('../CoachOutputScreen'));

describe('CoachOutputScreen: the Done button is one unconditional secondary action', () => {
  test.each([
    ['an ordinary week', {}, 'ordinary'],
    ['calm mode on', { calm: true }, 'calm'],
    ['an open ED flag', { edFlag: true }, 'ed'],
    ['calm mode and an open ED flag together', { calm: true, edFlag: true }, 'ed'],
  ])('%s: the screen is in that state, and Done is present, secondary, and leaves the screen', async (_name, { calm, edFlag }, state) => {
    await arrangeLeanGain();
    if (edFlag) {
      patch(database, 'getOpenEdPatternFlag', async () => ({ id: 'ed1', raisedAt: Date.now() - DAY_MS, clearedAt: null }));
    }
    if (calm) await AsyncStorage.setItem(WELLBEING_KEY, 'calm');
    const tree = await mountOutput({ redesign: true });
    // The state took effect on the real screen (not a state arranged and ignored).
    STATES[state](textsOf(tree));
    const found = doneButtons(tree);
    expect(found.length).toBeGreaterThan(0);
    // The outermost match is the Button itself (its host children repeat the same props).
    const button = found[0];
    expect(button.props.variant).toBe('secondary');
    expect(button.props.disabled).toBeFalsy();
    TestRenderer.act(() => { button.props.onPress(); });
    // handleClose pops to the Coach root, in every one of the four states.
    expect(lastNav.popToTop).toHaveBeenCalledTimes(1);
  });
});
