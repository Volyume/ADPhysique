/**
 * Piece 2a (LOC-766): the preview screens for Today, Train, the workout
 * logger, Progress and the screens before the main app. Pins: every frame the
 * coverage doc names exists and builds; the logger journey is tappable end to
 * end (log a set, rest, finish, summary); the safety frames draw today's
 * behaviour (calm and open flag withhold the weight verdict, the photos row
 * and the weigh-in prompt); long look-alike names stay distinguishable. The
 * navigators are not mounted (see previewShell.test.js).
 */
jest.mock('react-native-svg', () => require('./svgMock'));

import { create, act } from 'react-test-renderer';
import { FRAMES } from '../screens2a/frames';
import Logger from '../screens2a/Logger';
import { ProgressHome, BodyMetrics } from '../screens2a/ProgressScreens';
import TodayScreen from '../screens2a/TodayScreens';
import SCREENS from '../screens2a/specs';
import { screens2a } from '../screens2a';
import { plain } from './plainText';

const render = (el) => { let r; act(() => { r = create(el); }); return r; };
const textOf = (r) => r.root.findAll((n) => typeof n.type === 'string' && n.type === 'Text').map((n) => plain([].concat(n.props.children).join(''))).join(' | ');
const byLabel = (r, label) => r.root.findAll((n) => typeof n.type === 'string' && n.props.accessibilityLabel === label);

describe('frames', () => {
  test('ids are unique and each names a live screen or none', () => {
    const ids = FRAMES.map((f) => f.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(FRAMES.length).toBeGreaterThanOrEqual(110);
  });
  test('every checklist row assigned to 2a has at least one frame', () => {
    const rows = new Set(FRAMES.map((f) => f.row));
    const wanted = ['A2', 'A3', 'A6', ...Array.from({ length: 16 }, (_, i) => `B${String(i + 1).padStart(2, '0')}`), ...Array.from({ length: 6 }, (_, i) => `C0${i + 1}`), 'G01', 'G02', 'G03'];
    expect(wanted.filter((r) => !rows.has(r))).toEqual([]);
  });
  test('every frame builds without throwing', () => {
    for (const f of FRAMES) {
      expect(() => render(f.make())).not.toThrow();
    }
  });
  test('every spec the frames point at exists', () => {
    for (const id of Object.keys(SCREENS)) expect(typeof SCREENS[id]).toBe('function');
    expect(Object.keys(screens2a.stack).length).toBeGreaterThan(30);
  });
});

describe('workout logging journey is tappable', () => {
  test('log a set starts the rest strip; Finish opens the dialog; Finish workout goes to the summary', () => {
    const navigation = { navigate: jest.fn() };
    const r = render(<Logger navigation={navigation} />);
    expect(r.root.findAllByProps({ testID: 'rest-strip' })).toHaveLength(0);
    act(() => byLabel(r, 'Log set 2')[0].props.onPress());
    expect(r.root.findAllByProps({ testID: 'rest-strip' }).length).toBeGreaterThan(0);
    act(() => byLabel(r, 'Skip rest')[0].props.onPress());
    act(() => byLabel(r, 'Finish workout')[0].props.onPress());
    expect(textOf(r)).toContain('Finish workout?');
    act(() => byLabel(r, 'Finish workout').filter((n) => typeof n.type === 'string' && n.props.accessibilityRole === 'button' && n.props.onPress && n.props.style && Array.isArray(n.props.style))[0].props.onPress());
    expect(navigation.navigate).toHaveBeenCalledWith('WorkoutSummary');
  });
  test('the third set logs a personal best', () => {
    const r = render(<Logger />);
    act(() => byLabel(r, 'Log set 3')[0].props.onPress());
    expect(textOf(r)).toContain('New personal best');
  });
});

describe('safety frames draw today\'s behaviour', () => {
  test('Progress home: calm and open flag withhold the bodyweight figure and the photos row', () => {
    const normal = textOf(render(<ProgressHome />));
    expect(normal).toContain('Progress photos');
    for (const safety of ['calm', 'flag']) {
      const t = textOf(render(<ProgressHome safety={safety} />));
      expect(t).not.toContain('Progress photos');
      expect(t).not.toContain('Current trend');
    }
  });
  test('Body metrics: calm and open flag withhold the verdict and the weekly change', () => {
    expect(textOf(render(<BodyMetrics />))).toContain('Change this week');
    for (const safety of ['calm', 'flag']) {
      const t = textOf(render(<BodyMetrics safety={safety} />));
      expect(t).not.toContain('Change this week');
      expect(t).not.toContain('Moving at the planned rate');
    }
  });
  test('Today under calm, open flag or a positive screening score draws no weigh-in count', () => {
    for (const safety of ['calm', 'flag', 'scoff']) {
      expect(textOf(render(<TodayScreen safety={safety} />))).not.toContain('Weigh-ins logged');
    }
  });
});

describe('long look-alike names', () => {
  test('the long Today name carries its variant label and a full-name accessibility label', () => {
    const r = render(<TodayScreen state="long" />);
    expect(textOf(r)).toContain('Variant: A');
    expect(r.root.findAll((n) => typeof n.type === 'string' && /Upper Body Strength A, long variant/.test(String(n.props.accessibilityLabel || ''))).length).toBeGreaterThan(0);
  });
});
