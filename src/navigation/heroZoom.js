/**
 * heroZoom — F-332 (LOC-1212): the hero-zoom look on native-stack.
 *
 * Every stack in RootNavigator.js is a native-stack (react-native-screens).
 * Native-stack only offers the platform's preset push animations, so it
 * cannot draw the hero zoom the JS stack drew with a card interpolator (the
 * destination fading in while it grows from 0.92, or from the tapped card's
 * rectangle, design audit D2 / D31). The ruling on LOC-1212 (card f8e7d825,
 * option A) keeps the zoom and the existing back stack: a hero screen is
 * registered with `heroZoomTransition` / `heroZoomOptions`, which ask the
 * platform for its cross-fade, and `withHeroZoomScreens` wraps its component
 * in HeroZoomEnter, which plays the growth half of the zoom (scale and the
 * offset from the tapped card) with the same motion.enter / motion.exit
 * timings on the UI thread (Reanimated, motion fit rule 4), and shrinks it
 * back while the screen is removed.
 *
 * A hero screen stays a plain push. The platform's fade draws the previous
 * screen underneath while the destination fades in over it, as the JS card
 * did. It must never be a modal presentation: on iOS (react-native-screens
 * RNSScreenStack) a push that follows a modal is placed under the modal, so a
 * screen opened from a hero screen would open out of sight, and the hero
 * screen would lose the edge swipe back (LOC-1212 review finding 1). The
 * back stack and every route name are unchanged.
 *
 * This module has no @react-navigation import, so it is unit-testable under
 * this jest config (see navTheme.js's header for why RootNavigator.js is not).
 */
import React, { useEffect, useMemo, useRef } from 'react';
import { StyleSheet, useWindowDimensions } from 'react-native';
import Animated, {
  Easing, useAnimatedStyle, useSharedValue, withTiming,
} from 'react-native-reanimated';
import useTheme from '../hooks/useTheme';
import useAppStore from '../store/useAppStore';
import { motion } from '../styles/theme';

// Marks a hero registration. Native-stack ignores an option it does not know.
export const HERO_ZOOM_KEY = 'heroZoom';

// Pure: the starting transform for a hero zoom. With a measured origin rect
// ({ x, y, width, height } in window coords, from PressableCard's measure API
// via the destination route's __heroOrigin param) the screen grows FROM that
// rect; without one it is the centre zoom (scale 0.92, no offset). The scale
// band and the centre maths are the JS stack's makeHeroZoomCardStyle, kept
// byte-for-byte in behaviour.
export function heroZoomStart(origin, screen) {
  if (origin && Number.isFinite(origin.width) && origin.width > 0 && screen?.width && screen?.height) {
    const originCx = origin.x + origin.width / 2;
    const originCy = origin.y + origin.height / 2;
    return {
      scale: Math.min(0.95, Math.max(0.85, origin.width / screen.width)),
      translateX: originCx - screen.width / 2,
      translateY: originCy - screen.height / 2,
    };
  }
  return { scale: 0.92, translateX: 0, translateY: 0 };
}

// Options for a hero screen that never receives an origin.
export const heroZoomTransition = {
  [HERO_ZOOM_KEY]: true,
  presentation: 'card',
  // The platform fades the destination in over the previous screen (and out
  // on the way back); HeroZoomEnter adds the growth. iOS honours the duration.
  animation: 'fade',
  animationDuration: motion.enter,
  // While the screen is still growing, the corners show the previous screen
  // (drawn underneath for the fade), not a flat fill.
  contentStyle: { backgroundColor: 'transparent' },
};

// Options for a hero screen that can receive a tapped-card origin. The origin
// is read by HeroZoomEnter from the route, so the options are the same.
export function heroZoomOptions(extra) {
  return { ...(extra || {}), ...heroZoomTransition };
}

export function isHeroZoomOptions(options) {
  return !!(options && typeof options === 'object' && options[HERO_ZOOM_KEY]);
}

// The JS stack's 'timing' transition used Animated.timing's default curve.
const HERO_EASING = Easing.inOut(Easing.ease);

export function HeroZoomEnter({ navigation, route, children }) {
  const t = useTheme();
  const screen = useWindowDimensions();
  const reduceMotion = useAppStore(s => s.accessibility?.reduceMotion);
  // Reduce Motion: the screen appears and leaves at once, as the JS stack's
  // animationEnabled: false did.
  const progress = useSharedValue(reduceMotion ? 1 : 0);
  const reduceRef = useRef(reduceMotion);
  reduceRef.current = reduceMotion;
  const origin = route?.params?.__heroOrigin || null;
  const { width, height } = screen;
  const start = useMemo(() => heroZoomStart(origin, { width, height }), [origin, width, height]);

  useEffect(() => {
    if (!reduceRef.current) {
      progress.value = withTiming(1, { duration: motion.enter, easing: HERO_EASING });
    }
  }, [progress]);

  useEffect(() => {
    if (!navigation?.addListener) return undefined;
    // Native-stack's transitionStart with `closing` fires only once the screen
    // really leaves (after every beforeRemove guard, such as a discard
    // prompt, has let it go), so the shrink plays alongside the platform's
    // fade-out and is never held or undone.
    return navigation.addListener('transitionStart', (e) => {
      if (!e?.data?.closing || reduceRef.current) return;
      progress.value = withTiming(0, { duration: motion.exit, easing: HERO_EASING });
    });
  }, [navigation, progress]);

  const animatedStyle = useAnimatedStyle(() => {
    const p = progress.value;
    const transform = [];
    if (start.translateX || start.translateY) {
      transform.push({ translateX: start.translateX * (1 - p) }, { translateY: start.translateY * (1 - p) });
    }
    transform.push({ scale: start.scale + (1 - start.scale) * p });
    return { transform };
  }, [start]);

  return (
    <Animated.View style={[styles.fill, { backgroundColor: t.colors.background }, animatedStyle]}>
      {children}
    </Animated.View>
  );
}

export function withHeroZoom(Component) {
  function HeroZoomScreen(props) {
    return (
      <HeroZoomEnter navigation={props.navigation} route={props.route}>
        <Component {...props} />
      </HeroZoomEnter>
    );
  }
  HeroZoomScreen.displayName = `HeroZoom(${Component.displayName || Component.name || 'Screen'})`;
  return HeroZoomScreen;
}

// Wraps a navigator factory result (as withScreenBoundaries does) so every
// Stack.Screen registered with hero-zoom options renders inside HeroZoomEnter.
export function withHeroZoomScreens(navigator) {
  const cache = new Map();
  function wrapped(component) {
    let W = cache.get(component);
    if (!W) {
      W = withHeroZoom(component);
      cache.set(component, W);
    }
    return W;
  }
  function Navigator({ children, ...rest }) {
    // A screen's own options beat the stack's screenOptions, so the stack's
    // Reduce Motion override cannot reach a hero screen's fade: drop it here.
    const reduceMotion = useAppStore(s => s.accessibility?.reduceMotion);
    return (
      <navigator.Navigator {...rest}>
        {React.Children.map(children, (child) => {
          if (!React.isValidElement(child) || !child.props?.component) return child;
          if (!isHeroZoomOptions(child.props.options)) return child;
          return React.cloneElement(child, {
            component: wrapped(child.props.component),
            ...(reduceMotion ? { options: { ...child.props.options, animation: 'none' } } : null),
          });
        })}
      </navigator.Navigator>
    );
  }
  return { ...navigator, Navigator };
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
});
