import { create, act } from 'react-test-renderer';
import { Pressable } from 'react-native';
import { touchTarget } from '../../styles/layout';
import ConsentCheckboxRow from '../ConsentCheckboxRow';

jest.mock('@expo/vector-icons/Ionicons', () => () => null);

describe('ConsentCheckboxRow', () => {
  test('renders as an accessible checkbox and calls onPress', () => {
    const onPress = jest.fn();
    const tree = create(
      <ConsentCheckboxRow
        checked={false}
        onPress={onPress}
        label="I consent"
        accessibilityLabel="Consent checkbox"
      />,
    );

    const row = tree.root.findByType(Pressable);
    expect(row.props.accessibilityLabel).toBe('Consent checkbox');
    expect(row.props.accessibilityRole).toBe('checkbox');
    expect(row.props.accessibilityState).toEqual({ checked: false, disabled: false });

    act(() => row.props.onPress());
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  test('reports checked and disabled state without firing disabled presses', () => {
    const onPress = jest.fn();
    const tree = create(
      <ConsentCheckboxRow
        checked
        disabled
        onPress={onPress}
        label="I consent"
      />,
    );

    const row = tree.root.findByType(Pressable);
    expect(row.props.accessibilityLabel).toBe('I consent');
    expect(row.props.disabled).toBe(true);
    expect(row.props.accessibilityState).toEqual({ checked: true, disabled: true });
    expect(row.props.onPress).toBeUndefined();
  });

  // Kit pass 2, finding 5: the box and its words sit on one row, and the whole row is at least 48 dp tall.
  test('lays the box and the label side by side on a 48 dp row', () => {
    const tree = create(<ConsentCheckboxRow checked={false} onPress={() => {}} label="I consent" size="md" />);
    const row = tree.root.findByType(Pressable);
    const flat = Object.assign({}, ...[].concat(row.props.style).flat(Infinity).filter((x) => x && typeof x === 'object'));
    expect(flat.flexDirection).toBe('row');
    expect(flat.alignItems).toBe('center');
    expect(flat.minHeight).toBeGreaterThanOrEqual(touchTarget.minimum);
  });

  test('supports the larger card presentation used by Article 9 consent', () => {
    const tree = create(
      <ConsentCheckboxRow
        checked
        onPress={() => {}}
        label="I agree to Volyume using my health and nutrition data to coach me."
        variant="card"
        size="md"
      />,
    ).toJSON();

    expect(JSON.stringify(tree)).toContain('I agree to Volyume');
  });
});
