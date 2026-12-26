/**
 * Whether the diary is grouped by meal, and the name a meal is given on screen because of it: `mealName(slot)` is
 * "Meal 1" while grouping is on and null while it is off, so a caller hands it to `addTitle`, `addedMessage` or `toMeal`
 * (lib/food/diaryGrouping.js) and never decides the wording itself.
 */
import { useCallback, useEffect, useSyncExternalStore } from 'react';
import { isDiaryGrouped, loadDiaryGroupingOnce, subscribeDiaryGrouping } from '../lib/food/diaryGrouping';
import { mealSlotLabel } from '../lib/food/mealSlots';

export default function useDiaryGrouping() {
  const grouped = useSyncExternalStore(subscribeDiaryGrouping, isDiaryGrouped, isDiaryGrouped);
  useEffect(() => { loadDiaryGroupingOnce(); }, []);
  const mealName = useCallback((slot) => (grouped ? mealSlotLabel(slot) : null), [grouped]);
  return { grouped, mealName };
}
