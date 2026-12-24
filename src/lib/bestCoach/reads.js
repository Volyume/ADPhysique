/**
 * The database reads behind the best-coach rules, each best effort: a failed read is "nothing to
 * say", and the coach then behaves exactly as it did without the rule.
 */
import {
  getActivePlan, getRoutinesForPlan, getCompletedWorkoutsBetween, getRecentCheckins, getWeeklyPRCount,
  getCoachOutputHistory, getNutritionTargets, getUserBodyProfile,
} from '../database';
import { ageFromDateOfBirth } from '../ageFromDateOfBirth';
import { deficitHoldReason } from '../nutritionEngine';
import { getRecentIntakeSummary } from '../food/db';
import { coachingIntake } from '../food/fullDays';
import { isActivePlanAuthored } from '../library/authoredCoachIO';
import { localDayKey, addLocalCalendarDays } from '../dayKey';
import { intakePattern, PATTERN_WEEKS } from './weekdayPatterns';
import { trainedFrequency, FREQUENCY_WEEKS } from './trainedFrequency';
import { recoveryLink, SIX } from './sixCheckins';
import { shouldAskWeekChanged } from './weekChanged';

const dayKeyBefore = (ms, days) => localDayKey(addLocalCalendarDays(ms, -days).getTime());

/** 2.3: the last four full weeks of diary, ending the day before `endMs` (today is not finished yet). */
export async function readIntakePattern(userId, { targetKcal, endMs }) {
  try {
    const weeks = await Promise.all(Array.from({ length: PATTERN_WEEKS }, (_, i) => (
      getRecentIntakeSummary(userId, dayKeyBefore(endMs, 1 + i * 7)).then((r) => coachingIntake(r)?.days ?? [])
    )));
    return intakePattern({ weeks, targetKcal });
  } catch (_) { return null; }
}

/** 2.4 and 2.3: the plan's sessions done in the four full weeks before `weekStart`. A plan newer than that is not judged. */
export async function readTrainedFrequency(userId, { weekStart, restricted }) {
  try {
    const starts = Array.from({ length: FREQUENCY_WEEKS + 1 }, (_, i) => addLocalCalendarDays(weekStart, -7 * i).getTime());
    const plan = await getActivePlan(userId);
    if (!plan?.id || !(Number(plan.createdAt) <= starts[FREQUENCY_WEEKS])) return null;
    const routines = await getRoutinesForPlan(plan.id);
    if (routines.some((r) => Number(r.createdAt) > starts[FREQUENCY_WEEKS])) return null;
    const workouts = await getCompletedWorkoutsBetween(userId, starts[FREQUENCY_WEEKS], weekStart);
    const weeks = Array.from({ length: FREQUENCY_WEEKS }, (_, i) => workouts
      .filter((w) => { const at = Number(w.endedAt ?? w.startedAt ?? w.createdAt); return at >= starts[i + 1] && at < starts[i]; })
      .map((w) => w.routineId));
    const read = trainedFrequency({ weeks, routines, restricted });
    // A written plan keeps its own number of days, so there is no other frequency of it to offer.
    return read?.kind === 'frequency' && await isActivePlanAuthored(userId) ? null : read;
  } catch (_) { return null; }
}

/** 2.9: the last six check-ins with each week's new records. */
export async function readRecoveryLink(userId) {
  try {
    const rows = await getRecentCheckins(userId, SIX);
    const prs = await Promise.all(rows.map((r) => getWeeklyPRCount(userId, r.weekStart)));
    return recoveryLink(rows.map((r, i) => ({ ...r, prs: prs[i] })));
  } catch (_) { return null; }
}

/** 2.13: whether this check-in asks the extra question. A failed read does not ask, nor does the under-18 or low-BMI gate. */
export async function readWeekChangedDue(userId, { weekStart, withheld }) {
  if (withheld) return false;
  try {
    const [history, targets, body, intakes] = await Promise.all([
      getCoachOutputHistory(userId, 4),
      getNutritionTargets(userId),
      getUserBodyProfile(userId),
      Promise.all([0, 7, 14].map((d) => getRecentIntakeSummary(userId, dayKeyBefore(weekStart, 1 + d)).then(coachingIntake))),
    ]);
    const held = deficitHoldReason({
      ageYears: ageFromDateOfBirth(body?.dateOfBirth, weekStart), heightCm: body?.heightCm,
      weightKg: history?.[0]?.trend?.ewma7 ?? null,
    });
    if (held) return false;
    return shouldAskWeekChanged({ history, weekStart, intakes, targetKcal: targets?.targetKcal, withheld });
  } catch (_) { return false; }
}
