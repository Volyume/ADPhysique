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
import { TodayHeaderDoors, TodayOfflineNotice, TodayRestoreNotice } from './TodayHeaderParts';
import useDeviceRestore from '../../hooks/useDeviceRestore';
import { formatDate } from '../../lib/displayFormat';
import { redesignTokens } from '../../styles/theme';

const pv = redesignTokens;

/** Said when a loader failed and its region is missing. Plain, no blame, one way out. */
export const LOAD_ERROR_TEXT = 'Some of Today did not load.';

/**
 * @param {{ navigation: any, loading: boolean, line: any, hero: any, weighIn: any,
 *   offer: any, week: any, coaching: any, lastWorkout: any, community: any, plateau: any,
 *   loadError?: boolean, onRetry?: (() => void)|null, now?: Date }} props
 */
export default function TodayRedesignBody({ navigation, loadError = false, onRetry = null, now, ...regions }) {
  const restore = useDeviceRestore();
  // On a new phone a region stays a skeleton until its own data lands, never "Choose your plan" or "Not logged".
  const { loading, week, coaching, lastWorkout, community, plateau } = regions;
  const { waitingForPlan } = restore;
  const line = waitingForPlan ? null : regions.line;
  const offer = waitingForPlan ? null : regions.offer;
  const hero = waitingForPlan && !loading ? <SkeletonCard height={160} /> : regions.hero;
  const weighIn = restore.waitingForWeighIns ? null : regions.weighIn;
  const blocks = [
    { key: 'week', node: week },
    { key: 'coaching', node: coaching },
    { key: 'last', node: lastWorkout },
  ].filter((b) => b.node);
  return (
    <View testID="today-redesign">
      <ScreenHeader
        title="Today"
        date={formatDate(now || new Date())}
        right={<TodayHeaderDoors navigation={navigation} />}
      />
      <TodayOfflineNotice />
      <TodayRestoreNotice restore={restore} />
      {loadError && !loading ? (
        <TodayAttentionRow text={LOAD_ERROR_TEXT} actionLabel="Try again" onPress={onRetry ?? undefined} accessibilityLabel="Some of Today did not load. Try again." testID="today-load-error" />
      ) : null}
      {/* Design audit r8 V-001: when both a "needs you" line and an offer are showing, they read as ONE quiet block (one
          panel, a hairline between, each keeping its own cross) instead of two banners a screen apart. Which of them
          shows is still the arbiter's call; this only places them. */}
      {line && offer ? (
        <View style={[styles.lineTop, styles.group]} testID="today-banner-group">
          <TodayLine item={line} testID="today-line" />
          <View style={styles.groupRule} />
          {offer}
        </View>
      ) : line ? <View style={styles.lineTop}><TodayLine item={line} testID="today-line" /></View> : null}
      {loading ? (
        <View style={styles.skeleton}>
          <SkeletonCard height={64} />
          <SkeletonCard height={160} />
        </View>
      ) : null}
      {hero ? <View style={line ? styles.afterLine : styles.top}>{hero}</View> : null}
      {weighIn ? <View style={styles.gap}>{weighIn}</View> : null}
      {offer && !line ? <View style={styles.gap}>{offer}</View> : null}
      {plateau ? <View style={styles.gap}>{plateau}</View> : null}
      {community ? <View style={styles.gap}>{community}</View> : null}
      {/* Each block is a heading and one panel; the section gap alone separates them (no rule on the page). */}
      {blocks.map((block) => (
        <View key={block.key} style={styles.gapLg}>
          {block.node}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  top: { marginTop: pv.space.tabTitleToContent - pv.space.eyebrowRowInset },
  lineTop: { marginTop: pv.space.xs },
  group: { backgroundColor: pv.color.surface, borderRadius: pv.round.panel, borderWidth: pv.color.panelEdgeWidth, borderColor: pv.color.panelEdge, overflow: 'hidden' },
  groupRule: { height: StyleSheet.hairlineWidth, backgroundColor: pv.color.lineInPanel, marginHorizontal: pv.space.lg },
  afterLine: { marginTop: pv.space.lg },
  gap: { marginTop: pv.space.lg },
  gapLg: { marginTop: pv.space.sectionGap },
  skeleton: { gap: pv.space.md, marginTop: pv.space.lg },
});
