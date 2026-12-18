/**
 * ProgressScreen - the Progress tab's landing screen (LOC-742 Step 6; the tab
 * itself is the Step 3 shell, decision D232). Registered only in the redesign
 * shell (RootNavigator's ProgressStack: the tab exists while REDESIGN_ENABLED).
 *
 * The tab is composed from the sections the Coach tab drew for Progress
 * (components/progress/ProgressHome.js): Strength with its one-line
 * explanation, Bodyweight, Training this week, Personal best, Recovery,
 * Progress photos, and the doors to Consistency, Recaps and Year of lifts;
 * Lifts, Exercise progress and Body metrics open from the section links. Same
 * hooks, same derivations, same destinations and the same safety rules as
 * before (the Bodyweight figure and the photos row are withheld by the shared
 * derivations, not here). Nothing is re-derived in this file.
 *
 * With the redesign flag off the screen draws exactly what the shell step drew:
 * the Coach tab's own Progress component, so the landing the Step 3 tests pin
 * is unchanged.
 *
 * It carries what the Coach root carried for these rows: the scroll to top on a
 * re-tap of the tab, and the `focusWeightTrend` arrival (Today's weigh-in trend
 * door) that scrolls to Bodyweight.
 */
import { useRef, useCallback, useMemo } from 'react';
import { StyleSheet, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useScrollToTop } from '@react-navigation/native';

import ScreenHeader from '../components/ScreenHeader';
import { tabRootContentStyle } from '../components/Page';
import CoachProgress from '../components/coach/CoachProgress';
import ProgressHome from '../components/progress/ProgressHome';
import useProgressTab from '../hooks/useProgressTab';
import { colors, spacing, redesignTokens } from '../styles/theme';
import useTheme from '../hooks/useTheme';

// The redesigned landing reads its own single load; the flag-off landing leaves the loading to CoachProgress.
function RedesignedProgress({ navigation, scrollRef, focusBody, onFocusBodyDone }) {
  const data = useProgressTab();
  return (
    <ProgressHome
      navigation={navigation}
      data={data}
      scrollRef={scrollRef}
      focusBody={focusBody}
      onFocusBodyDone={onFocusBodyDone}
    />
  );
}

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

  const Body = t.redesign ? RedesignedProgress : CoachProgress;
  return (
    <SafeAreaView style={[styles.safe, live.safe]} edges={['top']}>
      <ScrollView ref={scrollRef} contentContainerStyle={[styles.content, live.content, tabRootContentStyle(t)]}>
        <ScreenHeader title="Progress" />
        <Body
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
  // The gap under the title comes from the page's own first block (its first row is a 44 dp heading), so
  // the scroller adds none of its own: one title-to-content distance on all five tabs.
  content: { padding: spacing.lg, paddingBottom: redesignTokens.space.tabBottom },
});
