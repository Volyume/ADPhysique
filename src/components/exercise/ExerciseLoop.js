/**
 * ExerciseLoop: the silent demonstration loop above the Guide's Setup /
 * Execution / Watch text (register D246). The words are the guidance; the
 * loop only shows the movement.
 *
 * Draws nothing when there is no loop (custom exercise, no file, offline with
 * nothing cached), so the Guide reads as it did without one. Muted, and the
 * app's audio mode is never touched, so the person's music plays on. With
 * Reduce Motion on it waits, paused on the first frame, for a press.
 */
import { useEffect, useState } from 'react';
import { AppState, StyleSheet, View } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import Icon from '../Icon';
import Press from '../Press';
import useTheme from '../../hooks/useTheme';
import useAppStore from '../../store/useAppStore';
import { redesignTokens as pv } from '../../styles/theme';
import {
  loopUrl, getCachedLoop, ensureLoop, discardLoop, isKnownMiss, isOffline,
} from '../../lib/exerciseLoops';
import { logError } from '../../lib/errorLog';

let Video = null;
let ResizeMode = null;
try {
  const av = require('expo-av');
  Video = av.Video;
  ResizeMode = av.ResizeMode;
} catch (_e) { /* a build without expo-av shows no loop */ }

function LoopCard({ exercise, theme, uri }) {
  const focused = useIsFocused();
  const reduceMotion = useAppStore((s) => s.accessibility?.reduceMotion);
  const [active, setActive] = useState(AppState.currentState !== 'background');
  const [asked, setAsked] = useState(false);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => setActive(state === 'active'));
    return () => sub?.remove?.();
  }, []);
  const [failed, setFailed] = useState(false);
  if (failed) return null;
  const playing = focused && active && (!reduceMotion || asked);

  return (
    <View style={[styles.card, { backgroundColor: pv.loopBackdrop[theme] }]} testID="volyume-exercise-loop">
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={`Demonstration of ${exercise.name}`}
        style={StyleSheet.absoluteFill}
      >
        <Video
          source={{ uri }}
          style={StyleSheet.absoluteFill}
          resizeMode={ResizeMode?.COVER ?? 'cover'}
          shouldPlay={playing}
          isLooping
          isMuted
          useNativeControls={false}
          onError={(e) => {
            logError('ExerciseLoop.play', new Error(String(e)));
            discardLoop(exercise, theme);
            setFailed(true);
          }}
        />
      </View>
      {reduceMotion ? (
        <View style={styles.centre} pointerEvents="box-none">
          <Press
            label={asked ? 'Pause demonstration' : 'Play demonstration'}
            onPress={() => setAsked((v) => !v)}
            style={styles.button}
          >
            <Icon name={asked ? 'pause' : 'play'} role="feature" />
          </Press>
        </View>
      ) : null}
    </View>
  );
}

export default function ExerciseLoop({ exercise, style }) {
  const theme = useTheme().resolvedTheme === 'light' ? 'light' : 'dark';
  const url = Video ? loopUrl(exercise, theme) : null;
  // { url, uri } once a file is on the phone. Null state means draw nothing.
  const [loop, setLoop] = useState(null);

  useEffect(() => {
    if (!url) return undefined;
    let cancelled = false;
    const show = (next) => { if (!cancelled) setLoop(next); };
    (async () => {
      const cached = await getCachedLoop(exercise, theme);
      if (cached) { show({ url, uri: cached }); return; }
      if (await isKnownMiss(exercise, theme) || await isOffline()) return;
      const uri = await ensureLoop(exercise, theme);
      if (uri) show({ url, uri });
    })();
    return () => { cancelled = true; };
  // The url names the exercise and the theme.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url]);

  if (!url || loop?.url !== url) return null;
  return (
    <View style={style}>
      <LoopCard key={url} exercise={exercise} theme={theme} uri={loop.uri} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { width: '100%', aspectRatio: 1, borderRadius: pv.round.panel, overflow: 'hidden' },
  centre: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
  button: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
});
