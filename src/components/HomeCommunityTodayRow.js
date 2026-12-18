/**
 * HomeCommunityTodayRow -- the Today root's one live Community row,
 * members only (founder order 2026-09-22, item 2 merged with item 4a;
 * audit A-03/A-04/Q1/Q5,
 * docs/audit/community-audit-2026-09-22/A-adoption-visibility-look-copy.md).
 *
 * One compact row, directly under the ScreenHeader: what is true today,
 * "{n} people you follow trained today" (singular handled), or an honest
 * zero line with a trailing Invite action that opens the native share
 * sheet with the member's own profile link (reusing the Hub's own invite
 * path -- src/lib/community/earlyDays.js's inviteMessage/inviteLabel and
 * src/lib/community/links.js's shareCommunityMessage).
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
import Button from './Button';
import { friendsTrainedTodayLine } from '../lib/community/homeFriendsRow';
import { TodayRow } from './home/TodayDesign';

/** L10 (D221): the line when the member follows nobody, so "nobody you
 * follow has trained" never greets someone with no one to follow. */
export const FIND_PEOPLE_LINE = 'Find people to follow';

export default function HomeCommunityTodayRow({
  count, onOpen, followingNone = false, onFindPeople,
}) {
  const t = useTheme();
  const n = Math.max(0, Number(count) || 0);
  const findPeople = followingNone && n === 0;
  // Founder order 2026-12-18: when nobody followed has trained there is no row
  // (no empty line, no Invite): nothing is drawn in that place.
  if (n === 0 && !findPeople) return null;
  const line = findPeople ? FIND_PEOPLE_LINE : friendsTrainedTodayLine(n);

  if (t.redesign) {
    // LOC-742 Step 4: a plain hairline row with ONE action (review item 7).
    // A count or "Find people" opens its destination from the whole row, with
    // a chevron; the honest-zero line carries a single Invite action instead
    // and no chevron. The gating (membership, calm mode, the flag) stays in
    // HomeScreen; this row only draws what it is handed.
    return (
      <TodayRow
        first
        testID="home-community-today-row"
        leadingIcon="community"
        label={line}
        accessibilityLabel={line}
        chevron
        onPress={n > 0 ? onOpen : onFindPeople}
      />
    );
  }

  return (
    <Card
      style={styles.row}
      padding="none"
      onPress={findPeople ? onFindPeople : onOpen}
      accessibilityRole="button"
      accessibilityLabel={line}
      testID="home-community-today-row"
    >
      <Ionicons name="people-outline" size={18} color={t.colors.primary} />
      <Text style={[styles.line, { color: t.colors.textPrimary }]} numberOfLines={1}>
        {line}
      </Text>
      {n > 0 ? (
        <Ionicons name="chevron-forward" size={iconSize.sm} color={t.colors.textMuted} />
      ) : (
        <Button
          variant="secondary"
          size="sm"
          fullWidth={false}
          title="Find people"
          hitSlop={8}
          onPress={(e) => { e?.stopPropagation?.(); onFindPeople?.(); }}
          accessibilityLabel="Find people to follow"
        />
      )}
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
