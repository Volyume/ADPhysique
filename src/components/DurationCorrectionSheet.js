// Finish-time prompt for a workout whose length is plainly not the time trained: a long gap with no logged activity
// (brief section 7), several sets in under two minutes, or a clock left running for hours. One sheet: keep the recorded duration, use the suggested
// one, or type a corrected number of minutes. Closing it keeps the recorded
// duration; it never ends or alters the workout by itself.
import { useState, useEffect } from 'react';
import { View, StyleSheet } from 'react-native';
import BottomSheet from './BottomSheet';
import Button from './Button';
import TextField from './TextField';
import Type from './Type';
import { parseCorrectedMinutes } from '../lib/durationGap';
import { plural } from '../lib/displayFormat';
import { spacing } from '../styles/theme';

const hm = (m) => (m < 1 ? 'under 1 min' : m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`);

/**
 * @param {{ visible: boolean, recordedMinutes: number, suggestedMinutes: number, gapMinutes: number,
 *   reason?: ('gap'|'short'|'long'|null), setCount?: number, onChoose: (minutes: number) => void }} props
 */
export default function DurationCorrectionSheet({ visible, recordedMinutes, suggestedMinutes, gapMinutes, reason = 'gap', setCount = 0, onChoose }) {
  const [text, setText] = useState(String(suggestedMinutes));
  useEffect(() => { if (visible) setText(String(suggestedMinutes)); }, [visible, suggestedMinutes]);
  const typed = parseCorrectedMinutes(text);
  const why = reason === 'short' || reason === 'long'
    ? `The workout is recorded as ${hm(recordedMinutes)} for ${setCount} ${plural(setCount, 'set')}. Is that right? Keep it, or enter the time you actually trained.`
    : `There was a gap of ${hm(gapMinutes)} with no sets logged. The workout is recorded as ${hm(recordedMinutes)}. Keep that, or enter the time you actually trained.`;
  return (
    <BottomSheet visible={visible} onClose={() => onChoose(recordedMinutes)} keyboardAvoiding accessibilityLabel="Check workout length">
      <Type role="section">Check workout length</Type>
      <Type role="sub" tone="muted" style={styles.gap}>
        {why}
      </Type>
      <View style={styles.field}>
        <TextField
          label="Minutes trained"
          value={text}
          onChangeText={setText}
          keyboardType="number-pad"
          accessibilityLabel="Minutes trained"
        />
      </View>
      <View style={styles.buttons}>
        <Button
          title={typed ? `Use ${hm(typed)}` : 'Enter minutes'}
          disabled={!typed}
          onPress={() => typed && onChoose(typed)}
        />
        <Button title={`Keep ${hm(recordedMinutes)}`} variant="secondary" onPress={() => onChoose(recordedMinutes)} />
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  gap: { marginTop: spacing.xs },
  field: { marginTop: spacing.md },
  buttons: { marginTop: spacing.md, gap: spacing.sm },
});
