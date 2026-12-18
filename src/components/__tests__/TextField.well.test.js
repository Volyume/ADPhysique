/**
 * TextField `well` (D221 visual law V9, lane 2B). Pins: the well is a
 * `background` fill, a 1 dp `borderSubtle` edge, `radius.md`, 44 dp tall, and
 * a 1 dp `primary` ring while focused; absent the prop, the field is
 * unchanged for every other caller (surface2, 1.5 dp `border`, 50 dp).
 */
// Pins the LIGHT palette's values: applied before the modules below are built (owner order 18 Dec 2026).
import '../../__tests__/helpers/lightAppearance';
import { create, act } from 'react-test-renderer';
// D104-1 phase 2b (2026-10-09): Text/TextInput are the house primitives
import TextInput from '../TextInput';

import TextField from '../TextField';
import ComposerInput from '../community/ComposerInput';
import { resolveTheme, radius } from '../../styles/theme';

// Redesign flag on (4.0.0): one light palette, read from the live theme (the
// static `colors` singleton is the retired dark palette). The exact new-look
// values are also pinned below: white field, ink focus ring, #E7E8E9 edge.
const colors = resolveTheme({ appearance: 'light', theme: 'dark' }).colors;

function render(el) {
  let tree;
  act(() => { tree = create(el); });
  return tree;
}
const flat = (style) => [].concat(style).flat(3).filter(Boolean).reduce((a, s) => ({ ...a, ...s }), {});

describe('the well', () => {
  test('is background fill, a 1 dp control-outline edge (3:1, F-365), radius.md and 48 dp tall (F-012)', () => {
    const tree = render(<TextField well value="" onChangeText={() => {}} accessibilityLabel="x" />);
    const style = flat(tree.root.findByType(TextInput).parent.props.style);
    expect(style.backgroundColor).toBe(colors.background);
    expect(style.backgroundColor).toBe('#FFFFFF');
    // LOC-861: the well's edge is the control outline, not the 1.2:1 hairline (F-365).
    expect(style.borderColor).toBe(colors.border);
    expect(style.borderWidth).toBe(1);
    expect(style.borderRadius).toBe(radius.md);
    expect(style.minHeight).toBe(48);
  });

  test('shows a 1 dp primary ring while focused', () => {
    const tree = render(<TextField well value="" onChangeText={() => {}} accessibilityLabel="x" />);
    act(() => { tree.root.findByType(TextInput).props.onFocus({}); });
    const style = flat(tree.root.findByType(TextInput).parent.props.style);
    expect(style.borderColor).toBe(colors.primary);
    expect(style.borderColor).toBe('#191B1E');
    expect(style.borderWidth).toBe(1);
  });

  test('without the prop the field is as it was', () => {
    const tree = render(<TextField value="" onChangeText={() => {}} accessibilityLabel="x" />);
    const style = flat(tree.root.findByType(TextInput).parent.props.style);
    expect(style.backgroundColor).toBe(colors.surface2);
    expect(style.backgroundColor).toBe('#E7E8E9');
    expect(style.borderWidth).toBe(1.5);
    expect(style.minHeight).toBe(50);
  });

  test('ComposerInput passes it through', () => {
    const tree = render(<ComposerInput well value="" onChangeText={() => {}} accessibilityLabel="Message" />);
    const style = flat(tree.root.findByType(TextInput).parent.props.style);
    expect(style.backgroundColor).toBe(colors.background);
  });
});
