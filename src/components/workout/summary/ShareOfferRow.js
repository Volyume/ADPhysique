/**
 * ShareOfferRow: the once-only "show your gym you trained" offer on the
 * summary (LOC-868, F-211). One quiet panel: the line, the accept as the solid
 * primary ("Show them") listed first, the decline as the tertiary text action
 * ("Not now"), then the tertiary link to the fuller sharing settings. The old
 * pair had the decline in an amber tint beside a grey accept; the order and the
 * weights are the kit's now.
 *
 * Presentation only. The words, and what each action does, are the screen's
 * (it owns the offer's gates, the seen flag and the writes); this draws what it
 * is given.
 */
import { StyleSheet, View } from 'react-native';
import Card from '../../Card';
import Button from '../../Button';
import Type from '../../Type';
import { spacing } from '../../../styles/theme';

/**
 * @param {{ text: string, linkText: string, onAccept: Function, onDecline: Function, onOpenSettings: Function }} props
 */
export default function ShareOfferRow({ text, linkText, onAccept, onDecline, onOpenSettings }) {
  return (
    <Card style={styles.card}>
      <Type role="body" paragraph>{text}</Type>
      <View style={styles.actions}>
        <Button
          title="Show them"
          variant="primary"
          fullWidth={false}
          onPress={onAccept}
          accessibilityLabel="Show people who follow you which days you trained"
        />
        <Button
          title="Not now"
          variant="tertiary"
          size="sm"
          fullWidth={false}
          onPress={onDecline}
          accessibilityLabel="Not now"
        />
      </View>
      <Button
        title={linkText}
        variant="tertiary"
        size="sm"
        fullWidth={false}
        onPress={onOpenSettings}
        accessibilityLabel="Share your workouts from your training profile"
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.md },
  actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: spacing.sm, rowGap: spacing.xs },
});
