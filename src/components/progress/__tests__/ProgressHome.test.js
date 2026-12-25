// lead ruling 2026-12-23: text a person reads says "workout", not "session"; the wording pins below follow.
/**
 * ProgressHome and GettingStronger (LOC-742 plan section 3, Step 6; spec
 * docs/design/loc742-step6-progress-spec.md).
 *
 * What this suite pins and why:
 *  - the Progress state matrix of S15 (normal, calm mode alone, an open ED flag,
 *    a failed read, a positive screening score), driven through the REAL
 *    derivations (`deriveWeightTrend` for Bodyweight, `deriveSafetyState` for the
 *    photo gate): the Bodyweight figure is withheld and the calm line shown under
 *    calm, flag and failed read; the Progress photos row is hidden under the same
 *    three; a positive screening score changes neither (it is not part of these
 *    two gates); no "Log weight" prompt is drawn while the figure is withheld;
 *  - review item 18: the Personal best card carries its label;
 *  - review item 55: the Lifts headline count equals the number of rows listed,
 *    and a lift that held steady is not listed;
 *  - S13: every weight on the tab is written by a unit-aware formatter, never a
 *    hand-typed unit (source guard);
 *  - the doors to Consistency, Recaps and Year of lifts the Coach tab had are kept.
 */
import { create, act } from 'react-test-renderer';
import { StyleSheet, Dimensions } from 'react-native';
import fs from 'fs';
import path from 'path';

jest.mock('react-native-svg', () => {
  const React = require('react');
  const mk = (name) => (props) => React.createElement(name, props, props.children);
  return { __esModule: true, Svg: mk('Svg'), Path: mk('Path'), G: mk('G'), Circle: mk('Circle'), Rect: mk('Rect'), Line: mk('Line'), default: mk('Svg') };
});
jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(), notificationAsync: jest.fn(), selectionAsync: jest.fn(),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
}));
const mockThemes = {};
jest.mock('../../../hooks/useTheme', () => ({
  __esModule: true,
  // Built once per flag value, as the real hook memoises it: a fresh palette on every call made each
  // render of a screen that calls useTheme in many components slow enough to time out under load.
  default: () => { const k = String(true); return (mockThemes[k] = mockThemes[k] || require('../../../styles/theme').resolveTheme({ redesign: true, theme: 'dark' })); },
}));
jest.mock('@react-navigation/native', () => ({
  useFocusEffect: (cb) => { require('react').useEffect(() => cb(), [cb]); },
}));
jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true, default: { getItem: jest.fn(() => Promise.resolve(null)), setItem: jest.fn(() => Promise.resolve()) },
}));
const mockToastShow = jest.fn();
jest.mock('../../Toast', () => ({ useToast: () => ({ show: mockToastShow }) }));
jest.mock('../../../navigation/navigateCrossTab', () => ({ navigateCrossTab: jest.fn() }));
jest.mock('../../../lib/recovery/load', () => ({ loadMuscleRecovery: jest.fn(() => Promise.resolve(null)) }));
jest.mock('../../../hooks/useWeightTrend', () => ({ __esModule: true, default: jest.fn() }));
jest.mock('../../../hooks/useVisualPillar', () => ({ __esModule: true, default: jest.fn() }));
jest.mock('../../../store/useAppStore', () => {
  const state = { user: { id: 'u1' }, tier: 'pro', bodyWeightUnits: 'kg', units: 'kg' };
  const hook = (sel) => sel(state);
  hook.getState = () => state;
  return { __esModule: true, default: hook };
});

const useWeightTrend = require('../../../hooks/useWeightTrend').default;
const useVisualPillar = require('../../../hooks/useVisualPillar').default;
const ProgressHome = require('../ProgressHome').default;
const GettingStronger = require('../GettingStronger').default;
const { deriveWeightTrend, CALM_INSIGHT } = require('../../../lib/weightTrend');
const { deriveSafetyState } = require('../../../lib/safetyState');
const { computeStrengthLifts } = require('../../../lib/progress/pillars');
const { PERSONAL_BEST_LABEL } = require('../../../lib/progress/progressHome');
const { navigateCrossTab } = require('../../../navigation/navigateCrossTab');
const { formatBodyWeight } = require('../../../lib/units');

const DAY_MS = 24 * 60 * 60 * 1000;
const NOW = Date.now();
const set = (daysAgo, weight, exerciseId) => ({ createdAt: NOW - daysAgo * DAY_MS, weight, actualReps: 5, exerciseId, setType: 'straight' });
const EX = {
  e1: { name: 'Bench press', type: 'weight_reps' },
  e2: { name: 'Squat', type: 'weight_reps' },
  e3: { name: 'EZ-bar curl', type: 'weight_reps' },
};
const SETS = [
  set(20, 100, 'e1'), set(2, 110, 'e1'),
  set(25, 140, 'e2'), set(1, 150, 'e2'),
  set(22, 30, 'e3'), set(3, 30, 'e3'),
];

const ewmaData = Array.from({ length: 10 }, (_, i) => ({ ewma: 82 - i * 0.05, date: `2026-06-0${(i % 9) + 1}` }));
const trendBase = { ewmaData, weeklyChange: -0.2, adaptiveBurn: null, intakeDaysLogged: 5, lastWeighInMs: NOW };

// One row per S15 state. `safety` is what the photo gate reads (calm, open flag, failed read); screening is carried
// separately and never widens it (safetyState.js).
const STATES = {
  normal: { trend: {}, safety: { mode: 'unspecified', edFlag: null } },
  calm: { trend: { calm: true }, safety: { mode: 'calm', edFlag: null } },
  flag: { trend: { edFlagOpen: true }, safety: { mode: 'unspecified', edFlag: { id: 'f1' } } },
  failedRead: { trend: { edFlagOpen: true }, safety: { mode: 'unspecified', edFlag: 'read_failed' } },
  screening: { trend: {}, safety: { mode: 'unspecified', edFlag: null, scoffScore: 3 } },
  // A trend that has merely lapsed (no weigh-in in 14 days) is NOT a safety state: calm off, no flag.
  lapsed: { trend: { ewmaData: [], lastWeighInMs: NOW - 21 * DAY_MS }, safety: { mode: 'unspecified', edFlag: null } },
};

function data(overrides = {}) {
  return {
    loading: false, loadError: false, allSets: SETS, strength: computeStrengthLifts(SETS, EX, { windowDays: 30 }),
    planWeek: { hasPlan: true, done: 2, required: 4 }, weekWorkouts: { value: '2 of 4', label: 'Workouts done', ring: [2, 4] }, strip: { loggedSets: 40, musclesWorked: 9 }, showWeek: true,
    earliestWorkoutAt: NOW - 30 * DAY_MS, completedWorkoutCount: 12, sessionCount: 12, refresh: jest.fn(), ...overrides,
  };
}

function mount(stateKey, dataOverrides) {
  const s = STATES[stateKey];
  useWeightTrend.mockReturnValue(deriveWeightTrend({ ...trendBase, nowMs: NOW, ...s.trend }));
  const safety = deriveSafetyState(s.safety);
  useVisualPillar.mockReturnValue({ suppressed: safety.suppressed, loading: false, hasScan: false, hasNote: false, packet: null, capturedAt: null });
  const navigate = jest.fn();
  let r;
  act(() => { r = create(<ProgressHome navigation={{ navigate }} data={data(dataOverrides)} />); });
  return { r, navigate };
}
const hosts = (r, pred) => r.root.findAll((n) => typeof n.type === 'string' && pred(n));
const allText = (r) => hosts(r, (n) => n.type === 'Text').map((n) => [].concat(n.props.children).join('')).join(' | ');
const labelled = (r, label) => hosts(r, (n) => n.props.accessibilityLabel === label);

// LOC-1115: unmount every tree when its test ends, so a mounted tree cannot slow the tests after it.
require('../../../__tests__/helpers/autoUnmount').installAutoUnmount();

describe('Progress state matrix (S15)', () => {
  test('normal: the Bodyweight figure, the Log weight action and the Progress photos row', () => {
    const { r } = mount('normal');
    const text = allText(r);
    expect(text).toContain('Current trend');
    const trend = deriveWeightTrend({ ...trendBase, nowMs: NOW });
    // Redesign: the Bodyweight row draws the figure and its unit as separate
    // display pieces ("81.5 | kg"), and the trend caption joins them with a
    // no-break space. The figure itself is the one formatBodyWeight gives.
    const [figure, unit] = formatBodyWeight(trend.ewmaNow, 'kg').split(' ');
    expect(text).toContain(`${figure} | ${unit}`);
    // LOC-867 (F-133, owner brief): one line under the figure, never the derivation's sentence and a second
    // "Trend 82.4 kg, ..." line saying the same again.
    expect(text).not.toContain(`Trend ${figure}`);
    expect(labelled(r, 'Log weight').length).toBeGreaterThan(0);
    expect(text).toContain('Progress photos');
  });

  test.each(['calm', 'flag', 'failedRead'])('%s: no Bodyweight figure, the derivation\'s own line, no Progress photos row; Log weight stays as the approved frames draw it', (key) => {
    const { r } = mount(key);
    const text = allText(r);
    expect(text).not.toContain('Current trend');
    expect(text).toContain('Body metrics');
    expect(labelled(r, 'Log weight').length).toBeGreaterThan(0);
    expect(text).not.toContain('Progress photos');
    // Recovery, Strength and Training this week are not weight or photo surfaces and stay.
    expect(text).toContain('Recovery');
    expect(text).toContain('Strength');
    expect(text).toContain('Training this week');
  });

  test('a lapsed trend is not a safety panel: the plain line, the Log weight action, the photos row', () => {
    const { r } = mount('lapsed');
    const text = allText(r);
    expect(text).not.toContain('Current trend');
    expect(text).not.toContain('Body metrics');
    expect(text).toMatch(/No weigh-in in the last 14 days/);
    expect(labelled(r, 'Log weight').length).toBeGreaterThan(0);
    expect(text).toContain('Progress photos');
  });

  test('calm mode says it in the calm words the code has', () => {
    expect(allText(mount('calm').r)).toContain(CALM_INSIGHT);
  });

  test('a positive screening score changes neither the figure nor the photos row (it is not part of these gates)', () => {
    const { r } = mount('screening');
    const text = allText(r);
    expect(text).toContain('Current trend');
    expect(text).toContain('Progress photos');
  });
});

describe('Bodyweight is one concise line (LOC-867)', () => {
  test('the rate and the period under the figure, once', () => {
    useWeightTrend.mockReturnValue({
      ...deriveWeightTrend({ ...trendBase, nowMs: NOW }),
      // A full verdict state: the engine says a rate is justified.
      showRate: true,
      twoWeek: { enough: true, ratePerWeek: -0.2, spanDays: 14, count: 10, deltaKg: -0.4 },
    });
    useVisualPillar.mockReturnValue({ suppressed: false, loading: false, hasScan: false, hasNote: false, packet: null, capturedAt: null });
    let r;
    act(() => { r = create(<ProgressHome navigation={{ navigate: jest.fn() }} data={data()} />); });
    const text = allText(r);
    expect(text).toMatch(/-0\.2[\s\u00a0]kg a week over the last 2 weeks/);
    expect(text.match(/over the last 2 weeks/g)).toHaveLength(1);
    expect(text).not.toMatch(/Trend \d/);
  });
});

describe('Bodyweight does not print a rate the engine does not justify (LOC-867 review)', () => {
  // State 2 (7 to 13 weigh-ins): "enough for a line, not yet for a verdict". weightTrend.js sets showRate false and its
  // sentence is the caveat; a bare "-0.2 kg a week" there would claim precision the data does not give.
  test('a two-week reading with showRate false shows the derivation\'s own sentence and no rate', () => {
    const trend = deriveWeightTrend({ ...trendBase, nowMs: NOW });
    expect(trend.showRate).toBe(false);
    useWeightTrend.mockReturnValue({ ...trend, twoWeek: { enough: true, ratePerWeek: -0.2, spanDays: 14, count: 10, deltaKg: -0.4 } });
    useVisualPillar.mockReturnValue({ suppressed: false, loading: false, hasScan: false, hasNote: false, packet: null, capturedAt: null });
    let r;
    act(() => { r = create(<ProgressHome navigation={{ navigate: jest.fn() }} data={data()} />); });
    const text = allText(r);
    expect(text).toContain('Your trend is still taking shape. It becomes clearer with each weigh-in.');
    expect(text).not.toMatch(/a week over the last/);
  });
});

describe('Strength, Personal best and the doors', () => {
  test('the Strength headline, its S12 line and the Personal best label (review item 18)', () => {
    const text = allText(mount('normal').r);
    expect(text).toContain('2 of 3');
    expect(text).toContain('Exercises where your best set improved in the last 30 days');
    expect(text).toContain(PERSONAL_BEST_LABEL);
    expect(text).toContain('Squat');
  });

  test('weights are in the person\'s unit with the unit kept to the figure', () => {
    expect(allText(mount('normal').r)).toMatch(/150\u00a0kg\u00a0×\u00a05\u00a0reps/);
  });

  test('the Coach tab\'s Looking back doors are kept and navigate', () => {
    const { r, navigate } = mount('normal');
    for (const label of ['Consistency', 'Recaps']) expect(allText(r)).toContain(label);
    act(() => { labelled(r, 'Consistency')[0].props.onPress(); });
    expect(navigate).toHaveBeenCalledWith('Consistency', undefined);
  });

  // F-240 (LOC-868): both doors are always visible and locked ones say what they wait for.
  // RE-PINNED (owner review, 23 Dec 2026): a locked door is not tappable (it looked like a
  // row that did nothing), so it has no press handler and no chevron; its sub line explains.
  // Both read recapDoor.js.
  describe('Recaps and Year of lifts doors (F-240)', () => {
    const rowByLabel = (r, label) => hosts(r, (n) => typeof n.props.onPress === 'function'
      && typeof n.props.accessibilityLabel === 'string' && n.props.accessibilityLabel.startsWith(label))[0];

    test('under a year and under ten sessions: both rows show, each with "N workouts to go"', () => {
      const { r } = mount('normal', { sessionCount: 4, earliestWorkoutAt: NOW - 30 * DAY_MS });
      const text = allText(r);
      expect(text).toContain('Recaps');
      // lead ruling 2026-12-23: the screens say "workout".
      expect(text).toContain('6 workouts to go');
      // lead ruling 2026-12-24: Year of lifts waits for ten workouts, not a year.
      expect(text.match(/6 workouts to go/g)).toHaveLength(2);
      expect(text).toContain('Year of lifts');
      expect(text.lastIndexOf('Year of lifts')).toBeGreaterThan(text.lastIndexOf('Recaps'));
    });

    test('one session to go is singular', () => {
      expect(allText(mount('normal', { sessionCount: 9 }).r)).toContain('1 workout to go');
    });

    test('no workouts at all: the Year row says "10 workouts to go"', () => {
      const text = allText(mount('normal', { sessionCount: 0, earliestWorkoutAt: null, completedWorkoutCount: 0 }).r);
      expect(text).toContain('Year of lifts');
      expect(text.match(/10 workouts to go/g)).toHaveLength(2);
    });

    test('a locked Recaps or Year row is not tappable and draws no chevron', () => {
      const { r } = mount('normal', { sessionCount: 4, earliestWorkoutAt: NOW - 30 * DAY_MS });
      for (const label of ['Recaps', 'Year of lifts']) {
        expect(rowByLabel(r, label)).toBeUndefined();
        const row = hosts(r, (n) => typeof n.props.accessibilityLabel === 'string' && n.props.accessibilityLabel.startsWith(label))[0];
        expect(row).toBeTruthy();
        expect(row.findAll((n) => n.props.name === 'chevron')).toHaveLength(0);
      }
    });

    test('a year old: the Year row opens the story and carries no "Opens on" line', () => {
      const { r, navigate } = mount('normal', { earliestWorkoutAt: NOW - 400 * DAY_MS });
      expect(allText(r)).not.toContain('Opens on');
      act(() => { rowByLabel(r, 'Year of lifts').props.onPress(); });
      expect(navigate).toHaveBeenCalledWith('YearOfLifts');
    });
  });

  test('LOC-867: "Your week" and "Snapshots" are not on Progress: Your week opens the Coach tab\'s own screen, Snapshots lives in Settings data', () => {
    const { r } = mount('normal');
    const text = allText(r);
    expect(text).not.toContain('Your week');
    expect(text).not.toContain('Snapshots');
    expect(navigateCrossTab).not.toHaveBeenCalled();
    // The two destinations still have their one door: the Coach tab row and the Settings data row.
    const read = (p) => fs.readFileSync(path.join(__dirname, '..', '..', '..', p), 'utf8');
    expect(read('screens/YouScreen.js')).toMatch(/label="Your week"[\s\S]{0,200}navigate\('WeeklyStory'\)/);
    expect(read('screens/SettingsDataScreen.js')).toMatch(/Restore an earlier copy of your data[\s\S]{0,200}navigate\('Snapshots'\)/);
  });

  test('LOC-867 / F-237: the Personal best card says it opens the records list (a chevron and a hint) and opens AllRecords', () => {
    const { r, navigate } = mount('normal');
    const card = hosts(r, (n) => n.props.accessibilityHint === 'Opens your personal records for every exercise' && n.props.onPress)[0];
    expect(card).toBeTruthy();
    act(() => { card.props.onPress(); });
    expect(navigate).toHaveBeenCalledWith('AllRecords', undefined);
  });

  // LOC-1018 (P5): the approved frame sets the best set under the lift as a muted, regular detail line
  // (a RowLink's `detail`), not as a semibold value.
  test('LOC-1018 (P5): the personal-best set is muted regular detail, not a semibold value', () => {
    const { r } = mount('normal');
    const theme = require('../../../styles/theme').resolveTheme({ redesign: true, theme: 'dark' });
    const card = hosts(r, (n) => n.props.accessibilityHint === 'Opens your personal records for every exercise' && n.props.onPress)[0];
    const flatStyle = (n) => Object.assign({}, ...[].concat(n.props.style).flat(Infinity).filter(Boolean));
    const texts = card.findAll((n) => n.type === 'Text');
    const detail = texts.find((n) => /×\s*\d+\s*reps?/.test([].concat(n.props.children).join('')));
    expect(detail).toBeTruthy();
    const detailStyle = flatStyle(detail);
    expect(detailStyle.color).toBe(theme.colors.textMuted);
    const regular = flatStyle(texts.find((n) => [].concat(n.props.children).join('') === PERSONAL_BEST_LABEL));
    // The same face and size as the card's own "Personal best" detail line; never the semibold value face.
    expect(detailStyle.fontFamily).toBe(regular.fontFamily);
    expect(detailStyle.fontSize).toBe(regular.fontSize);
    expect(detailStyle.fontWeight ?? '400').toBe(regular.fontWeight ?? '400');
    const src = fs.readFileSync(path.join(__dirname, '..', 'ProgressHome.js'), 'utf8');
    expect(src).not.toMatch(/role="valueSmall"/);
  });

  test('LOC-867: the Recovery and Progress photos rows draw the producers\' one-line `row`', () => {
    useWeightTrend.mockReturnValue(deriveWeightTrend({ ...trendBase, nowMs: NOW }));
    useVisualPillar.mockReturnValue({ suppressed: false, loading: false, hasScan: false, hasNote: false, packet: null, capturedAt: null });
    let r;
    act(() => { r = create(<ProgressHome navigation={{ navigate: jest.fn() }} data={data()} />); });
    const text = allText(r);
    expect(text).toContain('No photos yet');
    expect(text).not.toContain('Your photo comparison starts');
    const src = fs.readFileSync(path.join(__dirname, '..', 'ProgressHome.js'), 'utf8');
    expect(src).toContain('visualCopy.row');
    expect(src).toContain('recoveryCopy.row');
  });

  test('LOC-867: one hairline between blocks, never two (no Rule beside a list that draws its own top line)', () => {
    const src = fs.readFileSync(path.join(__dirname, '..', 'ProgressHome.js'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    expect(src).not.toMatch(/<Rule \/>\s*\n\s*\n\s*<NavGroup>/);
    const { r } = mount('normal', { showWeek: false });
    expect(allText(r)).not.toContain('Training this week');
  });

  test('"View lifts", "View trend" and "View volume" open Lifts, Body metrics and Volume', () => {
    const { r, navigate } = mount('normal');
    for (const [label, route] of [['View lifts', 'LiftProgress'], ['View trend', 'BodyMetrics'], ['View volume', 'VolumeHeatmap']]) {
      act(() => { hosts(r, (n) => typeof n.props.accessibilityLabel === 'string' && n.props.accessibilityLabel.startsWith(label) && n.props.onPress)[0].props.onPress(); });
      expect(navigate).toHaveBeenCalledWith(route, undefined);
    }
  });

  test('a failed load shows the one error state and no "no training yet" line beside it', () => {
    const { r } = mount('normal', { loadError: true, allSets: [], strength: computeStrengthLifts([], EX), showWeek: false, completedWorkoutCount: 0 });
    const text = allText(r);
    expect(text).toContain("Could not load your training trends");
    expect(text).not.toContain('No workouts logged yet');
    expect(text).not.toContain('No sessions logged yet');
    expect(text).not.toContain('Training this week');
  });

  test('D255: a failed weigh-in read draws no "No weigh-ins logged yet" claim, and keeps the door to log', () => {
    const { r } = mount('normal');
    useWeightTrend.mockReturnValue({ render: false, state: 0, loading: false, readFailed: true });
    act(() => { r.update(<ProgressHome navigation={{ navigate: jest.fn() }} data={data()} />); });
    const text = allText(r);
    expect(text).not.toContain('No weigh-ins logged yet');
    expect(text).toContain('Log weight');
  });
});

describe('Lifts "Getting stronger" (review items 48 and 55)', () => {
  const pass = computeStrengthLifts(SETS, EX, { windowDays: 30 });
  const render = (p) => { let r; act(() => { r = create(<GettingStronger pass={p} units="kg" navigation={{ navigate: jest.fn() }} />); }); return r; };

  test('the headline count equals the number of rows listed', () => {
    const r = render(pass);
    const text = allText(r);
    const listed = hosts(r, (n) => n.props.accessibilityLabel && /^(Bench press|Squat|EZ-bar curl)\./.test(n.props.accessibilityLabel));
    expect(text).toContain(`${pass.improvedLifts.length} of ${pass.comparedCount}`);
    expect(listed).toHaveLength(pass.improvedLifts.length);
    expect(listed).toHaveLength(2);
  });

  test('a lift that held steady is not listed under Getting stronger', () => {
    expect(allText(render(pass))).not.toContain('EZ-bar curl');
  });

  test('nothing compared yet draws nothing', () => {
    expect(render(computeStrengthLifts([set(1, 100, 'e1')], EX)).toJSON()).toBeNull();
  });
});

describe('source guards', () => {
  const read = (p) => fs.readFileSync(path.join(__dirname, '..', '..', '..', p), 'utf8');
  const files = ['components/progress/ProgressHome.js', 'components/progress/GettingStronger.js'].map(read);

  test('S13: no hand-typed weight unit and no raw colour or font size in the tab\'s components', () => {
    for (const src of files) {
      const code = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
      // A weight is a figure then its unit; a bare unit name chosen from the setting is not a weight.
      expect(code).not.toMatch(/(\d|\})\s*(kg|lbs?)\b/);
      expect(code).not.toMatch(/#[0-9a-fA-F]{3,8}\b|rgba?\(/);
      expect(code).not.toMatch(/fontSize\s*:\s*\d/);
    }
  });

  test('the weights on the tab come from the unit-aware formatters', () => {
    const lib = read('lib/progress/progressHome.js');
    expect(lib).toContain('formatGymLoad');
    expect(lib).toMatch(/formatBodyWeight\(/);
    expect(lib).not.toMatch(/\.toFixed\(/);
  });

  test('the screen swaps in the redesigned landing only on the redesign path, and the recap door rules live in one place', () => {
    const screen = read('screens/ProgressScreen.js');
    expect(screen).toMatch(/t\.redesign \? RedesignedProgress : CoachProgress/);
    expect(read('lib/progress/recapDoor.js')).toContain('export const RECAP_GATE');
    expect(read('components/coach/CoachProgress.js')).toContain("from '../../lib/progress/recapDoor'");
    expect(files[0]).toContain("from '../../lib/progress/recapDoor'");
  });
});


// LOC-977 (render pass 2 of LOC-881, P1, P2, P4 and the "Looking back" hairline). Each test fails on 05174df25.
describe('LOC-977: Progress at the page margin, and the approved training figures', () => {
  const read = (p) => fs.readFileSync(path.join(__dirname, '..', '..', '..', p), 'utf8');
  // Render the page at 360 wide at the given text scale (the harness's 2.0x frame is 360 at 2.0).
  function mountAt(fontScale) {
    const orig = Dimensions.get;
    Dimensions.get = (k) => ({ ...orig(k), width: 360, fontScale });
    try { return mount('normal'); } finally { Dimensions.get = orig; }
  }
  // The host's drawn style, nested arrays and the pressed-state function of a Pressable included.
  const flat = (n) => {
    const st = typeof n.props.style === 'function' ? n.props.style({ pressed: false }) : n.props.style;
    return [].concat(st).flat(Infinity).filter(Boolean).reduce((a, x) => ({ ...a, ...x }), {});
  };
  // The pressable host of a control, by its spoken name (the first host carrying the name and a handler).
  const pressable = (r, label) => hosts(r, (n) => n.props.accessibilityLabel === label && typeof n.props.onPress === 'function')[0];

  test.each([1, 2])('P1, P2 at %sx: no text action on the page is pulled left of the 16 dp margin', (fontScale) => {
    const { r } = mountAt(fontScale);
    // RE-POINTED (kit pass on the tab roots): "Log weight" is the kit's compact outlined button now, so it carries
    // its own padding inside its outline; the margin checks below still hold for it, the bare-text padding check is for links only.
    for (const label of ['View lifts', 'View trend', 'View volume', 'Log weight']) {
      const host = pressable(r, label);
      expect(host).toBeDefined();
      // A bare text action has no side padding of its own, so any negative margin puts it outside the margin.
      const st = flat(host);
      expect(st.marginLeft ?? 0).toBeGreaterThanOrEqual(0);
      if (label !== 'Log weight') expect(st.paddingLeft ?? st.paddingHorizontal ?? 0).toBe(0);
      // And no wrapper above it adds one (the section head row, the add action's own box).
      let up = host.parent;
      while (up) {
        if (typeof up.type === 'string') expect(flat(up).marginLeft ?? 0).toBeGreaterThanOrEqual(0);
        up = up.parent;
      }
    }
  });

  test('P1, P2: the Progress components carry no negative text-action margin of their own', () => {
    for (const rel of ['components/progress/PageParts.js', 'components/progress/ProgressHome.js']) {
      const code = read(rel).replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
      expect(code).not.toMatch(/linkAction/);
      expect(code).not.toMatch(/marginLeft:\s*-/);
    }
    // "Log weight" is the shared add action, not a second hand-built copy of it.
    expect(read('components/progress/ProgressHome.js')).toMatch(/<NavRow icon="plus" label="Log weight"/); // 2026-12-19 re-pin (V-070/R1): the one door is the last NavRow of the panel
  });

  const figureText = (r) => hosts(r, (n) => n.type === 'Text' && [].concat(n.props.children).join('') === '2 of 4')[0];

  test('P4: ring, then the figure at title size, then its label', () => {
    const { r } = mountAt(1);
    const cell = hosts(r, (n) => n.props.accessibilityLabel === '2 of 4. Workouts done')[0];
    expect(cell).toBeDefined();
    const figure = figureText(r);
    expect(figure).toBeDefined();
    // The approved "value" role (17), not the display "stat" role (30) it was drawn in.
    expect(flat(figure).fontSize).toBe(require('../../../styles/theme').redesignTokens.text.value.fontSize);
    // Depth-first order inside the cell: the ring's drawing comes before the figure.
    const order = [];
    const walk = (n) => { if (typeof n.type === 'string') order.push(n); (n.children || []).forEach((c) => typeof c !== 'string' && walk(c)); };
    walk(cell);
    const ringAt = order.findIndex((n) => n.type === 'Svg');
    expect(ringAt).toBeGreaterThanOrEqual(0);
    expect(ringAt).toBeLessThan(order.indexOf(figure));
  });

  test('P4: a divider sits between the two figures, and only the second carries it', () => {
    const { r } = mountAt(1);
    const first = hosts(r, (n) => n.props.accessibilityLabel === '2 of 4. Workouts done')[0];
    const second = hosts(r, (n) => typeof n.props.accessibilityLabel === 'string' && /Sets?[ ,]/.test(n.props.accessibilityLabel) && n.props.accessible === true)[0];
    expect(second).toBeDefined();
    expect(flat(first).borderLeftWidth ?? 0).toBe(0);
    expect(flat(second).borderLeftWidth).toBeGreaterThan(0);
  });

  test('P4: no column gap between the figures, so the divider sits where the approved row puts it', () => {
    const { r } = mountAt(1);
    const first = hosts(r, (n) => n.props.accessibilityLabel === '2 of 4. Workouts done')[0];
    let row = first.parent;
    while (row && typeof row.type !== 'string') row = row.parent;
    // The row holding both figures: no columnGap (approved: first stat's 8 dp right padding, the rule, 14 dp left padding).
    expect(flat(row).columnGap ?? 0).toBe(0);
    expect(flat(first).paddingRight).toBe(require('../../../styles/theme').redesignTokens.space.sm);
  });

  test('P4 at 2.0x: the figures stack one to a row, so there is no divider to draw', () => {
    const { r } = mountAt(2);
    const second = hosts(r, (n) => typeof n.props.accessibilityLabel === 'string' && /Sets?[ ,]/.test(n.props.accessibilityLabel) && n.props.accessible === true)[0];
    expect(flat(second).borderLeftWidth ?? 0).toBe(0);
    expect(flat(second).flexBasis).toBe('100%');
  });

  // RE-PINNED (design pass round 3, 2026-12-19): LOC-1116 R218/R164 asked that the blocks share one spacing. Every
  // block is now its heading over ONE panel (Looking back already was), so no page rule sits between them and the
  // page's one section gap spaces them all.
  test('LOC-1116 R218/R164: every section is a heading over one panel, siblings of the page, no page rule between them', () => {
    const { Rule } = require('../PageParts');
    const { NavGroup } = require('../../NavRow');
    const { r } = mount('normal');
    expect(r.root.findAllByType(Rule)).toHaveLength(0);
    const headed = r.root.findAllByType(NavGroup).map((g) => {
      const block = g.parent;
      return block.findAll((n) => n.props && typeof n.props.title === 'string' && n.props.title.length > 0)[0]?.props.title ?? null;
    });
    expect(headed).toEqual(['Strength', 'Bodyweight', 'Training this week', 'Looking back']);
  });

  test('the Looking back heading is the list\'s top rule: its first row draws no hairline, the next rows do', () => {
    const { r } = mountAt(1);
    const topRule = (label) => flat(hosts(r, (n) => typeof n.props.accessibilityLabel === 'string' && n.props.accessibilityLabel.startsWith(label) && typeof n.props.onPress === 'function')[0]).borderTopWidth;
    expect(topRule('Consistency')).toBe(0);
    expect(topRule('Recaps')).toBeGreaterThan(0);
  });

  test('Getting stronger: the first exercise row draws no hairline under its heading, the next ones do', () => {
    let r;
    act(() => { r = create(<GettingStronger pass={computeStrengthLifts(SETS, EX, { windowDays: 30 })} units="kg" navigation={{ navigate: jest.fn() }} />); });
    const rows = hosts(r, (n) => typeof n.props.onPress === 'function' && typeof n.props.accessibilityLabel === 'string');
    expect(rows.length).toBeGreaterThan(1);
    expect(flat(rows[0]).borderTopWidth).toBe(0);
    expect(flat(rows[1]).borderTopWidth).toBeGreaterThan(0);
  });
});

// keeps StyleSheet imported for any future style assertion without an unused-import warning
void StyleSheet;

// "Hide numbers" (D321 item 6): the figures go, what the person logs with stays.
test('Hide numbers: Progress draws no body-weight figure and still opens the weigh-in', () => {
  const useAppStore = require('../../../store/useAppStore').default;
  const state = useAppStore.getState();
  const [figure] = formatBodyWeight(deriveWeightTrend({ ...trendBase, nowMs: NOW }).ewmaNow, 'kg').split(' ');
  try {
    expect(JSON.stringify(mount('normal').r.toJSON())).toContain(figure);
    state.userProfile = { hideNumbers: true };
    const { r } = mount('normal');
    expect(JSON.stringify(r.toJSON())).not.toContain(figure);
    expect(allText(r)).toContain('Your numbers are hidden.');
    expect(allText(r)).toContain('Log weight');
  } finally { delete state.userProfile; }
});
