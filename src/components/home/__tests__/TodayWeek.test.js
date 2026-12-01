/**
 * "Your week" and "Coaching" on the redesigned Today (LOC-742 Step 4; CEO
 * ruling C2 and D2 on LOC-825). Pins the parts; the gates that decide whether
 * the weigh-ins ring is handed over at all (calm mode, an open flag, a failed
 * read, a positive screening score) are pinned through the real HomeScreen in
 * HomeScreen.redesign.test.js.
 */
import { create, act } from 'react-test-renderer';
import { Dimensions } from 'react-native';

jest.mock('react-native-svg', () => {
  const React = require('react');
  const mk = (name) => (props) => React.createElement(name, props, props.children);
  return { __esModule: true, Svg: mk('Svg'), Path: mk('Path'), G: mk('G'), Circle: mk('Circle'), Rect: mk('Rect'), Line: mk('Line'), default: mk('Svg') };
});
jest.mock('expo-haptics', () => ({ impactAsync: jest.fn(), notificationAsync: jest.fn(), selectionAsync: jest.fn(), ImpactFeedbackStyle: {}, NotificationFeedbackType: {} }));
jest.mock('../../../store/useAppStore', () => ({ __esModule: true, default: (sel) => sel({ accessibility: { reduceMotion: true } }) }));
jest.mock('../../../hooks/useTheme', () => ({
  __esModule: true,
  default: () => require('../../../styles/theme').resolveTheme({ redesign: true, theme: 'dark' }),
}));

const { TodayWeekStats, TodayCoaching } = require('../TodayWeek');

const render = (el) => { let r; act(() => { r = create(el); }); return r; };
const hosts = (r, pred) => r.root.findAll((n) => typeof n.type === 'string' && pred(n));
const text = (r) => hosts(r, (n) => n.type === 'Text').map((n) => [].concat(n.props.children).join('')).join('|');
function withWindow(width, fontScale, fn) {
  const orig = Dimensions.get;
  Dimensions.get = (k) => ({ ...orig(k), width, fontScale });
  try { return fn(); } finally { Dimensions.get = orig; }
}

describe('Your week (C2)', () => {
  test('both rings, each a labelled figure, with the link to Progress', () => {
    const onView = jest.fn();
    const r = render(<TodayWeekStats sessions={{ done: 2, of: 4 }} weighIns={{ done: 3, of: 5 }} onViewProgress={onView} />);
    expect(text(r)).toContain('Your week');
    expect(text(r)).toContain('2 of 4');
    expect(text(r)).toContain('3 of 5');
    expect(hosts(r, (n) => n.props.testID === 'today-week-sessions')[0].props.accessibilityLabel).toBe('Workouts done, 2 of 4');
    expect(hosts(r, (n) => n.props.testID === 'today-week-weighIns')[0].props.accessibilityLabel).toBe('Weigh-ins logged, 3 of 5');
    act(() => hosts(r, (n) => n.props.accessibilityLabel === 'View progress')[0].props.onPress());
    expect(onView).toHaveBeenCalled();
  });

  test('no weigh-ins ring when it is not handed over (every withheld state)', () => {
    const r = render(<TodayWeekStats sessions={{ done: 1, of: 3 }} weighIns={null} onViewProgress={() => {}} />);
    expect(hosts(r, (n) => n.props.testID === 'today-week-weighIns')).toHaveLength(0);
    expect(text(r)).not.toMatch(/Weigh-ins/);
    expect(hosts(r, (n) => n.props.testID === 'today-week-sessions')).toHaveLength(1);
  });

  test('nothing to show draws nothing, and a week with no planned sessions has no sessions ring', () => {
    expect(render(<TodayWeekStats sessions={null} weighIns={null} onViewProgress={() => {}} />).toJSON()).toBeNull();
    expect(render(<TodayWeekStats sessions={{ done: 0, of: 0 }} weighIns={null} onViewProgress={() => {}} />).toJSON()).toBeNull();
  });

  test('at large text the two figures stack, one per row, so neither is squeezed', () => {
    const r = withWindow(360, 2, () => render(<TodayWeekStats sessions={{ done: 2, of: 4 }} weighIns={{ done: 3, of: 5 }} onViewProgress={() => {}} />));
    const cells = hosts(r, (n) => /^today-week-/.test(n.props.testID || '') && n.props.testID !== 'today-week');
    const flat = (n) => [].concat(n.props.style).flat(Infinity).reduce((a, x) => ({ ...a, ...(x || {}) }), {});
    expect(cells).toHaveLength(2);
    for (const c of cells) expect(flat(c).flexBasis).toBe('100%');
  });
});

describe('Coaching (D2)', () => {
  test('Latest review is a title and a date; Next check-in is the countdown; both open their destination', () => {
    const a = jest.fn(); const b = jest.fn();
    const r = render(<TodayCoaching latestReview={{ date: 'Mon 23 Nov', onPress: a }} nextCheckIn={{ countdown: '3 days to your next check-in', onPress: b }} />);
    expect(text(r)).toBe('Coaching|Latest review|Mon 23 Nov|Next check-in|3 days to your next check-in');
    act(() => hosts(r, (n) => n.props.testID === 'today-latest-review')[0].props.onPress());
    act(() => hosts(r, (n) => n.props.testID === 'today-next-checkin')[0].props.onPress());
    expect(a).toHaveBeenCalled();
    expect(b).toHaveBeenCalled();
  });

  test('each row appears only when there is something to say', () => {
    expect(render(<TodayCoaching latestReview={null} nextCheckIn={null} />).toJSON()).toBeNull();
    const r = render(<TodayCoaching latestReview={null} nextCheckIn={{ countdown: 'Check-in is today', onPress: () => {} }} />);
    expect(text(r)).toBe('Coaching|Next check-in|Check-in is today');
  });
});
