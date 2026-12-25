/**
 * checkingLines.js: what the screen says it is doing while the coach's words are on their way (founder 25 Dec 2026).
 * Each line names something the coach really did for these facts, and shows only when the facts hold it. Fewer than two
 * true lines, and none is shown.
 */
const MAX_LINES = 4;

export const CHECKING = Object.freeze({
  sets: 'Checking the sets you did',
  last: 'Comparing with the last time you did these lifts',
  records: 'Looking for personal bests',
  next: 'Checking what comes next',
  week: 'Looking at your week',
  decision: 'Reading the decision about your sets',
});

/**
 * @param {Array<{ kind: string }>} facts  what the words will be worded from
 * @param {{ history?: boolean }} [opts]  history: earlier workouts on these lifts were read, though not sent
 * @returns {string[]}
 */
export function checkingLines(facts, { history = false } = {}) {
  const has = (...kinds) => facts.some((f) => kinds.includes(f.kind));
  const compared = history || has('past');
  const lines = [
    has('did', 'result') && CHECKING.sets,
    compared && CHECKING.last,
    // Records are looked for against earlier workouts, so a first time has nothing to beat.
    (has('record') || (compared && has('did', 'result'))) && CHECKING.records,
    has('sessions') && CHECKING.week,
    has('training') && CHECKING.decision,
    has('next') && CHECKING.next,
  ].filter(Boolean).slice(0, MAX_LINES);
  return lines.length > 1 ? lines : [];
}
