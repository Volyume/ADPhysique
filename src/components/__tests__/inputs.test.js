/**
 * Mount + behaviour tests for the shared input primitives SearchBar, Chip,
 * and Stepper. These are additive (not yet adopted by screens); the tests
 * lock their contract before rollout.
 */
import { create, act } from 'react-test-renderer';
import { ActivityIndicator, TextInput, View } from 'react-native';

import SearchBar from '../SearchBar';
import TextField from '../TextField';
import Chip from '../Chip';
import Stepper from '../Stepper';
import { resolveTheme, fontScaleCaps } from '../../styles/theme';
import { fontFamily } from '../../styles/fontFamily';

// Flag on: the component reads the LIVE light palette, so the expected colours come
// from the same live resolver rather than the static dark export.
const { colors } = resolveTheme({});

describe('SearchBar', () => {
  test('renders the placeholder as the input a11y label', () => {
    let tree;
    act(() => { tree = create(<SearchBar value="" onChangeText={() => {}} placeholder="Search foods" />); });
    const input = tree.root.findByProps({ accessibilityLabel: 'Search foods' });
    expect(input).toBeTruthy();
  });

  test('supports an explicit accessibility label', () => {
    let tree;
    act(() => {
      tree = create(
        <SearchBar
          value=""
          onChangeText={() => {}}
          placeholder="Search exercises"
          accessibilityLabel="Search lifts"
        />,
      );
    });
    expect(tree.root.findByProps({ accessibilityLabel: 'Search lifts' })).toBeTruthy();
  });

  test('clear button only shows when there is a value, and clears', () => {
    const onChangeText = jest.fn();
    let empty;
    act(() => { empty = create(<SearchBar value="" onChangeText={onChangeText} />); });
    expect(empty.root.findAllByProps({ accessibilityLabel: 'Clear search' }).length).toBe(0);

    let filled;
    act(() => { filled = create(<SearchBar value="oats" onChangeText={onChangeText} />); });
    const clear = filled.root.findByProps({ accessibilityLabel: 'Clear search' });
    act(() => clear.props.onPress());
    expect(onChangeText).toHaveBeenCalledWith('');
  });

  test('onClear override is used when provided', () => {
    const onClear = jest.fn();
    const onChangeText = jest.fn();
    let tree;
    act(() => { tree = create(<SearchBar value="x" onChangeText={onChangeText} onClear={onClear} />); });
    act(() => tree.root.findByProps({ accessibilityLabel: 'Clear search' }).props.onPress());
    expect(onClear).toHaveBeenCalled();
    expect(onChangeText).not.toHaveBeenCalled();
  });

  test('loading state shows the spinner instead of the clear button', () => {
    let tree;
    act(() => { tree = create(<SearchBar value="rice" onChangeText={() => {}} loading />); });
    expect(tree.root.findAllByType(ActivityIndicator).length).toBe(1);
    expect(tree.root.findAllByProps({ accessibilityLabel: 'Clear search' }).length).toBe(0);
  });

  test('input font is at least 16 (no iOS zoom)', () => {
    let tree;
    act(() => { tree = create(<SearchBar value="" onChangeText={() => {}} />); });
    const input = tree.root.findByProps({ accessibilityLabel: 'Search' });
    const flat = Array.isArray(input.props.style) ? Object.assign({}, ...input.props.style) : input.props.style;
    expect(flat.fontSize).toBeGreaterThanOrEqual(16);
    expect(flat.fontFamily).toBe(fontFamily.regular);
  });
});

describe('TextField', () => {
  test('renders label and forwards input changes', () => {
    const onChangeText = jest.fn();
    let tree;
    act(() => {
      tree = create(<TextField label="First name" value="" onChangeText={onChangeText} />);
    });
    const input = tree.root.findByType(TextInput);
    expect(input.props.accessibilityLabel).toBe('First name');
    act(() => input.props.onChangeText('Allan'));
    expect(onChangeText).toHaveBeenCalledWith('Allan');
  });

  test('input font is at least 16 and uses theme foreground colour', () => {
    let tree;
    act(() => {
      tree = create(<TextField label="Email" value="" onChangeText={() => {}} />);
    });
    const input = tree.root.findByType(TextInput);
    const flat = Array.isArray(input.props.style) ? Object.assign({}, ...input.props.style) : input.props.style;
    expect(flat.fontSize).toBeGreaterThanOrEqual(16);
    expect(flat.color).toBe(colors.textPrimary);
  });

  test('focus and blur callbacks are preserved', () => {
    const onFocus = jest.fn();
    const onBlur = jest.fn();
    let tree;
    act(() => {
      tree = create(<TextField label="Notes" value="" onChangeText={() => {}} onFocus={onFocus} onBlur={onBlur} />);
    });
    const input = tree.root.findByType(TextInput);
    act(() => input.props.onFocus({ nativeEvent: {} }));
    act(() => input.props.onBlur({ nativeEvent: {} }));
    expect(onFocus).toHaveBeenCalledTimes(1);
    expect(onBlur).toHaveBeenCalledTimes(1);
  });
});

describe('Chip', () => {
  test('fires onPress', () => {
    const onPress = jest.fn();
    let tree;
    act(() => { tree = create(<Chip label="Build muscle" onPress={onPress} />); });
    // The host Pressable carries onPress; grab the deepest matching node.
    const nodes = tree.root.findAllByProps({ accessibilityRole: 'button' });
    const pressable = nodes.find(n => typeof n.props.onPress === 'function');
    act(() => pressable.props.onPress());
    expect(onPress).toHaveBeenCalled();
  });

  test('renders its label', () => {
    const tree = create(<Chip label="Cut" onPress={() => {}} />).toJSON();
    expect(JSON.stringify(tree)).toContain('Cut');
  });

  test('disabled blocks press', () => {
    let tree;
    act(() => { tree = create(<Chip label="x" disabled onPress={() => {}} />); });
    const nodes = tree.root.findAllByProps({ accessibilityRole: 'button' });
    expect(nodes.some(n => n.props.disabled === true)).toBe(true);
  });

  test('reflects selected via accessibilityState', () => {
    let tree;
    act(() => { tree = create(<Chip label="x" selected onPress={() => {}} />); });
    const nodes = tree.root.findAllByProps({ accessibilityRole: 'button' });
    expect(nodes.length).toBeGreaterThan(0);
    expect(nodes.some(n => n.props.accessibilityState?.selected === true)).toBe(true);
  });

  test('uses checked state for radio single-select groups', () => {
    let tree;
    act(() => { tree = create(<Chip label="Mon" accessibilityRole="radio" selected onPress={() => {}} />); });
    const nodes = tree.root.findAllByProps({ accessibilityRole: 'radio' });
    expect(nodes.length).toBeGreaterThan(0);
    expect(nodes.some(n => n.props.accessibilityState?.checked === true)).toBe(true);
    expect(nodes.some(n => n.props.accessibilityState?.selected === true)).toBe(false);
  });

  // D156 (quick full-body session, lead ruling 2026-09-11): a multi-select
  // checkbox group needs the same {checked} shape as a radio group, not
  // {selected} - checkbox and radio both carry `checked`.
  test('uses checked state for checkbox multi-select groups', () => {
    let tree;
    act(() => { tree = create(<Chip label="Kettlebells" accessibilityRole="checkbox" selected onPress={() => {}} />); });
    const nodes = tree.root.findAllByProps({ accessibilityRole: 'checkbox' });
    expect(nodes.length).toBeGreaterThan(0);
    expect(nodes.some(n => n.props.accessibilityState?.checked === true)).toBe(true);
    expect(nodes.some(n => n.props.accessibilityState?.selected === true)).toBe(false);
  });

  test('supports explicit accessibility labels and label style overrides', () => {
    let tree;
    act(() => {
      tree = create(
        <Chip
          label="Vegan"
          selected
          accessibilityLabel="Diet preference Vegan"
          labelStyle={{ textAlign: 'center' }}
          selectedLabelStyle={{ color: 'red' }}
          onPress={() => {}}
        />,
      );
    });
    expect(tree.root.findByProps({ accessibilityLabel: 'Diet preference Vegan' })).toBeTruthy();
    expect(JSON.stringify(tree.toJSON())).toContain('red');
  });

  // AX-05 (launch accessibility audit, 2026-07-12): Chip used to default
  // maxFontSizeMultiplier to 1.3, silently re-capping text EP-14 had already
  // uncapped everywhere else, and its ~36dp default geometry missed the
  // 44dp touch-target minimum. Both are fixed at the primitive; this proves
  // it at render time (Chip.a11y.guard.test.js pins the same facts at
  // source level for the ~49 call sites that can't all be mounted here).
  test('meets the 44dp minimum touch target at default text size', () => {
    let tree;
    act(() => { tree = create(<Chip label="Cut" onPress={() => {}} />); });
    const pressable = tree.root
      .findAllByProps({ accessibilityRole: 'button' })
      .find(n => typeof n.props.onPress === 'function');
    const flat = Object.assign({}, ...[].concat(pressable.props.style).filter(Boolean));
    expect(flat.minHeight).toBeGreaterThanOrEqual(44);
  });

  test('label carries the reading cap from the theme table under the redesign (D104-1, LOC-976 D8), and still wraps at a long label', () => {
    let tree;
    const longLabel = 'A longer chip label than usual, the kind Dynamic Type at 200% produces';
    act(() => { tree = create(<Chip label={longLabel} onPress={() => {}} />); });
    const label = tree.root.findByProps({ children: longLabel });
    // D104-1 (Campaign 27 phase 2b): the cap is read from the table, never an
    // inline literal; a caller may pass its own. LOC-976 (D8): the redesign chip
    // draws the kit's `label` role, capped at the reading value (the legacy path
    // keeps the chrome value; chipContainer.loc976.guard.test.js pins both).
    expect(label.props.maxFontSizeMultiplier).toBe(fontScaleCaps.reading);
    // No forced numberOfLines either: the label is free to wrap/grow at a
    // large multiplier instead of being clipped/truncated.
    expect(label.props.numberOfLines).toBeUndefined();
  });
});

describe('Stepper', () => {
  test('holdToRepeat: a hold steps from the value on screen until it is let go, and stops at the limit', () => {
    jest.useFakeTimers();
    try {
      let tree;
      let now = 8;
      const draw = () => <Stepper value={now} onChange={onChange} min={5} max={12} label="reps" holdToRepeat />;
      const onChange = jest.fn((v) => { now = v; });
      act(() => { tree = create(draw()); });
      const less = tree.root.findAll((n) => n.props.accessibilityLabel === 'Decrease reps' && typeof n.props.onLongPress === 'function')[0];
      act(() => { less.props.onLongPress(); });
      const beat = () => { act(() => { jest.advanceTimersByTime(160); }); act(() => { tree.update(draw()); }); };
      beat(); beat();
      expect(now).toBe(6);
      act(() => { less.props.onPressOut(); });
      beat();
      expect(now).toBe(6);
      act(() => { less.props.onLongPress(); });
      beat(); beat(); beat();
      expect(now).toBe(5);
      expect(onChange).toHaveBeenCalledTimes(3);
    } finally { jest.useRealTimers(); }
  });

  test('increments and decrements by step, clamped to range', () => {
    const onChange = jest.fn();
    let tree;
    act(() => { tree = create(<Stepper value={5} onChange={onChange} min={0} max={10} step={1} label="sets" />); });
    const inc = tree.root.findByProps({ accessibilityLabel: 'Increase sets' });
    const dec = tree.root.findByProps({ accessibilityLabel: 'Decrease sets' });
    act(() => inc.props.onPress());
    expect(onChange).toHaveBeenLastCalledWith(6);
    act(() => dec.props.onPress());
    expect(onChange).toHaveBeenLastCalledWith(4);
  });

  test('disables minus at min and plus at max', () => {
    let atMin;
    act(() => { atMin = create(<Stepper value={0} onChange={() => {}} min={0} max={10} />); });
    expect(atMin.root.findByProps({ accessibilityLabel: 'Decrease value' }).props.disabled).toBe(true);
    expect(atMin.root.findByProps({ accessibilityLabel: 'Increase value' }).props.disabled).toBe(false);

    let atMax;
    act(() => { atMax = create(<Stepper value={10} onChange={() => {}} min={0} max={10} />); });
    expect(atMax.root.findByProps({ accessibilityLabel: 'Increase value' }).props.disabled).toBe(true);
  });

  test('formatValue overrides the display', () => {
    const tree = create(
      <Stepper value={7} onChange={() => {}} formatValue={(v) => `${v}:00`} />
    ).toJSON();
    expect(JSON.stringify(tree)).toContain('7:00');
  });

  test('supports compact sizing and explicit accessibility labels', () => {
    let tree;
    act(() => {
      tree = create(
        <Stepper
          value={90}
          onChange={() => {}}
          min={30}
          max={600}
          step={15}
          size="compact"
          formatValue={(v) => `${v}s`}
          decreaseLabel="Decrease rest for bench press"
          increaseLabel="Increase rest for bench press"
          valueLabel="Rest 90s"
        />,
      );
    });

    expect(tree.root.findByProps({ accessibilityLabel: 'Decrease rest for bench press' })).toBeTruthy();
    expect(tree.root.findByProps({ accessibilityLabel: 'Increase rest for bench press' })).toBeTruthy();
    expect(tree.root.findByProps({ accessibilityLabel: 'Rest 90s' })).toBeTruthy();
  });

  // AX-15 (launch accessibility audit, 2026-07-12) made the compact 30x34dp
  // button reach 44dp with an 8dp hit slop and matching row padding. F-028
  // (LOC-870) draws the compact button at the 48dp touch minimum instead, so the
  // target does not depend on a hit slop, which RN clips to the parent's bounds.
  // This proves the real effective target: the drawn box plus any hit slop is at
  // least 48 in both axes, and the box alone already is (no reliance on slop).
  // (Stepper.a11y.guard.test.js pins the same facts at source level.)
  test('compact button is drawn at 48dp, so its target does not rely on hit slop (F-028)', () => {
    let tree;
    act(() => {
      tree = create(
        <Stepper
          value={90}
          onChange={() => {}}
          min={30}
          max={600}
          step={15}
          size="compact"
          label="rest"
          decreaseLabel="Decrease rest"
          increaseLabel="Increase rest"
        />,
      );
    });

    const decBtn = tree.root.findByProps({ accessibilityLabel: 'Decrease rest' });
    const flatBtn = Object.assign({}, ...[].concat(decBtn.props.style).filter(Boolean));
    const hitSlop = decBtn.props.hitSlop || { top: 0, bottom: 0, left: 0, right: 0 };

    // The drawn box is the 48dp minimum in both axes, on its own.
    expect(flatBtn.width).toBeGreaterThanOrEqual(48);
    expect(flatBtn.height).toBeGreaterThanOrEqual(48);
    // And so is the effective target, box plus any hit slop.
    expect(flatBtn.width + hitSlop.left + hitSlop.right).toBeGreaterThanOrEqual(48);
    expect(flatBtn.height + hitSlop.top + hitSlop.bottom).toBeGreaterThanOrEqual(48);
    // No default slop is applied for the compact size any more.
    expect(decBtn.props.hitSlop).toBeUndefined();

    // The row carries no padding and no outline: a borderless surface fill.
    const row = tree.root.findByType(View);
    const flatRow = Object.assign({}, ...[].concat(row.props.style).flat(Infinity).filter(Boolean));
    expect(flatRow.padding).toBeUndefined();
    expect(flatRow.borderWidth).toBeUndefined();
  });
});
