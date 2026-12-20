/**
 * Today's Community icon count (LOC-742 Step 4, suggestion S14), against the
 * REAL store. The count is published to the store with the Community tab's dot
 * (one derivation, unseen.js), and the badge reads that state, so it can never
 * disagree with the dot. This pins the failure the first review found: Today
 * stays mounted across tab switches, so a badge computed from the component's
 * own copy of `me` kept saying "3 new" after the person had read Activity and
 * Conversations and the dot had cleared.
 */
import { create, act } from 'react-test-renderer';

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(), notificationAsync: jest.fn(), selectionAsync: jest.fn(),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
}));
jest.mock('react-native-svg', () => {
  const React = require('react');
  const mk = (name) => (props) => React.createElement(name, props, props.children);
  return { __esModule: true, Svg: mk('Svg'), Path: mk('Path'), G: mk('G'), Circle: mk('Circle'), Rect: mk('Rect'), Line: mk('Line'), default: mk('Svg') };
});
// The hook only loads and publishes; each test publishes directly, as a settled load would.
jest.mock('../../../hooks/useCommunityMe', () => ({ __esModule: true, default: () => ({ me: {}, loading: false, error: null, refresh: jest.fn() }) }));
jest.mock('../../../navigation/navigateCrossTab', () => ({ navigateCrossTab: jest.fn() }));
jest.mock('../../../hooks/useTheme', () => ({
  __esModule: true,
  default: () => require('../../../styles/theme').resolveTheme({ redesign: true, theme: 'dark' }),
}));

const useAppStore = require('../../../store/useAppStore').default;
const { publishCommunityUnseenFromMe, setCommunityUnseen } = require('../../../lib/community/unseen');
const { hasUnseen } = require('../../../lib/community/profile');
const { TodayCommunityEntry, TodayHeaderDoors } = require('../TodayHeaderParts');

const hosts = (r, pred) => r.root.findAll((n) => typeof n.type === 'string' && pred(n));
const label = (r) => hosts(r, (n) => n.props.testID === 'community-entry')[0].props.accessibilityLabel;
const badge = (r) => hosts(r, (n) => n.props.testID === 'count-badge');
const text = (r) => hosts(r, (n) => n.type === 'Text').map((n) => [].concat(n.props.children).join('')).join('|');
const render = () => { let r; act(() => { r = create(<TodayCommunityEntry navigation={{}} />); }); return r; };

afterEach(() => { act(() => { setCommunityUnseen(false); }); });

describe('the Community count on Today', () => {
  test('nothing new: no badge and the plain label', () => {
    const r = render();
    expect(badge(r)).toHaveLength(0);
    expect(label(r)).toBe('Community');
  });

  test('a count shows in the label and the badge, and 99 and over reads 99+', () => {
    const r = render();
    act(() => { publishCommunityUnseenFromMe({ unseen_activity: 1, unseen_messages: 2 }); });
    expect(label(r)).toBe('Community, 3 new');
    expect(text(r)).toContain('3');
    act(() => { publishCommunityUnseenFromMe({ unseen_messages: 250 }); });
    expect(text(r)).toContain('99+');
  });

  test('REGRESSION: after the person reads it and the dot clears, the mounted badge clears too', () => {
    const r = render();
    act(() => { publishCommunityUnseenFromMe({ unseen_messages: 3 }); });
    expect(badge(r)).toHaveLength(1);
    // Activity or Conversations refreshes `me`: the load republishes a cleared payload.
    act(() => { publishCommunityUnseenFromMe({ unseen_activity: 0, pending_requests: 0, pending_connect_requests: 0, unseen_messages: 0 }); });
    expect(useAppStore.getState().community.unseen).toBe(false);
    expect(badge(r)).toHaveLength(0);
    expect(label(r)).toBe('Community');
  });

  test('Activity clearing the dot optimistically clears the count as well', () => {
    const r = render();
    act(() => { publishCommunityUnseenFromMe({ unseen_activity: 4 }); });
    expect(badge(r)).toHaveLength(1);
    act(() => { setCommunityUnseen(false); });
    expect(badge(r)).toHaveLength(0);
    expect(useAppStore.getState().community.count).toBe(0);
  });

  test('the dot and the count are one state for every payload', () => {
    const payloads = [{}, { unseen_activity: 1 }, { pending_requests: 2 }, { pending_connect_requests: 1 }, { unseen_messages: 7 }, { unseen_activity: 0.5 }, { unseen_activity: 'x', unseen_messages: -3 }, { unseen_activity: Infinity }];
    for (const me of payloads) {
      act(() => { publishCommunityUnseenFromMe(me); });
      const { unseen, count } = useAppStore.getState().community;
      expect(unseen).toBe(hasUnseen(me));
      expect(count > 0).toBe(unseen);
    }
  });
});

// F3-6 (N-028): the settings door beside the people icon.
describe('the settings door on Today', () => {
  test('a Settings button next to Community opens the Settings screen, with a 44 dp target', () => {
    const navigate = jest.fn();
    let r; act(() => { r = create(<TodayHeaderDoors navigation={{ navigate }} />); });
    const gear = hosts(r, (n) => n.props.testID === 'settings-entry')[0];
    expect(gear.props.accessibilityRole).toBe('button');
    expect(gear.props.accessibilityLabel).toBe('Settings');
    expect(hosts(r, (n) => n.props.testID === 'community-entry')).toHaveLength(1);
    const flat = [].concat(gear.props.style).flat().filter(Boolean).reduce((a, x) => ({ ...a, ...x }), {});
    expect(flat.minWidth).toBeGreaterThanOrEqual(44);
    expect(flat.minHeight).toBeGreaterThanOrEqual(44);
    act(() => gear.props.onPress());
    expect(navigate).toHaveBeenCalledWith('Settings');
  });
});
