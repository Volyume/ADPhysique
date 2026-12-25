/**
 * earlyCheckin.js -- the weekly check-in is never refused (LOC-1205, F-066).
 *
 * Until now the check-in screen put a gate page between the person and their own check-in when it was not their
 * check-in day, when the first check-in was under FIRST_CHECKIN_MIN_DAYS old, or when the week held fewer than
 * MIN_WEIGH_INS mornings. Now the form always opens, and the reason it is early is recorded on this device for the
 * check-in's week. The reason changes nothing in the coach: weeklyCoach.js still holds the calorie target on fewer
 * than three weigh-in days (assessDataConfidence 'data_hold') and the first review still sets a baseline, so a thin
 * early check-in cannot move a calorie target. Pure reason; the marker is a small AsyncStorage flag, local only.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

/** Why a check-in is early, or null when it is on its day with enough data. Pure; first matching reason wins. */
export function earlyCheckinReason({ todayDay, scheduledDay, dayLate, daysToWait, distinctMornings, minWeighIns, weightReadOff = false }) {
  if (todayDay !== scheduledDay && !dayLate) return 'off_day';
  if (daysToWait > 0) return 'first_week';
  // With the weight read off (safetyState weightReadOff) no weigh-in is asked for, so none is missing.
  if (!weightReadOff && distinctMornings < minWeighIns) return 'few_weights';
  if (dayLate) return 'day_late';
  return null;
}

const key = (userId, weekStartMs) => `@volyume_early_checkin:${userId}:${weekStartMs}`;

/** Remember (or clear) that this week's check-in was made early. Best effort: never blocks the check-in. */
export async function recordEarlyCheckin(userId, weekStartMs, reason) {
  if (!userId || !Number.isFinite(Number(weekStartMs))) return false;
  try {
    if (reason) await AsyncStorage.setItem(key(userId, weekStartMs), reason);
    else await AsyncStorage.removeItem(key(userId, weekStartMs));
    return true;
  } catch (_e) {
    return false;
  }
}

/** The stored reason for that week's check-in, or null. */
export async function getEarlyCheckin(userId, weekStartMs) {
  if (!userId || !Number.isFinite(Number(weekStartMs))) return null;
  try {
    return (await AsyncStorage.getItem(key(userId, weekStartMs))) || null;
  } catch (_e) {
    return null;
  }
}

/** The calm line shown above the form for an early check-in. Plain words, no shame, no gate. */
export function earlyCheckinNote(reason, { dayName, minWeighIns, firstCheckinMinDays, afterDay = false } = {}) {
  // What a late check-in can still change: a change takes hold when it is accepted, never on days already logged.
  const late = 'A change you accept applies from then on: targets straight away, sets from your next training week. Days already logged stay as they are.';
  switch (reason) {
    case 'off_day':
      if (afterDay) return `Your check-in day was ${dayName}. You can still check in for this week. ${late} If your next check-in is less than six days after this one, it does not count as another week off target.`;
      return `Your usual check-in day is ${dayName}. You can check in now, and it is saved as an early check-in.`;
    case 'first_week':
      return `Your first check-in usually waits for ${firstCheckinMinDays} days of data. You can check in now, and your coach will keep your targets the same until there is enough to go on. That first review sets your starting point.`;
    case 'few_weights':
      return `There are fewer than ${minWeighIns} morning weights this week. You can check in now, and your coach will keep your calorie target the same until there are enough readings.`;
    case 'day_late':
      return `Your check-in day was ${dayName}. You can still review that week now. ${late}`;
    default:
      return null;
  }
}
