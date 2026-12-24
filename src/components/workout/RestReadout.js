/**
 * RestReadout: the rest countdown as one quiet line, for a sheet that covers the rest panel (the exercise picker, the
 * swap sheet and the picker's Guide). It only reads the timer: no control, and nothing at all when no rest is running
 * or over. It subscribes for itself, so a tick never re-renders the sheet it sits in.
 */
import { StyleSheet, View } from 'react-native';
import Type from '../Type';
import Icon from '../Icon';
import useAppStore from '../../store/useAppStore';
import { useRestOverSeconds } from '../../lib/restOver';
import { formatSeconds } from '../../lib/workoutHelpers';
import { redesignTokens as pv } from '../../styles/theme';

export default function RestReadout({ style }) {
  const left = useAppStore((s) => (s.restTimerActive ? s.restTimerRemaining : 0));
  const over = useRestOverSeconds();
  if (!(left > 0) && over == null) return null;
  // "+0:12" as the rest panel writes it: short enough to sit beside a title without wrapping it.
  const text = left > 0 ? `Rest ${formatSeconds(left)}` : `Rest +${formatSeconds(over)}`;
  const spoken = left > 0 ? text : `Rest over by ${formatSeconds(over)}`;
  return (
    <View style={[styles.line, style]} accessible accessibilityLabel={spoken} testID="volyume-rest-line">
      <Icon name="timer-outline" role="inline" color={pv.color.muted} />
      <Type role="label" numberOfLines={1} style={styles.figure}>{text}</Type>
    </View>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: 'row', alignItems: 'center', gap: pv.space.xs },
  figure: { fontVariant: ['tabular-nums'] },
});
