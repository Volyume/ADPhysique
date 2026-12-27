import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { runOnJS, useAnimatedReaction, useAnimatedStyle } from 'react-native-reanimated';
import { Image } from 'expo-image';
import useTheme from '../../hooks/useTheme';
import { CLOCK, phase, setPictureTurning } from '../../lib/welcomeOpening';

// The Volyume V as a solid thing, turning slowly: one full turn as an animated picture with a clear background,
// so it sits on either palette. The light under its point comes first, the V is uncovered upwards from it, and
// then it turns. It stops while the account sheet is open, and Reduce Motion shows it square on and still.
// The light is the logo artwork's own, and is painted for a dark ground, so the light palette goes without it.

const TURN = require('../../../assets/volyume-v-turn.webp');
const ARTWORK = require('../../../assets/volyume-v.png');
const ART = { width: 685, height: 741, tip: 612, light: 580, point: 351 }; // the artwork: its V ends at `tip`, in its light
const POINT = 494 / 560; // how far down the picture the V's point is
const V_HEIGHT = 432 / 560;
// Never hold the screen for a picture that is slow to load.
const LOAD_WAIT_MS = 1500;

export default function TurningMark({ size, still, paused, clock, ready }) {
  const t = useTheme();
  const picture = useRef(null);
  const [turning, setTurning] = useState(false);
  const begin = useCallback(() => setTurning(true), []);
  const loaded = useCallback(() => { ready.value = true; }, [ready]);
  useEffect(() => {
    const timer = setTimeout(loaded, LOAD_WAIT_MS);
    return () => clearTimeout(timer);
  }, [loaded]);
  useAnimatedReaction(
    () => clock.value >= CLOCK.turn,
    (now, before) => { if (now && !before && !still) runOnJS(begin)(); },
    [still, begin],
  );
  const moves = turning && !paused && !still;
  // Nothing is stopped that was never started, and a refusal from the phone is answered (Sentry VOLYUME-3F).
  const started = useRef(false);
  useEffect(() => { setPictureTurning(picture.current, moves, started); }, [moves]);

  // A window that opens upwards from the V's point: it slides up while the picture inside it stays put.
  const point = size * POINT;
  const windowStyle = useAnimatedStyle(() => (
    { transform: [{ translateY: (1 - phase(clock.value, CLOCK.mark, CLOCK.markFor)) * point }] }
  ), [point]);
  const pictureStyle = useAnimatedStyle(() => (
    { transform: [{ translateY: (phase(clock.value, CLOCK.mark, CLOCK.markFor) - 1) * point }] }
  ), [point]);
  const lightStyle = useAnimatedStyle(() => {
    const on = phase(clock.value, CLOCK.light, CLOCK.lightFor);
    return { opacity: on, transform: [{ scaleX: 0.3 + 0.7 * on }] };
  }, []);

  const scale = (size * V_HEIGHT) / (ART.tip - 39);
  const box = { width: size, height: size };
  // The light hangs below the picture; lifted by half of it, the V and its light sit in the middle together.
  const lift = t.resolvedTheme === 'light' ? 0 : size * 0.035;
  return (
    <View style={[box, { marginTop: -lift * 2 }]}>
      {t.resolvedTheme === 'light' ? null : (
        <Animated.View
          style={[
            styles.light,
            {
              top: point - (ART.tip - ART.light) * scale, left: size / 2 - ART.point * scale, width: ART.width * scale, height: (ART.height - ART.light) * scale,
            },
            lightStyle,
          ]}
        >
          <Image
            source={ARTWORK}
            style={{ width: ART.width * scale, height: ART.height * scale, marginTop: -ART.light * scale }}
            contentFit="fill"
          />
        </Animated.View>
      )}
      <Animated.View style={[styles.window, { width: size, height: point }, windowStyle]}>
        <Animated.View style={pictureStyle}>
          <Image ref={picture} source={TURN} style={box} contentFit="contain" autoplay={false} onLoad={loaded} />
        </Animated.View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  light: { position: 'absolute', overflow: 'hidden' },
  window: { overflow: 'hidden' },
});
