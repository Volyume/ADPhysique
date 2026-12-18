/**
 * The app's Switch (owner polish 18 Dec 2026): in Graphite dark on is an amber track with a graphite knob and off
 * is the #3A3A35 track with a #8A867B knob; in light the colours the caller passes are used, unchanged.
 */
import { Switch as RNSwitch } from 'react-native';
import { create, act } from 'react-test-renderer';
import useAppStore from '../../store/useAppStore';
import { applyAccessibility } from '../../styles/theme';
import Switch from '../Switch';

function inner(value) {
  let tree;
  act(() => { tree = create(<Switch value={value} onValueChange={() => {}} trackColor={{ false: 'x', true: 'y' }} thumbColor="z" />); });
  return tree.root.findAllByType(RNSwitch)[0].props;
}
const setAppearance = (appearance) => {
  applyAccessibility({ appearance });
  useAppStore.setState({ accessibility: { ...useAppStore.getState().accessibility, appearance } });
};

describe('Switch', () => {
  afterEach(() => setAppearance('dark'));
  test('dark on: amber track, graphite knob', () => {
    setAppearance('dark');
    const p = inner(true);
    expect(p.trackColor.true).toBe('#F5A623');
    expect(p.thumbColor).toBe('#1B1B19');
  });
  test('dark off: #3A3A35 track, #8A867B knob', () => {
    setAppearance('dark');
    const p = inner(false);
    expect(p.trackColor.false).toBe('#3A3A35');
    expect(p.thumbColor).toBe('#8A867B');
  });
  test('light keeps the colours the caller passes', () => {
    setAppearance('light');
    const p = inner(true);
    expect(p.trackColor).toEqual({ false: 'x', true: 'y' });
    expect(p.thumbColor).toBe('z');
  });
});
