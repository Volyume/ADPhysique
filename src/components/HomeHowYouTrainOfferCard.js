/**
 * HomeHowYouTrainOfferCard - the one-time Injuries and limitations offer on
 * Home (founder decision D134, 2026-09-03; renamed in copy by D152, the
 * file name is deliberately unchanged).
 *
 * Shown to a person with nothing set up under Injuries and limitations,
 * once the welcome card has retired and only when no ranked banner holds Home's attention
 * slot. It is an OFFER in the person's words, never a question that asks
 * them to classify themselves (banked research: the DfE door). Either
 * button dismisses it forever; HomeScreen also retires it by itself the
 * moment anything is set up. The gating lives in HomeScreen.js; this file
 * renders only the card's content, on the shared Card and Button.
 */
import { View, StyleSheet } from 'react-native';
import Text from './Text';
import Ionicons from '@expo/vector-icons/Ionicons';
import { spacing, type, radius } from '../styles/theme';
import useTheme from '../hooks/useTheme';
import Card from './Card';
import Button from './Button';
import PromptCard from './PromptCard';

export default function HomeHowYouTrainOfferCard({ onSetUp, onDismiss }) {
  const t = useTheme();
  if (t.redesign) {
    // Design audit 2026-12-19 (#12): the one dismissible prompt card, the same as the Community introduction and the
    // plan notice: title, line, the action word, and the cross.
    return (
      <PromptCard
        title="Injuries or limitations?"
        // Design round 2 (2026-12-19, V-001): the offer is one line, its action and the cross; the sentence it
        // carried is still read aloud by the accessibility label.
        actionLabel="Set it up"
        accessibilityLabel="Injuries or limitations? Tell us once and your plan and swaps will work around them. Entirely optional. Set it up"
        onPress={onSetUp}
        onDismiss={onDismiss}
        dismissLabel="No thanks. Hides this offer for good."
        testID="home-how-you-train-offer"
        dismissTestID="home-how-you-train-offer-dismiss"
      />
    );
  }
  return (
    <Card style={styles.card} accessibilityLabel="Anything Volyume should build your training around? Injuries, pain, long-term conditions or disabilities. Entirely optional.">
      <View style={styles.head}>
        <View style={[styles.icon, { backgroundColor: t.colors.primaryBg }]}>
          <Ionicons name="body-outline" size={20} color={t.colors.primary} />
        </View>
        <View style={styles.copy}>
          <Text style={[styles.title, { color: t.colors.textPrimary }]}>Anything Volyume should build your training around?</Text>
          <Text style={[styles.body, { color: t.colors.textSecondary }]}>
            Injuries, pain, long-term conditions or disabilities. Tell Volyume once and it takes them into account when choosing exercises and building your training. Entirely optional, and you can change it any time.
          </Text>
        </View>
      </View>
      <View style={styles.actions}>
        <Button title="Set it up" size="sm" onPress={onSetUp} fullWidth={false} style={styles.action} />
        <Button title="No thanks" variant="secondary" size="sm" onPress={onDismiss} fullWidth={false} style={styles.action} accessibilityLabel="No thanks. Hides this offer for good." />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: spacing.md },
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  icon: { width: 40, height: 40, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  copy: { flex: 1, minWidth: 0, gap: spacing.xs },
  title: { ...type.h3 },
  body: { ...type.bodySm },
  actions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md },
  action: { flex: 1 },
});
