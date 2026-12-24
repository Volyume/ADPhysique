/**
 * Year of Lifts as a swipeable story
 *
 * Reads the same getYearOfLiftsData payload as before and turns it into
 * a stack of full-screen story cards. Each card is one stat with a big
 * hero number, an icon, and one line of context. The user advances by
 * tapping the right side (like Instagram / Snap) or by horizontal
 * swipe. Tap the left side to go back. A row of progress pips at the
 * top mirrors current position.
 *
 * Cards that don't apply (e.g. no PRs yet) are filtered out at build
 * time, so a brand-new user with two sessions doesn't get a stretched
 * empty story.
 *
 * The classic "scroll through stats" view is gone, Spotify Wrapped
 * proved that the swipe-story is the format people actually read.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  View, StyleSheet, FlatList, Pressable, useWindowDimensions, StatusBar, Animated,
} from 'react-native';
import Text from '../components/Text';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, fontSize, fontWeight, spacing, radius, type, circle, withAlpha, fontFamily, fontScaleCaps } from '../styles/theme';

// The 96 px marquee figure is display size already: it keeps its drawn size whatever the phone's text size (L-002).
const MARQUEE_FIXED_SCALE = 1;
import Icon from '../components/Icon';
import Press from '../components/Press';
import Type from '../components/Type';
import useTheme from '../hooks/useTheme';
// M4 (audit 03b §2.2 item 1): the story tap zones were the flagship dead
// tap, no pressed state, no haptic. The tick goes through the self-gating
// vocabulary (selection = story advance, same class as a scrub tick).
import * as haptics from '../lib/haptics';
import useAppStore from '../store/useAppStore';
import { useShallow } from 'zustand/react/shallow';
import {
  getYearOfLiftsData, getRecapData, getBlockReflectionData, getOpenEdPatternFlag,
  getLifetimeTonnage, getLifetimeWorkoutStats,
} from '../lib/database';
import { safeDate } from '../lib/safeFormat';
import { formatDate, plural, holdHyphens } from '../lib/displayFormat';
import { WELLBEING_KEY } from '../lib/wellbeing';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { track } from '../lib/engineTelemetry';
import { buildRecapMilestoneData } from '../lib/shareCard/recapPayload';
import Card from '../components/Card';
import { VolyumeMark } from '../components/BrandMark';
import EmptyState from '../components/EmptyState';
import { logError } from '../lib/errorLog';
import { deriveSafetyState } from '../lib/safetyState';
import useRaisedSafety from '../hooks/useRaisedSafety';
import { joinDot, int, kg, loadTotal, unitLabel } from '../lib/format';

// How long each story card holds before auto-advancing (Instagram-story feel).
const STORY_MS = 5000;

const NBSP = '\u00a0';

// F-244: the app's one date format ("1 Oct 2026", displayFormat.formatDate,
// three-letter month like every other screen). Each date is one unbreakable
// unit so a long line wraps between dates, never inside one.
function fmtDate(ms) {
  // EP-23/UI-11: a malformed/legacy ms value (bad restore/sync) would print
  // "NaN undefined NaN" through the manual getters below; guard it to an
  // omitted date, matching the empty-string fallback for a missing value.
  const d = safeDate(ms);
  if (!d) return '';
  return formatDate(d, 'short-year').replace(/ /g, NBSP);
}

// The intro's date line: "1 Oct 2026 to 31 Oct 2026". "to" is tied to the end
// date, so the only place it can wrap is before "to": two whole dates, never a
// stranded year or month on a line of its own. One date alone prints alone.
function periodLine(startMs, endMs) {
  const from = fmtDate(startMs);
  const to = fmtDate(endMs);
  return from && to ? `${from} to${NBSP}${to}` : (from || to);
}

/**
 * Builds the story-card list from the year's data. Empty/zero-value
 * cards are dropped so the deck stays tight. `neutral` (calm mode / open ED
 * flag) suppresses the year-over-year comparison, mirroring buildMonthCards.
 */
export function buildCards(data, units, { neutral = false, lifetime = null } = {}) {
  if (!data) return [];
  const cards = [];
  // WAVE-D-FINDINGS.md UNIT_DEFECT (systemic, 7 sites): every tonnage/volume
  // figure hard-coded 'kg', ignoring `units`, unlike every PR value in this
  // same function. Mirrors the already-fixed share-card sibling exactly
  // (recapPayload.js:51, `const u = unitLabel(units === 'lbs' ? 'lbs' : 'kg');`).
  const u = unitLabel(units === 'lbs' ? 'lbs' : 'kg');

  // Under a year of history (data.partial): the same cards, worded for the
  // period there is, and none that needs a whole year.
  const partial = !!data.partial;

  // 1. Intro: period framing
  cards.push({
    type: 'intro',
    icon: 'sparkles',
    tone: 'gold',
    headline: partial ? 'Your lifting so far' : 'Your year of lifts',
    subline: periodLine(data.yearStart, data.yearEnd),
  });

  // 2. Sessions
  if (data.totalSessions > 0) {
    cards.push({
      type: 'stat',
      icon: 'barbell',
      tone: 'primary',
      value: data.totalSessions.toLocaleString('en-GB'),
      unit: data.totalSessions === 1 ? 'workout' : 'workouts',
      caption: data.avgSessionsPerWeek == null
        ? 'Every one since your first workout.'
        : (data.avgSessionsPerWeek >= 3 && !partial
          ? `That's roughly ${data.avgSessionsPerWeek} workouts a week, week in and week out.`
          : `That's roughly ${data.avgSessionsPerWeek} workouts a week.`),
    });
  }

  // 3. Volume: raw number stays the hero (numbers-first); a factual
  // year-over-year anchor (ULTIMATE-WR-5, NA-wr-10: founder chose relative %)
  // is added only when there is a previous window and the year is up. A down
  // year is never negative-framed and neutral mode suppresses it; either way it
  // falls back to the generic line, never a fabricated comparison. Mirrors the
  // already-shipped buildMonthCards tonnage caption.
  if (data.tonnage > 0) {
    const prev = data.previous;
    // Round first and only surface the relative line when it reads as at least
    // 1%: a sub-0.5% rise rounds to 0, and "Up 0% on the year before." is neither
    // factual nor the intended generic fallback.
    const pct = (!neutral && !partial && prev && prev.tonnage > 0 && data.tonnage > prev.tonnage)
      ? Math.round(((data.tonnage - prev.tonnage) / prev.tonnage) * 100)
      : 0;
    const caption = pct >= 1
      ? `That's ${pct}% more than the year before.`
      : (partial ? 'That\'s every set you have logged, added together.' : 'That\'s every set you logged this year, added together.');
    cards.push({
      type: 'stat',
      icon: 'trending-up',
      tone: 'success',
      value: data.tonnage.toLocaleString('en-GB'),
      unit: `${u} moved`,
      caption,
    });
  }

  // 4. Sets
  if (data.totalSets > 0) {
    cards.push({
      type: 'stat',
      icon: 'layers',
      tone: 'primary',
      value: data.totalSets.toLocaleString('en-GB'),
      unit: data.totalSets === 1 ? 'set' : 'sets',
      caption: data.uniqueExercises > 0
        ? `Across ${data.uniqueExercises} different exercises.`
        : 'You logged every one, rep by rep.',
    });
  }

  // 5. Busiest month
  if (data.topMonth && !partial) {
    cards.push({
      type: 'stat',
      icon: 'calendar',
      tone: 'primary',
      value: data.topMonth,
      unit: 'busiest month',
      caption: 'The month you put in the most work.',
    });
  }

  // 6. Top exercise
  if (data.topExercises?.[0]) {
    cards.push({
      type: 'list',
      icon: 'flame',
      tone: 'warning',
      headline: 'Your top lifts',
      subline: partial ? 'Most-trained exercises so far' : 'Most-trained exercises this year',
      rows: data.topExercises.slice(0, 5).map(ex => ({
        primary: ex.name,
        secondary: `${ex.sets.toLocaleString('en-GB')} ${plural(ex.sets, 'set')}`,
      })),
    });
  }

  // 7. Top PR
  if (data.topPRs?.length > 0) {
    cards.push({
      type: 'list',
      icon: 'trophy',
      tone: 'gold',
      // A first few months' best lifts are not records over anything yet.
      headline: partial ? 'Your best lifts' : 'Personal records',
      subline: partial ? 'Estimated max lifts logged so far' : 'Estimated max lifts logged this year',
      rows: data.topPRs.slice(0, 5).map(pr => ({
        primary: pr.exerciseName ?? pr.exercise_name,
        secondary: kg(pr.value, { units, maxDp: 1 }),
      })),
    });
  }

  // 8. Lifetime totals (Campaign 23, §27: rehomed from the Progress landing's
  // standing "Lifetime totals" panel, which is not scoped to this rolling
  // year -- it is the whole account's running total). No comparison, no
  // rank, just the running totals, same as the retired panel. Own totals
  // only; distinct from the year-scoped stat cards above.
  // Under a year the lifetime figures are the cards above over again.
  if (lifetime?.sessions > 0 && !partial) {
    cards.push({
      type: 'stat',
      icon: 'infinite',
      tone: 'primary',
      value: lifetime.sessions.toLocaleString('en-GB'),
      unit: lifetime.sessions === 1 ? 'workout, lifetime' : 'workouts, lifetime',
      caption: `${loadTotal(lifetime.tonnage, u)} lifted and ${lifetime.reps.toLocaleString('en-GB')} reps, all time.`,
    });
  }

  // 9. Outro
  cards.push({
    type: 'outro',
    icon: 'checkmark-circle',
    tone: 'gold',
    headline: partial ? 'Plenty more to come.' : 'Here\'s to the year ahead.',
    subline: 'Keep turning up, keep adding a little, and the rest takes care of itself.',
  });

  return cards;
}

// Parse the YYYY-MM-DD TEXT dates the mesocycle table stores into ms.
function parseDateText(t) {
  if (!t) return null;
  const ms = Date.parse(`${String(t).slice(0, 10)}T00:00:00`);
  return Number.isNaN(ms) ? null : ms;
}

// COMP-005: monthly recap deck (max 8 cards, empty ones dropped). `neutral`
// is set under calm mode or an open ED-pattern flag: month-vs-month deltas go
// factual (comparison pressure is the calm-mode risk, never the training data).
// A down month is never negative-framed.
export function buildMonthCards(data, units, { label = 'This month', neutral = false } = {}) {
  if (!data) return [];
  const cards = [];
  // WAVE-D-FINDINGS.md UNIT_DEFECT: see buildCards' identical fix above.
  const u = unitLabel(units === 'lbs' ? 'lbs' : 'kg');
  cards.push({
    type: 'intro', icon: 'sparkles', tone: 'gold',
    headline: `${label}, in numbers.`,
    subline: periodLine(data.startMs, data.endMs - 86400000),
  });

  const content = [];
  const prev = data.previous;

  if (data.totalSessions > 0) {
    let caption;
    if (!neutral && prev && prev.totalSessions > 0 && data.totalSessions > prev.totalSessions) {
      const diff = data.totalSessions - prev.totalSessions;
      caption = `That's ${diff} more than the month before.`;
    } else {
      caption = data.avgSessionsPerWeek >= 3
        ? `That's roughly ${data.avgSessionsPerWeek} workouts a week, week in and week out.`
        : `That's roughly ${data.avgSessionsPerWeek} workouts a week.`;
    }
    content.push({
      type: 'stat', icon: 'barbell', tone: 'primary',
      value: data.totalSessions.toLocaleString('en-GB'),
      unit: data.totalSessions === 1 ? 'workout' : 'workouts',
      caption,
    });
  }

  if (data.tonnage > 0) {
    let caption = 'That\'s every set you logged, added together.';
    if (!neutral && prev && prev.tonnage > 0 && data.tonnage > prev.tonnage) {
      caption = `That's ${Math.round(((data.tonnage - prev.tonnage) / prev.tonnage) * 100)}% more than the month before.`;
    }
    content.push({
      type: 'stat', icon: 'trending-up', tone: 'success',
      value: data.tonnage.toLocaleString('en-GB'), unit: `${u} moved`, caption,
    });
  }

  if (data.topExercises?.[0]) {
    content.push({
      type: 'list', icon: 'flame', tone: 'warning',
      headline: 'Your top lifts', subline: 'Most-trained this month',
      rows: data.topExercises.slice(0, 5).map(ex => ({ primary: ex.name, secondary: `${ex.sets.toLocaleString('en-GB')} ${plural(ex.sets, 'set')}` })),
    });
  }

  if (data.topPRs?.length > 0) {
    content.push({
      type: 'list', icon: 'trophy', tone: 'gold',
      headline: 'Personal records', subline: 'Estimated max lifts this month',
      rows: data.topPRs.slice(0, 5).map(pr => ({ primary: pr.exerciseName ?? pr.exercise_name, secondary: kg(pr.value, { units, maxDp: 1 }) })),
    });
  }

  if (data.bestSession) {
    content.push({
      type: 'stat', icon: 'flash', tone: 'primary',
      value: data.bestSession.tonnage.toLocaleString('en-GB'), unit: `${u}, best workout`,
      caption: `Your biggest workout was on ${fmtDate(data.bestSession.startedAt)}.`,
    });
  }

  // Minimum-content rule: with fewer than 3 content cards the deck is just
  // intro + sessions + outro, and the sessions caption softens.
  if (content.length < 3) {
    const sessions = content.find(c => typeof c.unit === 'string' && c.unit.includes('workout'));
    if (sessions) {
      if (data.totalSessions <= 2) sessions.caption = `${data.totalSessions} ${plural(data.totalSessions, 'workout')} logged this month, and every one counts.`;
      cards.push(sessions);
    }
  } else {
    cards.push(...content.slice(0, 6));
  }

  cards.push({
    type: 'outro', icon: 'checkmark-circle', tone: 'gold',
    headline: 'A fresh month ahead.', subline: 'Keep turning up and the numbers will follow.',
  });
  return cards;
}

// S4 (world-class audit 04a: "Your week, in one card"): weekly recap deck,
// the SAME infrastructure as buildMonthCards at higher frequency. Deliberately
// NOT a thin wrapper around buildMonthCards: the delta captions must say "the
// week before" (never "the month before"), and a week that never happened
// (no sessions logged) returns an empty deck rather than a hollow intro+outro
// pair, so the caller falls back to its existing "No sessions yet" state.
// Reflective, never competitive: no ranking, no comparison to anyone else.
export function buildWeekCards(data, units, { label = 'This week', neutral = false } = {}) {
  if (!data || !(data.totalSessions > 0)) return [];
  const cards = [];
  // WAVE-D-FINDINGS.md UNIT_DEFECT: see buildCards' identical fix above.
  const u = unitLabel(units === 'lbs' ? 'lbs' : 'kg');
  cards.push({
    type: 'intro', icon: 'sparkles', tone: 'gold',
    headline: `${label}, in numbers.`,
    subline: periodLine(data.startMs, data.endMs - 86400000),
  });

  const content = [];
  const prev = data.previous;

  if (data.totalSessions > 0) {
    let caption;
    if (!neutral && prev && prev.totalSessions > 0 && data.totalSessions > prev.totalSessions) {
      const diff = data.totalSessions - prev.totalSessions;
      caption = `That's ${diff} more than the week before.`;
    } else {
      caption = `${data.totalSessions} workout${data.totalSessions === 1 ? '' : 's'} this week.`;
    }
    content.push({
      type: 'stat', icon: 'barbell', tone: 'primary',
      value: data.totalSessions.toLocaleString('en-GB'),
      unit: data.totalSessions === 1 ? 'workout' : 'workouts',
      caption,
    });
  }

  if (data.tonnage > 0) {
    let caption = 'That\'s every set you logged this week, added together.';
    if (!neutral && prev && prev.tonnage > 0 && data.tonnage > prev.tonnage) {
      caption = `That's ${Math.round(((data.tonnage - prev.tonnage) / prev.tonnage) * 100)}% more than the week before.`;
    }
    content.push({
      type: 'stat', icon: 'trending-up', tone: 'success',
      value: data.tonnage.toLocaleString('en-GB'), unit: `${u} moved`, caption,
    });
  }

  if (data.topExercises?.[0]) {
    content.push({
      type: 'list', icon: 'flame', tone: 'warning',
      headline: 'Your top lifts', subline: 'Most-trained this week',
      rows: data.topExercises.slice(0, 5).map(ex => ({ primary: ex.name, secondary: `${ex.sets.toLocaleString('en-GB')} ${plural(ex.sets, 'set')}` })),
    });
  }

  if (data.topPRs?.length > 0) {
    content.push({
      type: 'list', icon: 'trophy', tone: 'gold',
      headline: 'Personal records', subline: 'Estimated max lifts this week',
      rows: data.topPRs.slice(0, 5).map(pr => ({ primary: pr.exerciseName ?? pr.exercise_name, secondary: kg(pr.value, { units, maxDp: 1 }) })),
    });
  }

  if (data.bestSession) {
    content.push({
      type: 'stat', icon: 'flash', tone: 'primary',
      value: data.bestSession.tonnage.toLocaleString('en-GB'), unit: `${u}, best workout`,
      caption: `Your biggest workout was on ${fmtDate(data.bestSession.startedAt)}.`,
    });
  }

  // Minimum-content rule, mirrored from buildMonthCards: with fewer than 3
  // content cards the deck is just intro + sessions + outro, softened.
  if (content.length < 3) {
    const sessions = content.find(c => typeof c.unit === 'string' && c.unit.includes('workout'));
    if (sessions) {
      if (data.totalSessions <= 2) sessions.caption = `${data.totalSessions} ${plural(data.totalSessions, 'workout')} logged this week, and every one counts.`;
      cards.push(sessions);
    }
  } else {
    cards.push(...content.slice(0, 5));
  }

  cards.push({
    type: 'outro', icon: 'checkmark-circle', tone: 'gold',
    headline: 'A fresh week ahead.', subline: 'Keep turning up and the numbers will follow.',
  });
  return cards;
}

// COMP-005: block-end recap deck (3-5 cards). The "climb" slide (tonnageDelta)
// is the unreplicable one; competitors have no blocks.
export function buildBlockCards(data, units) {
  if (!data) return [];
  const cards = [];
  // WAVE-D-FINDINGS.md UNIT_DEFECT: see buildCards' identical fix above.
  const u = unitLabel(units === 'lbs' ? 'lbs' : 'kg');
  const name = data.meso?.name || 'Training block';
  const startMs = parseDateText(data.startDate);
  const endMs = parseDateText(data.endDate);
  const weeks = data.meso?.plannedWeeks;
  const shapeBits = [];
  if (weeks) shapeBits.push(`${weeks} week${weeks === 1 ? '' : 's'}`);
  if (startMs && endMs) shapeBits.push(periodLine(startMs, endMs));
  cards.push({ type: 'intro', icon: 'sparkles', tone: 'gold', headline: name, subline: joinDot(shapeBits) });

  // FB-17 (D96): the figure now compares the first week with the last
  // BUILD week, not with the deliberately halved recovery week, so a gold
  // stat card with an upward arrow can no longer show a large negative.
  if (data.tonnageDelta != null) {
    const up = data.tonnageDelta >= 0;
    cards.push({
      type: 'stat', icon: 'trending-up', tone: 'success',
      value: `${up ? '+' : ''}${data.tonnageDelta}%`, unit: 'weekly total lifted',
      caption: up
        ? 'From your first week to your last training week, that climb is the block working.'
        : 'Your last training week was lighter than your first, which can happen after a hard stretch.',
    });
  }

  // FB-16 (D96): these are the best estimated max per exercise within this
  // block, never compared against a prior block or any record store, so on
  // a first block every row is a first-ever performance. The month and week
  // decks above already use the honest subline; only this one claimed
  // records. Same rows, same maths, honest label.
  if (data.prs?.length > 0) {
    cards.push({
      type: 'list', icon: 'barbell', tone: 'primary',
      headline: 'Your best lifts', subline: 'Estimated max lifts this block',
      rows: data.prs.slice(0, 5).map(pr => ({ primary: pr.exerciseName ?? pr.exercise_name, secondary: kg(pr.value, { units, maxDp: 1 }) })),
    });
  }

  cards.push({
    type: 'stat', icon: 'layers', tone: 'primary',
    value: data.totalSessions.toLocaleString('en-GB'),
    unit: data.totalSessions === 1 ? 'workout' : 'workouts',
    caption: `${joinDot(`${int(data.totalSets)} ${plural(data.totalSets, 'set')}`, `${loadTotal(Number(data.tonnage) || 0, u)} moved`)}.`,
  });

  // FB-23 (D96): "Recover well, then go again" told a user who had just
  // finished their recovery week to recover, and "Your full block summary
  // is inside" pointed at a screen this deck does not link to (the link
  // runs the other way, from BlockReflection into the story).
  cards.push({
    type: 'outro', icon: 'checkmark-circle', tone: 'gold',
    headline: 'That block is done, recovery week included.', subline: 'Choosing your next block is the next step, on the Train tab.',
  });
  return cards;
}

// Round 8 (V8-002, 2026-12-20): 0.72 left a 200 px empty band above and below the centred group; at 0.55 the frame is a tall card whose
// group has about 100 px of air either side (a long list or a marquee figure still grows it).
const STORY_FRAME_SHARE = 0.55;

/**
 * Single card. Layout varies by type (stat = big number, list = top-5,
 * intro/outro = headline + subline only).
 */
function StoryCard({ card, width }) {
  // CP-10 batch G (2026-07-11): StoryCard is rendered as FlatList's
  // renderItem (a sibling function-component scope, not prop-drilled
  // `live`/`t` from YearOfLiftsScreen), so its own useTheme() call is
  // cleaner than threading two extra props through every card. Same shared
  // buildLiveStyles(t) as the parent screen.
  const t = useTheme();
  const live = useMemo(() => buildLiveStyles(t), [t]);
  // Round 7 (V6-012): a story frame is a tall frame, not a strip: it is at least this share of the page high, its words at the foot.
  const frameFloor = Math.round(useWindowDimensions().height * STORY_FRAME_SHARE);
  const valueLen = String(card.value ?? '').length || 1;
  const valueSize = Math.max(48, Math.min(96, Math.floor((width - 2 * t.screenPadding - 2 * spacing.xl) / (valueLen * 0.74))));
  const valueFit = valueSize < 96 ? { fontSize: valueSize, lineHeight: valueSize + 4 } : null;
  return (
    <View style={[styles.cardWrap, live.cardWrap, { width }]}>
      <Card
        tone={card.tone || 'primary'}
        style={[styles.card, { minHeight: frameFloor }]}
      >
        <View style={[styles.iconWrap, live.iconWrap]}>
          <Icon name={card.icon} role="feature" color={t.colors.textPrimary} />
        </View>

        {card.type === 'stat' && (
          <>
            {/* Large text (L-002): the 96 px marquee figure is already display size, so it does not follow the phone's text scale; it also shrinks to fit. */}
            {/* Round 2 (L-002): the figure is also sized to the card from its length (about 0.74 em a character at this weight), so a
                "-100%" or "12,450" fits the card in the first paint too, not only after the platform's own shrink. */}
            <Text style={[styles.statValue, live.statValue, valueFit]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.4} maxFontSizeMultiplier={MARQUEE_FIXED_SCALE}>
              {card.value}
            </Text>
            <Text style={[styles.statUnit, live.statUnit]}>{card.unit}</Text>
            <Text style={[styles.statCaption, live.statCaption]}>{card.caption}</Text>
          </>
        )}

        {(card.type === 'intro' || card.type === 'outro') && (
          <>
            {/* Large text (L-001): a 44 px headline stops growing at 1.3x, so its longest word fits the card at 200% text. */}
            <Text style={[styles.heroHeadline, live.heroHeadline]} maxFontSizeMultiplier={fontScaleCaps.chrome}>{holdHyphens(card.headline)}</Text>
            <Text style={[styles.heroSubline, live.heroSubline]}>{card.subline}</Text>
          </>
        )}

        {card.type === 'list' && (
          <View style={styles.listWrap}>
            <Type role="section" style={styles.listHeadline}>{card.headline}</Type>
            <Text style={[styles.listSubline, live.listSubline]}>{card.subline}</Text>
            <View style={styles.listRows}>
              {card.rows.map((row, i) => (
                <View key={i} style={styles.listRow}>
                  <Type role="value" tone="muted" style={styles.listRank}>{i + 1}</Type>
                  <Text style={[styles.listPrimary, live.listPrimary]} numberOfLines={1}>{row.primary}</Text>
                  <Text style={[styles.listSecondary, live.listSecondary]}>{row.secondary}</Text>
                </View>
              ))}
            </View>
          </View>
        )}
      </Card>
    </View>
  );
}

export default function YearOfLiftsScreen({ navigation, route }) {
  // COMP-005: one renderer, three variants. Default 'year' keeps Year of Lifts
  // behaviour identical; 'month' and 'block' reuse the same card system.
  const {
    yearMs,
    variant = 'year',
    startMs, endMs, monthLabel, weekLabel,
    mesocycleId, blockName,
  } = route.params ?? {};
  // F7: subscribe to just these fields (a bare useAppStore() re-renders on every store mutation).
  const { user, units } = useAppStore(useShallow(s => ({
    user: s.user,
    units: s.units,
  })));
  const reduceMotion = useAppStore(s => s.accessibility?.reduceMotion);
  const { width: SCREEN_W } = useWindowDimensions();
  // CP-10 batch G (2026-07-11): live theme (src/hooks/useTheme.js). Memoised
  // because this screen renders a FlatList (renderItem runs once per card).
  const t = useTheme();
  const live = useMemo(() => buildLiveStyles(t), [t]);
  const [data, setData] = useState(null);
  const [lifetime, setLifetime] = useState(null);
  const [loadedNeutral, setNeutral] = useState(false);
  // Item 42, and the founder ruling of 24 Dec 2026: a flag, or a concerning Wellbeing check score, is neutral at once.
  const raised = useRaisedSafety(user?.id);
  const neutral = raised.edFlag || raised.scoffHeld || loadedNeutral;
  const [loading, setLoading] = useState(true);
  // EP-09/P-06 (Codex end-user-polish audit): whether the most recent load
  // attempt failed. Previously the catch here was `catch (_e) { /* leave
  // data null -> graceful empty */ }`, so a genuine read failure and a
  // brand-new user with no sessions logged were indistinguishable -- both
  // rendered "No sessions yet" with no way to retry. `load` is now a stable
  // callback (not an effect-local closure) so a Retry action can re-run the
  // exact same read.
  const [loadError, setLoadError] = useState(false);
  const [index, setIndex] = useState(0);
  const listRef = useRef(null);

  const load = useCallback(async () => {
    if (!user?.id) { setLoading(false); return; }
    setLoading(true);
    try {
      if (variant === 'month' || variant === 'week') {
        // Neutral framing under calm mode or an open ED flag: factual deltas,
        // evaluated at render time so no celebratory state survives a flag.
        // S4: the weekly mini-story reuses this EXACT path (getRecapData
        // over an arbitrary [startMs, endMs) window); a 7-day window
        // instead of a calendar month is the only difference.
        // Fail CLOSED: read the raw wellbeing flag rather than getWellbeingMode()
        // (which swallows a storage read error down to 'unspecified'). A genuine
        // read failure on either flag must suppress the celebratory framing.
        const [mode, edFlag, recap] = await Promise.all([
          AsyncStorage.getItem(WELLBEING_KEY).then(v => v || 'unspecified').catch(() => 'read_failed'),
          getOpenEdPatternFlag(user.id).catch(() => 'read_failed'),
          getRecapData(user.id, { startMs, endMs, compare: true }),
        ]);
        setNeutral(deriveSafetyState({ mode, edFlag }).suppressed); // D228 item 2: one composition
        setData(recap);
      } else if (variant === 'block') {
        setData(await getBlockReflectionData(user.id, mesocycleId));
      } else {
        // Year of Lifts: raw tonnage hero + a factual year-over-year anchor
        // (ULTIMATE-WR-5, NA-wr-10). The previous-window tonnage comes from
        // getRecapData over the SAME [yearStart, yearEnd] window, so it shares
        // getYearOfLiftsData's set-filter basis and the % agrees with the
        // displayed number. Calm mode / open ED flag suppresses the comparison.
        const yd = await getYearOfLiftsData(user.id, yearMs);
        // Fail CLOSED: same raw wellbeing read as above; a genuine read
        // failure on either flag must suppress the year-over-year comparison.
        const [mode, edFlag, recap, lifetimeTonnage, lifetimeStats] = await Promise.all([
          AsyncStorage.getItem(WELLBEING_KEY).then(v => v || 'unspecified').catch(() => 'read_failed'),
          getOpenEdPatternFlag(user.id).catch(() => 'read_failed'),
          (yd && yd.comparable !== false && yd.tonnage > 0 && yd.yearStart != null)
            ? getRecapData(user.id, { startMs: yd.yearStart, endMs: yd.yearEnd, compare: true }).catch(() => null)
            : Promise.resolve(null),
          // Campaign 23 (§27): the rehomed Lifetime totals panel's data,
          // same queries AnalyticsScreen used, best-effort (a failure here
          // must not block the rest of the story deck).
          getLifetimeTonnage(user.id).catch(() => null),
          getLifetimeWorkoutStats(user.id).catch(() => null),
        ]);
        setNeutral(deriveSafetyState({ mode, edFlag }).suppressed); // D228 item 2: one composition
        setData(recap?.previous ? { ...yd, previous: recap.previous } : yd);
        setLifetime(
          Number.isFinite(lifetimeTonnage) && lifetimeStats
            ? { tonnage: lifetimeTonnage, sessions: lifetimeStats.sessions, reps: lifetimeStats.reps }
            : null,
        );
      }
      setLoadError(false);
    } catch (e) {
      // EP-09/P-06: flag the failure rather than silently leaving `data`
      // null; `data` itself is untouched here, so a Retry after a prior
      // successful load never blanks it.
      logError('YearOfLiftsScreen.load', e, { userId: user?.id, variant });
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, variant, startMs, endMs, mesocycleId, yearMs]);

  useEffect(() => {
    load();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const cards = useMemo(() => {
    if (variant === 'month') return buildMonthCards(data, units, { label: monthLabel, neutral });
    if (variant === 'week') return buildWeekCards(data, units, { label: weekLabel, neutral });
    if (variant === 'block') return buildBlockCards(data, units);
    return buildCards(data, units, { neutral, lifetime });
  }, [data, units, variant, monthLabel, weekLabel, neutral, lifetime]);

  // COMP-005: open-rate telemetry for the recap surfaces (month/week/block).
  // variant only, no PII. Year of Lifts keeps its own (untracked) path unchanged.
  useEffect(() => {
    if (variant !== 'month' && variant !== 'week' && variant !== 'block') return;
    if (!user?.id) return;
    track(user.id, 'recap_opened', { variant })?.catch?.(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function goTo(i) {
    if (!listRef.current || i < 0 || i >= cards.length) return;
    listRef.current.scrollToIndex({ index: i, animated: true });
  }

  function advance() {
    if (index >= cards.length - 1) {
      navigation.goBack();
      return;
    }
    goTo(index + 1);
  }
  function rewind() {
    if (index === 0) return;
    goTo(index - 1);
  }

  // Instagram-style auto-advance: each card holds for STORY_MS while its pip
  // fills, then the deck moves on by itself (founder 2026-06-16: lapse in time
  // and move on, not a manual swipe). Tap/swipe still work and reset the timer
  // (the effect re-runs on index change). The last card closes the deck.
  const progressAnim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (loading || cards.length === 0) return undefined;
    if (reduceMotion) {
      // Reduce motion: the pip shows full immediately instead of animating;
      // the card still holds for STORY_MS before auto-advancing.
      progressAnim.setValue(1);
      const hold = setTimeout(() => advance(), STORY_MS);
      return () => clearTimeout(hold);
    }
    progressAnim.setValue(0);
    const anim = Animated.timing(progressAnim, {
      toValue: 1,
      duration: STORY_MS,
      useNativeDriver: false, // animating width %
    });
    anim.start(({ finished }) => { if (finished) advance(); });
    return () => anim.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, cards.length, loading, reduceMotion]);

  // Share the year as a single milestone card. Factual stats only, no
  // bodyweight or private data, same fields the deck already shows.
  function handleShareYear() {
    if (!data) return;
    // COMP-005: same milestone canvas, eyebrow/title/hero/stats vary by variant.
    // Factual training stats only: never bodyweight, measurements or notes.
    const milestoneData = buildRecapMilestoneData(data, { variant, monthLabel, weekLabel, blockName, units });
    navigation.navigate('ShareCard', { milestoneData });
  }

  return (
    <SafeAreaView style={[styles.safe, live.safe]} edges={['top', 'left', 'right', 'bottom']}>
      {/* barStyle is intentionally static (not theme-derived): this screen
          is a fixed dark "story" surface regardless of the app's light/dark
          theme setting, so light-content icons are always correct here.
          backgroundColor is dropped: Android edge-to-edge is enforced (no
          opt-out set, targetSdk 35), and under edge-to-edge RN core
          StatusBar's backgroundColor is a no-op — the bar is always
          transparent and its colour comes from this screen's own
          styles.safe background (colors.background), not this prop. */}
      <StatusBar barStyle="light-content" />

      {/* Brand mark at the very top, like a story's account row. */}
      <View style={styles.brandRow}>
        <VolyumeMark size={18} />
      </View>

      {/* Progress pips at the top, one per card. The current card's pip fills
          over its on-screen time (Instagram-story timer). */}
      <View style={[styles.pipsRow, live.pipsRow]}>
        {cards.map((_, i) => (
          <View key={i} style={[styles.pip, live.pip]}>
            {i < index ? <View style={[styles.pipFillFull, live.pipFillFull]} /> : null}
            {i === index ? (
              <Animated.View
                style={[
                  styles.pipFill,
                  live.pipFill,
                  { width: progressAnim.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) },
                ]}
              />
            ) : null}
          </View>
        ))}
        {!loading && cards.length > 0 && (
          <Press
            style={styles.pipAction}
            onPress={handleShareYear}
            visual={24}
            // R9/M9 (share-card audit 2026-07-27): entry points into the share
            // flow standardise on "Create share image" across the app.
            label="Create share image"
          >
            <Icon name="share-outline" role="control" color={t.colors.textPrimary} />
          </Press>
        )}
        <Press
          style={styles.pipAction}
          onPress={() => navigation.goBack()}
          visual={24}
          label="Close"
        >
          <Icon name="close" role="control" color={t.colors.textPrimary} />
        </Press>
      </View>

      {loading && (
        <View style={styles.loadingWrap}>
          <Text style={[styles.loadingText, live.loadingText]}>{variant === 'month' ? 'Building your recap...' : variant === 'week' ? 'Building your week...' : variant === 'block' ? 'Building your block story...' : 'Building your story...'}</Text>
        </View>
      )}

      {/* EP-09/P-06: a FAILED load must never read as "no sessions yet" --
          that used to happen because the catch above left `data` null and
          the render treated it as a genuinely empty history. Shown ahead of
          and mutually exclusive with the real empty state below. */}
      {!loading && loadError && cards.length === 0 && (
        <View style={styles.loadingWrap}>
          <EmptyState
            title={variant === 'month' ? 'Could not load your recap' : variant === 'week' ? 'Could not load your week' : variant === 'block' ? 'Could not load your block story' : 'Could not load your year'}
            text="Your workouts are safe on this phone."
            actionLabel="Try again"
            onAction={load}
            actionAccessibilityLabel="Try loading again"
            secondaryLabel="Done"
            onSecondary={() => navigation.goBack()}
            secondaryAccessibilityLabel="Done"
          />
        </View>
      )}

      {!loading && !loadError && cards.length === 0 && (
        <View style={styles.loadingWrap}>
          <EmptyState
            icon="barbell-outline"
            title={variant === 'week' ? 'No workouts this week' : 'No workouts yet'}
            text={variant === 'week' ? 'Log a workout and your week starts filling in.' : "Come back here once you've logged a few workouts."}
            actionLabel="Done"
            onAction={() => navigation.goBack()}
            actionAccessibilityLabel="Done"
          />
        </View>
      )}

      {!loading && cards.length > 0 && (
        <>
          <FlatList
            ref={listRef}
            data={cards}
            keyExtractor={(_, i) => `s-${i}`}
            horizontal
            pagingEnabled
            style={styles.storyList}
            showsHorizontalScrollIndicator={false}
            onMomentumScrollEnd={(e) => {
              const next = Math.round(e.nativeEvent.contentOffset.x / SCREEN_W);
              if (next !== index) setIndex(next);
            }}
            renderItem={({ item }) => <StoryCard card={item} width={SCREEN_W} />}
            getItemLayout={(_, i) => ({ length: SCREEN_W, offset: SCREEN_W * i, index: i })}
          />

          {/* Tap zones live as a narrow band ABOVE the card content
              (under the pips, above the hero). Previously they spanned
              the entire screen which meant any tap on the card body
              was consumed by the Pressables, and on Android a press-
              start anywhere on screen blocked the FlatList from
              starting a horizontal swipe. Net effect: the story
              advanced once via tap, then refused to swipe further.
              Now the swipe gesture has the full card area to itself;
              tap-to-advance is still available via a narrow strip
              under the pips. */}
          <View style={styles.tapZones} pointerEvents="box-none">
            {/* M4: the zones are invisible, so the pressed wash is the only
                visual acknowledgment a tap gets; the selection tick fires on
                the TAP handlers only, never on the auto-advance timer. */}
            <Pressable
              style={({ pressed }) => [styles.tapLeft, pressed && [styles.tapPressed, live.tapPressed]]}
              onPress={() => { haptics.selection(); rewind(); }}
              accessibilityRole="button"
              accessibilityLabel="Previous slide"
            />
            <Pressable
              style={({ pressed }) => [styles.tapRight, pressed && [styles.tapPressed, live.tapPressed]]}
              onPress={() => { haptics.selection(); advance(); }}
              accessibilityRole="button"
              accessibilityLabel="Next slide"
            />
          </View>
        </>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },

  pipsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
  },
  brandRow: { alignItems: 'center', paddingTop: spacing.xs },
  pip: {
    flex: 1, height: 3, borderRadius: radius.hair,
    backgroundColor: colors.border,
    overflow: 'hidden',
  },
  pipFill: { height: '100%', borderRadius: radius.hair, backgroundColor: colors.primary },
  pipFillFull: { height: '100%', width: '100%', borderRadius: radius.hair, backgroundColor: colors.textSecondary },
  // The share and close controls on the pips row: 24 dp drawn, 48 dp to touch (Press).
  pipAction: {
    marginLeft: spacing.sm,
    width: 24, height: 24,
    alignItems: 'center', justifyContent: 'center',
  },

  loadingWrap: {
    flex: 1, alignItems: 'center', justifyContent: 'center',
    paddingHorizontal: spacing.xl, gap: spacing.md,
  },
  loadingText: { fontSize: fontSize.sm, color: colors.textMuted },

  // The story list takes the whole height under the pips, so each card fills
  // the screen rather than stopping where its content ends (audit #61).
  storyList: { flex: 1 },
  // Cards
  cardWrap: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.lg,
  },
  // Round 7 (V6-012, 2026-12-20): a story frame fills the page under the pips and is COMPOSED, not left half empty: the glyph sits at the
  // top and the words (title, figure, date) are anchored to the foot of the frame, the way a story slide reads. A long list card
  // simply fills it.
  card: {
    flexGrow: 1,
    // Round 8 (V8-002, 2026-12-20): the glyph, the words and the date are one group, vertically centred in the frame, so there is no
    // large empty area above the title (they were pinned to opposite ends of the frame, the title at the foot).
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xl,
    paddingBottom: spacing.xxl,
    gap: spacing.lg,
  },
  iconWrap: {
    width: 64, height: 64,
    borderRadius: circle(64),
    backgroundColor: colors.borderSubtle,
    alignItems: 'center', justifyContent: 'center',
    alignSelf: 'flex-start',
    // Round 8 (V8-002): the glyph sits with the words under it (the card's gap), not at the far top of the frame.
  },

  // Stat layout
  statValue: {
    // Theme gap: no display-size + black type role exists; the raw hero pair
    // stays (96px + black weight preserved). R2 (2026-07-11): the hero value is
    // a data readout (sessions/tonnage/sets), so it gains tabular figures.
    // sweep-allow non-role-type: the story's marquee figure; no 96 px display role exists in the type roles
    // eslint-disable-next-line no-restricted-syntax -- Year-of-Lifts hero number, 96px by design
    fontSize: 96, fontWeight: fontWeight.black,
    lineHeight: 100,
    fontFamily: fontFamily.heavy,
    color: colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  statUnit: {
    ...type.h3,
    color: colors.textPrimary,
  },
  statCaption: {
    ...type.body,
    color: colors.textSecondary,
    marginTop: spacing.sm,
  },

  // Intro / outro hero
  heroHeadline: {
    // Theme gap: no 44px + black type role exists; the raw hero pair stays
    // (weight preserved). R2 (2026-07-11): intro/outro headlines render prose
    // ("Your year of lifts", block names), not a pure readout, so no tabular.
    // sweep-allow non-role-type: the story's headline; no 44 px display role exists in the type roles
    // eslint-disable-next-line no-restricted-syntax -- Year-of-Lifts secondary hero number
    fontSize: 44, fontWeight: fontWeight.black,
    lineHeight: 48,
    fontFamily: fontFamily.heavy,
    color: colors.textPrimary,
  },
  heroSubline: {
    ...type.body,
    color: colors.textSecondary,
  },

  // List layout
  listWrap: { gap: spacing.md },
  // The list headline ("Your top lifts") is the `section` type role (Type).
  listHeadline: {},
  listSubline: {
    fontSize: fontSize.sm,
    color: colors.textSecondary,
    marginBottom: spacing.sm,
  },
  listRows: { gap: spacing.md },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  // The rank (1-5) is a readout: the `value` type role (tabular), ink not amber (amber is never text).
  listRank: {
    width: 24,
    textAlign: 'center',
  },
  listPrimary: {
    ...type.bodyStrong,
    flex: 1,
    color: colors.textPrimary,
  },
  listSecondary: {
    // R2 (2026-07-11): the secondary readout is a data numeral ("12 sets",
    // "100.0kg"), so it gains tabular figures so the column doesn't jitter.
    fontSize: fontSize.sm,
    color: colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },

  // Tap-zone band, narrow strip just under the pips, so the bulk of
  // the card area is left clean for FlatList swipe gestures. Without
  // this layout the previous full-screen overlay swallowed every
  // horizontal drag on Android.
  tapZones: {
    position: 'absolute',
    top: 50,
    height: 56,
    left: 0, right: 0,
    flexDirection: 'row',
  },
  tapLeft: { flex: 1 },
  tapRight: { flex: 2 },
  // A faint light wash while pressed: enough to acknowledge the tap on an
  // otherwise invisible zone without competing with the card artwork.
  tapPressed: { backgroundColor: withAlpha(colors.textPrimary, 0.08), borderRadius: radius.md },
});

// CP-10 batch G (2026-07-11): the frozen `styles` block above stays byte-
// identical. This mirrors ONLY the colour/fontSize/type-bearing sub-
// properties of the matching frozen style, at identical rest values, shared
// by this screen's two function-component scopes (YearOfLiftsScreen and
// StoryCard) so they can never drift out of step with each other or the
// frozen block. Pure layout keys (flex/gap/padding/width/position, no
// colour/fontSize/type token) are correctly omitted -- there is nothing to
// unfreeze for them.
function buildLiveStyles(t) {
  return {
    pipsRow: { paddingHorizontal: t.screenPadding },
    cardWrap: { paddingHorizontal: t.screenPadding },
    safe: { backgroundColor: t.colors.background },
    pip: { backgroundColor: t.colors.border },
    pipFill: { backgroundColor: t.colors.primary },
    pipFillFull: { backgroundColor: t.colors.textSecondary },
    loadingText: { fontSize: t.fontSize.sm, color: t.colors.textMuted },
    iconWrap: { backgroundColor: t.colors.borderSubtle },
    // statValue/heroHeadline keep their raw display-size literals in the
    // frozen block (intentional hero sizes, theme-invariant) -- only the
    // ink is mirrored here.
    statValue: { color: t.colors.textPrimary, fontVariant: ['tabular-nums'] },
    statUnit: { ...t.type.h3, color: t.colors.textPrimary },
    statCaption: { ...t.type.body, color: t.colors.textSecondary },
    heroHeadline: { color: t.colors.textPrimary },
    heroSubline: { ...t.type.body, color: t.colors.textSecondary },
    listSubline: { fontSize: t.fontSize.sm, color: t.colors.textSecondary },
    listPrimary: { ...t.type.bodyStrong, color: t.colors.textPrimary },
    listSecondary: { fontSize: t.fontSize.sm, color: t.colors.textSecondary, fontVariant: ['tabular-nums'] },
    tapPressed: { backgroundColor: withAlpha(t.colors.textPrimary, 0.08) },
  };
}
