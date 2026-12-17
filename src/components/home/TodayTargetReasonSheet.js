/**
 * TodayTargetReasonSheet: the reason behind today's calorie target, opened on
 * demand from the info control on Today's Nutrition row (F-203, owner answer
 * 11 Dec 2026). Presentation only: the title and lines are the pure reason-code
 * function's (lib/home/todayTargetReason.js), unchanged. "How these numbers are
 * worked out" opens Nutrition targets, where the full working already lives.
 *
 * @param {{ visible: boolean, reason: ({ title: string, more: string, lines: Array<{id: string, text: string}> }|null),
 *   onClose: Function, onMore: Function }} props
 */
import { StyleSheet, View } from 'react-native';
import BottomSheet from '../BottomSheet';
import Button from '../Button';
import { redesignTokens } from '../../styles/theme';
import { DesignText } from './TodayDesign';

const pv = redesignTokens;

export default function TodayTargetReasonSheet({ visible, reason, onClose, onMore }) {
  return (
    <BottomSheet visible={visible && !!reason} onClose={onClose} accessibilityLabel={reason?.title ?? 'Your calorie target'}>
      {reason ? (
        <View testID="today-target-reason">
          <DesignText role="sheetTitle" accessibilityRole="header">{reason.title}</DesignText>
          <View style={styles.lines}>
            {reason.lines.map((line) => (
              <DesignText key={line.id} role="body">{line.text}</DesignText>
            ))}
          </View>
          <Button title={reason.more} variant="secondary" onPress={onMore} style={styles.action} />
        </View>
      ) : null}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  lines: { gap: pv.space.sm, marginTop: pv.space.md },
  action: { marginTop: pv.space.lg },
});
