/**
 * CommunityHeaderButton - the people icon on Today's header (LOC-742 Step 3,
 * decision D232). Rendered only while the redesign flag is on: Community is off
 * the tab bar then, and this is its door on Today (Coach has the other, a row).
 *
 * It opens Community through openCommunityDoor (the unread thing when lit,
 * otherwise the ROOT) and so through navigateCrossTab, so the visit is counted
 * by the existing screen_viewed event (screen "Community", from_screen "Home"),
 * which is how the owner's D3 measure reads opens from Today against opens from
 * Coach (from_screen "You") with no new event and no schema change.
 *
 * Drawn as the approved CommunityEntry: a bare 24 icon with no box or fill, in a
 * target of at least the design's minimum hit area. Something new is an ink dot
 * (the kit's Dot, never amber), never a count and nothing at zero (suggestion
 * S14; the store holds only a yes or no): `community.unseen` is the flag
 * CommunityUnseenSync publishes from the cached Community `me`, which was the
 * tab bar's dot. The spoken label says something is new, so the dot is never the
 * only signal.
 */
import { View, Pressable, StyleSheet } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';

import useAppStore from '../../store/useAppStore';
import useTheme from '../../hooks/useTheme';
import * as haptics from '../../lib/haptics';
import { openCommunityDoor } from '../../lib/community/communityDoor';
import { radius, spacing, iconSize, redesignTokens } from '../../styles/theme';
import { themedStyles } from '../../hooks/useThemedStyles';

export default function CommunityHeaderButton({ navigation }) {
  const t = useTheme();
  const unseen = useAppStore((s) => !!s.community?.unseen);
  const styles = themedStyles(buildStyles, t);
  return (
    <Pressable
      onPress={() => {
        haptics.selection();
        openCommunityDoor(navigation, unseen);
      }}
      // The approved CommunityEntry: a bare 24 icon, no fill, in a target of at
      // least the design's minimum hit area (48 on Android, 44 on iOS) made by
      // the slop, so the header keeps its height.
      hitSlop={redesignTokens.hit.slop(iconSize.lg)}
      style={styles.icon}
      accessibilityRole="button"
      accessibilityLabel={unseen ? 'Community, something new' : 'Community'}
    >
      <View>
        <Ionicons name="people-outline" size={iconSize.lg} color={t.colors.textPrimary} />
        {unseen ? <View style={styles.dot} pointerEvents="none" /> : null}
      </View>
    </Pressable>
  );
}


function buildStyles(t) {
  return StyleSheet.create({
    icon: { width: iconSize.lg, height: iconSize.lg, alignItems: 'center', justifyContent: 'center' },
    dot: {
      position: 'absolute',
      top: -spacing.xxs,
      right: -spacing.xxs,
      width: spacing.sm,
      height: spacing.sm,
      borderRadius: radius.full,
      borderWidth: StyleSheet.hairlineWidth,
      backgroundColor: t.colors.textPrimary,
      borderColor: t.colors.background,
    },
  });
}
