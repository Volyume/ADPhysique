/**
 * HomeCommunityTodayRow -- the Today root's one live Community row,
 * members only (founder order 2026-09-22, item 2 merged with item 4a;
 * audit A-03/A-04/Q1/Q5,
 * docs/audit/community-audit-2026-09-22/A-adoption-visibility-look-copy.md).
 *
 * One compact row, drawn only when somebody the member follows has trained
 * today: "{n} people you follow trained today" (singular handled). Quiet when
 * empty (founder ruling 22 Dec 2026): a count of zero draws nothing, whether
 * the member follows people or nobody, and there is no suggestion in its place.
 *
 * All gating (membership, calm mode, the ED flag, the 15-minute refresh)
 * lives in HomeScreen.js; this file renders only the content, on the
 * shared Card primitive with `padding="none"`, the same shape
 * HomeLastSessionCard already uses for a slim full-bleed row (no new
 * card pattern, no new amber).
 */
import { StyleSheet } from 'react-native';
import Text from './Text';
import Ionicons from '@expo/vector-icons/Ionicons';
import { spacing, type, iconSize } from '../styles/theme';
import useTheme from '../hooks/useTheme';
import Card from './Card';
import { friendsTrainedTodayLine } from '../lib/community/homeFriendsRow';
import { TodayRow } from './home/TodayDesign';

export default function HomeCommunityTodayRow({ count, onOpen }) {
  const t = useTheme();
  const n = Math.max(0, Number(count) || 0);
  if (n === 0) return null;
  const line = friendsTrainedTodayLine(n);

  if (t.redesign) {
    // LOC-742 Step 4: a plain hairline row with ONE action (review item 7).
    // The count opens its destination from the whole row, with a chevron.
    // The gating (membership, calm mode, the flag) stays in
    // HomeScreen; this row only draws what it is handed.
    return (
      <TodayRow
        first
        testID="home-community-today-row"
        leadingIcon="community"
        label={line}
        accessibilityLabel={line}
        chevron
        onPress={onOpen}
      />
    );
  }

  return (
    <Card
      style={styles.row}
      padding="none"
      onPress={onOpen}
      accessibilityRole="button"
      accessibilityLabel={line}
      testID="home-community-today-row"
    >
      <Ionicons name="people-outline" size={18} color={t.colors.primary} />
      <Text style={[styles.line, { color: t.colors.textPrimary }]} numberOfLines={1}>
        {line}
      </Text>
      <Ionicons name="chevron-forward" size={iconSize.sm} color={t.colors.textMuted} />
    </Card>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    marginBottom: spacing.md,
  },
  line: {
    ...type.label,
    flex: 1,
    minWidth: 0,
  },
});
