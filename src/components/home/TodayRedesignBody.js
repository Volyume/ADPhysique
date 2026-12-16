/**
 * TodayRedesignBody: the redesigned Today's page, in the approved order (LOC-742
 * Step 4, plan section 3; reset to the approved frame by LOC-869): header with
 * the date and the Community icon, the "needs you" line, the Next-workout block,
 * the grey panel (morning weight and Nutrition), the one offer, the plateau note
 * and the Community row, "Your week", "Coaching" and the last workout.
 *
 * A layout shell only. HomeScreen owns every fact, gate and handler and hands
 * each region over already built (or null), so nothing here decides whether a
 * region shows: a region that is null leaves no gap. The shared parts it draws
 * with are in TodayDesign.js; with the redesign flag off HomeScreen never
 * renders this. A load that failed shows one calm row with a retry (F-301) and
 * never leaves the page silently short.
 */
import { View, StyleSheet } from 'react-native';
import ScreenHeader from '../ScreenHeader';
import { SkeletonCard } from '../Skeleton';
import TodayLine from './TodayLine';
import { TodayAttentionRow } from './TodayDesign';
import { Rule } from '../progress/PageParts';
import { TodayCommunityEntry, TodayOfflineNotice } from './TodayHeaderParts';
import { formatDate } from '../../lib/displayFormat';
import { redesignTokens } from '../../styles/theme';

const pv = redesignTokens;

/** Said when a loader failed and its region is missing. Plain, no blame, one way out. */
export const LOAD_ERROR_TEXT = 'Some of Today did not load.';

/**
 * The page's regions as keyed sections, in the approved order, so a lazy page
 * (VirtualPage, F-168) can build each one as its own row. The first carries
 * the page's testID. A region that is null is left out and leaves no gap.
 * @param {Parameters<typeof TodayRedesignBody>[0]} props
 * @returns {any[]}
 */
export function todayRedesignSections({
  navigation, loading, line, hero, weighIn, offer, week, coaching, lastWorkout, community, plateau, loadError = false, onRetry = null, now,
}) {
  const blocks = [
    { key: 'week', node: week },
    { key: 'coaching', node: coaching },
    { key: 'last', node: lastWorkout },
  ].filter((b) => b.node);
  return [
    <View key="today-head" testID="today-redesign">
      <ScreenHeader
        title="Today"
        date={formatDate(now || new Date())}
        right={<TodayCommunityEntry navigation={navigation} />}
      />
      <TodayOfflineNotice />
      {loadError && !loading ? (
        <TodayAttentionRow text={LOAD_ERROR_TEXT} actionLabel="Try again" onPress={onRetry ?? undefined} accessibilityLabel="Some of Today did not load. Try again." testID="today-load-error" />
      ) : null}
      <TodayLine item={line} testID="today-line" />
      {loading ? (
        <View style={styles.skeleton}>
          <SkeletonCard height={64} />
          <SkeletonCard height={160} />
        </View>
      ) : null}
    </View>,
    hero ? <View key="today-hero" style={line ? styles.afterLine : styles.top}>{hero}</View> : null,
    weighIn ? <View key="today-weigh" style={styles.gap}>{weighIn}</View> : null,
    offer ? <View key="today-offer" style={styles.gap}>{offer}</View> : null,
    plateau ? <View key="today-plateau" style={styles.gap}>{plateau}</View> : null,
    community ? <View key="today-community" style={styles.gap}>{community}</View> : null,
    // One rule between the blocks that follow the panel, as the approved frame draws them (R218).
    ...blocks.map((block, i) => (
      <View key={`today-${block.key}`} style={styles.gapLg}>
        {i > 0 ? <Rule style={styles.ruleGap} /> : null}
        {block.node}
      </View>
    )),
  ].filter(Boolean);
}

/**
 * @param {{ navigation: any, loading: boolean, line: any, hero: any, weighIn: any,
 *   offer: any, week: any, coaching: any, lastWorkout: any, community: any, plateau: any,
 *   loadError?: boolean, onRetry?: (() => void)|null, now?: Date }} props
 */
export default function TodayRedesignBody(props) {
  return <View>{todayRedesignSections(props)}</View>;
}

const styles = StyleSheet.create({
  top: { marginTop: pv.space.xs },
  afterLine: { marginTop: pv.space.lg },
  gap: { marginTop: pv.space.lg },
  gapLg: { marginTop: pv.space.xl },
  ruleGap: { marginBottom: pv.space.lg },
  skeleton: { gap: pv.space.md, marginTop: pv.space.lg },
});
