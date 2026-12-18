/**
 * The all-time personal records list (LOC-855 piece 20c-4, register F-237).
 * Pure: no I/O, no React, no store.
 *
 * One row per exercise the person has logged, each carrying that exercise's
 * headline record (heaviest lift, least assistance, most reps, longest set or
 * farthest set, by exercise kind), newest record first. Every figure comes from
 * `buildExerciseHistory`, the ONE records function the logger's card, the PR
 * check and the exercise detail's Records tab already read, so this list can
 * never disagree with them. It honours the same reset floor (a records reset
 * moves the records, never the log) and counts no warm-up, failed or deleted
 * set, because the producer does not.
 *
 * A record is named in words ("Heaviest lift", with its date), never by colour.
 */
import { buildExerciseHistory } from './exerciseHistory';
import { kgByReps } from './format';
import { formatSeconds } from './workoutHelpers';

function plural(n, word) {
  return `${n} ${n === 1 ? word : `${word}s`}`;
}

/** The headline record of one exercise: { key, label, figure, spoken, at, dateLabel }, or null when it has none. */
export function headlineRecord({ kind = 'weight_reps', loadSemantics = 'total', records, units = 'kg' }) {
  const r = records || {};
  const lifted = (rec) => kgByReps(rec.weight, rec.reps, { units });
  if (kind === 'reps_only') {
    const m = r.mostReps;
    return m ? { key: 'mostReps', label: 'Most reps in a set', figure: plural(m.reps, 'rep'), spoken: plural(m.reps, 'rep'), at: m.at, dateLabel: m.dateLabel } : null;
  }
  if (kind === 'duration') {
    const m = r.longestSet;
    return m ? { key: 'longestSet', label: 'Longest set', figure: formatSeconds(m.reps), spoken: formatSeconds(m.reps), at: m.at, dateLabel: m.dateLabel } : null;
  }
  if (kind === 'distance') {
    const m = r.farthestSet;
    const metres = 'm'; // distance is stored in metres whatever unit gym weights are read in
    const text = m ? `${Math.round(m.weight * 10) / 10} ${metres} · ${formatSeconds(m.reps)}` : '';
    return m ? { key: 'farthestSet', label: 'Farthest set', figure: text, spoken: text, at: m.at, dateLabel: m.dateLabel } : null;
  }
  if (loadSemantics === 'assisted') {
    const m = r.leastAssistance;
    return m ? { key: 'leastAssistance', label: 'Least assistance', figure: lifted(m), spoken: `${lifted(m)} assistance`, at: m.at, dateLabel: m.dateLabel } : null;
  }
  const m = r.heaviest;
  return m ? { key: 'heaviest', label: 'Heaviest lift', figure: lifted(m), spoken: lifted(m), at: m.at, dateLabel: m.dateLabel } : null;
}

/**
 * @param {object} args
 * @param {Array<{ exerciseId: string, name: string, kind?: string, loadSemantics?: string, sets: Array<object>, floorMs?: number }>} args.entries
 * @param {'kg'|'lb'|'lbs'} [args.units]
 * @param {number} [args.now]
 * @returns {Array<{ exerciseId: string, name: string, kind: string, loadSemantics: string, record: object }>} newest record first
 */
export function buildAllRecordsList({ entries, units = 'kg', now = Date.now() } = {}) {
  const rows = [];
  for (const e of entries || []) {
    if (!e || !e.exerciseId) continue;
    const kind = e.kind || 'weight_reps';
    const loadSemantics = e.loadSemantics || 'total';
    const built = buildExerciseHistory({ sets: e.sets || [], units, kind, loadSemantics, floorMs: e.floorMs || 0, now });
    const record = headlineRecord({ kind, loadSemantics, records: built.records.lifetime, units });
    if (!record) continue;
    rows.push({ exerciseId: e.exerciseId, name: e.name || '', kind, loadSemantics, record });
  }
  rows.sort((a, b) => (b.record.at || 0) - (a.record.at || 0) || a.name.localeCompare(b.name));
  return rows;
}
