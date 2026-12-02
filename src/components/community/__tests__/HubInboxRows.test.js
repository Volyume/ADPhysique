/**
 * HubInboxRows and HubSegments (LOC-742 Step 9; review item 32, S14).
 *
 * Messages and Notifications are two LABELLED rows, the S14 mark rides on them
 * only when something is new, and a count of zero draws nothing at all. The
 * Groups segment gets an ink dot the same way. Rendered against the REAL
 * components with the redesign palette (the same `useTheme` override the Step 2
 * suite uses).
 */
import { create, act } from 'react-test-renderer';
import { Dimensions } from 'react-native';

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
jest.mock('@expo/vector-icons/Ionicons', () => () => null);
jest.mock('../../../hooks/useTheme', () => ({
  __esModule: true,
  default: () => require('../../../styles/theme').resolveTheme({ redesign: true, theme: 'dark' }),
}));

const HubInboxRows = require('../HubInboxRows').default;
const HubSegments = require('../HubSegments').default;
const { dotPosition } = require('../HubSegments');
const { inboxMarks } = require('../../../lib/community/hubDisplay');

const hosts = (r, pred) => r.root.findAll((n) => typeof n.type === 'string' && pred(n));
const textOf = (r) => hosts(r, (n) => n.type === 'Text').map((n) => [].concat(n.props.children).join('')).join(' | ');
const render = (el) => { let r; act(() => { r = create(el); }); return r; };

function rows(marks) {
  const onMessages = jest.fn();
  const onNotifications = jest.fn();
  const r = render(<HubInboxRows marks={marks} onMessages={onMessages} onNotifications={onNotifications} />);
  return { r, onMessages, onNotifications };
}

describe('HubInboxRows', () => {
  test('both rows are labelled in words, not icons', () => {
    const { r } = rows(inboxMarks({}));
    expect(textOf(r)).toBe('Messages | Notifications');
    expect(hosts(r, (n) => n.props.accessibilityLabel === 'Messages')).not.toHaveLength(0);
    expect(hosts(r, (n) => n.props.accessibilityLabel === 'Notifications')).not.toHaveLength(0);
  });

  test('count at zero: nothing is drawn, no badge and no dot', () => {
    const { r } = rows(inboxMarks({ messagesUnread: 0, activityNew: false }));
    expect(hosts(r, (n) => n.props.testID === 'count-badge')).toHaveLength(0);
    expect(textOf(r)).not.toMatch(/\b0\b/);
    expect(JSON.stringify(r.toJSON())).not.toMatch(/"borderRadius":4/); // the Dot is an 8 px circle: none is drawn
  });

  test('unread messages: a count on Messages and its spoken label says so', () => {
    const { r } = rows(inboxMarks({ messagesUnread: 3 }));
    expect(textOf(r)).toContain('3');
    expect(hosts(r, (n) => n.props.accessibilityLabel === 'Messages, 3 unread')).not.toHaveLength(0);
    expect(hosts(r, (n) => n.props.accessibilityLabel === 'Notifications')).not.toHaveLength(0);
  });

  test('new activity: a dot on Notifications (no number) and its spoken label says so', () => {
    const { r } = rows(inboxMarks({ activityNew: true }));
    expect(hosts(r, (n) => n.props.testID === 'count-badge')).toHaveLength(0);
    expect(hosts(r, (n) => n.props.accessibilityLabel === 'Notifications, new activity')).not.toHaveLength(0);
    expect(hosts(r, (n) => n.props.accessibilityLabel === 'Messages')).not.toHaveLength(0);
    // The probe the zero test uses really does see a dot when there is one.
    expect(JSON.stringify(r.toJSON())).toMatch(/"borderRadius":4/);
  });

  test('a big count is capped at 99+', () => {
    const { r } = rows(inboxMarks({ messagesUnread: 140 }));
    expect(textOf(r)).toContain('99+');
  });

  test('the rows open Messages and Notifications', () => {
    const { r, onMessages, onNotifications } = rows(inboxMarks({}));
    act(() => { hosts(r, (n) => n.props.accessibilityLabel === 'Messages')[0].props.onPress(); });
    act(() => { hosts(r, (n) => n.props.accessibilityLabel === 'Notifications')[0].props.onPress(); });
    expect(onMessages).toHaveBeenCalledTimes(1);
    expect(onNotifications).toHaveBeenCalledTimes(1);
  });

  test('every row is at least 48 dp tall', () => {
    const { r } = rows(inboxMarks({}));
    const flat = (n) => [].concat(n.props.style).flat(3).filter(Boolean).reduce((a, s) => Object.assign(a, s), {});
    const pressables = hosts(r, (n) => n.props.accessibilityRole === 'button');
    expect(pressables.length).toBeGreaterThan(0);
    for (const p of pressables) expect(flat(p).minHeight).toBeGreaterThanOrEqual(48);
  });
});

describe('HubSearchRow', () => {
  const { HubSearchRow } = require('../HubInboxRows');
  test('one labelled Search row that opens Search', () => {
    const onPress = jest.fn();
    const r = render(<HubSearchRow onPress={onPress} />);
    expect(textOf(r)).toBe('Search Community');
    act(() => { hosts(r, (n) => n.props.accessibilityLabel === 'Search Community')[0].props.onPress(); });
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});

describe('HubSegments: the dot follows the switch it sits on', () => {
  test('the gap the dot assumes is the gap SegmentedControl draws', () => {
    const fs = require('fs');
    const path = require('path');
    const src = fs.readFileSync(path.join(__dirname, '..', '..', 'SegmentedControl.js'), 'utf8');
    // LOC-861: the row draws its gap from the one exported constant HubSegments re-exports, so the
    // two cannot differ; the row must still read that constant, not a number of its own.
    expect(/designRow:\s*\{[^}]*\bgap:\s*SEGMENT_GAP\b/.test(src)).toBe(true);
    expect(require('../HubSegments').SEGMENT_GAP).toBe(require('../../SegmentedControl').SEGMENT_GAP);
  });
});

describe('HubSegments: the S14 dot on a segment', () => {
  const OPTIONS = (dot) => [
    { label: 'Feed', value: 'feed' }, { label: 'People', value: 'people' },
    { label: 'Groups', value: 'groups', dot }, { label: 'You', value: 'you' },
  ];
  const mount = (dot) => {
    const r = render(<HubSegments options={OPTIONS(dot)} value="feed" onChange={() => {}} accessibilityLabel="Community sections" />);
    // The row's own width, as the phone would report it.
    act(() => { r.root.findAll((n) => typeof n.props.onLayout === 'function')[0].props.onLayout({ nativeEvent: { layout: { width: 360 } } }); });
    return r;
  };
  const dots = (r) => hosts(r, (n) => n.props.pointerEvents === 'none');

  test('four labelled segments, and no dot at zero', () => {
    const r = mount(false);
    expect(textOf(r)).toBe('Feed | People | Groups | You');
    expect(dots(r)).toHaveLength(0);
  });

  test('a segment with news carries one dot, and the label stays its plain word', () => {
    const r = mount(true);
    expect(dots(r)).toHaveLength(1);
    expect(textOf(r)).toBe('Feed | People | Groups | You');
  });

  test('the dot sits after the end of its label, inside its own segment, and clear of the next', () => {
    const at = dotPosition({ index: 2, count: 4, rowWidth: 360, labelWidth: 48 });
    const segment = (360 - 3 * 3) / 4;
    const start = 2 * (segment + 3);
    expect(at.left).toBeGreaterThan(start + segment / 2);
    expect(at.left + 8).toBeLessThanOrEqual(start + segment);
  });

  test('a label wider than its segment keeps the dot inside the segment', () => {
    const at = dotPosition({ index: 0, count: 4, rowWidth: 200, labelWidth: 400 });
    expect(at.left + 8).toBeLessThanOrEqual((200 - 9) / 4);
  });

  test('the dot follows the text size: a larger label puts it further right', () => {
    const small = dotPosition({ index: 2, count: 4, rowWidth: 400, labelWidth: 40 });
    const large = dotPosition({ index: 2, count: 4, rowWidth: 400, labelWidth: 60 });
    expect(large.left).toBeGreaterThan(small.left);
  });

  test('segments capped at the chrome size: the dot is drawn at 2.0x text without moving off the row', () => {
    const orig = Dimensions.get;
    Dimensions.get = (k) => ({ ...orig(k), width: 360, fontScale: 2 });
    try {
      const r = mount(true);
      const [d] = dots(r);
      const flat = [].concat(d.props.style).flat(3).filter(Boolean).reduce((a, s) => Object.assign(a, s), {});
      expect(flat.left).toBeLessThan(360);
      expect(flat.left).toBeGreaterThan(0);
    } finally { Dimensions.get = orig; }
  });
});
