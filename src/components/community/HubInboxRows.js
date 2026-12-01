/**
 * HubInboxRows (LOC-742 Step 9; review item 32): Messages and Notifications as
 * two labelled rows under every Community segment, as the approved Community
 * screen has them, in place of the three unlabelled header glyphs. Each row is
 * the approved hairline row (a label, a chevron, 48 dp or taller) and carries
 * the S14 mark when something is new and nothing otherwise: an ink count on
 * Messages, an ink dot on Notifications. A count of zero draws nothing at all.
 *
 * The spoken label carries the same news ("Messages, 3 unread",
 * "Notifications, new activity"), so no state rests on a mark alone.
 *
 * `HubSearchRow` is the one labelled Search row a reader WITHOUT a profile
 * gets in the same place, because the old header's search glyph is gone and
 * they have no People segment to reach Find people from.
 *
 * Props: marks (from `inboxMarks`), onMessages, onNotifications. Only the
 * redesigned Hub draws this; the old Hub keeps its header glyphs.
 */
import { View, StyleSheet } from 'react-native';
import Text from '../Text';
import Ionicons from '@expo/vector-icons/Ionicons';
import PressableCard from '../PressableCard';
import { CountBadge, Dot } from '../Indicators';
import useTheme from '../../hooks/useTheme';
import { designRole } from '../../styles/designRole';
import { redesignTokens } from '../../styles/theme';

function InboxRow({ label, accessibilityLabel, mark, first, onPress }) {
  const t = useTheme();
  const role = designRole('label', t.colors.textPrimary);
  return (
    <PressableCard
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={[styles.row, !first && { borderTopColor: t.colors.borderSubtle, borderTopWidth: StyleSheet.hairlineWidth * 2 }]}
    >
      <Text maxFontSizeMultiplier={role.maxFontSizeMultiplier} style={[role.style, styles.label]}>{label}</Text>
      {mark}
      <Ionicons name="chevron-forward" size={17} color={t.colors.textMuted} />
    </PressableCard>
  );
}

/** The labelled Search row for a reader who has not joined Community. */
export function HubSearchRow({ onPress }) {
  return (
    <View style={styles.group}>
      <InboxRow first label="Search Community" accessibilityLabel="Search Community" mark={null} onPress={onPress} />
    </View>
  );
}

export default function HubInboxRows({ marks, onMessages, onNotifications }) {
  return (
    <View style={styles.group}>
      <InboxRow
        first
        label="Messages"
        accessibilityLabel={marks.messages > 0 ? `Messages, ${marks.messages} unread` : 'Messages'}
        mark={marks.messages > 0 ? <CountBadge count={marks.messages} /> : null}
        onPress={onMessages}
      />
      <InboxRow
        label="Notifications"
        accessibilityLabel={marks.notifications ? 'Notifications, new activity' : 'Notifications'}
        mark={marks.notifications ? <Dot /> : null}
        onPress={onNotifications}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  group: { marginTop: redesignTokens.space.lg },
  row: { flexDirection: 'row', alignItems: 'center', gap: redesignTokens.space.md - 1, minHeight: redesignTokens.hit.min, paddingVertical: 9 },
  label: { flex: 1 },
});
