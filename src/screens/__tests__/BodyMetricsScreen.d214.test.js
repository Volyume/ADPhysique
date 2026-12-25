/**
 * BodyMetricsScreen.d214.test.js
 *
 * D214 addendum 4 (Body metrics and the weight trend, lane 7; spec
 * docs/audit/progress-recovery-consistency-audit-2026-10-01/
 * 04-BODY-METRICS-AUDIT-AND-SPEC.md sections 3 and 4; findings BM-1 to BM-51
 * in 05-R3-BODY-METRICS-READ.md). The source guards beside this file pin what
 * the screen's SOURCE says. This suite MOUNTS the screen and pins what a
 * person sees and what the screen writes. Only the store, navigation, the
 * database, telemetry and the native glue are mocked; the policy module, the
 * shared derivations and every sentence helper are the REAL ones, so a
 * regression anywhere in the chain fails here:
 *   1. ED-C: nothing renders below the header until BOTH safety reads have
 *      returned; a failed flag read is an open flag and a failed wellbeing
 *      read is calm mode (fail CLOSED, never open);
 *   2. an open flag, and calm mode after "Continue", withhold every direction
 *      word, rate, weekly comparison, swing line, takeaway, maintenance figure,
 *      intake line, recomposition card and measurement change line (ED-A,
 *      ED-B, ED-E), while the person's own weigh-ins, measurements, history
 *      and the actions to log them stay, with the policy's line in the
 *      verdict's slot;
 *   3. the normal screen in the spec's order, each card's sentences;
 *   4. day zero: no weigh-in is made up and nothing is written on open;
 *   5. the states: a failed read says so and never blanks the rest;
 *   6. the person's units;
 *   7. logging: the date refuses the future, the plausibility prompt, the
 *      replace notice, one save per tap;
 *   8. editing a Home weigh-in saves with the validator's own key (BM-1) and
 *      a delete retracts the day's history row AND the day's trend row (BM-2).
 * The calm interstitial is asked once per app session (a module flag), so the
 * calm tests below run in a fixed order and the fail-closed wellbeing read
 * runs before any "Continue" is pressed.
 */
import { create, act } from 'react-test-renderer';
import { Text } from 'react-native';
import * as AsyncStorageModule from '@react-native-async-storage/async-storage';
import { createOwnedTrees } from './ownedTrees';

let mockStore;
let mockNavigation;
const mockCaptured = { chart: null, legend: null, picker: null };
const mockCardDraws = []; // every hairline row's label, each time it is drawn
const mockAlert = jest.fn();
const mockToastShow = jest.fn();
const mockToastHide = jest.fn();

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(), notificationAsync: jest.fn(), selectionAsync: jest.fn(),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
}));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: ({ children }) => children, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@expo/vector-icons/Ionicons', () => () => null);
jest.mock('zustand/react/shallow', () => ({ useShallow: (fn) => fn }));
jest.mock('../../store/useAppStore', () => ({
  __esModule: true,
  default: Object.assign(jest.fn((selector) => selector(mockStore)), { getState: () => mockStore }),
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
// A display figure draws its figure and unit as two pieces (DisplayFigure's own suite pins that); here it reads as one
// string, so the copy the person reads is compared whole ("82.4 kg").
jest.mock('../../components/DisplayFigure', () => {
  const { Text: RNText } = require('react-native');
  return ({ children }) => <RNText>{String(children)}</RNText>;
});
// A hairline row's tap is a plain button here, as the Button and NavRow doubles above are.
jest.mock('../../components/PressableCard', () => {
  const { TouchableOpacity } = require('react-native');
  return ({ children, onPress, accessibilityLabel, style }) => {
    mockCardDraws.push(accessibilityLabel);
    return <TouchableOpacity accessibilityLabel={accessibilityLabel} onPress={onPress} style={style}>{children}</TouchableOpacity>;
  };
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
  return ({ options, onChange, accessibilityLabel: group }) => (
    <View>
      {options.map((o) => (
        <TouchableOpacity key={o.value} accessibilityLabel={group === 'Weight trend window' ? `weight trend window: ${o.label}` : `method ${o.label}`} onPress={() => onChange(o.value)}>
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
jest.mock('../../components/Toast', () => ({ useToast: () => ({ show: (...args) => mockToastShow(...args), hide: (...args) => mockToastHide(...args) }) }));
jest.mock('../../lib/database', () => ({
  logBodyMetric: jest.fn(),
  updateBodyMetric: jest.fn(),
  deleteBodyMetric: jest.fn(),
  getBodyMetricLog: jest.fn(),
  getMorningWeights: jest.fn(),
  getOpenEdPatternFlag: jest.fn(),
  getWorkoutSetsSince: jest.fn(),
  getAllWorkouts: jest.fn(async () => []),
  getWorkoutSetsForWorkoutIds: jest.fn(async () => []),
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
jest.mock('../../lib/effectiveMaintenanceService', () => ({ ...jest.requireActual('../../lib/effectiveMaintenanceService'), resolveEffectiveMaintenanceForUser: jest.fn() }));
jest.mock('../../lib/errorLog', () => ({ logError: jest.fn(), logWarn: jest.fn(), logInfo: jest.fn() }));
jest.mock('../../lib/engineTelemetry', () => ({ track: jest.fn(() => Promise.resolve()) }));
jest.mock('../../lib/telemetry/firsts', () => ({ trackFirst: jest.fn(() => Promise.resolve()) }));

import BodyMetricsScreen from '../BodyMetricsScreen';
import * as db from '../../lib/database';
import { getRecentIntakeSummary } from '../../lib/food/db';
import { resolveEffectiveMaintenanceForUser } from '../../lib/effectiveMaintenanceService';
import { logError } from '../../lib/errorLog';
import { trackFirst } from '../../lib/telemetry/firsts';
import { navigateInStackOrCrossTab } from '../../navigation/navigateCrossTab';
import { WELLBEING_KEY, WELLBEING_HELPLINE } from '../../lib/wellbeing';
import { BODY_METRICS_CALM_LINE, BODY_METRICS_FLAG_LINE } from '../../lib/bodyMetricsPolicy';
import { DAY_ZERO_LINE } from '../../lib/bodyMetricsDisplay';
import { HIDE_NUMBERS_COPY } from '../../lib/hideNumbers';
import { buildExerciseLookup } from '../../lib/exercise/lookup';
import { FUTURE_DATE_MESSAGE, BODY_WEIGHT_RANGE_MESSAGE } from '../../lib/bodyMetricValidate';
import { localDayKey } from '../../lib/dayKey';
import { forgetJumpsSaid } from '../../lib/weightJumpFacts';
import { markEdFlagOpened, markEdFlagClosed } from '../../lib/safetyRaised';
import { resolveTheme } from '../../styles/theme';

// The in-memory store behind the repo's AsyncStorage double (root __mocks__).
const AsyncStorage = AsyncStorageModule.default;
const STORE = AsyncStorageModule.__store;
const DAY = 86400000;
// Thursday 17 September 2026, 14:30 UK time; the open week began Monday 14 September.
const NOW = new Date(2026, 8, 17, 14, 30, 0, 0).getTime();
const THEME = resolveTheme({});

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
function buildingAuthority(weights) {
  return {
    resolved: { source: 'formula_prior', status: 'formula', effectiveMaintenanceKcal: 2300 },
    memo: null,
    weights,
    intake: { daysLogged: 3, avgKcal: 1900 },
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
  db.getNutritionTargets.mockResolvedValue(s.targets ?? null);
  db.getLatestCoachOutput.mockResolvedValue(s.coach);
  db.getWorkoutSetsSince.mockResolvedValue(s.sets);
  // D218: the screen reads the shared exercise lookup; built here from the
  // fixture's rows with the real builder.
  db.getExerciseLookup.mockImplementation(async () => buildExerciseLookup(s.exercises));
  db.getUserBodyProfile.mockResolvedValue(s.profile ?? null);
  db.getAllWorkouts.mockResolvedValue([]);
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
const info = (tree) => texts(tree).filter((t) => t.startsWith('(i) '));
// Flag on (review item 60): a History row's control label carries U+00A0 between
// a figure and its unit; the lookup compares with plain spaces, the control found
// and pressed is the same tappable button with its Edit label.
// LOC-1349: the "+ Log weight" and "+ Add measurements" actions are Pressables (TodayTextAction, LOC-1116), the rest are
// the mocked TouchableOpacity; both are a button to press.
const PRESS_TYPES = ['TouchableOpacity', 'Pressable'];
const controls = (tree, label) => tree.root.findAll(
  (n) => (PRESS_TYPES.includes(n.type) || n.type === 'TextInput')
    && typeof n.props.accessibilityLabel === 'string' && plain(n.props.accessibilityLabel) === plain(label),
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
async function typeInto(tree, label, value) {
  const epoch = owned.epoch();
  if (!owned.owns(tree)) throw new owned.StaleTestBody();
  const nodes = controls(tree, label).filter((n) => n.type === 'TextInput');
  if (!nodes.length) throw new Error(`no field labelled "${label}"`);
  await act(async () => { nodes[0].props.onChangeText(value); });
  owned.guard(epoch);
}
const hasLabel = (tree, label) => controls(tree, label).length > 0;

beforeEach(() => {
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
  mockCardDraws.length = 0;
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

// What an open flag and calm mode both withhold (ED-A, ED-B, ED-E): no direction
// word, rate, weekly comparison, swing line, takeaway, maintenance, intake,
// recomposition or measurement change line.
const WITHHELD = [
  /^Down /, /^Up /, /Holding steady/, /Not enough (weigh-ins|time) yet to show which way/, /weighed \d+ of \d+ mornings?/, /· average/,
  /a week\b/, /This week's average so far/, /Day to day your weight usually moves/,
  /Everything you have logged/, /Maintenance calories/, /\bkcal\b/,
  /Over the last 7 days/, /Recomposition/, /from \d+(\.\d)?% on /, /from \d+(\.\d)? cm on /,
  /Steady means/,
];

describe('ED-C: nothing renders below the header until both safety reads have returned', () => {
  test('while the flag read is pending only the header shows; when it returns the screen appears', async () => {
    let release;
    const { tree } = await mount({ flagRead: () => new Promise((resolve) => { release = resolve; }) });
    expect(visible(tree)).toEqual(['Body metrics']);
    expect(hasLabel(tree, 'Log weight')).toBe(false);
    await act(async () => { release(null); });
    await settle();
    expect(visible(tree)).toContain('This week');
    expect(hasLabel(tree, 'Log weight')).toBe(true);
  });

  test('a failed flag read counts as an open flag: the line shows and nothing is claimed about direction', async () => {
    const { tree } = await mount({ flagRead: () => Promise.reject(new Error('sqlite closed')) });
    const all = visible(tree);
    expect(all).toContain(BODY_METRICS_FLAG_LINE);
    for (const pattern of WITHHELD) expect(all.filter((t) => pattern.test(t))).toEqual([]);
    expect(all).toContain('82.4 kg');
  });

  test('a failed wellbeing read counts as calm mode: the pause shows and nothing else', async () => {
    AsyncStorage.getItem.mockImplementation((k) => (k === WELLBEING_KEY
      ? Promise.reject(new Error('storage unavailable'))
      : Promise.resolve(STORE.get(k) ?? null)));
    const { tree } = await mount();
    // setup() wrote the wellbeing key, but the read of it fails, so the screen fails closed
    expect(visible(tree)).toContain('A gentle pause');
    expect(visible(tree)).not.toContain('This week');
    expect(hasLabel(tree, 'Log weight')).toBe(false);
  });
});

describe('calm mode (the pause is asked once an app session; these run in order)', () => {
  test('the pause shows first, with the helpline, and nothing of the body data behind it', async () => {
    const { tree } = await mount({ wellbeing: 'calm' });
    const all = visible(tree);
    expect(all).toContain('A gentle pause');
    expect(all).toContain(WELLBEING_HELPLINE);
    expect(all).not.toContain('This week');
    expect(all).not.toContain('82.4 kg');
    expect(all.join(' | ')).not.toMatch(/trend weight|kcal|Week of/i);
  });

  test('after Continue the calm line stands in the verdict slot, the own data stays, the rest is withheld', async () => {
    const { tree } = await mount({ wellbeing: 'calm' });
    await press(tree, 'Continue');
    const all = visible(tree);
    expect(all).toContain(BODY_METRICS_CALM_LINE);
    // the person's own data stays (Q2): the trend weight, the actions, the chart, the readings, the history
    expect(all).toContain('82.4 kg');
    expect(all).toContain('Trend weight');
    expect(hasLabel(tree, 'Log weight')).toBe(true);
    expect(hasLabel(tree, 'Add measurements')).toBe(true);
    expect(all).toContain('Trend, last 3 months');
    expect(all).toContain('Measurements');
    expect(all).toContain('18%');
    expect(all).toContain('History');
    // everything that reads or advises is withheld
    for (const pattern of WITHHELD) expect(all.filter((t) => pattern.test(t))).toEqual([]);
    expect(info(tree).join(' | ')).not.toMatch(/Steady means/);
    // the chart still draws the person's line and dots, with the plain count (no takeaway)
    expect(mockCaptured.chart).toBeTruthy();
    expect(mockCaptured.chart.accessibilityLabel).toBe('Trend, last 3 months. 44 weigh-ins from 4 Aug to 17 Sep.');
  });

  test('a second open in the same session does not ask again, and still withholds', async () => {
    const { tree } = await mount({ wellbeing: 'calm' });
    const all = visible(tree);
    expect(all).not.toContain('A gentle pause');
    expect(all).toContain(BODY_METRICS_CALM_LINE);
    expect(all.filter((t) => /Maintenance calories|Recomposition|kcal/.test(t))).toEqual([]);
  });
});

describe('an open ED-pattern flag', () => {
  test('keeps the person\'s own data, says one plain line in the verdict slot, and withholds the rest', async () => {
    const { tree } = await mount({ flagRead: () => Promise.resolve({ id: 'f1', pattern: 'restriction' }) });
    const all = visible(tree);
    expect(all).toContain(BODY_METRICS_FLAG_LINE);
    expect(all).not.toContain(BODY_METRICS_CALM_LINE);
    expect(all).toContain('82.4 kg');
    expect(all).toContain('Trend weight');
    expect(hasLabel(tree, 'Log weight')).toBe(true);
    expect(all).toContain('Measurements');
    expect(all).toContain('History');
    for (const pattern of WITHHELD) expect(all.filter((t) => pattern.test(t))).toEqual([]);
    expect(info(tree).join(' | ')).not.toMatch(/Steady means/);
    // the maintenance estimate is not even asked for a figure the screen would not print
    expect(all).not.toContain('estimated');
  });

  // Founder ruling 24 Dec 2026: a concerning Wellbeing check score withholds exactly what the open flag does.
  test('a concerning Wellbeing check score draws the same page as the flag; a lower score does not', async () => {
    const flagged = await mount({ flagRead: () => Promise.resolve({ id: 'f1' }) });
    const underFlag = visible(flagged.tree);
    await act(async () => { flagged.tree.unmount(); });
    const profile = DEFAULTS.userProfile;
    const scored = await mount({ userProfile: { ...profile, scoffScore: 2 } });
    const all = visible(scored.tree);
    expect(all).toEqual(underFlag.filter((t) => t !== 'Progress photos' && t !== 'Private to this device'));
    for (const pattern of WITHHELD) expect(all.filter((t) => pattern.test(t))).toEqual([]);
    await act(async () => { scored.tree.unmount(); });
    const low = await mount({ userProfile: { ...profile, scoffScore: 1 } });
    expect(visible(low.tree)).not.toContain(BODY_METRICS_FLAG_LINE);
  });

  test('the flag does not move the engine: the trend weight is the same figure as without it', async () => {
    const open = await mount({ flagRead: () => Promise.resolve({ id: 'f1' }) });
    const openHero = visible(open.tree).find((t) => /^\d+(\.\d)? kg$/.test(t));
    await act(async () => { open.tree.unmount(); });
    const closed = await mount();
    const closedHero = visible(closed.tree).find((t) => /^\d+(\.\d)? kg$/.test(t));
    expect(openHero).toBeTruthy();
    expect(openHero).toBe(closedHero);
  });
});

describe('the normal screen, in the spec\'s order', () => {
  test('the figure, the Trend, Log weight, This week, Measurements, history, calories, recomposition, then the doors', async () => {
    const { tree } = await mount();
    const all = visible(tree);
    const at1 = (needle) => {
      const i = all.findIndex((t) => (typeof needle === 'string' ? t === needle : needle.test(t)));
      expect(i).toBeGreaterThan(-1);
      return i;
    };
    const order = [
      at1('Body metrics'),
      at1('Trend weight'),
      at1('Trend, last 3 months'),
      at1('Trend · Weigh-ins'),
      at1('Log weight'),
      at1('This week'),
      // LOC-867 (F-097): the person's own readings and history come before the two estimates.
      at1('Measurements'),
      at1('Add measurements'),
      at1('History'),
      at1('Maintenance calories'),
      at1('Recomposition'),
      at1('Progress photos'),
      at1('Weight units'),
    ];
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    expect(new Set(order).size).toBe(order.length);
  });

  test('the This week card: the trend weight with its name, the denominator, the verdict, the comparison, the swing', async () => {
    const { tree } = await mount();
    const all = visible(tree);
    expect(all).toContain('Trend weight');
    // F-096: a count, never "3 of 4 mornings" (no daily target).
    expect(all).toContain('3 weigh-ins this week');
    expect(all.join(' | ')).not.toMatch(/mornings so far/);
    expect(all.some((t) => /^Holding steady over the last 2 weeks, about [\d.]+ kg a week\.$/.test(t))).toBe(true);
    // LOC-867 (F-133, F-098): the swing is its own line under the verdict, and this week against last is a stat under
    // "This week" (a signed change), not a sentence that repeats the verdict.
    expect(all.some((t) => /^Day to day your weight usually moves within [\d.]+ kg\.$/.test(t))).toBe(true);
    expect(all).toContain('Average against last week');
    expect(all.some((t) => /^(\+|\u2212)[\d.]+ kg$|^No change$/.test(t))).toBe(true);
    expect(all.join(' | ')).not.toMatch(/This week's average so far/);
    expect(all.join(' | ')).not.toMatch(/weigh-ins against/);
    // no chip, no arrow, no delta badge, no "Weekly change"
    expect(all.join(' | ')).not.toMatch(/Weekly change|Losing|Gaining|▲|▼|↑|↓/);
    expect(info(tree)).toContain('(i) A smoothed average of your recent weigh-ins, so one heavy or light morning moves the trend weight only a little. With only a few weigh-ins the trend weight stays close to your latest one.');
  });

  test('the verdict says "Down ... about ... a week" for a trend that is falling faster than the steady rule', async () => {
    const falling = [];
    for (let ago = 29; ago >= 0; ago -= 1) {
      falling.push({
        id: `f${ago}`, weightKg: Math.round((84 - (29 - ago) * 0.1) * 10) / 10, loggedAt: at(ago, 7, 0), notes: '', deletedAt: null,
      });
    }
    const { tree } = await mount({ morning: falling, logs: [] });
    const verdict = visible(tree).find((t) => /^(Down|Up|Holding steady) /.test(t));
    expect(verdict).toMatch(/^Down [\d.]+ kg over the last 2 weeks, about [\d.]+ kg a week\.$/);
  });

  test('the planned pace stands under the real one, and is withheld with the direction under a flag', async () => {
    const falling = [];
    for (let ago = 29; ago >= 0; ago -= 1) {
      falling.push({ id: `f${ago}`, weightKg: Math.round((84 - (29 - ago) * 0.1) * 10) / 10, loggedAt: at(ago, 7, 0), notes: '', deletedAt: null });
    }
    const targets = { targetKcal: 2200, targetRateKgPerWeek: -0.32 };
    const { tree } = await mount({ morning: falling, logs: [], targets });
    expect(visible(tree)).toContain('Your plan aims for about 0.32 kg a week down.');
    await act(async () => { tree.unmount(); });
    const flagged = await mount({ morning: falling, logs: [], targets, flagRead: () => Promise.resolve({ id: 'f1' }) });
    expect(visible(flagged.tree).filter((t) => /Your plan aims/.test(t))).toEqual([]);
  });

  test('the plan verdict is the first line, and is silent wherever a verdict is withheld', async () => {
    const falling = [];
    for (let ago = 29; ago >= 0; ago -= 1) {
      falling.push({ id: `f${ago}`, weightKg: Math.round((84 - (29 - ago) * 0.05) * 100) / 100, loggedAt: at(ago, 7, 0), notes: '', deletedAt: null });
    }
    const over = { morning: falling, logs: [], targets: { targetKcal: 2200, targetRateKgPerWeek: -0.32 } };
    const said = (tree) => visible(tree).filter((t) => /^(Moving (at the planned rate|faster than planned|slower than planned)|Holding steady, as planned|Drifting (up|down))\.$/.test(t));
    const open = await mount(over);
    expect(said(open.tree)).toEqual(['Moving at the planned rate.']);
    expect(visible(open.tree).indexOf('Moving at the planned rate.')).toBeLessThan(visible(open.tree).indexOf('Trend weight'));
    await act(async () => { open.tree.unmount(); });
    // Each state still draws its page (the line named), and says no verdict.
    for (const [state, drawn] of [
      [{ flagRead: () => Promise.resolve({ id: 'f1' }) }, BODY_METRICS_FLAG_LINE],
      [{ flagRead: () => Promise.reject(new Error('read')) }, BODY_METRICS_FLAG_LINE],
      [{ wellbeing: 'calm' }, BODY_METRICS_CALM_LINE],
      [{ wellbeingFails: true }, BODY_METRICS_CALM_LINE],
      [{ userProfile: { weightKg: 82, scoffScore: 2 } }, BODY_METRICS_FLAG_LINE],
      [{ userProfile: { weightKg: 82, pregnancyAnswer: 'pregnant' } }, BODY_METRICS_FLAG_LINE],
      [{ userProfile: { weightKg: 82, hideNumbers: true } }, HIDE_NUMBERS_COPY.line],
      [{ userProfile: { weightKg: 82, age: 17 } }, /^Down [\d.]+ kg /],
      [{ userProfile: { weightKg: 82, heightCm: 215 } }, /^Down [\d.]+ kg /],
    ]) {
      const read = AsyncStorage.getItem;
      if (state.wellbeingFails) {
        AsyncStorage.getItem = jest.fn((key) => (key === WELLBEING_KEY ? Promise.reject(new Error('read')) : read(key)));
      }
      try {
        // eslint-disable-next-line no-await-in-loop
        const { tree } = await mount({ ...over, ...state });
        // Calm mode opens on its own pause screen; the page is behind "Continue".
        // eslint-disable-next-line no-await-in-loop
        if (visible(tree).includes('Continue')) await press(tree, 'continue');
        const lines = visible(tree);
        expect(lines.some((t) => (typeof drawn === 'string' ? t === drawn : drawn.test(t)))).toBe(true);
        expect(said(tree)).toEqual([]);
        // eslint-disable-next-line no-await-in-loop
        await act(async () => { tree.unmount(); });
      } finally { AsyncStorage.getItem = read; }
    }
  });

  test('a coach verdict stays the only verdict, and too little to read is the first line', async () => {
    const few = steadyMorning({ days: 3, skip: [] });
    const { tree } = await mount({ morning: few, logs: [], targets: { targetKcal: 2200, targetRateKgPerWeek: -0.32 } });
    const lines = visible(tree);
    const needed = lines.filter((t) => /to show which way your weight is going/.test(t));
    expect(needed).toHaveLength(1);
    expect(lines.indexOf(needed[0])).toBeLessThan(lines.indexOf('Latest weigh-in') < 0 ? lines.indexOf('Trend weight') : lines.indexOf('Latest weigh-in'));
    await act(async () => { tree.unmount(); });
    const coach = { weekStart: at(3), weight: { onTarget: false, shortfall: -1, goalPhase: 'mild_cut' } };
    const coached = await mount({ coach, targets: { targetKcal: 2200, targetRateKgPerWeek: -0.32 } });
    const all = visible(coached.tree);
    expect(all.filter((t) => /than planned|planned rate|as planned|^Drifting/.test(t))).toEqual(['Moving slower than planned.']);
    expect(all.indexOf('Moving slower than planned.')).toBeGreaterThan(all.indexOf('Trend weight'));
  });

  test('the Trend card: words for the windows, one line over faint dots, a legend that names both, 160 dp', async () => {
    const { tree } = await mount();
    const all = visible(tree);
    for (const label of ['1 month', '3 months', '6 months', '1 year']) expect(all).toContain(label);
    expect(all.join(' | ')).not.toMatch(/\b1M\b|\b3M\b|\b6M\b/);
    const chart = mockCaptured.chart;
    expect(chart.color).toBe(THEME.colors.textPrimary);
    expect(chart.color2).toBe(THEME.colors.textMuted);
    expect(chart.dots2).toBe(true);
    expect(chart.height).toBe(160);
    expect(chart.showViewData).toBe(false);
    expect(chart.data2).toHaveLength(chart.data.length);
    expect(mockCaptured.legend.items.map((i) => i.label)).toEqual(['Trend', 'Weigh-ins']);
    expect(mockCaptured.legend.items[0].swatch.fill).toBe(THEME.colors.textPrimary);
    expect(mockCaptured.legend.items[1].swatch.fill).toBe(THEME.colors.textMuted);
    // the y-axis is fitted (rules on round numbers inside the data's own range), not a fixed pad
    expect(chart.yTicks.length).toBeGreaterThanOrEqual(2);
    expect(chart.min).toBeLessThan(Math.min(...chart.data2.map((d) => d.value)));
    expect(chart.max).toBeGreaterThan(Math.max(...chart.data2.map((d) => d.value)));
    // ONE spoken summary: the card title and the takeaway, and the takeaway is also printed
    const takeaway = all.find((t) => t.startsWith('Everything you have logged, 4 Aug to 17 Sep'));
    expect(takeaway).toBeTruthy();
    expect(chart.accessibilityLabel).toBe(`Trend, last 3 months. ${takeaway}`);
  });

  test('choosing a window keeps it and redraws the chart for that window', async () => {
    const { tree } = await mount({ morning: steadyMorning({ days: 120 }) });
    expect(visible(tree)).toContain('Trend, last 3 months');
    await press(tree, 'weight trend window: 1 month');
    expect(visible(tree)).toContain('Trend, last month');
    expect(STORE.get('@volyume_chart_window_weight')).toBe('1M');
    expect(mockCaptured.chart.data.length).toBeLessThanOrEqual(31);
  });

  test('Maintenance calories: the figure and where it comes from, and the intake line', async () => {
    const { tree } = await mount();
    const all = visible(tree);
        expect(all).toContain('2,450 kcal a day');
    expect(all).toContain('estimated');
    expect(all).toContain('About 2,450 kcal a day, estimated from 23 weigh-ins and food logged on 6 of the last 7 days.');
    // Re-pinned 2026-12-20 (design round 4, X-030): the intake line rides behind the one quiet "Show more".
    await press(tree, 'Show more');
    expect(visible(tree)).toContain('Over the last 7 days you logged food on 6 days, averaging 2,100 kcal.');
    // a display surface never persists the resolver's revalidation marker (BM-14)
    expect(resolveEffectiveMaintenanceForUser).toHaveBeenCalledWith(
      'u1', expect.any(Object), expect.objectContaining({ persistRevalidationMarker: false }),
    );
  });

  test('when the contract has not been met the card counts what is missing and shows no figure', async () => {
    const { tree } = await mount({ authority: buildingAuthority, intake: { daysLogged: 3, avgKcal: 1900 }, morning: steadyMorning({ days: 12, skip: [] }) });
    expect(visible(tree)).toContain('Maintenance calories');
    // Re-pinned 2026-12-20 (design round 4, X-030): the note shows three lines; the whole sentence is the spoken label and opens with "Show more".
    await press(tree, 'Show more');
    expect(visible(tree)).toContain('Not ready yet. Working out your maintenance calories needs 14 weigh-ins and food logged on 5 of the last 7 days. So far you have 12 weigh-ins and 3 days of logged food.');
    const all = visible(tree);
    expect(all).not.toContain('estimated');
    expect(all.filter((t) => /kcal a day/.test(t))).toEqual([]);
  });

  test('Measurements: the latest from any entry with its date, the change with both dates', async () => {
    const { tree } = await mount();
    const all = visible(tree);
    expect(all).toContain('Measurements');
    expect(all).toContain('18%');
    expect(all).toContain('7 Sep · caliper');
    expect(all).toContain('Down from 19% on 28 Aug.');
    expect(all).toContain('86 cm');
    expect(all).toContain('Down 2 cm from 88 cm on 28 Aug.');
  });

  test('Recomposition: one steady definition, the body-fat move and the waist with its date', async () => {
    const { tree } = await mount();
    const all = visible(tree);
    const at1 = all.indexOf('Recomposition');
    expect(at1).toBeGreaterThan(-1);
    const card = all.slice(at1 + 1, all.indexOf('Progress photos')).join(' | ');
    expect(card).toMatch(/down from 19% to 18%/);
    expect(card).toMatch(/Waist/);
    expect(card).toMatch(/Aug/);
    // no strength line and no share row without a lift that moved (a card never carries a body figure)
    expect(card).not.toMatch(/Bench Press/);
    expect(all).not.toContain('Create share image');
  });

  test('a strength gain adds the lift, in one unit on the card and both on the share card, and the share row opens the card', async () => {
    const dayKeyAgo = (n) => localDayKey(NOW - n * DAY);
    // D218: a real exercise id is a string (uid()), which the shared lookup reads.
    const liftSet = (dateKey, weight) => ({
      exerciseId: 'bench', workoutId: `w-${dateKey}`, createdAt: new Date(`${dateKey}T10:00:00`).getTime(),
      weight, actualReps: 5, setType: 'working',
    });
    const sets = [
      liftSet(dayKeyAgo(40), 60), liftSet(dayKeyAgo(40), 60), liftSet(dayKeyAgo(3), 70), liftSet(dayKeyAgo(3), 70),
    ];
    const { tree } = await mount({ sets, exercises: [{ id: 'bench', name: 'Bench Press' }] });
    const all = visible(tree);
    const card = all.slice(all.indexOf('Recomposition') + 1, all.indexOf('Progress photos')).join(' | ');
    expect(card).toMatch(/Estimated one-rep max/);
    expect(card).toMatch(/Bench Press/);
    // F-098: one unit per amount on the screen (the share card keeps both).
    expect(card).toMatch(/kg/);
    expect(card).not.toMatch(/lbs/);
    expect(all).toContain('Create share image');
    await press(tree, 'Create share image');
    expect(mockNavigation.navigate).toHaveBeenCalledWith('ShareCard', {
      milestoneData: expect.objectContaining({ eyebrow: 'Recomposition', stats: [] }),
    });
  });

  test('History: Monday weeks with a count and an average, a tappable row each, no icon pair', async () => {
    const { tree } = await mount();
    const all = visible(tree);
    const open = all.find((t) => t.startsWith('Week of 14 Sep'));
    expect(open).toMatch(/^Week of 14 Sep · average so far [\d.]+ kg · 3 weigh-ins$/);
    expect(all.some((t) => /^Week of 7 Sep · average [\d.]+ kg · 7 weigh-ins$/.test(t))).toBe(true);
    expect(all).toContain('Thu 17 Sep · 82.4 kg');
    expect(hasLabel(tree, 'Edit weigh-in. Thu 17 Sep, 82.4 kg')).toBe(true);
    // forty-five days sit inside the eight weeks shown: nothing earlier to page to
    expect(hasLabel(tree, 'Show earlier weeks')).toBe(false);
  });

  test('"Show earlier weeks" appears when there is more, and pages the History', async () => {
    const { tree } = await mount({ morning: steadyMorning({ days: 100 }) });
    expect(hasLabel(tree, 'Show earlier weeks')).toBe(true);
    const before = visible(tree).filter((t) => t.startsWith('Week of ')).length;
    await press(tree, 'Show earlier weeks');
    const after = visible(tree).filter((t) => t.startsWith('Week of ')).length;
    expect(after).toBeGreaterThan(before);
  });

  test('the doors: photos, and the weight units row, which opens Settings in the Profile tab', async () => {
    const { tree } = await mount();
    expect(visible(tree)).toContain('Private to this device');
    expect(visible(tree)).toContain('Shown in kilograms');
    await press(tree, 'Progress photos');
    expect(mockNavigation.navigate).toHaveBeenCalledWith('ProgressPhotos');
    await press(tree, 'Weight units');
    expect(navigateInStackOrCrossTab).toHaveBeenCalledWith(mockNavigation, 'ProfileTab', 'SettingsUnits');
  });
});

describe('day zero: no weigh-in is made up, and nothing is written on open', () => {
  test('the setup weight is shown as what it is, with its date, and the trend says when it starts', async () => {
    const { tree } = await mount({
      morning: [],
      logs: [],
      userProfile: { weightKg: 82 },
      stamps: { weightKg: new Date(2026, 7, 3, 9, 0).getTime() },
    });
    const all = visible(tree);
    expect(all).toContain('Starting weight from setup: 82 kg, 3 Aug');
    expect(all).toContain('Your trend starts with your first morning weigh-in.');
    expect(DAY_ZERO_LINE).toBe('Your trend starts with your first morning weigh-in.');
    expect(all).not.toContain('Trend weight');
    expect(all.join(' | ')).not.toMatch(/weighed \d+ of \d+ mornings/);
    // the Trend card names no window over an empty series ("last year" over nothing)
    expect(all).toContain('Trend');
    expect(all).toContain('The chart starts once you have two weigh-ins.');
    expect(all.join(' | ')).not.toMatch(/Trend, last/);
    expect(hasLabel(tree, 'Log weight')).toBe(true);
    // nothing is written: no seed row, no entry, no telemetry of a weigh-in
    expect(db.logMorningWeight).not.toHaveBeenCalled();
    expect(db.logBodyMetric).not.toHaveBeenCalled();
    expect(db.updateBodyMetric).not.toHaveBeenCalled();
    expect(db.updateMorningWeightById).not.toHaveBeenCalled();
    expect(trackFirst).not.toHaveBeenCalled();
  });

  test('a person whose only weight is the setup row has the same day zero, from that row\'s own date', async () => {
    const seed = [{ id: 'seed', weightKg: 82, loggedAt: at(10, 9, 0), notes: 'enrolment', deletedAt: null }];
    const { tree } = await mount({ morning: seed, logs: [] });
    const all = visible(tree);
    expect(all).toContain('Starting weight from setup: 82 kg, 7 Sep');
    expect(all).toContain('Your trend starts with your first morning weigh-in.');
    expect(all).not.toContain('Trend weight');
    // its row keeps its real date and shows its note
    expect(all).toContain('Mon 7 Sep · 82 kg');
    expect(all).toContain('Starting weight from setup');
  });
});

describe('states: a failed read says so, and the rest of the screen stays', () => {
  test('a failed weigh-in read says so once, logs the error, and keeps the actions', async () => {
    setup();
    db.getBodyMetricLog.mockRejectedValue(new Error('disk I/O error'));
    let tree;
    await act(async () => { tree = create(<BodyMetricsScreen />); });
    await settle();
    await owned.track(tree);
    const all = visible(tree);
    expect(all).toContain('Could not load your weigh-ins');
    // D255: one notice, not one per section.
    expect(all).not.toContain('Could not load your history just now.');
    expect(all).not.toContain('Could not load your trend just now.');
    expect(logError).toHaveBeenCalledWith('BodyMetricsScreen.loadEntries', expect.any(Error), expect.any(Object));
    expect(hasLabel(tree, 'Log weight')).toBe(true);
    expect(hasLabel(tree, 'Try loading your weigh-ins again')).toBe(true);
  });

  test('before the weigh-ins have loaded each card is a skeleton, never an empty frame', async () => {
    setup();
    let release;
    db.getMorningWeights.mockImplementation(() => new Promise((resolve) => { release = resolve; }));
    let tree;
    await act(async () => { tree = create(<BodyMetricsScreen />); });
    await settle();
    await owned.track(tree);
    expect(visible(tree).filter((t) => t === 'SKELETON').length).toBeGreaterThanOrEqual(2);
    await act(async () => { release([]); });
    await settle();
    expect(visible(tree)).not.toContain('SKELETON');
  });

  test('a failed maintenance read says so in its own card and leaves the weigh-ins alone', async () => {
    setup();
    resolveEffectiveMaintenanceForUser.mockRejectedValue(new Error('resolver down'));
    let tree;
    await act(async () => { tree = create(<BodyMetricsScreen />); });
    await settle();
    await owned.track(tree);
    const all = visible(tree);
    expect(all).toContain("Could not load your maintenance estimate just now.");
    expect(all).toContain('82.4 kg');
    expect(all).toContain('History');
    expect(logError).toHaveBeenCalledWith('BodyMetricsScreen.loadMaintenance', expect.any(Error), expect.any(Object));
  });
});

describe('the person\'s units', () => {
  test('stones and pounds everywhere, the chart axis included, rates in pounds', async () => {
    const { tree } = await mount({ bwu: 'st' });
    const all = visible(tree);
    expect(all.filter((t) => /\bkg\b/.test(t))).toEqual([]);
    expect(all.some((t) => /^Holding steady over the last 2 weeks, about [\d.]+ lb a week\.$/.test(t))).toBe(true);
    expect(all.some((t) => /^\d+ st( \d+(\.\d)? lb)?$/.test(t))).toBe(true);
    const chart = mockCaptured.chart;
    expect(chart.yAxisSuffix).toBe(' lb');
    for (const tick of chart.yTicks) expect(chart.formatAxisLabel(tick)).toMatch(/^\d+ st \d+(\.\d)?$/);
    expect(chart.formatTooltip(0).title).toMatch(/^\d+ st( \d+(\.\d)? lb)?$/);
    expect(chart.formatTooltip(0).sub).toMatch(/trend \d+ st/);
  });

  test('pounds: the chart reads in pounds and says nothing about kilograms', async () => {
    const { tree } = await mount({ bwu: 'lbs' });
    const all = visible(tree);
    expect(all.filter((t) => /\bkg\b/.test(t))).toEqual([]);
    expect(all.some((t) => /^\d+(\.\d)? lb$/.test(t))).toBe(true);
    expect(mockCaptured.chart.yAxisSuffix).toBe(' lb');
  });
});

describe('logging a weigh-in', () => {
  test('the form keeps its units as labels, says what a same-day entry replaces, and saves once', async () => {
    const { tree } = await mount();
    await press(tree, 'Log weight');
    expect(visible(tree)).toContain('Weight');
    expect(visible(tree)).toContain('kg');
    await typeInto(tree, 'Weight in kilograms', '82.0');
    expect(visible(tree)).toContain("This replaces today's 7:02 weigh-in of 82.4 kg.");
    await press(tree, 'Save entry');
    expect(db.logBodyMetric).toHaveBeenCalledTimes(1);
    expect(db.logBodyMetric).toHaveBeenCalledWith('u1', expect.objectContaining({ weightKg: 82 }));
    expect(trackFirst).toHaveBeenCalledWith('u1', 'first_weigh_in');
    expect(mockAlert).not.toHaveBeenCalled();
    // the form closes and the screen reads again
    expect(hasLabel(tree, 'Log weight')).toBe(true);
  });

  test('a typed weight far from the last one is asked about first, and nothing is saved until the person agrees', async () => {
    const { tree } = await mount();
    await press(tree, 'Log weight');
    await typeInto(tree, 'Weight in kilograms', '28.4');
    await press(tree, 'Save entry');
    expect(mockAlert).toHaveBeenCalledTimes(1);
    const [title, message, buttons] = mockAlert.mock.calls[0];
    expect(title).toBe('Check this weigh-in');
    expect(message).toBe('That is 54 kg below your last weigh-in of 82.4 kg. Save it anyway?');
    expect(buttons.map((b) => b.text)).toEqual(['Change it', 'Save anyway']);
    expect(db.logBodyMetric).not.toHaveBeenCalled();
    await act(async () => { buttons[1].onPress(); });
    await settle();
    expect(db.logBodyMetric).toHaveBeenCalledTimes(1);
    expect(db.logBodyMetric).toHaveBeenCalledWith('u1', expect.objectContaining({ weightKg: 28.4 }));
  });

  test('"Change it" saves nothing and leaves the form as typed', async () => {
    const { tree } = await mount();
    await press(tree, 'Log weight');
    await typeInto(tree, 'Weight in kilograms', '28.4');
    await press(tree, 'Save entry');
    const [, , buttons] = mockAlert.mock.calls[0];
    expect(buttons[0].onPress).toBeUndefined();
    expect(db.logBodyMetric).not.toHaveBeenCalled();
    expect(controls(tree, 'Weight in kilograms')[0].props.value).toBe('28.4');
  });

  test('a date after today is refused with a calm line and nothing is saved', async () => {
    const { tree } = await mount();
    await press(tree, 'Log weight');
    await typeInto(tree, 'Weight in kilograms', '82.0');
    await act(async () => { mockCaptured.picker.onChange(NOW + 3 * DAY); });
    await press(tree, 'Save entry');
    // D255 lane A: the refusal is marked on the form, not raised as a toast.
    expect(visible(tree)).toContain(FUTURE_DATE_MESSAGE);
    expect(mockToastShow).not.toHaveBeenCalledWith(FUTURE_DATE_MESSAGE, { variant: 'warning' });
    expect(db.logBodyMetric).not.toHaveBeenCalled();
  });

  test('a failed save says so calmly and does not claim it saved', async () => {
    const { tree } = await mount();
    db.logBodyMetric.mockRejectedValue(new Error('disk full'));
    await press(tree, 'Log weight');
    await typeInto(tree, 'Weight in kilograms', '82.0');
    await press(tree, 'Save entry');
    expect(mockToastShow).toHaveBeenCalledWith('Could not save. Try again.', { variant: 'error' });
    expect(logError).toHaveBeenCalledWith('BodyMetricsScreen.save', expect.any(Error), expect.any(Object));
    expect(trackFirst).not.toHaveBeenCalled();
  });

  test('"Add measurements" opens the same form with the measurements shown, body fat with its method glossed', async () => {
    const { tree } = await mount();
    await press(tree, 'Add measurements');
    const all = visible(tree);
    expect(all).toContain('Add measurements');
    expect(all).toContain('Body fat');
    expect(all).toContain('Waist');
    expect(all).toContain('cm');
    // the method is asked once a body-fat figure is typed, and glossed behind an (i)
    expect(all).not.toContain('How it was measured');
    await typeInto(tree, 'Body fat percentage', '17.5');
    // RE-ANCHORED 2026-10-02 (founder's answer to lane 7 question 1, D214 addendum
    // 11): the method row is asked once a figure is typed, as the setup wizard
    // asks it, and its (i) glosses the methods.
    expect(visible(tree)).toContain('How it was measured');
    expect(info(tree).some((t) => /DEXA|caliper|BIA/i.test(t))).toBe(true);
    // how to measure sits behind one (i)
    expect(info(tree).some((t) => /Waist: around the narrowest part/.test(t))).toBe(true);
  });

  test('"Add measurements" asks for the sites first, each beside its last value', async () => {
    const { tree } = await mount();
    await press(tree, 'Add measurements');
    const all = visible(tree);
    const form = all.slice(all.lastIndexOf('Add measurements'));
    expect(form).toContain('Last 86 cm');
    expect(form).toContain('Last 18%');
    expect(form.indexOf('Waist')).toBeLessThan(form.indexOf('Body fat'));
    expect(form.indexOf('Body fat')).toBeLessThan(form.indexOf('Weight'));
  });

  // Founder, 2026-10-02 (D214 addendum 11): the method chosen on the form is
  // stored, as the setup wizard stores it; the engine reads it from there.
  test('the method chosen on the form is stored with the figure', async () => {
    const { tree } = await mount();
    await press(tree, 'Add measurements');
    await typeInto(tree, 'Body fat percentage', '17.5');
    await press(tree, 'method DEXA');
    await press(tree, 'Save entry');
    expect(db.logBodyMetric).toHaveBeenCalledTimes(1);
    expect(db.logBodyMetric.mock.calls[0][1]).toEqual(expect.objectContaining({ bodyFatPercent: 17.5, bodyFatSource: 'dexa' }));
  });
});

describe('editing and deleting a weigh-in', () => {
  test('BM-1: editing a Home weigh-in saves with the validator\'s own key and touches nothing else', async () => {
    const { tree } = await mount();
    await press(tree, 'Edit weigh-in. Wed 16 Sep, 82.4 kg');
    expect(visible(tree)).toContain('Edit weigh-in');
    expect(controls(tree, 'Weight in kilograms')[0].props.value).toBe('82.4');
    await typeInto(tree, 'Weight in kilograms', '82.1');
    await press(tree, 'Save changes');
    expect(db.updateMorningWeightById).toHaveBeenCalledTimes(1);
    expect(db.updateMorningWeightById).toHaveBeenCalledWith('u1', 'm1', { weightKg: 82.1 });
    expect(db.logBodyMetric).not.toHaveBeenCalled();
    expect(mockToastShow).not.toHaveBeenCalled();
  });

  test('a note-only edit keeps the stored weight and writes the note', async () => {
    const { tree } = await mount();
    await press(tree, 'Edit weigh-in. Wed 16 Sep, 82.4 kg');
    await typeInto(tree, 'Note', 'After a long run');
    await press(tree, 'Save changes');
    expect(db.updateMorningWeightById).toHaveBeenCalledWith('u1', 'm1', { weightKg: 82.4, notes: 'After a long run' });
  });

  // Lane 7 review N4, D214 addendum 11: a note edit on a row whose body fat was
  // measured keeps the stored method; the control's seed never overwrites it.
  test('a note edit keeps a measured body-fat method', async () => {
    const { tree } = await mount();
    await press(tree, 'Edit weigh-in. Mon 7 Sep, 82.1 kg');
    await typeInto(tree, 'Note', 'Caliper day');
    await press(tree, 'Save changes');
    expect(db.updateBodyMetric).toHaveBeenCalledTimes(1);
    expect(db.updateBodyMetric.mock.calls[0][2]).toEqual(expect.objectContaining({ bodyFatPercent: 18, bodyFatSource: 'caliper' }));
  });

  // B18: a weigh-in delete is Undo only, no confirm (as food entries and plans). The entry leaves the list at once and the
  // real delete runs when the eight seconds of Undo close.
  const closeUndoWindow = async () => {
    await act(async () => { jest.advanceTimersByTime(8000); });
    await settle();
  };

  test('BM-2: a delete has no confirm, offers Undo, and retracts the log row AND the day\'s trend row when the window closes', async () => {
    const { tree } = await mount();
    jest.useFakeTimers({ doNotFake: ['setImmediate', 'nextTick'] });
    try {
      await press(tree, 'Edit weigh-in. Mon 7 Sep, 82.1 kg');
      await press(tree, 'Delete this entry');
      expect(mockAlert).not.toHaveBeenCalled();
      expect(mockToastShow).toHaveBeenCalledWith('Entry deleted.', expect.objectContaining({ variant: 'undo', action: expect.objectContaining({ label: 'Undo' }) }));
      expect(db.deleteBodyMetric).not.toHaveBeenCalled();
      await closeUndoWindow();
      expect(db.deleteBodyMetric).toHaveBeenCalledWith('u1', 'l10');
      expect(db.deleteMorningWeightById).toHaveBeenCalledWith('u1', 'm10');
    } finally { jest.useRealTimers(); }
  });

  test('Undo inside the window keeps the weigh-in: nothing is deleted', async () => {
    const { tree } = await mount();
    jest.useFakeTimers({ doNotFake: ['setImmediate', 'nextTick'] });
    try {
      await press(tree, 'Edit weigh-in. Mon 7 Sep, 82.1 kg');
      await press(tree, 'Delete this entry');
      const undo = mockToastShow.mock.calls.find((c) => c[0] === 'Entry deleted.')[1].action;
      await act(async () => { undo.onPress(); });
      await closeUndoWindow();
      expect(db.deleteBodyMetric).not.toHaveBeenCalled();
      expect(db.deleteMorningWeightById).not.toHaveBeenCalled();
    } finally { jest.useRealTimers(); }
  });

  test('a delete of a Home weigh-in retracts the trend row when the window closes', async () => {
    const { tree } = await mount();
    jest.useFakeTimers({ doNotFake: ['setImmediate', 'nextTick'] });
    try {
      await press(tree, 'Edit weigh-in. Wed 16 Sep, 82.4 kg');
      await press(tree, 'Delete this entry');
      expect(mockAlert).not.toHaveBeenCalled();
      await closeUndoWindow();
      expect(db.deleteMorningWeightById).toHaveBeenCalledWith('u1', 'm1');
      expect(db.deleteBodyMetric).not.toHaveBeenCalled();
    } finally { jest.useRealTimers(); }
  });

  test('a delete that finds nothing to remove says so', async () => {
    const { tree } = await mount();
    db.deleteMorningWeightById.mockResolvedValue(false);
    jest.useFakeTimers({ doNotFake: ['setImmediate', 'nextTick'] });
    try {
      await press(tree, 'Edit weigh-in. Wed 16 Sep, 82.4 kg');
      await press(tree, 'Delete this entry');
      await closeUndoWindow();
      expect(mockToastShow).toHaveBeenCalledWith('Could not delete. Try again.', { variant: 'error' });
    } finally { jest.useRealTimers(); }
  });
});

// D255 lane A: stone moves on to pounds, as Today's weigh-in does.
describe('the stone and pounds boxes', () => {
  test('a refused weight is marked on the form with the range sentence', async () => {
    const { tree } = await mount();
    await press(tree, 'Log weight');
    await typeInto(tree, 'Weight in kilograms', '5');
    await press(tree, 'Save entry');
    expect(visible(tree).join(' ')).toContain(BODY_WEIGHT_RANGE_MESSAGE);
    expect(db.logBodyMetric).not.toHaveBeenCalled();
    await typeInto(tree, 'Weight in kilograms', '80');
    expect(visible(tree).join(' ')).not.toContain(BODY_WEIGHT_RANGE_MESSAGE);
  });
});

// The weight jump line (D317): said as the weigh-in is saved, on tapping its dot and on its History row, and absent
// whenever it is withheld.
describe('the weight jump line', () => {
  const ReactNative = require('react-native');
  const realInfo = ReactNative.AccessibilityInfo;
  const jumped = () => steadyMorning().map((r) => (r.id === 'm0' ? { ...r, weightKg: 83.3 } : r));
  const LINE = /^Up 0\.9 kg on yesterday\. One heavy or light morning moves the trend weight only a little\.$/;
  const PERSON = { weightKg: 82, scoffScore: 0, trainingPhase: 'cut' };
  const SAVED = { dateOfBirth: '1990-05-01', heightCm: 178, scoffScore: 0 };
  const REVIEW = { weekStart: at(10), heldDecisions: [] };
  // The targets as they are saved: the goal by its key, the phase by its name (nutritionEngine.js PHASE_LABELS).
  const mountJump = (over = {}) => mount({ morning: jumped(), userProfile: PERSON, profile: SAVED, coach: REVIEW, targets: { goal: 'mild_cut', phase: 'Lose weight (steady)' }, ...over });
  const saveToday = async (tree) => {
    await press(tree, 'Log weight');
    await typeInto(tree, 'Weight in kilograms', '83.3');
    await press(tree, 'Save entry');
    await settle();
  };
  const said = () => mockToastShow.mock.calls.map((c) => plain(c[0]));
  const tapLast = async () => {
    const { chart } = mockCaptured;
    await act(async () => { await chart.onPointPress?.(chart.data.length - 1); });
    await settle();
  };
  const rowLabels = (tree) => tree.root.findAll((n) => typeof n.type === 'string' && /^Edit weigh-in/.test(n.props?.accessibilityLabel ?? '')).map((n) => plain(n.props.accessibilityLabel));
  let announce;
  beforeEach(() => {
    forgetJumpsSaid();
    announce = jest.fn();
    ReactNative.AccessibilityInfo = { ...realInfo, announceForAccessibility: announce };
  });
  afterEach(() => { ReactNative.AccessibilityInfo = realInfo; });

  test('is said once the weigh-in is saved, and an ordinary weigh-in says nothing new', async () => {
    const { tree } = await mountJump();
    await saveToday(tree);
    expect(said()).toHaveLength(1);
    expect(said()[0]).toMatch(/^Weight saved\. /);
    expect(said()[0].replace('Weight saved. ', '')).toMatch(LINE);
    // Keyed, so it can be taken away; spoken by the toast itself as it appears, so not a second time from here.
    expect(mockToastShow.mock.calls[0][1]).toEqual({ variant: 'success', duration: 8000, key: 'weight-jump', announce: true });
    expect(announce).not.toHaveBeenCalled();
    mockToastShow.mockClear();
    forgetJumpsSaid();
    const steady = await mountJump({ morning: null });
    await saveToday(steady.tree);
    expect(said()).toEqual([]);
  });

  test('is not repeated when that weigh-in is saved again or edited', async () => {
    const { tree } = await mountJump();
    await saveToday(tree);
    await saveToday(tree);
    expect(said()).toHaveLength(1);
    forgetJumpsSaid(); // an app opened again has no memory of it: an edit stays silent all the same
    await press(tree, rowLabels(tree)[0]);
    await typeInto(tree, 'Weight in kilograms', '83.4');
    await press(tree, 'Save changes');
    expect(db.updateMorningWeightById).toHaveBeenCalled();
    expect(said()).toHaveLength(1);
  });

  test('opens on tapping that dot, spoken once, and no other dot opens anything', async () => {
    const { tree } = await mountJump();
    await act(async () => { await mockCaptured.chart.onPointPress(0); });
    await settle();
    expect(visible(tree).some((t) => LINE.test(t))).toBe(false);
    await tapLast();
    expect(visible(tree).some((t) => LINE.test(t))).toBe(true);
    expect(visible(tree)).toContain('83.3 kg');
    expect(announce).toHaveBeenCalledTimes(1);
    expect(plain(announce.mock.calls[0][0])).toMatch(LINE);
  });

  test('is on that weigh-in\'s History row for a screen reader, and on no other row', async () => {
    const { tree } = await mountJump({ morning: jumped().map((r) => (r.id === 'm0' ? r : { ...r, weightKg: 82.4 })) });
    const withLine = rowLabels(tree).filter((l) => /Up /.test(l));
    expect(withLine).toHaveLength(1);
    expect(withLine[0]).toMatch(/^Edit weigh-in\. Thu 17 Sep, 83\.3 kg\. Up 0\.9 kg on yesterday\. One heavy or light morning/);
  });

  test.each([
    ['an open flag', { flagRead: () => Promise.resolve({ id: 'f' }) }],
    ['a failed flag read', { flagRead: () => Promise.reject(new Error('x')) }],
    ['calmer coaching', { wellbeing: 'calm' }],
    ['a concerning Wellbeing check score', { userProfile: { ...PERSON, scoffScore: 2 } }],
  ])('%s: the dots take no tap and a save says nothing', async (name, over) => {
    const { tree } = await mountJump(over);
    if (hasLabel(tree, 'Continue')) await press(tree, 'Continue');
    expect(mockCaptured.chart.onPointPress).toBeNull();
    await saveToday(tree);
    expect(said()).toEqual([]);
    expect(visible(tree).some((t) => /^Up /.test(t))).toBe(false);
    expect(rowLabels(tree).some((l) => /Up /.test(l))).toBe(false);
  });

  test.each([
    ['a goal to gain weight', { targets: { goal: 'lean_gain' } }],
    ['targets whose phase alone is one to gain weight', { targets: { goal: null, phase: 'Build muscle (lean gain)' } }],
    ['a review with a safety hold', { coach: { ...REVIEW, heldDecisions: [{ type: 'ed_pattern_lockout' }] } }],
    ['no height', { profile: { ...SAVED, heightCm: null } }],
  ])('%s: a save, a tap and the History row all say nothing', async (name, over) => {
    const { tree } = await mountJump(over);
    await saveToday(tree);
    await tapLast();
    expect(said()).toEqual([]);
    expect(visible(tree).some((t) => LINE.test(t))).toBe(false);
    expect(rowLabels(tree).length).toBeGreaterThan(0);
    expect(rowLabels(tree).some((l) => /Up /.test(l))).toBe(false);
  });

  test('a flag the save itself raises keeps the line back', async () => {
    let open = null;
    const { tree } = await mountJump({ flagRead: () => Promise.resolve(open) });
    db.logBodyMetric.mockImplementation(async () => { open = { id: 'f' }; return 'new-id'; });
    await saveToday(tree);
    expect(said()).toEqual([]);
  });

  test('a flag that opens while it is up takes the message and the sheet away', async () => {
    const { tree } = await mountJump();
    await saveToday(tree);
    await tapLast();
    expect(visible(tree).some((t) => LINE.test(t))).toBe(true);
    mockToastHide.mockClear();
    try {
      await act(async () => { markEdFlagOpened('u1'); });
      await settle();
      expect(mockToastHide).toHaveBeenCalledWith('weight-jump');
      expect(visible(tree).some((t) => LINE.test(t))).toBe(false);
    } finally { await act(async () => { markEdFlagClosed('u1'); }); }
  });

  test('a delete takes the message away before it offers Undo', async () => {
    const { tree } = await mountJump();
    await saveToday(tree);
    const order = [];
    mockToastHide.mockImplementation((k) => order.push(`hide ${k}`));
    mockToastShow.mockImplementation((m) => order.push(m));
    await press(tree, rowLabels(tree)[0]);
    await press(tree, 'Delete this entry');
    expect(order.slice(-2)).toEqual(['hide weight-jump', 'Entry deleted.']);
    mockToastHide.mockReset();
    mockToastShow.mockReset();
  });

  test.each([
    ['the page is still reloading after the save', () => db.getUserBodyProfile],
    ['the line is still being read', () => db.getAllWorkouts],
  ])('a delete while %s leaves it unsaid', async (name, readOf) => {
    const { tree } = await mountJump();
    let release;
    const held = new Promise((resolve) => { release = resolve; });
    let logged = false;
    db.logBodyMetric.mockImplementation(async () => { logged = true; return 'new-id'; });
    readOf().mockImplementation(async () => { if (logged) await held; return name.startsWith('the page') ? SAVED : []; });
    await saveToday(tree);
    expect(said()).toEqual([]);
    await press(tree, rowLabels(tree)[0]);
    await press(tree, 'Delete this entry');
    await act(async () => { release(); });
    await settle();
    expect(said()).toEqual(['Entry deleted.']);
  });
});

// Emulator pass 25 Dec 2026: a save jumped the page to the top and the chart followed seconds later; Undo came seconds
// after a delete. The page drew every History row again at each step, and the sync shared the database with its reads.
describe('a save or a delete keeps the page where it was, and is quick', () => {
  const rowDraws = () => mockCardDraws.filter((l) => /^Edit weigh-in/.test(l ?? ''));

  test('the form is brought into view as it opens, and closing it returns to where it was opened', async () => {
    setup();
    const scrollTo = jest.fn();
    const epoch = owned.epoch();
    let tree;
    await act(async () => { tree = create(<BodyMetricsScreen />, { createNodeMock: (el) => (el.type === 'ScrollView' ? { scrollTo } : null) }); });
    await owned.track(tree, epoch);
    await settle();
    const page = tree.root.findAll((n) => n.type === 'ScrollView' && n.props.onScroll)[0];
    await act(async () => { page.props.onScroll({ nativeEvent: { contentOffset: { y: 420 } } }); });
    await press(tree, 'Log weight');
    expect(scrollTo).not.toHaveBeenCalled();
    let form = controls(tree, 'Save entry')[0];
    while (!(form.type === 'View' && form.props.onLayout)) form = form.parent;
    await act(async () => { form.props.onLayout({ nativeEvent: { layout: { y: 900 } } }); });
    expect(scrollTo).toHaveBeenCalledTimes(1);
    expect(scrollTo.mock.calls[0][0].y).toBeGreaterThan(800);
    // Once: a later change of layout does not move a page the person is typing on.
    await act(async () => { form.props.onLayout({ nativeEvent: { layout: { y: 940 } } }); });
    expect(scrollTo).toHaveBeenCalledTimes(1);
    await typeInto(tree, 'Weight in kilograms', '82.4');
    await press(tree, 'Save entry');
    expect(scrollTo).toHaveBeenCalledTimes(2);
    expect(scrollTo).toHaveBeenLastCalledWith({ y: 420, animated: false });
  });

  test('the sync starts only once the page has read the weigh-in back', async () => {
    const { syncAll } = require('../../lib/sync');
    const { tree } = await mount();
    mockStore.session = { user: { id: 'cloud' } };
    await press(tree, 'Log weight');
    await typeInto(tree, 'Weight in kilograms', '82.4');
    db.getMorningWeights.mockClear();
    await press(tree, 'Save entry');
    expect(syncAll).toHaveBeenCalledTimes(1);
    expect(db.getMorningWeights.mock.invocationCallOrder[0]).toBeLessThan(syncAll.mock.invocationCallOrder[0]);
  });

  test('opening the form and deleting a weigh-in draw no other History row again', async () => {
    const { tree } = await mount();
    expect(rowDraws().length).toBeGreaterThan(5);
    mockCardDraws.length = 0;
    await press(tree, 'Log weight');
    expect(rowDraws()).toEqual([]);
    await press(tree, 'Cancel');
    expect(rowDraws()).toEqual([]);
    await press(tree, 'Edit weigh-in. Mon 7 Sep, 82.1 kg');
    await press(tree, 'Delete this entry');
    expect(rowDraws().length).toBeLessThanOrEqual(1);
    expect(mockToastShow).toHaveBeenCalledWith('Entry deleted.', expect.objectContaining({ variant: 'undo' }));
  });
});

describe('rival-app shortfalls in how progress is shown (25 Dec 2026)', () => {
  /** One weigh-in a day for `days` days, long enough to need thinning. */
  const longMorning = (days) => steadyMorning({ days, skip: [] });

  test('"All" draws the whole history from a sample that keeps both ends, and is kept as the choice', async () => {
    const { tree } = await mount({ morning: longMorning(800) });
    await press(tree, 'weight trend window: All');
    expect(visible(tree)).toContain('Trend, all time');
    expect(STORE.get('@volyume_chart_window_weight')).toBe('ALL');
    const chart = mockCaptured.chart;
    expect(chart.data).toHaveLength(180);
    expect(chart.data2).toHaveLength(180);
    expect(chart.data[0].t).toBe(new Date(at(799, 12, 0)).getTime());
    expect(chart.data[179].t).toBe(new Date(at(0, 12, 0)).getTime());
  });

  test('a kept "All" opens on the whole history, older log rows included', async () => {
    const logs = [{ id: 'old', loggedAt: at(500, 8, 0), weightKg: 90, waistCm: 95, notes: '' }];
    setup({ logs: [...READING_LOGS, ...logs] });
    STORE.set('@volyume_chart_window_weight', 'ALL');
    const epoch = owned.epoch();
    let tree;
    await act(async () => { tree = create(<BodyMetricsScreen />); });
    await owned.track(tree, epoch);
    await settle();
    expect(visible(tree)).toContain('Trend, all time');
    expect(mockCaptured.chart.data[0].t).toBe(new Date(at(500, 12, 0)).getTime());
  });

  test('a delete leaves the trend weight and the verdict at once, not when Undo runs out', async () => {
    const morning = steadyMorning();
    morning[morning.length - 1].weightKg = 86;
    const { tree } = await mount({ morning, logs: [] });
    const trendBefore = visible(tree)[visible(tree).indexOf('Trend weight') + 1];
    jest.useFakeTimers({ now: NOW, doNotFake: ['setImmediate', 'nextTick'] });
    try {
      await press(tree, 'Edit weigh-in. Thu 17 Sep, 86 kg');
      await press(tree, 'Delete this entry');
      const after = visible(tree)[visible(tree).indexOf('Trend weight') + 1];
      expect(db.deleteMorningWeightById).not.toHaveBeenCalled();
      expect(after).not.toBe(trendBefore);
      const undo = mockToastShow.mock.calls.find((c) => c[0] === 'Entry deleted.')[1].action;
      await act(async () => { undo.onPress(); });
      await settle();
      expect(visible(tree)[visible(tree).indexOf('Trend weight') + 1]).toBe(trendBefore);
    } finally { jest.useRealTimers(); }
  });

  test('the measurements form: sites in use first, each with its last value and date; unused sites after', async () => {
    const { tree } = await mount();
    await press(tree, 'Add measurements');
    const all = visible(tree);
    const form = all.slice(all.lastIndexOf('Add measurements'));
    expect(form.indexOf('Waist')).toBeLessThan(form.indexOf('Chest'));
    expect(form[form.indexOf('Last 86 cm') + 1]).toBe('7 Sep');
  });

  test('a unit changed while editing converts nothing that was left alone', async () => {
    const logs = [{ id: 'l10', loggedAt: at(10, 8, 0), weightKg: 82.1, waistCm: 86, notes: '' }];
    const { tree } = await mount({ logs });
    mockStore.setBodyWeightUnits = jest.fn((u) => { mockStore.bodyWeightUnits = u; });
    await press(tree, 'Edit weigh-in. Mon 7 Sep, 82.1 kg');
    await press(tree, 'Weight unit kg. Change the unit.');
    await press(tree, 'method st');
    await press(tree, 'Save changes');
    expect(db.updateBodyMetric).toHaveBeenCalledWith('u1', 'l10', expect.objectContaining({ weightKg: 82.1, waistCm: 86 }));
  });

  test('a corrected weigh-in moves the trend weight as soon as it is saved', async () => {
    const morning = steadyMorning();
    const { tree, scenario } = await mount({ morning, logs: [] });
    const figure = () => visible(tree)[visible(tree).indexOf('Trend weight') + 1];
    const before = figure();
    db.updateMorningWeightById.mockImplementation(async (uid, id, { weightKg }) => {
      scenario.morning.find((r) => r.id === id).weightKg = weightKg;
      return true;
    });
    await press(tree, 'Edit weigh-in. Thu 17 Sep, 82.4 kg');
    await typeInto(tree, 'Weight in kilograms', '84');
    await press(tree, 'Save changes');
    expect(figure()).not.toBe(before);
  });

  test('the unit beside the weight box changes the setting, and what was typed keeps its weight', async () => {
    const { tree } = await mount();
    mockStore.setBodyWeightUnits = jest.fn((u) => { mockStore.bodyWeightUnits = u; });
    await press(tree, 'Log weight');
    await typeInto(tree, 'Weight in kilograms', '82');
    await press(tree, 'Weight unit kg. Change the unit.');
    await press(tree, 'method lb');
    expect(mockStore.setBodyWeightUnits).toHaveBeenCalledWith('lbs');
    expect(controls(tree, 'Weight in pounds').find((n) => n.type === 'TextInput').props.value).toBe('180.8');
    await press(tree, 'Save entry');
    expect(db.logBodyMetric.mock.calls[0][1].weightKg).toBeCloseTo(82, 1);
  });
});
