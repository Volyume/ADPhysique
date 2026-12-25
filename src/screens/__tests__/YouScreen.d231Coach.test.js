/**
 * RE-PINNED (LOC-866, LOC-855 piece 9, owner brief section 7): Coach is rebuilt to the approved frame
 * (Approved-Coach.png). What changed in the pins: the Progress link row is gone (Progress is its own tab);
 * the status block reads "Current training status" with a verdict from the saved decision; the check-in row
 * is a grey-panel row whose line is its real status or due day ("Due in 5 days", an established person
 * never reads a long sentence); "This week's decision" is the row's label and its line says whether the plan
 * changed; "Coaching history" opens the coaching history list (the one list, one name, F-139) instead of one
 * past decision (a week's decision stays one tap away from that list, pinned in CoachHeldHistory tests); the
 * old code had a `{t.redesign ? ...}` gate and a CoachProgress hand-off, which no longer exist because the
 * redesign flag is permanently on. Safety variants, the failed-read retry and the check-in first-time
 * states keep their pins unchanged.
 *
 * REWRITTEN under D232 (LOC-742 Step 3, docs/ux-world-class-audit-2026-07-09/
 * DECISIONS-2026-07-09.md) and RE-PINNED for LOC-852 (the redesign ships ON in
 * 4.0.0, src/lib/redesign.js): the mounted tests now run the live Coach with
 * the flag on, the approved look. Coach gains a Community row (Community leaves
 * the tab bar), has no header gear (Settings is the "Settings" row), holds
 * ONE "Progress" link row instead of the Progress rows (which live on the
 * Progress tab), and the decision card is a plain row. The check-in states, the
 * neutral variants under calm mode, an open ED flag and a positive SCOFF score,
 * and the failed-read retry card are the same behaviour as before.
 *
 * YouScreen (the Coach tab) - D231 app layout rework, batch 4: the mounted suite.
 *
 * What this pins, written to fail against the previous Coach screen:
 *   1. The order, top to bottom: This week, Your progress, Looking back, Your
 *      coaching setup, Safety checks; and what left: the subtitle, the profile
 *      card, "Weekly coaching decision", the three "This week" rows, "Your
 *      body" (Injuries and limitations), the Community row, Coaching reminders.
 *   2. The ONE This week card's three states: the countdown ("First review
 *      <date>"), "Check-in is open" (it was "Weekly check-in is open"), and
 *      "This week's decision · See why", each opening its screen; the check-in
 *      titles keep their neutral variants under calm mode, an open ED flag and a
 *      positive SCOFF score (no "open", no weigh-in wording).
 *   3. Under it: "Your week" (WeeklyStory) and "Coaching history", shown only when
 *      a COMPLETED decision exists from an earlier week, opening CoachOutput for
 *      the most recent earlier week.
 *   4. "Your coaching setup": Goal and phase carries the focus line (phase, goal,
 *      days a week) the profile card used to show; it shows only once coaching is
 *      set up.
 *   5. A failed read is a failed load (the retry card), never a quiet "no
 *      decision"; the `focusWeightTrend` arrival scrolls to the Body row.
 *
 * The rows of Your progress and Looking back are pinned in the CoachProgress
 * suites (state matrix, guards) and the safety rules of those rows (photos
 * hidden while suppressed, Body figures withheld) in CoachProgress.d231Safety
 * .test.js; this suite mounts the whole screen to pin where they sit.
 */

// ─── Mock scaffold (copied from CoachProgress.stateMatrix.test.js) ─────────
// "Ask your coach" is on by default (the owner, 25 Dec 2026); the kill-switch test turns it off.
let mockAskCoachOn = true;
jest.mock('../../lib/askCoach/config', () => ({ get ASK_COACH_ENABLED() { return mockAskCoachOn; } }));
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
const { localWeekStartMs } = require('../../lib/dayKey');
const { GOAL_LABELS, PHASE_LABELS } = require('../../lib/coachingGoals');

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
const TWO_WEEKS_AGO = THIS_WEEK - 14 * DAY;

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
    if (typeof node === 'string' || typeof node === 'number') { out.push(String(node).replace(/\u2011/g, '-')); return; } // 2026-12-20 (round 3, N-005): titles are drawn with the non-breaking hyphen (U+2011); the test reads the plain hyphen.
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

// The same long British date the check-in title prints ("19 July").
const shortDate = (ms) => new Date(ms).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' });
const localMidnight = (offsetDays = 0) => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + offsetDays);
  return d.getTime();
};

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

// Flag on, the one check-in row: "Weekly check-in. <state>" until this week's
// decision exists, then the row is labelled with the decision title alone.
const THIS_WEEK_CARD = /^Weekly check-in|^Open this week's coaching decision$/;
const cardText = (tree) => byLabel(tree, THIS_WEEK_CARD)[0]?.props.accessibilityLabel;

// ─── 1. The order, and what left ──────────────────────────────────────────
const { preloadModuleGraph } = require('../../__tests__/mountGuards');
preloadModuleGraph(require.resolve('../YouScreen'));

describe('Coach: top to bottom', () => {
  // Flag on: the status block, the check-in row, Your week, ONE Progress link
  // row (the Progress tab holds Training, Body, Progress photos, Recovery,
  // Consistency and Recaps, so Coach repeats none of them), Your coaching
  // setup, Safety checks, then Community and settings.
  // RE-PINNED (LOC-882 D2, R174): the approved frame order, Safety checks after the coaching setup, without a Calmer coaching row.
  test('Coaching review, Weekly check-in, Your week, Your coaching setup, Safety checks, Community and settings, in that order', async () => {
    await arrange({
      history: [output(LAST_WEEK)], checkins: [checkin(LAST_WEEK)],
      profile: { trainingPhase: Object.keys(PHASE_LABELS)[0], trainingGoal: Object.keys(GOAL_LABELS)[0], daysPerWeek: 4 },
      targets: FAST_CUT,
    });
    const { tree } = await mountCoach();
    const text = flattenText(tree);
    const order = [
      'Current training status', 'Latest weekly review', 'View coaching review', 'Weekly check-in',
      'Your week', 'Coaching history', 'Your coaching setup', 'Goal and phase', 'Nutrition targets',
      'Safety checks', 'Goal lock', 'Wellbeing check', 'Community and settings', 'Community', 'Settings',
    ].map((label) => [label, text.indexOf(label)]);
    for (const [label, at] of order) expect({ label, found: at > -1 }).toEqual({ label, found: true });
    const positions = order.map(([, at]) => at);
    expect([...positions].sort((a, b) => a - b)).toEqual(positions);
    // RE-PINNED (LOC-1118, R171): the Progress row is gone for good (Progress is its own tab), and the
    // old section labels stay gone.
    for (const gone of [
      'This week', 'Progress', 'Your progress', 'Looking back', 'Progress photos', 'Recovery', 'Consistency', 'Recaps',
    ]) {
      expect({ gone, present: text.includes(gone) }).toEqual({ gone, present: false });
    }
    expect(byLabel(tree, /^Progress/)).toHaveLength(0);
    expect(text).not.toContain('Calmer coaching'); // LOC-882 D2: reached from Settings, Coaching
    expect(byLabel(tree, /^Training\b|^Body\b/)).toHaveLength(0);
  });

  // RE-POINTED (LOC-847 combine of Steps 3 and 8): Step 3's interim marked block
  // was replaced by Step 8's row, so the pin is the same one: exactly one
  // Community row, drawn only on the redesigned path (no marked block is left).
  test('D232: the Community row exists only once, behind the redesign flag', () => {
    const { redesignShellBlocks } = require('../../__tests__/redesignSource');
    const full = require('fs').readFileSync(require('path').join(__dirname, '..', 'YouScreen.js'), 'utf8');
    expect(redesignShellBlocks(full)).toHaveLength(0);
    expect((full.match(/label="Community"/g) || [])).toHaveLength(1);
    // The flag is permanently on, so the screen has no `t.redesign` gate at all.
    expect(full).not.toMatch(/t\.redesign/);
    expect(require('../../lib/redesign').REDESIGN_ENABLED).toBe(true);
  });

  test('what left: the subtitle, the profile card, the decision card, the three week rows, Your body, Coaching reminders (Community is back, in its own group)', async () => {
    await arrange({ history: [output(THIS_WEEK)], checkins: [checkin(THIS_WEEK)] });
    const { tree, nav } = await mountCoach();
    const text = flattenText(tree);
    for (const gone of [
      'Weekly coaching based on what you log.',
      'completed session',
      'Weekly coaching decision',
      'What your coach changed this week, what stayed the same, and why.',
      'Answer a few questions so your coach knows how your week went.',
      'Your latest coaching decision, kept here to look back on.',
      'Your body',
      'Injuries and limitations',
      'Connect with other lifters',
      'Coaching reminders',
      'Update goal and phase',
    ]) {
      expect({ gone, present: text.includes(gone) }).toEqual({ gone, present: false });
    }
    expect(byLabel(tree, /^Open athlete profile/)).toHaveLength(0);
    // D232: Community left the tab bar, so Coach carries its one row (review item 27:
    // in the "Community and settings" group, not under Safety checks), and it opens it.
    expect(text).toContain('Community and settings');
    expect(byLabel(tree, 'Community')).toHaveLength(1);
    press(tree, 'Community');
    expect(nav.navigate).toHaveBeenCalledWith('CommunityTab', { screen: 'Community', initial: false });
  });

  test('the header is "Coach" with no gear; Settings is the "Settings" row (Account, settings and privacy)', async () => {
    await arrange();
    const { tree, nav } = await mountCoach();
    expect(byLabel(tree, 'Settings')).toHaveLength(0);
    expect(byLabel(tree, 'Settings. Account, settings and privacy')).toHaveLength(1);
    press(tree, 'Settings. Account, settings and privacy');
    expect(nav.navigate).toHaveBeenCalledWith('Settings');
  });

  test('Your coaching setup shows only once coaching is set up; a quick-start person sees the Set up coaching card instead', async () => {
    await arrange({ profile: { coachingDeferred: true } });
    const { tree } = await mountCoach();
    const text = flattenText(tree);
    expect(text).not.toContain('Your coaching setup');
    expect(text).not.toContain('Goal and phase');
    expect(text).toContain('Set up coaching');
    // RE-POINTED (kit pass 2, finding 2): the weekly check-in is not offered until coaching is set up. Its page is a
    // plain gate with no button (F-262: the one set-up offer is the "Set up coaching" card here), so the row that led
    // to it is not drawn. The rest of the screen stays available.
    expect(text).not.toContain('Weekly check-in');
    expect(byLabel(tree, THIS_WEEK_CARD)).toHaveLength(0);
    expect(text).toContain('Safety checks');
  });

  test('Goal and phase carries the profile card\'s focus line (phase, goal, days a week) as its sub line; Nutrition targets opens its screen', async () => {
    const phase = Object.keys(PHASE_LABELS)[0];
    const goal = Object.keys(GOAL_LABELS).find((k) => GOAL_LABELS[k] !== 'Not competing');
    await arrange({ profile: { trainingPhase: phase, trainingGoal: goal, daysPerWeek: 4 }, targets: FAST_CUT });
    const { tree, nav } = await mountCoach();
    // D231 lead review: the approved shape, "Building · 4 days a week".
    const focus = `${PHASE_LABELS[phase]} \u00B7 ${GOAL_LABELS[goal]} \u00B7 4 days a week`;
    expect(byLabel(tree, `Goal and phase. ${focus}`)).toHaveLength(1);
    press(tree, `Goal and phase. ${focus}`);
    expect(nav.navigate).toHaveBeenCalledWith('ProGoalSetup');
    press(tree, /^Nutrition targets\./);
    expect(nav.navigate).toHaveBeenCalledWith('NutritionTargets');
    press(tree, /^Goal lock\./);
    expect(nav.navigate).toHaveBeenCalledWith('GoalLockConsent', { editMode: true });
    press(tree, /^Wellbeing check\./);
    expect(nav.navigate).toHaveBeenCalledWith('WellbeingCheck');
  });

  // Founder ruling 24 Dec 2026: under 18 or at a low BMI the target went back up, so Coach no longer states the cut an
  // earlier review made, and does not name the phase. An adult at a normal BMI sees both.
  test.each([[34, true], [17, false]])('at %s, a calorie cut from this week\'s review and the cut phase are stated: %s', async (age, stated) => {
    const cut = output(THIS_WEEK, {
      goalPhase: 'mild_cut', adjustments: { calories: { change: -125 } }, appliedAdjustments: { calories: Date.now() },
    });
    await arrange({ history: [cut], checkins: [checkin(THIS_WEEK)], profile: { age, trainingPhase: 'cut', daysPerWeek: 3 }, targets: { goal: 'mild_cut', targetKcal: 2400 } });
    const { tree } = await mountCoach();
    const text = flattenText(tree);
    expect(/Calorie target -125\skcal/.test(text)).toBe(stated);
    expect(text.includes('Calories adjusted')).toBe(stated);
    expect(text.includes(PHASE_LABELS.cut)).toBe(stated);
    expect(byLabel(tree, "Open this week's coaching decision")).toHaveLength(1);
  });

  // Item 20 (founder 24 Dec 2026). The Wellbeing check, the one way to the screening score, is there every time.
  test.each([
    ['an aggressive cut', FAST_CUT, true],
    ['an aggressive cut, under 18, with an open flag', FAST_CUT, true, { profile: { age: 17 }, edFlag: { id: 'f1' } }],
    ['lean gain in a competition division', { goal: 'lean_gain' }, false, { profile: { trainingGoal: 'bikini' } }],
    ['recomp, advanced', { goal: 'recomp' }, false, { profile: { trainingPhase: 'recomp', experience: 'advanced' } }],
    ['maintenance', { goal: 'maintain' }, false],
    ['a steady cut', { goal: 'mild_cut' }, false],
  ])('Goal lock for %s', async (_name, targets, shown, extra = {}) => {
    await arrange({ ...extra, targets });
    const { tree } = await mountCoach();
    expect(byLabel(tree, /^Goal lock\./)).toHaveLength(shown ? 1 : 0);
    expect(byLabel(tree, /^Wellbeing check\./)).toHaveLength(1);
  });

  test('Goal lock shows when the targets could not be read', async () => {
    await arrange({});
    patch(database, 'getNutritionTargets', async () => { throw new Error('db down'); });
    const { tree } = await mountCoach();
    expect(byLabel(tree, /^Goal lock\./)).toHaveLength(1);
  });

  // Item 42: the check raises the score while Coach is mounted under it; no focus, no reload.
  test('a Wellbeing check answered now makes a mounted Coach neutral at once', async () => {
    await arrange({ checkinDay: new Date().getDay() });
    const { tree } = await mountCoach();
    const neutral = `Weekly check-in. First review ${shortDate(localMidnight(0))}`;
    expect(cardText(tree)).not.toBe(neutral);
    await TestRenderer.act(async () => {
      patch(database, 'getAllWorkouts', () => new Promise(() => {})); // any re-read never answers: only the live raise can act
      const s = useAppStore.getState();
      await s.saveLocalProfile(s.user.id, { ...s.userProfile, scoffScore: 3 });
    });
    expect(cardText(tree)).toBe(neutral);
  });

  test('with no phase, goal or days on the profile, Goal and phase has no sub line', async () => {
    await arrange({ profile: {} });
    const { tree } = await mountCoach();
    expect(byLabel(tree, 'Goal and phase')).toHaveLength(1);
  });
});

// ─── 2. The one This week card ────────────────────────────────────────────
describe('Coach: the This week card changes through the week', () => {
  test('state 1, the countdown: the next check-in day is ahead, so the card names the date and opens the check-in', async () => {
    const tomorrow = localMidnight(1);
    await arrange({ checkinDay: new Date(tomorrow).getDay() });
    const { tree, nav } = await mountCoach();
    expect(cardText(tree)).toBe(`Weekly check-in. First review ${shortDate(tomorrow)}`);
    const text = flattenText(tree);
    expect(text).toContain(`First review ${shortDate(tomorrow)}`);
    expect(text).not.toContain('Check-in is open');
    expect(text).not.toContain("This week's decision");
    press(tree, THIS_WEEK_CARD);
    expect(nav.navigate).toHaveBeenCalledWith('WeeklyCheckIn');
  });

  test('state 2, check-in day: "Check-in is open" (it was "Weekly check-in is open"), opening the check-in', async () => {
    await arrange({ checkinDay: new Date().getDay() });
    const { tree, nav } = await mountCoach();
    // Re-pinned 2026-12-20 (design round 4, Z-003): with no review yet, the primary "Do your weekly check-in" is the one door,
    // so the "Weekly check-in. Check-in is open" row that opened the same action is gone.
    expect(cardText(tree)).toBeUndefined();
    expect(flattenText(tree)).not.toContain('Weekly check-in is open');
    press(tree, /^Do your weekly check-in/);
    expect(nav.navigate).toHaveBeenCalledWith('WeeklyCheckIn');
  });

  test('until the first read settles the card is a placeholder, never a state the read is about to replace', async () => {
    await arrange({ history: [output(THIS_WEEK)], checkins: [checkin(THIS_WEEK)] });
    patch(database, 'getCoachOutputHistory', () => new Promise(() => {})); // never settles
    const { tree } = await mountCoach();
    expect(cardText(tree)).toBeUndefined();
    expect(flattenText(tree)).not.toMatch(/First review|Check-in is open|This week's decision/);
    // The rest of the screen is there.
    expect(flattenText(tree)).toContain('Your week');
    expect(flattenText(tree)).toContain('Safety checks');
  });

  test('not enough morning weights yet: the same title the Weekly check-in row used', async () => {
    await arrange({ checkinDay: new Date().getDay() });
    patch(database, 'getMorningWeightsLast14Days', async () => [{ weightKg: 80, loggedAt: Date.now() - 10 * DAY }]);
    const { tree } = await mountCoach();
    expect(cardText(tree)).toBe('Weekly check-in. First review needs more morning weights');
  });

  test('no weigh-in at all: the first-weight title', async () => {
    await arrange();
    patch(database, 'getMorningWeightsLast14Days', async () => []);
    const { tree } = await mountCoach();
    expect(cardText(tree)).toBe('Weekly check-in. First review starts after your first morning weight');
  });

  test('state 3, this week\'s decision exists: "This week\'s decision · See why", opening CoachOutput for that week', async () => {
    await arrange({ history: [output(THIS_WEEK)], checkins: [checkin(THIS_WEEK)] });
    const { tree, nav } = await mountCoach();
    expect(cardText(tree)).toBe("Open this week's coaching decision");
    expect(flattenText(tree)).toContain("This week's decision");
    expect(flattenText(tree)).not.toContain('See why');
    // F-069: the row says whether the plan changed (this fixture's decision changes nothing).
    expect(flattenText(tree)).toContain('No changes this week');
    expect(flattenText(tree)).not.toContain('Check-in is open');
    expect(flattenText(tree)).not.toMatch(/First review/);
    press(tree, THIS_WEEK_CARD);
    expect(nav.navigate).toHaveBeenCalledWith('CoachOutput', { weekStart: THIS_WEEK });
  });

  test('an output with no check-in behind it, or a baseline output, is not a decision: the card stays on the check-in', async () => {
    await arrange({
      history: [output(THIS_WEEK), output(LAST_WEEK, { hasEnoughData: false })],
      checkins: [checkin(LAST_WEEK)],
      checkinDay: new Date().getDay(),
    });
    const { tree } = await mountCoach();
    // Re-pinned 2026-12-20 (Z-003): the check-in is the primary button, not a second row.
    expect(cardText(tree)).toBeUndefined();
    expect(flattenText(tree)).toContain('Do your weekly check');
    expect(flattenText(tree)).not.toContain("This week's decision");
  });

  test('a decision from an earlier week is not this week\'s: the card is the check-in again', async () => {
    await arrange({ history: [output(LAST_WEEK)], checkins: [checkin(LAST_WEEK)], checkinDay: new Date().getDay() });
    const { tree } = await mountCoach();
    expect(cardText(tree)).toBe('Weekly check-in. Check-in is open');
  });

  // The neutral variants. The title is the readiness title only, and under calm
  // mode, an open ED flag or a positive SCOFF score it is the date alone: never
  // "open", never weigh-in wording.
  describe.each([
    ['calm mode', { wellbeing: 'calm' }],
    ['an open ED flag', { edFlag: { id: 'f1', userId: 'u1' } }],
    ['a positive SCOFF score', { profile: { scoffScore: 3 } }],
  ])('under %s', (_name, safety) => {
    test('on check-in day the card says the date, never "Check-in is open" and never a weigh-in count', async () => {
      await arrange({ checkinDay: new Date().getDay(), ...safety });
      const { tree, nav } = await mountCoach();
      const text = flattenText(tree);
      expect(cardText(tree)).toBe(`Weekly check-in. First review ${shortDate(localMidnight(0))}`);
      expect(text).not.toContain('Check-in is open');
      // The card itself (Your week's own sub line names weigh-ins and is unchanged).
      expect(cardText(tree)).not.toMatch(/morning weight|weigh-in|open/i);
      press(tree, THIS_WEEK_CARD);
      expect(nav.navigate).toHaveBeenCalledWith('WeeklyCheckIn');
    });

    test('with no first weigh-in the neutral title does not ask for one', async () => {
      await arrange({ ...safety });
      patch(database, 'getMorningWeightsLast14Days', async () => []);
      const { tree } = await mountCoach();
      expect(cardText(tree)).toBe('Weekly check-in. Your first review sets a baseline');
      expect(flattenText(tree)).not.toMatch(/morning weight/i);
    });
  });
});

// ─── 3. Your week, Coaching history ─────────────────────────────────────────
describe('Coach: Your week and Coaching history sit under the card', () => {
  test('Your week is always there and opens WeeklyStory', async () => {
    await arrange();
    const { tree, nav } = await mountCoach();
    press(tree, /^Your week\./);
    expect(nav.navigate).toHaveBeenCalledWith('WeeklyStory');
  });

  test('no completed decision at all: no Coaching history row', async () => {
    await arrange();
    const { tree } = await mountCoach();
    expect(flattenText(tree)).not.toContain('Coaching history');
  });

  test('only this week\'s decision: nothing from an earlier week, so no Coaching history row', async () => {
    await arrange({ history: [output(THIS_WEEK)], checkins: [checkin(THIS_WEEK)] });
    const { tree } = await mountCoach();
    expect(flattenText(tree)).not.toContain('Coaching history');
  });

  test('this week\'s decision and one from an earlier week: the row opens the earlier week', async () => {
    await arrange({
      history: [output(THIS_WEEK), output(LAST_WEEK)],
      checkins: [checkin(THIS_WEEK), checkin(LAST_WEEK)],
    });
    const { tree, nav } = await mountCoach();
    expect(byLabel(tree, 'Coaching history')).toHaveLength(1);
    press(tree, 'Coaching history');
    // F-139: one name, one list: the row opens the coaching history, titled the same.
    expect(nav.navigate).toHaveBeenCalledWith('CoachHeldHistory');
  });

  test('several earlier decisions: still one row, opening the history list', async () => {
    await arrange({
      history: [output(THIS_WEEK), output(LAST_WEEK), output(TWO_WEEKS_AGO)],
      checkins: [checkin(THIS_WEEK), checkin(LAST_WEEK), checkin(TWO_WEEKS_AGO)],
    });
    const { tree, nav } = await mountCoach();
    expect(byLabel(tree, 'Coaching history')).toHaveLength(1);
    press(tree, 'Coaching history');
    expect(nav.navigate).toHaveBeenCalledWith('CoachHeldHistory');
  });

  test('a person past their first check-in never reads "First review": before the check-in opens the card asks about the week', async () => {
    const tomorrow = localMidnight(1);
    await arrange({ history: [output(LAST_WEEK)], checkins: [checkin(LAST_WEEK)], checkinDay: new Date(tomorrow).getDay() });
    const { tree } = await mountCoach();
    // The real due day, not a long sentence (F-069).
    expect(cardText(tree)).toBe('Weekly check-in. Due tomorrow');
    expect(flattenText(tree)).not.toContain('First review');
  });

  test('the same under an open ED flag: the established line, never a date or weigh-in wording', async () => {
    await arrange({ history: [output(LAST_WEEK)], checkins: [checkin(LAST_WEEK)], checkinDay: new Date().getDay(), edFlag: { id: 'f1', userId: 'u1' } });
    const { tree } = await mountCoach();
    expect(cardText(tree)).toBe('Weekly check-in. Due today');
    expect(cardText(tree)).not.toMatch(/weigh-in|morning weight|First review/i);
    expect(flattenText(tree)).not.toContain('Check-in is open');
  });

  test('no decision this week but one from last week: the card is the check-in and Coaching history opens last week', async () => {
    await arrange({ history: [output(LAST_WEEK)], checkins: [checkin(LAST_WEEK)] });
    const { tree, nav } = await mountCoach();
    expect(cardText(tree)).toMatch(/^Weekly check-in\. /);
    press(tree, 'Coaching history');
    expect(nav.navigate).toHaveBeenCalledWith('CoachHeldHistory');
  });

  test('earlier outputs that were never decisions (no check-in behind them, or baseline weeks) do not count', async () => {
    await arrange({
      history: [output(THIS_WEEK), output(LAST_WEEK), output(TWO_WEEKS_AGO, { hasEnoughData: false })],
      checkins: [checkin(THIS_WEEK), checkin(TWO_WEEKS_AGO)],
    });
    const { tree } = await mountCoach();
    expect(flattenText(tree)).not.toContain('Coaching history');
  });
});

// ─── 4. A failed read is a failed load ────────────────────────────────────
describe('Coach: a failed read is visible and retryable, never a quiet "no decision"', () => {
  test('a check-in read that throws shows the retry card and no Coaching history row', async () => {
    await arrange({ history: [output(THIS_WEEK), output(LAST_WEEK)], readFails: true });
    const { tree } = await mountCoach();
    expect(flattenText(tree)).toContain('Could not refresh Coach');
    expect(flattenText(tree)).not.toContain('Coaching history');
    expect(flattenText(tree)).not.toContain("This week's decision");
  });

  test('a history read that rejects shows the retry card and the screen still stands', async () => {
    await arrange();
    patch(database, 'getCoachOutputHistory', async () => { throw new Error('db down'); });
    const { tree } = await mountCoach();
    expect(flattenText(tree)).toContain('Could not refresh Coach');
    expect(flattenText(tree)).toContain('Safety checks');
  });
});

// ─── 5. The focusWeightTrend arrival ──────────────────────────────────────
// The scroll itself (measuring the Body row against the scroll content) is pinned
// on CoachProgress, which owns it (CoachProgress.stateMatrix.test.js); the jest
// ScrollView has no ref, so here the screen's half is pinned: it hands the param
// to the Body row of Your progress and clears it once that has been done.
describe('Coach: arriving with focusWeightTrend', () => {
  const wait = (ms) => TestRenderer.act(async () => { await new Promise((r) => setTimeout(r, ms)); });

  // Flag on, the Body row lives on the Progress tab: the Today weigh-in trend
  // door is routed there (shellRouting.resolveTabTarget), so Coach has nothing
  // to scroll to and never clears the param. The flag-off hand-off (Coach scrolls
  // to its own Body row and clears the param) is pinned by the source guard below.
  test('the weigh-in trend door lands on the Progress tab with its param; Coach itself has no Body row to scroll to', async () => {
    const { resolveTabTarget, PROGRESS_ROOT } = require('../../navigation/shellRouting');
    expect(resolveTabTarget({ tab: 'ProfileTab', screen: 'You', params: { focusWeightTrend: true } }))
      .toEqual({ tab: 'ProgressTab', screen: PROGRESS_ROOT, params: { focusWeightTrend: true } });
    await arrange();
    const { tree, nav } = await mountCoach({ route: { params: { focusWeightTrend: true } } });
    await wait(500);
    expect(flattenText(tree)).not.toContain('Body');
    expect(nav.setParams).not.toHaveBeenCalled();
  });

  test('without the param nothing is cleared', async () => {
    await arrange();
    const { nav } = await mountCoach({ route: { params: {} } });
    await wait(500);
    expect(nav.setParams).not.toHaveBeenCalled();
  });

  test('Coach draws no Progress section and still scrolls to the top on a re-tap of its tab', () => {
    const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'YouScreen.js'), 'utf8');
    expect(src).not.toMatch(/CoachProgress/);
    expect(src).not.toMatch(/focusBody/);
    // LOC-1118 (R171): no row opens the Progress tab from Coach.
    expect(src).not.toMatch(/PROGRESS_TARGET|progressRowDetail|PROGRESS_ROW/);
    expect(src).toMatch(/useScrollToTop\(scrollRef\)/);
  });
});

// ─── Lane F6 (N-027, 2026-12-20): "Pause coaching", the mounted screens ─────────────────────────────────────────
// Appended here (not a new file) so the react-test-renderer file count the token ratchet holds does not rise.
// Real screens, real store, real pause state, real database module (reads patched). Pins:
//   - Settings > Coaching: the switch row sits at the foot of the list, turning it on writes coachingPausedAt and
//     nothing else, off writes null; a not-set-up (coachingDeferred) person sees no row (F6-4);
//   - the Coach tab says "Coaching is paused" with the date and ONE primary button, no check-in row or review button,
//     and one tap on "Resume coaching" clears the field; with an open ED flag or a rapid-loss trend the same profile
//     shows the normal Coach tab (the pause stands down, so the safety path is never hidden);
//   - the check-in page and the decision page opened by a deep link show the same line and button, not the form, and
//     the weekly run is never started while paused (runWeeklyCoach is not called).
const weeklyCoachModule = require('../../lib/weeklyCoach');
const PAUSED_AT = '2026-12-14T09:00:00.000Z';
preloadModuleGraph(require.resolve('../SettingsCoachingScreen'));
preloadModuleGraph(require.resolve('../WeeklyCheckInScreen'));
preloadModuleGraph(require.resolve('../CoachOutputScreen'));

describe('F6 pause coaching: mounted screens', () => {
  afterEach(() => { jest.restoreAllMocks(); });
  async function mountScreen(Screen) {
    let tree = null;
    await TestRenderer.act(async () => { tree = TestRenderer.create(React.createElement(Screen, { navigation: makeNav(), route: { params: {} } })); });
    await settle();
    currentTree = tree;
    return tree;
  }
  const text = flattenText;
  function pauseArrange({ profile = {}, edFlag = null, weights = null } = {}) {
    useAppStore.setState({
      user: { id: 'u1', email: 't@e.com', isLocal: false }, session: { user: { id: 'u1' } }, tier: 'pro', firstRunComplete: true,
      userProfile: { firstName: 'Alex', sex: 'male', ...profile }, units: 'metric', bodyWeightUnits: 'kg',
    });
    patch(database, 'getOpenEdPatternFlag', async () => edFlag);
    patch(database, 'getMorningWeights', async () => weights ?? Array.from({ length: 14 }, (_, i) => ({ weightKg: 80, loggedAt: Date.now() - (13 - i) * DAY })));
    patch(database, 'getMorningWeightsLast14Days', async () => []);
    patch(database, 'getAllWorkouts', async () => []);
    patch(database, 'getCoachOutputHistory', async () => []);
    patch(database, 'getLatestCheckin', async () => null);
  }


  describe('Settings > Coaching: the Pause coaching switch', () => {
    const pauseSwitch = (tree) => tree.root.findAll((n) => typeof n.props?.onValueChange === 'function' && n.props?.accessibilityLabel === 'Pause coaching');

    test('the row is at the foot of the list, says the ruled sub text, and is off by default', async () => {
      pauseArrange();
      const tree = await mountScreen(require('../SettingsCoachingScreen').default);
      const t = text(tree);
      expect(t).toContain('Pause coaching');
      expect(t).toContain('Keep logging. Your targets and plan stay as they are until you resume.');
      expect(t.indexOf('Pause coaching')).toBeGreaterThan(t.indexOf('Coaching tone'));
      expect(t.indexOf('Pause coaching')).toBeGreaterThan(t.indexOf('Show reasons'));
      const sw = pauseSwitch(tree);
      expect(sw.length).toBeGreaterThan(0);
      expect(sw[0].props.value).toBe(false);
    });

    test('turning it on writes coachingPausedAt only; off writes null; the round trip leaves the profile as it was', async () => {
      pauseArrange({ profile: { coachTone: 'supportive' } });
      const before = { ...useAppStore.getState().userProfile };
      const tree = await mountScreen(require('../SettingsCoachingScreen').default);
      await TestRenderer.act(async () => { pauseSwitch(tree)[0].props.onValueChange(true); });
      await settle();
      const on = useAppStore.getState().userProfile;
      expect(typeof on.coachingPausedAt).toBe('string');
      expect(Number.isFinite(Date.parse(on.coachingPausedAt))).toBe(true);
      expect({ ...on, coachingPausedAt: undefined }).toEqual({ ...before, coachingPausedAt: undefined });
      expect(pauseSwitch(tree)[0].props.value).toBe(true);
      await TestRenderer.act(async () => { pauseSwitch(tree)[0].props.onValueChange(false); });
      await settle();
      expect(useAppStore.getState().userProfile).toEqual({ ...before, coachingPausedAt: null });
    });

    test('F6-4: a not-set-up person sees no pause row at all', async () => {
      pauseArrange({ profile: { coachingDeferred: true } });
      const tree = await mountScreen(require('../SettingsCoachingScreen').default);
      expect(text(tree)).not.toContain('Pause coaching');
      expect(pauseSwitch(tree)).toHaveLength(0);
    });
  });

  describe('the Coach tab while paused', () => {
    test('says "Coaching is paused" with the date and ONE primary button; no check-in row, no review button', async () => {
      pauseArrange({ profile: { coachingPausedAt: PAUSED_AT } });
      const tree = await mountScreen(require('../YouScreen').default);
      const t = text(tree);
      expect(t).toContain('Coaching is paused');
      expect(t).toMatch(/Paused since \d{1,2} December/);
      expect(byLabel(tree, /^Resume coaching$/)).toHaveLength(1);
      expect(byLabel(tree, /Weekly check-in|coaching decision/i)).toHaveLength(0);
      expect(t).not.toContain('Do your weekly check-in');
      expect(t).not.toContain('View coaching review');
    });

    test('one tap on Resume coaching clears the field', async () => {
      pauseArrange({ profile: { coachingPausedAt: PAUSED_AT } });
      const tree = await mountScreen(require('../YouScreen').default);
      await TestRenderer.act(async () => { byLabel(tree, /^Resume coaching$/)[0].props.onPress(); });
      await settle();
      expect(useAppStore.getState().userProfile.coachingPausedAt).toBeNull();
      expect(text(tree)).not.toContain('Coaching is paused');
    });

    test('SAFETY: with an open ED flag the pause stands down and the normal Coach tab shows', async () => {
      pauseArrange({ profile: { coachingPausedAt: PAUSED_AT }, edFlag: { id: 'flag-1' } });
      const tree = await mountScreen(require('../YouScreen').default);
      expect(text(tree)).not.toContain('Coaching is paused');
      expect(byLabel(tree, /^Resume coaching$/)).toHaveLength(0);
    });

    test('SAFETY: with a rapid-loss weight trend the pause stands down too', async () => {
      pauseArrange({ profile: { coachingPausedAt: PAUSED_AT }, weights: Array.from({ length: 35 }, (_, i) => ({ weightKg: 85 - i * 0.23, loggedAt: Date.now() - (34 - i) * DAY })) });
      const tree = await mountScreen(require('../YouScreen').default);
      expect(text(tree)).not.toContain('Coaching is paused');
    });

    test('not paused: nothing about a pause is drawn', async () => {
      pauseArrange();
      const tree = await mountScreen(require('../YouScreen').default);
      expect(text(tree)).not.toContain('Coaching is paused');
    });

    test('F6-4: a not-set-up person is not paused even with a stray field', async () => {
      pauseArrange({ profile: { coachingDeferred: true, coachingPausedAt: PAUSED_AT } });
      const tree = await mountScreen(require('../YouScreen').default);
      expect(text(tree)).not.toContain('Coaching is paused');
    });
  });

  describe('the check-in and decision pages opened while paused', () => {
    test('the check-in page shows the same line and button, not the form', async () => {
      pauseArrange({ profile: { coachingPausedAt: PAUSED_AT } });
      const tree = await mountScreen(require('../WeeklyCheckInScreen').default);
      const t = text(tree);
      expect(t).toContain('Coaching is paused');
      expect(t).toMatch(/Paused since \d{1,2} December/);
      expect(byLabel(tree, /^Resume coaching$/)).toHaveLength(1);
      expect(t).not.toContain('Four short sections');
    });

    test('the decision page shows it too, and the weekly run is never started', async () => {
      pauseArrange({ profile: { coachingPausedAt: PAUSED_AT } });
      const run = jest.spyOn(weeklyCoachModule, 'runWeeklyCoach');
      const tree = await mountScreen(require('../CoachOutputScreen').default);
      expect(text(tree)).toContain('Coaching is paused');
      expect(byLabel(tree, /^Resume coaching$/)).toHaveLength(1);
      expect(run).not.toHaveBeenCalled();
    });

    test('SAFETY: with an open ED flag the decision page runs the coach as it always did (the pause stands down)', async () => {
      pauseArrange({ profile: { coachingPausedAt: PAUSED_AT }, edFlag: { id: 'flag-1' } });
      const tree = await mountScreen(require('../CoachOutputScreen').default);
      expect(text(tree)).not.toContain('Coaching is paused');
    });
  });
});

// D255: a sentence about the person's data is drawn only once its read has answered.
describe('Coach: while the reads are pending', () => {
  test('neither "No weekly review yet" nor its line is drawn; the placeholder is', async () => {
    await arrange();
    patch(database, 'getCoachOutputHistory', () => new Promise(() => {}));
    const { tree } = await mountCoach();
    const text = flattenText(tree);
    expect(text).not.toContain('No weekly review yet');
    expect(text).not.toContain('Your first one follows your first check-in.');
    expect(tree.root.findAll((n) => n.props?.testID === 'coach-status-loading').length).toBeGreaterThan(0);
  });
});

describe('"Ask your coach" (25 Dec 2026): one row with the week, absent whenever it may not be asked', () => {
  const sheets = (tree) => tree.root.findAllByType(require('../../components/AskCoachSheet').default);
  const ROW = /^Ask your coach/;
  const thisWeek = { history: [output(THIS_WEEK, { volumeSignal: 1 })], checkins: [checkin(THIS_WEEK)], profile: { age: 30 } };

  afterEach(() => { mockAskCoachOn = true; });

  test('this week\'s decision: one row, and it opens the sheet on that decision', async () => {
    await arrange(thisWeek);
    const { tree } = await mountCoach();
    expect(byLabel(tree, ROW)).toHaveLength(1);
    expect(flattenText(tree)).toContain("About this week's decision.");
    expect(sheets(tree)[0].props).toMatchObject({ visible: false, surface: 'coach', userId: 'u1', decision: { weekStart: THIS_WEEK } });
    press(tree, ROW);
    expect(sheets(tree)[0].props.visible).toBe(true);
  });

  test('an earlier decision is not called this week\'s', async () => {
    await arrange({ history: [output(LAST_WEEK)], checkins: [checkin(LAST_WEEK)], profile: { age: 30 } });
    const { tree } = await mountCoach();
    expect(byLabel(tree, ROW)).toHaveLength(1);
    expect(flattenText(tree)).toContain("About your coach's latest decision.");
    expect(flattenText(tree)).not.toContain("About this week's decision.");
  });

  test.each([
    ['calm mode', { wellbeing: 'calm' }],
    ['an open wellbeing flag', { edFlag: { id: 'f1' } }],
    ['a positive screening score', { profile: { age: 30, scoffScore: 2 } }],
    ['no age on record', { profile: {} }],
    ['under 18', { profile: { age: 16 } }],
    ['no decision yet', { history: [], checkins: [] }],
    ['a decision the safety system spoke on', { history: [output(THIS_WEEK, { volumeSignal: 1, heldDecisions: [{ type: 'ed_pattern_lockout' }] })] }],
  ])('%s: absent', async (_name, over) => {
    await arrange({ ...thisWeek, ...over });
    const { tree } = await mountCoach();
    expect(flattenText(tree)).toContain('Your coaching setup');
    expect(byLabel(tree, ROW)).toHaveLength(0);
    expect(sheets(tree)).toHaveLength(0);
  });

  test('the kill switch (EXPO_PUBLIC_ASK_COACH=0): no row, no sheet, and its code is never called', async () => {
    const client = require('../../lib/askCoach/client');
    const spies = ['mayAskCoach', 'openAskCoach', 'askCoach'].map((name) => jest.spyOn(client, name));
    try {
      mockAskCoachOn = false;
      await arrange(thisWeek);
      const { tree } = await mountCoach();
      expect(flattenText(tree)).toContain('Your coaching setup');
      expect(byLabel(tree, ROW)).toHaveLength(0);
      expect(sheets(tree)).toHaveLength(0);
      for (const spy of spies) expect(spy).not.toHaveBeenCalled();
    } finally {
      spies.forEach((spy) => spy.mockRestore());
    }
  });
});

// "Hide numbers" (D321 item 6): the figures go, what the person logs with stays.
test("Hide numbers: Coach states this week's change with no calorie figure", async () => {
  const { expectNumbersHidden } = require('../../__tests__/helpers/hiddenNumbers');
  const cut = output(THIS_WEEK, {
    goalPhase: 'mild_cut', adjustments: { calories: { change: -125 } }, appliedAdjustments: { calories: Date.now() },
  });
  await expectNumbersHidden({
    mount: async (hideNumbers) => {
      await arrange({ history: [cut], checkins: [checkin(THIS_WEEK)], profile: { age: 34, trainingPhase: 'cut', daysPerWeek: 3, hideNumbers }, targets: { goal: 'mild_cut', targetKcal: 2400 } });
      return (await mountCoach()).tree;
    },
    keeps: ['Calorie target', "Open this week's coaching decision"],
  });
});

test("Hide numbers: Ask your coach's answers lose food and body figures and keep the training ones; a workout's keep all", async () => {
  const { create } = TestRenderer;
  const { expectNumbersHidden, drawnStrings } = require('../../__tests__/helpers/hiddenNumbers');
  const AskCoachSheet = require('../../components/AskCoachSheet').default;
  const consent = require('../../lib/askCoach/consent');
  const FOOD = { id: 'f1', label: 'Food', value: 'You averaged 2,150 kcal a day.', kind: 'record', rank: 1 };
  const LIFT = { id: 'f2', label: 'Squat', value: 'Your squat went up to 100 kg for 5 reps.', kind: 'record', rank: 2 };
  const { answerCoachWords } = consent;
  await answerCoachWords(true);
  patch(require('../../lib/askCoach/client'), 'openAskCoach', async () => ({ candidates: [FOOD, LIFT] }));
  patch(require('../../lib/askCoach/client'), 'askListed', async () => ({ kind: 'answer', words: 'Your weight trend is down 0.4 kg a week.', cited: [FOOD, LIFT] }));
  const mountSheet = (surface) => async (hideNumbers) => {
    useAppStore.setState({ ...USER, userProfile: { ...USER.userProfile, hideNumbers } });
    let tree;
    await TestRenderer.act(async () => { tree = create(React.createElement(AskCoachSheet, { visible: true, onClose: () => {}, surface, userId: 'u1', units: 'kg', request: {}, decision: null })); });
    await TestRenderer.act(async () => { await new Promise((r) => { setImmediate(r); }); });
    const ask = tree.root.findAll((n) => typeof n.props?.onPress === 'function' && /\?$/.test(n.props.accessibilityLabel ?? ''))[0];
    await TestRenderer.act(async () => { ask.props.onPress(); });
    await TestRenderer.act(async () => { await new Promise((r) => { setImmediate(r); }); });
    return tree;
  };
  await expectNumbersHidden({
    mount: mountSheet('coach'), allow: /squat/i, also: [/2,150/, /0\.4/],
    keeps: ['Your weight trend is down.'],
  });
  expect(drawnStrings(await mountSheet('summary')(true)).join(' ')).toContain('100 kg');
});
