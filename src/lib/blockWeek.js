import { getBlockStatus, BLOCK_PLANNED_WEEKS } from './mesocycle';

/**
 * LOC-1117 (defect 10): the one way to read "which week of how many" from a block row. Train (via the
 * block adviser), the active Plan and Training blocks each worked out their own total, so a row whose
 * durationWeeks and plannedWeeks differed read "Week 2 of 4" on one screen and "Week 2 of 6" on another.
 * plannedWeeks is the authoritative schedule length; durationWeeks is only its fallback.
 * @returns {null|(ReturnType<typeof getBlockStatus> & { totalWeeks: number })}
 */
export function blockWeekFacts(block, nowMs = Date.now()) {
  if (!block) return null;
  const totalWeeks = block.plannedWeeks ?? block.durationWeeks ?? BLOCK_PLANNED_WEEKS;
  return { ...getBlockStatus(block.startDate ?? block.createdAt ?? nowMs, totalWeeks, nowMs), totalWeeks };
}
