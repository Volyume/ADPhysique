/**
 * Which diary days say what a person ate that day (D285). A breakfast and nothing else is not a 300 kcal day.
 *
 * A day is FULL when it is over and either
 *   - it holds food synced from a tracker (MyFitnessPal, Cronometer), whatever its size or meal
 *     count: a tracker sends the day's total, often as one entry (founder ruling 2026-12-25), or
 *   - its energy is at least 60% of the person's calorie target, or
 *   - food was logged in at least three separate meals.
 * The energy test alone would drop a real 1,200 kcal day of someone whose target is 2,200, and
 * those are the days that must never go missing; the meals test keeps them. The meals test alone
 * would drop two big meals, or a whole day added as one figure; the energy test keeps those.
 *
 * Any other day is PART LOGGED: left out of the coach's average and not counted as a logged day.
 * It is never filled in or scaled up. The eating-disorder detector and the check-in's stored
 * answer never read this (a saved 'no' still comes from every logged day, storedCalsAnswer); the lean-mass floor keeps its reading of every logged day and may only hold more by it.
 *
 * Pure.
 */
import { isSyncRef } from './trackerSync/sources';
import { CALS_ADHERENCE_BAND } from '../checkinDerive';
import { MIN_FULL_INTAKE_DAYS } from '../coachContext';

export const FULL_DAY_TARGET_SHARE = 0.6;
export const FULL_DAY_MIN_MEALS = 3;
/** @param {{entry_date: string, kcal_total: number, meals_logged?: number, synced_entries?: number}} row a diary day's totals */
export function isFullDay(row, { targetKcal = null, todayKey } = {}) {
  const kcal = Number(row?.kcal_total);
  if (!(kcal > 0) || !row?.entry_date || !(row.entry_date < todayKey)) return false;
  if (Number(row.synced_entries) > 0) return true;
  if (Number(row.meals_logged) >= FULL_DAY_MIN_MEALS) return true;
  return Number(targetKcal) > 0 && kcal >= Number(targetKcal) * FULL_DAY_TARGET_SHARE;
}

/** The same reading of a diary day from the entries on screen. Planned food is not eaten food. */
export function isFullDayOfEntries(entryDate, entries, options) {
  const eaten = (entries || []).filter((e) => !e.is_planned && Number(e.kcal) > 0);
  return isFullDay({
    entry_date: entryDate,
    kcal_total: eaten.reduce((sum, e) => sum + Number(e.kcal), 0),
    meals_logged: new Set(eaten.map((e) => e.meal_slot)).size,
    synced_entries: eaten.filter((e) => isSyncRef(e.food_ref)).length,
  }, options);
}

export function fullDaysOf(rows, options) {
  return (rows || []).filter((row) => isFullDay(row, options));
}

/** The intake the coach judges by. A summary without it (a failed read) carries its own empty figures. */
export function coachingIntake(summary) {
  return summary?.full ?? summary ?? null;
}

/**
 * The check-in's food answer as the coach reads it, with the average that gives a "no" its direction.
 *
 * The check-in itself, its stored answer and the eating-disorder detector stay on every logged day. A "no"
 * there may only be two breakfasts dragging the average down, so the coach checks it against the full days.
 * With too few of them, the logged days are a least that was eaten: at or over target they still prove "over",
 * under it they prove nothing, and the week counts as not tracked. A "yes" is never argued with.
 * @returns {{ answer: string|null, avgKcal: number|null }}
 */
export function coachFoodAnswer(stored, summary, targetKcal) {
  const target = Number(targetKcal);
  const everyDayAvg = summary?.avgKcal ?? null;
  if (stored !== 'no' || !summary?.full || !(target > 0)) return { answer: stored, avgKcal: everyDayAvg };
  const { full } = summary;
  if (full.daysLogged >= MIN_FULL_INTAKE_DAYS) {
    const onTarget = Math.abs(full.avgKcal - target) / target <= CALS_ADHERENCE_BAND;
    return { answer: onTarget ? 'yes' : 'no', avgKcal: full.avgKcal };
  }
  if (everyDayAvg == null || everyDayAvg >= target) return { answer: 'no', avgKcal: everyDayAvg };
  return { answer: 'untracked', avgKcal: null };
}
