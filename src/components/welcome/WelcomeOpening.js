import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useFrameCallback, useSharedValue } from 'react-native-reanimated';
import useAppStore from '../../store/useAppStore';
import TurningMark from './TurningMark';
import { CLOCK, phase } from '../../lib/welcomeOpening';

// The first screen as one piece (owner order, 23 Dec 2026). A light comes on, the Volyume V rises out of it and
// starts to turn; the headline arrives below; then lines drop from the V and open into the four squares and Get
// started, and the squares light in turn. The V is the only mark on the screen, and is what a screen reader hears
// as Volyume.
//
// One clock runs all of it. Everything is on screen in just over two seconds and can be pressed from the start.
// Reduce Motion shows the finished screen, still.

const MIN_MARK = 110; // below this (large text on a small phone) the words stand without the V
const MAX_MARK = 340;

const Opening = createContext(null);
export const useOpening = () => useContext(Opening);

/** Comes up into place out of a clipped line, at its own moment in the opening. */
export function Rise({ at, children }) {
  const { clock } = useOpening();
  const style = useAnimatedStyle(() => {
    const seen = phase(clock.value, at, 460);
    return { opacity: seen, transform: [{ translateY: (1 - seen) * 22 }] };
  }, [at]);
  return <View style={styles.clip}><Animated.View style={style}>{children}</Animated.View></View>;
}

/**
 * Starts as a line of light, drops into place and opens to the size of what it holds.
 * `fill` is the colour it opens to, `line` the colour of the line it starts as.
 */
export function FromLine({ at, fill, line, radius, style, children }) {
  const { clock } = useOpening();
  const box = useAnimatedStyle(() => {
    const wide = phase(clock.value, at, 300);
    const tall = phase(clock.value, at + 180, 340);
    return {
      opacity: phase(clock.value, at, 120),
      transform: [{ translateY: (1 - wide) * -36 }, { scaleX: 0.3 + 0.7 * wide }, { scaleY: 0.03 + 0.97 * tall }],
    };
  }, [at]);
  const glow = useAnimatedStyle(() => ({ opacity: 1 - phase(clock.value, at + 180, 340) }), [at]);
  const inside = useAnimatedStyle(() => ({ opacity: phase(clock.value, at + 380, 260) }), [at]);
  return (
    <View style={style}>
      <Animated.View pointerEvents="none" style={[styles.fill, { backgroundColor: fill, borderRadius: radius }, box]}>
        <Animated.View style={[styles.fill, { backgroundColor: line, borderRadius: radius }, glow]} />
      </Animated.View>
      <Animated.View style={[styles.inside, inside]}>{children}</Animated.View>
    </View>
  );
}

export default function WelcomeOpening({ paused = false, children }) {
  const still = !!useAppStore((s) => s.accessibility?.reduceMotion);
  const [size, setSize] = useState(null);
  const clock = useSharedValue(still ? CLOCK.done : 0);
  const ready = useSharedValue(false);
  const shows = size != null && size >= MIN_MARK;

  const frame = useFrameCallback((info) => {
    'worklet';
    // A dropped frame never makes anything jump, and the V waits until its picture has loaded.
    const next = clock.value + Math.min(info.timeSincePreviousFrame ?? 16, 48);
    clock.value = shows && !ready.value ? Math.min(next, CLOCK.mark) : next;
  }, false);
  const measured = size != null;
  useEffect(() => { frame.setActive(measured && !still && !paused); }, [frame, measured, still, paused]);

  // The V stands in a square, with room to breathe on every side.
  const measure = ({ nativeEvent: { layout } }) => {
    setSize(Math.round(Math.min(layout.width * 0.86, layout.height * 0.92, MAX_MARK)));
  };

  const opening = useMemo(() => ({ clock }), [clock]);
  return (
    <Opening.Provider value={opening}>
      <View style={styles.page}>
        <View
          style={styles.stage}
          onLayout={measure}
          pointerEvents="none"
          accessible
          accessibilityRole="image"
          accessibilityLabel="Volyume"
        >
          {shows ? (
            <View style={styles.mark}>
              <TurningMark size={size} still={still} paused={paused} clock={clock} ready={ready} />
            </View>
          ) : null}
        </View>
        {children}
      </View>
    </Opening.Provider>
  );
}

// The V sits outside the flow, so its own size never props the space open when the text grows.
const styles = StyleSheet.create({
  page: { flexGrow: 1 },
  clip: { alignSelf: 'stretch', alignItems: 'center', overflow: 'hidden' },
  stage: { flexGrow: 1 },
  mark: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
  fill: { ...StyleSheet.absoluteFillObject },
  inside: { flexGrow: 1 },
});
