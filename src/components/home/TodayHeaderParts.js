/**
 * The Today header's own parts (LOC-742 Step 4): the Community entry and the
 * offline line. Kept apart from TodayDesign.js because they read live data
 * (the cached Community `me`, the network state); the row parts there are pure
 * drawing and are imported by the shared Today line and panels.
 */
import { Pressable, StyleSheet, View } from 'react-native';
import Icon from '../Icon';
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
    <DoorPress
      label={count > 0 ? `Community, ${count} new` : 'Community'}
      onPress={() => { haptics.selection(); navigateCrossTab(navigation, 'CommunityTab', 'Community'); }}
      testID="community-entry"
    >
      <Icon name="community" role="control" color={pv.color.ink} />
      {count > 0 ? <View style={styles.entryBadge}><CountBadge count={count} /></View> : null}
    </DoorPress>
  );
}

/** One icon door in the header: a 44 dp target, a role and a spoken label. */
function DoorPress({ label, onPress, testID, children }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={pv.hit.slop(44)}
      onPress={onPress}
      style={styles.entry}
      testID={testID}
    >
      {children}
    </Pressable>
  );
}

/**
 * F3-6 (N-028, 2026-12-20): the settings door on Today, beside the people icon. It opens the same Settings
 * screen the Coach tab's "Settings" row opens (navigation.navigate('Settings'), the root stack's screen).
 */
export function TodaySettingsEntry({ navigation }) {
  return (
    <DoorPress label="Settings" onPress={() => { haptics.selection(); navigation.navigate('Settings'); }} testID="settings-entry">
      <Icon name="settings" role="control" color={pv.color.ink} />
    </DoorPress>
  );
}

/** The two doors at the top right of Today, side by side. */
export function TodayHeaderDoors({ navigation }) {
  return (
    <View style={styles.doors}>
      <TodaySettingsEntry navigation={navigation} />
      <TodayCommunityEntry navigation={navigation} />
    </View>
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
  doors: { flexDirection: 'row', alignItems: 'center' },
  entryBadge: { position: 'absolute', top: 2, right: -2 },
  notice: { paddingVertical: pv.space.sm },
});
