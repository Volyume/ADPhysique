/**
 * CommunityHeaderButton, Today's people icon (LOC-742 Step 3, decision D232).
 * Only rendered with the redesign flag on (HomeScreen), since Community is off
 * the tab bar then. Pins, against the real component:
 *   - a press opens Community's ROOT through the cross-tab helper (the visit is
 *     then the existing screen_viewed event from "Home", the D3 measure);
 *   - something new is a dot, nothing at zero (S14), and the spoken label says
 *     so, so the dot is never the only signal;
 *   - it is the approved CommunityEntry: a bare 24 icon with no box or fill, in
 *     a target of at least the design's minimum hit area (redesignTokens.hit.min,
 *     48 on Android and 44 on iOS) made by the slop, so the header keeps its
 *     height; and it reads as a button;
 *   - the dot is ink, never amber (amber is the marker only).
 */
import { create, act } from 'react-test-renderer';

jest.mock('../../../store/useAppStore', () => ({ __esModule: true, default: jest.fn() }));
jest.mock('../../../lib/haptics', () => ({ selection: jest.fn() }));

import useAppStore from '../../../store/useAppStore';
import CommunityHeaderButton from '../CommunityHeaderButton';

function setUnseen(unseen) {
  const state = { community: { unseen } };
  useAppStore.mockImplementation((sel) => sel(state));
}
function makeNav() {
  const parent = { navigate: jest.fn(), getState: jest.fn(() => ({ routes: [] })), dispatch: jest.fn() };
  return { parent, navigation: { getParent: () => parent } };
}
const button = (tree) => tree.root.find((n) => n.type === 'Pressable' && n.props.accessibilityRole === 'button');
const dots = (tree) => tree.root.findAll((n) => typeof n.type === 'string' && n.props.pointerEvents === 'none');

test('a press opens the Community root through the cross-tab helper', async () => {
  setUnseen(false);
  const { parent, navigation } = makeNav();
  const tree = create(<CommunityHeaderButton navigation={navigation} />);
  await act(async () => { button(tree).props.onPress(); });
  expect(parent.navigate).toHaveBeenCalledWith('CommunityTab', { screen: 'Community', initial: false });
});

test('nothing new: no dot, plain label', () => {
  setUnseen(false);
  const tree = create(<CommunityHeaderButton navigation={makeNav().navigation} />);
  expect(dots(tree)).toHaveLength(0);
  expect(button(tree).props.accessibilityLabel).toBe('Community');
});

test('something new: one dot, and the label says so', () => {
  setUnseen(true);
  const tree = create(<CommunityHeaderButton navigation={makeNav().navigation} />);
  expect(dots(tree)).toHaveLength(1);
  expect(button(tree).props.accessibilityLabel).toBe('Community, something new');
});

const flat = (style) => Object.assign({}, ...[].concat(style).flat(Infinity).filter(Boolean));

test('the approved CommunityEntry: a bare 24 icon, no fill, in a target of at least the design minimum', () => {
  setUnseen(false);
  const { redesignTokens } = require('../../../styles/theme');
  const tree = create(<CommunityHeaderButton navigation={makeNav().navigation} />);
  const props = button(tree).props;
  const style = flat(props.style);
  expect(style.width).toBe(24);
  expect(style.height).toBe(24);
  expect(style.backgroundColor).toBeUndefined();
  expect(style.borderRadius).toBeUndefined();
  expect(style.width + props.hitSlop.left + props.hitSlop.right).toBeGreaterThanOrEqual(redesignTokens.hit.min);
  expect(style.height + props.hitSlop.top + props.hitSlop.bottom).toBeGreaterThanOrEqual(redesignTokens.hit.min);
  expect(redesignTokens.hit.min).toBeGreaterThanOrEqual(44);
});

test('the dot is ink, not amber', () => {
  setUnseen(true);
  // The component reads the LIVE theme (flag on: the one light palette, ink
  // #191B1E), not the static dark-palette `colors` singleton.
  const { resolveTheme, colors: staticColors } = require('../../../styles/theme');
  const live = resolveTheme({}).colors;
  const tree = create(<CommunityHeaderButton navigation={makeNav().navigation} />);
  const dot = dots(tree)[0];
  const bg = flat(dot.props.style).backgroundColor;
  expect(bg).toBe(live.textPrimary);
  expect(bg).not.toBe(live.marker);
  expect(bg).not.toBe(staticColors.marker);
});
