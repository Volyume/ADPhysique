/**
 * PersonRow (communities revamp 2026-09-10: `docs/communities-revamp-
 * 2026-09-10/21-PHASE1-SPEC.md` section 1, "PersonRow"; `20-BLUEPRINT.md`
 * section 9 rules 4-7).
 *
 * 64 dp: avatar 32 (`ProfileAvatarMark`) with the amber ring dot when
 * `trainedToday` (`GymWeekBoard`'s ring treatment, reused: a 10 dp filled
 * dot bordered in the surface behind it); name `bodyStrong` `textPrimary`
 * (one line, ellipsis); second line `DayDots` when `days` is given, else a
 * `bodySm` `textSecondary` caption; right-aligned `metric` in
 * `type.num('label')` `textPrimary`; an optional rank at the left edge;
 * an optional caller-built `trailing` node. Own row tints `surface2`-ish
 * via `withAlpha(c.textPrimary, alpha.ghost)` (spec's exact formula, not
 * the `surface2` token itself). Hairline divider below, inset to the text
 * column.
 *
 * Two data-shape decisions the spec's own prop list left implicit (flagged
 * for the lead, see the lane report): the own-row signal reads
 * `person.isYou` (mirroring `GymWeekBoard`'s existing `row.isYou`, the
 * closest prior art for this exact concept) since there is no separate
 * "is this me" prop; the non-`DayDots` caption text reads `person.caption`
 * (a plain string the caller composes: "gym" and "6 weeks running" are
 * unrelated kinds of fact, so PersonRow cannot derive either itself).
 * `DayDots` needs a `todayKey` this row's own prop list does not carry
 * either; it is computed here from the device clock via `DayDots`'s own
 * `currentDayKey()` (no I/O, the same "read the clock at render time"
 * pattern `PostCard.postDayLabel` already uses).
 *
 * The rank column is always `spacing.lg` wide, occupied or not, so the
 * divider's inset (`spacing.lg + 32 + spacing.md`, this file's exact
 * formula) holds whether or not a given list shows ranks.
 *
 * Rules obeyed (section 1 preamble; `docs/rules/styling.md`): function
 * component, `useTheme`, tokens only (`circle()` for every circle,
 * `StyleSheet.hairlineWidth` for the divider, no raw hex/spacing/
 * font-size literals), `StyleSheet.create` at the bottom, effective
 * target 48 dp via the shared `PressableCard` primitive (spring press
 * feedback, blueprint rule 10), `accessibilityRole` + a composed label.
 * `c.primary` appears exactly twice in this file: the trained-today ring
 * dot's fill and its own explanatory comment (pinned by
 * `rows.amber.guard.test.js`). Never imports `../../lib/database`
 * (privacy guard, section 6d).
 *
 * Props:
 *   person        the profile card, plus `isYou` and `caption` (see
 *                 above): { user_id, avatar_preset, display_name, handle,
 *                 isYou, caption }
 *   metric        the right-aligned figure, already formatted by the
 *                 caller (e.g. `metricLabel('week', n)`)
 *   metricRole    'label' (default), 'title' or 'score': the type role `metric`
 *                 renders at. 'title' is for the one figure per screen
 *                 that reads as the screen's result (Q6 recommendation,
 *                 founder order 2026-09-22 item 8) -- the Hub's You row
 *                 only; every other caller leaves the default. 'score' is the
 *                 numeral role numMd (P1-07), for a leaderboard's score column.
 *   title         optional text for the name line in place of the person's
 *                 name (D231: the Hub's "My profile" row). The avatar still
 *                 takes its initial from the person's own name. A titled own
 *                 row takes no "You" word (it is already named for the reader).
 *   subtitle      optional line under the name that stays whatever the
 *                 days or caption do (D231: the "@username" of "My profile")
 *   days          string[] of trained day keys ('mon'..'sun'); when
 *                 given (non-empty) the last line is `DayDots` instead
 *                 of `person.caption`
 *   trainedToday  boolean, shows the ring dot on the avatar
 *   rank          number|string, shown at the row's left edge; omit to
 *                 hide it (rosters under the small-group threshold)
 *   onPress       opens the person
 *   onPressWithLayout  origin-aware open (D188): receives the measured row rect
 *   inBand        D221: pad the row's content by `spacing.lg` itself (default off)
 *   chevron       true draws the decorative open-this chevron at the trailing edge INSIDE the row's one
 *                 accessible element (LOC-871): unlike `trailing` it never splits the accessibility tree
 *   avatarSize    the avatar's size (default 32; the "My profile" row draws 48, as the approved frame does)
 *   trailing      optional node (a small `Button secondary sm`, or a
 *                 glyph) rendered at the row's trailing edge. When present the
 *                 row is not one accessible element (round 3R, SF2): the person
 *                 is a labelled group and the trailing control carries its own
 *                 label, so a screen reader can reach it.
 */

import { View, StyleSheet } from 'react-native';
import Text from '../Text';
import PressableCard from '../PressableCard';
import CommunityAvatar from './CommunityAvatar';
import ClampedName from '../ClampedName';
import Icon from '../Icon';
import { useInPage } from './pageContext';
import DayDots, { currentDayKey } from './DayDots';
import {
  spacing, type, colors, circle, withAlpha, alpha, fontScaleCaps,
} from '../../styles/theme';
import useTheme from '../../hooks/useTheme';
import useStackAtLargeText from '../../hooks/useStackAtLargeText';
import { daysLabel } from '../../lib/community';

const AVATAR = 32;
const RING = 10;
// The rank column: wide enough for two digits at `label`, right-aligned so
// 7 and 12 share one edge.
const RANK_COL = 18;
const DAY_ORDER = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];

export default function PersonRow({
  person, metric, metricRole, days, trainedToday, rank, onPress, onPressWithLayout, trailing, inBand = false,
  title, subtitle, chevron = false, avatarSize = AVATAR,
}) {
  const t = useTheme();
  // LQ7-001 sweep (2026-12-20): at large text the rank, the name and its "You" keep 12 apart.
  const large = useStackAtLargeText();
  // Inside the kit page the page token pays the side once and the reader's own row is a plain row: no
  // negative-margin bleed and no tint (a tinted box is neither the borderless panel nor a hairline row).
  const inPage = useInPage();
  if (!person) return null;
  const name = person.display_name || person.handle || 'Athlete';
  const heading = title || name;
  const isOwn = !!person.isYou;
  // Inside the kit page the tint is gone, so the reader's own row in a list (a board, a roster) carries a plain
  // "You" word beside the name instead, in the spoken name too, and keeps its divider like every other row. A
  // titled row ("My profile") is already named for the reader and is a standalone row, so it takes neither.
  const marked = isOwn && inPage && !title;
  // Founder defect 2026-09-14 (stepped left edges): the row carries NO
  // gutter of its own. Its page already pads by `spacing.lg`, so a row
  // that padded itself again put avatars at 32 while the eyebrows and
  // one-line copy beside them sat at 16. The rank column exists only in
  // a ranked list (a board), where every row carries a rank together, so
  // it is present exactly when this row has one, and the divider starts
  // at the text column either way.
  const ranked = rank != null;
  const hasDays = Array.isArray(days) && days.length > 0;
  // A marked row already says "You" beside the name; a caller's "You" caption would say it a second time under it
  // (the challenge board drew "alexlifts You / You", design audit 2026-12-19 round 2).
  const caption = !hasDays && person.caption && !(marked && person.caption === 'You') ? person.caption : null;

  const a11yParts = [heading];
  if (marked) a11yParts.push('You');
  if (subtitle) a11yParts.push(subtitle);
  if (rank != null) a11yParts.push(`Rank ${rank}`);
  if (hasDays) a11yParts.push(`Trained ${daysLabel(DAY_ORDER.filter((k) => days.includes(k)))}`);
  else if (caption) a11yParts.push(caption);
  if (trainedToday) a11yParts.push('Trained today');
  if (metric != null) a11yParts.push(String(metric));

  return (
    <PressableCard
      onPress={onPress}
      onPressWithLayout={onPressWithLayout}
      disabled={!onPress && !onPressWithLayout}
      accessibilityRole="button"
      // With a trailing control the group inside says the row; a label here too was read a second time by TalkBack.
      accessibilityLabel={trailing ? undefined : a11yParts.join('. ')}
      accessible={trailing ? false : undefined}
      style={isOwn && !inPage ? [inBand ? null : styles.own, { backgroundColor: withAlpha(t.colors.textPrimary, alpha.ghost) }] : null}
    >
      <View style={[styles.row, inBand && styles.inBand, inBand && { paddingHorizontal: inPage ? 0 : t.screenPadding }]}>
        <View
          style={styles.group}
          accessible={trailing ? true : undefined}
          accessibilityRole={trailing ? (onPress || onPressWithLayout ? 'button' : 'text') : undefined}
          accessibilityLabel={trailing ? a11yParts.join('. ') : undefined}
        >
        <View style={[styles.leading, large && styles.wideGap]}>
          {ranked ? (
            <View style={styles.rankSlot}>
              <Text style={[styles.rank, t.type.numSm, { color: t.colors.textMuted }]} numberOfLines={1}>
                {rank}
              </Text>
            </View>
          ) : null}
          <View style={[styles.avatarWrap, avatarSize !== AVATAR && { width: avatarSize, height: avatarSize }]}>
            <CommunityAvatar photo={person.avatar_photo} presetKey={person.avatar_preset} displayName={name} size={avatarSize} />
            {trainedToday ? (
              // The one ring-dot amber use this file carries (blueprint rule 5,
              // 7): filled `primary`, bordered in the ground behind it so it
              // reads as a badge rather than a colour bleed.
              <View style={[styles.ringDot, { backgroundColor: t.colors.primary, borderColor: t.colors.background }]} />
            ) : null}
          </View>
        </View>
        <View style={styles.body}>
          <View style={[styles.nameLine, large && styles.wideColumn]}>
            <View style={styles.nameFill}>
              {t.redesign ? (
                // LOC-742 Step 9: names go through ClampedName (two lines, more at
                // large text, read whole by a screen reader). The row opens the
                // person, so a name carries no "Show full name" control here.
                <ClampedName name={String(heading)} role="labelStrong" expandable={false} />
              ) : (
                <Text style={[styles.name, { color: t.colors.textPrimary }]} numberOfLines={2}>
                  {heading}
                </Text>
              )}
            </View>
            {marked ? (
              <Text style={[styles.you, { color: t.colors.textSecondary }]} numberOfLines={1}>You</Text>
            ) : null}
          </View>
          {subtitle ? (
            // Not truncated: a username is read whole at any text size (as the
            // "My profile" row's EntryRow subtitle always was).
            <Text style={[styles.caption, { color: t.colors.textSecondary }]}>
              {subtitle}
            </Text>
          ) : null}
          {hasDays ? (
            <DayDots days={days} todayKey={currentDayKey()} />
          ) : caption ? (
            <Text style={[styles.caption, { color: t.colors.textSecondary }]} numberOfLines={1}>
              {caption}
            </Text>
          ) : null}
        </View>
        {metric != null ? (
          <Text style={[styles.metric, metricRole === 'score' ? t.type.numMd : t.type.num(metricRole === 'title' ? 'title' : 'label'), { color: t.colors.textPrimary }]} numberOfLines={1} maxFontSizeMultiplier={metricRole === 'score' ? fontScaleCaps.numeral : undefined}>
            {metric}
          </Text>
        ) : null}
        {chevron ? <Icon name="chevron" role="inline" color={t.colors.textMuted} /> : null}
        </View>
        {trailing ? <View style={styles.trailing}>{trailing}</View> : null}
      </View>
      {/* The reader's own row is a standalone highlighted row, not a
          member of the list below it, so it carries no divider (a marked row inside a page is a list row). */}
      {isOwn && !marked ? null : (
        <View style={[styles.divider, { backgroundColor: t.colors.borderSubtle }]} />
      )}
    </PressableCard>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row', alignItems: 'center', minHeight: 64, gap: spacing.md,
  },
  // Rank column (a board only) + avatar, so the divider's inset lands
  // exactly at the text column's left edge in either shape.
  group: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  leading: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  wideGap: { gap: spacing.md },
  wideColumn: { columnGap: spacing.md },
  rankSlot: { width: RANK_COL, alignItems: 'flex-end' },
  // The reader's own row is a tinted band, not a floating grey box: the
  // tint bleeds to both screen edges through a negative margin, and the
  // page's gutter is paid back as padding, so the avatar stays on exactly
  // the same left edge as every other avatar on the screen.
  // D221 ruling 7 / law V1: inside a Hub band the row's own content carries the
  // gutter so its hairline spans the band. Default off (other screens unchanged).
  inBand: { paddingHorizontal: spacing.lg },
  own: { marginHorizontal: -spacing.lg, paddingHorizontal: spacing.lg },
  rank: { ...type.label, color: colors.textMuted },
  avatarWrap: { width: AVATAR, height: AVATAR, position: 'relative' },
  // sweep-allow container-border: the ring that sets the trained-today dot off its avatar (a mark outline, not a container)
  ringDot: {
    position: 'absolute', right: -1, bottom: -1, width: RING, height: RING,
    borderRadius: circle(RING), borderWidth: 1.5, backgroundColor: colors.primary, borderColor: colors.background,
  },
  body: { flex: 1, gap: spacing.xxs },
  // Wraps, so at a large text size "You" drops under a long name instead of being cut beside it.
  nameLine: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: spacing.xs },
  nameFill: { flexShrink: 1 },
  you: { ...type.label, color: colors.textSecondary },
  name: { ...type.bodyStrong, color: colors.textPrimary },
  caption: { ...type.bodySm, color: colors.textSecondary },
  metric: { color: colors.textPrimary },
  trailing: { marginLeft: spacing.xs },
  // The house divider (src/components/SettingsPrimitives.js:153-161): a
  // `borderSubtle` hairline spanning the row, never a bright `border` line
  // inset past the avatar, which is the wireframe look.
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.borderSubtle },
});
