/**
 * A tertiary text action that hugs its label sits on the page side (LOC-871 review round 2, finding 3).
 *
 * The approved TextAction has no fill, no outline and no horizontal padding; the production tertiary Button
 * padded its (invisible) box by 16 dp, so a standalone one started 16 dp off the page side and its caller paid
 * that back with a negative margin, a local button style. The Button now carries no side padding on a bare
 * text action (redesign, tertiary, not full width) and makes the side up in its touch area. Written to FAIL
 * on the old Button. Every other variant and a full-width tertiary keep their padding.
 *
 * Review round 3: the side slop must never reach a neighbour. Text actions are grouped in rows at the smallest
 * gap the scale allows between siblings (spacing.sm), and the first version gave each one a side slop of its
 * whole former padding (12 dp at sm, 16 at md), which crossed that gap and, on Android, made the end of one
 * label open the next action. The slop is now half the smallest gap, so two neighbours meet and never overlap.
 */
import { create, act } from 'react-test-renderer';

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(), notificationAsync: jest.fn(), selectionAsync: jest.fn(),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
}));
jest.mock('../../hooks/useTheme', () => ({
  __esModule: true,
  default: () => require('../../styles/theme').resolveTheme({ redesign: true, theme: 'dark' }),
}));

const Button = require('../Button').default;
const { TEXT_ACTION_SIDE_SLOP } = require('../Button');
const { spacing } = require('../../styles/theme');

const flat = (node) => [].concat(node.props.style).flat(3).filter(Boolean);
function button(props) {
  let tree;
  act(() => { tree = create(<Button title="Go" onPress={() => {}} {...props} />); });
  return tree.root.findByProps({ accessibilityRole: 'button' });
}
const padX = (node) => flat(node).reduce((p, s) => (s.paddingHorizontal !== undefined ? s.paddingHorizontal : p), undefined);

describe('a bare text action', () => {
  test('a tertiary that hugs its label has no side padding and a wider touch area', () => {
    const b = button({ variant: 'tertiary', size: 'sm', fullWidth: false });
    expect(padX(b)).toBe(0);
    expect(b.props.hitSlop.left).toBeGreaterThan(0);
    expect(b.props.hitSlop.right).toBeGreaterThan(0);
  });

  test.each(['sm', 'md', 'lg'])('size %s: two neighbours at the smallest sibling gap never overlap in touch area', (size) => {
    const b = button({ variant: 'tertiary', size, fullWidth: false });
    expect(TEXT_ACTION_SIDE_SLOP).toBe(spacing.sm / 2);
    expect(b.props.hitSlop.left).toBe(TEXT_ACTION_SIDE_SLOP);
    expect(b.props.hitSlop.right).toBe(TEXT_ACTION_SIDE_SLOP);
    // my right slop plus the next one's left slop fit inside the gap between the two labels
    expect(b.props.hitSlop.right + b.props.hitSlop.left).toBeLessThanOrEqual(spacing.sm);
  });

  test('a full-width tertiary and the other variants keep their padding', () => {
    expect(padX(button({ variant: 'tertiary', size: 'sm' }))).toBeGreaterThan(0);
    expect(padX(button({ variant: 'secondary', size: 'sm', fullWidth: false }))).toBeGreaterThan(0);
    expect(padX(button({ variant: 'primary', fullWidth: false }))).toBeGreaterThan(0);
  });
});

// 26 Dec 2026: the saved meal's "Save" was page ink on an ink fill, in both looks.
test('a filled button keeps the ink made for its fill, whatever textStyle says; an unfilled one may be recoloured', () => {
  const inkOf = (variant) => {
    let tree;
    act(() => { tree = create(<Button title="Save" variant={variant} onPress={() => {}} textStyle={{ color: 'hotpink' }} />); });
    const text = tree.root.findAll((n) => n.type === 'Text' && [].concat(n.props.children).includes('Save'))[0];
    return require('react-native').StyleSheet.flatten(text.props.style).color;
  };
  expect(inkOf('primary')).not.toBe('hotpink');
  expect(inkOf('destructive')).not.toBe('hotpink');
  expect(inkOf('secondary')).toBe('hotpink');
});
