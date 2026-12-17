/**
 * F-332 (LOC-1212, ruling on card f8e7d825, option A): every stack is a
 * native-stack and the hero screens keep the zoom through HeroZoomEnter.
 *
 * Pins, against the real module:
 *  - the zoom's start frame matches the JS stack's interpolator (centre zoom
 *    from 0.92; from a tapped rect, a scale clamped to 0.85..0.95 and the
 *    offset of the rect's centre);
 *  - hero options ask for the platform fade (previous screen drawn underneath)
 *    and only marked registrations are wrapped;
 *  - hero screens are plain pushes with the platform fade, never a modal
 *    (on iOS a push after a modal opens under it: review finding 1);
 *  - the growth runs on the UI thread (Reanimated) with motion.enter in and
 *    motion.exit out, shrinking only once the screen really closes; Reduce
 *    Motion reaches hero screens;
 *  - RootNavigator builds its stacks with createNativeStackNavigator and no
 *    longer imports the JS stack.
 */
import fs from 'fs';
import path from 'path';
import React from 'react';
import { create, act } from 'react-test-renderer';
import useAppStore from '../../store/useAppStore';

// Records every withTiming call and finishes it at once, so the zoom-out's
// completion callback runs.
const mockTimings = [];
jest.mock('react-native-reanimated', () => {
  const actual = jest.requireActual('../../../__mocks__/react-native-reanimated.js');
  return {
    ...actual,
    __esModule: true,
    default: actual.default || actual,
    withTiming: (v, config, cb) => { mockTimings.push({ v, config }); if (cb) cb(true); return v; },
  };
});
import { motion } from '../../styles/theme';
import {
  heroZoomStart, heroZoomTransition, heroZoomOptions, isHeroZoomOptions,
  HeroZoomEnter, withHeroZoomScreens,
} from '../heroZoom';

const SCREEN = { width: 400, height: 800 };

describe('heroZoomStart', () => {
  test('no origin: the centre zoom from 0.92', () => {
    expect(heroZoomStart(null, SCREEN)).toEqual({ scale: 0.92, translateX: 0, translateY: 0 });
  });

  test('an unmeasured rect falls back to the centre zoom', () => {
    expect(heroZoomStart({ x: 0, y: 0, width: 0, height: 10 }, SCREEN)).toEqual({ scale: 0.92, translateX: 0, translateY: 0 });
    expect(heroZoomStart({ x: 0, y: 0, width: NaN, height: 10 }, SCREEN).scale).toBe(0.92);
  });

  test('a tapped rect: grows from its centre, scale held in 0.85..0.95', () => {
    expect(heroZoomStart({ x: 20, y: 100, width: 360, height: 200 }, SCREEN))
      .toEqual({ scale: 0.9, translateX: 0, translateY: -200 });
    expect(heroZoomStart({ x: 0, y: 0, width: 40, height: 40 }, SCREEN).scale).toBe(0.85);
    expect(heroZoomStart({ x: 0, y: 0, width: 400, height: 40 }, SCREEN).scale).toBe(0.95);
  });
});

describe('hero options', () => {
  test('a plain push with the platform fade (previous screen underneath), marked', () => {
    expect(heroZoomTransition).toMatchObject({ animation: 'fade', presentation: 'card', animationDuration: motion.enter, heroZoom: true });
    expect(heroZoomOptions({ headerShown: false })).toMatchObject({ headerShown: false, animation: 'fade', presentation: 'card', heroZoom: true });
    expect(isHeroZoomOptions({ headerShown: false })).toBe(false);
    expect(isHeroZoomOptions(undefined)).toBe(false);
  });

  // Review finding 1: on iOS a push after a modal lands under the modal, so a
  // screen opened from a hero screen would open out of sight.
  test('no hero option is a modal presentation', () => {
    const HERO = fs.readFileSync(path.join(__dirname, '..', 'heroZoom.js'), 'utf8');
    expect(heroZoomTransition.presentation).toBe('card');
    expect(heroZoomOptions({ presentation: 'transparentModal' }).presentation).toBe('card');
    expect(HERO).not.toMatch(/presentation:\s*'(transparentModal|modal|containedTransparentModal|containedModal|fullScreenModal|formSheet)'/);
  });

  test('Reduce Motion reaches hero screens, whose own options beat the stack override', () => {
    useAppStore.setState({ accessibility: { ...(useAppStore.getState().accessibility || {}), reduceMotion: true } });
    const seen = [];
    const navigator = {
      Navigator: ({ children }) => { React.Children.forEach(children, c => seen.push(c)); return null; },
      Screen: () => null,
    };
    const Wrapped = withHeroZoomScreens(navigator);
    function Hero() { return null; }
    act(() => { create(<Wrapped.Navigator><Wrapped.Screen name="Hero" component={Hero} options={heroZoomOptions({})} /></Wrapped.Navigator>); });
    expect(seen[0].props.options.animation).toBe('none');
    useAppStore.setState({ accessibility: { ...(useAppStore.getState().accessibility || {}), reduceMotion: false } });
  });

  test('withHeroZoomScreens wraps only the marked registrations', () => {
    const seen = [];
    const navigator = {
      Navigator: ({ children }) => { React.Children.forEach(children, c => seen.push(c)); return null; },
      Screen: () => null,
    };
    const Wrapped = withHeroZoomScreens(navigator);
    function Plain() { return null; }
    function Hero() { return null; }
    act(() => {
      create(
        <Wrapped.Navigator>
          <Wrapped.Screen name="Plain" component={Plain} options={{ headerShown: false }} />
          <Wrapped.Screen name="Hero" component={Hero} options={heroZoomOptions({ headerShown: false })} />
        </Wrapped.Navigator>,
      );
    });
    expect(seen[0].props.component).toBe(Plain);
    expect(seen[1].props.component).not.toBe(Hero);
    expect(seen[1].props.component.displayName).toBe('HeroZoom(Hero)');
  });
});

describe('HeroZoomEnter', () => {
  beforeEach(() => {
    mockTimings.length = 0;
    useAppStore.setState({ accessibility: { ...(useAppStore.getState().accessibility || {}), reduceMotion: false } });
  });

  function mount() {
    const listeners = {};
    const navigation = {
      addListener: jest.fn((name, cb) => { listeners[name] = cb; return () => {}; }),
      isFocused: () => true,
      dispatch: jest.fn(),
    };
    act(() => {
      create(
        <HeroZoomEnter navigation={navigation} route={{ params: {} }}>
          <></>
        </HeroZoomEnter>,
      );
    });
    return { navigation, listeners };
  }

  test('zooms in on the UI thread over motion.enter', () => {
    mount();
    expect(mockTimings).toEqual([{ v: 1, config: expect.objectContaining({ duration: motion.enter }) }]);
  });

  test('shrinks over motion.exit only when the screen really closes, never holding the removal', () => {
    const { navigation, listeners } = mount();
    expect(listeners.beforeRemove).toBeUndefined();
    act(() => { listeners.transitionStart({ data: { closing: false } }); });
    expect(mockTimings).toHaveLength(1);
    act(() => { listeners.transitionStart({ data: { closing: true } }); });
    expect(mockTimings[1]).toEqual({ v: 0, config: expect.objectContaining({ duration: motion.exit }) });
    expect(navigation.dispatch).not.toHaveBeenCalled();
  });

  test('Reduce Motion: no zoom in, no shrink on the way out', () => {
    useAppStore.setState({ accessibility: { ...(useAppStore.getState().accessibility || {}), reduceMotion: true } });
    const { listeners } = mount();
    act(() => { listeners.transitionStart({ data: { closing: true } }); });
    expect(mockTimings).toEqual([]);
  });
});

describe('RootNavigator', () => {
  const NAV = fs.readFileSync(path.join(__dirname, '..', 'RootNavigator.js'), 'utf8');
  test('builds every stack with createNativeStackNavigator and keeps the zoom wrapper', () => {
    expect(NAV).toContain("import { createNativeStackNavigator } from '@react-navigation/native-stack';");
    expect(NAV).not.toMatch(/@react-navigation\/stack'/);
    expect(NAV).not.toMatch(/cardStyleInterpolator|animationEnabled/);
    expect(NAV).toContain('withHeroZoomScreens(withScreenBoundaries(createNativeStackNavigator()))');
    expect(NAV).toContain("return reduceMotion ? { animation: 'none' } : null;");
  });
});
