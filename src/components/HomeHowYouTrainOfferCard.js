/**
 * HomeHowYouTrainOfferCard - the one-time Injuries & limitations offer on
 * Home (founder decision D134, 2026-09-03; renamed in copy by D152, the
 * file name is deliberately unchanged).
 *
 * Shown to a person with nothing set up under Injuries & limitations,
 * once the welcome card has retired and only when no ranked banner holds Home's attention
 * slot. It is an OFFER in the person's words, never a question that asks
 * them to classify themselves (banked research: the DfE door). Either
 * button dismisses it forever; HomeScreen also retires it by itself the
 * moment anything is set up. The gating lives in HomeScreen.js; this file
 * renders only the card's content, on the shared Card and Button.
 */
import { View, StyleSheet, Pressable } from 'react-native';
import Text from './Text';
import Ionicons from '@expo/vector-icons/Ionicons';
import { spacing, type, radius, redesignTokens } from '../styles/theme';
import Icon from './Icon';
import useTheme from '../hooks/useTheme';
import Card from './Card';
import Button from './Button';
import { TodayRow, TodayPanel } from './home/TodayDesign';

export default function HomeHowYouTrainOfferCard({ onSetUp, onDismiss }) {
  const t = useTheme();
  if (t.redesign) {
    // In a filled panel like every other block on Today (owner review on the phone, 19 Dec 2026).
    // LOC-869 (F-206, F-300): the approved frame's offer is a plain row, a short title and one
    // sentence, with no icon, no paragraph and no second button. The longer wording lives on
    // the Injuries & limitations screen it opens. "No thanks" is a close control at the right
    // (it retires the offer for good, same as the card's button did).
    return (
      <TodayPanel style={styles.offerRow} testID="home-how-you-train-offer">
        <View style={styles.offerBody}>
          <TodayRow
            first
            inPanel
            label="Any injuries or limitations?"
            detail="Tell us once and your plan and swaps will work around them."
            accessibilityLabel="Any injuries or limitations? Tell us once and your plan and swaps will work around them. Entirely optional. Set it up"
            onPress={onSetUp}
          />
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="No thanks. Hides this offer for good."
          hitSlop={redesignTokens.hit.slop(44)}
          onPress={onDismiss}
          style={styles.offerDismiss}
          testID="home-how-you-train-offer-dismiss"
        >
          <Icon name="close" role="inline" color={redesignTokens.color.muted} />
        </Pressable>
      </TodayPanel>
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
  offerRow: { flexDirection: 'row', alignItems: 'center' },
  offerBody: { flex: 1, minWidth: 0 },
  offerDismiss: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  card: { marginBottom: spacing.md },
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  icon: { width: 40, height: 40, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  copy: { flex: 1, minWidth: 0, gap: spacing.xs },
  title: { ...type.h3 },
  body: { ...type.bodySm },
  actions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md },
  action: { flex: 1 },
});
