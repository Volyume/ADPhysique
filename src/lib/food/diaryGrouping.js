/**
 * diaryGrouping: whether the diary is split into numbered meals, and every meal word the logging flow says because of it
 * (founder ruling 26 Dec 2026: flat diary by default, grouping optional).
 *
 * One preference, "Group diary by meal", off for everyone until they turn it on. It is an AsyncStorage key beside
 * `@volyume_meals_per_day` and travels between phones the same way (sync.js, SYNCED_PREF_PATTERNS). Only '1' is on;
 * a missing or unreadable value is off.
 *
 * Grouping changes what is shown, never what is stored: an entry logged with it off still carries the meal its time of
 * day gives (`flatMealSlot`), so turning it on later shows the food spread across meals.
 *
 * The value is held here so every open surface follows one switch; `useDiaryGrouping` is the hook over it.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { buildMealSlots, inferMealSlotForHour, DEFAULT_MEALS_PER_DAY } from './mealSlots';
import { logError } from '../errorLog';

export const DIARY_GROUP_KEY = '@volyume_diary_group_meals';

let grouped = false;
let everRead = false;
let writes = 0; // a read that began before a write must not put the old value back
const listeners = new Set();

function publish(next) {
  everRead = true;
  if (next === grouped) return;
  grouped = next;
  listeners.forEach((fn) => fn());
}

export const isDiaryGrouped = () => grouped;

export function subscribeDiaryGrouping(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** Read the stored choice again: the Diary on focus and after a cloud pull, Nutrition targets on focus. */
export async function refreshDiaryGrouping() {
  const began = writes;
  try {
    const stored = await AsyncStorage.getItem(DIARY_GROUP_KEY);
    if (began === writes) publish(stored === '1');
  } catch (e) {
    logError('diaryGrouping.read', e); // the last known choice stands
  }
}

/** The first surface to ask reads the stored choice; later ones share it. */
export function loadDiaryGroupingOnce() {
  if (everRead) return;
  everRead = true;
  refreshDiaryGrouping();
}

export async function setDiaryGrouped(on) {
  writes += 1;
  publish(!!on);
  try {
    await AsyncStorage.setItem(DIARY_GROUP_KEY, on ? '1' : '0');
  } catch (e) {
    logError('diaryGrouping.write', e);
  }
}

// ─── The meal words. `meal` is the meal's name, or null while grouping is off. ───

/** A button that adds: "Add to Meal 1", or "Add". */
export const addTitle = (meal) => (meal ? `Add to ${meal}` : 'Add');

/** What an add just did, with the amount of a single food: "Rice, 200 g added to Meal 1.", or "Rice, 200 g added." */
export const addedMessage = (name, meal, amount = null) => `${name}${amount ? `, ${amount}` : ''} added${toMeal(meal)}.`;

/** The tail of any other sentence that names the meal: " to Meal 1", or nothing. */
export const toMeal = (meal) => (meal ? ` to ${meal}` : '');

/**
 * The meal an entry is stored under while grouping is off and no meal is shown: today, the one its time of day gives over
 * the person's own meals per day; on any other day the first, as the diary has always done.
 */
export function flatMealSlot({ mealsPerDay = DEFAULT_MEALS_PER_DAY, isToday = true, now = new Date() } = {}) {
  const keys = buildMealSlots([], mealsPerDay, false).map((m) => m.key);
  return isToday ? inferMealSlotForHour(now.getHours(), keys) : keys[0];
}
