/**
 * ShareOfferRow: the once-only "show your gym you trained" offer on the
 * summary (LOC-868, F-211). One quiet panel: the line, the accept as the solid
 * primary ("Show them") listed first, the decline ("Not now") its equal secondary
 * partner, then the muted link to the fuller sharing settings. The old
 * pair had the decline in an amber tint beside a grey accept; the order and the
 * weights are the kit's now.
 *
 * Presentation only. The words, and what each action does, are the screen's
 * (it owns the offer's gates, the seen flag and the writes); this draws what it
 * is given.
 */
import { StyleSheet } from 'react-native';
import Card from '../../Card';
import Button from '../../Button';
import ButtonPair from '../../ButtonPair';
import Type from '../../Type';
import { spacing } from '../../../styles/theme';

/**
 * Design pass round 3 (2026-12-19): the two answers are the kit pair, equal halves (the primary and a secondary;
 * "Not now" was a bare text beside a solid button, off its line), and the link under them is a left-aligned muted
 * sub line (it was centred and bold). The words, the order and every handler are as they were.
 * @param {{ text: string, linkText: string, onAccept: Function, onDecline: Function, onOpenSettings: Function }} props
 */
export default function ShareOfferRow({ text, linkText, onAccept, onDecline, onOpenSettings }) {
  return (
    <Card style={styles.card}>
      <Type role="body" paragraph>{text}</Type>
      {/* ButtonPair stacks the two at large text, so a decision is never cut off (F-454). */}
      <ButtonPair
        equal
        primary={(
          <Button
            title="Show them"
            variant="secondary"
            onPress={onAccept}
            accessibilityLabel="Show people who follow you which days you trained"
          />
        )}
        secondary={(
          <Button
            title="Not now"
            variant="secondary"
            onPress={onDecline}
            accessibilityLabel="Not now"
          />
        )}
      />
      {/* Re-pinned 2026-12-20: no bare text controls (lane T): the sentence is plain muted text and the door is its own control. */}
      <Type role="sub" tone="muted">{linkText}</Type>
      <Button
        title="Training profile"
        variant="tertiary"
        size="sm"
        fullWidth={false}
        trailingIcon="chevron-forward"
        style={styles.link}
        onPress={onOpenSettings}
        accessibilityLabel="Share your workouts from your training profile"
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.md },
  link: { alignSelf: 'flex-start' },
});
