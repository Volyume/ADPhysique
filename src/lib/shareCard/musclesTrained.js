/**
 * The muscles one workout trained, for the share card's Muscles design.
 *
 * Counted by the app's own volume read (calculateWeeklyVolume: a set counts
 * once for the muscle it works most and half for each that helps; warm-ups and
 * explosive sets credit nothing), over THIS workout's sets only, and rounded
 * the way the workout summary rounds the same figures. Pure.
 */
import { calculateWeeklyVolume, muscleDisplayName } from '../algorithms';

/**
 * This workout's sets as plain rows, small enough to hand between screens.
 * @param {Array<{exerciseId?:string, name?:string, loggedSets?:Array<object>}>} exerciseData
 * @returns {Array<{exerciseId:string, exerciseName:string|null, setType:string, evidenceClass:string|null}>}
 */
export function shareSetRows(exerciseData) {
  const out = [];
  for (const ex of Array.isArray(exerciseData) ? exerciseData : []) {
    if (!ex || ex.exerciseId == null) continue;
    for (const s of ex.loggedSets || []) {
      const setType = s?.setType ?? s?.set_type ?? 'straight';
      if (!s || setType === 'warmup') continue;
      out.push({
        exerciseId: ex.exerciseId,
        exerciseName: ex.name ?? null,
        setType,
        evidenceClass: s.evidenceClass ?? s.evidence_class ?? null,
      });
    }
  }
  return out;
}

/**
 * @param {Array<object>} rows  shareSetRows' result
 * @param {object|null} lookup  the shared exercise lookup, or a plain { id: row } map
 * @returns {Array<{key:string, name:string, sets:number, share:number}>} most
 *   trained first; `share` is the muscle's sets against the most trained (0..1)
 */
export function musclesTrained(rows, lookup) {
  if (!lookup || !Array.isArray(rows) || !rows.length) return [];
  const volume = calculateWeeklyVolume(rows, lookup) || {};
  const list = Object.entries(volume)
    .map(([key, v]) => ({ key, raw: Number(v?.workingSets) || 0 }))
    .filter((m) => Math.round(m.raw) > 0)
    .sort((a, b) => b.raw - a.raw || a.key.localeCompare(b.key));
  const top = list.length ? list[0].raw : 0;
  return list.map((m) => ({
    key: m.key, name: muscleDisplayName(m.key), sets: Math.round(m.raw), share: m.raw / top,
  }));
}
