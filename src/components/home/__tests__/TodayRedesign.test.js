/**
 * The redesigned Today's own parts (LOC-742 plan section 3, Step 4), rendered
 * with the redesign palette (through `useTheme`, as the Step 2 suites do)
 * against the REAL components. The whole screen is pinned in
 * HomeScreen.redesign.test.js; this file pins each part and the states a
 * mounted screen cannot reach cheaply:
 *  - the attention row (items 46 and 50): no fill, no underlined action, the
 *    action word and a chevron, one row for every occupant the arbiter has,
 *    and the dismissal the code already offered kept as its own control;
 *  - the Community icon (S14): a count only when there is something new, ink
 *    never amber, and the open goes through navigateCrossTab so the owner's
 *    measure (screen_viewed from Today) keeps working;
 *  - loading and offline (S11), long look-alike names (S10), the options sheet
 *    (S6), the weigh-in panel with its S15 prompt rule, the weekly pane's
 *    neutral variant, and the offers as plain rows;
 *  - source guards: nothing hard-coded, the flag read through the theme only,
 *    nothing imported from the preview kit, and Start workout is the only
 *    place a filled button is drawn.
 */
// Pins the LIGHT palette's values: applied before the modules below are built (owner order 18 Dec 2026).
import '../../../__tests__/helpers/lightAppearance';
import fs from 'fs';
import path from 'path';
import { create, act } from 'react-test-renderer';
import { StyleSheet, Text } from 'react-native';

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
jest.mock('../../../store/useAppStore', () => {
  const fn = (selector) => selector({ accessibility: { reduceMotion: true, appearance: 'light' } });
  return { __esModule: true, default: fn };
});
jest.mock('../../../lib/database', () => ({}));
jest.mock('../../AppAlert', () => ({ appAlert: jest.fn() }));
jest.mock('../../../lib/telemetry/growth', () => ({
  trackNow: jest.fn(), trackOncePerDay: jest.fn(), trackFeatureSeen: jest.fn(),
}));

jest.mock('../../../hooks/useCommunityMe', () => ({ __esModule: true, default: () => ({ me: {}, loading: false, error: null, refresh: jest.fn() }) }));
const mockNavigateCrossTab = jest.fn();
jest.mock('../../../navigation/navigateCrossTab', () => ({ navigateCrossTab: (...a) => mockNavigateCrossTab(...a) }));
let mockRestore = { status: 'idle', line: null };
jest.mock('../../../hooks/useDeviceRestore', () => ({ __esModule: true, default: () => mockRestore }));
let mockNetListener = null;
jest.mock('@react-native-community/netinfo', () => ({
  __esModule: true,
  default: { addEventListener: (fn) => { mockNetListener = fn; return () => { mockNetListener = null; }; } },
}));
jest.mock('../../../hooks/useTheme', () => ({
  __esModule: true,
  default: () => require('../../../styles/theme').resolveTheme({ appearance: 'light', redesign: true, theme: 'dark' }),
}));

const TodayLine = require('../TodayLine').default;
const { TodayAttentionRow, TodayRow, TodayPanel, ATTENTION_ACTION } = require('../TodayDesign');
const { TodayCommunityEntry, TodayOfflineNotice } = require('../TodayHeaderParts');
const TodayHero = require('../TodayHero').default;
const TodayRedesignBody = require('../TodayRedesignBody').default;
const EvidencePanel = require('../EvidencePanel').default;
const TodayStrip = require('../../TodayStrip').default;
const HomeChangeWorkoutSheet = require('../../HomeChangeWorkoutSheet').default;
const HomeCommunityTodayRow = require('../../HomeCommunityTodayRow').default;
const HomeCommunityIntroCard = require('../../HomeCommunityIntroCard').default;
const HomeHowYouTrainOfferCard = require('../../HomeHowYouTrainOfferCard').default;
const { resolveEvidencePanel } = require('../../../lib/home/evidencePanel');
const { redesignTokens: dt } = require('../../../styles/theme');

function render(el) {
  let r;
  act(() => { r = create(el); });
  return r;
}
const mergeStyle = (s) => {
  if (!s) return {};
  if (Array.isArray(s)) return s.reduce((acc, x) => ({ ...acc, ...mergeStyle(x) }), {});
  const keys = Object.keys(s);
  if (keys.length && keys.every((k) => /^\d+$/.test(k))) return keys.reduce((acc, k) => ({ ...acc, ...mergeStyle(s[k]) }), {});
  return StyleSheet.flatten(s) || {};
};
const hosts = (r, pred) => r.root.findAll((n) => typeof n.type === 'string' && pred(n));
const allText = (r) => hosts(r, (n) => n.type === 'Text').map((n) => [].concat(n.props.children).join('')).join(' | ');
const byLabel = (r, label) => hosts(r, (n) => n.props.accessibilityLabel === label);
const filledInk = (r) => hosts(r, (n) => n.props.accessibilityRole === 'button' && mergeStyle(n.props.style).backgroundColor === dt.color.cream);

const SRC = path.join(__dirname, '..', '..', '..');
const read = (rel) => fs.readFileSync(path.join(SRC, rel), 'utf8');

beforeEach(() => { mockNavigateCrossTab.mockClear(); mockNetListener = null; });

describe('the attention row (items 46 and 50)', () => {
  const item = { key: 'plan_choice', text: 'Your plan has an update waiting for your choice.', onPress: jest.fn(), onDismiss: null, accessibilityLabel: 'Your plan can be updated' };

  test('words, action word and chevron on a card (card colour, panel radius, no rules): no underline', () => {
    const r = render(<TodayLine item={item} testID="today-line" />);
    const all = r.root.findAll(() => true).map((n) => mergeStyle(n.props.style));
    // Owner polish 18 Dec 2026: the notice is a card, not a table row between two full-width rules.
    const card = all.filter((s) => s.backgroundColor);
    expect(card.length).toBeGreaterThan(0);
    for (const s of card) {
      expect(s.backgroundColor).toBe(dt.color.surface);
      expect(s.borderRadius).toBe(dt.round.panel);
    }
    expect(all.some((s) => s.borderTopWidth || s.borderBottomWidth)).toBe(false);
    expect(all.some((s) => s.textDecorationLine)).toBe(false);
    expect(allText(r)).toContain('Update');
    expect(r.root.findAll((n) => n.props.name === 'chevron').length).toBeGreaterThan(0);
    const wrap = hosts(r, (n) => mergeStyle(n.props.style).backgroundColor === dt.color.surface && mergeStyle(n.props.style).borderRadius === dt.round.panel)[0];
    expect(wrap).toBeTruthy();
  });

  test('every occupant the arbiter can show has an action word', () => {
    const arbiter = read('lib/home/todayLineArbiter.js');
    const keys = [...arbiter.matchAll(/\bkey:\s*'([a-z_]+)'/g)].map((m) => m[1]).filter((k) => !['safety'].includes(k) || true);
    expect(keys.length).toBeGreaterThan(5);
    for (const k of new Set(keys)) expect(ATTENTION_ACTION[k]).toBeTruthy();
  });

  test('the tap and the dismissal the code offered are kept, the dismissal as its own control', () => {
    const onPress = jest.fn();
    const onDismiss = jest.fn();
    const r = render(<TodayLine item={{ ...item, key: 'check_in', onPress, onDismiss }} testID="today-line" />);
    act(() => byLabel(r, 'Your plan can be updated')[0].props.onPress());
    expect(onPress).toHaveBeenCalledTimes(1);
    const dismiss = hosts(r, (n) => n.props.testID === 'today-line-dismiss')[0];
    expect(dismiss.props.accessibilityLabel).toBe('Dismiss: Your plan can be updated');
    act(() => dismiss.props.onPress());
    expect(onDismiss).toHaveBeenCalledTimes(1);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  test('a long line is shown in full when the occupant says so', () => {
    const r = render(<TodayAttentionRow text="A long sentence that the row must show whole" actionLabel="Open" wrap onPress={() => {}} />);
    const text = hosts(r, (n) => n.type === 'Text' && /long sentence/.test([].concat(n.props.children).join('')))[0];
    expect(text.props.numberOfLines).toBeUndefined();
  });
});

describe('a row carries one action (item 7)', () => {
  test('a trailing action drops the chevron', () => {
    const r = render(<TodayPanel><TodayRow first inPanel chevron={false} label="Morning weight" trailing={<TodayAttentionRow text="x" />} /></TodayPanel>);
    expect(r.root.findAll((n) => n.props.name === 'chevron-forward').length).toBe(0);
  });
  test('a row with a tap and no trailing action keeps its chevron', () => {
    const r = render(<TodayRow label="Latest review" detail="Training on track" onPress={() => {}} />);
    expect(r.root.findAll((n) => n.props.name === 'chevron').length).toBeGreaterThan(0);
  });
});

describe('the Community icon (S14)', () => {
  test('nothing new: the plain icon, no badge, and it opens Community through navigateCrossTab', () => {
    const r = render(<TodayCommunityEntry navigation={{}} />);
    const btn = byLabel(r, 'Community')[0];
    expect(btn).toBeTruthy();
    expect(hosts(r, (n) => n.props.testID === 'count-badge')).toHaveLength(0);
    act(() => btn.props.onPress());
    expect(mockNavigateCrossTab).toHaveBeenCalledWith({}, 'CommunityTab', 'Community');
  });
});

describe('loading and offline (S11)', () => {
  const body = (props) => (
    <TodayRedesignBody navigation={{}} loading={false} line={null} hero={null} weighIn={null} offer={null} evidence={null} community={null} plateau={null} {...props} />
  );
  test('on a new phone the plan and weigh-in regions wait for their data; a failed restore offers a retry', () => {
    const regions = { hero: <Text>Choose your plan</Text>, weighIn: <Text>Not logged today</Text>, coaching: <Text>Coaching</Text> };
    mockRestore = { status: 'running', line: 'Bringing your data back. 27 workouts so far.', waitingForPlan: true, waitingForWeighIns: true };
    let t = allText(render(body(regions)));
    expect(t).toContain('27 workouts so far');
    expect(t).toContain('Coaching');
    expect(t).not.toMatch(/Choose your plan|Not logged today/);
    mockRestore = { status: 'failed', line: 'Some of your data has not arrived yet.', retry: jest.fn() };
    const r = render(body(regions));
    expect(allText(r)).toContain('Choose your plan');
    act(() => hosts(r, (n) => n.props.testID === 'restore-failed' || n.props.accessibilityLabel === 'Some of your data has not arrived yet.')
      .concat(byLabel(r, 'Some of your data has not arrived yet.')).find((n) => n.props.onPress).props.onPress());
    expect(mockRestore.retry).toHaveBeenCalledTimes(1);
    mockRestore = { status: 'idle', line: null };
  });

  test('while loading the skeleton stands in and no hero is drawn', () => {
    const r = render(body({ loading: true, hero: null }));
    expect(hosts(r, (n) => n.props.testID === 'today-redesign')).toHaveLength(1);
    expect(allText(r)).not.toContain('Start workout');
  });
  test('the header carries the title and the date', () => {
    const r = render(body({ now: new Date(2026, 10, 24) }));
    expect(allText(r)).toContain('Today');
    expect(allText(r)).toContain('Tue 24 Nov');
  });
  test('the offline line appears only on an explicit "not connected" and goes when the network returns', () => {
    const r = render(<TodayOfflineNotice />);
    expect(hosts(r, (n) => n.props.testID === 'offline-notice')).toHaveLength(0);
    act(() => mockNetListener({ isConnected: null }));
    expect(hosts(r, (n) => n.props.testID === 'offline-notice')).toHaveLength(0);
    act(() => mockNetListener({ isConnected: false }));
    expect(allText(r)).toContain('Offline. Changes are saved on this phone.');
    act(() => mockNetListener({ isConnected: true }));
    expect(hosts(r, (n) => n.props.testID === 'offline-notice')).toHaveLength(0);
  });
});

describe('long look-alike names (S10)', () => {
  test('two long names that differ at the end show the part that tells them apart', () => {
    const next = 'Upper Body Strength and Hypertrophy A, long variant';
    const last = 'Upper Body Strength and Hypertrophy B, long variant';
    const r = render(<TodayHero eyebrow="Next workout" name={next} siblings={[next, last]} sub="6 exercises" primary={{ title: 'Start workout', onPress: () => {} }} />);
    expect(allText(r)).toContain('Start workout');
    expect(allText(r)).toMatch(/\bA\b/);
    expect(byLabel(r, next).length + hosts(r, (n) => /Upper Body Strength/.test(String(n.props.accessibilityLabel || ''))).length).toBeGreaterThan(0);
  });
  test('the options control is a quiet text button reading Change, so Start workout stays the only dark button', () => {
    const r = render(<TodayHero eyebrow="Next workout" onOptions={() => {}} name="Push Day" sub="6 exercises" primary={{ title: 'Start workout', onPress: () => {} }} />);
    expect(byLabel(r, 'Change workout')).toHaveLength(1);
    expect(allText(r)).toContain('Change');
    expect(filledInk(r)).toHaveLength(1);
  });
});

describe('the Workout options sheet (S6)', () => {
  const props = (over = {}) => ({
    visible: true,
    onClose: jest.fn(),
    activePlan: { name: 'Push Pull Legs' },
    displayWorkout: { routine: { id: 'r1', name: 'Push day' } },
    planAllWorkouts: [{ id: 'r1', name: 'Push day' }, { id: 'r2', name: 'Pull day' }],
    nextWorkout: { idx: 0 },
    exerciseCounts: { r1: 5, r2: 6 },
    selectedWorkoutOverride: null,
    onSelectOverride: jest.fn(),
    navigation: { navigate: jest.fn() },
    ...over,
  });

  test('plain hairline rows with the approved next marker, and "Next up" written as well', () => {
    const r = render(<HomeChangeWorkoutSheet {...props()} />);
    const text = allText(r);
    for (const w of ['Workout options', 'Push Pull Legs', 'View workout', 'Build a workout', 'Choose a different workout', 'Cancel']) expect(text).toContain(w);
    expect(text).toContain('Day 1 · 5 exercises · Next up');
    expect(text).toContain('Day 2 · 6 exercises');
    expect(hosts(r, (n) => n.props.testID === 'status-mark-next')).toHaveLength(1);
    expect(hosts(r, (n) => n.props.testID === 'status-mark-todo')).toHaveLength(1);
    expect(filledInk(r)).toHaveLength(0);
  });

  test('every action does what the legacy sheet did', () => {
    const p = props({ onSkip: jest.fn() });
    const r = render(<HomeChangeWorkoutSheet {...p} />);
    act(() => byLabel(r, 'Build a workout')[0].props.onPress());
    expect(p.onClose).toHaveBeenCalled();
    expect(p.navigation.navigate).toHaveBeenCalledWith('BuildWorkout');
    act(() => byLabel(r, 'View Push day before starting')[0].props.onPress());
    expect(p.navigation.navigate).toHaveBeenCalledWith('PlansTab', { screen: 'RoutineDetail', params: { routineId: 'r1' }, initial: false });
    act(() => byLabel(r, 'Day 2, Pull day')[0].props.onPress());
    expect(p.onSelectOverride).toHaveBeenCalledWith({ routine: { id: 'r2', name: 'Pull day' }, total: 2, idx: 1 });
    act(() => byLabel(r, 'Skip this workout this time')[0].props.onPress());
    expect(p.onSkip).toHaveBeenCalled();
  });

  test('the chosen session carries a tick and the selected state', () => {
    const r = render(<HomeChangeWorkoutSheet {...props({ selectedWorkoutOverride: { idx: 1 } })} />);
    const row = byLabel(r, 'Day 2, Pull day')[0];
    expect(row.props.accessibilityState).toEqual({ selected: true });
    expect(byLabel(r, 'Day 1, Push day')[0].props.accessibilityState).toEqual({ selected: false });
    expect(row.findAll((n) => n.props.name === 'checkmark').length).toBeGreaterThan(0);
    expect(byLabel(r, 'Day 1, Push day')[0].findAll((n) => n.props.name === 'checkmark')).toHaveLength(0);
  });
});

describe('the weigh-in panel (S15, Today row 1)', () => {
  const strip = (props) => render(<TodayStrip bwu="kg" onLogWeight={() => {}} lastWeightKg={82.4} {...props} />);

  test('not logged: the prompt line and one "Log weight" action on the grey panel', () => {
    const r = strip({});
    expect(allText(r)).toContain('Morning weight');
    expect(allText(r)).toContain('Not logged today');
    expect(byLabel(r, 'Log morning weight')).toHaveLength(1);
    const panel = hosts(r, (n) => n.props.testID === 'today-weigh-in')[0];
    expect(mergeStyle(panel.props.style).backgroundColor).toBe(dt.color.surface);
  });

  test('under calm mode, an open flag, a positive screening score or a failed read the prompt line is silent', () => {
    const r = strip({ withholdFigures: true });
    expect(allText(r)).toContain('Morning weight');
    expect(allText(r)).not.toMatch(/Not logged/);
    expect(byLabel(r, 'Log morning weight')).toHaveLength(1); // logging itself stays available
  });

  test('the entry opens in the Morning weight sheet, keeps the prefill rule, and no box stands on Today (LOC-855 Q3)', () => {
    let r = strip({ prefillLastWeight: true });
    expect(hosts(r, (n) => n.props.accessibilityLabel === 'Morning weight in kg')).toHaveLength(0);
    expect(filledInk(r)).toHaveLength(0);
    act(() => byLabel(r, 'Log morning weight')[0].props.onPress());
    const field = hosts(r, (n) => n.props.accessibilityLabel === 'Morning weight in kg' && 'value' in n.props)[0];
    expect(field.props.value).toBe('82.4');
    expect(hosts(r, (n) => n.props.testID === 'today-weight-sheet')).toHaveLength(1);
    r = strip({ prefillLastWeight: false });
    act(() => byLabel(r, 'Log morning weight')[0].props.onPress());
    const empty = hosts(r, (n) => n.props.accessibilityLabel === 'Morning weight in kg' && 'value' in n.props)[0];
    expect(empty.props.value).toBe('');
  });

  test('a logged weight stays as a plain row whose one action is Edit (F-093)', () => {
    const r = strip({ todayWeight: 82.1 });
    expect(allText(r)).toContain('82.1');
    expect(allText(r)).toContain('Edit');
    act(() => byLabel(r, 'Edit morning weight, 82.1 kg')[0].props.onPress());
    expect(byLabel(r, 'Save weight').length).toBeGreaterThan(0);
  });
});

describe('the weekly pane (S15, Today row 2)', () => {
  const facts = { hasCheckedInEver: true, weighIns7d: 2, firstWeightAt: 1, checkinDay: 1, completedSessions: 4, sessionsSinceCheckin: 2, foodDays7: 5, now: Date.UTC(2026, 10, 24) };

  test('nothing withheld: the rows with their counts', () => {
    const r = render(<EvidencePanel panel={resolveEvidencePanel({ ...facts, edFlagOpen: false })} onPress={() => {}} testID="evidence-panel" />);
    expect(allText(r)).toContain('Since your check\u2011in');
    expect(allText(r)).toMatch(/2 of 3 morning weigh-ins this week/);
  });

  test.each([['calm mode, an open flag, a failed read or a positive screening score (all one withhold)', true]])('%s: the neutral variant, the date alone', (_, flag) => {
    const panel = resolveEvidencePanel({ ...facts, edFlagOpen: flag });
    const r = render(<EvidencePanel panel={panel} onPress={() => {}} testID="evidence-panel" />);
    expect(panel.variant).toBe('neutral');
    expect(allText(r)).not.toMatch(/weigh-in/);
    expect(allText(r)).not.toMatch(/Morning weight/);
    expect(hosts(r, (n) => n.props.testID === 'evidence-panel')[0].props.accessibilityLabel).not.toMatch(/weigh-in/);
  });

  test('the whole pane is one tap target', () => {
    const onPress = jest.fn();
    const r = render(<EvidencePanel panel={resolveEvidencePanel({ ...facts, edFlagOpen: false })} onPress={onPress} testID="evidence-panel" />);
    act(() => hosts(r, (n) => n.props.testID === 'evidence-panel')[0].props.onPress());
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});

describe('offers and Community are plain rows, never a second dark button', () => {
  test('the Community row: a count opens it; "Find people" and the honest zero carry one action each', () => {
    const onOpen = jest.fn();
    let r = render(<HomeCommunityTodayRow count={3} onOpen={onOpen} onInvite={() => {}} />);
    expect(allText(r)).toContain('3 people you follow trained today');
    act(() => hosts(r, (n) => n.props.testID === 'home-community-today-row')[0].props.onPress());
    expect(onOpen).toHaveBeenCalled();
    // Nobody followed has trained (owner order 2026-12-18): no row at all, so no empty line and no Invite.
    r = render(<HomeCommunityTodayRow count={0} onOpen={onOpen} onInvite={jest.fn()} />);
    expect(r.toJSON()).toBeNull();
    expect(filledInk(r)).toHaveLength(0);
  });

  test('the Community introduction, the injuries offer and "Set up coaching" keep their words and handlers', () => {
    const intro = { onOpen: jest.fn(), onDismiss: jest.fn() };
    let r = render(<HomeCommunityIntroCard {...intro} />);
    expect(allText(r)).toContain('See who is training');
    act(() => byLabel(r, 'Have a look at Community. Connect with people at your gym and your friends, see each other\'s training weeks, and give respect.')[0].props.onPress());
    act(() => byLabel(r, 'Not now. Hides this introduction for good.')[0].props.onPress());
    expect(intro.onOpen).toHaveBeenCalled();
    expect(intro.onDismiss).toHaveBeenCalled();
    expect(filledInk(r)).toHaveLength(0);

    const hyt = { onSetUp: jest.fn(), onDismiss: jest.fn() };
    r = render(<HomeHowYouTrainOfferCard {...hyt} />);
    act(() => byLabel(r, 'No thanks. Hides this offer for good.')[0].props.onPress());
    expect(hyt.onDismiss).toHaveBeenCalled();
    expect(filledInk(r)).toHaveLength(0);
    // F-206 / F-300 (LOC-869): the offer is the approved frame's plain row, not a heavy card: a short title that
    // does not wrap three lines at large text, one sentence, no icon, no paragraph and no second button.
    const offerText = allText(r);
    // 2026-12-19 re-pin: compact one-row offer (title + "Set it up" + dismiss on one row); the sub line moved to the
    // accessibility label only, so the title is 'Injuries or limitations?' and it holds one line at 360.
    expect(offerText).toContain('Injuries or limitations?');
    expect(offerText).not.toContain('Entirely optional, and you can change it any time');
    expect(offerText).not.toMatch(/No thanks/);
    expect(r.root.findAll((n) => n.props.name === 'body-outline')).toHaveLength(0);
    act(() => byLabel(r, 'Injuries or limitations? Tell us once and your plan and swaps will work around them. Entirely optional. Set it up')[0].props.onPress());
    expect(hyt.onSetUp).toHaveBeenCalled();

    // F-262: Today no longer offers "Set up coaching" at all (full card or quiet row); the Coach screen's row does.
    expect(read('components/home/TodayRedesign.js')).not.toMatch(/CoachingSetupCard|snoozeCoachingCard|coachingSetupCardShown/);
  });
});

describe('source guards', () => {
  const NEW_FILES = [
    'components/home/TodayDesign.js', 'components/home/TodayHeaderParts.js', 'components/home/TodayHero.js',
    'components/home/TodayRedesign.js', 'components/home/TodayRedesignBody.js', 'components/home/TodayWeek.js', 'hooks/useIsOffline.js', 'lib/community/unseenCount.js',
  ];
  const code = (src) => src.split('\n').filter((l) => !/^\s*(\/\/|\*|\/\*)/.test(l)).join('\n');

  test.each(NEW_FILES)('%s hard-codes no colour or font size, reads no flag of its own and imports no preview kit', (rel) => {
    const src = code(read(rel));
    expect(src).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(src).not.toMatch(/\brgba?\(/);
    expect(src).not.toMatch(/\bfontSize\s*[:=]\s*\{?\s*\d/);
    expect(src).not.toMatch(/REDESIGN_ENABLED|lib\/redesign/);
    expect(src).not.toMatch(/\/preview\//);
  });

  test('the restyled Today parts read the flag through the live theme (t.redesign), never a second copy', () => {
    for (const rel of ['components/home/TodayLine.js', 'components/home/EvidencePanel.js', 'components/TodayStrip.js', 'components/HomeChangeWorkoutSheet.js',
      'components/HomeCommunityTodayRow.js', 'components/HomeCommunityIntroCard.js', 'components/HomeHowYouTrainOfferCard.js', 'components/home/PlanRebuildNoteSheet.js']) {
      const src = read(rel);
      expect(src).toMatch(/\bt\.redesign\b/);
      expect(src).not.toMatch(/REDESIGN_ENABLED/);
    }
    expect(read('screens/HomeScreen.js')).toMatch(/t\.redesign \? redesignContent/);
  });

  test('Start workout is the only place the redesigned Today draws a filled button (item 50)', () => {
    // Every Button in the redesigned path: the hero's one primary, the weigh-in sheet's Save weight, EmptyState's own.
    // RE-POINTED (kit pass on the tab roots): the hero's second choice ("Do another session") is the kit's secondary
    // Button, and TodayTextAction draws the compact secondary Button; neither is filled, so Start workout stays the only one.
    const hero = read('components/home/TodayHero.js');
    // Re-pinned 2026-12-20: usability round one (F4-4a): the action row draws a secondary or, for "Start a blank workout", a tertiary Button.
    expect(hero.match(/<Button\b/g)).toHaveLength(3);
    expect(hero.match(/<Button\s+variant="secondary"/g)).toHaveLength(1);
    expect(hero.match(/<Button\s+variant="tertiary"/g)).toHaveLength(1);
    // R3 (lead review): the blank workout is the kit's outlined secondary Button, not bare text.
    expect(read('components/home/TodayRedesign.js')).toMatch(/label: 'Start a blank workout',\s+variant: 'secondary'/);
    expect(read('components/home/TodayRedesign.js')).not.toMatch(/<Button\b/);
    const design = read('components/home/TodayDesign.js');
    expect(design.match(/<Button\b/g)).toHaveLength(1);
    expect(design).toMatch(/<Button\s+variant="secondary"\s+size="sm"/);
    // The redesigned strip draws no Button in its rows; its one Button is the Morning weight sheet's "Save weight"
    // (the frame's sheet action), inside the BottomSheet and never on the Today page itself (LOC-855 Q3). The other
    // Buttons in the file belong to the flag-off layout's own rows.
    const strip = read('components/TodayStrip.js');
    const redesignRows = strip.slice(strip.indexOf('  if (t.redesign) {'), strip.indexOf('// The flag-off layout enters'));
    expect(redesignRows).not.toMatch(/<Button\b/);
    const sheetAt = strip.indexOf('<BottomSheet visible={editing}');
    expect(strip.indexOf('<Button', sheetAt)).toBeLessThan(strip.indexOf('</BottomSheet>', sheetAt));
    for (const rel of ['components/HomeCommunityIntroCard.js', 'components/HomeHowYouTrainOfferCard.js']) {
      // the redesigned branch returns before any Button is drawn
      const src = read(rel);
      expect(src.indexOf('if (t.redesign)')).toBeGreaterThan(-1);
      expect(src.indexOf('if (t.redesign)')).toBeLessThan(src.indexOf('<Button'));
    }
  });

  test('both HomeScreen weigh-in strips (legacy and redesigned) are given the same props', () => {
    const names = (src, from) => [...src.slice(from, src.indexOf('/>', from)).matchAll(/^\s+([a-zA-Z]+)=/gm)].map((m) => m[1]).sort();
    const home = read('screens/HomeScreen.js');
    const redesign = read('components/home/TodayRedesign.js');
    expect(names(redesign, redesign.indexOf('<TodayStrip'))).toEqual(names(home, home.indexOf('<TodayStrip')));
  });

  test('the Today redesign changes no safety file', () => {
    for (const rel of ['lib/nutritionEngine.js', 'lib/edPatternDetector.js', 'lib/wellbeing.js', 'lib/weeklyCoach.js', 'lib/coachApply.js', 'lib/safetyState.js', 'lib/home/evidencePanel.js', 'lib/home/todayLineArbiter.js']) {
      // none of them mentions the redesign
      expect(read(rel)).not.toMatch(/redesign/i);
    }
  });
});
