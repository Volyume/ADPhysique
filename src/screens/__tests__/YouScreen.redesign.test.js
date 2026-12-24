/**
 * YouScreen (the Coach home) on the redesigned path, LOC-742 plan Step 8:
 * the REAL screen mounted with the redesign palette (the same `resolveTheme`
 * the app uses, with the explicit `redesign` override; the flag itself stays
 * off in production and every older suite runs with it off).
 *
 * What this pins, written to fail against the old Coach screen:
 *   1. Review item 26: Coach holds NO Progress statistics. The two Progress
 *      sections ("Your progress", "Looking back") and their rows are gone;
 *      one "Progress" row opens the Progress tab, and its line names only what
 *      that tab shows. The line fails closed: the quiet words ("Training and
 *      recovery", no "body" or "photos") under calm mode, an open ED flag, a
 *      positive screening score and a failed read, exactly the states in which
 *      the Body figure and the Progress photos row are withheld (S15).
 *   2. Review items 28 and 46: ONE check-in prompt, a plain row. No amber
 *      banner, no "Start check-in" link, no second row repeating it.
 *   3. Review item 27: Community sits in "Community and settings", not under
 *      "Safety checks"; the profile line (S8) is the neutral "Account,
 *      settings and privacy"; the header gear is gone with it.
 *   4. Suggestion S7: "Injuries and limitations" only when one is recorded.
 *   5. The status block: "View coaching review" opens CoachReview and states no
 *      verdict about the person's training.
 *
 * RE-PINNED (LOC-866, LOC-855 piece 9, owner brief section 7): the owner asked for the approved Coach
 * (Approved-Coach.png) back, so (1) the Progress shortcut is REMOVED (Progress is its own tab; the old
 * "one Progress row" pins now pin its absence, and the withholds those pins guarded now live on the
 * status block's verdict: neutral under calm, an open flag, a positive screening score, a failed read);
 * (2) the check-in row is a panel row whose line is its real status ("Check-in is open", "Due in N days");
 * (5) the status block reads the approved "Current training status" verdict from the saved decision, and
 * states none whenever the state is not known to be clear. "Your profile" / "Community" targets unchanged.
 *
 * Safety, floors, gates and the withheld figures are not changed by this
 * screen; the weekly-check-in copy it reads (buildPendingCoachCopy) is the
 * same function the old path uses.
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

jest.setTimeout(20_000);

const React = require('react');
const TestRenderer = require('react-test-renderer');
const useAppStore = require('../../store/useAppStore').default;
const AsyncStorage = require('@react-native-async-storage/async-storage').default;
const database = require('../../lib/database');
const { WELLBEING_KEY } = require('../../lib/wellbeing');

// LOC-1093: load YouScreen and the modules it requires lazily here, while Jest
// collects the file, not inside the first test's 20 s budget. mountCoach required
// it lazily, so on a cold transform cache the first test paid the whole Coach
// graph. After every mock above (src/__tests__/mountGuards.js).
const { preloadModuleGraph, assertPreloaded } = require('../../__tests__/mountGuards');
preloadModuleGraph(require.resolve('../YouScreen'));
const { localWeekStartMs } = require('../../lib/dayKey');
const { PHASE_LABELS } = require('../../lib/coachingGoals');
const { COMMUNITY_TARGET } = require('../../lib/coachHomeCopy');

const origConsoleError = console.error;
beforeAll(() => {
  console.error = (msg, ...rest) => {
    const text = typeof msg === 'string' ? msg : String(msg);
    if (/wrap.*act|environment has been torn down|Cannot log after tests|Each child in a list|react-test-renderer is deprecated/i.test(text)) return;
    origConsoleError(msg, ...rest);
  };
});
afterAll(() => { console.error = origConsoleError; });

const DAY = 24 * 60 * 60 * 1000;
const THIS_WEEK = localWeekStartMs();
const LAST_WEEK = THIS_WEEK - 7 * DAY;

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

async function mountCoach({ route = { params: {} }, nav = makeNav(), options } = {}) {
  const YouScreen = require('../YouScreen').default;
  assertPreloaded(YouScreen, 'YouScreen');
  let tree = null;
  await TestRenderer.act(async () => {
    tree = TestRenderer.create(React.createElement(YouScreen, { navigation: nav, route }), options);
  });
  await settle();
  currentTree = tree;
  return { tree, nav };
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

function flattenText(tree) {
  const out = [];
  (function visit(node) {
    if (node == null) return;
    if (Array.isArray(node)) { node.forEach(visit); return; }
    if (typeof node === 'string' || typeof node === 'number') { out.push(String(node)); return; }
    const c = node.children;
    if (Array.isArray(c)) c.forEach(visit); else if (c) visit(c);
  })(tree.toJSON());
  return out.join(' ');
}

const pressables = (tree) => tree.root.findAll(
  (n) => typeof n.type === 'string' && typeof n.props?.accessibilityLabel === 'string' && typeof n.props?.onPress === 'function',
);
const byLabel = (tree, matcher) => pressables(tree).filter((n) => (
  matcher instanceof RegExp ? matcher.test(n.props.accessibilityLabel) : n.props.accessibilityLabel === matcher
));
function press(tree, matcher) {
  const nodes = byLabel(tree, matcher);
  expect(nodes.length).toBeGreaterThan(0);
  TestRenderer.act(() => { nodes[0].props.onPress(); });
}

const USER = {
  user: { id: 'u1', email: 't@e.com', isLocal: false },
  session: { user: { id: 'u1' } },
  tier: 'pro',
  firstRunComplete: true,
  userProfile: { firstName: 'Alex' },
  units: 'metric',
  bodyWeightUnits: 'kg',
};

// First weigh-in ten days ago (the five days of data are met) and three distinct
// mornings in the current Monday week (the three weigh-ins are met). The window
// has no upper bound, so a Monday run still counts them: the fixtures hold on
// every weekday.
function weighIns() {
  const out = [{ weightKg: 80, loggedAt: Date.now() - 10 * DAY }];
  for (let k = 0; k < 3; k++) out.push({ weightKg: 80, loggedAt: THIS_WEEK + k * DAY + 8 * 3600000 });
  return out;
}

const output = (weekStart, extra = {}) => ({ weekStart, hasEnoughData: true, ...extra });
const checkin = (weekStart) => ({ weekStart, energyScore: 3 });

// Item 20 (founder 24 Dec 2026): the Goal lock row shows only for the aggressive cut, so a test that pins it has one.
const FAST_CUT = { goal: 'aggressive_cut', phase: 'Lose weight (fast)', targetKcal: 1900 };

async function arrange({
  history = [], checkins = [], checkinDay = new Date().getDay(), wellbeing = null, edFlag = null,
  profile = {}, readFails = false, targets = null,
} = {}) {
  useAppStore.setState({ ...USER, userProfile: { ...USER.userProfile, ...profile } });
  await AsyncStorage.setItem('@volyume_notification_prefs', JSON.stringify({ checkinDay }));
  if (wellbeing) await AsyncStorage.setItem(WELLBEING_KEY, wellbeing);
  patch(database, 'getAllWorkouts', async () => []);
  patch(database, 'getCoachOutputHistory', async () => history);
  patch(database, 'getLatestCheckin', async (_userId, weekStart) => {
    if (readFails) throw new Error('db down');
    return checkins.find((c) => Number(c.weekStart) === Number(weekStart)) ?? null;
  });
  patch(database, 'getMorningWeightsLast14Days', async () => weighIns());
  patch(database, 'getOpenEdPatternFlag', async () => edFlag);
  patch(database, 'getNutritionTargets', async () => targets);
}



const flat = (tree) => flattenText(tree);


// LOC-1115: unmount every tree when its test ends, so a mounted tree cannot slow the tests after it.
require('../../__tests__/helpers/autoUnmount').installAutoUnmount();

// LOC-1118 (owner brief section 7, R171 and R230): Progress is its own tab, so Coach carries no row that only
// opens it, and none of Progress's figures or its photos and body words (S15: nothing on Coach says "body" or
// "photos" under calm mode, an open ED flag, a positive screening score or a failed read).
describe('Coach home: no Progress shortcut and no Progress figures (owner brief section 7, R171, R230)', () => {
  test('the Progress row and the Progress sections are gone', async () => {
    await arrange({ profile: { trainingPhase: Object.keys(PHASE_LABELS)[0], daysPerWeek: 4 } });
    const { tree } = await mountCoach();
    const text = flat(tree);
    for (const gone of ['Your progress', 'Looking back', 'Consistency', 'Recaps', 'Year of lifts', 'Progress photos', 'Recovery', 'Training, body, photos and recovery', 'Training and recovery']) {
      expect({ gone, present: text.includes(gone) }).toEqual({ gone, present: false });
    }
    expect(byLabel(tree, /^Progress/)).toHaveLength(0);
  });

  test.each([
    ['normal', {}],
    ['calm mode', { wellbeing: 'calm' }],
    ['an open ED flag', { edFlag: { id: 'f1', userId: 'u1' } }],
    ['a positive screening score', { profile: { scoffScore: 3 } }],
    ['a failed read', { history: [output(LAST_WEEK)], checkins: [checkin(LAST_WEEK)], readFails: true }],
  ])('%s: no body figure or photos word is anywhere on Coach', async (_name, opts) => {
    await arrange(opts);
    const { tree } = await mountCoach();
    const text = flat(tree);
    expect(text).not.toMatch(/\bkg\b|\bst\b|\blb\b/);
    expect(text).not.toMatch(/photos/i);
    expect(text).not.toMatch(/\bbody\b/i);
  });
});

// ─── 1b. The row lines, one short line each (LOC-1118, R173 and R232) ─────
describe('Coach home: the row lines are one short line each', () => {
  test('Your week, Nutrition targets, Goal lock and Wellbeing check carry the short sentences, not the long ones', async () => {
    await arrange({ targets: FAST_CUT });
    const { tree } = await mountCoach();
    const text = flat(tree);
    for (const line of [
      'Training, eating and weigh-ins in one place.',
      'Calories, protein, carbs and fat.',
      'Holds your calories if a cut gets too fast.',
      'Update your answers.',
    ]) expect({ line, present: text.includes(line) }).toEqual({ line, present: true });
    for (const long of ["Your training, eating, weigh-ins and your coach's decision, in one place.", 'and why they are set where they are', 'Set the conservative limit', 'Update the questions behind']) {
      expect({ long, present: text.includes(long) }).toEqual({ long, present: false });
    }
  });
});

// ─── 2. One check-in prompt ───────────────────────────────────────────────
describe('Coach home, redesigned: one plain check-in row (items 28 and 46)', () => {
  test('when the check-in is open there is one row, no banner and no "Start check-in" link', async () => {
    await arrange({ checkinDay: new Date().getDay() });
    const { tree, nav } = await mountCoach();
    const text = flat(tree);
    // Re-pinned 2026-12-20 (design round 4, Z-003): the primary "Do your weekly check-in" is the one door; the row that opened
    // the same action is gone.
    expect(text).toContain('Do your weekly check');
    expect(text).not.toMatch(/Start check-in/);
    expect(byLabel(tree, /^Weekly check-in/)).toHaveLength(0);
    press(tree, /^Do your weekly check-in/);
    expect(nav.navigate).toHaveBeenCalledWith('WeeklyCheckIn');
  });

  test('once this week\'s decision exists the row opens it, still one row', async () => {
    await arrange({ history: [output(THIS_WEEK)], checkins: [checkin(THIS_WEEK)] });
    const { tree, nav } = await mountCoach();
    expect(byLabel(tree, /^Open this week's coaching decision/)).toHaveLength(1);
    expect(flat(tree)).not.toMatch(/Check-in is open/);
    press(tree, /^Open this week's coaching decision/);
    expect(nav.navigate).toHaveBeenCalledWith('CoachOutput', { weekStart: THIS_WEEK });
  });

  test.each([
    ['calm mode', { wellbeing: 'calm' }],
    ['an open ED flag', { edFlag: { id: 'f1', userId: 'u1' } }],
    ['a positive screening score', { profile: { scoffScore: 3 } }],
  ])('%s keeps the neutral check-in line (no weigh-in counts, no "open")', async (_n, opts) => {
    await arrange({ checkinDay: new Date().getDay(), ...opts });
    const { tree } = await mountCoach();
    const text = flat(tree);
    expect(text).not.toContain('Check-in is open');
    // The check-in row's own words only ("Your week" carries a fixed sentence about weigh-ins).
    const row = byLabel(tree, /^Weekly check-in/);
    expect(row).toHaveLength(1);
    expect(row[0].props.accessibilityLabel).not.toMatch(/weigh-in/i);
  });
});

// ─── 3. Community, profile, the gear ──────────────────────────────────────
describe('Coach home, redesigned: Community and settings (item 27, S8)', () => {
  test('Community and Settings sit in their own group after Safety checks', async () => {
    await arrange({});
    const { tree, nav } = await mountCoach();
    const text = flat(tree);
    const at = (s) => text.indexOf(s);
    expect(at('Safety checks')).toBeGreaterThan(-1);
    expect(at('Wellbeing check')).toBeLessThan(at('Community and settings'));
    expect(at('Community and settings')).toBeLessThan(at('Account, settings and privacy'));
    expect(byLabel(tree, 'Settings. Account, settings and privacy')).toHaveLength(1);
    press(tree, 'Settings. Account, settings and privacy');
    expect(nav.navigate).toHaveBeenCalledWith('Settings');
    expect(byLabel(tree, 'Community')).toHaveLength(1);
  });

  test('the Community row opens the Community tab at its root screen (the visit the D3 measure counts)', async () => {
    await arrange({});
    const { tree, nav } = await mountCoach();
    press(tree, 'Community');
    expect(nav.navigate).toHaveBeenCalledWith(COMMUNITY_TARGET.tab, { screen: COMMUNITY_TARGET.screen, initial: false });
    expect(COMMUNITY_TARGET).toEqual({ tab: 'CommunityTab', screen: 'Community' });
  });

  test('the Community row target is a tab-plus-screen pair, so it is not a bare tab name that a stale stack could answer', () => {
    for (const target of [COMMUNITY_TARGET]) {
      expect(typeof target.tab).toBe('string');
      expect(typeof target.screen).toBe('string');
    }
  });

  test('the header gear is gone: Settings is reached through the profile row', async () => {
    await arrange({});
    const { tree } = await mountCoach();
    expect(byLabel(tree, 'Settings')).toHaveLength(0);
  });
});

// ─── 4. Injuries line only if recorded ────────────────────────────────────
describe('Coach home, redesigned: Injuries and limitations only when recorded (S7)', () => {
  const store = () => require('../../lib/capability/store');
  test('none recorded: no line', async () => {
    await arrange({});
    patch(store(), 'loadCapabilityState', async () => ({ baseline: [], episodes: [], history: [], unavailable: false }));
    const { tree } = await mountCoach();
    expect(flat(tree)).not.toContain('Injuries and limitations');
  });
  test('one recorded: the line says so and opens its screen', async () => {
    await arrange({});
    patch(store(), 'loadCapabilityState', async () => ({ baseline: [{ id: 'a' }], episodes: [], history: [], unavailable: false }));
    const { tree, nav } = await mountCoach();
    expect(byLabel(tree, 'Injuries and limitations. 1 limitation applied')).toHaveLength(1);
    press(tree, /^Injuries and limitations\./);
    expect(nav.navigate).toHaveBeenCalledWith('HowYouTrain');
  });
  test('a failed read draws no line', async () => {
    await arrange({});
    patch(store(), 'loadCapabilityState', async () => ({ baseline: [], episodes: [], history: [], unavailable: true }));
    const { tree } = await mountCoach();
    expect(flat(tree)).not.toContain('Injuries and limitations');
  });
});

// ─── 5. The status block ──────────────────────────────────────────────────
describe('Coach home, redesigned: status block and review button', () => {
  test('F-069: the approved status: one overline, the verdict, the review it comes from, then "View coaching review"', async () => {
    await arrange({ history: [output(LAST_WEEK)], checkins: [checkin(LAST_WEEK)] });
    const { tree, nav } = await mountCoach();
    const text = flat(tree);
    expect(text).toContain('View coaching review');
    expect(text).toContain('Current training status');
    expect(text).toContain('Training on track');
    expect(text).toContain('Latest weekly review');
    // One heading: never the overline "Coaching review" followed by the title "Latest weekly review".
    expect(text).not.toContain('Coaching review ');
    const btn = tree.root.findAll((n) => n.props?.title === 'View coaching review' && typeof n.props.onPress === 'function')[0];
    TestRenderer.act(() => { btn.props.onPress(); });
    // LOC-858: the button opens the week the block advertises, not the current week.
    expect(nav.navigate).toHaveBeenCalledWith('CoachReview', { weekStart: LAST_WEEK });
  });
  // LOC-978 (render pass 2, C2): the status date is when the stored review was made (its row's created_at, read as
  // `createdAt`), as approved STATUS.sub reads LAST_REVIEW_TEXT, the day after the reviewed week closed. Written to
  // fail while the date was derived from the week: the Sunday of that week, a day early, or none at all here.
  test('C2: the status line names the day the stored review was made, one date and no range', async () => {
    const made = new Date(2026, 10, 16, 9, 15).getTime();
    // The status line reads a review made after now as today, so the clock is held after the fixture's own date.
    const nowSpy = jest.spyOn(Date, 'now').mockReturnValue(made + 86_400_000);
    try {
      await arrange({ history: [output(LAST_WEEK, { createdAt: made })], checkins: [checkin(LAST_WEEK)] });
      const { tree } = await mountCoach();
      expect(flat(tree)).toContain('Latest weekly review · 16 Nov');
      expect(flat(tree)).not.toMatch(/Latest weekly review · \d+ \w+ [–-]/);
    } finally { nowSpy.mockRestore(); }
  });
  test.each([
    ['calm mode', { wellbeing: 'calm' }],
    ['an open ED flag', { edFlag: { id: 'f1', userId: 'u1' } }],
    ['a positive screening score', { profile: { scoffScore: 3 } }],
  ])('F-069 safety: %s draws no verdict about training, only which review is the latest', async (_n, opts) => {
    await arrange({ history: [output(LAST_WEEK)], checkins: [checkin(LAST_WEEK)], ...opts });
    const { tree } = await mountCoach();
    const text = flat(tree);
    expect(text).toContain('Latest weekly review');
    expect(text).not.toMatch(/on track|Current training status|lighter|recovery week/i);
  });
  test('a person who has not set up coaching sees the setup card and no status block', async () => {
    await arrange({ profile: { coachingDeferred: true } });
    const { tree } = await mountCoach();
    expect(flat(tree)).not.toContain('View coaching review');
    expect(flat(tree)).toContain('Set up coaching');
  });
});
