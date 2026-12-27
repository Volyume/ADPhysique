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
 * THE one reading of the week a person is in: a block is a sequence of workouts, so while a workout of an earlier week is
 * still to do they are in that week, whatever the dates say (programmePosition.js: position beats calendar). It is the week
 * the next workout is served from, so no screen can name a recovery week over a full one. The dates stand when nothing is
 * outstanding, when the position cannot be read, and once the block's dates have run out (the next-block choice is theirs).
 * @param {ReturnType<typeof blockWeekFacts>} facts
 * @param {null|{ activeWeekIndex: ?number, recoveryWeek?: ?number, blockId?: string }} position resolveProgrammePosition's result
 * @returns the same facts, with `calendarWeek` added only when the workouts are behind the dates
 */
export function weekByWorkouts(facts, position, blockId = null) {
  const at = Number(position?.activeWeekIndex);
  if (!facts || facts.awaitingDecision || !Number.isInteger(at) || at < 1 || at >= facts.currentWeek) return facts;
  if (blockId && position.blockId && position.blockId !== blockId) return facts;
  // Only an outstanding build week holds the block back.
  if (Number.isInteger(position.recoveryWeek) && at >= position.recoveryWeek) return facts;
  return { ...facts, status: 'active', currentWeek: at, calendarWeek: facts.currentWeek };
}

/** The active block's position, or null when it cannot be read. */
export async function readPosition(userId) {
  try {
    // eslint-disable-next-line global-require
    return await require('./programmePosition').resolveProgrammePosition(userId);
  } catch (_) {
    return null;
  }
}

/**
 * The block week a weekly decision belongs to, at the decision's own clock: the same week and total Train shows, and
 * whether the week ahead ('next') or the week itself ('now') is a recovery week. Recovery is read from the stored
 * week row's own flag, never from the week's number: a week nobody flagged is never called a recovery week.
 * `later` is set when the dates have reached the recovery week, or the week before it, and the workouts have not: nothing
 * is said of it yet, and the coach's hold on adding sets stays exactly as it was (engineRecoveryWeek).
 * @param {object|null} block the active block
 * @param {Array<object>} weeks its week rows
 * @param {number} atMs now for this week's decision, the end of its week for a past one
 * @param {object|null} [position] resolveProgrammePosition's result, for the live week
 * @returns {null|{ week: number, total: number, recovery: 'next'|'now'|null, later?: true }} null with no live block at that time
 */
export function decisionBlockWeek(block, weeks, atMs, position = null) {
  const start = parseBlockStartMs(block?.startDate);
  if (!Number.isFinite(start) || atMs < start) return null;
  const facts = blockWeekFacts(block, atMs);
  if (facts.awaitingDecision) return null;
  const light = (i) => (Array.isArray(weeks) ? weeks : [])
    .some((w) => Number(w.week_index ?? w.weekIndex) === i && Number(w.is_deload ?? w.isDeload) === 1);
  const recoveryAt = (i) => (light(i) ? 'now' : light(i + 1) ? 'next' : null);
  const { currentWeek: week, calendarWeek } = weekByWorkouts(facts, position, block.id);
  // Said only where the dates' own week holds added sets too: the coach's hold is never put on, or taken off, by this.
  const held = calendarWeek == null || recoveryAt(calendarWeek) != null;
  const recovery = held ? recoveryAt(week) : null;
  const later = held && !recovery && calendarWeek != null;
  return { week, total: facts.totalWeeks, recovery, ...(later ? { later: true } : null) };
}

/**
 * decisionBlockWeek for the weekly decision itself. A recovery week brought forward from this very decision is that
 * decision's own change, not the block's plan, so where the dates' next week is that one it is not read back as planned.
 */
export function ownDecisionBlockWeek(block, weeks, atMs, position, deloadApplied) {
  const at = decisionBlockWeek(block, weeks, atMs, position);
  if (!at || !deloadApplied || decisionBlockWeek(block, weeks, atMs)?.recovery !== 'next') return at;
  return { week: at.week, total: at.total, recovery: null };
}

/**
 * What the engine is told about the recovery week. It holds added sets for any of the three; it has words for 'next' and
 * 'now' only, so 'later' keeps the hold and says nothing of a recovery week.
 */
export const engineRecoveryWeek = (at) => at?.recovery ?? (at?.later ? 'later' : null);

/**
 * The engine's decision, told what the person is told of the recovery week (`said`), with its own count of the signs that a
 * recovery week is due (`recoveryWeekDue`, which Train's advice reads) kept exactly as the dates' week (`dates`) gives it.
 * @param {(recoveryWeek: string|null) => object} decide the engine run, all else fixed
 */
export function decideForWeek(decide, said, dates) {
  const out = decide(said);
  return said === dates || !out?.recoveryWeek ? out : { ...out, recoveryWeekDue: decide(dates)?.recoveryWeekDue };
}

/** decisionBlockWeek for now, from what is on the device. Null with no live block, or when it cannot be read. */
export async function readBlockWeek(userId, position) {
  try {
    // eslint-disable-next-line global-require
    const { getActiveBlock, getMesocycleWeeks } = require('./database');
    const block = await getActiveBlock(userId);
    if (!block?.id) return null;
    return decisionBlockWeek(block, await getMesocycleWeeks(block.id), Date.now(), position === undefined ? await readPosition(userId) : position);
  } catch (_) {
    return null;
  }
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
