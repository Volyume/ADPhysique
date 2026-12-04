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

// LOC-871 review round 2, finding 1: inside a page the own-row tint is gone, so a list row for the reader
// (a board, a roster) needs another sign. Written to FAIL on the row that dropped the tint and drew nothing.
describe('the reader\'s own row in a list inside a page', () => {
  const texts = (n) => (n == null ? '' : typeof n === 'string' ? n : Array.isArray(n) ? n.map(texts).join('|') : texts(n.children));
  const hairlines = (tree) => tree.root.findAll((n) => n.props?.style && flatStyles(n).some((s) => s.height === 0.5 || s.height === require('react-native').StyleSheet.hairlineWidth)).length;

  test('is marked with the word "You" and the spoken name says it', () => {
    const tree = render(<PersonRow person={{ ...ME, display_name: 'Rowan' }} metric="4" rank={2} days={['mon']} onPress={() => {}} />, true);
    expect(texts(tree.toJSON())).toContain('You');
    const button = tree.root.findAll((n) => n.props?.accessibilityRole === 'button' && n.props.accessibilityLabel)[0];
    expect(button.props.accessibilityLabel).toMatch(/Rowan\. You/);
  });

  test('keeps its divider, so the list has no gap', () => {
    const own = render(<PersonRow person={ME} metric="4" rank={2} onPress={() => {}} />, true);
    const other = render(<PersonRow person={{ ...ME, isYou: false }} metric="4" rank={2} onPress={() => {}} />, true);
    expect(hairlines(own)).toBe(hairlines(other));
    expect(hairlines(own)).toBeGreaterThan(0);
  });

  test('the name line wraps, so "You" drops under a long name at large text instead of being cut (clip check, 2.0x)', () => {
    const tree = render(<PersonRow person={ME} metric="4" rank={2} onPress={() => {}} />, true);
    const line = tree.root.findAll((n) => n.props?.style && flatStyles(n).some((s) => s.flexWrap === 'wrap'));
    expect(line.length).toBeGreaterThan(0);
  });

  test('another person\'s row and a titled own row ("My profile") carry no "You"', () => {
    const other = render(<PersonRow person={{ ...ME, isYou: false }} metric="4" onPress={() => {}} />, true);
    expect(texts(other.toJSON())).not.toContain('You');
    const titled = render(<PersonRow person={ME} title="My profile" onPress={() => {}} />, true);
    expect(texts(titled.toJSON())).not.toContain('You');
  });
});
