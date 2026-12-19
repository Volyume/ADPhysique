/**
 * HomeCommunityIntroCard - the one-time Community introduction on Today
 * (social-discovery blueprint section 14, 2026-09-06).
 *
 * A new person has no labelled path to Community on Today until their
 * first workout summary; the header action is a glyph with no name. This
 * card names it once, after the first completed session, and leads with
 * what Community is for: connecting with people at your gym and your
 * friends, seeing each other's training weeks, and giving respect. Either
 * button dismisses it for good; HomeScreen also never shows it to someone
 * who already has a profile.
 * The gating lives in HomeScreen.js; this file renders only the content,
 * on the shared Card and Button, mirroring HomeHowYouTrainOfferCard.
 *
 * Lead visual review 2026-09-06, ruling V3: same shape as the Community
 * hub hero — `type.h3` title, `type.bodySm` `textSecondary` body, both
 * actions `sm`.
 */
import { View, StyleSheet } from 'react-native';
import Text from './Text';
import Ionicons from '@expo/vector-icons/Ionicons';
import { spacing, type, radius } from '../styles/theme';
import useTheme from '../hooks/useTheme';
import Card from './Card';
import Button from './Button';
import PromptCard from './PromptCard';

export const COMMUNITY_INTRO_TITLE = 'See who is training';
// V3a (docs/social-discovery-2026-09-06/81-VISUAL-RULINGS.md): drops the
// closing privacy sentence, matching the Community hub hero.
export const COMMUNITY_INTRO_BODY = 'Connect with people at your gym and your friends, see each other\'s training weeks, and give respect.';

export default function HomeCommunityIntroCard({ onOpen, onDismiss }) {
  const t = useTheme();
  if (t.redesign) {
    // Design audit 2026-12-19 (#12): the one dismissible prompt card (it was faded text on the page with a small
    // "Not now" box under it, beside the injuries offer's filled card). "Not now" is the card's cross, with the
    // same spoken name and the same handler.
    return (
      <PromptCard
        icon="community"
        title={COMMUNITY_INTRO_TITLE}
        line={COMMUNITY_INTRO_BODY}
        actionLabel="Have a look"
        accessibilityLabel={`Have a look at Community. ${COMMUNITY_INTRO_BODY}`}
        onPress={onOpen}
        onDismiss={onDismiss}
        dismissLabel="Not now. Hides this introduction for good."
        testID="home-community-intro"
      />
    );
  }
  return (
    <Card style={styles.card} accessibilityLabel={`${COMMUNITY_INTRO_TITLE}. ${COMMUNITY_INTRO_BODY}`}>
      <View style={styles.head}>
        <View style={[styles.icon, { backgroundColor: t.colors.primaryBg }]}>
          <Ionicons name="people-outline" size={20} color={t.colors.primary} />
        </View>
        <View style={styles.copy}>
          <Text style={[styles.title, { color: t.colors.textPrimary }]}>{COMMUNITY_INTRO_TITLE}</Text>
          <Text style={[styles.body, { color: t.colors.textSecondary }]}>{COMMUNITY_INTRO_BODY}</Text>
        </View>
      </View>
      <View style={styles.actions}>
        <Button title="Have a look" icon="community" size="sm" onPress={onOpen} fullWidth={false} accessibilityLabel="Have a look at Community" />
        <Button title="Not now" variant="secondary" size="sm" onPress={onDismiss} fullWidth={false} accessibilityLabel="Not now. Hides this introduction for good." />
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
});
