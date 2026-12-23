// lead ruling 2026-12-23: text a person reads says "workout", not "session"; the wording pins below follow.
/**
 * LOC-976 D10: a pushed screen's back control says where it goes ("< Train"), not a bare chevron.
 *
 * The render check of LOC-881 (pass 2) found History's back control was a bare chevron where the approved frame reads
 * "< Train". The header family (StackHeader, which BackHeader and ScreenHeader variant="stack" both draw) had no
 * label at all, so no pushed screen said where it led. The label comes from the previous route of the stack the
 * screen sits in, through `backLabelFor`, so every pushed screen gets it from the one producer. This suite pins:
 *   - the label function (previous route's screen name, "Back" when there is none, and NO fallback that reads a route
 *     name as words: "SettingsWorkout" read as words is "Settings workout" where the screen says "Workout");
 *   - that every route RootNavigator registers has its own explicit label, equal to the title that screen prints when
 *     the title is a literal, and that the approved frames' pairs read as approved (named cases);
 *   - the real StackHeader, mounted with a navigator state, draws the label beside the chevron and names it for a
 *     screen reader, and draws "Back" with no navigator; the chevron is the approved BackBar's (20, muted, stroke 1.7);
 *   - that the header family has no second place that draws a back control without it.
 */
const { expandSharedScreens } = require('../expandSharedScreens');
import fs from 'fs';
import path from 'path';
import { Text } from 'react-native';
import { create, act } from 'react-test-renderer';
import { backLabelFor, routeLabel, ROUTE_LABELS } from '../backLabel';

let mockNav = null;
let mockRoute = null;
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => { if (!mockNav) throw new Error('no navigator'); return mockNav; },
  useRoute: () => mockRoute,
}));
jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(), notificationAsync: jest.fn(), selectionAsync: jest.fn(),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
}));
jest.mock('../../hooks/useTheme', () => ({
  __esModule: true,
  default: () => require('../../styles/theme').resolveTheme({ redesign: true, theme: 'light' }),
}));

const ScreenHeader = require('../../components/ScreenHeader').default;
const BackHeader = require('../../components/BackHeader').default;

const STACK = { routes: [{ key: 'p', name: 'Plans' }, { key: 'h', name: 'WorkoutHistory' }, { key: 's', name: 'WorkoutSummary' }] };

// LOC-1115: unmount every tree when its test ends, so a mounted tree cannot slow the tests after it.
require('../../__tests__/helpers/autoUnmount').installAutoUnmount();

describe('backLabelFor: the previous route of the same stack', () => {
  test('History reached from Train reads "Train"; the summary reached from History reads "All sessions"', () => {
    expect(backLabelFor(STACK, 'h')).toBe('Train');
    expect(backLabelFor(STACK, 's')).toBe('All workouts');
  });

  test('the first route of a stack, an unknown key or no state has nothing to name: "Back"', () => {
    expect(backLabelFor(STACK, 'p')).toBe('Back');
    expect(backLabelFor(STACK, 'nope')).toBe('Back');
    expect(backLabelFor(null, 'h')).toBe('Back');
    expect(backLabelFor({}, undefined)).toBe('Back');
  });

  test('a route with no entry has no label: never its name read as words, so the control says "Back"', () => {
    expect(routeLabel('CoachingReminders')).toBe('Reminders'); // F-039: one Reminders screen under both route names
    expect(routeLabel('SettingsFaq')).toBe('Help and FAQ'); // RE-POINTED (LOC-1095 combine): LOC-872 F-045's title
    expect(routeLabel('NotARegisteredRoute')).toBeNull();
    expect(routeLabel(undefined)).toBeNull();
    expect(backLabelFor({ routes: [{ key: 'a', name: 'NotARegisteredRoute' }, { key: 'b', name: 'Plans' }] }, 'b')).toBe('Back');
  });
});

describe('every registered route has a label', () => {
  const nav = expandSharedScreens(fs.readFileSync(path.join(__dirname, '..', 'RootNavigator.js'), 'utf8'));
  const routes = [...new Set([...nav.matchAll(/<Stack\.Screen\s+name="([A-Za-z0-9]+)"/g)].map((m) => m[1]))];

  test('the navigator registers screens (the scan found them)', () => {
    expect(routes.length).toBeGreaterThan(60);
    for (const tab of ['Home', 'Plans', 'Diary', 'Progress', 'You']) expect(routes).toContain(tab);
  });

  test('every registered route has its own explicit label (no fallback derives one)', () => {
    for (const name of routes) {
      expect(Object.prototype.hasOwnProperty.call(ROUTE_LABELS, name)).toBe(true);
      expect(routeLabel(name)).toBeTruthy();
    }
  });

  test('every tab root is named by the tab bar word the person sees', () => {
    expect(routeLabel('Home')).toBe('Today');
    expect(routeLabel('Plans')).toBe('Train');
    expect(routeLabel('Diary')).toBe('Nutrition');
    expect(routeLabel('Progress')).toBe('Progress');
    expect(routeLabel('You')).toBe('Coach');
  });

  test('every explicit label names a registered route (a stale entry is a typo)', () => {
    for (const name of Object.keys(ROUTE_LABELS)) expect(routes).toContain(name);
  });

  test('the approved frames\' back labels read as approved (loc742-samples screens2a/specs.js)', () => {
    const from = (prev, next) => backLabelFor({ routes: [{ key: 'p', name: prev }, { key: 'n', name: next }] }, 'n');
    // Training considerations and Avoided movements are pushed from HowYouTrain, whose title is "Injuries and limitations"
    expect(from('HowYouTrain', 'TrainingConsiderations')).toBe('Injuries and limitations');
    expect(from('HowYouTrain', 'AvoidedMovements')).toBe('Injuries and limitations');
    // Snapshots is pushed from SettingsData, whose title is "Your data"
    expect(from('SettingsData', 'Snapshots')).toBe('Your data');
    // Share is pushed from the workout summary and from Progress photos
    expect(from('WorkoutSummary', 'ShareCard')).toBe('Workout summary');
    expect(from('ProgressPhotos', 'ShareCard')).toBe('Progress photos');
    // the pushed screens of Train and Progress
    expect(from('Plans', 'WorkoutHistory')).toBe('Train');
    expect(from('Plans', 'PlanLibrary')).toBe('Train');
    expect(from('MesocycleBuilder', 'BlockReflection')).toBe('Training blocks');
    expect(from('Progress', 'LiftProgress')).toBe('Progress');
    expect(from('LiftProgress', 'ExerciseDetail')).toBe('Lifts');
    expect(from('Progress', 'RecapStory')).toBe('Progress');
    expect(from('RecapStory', 'YearOfLifts')).toBe('Recaps');
  });

  test('the first-run screens say what the person sees: no "Pro" (the product is fully free), no raw route name', () => {
    expect(routeLabel('ProSetupComplete')).toBe('Setup complete');
    expect(routeLabel('Article9Consent')).toBe('Health and nutrition data consent');
    for (const label of Object.values(ROUTE_LABELS)) {
      expect(label).not.toMatch(/\bPro\b/);
      expect(label).not.toMatch(/[a-z][A-Z]/);
    }
  });

  // The title a screen prints, read from its source: every header component's `title` prop that is a plain string
  // (or a ternary of plain strings). A screen whose title is built at run time (a name, a gym, a meal) has none, and
  // its label is the fixed word for the kind of screen, covered by the entry test above.
  const screenOf = Object.fromEntries([...nav.matchAll(/<Stack\.Screen\s+name="([A-Za-z0-9]+)"\s+component=\{(\w+)\}/g)].map((m) => [m[1], m[2]]));
  const MODAL_ROUTES = new Set(['FoodSearch', 'AddCustomFood', 'ScanBarcode', 'ScanLabel', 'MyRecipes', 'MyMeals', 'RecipeBuilder']);
  function literalTitles(route) {
    const file = path.join(__dirname, '..', '..', 'screens', `${screenOf[route]}.js`);
    if (!fs.existsSync(file)) return [];
    const source = fs.readFileSync(file, 'utf8');
    const tags = MODAL_ROUTES.has(route)
      ? 'BackHeader|ScreenHeader|StackHeader|SettingsPage|CommunityScreen|CommunityListScreen|ModalHeader'
      : 'BackHeader|ScreenHeader|StackHeader|SettingsPage|CommunityScreen|CommunityListScreen';
    const out = new Set();
    for (const m of source.matchAll(new RegExp(`<(?:${tags})\\b[^>]*?\\btitle=(?:"([^"]*)"|\\{([^}]*(?:\\{[^}]*\\}[^}]*)*)\\})`, 'g'))) {
      if (m[1] != null) { out.add(m[1]); continue; }
      const expr = m[2];
      const literals = [...expr.matchAll(/'([^']*)'/g)].map((x) => x[1]);
      const plain = expr.replace(/'[^']*'/g, '').replace(/[\s?:()]/g, '') === '';
      if (plain) literals.forEach((l) => out.add(l));
    }
    return [...out];
  }

  test('the title scan reads the screens (it found literal titles for most routes)', () => {
    const withTitle = routes.filter((r) => literalTitles(r).length > 0);
    expect(withTitle.length).toBeGreaterThan(60);
    expect(literalTitles('HowYouTrain')).toEqual(['Injuries and limitations']);
    expect(literalTitles('SettingsWorkout')).toEqual(['Workout']);
    expect(literalTitles('ManualBuilder')).toEqual(expect.arrayContaining(['Edit plan', 'Create your own']));
  });

  test('a route\'s label is the title its screen prints: any literal header title differing from the label fails', () => {
    const wrong = [];
    for (const route of routes) {
      const titles = literalTitles(route);
      if (titles.length && !titles.includes(routeLabel(route))) wrong.push(`${route}: label "${routeLabel(route)}" is not one of ${JSON.stringify(titles)}`);
    }
    expect(wrong).toEqual([]);
  });

  test('the guard catches the defect it was written for: the old derived labels are not the printed titles', () => {
    expect(literalTitles('SettingsWorkout')).not.toContain('Settings workout');
    expect(literalTitles('ChallengeJoin')).not.toContain('Challenge join');
    expect(literalTitles('CommunityModeration')).not.toContain('Community moderation');
    expect(literalTitles('SettingsFaq')).not.toContain('Settings faq');
  });
});

describe('the shared stack header draws the label', () => {
  const mount = (el) => { let t; act(() => { t = create(el); }); return t; };
  const texts = (t) => t.root.findAllByType(Text).map((n) => [].concat(n.props.children).join(''));

  beforeEach(() => { mockNav = null; mockRoute = null; });

  test('ScreenHeader variant="stack" (History): "Train" beside the chevron, and a screen reader hears where it goes', () => {
    mockNav = { getState: () => STACK, goBack: jest.fn() };
    mockRoute = { key: 'h', name: 'WorkoutHistory' };
    const t = mount(<ScreenHeader variant="stack" title="All workouts" onBack={() => {}} />);
    expect(texts(t)).toContain('Train');
    expect(t.root.findAll((n) => n.props?.accessibilityLabel === 'Back to Train').length).toBeGreaterThan(0);
  });

  test('BackHeader (the ~60 other pushed screens) gets the same label from the same producer', () => {
    mockNav = { getState: () => STACK, goBack: jest.fn() };
    mockRoute = { key: 's', name: 'WorkoutSummary' };
    const t = mount(<BackHeader title="Workout" />);
    expect(texts(t)).toContain('All workouts');
  });

  test('outside a navigator the label is "Back" and the spoken name is "Go back"', () => {
    const t = mount(<ScreenHeader variant="stack" title="All workouts" onBack={() => {}} />);
    expect(texts(t)).toContain('Back');
    expect(t.root.findAll((n) => n.props?.accessibilityLabel === 'Go back').length).toBeGreaterThan(0);
  });

  test('a caller may name the destination itself (backLabel)', () => {
    mockNav = { getState: () => STACK };
    mockRoute = { key: 'h' };
    const t = mount(<ScreenHeader variant="stack" title="All workouts" onBack={() => {}} backLabel="Progress" />);
    expect(texts(t)).toContain('Progress');
  });

  test('the chevron is the approved BackBar\'s: 20, muted, stroke 1.7, left-pointing', () => {
    mockNav = { getState: () => STACK };
    mockRoute = { key: 'h' };
    const t = mount(<ScreenHeader variant="stack" title="All workouts" onBack={() => {}} />);
    const theme = require('../../styles/theme').resolveTheme({ redesign: true, theme: 'light' });
    const svg = t.root.findAll((n) => n.props?.width === 20 && n.props?.height === 20 && n.props?.strokeWidth === 1.7)[0];
    expect(svg).toBeTruthy();
    expect(svg.props.stroke).toBe(theme.colors.textMuted);
    expect(t.root.findAll((n) => n.props?.d === 'm15 6-6 6 6 6').length).toBeGreaterThan(0);
    const label = t.root.findAllByType(Text).find((n) => n.props.children === 'Train');
    expect([].concat(label.props.style).flat().some((st) => st && st.color === theme.colors.textMuted)).toBe(true);
  });

  test('the label is the muted link role, capped with the reading text, and never cut by a fixed width', () => {
    mockNav = { getState: () => STACK };
    mockRoute = { key: 'h' };
    const t = mount(<ScreenHeader variant="stack" title="All workouts" onBack={() => {}} />);
    const label = t.root.findAllByType(Text).find((n) => n.props.children === 'Train');
    expect(label.props.maxFontSizeMultiplier).toBe(require('../../styles/theme').fontScaleCaps.reading);
    const press = t.root.findAll((n) => n.props?.accessibilityLabel === 'Back to Train' && typeof n.props.onPress === 'function' && n.props.style)[0];
    const style = [].concat(press.props.style).reduce((a, s) => ({ ...a, ...(s || {}) }), {});
    expect(style.width).toBeUndefined();
    expect(style.minWidth).toBeGreaterThanOrEqual(44);
  });
});

describe('the header family has one back control', () => {
  test('BackHeader and ScreenHeader both draw it through StackHeader under the redesign', () => {
    const back = fs.readFileSync(path.join(__dirname, '..', '..', 'components', 'BackHeader.js'), 'utf8');
    const head = fs.readFileSync(path.join(__dirname, '..', '..', 'components', 'ScreenHeader.js'), 'utf8');
    expect(back).toMatch(/if \(t\.redesign\) return <StackHeader /);
    expect(head).toMatch(/variant === 'stack'\) return <StackHeader /);
    expect(head).toContain("import { backLabelFor } from '../navigation/backLabel';");
  });
});
