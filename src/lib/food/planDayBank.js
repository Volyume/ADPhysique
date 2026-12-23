/**
 * food/planDayBank.js: what "Plan a bigger day" (the calorie bank) means for a
 * stored meal-plan day. Pure, no I/O.
 *
 * The bank is the one thing that may move a single day's target (see the header
 * of effectiveTargets.js). The stored meal plan is never banked: every banked
 * view is derived from it here, per date, through the coach's own food-level
 * editor (planEdit.js: carbs then fat, protein protected, floor double-clamped).
 * The caller supplies the delta, which is already 0 under every safety
 * carve-out (readDayBankContext in remainingToday.js).
 */
import { applyMacroDeltaToPlan } from './planEdit';
import { dayTypeLabel } from './effectiveTargets';

/**
 * Map a plan slot key to the diary's slot vocabulary. The plan uses
 * pre_workout/post_workout; the diary's legacy keys are preworkout/
 * postworkout; numbered meals are shared (meal_N).
 */
export function diarySlotFor(planSlotKey) {
  if (planSlotKey === 'pre_workout') return 'preworkout';
  if (planSlotKey === 'post_workout') return 'postworkout';
  return planSlotKey || 'meal_1';
}

// The editor rebuilds a touched meal's items from its components, which drops
// anything the person set on an item (the raw or cooked label). Put it back,
// matching each food to its own earlier item in order.
function keepItemLabels(before, after) {
  if (after.items === before.items) return after;
  const unused = [...(before.items || [])];
  const items = (after.items || []).map((item) => {
    const i = unused.findIndex((old) => old?.foodRef === item.foodRef);
    if (i < 0) return item;
    const [old] = unused.splice(i, 1);
    return { ...old, ...item };
  });
  return { ...after, items };
}

// The editor stamps each portion it moves as changed "to match your new
// target". On a banked date the target has not changed (the person planned the
// day) and the builder's day line already says why the portions differ, so the
// banked view keeps each food's stored reason and says the reason once.
function keepStoredReasons(before, after) {
  if (after.components === before.components || !Array.isArray(after.components)) return after;
  const components = after.components.map((component, i) => {
    const stored = before.components?.[i];
    if (!stored || component.foodReason === stored.foodReason) return component;
    const next = { ...component };
    if (stored.foodReason) next.foodReason = stored.foodReason;
    else delete next.foodReason;
    return next;
  });
  return { ...after, components };
}

/**
 * The banked view of one plan day, with the editor's change record.
 * No delta: the very same day and a null change.
 */
export function editPlanDayForDate(day, { deltaKcal = 0, floorKcal = 0 } = {}) {
  if (!day || !deltaKcal) return { day, change: null };
  const { plan, change } = applyMacroDeltaToPlan({ plan: day, adjustmentKcal: deltaKcal, floorKcal });
  const slots = plan.slots.map((slot, i) => {
    const stored = day.slots?.[i] || {};
    return keepStoredReasons(stored, keepItemLabels(stored, slot));
  });
  return { day: { ...plan, slots }, change };
}

/** The plan day as it is drawn and added on a date carrying `deltaKcal`. */
export function planDayForDate(day, opts) {
  return editPlanDayForDate(day, opts).day;
}

// A plan is weighed in whole grams, so the editor can miss what was asked by
// up to one gram of the densest food it may move (an oil, 9 kcal).
const WHOLE_GRAM_KCAL = 10;

/**
 * The one line under a banked day's header in the meal builder. It says the
 * portions are sized for the day only when the editor realised the whole move.
 * A day it moved part of the way, or could not move at all (no portion it may
 * resize, or a lower day already at the safe minimum), says that instead; the
 * header's own total and target carry the figures. Null with no bank.
 *
 * @param {{ bankedDelta?: number, change?: object|null }} args `change` is the editor's record (editPlanDayForDate)
 * @returns {string|null}
 */
export function bankedDayLine({ bankedDelta = 0, change = null, purpose } = {}) {
  const label = dayTypeLabel({ bankedDelta, purpose });
  if (!label) return null;
  const applied = Number(change?.adjustmentKcalApplied) || 0;
  if (Math.abs(applied - bankedDelta) <= WHOLE_GRAM_KCAL) return `${label}. These portions are sized for it.`;
  if (applied === 0) return `${label}. These meals stay as planned.`;
  return `${label}. These portions are sized as close to it as they go.`;
}

/**
 * The totals a replacement for one meal would be drawn with on a date carrying
 * `deltaKcal`: the banked view of the day with that meal in the slot. The swap
 * sheets list these, so a choice reads the same in the list as on the plate.
 * No delta: the replacement's own totals.
 */
export function slotTotalsForDate(day, slotKey, replacement, opts = {}) {
  if (!replacement) return null;
  if (!day || !opts.deltaKcal) return replacement.totals;
  const slots = (day.slots || []).map((s) => (s.slot === slotKey ? { ...replacement, slot: slotKey } : s));
  const shown = planDayForDate({ ...day, slots }, opts);
  return shown.slots.find((s) => s.slot === slotKey)?.totals ?? replacement.totals;
}

const pairKey = (mealSlot, foodRef) => `${mealSlot}|${foodRef}`;

/**
 * Which stored plan day is on a diary date, judged from the planned rows that
 * are actually there: the day whose own (diary meal, food) pairs contain every
 * one of them. Grams are not compared (banking changes only grams). Several
 * candidates: the closest calories for those foods, then the lowest index.
 * None: null, and the date's food is left alone.
 *
 * @param {Array} planDays stored plan days
 * @param {Array} rows     the date's still-planned diary rows
 * @returns {number|null}
 */
export function planDayIndexForPlannedRows(planDays, rows) {
  if (!Array.isArray(planDays) || !Array.isArray(rows) || rows.length === 0) return null;
  const rowsKcal = rows.reduce((a, r) => a + (Number(r.kcal) || 0), 0);
  let best = null;
  planDays.forEach((day, index) => {
    const pool = new Map();
    for (const slot of day?.slots || []) {
      for (const item of slot.items || []) {
        const key = pairKey(diarySlotFor(slot.slot), item.foodRef);
        if (!pool.has(key)) pool.set(key, []);
        pool.get(key).push(Number(item.kcal) || 0);
      }
    }
    let kcal = 0;
    for (const row of rows) {
      const left = pool.get(pairKey(row.meal_slot, row.food_ref));
      if (!left || left.length === 0) return;
      kcal += left.shift();
    }
    const miss = Math.abs(kcal - rowsKcal);
    if (!best || miss < best.miss) best = { index, miss };
  });
  return best ? best.index : null;
}

/**
 * Of a plan day's diary entries, those standing for the rows still planned on
 * the date: one entry per row, same meal and food, nearest grams first. Eaten
 * meals and rows the person deleted are therefore never written again.
 */
export function entriesForPlannedRows(entries, rows) {
  const unused = [...entries];
  const picked = new Set();
  for (const row of rows) {
    const key = pairKey(row.meal_slot, row.food_ref);
    const grams = Number(row.quantity_g) || 0;
    let best = null;
    for (const entry of unused) {
      if (picked.has(entry) || pairKey(entry.mealSlot, entry.foodRef) !== key) continue;
      if (!best || Math.abs(entry.quantityG - grams) < Math.abs(best.quantityG - grams)) best = entry;
    }
    if (best) picked.add(best);
  }
  return entries.filter((entry) => picked.has(entry));
}
