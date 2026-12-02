/**
 * The shared selection controls used by both the onboarding wizard and the
 * coached builder (H8 unification). Smoke tests: they render their options and
 * fire the right value on press.
 */
import { create, act } from 'react-test-renderer';
import OptionCard from '../OptionCard';
import SegmentedControl from '../SegmentedControl';

function press(node) {
  act(() => node.props.onPress());
}

// LOC-861 (F-331): the segments and the card are the shared `Press` now, not TouchableOpacity, so they are
// found by what they are (a named control with a handler), not by the component they happen to be built on.
const isControl = (n) => typeof n.props.onPress === 'function' && n.props.accessibilityLabel && n.props.accessibilityRole && n.props.accessibilityState != null;
// The shared press is built from nested components that all carry the same props; take the outermost of each.
const controls = (tree) => tree.root.findAll((n) => typeof n.type !== 'string' && isControl(n) && !(n.parent && isControl(n.parent)));
const segments = (tree) => controls(tree).filter((n) => n.props.accessibilityRole === 'radio');
const card = (tree) => segments(tree)[0];

describe('SegmentedControl', () => {
  const options = [
    { label: '45 min', value: 45 },
    { label: '60 min', value: 60 },
    { label: '75 min', value: 75 },
  ];

  test('renders one segment per option', () => {
    const tree = create(<SegmentedControl options={options} value={60} onChange={() => {}} />);
    expect(segments(tree)).toHaveLength(3);
  });

  test('pressing a segment reports its value', () => {
    const onChange = jest.fn();
    const tree = create(<SegmentedControl options={options} value={60} onChange={onChange} />);
    press(segments(tree)[2]);
    expect(onChange).toHaveBeenCalledWith(75);
  });

  test('the selected segment is flagged for accessibility', () => {
    const tree = create(<SegmentedControl options={options} value={60} onChange={() => {}} />);
    const selected = segments(tree).filter(n => n.props.accessibilityState?.checked === true);
    expect(selected).toHaveLength(1);
    expect(selected[0].props.accessibilityLabel).toBe('60 min');
    expect(selected[0].props.accessibilityState.selected).toBeUndefined();
  });
});

describe('OptionCard', () => {
  test('fires onPress when tapped', () => {
    const onPress = jest.fn();
    const tree = create(
      <OptionCard icon="trophy-outline" label="Advanced" detail="3 to 5 years" active={false} onPress={onPress} />,
    );
    press(card(tree));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  test('reports selected state for accessibility when active', () => {
    const tree = create(
      <OptionCard icon="trophy-outline" label="Advanced" detail="3 to 5 years" active onPress={() => {}} />,
    );
    expect(card(tree).props.accessibilityState.selected).toBe(true);
  });
});
