/**
 * TodayRedesignBody: the redesigned Today's page, in the approved order (LOC-742
 * Step 4, plan section 3): header with the date and the Community icon, the
 * "needs you" line, the main card, the weigh-in panel, the one offer, the
 * weekly evidence pane, the Community row and the plateau note.
 *
 * A layout shell only. HomeScreen owns every fact, gate and handler and hands
 * each region over already built (or null), so nothing here decides whether a
 * region shows: a region that is null leaves no gap. The shared parts it draws
 * with are in TodayDesign.js; with the redesign flag off HomeScreen never
 * renders this.
 */
import { View, StyleSheet } from 'react-native';
import ScreenHeader from '../ScreenHeader';
import { SkeletonCard } from '../Skeleton';
import TodayLine from './TodayLine';
import { TodayCommunityEntry, TodayOfflineNotice } from './TodayHeaderParts';
import { formatDate } from '../../lib/displayFormat';

/**
 * @param {{ navigation: any, loading: boolean, line: any, hero: any, weighIn: any,
 *   offer: any, quietOffer: any, week: any, coaching: any, evidence: any, community: any, plateau: any,
 *   now?: Date }} props
 */
export default function TodayRedesignBody({
  navigation, loading, line, hero, weighIn, offer, quietOffer, week, coaching, evidence, community, plateau, now,
}) {
  return (
    <View testID="today-redesign">
      <ScreenHeader
        title="Today"
        date={formatDate(now || new Date())}
        right={<TodayCommunityEntry navigation={navigation} />}
      />
      <TodayOfflineNotice />
      <TodayLine item={line} testID="today-line" />
      {loading ? (
        <View style={styles.skeleton}>
          <SkeletonCard height={64} />
          <SkeletonCard height={160} />
        </View>
      ) : null}
      {hero ? <View style={line ? styles.afterLine : styles.top}>{hero}</View> : null}
      {weighIn ? <View style={styles.gap}>{weighIn}</View> : null}
      {offer ? <View style={styles.gap}>{offer}</View> : null}
      {quietOffer ? <View style={styles.gap}>{quietOffer}</View> : null}
      {week ? <View style={styles.gapLg}>{week}</View> : null}
      {coaching ? <View style={styles.gapLg}>{coaching}</View> : null}
      {evidence ? <View style={styles.gap}>{evidence}</View> : null}
      {community ? <View style={styles.gap}>{community}</View> : null}
      {plateau ? <View style={styles.gap}>{plateau}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  top: { marginTop: 4 },
  afterLine: { marginTop: 14 },
  gap: { marginTop: 14 },
  gapLg: { marginTop: 22 },
  skeleton: { gap: 12, marginTop: 14 },
});
