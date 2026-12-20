/**
 * CoachingPausedCard: what a coaching page says while coaching is paused (lane F6, N-027).
 * The title, one plain line with the date, and ONE primary button, "Resume coaching". Used by the Coach tab's
 * status card, the check-in page opened by a deep link, and the decision page. No second control.
 */
import { View, StyleSheet } from 'react-native';
import Card from './Card';
import Type from './Type';
import Button from './Button';
import { redesignTokens } from '../styles/theme';
import { PAUSE_COPY, pausedLine } from '../lib/coachingPause';

export default function CoachingPausedCard({ pausedAt, onResume, testID = 'coaching-paused', bare = false }) {
  const body = (
    <View style={styles.stack}>
      <Type role="subject" accessibilityRole="header">{PAUSE_COPY.title}</Type>
      <Type role="sub" tone="muted" testID={`${testID}-line`}>{pausedLine(pausedAt)}</Type>
      <View style={styles.action}>
        <Button
          title={PAUSE_COPY.resume}
          accessibilityLabel={PAUSE_COPY.resumeLabel}
          onPress={onResume}
          testID={`${testID}-resume`}
        />
      </View>
    </View>
  );
  if (bare) return <View testID={testID}>{body}</View>;
  return <Card padding="lg" testID={testID}>{body}</Card>;
}

const S = redesignTokens.space;
const styles = StyleSheet.create({
  stack: { gap: S.xs },
  action: { marginTop: S.md },
});
