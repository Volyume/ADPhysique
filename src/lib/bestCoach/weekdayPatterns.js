/**
 * Best coach 2.3 (D269): notice which days go wrong, and say so before calories are cut.
 *
 * Four weeks of food diary, by weekday. One or two weekdays at 20% or more over the target in at
 * least three of the four weeks, with the other days on target, is a pattern: the target works and
 * two days do not. A planned higher day never reads as one, because the bank keeps the week's total
 * and here the four-week average has to be over the target as well.
 *
 * Pure. The caller reads the diary; weeklyCoach.js decides what is held and gates the words.
 */
import { parseLocalDay } from '../dayKey';
import { formatEnergy } from '../format';

export const PATTERN_WEEKS = 4;
export const PATTERN_MIN_WEEKS = 3;
export const PATTERN_OVER_SHARE = 1.2;
const MIN_DAYS_PER_WEEK = 5;
const OTHER_DAYS_MAX_SHARE = 1.05;
const OVERALL_MIN_SHARE = 1.04;
const DAY_PLURALS = ['Sundays', 'Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays'];

const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;

/**
 * @param {Array<Array<{entryDate: string, kcalTotal: number}>>} args.weeks four 7-day windows of logged days
 * @returns {{ days: string[], highAvgKcal: number, otherAvgKcal: number, targetKcal: number }|null}
 */
export function intakePattern({ weeks, targetKcal } = {}) {
  const target = Number(targetKcal);
  if (!(target > 0) || !Array.isArray(weeks) || weeks.length !== PATTERN_WEEKS) return null;
  const logged = weeks.map((days) => (Array.isArray(days) ? days : [])
    .filter((d) => Number(d?.kcalTotal) > 0 && d?.entryDate)
    .map((d) => ({ weekday: parseLocalDay(d.entryDate).getDay(), kcal: Number(d.kcalTotal) })));
  if (logged.some((days) => days.length < MIN_DAYS_PER_WEEK)) return null;
  const high = [1, 2, 3, 4, 5, 6, 0].filter((wd) => (
    logged.filter((days) => days.some((d) => d.weekday === wd && d.kcal >= target * PATTERN_OVER_SHARE)).length >= PATTERN_MIN_WEEKS
  ));
  if (high.length < 1 || high.length > 2) return null;
  const all = logged.flat();
  const on = all.filter((d) => high.includes(d.weekday)).map((d) => d.kcal);
  const off = all.filter((d) => !high.includes(d.weekday)).map((d) => d.kcal);
  if (!off.length || mean(off) > target * OTHER_DAYS_MAX_SHARE) return null;
  if (mean(all.map((d) => d.kcal)) < target * OVERALL_MIN_SHARE) return null;
  return {
    days: high.map((wd) => DAY_PLURALS[wd]),
    highAvgKcal: Math.round(mean(on) / 10) * 10,
    otherAvgKcal: Math.round(mean(off) / 10) * 10,
    targetKcal: Math.round(target),
  };
}

/** The pattern in the person's own numbers. `held` says the reduction waits a week for it. */
export function intakePatternReason(pattern, { held = true, energyUnit = 'kcal' } = {}) {
  const kcal = (v) => formatEnergy(v, energyUnit, { withUnit: true });
  const names = pattern.days.join(' and ');
  const facts = `Calorie target stays the same. Over the last four weeks your ${names} averaged about ${kcal(pattern.highAvgKcal)} and your other days about ${kcal(pattern.otherAvgKcal)}, against a target of ${kcal(pattern.targetKcal)}.`;
  const those = pattern.days.length === 1 ? 'That one day explains' : 'Those two days explain';
  return held
    ? `${facts} ${those} the gap, so it is worth bringing ${pattern.days.length === 1 ? 'it' : 'them'} nearer your target before your coach lowers the number.`
    : `${facts} ${those} the gap, so your target has not had a fair run yet.`;
}
