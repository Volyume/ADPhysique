/**
 * BodyMetricsScreen with the redesign on (LOC-742 plan section 3, Step 6;
 * spec docs/design/loc742-step6-progress-spec.md). The mounting scaffold is
 * BodyMetricsScreen.d214.test.js's (the real policy module, derivations and
 * sentence helpers; only the store, navigation, database and native glue are
 * mocked); the theme is forced to the redesign palette.
 *
 * What this suite pins and why:
 *  - review item 6: calm mode still draws "A gentle pause" before anything of
 *    the body data, with the helpline and the text as the code has it, once an
 *    app session, and "Continue" opens the screen with the calm line standing in
 *    the verdict slot. An open flag alone has no pause. Presentation only: the
 *    gate is the policy's, not the redesign's;
 *  - review item 19: History is week groups of weigh-ins only. No "Not logged"
 *    row is ever drawn, in the normal, calm and flag states;
 *  - review item 60: a History row keeps its figure with its unit
 *    ("82.4" never over "kg") with the redesign on, and is unchanged with it off;
 *  - review item 20: the trend chart keeps its dates and scale (the live chart
 *    already has them, so production keeps them).
 */
import { create, act } from 'react-test-renderer';
import { Text } from 'react-native';
import * as AsyncStorageModule from '@react-native-async-storage/async-storage';
import { createOwnedTrees } from './ownedTrees';

let mockRedesign = true;
let mockStore;
let mockNavigation;
const mockCaptured = { chart: null, legend: null, picker: null };
const mockAlert = jest.fn();
const mockToastShow = jest.fn();

// LOC-852: the global flag is on, and `Text.js` reads it, so the flag-off test
// below must flip it too, not only the mocked theme. A live getter keeps it
// tied to `mockRedesign` (true again before every test).
jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(), notificationAsync: jest.fn(), selectionAsync: jest.fn(),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
}));
jest.mock('../../lib/redesign', () => ({
  __esModule: true,
  get REDESIGN_ENABLED() { return mockRedesign; },
}));

const mockThemes = {};
jest.mock('../../hooks/useTheme', () => ({
  __esModule: true,
  // Built once per flag value, as the real hook memoises it: a fresh palette on every call made each
  // render of a screen that calls useTheme in many components slow enough to time out under load.
  default: () => { const k = String(mockRedesign); return (mockThemes[k] = mockThemes[k] || require('../../styles/theme').resolveTheme({ redesign: mockRedesign, theme: 'dark' })); },
}));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: ({ children }) => children, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@expo/vector-icons/Ionicons', () => () => null);
jest.mock('zustand/react/shallow', () => ({ useShallow: (fn) => fn }));
jest.mock('../../store/useAppStore', () => ({
  __esModule: true,
  default: jest.fn((selector) => selector(mockStore)),
}));
jest.mock('@react-navigation/native', () => ({
  useFocusEffect: (cb) => { require('react').useEffect(() => cb(), [cb]); },
  useNavigation: () => mockNavigation,
  useRoute: () => ({ params: {} }),
}));
jest.mock('../../navigation/navigateCrossTab', () => ({ navigateCrossTab: jest.fn(), navigateInStackOrCrossTab: jest.fn() }));
jest.mock('../../components/BackHeader', () => {
  const { Text: RNText } = require('react-native');
  return ({ title }) => <RNText>{title}</RNText>;
});
jest.mock('../../components/Card', () => {
  const { View } = require('react-native');
  return ({ children }) => <View>{children}</View>;
});
jest.mock('../../components/InfoTooltip', () => {
  const { Text: RNText } = require('react-native');
  return ({ text }) => <RNText>{`(i) ${text}`}</RNText>;
});
jest.mock('../../components/SectionLabel', () => {
  const { Text: RNText } = require('react-native');
  return ({ children }) => <RNText>{children}</RNText>;
});
jest.mock('../../components/Skeleton', () => {
  const { Text: RNText } = require('react-native');
  return { SkeletonCard: () => <RNText>SKELETON</RNText> };
});
jest.mock('../../components/LegendRow', () => {
  const { Text: RNText } = require('react-native');
  return (props) => {
    mockCaptured.legend = props;
    return <RNText>{props.items.map((i) => i.label).join(' · ')}</RNText>;
  };
});
jest.mock('../../components/NavRow', () => {
  const { View, Text: RNText, TouchableOpacity } = require('react-native');
  return {
    NavGroup: ({ children }) => <View>{children}</View>,
    NavRow: ({ label, sub, onPress }) => (
      <TouchableOpacity accessibilityLabel={label} onPress={onPress}>
        <RNText>{label}</RNText>
        <RNText>{sub}</RNText>
      </TouchableOpacity>
    ),
  };
});
jest.mock('../../components/DisplayFigure', () => {
  const { Text: RNText } = require('react-native');
  return ({ children }) => <RNText>{String(children)}</RNText>;
});
jest.mock('../../components/PressableCard', () => {
  const { TouchableOpacity } = require('react-native');
  return ({ children, onPress, accessibilityLabel, style }) => (
    <TouchableOpacity accessibilityLabel={accessibilityLabel} onPress={onPress} style={style}>{children}</TouchableOpacity>
  );
});
jest.mock('../../components/Chip', () => {
  const { Text: RNText, TouchableOpacity } = require('react-native');
  return ({ label, selected, onPress, accessibilityLabel }) => (
    <TouchableOpacity accessibilityLabel={accessibilityLabel} accessibilityState={{ selected }} onPress={onPress}>
      <RNText>{label}</RNText>
    </TouchableOpacity>
  );
});
// The add action ("+ Log weight") is Today's own text action (a Pressable, LOC-1116); here it is the same plain button
// as the doubles around it, so the suite finds and presses it by its label.
jest.mock('../../components/home/TodayDesign', () => {
  const { Text: RNText, TouchableOpacity } = require('react-native');
  return {
    ...jest.requireActual('../../components/home/TodayDesign'),
    TodayTextAction: ({ label, onPress, accessibilityLabel }) => (
      <TouchableOpacity accessibilityLabel={accessibilityLabel || label} onPress={onPress}>
        <RNText>{label}</RNText>
      </TouchableOpacity>
    ),
  };
});
jest.mock('../../components/Button', () => {
  const { Text: RNText, TouchableOpacity } = require('react-native');
  return ({ title, onPress, disabled, accessibilityLabel }) => (
    <TouchableOpacity accessibilityLabel={accessibilityLabel ?? title} disabled={disabled} onPress={onPress}>
      <RNText>{title}</RNText>
    </TouchableOpacity>
  );
});
jest.mock('../../components/TextField', () => {
  const { TextInput } = require('react-native');
  return ({ value, onChangeText, accessibilityLabel, placeholder }) => (
    <TextInput accessibilityLabel={accessibilityLabel} value={value} onChangeText={onChangeText} placeholder={placeholder} />
  );
});
jest.mock('../../components/SegmentedControl', () => {
  const { View, Text: RNText, TouchableOpacity } = require('react-native');
  return ({ options, onChange }) => (
    <View>
      {options.map((o) => (
        <TouchableOpacity key={o.value} accessibilityLabel={`method ${o.label}`} onPress={() => onChange(o.value)}>
          <RNText>{o.label}</RNText>
        </TouchableOpacity>
      ))}
    </View>
  );
});
jest.mock('../../components/PhotoDatePicker', () => (props) => {
  mockCaptured.picker = props;
  return null;
});
jest.mock('../../components/VolyumeChart', () => {
  const { Text: RNText } = require('react-native');
  return (props) => {
    mockCaptured.chart = props;
    return <RNText>CHART</RNText>;
  };
});
jest.mock('../../components/AppAlert', () => ({ appAlert: (...args) => mockAlert(...args) }));
jest.mock('../../components/Toast', () => ({ useToast: () => ({ show: (...args) => mockToastShow(...args) }) }));
jest.mock('../../lib/database', () => ({
  logBodyMetric: jest.fn(),
  updateBodyMetric: jest.fn(),
  deleteBodyMetric: jest.fn(),
  getBodyMetricLog: jest.fn(),
  getMorningWeights: jest.fn(),
  getOpenEdPatternFlag: jest.fn(),
  getWorkoutSetsSince: jest.fn(),
  getExerciseLookup: jest.fn(),
  updateMorningWeightById: jest.fn(),
  deleteMorningWeightById: jest.fn(),
  logMorningWeight: jest.fn(),
  getNutritionTargets: jest.fn(),
  getLatestCoachOutput: jest.fn(),
  getUserBodyProfile: jest.fn(),
  getLatestBodyComposition: jest.fn(),
}));
jest.mock('../../lib/food/db', () => ({ getRecentIntakeSummary: jest.fn() }));
jest.mock('../../lib/sync', () => ({ syncAll: jest.fn(() => Promise.resolve()) }));
jest.mock('../../lib/effectiveMaintenanceService', () => ({ resolveEffectiveMaintenanceForUser: jest.fn() }));
jest.mock('../../lib/errorLog', () => ({ logError: jest.fn(), logWarn: jest.fn(), logInfo: jest.fn() }));
jest.mock('../../lib/engineTelemetry', () => ({ track: jest.fn(() => Promise.resolve()) }));
jest.mock('../../lib/telemetry/firsts', () => ({ trackFirst: jest.fn(() => Promise.resolve()) }));

import BodyMetricsScreen from '../BodyMetricsScreen';
import * as db from '../../lib/database';
import { getRecentIntakeSummary } from '../../lib/food/db';
import { resolveEffectiveMaintenanceForUser } from '../../lib/effectiveMaintenanceService';
import { WELLBEING_KEY, WELLBEING_HELPLINE } from '../../lib/wellbeing';
import { BODY_METRICS_CALM_LINE, BODY_METRICS_FLAG_LINE } from '../../lib/bodyMetricsPolicy';
import { buildExerciseLookup } from '../../lib/exercise/lookup';

// The in-memory store behind the repo's AsyncStorage double (root __mocks__).
const AsyncStorage = AsyncStorageModule.default;
const STORE = AsyncStorageModule.__store;
// Thursday 17 September 2026, 14:30 UK time; the open week began Monday 14 September.
const NOW = new Date(2026, 8, 17, 14, 30, 0, 0).getTime();

/** Local time `daysAgo` days before NOW. */
function at(daysAgo, hour = 7, minute = 0) {
  const d = new Date(NOW);
  d.setDate(d.getDate() - daysAgo);
  d.setHours(hour, minute, 0, 0);
  return d.getTime();
}

/**
 * Morning weights, oldest first, one a day, 82.1 and 82.7 on alternate days
 * (a steady figure with a real day-to-day swing). Tuesday 15 September is not
 * weighed, so the open week reads "3 of 4". Yesterday and today are 82.4, and
 * today's was at 7:02 (the spec's replace-notice example).
 */
function steadyMorning({ days = 45, skip = [2] } = {}) {
  const rows = [];
  for (let ago = days - 1; ago >= 0; ago -= 1) {
    if (skip.includes(ago)) continue;
    let kg = Math.round((82.4 + (ago % 2 ? 0.3 : -0.3)) * 10) / 10;
    if (ago <= 1) kg = 82.4;
    rows.push({
      id: `m${ago}`, weightKg: kg, loggedAt: at(ago, 7, ago === 0 ? 2 : 0), notes: '', deletedAt: null,
    });
  }
  return rows;
}

/** Two measurement entries: body fat 19 then 18 and a waist of 88 then 86 cm. */
const READING_LOGS = [
  { id: 'l10', loggedAt: at(10, 8, 0), weightKg: null, bodyFatPercent: 18, bodyFatSource: 'caliper', waistCm: 86, notes: '' },
  { id: 'l20', loggedAt: at(20, 8, 0), weightKg: null, bodyFatPercent: 19, bodyFatSource: 'caliper', waistCm: 88, notes: '' },
];

function currentAuthority(weights) {
  return {
    resolved: { source: 'validated', status: 'current', effectiveMaintenanceKcal: 2450, asOf: NOW },
    memo: { weightPoints: 23, foodDaysLogged: 6 },
    weights,
    intake: { daysLogged: 6, avgKcal: 2100 },
  };
}
const DEFAULTS = {
  morning: null, // steadyMorning() unless set
  logs: READING_LOGS,
  flagRead: () => Promise.resolve(null),
  wellbeing: 'normal',
  authority: currentAuthority,
  intake: { daysLogged: 6, avgKcal: 2100 },
  coach: null,
  sets: [],
  exercises: [],
  bwu: 'kg',
  userProfile: { weightKg: 82 },
  stamps: {},
};

// Each test owns the trees it mounts (ownedTrees.js): a test that times out on a loaded host can no longer
// unmount, or leave behind, a later test's tree.
const owned = createOwnedTrees({ act });

function setup(over = {}) {
  const s = { ...DEFAULTS, ...over };
  if (!s.morning) s.morning = steadyMorning();
  mockNavigation = { navigate: jest.fn() };
  mockStore = {
    user: { id: 'u1' },
    session: null,
    units: 'kg',
    bodyWeightUnits: s.bwu,
    userProfile: s.userProfile,
    userProfileFieldUpdatedAt: s.stamps,
    accessibility: { reduceMotion: true },
  };
  STORE.clear();
  if (s.wellbeing !== undefined) STORE.set(WELLBEING_KEY, s.wellbeing);
  db.getMorningWeights.mockImplementation(async () => s.morning.map((r) => ({ ...r })));
  db.getBodyMetricLog.mockImplementation(async (uid, limit, opts = {}) => s.logs
    .filter((r) => (opts.sinceMs == null || r.loggedAt >= opts.sinceMs)
      && (opts.untilMs == null || r.loggedAt < opts.untilMs))
    .slice(0, limit));
  db.getOpenEdPatternFlag.mockImplementation(() => s.flagRead());
  db.getNutritionTargets.mockResolvedValue(null);
  db.getLatestCoachOutput.mockResolvedValue(s.coach);
  db.getWorkoutSetsSince.mockResolvedValue(s.sets);
  // D218: the screen reads the shared exercise lookup; built here from the
  // fixture's rows with the real builder.
  db.getExerciseLookup.mockImplementation(async () => buildExerciseLookup(s.exercises));
  db.getUserBodyProfile.mockResolvedValue(null);
  db.getLatestBodyComposition.mockResolvedValue(null);
  db.logBodyMetric.mockResolvedValue('new-id');
  db.updateBodyMetric.mockResolvedValue(true);
  db.deleteBodyMetric.mockResolvedValue(true);
  db.updateMorningWeightById.mockResolvedValue(true);
  db.deleteMorningWeightById.mockResolvedValue(true);
  db.logMorningWeight.mockResolvedValue('m-new');
  getRecentIntakeSummary.mockResolvedValue(s.intake);
  resolveEffectiveMaintenanceForUser.mockImplementation(async (uid, inputs, opts) => s.authority(opts?.weights ?? []));
  return s;
}

async function settle() {
  const epoch = owned.epoch();
  for (let i = 0; i < 6; i += 1) {
    // eslint-disable-next-line no-await-in-loop
    await act(async () => { await new Promise((resolve) => setImmediate(resolve)); });
    owned.guard(epoch);
  }
}

async function mount(over = {}) {
  const epoch = owned.epoch();
  const scenario = setup(over);
  let tree;
  await act(async () => { tree = create(<BodyMetricsScreen />); });
  await owned.track(tree, epoch);
  await settle();
  return { tree, scenario };
}

// The copy uses a non-breaking space between a number and its unit; compare as plain spaces.
const plain = (s) => String(s).replace(/[\u00a0\u202f]/g, ' ');
function texts(tree) {
  return tree.root.findAllByType(Text).map((n) => plain([].concat(n.props.children).join('')));
}
/** The copy a person reads: everything except the (i) help text behind the info buttons. */
const visible = (tree) => texts(tree).filter((t) => !t.startsWith('(i) '));
// LOC-1349: the "+ Log weight" and "+ Add measurements" actions are Pressables (TodayTextAction, LOC-1116), the rest are
// the mocked TouchableOpacity; both are a button to press.
const PRESS_TYPES = ['TouchableOpacity', 'Pressable'];
const controls = (tree, label) => tree.root.findAll(
  (n) => (PRESS_TYPES.includes(n.type) || n.type === 'TextInput') && n.props.accessibilityLabel === label,
);
async function press(tree, label, index = 0) {
  const epoch = owned.epoch();
  if (!owned.owns(tree)) throw new owned.StaleTestBody();
  const nodes = controls(tree, label).filter((n) => PRESS_TYPES.includes(n.type));
  if (!nodes.length) throw new Error(`no control labelled "${label}"`);
  await act(async () => { nodes[index].props.onPress(); });
  owned.guard(epoch);
  await settle();
}
const hasLabel = (tree, label) => controls(tree, label).length > 0;

beforeEach(() => {
  mockRedesign = true;
  // Only Date is faked: promises, setImmediate and every timer stay real.
  jest.useFakeTimers({
    now: NOW,
    doNotFake: [
      'hrtime', 'nextTick', 'performance', 'queueMicrotask', 'requestAnimationFrame',
      'cancelAnimationFrame', 'requestIdleCallback', 'cancelIdleCallback', 'setImmediate',
      'clearImmediate', 'setInterval', 'clearInterval', 'setTimeout', 'clearTimeout',
    ],
  });
  jest.clearAllMocks();
  mockCaptured.chart = null;
  mockCaptured.legend = null;
  mockCaptured.picker = null;
});

afterEach(async () => {
  await owned.end();
  // Put the AsyncStorage double back to its in-memory behaviour (a test may have broken one read).
  AsyncStorage.getItem.mockImplementation((k) => Promise.resolve(STORE.get(k) ?? null));
  jest.useRealTimers();
});


const raw = (tree) => tree.root.findAllByType(Text).map((n) => [].concat(n.props.children).join(''));
const NBSP_UNIT = /\d kg/;

describe('calm mode with the redesign on: the gentle pause is drawn (review item 6)', () => {
  test('the pause shows first, with the helpline and the calm text as the code has it, and nothing of the body data behind it', async () => {
    const { tree } = await mount({ wellbeing: 'calm' });
    const all = visible(tree);
    expect(all).toContain('A gentle pause');
    expect(all).toContain(WELLBEING_HELPLINE);
    expect(all.join(' ')).toContain('You asked for a calmer experience.');
    expect(all).toContain('Continue');
    expect(all).not.toContain('This week');
    expect(all.join(' | ')).not.toMatch(/trend weight|kcal|Week of|82\.4/);
  });

  test('Continue opens the screen with the calm line in the verdict slot; a second open in the session does not ask again', async () => {
    const { tree } = await mount({ wellbeing: 'calm' });
    await press(tree, 'Continue');
    expect(visible(tree)).toContain(BODY_METRICS_CALM_LINE);
    await act(async () => { tree.unmount(); });
    const second = await mount({ wellbeing: 'calm' });
    expect(visible(second.tree)).not.toContain('A gentle pause');
    expect(visible(second.tree)).toContain(BODY_METRICS_CALM_LINE);
  });

  test('an open flag alone has no pause, and says the flag line', async () => {
    const { tree } = await mount({ flagRead: () => Promise.resolve({ id: 'f1' }) });
    const all = visible(tree);
    expect(all).not.toContain('A gentle pause');
    expect(all).toContain(BODY_METRICS_FLAG_LINE);
  });
});

describe('History with the redesign on (review items 19, 20 and 60)', () => {
  test.each([
    ['normal', {}],
    ['calm', { wellbeing: 'calm' }],
    ['flag', { flagRead: () => Promise.resolve({ id: 'f1' }) }],
  ])('%s: week groups of weigh-ins only, and no "Not logged" row', async (name, over) => {
    const { tree } = await mount(over);
    // The pause is asked once an app session (a module flag), so an earlier test may have answered it.
    if (over.wellbeing === 'calm' && hasLabel(tree, 'Continue')) await press(tree, 'Continue');
    const all = visible(tree);
    expect(all).toContain('History');
    expect(all.filter((t) => /Not logged/i.test(t))).toEqual([]);
    expect(all.filter((t) => /^Wed 16 Sep · /.test(t)).length).toBeGreaterThan(0);
    // The remaining checks read the one normal-state mount (one mount, not three: less work under load).
    if (name !== 'normal') return;
    // Item 60: a row keeps its figure with its unit (a no-break space), so it never wraps to "82.4" over "kg".
    const rows = raw(tree).filter((t) => /^(Wed 16 Sep|Thu 17 Sep) · /.test(t));
    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) expect(row).toMatch(NBSP_UNIT);
    // Item 20: the chart is the live one, labelled with its date span and drawn with a y scale.
    expect(mockCaptured.chart).toBeTruthy();
    expect(mockCaptured.chart.accessibilityLabel).toMatch(/\d+ \w+ to \d+ \w+/);
    expect(mockCaptured.chart.yAxisWidth).toBeGreaterThan(0);
    expect(all).toContain('Trend, last 3 months');
  });

  test('with the redesign off the row text is untouched (a plain space)', async () => {
    mockRedesign = false;
    const { tree } = await mount();
    const rows = raw(tree).filter((t) => /^(Wed 16 Sep|Thu 17 Sep) · /.test(t));
    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) expect(row).not.toMatch(NBSP_UNIT);
  });
});

describe('the two add actions at the largest text size (no clipping at 2.0x)', () => {
  // LOC-867 (piece 10): "Log weight" sits under the chart and "Add measurements" under the Measurements rows, each a
  // tertiary text action of the approved frame. They never share a row, so neither can be cut at half the width.
  const { Dimensions, StyleSheet } = require('react-native');
  const rowHoldingBoth = (tree) => tree.root.findAll((n) => n.type === 'View'
    && StyleSheet.flatten(n.props.style)?.flexDirection === 'row'
    && n.findAll((c) => PRESS_TYPES.includes(c.type) && c.props.accessibilityLabel === 'Log weight').length === 1
    && n.findAll((c) => PRESS_TYPES.includes(c.type) && c.props.accessibilityLabel === 'Add measurements').length === 1);
  async function mountAt(fontScale) {
    const orig = Dimensions.get;
    Dimensions.get = (k) => ({ ...orig(k), width: 360, fontScale });
    try { return await mount(); } finally { Dimensions.get = orig; }
  }

  test.each([[2], [1]])('at %sx both are on the screen and never in one row', async (scale) => {
    const { tree } = await mountAt(scale);
    expect(tree.root.findAll((n) => PRESS_TYPES.includes(n.type) && n.props.accessibilityLabel === 'Log weight')).toHaveLength(1);
    expect(tree.root.findAll((n) => PRESS_TYPES.includes(n.type) && n.props.accessibilityLabel === 'Add measurements')).toHaveLength(1);
    expect(rowHoldingBoth(tree)).toHaveLength(0);
  });

  test('with the redesign off they are still two separate actions', async () => {
    mockRedesign = false;
    const { tree } = await mountAt(2);
    expect(rowHoldingBoth(tree)).toHaveLength(0);
  });
});

// "Hide numbers" (D321 item 6): the figures go, what the person logs with stays.
test('Hide numbers: no weight, trend, chart or measurement figure, and a weigh-in can still be logged', async () => {
  const { expectNumbersHidden } = require('../../__tests__/helpers/hiddenNumbers');
  const tree = await expectNumbersHidden({
    mount: async (hidden) => (await mount({ userProfile: { weightKg: 82, hideNumbers: hidden } })).tree,
    also: [/\b8[68]\b[^\n]{0,3}cm/, /\b1[89]\s?%/],
    keeps: ['Your numbers are hidden.', 'Log weight', 'Weigh-in'],
  });
  await press(tree, 'Log weight');
  expect(tree.root.findAll((n) => typeof n.props?.onChangeText === 'function').length).toBeGreaterThan(0);
});
