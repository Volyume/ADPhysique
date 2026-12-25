/**
 * PostRow (D221 build spec 2.4; visual law V4): the one post anatomy for the
 * Hub feed and, in Stage 2, Post detail, Profile, Group and Dimension. It is a
 * `surface`-band row, not a card: no radius, no border, `spacing.lg`
 * horizontal and `spacing.md` vertical padding, a hairline below.
 *
 * Top to bottom (owner ruling 2026-12-25, "faces and what was trained"): the
 * identity line (avatar 44 at the left edge with the ring dot when the post is
 * from today, the name, the time label under it), the title (with a PR mark on
 * a record post), the note (3 lines, then "more"), the figures, what was
 * trained, and the reaction bar (heart and comment glyph, each a 48 dp target,
 * flush with the text column).
 *
 * A session post draws up to three figures in a feed (time, volume, then
 * records or sets), its top lift, and three exercises with their stills. Its
 * own page draws every figure, the main-muscle split and every carried
 * exercise. A line reads "3 sets Bench Press": a count of working sets, never a
 * weight or reps (owner ruling 2026-12-25, amends CR-05). A post from before
 * that carries names only and shows them. Every other kind has one stats line.
 *
 * Respect is optimistic: the heart and its count move on the tap, and revert
 * with a calm toast when the call fails (`respectFailureLine`). The 120 ms
 * scale is skipped under Reduce Motion. Rendering reads one named payload
 * field at a time (never a spread), from `POST_PAYLOAD_KEYS[kind]`, and the
 * stats line only ever carries sessions, minutes, sets, lift volume, PR
 * counts and the like. Never imports `../../lib/database`.
 *
 * Props:
 *   item             { post, author, myReaction }
 *   onPress          opens the post
 *   onPressWithLayout origin-aware open (D188), optional
 *   onRespect        (next: boolean) => Promise; omitted = no heart action
 *   onRespectBlocked called instead of onRespect (a reader without a profile)
 *   onRespected      (next: boolean) => void after the call landed
 *   onOpenPerson     (author) opens the author's profile
 *   detail           the post's own page (D221 lane 2B, additive): the word
 *                    "Respect" beside the count, the whole note untruncated
 *                    (no "more"), the comment glyph with its count
 */

import { useEffect, useRef, useState } from 'react';
import { View, Pressable, StyleSheet } from 'react-native';
import Text from '../Text';
import Type from '../Type';
import Icon from '../Icon';
// UI-thread scale for the Respect tap (motion fit rule 4: no JS-thread Animated).
import Reanimated, { useSharedValue, useAnimatedStyle, withSequence, withTiming } from 'react-native-reanimated';
import Ionicons from '@expo/vector-icons/Ionicons';
import PressableCard from '../PressableCard';
import CommunityAvatar from './CommunityAvatar';
import ExerciseThumb, { THUMB_SIZES } from '../ExerciseThumb';
import { BarRows } from '../Indicators';
import { useToast } from '../Toast';
import useTheme from '../../hooks/useTheme';
import useAppStore from '../../store/useAppStore';
import {
  spacing, radius, circle, iconSize, withAlpha, alpha,
} from '../../styles/theme';
import { touchTarget } from '../../styles/layout';
import { todayLocalKey, localDayKey } from '../../lib/dayKey';
import { formatNumber, formatWithUnit, kg, kgByReps, loadTotal, toStoredKg, workoutMinutes } from '../../lib/format';
import { postTimeLabel } from '../../lib/community/postTime';
import { muscleSplit, postExercises } from '../../lib/community/postExercises';
import { respectFailureLine } from '../../lib/community/restriction';

const AVATAR = 44;
const RING = 10;
const PR_MARK_HEIGHT = 18;
const MIDDOT = ' · ';
const NOTE_LINES = 3;
// A note this long is certain to run past three lines; shorter ones are
// shown whole. The row itself opens the post, so "more" is a cue, not a
// separate target.
const NOTE_MORE_CHARS = 120;
const SCALE_MS = 120;

function count(value) {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

function plural(n, one, many) { return `${n} ${n === 1 ? one : many}`; }

const FEED_EXERCISES = 3;
const FEED_FIGURES = 3;
const MAX_EXERCISES = 8;

function exerciseName(value) { return typeof value === 'string' ? value.trim() : ''; }

/** The feed shows three exercises, the post's own page every carried one; `more` counts the rest. */
function sessionExercises(p, detail) {
  const carried = postExercises({ exercises: p.exercises, exerciseSets: p.exerciseSets }, MAX_EXERCISES);
  const shown = detail ? carried : carried.slice(0, FEED_EXERCISES);
  const more = carried.length ? Math.max(count(p.exerciseCount), carried.length) - shown.length : 0;
  return { shown, more, line: `${shown.map((e) => e.label).join(MIDDOT)}${more > 0 ? ` and ${more} more` : ''}` };
}

/**
 * The achievement line, the stats line and (for a note) the remaining note
 * text for one post. Pure.
 *
 * In `detail` (the post's own page, round 3R SF4) a milestone shows its figure
 * (`heroValue` and `heroUnit`), a block its lift gains (`lifts[].deltaKg`) and
 * a session its plan name, as `extra`; these are the same allow-listed fields
 * the old card read. Never bodyweight, calories or a measurement.
 *
 * A session also answers `topLift`, `exercises` (the spoken line), the drawn
 * `figures`, and `exerciseRows` with `moreExercises`. A figure the post does
 * not carry is left out, never drawn as a zero.
 *
 * @returns {{achievement: string, stats: string, extra: string, record: boolean, noteRest: string,
 *   topLift?: string, exercises?: string, exerciseRows?: ReturnType<typeof postExercises>, moreExercises?: number,
 *   figures?: Array<{key: string, label: string, value: string}>}}
 */
export function postRowLines(post, { detail = false, viewerUnits = null } = {}) {
  const p = post?.payload ?? {};
  const caption = typeof post?.caption === 'string' ? post.caption.trim() : '';
  const payloadUnits = p.units === 'lbs' ? 'lbs' : 'kg';
  // F-174: with a viewer unit, every figure is read as its payload's own unit and
  // written in the viewer's (a kilogram post reads in pounds for a pound reader).
  const units = viewerUnits ?? payloadUnits;
  const w = (v) => (viewerUnits ? toStoredKg(v, payloadUnits) : v);
  switch (post?.kind) {
    case 'pr': {
      const lift = `${p.exerciseName ?? 'Lift'} ${kgByReps(w(p.weight), p.reps, { units, noLoad: null })}`.trim();
      return {
        achievement: lift,
        stats: p.previousBest ? `was ${kg(w(p.previousBest), { units })}` : '',
        extra: '',
        record: true,
        noteRest: caption,
      };
    }
    case 'session': {
      const prCount = count(p.prCount);
      const sets = count(p.workingSets);
      const volume = count(p.tonnage);
      const minutes = workoutMinutes(p.duration);
      const lifted = volume > 0 ? (viewerUnits ? loadTotal(w(volume), units) : formatWithUnit(formatNumber(Math.round(volume)), units)) : null;
      const stats = [
        minutes,
        sets > 0 ? plural(sets, 'set', 'sets') : null,
        lifted,
        prCount > 0 ? plural(prCount, 'PR', 'PRs') : null,
      ].filter(Boolean).join(MIDDOT);
      const figures = [
        { key: 'time', label: 'Time', value: minutes },
        { key: 'volume', label: 'Volume', value: lifted },
        { key: 'records', label: 'Records', value: prCount > 0 ? String(prCount) : null },
        { key: 'sets', label: 'Sets', value: sets > 0 ? String(sets) : null },
      ].filter((f) => f.value);
      const trained = sessionExercises(p, detail);
      const top = p.topSet ?? {};
      const topName = exerciseName(top.exerciseName);
      const topLift = topName && count(top.reps) > 0 && count(top.weight) > 0
        ? `Top lift: ${topName} ${kgByReps(w(count(top.weight)), count(top.reps), { units, noLoad: null })}`
        : '';
      return {
        achievement: p.sessionName || 'Workout',
        stats,
        topLift,
        exercises: trained.line,
        exerciseRows: trained.shown,
        moreExercises: trained.more,
        figures: detail ? figures : figures.slice(0, FEED_FIGURES),
        extra: detail && p.planName ? `Plan: ${p.planName}` : '',
        record: prCount > 0,
        noteRest: caption,
      };
    }
    case 'block': {
      const weeks = count(p.weeks);
      const sessions = count(p.sessions);
      const stats = [
        weeks > 0 ? plural(weeks, 'week', 'weeks') : null,
        sessions > 0 ? plural(sessions, 'workout', 'workouts') : null,
      ].filter(Boolean).join(MIDDOT);
      const lifts = detail && Array.isArray(p.lifts) ? p.lifts.slice(0, 3) : [];
      const gains = lifts
        .map((l) => `${l?.exerciseName ?? 'Lift'} +${kg(viewerUnits ? toStoredKg(l?.deltaKg ?? 0, l?.units) : (l?.deltaKg ?? 0), { units: viewerUnits ?? (l?.units === 'lbs' ? 'lbs' : 'kg') })}`)
        .join(MIDDOT);
      return { achievement: p.planName || 'Block complete', stats, extra: gains, record: false, noteRest: caption };
    }
    case 'milestone': {
      const figure = detail
        ? `${p.heroValue ?? ''}${p.heroUnit ? ` ${p.heroUnit}` : ''}`.trim()
        : '';
      const sub = typeof p.caption === 'string' ? p.caption : '';
      return {
        achievement: figure || p.title || 'Milestone',
        stats: figure ? [p.title, sub].filter(Boolean).join(MIDDOT) : sub,
        extra: '',
        record: false,
        noteRest: caption,
      };
    }
    case 'note': {
      const [first = '', ...rest] = caption.split('\n');
      return { achievement: first.trim(), stats: '', extra: '', record: false, noteRest: rest.join('\n').trim() };
    }
    default:
      return { achievement: '', stats: '', extra: '', record: false, noteRest: caption };
  }
}

function isToday(createdAt) {
  const ms = typeof createdAt === 'number' ? createdAt : Date.parse(createdAt);
  return Number.isFinite(ms) && localDayKey(ms) === todayLocalKey();
}

/** The main muscles as bars: by working sets, or by exercise on an older post. Drawn only when the library knows one. */
function MuscleSplit({ exercises, exerciseTotal, setTotal }) {
  const { bySets, known, rows } = muscleSplit(exercises);
  if (!rows.length) return null;
  const total = bySets ? setTotal : exerciseTotal;
  const whole = bySets ? 'Share of sets by main muscle' : 'Main muscle of each exercise';
  const part = `Main muscle of ${known} of ${total} ${bySets ? 'sets' : 'exercises'}`;
  return (
    <View style={styles.section}>
      <Type role="label" accessibilityRole="header">Muscles worked</Type>
      <Type role="detail" tone="muted">{known < total ? part : whole}</Type>
      <BarRows rows={rows} max={known} />
    </View>
  );
}

/** One exercise: its still in a fixed square, so nothing moves when the picture arrives. */
function ExerciseLine({ exercise, spoken }) {
  return (
    <View style={styles.exercise} accessible={spoken} accessibilityLabel={spoken ? exercise.label : undefined}>
      <ExerciseThumb exercise={exercise.picture} />
      <Type role="body" style={styles.exerciseName}>{exercise.label}</Type>
    </View>
  );
}

export default function PostRow({
  item, onPress, onPressWithLayout, onRespect, onRespectBlocked, onRespected, onOpenPerson, detail = false, last = false,
}) {
  const t = useTheme();
  // Inside the kit page the page token pays the side once (LOC-871); outside it the row keeps its own gutter.
  const toast = useToast();
  const reduceMotion = useAppStore((s) => s.accessibility?.reduceMotion);
  const viewerUnits = useAppStore((s) => s.units) === 'lbs' ? 'lbs' : 'kg';
  const post = item?.post;
  const serverMine = !!item?.myReaction;
  const serverCount = count(post?.reaction_count);
  const [local, setLocal] = useState(null);
  const busyRef = useRef(false);
  const scale = useSharedValue(1);
  const heartStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }), [scale]);

  // The server's answer (after a refresh or the Hub's own update) wins.
  useEffect(() => { setLocal(null); }, [serverMine, serverCount, post?.id]);

  if (!post) return null;
  const author = item?.author ?? null;
  const name = author ? (author.display_name || author.handle || 'A lifter') : 'A lifter';
  const {
    achievement, stats, topLift, exercises, extra, record, noteRest, figures = [], exerciseRows = [], moreExercises = 0,
  } = postRowLines(post, { detail, viewerUnits });
  const mine = local ? local.mine : serverMine;
  const respects = local ? local.count : serverCount;
  const comments = count(post.comment_count);
  const timeLabel = postTimeLabel(post.created_at);
  const showNote = noteRest.length > 0;
  const noteLong = noteRest.length > NOTE_MORE_CHARS || noteRest.split('\n').length > NOTE_LINES;

  async function tapRespect() {
    if (onRespectBlocked) { onRespectBlocked(); return; }
    if (!onRespect || busyRef.current) return;
    const next = !mine;
    busyRef.current = true;
    setLocal({ mine: next, count: Math.max(0, respects + (next ? 1 : -1)) });
    if (!reduceMotion) {
      scale.value = withSequence(
        withTiming(1.2, { duration: SCALE_MS / 2 }),
        withTiming(1, { duration: SCALE_MS / 2 }),
      );
    }
    try {
      await onRespect(next);
      onRespected?.(next);
    } catch (e) {
      setLocal(null);
      toast.show(respectFailureLine(e?.code), { variant: 'error' });
    } finally {
      busyRef.current = false;
    }
  }

  // Spoken in the order it is drawn. On the post's own page each exercise and muscle bar is its own stop.
  const readOut = [
    `${name}, ${achievement || 'post'}`,
    timeLabel || null,
    showNote ? noteRest : null,
    stats || null,
    topLift || null,
    extra || null,
    detail ? null : exercises || null,
  ].filter(Boolean).join('. ');
  // The post is read out as a labelled group; the avatar, heart and comment
  // glyph are separate controls that carry their own labels (round 3R, SF2).
  // The card itself carries no label: TalkBack stopped on a labelled card and then read the same words again.
  // The group is a button only when the post opens (N8: the post's own page
  // is not a dimmed button).
  const opens = !!(onPress || onPressWithLayout);
  const moreLine = moreExercises > 0
    ? `${opens ? 'See ' : ''}${plural(moreExercises, 'more exercise', 'more exercises')}`
    : '';
  const trained = exerciseRows.length ? (
    <View style={styles.exercises}>
      {/* The lines are one post's own, never reordered. */}
      {exerciseRows.map((exercise, i) => <ExerciseLine key={`${i}:${exercise.name}`} exercise={exercise} spoken={detail} />)}
      {moreLine ? <Type role="detail" tone="muted">{moreLine}</Type> : null}
    </View>
  ) : null;
  const CommentsTag = onPress ? Pressable : View;

  return (
    <PressableCard
      onPress={onPress}
      onPressWithLayout={onPressWithLayout}
      disabled={!opens}
      accessibilityRole={opens ? 'button' : 'none'}
      accessible={false}
      style={{ backgroundColor: t.colors.surface }}
    >
      {/* Design audit 2026-12-19 (#83): the surface band always pays the panel's 16 inset, in a page too; flush text
          sat on the very edge of its own grey. */}
      <View style={styles.body}>
        <View style={styles.identity}>
          <Pressable
            style={styles.avatarWrap}
            onPress={() => onOpenPerson?.(author)}
            disabled={!onOpenPerson}
            hitSlop={spacing.sm}
            accessibilityRole="button"
            accessibilityLabel={`Open ${name}'s profile`}
            // Where there is no profile to open (the person is already on it), a screen reader skips the avatar.
            importantForAccessibility={onOpenPerson ? 'auto' : 'no-hide-descendants'}
            accessibilityElementsHidden={!onOpenPerson}
          >
            <CommunityAvatar photo={author?.avatar_photo} presetKey={author?.avatar_preset} displayName={name} size={AVATAR} />
            {isToday(post.created_at) ? (
              <View style={[styles.ringDot, { backgroundColor: t.colors.primary, borderColor: t.colors.surface }]} />
            ) : null}
          </Pressable>
          {/* The read-out group below already says the name and the time. */}
          <View
            style={styles.identityText}
            importantForAccessibility="no-hide-descendants"
            accessibilityElementsHidden
          >
            <Text style={[t.type.bodyStrong, styles.name, { color: t.colors.textPrimary }]} numberOfLines={2}>
              {name}
            </Text>
            {timeLabel ? (
              <Type role="detail" tone="muted" numberOfLines={1}>{timeLabel}</Type>
            ) : null}
          </View>
        </View>

        <View
          accessible
          accessibilityRole={opens ? 'button' : 'text'}
          accessibilityLabel={readOut}
        >

        {achievement ? (
          <View style={styles.achievementRow}>
            <Text style={[t.type.num('bodyStrong'), styles.achievement, { color: t.colors.textPrimary }]}>
              {achievement}
            </Text>
            {record && !figures.length ? (
              <View style={[styles.prMark, { backgroundColor: withAlpha(t.colors.primary, alpha.soft) }]}>
                <Type role="detailSmall">PR</Type>
              </View>
            ) : null}
          </View>
        ) : null}
        {showNote ? (
          <Text style={[styles.note, t.type.bodySm, { color: t.colors.textPrimary }]} numberOfLines={detail ? undefined : NOTE_LINES}>
            {noteRest}
          </Text>
        ) : null}
        {showNote && noteLong && !detail ? (
          <Text style={[t.type.label, { color: t.colors.textSecondary }]}>more</Text>
        ) : null}
        {figures.length ? (
          <View style={styles.figures}>
            {figures.map((f) => (
              <View key={f.key}>
                <Type role="detail" tone="muted">{f.label}</Type>
                <View style={styles.figure}>
                  {f.key === 'records' ? <Icon name="trophy-outline" role="inline" /> : null}
                  <Type role="valueSmall">{f.value}</Type>
                </View>
              </View>
            ))}
          </View>
        ) : null}
        {stats && !figures.length ? (
          <Text style={[styles.stats, t.type.num('label'), { color: t.colors.textSecondary }]}>{stats}</Text>
        ) : null}
        {topLift ? (
          <Text style={[styles.stats, t.type.num('label'), { color: t.colors.textSecondary }]}>{topLift}</Text>
        ) : null}
        {extra ? (
          <Text style={[styles.stats, t.type.num('label'), { color: t.colors.textSecondary }]}>{extra}</Text>
        ) : null}
        {detail ? null : trained}
        </View>

        {detail && trained ? (
          <>
            <MuscleSplit
              exercises={exerciseRows}
              exerciseTotal={exerciseRows.length + moreExercises}
              setTotal={count(post.payload?.workingSets)}
            />
            <View style={styles.section}>
              <Type role="label" accessibilityRole="header">Exercises</Type>
              {trained}
            </View>
          </>
        ) : null}

        <View style={styles.reactions}>
          <Pressable
            onPress={tapRespect}
            disabled={!onRespect && !onRespectBlocked}
            style={styles.reaction}
            accessibilityRole="button"
            accessibilityState={{ selected: mine }}
            accessibilityLabel={mine ? 'Remove your Respect' : 'Give this post Respect'}
            accessibilityValue={respects > 0 ? { text: String(respects) } : undefined}
          >
            <Reanimated.View style={heartStyle}>
              <Ionicons name={mine ? 'heart' : 'heart-outline'} size={iconSize.md} color={mine ? t.colors.primary : t.colors.textMuted} />
            </Reanimated.View>
            {respects > 0 ? <Text style={[t.type.num('label'), { color: t.colors.textMuted }]}>{respects}</Text> : null}
            {detail ? <Text style={[t.type.label, { color: t.colors.textMuted }]}>Respect</Text> : null}
          </Pressable>
          {/* On the post's own page there is nothing to open: the count is read as words, not a dimmed button. */}
          <CommentsTag
            onPress={onPress}
            accessible
            style={styles.reaction}
            accessibilityRole={onPress ? 'button' : 'text'}
            accessibilityLabel={comments > 0 ? `Comments, ${comments}` : 'Comments'}
          >
            <Ionicons name="chatbubble-outline" size={iconSize.md} color={t.colors.textMuted} />
            {comments > 0 ? <Text style={[t.type.num('label'), { color: t.colors.textMuted }]}>{comments}</Text> : null}
          </CommentsTag>
        </View>
      </View>
      {last ? null : <View style={[styles.divider, { backgroundColor: t.colors.borderSubtle }]} />}
    </PressableCard>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: spacing.lg, paddingTop: spacing.md },
  identity: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  avatarWrap: { width: AVATAR, height: AVATAR },
  // sweep-allow container-border: the ring that sets the trained-today dot off its avatar (a mark outline, not a container)
  ringDot: {
    position: 'absolute',
    right: -1,
    bottom: -1,
    width: RING,
    height: RING,
    borderRadius: circle(RING),
    borderWidth: 1.5,
  },
  identityText: { flex: 1 },
  name: { flexShrink: 1 },
  achievementRow: {
    flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: spacing.xs2, marginTop: spacing.sm,
  },
  achievement: { flexShrink: 1 },
  prMark: {
    height: PR_MARK_HEIGHT,
    paddingHorizontal: spacing.xs2,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stats: { marginTop: spacing.xxs },
  note: { marginTop: spacing.xs2 },
  figures: { flexDirection: 'row', flexWrap: 'wrap', columnGap: spacing.xl, rowGap: spacing.sm, marginTop: spacing.md },
  figure: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  exercises: { gap: spacing.sm, marginTop: spacing.md },
  exercise: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: THUMB_SIZES.row },
  exerciseName: { flex: 1 },
  section: { marginTop: spacing.lg },
  // The bar starts flush with the text column: each target carries
  // `spacing.md` of its own inline padding, taken back here.
  reactions: { flexDirection: 'row', marginLeft: -spacing.md, marginTop: spacing.xs },
  reaction: {
    minHeight: touchTarget.minimum,
    minWidth: touchTarget.minimum,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs2,
    paddingHorizontal: spacing.md,
  },
  divider: { height: StyleSheet.hairlineWidth },
});
