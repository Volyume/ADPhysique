/**
 * ExerciseThumb: the small still of an exercise beside its name in a list.
 *
 * A fixed square at every moment, so a row never moves: the picture is drawn over a quiet tile with the training glyph,
 * and the tile is what shows while it loads, offline, and for a custom exercise (which has no picture). Never a
 * spinner. Hidden from screen readers and not a control: the row it sits in names the exercise.
 */
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import Icon from './Icon';
import useTheme from '../hooks/useTheme';
import { redesignTokens as pv } from '../styles/theme';
import { useThumbUrl } from '../lib/exerciseThumbs';

/** `row` stands beside two lines of text; `small` where a row has less room. */
export const THUMB_SIZES = Object.freeze({ row: 44, small: 32 });

/** @param {{ exercise: any, size?: 'row'|'small', style?: any }} props */
export default function ExerciseThumb({ exercise, size = 'row', style }) {
  const t = useTheme();
  const theme = t.resolvedTheme === 'light' ? 'light' : 'dark';
  const url = useThumbUrl(exercise, theme);
  const [failed, setFailed] = useState(null);
  const side = THUMB_SIZES[size];
  return (
    <View
      style={[styles.tile, { width: side, height: side, backgroundColor: pv.loopBackdrop[theme] }, style]}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      testID="volyume-exercise-thumb"
    >
      <Icon name="train" role={size === 'small' ? 'inline' : 'row'} color={t.colors.textDisabled} />
      {url && failed !== url ? (
        <Image
          source={{ uri: url }}
          // A reused list row drops the last exercise's picture at once instead of holding it until this one arrives.
          recyclingKey={url}
          cachePolicy="memory-disk"
          contentFit="cover"
          style={StyleSheet.absoluteFill}
          onError={() => setFailed(url)}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  tile: { flexShrink: 0, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', borderRadius: pv.round.secondary },
});
