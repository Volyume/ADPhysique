/**
 * coachSetStepFacts.js: what the plan and the training log say about a change of sets the person applied, for the
 * sentence under that decision in Coaching history (coachCallOutcome.js). Read-only.
 *
 * Whether added sets were done can only ever be answered yes: a week with fewer sets than planned gives no answer,
 * because the reason is the person's own and not the coach's to remark on.
 */
import { calculateWeeklyVolume } from './algorithms';
import { blockWeekSpan } from './blockWeekProgress';
import { getCurrentBlockWeekIndex, parseBlockStartMs } from './mesocycle';

const DAY_MS = 86400000;
const field = (row, camel, snake) => row?.[camel] ?? row?.[snake] ?? null;
const startOf = (block) => parseBlockStartMs(field(block, 'startDate', 'start_date'));

/**
 * Pure. The block a change applied at `appliedAt` was made in, the week it was made for (the one after), and when that
 * block stopped being the plan: its last week, its own end date, or the next block's start, whichever came first.
 */
export function stepPlan(blocks, appliedAt) {
  if (!Number.isFinite(appliedAt)) return null;
  const started = (blocks ?? []).filter((b) => startOf(b) <= appliedAt);
  // The latest block to have started by then was the plan.
  const block = started.reduce((a, b) => (!a || startOf(b) > startOf(a) ? b : a), null);
  if (!block) return null;
  const start = startOf(block);
  const weeks = Number(field(block, 'plannedWeeks', 'planned_weeks'));
  const span = blockWeekSpan(start, weeks);
  if (!span) return null;
  const ended = parseBlockStartMs(field(block, 'endDate', 'end_date') ?? undefined);
  const nextStarts = blocks.map(startOf).filter((at) => at > start);
  const planUntil = Math.min(span.endMs, Number.isFinite(ended) ? ended + DAY_MS : Infinity, ...nextStarts);
  const weekIndex = getCurrentBlockWeekIndex(start, weeks, appliedAt) + 1;
  if (appliedAt >= planUntil || weekIndex > weeks) return null;
  return { blockId: block.id, weekIndex, planUntil, ...blockWeekSpan(start, weekIndex) };
}

/** Pure. True when every muscle whose target the coach set for that week has at least its planned sets in the log. */
export function plannedSetsDone(plannedRows, sets, exerciseMap) {
  const targets = (plannedRows ?? []).filter((r) => r?.source === 'coach');
  if (!targets.length) return false;
  const done = calculateWeeklyVolume(sets ?? [], exerciseMap);
  return targets.every((r) => {
    const planned = Number(field(r, 'plannedSets', 'planned_sets'));
    return planned > 0 && (done[r.muscle]?.workingSets ?? 0) >= planned;
  });
}

/**
 * The facts for every saved review whose change of sets was applied, by weekStart. A failed read gives none, which
 * draws nothing.
 * @returns {Promise<Map<number, { setsDone: boolean, planUntil: number }>>}
 */
export async function readSetStepFacts(userId, history) {
  const steps = (history ?? []).filter((w) => Number(w?.appliedAdjustments?.training?.volumeDelta));
  if (!userId || !steps.length) return new Map();
  try {
    // eslint-disable-next-line global-require
    const { getAllMesocycles, getPlannedMuscleVolumeForBlock, getWorkoutSetsSince, getExerciseLookup } = require('./database');
    const blocks = await getAllMesocycles(userId);
    const found = steps
      .map((w) => ({ weekStart: w.weekStart, ...stepPlan(blocks, w.appliedAdjustments.training.appliedAt) }))
      .filter((s) => s.blockId);
    if (!found.length) return new Map();
    const ids = [...new Set(found.map((s) => s.blockId))];
    const [sets, lookup, ...rows] = await Promise.all([
      getWorkoutSetsSince(userId, Math.min(...found.map((s) => s.startMs))),
      getExerciseLookup(),
      ...ids.map((id) => getPlannedMuscleVolumeForBlock(id)),
    ]);
    const exerciseMap = Object.fromEntries(lookup?.byId ?? []);
    return new Map(found.map((s) => {
      const planned = rows[ids.indexOf(s.blockId)].filter((r) => Number(field(r, 'weekIndex', 'week_index')) === s.weekIndex);
      const logged = sets.filter((x) => x.createdAt >= s.startMs && x.createdAt < s.endMs);
      return [s.weekStart, { setsDone: plannedSetsDone(planned, logged, exerciseMap), planUntil: s.planUntil }];
    }));
  } catch (_e) {
    return new Map();
  }
}
