/**
 * importHandover.js -- "What your history says", on the last screen of a Hevy or Strong import.
 *
 * Three short groups read from the history now on the phone, each through the function its own
 * surface already uses: the strength level (the Lifts screen), a lift's change in estimated max
 * (the Lifts screen) and the stall detector (Today). A group with nothing true has no lines; with no
 * groups there is nothing to show. Pure, apart from loadImportHandover, which reads the database.
 */
import { buildExerciseMetricSeries, buildLiftProgressRows, seriesDeltaPct } from './liftProgress';
import { selectPlateauForBanner } from './plateauSurfacing';
import { LEVEL_LABELS, STRENGTH_TIERS, getStrengthLevel, matchStandardKey } from './strengthStandards';
import { LAYOFF_DAYS } from './livePrescription';
import { kg } from './format';
import { plural } from './displayFormat';

const DAY_MS = 24 * 60 * 60 * 1000;
export const MAX_LINES = 3;
export const RECENT_WEEKS = 8; // the window Today reads its stalls from
const MIN_SESSIONS = 3; // two workouts are a comparison, not a direction
const STRONG_FROM = STRENGTH_TIERS.indexOf(LEVEL_LABELS[2]); // Intermediate and up is a strength; below it is not

const atOf = (s) => Number(s.createdAt ?? s.created_at) || 0;

function strongLines(rows, lookup, bodyWeightKg, sex, units) {
  const byStandard = new Map(); // two variants of one lift are one line, the better one, as on the Lifts screen
  for (const row of rows) {
    const exercise = lookup.get(row.exerciseId);
    const level = getStrengthLevel(exercise, row.bestE1rm, bodyWeightKg, sex);
    const tier = level ? STRENGTH_TIERS.indexOf(level.label) : -1;
    if (tier < STRONG_FROM) continue;
    const key = matchStandardKey(exercise);
    if (!(byStandard.get(key)?.ratio >= level.ratio)) byStandard.set(key, { row, tier, label: level.label, ratio: level.ratio });
  }
  return [...byStandard.values()]
    .sort((a, b) => b.tier - a.tier || b.row.bestE1rm - a.row.bestE1rm)
    .map(({ row, label }) => ({ key: row.exerciseId, title: row.name, sub: `${label}. Best estimated max ${kg(row.bestE1rm, { units, maxDp: 1 })}.` }));
}

function stalledLines(recentSets, lookup, now) {
  const lines = [];
  // The detector names one lift at a time; ask again without it until it names none.
  for (let left = recentSets; ;) {
    const picked = selectPlateauForBanner(left, { now, loadSemanticsById: lookup.loadSemanticsById });
    if (!picked) return lines;
    left = left.filter((s) => s.exerciseId !== picked.exerciseId);
    const name = lookup.get(picked.exerciseId)?.name;
    if (!name) continue;
    lines.push({
      key: picked.exerciseId,
      title: name,
      sub: `No gain for ${picked.weeks} ${plural(picked.weeks, 'week')}, across ${picked.sessions} workouts.`,
    });
  }
}

function movingLines(recentSets, lookup, stalled) {
  const stuck = new Set(stalled.map((l) => l.key));
  const moving = [];
  for (const [id, series] of buildExerciseMetricSeries(recentSets, lookup.exerciseTypeById, lookup.loadSemanticsById)) {
    const points = series.e1rm.filter((v) => v > 0); // a workout with no countable set is a gap, not a zero
    const change = seriesDeltaPct(points);
    const name = lookup.get(id)?.name;
    if (!name || stuck.has(id) || points.length < MIN_SESSIONS || !(change > 0)) continue;
    moving.push({ change, key: id, title: name, sub: `Estimated max up ${change}% across ${points.length} workouts in the last ${RECENT_WEEKS} weeks.` });
  }
  return moving.sort((a, b) => b.change - a.change).map(({ change: _change, ...line }) => line);
}

// What the logger does with these lifts: its return rule eases any lift left for more than LAYOFF_DAYS.
function planLine(rows, now) {
  const rested = (row) => Math.floor((now - row.lastTrainedAt) / DAY_MS) > LAYOFF_DAYS;
  const older = rows.filter(rested).length;
  if (older === rows.length) return 'Your workouts will start these lifts lighter than you last did them, as you have had more than two weeks away from them.';
  const recent = 'Lifts you trained in the last two weeks start at about your last weights';
  return older > 0 ? `${recent}. Older ones start a little lighter.` : `${recent}.`;
}

/**
 * @param {{
 *   sets: Array<object>,          every completed set, camelCase
 *   recentSets?: Array<object>,   the sets the trend and stall reads may learn from (default: all)
 *   lookup: object,               database.getExerciseLookup()
 *   bodyWeightKg?: number|null, sex?: string|null, units?: string, now?: number,
 * }} input
 * @returns {{ strong: Array<object>, moving: Array<object>, stalled: Array<object>, plan: string }|null}
 */
export function buildImportHandover({ sets, recentSets = sets, lookup, bodyWeightKg = null, sex = null, units = 'kg', now = Date.now() }) {
  const rows = buildLiftProgressRows(sets, lookup);
  if (!rows.length) return null;
  const since = now - RECENT_WEEKS * 7 * DAY_MS;
  // A retired id and the exercise it became are one lift.
  const recent = recentSets
    .filter((s) => atOf(s) >= since && atOf(s) <= now)
    .map((s) => ({ ...s, exerciseId: lookup.resolve(s)?.id ?? s.exerciseId }));
  const stalled = stalledLines(recent, lookup, now);
  return {
    strong: strongLines(rows, lookup, bodyWeightKg, sex, units).slice(0, MAX_LINES),
    moving: movingLines(recent, lookup, stalled).slice(0, MAX_LINES),
    stalled: stalled.slice(0, MAX_LINES),
    plan: planLine(rows, now),
  };
}

/**
 * The groups to draw. `withholdStrength`: the strength level is a body-weight figure, so it is left out
 * whenever body-weight figures are withheld.
 * @returns {Array<{ title: string, lines: Array<{ key: string, title: string, sub: string }> }>}
 */
export function handoverGroups(handover, { withholdStrength = true } = {}) {
  if (!handover) return [];
  return [
    { title: 'Where you are strong', lines: withholdStrength ? [] : handover.strong },
    { title: 'What has been moving', lines: handover.moving },
    { title: 'What has stalled', lines: handover.stalled },
  ].filter((g) => g.lines.length > 0);
}

/** The history on this phone, read for the person who has just imported. */
export async function loadImportHandover(userId, { storeSex = null, units = 'kg', now = Date.now() } = {}) {
  // eslint-disable-next-line global-require
  const database = require('./database');
  const [sets, lookup, bodyWeight, profile] = await Promise.all([
    database.getCompletedWorkoutSets(userId),
    database.getExerciseLookup(),
    database.getLatestBodyWeight(userId).catch(() => null),
    database.getUserBodyProfile(userId).catch(() => null),
  ]);
  return buildImportHandover({
    sets,
    // Workouts done around an injury do not count as a stall, as on Today.
    recentSets: await database.filterCapabilityEligibleSetRows(userId, sets),
    lookup,
    bodyWeightKg: bodyWeight?.weightKg ?? null,
    sex: profile?.sex ?? storeSex,
    units,
    now,
  });
}
