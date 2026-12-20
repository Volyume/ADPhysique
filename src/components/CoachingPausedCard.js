/**
 * CoachingPausedCard: what a coaching page says while coaching is paused (lane F6, N-027).
 * The title, one plain line with the date, and ONE primary button, "Resume coaching". Used by the Coach tab's
 * status card, the check-in page opened by a deep link, and the decision page. No second control.
 */
import { View, StyleSheet } from 'react-native';
import Card from './Card';
import Type from './Type';
import Button from './Button';
import EmptyState from './EmptyState';
import { redesignTokens } from '../styles/theme';
import { PAUSE_COPY, pausedLine } from '../lib/coachingPause';

/**
 * Usability round one, R2-1 (2026-12-20): one look for "not set up" and "paused".
 * - Sub-screens (check-in, decision): the SAME kit EmptyState as CoachingSetupCard's not-set-up page (small bold
 *   heading, plain line, one primary button, no card).
 * - The Coach tab root (`hero`): the SAME card, type roles and gaps as that tab's own not-set-up hero (YouScreen).
 */
export default function CoachingPausedCard({ pausedAt, onResume, testID = 'coaching-paused', hero = false }) {
  if (hero) {
    return (
      <Card testID={testID} style={styles.hero}>
        <Type role="subject" accessibilityRole="header">{PAUSE_COPY.title}</Type>
        <Type role="sub" tone="muted" style={styles.heroText} testID={`${testID}-line`}>{pausedLine(pausedAt)}</Type>
        <Button
          title={PAUSE_COPY.resume}
          accessibilityLabel={PAUSE_COPY.resumeLabel}
          onPress={onResume}
          testID={`${testID}-resume`}
        />
      </Card>
    );
  }
  return (
    <View testID={testID}>
      <EmptyState
        icon="pause-outline"
        title={PAUSE_COPY.title}
        text={pausedLine(pausedAt)}
        actionLabel={PAUSE_COPY.resume}
        actionAccessibilityLabel={PAUSE_COPY.resumeLabel}
        onAction={onResume}
        primary
      />
    </View>
  );
}

const S = redesignTokens.space;
const styles = StyleSheet.create({
  hero: { marginTop: S.xs, gap: S.sm },
  heroText: { marginBottom: S.sm },
});
