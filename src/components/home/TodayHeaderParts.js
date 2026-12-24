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
import { openCommunityDoor } from '../../lib/community/communityDoor';
import { redesignTokens } from '../../styles/theme';
import useAppStore from '../../store/useAppStore';
import { DesignText, TodayAttentionRow } from './TodayDesign';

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
      onPress={() => { haptics.selection(); openCommunityDoor(navigation, count > 0); }}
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

// The settings door added to this header on 2026-12-20 (usability round two, N-028) was taken out again the same
// day: the founder's approved-screens note says "No header buttons or settings gear on any tab root", and the
// one-door guard (F-337, designSystemSweep) holds Settings to the Coach screen's row. A founder direction is not
// re-ruled by the lead; the finding goes to the founder as a question instead.

/** The door at the top right of Today (Community). Kept as its own part so the header has one slot to fill. */
export function TodayHeaderDoors({ navigation }) {
  return (
    <View style={styles.doors}>
      <TodayCommunityEntry navigation={navigation} />
    </View>
  );
}

/**
 * One muted line under the header while the phone reports no network (S11), or while the sign-in on
 * this phone is waiting for one (src/lib/savedAccount.js).
 */
export function TodayOfflineNotice() {
  const offline = useIsOffline();
  const signInPending = useAppStore((s) => s.signInPending);
  if (!offline && !signInPending) return null;
  return (
    <TodayNoticeLine testID="offline-notice">
      {signInPending
        ? 'Offline. Changes are saved on this phone. You will be signed in again when you are back online.'
        : 'Offline. Changes are saved on this phone.'}
    </TodayNoticeLine>
  );
}

/** One muted line in the same slot, spoken as it changes. */
function TodayNoticeLine({ children, testID }) {
  return (
    <View accessibilityRole="text" accessibilityLiveRegion="polite" style={styles.notice} testID={testID}>
      <DesignText role="detailSmall" muted>{children}</DesignText>
    </View>
  );
}

/** The restore onto a new phone (useDeviceRestore): what has arrived, when it is all here, and a retry if it failed. */
export function TodayRestoreNotice({ restore }) {
  if (!restore.line) return null;
  if (restore.status === 'failed') {
    return <TodayAttentionRow text={restore.line} actionLabel="Try again" onPress={restore.retry} testID="restore-failed" />;
  }
  return <TodayNoticeLine testID="restore-notice">{restore.line}</TodayNoticeLine>;
}

const styles = StyleSheet.create({
  entry: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  doors: { flexDirection: 'row', alignItems: 'center' },
  entryBadge: { position: 'absolute', top: 2, right: -2 },
  notice: { paddingVertical: pv.space.sm },
});
