/**
 * ClipPlayer: a workout video playing under its row in the videos sheet
 * (D229 fresh-eyes should-fix 15; rebuilt under addendum 17).
 *
 * The native video view (expo-av, already in the build for the rest
 * timer's sounds), muted, looping, sized to the video's own shape inside
 * `maxWidth`. No Skia view: the live Skia canvases crashed inside RNSkia's
 * redraw on iOS (Sentry VOLYUME-3M), so nothing on a video surface draws
 * through one any more. Tap to pause and play.
 */
import { useRef, useState } from 'react';
import { View, StyleSheet, TouchableOpacity } from 'react-native';
import Text from '../Text';
import useTheme from '../../hooks/useTheme';
import { radius, spacing } from '../../styles/theme';
import { logError } from '../../lib/errorLog';
import { themedStyles } from '../../hooks/useThemedStyles';

let Video = null;
let ResizeMode = null;
try {
  const av = require('expo-av');
  Video = av.Video;
  ResizeMode = av.ResizeMode;
} catch (_e) { /* a build without expo-av shows the line below */ }

const PORTRAIT = 16 / 9;

export default function ClipPlayer({ uri, maxWidth }) {
  const t = useTheme();
  const styles = themedStyles(buildStyles, t);
  const [paused, setPaused] = useState(false);
  const [ratio, setRatio] = useState(PORTRAIT);
  const ref = useRef(null);
  const width = Math.max(0, Number(maxWidth) || 0);
  const height = Math.round(width * ratio);

  if (!Video || !uri) {
    return <Text style={styles.line}>This video cannot be played on this device.</Text>;
  }
  return (
    <TouchableOpacity
      onPress={() => setPaused((p) => !p)}
      accessibilityRole="button"
      accessibilityLabel={paused ? 'Play the video' : 'Pause the video'}
      style={[styles.frame, { width, height }]}
      testID="clip-player"
    >
      <Video
        ref={ref}
        source={{ uri }}
        style={{ width, height }}
        resizeMode={ResizeMode?.CONTAIN ?? 'contain'}
        shouldPlay={!paused}
        isLooping
        isMuted
        useNativeControls={false}
        onReadyForDisplay={(e) => {
          const w = Number(e?.naturalSize?.width) || 0;
          const h = Number(e?.naturalSize?.height) || 0;
          if (w > 0 && h > 0) setRatio(h / w);
        }}
        onError={(e) => { logError('ClipPlayer.play', new Error(String(e))); }}
      />
      {paused ? (
        <View style={styles.pausedBadge} pointerEvents="none">
          <Text style={styles.pausedText}>Tap to play</Text>
        </View>
      ) : null}
    </TouchableOpacity>
  );
}

function buildStyles(t) {
  return StyleSheet.create({
    frame: {
      borderRadius: radius.md,
      overflow: 'hidden',
      marginTop: spacing.sm,
      alignSelf: 'center',
      backgroundColor: t.colors.surface2,
    },
    line: { marginTop: spacing.sm, ...t.type.bodySm, color: t.colors.textMuted },
    pausedBadge: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
    pausedText: { ...t.type.bodyStrong, color: t.colors.textPrimary },
  });
}


