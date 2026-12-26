/**
 * recoveryChoice.js: what a person is told, and offered, about the recovery week (founder order, 26 Dec 2026).
 *
 * One reading for Train, Consistency and the coach's decision, so they can never say different things. Pure: the
 * block's week rows and the block adviser's signals come in, words and two yes/no answers come out. The two actions
 * are in keepBuilding.js.
 */
import { keepBuildingOf } from './keepBuildingNotes';

/** After this many added build weeks with no recovery week the coach raises it once, and once per as many again. */
export const ADDED_WEEKS_PER_REMINDER = 4;

/** The last build week, in the block card's own words ("Push", "Recovery week next"). */
export const PUSH_WEEK_LINE = 'Push week, with your recovery week next.';

const COUNT_WORDS = ['none', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
export const countWord = (n) => COUNT_WORDS[n] ?? String(n);

const joinAnd = (list) => (list.length <= 1 ? list.join('') : `${list.slice(0, -1).join(', ')} and ${list[list.length - 1]}`);

function reasonsFrom(signals) {
  const say = {
    recovery_due: () => 'your latest check-in points to needing it',
    joint_pain_persistent: () => 'you have flagged joint pain two check-ins running',
    sustained_fatigue: () => 'your recovery has been low two check-ins running',
    performance_drop: (s) => `your estimated max is down on ${countWord(s.data)} of your main lifts`,
    energy: () => 'your energy is very low',
    soreness: () => 'soreness is carrying over into your workouts',
    sleep: () => 'your sleep is well below what training needs',
    readiness_drop: () => 'your recovery is well below your usual level',
  };
  return Object.keys(say)
    .map((type) => signals.find((s) => s.type === type && s.severity === 'high')).filter(Boolean)
    // Named signs say it better than the check-in as a whole, which speaks only when nothing else does.
    .filter((s, _i, all) => s.type !== 'recovery_due' || all.length === 1)
    .map((s) => say[s.type](s));
}

const indexOf = (w) => Number(w?.week_index ?? w?.weekIndex);
const isLight = (w) => Number(w?.is_deload ?? w?.isDeload) === 1;

/**
 * Finished build weeks since the last lighter week (`built`), and the added ones among them in whole steps of
 * ADDED_WEEKS_PER_REMINDER (`due`). `from` is the last build week the plan was made with. Pure.
 */
export function buildWeeksSoFar(weeks, currentWeek, from) {
  const light = Math.max(0, ...weeks.filter((w) => indexOf(w) < currentWeek && isLight(w)).map(indexOf));
  const added = Math.max(0, currentWeek - 1 - Math.max(from ?? 0, light));
  return { built: currentWeek - 1 - light, due: Math.floor(added / ADDED_WEEKS_PER_REMINDER) * ADDED_WEEKS_PER_REMINDER };
}

/**
 * The one choice every surface offers, from the block's own week and the block adviser's signals. Pure.
 *
 * Before the plan's own recovery week any strong sign is a reason to take it as planned. In added build weeks the
 * coach raises recovery only when signs converge: joint pain two check-ins running is enough by itself, otherwise it
 * takes two strong signs together (the same two the early recovery advice has always asked for).
 *
 * @param {object} args
 * @param {{ status: string, currentWeek: number, totalWeeks: number }|null} args.blockStatus blockWeekFacts
 * @param {Array<object>} args.weeks the block's week rows
 * @param {Array<{type: string, severity: string, data?: *}>} [args.signals] blockAdvisor detectSignals
 * @param {boolean} [args.checkinRead] whether a recent check-in was there to read
 * @param {boolean} [args.restricted] an eating-pattern flag is open, or could not be read
 * @returns {null|{ standing: boolean, recommend: boolean, reminder: boolean, line: string, coachLine: string,
 *   keep: boolean, take: boolean }} `line` stands alone; `coachLine` sits under a line that already names the week
 */
export function recoveryChoice({ blockStatus = null, weeks = [], signals = [], checkinRead = false, restricted = false } = {}) {
  if (!blockStatus || blockStatus.status !== 'active') return null;
  const { currentWeek, totalWeeks } = blockStatus;
  const row = (i) => weeks.find((w) => indexOf(w) === i);
  if (!isLight(row(totalWeeks))) return null;
  const keep = keepBuildingOf(row(totalWeeks));
  const has = (type) => signals.some((s) => s.type === type);
  if (keep?.on && totalWeeks - currentWeek >= 2) {
    const converge = signals.filter((s) => s.severity === 'high');
    const recommend = has('joint_pain_persistent') || has('recovery_due') || converge.length >= 2;
    const { built, due } = buildWeeksSoFar(weeks, currentWeek, keep.from);
    const reminder = !recommend && due > keep.seen;
    let line = 'Building on until you take a recovery week.';
    if (recommend) line = `Your coach suggests a recovery week next: ${joinAnd(reasonsFrom(converge))}.`;
    else if (reminder) line = `Your block has run ${built} weeks without a recovery week. Your coach suggests taking one soon.`;
    return { standing: true, recommend, reminder, line, coachLine: line, keep: reminder && !restricted, take: true };
  }
  if (totalWeeks - currentWeek !== 1 || isLight(row(currentWeek))) return null;
  const strong = signals.filter((s) => s.severity === 'high');
  const recommend = strong.length > 0;
  let coachLine = 'You can take it as planned or keep building.';
  if (restricted) coachLine = '';
  else if (recommend) coachLine = `Your coach suggests taking it: ${joinAnd(reasonsFrom(strong))}.`;
  else if (checkinRead && signals.length === 0) coachLine = 'Nothing in your check-ins or lifts says you need it yet, so building on is reasonable too.';
  return {
    standing: false, recommend, reminder: false, coachLine, keep: !restricted, take: false,
    line: `${PUSH_WEEK_LINE}${coachLine ? ` ${coachLine}` : ''}`,
  };
}
