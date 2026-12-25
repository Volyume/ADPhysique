/**
 * NavRow.test.js
 *
 * What this suite pins and why (register D214, build lane 5 of the Progress
 * elevation): NavRow and NavGroup were YouScreen's local components. They moved
 * verbatim into src/components/NavRow.js so the Volume heatmap's "Volume
 * targets" door (and the Progress doors) read the same row. A move is only safe
 * if the behaviour every consumer leans on survives it, so this pins exactly
 * that: the row's label is its spoken label, a tap fires the house selection
 * haptic and then the caller's handler (R9, D70), the sub line is optional, and
 * a row with no handler stays inert rather than throwing.
 */
import { create, act } from 'react-test-renderer';
import { NavRow, NavGroup } from '../NavRow';
import * as haptics from '../../lib/haptics';

jest.mock('@expo/vector-icons/Ionicons', () => 'Ionicons');
// PressableCard animates on the UI thread (Reanimated); here it is a host node
// so the props NavRow hands it (the spoken label, the press handler) can be read.
jest.mock('../PressableCard', () => ({ __esModule: true, default: 'PressableCard' }));
jest.mock('../../lib/haptics', () => ({ selection: jest.fn() }));

function flattenText(node) {
  if (node == null) return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(flattenText).join('');
  return flattenText(node.children);
}

function render(element) {
  let tree;
  act(() => { tree = create(element); });
  return tree;
}

beforeEach(() => { jest.clearAllMocks(); });

describe('NavRow (shared from YouScreen, D214 lane 5)', () => {
  test('the label is the spoken label, and the sub line prints under it', () => {
    const tree = render(
      <NavGroup>
        <NavRow icon="stats-chart-outline" label="Volume targets" sub="How many sets each muscle gets each week." onPress={() => {}} />
      </NavGroup>,
    );
    const card = tree.root.findByType('PressableCard');
    // RE-ANCHORED (lead, D214 rule 3 landing fix): the spoken label carries the
    // sub line too, so a gate such as "N sessions to go" is read aloud.
    expect(card.props.accessibilityLabel).toBe('Volume targets. How many sets each muscle gets each week.');
    const text = flattenText(tree.toJSON());
    expect(text).toContain('Volume targets');
    expect(text).toContain('How many sets each muscle gets each week.');
  });

  test('a tap fires the selection haptic, then the handler', () => {
    const onPress = jest.fn();
    const order = [];
    haptics.selection.mockImplementation(() => order.push('haptic'));
    onPress.mockImplementation(() => order.push('press'));
    const tree = render(<NavRow icon="barbell-outline" label="Open" onPress={onPress} />);
    act(() => { tree.root.findByType('PressableCard').props.onPress(); });
    expect(order).toEqual(['haptic', 'press']);
  });

  test('the sub line is optional', () => {
    const tree = render(<NavRow icon="barbell-outline" label="Only a label" onPress={() => {}} />);
    expect(flattenText(tree.toJSON())).toBe('Only a label');
  });

  test('a row with no handler is inert, never a throw and never a haptic', () => {
    const tree = render(<NavRow icon="barbell-outline" label="Inert" />);
    const card = tree.root.findByType('PressableCard');
    expect(card.props.onPress).toBeUndefined();
    expect(haptics.selection).not.toHaveBeenCalled();
  });

  // 25 Dec 2026: on the phone a shut row looked like an open one, so the look is pinned, not only the prop.
  test('a disabled row draws its label and chevron at half strength, and an open one does not', () => {
    const drawnAt = (disabled) => {
      const tree = render(<NavGroup><NavRow first label="Why?" disabled={disabled} onPress={() => {}} /></NavGroup>);
      const card = tree.root.findByType('PressableCard');
      expect(!!card.props.disabled).toBe(disabled);
      const strength = (match) => {
        let by = 1;
        for (let n = card.findAll(match)[0]; n && n !== card; n = n.parent) {
          if (typeof n.type === 'string') by *= [n.props.style].flat(Infinity).filter(Boolean).reduce((o, x) => x.opacity ?? o, 1);
        }
        return by;
      };
      return [strength((n) => n.children.includes('Why?')), strength((n) => n.props.name === 'chevron')];
    };
    expect(drawnAt(true)).toEqual([0.5, 0.5]);
    expect(drawnAt(false)).toEqual([1, 1]);
  });

  // Round 7 (LQ6-004, 2026-12-20): a named row clamps its name to `labelLines` at normal text and wraps whole at large text.
  test('labelLines clamps the name at normal text and not at large text', () => {
    const RN = require('react-native');
    const lines = (scale) => {
      const spy = jest.spyOn(RN, 'useWindowDimensions').mockReturnValue({ width: 412, height: 900, scale: 2, fontScale: scale });
      const tree = render(<NavRow label="Barbell Bench Press & Barbell Row (Bent Over)" labelLines={2} onPress={() => {}} />);
      const out = tree.root.findAll((n) => typeof n.props.children === 'string' && n.props.children.includes('Barbell Bench')).map((n) => n.props.numberOfLines);
      spy.mockRestore();
      return out;
    };
    expect(lines(1)).toContain(2);
    expect(lines(2).filter((v) => v != null)).toEqual([]);
  });

  // Usability round two (X10-004): a row that opens in place draws the disclosure chevron, down closed and up open.
  test('an expanded row draws chevron-down closed, chevron-up open, and a plain door keeps the forward chevron', () => {
    const icons = (el) => render(el).root.findAll((n) => n.type === 'Ionicons' || (n.props && typeof n.props.name === 'string' && /chevron/.test(n.props.name))).map((n) => n.props.name);
    const names = (el) => [...new Set(icons(el))];
    expect(names(<NavRow label="Show more" expanded={false} onPress={() => {}} />)).toEqual(['chevron-down']);
    expect(names(<NavRow label="Show less" expanded onPress={() => {}} />)).toEqual(['chevron-up']);
    expect(names(<NavRow label="Door" onPress={() => {}} />)).toEqual(['chevron']);
    const card = render(<NavRow label="Show more" expanded={false} onPress={() => {}} />).root.findByType('PressableCard');
    expect(card.props.accessibilityState).toEqual({ expanded: false });
  });
});
