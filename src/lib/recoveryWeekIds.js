/**
 * recoveryWeekIds.js -- which block weeks behind these workouts are planned
 * recovery weeks (engine review 2026-12-24, 3.13). The recovery-week alert reads
 * it so the lower reps a recovery week asks for are never taken for a drop.
 * Read-only and best effort: a week that cannot be read is simply not named.
 */
import { getMesocycleWeekById } from './database';

const DAY_MS = 86400000;

/**
 * @param {Array} workouts workout rows (mesocycleWeekId, startedAt)
 * @param {number} sinceMs only workouts started at or after this are looked up
 * @returns {Promise<Set<string>>}
 */
export async function loadRecoveryWeekIds(workouts, sinceMs = 0) {
  const ids = new Set();
  for (const w of Array.isArray(workouts) ? workouts : []) {
    const id = w?.mesocycleWeekId ?? w?.mesocycle_week_id;
    // A day of slack: a session started before the window can log sets inside it.
    if (id && (w.startedAt ?? w.started_at ?? 0) >= sinceMs - DAY_MS) ids.add(id);
  }
  const rows = await Promise.all([...ids].map(async (id) => {
    try { return await getMesocycleWeekById(id); } catch (_e) { return null; }
  }));
  return new Set(rows.filter((r) => r && (r.is_deload ?? r.isDeload)).map((r) => r.id));
}
