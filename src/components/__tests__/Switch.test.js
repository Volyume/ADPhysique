/**
 * The app's Switch (owner polish 18 Dec 2026): in Graphite dark on is an amber track with a graphite knob and off
 * is the #3A3A35 track with a #8A867B knob; in light (lead ruling, light audit T-001) on is an amber track with the ink knob and off is the grey track step with the muted knob.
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
  // RE-PINNED (light audit T-001): this was a pure colour-literal guard ("light uses the caller's 'x'/'y'/'z'"); light now
  // draws the two states apart (amber on, grey off) whatever the caller passes. The F-041 knob rule is kept: ON ink, OFF muted.
  test('light: on is an amber track with the ink knob, off is the grey track with the muted knob', () => {
    setAppearance('light');
    const on = inner(true);
    // RE-PINNED 19 Dec 2026 (light audit round 2, U-004): the OFF track is the 3:1 `switchOff` grey and the OFF knob is white.
    // RE-PINNED 2026-12-20 (round 8): the track is the control outline grey #7A8187 (3.6:1 on the panel).
    expect(on.trackColor).toEqual({ false: '#7A8187', true: '#F5A623' });
    expect(on.thumbColor).toBe('#191B1E');
    const off = inner(false);
    expect(off.thumbColor).toBe('#FFFFFF');
  });
});
