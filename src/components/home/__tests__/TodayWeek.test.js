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
    const r = render(<TodayWeekStats sessions={{ value: '2 of 4', label: 'Workouts', ring: [2, 4] }} weighIns={{ done: 3, of: 5 }} onViewProgress={onView} />);
    expect(text(r)).toContain('Your week');
    expect(text(r)).toContain('2 of 4');
    expect(text(r)).toContain('3 of 5');
    expect(hosts(r, (n) => n.props.testID === 'today-week-sessions')[0].props.accessibilityLabel).toBe('2 of 4. Workouts');
    expect(hosts(r, (n) => n.props.testID === 'today-week-weighIns')[0].props.accessibilityLabel).toBe('3 of 5. Days weighed');
    act(() => hosts(r, (n) => n.props.accessibilityLabel === 'View progress')[0].props.onPress());
    expect(onView).toHaveBeenCalled();
  });

  test('no weigh-ins ring when it is not handed over (every withheld state)', () => {
    const r = render(<TodayWeekStats sessions={{ value: '1 of 3', label: 'Workouts', ring: [1, 3] }} weighIns={null} onViewProgress={() => {}} />);
    expect(hosts(r, (n) => n.props.testID === 'today-week-weighIns')).toHaveLength(0);
    expect(text(r)).not.toMatch(/Weigh-ins/);
    expect(hosts(r, (n) => n.props.testID === 'today-week-sessions')).toHaveLength(1);
  });

  test('nothing to show draws nothing; with no plan the calendar count is drawn with no "of N" (LOC-1163)', () => {
    expect(render(<TodayWeekStats sessions={null} weighIns={null} onViewProgress={() => {}} />).toJSON()).toBeNull();
    const r = render(<TodayWeekStats sessions={{ value: '3', label: 'Workouts this week', ring: null }} weighIns={null} onViewProgress={() => {}} />);
    expect(JSON.stringify(r.toJSON())).toContain('Workouts this week');
    expect(JSON.stringify(r.toJSON())).not.toContain(' of ');
  });

  test('at large text the two figures stack, one per row, so neither is squeezed', () => {
    const r = withWindow(360, 2, () => render(<TodayWeekStats sessions={{ value: '2 of 4', label: 'Workouts', ring: [2, 4] }} weighIns={{ done: 3, of: 5 }} onViewProgress={() => {}} />));
    const cells = hosts(r, (n) => /^today-week-/.test(n.props.testID || '') && n.props.testID !== 'today-week');
    const flat = (n) => [].concat(n.props.style).flat(Infinity).reduce((a, x) => ({ ...a, ...(x || {}) }), {});
    expect(cells).toHaveLength(2);
    for (const c of cells) expect(flat(c).flexBasis).toBe('100%');
  });
});

describe('Coaching (D2)', () => {
  test('Latest review is a title and a date; Next check-in is the countdown; both open their destination', () => {
    const a = jest.fn(); const b = jest.fn();
    const r = render(<TodayCoaching latestReview={{ date: 'Mon 23 Nov', onPress: a }} nextCheckIn={{ countdown: 'In 3 days', onPress: b }} />);
    expect(text(r)).toBe('Coaching|Latest review|Mon 23 Nov|Next check\u2011in|In 3 days');
    act(() => hosts(r, (n) => n.props.testID === 'today-latest-review')[0].props.onPress());
    act(() => hosts(r, (n) => n.props.testID === 'today-next-checkin')[0].props.onPress());
    expect(a).toHaveBeenCalled();
    expect(b).toHaveBeenCalled();
  });

  test('each row appears only when there is something to say', () => {
    expect(render(<TodayCoaching latestReview={null} nextCheckIn={null} />).toJSON()).toBeNull();
    const r = render(<TodayCoaching latestReview={null} nextCheckIn={{ countdown: 'Check-in is open', onPress: () => {} }} />);
    expect(text(r)).toBe('Coaching|Next check\u2011in|Check\u2011in is open');
    // F-127: the plain row until the check-in is flagged open; then it carries its own "Check in" action.
    expect(hosts(r, (n) => n.props.testID === 'today-checkin-action')).toHaveLength(0);
    const open = render(<TodayCoaching latestReview={null} nextCheckIn={{ countdown: 'Check-in is open', open: true, onPress: () => {} }} />);
    expect(text(open)).toBe('Coaching|Next check\u2011in|Check\u2011in is open|Check in');
    const pressed = jest.fn();
    const action = render(<TodayCoaching latestReview={null} nextCheckIn={{ countdown: 'Check-in is open', open: true, onPress: pressed }} />);
    act(() => hosts(action, (n) => n.props.testID === 'today-checkin-action')[0].props.onPress());
    expect(pressed).toHaveBeenCalledTimes(1);
  });
});
