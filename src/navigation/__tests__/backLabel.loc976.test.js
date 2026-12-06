/**
 * LOC-976 D10: a pushed screen's back control says where it goes ("< Train"), not a bare chevron.
 *
 * The render check of LOC-881 (pass 2) found History's back control was a bare chevron where the approved frame reads
 * "< Train". The header family (StackHeader, which BackHeader and ScreenHeader variant="stack" both draw) had no
 * label at all, so no pushed screen said where it led. The label comes from the previous route of the stack the
 * screen sits in, through `backLabelFor`, so every pushed screen gets it from the one producer. This suite pins:
 *   - the label function (previous route's screen name, "Back" when there is none);
 *   - that every route RootNavigator registers has a label, and none reads as a raw route name;
 *   - the real StackHeader, mounted with a navigator state, draws the label beside the chevron and names it for a
 *     screen reader, and draws "Back" with no navigator;
 *   - that the header family has no second place that draws a back control without it.
 */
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

describe('backLabelFor: the previous route of the same stack', () => {
  test('History reached from Train reads "Train"; the summary reached from History reads "All sessions"', () => {
    expect(backLabelFor(STACK, 'h')).toBe('Train');
    expect(backLabelFor(STACK, 's')).toBe('All sessions');
  });

  test('the first route of a stack, an unknown key or no state has nothing to name: "Back"', () => {
    expect(backLabelFor(STACK, 'p')).toBe('Back');
    expect(backLabelFor(STACK, 'nope')).toBe('Back');
    expect(backLabelFor(null, 'h')).toBe('Back');
    expect(backLabelFor({}, undefined)).toBe('Back');
  });

  test('a route with no entry is its name read as words, never blank and never CamelCase', () => {
    expect(routeLabel('CoachingReminders')).toBe('Coaching reminders');
    expect(routeLabel('SettingsFaq')).toBe('Settings faq');
    expect(routeLabel(undefined)).toBeNull();
  });
});

describe('every registered route has a label', () => {
  const nav = fs.readFileSync(path.join(__dirname, '..', 'RootNavigator.js'), 'utf8');
  const routes = [...new Set([...nav.matchAll(/<Stack\.Screen\s+name="([A-Za-z0-9]+)"/g)].map((m) => m[1]))];

  test('the navigator registers screens (the scan found them)', () => {
    expect(routes.length).toBeGreaterThan(60);
    for (const tab of ['Home', 'Plans', 'Diary', 'Progress', 'You']) expect(routes).toContain(tab);
  });

  test('no route label is empty or a raw route name (no CamelCase run)', () => {
    for (const name of routes) {
      const label = routeLabel(name);
      expect(label).toBeTruthy();
      expect(label).not.toMatch(/[a-z][A-Z]/);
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
});

describe('the shared stack header draws the label', () => {
  const mount = (el) => { let t; act(() => { t = create(el); }); return t; };
  const texts = (t) => t.root.findAllByType(Text).map((n) => [].concat(n.props.children).join(''));

  beforeEach(() => { mockNav = null; mockRoute = null; });

  test('ScreenHeader variant="stack" (History): "Train" beside the chevron, and a screen reader hears where it goes', () => {
    mockNav = { getState: () => STACK, goBack: jest.fn() };
    mockRoute = { key: 'h', name: 'WorkoutHistory' };
    const t = mount(<ScreenHeader variant="stack" title="All sessions" onBack={() => {}} />);
    expect(texts(t)).toContain('Train');
    expect(t.root.findAll((n) => n.props?.accessibilityLabel === 'Back to Train').length).toBeGreaterThan(0);
  });

  test('BackHeader (the ~60 other pushed screens) gets the same label from the same producer', () => {
    mockNav = { getState: () => STACK, goBack: jest.fn() };
    mockRoute = { key: 's', name: 'WorkoutSummary' };
    const t = mount(<BackHeader title="Session" />);
    expect(texts(t)).toContain('All sessions');
  });

  test('outside a navigator the label is "Back" and the spoken name is "Go back"', () => {
    const t = mount(<ScreenHeader variant="stack" title="All sessions" onBack={() => {}} />);
    expect(texts(t)).toContain('Back');
    expect(t.root.findAll((n) => n.props?.accessibilityLabel === 'Go back').length).toBeGreaterThan(0);
  });

  test('a caller may name the destination itself (backLabel)', () => {
    mockNav = { getState: () => STACK };
    mockRoute = { key: 'h' };
    const t = mount(<ScreenHeader variant="stack" title="All sessions" onBack={() => {}} backLabel="Progress" />);
    expect(texts(t)).toContain('Progress');
  });

  test('the label is the muted link role, capped with the reading text, and never cut by a fixed width', () => {
    mockNav = { getState: () => STACK };
    mockRoute = { key: 'h' };
    const t = mount(<ScreenHeader variant="stack" title="All sessions" onBack={() => {}} />);
    const label = t.root.findAllByType(Text).find((n) => n.props.children === 'Train');
    expect(label.props.maxFontSizeMultiplier).toBe(require('../../styles/theme').fontScaleCaps.reading);
    const press = t.root.findAll((n) => n.props?.accessibilityLabel === 'Back to Train' && typeof n.props.onPress === 'function')[0];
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
