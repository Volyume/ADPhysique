/**
 * The view model behind the full-screen exercise detail (LOC-960 piece 2, plan
 * revision 3 D3, D4, D9, D10). Pure: no I/O, no React, no store.
 *
 * Three small jobs the screen should not do inline:
 *  - the progress chart: which metrics the exercise offers, the date range, and
 *    which logged session each plotted point is (so a tap on a point can open
 *    that session). The series themselves come from the ONE chart engine's
 *    series builder, `buildExerciseMetricSeries` (liftProgress.js), never a
 *    second calculation; this module only aligns its points to sessions;
 *  - the rep-count rows of the Records tab: the rows inside the prescribed rep
 *    range first, the rest behind "All reps";
 *  - the focus an entry point asks for: which session History opens at, and
 *    which of its sets is captioned and why (a LAST value, the best-set strip).
 *
 * A tap on a LAST value opens the session; it never writes a value into a set.
 * The only thing that does is the explicit "Use" control, which the screen wires
 * to the logger through workoutDetailBridge.
 */
import { buildExerciseMetricSeries } from './liftProgress';
import { detectPR, isTrendEligibleRow } from './algorithms';
import { e1rmTakeaway } from './chartWindows';
import { isPounds, kgToUnit, unitWord } from './gymLoad';
import { formatDate, formatRange } from './displayFormat';

const DAY_MS = 24 * 60 * 60 * 1000;
const DEFAULT_RANGE_KEY = '3m';

/** Date ranges for the chart (D3). `ms: null` is everything on record. */
export const CHART_RANGES = Object.freeze([
  // Merge of the two exercise detail screens: the old Progress-side trend offered one month, so it is kept.
  { key: '1m', label: 'Last month', ms: 30 * DAY_MS },
  { key: '3m', label: 'Last 3 months', ms: 90 * DAY_MS },
  { key: '6m', label: 'Last 6 months', ms: 180 * DAY_MS },
  { key: '1y', label: 'Last year', ms: 365 * DAY_MS },
  { key: 'all', label: 'All time', ms: null },
]);

/** Sessions needed before the progress chart (and its metric choice) appears. */
export const MIN_SESSIONS_FOR_CHART = 3;

const METRIC_LABELS = Object.freeze({
  // One name for the estimate across the app: "Est. max" (the logger's). A weight moved is "Total lifted", never
  // "Volume" (the app's Volume is weekly hard sets).
  e1rm: 'Est. max',
  heaviest: 'Heaviest',
  volume: 'Total lifted',
  reps: 'Reps',
});

function num(v) {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

function isLoggableRow(row) {
  if (!row) return false;
  const setType = row.setType ?? row.set_type ?? 'straight';
  if (setType === 'warmup') return false;
  if (row.deletedAt != null || row.deleted_at != null) return false;
  const failed = row.failed ?? row.isFailed ?? row.is_failed;
  if (failed === true || Number(failed) === 1) return false;
  return true;
}

/**
 * The sessions the chart plots, in the order `buildExerciseMetricSeries` emits
 * them (oldest first), with the key each point belongs to. A session is one
 * workout id (or the set's own time when it has none), exactly as the series
 * builder groups them.
 * @returns {Array<{ key: string, at: number }>}
 */
export function chartSessions(sets) {
  const sessions = new Map();
  for (const s of sets || []) {
    if (!isLoggableRow(s)) continue;
    const weight = num(s.weight);
    const reps = num(s.actualReps ?? s.actual_reps);
    if (weight <= 0 || reps <= 0) continue;
    const at = num(s.createdAt ?? s.created_at);
    const key = String(s.workoutId ?? s.workout_id ?? `t:${at}`);
    const cur = sessions.get(key);
    sessions.set(key, { key, at: Math.max(cur?.at ?? 0, at) });
  }
  return Array.from(sessions.values()).sort((a, b) => a.at - b.at);
}

/** "9 Dec" for the chart's x labels. */
function shortDate(ms) {
  const d = new Date(ms);
  return Number.isNaN(d.getTime()) ? '' : formatDate(d, 'short');
}

/**
 * What the progress chart shows for one exercise.
 *
 * @param {object} args
 * @param {Array<object>} args.sets      every logged set of the exercise (raw rows)
 * @param {string} [args.exerciseId]     the series key (any stable string)
 * @param {string} [args.loadSemantics]  'assisted' has no estimated max or heaviest
 * @param {string} [args.exerciseType]   'duration' | 'distance' are not charted
 * @param {string} [args.metric]         wanted metric; falls back to the first on offer
 * @param {string} [args.rangeKey]       a CHART_RANGES key (default '3m')
 * @param {number} [args.now]
 * @param {'kg'|'lbs'} [args.units]       the lifter's GYM unit (gymLoad.gymUnitFor); stored kilograms are converted at display
 * @returns {{
 *   sessionCount: number, enough: boolean, metrics: Array<{ key: string, label: string }>,
 *   metric: string|null, rangeKey: string, points: Array<{ value: number, label: string, sessionKey: string, at: number }>,
 *   latestIndex: number, unit: 'kg'|'lb'|'reps' }}
 */
export function buildChartModel({
  sets, exerciseId = 'x', loadSemantics = 'total', exerciseType = 'weight_reps', metric = null, rangeKey = '3m', now = Date.now(),
  units = 'kg',
} = {}) {
  const empty = {
    sessionCount: 0, enough: false, metrics: [], metric: null, rangeKey, points: [], latestIndex: -1, unit: 'kg',
  };
  if (exerciseType === 'duration' || exerciseType === 'distance') return empty;
  const rows = (sets || []).filter(isLoggableRow).map((s) => ({ ...s, exerciseId }));
  const sessions = chartSessions(rows);
  if (sessions.length === 0) return empty;
  const series = buildExerciseMetricSeries(rows, null, { [exerciseId]: loadSemantics }).get(exerciseId);
  if (!series) return empty;
  // The series builder and `chartSessions` apply the same rule; if they ever
  // disagree in length the points cannot be named, so no chart rather than a
  // wrong session behind a tap.
  const assisted = loadSemantics === 'assisted';
  const offered = assisted ? ['reps'] : ['e1rm', 'heaviest', 'volume'];
  const metrics = offered
    .filter((key) => Array.isArray(series[key]) && series[key].length === sessions.length && series[key].length > 0)
    .map((key) => ({ key, label: METRIC_LABELS[key] }));
  const sessionCount = sessions.length;
  const enough = sessionCount >= MIN_SESSIONS_FOR_CHART && metrics.length > 0;
  const chosen = metrics.find((m) => m.key === metric)?.key ?? metrics[0]?.key ?? null;
  const range = CHART_RANGES.find((r) => r.key === rangeKey) ?? CHART_RANGES.find((r) => r.key === DEFAULT_RANGE_KEY);
  if (!enough || !chosen) return { ...empty, sessionCount, metrics, metric: chosen, rangeKey: range.key };
  // N-07: load figures (estimated max, heaviest, volume) are stored in kilograms and shown in the lifter's gym unit,
  // to one decimal in pounds like the set rows beside the chart; reps are unitless.
  const asGymUnit = (kg) => (isPounds(units) ? Math.round(kgToUnit(kg, 'lbs') * 10) / 10 : kg);
  const cutoff = range.ms == null ? 0 : now - range.ms;
  const points = [];
  sessions.forEach((session, i) => {
    if (session.at < cutoff) return;
    points.push({ value: chosen === 'reps' ? series[chosen][i] : asGymUnit(series[chosen][i]), kgValue: series[chosen][i], label: shortDate(session.at), sessionKey: session.key, at: session.at });
  });
  return {
    sessionCount,
    enough,
    metrics,
    metric: chosen,
    rangeKey: range.key,
    points,
    latestIndex: points.length - 1,
    unit: chosen === 'reps' ? 'reps' : unitWord(units),
  };
}

/**
 * The y scale for the chart: the data's own range padded by a fifth of the top
 * value (at least 1), so a small change does not draw as a cliff (the approved
 * pictures, deviation 13). Never below zero.
 * @param {number[]} values
 * @returns {{ min: number, max: number }}
 */
export function paddedScale(values) {
  const list = (values || []).filter((v) => Number.isFinite(v));
  if (list.length === 0) return { min: 0, max: 1 };
  const lo = Math.min(...list);
  const hi = Math.max(...list);
  const pad = Math.max(1, hi * 0.2, (hi - lo) * 0.25);
  return { min: Math.max(0, Math.floor(lo - pad)), max: Math.ceil(hi + pad) };
}

/**
 * Chart x labels: the first, middle and last point carry a date, the rest none.
 */
export function withEdgeLabels(points) {
  const last = points.length - 1;
  const mid = Math.floor(last / 2);
  return points.map((p, i) => ({ value: p.value, label: (i === 0 || i === last || i === mid) ? p.label : '' }));
}

/**
 * The rep-count rows of the Records tab (D10).
 *
 * EVERY rep count the person has achieved is listed, including one a heavier
 * set at more reps matched or beat (`dominated`): the owner's rule is that a
 * record at 6, 7, 9, 11 or any other achieved count is equally valid, so none
 * is hidden (LOC-1100, R31 and R32). When the exercise has a prescribed rep
 * range the rows inside it come first and the rest sit behind "All reps";
 * with no range every row is shown and there is nothing to expand.
 *
 * @param {Array<{ reps: number, dominated: boolean }>} records `repRecords` output
 * @param {{ min: number, max: number }|null} band the prescribed rep range
 * @param {boolean} showAll
 * @returns {{ rows: Array<object>, hasMore: boolean, inRangeCount: number, rangeLabel: string|null }}
 */
export function repRecordRows(records, band, showAll) {
  const listed = Array.isArray(records) ? records : [];
  const hasBand = !!band && Number.isFinite(band.min) && Number.isFinite(band.max) && band.max >= band.min;
  if (!hasBand) return { rows: listed, hasMore: false, inRangeCount: listed.length, rangeLabel: null };
  const inRange = listed.filter((r) => r.reps >= band.min && r.reps <= band.max);
  const rangeLabel = band.min === band.max ? `${band.min}` : formatRange(band.min, band.max);
  return {
    rows: showAll ? listed : inRange,
    hasMore: listed.length > inRange.length,
    inRangeCount: inRange.length,
    rangeLabel,
  };
}

/**
 * Which session History opens at, and which set it captions, for an entry
 * point. Every entry point names a session by its key (the workout id, or
 * 'latest' for the newest). A LAST value names the working set it sits on, so
 * the matching set of that session is outlined with a caption that says why.
 *
 * @param {Array<object>} history `buildExerciseHistory().history` (newest first)
 * @param {{ session?: string, workingIndex?: number|null, warmupIndex?: number|null, carried?: boolean, source?: string, match?: { weight: number, reps: number } }|null} focus
 * @returns {null | { session: object, sessionIndex: number, setIndex: number|null, caption: string|null }}
 */
export function resolveFocus(history, focus) {
  if (!Array.isArray(history) || history.length === 0 || !focus) return null;
  const wanted = focus.session ?? 'latest';
  const sessionIndex = wanted === 'latest' ? 0 : history.findIndex((h) => h.sessionKey === wanted || h.workoutId === wanted);
  if (sessionIndex < 0) return null;
  const session = history[sessionIndex];
  const working = session.sets.map((s, i) => ({ s, i })).filter(({ s }) => !s.failed);
  let setIndex = null;
  let caption = null;
  if (focus.source === 'best') {
    const best = session.sets.findIndex((s) => s.isBest);
    if (best >= 0) { setIndex = best; caption = 'Best set of this session'; }
  } else if (focus.match && Number.isFinite(Number(focus.match.weight)) && Number.isFinite(Number(focus.match.reps))) {
    // A rep record opens the workout that set it, with that set outlined.
    const hit = session.sets.findIndex((s) => !s.failed && Number(s.weight) === Number(focus.match.weight) && Number(s.reps) === Number(focus.match.reps));
    if (hit >= 0) { setIndex = hit; caption = `Your ${focus.match.reps}-rep record`; }
  } else if (Number.isInteger(focus.workingIndex) && focus.workingIndex >= 0 && working.length > 0) {
    // A LAST cell names the set of that session it shows (a cell carried past the last set names that last set),
    // so the outline and the caption always agree with the value that was tapped.
    const hit = working[Math.min(focus.workingIndex, working.length - 1)];
    setIndex = hit.i;
    const n = Math.min(focus.workingIndex, working.length - 1) + 1;
    caption = focus.carried ? `Set ${n} of that session, the last you did` : `Matches set ${n} in your workout`;
  } else if (Number.isInteger(focus.warmupIndex) && focus.warmupIndex >= 0) {
    // History lists working sets only; a warm-up cell still opens the session it was done in, and says so.
    caption = `Warm-up ${focus.warmupIndex + 1} of this session`;
  }
  return { session, sessionIndex, setIndex, caption };
}

/** 'weight_reps' | 'reps_only' | 'duration' | 'distance', as the logger's set table reads an exercise. */
export function exerciseKindOf(exercise) {
  const type = exercise?.exerciseType ?? exercise?.exercise_type ?? 'weight_reps';
  return ['reps_only', 'duration', 'distance'].includes(type) ? type : 'weight_reps';
}

/** The seconds left on a rest timer from its end timestamp: 0 when none or already over. */
export function restSecondsLeft(active, endsAt, now = Date.now()) {
  if (!active || !Number.isFinite(endsAt)) return 0;
  return Math.max(0, Math.ceil((endsAt - now) / 1000));
}

/**
 * What the Records tab highlights for a record the logger just earned (the record line's tap, LOC-960 D4):
 * the card that holds that figure and, where the record is a set at a rep count, the rep row for it. A record
 * type with no card here (a first lift is not a record) highlights nothing, so the tab never points at a figure
 * it does not draw. `record` is detectPR's own record ({ type, weight, reps }).
 * @param {{type?: string, weight?: number|null, reps?: number|null}|null|undefined} record
 * @returns {{cardKey: string|null, reps: number|null, weight: number|null}}
 */
export function recordHighlight(record) {
  const none = { cardKey: null, reps: null, weight: null };
  if (!record || typeof record.type !== 'string') return none;
  const cardKey = {
    heaviest_weight: 'heaviest',
    '1rm_estimate': 'bestEstimatedMax',
    most_reps_at_weight: 'mostRepsAtWeight',
    least_assistance: 'leastAssistance',
    // LOC-1167: a tie at the heaviest weight with more reps (the Heaviest lift card), and the best weight at this
    // rep count (the rep row, which has no card: 'repRow' is the pseudo-key RecordsBody reads for it).
    heaviest_lift: 'heaviest',
    best_weight_at_reps: 'repRow',
  }[record.type] || null;
  if (!cardKey) return none;
  const reps = record.reps != null && Number.isFinite(Number(record.reps)) && Number(record.reps) > 0 ? Number(record.reps) : null;
  const weight = record.weight != null && Number.isFinite(Number(record.weight)) ? Number(record.weight) : null;
  return { cardKey, reps, weight };
}

/**
 * Every record a set broke, as the highlights Records draws: one entry per record ({ cardKey, reps, weight }), none
 * for a type with no card. `focus` is the record the screen handed on: its `records` list when the set broke several
 * (LOC-1167), else the record itself. Each highlight is for its own record, so a set that broke the heaviest lift,
 * the best at that weight and the estimated max marks all three cards.
 * @param {object|null|undefined} focus
 * @returns {Array<{type: string, cardKey: string, reps: number|null, weight: number|null}>}
 */
export function recordHighlights(focus) {
  if (!focus) return [];
  const list = Array.isArray(focus.records) && focus.records.length > 0 ? focus.records : [focus];
  const out = [];
  for (const r of list) {
    const h = recordHighlight(r);
    if (h.cardKey && !out.some((o) => o.cardKey === h.cardKey)) out.push({ type: r.type, ...h });
  }
  return out;
}

/**
 * Which sessions earned a personal best, for the trend chart's markers (moved here unchanged from the old Exercise
 * detail screen when the two screens became one). Replays the app's own `detectPR` oldest to newest over the working
 * sets, against every set logged strictly before; the very first lift is the honest "first lift", not a record
 * (the same gate as the logger). Distance and duration exercises never mark. A session's key is its latest set time
 * (the `at` a chart point carries).
 * @param {Array<object>} sets every logged set of the exercise
 * @param {object} exercise
 * @returns {Set<number>}
 */
export function derivePRSessionDates(sets, exercise) {
  const dates = new Set();
  const exerciseId = exercise?.id;
  if (exerciseId == null) return dates;
  const exerciseType = exercise?.exerciseType ?? exercise?.exercise_type ?? 'weight_reps';
  if (exerciseType === 'distance' || exerciseType === 'duration') return dates;
  const working = (sets || []).filter((s) => (
    s && isTrendEligibleRow(s)
    && (s.exerciseId ?? s.exercise_id) === exerciseId
    && (Number(s.weight) || 0) > 0
    && (Number(s.actualReps ?? s.actual_reps) || 0) > 0
  ));
  working.sort((a, b) => (Number(a.createdAt ?? a.created_at) || 0) - (Number(b.createdAt ?? b.created_at) || 0));
  const bySession = new Map();
  for (const s of working) {
    const at = Number(s.createdAt ?? s.created_at) || 0;
    const key = s.workoutId ?? s.workout_id ?? `t:${at}`;
    if (!bySession.has(key)) bySession.set(key, { at: 0, sets: [] });
    const sess = bySession.get(key);
    sess.at = Math.max(sess.at, at);
    sess.sets.push(s);
  }
  const history = [];
  for (const sess of [...bySession.values()].sort((a, b) => a.at - b.at)) {
    let hit = false;
    for (const s of sess.sets) {
      const prs = detectPR(s, history, exercise, 'kg');
      if (prs.length > 0 && history.length > 0) hit = true;
      history.push(s);
    }
    if (hit) dates.add(sess.at);
  }
  return dates;
}

const TAKEAWAY_WINDOW = { '1m': '1M', '3m': '3M', '6m': '6M', '1y': 'Y' };

/**
 * The one-line read under the chart ("Over 3 months: best 82.5 kg, up 5 kg."), moved here from the old Exercise
 * detail screen. Only for the two load lenses of a lift with an estimated max or heaviest (an assistance machine's
 * "best" would be its most help, and a total or a rep count reads oddly as a best), and only from two points on.
 * @param {ReturnType<typeof buildChartModel>} chart
 * @param {{ units?: string, loadSemantics?: string }} [opts]
 */
export function chartTakeawayLine(chart, { units = 'kg', loadSemantics = 'total' } = {}) {
  if (!chart?.enough || !Array.isArray(chart.points) || chart.points.length < 2) return '';
  if (loadSemantics === 'assisted' || (chart.metric !== 'e1rm' && chart.metric !== 'heaviest')) return '';
  return e1rmTakeaway({
    windowKey: TAKEAWAY_WINDOW[chart.rangeKey] ?? '3M',
    coversAll: chart.rangeKey === 'all' || chart.points.length === chart.sessionCount,
    points: chart.points,
    dateOf: (p) => p.at,
    values: chart.points.map((p) => p.kgValue),
    unit: units,
  });
}
