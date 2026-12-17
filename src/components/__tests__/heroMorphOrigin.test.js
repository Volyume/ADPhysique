/**
 * Shared-element transitions, item 15 / D31
 * (docs/ux-world-class-audit-2026-07-09/DECISIONS-2026-07-09.md).
 *
 * Two pieces are pinned here:
 *  1. PressableCard's origin-aware measure API (onPressWithLayout /
 *     onLongPressWithLayout): it measures the card's window rect at press time
 *     and hands it to the callback, and — crucially — never drops a tap when
 *     the native handle can't be measured (it fires the callback with null so
 *     the destination just falls back to centre zoom). Consumers that pass a
 *     plain onPress/onLongPress are byte-compatible (unchanged behaviour).
 *  2. RootNavigator's heroZoom stays a graceful centre zoom when no
 *     __heroOrigin param is supplied (the app-wide default and the cross-tab
 *     entry behaviour), with the defensive current.progress fallback intact —
 *     a source guard, since the interpolator is internal to the navigator.
 */
const { expandSharedScreens } = require('../../navigation/expandSharedScreens');
import fs from 'fs';
import path from 'path';
import { create, act } from 'react-test-renderer';
import useAppStore from '../../store/useAppStore';
import PressableCard from '../PressableCard';

beforeEach(() => {
  act(() => {
    useAppStore.setState({ accessibility: { reduceMotion: false } });
  });
});

function firstPressHandler(tree, key) {
  const node = tree.root.findAll((n) => n.props && typeof n.props[key] === 'function')[0];
  return node ? node.props[key] : null;
}

// LOC-1115: unmount every tree when its test ends, so a mounted tree cannot slow the tests after it.
require('../../__tests__/helpers/autoUnmount').installAutoUnmount();

describe('PressableCard origin-aware measure API', () => {
  test('onPressWithLayout fires (with a null rect) when the handle is unmeasurable — never a lost tap', () => {
    const cb = jest.fn();
    let tree;
    act(() => { tree = create(<PressableCard onPressWithLayout={cb}>x</PressableCard>); });
    const onPress = firstPressHandler(tree, 'onPress');
    expect(typeof onPress).toBe('function');
    act(() => { onPress(); });
    // react-test-renderer exposes no measureInWindow, so the fallback branch
    // runs: the callback still fires, with null, so the tap is honoured and
    // the destination falls back to centre zoom.
    expect(cb).toHaveBeenCalledTimes(1);
    expect(cb).toHaveBeenCalledWith(null);
  });

  test('onLongPressWithLayout fires (with a null rect) on the fallback path', () => {
    const cb = jest.fn();
    let tree;
    act(() => { tree = create(<PressableCard onLongPressWithLayout={cb}>x</PressableCard>); });
    const onLongPress = firstPressHandler(tree, 'onLongPress');
    expect(typeof onLongPress).toBe('function');
    act(() => { onLongPress(); });
    expect(cb).toHaveBeenCalledWith(null);
  });

  test('a plain onPress consumer is byte-compatible (fires directly, no measure)', () => {
    const onPress = jest.fn();
    let tree;
    act(() => { tree = create(<PressableCard onPress={onPress}>x</PressableCard>); });
    act(() => { firstPressHandler(tree, 'onPress')(); });
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  test('no long-press handler is wired when neither long-press prop is set', () => {
    let tree;
    act(() => { tree = create(<PressableCard onPress={() => {}}>x</PressableCard>); });
    expect(firstPressHandler(tree, 'onLongPress')).toBeNull();
  });

  test('source: the measured path forwards a {x, y, width, height} rect, and cannot lose a tap', () => {
    // RE-ANCHORED 2026-09-18 (revert): the rect still comes from
    // measureInWindow, and a handle whose measure never calls back (a row a
    // list has just recycled) no longer eats the tap: the callback fires once
    // either way, with the rect or with null after a short fallback.
    const src = fs.readFileSync(path.join(__dirname, '..', 'PressableCard.js'), 'utf8');
    expect(src).toContain('node.measureInWindow((x, y, width, height) => {');
    expect(src).toContain('finish({ x, y, width, height });');
    expect(src).toMatch(/let settled = false;/);
    expect(src).toMatch(/setTimeout\(\(\) => finish\(null\), \d+\)/);
  });
});

describe('RootNavigator heroZoom origin-aware extension (D31)', () => {
  const NAV = expandSharedScreens(fs.readFileSync(
    path.join(__dirname, '..', '..', 'navigation', 'RootNavigator.js'),
    'utf8',
  ));
  const HERO = fs.readFileSync(
    path.join(__dirname, '..', '..', 'navigation', 'heroZoom.js'),
    'utf8',
  );

  // F-332: the zoom moved from the JS stack's card interpolator to
  // navigation/heroZoom.js (HeroZoomEnter on the native driver); its maths is
  // exercised against the real module in navigation/__tests__/heroZoom.test.js.
  test('the stacks are hero-aware native-stacks', () => {
    expect(NAV).toContain('withHeroZoomScreens(withScreenBoundaries(createNativeStackNavigator()))');
  });

  test('centre zoom (scale 0.92) is the exact fallback when no origin is present', () => {
    expect(HERO).toContain('return { scale: 0.92, translateX: 0, translateY: 0 };');
  });

  test('the origin branch grows from the tapped rect only when a finite rect is supplied', () => {
    expect(HERO).toContain('if (origin && Number.isFinite(origin.width) && origin.width > 0 && screen?.width && screen?.height) {');
    expect(HERO).toContain('scale: Math.min(0.95, Math.max(0.85, origin.width / screen.width)),');
  });

  test('HeroZoomEnter reads the destination route __heroOrigin param', () => {
    expect(HERO).toContain('const origin = route?.params?.__heroOrigin || null;');
  });

  test('ExerciseDetail registrations use the origin-aware options', () => {
    const matches = NAV.match(/name="ExerciseDetail" component=\{ExerciseDetailScreen\} options=\{heroZoomOptions\(\{ headerShown: false \}\)\}/g) || [];
    expect(matches.length).toBeGreaterThanOrEqual(2);
  });
});
