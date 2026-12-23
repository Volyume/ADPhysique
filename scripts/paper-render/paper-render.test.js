/**
 * scripts/paper-render/paper-render.test.js
 *
 * The paper-render harness. NOT picked up by `npm test` -- package.json's
 * jest.testMatch only matches `**\/__tests__/**` and `**\/tests/**`, and
 * this file lives directly under scripts/paper-render/ (proved by `npx
 * jest --listTests | grep -c paper-render` printing 0, see README.md).
 * Run via run.sh, or:
 *   npx jest --config scripts/paper-render/jest.config.js
 *
 * MOUNTING: this is screen-mount.test.js's own mock preamble
 * (mockPreamble.js, copied with paths adjusted for this folder), with the
 * data-layer change the brief asks for -- expo-sqlite is a real node:sqlite
 * shim (expoSqliteShim.js) instead of the in-memory stub, so src/lib/database.js
 * runs its own schema + migrations and every screen reads back real rows,
 * seeded through the app's own write functions (seedPersona.js) -- plus a
 * handful of mount-fidelity fixes mockPreamble.js's own header calls out
 * (useFocusEffect actually firing chief among them; screen-mount's crash
 * sweep never needed it to).
 *
 * WHAT IS RENDERED. The list of screens is not kept here: screenPlan.js
 * reads src/navigation/RootNavigator.js as text and returns every screen the
 * app registers (all navigators, de-duplicated by component), each with its
 * group, the route params it reads and where the tab bar sits. The tab-bar
 * fixture below (TAB_DEFS) is an explicit copy of the tabs RootNavigator renders (shellTabs.js: five live, six in the redesign shell),
 * and the first test fails if RootNavigator.js and the fixture ever disagree,
 * which is how the harness went stale when D231 changed the tabs.
 *
 * Test blocks, in order (all share one seeded database):
 *   0.  the fixture matches RootNavigator.js; no dormant billing screen is
 *       registered.
 *   1.  seeds the persona ("Alex") and mounts EVERY registered screen in the
 *       dark theme with the params it reads, plus each screen's extra states
 *       (Community hub segments, the finished-session reopen, the recap
 *       variants, the coaching set-up route, the sign-up sheet). Screens in a
 *       tab's stack get that tab's real VolyumeTabBar docked beneath them.
 *   1b. the day-zero variants (suffix '-day0'): a second, brand-new user
 *       (seedDayZeroPersona()) with no plan, session, food entry or weight
 *       entry at all, same dark theme.
 *   1c. the Welcome screen's product captures, 1d. the store listing
 *       screenshots (both unchanged in method; see their blocks).
 *   1e. Nutrition with a planned day (the real day-plan generator, removed
 *       again afterwards).
 *   2.  the light-theme variants: these screens' StyleSheet.create calls read
 *       the theme.js legacy singleton at MODULE-LOAD time, so a correct light
 *       render needs jest.resetModules() + a fresh applyAccessibility({theme:
 *       'light'}) BEFORE the screen module is re-required.
 *   3.  after one more module reload back to the dark theme: this week's
 *       check-in and a completed coaching decision are saved, then Today
 *       (the coaching-decision line) and Coach (This week's decision) are
 *       rendered. Last, because it changes the persona's data.
 *
 * PALETTE AND FONT SCALE (LOC-649). a11yParams.js reads PAPER_RENDER_THEME,
 * PAPER_RENDER_HIGHER_CONTRAST, PAPER_RENDER_COLOR_BLIND_SAFE and
 * PAPER_RENDER_FONT_SCALE; unset, every render is exactly as before (dark,
 * neither modifier, scale 1). Set, the palette goes through theme.js's own
 * applyAccessibility() before any screen module loads (just below) and into
 * the store's `accessibility` (personaStoreState), and the scale into the
 * window (mockPreamble.js) and each Text (treeToHtml.js); every file name
 * then carries the variant's suffix (-light, -hc, -cvd, -fs2). A variant
 * render is a focused one: it needs PAPER_RENDER_ONLY or PAPER_RENDER_SET,
 * because the later passes each fix their own theme.
 *
 * PAPER_RENDER_SET=kit-trial renders the kit trial's three surfaces and
 * nothing else (see KIT_TRIAL_SURFACES below), so the same state can be
 * rendered from two commits and compared.
 *
 * THE KIT TRIAL'S STYLES. On a commit that carries the React Native
 * Reusables kit (scripts/compile-kit-styles.cjs exists), kit parts are drawn
 * through NativeWind class names. loadKitStyles() compiles them with the
 * trial's own compiler (NativeWind's Tailwind CLI and css-interop compiler,
 * as its Metro plugin does for a device bundle) and injects the result into
 * the real css-interop runtime, so each className resolves to the style a
 * device would draw; without it every kit part renders unstyled. On a commit
 * without the kit it does nothing.
 *
 * Per-screen failures are caught and recorded into report-data.json (which
 * shoot.js turns into report.md, and phoneSet.js into manifest.json) rather
 * than failing the whole file -- "if a screen will not mount, record why and
 * move on" is the brief's own rule.
 */
'use strict';

require('./mockPreamble');
// PAPER_RENDER_STATES=1: the state-coverage pass (stateCoverage.js) and nothing else.
const STATES = process.env.PAPER_RENDER_STATES === '1';
if (STATES) require('./stateMocks');
// PAPER_RENDER_JOURNEYS=1: the journey pass (journeys.js) and nothing else.
const JOURNEYS = process.env.PAPER_RENDER_JOURNEYS === '1';

// The palette and font scale this run renders in (a11yParams.js). Applied to
// theme.js's legacy singleton here, before anything that might require a
// screen or component module (their StyleSheet.create calls read it at module
// load), exactly as App.js does at boot. Left alone in the default run.
const A11Y = require('./a11yParams').readA11yParams();
// Always applied: the redesign resolves Graphite dark by default, so even the default run sets the palette.
require('../../src/styles/theme').applyAccessibility(A11Y.prefs);

// ChallengeScreen: the challenge RPC layer is the one network edge the
// screen has (src/lib/challenges/api.js -> Community transport -> Supabase),
// so it is mocked here with plausible data: an active gym challenge the persona
// has joined, a score of 64 of 100 split per src/lib/challenges/copy.js
// (core 40/15/15/10, coaching 10/6/4), and an eight-entry board by handle.
// jest.mock factories may not close over module variables, hence the literals.
jest.mock('../../src/lib/challenges/api', () => {
  const id = 'ch-paper-render-1';
  const challenge = {
    id, title: 'Summer Strength Challenge', gym_name: 'Ironworks Gym, Leeds', status: 'active', total: 64,
    starts_on: '2026-10-05', ends_on: '2026-11-29', days_left: 40,
    main_threshold: 80, second_threshold: 50,
    terms_url: 'https://volyume.app/challenge-terms',
  };
  const score = {
    total: 64, withheld: false, tier: 'second', to_main: 16, to_second: 0,
    parts: { train: 30, week: 11, stronger: 9, community: 6, checkin: 5, food: 2, weighin: 1 },
    max: { train: 40, week: 15, stronger: 15, community: 10, checkin: 10, food: 6, weighin: 4 },
    detail: {
      training_days: 22, target_days: 29, weeks_hit: 5, weeks: 8, lifts_beaten: 3, posts_weeks: 4,
      checkins: 4, checkins_target: 8, food_days: 12, food_cap: 36, weighin_weeks: 2,
    },
  };
  const board = {
    top: [
      { name: 'iron_mara', score: 91 }, { name: 'liftwithsam', score: 86 }, { name: 'dev_squats', score: 79 },
      { name: 'alexlifts', score: 64, me: true }, { name: 'hannah_h', score: 61 }, { name: 'bigtom88', score: 57 },
      { name: 'pushpull_pri', score: 52 }, { name: 'gymrat_jo', score: 48 },
    ],
    me: { in_top: true, score: 64 },
    counts: { main: 3, second: 9 },
  };
  return {
    CHALLENGE_CONSENT_VERSION: 'challenge_consent_v2',
    CHALLENGE_ERROR_CODES: ['not_found', 'not_allowed', 'invalid_input', 'network', 'unavailable'],
    ChallengeError: class ChallengeError extends Error {},
    myChallenges: jest.fn(async () => [challenge]),
    challengeScore: jest.fn(async () => score),
    challengeBoard: jest.fn(async () => board),
    setChallengeTarget: jest.fn(async () => ({ planned_per_week: 4 })),
    withdrawFromChallenge: jest.fn(async () => ({ withdrawn: true })),
    getPublicChallenge: jest.fn(async () => null),
    lookupChallenge: jest.fn(async () => ({ ...challenge, joined: false, withdrawn: false })),
    joinChallenge: jest.fn(async () => ({ challenge_id: id, joined: true })),
    challengeForMyGym: jest.fn(async () => null),
  };
});
const MOCK_CHALLENGE_ID = 'ch-paper-render-1';

const fs = require('node:fs');
const path = require('node:path');

// The every-screen pass mounts ~120 screens in one go.
jest.setTimeout(1800000);

// ── Paths ──────────────────────────────────────────────────────────────
const { WORK_DIR } = require('./paths');
const HTML_DIR = path.join(WORK_DIR, 'html');
const REPORT_JSON = path.join(WORK_DIR, 'report-data.json');
process.env.PAPER_RENDER_SQLITE_DIR = path.join(WORK_DIR, 'db');

fs.mkdirSync(HTML_DIR, { recursive: true });

const { treeToHtml } = require('./treeToHtml');
const {
  seedPersona, seedDayZeroPersona, seedClientState, seedThisWeekDecision, NOW_MS, DAY_MS,
} = require('./seedPersona');
const { buildPlan } = require('./screenPlan');
const { personaStoreState: buildPersonaStoreState, activeWorkoutOverride, workoutSummaryParams, historySummaryParams, shareCardParams } = require('./fixtures');
const personaStoreState = (seed, overrides) => buildPersonaStoreState(seed, A11Y.prefs, overrides);
const registry = require('./registry');

// PAPER_RENDER_ONLY="HomeScreen,CoachOutputScreen": a quick look at a few
// screens. Only the every-screen pass runs, and only for these.
const ONLY = (process.env.PAPER_RENDER_ONLY || '').split(',').map((s) => s.trim()).filter(Boolean);
// PAPER_RENDER_SET=kit-trial: the kit trial's three surfaces only.
const SET = process.env.PAPER_RENDER_SET || '';
if (SET && !['kit-trial', 'preview-kit', 'preview-2a', 'preview-2b', 'today-states', 'safety-figures', 'welcome'].includes(SET)) throw new Error(`paper-render: PAPER_RENDER_SET must be kit-trial, preview-kit, preview-2a, preview-2b, today-states, safety-figures or welcome, got ${JSON.stringify(SET)}`);
const QUICK = ONLY.length > 0 || SET !== '';
const full = QUICK || STATES || JOURNEYS ? test.skip : test;
if (!A11Y.isDefault && !QUICK && !STATES && !JOURNEYS) {
  throw new Error('paper-render: a palette or font scale variant renders with PAPER_RENDER_ONLY or PAPER_RENDER_SET only (the later passes fix their own theme)');
}

// ── Mutable "current module set", reloaded for the light-theme pass and the
// decision pass.
const ENV = {
  React: require('react'),
  TestRenderer: require('react-test-renderer'),
  useAppStore: require('../../src/store/useAppStore').default,
};

const REPORT = {
  dataLayerNote: null,
  bypassedWrites: [],
  seedNotes: [],
  screens: [],
  plan: [],
  registered: null,
  converterStats: { unknownTypes: {}, converterFallbacks: {} },
  nowMs: NOW_MS,
};

function mergeConverterStats(stats) {
  for (const [k, v] of Object.entries(stats.unknownTypes || {})) {
    REPORT.converterStats.unknownTypes[k] = (REPORT.converterStats.unknownTypes[k] || 0) + v;
  }
  for (const [k, v] of Object.entries(stats.converterFallbacks || {})) {
    REPORT.converterStats.converterFallbacks[k] = (REPORT.converterStats.converterFallbacks[k] || 0) + v;
  }
}

// ── react-test-renderer tree -> toJSON()-shaped plain object, without
// calling the library's own toJSON(): a screen that passes a real
// `<RefreshControl>` element as its ScrollView's `refreshControl` prop makes
// react-test-renderer's toJSON() throw walking that unrendered element
// (the exact issue src/screens/__tests__/*.guard tests in this repo work
// around with the same tree.root/findAll traversal used here, see e.g.
// the "toJSON() chokes on the circular refreshControl element" comment in
// screen-mount.test.js). This walk never touches non-visual props (no
// onPress/onRefresh/refreshControl), so it cannot hit that cycle.
const SAFE_PROPS = new Set([
  'style', 'value', 'placeholder', 'placeholderTextColor', 'testID', 'accessibilityLabel',
  'accessibilityRole', 'numberOfLines', 'trackColor', 'thumbColor', 'source', 'name', 'size', 'color',
  'visible', 'tintColor', 'contentFit', 'resizeMode', 'contentContainerStyle',
  'd', 'fill', 'stroke', 'strokeWidth', 'strokeLinecap', 'strokeLinejoin', 'strokeDasharray',
  'cx', 'cy', 'r', 'rx', 'ry', 'x', 'y', 'x1', 'y1', 'x2', 'y2', 'width', 'height', 'viewBox',
  'points', 'offset', 'stopColor', 'stopOpacity', 'id', 'opacity', 'transform', 'fillOpacity',
  'fillRule', 'clipRule', 'textAnchor', 'allowFontScaling', 'maxFontSizeMultiplier',
]);
function manualWalk(instance) {
  if (instance === null || instance === undefined) return null;
  if (typeof instance === 'string' || typeof instance === 'number') return instance;
  if (typeof instance.type !== 'string') {
    // Composite: transparent, flatten straight through to its own rendered
    // children (mirrors toJSON()'s own collapsing of composites).
    const kids = (instance.children || []).map(manualWalk).filter((k) => k !== null);
    if (kids.length === 1) return kids[0];
    if (kids.length === 0) return null;
    return kids;
  }
  const props = {};
  for (const [k, v] of Object.entries(instance.props || {})) {
    if (SAFE_PROPS.has(k)) props[k] = v;
  }
  const rawChildren = instance.children || [];
  const children = [];
  for (const c of rawChildren) {
    if (typeof c === 'string' || typeof c === 'number') { children.push(c); continue; }
    const walked = manualWalk(c);
    if (walked === null) continue;
    if (Array.isArray(walked)) children.push(...walked); else children.push(walked);
  }
  return { type: instance.type, props, children: children.length ? children : null };
}
function safeTreeJSON(tree) {
  try {
    return { json: tree.toJSON(), fallback: false };
  } catch (e) {
    return { json: manualWalk(tree.root), fallback: true, error: e.message };
  }
}

// What a rendered tree says, for the manifest's "state" column (loading,
// empty, offline, content): its text, and whether a spinner is on it. The
// reading itself is phoneSet.js's job; this only records the evidence.
function treeSignals(json) {
  const out = []; let spinners = 0;
  const walk = (n) => {
    if (n === null || n === undefined) return;
    if (typeof n === 'string' || typeof n === 'number') { out.push(String(n)); return; }
    if (Array.isArray(n)) { n.forEach(walk); return; }
    if (n.type === 'ActivityIndicator') spinners += 1;
    if (n.type === 'Ionicons') return;
    (Array.isArray(n.children) ? n.children : (n.children ? [n.children] : [])).forEach(walk);
  };
  walk(json);
  const text = out.join(' | ').replace(/\s+/g, ' ').trim();
  return { spinners, textLength: text.length, text: text.slice(0, 1500) };
}

// ── mountScreen: screen-mount.test.js's own helper, verbatim behaviour,
// paths adjusted, flush loop lengthened (real SQLite reads chain through
// more promise turns than the mocked DB screen-mount was written against).
function makeNav(state) {
  const nav = {
    navigate: jest.fn(), goBack: jest.fn(), replace: jest.fn(), push: jest.fn(), pop: jest.fn(),
    popToTop: jest.fn(), reset: jest.fn(), setOptions: jest.fn(), setParams: jest.fn(), dispatch: jest.fn(),
    addListener: jest.fn(() => () => {}), removeListener: jest.fn(), canGoBack: jest.fn(() => true),
    isFocused: jest.fn(() => true), getId: jest.fn(() => 'test-route'),
    getState: jest.fn(() => state || { routes: [], index: 0 }),
  };
  nav.getParent = jest.fn(() => nav);
  return nav;
}

async function mountScreen(Screen, props = {}) {
  const errors = [];
  const origErr = console.error;
  console.error = (msg, ..._rest) => {
    const text = typeof msg === 'string' ? msg : String(msg);
    if (/wrap.*act|environment has been torn down|Cannot log after tests|Each child in a list|Function components cannot be given refs|forwardRef|inside StrictMode|react-test-renderer is deprecated/i.test(text)) return;
    errors.push(text);
  };
  const route = { params: props.params || {}, name: props.routeName || 'Test', key: `${props.routeName || 'Test'}-1` };
  // LOC-1162: `behind` names the routes under this one in its stack (a screen pushed over the logger), so
  // navigation.getState() is what a pushed screen sees on a device and its back control names the screen before it.
  const stackRoutes = [...(props.behind || []).map((name) => ({ key: `${name}-0`, name })), { key: route.key, name: route.name }];
  const navigation = makeNav(props.behind && props.behind.length ? { routes: stackRoutes, index: stackRoutes.length - 1 } : null);
  // useNavigation() / useRoute() read these (mockPreamble.js).
  global.__PAPER_RENDER_NAV__ = navigation;
  global.__PAPER_RENDER_ROUTE__ = route;
  let tree = null;
  const element = () => ENV.React.createElement(props.__rootType || Wrap, {},
    // The app mounts one ToastProvider above every screen (App.js). Here it is mounted only when a variant
    // asks for the real toast (mockPreamble.js), so every other render is exactly as it was.
    global.__PAPER_RENDER_REAL_TOAST__
      ? ENV.React.createElement(require('../../src/components/Toast').ToastProvider, {}, ENV.React.createElement(props.Screen, { navigation, route }))
      : ENV.React.createElement(props.Screen, { navigation, route }),
    props.extra || null,
  );
  // The state-coverage pass's loading state: read the tree at its first commit, before any awaited read resolves.
  if (props.onFirstCommit) {
    try {
      ENV.TestRenderer.act(() => { tree = ENV.TestRenderer.create(element()); });
      props.onFirstCommit(tree);
    } finally {
      console.error = origErr;
    }
    return { tree, errors, navigation };
  }
  try {
    await ENV.TestRenderer.act(async () => { tree = ENV.TestRenderer.create(element()); });
    await ENV.TestRenderer.act(async () => {
      for (let round = 0; round < 6; round += 1) {
        for (let i = 0; i < 25; i += 1) await Promise.resolve();
        await new Promise((r) => setImmediate(r));
      }
    });
  } finally {
    console.error = origErr;
  }
  return { tree, errors, navigation };
}
function Wrap(props) { return ENV.React.createElement(ENV.React.Fragment, null, props.children); }

// ── Tab bar fixture ───────────────────────────────────────────────────────
// RootNavigator.js's MainTabs (D231): five tabs, with its own route names,
// titles and icons. Block 0 below fails if the navigator and this copy part.
// LOC-808 (D232): the redesign shell has six tab routes (Progress is back on the
// bar, Community stays registered but off it), so the fixture follows the flag.
const TAB_DEFS_LIVE = [
  { key: 'HomeTab-1', name: 'HomeTab', title: 'Today', inBar: true, icon: 'today' },
  { key: 'PlansTab-1', name: 'PlansTab', title: 'Train', inBar: true, icon: 'train' },
  { key: 'DiaryTab-1', name: 'DiaryTab', title: 'Nutrition', inBar: true, icon: 'nutrition' },
  { key: 'ProfileTab-1', name: 'ProfileTab', title: 'Coach', inBar: true, icon: 'coach' },
  { key: 'CommunityTab-1', name: 'CommunityTab', title: 'Community', inBar: true, icon: 'community' },
];
const TAB_DEFS_REDESIGN = [
  { key: 'HomeTab-1', name: 'HomeTab', title: 'Today', inBar: true, icon: 'today' },
  { key: 'PlansTab-1', name: 'PlansTab', title: 'Train', inBar: true, icon: 'train' },
  { key: 'DiaryTab-1', name: 'DiaryTab', title: 'Nutrition', inBar: true, icon: 'nutrition' },
  { key: 'ProgressTab-1', name: 'ProgressTab', title: 'Progress', inBar: true, icon: 'progress' },
  { key: 'ProfileTab-1', name: 'ProfileTab', title: 'Coach', inBar: true, icon: 'coach' },
  { key: 'CommunityTab-1', name: 'CommunityTab', title: 'Community', inBar: false, icon: 'community' },
];
const TAB_DEFS = registry.readRedesignFlag() ? TAB_DEFS_REDESIGN : TAB_DEFS_LIVE;
function buildTabBarElement(focusedIndex, nestedRouteName) {
  const Icon = require('../../src/components/Icon').default;
  const VolyumeTabBar = require('../../src/components/VolyumeTabBar').default;
  const routes = TAB_DEFS.map((d, i) => (
    i === focusedIndex && nestedRouteName
      ? { key: d.key, name: d.name, state: { index: 0, routes: [{ name: nestedRouteName }] } }
      : { key: d.key, name: d.name }
  ));
  const descriptors = Object.fromEntries(TAB_DEFS.map((d) => [d.key, {
    options: {
      title: d.title,
      // As RootNavigator draws it (LOC-975, D1): the kit glyph, one per tab, no filled twin.
      tabBarIcon: ({ color }) => ENV.React.createElement(Icon, { name: d.icon, role: 'row', color }),
    },
  }]));
  const navigation = { emit: () => ({ defaultPrevented: false }), navigate: () => {} };
  return ENV.React.createElement(VolyumeTabBar, { state: { index: focusedIndex, routes }, descriptors, navigation });
}

// ── Prepare steps (state a screen needs that the seed does not carry) ─────
// ProOnboardingScreen holds its step in local state and resumes from the
// per-user draft the wizard itself saves (proOnboardingDraft.saveDraft), so
// the training-style step (7) is reached by saving a draft the app's own way.
// The persona is signed in, so the wizard starts past the account step.
async function prepareOnboardingStep7(seed) {
  const { saveDraft } = require('../../src/lib/proOnboardingDraft');
  await saveDraft(seed.userId, 7, {
    firstName: 'Alex', localBWUnits: 'kg', bodyWeight: '82', bodyFat: '', localHeightUnits: 'metric',
    sex: 'male', age: '29', heightCm: '180', experience: 'intermediate',
    sessionLengthMinutes: 60, daysPerWeek: 4, equipment: 'full_gym',
    trainingGoal: 'general', trainingPhase: 'lean_gain', planWeakPoints: [],
  });
}
async function clearOnboardingDraft(seed) {
  await require('../../src/lib/proOnboardingDraft').clearDraft(seed.userId);
}
// The Debug log screen lists the app's own error log. Under the harness that
// log is the mocks' noise (a file system that is not there, a server that
// never answers), not anything the app did, so it is emptied first and the
// screen shows its empty state.
async function clearDebugLog() {
  const errorLog = require('../../src/lib/errorLog');
  await errorLog.clearErrors();
  await errorLog.clearCrashLog();
}
// Community: earlier screens' mounts each run Community's background refresh
// against the mocked-empty transport, which overwrites the seeded "me" cache;
// the hub would then show the logged-out Join card. Write the seeded cache
// again just before the mount (same key, same value seedPersona wrote).
async function restoreCommunityMe(seed) {
  const AsyncStorage = require('@react-native-async-storage/async-storage').default;
  const communityProfile = require('../../src/lib/community/profile');
  // Filled Community: the cached "me" is the fixture's, since the hooks paint the cache and keep it.
  let me = seed.communityMe;
  if (process.env.PAPER_RENDER_COMMUNITY === 'filled') {
    global.__PAPER_RENDER_VIEWER_ID__ = seed.userId;
    me = require('./communityFixtures').answerCommunityRpc('community_get_me');
    // The device's own sharing switches follow the server's (the app does this on a refresh).
    await require('../../src/lib/community/trainingConsistency').mirrorSharingFromServer(seed.userId, me, { fetchStartedAtMs: Date.now() + 1 });
  }
  await AsyncStorage.setItem(communityProfile.meCacheKey(seed.userId), JSON.stringify(me));
}
// A hub segment is remembered per device (CommunityHubScreen HUB_SEGMENT_KEY)
// and a route param then wins over it; clear the memory so each variant is
// exactly the segment its param names.
async function prepareHubSegment(seed) {
  await restoreCommunityMe(seed);
  const AsyncStorage = require('@react-native-async-storage/async-storage').default;
  await AsyncStorage.removeItem('community.hub.segment');
}
// The camera screens read the permission through the vision-camera mock
// (mockPreamble.js). Usability round one (R1-9b): this is the REAL not-granted state, 'denied' ("Camera access needed", "Open Settings",
// "Type it in"). It was 'not-determined', which the screens answer by asking at once, and the mock then granted, so the frame was
// pixel-identical to the base frame.
async function prepareCameraPermission() { global.__PAPER_RENDER_CAMERA_PERMISSION__ = 'denied'; }
async function clearCameraPermission() { global.__PAPER_RENDER_CAMERA_PERMISSION__ = undefined; }
// LOC-970: the logger publishes the open exercise's facts for the full-screen detail (workoutDetailBridge.js);
// the harness mounts the detail alone, so it publishes the same shape the logger does (bench, the third set open,
// 80 kg in the set, 6 to 10 prescribed). The cleanup clears it so no later screen sees a stale logger.
async function prepareWorkoutDetailContext(seed) {
  const { publishWorkoutDetailContext } = require('../../src/lib/workoutDetailBridge');
  const bench = seed.upperExercises[0];
  publishWorkoutDetailContext({
    exercise: { id: bench.id, name: bench.name, equipment: bench.equipment || 'Barbell', primaryMuscle: bench.primaryMuscle },
    routineExercise: { id: `re-${bench.id}`, recommendedSets: 3, recommendedRepsMin: 6, recommendedRepsMax: 10 },
    todayWeight: 80, prescribedBand: { min: 6, max: 10 }, setNumber: 3,
    applySet: () => {}, revertSessionAdjustment: () => {}, dismissReadinessTweak: () => {},
  });
}
async function clearWorkoutDetailContext() {
  require('../../src/lib/workoutDetailBridge').publishWorkoutDetailContext(null);
}
// A reset marker for bench through the app's own save, dated between the persona's older and latest sessions.
async function prepareRecordsReset(seed) {
  const { saveRecordsResets } = require('../../src/lib/database');
  const { withExerciseReset, EMPTY_RECORDS_RESETS } = require('../../src/lib/recordsResets');
  await prepareWorkoutDetailContext(seed);
  await saveRecordsResets(withExerciseReset(EMPTY_RECORDS_RESETS, seed.upperExercises[0].id, Date.now() - 20 * 24 * 60 * 60 * 1000), seed.userId);
}
async function clearRecordsReset(seed) {
  const { saveRecordsResets } = require('../../src/lib/database');
  const { EMPTY_RECORDS_RESETS } = require('../../src/lib/recordsResets');
  await saveRecordsResets(EMPTY_RECORDS_RESETS, seed.userId);
  await clearWorkoutDetailContext();
}
// LOC-1162: a set the logger logs is saved to the database (the screen's own save), so the next render would find it in
// the exercise's history: a personal best logged once is no record the second time. Every variant that logs a set removes
// what it saved (the app's own deleteWorkoutSet), so each picture starts from the persona's seeded history.
async function clearLoggedSets(seed) {
  const database = require('../../src/lib/database');
  for (const set of await database.getWorkoutSetsForWorkout('paper-render-active')) {
    await database.deleteWorkoutSet(seed.userId, set.id);
  }
}
const INTERACT_CLEANUP = { logOneMoreSet: clearLoggedSets, warmupAmongRows: clearLoggedSets, logPersonalBest: clearLoggedSets, typeAndLogPersonalBest: clearLoggedSets, typeAndLogCompanionSet: clearLoggedSets, showUndoToast: clearLoggedSets, somethingLeft: clearLoggedSets };
const VARIANT_CLEANUP = { bankedDay: (seed) => clearDayMealPlan(seed), trainingDays: clearTrainingDays, journeyRecordLine: async (seed) => { await clearLoggedSets(seed); await clearWorkoutDetailContext(); }, journeyRecordsCompanion: async (seed) => { await clearLoggedSets(seed); await clearWorkoutDetailContext(); }, cameraPermission: clearCameraPermission, recordsReset: clearRecordsReset, blockEnded: clearBlockEnded, pastBlocks: clearPastBlocks, progressScans: clearProgressScans, earlyOffDay: clearEarlyCheckin, earlyDayLate: clearEarlyCheckin, earlyFirstWeek: clearEarlyCheckin, earlyFewWeights: clearEarlyCheckin, noCoachHistory: clearNoCoachHistory, noReviewsFewWeights: clearNoReviewsEarly, noReviewsFirstWeek: clearNoReviewsEarly, noReviewsPlain: clearNoCoachHistory };
// LOC-1027 (F-262): the person whose coaching is not set up (a quick start): `coachingDeferred` is the marker
// isCoachingSetUp reads. The next screen's setState replaces the profile whole, so nothing leaks onward.
async function prepareCoachingNotSet() {
  ENV.useAppStore.setState({ userProfile: { ...ENV.useAppStore.getState().userProfile, coachingDeferred: true } });
}

// Lane F6 (N-027): coaching paused. `coachingPausedAt` is the field coachingPause.js reads; the pause is in effect only
// when the person has no open flag and no rapid-loss trend (both read from the seeded database). The next screen's
// setState replaces the profile whole, so nothing leaks onward.
async function prepareCoachingPaused() {
  ENV.useAppStore.setState({ userProfile: { ...ENV.useAppStore.getState().userProfile, coachingPausedAt: '2026-12-14T09:00:00.000Z' } });
}

// LOC-1207 (F-260): the person has set milk as an allergen, so the food detail sheet draws its allergen line.
// The next screen's setState replaces the profile whole, so nothing leaks onward.
// F5 (N-032): milk and tree nuts set, for a scanned bar whose pack data lists milk and may contain nuts.
async function prepareAllergenMilkNuts() {
  ENV.useAppStore.setState({ userProfile: { ...ENV.useAppStore.getState().userProfile, mealPlanExcludeTags: ['milk', 'nuts'] } });
}
// "Plan a bigger day": today carries a planned higher-calorie day (300 more today, 50 fewer on each of the next six
// days, so the week's total holds), with the day plan the meal builder then draws at that size. The next screen's
// setState replaces the profile whole, so the bank does not leak onward; the plan is removed by the cleanup.
async function prepareBankedDay(seed) {
  await prepareDayMealPlan(seed);
  const { todayLocalKey, localDayKey, parseLocalDay } = require('../../src/lib/dayKey');
  const today = todayLocalKey();
  const perDayDeltaKcal = { [today]: 300 };
  for (let i = 1; i <= 6; i += 1) {
    const d = parseLocalDay(today);
    d.setDate(d.getDate() + i);
    perDayDeltaKcal[localDayKey(d.getTime())] = -50;
  }
  ENV.useAppStore.setState({ userProfile: { ...ENV.useAppStore.getState().userProfile, calorieBank: { bigDayKey: today, appliedAt: Date.now(), perDayDeltaKcal } } });
}
// "Training days" (D252): today and the day after next as training days at +150 over what is left of the week, the
// other remaining days giving it back so the deltas sum to zero. Late in the week the span runs on into the next days,
// so there is always a rest day. The cleanup takes the plan off the profile.
async function prepareTrainingDays() {
  const { todayLocalKey } = require('../../src/lib/dayKey');
  const { shiftDate, weekDatesMon } = require('../../src/lib/food/diaryDates');
  const today = todayLocalKey();
  let days = weekDatesMon(today).filter((d) => d >= today);
  if (days.length < 4) days = [0, 1, 2, 3].map((i) => shiftDate(today, i));
  const bigDayKeys = [days[0], days[2]];
  const rest = days.filter((d) => !bigDayKeys.includes(d));
  const total = 150 * bigDayKeys.length;
  const perDayDeltaKcal = {};
  bigDayKeys.forEach((d) => { perDayDeltaKcal[d] = 150; });
  rest.forEach((d, i) => { perDayDeltaKcal[d] = -(Math.floor(total / rest.length) + (i < total % rest.length ? 1 : 0)); });
  const calorieBank = { weekStartKey: weekDatesMon(today)[0], purpose: 'training', bigDayKey: today, bigDayKeys, perDayDeltaKcal, appliedAt: Date.now() };
  ENV.useAppStore.setState({ userProfile: { ...ENV.useAppStore.getState().userProfile, calorieBank } });
}
async function clearTrainingDays() {
  ENV.useAppStore.setState({ userProfile: { ...ENV.useAppStore.getState().userProfile, calorieBank: null } });
}
async function prepareAllergenMilk() {
  ENV.useAppStore.setState({ userProfile: { ...ENV.useAppStore.getState().userProfile, mealPlanExcludeTags: ['milk'] } });
}

// LOC-1117: Training blocks in the two states the stored persona does not reach: the block has run its length
// (so "Block finished" and "Start next block" draw) and with earlier blocks listed. Both write through SQL and
// the cleanup puts the rows back, so no later screen sees them.
const NOW_DAYS = 86400000;
async function prepareBlockEnded(seed) {
  const d = await require('../../src/lib/database').db();
  const row = await d.getFirstAsync('SELECT id, start_date FROM mesocycles WHERE user_id = ? AND is_active = 1', [seed.userId]);
  if (!row) return;
  global.__PAPER_RENDER_BLOCK_START__ = { id: row.id, start: row.start_date };
  await d.runAsync('UPDATE mesocycles SET start_date = ? WHERE id = ?', [new Date(NOW_MS - 48 * NOW_DAYS).toISOString(), row.id]);
}
async function clearBlockEnded(seed) {
  const saved = global.__PAPER_RENDER_BLOCK_START__;
  global.__PAPER_RENDER_BLOCK_START__ = null;
  if (!saved) return;
  const d = await require('../../src/lib/database').db();
  await d.runAsync('UPDATE mesocycles SET start_date = ? WHERE id = ?', [saved.start, saved.id]);
}
async function preparePastBlocks(seed) {
  const d = await require('../../src/lib/database').db();
  const past = [['Upper Lower 4-Day', 120, 78], ['Push Pull Legs', 200, 130]];
  for (let i = 0; i < past.length; i += 1) {
    const [name, startAgo, endAgo] = past[i];
    // eslint-disable-next-line no-await-in-loop
    await d.runAsync(
      'INSERT INTO mesocycles (id, user_id, name, start_date, end_date, duration_weeks, focus, is_active, created_at, updated_at) VALUES (?, ?, ?, ?, ?, 6, ?, 0, ?, ?)',
      [`paper-render-past-${i}`, seed.userId, name, new Date(NOW_MS - startAgo * NOW_DAYS).toISOString(), new Date(NOW_MS - endAgo * NOW_DAYS).toISOString(), 'hypertrophy', NOW_MS - startAgo * NOW_DAYS, NOW_MS - endAgo * NOW_DAYS],
    );
  }
}
async function clearPastBlocks(seed) {
  const d = await require('../../src/lib/database').db();
  await d.runAsync("DELETE FROM mesocycles WHERE user_id = ? AND id LIKE 'paper-render-past-%'", [seed.userId]);
}
// LOC-1217 (F-105..F-110, F-261): the photos screen with two saved, scored check-ins, the state the persona does not
// reach (it has no saved photos). Rows go in through SQL in the shape finishProgressScanSession stores, and the photo
// folder listing is answered for this user only; the cleanup removes both, so no later screen sees them.
const SCAN_POSES = ['front', 'side', 'back'];
async function prepareProgressScans(seed) {
  const d = await require('../../src/lib/database').db();
  const fs = require('expo-file-system/legacy');
  const { upsertPhotoMeta } = require('../../src/lib/progressPhotoMeta');
  const names = [];
  const sets = [[28, 64, 'Lean', 'medium'], [7, 66, 'Lean', 'high']];
  for (let i = 0; i < sets.length; i += 1) {
    const [ago, score, band, tier] = sets[i];
    const t = NOW_MS - ago * NOW_DAYS;
    const signals = { physiqueAssessment: { visualLeannessScore: score, leannessBandLabel: band, scanConfidenceTier: tier } };
    // eslint-disable-next-line no-await-in-loop
    await d.runAsync(
      `INSERT INTO progress_scan_sessions (id, user_id, captured_at, status, analysis_status, required_poses_complete,
        trend_direction, trend_magnitude_pct_points, quality_label, signals_json, created_at, updated_at)
       VALUES (?, ?, ?, 'complete', 'measured', 1, ?, ?, 'good', ?, ?, ?)`,
      [`paper-render-scan-${i}`, seed.userId, t, i ? 'leaner' : null, i ? -0.6 : null, JSON.stringify(signals), t, t],
    );
    for (let p = 0; p < SCAN_POSES.length; p += 1) {
      const name = `${t + p}.jpg`;
      names.push(name);
      // eslint-disable-next-line no-await-in-loop
      await d.runAsync(
        'INSERT INTO progress_scan_assets (id, scan_id, user_id, pose, photo_name, uri, taken_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        [`paper-render-scan-${i}-${p}`, `paper-render-scan-${i}`, seed.userId, SCAN_POSES[p], name, `/tmp/${name}`, t + p, t + p],
      );
      // eslint-disable-next-line no-await-in-loop
      await upsertPhotoMeta(seed.userId, name, { pose: SCAN_POSES[p], takenAt: t + p });
    }
  }
  global.__PAPER_RENDER_SCAN_NAMES__ = names.slice();
  fs.readDirectoryAsync.mockImplementation((dir) => Promise.resolve(String(dir).includes('/users/') ? names.slice() : []));
}
async function clearProgressScans(seed) {
  const { deletePhotoMeta } = require('../../src/lib/progressPhotoMeta');
  const d = await require('../../src/lib/database').db();
  await d.runAsync("DELETE FROM progress_scan_assets WHERE user_id = ? AND id LIKE 'paper-render-scan-%'", [seed.userId]);
  await d.runAsync("DELETE FROM progress_scan_sessions WHERE user_id = ? AND id LIKE 'paper-render-scan-%'", [seed.userId]);
  for (const name of global.__PAPER_RENDER_SCAN_NAMES__ || []) {
    // eslint-disable-next-line no-await-in-loop
    await deletePhotoMeta(seed.userId, name);
  }
  global.__PAPER_RENDER_SCAN_NAMES__ = null;
  require('expo-file-system/legacy').readDirectoryAsync.mockImplementation(() => Promise.reject(new Error('paper-render: no folder listing')));
}
// LOC-1205 (F-066): the weekly check-in always opens; an early one says why in one calm note. The persona is on its
// check-in day with a full week of weigh-ins, so each reason is made by moving ONE input (the check-in day, or which
// morning weights count) and the cleanup puts it back, so no later screen sees it.
async function setCheckinDay(day) {
  const AsyncStorage = require('@react-native-async-storage/async-storage').default;
  const prefs = JSON.parse((await AsyncStorage.getItem('@volyume_notification_prefs')) || '{}');
  await AsyncStorage.setItem('@volyume_notification_prefs', JSON.stringify({ ...prefs, checkinDay: day }));
}
async function hideWeights(seed, keep) {
  const d = await require('../../src/lib/database').db();
  const rows = await d.getAllAsync('SELECT id, logged_at FROM morning_weights WHERE user_id = ? AND deleted_at IS NULL ORDER BY logged_at DESC', [seed.userId]);
  const hide = rows.filter((r, i) => keep(r, i)).map((r) => r.id);
  global.__PAPER_RENDER_HIDDEN_WEIGHTS__ = hide;
  for (const id of hide) {
    // eslint-disable-next-line no-await-in-loop
    await d.runAsync('UPDATE morning_weights SET deleted_at = 1 WHERE id = ?', [id]);
  }
}
async function clearEarlyCheckin(seed) {
  await setCheckinDay(new Date(NOW_MS).getDay());
  const ids = global.__PAPER_RENDER_HIDDEN_WEIGHTS__ || [];
  global.__PAPER_RENDER_HIDDEN_WEIGHTS__ = null;
  const d = await require('../../src/lib/database').db();
  for (const id of ids) {
    // eslint-disable-next-line no-await-in-loop
    await d.runAsync('UPDATE morning_weights SET deleted_at = NULL WHERE id = ?', [id]);
  }
}
async function prepareEarlyOffDay() { await setCheckinDay(0); }
async function prepareEarlyDayLate() { await setCheckinDay((new Date(NOW_MS).getDay() + 6) % 7); }
// Under 5 days of weigh-ins: only the last three days stay.
async function prepareEarlyFirstWeek(seed) { await hideWeights(seed, (r) => r.logged_at < NOW_MS - 3 * NOW_DAYS); }
// Plenty of history but two mornings in the last week: the two newest stay, plus everything older than 8 days.
async function prepareEarlyFewWeights(seed) { await hideWeights(seed, (r, i) => r.logged_at >= NOW_MS - 8 * NOW_DAYS && i >= 2); }
// LOC-1205: Coach history with no reviews yet (the empty state names what a check-in now does). Hides the persona's
// coach outputs for the picture; the cleanup brings them back.
async function prepareNoCoachHistory(seed) {
  const d = await require('../../src/lib/database').db();
  const rows = await d.getAllAsync('SELECT id FROM coach_outputs WHERE user_id = ? AND deleted_at IS NULL', [seed.userId]);
  global.__PAPER_RENDER_HIDDEN_OUTPUTS__ = rows.map((r) => r.id);
  await d.runAsync('UPDATE coach_outputs SET deleted_at = 1 WHERE user_id = ? AND deleted_at IS NULL', [seed.userId]);
}
async function clearNoCoachHistory() {
  const ids = global.__PAPER_RENDER_HIDDEN_OUTPUTS__ || [];
  global.__PAPER_RENDER_HIDDEN_OUTPUTS__ = null;
  const d = await require('../../src/lib/database').db();
  for (const id of ids) {
    // eslint-disable-next-line no-await-in-loop
    await d.runAsync('UPDATE coach_outputs SET deleted_at = NULL WHERE id = ?', [id]);
  }
}
async function prepareNoReviewsFewWeights(seed) { await prepareNoCoachHistory(seed); await prepareEarlyFewWeights(seed); }
async function prepareNoReviewsFirstWeek(seed) { await prepareNoCoachHistory(seed); await prepareEarlyFirstWeek(seed); }
async function clearNoReviewsEarly(seed) { await clearNoCoachHistory(); await clearEarlyCheckin(seed); }
const VARIANT_PREPARE = { bankedDay: prepareBankedDay, trainingDays: prepareTrainingDays, hubSegment: prepareHubSegment, cameraPermission: prepareCameraPermission, recordsReset: prepareRecordsReset, coachingNotSet: prepareCoachingNotSet, coachingPaused: prepareCoachingPaused, allergenMilk: prepareAllergenMilk, allergenMilkNuts: prepareAllergenMilkNuts, blockEnded: prepareBlockEnded, pastBlocks: preparePastBlocks, progressScans: prepareProgressScans, earlyOffDay: prepareEarlyOffDay, earlyDayLate: prepareEarlyDayLate, earlyFirstWeek: prepareEarlyFirstWeek, earlyFewWeights: prepareEarlyFewWeights, noCoachHistory: prepareNoCoachHistory, noReviewsFewWeights: prepareNoReviewsFewWeights, noReviewsFirstWeek: prepareNoReviewsFirstWeek, noReviewsPlain: prepareNoCoachHistory };

// A variant's own taps (LOC-980, H2): `interactKey` names a step run on the mounted tree, through the screen's
// own handlers, before the picture is taken. The logger's personal best is the next set's Log set button: the
// screen logs the set against the seeded history, works out the record, marks the row "Personal best"
// and says "New personal best: ..." through the app's own toast (the real ToastProvider, `realToast`).
// The step fails loudly if the button is missing or the screen shows no record, so a state that cannot be
// reached is never rendered as if it had been.
const pressAll = (tree, testID) => tree.root.findAll((n) => n.props && n.props.testID === testID && typeof n.props.onPress === 'function');
const settle = () => ENV.TestRenderer.act(async () => {
  for (let round = 0; round < 6; round += 1) {
    for (let i = 0; i < 25; i += 1) await Promise.resolve();
    await new Promise((r) => setImmediate(r));
  }
});
async function logPersonalBest(tree) {
  // Owner order 19 Dec 2026: one tap logs the numbers the logger filled in (it used to take two, the first only
  // confirming them with a "These numbers are a suggestion" toast, LOC-860 F-180). The old second tap found no Log set
  // button once the exercise was done, which failed this frame. The first match is the CheckButton the set row draws;
  // its onPress is the screen's own.
  const buttons = pressAll(tree, 'volyume-btn-complete-set');
  if (!buttons.length) throw new Error('logPersonalBest: no "Log set" button (testID volyume-btn-complete-set) to log the set');
  await ENV.TestRenderer.act(async () => { await buttons[0].props.onPress(); });
  await settle();
  const texts = JSON.stringify(tree.toJSON());
  // The record's one signal is the row's personal best marker ("PB" in the Last column, "Personal best" under the row at
  // large text; testID volyume-record-flag either way). The "New personal best" toast is raised only when it carries
  // Share (a saved video of the set, ActiveWorkoutScreen noteRecord), and the persona has none, so the toast is not part
  // of this state (LOC-1100: it was the harness's stale expectation that failed this frame).
  for (const want of ['"volyume-record-flag"']) {
    if (!texts.includes(want)) throw new Error(`logPersonalBest: the logged set drew no ${want} (the row's personal best marker is the state this variant renders)`);
  }
}
// LOC-1162: the logger on Barbell Bench Press with a heavier set typed in and logged: the open set's weight and reps
// wells are tapped (the screen's own onPress), the numbers go in through the field the well becomes, and the set is
// logged by the screen's own Log set button. 85 kg for 7 beats the persona's heaviest bench (82.5 kg) and best estimated 1RM, so the row earns
// "Personal best" and the rest timer starts (the screen's own startRest), exactly as a person's would.
async function typeAndLogSet(tree, weightText, repsText, { expectMarker }) {
  const find = (testID) => tree.root.findAll((n) => n.props && n.props.testID === testID && typeof n.props.onPress === 'function');
  const typeInto = async (testID, value) => {
    const well = find(testID);
    if (!well.length) throw new Error(`typeAndLogPersonalBest: no well ${testID}`);
    await ENV.TestRenderer.act(async () => { await well[0].props.onPress(); });
    await settle();
    const fields = tree.root.findAll((n) => n.props && typeof n.props.onChangeText === 'function' && n.props.selectTextOnFocus);
    if (!fields.length) throw new Error(`typeAndLogPersonalBest: tapping ${testID} opened no field`);
    await ENV.TestRenderer.act(async () => { await fields[0].props.onChangeText(String(value)); });
    await settle();
  };
  await typeInto('volyume-well-weight', weightText);
  await typeInto('volyume-well-reps', repsText);
  const logOnce = async () => {
    const buttons = pressAll(tree, 'volyume-btn-complete-set');
    if (!buttons.length) throw new Error('typeAndLogPersonalBest: no "Log set" button');
    await ENV.TestRenderer.act(async () => { await buttons[0].props.onPress(); });
    await settle();
  };
  await logOnce();
  // The typed wells leave the keyboard bar up, which a phone shows only with its keyboard. The person taps OK (the
  // bar's own dismiss) so the keyboard is down: the rest card shows Adjust again and the record line stays (LOC-1168).
  const ok = pressAll(tree, 'volyume-bar-ok');
  if (ok.length) {
    await ENV.TestRenderer.act(async () => { await ok[0].props.onPress(); });
    await settle();
  }
  const texts = JSON.stringify(tree.toJSON());
  if (expectMarker && !texts.includes('"volyume-record-flag"')) {
    const leaves = []; const walk = (n) => { if (typeof n === 'string') leaves.push(n); else if (n && n.children) n.children.forEach(walk); }; walk(tree.toJSON());
    throw new Error(`typeAndLogPersonalBest: the logged set drew no "Personal best" marker :: ${leaves.join('|').slice(0, 900)}`);
  }
}
const typeAndLogPersonalBest = (tree) => typeAndLogSet(tree, '85', '7', { expectMarker: true });
// LOC-1167 (CEO ruling B): a heavier set for fewer reps (85 kg for 2 after the persona's 82.5 kg for 6). detectPR does not
// celebrate it (F-177), so the row carries no "Personal best" and no Records link; it still takes the Heaviest lift card
// and a 2-rep row, which Records must name and mark when opened from the logger's own Records button.
const typeAndLogCompanionSet = (tree) => typeAndLogSet(tree, '85', '2', { expectMarker: false });
// LOC-1119: a barcode read on the Scan barcode screen, with the lookup left pending, so the screen draws its
// "Looking it up" state. The camera mock's code scanner is the screen's own `onCodeScanned`.
async function scanResolving(tree) {
  const waterfall = require('../../src/lib/food/waterfall');
  jest.spyOn(waterfall, 'resolveBarcode').mockImplementation(() => new Promise(() => {}));
  const cam = tree.root.findAll((n) => n.props && n.props.codeScanner && typeof n.props.codeScanner.onCodeScanned === 'function')[0];
  if (!cam) throw new Error('scanResolving: no camera with a code scanner on the Scan barcode screen');
  await ENV.TestRenderer.act(async () => { cam.props.codeScanner.onCodeScanned([{ value: '5000112637922', type: 'ean-13' }]); });
  await settle();
  if (!JSON.stringify(tree.toJSON()).includes('Looking it up')) throw new Error('scanResolving: the screen did not draw "Looking it up"');
}
// LOC-1100 (defect 15): the logger with a real toast showing. RE-POINTED (19 Dec 2026): the "These numbers are a
// suggestion" toast is gone (owner order: one tap logs a suggested set), which is why this frame failed. The toast here is
// the app's own "Set removed" undo toast, raised by removing a set still to come through its row sheet (the screen's
// own removePendingRow), so the picture still shows where a toast sits against the rest card and Previous / Next.
async function showUndoToast(tree) {
  await pendingRowSheet(tree);
  const remove = pressAll(tree, 'volyume-setrow-sheet-remove');
  if (!remove.length) throw new Error('showUndoToast: no Remove set row in the row sheet');
  await ENV.TestRenderer.act(async () => { await remove[0].props.onPress(); await new Promise((r) => setTimeout(r, 50)); });
  await settle();
  if (!JSON.stringify(tree.toJSON()).includes('Set removed')) throw new Error('showUndoToast: no toast is showing');
}
// Owner review on the phone, 19 Dec 2026: the warm-up actions are the first rows of the exercise's More sheet (the header
// is a six-cell toolbar), so the steps open More (the toolbar's sixth cell) to reach them. A row closes the sheet; a
// look-only check closes it through the sheet's own onClose.
async function openMore(tree, why = 'openMore') {
  const more = pressAll(tree, 'volyume-section-more');
  if (!more.length) throw new Error(`${why}: no More cell (testID volyume-section-more)`);
  await ENV.TestRenderer.act(async () => { await more[0].props.onPress(); });
  await settle();
}
async function closeMore(tree) {
  const sheet = tree.root.findAll((n) => n.props && n.props.accessibilityLabel === 'Exercise options' && n.props.visible === true && typeof n.props.onClose === 'function');
  if (!sheet.length) return;
  await ENV.TestRenderer.act(async () => { sheet[0].props.onClose(); });
  await settle();
}
async function moreHas(tree, testID) {
  await openMore(tree);
  const has = pressAll(tree, testID).length > 0;
  await closeMore(tree);
  return has;
}
async function pressInMore(tree, testID, why) {
  await openMore(tree, why);
  await press1(tree, testID, why);
}
// LOC-1170: the logger with the warm-up ramp queued. Taps the screen's own "Add warm-up sets", so the row of actions under
// the table also draws "Skip warm-ups". A step that finds no such control fails loudly.
async function queueWarmups(tree) {
  // The persona's logger exercises carry no compound/isolation tag, and the ramp is offered on a compound lift only, so the
  // exercise on screen is tagged compound for this state (what the exercise library says of every barbell press and row).
  await ENV.TestRenderer.act(async () => {
    ENV.useAppStore.setState((st) => ({
      workoutExercises: st.workoutExercises.map((we, i) => (i === st.currentExerciseIndex ? { ...we, exercise: { ...we.exercise, compoundIsolation: 'compound' } } : we)),
    }));
  });
  await settle();
  const find = () => tree.root.findAll((n) => n.props && typeof n.props.accessibilityLabel === 'string'
    && n.props.accessibilityLabel.startsWith('Add warm-up sets before') && typeof n.props.onPress === 'function');
  await openMore(tree, 'queueWarmups');
  // A ramp already lined up (the logger restores the exercise's saved draft) leaves nothing to add: the state is reached.
  if (!find().length && !pressAll(tree, 'volyume-btn-skip-warmups').length) throw new Error('queueWarmups: no "Add warm-up sets" control on this exercise');
  if (find().length) {
    await ENV.TestRenderer.act(async () => { await find()[0].props.onPress(); });
    await settle();
  } else {
    await closeMore(tree);
  }
  if (!(await moreHas(tree, 'volyume-btn-skip-warmups'))) throw new Error('queueWarmups: no "Skip warm-ups" after the ramp was queued');
}
// LOC-1197 (R116, R250): the warm-up ramp is queued, then the person flips the entry to Working (the set type picker's
// own option) and logs a working set with the ramp outstanding. The warm-ups stay: the next one loads as the entry.
// Each step taps only the screen's own controls and fails loudly when one is missing.
async function logWorkingSetWithWarmupsOutstanding(tree, afterQueued) {
  await queueWarmups(tree);
  if (afterQueued) await afterQueued();
  const marker = pressAll(tree, 'volyume-set-type-btn');
  if (!marker.length) throw new Error('warmups after working set: no set type marker on the entry');
  await ENV.TestRenderer.act(async () => { await marker[0].props.onPress(); });
  await settle();
  // the marker now opens the row sheet (slice 2): its Set type row opens the list
  const typeRow = pressAll(tree, 'volyume-setrow-sheet-type');
  if (!typeRow.length) throw new Error('warmups after working set: no Set type row in the row sheet');
  await ENV.TestRenderer.act(async () => { await typeRow[0].props.onPress(); });
  await settle();
  const working = tree.root.findAll((n) => n.props && typeof n.props.accessibilityLabel === 'string'
    && n.props.accessibilityLabel.startsWith('Working. ') && typeof n.props.onPress === 'function');
  if (!working.length) throw new Error('warmups after working set: no Working option in the set type picker');
  await ENV.TestRenderer.act(async () => { await working[0].props.onPress(); });
  await settle();
  // Owner order 19 Dec 2026: one tap logs the numbers the screen filled in (it used to take two, the first only
  // confirming them). The old second tap logged a second set, which on a superset logged the partner's set and jumped
  // back, so the warmups-superset frame never saw the jump.
  {
    const buttons = pressAll(tree, 'volyume-btn-complete-set');
    if (!buttons.length) throw new Error('warmups after working set: no Log set button');
    await ENV.TestRenderer.act(async () => { await buttons[0].props.onPress(); });
    await settle();
  }
  if (!(await moreHas(tree, 'volyume-btn-skip-warmups'))) throw new Error('warmups after working set: Skip warm-ups is gone, the ramp was dropped');
}
// (a) the picture is taken here: the warm-up is the entry, the rest still lined up, Skip warm-ups under the table.
const warmupsAfterWorking = logWorkingSetWithWarmupsOutstanding;
// (b) every outstanding warm-up logged in turn: the working entry comes back and Skip warm-ups is gone.
async function warmupsLastLogged(tree) {
  await logWorkingSetWithWarmupsOutstanding(tree);
  // eslint-disable-next-line no-await-in-loop
  for (let guard = 0; guard < 8 && (await moreHas(tree, 'volyume-btn-skip-warmups')); guard += 1) {
    // one tap logs (owner order 19 Dec 2026)
    const buttons = pressAll(tree, 'volyume-btn-complete-set');
    if (!buttons.length) throw new Error('warmups last logged: no Log set button');
    // eslint-disable-next-line no-await-in-loop
    await ENV.TestRenderer.act(async () => { await buttons[0].props.onPress(); });
    // eslint-disable-next-line no-await-in-loop
    await settle();
  }
  if (await moreHas(tree, 'volyume-btn-skip-warmups')) throw new Error('warmups last logged: warm-ups still outstanding after logging them all');
}
// (c) Skip warm-ups tapped with warm-ups outstanding after a working set.
async function warmupsSkipped(tree) {
  await logWorkingSetWithWarmupsOutstanding(tree);
  await pressInMore(tree, 'volyume-btn-skip-warmups', 'warmupsSkipped');
  if (await moreHas(tree, 'volyume-btn-skip-warmups')) throw new Error('warmups skipped: Skip warm-ups is still drawn');
}
// (d) a superset: A and the next exercise share a group; the working set on A jumps to the partner; back on A the
// warm-up entry and the rest of the ramp are there.
async function warmupsSuperset(tree) {
  const start = ENV.useAppStore.getState().currentExerciseIndex;
  // The ramp is queued first ("Add warm-up sets" is not offered on a superset member), then the exercise and the next
  // are put in one group, as a person's ramp from the exercise menu would meet a superset.
  const group = async () => {
    await ENV.TestRenderer.act(async () => {
      ENV.useAppStore.setState((st) => ({
        workoutExercises: st.workoutExercises.map((we, i) => (i === start || i === start + 1 ? { ...we, supersetGroupId: 'ss-1197' } : we)),
      }));
    });
    await settle();
  };
  try {
    await logWorkingSetWithWarmupsOutstanding(tree, group);
  } catch (e) {
    // the jump leaves the partner on screen, so Skip warm-ups is absent there by design; any other failure is real
    if (!/Skip warm-ups is gone/.test(String(e && e.message))) throw e;
  }
  if (ENV.useAppStore.getState().currentExerciseIndex === start) throw new Error('warmups superset: the working set did not jump to the partner');
  await ENV.TestRenderer.act(async () => { ENV.useAppStore.setState({ currentExerciseIndex: start }); });
  await settle();
  // The screen's own "Superset coming up" sheet opens when the group is first met; the person taps "Got it, start".
  const headsUp = () => tree.root.findAll((n) => n.props && typeof n.props.onPrimary === 'function' && n.props.primaryLabel === 'Got it, start');
  if (headsUp().length) {
    await ENV.TestRenderer.act(async () => { await headsUp()[0].props.onPrimary(); });
    await settle();
  }
  if (!(await moreHas(tree, 'volyume-btn-skip-warmups'))) throw new Error('warmups superset: back on the first exercise the warm-ups are gone');
}
// LOC-1086: the workout summary with a toast showing. Taps the screen's own "Save this workout to reuse", then
// confirms the name sheet it opens (its onConfirm), so the app's own "saved to Saved workouts" toast is on screen.
async function saveSummaryTemplate(tree) {
  const find = () => tree.root.findAll((n) => n.props && n.props.accessibilityLabel === 'Save this workout to reuse' && typeof n.props.onPress === 'function');
  if (!find().length) throw new Error('saveSummaryTemplate: no "Save this workout to reuse" button');
  await ENV.TestRenderer.act(async () => { await find()[0].props.onPress(); });
  await settle();
  const sheet = tree.root.findAll((n) => n.props && typeof n.props.onConfirm === 'function' && n.props.visible === true);
  if (!sheet.length) throw new Error('saveSummaryTemplate: the name sheet did not open');
  await ENV.TestRenderer.act(async () => { await sheet[0].props.onConfirm(); });
  await settle();
  const texts = JSON.stringify(tree.toJSON());
  if (!/saved to Saved workouts|Could not save this workout/.test(texts)) throw new Error('saveSummaryTemplate: no toast is showing');
}
// Slice 2, W and 4 (2026-12-18): the logger's own taps for the new states. Each step fails loudly when its control is missing.
const press1 = async (tree, testID, why) => {
  const found = pressAll(tree, testID);
  if (!found.length) throw new Error(`${why}: no control with testID ${testID}`);
  await ENV.TestRenderer.act(async () => { await found[0].props.onPress(); });
  await settle();
};
const openExercisesSheet = (tree) => press1(tree, 'volyume-exercise-position', 'openExercisesSheet');
const openMoreSheet = (tree) => press1(tree, 'volyume-section-more', 'openMoreSheet');
const nextRowSheet = (tree) => press1(tree, 'volyume-set-type-btn', 'nextRowSheet');
async function pendingRowSheet(tree) {
  const marks = tree.root.findAll((n) => n.props && typeof n.props.accessibilityLabel === 'string' && /^Set \d+ options$/.test(n.props.accessibilityLabel) && typeof n.props.onPress === 'function');
  if (!marks.length) throw new Error('pendingRowSheet: no set number to press');
  // the highest set number is a row still to come
  const last = marks.reduce((a, b) => (Number(b.props.accessibilityLabel.match(/\d+/)[0]) > Number(a.props.accessibilityLabel.match(/\d+/)[0]) ? b : a));
  await ENV.TestRenderer.act(async () => { await last.props.onPress(); });
  await settle();
}
async function logOneMoreSet(tree) {
  // Owner order 19 Dec 2026: one tap logs the numbers the screen filled in (it used to take two).
  await press1(tree, 'volyume-btn-complete-set', 'logOneMoreSet');
}
async function queueWarmupsIsolation(tree) {
  await ENV.TestRenderer.act(async () => {
    ENV.useAppStore.setState((st) => ({
      workoutExercises: st.workoutExercises.map((we, i) => (i === st.currentExerciseIndex ? { ...we, exercise: { ...we.exercise, compoundIsolation: 'isolation' } } : we)),
    }));
  });
  await settle();
  await pressInMore(tree, 'volyume-btn-add-warmups', 'queueWarmupsIsolation');
}
async function warmupsAddAnother(tree) {
  await queueWarmupsIsolation(tree);
  await pressInMore(tree, 'volyume-btn-add-warmups', 'warmupsAddAnother');
}
// The app's own "Something left" dialog (AppAlert, rebuilt on the kit Button): on the last exercise, every set is logged
// through the screen's own check while earlier exercises are untouched, so the screen raises the dialog itself. The
// variant mounts AppAlertHost (`alertHost`), as App.js does above every screen.
async function somethingLeft(tree) {
  const shown = () => JSON.stringify(tree.toJSON()).includes('Something left');
  for (let tap = 0; tap < 16 && !shown(); tap += 1) {
    const buttons = pressAll(tree, 'volyume-btn-complete-set');
    if (!buttons.length) break;
    // eslint-disable-next-line no-await-in-loop
    await ENV.TestRenderer.act(async () => { await buttons[0].props.onPress(); });
    // eslint-disable-next-line no-await-in-loop
    await settle();
  }
  if (!shown()) throw new Error('somethingLeft: the "Something left" dialog did not show after logging the last exercise');
}
async function warmupAmongRows(tree) {
  await queueWarmups(tree);
  await logOneMoreSet(tree);
}
async function oneExerciseWorkout(tree) {
  await ENV.TestRenderer.act(async () => {
    ENV.useAppStore.setState((st) => ({ workoutExercises: [st.workoutExercises[st.currentExerciseIndex]], currentExerciseIndex: 0 }));
  });
  await settle();
}
// Q-4 (usability round one, 2026-12-20): the exercise picker in add mode, drawn on the Log a past workout screen the way the
// logger lane drew it. "Add an exercise" is the screen's own button; the rows are ticked through each row's own press, so the
// pinned "Add N exercises" button and the ticked circles are the real screen's. Fails loudly when a control is missing.
async function openPickerAdd(tree, ticks) {
  const open = tree.root.findAll((n) => n.props && n.props.title === 'Add an exercise' && typeof n.props.onPress === 'function');
  if (!open.length) throw new Error('openPickerAdd: no "Add an exercise" button on the screen');
  await ENV.TestRenderer.act(async () => { await open[0].props.onPress(); });
  await settle();
  // The picker gates its list and pinned button on the Modal's onShow (native window presented); the harness has no native
  // window, so it fires the screen's own onShow, as the device does once the window is up.
  const shows = tree.root.findAll((n) => n.props && n.props.visible === true && typeof n.props.onShow === 'function');
  if (!shows.length) throw new Error('openPickerAdd: the picker modal did not open');
  await ENV.TestRenderer.act(async () => { shows[0].props.onShow(); });
  await settle();
  // The empty query shows only the Recent chips; a search brings the list rows, whose circles are what this state shows.
  const search = tree.root.findAll((n) => n.props && n.props.placeholder === 'Search exercises' && typeof n.props.onChangeText === 'function');
  if (!search.length) throw new Error('openPickerAdd: no search field in the picker');
  await ENV.TestRenderer.act(async () => { search[0].props.onChangeText('barbell'); });
  await settle();
  const rowsAll = () => tree.root.findAll((n) => n.props && n.props.accessibilityState && 'selected' in n.props.accessibilityState && typeof n.props.onPress === 'function' && n.props.accessibilityRole === 'button');
  // The same row is both a wrapper and its host node: one row per spoken label.
  const rows = () => rowsAll().filter((n, i, all) => all.findIndex((m) => m.props.accessibilityLabel === n.props.accessibilityLabel) === i);
  if (!rows().length) throw new Error('openPickerAdd: the search drew no list rows');
  if (ticks > 0 && rows().length < ticks) throw new Error(`openPickerAdd: only ${rows().length} tickable rows are showing, wanted ${ticks}`);
  for (let i = 0; i < ticks; i += 1) {
    const unticked = rows().filter((n) => !n.props.accessibilityState.selected);
    // eslint-disable-next-line no-await-in-loop
    await ENV.TestRenderer.act(async () => { await unticked[0].props.onPress(); });
    // eslint-disable-next-line no-await-in-loop
    await settle();
  }
  const ticked = rows().filter((n) => n.props.accessibilityState.selected).length;
  if (ticked !== ticks) throw new Error(`openPickerAdd: ${ticked} rows are ticked, wanted ${ticks}`);
}
const pick0 = (tree) => openPickerAdd(tree, 0);
const pick3 = (tree) => openPickerAdd(tree, 3);
const VARIANT_INTERACT = { somethingLeft, openExercisesSheet, openMoreSheet, nextRowSheet, pendingRowSheet, logOneMoreSet, queueWarmupsIsolation, warmupsAddAnother, warmupAmongRows, oneExerciseWorkout, queueWarmups, warmupsAfterWorking, warmupsLastLogged, warmupsSkipped, warmupsSuperset, logPersonalBest, typeAndLogPersonalBest, typeAndLogCompanionSet, scanResolving, showUndoToast, saveSummaryTemplate, pick0, pick3 };

// Usability round one (lane F4, 2026-12-20): the states of a person who has NO coaching set up, drawn on the brand-new
// (day-zero) account so the plan, the food and the weigh-ins are exactly what the state says. `dayZero: true` on a
// variant (screenPlan.js) runs it on that account (one is seeded the first time and kept); `profile` is what the
// quick start stored on the profile. Each state that writes puts the account back in its cleanup.
const DAY_ZERO = { seed: null, row: null, info: null };
async function dayZeroSeedFor(seed) {
  if (!DAY_ZERO.seed) {
    const info = await seedDayZeroPersona();
    DAY_ZERO.info = info;
    DAY_ZERO.seed = { ...seed, userId: info.userId };
    DAY_ZERO.row = await require('../../src/lib/database').getNutritionTargets(info.userId);
  }
  return DAY_ZERO.seed;
}
function dayZeroProfile(extra) {
  const info = DAY_ZERO.info;
  return { userProfile: { firstName: info.firstName, sex: info.sex, goal: 'lean_gain', trainingFocus: 'hypertrophy', units: 'kg', coachAutonomy: 'collaborative', coachTone: 'automatic', coachingDeferred: true, ...extra } };
}
// Own targets (2,200 kcal, 150 g protein) saved through the app's own writer, two meals and a weigh-in logged yesterday.
async function prepareOwnTargetsFood(seed) {
  const database = require('../../src/lib/database');
  const food = require('../../src/lib/food/db');
  const { ownTargetsToRow } = require('../../src/lib/ownTargets');
  const { CURATED_FOODS } = require('../../src/lib/food/curatedFoods');
  const dayKey = require('../../src/lib/dayKey');
  await database.saveNutritionTargets(seed.userId, ownTargetsToRow({ kcal: 2200, proteinG: 150, gdprConsented: true }));
  const todayKey = dayKey.localDayKey(NOW_MS);
  for (const [slot, key, grams] of [['breakfast', 'oats', 70], ['lunch', 'chicken_breast', 160]]) {
    const f = CURATED_FOODS[key];
    const k = grams / 100;
    // eslint-disable-next-line no-await-in-loop
    await food.logFoodEntry(seed.userId, { entryDate: todayKey, mealSlot: slot, foodRef: `curated:${key}`, quantityG: grams, kcal: Math.round(f.kcal * k), proteinG: Math.round(f.protein * k * 10) / 10, carbsG: Math.round(f.carbs * k * 10) / 10, fatG: Math.round(f.fat * k * 10) / 10, fibreG: null });
  }
  await database.logMorningWeight(seed.userId, { weightKg: 71.4, loggedAt: NOW_MS - 24 * 3600000 });
}
async function clearOwnTargetsFood(seed) {
  const database = require('../../src/lib/database');
  const d = await database.db();
  await d.runAsync('DELETE FROM food_entries WHERE user_id = ?', [seed.userId]);
  await d.runAsync('DELETE FROM daily_intake_rollups WHERE user_id = ?', [seed.userId]);
  await d.runAsync('DELETE FROM morning_weights WHERE user_id = ?', [seed.userId]);
  if (DAY_ZERO.row) await database.saveNutritionTargets(seed.userId, { ...DAY_ZERO.row, gdprConsented: true });
}
// The morning weigh-in reminder offer needs no notification preference yet (the persona's seeded blob says the morning
// reminder is configured), so it is set aside and put back.
async function prepareWeighInOffer() {
  const AS = require('@react-native-async-storage/async-storage').default;
  DAY_ZERO.prefs = await AS.getItem('@volyume_notification_prefs');
  await AS.removeItem('@volyume_notification_prefs');
}
async function clearWeighInOffer(seed) {
  const AS = require('@react-native-async-storage/async-storage').default;
  if (DAY_ZERO.prefs != null) await AS.setItem('@volyume_notification_prefs', DAY_ZERO.prefs);
  const d = await require('../../src/lib/database').db();
  await d.runAsync('DELETE FROM morning_weights WHERE user_id = ?', [seed.userId]);
}
async function pressLabelled(tree, label) {
  const n = tree.root.findAll((x) => x.props && x.props.accessibilityLabel === label && typeof x.props.onPress === 'function')[0];
  if (!n) throw new Error(`paper-render: no control labelled "${label}" to press`);
  await ENV.TestRenderer.act(async () => { n.props.onPress(); });
  await settle();
}
// "Log weight" opens the Morning weight sheet, a weight is typed and saved: the offer card then draws under the row.
async function logWeightThenOffer(tree) {
  await pressLabelled(tree, 'Log morning weight');
  const box = tree.root.findAll((n) => n.props && n.props.placeholder === 'kg' && typeof n.props.onChangeText === 'function')[0];
  if (!box) throw new Error('paper-render: the Morning weight sheet has no kg field');
  await ENV.TestRenderer.act(async () => { box.props.onChangeText('82.4'); });
  await pressLabelled(tree, 'Save weight');
  await settle();
  if (!tree.root.findAll((n) => n.props && n.props.testID === 'today-weighin-reminder-offer').length) throw new Error('paper-render: the weigh-in reminder offer did not draw');
}
async function openOwnTargetsSheet(tree) { await pressLabelled(tree, 'Nutrition targets, your own numbers'); }
Object.assign(VARIANT_PREPARE, { ownTargetsFood: prepareOwnTargetsFood, weighInOffer: prepareWeighInOffer });
Object.assign(VARIANT_CLEANUP, { ownTargetsFood: clearOwnTargetsFood, weighInOffer: clearWeighInOffer });
// D252: the "Plan this week" sheet, as it opens (nothing ticked) and with two training days ticked.
async function openTrainingSheet(tree) { await pressLabelled(tree, 'Plan training days or a higher-calorie day'); }
async function pickTrainingDays(tree) {
  await openTrainingSheet(tree);
  // A chip is several nested nodes carrying the same press; one node per distinct day is pressed.
  const dayBoxes = () => {
    const seen = new Set();
    return tree.root.findAll((x) => x.props && x.props.accessibilityRole === 'checkbox' && typeof x.props.onPress === 'function'
      && typeof x.props.label === 'string').filter((x) => (seen.has(x.props.label) ? false : seen.add(x.props.label)));
  };
  for (const i of [0, 2]) {
    const box = dayBoxes()[i];
    if (!box) throw new Error('paper-render pickTrainingDays: the sheet has no day to tick');
    await ENV.TestRenderer.act(async () => { box.props.onPress(); });
    await settle();
  }
}
Object.assign(VARIANT_INTERACT, { logWeightThenOffer, openOwnTargetsSheet, openTrainingSheet, pickTrainingDays });
Object.assign(INTERACT_CLEANUP, {});

// Lane V (2026-12-20): states that show the converted controls (chevron doors, compact outlined buttons, disclosures).
// "Do another session" on Today shows once every required session of the week is resolved: each routine of the plan is
// recorded as skipped through the app's own recordSessionResolution for every week the calendar has reached, then the
// rows are deleted again.
async function prepareWeekDone(seed) {
  const database = require('../../src/lib/database');
  const plan = await database.getActivePlan(seed.userId);
  const blocks = (await database.getAllMesocyclesForUser(seed.userId)).filter((m) => m.isActive === 1 || m.isActive === true);
  if (!plan || !blocks.length) throw new Error('paper-render weekDone: the persona has no active plan and block');
  const routines = await database.getRoutinesForPlan(plan.id);
  const weeks = await database.getMesocycleWeeks(blocks[0].id);
  const calendar = await database.getCurrentMesocycleWeek(seed.userId);
  const reached = weeks.filter((w) => (w.week_index ?? w.weekIndex) <= (calendar ? calendar.weekIndex : 1));
  global.__PAPER_RENDER_WEEK_DONE__ = [];
  for (const w of reached) {
    for (const r of routines) {
      // eslint-disable-next-line no-await-in-loop
      const id = await database.recordSessionResolution(seed.userId, { mesocycleWeekId: w.id ?? w.week_id, routineId: r.id, mesocycleId: blocks[0].id, resolution: 'skipped_by_user' });
      if (id) global.__PAPER_RENDER_WEEK_DONE__.push(id);
    }
  }
}
async function clearWeekDone(seed) {
  const ids = global.__PAPER_RENDER_WEEK_DONE__ || [];
  global.__PAPER_RENDER_WEEK_DONE__ = null;
  const d = await require('../../src/lib/database').db();
  for (const id of ids) {
    // eslint-disable-next-line no-await-in-loop
    await d.runAsync('DELETE FROM session_resolutions WHERE id = ?', [id]);
  }
}
Object.assign(VARIANT_PREPARE, { weekDone: prepareWeekDone });
Object.assign(VARIANT_CLEANUP, { weekDone: clearWeekDone });

// Calm mode on, for the Community pages that draw ranking, counters or presence: a calm viewer is shown none of them.
async function prepareCalmViewer() { await require('../../src/lib/wellbeing').setWellbeingMode('calm'); }
async function clearCalmViewer() { await require('../../src/lib/wellbeing').setWellbeingMode('normal'); }
Object.assign(VARIANT_PREPARE, { calmViewer: prepareCalmViewer });
Object.assign(VARIANT_CLEANUP, { calmViewer: clearCalmViewer });

const AS = () => require('@react-native-async-storage/async-storage').default;
const findOne = (tree, pred, why) => {
  const n = tree.root.findAll((x) => x.props && pred(x.props))[0];
  if (!n) throw new Error(`paper-render: ${why}`);
  return n;
};
// Workout history: sixty-five completed sessions (fifty are loaded), so a search says it read the latest fifty of 65.
async function prepareManyWorkouts(seed) {
  const d = await require('../../src/lib/database').db();
  for (let i = 0; i < 60; i += 1) {
    const at = NOW_MS - (20 + i) * NOW_DAYS;
    // eslint-disable-next-line no-await-in-loop
    await d.runAsync('INSERT INTO workouts (id, user_id, started_at, ended_at, duration_minutes, is_completed, created_at, updated_at) VALUES (?, ?, ?, ?, 50, 1, ?, ?)', [`paper-render-old-${i}`, seed.userId, at, at + 3000000, at, at]);
  }
}
async function clearManyWorkouts(seed) {
  const d = await require('../../src/lib/database').db();
  await d.runAsync("DELETE FROM workouts WHERE user_id = ? AND id LIKE 'paper-render-old-%'", [seed.userId]);
}
async function historySearch(tree) {
  const box = findOne(tree, (p) => p.placeholder === 'Search workouts' && typeof p.onChangeText === 'function', 'no history search field');
  await ENV.TestRenderer.act(async () => { box.props.onChangeText('bench'); });
  await settle();
}
async function historyDayPicked(tree) {
  await pressLabelled(tree, 'Switch to calendar view');
  const day = findOne(tree, (p) => typeof p.onPress === 'function' && typeof p.accessibilityLabel === 'string' && /^(2|3|4|5) [A-Z][a-z]+$/.test(p.accessibilityLabel), 'no untrained calendar day');
  await ENV.TestRenderer.act(async () => { day.props.onPress(); });
  await settle();
  if (!JSON.stringify(tree.toJSON()).includes('Show all this month')) throw new Error('paper-render: the picked day drew no "Show all this month"');
}
// Logger: a temporary-change marker on the exercise on screen (the "Temporary change" notice with its Swap door) and a
// long coach note saved through the app's own writer (the note's More toggle).
async function prepareCoachNote(seed) {
  const { saveNextTimeNote } = require('../../src/lib/database');
  const saved = await saveNextTimeNote(seed.userId, { routineId: null, note: 'Last time the bar speed slowed on the final two reps of every set, so keep two reps in reserve on the first working set today. Brace before you unrack, pause on the chest for a full second, and drive your feet into the floor. If the first set moves well, add a little load on the second, and only then chase the top of the rep range on the last one. Stop the set when the bar slows, not when it stops.', expiresAfterUses: 3 });
  global.__PAPER_RENDER_NOTE__ = saved.id;
}
async function clearCoachNote() {
  const id = global.__PAPER_RENDER_NOTE__;
  global.__PAPER_RENDER_NOTE__ = null;
  if (!id) return;
  const d = await require('../../src/lib/database').db();
  await d.runAsync('DELETE FROM workout_notes WHERE id = ?', [id]);
}
async function tempChangeNotice(tree) {
  await ENV.TestRenderer.act(async () => {
    ENV.useAppStore.setState((st) => ({
      workoutExercises: st.workoutExercises.map((we, i) => (i === st.currentExerciseIndex ? { ...we, _capabilityTemp: { fromName: 'Back Squat' } } : we)),
    }));
  });
  await settle();
  await pressLabelled(tree, 'Temporary change, tap to expand');
  await pressLabelled(tree, 'Coach note, tap to expand');
  if (!JSON.stringify(tree.toJSON()).includes('Temporarily in for')) throw new Error('paper-render: no temporary-change notice drew');
}
// Per side: the bench is set to log per side (the person's own stored choice), the Log set tap is side one.
async function preparePerSide(seed) {
  const { setUnilateralExercise } = require('../../src/lib/unilateral');
  await setUnilateralExercise(seed.exercises.bench.id, true);
  global.__PAPER_RENDER_UNI__ = seed.exercises.bench.id;
}
async function clearPerSide() {
  const id = global.__PAPER_RENDER_UNI__;
  global.__PAPER_RENDER_UNI__ = null;
  if (id) await require('../../src/lib/unilateral').setUnilateralExercise(id, false);
}
async function startPerSideSet(tree) {
  await press1(tree, 'volyume-btn-complete-set', 'startPerSideSet');
  if (!JSON.stringify(tree.toJSON()).includes('Side one logged')) throw new Error('paper-render: no "Side one logged" notice drew');
}
// Superset heads-up: the one-time lesson is put back to unseen before the mount and to what it was after.
const SUPERSET_SEEN = '@volyume_seen_superset_walkthrough';
async function prepareSupersetFresh() {
  global.__PAPER_RENDER_SS_SEEN__ = await AS().getItem(SUPERSET_SEEN);
  await AS().removeItem(SUPERSET_SEEN);
}
async function clearSupersetFresh() {
  const was = global.__PAPER_RENDER_SS_SEEN__;
  if (was == null) await AS().removeItem(SUPERSET_SEEN); else await AS().setItem(SUPERSET_SEEN, was);
}
async function supersetSheet(tree) {
  await ENV.TestRenderer.act(async () => {
    ENV.useAppStore.setState((st) => {
      const at = st.currentExerciseIndex;
      return { workoutExercises: st.workoutExercises.map((we, i) => (i === at || i === at + 1 ? { ...we, supersetGroupId: 'ss-lane-v' } : we)) };
    });
  });
  await settle();
  if (!JSON.stringify(tree.toJSON()).includes('Got it, start')) throw new Error('paper-render: the superset heads-up did not open');
}
// Food insights with no calorie target: the target row is set aside and put back.
async function prepareNoTarget(seed) {
  const d = await require('../../src/lib/database').db();
  await d.runAsync("UPDATE nutrition_targets SET user_id = ? WHERE user_id = ?", [`${seed.userId}-paper-render-hidden`, seed.userId]);
  // Five more logged days, through the app's own writer, so the trend and the calorie bars draw.
  const food = require('../../src/lib/food/db');
  const dayKey = require('../../src/lib/dayKey');
  const { CURATED_FOODS } = require('../../src/lib/food/curatedFoods');
  global.__PAPER_RENDER_FOOD_DAYS__ = [];
  for (let back = 1; back <= 5; back += 1) {
    const key = dayKey.localDayKey(NOW_MS - back * NOW_DAYS);
    global.__PAPER_RENDER_FOOD_DAYS__.push(key);
    for (const [slot, ref, grams] of [['breakfast', 'oats', 60 + back * 5], ['lunch', 'chicken_breast', 150 + back * 10]]) {
      const f = CURATED_FOODS[ref];
      const k = grams / 100;
      // eslint-disable-next-line no-await-in-loop
      await food.logFoodEntry(seed.userId, { entryDate: key, mealSlot: slot, foodRef: `curated:${ref}`, quantityG: grams, kcal: Math.round(f.kcal * k), proteinG: Math.round(f.protein * k * 10) / 10, carbsG: Math.round(f.carbs * k * 10) / 10, fatG: Math.round(f.fat * k * 10) / 10, fibreG: null });
    }
  }
}
async function clearNoTarget(seed) {
  const d = await require('../../src/lib/database').db();
  await d.runAsync("UPDATE nutrition_targets SET user_id = ? WHERE user_id = ?", [seed.userId, `${seed.userId}-paper-render-hidden`]);
  for (const key of global.__PAPER_RENDER_FOOD_DAYS__ || []) {
    // eslint-disable-next-line no-await-in-loop
    await d.runAsync('DELETE FROM food_entries WHERE user_id = ? AND entry_date = ?', [seed.userId, key]);
    // eslint-disable-next-line no-await-in-loop
    await d.runAsync('DELETE FROM daily_intake_rollups WHERE user_id = ? AND entry_date = ?', [seed.userId, key]);
  }
  global.__PAPER_RENDER_FOOD_DAYS__ = null;
}
// Exercise picker: the bench set aside through the app's own writer, then the picker's own "Show ... set aside" tap.
async function prepareSetAside(seed) {
  const { setExerciseIntent, EXERCISE_INTENT } = require('../../src/lib/database');
  await setExerciseIntent(seed.userId, seed.exercises.bench.id, EXERCISE_INTENT.EXCLUDED);
}
async function clearSetAside(seed) {
  const d = await require('../../src/lib/database').db();
  await d.runAsync('DELETE FROM exercise_intent WHERE user_id = ?', [seed.userId]);
}
async function pickAside(tree) {
  await openPickerAdd(tree, 0);
  await pressLabelled(tree, 'Show exercises you have set aside');
  if (!JSON.stringify(tree.toJSON()).includes('Allow again')) throw new Error('paper-render: no "Allow again" row drew');
}
async function prepareAvoidTwo(seed) {
  const { setMovementPatternAvoid } = require('../../src/lib/exercise/movementConstraints');
  const { FAMILY } = require('../../src/lib/exercise/movementFamily');
  await setMovementPatternAvoid(seed.userId, FAMILY.SPINAL_ERECTOR, 14);
  await setMovementPatternAvoid(seed.userId, FAMILY.TRICEPS_OVERHEAD, 'indefinite');
}
// Milk set as an allergen, and three saved foods the search can find: two say milk in the name, one does not.
async function prepareAllergenMilkFoods(seed) {
  await prepareAllergenMilk();
  const food = require('../../src/lib/food/db');
  global.__PAPER_RENDER_MILK_FOODS__ = [];
  for (const [name, kcal] of [['Semi-skimmed milk', 46], ['Milk chocolate bar', 535], ['Milky oat drink', 45]]) {
    // eslint-disable-next-line no-await-in-loop
    global.__PAPER_RENDER_MILK_FOODS__.push(await food.insertCustomFood(seed.userId, { name, servingG: 100, servingLabel: 'serving', kcal100g: kcal, protein100g: 3, carbs100g: 5, fat100g: 2 }));
  }
}
async function clearAllergenMilkFoods() {
  const d = await require('../../src/lib/database').db();
  for (const id of global.__PAPER_RENDER_MILK_FOODS__ || []) {
    // eslint-disable-next-line no-await-in-loop
    await d.runAsync('DELETE FROM custom_foods WHERE id = ?', [id]);
  }
  global.__PAPER_RENDER_MILK_FOODS__ = null;
}
async function searchMilk(tree) {
  const box = findOne(tree, (p) => p.placeholder === 'Search foods or brands' && typeof p.onChangeText === 'function', 'no food search field');
  await ENV.TestRenderer.act(async () => { box.props.onChangeText('milk'); });
  // The search waits out its typing pause on the run's fake clock.
  for (let i = 0; i < 4; i += 1) {
    // eslint-disable-next-line no-await-in-loop
    await ENV.TestRenderer.act(async () => { jest.advanceTimersByTime(600); });
    // eslint-disable-next-line no-await-in-loop
    await settle();
  }
  if (!JSON.stringify(tree.toJSON()).includes('Show them')) throw new Error('paper-render: no "Show them" drew for the hidden allergen matches: ' + JSON.stringify(tree.toJSON()).match(/"children":\["([^"]{3,40})"\]/g).slice(0, 40).join(' | '));
}
async function chooseGym(tree) {
  const picker = findOne(tree, (p) => typeof p.onSelect === 'function' && p.navigation !== undefined && p.visible === undefined, 'no gym picker');
  const venue = { id: 'paper-render-gym', display_name: 'PureGym Motherwell', name: 'PureGym Motherwell', town: 'Motherwell', outward: 'ML1' };
  await ENV.TestRenderer.act(async () => { picker.props.onSelect(venue); });
  await settle();
  const confirm = findOne(tree, (p) => typeof p.onConfirm === 'function' && p.visible === true, 'the gym confirm sheet did not open');
  await ENV.TestRenderer.act(async () => { confirm.props.onConfirm(venue); });
  await settle();
  if (!JSON.stringify(tree.toJSON()).includes('Change gym')) throw new Error('paper-render: no "Change gym" drew');
}
async function openDateRange(tree) {
  await pressLabelled(tree, 'Filter by date');
  if (!JSON.stringify(tree.toJSON()).includes('Done')) throw new Error('paper-render: the date range sheet did not open');
}
async function openPeopleFilters(tree) {
  await pressLabelled(tree, 'Filters');
  if (!JSON.stringify(tree.toJSON()).includes('Show results')) throw new Error('paper-render: the people filters sheet did not open');
}
// The sign-up sheet after a sign-up the provider answers with a user and no session yet (email confirmation on): the
// sheet's own "Check your email" page. The one provider answer is queued on the mocked client for this tap only.
async function signupConfirmation(tree) {
  const { createClient } = require('@supabase/supabase-js');
  const client = createClient.mock.results[createClient.mock.results.length - 1].value;
  client.auth.signUp.mockResolvedValueOnce({ data: { user: { id: 'paper-render-new', identities: [{ id: 'i' }] }, session: null }, error: null });
  await pressLabelled(tree, 'Continue with email');
  const email = findOne(tree, (p) => p.accessibilityLabel === 'Email address' && typeof p.onChangeText === 'function', 'no email field');
  const pass = findOne(tree, (p) => p.accessibilityLabel === 'Password' && typeof p.onChangeText === 'function', 'no password field');
  await ENV.TestRenderer.act(async () => { email.props.onChangeText('alex@example.com'); pass.props.onChangeText('a-long-password-1'); });
  await settle();
  await pressLabelled(tree, 'Create account with email');
  if (!JSON.stringify(tree.toJSON()).includes('Open mail')) throw new Error('paper-render: no confirmation page drew');
}
// Filled Community (PAPER_RENDER_COMMUNITY=filled): the search debounce is a real timer, and the moderation
// segments are chips on the screen.
async function waitForSearch() {
  await ENV.TestRenderer.act(async () => { await new Promise((r) => setTimeout(r, 400)); });
  await settle();
}
async function moderationActioned(tree) { await pressLabelled(tree, 'Actioned (audit log)'); await settle(); }
async function moderationGyms(tree) { await pressLabelled(tree, 'Gyms'); await settle(); }
Object.assign(VARIANT_INTERACT, { openDateRange, openPeopleFilters, signupConfirmation, waitForSearch, moderationActioned, moderationGyms });
Object.assign(VARIANT_PREPARE, { manyWorkouts: prepareManyWorkouts, coachNote: prepareCoachNote, perSide: preparePerSide, supersetFresh: prepareSupersetFresh, noTarget: prepareNoTarget, setAside: prepareSetAside, avoidTwo: prepareAvoidTwo, allergenMilkFoods: prepareAllergenMilkFoods });
Object.assign(VARIANT_CLEANUP, { manyWorkouts: clearManyWorkouts, coachNote: clearCoachNote, perSide: clearPerSide, supersetFresh: clearSupersetFresh, noTarget: clearNoTarget, setAside: clearSetAside, avoidTwo: clearSetAside, allergenMilkFoods: clearAllergenMilkFoods });
Object.assign(VARIANT_INTERACT, { historySearch, historyDayPicked, tempChangeNotice, startPerSideSet, supersetSheet, pickAside, searchMilk, chooseGym });

// LOC-1162: a phone-height picture (a first view, or the view scrolled to the end) instead of one full-length
// page. PAPER_RENDER_PHONE_HEIGHT (the phone's height in CSS px, 640 to 1000) turns it on for a variant that sets
// `viewport`; PAPER_RENDER_SCROLL=end starts the screen's scroll view at its foot. A pinned footer stays where it
// is on the phone, and the scroll view clips (treeToHtml.js opts.phone).
function viewportPhone(variant) {
  const raw = process.env.PAPER_RENDER_PHONE_HEIGHT;
  if (!variant.viewport || !raw) return null;
  const height = Number(raw);
  if (!Number.isInteger(height) || height < 640 || height > 1000) throw new Error(`paper-render: PAPER_RENDER_PHONE_HEIGHT must be a whole number from 640 to 1000, got ${JSON.stringify(raw)}`);
  const scroll = process.env.PAPER_RENDER_SCROLL;
  if (scroll && scroll !== 'end') throw new Error(`paper-render: PAPER_RENDER_SCROLL must be end, got ${JSON.stringify(scroll)}`);
  return { height, ...(scroll === 'end' ? { scrollTo: 'end' } : {}) };
}

// LOC-1162: the exercise detail as the logger opens it. The journey mounts the REAL logger on the exercise
// (Barbell Bench Press), taps the logger's own control, and keeps what the logger sent: the route params it
// navigated with and the context it published for the detail (workoutDetailBridge.js). The detail then mounts with
// exactly those, behind the logger's route, so the sheet shows what that tap opens and the logger's numbers (LAST
// values, best set, the record line, the rest timer) are the ones the sheet is about. Nothing here types a record
// or a focus into the sheet. A step that finds no such control fails loudly.
const journeyTaps = {
  // Guide / History / Records buttons (the card's own labelled buttons) and the strip's two taps.
  guide: (tree) => propFns(tree, 'onGuide')[0],
  history: (tree) => propFns(tree, 'onHistory')[0],
  records: (tree) => propFns(tree, 'onRecords')[0],
  strip: (tree) => stripFns(tree, 'onBest')[0],
  estimate: (tree) => stripFns(tree, 'onEstimate')[0],
};
function propFns(tree, prop) {
  return tree.root.findAll((n) => n.props && typeof n.props[prop] === 'function').map((n) => n.props[prop]);
}
// The card's strip (Estimated 1RM, Last session · best set) is one `strip` prop carrying both taps.
function stripFns(tree, prop) {
  return tree.root.findAll((n) => n.props && n.props.strip && typeof n.props.strip[prop] === 'function').map((n) => n.props.strip[prop]);
}
async function runJourney(seed, kind, { logFirst } = {}) {
  const Screen = require('../../src/screens/ActiveWorkoutScreen').default;
  const { getWorkoutDetailContext } = require('../../src/lib/workoutDetailBridge');
  const mounted = await mountScreen(Screen, { Screen, params: {}, routeName: 'ActiveWorkout' });
  const { tree, navigation } = mounted;
  if (!tree) throw new Error(`journey ${kind}: the logger did not mount`);
  try {
    if (logFirst) await VARIANT_INTERACT[logFirst](tree);
    let tap;
    if (journeyTaps[kind]) tap = journeyTaps[kind](tree);
    else if (kind === 'lastCell') {
      // The LAST value in the second set's row: tap every LAST cell the card draws and keep the one that opens set 2.
      for (const fn of propFns(tree, 'onPressLast')) {
        navigation.navigate.mockClear();
        // eslint-disable-next-line no-await-in-loop
        await ENV.TestRenderer.act(async () => { await fn(); });
        const call = navigation.navigate.mock.calls[0];
        if (call && call[1] && call[1].focus && call[1].focus.workingIndex === 1) { tap = fn; break; }
      }
    } else if (kind === 'recordLine') tap = propFns(tree, 'onPressRecord')[0];
    if (!tap) throw new Error(`journey ${kind}: the logger draws no such control`);
    navigation.navigate.mockClear();
    await ENV.TestRenderer.act(async () => { await tap(); });
    await settle();
    const call = navigation.navigate.mock.calls[0];
    if (!call || call[0] !== 'WorkoutExerciseDetail') throw new Error(`journey ${kind}: the tap did not open the exercise detail (${JSON.stringify(call)})`);
    return { params: call[1], context: getWorkoutDetailContext(), store: ENV.useAppStore.getState() };
  } finally {
    await ENV.TestRenderer.act(async () => { tree.unmount(); });
  }
}
let journeyResult = null;
const journeyPrepare = (kind, opts) => async (seed) => {
  journeyResult = await runJourney(seed, kind, opts);
  // The logger's unmount cleared the bridge; the detail reads what the logger published, as it does while the logger stays mounted underneath.
  require('../../src/lib/workoutDetailBridge').publishWorkoutDetailContext(journeyResult.context);
};
const journeyParams = async () => journeyResult.params;
const VARIANT_JOURNEY = {
  journeyGuide: journeyPrepare('guide'),
  journeyHistory: journeyPrepare('history'),
  journeyLastCell: journeyPrepare('lastCell'),
  journeyRecords: journeyPrepare('records'),
  journeyRecordLine: journeyPrepare('recordLine', { logFirst: 'typeAndLogPersonalBest' }),
  journeyRecordsCompanion: journeyPrepare('records', { logFirst: 'typeAndLogCompanionSet' }),
};
// The real, deterministic day-plan generator, from the persona's saved
// nutrition target (fixed seed so the plan is the same on every run).
async function prepareDayMealPlan(seed) {
  const { generateAndSaveDayPlan } = require('../../src/lib/food/mealPlanService');
  const res = await generateAndSaveDayPlan(seed.userId, ENV.useAppStore.getState().userProfile, { seed: 7 });
  if (res && res.error) throw new Error(`meal plan seed failed: ${res.error}`);
}
// Remove the plan again (the app's own deleteMealPlan), so only the screens
// that are meant to show a planned day do.
async function clearDayMealPlan(seed) {
  const { getActiveMealPlan, deleteMealPlan } = require('../../src/lib/food/db');
  const active = await getActiveMealPlan(seed.userId);
  if (active && active.id) await deleteMealPlan(seed.userId, active.id);
}

// ── Per-screen processing ────────────────────────────────────────────────
// `variant` (optional) lets a caller pick its own filename suffix and layer an
// extra store override on top of the config's own -- used by the day-zero pass
// (suffix '-day0', a swapped-in fresh userId + userProfile, still the dark
// theme) and by the extra states.
async function processScreen(config, seed, theme, variant = {}) {
  const suffix = (variant.suffix !== undefined ? variant.suffix : (theme === 'light' && A11Y.isDefault ? '-light' : '')) + A11Y.suffix;
  const label = config.label || `${config.n}-${config.name}${suffix}`;
  const entry = {
    n: config.n, name: config.name, theme, group: config.group || null,
    variant: suffix ? suffix.replace(/^-/, '') : (theme === 'light' ? 'light' : ''),
    route: config.route || null, stacks: config.stacks || [], note: variant.note || config.note || null,
    htmlPath: null, pngHint: `${label}.png`, mounted: false, error: null, pageHeightPx: null, treeFallback: false,
    signals: null,
  };
  let tree = null;
  try {
    global.__PAPER_RENDER_COMMUNITY_SCREEN__ = config.name; // communityFixtures.js: who sees a moderator account
    const storeOverride = { ...(config.storeOverride || {}), ...(variant.storeOverride || {}) };
    ENV.useAppStore.setState(personaStoreState(seed, storeOverride));
    if (theme === 'light') ENV.useAppStore.setState({ accessibility: { ...ENV.useAppStore.getState().accessibility, theme: 'light', appearance: 'light' } });

    // Earlier mounts' background refresh overwrites the seeded Community "me"
    // cache with the mocked-empty server answer; write it back before every
    // persona render so the persona is a member on every screen (not for the
    // day-zero account, which has none).
    if (seed.communityMe && !variant.skipCommunityMe) await restoreCommunityMe(seed);
    const prepare = variant.prepare || config.prepare;
    if (prepare) await prepare(seed);
    // eslint-disable-next-line global-require
    const Screen = config.mount ? config.mount() : require(`../../src/screens/${config.name}`).default;
    const tabBar = variant.tabBar !== undefined ? variant.tabBar : config.tabBar;
    const tabBarEl = tabBar ? buildTabBarElement(tabBar.index, tabBar.nested) : null;
    // `alertHost`: the app's one AppAlertHost (App.js mounts it above every screen), for a variant that shows a dialog.
    const extraEl = variant.alertHost
      ? ENV.React.createElement(ENV.React.Fragment, {}, tabBarEl, ENV.React.createElement(require('../../src/components/AppAlert').AppAlertHost))
      : tabBarEl;

    const rawParams = variant.params !== undefined ? variant.params : (config.params || {});
    // A journey variant's params are what the logger itself sent when its control was tapped (journeyParams).
    const params = typeof rawParams === 'function' ? await rawParams(seed) : rawParams;
    global.__PAPER_RENDER_REAL_TOAST__ = !!variant.realToast;
    const mounted = await mountScreen(Screen, { Screen, params, extra: extraEl, routeName: variant.route || config.route, behind: variant.behind });
    tree = mounted.tree;
    const { errors } = mounted;
    if (!tree) { entry.error = `mount produced no tree${errors.length ? `: ${errors.join(' | ')}` : ''}`; return entry; }
    entry.mounted = true;
    if (errors.length) entry.renderErrors = errors.slice(0, 10);
    if (variant.interact) await variant.interact(tree);

    const { json, fallback, error } = safeTreeJSON(tree);
    entry.treeFallback = fallback;
    if (fallback) entry.treeFallbackError = error;
    entry.signals = treeSignals(json);

    // eslint-disable-next-line global-require
    const themeMod = require('../../src/styles/theme');
    // The default run's colours exactly as before; a variant's from the same
    // resolveTheme() the app resolves through.
    const bg = variant.backgroundColor ? variant.backgroundColor : A11Y.isDefault
      ? (theme === 'light' ? themeMod.resolveTheme({ theme: 'light', appearance: 'light' }).colors.background : themeMod.colors.background)
      : themeMod.resolveTheme({ ...A11Y.prefs, theme }).colors.background;
    const { html, stats } = treeToHtml(json, {
      theme, title: label, backgroundColor: bg, phone: variant.phone || viewportPhone(variant), fontScale: A11Y.fontScale, width: A11Y.width, sampleMarker: !!variant.sampleMarker,
      ...(Number.isFinite(config.minHeight) ? { minHeight: config.minHeight } : {}),
    });
    mergeConverterStats(stats);
    entry.pageHeightPx = stats.estimatedHeightPx;

    const htmlPath = path.join(HTML_DIR, `${label}.html`);
    fs.writeFileSync(htmlPath, html, 'utf8');
    entry.htmlPath = htmlPath;
  } catch (e) {
    entry.error = `${e && e.message}\n${(e && e.stack || '').split('\n').slice(1, 6).join('\n')}`;
  } finally {
    if (tree) { try { await ENV.TestRenderer.act(() => { tree.unmount(); }); } catch (_) { /* best-effort teardown */ } }
    global.__PAPER_RENDER_NAV__ = undefined;
    global.__PAPER_RENDER_ROUTE__ = undefined;
    global.__PAPER_RENDER_REAL_TOAST__ = undefined;
    if (config.cleanup && !variant.noCleanup) {
      try { await config.cleanup(seed); } catch (_) { /* best-effort: the next screen must not inherit it */ }
    }
  }
  console.log(`[paper-render] ${entry.mounted && !entry.error ? 'OK  ' : 'FAIL'} ${label}${entry.error ? ` -- ${entry.error.split('\n')[0]}` : ''}`);
  return entry;
}

// ── The kit trial's styles (see this file's header) ────────────────────────
const REPO_ROOT = path.resolve(__dirname, '..', '..');
const KIT_COMPILER = path.join(REPO_ROOT, 'scripts', 'compile-kit-styles.cjs');
const KIT_STYLES_JSON = path.join(WORK_DIR, 'kit-styles.json');
function loadKitStyles() {
  if (!fs.existsSync(KIT_COMPILER)) return { kit: false };
  // Compiled once per run, in plain Node (the trial's own kitTestEnv.js does
  // the same: inside Jest's module sandbox the compile takes over a minute).
  if (!fs.existsSync(KIT_STYLES_JSON)) {
    // eslint-disable-next-line global-require
    require('node:child_process').execFileSync(process.execPath, [KIT_COMPILER, KIT_STYLES_JSON, 'android'], {
      cwd: REPO_ROOT, stdio: ['ignore', 'ignore', 'inherit'],
    });
  }
  const compiled = JSON.parse(fs.readFileSync(KIT_STYLES_JSON, 'utf8'));
  require('react-native-css-interop/dist/runtime/native/styles').injectData(compiled.data);
  // css-interop skips registering React Native's own components when
  // NODE_ENV is 'test' (runtime/wrap-jsx.js); register them as on a device.
  require('react-native-css-interop/dist/runtime/components');
  // The colour scheme the kit's `dark:` classes read, aligned with the
  // palette as App.js aligns Appearance at boot.
  const { systemColorScheme } = require('react-native-css-interop/dist/runtime/native/appearance-observables');
  systemColorScheme.set(A11Y.prefs.theme === 'light' ? 'light' : 'dark');
  return { kit: true, platform: compiled.platform, compiler: path.relative(REPO_ROOT, KIT_COMPILER) };
}

const fakeTimers = () => jest.useFakeTimers({
  now: NOW_MS,
  doNotFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'setImmediate', 'clearImmediate', 'queueMicrotask', 'nextTick', 'hrtime', 'performance'],
});

// ── The kit trial's three surfaces (PAPER_RENDER_SET=kit-trial, LOC-649) ──
// The same state on any commit, so a render of the untouched app and one of
// the trial compare like for like. Each is built from the plan entry and the
// persona the every-screen pass uses; nothing is drawn by hand.
//   today          Today with the persona's plan: the session card and, on
//                  the Today line, the weekly check-in notice. The persona's
//                  plan also has an update choice waiting, which outranks the
//                  check-in on that one line (todayLineArbiter ranks 2.5 and
//                  4), so it is set aside first the way its own "Not now"
//                  does (planRebuild.dismissPlanRebuildChoice).
//   logger         the workout logger mid-session (activeWorkoutOverride):
//                  finished sets, the next set open for entry, four exercises
//                  still to do.
//   checkin-notice the check-in notice on its own: the Today line component
//                  (TodayLine) with the item the app's own resolveTodayLine()
//                  returns for a due check-in, on the screen background with
//                  Today's own side padding.
async function setAsidePlanChoice(seed) {
  const { getActivePlan } = require('../../src/lib/database');
  const { ensureActivePlanRebuilt, dismissPlanRebuildChoice } = require('../../src/lib/planRebuild');
  // The first call Today's own load makes: it is what records the waiting
  // choice (a no-op on every later open), so there is a choice to set aside.
  await ensureActivePlanRebuilt(seed.userId);
  const plan = await getActivePlan(seed.userId);
  if (plan && plan.id) await dismissPlanRebuildChoice(seed.userId, plan.id);
}
function CheckInNoticeSurface() {
  const { View } = require('react-native');
  const TodayLine = require('../../src/components/home/TodayLine').default;
  const { resolveTodayLine } = require('../../src/lib/home/todayLineArbiter');
  const { useTheme } = require('../../src/hooks/useTheme');
  const t = useTheme();
  const item = resolveTodayLine({ checkIn: { eligible: true, onPress: () => {}, onDismiss: () => {} } });
  return ENV.React.createElement(View, {
    style: { backgroundColor: t.colors.background, paddingHorizontal: t.screenPadding, paddingVertical: 24 },
  }, ENV.React.createElement(TodayLine, { item, testID: 'today-line' }));
}
const KIT_TRIAL_SURFACES = [
  {
    file: 'today',
    note: 'Today with the plan: the session card, and the weekly check-in on the Today line (the plan update choice set aside with its own "Not now")',
    config: () => ({ ...planByName('HomeScreen'), label: `today${A11Y.suffix || ''}`, prepare: setAsidePlanChoice }),
  },
  {
    file: 'logger',
    note: 'the workout logger mid-session: finished sets, the next set open for entry, exercises still to do',
    config: () => ({ ...planByName('ActiveWorkoutScreen'), label: `logger${A11Y.suffix || ''}` }),
  },
  {
    file: 'checkin-notice',
    note: 'the weekly check-in notice on its own (TodayLine with resolveTodayLine\'s check-in item)',
    config: () => ({
      n: 'kit', name: 'CheckInNotice', label: `checkin-notice${A11Y.suffix || ''}`, group: null, route: null, stacks: [],
      tabBar: null, params: {}, mount: () => CheckInNoticeSurface, minHeight: 0,
    }),
  },
];

// ── Today's three states (PAPER_RENDER_SET=today-states, LOC-869) ──
// Today in the light theme (the approved frames' look), each beside its frame:
//   morning        the persona's plan, today's weigh-in not logged yet (the approved
//                  B01 default: "Not logged today / + Log weight"), the plan update
//                  choice set aside the way its own "Not now" does
//   after-workout  the persona's newest finished session moved to this morning, so the
//                  Last workout row reads "Today" (the plan choice set aside too)
//   empty          a brand-new account with no programme (the approved B01 empty frame)
async function clearTodaysWeighIn(seed) {
  const database = require('../../src/lib/database');
  const entry = await database.getMorningWeightToday(seed.userId);
  if (entry && entry.id) await database.deleteMorningWeightById(seed.userId, entry.id);
}
async function moveNewestSessionToToday(seed) {
  const database = require('../../src/lib/database');
  const newest = (await database.getAllWorkouts(seed.userId)).filter((w) => w.isCompleted).sort((a, b) => b.startedAt - a.startedAt)[0];
  if (!newest) return;
  const d = await database.db();
  const start = NOW_MS - 3 * 3600000;
  await d.runAsync('UPDATE workouts SET started_at = ?, ended_at = ? WHERE id = ?', [start, start + (Number(newest.durationMinutes) || 50) * 60000, newest.id]);
}
const TODAY_STATES = [
  { file: 'today-morning', note: 'Today, morning: weight not logged yet', prepare: async (seed) => { await setAsidePlanChoice(seed); await clearTodaysWeighIn(seed); } },
  { file: 'today-after-workout', note: 'Today after a workout: the newest finished session was this morning', prepare: async (seed) => { await setAsidePlanChoice(seed); await moveNewestSessionToToday(seed); } },
  { file: 'today-empty', note: 'Today with no programme: a brand-new account', dayZero: true },
];

// ── The figure withholds (PAPER_RENDER_SET=safety-figures, LOC-1214) ──
// Nutrition (the Diary, today's three logged meals) and Progress under each
// state of the wider safety chain (F-257, F-104): normal (the control), calm
// mode, a positive SCOFF score (2) and an open ED flag. Each state is set
// through the app's own writers (setWellbeingMode, raiseEdPatternFlag, the
// store's userProfile.scoffScore) and put back to normal after its render.
async function resetSafetyState(seed) {
  const { setWellbeingMode } = require('../../src/lib/wellbeing');
  const database = require('../../src/lib/database');
  await setWellbeingMode('unspecified');
  await database.clearEdPatternFlag(seed.userId);
  ENV.useAppStore.setState((st) => ({ userProfile: { ...st.userProfile, scoffScore: 0 } }));
}
const SAFETY_STATES = [
  { key: 'normal', note: 'normal: no calm, SCOFF 0, no flag (control)', set: async () => {} },
  { key: 'calm', note: 'calm mode on', set: async () => { await require('../../src/lib/wellbeing').setWellbeingMode('calm'); } },
  { key: 'scoff2', note: 'SCOFF score 2 (positive)', set: async () => { ENV.useAppStore.setState((st) => ({ userProfile: { ...st.userProfile, scoffScore: 2 } })); } },
  { key: 'flag', note: 'an open ED flag', set: async (seed) => { await require('../../src/lib/database').raiseEdPatternFlag(seed.userId, { reason: 'paper-render', signals: [] }); } },
];
const SAFETY_SCREENS = [
  { name: 'DiaryScreen', file: 'nutrition', states: ['normal', 'calm', 'scoff2', 'flag'] },
  { name: 'ProgressScreen', file: 'progress', states: ['normal', 'calm', 'scoff2', 'flag'] },
];

// ── The preview kit sheet (PAPER_RENDER_SET=preview-kit, LOC-764) ──
// src/preview/KitGallery.js: every shared building block of the Stage 2
// design on one page, at PAPER_RENDER_WIDTH and PAPER_RENDER_FONT_SCALE. The
// kit is light-only and fixes its own colours, so the page is white.
const PREVIEW_KIT_SURFACE = {
  file: 'preview-kit',
  note: 'the Stage 2 kit: every shared building block on one page (src/preview/KitGallery.js)',
  config: () => ({
    n: 'kit', name: 'PreviewKit', label: `preview-kit${A11Y.suffix || ''}`, group: null, route: null, stacks: [],
    tabBar: null, params: {}, mount: () => require('../../src/preview/KitGallery').default, minHeight: 0,
  }),
};

// ── Test 0: the fixture and the navigator agree ──────────────────────────
test('the tab-bar fixture matches RootNavigator.js and no billing screen is registered', () => {
  const { tabs, screens } = registry.registeredScreens();
  expect(tabs.map((t) => ({ name: t.name, title: t.title, inBar: t.inBar, icon: t.icon })))
    .toEqual(TAB_DEFS.map((d) => ({ name: d.name, title: d.title, inBar: d.inBar, icon: d.icon })));
  // The parser reads shellTabs.js as text; the module itself is the truth, so they must agree too (a change to the
  // shape of a tab constant, as LOC-975's `icon`, stops the harness here instead of throwing in registry.js).
  const shell = require('../../src/navigation/shellTabs');
  expect(tabs.map((t) => ({ name: t.name, title: t.title, stack: t.stack, inBar: t.inBar, icon: t.icon })))
    .toEqual(shell.getShellTabs(registry.readRedesignFlag()).map((t) => ({ name: t.name, title: t.title, stack: t.stack, inBar: t.inBar, icon: t.icon })));
  const dormant = ['ProUpgradeScreen', 'SubscriptionScreen', 'CascadeGateScreen', 'SubscriptionPolicyScreen'];
  expect(screens.map((s) => s.component).filter((c) => dormant.includes(c))).toEqual([]);
  // Every registered component has a file to mount.
  const missing = screens.map((s) => s.component).filter((c) => !fs.existsSync(path.join(__dirname, '..', '..', 'src', 'screens', `${c}.js`)));
  expect(missing).toEqual([]);
  REPORT.registered = { count: screens.length, components: screens.map((s) => s.component) };
});

// ── Plan state shared by the blocks below ────────────────────────────────
let PLAN = null; // { plan, width }
const planByName = (name) => PLAN.plan.find((p) => p.name === name);

// The every-screen plan for a seeded persona (screenPlan.js), with the screens' own set-up hooks.
async function buildScreenPlan(seed) {
  // Ids the screens' params need that the seed does not hand back.
  const database = require('../../src/lib/database');
  const dayKey = require('../../src/lib/dayKey');
  const workouts = (await database.getAllWorkouts(seed.userId)).filter((w) => w.isCompleted);
  const mesocycles = await database.getAllMesocycles(seed.userId);
  const earliest = workouts.length ? Math.min(...workouts.map((w) => w.startedAt)) : null;
  const ids = {
    workoutId: workouts[0] ? workouts[0].id : null,
    olderWorkoutId: workouts[1] ? workouts[1].id : null,
    mesocycleId: mesocycles[0] ? mesocycles[0].id : null,
    todayKey: dayKey.localDayKey(NOW_MS),
    thisWeekMonday: dayKey.localWeekStartMs(NOW_MS),
  };
  const summaryParams = workoutSummaryParams(seed);
  const shareParams = shareCardParams(summaryParams, workouts[0]);
  // The summary as History opens it (WorkoutHistoryScreen's own params), built
  // from the finished session's stored rows.
  const historySets = ids.workoutId ? await database.getWorkoutSetsForWorkout(ids.workoutId) : [];
  const historyParams = workouts[0] ? historySummaryParams(workouts[0], historySets, await database.getExerciseLookup()) : null;
  const { recentMonthRecapParams } = require('../../src/components/coach/CoachProgress');
  const monthRecapParams = recentMonthRecapParams(earliest);
  REPORT.ids = ids;

  return buildPlan({
    seed, ids, summaryParams, historyParams, shareParams, monthRecapParams, mockChallengeId: MOCK_CHALLENGE_ID,
    hooks: {
      ActiveWorkoutScreen: { storeOverride: activeWorkoutOverride(seed) },
      // LOC-970: the detail is pushed over a running workout, so the footer's session clock and return control read it.
      WorkoutExerciseDetailScreen: { storeOverride: activeWorkoutOverride(seed), prepare: prepareWorkoutDetailContext, cleanup: clearWorkoutDetailContext },
      ManageRecordsScreen: { storeOverride: activeWorkoutOverride(seed) },
      MealPlanScreen: { prepare: prepareDayMealPlan, cleanup: clearDayMealPlan },
      // The wizard's saved draft would make StartChoice skip itself.
      ProOnboardingScreen: { prepare: prepareOnboardingStep7, cleanup: clearOnboardingDraft },
      CommunityHubScreen: { prepare: restoreCommunityMe },
      DebugLogScreen: { prepare: clearDebugLog },
    },
  });
}

// ── Test 1: seed + the every-screen dark pass ────────────────────────────
(STATES || JOURNEYS ? test.skip : test)('seed the persona and paper-render every registered screen in dark theme', async () => {
  fakeTimers();
  REPORT.a11y = { ...A11Y, set: SET || null };
  REPORT.kitStyles = loadKitStyles();

  const seed = await seedPersona();
  REPORT.dataLayerNote = seed.dataLayer;
  REPORT.bypassedWrites = seed.bypassedWrites;
  REPORT.seedNotes = seed.notes;
  REPORT.userId = seed.userId;
  REPORT.lastWeekMonday = seed.lastWeekMonday;
  REPORT.diaryTotalKcal = seed.diaryTotalKcal;
  console.log('[paper-render] seed complete, userId =', seed.userId);

  // LOC-1118: PAPER_RENDER_PLAN_WEEK closes the plan week's outstanding sessions the way the Finish prompt does,
  // so the plan-week card, Train and Today can be seen for the owner's case ("2 of 4" with four sessions trained).
  //   ended: every outstanding session recorded ended_early (the persona's one completed + the rest ended early)
  //   skip:  the first two outstanding ended early, the last skipped
  //   owner: the owner's case (LOC-1118 review round 3): four sessions trained on four days this week, as real
  //          finished workouts. The persona's own completed session is the first; each outstanding session is
  //          then done on its own day with every planned exercise but the last, and recorded ended_early WITH its
  //          workoutId, exactly as the Finish prompt records it.
  if (process.env.PAPER_RENDER_PLAN_WEEK === 'owner') {
    const database = require('../../src/lib/database');
    const programmePosition = require('../../src/lib/programmePosition');
    const { storedTotalsFromReport } = require('./seedPersona');
    const { buildSessionReport } = require('../../src/lib/sessionReport');
    const pos = await programmePosition.resolveProgrammePosition(seed.userId);
    const open = (pos?.sessions ?? []).filter((x) => x.state === 'outstanding');
    const dayStart = new Date(NOW_MS);
    for (let i = 0; i < open.length; i += 1) {
      // One day each, Thursday backwards (the render clock is a Thursday evening): Thu, Wed, Tue.
      const startedAt = new Date(dayStart.getFullYear(), dayStart.getMonth(), dayStart.getDate() - i, 7, 30, 0).getTime();
      jest.setSystemTime(startedAt);
      const workout = await database.createWorkout(seed.userId, open[i].routineId, { mesocycleWeekId: pos.activeWeekId });
      const list = await database.getRoutineExercisesWithDetails(open[i].routineId);
      const done = list.slice(0, Math.max(1, list.length - 1));
      for (const ex of done) {
        for (let n = 1; n <= 3; n += 1) {
          await database.createWorkoutSet({
            userId: seed.userId, workoutId: workout.id, exerciseId: ex.exercise?.id ?? ex.exerciseId, setNumber: n,
            setType: 'straight', actualReps: 8, weight: 60, rir: 2,
          });
        }
      }
      const report = buildSessionReport(await database.getWorkoutSetsForWorkout(workout.id), await database.getExerciseLookup());
      await database.updateWorkout(workout.id, {
        isCompleted: true, endedAt: startedAt + 50 * 60 * 1000, durationMinutes: 50, ...storedTotalsFromReport(report),
      });
      await database.recordSessionResolution(seed.userId, {
        mesocycleWeekId: pos.activeWeekId, routineId: open[i].routineId, mesocycleId: pos.blockId,
        resolution: 'ended_early', workoutId: workout.id,
      });
    }
    jest.setSystemTime(NOW_MS);
    console.log('[paper-render] owner case: finished workouts with one planned exercise untouched:', open.length);
  } else if (process.env.PAPER_RENDER_PLAN_WEEK === 'carried' || process.env.PAPER_RENDER_PLAN_WEEK === 'blank') {
    // LOC-1118 round 4, the ruled case ('carried'): the plan's week 1 had one session still owed; it is done on
    // THIS Monday (attributed to week 1 by the ledger, so week 1 closes and the programme sits on week 2), then two
    // more sessions of week 2 are done in full on Tue and Thu. 'blank': two sessions of week 2 done in full on Tue
    // and Thu and a blank workout (no routine) on Wed.
    const database = require('../../src/lib/database');
    const programmePosition = require('../../src/lib/programmePosition');
    const { storedTotalsFromReport } = require('./seedPersona');
    const { buildSessionReport } = require('../../src/lib/sessionReport');
    const pos = await programmePosition.resolveProgrammePosition(seed.userId);
    const weeks = await database.getMesocycleWeeks(pos.blockId);
    const weekOne = weeks.find((x) => (x.week_index ?? x.weekIndex) === 1);
    const weekOneId = weekOne.id ?? weekOne.week_id;
    const open = (pos?.sessions ?? []).filter((x) => x.state === 'outstanding');
    const base = new Date(NOW_MS);
    const dayAt = (back) => new Date(base.getFullYear(), base.getMonth(), base.getDate() - back, 7, 30, 0).getTime();
    const doWorkout = async ({ routineId, weekId, back, exercises }) => {
      jest.setSystemTime(dayAt(back));
      const workout = await database.createWorkout(seed.userId, routineId, weekId ? { mesocycleWeekId: weekId } : {});
      const list = exercises ?? await database.getRoutineExercisesWithDetails(routineId);
      for (const ex of list) {
        for (let n = 1; n <= 3; n += 1) {
          await database.createWorkoutSet({
            userId: seed.userId, workoutId: workout.id, exerciseId: ex.exercise?.id ?? ex.exerciseId, setNumber: n,
            setType: 'straight', actualReps: 8, weight: 60, rir: 2,
          });
        }
      }
      const report = buildSessionReport(await database.getWorkoutSetsForWorkout(workout.id), await database.getExerciseLookup());
      await database.updateWorkout(workout.id, {
        isCompleted: true, endedAt: dayAt(back) + 50 * 60 * 1000, durationMinutes: 50, ...storedTotalsFromReport(report),
      });
      return workout;
    };
    if (process.env.PAPER_RENDER_PLAN_WEEK === 'carried') {
      // Reopen one week-1 session (soft delete its workout), then do it again on Monday under week 1.
      const training = await database.getBlockTrainingData(seed.userId, pos.blockId);
      const wk1 = (training.workouts ?? []).filter((x) => (x.mesocycle_week_id ?? x.mesocycleWeekId) === weekOneId && (x.routine_id ?? x.routineId));
      const owed = wk1[wk1.length - 1];
      const owedRoutine = owed.routine_id ?? owed.routineId;
      await database.deleteWorkoutAndSets(seed.userId, owed.id);
      // The week comes from the start path's own producer (no door passes one), so this renders the Plan detail /
      // Routine detail / Repeat start of the routine the plan owes, not a hand-picked week.
      const { owedWeekIdForRoutine } = require('../../src/lib/sessionStart');
      const owedWeek = await owedWeekIdForRoutine(seed.userId, owedRoutine);
      if (owedWeek !== weekOneId) throw new Error(`the owed routine was filed under ${owedWeek}, not week 1 (${weekOneId})`);
      await doWorkout({ routineId: owedRoutine, weekId: owedWeek, back: 3 });
      await doWorkout({ routineId: open[0].routineId, weekId: pos.activeWeekId, back: 2 });
      await doWorkout({ routineId: open[1].routineId, weekId: pos.activeWeekId, back: 0 });
    } else {
      await doWorkout({ routineId: open[0].routineId, weekId: pos.activeWeekId, back: 2 });
      await doWorkout({ routineId: open[1].routineId, weekId: pos.activeWeekId, back: 0 });
      const some = (await database.getRoutineExercisesWithDetails(open[2].routineId)).slice(0, 3);
      await doWorkout({ routineId: null, weekId: null, back: 1, exercises: some });
    }
    jest.setSystemTime(NOW_MS);
    console.log('[paper-render] ruled case seeded:', process.env.PAPER_RENDER_PLAN_WEEK);
  } else if (process.env.PAPER_RENDER_PLAN_WEEK) {
    const programmePosition = require('../../src/lib/programmePosition');
    const pos = await programmePosition.resolveProgrammePosition(seed.userId);
    const open = (pos?.sessions ?? []).filter((x) => x.state === 'outstanding');
    for (let i = 0; i < open.length; i += 1) {
      const skip = process.env.PAPER_RENDER_PLAN_WEEK === 'skip' && i === open.length - 1;
      await require('../../src/lib/database').recordSessionResolution(seed.userId, {
        mesocycleWeekId: pos.activeWeekId, routineId: open[i].routineId, mesocycleId: pos.blockId,
        resolution: skip ? 'skipped_by_user' : 'ended_early',
      });
    }
    console.log('[paper-render] plan week closed:', process.env.PAPER_RENDER_PLAN_WEEK, open.length);
  }

  PLAN = await buildScreenPlan(seed);
  REPORT.plan = PLAN.plan.map((p) => ({
    n: p.n, name: p.name, group: p.group, route: p.route, stacks: p.stacks, tabBar: p.tabBar,
    variants: p.variants.map((v) => v.suffix), hasParamsEntry: p.hasParamsEntry,
  }));
  REPORT.nPadWidth = PLAN.width;
  // A newly registered screen with no params entry still renders (empty
  // params); it is named here so the gap is visible rather than silent.
  REPORT.screensWithoutParamsEntry = PLAN.plan.filter((p) => !p.hasParamsEntry).map((p) => p.name);
  expect(PLAN.plan.length).toBe(REPORT.registered.count);

  const selected = QUICK ? PLAN.plan.filter((p) => ONLY.includes(p.name)) : PLAN.plan;
  expect(selected.length + (SET ? 1 : 0)).toBeGreaterThan(0);

  if (SET === 'kit-trial') {
    for (const surface of KIT_TRIAL_SURFACES) {
      // eslint-disable-next-line no-await-in-loop
      REPORT.screens.push(await processScreen(surface.config(seed), seed, A11Y.prefs.theme, { note: surface.note }));
    }
  }

  if (SET === 'today-states') {
    for (const st of TODAY_STATES) {
      let useSeed = seed;
      let storeOverride;
      if (st.dayZero) {
        // eslint-disable-next-line no-await-in-loop
        const dayZero = await seedDayZeroPersona();
        useSeed = { ...seed, userId: dayZero.userId };
        storeOverride = { userProfile: { firstName: dayZero.firstName, sex: dayZero.sex, goal: 'lean_gain', trainingFocus: 'hypertrophy', units: 'kg', coachAutonomy: 'collaborative', coachTone: 'automatic' } };
      }
      // eslint-disable-next-line no-await-in-loop
      REPORT.screens.push(await processScreen({ ...planByName('HomeScreen'), label: `${st.file}${A11Y.suffix || ''}`, prepare: st.prepare }, useSeed, 'light', { note: st.note, suffix: '', storeOverride, skipCommunityMe: !!st.dayZero }));
    }
  }

  if (SET === 'safety-figures') {
    for (const screen of SAFETY_SCREENS) {
      for (const key of screen.states) {
        const st = SAFETY_STATES.find((x) => x.key === key);
        // eslint-disable-next-line no-await-in-loop
        REPORT.screens.push(await processScreen({
          ...planByName(screen.name),
          label: `${screen.file}-${st.key}${A11Y.suffix || ''}`,
          prepare: async (sd) => { await resetSafetyState(sd); await st.set(sd); },
          cleanup: resetSafetyState,
        }, seed, 'light', { note: `${screen.name}, ${st.note}`, suffix: '' }));
      }
    }
  }

  if (SET === 'welcome') await renderWelcomeCaptures(seed);

  if (SET === 'preview-kit') {
    REPORT.screens.push(await processScreen(PREVIEW_KIT_SURFACE.config(), seed, 'light', { note: PREVIEW_KIT_SURFACE.note, suffix: '' }));
  }

  // ── The 2a frames (PAPER_RENDER_SET=preview-2a, LOC-766) ──
  // src/preview/screens2a/frames.js: one picture per entry, at PAPER_RENDER_WIDTH
  // and PAPER_RENDER_FONT_SCALE. PAPER_RENDER_FRAMES="today-default,logger-rest"
  // renders only those; an entry ending in * matches a checklist row prefix
  // (PAPER_RENDER_FRAMES="B0*" renders every frame whose row starts with B0).
  // The kit is light-only and sets its own colours.
  if (SET === 'preview-2a') {
    const frameOnly = (process.env.PAPER_RENDER_FRAMES || '').split(',').map((x) => x.trim()).filter(Boolean);
    // eslint-disable-next-line global-require
    const { FRAMES, PHONE_FRAMES, FrameShell } = require('../../src/preview/screens2a/frames');
    for (const frame of FRAMES.filter((f) => !frameOnly.length || frameOnly.some((x) => (x.endsWith('*') ? f.row.startsWith(x.slice(0, -1)) : x === f.id)))) {
      const Frame = () => FrameShell({ children: frame.make() });
      Frame.displayName = `Frame(${frame.id})`;
      // eslint-disable-next-line no-await-in-loop
      REPORT.screens.push(await processScreen({
        n: frame.id, name: frame.id, label: `2a-${frame.id}${A11Y.suffix || ''}`, group: frame.row, route: null, stacks: [],
        tabBar: null, params: {}, mount: () => Frame, minHeight: 0,
      }, seed, 'light', { note: frame.title, suffix: '', backgroundColor: '#ffffff', phone: PHONE_FRAMES.has(frame.id) ? { height: 915 } : null, sampleMarker: !frame.sampleFree }));
    }
  }

  // LOC-767: every frame of piece 2b (src/preview/b), one render each at the run's
  // width and text size. PAPER_RENDER_FRAMES=id,id limits it to those frames.
  if (SET === 'preview-2b') {
    const { frames, mountFor } = (() => { const b = require('../../src/preview/b'); return { frames: b.frames, mountFor: require('../../src/preview/b/frameKit').mountFor }; })();
    const wanted = (process.env.PAPER_RENDER_FRAMES || '').split(',').map((x) => x.trim()).filter(Boolean);
    const chosen = wanted.length ? frames.filter((f) => wanted.includes(f.id)) : frames;
    fs.writeFileSync(path.join(WORK_DIR, 'journeys.json'), JSON.stringify(require('../../src/preview/b').journeys.map((j) => ({ id: j.id, title: j.title, steps: j.steps.map((st) => ({ frame: st.frame, caption: st.caption })) }))));
    REPORT.frames = chosen.map((f) => ({ id: f.id, title: f.title, lane: f.lane, covers: f.covers, states: f.states, flags: f.flags || [], source: f.source || null, tab: f.tab || null }));
    for (const f of chosen) {
      // eslint-disable-next-line no-await-in-loop
      REPORT.screens.push(await processScreen({
        n: 'b', name: f.id, label: `2b-${f.id}${A11Y.suffix || ''}`, group: f.lane, route: null, stacks: [],
        // A frame with a pinned footer (a message or comment field) fills one phone height, so the footer sits at the bottom as on a device.
        tabBar: null, params: {}, mount: () => mountFor(f), minHeight: f.pinned ? undefined : 0,
      }, seed, 'light', { note: f.title, suffix: '', sampleMarker: !f.sampleFree }));
    }
  }

  for (const config of selected) {
    // eslint-disable-next-line no-await-in-loop
    REPORT.screens.push(await processScreen(config, seed, A11Y.prefs.theme));
    for (const v of config.variants) {
      // The not-set-up state is a profile change on top of the screen's own set-up (its decision fixture, say), not
      // instead of it: run the screen's own prepare first.
      const own = VARIANT_PREPARE[v.prepareKey] || VARIANT_JOURNEY[v.prepareKey];
      const vseed = v.dayZero ? await dayZeroSeedFor(seed) : seed;
      const prepare = own && (v.prepareKey === 'coachingNotSet' || v.prepareKey === 'coachingPaused') && config.prepare
        ? async (seed2) => { await config.prepare(seed2); await own(seed2); }
        : (own || config.prepare);
      // eslint-disable-next-line no-await-in-loop
      REPORT.screens.push(await processScreen(
        { ...config, route: v.route || config.route, cleanup: VARIANT_CLEANUP[v.prepareKey] || INTERACT_CLEANUP[v.interactKey] || config.cleanup },
        vseed, A11Y.prefs.theme,
        {
          skipCommunityMe: !!v.dayZero,
          suffix: `-${v.suffix}`, params: v.params === 'journey' ? journeyParams : v.params, prepare, behind: v.behind, viewport: !!v.viewport, tabBar: v.tabBar, note: v.note,
          interact: VARIANT_INTERACT[v.interactKey], realToast: !!v.realToast, alertHost: !!v.alertHost, storeOverride: v.dayZero ? dayZeroProfile(v.profile) : v.storeOverride,
        },
      ));
    }
  }
  // The segment memory the hub variants wrote must not leak into later passes.
  try { await require('@react-native-async-storage/async-storage').default.removeItem('community.hub.segment'); } catch (_) { /* best-effort */ }

  global.__PAPER_RENDER_SEED__ = seed;
  jest.useRealTimers();
});

// ── Test 1b: day-zero pass (fresh account, dark theme) ───────────────────
// Same live database, same module instances as test 1 (no jest.resetModules
// -- that only happens before the light pass below), a second user with a
// saved body profile + nutrition targets (seedDayZeroPersona's own header
// explains why those two writes and nothing else) and no plan, session, food
// entry or weight entry at all -- "the founder judges the app on a fresh
// account" (brief).
const DAY_ZERO_SCREENS = [
  'HomeScreen', 'YouScreen', 'DiaryScreen', 'PlansScreen', 'RecoveryScreen', 'ConsistencyScreen', 'VolumeHeatmapScreen',
];
full('paper-render the day-zero variant of Today, Coach, Nutrition, Train and the three progress screens', async () => {
  const seed = global.__PAPER_RENDER_SEED__;
  expect(seed).toBeTruthy();
  fakeTimers();

  const dayZero = await seedDayZeroPersona();
  console.log('[paper-render] day-zero seed complete, userId =', dayZero.userId);
  const daySeed = { ...seed, userId: dayZero.userId };
  const dayZeroStoreOverride = {
    userProfile: {
      firstName: dayZero.firstName, sex: dayZero.sex, goal: 'lean_gain', trainingFocus: 'hypertrophy',
      units: 'kg', coachAutonomy: 'collaborative', coachTone: 'automatic',
    },
  };

  const before = REPORT.screens.length;
  for (const name of DAY_ZERO_SCREENS) {
    // eslint-disable-next-line no-await-in-loop
    const entry = await processScreen(planByName(name), daySeed, 'dark', {
      suffix: '-day0', storeOverride: dayZeroStoreOverride, skipCommunityMe: true, note: 'a brand-new account: no plan, session, food or weigh-in',
    });
    REPORT.screens.push(entry);
  }
  jest.useRealTimers();
  expect(REPORT.screens.length).toBe(before + DAY_ZERO_SCREENS.length);
});

// ── Test 1c: the Welcome screen's product captures ───────────────────────
// The first-launch Welcome screen shows three real captures of the app
// (register D145): Today, a set being logged, the day's nutrition. The
// founder, 2026-09-26: the captures were rendered by Claude Code, not taken
// by hand, so they are re-rendered here from the current app whenever it
// changes. The same persona and dark theme as test 1, laid out as one phone
// screen (treeToHtml opts.phone) with the real tab bar at its foot, on a
// clean account: the two one-time offers (the how-you-train offer on Today,
// the meal-reminder offer on Nutrition) are dismissed through the same
// storage keys their own "No thanks" and "Not now" buttons write, and the
// keys are removed again afterwards so the light pass below renders exactly
// as before. The entries go to REPORT.welcome, not REPORT.screens, so the
// contact sheet and its counts are unchanged; welcome.js shoots them.
// LOC-877 (F-024, owner card p3, 11 Dec 2026): the Welcome screen shows the new
// screens. Today, Train and Progress are the tab roots already in their
// approved state on main; Nutrition and the logger were still changing in round
// 3 and are not used. Drawn in the light theme with the redesigned look
// (PAPER_RENDER_REDESIGN=1), run as PAPER_RENDER_SET=welcome.
const WELCOME_CAPTURES = [
  { name: 'HomeScreen', file: 'today' },
  { name: 'PlansScreen', file: 'train' },
  { name: 'ProgressScreen', file: 'progress' },
];
// 480 x 940, the Welcome assets' own size, at 412 CSS pixels wide.
const WELCOME_PHONE_HEIGHT = Math.round(412 * (940 / 480));

async function renderWelcomeCaptures(seed) {
  expect(seed).toBeTruthy();
  fakeTimers();

  const AsyncStorage = require('@react-native-async-storage/async-storage').default;
  const { MEAL_REMINDER_OFFER_DISMISSED_KEY_FOR } = require('../../src/lib/food/mealReminderOffer');
  const dismissed = [`@volyume_hyt_offer_${seed.userId}`, MEAL_REMINDER_OFFER_DISMISSED_KEY_FOR(seed.userId)];
  for (const key of dismissed) {
    // eslint-disable-next-line no-await-in-loop
    await AsyncStorage.setItem(key, 'true');
  }

  REPORT.welcome = [];
  try {
    for (const capture of WELCOME_CAPTURES) {
      // eslint-disable-next-line no-await-in-loop
      const entry = await processScreen(planByName(capture.name), seed, 'light', { suffix: '-welcome', phone: { height: WELCOME_PHONE_HEIGHT } });
      REPORT.welcome.push({ ...entry, file: capture.file, cssHeight: WELCOME_PHONE_HEIGHT });
    }
  } finally {
    for (const key of dismissed) {
      // eslint-disable-next-line no-await-in-loop
      await AsyncStorage.removeItem(key);
    }
    jest.useRealTimers();
  }
  expect(REPORT.welcome.every((e) => e.mounted)).toBe(true);
}

full('paper-render the Welcome captures (Today, Train, Progress)', async () => {
  await renderWelcomeCaptures(global.__PAPER_RENDER_SEED__);
});

// ── Test 1d: the store listing screenshots (Play + App Store) ────────────
// D211's own "Open, founder-side" note: "The Play and App Store listing
// screenshots are separate uploads in the consoles and still show the July
// screens; the same harness can render a full store set on request." This
// test is that request. Same persona and dark theme as the Welcome pass
// above, on the same clean account (the same two offer-dismissal keys, set
// before and removed after); one phone screen per capture (treeToHtml
// opts.phone), with the real tab bar at the foot for every capture that is
// a tab root. Unlike the Welcome pass's single 480x940 asset size, a store
// listing needs two different phone aspect ratios -- Play (1080x1920,
// 9:16) and the App Store (1290x2796) -- so EACH capture is rendered
// TWICE, once per platform's own CSS height at the same 412 CSS px width
// (a taller/shorter phone shows a different amount of scrollable content,
// not a scaled photo of the same one). store.js shoots each HTML file at
// the device scale that gives that platform's target pixel width and
// crops/scales to the exact target size with CanvasKit. Entries go to
// REPORT.store, never REPORT.screens, so the per-screen counts stay what the
// every-screen pass says they are.
const STORE_PLATFORMS = [
  { key: 'play', targetWidth: 1080, targetHeight: 1920 },
  { key: 'appstore', targetWidth: 1290, targetHeight: 2796 },
].map((p) => ({ ...p, cssHeight: Math.round(412 * (p.targetHeight / p.targetWidth)) }));

// Store set v2 (D210 addendum 2): Recovery is shot twice, each starting at
// its own section (treeToHtml opts.phone.scrollToText): the muscle figure,
// and the "Your recovery speed" card the personal learner fills. Play takes
// at most eight phone screenshots; the founder picks which eight from these
// ten when uploading. D231: the Progress tab is gone; its capture is now the
// Coach tab, and Recovery is opened from the Coach tab's stack. `tabBar:
// null` keeps the captures that were taken without the bar bar-less.
const STORE_CAPTURES = [
  { n: '01', file: 'today', name: 'HomeScreen' }, // Today (tab 0)
  { n: '02', file: 'train', name: 'PlansScreen' }, // Train (tab 1)
  { n: '03', file: 'set-logged', name: 'ActiveWorkoutScreen' }, // no tab bar (the band hides itself)
  { n: '04', file: 'workout-summary', name: 'WorkoutSummaryScreen', tabBar: null },
  { n: '05', file: 'coach', name: 'YouScreen' }, // Coach (tab 3)
  { n: '06', file: 'recovery', name: 'RecoveryScreen', scrollToText: 'Recovery by muscle' }, // from Coach (tab 3)
  { n: '07', file: 'recovery-speed', name: 'RecoveryScreen', scrollToText: 'Your recovery speed' },
  { n: '08', file: 'nutrition', name: 'DiaryScreen' }, // Nutrition (tab 2)
  { n: '09', file: 'weekly-coaching', name: 'CoachOutputScreen', tabBar: null },
  { n: '10', file: 'community', name: 'CommunityHubScreen' }, // Community (tab 4)
];

full('paper-render the store listing screenshots (Play + App Store)', async () => {
  const seed = global.__PAPER_RENDER_SEED__;
  expect(seed).toBeTruthy();
  fakeTimers();

  const AsyncStorage = require('@react-native-async-storage/async-storage').default;
  const { MEAL_REMINDER_OFFER_DISMISSED_KEY_FOR } = require('../../src/lib/food/mealReminderOffer');
  const dismissed = [`@volyume_hyt_offer_${seed.userId}`, MEAL_REMINDER_OFFER_DISMISSED_KEY_FOR(seed.userId)];
  for (const key of dismissed) {
    // eslint-disable-next-line no-await-in-loop
    await AsyncStorage.setItem(key, 'true');
  }

  // The persona's history (seedPersona.js 4b) was generated at a recovery
  // speed faster than the start; the learner must find that on its own
  // from the seeded rows, through the app's own loader, or the Recovery
  // captures would show a card the persona did not earn.
  const { loadMuscleRecovery, __resetPersonalMemoForTests } = require('../../src/lib/recovery/load');
  __resetPersonalMemoForTests();
  const recoveryLoad = await loadMuscleRecovery(seed.userId, NOW_MS);
  REPORT.storePersonal = recoveryLoad.personal;
  console.log(`[paper-render] store persona recovery speed: ${JSON.stringify(recoveryLoad.personal)}`);
  expect(recoveryLoad.personal && recoveryLoad.personal.reason).toBe('adjusted');
  expect(recoveryLoad.personal.factor).toBeLessThan(recoveryLoad.personal.prior);

  REPORT.store = [];
  try {
    for (const capture of STORE_CAPTURES) {
      const base = planByName(capture.name);
      const config = capture.tabBar === null ? { ...base, tabBar: null } : base;
      for (const platform of STORE_PLATFORMS) {
        const suffix = `-store-${platform.key}-${capture.n}`;
        const phone = capture.scrollToText
          ? { height: platform.cssHeight, scrollToText: capture.scrollToText }
          : { height: platform.cssHeight };
        // eslint-disable-next-line no-await-in-loop
        const entry = await processScreen(config, seed, 'dark', { suffix, phone });
        REPORT.store.push({
          ...entry,
          n: capture.n,
          file: capture.file,
          platform: platform.key,
          cssHeight: platform.cssHeight,
          targetWidth: platform.targetWidth,
          targetHeight: platform.targetHeight,
        });
      }
    }
  } finally {
    for (const key of dismissed) {
      // eslint-disable-next-line no-await-in-loop
      await AsyncStorage.removeItem(key);
    }
    jest.useRealTimers();
  }
  expect(REPORT.store.every((e) => e.mounted)).toBe(true);
});

// ── Test 1e: Nutrition with a planned day ────────────────────────────────
// A day plan is generated by the app's own day-plan generator and written to
// TOMORROW's diary as planned meals (applyPlanDayMerging, the call "Add to
// diary" makes), then the Diary opens on that date. Tomorrow, because a day
// that already holds logged meals only takes the plan's unfilled meals; a
// whole planned day is the state worth looking at. Removed again afterwards.
full('paper-render Nutrition with planned meals', async () => {
  const seed = global.__PAPER_RENDER_SEED__;
  expect(seed).toBeTruthy();
  fakeTimers();
  try {
    const dayKey = require('../../src/lib/dayKey');
    const tomorrow = dayKey.localDayKey(NOW_MS + DAY_MS);
    const { generateAndSaveDayPlan, applyPlanDayMerging } = require('../../src/lib/food/mealPlanService');
    const foodDb = require('../../src/lib/food/db');
    const config = planByName('DiaryScreen');
    REPORT.screens.push(await processScreen(
      {
        ...config,
        cleanup: async () => {
          await foodDb.clearPlannedDay(seed.userId, tomorrow);
          await clearDayMealPlan(seed);
        },
      },
      seed, 'dark',
      {
        suffix: '-planned',
        params: { date: tomorrow },
        prepare: async () => {
          const res = await generateAndSaveDayPlan(seed.userId, ENV.useAppStore.getState().userProfile, { seed: 7 });
          if (res && res.error) throw new Error(`meal plan seed failed: ${res.error}`);
          await applyPlanDayMerging(seed.userId, res.plan.days[0], { entryDate: tomorrow, replacePlanned: true });
        },
        note: 'tomorrow, with a generated day plan added as planned meals',
      },
    ));
  } finally {
    jest.useRealTimers();
  }
});

// ── Reload the module registry (the theme singleton is read at module
// load; AsyncStorage's mock loses its contents with it, so the persona's two
// client-only pieces are written again) ───────────────────────────────────
async function reloadModules(seed, themeName) {
  try { await require('../../src/lib/database').closeDatabase(); } catch (_) { /* best-effort */ }
  jest.resetModules();
  ENV.React = require('react');
  ENV.TestRenderer = require('react-test-renderer');
  ENV.useAppStore = require('../../src/store/useAppStore').default;
  // Re-open + re-verify the real (already-migrated, already-seeded) SQLite
  // file, then set the legacy theme singleton BEFORE any screen module that
  // reads it statically is required for the first time this pass.
  await require('../../src/lib/database').initDatabase();
  if (themeName === 'light') {
    require('../../src/styles/theme').applyAccessibility({ theme: 'light', appearance: 'light', higherContrast: false, colorBlindSafe: false, largerText: false });
  }
  await seedClientState(seed.userId);
}

// ── Test 2: light theme ──────────────────────────────────────────────────
const LIGHT_SCREENS = ['HomeScreen', 'YouScreen', 'DiaryScreen', 'RecoveryScreen', 'ConsistencyScreen', 'VolumeHeatmapScreen'];
full('paper-render the light theme variant of Today, Coach, Nutrition and the progress screens', async () => {
  const seed = global.__PAPER_RENDER_SEED__;
  expect(seed).toBeTruthy();
  fakeTimers();

  // Close the dark pass's handle before the module registry that owns it
  // is discarded -- a stale open connection must never outlive its module.
  await reloadModules(seed, 'light');

  const before = REPORT.screens.length;
  for (const name of LIGHT_SCREENS) {
    // eslint-disable-next-line no-await-in-loop
    REPORT.screens.push(await processScreen(planByName(name), seed, 'light'));
  }
  jest.useRealTimers();
  expect(REPORT.screens.length).toBe(before + LIGHT_SCREENS.length);
});

// ── Test 3: this week's coaching decision (dark, after a reload) ─────────
// Last, because it saves this week's check-in and decision, which the earlier
// passes must not see (Weekly check-in would read "done", Today and Coach
// would already carry the decision).
full('paper-render Today and Coach with this week\'s coaching decision', async () => {
  const seed = global.__PAPER_RENDER_SEED__;
  expect(seed).toBeTruthy();
  fakeTimers();

  await reloadModules(seed, 'dark');
  await seedThisWeekDecision(seed.userId, jest);
  REPORT.seedNotes.push(
    'This week\'s check-in and coaching decision (the "decision" renders only) are saved through '
    + 'saveWeeklyCheckin() and saveCoachOutput(); the decision is runWeeklyCoach()\'s own record for the week (decisionFixture.js).',
  );
  for (const name of ['HomeScreen', 'YouScreen']) {
    // eslint-disable-next-line no-await-in-loop
    REPORT.screens.push(await processScreen(planByName(name), seed, 'dark', {
      suffix: '-decision', note: 'this week\'s check-in is done and its coaching decision exists',
    }));
  }
  jest.useRealTimers();
});

afterAll(async () => {
  try { await require('../../src/lib/database').closeDatabase(); } catch (_) { /* best-effort */ }
  try { await require('./expoSqliteShim').__closeAllForTests(); } catch (_) { /* best-effort */ }
  fs.mkdirSync(WORK_DIR, { recursive: true });
  fs.writeFileSync(REPORT_JSON, JSON.stringify(REPORT, null, 2), 'utf8');
  console.log('[paper-render] report data written to', REPORT_JSON);
});

// ── The state-coverage pass (PAPER_RENDER_STATES=1, stateCoverage.js) ────
if (STATES) {
  require('./stateCoverage').register({
    test, expect, ENV, A11Y, ONLY, REPORT, fakeTimers, loadKitStyles, settle, mountScreen, safeTreeJSON, treeSignals,
    treeToHtml, personaStoreState, restoreCommunityMe, buildTabBarElement, buildScreenPlan, seedPersona, dayZeroSeedFor, dayZeroProfile,
    existing: {
      prepareCalmViewer, clearCalmViewer, resetSafetyState, flagState: SAFETY_STATES.find((s) => s.key === 'flag'),
      prepareCoachingPaused, prepareEarlyFirstWeek, clearEarlyCheckin,
    },
  });
}

// ── The journey pass (PAPER_RENDER_JOURNEYS=1, journeys.js) ──────────────
if (JOURNEYS) {
  require('./journeys').register({
    test, expect, ENV, A11Y, REPORT, fakeTimers, loadKitStyles, settle, mountScreen, safeTreeJSON, treeSignals,
    treeToHtml, personaStoreState, restoreCommunityMe, buildTabBarElement, seedPersona, dayZeroSeedFor, dayZeroProfile,
    tabs: TAB_DEFS,
  });
}
