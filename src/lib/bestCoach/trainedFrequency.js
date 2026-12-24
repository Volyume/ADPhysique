/**
 * Best coach 2.4 (D270) and the training half of 2.3 (D269): the plan against the weeks a person
 * actually trains. An offer and an observation, never a change: nothing here edits a plan.
 *
 * A plan has sessions, not weekdays, so a session that keeps being missed is named by its own name.
 * A week with no training at all is time off, not evidence about the plan, and is not counted.
 */
export const FREQUENCY_WEEKS = 4;
export const FREQUENCY_MIN_WEEKS = 3;
export const FREQUENCY_SHARE = 0.75;

const counted = (weeks, ids) => weeks.map((done) => new Set((done ?? []).filter((id) => ids.has(id))));

/**
 * @param {string[][]} args.weeks the plan's own sessions done in each of the last four full weeks (routine ids)
 * @param {Array<{id: string, name: string}>} args.routines the plan's sessions
 * @param {boolean} args.restricted a temporary restriction shaped these weeks
 * @returns {{ kind: 'frequency', days: number, planned: number }|{ kind: 'missed_session', name: string, missed: number }|null}
 */
export function trainedFrequency({ weeks, routines, restricted = false } = {}) {
  if (restricted || !Array.isArray(weeks) || weeks.length !== FREQUENCY_WEEKS || !Array.isArray(routines)) return null;
  const planned = routines.length;
  if (planned < 3) return null;
  const done = counted(weeks, new Set(routines.map((r) => r.id))).filter((s) => s.size > 0);
  if (done.length < FREQUENCY_MIN_WEEKS) return null;
  if (done.filter((s) => s.size < planned * FREQUENCY_SHARE).length >= FREQUENCY_MIN_WEEKS) {
    const sizes = done.map((s) => s.size).sort((a, b) => a - b);
    // Between two counts the higher one: the plan nearer the one they chose.
    const days = Math.max(2, sizes[Math.floor(sizes.length / 2)]);
    return days < planned ? { kind: 'frequency', days, planned } : null;
  }
  const missed = routines
    .map((r) => ({ name: r.name, missed: done.filter((s) => !s.has(r.id)).length }))
    .filter((r) => r.missed >= FREQUENCY_MIN_WEEKS && r.name);
  return missed.length === 1 ? { kind: 'missed_session', ...missed[0] } : null;
}

/** @returns {{ title: string, sub: string, action: string|null }|null} */
export function frequencyLine(read) {
  if (read?.kind === 'frequency') {
    return {
      title: `You have trained ${read.days} times a week for the last month on a ${read.planned}-day plan.`,
      sub: `A ${read.days}-day plan may suit the weeks you are having. Nothing changes unless you choose it.`,
      action: `See a ${read.days}-day plan`,
    };
  }
  if (read?.kind === 'missed_session') {
    return {
      title: `${read.name} has been missed ${read.missed} weeks out of the last 4.`,
      sub: 'Doing it first in the week makes it easier to fit in.',
      action: null,
    };
  }
  return null;
}
