/**
 * PersonRow on the kit page (LOC-871 review, finding 3, pair 04 "You").
 *
 * Pins: inside a Page the reader's own row ("My profile") is a plain row, with no tint and no negative-margin
 * bleed (a tinted box that runs past the page side is neither the borderless panel nor a hairline row); outside
 * a Page it keeps the tint it always had. `chevron` draws the decorative open-this chevron inside the row's one
 * accessible element, so the row stays ONE pressable named by its words (a chevron passed as `trailing` split
 * the tree into an `accessible={false}` pressable and an inner View that could not be pressed). `avatarSize`
 * draws the 48 dp avatar of the approved row. Written to FAIL on the old row.
 */
import { create, act } from 'react-test-renderer';

jest.mock('@expo/vector-icons/Ionicons', () => () => null);
jest.mock('../../../store/useAppStore', () => ({
  __esModule: true,
  default: (sel) => sel({ user: { id: 'u1' }, accessibility: { reduceMotion: true } }),
}));

import PersonRow from '../PersonRow';
import Icon from '../../Icon';
import { PageSideContext } from '../../Page';

const ME = { display_name: 'Rowan', handle: 'rowan_lifts', isYou: true };
const flatStyles = (node) => [].concat(node.props.style).flat(3).filter(Boolean);
const hasTint = (tree) => tree.root.findAll((n) => n.props?.accessibilityRole === 'button')
  .some((n) => flatStyles(n).some((s) => s.backgroundColor));
const hasBleed = (tree) => tree.root.findAll((n) => n.props?.accessibilityRole === 'button')
  .some((n) => flatStyles(n).some((s) => s.marginHorizontal < 0));

function render(el, inPage) {
  let tree;
  act(() => { tree = create(inPage ? <PageSideContext.Provider value={24}>{el}</PageSideContext.Provider> : el); });
  return tree;
}

describe('PersonRow on the kit page', () => {
  test('the reader\'s own row has no tint and no bleed inside a page, and keeps both outside one', () => {
    const inside = render(<PersonRow person={ME} title="My profile" onPress={() => {}} />, true);
    expect(hasTint(inside)).toBe(false);
    expect(hasBleed(inside)).toBe(false);
    const outside = render(<PersonRow person={ME} title="My profile" onPress={() => {}} />, false);
    expect(hasTint(outside)).toBe(true);
  });

  test('chevron keeps the row one accessible pressable', () => {
    const tree = render(<PersonRow person={ME} title="My profile" subtitle="@rowan_lifts" chevron onPress={() => {}} />, true);
    const buttons = tree.root.findAll((n) => n.props?.accessibilityRole === 'button' && n.props.accessibilityLabel);
    expect(buttons.length).toBeGreaterThan(0);
    expect(buttons.every((b) => b.props.accessible !== false)).toBe(true);
    expect(buttons[0].props.accessibilityLabel).toContain('My profile');
    expect(typeof buttons[0].props.onPress).toBe('function');
    // the chevron is drawn inside that pressable
    expect(buttons[0].findAll((n) => n.type === Icon && n.props.name === 'chevron')).toHaveLength(1);
  });

  test('avatarSize draws the 48 dp avatar', () => {
    const tree = render(<PersonRow person={ME} title="My profile" avatarSize={48} onPress={() => {}} />, true);
    const wraps = tree.root.findAll((n) => n.props?.style && flatStyles(n).some((s) => s.width === 48 && s.height === 48));
    expect(wraps.length).toBeGreaterThan(0);
  });
});
