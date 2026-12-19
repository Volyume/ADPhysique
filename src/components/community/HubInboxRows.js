/**
 * HubInboxRows (LOC-742 Step 9; review item 32): Messages and Notifications as
 * two labelled rows in place of the three unlabelled header glyphs. Design audit
 * 2026-12-19 (#3): they have one home, the You segment, in one filled panel,
 * instead of a copy at the foot of every segment. Each row is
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
 * Props: marks (from `inboxMarks`), onMessages, onNotifications.
 */
import { View, StyleSheet } from 'react-native';
import Type from '../Type';
import Icon from '../Icon';
import PressableCard from '../PressableCard';
import { CountBadge, Dot } from '../Indicators';
import Band from './Band';
import useTheme from '../../hooks/useTheme';
import { spacing } from '../../styles/theme';

// The approved hairline row's height (the kit's RowLink, as `EntryRow` draws it).
const ROW_MIN = 52;

function InboxRow({ label, accessibilityLabel, mark, first, onPress }) {
  const t = useTheme();
  return (
    <PressableCard
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={[styles.row, !first && { borderTopColor: t.colors.borderSubtle, borderTopWidth: StyleSheet.hairlineWidth }]}
    >
      <Type role="label" style={styles.label}>{label}</Type>
      {mark}
      <Icon name="chevron" role="inline" color={t.colors.textMuted} />
    </PressableCard>
  );
}

/** The labelled Search row for a reader who has not joined Community. */
export function HubSearchRow({ onPress }) {
  return (
    <View style={styles.group}>
      <Band panel>
        <InboxRow first label="Search Community" accessibilityLabel="Search Community" mark={null} onPress={onPress} />
      </Band>
    </View>
  );
}

export default function HubInboxRows({ marks, onMessages, onNotifications }) {
  // Design audit 2026-12-19 (#2, #3): one filled panel, shown once (on the You segment).
  return (
    <Band panel>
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
    </Band>
  );
}

const styles = StyleSheet.create({
  group: { marginTop: spacing.lg },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: ROW_MIN, paddingVertical: spacing.sm },
  label: { flex: 1 },
});
