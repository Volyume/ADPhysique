// LOC-969 revision 2 sample data. Placeholder sets for a placeholder lifter ("Barbell Row (Bent Over)"),
// run through the app's own functions: buildExerciseHistory, calculate1RM, buildExerciseMetricSeries.
// Nothing here is a real person's record.
import { buildExerciseHistory } from '../../../src/lib/exerciseHistory';
import { calculate1RM, isE1rmEligibleRow } from '../../../src/lib/algorithms';
import { buildExerciseMetricSeries } from '../../../src/lib/liftProgress';

export const NOW = new Date(2026, 8, 17, 21, 40, 0).getTime(); // the harness clock: Thu 17 Sep 2026
const at = (m, d) => new Date(2026, m, d, 18, 0, 0).getTime();
const SESSIONS = [ // oldest first: [month index, day, [[kg, reps]...], note]
  [5, 8, [[60, 12]]], [5, 22, [[65, 10]]],
  [6, 20, [[70, 8], [70, 8], [70, 8]]], [6, 27, [[70, 8], [70, 8], [70, 8]]],
  [7, 3, [[75, 5], [70, 8], [70, 8]]], [7, 10, [[67.5, 6], [67.5, 6], [65, 8]]],
  [7, 17, [[65, 8], [62.5, 8], [62.5, 8]]], [7, 24, [[65, 8], [65, 8], [65, 7]]],
  [7, 31, [[67.5, 8], [67.5, 8], [67.5, 8]]], [8, 7, [[70, 8], [70, 8], [72.5, 6]]],
  [8, 14, [[70, 8], [72.5, 8], [72.5, 8]], 'Grip gave out before my back did.'],
];
export const NOTES = { 'w-8-14': 'Grip gave out before my back did.' };
const rows = [];
SESSIONS.forEach(([m, d, sets]) => sets.forEach(([w, r], i) => rows.push({
  id: `s-${m}-${d}-${i}`, exerciseId: 'ex-row', workoutId: `w-${m}-${d}`, weight: w, actualReps: r, setType: 'straight',
  createdAt: at(m, d) + i * 180000,
})));
// newest first, as getAllCompletedSetsForExercise returns them
export const SETS = rows.slice().sort((a, b) => b.createdAt - a.createdAt);
export const TODAY_WEIGHT = 70; // the weight in the set that is open in the logger
export const H = buildExerciseHistory({ sets: SETS, todayWeight: TODAY_WEIGHT, now: NOW, units: 'kg' });
export const MONTH_AGO = NOW - 90 * 86400000;
export const SERIES = buildExerciseMetricSeries(SETS).get('ex-row');

const fmt = (ms) => new Date(ms).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
export const dateLabel = fmt;

// Personal bests by rep count: the best weight at each rep count actually achieved, newest set wins a tie.
// (This function does not exist in the app yet; it is the producer the plan's D2 asks the build to add.)
export function repRecords(sets, since = 0, rule = 'frontier') {
  const best = new Map();
  for (const s of sets) {
    if (!isE1rmEligibleRow(s) || s.setType === 'warmup' || !(s.weight > 0) || !(s.actualReps > 0) || s.createdAt < since) continue;
    const cur = best.get(s.actualReps);
    if (!cur || s.weight > cur.weight || (s.weight === cur.weight && s.createdAt > cur.createdAt)) best.set(s.actualReps, s);
  }
  let rows = [...best.entries()].sort((a, b) => a[0] - b[0]).map(([reps, s]) => ({ reps, weight: s.weight, date: fmt(s.createdAt), workoutId: s.workoutId }));
  // 'exact': the best weight at exactly that many reps (revision 1 and 3 of the plan). 'frontier': a rep count is listed only when
  // no set with more reps matched or beat its weight, so a row never reads lower than the row below it (7 reps at 65 kg under 8 reps at 72.5 kg).
  if (rule === 'frontier') rows = rows.filter((r) => !rows.some((o) => o.reps > r.reps && o.weight >= r.weight));
  return rows;
}
export function sessionSeries(metric, since = 0) {
  const ordered = [...new Set(SETS.map((s) => s.workoutId))].map((id) => SETS.find((s) => s.workoutId === id)).sort((a, b) => a.createdAt - b.createdAt);
  const out = ordered.map((s, i) => ({ at: s.createdAt, value: SERIES[metric][i], label: fmt(s.createdAt), workoutId: s.workoutId }));
  return out.filter((p) => p.at >= since);
}
export const LAST = H.history[0]; // { dateLabel, sets: [{ weight, reps, isBest }] }
export const PREV = H.history[1];
export function volume(session) { return session.sets.reduce((n, s) => n + s.weight * s.reps, 0); }
export const E1RM_LAST = Math.max(...LAST.sets.map((s) => calculate1RM(s.weight, s.reps)));
export const PCT_VS_PRIOR = Math.round(((volume(LAST) / volume(PREV)) - 1) * 1000) / 10;
export const RESET_DATE_LABEL = fmt(NOW);

// What is logged in today's workout so far (the set 1 row of the logger); used for the "Records since" state.
export const TODAY_ROWS = [{ id: 's-today-1', exerciseId: 'ex-row', workoutId: 'w-today', weight: 70, actualReps: 8, setType: 'straight', createdAt: NOW - 20 * 60000 }];
export const H_SINCE = buildExerciseHistory({ sets: TODAY_ROWS, todayWeight: TODAY_WEIGHT, now: NOW, units: 'kg' });
// Best reps at each weight, over the scope: same rule as exerciseHistory.js (newest set wins a tie), heaviest first.
export function repsByWeight(sets, since = 0) {
  const per = new Map();
  for (const s of sets) {
    if (!isE1rmEligibleRow(s) || !(s.weight > 0) || !(s.actualReps > 0) || s.createdAt < since) continue;
    const cur = per.get(s.weight);
    if (!cur || s.actualReps > cur.actualReps || (s.actualReps === cur.actualReps && s.createdAt > cur.createdAt)) per.set(s.weight, s);
  }
  return [...per.values()].sort((a, b) => b.weight - a.weight).map((s) => ({ weight: s.weight, reps: s.actualReps, dateLabel: fmt(s.createdAt) }));
}
