/**
 * MuscleRecoveryList (D201 addendum 9, founder order 2026-09-26: "I said
 * this wall of text looks horrible it looks like raw text with no styles
 * no interactivity no format at all. Investigate how JeFit does this and
 * so on as this looks amateur."; elevated under D214, lane 2, 2026-10-01,
 * plan `docs/audit/progress-recovery-consistency-audit-2026-10-01/
 * 00-AUDIT-AND-PLAN.md` section 7.2 d)
 *
 * The per-muscle list under the body figure in ReadinessCards' "Recovery
 * by muscle" section (spec `docs/recovery-programme-2026-09-25/00-SPEC.md`
 * section 6). A percent always sits beside its status word, never bare;
 * rows open a breakdown when tapped; the body map's muscle tap does
 * something. So:
 *
 *  - rows are grouped under "Still recovering · 4" and "Nearly recovered ·
 *    2" (the group's label, a middle dot, its count), in the spec's order;
 *  - "Recovered · 8" is ONE line of plain names, not tappable, with a "Show
 *    details" link that expands the compact rows (D214, RC-19: eight
 *    identical full bars buried the four rows that matter);
 *  - one row is the muscle name, the estimated percent with "recovered"
 *    after it ("60% recovered"), a chevron, a full-width bar filled to that
 *    percent in the row's OWN intensity (D214 Q1 = A: the `recovery` token,
 *    solid under 50, half strength to 74, edge strength from 75, never a
 *    traffic light), and one muted line with the ready-by and trained-ago
 *    facts; the name and the meta line wrap under larger text (RC-32);
 *  - under the list, "No session in the last 14 days: Forearms (16 days
 *    ago), Abs, Adductors, Neck and Tibialis (none in the last 90 days)."
 *    names EVERY muscle that has no row, with the recency read's true
 *    window (RC-17, RC-36); it replaces the Training-recency chips that
 *    sat two cards away in the ratings card;
 *  - tapping a row (or its muscle on the figure) opens the breakdown behind
 *    the estimate: the muscle's plain word ("Adductors, inner thigh",
 *    RC-11), each counted session with its sets named "as the main muscle
 *    worked" or "as a helper" and the half credit explained in one line
 *    (RC-9, RC-10; the words are D214 addendum 9, 0.8), what the estimate is
 *    based on, and where the "How's your recovery?" answer lives (RC-23). One
 *    row is open at a time; the parent holds which.
 *
 * The recency FACT on the meta line is the same reading the old Training
 * recency chip showed (getLastTrainedPerMuscle's latest session start for the
 * muscle, through trainingRecency's unchanged label; Opus review finding 13);
 * since D218 a session counts when one of its working sets credited the
 * muscle as the main muscle or as a helper, the Volume heatmap's rule, read at
 * the same instant (the session's start, D215). The model's own instant is the
 * fallback only when that source has no reading. The spoken label per row is
 * the spec's four facts as one
 * sentence, with "percent" spelled out. D204: the list describes; nothing
 * here tells anyone to train or rest. Facts are ink and the bar is the
 * `recovery` token: no amber and no traffic-light status colour anywhere.
 *
 * D219 (lanes A5 and B4, design 5.1 and 5.3): with `roles` (the active plan's
 * muscle roles) and `weekFigures` (the Monday week's sets per muscle) the
 * breakdown also says what the plan intends for the muscle and where this
 * week's sets sit against the evidence bands, in the one judgement's words
 * (volumeJudgement.js), so a muscle the plan raised to bring up reads inside
 * its focus range with the reason ("Biceps are your focus this block: 27 sets,
 * inside the focus range of 20 to 30.") and never as a fault; it shows the
 * muscle's OWN recovery clock in plain words (biceps about 2 days, back about
 * 2.5, each an estimate with a range), the estimate after the last session and
 * the spacing of the sessions counted (muscleDetail.js). A muscle the plan
 * raised also carries its intent on the row's own muted line. Without the two
 * props the breakdown has no plan intent and no week section.
 *
 * D223 (founder, 2026-10-11, on the open Abs detail: "This data for muscles
 * recovery looks horrendous, redesign this areas make it understandable,
 * readable and slick."): the breakdown is no longer a column of labels beside
 * right-aligned paragraphs. The same facts are drawn in sections (MuscleDetail
 * below): the recovery estimate as a timeline with its two figures and the
 * muscle's usual clock beside back's as two bars, this week's total large with
 * its band and a bar against the plan's range, the sessions as dated rows, and
 * the fine print last under "How this is estimated".
 *
 * Pure presentation: no I/O, never imports `../lib/database`.
 *
 * Props:
 *   rows            entries from muscleRecoveryModel (status never
 *                   'no_recent_session'), already in the spec's order
 *   nowMs           the loader's own "now", so every clause agrees
 *   freshness       { [muscle]: lastTrainedAtMs } from
 *                   getLastTrainedPerMuscle (the 90-day recency source)
 *   selectedMuscle  the muscle whose breakdown is open, or null
 *   onSelect        (muscle|null) => void
 *   learnedSpeed    true when the recovery speed learned from the lifts is
 *                   in use (D210), so "Based on" names it
 *   sessionSplits   { [muscle]: { [workoutId]: { main, helped } } } from
 *                   buildMuscleSessionSplits; absent, a session's sets read
 *                   as the model's own credit
 *   registerRow     (muscle, node) => void, so the screen can scroll to a row
 *   registerNames   (node) => void, the same for the names line
 *   roles           D219: { [muscle]: role } from the active plan's facts, or null
 *   weekFigures     D219: muscleDetail.weekFigures' result, or null
 */

import { useState } from 'react';
import { View, StyleSheet, useWindowDimensions } from 'react-native';
import {
  spacing, radius, withAlpha, alpha, redesignTokens,
} from '../styles/theme';
import useTheme from '../hooks/useTheme';
import Type from './Type';
import Icon from './Icon';
import Press from './Press';
import { NavRow } from './NavRow';
import LabelValueRow from './LabelValueRow';
import { MUSCLE_DISPLAY_NAMES, allocateExerciseVolume, calculateWeeklyVolume, muscleDisplayName } from '../lib/algorithms';
import { trainingRecency } from '../lib/trainingRecency';
import { safeFormatDate } from '../lib/safeFormat';
import { RECOVERY_ESTIMATE_LABEL, LOOKBACK_DAYS } from '../lib/recovery/constants';
import { readyByClause } from '../lib/recovery/nextInPlan';
import {
  muscleDetailRows, detailFacts, spacingValue, intentFor,
} from '../lib/recovery/muscleDetail';
import SectionLabel from './SectionLabel';
import useStackAtLargeText from '../hooks/useStackAtLargeText';
import Card from './Card';
import { roleFor } from '../lib/volumeJudgement';

/** Group order and labels: the figure legend's own words, in the spec's row
 * order (recovering first, then nearly, then recovered). */
export const RECOVERY_GROUPS = Object.freeze([
  { status: 'recovering', label: 'Still recovering' },
  { status: 'nearly', label: 'Nearly recovered' },
  { status: 'recovered', label: 'Recovered' },
]);

/** The window `getLastTrainedPerMuscle` reads (database.js: "limited to the
 * last 90 days"), named in the no-session line so "none" says how far back. */
export const RECENCY_READ_DAYS = 90;

/** The minimum touch target (docs/rules/styling.md: every interactive
 * element at least 48 dp). */
const TARGET = 48;

/**
 * One short plain word per engine key (D214, RC-11): what the muscle is, for
 * the person who does not know the gym name. Shown at the top of a row's
 * breakdown as "Adductors, inner thigh".
 *
 * D214 addendum 9 (0.25): "Chest" needs no gloss (everyone knows it), so it has
 * no entry and its line reads "Chest" alone; and "lats" is gym slang, so the
 * back reads "the sides of the back".
 */
export const MUSCLE_PLAIN_WORDS = Object.freeze({
  back: 'upper back, the sides of the back and lower back',
  front_delts: 'front of the shoulder',
  side_delts: 'side of the shoulder',
  rear_delts: 'back of the shoulder',
  biceps: 'front of the upper arm',
  triceps: 'back of the upper arm',
  forearms: 'lower arm',
  quads: 'front of the thigh',
  hamstrings: 'back of the thigh',
  glutes: 'buttocks',
  adductors: 'inner thigh',
  calves: 'back of the lower leg',
  abs: 'stomach and sides',
  traps: 'upper back and neck',
  neck: 'sides and front of the neck',
  tibialis: 'front of the shin',
});

/** "Adductors, inner thigh"; "Back: upper back, the sides of the back and lower
 * back" (a gloss that is itself a list follows a colon, so the muscle is not
 * read as the list's first item); "Chest" alone, which has no gloss. */
export function musclePlainWord(muscleKey) {
  const name = muscleDisplayName(muscleKey);
  const gloss = MUSCLE_PLAIN_WORDS[muscleKey];
  if (!gloss) return name;
  return gloss.includes(',') ? `${name}: ${gloss}` : `${name}, ${gloss}`;
}

/**
 * The bar's fill for a percent (D214 Q1 = A, the figure's own intensity
 * rule): the `recovery` token solid under 50, at half strength to 74, at
 * edge strength from 75. One hue, graded by how much is left to recover.
 */
export function muscleRecoveryBarFill(percent, c, light = false) {
  if (!(percent >= 50)) return c.recovery;
  // Round 2 light audit (U-009, T-004): the half-strength stop on the grey panel was 2.6:1; in light it is the solid ink.
  if (percent < 75) return light ? c.recovery : withAlpha(c.recovery, alpha.half);
  return withAlpha(c.recovery, alpha.edge);
}

/** "ready by tomorrow afternoon", "ready by Friday morning", or "ready now"
 * for a muscle already at or above the recovered threshold (status
 * 'recovered', readyAtMs null by the model's own contract). D224 (founder
 * 2026-10-11: "Side delts ready tomorrow on Today. But different in
 * recovery."): one authority for the words, nextInPlan's readyByClause, the
 * same the "Next in your plan" card and the open detail use. */
export function muscleReadyClause(entry, nowMs) {
  if (entry.status === 'recovered' || !Number.isFinite(entry.readyAtMs)) return 'ready now';
  return `ready ${readyByClause(entry.readyAtMs, nowMs)}`;
}

/** The row's one muted line: "Ready by Thursday · Trained 2 days ago". */
export function muscleRecoveryRowMeta(entry, nowMs, lastTrainedAt) {
  const recency = trainingRecency(lastTrainedAt ?? entry.lastSessionEndMs, nowMs);
  const ready = muscleReadyClause(entry, nowMs);
  return `${ready.charAt(0).toUpperCase()}${ready.slice(1)} · ${recency.label}`;
}

/** The row's spoken form: the spec's four facts (muscle, estimated N
 * PERCENT recovered, the ready-by phrase, the trained-ago fact) as one
 * sentence, "percent" spelled out for a reliable screen-reader read. */
export function muscleRecoveryRowA11yLabel(entry, nowMs, lastTrainedAt) {
  const name = muscleDisplayName(entry.muscle);
  const percent = entry.recoveredPercent;
  const recency = trainingRecency(lastTrainedAt ?? entry.lastSessionEndMs, nowMs);
  return `${name}, ${RECOVERY_ESTIMATE_LABEL} ${percent} percent recovered, ${muscleReadyClause(entry, nowMs)}, ${recency.label}`;
}

/** What the estimate rests on, in plain words (the model's `basis`, and
 * whether the recovery speed learned from the lifts is in use, D210). */
export function muscleRecoveryBasisText(basis, learnedSpeed = false) {
  if (learnedSpeed) {
    return basis === 'time_volume_and_ratings'
      ? 'Time, sets, your ratings and your recovery speed'
      : 'Time, sets and your recovery speed';
  }
  return basis === 'time_volume_and_ratings' ? 'Time, sets and your ratings' : 'Time and sets';
}

/** Rows bucketed under RECOVERY_GROUPS, keeping the caller's order inside
 * each group; empty groups are left out. */
export function groupMuscleRecoveryRows(rows) {
  return RECOVERY_GROUPS
    .map((g) => ({ ...g, rows: rows.filter((r) => r.status === g.status) }))
    .filter((g) => g.rows.length > 0);
}

function plural(n, word) {
  return `${n} ${word}${n === 1 ? '' : 's'}`;
}

// ASCII compare, not localeCompare: MUSCLE_DISPLAY_NAMES are plain English
// words, and Hermes' localeCompare needs full-icu to sort correctly, which
// this app does not link.
function compareNames(a, b) {
  const nameA = muscleDisplayName(a);
  const nameB = muscleDisplayName(b);
  if (nameA === nameB) return 0;
  return nameA < nameB ? -1 : 1;
}

function joinNames(keys) {
  const names = keys.map((k) => muscleDisplayName(k));
  if (names.length <= 1) return names.join('');
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

function daysAgoText(days) {
  if (days <= 0) return 'today';
  return days === 1 ? '1 day ago' : `${days} days ago`;
}

/**
 * "No session in the last 14 days: Forearms (16 days ago), Abs, Adductors,
 * Neck and Tibialis (none in the last 90 days)." Names EVERY muscle that has
 * no row (D214, RC-17 and RC-36): the ones with a logged session older than
 * the window each with how long ago, the rest together with the recency
 * read's own window. null when every muscle has a row, and at day zero (no
 * row and no history at all), where the screen says something else.
 */
export function noSessionNamesLine(rows, freshness, nowMs) {
  const list = Array.isArray(rows) ? rows : [];
  const withRow = new Set(list.map((r) => r.muscle));
  const dated = [];
  const undated = [];
  for (const key of Object.keys(MUSCLE_DISPLAY_NAMES)) {
    if (withRow.has(key)) continue;
    const recency = trainingRecency(freshness?.[key], nowMs);
    // The recency read (primary-mover sets, 90 days) is a second source: a
    // muscle it dates INSIDE the window but which has no row (a set-type or
    // exercise-resolution difference, rare) is neither "N days ago" under a
    // "no session in 14 days" heading nor "none in 90 days"; it is left off
    // the line rather than named falsely (lane 2 review N2).
    if (recency.known && recency.daysAgo > LOOKBACK_DAYS) dated.push({ key, days: recency.daysAgo });
    else if (!recency.known) undated.push(key);
  }
  if (!dated.length && !undated.length) return null;
  if (!list.length && !dated.length) return null;
  dated.sort((a, b) => (a.days - b.days) || compareNames(a.key, b.key));
  undated.sort(compareNames);
  const parts = dated.map((d) => `${muscleDisplayName(d.key)} (${daysAgoText(d.days)})`);
  if (undated.length) parts.push(`${joinNames(undated)} (none in the last ${RECENCY_READ_DAYS} days)`);
  return `No workout in the last 14 days: ${parts.join(', ')}.`;
}

/**
 * One counted session's sets for one muscle, split into the sets where the
 * muscle was the main mover (credited as one) and the sets where it helped
 * (credited as half), read through the SAME allocator and set rules the
 * model uses (calculateWeeklyVolume over primary-only and helper-only copies
 * of each exercise), so the split can never disagree with the credit.
 */
function splitSession(workoutSets, exerciseById, muscle) {
  const mainMap = {};
  const helpMap = {};
  for (const s of workoutSets) {
    const id = s?.exerciseId ?? s?.exercise_id;
    if (id == null || mainMap[id] || !exerciseById[id]) continue;
    const roles = allocateExerciseVolume(exerciseById[id])
      .filter((a) => a.muscle === muscle)
      .map((a) => a.role);
    const asMain = roles.includes('primary');
    const asHelper = !asMain && roles.includes('secondary');
    mainMap[id] = { primaryMuscle: asMain ? muscle : '', secondaryMuscles: [] };
    helpMap[id] = { primaryMuscle: asHelper ? muscle : '', secondaryMuscles: [] };
  }
  return {
    main: calculateWeeklyVolume(workoutSets, mainMap)[muscle]?.workingSets ?? 0,
    helped: calculateWeeklyVolume(workoutSets, helpMap)[muscle]?.workingSets ?? 0,
  };
}

/**
 * { [muscle]: { [workoutId]: { main, helped } } } for every counted session
 * in the recovery map (D214, RC-9 and RC-10). A split is kept only when it
 * reproduces the model's own credit for that session (main + half of
 * helped); an exercise that no longer resolves, or a non-default credit,
 * leaves that session out and the breakdown reads the model's own figure.
 *
 * @param {object} map  muscleRecoveryModel's map
 * @param {Array} sets  completed workout sets (camelCase rows)
 * @param {Array} exercises  the exercise library rows
 */
export function buildMuscleSessionSplits(map, sets, exercises) {
  const out = {};
  const exerciseById = Object.fromEntries((Array.isArray(exercises) ? exercises : []).map((e) => [e.id, e]));
  const byWorkout = new Map();
  for (const s of Array.isArray(sets) ? sets : []) {
    const wid = s?.workoutId ?? s?.workout_id;
    if (!wid) continue;
    if (!byWorkout.has(wid)) byWorkout.set(wid, []);
    byWorkout.get(wid).push(s);
  }
  for (const [muscle, entry] of Object.entries(map ?? {})) {
    const sessions = Array.isArray(entry?.contributingSessions) ? entry.contributingSessions : [];
    for (const cs of sessions) {
      const workoutSets = byWorkout.get(cs?.workoutId);
      if (!workoutSets) continue;
      const split = splitSession(workoutSets, exerciseById, muscle);
      if (Math.abs(split.main + split.helped * 0.5 - cs.sets) > 1e-6) continue;
      if (!out[muscle]) out[muscle] = {};
      out[muscle][cs.workoutId] = split;
    }
  }
  return out;
}

/** The one line explaining the half credit (RC-10). One sentence at every site
 * that explains it (D214 addendum 9, V2). */
export const HALF_CREDIT_NOTE = 'A set counts once for the muscle it works most and half for each muscle that helps.';

/** Where the first estimate comes from and where to change it (RC-23). */
// "Adjust training" is the screen's own title (PlanUpdateScreen.js); nothing
// the person sees is called "Plan update" (lane 2 review S1).
// Addendum 9 (V1, D204): where the answer lives, said as a fact, not an order.
export const RECOVERY_ANSWER_NOTE = 'Your ‘How’s your recovery?’ answer sets the first estimate; the answer can be changed under Adjust training.';

/** One counted session's sets, in words: the split when it is known, else
 * the model's own credit, labelled as credit. */
function sessionSetsText(cs, split) {
  if (split && (split.main > 0 || split.helped > 0)) {
    const parts = [];
    if (split.main > 0) parts.push(`${plural(split.main, 'set')} as the main muscle worked`);
    if (split.helped > 0) parts.push(`${plural(split.helped, 'set')} as a helper`);
    return parts.join(', ');
  }
  const credit = Number.isFinite(cs?.sets) ? cs.sets : 0;
  return `${plural(credit, 'set')} counted (a helper set counts as half)`;
}

/**
 * The breakdown behind one row's estimate as plain label and value lines,
 * newest session first: the text form of the facts MuscleDetail draws (D223),
 * kept so its wording stays pinned in one place. D219:
 * with `extra` ({ role, week, nowMs }) the plan's intent, this week's sets and
 * their band, the muscle's own clock, the estimate with its range and the
 * spacing follow the muscle's name (muscleDetail.muscleDetailRows); without it
 * the lines are exactly what they were.
 */
export function muscleRecoveryDetailLines(entry, learnedSpeed = false, splits = null, extra = null) {
  const lines = [{ label: 'Muscle', value: musclePlainWord(entry.muscle) }];
  if (extra) {
    lines.push(...muscleDetailRows({
      muscle: entry.muscle, entry, role: extra.role, week: extra.week ?? null, nowMs: extra.nowMs,
    }));
  }
  const sessions = Array.isArray(entry.contributingSessions) ? [...entry.contributingSessions].reverse() : [];
  for (const cs of sessions) {
    const when = safeFormatDate(cs?.endMs, 'EEE d MMM', '') || 'Workout';
    lines.push({ label: when, value: sessionSetsText(cs, splits?.[cs?.workoutId]) });
  }
  lines.push({ label: 'Based on', value: muscleRecoveryBasisText(entry.basis, learnedSpeed) });
  return lines;
}

/** The first letter up: "stomach and sides" reads "Stomach and sides" as a subtitle. */
function capitalise(text) {
  return text ? `${text.charAt(0).toUpperCase()}${text.slice(1)}` : text;
}

/** One section of the open detail: the app's section label, then its rows. */
function DetailSection({ title, live, divided = true, children }) {
  return (
    <View style={[styles.section, divided ? [styles.sectionDivided, live.divider] : null]}>
      <SectionLabel heading>{title}</SectionLabel>
      {children}
    </View>
  );
}

/** One fact: a short label and its value, the app's label and value row. */
// F-432: LabelValueRow, so a value never overlaps its label at 200% text (it drops under the label).
function DetailRow({ label, value }) {
  return <LabelValueRow label={label} value={value} />;
}

/**
 * The open detail behind one muscle's estimate. D223 (founder 2026-10-11:
 * "This data for muscles recovery looks horrendous, redesign this areas make
 * it understandable, readable and slick.") and its correction the same day
 * ("FOLLOW THE STYLE IN THE APP!!!! Do not free flow other formats and
 * styles!!! No pills or anything else! There's a set style for a reason this
 * needs to be a complete app"): the app's own section labels and label and
 * value rows, each value a few plain words (muscleDetail.detailFacts), no
 * pill, no drawn chart, no colour of its own:
 *
 *   - the muscle's plain word, then "Recovery": the estimated ready time (the
 *     one instant the row and the "Next in your plan" card state, D224), when
 *     it was last trained, the range, and the usual time beside another
 *     muscle's;
 *   - "This week so far" (with `withWeek`): the plan's intent for a muscle it
 *     raised, the counted sets, what they are made of, where they sit and the
 *     range, the most in one session;
 *   - "Sessions counted": each session's date and sets, newest first, and the
 *     time between them;
 *   - "How this is worked out": the basis, the half credit sentence, where the
 *     recovery answer lives, and "Estimated, not measured."
 *
 * Shared by the rows below and the "Next in your plan" card, so the two read
 * the same. Describes, never instructs (D204); every text wraps at the largest
 * text size (nothing is clamped to one line).
 */
export function MuscleDetail({
  muscle, entry = null, role, week = null, nowMs, learnedSpeed = false, splits = null, withWeek = true,
}) {
  const t = useTheme();
  const live = buildLiveStyles(t);
  const gloss = MUSCLE_PLAIN_WORDS[muscle];
  const facts = detailFacts({ muscle, entry, role, week: withWeek ? week : null, nowMs });
  const sessions = Array.isArray(entry?.contributingSessions) ? [...entry.contributingSessions].reverse() : [];
  const between = spacingValue(entry);
  const basis = entry ? muscleRecoveryBasisText(entry.basis, learnedSpeed) : null;
  return (
    <View style={[styles.detail, live.detail]}>
      {gloss ? <Type role="sub" tone="muted">{capitalise(gloss)}</Type> : null}

      <DetailSection title="Recovery" live={live} divided={!!gloss}>
        {facts.recovery.map((row) => <DetailRow key={row.label} label={row.label} value={row.value} />)}
      </DetailSection>

      {withWeek ? (
        <DetailSection title="This week so far" live={live}>
          {facts.week.map((row) => <DetailRow key={row.label} label={row.label} value={row.value} />)}
        </DetailSection>
      ) : null}

      {sessions.length ? (
        <DetailSection title="Workouts counted" live={live}>
          {sessions.map((cs, i) => (
            <DetailRow
              key={`${cs?.workoutId ?? 'session'}-${i}`}
              label={safeFormatDate(cs?.endMs, 'EEE d MMM', '') || 'Workout'}
              value={sessionSetsText(cs, splits?.[cs?.workoutId])}
            />
          ))}
          {between ? <DetailRow label="Time between them" value={between} /> : null}
        </DetailSection>
      ) : null}

      <DetailSection title="How this is worked out" live={live}>
        {basis ? <DetailRow label="Based on" value={basis} /> : null}
        <Type role="detail" tone="muted">{HALF_CREDIT_NOTE}</Type>
        <Type role="detail" tone="muted">{RECOVERY_ANSWER_NOTE}</Type>
        <Type role="detail" tone="muted">Estimated, not measured.</Type>
      </DetailSection>
    </View>
  );
}

/** "Trained 1 day ago" as "1 day ago": the row's right-hand fact (the group heading says these are muscles trained). */
function recencyShort(entry, nowMs, lastTrainedAt) {
  const label = trainingRecency(lastTrainedAt ?? entry.lastSessionEndMs, nowMs).label;
  return capitalise(String(label).replace(/^Trained\s+/i, ''));
}

function MuscleRecoveryRow({
  entry, nowMs, lastTrainedAt, expanded, onToggle, t, live, learnedSpeed, splits, registerRow, extra, first = false,
}) {
  // Round 5 (M-016): at large text the ready-by clause and the trained-ago fact take a line each, so "Ready by tomorrow"
  // is not squeezed to three narrow lines beside "1 day ago".
  const stackMeta = useStackAtLargeText();
  const { fontScale: fontScaleNow } = useWindowDimensions();
  const name = muscleDisplayName(entry.muscle);
  const percent = Number.isFinite(entry.recoveredPercent)
    ? Math.max(0, Math.min(100, Math.round(entry.recoveredPercent)))
    : 0;
  // The card's sub-line ("Estimated from your sessions · last 14 days") and
  // the spoken label both say estimated; these two are that same estimated
  // percent, with its status word beside it.
  const estimatedPercentText = `${percent}% recovered`; // estimated recovery
  const estimatedFillWidth = `${percent}%`; // estimated recovery, the bar's fill
  const fill = muscleRecoveryBarFill(percent, t.colors, t.resolvedTheme === 'light');
  // D219: a muscle the plan raised carries its intent on the row (the reason, with this week's
  // sets), so the screen shows the intent beside the recovery and never reads a focus as a fault.
  const intent = extra && (extra.role === 'focus' || extra.role === 'raised')
    ? intentFor({ muscle: entry.muscle, role: extra.role, week: extra.week ?? null })
    : null;
  // The breakdown is a SIBLING of the touchable, never its child: a
  // touchable with its own accessibilityLabel is one opaque node to
  // VoiceOver and TalkBack, so anything nested inside it is unreachable
  // (the same mechanism BodyDiagramHeatmap's AX-04 note records, and the
  // reason CollapsibleSection renders its body beside its toggle).
  return (
    <View
      style={[styles.row, first ? null : [styles.rowRuled, live.rule]]}
      collapsable={false}
      ref={(node) => { if (registerRow) registerRow(entry.muscle, node); }}
    >
      <Press
        style={styles.rowBody}
        onPress={onToggle}
        accessibilityState={{ expanded }}
        // The intent line sits inside this control, so it is spoken with the row's label.
        label={intent
          ? `${muscleRecoveryRowA11yLabel(entry, nowMs, lastTrainedAt)}. ${intent}`
          : muscleRecoveryRowA11yLabel(entry, nowMs, lastTrainedAt)}
        accessibilityHint={expanded ? 'Hides the workouts behind this estimate' : 'Shows the workouts behind this estimate'}
      >
        {/* F-432: the name and its percent are a LabelValueRow, so at 200% the percent drops under
            the name instead of overlapping it. */}
        {/* The row's own label says the name and percent, so they are not a second stop. */}
        <View style={styles.rowTop} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <View style={styles.rowTopText}>
            <LabelValueRow label={name} value={estimatedPercentText} stackAtLarge />
          </View>
          <Icon name={expanded ? 'chevron-up' : 'chevron-down'} role="inline" color={t.colors.textMuted} />
        </View>
        <View style={[styles.track, live.track, stackMeta && { height: Math.round(spacing.xs2 * Math.min(Math.max(Number(fontScaleNow) || 1, 1), 2)) }]}>
          <View
            style={[
              styles.fill,
              { width: estimatedFillWidth, backgroundColor: fill },
              // The faintest stops keep a solid hairline of the token, the
              // same step the figure's legend names ("a faint fill held by
              // a solid outline"), so a pale bar still reads on its track.
              // Light (audit T-004): the half-strength stop is held by the outline too, so no bar fades into the grey track.
              (t.resolvedTheme === 'light' ? percent >= 50 : percent >= 75) ? { borderWidth: 1, borderColor: t.colors.recovery } : null,
            ]}
          />
        </View>
        {/* Design round 4 (2026-12-20, X-013): the ready-by clause on the left and the trained-ago fact on the right
            ("1 day ago"), each on one line, so neither wraps at 360. */}
        {stackMeta ? (
          // Round 7 (LQ6-008): at large text the two facts are one wrapped line, not "Ready by tomorrow / morning / 1 day ago".
          <Type role="detail" tone="muted">{`${capitalise(muscleReadyClause(entry, nowMs))} \u00b7 ${recencyShort(entry, nowMs, lastTrainedAt)}`}</Type>
        ) : (
          <View style={styles.metaRow}>
            <Type role="detail" tone="muted" style={styles.metaReady}>{capitalise(muscleReadyClause(entry, nowMs))}</Type>
            <Type role="detail" tone="muted" style={styles.metaAgo}>{recencyShort(entry, nowMs, lastTrainedAt)}</Type>
          </View>
        )}
        {intent ? <Type role="detail" tone="muted">{intent}</Type> : null}
      </Press>
      {expanded ? (
        <MuscleDetail
          muscle={entry.muscle}
          entry={entry}
          role={extra?.role}
          week={extra?.week ?? null}
          nowMs={nowMs}
          learnedSpeed={learnedSpeed}
          splits={splits}
          withWeek={!!extra}
        />
      ) : null}
    </View>
  );
}

// F-432: a sentence-case title (no uppercase overline). Design round 3 (2026-12-20, X-013): the count is printed
// in the heading, the one place it is stated (the summary sentence that used to repeat it is gone).
function GroupHeader({ label, count }) {
  return (
    <View
      accessible
      accessibilityRole="header"
      accessibilityLabel={`${label}, ${count} muscle${count === 1 ? '' : 's'}`}
    >
      {/* Design pass round 2 (2026-12-19): the screen's one heading face (the section title
          "Recovery by muscle", "Your ratings" and "How you recover" use), not a smaller label. */}
      {/* Design round 3 (2026-12-20, X-013): the count is printed here, once; the summary sentence it used to repeat is gone. */}
      <SectionLabel variant="title">{`${label} · ${count}`}</SectionLabel>
    </View>
  );
}

export default function MuscleRecoveryList({
  rows, nowMs, freshness = null, selectedMuscle = null, onSelect, learnedSpeed = false,
  sessionSplits = null, registerRow = null, registerNames = null, roles = null, weekFigures = null, footnote = null,
}) {
  const t = useTheme();
  const live = buildLiveStyles(t);
  // The recovered group is one line of names until the person asks for the
  // rows; a recovered muscle chosen on the figure opens it by itself.
  // Design round 4 (2026-12-20, X-013): every group is one line of names until the person asks for all the muscles; a
  // muscle chosen on the figure opens them by itself.
  const [showRecovered, setShowRecovered] = useState(false);
  const list = Array.isArray(rows) ? rows : [];
  const groups = groupMuscleRecoveryRows(list);
  const namesLine = noSessionNamesLine(list, freshness, nowMs);
  if (!groups.length && !namesLine) return null;

  const renderRow = (entry, i) => (
    <MuscleRecoveryRow
      key={entry.muscle}
      first={i === 0}
      entry={entry}
      nowMs={nowMs}
      lastTrainedAt={freshness?.[entry.muscle]}
      expanded={selectedMuscle === entry.muscle}
      onToggle={() => onSelect?.(selectedMuscle === entry.muscle ? null : entry.muscle)}
      t={t}
      live={live}
      learnedSpeed={learnedSpeed}
      splits={sessionSplits?.[entry.muscle]}
      registerRow={registerRow}
      extra={roles != null || weekFigures != null
        ? { role: roleFor(roles, entry.muscle), week: weekFigures?.[entry.muscle] ?? null, nowMs }
        : null}
    />
  );

  // Design pass round 2 (2026-12-19): each group is a section, its heading over ONE panel (Card)
  // whose rows are parted by the panel's hairline; the rows and the no-session line floated bare on
  // the page before.
  return (
    <View style={styles.list}>
      {groups.map((group) => {
        if (group.status !== 'recovered') {
          return (
            <View key={group.status} style={styles.group}>
              <GroupHeader label={group.label} count={group.rows.length} />
              <Card style={styles.panel}>{group.rows.map(renderRow)}</Card>
            </View>
          );
        }
        const selectedHere = group.rows.some((r) => r.muscle === selectedMuscle);
        const open = showRecovered || selectedHere;
        return (
          <View key={group.status} style={styles.group}>
            <GroupHeader label={group.label} count={group.rows.length} />
            <Card style={styles.panel}>
              {open ? group.rows.map(renderRow) : (
                <Type role="sub" tone="muted" style={styles.names}>
                  {group.rows.map((r) => muscleDisplayName(r.muscle)).join(', ')}
                </Type>
              )}
              {/* Design round 4 (2026-12-20, X-013): the disclosure is the panel's last row, a NavRow ("Show all muscles"), not a bare bold row. */}
              <NavRow
                inPanel
                label={open ? 'Hide muscles' : 'Show all muscles'}
                onPress={() => {
                  if (open && selectedHere) onSelect?.(null);
                  setShowRecovered(!open);
                }}
                expanded={open}
                accessibilityLabel={open ? 'Hide details for the recovered muscles' : 'Show details for the recovered muscles'}
              />
            </Card>
          </View>
        );
      })}
      {/* Design round 5 (V5-015, 2026-12-20): the no-session line and the estimate note are ONE quiet footnote panel, the
          note's info glyph inline at its end, instead of two loose blocks under the list. */}
      {namesLine || footnote ? (
        <Card style={styles.footnotePanel}>
          {namesLine ? (
            <View collapsable={false} ref={(node) => { if (registerNames) registerNames(node); }}>
              <Type role="sub" tone="muted">{namesLine}</Type>
            </View>
          ) : null}
          {footnote}
        </Card>
      ) : null}
    </View>
  );
}

// The frozen block holds layout and spacing only; every colour and type role comes from Type,
// LabelValueRow and the live theme (buildLiveStyles below).
const S = redesignTokens.space;

const styles = StyleSheet.create({
  footnotePanel: { gap: S.md },
  list: { gap: S.sectionGap },
  group: { gap: S.headingGap },
  // The panel's own vertical inset is a step less, so a row's padding makes up the 16 above its text.
  panel: { paddingVertical: S.sm },
  names: { paddingVertical: S.sm },
  row: { paddingVertical: S.sm },
  rowRuled: { borderTopWidth: StyleSheet.hairlineWidth },
  rowBody: { gap: S.xs },
  metaRow: { flexDirection: 'row', alignItems: 'baseline', columnGap: S.sm },
  metaAgo: { marginLeft: 'auto', flexShrink: 0 },
  metaReady: { flexShrink: 1 },
  rowTop: { flexDirection: 'row', alignItems: 'center', gap: S.sm },
  rowTopText: { flex: 1, minWidth: 0 },
  track: { height: spacing.xs2, borderRadius: radius.xs, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: radius.xs },
  detail: {
    marginTop: S.xs, padding: S.md, borderRadius: radius.sm,
  },
  section: { gap: S.xs, paddingVertical: S.md },
  sectionDivided: { borderTopWidth: StyleSheet.hairlineWidth },
  detailsLink: { minHeight: TARGET, justifyContent: 'center', alignSelf: 'flex-start' },
});

function buildLiveStyles(t) {
  return {
    // Light: a thicker bar (8 dp, not 6) on the grey track, so the fill reads as a bar and not a thread.
    // Round 3 (Y-003): in light the track is the 1.6:1 meter grey (it was 1.2:1 on the panel); dark keeps surface2.
    track: { backgroundColor: redesignTokens.color.meterTrack ?? t.colors.surface2, ...(t.resolvedTheme === 'light' ? { height: spacing.sm } : null) },
    detail: { backgroundColor: t.colors.surface2 },
    divider: { borderTopColor: t.colors.borderSubtle },
    rule: { borderTopColor: redesignTokens.color.lineInPanel },
  };
}
