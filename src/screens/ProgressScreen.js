/**
 * ProgressScreen - the Progress tab's landing screen (LOC-742 Step 3, decision
 * D232). Registered only in the redesign shell (RootNavigator's ProgressStack,
 * the tab exists while REDESIGN_ENABLED is on).
 *
 * D231 (batch 4) folded the Progress tab into Coach; D232 puts it back. Step 6
 * composes the tab's final sections; this is the shell step's landing, so it
 * draws exactly what Coach drew for Progress, from the same component
 * (components/coach/CoachProgress.js, "Your progress" and "Looking back"):
 * same hooks, same derivations, same destinations, and the same safety rules
 * (Body withholds its figures under calm mode and an open ED flag; Progress
 * photos stay hidden while their pillar is suppressed). Nothing is re-derived
 * here, so nothing can disagree with Coach, and no figure or gate is touched.
 *
 * It carries what the Coach root carried for these rows: the scroll to top on a
 * re-tap of the tab, and the `focusWeightTrend` arrival (Today's weigh-in trend
 * door) that scrolls to the Body row.
 */
import { useRef, useCallback, useMemo } from 'react';
import { StyleSheet, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useScrollToTop } from '@react-navigation/native';

import ScreenHeader from '../components/ScreenHeader';
import CoachProgress from '../components/coach/CoachProgress';
import { colors, spacing } from '../styles/theme';
import useTheme from '../hooks/useTheme';

export default function ProgressScreen({ navigation, route }) {
  const t = useTheme();
  const live = useMemo(() => ({
    safe: { backgroundColor: t.colors.background },
    content: { paddingHorizontal: t.screenPadding },
  }), [t]);

  const scrollRef = useRef(null);
  useScrollToTop(scrollRef);
  const focusWeightTrend = !!route?.params?.focusWeightTrend;
  const clearFocusWeightTrend = useCallback(() => {
    navigation.setParams?.({ focusWeightTrend: undefined });
  }, [navigation]);

  return (
    <SafeAreaView style={[styles.safe, live.safe]} edges={['top']}>
      <ScrollView ref={scrollRef} contentContainerStyle={[styles.content, live.content]}>
        <ScreenHeader title="Progress" />
        <CoachProgress
          navigation={navigation}
          scrollRef={scrollRef}
          focusBody={focusWeightTrend}
          onFocusBodyDone={clearFocusWeightTrend}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, gap: spacing.lg, paddingBottom: spacing.xxxl },
});
