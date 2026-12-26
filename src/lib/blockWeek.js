import { getBlockStatus, parseBlockStartMs, BLOCK_PLANNED_WEEKS } from './mesocycle';
import { blockProgress } from './trainDisplay';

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

/**
 * The block week a weekly decision belongs to, at the decision's own clock: the same week and total Train shows, and
 * whether the week ahead ('next') or the week itself ('now') is a recovery week. Recovery is read from the stored
 * week row's own flag, never from the week's number: a week nobody flagged is never called a recovery week.
 * @param {object|null} block the active block
 * @param {Array<object>} weeks its week rows
 * @param {number} atMs now for this week's decision, the end of its week for a past one
 * @returns {null|{ week: number, total: number, recovery: 'next'|'now'|null }} null with no live block at that time
 */
export function decisionBlockWeek(block, weeks, atMs) {
  const start = parseBlockStartMs(block?.startDate);
  if (!Number.isFinite(start) || atMs < start) return null;
  const facts = blockWeekFacts(block, atMs);
  if (facts.awaitingDecision) return null;
  const light = (i) => (Array.isArray(weeks) ? weeks : [])
    .some((w) => Number(w.week_index ?? w.weekIndex) === i && Number(w.is_deload ?? w.isDeload) === 1);
  const recovery = light(facts.currentWeek) ? 'now' : light(facts.currentWeek + 1) ? 'next' : null;
  return { week: facts.currentWeek, total: facts.totalWeeks, recovery };
}

/**
 * A weekly decision's own label with the BLOCK's week in place of the count of weeks in the nutrition goal: that count
 * ("Week 4") read as the block's week beside Train's "Week 7 of 8". With no block week known no number is said.
 * The words are Train's own (trainDisplay.blockProgress).
 */
export function decisionWeekLine(label, blockWeek) {
  const goal = typeof label === 'string' ? label.replace(/^Week \d+(?: \u00b7 |$)/, '') : '';
  const { week, total } = blockWeek ?? {};
  const said = Number.isInteger(week) && Number.isInteger(total)
    ? blockProgress({ status: week === total ? 'recovery' : 'active', currentWeek: week, totalWeeks: total }).label : null;
  return [said, goal].filter(Boolean).join(' \u00b7 ');
}
