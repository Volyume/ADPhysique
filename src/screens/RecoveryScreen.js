// Recovery (register D208). Founder, 2026-09-26: "Should we have a place in
// Progress exclusively for recovery rather than it being hidden behind a
// button for consistency? Have a think the best way because it looks like a
// good feature now hard to find." The lead's ruling, previewed to the
// founder the same day: a Recovery row in the top card on Progress opens
// this screen, which holds the Recovery section as it stood on Consistency.
// Consistency keeps the sessions milestone and everything else; the section
// moved, it was not copied, so there is one place to find it. The section's
// order is the founder's (by muscle, then speed, then ratings, 2026-09-26),
// and under D214 Q7 = A the first block leads with the answer line.
// The ScrollView ref goes down to the cards so a tap on the body figure can
// scroll the list to that muscle's row (D214, RC-12), the way the Volume
// heatmap scrolls to its rows.
// D228 item 6 (2026-10-15): the weekly volume review (CoachReviewScreen, the
// sets per muscle this week against the plan) lost its only door when the Today
// deload card went. It is one row here, directly after Recovery by muscle (the
// cards draw it through `afterByMuscle`, so they stay navigation-agnostic),
// and the screen is registered in the Progress stack so Back returns here.
import { useRef } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { SafeAreaView } from 'react-native-safe-area-context';
import { redesignTokens } from '../styles/theme';
import useTheme from '../hooks/useTheme';
import BackHeader from '../components/BackHeader';
import ReadinessCards from '../components/ReadinessCards';
import { NavRow } from '../components/NavRow';
import { usePageSide, PageHeader } from '../components/Page';
import useAppStore from '../store/useAppStore';
import Dropdown from '../components/Dropdown';
import Type from '../components/Type';
import { useToast } from '../components/Toast';
import { RECOVERY_OPTIONS } from '../lib/recoveryOptions';
import { logError } from '../lib/errorLog';

// F-151 (LOC-1206): the recovery level lives here, where the estimates it starts are shown. It was
// a dropdown on Adjust training plan, which the plan builder never reads. Saved on choosing, like
// the other single settings; the muscle recovery model reads it from the profile.

export default function RecoveryScreen({ navigation }) {
  const t = useTheme();
  const toast = useToast();
  const { user, userProfile, saveLocalProfile } = useAppStore(useShallow((s) => ({
    user: s.user, userProfile: s.userProfile, saveLocalProfile: s.saveLocalProfile,
  })));
  async function chooseRecovery(value) {
    if (!user?.id || value === (userProfile?.recoveryRating ?? 'average')) return;
    try {
      await saveLocalProfile(user.id, { ...(userProfile || {}), recoveryRating: value });
    } catch (e) {
      logError('RecoveryScreen.saveRecoveryRating', e, { userId: user?.id });
      toast.show('Could not save that. Please try again.', { variant: 'error' });
    }
  }
  const scrollRef = useRef(null);
  // F-432: page side padding from the token, never typed here.
  const side = usePageSide();
  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: t.colors.background }]} edges={['top', 'bottom']}>
      <PageHeader><BackHeader title="Recovery" /></PageHeader>
      <ScrollView ref={scrollRef} contentContainerStyle={[styles.content, { paddingHorizontal: side }]}>
        <ReadinessCards
          userId={user?.id}
          sections="recovery"
          scrollRef={scrollRef}
          onRateLastSession={(params) => navigation.navigate('WorkoutSummary', params)}
          speedControl={(
            // Design round 4 (2026-12-20, X-013): "How you recover" is the last part of the "Your recovery speed" row of the
            // "More about your recovery" panel (it was its own section). Its name is said to a screen reader through the
            // placeholder; the small line states what it starts.
            <View testID="recovery-rating-section" style={styles.block}>
              <Type role="label">How you recover</Type>
              <Type role="detail" tone="muted">Your starting estimate for the recovery times above. Your own workouts refine it over time.</Type>
              <Dropdown
                value={userProfile?.recoveryRating ?? 'average'}
                options={RECOVERY_OPTIONS}
                onChange={chooseRecovery}
                placeholder="How you recover"
                style={styles.field}
              />
            </View>
          )}
          // Round 8 (V8-009, 2026-12-20): the weekly volume review door is the first row of the "More about your recovery" panel,
          // not a panel of its own between sections.
          moreFirstRow={(
            <NavRow
              first
              inPanel
              icon="bar-chart-outline"
              label="Weekly volume review"
              sub="Sets per muscle this week"
              onPress={() => navigation.navigate('CoachReview')}
            />
          )}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { paddingVertical: redesignTokens.space.lg, gap: redesignTokens.space.sectionGap, paddingBottom: redesignTokens.space.xl },
  block: { gap: redesignTokens.space.sm },
  field: { marginBottom: 0 },
});
