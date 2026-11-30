/**
 * The Today header's own parts (LOC-742 Step 4): the Community entry and the
 * offline line. Kept apart from TodayDesign.js because they read live data
 * (the cached Community `me`, the network state); the row parts there are pure
 * drawing and are imported by the shared Today line and panels.
 */
import { Pressable, StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { CountBadge } from '../Indicators';
import useCommunityMe from '../../hooks/useCommunityMe';
import useIsOffline from '../../hooks/useIsOffline';
import * as haptics from '../../lib/haptics';
import { useCommunityUnseenCount } from '../../lib/community/unseen';
import { navigateCrossTab } from '../../navigation/navigateCrossTab';
import { redesignTokens } from '../../styles/theme';
import { DesignText } from './TodayDesign';

const pv = redesignTokens;

/**
 * The people icon at the top right of Today that opens Community (the owner's
 * five-tab choice moved Community off the bar). A count badge appears only
 * when there is something new (S14): ink, never amber, nothing at zero. Opens
 * Community's root through `navigateCrossTab`, so the visit is the existing
 * screen_viewed event (the owner's measure of opens from Today). It mounts
 * `useCommunityMe`, the hook that publishes the Community unseen flag, so the
 * flag stays current while the legacy sync component is not on this path.
 */
export function TodayCommunityEntry({ navigation }) {
  useCommunityMe(); // loads the cached `me` and publishes the dot and the count
  const count = useCommunityUnseenCount(); // the SAME published state the dot reads
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={count > 0 ? `Community, ${count} new` : 'Community'}
      hitSlop={pv.hit.slop(44)}
      onPress={() => { haptics.selection(); navigateCrossTab(navigation, 'CommunityTab', 'Community'); }}
      style={styles.entry}
      testID="community-entry"
    >
      <Ionicons name="people-outline" size={24} color={pv.color.ink} />
      {count > 0 ? <View style={styles.entryBadge}><CountBadge count={count} /></View> : null}
    </Pressable>
  );
}

/** One muted line under the header while the phone reports no network (S11). */
export function TodayOfflineNotice() {
  const offline = useIsOffline();
  if (!offline) return null;
  return (
    <View accessibilityRole="text" accessibilityLiveRegion="polite" style={styles.notice} testID="offline-notice">
      <DesignText role="detailSmall" muted>Offline. Changes are saved on this phone.</DesignText>
    </View>
  );
}

const styles = StyleSheet.create({
  entry: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  entryBadge: { position: 'absolute', top: 2, right: -2 },
  notice: { paddingVertical: 8 },
});
