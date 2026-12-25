/**
 * PostCard — one training story (blueprint section 6,
 * `docs/social-discovery-2026-09-06/30-BLUEPRINT.md`; SD-04, SD-06).
 *
 * Most kinds are generated from something the user really logged and posted
 * by hand; 'note' (founder order 2026-09-22 item 5) is free text with no
 * workout behind it. This component renders ONLY the allow-listed payload
 * keys for the
 * post's kind (`POST_PAYLOAD_KEYS` in `src/lib/community/validation.js`),
 * one field at a time, so nothing about a person's body, food or coaching
 * can reach a card even if a payload somehow carried it. The weight on a PR
 * card is the lift, which is training performance the user chose to share.
 *
 * Lead visual review 2026-09-06, ruling 3: the reaction is a single
 * "Respect" tap (`thumbs-up-outline`, filled `thumbs-up` when on) with a
 * count; comments use `chatbubble-outline`. No hearts, and no amber body
 * text anywhere on the card.
 *
 * Ruling V11: header avatar 32, name `bodyStrong`, handle and day
 * `caption` `textMuted`. The training facts read as a compact fact block
 * (`captionStrong` label, `body` value) ahead of the caption text. Footer
 * actions are glyph plus count in `textMuted`, no Button.
 *
 * Props:
 *   post        the post row: { id, kind, payload, caption, reaction_count,
 *               comment_count, created_at }
 *   author      the author's profile card: { handle, display_name,
 *               avatar_preset, user_id }
 *   myReaction  boolean, has the viewer already tapped Respect
 *   onPress     open the post
 *   onReact     (next: boolean) => void
 *   onOpenAuthor  open the author's profile
 *   onMessageAuthor  optional; when given, a quiet "Message" action sits
 *               beside the comment count. It is offered ONLY to a viewer
 *               who is already connected to the author (discovery
 *               blueprint section 2: messaging is a consequence of
 *               connection), so the card never advertises a route the
 *               server would refuse.
 */

import { View, StyleSheet, TouchableOpacity } from 'react-native';
import Text from '../Text';
import Ionicons from '@expo/vector-icons/Ionicons';
import Card from '../Card';
import CommunityAvatar from './CommunityAvatar';
import useTheme from '../../hooks/useTheme';
import { spacing, type, hitSlop, iconSize } from '../../styles/theme';
import { formatNumber, formatWithUnit, kg, kgByReps, loadTotal, toStoredKg, workoutMinutes } from '../../lib/format';
import useAppStore from '../../store/useAppStore';
import { plural } from '../../lib/displayFormat';

/** A short, calm relative day. Never a clock time: a story is a day's work. */
export function postDayLabel(ms) {
  const value = Number(ms) || (ms ? Date.parse(ms) : 0);
  if (!Number.isFinite(value) || value <= 0) return '';
  const days = Math.floor((Date.now() - value) / (24 * 60 * 60 * 1000));
  if (days <= 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days} days ago`;
  return new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

function number(value) {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

/** The eyebrow + hero + supporting line for each kind. Every field is named
 * explicitly; there is no spread of the payload anywhere in this file.
 * `facts` is the session kind's headline figures (what was lifted, and any
 * PRs), rendered ahead of `line`; every other kind returns it null. */
export function bodyForKind(post, viewerUnits = null) {
  const p = post?.payload ?? {};
  // F-174: with a viewer unit every figure is read as its payload's own unit and
  // written in the viewer's (a kilogram post reads in pounds for a pound reader).
  const w = (v, from) => (viewerUnits ? toStoredKg(v, from ?? p.units) : v);
  const unitFor = (from) => viewerUnits ?? from ?? p.units ?? 'kg';
  switch (post?.kind) {
    case 'pr':
      return {
        eyebrow: p.exerciseName ? `New PR · ${p.exerciseName}` : 'New PR',
        hero: kgByReps(w(p.weight), p.reps, { units: unitFor(p.units), noLoad: null }),
        facts: null,
        line: p.previousBest ? `Previous best ${kg(w(p.previousBest), { units: unitFor(p.units) })}` : null,
      };
    case 'session': {
      // Founder order 2026-09-22: a session story leads with the total
      // lifted and any PRs, ahead of the sets, exercises and minutes. Both
      // figures have ridden in every session payload since the allow-list
      // was written (`POST_PAYLOAD_KEYS.session`: `tonnage`, `prCount`,
      // `units`); the card had never printed them. A zero is left out
      // rather than shown as "0 kg lifted" or "0 PRs": a bodyweight-only
      // session, or one with no new best, still reads as a session. The
      // total is worded exactly as the workout summary's own hero ("Total
      // lifted"), through the same en-GB number helper.
      const units = viewerUnits ?? (p.units === 'lbs' ? 'lbs' : 'kg');
      const tonnage = number(p.tonnage);
      const prCount = number(p.prCount);
      const facts = [
        tonnage > 0 ? `${viewerUnits ? loadTotal(w(tonnage), units) : formatWithUnit(formatNumber(Math.round(tonnage)), units)} lifted` : null,
        prCount > 0 ? `${prCount} PR${prCount === 1 ? '' : 's'}` : null,
      ].filter(Boolean).join(' · ');
      const stats = [
        `${number(p.workingSets)} working sets`,
        `${number(p.exerciseCount)} ${plural(p.exerciseCount, 'exercise')}`,
        workoutMinutes(p.duration),
      ].filter(Boolean);
      return {
        eyebrow: p.planName ? `Workout · ${p.planName}` : 'Workout',
        hero: p.sessionName ?? 'Workout',
        facts: facts || null,
        line: stats.join(' · '),
      };
    }
    case 'block': {
      const lifts = Array.isArray(p.lifts) ? p.lifts.slice(0, 3) : [];
      return {
        eyebrow: p.planName ? `Block complete · ${p.planName}` : 'Block complete',
        hero: `${number(p.weeks)} weeks · ${number(p.sessions)} workouts`,
        facts: null,
        line: lifts.length
          ? lifts.map((l) => `${l?.exerciseName ?? 'Lift'} +${kg(w(l?.deltaKg ?? 0, l?.units), { units: unitFor(l?.units) })}`).join(' · ')
          : null,
      };
    }
    case 'milestone':
      return {
        eyebrow: p.eyebrow ?? 'Milestone',
        hero: `${p.heroValue ?? ''}${p.heroUnit ? ` ${p.heroUnit}` : ''}`.trim(),
        facts: null,
        line: p.caption ?? null,
      };
    case 'note':
      // Founder order 2026-09-22 item 5 (audit A-05): a short free-text
      // post with no logged training behind it. There is no payload, so
      // no hero, facts or supporting line -- the post's own `caption`
      // (rendered below, exactly as for every other kind) is the whole
      // story.
      return { eyebrow: 'Note', hero: null, facts: null, line: null };
    default:
      return { eyebrow: null, hero: null, facts: null, line: null };
  }
}

export default function PostCard({
  post, author, myReaction = false, onPress, onReact, onOpenAuthor, onMessageAuthor,
}) {
  const t = useTheme();
  const viewerUnits = useAppStore((s) => s.units) === 'lbs' ? 'lbs' : 'kg';
  const { eyebrow, hero, facts, line } = bodyForKind(post, viewerUnits);
  const handle = author?.handle ? `@${author.handle}` : '';
  const day = postDayLabel(post?.created_at);

  return (
    <Card onPress={onPress} accessibilityRole={onPress ? 'button' : undefined} style={styles.card}>
      <TouchableOpacity
        style={styles.authorRow}
        onPress={onOpenAuthor}
        disabled={!onOpenAuthor}
        accessibilityRole="button"
        accessibilityLabel={author?.display_name ? `Open ${author.display_name}'s profile` : 'Open profile'}
      >
        <CommunityAvatar
          photo={author?.avatar_photo}
          presetKey={author?.avatar_preset ?? null}
          displayName={author?.display_name ?? ''}
          size={32}
        />
        <View style={styles.authorText}>
          <Text style={[styles.authorName, { color: t.colors.textPrimary }]} numberOfLines={1}>
            {/* "A lifter" is the no-author line, never the no-name line
                (product review 2026-09-06 finding 3): once a card exists
                its own handle names the person. */}
            {author ? (author.display_name || author.handle) : 'A lifter'}
          </Text>
          <Text style={[styles.authorHandle, { color: t.colors.textMuted }]} numberOfLines={1}>
            {[handle, day].filter(Boolean).join(' · ')}
          </Text>
        </View>
      </TouchableOpacity>

      <View style={styles.body}>
        {eyebrow ? <Text style={[styles.eyebrow, { color: t.colors.textPrimary }]}>{eyebrow}</Text> : null}
        {hero ? (
          <Text style={[styles.hero, t.type.num('body'), { color: t.colors.textPrimary }]}>{hero}</Text>
        ) : null}
        {facts ? (
          <Text style={[styles.facts, t.type.num('bodySm'), { color: t.colors.textPrimary }]}>{facts}</Text>
        ) : null}
        {line ? (
          <Text style={[styles.line, { color: t.colors.textSecondary }]}>{line}</Text>
        ) : null}
      </View>

      {post?.caption ? (
        <Text style={[styles.caption, { color: t.colors.textPrimary }]}>{post.caption}</Text>
      ) : null}

      <View style={styles.actions}>
        <TouchableOpacity
          style={styles.action}
          onPress={() => onReact?.(!myReaction)}
          disabled={!onReact}
          hitSlop={hitSlop}
          accessibilityRole="button"
          accessibilityState={{ selected: !!myReaction }}
          accessibilityLabel={myReaction ? 'Remove your respect' : 'Respect this'}
        >
          <Ionicons
            name={myReaction ? 'thumbs-up' : 'thumbs-up-outline'}
            size={iconSize.sm}
            color={t.colors.textMuted}
          />
          <Text style={[styles.actionText, { color: t.colors.textMuted }]}>
            {number(post?.reaction_count) > 0 ? `Respect ${number(post?.reaction_count)}` : 'Respect'}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.action}
          onPress={onPress}
          disabled={!onPress}
          hitSlop={hitSlop}
          accessibilityRole="button"
          accessibilityLabel="Open the comments"
        >
          <Ionicons name="chatbubble-outline" size={iconSize.sm} color={t.colors.textMuted} />
          {number(post?.comment_count) > 0 ? (
            <Text style={[styles.actionText, { color: t.colors.textMuted }]}>
              {String(number(post?.comment_count))}
            </Text>
          ) : null}
        </TouchableOpacity>
        {onMessageAuthor ? (
          <TouchableOpacity
            style={styles.action}
            onPress={onMessageAuthor}
            hitSlop={hitSlop}
            accessibilityRole="button"
            accessibilityLabel={author?.handle ? `Message @${author.handle}` : 'Message this lifter'}
          >
            <Ionicons name="chatbubble-ellipses-outline" size={iconSize.sm} color={t.colors.textMuted} />
            <Text style={[styles.actionText, { color: t.colors.textMuted }]}>Message</Text>
          </TouchableOpacity>
        ) : null}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.md },
  authorRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  authorText: { flex: 1, gap: spacing.xxs },
  authorName: { ...type.bodyStrong },
  authorHandle: { ...type.caption },
  body: { gap: spacing.xxs },
  eyebrow: { ...type.captionStrong },
  hero: {},
  facts: {},
  line: { ...type.caption },
  caption: { ...type.bodySm },
  actions: { flexDirection: 'row', alignItems: 'center', gap: spacing.xl },
  action: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs2 },
  actionText: { ...type.caption },
});
