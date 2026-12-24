/**
 * ExerciseLoop: the demonstration above the Guide's Setup / Execution / Watch
 * text (register D246, D248). The words are the guidance; the picture only
 * shows the movement, and no text is drawn over it.
 *
 * Draws nothing when there is none (custom exercise, no file, offline with
 * nothing cached), so the Guide reads as it did without one. Always starts
 * muted, and while muted the app's audio mode is never touched, so the
 * person's music plays on. A 'video' entry adds one sound control for its
 * narration (a separate file): sound lasts only while this card is on screen
 * and is never remembered. With the app's own Reduce motion setting on, the
 * video waits, paused on the first frame, for a press; the phone's system
 * setting does not hold it (founder 2026-12-24: it starts as the Guide opens).
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, StyleSheet, View } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import Icon from '../Icon';
import Press from '../Press';
import { Skeleton } from '../Skeleton';
import { useToast } from '../Toast';
import useTheme from '../../hooks/useTheme';
import useAppStore from '../../store/useAppStore';
import { redesignTokens as pv } from '../../styles/theme';
import {
  loopKey, getDemonstration, ensureLoop, ensureNarration, discardLoop, discardNarration, isOffline, stepAt,
} from '../../lib/exerciseLoops';
import { setNarrationAudioMode } from '../../lib/restSound';
import { logError } from '../../lib/errorLog';

let Video = null;
let ResizeMode = null;
let Audio = null;
try {
  const av = require('expo-av');
  Video = av.Video;
  ResizeMode = av.ResizeMode;
  Audio = av.Audio;
} catch (_e) { /* a build without expo-av shows no loop */ }

const STATUS_INTERVAL_MS = 200;
const DRIFT_MS = 300;
// A position this far behind the last one is the video having started again.
const WRAP_MS = 1000;

/**
 * The narration beside a muted video, kept in step with it. `videoStatus` is fed
 * the video's status updates; `stop` unloads and puts the audio mode back.
 */
function useNarration({ exercise, theme, videoRef, playing }) {
  const toast = useToast();
  const [state, setState] = useState('off'); // 'off' | 'loading' | 'on'
  const sound = useRef(null);
  const request = useRef(0);
  const pending = useRef(false); // a turn-on still under way, which keeps the mode it took
  const ducked = useRef(false);
  const lastPosition = useRef(0);
  const restartedAt = useRef(0);
  const checking = useRef(false);
  const playingRef = useRef(playing);
  playingRef.current = playing;

  // Unload first, then give the audio mode back, and only if this card took it.
  const release = useCallback(async (player) => {
    try { await player?.unloadAsync(); } catch (_) { /* already gone */ }
    if (ducked.current && !sound.current && !pending.current) {
      ducked.current = false;
      await setNarrationAudioMode(false);
    }
  }, []);

  const stop = useCallback(() => {
    request.current += 1;
    pending.current = false;
    const player = sound.current;
    sound.current = null;
    setState('off');
    release(player);
  }, [release]);

  useEffect(() => stop, [stop]);

  const start = async () => {
    request.current += 1;
    const mine = request.current;
    const stale = () => request.current !== mine;
    let player = null;
    pending.current = true;
    setState('loading');
    try {
      const uri = await ensureNarration(exercise, theme);
      if (stale()) return;
      if (!uri) throw new Error('no narration file');
      ducked.current = true;
      await setNarrationAudioMode(true);
      if (stale()) { await release(null); return; }
      try {
        ({ sound: player } = await Audio.Sound.createAsync({ uri }, { shouldPlay: false }));
      } catch (e) {
        discardNarration(exercise, theme);
        throw e;
      }
      if (stale()) { await release(player); return; }
      // Both from the top, together.
      restartedAt.current = Date.now();
      lastPosition.current = 0;
      await videoRef.current?.setStatusAsync({ positionMillis: 0 });
      if (stale()) { await release(player); return; }
      sound.current = player;
      pending.current = false;
      if (playingRef.current) await player.setStatusAsync({ positionMillis: 0, shouldPlay: true });
      if (!stale()) setState('on');
    } catch (e) {
      if (stale()) { await release(player); return; }
      logError('ExerciseLoop.narration', e);
      pending.current = false;
      if (sound.current === player) sound.current = null;
      setState('off');
      await release(player);
      toast.show('Could not load the narration. Try again.', { variant: 'info' });
    }
  };

  // Narration plays only while the video does.
  useEffect(() => {
    const player = sound.current;
    if (!player) return;
    const job = playing
      ? player.setStatusAsync({ positionMillis: lastPosition.current, shouldPlay: true })
      : player.setStatusAsync({ shouldPlay: false });
    job?.catch?.(() => {});
  }, [playing]);

  const videoStatus = async (status) => {
    const position = status.positionMillis || 0;
    const wrapped = status.didJustFinish || position < lastPosition.current - WRAP_MS;
    lastPosition.current = status.didJustFinish ? 0 : position;
    const player = sound.current;
    if (!player || !playingRef.current) return;
    try {
      if (wrapped) {
        if (Date.now() - restartedAt.current < WRAP_MS) return;
        restartedAt.current = Date.now();
        await player.setStatusAsync({ positionMillis: 0, shouldPlay: true });
        return;
      }
      if (checking.current) return;
      checking.current = true;
      const heard = await player.getStatusAsync();
      // Past the narration's own end there is nothing to seek to.
      if (sound.current === player && playingRef.current && heard?.isLoaded
        && !(heard.durationMillis && position >= heard.durationMillis)
        && Math.abs(heard.positionMillis - position) > DRIFT_MS) {
        await player.setStatusAsync({ positionMillis: position, shouldPlay: true });
      }
    } catch (_) {
      // A missed correction is put right at the next update or loop.
    } finally {
      checking.current = false;
    }
  };

  return { state, start, stop, videoStatus };
}

function LoopCard({ exercise, theme, demo, onStep }) {
  const focused = useIsFocused();
  // The in-app choice only: `reduceMotion` also carries the system setting, which does not hold this video.
  const reduceMotion = useAppStore((s) => s.accessibility?.reduceMotionUserPref);
  const [appState, setAppState] = useState(AppState.currentState);
  const [asked, setAsked] = useState(false);
  const [failed, setFailed] = useState(false);
  const videoRef = useRef(null);
  const step = useRef(null);
  const isVideo = demo.kind === 'video';

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => setAppState(state));
    return () => sub?.remove?.();
  }, []);
  const playing = !failed && focused && appState !== 'background' && appState !== 'inactive' && (!reduceMotion || asked);
  const narration = useNarration({ exercise, theme, videoRef, playing });
  const { stop } = narration;

  // Leaving the screen or the app ends the sound; it does not come back by itself.
  useEffect(() => {
    if (!focused || appState === 'background') stop();
  }, [focused, appState, stop]);

  const showStep = useCallback((next) => {
    if (step.current === next) return;
    step.current = next;
    onStep?.(next);
  }, [onStep]);
  useEffect(() => () => showStep(null), [showStep]);
  useEffect(() => {
    if (reduceMotion && !playing) showStep(null);
  }, [reduceMotion, playing, showStep]);

  if (failed) return null;

  const onStatus = (status) => {
    if (!status?.isLoaded) return;
    if (demo.cues && (playing || !reduceMotion)) {
      showStep(stepAt(demo.cues, status.didJustFinish ? 0 : (status.positionMillis || 0) / 1000));
    }
    narration.videoStatus(status);
  };
  const soundOn = narration.state === 'on';
  const loading = narration.state === 'loading';

  return (
    <View style={[styles.card, { backgroundColor: pv.loopBackdrop[theme] }]} testID="volyume-exercise-loop">
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={`Demonstration of ${exercise.name}`}
        style={StyleSheet.absoluteFill}
      >
        <Video
          ref={videoRef}
          source={{ uri: demo.videoUri }}
          style={StyleSheet.absoluteFill}
          resizeMode={ResizeMode?.COVER ?? 'cover'}
          shouldPlay={playing}
          isLooping
          isMuted
          useNativeControls={false}
          // Founder 2026-12-24: it starts as soon as the Guide opens. On iOS the status props can lose a race with
          // the source being set, so playback is asked for again once loaded (only if it should be playing).
          onLoad={() => {
            if (playing) videoRef.current?.setStatusAsync?.({ shouldPlay: true, isMuted: true, isLooping: true })?.catch?.(() => {});
          }}
          {...(isVideo ? { onPlaybackStatusUpdate: onStatus, progressUpdateIntervalMillis: STATUS_INTERVAL_MS } : null)}
          onError={(e) => {
            logError('ExerciseLoop.play', new Error(String(e)));
            discardLoop(exercise, theme);
            stop();
            showStep(null);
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
      {isVideo && demo.audioPath && Audio ? (
        <Press
          label={soundOn ? 'Turn narration off' : 'Turn narration on'}
          onPress={soundOn ? stop : narration.start}
          disabled={loading}
          accessibilityState={{ busy: loading, disabled: loading }}
          style={[styles.button, styles.sound]}
          testID="volyume-exercise-narration"
        >
          {loading
            ? <ActivityIndicator size="small" />
            : <Icon name={soundOn ? 'volume-high-outline' : 'volume-mute-outline'} role="control" />}
        </Press>
      ) : null}
    </View>
  );
}

export default function ExerciseLoop({ exercise, style, onStep }) {
  const theme = useTheme().resolvedTheme === 'light' ? 'light' : 'dark';
  const key = Video ? loopKey(exercise, theme) : null;
  // { key, demo } once a file is on the phone. Null state means draw nothing.
  const [loop, setLoop] = useState(null);
  // The key whose video is downloading now: its space holds a placeholder.
  const [waiting, setWaiting] = useState(null);

  useEffect(() => {
    if (!key) return undefined;
    let cancelled = false;
    const show = (demo) => { if (!cancelled && demo) setLoop({ key, demo }); };
    (async () => {
      const cached = await getDemonstration(exercise, theme);
      if (cached) {
        show(cached);
        // A video kept from before its cue file arrived.
        if (!cached.cuesPath || cached.cues || await isOffline()) return;
      } else if (await isOffline()) return;
      if (!cached && !cancelled) setWaiting(key);
      if (await ensureLoop(exercise, theme)) show(await getDemonstration(exercise, theme));
      if (!cancelled) setWaiting(null);
    })();
    return () => { cancelled = true; };
  // The key names the exercise and the theme.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  if (!key) return null;
  if (loop?.key !== key) {
    return waiting === key ? (
      <View style={style} testID="volyume-exercise-loop-loading">
        <View style={styles.card}><Skeleton width="100%" height="100%" radius={pv.round.panel} /></View>
      </View>
    ) : null;
  }
  return (
    <View style={style}>
      <LoopCard key={loop.demo.videoUri} exercise={exercise} theme={theme} demo={loop.demo} onStep={onStep} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { width: '100%', aspectRatio: 1, borderRadius: pv.round.panel, overflow: 'hidden' },
  centre: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
  button: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  sound: { position: 'absolute', right: pv.space.xs, bottom: pv.space.xs },
});
