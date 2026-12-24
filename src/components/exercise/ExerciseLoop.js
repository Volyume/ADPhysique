/**
 * ExerciseLoop: the demonstration above the Guide's Setup / Execution / Watch
 * text (register D246, D248). The words are the guidance; the picture only
 * shows the movement, and no text is drawn over it.
 *
 * Draws nothing when there is none (custom exercise, no file), so the Guide
 * reads as it did without one. The exercise's still lies under the video at all
 * times, so a player with no frame to show is a picture and never a blank box.
 * A video that fails is put back by itself, muted (loopFailureStep); only when
 * that does not work does the still stand alone, with a line to try again.
 * Sound never replaces the video: turning it on or off leaves the player
 * mounted and its props unchanged. Always starts
 * muted, and while muted the app's audio mode is never touched, so the
 * person's music plays on. A 'video' entry adds one sound control for its
 * narration (a separate file): sound lasts only while this card is on screen
 * and is never remembered. With the app's own Reduce motion setting on, the
 * video waits, paused on the first frame, for a press; the phone's system
 * setting does not hold it (founder 2026-12-24: it starts as the Guide opens).
 */
import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, StyleSheet, View } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { Image } from 'expo-image';
import Icon from '../Icon';
import Press from '../Press';
import Type from '../Type';
import { Skeleton } from '../Skeleton';
import { useToast } from '../Toast';
import useTheme from '../../hooks/useTheme';
import useAppStore from '../../store/useAppStore';
import { redesignTokens as pv } from '../../styles/theme';
import {
  loopKey, getDemonstration, ensureLoop, ensureNarration, discardLoop, discardNarration, isOffline, loopFailureStep, stepAt,
} from '../../lib/exerciseLoops';
import { useThumbUrl } from '../../lib/exerciseThumbs';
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
// A narration still not here by now is given up on, so the control never spins without end.
const NARRATION_WAIT_MS = 15000;
// After a sound change the video must report itself playing within this long, or it is put back.
const SILENT_MS = 4000;

function within(ms, job) {
  let timer = null;
  const late = new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('timed out')), ms); });
  return Promise.race([job, late]).finally(() => clearTimeout(timer));
}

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
      const uri = await within(NARRATION_WAIT_MS, ensureNarration(exercise, theme));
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
      // A seek the player refuses (iOS rejects an interrupted one) must not cost the sound: the narration joins the
      // video where it is, and videoStatus keeps the two together.
      let from = 0;
      try {
        await videoRef.current?.setStatusAsync({ positionMillis: 0 });
      } catch (_) {
        from = lastPosition.current;
      }
      if (stale()) { await release(player); return; }
      sound.current = player;
      pending.current = false;
      if (playingRef.current) await player.setStatusAsync({ positionMillis: from, shouldPlay: true });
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

/** The exercise's still, filling its box. `onMissing` when the picture cannot be had. */
function Still({ url, onMissing }) {
  return url ? (
    <Image source={{ uri: url }} cachePolicy="memory-disk" contentFit="cover" style={StyleSheet.absoluteFill} onError={onMissing} />
  ) : null;
}

/** In place of a video that cannot be shown: the still when there is one, and a plain line to try again. */
function LoopUnavailable({ exercise, theme, onRetry }) {
  const url = useThumbUrl(exercise, theme);
  const [missing, setMissing] = useState(null);
  return (
    <View testID="volyume-exercise-loop-unavailable">
      {url && missing !== url ? (
        <View
          accessible
          accessibilityRole="image"
          accessibilityLabel={`Picture of ${exercise.name}`}
          style={[styles.card, { backgroundColor: pv.loopBackdrop[theme] }]}
        >
          <Still url={url} onMissing={() => setMissing(url)} />
        </View>
      ) : null}
      <Press label="The video could not load. Tap to try again." onPress={onRetry} style={styles.retry}>
        <Type role="detail" tone="muted">The video could not load. Tap to try again.</Type>
      </Press>
    </View>
  );
}

/**
 * The player alone, memoised with stable callbacks: a sound press redraws the card around it and sends the native
 * player nothing.
 */
const LoopVideo = memo(function LoopVideo({ playerRef, uri, playing, isVideo, onLoad, onStatus, onError }) {
  return (
    <Video
      ref={playerRef}
      source={{ uri }}
      style={StyleSheet.absoluteFill}
      resizeMode={ResizeMode?.COVER ?? 'cover'}
      shouldPlay={playing}
      isLooping
      isMuted
      useNativeControls={false}
      onLoad={onLoad}
      {...(isVideo ? { onPlaybackStatusUpdate: onStatus, progressUpdateIntervalMillis: STATUS_INTERVAL_MS } : null)}
      onError={onError}
    />
  );
});

function LoopCard({ exercise, theme, demo, onStep }) {
  const t = useTheme();
  const toast = useToast();
  const focused = useIsFocused();
  const stillUrl = useThumbUrl(exercise, theme);
  // The in-app choice only: `reduceMotion` also carries the system setting, which does not hold this video.
  const reduceMotion = useAppStore((s) => s.accessibility?.reduceMotionUserPref);
  const [appState, setAppState] = useState(AppState.currentState);
  const [asked, setAsked] = useState(false);
  // The player on screen: a new `take` is a new player.
  const [shown, setShown] = useState({ take: 0, uri: demo.videoUri });
  const [failed, setFailed] = useState(false);
  const take = useRef(0); // the take whose events count; an older player's are ignored
  const failures = useRef(0);
  const mounted = useRef(true);
  const lastLoadedAt = useRef(0);
  const videoRef = useRef(null);
  const step = useRef(null);
  const isVideo = demo.kind === 'video';

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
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

  // Fetches the file if the phone no longer has it, then puts up a new player. The old one stays until then.
  const replay = async (action) => {
    take.current += 1;
    const mine = take.current;
    if (action === 'refetch') await discardLoop(exercise, theme);
    const uri = action === 'giveUp' ? null : await ensureLoop(exercise, theme);
    if (!mounted.current || take.current !== mine) return;
    if (uri) setShown({ take: mine, uri });
    else setFailed(true);
  };
  const recover = async (from, error) => {
    if (from !== take.current) return;
    const sound = narration.state;
    failures.current += 1;
    logError('ExerciseLoop.play', new Error(String(error)), { video: loopKey(exercise, theme), sound, failures: failures.current });
    stop();
    showStep(null);
    if (sound !== 'off') toast.show('The sound stopped. The video plays without it.', { variant: 'info' });
    // Claimed before the wait, so a second event from the same player is not a second failure.
    take.current += 1;
    const mine = take.current;
    const offline = await isOffline();
    if (mounted.current && take.current === mine) await replay(loopFailureStep(failures.current, offline));
  };

  const onStatus = (status) => {
    if (!status?.isLoaded) return;
    lastLoadedAt.current = Date.now();
    if (status.didJustFinish) failures.current = 0; // it played to its end, so the file is whole
    if (demo.cues && (playing || !reduceMotion)) {
      showStep(stepAt(demo.cues, status.didJustFinish ? 0 : (status.positionMillis || 0) / 1000));
    }
    narration.videoStatus(status);
  };

  // The latest handlers behind callbacks that never change, so LoopVideo is not redrawn by them.
  const live = useRef({});
  live.current = { recover, onStatus, playing };
  const shownTake = shown.take;
  // Founder 2026-12-24: it starts as soon as the Guide opens. On iOS the status props can lose a race with
  // the source being set, so playback is asked for again once loaded (only if it should be playing).
  const handleLoad = useCallback(() => {
    if (live.current.playing) videoRef.current?.setStatusAsync?.({ shouldPlay: true, isMuted: true, isLooping: true })?.catch?.(() => {});
  }, []);
  const handleStatus = useCallback((status) => {
    if (shownTake === take.current) live.current.onStatus(status);
  }, [shownTake]);
  const handleError = useCallback((e) => { live.current.recover(shownTake, e); }, [shownTake]);

  // A player can stop without an error event. Once sound has been touched, one that reports nothing is put back too.
  const soundTouched = useRef(false);
  if (narration.state !== 'off') soundTouched.current = true;
  useEffect(() => {
    if (!isVideo || !playing || !soundTouched.current) return undefined;
    const since = Date.now();
    const timer = setTimeout(() => {
      if (lastLoadedAt.current < since) live.current.recover(shownTake, 'no status after a sound change');
    }, SILENT_MS);
    return () => clearTimeout(timer);
  }, [isVideo, playing, narration.state, shownTake]);

  if (failed) {
    return (
      <LoopUnavailable
        exercise={exercise}
        theme={theme}
        onRetry={() => { failures.current = 0; setFailed(false); replay('replay'); }}
      />
    );
  }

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
        <Still url={stillUrl} />
        <LoopVideo
          key={shownTake}
          playerRef={videoRef}
          uri={shown.uri}
          playing={playing}
          isVideo={isVideo}
          onLoad={handleLoad}
          onStatus={handleStatus}
          onError={handleError}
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
          label={loading ? 'Cancel narration' : soundOn ? 'Turn narration off' : 'Turn narration on'}
          onPress={narration.state === 'off' ? narration.start : stop}
          accessibilityState={{ busy: loading }}
          style={[styles.button, styles.sound]}
          testID="volyume-exercise-narration"
        >
          {loading
            ? <ActivityIndicator size="small" color={t.colors.textPrimary} />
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
  // The key whose video could not be fetched, and how often it has been asked for again.
  const [missed, setMissed] = useState(null);
  const [tries, setTries] = useState(0);
  // A still is cut from its video, so having one means there is a video to miss.
  const hasStill = !!useThumbUrl(exercise, theme);

  useEffect(() => {
    if (!key) return undefined;
    let cancelled = false;
    setMissed(null);
    const show = (demo) => { if (!cancelled && demo) setLoop({ key, demo }); };
    (async () => {
      const cached = await getDemonstration(exercise, theme);
      if (cached) {
        show(cached);
        // A video kept from before its cue file arrived.
        if (!cached.cuesPath || cached.cues || await isOffline()) return;
      } else if (await isOffline()) {
        if (!cancelled) setMissed(key);
        return;
      }
      if (!cached && !cancelled) setWaiting(key);
      const fetched = await ensureLoop(exercise, theme) ? await getDemonstration(exercise, theme) : null;
      show(fetched);
      if (cancelled) return;
      setWaiting(null);
      if (!cached && !fetched) setMissed(key);
    })();
    return () => { cancelled = true; };
  // The key names the exercise and the theme.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, tries]);

  if (!key) return null;
  if (loop?.key !== key) {
    if (missed === key && hasStill) {
      return <View style={style}><LoopUnavailable exercise={exercise} theme={theme} onRetry={() => setTries((n) => n + 1)} /></View>;
    }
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
  retry: { minHeight: 48, justifyContent: 'center' },
  sound: { position: 'absolute', right: pv.space.xs, bottom: pv.space.xs },
});
