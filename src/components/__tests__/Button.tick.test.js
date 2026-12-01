/**
 * F-370 (ported from LOC-398 60e99d6a4, Button.tick.test.js): the selection
 * tick follows the ACTION, not the visual tier. No existing haptic is removed.
 *
 * The tick was pinned on the primary and emphatic variants. Demoting a button
 * that ticked to a quieter variant silently removed its tick. Button now takes
 * a `tick` prop: undefined follows the variant (primary and emphatic tick);
 * true ticks on any variant; false is silent on any variant. Every call site
 * whose variant changed tier carries the value its earlier behaviour had.
 *
 * On main the only such site is the Today weigh-in "Save weight" button, which
 * is `primary` (ticks) with the redesign off and `secondary` with it on. A
 * static scan of every <Button> at the pre-redesign base 942a44e0d against
 * main found no other literal or conditional variant that lost its tick.
 */
import { create, act } from 'react-test-renderer';
import * as Haptics from 'expo-haptics';
import fs from 'fs';
import path from 'path';

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
  selectionAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
}));

import Button from '../Button';

function press(props) {
  Haptics.selectionAsync.mockClear();
  const onPress = jest.fn();
  let tree;
  act(() => { tree = create(<Button title="Go" onPress={onPress} {...props} />); });
  act(() => tree.root.findByProps({ accessibilityRole: 'button' }).props.onPress());
  expect(onPress).toHaveBeenCalledTimes(1);
  return Haptics.selectionAsync.mock.calls.length;
}

describe('the Button tick prop', () => {
  test('with no tick prop the primary and emphatic tick and every other variant is silent', () => {
    expect(press({})).toBe(1);
    expect(press({ variant: 'primary' })).toBe(1);
    expect(press({ variant: 'emphatic' })).toBe(1);
    for (const variant of ['secondary', 'tertiary', 'outline', 'destructive']) expect(press({ variant })).toBe(0);
  });

  test('tick keeps the earlier tick on a button that is now a secondary or tertiary choice', () => {
    expect(press({ variant: 'secondary', tick: true })).toBe(1);
    expect(press({ variant: 'tertiary', tick: true })).toBe(1);
    expect(press({ variant: 'outline', tick: true })).toBe(1);
  });

  test('tick={false} keeps a button silent on the main variant, so no new haptic appears', () => {
    expect(press({ variant: 'primary', tick: false })).toBe(0);
    expect(press({ tick: false })).toBe(0);
  });
});

const read = (f) => fs.readFileSync(path.join(__dirname, '..', '..', '..', f), 'utf8');

describe('the call site whose tier changed carries its earlier tick', () => {
  test('Today weigh-in "Save weight" ticks in both looks', () => {
    const src = read('src/components/TodayStrip.js');
    const at = src.indexOf("title={t.redesign ? 'Save weight' : 'Log'}");
    expect(at).toBeGreaterThan(-1);
    const element = src.slice(at, src.indexOf('/>', at));
    expect(element).toMatch(/variant=\{t\.redesign \? 'secondary' : 'primary'\}/);
    expect(element).toMatch(/^\s*tick\s*$/m);
  });

  test('Button.js no longer claims the variant alone owns the tick', () => {
    const src = read('src/components/Button.js');
    expect(src).toMatch(/const ticks = tick === undefined \?/);
    expect(src).not.toMatch(/const handlePress = onPress && \(v === VARIANTS\.primary/);
  });
});
