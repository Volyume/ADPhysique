/**
 * Best coach 2.13 (D273): the one question the data cannot answer.
 *
 * Weight off plan for three reviews running, while the diary says on target for the same three
 * weeks, means something the app cannot see: food not logged or less daily movement. The check-in
 * then asks one optional question, and a "yes" holds one calorie reduction for one week.
 *
 * The answer is kept as a sentence in the check-in's notes, like the joint-pain answer, so no new
 * column is needed; stripAutoNotes removes it wherever the person's own words are read.
 */
const DAY = 86400000;
export const WEEK_CHANGED_NOTE = 'My week has changed lately.';
export const WEEK_CHANGED_QUESTION = 'Has anything changed in your week?';
export const WEEK_CHANGED_HINT = 'Such as fewer steps, more meals out or a new job. Your food log and your weight trend do not quite match, and this is something the app cannot see.';
export const WEEK_CHANGED_REASON = 'Calorie target stays the same. You said your week has changed, so your coach gives it a week to settle before changing the number.';
const ON_TARGET_SHARE = 0.05;
const MIN_LOGGED_DAYS = 5;

export const saidWeekChanged = (notes) => String(notes ?? '').includes(WEEK_CHANGED_NOTE);

/**
 * @param {object[]} args.history saved reviews, newest first
 * @param {Array<{avgKcal, daysLogged}>} args.intakes the food average for each of the last three weeks
 * @param {boolean} args.withheld weight and food figures are withheld for this person: never asked
 */
export function shouldAskWeekChanged({ history, weekStart, intakes, targetKcal, withheld = true } = {}) {
  if (withheld || !(Number(targetKcal) > 0)) return false;
  const last = (Array.isArray(history) ? history : []).filter((o) => Number(o?.weekStart) < weekStart).slice(0, 3);
  if (last.length < 3 || !Array.isArray(intakes) || intakes.length !== 3) return false;
  const adjacent = last.every((o, i) => Math.abs(weekStart - (i + 1) * 7 * DAY - Number(o.weekStart)) <= DAY);
  const side = Number(last[0]?.trend?.offTargetDirection);
  const off = last.every((o) => o?.trend?.onTarget === false && Number(o.trend.offTargetDirection) === side);
  if (!adjacent || !side || !off) return false;
  return intakes.every((w) => Number(w?.daysLogged) >= MIN_LOGGED_DAYS
    && Math.abs(Number(w.avgKcal) - targetKcal) <= targetKcal * ON_TARGET_SHARE);
}

/** The hold types on the reviews of the last four weeks, so a one-week hold is never given twice running. */
export function recentHoldTypes(history, weekStart) {
  return [...new Set((Array.isArray(history) ? history : [])
    .filter((o) => Number(o?.weekStart) < weekStart && Number(o?.weekStart) >= weekStart - 29 * DAY)
    .flatMap((o) => (o.heldDecisions ?? []).map((h) => h?.type)).filter(Boolean))];
}
